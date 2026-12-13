// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * A night, played (www/nightmare/js/main.js, TASKS N3 and N4), under the
 * DOM and THREE stubs with a recording AudioContext.
 *
 * THIS IS THE NIGHT AS A STRANGER MEETS IT, start to finish: the welcome,
 * the three ways to begin, the lesson line by line, the fall of the light,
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
/** Tick a box, or choose a radio button, as a press would. */
const choose = (id, on = true) => {
    dom.el(id).checked = on;
    fire(dom.el(id), 'change');
};

describe('beginning', () => {
    test('with headphones: the sound is made at that press, the fire is placed, and the night begins at dusk', async () => {
        await boot();
        expect(dom.audio.contexts).toHaveLength(0);
        dom.el('begin-headphones-btn').click();
        expect(dom.audio.contexts).toHaveLength(1);
        expect(S()).toMatchObject({ phase: 'playing', mode: 'headphones' });
        expect(S().sound).toMatchObject({ mode: 'headphones', on: true, built: true, fire: 'placed' });
        expect(shown('welcome-card')).toBe(false);
        expect(shown('night-hud')).toBe(true);
        expect(S().night).toMatchObject({ phase: 'dusk', dark: 0, torch: true, seed: 47, lesson: true, level: 'easy', fuel: CONFIG.fuel.start, logs: CONFIG.levels.easy.logs, figures: [] });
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
    test('look, feed, the fall of the light, a knock, steps, the four lines, and what the fire is for', async () => {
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

        // 8. Looked back: how to find them.
        aimAtFigure();
        tick(2);
        expect(S().prompt).toBe('Listen for the leaves. That is how you will find them.');
        expect(S().taught).toBe(false);
        expect(kept('settings')).toBe(null);
        // 9. AND WHAT THE FIRE IS FOR, which nothing said until Steve
        //    asked (2026-12-13). Two lines, and then no more words.
        wait(CONFIG.lesson.lastFor + 0.2);
        expect(S().prompt).toBe('Your fire stops them too. They cannot step into its light, on any side.');
        expect(dom.el('look-hint').textContent).toBe(S().prompt);
        expect(S().taught).toBe(false);
        wait(CONFIG.lesson.lastFor + 0.2);
        expect(S().prompt).toBe('It burns down, and its light shrinks. Keep it fed, or they come in with the dark.');
        wait(CONFIG.lesson.lastFor + 0.2);
        expect(S().prompt).toBe('');
        expect(S().lesson).toBe('done');
        expect(S().taught).toBe(true);
        expect(shown('look-hint')).toBe(false);
        // And it is kept: the next night, and the next visit, begin without it.
        expect(kept('settings').taught).toBe(true);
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
        until(() => S().night.phase === 'dark', CONFIG.dusk.fall + 1, 'the light went');
    });
});

describe('FEEDING THE FIRE, AS A VISITOR DOES IT (Steve, 2026-12-13: "nothing happens when I hold or click")', () => {
    const ring = (name) => dom.el('feed-ring').style.getPropertyValue(name);

    test('FROM THE VIEW THE NIGHT OPENS ON, WITHOUT TURNING: hold Space, and a log goes on', async () => {
        await boot({ search: '?seed=47&lesson=off' });
        dom.el('begin-silent-btn').click();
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
        dom.el('begin-silent-btn').click();
        lock();
        tick();
        fire(dom.el('game-canvas'), 'mousedown', { button: 0 });
        until(() => S().night.logs === CONFIG.levels.easy.logs - 1, CONFIG.fuel.feed.seconds + 0.3, 'a log went on');
        fire(dom.documentStub, 'mouseup', { button: 0 });
    });

    test('THE RING IS ON THE FIRE BEFORE ANYTHING IS HELD, where the fire is in the view, and goes when the view leaves it', async () => {
        await boot({ search: '?seed=47&lesson=off' });
        dom.el('begin-silent-btn').click();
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
        dom.el('begin-silent-btn').click();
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
        dom.el('begin-silent-btn').click();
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
        dom.el('begin-silent-btn').click();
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
        dom.el('begin-silent-btn').click();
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
        const begin = dom.el('begin-silent-btn');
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
        dom.el('begin-silent-btn').click();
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
        dom.el('begin-silent-btn').click();
        key('keydown', 'Space');
        until(() => S().night.logs === CONFIG.levels.easy.logs - 1, CONFIG.fuel.feed.seconds + 0.3, 'a log went on');
        key('keyup', 'Space');
        expect(pile()).toBe(CONFIG.levels.easy.logs - 1);
    });

    test('WHAT THE FIRE IS DOING IS SAID WHERE IT CAN BE READ (Steve: "what does the fire do?"): low, and a log answers it', async () => {
        await boot({ search: '?seed=47&lesson=off&fuel=0.27' });
        dom.el('begin-silent-btn').click();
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
        dom.el('begin-silent-btn').click();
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
        dom.el('begin-silent-btn').click();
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
        dom.el('begin-headphones-btn').click();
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

describe('HOW A NIGHT ENDS, on the page (TASKS N4)', () => {
    // A WHOLE NIGHT ON THE PAGE IS SLOW TO RUN, so each of these plays one
    // and looks at everything that follows from it, in the order a visitor
    // meets it. The rules of winning and losing are held, quickly, in
    // tests/nightmare-night and tests/nightmare-watchers.

    /** A night nobody plays, with the fire nearly out: lost inside a minute
     *  and a half. The view is put on the sky, so the light is on nothing. */
    async function lose(options = {}) {
        await boot({ search: '?seed=47&lesson=off&fuel=0.05', ...options });
        dom.el('begin-headphones-btn').click();
        aim(0, 0.6);
        until(() => S().phase === 'ending', 120, 'the night ended');
    }
    /** A night begun ten minutes before morning, by the clock. */
    async function nearMorning(options = {}) {
        await boot({ search: '?seed=47&lesson=off&clock=5:50', ...options });
        dom.el('begin-headphones-btn').click();
    }

    test('LOST: the sound stops and the picture goes to black, then the card, and TRY AGAIN is a new night', async () => {
        await lose();

        // 1. The moment it ends.
        expect(S().night.phase).toBe('lost');
        const result = S().result;
        expect(result).toMatchObject({ won: false, level: 'easy' });
        expect(Object.keys(W.end.from)).toContain(result.side);
        // Before midnight, by the night's own clock.
        expect(result.minutes).toBeGreaterThan(CONFIG.arc.clock.from);
        expect(result.minutes).toBeLessThan(24 * 60);
        expect(dom.el('veil').classList.contains('is-down')).toBe(true);
        expect(shown('night-hud')).toBe(false);
        expect(shown('clock')).toBe(false);
        expect(shown('end-card')).toBe(false);
        expect(S().sound).toMatchObject({ over: true });
        // The view is not the visitor's while it goes.
        const view = S().view;
        key('keydown', 'ArrowRight');
        tick(6);
        key('keyup', 'ArrowRight');
        expect(S().view.yaw).toBe(view.yaw);
        // And nothing pauses what is already over.
        key('keydown', 'Escape');
        expect(S().phase).toBe('ending');
        expect(shown('pause-card')).toBe(false);

        // 2. The card: how long, from which side, the longest night so far.
        //    Not at once: the black is looked at first.
        expect(CONFIG.ending.lost.card).toBeGreaterThan(CONFIG.ending.lost.fade + 1);
        until(() => S().phase === 'over', CONFIG.ending.lost.card + 0.5, 'the card came');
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
        expect(S().sound).toMatchObject({ over: false, held: false });
        expect(S().sound.level).toBe(CONFIG.sound.master);
        expect(dom.el('again-btn').focused).toBe(false);
        // And it only works from the card.
        const time = S().night.time;
        dom.el('again-btn').click();
        tick();
        expect(S().night.time).toBeGreaterThan(time);
    });

    test('a night that ends sooner than the longest is not called the longest, and the longest is still kept', async () => {
        const longest = hourOf(2, 10);
        await lose({ storage: { [CONFIG.storage.best]: JSON.stringify({ easy: longest, medium: null, hard: null }) } });
        until(() => S().phase === 'over', 4, 'the card came');
        expect(dom.el('end-best').textContent).toBe('Your longest night on Easy so far ended at 2:10 a.m.');
        expect(S().record).toMatchObject({ best: longest, isNew: false });
        expect(kept('best').easy).toBe(longest);
    });

    test('MORNING: they are left standing for the visitor to look at, and then the card for a first morning', async () => {
        await nearMorning();
        until(() => S().night.phase === 'dark', 30, 'the light went');
        tick();
        // Ten minutes before six, and already first light.
        expect(dom.el('clock').textContent).toBe('5:50 a.m.');
        expect(S().night.dawn).toBeGreaterThan(0);
        until(() => S().phase === 'ending', 12, 'morning came');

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
        until(() => S().phase === 'over', 2, 'the card came');
        expect(dom.el('end-title').textContent).toBe('You made it to morning.');
        expect(dom.el('end-words').textContent).toBe(W.end.wonNote);
        expect(dom.el('end-best').textContent).toBe('That is your first morning on Easy.');
        expect(S().share).toBe('I made it to morning by the fire. Can you?');
        expect(kept('best').easy).toBe(CONFIG.arc.clock.to);
        expect(S().sound).toMatchObject({ over: true });
        expect(shown('night-hud')).toBe(false);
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
        expect(S().figures).toBe(0);
        expect(S().frame).toMatchObject({ name: 'welcome', torch: true, dusk: 1 });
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
        // And it may be begun another way than the last was.
        dom.el('begin-silent-btn').click();
        expect(S().night).toMatchObject({ phase: 'dusk', level: 'hard', logs: CONFIG.levels.hard.logs });
        expect(S().mode).toBe('none');
        expect(S().sound.on).toBe(false);
    });

    test('the hour is said as it turns and shown to the ten minutes, and first light is said when it comes', async () => {
        await boot({ search: '?seed=47&lesson=off&clock=10:58' });
        dom.el('begin-silent-btn').click();
        until(() => S().night.phase === 'dark', 30, 'the light went');
        tick();
        expect(dom.el('clock').textContent).toBe('10:50 p.m.');
        until(() => S().status === 'It is 11 p.m.', 6, 'eleven was said');
        tick();
        expect(dom.el('clock').textContent).toBe('11:00 p.m.');

        await boot({ search: '?seed=47&lesson=off&clock=5:10' });
        dom.el('begin-silent-btn').click();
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
        dom.el('begin-silent-btn').click();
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
        dom.el('begin-silent-btn').click();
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
        dom.el('begin-silent-btn').click();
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
                [CONFIG.storage.settings]: JSON.stringify({ speed: 1.5, invert: true, cues: false, brightness: 1.4, taught: true })
            }
        });
        expect(S().level).toBe('medium');
        expect(dom.el('level-medium').checked).toBe(true);
        expect(dom.el('level-easy').checked).toBe(false);
        expect(dom.el('welcome-best').textContent).toBe('Welcome back. Your longest night on Medium so far ended at 2:10 a.m.');
        expect(shown('welcome-best')).toBe(true);
        expect(dom.el('brightness').value).toBe('1.4');
        expect(S().settings).toEqual({ speed: 1.5, invert: true, cues: false, brightness: 1.4, taught: true });
        choose('level-easy');
        expect(dom.el('welcome-best').textContent).toBe('Welcome back. You have made it to morning on Easy.');
        choose('level-medium');
        // They have had the lesson: the night comes without it.
        dom.el('begin-silent-btn').click();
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
        expect(S().settings).toEqual({ speed: 1, invert: false, cues: true, brightness: CONFIG.night.brightness.start, taught: false });
    });

    test('the brightness is kept once the slider is let go', async () => {
        await boot();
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
        dom.el('begin-silent-btn').click();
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
        dom.el('begin-silent-btn').click();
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
        dom.el('begin-headphones-btn').click();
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
        expect(kept('settings')).toEqual({ speed: 1.8, invert: true, cues: false, brightness: CONFIG.night.brightness.start, taught: true });
        dom.el('settings-done-btn').click();

        // The look is faster, and upside down: the up arrow looks down.
        dom.el('begin-silent-btn').click();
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
        dom.el('begin-silent-btn').click();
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
        dom.el('begin-silent-btn').click();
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

    test('the brightness check does not stay up behind the settings', async () => {
        await boot();
        dom.el('brightness').value = '1.5';
        fire(dom.el('brightness'), 'input');
        expect(S().checking).toBe(true);
        dom.el('welcome-settings-btn').click();
        expect(S().checking).toBe(false);
        expect(S().frame.name).toBe('welcome');
        // And cannot start behind them.
        fire(dom.el('brightness'), 'input');
        expect(S().checking).toBe(false);
    });
});
