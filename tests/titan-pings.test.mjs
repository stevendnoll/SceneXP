// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * What Ember Titans tells the usage log (www/titan/js/pings.js, TASKS T12,
 * PLANNING 14.4).
 *
 * WHAT IS HELD, as the T11 plan wrote it down and T12 built it:
 *
 *   - EVERY PING USES ONLY THE NAMES THE LOG KEEPS. The server's log format
 *     writes `kind`, `outcome`, `seconds`, `saved` and `destroyed` beside
 *     what the shared part adds, and silently drops anything else;
 *   - ONE ACTION SENDS ONE PING, and NOTHING IS SENT PER SHOT: a whole run
 *     with the trigger held is a begin and an end;
 *   - the visit's start and end are each sent once, the end however many
 *     of the events that mean it arrive;
 *   - nothing ever says the visitor's avatar is in the trench.
 *
 * Captured where they leave the page: the Image the shared part's `track`
 * makes, and `navigator.sendBeacon` for `trackFinal` (www/xo's way).
 */
import { jest } from '@jest/globals';
import { installThree } from './helpers/three-stub.mjs';
import { installDom, flushAsync, fire } from './helpers/dom-stub.mjs';
import { installFakeAudio } from './helpers/fake-audio.mjs';
import { aimAtBox } from './helpers/titan-bot.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const P = await import('../www/titan/js/pings.js');
const HZ = CONFIG.sim.hz;
const STEP = 1 / HZ;

// What the shared part adds to every ping, and what the log keeps of a
// scene's own (specs/nginx-config.txt `scenexp_api`, written here since the
// specs folder is not in the repository).
const SHARED = ['action', 'timestamp', 'mobile', 'scene', 'lang', 'hash'];
const KEPT = ['kind', 'outcome', 'seconds', 'saved', 'destroyed'];

describe('the detail of a ping', () => {
    test('ONLY THE NAMES THE LOG KEEPS: anything else is left behind, and empty things are not sent', () => {
        expect([...P.LOGGED]).toEqual(KEPT);
        expect(P.paramsOf({ kind: 'easy', device: 'touch', id: 4, method: 'copy', cause: 'x', outcome: 'won' })).toEqual({ kind: 'easy', outcome: 'won' });
        expect(P.paramsOf({ kind: '', outcome: null, seconds: undefined, saved: NaN, destroyed: Infinity })).toEqual({});
        expect(P.paramsOf()).toEqual({});
    });

    test('seconds keep one decimal, counts are whole, and an outcome may be a few counts as one query string', () => {
        expect(P.paramsOf({ seconds: 12.345, saved: 63.6, destroyed: 4.2 })).toEqual({ seconds: '12.3', saved: '64', destroyed: '4' });
        expect(P.paramsOf({ outcome: { runs: 2, won: 0, skipped: '' } })).toEqual({ outcome: 'runs=2&won=0' });
        expect(P.paramsOf({ outcome: {} })).toEqual({});
    });

    test('A RUN\'S END: the difficulty, won or lost, its time, the titans felled, and the gun\'s health left in hundredths', () => {
        expect(P.runEnded({ difficulty: 'hard', result: 'won', time: 412.6, felled: 19, left: 0.634 }))
            .toEqual({ kind: 'hard', outcome: 'won', seconds: 413, destroyed: 19, saved: 63 });
        expect(P.runEnded({ difficulty: 'easy', result: 'lost', time: 90, felled: 1, left: -0.1 }).saved).toBe(0);
        expect(P.runEnded({ difficulty: 'easy', result: 'lost', time: 90, felled: 1 }).saved).toBe(0);
    });
});

describe('the pings, with a clock and a mailbox', () => {
    function rig(throttle = CONFIG.telemetry.throttle) {
        const sent = [];
        const final = [];
        let now = 1000;
        const pings = P.createPings({
            send: (action, params) => sent.push({ action, ...params }),
            sendFinal: (action, params) => final.push({ action, ...params }),
            throttle,
            now: () => now
        });
        return { pings, sent, final, tick: (ms) => { now += ms; } };
    }

    test('THE VISIT: started once, ended once, with its length and its runs, and never ended before it began', () => {
        const { pings, sent, final, tick } = rig();
        pings.end();
        expect(final).toEqual([]);
        pings.start('desktop');
        pings.start('touch');
        expect(sent).toEqual([{ action: 'session-start', kind: 'desktop' }]);
        pings.ended({ difficulty: 'easy', result: 'lost', time: 80, felled: 2, left: 0 });
        pings.ended({ difficulty: 'easy', result: 'won', time: 200, felled: 5, left: 0.4 });
        tick(65400);
        pings.end();
        pings.end();
        expect(final).toEqual([{ action: 'session-end', seconds: '65.4', outcome: 'runs=2&won=1' }]);
        expect(sent.filter((one) => one.action === 'run-ended')).toHaveLength(2);
    });

    test('THE TWO QUICK PRESSES ARE HELD to one a second for each kind: the sound and the radio', () => {
        const { pings, sent, tick } = rig();
        expect(pings.ping('sound', { kind: 'on' })).toBe(true);
        expect(pings.ping('sound', { kind: 'off' })).toBe(true);
        expect(pings.ping('sound', { kind: 'on' })).toBe(false);
        tick(1000);
        expect(pings.ping('sound', { kind: 'on' })).toBe(true);
        expect(pings.ping('call', { kind: 'ammo', outcome: 'sent' })).toBe(true);
        expect(pings.ping('call', { kind: 'ammo', outcome: 'reloading' })).toBe(false);
        expect(pings.ping('call', { kind: 'repair', outcome: 'sent' })).toBe(true);
        // Anything else, every time.
        for (let i = 0; i < 5; i++) expect(pings.ping('pause', { kind: 'key' })).toBe(true);
        expect(sent.map((one) => one.action)).toEqual(['sound', 'sound', 'sound', 'call', 'call', 'pause', 'pause', 'pause', 'pause', 'pause']);
    });
});

describe('a visitor at the page, as the log sees it', () => {
    let dom;
    let main;
    let sent;

    beforeEach(() => {
        jest.useFakeTimers({ doNotFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'queueMicrotask', 'nextTick', 'setImmediate'] });
    });
    afterEach(() => {
        jest.clearAllTimers();
        jest.useRealTimers();
        delete globalThis.Image;
        if (dom) dom.uninstall();
        dom = null;
    });

    async function boot({ touch = false, stored = {}, watch = false } = {}) {
        installThree();
        dom = installDom();
        Object.assign(dom.windowStub.location, { hostname: 'www.scenexp.com', search: '', pathname: '/titan/', href: 'https://www.scenexp.com/titan/' });
        dom.audio = installFakeAudio(dom.windowStub);
        dom.windowStub.matchMedia = (media) => ({ media, matches: touch && /coarse/.test(media) });
        for (const [key, value] of Object.entries(stored)) globalThis.localStorage.setItem(key, value);
        sent = [];
        globalThis.Image = class { set src(url) { sent.push({ how: 'image', url: new URL(url, 'https://www.scenexp.com/titan/') }); } };
        globalThis.navigator.sendBeacon = (url) => {
            sent.push({ how: 'beacon', url: new URL(url, 'https://www.scenexp.com/titan/') });
            return true;
        };
        jest.resetModules();
        main = await import('../www/titan/js/main.js');
        await flushAsync(40);
        if (!watch && main.getState().phase === 'intro') {
            // Skipped as a visitor would, and not counted against the test.
            dom.el('skip-intro-btn').click();
            sent.splice(0, sent.length, ...sent.filter((one) => one.url.searchParams.get('action') !== 'skip-intro'));
        }
        return main;
    }

    const actions = () => sent.map((one) => one.url.searchParams.get('action'));
    const of = (action) => sent.filter((one) => one.url.searchParams.get('action') === action);
    const params = (one) => Object.fromEntries(one.url.searchParams.entries());
    const key = (code) => fire(dom.documentStub, 'keydown', { code, target: dom.documentStub.body, preventDefault() {} });
    const keyUp = (code) => fire(dom.documentStub, 'keyup', { code });
    const play = (seconds) => { for (let i = 0; i < Math.round(seconds * HZ); i++) main.frame(STEP); };
    const start = (level = 'easy') => {
        for (const l of ['easy', 'medium', 'hard', 'chaos']) dom.el(`level-${l}`).checked = l === level;
        dom.el('start-btn').click();
    };
    const untilDecided = () => {
        for (let i = 0; i < 600 * 12 && main.getState().phase === 'playing'; i++) main.frame(5 * STEP);
    };

    /** Every ping sent so far carries only the shared part's names and the
     *  five the log keeps, and goes to the site's api.html. */
    function onlyLogged() {
        expect(sent.length).toBeGreaterThan(0);
        for (const one of sent) {
            expect(one.url.pathname).toBe('/api.html');
            for (const name of one.url.searchParams.keys()) expect([one.url.searchParams.get('action'), name, [...SHARED, ...KEPT].includes(name)]).toEqual([one.url.searchParams.get('action'), name, true]);
            expect(one.url.searchParams.get('scene')).toBe('titan');
        }
    }

    test('THE VISIT BEGINS: one session-start, saying a computer or a phone, and the skipped opening with how far it got', async () => {
        await boot({ watch: true });
        play(2);
        dom.el('skip-intro-btn').click();
        await flushAsync(10);
        expect(of('session-start')).toHaveLength(1);
        expect(params(of('session-start')[0])).toMatchObject({ kind: 'desktop', mobile: 'false' });
        expect(of('skip-intro')).toHaveLength(1);
        expect(Number(params(of('skip-intro')[0]).seconds)).toBeCloseTo(2, 0);
        onlyLogged();
        dom.uninstall();
        await boot({ touch: true });
        await flushAsync(10);
        expect(params(of('session-start')[0])).toMatchObject({ kind: 'touch', mobile: 'true' });
    });

    test('A WHOLE RUN WITH THE TRIGGER HELD IS A BEGIN AND AN END: nothing per shot, per titan, or per frame', async () => {
        await boot();
        await flushAsync(10);
        start('easy');
        key('Space');
        const sim = main.__test__.sim();
        for (let i = 0; i < 90 * HZ && main.getState().phase === 'playing'; i++) {
            const target = sim.state.titans.find((titan) => !titan.fall);
            if (target) {
                target.hp = 1;
                const at = aimAtBox(sim, target, 'chest', CONFIG);
                main.__test__.aim().set(at.yaw, at.pitch);
            }
            main.frame(STEP);
        }
        keyUp('Space');
        expect(main.getState().phase).toBe('won');
        expect(main.getState().run.fired).toBeGreaterThan(50);
        expect(actions()).toEqual(['session-start', 'begin-run', 'run-ended']);
        expect(params(of('begin-run')[0]).kind).toBe('easy');
        const end = params(of('run-ended')[0]);
        expect(end).toMatchObject({ kind: 'easy', outcome: 'won', destroyed: '5' });
        expect(Number(end.seconds)).toBe(Math.round(main.getState().result.time));
        expect(Number(end.saved)).toBeGreaterThan(0);
        expect(Number(end.saved)).toBeLessThanOrEqual(100);
        // The end card's shot plays on, and says nothing more.
        play(12);
        expect(actions()).toEqual(['session-start', 'begin-run', 'run-ended']);
        onlyLogged();
    });

    test('a lost run, Play again, Restart, Change difficulty: each one ping, by its own name, with its difficulty', async () => {
        await boot();
        await flushAsync(10);
        start('hard');
        untilDecided();
        expect(main.getState().phase).toBe('lost');
        expect(params(of('run-ended')[0])).toMatchObject({ kind: 'hard', outcome: 'lost', saved: '0' });
        // Skipping the loss's shot.
        dom.el('skip-ending-btn').click();
        expect(params(of('skip-ending')[0])).toMatchObject({ kind: 'lost' });
        dom.el('again-btn').click();
        expect(params(of('play-again')[0])).toMatchObject({ kind: 'hard' });
        play(1);
        dom.el('pause-btn').click();
        dom.el('restart-btn').click();
        expect(params(of('restart')[0])).toMatchObject({ kind: 'hard' });
        play(1);
        key('KeyP');
        dom.el('pause-level-btn').click();
        expect(params(of('change-level')[0])).toMatchObject({ kind: 'pause' });
        // A run left for the briefing never ends in the log.
        expect(of('run-ended')).toHaveLength(1);
        expect(actions()).toEqual(['session-start', 'begin-run', 'run-ended', 'skip-ending', 'play-again', 'pause', 'restart', 'pause', 'change-level']);
        expect(of('pause').map((one) => params(one).kind)).toEqual(['button', 'key']);
        onlyLogged();
    });

    test('a pause the visitor did not ask for (a hidden tab) is not a ping, and the visit ends once, by beacon, however it ends', async () => {
        await boot();
        await flushAsync(10);
        start('easy');
        play(1);
        dom.documentStub.visibilityState = 'hidden';
        fire(dom.documentStub, 'visibilitychange');
        fire(dom.windowStub, 'pagehide');
        expect(main.getState().phase).toBe('paused');
        expect(of('pause')).toHaveLength(0);
        expect(of('session-end')).toHaveLength(1);
        expect(of('session-end')[0].how).toBe('beacon');
        expect(params(of('session-end')[0]).outcome).toBe('runs=0&won=0');
        dom.documentStub.visibilityState = 'visible';
        fire(dom.documentStub, 'visibilitychange');
        dom.el('resume-btn').click();
        expect(of('resume')).toHaveLength(1);
        onlyLogged();
    });

    test('the radio and the sound: each press once, held to one a second, and a refused call says why', async () => {
        await boot();
        await flushAsync(10);
        start('easy');
        play(0.5);
        // Ammo with a full belt is refused; repair with a whole gun too.
        key('KeyR');
        play(0.1);
        const calls = of('call').map(params);
        expect(calls.length).toBeGreaterThanOrEqual(1);
        expect(calls[0].kind).toBe('ammo');
        expect(calls[0].outcome).toBe('belt-full');
        // The sound, four times in a moment: on, off, then held.
        for (let i = 0; i < 4; i++) key('KeyM');
        expect(of('sound').map((one) => params(one).kind)).toEqual(['on', 'off']);
        jest.advanceTimersByTime(1100);
        onlyLogged();
    });

    test('SHARE: the result and what the game is, handed to the share sheet, and the log told only how it went', async () => {
        await boot();
        await flushAsync(10);
        let shared = null;
        globalThis.navigator.share = (data) => { shared = data; return Promise.resolve(); };
        start('easy');
        untilDecided();
        dom.el('skip-ending-btn').click();
        dom.el('end-share').click();
        await flushAsync(10);
        expect(shared.title).toBe('Ember Titans');
        expect(shared.text).toMatch(/^I felled 0 of 5 titans on Easy before the line fell\. Ember Titans is a browser game on SceneXP\./);
        expect(shared.url).toBe('https://www.scenexp.com/titan/');
        expect(params(of('share')[0])).toMatchObject({ kind: 'native', outcome: 'lost' });
        // The words follow the run.
        expect(main.shareText({ result: 'won', difficulty: 'medium', total: 13, felled: 13, time: 252 }))
            .toBe('The line held! I felled all 13 titans on Medium in 4:12. Ember Titans is a browser game on SceneXP. Can you hold it?');
        expect(main.shareText(null)).toMatch(/^Ember Titans, a browser game on SceneXP/);
        for (const words of [main.shareText({ result: 'lost', difficulty: 'chaos', total: 27, felled: 1, time: 30 }), main.shareText(null)]) {
            expect(words).not.toMatch(/[—;]/);
        }
        onlyLogged();
    });

    test('leaving: for the site from each card and from the end card\'s recommendation, and for the avatar page, each by beacon, and the forgotten best times', async () => {
        await boot();
        await flushAsync(10);
        dom.el('explore-link').click();
        dom.el('make-avatar-link').click();
        start('easy');
        untilDecided();
        dom.el('skip-ending-btn').click();
        dom.el('forget-best-btn').click();
        dom.el('end-home-link').click();
        dom.el('end-promo').children[0].click();
        expect(of('explore-site').map((one) => [one.how, params(one).kind])).toEqual([['beacon', 'briefing'], ['beacon', 'end'], ['beacon', 'next']]);
        expect(of('make-avatar').map((one) => one.how)).toEqual(['beacon']);
        expect(of('forget-bests')).toHaveLength(1);
        onlyLogged();
    });

    test('the briefing invites a visitor with no avatar to make one, and the link goes there and back', async () => {
        await boot();
        expect(dom.el('briefing-avatar-invite').hidden).toBe(false);
        expect(dom.el('briefing-avatar-here').hidden).toBe(true);
        expect(dom.el('make-avatar-link').href).toBe(CONFIG.site.avatar.path);
        expect(CONFIG.site.avatar.path).toBe('/avatar/?return=/titan/');
        expect(main.__test__.soldiers().cameo).toBeNull();
    });
});

describe('a visitor with an avatar saved', () => {
    let dom;
    const cameo = { next: null, calls: 0 };

    beforeEach(() => {
        jest.useFakeTimers({ doNotFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'queueMicrotask', 'nextTick', 'setImmediate'] });
        cameo.calls = 0;
    });
    afterEach(() => {
        jest.clearAllTimers();
        jest.useRealTimers();
        delete globalThis.Image;
        if (dom) dom.uninstall();
        dom = null;
    });

    async function bootWith(next, saved = true) {
        jest.resetModules();
        jest.unstable_mockModule('../www/shared/js/cameo-1.0.0.min.js', () => ({
            AVATAR_KEY: 'scenexp-avatar',
            FLOOR: 0.055,
            hasSavedAvatar: () => saved,
            asCameo: (figure) => figure,
            loadCameo: () => {
                cameo.calls += 1;
                return Promise.resolve(next);
            }
        }));
        installThree();
        dom = installDom();
        Object.assign(dom.windowStub.location, { hostname: 'www.scenexp.com', search: '' });
        installFakeAudio(dom.windowStub);
        dom.windowStub.matchMedia = (media) => ({ media, matches: false });
        const sent = [];
        globalThis.Image = class { set src(url) { sent.push(String(url)); } };
        globalThis.navigator.sendBeacon = (url) => { sent.push(String(url)); return true; };
        const main = await import('../www/titan/js/main.js');
        // The avatar's view is imported with import(), which is a file read
        // and not a microtask: wait (a bounded number of turns) for the boot
        // to get past it.
        for (let i = 0; i < 400 && main.getState().phase === 'loading'; i++) {
            await new Promise((resolve) => setImmediate(resolve));
            await flushAsync(2);
        }
        expect(main.getState().phase).not.toBe('loading');
        if (main.getState().phase === 'intro') dom.el('skip-intro-btn').click();
        return { main, sent };
    }

    /** A figure as the cameo part hands it, as far as the stub can hold one. */
    const figure = () => ({ group: new THREE.Group(), arms: {}, setPose() {}, avatar: { handedness: 'left' } });

    test('IT STANDS IN THE TRENCH, the briefing says so, and no ping ever says it is there', async () => {
        installThree();
        const { main, sent } = await bootWith(figure());
        expect(cameo.calls).toBe(1);
        expect(main.__test__.soldiers().cameo).not.toBeNull();
        expect(main.getState().soldiers.cameo).toMatchObject({ lead: 'left', carry: 'right' });
        expect(dom.el('briefing-avatar-here').hidden).toBe(false);
        expect(dom.el('briefing-avatar-invite').hidden).toBe(true);
        dom.el('start-btn').click();
        for (let i = 0; i < 4 * HZ; i++) main.frame(STEP);
        fire(dom.windowStub, 'pagehide');
        expect(sent.length).toBeGreaterThanOrEqual(3);
        for (const url of sent) expect(url).not.toMatch(/avatar|cameo|trench/i);
    });

    test('saved but not built (a module that would not load): no line about it either way, and the line as it always was', async () => {
        const { main } = await bootWith(null, true);
        expect(main.__test__.soldiers().cameo).toBeNull();
        expect(dom.el('briefing-avatar-here').hidden).toBe(true);
        expect(dom.el('briefing-avatar-invite').hidden).toBe(true);
    });
});
