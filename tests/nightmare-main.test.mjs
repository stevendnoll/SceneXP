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
    until(() => S().night.phase === 'dark', CONFIG.dusk.fall + 2, 'the light went');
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
        wait(20);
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
    test('look, feed, the fall of the light, a knock, steps, the four lines, and what the fire is for', async () => {
        await boot();
        beginWith('none');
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
        // Holding the action with the fire behind them puts no log on, AND
        // SAYS WHY: at N3 the line did not change and nothing else did.
        aim(Math.PI * 0.8, 0);
        tick();
        expect(shown('feed-ring')).toBe(false);
        key('keydown', 'Space');
        wait(2.5);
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

        // 3. The light goes. Nothing is said, the flashlight is on as it
        //    has been all along, and the hour's chip says it is dusk.
        expect(S().night.phase).toBe('falling');
        expect(S().prompt).toBe('');
        expect(shown('look-hint')).toBe(false);
        aim(0, -0.1);
        wait(CONFIG.dusk.fall / 2);
        expect(S().night.dark).toBeGreaterThan(0.3);
        expect(S().night.dark).toBeLessThan(0.7);
        expect(S().night.torch).toBe(true);
        expect(shown('clock')).toBe(true);
        expect(dom.el('clock').textContent).toBe('Dusk');
        expect(dom.el('clock').style.getPropertyValue('--nm-night')).toBe('0.000');
        until(() => S().night.phase === 'dark', CONFIG.dusk.fall, 'the light went');
        expect(S().night).toMatchObject({ phase: 'dark', dark: 1, torch: true });
        expect(S().status).toBe(W.status.dark);
        expect(W.status.dark).toBe('Night has fallen.');
        tick();
        expect(shown('clock')).toBe(true);
        expect(dom.el('clock').textContent).toBe('10:00 p.m.');

        // 4. Their knock, from far off to the left of a view at home.
        until(() => S().caption !== '', CONFIG.first.knock.after + 1, 'a knock was captioned');
        expect(S().caption).toBe('A knock on wood, far to your left.');
        expect(dom.el('caption').textContent).toBe('A knock on wood, far to your left.');
        expect(Number(dom.el('glint-left').style.getPropertyValue('--nm-glint'))).toBeGreaterThan(0.15);
        expect(S().night.figures).toHaveLength(0);

        // 5. Leaves, behind. A line says to listen, and a caption says where.
        until(() => S().lesson === 'listen', CONFIG.levels.easy.arrivals[0] + 4, 'a step was heard');
        expect(S().prompt).toBe(W.listen);
        expect(S().caption).toMatch(/^Leaves crunch, (behind you|to your left|to your right)\.$/);
        expect(S().night.figures).toHaveLength(1);
        // It is the only one out there, and it is behind the seat.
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

        // 8. Looked back: WHAT CAN BE DONE ABOUT IT (Steve, 2026-12-13:
        //    "there just isn't much for the user to do"). Until this line
        //    the light only ever made it wait: all those seconds under it
        //    cost it nothing, and no ring was on it.
        expect(figure().will).toBe(1);
        expect(shown('stare-ring')).toBe(false);
        aimAtFigure();
        tick(2);
        expect(S().prompt).toBe('Now keep your light on it. Hold it there until it gives up.');
        // A ring is on it, and closes as it weakens.
        wait(0.4);
        expect(shown('stare-ring')).toBe(true);
        const early = ringLeft();
        expect(early).toBeLessThan(226.2);
        expect(early).toBeGreaterThan(100);
        expect(figure().will).toBeLessThan(1);
        wait(0.4);
        expect(ringLeft()).toBeLessThan(early);
        // The ring is on the figure, which is in the middle of the view.
        expect(parseFloat(dom.el('stare-ring').style.getPropertyValue('--nm-ring-x'))).toBeGreaterThan(40);
        expect(parseFloat(dom.el('stare-ring').style.getPropertyValue('--nm-ring-x'))).toBeLessThan(60);
        until(() => figure().state === 'going', CONFIG.watch.stare.seconds, 'it gave up');
        tick();
        expect(S().prompt).toBe('It has given up. Look away and it will go back to the trees. It will come again.');
        expect(S().status).toBe(W.status.broke);
        expect(shown('stare-ring')).toBe(false);
        // Given up and still lit, it does not move.
        const gaveUp = { ...figure() };
        wait(2);
        expect(figure()).toEqual(gaveUp);

        // 9. Looked away: it turns, which is said where it can be read,
        //    and walks back to the trees.
        aimAwayFromFigure();
        until(() => /^It turns back to the trees/.test(S().caption), 6, 'it turned to go');
        expect(S().caption).toBe('It turns back to the trees, behind you.');
        until(() => !S().night.figures.some((one) => one.id === 0), 12, 'it went back to the trees');
        // AND THE WOODS ARE NOT LEFT EMPTY (Steve, 2026-12-20: "By 11:00pm
        // on the game clock I had only seen one figure... the user is new
        // ... and is likely to get bored and quit"). The next of them is
        // on its way within a few seconds of the first giving up, long
        // before its hour, and the leaves the next line is about are its.
        until(() => S().night.figures.some((one) => one.id === 1), CONFIG.watch.lull.seconds + 1, 'the next of them came');
        expect(S().night.figures.map((one) => one.id)).toEqual([1]);
        expect(S().night.darkTime).toBeLessThan(CONFIG.levels.easy.arrivals[1] - 10);
        // It is the only one drawn.
        tick();
        expect(S().figures).toBe(1);
        until(() => S().lesson === 'leaves', CONFIG.lesson.ruleFor + 1, 'the line was read');
        expect(S().prompt).toBe('Listen for the leaves. That is how you will find them.');
        expect(S().taught).toBe(false);
        expect(kept('settings')).toBe(null);
        // 10. AND WHAT THE FIRE IS FOR, which nothing said until Steve
        //    asked (2026-12-13). Two lines.
        wait(CONFIG.lesson.lastFor + 0.2);
        expect(S().prompt).toBe('Your fire stops them too. They cannot step into its light, on any side.');
        expect(dom.el('look-hint').textContent).toBe(S().prompt);
        expect(S().taught).toBe(false);
        wait(CONFIG.lesson.lastFor + 0.2);
        expect(S().prompt).toBe('It burns down, and its light shrinks. Keep it fed, or they come in with the dark.');
        // 11. And the stick, which is paid for out of it. Thrown, the
        //    line is done, and then there are no more words.
        wait(CONFIG.lesson.lastFor + 0.2);
        expect(S().prompt).toBe('Press E or right-click to throw a burning stick. It stops them, and costs some fire.');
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
        until(() => S().lesson === 'feed', CONFIG.lesson.lookFor + 1, 'the look line gave up');
        expect(S().prompt).toBe(W.feed.touch);
    });

    test('a visitor who does nothing at all still gets the night', async () => {
        await boot();
        beginWith('none');
        until(() => S().night.phase === 'falling', CONFIG.lesson.lookFor + CONFIG.lesson.feedFor + 2, 'night fell anyway');
        expect(S().night.logs).toBe(CONFIG.levels.easy.logs);
        until(() => S().night.phase === 'dark', CONFIG.dusk.fall + 1, 'the light went');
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
        // And its seconds are not spent while it cannot be read.
        wait(CONFIG.lesson.noticeFor + 1);
        expect(S().lesson).toBe('look');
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
        await boot({ search: '?seed=47&lesson=off&stare=off' });
        beginWith('none');
        expect(S().lesson).toBe('done');
        expect(S().play).toMatchObject({ stare: false, kinds: true, brands: true });
        until(() => S().night.figures.length === 1 && figure().steps >= 3, 45, 'the first of them is walking');
        expect(S().prompt).toBe('');
        aimAtFigure();
        tick(2);
        expect(figure().held).toBe(true);
        const stood = { ...figure() };
        wait(12);
        expect(figure()).toEqual(stood);
        expect(S().status).toBe('');
        // No ring: there is nothing to hold out for.
        expect(shown('stare-ring')).toBe(false);
        aimAwayFromFigure();
        wait(8);
        expect(figure().held).toBe(false);
        expect(figure().steps).toBeGreaterThan(stood.steps + 2);
    });

    test('THE LIGHT KEPT ON IT WEARS IT DOWN: a ring closes on it, it gives up where it stands, and looked away from it goes', async () => {
        await boot({ search: '?seed=47&lesson=off' });
        beginWith('none');
        until(() => S().night.figures.length === 1 && figure().steps >= 3, 45, 'the first of them is walking');
        expect(shown('stare-ring')).toBe(false);
        aimAtFigure();
        tick(2);
        expect(figure().held).toBe(true);
        const stood = { ...figure() };
        // The ring, closing, for as long as the light is kept there.
        let last = 226.2;
        let frames = 0;
        while (figure().state === 'coming' && frames < 200) {
            step();
            frames += 1;
            if (figure().state !== 'coming') break;
            expect(shown('stare-ring')).toBe(true);
            expect(ringLeft()).toBeLessThan(last);
            last = ringLeft();
            // Not a twitch while it does.
            expect([figure().x, figure().z, figure().steps, figure().pose]).toEqual([stood.x, stood.z, stood.steps, stood.pose]);
        }
        expect(figure().state).toBe('going');
        // Inside the time it takes at the edge of the light: it is nearer.
        expect(frames * FRAME).toBeLessThan(CONFIG.watch.stare.seconds);
        expect(frames * FRAME).toBeGreaterThan(CONFIG.watch.stare.seconds / CONFIG.watch.stare.most - 0.2);
        tick();
        expect(S().status).toBe(W.status.broke);
        expect(shown('stare-ring')).toBe(false);
        // Still lit, it stands. It turned no shoulder and took no step.
        wait(5);
        expect([figure().x, figure().z, figure().steps, figure().state]).toEqual([stood.x, stood.z, stood.steps, 'going']);
        // Looked away from, it goes back to the trees.
        aimAwayFromFigure();
        until(() => !S().night.figures.some((one) => one.id === 0), 15, 'it went back to the trees');
        // (The next of them is out there by now: the woods are not left
        // empty, tests/nightmare-watchers.)
        expect(S().night.figures.map((one) => one.id)).toEqual([1]);
        expect(S().night.darkTime).toBeLessThan(CONFIG.levels.easy.arrivals[1]);
        // AND IT COMES AGAIN, whole.
        until(() => S().night.figures.some((one) => one.id === 0), CONFIG.watch.stare.rest[1] + 2, 'it came again');
        expect(S().night.figures.find((one) => one.id === 0)).toMatchObject({ will: 1, state: 'coming' });
    });

    test('A LOOK NOT KEPT UP IS A LOOK WASTED: let go part way, the ring is gone and it has its will back', async () => {
        await boot({ search: '?seed=47&lesson=off' });
        beginWith('none');
        until(() => S().night.figures.length === 1 && figure().steps >= 3, 45, 'the first of them is walking');
        aimAtFigure();
        wait(0.6);
        expect(figure().will).toBeLessThan(0.9);
        expect(shown('stare-ring')).toBe(true);
        aimAwayFromFigure();
        tick(2);
        expect(shown('stare-ring')).toBe(false);
        wait(CONFIG.watch.stare.recover + 0.2);
        expect(figure().will).toBe(1);
        expect(figure().state).toBe('coming');
    });

    test('catching it is said to a screen reader, and not over and over', async () => {
        // (With staring off, so the light can be left on it while the line
        // empties: one that gives up is said too, and is another test.)
        await boot({ search: '?seed=47&lesson=off&stare=off' });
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
        await boot({ search: '?seed=47&lesson=off' });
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

    // (Begun late in the night, where a local address may begin it, so the
    // small one and the one that knocks are both a second or two away.)
    const late = '?seed=47&clock=3:10';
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

    test('?play=off IS THE NIGHT AS IT WAS BEFORE ANY OF IT: nobody at dusk, all of them alike, nothing to throw, a steady hand and no hand', async () => {
        await boot({ search: '?seed=47&lesson=off&play=off', touch: true });
        expect(S().play).toEqual({
            stare: false, kinds: false, brands: false, tremor: false, hand: false, flares: false, storm: false,
            calls: false, alarms: false, heart: false, shine: false, lean: false, lull: false
        });
        expect(S().figures).toBe(0);
        expect(S().frame.figures).toEqual([]);
        expect(shown('throw-btn')).toBe(false);
        beginWith('none');
        expect(S().figures).toBe(0);
        expect(main.__test__.handView()).toBe(null);
        expect(main.__test__.night().figures.every((one) => one.kind === 'tall' && one.size === 1 && one.state === 'waiting')).toBe(true);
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
        // (Not the owl, which is nobody: tests/nightmare-alarms.)
        await boot({ search: '?seed=47&lesson=off&alarms=off' });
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
        // Steps are behind the seat, where the figure is.
        expect(panners.filter((panner) => panner.positionZ.value > 5).length).toBeGreaterThan(8);
    });

    test('the insects thin as it comes near, and the fire is heard as it burns', async () => {
        await boot({ search: '?seed=47&lesson=off' });
        beginWith('speakers');
        wait(1);
        expect(S().sound.bed.insects).toBeCloseTo(CONFIG.sound.bed.insects.level, 6);
        until(() => S().night.figures.length === 1 && Math.hypot(figure().x, figure().z) < CONFIG.watch.hush.full + 3, 90, 'it came close');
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
        expect(S().view.pitch).toBeCloseTo(CONFIG.qa.home.pitch * DEG, 9);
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
     *  and a half. The view is put on the sky, so the light is on nothing. */
    async function lose(options = {}) {
        await boot({ search: '?seed=47&lesson=off&fuel=0.05', ...options });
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

    test('LOST, AS IT IS STAGED (PRD 4.7): silence, the lights out, a glimpse of it, one knock, black, the card, and TRY AGAIN is a new night', async () => {
        await lose();
        const E = CONFIG.ending.lost;

        // 1. The moment it ends: EVERY SOUND STOPS AT ONCE, the fire's
        //    included, and the picture runs on, lit as it was.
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
        expect(S().sound.live).toBe(0);
        expect(S().sound.bed).toMatchObject({ fire: 0, insects: 0, wind: 0, rain: 0 });
        // Not the long silence of a night that is over: one knock is
        // still to come.
        expect(S().sound).toMatchObject({ over: false, held: false });
        expect(S()).toMatchObject({ lightsOut: false, torchShare: 1 });
        expect(S().loss).toMatchObject({ glimpse: true, out: false, knocked: false });
        const played = S().sound.played;
        // The view is not the visitor's while it goes.
        const view = S().view;
        key('keydown', 'ArrowRight');
        ending(0.3);
        key('keyup', 'ArrowRight');
        expect(S().view.yaw).toBe(view.yaw);
        // And nothing pauses what is already over.
        key('keydown', 'Escape');
        expect(S().phase).toBe('ending');
        expect(shown('pause-card')).toBe(false);
        // Still lit, still silent, for just under a second.
        ending(E.quiet - 0.3 - 0.1);
        expect(S()).toMatchObject({ lightsOut: false, torchShare: 1 });
        // (Every eye there is, alight, for what becomes of them below.)
        main.__test__.watchers().setShine(1);
        expect(Math.max(...S().eyes)).toBe(1);
        expect(S().sound.played).toBe(played);

        // 2. THE LIGHTS GO OUT, the flashlight and the fire both, and the
        //    flashlight's switch is the only thing heard.
        ending(0.2);
        expect(S()).toMatchObject({ lightsOut: true, torchShare: 0 });
        // Nobody's eyes are left shining in that dark.
        expect(S().eyes.every((level) => level === 0)).toBe(true);
        expect(S().loss.out).toBe(true);
        expect(S().sound.played).toBe(played + 1);
        expect(dom.el('veil').classList.contains('is-down')).toBe(false);
        // IN THAT DARK the one that reached the seat is stood in front of
        // the view, at arm's length, and the view tipped up to its face.
        // Neither was seen to move.
        expect(S().view.pitch).toBeCloseTo(E.pitch, 9);
        const [gx, gy, gz] = S().loss.at;
        expect(Math.hypot(gx, gz)).toBeCloseTo(E.range, 9);
        expect(gy).toBe(CONFIG.seat.eyeHeight);
        // In front, a little to the right of the middle: where the beam is.
        const off = Math.atan2(gx, -gz) - S().view.yaw;
        expect(Math.atan2(Math.sin(off), Math.cos(off))).toBeCloseTo(E.aside, 9);
        // Not in the fire.
        expect(Math.hypot(gx - CONFIG.fire.at.x, gz - CONFIG.fire.at.z)).toBeGreaterThan(CONFIG.watch.firePit);

        // 3. THE GLIMPSE: the flashlight back at half its strength, for a
        //    third of a second (a fifth until 2026-12-19). Seen on about
        //    ten frames, on any machine.
        ending(E.glimpse[0] - E.quiet - 0.1 - 0.05);
        expect(S().torchShare).toBe(0);
        let seen = 0;
        for (let i = 0; i < 12; i++) {
            if (S().torchShare === E.dim) {
                seen += 1;
                expect(dom.el('veil').classList.contains('is-down')).toBe(false);
                expect(S().lightsOut).toBe(true);
            }
            step();
        }
        expect(seen).toBeGreaterThanOrEqual(9);
        expect(seen).toBeLessThanOrEqual(12);

        // 4. One knock, close, and then black.
        ending(0.1);
        expect(S().loss.knocked).toBe(true);
        expect(S().sound.played).toBe(played + 2);
        expect(S().torchShare).toBe(0);
        expect(dom.el('veil').classList.contains('is-down')).toBe(true);
        expect(S().phase).toBe('ending');
        // It is black at once: the glimpse does not fade.
        expect(dom.el('veil').style.getPropertyValue('--nm-fade')).toBe('0.05s');

        // 5. The card: how long, from which side, the longest night so far.
        //    Not at once: the black is looked at first. And now the long
        //    silence.
        expect(E.card).toBeGreaterThan(E.black + 1);
        expect([E.quiet, E.glimpse[0], E.glimpse[1], E.knock, E.black, E.card]).toEqual([...[E.quiet, E.glimpse[0], E.glimpse[1], E.knock, E.black, E.card]].sort((x, y) => x - y));
        ending(E.card - E.black - 0.4);
        expect(S().phase).toBe('ending');
        ending(0.5);
        expect(S().phase).toBe('over');
        expect(S().sound).toMatchObject({ over: true });
        // No more was played than the switch and the knock.
        expect(S().sound.played).toBe(played + 2);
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
        // Every light is as a night begins with it.
        expect(S()).toMatchObject({ lightsOut: false, torchShare: 1, loss: null });
        expect(S().sound).toMatchObject({ over: false, held: false });
        expect(S().sound.level).toBe(CONFIG.sound.master);
        expect(dom.el('again-btn').focused).toBe(false);
        // And it only works from the card.
        const time = S().night.time;
        dom.el('again-btn').click();
        tick();
        expect(S().night.time).toBeGreaterThan(time);
    });

    test('A VISITOR WHO ASKS FOR LESS MOTION IS NOT SHOWN THE GLIMPSE: the lights go, the picture fades, and the knock comes in the dark', async () => {
        await lose({ still: true });
        const E = CONFIG.ending.lost;
        expect(S().loss).toMatchObject({ glimpse: false });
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

    test('A STICK STILL BURNING GOES OUT WITH THE REST: in that dark nothing is lit but the glimpse', async () => {
        await boot({ search: '?seed=47&lesson=off&fuel=0.05' });
        beginWith('none');
        aim(0, 0.6);
        const E = CONFIG.ending.lost;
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
        // The silence, with the picture running on as it was: the stick too.
        lights.length = 0;
        ending(E.quiet - 0.2);
        expect(S().lightsOut).toBe(false);
        expect(lights.length).toBeGreaterThan(5);
        expect(lights.every((count) => count === 1)).toBe(true);
        expect(drawn[drawn.length - 1]).toBe(1);
        // The lights go out: every one of them, and its flame with its light.
        ending(0.3);
        expect(S().lightsOut).toBe(true);
        lights.length = 0;
        drawn.length = 0;
        ending(E.card - E.quiet);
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
        wait(0.7);
        expect(S().phase).toBe('over');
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

        await boot({ search: '?seed=47&lesson=off&clock=5:10' });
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
        expect(S().settings).toEqual({ speed: 1.5, invert: true, cues: false, brightness: 1.4, volume: 1, taught: true, metSmall: false, metGiant: false, metKnock: false, metFlare: false });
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
            speed: 1, invert: false, cues: true, brightness: CONFIG.night.brightness.start, volume: 1, taught: false, metSmall: false, metGiant: false, metKnock: false, metFlare: false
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
            speed: 1.8, invert: true, cues: false, brightness: CONFIG.night.brightness.start, volume: 1, taught: true, metSmall: false, metGiant: false, metKnock: false, metFlare: false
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
        until(() => S().notice === W.status.wind, 45, 'the wind was told of');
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
        expect(Math.min(...dips)).toBe(0);
        wait(CONFIG.lesson.noticeFor);
        expect(S().notice).not.toBe(W.status.wind);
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

    test('A LOST NIGHT\'S LAST SECOND HAS NO LIGHTNING IN IT AND NO RED: every light out but the glimpse', async () => {
        await beginIn(3, { empty: false });
        const night = main.__test__.night();
        Object.assign(night.figures[0], { state: 'coming', kind: 'tall', x: 0, z: CONFIG.figure.reach - 0.2, timer: 0, nerve: 0, will: 1 });
        night.phase = 'lost';
        night.caught = { id: night.figures[0].id, at: [0, 1.4, 1] };
        const flash = watch('setFlash');
        const flare = watch('setFlare');
        // A stroke not long fallen goes on fading: it does not hang there.
        main.__test__.stormView().strike({ bearing: 0, side: 1 });
        until(() => S().phase === 'ending', 1, 'the night ended');
        const fading = [];
        for (let i = 0; i < 12; i++) {
            main.frame(1 / 60);
            fading.push(S().storm.level);
        }
        expect(Math.max(...fading)).toBeGreaterThan(0);
        expect(fading[11]).toBeLessThan(Math.max(...fading));
        // And one at its very height as the lights go is gone with them.
        main.__test__.stormView().hold(CONFIG.lightning.attackSeconds, { bearing: 0, side: 1 });
        step();
        expect(S().storm.level).toBeGreaterThan(0.9);
        until(() => S().lightsOut, 5, 'the lights went');
        step();
        expect(flash[flash.length - 1][0]).toBe(0);
        expect(flare[flare.length - 1][0]).toBe(0);
        expect(S().storm.level).toBe(0);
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
        expect(S().endedFor).toBe(CONFIG.ending.won.rise);
        key('keydown', 'Space');
        wait(1);
        key('keyup', 'Space');
        expect(shown('end-card')).toBe(false);
    });

    test('?ending=lost&hold STAYS ON WHAT IS THERE IN THE DARK', async () => {
        await boot({ search: '?seed=47&ending=lost&hold', storage: taught });
        beginWith('none');
        until(() => S().phase === 'ending', 160, 'one of them came in');
        wait(CONFIG.ending.lost.card + 2);
        expect(S().phase).toBe('ending');
        expect(S().lightsOut).toBe(true);
        const [from, till] = CONFIG.ending.lost.glimpse;
        expect(S().endedFor).toBeGreaterThan(from);
        expect(S().endedFor).toBeLessThan(till);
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
        expect(main.__test__.night().figures.every((one) => one.kind === 'tall' && one.size === 1)).toBe(true);
    });

    test('THE GLIMPSE IS AIMED AT THE ONE THAT CAME: a small one\'s face is level with the eye, the tallest one\'s a long way up, and each is stood where its size puts it', async () => {
        const E = CONFIG.ending.lost;
        for (const kind of ['small', 'tall', 'giant']) {
            await begin({ how: 'none' });
            const night = main.__test__.night();
            const one = stand(0, CONFIG.figure.reach - 0.2, 0, { kind, size: K[kind].size });
            night.figures = [one];
            night.phase = 'lost';
            night.caught = { id: one.id, at: [0, 1.4, 1] };
            // Looking away from the fire and the woodpile.
            aim(-110 * DEG, 0);
            until(() => S().phase === 'ending', 1, 'the night ended');
            until(() => S().lightsOut, 3, 'the lights went');
            const want = finale.glimpseAim(K[kind].size, CONFIG);
            expect(`${kind}: ${S().view.pitch.toFixed(6)}`).toBe(`${kind}: ${want.pitch.toFixed(6)}`);
            const [gx, , gz] = S().loss.at;
            expect(Math.hypot(gx, gz)).toBeCloseTo(want.range, 9);
            main.__test__.dispose();
            dom.uninstall();
            dom = null;
        }
        // They are not one angle: that was the fault.
        const pitch = (kind) => finale.glimpseAim(K[kind].size, CONFIG).pitch;
        expect(pitch('small')).toBeLessThan(pitch('tall') - 20 * DEG);
        expect(pitch('giant')).toBeGreaterThan(pitch('tall'));
        expect(pitch('tall')).toBe(E.pitch);
    });
});
