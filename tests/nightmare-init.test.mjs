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
const { WALK } = await import('../www/nightmare/js/walkground.js');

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
    async function boot({ hostname = 'www.scenexp.com', search = '', touch = false, webgl = true, still = false, lockable = false, seated = false } = {}) {
        installThree();
        dom = installDom();
        // A recording AudioContext, so a test can say none was ever made.
        dom.audio = installFakeAudio(dom.windowStub);
        // `seated` is the game from the seat, which a local address may still
        // ask for. Everybody else gets the walk (Steve, 2026-12-24).
        if (seated) Object.assign(dom.windowStub.location, { hostname: 'localhost', search: `${search}${search ? '&' : '?'}seated` });
        else Object.assign(dom.windowStub.location, { hostname, search });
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
        // (The walk's figures are made as the page starts: a real moment.)
        for (let i = 0; webgl && i < 800 && main.getState().phase === 'loading'; i++) await new Promise((go) => { setImmediate(go); });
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
    /** Begin a night with the sound off, as a visitor does: the row under
     *  the button, then the button. */
    const beginSilent = () => {
        dom.el('sound-none').checked = true;
        fire(dom.el('sound-none'), 'change');
        dom.el('begin-btn').click();
    };
    /** Tell the page its tab is hidden, or back. */
    const hideTab = (hidden) => {
        dom.documentStub.hidden = hidden;
        dom.documentStub.visibilityState = hidden ? 'hidden' : 'visible';
        fire(dom.documentStub, 'visibilitychange');
    };

    test('it loads, puts the loading screen away, and opens on the welcome, over the camp in the last light', async () => {
        await boot({ seated: true });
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
        for (const other of ['settings-card', 'help-card', 'end-card']) expect(dom.el(other).classList.contains('hidden')).toBe(true);
        // The visitor is on the one button, and the row under it says
        // speakers: nothing has to be chosen to begin.
        expect(dom.el('begin-btn').focused).toBe(true);
        expect(state.soundChosen).toBe('speakers');
        expect(dom.el('sound-speakers').checked).toBe(true);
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
        await boot({ seated: true });
        beginSilent();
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
        await boot({ seated: true });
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
        await boot({ seated: true });
        const before = main.getState().seconds;
        tick(30);
        expect(main.getState().seconds).toBeCloseTo(before + 0.5, 9);
        // And through the loop the renderer was handed.
        expect(() => dom.loops[0]()).not.toThrow();
    });

    test('a visitor asking for less motion gets a still fire', async () => {
        await boot({ still: true, seated: true });
        expect(main.getState().still).toBe(true);
        await boot({ seated: true });
        expect(main.getState().still).toBe(false);
    });

    test('a visitor\'s address never stages a proof frame or shows a readout, whatever it asks for', async () => {
        // The same visitor twice, and the second time they ask for nothing.
        // (Which way a walk begins is drawn for each one.)
        const real = Math.random;
        const sameAgain = async (search) => {
            let n = 12345;
            Math.random = () => (n = (n * 16807) % 2147483647) / 2147483647;
            try {
                await boot({ search });
            } finally {
                Math.random = real;
            }
            return main.getState();
        };
        const plain = (await sameAgain('')).view;
        const state = await sameAgain('?proof=3&shadows=off&fuel=0&stats&yaw=90&trip=first&seed=2&play=off&stare=off&ending=lost');
        expect(state.proof).toBe(null);
        expect(state.walk).toMatchObject({ phase: 'card', leg: 0, card: true });
        // Everything a visitor can do is on: none of that is theirs to
        // turn off.
        expect(state.play).toEqual(CONFIG.play);
        expect(state.shadows).toBe(true);
        expect(state.view).toEqual(plain);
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
            // (One behind a trunk, or up one, is found in the woods and is
            // not in the frame's own list.)
            expect(state.figures).toBe(frame.figures.length + (frame.behind ? 1 : 0) + (frame.perch ? 1 : 0));
            expect(state.frame.flare).toBe(Boolean(frame.flare));
            expect(state.frame.flash).toBe(Boolean(frame.flash));
            // Turned no farther from where the frame points than a figure
            // may be moved to stand in the open.
            // (One behind a trunk is wherever there is a trunk for it, and
            // so is one up a trunk: the view is turned to the tree.)
            if (!frame.behind && !frame.perch) expect(Math.abs(state.frame.yaw - frame.yaw * DEG)).toBeLessThanOrEqual(14 * DEG + 1e-9);
            if (frame.perch) expect(Math.abs(state.frame.yaw - frame.perch.bearing * DEG)).toBeLessThanOrEqual(40 * DEG);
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

    test('THREE FIGURES TO CHOOSE BETWEEN, on a local address: a panel, nothing over the camp, and a press or a key goes between them (2026-12-24)', async () => {
        await boot({ hostname: 'localhost', search: '?figure=2' });
        // (Fetched and cut as the page starts, so it takes a real moment.)
        for (let i = 0; i < 400 && main.getState().phase === 'loading'; i++) await new Promise((go) => { setImmediate(go); });
        const panel = () => dom.documentStub.body.children.find((node) => node.id === 'stranger-panel') || null;
        const buttons = () => panel().children.flatMap((line) => line.children);
        const chosen = () => buttons().filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent);
        expect(main.getState().phase).toBe('looking');
        expect(dom.el('welcome-card').classList.contains('hidden')).toBe(true);
        expect(buttons()).toHaveLength(6);
        expect(chosen()).toEqual(['2. The one who smiles', 'Far']);
        const far = main.getState().frame.dim;
        // The space bar brings it nearer, and by the last look the
        // flashlight has been turned well down.
        key('keydown', 'Space');
        key('keydown', 'Space');
        expect(chosen()).toEqual(['2. The one who smiles', 'Face to face']);
        expect(main.getState().frame.dim).toBeLessThan(far / 2);
        buttons().find((b) => b.textContent === 'Far').click();
        expect(chosen()).toEqual(['2. The one who smiles', 'Far']);
        tick(3);
    }, 60000);

    /** What there is to press, on the first screen. */
    const BEGIN = 'Turn on your flashlight';
    /** Boot the walk, on a local address so that its seed can be named, and
     *  without the opening (which has its own tests) unless it is asked for.
     *  And the walk that was the same every time, for it to be known who is on
     *  each stretch: what is drawn for a visitor has tests of its own. */
    async function bootWalk(options = {}) {
        await boot({ hostname: 'localhost', search: '?seed=2&opening=off&trip=first', ...options });
        expect(main.getState().phase).toBe('looking');
        const card = dom.documentStub.body.children.find((node) => node.id === 'walk-card');
        const buttons = [];
        const walkIn = (node) => { for (const child of node.children || []) { if (child.tagName === 'BUTTON') buttons.push(child); walkIn(child); } };
        walkIn(card);
        return { card, press: (words) => buttons.find((b) => b.textContent === words).click(), walk: () => main.getState().walk };
    }

    test('THE WALK IS THE GAME: a card, then W walks, Escape stops it, and it goes on (2026-12-24)', async () => {
        const { card, press, walk } = await bootWalk();
        expect(card.getAttribute('aria-modal')).toBe('true');
        expect(card.classList.contains('hidden')).toBe(false);
        expect(walk()).toMatchObject({ phase: 'card', leg: 0, figures: { her: 'away', smile: 'away', blind: 'away' } });
        // Nothing moves, and nothing is heard, behind the card.
        key('keydown', 'KeyW');
        const start = walk().me;
        const { unmade } = walk();
        expect(unmade).toBeGreaterThan(0);
        tick(unmade, 1 / 30);
        expect(walk().me).toEqual(start);
        // THEIR VOICES ARE MADE WHILE THE CARD IS UP, one a frame, so none
        // of them has to be in the middle of a fright.
        expect(walk().unmade).toBe(0);
        key('keyup', 'KeyW');
        expect(dom.audio.contexts).toHaveLength(0);
        press(BEGIN);
        expect(dom.audio.contexts).toHaveLength(1);
        expect(walk().phase).toBe('playing');
        expect(card.classList.contains('hidden')).toBe(true);
        expect(dom.el('night-hud').classList.contains('hidden')).toBe(false);
        const yaw = main.getState().view.yaw;
        key('keydown', 'KeyW');
        tick(60, 1 / 30);
        const { me, prompt } = walk();
        // (And nothing in the camp is in the way of the first of it.)
        expect(Math.hypot(me.x - start.x, me.z - start.z)).toBeGreaterThan(2);
        expect(prompt).toMatch(/^Walk to the small light.\nW, A, S and D walk/);
        // W walks, and does not tip the view as it does at the fire.
        expect(main.getState().view.pitch).toBe(0);
        // The arrows still turn it.
        key('keyup', 'KeyW');
        key('keydown', 'ArrowRight');
        tick(15, 1 / 30);
        key('keyup', 'ArrowRight');
        expect(main.getState().view.yaw).toBeGreaterThan(yaw);
        key('keydown', 'Escape');
        expect(walk().phase).toBe('paused');
        const was = walk();
        tick(30, 1 / 30);
        expect(walk().time).toBe(was.time);
        press('Resume');
        tick(3, 1 / 30);
        expect(walk().time).toBeGreaterThan(was.time);
    }, 60000);

    /** Everything of one kind inside a node. */
    const within = (node, tag) => (node.children || []).flatMap((child) => [...(child.tagName === tag ? [child] : []), ...within(child, tag)]);
    /** What can be pressed on the walk's card, as it is. */
    const offered = (card) => within(card, 'BUTTON').filter((b) => !b.classList.contains('hidden') && !(b.parentNode && b.parentNode.hidden)).map((b) => b.textContent);
    const slate = () => dom.documentStub.body.children.find((node) => node.id === 'walk-slate');

    test('THE FIRST SCREEN IS ONE LINE AND ONE BUTTON, and what the button does is her (2026-12-25): the name of it comes after, and then they are on their way', async () => {
        const { card, press, walk } = await bootWalk({ search: '?seed=2&trip=first' });
        expect(card.classList.contains('is-opening')).toBe(true);
        expect(offered(card)).toEqual([BEGIN, 'Begin without sound', 'How to play', 'Settings']);
        // Its name is read out, and not shown yet.
        expect(within(card, 'H2')[0].textContent).toBe('The Tree Line');
        expect(within(card, 'H2')[0].classList.contains('sr-only')).toBe(true);
        expect(walk()).toMatchObject({ phase: 'card', opening: null, figures: { her: 'away' } });
        press(BEGIN);
        expect(walk()).toMatchObject({ phase: 'playing', opening: 'woods', torch: { on: false } });
        expect(card.classList.contains('hidden')).toBe(true);
        const captions = new Set();
        const on = (part, most) => { for (let i = 0; i < most * 30 && walk().opening !== part; i++) { tick(1, 1 / 30); captions.add(walk().caption); } };
        /** The loud ones, of what has been heard so far. */
        const loud = () => walk().said.filter((voice) => ['wail', 'howl', 'drawn', 'broken', 'sting', 'shriek'].includes(voice));
        // She is there as the light comes on, and hardly heard.
        on('far', 3);
        tick(15, 1 / 30);
        expect(walk()).toMatchObject({ torch: { on: true }, figures: { her: 'shown' }, prompt: '' });
        expect(walk().said).toContain('sob');
        const level = Math.abs(walk().torch.sway.x);
        // It dies, and there are bare feet.
        on('gone', 9);
        expect(walk().said.filter((voice) => voice === 'stepRun').length).toBeGreaterThan(8);
        on('behind', 9);
        tick(1, 1 / 30);
        expect(walk().prompt).toBe('Look behind you.\nMove the mouse, or press B.');
        expect(dom.el('look-hint').classList.contains('is-urgent')).toBe(true);
        // It can be stopped, and goes on from there.
        key('keydown', 'Escape');
        tick(30, 1 / 30);
        expect(walk()).toMatchObject({ phase: 'paused', opening: 'behind' });
        press('Resume');
        // (What the stage is told last is what is seen: whose hand the light
        // is in, and then how it leans. The other way about it never leaned.)
        const stage = main.__test__.stage();
        const told = [];
        for (const name of ['carry', 'setSway']) { const tell = stage[name]; stage[name] = (...to) => { told.push(name); return tell(...to); }; }
        tick(1, 1 / 30);
        expect(told).toEqual(['carry', 'setSway']);
        // They do not turn, and she is in front of them, WITH THE LIGHT UP TO
        // HER FACE. (It was on her chest.)
        on('face', 6);
        for (let i = 0; i < 40 && !walk().torch.on; i++) tick(1, 1 / 30);
        tick(3, 1 / 30);
        expect(walk().opening).toBe('face');
        expect(Math.abs(walk().torch.sway.x)).toBeGreaterThan(level + 0.05);
        // ONE SCREAM, and the black is in the middle of it, with NOTHING AFTER.
        expect(loud()).toEqual(['howl']);
        let before = [];
        for (let i = 0; i < 180 && walk().opening !== 'title'; i++) { before = walk().said; tick(1, 1 / 30); }
        tick(30, 1 / 30);
        expect(walk().opening).toBe('title');
        expect(walk().said).toEqual(before);
        // Nor does she do two things at once, or anything else over her feet.
        const hers = before.filter((voice) => ['gasp', 'moan', 'sob', 'whisper', 'howl', 'breath'].includes(voice));
        expect(hers).toEqual(['sob', 'breath', 'howl']);
        expect(before).not.toContain('creak');
        // Nobody is told what they are looking at.
        expect([...captions].filter((words) => words && !/^(Footsteps|Breathing), /.test(words))).toEqual([]);
        expect(slate().classList.contains('hidden')).toBe(false);
        expect(slate().children.map((line) => line.textContent)).toEqual(['The Tree Line', 'Light five lanterns. Get back to the cabin.']);
        expect(dom.el('status-line').textContent).toContain('Light five lanterns.');
        expect(walk().prompt).toBe('');
        on(null, 5);
        tick(1, 1 / 30);
        expect(slate().classList.contains('hidden')).toBe(true);
        expect(walk()).toMatchObject({ phase: 'playing', torch: { on: true }, figures: { her: 'away' }, closest: null });
        expect(walk().prompt).toMatch(/^Walk to the small light/);
        // THEY ARE FACING THE WAY THEY ARE GOING, whichever way they turned.
        const { me } = walk();
        key('keydown', 'KeyW');
        tick(30, 1 / 30);
        key('keyup', 'KeyW');
        const there = walk().me;
        const yaw = Math.atan2(there.x - me.x, me.z - there.z);
        expect(Math.abs(yaw - main.getState().view.yaw)).toBeLessThan(0.05);
        expect(walk().prompt).toMatch(/^Walk to the small light/);
        // And it is only for the first time.
        key('keydown', 'Escape');
        press('Start over');
        expect(walk()).toMatchObject({ phase: 'playing', opening: null, tries: 1 });
    }, 60000);

    test('SHE MOVES WHEN THEY LEAVE THE PAGE (2026-12-25): the tab says so, she is there when they are back, and nothing goes on until they do', async () => {
        const { card, press, walk } = await bootWalk();
        const named = dom.documentStub.title;
        press(BEGIN);
        tick(30, 1 / 30);
        const was = walk();
        expect(was.figures.her).toBe('away');
        hideTab(true);
        expect(walk()).toMatchObject({ phase: 'paused', away: true, figures: { her: 'coming' }, torch: { on: true } });
        // Not at once: they are to see it change.
        expect(dom.documentStub.title).toBe(named);
        jest.advanceTimersByTime(2500);
        expect(dom.documentStub.title).toBe('She moved');
        expect(main.getState().sound.held).toBe(true);
        hideTab(false);
        expect(dom.documentStub.title).toBe(named);
        expect(card.classList.contains('is-away')).toBe(true);
        expect(within(card, 'H2')[0].textContent).toBe('You looked away');
        expect(offered(card)).toEqual(['Keep playing']);
        // She breathes, and that is all.
        expect(main.getState().sound.held).toBe(false);
        tick(60, 1 / 30);
        const back = walk();
        expect(back).toMatchObject({ phase: 'paused', time: was.time, me: was.me });
        // (In front of them, in the light from the door. They have not gone out
        // of it yet, and she does not come in.)
        expect(back.gap).toBeLessThan(5);
        press('Keep playing');
        expect(walk()).toMatchObject({ phase: 'playing', away: false });
        tick(6, 1 / 30);
        expect(walk().time).toBeGreaterThan(was.time);
        expect(walk().walk).toBe('walking');
    }, 60000);

    test('FROM THE PAUSE AS WELL, which is how anybody with a mouse gets to another tab, and from nothing else', async () => {
        const { card, press, walk } = await bootWalk();
        const named = dom.documentStub.title;
        const leave = () => { hideTab(true); jest.advanceTimersByTime(2500); const { title } = dom.documentStub; hideTab(false); return title; };
        // Before it has begun there is nobody to look away from.
        expect(leave()).toBe(named);
        expect(card.classList.contains('is-opening')).toBe(true);
        press(BEGIN);
        tick(30, 1 / 30);
        key('keydown', 'Escape');
        const words = within(card, 'P').map((p) => p.textContent);
        expect(words).toContain('Everything out there has stopped, for as long as you stay on this page.');
        // Reading the settings, they had put it down.
        press('Settings');
        expect(leave()).toBe(named);
        expect(walk()).toMatchObject({ phase: 'paused', away: false, figures: { her: 'away' } });
        dom.el('settings-done-btn').click();
        expect(leave()).toBe('She moved');
        expect(walk()).toMatchObject({ phase: 'paused', away: true, figures: { her: 'coming' } });
        press('Keep playing');
        // The next pause is an ordinary one.
        key('keydown', 'Escape');
        expect(card.classList.contains('is-away')).toBe(false);
        expect(offered(card)).toEqual(expect.arrayContaining(['Resume', 'Start over', 'Settings']));
        // Back before the tab could say so, it never does.
        press('Resume');
        hideTab(true);
        hideTab(false);
        jest.advanceTimersByTime(5000);
        expect(dom.documentStub.title).toBe(named);
    }, 60000);

    test('HOW THEY LISTEN IS CHOSEN FROM THE PAUSE, which has it as it is', async () => {
        const { card, press } = await bootWalk();
        const inputs = Object.fromEntries(within(card, 'INPUT').map((input) => [input.value, input]));
        const chosen = () => Object.keys(inputs).filter((name) => inputs[name].checked);
        press('Begin without sound');
        tick(3, 1 / 30);
        expect(main.getState().sound.mode).toBe('none');
        key('keydown', 'Escape');
        expect(chosen()).toEqual(['none']);
        inputs.none.checked = false;
        inputs.headphones.checked = true;
        fire(inputs.headphones, 'change');
        press('Resume');
        expect(main.getState().sound.mode).toBe('headphones');
        key('keydown', 'KeyM');
        expect(main.getState().sound.mode).toBe('none');
        key('keydown', 'Escape');
        expect(chosen()).toEqual(['none']);
        press('Resume');
        key('keydown', 'KeyM');
        expect(main.getState().sound.mode).toBe('headphones');
    }, 60000);

    test('and standing about in the dark out there ends one way, with a card and another go', async () => {
        const { card, press, walk } = await bootWalk();
        press(BEGIN);
        const { me } = walk();
        key('keydown', 'KeyW');
        for (let i = 0; i < 1800 && walk().phase === 'playing'; i++) {
            if (Math.hypot(walk().me.x - me.x, walk().me.z - me.z) > 11) key('keyup', 'KeyW');
            tick(1, 1 / 20);
        }
        expect(walk().walk).toBe('caught');
        expect(walk().phase).toBe('ending');
        tick(80, 1 / 20);
        expect(walk().phase).toBe('over');
        expect(card.classList.contains('hidden')).toBe(false);
        expect(dom.el('veil').classList.contains('is-down')).toBe(true);
        // (Nothing was lit, so there is nothing to go on from.)
        press('Try again');
        expect(walk()).toMatchObject({ phase: 'playing', walk: 'walking', leg: 0, time: 0, tries: 2, figures: { her: 'away' } });
        expect(dom.el('veil').classList.contains('is-down')).toBe(false);
    }, 60000);

    /** Walk on until something ends it. */
    const until = (walk, seconds) => { for (let i = 0; i < seconds * 20 && walk().phase === 'playing'; i++) tick(1, 1 / 20); };

    test('STOPPING FOR THE ONE WITH NO EYES IS SEEN TO WORK: they are told it has stopped, then that they can walk on, and they can (Steve, 2026-12-24: "I don\'t know how to make it stop chasing me")', async () => {
        const { press, walk } = await bootWalk({ search: '?lanterns=3&seed=2&trip=first' });
        press(BEGIN);
        key('keydown', 'KeyW');
        // (They are told whose steps to listen for, and NOT TO STAND STILL
        // UNTIL IT IS NEAR, or nobody who does as they are told sees it come:
        // Steve, 2026-12-25.)
        const before = new Set();
        for (let i = 0; i < 1200 && walk().prompt !== 'Stand still.\nIt moves only when you do.'; i++) { tick(1, 1 / 20); before.add(walk().prompt); }
        before.delete('Stand still.\nIt moves only when you do.');
        expect([...before]).toContain('Listen for it.\nIt has no eyes. It moves only when you do.');
        expect([...before].join('\n')).not.toMatch(/stand still/i);
        expect(walk().gap).toBeLessThan(8.2);
        expect(walk()).toMatchObject({ phase: 'playing', prompt: 'Stand still.\nIt moves only when you do.' });
        // They do as they are told, for as long as it takes to be told more.
        key('keyup', 'KeyW');
        const said = [];
        for (let i = 0; i < 400 && said[said.length - 1] !== 'You can walk on.\nIt is leaving.'; i++) {
            tick(1, 1 / 20);
            if (walk().prompt && walk().prompt !== said[said.length - 1]) said.push(walk().prompt);
        }
        const stayed = said.indexOf('Stay still.\nIt has stopped, and it will leave.');
        expect(stayed).toBeGreaterThanOrEqual(0);
        expect(said[said.length - 1]).toBe('You can walk on.\nIt is leaving.');
        expect(said.length - 1).toBeGreaterThan(stayed);
        // AND THEN IT IS TRUE: ten steps on, it has not got them.
        key('keydown', 'KeyW');
        until(walk, 4);
        expect(walk().phase).toBe('playing');
        key('keyup', 'KeyW');
    }, 60000);

    test('TO BE CAUGHT COSTS THE WAY FROM THE LAST LANTERN: they are told whose rule it was, and go on from there, or begin again', async () => {
        const { card, press, walk } = await bootWalk({ search: '?lanterns=3&seed=2&trip=first' });
        const words = () => {
            const all = [];
            const read = (node) => { all.push(node.textContent || ''); (node.children || []).forEach(read); };
            read(card);
            return all.join('\n');
        };
        press(BEGIN);
        expect(walk().leg).toBe(3);
        // Straight on and never stopping, with something out there that
        // listens, and is slower than they are, and is in the way.
        // THEY ARE TOLD WHILE THERE IS STILL TIME, and not only on the card
        // (Steve took its rule for a light that was broken).
        key('keydown', 'KeyW');
        const said = new Set();
        for (let i = 0; i < 1200 && walk().phase === 'playing'; i++) {
            tick(1, 1 / 20);
            said.add(walk().prompt);
        }
        expect([...said]).toContain('Stand still.\nIt moves only when you do.');
        expect(walk()).toMatchObject({ walk: 'caught', by: 'blind', leg: 3 });
        // ITS OWN FEET AND THEIRS, and nobody has the seated game's (2026-12-26).
        for (const voice of ['mine', 'stepBlind']) expect(walk().said).toContain(voice);
        for (const voice of ['step', 'stepNear', 'run']) expect(walk().said).not.toContain(voice);
        // TWO OF ITS OWN, and not the old shriek.
        expect(walk().said.slice(-2).sort()).toEqual(['bellow', 'retch']);
        // IT IS ALL THERE IS TO SEE (Steve, 2026-12-26: "even larger / more
        // zoomed-in"), and most of that by the time they know what it is.
        tick(8, 1 / 20);
        expect(walk().larger).toBeGreaterThan(1.7);
        tick(14, 1 / 20);
        expect(walk().larger).toBeGreaterThan(1.95);
        expect(walk().larger).toBeLessThan(2.7);
        tick(58, 1 / 20);
        expect(walk().phase).toBe('over');
        expect(words()).toContain('It heard you');
        expect(words()).toContain('3 of 5 lanterns lit');
        press('Go on from the last lantern');
        expect(walk()).toMatchObject({ phase: 'playing', walk: 'walking', leg: 3, time: 0, tries: 2 });
        tick(1, 1 / 20);
        expect(walk().larger).toBe(1);
        expect(walk().spent).toBeGreaterThan(3);
        key('keydown', 'KeyW');
        until(walk, 60);
        tick(80, 1 / 20);
        press('Start over');
        expect(walk()).toMatchObject({ phase: 'playing', leg: 0, tries: 1, spent: 0 });
    }, 60000);

    test('WHAT THE TRAIL CAMERA SAW IS ONE PRESS FROM BEING CAUGHT, on a card of its own, and Done goes back (Steve, 2026-12-24: "sharing is our best bet for going viral")', async () => {
        const { card, press, walk } = await bootWalk({ search: '?lanterns=3&seed=2&trip=first' });
        const buttons = () => within(card, 'BUTTON').filter((b) => !b.classList.contains('hidden')).map((b) => b.textContent);
        press(BEGIN);
        // Nothing has happened yet, so there is nothing to see again.
        key('keydown', 'Escape');
        expect(walk()).toMatchObject({ phase: 'paused', closest: null });
        expect(buttons()).not.toContain('See your closest call');
        press('Resume');
        key('keydown', 'KeyW');
        for (let i = 0; i < 1200 && walk().phase === 'playing'; i++) tick(1, 1 / 20);
        key('keyup', 'KeyW');
        tick(80, 1 / 20);
        expect(walk()).toMatchObject({ phase: 'over', walk: 'caught', by: 'blind' });
        expect(buttons()).toContain('See what the trail camera saw');
        const { me, spent } = walk();
        press('See what the trail camera saw');
        expect([card.classList.contains('hidden'), dom.el('walk-share-card').classList.contains('hidden')]).toEqual([true, false]);
        for (let i = 0; i < 400 && !walk().share.busy; i++) await new Promise((go) => { setImmediate(go); });
        expect(walk().share).toMatchObject({ open: true, busy: true, kind: 'caught', line: 'It heard me with 3 lanterns lit.' });
        // (Caught within six seconds, the camera has all there is of it.)
        expect(walk().share.shots.slice(-4)).toEqual(['cam', 'face', 'black', 'slate']);
        // It plays out by itself, and the walk behind it does not move.
        for (let i = 0; i < 20 * 20 && walk().share.busy; i++) tick(1, 1 / 20);
        expect(walk().share.busy).toBe(false);
        expect(walk()).toMatchObject({ phase: 'over', me, spent });
        dom.el('walk-share-done-btn').click();
        expect([card.classList.contains('hidden'), dom.el('walk-share-card').classList.contains('hidden')]).toEqual([false, true]);
        expect(within(card, 'BUTTON').find((b) => b.textContent === 'See what the trail camera saw').focused).toBe(true);
        // And on they go, seeing with their own eyes again.
        press('Go on from the last lantern');
        tick(3, 1 / 20);
        expect(walk()).toMatchObject({ phase: 'playing', leg: 3, share: { open: false, busy: false } });
    }, 60000);

    /** The way home from the fifth lantern: straight on for the door, turning
     *  only to keep it in front of them. Returns all that was asked of them. */
    const runHome = (walk, during = () => {}) => {
        const said = [walk().prompt];
        key('keydown', 'KeyW');
        let held = null;
        for (let i = 0; i < 1600 && walk().phase === 'playing'; i++) {
            const { me } = walk();
            const door = me.z > 0.3 ? { x: 0, z: 4 } : { x: 0, z: 0.85 };
            const off = Math.atan2(door.x - me.x, -(door.z - me.z)) - main.getState().view.yaw;
            const way = Math.atan2(Math.sin(off), Math.cos(off));
            const want = Math.abs(way) < 0.06 ? null : way > 0 ? 'ArrowRight' : 'ArrowLeft';
            if (want !== held) { if (held) key('keyup', held); if (want) key('keydown', want); held = want; }
            tick(1, 1 / 30);
            const { prompt } = walk();
            if (prompt && prompt !== said[said.length - 1]) said.push(prompt);
            during(walk());
        }
        if (held) key('keyup', held);
        key('keyup', 'KeyW');
        return said;
    };
    const wordsIn = (card) => {
        const all = [];
        const read = (node) => { all.push(node.textContent || ''); (node.children || []).forEach(read); };
        read(card);
        return all.join('\n');
    };

    test('SOMEBODY LAUGHS WITH NOBODY THERE (Steve, 2026-12-26), and it is written down: what it was, and which way', async () => {
        const { press, walk } = await bootWalk({ search: '?lanterns=2&seed=2' });
        press(BEGIN);
        const [written, heard, told] = [new Set(), new Set(), new Set()];
        // (Standing still, there is nobody on the way.)
        for (let i = 0; i < 20 * 80 && walk().phase === 'playing'; i++) {
            tick(1, 1 / 20);
            const { caption, said, figures } = walk();
            for (const voice of said) heard.add(voice);
            told.add(dom.el('status-line').textContent.trim());
            // (And somebody is standing out in the fog, shapes.js. WHAT IS IN THE
            // PICTURE IS NOT WRITTEN UNDER IT: it is said, for whoever cannot see it.)
            expect(caption || '').not.toMatch(/^Someone is/);
            const [, words] = /^(Giggling|Laughter|Whispering|Humming|Sobbing|Moaning), (behind you|to your left|to your right)$/.exec(caption || '') || [];
            if (!words) continue;
            written.add(words);
            expect(figures).toEqual({ her: 'away', smile: 'away', blind: 'away' });
        }
        expect(walk().shapes).toBeGreaterThan(0);
        expect([...told].filter((words) => /^Someone is (standing|walking)\b.*\bfog/.test(words)).length).toBeGreaterThan(0);
        expect([...written].sort()).toEqual(['Giggling', 'Humming', 'Laughter', 'Moaning', 'Sobbing', 'Whispering']);
        for (const voice of ['giggle', 'hum', 'whisper', 'sob', 'moan']) expect(heard).toContain(voice);
        for (const voice of ['cackle', 'wail', 'howl', 'breath']) expect(heard).not.toContain(voice);
    }, 60000);

    test('HOME IS NOT THE END OF IT: the run for the cabin, two of them outside of the door, the door shut, one in the room, and then black, and the card on it', async () => {
        const { card, press, walk } = await bootWalk({ search: '?lanterns=5&seed=23&trip=first' });
        press(BEGIN);
        const parts = new Set();
        const told = new Set();
        const said = runHome(walk, ({ last, torch }) => { parts.add(last); told.add(dom.el('status-line').textContent.trim()); if (last === 'run') expect(torch.on).toBe(false); });
        expect([...parts]).toEqual(['dark', 'behind', 'run']);
        // WHERE THE THREE OF THEM ARE is said, for whoever cannot see it.
        expect([...told]).toContain('Your flashlight dies. One of them is running behind you, and there is one on each side.');
        // ONE THING TO DO, on the last of it, and it is the opposite of all
        // the others.
        expect(said[said.length - 1]).toBe('Run to the cabin.\nNothing holds them back now.');
        // (Their own feet are on boards, by then.)
        tick(1, 1 / 20);
        expect(walk()).toMatchObject({ phase: 'ending', walk: 'home', figures: { her: 'watching', smile: 'watching', blind: 'away' } });
        // The run is the closest call there was, for the trail camera.
        tick(50, 1 / 20);
        expect(walk().closest).toMatchObject({ type: 'run' });
        expect(walk()).toMatchObject({ phase: 'ending', prompt: 'Look behind you.' });
        // Round they go, and stop at the first of them.
        const turnTo = (done) => {
            key('keydown', 'ArrowRight');
            for (let i = 0; i < 400 && !done(); i++) tick(1, 1 / 60);
            key('keyup', 'ArrowRight');
        };
        turnTo(() => walk().prompt === 'Count them.');
        expect(walk().prompt).toBe('Count them.');
        expect(dom.el('veil').classList.contains('is-down')).toBe(false);
        for (let i = 0; i < 100 && walk().end === 'look'; i++) tick(1, 1 / 20);
        // THE DOOR SHUTS ON THEM BY ITSELF, and there is nothing to be told.
        expect(walk()).toMatchObject({ end: 'shut', over: false, figures: { blind: 'away' } });
        for (let i = 0; i < 40 && !walk().said.includes('slam'); i++) tick(1, 1 / 20);
        expect(walk().caption).toBe('The door slams shut');
        expect(walk().figures).toEqual({ her: 'away', smile: 'away', blind: 'away' });
        expect(walk().fire).toBeGreaterThan(0.5);
        for (let i = 0; i < 100 && walk().end === 'shut'; i++) tick(1, 1 / 20);
        // THE FIRE GOES OUT (Steve, 2026-12-26: "the fire going out also nudges
        // the user to turn around"), with nobody in there yet, and they are told.
        expect(walk()).toMatchObject({ end: 'dark', over: false, figures: { blind: 'away' } });
        expect(walk().caption).toBe('The fire goes out');
        for (let i = 0; i < 100 && walk().fire > 0; i++) tick(1, 1 / 20);
        expect(walk()).toMatchObject({ end: 'dark', fire: 0, figures: { blind: 'away' } });
        for (let i = 0; i < 100 && walk().end === 'dark'; i++) tick(1, 1 / 20);
        expect(walk()).toMatchObject({ fire: 0, end: 'back', over: false, figures: { blind: 'watching' } });
        expect(walk().caption).toMatch(/^Breathing, behind you$/);
        turnTo(() => walk().end === 'face');
        expect(card.classList.contains('hidden')).toBe(true);
        // AND THEN THERE IS NOTHING, all at once, and only then a card.
        for (let i = 0; i < 60 && !walk().over; i++) tick(1, 1 / 20);
        expect(dom.el('veil').classList.contains('is-down')).toBe(true);
        expect(walk().phase).toBe('ending');
        const { yaw } = main.getState().view;
        turnTo(() => false);
        expect(main.getState().view.yaw).toBeCloseTo(yaw, 6);
        tick(40, 1 / 20);
        expect(walk().phase).toBe('over');
        expect(card.classList.contains('hidden')).toBe(false);
        expect(wordsIn(card)).toContain('You made it back');
        expect(wordsIn(card)).toContain('Two of them stopped at the door. The third was already inside.');
        // AND THAT IS FOR THEM TO KNOW (Steve, 2026-12-26: "the share video spoils
        // the last jump scare at the end"). What they send ends as the door shuts.
        press('See what the trail camera saw');
        for (let i = 0; i < 400 && !walk().share.busy; i++) await new Promise((go) => { setImmediate(go); });
        expect(walk().share).toMatchObject({ kind: 'home', line: 'I lit all five lanterns.', shots: ['cam', 'saw', 'slate'] });
        const drawn = [];
        for (let i = 0; i < 20 * 20 && walk().share.busy; i++) {
            const { share: { shot, shown } } = walk();
            if (shot === 'saw') drawn.push(shown.join());
            // (Nor is anything to be heard of the fire.)
            expect(walk().caption).not.toBe('The fire goes out');
            tick(1, 1 / 20);
        }
        expect(walk().share.busy).toBe(false);
        expect(drawn.length).toBeGreaterThan(40);
        // The two of them outside, and then the door, and nobody.
        expect(drawn.filter((who, i) => who !== drawn[i - 1])).toEqual(['her,smile', '']);
        dom.el('walk-share-done-btn').click();
        press('Walk it again');
        expect(walk()).toMatchObject({ phase: 'playing', leg: 0, tries: 1, spent: 0, over: false, last: null });
        // (And it is lit again.)
        expect(walk().fire).toBeGreaterThan(0.5);
        expect(dom.el('veil').classList.contains('is-down')).toBe(false);
    }, 60000);

    test('CAUGHT IN THE RUN, they are told the one rule of it, and not the rule of whoever it was', async () => {
        const { card, press, walk } = await bootWalk({ search: '?lanterns=5&seed=23&trip=first' });
        press(BEGIN);
        runHome(walk, ({ last }) => { if (last === 'run') key('keyup', 'KeyW'); });
        expect(walk()).toMatchObject({ walk: 'caught', last: 'run' });
        tick(80, 1 / 20);
        expect(wordsIn(card)).toContain('They caught up with you');
        expect(wordsIn(card)).toContain('Do not stop, and do not look back.');
        expect(wordsIn(card)).toContain('5 of 5 lanterns lit');
        press('Go on from the last lantern');
        expect(walk()).toMatchObject({ phase: 'playing', leg: 5, last: 'dark', tries: 2 });
    }, 60000);

    test('A SILENCE ENDS IN A SCREAM, AS THE LIGHT FAILS (2026-12-25): everything stops, and it is never only that', async () => {
        const { press, walk } = await bootWalk();
        press(BEGIN);
        const hers = ['wail', 'howl', 'drawn', 'broken'];
        const loud = () => walk().said.filter((voice) => hers.includes(voice));
        // She is right there whenever they have left the page, and screams:
        // the first few times.
        let times = 0;
        for (; times < 20; times++) {
            hideTab(true);
            hideTab(false);
            press('Keep playing');
            tick(8, 1 / 30);
            if (walk().stopped) break;
            expect(loud()).toHaveLength(times + 1);
            // (Until she may be loud again.)
            tick(56, 1 / 30);
        }
        expect(times).toBeGreaterThanOrEqual(4);
        expect(walk()).toMatchObject({ stopped: 1, torch: { on: true }, figures: { her: 'coming' } });
        // Not a sound, for as long as it lasts, and then the light goes.
        expect(loud()).toHaveLength(times);
        for (let i = 0; i < 120 && walk().torch.on; i++) {
            expect(loud()).toHaveLength(times);
            tick(1, 1 / 30);
        }
        expect(walk().torch.on).toBe(false);
        expect(loud()).toHaveLength(times + 1);
        expect(walk().caption).toMatch(/^Screaming, /);
        tick(10, 1 / 30);
        expect(walk().stopped).toBeLessThan(1);
    }, 60000);

    test('THE OLD SHRIEK IS NOWHERE IN THE WALK (Steve, 2026-12-25: "which is the worst shriek")', async () => {
        const { readFileSync, readdirSync } = await import('fs');
        const folder = new URL('../www/nightmare/js/', import.meta.url);
        const files = readdirSync(folder).filter((name) => /^(walk\w*|opening|homeward|follow|fingers|footfall|trip|feint|crossing|cabin\w*|fog)\.js$/.test(name));
        expect(files.length).toBeGreaterThan(12);
        for (const name of files) expect(`${name} ${/['"](sting|shriek)['"]/.test(readFileSync(new URL(name, folder), 'utf8'))}`).toBe(`${name} false`);
    });

    test('THEIR OWN STEPS, ON THE PAGE (2026-12-26): one foot and then the other', async () => {
        const { press, walk } = await bootWalk();
        press(BEGIN);
        const { gaitOf } = await import('../www/nightmare/js/footfall.js');
        const { pan } = gaitOf(0, 1);
        const feet = () => dom.audio.nodes.filter((node) => node.kind === 'panner' && Math.abs(node.pan.value) === pan).map((node) => Math.sign(node.pan.value));
        key('keydown', 'KeyW');
        tick(90, 1 / 30);
        key('keyup', 'KeyW');
        const taken = walk().said.filter((voice) => ['mine', 'boards'].includes(voice)).length;
        expect(taken).toBeGreaterThan(3);
        expect(feet()).toHaveLength(taken);
        feet().forEach((side, i, all) => { if (i) expect(side).toBe(-all[i - 1]); });
        // ON THE BOARDS OF THE CABIN, and then never again out in the woods.
        const steps = walk().said.filter((voice) => ['mine', 'boards'].includes(voice));
        expect(steps[0]).toBe('boards');
        expect(steps.slice(steps.indexOf('mine'))).not.toContain('boards');
    }, 60000);

    test('ONE FOOTSTEP TOO MANY, ON THE PAGE (2026-12-25): they stop, and it is written down', async () => {
        const { press, walk } = await bootWalk({ search: '?seed=2&opening=off&lanterns=1&trip=first' });
        press(BEGIN);
        key('keydown', 'KeyW');
        tick(80, 1 / 30);
        expect(walk().echoes).toBe(0);
        key('keyup', 'KeyW');
        for (let i = 0; i < 40 && !walk().echoes; i++) tick(1, 1 / 30);
        expect(walk().echoes).toBe(1);
        expect(walk().caption).toBe('A footstep, behind you');
    }, 60000);

    test('EVERY WALK IS ANOTHER ONE, ON THE PAGE (2026-12-26): caught, they go on on the same one, and to begin again is a new one, the other way round', async () => {
        const { press, walk } = await bootWalk({ search: '?seed=2&opening=off' });
        press(BEGIN);
        const { hand, way } = walk().trip;
        // Out of the cabin and well on, and then only standing there.
        key('keydown', 'KeyW');
        tick(110, 1 / 20);
        key('keyup', 'KeyW');
        until(walk, 90);
        tick(80, 1 / 20);
        expect(walk()).toMatchObject({ phase: 'over', walk: 'caught', leg: 0 });
        press('Try again');
        expect(walk()).toMatchObject({ phase: 'playing', tries: 2, trip: { hand, way } });
        key('keydown', 'Escape');
        press('Start over');
        expect(walk()).toMatchObject({ phase: 'playing', tries: 1, trip: { hand: -hand } });
    }, 60000);

    test('A BREATH AND NOBODY THERE, ON THE PAGE (2026-12-26): it is written as hers is, the rain stops, and it is nobody\'s closest call', async () => {
        // (A seed with one on a later stretch, and somebody else after it.)
        const { press, walk } = await bootWalk({ search: '?seed=7&opening=off&lanterns=2' });
        press(BEGIN);
        expect(walk().trip.due[0]).toBe('her feint');
        key('keydown', 'KeyW');
        for (let i = 0; i < 400 && !walk().feint; i++) tick(1, 1 / 30);
        expect(walk().feint).toBe(true);
        expect(walk().figures.her).toBe('away');
        expect(walk().caption).toMatch(/^Breathing/);
        tick(3, 1 / 30);
        expect(walk().sky.falls).toBe('held');
        key('keyup', 'KeyW');
        // They only stand there. It is over, and there was nobody to see.
        for (let i = 0; i < 150 && walk().feint; i++) tick(1, 1 / 30);
        expect(walk().feint).toBe(false);
        expect(walk().closest).toBe(null);
    }, 60000);

    test('HER HAND OVER THE FLASHLIGHT, ON THE PAGE (2026-12-25): everything stops, it is written down, and then they are to look behind them', async () => {
        const { press, walk } = await bootWalk({ search: '?seed=2&opening=off&lanterns=2&trip=first' });
        press(BEGIN);
        expect(walk()).toMatchObject({ leg: 2, hand: null, stopped: 0 });
        key('keydown', 'KeyW');
        const on = (done, most = 300) => { for (let i = 0; i < most && !done(); i++) tick(1, 1 / 30); expect(done()).toBe(true); };
        on(() => walk().hand !== null);
        // (It is there to be seen, and is said for whoever cannot.)
        expect(dom.el('status-line').textContent).toBe('Fingers close over your flashlight');
        expect(walk().caption).not.toMatch(/finger/i);
        on(() => walk().hand === 3);
        expect(walk()).toMatchObject({ stopped: 1, torch: { on: true }, figures: { her: 'reaching', smile: 'away' } });
        expect(walk().torch.cover).toBeGreaterThan(0.3);
        on(() => !walk().torch.on);
        expect(walk().stopped).toBe(1);
        on(() => walk().torch.on);
        tick(1, 1 / 30);
        expect(walk().prompt).toBe('Look behind you.');
        expect(walk().caption).toBe('Breathing, behind you');
        // (The wind has stopped for her, and that is not written over it.)
        expect(walk().sky.calm).toBeGreaterThan(0);
        key('keyup', 'KeyW');
        // The woods come back, slowly, and the prompt goes as she is found.
        key('keydown', 'KeyB');
        key('keyup', 'KeyB');
        on(() => walk().prompt !== 'Look behind you.');
        expect(walk().phase).toBe('playing');
        // From the trail camera, it is the closest call there has been.
        on(() => walk().closest !== null);
        expect(walk().closest).toMatchObject({ type: 'hand', who: 'her' });
    }, 60000);

    test('THE STORM, ON THE PAGE (2026-12-25): it pours, she is in the lightning, and she screams when she is close', async () => {
        const { press, walk } = await bootWalk({ search: '?seed=2&opening=off&lanterns=4&trip=first' });
        // (Nobody is flashed at who was not told.)
        press(BEGIN);
        expect(walk()).toMatchObject({ leg: 4, lightning: null, sky: { falls: 'none' } });
        key('keydown', 'KeyW');
        const [captions, told, flashes] = [new Set(), [], []];
        const on = (done, most = 400) => {
            for (let i = 0; i < most && !done(); i++) {
                tick(1, 1 / 30);
                if (walk().caption) captions.add(walk().caption);
                const line = dom.el('status-line').textContent;
                if (told[told.length - 1] !== line) told.push(line);
                flashes.push(walk().sky.flash);
            }
            expect(done()).toBe(true);
        };
        on(() => walk().sky.falls === 'on');
        expect(captions).toContain('Heavy rain');
        on(() => walk().lightning !== null);
        const loud = () => walk().said.filter((voice) => ['wail', 'howl', 'drawn', 'broken'].includes(voice)).length;
        const before = loud();
        on(() => told.includes('Lightning. She is standing in front of you, a long way off'));
        expect(walk()).toMatchObject({ torch: { on: false }, figures: { her: 'shown' } });
        on(() => walk().sky.flash > 0.8, 6);
        expect(loud()).toBe(before);
        on(() => told.includes('Lightning. She is close'));
        tick(1, 1 / 30);
        expect(loud()).toBe(before + 1);
        on(() => told.includes('Lightning. She is not there'));
        expect(walk().figures.her).toBe('away');
        on(() => walk().lightning === null && walk().torch.on);
        expect(walk().phase).toBe('playing');
        expect(Math.max(...flashes)).toBeLessThanOrEqual(1);
        // (A long way off, and then overhead, twice.)
        expect(walk().said.filter((voice) => ['thunder', 'clap'].includes(voice)).slice(0, 3)).toEqual(['thunder', 'clap', 'clap']);
        // THE RAIN IS NEVER OVER HER BREATH, and that it has stopped is not
        // written where her breath is.
        captions.clear();
        on(() => walk().sky.falls !== 'on' || walk().leg === 5 || walk().phase !== 'playing', 900);
        if (walk().sky.falls === 'held') {
            // (And nobody else's feet are written over that for as long as it
            // is there, though they are coming too.)
            for (let i = 0; i < 40; i++) { expect(walk()).toMatchObject({ caption: 'Breathing, behind you', sky: { rain: 0 } }); tick(1, 1 / 30); }
        }
        key('keyup', 'KeyW');
    }, 90000);

    test('THE FLASHLIGHT STUTTERS, ON THE PAGE (2026-12-26): she is nearer each time it is back, and it is said where, and then there is nobody', async () => {
        const { press, walk } = await bootWalk({ search: '?seed=5&opening=off&lanterns=1' });
        press(BEGIN);
        expect(walk().trip.due[0]).toBe('her glimpse');
        key('keydown', 'KeyW');
        const told = [];
        const loud = [];
        let [out, was] = [0, true];
        const heard = () => walk().said.filter((voice) => ['wail', 'howl', 'drawn', 'broken'].includes(voice)).length;
        for (let i = 0; i < 600 && told[told.length - 1] !== 'She is not there'; i++) {
            tick(1, 1 / 30);
            const line = dom.el('status-line').textContent;
            if (told[told.length - 1] !== line) {
                told.push(line);
                loud.push(heard());
            }
            if (was && !walk().torch.on) out += 1;
            was = walk().torch.on;
        }
        const from = told.indexOf('Your flashlight stutters. She is standing in front of you');
        expect(from).toBeGreaterThan(-1);
        expect(told.slice(from)).toEqual(['Your flashlight stutters. She is standing in front of you', 'She is closer', 'She is right in front of you', 'She is not there']);
        expect(out).toBe(4);
        // SHE SCREAMS WHEN SHE IS RIGHT THERE, and has not before that.
        expect(loud.slice(from).map((n) => n - loud[from])).toEqual([0, 0, 1, 1]);
        // And it was hers only to be seen in: whoever is due is still to come.
        expect(walk()).toMatchObject({ phase: 'playing', leg: 1, stutter: null, torch: { on: true }, figures: { her: 'away' } });
        key('keyup', 'KeyW');
    }, 60000);

    test('A SMALL SOUND IS NEVER READ OUT OVER WHAT MATTERS, for whoever plays by ear, however the dice fall', async () => {
        /** Every line read out on a stretch, and when, if its clicking is
         *  always written that can be. (On the page that is drawn.) */
        const readOut = async (search, seconds, stops = Infinity) => {
            const real = Math.random;
            Math.random = () => 0.1;
            try {
                const { press, walk } = await bootWalk({ search });
                press(BEGIN);
                key('keydown', 'KeyW');
                const lines = [];
                for (let i = 0; i < seconds * 30 && walk().phase === 'playing'; i++) {
                    if (i === Math.round(stops * 30)) key('keyup', 'KeyW');
                    tick(1, 1 / 30);
                    const line = dom.el('status-line').textContent;
                    if (!lines.length || lines[lines.length - 1].line !== line) lines.push({ line, at: i / 30 });
                }
                key('keyup', 'KeyW');
                return lines;
            } finally {
                Math.random = real;
            }
        };
        // In the storm, all three of these are heard out.
        const storm = await readOut('?seed=2&opening=off&lanterns=4&trip=first', 9.3);
        for (const line of ['Lightning. She is standing in front of you, a long way off', 'Lightning. She is close', 'Lightning. She is not there']) expect(storm.map((one) => one.line)).toContain(line);
        // And where there is nothing else to be read, it is.
        const alone = await readOut('?seed=1&opening=off&lanterns=3&trip=first', 14, 4.5);
        const clicksOf = (lines) => lines.map((one, i) => ({ ...one, i })).filter(({ line, i }) => i && line.startsWith('Clicking'));
        expect(clicksOf(alone).length).toBeGreaterThan(0);
        // Never sooner than what was there has been.
        for (const lines of [storm, alone]) for (const { at, i } of clicksOf(lines)) expect(at - lines[i - 1].at).toBeGreaterThan(1.1);
    }, 90000);

    test('LEAVES GO BY ON A GUST, ON THE PAGE (2026-12-25), with nobody near', async () => {
        const { press, walk } = await bootWalk({ search: '?seed=2&opening=off&lanterns=1&trip=first' });
        press(BEGIN);
        const captions = new Set();
        let gusts = 0;
        // (Standing about, with nobody near: the wind is all there is.)
        const leaves = () => [...captions].some((words) => words.startsWith('Blowing leaves'));
        // (Only some gusts have any go by, so there is time for a dozen.)
        for (let i = 0; i < 3600 && !(leaves() && gusts > 0.5); i++) {
            tick(1, 1 / 30);
            if (walk().caption) captions.add(walk().caption);
            gusts = Math.max(gusts, walk().sky.gust);
            if (walk().phase !== 'playing') break;
        }
        expect(gusts).toBeGreaterThan(0.5);
        expect(leaves()).toBe(true);
        expect(walk().said).toContain('skitter');
        expect(walk().sky.leaves).toBeGreaterThan(0.5);
        // It has not stopped, for nobody is near.
        expect(captions).not.toContain('The rain stops');
        expect(walk().sky.calm).toBe(0);
    }, 90000);

    test('THE RAIN STOPS, ON THE PAGE (2026-12-25), as something is left behind them in the dark, and it is written down, and so is its coming back', async () => {
        const { press, walk } = await bootWalk({ search: '?seed=3&opening=off&lanterns=1&trip=first' });
        press(BEGIN);
        key('keydown', 'KeyW');
        for (let i = 0; i < 300 && !walk().sky.calm; i++) tick(1, 1 / 30);
        expect(walk()).toMatchObject({ phase: 'playing', figures: { smile: 'coming' } });
        expect(walk().sky.calm).toBeGreaterThan(0);
        expect(walk().sky.rain).toBe(0);
        // WHAT IT STOPPED FOR IS WRITTEN ALREADY, and matters more. It has
        // its turn after that, with the rain still gone.
        expect(walk().caption).toMatch(/^It is closer/);
        key('keyup', 'KeyW');
        for (let i = 0; i < 90 && walk().caption !== 'The rain stops'; i++) tick(1, 1 / 30);
        expect(walk().caption).toBe('The rain stops');
        expect(walk().sky.calm).toBeGreaterThan(0);
        tick(9, 1 / 30);
        expect(walk().sky).toMatchObject({ rain: 0, falls: 'held' });
        expect(walk().sky.wind).toBeLessThan(0.05);
        // What is left in the trees can be heard, with no rain over it.
        expect(walk().said).toContain('drip');
        // And it comes back. (What is written by then is whatever else there is
        // to be, and the next test is of when there is nothing.)
        for (let i = 0; i < 240 && walk().sky.falls !== 'on'; i++) tick(1, 1 / 30);
        expect(walk()).toMatchObject({ phase: 'playing', sky: { falls: 'on', calm: 0 } });
    }, 60000);

    test('IT NEVER SAYS THAT THE RAIN HAS STOPPED WHILE IT RAINS: it is back sooner than that has been read, and says so', async () => {
        const { press, walk } = await bootWalk({ search: '?seed=1&opening=off&lanterns=3&trip=first' });
        press(BEGIN);
        key('keydown', 'KeyW');
        for (let i = 0; i < 300 && !walk().sky.calm; i++) tick(1, 1 / 30);
        // (They stop for it, and it leaves, and that is the end of the quiet.)
        key('keyup', 'KeyW');
        let before = '';
        for (let i = 0; i < 150 && walk().sky.falls !== 'on'; i++) { before = walk().caption; tick(1, 1 / 30); }
        expect(before).toBe('The rain stops');
        expect(walk()).toMatchObject({ phase: 'playing', caption: 'It is raining again', sky: { falls: 'on' } });
    }, 60000);

    test('THE FOOTPRINTS, ON THE PAGE (2026-12-25): there for the way home, and said for whoever cannot see them', async () => {
        const { press, walk } = await bootWalk({ search: '?seed=23&opening=off&lanterns=5&trip=first' });
        press(BEGIN);
        expect(walk().prints).toBeGreaterThan(20);
        const told = new Set();
        key('keydown', 'KeyW');
        for (let i = 0; i < 900 && !told.has('There are bare footprints on the wet ground, going to the cabin') && walk().phase === 'playing'; i++) {
            tick(1, 1 / 30);
            told.add(dom.el('status-line').textContent);
        }
        expect(told).toContain('There are bare footprints on the wet ground, going to the cabin');
        // (IT IS STILL POURING, and that is not said over them.)
        expect(walk().sky.falls).toBe('on');
        expect([...told].filter((words) => /rain/i.test(words))).toEqual([]);
        key('keyup', 'KeyW');
        // There are none before that.
        const before = await bootWalk({ search: '?seed=2&opening=off&lanterns=3&trip=first' });
        before.press(BEGIN);
        expect(before.walk().prints).toBe(0);
    }, 90000);

    test('on a phone one button walks, and at the lantern the same one lights it', async () => {
        const { press, walk } = await bootWalk({ touch: true });
        press(BEGIN);
        const act = dom.el('act-btn');
        tick(1, 1 / 30);
        expect(act.textContent).toBe('Walk');
        expect(walk().prompt).toMatch(/^Walk to the small light.\nHold Walk/);
        const start = walk().me;
        fire(act, 'pointerdown', { pointerId: 1, button: 0, pointerType: 'touch' });
        tick(45, 1 / 30);
        const { me } = walk();
        expect(Math.hypot(me.x - start.x, me.z - start.z)).toBeGreaterThan(1.5);
        fire(act, 'pointerup', { pointerId: 1, button: 0, pointerType: 'touch' });
        tick(20, 1 / 30);
        const rest = walk().me;
        tick(20, 1 / 30);
        expect(Math.hypot(walk().me.x - rest.x, walk().me.z - rest.z)).toBeLessThan(0.02);
    }, 60000);

    test('THE WALK\'S OWN VOICES ARE ON THE SOUND BOARD, with no walk behind it, and the seated game\'s board has only its own', async () => {
        await boot({ hostname: 'localhost', search: '?board' });
        for (let i = 0; i < 400 && main.getState().phase === 'loading'; i++) await new Promise((go) => { setImmediate(go); });
        expect(main.getState().walk).toBe(null);
        const names = [];
        const read = (node) => { names.push(node.textContent || ''); (node.children || []).forEach(read); };
        read(boardPanel());
        for (const voice of ['gasp', 'giggle', 'croak', 'bellow', 'sting', 'mine', 'extra', 'nail', 'stepHer', 'stepSmile', 'stepBlind', 'stepRun']) expect(names).toContain(voice);
        await boot({ seated: true, search: '?board' });
        for (let i = 0; i < 400 && main.getState().phase === 'loading'; i++) await new Promise((go) => { setImmediate(go); });
        names.length = 0;
        read(boardPanel());
        expect(names).not.toContain('giggle');
        expect(names).toContain('sting');
    }, 60000);

    /** The walk's card, and what is on it. */
    const walkCard = () => dom.documentStub.body.children.find((node) => node.id === 'walk-card') || null;

    test('EVERY VISITOR GETS THE WALK (Steve, 2026-12-24), and the game before it is not theirs to ask for', async () => {
        for (const search of ['', '?seated', '?figure=2&board']) {
            await boot({ search });
            expect(main.getState().walk).toMatchObject({ phase: 'card', leg: 0, card: true });
            expect(walkCard().classList.contains('hidden')).toBe(false);
            // Nothing of the seated game is over it, or behind it.
            expect(main.getState().card).toBe(null);
            expect(main.getState().night).toBe(null);
            expect(main.getState().figures).toBe(0);
            expect(boardPanel()).toBe(null);
            expect(dom.documentStub.body.children.some((node) => node.id === 'stranger-panel')).toBe(false);
            expect(dom.documentStub.body.classList.contains('is-walk')).toBe(true);
            expect(dom.el('load-status').textContent).toBe('Ready');
        }
        // On a local address it is, and nothing of the walk is with it.
        await boot({ seated: true });
        expect(main.getState().walk).toBe(null);
        expect(main.getState().phase).toBe('welcome');
        expect(walkCard()).toBe(null);
        expect(dom.documentStub.body.classList.contains('is-walk')).toBe(false);
    }, 60000);

    test('a visitor\'s address cannot light the lanterns for them, or name the walk they get, and a local one can', async () => {
        await boot({ search: '?lanterns=4&seed=2&fuel=0&torch=off&trip=first' });
        expect(main.getState().walk).toMatchObject({ leg: 0, torch: { on: true } });
        within(walkCard(), 'BUTTON').find((b) => b.textContent === BEGIN).click();
        expect(main.getState().walk).toMatchObject({ phase: 'playing', leg: 0 });
        await boot({ hostname: 'localhost', search: '?lanterns=4&seed=2' });
        within(walkCard(), 'BUTTON').find((b) => b.textContent === BEGIN).click();
        expect(main.getState().walk).toMatchObject({ phase: 'playing', leg: 4 });
    }, 60000);

    test('HOW TO PLAY, THE SETTINGS AND THE WAY HOME are on its card, before it begins and while it is stopped, and each goes back to it', async () => {
        const { card, press, walk } = await bootWalk();
        const hidden = (id) => dom.el(id).classList.contains('hidden');
        const [home] = within(card, 'A');
        expect(home.textContent).toBe('Back to SceneXP');
        expect(home.getAttribute('href')).toBe(CONFIG.site.home.path);
        const both = () => {
            for (const [words, id, done] of [['How to play', 'walk-help-card', 'walk-help-done-btn'], ['Settings', 'settings-card', 'settings-done-btn']]) {
                press(words);
                expect([id, hidden(id), card.classList.contains('hidden')]).toEqual([id, false, true]);
                expect(dom.el(done).focused).toBe(true);
                // Done goes back to it, and so does Escape.
                if (id === 'settings-card') key('keydown', 'Escape');
                else dom.el(done).click();
                expect([id, hidden(id), card.classList.contains('hidden')]).toEqual([id, true, false]);
                expect(within(card, 'BUTTON').find((b) => b.textContent === words).focused).toBe(true);
            }
        };
        both();
        press(BEGIN);
        key('keydown', 'Escape');
        expect(walk().phase).toBe('paused');
        both();
        expect(walk().phase).toBe('paused');
        // WHAT IS SET THERE IS SET: how bright it is, judged with the card
        // out of the way, and kept.
        press('Settings');
        dom.el('brightness').value = '1.5';
        fire(dom.el('brightness'), 'input');
        expect(dom.el('settings-card').classList.contains('is-checking')).toBe(true);
        fire(dom.el('brightness'), 'change');
        expect(main.getState().settings.brightness).toBe(1.5);
        jest.advanceTimersByTime(1500);
        expect(dom.el('settings-card').classList.contains('is-checking')).toBe(false);
        dom.el('settings-done-btn').click();
        press('Resume');
        expect(walk().phase).toBe('playing');
    }, 60000);

    test('A VISITOR HEARS NOTHING UNTIL THEY BEGIN: no audio context behind the card, and none at all for a walk begun with the sound off', async () => {
        await boot({ search: '?board&listen=headphones' });
        key('keydown', 'ArrowRight');
        tick(120);
        expect(dom.audio.contexts).toHaveLength(0);
        within(walkCard(), 'BUTTON').find((b) => b.textContent === 'Begin without sound').click();
        key('keydown', 'KeyW');
        tick(240);
        expect(main.getState().walk.phase).toBe('playing');
        expect(dom.audio.contexts).toHaveLength(0);
        expect(main.getState().sound).toMatchObject({ mode: 'none', on: false, built: false, level: 0 });
        expect(boardPanel()).toBe(null);
        expect(main.getState().board.on).toBe(false);
    }, 60000);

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

    test('it loads nothing from anywhere else, and its one media policy is for a video it made itself', () => {
        const policy = /http-equiv="Content-Security-Policy"\s+content="([^"]+)"/.exec(html)[1];
        expect(policy).toContain("default-src 'self'");
        expect(policy).toContain("script-src 'self'");
        // (It needed no media policy until 2026-12-21: the share card plays
        // back the video it has just recorded, from memory, as Derby Day's
        // does. The whole of the policy is held further down.)
        expect(policy).toContain("media-src 'self' blob:");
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
        for (const name of ['main', 'config', 'woods', 'light', 'stage', 'woodsview', 'watcherview', 'fireview', 'carving', 'qa', 'look', 'air', 'airview', 'audio', 'sound', 'night', 'fire', 'watchers', 'lesson', 'cues', 'hud', 'store', 'ending', 'walkplay', 'walk', 'walkers', 'walkground', 'walkview', 'walkvoices', 'voicebox', 'footfall', 'bark', 'homeward', 'follow', 'fingers', 'trip', 'feint']) {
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
            expect(card.match(/class="nm-primary[ "]/g)).toHaveLength(1);
            expect(card).toMatch(new RegExp(`<a id="${name}-home-link" class="nm-link" href="/">`));
            for (const button of card.match(/<button[^>]*>/g)) expect(button).toContain('type="button"');
        }
    });

    test('HOW TO PLAY IS A CARD OF ITS OWN: what the two lights do, what the night does and every control, written once', async () => {
        const look = await import('../www/nightmare/js/look.js');
        const css = (await readFile(new URL('../www/nightmare/css/experience.css', import.meta.url), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
        // Steve, 2026-12-13, after two milestones of play: "the figures
        // can't advance if I shine a flashlight on them, but what does the
        // fire do? What happens if the fire goes out?" And later that day,
        // after whole nights: "There just isn't much for the user to do."
        // On 2026-12-20: "The welcome card text is way too long and
        // verbose", so the list was folded away on the welcome and on the
        // pause, word for word twice. AND LATER THAT DAY: "Maybe we create
        // a separate help/how-to-play card that the welcome card can link
        // to? This would free up some space in the welcome card."
        const lines = (card) => [...card.matchAll(/<li><strong>([^<]+)<\/strong>([^<]+)<\/li>/g)].map((m) => `${m[1]}${m[2]}`);
        const from = html.indexOf('<div id="help-card"');
        expect(from).toBeGreaterThan(0);
        const help = html.slice(from, html.indexOf('<!--', from + 1));
        expect(help).toMatch(/^<div id="help-card" class="nm-dialog hidden" role="dialog" aria-modal="true" aria-labelledby="help-title" aria-describedby="help-words">/);
        expect(help).toContain('<h2 id="help-title" class="nm-title">How to play</h2>');
        // THE WHOLE NIGHT IS ITS FIRST SENTENCE, for a visitor who reads one.
        // (It began "Keep your light on them" until 2026-12-20's evening.
        // Steve, of that game: "It just doesn't feel interactive enough".
        // The light is a thing to burn them with now, and it says so.)
        expect(help).toContain('<p id="help-words" class="nm-premise">Burn them with your light, keep your fire fed, and stay until morning.</p>');
        expect(help.indexOf('id="help-words"')).toBeLessThan(help.indexOf('<ul'));

        const all = lines(help);
        // (Nine until 2026-12-20, then twelve. Fourteen with the burn, its
        // fight, and what an hour brings. Fifteen with the score's high
        // note, 2026-12-23.)
        expect(all).toHaveLength(15);
        // What the flashlight does by itself, which is only to stop one.
        expect(all[0]).toBe('Your flashlight stops the one it is pointed at, for as long as it stays there.');
        // WHAT A HOLD DOES, that it is back, AND THAT IT TAKES ONE THAT HAS
        // COME CLOSE: one far off is held.
        expect(all[1]).toBe('Burn them. Keep your light on one that has come close and hold the button. Your beam tightens and it goes up in flames. It will be back. One far off is only held there.');
        // THAT THEY FIGHT IT, what they do in each dark, and what to do.
        expect(all[2]).toBe('They fight it. While one burns, your light flickers, and in each moment of dark it runs at you. Start early, and keep holding.');
        expect(all[3]).toBe('Your fire stops all of them at the edge of its light, even the ones behind you, until something knocks.');
        expect(all[4]).toMatch(/^The fire burns down\. .*keep adding wood\. If it goes out, your flashlight is all you have\.$/);
        // The stick, that it is a weapon now, and that it is a trade.
        expect(all[5]).toBe('A burning stick thrown from the fire sets alight any of them it lands beside, and holds the rest back from its light for a while. It costs some of your fire.');
        // The flare, what it does, and that there are not many.
        expect(all[6]).toBe('A flare stops every one of them, and as it dies they run back to the trees. You have very few.');
        // Then the night: how to find them, the knock, the three quick
        // knocks, what an hour brings, the weather, that they are not all
        // alike, and what to do when one of them gets all the way in.
        expect(all[7]).toMatch(/^Listen\. Every step they take is a crunch in the leaves.* Some sounds are only an owl\.$/);
        // THE HIGH NOTE MEANS SOMETHING (2026-12-23), so it is said what:
        // that it rises with one close and unlit, that finding it ends it,
        // and that a visitor who would sooner not have it can turn it off.
        expect(all[8]).toBe('The high note rises as one of them comes close with no light on it, and falls away when your light finds it. You can turn the music off in Settings.');
        expect(all[9]).toBe('A knock on wood draws your fire down for a moment, and each of them takes a step in the dark. One of them stands off in the trees and keeps knocking. Find it and burn it.');
        expect(all[10]).toBe('Three quick knocks put out your fire and your flashlight for a moment, and one of them runs at you in the dark. Be ready when the light comes back.');
        expect(all[11]).toBe('Every hour brings something. A pack of small ones, two at once from opposite sides, a wind that lays your fire down to its embers. No two nights run the same.');
        expect(all[12]).toMatch(/^The weather gets worse as the night goes on\. .*gust of wind draws your fire's light in.*rain hides the sound of their steps\.$/);
        expect(all[13]).toBe('They are not all alike. A small one is quick, and burns quickly. Some of them run at you. The tallest never does, and takes the longest to burn.');
        // IT IS NOT THROWN OFF FOR THE VISITOR ANY MORE: it is shaken off,
        // by pressing, and the line says how.
        expect(all[14]).toBe('If one reaches you, shake it off. Press the button again and again, as fast as you can. It scatters your fire and damages your flashlight, and each one after holds on harder.');
        // NOTHING OF THE OLD RULE IS LEFT ON THE CARD: no light that only
        // has to be kept on one, nobody giving up, nobody thrown off.
        for (const line of all) expect(line).not.toMatch(/gives up|steady look|throw it off|goes back to the trees for a while/);
        // No line of it uses a dash for a pause or a semicolon.
        for (const line of all) expect(line).not.toMatch(/[;\u2014\u2013]/);
        // Under three small headings, the lights first.
        expect([...help.matchAll(/<h3 class="nm-sub">([^<]+)<\/h3>/g)].map((m) => m[1])).toEqual(['Your lights', 'The night', 'Controls']);
        expect(lines(help.slice(0, help.indexOf('>The night<')))).toEqual(all.slice(0, 7));

        // THE CONTROLS ARE A TABLE TO GLANCE AT, and there are two of it:
        // the keys, and what a thumb has on a touch screen. The same ten
        // things to do, in the same order. (Eight until 2026-12-20's
        // evening: burning one and shaking one off are the two new.)
        const table = (name) => {
            const block = help.match(new RegExp(`<dl class="nm-keys ${name}">([\\s\\S]*?)</dl>`));
            expect(`${name}: ${block !== null}`).toBe(`${name}: true`);
            return [...block[1].matchAll(/<dt>([^<]+)<\/dt>\s*<dd>([^<]+)<\/dd>/g)].map((m) => [m[1], m[2]]);
        };
        const keys = table('nm-for-keys');
        const touch = table('nm-for-touch');
        expect(keys).toEqual([
            ['Look', 'Move the mouse, or use the arrow keys'],
            ['Burn one', 'Keep your light on it and hold Space or the mouse button'],
            ['Add a log', 'Face the fire and hold Space or the mouse button'],
            ['Shake one off', 'Press Space or the mouse button, again and again'],
            ['Throw a stick', 'E or the right mouse button, where you are looking'],
            ['Light a flare', 'F'],
            ['Look behind', 'B'],
            ['Zoom', 'The plus and minus keys, or the mouse wheel'],
            ['Sound', 'M turns it off or on'],
            ['Pause', 'Escape']
        ]);
        expect(touch.map(([what]) => what)).toEqual(keys.map(([what]) => what));
        expect(help.match(/<dl /g)).toHaveLength(2);
        // What the card says the keys are is what the keys are.
        expect(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].map(look.keyOf)).toEqual(['left', 'right', 'up', 'down']);
        expect(look.keyOf('Space')).toBe('act');
        expect(look.pressOf('KeyE')).toBe('brand');
        expect(look.pressOf('KeyF')).toBe('flare');
        expect(look.pressOf('KeyB')).toBe('behind');
        // The zoom's too: plus and minus, on the row and on the number pad.
        expect(['Equal', 'NumpadAdd'].map(look.zoomKeyOf)).toEqual([1, 1]);
        expect(['Minus', 'NumpadSubtract'].map(look.zoomKeyOf)).toEqual([-1, -1]);
        expect(CONFIG.lens.zoom.max).toBeGreaterThan(1);
        // And each thumb's button is called what is written on it.
        const thumbs = html.slice(html.indexOf('<div class="nm-thumbs">'), html.indexOf('<p id="look-hint"'));
        const how = Object.fromEntries(touch);
        for (const [what, name] of [['Burn one', 'Fire'], ['Add a log', 'Fire'], ['Throw a stick', 'Throw'], ['Light a flare', 'Flare'], ['Look behind', 'Behind']]) {
            expect(thumbs).toContain(`>${name}<`);
            expect(how[what]).toMatch(new RegExp(`\\b[Tt]he ${name} button\\b`));
        }
        expect(how.Zoom).toBe('Pinch with two fingers');
        // ONE WITH HOLD OF THE VISITOR IS SHAKEN OFF BY A TAP ANYWHERE on a
        // touch screen: a thumb is not asked to find a button with a face
        // filling the picture.
        expect(how['Shake one off']).toBe('Tap the picture, again and again');
        // ONE TABLE OR THE OTHER is drawn, never both and never neither:
        // the page marks a touch screen on its body (js/main.js).
        expect(css).toMatch(/\.nm-for-touch,\s*\.is-touch \.nm-for-keys \{\s*display: none;\s*\}/);
        expect(css).toMatch(/\.is-touch \.nm-for-touch \{\s*display: grid;\s*\}/);
        const source = await readFile(new URL('../www/nightmare/js/main.js', import.meta.url), 'utf8');
        expect(source).toContain("document.body.classList.add('is-touch')");

        // ONE WAY OUT, AND IT IS THE CARD'S FOOT, in view however long the
        // card and however short the screen: a phone has no Escape.
        expect(help).toMatch(/^<div id="help-card"[^>]*>\s*<div class="nm-card nm-long">/);
        expect(help.match(/class="nm-primary[ "]/g)).toHaveLength(1);
        const buttons = help.match(/<button[^>]*>/g);
        expect(buttons).toEqual(['<button id="help-done-btn" class="nm-primary" type="button">']);
        expect(help).toMatch(/<div class="nm-foot">\s*<button id="help-done-btn" class="nm-primary" type="button">Done<\/button>\s*<\/div>\s*<\/div>\s*<\/div>\s*$/);
        const foot = css.slice(css.indexOf('\n.nm-foot {'), css.indexOf('}', css.indexOf('\n.nm-foot {')));
        expect(foot).toMatch(/position: sticky;\s*bottom: 0;/);
        // Solid, so what scrolls under it is not read through it.
        expect(foot).toContain('background: var(--nm-card-solid);');
        expect(css).toMatch(/--nm-card-solid: #[0-9a-f]{6};/);

        // THE WELCOME AND THE PAUSE HAVE NONE OF IT, only the way to it, so
        // the words are written once. Nothing folds open on either: a list
        // that opened on the welcome pushed its buttons a screen down.
        const welcome = html.slice(html.indexOf('<div id="welcome-card"'), html.indexOf('<div id="pause-card"'));
        const pause = html.slice(html.indexOf('<div id="pause-card"'), html.indexOf('<div id="settings-card"'));
        for (const [name, card] of [['welcome', welcome], ['pause', pause]]) {
            expect(lines(card)).toEqual([]);
            expect(card).not.toMatch(/<details|<summary|<dl|nm-how/);
            expect(card).toContain(`<button id="${name}-help-btn" class="nm-plain" type="button">How to play</button>`);
        }
        expect(html.match(/<details/g)).toBeNull();

        // No line of it has an em-dash or a semicolon, as everywhere, and
        // none of them names what is out there.
        for (const line of [...all, ...keys.flat(), ...touch.flat()]) {
            expect(line).not.toMatch(/[—;]/);
            expect(line).not.toMatch(/figure|watcher|monster|creature|statue/i);
        }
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

    test('the settings are a dialog too, with one way out, the brightness, and nothing in them that does nothing yet', async () => {
        const from = html.indexOf('<div id="settings-card"');
        const card = html.slice(from, html.indexOf('<!--', from + 1));
        expect(card).toMatch(/^<div id="settings-card" class="nm-dialog hidden" role="dialog" aria-modal="true" aria-labelledby="settings-title">/);
        expect(card.match(/class="nm-primary[ "]/g)).toHaveLength(1);
        // Done is the card's foot, as the help's is, and the last thing in it.
        expect(card).toMatch(/^<div id="settings-card"[^>]*>\s*<div class="nm-card nm-long">/);
        expect(card).toMatch(/<div class="nm-foot">\s*<button id="settings-done-btn" class="nm-primary" type="button">Done<\/button>\s*<\/div>\s*<\/div>\s*<\/div>\s*$/);
        // THE BRIGHTNESS IS HERE, AND FIRST (2026-12-20). It was on the
        // welcome card, above the buttons. The slider has a name and says
        // what it is for.
        expect(card).toMatch(/<label for="brightness" class="nm-label">Brightness<\/label>/);
        expect(card).toMatch(/<input id="brightness" class="nm-slider" type="range"[^>]*aria-describedby="brightness-help">/);
        expect(card).toContain('<p id="brightness-help" class="nm-help">Raise this until you can just make out the trees against the sky.</p>');
        expect(card.indexOf('id="brightness"')).toBeLessThan(card.indexOf('id="volume"'));
        // WHILE IT IS MOVED EVERYTHING ELSE ON THE CARD GOES CLEAR, and its
        // own box is the one thing that does not: the box has a name of
        // its own, and the stylesheet spares that name and no other. (The
        // card has three boxes of the one kind. Sparing the kind would
        // leave the volume and the look speed up over the night too.)
        expect(card.match(/class="nm-field[ "]/g)).toHaveLength(3);
        expect(card.match(/class="nm-field nm-bright"/g)).toHaveLength(1);
        expect(card).toMatch(/<div class="nm-field nm-bright">\s*<label for="brightness"/);
        const own = (await readFile(new URL('../www/nightmare/css/experience.css', import.meta.url), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
        expect(own).toMatch(/\.nm-dialog\.is-checking \.nm-card > :not\(\.nm-bright\) \{\s*opacity: 0\.05;/);
        expect(own).not.toMatch(/:not\(\.nm-field\)/);
        const source = await readFile(new URL('../www/nightmare/js/main.js', import.meta.url), 'utf8');
        expect(source).toContain("el['settings-card'].classList.toggle('is-checking', checking)");
        for (const button of card.match(/<button[^>]*>/g)) expect(button).toContain('type="button"');
        // Every control has its name, said in words.
        expect(card).toMatch(/<label for="look-speed" class="nm-label">Look speed<\/label>/);
        const checks = [...card.matchAll(/<label class="nm-check(?: nm-seated)?"><input id="([\w-]+)" type="checkbox"( checked)?><span>([^<]+)<\/span><\/label>/g)].map((m) => [m[1], Boolean(m[2]), m[3]]);
        expect(checks).toEqual([
            ['invert-look', false, 'Invert looking up and down'],
            ['show-cues', true, 'Show sounds on screen'],
            // The score, on unless a visitor says not (2026-12-23).
            ['play-score', true, 'Play the tension music'],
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
        const card = html.slice(from, html.indexOf('<div id="share-card"', from));
        const buttons = [...card.matchAll(/<button id="([\w-]+)" class="(nm-\w+)" type="button">([^<]+)<\/button>/g)].map((m) => [m[1], m[2], m[3]]);
        expect(buttons).toEqual([
            ['again-btn', 'nm-primary', 'Try again'],
            ['end-share-btn', 'nm-quiet', 'Share'],
            ['end-level-btn', 'nm-quiet', 'Change difficulty']
        ]);
        expect(card).toMatch(/<h2 id="end-title" class="nm-title nm-result">/);
        expect(card).toContain('<p id="end-best" class="nm-best hidden"></p>');
    });

    test('THE SHARE CARD (2026-12-21) is a dialog of its own, opened by the end card\'s Share: a picture, a video, the link, and Done, with one of them filled and nothing uploaded', () => {
        const end = html.indexOf('<div id="end-card"');
        // The end card's own slice stops where this one starts.
        const from = html.indexOf('<div id="share-card"');
        expect(from).toBeGreaterThan(end);
        const card = html.slice(from, html.indexOf('<script', from));
        expect(html.slice(from, from + 220)).toMatch(/class="nm-dialog hidden" role="dialog" aria-modal="true" aria-labelledby="share-title" aria-describedby="share-progress"/);
        const buttons = [...card.matchAll(/<button id="([\w-]+)" class="(nm-\w+)" type="button">([^<]+)<\/button>/g)].map((m) => [m[1], m[2], m[3]]);
        expect(buttons).toEqual([
            ['share-picture-btn', 'nm-primary', 'Share picture'],
            ['share-video-btn', 'nm-quiet', 'Make a video'],
            ['share-link-btn', 'nm-quiet', 'Share link'],
            ['share-done-btn', 'nm-quiet', 'Done']
        ]);
        expect(card).toContain('<h2 id="share-title" class="nm-title nm-result">Share your night</h2>');
        // Where the picture and the video are put, empty until the script fills it.
        expect(card).toContain('<div id="share-stage" class="nm-share-stage"></div>');
        // What is said aloud is said INSIDE the dialog, and the countdown
        // of a video being made is not a live region: a line a second.
        expect(card).toContain('<p id="share-status" class="nm-help" role="status" aria-live="polite"></p>');
        expect(card).toMatch(/<p id="share-progress" class="nm-help">[^<]+<\/p>/);
        expect(card).toContain('Made on this device. Nothing is uploaded.');
        // No picture or video is in the page before the script makes one.
        expect(card).not.toMatch(/<img|<video|<canvas/);
    });

    test('THE PAGE\'S POLICY lets a video be played from memory and nothing else new: `blob:` for media only, and every other source the page\'s own', () => {
        const policy = html.match(/<meta http-equiv="Content-Security-Policy"\s+content="([^"]+)"/)[1];
        const rules = Object.fromEntries(policy.split(';').map((rule) => rule.trim().split(/\s+/)).map(([name, ...sources]) => [name, sources]));
        expect(rules['media-src']).toEqual(["'self'", 'blob:']);
        // `blob:` nowhere else, and nothing from anybody else's server.
        for (const [name, sources] of Object.entries(rules)) {
            if (name !== 'media-src') expect(sources).not.toContain('blob:');
            for (const source of sources) expect(["'self'", "'none'", 'data:', 'blob:']).toContain(source);
        }
        expect(rules['script-src']).toEqual(["'self'"]);
        expect(rules['connect-src']).toEqual(["'self'"]);
        expect(rules['img-src']).toEqual(["'self'", 'data:']);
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

    test('THREE NIGHTS AND THREE WAYS TO LISTEN, each a named group of real radio buttons, under the button and already chosen', () => {
        const card = html.slice(html.indexOf('<div id="welcome-card"'), html.indexOf('<div id="pause-card"'));
        const row = (name) => [...card.matchAll(new RegExp(`<label class="nm-level"><input id="${name}-(\\w+)" type="radio" name="${name}" value="(\\w+)"( checked)?><span>(\\w+)</span></label>`, 'g'))]
            .map((m) => [m[1], m[2], Boolean(m[3]), m[4]]);
        // The night, the gentlest chosen.
        expect(card).toMatch(/<div class="nm-option" role="radiogroup" aria-labelledby="level-label" aria-describedby="level-help">/);
        expect(card).toContain('<p id="level-label" class="nm-label">Difficulty</p>');
        const radios = row('level');
        expect(radios).toEqual([
            ['easy', 'easy', true, 'Easy'],
            ['medium', 'medium', false, 'Medium'],
            ['hard', 'hard', false, 'Hard']
        ]);
        // The names and the first night's note are the config's own.
        expect(radios.map((radio) => radio[3])).toEqual(Object.values(CONFIG.levels).map((level) => level.name));
        expect(card).toContain(`<p id="level-help" class="nm-help">${CONFIG.levels.easy.note}</p>`);
        // HOW TO LISTEN, which was three buttons to begin with. Speakers
        // are chosen: sound placed left and right is right for headphones
        // too, and sound placed all round is wrong for speakers.
        expect(card).toMatch(/<div class="nm-option" role="radiogroup" aria-labelledby="sound-label" aria-describedby="sound-help">/);
        expect(card).toContain('<p id="sound-label" class="nm-label">Sound</p>');
        expect(row('sound')).toEqual([
            ['speakers', 'speakers', true, 'Speakers'],
            ['headphones', 'headphones', false, 'Headphones'],
            ['none', 'none', false, 'Off']
        ]);
        // The host's suggestion is said where it can be taken.
        expect(card).toContain('<p id="sound-help" class="nm-help">We suggest headphones, a dark room, and a little courage.</p>');
        expect(card.match(/role="radiogroup"/g)).toHaveLength(2);
        // BOTH ARE UNDER THE BUTTON. Nothing has to be read to begin. (And
        // the button is there: a thing that is missing is "before"
        // everything, by the arithmetic of a search.)
        expect(card.indexOf('id="begin-btn"')).toBeGreaterThan(0);
        expect(card.indexOf('id="begin-btn"')).toBeLessThan(card.indexOf('role="radiogroup"'));
        expect(card.indexOf('id="level-easy"')).toBeLessThan(card.indexOf('id="sound-speakers"'));
        // Neither is a box that takes the card away when it is touched, as
        // the brightness check's is: that is in the settings now.
        expect(card).not.toContain('nm-field');
    });

    test('THE WELCOME IS THE PREMISE, THE WARNING AND ONE BUTTON, in that order, with everything else under the button', () => {
        // Steve, 2026-12-20: "On short screens the primary button is below
        // the fold - which is not ideal", and "we need to assume that any
        // user that shows up to play has a very short attention span and
        // we need to make things as easy as possible."
        const card = html.slice(html.indexOf('<div id="welcome-card"'), html.indexOf('<div id="pause-card"'));
        expect(card).toContain('<p id="welcome-premise" class="nm-premise">Something in the trees would like to come closer, and it cannot move while there is light on it. You have a flashlight and a fire. Stay until morning.</p>');
        const buttons = [...card.matchAll(/<button id="([\w-]+)" class="([^"]+)"[^>]*>([^<]+)<\/button>/g)].map((m) => [m[1], m[2], m[3]]);
        expect(buttons).toEqual([
            ['begin-btn', 'nm-primary nm-begin', 'Begin'],
            ['welcome-help-btn', 'nm-plain', 'How to play'],
            ['welcome-settings-btn', 'nm-plain', 'Settings']
        ]);
        // IT SAYS THERE WILL BE SOUND AND LIGHTNING BEFORE THERE IS ANY
        // (PRD 8.2 and 12): a visitor who should not see flashes, or who
        // is somewhere quiet, has to know before the button and not after.
        // AND THAT THE SOUNDS ARE LOUD AND THE LIGHT FLICKERS (2026-12-20):
        // a flashlight that fails and a thing in the visitor's face are in
        // every night now.
        expect(card).toContain('<p class="nm-note">This one is meant to frighten. Expect darkness, sudden loud sounds, flickering light, and lightning.</p>');
        expect(card.indexOf('class="nm-note"')).toBeLessThan(card.indexOf('id="begin-btn"'));
        expect(card).not.toContain('still on the way');

        // WHAT STANDS BETWEEN A VISITOR AND THE BUTTON: an eyebrow, the
        // title, the premise and the warning. Under sixty words, nothing
        // to press, nothing to choose and nothing to open. (It was those,
        // a folded list, a slider in a box and three nights in a box.)
        const before = card.slice(0, card.indexOf('<button id="begin-btn"'));
        expect(before).not.toMatch(/<(input|button|a|select|details|summary|label)\b/);
        const words = before.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean);
        expect(words.length).toBeGreaterThan(30);
        expect(words.length).toBeLessThan(60);
        // Nobody is welcomed back until the script knows they have been
        // here, and when they are it is one line.
        expect(before).toContain('<p id="welcome-best" class="nm-best hidden"></p>');
        // The brightness is not here at all.
        expect(card).not.toMatch(/brightness/i);

        // UNDER EVERYTHING, THREE QUIET WAYS OUT ON ONE LINE: how to play,
        // the settings, and home. The pause card ends the same way.
        const pause = html.slice(html.indexOf('<div id="pause-card"'), html.indexOf('<div id="settings-card"'));
        for (const [name, from] of [['welcome', card], ['pause', pause]]) {
            expect(from).toMatch(new RegExp(`<div class="nm-more">\\s*<button id="${name}-help-btn" class="nm-plain" type="button">How to play</button>\\s*<button id="${name}-settings-btn" class="nm-plain" type="button">Settings</button>\\s*<a id="${name}-home-link" class="nm-link" href="/">Back to SceneXP</a>\\s*</div>`));
            expect(from.indexOf('class="nm-more"')).toBeGreaterThan(from.lastIndexOf('class="nm-actions'));
        }
        expect([...pause.matchAll(/<button id="([\w-]+)" class="([^"]+)"[^>]*>([^<]+)<\/button>/g)].map((m) => [m[1], m[2], m[3]])).toEqual([
            ['resume-btn', 'nm-primary', 'Resume'],
            ['restart-btn', 'nm-quiet', 'Start over'],
            ['pause-help-btn', 'nm-plain', 'How to play'],
            ['pause-settings-btn', 'nm-plain', 'Settings']
        ]);
        // NOTHING A VISITOR OR A CRAWLER READS SAYS THE SCENE IS UNFINISHED
        // (Steve, 2026-12-20: "an unfinished scene will never get released
        // to the public"). The card said "You have found this one early,
        // and it is still being built", and the description, the
        // structured data and the no-JavaScript words said the same. (The
        // page's own comments may: they are for whoever builds it.)
        // (Words on a page break across lines, so the lines are joined first.)
        const read = html.replace(/<!--[\s\S]*?-->/g, '').replace(/\s+/g, ' ');
        expect(read).not.toMatch(/being built|found this one early|when it is done|in the meantime|early look/i);
        // The comments are where it is still said, so the search can find it.
        expect(html).toMatch(/STILL BEING BUILT/);
    });

    test('HOW TO PLAY THE WALK: a dialog with a name, one way out, each of the three by the one thing it moves for, and every control', () => {
        const from = html.indexOf('<div id="walk-help-card"');
        const card = html.slice(from, html.indexOf('<!--', from));
        expect(card).toMatch(/^<div id="walk-help-card" class="nm-dialog hidden" role="dialog" aria-modal="true" aria-labelledby="walk-help-title" aria-describedby="walk-help-words">/);
        expect(card.match(/class="nm-primary[ "]/g)).toHaveLength(1);
        for (const rule of [/The woman with wet hair<\/strong> moves only in the dark/, /The one who smiles<\/strong> moves only in the light/, /The man with no eyes<\/strong> moves only when you do. Stand still and it stops/]) expect(card).toMatch(rule);
        for (const list of ['nm-for-keys', 'nm-for-touch']) {
            const keys = card.slice(card.indexOf(list), card.indexOf('</dl>', card.indexOf(list)));
            expect([...keys.matchAll(/<dt>([^<]+)</g)].map((m) => m[1])).toEqual(['Walk', 'Look', 'Light a lantern', 'Look behind', 'Zoom', 'Sound', 'Pause']);
        }
        // What the settings hold that is only the seated game's is marked so.
        for (const id of ['teach-again', 'forget-btn']) expect(html.slice(html.lastIndexOf('nm-seated', html.indexOf(`id="${id}"`)), html.indexOf(`id="${id}"`)).length).toBeLessThan(120);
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
        // (ONE BUTTON, TWO JOBS, and its name says both.)
        expect(html).toMatch(/<button id="act-btn"[^>]*aria-label="Hold to burn what your light is on, or to put a log on the fire">/);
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
