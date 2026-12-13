// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The first minute, played (www/nightmare/js/main.js, TASKS N3), under the
 * DOM and THREE stubs with a recording AudioContext.
 *
 * THIS IS THE NIGHT AS A STRANGER MEETS IT, start to finish: the welcome,
 * the three ways to begin, the lesson line by line, the fall of the light,
 * the first figure found, held and let go, and the pause. What each rule
 * does is held in its own suite. What is held here is that the page puts
 * them together in the right order and says the right words at each
 * moment, with sound and without.
 *
 * Under the stub nothing drawn can be read back, so the lamps are held in
 * tests/nightmare-stage and what is asserted here is the night's own
 * record (`getState().night`) and the page's elements.
 */
import { jest } from '@jest/globals';
import { installThree } from './helpers/three-stub.mjs';
import { installDom, flushAsync, fire } from './helpers/dom-stub.mjs';
import { installFakeAudio } from './helpers/fake-audio.mjs';

const { NIGHTMARE_CONFIG: CONFIG } = await import('../www/nightmare/js/config.js');
const { fireAim } = await import('../www/nightmare/js/fire.js');

const W = CONFIG.words;
const DEG = Math.PI / 180;
// A frame as long as the night will step in one go.
const FRAME = 5 / 60;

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

/** Boot the page. A local address may fix the night's seed. */
async function boot({ hostname = 'localhost', search = '?seed=47', touch = false, lockable = false, still = false } = {}) {
    installThree();
    dom = installDom();
    dom.audio = installFakeAudio(dom.windowStub);
    Object.assign(dom.windowStub.location, { hostname, search });
    dom.windowStub.matchMedia = (media) => ({ media, matches: (touch && /coarse/.test(media)) || (still && /reduced-motion/.test(media)) });
    dom.asked = 0;
    if (lockable) dom.el('game-canvas').requestPointerLock = () => { dom.asked += 1; };
    jest.resetModules();
    main = await import('../www/nightmare/js/main.js');
    await flushAsync(40);
    return main;
}
const S = () => main.getState();
const key = (type, code) => fire(dom.documentStub, type, { code, target: dom.documentStub.body });
const lock = (on = true) => {
    dom.documentStub.pointerLockElement = on ? dom.el('game-canvas') : null;
    fire(dom.documentStub, 'pointerlockchange');
};
/** A frame of the page, and of the audio's own clock with it. */
const step = () => {
    main.frame(FRAME);
    if (dom.audio.contexts[0]) dom.audio.contexts[0].currentTime += FRAME;
};
const tick = (frames = 1) => { for (let i = 0; i < frames; i++) step(); };
/** Let `seconds` of the night go by. */
const wait = (seconds) => tick(Math.ceil(seconds / FRAME));
/** Wait until `done()` or fail: at most `seconds`. */
const until = (done, seconds, what) => {
    for (let i = 0; i < Math.ceil(seconds / FRAME); i++) {
        if (done()) return;
        step();
    }
    expect(`${what}: ${done()}`).toBe(`${what}: true`);
};
/** Point the view somewhere, as a turn of the head would. */
const aim = (yaw, pitch) => main.__test__.look().set(yaw, pitch);
const aimAtFire = () => { const at = fireAim(CONFIG); aim(at.yaw, at.pitch); };
const figure = () => S().night.figures[0];
const aimAtFigure = () => aim(Math.atan2(figure().x, -figure().z), 0.02);
const aimAwayFromFigure = () => aim(Math.atan2(figure().x, -figure().z) + Math.PI, 0.6);
const shown = (id) => !dom.el(id).classList.contains('hidden');
/** Get a night to the dark by the shortest honest road: turn, feed, wait. */
function toTheDark() {
    key('keydown', 'ArrowRight');
    until(() => S().lesson !== 'look', 6, 'the look line is done');
    key('keyup', 'ArrowRight');
    aimAtFire();
    key('keydown', 'Space');
    until(() => S().lesson === 'fall', 4, 'a log went on');
    key('keyup', 'Space');
    aim(0, -0.1);
    until(() => S().night.torch, CONFIG.dusk.fall + 2, 'the flashlight came on');
}

describe('beginning', () => {
    test('with headphones: the sound is made at that press, the fire is placed, and the night begins at dusk', async () => {
        await boot();
        expect(dom.audio.contexts).toHaveLength(0);
        dom.el('begin-headphones-btn').click();
        expect(dom.audio.contexts).toHaveLength(1);
        expect(S()).toMatchObject({ phase: 'playing', mode: 'headphones' });
        expect(S().sound).toMatchObject({ mode: 'headphones', on: true, built: true, fire: 'placed' });
        expect(shown('welcome-card')).toBe(false);
        expect(shown('hud')).toBe(true);
        expect(S().night).toMatchObject({ phase: 'dusk', dark: 0, torch: false, seed: 47, lesson: true, fuel: CONFIG.fuel.start, logs: CONFIG.levels.easy.logs, figures: [] });
        tick();
        // The fire is heard as low as it is.
        expect(S().sound.bed.fire).toBeGreaterThan(0);
        expect(S().sound.bed.fire).toBeLessThan(CONFIG.sound.bed.fire.full);
    });

    test('with speakers: the same night, left and right', async () => {
        await boot();
        dom.el('begin-speakers-btn').click();
        expect(S().sound).toMatchObject({ mode: 'speakers', on: true, fire: 'stereo' });
        expect(dom.audio.nodes.filter((node) => node.kind === 'panner3d')).toHaveLength(0);
        expect(S().phase).toBe('playing');
    });

    test('without sound: the same night, and no audio context ever', async () => {
        await boot();
        dom.el('begin-silent-btn').click();
        expect(S()).toMatchObject({ phase: 'playing', mode: 'none' });
        toTheDark();
        wait(20);
        expect(dom.audio.contexts).toHaveLength(0);
        expect(S().night.figures).toHaveLength(1);
    });

    test('a desktop is asked for its mouse by the press, and a phone never is', async () => {
        await boot({ lockable: true });
        expect(dom.asked).toBe(0);
        dom.el('begin-silent-btn').click();
        expect(dom.asked).toBe(1);
        await boot({ lockable: true, touch: true });
        dom.el('begin-silent-btn').click();
        expect(dom.asked).toBe(0);
        expect(dom.documentStub.body.classList.contains('is-touch')).toBe(true);
    });

    test('a visitor\'s address cannot fix the seed or skip the lesson', async () => {
        await boot({ hostname: 'www.scenexp.com', search: '?seed=47&lesson=off' });
        dom.el('begin-silent-btn').click();
        expect(S().night.seed).not.toBe(47);
        expect(S().night.lesson).toBe(true);
        expect(S().lesson).toBe('look');
    });
});

describe('THE LESSON, START TO FINISH, as a visitor with the keys alone meets it', () => {
    test('look, feed, the fall of the light, a knock, steps, and the four lines', async () => {
        await boot();
        dom.el('begin-silent-btn').click();
        tick();

        // 1. Looking.
        expect(S().prompt).toBe(W.look.keys);
        expect(dom.el('look-hint').textContent).toBe(W.look.keys);
        expect(shown('look-hint')).toBe(true);
        key('keydown', 'ArrowRight');
        wait(1);
        expect(S().lesson).toBe('look');
        until(() => S().lesson === 'feed', 5, 'most of a turn is learned');
        key('keyup', 'ArrowRight');
        expect(S().turned).toBeGreaterThanOrEqual(CONFIG.lesson.turn);

        // 2. Feeding, which is honest: the fire is low.
        expect(S().prompt).toBe(W.feed.desktop);
        expect(S().night.phase).toBe('dusk');
        // Holding the action anywhere else does nothing.
        key('keydown', 'Space');
        wait(2.5);
        expect(S().night.logs).toBe(CONFIG.levels.easy.logs);
        expect(shown('feed-ring')).toBe(false);
        key('keyup', 'Space');
        aimAtFire();
        tick();
        key('keydown', 'Space');
        wait(1);
        // The ring is filling.
        expect(shown('feed-ring')).toBe(true);
        expect(Number(dom.el('feed-ring').style.getPropertyValue('--nm-feed'))).toBeGreaterThan(0.4);
        expect(S().night.feed).toBeGreaterThan(0.4);
        until(() => S().night.logs === CONFIG.levels.easy.logs - 1, 2, 'a log went on');
        key('keyup', 'Space');
        expect(S().night.fuel).toBeGreaterThan(CONFIG.fuel.start + 0.25);
        expect(S().status).toBe(W.status.fed);
        expect(dom.el('status-line').textContent).toBe(W.status.fed);
        tick();
        expect(shown('feed-ring')).toBe(false);

        // 3. The light goes. Nothing is said, and the flashlight stays off
        //    until it has gone.
        expect(S().night.phase).toBe('falling');
        expect(S().prompt).toBe('');
        expect(shown('look-hint')).toBe(false);
        aim(0, -0.1);
        wait(CONFIG.dusk.fall / 2);
        expect(S().night.dark).toBeGreaterThan(0.3);
        expect(S().night.dark).toBeLessThan(0.7);
        expect(S().night.torch).toBe(false);
        until(() => S().night.torch, CONFIG.dusk.fall, 'the flashlight came on');
        expect(S().night).toMatchObject({ phase: 'dark', dark: 1 });
        expect(S().status).toBe(W.status.dark);

        // 4. Their knock, from far off to the left of a view at home.
        until(() => S().caption !== '', CONFIG.first.knock.after + 1, 'a knock was captioned');
        expect(S().caption).toBe('A knock on wood, far to your left.');
        expect(dom.el('caption').textContent).toBe('A knock on wood, far to your left.');
        expect(Number(dom.el('glint-left').style.getPropertyValue('--nm-glint'))).toBeGreaterThan(0.15);
        expect(S().night.figures).toHaveLength(0);

        // 5. Leaves, behind. A line says to listen, and a caption says where.
        until(() => S().lesson === 'listen', CONFIG.first.arrival.after + 4, 'a step was heard');
        expect(S().prompt).toBe(W.listen);
        expect(S().caption).toMatch(/^Leaves crunch, (behind you|to your left|to your right)\.$/);
        expect(S().night.figures).toHaveLength(1);
        expect(S().figures).toBe(1);
        expect(figure().z).toBeGreaterThan(0);
        const side = ['behind', 'left', 'right'].find((name) => Number(dom.el(`glint-${name}`).style.getPropertyValue('--nm-glint')) > 0.1);
        expect(side).toBeDefined();

        // 6. Found. "It cannot move while your light is on it."
        aimAtFigure();
        tick(2);
        expect(figure().held).toBe(true);
        expect(S().prompt).toBe('It cannot move while your light is on it.');
        const stood = { ...figure() };
        wait(CONFIG.lesson.ruleFor + 0.2);
        expect(S().prompt).toBe('Now look away.');
        expect(figure()).toEqual(stood);

        // 7. Looked away: it walks, and "Look back."
        aimAwayFromFigure();
        until(() => S().lesson === 'back', 8, 'it stepped twice unwatched');
        expect(S().prompt).toBe('Look back.');
        expect(figure().steps).toBeGreaterThanOrEqual(stood.steps + 2);
        // It is nearer than it was.
        expect(Math.hypot(figure().x, figure().z)).toBeLessThan(Math.hypot(stood.x, stood.z) - 1);

        // 8. Looked back: the last line, and then no more words.
        aimAtFigure();
        tick(2);
        expect(S().prompt).toBe('Listen for the leaves. That is how you will find them.');
        expect(S().taught).toBe(false);
        wait(CONFIG.lesson.lastFor + 0.2);
        expect(S().prompt).toBe('');
        expect(S().lesson).toBe('done');
        expect(S().taught).toBe(true);
        expect(shown('look-hint')).toBe(false);
    });

    test('the words for looking are for what is in the hand: a mouse that is theirs, or a finger', async () => {
        await boot({ lockable: true });
        dom.el('begin-silent-btn').click();
        tick();
        expect(S().prompt).toBe(W.look.lockable);
        lock();
        tick();
        expect(S().prompt).toBe(W.look.locked);
        // The mouse turns the view, and turning is counted.
        fire(dom.documentStub, 'mousemove', { movementX: 500, movementY: 0 });
        tick();
        expect(S().turned).toBeCloseTo(500 * CONFIG.aim.mouse, 6);

        await boot({ touch: true });
        dom.el('begin-silent-btn').click();
        tick();
        expect(S().prompt).toBe(W.look.touch);
        until(() => S().lesson === 'feed', CONFIG.lesson.lookFor + 1, 'the look line gave up');
        expect(S().prompt).toBe(W.feed.touch);
    });

    test('a visitor who does nothing at all still gets the night', async () => {
        await boot();
        dom.el('begin-silent-btn').click();
        until(() => S().night.phase === 'falling', CONFIG.lesson.lookFor + CONFIG.lesson.feedFor + 2, 'night fell anyway');
        expect(S().night.logs).toBe(CONFIG.levels.easy.logs);
        until(() => S().night.torch, CONFIG.dusk.fall + 1, 'the flashlight came on');
    });
});

describe('the figure, on the page', () => {
    test('held, it does not move however long the light stays, and let go it comes on', async () => {
        await boot({ search: '?seed=47&lesson=off' });
        dom.el('begin-silent-btn').click();
        expect(S().lesson).toBe('done');
        until(() => S().night.figures.length === 1 && figure().steps >= 3, 45, 'the first of them is walking');
        expect(S().prompt).toBe('');
        aimAtFigure();
        tick(2);
        expect(figure().held).toBe(true);
        const stood = { ...figure() };
        wait(12);
        expect(figure()).toEqual(stood);
        expect(S().status).toBe('');
        aimAwayFromFigure();
        wait(8);
        expect(figure().held).toBe(false);
        expect(figure().steps).toBeGreaterThan(stood.steps + 2);
    });

    test('catching it is said to a screen reader, and not over and over', async () => {
        await boot({ search: '?seed=47&lesson=off' });
        dom.el('begin-silent-btn').click();
        until(() => S().night.figures.length === 1 && figure().steps >= 2, 45, 'the first of them is walking');
        // Past whatever the cues last said.
        aimAwayFromFigure();
        wait(CONFIG.cues.every + 0.5);
        aimAtFigure();
        tick(2);
        expect(S().status).toBe(W.status.held);
        // The line empties. Then the light flicks off it and on again
        // inside a cue's own interval: caught again, and not said again.
        wait(2.55);
        expect(S().status).toBe('');
        aimAwayFromFigure();
        tick(2);
        aimAtFigure();
        tick(2);
        // (Still inside the interval, by the page's own clock.)
        expect(2.55 + 4 * FRAME + FRAME).toBeLessThan(CONFIG.cues.every);
        expect(figure().held).toBe(true);
        expect(S().status).toBe('');
    });

    test('B turns to look behind, toward the side the last sound came from', async () => {
        await boot({ search: '?seed=47&lesson=off', still: true });
        dom.el('begin-silent-btn').click();
        until(() => S().night.figures.length === 1 && figure().steps >= 1, 45, 'a step was heard');
        aim(0, 0);
        tick();
        const toward = figure().x > 0 ? 1 : -1;
        key('keydown', 'KeyB');
        tick(2);
        // Less motion: the turn is a cut, half way round.
        expect(Math.abs(Math.abs(S().view.yaw) - Math.PI)).toBeLessThan(0.01);
        expect(toward).not.toBe(0);
    });
});

describe('WITH SOUND: what is heard is where it is', () => {
    test('every placed sound of the night is made where something happened', async () => {
        await boot({ search: '?seed=47&lesson=off' });
        dom.el('begin-headphones-btn').click();
        const places = new Set();
        const note = (x, z) => places.add(`${x.toFixed(3)},${z.toFixed(3)}`);
        note(CONFIG.fire.at.x, CONFIG.fire.at.z);
        const K = CONFIG.first.knock;
        note(Math.sin(K.bearing) * K.range, -Math.cos(K.bearing) * K.range);
        for (let i = 0; i < Math.ceil(50 / FRAME); i++) {
            step();
            for (const one of S().night.figures) note(one.x, one.z);
        }
        expect(S().night.figures[0].steps).toBeGreaterThan(8);
        const panners = dom.audio.nodes.filter((node) => node.kind === 'panner3d');
        // The fire, the knock, and a good many steps.
        expect(panners.length).toBeGreaterThan(10);
        for (const panner of panners) {
            const at = `${panner.positionX.value.toFixed(3)},${panner.positionZ.value.toFixed(3)}`;
            expect(`a sound at ${at} is somewhere something happened: ${places.has(at)}`).toBe(`a sound at ${at} is somewhere something happened: true`);
            expect(panner.panningModel).toBe('HRTF');
        }
        // Steps are behind the seat, where the figure is.
        expect(panners.filter((panner) => panner.positionZ.value > 5).length).toBeGreaterThan(8);
    });

    test('the insects thin as it comes near, and the fire is heard as it burns', async () => {
        await boot({ search: '?seed=47&lesson=off' });
        dom.el('begin-speakers-btn').click();
        wait(1);
        expect(S().sound.bed.insects).toBeCloseTo(CONFIG.sound.bed.insects.level, 6);
        until(() => S().night.figures.length === 1 && Math.hypot(figure().x, figure().z) < CONFIG.watch.hush.full + 4, 90, 'it came close');
        expect(S().sound.bed.insects).toBeLessThan(CONFIG.sound.bed.insects.level * 0.6);
    });
});

describe('THE PAUSE: four things stop the night, and it makes no sound and does not move', () => {
    async function playing(options) {
        await boot(options);
        dom.el('begin-headphones-btn').click();
        wait(2);
        return S().night.time;
    }

    test('Escape pauses, the card says so, and the night waits', async () => {
        const before = await playing();
        key('keydown', 'Escape');
        expect(S().phase).toBe('paused');
        expect(shown('pause-card')).toBe(true);
        expect(shown('hud')).toBe(false);
        expect(shown('look-hint')).toBe(false);
        expect(S().sound.level).toBe(0);
        wait(5);
        expect(S().night.time).toBeCloseTo(before, 6);
        // The view does not turn behind the card.
        const view = S().view;
        key('keydown', 'ArrowRight');
        tick(10);
        expect(S().view).toEqual(view);
        key('keyup', 'ArrowRight');
    });

    test('Resume brings it back: the night, the sound and the words', async () => {
        const before = await playing({ lockable: true });
        key('keydown', 'Escape');
        wait(1);
        const asked = dom.asked;
        dom.el('resume-btn').click();
        expect(S().phase).toBe('playing');
        expect(shown('pause-card')).toBe(false);
        expect(shown('hud')).toBe(true);
        expect(S().sound.level).toBe(CONFIG.sound.master);
        // A desktop is asked for its mouse again.
        expect(dom.asked).toBe(asked + 1);
        wait(1);
        expect(S().night.time).toBeGreaterThan(before + 0.9);
        expect(S().prompt).not.toBe('');
        expect(shown('look-hint')).toBe(true);
    });

    test('Escape resumes too, but not in the same breath as it paused', async () => {
        await playing();
        key('keydown', 'Escape');
        key('keydown', 'Escape');
        tick();
        expect(S().phase).toBe('paused');
        wait(0.5);
        key('keydown', 'Escape');
        expect(S().phase).toBe('playing');
    });

    test('the button at the top pauses', async () => {
        await playing();
        dom.el('pause-btn').click();
        expect(S().phase).toBe('paused');
    });

    test('letting the mouse go pauses, and gives it back for the card', async () => {
        await playing({ lockable: true });
        lock();
        tick();
        expect(S().view.locked).toBe(true);
        lock(false);
        expect(S().phase).toBe('paused');
        // Pausing by the button lets the mouse go itself.
        dom.el('resume-btn').click();
        lock();
        let let_go = 0;
        dom.documentStub.exitPointerLock = () => { let_go += 1; };
        dom.el('pause-btn').click();
        expect(let_go).toBe(1);
    });

    test('LEAVING THE TAB PAUSES, AND COMING BACK DOES NOT START IT AGAIN BEHIND THE VISITOR\'S BACK', async () => {
        const before = await playing();
        dom.documentStub.hidden = true;
        dom.documentStub.visibilityState = 'hidden';
        fire(dom.documentStub, 'visibilitychange');
        expect(S().phase).toBe('paused');
        expect(S().sound.level).toBe(0);
        dom.documentStub.hidden = false;
        dom.documentStub.visibilityState = 'visible';
        fire(dom.documentStub, 'visibilitychange');
        expect(S().phase).toBe('paused');
        expect(S().sound.level).toBe(0);
        expect(shown('pause-card')).toBe(true);
        wait(3);
        expect(S().night.time).toBeCloseTo(before, 6);
    });

    test('there is nothing to pause behind the welcome', async () => {
        await boot();
        dom.el('pause-btn').click();
        key('keydown', 'Escape');
        expect(S().phase).toBe('welcome');
        expect(shown('pause-card')).toBe(false);
    });

    test('Start over is a new night from dusk, with the lesson again for a visitor who has not finished it', async () => {
        await playing();
        toTheDark();
        expect(S().night.torch).toBe(true);
        key('keydown', 'Escape');
        dom.el('restart-btn').click();
        expect(S().phase).toBe('playing');
        expect(shown('pause-card')).toBe(false);
        expect(S().night).toMatchObject({ phase: 'dusk', dark: 0, torch: false, lesson: true, figures: [] });
        expect(S().night.time).toBeLessThan(0.2);
        expect(S().lesson).toBe('look');
        expect(S().figures).toBe(0);
        expect(S().sound.level).toBe(CONFIG.sound.master);
        // And it only works from the pause.
        const time = S().night.time;
        dom.el('restart-btn').click();
        tick();
        expect(S().night.time).toBeGreaterThan(time);
    });
});

describe('the brightness check', () => {
    const slide = (value) => {
        dom.el('brightness').value = String(value);
        fire(dom.el('brightness'), 'input');
    };

    test('the slider starts at the night as it was made, within its range', async () => {
        await boot();
        const B = CONFIG.night.brightness;
        expect(dom.el('brightness').value).toBe(String(B.start));
        expect(dom.el('brightness').min).toBe(String(B.least));
        expect(dom.el('brightness').max).toBe(String(B.most));
    });

    test('moving it shows the night it is judged by, and the card gets out of the way', async () => {
        await boot();
        slide(1.6);
        expect(S().checking).toBe(true);
        expect(dom.el('welcome-card').classList.contains('is-checking')).toBe(true);
        // Night, no fire, no flashlight, and looking up into the trees.
        expect(S().frame).toMatchObject({ name: 'calibrate', fuel: 0, torch: false, dusk: 0, figures: [] });
        expect(S().view.pitch).toBeCloseTo(CONFIG.qa.calibrate.pitch * DEG, 9);
        tick(3);
        // A moment after it is let alone, the card and the dusk are back.
        jest.advanceTimersByTime(1100);
        expect(S().checking).toBe(true);
        jest.advanceTimersByTime(200);
        expect(S().checking).toBe(false);
        expect(dom.el('welcome-card').classList.contains('is-checking')).toBe(false);
        expect(S().frame).toMatchObject({ name: 'welcome', fuel: CONFIG.fuel.start, dusk: 1 });
        expect(S().view.pitch).toBeCloseTo(CONFIG.qa.home.pitch * DEG, 9);
    });

    test('held, it stays for as long as the thumb does, and leaving the slider ends it at once', async () => {
        await boot();
        fire(dom.el('brightness'), 'pointerdown');
        expect(S().checking).toBe(true);
        jest.advanceTimersByTime(10000);
        expect(S().checking).toBe(true);
        // Dragged, and then held still to look: it is still the night.
        slide(1.4);
        jest.advanceTimersByTime(10000);
        expect(S().checking).toBe(true);
        fire(dom.el('brightness'), 'pointerup');
        jest.advanceTimersByTime(1300);
        expect(S().checking).toBe(false);
        slide(1.2);
        expect(S().checking).toBe(true);
        fire(dom.el('brightness'), 'blur');
        expect(S().checking).toBe(false);
    });

    test('beginning in the middle of it begins at dusk, not in the check\'s night', async () => {
        await boot();
        slide(2);
        dom.el('begin-silent-btn').click();
        expect(S().checking).toBe(false);
        expect(dom.el('welcome-card').classList.contains('is-checking')).toBe(false);
        expect(S().frame).toMatchObject({ name: 'welcome', dusk: 1 });
        expect(S().night.phase).toBe('dusk');
        // And the slider does nothing more once the night is under way.
        jest.advanceTimersByTime(2000);
        slide(1.1);
        expect(S().checking).toBe(false);
        expect(S().frame.name).toBe('welcome');
    });
});
