// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * Integration smoke for the campfire's page (www/nightmare), plus the page
 * furniture.
 *
 * Two parts. main.js boots under the DOM and THREE stubs: it loads, opens
 * on its one card, lets the visitor look round once the card is away, says
 * how in one line for as long as they have not, ticks, falls back without
 * WebGL 2, and stages whichever of the look proof's frames a local address
 * asks for, with nothing over it, for a capture. And the page carries what
 * the scene and the site need from it, the half nobody looks at in a
 * browser.
 *
 * The scene is unlisted (tests/directory.test.mjs UNRELEASED), and this
 * suite holds the page's own half of that bargain.
 *
 * Under the stub a position reads back as nothing, so what is drawn is
 * measured in tests/nightmare-stage and tests/nightmare-air, on real
 * three.js, and the input's own rules in tests/nightmare-look.
 */
import { jest } from '@jest/globals';
import { readFile } from 'node:fs/promises';
import { installThree } from './helpers/three-stub.mjs';
import { installDom, flushAsync, fire } from './helpers/dom-stub.mjs';

const PAGE = new URL('../www/nightmare/index.html', import.meta.url);
const BASE = 'https://www.scenexp.com/nightmare/';

const { NIGHTMARE_CONFIG: CONFIG } = await import('../www/nightmare/js/config.js');

const DEG = Math.PI / 180;

describe('main.js, booted without a browser', () => {
    let dom;
    let main;

    beforeEach(() => {
        jest.useFakeTimers({ doNotFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'queueMicrotask', 'nextTick', 'setImmediate'] });
    });
    afterEach(() => {
        if (main && main.__test__) main.__test__.dispose();
        main = null;
        jest.clearAllTimers();
        jest.useRealTimers();
        if (dom) dom.uninstall();
        dom = null;
    });

    /** Boot the page. `hostname` and `search` are its address. `lockable`
     *  gives the canvas a mouse to hand over, and counts the asks. */
    async function boot({ hostname = 'www.scenexp.com', search = '', touch = false, webgl = true, still = false, lockable = false } = {}) {
        installThree();
        dom = installDom();
        Object.assign(dom.windowStub.location, { hostname, search });
        dom.windowStub.matchMedia = (media) => ({
            media,
            matches: (touch && /coarse/.test(media)) || (still && /reduced-motion/.test(media))
        });
        if (!webgl) delete dom.windowStub.WebGL2RenderingContext;
        dom.asked = 0;
        if (lockable) dom.el('game-canvas').requestPointerLock = () => { dom.asked += 1; };
        jest.resetModules();
        main = await import('../www/nightmare/js/main.js');
        await flushAsync(40);
        return main;
    }
    const key = (type, code) => fire(dom.documentStub, type, { code, target: dom.documentStub.body });
    const lock = (on = true) => {
        dom.documentStub.pointerLockElement = on ? dom.el('game-canvas') : null;
        fire(dom.documentStub, 'pointerlockchange');
    };
    const tick = (frames = 1) => {
        for (let i = 0; i < frames; i++) main.frame(1 / 60);
    };

    test('it loads, puts the loading screen away, and opens on its one card', async () => {
        await boot();
        const state = main.getState();
        expect(state.phase).toBe('notice');
        expect(dom.el('loading-screen').classList.contains('hidden')).toBe(true);
        expect(dom.el('notice-card').classList.contains('hidden')).toBe(false);
        expect(dom.el('load-status').textContent).toBe('Ready');
        // The woods are all there, and nobody is in them.
        expect(state.trunks).toBe(CONFIG.woods.near.count + CONFIG.woods.far.count);
        expect(state.treeTriangles).toBeGreaterThan(10000);
        expect(state.figures).toBe(0);
        expect(state.frame.name).toBe(undefined);
        expect(state.frame.figures).toEqual([]);
        expect(state.frame.fuel).toBe(CONFIG.qa.home.fuel);
        expect(dom.loops).toHaveLength(1);
        // The view starts at home, and no readout is over a visitor's page.
        expect(state.view.yaw).toBeCloseTo(CONFIG.qa.home.yaw * DEG, 12);
        expect(state.view.pitch).toBeCloseTo(CONFIG.qa.home.pitch * DEG, 12);
        expect(state.stats).toBe(null);
    });

    test('behind the card the view does not turn, and nothing is said about turning it', async () => {
        await boot();
        const before = main.getState().view;
        key('keydown', 'ArrowRight');
        tick(20);
        expect(main.getState().view).toEqual(before);
        expect(main.getState().hint).toBe('');
        expect(dom.el('look-hint').classList.contains('hidden')).toBe(true);
    });

    test('the card\'s button puts it away, the view is the visitor\'s, and the way back goes home', async () => {
        await boot();
        dom.el('notice-look-btn').click();
        expect(dom.el('notice-card').classList.contains('hidden')).toBe(true);
        expect(main.getState().phase).toBe('looking');
        expect(dom.el('notice-home-link').getAttribute('href')).toBe(CONFIG.site.home.path);
        const before = main.getState().view.yaw;
        key('keydown', 'ArrowRight');
        tick(20);
        expect(main.getState().view.yaw).toBeGreaterThan(before);
        key('keyup', 'ArrowRight');
        const after = main.getState().view.yaw;
        tick(10);
        expect(main.getState().view.yaw).toBe(after);
    });

    test('a visitor is told how to look round until they have, in the words for their device', async () => {
        // A desktop whose browser hands over no mouse: the keys.
        await boot();
        dom.el('notice-look-btn').click();
        tick();
        expect(main.getState().hint).toBe('Use the arrow keys to look around.');
        expect(dom.el('look-hint').textContent).toBe('Use the arrow keys to look around.');
        expect(dom.el('look-hint').classList.contains('hidden')).toBe(false);
        // Having turned a fair way, they know, and the line goes.
        key('keydown', 'ArrowLeft');
        tick(40);
        expect(main.getState().turned).toBeGreaterThan(main.KNOWS_HOW);
        expect(main.getState().hint).toBe('');
        expect(dom.el('look-hint').classList.contains('hidden')).toBe(true);

        // A phone: a finger.
        await boot({ touch: true });
        dom.el('notice-look-btn').click();
        tick();
        expect(main.getState().hint).toBe('Drag to look around.');
    });

    test('on a desktop the button\'s press asks for the mouse, and the words follow what happens to it', async () => {
        await boot({ lockable: true });
        expect(dom.asked).toBe(0);
        dom.el('notice-look-btn').click();
        expect(dom.asked).toBe(1);
        tick();
        // Asked for and not yet given.
        expect(main.getState().hint).toMatch(/^Click the view to look around with the mouse/);
        lock();
        tick();
        expect(main.getState().view.locked).toBe(true);
        expect(main.getState().hint).toMatch(/^Move the mouse to look around\. Press Escape/);
        fire(dom.documentStub, 'mousemove', { movementX: 400, movementY: 0 });
        tick();
        expect(main.getState().view.yaw).toBeCloseTo(CONFIG.qa.home.yaw * DEG + 400 * CONFIG.aim.mouse, 9);
        expect(main.getState().hint).toBe('');
        // They let the mouse go: told how to get it back, and a click does.
        lock(false);
        tick();
        expect(main.getState().hint).toBe('Click the view to look around again.');
        fire(dom.el('game-canvas'), 'mousedown', { button: 0 });
        expect(dom.asked).toBe(2);
        lock();
        tick();
        expect(main.getState().hint).toBe('');
    });

    test('a phone is never asked for a mouse', async () => {
        await boot({ touch: true, lockable: true });
        dom.el('notice-look-btn').click();
        expect(dom.asked).toBe(0);
        expect(main.getState().mobile).toBe(true);
        expect(dom.documentStub.body.classList.contains('is-touch')).toBe(true);
        // A finger turns the view.
        const canvas = dom.el('game-canvas');
        const before = main.getState().view.yaw;
        fire(canvas, 'pointerdown', { pointerId: 1, pointerType: 'touch', clientX: 100, clientY: 100 });
        fire(canvas, 'pointermove', { pointerId: 1, pointerType: 'touch', clientX: 200, clientY: 100 });
        tick();
        expect(main.getState().view.yaw).toBeCloseTo(before + 100 * CONFIG.aim.touch, 9);
    });

    test('the words for every case, and none when there is nothing to say', async () => {
        await boot();
        const say = (extra) => main.hintFor({ looking: true, mobile: false, canLock: true, locked: false, turned: 0, wasLocked: false, ...extra });
        expect(say({ looking: false })).toBe('');
        expect(say({ mobile: true })).toBe('Drag to look around.');
        expect(say({ mobile: true, turned: 1 })).toBe('');
        expect(say({})).toBe('Click the view to look around with the mouse, or use the arrow keys.');
        expect(say({ locked: true })).toBe('Move the mouse to look around. Press Escape to let go.');
        expect(say({ locked: true, turned: 1, wasLocked: true })).toBe('');
        expect(say({ turned: 1 })).toBe('');
        // Having had the mouse and lost it is said however far they turned.
        expect(say({ wasLocked: true, turned: 9 })).toBe('Click the view to look around again.');
        expect(say({ canLock: false })).toBe('Use the arrow keys to look around.');
        expect(say({ canLock: false, turned: 1 })).toBe('');
        // House style: no dashes, no semicolons.
        for (const words of [say({}), say({ locked: true }), say({ mobile: true }), say({ wasLocked: true }), say({ canLock: false })]) {
            expect(words).not.toMatch(/[—–;]/);
        }
    });

    test('it ticks: the fire shimmers and time goes by', async () => {
        await boot();
        const before = main.getState().seconds;
        tick(30);
        expect(main.getState().seconds).toBeCloseTo(before + 0.5, 9);
        // And through the loop the renderer was handed.
        expect(() => dom.loops[0]()).not.toThrow();
    });

    test('a visitor asking for less motion gets a still fire', async () => {
        await boot({ still: true });
        expect(main.getState().still).toBe(true);
        await boot();
        expect(main.getState().still).toBe(false);
    });

    test('a visitor\'s address never stages a proof frame or shows a readout, whatever it asks for', async () => {
        await boot({ search: '?proof=3&shadows=off&fuel=0&stats&yaw=90' });
        const state = main.getState();
        expect(state.proof).toBe(null);
        expect(state.phase).toBe('notice');
        expect(state.figures).toBe(0);
        expect(state.shadows).toBe(true);
        expect(state.frame.fuel).toBe(CONFIG.qa.home.fuel);
        expect(state.view.yaw).toBeCloseTo(CONFIG.qa.home.yaw * DEG, 12);
        tick(60);
        expect(main.getState().stats).toBe(null);
    });

    test('a local address stages each proof frame, with nothing over it, and the view is free from there', async () => {
        for (let n = 1; n <= CONFIG.qa.proof.length; n++) {
            const frame = CONFIG.qa.proof[n - 1];
            await boot({ hostname: 'localhost', search: `?proof=${n}` });
            const state = main.getState();
            expect(state.proof).toBe(n - 1);
            expect(state.phase).toBe('looking');
            expect(dom.el('notice-card').classList.contains('hidden')).toBe(true);
            expect(state.frame.name).toBe(frame.name);
            expect(state.figures).toBe(frame.figures.length);
            expect(state.frame.flare).toBe(Boolean(frame.flare));
            expect(state.frame.flash).toBe(Boolean(frame.flash));
            // Turned no farther from where the frame points than a figure
            // may be moved to stand in the open.
            expect(Math.abs(state.frame.yaw - frame.yaw * DEG)).toBeLessThanOrEqual(14 * DEG + 1e-9);
            // The view starts where the frame is staged, and turns.
            expect(state.view.yaw).toBeCloseTo(state.frame.yaw, 12);
            expect(state.view.pitch).toBeCloseTo(state.frame.pitch, 12);
            key('keydown', 'ArrowUp');
            tick(12);
            expect(main.getState().view.pitch).toBeGreaterThan(state.frame.pitch);
            // And nothing is written over a capture.
            expect(main.getState().hint).toBe('');
            main.__test__.dispose();
            dom.uninstall();
            dom = null;
        }
    });

    test('a phone on the house network may ask too, and its view and fire are the address\'s', async () => {
        await boot({ hostname: '192.168.1.20', search: '?proof=1&yaw=40&pitch=-5&fuel=0.2&torch=off' });
        const state = main.getState();
        expect(state.frame.yaw).toBeCloseTo(40 * DEG, 12);
        expect(state.frame.pitch).toBeCloseTo(-5 * DEG, 12);
        expect(state.frame.fuel).toBe(0.2);
        expect(state.frame.torch).toBe(false);
        expect(state.view.yaw).toBeCloseTo(40 * DEG, 12);
    });

    test('the readout, on a local address that asks for it, says what the phone reading needs', async () => {
        await boot({ hostname: 'localhost', search: '?proof=3&stats' });
        expect(main.getState().stats).toEqual([]);
        tick(40);
        const lines = main.getState().stats;
        expect(lines).toHaveLength(4);
        expect(lines[0]).toMatch(/^60\.0 fps · worst 16\.7 ms$/);
        expect(lines[1]).toMatch(/^ratio \d\.\d\d of \d\.\d\d · \d+ x \d+ px$/);
        expect(lines[2]).toMatch(/^\d+ draws · \d+k tris · \d+ motes lit$/);
        expect(lines[3]).toBe('shadows on · desktop');
        expect(dom.documentStub.body.children.some((node) => node.id === 'qa-stats')).toBe(true);
        // With the shadows off, on a phone, it says so.
        await boot({ hostname: '192.168.1.20', search: '?stats&shadows=off', touch: true });
        tick(40);
        expect(main.getState().stats[3]).toBe('shadows off · phone');
    });

    test('where the beam\'s shadows are off, a trunk gives no cover from it either', async () => {
        await boot({ hostname: 'localhost', search: '?shadows=off' });
        expect(main.getState().shadows).toBe(false);
        expect(main.getState().cover).toBe(false);
        await boot({ hostname: 'localhost' });
        expect(main.getState().shadows).toBe(true);
        expect(main.getState().cover).toBe(true);
        // One switch moves both, and nothing else in the config.
        const off = main.coverFor(CONFIG, false);
        expect(off.torch).toEqual({ ...CONFIG.torch, cover: false });
        expect({ ...off, torch: null }).toEqual({ ...CONFIG, torch: null });
        expect(main.coverFor(CONFIG, true).torch.cover).toBe(true);
        expect(CONFIG.torch.cover).toBe(true);
    });

    test('a window that changes shape does not throw', async () => {
        await boot();
        dom.windowStub.innerWidth = 390;
        dom.windowStub.innerHeight = 844;
        expect(() => fire(dom.windowStub, 'resize')).not.toThrow();
    });

    test('without WebGL 2 it says so and goes to the standard site', async () => {
        await boot({ webgl: false });
        expect(main.__test__.hasWebGL()).toBe(false);
        expect(dom.el('load-status').textContent).toMatch(/can't run the 3D view/);
        expect(dom.el('loading-screen').classList.contains('hidden')).toBe(false);
        expect(dom.loops).toHaveLength(0);
        jest.advanceTimersByTime(2600);
        expect(dom.replaced).toEqual(['/']);
    });
});

describe('the page', () => {
    let html;
    beforeAll(async () => {
        html = await readFile(PAGE, 'utf8');
    });

    test('it is unlisted: out of search, and saying why', () => {
        expect(html).toMatch(/<meta name="robots" content="noindex, nofollow">/);
        expect(html).toContain('STILL BEING BUILT');
    });

    test('its addresses are its own, and the same one everywhere', () => {
        expect(html).toContain(`<link rel="canonical" href="${BASE}">`);
        expect(html).toContain(`<meta property="og:url" content="${BASE}">`);
        expect(html).toContain(`"url": "${BASE}"`);
        expect(html).toContain(`${BASE}assets/og-nightmare.jpg?v=1`);
    });

    test('it loads nothing from anywhere else, and needs no media policy', () => {
        const policy = /http-equiv="Content-Security-Policy"\s+content="([^"]+)"/.exec(html)[1];
        expect(policy).toContain("default-src 'self'");
        expect(policy).toContain("script-src 'self'");
        expect(policy).not.toContain('media-src');
        expect(policy).not.toMatch(/https?:|unsafe/);
    });

    test('three.js loads ahead of the scene, and both as modules', () => {
        const library = html.indexOf('<script type="module" src="../lib/three/r186/three.min.js"></script>');
        const scene = html.indexOf('<script type="module" src="js/main.min.js"></script>');
        expect(library).toBeGreaterThan(0);
        expect(scene).toBeGreaterThan(library);
    });

    test('the build\'s list of modules names everything main.js imports', () => {
        const block = html.slice(html.indexOf('BEGIN generated modulepreload'), html.indexOf('END generated modulepreload'));
        for (const name of ['main', 'config', 'woods', 'light', 'stage', 'woodsview', 'watcherview', 'fireview', 'carving', 'qa', 'look', 'air', 'airview']) {
            expect(block).toContain(`js/${name}.min.js`);
        }
        // Nothing of another scene's, and none of the shared tree part's
        // forty kilobytes: the bare trees are this scene's own.
        expect(block).not.toMatch(/titan|fractaltree|treespecies/);
    });

    test('the stylesheet is asked for by the same version twice, so a preload is never wasted', () => {
        const versions = [...html.matchAll(/css\/experience\.min\.css\?v=(\d+)/g)].map((m) => m[1]);
        expect(versions).toHaveLength(2);
        expect(versions[0]).toBe(versions[1]);
    });

    test('the canvas is the one the shared stylesheet sizes, and it says what it shows', () => {
        expect(html).toMatch(/<canvas id="game-canvas" role="img" aria-label="[^"]{20,}"><\/canvas>/);
    });

    test('the hint is one polite line, empty and hidden until there is something to say', () => {
        expect(html).toContain('<p id="look-hint" class="nm-hint hidden" role="status" aria-live="polite"></p>');
    });

    test('the card is a real dialog with a name, one filled button and a way home', () => {
        expect(html).toMatch(/<div id="notice-card" class="nm-dialog hidden" role="dialog" aria-modal="true" aria-labelledby="notice-title" aria-describedby="notice-premise">/);
        expect(html).toContain('id="notice-title"');
        expect(html).toContain('id="notice-premise"');
        expect(html.match(/class="nm-primary"/g)).toHaveLength(1);
        expect(html).toMatch(/<a id="notice-home-link" class="nm-link" href="\/">/);
    });

    test('without JavaScript it still says what it is, and where else to go', () => {
        const fallback = html.slice(html.indexOf('<div class="noscript-fallback">'), html.indexOf('</noscript>', html.indexOf('<div class="noscript-fallback">')));
        expect(fallback).toContain('<h1>The Tree Line</h1>');
        expect(fallback).toMatch(/needs JavaScript/);
        expect(fallback).toContain('href="/"');
        expect(fallback).toContain('href="/privacy.html"');
    });

    test('there is one heading on the live page, for a visitor finding their way by headings', () => {
        expect(html).toContain('<h1 class="sr-only">The Tree Line</h1>');
    });
});
