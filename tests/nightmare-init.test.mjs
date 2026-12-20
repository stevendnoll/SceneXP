// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * Integration smoke for the campfire's page (www/nightmare), plus the page
 * furniture.
 *
 * Two parts. main.js boots under the DOM and THREE stubs: it loads, opens
 * on the welcome card over the camp at dusk, ticks, falls back without
 * WebGL 2, stays silent until asked, and stages whichever of the look
 * proof's frames or the sound board a local address asks for, with nothing
 * over it. And the page carries what the scene and the site need from it,
 * the half nobody looks at in a browser. The night itself, from the first
 * press to the first figure, is tests/nightmare-main.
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
import { installFakeAudio } from './helpers/fake-audio.mjs';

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
        // A recording AudioContext, so a test can say none was ever made.
        dom.audio = installFakeAudio(dom.windowStub);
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
    const tick = (frames = 1, delta = 1 / 60) => {
        for (let i = 0; i < frames; i++) main.frame(delta);
    };
    /** Let `seconds` go by, in tenths: time, without sixty frames to each. */
    const wait = (seconds) => tick(Math.round(seconds * 10), 0.1);
    /** The sound board's panel, or nothing. */
    const boardPanel = () => dom.documentStub.body.children.find((node) => node.id === 'qa-board') || null;
    /** Press the board's button that says `words`, or is named so. */
    const pressBoard = (words) => {
        const found = [];
        const walk = (node) => {
            for (const child of node.children || []) {
                if (child.tagName === 'BUTTON' && (child.getAttribute('aria-label') || child.textContent) === words) found.push(child);
                walk(child);
            }
        };
        walk(boardPanel());
        expect(`the board has one button saying "${words}": ${found.length === 1}`).toBe(`the board has one button saying "${words}": true`);
        found[0].click();
    };
    /** Tell the page its tab is hidden, or back. */
    const hideTab = (hidden) => {
        dom.documentStub.hidden = hidden;
        dom.documentStub.visibilityState = hidden ? 'hidden' : 'visible';
        fire(dom.documentStub, 'visibilitychange');
    };

    test('it loads, puts the loading screen away, and opens on the welcome, over the camp in the last light', async () => {
        await boot();
        const state = main.getState();
        expect(state.phase).toBe('welcome');
        expect(dom.el('loading-screen').classList.contains('hidden')).toBe(true);
        expect(dom.el('welcome-card').classList.contains('hidden')).toBe(false);
        expect(dom.el('pause-card').classList.contains('hidden')).toBe(true);
        expect(dom.el('night-hud').classList.contains('hidden')).toBe(true);
        expect(dom.el('load-status').textContent).toBe('Ready');
        // The woods are all there, AND NOBODY IS STANDING OUT IN THEM
        // (Steve, 2026-12-19: figures seen from the first moment that the
        // flashlight did nothing to).
        expect(state.trunks).toBe(CONFIG.woods.near.count + CONFIG.woods.far.count);
        expect(state.treeTriangles).toBeGreaterThan(10000);
        expect(state.figures).toBe(0);
        // Dusk: the fire low, THE FLASHLIGHT ON (it is the look that was
        // approved, and the card is the first thing a visitor sees it
        // behind), and no night yet.
        expect(state.frame).toMatchObject({ name: 'welcome', fuel: CONFIG.fuel.start, torch: true, dusk: 1 });
        expect(state.frame.figures).toEqual([]);
        expect(state.night).toBe(null);
        // Only the welcome is up, and the picture is not blacked out.
        expect(state.card).toBe('welcome');
        for (const other of ['settings-card', 'end-card']) expect(dom.el(other).classList.contains('hidden')).toBe(true);
        expect(dom.el('veil').classList.contains('is-down')).toBe(false);
        // A first visit: the gentlest night, and nobody is welcomed back.
        expect(state.level).toBe('easy');
        expect(dom.el('level-easy').checked).toBe(true);
        expect(dom.el('level-help').textContent).toBe(CONFIG.levels.easy.note);
        expect(dom.el('welcome-best').textContent).toBe('');
        expect(dom.el('welcome-best').classList.contains('hidden')).toBe(true);
        expect(state.mode).toBe('none');
        expect(dom.loops).toHaveLength(1);
        // The view starts at home, and no readout is over a visitor's page.
        expect(state.view.yaw).toBeCloseTo(CONFIG.qa.home.yaw * DEG, 12);
        expect(state.view.pitch).toBeCloseTo(CONFIG.qa.home.pitch * DEG, 12);
        expect(state.stats).toBe(null);
        // Both cards know the way home.
        expect(dom.el('welcome-home-link').getAttribute('href')).toBe(CONFIG.site.home.path);
        expect(dom.el('pause-home-link').getAttribute('href')).toBe(CONFIG.site.home.path);
        expect(dom.el('end-home-link').getAttribute('href')).toBe(CONFIG.site.home.path);
    });

    test('NOBODY IS OUT THERE AS A NIGHT BEGINS: not behind the card, and not at dusk', async () => {
        await boot();
        dom.el('begin-silent-btn').click();
        const night = main.getState().night;
        expect(night.figures).toEqual([]);
        expect(main.getState().figures).toBe(0);
        // A visitor's night is one nobody chose: its seed is drawn, and is
        // a number the night's sources can take.
        expect(Number.isInteger(night.seed)).toBe(true);
        expect(night.seed).toBeGreaterThan(0);
        expect(night.seed).toBeLessThan(2147483647);
    });

    test('behind the card the view does not turn, the night has not begun, and nothing is said', async () => {
        await boot();
        const before = main.getState().view;
        key('keydown', 'ArrowRight');
        key('keydown', 'Escape');
        tick(20);
        expect(main.getState().view).toEqual(before);
        expect(main.getState().phase).toBe('welcome');
        expect(main.getState().prompt).toBe('');
        expect(main.getState().night).toBe(null);
        expect(dom.el('look-hint').classList.contains('hidden')).toBe(true);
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
        await boot({ search: '?proof=3&shadows=off&fuel=0&stats&yaw=90&play=off&stare=off&ending=lost' });
        const state = main.getState();
        expect(state.proof).toBe(null);
        expect(state.phase).toBe('welcome');
        // Everything a visitor can do is on: none of that is theirs to
        // turn off.
        expect(state.play).toEqual(CONFIG.play);
        expect(state.shadows).toBe(true);
        expect(state.frame.fuel).toBe(CONFIG.fuel.start);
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
            expect(dom.el('welcome-card').classList.contains('hidden')).toBe(true);
            expect(dom.el('night-hud').classList.contains('hidden')).toBe(true);
            expect(state.night).toBe(null);
            expect(state.frame.name).toBe(frame.name);
            expect(state.figures).toBe(frame.behind ? 1 : frame.figures.length);
            expect(state.frame.flare).toBe(Boolean(frame.flare));
            expect(state.frame.flash).toBe(Boolean(frame.flash));
            // Turned no farther from where the frame points than a figure
            // may be moved to stand in the open.
            // (One behind a trunk is wherever there is a trunk for it.)
            if (!frame.behind) expect(Math.abs(state.frame.yaw - frame.yaw * DEG)).toBeLessThanOrEqual(14 * DEG + 1e-9);
            // The view starts where the frame is staged, and turns.
            expect(state.view.yaw).toBeCloseTo(state.frame.yaw, 12);
            expect(state.view.pitch).toBeCloseTo(state.frame.pitch, 12);
            key('keydown', 'ArrowUp');
            tick(12);
            expect(main.getState().view.pitch).toBeGreaterThan(state.frame.pitch);
            // And nothing is written over a capture.
            expect(main.getState().prompt).toBe('');
            expect(dom.el('look-hint').classList.contains('hidden')).toBe(true);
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

    // ---- The sound (N2) -----------------------------------------------------

    test('A VISITOR HEARS NOTHING UNTIL THEY ASK: no audio context behind the card, and none at all for "Begin without sound"', async () => {
        await boot({ search: '?board&listen=headphones' });
        key('keydown', 'ArrowRight');
        tick(120);
        expect(dom.audio.contexts).toHaveLength(0);
        dom.el('begin-silent-btn').click();
        key('keydown', 'ArrowRight');
        tick(240);
        expect(main.getState().phase).toBe('playing');
        expect(dom.audio.contexts).toHaveLength(0);
        expect(main.getState().sound).toMatchObject({ mode: 'none', on: false, built: false, level: 0 });
        // And the board is not theirs to ask for: no panel, and the card
        // they came for is still what they met.
        expect(boardPanel()).toBe(null);
        expect(main.getState().board.on).toBe(false);
    });

    test('a visitor is never sent the sound board: the page and the scene name it nowhere but the one import', async () => {
        const html = await readFile(PAGE, 'utf8');
        expect(html).not.toMatch(/board/);
        const source = await readFile(new URL('../www/nightmare/js/main.js', import.meta.url), 'utf8');
        const named = source.split('\n').filter((line) => /board\.(min\.)?js/.test(line) && !/^\s*(\/\/|\*|\/\*)/.test(line));
        expect(named).toHaveLength(1);
        expect(named[0]).toMatch(/await import\('\.\/board\.min\.js'\)/);
        // And that one import is behind the address's asking.
        expect(source).toMatch(/if \(qa\.board\) await installSoundBoard\(\)/);
    });

    test('a local address that asks gets the board in place of the card, with the view free behind it', async () => {
        await boot({ hostname: 'localhost', search: '?board' });
        const panel = boardPanel();
        expect(panel).not.toBe(null);
        expect(panel.getAttribute('aria-label')).toBe('Sound board');
        expect(main.getState().phase).toBe('looking');
        expect(main.getState().board).toEqual({ on: true, off: false, wind: 0, rain: 0, pending: 0 });
        expect(dom.el('welcome-card').classList.contains('hidden')).toBe(true);
        // The camp as the board has always had it: night, and a good fire.
        expect(main.getState().frame.fuel).toBe(CONFIG.qa.home.fuel);
        expect(main.getState().night).toBe(null);
        // Nothing is written over it, and the arrow keys turn the view.
        const before = main.getState().view.yaw;
        key('keydown', 'ArrowRight');
        tick(20);
        expect(main.getState().view.yaw).toBeGreaterThan(before);
        expect(main.getState().prompt).toBe('');
        // Still silent: opening the board chooses nothing.
        expect(dom.audio.contexts).toHaveLength(0);
    });

    test('on the board, choosing how to listen is what starts the sound, and a voice is heard a frame later', async () => {
        await boot({ hostname: 'localhost', search: '?board' });
        pressBoard('step, 12 m');
        pressBoard('A step from each of eight sides');
        tick(2);
        // Pressed before a way to listen was chosen: nothing, and nothing
        // kept to sound all at once when one is.
        expect(dom.audio.contexts).toHaveLength(0);
        expect(main.getState().board.pending).toBe(0);
        pressBoard('Headphones');
        expect(dom.audio.contexts).toHaveLength(1);
        expect(main.getState().sound).toMatchObject({ mode: 'headphones', on: true, built: true, fire: 'placed' });
        tick(2);
        const before = main.getState().sound.played;
        expect(before).toBe(0);
        pressBoard('step, 12 m');
        expect(main.getState().board.pending).toBe(1);
        tick(1);
        expect(main.getState().board.pending).toBe(0);
        expect(main.getState().sound.played).toBe(before + 1);
        expect(main.getState().sound.placed).toBeGreaterThanOrEqual(1);
        // It was made behind the seat, where the board says behind is.
        const panners = dom.audio.nodes.filter((node) => node.kind === 'panner3d');
        const last = panners[panners.length - 1];
        expect(last.positionX.value).toBeCloseTo(0, 9);
        expect(last.positionZ.value).toBeCloseTo(12, 9);
        expect(last.panningModel).toBe('HRTF');
    });

    test('a piece is played out over its seconds, each sound as it comes due', async () => {
        await boot({ hostname: 'localhost', search: '?board&listen=speakers' });
        // The address chose the way to listen. The first press starts it.
        expect(dom.audio.contexts).toHaveLength(0);
        expect(main.getState().sound.mode).toBe('speakers');
        pressBoard('Bed off');
        expect(dom.audio.contexts).toHaveLength(1);
        expect(main.getState().board.off).toBe(true);
        tick(1);
        const before = main.getState().sound.played;
        pressBoard('A knock, and two answers');
        expect(main.getState().board.pending).toBe(3);
        tick(1);
        expect(main.getState().board.pending).toBe(2);
        expect(main.getState().sound.played).toBe(before + 1);
        wait(3);
        expect(main.getState().board.pending).toBe(1);
        wait(3);
        expect(main.getState().board.pending).toBe(0);
        // With the bed off the fire's own cracks are off too: only the
        // three knocks were played.
        expect(main.getState().sound.played).toBe(before + 3);
        // A piece stops when the sound is turned off, and does not pick up
        // where it was when the sound comes back.
        pressBoard('Steps coming, from behind');
        tick(1);
        expect(main.getState().board.pending).toBeGreaterThan(5);
        pressBoard('Off');
        tick(1);
        expect(main.getState().board.pending).toBe(0);
        pressBoard('Speakers');
        const back = main.getState().sound.played;
        wait(4);
        expect(main.getState().sound.played).toBe(back);
    });

    test('the fire that is heard is the fire that is drawn, and it cracks while it burns', async () => {
        await boot({ hostname: 'localhost', search: '?board&listen=headphones' });
        pressBoard('Fire low');
        expect(main.getState().frame.fuel).toBe(0.2);
        tick(1);
        expect(main.getState().sound.bed.fire).toBeGreaterThan(0);
        expect(main.getState().sound.bed.fire).toBeLessThan(CONFIG.sound.bed.fire.full);
        const before = main.getState().sound.played;
        wait(30);
        const cracks = main.getState().sound.played - before;
        expect(cracks).toBeGreaterThan(2);
        // Out, it is silent and cracks no more: not even the crack that
        // was already on its way.
        pressBoard('Fire out');
        tick(1);
        expect(main.getState().sound.bed.fire).toBe(0);
        const out = main.getState().sound.played;
        wait(20);
        expect(main.getState().sound.played).toBe(out);
        // Fed again, it cracks again.
        pressBoard('Fire full');
        wait(20);
        expect(main.getState().sound.played).toBeGreaterThan(out + 4);
    });

    test('the listener turns with the view, every frame', async () => {
        await boot({ hostname: 'localhost', search: '?board' });
        pressBoard('Headphones');
        const listener = dom.audio.contexts[0].listener;
        key('keydown', 'ArrowRight');
        tick(30);
        const view = main.getState().view;
        expect(view.yaw).toBeGreaterThan(0.2);
        expect(listener.forwardX.value).toBeCloseTo(Math.sin(view.yaw) * Math.cos(view.pitch), 2);
        expect(listener.forwardZ.value).toBeCloseTo(-Math.cos(view.yaw) * Math.cos(view.pitch), 2);
    });

    test('A TAB NOBODY IS LOOKING AT MAKES NO SOUND, and coming back to it brings the sound back', async () => {
        await boot({ hostname: 'localhost', search: '?board' });
        pressBoard('Speakers');
        expect(main.getState().sound.level).toBe(CONFIG.sound.master);
        hideTab(true);
        expect(main.getState().sound.level).toBe(0);
        hideTab(false);
        expect(main.getState().sound.level).toBe(CONFIG.sound.master);
        // Coming back never turns on what was chosen off.
        pressBoard('Off');
        hideTab(true);
        hideTab(false);
        expect(main.getState().sound.level).toBe(0);
        // And a visitor's hidden tab, with no sound at all, does not throw.
        await boot();
        expect(() => hideTab(true)).not.toThrow();
        expect(dom.audio.contexts).toHaveLength(0);
    });

    test('leaving closes the sound', async () => {
        await boot({ hostname: 'localhost', search: '?board' });
        pressBoard('Headphones');
        main.__test__.dispose();
        await flushAsync(4);
        expect(dom.audio.closed).toBe(1);
        expect(main.getState().sound).toBe(null);
        expect(main.getState().board.pending).toBe(0);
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
        for (const name of ['main', 'config', 'woods', 'light', 'stage', 'woodsview', 'watcherview', 'fireview', 'carving', 'qa', 'look', 'air', 'airview', 'audio', 'sound', 'night', 'fire', 'watchers', 'lesson', 'cues', 'hud', 'store', 'ending']) {
            expect(block).toContain(`js/${name}.min.js`);
        }
        // And the shared part the end card's Share button is.
        expect(block).toContain('../shared/js/share-1.0.0.min.js');
        // The sound board is fetched only when a local address asks for it,
        // so no visitor's page preloads it.
        expect(block).not.toMatch(/board/);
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

    test('each card is a real dialog with a name, one filled button and a way home', () => {
        for (const name of ['welcome', 'pause', 'end']) {
            const from = html.indexOf(`<div id="${name}-card"`);
            expect(from).toBeGreaterThan(0);
            const card = html.slice(from, html.indexOf('<!--', from + 1) > 0 ? html.indexOf('<!--', from + 1) : undefined);
            expect(card).toMatch(new RegExp(`^<div id="${name}-card" class="nm-dialog hidden" role="dialog" aria-modal="true" aria-labelledby="${name}-title" aria-describedby="${name}-\\w+">`));
            expect(card).toContain(`id="${name}-title"`);
            expect(card.match(/class="nm-primary"/g)).toHaveLength(1);
            expect(card).toMatch(new RegExp(`<a id="${name}-home-link" class="nm-link" href="/">`));
            for (const button of card.match(/<button[^>]*>/g)) expect(button).toContain('type="button"');
        }
    });

    test('WHAT THE TWO LIGHTS DO, AND WHAT A VISITOR CAN DO WITH THEM, is behind one tap on the welcome card and on the pause card, the same ten lines', async () => {
        const look = await import('../www/nightmare/js/look.js');
        // Steve, 2026-12-13, after two milestones of play: "the figures
        // can't advance if I shine a flashlight on them, but what does the
        // fire do? What happens if the fire goes out?" And later that day,
        // after whole nights: "There just isn't much for the user to do."
        // AND ON 2026-12-20: "The welcome card text is way too long and
        // verbose. Could we please collapse some of the text into a
        // collapsible section". Five of these lines stood open on the
        // welcome card. Now all of them are folded away on both.
        const lines = (card) => [...card.matchAll(/<li><strong>([^<]+)<\/strong>([^<]+)<\/li>/g)].map((m) => `${m[1]}${m[2]}`);
        const welcome = html.slice(html.indexOf('<div id="welcome-card"'), html.indexOf('<div id="pause-card"'));
        const pause = html.slice(html.indexOf('<div id="pause-card"'), html.indexOf('<div id="settings-card"'));
        const all = lines(pause);
        expect(all).toHaveLength(10);
        // What the flashlight does, and what keeping it there does.
        expect(all[0]).toBe('Your flashlight stops the one it is pointed at. Keep it on one and it gives up and goes back to the trees for a while.');
        expect(all[1]).toBe('Your fire stops all of them at the edge of its light, even the ones behind you, until something knocks.');
        expect(all[2]).toMatch(/^The fire burns down\. .*keep adding wood\. If it goes out, your flashlight is all you have\.$/);
        // The stick, and that it is a trade.
        expect(all[3]).toBe('A burning stick thrown from the fire holds them back wherever it lands, for a while. It costs a little of your fire.');
        // The flare, what it does, and that there are not many.
        expect(all[4]).toBe('A flare stops every one of them, and as it dies they run back to the trees. You have very few.');
        // Then the weather, how to find them, that they are not all alike,
        // and every control.
        expect(all[5]).toMatch(/^The weather gets worse as the night goes on\. .*gust of wind draws your fire's light in.*rain hides the sound of their steps\.$/);
        expect(all[6]).toBe('A knock on wood draws your fire down for a moment, and each of them takes a step in the dark. One of them stands off in the trees and keeps knocking. Find it and keep your light on it.');
        expect(all[7]).toMatch(/^Listen\. Every step they take is a crunch in the leaves.* Some sounds are only an owl\.$/);
        expect(all[8]).toBe('They are not all alike. A small one is quick, and one steady look sends it back.');
        expect(all[9]).toBe('Controls. Face the fire and hold Space or the mouse button to add a log. Press E or the right mouse button to throw a burning stick where you are looking. Press F to light a flare, B to look behind you, and M to turn the sound off or on. On a phone, each has a button. To zoom, use the plus and minus keys, the mouse wheel, or a pinch with two fingers.');
        expect(pause).toMatch(/<details class="nm-details">\s*<summary>How this works<\/summary>/);

        // THE WELCOME HAS THE SAME TEN, WORD FOR WORD, AND SHUT. A real
        // <details>, as the pause card's is, so the keys, the focus and
        // whether it is open are the browser's.
        expect(lines(welcome)).toEqual(all);
        const fold = welcome.match(/<details id="welcome-how" class="nm-details">\s*<summary>How this works<\/summary>\s*<ul class="nm-how">[\s\S]*?<\/ul>\s*<\/details>/);
        expect(fold).not.toBeNull();
        expect(lines(fold[0])).toEqual(all);
        expect(welcome).not.toMatch(/<details[^>]*\bopen\b/);
        expect(pause).not.toMatch(/<details[^>]*\bopen\b/);
        expect(welcome.match(/<details/g)).toHaveLength(1);
        // After the premise and before anything to press.
        expect(welcome.indexOf('<details')).toBeGreaterThan(welcome.indexOf('id="welcome-premise"'));
        expect(welcome.indexOf('<details')).toBeLessThan(welcome.indexOf('<button'));
        // Space on its summary opens it, and is not the fire's (look.js).
        expect(look.pressable({ tagName: 'SUMMARY' })).toBe(true);
        expect(look.keyBelongsElsewhere({ tagName: 'SUMMARY', getAttribute: () => null }, 'act')).toBe(true);

        // WHAT IS LEFT TO READ BEFORE A NIGHT CAN BEGIN IS SHORT: well under
        // half of what the card was, which had these five lines open on it.
        const words = (text) => text.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
        const open = words(welcome.replace(fold[0], ''));
        const folded = words(fold[0]);
        const wasOpen = all.slice(0, 5).join(' ').split(/\s+/).length;
        expect(folded).toBeGreaterThan(200);
        expect(open).toBeLessThan(125);
        expect(open).toBeLessThan((open + wasOpen) * 0.6);
        // And the premise is three short sentences.
        const premise = welcome.match(/<p id="welcome-premise" class="nm-premise">([^<]+)<\/p>/)[1];
        expect(premise).toBe('Something in the trees would like to come closer, and it cannot move while there is light on it. You have a flashlight and a fire. Stay until morning.');

        // No line of it has an em-dash or a semicolon, as everywhere, and
        // none of them names what is out there.
        for (const line of all) {
            expect(line).not.toMatch(/[—;]/);
            expect(line).not.toMatch(/figure|watcher|monster|creature|statue/i);
        }
        // What the card says the keys are is what the keys are.
        expect(look.pressOf('KeyE')).toBe('brand');
        expect(look.pressOf('KeyB')).toBe('behind');
        expect(look.pressOf('KeyF')).toBe('flare');
        expect(look.keyOf('Space')).toBe('act');
        // The zoom's too: plus and minus, on the row and on the number pad.
        expect(['Equal', 'NumpadAdd'].map(look.zoomKeyOf)).toEqual([1, 1]);
        expect(['Minus', 'NumpadSubtract'].map(look.zoomKeyOf)).toEqual([-1, -1]);
        expect(CONFIG.lens.zoom.max).toBeGreaterThan(1);
    });

    test('THE RING ON ONE OF THEM is the dial\'s own mark, smaller and with no disc, and the thumbs have a button to throw', async () => {
        const css = (await readFile(new URL('../www/nightmare/css/experience.css', import.meta.url), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
        const from = html.indexOf('<div id="stare-ring"');
        const ring = html.slice(from, html.indexOf('</div>', from));
        expect(ring).toMatch(/^<div id="stare-ring" class="nm-ring nm-stare hidden" aria-hidden="true">/);
        // A track and an arc that begins all undrawn, on the same circle
        // as the fire's (js/hud.js ARC_ROUND), and no disc behind them:
        // what it is drawn on has to be seen.
        expect(ring).toMatch(/<circle class="nm-dial-track" cx="50" cy="50" r="36"><\/circle>/);
        expect(ring).toMatch(/<circle id="stare-arc" class="nm-dial-arc" cx="50" cy="50" r="36" stroke-dasharray="226\.2" stroke-dashoffset="226\.2"><\/circle>/);
        expect(ring).not.toContain('nm-dial-back');
        expect(ring).not.toContain('style=');
        // Under the right thumb, beside the one to hold: a real button
        // with a name, which says where the stick goes.
        const thumbs = html.slice(html.indexOf('<div class="nm-thumbs">'), html.indexOf('<p id="look-hint"'));
        expect(thumbs).toMatch(/<button id="throw-btn" class="nm-round nm-thumb nm-throw" type="button" aria-label="Throw a burning stick where you are looking">Throw<\/button>/);
        expect(thumbs.indexOf('id="behind-btn"')).toBeLessThan(thumbs.indexOf('id="throw-btn"'));
        expect(thumbs.indexOf('id="throw-btn"')).toBeLessThan(thumbs.indexOf('id="act-btn"'));
        // The stylesheet makes it smaller than the one to hold, and still
        // big enough for a thumb.
        expect(css).toMatch(/\.nm-throw,\s*\.nm-flare \{\s*width: 56px;\s*height: 56px;/);
        expect(css).toMatch(/\.nm-stare \{\s*width: 48px;/);
    });

    test('THE FLARES LEFT ARE COUNTED IN MARKS, on a line for a mouse and keys and on the thumb\'s own button', async () => {
        const css = (await readFile(new URL('../www/nightmare/css/experience.css', import.meta.url), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
        expect(html).toMatch(/<p id="flares" class="nm-flares hidden" aria-hidden="true"><span>Flares \(F\)<\/span><span class="nm-marks"><\/span><\/p>/);
        const thumbs = html.slice(html.indexOf('<div class="nm-thumbs">'), html.indexOf('<p id="look-hint"'));
        expect(thumbs).toMatch(/<button id="flare-btn" class="nm-round nm-thumb nm-flare" type="button" aria-label="Light a flare">Flare<span class="nm-marks" aria-hidden="true"><\/span><\/button>/);
        // Under the left thumb, with the look behind, and away from the two
        // that are used all night: one is too dear to light by mistake.
        expect(thumbs.indexOf('id="flare-btn"')).toBeGreaterThan(thumbs.indexOf('id="behind-btn"'));
        expect(thumbs.indexOf('id="flare-btn"')).toBeLessThan(thumbs.indexOf('id="throw-btn"'));
        // One count, drawn by the stylesheet from one number.
        expect(css).toMatch(/\.nm-marks \{[^}]*width: calc\(var\(--nm-flares, 0\) \* 9px - 4px\);/);
        // Never both at once: the line is put away where the thumbs are.
        expect(css).toMatch(/\.is-touch \.nm-flares \{\s*display: none;/);
        // Each can be put away altogether.
        expect(css).toMatch(/\.nm-flares\.hidden,\s*\.nm-flare\.hidden,/);
    });

    test('the fire\'s own line is for the eye: where the lesson\'s is, and hidden from a screen reader', () => {
        expect(html).toMatch(/<p id="notice" class="nm-hint nm-notice hidden" aria-hidden="true"><\/p>/);
        // The status line, which says the same words, is the one that speaks.
        expect(html).toMatch(/<p id="status-line" class="sr-only" role="status" aria-live="polite"><\/p>/);
    });

    test('the settings are a dialog too, with one way out and nothing in them that does nothing yet', () => {
        const from = html.indexOf('<div id="settings-card"');
        const card = html.slice(from, html.indexOf('<!--', from + 1));
        expect(card).toMatch(/^<div id="settings-card" class="nm-dialog hidden" role="dialog" aria-modal="true" aria-labelledby="settings-title">/);
        expect(card.match(/class="nm-primary"/g)).toHaveLength(1);
        expect(card).toMatch(/<button id="settings-done-btn" class="nm-primary" type="button">Done<\/button>/);
        for (const button of card.match(/<button[^>]*>/g)) expect(button).toContain('type="button"');
        // Every control has its name, said in words.
        expect(card).toMatch(/<label for="look-speed" class="nm-label">Look speed<\/label>/);
        const checks = [...card.matchAll(/<label class="nm-check"><input id="([\w-]+)" type="checkbox"( checked)?><span>([^<]+)<\/span><\/label>/g)].map((m) => [m[1], Boolean(m[2]), m[3]]);
        expect(checks).toEqual([
            ['invert-look', false, 'Invert looking up and down'],
            ['show-cues', true, 'Show sounds on screen'],
            ['teach-again', false, 'Show the lesson on my next night']
        ]);
        // What is kept can be forgotten, and it says when it has been.
        expect(card).toMatch(/<button id="forget-btn" class="nm-quiet" type="button">Forget my longest nights<\/button>/);
        expect(card).toContain('<p id="forget-status" class="nm-help" role="status" aria-live="polite"></p>');
        // The volume, said as a share and not as a fraction.
        expect(card).toMatch(/<label for="volume" class="nm-label">Sound volume <output id="volume-value" for="volume">100%<\/output><\/label>/);
        // The gentle night is not built, so it is not offered.
        expect(card).not.toMatch(/gentle/i);
    });

    test('THE END CARD has one filled button, to try again, and its result is the card\'s name', () => {
        const from = html.indexOf('<div id="end-card"');
        const card = html.slice(from, html.indexOf('<script', from));
        const buttons = [...card.matchAll(/<button id="([\w-]+)" class="(nm-\w+)" type="button">([^<]+)<\/button>/g)].map((m) => [m[1], m[2], m[3]]);
        expect(buttons).toEqual([
            ['again-btn', 'nm-primary', 'Try again'],
            ['end-share-btn', 'nm-quiet', 'Share'],
            ['end-level-btn', 'nm-quiet', 'Change difficulty']
        ]);
        expect(card).toMatch(/<h2 id="end-title" class="nm-title nm-result">/);
        expect(card).toContain('<p id="end-share-status" class="nm-help" role="status" aria-live="polite"></p>');
        expect(card).toContain('<p id="end-best" class="nm-best hidden"></p>');
    });

    // Steve, 2026-12-13: "could we have a little round progress bar",
    // and "I still didn't see a clock on the screen". Both had been built.
    // The layer they are in was called `hud`, which the shared stylesheet
    // keeps at no opacity until a class this page never adds, and an id
    // beats a class. A stubbed page has no cascade, so every suite passed
    // while a browser drew none of it.
    // The same kind of thing, the other way round: each of these sets a
    // display of its own, which outranks the browser's rule for [hidden],
    // so a class put on by a script hides nothing unless a rule says so.
    test('WHATEVER THIS PAGE HIDES BY CLASS HAS A RULE THAT TAKES IT AWAY, the Throw button on a night with no sticks included', async () => {
        const own = (await readFile(new URL('../www/nightmare/css/experience.css', import.meta.url), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
        const gone = new Set();
        for (const [, selectors, body] of own.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
            if (!/display:\s*none/.test(body)) continue;
            for (const selector of selectors.split(',')) {
                const named = /^\s*\.([\w-]+)\.hidden\s*$/.exec(selector);
                if (named) gone.add(named[1]);
            }
        }
        // Everything the markup ships hidden, and the one thing a switch hides.
        const hides = [...html.matchAll(/<\w+ id="([\w-]+)" class="([^"]+)"/g)]
            .filter(([, id, classes]) => /\bhidden\b/.test(classes) || id === 'throw-btn');
        expect(hides.map(([, id]) => id)).toEqual(expect.arrayContaining(['night-hud', 'feed-ring', 'stare-ring', 'welcome-card', 'throw-btn']));
        expect(hides.length).toBeGreaterThanOrEqual(14);
        for (const [, id, classes] of hides) {
            const names = classes.split(/\s+/).filter((name) => name !== 'hidden');
            expect(`${id}: ${names.some((name) => gone.has(name))}`).toBe(`${id}: true`);
        }
        // And the page does hide that button, by that class.
        const source = await readFile(new URL('../www/nightmare/js/main.js', import.meta.url), 'utf8');
        expect(source).toContain("el['throw-btn'].classList.toggle('hidden', !rules.play.brands)");
    });

    test('NOTHING ON THIS PAGE BORROWS A HOUSE ID BY ACCIDENT: every id here, held against the shared stylesheet', async () => {
        const shared = (await readFile(new URL('../www/shared/css/styles-1.0.0.css', import.meta.url), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
        const ids = [...new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]))];
        expect(ids.length).toBeGreaterThan(50);
        const owned = (id) => new RegExp(`#${id}(?![\\w-])`).test(shared);
        // The two that are meant: the house canvas and the house loader.
        expect(ids.filter(owned).sort()).toEqual(['game-canvas', 'loading-screen']);
        // The search does find a house id when there is one.
        expect(owned('hud')).toBe(true);
        expect(owned('blocker')).toBe(true);
        expect(owned('night-hud')).toBe(false);
        // So the layer has its own, and everything over the night is in it.
        expect(html).not.toMatch(/\bid="hud"/);
        const layer = html.slice(html.indexOf('<div id="night-hud" class="nm-hud hidden">'), html.indexOf('<p id="look-hint"'));
        for (const id of ['pause-btn', 'clock', 'caption', 'feed-ring', 'stare-ring', 'stare-arc', 'glint-left', 'glint-right', 'act-btn', 'behind-btn', 'throw-btn']) {
            expect(layer).toContain(`id="${id}"`);
        }
        // AND THE SAME FOR ITS CLASSES: the only house classes here are the
        // loader's, the hiding one and the screen reader's.
        const classes = [...new Set([...html.matchAll(/\bclass="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/)))];
        const styled = classes.filter((name) => new RegExp(`\\.${name}(?![\\w-])`).test(shared)).sort();
        expect(styled).toEqual(['hidden', 'loader-bar', 'loader-content', 'loader-progress', 'loader-status', 'loader-title', 'sr-only']);
        // And this page's own stylesheet shows the layer by taking `hidden`
        // off it and by nothing else: no opacity of its own to forget.
        const own = (await readFile(new URL('../www/nightmare/css/experience.css', import.meta.url), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
        const rule = own.slice(own.indexOf('\n.nm-hud {'), own.indexOf('}', own.indexOf('\n.nm-hud {')));
        expect(rule).toContain('position: fixed');
        expect(rule).not.toMatch(/opacity|visibility|display/);
    });

    test('THE DIAL ON THE FIRE is a disc, a track and an arc that begins all undrawn, with a word under it, and none of it is an inline style', async () => {
        const ring = html.slice(html.indexOf('<div id="feed-ring"'), html.indexOf('<!--', html.indexOf('<div id="feed-ring"')));
        expect(ring).toMatch(/^<div id="feed-ring" class="nm-ring hidden" aria-hidden="true">/);
        expect(ring).toMatch(/<svg class="nm-dial" viewBox="0 0 100 100" focusable="false">/);
        expect(ring).toContain('<circle class="nm-dial-back" cx="50" cy="50" r="48"></circle>');
        const track = ring.match(/<circle class="nm-dial-track" cx="50" cy="50" r="(\d+)"><\/circle>/);
        const arc = ring.match(/<circle id="feed-arc" class="nm-dial-arc" cx="50" cy="50" r="(\d+)" stroke-dasharray="([\d.]+)" stroke-dashoffset="([\d.]+)"><\/circle>/);
        expect(track).not.toBeNull();
        expect(arc).not.toBeNull();
        // The arc is drawn on the track, and its dashes are the circle's
        // own length, which is the number hud.js counts down from.
        expect(arc[1]).toBe(track[1]);
        const { ARC_ROUND } = await import('../www/nightmare/js/hud.js');
        expect(Number(arc[2])).toBeCloseTo(2 * Math.PI * Number(arc[1]), 1);
        expect(Number(arc[2])).toBe(ARC_ROUND);
        expect(arc[3]).toBe(arc[2]);
        expect(ring).toContain('<span id="feed-label" class="nm-dial-label"></span>');
        expect(html).not.toMatch(/\sstyle="/);
    });

    test('the picture can go to black, and the hour is for the eye only', () => {
        expect(html).toContain('<div id="veil" class="nm-veil" aria-hidden="true"></div>');
        expect(html).toContain('<p id="clock" class="nm-clock hidden" aria-hidden="true"></p>');
        // The black is over the view and under every card.
        expect(html.indexOf('id="veil"')).toBeGreaterThan(html.indexOf('id="game-canvas"'));
        expect(html.indexOf('id="veil"')).toBeLessThan(html.indexOf('id="welcome-card"'));
    });

    test('THREE NIGHTS TO CHOOSE FROM, as real radio buttons in a named group, the gentlest chosen', () => {
        const card = html.slice(html.indexOf('<div id="welcome-card"'), html.indexOf('<div id="pause-card"'));
        expect(card).toMatch(/<div class="nm-group" role="radiogroup" aria-labelledby="level-label" aria-describedby="level-help">/);
        expect(card).toContain('<p id="level-label" class="nm-label">Difficulty</p>');
        const radios = [...card.matchAll(/<label class="nm-level"><input id="level-(\w+)" type="radio" name="level" value="(\w+)"( checked)?><span>(\w+)<\/span><\/label>/g)].map((m) => [m[1], m[2], Boolean(m[3]), m[4]]);
        expect(radios).toEqual([
            ['easy', 'easy', true, 'Easy'],
            ['medium', 'medium', false, 'Medium'],
            ['hard', 'hard', false, 'Hard']
        ]);
        // The names and the first night's note are the config's own.
        expect(radios.map((radio) => radio[3])).toEqual(Object.values(CONFIG.levels).map((level) => level.name));
        expect(card).toContain(`<p id="level-help" class="nm-help">${CONFIG.levels.easy.note}</p>`);
        // It is not the brightness check's field: choosing a night does not
        // take the card away.
        expect(card.match(/class="nm-field"/g)).toHaveLength(1);
        // And it is chosen before the buttons that begin.
        expect(card.indexOf('level-hard')).toBeLessThan(card.indexOf('begin-headphones-btn'));
    });

    test('THE WELCOME SAYS WHAT IT IS BEFORE ANYTHING IS HEARD: the premise, the warning, and three ways to begin', () => {
        const card = html.slice(html.indexOf('<div id="welcome-card"'), html.indexOf('<div id="pause-card"'));
        expect(card).toContain('Something in the trees would like to come closer, and it cannot move while there is light on it.');
        expect(card).toContain('This one is meant to be frightening.');
        const buttons = [...card.matchAll(/<button id="([\w-]+)"[^>]*>([^<]+)<\/button>/g)].map((m) => [m[1], m[2]]);
        expect(buttons).toEqual([
            ['begin-headphones-btn', 'Begin with headphones'],
            ['begin-speakers-btn', 'Begin with speakers'],
            ['begin-silent-btn', 'Begin without sound'],
            ['welcome-settings-btn', 'Settings']
        ]);
        // The warning is read before the buttons are reached.
        expect(card.indexOf('meant to be frightening')).toBeLessThan(card.indexOf('begin-headphones-btn'));
        // IT SAYS THERE IS LIGHTNING, before there is any (PRD 12): a
        // visitor who should not see flashes has to know from this card.
        expect(card).toContain('Expect darkness, sudden sounds, a thunderstorm with lightning, and things that stand very still.');
        expect(card.indexOf('thunderstorm with lightning')).toBeLessThan(card.indexOf('begin-headphones-btn'));
        expect(card).not.toContain('still on the way');
        expect(card).toContain('<p class="nm-help">You have found this one early, and it is still being built.</p>');
        // Nobody is welcomed back until the script knows they have been here.
        expect(card).toContain('<p id="welcome-best" class="nm-best hidden"></p>');
        // The slider has a name and says what it is for.
        expect(card).toMatch(/<label for="brightness" class="nm-label">Brightness<\/label>/);
        expect(card).toMatch(/<input id="brightness" class="nm-slider" type="range"[^>]*aria-describedby="brightness-help">/);
        expect(card).toContain('Raise this until you can just make out the trees against the sky.');
    });

    test('the page\'s own words keep the house style', () => {
        const body = html.slice(html.indexOf('<body'));
        const text = body.replace(/<!--[\s\S]*?-->/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
        expect(text).not.toMatch(/[—–;]/);
        expect(text).not.toMatch(/look round|way round|colour|grey\b|towards/i);
    });

    test('over the night there is a pause button with a name, a caption and glints for the eye only, and two polite lines for the ear', async () => {
        expect(html).toMatch(/<button id="pause-btn" class="nm-round nm-pause" type="button" aria-label="Pause">/);
        // The sound's, beside it: a toggle whose name does not change.
        expect(html).toMatch(/<button id="sound-btn" class="nm-round nm-sound" type="button" title="Sound off \(M\)" aria-label="Sound" aria-pressed="false">/);
        expect(html).toContain('<p id="caption" class="nm-caption hidden" aria-hidden="true"></p>');
        // AT THE LEFT AND THE RIGHT, AND NOWHERE ELSE (Steve, 2026-12-20:
        // "could we only have the left and right sides of the screen
        // flash? Having the top and bottom edges of the screen flash seems
        // a little strange").
        for (const side of ['right', 'left']) {
            expect(html).toContain(`<div id="glint-${side}" class="nm-glint nm-glint-${side}" aria-hidden="true"></div>`);
        }
        expect(html.match(/class="nm-glint /g)).toHaveLength(2);
        expect(html).not.toMatch(/glint-(ahead|behind)/);
        const sheet = (await readFile(new URL('../www/nightmare/css/experience.css', import.meta.url), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
        expect(sheet).toMatch(/\.nm-glint-left,\s*\.nm-glint-right\s*\{/);
        expect(sheet).not.toMatch(/nm-glint-(ahead|behind)/);
        expect(html).toContain('<p id="status-line" class="sr-only" role="status" aria-live="polite"></p>');
        expect(html).toMatch(/<button id="act-btn"[^>]*aria-label="Hold to put a log on the fire">/);
        expect(html).toMatch(/<button id="behind-btn"[^>]*aria-label="Look behind you">/);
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
