// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * A night, played (www/nightmare/js/main.js, TASKS N3 and N4), under the
 * DOM and THREE stubs with a recording AudioContext.
 *
 * THIS IS THE NIGHT AS A STRANGER MEETS IT, start to finish: the welcome,
 * its one button and the three ways to listen, the lesson line by line, the fall of the light,
 * the first figure found, held and let go, the pause, and both of the ways
 * it ends. What each rule does is held in its own suite. What is held here
 * is that the page puts them together in the right order and says the
 * right words at each moment, with sound and without.
 *
 * AND THAT WHAT THE PAGE ASKS FOR CAN BE DONE FROM WHERE THE VISITOR IS.
 * At N3 every test here turned the view to the fire's exact bearing before
 * holding the action, and pressed its keys on the page's body. A visitor
 * holds the action from the view the night opens on, with the focus still
 * on the button they began with (Steve, 2026-12-13: "nothing happens when
 * I hold or click"). Both are tests here now.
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
const { clearOf } = await import('../www/nightmare/js/postcard.js');

const W = CONFIG.words;
const DEG = Math.PI / 180;
/**
 * THE FRIGHT (2026-12-20) IS ON IN THESE NIGHTS, as it is for a visitor: a
 * flashlight that fails the first time it finds one of them, one that runs,
 * one that fights the light it is burned by, and the night's set pieces. A
 * test of something older that the fright would walk into the middle of (a
 * figure held and counted on to stand where it stood) asks a local address
 * for a night without those four, and says so by adding this.
 */
const QUIET = '&falter=off&rush=off&pieces=off&strain=off';
/** The five things about the fright a visitor is told once each, not yet told. */
const UNMET = { metFalter: false, metRun: false, metBlackout: false, metFight: false, metFar: false };
const REACH = CONFIG.watch.stare.reach;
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

/** Boot the page. A local address may fix the night's seed, and `storage`
 *  is what this browser kept from a visit before. */
async function boot({ hostname = 'localhost', search = '?seed=47', touch = false, lockable = false, still = false, storage = null } = {}) {
    installThree();
    dom = installDom();
    for (const [name, value] of Object.entries(storage || {})) globalThis.localStorage.setItem(name, value);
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
/** Wait until `done()` or fail: at most `seconds`. `each` is something to
 *  do before every frame of the wait (keep the view on one of them). */
const until = (done, seconds, what, each = null) => {
    for (let i = 0; i < Math.ceil(seconds / FRAME); i++) {
        if (done()) return;
        if (each) each();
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
/** Get a night to the dark by the only road there is now: wait. (Until
 *  2026-12-20's evening a first night waited at dusk for a visitor to turn
 *  and to put a log on. The night falls by itself now, for everybody.) */
function toTheDark() {
    until(() => S().night.phase === 'dark', CONFIG.dusk.short + CONFIG.dusk.fall + 1, 'the light went');
}
/** What this browser has kept, read back as the store wrote it. */
const kept = (name) => {
    const raw = globalThis.localStorage.getItem(CONFIG.storage[name]);
    try { return JSON.parse(raw); } catch (e) { return raw; }
};
const hourOf = (h, m = 0) => (h < 12 ? h + 24 : h) * 60 + m;
/** How much of the ring on one of them is still undrawn, of 226.2. */
const ringLeft = () => Number(dom.el('stare-arc').getAttribute('stroke-dashoffset'));
/** Tick a box, or choose a radio button, as a press would. */
const choose = (id, on = true) => {
    dom.el(id).checked = on;
    fire(dom.el(id), 'change');
};
/** Begin a night as a visitor does: say how to listen on the welcome's
 *  sound row ('speakers', 'headphones' or 'none'), and press the one
 *  button. Most nights here are silent, which is quickest. */
const beginWith = (sound) => {
    choose(`sound-${sound}`);
    dom.el('begin-btn').click();
};

describe('beginning', () => {
    // Steve, 2026-12-20: "we need to assume that any user that shows up to
    // play has a very short attention span and we need to make things as
    // easy as possible." The card had three buttons to begin with, and the
    // filled one was for headphones, which most visitors are not wearing.
    test('ONE BUTTON, AND NOTHING TO CHOOSE FIRST: Begin, pressed on the card as it opens, is a night with sound for speakers', async () => {
        await boot();
        // The visitor is put on it, and the row under it is already chosen.
        expect(dom.el('begin-btn').focused).toBe(true);
        expect(S().soundChosen).toBe('speakers');
        expect(['speakers', 'headphones', 'none'].map((sound) => dom.el(`sound-${sound}`).checked)).toEqual([true, false, false]);
        // Nothing has made a sound, or could.
        expect(dom.audio.contexts).toHaveLength(0);
        dom.el('begin-btn').click();
        expect(dom.audio.contexts).toHaveLength(1);
        expect(S()).toMatchObject({ phase: 'playing', mode: 'speakers' });
        expect(S().sound).toMatchObject({ mode: 'speakers', on: true, built: true, fire: 'stereo' });
        expect(S().night).toMatchObject({ phase: 'dusk', level: 'easy', lesson: true });
        expect(shown('welcome-card')).toBe(false);
    });

    test('HOW TO LISTEN IS ONE OF THREE, under the button, and it is never kept', async () => {
        await boot();
        choose('sound-headphones');
        expect(S().soundChosen).toBe('headphones');
        // One of three: choosing one lets go of the others.
        expect(['speakers', 'headphones', 'none'].map((sound) => dom.el(`sound-${sound}`).checked)).toEqual([false, true, false]);
        choose('sound-none');
        expect(['speakers', 'headphones', 'none'].map((sound) => dom.el(`sound-${sound}`).checked)).toEqual([false, false, true]);
        // Choosing makes no sound, and nothing is written down
        // (www/privacy.html: "How you chose to listen is never kept").
        expect(dom.audio.contexts).toHaveLength(0);
        for (const name of Object.values(CONFIG.storage)) expect(globalThis.localStorage.getItem(name)).toBe(null);
        // So the next visit is speakers again.
        await boot();
        expect(S().soundChosen).toBe('speakers');
        expect(dom.el('sound-speakers').checked).toBe(true);
    });

    test('with headphones: the sound is made at that press, the fire is placed, and the night begins at dusk', async () => {
        await boot();
        expect(dom.audio.contexts).toHaveLength(0);
        choose('sound-headphones');
        expect(dom.audio.contexts).toHaveLength(0);
        dom.el('begin-btn').click();
        expect(dom.audio.contexts).toHaveLength(1);
        expect(S()).toMatchObject({ phase: 'playing', mode: 'headphones' });
        expect(S().sound).toMatchObject({ mode: 'headphones', on: true, built: true, fire: 'placed' });
        expect(shown('welcome-card')).toBe(false);
        expect(shown('night-hud')).toBe(true);
        expect(S().night).toMatchObject({ phase: 'dusk', dark: 0, torch: true, seed: 47, lesson: true, level: 'easy', fuel: CONFIG.fuel.start, logs: CONFIG.levels.easy.logs, figures: [] });
        // NOBODY IS OUT THERE, walking or standing (Steve, 2026-12-19).
        expect(S().figures).toBe(0);
        tick();
        // The fire is heard as low as it is.
        expect(S().sound.bed.fire).toBeGreaterThan(0);
        expect(S().sound.bed.fire).toBeLessThan(CONFIG.sound.bed.fire.full);
    });

    test('with speakers: the same night, left and right', async () => {
        await boot();
        beginWith('speakers');
        expect(S().sound).toMatchObject({ mode: 'speakers', on: true, fire: 'stereo' });
        expect(dom.audio.nodes.filter((node) => node.kind === 'panner3d')).toHaveLength(0);
        expect(S().phase).toBe('playing');
    });

    test('without sound: the same night, and no audio context ever', async () => {
        await boot();
        beginWith('none');
        expect(S()).toMatchObject({ phase: 'playing', mode: 'none' });
        toTheDark();
        // (The first of them is walking inside two seconds of the dark,
        // and the second is a quarter of a minute behind it.)
        wait(8);
        expect(dom.audio.contexts).toHaveLength(0);
        expect(S().night.figures).toHaveLength(1);
    });

    test('a desktop is asked for its mouse by the press, and a phone never is', async () => {
        await boot({ lockable: true });
        expect(dom.asked).toBe(0);
        beginWith('none');
        expect(dom.asked).toBe(1);
        await boot({ lockable: true, touch: true });
        beginWith('none');
        expect(dom.asked).toBe(0);
        expect(dom.documentStub.body.classList.contains('is-touch')).toBe(true);
    });

    test('a visitor\'s address cannot fix the seed or skip the lesson', async () => {
        await boot({ hostname: 'www.scenexp.com', search: '?seed=47&lesson=off' });
        beginWith('none');
        expect(S().night.seed).not.toBe(47);
        expect(S().night.lesson).toBe(true);
        expect(S().lesson).toBe('look');
    });
});

describe('THE LESSON, START TO FINISH, as a visitor with the keys alone meets it', () => {
    test('THE NIGHT FALLS AT ONCE AND THE LESSON IS GIVEN IN THE DARK: look, listen, the rule and the flashlight failing, BURN IT, the leaves, what the fire is for, a log, a stick', async () => {
        // Steve, 2026-12-20, evening: "We need to optimize the game for
        // people with no attention span." Until then a first night waited
        // at dusk for a visitor to turn round and to feed the fire, and it
        // was half a minute before anything walked.
        await boot();
        beginWith('none');
        tick();
        let since = FRAME;
        const pass = (seconds) => { wait(seconds); since += Math.ceil(seconds / FRAME) * FRAME; };
        const untilIt = (done, seconds, what) => {
            for (let i = 0; i < Math.ceil(seconds / FRAME) && !done(); i++) { step(); since += FRAME; }
            expect(`${what}: ${done()}`).toBe(`${what}: true`);
        };

        // 1. Looking.
        expect(S().prompt).toBe(W.look.keys);
        expect(dom.el('look-hint').textContent).toBe(W.look.keys);
        expect(shown('look-hint')).toBe(true);
        expect(S().night.phase).toBe('dusk');
        key('keydown', 'ArrowRight');
        pass(0.4);
        expect(S().lesson).toBe('look');
        untilIt(() => S().lesson === 'listen', 5, 'a turn of the head is learned');
        key('keyup', 'ArrowRight');
        expect(S().turned).toBeGreaterThanOrEqual(CONFIG.lesson.turn);
        // 2. "Listen", said while there is still nothing to hear: it is the
        //    line that is up when the first of them walks.
        expect(S().prompt).toBe(W.listen);
        expect(W.listen).toBe('Listen. Something is out there. Find it with your light.');
        expect(S().night.figures).toHaveLength(0);

        // 3. THE LIGHT GOES BY ITSELF. Nothing was fed and nothing is
        //    waited for. The flashlight is on as it has been all along,
        //    and the hour's chip says it is dusk.
        untilIt(() => S().night.phase === 'falling', CONFIG.dusk.short, 'the light began to go');
        expect(S().night.logs).toBe(CONFIG.levels.easy.logs);
        pass(CONFIG.dusk.fall / 2);
        expect(S().night.dark).toBeGreaterThan(0.3);
        expect(S().night.dark).toBeLessThan(0.75);
        expect(S().night.torch).toBe(true);
        expect(shown('clock')).toBe(true);
        expect(dom.el('clock').textContent).toBe('Dusk');
        expect(dom.el('clock').style.getPropertyValue('--nm-night')).toBe('0.000');
        untilIt(() => S().night.phase === 'dark', CONFIG.dusk.fall, 'the light went');
        expect(S().night).toMatchObject({ phase: 'dark', dark: 1, torch: true });
        expect(S().status).toBe(W.status.dark);
        expect(W.status.dark).toBe('Night has fallen.');
        tick();
        since += FRAME;
        expect(shown('clock')).toBe(true);
        expect(dom.el('clock').textContent).toBe('10:00 p.m.');

        // 4. Their knock, from far off, and THE FIRST OF THEM WITH IT: it
        //    is walking in the leaves inside eight seconds of Begin, just
        //    outside the picture, to one side.
        untilIt(() => S().night.figures.length === 1, CONFIG.levels.easy.arrivals[0] + 1, 'the first of them came');
        expect(since).toBeLessThan(8.5);
        expect(S().figures).toBe(1);
        const yaw = main.__test__.look().state.yaw;
        const off = Math.abs(Math.atan2(Math.sin(Math.atan2(figure().x, -figure().z) - yaw), Math.cos(Math.atan2(figure().x, -figure().z) - yaw)));
        expect(off).toBeGreaterThanOrEqual(CONFIG.watch.beside[0] - 1e-9);
        expect(off).toBeLessThanOrEqual(CONFIG.watch.beside[1] + 1e-9);
        // The line still says to listen, and a caption says where.
        untilIt(() => /^Leaves crunch/.test(S().caption), 3, 'its step was captioned');
        expect(S().prompt).toBe(W.listen);
        expect(S().caption).toMatch(/^Leaves crunch, to your (left|right)\.$/);
        const side = ['left', 'right'].find((name) => Number(dom.el(`glint-${name}`).style.getPropertyValue('--nm-glint')) > 0.1);
        expect(side).toBeDefined();

        // 5. Found. "It cannot move while your light is on it."
        aimAtFigure();
        tick(2);
        expect(figure().held).toBe(true);
        expect(S().lesson).toBe('rule');
        expect(S().prompt).toBe('It cannot move while your light is on it.');
        const stood = { ...figure() };
        const from = Math.hypot(stood.x, stood.z);
        expect(from).toBeGreaterThan(REACH);
        // Out there the light only holds it: there is no ring on it, and
        // nothing to hold yet.
        expect(figure().will).toBe(1);
        expect(shown('stare-ring')).toBe(false);

        // 6. AND THEN THE FLASHLIGHT FAILS (2026-12-20), with that line
        //    still up. The first time one of them is found, on every
        //    night: the light goes out three times, and in each dark it
        //    RUNS. Nobody is told to look away and look back any more:
        //    they are shown what happens.
        until(() => S().night.piece === 'falter', 1, 'the flashlight began to fail');
        expect(S().status).toBe(W.status.falter);
        expect(W.status.falter).toBe('Your flashlight is failing.');
        let was = { ...figure() };
        let lit = S().night.torch;
        // (The first dark may have begun on the very frame it was noticed.)
        let darks = lit ? 0 : 1;
        for (let i = 0; i < 5 / FRAME && S().night.piece === 'falter'; i++) {
            step();
            const now = figure();
            // IT IS NEVER SEEN TO MOVE: a frame it stepped in began or
            // ended with the flashlight out. (The rule itself is held a
            // step at a time in tests/nightmare-scares.)
            if (now.steps !== was.steps) expect(lit === false || S().night.torch === false).toBe(true);
            if (lit && !S().night.torch) darks += 1;
            lit = S().night.torch;
            was = { ...now };
            // The lesson's line stays where it was through all of it.
            if (S().night.piece === 'falter') expect(S().prompt).toBe('It cannot move while your light is on it.');
        }
        expect(darks).toBe(CONFIG.scare.falter.gaps);
        // The light is back, and it is a great deal nearer: inside where
        // the flashlight can burn it, and no nearer than a run ends.
        expect(S().night).toMatchObject({ piece: null, torch: true });
        const near = Math.hypot(figure().x, figure().z);
        expect(near).toBeLessThan(from - 4);
        expect(near).toBeLessThan(REACH);
        expect(near).toBeGreaterThanOrEqual(CONFIG.scare.rush.stop - 0.01);
        expect(figure().steps).toBeGreaterThanOrEqual(stood.steps + 6);
        // That it fails is not explained twice: the lesson was the telling.
        expect(S().notice).not.toBe(W.tips.falter);
        expect(kept('settings')).toMatchObject({ taught: false, metFalter: true });

        // 7. WHAT TO DO ABOUT IT (Steve, 2026-12-13: "there just isn't
        //    much for the user to do", and 2026-12-20: "It just doesn't
        //    feel interactive enough"), said the moment the light is
        //    steady: BURN IT.
        aimAtFigure();
        tick(2);
        expect(S().lesson).toBe('press');
        expect(S().prompt).toBe('Now burn it. Keep your light on it and hold Space or the mouse button.');
        // A RING IS ON IT BEFORE ANYTHING IS HELD, empty, with what to do
        // under it, and the light alone costs it nothing however long.
        expect(shown('stare-ring')).toBe(true);
        expect(dom.el('stare-ring').classList.contains('is-idle')).toBe(true);
        expect(dom.el('stare-label').textContent).toBe('Hold to burn');
        expect(ringLeft()).toBeCloseTo(226.2, 1);
        pass(1);
        expect(figure().will).toBe(1);
        expect(S().night.hold).toBe(null);
        expect(S().night.focus).toBe(0);
        // The ring is on the figure, which is in the middle of the view.
        expect(parseFloat(dom.el('stare-ring').style.getPropertyValue('--nm-ring-x'))).toBeGreaterThan(40);
        expect(parseFloat(dom.el('stare-ring').style.getPropertyValue('--nm-ring-x'))).toBeLessThan(60);
        // HELD, the beam draws in, the ring begins to close and says to
        // keep on.
        key('keydown', 'Space');
        pass(0.3);
        expect(S().night.hold).toBe('burn');
        expect(S().night.focus).toBeGreaterThan(0.5);
        expect(figure().will).toBeLessThan(1);
        expect(shown('stare-ring')).toBe(true);
        expect(dom.el('stare-ring').classList.contains('is-idle')).toBe(false);
        expect(dom.el('stare-label').textContent).toBe('Keep holding');
        expect(ringLeft()).toBeLessThan(226.2);
        // No log goes on for it: the view is not on the fire.
        expect(S().night.feed).toBe(0);
        // IT GOES UP, where it stands, and is gone at once. (It fights the
        // light on the way, and may be nearer for it: tests/nightmare-
        // scares.)
        until(() => S().night.figures.length === 0, 6, 'it went up in flames', () => { if (figure()) aimAtFigure(); });
        key('keyup', 'Space');
        expect(S().status).toBe(W.status.burst);
        expect(W.status.burst).toBe('It has gone up in flames.');
        expect(S().lesson).toBe('leaves');
        expect(S().prompt).toBe('It will come back. Listen for the leaves. That is how you will find them.');
        tick();
        expect(shown('stare-ring')).toBe(false);
        expect(dom.el('stare-label').textContent).toBe('');
        expect(S().night.logs).toBe(CONFIG.levels.easy.logs);
        expect(S().taught).toBe(false);
        // (All that is kept so far is that the flashlight has been seen to fail.)
        expect(kept('settings')).toMatchObject({ taught: false, metFalter: true, metFight: false });

        // 8. AND WHAT THE FIRE IS FOR, in the quiet after it. Two lines.
        //    (The view goes to the fire, where the next thing to do is.)
        aimAtFire();
        wait(CONFIG.lesson.lineFor + 0.2);
        expect(S().prompt).toBe('Your fire stops them too. They cannot step into its light, on any side.');
        expect(dom.el('look-hint').textContent).toBe(S().prompt);
        wait(CONFIG.lesson.lineFor + 0.2);
        expect(S().prompt).toBe('It burns down, and its light shrinks. Keep it fed, or they come in with the dark.');
        // AND IT DID COME BACK, as the line said, inside ten seconds.
        expect(S().night.figures.length).toBeGreaterThanOrEqual(1);

        // 9. Feeding, which is honest: the fire is low.
        wait(CONFIG.lesson.lineFor + 0.2);
        expect(S().lesson).toBe('feed');
        expect(S().prompt).toBe(W.feed.desktop);
        expect(S().night.fuel).toBeLessThan(0.5);
        // Holding the action with the fire behind them puts no log on, AND
        // SAYS WHY: at N3 the line did not change and nothing else did.
        aim(Math.PI * 0.8, 0.9);
        tick();
        expect(shown('feed-ring')).toBe(false);
        key('keydown', 'Space');
        wait(1.5);
        expect(S().night.logs).toBe(CONFIG.levels.easy.logs);
        expect(shown('feed-ring')).toBe(false);
        expect(S().prompt).toBe(W.feed.aim);
        expect(dom.el('look-hint').textContent).toBe(W.feed.aim);
        key('keyup', 'Space');
        tick();
        expect(S().prompt).toBe(W.feed.desktop);
        // Facing it, the ring is on the fire before anything is held.
        aimAtFire();
        tick();
        expect(shown('feed-ring')).toBe(true);
        expect(dom.el('feed-ring').classList.contains('is-idle')).toBe(true);
        expect(dom.el('feed-ring').style.getPropertyValue('--nm-feed')).toBe('0.000');
        key('keydown', 'Space');
        wait(1);
        // The ring is filling, and it is the fire's: nothing is burned.
        expect(S().night.hold).toBe('feed');
        expect(shown('feed-ring')).toBe(true);
        expect(Number(dom.el('feed-ring').style.getPropertyValue('--nm-feed'))).toBeGreaterThan(0.4);
        expect(S().night.feed).toBeGreaterThan(0.4);
        until(() => S().night.logs === CONFIG.levels.easy.logs - 1, 2, 'a log went on');
        key('keyup', 'Space');
        expect(S().status).toBe(W.status.fed);
        expect(dom.el('status-line').textContent).toBe(W.status.fed);
        tick();
        expect(shown('feed-ring')).toBe(false);

        // 10. And the stick, which is paid for out of the fire. Thrown,
        //    the line is done, and then there are no more words.
        expect(S().lesson).toBe('throw');
        expect(S().prompt).toBe('Press E or right-click to throw a burning stick. Thrown at one, it burns it.');
        expect(S().taught).toBe(false);
        const before = S().night.fuel;
        aim(0.6, -0.15);
        key('keydown', 'KeyE');
        key('keyup', 'KeyE');
        tick();
        expect(S().night.brands).toHaveLength(1);
        expect(S().night.fuel).toBeLessThan(before - CONFIG.brand.cost + 0.01);
        expect(S().prompt).toBe('');
        expect(S().lesson).toBe('done');
        expect(S().taught).toBe(true);
        expect(shown('look-hint')).toBe(false);
        // And it is kept: the next night, and the next visit, begin without it.
        expect(kept('settings').taught).toBe(true);
        // THE WHOLE OF IT WAS HAD INSIDE THE GRACE: nobody had hold of a
        // visitor who was still reading.
        expect(S().night.grabs).toBe(0);
        expect(S().night.phase).toBe('dark');
    });

    test('the words for looking are for what is in the hand: a mouse that is theirs, or a finger', async () => {
        await boot({ lockable: true });
        beginWith('none');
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
        beginWith('none');
        tick();
        expect(S().prompt).toBe(W.look.touch);
        until(() => S().lesson === 'listen', CONFIG.lesson.lookFor + 1, 'the look line gave up');
        expect(S().prompt).toBe(W.listen);
        // AND WHAT TO HOLD IS WHAT A THUMB HAS: found, and the flashlight
        // steady again, it is told of the button and not of a key.
        toTheDark();
        until(() => S().night.figures.length === 1, 4, 'the first of them came');
        until(() => S().lesson === 'press', 8, 'it was found, and the flashlight failed and came back', () => { if (figure()) aimAtFigure(); });
        expect(S().prompt).toBe(W.press.touch);
        expect(W.press.touch).toBe('Now burn it. Keep your light on it and hold the fire button.');
    });

    test('a visitor who does nothing at all still gets the night, as soon as anyone does, and every line of the lesson goes by', async () => {
        await boot();
        beginWith('none');
        until(() => S().night.phase === 'falling', CONFIG.dusk.short + 0.2, 'night fell anyway');
        expect(S().night.logs).toBe(CONFIG.levels.easy.logs);
        until(() => S().night.phase === 'dark', CONFIG.dusk.fall + 0.2, 'the light went');
        // NOBODY IS HELD AT A LINE FOR EVER: looking gives up, and then
        // listening does.
        expect(S().lesson).toBe('listen');
        const T = CONFIG.lesson;
        expect(T.lookFor + T.listenFor).toBeLessThan(CONFIG.grace.seconds);
    });
});

describe('FEEDING THE FIRE, AS A VISITOR DOES IT (Steve, 2026-12-13: "nothing happens when I hold or click")', () => {
    const ring = (name) => dom.el('feed-ring').style.getPropertyValue(name);

    test('FROM THE VIEW THE NIGHT OPENS ON, WITHOUT TURNING: hold Space, and a log goes on', async () => {
        await boot({ search: '?seed=47&lesson=off' });
        beginWith('none');
        tick();
        // Nobody has touched the view. It is the one the card was over.
        expect(S().view.yaw).toBeCloseTo(CONFIG.qa.home.yaw * DEG, 9);
        expect(S().view.pitch).toBeCloseTo(CONFIG.qa.home.pitch * DEG, 9);
        key('keydown', 'Space');
        wait(1);
        expect(S().night.feed).toBeGreaterThan(0.4);
        until(() => S().night.logs === CONFIG.levels.easy.logs - 1, CONFIG.fuel.feed.seconds, 'a log went on');
        key('keyup', 'Space');
        expect(S().night.fuel).toBeGreaterThan(CONFIG.fuel.start + 0.25);
        expect(S().status).toBe(W.status.fed);
    });

    test('and with the mouse button, held on the view', async () => {
        await boot({ search: '?seed=47&lesson=off', lockable: true });
        beginWith('none');
        lock();
        tick();
        fire(dom.el('game-canvas'), 'mousedown', { button: 0 });
        until(() => S().night.logs === CONFIG.levels.easy.logs - 1, CONFIG.fuel.feed.seconds + 0.3, 'a log went on');
        fire(dom.documentStub, 'mouseup', { button: 0 });
    });

    test('THE RING IS ON THE FIRE BEFORE ANYTHING IS HELD, where the fire is in the view, and goes when the view leaves it', async () => {
        await boot({ search: '?seed=47&lesson=off' });
        beginWith('none');
        tick();
        expect(shown('feed-ring')).toBe(true);
        expect(dom.el('feed-ring').classList.contains('is-idle')).toBe(true);
        expect(ring('--nm-feed')).toBe('0.000');
        // Dead ahead, in the lower half of the picture: where the fire is drawn.
        expect(ring('--nm-ring-x')).toBe('50.00%');
        const down = Number(ring('--nm-ring-y').replace('%', ''));
        expect(down).toBeGreaterThan(55);
        expect(down).toBeLessThan(80);
        // Turned a little, the ring goes with the fire across the picture.
        aim(10 * DEG, CONFIG.qa.home.pitch * DEG);
        tick();
        expect(shown('feed-ring')).toBe(true);
        expect(Number(ring('--nm-ring-x').replace('%', ''))).toBeLessThan(45);
        // Turned away, there is nothing to offer.
        aim(90 * DEG, 0);
        tick();
        expect(shown('feed-ring')).toBe(false);
        aim(0, CONFIG.qa.home.pitch * DEG);
        tick();
        expect(shown('feed-ring')).toBe(true);
    });

    // Steve, 2026-12-13: "could we have a little round progress bar that
    // appears so the user knows how long they need to hold".
    test('THE DIAL SAYS HOW LONG TO HOLD: its arc goes round once with the log, and the word under it changes', async () => {
        const { ARC_ROUND } = await import('../www/nightmare/js/hud.js');
        await boot({ search: '?seed=47&lesson=off' });
        beginWith('none');
        tick();
        const left = () => Number(dom.el('feed-arc').getAttribute('stroke-dashoffset'));
        const label = () => dom.el('feed-label').textContent;
        // Offered: empty, and it says what to do.
        expect(shown('feed-ring')).toBe(true);
        expect(left()).toBeCloseTo(ARC_ROUND, 1);
        expect(label()).toBe(W.feed.ring.idle);
        expect(label()).toBe('Hold to add a log');
        // Held: half the hold is half the circle, and it says to keep on.
        key('keydown', 'Space');
        wait(CONFIG.fuel.feed.seconds / 2);
        expect(label()).toBe('Keep holding');
        expect(left()).toBeGreaterThan(ARC_ROUND * 0.4);
        expect(left()).toBeLessThan(ARC_ROUND * 0.6);
        wait(CONFIG.fuel.feed.seconds * 0.35);
        expect(left()).toBeLessThan(ARC_ROUND * 0.25);
        expect(left()).toBeGreaterThan(0);
        expect(S().night.logs).toBe(CONFIG.levels.easy.logs);
        // Round once, and the log is on: the hold is as long as the arc.
        until(() => S().night.logs === CONFIG.levels.easy.logs - 1, CONFIG.fuel.feed.seconds * 0.2 + 0.1, 'a log went on');
        key('keyup', 'Space');
        tick();
        // The fire has no room for another yet, so the dial has gone,
        // and its word with it.
        expect(shown('feed-ring')).toBe(false);
        expect(label()).toBe('');
        // LET GO EARLY, IT EMPTIES: a hold cut short puts nothing on.
        await boot({ search: '?seed=47&lesson=off' });
        beginWith('none');
        tick();
        key('keydown', 'Space');
        wait(CONFIG.fuel.feed.seconds / 2);
        key('keyup', 'Space');
        wait(0.5);
        expect(S().night.logs).toBe(CONFIG.levels.easy.logs);
        expect(left()).toBeCloseTo(ARC_ROUND, 1);
        expect(label()).toBe('Hold to add a log');
    });

    test('a fire with no room for a whole log is not offered one, and still takes one if it is given', async () => {
        await boot({ search: '?seed=47&lesson=off&fuel=0.9' });
        beginWith('none');
        tick();
        expect(shown('feed-ring')).toBe(false);
        key('keydown', 'Space');
        wait(1);
        // Held, it fills where the visitor can see it.
        expect(shown('feed-ring')).toBe(true);
        expect(dom.el('feed-ring').classList.contains('is-idle')).toBe(false);
        until(() => S().night.logs === CONFIG.levels.easy.logs - 1, CONFIG.fuel.feed.seconds, 'a log went on');
        key('keyup', 'Space');
        expect(S().night.fuel).toBeGreaterThan(0.99);
    });

    test('while looking is still being taught, the ring waits its turn: one thing at a time', async () => {
        await boot();
        beginWith('none');
        tick();
        expect(S().lesson).toBe('look');
        expect(shown('feed-ring')).toBe(false);
        // But a visitor who knows what to do is not stopped from doing it.
        key('keydown', 'Space');
        until(() => S().night.logs === CONFIG.levels.easy.logs - 1, CONFIG.fuel.feed.seconds + 0.3, 'a log went on');
        key('keyup', 'Space');
    });

    test('THE KEYS ARE THE VIEW\'S ONCE THE CARD HAS GONE: the button that began the night is let go of', async () => {
        // In a browser a pressed button takes the focus and, hidden with
        // its card, may keep it. A key pressed on a button is the button's
        // (look.js), and one pressed inside a dialog is the dialog's. So
        // Space did nothing at the fire, and the arrows did not turn.
        await boot({ search: '?seed=47&lesson=off' });
        choose('sound-none');
        const begin = dom.el('begin-btn');
        const card = { getAttribute: (name) => (name === 'aria-modal' ? 'true' : null), parentElement: null };
        begin.focus();
        expect(begin.focused).toBe(true);
        begin.click();
        expect(begin.focused).toBe(false);
        // A key goes to whatever has the focus, and to the page if nothing does.
        const target = () => (begin.focused ? { tagName: 'BUTTON', parentElement: card, getAttribute: () => null } : dom.documentStub.body);
        tick();
        fire(dom.documentStub, 'keydown', { code: 'Space', target: target() });
        until(() => S().night.logs === CONFIG.levels.easy.logs - 1, CONFIG.fuel.feed.seconds + 0.3, 'a log went on');
        fire(dom.documentStub, 'keyup', { code: 'Space', target: target() });
        const before = S().view.yaw;
        fire(dom.documentStub, 'keydown', { code: 'ArrowRight', target: target() });
        wait(0.5);
        fire(dom.documentStub, 'keyup', { code: 'ArrowRight', target: target() });
        expect(S().view.yaw).toBeGreaterThan(before + 0.2);
    });

    test('and the same after a pause: Resume is let go of too', async () => {
        await boot({ search: '?seed=47&lesson=off' });
        beginWith('none');
        wait(1);
        key('keydown', 'Escape');
        const resume = dom.el('resume-btn');
        // The card puts a visitor on its first button.
        expect(resume.focused).toBe(true);
        resume.click();
        expect(resume.focused).toBe(false);
        expect(S().card).toBe(null);
    });

    test('the pile is the count: a log on the fire is a log off it', async () => {
        await boot({ search: '?seed=47&lesson=off' });
        const pile = () => S().pile;
        expect(pile()).toBe(CONFIG.levels.easy.logs);
        expect(main.__test__.woodsView().logs()).toBe(CONFIG.levels.easy.logs);
        beginWith('none');
        key('keydown', 'Space');
        until(() => S().night.logs === CONFIG.levels.easy.logs - 1, CONFIG.fuel.feed.seconds + 0.3, 'a log went on');
        key('keyup', 'Space');
        expect(pile()).toBe(CONFIG.levels.easy.logs - 1);
    });

    test('WHAT THE FIRE IS DOING IS SAID WHERE IT CAN BE READ (Steve: "what does the fire do?"): low, and a log answers it', async () => {
        await boot({ search: '?seed=47&lesson=off&fuel=0.27' });
        beginWith('none');
        tick();
        expect(S().notice).toBe('');
        expect(shown('notice')).toBe(false);
        until(() => S().notice !== '', 12, 'the fire burned low');
        expect(S().notice).toBe('Your fire is low. Its light is shrinking, and they can come closer.');
        expect(dom.el('notice').textContent).toBe(S().notice);
        expect(shown('notice')).toBe(true);
        // A screen reader is told the same words by the status line, once.
        expect(dom.el('status-line').textContent).toBe(S().notice);
        expect(dom.el('look-hint').textContent).toBe('');
        // It is still there a few seconds on, and a log answers it at
        // once, well inside its own time.
        wait(3);
        expect(shown('notice')).toBe(true);
        aimAtFire();
        key('keydown', 'Space');
        until(() => S().night.logs === CONFIG.levels.easy.logs - 1, CONFIG.fuel.feed.seconds + 0.3, 'a log went on');
        key('keyup', 'Space');
        tick();
        expect(S().notice).toBe('');
        expect(shown('notice')).toBe(false);
        expect(dom.el('notice').textContent).toBe('');
    });

    test('and OUT: what is left to the visitor is said, for its seconds, and then the line goes', async () => {
        await boot({ search: '?seed=47&lesson=off&fuel=0.02' });
        beginWith('none');
        aim(0, 0.6);
        until(() => S().notice === W.status.out, 10, 'the fire went out');
        expect(W.status.out).toBe('Your fire is out. Only your flashlight can stop them now.');
        expect(dom.el('notice').textContent).toBe(W.status.out);
        expect(shown('notice')).toBe(true);
        // For its seconds, and no longer.
        wait(CONFIG.lesson.noticeFor - 1);
        expect(shown('notice')).toBe(true);
        wait(1.3);
        expect(S().notice).toBe('');
        expect(shown('notice')).toBe(false);
        // The night has not ended because the fire did: that takes one of them.
        expect(S().phase).toBe('playing');
    });

    test('it waits its turn behind the lesson\'s line, and a night started over starts without it', async () => {
        await boot({ search: '?seed=47&fuel=0.27' });
        beginWith('none');
        tick();
        expect(S().lesson).toBe('look');
        until(() => S().notice !== '', 12, 'the fire burned low while looking was being taught');
        // One line at a time: the lesson's is up, so the fire's is not.
        expect(S().prompt).toBe(W.look.keys);
        expect(shown('look-hint')).toBe(true);
        expect(shown('notice')).toBe(false);
        expect(dom.el('notice').textContent).toBe('');
        // And its seconds are not spent while it cannot be read. (The
        // lesson has moved on to its next line by then, and that is a line
        // too: to listen, for something that is out there by now.)
        wait(CONFIG.lesson.noticeFor + 1);
        expect(S().lesson).toBe('listen');
        expect(S().prompt).not.toBe('');
        expect(shown('notice')).toBe(false);
        expect(S().notice).toBe(W.status.low);
        // Start over: the new night has a fire of its own.
        key('keydown', 'Escape');
        tick();
        dom.el('restart-btn').click();
        tick();
        expect(S().notice).toBe('');
        expect(shown('notice')).toBe(false);
    });
});

describe('the figure, on the page', () => {
    test('held, it does not move however long the light stays, and let go it comes on (the night as it was: ?stare=off)', async () => {
        await boot({ search: `?seed=47&lesson=off&stare=off${QUIET}` });
        beginWith('none');
        expect(S().lesson).toBe('done');
        expect(S().play).toMatchObject({ stare: false, kinds: true, brands: true });
        until(() => S().night.figures.length === 1 && figure().steps >= 3, 45, 'the first of them is walking');
        expect(S().prompt).toBe('');
        aimAtFigure();
        tick(2);
        expect(figure().held).toBe(true);
        const stood = { ...figure() };
        // (And nothing held does anything to it: on this night nothing burns.)
        key('keydown', 'Space');
        wait(12);
        key('keyup', 'Space');
        expect(figure()).toEqual(stood);
        expect(S().night.hold).toBe(null);
        expect(S().status).not.toBe(W.status.burst);
        // No ring: there is nothing to hold out for.
        expect(shown('stare-ring')).toBe(false);
        aimAwayFromFigure();
        wait(8);
        expect(figure().held).toBe(false);
        expect(figure().steps).toBeGreaterThan(stood.steps + 2);
    });

    test('THE LIGHT ON IT AND THE ACTION HELD, IT BURNS: a ring is offered on it, closes for as long as the hold is kept, and it goes up where it stands and comes again', async () => {
        // (Until 2026-12-20's evening the light alone wore one down, and
        // it turned and walked off. Steve, of that game: "It just doesn't
        // feel interactive enough".)
        await boot({ search: `?seed=47&lesson=off${QUIET}` });
        beginWith('none');
        // LET IN TO WHERE THE FLASHLIGHT CAN BURN IT (`watch.stare.reach`,
        // 2026-12-20): from farther off the light only holds it.
        until(() => S().night.figures.length === 1 && Math.hypot(figure().x, figure().z) < REACH - 0.3, 45, 'the first of them has come inside the reach');
        expect(shown('stare-ring')).toBe(false);
        aimAtFigure();
        tick(2);
        expect(figure().held).toBe(true);
        const stood = { ...figure() };
        // THE RING IS AN OFFER, and the light alone does nothing more than
        // hold it, however long.
        expect(shown('stare-ring')).toBe(true);
        expect(dom.el('stare-ring').classList.contains('is-idle')).toBe(true);
        expect(dom.el('stare-label').textContent).toBe(W.press.ring.idle);
        wait(CONFIG.watch.stare.seconds);
        expect(figure()).toMatchObject({ will: 1, state: 'coming', x: stood.x, z: stood.z });
        expect(ringLeft()).toBeCloseTo(226.2, 1);
        // HELD: the ring closes, for as long as the hold is kept.
        key('keydown', 'Space');
        let last = 226.2;
        let frames = 0;
        // (The next of them may be out there by now. This is the first.)
        const first = () => S().night.figures.find((one) => one.id === 0);
        while (first() && frames < 200) {
            step();
            frames += 1;
            if (!first()) break;
            expect(shown('stare-ring')).toBe(true);
            expect(dom.el('stare-label').textContent).toBe(W.press.ring.filling);
            expect(ringLeft()).toBeLessThan(last);
            last = ringLeft();
            // Not a twitch while it does. (On a night where they fight the
            // light it comes on in each flicker: below, THE FRIGHT.)
            expect([first().x, first().z, first().steps, first().pose, first().state]).toEqual([stood.x, stood.z, stood.steps, stood.pose, 'coming']);
        }
        key('keyup', 'Space');
        // GONE, AT ONCE, WHERE IT STOOD: it did not turn and it did not walk.
        expect(first()).toBeUndefined();
        // Inside the time it takes at the edge of the light: it is nearer,
        // and the beam was drawn in onto it.
        expect(frames * FRAME).toBeLessThan(CONFIG.watch.stare.seconds);
        expect(frames * FRAME).toBeGreaterThan(CONFIG.watch.stare.seconds / CONFIG.watch.stare.most - 0.2);
        expect(S().status).toBe(W.status.burst);
        tick();
        expect(shown('stare-ring')).toBe(false);
        expect(S().night.hold).toBe(null);
        // AND IT COMES AGAIN, whole, in seconds.
        until(() => S().night.figures.some((one) => one.id === 0), CONFIG.watch.stare.rest[1] + 1, 'it came again');
        expect(first()).toMatchObject({ will: 1, state: 'coming' });
        expect(Math.hypot(first().x, first().z)).toBeGreaterThan(REACH);
    });

    test('A HOLD NOT KEPT UP IS A HOLD WASTED: let go part way, the ring is an offer again and it has its will back, and looked away from there is no ring', async () => {
        await boot({ search: `?seed=47&lesson=off${QUIET}` });
        beginWith('none');
        until(() => S().night.figures.length === 1 && Math.hypot(figure().x, figure().z) < REACH - 0.3, 45, 'the first of them has come inside the reach');
        aimAtFigure();
        tick(2);
        key('keydown', 'Space');
        wait(0.6);
        expect(figure().will).toBeLessThan(0.9);
        expect(shown('stare-ring')).toBe(true);
        expect(dom.el('stare-ring').classList.contains('is-idle')).toBe(false);
        const part = ringLeft();
        expect(part).toBeLessThan(226.2);
        // Let go, with the light still on it.
        key('keyup', 'Space');
        tick(2);
        expect(shown('stare-ring')).toBe(true);
        expect(dom.el('stare-ring').classList.contains('is-idle')).toBe(true);
        expect(dom.el('stare-label').textContent).toBe(W.press.ring.idle);
        wait(CONFIG.watch.stare.recover + 0.2);
        expect(figure().will).toBe(1);
        expect(figure().state).toBe('coming');
        expect(ringLeft()).toBeCloseTo(226.2, 1);
        // The light off it, there is nothing to offer.
        aimAwayFromFigure();
        tick(2);
        expect(shown('stare-ring')).toBe(false);
        // AND A HOLD WITH THE LIGHT ELSEWHERE BURNS NOTHING.
        key('keydown', 'Space');
        wait(1);
        key('keyup', 'Space');
        expect(figure().will).toBe(1);
        expect(S().night.hold).not.toBe('burn');
    });

    test('catching it is said to a screen reader, and not over and over', async () => {
        // (With staring off, so the light can be left on it while the line
        // empties: one that gives up is said too, and is another test.)
        await boot({ search: `?seed=47&lesson=off&stare=off${QUIET}` });
        beginWith('none');
        until(() => S().night.figures.length === 1 && figure().steps >= 2, 45, 'the first of them is walking');
        // Past whatever the cues last said: until the line has been empty
        // long enough that the next thing is said at once. (A step heard
        // with the view turned away is said too, and when that falls
        // depends on where this night's first one came from, which moved
        // when they stopped coming from behind the tent, 2026-12-19. A
        // plain wait here was right by luck.)
        aimAwayFromFigure();
        let quiet = false;
        for (let tries = 0; tries < 8 && !quiet; tries++) {
            until(() => S().status === '', 8, 'the line emptied');
            // The line empties 2.5 s after it speaks, and speaks again
            // no sooner than `every` after that.
            wait(CONFIG.cues.every - 2.5 + 0.2);
            quiet = S().status === '';
        }
        expect(quiet).toBe(true);
        aimAtFigure();
        tick(2);
        expect(S().status).toBe(W.status.held);
        // The line empties (or goes to something else that was heard: an
        // owl, a small animal). Then the light flicks off it and on again
        // inside a cue's own interval: caught again, and not said again.
        wait(2.55);
        expect(S().status).not.toBe(W.status.held);
        aimAwayFromFigure();
        tick(2);
        aimAtFigure();
        tick(2);
        // (Still inside the interval, by the page's own clock.)
        expect(2.55 + 4 * FRAME + FRAME).toBeLessThan(CONFIG.cues.every);
        expect(figure().held).toBe(true);
        expect(S().status).not.toBe(W.status.held);
    });

    test('B turns to look behind, toward the side the last sound came from', async () => {
        await boot({ search: '?seed=47&lesson=off', still: true });
        beginWith('none');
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

describe('A BURNING STICK, ON THE PAGE (2026-12-13)', () => {
    const K = CONFIG.brand;
    const lit = () => dom.el('throw-btn').classList.contains('is-ready');
    const throwOne = () => {
        key('keydown', 'KeyE');
        tick();
        key('keyup', 'KeyE');
    };

    test('E THROWS ONE WHERE THE VIEW MEETS THE GROUND: it costs some fire, lands, is said, burns down and is said to have gone out', async () => {
        // (A fire with plenty on it. A stick costs more than it did, and
        // from the fire a night opens with the throw has it burning low
        // by the time the stick is out: that is said first, and the stick
        // going out is not said over it.)
        await boot({ search: '?seed=47&lesson=off&fuel=0.9' });
        beginWith('none');
        tick();
        expect(S().night.brands).toEqual([]);
        // The fire has one to spare, and the button says so.
        expect(lit()).toBe(true);
        expect(shown('throw-btn')).toBe(true);
        aim(0.3, -0.25);
        tick();
        const fuel = S().night.fuel;
        key('keydown', 'KeyE');
        tick();
        expect(S().night.brands).toHaveLength(1);
        expect(S().night.brands[0].landed).toBe(false);
        // What it costs, at the press and not at the landing.
        expect(fuel - S().night.fuel).toBeGreaterThanOrEqual(K.cost - 1e-9);
        expect(fuel - S().night.fuel).toBeLessThan(K.cost + 0.01);
        // ONE PRESS IS ONE STICK, however long the key is down: a held key
        // repeats, and a repeat is not a press.
        for (let i = 0; i < 4; i++) {
            fire(dom.documentStub, 'keydown', { code: 'KeyE', repeat: true, target: dom.documentStub.body });
            tick();
        }
        key('keyup', 'KeyE');
        expect(S().night.brands).toHaveLength(1);
        until(() => S().night.brands[0].landed, K.flight + 0.5, 'it landed');
        expect(S().status).toBe(W.status.thrown);
        // Where the view met the ground, or the nearest clear ground to it.
        const range = Math.max(K.near, Math.min(K.far, CONFIG.seat.eyeHeight / Math.tan(0.25)));
        const stick = S().night.brands[0];
        expect(Math.hypot(stick.x - Math.sin(0.3) * range, stick.z + Math.cos(0.3) * range)).toBeLessThan(1.5);
        expect(Math.hypot(stick.x, stick.z)).toBeGreaterThanOrEqual(K.near - 1e-9);
        expect(stick.left).toBeGreaterThan(0.9);
        // It burns down by itself, and going out is written for the eye too:
        // it may be behind the visitor when it does.
        until(() => S().night.brands.length === 0, K.burn + 2, 'it burned out');
        expect(S().notice).toBe(W.status.spent);
        expect(S().status).toBe(W.status.spent);
        tick();
        expect(dom.el('notice').textContent).toBe(W.status.spent);
        expect(shown('notice')).toBe(true);
    });

    test('NO MORE THAN TWO AT ONCE, and the answer to a third is written where it can be read', async () => {
        await boot({ search: '?seed=47&lesson=off&fuel=1' });
        beginWith('none');
        aim(-0.6, -0.2);
        tick();
        throwOne();
        aim(0.7, -0.2);
        throwOne();
        expect(S().night.brands).toHaveLength(K.most);
        tick();
        // Nothing more to throw just now, and the button is not lit.
        expect(lit()).toBe(false);
        const fuel = S().night.fuel;
        throwOne();
        expect(S().night.brands).toHaveLength(K.most);
        expect(S().notice).toBe(W.status.tooMany);
        expect(S().status).toBe(W.status.tooMany);
        // A stick refused costs nothing.
        expect(fuel - S().night.fuel).toBeLessThan(0.01);
        // One of them burned out, there is room for another.
        until(() => S().night.brands.length < K.most, K.burn + 3, 'one burned out');
        tick();
        expect(lit()).toBe(true);
    });

    test('A FIRE TOO LOW HAS NONE TO SPARE: said, and the fire is left as it was', async () => {
        await boot({ search: `?seed=47&lesson=off&fuel=${K.least - 0.04}` });
        beginWith('none');
        tick();
        expect(lit()).toBe(false);
        const fuel = S().night.fuel;
        aim(0.2, -0.2);
        throwOne();
        expect(S().night.brands).toEqual([]);
        expect(S().notice).toBe(W.status.tooLow);
        expect(S().status).toBe(W.status.tooLow);
        expect(fuel - S().night.fuel).toBeLessThan(0.01);
        // A log on the fire, and there is one to spare again.
        aimAtFire();
        key('keydown', 'Space');
        until(() => S().night.fuel > K.least + 0.1, CONFIG.fuel.feed.seconds + CONFIG.fuel.catch + 2, 'the log caught');
        key('keyup', 'Space');
        tick();
        expect(lit()).toBe(true);
    });

    test('the right mouse button throws one too, once the mouse is the view\'s, and it is not a menu', async () => {
        await boot({ search: '?seed=47&lesson=off&fuel=1', lockable: true });
        beginWith('none');
        aim(0.4, -0.2);
        tick();
        // Before the mouse is theirs a click on the view is how to take it.
        fire(dom.el('game-canvas'), 'mousedown', { button: 2 });
        tick();
        expect(S().night.brands).toEqual([]);
        lock();
        fire(dom.el('game-canvas'), 'mousedown', { button: 2 });
        tick();
        expect(S().night.brands).toHaveLength(1);
        expect(fire(dom.el('game-canvas'), 'contextmenu').defaultPrevented).toBe(true);
        // And it is not the hold that feeds the fire.
        expect(S().night.feed).toBe(0);
    });

    test('on a phone it is the smaller button under the right thumb', async () => {
        await boot({ search: '?seed=47&lesson=off&fuel=1', touch: true });
        beginWith('none');
        aim(-0.4, -0.2);
        tick();
        expect(shown('throw-btn')).toBe(true);
        dom.el('throw-btn').click();
        tick();
        expect(S().night.brands).toHaveLength(1);
        // Behind a card it does nothing: the night is stopped.
        key('keydown', 'Escape');
        key('keyup', 'Escape');
        dom.el('throw-btn').click();
        tick();
        expect(S().night.brands).toHaveLength(1);
    });

    test('IT IS LIGHT, BY THE RULE: one of them walking in stops at the edge of it with the flashlight nowhere near', async () => {
        await boot({ search: '?seed=47&lesson=off&fuel=1&stare=off' });
        beginWith('none');
        // Walking, and come near enough that a stick can be thrown that far:
        // from where it begins, the farthest throw there is can land well
        // short of its light reaching it.
        until(() => S().night.figures.length === 1 && figure().steps >= 4 && Math.hypot(figure().x, figure().z) < K.far + 2, 45, 'the first of them is walking, within a throw');
        // Thrown at its feet, a little short of it, with the view then
        // turned right away.
        const range = Math.hypot(figure().x, figure().z);
        const short = Math.max(K.near, Math.min(K.far, range - 2.5));
        aim(Math.atan2(figure().x, -figure().z), -Math.atan2(CONFIG.seat.eyeHeight, short));
        throwOne();
        aimAwayFromFigure();
        until(() => S().night.brands.length === 1 && S().night.brands[0].landed, 2, 'it landed');
        const stick = { ...S().night.brands[0] };
        // It walks up to the stick's light, and no farther, with the
        // flashlight pointing the other way.
        until(() => figure().held, K.burn - 4, 'it stopped at the stick\'s light');
        expect(S().night.brands).toHaveLength(1);
        const from = Math.hypot(figure().x - stick.x, figure().z - stick.z);
        expect(from).toBeGreaterThan(0.8);
        expect(from).toBeLessThan(K.circle + 1.5);
        const stood = { x: figure().x, z: figure().z, steps: figure().steps };
        wait(2);
        expect({ x: figure().x, z: figure().z, steps: figure().steps }).toEqual(stood);
        // A stick does not wear one down: that is the flashlight's.
        expect(figure().will).toBe(1);
        expect(shown('stare-ring')).toBe(false);
        // The stick burned out, it comes on again.
        until(() => S().night.brands.length === 0, K.burn + 2, 'the stick burned out');
        wait(6);
        expect(figure().steps).toBeGreaterThan(stood.steps);
    });

    test('?brands=off is the night as it was: no stick, no word about one, and no button for one', async () => {
        await boot({ search: '?seed=47&lesson=off&fuel=1&brands=off', touch: true });
        expect(shown('throw-btn')).toBe(false);
        beginWith('none');
        expect(S().play).toMatchObject({ brands: false, stare: true, kinds: true, hand: true });
        aim(0.3, -0.25);
        tick();
        const fuel = S().night.fuel;
        throwOne();
        dom.el('throw-btn').click();
        tick(3);
        expect(S().night.brands).toEqual([]);
        expect(S().notice).toBe('');
        expect(S().status).toBe('');
        expect(fuel - S().night.fuel).toBeLessThan(0.01);
        expect(lit()).toBe(false);
    });
});

describe('THE HAND, THE UNSTEADY BEAM AND THE FIRST MEETINGS, ON THE PAGE (2026-12-13)', () => {
    test('THE HAND IS THE HOLD, DRAWN: out with the log as the ring fills, back with it if let go, and back empty once it is on', async () => {
        await boot({ search: '?seed=47&lesson=off' });
        beginWith('none');
        tick();
        expect(S().hand).toBe(0);
        aimAtFire();
        key('keydown', 'Space');
        wait(CONFIG.fuel.feed.seconds * 0.5);
        const half = S().hand;
        expect(half).toBeGreaterThan(0.3);
        expect(half).toBeLessThan(0.7);
        expect(half).toBeCloseTo(S().night.feed, 6);
        // Let go early: no log went on, and the hand comes back.
        key('keyup', 'Space');
        const logs = S().night.logs;
        tick();
        expect(S().hand).toBeLessThan(half);
        wait(CONFIG.hand.back + 0.2);
        expect(S().hand).toBe(0);
        expect(S().night.logs).toBe(logs);
        // Held all the way: the log goes on, and the hand goes back empty.
        key('keydown', 'Space');
        until(() => S().night.logs === logs - 1, CONFIG.fuel.feed.seconds + 1, 'a log went on');
        expect(main.__test__.handView().state.holding).toBe(false);
        expect(main.__test__.handView().state.tossed).not.toBe(null);
        key('keyup', 'Space');
        wait(CONFIG.hand.back + CONFIG.hand.toss + 0.3);
        expect(S().hand).toBe(0);
        expect(main.__test__.handView().state.tossed).toBe(null);
    });

    test('?hand=off is the night as it was: the ring fills, the log goes on, and no hand is built', async () => {
        await boot({ search: '?seed=47&lesson=off&hand=off' });
        beginWith('none');
        expect(main.__test__.handView()).toBe(null);
        expect(S().play.hand).toBe(false);
        const logs = S().night.logs;
        aimAtFire();
        key('keydown', 'Space');
        until(() => S().night.logs === logs - 1, CONFIG.fuel.feed.seconds + 1, 'a log went on');
        key('keyup', 'Space');
        expect(S().hand).toBe(0);
    });

    const nearest = () => Math.min(...S().night.figures.map((one) => Math.hypot(one.x, one.z)));
    const leaning = () => Math.hypot(S().night.sway.x, S().night.sway.y);

    test('THE BEAM IS STEADY UNTIL ONE OF THEM IS CLOSE, and then it is not: a tremble, and never more than the config\'s', async () => {
        await boot({ search: '?seed=47&lesson=off&stare=off' });
        beginWith('none');
        until(() => S().night.figures.length === 1 && figure().steps >= 2, 45, 'the first of them is walking');
        aimAwayFromFigure();
        const T = CONFIG.tremor;
        let most = 0;
        let far = 0;
        for (let i = 0; i < 80 / FRAME && S().phase === 'playing'; i++) {
            step();
            if (S().phase !== 'playing' || !S().night.figures.length) break;
            const lean = leaning();
            if (nearest() > T.from + 1) {
                // Nobody close: a steady hand, exactly.
                expect(lean).toBe(0);
                far += 1;
            }
            most = Math.max(most, lean);
            if (nearest() < T.full) break;
        }
        expect(far).toBeGreaterThan(20);
        expect(nearest()).toBeLessThan(T.from);
        expect(most).toBeGreaterThan(T.most * 0.15);
        // (How smoothly it moves is the rule's own test, at the rule's own
        // step: these frames are five of those long.)
        expect(most).toBeLessThanOrEqual(T.most * Math.SQRT2 + 1e-12);
    });

    test('NOT AT ALL for a visitor who asks for less motion, nor with ?tremor=off', async () => {
        for (const options of [{ search: '?seed=47&lesson=off&stare=off', still: true }, { search: '?seed=47&lesson=off&stare=off&tremor=off' }]) {
            if (main) { main.__test__.dispose(); dom.uninstall(); }
            await boot(options);
            beginWith('none');
            until(() => S().night.figures.length === 1 && figure().steps >= 2, 45, 'the first of them is walking');
            aimAwayFromFigure();
            let close = 0;
            for (let i = 0; i < 80 / FRAME && S().phase === 'playing' && S().night.figures.length; i++) {
                step();
                if (S().phase !== 'playing' || !S().night.figures.length) break;
                expect(S().night.sway).toEqual({ x: 0, y: 0 });
                if (nearest() < CONFIG.tremor.from - 1) close += 1;
                if (nearest() < CONFIG.tremor.full) break;
            }
            expect(close).toBeGreaterThan(3);
        }
    });

    // (Begun part way through a Medium night, where a local address may
    // begin it, so the small one and the one that knocks are both a second
    // or two away. Easy has no small one, 2026-12-20.)
    const late = '?seed=47&level=medium&clock=1:30';
    const said = [];
    const hearNight = (seconds) => {
        for (let i = 0; i < seconds / FRAME && S().phase === 'playing'; i++) {
            step();
            if (S().status && said[said.length - 1] !== S().status) said.push(S().status);
        }
    };

    test('A KIND MET FOR THE FIRST TIME IS EXPLAINED ONCE: written, said, and kept, the small one and then the one that knocks', async () => {
        said.length = 0;
        await boot({ search: late });
        expect(S().settings).toMatchObject({ metSmall: false, metKnock: false });
        beginWith('none');
        until(() => S().night.phase === 'dark', CONFIG.arc.dusk + CONFIG.dusk.fall + 3, 'the light went');
        const notices = [];
        for (let i = 0; i < 14 / FRAME && S().phase === 'playing'; i++) {
            step();
            if (S().status && said[said.length - 1] !== S().status) said.push(S().status);
            if (S().notice && notices[notices.length - 1] !== S().notice) notices.push(S().notice);
        }
        // Each of them, once, in the order they were met.
        expect(notices.filter((words) => words === W.tips.small)).toHaveLength(1);
        expect(notices.filter((words) => words === W.tips.knock)).toHaveLength(1);
        expect(notices.indexOf(W.tips.small)).toBeLessThan(notices.indexOf(W.tips.knock));
        // And to a screen reader, whatever else that frame had to say.
        expect(said).toContain(W.tips.small);
        expect(said).toContain(W.tips.knock);
        expect(said.filter((words) => words === W.tips.small)).toHaveLength(1);
        expect(said.filter((words) => words === W.tips.knock)).toHaveLength(1);
        // Kept, so tomorrow night does not explain them again.
        expect(kept('settings')).toMatchObject({ metSmall: true, metKnock: true });
        expect(S().settings).toMatchObject({ metSmall: true, metKnock: true });
        // The words name nobody and fit their line.
        for (const words of [W.tips.small, W.tips.knock]) {
            expect(words.length).toBeLessThanOrEqual(84);
            expect(words).not.toMatch(/[;\u2014]/);
        }
    });

    test('a visitor who has met them is not told again, and "Show the lesson on my next night" is how to be told', async () => {
        said.length = 0;
        const settings = { taught: true, metSmall: true, metKnock: true };
        await boot({ search: late, storage: { [CONFIG.storage.settings]: JSON.stringify(settings) } });
        beginWith('none');
        until(() => S().night.phase === 'dark', CONFIG.arc.dusk + CONFIG.dusk.fall + 3, 'the light went');
        const notices = [];
        for (let i = 0; i < 14 / FRAME && S().phase === 'playing'; i++) {
            step();
            if (S().status) said.push(S().status);
            if (S().notice) notices.push(S().notice);
        }
        // They came all the same, and nothing was explained.
        expect(S().night.figures.some((one) => one.kind === 'small')).toBe(true);
        expect(S().night.figures.some((one) => one.kind === 'caller')).toBe(true);
        expect(said).not.toContain(W.tips.small);
        expect(said).not.toContain(W.tips.knock);
        expect(notices).not.toContain(W.tips.small);
        expect(notices).not.toContain(W.tips.knock);
        // Asking for the lesson again asks for these again too.
        key('keydown', 'Escape');
        key('keyup', 'Escape');
        dom.el('pause-settings-btn').click();
        choose('teach-again', true);
        expect(kept('settings')).toMatchObject({ taught: false, metSmall: false, metKnock: false });
    });

    test('B TURNS TOWARD A KNOCKING TOO: the side the one that calls is on', async () => {
        await boot({ search: late, storage: { [CONFIG.storage.settings]: JSON.stringify({ taught: true, metSmall: true, metKnock: true }) } });
        beginWith('none');
        until(() => S().night.phase === 'dark', CONFIG.arc.dusk + CONFIG.dusk.fall + 3, 'the light went');
        until(() => S().night.figures.some((one) => one.kind === 'caller'), 6, 'the one that knocks came');
        const caller = () => S().night.figures.find((one) => one.kind === 'caller');
        // Looking straight at the far side from it, so every other sound
        // of the night is on one side or the other and its knock is behind.
        const bearing = Math.atan2(caller().x, -caller().z);
        const side = [];
        const look = main.__test__.look();
        const real = look.setSide;
        look.setSide = (value) => { side.push(value); return real(value); };
        aim(bearing - 1.2, 0.5);
        const night = main.__test__.night();
        let knocked = false;
        for (let i = 0; i < 16 / FRAME && !knocked && S().phase === 'playing'; i++) {
            side.length = 0;
            const before = night.figures.find((one) => one.kind === 'caller').knockAt;
            step();
            const after = night.figures.find((one) => one.kind === 'caller');
            knocked = Boolean(after) && after.knockAt !== before && side.includes(1);
        }
        // Its knock is to the right of where the view points, and a look
        // behind is set to turn that way.
        expect(knocked).toBe(true);
    });

    test('THEIR EYES COME ON WITH A STEP, ON THE PAGE (2026-12-23): the view is one that does it, and every frame it is told how long has gone by and which of them a light has', async () => {
        await boot({ search: `?seed=47&lesson=off${QUIET}` });
        beginWith('none');
        until(() => S().night.figures.length === 1 && Math.hypot(figure().x, figure().z) < REACH - 0.3, 45, 'the first of them has come inside the reach');
        const view = main.__test__.watchers();
        expect(view.lurches).toBe(true);
        const told = [];
        const real = view.lurch;
        view.lurch = (...args) => { told.push(args); return real(...args); };
        aimAwayFromFigure();
        tick(3);
        expect(told).toHaveLength(3);
        for (const [delta, held] of told) {
            // The time the frame took, and one answer for each of them.
            expect(delta).toBeCloseTo(FRAME, 9);
            expect(held).toEqual(S().night.figures.map(() => false));
        }
        // WITH THE LIGHT ON IT, IT IS SAID TO BE HELD, the same frame the
        // night says so: nothing of one that is held is seen to move.
        aimAtFigure();
        tick(2);
        expect(figure().held).toBe(true);
        expect(told[told.length - 1][1][0]).toBe(true);
        // ONE THAT IS BURNING IS DRAWN FOR A MOMENT MORE, AND IS HELD TOO:
        // nothing of it moves.
        const out = S().night.figures.length;
        key('keydown', 'Space');
        until(() => !S().night.figures.some((one) => one.id === 0), CONFIG.watch.stare.seconds + 1, 'it went up');
        key('keyup', 'Space');
        const after = told[told.length - 1][1];
        expect(after).toHaveLength(S().night.figures.length + 1);
        expect(after[after.length - 1]).toBe(true);
        expect(S().night.figures.length).toBe(out - 1);
        view.lurch = real;
    });

    test('NOT UNDER REDUCED MOTION, AND NOT WITH IT OFF: there a step puts its eyes where it is, at once', async () => {
        await boot({ search: `?seed=47&lesson=off${QUIET}`, still: true });
        expect(main.__test__.watchers().lurches).toBe(false);
        await boot({ search: `?seed=47&lesson=off&lurch=off${QUIET}` });
        expect(main.__test__.watchers().lurches).toBe(false);
        expect(S().play.lurch).toBe(false);
        await boot({ search: `?seed=47&lesson=off&play=off` });
        expect(main.__test__.watchers().lurches).toBe(false);
    });

    test('EACH OF A NIGHT\'S OWN IS DRAWN AS THE CARVING IT IS, up a tree if it is up one, and ONE THAT BURNS IS DRAWN BURNING AS IT WAS (2026-12-23)', async () => {
        await boot({ search: `?seed=47&lesson=off${QUIET}` });
        beginWith('none');
        until(() => S().night.figures.length === 1 && Math.hypot(figure().x, figure().z) < REACH - 0.3, 45, 'the first of them has come inside the reach');
        const view = main.__test__.watchers();
        const placed = [];
        const place = view.place;
        view.place = (list) => { placed.push(list.map((one) => ({ ...one }))); return place(list); };
        // The first of a night is the whole one, on the ground. Make it
        // another, up a tree, and have it burn there.
        const night = main.__test__.night();
        const one = night.figures.find((each) => each.id === 0);
        expect(one.make).toBe('whole');
        Object.assign(one, { make: 'hang', up: CONFIG.watch.climb.up, pose: CONFIG.watch.climb.pose, timer: 99 });
        aim(Math.atan2(one.x, -one.z), Math.atan2(CONFIG.watch.climb.up + 1.5 - CONFIG.seat.eyeHeight, Math.hypot(one.x, one.z)));
        key('keydown', 'Space');
        until(() => !night.figures.some((each) => each.id === 0 && each.state !== 'waiting'), CONFIG.watch.stare.seconds + 2, 'it went up, up its tree');
        key('keyup', 'Space');
        // The frame it went, it was put back to be drawn burning: the same
        // carving, the same pose, as far up.
        const burning = placed[placed.length - 1].find((each) => each.make === 'hang');
        expect(burning).toMatchObject({ make: 'hang', up: CONFIG.watch.climb.up, pose: CONFIG.watch.climb.pose, x: one.x, z: one.z });
        // And those still out there are told of with theirs.
        for (const list of placed) {
            for (const each of list) expect(CONFIG.figure.makes).toContain(each.make);
        }
        view.place = place;
    });

    test('?play=off IS THE NIGHT AS IT WAS BEFORE ANY OF IT: nobody at dusk, all of them alike, nothing to throw, a steady hand and no hand', async () => {
        await boot({ search: '?seed=47&lesson=off&play=off', touch: true });
        expect(S().play).toEqual({
            stare: false, kinds: false, brands: false, tremor: false, hand: false, flares: false, storm: false,
            calls: false, alarms: false, heart: false, shine: false, lean: false, lull: false,
            // And none of the fright (2026-12-20).
            falter: false, rush: false, grabs: false, strain: false, pieces: false,
            // Nor of how they are found (2026-12-23): all of them the whole
            // carving, nobody pointing, on all fours or up a tree, and
            // their eyes where they stand.
            makes: false, point: false, crawl: false, climb: false, lurch: false
        });
        expect(S().figures).toBe(0);
        expect(S().frame.figures).toEqual([]);
        expect(shown('throw-btn')).toBe(false);
        beginWith('none');
        expect(S().figures).toBe(0);
        expect(main.__test__.handView()).toBe(null);
        expect(main.__test__.night().figures.every((one) => one.kind === 'tall' && one.size === CONFIG.watch.kinds.tall.size && one.state === 'waiting')).toBe(true);
        key('keydown', 'KeyE');
        tick(2);
        key('keyup', 'KeyE');
        expect(S().night.brands).toEqual([]);
        until(() => S().night.figures.length === 1 && figure().steps >= 3, 45, 'the first of them is walking');
        aimAtFigure();
        wait(CONFIG.watch.stare.seconds + 2);
        expect(figure()).toMatchObject({ held: true, will: 1, state: 'coming' });
        expect(shown('stare-ring')).toBe(false);
        expect(S().night.sway).toEqual({ x: 0, y: 0 });
    });
});

describe('THE VIEW ZOOMS, AND THE WIND IS IN THE BRANCHES, ON THE PAGE (Steve, 2026-12-20)', () => {
    const Z = CONFIG.lens.zoom;
    const wheel = (deltaY, extra = {}) => fire(dom.documentStub, 'wheel', { deltaY, deltaMode: 0, cancelable: true, ...extra });
    /** Every zoom the stage is told, from now on. */
    const lensOf = () => {
        const stage = main.__test__.stage();
        const told = [];
        const tell = stage.setZoom;
        stage.setZoom = (zoom) => { told.push(zoom); tell(zoom); };
        return told;
    };
    const ringAt = (id) => ['x', 'y'].map((axis) => parseFloat(dom.el(id).style.getPropertyValue(`--nm-ring-${axis}`)));

    test('plus goes in a stop, the lens glides there, and the stage is told every frame', async () => {
        await boot({ search: '?seed=47&lesson=off' });
        beginWith('none');
        tick();
        expect(S().view).toMatchObject({ zoom: 1, zoomNow: 1 });
        const told = lensOf();
        const down = key('keydown', 'Equal');
        expect(down.defaultPrevented).toBe(true);
        expect(S().view.zoom).toBe(Z.stops[1]);
        tick();
        expect(S().view.zoomNow).toBeGreaterThan(1);
        expect(told[told.length - 1]).toBe(S().view.zoomNow);
        wait(1);
        expect(S().view.zoomNow).toBe(Z.stops[1]);
        expect(told[told.length - 1]).toBe(Z.stops[1]);
        // The wheel, away from the hand, goes farther in. The page does
        // not scroll under it.
        expect(wheel(-100).defaultPrevented).toBe(true);
        expect(S().view.zoom).toBeGreaterThan(Z.stops[1]);
        // And minus comes back out to the whole view.
        key('keydown', 'Minus');
        key('keydown', 'Minus');
        wait(1);
        expect(S().view).toMatchObject({ zoom: 1, zoomNow: 1 });
        expect(told[told.length - 1]).toBe(1);
    });

    test('WHAT IS MARKED ON THE PICTURE STAYS ON THE THING: zoomed in, the ring on the fire is that much farther from the middle', async () => {
        await boot({ search: '?seed=47&lesson=off' });
        beginWith('none');
        tick();
        main.__test__.night().fire.fuel = 0.3;
        // A view with the fire in it and a little off the middle.
        const at = fireAim(CONFIG);
        aim(at.yaw + 2 * DEG, at.pitch + 1.5 * DEG);
        tick(2);
        expect(shown('feed-ring')).toBe(true);
        const whole = ringAt('feed-ring');
        main.__test__.look().zoomTo(2);
        tick(2);
        expect(shown('feed-ring')).toBe(true);
        const near = ringAt('feed-ring');
        expect(Math.abs(whole[0] - 50)).toBeGreaterThan(0.5);
        expect((near[0] - 50) / (whole[0] - 50)).toBeCloseTo(2, 1);
        expect((near[1] - 50) / (whole[1] - 50)).toBeCloseTo(2, 1);
    });

    test('PUTTING A LOG ON IS DONE ON THE WHOLE VIEW: the arm is drawn for that lens, so the view eases back out as it begins', async () => {
        await boot({ search: '?seed=47&lesson=off' });
        beginWith('none');
        tick();
        main.__test__.night().fire.fuel = 0.3;
        main.__test__.look().zoomTo(Z.max);
        aimAtFire();
        tick();
        expect(S().view.zoomNow).toBe(Z.max);
        key('keydown', 'Space');
        until(() => S().night.feed > 0, 2, 'a log is going on');
        tick();
        expect(S().view.zoom).toBe(1);
        // It glides out, and is there well before the log is on.
        expect(S().view.zoomNow).toBeLessThan(Z.max);
        wait(0.8);
        expect(S().view.zoomNow).toBe(1);
        expect(S().night.feed).toBeGreaterThan(0);
        key('keyup', 'Space');
    });

    test('A PAUSE KEEPS THE ZOOM AND TAKES THE WHEEL BACK FOR THE CARD, and a new night begins on the whole view', async () => {
        await boot({ search: '?seed=47&lesson=off' });
        beginWith('none');
        tick();
        key('keydown', 'Equal');
        key('keydown', 'Equal');
        wait(1);
        expect(S().view.zoomNow).toBe(Z.stops[2]);
        main.__test__.setPaused(true);
        tick();
        expect(S().card).toBe('pause');
        // Behind the card the wheel scrolls the card, and plus is no zoom.
        expect(wheel(-100).defaultPrevented).toBe(false);
        expect(key('keydown', 'Equal').defaultPrevented).toBe(false);
        expect(S().view.zoom).toBe(Z.stops[2]);
        main.__test__.setPaused(false);
        tick();
        expect(S().view).toMatchObject({ zoom: Z.stops[2], zoomNow: Z.stops[2] });
        // Home, and a night begun again: the whole view.
        main.__test__.setPaused(true);
        tick();
        dom.el('restart-btn').click();
        tick();
        expect(S().view).toMatchObject({ zoom: 1, zoomNow: 1 });
    });

    test('A VISITOR WHO ASKS FOR LESS MOTION HAS NO GLIDE AND STILL WOODS', async () => {
        await boot({ search: '?seed=47&lesson=off', still: true });
        beginWith('none');
        tick();
        key('keydown', 'Equal');
        tick();
        expect(S().view).toMatchObject({ zoom: Z.stops[1], zoomNow: Z.stops[1] });
        wait(3);
        expect(S().sway).toEqual({ swing: 0, lean: 0 });
        const wind = main.__test__.woodsView().wind;
        expect(wind.swing.value).toBe(0);
        expect(wind.lean.value).toBe(0);
        expect(wind.turn.value).toEqual([0, 0]);
        expect(wind.deepPush.value).toEqual([0, 0]);
    });

    test('THE TREES SWING IN THE NIGHT\'S OWN WIND: behind the welcome card already, more as it blows, and most in a gust', async () => {
        await boot({ search: '?seed=47&lesson=off' });
        tick(3);
        // Behind the welcome card, in air that is nearly still.
        const Y = CONFIG.woods.sway;
        expect(S().phase).toBe('welcome');
        expect(S().sway.swing).toBeGreaterThanOrEqual(Y.swing[0]);
        const wind = main.__test__.woodsView().wind;
        expect(wind.swing.value).toBe(S().sway.swing);
        const first = [...wind.turn.value];
        tick(3);
        expect(wind.turn.value[0]).toBeGreaterThan(first[0]);
        // In the night it is the night's.
        beginWith('none');
        until(() => S().night.phase === 'dark', CONFIG.dusk.fall + 4, 'the light went');
        const night = main.__test__.night();
        tick();
        const blow = Math.min(1, night.weather.wind + Y.gust * night.gust);
        expect(S().sway.swing).toBeCloseTo(Y.swing[0] + (Y.swing[1] - Y.swing[0]) * blow, 9);
        expect(S().sway.lean).toBeCloseTo(Y.lean * blow * blow, 9);
        // A gust is in the branches as it is in the flames: over a
        // minute of the first act, the most they swing is well over what
        // the act's light air alone would do.
        let most = 0;
        let gusted = 0;
        for (let i = 0; i < Math.ceil(60 / FRAME); i++) {
            night.fire.fuel = 1;
            step();
            most = Math.max(most, S().sway.swing);
            gusted = Math.max(gusted, S().night.gust);
        }
        expect(gusted).toBeGreaterThan(0.4);
        const calm = Y.swing[0] + (Y.swing[1] - Y.swing[0]) * CONFIG.weather.wind.act[0];
        expect(most).toBeGreaterThan(calm * 1.5);
        expect(most).toBeLessThanOrEqual(Y.swing[1] + 1e-9);
    });
});

describe('WITH SOUND: what is heard is where it is', () => {
    test('every placed sound of the night is made where something happened', async () => {
        // (Not the owl, which is nobody: tests/nightmare-alarms. And not
        // what an hour brings, which has places of its own, the tent that
        // is shaken and the breath at the visitor's shoulder: THE FRIGHT,
        // below. An hour is under half a minute now, so one would fall
        // inside this.)
        await boot({ search: `?seed=47&lesson=off&alarms=off${QUIET}` });
        beginWith('headphones');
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
        // A good many of them are steps, out where the figures are: not at
        // the fire and not as far off as the knock. (They were behind the
        // seat while the first of a night came from behind. It comes in
        // beside the view now.)
        const out = (panner) => Math.hypot(panner.positionX.value, panner.positionZ.value);
        const fireAt = Math.hypot(CONFIG.fire.at.x, CONFIG.fire.at.z);
        expect(panners.filter((panner) => out(panner) > fireAt + 0.5 && out(panner) < K.range - 1).length).toBeGreaterThan(8);
    });

    test('the insects thin as it comes near, and the fire is heard as it burns', async () => {
        await boot({ search: `?seed=47&lesson=off${QUIET}` });
        beginWith('speakers');
        wait(1);
        expect(S().sound.bed.insects).toBeCloseTo(CONFIG.sound.bed.insects.level, 6);
        // (The fire kept full, so it is held at the edge of its light:
        // near, and not near enough for them to have gone quiet altogether.)
        const night = main.__test__.night();
        // (Wherever it came from: the edge of a full fire's light is
        // nearer the seat behind it than it is ahead.)
        until(() => { night.fire.fuel = 1; return S().night.figures.some((one) => Math.hypot(one.x, one.z) < CONFIG.watch.hush.full + 4); }, 60, 'it came close');
        // (The bed glides to its level and does not jump, so it is read a
        // moment after the step that brought the figure this near. Read on
        // the very frame, it passed or failed by where that step landed.)
        wait(CONFIG.sound.bed.swell * 2);
        expect(S().sound.bed.insects).toBeLessThan(CONFIG.sound.bed.insects.level * 0.6);
        expect(S().sound.bed.insects).toBeGreaterThan(0);
    });
});

describe('THE PAUSE: four things stop the night, and it makes no sound and does not move', () => {
    async function playing(options) {
        await boot(options);
        beginWith('headphones');
        wait(2);
        return S().night.time;
    }

    test('Escape pauses, the card says so, and the night waits', async () => {
        const before = await playing();
        key('keydown', 'Escape');
        expect(S().phase).toBe('paused');
        expect(shown('pause-card')).toBe(true);
        expect(shown('night-hud')).toBe(false);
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
        expect(shown('night-hud')).toBe(true);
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

    test('the card says what hour it is, or that it is still dusk', async () => {
        await playing();
        key('keydown', 'Escape');
        expect(dom.el('pause-words').textContent).toBe(W.pause.dusk);
        wait(0.5);
        key('keydown', 'Escape');
        toTheDark();
        wait(1);
        key('keydown', 'Escape');
        expect(dom.el('pause-words').textContent).toBe('Paused at 10:00 p.m. The night will wait for you.');
    });

    test('Start over is a new night from dusk, with the lesson again for a visitor who has not finished it', async () => {
        await playing();
        toTheDark();
        expect(S().night.phase).toBe('dark');
        key('keydown', 'Escape');
        dom.el('restart-btn').click();
        expect(S().phase).toBe('playing');
        expect(shown('pause-card')).toBe(false);
        expect(S().night).toMatchObject({ phase: 'dusk', dark: 0, torch: true, lesson: true, figures: [] });
        expect(S().night.time).toBeLessThan(0.2);
        expect(S().lesson).toBe('look');
        // Nobody is out there.
        expect(S().figures).toBe(0);
        expect(S().sound.level).toBe(CONFIG.sound.master);
        // And it only works from the pause.
        const time = S().night.time;
        dom.el('restart-btn').click();
        tick();
        expect(S().night.time).toBeGreaterThan(time);
    });
});

// THE SLIDER IS IN THE SETTINGS (2026-12-20). It was on the welcome card,
// above the buttons, in a box of its own: a hundred and fifty pixels
// between a visitor and beginning (Steve: "On short screens the primary
// button is below the fold"), and out of reach once a night was under way,
// which is when a visitor finds out that it is too dark.
describe('the brightness check', () => {
    const slide = (value) => {
        dom.el('brightness').value = String(value);
        fire(dom.el('brightness'), 'input');
    };
    const checking = () => dom.el('settings-card').classList.contains('is-checking');

    test('the slider starts at the night as it was made, within its range', async () => {
        await boot();
        const B = CONFIG.night.brightness;
        expect(dom.el('brightness').value).toBe(String(B.start));
        expect(dom.el('brightness').min).toBe(String(B.least));
        expect(dom.el('brightness').max).toBe(String(B.most));
    });

    test('FROM THE WELCOME: moving it shows the night it is judged by, and the settings get out of the way', async () => {
        await boot();
        dom.el('welcome-settings-btn').click();
        slide(1.6);
        expect(S().checking).toBe(true);
        expect(checking()).toBe(true);
        // Night, no fire, no flashlight, and looking up into the trees.
        expect(S().frame).toMatchObject({ name: 'calibrate', fuel: 0, torch: false, dusk: 0, figures: [] });
        // AND NO MOON: trees against a moonlit cloud are seen on any
        // screen, and it is the last of a night that a screen loses.
        const { horizon } = main.__test__.stage();
        expect(horizon.state.moon).toBe(0);
        expect(S().view.pitch).toBeCloseTo(CONFIG.qa.calibrate.pitch * DEG, 9);
        tick(3);
        // A moment after it is let alone, the card and the dusk are back.
        jest.advanceTimersByTime(1100);
        expect(S().checking).toBe(true);
        jest.advanceTimersByTime(200);
        expect(S().checking).toBe(false);
        expect(checking()).toBe(false);
        expect(S().card).toBe('settings');
        expect(S().frame).toMatchObject({ name: 'welcome', fuel: CONFIG.fuel.start, dusk: 1 });
        expect(horizon.state.moon).toBe(1);
        expect(S().view.pitch).toBeCloseTo(CONFIG.qa.home.pitch * DEG, 9);
    });

    test('THE LANDSCAPE GOES WITH THE NIGHT: the clouds on the night\'s own wind, the moon out when the storm has closed, and still clouds for less motion', async () => {
        await boot({ search: `?seed=47&lesson=off&act=3${QUIET}` });
        const { horizon } = main.__test__.stage();
        expect(horizon.state.moon).toBe(1);
        const from = horizon.state.x;
        beginWith('none');
        toTheDark();
        expect(horizon.state.x).not.toBe(from);
        until(() => horizon.state.moon === 0, CONFIG.weather.cloud + 5, 'the moon went');
        await boot({ still: true });
        const calm = main.__test__.stage().horizon.state;
        const start = [calm.x, calm.z];
        beginWith('none');
        tick(40);
        expect([calm.x, calm.z]).toEqual(start);
    });

    test('held, it stays for as long as the thumb does, and leaving the slider ends it at once', async () => {
        await boot();
        dom.el('welcome-settings-btn').click();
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

    test('Done, or Escape, in the middle of it puts the dusk back, and a night begun then begins at dusk', async () => {
        await boot();
        dom.el('welcome-settings-btn').click();
        slide(2);
        expect(S().frame.name).toBe('calibrate');
        dom.el('settings-done-btn').click();
        expect(S().checking).toBe(false);
        expect(checking()).toBe(false);
        expect(S().card).toBe('welcome');
        expect(S().frame).toMatchObject({ name: 'welcome', dusk: 1 });
        // The timer that would have ended it has nothing left to do.
        jest.advanceTimersByTime(2000);
        expect(S().frame.name).toBe('welcome');
        dom.el('welcome-settings-btn').click();
        slide(1.8);
        key('keydown', 'Escape');
        expect(S().checking).toBe(false);
        expect(S().frame.name).toBe('welcome');
        beginWith('none');
        expect(S().night.phase).toBe('dusk');
        expect(S().frame).toMatchObject({ name: 'welcome', dusk: 1 });
    });

    test('IT IS THE SETTINGS\' OWN: with them shut the slider shows nothing, behind the welcome or in a night', async () => {
        await boot({ search: '?seed=47&lesson=off' });
        slide(1.5);
        expect(S().checking).toBe(false);
        expect(S().frame.name).toBe('welcome');
        beginWith('none');
        wait(1);
        slide(1.1);
        fire(dom.el('brightness'), 'pointerdown');
        expect(S().checking).toBe(false);
        expect(checking()).toBe(false);
        expect(S().phase).toBe('playing');
    });

    test('FROM THE PAUSE: the night that was stopped is the one judged, and nothing of it moves', async () => {
        await boot({ search: '?seed=47&lesson=off' });
        beginWith('none');
        aim(0.7, 0.12);
        wait(3);
        key('keydown', 'Escape');
        dom.el('pause-settings-btn').click();
        const before = S();
        slide(1.9);
        expect(S().checking).toBe(true);
        expect(checking()).toBe(true);
        // No other night is put in its place, and the view is where it was.
        expect(S().frame.name).toBe('welcome');
        expect(S().view).toMatchObject({ yaw: before.view.yaw, pitch: before.view.pitch });
        wait(2);
        expect(S().phase).toBe('paused');
        expect(S().night.time).toBe(before.night.time);
        expect(S().night.fuel).toBe(before.night.fuel);
        // Let go, and kept.
        fire(dom.el('brightness'), 'change');
        expect(kept('settings').brightness).toBe(1.9);
        jest.advanceTimersByTime(1300);
        expect(S().checking).toBe(false);
        expect(checking()).toBe(false);
        expect(S().card).toBe('settings');
        // Back to the pause, and on with the same night.
        slide(1.7);
        key('keydown', 'Escape');
        expect(S().checking).toBe(false);
        expect(S().card).toBe('pause');
        dom.el('resume-btn').click();
        expect(S().phase).toBe('playing');
        expect(S().view).toMatchObject({ yaw: before.view.yaw, pitch: before.view.pitch });
        wait(0.5);
        expect(S().night.time).toBeGreaterThan(before.night.time);
    });
});

describe('HOW A NIGHT ENDS, on the page (TASKS N4)', () => {
    // A WHOLE NIGHT ON THE PAGE IS SLOW TO RUN, so each of these plays one
    // and looks at everything that follows from it, in the order a visitor
    // meets it. The rules of winning and losing are held, quickly, in
    // tests/nightmare-night and tests/nightmare-watchers.

    /** A night nobody plays, with the fire nearly out: lost inside a minute
     *  and a half. The view is put on the sky, so the light is on nothing.
     *  ONE OF THEM HAS HOLD OF THE VISITOR FIRST (2026-12-20, evening), and
     *  nobody shakes it off: `grabs: false` is the night as it ended until
     *  then, at the moment one reached the seat. */
    async function lose({ grabs = true, ...options } = {}) {
        await boot({ search: `?seed=47&lesson=off&fuel=0.05${grabs ? '' : '&grabs=off'}`, ...options });
        beginWith('headphones');
        aim(0, 0.6);
        until(() => S().phase === 'ending', 120, 'the night ended');
    }
    /** Let `seconds` of a lost night's last moments go by. They are played
     *  a thirtieth of a second to a frame at most, so that no frame steps
     *  over the glimpse, and these frames are longer than that. */
    const LOSS_FRAME = 1 / 30;
    const ending = (seconds) => tick(Math.round(seconds / LOSS_FRAME));
    /** A night begun ten minutes before morning, by the clock. */
    async function nearMorning(options = {}) {
        await boot({ search: '?seed=47&lesson=off&clock=5:50', ...options });
        beginWith('headphones');
    }

    test('LOST, AS A VISITOR LOSES IT (2026-12-20, evening): one of them has hold, nobody shakes it off, and what is left is THE LAST OF ITS FACE, once, black, and the card', async () => {
        // They have just watched it come, flash by flash, for as long as
        // there was to shake it off (THE FRIGHT, below). So the end is
        // not its face three times over again: it is the last of them.
        await boot({ search: '?seed=47&lesson=off&fuel=0.05' });
        beginWith('headphones');
        aim(0, 0.6);
        const A = CONFIG.ending.face;
        const G = CONFIG.scare.grab;
        until(() => S().night.grab !== null, 120, 'one of them reached the seat');
        expect(S().phase).toBe('playing');
        const view = { ...S().view };
        const heard = [];
        const audio = main.__test__.audio();
        const play = audio.play;
        audio.play = (cues) => { for (const cue of cues) if (cue) heard.push(cue.voice); return play(cues); };
        // THE STRUGGLE, with nobody pressing: every frame of it. (It is
        // stepped as the night is, a twelfth of a second here.)
        const struggle = [];
        while (S().phase === 'playing' && struggle.length < 200) {
            step();
            if (S().phase !== 'playing') break;
            struggle.push({ share: S().torchShare, bar: Number(dom.el('shake-fill').getAttribute('width')), shown: shown('shake'), age: S().night.grab.age });
        }
        // It ran its whole time, and no longer.
        expect(struggle.length * FRAME).toBeGreaterThan(G.window - 0.2);
        expect(struggle.length * FRAME).toBeLessThan(G.lead + G.window + 0.2);
        // What to do was written over all of it, and the bar never moved.
        expect(struggle.every((frame) => frame.shown && frame.bar === 0)).toBe(true);
        // It was seen, more than once, with dark between.
        const flashes = struggle.reduce((count, frame, i) => count + (frame.share > 0 && !(struggle[i - 1] && struggle[i - 1].share > 0) ? 1 : 0), 0);
        expect(flashes).toBeGreaterThanOrEqual(3);
        expect(heard.filter((voice) => voice === 'shriek')).toHaveLength(1);

        // THE END. The words are gone, and it is the night's last moments.
        expect(S().phase).toBe('ending');
        expect(S().night.phase).toBe('lost');
        expect(shown('shake')).toBe(false);
        expect(shown('night-hud')).toBe(false);
        expect(shown('end-card')).toBe(false);
        expect(S().face).toMatchObject({ over: true, glimpse: true });
        // From a moment before the last of its frames.
        const last = A.frames[A.frames.length - 1];
        expect(S().face.skip).toBeCloseTo(last.at - A.struggle.last, 9);
        expect(S().loss).toMatchObject({ glimpse: true, held: true, knocked: false });
        // WHERE THEY WERE LOOKING WHEN IT TOOK HOLD is what is kept for a
        // video of it (straight ahead, at the sky), not where the struggle
        // had turned them to its face.
        expect(S().loss.view.yaw).toBeCloseTo(0, 9);
        expect(Math.abs(view.yaw)).toBeGreaterThan(0.1);
        const result = S().result;
        expect(result).toMatchObject({ won: false, level: 'easy' });
        const frames = [];
        while (S().phase === 'ending' && frames.length < A.card * 30 + 10) {
            step();
            frames.push({ t: S().endedFor, share: S().torchShare, staged: S().face ? S().face.staged : null, veil: dom.el('veil').classList.contains('is-down'), zoom: S().view.zoom, phase: S().phase });
        }
        // ONE LOOK AT IT, the last and nearest, for as long as that frame
        // is, and never the first two again.
        const lit = frames.filter((frame) => frame.share > 0);
        expect(lit.length).toBeGreaterThan(0);
        expect(Math.abs(lit.length / 30 - (last.till - last.at))).toBeLessThan(0.07);
        expect(frames.indexOf(lit[lit.length - 1]) - frames.indexOf(lit[0])).toBe(lit.length - 1);
        for (const frame of lit) {
            expect(frame.staged).toBe(A.frames.length - 1);
            expect(frame.zoom).toBe(last.zoom);
            expect(frame.veil).toBe(false);
        }
        expect(new Set(lit.map((frame) => frame.share)).size).toBe(1);
        // Heard again for it, and cut dead at the black.
        expect(heard.filter((voice) => voice === 'shriek')).toHaveLength(2);
        const black = frames.findIndex((frame) => frame.veil);
        expect(black).toBe(frames.indexOf(lit[lit.length - 1]) + 1);
        expect(frames.slice(black).every((frame) => frame.veil && frame.share === 0)).toBe(true);
        expect(S().sound.live).toBe(0);
        // THE CARD, after the black has been looked at: sooner than a
        // night that ends with all three, by what was left out.
        const end = frames[frames.length - 1];
        expect(end.phase).toBe('over');
        expect(end.t + S().face.skip).toBeGreaterThanOrEqual(A.card);
        expect(end.t + S().face.skip).toBeLessThan(A.card + 0.05);
        expect(shown('end-card')).toBe(true);
        expect(dom.el('end-title').textContent).toMatch(/^You lasted until 1[01]:\d\d p\.m\.$/);
        expect(dom.el('end-words').textContent).toBe(W.end.from[result.side]);
        expect(dom.el('again-btn').focused).toBe(true);
        // Try again is a night as any night begins.
        dom.el('again-btn').click();
        expect(S().phase).toBe('playing');
        expect(S()).toMatchObject({ lightsOut: false, torchShare: 1, loss: null, face: null });
        expect(S().view).toMatchObject({ zoom: 1, zoomNow: 1 });
        expect(S().night).toMatchObject({ phase: 'dusk', grabs: 0, grab: null, cracked: false });
        expect(shown('night-hud')).toBe(true);
        expect(shown('shake')).toBe(false);
        expect(dom.el('veil').classList.contains('is-down')).toBe(false);
    });

    test('LOST, AS IT IS STAGED WHEN NOTHING HAD HOLD FIRST (2026-12-20, `?grabs=off`): every light out and every sound stopped, ITS FACE THREE TIMES and nearer each time, black, the card, and TRY AGAIN is a new night', async () => {
        // (This is the whole of its face, as a video of a lost night
        // still shows it: tests below, THE NIGHT HANDED ON.)
        await lose({ grabs: false });
        const A = CONFIG.ending.face;

        // 1. The moment it ends: EVERY SOUND STOPS AT ONCE, the fire's
        //    included, AND EVERY LIGHT GOES WITH THEM. The flashlight's
        //    switch is the last thing heard.
        expect(S().night.phase).toBe('lost');
        const result = S().result;
        expect(result).toMatchObject({ won: false, level: 'easy' });
        expect(Object.keys(W.end.from)).toContain(result.side);
        // Before midnight, by the night's own clock.
        expect(result.minutes).toBeGreaterThan(CONFIG.arc.clock.from);
        expect(result.minutes).toBeLessThan(24 * 60);
        expect(dom.el('veil').classList.contains('is-down')).toBe(false);
        expect(shown('night-hud')).toBe(false);
        expect(shown('clock')).toBe(false);
        expect(shown('end-card')).toBe(false);
        expect(S().sound.bed).toMatchObject({ fire: 0, insects: 0, wind: 0, rain: 0 });
        // (The score with them, 2026-12-23.)
        expect(S().sound.score).toMatchObject({ whine: 0, drone: 0 });
        // Not the long silence of a night that is over: it is still to be
        // heard.
        expect(S().sound).toMatchObject({ over: false, held: false });
        expect(S()).toMatchObject({ lightsOut: true, torchShare: 0 });
        expect(S().face).toMatchObject({ over: true, glimpse: true, shrieked: false });
        expect(S().loss).toMatchObject({ glimpse: true, out: false, knocked: false });
        // Nobody's eyes are left shining in that dark.
        expect(S().eyes.every((level) => level === 0)).toBe(true);
        const played = S().sound.played;
        // What is played from here on, by name.
        const heard = [];
        const audio = main.__test__.audio();
        const play = audio.play;
        audio.play = (cues) => { for (const cue of cues) if (cue) heard.push(cue.voice); return play(cues); };
        // The view is not the visitor's while it goes.
        step();
        const view = S().view;
        key('keydown', 'ArrowRight');
        ending(0.2);
        key('keyup', 'ArrowRight');
        expect(S().view.yaw).toBe(view.yaw);
        // And nothing pauses what is already over.
        key('keydown', 'Escape');
        expect(S().phase).toBe('ending');
        expect(shown('pause-card')).toBe(false);
        // Dark and silent still, for a third of a second.
        expect(S().torchShare).toBe(0);
        expect(S().endedFor).toBeLessThan(A.frames[0].at);
        expect(heard).toEqual([]);

        // 2. ITS FACE, THREE TIMES. Every frame of the page from here to
        //    the card, as it was.
        const frames = [];
        while (S().phase === 'ending' && frames.length < A.card * 30 + 10) {
            step();
            frames.push({
                t: S().endedFor, share: S().torchShare, staged: S().face.staged, view: S().view,
                veil: dom.el('veil').classList.contains('is-down'), heard: heard.length, phase: S().phase
            });
        }
        const runs = [];
        frames.forEach((frame, at) => {
            if (frame.share <= 0) return;
            const last = runs[runs.length - 1];
            if (last && last.end === at - 1) {
                last.end = at;
                last.frames.push(frame);
            } else runs.push({ start: at, end: at, frames: [frame] });
        });
        expect(runs).toHaveLength(3);
        const night = main.__test__.night();
        const size = night.figures.find((one) => one.id === night.caught.id).size;
        runs.forEach((run, index) => {
            const F = A.frames[index];
            // ONE LEVEL OF LIGHT: it does not flicker and does not fade.
            expect(new Set(run.frames.map((frame) => frame.share)).size).toBe(1);
            expect(run.frames[0].share).toBeCloseTo(F.dim * size, 9);
            // As long as the frame is, to a frame of the page: it is seen
            // on any machine, since the last of a night is played a
            // thirtieth of a second at a time.
            expect(Math.abs(run.frames.length / 30 - (F.till - F.at))).toBeLessThan(0.07);
            // IT IS NEVER SEEN TO MOVE: one view and one lens through all
            // of a frame, and it stood where that frame has it.
            for (const frame of run.frames) {
                expect(frame.staged).toBe(index);
                expect([frame.view.yaw, frame.view.pitch, frame.view.zoom]).toEqual([run.frames[0].view.yaw, run.frames[0].view.pitch, run.frames[0].view.zoom]);
                expect(frame.veil).toBe(false);
            }
            expect(run.frames[0].view.zoom).toBe(F.zoom);
        });
        // The longest look is the last, with its face in the visitor's own.
        expect(runs[2].frames.length).toBeGreaterThan(runs[0].frames.length * 1.5);
        // Real dark between them, for it to have come nearer in.
        expect(runs[1].start - runs[0].end - 1).toBeGreaterThanOrEqual(4);
        expect(runs[2].start - runs[1].end - 1).toBeGreaterThanOrEqual(4);
        // And each time the view is lower: its face comes down to the eye.
        expect(runs[1].frames[0].view.pitch).toBeLessThan(runs[0].frames[0].view.pitch);
        expect(runs[2].frames[0].view.pitch).toBeLessThan(runs[1].frames[0].view.pitch);

        // 3. IT IS HEARD: one sound, from the first light on it, and
        //    nothing else at all.
        expect(heard).toEqual(['shriek']);
        expect(frames[runs[0].start].heard).toBe(1);
        expect(frames[runs[0].start - 1].heard).toBe(0);
        expect(CONFIG.sound.voices.shriek.loud).toBe(true);

        // 4. BLACK, straight off the last frame, and at once: nothing
        //    fades. The sound is cut dead with the picture.
        const black = frames.findIndex((frame) => frame.veil);
        expect(black).toBe(runs[2].end + 1);
        expect(frames.slice(black).every((frame) => frame.veil && frame.share === 0)).toBe(true);
        expect(dom.el('veil').style.getPropertyValue('--nm-fade')).toBe('0.05s');
        expect(S().sound.live).toBe(0);
        // No knock comes after it. (That is the ending of a visitor who is
        // shown no face: the test after this one.)
        expect(S().loss.knocked).toBe(false);

        // 5. The card: how long, from which side, the longest night so far.
        //    Not at once: the black is looked at first. And now the long
        //    silence.
        expect(A.card).toBeGreaterThan(A.black + 1);
        const last = frames[frames.length - 1];
        expect(last.phase).toBe('over');
        expect(frames[frames.length - 2].phase).toBe('ending');
        expect(last.t).toBeGreaterThanOrEqual(A.card);
        expect(last.t).toBeLessThan(A.card + 0.05);
        expect(S().phase).toBe('over');
        expect(S().sound).toMatchObject({ over: true });
        // No more was played than the switch and that.
        expect(S().sound.played).toBe(played + 1);
        expect(S().card).toBe('end');
        expect(shown('end-card')).toBe(true);
        expect(dom.el('end-eyebrow').textContent).toBe('Easy');
        expect(dom.el('end-title').textContent).toMatch(/^You lasted until 1[01]:\d\d p\.m\.$/);
        expect(dom.el('end-words').textContent).toBe(W.end.from[result.side]);
        expect(dom.el('end-best').textContent).toBe('That is your first night on Easy.');
        expect(shown('end-best')).toBe(true);
        // Try again is where a visitor is put.
        expect(dom.el('again-btn').focused).toBe(true);
        // It is kept, as the hour it ended.
        expect(kept('best')).toEqual({ easy: result.minutes, medium: null, hard: null });
        expect(S().record).toEqual({ best: result.minutes, previous: null, isNew: true });
        // What would be shared says the same, and asks.
        expect(S().share).toMatch(/^I lasted until 1[01]:\d\d p\.m\. by the fire\. Can you make it to morning\?$/);

        // 3. Try again: the picture back, the sound back, the fire as a
        //    night begins.
        dom.el('again-btn').click();
        expect(S().phase).toBe('playing');
        expect(S().card).toBe(null);
        expect(shown('end-card')).toBe(false);
        expect(shown('night-hud')).toBe(true);
        expect(dom.el('veil').classList.contains('is-down')).toBe(false);
        expect(S().night).toMatchObject({ phase: 'dusk', dark: 0, time: 0, level: 'easy', logs: CONFIG.levels.easy.logs, figures: [] });
        expect(S().pile).toBe(CONFIG.levels.easy.logs);
        expect(S().result).toBe(null);
        expect(S().figures).toBe(0);
        // Every light is as a night begins with it, and the lens is back
        // on the whole view.
        expect(S()).toMatchObject({ lightsOut: false, torchShare: 1, loss: null, face: null });
        expect(S().view).toMatchObject({ zoom: 1, zoomNow: 1 });
        expect(S().sound).toMatchObject({ over: false, held: false });
        expect(S().sound.level).toBe(CONFIG.sound.master);
        expect(dom.el('again-btn').focused).toBe(false);
        // And it only works from the card.
        const time = S().night.time;
        dom.el('again-btn').click();
        tick();
        expect(S().night.time).toBeGreaterThan(time);
    });

    test('A VISITOR WHO ASKS FOR LESS MOTION, AND HAD IT HOLD OF THEM: the picture has been black since it took hold and stays black, and the knock comes in the dark', async () => {
        await lose({ still: true });
        const E = CONFIG.ending.lost;
        expect(S().loss).toMatchObject({ glimpse: false, held: true });
        expect(S().face).toBe(null);
        expect(shown('shake')).toBe(false);
        const played = S().sound.played;
        // BLACK ALREADY, AND IT IS NOT BROUGHT BACK to be faded out again.
        expect(dom.el('veil').classList.contains('is-down')).toBe(true);
        let lifted = 0;
        let lit = 0;
        for (let i = 0; i < Math.round((E.knock + 0.3) * 30); i++) {
            step();
            if (!dom.el('veil').classList.contains('is-down')) lifted += 1;
            if (S().torchShare > 0) lit += 1;
        }
        expect(lifted).toBe(0);
        // Nor does the flashlight come back behind it.
        expect(lit).toBe(0);
        expect(S()).toMatchObject({ lightsOut: true, torchShare: 0 });
        // ONE KNOCK, and nothing else: the flashlight's switch was heard
        // when it took hold, and is not heard a second time.
        expect(S().sound.played).toBe(played + 1);
        expect(S().loss.knocked).toBe(true);
        until(() => S().phase === 'over', 10, 'the card came');
        expect(shown('end-card')).toBe(true);
    });

    test('A VISITOR WHO ASKS FOR LESS MOTION IS NOT SHOWN THE GLIMPSE (`?grabs=off`): the lights go, the picture fades, and the knock comes in the dark', async () => {
        await lose({ still: true, grabs: false });
        const E = CONFIG.ending.lost;
        expect(S().loss).toMatchObject({ glimpse: false, held: false });
        const view = { ...S().view };
        const played = S().sound.played;
        expect(dom.el('veil').classList.contains('is-down')).toBe(false);
        expect(dom.el('veil').style.getPropertyValue('--nm-fade')).toBe(`${E.fade}s`);
        ending(E.quiet + 0.1);
        // The lights are out and the picture is already going.
        expect(S()).toMatchObject({ lightsOut: true, torchShare: 0 });
        expect(dom.el('veil').classList.contains('is-down')).toBe(true);
        // The view was not turned, and nobody was stood in front of it.
        expect(S().view.yaw).toBe(view.yaw);
        expect(S().view.pitch).toBe(view.pitch);
        // The flashlight never comes back.
        for (let i = 0; i < 20; i++) {
            step();
            expect(S().torchShare).toBe(0);
        }
        // The switch, and the knock, from where it was when it reached them.
        ending(0.3);
        expect(S().sound.played).toBe(played + 2);
        expect(Math.hypot(S().loss.at[0], S().loss.at[2])).toBeLessThan(CONFIG.figure.reach + 0.01);
        until(() => S().phase === 'over', 10, 'the card came');
        expect(shown('end-card')).toBe(true);
    });

    test('A STICK STILL BURNING GOES OUT WITH THE REST: in that dark nothing is lit but its face', async () => {
        // (Nobody thrown off first, so the one that comes close ends it
        // while the stick is still burning.)
        await boot({ search: '?seed=47&lesson=off&fuel=0.05&grabs=off' });
        beginWith('none');
        aim(0, 0.6);
        const A = CONFIG.ending.face;
        const close = () => S().night.figures.find((one) => Math.hypot(one.x, one.z) < 4);
        until(() => Boolean(close()), 120, 'one of them is close');
        // A stick lying well out on the far side of the seat from it, with
        // most of its burning still to do.
        const away = Math.atan2(close().x, -close().z) + Math.PI;
        main.__test__.night().brands.push({
            id: 1, x: Math.sin(away) * 9, z: -Math.cos(away) * 9, from: { x: 0, y: 1, z: 0 }, air: 9, landed: true, left: 1
        });
        const lights = [];
        const stage = main.__test__.stage();
        const setBrands = stage.setBrands;
        stage.setBrands = (list) => { lights.push(list.length); return setBrands(list); };
        // And how many sticks the picture is asked to draw.
        const drawn = [];
        const view = main.__test__.brandView();
        const update = view.update;
        view.update = (list, ...rest) => { drawn.push(list.length); return update(list, ...rest); };
        until(() => S().phase === 'ending', 40, 'the night ended');
        expect(S().night.brands).toHaveLength(1);
        expect(S().night.brands[0].left).toBeGreaterThan(0.2);
        // Until that moment it was burning, and lit what it lay on.
        expect(lights.length).toBeGreaterThan(5);
        expect(lights.slice(0, -1).every((count) => count === 1)).toBe(true);
        // THE LIGHTS GO OUT AS IT ENDS: every one of them, and its flame
        // with its light, through all three frames and the black.
        expect(S().lightsOut).toBe(true);
        lights.length = 0;
        drawn.length = 0;
        ending(A.card + 0.2);
        expect(lights.length).toBeGreaterThan(5);
        expect(lights.every((count) => count === 0)).toBe(true);
        expect(drawn.every((count) => count === 0)).toBe(true);
        expect(S().phase).toBe('over');
    });

    test('a night that ends sooner than the longest is not called the longest, and the longest is still kept', async () => {
        const longest = hourOf(2, 10);
        await lose({ storage: { [CONFIG.storage.best]: JSON.stringify({ easy: longest, medium: null, hard: null }) } });
        until(() => S().phase === 'over', 10, 'the card came');
        expect(dom.el('end-best').textContent).toBe('Your longest night on Easy so far ended at 2:10 a.m.');
        expect(S().record).toMatchObject({ best: longest, isNew: false });
        expect(kept('best').easy).toBe(longest);
    });

    test('MORNING: they are left standing for the visitor to look at, and then the card for a first morning', async () => {
        await nearMorning();
        // How far the stage is told the day has come up, frame by frame.
        const rises = [];
        const stage = main.__test__.stage();
        const setMorning = stage.setMorning;
        stage.setMorning = (share) => { rises.push(share); return setMorning(share); };
        until(() => S().night.phase === 'dark', 30, 'the light went');
        tick();
        // Ten minutes before six, and already first light.
        expect(dom.el('clock').textContent).toBe('5:50 a.m.');
        expect(S().night.dawn).toBeGreaterThan(0);
        until(() => S().phase === 'ending', 12, 'morning came');

        // THEIR EYES GO OUT WITH THE FIRST OF THE DAY, if any still shone.
        for (const one of main.__test__.night().figures) Object.assign(one, { shine: 1, stared: false });
        tick();
        expect(Math.max(...S().eyes)).toBeGreaterThan(0.5);

        // 1. The moment it ends.
        expect(S().night).toMatchObject({ phase: 'won', dawn: 1 });
        expect(S().night.clock).toBe(CONFIG.arc.clock.to);
        expect(S().result).toEqual({ won: true, level: 'easy', minutes: CONFIG.arc.clock.to, side: null });
        expect(S().status).toBe(W.status.won);
        // No black, no card yet, and the fire is still heard.
        expect(dom.el('veil').classList.contains('is-down')).toBe(false);
        expect(shown('end-card')).toBe(false);
        expect(S().sound).toMatchObject({ over: false, held: false });
        // THE VIEW IS STILL THEIRS: they may turn and look.
        const before = S().view.yaw;
        key('keydown', 'ArrowRight');
        wait(0.5);
        key('keyup', 'ArrowRight');
        expect(S().view.yaw).toBeGreaterThan(before + 0.2);
        // And the night does not go on behind it.
        const time = S().night.time;
        wait(1);
        expect(S().night.time).toBe(time);

        // 2. The card, after a look round, and now the sound has stopped.
        wait(CONFIG.ending.won.card - 2.6);
        expect(S().phase).toBe('ending');
        expect(S().eyes.length).toBeGreaterThan(0);
        expect(S().eyes.every((level) => level === 0)).toBe(true);
        until(() => S().phase === 'over', 2, 'the card came');
        expect(dom.el('end-title').textContent).toBe('You made it to morning.');
        expect(dom.el('end-words').textContent).toBe(W.end.wonNote);
        expect(dom.el('end-best').textContent).toBe('That is your first morning on Easy.');
        expect(S().share).toBe('I made it to morning by the fire. Can you?');
        expect(kept('best').easy).toBe(CONFIG.arc.clock.to);
        expect(S().sound).toMatchObject({ over: true });
        expect(shown('night-hud')).toBe(false);

        // 3. THE DAY CAME UP OVER THEM the whole of that time: from the
        // gray the night ended in, never back, and full before the card.
        expect(rises.length).toBeGreaterThan(CONFIG.ending.won.rise / FRAME);
        expect(rises[0]).toBeLessThan(0.02);
        for (let i = 1; i < rises.length; i++) expect(rises[i]).toBeGreaterThanOrEqual(rises[i - 1]);
        expect(rises[rises.length - 1]).toBe(1);
        expect(rises.filter((share) => share > 0 && share < 1).length).toBeGreaterThan(CONFIG.ending.won.rise / FRAME / 2);
        // And every one of them is still standing in it, where it was.
        expect(S().figures).toBeGreaterThan(0);
        // The next night is a night again.
        dom.el('again-btn').click();
        expect(rises[rises.length - 1]).toBe(0);
        expect(S().night).toMatchObject({ phase: 'dusk' });
    });

    test('the card may be had sooner by pressing the action, and CHANGE DIFFICULTY goes back to a welcome that knows the visitor', async () => {
        await nearMorning();
        until(() => S().phase === 'ending', 45, 'morning came');
        // Not in the same breath: a hold left over from the night is not a press.
        key('keydown', 'Space');
        tick(2);
        expect(S().phase).toBe('ending');
        // NOR WHILE THEY BURN (2026-12-21): a press is heard once the last
        // of them is gone, and not before.
        wait(0.7);
        expect(S().phase).toBe('ending');
        until(() => S().endedFor >= CONFIG.ending.won.least - 0.05, CONFIG.ending.won.least, 'the last of them had burned');
        expect(S().phase).toBe('ending');
        expect(S().pyre.over).toBe(true);
        wait(0.2);
        expect(S().phase).toBe('over');
        expect(CONFIG.ending.won.least).toBeLessThan(CONFIG.ending.won.card - 2);
        key('keyup', 'Space');
        expect(CONFIG.ending.won.card).toBeGreaterThan(3);

        dom.el('end-level-btn').click();
        expect(S().phase).toBe('welcome');
        expect(S().card).toBe('welcome');
        expect(shown('welcome-card')).toBe(true);
        expect(shown('end-card')).toBe(false);
        expect(dom.el('veil').classList.contains('is-down')).toBe(false);
        expect(S().night).toBe(null);
        // Nobody is standing behind the card.
        expect(S().figures).toBe(0);
        expect(S().frame).toMatchObject({ name: 'welcome', torch: true, dusk: 1 });
        expect(S().frame.figures).toEqual([]);
        // Nothing plays behind the welcome a visitor has come back to.
        expect(S().sound.held).toBe(true);
        expect(dom.el('welcome-best').textContent).toBe('Welcome back. You have made it to morning on Easy.');
        expect(shown('welcome-best')).toBe(true);
        // A night they have not tried has no longest.
        choose('level-hard');
        expect(S().level).toBe('hard');
        expect(dom.el('level-help').textContent).toBe(CONFIG.levels.hard.note);
        expect(shown('welcome-best')).toBe(false);
        expect(S().pile).toBe(CONFIG.levels.hard.logs);
        // The sound row is as they left it, for this visit.
        expect(S().soundChosen).toBe('headphones');
        expect(dom.el('sound-headphones').checked).toBe(true);
        // And it may be begun another way than the last was.
        beginWith('none');
        expect(S().night).toMatchObject({ phase: 'dusk', level: 'hard', logs: CONFIG.levels.hard.logs });
        expect(S().mode).toBe('none');
        expect(S().sound.on).toBe(false);
    });

    test('the hour is said as it turns and shown to the ten minutes, and first light is said when it comes', async () => {
        await boot({ search: '?seed=47&lesson=off&clock=10:58' });
        beginWith('none');
        until(() => S().night.phase === 'dark', 30, 'the light went');
        tick();
        expect(dom.el('clock').textContent).toBe('10:50 p.m.');
        until(() => S().status === 'It is 11 p.m.', 6, 'eleven was said');
        tick();
        expect(dom.el('clock').textContent).toBe('11:00 p.m.');

        // (First light is the last twenty seconds of a night, and a night
        // is three minutes now: by the clock it is a little after five.)
        await boot({ search: '?seed=47&lesson=off&clock=5:00' });
        beginWith('none');
        until(() => S().night.phase === 'dark', 30, 'the light went');
        expect(S().night.dawn).toBe(0);
        until(() => S().status === W.status.dawn, 8, 'first light was said');
        expect(S().night.dawn).toBeGreaterThan(0);
        expect(S().night.phase).toBe('dark');
    });

    // Steve, 2026-12-13: "I still didn't see a clock on the screen".
    test('THE HOUR IS ON THE SCREEN FROM THE FIRST FRAME OF A NIGHT: dusk, then the hour, with a line under it that fills toward morning', async () => {
        await boot({ search: '?seed=47&lesson=off' });
        const line = () => Number(dom.el('clock').style.getPropertyValue('--nm-night'));
        // Behind the welcome there is no night, and no hour.
        expect(shown('night-hud')).toBe(false);
        beginWith('none');
        tick();
        expect(shown('night-hud')).toBe(true);
        expect(shown('clock')).toBe(true);
        expect(dom.el('clock').textContent).toBe('Dusk');
        expect(dom.el('clock').textContent).toBe(W.clock.dusk);
        expect(line()).toBe(0);
        until(() => S().night.phase === 'dark', CONFIG.dusk.short + CONFIG.dusk.fall + 1, 'the light went');
        tick();
        expect(dom.el('clock').textContent).toBe('10:00 p.m.');
        expect(line()).toBeLessThan(0.01);
        // A tenth of the night on, the line is a tenth of the way along,
        // and the hour has moved with it.
        const dark = CONFIG.levels.easy.dark;
        aim(0, 1);
        wait(dark / 10);
        expect(line()).toBeGreaterThan(0.09);
        expect(line()).toBeLessThan(0.12);
        expect(dom.el('clock').textContent).toBe('10:40 p.m.');
        // It is the same share the hour is of the way from ten to six.
        expect(line()).toBeCloseTo(S().night.darkTime / dark, 2);
    });

    test('a visitor\'s address cannot name the hour or the fire: the night is the night', async () => {
        await boot({ hostname: 'www.scenexp.com', search: '?clock=5:50&fuel=0.05&level=hard' });
        expect(S().level).toBe('easy');
        beginWith('none');
        expect(S().night).toMatchObject({ level: 'easy', fuel: CONFIG.fuel.start });
        toTheDark();
        tick();
        expect(dom.el('clock').textContent).toBe('10:00 p.m.');
    });
});

describe('THE THREE NIGHTS, AND WHAT IS KEPT', () => {
    test('a night is chosen on the card, its note says what it is, and the choice is kept', async () => {
        await boot();
        expect(S().level).toBe('easy');
        expect(globalThis.localStorage.getItem(CONFIG.storage.difficulty)).toBe(null);
        choose('level-medium');
        expect(S().level).toBe('medium');
        expect(dom.el('level-help').textContent).toBe(CONFIG.levels.medium.note);
        expect(globalThis.localStorage.getItem(CONFIG.storage.difficulty)).toBe('medium');
        // The pile behind the card is that night's.
        expect(S().pile).toBe(CONFIG.levels.medium.logs);
        beginWith('none');
        expect(S().night).toMatchObject({ level: 'medium', logs: CONFIG.levels.medium.logs });
        // Not once the night is under way.
        choose('level-hard');
        expect(S().level).toBe('medium');
    });

    test('A VISITOR WHO HAS BEEN HERE BEFORE finds the page as they left it', async () => {
        await boot({
            storage: {
                [CONFIG.storage.difficulty]: 'medium',
                [CONFIG.storage.best]: JSON.stringify({ easy: CONFIG.arc.clock.to, medium: hourOf(2, 10), hard: null }),
                [CONFIG.storage.settings]: JSON.stringify({ speed: 1.5, invert: true, cues: false, brightness: 1.4, volume: 1, taught: true })
            }
        });
        expect(S().level).toBe('medium');
        expect(dom.el('level-medium').checked).toBe(true);
        expect(dom.el('level-easy').checked).toBe(false);
        expect(dom.el('welcome-best').textContent).toBe('Welcome back. Your longest night on Medium so far ended at 2:10 a.m.');
        expect(shown('welcome-best')).toBe(true);
        expect(dom.el('brightness').value).toBe('1.4');
        // (Kept before there was any music to keep a choice about, 2026-12-23:
        // it is played.)
        expect(S().settings).toEqual({ speed: 1.5, invert: true, cues: false, score: true, brightness: 1.4, volume: 1, taught: true, metSmall: false, metGiant: false, metKnock: false, metFlare: false, ...UNMET });
        choose('level-easy');
        expect(dom.el('welcome-best').textContent).toBe('Welcome back. You have made it to morning on Easy.');
        choose('level-medium');
        // They have had the lesson: the night comes without it.
        beginWith('none');
        expect(S().night).toMatchObject({ level: 'medium', lesson: false });
        expect(S().lesson).toBe('done');
        tick();
        expect(S().prompt).toBe('');
    });

    test('whatever was typed into storage by hand is not believed', async () => {
        await boot({
            storage: {
                [CONFIG.storage.difficulty]: 'impossible',
                [CONFIG.storage.best]: '{"easy":99999,"medium":"<img>"}',
                [CONFIG.storage.settings]: '{"speed":900,"brightness":"dark","cues":"no"'
            }
        });
        expect(S().phase).toBe('welcome');
        expect(S().level).toBe('easy');
        expect(shown('welcome-best')).toBe(false);
        expect(S().settings).toEqual({
            speed: 1, invert: false, cues: true, score: true, brightness: CONFIG.night.brightness.start, volume: 1, taught: false, metSmall: false, metGiant: false, metKnock: false, metFlare: false,
            ...UNMET
        });
    });

    test('the brightness is kept once the slider is let go', async () => {
        await boot();
        dom.el('welcome-settings-btn').click();
        dom.el('brightness').value = '1.6';
        fire(dom.el('brightness'), 'input');
        expect(kept('settings')).toBe(null);
        fire(dom.el('brightness'), 'change');
        expect(kept('settings').brightness).toBe(1.6);
        expect(S().settings.brightness).toBe(1.6);
    });

    test('with sounds shown turned off, nothing is drawn for a sound, and a screen reader is still told', async () => {
        await boot({
            search: '?seed=47&lesson=off',
            storage: { [CONFIG.storage.settings]: JSON.stringify({ cues: false, taught: true }) }
        });
        beginWith('none');
        until(() => S().night.phase === 'dark', 30, 'the light went');
        let said = '';
        for (let i = 0; i < Math.ceil((CONFIG.first.knock.after + 2) / FRAME); i++) {
            step();
            if (S().status.startsWith('A knock')) said = S().status;
            expect(dom.el('caption').textContent).toBe('');
            expect(shown('caption')).toBe(false);
        }
        expect(said).toBe('A knock on wood, far to your left.');
    });
});

describe('THE SETTINGS', () => {
    test('from the welcome and back: Done, or Escape, and the card they came from has the focus where they left it', async () => {
        await boot();
        dom.el('welcome-settings-btn').click();
        expect(S().card).toBe('settings');
        expect(shown('settings-card')).toBe(true);
        expect(shown('welcome-card')).toBe(false);
        expect(dom.el('settings-done-btn').focused).toBe(true);
        // The night cannot be begun from behind it.
        beginWith('none');
        expect(S().phase).toBe('welcome');
        dom.el('settings-done-btn').click();
        expect(S().card).toBe('welcome');
        expect(shown('welcome-card')).toBe(true);
        expect(shown('settings-card')).toBe(false);
        expect(dom.el('welcome-settings-btn').focused).toBe(true);
        dom.el('welcome-settings-btn').click();
        key('keydown', 'Escape');
        expect(S().card).toBe('welcome');
        expect(S().phase).toBe('welcome');
    });

    test('from the pause and back to the pause: the night stays stopped the whole time', async () => {
        await boot({ search: '?seed=47&lesson=off' });
        beginWith('headphones');
        wait(2);
        key('keydown', 'Escape');
        const time = S().night.time;
        dom.el('pause-settings-btn').click();
        expect(S().card).toBe('settings');
        expect(S().phase).toBe('paused');
        expect(shown('pause-card')).toBe(false);
        wait(2);
        expect(S().night.time).toBe(time);
        expect(S().sound.level).toBe(0);
        // Start over does nothing from behind it.
        dom.el('restart-btn').click();
        expect(S().night.time).toBe(time);
        // Escape closes the settings. It does not resume the night.
        key('keydown', 'Escape');
        expect(S().card).toBe('pause');
        expect(S().phase).toBe('paused');
        expect(shown('pause-card')).toBe(true);
        expect(dom.el('pause-settings-btn').focused).toBe(true);
        wait(0.5);
        key('keydown', 'Escape');
        expect(S().phase).toBe('playing');
        expect(S().card).toBe(null);
    });

    test('they open as the settings stand, each one does what it says, and each is kept', async () => {
        await boot();
        dom.el('welcome-settings-btn').click();
        const K = CONFIG.settings.speed;
        expect(dom.el('look-speed').value).toBe(String(K.start));
        expect([dom.el('look-speed').min, dom.el('look-speed').max, dom.el('look-speed').step]).toEqual([String(K.min), String(K.max), String(K.step)]);
        expect(dom.el('invert-look').checked).toBe(false);
        expect(dom.el('show-cues').checked).toBe(true);
        // Nobody has had the lesson yet, so it is due.
        expect(dom.el('teach-again').checked).toBe(true);

        dom.el('look-speed').value = '1.8';
        fire(dom.el('look-speed'), 'input');
        expect(S().settings.speed).toBe(1.8);
        fire(dom.el('look-speed'), 'change');
        choose('invert-look', true);
        choose('show-cues', false);
        choose('teach-again', false);
        expect(kept('settings')).toEqual({
            speed: 1.8, invert: true, cues: false, score: true, brightness: CONFIG.night.brightness.start, volume: 1, taught: true, metSmall: false, metGiant: false, metKnock: false, metFlare: false,
            ...UNMET
        });
        dom.el('settings-done-btn').click();

        // The look is faster, and upside down: the up arrow looks down.
        beginWith('none');
        expect(S().night.lesson).toBe(false);
        const before = S().view;
        key('keydown', 'ArrowRight');
        key('keydown', 'ArrowUp');
        wait(0.3);
        key('keyup', 'ArrowRight');
        key('keyup', 'ArrowUp');
        expect(S().view.pitch).toBeLessThan(before.pitch);
        const turned = S().view.yaw - before.yaw;
        expect(turned).toBeGreaterThan(0);

        // Against the page as it is made, over the same third of a second.
        await boot({ storage: { [CONFIG.storage.settings]: JSON.stringify({ taught: true }) } });
        beginWith('none');
        const plain = S().view;
        key('keydown', 'ArrowRight');
        key('keydown', 'ArrowUp');
        wait(0.3);
        key('keyup', 'ArrowRight');
        key('keyup', 'ArrowUp');
        expect(S().view.pitch).toBeGreaterThan(plain.pitch);
        expect(turned / (S().view.yaw - plain.yaw)).toBeCloseTo(1.8, 1);
    });

    test('"Show the lesson on my next night" gives it again to a visitor who has had it', async () => {
        await boot({ storage: { [CONFIG.storage.settings]: JSON.stringify({ taught: true }) } });
        dom.el('welcome-settings-btn').click();
        expect(dom.el('teach-again').checked).toBe(false);
        choose('teach-again', true);
        expect(kept('settings').taught).toBe(false);
        dom.el('settings-done-btn').click();
        beginWith('none');
        expect(S().night.lesson).toBe(true);
        expect(S().lesson).toBe('look');
    });

    test('FORGET MY LONGEST NIGHTS forgets them, says so, and leaves the rest', async () => {
        await boot({
            storage: {
                [CONFIG.storage.difficulty]: 'easy',
                [CONFIG.storage.best]: JSON.stringify({ easy: hourOf(1), medium: null, hard: null }),
                [CONFIG.storage.settings]: JSON.stringify({ speed: 1.3 })
            }
        });
        expect(shown('welcome-best')).toBe(true);
        dom.el('welcome-settings-btn').click();
        expect(dom.el('forget-status').textContent).toBe('');
        dom.el('forget-btn').click();
        expect(dom.el('forget-status').textContent).toBe(W.settings.forgot);
        expect(globalThis.localStorage.getItem(CONFIG.storage.best)).toBe(null);
        expect(kept('settings').speed).toBe(1.3);
        expect(globalThis.localStorage.getItem(CONFIG.storage.difficulty)).toBe('easy');
        dom.el('settings-done-btn').click();
        expect(dom.el('welcome-best').textContent).toBe('');
        expect(shown('welcome-best')).toBe(false);
        // Opened again, it does not still say so.
        dom.el('welcome-settings-btn').click();
        expect(dom.el('forget-status').textContent).toBe('');
    });

    test('they open with the brightness as it stands', async () => {
        await boot({ storage: { [CONFIG.storage.settings]: JSON.stringify({ brightness: 1.35 }) } });
        // Moved, and not let go of where it would be kept.
        dom.el('brightness').value = '2';
        dom.el('welcome-settings-btn').click();
        expect(dom.el('brightness').value).toBe('1.35');
    });
});

// Steve, 2026-12-20: "Maybe we create a separate help/how-to-play card
// that the welcome card can link to? This would free up some space in the
// welcome card." It was a list folded into the welcome card and again
// into the pause card.
describe('HOW TO PLAY, a card of its own', () => {
    test('from the welcome and back: Done, or Escape, and the focus is where they left it', async () => {
        await boot();
        dom.el('welcome-help-btn').click();
        expect(S().card).toBe('help');
        expect(S().phase).toBe('welcome');
        expect(shown('help-card')).toBe(true);
        expect(shown('welcome-card')).toBe(false);
        expect(dom.el('help-done-btn').focused).toBe(true);
        // The night cannot be begun from behind it, and the settings do not
        // open over it.
        beginWith('none');
        expect(S().phase).toBe('welcome');
        dom.el('welcome-settings-btn').click();
        expect(S().card).toBe('help');
        expect(shown('settings-card')).toBe(false);
        dom.el('help-done-btn').click();
        expect(S().card).toBe('welcome');
        expect(shown('welcome-card')).toBe(true);
        expect(shown('help-card')).toBe(false);
        expect(dom.el('welcome-help-btn').focused).toBe(true);
        dom.el('welcome-help-btn').click();
        key('keydown', 'Escape');
        expect(S().card).toBe('welcome');
        expect(S().phase).toBe('welcome');
        expect(dom.el('welcome-help-btn').focused).toBe(true);
        // Reading it made no sound and began nothing.
        expect(dom.audio.contexts).toHaveLength(0);
        expect(S().night).toBe(null);
        // And the settings still go back to their own button.
        dom.el('welcome-settings-btn').click();
        dom.el('settings-done-btn').click();
        expect(dom.el('welcome-settings-btn').focused).toBe(true);
    });

    test('from the pause and back to the pause: the night stays stopped the whole time', async () => {
        await boot({ search: '?seed=47&lesson=off' });
        beginWith('headphones');
        wait(2);
        key('keydown', 'Escape');
        const time = S().night.time;
        dom.el('pause-help-btn').click();
        expect(S().card).toBe('help');
        expect(S().phase).toBe('paused');
        expect(shown('help-card')).toBe(true);
        expect(shown('pause-card')).toBe(false);
        wait(2);
        expect(S().night.time).toBe(time);
        expect(S().sound.level).toBe(0);
        // Neither Resume nor Start over does anything from behind it.
        dom.el('restart-btn').click();
        expect(S().night.time).toBe(time);
        // Escape closes it. It does not resume the night.
        key('keydown', 'Escape');
        expect(S().card).toBe('pause');
        expect(S().phase).toBe('paused');
        expect(shown('pause-card')).toBe(true);
        expect(dom.el('pause-help-btn').focused).toBe(true);
        dom.el('pause-help-btn').click();
        dom.el('help-done-btn').click();
        expect(S().card).toBe('pause');
        wait(0.5);
        key('keydown', 'Escape');
        expect(S().phase).toBe('playing');
        expect(S().card).toBe(null);
    });

    test('it is not there to be opened in the middle of a night', async () => {
        await boot({ search: '?seed=47&lesson=off' });
        beginWith('none');
        wait(1);
        dom.el('welcome-help-btn').click();
        dom.el('pause-help-btn').click();
        expect(S().card).toBe(null);
        expect(S().phase).toBe('playing');
        expect(shown('help-card')).toBe(false);
    });
});

describe('THE FLARE AND THE STORM, ON THE PAGE (TASKS N5)', () => {
    const FL = CONFIG.flare;
    const taught = { [CONFIG.storage.settings]: JSON.stringify({ taught: true, metSmall: true, metKnock: true, metFlare: true }) };
    /** Begin a night in an act, with nobody in it unless they are asked for. */
    const beginIn = async (act, { search = '', empty = true, ...options } = {}) => {
        await boot({ search: `?seed=47&level=medium&act=${act}${search}`, storage: taught, ...options });
        beginWith('none');
        until(() => S().night.phase === 'dark', CONFIG.arc.dusk + CONFIG.dusk.fall + 3, 'the light went');
        if (empty) main.__test__.night().figures = [];
    };
    /** What the stage is sent through one of its setters from now on. */
    const watch = (name) => {
        const stage = main.__test__.stage();
        const real = stage[name];
        const sent = [];
        stage[name] = (...args) => { sent.push(args); return real(...args); };
        return sent;
    };
    const press = (code) => { key('keydown', code); step(); key('keyup', code); };

    test('F LIGHTS ONE: the count goes down, the words say what it shows, and the stage and the rule are given the same light', async () => {
        await beginIn(1);
        main.__test__.night().figures = [];
        expect(S().night.flares).toBe(2);
        expect(shown('flares')).toBe(true);
        expect(dom.el('flares').style.getPropertyValue('--nm-flares')).toBe('2');
        const sent = watch('setFlare');
        press('KeyF');
        expect(S().night.flares).toBe(1);
        expect(dom.el('flares').style.getPropertyValue('--nm-flares')).toBe('1');
        expect(dom.el('flare-btn').getAttribute('aria-label')).toBe('Light a flare, 1 left');
        expect(S().status).toBe(`${W.status.flare.lit} ${W.status.nobodyOut}`);
        wait(FL.light + 1);
        expect(sent[sent.length - 1]).toEqual([1]);
        expect(main.__test__.flareView().group).toBeDefined();
        // Held down, a key lights one and not a pocketful.
        expect(S().night.flares).toBe(1);
        wait(FL.burn + FL.fade);
        expect(S().night.flare).toBe(null);
        expect(sent[sent.length - 1]).toEqual([0]);
        expect(sent.every(([share]) => share >= 0 && share <= 1)).toBe(true);
        // The next is the last, and after it F is answered in words.
        press('KeyF');
        wait(FL.light + FL.burn + FL.fade + 0.2);
        expect(S().night.flares).toBe(0);
        press('KeyF');
        expect(S().notice).toBe(W.status.flare.none);
        expect(S().status).toBe(W.status.flare.none);
        expect(dom.el('flare-btn').classList.contains('is-spent')).toBe(true);
        expect(dom.el('flare-btn').classList.contains('is-ready')).toBe(false);
    });

    test('they are told to a screen reader as they run, and a thumb has a button', async () => {
        await beginIn(1, { touch: true, empty: false });
        until(() => S().night.figures.length > 0, 60, 'one of them came');
        expect(dom.el('flare-btn').classList.contains('is-ready')).toBe(true);
        aim(0, 1.2);
        dom.el('flare-btn').click();
        step();
        expect(S().night.flare).not.toBe(null);
        expect(S().status).toMatch(/^A red flare is burning, and nothing can move\. \w+ of them (is|are) out there\.$/);
        const said = [];
        for (let i = 0; i < (FL.light + FL.burn + 1) / FRAME; i++) {
            step();
            said.push(S().status);
        }
        expect(said).toContain(W.status.flare.driven);
        expect(S().night.figures.every((one) => one.state === 'going')).toBe(true);
    });

    test('pressed at dusk it is kept, and the line says why', async () => {
        await boot({ search: '?seed=47&lesson=off' });
        beginWith('none');
        step();
        press('KeyF');
        expect(S().night.flares).toBe(CONFIG.levels.easy.flares);
        expect(S().notice).toBe(W.status.flare.dusk);
    });

    test('THE FIRST TIME ONE IS CLOSE, and once only, the visitor is told they have one', async () => {
        const unmet = { [CONFIG.storage.settings]: JSON.stringify({ taught: true, metSmall: true, metKnock: true }) };
        await boot({ search: '?seed=47&level=medium&act=1&stare=off', storage: unmet });
        beginWith('none');
        until(() => S().night.phase === 'dark', CONFIG.arc.dusk + CONFIG.dusk.fall + 3, 'the light went');
        const night = main.__test__.night();
        const put = (range) => {
            night.figures = night.figures.slice(0, 1);
            Object.assign(night.figures[0], { state: 'coming', kind: 'tall', x: 0, z: range, timer: 99, nerve: 0 });
        };
        put(CONFIG.lesson.flareWithin + 1);
        tick(3);
        expect(S().settings.metFlare).toBe(false);
        put(CONFIG.lesson.flareWithin - 0.5);
        tick(2);
        expect(S().notice).toBe(W.tips.flare.desktop);
        expect(S().status).toBe(W.tips.flare.desktop);
        expect(kept('settings').metFlare).toBe(true);
        wait(CONFIG.lesson.noticeFor + 1);
        put(3);
        tick(3);
        expect(S().notice).not.toBe(W.tips.flare.desktop);
        for (const words of Object.values(W.tips.flare)) expect(words.length).toBeLessThanOrEqual(84);
        expect(W.tips.flare.desktop).toContain('Press F');
        expect(W.tips.flare.touch).toContain('Tap Flare');
    });

    test('EACH ACT\'S WEATHER IS TOLD OF ONCE: the first gust, and the rain, and that it has stopped', async () => {
        await beginIn(2);
        // THE WIND IS TOLD OF EVEN WHEN ITS FIRST GUST HAS NO ROOM FOR THE
        // WORDS (2026-12-23). On this night a pack comes in with the first
        // gust and its line is the one being read. The first gust used to
        // count as the telling whether or not anything was shown, and this
        // night's wind was never explained. It is told at the next gust
        // that finds the line free.
        const before = [];
        let crowded = 0;
        until(() => {
            const notice = S().notice;
            before.push(notice);
            if (notice && notice !== W.status.wind && S().night.dip > 0.02) crowded += 1;
            return notice === W.status.wind;
        }, 45, 'the wind was told of');
        expect(before).toContain(W.status.pack);
        expect(crowded).toBeGreaterThan(0);
        expect(S().status).toBe(W.status.wind);
        const dips = [];
        const sent = watch('setFire');
        for (let i = 0; i < 30 / FRAME; i++) {
            step();
            dips.push(S().night.dip);
            // What the stage's fire is drawn in by is the rule's own.
            expect(sent[sent.length - 1][1].dip).toBeCloseTo(1 - (1 - S().night.dip) * (1 - S().night.drawn), 12);
        }
        expect(Math.max(...dips)).toBeGreaterThan(0.05);
        // (Between gusts it is let go: all but, this far into the act.)
        expect(Math.min(...dips)).toBeLessThan(0.005);
        wait(CONFIG.lesson.noticeFor);
        expect(S().notice).not.toBe(W.status.wind);
        // ONCE: no gust after it brings the words back.
        let again = 0;
        for (let i = 0; i < 30 / FRAME; i++) {
            step();
            if (S().notice === W.status.wind) again += 1;
        }
        expect(again).toBe(0);
    });

    test('THE RAIN AND THE LIGHTNING: heard, said, lit by one number, and put out with the night', async () => {
        await boot({ search: '?seed=47&level=medium&act=3', storage: taught });
        beginWith('headphones');
        until(() => S().night.phase === 'dark', CONFIG.arc.dusk + CONFIG.dusk.fall + 3, 'the light went');
        main.__test__.night().figures = [];
        until(() => S().night.weather.rain === 1, 12, 'the rain came on');
        expect(S().notice).toBe(W.status.rain);
        // (As near as the bed sends a level: a step too small to hear is not.)
        expect(Math.abs(S().sound.bed.rain - CONFIG.sound.bed.rain.full)).toBeLessThanOrEqual(CONFIG.sound.bed.still);
        const flashes = watch('setFlash');
        const levels = [];
        let struckAt = null;
        for (let i = 0; i < 45 / (1 / 60) && (struckAt === null || S().seconds - struckAt < 1.5); i++) {
            main.frame(1 / 60);
            const now = S();
            levels.push(now.storm.level);
            // The sky that is drawn is the sky the rule was given.
            expect(flashes[flashes.length - 1][0]).toBe(now.storm.level);
            if (now.storm.level > 0 && struckAt === null) {
                struckAt = now.seconds;
                expect(now.status).toBe(`${W.status.stroke} ${W.status.nobodyOut}`);
            }
        }
        expect(struckAt).not.toBe(null);
        expect(Math.max(...levels)).toBeGreaterThan(0.8);
        expect(levels[levels.length - 1]).toBe(0);
        // Its thunder is on its way, and is captioned when it comes.
        expect(S().night.thunder).toBe(1);
        until(() => S().caption === W.cues.thunder.ahead || S().caption === W.cues.thunder.left || S().caption === W.cues.thunder.right, 8, 'the thunder was captioned');
        // And a new night has none of it.
        key('keydown', 'Escape');
        key('keyup', 'Escape');
        dom.el('restart-btn').click();
        step();
        expect(S().storm).toMatchObject({ level: 0, struck: 0 });
    });

    test('A LOST NIGHT\'S LAST SECONDS HAVE NO LIGHTNING IN THEM AND NO RED: every light out but the one on its face', async () => {
        await beginIn(3, { empty: false });
        const night = main.__test__.night();
        Object.assign(night.figures[0], { state: 'coming', kind: 'tall', x: 0, z: CONFIG.figure.reach - 0.2, timer: 0, nerve: 0, will: 1 });
        const flash = watch('setFlash');
        const flare = watch('setFlare');
        // A stroke at its very height, and the night ends under it.
        main.__test__.stormView().hold(CONFIG.lightning.attackSeconds, { bearing: 0, side: 1 });
        step();
        expect(S().storm.level).toBeGreaterThan(0.9);
        expect(flash[flash.length - 1][0]).toBeGreaterThan(0);
        night.phase = 'lost';
        night.caught = { id: night.figures[0].id, at: [0, 1.4, 1] };
        until(() => S().phase === 'ending', 1, 'the night ended');
        // IT IS GONE WITH THE REST, AT ONCE (2026-12-20): the dark its
        // face comes out of is all the way dark from the first moment.
        expect(S().lightsOut).toBe(true);
        expect(S().storm.level).toBe(0);
        flash.length = 0;
        flare.length = 0;
        const A = CONFIG.ending.face;
        for (let i = 0; i < Math.ceil(A.card * 30) + 4 && S().phase === 'ending'; i++) {
            step();
            expect(S().storm.level).toBe(0);
        }
        expect(flash.length).toBeGreaterThan(10);
        expect(flash.every((sent) => sent[0] === 0)).toBe(true);
        expect(flare.every((sent) => sent[0] === 0)).toBe(true);
    });

    test('?flare AND ?flash HOLD A NIGHT UNDER ONE, for a look', async () => {
        await beginIn(1, { search: '&flare' });
        wait(30);
        expect(S().night.flare).not.toBe(null);
        expect(main.__test__.rules().flare.burn).toBe(Infinity);
        main.__test__.dispose();
        dom.uninstall();
        await beginIn(3, { search: '&flash' });
        wait(5);
        expect(S().storm.level).toBeGreaterThan(0.95);
        expect(S().storm.held).not.toBe(null);
    });

    test('and a night without either is the night as it was', async () => {
        await beginIn(3, { search: '&flares=off&storm=off' });
        expect(shown('flares')).toBe(false);
        expect(shown('flare-btn')).toBe(false);
        press('KeyF');
        expect(S().night.flare).toBe(null);
        expect(S().notice).toBe('');
        wait(20);
        expect(S().night).toMatchObject({ gust: 0, dip: 0, strokes: 0, weather: { rain: 0, cloud: 0 } });
    });
});

describe('THE NIGHT BY EAR, ON THE PAGE (TASKS N7)', () => {
    const taught = { [CONFIG.storage.settings]: JSON.stringify({ taught: true, metSmall: true, metKnock: true, metFlare: true }) };
    const D = CONFIG.watch.caller.draw;
    /** A night in the dark with nobody in it, listened to one of the three
     *  ways ('speakers', 'headphones', 'none'). */
    const beginBy = async (how, { search = '', ...options } = {}) => {
        await boot({ search: `?seed=47&lesson=off${search}`, storage: taught, ...options });
        beginWith(how);
        until(() => S().night.phase === 'dark', CONFIG.arc.dusk + CONFIG.dusk.fall + 3, 'the light went');
        main.__test__.night().figures = [];
        main.__test__.night().knocks = [];
    };
    /** What is played from now on, by its voice. */
    const listen = () => {
        const audio = main.__test__.audio();
        const real = audio.play;
        const heard = [];
        audio.play = (cues) => {
            for (const cue of cues) if (cue) heard.push({ at: S().seconds, ...cue });
            return real(cues);
        };
        return heard;
    };
    /** One of them put `range` meters off to the right, and kept there. */
    const put = (range) => {
        const { createWatcher } = watchersModule;
        main.__test__.night().figures = [Object.assign(createWatcher(0, 0, 900), { state: 'coming', x: range, z: 0, timer: 999, nerve: 999 })];
    };
    const pressM = (more = {}) => fire(dom.documentStub, 'keydown', { code: 'KeyM', target: dom.documentStub.body, ...more });
    let watchersModule;
    beforeAll(async () => { watchersModule = await import('../www/nightmare/js/watchers.min.js'); });

    test('M AND THE BUTTON TURN THE SOUND OFF AND ON AGAIN, the way it was being listened to', async () => {
        await beginBy('headphones');
        const button = dom.el('sound-btn');
        expect(button.getAttribute('aria-pressed')).toBe('true');
        pressM();
        expect(S().sound).toMatchObject({ mode: 'none', on: false });
        expect(button.getAttribute('aria-pressed')).toBe('false');
        step();
        expect(S().status).toBe(W.status.soundOff);
        button.click();
        expect(S().sound).toMatchObject({ mode: 'headphones', on: true });
        expect(button.getAttribute('aria-pressed')).toBe('true');
        step();
        expect(S().status).toBe(W.status.soundOn);
        // A key held down is one press, and Command and M is the browser's.
        pressM({ repeat: true });
        pressM({ metaKey: true });
        pressM({ ctrlKey: true });
        expect(S().sound.on).toBe(true);
    });

    test('A NIGHT BEGUN WITHOUT SOUND CAN BE GIVEN IT, and one that has not begun cannot', async () => {
        await boot({ storage: taught });
        pressM();
        expect(S().sound).toMatchObject({ on: false, built: false });
        beginWith('none');
        step();
        expect(dom.el('sound-btn').getAttribute('aria-pressed')).toBe('false');
        expect(S().sound.built).toBe(false);
        pressM();
        expect(S().sound).toMatchObject({ mode: 'speakers', on: true, built: true });
    });

    test('THE VOLUME is a share, is said as one, is kept, and is heard at once', async () => {
        await boot({ storage: taught });
        dom.el('welcome-settings-btn').click();
        const slider = dom.el('volume');
        const K = CONFIG.settings.volume;
        expect([slider.min, slider.max, slider.step, slider.value]).toEqual([String(K.min), String(K.max), String(K.step), '1']);
        expect(dom.el('volume-value').textContent).toBe('100%');
        slider.value = '0.55';
        fire(slider, 'input');
        expect(dom.el('volume-value').textContent).toBe('55%');
        expect(slider.getAttribute('aria-valuetext')).toBe('55%');
        expect(S().sound.volume).toBe(0.55);
        fire(slider, 'change');
        expect(kept('settings').volume).toBe(0.55);
        // And it is there on the next visit, before anything is touched.
        await boot({ storage: { [CONFIG.storage.settings]: JSON.stringify({ taught: true, volume: 0.3 }) } });
        expect(S().sound.volume).toBe(0.3);
        dom.el('welcome-settings-btn').click();
        expect(dom.el('volume').value).toBe('0.3');
        expect(dom.el('volume-value').textContent).toBe('30%');
    });

    test('A KNOCK DRAWS THE FIRE DOWN, TO THE EYE AND THE EAR: the light, the flames and the roar together', async () => {
        await beginBy('speakers', { search: '&storm=off&alarms=off' });
        const stage = main.__test__.stage();
        const setFire = stage.setFire;
        let dip = 0;
        stage.setFire = (fuel, more) => { dip = more.dip; return setFire(fuel, more); };
        const flames = main.__test__.fireView();
        const update = flames.update;
        let crouched = 0;
        flames.update = (time, fuel, more) => { crouched = more.drawn; return update(time, fuel, more); };
        wait(1);
        expect(crouched).toBe(0);
        const fed = S().sound.bed.fire;
        const wood = S().night.fuel;
        main.__test__.night().knocks.push({ at: 0, bearing: 1, range: 30 });
        wait(D.fall + D.hold * 0.8);
        expect(S().night.drawn).toBe(D.most);
        expect(dip).toBeCloseTo(D.most, 9);
        expect(crouched).toBe(D.most);
        expect(S().sound.bed.fire).toBeLessThan(fed * 0.75);
        wait(D.hold + D.rise + 1);
        expect(S().night.drawn).toBe(0);
        expect(dip).toBe(0);
        expect(S().sound.bed.fire).toBeGreaterThan(fed * 0.9);
        // It cost no wood but what burned meanwhile.
        expect(S().night.fuel).toBeGreaterThan(wood - 0.06);
    });

    test('THE HEART IS HEARD WITH ONE OF THEM CLOSE, quicker the closer, said once, and not with the night paused', async () => {
        await beginBy('headphones', { search: '&storm=off&alarms=off&calls=off' });
        const heard = listen();
        const beats = () => heard.filter((one) => one.voice === 'heart');
        const H = CONFIG.sound.heart;
        put(H.from + 2);
        wait(3);
        expect(beats()).toHaveLength(0);
        put(H.from - 0.3);
        tick(2);
        expect(dom.el('caption').textContent).toBe(W.cues.heart);
        wait(6);
        const slow = beats().length;
        expect(slow).toBeGreaterThan(4);
        // It is in the visitor, and so from nowhere.
        expect(beats().every((one) => one.at !== undefined)).toBe(true);
        put(H.full);
        wait(6);
        expect(beats().length - slow).toBeGreaterThan(slow * 1.4);
        const before = beats().length;
        key('keydown', 'Escape');
        key('keyup', 'Escape');
        wait(3);
        expect(beats().length).toBeLessThanOrEqual(before);
    });

    test('and an address can have a night without it', async () => {
        await beginBy('headphones', { search: '&heart=off&storm=off' });
        const heard = listen();
        put(2);
        wait(4);
        expect(heard.some((one) => one.voice === 'heart')).toBe(false);
        expect(S().night.heart).toBe(false);
    });

    test('A FALSE ALARM IS HEARD AND WRITTEN AS WHAT IT IS', async () => {
        await beginBy('speakers', { search: '&storm=off' });
        const heard = listen();
        until(() => heard.some((one) => ['owl', 'animal'].includes(one.voice)), CONFIG.alarms.first[1] + 2, 'something called');
        expect(dom.el('caption').textContent).toMatch(/^(An owl calls|A small animal runs off), /);
    });

    test('?ending=won&hold STAYS WITH THE DAY UP, and no card comes over it', async () => {
        await boot({ search: '?seed=47&ending=won&hold', storage: taught });
        beginWith('none');
        until(() => S().phase === 'ending', 60, 'morning came');
        wait(CONFIG.ending.won.card + 4);
        expect(S().phase).toBe('ending');
        // HELD WITH ITS FIRES AT THEIR HEIGHT (2026-12-21): the first of
        // them still burning and the second alight.
        const B = CONFIG.ending.won.burn;
        expect(S().endedFor).toBeCloseTo(B.from + B.gap + B.flame * 0.55, 9);
        expect(S().pyre.lit).toBeGreaterThanOrEqual(1);
        expect(S().pyre.flames).toBeGreaterThan(0);
        expect(S().pyre.over).toBe(false);
        key('keydown', 'Space');
        wait(1);
        key('keyup', 'Space');
        expect(shown('end-card')).toBe(false);
    });

    test('?ending=lost&hold STAYS ON WHAT IS THERE IN THE DARK', async () => {
        await boot({ search: '?seed=47&ending=lost&hold', storage: taught });
        beginWith('none');
        until(() => S().phase === 'ending', 160, 'one of them came in');
        wait(CONFIG.ending.face.card + 2);
        expect(S().phase).toBe('ending');
        expect(S().lightsOut).toBe(true);
        // THE LAST OF ITS THREE FRAMES, the one with its face in the
        // visitor's own, lit and held there. (It had hold of them first,
        // so the end began a moment before that frame: `skip`.)
        const last = CONFIG.ending.face.frames[2];
        expect(S().face.skip).toBeGreaterThan(0);
        expect(S().endedFor + S().face.skip).toBeGreaterThan(last.at);
        expect(S().endedFor + S().face.skip).toBeLessThan(last.till);
        expect(S().face).toMatchObject({ over: true, staged: 2 });
        expect(S().torchShare).toBeGreaterThan(0);
        expect(S().view.zoom).toBe(last.zoom);
        expect(dom.el('veil').classList.contains('is-down')).toBe(false);
        expect(shown('end-card')).toBe(false);
    });
});

describe('THE DRESSING, ON THE PAGE (TASKS N8)', () => {
    const SPARKS = CONFIG.fire.embers.sparks;

    test('A LOG THAT LANDS THROWS UP SPARKS WHEN IT COMES DOWN, not when the ring fills, and they are gone again', async () => {
        await boot({ search: '?seed=47&lesson=off' });
        beginWith('none');
        tick(4);
        expect(S().sparks).toBe(0);
        expect(S().embers).toBeGreaterThan(0);
        const logs = S().night.logs;
        aimAtFire();
        key('keydown', 'Space');
        until(() => S().night.logs < logs, CONFIG.fuel.feed.seconds + 1, 'a log went on');
        key('keyup', 'Space');
        // It is in the air: the hand's toss.
        expect(main.__test__.handView().state.tossed).not.toBe(null);
        expect(S().sparks).toBe(0);
        until(() => S().sparks > 0, CONFIG.hand.toss + 0.3, 'it came down');
        expect(S().sparks).toBe(SPARKS.log);
        expect(main.__test__.handView().state.tossed).toBe(null);
        wait(SPARKS.life[1] + 0.2);
        expect(S().sparks).toBe(0);
    });

    test('with no hand to throw it, the sparks are there as soon as the log is', async () => {
        await boot({ search: '?seed=47&lesson=off&hand=off' });
        beginWith('none');
        tick(4);
        const logs = S().night.logs;
        aimAtFire();
        key('keydown', 'Space');
        until(() => S().night.logs < logs, CONFIG.fuel.feed.seconds + 1, 'a log went on');
        key('keyup', 'Space');
        expect(S().sparks).toBe(SPARKS.log);
    });

    test('a burning stick pulled out throws up a few, and a few more where it comes down', async () => {
        await boot({ search: '?seed=47&lesson=off' });
        beginWith('none');
        tick(4);
        aim(1, -0.3);
        key('keydown', 'KeyE');
        until(() => S().night.brands.length > 0, 1, 'a stick is out');
        key('keyup', 'KeyE');
        expect(S().sparks).toBe(SPARKS.stick);
        const spot = () => main.__test__.emberView().sparks.list.map((spark) => [spark.from.x, spark.from.z]);
        expect(new Set(spot().map(String)).size).toBe(1);
        expect(spot()[0]).toEqual([CONFIG.fire.at.x, CONFIG.fire.at.z]);
        until(() => S().night.brands[0].landed, 3, 'it came down');
        const [stick] = S().night.brands;
        const down = spot().filter(([x, z]) => Math.hypot(x - stick.x, z - stick.z) < 0.3);
        expect(down).toHaveLength(SPARKS.stick);
    });

    test('A NEW NIGHT HAS NONE OF THE LAST ONE\'S SPARKS', async () => {
        await boot({ search: '?seed=47&lesson=off&hand=off' });
        beginWith('none');
        tick(4);
        aimAtFire();
        key('keydown', 'Space');
        until(() => S().sparks > 0, CONFIG.fuel.feed.seconds + 1, 'sparks');
        key('keyup', 'Space');
        key('keydown', 'Escape');
        expect(S().card).toBe('pause');
        dom.el('restart-btn').click();
        expect(main.__test__.emberView().sparks.list).toEqual([]);
    });

    test('A VISITOR WHO ASKS FOR LESS MOTION has no embers and no sparks', async () => {
        await boot({ search: '?seed=47&lesson=off&hand=off', still: true });
        beginWith('none');
        tick(4);
        expect(S().embers).toBe(0);
        aimAtFire();
        key('keydown', 'Space');
        until(() => S().night.logs < CONFIG.camp.woodpile.logs, CONFIG.fuel.feed.seconds + 1, 'a log went on');
        key('keyup', 'Space');
        tick(2);
        expect(S().embers).toBe(0);
    });

    test('THEIR EYES ARE DRAWN AS THE NIGHT HAS THEM, and not at all with ?shine=off', async () => {
        for (const [search, some] of [['?seed=47&lesson=off', true], ['?seed=47&lesson=off&shine=off', false]]) {
            await boot({ search });
            beginWith('none');
            let most = 0;
            for (let i = 0; i < 60 / FRAME && S().night.phase !== 'lost'; i++) {
                if (figure() && figure().state === 'coming') aim(Math.atan2(figure().x, -figure().z) + CONFIG.torch.angle + 3 * DEG, 0.02);
                step();
                most = Math.max(most, ...S().eyes);
            }
            expect(`${search} ${most > 0.2}`).toBe(`${search} ${some}`);
            main.__test__.dispose();
            dom.uninstall();
            dom = null;
        }
    });

    test('a frame held for a look has the same eyes by the same rule, and there are none behind the welcome', async () => {
        await boot({ search: '?proof=7' });
        tick(3);
        expect(S().eyes).toHaveLength(4);
        expect(S().eyes.filter((level) => level > 0.2).length).toBeGreaterThanOrEqual(2);
        main.__test__.dispose();
        dom.uninstall();
        await boot();
        tick(3);
        expect(S().figures).toBe(0);
        expect(S().eyes).toEqual([]);
    });
});

describe('FOUND CLOSE, THE BREATH, THE TALLEST AND THE LONGER GLIMPSE, ON THE PAGE (2026-12-19)', () => {
    const met = { taught: true, metSmall: true, metGiant: true, metKnock: true, metFlare: true };
    const taught = { [CONFIG.storage.settings]: JSON.stringify(met) };
    const K = CONFIG.watch.kinds;
    let watchersModule;
    let finale;
    beforeAll(async () => {
        watchersModule = await import('../www/nightmare/js/watchers.min.js');
        finale = await import('../www/nightmare/js/finale.js');
    });
    /** A night in the dark with a low fire and nobody in it, and nothing
     *  else in it that makes a sound. */
    const begin = async ({ search = '', fuel = 0.2, how = 'headphones', ...options } = {}) => {
        await boot({ search: `?seed=47&lesson=off&storm=off&alarms=off&calls=off&fuel=${fuel}${search}`, storage: taught, ...options });
        beginWith(how);
        until(() => S().night.phase === 'dark', CONFIG.arc.dusk + CONFIG.dusk.fall + 3, 'the light went');
        main.__test__.night().figures = [];
        main.__test__.night().knocks = [];
    };
    /** What is played from now on. */
    const listen = () => {
        const audio = main.__test__.audio();
        const real = audio.play;
        const heard = [];
        audio.play = (cues) => {
            for (const cue of cues) if (cue) heard.push(cue);
            return real(cues);
        };
        return heard;
    };
    /** One of them stood at a spot, and kept there. */
    const stand = (x, z, id = 0, extra = {}) => Object.assign(watchersModule.createWatcher(id, 0, 900 + id), {
        state: 'coming', x, z, timer: 999, nerve: 0, breathAt: 1e9, ...extra
    });
    const bearing = (one) => Math.atan2(one.x, -one.z);

    test('THE FLASHLIGHT FINDING ONE INSIDE NINE METERS IS HEARD AS A RATTLE, from where it stands, and finding one far off is a tick', async () => {
        await begin();
        const near = stand(7, 2);
        const far = stand(-20, 3, 1);
        main.__test__.night().figures = [near, far];
        // The view on neither of them.
        aim(0, 0.5);
        tick(3);
        expect(near.held).toBe(false);
        const heard = listen();
        // The beam lands on the near one.
        aim(bearing(near), 0.1);
        until(() => near.held, 1, 'the light caught the near one');
        tick(2);
        const voices = () => heard.map((cue) => cue.voice).filter((voice) => voice === 'rattle' || voice === 'tick');
        expect(voices()).toEqual(['rattle']);
        const rattle = heard.find((cue) => cue.voice === 'rattle');
        expect(rattle.at[0]).toBeCloseTo(near.x, 9);
        expect(rattle.at[2]).toBeCloseTo(near.z, 9);
        // And then on the far one: the small tick it always was.
        aim(bearing(far), 0.05);
        until(() => far.held, 1, 'the light caught the far one');
        tick(2);
        expect(voices()).toEqual(['rattle', 'tick']);
        // NO WORDS FOR IT: what it says is on the screen, in the beam.
        expect(S().caption).toBe('');
    });

    test('A BEAM SHAKING ON AND OFF ONE DOES NOT CHATTER: it is not heard again inside its gap, and is heard after it', async () => {
        await begin();
        const near = stand(6, 2);
        main.__test__.night().figures = [near];
        aim(bearing(near) + Math.PI, 0.5);
        tick(3);
        const heard = listen();
        const rattles = () => heard.filter((cue) => cue.voice === 'rattle').length;
        const flick = () => {
            aim(bearing(near), 0.1);
            until(() => near.held, 1, 'the light caught it');
            aim(bearing(near) + Math.PI, 0.5);
            until(() => !near.held, 1, 'the light left it');
        };
        flick();
        expect(rattles()).toBe(1);
        flick();
        flick();
        expect(rattles()).toBe(1);
        wait(CONFIG.sound.voices.rattle.gap + 0.2);
        flick();
        expect(rattles()).toBe(2);
    });

    test('ONE THE FIRE HAS CAUGHT IS NOT "FOUND": it ticks, however near, and the flashlight crossing it afterward says nothing', async () => {
        // A full fire: its light holds one most of the way to nine meters.
        await begin({ fuel: 1 });
        const near = stand(5, -3);
        const heard = listen();
        aim(bearing(near) + Math.PI, 0.5);
        main.__test__.night().figures = [near];
        until(() => near.held, 1, 'the fire caught it');
        tick(2);
        aim(bearing(near), 0.1);
        tick(6);
        const voices = heard.map((cue) => cue.voice).filter((voice) => voice === 'rattle' || voice === 'tick');
        expect(voices).toEqual(['tick']);
    });

    test('THE NEAREST ONE BREATHES, FROM FIVE METERS, and it is said to be: heard from its side, captioned, and nobody farther breathes with it', async () => {
        await begin();
        const near = stand(4.2, 0.5, 0, { breathAt: 0 });
        const other = stand(-4.6, 1, 1, { breathAt: 0 });
        main.__test__.night().figures = [near, other];
        // Looking ahead, at neither.
        aim(0, 0.6);
        const heard = listen();
        const captions = new Set();
        for (let i = 0; i < 12 / FRAME; i++) {
            step();
            if (S().caption) captions.add(S().caption);
        }
        const breaths = heard.filter((cue) => cue.voice === 'breath');
        expect(breaths.length).toBeGreaterThanOrEqual(2);
        // Every one of them from the nearer one, to the right.
        for (const cue of breaths) {
            expect(cue.at[0]).toBeCloseTo(near.x, 9);
            expect(cue.bearing).toBeGreaterThan(0);
        }
        expect(captions.has(W.cues.breath.right)).toBe(true);
        expect(captions.has(W.cues.breath.left)).toBe(false);
        // Inside five and outside three: this is the ground it was silent on.
        expect(Math.hypot(near.x, near.z)).toBeGreaterThan(3);
        expect(Math.hypot(near.x, near.z)).toBeLessThan(CONFIG.watch.breath.within);
    });

    test('THE TALLEST ONE IS EXPLAINED ONCE, KNOWN BY ITS STEP, AND DRAWN AT ITS SIZE: heavy steps heard and written, and a third taller on the stage', async () => {
        const unmet = { [CONFIG.storage.settings]: JSON.stringify({ ...met, metGiant: false }) };
        await begin({ storage: unmet });
        const night = main.__test__.night();
        // It comes now, from the trees, as a night would send it.
        const giant = Object.assign(watchersModule.createWatcher(0, 0, 4051, 'giant'), { size: K.giant.size, at: 0 });
        night.figures = [giant];
        const heard = listen();
        const notices = [];
        const said = [];
        const captions = new Set();
        aim(0, 0.6);
        for (let i = 0; i < 14 / FRAME && S().phase === 'playing'; i++) {
            // Keep the light off it, so it walks.
            if (giant.state === 'coming') aim(bearing(giant) + Math.PI, 0.6);
            step();
            if (S().notice && notices[notices.length - 1] !== S().notice) notices.push(S().notice);
            if (S().status && said[said.length - 1] !== S().status) said.push(S().status);
            if (S().caption) captions.add(S().caption);
        }
        expect(giant.state).toBe('coming');
        // Told of once, to the eye and to a screen reader, and kept.
        expect(notices.filter((words) => words === W.tips.giant)).toHaveLength(1);
        expect(said.filter((words) => words === W.tips.giant)).toHaveLength(1);
        expect(kept('settings')).toMatchObject({ metGiant: true });
        expect(W.tips.giant.length).toBeLessThanOrEqual(84);
        expect(W.tips.giant).not.toMatch(/[;\u2014]/);
        // Its steps are the tread, and no tall one's step is heard for it.
        const steps = heard.map((cue) => cue.voice).filter((voice) => ['step', 'stepNear', 'tread', 'patter'].includes(voice));
        expect(steps.length).toBeGreaterThanOrEqual(4);
        expect(new Set(steps)).toEqual(new Set(['tread']));
        // And they are written as heavy ones.
        expect([...captions].some((words) => Object.values(W.cues.tread).includes(words))).toBe(true);
        expect([...captions].some((words) => Object.values(W.cues.step).includes(words))).toBe(false);
        // Drawn a third taller than a tall one.
        expect(S().night.figures[0]).toMatchObject({ kind: 'giant' });
        expect(giant.size).toBe(K.giant.size);

        // "Show the lesson on my next night" asks for this again too.
        key('keydown', 'Escape');
        key('keyup', 'Escape');
        dom.el('pause-settings-btn').click();
        choose('teach-again', true);
        expect(kept('settings')).toMatchObject({ taught: false, metGiant: false });
    });

    test('A VISITOR WHO HAS MET IT IS NOT TOLD AGAIN', async () => {
        await begin();
        const giant = Object.assign(watchersModule.createWatcher(0, 0, 4051, 'giant'), { size: K.giant.size, at: 0 });
        main.__test__.night().figures = [giant];
        const notices = [];
        for (let i = 0; i < 6 / FRAME; i++) {
            if (giant.state === 'coming') aim(bearing(giant) + Math.PI, 0.6);
            step();
            if (S().notice) notices.push(S().notice);
        }
        expect(giant.state).toBe('coming');
        expect(notices).not.toContain(W.tips.giant);
    });

    test('EVERY NIGHT HAS ONE, LATE, and with ?kinds=off it has none', async () => {
        for (const level of ['easy', 'medium', 'hard']) {
            await boot({ search: `?seed=47&lesson=off&level=${level}`, storage: taught });
            beginWith('none');
            tick(2);
            const cast = main.__test__.night().figures;
            const giants = cast.filter((one) => one.kind === 'giant');
            expect(`${level}: ${giants.length}`).toBe(`${level}: 1`);
            expect(giants[0].size).toBe(K.giant.size);
            // After every tall one of the night.
            const talls = cast.filter((one) => one.kind === 'tall');
            for (const tall of talls) expect(tall.at).toBeLessThan(giants[0].at);
            main.__test__.dispose();
            dom.uninstall();
            dom = null;
        }
        await boot({ search: '?seed=47&lesson=off&kinds=off', storage: taught });
        beginWith('none');
        tick(2);
        expect(main.__test__.night().figures.every((one) => one.kind === 'tall' && one.size === K.tall.size)).toBe(true);
    });

    test('ITS FACE IS FOUND WHATEVER ITS SIZE (2026-12-20): each of the three frames is aimed, lit and stood for the one that came', async () => {
        const A = CONFIG.ending.face;
        for (const kind of ['small', 'tall', 'giant']) {
            await begin({ how: 'none' });
            const night = main.__test__.night();
            const one = stand(0, CONFIG.figure.reach - 0.2, 0, { kind, size: K[kind].size });
            night.figures = [one];
            night.phase = 'lost';
            night.caught = { id: one.id, at: [0, 1.4, 1] };
            // Looking away from the fire and the woodpile.
            const view = { yaw: -110 * DEG, pitch: 0 };
            aim(view.yaw, view.pitch);
            const placed = [];
            const watchers = main.__test__.watchers();
            const place = watchers.place;
            watchers.place = (list) => { placed.push(list.map((each) => ({ ...each }))); return place(list); };
            until(() => S().phase === 'ending', 1, 'the night ended');
            // Each frame as it is lit: the view, the lens, the light, and
            // where the one that came was last stood.
            const lit = [];
            for (let i = 0; i < Math.ceil(A.black * 30) + 2; i++) {
                step();
                if (S().torchShare > 0 && lit.length === S().face.staged) lit.push({ view: S().view, share: S().torchShare, stood: placed[placed.length - 1][0] });
            }
            expect(`${kind}: ${lit.length}`).toBe(`${kind}: 3`);
            lit.forEach((seen, i) => {
                const want = finale.faceFrame(view, CONFIG, K[kind].size, A.frames[i]);
                expect(`${kind} ${i}: ${seen.view.yaw.toFixed(6)} ${seen.view.pitch.toFixed(6)}`).toBe(`${kind} ${i}: ${want.yaw.toFixed(6)} ${want.pitch.toFixed(6)}`);
                expect(seen.view.zoom).toBe(want.zoom);
                expect(seen.share).toBeCloseTo(want.dim, 9);
                // Stood where the frame puts it, in its pose, lowered to
                // somebody sitting, and facing the seat.
                expect(seen.stood).toMatchObject({ pose: want.figure.pose, away: false, size: K[kind].size });
                expect(seen.stood.x).toBeCloseTo(want.figure.x, 9);
                expect(seen.stood.y).toBeCloseTo(want.figure.y, 9);
                expect(seen.stood.z).toBeCloseTo(want.figure.z, 9);
            });
            // The tallest is brought the farthest down, and lit the most.
            if (kind === 'giant') {
                expect(lit[2].stood.y).toBeLessThan(-2);
                expect(lit[2].share).toBeGreaterThan(A.frames[2].dim * 1.3);
            }
            main.__test__.dispose();
            dom.uninstall();
            dom = null;
        }
    });
});

describe('THE FRIGHT, ON THE PAGE (2026-12-20): each piece of it at its own local address, as it is seen, heard and said', () => {
    const SC = CONFIG.scare;
    const A = CONFIG.ending.face;
    const told = { taught: true, metSmall: true, metGiant: true, metKnock: true, metFlare: true };
    const storage = (extra = {}) => ({ [CONFIG.storage.settings]: JSON.stringify({ ...told, ...extra }) });
    /** What is played from now on, by name. */
    const listen = () => {
        const audio = main.__test__.audio();
        const real = audio.play;
        const heard = [];
        audio.play = (cues) => {
            for (const cue of cues) if (cue) heard.push(cue.voice);
            return real(cues);
        };
        return heard;
    };
    /** Run until `done()`, at most `seconds`, keeping every line said to a
     *  screen reader and every notice written, each once as it changes. */
    const follow = (done, seconds, what) => {
        const said = [];
        const noticed = [];
        const captions = [];
        const note = () => {
            if (S().status && said[said.length - 1] !== S().status) said.push(S().status);
            if (S().notice && noticed[noticed.length - 1] !== S().notice) noticed.push(S().notice);
            if (S().caption && captions[captions.length - 1] !== S().caption) captions.push(S().caption);
        };
        let over = done();
        for (let i = 0; i < Math.ceil(seconds / FRAME) && !over; i++) {
            step();
            note();
            over = done();
        }
        expect(`${what}: ${over}`).toBe(`${what}: true`);
        return { said, noticed, captions };
    };
    const rangeOf = (one) => Math.hypot(one.x, one.z);
    const toDark = () => until(() => S().night.phase === 'dark', CONFIG.arc.dusk + CONFIG.dusk.fall + 3, 'the light went');

    test('THE FLASHLIGHT FAILS THE FIRST TIME IT FINDS ONE (?scare=falter): it flickers, it is heard, the one it was on RUNS in each dark, and found close is a loud sound', async () => {
        // (A low fire, so nothing but the flashlight stands in its way.)
        await boot({ search: '?seed=47&scare=falter&fuel=0.1', storage: storage() });
        beginWith('headphones');
        toDark();
        until(() => S().night.figures.length === 1 && figure().steps >= 1, 20, 'the first of them is walking');
        const heard = listen();
        aimAtFigure();
        const from = rangeOf(figure());
        expect(from).toBeGreaterThan(SC.falter.far);
        until(() => S().night.piece === 'falter', 1, 'the flashlight began to fail');
        // It had been on it for a moment first: long enough to be seen.
        expect(S().status).toBe(W.status.falter);
        // SAID ONCE, WRITTEN, AND KEPT: what a failing flashlight means.
        expect(S().notice).toBe(W.tips.falter);
        expect(W.tips.falter).toBe('Your flashlight is failing. They move whenever it goes dark.');
        expect(kept('settings')).toMatchObject({ metFalter: true });
        let lit = S().night.torch;
        // (The first dark may have begun on the very frame it was noticed.)
        let darks = lit ? 0 : 1;
        let ran = 0;
        const seen = follow(() => {
            const now = figure();
            if (lit && !S().night.torch) darks += 1;
            if (!S().night.torch) ran = Math.max(ran, now.steps);
            lit = S().night.torch;
            aimAtFigure();
            return S().night.piece === null;
        }, 5, 'the flashlight steadied');
        expect(darks).toBe(SC.falter.gaps);
        expect(S().night.torch).toBe(true);
        // A good deal nearer, and it ran: its pose is one running or reaching.
        expect(rangeOf(figure())).toBeLessThan(from - 5);
        expect(rangeOf(figure())).toBeGreaterThanOrEqual(SC.rush.stop - 0.01);
        // WHAT WAS HEARD: the switch chattering as it went, each of its
        // running steps, and THE ONE LOUD SOUND of finding it that close.
        expect(heard.filter((voice) => voice === 'fizz').length).toBeGreaterThanOrEqual(SC.falter.gaps);
        expect(heard.filter((voice) => voice === 'run').length).toBeGreaterThanOrEqual(6);
        expect(rangeOf(figure())).toBeLessThan(SC.find.within);
        expect(heard.filter((voice) => voice === 'sting')).toHaveLength(1);
        expect(seen.said).toContain(W.status.found);
        expect(W.status.found).toBe('It is right in front of you.');
        // IT DOES NOT FAIL AGAIN on finding it again: that was the first time.
        aimAwayFromFigure();
        wait(1);
        aimAtFigure();
        wait(1.5);
        expect(S().night.piece).toBe(null);
        expect(S().night.torch).toBe(true);
    });

    test('A VISITOR WHO ASKS FOR LESS MOTION GETS ONE DARK AND NO FLICKER, and is not told twice', async () => {
        await boot({ search: '?seed=47&scare=falter&fuel=0.1', storage: storage({ metFalter: true }), still: true });
        beginWith('none');
        toDark();
        until(() => S().night.figures.length === 1 && figure().steps >= 1, 20, 'the first of them is walking');
        aimAtFigure();
        until(() => S().night.piece === 'falter', 1, 'the flashlight began to fail');
        let lit = S().night.torch;
        // (The first dark may have begun on the very frame it was noticed.)
        let darks = lit ? 0 : 1;
        const seen = follow(() => {
            if (lit && !S().night.torch) darks += 1;
            lit = S().night.torch;
            return S().night.piece === null;
        }, 5, 'the flashlight steadied');
        expect(darks).toBe(SC.falter.still.gaps);
        expect(SC.falter.still.gaps).toBe(1);
        // Already told on another night: not again.
        expect(seen.noticed).not.toContain(W.tips.falter);
    });

    test('TOO FAR OFF TO BURN IS SAID ONCE: the flashlight kept on one past its reach, and what to do about it', async () => {
        await boot({ search: '?seed=47&lesson=off&falter=off&pieces=off&rush=off', storage: storage() });
        beginWith('none');
        toDark();
        until(() => S().night.figures.length === 1 && figure().steps >= 1, 20, 'the first of them is walking');
        expect(rangeOf(figure())).toBeGreaterThan(REACH);
        aimAtFigure();
        const seen = follow(() => S().notice === W.tips.far, CONFIG.lesson.farAfter + 1, 'it was said');
        expect(seen.noticed).toEqual([W.tips.far]);
        expect(W.tips.far).toBe('That one is too far off to burn. Your light holds it. Let it come closer.');
        // Held, not worn down, and no ring on it. NOR DOES A HOLD DO
        // ANYTHING FROM THERE: the beam does not draw in on what it
        // cannot burn.
        expect(figure()).toMatchObject({ held: true, will: 1, state: 'coming' });
        expect(shown('stare-ring')).toBe(false);
        key('keydown', 'Space');
        wait(1.5);
        key('keyup', 'Space');
        expect(figure()).toMatchObject({ held: true, will: 1, state: 'coming' });
        expect(S().night).toMatchObject({ hold: null, focus: 0 });
        expect(shown('stare-ring')).toBe(false);
        expect(kept('settings')).toMatchObject({ metFar: true });
        // A glance is not it: the light has to have been left there.
        expect(CONFIG.lesson.farAfter).toBeGreaterThanOrEqual(1);
    });

    test('THREE QUICK KNOCKS, AND EVERY LIGHT GOES OUT (?scare=blackout): said before it happens, dark for a second and a half, and one of them a few steps off when the light is back', async () => {
        await boot({ search: '?seed=47&scare=blackout', storage: storage() });
        beginWith('headphones');
        toDark();
        const heard = listen();
        const fuel = S().night.fuel;
        const first = follow(() => S().night.piece === 'blackout', SC.deck.only + 6, 'the three knocks came');
        // THE WARNING: heard, captioned with its side, said, and explained
        // the first time.
        expect(heard).toContain('raps');
        expect(first.said).toContain(W.status.raps);
        expect(first.captions.some((words) => /^Three quick knocks, /.test(words))).toBe(true);
        expect(first.noticed).toContain(W.tips.blackout);
        expect(kept('settings')).toMatchObject({ metBlackout: true });
        expect(S().night.torch).toBe(true);
        const before = S().night.figures.map((one) => ({ ...one }));
        expect(before.length).toBeGreaterThan(0);
        // THE DARK. The flashlight and the fire together, and nothing lit.
        const dark = follow(() => S().night.torch === false, SC.blackout.warn + 1, 'the lights went out');
        expect(dark.said[dark.said.length - 1]).toBe(W.status.blackout);
        let deepest = 0;
        let frames = 0;
        const back = follow(() => {
            if (!S().night.torch) {
                frames += 1;
                deepest = Math.max(deepest, S().night.snuff);
            }
            return S().night.torch === true && S().night.piece === null;
        }, SC.blackout.dark + SC.blackout.rise + 2, 'the lights came back');
        expect(deepest).toBeGreaterThan(0.95);
        expect(Math.abs(frames * FRAME - SC.blackout.dark)).toBeLessThan(0.3);
        expect(back.said).toContain(W.status.relit);
        // The fire is as it was, less what it burned: it was put out, not
        // spent.
        expect(S().night.fuel).toBeGreaterThan(fuel - 0.1);
        expect(S().night.snuff).toBeLessThan(0.05);
        // ONE OF THEM RAN IN THAT DARK, and is a few steps off.
        const nearest = Math.min(...S().night.figures.map(rangeOf));
        expect(nearest).toBeLessThanOrEqual(SC.blackout.stop[1] + 0.01);
        expect(nearest).toBeGreaterThanOrEqual(SC.blackout.stop[0] - CONFIG.watch.step);
        expect(heard.filter((voice) => voice === 'run').length).toBeGreaterThanOrEqual(3);
        // The switch, going and coming.
        expect(heard.filter((voice) => voice === 'click').length).toBeGreaterThanOrEqual(2);
    });

    test('THE WOODS GO QUIET, AND THEN A KNOCK RIGHT BEHIND THE SEAT (?scare=silence): the wind and the insects stop, and what ends it is loud', async () => {
        await boot({ search: '?seed=47&scare=silence', storage: storage() });
        beginWith('speakers');
        toDark();
        wait(1);
        const insects = S().sound.bed.insects;
        expect(insects).toBeGreaterThan(0);
        // (And the score, 2026-12-23: the low one is there from the first.)
        const drone = S().sound.score.drone;
        expect(drone).toBeGreaterThan(0);
        let lowest = Infinity;
        const heard = listen();
        const first = follow(() => S().night.piece === 'silence', SC.deck.only + 6, 'the woods went quiet');
        expect(first.said).toContain(W.status.hush);
        // ALL OF IT STOPS: the insects, and whatever wind there was.
        let stillest = 0;
        let quietest = Infinity;
        // NOBODY TAKES A STEP IN IT. They are waiting too.
        tick(2);
        const stood = Object.fromEntries(S().night.figures.map((one) => [one.id, one.steps]));
        const end = follow(() => {
            stillest = Math.max(stillest, S().night.stillness);
            quietest = Math.min(quietest, S().sound.bed.insects);
            lowest = Math.min(lowest, S().sound.score.drone + S().sound.score.whine);
            const knocked = heard.includes('slam');
            if (!knocked) for (const one of S().night.figures) if (one.id in stood) expect(`${one.id}: ${one.steps}`).toBe(`${one.id}: ${stood[one.id]}`);
            return knocked;
        }, SC.silence.fall + SC.silence.quiet[1] + 2, 'the knock came');
        expect(stillest).toBeGreaterThan(0.98);
        expect(quietest).toBeLessThan(insects * 0.05);
        // THE SCORE GOES WITH THEM: a silence with music under it is not one.
        expect(lowest).toBeLessThan(drone * 0.05);
        // One knock, loud, captioned as beside the seat.
        expect(heard.filter((voice) => voice === 'slam')).toHaveLength(1);
        expect(CONFIG.sound.voices.slam.loud).toBe(true);
        expect(end.captions.some((words) => /^A knock, right /.test(words))).toBe(true);
        // And the woods come back.
        until(() => S().night.piece === null && S().night.stillness < 0.05, 6, 'the woods came back');
        wait(CONFIG.sound.bed.swell * 2);
        expect(S().sound.bed.insects).toBeGreaterThan(0);
        expect(S().sound.score.drone).toBeGreaterThan(drone * 0.8);
    });

    test('SOMETHING SHAKES THE TENT (?scare=lure): heard and captioned from where the tent is, seen to shake, and still for a visitor who asks for less motion', async () => {
        for (const still of [false, true]) {
            await boot({ search: '?seed=47&scare=lure', storage: storage(), still });
            beginWith('headphones');
            toDark();
            const heard = listen();
            // How far the tent is thrown, every frame (the page's own record).
            const moved = [];
            // Looking away from the tent, so nothing is lured in by a look.
            const across = main.__test__.woods().tent;
            const tentAt = Math.atan2(across.x, -across.z);
            aim(tentAt + Math.PI, 0.6);
            const seen = follow(() => {
                moved.push(Math.abs(S().shake));
                return heard.filter((voice) => voice === 'rustle').length >= SC.lure.shakes;
            }, SC.deck.only + SC.lure.shakes * SC.lure.every[1] + 8, 'it was shaken three times');
            expect(seen.captions.some((words) => /^Something shakes the tent, /.test(words))).toBe(true);
            for (let i = 0; i < Math.ceil((SC.lure.shake + 0.2) / FRAME); i++) {
                step();
                moved.push(Math.abs(S().shake));
            }
            const most = Math.max(...moved);
            if (still) expect(most).toBe(0);
            else {
                // A shudder, a few centimeters, that dies away to nothing.
                expect(most).toBeGreaterThan(SC.lure.throw * 0.3);
                expect(most).toBeLessThanOrEqual(SC.lure.throw + 1e-9);
                expect(moved[moved.length - 1]).toBe(0);
                // Three of them: it moved, was still, and moved again.
                const starts = moved.filter((far, i) => far > 0 && !(moved[i - 1] > 0)).length;
                expect(starts).toBeGreaterThanOrEqual(SC.lure.shakes);
            }
            main.__test__.dispose();
            dom.uninstall();
            dom = null;
        }
    });

    test('ONE OF THEM RUNS (the tip, once): left in the dark too long it comes at a run, which is heard, said and explained', async () => {
        await boot({ search: '?seed=47&lesson=off&falter=off&pieces=off', storage: storage() });
        beginWith('headphones');
        toDark();
        // The first of them is the kind that does.
        main.__test__.night().figures[0].runner = true;
        const heard = listen();
        aim(0, 0.6);
        const seen = follow(() => S().status === W.status.rush, 60, 'it ran');
        expect(seen.noticed.filter((words) => words === W.tips.run)).toHaveLength(1);
        expect(kept('settings')).toMatchObject({ metRun: true });
        wait(1.5);
        expect(heard.filter((voice) => voice === 'run').length).toBeGreaterThanOrEqual(3);
        expect(S().caption).toMatch(/^Running, /);
        for (const words of [W.tips.run, W.tips.falter, W.tips.blackout, W.tips.fight, W.tips.far, W.tips.freed]) {
            expect(words.length).toBeLessThanOrEqual(84);
            expect(words).not.toMatch(/[;\u2014\u2013]/);
        }
    });

    test('THEY FIGHT THE LIGHT (2026-12-20, evening): held on, the flashlight gives out a moment at a time and it comes on in each dark, which is explained once, and then IT GOES UP: heard, sparks, and fire on it where it stood', async () => {
        await boot({ search: '?seed=47&lesson=off&falter=off&rush=off&pieces=off', storage: storage() });
        beginWith('headphones');
        toDark();
        const first = () => S().night.figures.find((one) => one.id === 0);
        until(() => first() && rangeOf(first()) < REACH - 0.5, 30, 'the first of them has come inside the reach');
        const heard = listen();
        aimAtFigure();
        tick(2);
        const from = rangeOf(first());
        const sparks = S().sparks;
        expect(S().burning).toBe(0);
        key('keydown', 'Space');
        let lit = S().night.torch;
        let darks = 0;
        let was = { ...first() };
        let seenStep = 0;
        let ringGone = 0;
        let last = null;
        const seen = follow(() => {
            const now = first();
            if (!now) return true;
            // (The view is kept on it, as a visitor keeps it.)
            aim(Math.atan2(now.x, -now.z), 0.02);
            if (lit && !S().night.torch) darks += 1;
            // IT IS NEVER SEEN TO MOVE: a frame it stepped in began or
            // ended with the flashlight out.
            if (now.steps !== was.steps && lit && S().night.torch) seenStep += 1;
            // THE RING STAYS ON IT THROUGH THE DARK, while the hold is
            // kept: a visitor doing what the page says is not told to stop.
            if (!shown('stare-ring')) ringGone += 1;
            lit = S().night.torch;
            was = { ...now };
            last = { ...now };
            return false;
        }, 10, 'it went up');
        key('keyup', 'Space');
        expect(darks).toBeGreaterThanOrEqual(1);
        expect(seenStep).toBe(0);
        expect(ringGone).toBe(0);
        // It came on in those darks: it was nearer when it went up than
        // when the hold began, and never as near as the seat.
        expect(rangeOf(last)).toBeLessThan(from - CONFIG.watch.step + 0.01);
        expect(rangeOf(last)).toBeGreaterThanOrEqual(SC.strain.stop - 0.01);
        expect(S().night.grab).toBe(null);
        // SAID ONCE, WRITTEN, AND KEPT: what the flicker means.
        expect(seen.noticed.filter((words) => words === W.tips.fight)).toHaveLength(1);
        expect(W.tips.fight).toBe('It fights your light. Each time the light flickers, it runs at you. Keep holding.');
        expect(kept('settings')).toMatchObject({ metFight: true });
        // IT GOES UP: heard, said, sparks off it, and fire drawn on it
        // where it stood for a moment more, though the night has it gone.
        expect(heard).toContain('scream');
        expect(seen.said).toContain(W.status.burst);
        tick(3);
        expect(S().burning).toBe(1);
        expect(S().flames).toBeGreaterThan(0);
        expect(S().sparks).toBeGreaterThan(sparks);
        // It did not walk anywhere: no step of its going was heard or drawn.
        expect(seen.captions.some((words) => /^It turns back/.test(words))).toBe(false);
        // And then there is nothing of it.
        until(() => S().burning === 0, 4, 'it burned away');
        expect(S().flames).toBe(0);
        // The light is steady again once nothing is burning.
        expect(S().night).toMatchObject({ torch: true, strain: false });
    });

    test('A BURNING STICK THROWN AT ONE SETS IT ALIGHT (2026-12-20, evening): it lands at its feet, it goes up, and that is said', async () => {
        await boot({ search: `?seed=47&lesson=off&fuel=0.9${QUIET}`, storage: storage() });
        beginWith('headphones');
        toDark();
        const first = () => S().night.figures.find((one) => one.id === 0);
        until(() => first() && rangeOf(first()) < CONFIG.brand.far - 1, 30, 'the first of them is within a throw');
        const heard = listen();
        // Looked at, as a visitor looks at one: at its chest, not its feet.
        aim(Math.atan2(first().x, -first().z), 0.12);
        tick(2);
        const at = { ...first() };
        const fuel = S().night.fuel;
        key('keydown', 'KeyE');
        key('keyup', 'KeyE');
        const seen = follow(() => !first(), CONFIG.brand.flight + 1, 'it went up');
        expect(seen.said).toContain(W.status.lit);
        expect(W.status.lit).toBe('Your burning stick has set one of them on fire.');
        expect(heard).toContain('scream');
        // The stick is where it stood, to within what catches.
        const stick = S().night.brands[0];
        expect(stick.landed).toBe(true);
        expect(Math.hypot(stick.x - at.x, stick.z - at.z)).toBeLessThan(CONFIG.brand.catch);
        // It was paid for out of the fire, and it is still a light on the
        // ground for the rest of them.
        expect(fuel - S().night.fuel).toBeGreaterThanOrEqual(CONFIG.brand.cost - 1e-9);
        tick(3);
        expect(S().burning).toBe(1);
        expect(S().night.hold).toBe(null);
    });

    test('ONE OF THEM AT THE SEAT HAS TO BE SHAKEN OFF (?scare=grab): the dark, its face in flashes, what to do written over it with a bar that fills at each press, the lights back, what it cost, AND THE NEXT HOLDS ON HARDER', async () => {
        // (Until 2026-12-20's evening the first to reach the seat was
        // thrown off for the visitor, in three frames, and the next ended
        // the night. Steve, of that game: "It just doesn't feel
        // interactive enough".)
        await boot({ search: '?seed=47&scare=grab', storage: storage() });
        beginWith('headphones');
        toDark();
        expect(S().night.grabs).toBe(0);
        aim(0, 0.6);
        const heard = listen();
        const first = follow(() => S().night.grab !== null, 120, 'one of them reached the seat');
        // IT IS NOT THE END: the night is still the night.
        expect(S().phase).toBe('playing');
        expect(S().night.phase).toBe('dark');
        expect(S().night.grabs).toBe(1);
        expect(S().night.grab).toMatchObject({ shake: 0, need: SC.grab.need, window: SC.grab.window });
        // WHAT TO DO IS SAID, and written over the dark with an empty bar.
        expect(first.said[first.said.length - 1]).toBe(W.status.grabbed.desktop);
        expect(W.status.grabbed.desktop).toBe('It has you. Press Space or the mouse button, again and again, to shake it off.');
        expect(S().face).toMatchObject({ over: false, glimpse: true });
        expect(S()).toMatchObject({ lightsOut: true, torchShare: 0 });
        expect(shown('night-hud')).toBe(false);
        tick();
        // WITH ONE OF THEM IN A VISITOR'S FACE THERE IS NOTHING BUT IT
        // (the score too, 2026-12-23): the night is still being played and
        // there has never been more to dread, and the music is stopped.
        expect(S().phase).toBe('playing');
        expect(S().sound.score).toMatchObject({ whine: 0, drone: 0 });
        expect(shown('shake')).toBe(true);
        expect(dom.el('shake-words').textContent).toBe(W.shake.desktop);
        expect(W.shake.desktop).toBe('Press Space or click, fast, to shake it off.');
        expect(Number(dom.el('shake-fill').getAttribute('width'))).toBe(0);
        // Nothing else is written over it: not a line of the lesson, not
        // the fire's, not the hour.
        expect(shown('look-hint')).toBe(false);
        expect(shown('notice')).toBe(false);
        const clock = S().night.darkTime;
        const grabbed = S().night.grab.id;
        // The view is not the visitor's while it has them.
        key('keydown', 'ArrowRight');
        // PRESSED, AGAIN AND AGAIN: each press is one of the six it takes,
        // the bar says so, and it is shown in flashes with dark between.
        const shares = [];
        const bars = [];
        let presses = 0;
        let frames = 0;
        const after = follow(() => {
            if (!S().face) return true;
            shares.push(S().torchShare);
            bars.push(Number(dom.el('shake-fill').getAttribute('width')));
            // (A press every third of a second: nobody's fastest.)
            frames += 1;
            if (frames % 4 === 1) { key('keydown', 'Space'); presses += 1; } else if (frames % 4 === 3) key('keyup', 'Space');
            return false;
        }, SC.grab.lead + SC.grab.window, 'it was shaken off');
        key('keyup', 'Space');
        key('keyup', 'ArrowRight');
        const runs = shares.reduce((count, share, i) => count + (share > 0 && !(shares[i - 1] > 0) ? 1 : 0), 0);
        expect(runs).toBeGreaterThanOrEqual(2);
        expect(shares.some((share) => share === 0)).toBe(true);
        // The bar only ever filled, and it was most of the way when it went.
        for (let i = 1; i < bars.length; i++) expect(bars[i]).toBeGreaterThanOrEqual(bars[i - 1]);
        expect(bars[bars.length - 1]).toBeGreaterThan(60);
        // It took presses, and not many more than it says: the hold
        // between them counts for a little.
        expect(presses).toBeGreaterThanOrEqual(3);
        expect(presses).toBeLessThanOrEqual(SC.grab.need + 1);
        expect(heard.filter((voice) => voice === 'shriek')).toHaveLength(1);
        // NOTHING ELSE IN THE NIGHT MOVED WHILE IT HAD THEM.
        expect(S().night.darkTime).toBeLessThan(clock + 0.2);
        // THE LIGHTS ARE BACK, the picture and the view with them, and the
        // words are gone.
        expect(S()).toMatchObject({ lightsOut: false, torchShare: 1, face: null });
        expect(dom.el('veil').classList.contains('is-down')).toBe(false);
        expect(shown('night-hud')).toBe(true);
        expect(shown('shake')).toBe(false);
        expect(S().view).toMatchObject({ zoom: 1 });
        // WHAT IT COST, said and written: the one that had hold is gone,
        // the rest are sent back, and the flashlight is damaged.
        expect(after.said).toContain(W.status.freed);
        expect(S().notice).toBe(W.tips.freed);
        expect(W.tips.freed).toBe('You shook it off. Your flashlight is damaged, and the next one holds on harder.');
        expect(S().night).toMatchObject({ cracked: true, grab: null, grabs: 1 });
        expect(S().night.figures.some((one) => one.id === grabbed)).toBe(false);
        expect(S().night.figures.every((one) => one.state === 'going' && one.driven)).toBe(true);
        // A moment to breathe: nobody comes for a while.
        const calm = S().night.darkTime;
        until(() => S().night.figures.some((one) => one.state === 'coming'), SC.grab.rest[1] + 6, 'one of them came again');
        expect(S().night.darkTime).toBeGreaterThan(calm + SC.grab.calm - 1);
        // AND THE NEXT HOLDS ON HARDER: more presses, in less time.
        until(() => S().night.grab !== null, 120, 'another of them reached the seat');
        expect(S().night.grabs).toBe(2);
        expect(S().night.grab.need).toBe(SC.grab.need + SC.grab.more);
        expect(S().night.grab.window).toBeCloseTo(SC.grab.window - SC.grab.less, 9);
        // LEFT ALONE, IT IS THE END OF THE NIGHT, in the time it gives.
        until(() => S().phase === 'ending', SC.grab.lead + SC.grab.window + 0.5, 'the night ended');
        expect(S().night.phase).toBe('lost');
        expect(S().face).toMatchObject({ over: true });
        expect(shown('shake')).toBe(false);
    });

    test('ON A TOUCH SCREEN A TAP ANYWHERE ON THE PICTURE IS THE PRESS, and the words say so; and a button only held frees the first of them, for a visitor who cannot press quickly', async () => {
        await boot({ search: '?seed=47&scare=grab', storage: storage(), touch: true });
        beginWith('none');
        toDark();
        aim(0, 0.6);
        const first = follow(() => S().night.grab !== null, 120, 'one of them reached the seat');
        expect(first.said[first.said.length - 1]).toBe(W.status.grabbed.touch);
        tick();
        expect(dom.el('shake-words').textContent).toBe(W.shake.touch);
        const canvas = dom.el('game-canvas');
        let id = 100;
        let frames = 0;
        follow(() => {
            if (!S().face) return true;
            frames += 1;
            if (frames % 4 === 1) { id += 1; fire(canvas, 'pointerdown', { pointerId: id, pointerType: 'touch', clientX: 40 * frames, clientY: 300 }); }
            else if (frames % 4 === 3) fire(canvas, 'pointerup', { pointerId: id, pointerType: 'touch', clientX: 40 * frames, clientY: 300 });
            return false;
        }, SC.grab.lead + SC.grab.window, 'it was shaken off by tapping');
        fire(canvas, 'pointerup', { pointerId: id, pointerType: 'touch', clientX: 0, clientY: 0 });
        expect(S().night).toMatchObject({ grab: null, grabs: 1, phase: 'dark' });
        expect(S().phase).toBe('playing');
        // Afterwards the lens is back on the whole view, and a finger on
        // the picture turns it again and is no press of anything.
        tick();
        expect(S().view.zoom).toBe(1);
        const yaw = S().view.yaw;
        fire(canvas, 'pointerdown', { pointerId: 900, pointerType: 'touch', clientX: 100, clientY: 100 });
        fire(canvas, 'pointermove', { pointerId: 900, pointerType: 'touch', clientX: 160, clientY: 100 });
        tick();
        fire(canvas, 'pointerup', { pointerId: 900, pointerType: 'touch', clientX: 160, clientY: 100 });
        expect(S().view.yaw).not.toBe(yaw);
        expect(S().night.hold).toBe(null);

        // HELD, AND NOT PRESSED AGAIN: the first is still shaken off, late.
        await boot({ search: '?seed=47&scare=grab', storage: storage() });
        beginWith('none');
        toDark();
        aim(0, 0.6);
        follow(() => S().night.grab !== null, 120, 'one of them reached the seat');
        key('keydown', 'Space');
        let longest = 0;
        follow(() => { if (S().night.grab) longest = S().night.grab.age; return S().face === null; }, SC.grab.lead + SC.grab.window, 'it was shaken off by holding');
        key('keyup', 'Space');
        expect(S().night).toMatchObject({ grab: null, grabs: 1, phase: 'dark' });
        // Late: more than half of the time there was.
        expect(longest).toBeGreaterThan(SC.grab.lead + SC.grab.window / 2);
    });

    test('FOR A VISITOR WHO ASKS FOR LESS MOTION A GRAB IS DARK WITH WHAT TO DO WRITTEN ON IT: no flash of it at all, it is shaken off the same way, and the night goes on as it does for anyone', async () => {
        await boot({ search: '?seed=47&scare=grab', storage: storage(), still: true });
        beginWith('none');
        toDark();
        aim(0, 0.6);
        follow(() => S().night.grab !== null, 120, 'one of them reached the seat');
        expect(S().face).toMatchObject({ over: false, glimpse: false });
        const view = { ...S().view };
        let lit = 0;
        let veiled = 0;
        let frames = 0;
        let worded = 0;
        follow(() => {
            if (!S().face) return true;
            frames += 1;
            if (S().torchShare > 0) lit += 1;
            if (dom.el('veil').classList.contains('is-down')) veiled += 1;
            if (shown('shake') && dom.el('shake-words').textContent === W.shake.desktop) worded += 1;
            if (frames % 4 === 1) key('keydown', 'Space'); else if (frames % 4 === 3) key('keyup', 'Space');
            return false;
        }, SC.grab.lead + SC.grab.window, 'it was shaken off');
        key('keyup', 'Space');
        expect(lit).toBe(0);
        expect(veiled).toBeGreaterThanOrEqual(frames - 1);
        expect(worded).toBeGreaterThanOrEqual(frames - 1);
        // The view was not taken, and the lens was not moved.
        expect(S().view.yaw).toBe(view.yaw);
        expect(S().view.zoom).toBe(1);
        expect(S()).toMatchObject({ lightsOut: false, torchShare: 1 });
        expect(dom.el('veil').classList.contains('is-down')).toBe(false);
        expect(S().night).toMatchObject({ cracked: true, grabs: 1, grab: null });
        expect(S().notice).toBe(W.tips.freed);
    });

    test('EACH NIGHT DEALS ITS OWN (Steve, 2026-12-20: "trigger at different times with each play through"): the pieces and their moments differ from seed to seed, and a seed is its own night again', async () => {
        const dealt = [];
        for (const seed of [47, 48, 47]) {
            await boot({ search: `?seed=${seed}&lesson=off`, storage: storage() });
            beginWith('none');
            toDark();
            tick(2);
            const night = main.__test__.night();
            expect(S().night.seed).toBe(seed);
            dealt.push(night.deck.map((one) => `${one.kind}@${one.at.toFixed(2)}`));
            main.__test__.dispose();
            dom.uninstall();
            dom = null;
        }
        expect(dealt[0].length).toBe(CONFIG.levels.easy.scares.length);
        expect(dealt[2]).toEqual(dealt[0]);
        expect(dealt[1]).not.toEqual(dealt[0]);
        // Not the same moments in another order: the times themselves move.
        const times = (deck) => deck.map((one) => one.split('@')[1]).sort();
        expect(times(dealt[1])).not.toEqual(times(dealt[0]));
    });

    test('AND A VISITOR WITH NO SEED IN THE ADDRESS GETS A NIGHT OF THEIR OWN: two visits are dealt differently', async () => {
        const dealt = [];
        for (let visit = 0; visit < 2; visit++) {
            await boot({ hostname: 'scenexp.com', search: '', storage: storage() });
            beginWith('none');
            until(() => S().night.phase === 'dark', CONFIG.dusk.short + CONFIG.dusk.fall + 3, 'the light went');
            tick(2);
            const night = main.__test__.night();
            dealt.push({ seed: night.seed, deck: night.deck.map((one) => `${one.kind}@${one.at.toFixed(2)}`) });
            main.__test__.dispose();
            dom.uninstall();
            dom = null;
        }
        expect(dealt[0].seed).not.toBe(dealt[1].seed);
        expect(dealt[0].deck).not.toEqual(dealt[1].deck);
    });
});

describe('THE BATS, THE SUN ON THEM, AND THE NIGHT HANDED ON, ON THE PAGE (2026-12-21)', () => {
    const taught = { [CONFIG.storage.settings]: JSON.stringify({ taught: true, metSmall: true, metGiant: true, metKnock: true, metFlare: true }) };
    const SH = CONFIG.share;
    const WS = W.share;
    const E = CONFIG.ending;
    const MOST = Math.max(...Object.values(CONFIG.levels).map((level) => level.arrivals.length));

    /** What is played from now on, by name. */
    const listen = () => {
        const audio = main.__test__.audio();
        const real = audio.play;
        const heard = [];
        audio.play = (cues) => {
            const count = real(cues);
            // Only what was in fact played: to somebody's ears, or to a tape.
            if (count > 0) for (const cue of cues) if (cue) heard.push(cue.voice);
            return count;
        };
        return heard;
    };
    /** Every call made to one of an object's functions from now on. */
    const watch = (object, name) => {
        const real = object[name];
        const calls = [];
        object[name] = (...args) => { calls.push(args); return real(...args); };
        return calls;
    };
    const last = (list) => list[list.length - 1];
    const veilDown = () => dom.el('veil').classList.contains('is-down');
    const hide = (hidden) => {
        dom.documentStub.hidden = hidden;
        dom.documentStub.visibilityState = hidden ? 'hidden' : 'visible';
        fire(dom.documentStub, 'visibilitychange');
    };

    /**
     * A browser, as far as a picture and a video need one. Every canvas
     * made keeps what is painted on it (`painted`), a recorder keeps the
     * stream it was given, a download keeps its name (`saved`), and the
     * share sheet, where there is one (`sheet`), keeps what it was handed
     * (`shared`). `record` is whether it can record a canvas at all.
     */
    function browser({ record = true, sheet = false } = {}) {
        const saved = [];
        const shared = [];
        const canvases = [];
        const sheetIs = { cancel: false };
        class FakeRecorder {
            static isTypeSupported(type) { return type === 'video/mp4'; }
            constructor(stream, options) {
                Object.assign(this, { stream, options, mimeType: options.mimeType, state: 'inactive' });
                FakeRecorder.all.push(this);
            }
            start(slice) { this.state = 'recording'; this.slice = slice; }
            stop() {
                if (this.state !== 'recording') throw new Error('not recording');
                this.state = 'inactive';
                this.ondataavailable({ data: new Blob(['a video'], { type: 'video/mp4' }) });
                this.onstop();
            }
        }
        FakeRecorder.all = [];
        const Canvas = function () {};
        if (record) Canvas.prototype.captureStream = () => ({});
        Object.assign(dom.windowStub, { HTMLCanvasElement: Canvas, Blob, File });
        if (record) dom.windowStub.MediaRecorder = FakeRecorder;
        const realCreate = dom.documentStub.createElement;
        dom.documentStub.createElement = (tag) => {
            const e = realCreate(tag);
            if (tag === 'canvas') {
                e.painted = [];
                const kept = [];
                const g = {
                    globalAlpha: 1, fillStyle: '', font: '10px serif', letterSpacing: '0px',
                    save() { kept.push({ globalAlpha: g.globalAlpha, fillStyle: g.fillStyle }); },
                    restore() { Object.assign(g, kept.pop()); },
                    drawImage(source, x, y, w, h) { e.painted.push(['image', source, w, h]); },
                    fillRect(x, y, w, h) { e.painted.push(['rect', w, h, g.fillStyle]); },
                    fillText(text) { e.painted.push(['text', text, g.globalAlpha]); },
                    measureText: (text) => ({ width: text.length * 4 }),
                    createLinearGradient: () => ({ addColorStop() {} })
                };
                e.getContext = (type) => (type === '2d' ? g : null);
                e.captureStream = (fps) => {
                    e.stream = { fps, paintedFirst: e.painted.length, tracks: [], addTrack(track) { this.tracks.push(track); } };
                    return e.stream;
                };
                e.toBlob = (done, type, quality) => {
                    e.pressed = { type, quality };
                    done(new Blob(['a picture'], { type }));
                };
                canvases.push(e);
            }
            if (tag === 'a') e.click = () => saved.push(e.download);
            if (tag === 'video') {
                Object.assign(e, { played: 0, stopped: 0 });
                e.play = () => { e.played += 1; return Promise.resolve(); };
                e.pause = () => { e.stopped += 1; };
            }
            return e;
        };
        if (sheet) {
            navigator.canShare = (data) => Boolean(data.files && data.files.length);
            navigator.share = async (data) => {
                shared.push(data);
                if (sheetIs.cancel) throw Object.assign(new Error('backed out'), { name: 'AbortError' });
            };
        }
        // The sound, able to be taped.
        dom.audio.Ctx.prototype.createMediaStreamDestination = function tape() {
            return this.node('tape', { stream: { getAudioTracks: () => [{ kind: 'audio' }] } });
        };
        return { FakeRecorder, saved, shared, canvases, sheetIs };
    }

    /** A night that has ended, with its card up. `how` is 'lost' or 'won'. */
    async function ended(how, { sound = 'none', made = {}, ...options } = {}) {
        await boot({ search: `?seed=47&ending=${how}`, storage: taught, ...options });
        const B = browser(made);
        beginWith(sound);
        until(() => S().phase === 'ending', 160, 'the night ended');
        until(() => S().phase === 'over', 20, 'the card came');
        expect(S().card).toBe('end');
        return B;
    }
    const texts = (canvas, from = 0) => canvas.painted.slice(from).filter((one) => one[0] === 'text').map((one) => one[1]);
    const press = async (id) => {
        dom.el(id).click();
        await flushAsync(20);
    };
    const filled = (id) => dom.el(id).classList.contains('nm-primary') && !dom.el(id).classList.contains('nm-quiet');
    const quiet = (id) => dom.el(id).classList.contains('nm-quiet') && !dom.el(id).classList.contains('nm-primary');

    test('THE BATS are out over the welcome, fewer on a phone, and none for a visitor who asks for less motion', async () => {
        await boot();
        tick(2);
        expect(S().bats).toBe(CONFIG.air.bats.count);
        main.__test__.dispose();
        await boot({ touch: true });
        tick(2);
        expect(S().bats).toBe(CONFIG.air.bats.mobile);
        main.__test__.dispose();
        await boot({ still: true });
        tick(2);
        expect(S().bats).toBe(0);
    });

    test('A MORNING BURNS EVERY ONE OF THEM WHERE IT STANDS: one after another, fire on each and the crack of it, never more lamps than there are, all gone before a press is heard, and the bats gone with the night', async () => {
        await boot({ search: '?seed=47&ending=won', storage: taught });
        beginWith('headphones');
        const B = E.won.burn;
        const stage = main.__test__.stage();
        const lamps = watch(stage, 'setBrands');
        const burns = watch(main.__test__.watchers(), 'burn');
        until(() => S().night.phase === 'dark', 30, 'the light went');
        tick(2);
        // A night, and they are out in it.
        expect(S().bats).toBeGreaterThan(0);
        until(() => S().phase === 'ending', 60, 'morning came');
        const heard = listen();
        tick();
        const count = S().pyre.count;
        expect(count).toBeGreaterThan(0);
        expect(count).toBeLessThanOrEqual(MOST);
        // NOT YET: the day has only begun, and nobody is alight.
        expect(S().pyre).toMatchObject({ lit: 0, flames: 0, lamps: 0, over: false });
        expect(S().bats).toBeGreaterThan(0);
        let lit = 0;
        let flames = 0;
        let most = 0;
        const overAt = [];
        until(() => {
            const P = S().pyre;
            // Nobody who has caught is ever not alight again.
            expect(P.lit).toBeGreaterThanOrEqual(lit);
            lit = P.lit;
            flames = Math.max(flames, P.flames);
            most = Math.max(most, P.lamps);
            if (P.over && !overAt.length) overAt.push(S().endedFor);
            // NO CARD COMES OVER IT, and the view is still theirs.
            expect(S().phase).toBe('ending');
            return S().endedFor >= E.won.least - FRAME;
        }, E.won.least + 1, 'the last of them had burned');
        // Every one of them caught, and each was heard to.
        expect(lit).toBe(count);
        expect(heard.filter((voice) => voice === 'split')).toHaveLength(count);
        // Several were alight at once, every tongue of them drawn.
        expect(flames).toBeGreaterThan(B.tongues);
        expect(flames).toBeLessThanOrEqual(count * B.tongues);
        // THE LAMPS ARE THE BURNING STICKS' OWN, and never more than there are.
        expect(most).toBeGreaterThan(0);
        expect(most).toBeLessThanOrEqual(CONFIG.brand.most);
        for (const [list] of lamps) expect(list.length).toBeLessThanOrEqual(CONFIG.brand.most);
        expect(lamps.some(([list]) => list.some((lamp) => lamp.intensity > B.light * 0.9))).toBe(true);
        // BLACK, THEN THIN, THEN GONE: each one told so, and none of them back.
        const told = burns.filter(([list]) => list).map(([list]) => list);
        expect(last(told)).toHaveLength(count);
        for (const one of last(told)) expect(one).toMatchObject({ char: 1, left: 0 });
        for (let i = 0; i < count; i++) {
            let left = 1;
            for (const list of told) {
                expect(list[i].left).toBeLessThanOrEqual(left + 1e-9);
                left = list[i].left;
            }
        }
        // All of it before a press would be heard, and well before the card.
        expect(overAt[0]).toBeLessThanOrEqual(E.won.least);
        expect(S().pyre.over).toBe(true);
        // THE BATS WENT WITH THE NIGHT.
        expect(S().bats).toBe(0);
        until(() => S().phase === 'over', E.won.card, 'the card came');
        // A NEW NIGHT HAS NOBODY BURNING IN IT: nothing is told to burn,
        // and no flame is left. (That whoever is placed again is whole is
        // tests/nightmare-stage's, with a real scene.)
        const told2 = burns.length;
        dom.el('again-btn').click();
        tick(3);
        expect(S().pyre).toBe(null);
        expect(burns).toHaveLength(told2);
        expect(S().night).toMatchObject({ phase: 'dusk' });
    });

    test('SHARE OPENS A CARD WITH A PICTURE OF THE NIGHT, made there and then: its face for a night that was lost, the scene drawn once at the picture\'s size and put back, and the file saved where there is no share sheet', async () => {
        const B = await ended('lost', { made: { record: false } });
        const stage = main.__test__.stage();
        const sizes = watch(stage, 'frameAs');
        const zooms = watch(stage, 'setZoom');
        const placed = watch(main.__test__.watchers(), 'place');
        const before = { view: S().view, face: S().face, lightsOut: S().lightsOut, endedFor: S().endedFor, frame: S().frame.name };
        expect(veilDown()).toBe(true);
        await press('end-share-btn');

        // 1. The card, in place of the end card.
        expect(S().card).toBe('share');
        expect(shown('share-card')).toBe(true);
        expect(shown('end-card')).toBe(false);
        expect(S().phase).toBe('over');

        // 2. THE PICTURE: turned as the view is, named for the night, and
        //    saying when it happened.
        expect(S().shared).toMatchObject({
            picture: true, ready: true, size: { width: SH.picture.long, height: SH.picture.short },
            name: 'the-tree-line-night.jpg', video: 'none', clip: null
        });
        expect(S().shared.words).toMatchObject({ title: 'The Tree Line', level: 'Easy', ask: WS.ask.lost, url: SH.url });
        expect(S().shared.words.line).toMatch(/^It got me at \d{1,2}:\d\d a\.m\.$/);
        const picture = last(B.canvases);
        expect([picture.width, picture.height]).toEqual([SH.picture.long, SH.picture.short]);
        // The scene, copied whole, and then the words over it.
        expect(picture.painted[0]).toEqual(['image', dom.el('game-canvas'), SH.picture.long, SH.picture.short]);
        expect(texts(picture)).toEqual(['THE TREE LINE  ·  EASY', S().shared.words.line, WS.ask.lost, SH.url]);
        expect(picture.pressed).toEqual({ type: 'image/jpeg', quality: SH.picture.quality });
        // It is in the card, and a screen reader is told what it is.
        expect(dom.el('share-stage').children).toEqual([picture]);
        expect(picture.getAttribute('role')).toBe('img');
        expect(picture.getAttribute('aria-label')).toBe(`A picture of your night. It shows the face of the one that reached you. ${S().shared.words.line} ${WS.ask.lost}`);
        expect(dom.el('share-progress').textContent).toBe(WS.ready);

        // 3. WHAT IT IS OF: the one that reached the seat, alone, in the
        //    last and nearest of its frames, drawn at the picture's size.
        expect(sizes).toEqual([[{ width: SH.picture.long, height: SH.picture.short }], [null]]);
        const shot = placed[0][0];
        expect(shot).toHaveLength(1);
        expect(shot[0].pose).toBe(E.face.frames[SH.picture.frame.lost].pose);
        expect(Math.hypot(shot[0].x, shot[0].z)).toBeLessThan(2);
        // DRAWN SMALLER THAN THE NIGHT SHOWED IT, by as much of the picture
        // as its words leave clear, so they are not across its mouth.
        const drawnAt = E.face.frames[SH.picture.frame.lost].zoom * clearOf(SH.picture.long, SH.picture.short);
        expect(zooms.some(([zoom]) => Math.abs(zoom - drawnAt) < 1e-9)).toBe(true);
        expect(drawnAt).toBeLessThan(E.face.frames[SH.picture.frame.lost].zoom * 0.7);

        // 4. AND THE NIGHT'S END IS PUT BACK AS IT WAS, black and all.
        expect(S().view).toEqual(before.view);
        expect(S().face).toEqual(before.face);
        expect(S().lightsOut).toBe(before.lightsOut);
        expect(S().endedFor).toBe(before.endedFor);
        expect(S().frame.name).toBe(before.frame);
        expect(S().clip).toBe(null);
        expect(veilDown()).toBe(true);
        expect(last(placed)[0].length).toBeGreaterThanOrEqual(1);
        expect(last(placed)[0]).not.toEqual(shot);

        // 5. One thing to press first: the picture, since this browser
        //    makes no video. It says Save, because there is no sheet.
        expect(shown('share-video-btn')).toBe(false);
        expect(shown('share-picture-btn')).toBe(true);
        expect(filled('share-picture-btn')).toBe(true);
        expect(dom.el('share-picture-btn').textContent).toBe(WS.picture.save);
        expect(dom.documentStub.activeElement).toBe(dom.el('share-picture-btn'));
        await press('share-picture-btn');
        expect(B.saved).toEqual(['the-tree-line-night.jpg']);
        expect(dom.el('share-status').textContent).toBe(WS.saved);

        // 6. ESCAPE AND DONE GO BACK TO THE END CARD, on the button that
        //    opened this one, and the same picture is there next time.
        key('keydown', 'Escape');
        expect(S().card).toBe('end');
        expect(shown('share-card')).toBe(false);
        expect(dom.documentStub.activeElement).toBe(dom.el('end-share-btn'));
        await press('end-share-btn');
        expect(S().card).toBe('share');
        expect(sizes).toHaveLength(2);
        expect(dom.el('share-stage').children).toEqual([picture]);
        await press('share-done-btn');
        expect(S().card).toBe('end');
        expect(S().phase).toBe('over');

        // 7. A new night has nothing of the last one's to hand on.
        dom.el('again-btn').click();
        expect(S().shared).toBe(null);
        expect(dom.el('share-stage').children).toEqual([]);
    });

    test('WHERE THERE IS A SHARE SHEET the picture is handed to it with the night\'s own sentence, a sheet backed out of is nobody\'s failure, and the link is still the link', async () => {
        const B = await ended('lost', { made: { record: false, sheet: true } });
        await press('end-share-btn');
        expect(dom.el('share-picture-btn').textContent).toBe(WS.picture.share);
        // Backed out of: nothing saved in its place, and nothing said.
        B.sheetIs.cancel = true;
        await press('share-picture-btn');
        expect(B.shared).toHaveLength(1);
        expect(B.saved).toEqual([]);
        expect(dom.el('share-status').textContent).toBe('');
        // Handed on.
        B.sheetIs.cancel = false;
        await press('share-picture-btn');
        const handed = last(B.shared);
        expect(handed.files).toHaveLength(1);
        expect(handed.files[0].name).toBe('the-tree-line-night.jpg');
        expect(handed.files[0].type).toBe('image/jpeg');
        expect(handed.title).toBe('The Tree Line');
        expect(handed.text).toMatch(/^I lasted until .+ by the fire\. Can you make it to morning\? \S+$/);
        expect(dom.el('share-status').textContent).toBe(WS.shared);
        expect(B.saved).toEqual([]);
        // THE LINK, as it always was: no file, the sentence, and the page's address.
        await press('share-link-btn');
        const link = last(B.shared);
        expect(link.files).toBeUndefined();
        expect(link.text).toBe(S().share);
        expect(link.title).toBe('The Tree Line');
        expect(link.url).toMatch(/^https?:\/\//);
        // A FILE'S MESSAGE CARRIES THAT ADDRESS TOO, after the sentence:
        // the one written on a picture cannot be pressed. And never the
        // address a tester had (`?ending=lost`), only the page's own.
        expect(handed.text).toBe(`${S().share} ${link.url}`);
        expect(link.url).not.toMatch(/\?|ending/);
    });

    test('A VIDEO OF A LOST NIGHT IS WHAT THE VISITOR WAS SHOWN: the camp, the lights out, its face three times with the shriek, black, and the words, recorded with its sound off a canvas whose first frame is already painted, and the night\'s end put back after', async () => {
        const B = await ended('lost', { sound: 'headphones' });
        const stage = main.__test__.stage();
        const K = SH.clip;
        await press('end-share-btn');
        // A night that was lost: the video is the thing to press first.
        expect(shown('share-video-btn')).toBe(true);
        expect(filled('share-video-btn')).toBe(true);
        expect(quiet('share-picture-btn')).toBe(true);
        expect(dom.el('share-video-btn').textContent).toBe(WS.video.make);
        expect(dom.documentStub.activeElement).toBe(dom.el('share-video-btn'));
        expect(S().shared.video).toBe('make');
        const picture = last(B.canvases);
        const before = { view: S().view, face: S().face, endedFor: S().endedFor };
        const standing = main.__test__.watchers().count();
        expect(S().sound.level).toBe(0);

        const sizes = watch(stage, 'frameAs');
        const torch = watch(stage, 'setTorch');
        const placed = watch(main.__test__.watchers(), 'place');
        const heard = listen();
        await press('share-video-btn');

        // 1. BEGUN. The page's own picture is black for as long as it
        //    takes, and the scene is drawn at the video's size.
        const size = { width: K.long, height: K.short };
        expect(S().clip).toMatchObject({ kind: 'lost', part: 'lead', t: 0, size, sound: true, black: false });
        expect(S().clip.total).toBeCloseTo(K.lead + E.face.black + K.dark + K.slate, 9);
        expect(last(sizes)).toEqual([size]);
        expect(veilDown()).toBe(true);
        const out = last(B.canvases);
        expect(out).not.toBe(picture);
        expect([out.width, out.height]).toEqual([K.long, K.short]);
        expect(out.getAttribute('aria-hidden')).toBe('true');
        expect(out.classList.contains('is-unseen')).toBe(false);
        expect(dom.el('share-stage').children).toEqual([out]);
        // THE FIRST FRAME WAS PAINTED BEFORE THE CANVAS WAS CAPTURED.
        expect(out.stream.paintedFirst).toBeGreaterThan(0);
        expect(out.painted[0]).toEqual(['image', dom.el('game-canvas'), K.long, K.short]);
        expect(out.stream.fps).toBe(K.fps);
        // The recorder has that canvas and THE NIGHT'S SOUND, in MP4.
        expect(B.FakeRecorder.all).toHaveLength(1);
        const recorder = B.FakeRecorder.all[0];
        expect(recorder.stream).toBe(out.stream);
        expect(recorder.stream.tracks).toEqual([{ kind: 'audio' }]);
        expect(recorder.options).toEqual({ mimeType: 'video/mp4', videoBitsPerSecond: K.bitrate });
        expect(recorder.state).toBe('recording');
        // A visitor with sound on hears it made.
        expect(S().sound).toMatchObject({ taping: true, over: true });
        expect(S().sound.level).toBeGreaterThan(0);
        // Nothing to press but Done.
        for (const id of ['share-picture-btn', 'share-video-btn', 'share-link-btn']) expect(dom.el(id).disabled).toBe(true);
        expect(dom.el('share-done-btn').disabled).not.toBe(true);
        expect(dom.documentStub.activeElement).toBe(dom.el('share-done-btn'));
        expect(dom.el('share-status').textContent).toBe('Making your video. About 8 seconds to go.');

        // 2. THE CAMP AS IT WAS: the flashlight on, and everyone where
        //    they stood but the one that was at the seat.
        expect(S().lightsOut).toBe(false);
        expect(S().face).toBe(null);
        expect(last(torch)).toEqual([true, 1]);
        expect(last(placed)[0]).toHaveLength(standing - 1);
        expect(S().view.yaw).toBeCloseTo(S().loss.view.yaw, 9);
        expect(S().view.zoom).toBe(1);

        // 3. PLAYED THROUGH, a frame at a time.
        const parts = [];
        const stagedIn = new Set();
        const said = [];
        const over = { lead: [], face: [], slate: [] };
        let lit = 0;
        let words = 0;
        for (let i = 0; i < 400 && S().clip; i++) {
            const from = out.painted.length;
            step();
            const now = S().clip;
            if (!now) break;
            if (last(parts) !== now.part) parts.push(now.part);
            over[now.part].push(texts(out, from));
            if (S().face) stagedIn.add(S().face.staged);
            if (now.part === 'face' && S().torchShare > 0) lit += 1;
            // The words come up, and never go back.
            expect(now.words).toBeGreaterThanOrEqual(words);
            words = now.words;
            if (last(said) !== dom.el('share-progress').textContent) said.push(dom.el('share-progress').textContent);
            // The page's own picture stays black behind the card throughout.
            expect(veilDown()).toBe(true);
            expect(S().phase).toBe('over');
        }
        expect(parts).toEqual(['lead', 'face', 'slate']);
        // ITS FACE, in each of its three frames, lit.
        expect([...stagedIn].sort()).toEqual([0, 1, 2]);
        expect(lit).toBeGreaterThanOrEqual(3);
        // The switch, and then IT IS HEARD, once.
        expect(heard.filter((voice) => voice === 'shriek')).toHaveLength(1);
        expect(heard.indexOf('click')).toBeGreaterThanOrEqual(0);
        expect(heard.indexOf('click')).toBeLessThan(heard.indexOf('shriek'));
        // WHAT IS WRITTEN ON IT: the name while the camp is shown, NOTHING
        // AT ALL OVER ITS FACE, and the two sentences at the end.
        for (const frame of over.lead) expect(frame).toEqual(['THE TREE LINE  ·  EASY']);
        for (const frame of over.face) expect(frame).toEqual([]);
        expect(last(over.slate)).toEqual(['THE TREE LINE  ·  EASY', S().shared.words.line, WS.ask.lost, SH.url]);
        expect(words).toBe(1);
        // The black after it is the video's own.
        expect(out.painted.some((one) => one[0] === 'rect' && one[1] === K.long && one[2] === K.short && one[3] === '#000')).toBe(true);
        // How long is left was said, a second at a time, down to the end.
        const lefts = said.map((line) => /About (\d+) seconds? to go/.exec(line)).filter(Boolean).map((match) => Number(match[1]));
        expect(lefts[0]).toBe(8);
        expect(last(lefts)).toBe(1);
        for (let i = 1; i < lefts.length; i++) expect(lefts[i]).toBe(lefts[i - 1] - 1);

        // 4. MADE. The recorder is stopped, the tape with it, and the
        //    visitor's speakers are silent again.
        await flushAsync(20);
        expect(recorder.state).toBe('inactive');
        expect(S().clip).toBe(null);
        expect(S().sound).toMatchObject({ taping: false, level: 0 });
        expect(S().shared).toMatchObject({
            video: 'made', clip: { name: 'the-tree-line-night.mp4', seconds: Math.round(K.lead + E.face.black + K.dark + K.slate), sound: true, type: 'video/mp4' }
        });
        // It plays in the card, silently, with its own controls.
        const [player] = dom.el('share-stage').children;
        expect(dom.el('share-stage').children).toHaveLength(1);
        expect(player.tagName).toBe('VIDEO');
        expect(player.src).toMatch(/^blob:/);
        expect(player).toMatchObject({ muted: true, loop: true, controls: true, autoplay: true, playsInline: true, played: 1 });
        expect(player.getAttribute('aria-label')).toBe(WS.clipSeen);
        expect(dom.el('share-progress').textContent).toBe('Your video is ready. It is 8 seconds long.');
        expect(dom.el('share-status').textContent).toBe('Your video is ready. It is 8 seconds long.');
        // Sharing it is now the first thing to do.
        expect(filled('share-video-btn')).toBe(true);
        expect(quiet('share-picture-btn')).toBe(true);
        expect(dom.el('share-video-btn').textContent).toBe(WS.video.save);
        for (const id of ['share-picture-btn', 'share-video-btn', 'share-link-btn']) expect(dom.el(id).disabled).toBe(false);
        expect(dom.documentStub.activeElement).toBe(dom.el('share-video-btn'));

        // 5. AND THE NIGHT'S END IS AS IT WAS: black, the lights out, the
        //    view where it was left, drawn at the window's size again.
        expect(last(sizes)).toEqual([null]);
        expect(veilDown()).toBe(true);
        expect(S().lightsOut).toBe(true);
        expect(S().view).toEqual(before.view);
        expect(S().face).toEqual(before.face);
        expect(S().endedFor).toBe(before.endedFor);
        expect(last(torch)).toEqual([false, 0]);
        expect(last(placed)[0]).toHaveLength(standing);

        // 6. Saved, here, where there is no sheet. And Done stops it playing.
        await press('share-video-btn');
        expect(B.saved).toEqual(['the-tree-line-night.mp4']);
        expect(dom.el('share-status').textContent).toBe(WS.saved);
        expect(B.FakeRecorder.all).toHaveLength(1);
        await press('share-done-btn');
        expect(player.stopped).toBe(1);
        expect(S().card).toBe('end');
        // The same video is there if the card is opened again.
        await press('end-share-btn');
        expect(dom.el('share-stage').children).toEqual([player]);
        expect(filled('share-video-btn')).toBe(true);
    });

    test('DONE, OR THE PAGE PUT AWAY, STOPS A VIDEO HALF MADE: nothing is kept of it, the night\'s end is put back, and it can be made again', async () => {
        const B = await ended('lost', { sound: 'speakers' });
        const sizes = watch(main.__test__.stage(), 'frameAs');
        await press('end-share-btn');
        const picture = last(B.canvases);
        await press('share-video-btn');
        wait(1);
        expect(S().clip.part).toBe('lead');
        // DONE.
        await press('share-done-btn');
        expect(B.FakeRecorder.all[0].state).toBe('inactive');
        expect(S().clip).toBe(null);
        expect(S().card).toBe('end');
        expect(S().shared).toMatchObject({ video: 'make', clip: null });
        expect(S().sound).toMatchObject({ taping: false, level: 0 });
        expect(last(sizes)).toEqual([null]);
        expect(veilDown()).toBe(true);
        expect(S().lightsOut).toBe(true);
        expect(dom.el('share-stage').children).toEqual([picture]);
        expect(B.saved).toEqual([]);

        // AGAIN, and this time the page is put away in the middle of its face.
        await press('end-share-btn');
        expect(dom.el('share-video-btn').textContent).toBe(WS.video.make);
        expect(dom.el('share-video-btn').disabled).toBe(false);
        await press('share-video-btn');
        until(() => S().clip.part === 'face', SH.clip.lead + 1, 'its face came');
        tick(3);
        hide(true);
        await flushAsync(20);
        expect(S().clip).toBe(null);
        expect(B.FakeRecorder.all[1].state).toBe('inactive');
        expect(S().shared.clip).toBe(null);
        // Said, where a screen reader hears it, and the card is still up.
        expect(dom.el('share-status').textContent).toBe(WS.stopped);
        expect(dom.el('share-progress').textContent).toBe(WS.stopped);
        expect(S().card).toBe('share');
        expect(dom.el('share-stage').children).toEqual([picture]);
        expect(veilDown()).toBe(true);
        expect(last(sizes)).toEqual([null]);
        hide(false);
        // A THIRD TIME, all the way.
        await press('share-video-btn');
        until(() => !S().clip, 12, 'the video was made');
        await flushAsync(20);
        expect(S().shared.clip).toMatchObject({ name: 'the-tree-line-night.mp4' });
        expect(B.FakeRecorder.all).toHaveLength(3);
    });

    test('A BROWSER THAT TURNS OUT NOT TO RECORD is told so kindly: the picture is still there, the video is no longer offered, and the night\'s end is put back', async () => {
        const B = await ended('lost');
        await press('end-share-btn');
        const picture = last(B.canvases);
        const sizes = watch(main.__test__.stage(), 'frameAs');
        // It said it could, and then it could not.
        const create = dom.documentStub.createElement;
        dom.documentStub.createElement = (tag) => {
            const e = create(tag);
            if (tag === 'canvas') e.captureStream = () => { throw new Error('refused'); };
            return e;
        };
        await press('share-video-btn');
        expect(S().clip).toBe(null);
        expect(S().shared).toMatchObject({ video: 'none', clip: null, picture: true });
        expect(shown('share-video-btn')).toBe(false);
        expect(filled('share-picture-btn')).toBe(true);
        expect(dom.el('share-picture-btn').disabled).toBe(false);
        expect(dom.el('share-status').textContent).toBe(WS.noVideo);
        expect(dom.el('share-stage').children).toEqual([picture]);
        expect(last(sizes)).toEqual([null]);
        expect(veilDown()).toBe(true);
        expect(S().sound.taping).toBe(false);
        expect(S().card).toBe('share');
    });

    test('A VISITOR WHO CHOSE NO SOUND AND LESS MOTION STILL GETS THE WHOLE VIDEO, AND IS SHOWN AND PLAYED NONE OF IT: recorded unseen over the picture, with its face and its shriek on the tape, a silent device, and a video that waits for its own play button', async () => {
        const B = await ended('lost', { still: true });
        // Their night ended quietly: no face was shown, and no sound was ever made.
        expect(S().face).toBe(null);
        expect(dom.audio.contexts).toHaveLength(0);
        await press('end-share-btn');
        const picture = last(B.canvases);
        expect(S().shared.picture).toBe(true);
        const heard = listen();
        await press('share-video-btn');
        // UNSEEN, over the picture, which stays where it was.
        const out = last(B.canvases);
        expect(out.classList.contains('is-unseen')).toBe(true);
        expect(dom.el('share-stage').children).toEqual([picture, out]);
        // THE CONTEXT IS FIRST MADE NOW, for the tape, and the speakers stay silent.
        expect(dom.audio.contexts).toHaveLength(1);
        expect(S().sound).toMatchObject({ mode: 'none', on: false, taping: true, level: 0 });
        expect(B.FakeRecorder.all[0].stream.tracks).toHaveLength(1);
        const shown3 = new Set();
        let glimpsed = false;
        until(() => {
            if (S().face) {
                shown3.add(S().face.staged);
                glimpsed = glimpsed || S().face.glimpse;
            }
            return !S().clip;
        }, 12, 'the video was made');
        await flushAsync(20);
        // ITS FACE IS IN IT, though this visitor was never shown it.
        expect(glimpsed).toBe(true);
        expect([...shown3].sort()).toEqual([0, 1, 2]);
        expect(heard).toContain('shriek');
        // Not a sound reached the device.
        const master = dom.audio.nodes.find((n) => n.kind === 'gain' && n.to.includes(dom.audio.contexts[0].destination));
        expect(master.gain.value).toBe(0);
        for (const call of master.gain.calls) expect(call[1]).toBe(0);
        expect(S().sound).toMatchObject({ taping: false, level: 0, mode: 'none' });
        // IT WAITS FOR ITS OWN PLAY BUTTON.
        const [player] = dom.el('share-stage').children;
        expect(player.tagName).toBe('VIDEO');
        expect(player).toMatchObject({ autoplay: false, played: 0, controls: true });
        expect(S().shared.clip).toMatchObject({ sound: true, name: 'the-tree-line-night.mp4' });
        // And their own night's end is as quiet as it was.
        expect(S().face).toBe(null);
        expect(S().lightsOut).toBe(true);
        expect(veilDown()).toBe(true);
    });

    test('A MORNING, HANDED ON: the picture is one of them lunging two meters off and NOT THE ONE IN A VISITOR\'S FACE, the picture is the thing to press first, and the video is the sun on them, every one burning again, with the day put back after', async () => {
        const B = await ended('won', { sound: 'headphones' });
        const stage = main.__test__.stage();
        const placed = watch(main.__test__.watchers(), 'place');
        const rises = watch(stage, 'setMorning');
        const count = S().pyre.count;
        expect(count).toBeGreaterThan(0);
        expect(S().pyre.over).toBe(true);
        const before = { view: S().view, endedFor: S().endedFor };
        expect(veilDown()).toBe(false);
        await press('end-share-btn');

        // 1. THE PICTURE. A visitor who won has never had it in their face.
        expect(S().shared).toMatchObject({ picture: true, name: 'the-tree-line-morning.jpg', video: 'make' });
        expect(S().shared.words).toMatchObject({ line: WS.line.won, ask: WS.ask.won });
        const shot = placed[0][0];
        expect(shot).toHaveLength(1);
        expect(shot[0].pose).toBe('lunge');
        expect(E.face.frames[SH.picture.frame.won].pose).toBe('lunge');
        expect(E.face.frames.map((frame) => frame.pose)).toContain('maw');
        const picture = last(B.canvases);
        expect(picture.getAttribute('aria-label')).not.toMatch(/face/);
        expect(texts(picture)).toEqual(['THE TREE LINE  ·  EASY', WS.line.won, WS.ask.won, SH.url]);
        // Taken at night, and the day put back: full, with nobody in it.
        expect(rises[0]).toEqual([0]);
        expect(last(rises)).toEqual([1]);
        expect(S().pyre).toMatchObject({ count, over: true });
        expect(veilDown()).toBe(false);
        expect(S().view).toEqual(before.view);
        // The picture first, and the video for whoever asks.
        expect(filled('share-picture-btn')).toBe(true);
        expect(quiet('share-video-btn')).toBe(true);
        expect(dom.documentStub.activeElement).toBe(dom.el('share-picture-btn'));

        // 2. THE VIDEO: the day comes up again from nothing, and they burn.
        const heard = listen();
        rises.length = 0;
        await press('share-video-btn');
        expect(S().clip).toMatchObject({ kind: 'won', part: 'burn', sound: true });
        // The page's own picture is black while the scene is borrowed.
        expect(veilDown()).toBe(true);
        expect(rises[0][0]).toBeLessThan(0.02);
        expect(S().pyre).toMatchObject({ count, lit: 0, over: false });
        const out = last(B.canvases);
        const parts = [];
        let flames = 0;
        let lit = 0;
        const total = S().clip.total;
        until(() => {
            const now = S().clip;
            if (now && last(parts) !== now.part) parts.push(now.part);
            if (now && S().pyre) {
                flames = Math.max(flames, S().pyre.flames);
                lit = Math.max(lit, S().pyre.lit);
                // THE WORDS COME OVER A CAMP WITH NOBODY IN IT.
                if (now.part === 'slate') expect(S().pyre.over).toBe(true);
            }
            return !now;
        }, total + 2, 'the video was made');
        await flushAsync(20);
        expect(parts).toEqual(['burn', 'slate']);
        expect(lit).toBe(count);
        expect(flames).toBeGreaterThan(0);
        expect(heard.filter((voice) => voice === 'split')).toHaveLength(count);
        expect(heard).not.toContain('shriek');
        // The day rose through it, and never fell back.
        const during = rises.slice(0, -1).map(([share]) => share);
        for (let i = 1; i < during.length; i++) expect(during[i]).toBeGreaterThanOrEqual(during[i - 1]);
        expect(Math.max(...during)).toBe(1);
        // Its words are over the morning, not over black.
        expect(texts(out).slice(-4)).toEqual(['THE TREE LINE  ·  EASY', WS.line.won, WS.ask.won, SH.url]);
        expect(out.painted.some((one) => one[0] === 'rect' && one[3] === '#000')).toBe(false);
        expect(S().shared.clip).toMatchObject({ name: 'the-tree-line-morning.mp4', seconds: Math.round(total), sound: true });
        // Now the video is the first thing to press.
        expect(filled('share-video-btn')).toBe(true);
        expect(quiet('share-picture-btn')).toBe(true);

        // 3. AND THE MORNING IS AS IT WAS LEFT: the day full, nobody in
        //    it, no black, and the view where the visitor had it.
        expect(last(rises)).toEqual([1]);
        expect(S().pyre).toMatchObject({ count, over: true, flames: 0 });
        expect(veilDown()).toBe(false);
        expect(S().view).toEqual(before.view);
        expect(S().endedFor).toBe(before.endedFor);
        expect(S().phase).toBe('over');
        expect(S().bats).toBe(0);
    });
});

// Steve, 2026-12-23: "For user's with a custom avatar, could we use their
// avatar as the player? ... right-handed avatars should use their right arm
// to place the logs on the fire, while left-handed avatars should use the
// left arm (with the left arm being the current behavior)."
describe('THE VISITOR\'S OWN ARM, ON THE PAGE (2026-12-23)', () => {
    // The avatar page's own key (shared avatar-1.0.0 STORAGE_KEYS.avatar,
    // held equal to the cameo part's by tests/shared-cameo).
    const KEY = 'scenexp-avatar';
    const saved = (fields = {}) => ({ [KEY]: JSON.stringify({ v: 1, handedness: 'right', sleeves: 'long', shirt: 'teal', skin: 'tan', ...fields }) });
    /** Let the avatar's own module arrive: it is fetched after the scene is up. */
    const arrive = async () => {
        for (let i = 0; i < 12; i++) await flushAsync(10);
    };
    const hand = () => main.__test__.handView().hand();

    test('WITH NO AVATAR SAVED it is the arm this scene always had: from the left, cut from the config itself, and nothing is kept for it', async () => {
        await boot({ search: '?seed=47&lesson=off' });
        await arrive();
        expect(hand()).toBe(main.__test__.rules().hand);
        expect(hand().side).toBeUndefined();
        expect(hand().wear).toBeUndefined();
        expect(hand().shoulder.x).toBeLessThan(0);
        expect(globalThis.localStorage.getItem(KEY)).toBe(null);
    });

    test('A RIGHT-HANDED AVATAR puts the log on with its right arm, in its own shirt and skin, and a left-handed one with its left', async () => {
        await boot({ search: '?seed=47&lesson=off', storage: saved() });
        await arrive();
        expect(hand().side).toBe('right');
        expect(hand().shoulder.x).toBeGreaterThan(0);
        expect(hand().wear.upper[0].color).toBe(0x1f8a8a);
        expect(hand().wear.cuff).not.toBeNull();
        // The night is the same night, and the log goes on from that hand.
        beginWith('none');
        toTheDark();
        aimAtFire();
        const logs = S().night.logs;
        key('keydown', 'Space');
        until(() => S().night.logs === logs - 1, CONFIG.fuel.feed.seconds + 1, 'a log went on');
        expect(main.__test__.handView().state.tossed.from.x).toBeGreaterThan(0);
        key('keyup', 'Space');
        if (main.__test__) main.__test__.dispose();
        dom.uninstall();
        await boot({ search: '?seed=47&lesson=off', storage: saved({ handedness: 'left', sleeves: 'tank' }) });
        await arrive();
        expect(hand().side).toBe('left');
        expect(hand().shoulder.x).toBeLessThan(0);
        expect(hand().wear.upper[0].bare).toBe(true);
        // Nothing was written: it is read where the avatar page left it.
        expect(JSON.parse(globalThis.localStorage.getItem(KEY)).sleeves).toBe('tank');
    });

    test('whatever was typed into that key by hand is a real avatar or none, and the night begins either way', async () => {
        await boot({ search: '?seed=47&lesson=off', storage: { [KEY]: '{"handedness":"both","skin":"<img src=x>","sleeves":' } });
        await arrive();
        // The key exists, so an avatar is saved: the default one.
        expect(hand().side).toBe('right');
        expect(Number.isFinite(hand().wear.upper[0].color)).toBe(true);
        beginWith('none');
        expect(S().phase).toBe('playing');
    });

    test('A LOCAL ADDRESS CAN ASK FOR THE SCENE\'S OWN ARM, OR FOR A SIDE, and a visitor\'s address cannot', async () => {
        await boot({ search: '?seed=47&lesson=off&arm=own', storage: saved() });
        await arrive();
        expect(hand()).toBe(main.__test__.rules().hand);
        if (main.__test__) main.__test__.dispose();
        dom.uninstall();
        await boot({ search: '?seed=47&lesson=off&arm=left', storage: saved() });
        await arrive();
        expect(hand().side).toBe('left');
        expect(hand().wear).toBeDefined();
        if (main.__test__) main.__test__.dispose();
        dom.uninstall();
        // With none saved, the scene's own arm from the right.
        await boot({ search: '?seed=47&lesson=off&arm=right' });
        await arrive();
        expect(hand().side).toBe('right');
        expect(hand().wear).toBeUndefined();
        if (main.__test__) main.__test__.dispose();
        dom.uninstall();
        // On the site itself the address is not listened to.
        await boot({ hostname: 'scenexp.com', search: '?arm=own', storage: saved({ handedness: 'left' }) });
        await arrive();
        expect(hand().side).toBe('left');
        expect(hand().wear).toBeDefined();
    });

    test('with no hand drawn at all (`?hand=off`) nothing is dressed and nothing breaks', async () => {
        await boot({ search: '?seed=47&lesson=off&hand=off', storage: saved() });
        await arrive();
        expect(main.__test__.handView()).toBe(null);
        beginWith('none');
        expect(S().phase).toBe('playing');
    });
});

// Steve, 2026-12-23: "Could we add a creepy sound track, or work on using
// audio to our advantage a little more? For example, most horror movies use
// a high-pitched sound to get the hairs on the backs of people's necks to
// stand up."
describe('THE SCORE, ON THE PAGE (2026-12-23)', () => {
    const SC = CONFIG.sound.score;
    const told = { taught: true, metSmall: true, metGiant: true, metKnock: true, metFlare: true, metFalter: true, metRun: true, metBlackout: true, metFight: true, metFar: true };
    const kept = (more = {}) => ({ [CONFIG.storage.settings]: JSON.stringify({ ...told, ...more }) });
    let watchersModule;
    let soundModule;
    let nightModule;
    beforeAll(async () => {
        watchersModule = await import('../www/nightmare/js/watchers.min.js');
        soundModule = await import('../www/nightmare/js/sound.min.js');
        nightModule = await import('../www/nightmare/js/night.min.js');
    });
    const night = () => main.__test__.night();
    const score = () => S().sound.score;
    /** A night in the dark with nobody in it and nothing knocking. */
    const alone = async ({ search = '', storage = kept(), how = 'speakers' } = {}) => {
        await boot({ search: `?seed=47&lesson=off${QUIET}${search}`, storage });
        beginWith(how);
        until(() => S().night.phase === 'dark', CONFIG.arc.dusk + CONFIG.dusk.fall + 3, 'the light went');
        night().figures = [];
        night().knocks = [];
    };
    /** One of them put `range` meters off to the right, and kept there. */
    const put = (range) => {
        night().figures = [Object.assign(watchersModule.createWatcher(0, 0, 900), { state: 'coming', x: range, z: 0, timer: 999, nerve: 999 })];
    };
    /** What the score should be at, from the night as it stands. */
    const wanted = () => soundModule.scoreOf({
        dread: nightModule.dreadNow(night(), main.__test__.rules()), depth: nightModule.depthNow(night(), main.__test__.rules())
    }, SC);
    const near = (got, want, step) => Math.abs(got - want) <= step;

    test('NOT BEFORE A NIGHT, and from its first moment the low one only: there is nothing out there yet to dread', async () => {
        await boot({ search: `?seed=47&lesson=off${QUIET}`, storage: kept() });
        // No sound at all until a visitor begins.
        expect(S().sound.built).toBe(false);
        beginWith('speakers');
        tick(3);
        expect(S().night.phase).toBe('dusk');
        expect(score().whine).toBe(0);
        expect(near(score().drone, SC.drone.level * SC.drone.floor, SC.still.level)).toBe(true);
        until(() => S().night.phase === 'dark', CONFIG.arc.dusk + CONFIG.dusk.fall + 3, 'the light went');
        night().figures = [];
        night().knocks = [];
        const first = score().drone;
        wait(20);
        expect(score().whine).toBe(0);
        // The night is deeper, and the low one with it.
        expect(score().drone).toBeGreaterThan(first);
        expect(near(score().drone, wanted().drone, SC.still.level)).toBe(true);
    });

    test('IT CLIMBS AS ONE COMES UP WITH NO LIGHT ON IT, FALLS AWAY WHEN THE FLASHLIGHT FINDS IT, and is back when the light is taken off', async () => {
        await alone();
        // Out in the dark past the fire's light, and nearer each time.
        const heard = [];
        for (const range of [9, 7, 6.4, 5.8]) {
            put(range);
            aimAwayFromFigure();
            tick(4);
            expect(figure().held).toBe(false);
            expect(near(score().whine, wanted().whine, SC.still.level)).toBe(true);
            expect(near(score().cents, wanted().cents, SC.still.cents)).toBe(true);
            heard.push(score().whine);
        }
        expect(heard[0]).toBe(0);
        for (let i = 1; i < heard.length; i++) expect(heard[i]).toBeGreaterThan(heard[i - 1]);
        const free = score().whine;
        const high = score().cents;
        expect(high).toBeGreaterThan(0);
        // FOUND. The light is on it, it cannot take a step, and most of the
        // dread of it goes.
        aimAtFigure();
        until(() => figure().held, 2, 'the light held it', aimAtFigure);
        tick(2);
        expect(score().whine).toBeLessThan(free * 0.4);
        expect(score().whine).toBeGreaterThan(0);
        expect(near(score().whine, wanted().whine, SC.still.level)).toBe(true);
        // Looked away from, it is free again and so is the note.
        aimAwayFromFigure();
        until(() => !figure().held, 3, 'it was let go', aimAwayFromFigure);
        tick(2);
        expect(near(score().whine, free, SC.still.level * 2)).toBe(true);
        // And with it gone there is nothing to dread.
        night().figures = [];
        tick(2);
        expect(score().whine).toBe(0);
    });

    test('ONE INSIDE THE FIRE\'S LIGHT IS HELD BY IT, AND IS HEARD AS A HELD ONE IS: a fed fire is a quiet night', async () => {
        await alone();
        night().fire.fuel = 1;
        put(3.2);
        aimAwayFromFigure();
        until(() => figure().held, 2, 'the fire held it', () => { night().fire.fuel = 1; aimAwayFromFigure(); });
        tick(2);
        const D = SC.dread;
        const all = soundModule.scoreOf({ dread: (D.from - 3.2) / (D.from - D.full) }, SC).whine;
        expect(score().whine).toBeLessThan(all * 0.3);
        expect(near(score().whine, wanted().whine, SC.still.level)).toBe(true);
    });

    test('A VISITOR CAN TURN IT OFF, at once, and it is kept: neither note is played, and the rest of the night is heard as it was', async () => {
        await alone();
        put(5.8);
        aimAwayFromFigure();
        tick(4);
        expect(score().whine).toBeGreaterThan(0);
        expect(score().drone).toBeGreaterThan(0);
        const roar = S().sound.bed.fire;
        choose('play-score', false);
        tick(2);
        expect(score()).toMatchObject({ whine: 0, drone: 0 });
        expect(S().sound.bed.fire).toBeGreaterThan(roar * 0.9);
        expect(S().sound.on).toBe(true);
        expect(JSON.parse(globalThis.localStorage.getItem(CONFIG.storage.settings)).score).toBe(false);
        choose('play-score', true);
        tick(2);
        expect(score().whine).toBeGreaterThan(0);
        expect(JSON.parse(globalThis.localStorage.getItem(CONFIG.storage.settings)).score).toBe(true);
        // KEPT OFF, it is off from the first moment of the next visit, and
        // the box on the settings card says so.
        if (main.__test__) main.__test__.dispose();
        dom.uninstall();
        await alone({ storage: kept({ score: false }) });
        put(3);
        aimAwayFromFigure();
        tick(6);
        expect(score()).toMatchObject({ whine: 0, drone: 0 });
        fire(dom.documentStub, 'keydown', { code: 'Escape', target: dom.documentStub.body });
        tick(1);
        dom.el('pause-settings-btn').click();
        expect(dom.el('play-score').checked).toBe(false);
    });

    test('IT IS A PLAYED NIGHT\'S AND NOTHING ELSE\'S: the morning is heard, and there is no music under it', async () => {
        await boot({ search: '?seed=47&ending=won&hold', storage: kept() });
        beginWith('speakers');
        // While the night is still being played it is there.
        tick(3);
        expect(score().drone).toBeGreaterThan(0);
        until(() => S().phase === 'ending', 60, 'morning came');
        wait(2);
        expect(S().phase).toBe('ending');
        expect(score()).toMatchObject({ whine: 0, drone: 0 });
        // And the morning itself is not silent.
        expect(S().sound.level).toBeGreaterThan(0);
        expect(S().sound.over).toBe(false);
    });

    test('PAUSED IT IS SILENT WITH EVERYTHING ELSE, and a visitor who chose no sound has none of it', async () => {
        await alone();
        put(5.8);
        aimAwayFromFigure();
        tick(4);
        expect(S().sound.level).toBeGreaterThan(0);
        fire(dom.documentStub, 'keydown', { code: 'Escape', target: dom.documentStub.body });
        tick(1);
        expect(S().sound).toMatchObject({ held: true, level: 0 });
        if (main.__test__) main.__test__.dispose();
        dom.uninstall();
        await alone({ how: 'none' });
        put(3);
        tick(4);
        expect(S().sound).toMatchObject({ on: false, built: false, score: null });
    });
});
