// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * Integration smoke for the titan game's gray-box (www/titan, TASKS T0),
 * plus the page furniture.
 *
 * Three parts. main.js boots under the DOM and THREE stubs and is walked
 * through everything a visitor can do to it: the start card, the pause, a
 * lost pointer lock, a hidden tab, a browser with no WebGL 2, and the
 * screenshot states a local address can ask for. The orchestrator's pure
 * pieces are asserted on real numbers, since under the stub a position
 * reads back as zero. And the page carries what the scene and the site
 * need from it, the half nobody looks at in a browser.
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
const { speedOf } = await import('../www/titan/js/gait.js');
const { laneOf } = await import('../www/titan/js/titans.js');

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

    /** Boot the page. `hostname` and `search` are its address. */
    async function boot({ hostname = 'www.scenexp.com', search = '', touch = false, webgl = true } = {}) {
        installThree();
        dom = installDom();
        Object.assign(dom.windowStub.location, { hostname, search });
        if (touch) dom.windowStub.matchMedia = (media) => ({ media, matches: /coarse/.test(media) });
        if (!webgl) delete dom.windowStub.WebGL2RenderingContext;
        jest.resetModules();
        const main = await import('../www/titan/js/main.js');
        await flushAsync(40);
        return main;
    }

    const blockerHidden = () => dom.el('blocker').classList.contains('hidden');
    const shown = (id) => dom.el(id).classList.contains('visible');
    /** Run the animation loop's latest callback once. */
    const tick = () => dom.loops[dom.loops.length - 1]();

    test('it loads, hides the loading screen, and waits on the start card with its button focused', async () => {
        const main = await boot();
        expect(dom.el('loading-screen').classList.contains('hidden')).toBe(true);
        expect(dom.el('load-status').textContent).toBe('Ready');
        expect(main.getState().phase).toBe('card');
        expect(blockerHidden()).toBe(false);
        expect(dom.documentStub.activeElement).toBe(dom.el('start-btn'));
        // Nothing is live behind the card: no reticle, no trigger, no pause.
        for (const id of ['reticle', 'fire-btn', 'pause-btn']) expect([id, shown(id)]).toEqual([id, false]);
        expect(dom.loops.length).toBeGreaterThan(0);
        expect(() => { tick(); tick(); }).not.toThrow();
        // A titan is already out there, released and hidden in the fog: at
        // the release distance or up to one of its steps beyond it, since
        // its lane is stretched back to a whole number of them.
        const far = main.getState().range;
        expect(far).toBeGreaterThanOrEqual(CONFIG.stages.release - 1e-6);
        expect(far).toBeLessThan(CONFIG.stages.release + buildOf(CONFIG.loop.kind, CONFIG.titans).step);
        expect(far).toBeCloseTo(rangeOf(laneOf(CONFIG.loop.kind, CONFIG.loop.lane, CONFIG).from), 3);
        expect(main.getState().stage).toBe('hidden');
        expect(main.getState().kind).toBe(CONFIG.loop.kind);
    });

    test('the titan waits behind the card and walks once the visitor steps in', async () => {
        const main = await boot();
        main.frame(1);
        main.frame(1);
        expect(main.getState().walked).toBe(0);
        dom.el('start-btn').click();
        expect(main.getState().phase).toBe('playing');
        expect(blockerHidden()).toBe(true);
        for (const id of ['reticle', 'fire-btn', 'pause-btn']) expect([id, shown(id)]).toEqual([id, true]);
        main.frame(1);
        main.frame(0.5);
        const walker = buildOf('walker', CONFIG.titans);
        expect(main.getState().walked).toBeCloseTo(speedOf(walker) * 1.5, 9);
        expect(main.getState().range).toBeLessThan(rangeOf(laneOf('walker', CONFIG.loop.lane, CONFIG).from) - 5);
    });

    test('stepping in asks for the mouse on a desktop, and never on a phone', async () => {
        await boot();
        let asked = 0;
        dom.el('game-canvas').requestPointerLock = () => { asked += 1; };
        dom.el('start-btn').click();
        expect(asked).toBe(1);
        expect(dom.documentStub.body.classList.contains('is-touch')).toBe(false);
        dom.uninstall();

        await boot({ touch: true });
        asked = 0;
        dom.el('game-canvas').requestPointerLock = () => { asked += 1; };
        dom.el('start-btn').click();
        expect(asked).toBe(0);
        expect(dom.documentStub.body.classList.contains('is-touch')).toBe(true);
    });

    test('the pause button, Escape and P all bring the card back, and let go of the trigger', async () => {
        const main = await boot();
        for (const how of [
            () => dom.el('pause-btn').click(),
            () => fire(dom.documentStub, 'keydown', { code: 'Escape', target: dom.documentStub.body }),
            () => fire(dom.documentStub, 'keydown', { code: 'KeyP', target: dom.documentStub.body })
        ]) {
            dom.el('start-btn').click();
            expect(main.getState().phase).toBe('playing');
            fire(dom.documentStub, 'keydown', { code: 'Space', target: dom.documentStub.body });
            main.frame(0.05);
            expect(main.getState().rounds).toBeGreaterThan(0);
            how();
            expect(main.getState().phase).toBe('card');
            expect(blockerHidden()).toBe(false);
            expect(shown('reticle')).toBe(false);
            expect(dom.documentStub.activeElement).toBe(dom.el('start-btn'));
            // The trigger that was held is not held when they come back.
            const fired = main.getState().rounds;
            dom.el('start-btn').click();
            main.frame(0.5);
            expect(main.getState().rounds).toBe(fired);
            dom.el('pause-btn').click();
        }
    });

    test('P typed into a field is a letter, and a held Escape is one press', async () => {
        const main = await boot();
        dom.el('start-btn').click();
        fire(dom.documentStub, 'keydown', { code: 'KeyP', target: dom.documentStub.createElement('input') });
        expect(main.getState().phase).toBe('playing');
        fire(dom.documentStub, 'keydown', { code: 'Escape', target: dom.documentStub.body, repeat: true });
        expect(main.getState().phase).toBe('playing');
        fire(dom.documentStub, 'keydown', { code: 'Escape', target: dom.documentStub.body, defaultPrevented: true });
        expect(main.getState().phase).toBe('playing');
        fire(dom.documentStub, 'keydown', { code: 'Enter', target: dom.documentStub.body });
        expect(main.getState().phase).toBe('playing');
    });

    test('A LOCK THAT WAS HELD AND IS LOST IS A PAUSE. One that was never granted is not', async () => {
        const main = await boot();
        const canvas = dom.el('game-canvas');
        const setLock = (on) => {
            dom.documentStub.pointerLockElement = on ? canvas : null;
            fire(dom.documentStub, 'pointerlockchange');
        };
        // The browser refused: the change event says "not locked" and the
        // game carries on, aimed by the keys.
        dom.el('start-btn').click();
        setLock(false);
        expect(main.getState().phase).toBe('playing');
        // Granted, then taken away by Escape.
        setLock(true);
        expect(main.getState().phase).toBe('playing');
        setLock(false);
        expect(main.getState().phase).toBe('card');
        // And having paused, a stray "not locked" does not pause again or throw.
        dom.el('start-btn').click();
        setLock(false);
        expect(main.getState().phase).toBe('playing');
    });

    test('a pause hands the mouse back if it still has it', async () => {
        await boot();
        let released = 0;
        dom.documentStub.exitPointerLock = () => { released += 1; };
        dom.el('start-btn').click();
        dom.documentStub.pointerLockElement = dom.el('game-canvas');
        dom.el('pause-btn').click();
        expect(released).toBe(1);
    });

    test('a hidden tab, and a page put away, come back to the card and never to a live gun', async () => {
        const main = await boot();
        dom.el('start-btn').click();
        dom.documentStub.visibilityState = 'hidden';
        fire(dom.documentStub, 'visibilitychange');
        expect(main.getState().phase).toBe('card');
        dom.documentStub.visibilityState = 'visible';
        fire(dom.documentStub, 'visibilitychange');
        expect(main.getState().phase).toBe('card');
        dom.el('start-btn').click();
        fire(dom.windowStub, 'pagehide');
        expect(main.getState().phase).toBe('card');
    });

    test('the trigger fires rounds at the gun\'s rate, and only while the gun is live', async () => {
        const main = await boot();
        fire(dom.documentStub, 'keydown', { code: 'Space', target: dom.documentStub.body });
        main.frame(0.5);
        expect(main.getState().rounds).toBe(0);
        dom.el('start-btn').click();
        fire(dom.documentStub, 'keydown', { code: 'Space', target: dom.documentStub.body });
        // Primed: the first frame fires.
        main.frame(1 / 60);
        expect(main.getState().rounds).toBe(1);
        for (let i = 0; i < 60; i++) main.frame(1 / 60);
        expect(Math.abs(main.getState().rounds - (1 + CONFIG.gun.roundsPerSecond))).toBeLessThanOrEqual(1);
        expect(main.getState().tracers).toBeGreaterThan(0);
        expect(main.getState().tracers).toBeLessThanOrEqual(CONFIG.tracers.pool);
        // A frame a minute long is capped, not caught up on.
        const before = main.getState().rounds;
        main.frame(60);
        expect(main.getState().rounds - before).toBe(CONFIG.gun.maxPerFrame);
    });

    test('the window changing shape reaches the stage', async () => {
        await boot();
        dom.windowStub.innerWidth = 400;
        dom.windowStub.innerHeight = 860;
        expect(() => fire(dom.windowStub, 'resize')).not.toThrow();
        // Safari's pinch gestures are refused on this page.
        expect(fire(dom.documentStub, 'gesturestart').defaultPrevented).toBe(true);
    });

    test('a browser without WebGL 2 is told so and taken to the standard site', async () => {
        await boot({ webgl: false });
        expect(dom.el('loading-screen').classList.contains('hidden')).toBe(false);
        expect(dom.el('load-status').textContent).toMatch(/can't run the 3D view/);
        await jest.advanceTimersByTimeAsync(3000);
        expect(dom.replaced).toEqual(['/']);
    });

    describe('the screenshot states', () => {
        test('NOT FROM THE PUBLIC SITE: an address that names a pose is the ordinary page there', async () => {
            const main = await boot({ hostname: 'www.scenexp.com', search: '?pose=apex&d=110&look=up&stats&fog=off' });
            expect(main.getState().qa.frozen).toBe(false);
            expect(main.getState().phase).toBe('card');
            expect(main.getState().kind).toBe('walker');
            expect(main.getState().pitch).toBe(0);
            expect(dom.windowStub.titanState).toBeUndefined();
            expect(dom.documentStub.body.children.some((c) => c.id === 'qa-stats')).toBe(false);
        });

        test('on a local server a posed titan is frozen at its distance, with no start card', async () => {
            const main = await boot({ hostname: 'localhost', search: '?pose=walker&d=360' });
            expect(main.getState().phase).toBe('playing');
            expect(blockerHidden()).toBe(true);
            expect(main.getState().range).toBeCloseTo(360, 6);
            expect(main.getState().stage).toBe('emerged');
            main.frame(2);
            main.frame(2);
            expect(main.getState().range).toBeCloseTo(360, 6);
            // The gun still turns, so the capture can be framed.
            fire(dom.documentStub, 'keydown', { code: 'ArrowRight', target: dom.documentStub.body });
            main.frame(0.2);
            expect(main.getState().yaw).toBeGreaterThan(0);
            // And a hidden tab does not throw a capture session back to a card.
            dom.documentStub.visibilityState = 'hidden';
            fire(dom.documentStub, 'visibilitychange');
            expect(main.getState().phase).toBe('playing');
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

        test('?walk= changes the loop\'s titan and keeps the start card, and ?stats puts the readout up', async () => {
            const main = await boot({ hostname: 'localhost', search: '?walk=strider&stats' });
            expect(main.getState().kind).toBe('strider');
            expect(main.getState().phase).toBe('card');
            const readout = dom.documentStub.body.children.find((c) => c.id === 'qa-stats');
            expect(readout).toBeDefined();
            expect(readout.getAttribute('aria-hidden')).toBe('true');
            for (let i = 0; i < 40; i++) main.frame(1 / 60);
            expect(readout.textContent).toMatch(/fps/);
            expect(readout.textContent).toMatch(/titan \d+ m · hidden/);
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
        const lane = laneOf('walker', CONFIG.loop.lane, CONFIG);
        const end = lane.length;
        let s = { walked: 0, held: 0 };
        s = main.loopWalk(s.walked, s.held, 1, walker, lane, 5);
        expect(s).toEqual({ walked: speedOf(walker), held: 0 });
        // A long way down the lane, it never overshoots the end of it.
        s = main.loopWalk(end - 1, 0, 10, walker, lane, 5);
        expect(s).toEqual({ walked: end, held: 0 });
        expect(end / walker.step - lane.steps).toBeCloseTo(0.5, 9);
        // It stands there...
        s = main.loopWalk(end, 0, 2, walker, lane, 5);
        expect(s).toEqual({ walked: end, held: 2 });
        s = main.loopWalk(end, 2, 2.9, walker, lane, 5);
        expect(s).toEqual({ walked: end, held: 4.9 });
        // ...and then starts again from the fog.
        expect(main.loopWalk(end, 4.9, 0.2, walker, lane, 5)).toEqual({ walked: 0, held: 0 });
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
    let source;
    beforeAll(async () => {
        html = await readFile(PAGE, 'utf8');
        source = await readFile(new URL('../www/titan/js/main.js', import.meta.url), 'utf8');
    });

    const meta = (key) => {
        const m = html.match(new RegExp(`<meta[^>]*(?:property|name)="${key}"[^>]*content="([^"]*)"`, 'i'));
        return m ? m[1] : null;
    };

    test('UNLISTED: noindex, and its card is still to come', () => {
        expect(html).toMatch(/<meta name="robots" content="noindex, nofollow">/);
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
    });

    test('EVERY ELEMENT main.js LOOKS FOR IS ON THE PAGE', () => {
        // It finds its markup by id, so a renamed id fails silently: the
        // control is just gone.
        const ids = [...source.matchAll(/getElementById\('([^']+)'\)/g)].map((m) => m[1]);
        expect(ids.length).toBeGreaterThanOrEqual(10);
        for (const id of new Set(ids)) {
            expect([id, html.includes(`id="${id}"`)]).toEqual([id, true]);
        }
    });

    test('the start card has the page\'s heading, a real button, and the way to the directory', () => {
        expect(html).toMatch(/<h1 id="card-title" class="title">/);
        // The welcome overlay fades out and stays laid out, so it must not
        // claim to be a modal dialog: the shared focus trap would then hold
        // Tab inside a card nobody can see. The real cards arrive at T2.
        expect(html.replace(/<!--[\s\S]*?-->/g, '')).not.toMatch(/aria-modal/);
        expect(source).not.toMatch(/installCardFocusTrap/);
        expect(html).toMatch(/<button id="start-btn" type="button" class="start-btn">Take your post<\/button>/);
        expect(html).toContain('id="explore-link" class="welcome-explore" href="/"');
        // It says how to aim, fire and pause with a mouse, a keyboard and a thumb.
        const hint = html.match(/<div class="controls-hint">([\s\S]*?)<\/div>/)[1].replace(/\s+/g, ' ');
        for (const word of ['mouse', 'arrow keys', 'finger', 'space bar', 'Escape']) expect(hint).toContain(word);
    });

    test('the trigger and the pause are named buttons, and the reticle is decoration', () => {
        expect(html).toMatch(/<button id="fire-btn" class="fire-btn" type="button" aria-label="Fire">/);
        expect(html).toMatch(/<button id="pause-btn" class="ui-float menu-btn" type="button" title="Pause \(Esc\)" aria-label="Pause">/);
        expect(html).toMatch(/<div id="reticle" class="reticle" aria-hidden="true">/);
        expect(html).toMatch(/<canvas id="game-canvas" role="img" aria-label="[^"]{20,}">/);
    });

    test('the sheets load in cascade order, and the scene after three.js', () => {
        const shared = html.indexOf('rel="stylesheet" href="../shared/css/styles-1.0.0.min.css');
        const scene = html.indexOf('rel="stylesheet" href="css/experience.min.css');
        expect(shared).toBeGreaterThan(0);
        expect(scene).toBeGreaterThan(shared);
        expect(html.indexOf('src="js/main.min.js"')).toBeGreaterThan(html.indexOf('src="../lib/three/r186/three.min.js"'));
    });

    test('nothing is kept in the browser yet, and nothing is sent', () => {
        // The best times and settings arrive at T2 with their privacy line,
        // and the usage pings at T11.
        expect(source).not.toMatch(/localStorage|sessionStorage/);
        expect(source).not.toMatch(/telemetry/);
    });
});
