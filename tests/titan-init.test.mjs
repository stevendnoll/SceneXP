/** @jest-environment ./tests/helpers/plain-environment.mjs */
// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * Integration smoke for the titan game's page (www/titan), plus the page
 * furniture.
 *
 * Three parts. main.js boots under the DOM and THREE stubs: it loads, opens
 * on the briefing, ticks, falls back without WebGL 2, and holds whatever
 * moment a local address asks for, for a screenshot. The orchestrator's
 * pure pieces are asserted on real numbers, since under the stub a position
 * reads back as zero. And the page carries what the scene and the site need
 * from it, the half nobody looks at in a browser.
 *
 * What a visitor DOES once it has booted (start, pause, resume, restart,
 * win, lose, change the settings) is tests/titan-main.
 *
 * The scene is unlisted (tests/directory.test.mjs UNRELEASED), and this
 * suite holds the page's own half of that bargain.
 */
import { jest } from '@jest/globals';
import { readFile } from 'node:fs/promises';
import { installThree } from './helpers/three-stub.mjs';
import { installDom, flushAsync, fire } from './helpers/dom-stub.mjs';

const PAGE = new URL('../www/titan/index.html', import.meta.url);
const BASE = 'https://www.scenexp.com/titan/';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const { buildLanes, laneById, rangeOf } = await import('../www/titan/js/field.js');
const { buildOf, jointsOf } = await import('../www/titan/js/rig.js');
const { speedOf, walkPlacement } = await import('../www/titan/js/gait.js');
const { laneOf } = await import('../www/titan/js/titans.js');

const CARDS = ['briefing', 'pause', 'settings', 'end'];

describe('main.js, booted without a browser', () => {
    let dom;

    beforeEach(() => {
        jest.useFakeTimers({ doNotFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'queueMicrotask', 'nextTick', 'setImmediate'] });
    });
    afterEach(() => {
        jest.clearAllTimers();
        jest.useRealTimers();
        if (dom) dom.uninstall();
        dom = null;
    });

    /** Boot the page. `hostname` and `search` are its address. THE OPENING
     *  PLAYS ON EVERY LOAD (TASKS T9a), and is skipped here as a visitor
     *  would skip it, unless the test is about it (`watch`). */
    async function boot({ hostname = 'www.scenexp.com', search = '', touch = false, webgl = true, watch = false } = {}) {
        installThree();
        dom = installDom();
        Object.assign(dom.windowStub.location, { hostname, search });
        if (touch) dom.windowStub.matchMedia = (media) => ({ media, matches: /coarse/.test(media) });
        if (!webgl) delete dom.windowStub.WebGL2RenderingContext;
        jest.resetModules();
        const main = await import('../www/titan/js/main.js');
        await flushAsync(40);
        if (!watch && main.getState().phase === 'intro') dom.el('skip-intro-btn').click();
        return main;
    }

    const up = (card) => !dom.el(`${card}-card`).classList.contains('hidden');
    const cardsUp = () => CARDS.filter(up);
    const shown = (id) => dom.el(id).classList.contains('visible');
    /** Run the animation loop's latest callback once. */
    const tick = () => dom.loops[dom.loops.length - 1]();

    test('it loads, hides the loading screen, and opens on the briefing with its button focused', async () => {
        const main = await boot();
        expect(dom.el('loading-screen').classList.contains('hidden')).toBe(true);
        expect(dom.el('load-status').textContent).toBe('Ready');
        expect(main.getState()).toMatchObject({ phase: 'briefing', mode: 'game', card: 'briefing', run: null });
        // One card, and it is the briefing.
        expect(cardsUp()).toEqual(['briefing']);
        expect(dom.documentStub.activeElement).toBe(dom.el('start-btn'));
        // Nothing is live behind the card: no HUD, no trigger, no pause, no calls.
        for (const id of ['game-hud', 'fire-btn', 'pause-btn', 'call-buttons']) expect([id, shown(id)]).toEqual([id, false]);
        expect(dom.loops.length).toBeGreaterThan(0);
        expect(() => { tick(); tick(); }).not.toThrow();
        // And no run is going on behind it.
        main.frame(1);
        expect(main.getState().run).toBeNull();
    });

    test('the briefing says how to play for the device in hand, and offers Easy on a first visit', async () => {
        await boot();
        const desktop = [1, 2, 3].map((n) => dom.el(`how-${n}`).textContent);
        expect(desktop[0]).toMatch(/mouse/);
        expect(desktop[2]).toMatch(/Press R/);
        expect(dom.documentStub.body.classList.contains('is-touch')).toBe(false);
        expect(['easy', 'medium', 'hard'].map((l) => dom.el(`level-${l}`).checked)).toEqual([true, false, false]);
        expect(dom.el('explore-link').href).toBe(CONFIG.site.home.path);
        dom.uninstall();

        await boot({ touch: true });
        const phone = [1, 2, 3].map((n) => dom.el(`how-${n}`).textContent);
        expect(phone[0]).toMatch(/thumb/);
        expect(phone[2]).toMatch(/Tap AMMO/);
        expect(phone.join(' ')).not.toMatch(/mouse|Press /);
        expect(dom.documentStub.body.classList.contains('is-touch')).toBe(true);
    });

    test('the window changing shape reaches the stage, and does not throw behind a card', async () => {
        await boot();
        dom.windowStub.innerWidth = 400;
        dom.windowStub.innerHeight = 860;
        expect(() => fire(dom.windowStub, 'resize')).not.toThrow();
        expect(() => tick()).not.toThrow();
    });

    test('a browser without WebGL 2 is told so and taken to the standard site', async () => {
        await boot({ webgl: false });
        expect(dom.el('load-status').textContent).toMatch(/can't run the 3D view/);
        expect(dom.loops).toHaveLength(0);
        jest.advanceTimersByTime(3000);
        expect(dom.windowStub.location.replace).toBeDefined();
    });

    describe('the screenshot states', () => {
        test('NOT FROM THE PUBLIC SITE: an address that names a moment is the ordinary page there', async () => {
            for (const search of ['?pose=apex&d=140&look=up&stats&fog=off', '?t=75&difficulty=hard', '?card=pause', '?end=won', '?walk=brute']) {
                const main = await boot({ hostname: 'www.scenexp.com', search });
                expect([search, main.getState().mode, main.getState().phase, main.getState().card]).toEqual([search, 'game', 'briefing', 'briefing']);
                expect(main.getState().qa.frozen).toBe(false);
                expect(main.getState().difficulty).toBe('easy');
                expect(dom.windowStub.titanState).toBeUndefined();
                dom.uninstall();
                dom = null;
            }
        });

        test('on a local server a posed titan is frozen at its distance, with no card and the gun live', async () => {
            const main = await boot({ hostname: 'localhost', search: '?pose=walker&d=360' });
            expect(main.getState()).toMatchObject({ mode: 'pose', kind: 'walker', stage: 'emerged', run: null });
            expect(main.getState().range).toBeCloseTo(360, 6);
            expect(cardsUp()).toEqual([]);
            // The reticle and the trigger, and none of a run's furniture.
            expect(shown('game-hud')).toBe(true);
            expect(dom.el('game-hud').classList.contains('bare')).toBe(true);
            for (const id of ['pause-btn', 'call-buttons']) expect([id, shown(id)]).toEqual([id, false]);
            // It does not walk, however long it is watched.
            main.frame(1);
            main.frame(1);
            expect(main.getState().range).toBeCloseTo(360, 6);
            // The gun still turns and fires its plain tracers.
            fire(dom.documentStub, 'keydown', { code: 'ArrowRight', target: dom.documentStub.body });
            fire(dom.documentStub, 'keydown', { code: 'Space', target: dom.documentStub.body });
            main.frame(0.5);
            expect(main.getState().yaw).toBeGreaterThan(0);
            expect(main.getState().rounds).toBeGreaterThan(0);
            expect(typeof dom.windowStub.titanState).toBe('function');
            expect(dom.windowStub.titanState().range).toBeCloseTo(360, 6);
            expect(() => dom.windowStub.titanCapture(true)).not.toThrow();
        });

        test('look=up raises the gun to the titan\'s head, and a phone on the house network counts as local', async () => {
            const main = await boot({ hostname: '192.168.1.20', search: '?pose=apex&d=160&look=up' });
            expect(main.getState().kind).toBe('apex');
            expect(main.getState().range).toBeCloseTo(160, 6);
            expect(main.getState().pitch).toBeGreaterThan(0.6);
            expect(main.getState().pitch).toBeLessThan(CONFIG.seat.pitchUp);
        });

        test('a titan is never posed nearer than its own standing spot', async () => {
            // The apex stops further out than a walker does, so a distance
            // inside that is held at where it stands.
            const stand = rangeOf(laneOf('apex', CONFIG.loop.lane, CONFIG).to);
            expect(stand).toBeGreaterThan(110);
            const main = await boot({ hostname: 'localhost', search: '?pose=apex&d=110' });
            expect(main.getState().range).toBeCloseTo(stand, 6);
        });

        test('a stage holds a walker at that stage', async () => {
            for (const stage of ['lights', 'silhouette', 'emerged']) {
                const main = await boot({ hostname: 'localhost', search: `?stage=${stage}` });
                expect([stage, main.getState().stage]).toEqual([stage, stage]);
                dom.uninstall();
                dom = null;
            }
        });

        test('?walk= is the gray-box loop with a kind of titan, and ?stats puts the readout up', async () => {
            const main = await boot({ hostname: 'localhost', search: '?walk=strider&stats' });
            expect(main.getState()).toMatchObject({ mode: 'loop', kind: 'strider', walked: 0 });
            expect(cardsUp()).toEqual([]);
            main.frame(1);
            main.frame(0.5);
            expect(main.getState().walked).toBeCloseTo(speedOf(buildOf('strider', CONFIG.titans)) * 1.5, 9);
            // The readout is on the page, and fills in once half a second has gone by.
            const readout = dom.documentStub.body.children.find((c) => c.id === 'qa-stats');
            expect(readout).toBeDefined();
            expect(readout.textContent).toMatch(/fps/);
        });

        test('?t= and ?difficulty= are a real run, that many seconds in with nobody at the gun', async () => {
            const main = await boot({ hostname: 'localhost', search: '?t=75&difficulty=medium' });
            const s = main.getState();
            expect(s).toMatchObject({ mode: 'game', phase: 'playing', card: null, difficulty: 'medium' });
            expect(s.run.time).toBeCloseTo(75, 6);
            expect(s.run.total).toBe(CONFIG.waves.medium.length);
            // Two titans out by then, and nothing fired at either.
            expect(s.run.released).toBe(3);
            expect(s.run.fired).toBe(0);
            expect(cardsUp()).toEqual([]);
            expect(shown('game-hud')).toBe(true);
            // It goes on from there.
            main.frame(1 / 60);
            expect(main.getState().run.step).toBe(75 * 60 + 1);
            // A time on its own uses the difficulty a visitor would get.
            dom.uninstall();
            const plain = await boot({ hostname: 'localhost', search: '?t=10' });
            expect(plain.getState()).toMatchObject({ phase: 'playing', difficulty: 'easy' });
            expect(plain.getState().run.time).toBeCloseTo(10, 6);
        });

        test('a start so late that the line has fallen is the lost run it is', async () => {
            const main = await boot({ hostname: 'localhost', search: '?t=400&difficulty=hard' });
            expect(main.getState().phase).toBe('lost');
            expect(main.getState().result).toMatchObject({ result: 'lost', felled: 0, total: CONFIG.waves.hard.length });
        });

        test('?strike is a run with an air strike called at once, where the nearest titan will be when it lands', async () => {
            const main = await boot({ hostname: 'localhost', search: '?strike&difficulty=medium' });
            const s = main.getState();
            expect(s).toMatchObject({ mode: 'game', phase: 'playing', card: null, difficulty: 'medium', stopped: false });
            expect(s.run.time).toBeCloseTo(CONFIG.qa.strike.start, 6);
            expect(s.run.used.air).toBe(0);
            // The gun was put on the spot, and the first frame makes the call.
            expect(s.pitch).toBeLessThan(0);
            main.frame(1 / 60);
            expect(main.getState().run.used.air).toBe(1);
            expect(main.getState().strike).toMatchObject({ marked: true, runs: 1 });
            expect(dom.el('strike-count').textContent).toBe('Air strike in 10');
            // It plays on from there, as any run does.
            for (let i = 0; i < 120; i++) main.frame(1 / 60);
            expect(dom.el('strike-count').textContent).toBe('Air strike in 8');
            // A start time of its own is kept.
            dom.uninstall();
            const late = await boot({ hostname: 'localhost', search: '?strike&t=60' });
            expect(late.getState().run.time).toBeCloseTo(60, 6);
        });

        test('?strike=9.5 HOLDS the moment nine and a half seconds after the call, with the gun free to look round it', async () => {
            const main = await boot({ hostname: 'localhost', search: '?strike=9.5&difficulty=medium' });
            const s = main.getState();
            expect(s).toMatchObject({ phase: 'playing', card: null, stopped: true });
            expect(s.run.used.air).toBe(1);
            expect(s.run.time).toBeCloseTo(CONFIG.qa.strike.start + 9.5 + 1 / 60, 6);
            // Half a second before it lands: the marker is burning, the
            // aircraft are in the air, and the first blast has gone off.
            expect(s.strike.marked).toBe(true);
            expect(s.strike.aircraft).toBe(2);
            expect(s.strike.bursts).toBeGreaterThan(10);
            expect(dom.el('strike-count').textContent).toBe('Air strike in 1');
            // Held: frames go by and nothing moves on.
            for (let i = 0; i < 120; i++) main.frame(1 / 60);
            expect(main.getState().run.time).toBe(s.run.time);
            expect(main.getState().viewTime).toBe(s.viewTime);
            expect(main.getState().strike).toEqual(s.strike);
            // But the gun turns, so the moment can be looked round.
            fire(dom.documentStub, 'keydown', { code: 'ArrowUp', target: dom.documentStub.body, preventDefault() {} });
            for (let i = 0; i < 30; i++) main.frame(1 / 60);
            expect(main.getState().pitch).toBeGreaterThan(s.pitch);
            expect(main.getState().run.time).toBe(s.run.time);
            // A restart from there is an ordinary run, which plays.
            dom.el('pause-btn').click();
            dom.el('restart-btn').click();
            expect(main.getState()).toMatchObject({ phase: 'playing', stopped: false });
            for (let i = 0; i < 60; i++) main.frame(1 / 60);
            expect(main.getState().run.time).toBeCloseTo(1, 6);
        });

        test('?weather= holds the storm where the address says, before a run and all the way through one', async () => {
            const main = await boot({ hostname: 'localhost', search: '?weather=1' });
            expect(main.getState().weather).toBe(1);
            main.frame(1 / 60);
            expect(main.getState().storm.raining).toBe(true);
            dom.el('start-btn').click();
            for (let i = 0; i < 300; i++) main.frame(1 / 60);
            // Nothing has been released that would have brought a storm.
            expect(main.getState().run.released).toBe(1);
            expect(main.getState().weather).toBe(1);
            dom.uninstall();
            dom = null;
            const mild = await boot({ hostname: 'localhost', search: '?weather=0.6&t=120&difficulty=medium' });
            expect(mild.getState().weather).toBe(0.6);
            for (let i = 0; i < 120; i++) mild.frame(1 / 60);
            expect(mild.getState().weather).toBe(0.6);
            dom.uninstall();
            dom = null;
            // Held at the opening, with a run far enough in that its own
            // weather would have come on.
            // (A hundred seconds: since the titans walk faster, 2026-11-25, a
            // Medium run nobody defends is lost by a hundred and twenty.)
            const dry = await boot({ hostname: 'localhost', search: '?weather=0&t=100&difficulty=medium' });
            for (let i = 0; i < 120; i++) dry.frame(1 / 60);
            expect(dry.getState().run.released).toBeGreaterThanOrEqual(3);
            expect(dry.getState().weather).toBe(0);
            dom.uninstall();
            dom = null;
            // Easy, where an undefended run has two of five out by then: the
            // storm follows the share of a run's titans released, and Medium's
            // thirteen (2026-11-25) hold three back while three live.
            const free = await boot({ hostname: 'localhost', search: '?t=120&difficulty=easy' });
            for (let i = 0; i < 120; i++) free.frame(1 / 60);
            expect(free.getState().weather).toBeGreaterThan(0.1);
        });

        test('in the storm a stroke falls behind each release, and a new run starts the storm again', async () => {
            const main = await boot({ hostname: 'localhost', search: '?weather=1' });
            dom.el('start-btn').click();
            // The first titan sets out at two seconds, and its stroke comes
            // a little after. Nothing else is due this soon.
            for (let i = 0; i < 6 * 60; i++) main.frame(1 / 60);
            expect(main.getState().run.released).toBe(1);
            expect(main.getState().storm.asked).toBe(1);
            expect(main.getState().storm.struck).toBe(1);
            dom.el('pause-btn').click();
            dom.el('restart-btn').click();
            expect(main.getState().storm).toMatchObject({ asked: 0, struck: 0 });
            for (let i = 0; i < 6 * 60; i++) main.frame(1 / 60);
            expect(main.getState().storm.asked).toBe(1);
        });

        test('NO STROKE ROUND AN AIR STRIKE\'S LANDING: the one behind a release is dropped when a strike lands on top of it', async () => {
            // Medium sends its second titan at forty-seven seconds, so its
            // stroke is due a little before fifty. A strike called at forty
            // lands at fifty.
            const strokes = async (call) => {
                const main = await boot({ hostname: 'localhost', search: '?weather=1&difficulty=medium' });
                dom.el('start-btn').click();
                const key = (code, type = 'keydown') => fire(dom.documentStub, type, { code, target: dom.documentStub.body, preventDefault() {} });
                for (let i = 0; i < 39 * 60; i++) main.frame(1 / 60);
                if (call) {
                    key('ArrowDown');
                    for (let i = 0; i < 30; i++) main.frame(1 / 60);
                    key('ArrowDown', 'keyup');
                    key('KeyG');
                    for (let i = 0; i < 30; i++) main.frame(1 / 60);
                } else {
                    for (let i = 0; i < 60; i++) main.frame(1 / 60);
                }
                for (let i = 0; i < 14 * 60; i++) main.frame(1 / 60);
                const s = main.getState();
                dom.uninstall();
                dom = null;
                return { struck: s.storm.struck, air: s.run.used.air, released: s.run.released, time: s.run.time };
            };
            const without = await strokes(false);
            const withStrike = await strokes(true);
            expect(withStrike.air).toBe(1);
            expect(without.air).toBe(0);
            expect(without.released).toBe(2);
            expect(withStrike.released).toBe(2);
            expect(withStrike.struck).toBe(without.struck - 1);
        });

        test('?flash HOLDS A STROKE OF LIGHTNING at its brightest, in the storm, with the city shown by it', async () => {
            const main = await boot({ hostname: 'localhost', search: '?flash' });
            main.frame(1 / 60);
            const s = main.getState();
            expect(s.storm.held).toBe(CONFIG.qa.flash);
            expect(s.flash).toBeGreaterThan(0.3);
            expect(s.weather).toBe(1);
            expect(s.city.shown).toBe(true);
            // Held: frames go by and it is the same flash.
            for (let i = 0; i < 120; i++) main.frame(1 / 60);
            expect(main.getState().flash).toBe(s.flash);
            // The moment asked for, and a later one is dimmer.
            dom.uninstall();
            dom = null;
            const late = await boot({ hostname: 'localhost', search: '?flash=0.25&pose=walker&d=640' });
            late.frame(1 / 60);
            expect(late.getState().storm.held).toBe(0.25);
            expect(late.getState().flash).toBeGreaterThan(0);
            expect(late.getState().flash).toBeLessThan(s.flash);
            expect(late.getState().mode).toBe('pose');
        });

        test('?wheel=far stands the wheel at the other of its two places', async () => {
            const main = await boot({ hostname: 'localhost', search: '?wheel=far' });
            expect(main.getState().city.wheel).toEqual(CONFIG.city.wheel.sites.far);
            dom.uninstall();
            dom = null;
            const plain = await boot({ hostname: 'localhost', search: '?stats' });
            expect(plain.getState().city.wheel).toEqual(CONFIG.city.wheel.sites[CONFIG.city.wheel.site]);
        });

        test('THE FOG IS OFF UNLESS IT IS ASKED FOR: the city is drawn, and ?fog=on brings the fog back and hides it', async () => {
            for (const search of ['?pose=walker', '?fog=off', '']) {
                const main = await boot({ hostname: 'localhost', search });
                main.frame(1 / 60);
                expect([search, main.getState().foggy, main.getState().city.shown]).toEqual([search, false, true]);
                dom.uninstall();
                dom = null;
            }
            const foggy = await boot({ hostname: 'localhost', search: '?fog=on&pose=walker' });
            foggy.frame(1 / 60);
            expect(foggy.getState().foggy).toBe(true);
            expect(foggy.getState().city.shown).toBe(false);
            dom.uninstall();
            dom = null;
            // In the fog, a flash of lightning shows the city for as long as
            // it lasts.
            const flash = await boot({ hostname: 'localhost', search: '?fog=on&flash' });
            flash.frame(1 / 60);
            expect(flash.getState()).toMatchObject({ foggy: true });
            expect(flash.getState().city.shown).toBe(true);
        });

        test('THE BACKGROUND DECIDES NOTHING: the same run, to the last number, with it off and with all of it', async () => {
            const played = async (search) => {
                const main = await boot({ hostname: 'localhost', search });
                // Hold the trigger down on whatever is straight ahead.
                fire(dom.documentStub, 'keydown', { code: 'Space', target: dom.documentStub.body, preventDefault() {} });
                for (let i = 0; i < 30 * 60; i++) main.frame(1 / 60);
                const s = main.getState();
                dom.uninstall();
                dom = null;
                return { run: s.run, ambient: s.ambient };
            };
            // From a minute in: the first walker is out and coming, and
            // between one titan's shape showing and the next breaking the
            // ground there is room for a set piece to begin.
            const off = await played('?t=60&difficulty=medium&ambient=off');
            const high = await played('?t=60&difficulty=medium&ambient=high');
            const mid = await played('?t=60&difficulty=medium');
            expect(high.run).toEqual(off.run);
            expect(mid.run).toEqual(off.run);
            // And the run was a real one: rounds were fired and landed.
            expect(off.run.fired).toBeGreaterThan(100);
            expect(off.run.time).toBeCloseTo(90, 1);
            // With it off there was none of it, and with it on there was.
            expect(off.ambient).toMatchObject({ begun: 0, rounds: 0, tracers: 0 });
            expect(high.ambient.rounds).toBeGreaterThan(20);
            expect(high.ambient.begun).toBeGreaterThan(0);
            expect(mid.ambient.rounds).toBeGreaterThan(0);
            expect(mid.ambient.rounds).toBeLessThan(high.ambient.rounds);
        });

        test('T6, A TITAN KNOCKS DOWN WHAT IT WALKS THROUGH: by the time it is at the airliners something is flattened, the soldiers are aiming at it, and a new run stands it all up', async () => {
            const main = await boot({ hostname: 'localhost', search: '?difficulty=medium' });
            dom.el('start-btn').click();
            expect(main.getState().flattened).toBe(0);
            expect(main.getState().soldiers).toMatchObject({ aiming: false, firing: 0, cheering: false });
            expect(main.getState().soldiers.soldiers).toBeGreaterThan(30);
            // The first titan sets out at two seconds and is past the
            // barricade, four hundred meters on, within the minute.
            for (let i = 0; i < 62 * 60; i++) main.frame(1 / 60);
            const state = main.getState();
            expect(state.run.released).toBeGreaterThanOrEqual(1);
            expect(state.flattened).toBeGreaterThanOrEqual(1);
            expect(state.soldiers.aiming).toBe(true);
            // The rules are as they were: nothing here hurt it.
            expect(state.run.felled).toBe(0);
            dom.el('pause-btn').click();
            dom.el('restart-btn').click();
            expect(main.getState().flattened).toBe(0);
            expect(main.getState().soldiers.aiming).toBe(false);
        });

        test('T6, THE SAME RUN FLATTENS THE SAME THINGS: played twice the same way, the rules end on the same numbers and the airfield in the same state', async () => {
            const played = async (search) => {
                const main = await boot({ hostname: 'localhost', search });
                fire(dom.documentStub, 'keydown', { code: 'Space', target: dom.documentStub.body, preventDefault() {} });
                for (let i = 0; i < 25 * 60; i++) main.frame(1 / 60);
                const s = main.getState();
                dom.uninstall();
                dom = null;
                return s;
            };
            const loud = await played('?t=60&difficulty=medium');
            expect(loud.soldiers.aiming).toBe(true);
            expect(loud.flattened).toBeGreaterThanOrEqual(1);
            const again = await played('?t=60&difficulty=medium');
            expect(again.run).toEqual(loud.run);
            expect(again.flattened).toBe(loud.flattened);
        });

        test('?death= PLAYS A DEATH OVER AND OVER: the titan falls the way that blow fells it, crumbles, is gone, and falls again', async () => {
            const falls = {};
            for (const how of ['head', 'knee', 'blast']) {
                const main = await boot({ hostname: 'localhost', search: `?death=${how}` });
                expect(main.getState()).toMatchObject({ mode: 'pose', kind: 'walker' });
                main.frame(1 / 60);
                falls[how] = main.getState().death.fall;
                expect(main.getState().death.crumble).toBe(0);
                // It comes down, and then it crumbles.
                let most = 0;
                for (let i = 0; i < 5.5 * 60; i++) { main.frame(1 / 60); most = Math.max(most, main.getState().death.crumble); }
                expect(most).toBeGreaterThan(0.6);
                // And it begins again.
                let again = false;
                for (let i = 0; i < 3 * 60; i++) { main.frame(1 / 60); if (main.getState().death.crumble === 0) again = true; }
                expect([how, again]).toEqual([how, true]);
                dom.uninstall();
                dom = null;
            }
            expect(falls).toEqual({ head: 'topple', knee: 'crumple', blast: 'blast' });
        });

        test('?rise= PLAYS A CLIMB OVER AND OVER: the ground breaks, the titan comes up out of it and walks, and the next one climbs out', async () => {
            const main = await boot({ hostname: 'localhost', search: '?rise=apex' });
            expect(main.getState()).toMatchObject({ mode: 'loop', kind: 'apex' });
            expect(main.getState().qa.rise).toBe('apex');
            main.frame(1 / 60);
            expect(main.getState().rise).toMatchObject({ id: 1, state: 'rising', walked: 0 });
            // Half way up: the ground is open, things are in the air, and
            // the light has come up out of the pit.
            const rise = CONFIG.rise.seconds * Math.sqrt(2);
            let lit = 0;
            for (let i = 0; i < rise * 0.6 * 60; i++) { main.frame(1 / 60); lit = Math.max(lit, main.getState().breaches.lit); }
            const half = main.getState();
            expect(half.rise.state).toBe('rising');
            expect(half.rise.share).toBeGreaterThan(0.5);
            expect(half.breaches).toMatchObject({ open: 1, used: 1 });
            expect(lit).toBeGreaterThan(0);
            expect(half.motes.emitted).toBeGreaterThan(30);
            // Out, and walking.
            for (let i = 0; i < rise * 0.5 * 60; i++) main.frame(1 / 60);
            expect(main.getState().rise).toMatchObject({ id: 1, state: 'walking', share: 1 });
            expect(main.getState().rise.walked).toBeGreaterThan(0);
            // Three steps on, the next one is climbing out of fresh ground.
            let next = false;
            for (let i = 0; i < 30 * 60 && !next; i++) { main.frame(1 / 60); next = main.getState().rise.id === 2; }
            expect(next).toBe(true);
            expect(main.getState().rise.state).toBe('rising');
            expect(main.getState().breaches.used).toBeLessThanOrEqual(1);
            dom.uninstall();
            dom = null;
            // A posed titan is not a climb, and a kind nobody has is nothing.
            const posed = await boot({ hostname: 'localhost', search: '?pose=walker&rise=apex' });
            expect(posed.getState().qa.rise).toBeNull();
            dom.uninstall();
            dom = null;
            const wrong = await boot({ hostname: 'localhost', search: '?rise=giant' });
            expect(wrong.getState()).toMatchObject({ mode: 'game' });
            // And never on the public site.
            dom.uninstall();
            dom = null;
            const live = await boot({ hostname: 'www.scenexp.com', search: '?rise=apex' });
            expect(live.getState()).toMatchObject({ mode: 'game' });
            expect(live.getState().qa.rise).toBeNull();
        });

        test('A RUN, WITH NOBODY AT THE GUN: the first titan breaks the ground, a tower falls behind it, it throws a boulder that lands, and the seat is jolted', async () => {
            const main = await boot({ hostname: 'localhost' });
            dom.el('start-btn').click();
            let shook = 0;
            let falling = 0;
            let rocks = 0;
            let held = 0;
            const play = (seconds) => {
                for (let i = 0; i < seconds * 60; i++) {
                    main.frame(1 / 60);
                    const s = main.getState();
                    shook = Math.max(shook, s.shake);
                    falling = Math.max(falling, s.city.falling + s.city.fallen);
                    rocks = Math.max(rocks, s.run.rocks);
                }
            };
            // The transport is away as the run begins, and nothing has broken ground yet.
            play(1);
            expect(main.getState().ambient.sent).toBe(1);
            expect(main.getState().breaches).toMatchObject({ open: 0, used: 0 });
            const before = main.getState().motes.emitted;
            // Easy's first walker climbs out from two seconds in.
            play(12);
            expect(main.getState().run.released).toBe(1);
            expect(main.getState().breaches).toMatchObject({ open: 1, used: 1 });
            expect(main.getState().motes.emitted).toBeGreaterThan(before + 40);
            expect(falling).toBe(1);
            expect(shook).toBeGreaterThan(0);
            // It walks to its distance and throws, and nobody shoots it down.
            play(55);
            expect(rocks).toBe(1);
            expect(main.getState().run).toMatchObject({ landed: 1, shotDown: 0, felled: 0, fired: 0 });
            expect(main.getState().run.health).toBeLessThan(100);
            // A restart clears every bit of it.
            dom.el('pause-btn').click();
            dom.el('restart-btn').click();
            main.frame(1 / 60);
            const fresh = main.getState();
            expect(fresh.breaches).toMatchObject({ open: 0, used: 0, lit: 0 });
            expect(fresh.city).toMatchObject({ falling: 0, fallen: 0 });
            expect(fresh.motes.soft + fresh.motes.solid).toBe(0);
            expect(fresh.shake).toBe(0);
            expect(fresh.losses).toBe(0);
            expect(fresh.run).toMatchObject({ rocks: 0, landed: 0, health: 100 });
            void held;
        });

        test('THE LINE TAKES LOSSES AND KEEPS THEM: guns go out and the trench thins as the emplacement is hurt, a repair brings none of it back, and a new run does', async () => {
            const main = await boot({ hostname: 'localhost' });
            dom.el('start-btn').click();
            for (let i = 0; i < 30; i++) main.frame(1 / 60);
            const all = main.getState().soldiers.soldiers;
            expect(main.getState()).toMatchObject({ losses: 0 });
            expect(main.getState().soldiers.standing).toBe(all);
            // The line is hurt, by whatever hurt it.
            main.__test__.sim().state.health = 45;
            for (let i = 0; i < 30; i++) main.frame(1 / 60);
            expect(main.getState().losses).toBe(2);
            expect(main.getState().ambient.out).toBe(2);
            const left = main.getState().soldiers.standing;
            expect(left).toBeLessThan(all);
            expect(dom.el('hud-notice').textContent).toBe('A gun on the line is down.');
            // Mended: the emplacement is whole, and the line is as it was left.
            main.__test__.sim().state.health = 100;
            for (let i = 0; i < 30; i++) main.frame(1 / 60);
            expect(main.getState().losses).toBe(2);
            expect(main.getState().ambient.out).toBe(2);
            expect(main.getState().soldiers.standing).toBe(left);
            // Worse again: the last of it.
            main.__test__.sim().state.health = 10;
            for (let i = 0; i < 30; i++) main.frame(1 / 60);
            expect(main.getState().losses).toBe(3);
            expect(dom.el('hud-notice').textContent).toBe('The line is breaking. Hold it.');
            dom.el('pause-btn').click();
            dom.el('restart-btn').click();
            for (let i = 0; i < 5; i++) main.frame(1 / 60);
            expect(main.getState().losses).toBe(0);
            expect(main.getState().ambient.out).toBe(0);
            expect(main.getState().soldiers.standing).toBe(all);
        });

        test('?fog=thin pushes the fog out to its two far distances, for setting beside the bank, and the page is otherwise itself', async () => {
            const main = await boot({ hostname: 'localhost', search: '?fog=thin&pose=walker&d=640' });
            main.frame(1 / 60);
            expect(main.getState().qa).toMatchObject({ fog: true, thin: true });
            expect(main.getState().foggy).toBe(true);
            expect(main.getState().city.shown).toBe(false);
            dom.uninstall();
            dom = null;
            const plain = await boot({ hostname: 'localhost', search: '?pose=walker&d=640' });
            expect(plain.getState().qa.thin).toBe(false);
        });

        test('NOT FROM THE PUBLIC SITE: the setting\'s addresses there are the ordinary page, in the opening\'s weather', async () => {
            for (const search of ['?weather=1', '?flash', '?wheel=far', '?fog=on', '?fog=thin', '?ambient=high']) {
                const main = await boot({ search });
                main.frame(1 / 60);
                const s = main.getState();
                // No fog, so the city is drawn, as it is for every visitor.
                expect([search, s.weather, s.flash, s.storm.held, s.foggy, s.city.shown]).toEqual([search, 0, 0, null, false, true]);
                expect(s.qa.ambient).toBeNull();
                expect(s.city.wheel).toEqual(CONFIG.city.wheel.sites[CONFIG.city.wheel.site]);
                dom.uninstall();
                dom = null;
            }
        });

        test('NOT FROM THE PUBLIC SITE: ?strike there is the ordinary page', async () => {
            const main = await boot({ search: '?strike=9.5' });
            expect(main.getState()).toMatchObject({ phase: 'briefing', card: 'briefing', stopped: false, run: null });
            expect(cardsUp()).toEqual(['briefing']);
        });

        test('?weapon= is a run with that weapon already in hand, on the gun and on the HUD', async () => {
            for (const [weapon, name] of [['rockets', 'Rockets']]) {
                const main = await boot({ hostname: 'localhost', search: `?weapon=${weapon}&difficulty=medium` });
                const s = main.getState();
                expect(s).toMatchObject({ phase: 'playing', card: null, stopped: false });
                expect(s.run.time).toBeCloseTo(CONFIG.qa.weapon.start, 6);
                expect(s.run.weapon).toBe(weapon);
                // On the gun at once, level: the dip of a change is not what is being looked at.
                expect(s.gunPose).toMatchObject({ weapon, dip: 0 });
                main.frame(1 / 60);
                expect(dom.el('weapon-name').textContent).toBe(name);
                expect(dom.el('belt-count').textContent).toBe(String(CONFIG.weapons[weapon].shots));
                dom.uninstall();
            }
            // A start time of its own is kept.
            const late = await boot({ hostname: 'localhost', search: '?weapon=rockets&t=30' });
            expect(late.getState().run.time).toBeCloseTo(30, 6);
        });

        test('?weapon=…&shot= fires it at the nearest titan for that long and HOLDS the moment', async () => {
            // Rockets for a second and a half, at a walker still 330 meters
            // out: two in the air, with their smoke.
            let main = await boot({ hostname: 'localhost', search: '?weapon=rockets&shot=1.5&t=50&difficulty=medium' });
            let s = main.getState();
            expect(s).toMatchObject({ phase: 'playing', stopped: true });
            expect(s.run.fired).toBe(2);
            expect(s.weapons.rockets).toBe(2);
            expect(s.weapons.bursts).toBeGreaterThan(5);
            expect(s.pitch).toBeGreaterThan(0);
            for (let i = 0; i < 60; i++) main.frame(1 / 60);
            expect(main.getState().run.time).toBe(s.run.time);
            expect(main.getState().weapons).toEqual(s.weapons);
            dom.uninstall();

            // The retired weapons are the ordinary run: nothing in hand.
            main = await boot({ hostname: 'localhost', search: '?weapon=lance&shot=0.1&difficulty=medium' });
            s = main.getState();
            expect(s.stopped).toBe(false);
            expect(s.run === null || s.run.weapon === 'mg').toBe(true);
        });

        test('NOT FROM THE PUBLIC SITE: ?weapon there is the ordinary page', async () => {
            const main = await boot({ search: '?weapon=rockets&shot=0.1' });
            expect(main.getState()).toMatchObject({ phase: 'briefing', card: 'briefing', stopped: false, run: null });
        });

        test('?card= holds a card open, and ?end= the end card with sample numbers', async () => {
            let main = await boot({ hostname: 'localhost', search: '?card=pause&difficulty=hard' });
            expect(main.getState()).toMatchObject({ phase: 'paused', card: 'pause', difficulty: 'hard' });
            expect(cardsUp()).toEqual(['pause']);
            expect(dom.el('pause-summary').textContent).toMatch(new RegExp(`^Hard\\. ${CONFIG.waves.hard.length} titans left`));
            dom.uninstall();

            main = await boot({ hostname: 'localhost', search: '?card=settings' });
            expect(cardsUp()).toEqual(['settings']);
            expect(main.getState().phase).toBe('briefing');
            dom.uninstall();

            main = await boot({ hostname: 'localhost', search: '?end=won&difficulty=medium' });
            expect(cardsUp()).toEqual(['end']);
            expect(dom.el('end-title').textContent).toBe('The line held');
            expect(dom.el('end-felled').textContent).toBe(`${CONFIG.waves.medium.length} of ${CONFIG.waves.medium.length}`);
            expect(dom.el('end-best-label').textContent).toBe('Best time on Medium');
            dom.uninstall();

            main = await boot({ hostname: 'localhost', search: '?end=lost' });
            expect(dom.el('end-title').textContent).toBe('The line fell');
            expect(dom.el('end-summary').textContent).toMatch(/^It fell at titan 4 of 5\./);
            expect(dom.el('end-best').textContent).toBe('None yet');
        });

        test('NEXT ON SCENEXP: the end card names one experience, Earth Defense, in the shared promo card, built once at boot with a lazy picture, ahead of the link to all of them', async () => {
            const main = await boot({ hostname: 'localhost', search: '?end=won' });
            expect(cardsUp()).toEqual(['end']);
            const host = dom.el('end-promo');
            expect(host.children).toHaveLength(1);
            const card = host.children[0];
            expect([card.tagName, card.className, card.id, card.href]).toEqual(['A', 'promo-card', 'end-next-link', '/earthdefense/']);
            const art = card.children[0];
            expect([art.loading, art.alt]).toEqual(['lazy', '']);
            expect(card.textContent).toContain('Next on SceneXP');
            expect(card.textContent).toContain('Earth Defense');
            // Once: a host that has its card is left alone, and no host is no card.
            expect(main.fillEndPromo(host)).toBeNull();
            expect(host.children).toHaveLength(1);
            expect(main.fillEndPromo(null)).toBeNull();
            // On the page: inside the end card, after the share, before the link to all of them.
            const page = await readFile(PAGE, 'utf8');
            const end = page.slice(page.indexOf('id="end-card"'));
            expect(end.indexOf('id="end-share"')).toBeLessThan(end.indexOf('id="end-promo"'));
            expect(end.indexOf('id="end-promo"')).toBeLessThan(end.indexOf('id="end-home-link"'));
            expect(end.indexOf('id="end-home-link"')).toBeLessThan(end.indexOf('</div>\n    </div>'));
        });
    });
});

describe('the orchestrator\'s pure pieces', () => {
    const lanes = buildLanes(CONFIG);
    const lane = laneById(lanes, CONFIG.loop.lane);
    const walker = buildOf('walker', CONFIG.titans);
    let main;

    beforeAll(async () => {
        // Imported with no `document`, so it does not boot.
        main = await import('../www/titan/js/main.js');
    });

    test('the loop walks at the titan\'s own speed, stops at the end of its lane, waits, and starts again', () => {
        // The lane a walker really walks: whole steps and a closing half.
        const own = laneOf('walker', CONFIG.loop.lane, CONFIG);
        const end = own.length;
        let s = { walked: 0, held: 0 };
        s = main.loopWalk(s.walked, s.held, 1, walker, own, 5);
        expect(s).toEqual({ walked: speedOf(walker), held: 0 });
        // A long way down the lane, it never overshoots the end of it.
        s = main.loopWalk(end - 1, 0, 10, walker, own, 5);
        expect(s).toEqual({ walked: end, held: 0 });
        expect(end / walker.step - own.steps).toBeCloseTo(0.5, 9);
        // It stands there...
        s = main.loopWalk(end, 0, 2, walker, own, 5);
        expect(s).toEqual({ walked: end, held: 2 });
        s = main.loopWalk(end, 2, 2.9, walker, own, 5);
        expect(s).toEqual({ walked: end, held: 4.9 });
        // ...and then starts again from the fog.
        expect(main.loopWalk(end, 4.9, 0.2, walker, own, 5)).toEqual({ walked: 0, held: 0 });
    });

    test('a titan is drawn part way between where the rules had it and where they have it', () => {
        const own = laneOf('walker', 2, CONFIG);
        const before = walkPlacement(walker, own, 200, CONFIG.gait);
        const after = walkPlacement(walker, own, 200.13, CONFIG.gait);
        const half = main.between(before, after, 0.5);
        for (const key of ['x', 'y', 'z', 'heading']) {
            expect(half.place[key]).toBeCloseTo((before.place[key] + after.place[key]) / 2, 12);
        }
        expect(half.pose.thighL.x).toBeCloseTo((before.pose.thighL.x + after.pose.thighL.x) / 2, 12);
        // The joints it draws are between the two, not beyond either.
        const a = jointsOf(walker, before.pose, before.place).headTop;
        const b = jointsOf(walker, after.pose, after.place).headTop;
        const m = jointsOf(walker, half.pose, half.place).headTop;
        expect(Math.hypot(m[0] - a[0], m[2] - a[2])).toBeLessThan(Math.hypot(b[0] - a[0], b[2] - a[2]));
        // At the ends it is exactly one or the other, and a titan the rules
        // have only just released, with no step before it, is where it is.
        expect(main.between(before, after, 1)).toBe(after);
        expect(main.between(before, after, 0).place).toEqual({ ...before.place });
        expect(main.between(undefined, after, 0.3)).toBe(after);
    });

    test('the end card says the calls a run made, and what happened, in plain words', () => {
        expect(main.callsLine({ ammo: 0, repair: 0, air: 0 })).toBe('None');
        expect(main.callsLine({ ammo: 4, repair: 1, air: 1 })).toBe('6 (4 ammunition, 1 repair, 1 air strike)');
        expect(main.callsLine({ ammo: 0, repair: 2, air: 3 })).toBe('5 (2 repairs, 3 air strikes)');
        const won = { result: 'won', felled: 9, total: 9, difficulty: 'medium' };
        expect(main.endSummary({ ...won, isBest: true })).toBe('All 9 titans are down. Every transport got away. That is your best time on Medium.');
        expect(main.endSummary({ ...won, isBest: false })).toBe('All 9 titans are down. Every transport got away. Thank you for holding it.');
        // A loss says how close it was, and invites another go (PRD 13.9).
        const lost = main.endSummary({ result: 'lost', felled: 5, total: 9, difficulty: 'medium' });
        expect(lost).toMatch(/^It fell at titan 6 of 9\./);
        // THE CARD DOES NOT SAY IT TWICE: its title is "The line held" or
        // "The line fell", and the line under it never begins with either.
        for (const line of [lost, main.endSummary({ ...won, isBest: true }), main.endSummary({ ...won, isBest: false })]) {
            expect(line).not.toMatch(/The line (held|fell)/);
        }
        expect(lost).toMatch(/welcome to try again/);
        for (const line of [lost, main.endSummary({ ...won, isBest: true })]) expect(line).not.toMatch(/[—;]/);
    });

    test('a frozen titan is mid-stride, with its hips exactly as far away as asked', () => {
        for (const kind of Object.keys(CONFIG.titans.kinds)) {
            const build = buildOf(kind, CONFIG.titans);
            for (const distance of [635, 380, 200, 110]) {
                const f = main.frozenPlacement(build, lane, distance, CONFIG.qa.stride, CONFIG.gait);
                expect(f.range).toBeCloseTo(distance, 6);
                expect(rangeOf(f.place)).toBeCloseTo(distance, 6);
                expect(f.u).toBeCloseTo(CONFIG.qa.stride, 9);
                // Still a real stride: one sole on the ground, the other off it.
                const j = jointsOf(build, f.pose, f.place);
                const planted = j[`sole${f.planted}`][1];
                const swing = j[`sole${f.planted === 'L' ? 'R' : 'L'}`][1];
                expect(planted).toBeCloseTo(0, 6);
                expect(swing).toBeGreaterThan(0.5);
            }
        }
    });

    test('raising the gun to a head points it at the head', () => {
        const f = main.frozenPlacement(walker, lanes[4], 150, 0.3, CONFIG.gait);
        const at = main.lookAtHead(walker, f.pose, f.place, CONFIG.seat.eyeHeight);
        const head = jointsOf(walker, f.pose, f.place).headCenter;
        const flat = Math.hypot(head[0], head[2]);
        // The direction that yaw and pitch name passes through the head.
        const dir = [Math.sin(at.yaw) * Math.cos(at.pitch), Math.sin(at.pitch), -Math.cos(at.yaw) * Math.cos(at.pitch)];
        const far = Math.hypot(flat, head[1] - CONFIG.seat.eyeHeight);
        expect(dir[0] * far).toBeCloseTo(head[0], 6);
        expect(CONFIG.seat.eyeHeight + dir[1] * far).toBeCloseTo(head[1], 6);
        expect(dir[2] * far).toBeCloseTo(head[2], 6);
        // Lane 5 is to the right, and a head ninety meters up is above.
        expect(at.yaw).toBeGreaterThan(0);
        expect(at.pitch).toBeGreaterThan(0);
    });
});

describe('the page carries what the scene and the site need', () => {
    let html;
    let visible;
    let source;
    let hudSource;
    let css;
    beforeAll(async () => {
        html = await readFile(PAGE, 'utf8');
        visible = html.replace(/<!--[\s\S]*?-->/g, '');
        source = await readFile(new URL('../www/titan/js/main.js', import.meta.url), 'utf8');
        hudSource = await readFile(new URL('../www/titan/js/hud.js', import.meta.url), 'utf8');
        css = await readFile(new URL('../www/titan/css/experience.css', import.meta.url), 'utf8');
    });

    const meta = (key) => {
        const m = html.match(new RegExp(`<meta[^>]*(?:property|name)="${key}"[^>]*content="([^"]*)"`, 'i'));
        return m ? m[1] : null;
    };

    test('RELEASED (2026-11-29, as Ember Titans): open to search engines, a game to them, and its social card on disk in both forms', async () => {
        expect(html).not.toMatch(/name="robots"/);
        const game = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
        expect(game).toMatchObject({ '@type': 'VideoGame', name: 'Ember Titans', datePublished: '2026-11-29', image: meta('og:image') });
        expect(meta('og:title')).toBe('Ember Titans');
        expect(meta('twitter:title')).toBe('Ember Titans');
        expect(html).toContain('<title>Ember Titans | SceneXP</title>');
        // The JPEG for link previews, the WebP for the home page and the
        // end cards that recommend this game.
        for (const file of ['og-titan.jpg', 'og-titan.webp']) {
            const bytes = await readFile(new URL(`../www/titan/assets/${file}`, import.meta.url));
            expect([file, bytes.length > 10000]).toEqual([file, true]);
        }
        expect(visible).not.toMatch(/Titan Defense|still being built|early look/i);
    });

    test('the identity block points at this folder', () => {
        expect(html).toContain(`<link rel="canonical" href="${BASE}">`);
        expect(meta('og:url')).toBe(BASE);
        expect(html.match(/property="og:image"/g)).toHaveLength(1);
        expect(meta('og:image')).toBe(`${BASE}assets/og-titan.jpg?v=1`);
        expect(meta('twitter:image')).toBe(meta('og:image'));
        expect(meta('twitter:image:alt')).toBe(meta('og:image:alt'));
        const block = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
        expect(JSON.parse(block[1]).url).toBe(BASE);
    });

    test('a strict same-origin policy, and no sound yet', () => {
        const csp = html.match(/http-equiv="Content-Security-Policy"\s+content="([^"]*)"/);
        expect(csp[1]).toContain("default-src 'self'; script-src 'self'; style-src 'self'");
        expect(csp[1]).not.toMatch(/media-src/);
        // Nothing is styled by an attribute, which that policy would refuse.
        expect(visible).not.toMatch(/\sstyle="/);
    });

    test('EVERY ELEMENT THE PAGE\'S CODE LOOKS FOR IS ON THE PAGE', () => {
        // main.js and hud.js find their markup by id, so a renamed id fails
        // silently: the control is just gone.
        const list = source.match(/const ids = \[([\s\S]*?)\];/)[1];
        const mainIds = [...list.matchAll(/'([^']+)'/g)].map((m) => m[1]);
        const hudIds = [...hudSource.matchAll(/\$\('([^']+)'\)/g)].map((m) => m[1]);
        const direct = [...source.matchAll(/getElementById\('([^']+)'\)/g)].map((m) => m[1]);
        expect(mainIds.length).toBeGreaterThan(40);
        expect(hudIds.length).toBeGreaterThan(18);
        for (const id of new Set([...mainIds, ...hudIds, ...direct])) {
            expect([id, visible.includes(`id="${id}"`)]).toEqual([id, true]);
        }
        // And main.js reads nothing it did not list.
        for (const m of source.matchAll(/el\['([a-z0-9-]+)'\]/g)) expect([m[1], mainIds.includes(m[1])]).toEqual([m[1], true]);
    });

    test('FOUR REAL DIALOGS, each named by its own title, and hidden by a rule that takes them out of the layout', () => {
        const dialogs = [...visible.matchAll(/<div id="([a-z]+)-card" class="td-dialog hidden" role="dialog" aria-modal="true" aria-labelledby="([a-z-]+)"(?: aria-describedby="[a-z-]+")?>/g)];
        expect(dialogs.map((m) => m[1])).toEqual(CARDS);
        for (const [, card, title] of dialogs) {
            expect([card, new RegExp(`<h2 id="${title}" class="td-title">`).test(visible)]).toEqual([card, true]);
        }
        // The shared focus trap finds the open card by whether it is laid
        // out. A card that only faded would hold Tab for the whole of play.
        expect(css).toMatch(/\.td-dialog\.hidden,\s*\.game-hud \.hidden,\s*\.call-buttons \.hidden\s*\{\s*display: none;/);
        expect(source).toMatch(/installCardFocusTrap\(\{ signal \}\)/);
        // A hidden thing is compiled when it is first drawn. The strike's
        // marker and aircraft are shown for the one frame the shaders are
        // compiled on, and put away after, or the first call for air
        // support would stutter. Nothing here can draw, so the order is
        // held as text.
        expect(source).toMatch(/strikeView\.warm\(true\);\s*weaponView\.warm\(true\);\s*frame\(0\);[\s\S]{0,200}await warmShaders\([^;]*;\s*strikeView\.warm\(false\);\s*weaponView\.warm\(false\);/);
        expect(source).toMatch(/installCardScrollReset\(\{ signal \}\)/);
        // Each has a primary action for focus to land on.
        for (const id of ['start-btn', 'resume-btn', 'settings-done-btn', 'again-btn']) {
            expect(visible).toMatch(new RegExp(`<button id="${id}" type="button" class="td-primary">`));
        }
    });

    test('one heading for the page, and the HUD is not the shared stylesheet\'s #hud', () => {
        expect(visible.replace(/<noscript>[\s\S]*?<\/noscript>/g, '').match(/<h1/g)).toHaveLength(1);
        expect(visible).toMatch(/<h1 class="sr-only">Ember Titans<\/h1>/);
        expect(visible).toMatch(/<div id="game-hud" class="game-hud" aria-hidden="true">/);
        expect(visible).not.toMatch(/id="hud"/);
        // What the HUD shows is said, for a screen reader, by one polite region.
        expect(visible).toMatch(/<p id="announcer" class="sr-only" role="status" aria-live="polite"><\/p>/);
    });

    test('the briefing offers three difficulties and Chaos as one radio group, with Easy first and chosen', () => {
        const group = visible.match(/<fieldset class="td-levels">([\s\S]*?)<\/fieldset>/)[1];
        expect(group).toMatch(/<legend>Difficulty<\/legend>/);
        const radios = [...group.matchAll(/<input type="radio" name="level" id="level-([a-z]+)" value="([a-z]+)"( checked)?>/g)];
        expect(radios.map((m) => [m[1], m[2], Boolean(m[3])])).toEqual([
            ['easy', 'easy', true], ['medium', 'medium', false], ['hard', 'hard', false], ['chaos', 'chaos', false]
        ]);
        // Each says how many titans, and the numbers are the config's.
        const words = { 5: 'Five', 13: 'Thirteen', 19: 'Nineteen', 27: 'Twenty-seven' };
        for (const level of ['easy', 'medium', 'hard', 'chaos']) {
            expect(group).toMatch(new RegExp(`${words[CONFIG.waves[level].length]} titans[.,]`));
        }
        // Chaos says what makes it Chaos, and how many at once.
        expect(group).toContain('rocket launcher that never runs out');
        expect(group).toContain(`${['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][CONFIG.difficulty.chaos.limit]} at a time`);
        expect(group).toMatch(/<span id="best-chaos" class="td-level-best"><\/span>/);
    });

    test('the controls a visitor uses are named buttons, and the calls show their keys', () => {
        expect(visible).toMatch(/<button id="fire-btn" class="fire-btn" type="button" aria-label="Fire">/);
        expect(visible).toMatch(/<button id="pause-btn" class="ui-float menu-btn" type="button" title="Pause \(Esc\)" aria-label="Pause">/);
        expect(visible).toMatch(/<canvas id="game-canvas" role="img" aria-label="[^"]{20,}">/);
        for (const [call, key, label] of [['ammo', 'R', 'Ammo: request ammunition'], ['repair', 'F', 'Repair: call for repairs'], ['air', 'G', 'Air: call air support on the reticle']]) {
            const button = visible.match(new RegExp(`<button id="call-${call}" class="call-btn" type="button" aria-label="${label}">([\\s\\S]*?)</button>`));
            expect([call, Boolean(button)]).toEqual([call, true]);
            expect(button[1]).toContain(`<span class="call-key" aria-hidden="true">${key}</span>`);
        }
        // The settings card says the same keys in words.
        const controls = visible.match(/<dl class="td-controls">([\s\S]*?)<\/dl>/)[1];
        for (const key of ['R, or 1', 'F, or 2', 'G, or 3', 'Escape, or P']) expect(controls).toContain(key);
    });

    test('the settings are the four the store keeps, each a labelled control', () => {
        const limits = CONFIG.settings.lookSpeed;
        expect(visible).toContain(`<input type="range" id="look-speed" min="${limits.min}" max="${limits.max}" step="${limits.step}" value="${limits.start}">`);
        for (const id of ['look-speed', 'invert-look', 'calm-effects', 'show-prompts']) {
            expect([id, new RegExp(`<label class="td-(setting|check)" for="${id}">`).test(visible)]).toEqual([id, true]);
        }
        expect(visible).toMatch(/<input type="checkbox" id="show-prompts" checked>/);
    });

    test('NOTHING IS TOLD BY COLOR ALONE: a weak-point mark is another shape, bars carry numbers, a spent call is hollow', () => {
        const rule = (selector) => {
            const at = css.indexOf(`${selector} {`);
            return css.slice(at, css.indexOf('}', at));
        };
        // A hit is ticks drawn with gradients. A weak point is a bordered,
        // turned square: a different shape and a different size.
        expect(rule('.hit-mark.hit')).toMatch(/linear-gradient/);
        expect(rule('.hit-mark.weak')).toMatch(/border: 3px solid/);
        expect(rule('.hit-mark.weak')).toMatch(/transform: rotate\(45deg\)/);
        expect(rule('.hit-mark.weak')).toMatch(/width: 46px/);
        expect(rule('.hit-mark.hit')).not.toMatch(/border:/);
        // A spent pip keeps its place, is empty or part full, and has a
        // finer edge drawn in by the same amount, so the row does not
        // shift. NOT a dotted edge: on a ten pixel dot that is a cog.
        expect(rule('.radio-pip.spent')).toMatch(/background: transparent/);
        expect(rule('.radio-pip.spent')).toMatch(/border-width: 1px;\s*margin: 1px;/);
        expect(rule('.radio-pip')).toMatch(/border: 2px solid/);
        expect(rule('.radio-pip.spent')).not.toMatch(/dotted|dashed/);
        // Low health is a doubled frame and a word.
        expect(css).toMatch(/\.game-hud\.low-health \.health-track::after \{\s*content: "LOW";/);
        // A pip refills from the bottom, inside a dot that keeps its place.
        expect(rule('.radio-pip-fill')).toMatch(/bottom: 0;/);
        expect(rule('.radio-pip')).toMatch(/overflow: hidden/);
        // A call that would do nothing has a broken edge, a struck-through
        // name and a hollow key: three changes of shape, and no new color.
        expect(rule('.call-btn.unavailable')).toMatch(/border-style: dashed/);
        expect(rule('.call-btn.unavailable .call-name')).toMatch(/text-decoration: line-through/);
        expect(rule('.call-btn.unavailable .call-key')).toMatch(/background: transparent/);
        expect(rule('.call-btn.unavailable .call-key')).toMatch(/box-shadow: inset/);
        // It is not hidden, and can still be pressed.
        for (const selector of ['.call-btn.unavailable', '.is-touch .call-btn.unavailable']) {
            expect(rule(selector)).not.toMatch(/display: none|pointer-events: none|visibility: hidden/);
        }
        // A WEAPON ICON'S GLYPH IS ITS SHAPE, cut from a pale square: it has
        // no color, size or edge of its own. A rocket has seven corners.
        // (The flak cannon's burst and the lance's slash went with them.)
        const glyph = rule('.icon-glyph.rockets');
        expect(glyph).toMatch(/clip-path: polygon\(/);
        expect(glyph).not.toMatch(/background|color|width|height|border/);
        expect(glyph.match(/polygon\(([^)]*)\)/)[1].split(',')).toHaveLength(7);
        for (const gone of ['flak', 'lance']) expect(css.includes(`.icon-glyph.${gone}`)).toBe(false);
        expect(rule('.icon-glyph')).toMatch(/background: #fff4e4/);
        expect(visible).toMatch(/<div id="icon-marks"><\/div>/);
        // A repair's promise is hatched, so it is told from the fill by its
        // pattern, and the word beside the number says it again.
        expect(rule('.bar-promise')).toMatch(/repeating-linear-gradient/);
        expect(visible).toMatch(/id="health-promise" class="bar-promise"><\/span><span id="health-fill"/);
        expect(visible).toMatch(/id="health-number"[\s\S]{0,60}id="health-note" class="hud-note"/);
        // Every bar on the page has a number beside it.
        expect(visible).toMatch(/id="health-fill"[\s\S]{0,80}id="health-number"/);
        expect(visible).toMatch(/id="focus-fill"[\s\S]{0,80}id="focus-number"/);
        expect(visible).toMatch(/id="radio-pips"[\s\S]{0,80}id="radio-count"/);
    });

    test('touch targets are large enough to hit without looking, and far enough apart', () => {
        const touch = css.slice(css.indexOf('.is-touch .call-btn {'));
        expect(touch).toMatch(/width: 66px;\s*height: 54px;/);
        expect(css).toMatch(/\.is-touch \.call-buttons\.visible \{[^}]*gap: 14px;/);
        expect(css).toMatch(/\.fire-btn \{[^}]*width: 92px;\s*height: 92px;/);
        expect(css).toMatch(/\.td-quiet \{[^}]*min-height: 44px;/);
        expect(css).toMatch(/\.td-check \{[^}]*min-height: 44px;/);
    });

    test('the page\'s words keep the house style: no dashes for commas, no semicolons', () => {
        const text = visible.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '')
            .slice(visible.indexOf('<body')).replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ');
        expect(text).not.toMatch(/—/);
        expect(text).not.toMatch(/;/);
        expect(text).toMatch(/Take your post/);
    });

    test('the sheets load in cascade order, and the scene after three.js', () => {
        const shared = html.indexOf('rel="stylesheet" href="../shared/css/styles-1.0.0.min.css');
        const scene = html.indexOf('rel="stylesheet" href="css/experience.min.css');
        expect(shared).toBeGreaterThan(0);
        expect(scene).toBeGreaterThan(shared);
        expect(html.indexOf('src="js/main.min.js"')).toBeGreaterThan(html.indexOf('src="../lib/three/r186/three.min.js"'));
    });

    test('main.js keeps nothing in the browser itself, and sends no ping but through pings.js', () => {
        // The best times and settings are store.js's (T2, with their privacy
        // line). The usage pings (TASKS T12) are pings.js's: main.js only
        // tags the visit with the shared part (the phone, the hash).
        expect(source).not.toMatch(/localStorage|sessionStorage/);
        expect(source).not.toMatch(/\btrack(Final)?\(/);
        expect(source).toMatch(/import \{ setProofHash, setMobile \} from '\.\.\/\.\.\/shared\/js\/telemetry-1\.0\.0\.min\.js'/);
        expect(source).toMatch(/import \{ createPings \} from '\.\/pings\.min\.js'/);
    });
});
