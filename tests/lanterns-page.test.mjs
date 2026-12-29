// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * THE PAGE ROUND THE WALK (www/lanterns): what main.js does that is not the
 * walk itself, and what the markup carries.
 *
 * main.js boots under the DOM and THREE stubs. First that it opens, and what a
 * browser that cannot run it is told. Then the settings, each through the page:
 * it does what it says, at once, and is there on the next visit. Then the
 * readout and the sound board, which only a local address may ask for. And the
 * page itself, the half nobody looks at in a browser.
 *
 * The walk on this page, from the first press to the last, is
 * tests/lanterns-init. That it is listed everywhere a released scene is, is
 * tests/directory, and this suite holds what the page says of itself.
 */
import { jest } from '@jest/globals';
import { readFile } from 'node:fs/promises';
import { installThree } from './helpers/three-stub.mjs';
import { installDom, flushAsync, fire } from './helpers/dom-stub.mjs';
import { installFakeAudio } from './helpers/fake-audio.mjs';
import { rememberWhatIsMade } from './helpers/lanterns-remember.mjs';

const at = (path) => new URL(`../www/lanterns/${path}`, import.meta.url);
const BASE = 'https://www.scenexp.com/lanterns/';
const BEGIN = 'Turn on your flashlight';

await rememberWhatIsMade(jest);
const { LANTERNS_CONFIG: CONFIG } = await import('../www/lanterns/js/config.js');

describe('main.js, booted without a browser', () => {
    let dom;
    let main;

    beforeEach(() => {
        jest.useFakeTimers({ doNotFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'queueMicrotask', 'nextTick', 'setImmediate'] });
    });
    const leave = () => {
        if (main && main.__test__) main.__test__.dispose();
        main = null;
        if (dom) dom.uninstall();
        dom = null;
    };
    afterEach(() => {
        leave();
        jest.clearAllTimers();
        jest.useRealTimers();
    });

    /** Open the page. `hostname` and `search` are its address, and `kept` is
     *  what this browser has written down from a visit before. */
    async function boot({ hostname = 'www.scenexp.com', search = '', touch = false, webgl = true, still = false, kept: before = null } = {}) {
        leave();
        installThree();
        dom = installDom();
        if (before !== null) globalThis.localStorage.setItem(CONFIG.storage.settings, before);
        // A recording AudioContext, so a test can say none was ever made.
        dom.audio = installFakeAudio(dom.windowStub);
        Object.assign(dom.windowStub.location, { hostname, search });
        dom.windowStub.matchMedia = (media) => ({
            media, matches: (touch && /coarse/.test(media)) || (still && /reduced-motion/.test(media))
        });
        if (!webgl) delete dom.windowStub.WebGL2RenderingContext;
        jest.resetModules();
        main = await import('../www/lanterns/js/main.js');
        await flushAsync(40);
        // (The walk's figures are made as the page starts: a real moment.)
        for (let i = 0; webgl && i < 800 && main.getState().phase === 'loading'; i++) await new Promise((go) => { setImmediate(go); });
    }
    /** And on a local address, which may ask for things. */
    const local = (search, more = {}) => boot({ hostname: 'localhost', search, ...more });

    const S = () => main.getState();
    const key = (type, code, extra = {}) => fire(dom.documentStub, type, { code, target: dom.documentStub.body, ...extra });
    const tick = (frames = 1, delta = 1 / 60) => { for (let i = 0; i < frames; i++) main.frame(delta); };
    /** Let `seconds` go by, in tenths: time, without sixty frames to each. */
    const wait = (seconds) => tick(Math.round(seconds * 10), 0.1);
    const byId = (id) => dom.documentStub.body.children.find((node) => node.id === id) || null;
    const buttonsIn = (node) => (node.children || []).flatMap((child) => [...(child.tagName === 'BUTTON' ? [child] : []), ...buttonsIn(child)]);
    /** Press what says `words`, or is named so, on the walk's card or the board. */
    const press = (words, node = byId('walk-card') || byId('qa-board')) => {
        const found = buttonsIn(node).filter((b) => (b.getAttribute('aria-label') || b.textContent) === words);
        expect([words, found.length]).toEqual([words, 1]);
        found[0].click();
    };
    const shown = (id) => !dom.el(id).classList.contains('hidden');
    /** What this browser has kept, read back as it was written. */
    const kept = () => JSON.parse(globalThis.localStorage.getItem(CONFIG.storage.settings));
    const slide = (id, value, type = 'input') => { dom.el(id).value = String(value); fire(dom.el(id), type); };
    const choose = (id, on) => { dom.el(id).checked = on; fire(dom.el(id), 'change'); };

    // ---- It opens ------------------------------------------------------------------

    test('it loads, puts the loading screen away, and the woods are all there, with nobody in them and nothing heard', async () => {
        await boot();
        expect(S()).toMatchObject({
            phase: 'looking', card: null, mobile: false, still: false, shadows: true, cover: true, checking: false, stats: null, board: null
        });
        expect(S().trunks).toBeGreaterThan(200);
        expect(S().treeTriangles).toBeGreaterThan(10000);
        expect(S().walk).toMatchObject({ phase: 'card', figures: { her: 'away', smile: 'away', blind: 'away' } });
        expect(dom.el('load-status').textContent).toBe('Ready');
        expect(dom.el('loading-screen').classList.contains('hidden')).toBe(true);
        for (const id of ['settings-card', 'walk-help-card', 'walk-share-card', 'night-hud']) expect([id, shown(id)]).toEqual([id, false]);
        expect(dom.el('veil').classList.contains('is-down')).toBe(false);
        expect(dom.audio.contexts).toHaveLength(0);
        // Time goes by, and through the loop the renderer was handed.
        expect(dom.loops).toHaveLength(1);
        const { seconds } = S();
        tick(30);
        expect(S().seconds).toBeCloseTo(seconds + 0.5, 9);
        expect(() => dom.loops[0]()).not.toThrow();
        // And a window that changes shape is only a window.
        dom.windowStub.innerWidth = 390;
        dom.windowStub.innerHeight = 844;
        expect(() => fire(dom.windowStub, 'resize')).not.toThrow();
    });

    test('behind the card the view does not turn, and no key does anything', async () => {
        await boot();
        const { view, walk } = S();
        for (const code of ['ArrowRight', 'KeyW', 'KeyB', 'Equal', 'KeyM', 'Escape']) key('keydown', code);
        tick(20);
        expect(S().view).toEqual(view);
        expect(S().walk).toMatchObject({ phase: 'card', me: walk.me });
        expect(shown('look-hint')).toBe(false);
        expect(dom.audio.contexts).toHaveLength(0);
    });

    test('A VISITOR WHO ASKS FOR LESS MOTION has no glide and still woods, and anybody else has both', async () => {
        const Z = CONFIG.lens.zoom;
        for (const still of [true, false]) {
            await local('?seed=2&opening=off&trip=first', { still });
            expect(S().still).toBe(still);
            const { setZoom } = main.__test__.stage();
            const told = [];
            main.__test__.stage().setZoom = (zoom) => { told.push(zoom); setZoom(zoom); };
            press('Begin without sound');
            key('keydown', 'Equal');
            tick();
            expect(S().view.zoom).toBe(Z.stops[1]);
            // The stage is told what the view has come to, every frame.
            expect(told[told.length - 1]).toBe(S().view.zoomNow);
            expect([still, S().view.zoomNow === Z.stops[1]]).toEqual([still, still]);
            wait(1);
            expect(S().view.zoomNow).toBe(Z.stops[1]);
        }
    });

    // From 2026-12-24 to 12-27 the visitor's zoom was put in twice, and the
    // most there is, 2.5, was drawn as 6.25.
    test('TWICE IS TWICE: at every stop, and all the way there, the picture is as many times as large as was asked for, and no more', async () => {
        const Z = CONFIG.lens.zoom;
        await local('?seed=2&opening=off&trip=first');
        press('Begin without sound');
        tick();
        // (What the lens makes of it is tests/lanterns-stage.)
        const stage = main.__test__.stage();
        const { setZoom } = stage;
        let times = 1;
        stage.setZoom = (zoom) => { times = zoom; setZoom(zoom); };
        for (const stop of Z.stops.slice(1)) {
            key('keydown', 'Equal');
            for (let i = 0; i < 60; i++) {
                tick();
                expect(times).toBe(S().view.zoomNow);
            }
            expect([S().view.zoom, times]).toEqual([stop, stop]);
        }
        expect(times).toBe(Z.max);
        for (let i = 1; i < Z.stops.length; i++) key('keydown', 'Minus');
        wait(2);
        expect(times).toBe(1);
    });

    test('A PAUSE KEEPS THE ZOOM, and gives the wheel back to the card', async () => {
        await local('?seed=2&opening=off&trip=first');
        const wheel = () => fire(dom.documentStub, 'wheel', { deltaY: -100, deltaMode: 0, cancelable: true }).defaultPrevented;
        press('Begin without sound');
        tick();
        expect(wheel()).toBe(true);
        const { zoom } = S().view;
        expect(zoom).toBeGreaterThan(1);
        key('keydown', 'Escape');
        expect(S().walk.phase).toBe('paused');
        expect(wheel()).toBe(false);
        expect(key('keydown', 'Equal').defaultPrevented).toBe(false);
        press('Resume');
        tick();
        expect(S().view.zoom).toBe(zoom);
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

    // ---- The settings ----------------------------------------------------------------

    test('THE SETTINGS OPEN AS THEY STAND, each does what it says at once, and each is kept for the next visit', async () => {
        await boot();
        press('Settings');
        expect(S().card).toBe('settings');
        for (const [id, K] of [['look-speed', CONFIG.settings.speed], ['volume', CONFIG.settings.volume]]) {
            const { min, max, step, value } = dom.el(id);
            expect([id, min, max, step, value]).toEqual([id, String(K.min), String(K.max), String(K.step), String(K.start)]);
        }
        expect(['invert-look', 'show-cues', 'play-score'].map((id) => dom.el(id).checked)).toEqual([false, true, true]);
        expect(kept()).toBe(null);

        // Moved, it is so. Let go, it is kept.
        slide('look-speed', 1.8);
        expect(S().settings.speed).toBe(1.8);
        expect(kept()).toBe(null);
        slide('look-speed', 1.8, 'change');
        expect(kept().speed).toBe(1.8);
        choose('invert-look', true);
        choose('show-cues', false);
        choose('play-score', false);
        const wanted = { speed: 1.8, invert: true, cues: false, score: false, brightness: CONFIG.night.brightness.start, volume: 1 };
        expect(S().settings).toEqual(wanted);
        expect(kept()).toEqual(wanted);

        // And on the next visit they stand there.
        await boot({ kept: JSON.stringify(wanted) });
        expect(S().settings).toEqual(wanted);
        press('Settings');
        expect(dom.el('look-speed').value).toBe('1.8');
        expect(['invert-look', 'show-cues', 'play-score'].map((id) => dom.el(id).checked)).toEqual([true, false, false]);
    });

    test('THE LOOK IS AS FAST AS THEY SET IT, and upside down if they asked for that', async () => {
        const turned = async (settings) => {
            await local('?seed=2&opening=off&trip=first', { kept: JSON.stringify(settings) });
            press('Begin without sound');
            tick();
            const { view } = S();
            key('keydown', 'ArrowRight');
            key('keydown', 'ArrowUp');
            tick(18);
            return { across: S().view.yaw - view.yaw, up: S().view.pitch - view.pitch };
        };
        const plain = await turned({});
        const mine = await turned({ speed: 1.8, invert: true });
        expect(plain.across).toBeGreaterThan(0);
        expect(plain.up).toBeGreaterThan(0);
        expect(mine.across / plain.across).toBeCloseTo(1.8, 6);
        expect(mine.up / plain.up).toBeCloseTo(-1.8, 6);
    });

    test('THE VOLUME is a share, is said as one, is kept, and is heard at once', async () => {
        await boot();
        press('Settings');
        expect(dom.el('volume-value').textContent).toBe('100%');
        slide('volume', 0.55);
        expect(dom.el('volume-value').textContent).toBe('55%');
        expect(dom.el('volume').getAttribute('aria-valuetext')).toBe('55%');
        expect(S().sound.volume).toBe(0.55);
        slide('volume', 0.55, 'change');
        expect(kept().volume).toBe(0.55);
        // Nothing at all is a volume, and is kept as one.
        slide('volume', 0);
        slide('volume', 0, 'change');
        expect(kept().volume).toBe(0);
        // On the next visit it is there before anything is touched.
        await boot({ kept: JSON.stringify({ volume: 0.3 }) });
        expect(S().sound.volume).toBe(0.3);
        press('Settings');
        expect(dom.el('volume').value).toBe('0.3');
        expect(dom.el('volume-value').textContent).toBe('30%');
    });

    test('THE TENSION MUSIC IS THEIRS TO TURN OFF, and the storm goes on without it', async () => {
        for (const score of [true, false]) {
            await local('?seed=2&opening=off&trip=first', { kept: JSON.stringify({ score }) });
            press(BEGIN);
            tick(60, 1 / 30);
            const { sound } = S();
            expect([score, sound.score.drone > 0, sound.bed.rain > 0]).toEqual([score, score, true]);
        }
    });

    test('WITH SOUNDS SHOWN TURNED OFF nothing is drawn for one, and a screen reader is still told', async () => {
        for (const cues of [true, false]) {
            await local('?seed=2&opening=off&trip=first', { kept: JSON.stringify({ cues }) });
            press('Begin without sound');
            key('keydown', 'KeyW');
            const drawn = new Set();
            const said = new Set();
            for (let i = 0; i < 1500 && S().walk.phase === 'playing'; i++) {
                tick(1, 1 / 20);
                drawn.add(dom.el('caption').textContent);
                said.add(dom.el('status-line').textContent);
            }
            drawn.delete('');
            expect([cues, drawn.size > 0]).toEqual([cues, cues]);
            expect([cues, [...said].some((words) => /, (ahead|behind|to your|close)/.test(words))]).toEqual([cues, true]);
        }
    });

    test('WHATEVER WAS TYPED INTO STORAGE BY HAND IS NOT BELIEVED', async () => {
        const asMade = { speed: 1, invert: false, cues: true, score: true, brightness: CONFIG.night.brightness.start, volume: 1 };
        for (const junk of ['{"speed":900,"brightness":"dark","cues":"no"', 'null', '[]', '{"brightness":"dark","cues":"no","taught":true}']) {
            await boot({ kept: junk });
            expect([junk, S().settings]).toEqual([junk, asMade]);
        }
        await boot({ kept: '{"speed":900,"volume":-4}' });
        expect(S().settings).toMatchObject({ speed: CONFIG.settings.speed.max, volume: 0 });
    });

    // ---- The brightness ----------------------------------------------------------------

    describe('the brightness is judged by the view behind the card', () => {
        const B = CONFIG.night.brightness;
        const checking = () => {
            const out = dom.el('settings-card').classList.contains('is-checking');
            expect(S().checking).toBe(out);
            return out;
        };
        /** Every brightness the stage is told, from now on. */
        const lit = () => {
            const stage = main.__test__.stage();
            const told = [];
            const tell = stage.setBrightness;
            stage.setBrightness = (value) => { told.push(value); tell(value); };
            return told;
        };

        test('it starts as the woods were made, within its range, and what is set is seen at once and kept once it is let go', async () => {
            await boot();
            const { value, min, max, step } = dom.el('brightness');
            expect([value, min, max, step]).toEqual([B.start, B.least, B.most, B.step].map(String));
            const told = lit();
            press('Settings');
            slide('brightness', 1.6);
            expect(told[told.length - 1]).toBe(1.6);
            expect(kept()).toBe(null);
            slide('brightness', 1.6, 'change');
            expect(kept().brightness).toBe(1.6);
            // The next visit opens with it. (And one that is moved and never
            // let go is not what the card says when it is opened again.)
            await boot({ kept: JSON.stringify({ brightness: 1.35 }) });
            dom.el('brightness').value = '2';
            press('Settings');
            expect(dom.el('brightness').value).toBe('1.35');
        });

        test('the card gets out of the way as it moves, and comes back a moment after', async () => {
            await boot();
            press('Settings');
            expect(checking()).toBe(false);
            slide('brightness', 1.6);
            expect(checking()).toBe(true);
            jest.advanceTimersByTime(1100);
            expect(checking()).toBe(true);
            jest.advanceTimersByTime(200);
            expect(checking()).toBe(false);
            expect(S().card).toBe('settings');
        });

        test('HELD, IT STAYS FOR AS LONG AS THE THUMB DOES, and leaving the slider ends it at once', async () => {
            await boot();
            press('Settings');
            const slider = dom.el('brightness');
            fire(slider, 'pointerdown');
            jest.advanceTimersByTime(10000);
            expect(checking()).toBe(true);
            // Dragged, and then held still to look.
            slide('brightness', 1.4);
            jest.advanceTimersByTime(10000);
            expect(checking()).toBe(true);
            fire(slider, 'pointerup');
            jest.advanceTimersByTime(1300);
            expect(checking()).toBe(false);
            slide('brightness', 1.2);
            expect(checking()).toBe(true);
            fire(slider, 'blur');
            expect(checking()).toBe(false);
        });

        test('Done or Escape in the middle of it is the end of it, and with the card shut the slider shows nothing', async () => {
            await boot();
            for (const out of [() => dom.el('settings-done-btn').click(), () => key('keydown', 'Escape')]) {
                press('Settings');
                slide('brightness', 2);
                expect(checking()).toBe(true);
                out();
                expect(checking()).toBe(false);
                expect(S().card).toBe(null);
                // The timer that would have ended it has nothing left to do.
                jest.advanceTimersByTime(2000);
                expect(checking()).toBe(false);
                slide('brightness', 1.5);
                fire(dom.el('brightness'), 'pointerdown');
                expect(checking()).toBe(false);
                fire(dom.el('brightness'), 'pointerup');
            }
        });

        test('from the pause, the walk that was stopped is the one it is judged by, and nothing of it moves', async () => {
            await local('?seed=2&opening=off&trip=first');
            press('Begin without sound');
            tick(60, 1 / 30);
            key('keydown', 'Escape');
            const { view, walk } = S();
            press('Settings');
            slide('brightness', 1.9);
            tick(60, 1 / 30);
            expect(S().view).toEqual(view);
            expect(S().walk).toMatchObject({ phase: 'paused', time: walk.time, me: walk.me });
            dom.el('settings-done-btn').click();
            press('Resume');
            tick(3, 1 / 30);
            expect(S().walk.time).toBeGreaterThan(walk.time);
        });

        test('a local address may name one, and a visitor\'s may not', async () => {
            const min = B.least;
            await local(`?brightness=${min}`);
            press('Settings');
            expect(dom.el('brightness').value).toBe(String(min));
            expect(S().settings.brightness).toBe(B.start);
            await boot({ search: `?brightness=${min}` });
            press('Settings');
            expect(dom.el('brightness').value).toBe(String(B.start));
        });
    });

    // ---- What only a local address may ask for -----------------------------------------

    test('THE READOUT says what a phone\'s reading needs, and one switch takes the shadows from the light and the cover from the trunks', async () => {
        await local('?stats');
        expect(S()).toMatchObject({ stats: [], shadows: true, cover: true });
        // (Under the first card nothing is drawn, and that is no reading.)
        tick(40);
        expect(S().stats).toEqual([]);
        press(BEGIN);
        tick(40);
        const { stats } = S();
        expect(stats).toHaveLength(5);
        expect(stats[0]).toMatch(/^60\.0 fps · worst 16\.7 ms$/);
        expect(stats[1]).toMatch(/^ratio \d\.\d\d of \d\.\d\d · \d+ x \d+ px$/);
        expect(stats[2]).toMatch(/^\d+ draws · \d+k tris$/);
        expect(stats[3]).toMatch(/^shadows on · desktop · page \d+\.\d ms$/);
        // THE LAST LINE IS THE WHOLE VISIT, and a frame long enough to be seen is counted in it.
        expect(stats[4]).toMatch(/^ALL 60\.0 fps · 0 slow · worst 17 ms · least 100% · loaded \d+\.\d s$/);
        expect(byId('qa-stats').textContent).toBe(stats.join('\n'));
        // On a phone on the house network, with the shadows off.
        await boot({ hostname: '192.168.1.20', search: '?stats&shadows=off', touch: true });
        press(BEGIN);
        tick(40);
        expect(S().stats[3]).toMatch(/^shadows off · phone · page /);
        tick(1, 0.09);
        tick(40);
        expect(S().stats[4]).toMatch(/ · 1 slow · worst 90 ms · /);
        expect(S()).toMatchObject({ mobile: true, shadows: false, cover: false });
        expect(dom.documentStub.body.classList.contains('is-touch')).toBe(true);
        // Nothing else in the config moves with it.
        const off = main.coverFor(CONFIG, false);
        expect({ ...off, torch: null }).toEqual({ ...CONFIG, torch: null });
        expect({ ...off.torch, cover: true }).toEqual(CONFIG.torch);
        expect(main.coverFor(CONFIG, true).torch.cover).toBe(true);
    });

    describe('THE SOUND BOARD (`?board`)', () => {
        test('it is there in place of the walk, with the view free behind it, and opening it chooses nothing', async () => {
            await local('?board');
            expect(byId('qa-board').getAttribute('aria-label')).toBe('Sound board');
            expect(byId('walk-card')).toBe(null);
            expect(S()).toMatchObject({ phase: 'looking', walk: null, board: { off: false, fuel: 1, wind: 0, rain: 0, pending: 0 } });
            const { yaw } = S().view;
            key('keydown', 'ArrowRight');
            tick(20);
            expect(S().view.yaw).toBeGreaterThan(yaw);
            expect(dom.audio.contexts).toHaveLength(0);
        });

        test('choosing how to listen is what starts the sound, and a voice is heard a frame later, where the board says it is', async () => {
            await local('?board');
            press('stepHer, 9 m');
            press('A step from each of eight sides');
            tick(2);
            // Pressed before a way to listen was chosen: nothing, and nothing
            // kept to sound all at once when one is.
            expect(dom.audio.contexts).toHaveLength(0);
            expect(S().board.pending).toBe(0);
            press('Headphones');
            expect(dom.audio.contexts).toHaveLength(1);
            expect(S().sound).toMatchObject({ mode: 'headphones', on: true, built: true, fire: 'placed', played: 0 });
            press('stepHer, 9 m');
            expect(S().board.pending).toBe(1);
            tick();
            expect(S().board.pending).toBe(0);
            expect(S().sound).toMatchObject({ played: 1, placed: 1 });
            // Straight behind, which is the side it opens on.
            const placed = dom.audio.nodes.filter((node) => node.kind === 'panner3d').pop();
            expect(placed.positionX.value).toBeCloseTo(0, 9);
            expect(placed.positionZ.value).toBeCloseTo(9, 9);
            // The listener turns with the view.
            const { listener } = dom.audio.contexts[0];
            key('keydown', 'ArrowRight');
            tick(30);
            expect(S().view.yaw).toBeGreaterThan(0.2);
            expect(listener.forwardX.value).toBeCloseTo(Math.sin(S().view.yaw), 2);
            expect(listener.forwardZ.value).toBeCloseTo(-Math.cos(S().view.yaw), 2);
        });

        test('a piece is played out over its seconds, each sound as it comes due, and stops with the sound', async () => {
            await local('?board&listen=speakers');
            // The address chose the way to listen. The first press starts it.
            expect(dom.audio.contexts).toHaveLength(0);
            expect(S().sound.mode).toBe('speakers');
            press('Bed off');
            expect(dom.audio.contexts).toHaveLength(1);
            tick();
            const { played } = S().sound;
            press('A step from each of eight sides');
            expect(S().board.pending).toBe(16);
            tick();
            expect(S().sound.played).toBe(played + 1);
            wait(14);
            // With the bed off the fire's own cracks are off too.
            expect(S().board.pending).toBe(0);
            expect(S().sound.played).toBe(played + 16);
            press('Steps coming, from behind');
            tick();
            expect(S().board.pending).toBeGreaterThan(5);
            press('Off');
            tick();
            expect(S().board.pending).toBe(0);
            press('Speakers');
            const back = S().sound.played;
            wait(4);
            expect(S().sound.played).toBe(back);
        });

        test('THE FIRE THAT IS HEARD IS THE FIRE THAT IS DRAWN, and it cracks while it burns', async () => {
            await local('?board&listen=headphones');
            press('Fire low');
            tick();
            expect(S().board.fuel).toBe(0.2);
            expect(S().sound.bed.fire).toBeGreaterThan(0);
            expect(S().sound.bed.fire).toBeLessThan(CONFIG.sound.bed.fire.full);
            const start = S().sound.played;
            wait(30);
            expect(S().sound.played).toBeGreaterThan(start + 2);
            // Out, it is silent and cracks no more: not even the crack that
            // was already on its way.
            press('Fire out');
            tick();
            expect(S().sound.bed.fire).toBe(0);
            const out = S().sound.played;
            wait(20);
            expect(S().sound.played).toBe(out);
            press('Fire full');
            wait(20);
            expect(S().sound.played).toBeGreaterThan(out + 4);
        });

        test('the storm, and the score by hand', async () => {
            await local('?board&listen=speakers');
            press('Rain on');
            press('Wind up');
            tick(60);
            expect(S().sound.bed.rain).toBeGreaterThan(0);
            expect(S().sound.bed.wind).toBeGreaterThan(CONFIG.sound.bed.wind.calm);
            expect(S().sound.score).toMatchObject({ whine: 0, drone: 0 });
            press('close');
            tick();
            const { whine } = S().sound.score;
            expect(whine).toBeGreaterThan(0);
            press('on you');
            tick();
            expect(S().sound.score.whine).toBeGreaterThan(whine);
            press('off');
            tick();
            expect(S().sound.score.whine).toBe(0);
        });

        test('leaving closes the sound', async () => {
            await local('?board');
            press('Headphones');
            main.__test__.dispose();
            await flushAsync(4);
            expect(dom.audio.closed).toBe(1);
            expect(S()).toMatchObject({ sound: null, board: null });
        });

        test('A VISITOR IS NEVER SENT IT: the page and the scene name it nowhere but the one import, behind the address\'s asking', async () => {
            expect(await readFile(at('index.html'), 'utf8')).not.toMatch(/board/);
            const source = await readFile(at('js/main.js'), 'utf8');
            const named = source.split('\n').filter((line) => /board\.(min\.)?js/.test(line) && !/^\s*(\/\/|\*|\/\*)/.test(line));
            expect(named).toHaveLength(1);
            expect(source).toMatch(/if \(qa\.board\) \{\s*\/\/[^\n]*\n\s*const \{ installSoundBoard \} = await import\('\.\/board\.min\.js'\);/);
        });
    });
});

// ---- The page ----------------------------------------------------------------------

describe('the page', () => {
    let html;
    let css;
    beforeAll(async () => {
        html = await readFile(at('index.html'), 'utf8');
        css = (await readFile(at('css/experience.css'), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
    });
    /** One of the page's cards, from its own tag to the comment after it. */
    const cardOf = (id) => {
        const from = html.indexOf(`<div id="${id}"`);
        expect(from).toBeGreaterThan(0);
        return html.slice(from, Math.min(...['<!--', '<script'].map((end) => html.indexOf(end, from)).filter((i) => i > 0)));
    };

    test('it is released: open to search, a game with a date, and nothing left over from the building of it', () => {
        expect(html).not.toMatch(/name="robots"|noindex|STILL BEING BUILT|STILL TO COME/);
        const game = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
            .map((m) => JSON.parse(m[1])).find((item) => item.url === BASE);
        expect(game).toMatchObject({ '@type': 'VideoGame', name: 'Five Lanterns', image: `${BASE}assets/og-lanterns.jpg?v=1` });
        expect(game.datePublished).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        // NOTHING A VISITOR OR A CRAWLER READS SAYS THE SCENE IS UNFINISHED
        // (Steve, 2026-12-20: "an unfinished scene will never get released
        // to the public"). (Words on a page break across lines, so the lines
        // are joined first.)
        const read = html.replace(/<!--[\s\S]*?-->/g, '').replace(/\s+/g, ' ');
        expect(read).not.toMatch(/being built|found this one early|when it is done|in the meantime|early look/i);
    });

    test('its addresses are its own, and the same one everywhere', () => {
        expect(html).toContain(`<link rel="canonical" href="${BASE}">`);
        expect(html).toContain(`<meta property="og:url" content="${BASE}">`);
        expect(html).toContain(`"url": "${BASE}"`);
        expect(html).toContain(`${BASE}assets/og-lanterns.jpg?v=1`);
    });

    test('ITS POLICY lets nothing in from anywhere else, and a video be played from memory: `blob:` for media only', () => {
        const policy = html.match(/<meta http-equiv="Content-Security-Policy"\s+content="([^"]+)"/)[1];
        const rules = Object.fromEntries(policy.split(';').map((rule) => rule.trim().split(/\s+/)).map(([name, ...sources]) => [name, sources]));
        for (const [name, sources] of Object.entries(rules)) {
            if (name !== 'media-src') expect(sources).not.toContain('blob:');
            for (const source of sources) expect(["'self'", "'none'", 'data:', 'blob:']).toContain(source);
        }
        expect(rules['default-src']).toEqual(["'self'"]);
        expect(rules['script-src']).toEqual(["'self'"]);
        expect(rules['connect-src']).toEqual(["'self'"]);
        expect(rules['img-src']).toEqual(["'self'", 'data:']);
        expect(rules['media-src']).toEqual(["'self'", 'blob:']);
        expect(html).not.toMatch(/\sstyle="/);
    });

    test('three.js loads ahead of the scene, and both as modules', () => {
        const library = html.indexOf('<script type="module" src="../lib/three/r186/three.min.js"></script>');
        const scene = html.indexOf('<script type="module" src="js/main.min.js"></script>');
        expect(library).toBeGreaterThan(0);
        expect(scene).toBeGreaterThan(library);
    });

    test('the build\'s list of modules is the walk\'s, and only the walk\'s', () => {
        const block = html.slice(html.indexOf('BEGIN generated modulepreload'), html.indexOf('END generated modulepreload'));
        for (const name of ['main', 'config', 'walkplay', 'walk', 'walkground', 'walkshare', 'woods', 'light', 'stage', 'woodsview', 'fireview', 'audio', 'sound', 'look', 'hud', 'store', 'qa']) {
            expect(block).toContain(`js/${name}.min.js`);
        }
        // The sound board is fetched only when a local address asks for it.
        // Nothing of another scene's, and none of the shared tree part's forty
        // kilobytes: the bare trees are this scene's own.
        expect(block).not.toMatch(/board|titan|fractaltree|treespecies/);
    });

    test('the stylesheet is asked for by the same version twice, so a preload is never wasted', () => {
        const versions = [...html.matchAll(/css\/experience\.min\.css\?v=(\d+)/g)].map((m) => m[1]);
        expect(versions).toHaveLength(2);
        expect(versions[0]).toBe(versions[1]);
    });

    test('the canvas is the one the shared stylesheet sizes, it says what it shows, and the black is over it and under every card', () => {
        expect(html).toMatch(/<canvas id="game-canvas" role="img" aria-label="[^"]{20,}"><\/canvas>/);
        expect(html).toContain('<div id="veil" class="nm-veil" aria-hidden="true"></div>');
        const order = ['game-canvas', 'veil', 'night-hud', 'settings-card', 'walk-help-card', 'walk-share-card'].map((id) => html.indexOf(`id="${id}"`));
        expect(Math.min(...order)).toBeGreaterThan(0);
        expect(order).toEqual([...order].sort((a, b) => a - b));
    });

    test('EACH CARD IS A REAL DIALOG with a name, one filled button, and one way out, which is the last thing on it', () => {
        for (const [id, title, words] of [['settings-card', 'settings-title', null], ['walk-help-card', 'walk-help-title', 'walk-help-words'], ['walk-share-card', 'walk-share-title', 'walk-share-status']]) {
            const card = cardOf(id);
            const described = words ? ` aria-describedby="${words}"` : '';
            expect(card.startsWith(`<div id="${id}" class="nm-dialog hidden" role="dialog" aria-modal="true" aria-labelledby="${title}"${described}>`)).toBe(true);
            expect(card).toMatch(new RegExp(`<h2 id="${title}" class="nm-title[^"]*">[^<]{4,}</h2>`));
            if (words) expect(card).toContain(`id="${words}"`);
            expect(card.match(/class="nm-primary[ "]/g)).toHaveLength(1);
            for (const button of card.match(/<button[^>]*>/g)) expect(button).toContain('type="button"');
            const last = [...card.matchAll(/<button id="([\w-]+)"[^>]*>([^<]+)</g)].pop();
            expect([last[1], last[2]]).toEqual([id.replace('-card', '-done-btn'), 'Done']);
        }
        // Done stays in view on the two that are long: it is their foot.
        for (const id of ['settings-card', 'walk-help-card']) {
            expect(cardOf(id)).toMatch(/<div class="nm-card nm-long">[\s\S]*<div class="nm-foot">\s*<button id="[\w-]+" class="nm-primary" type="button">Done<\/button>\s*<\/div>\s*<\/div>\s*<\/div>\s*$/);
        }
    });

    test('THE SETTINGS: the brightness first, every control named in words, and nothing in them that does nothing', async () => {
        const card = cardOf('settings-card');
        expect(card).toMatch(/<div class="nm-field nm-bright">\s*<label for="brightness" class="nm-label">Brightness<\/label>/);
        expect(card).toMatch(/<input id="brightness" class="nm-slider" type="range"[^>]*aria-describedby="brightness-help">/);
        expect(card).toContain('<p id="brightness-help" class="nm-help">Raise this until you can just make out the trees against the sky.</p>');
        expect(card).toMatch(/<label for="volume" class="nm-label">Sound volume <output id="volume-value" for="volume">100%<\/output><\/label>/);
        expect(card).toMatch(/<label for="look-speed" class="nm-label">Look speed<\/label>/);
        const checks = [...card.matchAll(/<label class="nm-check(?: nm-for-keys)?"><input id="([\w-]+)" type="checkbox"( checked)?><span>([^<]+)<\/span><\/label>/g)].map((m) => [m[1], Boolean(m[2]), m[3]]);
        expect(checks).toEqual([
            ['invert-look', false, 'Invert looking up and down'], ['show-cues', true, 'Show sounds on screen'], ['play-score', true, 'Play the tension music']
        ]);
        // Every one of them is listened to.
        const source = await readFile(at('js/main.js'), 'utf8');
        const controls = [...card.matchAll(/<input id="([\w-]+)"/g)].map((m) => m[1]);
        expect(controls).toEqual(['brightness', 'volume', 'look-speed', 'invert-look', 'show-cues', 'play-score']);
        for (const id of controls) expect([id, new RegExp(`on\\('${id}', '(input|change)'`).test(source) || id === 'brightness']).toEqual([id, true]);
        // WHILE THE BRIGHTNESS MOVES EVERYTHING ELSE ON THE CARD GOES CLEAR,
        // and its own box is the one thing that does not. (The card has three
        // boxes of the one kind. Sparing the kind would leave the volume and
        // the look speed up over the woods too.)
        expect(card.match(/class="nm-field[ "]/g)).toHaveLength(3);
        expect(css).toMatch(/\.nm-dialog\.is-checking \.nm-card > :not\(\.nm-bright\) \{\s*opacity: 0\.05;/);
        expect(css).not.toMatch(/:not\(\.nm-field\)/);
    });

    test('HOW TO PLAY: each of the three by the one thing it moves for, and every control, for keys and for a thumb', async () => {
        const card = cardOf('walk-help-card');
        for (const rule of [/The woman with wet hair<\/strong> moves only in the dark/, /The one who smiles<\/strong> moves only in the light/, /The man with no eyes<\/strong> moves only when you do. Stand still and it stops/]) expect(card).toMatch(rule);
        const lists = ['nm-for-keys', 'nm-for-touch'].map((name) => card.slice(card.indexOf(name), card.indexOf('</dl>', card.indexOf(name))));
        for (const list of lists) {
            expect([...list.matchAll(/<dt>([^<]+)</g)].map((m) => m[1])).toEqual(['Walk', 'Look', 'Light a lantern', 'Look behind', 'Zoom', 'Sound', 'Pause']);
        }
        // Only one of the two is ever shown.
        expect(css).toMatch(/\.nm-for-touch,\s*\.is-touch \.nm-for-keys \{\s*display: none;/);
        // The buttons it names are the ones there are.
        const thumbs = html.slice(html.indexOf('<div class="nm-thumbs">'), html.indexOf('<p id="look-hint"'));
        expect([...thumbs.matchAll(/<button id="([\w-]+)"[^>]*aria-label="([^"]+)">([^<]+)</g)].map((m) => m.slice(1))).toEqual([
            ['behind-btn', 'Behind: turn to look behind you', 'Behind']
        ]);
        // And a stick and a slider, which only a finger has a use for.
        expect(thumbs).toMatch(/<div id="joystick-zone" aria-hidden="true">\s*<div class="joystick-base-fixed"><div class="joystick-thumb-fixed"><\/div><\/div>/);
        expect(thumbs).toMatch(/<div id="turn-zone" aria-hidden="true">\s*<div class="nm-turn">/);
        // Its arrows are drawn: a phone makes a colored picture of the letters.
        expect(thumbs.match(/<svg class="nm-turn-way/g)).toHaveLength(2);
        expect(thumbs).not.toMatch(/[\u25b6\u25c0]/);
        // A SETTING THAT WOULD DO NOTHING THERE IS NOT OFFERED: a phone's view is level.
        expect(html).toMatch(/<label class="nm-check nm-for-keys"><input id="invert-look"/);
        expect(css).toMatch(/\.nm-thumbs \{\s*display: none;/);
        expect(lists[1]).toMatch(/<dd>The left stick, any way you like/);
        expect(lists[1]).toMatch(/<dd>The right slider turns you left and right, and so does a finger/);
        expect(lists[1]).toContain('look right at it');
        expect(lists[1]).toContain('The Behind button');
    });

    test('WHAT THE TRAIL CAMERA SAW is empty until there is something to show, says what happens to it, and says so inside the dialog', () => {
        const card = cardOf('walk-share-card');
        expect(card).toContain('<div id="walk-share-stage" class="nm-share-stage nm-reel-stage"></div>');
        expect(card).toContain('<p id="walk-share-status" class="nm-help" role="status" aria-live="polite"></p>');
        expect(card).toContain('Made on this device. Nothing is uploaded.');
        expect(card).not.toMatch(/<img|<video|<canvas/);
        expect(card).toMatch(/<button id="walk-share-video-btn" class="nm-primary" type="button" disabled>/);
    });

    test('over the view: a pause and a sound button with names, a caption for the eye only, and two polite lines for the ear', () => {
        expect(html).toMatch(/<button id="pause-btn" class="nm-round nm-pause" type="button" aria-label="Pause">/);
        // A toggle's name does not change.
        expect(html).toMatch(/<button id="sound-btn" class="nm-round nm-sound" type="button" title="Sound off \(M\)" aria-label="Sound" aria-pressed="false">/);
        expect(html).toContain('<p id="caption" class="nm-caption hidden" aria-hidden="true"></p>');
        expect(html).toContain('<p id="look-hint" class="nm-hint hidden" aria-hidden="true"></p>');
        expect(html).toContain('<p id="hint-line" class="sr-only" role="status" aria-live="polite"></p>');
        expect(html).toContain('<p id="status-line" class="sr-only" role="status" aria-live="polite"></p>');
    });

    test('THE DIAL is a disc, a track and an arc that begins all undrawn, with a word under it', async () => {
        const ring = cardOf('feed-ring');
        expect(ring).toMatch(/^<div id="feed-ring" class="nm-ring hidden" aria-hidden="true">/);
        expect(ring).toMatch(/<svg class="nm-dial" viewBox="0 0 100 100" focusable="false">/);
        expect(ring).toContain('<circle class="nm-dial-back" cx="50" cy="50" r="48"></circle>');
        const track = ring.match(/<circle class="nm-dial-track" cx="50" cy="50" r="(\d+)"><\/circle>/);
        const arc = ring.match(/<circle id="feed-arc" class="nm-dial-arc" cx="50" cy="50" r="(\d+)" stroke-dasharray="([\d.]+)" stroke-dashoffset="([\d.]+)"><\/circle>/);
        // The arc is drawn on the track, and its dashes are the circle's
        // own length, which is the number hud.js counts down from.
        expect(arc[1]).toBe(track[1]);
        const { ARC_ROUND } = await import('../www/lanterns/js/hud.js');
        expect(Number(arc[2])).toBeCloseTo(2 * Math.PI * Number(arc[1]), 1);
        expect(Number(arc[2])).toBe(ARC_ROUND);
        expect(arc[3]).toBe(arc[2]);
        expect(ring).toContain('<span id="feed-label" class="nm-dial-label"></span>');
    });

    // Each of these sets a display of its own, which outranks the browser's
    // rule for [hidden], so a class put on by a script hides nothing unless a
    // rule says so.
    test('WHATEVER THIS PAGE HIDES BY CLASS HAS A RULE THAT TAKES IT AWAY', () => {
        const gone = new Set();
        for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
            if (!/display:\s*none/.test(body)) continue;
            for (const selector of selectors.split(',')) {
                const named = /^\s*\.([\w-]+)\.hidden\s*$/.exec(selector);
                if (named) gone.add(named[1]);
            }
        }
        const hides = [...html.matchAll(/<\w+ id="([\w-]+)" class="([^"]+)"/g)].filter(([, , classes]) => /\bhidden\b/.test(classes));
        expect(hides.map(([, id]) => id).sort()).toEqual([
            'caption', 'feed-ring', 'look-hint', 'night-hud', 'settings-card', 'walk-help-card', 'walk-share-avatar', 'walk-share-card', 'walk-share-picture-btn'
        ]);
        for (const [, id, classes] of hides) {
            expect([id, classes.split(/\s+/).some((name) => gone.has(name))]).toEqual([id, true]);
        }
    });

    // Steve, 2026-12-13: "I still didn't see a clock on the screen". It had
    // been built. The layer it was in was called `hud`, which the shared
    // stylesheet keeps at no opacity until a class this page never adds, and an
    // id beats a class. A stubbed page has no cascade, so every suite passed
    // while a browser drew none of it.
    test('NOTHING ON THIS PAGE BORROWS A HOUSE ID BY ACCIDENT: every id here, held against the shared stylesheet', async () => {
        const shared = (await readFile(new URL('../www/shared/css/styles-1.0.0.css', import.meta.url), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
        const ids = [...new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]))];
        expect(ids.length).toBeGreaterThan(30);
        const owned = (id) => new RegExp(`#${id}(?![\\w-])`).test(shared);
        // The ones that are meant: the house canvas, the house loader, and the
        // house's stick.
        expect(ids.filter(owned).sort()).toEqual(['game-canvas', 'joystick-zone', 'loading-screen']);
        // The search does find a house id when there is one.
        expect(['hud', 'blocker', 'night-hud'].map(owned)).toEqual([true, true, false]);
        const layer = html.slice(html.indexOf('<div id="night-hud" class="nm-hud hidden">'), html.indexOf('<p id="look-hint"'));
        for (const id of ['pause-btn', 'sound-btn', 'caption', 'feed-ring', 'joystick-zone', 'turn-zone', 'behind-btn']) expect(layer).toContain(`id="${id}"`);
        // AND THE SAME FOR ITS CLASSES: the only house classes here are the
        // loader's, the stick's, the hiding one and the screen reader's.
        const classes = [...new Set([...html.matchAll(/\bclass="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/)))];
        const styled = classes.filter((name) => new RegExp(`\\.${name}(?![\\w-])`).test(shared)).sort();
        expect(styled).toEqual(['hidden', 'joystick-base-fixed', 'joystick-thumb-fixed', 'loader-bar', 'loader-content', 'loader-progress', 'loader-status', 'loader-title', 'sr-only']);
        // And this page's own stylesheet shows the layer by taking `hidden`
        // off it and by nothing else: no opacity of its own to forget.
        const rule = css.slice(css.indexOf('\n.nm-hud {'), css.indexOf('}', css.indexOf('\n.nm-hud {')));
        expect(rule).toContain('position: fixed');
        expect(rule).not.toMatch(/opacity|visibility|display/);
    });

    test('NOTHING IS LEFT OVER: every id and class the page has is one that something reads', async () => {
        const { readdir } = await import('node:fs/promises');
        const files = (await readdir(at('js/'))).filter((name) => name.endsWith('.js') && !name.endsWith('.min.js'));
        const scripts = (await Promise.all(files.map((name) => readFile(at(`js/${name}`), 'utf8')))).join('\n');
        const body = html.slice(html.indexOf('<body')).replace(/<!--[\s\S]*?-->/g, '');
        // (A name another part of the page points at, by `for` or `aria-`, is read.)
        const pointed = (id) => new RegExp(`(?:for|aria-\\w+)="[^"]*\\b${id}\\b`).test(body);
        const ids = [...body.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
        expect(ids.filter((id) => !scripts.includes(`'${id}'`) && !pointed(id))).toEqual([]);
        const classes = new Set([...body.matchAll(/\bclass="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/)));
        expect([...classes].filter((name) => name.startsWith('nm-') && !new RegExp(`\\.${name}(?![\\w-])`).test(css))).toEqual([]);
        // And every one of this scene's own that the stylesheet draws is on the
        // page, or is put there by a script.
        const drawn = new Set([...css.matchAll(/\.(nm-[\w-]+)/g)].map((m) => m[1]));
        expect([...drawn].filter((name) => !classes.has(name) && !new RegExp(`['" ]${name}(?![\\w-])`).test(scripts))).toEqual([]);
    });

    test('the page\'s own words keep the house style', () => {
        const text = html.slice(html.indexOf('<body')).replace(/<!--[\s\S]*?-->/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
        expect(text).not.toMatch(/[—–;]/);
        expect(text).not.toMatch(/look round|way round|colour|grey\b|towards/i);
    });

    test('without JavaScript it still says what it is, and where else to go, and there is one heading on the live page', () => {
        const from = html.indexOf('<div class="noscript-fallback">');
        const fallback = html.slice(from, html.indexOf('</noscript>', from));
        expect(fallback).toContain('<h1>Five Lanterns</h1>');
        expect(fallback).toMatch(/needs JavaScript/);
        expect(fallback).toContain('href="/"');
        expect(fallback).toContain('href="/privacy.html"');
        expect(html).toContain('<h1 class="sr-only">Five Lanterns</h1>');
    });
});
