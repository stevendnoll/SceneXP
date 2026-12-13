// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * Integration smoke for the campfire's page (www/nightmare), plus the page
 * furniture.
 *
 * Two parts. main.js boots under the DOM and THREE stubs: it loads, opens
 * on its one card, ticks, falls back without WebGL 2, and holds whichever
 * of the look proof's frames a local address asks for, with nothing over
 * it, for a capture. And the page carries what the scene and the site need
 * from it, the half nobody looks at in a browser.
 *
 * The scene is unlisted (tests/directory.test.mjs UNRELEASED), and this
 * suite holds the page's own half of that bargain.
 *
 * Under the stub a position reads back as nothing, so what is drawn is
 * measured in tests/nightmare-stage, on real three.js.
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

    /** Boot the page. `hostname` and `search` are its address. */
    async function boot({ hostname = 'www.scenexp.com', search = '', touch = false, webgl = true, still = false } = {}) {
        installThree();
        dom = installDom();
        Object.assign(dom.windowStub.location, { hostname, search });
        dom.windowStub.matchMedia = (media) => ({
            media,
            matches: (touch && /coarse/.test(media)) || (still && /reduced-motion/.test(media))
        });
        if (!webgl) delete dom.windowStub.WebGL2RenderingContext;
        jest.resetModules();
        main = await import('../www/nightmare/js/main.js');
        await flushAsync(40);
        return main;
    }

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
    });

    test('the card\'s button puts it away, and the way back goes home', async () => {
        await boot();
        dom.el('notice-look-btn').click();
        expect(dom.el('notice-card').classList.contains('hidden')).toBe(true);
        expect(main.getState().phase).toBe('looking');
        expect(dom.el('notice-home-link').getAttribute('href')).toBe(CONFIG.site.home.path);
    });

    test('it ticks: the fire shimmers and time goes by', async () => {
        await boot();
        const before = main.getState().seconds;
        for (let i = 0; i < 30; i++) main.frame(1 / 60);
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

    test('a phone is told it is one', async () => {
        await boot({ touch: true });
        expect(main.getState().mobile).toBe(true);
        expect(dom.documentStub.body.classList.contains('is-touch')).toBe(true);
    });

    test('a visitor\'s address never holds a proof frame, whatever it asks for', async () => {
        await boot({ search: '?proof=3&shadows=off&fuel=0' });
        const state = main.getState();
        expect(state.proof).toBe(null);
        expect(state.phase).toBe('notice');
        expect(state.figures).toBe(0);
        expect(state.shadows).toBe(true);
        expect(state.frame.fuel).toBe(CONFIG.qa.home.fuel);
    });

    test('a local address holds each proof frame, with nothing over it', async () => {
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
            main.__test__.dispose();
            dom.uninstall();
            dom = null;
        }
    });

    test('a phone on the house network may ask too, and its view and fire are the address\'s', async () => {
        await boot({ hostname: '192.168.1.20', search: '?proof=1&yaw=40&pitch=-5&fuel=0.2&torch=off' });
        const frame = main.getState().frame;
        expect(frame.yaw).toBeCloseTo(40 * DEG, 12);
        expect(frame.pitch).toBeCloseTo(-5 * DEG, 12);
        expect(frame.fuel).toBe(0.2);
        expect(frame.torch).toBe(false);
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
        for (const name of ['main', 'config', 'woods', 'light', 'stage', 'woodsview', 'watcherview', 'fireview', 'carving', 'qa']) {
            expect(block).toContain(`js/${name}.min.js`);
        }
        // Nothing of another scene's, and none of the shared tree part's
        // forty kilobytes: the bare trees are this scene's own.
        expect(block).not.toMatch(/titan|fractaltree|treespecies/);
    });

    test('the canvas is the one the shared stylesheet sizes, and it says what it shows', () => {
        expect(html).toMatch(/<canvas id="game-canvas" role="img" aria-label="[^"]{20,}"><\/canvas>/);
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
