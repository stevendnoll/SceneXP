// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * THE WALK ON A PHONE (2026-12-27), and what was done so that it runs well on
 * one with nothing taken out of the picture:
 *
 *   the voices are made in a worker, as the figures are (voicemaker.js),
 *   the figures are begun before the woods are planted (walkmaker.js `listen`),
 *   the shaders are made before anything is drawn with them (main.js),
 *   what a card is over is not drawn, nor a view that has stopped (walkplay.js),
 *   the picture is the shape of the canvas and not of the window (stage.js),
 *   and a screen that could show 120 frames a second is not chased (stage.js,
 *   the shared resolution part).
 *
 * How it is laid out is in the stylesheet and the page, and read from them here.
 * (That the picture is as high as what can be seen is every scene's business:
 * tests/canvas-height.test.mjs.)
 * What a phone is asked to draw is counted in tests/lanterns-walkview.
 */
import { jest } from '@jest/globals';
import { readFile } from 'node:fs/promises';
import { installThree } from './helpers/three-stub.mjs';
import { installDom, flushAsync, fire } from './helpers/dom-stub.mjs';
import { installFakeAudio } from './helpers/fake-audio.mjs';
import { rememberWhatIsMade } from './helpers/lanterns-remember.mjs';

await rememberWhatIsMade(jest);
const { LANTERNS_CONFIG: CONFIG } = await import('../www/lanterns/js/config.js');
const { createVoiceMaker } = await import('../www/lanterns/js/voicemaker.js');
const { createMaker } = await import('../www/lanterns/js/walkmaker.js');
const { createCries } = await import('../www/lanterns/js/voicebox.js');
const { EVERY_CRY } = await import('../www/lanterns/js/cries.js');

/** A worker that answers when it is told to. */
class FakeWorker {
    constructor(url, options) {
        Object.assign(this, { url: String(url), options, jobs: [], heard: {}, ended: false });
        FakeWorker.all.push(this);
    }

    addEventListener(type, go) { this.heard[type] = go; }

    postMessage(job) { this.jobs.push(job); }

    terminate() { this.ended = true; }
}
FakeWorker.all = [];
const lastWorker = () => FakeWorker.all.at(-1);

describe('THE VOICES ARE MADE IN A WORKER, and not on the page in the middle of a fright', () => {
    /** Four short things to say, that say which they are. */
    const few = () => createCries(Object.fromEntries(['hum', 'howl'].map((name, i) => [name, { make: (seed, take) => Float32Array.of(i, take, seed) }])));

    test('all of them are asked for, WHAT THE OPENING HAS IN IT FIRST, and it is let go when the last has come', () => {
        const cries = createCries(EVERY_CRY);
        const maker = createVoiceMaker(cries, { Kind: FakeWorker });
        expect(maker.isBusy()).toBe(false);
        maker.begin();
        const { url, options, jobs } = lastWorker();
        expect(url).toMatch(/\/lanterns\/js\/voiceworker\.min\.js$/);
        expect(options).toEqual({ type: 'module' });
        expect(jobs).toHaveLength(cries.left());
        expect(new Set(jobs.map(({ name, take }) => `${name} ${take}`)).size).toBe(jobs.length);
        const first = jobs.findIndex(({ name }) => !['howl', 'sob', 'footfall', 'boards'].includes(name));
        expect(jobs.slice(first).some(({ name }) => ['howl', 'sob', 'footfall', 'boards'].includes(name))).toBe(false);
        expect(jobs.slice(0, 4).map(({ name }) => name)).toEqual(expect.arrayContaining(['howl', 'sob']));
        // Once: a second press of anything does not begin it again.
        maker.begin();
        expect(lastWorker().jobs).toBe(jobs);
        const { heard } = lastWorker();
        jobs.forEach((job, i) => {
            expect([i, maker.isBusy(), lastWorker().ended]).toEqual([i, true, false]);
            heard.message({ data: { ...job, samples: Float32Array.of(i) } });
        });
        expect([maker.isBusy(), lastWorker().ended, cries.left()]).toEqual([false, true, 0]);
    });

    test('one that is wanted before it has come is made on the spot, and the one that comes after is NOT PUT IN ITS PLACE', () => {
        const cries = few();
        const maker = createVoiceMaker(cries, { Kind: FakeWorker });
        maker.begin();
        const now = cries.next('hum');
        const sent = Float32Array.of(9);
        lastWorker().heard.message({ data: { name: 'hum', take: 0, samples: sent } });
        lastWorker().heard.message({ data: { name: 'hum', take: 1, samples: sent } });
        expect(cries.next('hum')).toBe(sent);
        expect(cries.next('hum')).toBe(now);
        expect(cries.left()).toBe(2);
        // (Nothing it does not know the name of is let in.)
        expect(() => cries.give('nobody', 0, sent)).not.toThrow();
    });

    test('with no worker, or one that fails, the page makes them as it did', () => {
        const refused = class { constructor() { throw new Error('refused'); } };
        for (const Kind of [undefined, null, refused]) {
            const maker = createVoiceMaker(few(), Kind === undefined ? {} : { Kind });
            maker.begin();
            expect(maker.isBusy()).toBe(false);
        }
        const cries = few();
        const maker = createVoiceMaker(cries, { Kind: FakeWorker });
        maker.begin();
        lastWorker().heard.error();
        expect([maker.isBusy(), lastWorker().ended]).toEqual([false, true]);
        while (cries.warm());
        expect(cries.left()).toBe(0);
        // And nothing to make is no worker at all.
        const count = FakeWorker.all.length;
        createVoiceMaker(cries, { Kind: FakeWorker }).begin();
        expect(FakeWorker.all).toHaveLength(count);
    });

    test('THE WORKER MAKES EXACTLY WHAT THE PAGE WOULD HAVE, and hands it over and does not copy it', async () => {
        const sent = [];
        let hear = null;
        globalThis.self = { addEventListener: (type, go) => { hear = go; }, postMessage: (...args) => sent.push(args) };
        try {
            await import('../www/lanterns/js/voiceworker.js');
            for (const job of [{ name: 'howl', take: 0 }, { name: 'footfall', take: 3 }, { name: 'skitter', take: 1 }]) hear({ data: job });
        } finally {
            delete globalThis.self;
        }
        const cries = createCries(EVERY_CRY);
        expect(sent).toHaveLength(3);
        for (const [{ name, take, samples }, buffers] of sent) {
            const own = cries.one(name, take);
            expect(samples.length).toBe(own.length);
            expect(samples.every((v, i) => v === own[i])).toBe(true);
            expect(buffers).toHaveLength(1);
            expect(buffers[0]).toBe(samples.buffer);
        }
    });
});

describe('SHE IS BEGUN BEFORE THERE IS ANYWHERE TO PUT HER', () => {
    const piece = ({ who, level, look }) => ({ who, level, look });

    test('what is made before anybody has asked is kept for whoever does, in the order it came, and the rest goes to them', async () => {
        const maker = createMaker({ mobile: true, Kind: FakeWorker });
        const { jobs, heard } = lastWorker();
        for (const job of jobs.slice(0, 2)) heard.message({ data: piece(job) });
        const got = [];
        maker.listen((one) => got.push(one));
        expect(got).toEqual(jobs.slice(0, 2).map(piece));
        for (const job of jobs.slice(2)) heard.message({ data: piece(job) });
        expect(got).toEqual(jobs.map(piece));
        await maker.first();
    });

    test('and when all three are made THE WORKER IS LET GO, and not a moment before', () => {
        const maker = createMaker({ mobile: true, onPiece: () => {}, Kind: FakeWorker });
        const worker = lastWorker();
        worker.jobs.forEach((job) => {
            expect(worker.ended).toBe(false);
            worker.heard.message({ data: piece(job) });
        });
        expect(worker.ended).toBe(true);
        expect(['her', 'smile', 'blind'].map((who) => maker.ready(who))).toEqual([true, true, true]);
    });
});

describe('the page, on a phone', () => {
    let dom;
    let main;
    let asked;

    beforeEach(() => {
        jest.useFakeTimers({ doNotFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'queueMicrotask', 'nextTick', 'setImmediate'] });
    });
    const leave = () => {
        if (main) main.__test__.dispose();
        main = null;
        if (dom) dom.uninstall();
        dom = null;
        delete globalThis.ResizeObserver;
    };
    afterEach(() => {
        leave();
        jest.clearAllTimers();
        jest.useRealTimers();
    });

    async function boot({ search = '', watcher = null } = {}) {
        leave();
        installThree();
        dom = installDom();
        dom.audio = installFakeAudio(dom.windowStub);
        asked = [];
        // (What the renderer is asked for, and in which order.)
        const Stub = globalThis.THREE.WebGLRenderer;
        const heard = function (...args) {
            const renderer = new Stub(...args);
            return new Proxy(renderer, {
                get: (target, name) => {
                    if (name === 'compileAsync') return async () => { asked.push('compile'); };
                    if (name === 'render') return () => { asked.push('render'); };
                    return target[name];
                },
                set: (target, name, value) => { target[name] = value; return true; }
            });
        };
        globalThis.THREE = new Proxy(globalThis.THREE, { get: (target, name) => (name === 'WebGLRenderer' ? heard : target[name]) });
        if (watcher) globalThis.ResizeObserver = watcher;
        Object.assign(dom.windowStub.location, { hostname: 'localhost', search });
        dom.windowStub.matchMedia = (media) => ({ media, matches: /coarse/.test(media) });
        jest.resetModules();
        main = await import('../www/lanterns/js/main.js');
        await flushAsync(40);
        for (let i = 0; i < 800 && main.getState().phase === 'loading'; i++) await new Promise((go) => { setImmediate(go); });
        expect(main.getState()).toMatchObject({ phase: 'looking', mobile: true });
    }
    const S = () => main.getState();
    const tick = (frames = 1, delta = 1 / 60) => { for (let i = 0; i < frames; i++) main.frame(delta); };
    /** How many of so many frames are drawn. */
    const drawnIn = (frames, delta) => {
        const before = S().walk.drawn;
        tick(frames, delta);
        return S().walk.drawn - before;
    };
    const card = () => dom.documentStub.body.children.find((node) => node.id === 'walk-card');
    const buttonsIn = (node) => (node.children || []).flatMap((child) => [...(child.tagName === 'BUTTON' ? [child] : []), ...buttonsIn(child)]);
    const press = (words) => buttonsIn(card()).find((one) => one.textContent === words).click();
    const slide = (value) => { dom.el('brightness').value = String(value); fire(dom.el('brightness'), 'input'); };

    test('THE SHADERS ARE ASKED FOR BEFORE ANYTHING IS DRAWN, or a first frame would make every one of them with the page stopped', async () => {
        await boot();
        // Twice: the woods while she is being made, and then what she is made of.
        expect(asked.slice(0, 3)).toEqual(['compile', 'compile', 'render']);
        expect(asked.filter((one) => one === 'compile')).toHaveLength(2);
    });

    test('NOTHING IS DRAWN UNDER THE FIRST CARD, which is black, but what is behind the settings is', async () => {
        await boot();
        expect(drawnIn(40)).toBe(0);
        press('Settings');
        expect(drawnIn(40)).toBe(40);
        dom.el('settings-done-btn').click();
        expect(drawnIn(40)).toBe(0);
        press('Begin without sound');
        expect(S().walk.phase).toBe('playing');
        expect(drawnIn(20)).toBe(20);
    });

    test('nor under the name of the game, and THE VERY NEXT FRAME AFTER IT IS', async () => {
        await boot({ search: '?seed=5' });
        press('Begin without sound');
        for (let i = 0; i < 600 && S().walk.opening !== 'title'; i++) tick(1, 1 / 30);
        expect(S().walk.opening).toBe('title');
        expect(drawnIn(10)).toBe(0);
        for (let i = 0; i < 600 && S().walk.opening === 'title'; i++) tick(1, 1 / 30);
        expect(S().walk.opening).not.toBe('title');
        expect(drawnIn(10)).toBe(10);
    });

    test('PAUSED, IT COMES TO REST AND IS LEFT: drawn for a second, and then twice a second, and at once when its brightness or its shape is changed', async () => {
        await boot({ search: '?opening=off&seed=5' });
        press('Begin without sound');
        tick(30);
        dom.el('pause-btn').click();
        expect(S().walk.phase).toBe('paused');
        expect(drawnIn(55)).toBe(55);
        tick(10);
        const few = drawnIn(300);
        expect(few).toBeGreaterThanOrEqual(9);
        expect(few).toBeLessThanOrEqual(11);
        // The slider is judged by what is behind it, as it moves.
        press('Settings');
        for (let i = 0; i < 12; i++) {
            slide(0.6 + i * 0.05);
            expect([i, drawnIn(1)]).toEqual([i, 1]);
        }
        dom.el('settings-done-btn').click();
        tick(80);
        dom.windowStub.innerWidth = 844;
        dom.windowStub.innerHeight = 390;
        fire(dom.windowStub, 'resize');
        expect(drawnIn(1)).toBe(1);
        // And going on, every frame is drawn.
        press('Resume');
        expect(drawnIn(60)).toBe(60);
    });

    test('A PHONE THAT IS TURNED OVER, AND SAYS SO TOO SOON: the canvas is watched, and fitted on the next frame', async () => {
        let tell = null;
        const seen = [];
        await boot({ search: '?opening=off&seed=5', watcher: class {
            constructor(go) { tell = go; }

            observe(node) { seen.push(node); }

            disconnect() { seen.push('gone'); }
        } });
        expect(seen).toEqual([dom.el('game-canvas')]);
        press('Begin without sound');
        const stage = main.__test__.stage();
        const [loop] = dom.loops;
        expect(stage.size()).toEqual([1280, 800]);
        Object.assign(dom.el('game-canvas'), { clientWidth: 844, clientHeight: 390 });
        tell();
        expect(stage.size()).toEqual([1280, 800]);
        loop();
        expect(stage.size()).toEqual([844, 390]);
        // (Told of nothing new, it is not wiped for nothing.)
        loop();
        tell();
        loop();
        expect(stage.hasChanged()).toBe(false);
        main.__test__.dispose();
        expect(seen.at(-1)).toBe('gone');
    });

    test('A CALL STOPS AN IPHONE\'S SOUND, and the next touch of the walk has it back', async () => {
        await boot({ search: '?opening=off&seed=5' });
        press('Turn on your flashlight');
        await flushAsync(5);
        const [ctx] = dom.audio.contexts;
        const touch = (type) => fire(dom.documentStub, type, { target: dom.el('game-canvas') });
        await flushAsync(5);
        ctx.state = 'interrupted';
        const before = dom.audio.resumed;
        touch('touchend');
        expect(dom.audio.resumed).toBe(before + 1);
        await flushAsync(5);
        expect(ctx.state).toBe('running');
        touch('pointerup');
        expect(dom.audio.resumed).toBe(before + 1);
        // With the sound off there is nothing to have back, nor while it is stopped.
        dom.el('sound-btn').click();
        ctx.state = 'interrupted';
        touch('touchend');
        expect(dom.audio.resumed).toBe(before + 1);
    });
});

describe('how it is laid out on one', () => {
    const read = (path) => readFile(new URL(`../www/lanterns/${path}`, import.meta.url), 'utf8');
    /** What a rule says, by its selector, in all of `css` or in what is in the brackets of one of its media. */
    const ruleOf = (css, selector) => {
        const at = css.indexOf(`${selector} {`);
        expect([selector, at >= 0]).toEqual([selector, true]);
        return css.slice(at, css.indexOf('}', at));
    };

    test('IT HAS ALL OF THE SCREEN BEHIND A NOTCH, and everything that is written or pressed keeps clear of that', async () => {
        const css = (await read('css/experience.css')).replace(/\/\*[\s\S]*?\*\//g, '');
        expect(await read('index.html')).toContain('content="width=device-width, initial-scale=1.0, viewport-fit=cover"');
        for (const [selector, sides] of [['.nm-pause', ['top', 'right']], ['.nm-sound', ['top', 'right']], ['.is-touch', ['left', 'right', 'bottom']], ['.nm-hint', ['bottom']], ['.nm-caption', ['top']], ['.nm-dialog', ['top', 'right', 'bottom', 'left']]]) {
            const at = css.search(new RegExp(`(^|\\n)${selector.replace(/[.]/g, '\\.')} \\{`));
            const rule = css.slice(at, css.indexOf('}', at));
            for (const side of sides) expect([selector, side, rule.includes(`env(safe-area-inset-${side})`)]).toEqual([selector, side, true]);
        }
    });

    test('ON ITS SIDE, WHAT TO DO IS DOWN BETWEEN THE THUMBS, and not over the middle of the picture', async () => {
        const css = (await read('css/experience.css')).replace(/\/\*[\s\S]*?\*\//g, '');
        const upright = css.indexOf('\n.is-touch .nm-hint {');
        const at = css.lastIndexOf('.is-touch .nm-hint {');
        const rule = css.slice(at, css.indexOf('}', at));
        const media = css.lastIndexOf('@media', at);
        expect(css.slice(media, css.indexOf('{', media))).toMatch(/max-height: 560px/);
        expect(rule).toMatch(/bottom: max\(10px, env\(safe-area-inset-bottom\)\)/);
        // Room for a stick at each side (the house's ring, 120 across), and air.
        const house = await readFile(new URL('../www/shared/css/styles-1.0.0.css', import.meta.url), 'utf8');
        const ring = Number(ruleOf(house, '\n.joystick-base-fixed').match(/width: (\d+)px/)[1]);
        const [, clear] = rule.match(/max-width: calc\(100vw - (\d+)px - var\(--nm-stick-left\) - var\(--nm-stick-right\)\)/);
        expect(Number(clear) / 2).toBeGreaterThan(ring + 8);
        // (After the rules it is put over.)
        expect(upright).toBeGreaterThan(css.indexOf('\n.nm-hint {'));
        expect(at).toBeGreaterThan(upright);
    });

    test('HELD UPRIGHT, nothing is on top of anything: a stick, a look behind over it and out of its reach, and what to do over that. And two sticks fit the narrowest phone there is', async () => {
        const css = (await read('css/experience.css')).replace(/\/\*[\s\S]*?\*\//g, '');
        const house = await readFile(new URL('../www/shared/css/styles-1.0.0.css', import.meta.url), 'utf8');
        const ring = Number(ruleOf(house, '\n.joystick-base-fixed').match(/height: (\d+)px/)[1]);
        const above = (selector, what) => Number(ruleOf(css, selector).match(new RegExp(`${what}: calc\\(var\\(--nm-stick-top\\) \\+ (\\d+)px\\)`))[1]);
        expect(ruleOf(css, '\n.is-touch')).toContain(`--nm-stick-top: calc(var(--nm-stick-low) + ${ring}px)`);
        const zone = above('.nm-thumbs #look-joystick-zone', 'height');
        const behind = above('\n.nm-behind', 'bottom');
        const [, size] = ruleOf(css, '\n.nm-behind').match(/height: (\d+)px/);
        expect(zone).toBeGreaterThan(0);
        expect(behind).toBeGreaterThanOrEqual(zone);
        expect(above('\n.is-touch .nm-hint', 'bottom')).toBeGreaterThanOrEqual(behind + Number(size) + 8);
        expect(Number(size)).toBeGreaterThanOrEqual(44);
        const [, side] = ruleOf(css, '\n.is-touch').match(/--nm-stick-left: calc\((\d+)px/);
        expect(2 * (Number(side) + ring)).toBeLessThan(320);
        // Neither zone goes past the middle, where it would take the other's thumb.
        expect(ruleOf(css, '.nm-thumbs #look-joystick-zone')).toMatch(/width: min\(50vw,/);
        expect(ruleOf(css, '.nm-thumbs #look-joystick-zone')).toContain('touch-action: none');
    });

    test('the phone is asked for 60 frames a second and no more, and a desktop is as it was', () => {
        expect(CONFIG.mobileQuality).toEqual({ enough: 1 / 60 });
        expect(CONFIG.quality).toEqual({});
    });
});
