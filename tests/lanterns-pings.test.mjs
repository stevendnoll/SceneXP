// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * What Five Lanterns tells the usage log (www/lanterns/js/pings.js), held to the
 * same things as Ember Titans (tests/titan-pings):
 *
 *   - EVERY PING USES ONLY THE NAMES THE LOG KEEPS: anything else the server
 *     drops without a word;
 *   - ONE ACTION SENDS ONE PING, and nothing is sent per step or per frame;
 *   - the visit is begun once and ended once, however many of the events that
 *     mean it arrive, and carries the hash the rest of the site's pings do;
 *   - what is sent is what privacy.html says is sent.
 *
 * Caught where they leave the page: the Image that the shared part's `track`
 * makes, and `navigator.sendBeacon` for `trackFinal`. What the trail camera's
 * card sends is in tests/lanterns-walkshare, and the end of a walk that was won
 * in tests/lanterns-init, which walks one home.
 */
import { jest } from '@jest/globals';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { installThree } from './helpers/three-stub.mjs';
import { installDom, flushAsync, fire } from './helpers/dom-stub.mjs';
import { installFakeAudio } from './helpers/fake-audio.mjs';
import { rememberWhatIsMade } from './helpers/lanterns-remember.mjs';

await rememberWhatIsMade(jest);
const { LANTERNS_CONFIG: CONFIG } = await import('../www/lanterns/js/config.js');
const P = await import('../www/lanterns/js/pings.js');

// What the shared part adds to every ping, and what the log keeps of a scene's
// own (specs/nginx-config.txt `scenexp_api`, written here since the specs folder
// is not in the repository).
const SHARED = ['action', 'timestamp', 'mobile', 'scene', 'lang', 'hash'];
const KEPT = ['kind', 'outcome', 'seconds', 'saved', 'destroyed'];

describe('what is in a ping', () => {
    test('ONLY THE NAMES THE LOG KEEPS: anything else is left behind, and empty things are not sent, but nought is', () => {
        expect([...P.LOGGED]).toEqual(KEPT);
        expect(P.paramsOf({ kind: 'her', who: 'her', lanterns: 3, outcome: 'lost', saved: 0 })).toEqual({ kind: 'her', outcome: 'lost', saved: '0' });
        expect(P.paramsOf({ kind: '', outcome: null, seconds: undefined, saved: NaN, destroyed: Infinity })).toEqual({});
        expect(P.paramsOf({ seconds: 12.345, saved: 2.6 })).toEqual({ seconds: '12.3', saved: '3' });
        expect(P.paramsOf()).toEqual({});
    });

    test('A TRY\'S END: won or lost, who it was, how long and how many were lit, and nobody\'s name on one that was won', () => {
        expect(P.runEnded({ phase: 'caught', by: 'smile', leg: 2, time: 61.2, me: { x: 1 } })).toEqual({ kind: 'smile', outcome: 'lost', seconds: 61.2, saved: 2 });
        expect(P.paramsOf(P.runEnded({ phase: 'home', by: null, leg: 5, time: 300 }))).toEqual({ outcome: 'won', seconds: '300', saved: '5' });
    });

    test('THE VISIT: begun once, ended once, with its length and its tries, and never ended before it began. And the sound is held to one a second of each', () => {
        const sent = [];
        const final = [];
        let now = 1000;
        const pings = P.createPings({
            send: (action, params) => sent.push({ action, ...params }), sendFinal: (action, params) => final.push({ action, ...params }),
            throttle: CONFIG.telemetry.throttle, now: () => now
        });
        pings.end();
        expect(final).toEqual([]);
        pings.start('desktop');
        pings.start('touch');
        expect(sent).toEqual([{ action: 'session-start', kind: 'desktop' }]);
        pings.ended({ phase: 'caught', by: 'her', leg: 1, time: 40 });
        pings.ended({ phase: 'home', by: null, leg: 5, time: 200 });
        now += 65400;
        pings.end();
        pings.end();
        expect(final).toEqual([{ action: 'session-end', seconds: '65.4', outcome: 'runs=2&won=1' }]);
        sent.length = 0;
        for (const kind of ['on', 'off', 'on', 'off']) pings.ping('sound', { kind });
        expect(sent.map((one) => one.kind)).toEqual(['on', 'off']);
        now += 1000;
        pings.ping('sound', { kind: 'on' });
        for (let i = 0; i < 3; i++) pings.ping('pause', { kind: 'key' });
        expect(sent.map((one) => one.action)).toEqual(['sound', 'sound', 'sound', 'pause', 'pause', 'pause']);
    });

    test('ONE VISIT IS ONE HASH ACROSS THE SITE: the same puzzle, kept under the same name, as the other scenes have', async () => {
        const { TITAN_CONFIG } = await import('../www/titan/js/config.js');
        expect(CONFIG.telemetry.proofOfWork).toEqual(TITAN_CONFIG.telemetry.proofOfWork);
    });
});

describe('a visitor on the page, as the log sees it', () => {
    let dom;
    let main;
    let sent;

    beforeEach(() => {
        jest.useFakeTimers({ doNotFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'queueMicrotask', 'nextTick', 'setImmediate'] });
    });
    const leave = () => {
        if (main) main.__test__.dispose();
        main = null;
        if (dom) dom.uninstall();
        dom = null;
        delete globalThis.Image;
    };
    afterEach(() => {
        leave();
        jest.clearAllTimers();
        jest.useRealTimers();
    });

    /** The puzzle, solved in another scene of the site a moment ago. */
    function solved() {
        const { prefix } = CONFIG.telemetry.proofOfWork;
        for (let nonce = 0; ; nonce++) {
            const hash = createHash('sha256').update(`a seed:${nonce}`).digest('hex');
            if (hash.startsWith(prefix)) return { seed: 'a seed', nonce, hash, timestamp: Date.now() };
        }
    }

    /** Open the page, on a local address, so that which walk it is can be asked
     *  for. `proof` is what an earlier page of this visit has left. */
    async function boot({ search = '?seed=2&opening=off&trip=first', touch = false, proof = null } = {}) {
        leave();
        installThree();
        dom = installDom();
        if (proof) {
            dom.windowStub.crypto = globalThis.crypto;
            globalThis.sessionStorage.setItem('gallery-pow', JSON.stringify(proof));
        }
        Object.assign(dom.windowStub.location, { hostname: 'localhost', search, pathname: '/lanterns/', href: `http://localhost/lanterns/${search}` });
        dom.audio = installFakeAudio(dom.windowStub);
        dom.windowStub.matchMedia = (media) => ({ media, matches: touch && /coarse/.test(media) });
        sent = [];
        const post = (how) => (url) => { sent.push({ how, url: new URL(url, 'http://localhost/lanterns/') }); return true; };
        globalThis.Image = class { set src(url) { post('image')(url); } };
        globalThis.navigator.sendBeacon = post('beacon');
        jest.resetModules();
        main = await import('../www/lanterns/js/main.js');
        await flushAsync(40);
        for (let i = 0; i < 800 && main.getState().phase === 'loading'; i++) await new Promise((go) => { setImmediate(go); });
        expect(main.getState().phase).toBe('looking');
        // (And the hash is looked over: a real moment too.)
        for (let i = 0; i < 800 && !sent.length; i++) await new Promise((go) => { setImmediate(go); });
    }
    const S = () => main.getState().walk;
    const tick = (frames = 1, delta = 1 / 20) => { for (let i = 0; i < frames; i++) main.frame(delta); };
    const key = (type, code) => fire(dom.documentStub, type, { code, target: dom.documentStub.body });
    const card = () => dom.documentStub.body.children.find((node) => node.id === 'walk-card');
    const within = (node, tag) => (node.children || []).flatMap((child) => [...(child.tagName === tag ? [child] : []), ...within(child, tag)]);
    const press = (words) => within(card(), 'BUTTON').find((one) => one.textContent === words).click();
    const hideTab = (hidden) => {
        dom.documentStub.hidden = hidden;
        dom.documentStub.visibilityState = hidden ? 'hidden' : 'visible';
        fire(dom.documentStub, 'visibilitychange');
    };
    /** What has been sent since this was last asked: each by its name and what is its own. */
    const took = () => sent.splice(0).map(({ how, url }) => {
        const all = Object.fromEntries(url.searchParams.entries());
        // EVERY ONE OF THEM: to the site's own page, as this scene, by names the log has.
        expect(url.pathname).toBe('/api.html');
        expect(all.scene).toBe('lanterns');
        expect(Object.keys(all).filter((name) => ![...SHARED, ...KEPT].includes(name))).toEqual([]);
        expect(how).toBe(['session-end', 'explore-site', 'make-avatar'].includes(all.action) ? 'beacon' : 'image');
        return [all.action, Object.fromEntries(KEPT.filter((name) => name in all).map((name) => [name, all[name]]))];
    });

    test('IT BEGINS ONCE THE PAGE IS UP, on a computer or a phone, and a walk begun without sound says so', async () => {
        const proof = solved();
        await boot({ touch: true, proof });
        expect(sent[0].url.searchParams.get('mobile')).toBe('true');
        // THE FIRST OF THEM HAS THE VISIT'S HASH ON IT, and it is the one they came with.
        expect(sent[0].url.searchParams.get('hash')).toBe(proof.hash);
        expect(took()).toEqual([['session-start', { kind: 'touch' }]]);
        press('Begin without sound');
        expect(took()).toEqual([['begin-run', { kind: 'none' }]]);
        // (And a browser that cannot solve it is not kept waiting, or left out.)
        await boot();
        expect(sent[0].url.searchParams.has('hash')).toBe(false);
        expect(sent[0].url.searchParams.get('mobile')).toBe('false');
        expect(took()).toEqual([['session-start', { kind: 'desktop' }]]);
    });

    test('A WALK IS A BEGINNING AND AN END, and nothing for a step, a look or a fright: caught, going on, and starting over', async () => {
        await boot({ search: '?lanterns=3&seed=2&trip=first' });
        took();
        press('Turn on your flashlight');
        expect(took()).toEqual([['begin-run', { kind: 'speakers', saved: '3' }]]);
        key('keydown', 'KeyW');
        let time = 0;
        for (let i = 0; i < 1200 && S().phase === 'playing'; i++) {
            tick();
            time = S().time;
        }
        expect(S()).toMatchObject({ walk: 'caught', by: 'blind' });
        tick(80);
        const [end, ...more] = took();
        expect(more).toEqual([]);
        expect(end).toEqual(['run-ended', { kind: 'blind', outcome: 'lost', seconds: expect.any(String), saved: '3' }]);
        expect(Number(end[1].seconds)).toBeCloseTo(time, 0);
        press('Go on from the last lantern');
        expect(took()).toEqual([['continue', { kind: 'speakers', saved: '3' }]]);
        key('keydown', 'KeyW');
        for (let i = 0; i < 1200 && S().phase === 'playing'; i++) tick();
        tick(80);
        expect(took().map(([action]) => action)).toEqual(['run-ended']);
        press('Start over');
        expect(took()).toEqual([['restart', { kind: 'speakers' }]]);
        // Left where they stand, with nothing lit, there is only trying again.
        const { me } = S();
        key('keydown', 'KeyW');
        for (let i = 0; i < 1800 && S().phase === 'playing'; i++) {
            if (Math.hypot(S().me.x - me.x, S().me.z - me.z) > 11) key('keyup', 'KeyW');
            tick();
        }
        tick(80);
        expect(took()).toEqual([['run-ended', expect.objectContaining({ outcome: 'lost', saved: '0' })]]);
        press('Try again');
        expect(took()).toEqual([['play-again', { kind: 'speakers' }]]);
        hideTab(true);
        expect(took()).toEqual([['session-end', { outcome: 'runs=3&won=0', seconds: expect.any(String) }]]);
    }, 60000);

    describe('THE INTRODUCTION IS ONE THING AND THE WALK ANOTHER, so whoever has begun the one and not the other left during it', () => {
        const opened = { search: '?seed=2&trip=first' };

        test('the first press begins the introduction, and the walk begins as it ends, once, and as they are listening by then', async () => {
            await boot(opened);
            took();
            press('Turn on your flashlight');
            expect(took()).toEqual([['begin-intro', { kind: 'speakers' }]]);
            key('keydown', 'KeyM');
            expect(took()).toEqual([['sound', { kind: 'off' }]]);
            for (let i = 0; i < 1200 && S().opening; i++) {
                expect(took()).toEqual([]);
                tick();
            }
            expect(S()).toMatchObject({ phase: 'playing', opening: null });
            expect(S().time).toBeLessThan(0.2);
            expect(took()).toEqual([['begin-run', { kind: 'none' }]]);
            tick(20);
            expect(took()).toEqual([]);
            // It is the first time only: to start over is to be in the walk at once.
            key('keydown', 'Escape');
            took();
            press('Start over');
            expect(took()).toEqual([['restart', { kind: 'none' }]]);
            tick(20);
            expect([S().opening, took()]).toEqual([null, []]);
        }, 60000);

        test('LEFT IN THE MIDDLE OF IT, there is no walk. And started over from a pause in it there is, since that goes straight to one', async () => {
            await boot(opened);
            press('Turn on your flashlight');
            tick(40);
            expect(S().opening).toBeTruthy();
            hideTab(true);
            fire(dom.windowStub, 'pagehide');
            expect(took().map(([action]) => action)).toEqual(['session-start', 'begin-intro', 'session-end']);
            await boot(opened);
            press('Turn on your flashlight');
            tick(40);
            dom.el('pause-btn').click();
            took();
            press('Start over');
            expect(took()).toEqual([['begin-run', { kind: 'speakers' }]]);
            tick(40);
            expect([S().opening, took()]).toEqual([null, []]);
        }, 60000);
    });

    test('EACH LANTERN IS SAID ONCE, AS IT IS LIT: which one it was, and how long into that try. So a walk left in the middle, which never ends, still says how far it got', async () => {
        await boot();
        press('Turn on your flashlight');
        took();
        const inside = () => main.__test__.inside().walk();
        /** Stand in front of the next one, facing it, and hold until it has taken. */
        const light = () => {
            const { me, lantern } = inside();
            Object.assign(me, { x: lantern.x, z: lantern.z + 1.2 });
            main.__test__.look().set(0, 0);
            key('keydown', 'Space');
            for (let i = 0; i < 200 && !lantern.lit; i++) {
                // (Half way there it is not lit, and nothing is said.)
                expect(took()).toEqual([]);
                // (Nobody comes. Standing still in the open, they would be had.)
                for (const one of Object.values(inside().figures)) one.mode = 'away';
                tick();
            }
            key('keyup', 'Space');
            expect(lantern.lit).toBe(true);
        };
        let last = 0;
        for (const saved of ['1', '2']) {
            light();
            const { time } = S();
            expect(took()).toEqual([['lantern-lit', { seconds: String(Math.round(time * 10) / 10), saved }]]);
            expect(time).toBeGreaterThan(last + 3);
            last = time;
            tick(20);
            expect(took()).toEqual([]);
        }
        hideTab(true);
        expect(took()).toEqual([['session-end', { outcome: 'runs=0&won=0', seconds: expect.any(String) }]]);
    }, 60000);

    test('A PAUSE IS ONE THAT WAS ASKED FOR, by the button, by the key, or by a mouse let go, and not by another tab. The visit ends once, and coming back to her is said', async () => {
        await boot();
        press('Turn on your flashlight');
        tick(20);
        took();
        dom.el('pause-btn').click();
        press('Resume');
        key('keydown', 'Escape');
        press('Resume');
        const mouse = (on) => { dom.documentStub.pointerLockElement = on ? dom.el('game-canvas') : null; fire(dom.documentStub, 'pointerlockchange'); };
        mouse(true);
        mouse(false);
        press('Resume');
        expect(took()).toEqual([['pause', { kind: 'button' }], ['resume', {}], ['pause', { kind: 'key' }], ['resume', {}], ['pause', { kind: 'key' }], ['resume', {}]]);
        // Another window, and the mouse goes with it.
        mouse(true);
        dom.documentStub.hasFocus = () => false;
        mouse(false);
        expect(S().phase).toBe('paused');
        expect(took()).toEqual([]);
        hideTab(true);
        fire(dom.windowStub, 'pagehide');
        expect(took().map(([action]) => action)).toEqual(['session-end']);
        hideTab(false);
        press('Keep playing');
        expect(took()).toEqual([['resume', { kind: 'away' }]]);
        hideTab(true);
        expect(took()).toEqual([]);
    });

    test('the sound, by its button and its key, and the ways out of here, which go by beacon', async () => {
        await boot();
        press('Turn on your flashlight');
        tick(5);
        took();
        dom.el('sound-btn').click();
        key('keydown', 'KeyM');
        for (let i = 0; i < 4; i++) key('keydown', 'KeyM');
        expect(took()).toEqual([['sound', { kind: 'off' }], ['sound', { kind: 'on' }]]);
        const out = within(card(), 'A').find((one) => one.textContent === 'Back to SceneXP');
        key('keydown', 'Escape');
        took();
        out.click();
        expect(took()).toEqual([['explore-site', { kind: 'pause' }]]);
        dom.el('make-avatar-link').click();
        expect(took()).toEqual([['make-avatar', {}]]);
        within(card(), 'A').find((one) => one.id === 'walk-next-link').click();
        expect(took()).toEqual([['explore-site', { kind: 'next' }]]);
        await boot();
        took();
        within(card(), 'A').find((one) => one.textContent === 'Back to SceneXP').click();
        expect(took()).toEqual([['explore-site', { kind: 'start' }]]);
        // A page put away and never hidden, as some browsers have it.
        fire(dom.windowStub, 'pagehide');
        expect(took()).toEqual([['session-end', { outcome: 'runs=0&won=0', seconds: expect.any(String) }]]);
    });
});

test('AND IT IS ALL ON THE PRIVACY PAGE, each thing that is sent', async () => {
    const text = (await readFile(new URL('../www/privacy.html', import.meta.url), 'utf8')).replace(/\s+/g, ' ');
    const [, said] = text.match(/<p>(Five Lanterns notes .*?)<\/p>/);
    for (const words of [
        'when its introduction begins, when the walk itself begins', 'on speakers, on headphones, or with the sound off', 'each lantern as you light it, and how long into the walk that was', 'whether you made it back', 'how long it lasted', 'how many lanterns were lit',
        'which of the three reached you', 'go on, start over, pause, or come back to a walk you had left', 'turn the sound on or off', 'open the trail camera', 'its video, its picture or the link', 'a link back to SceneXP, on to another experience, or to make an avatar', 'nothing about where you walked or looked, or about what your avatar looks like'
    ]) expect(said).toContain(words);
    // And what it says there does not go against what is said of the settings.
    expect(text).not.toMatch(/How you chose to listen is never kept/);
});
