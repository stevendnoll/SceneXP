// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The lesson (www/nightmare/js/lesson.js, PRD 4.2 and 4.3): one line at a
 * time, each gone when what it asked for is done, in an order that cannot
 * strand anybody.
 *
 * IT IS GIVEN IN THE DARK (2026-12-20, evening). Steve: "We need to optimize
 * the game for people with no attention span." Until then a first night
 * began with a dusk as long as two lines took, with nothing in the woods,
 * and the night waited on the lesson. Now the night waits on nothing, and
 * each line is said where it is first true.
 */
const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const L = await import('../www/nightmare/js/lesson.js');

const T = C.lesson;
const W = C.words;
const DT = 1 / 60;
const desktop = { mobile: false, canLock: true, locked: true };
const phone = { mobile: true, canLock: false, locked: false };
const STEPS = ['look', 'listen', 'rule', 'press', 'leaves', 'glow', 'burn', 'feed', 'throw', 'done'];
/** Run `seconds` of the same facts. */
const run = (lesson, facts, seconds) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) L.stepLesson(lesson, { turned: 0, held: false, events: [], ...facts }, DT, T);
    return lesson;
};
const once = (lesson, facts) => L.stepLesson(lesson, { turned: 0, held: false, events: [], ...facts }, DT, T);
const at = (step) => ({ ...L.createLesson(), step });

describe('the order', () => {
    test('look, listen, the rule, how to burn one, that it comes back, the two about the fire, how to feed it, and the stick', () => {
        const lesson = L.createLesson();
        const seen = [];
        const note = () => { if (seen[seen.length - 1] !== lesson.step) seen.push(lesson.step); };
        note();
        once(lesson, { turned: T.turn + 0.1 }); note();
        // It is found, and held.
        once(lesson, { held: true }); note();
        // The flashlight falters, it comes, and the light is steady again.
        once(lesson, { held: true, events: [{ type: 'steady' }] }); note();
        // It goes up.
        once(lesson, { events: [{ type: 'burst' }] }); note();
        run(lesson, {}, T.lineFor + 0.1); note();
        run(lesson, {}, T.lineFor + 0.1); note();
        run(lesson, {}, T.lineFor + 0.1); note();
        once(lesson, { events: [{ type: 'fed' }] }); note();
        once(lesson, { events: [{ type: 'thrown' }] }); note();
        expect(seen).toEqual(STEPS);
    });

    test('each line is the lesson\'s own, and there is one at a time', () => {
        const line = (step, device = desktop) => L.promptFor(at(step), device, W);
        expect(line('look')).toBe(W.look.locked);
        expect(line('listen')).toBe(W.listen);
        expect(line('rule')).toBe(W.rule);
        expect(line('press')).toBe(W.press.desktop);
        expect(line('leaves')).toBe(W.leaves);
        expect(line('glow')).toBe(W.glow);
        expect(line('burn')).toBe(W.burn);
        expect(line('feed')).toBe(W.feed.desktop);
        expect(line('throw')).toBe(W.throw.desktop);
        expect(line('done')).toBe('');
        // No two steps say the same thing, and every one but the last says
        // something.
        const said = STEPS.slice(0, -1).map((step) => line(step));
        expect(new Set(said).size).toBe(said.length);
        for (const words of said) expect(words.length).toBeGreaterThan(10);
    });

    test('THE NIGHT WAITS FOR NONE OF IT: the lesson holds nothing of the night back, not its fall and not what the light can do', () => {
        // It held both until 2026-12-20's evening: the night could not fall
        // until a log was on, and the flashlight wore nothing down until
        // its line. A visitor stood in the dusk for half a minute.
        const lesson = L.createLesson();
        expect(Object.keys(lesson).sort()).toEqual(['age', 'heldFor', 'step']);
        run(lesson, {}, 2);
        expect(Object.keys(lesson).sort()).toEqual(['age', 'heldFor', 'step']);
        // Nothing in the dusk is asked for: its first line is how to look,
        // and feeding the fire is the eighth thing said, not the second.
        expect(STEPS.indexOf('feed')).toBeGreaterThan(STEPS.indexOf('press'));
        expect(STEPS.indexOf('feed')).toBeGreaterThan(STEPS.indexOf('burn'));
        // And said from the first moment to the last with nothing done at
        // all, it is over in well under a night.
        const whole = T.lookFor + T.listenFor + 3 * T.lineFor + T.feedFor + T.throwFor;
        expect(whole).toBeLessThan(C.levels.easy.dark * 0.5);
        run(lesson, {}, whole + 1);
        expect(lesson.step).toBe('done');
    });

    test('WHAT TO DO ABOUT ONE COMES RIGHT AFTER THE RULE, and the fire is explained in the quiet after the first of them has gone up', () => {
        // The first of them is burned before anything is said about wood.
        const lesson = at('rule');
        once(lesson, { held: true, events: [{ type: 'steady' }] });
        expect(lesson.step).toBe('press');
        expect(L.promptFor(lesson, desktop, W)).toMatch(/^Now burn it\./);
        once(lesson, { events: [{ type: 'burst' }] });
        expect(lesson.step).toBe('leaves');
        expect(W.leaves).toMatch(/^It will come back\./);
        expect(W.leaves).toMatch(/Listen for the leaves/);
    });

    test('a night with no burning or no sticks in it is not taught them', () => {
        const none = at('rule');
        once(none, { held: true, stare: false, events: [{ type: 'steady' }] });
        expect(none.step).toBe('leaves');
        // (And one that reads the rule to its end without that goes the same way.)
        const read = at('rule');
        run(read, { held: true, stare: false }, T.ruleFor + 0.1);
        expect(read.step).toBe('leaves');
        const sticks = at('feed');
        once(sticks, { brands: false, events: [{ type: 'fed' }] });
        expect(sticks.step).toBe('done');
        const with_ = at('feed');
        once(with_, { events: [{ type: 'fed' }] });
        expect(with_.step).toBe('throw');
    });

    test('the fire\'s two lines say the three things a visitor has to know about it', () => {
        // That it stops them, that it does so on every side, that it
        // shrinks, and what to do about it.
        expect(W.glow).toMatch(/fire stops them/);
        expect(W.glow).toMatch(/on any side/);
        expect(W.burn).toMatch(/burns down/);
        expect(W.burn).toMatch(/shrinks/);
        expect(W.burn).toMatch(/Keep it fed/);
        // And when it happens, the eye is told what it means, not only that it happened.
        expect(W.status.low).toMatch(/^Your fire is low\. .*closer\.$/);
        expect(W.status.out).toMatch(/^Your fire is out\. Only your flashlight/);
    });
});

describe('nobody is stranded', () => {
    test('a visitor who never turns is told to listen anyway, and one who never finds it is told the rest', () => {
        const lesson = L.createLesson();
        run(lesson, {}, T.lookFor - 0.2);
        expect(lesson.step).toBe('look');
        run(lesson, {}, 0.4);
        expect(lesson.step).toBe('listen');
        run(lesson, {}, T.listenFor - 0.2);
        expect(lesson.step).toBe('listen');
        run(lesson, {}, 0.4);
        expect(lesson.step).toBe('leaves');
    });

    test('a little turning is not learning to look: a fifth of a turn is', () => {
        const little = L.createLesson();
        once(little, { turned: T.turn - 0.05 });
        expect(little.step).toBe('look');
        const enough = L.createLesson();
        once(enough, { turned: T.turn + 0.05 });
        expect(enough.step).toBe('listen');
        // More than a glance, and less than half way round: the first of
        // them is no more than seventy-two degrees off the middle of the
        // view (config `watch.beside`), so that much turning finds it.
        expect(T.turn).toBeGreaterThan(0.5);
        expect(T.turn).toBeLessThanOrEqual(C.watch.beside[1]);
    });

    test('found before anything was said, the rule is said at once', () => {
        const lesson = L.createLesson();
        once(lesson, { held: true });
        expect(lesson.step).toBe('rule');
        const heard = at('listen');
        once(heard, { held: true });
        expect(heard.step).toBe('rule');
    });

    test('BURNED BEFORE IT WAS EXPLAINED, by a visitor who knew how: the lines about doing it are not said', () => {
        for (const step of ['listen', 'rule', 'press']) {
            const lesson = at(step);
            once(lesson, { events: [{ type: 'burst' }] });
            expect(lesson.step).toBe('leaves');
        }
        // (Not while they are still being shown how to look: one burned
        // then was burned by a stick, or by somebody who needs no lesson.)
        const looking = L.createLesson();
        once(looking, { events: [{ type: 'burst' }] });
        expect(looking.step).toBe('look');
    });

    test('THE RULE IS READ, and then it gives way: when the flashlight has steadied, or after long enough of holding one, or of anything', () => {
        // The flashlight faltered, and is steady again.
        const shown = at('rule');
        run(shown, { held: true }, 0.5);
        expect(shown.step).toBe('rule');
        once(shown, { held: true, events: [{ type: 'steady' }] });
        expect(shown.step).toBe('press');
        // Held, on a night with no faltering.
        const held = at('rule');
        run(held, { held: true }, T.ruleFor - 0.2);
        expect(held.step).toBe('rule');
        run(held, { held: true }, 0.4);
        expect(held.step).toBe('press');
        // Found and lost again: only the holding counts toward that...
        const lost = at('rule');
        run(lost, { held: false }, T.ruleFor + 1);
        expect(lost.step).toBe('rule');
        expect(lost.heldFor).toBe(0);
        // ...and nobody is held at a line for ever.
        run(lost, { held: false }, T.lastFor - T.ruleFor - 1 + 0.2);
        expect(lost.step).toBe('press');
        expect(T.lastFor).toBeGreaterThan(T.ruleFor);
    });

    test('one that is never burned, a fire never fed and a stick never thrown each give way in time', () => {
        const press = at('press');
        run(press, { held: true }, T.pressFor - 0.2);
        expect(press.step).toBe('press');
        run(press, { held: true }, 0.4);
        expect(press.step).toBe('leaves');
        for (const [step, next] of [['leaves', 'glow'], ['glow', 'burn'], ['burn', 'feed']]) {
            const lesson = at(step);
            run(lesson, {}, T.lineFor - 0.2);
            expect(lesson.step).toBe(step);
            run(lesson, {}, 0.4);
            expect(lesson.step).toBe(next);
        }
        const feed = at('feed');
        run(feed, {}, T.feedFor - 0.2);
        expect(feed.step).toBe('feed');
        run(feed, {}, 0.4);
        expect(feed.step).toBe('throw');
        const stick = at('throw');
        run(stick, {}, T.throwFor - 0.2);
        expect(stick.step).toBe('throw');
        run(stick, {}, 0.4);
        expect(stick.step).toBe('done');
        // Each line is up long enough to be read.
        for (const seconds of [T.lineFor, T.ruleFor]) expect(seconds).toBeGreaterThanOrEqual(2.5);
    });

    test('a visitor who has had it gets none of it', () => {
        const lesson = L.createLesson({ skip: true });
        expect(lesson.step).toBe('done');
        expect(L.promptFor(lesson, desktop, W)).toBe('');
        run(lesson, { held: true, turned: 9, events: [{ type: 'steady' }, { type: 'burst' }, { type: 'fed' }] }, 1);
        expect(lesson.step).toBe('done');
        expect(lesson.age).toBe(0);
    });

    test('a step that is not one of the lesson\'s says nothing and goes nowhere', () => {
        const lesson = at('fall');
        expect(L.promptFor(lesson, desktop, W)).toBe('');
        run(lesson, { held: true, turned: 9, events: [{ type: 'burst' }] }, 1);
        expect(lesson.step).toBe('fall');
    });
});

describe('the words are for what is in the visitor\'s hand', () => {
    test('looking: a finger, a mouse that is theirs, a mouse that could be, or the keys alone', () => {
        const lesson = L.createLesson();
        expect(L.promptFor(lesson, phone, W)).toBe(W.look.touch);
        expect(L.promptFor(lesson, { mobile: false, canLock: true, locked: true }, W)).toBe(W.look.locked);
        expect(L.promptFor(lesson, { mobile: false, canLock: true, locked: false }, W)).toBe(W.look.lockable);
        expect(L.promptFor(lesson, { mobile: false, canLock: false, locked: false }, W)).toBe(W.look.keys);
        expect(W.look.touch).toMatch(/^Drag/);
        expect(W.look.lockable).toMatch(/arrow keys/);
    });

    test('BURNING ONE: the fire button on a phone, Space or the mouse on a desktop, and in both the light has to be on it', () => {
        expect(L.promptFor(at('press'), phone, W)).toBe(W.press.touch);
        expect(L.promptFor(at('press'), desktop, W)).toBe(W.press.desktop);
        expect(W.press.touch).toMatch(/hold the fire button/);
        expect(W.press.desktop).toMatch(/hold Space or the mouse button/);
        for (const words of [W.press.touch, W.press.desktop]) expect(words).toMatch(/^Now burn it\. Keep your light on it and hold/);
    });

    test('feeding: a button on a phone, Space or the mouse on a desktop', () => {
        expect(L.promptFor(at('feed'), phone, W)).toMatch(/hold the fire button/);
        expect(L.promptFor(at('feed'), desktop, W)).toMatch(/hold Space or the mouse button/);
        for (const words of [W.feed.touch, W.feed.desktop]) expect(words).toMatch(/^Face your fire and hold/);
    });

    test('the stick: a button on a phone, a key or the right button on a desktop, and what it does to one it is thrown at', () => {
        expect(L.promptFor(at('throw'), phone, W)).toBe(W.throw.touch);
        expect(L.promptFor(at('throw'), desktop, W)).toBe(W.throw.desktop);
        expect(W.throw.touch).toMatch(/^Tap Throw/);
        expect(W.throw.desktop).toMatch(/^Press E or right-click/);
        for (const words of [W.throw.touch, W.throw.desktop]) expect(words).toMatch(/it burns it\.$/);
    });

    test('A HOLD MADE OFF THE FIRE IS ANSWERED, while feeding is what is being taught', () => {
        // Steve, 2026-12-13: "nothing happens when I hold or click." The
        // line did not change and nothing else did either.
        expect(L.promptFor(at('feed'), desktop, W, { missed: true })).toBe(W.feed.aim);
        expect(L.promptFor(at('feed'), phone, W, { missed: true })).toBe(W.feed.aim);
        expect(L.promptFor(at('feed'), desktop, W, { missed: false })).toBe(W.feed.desktop);
        // It is the feeding lesson's line and no other step's: a hold on
        // the dark, or on one of them, is not corrected.
        for (const step of STEPS.filter((one) => one !== 'feed')) {
            expect(L.promptFor(at(step), desktop, W, { missed: true })).toBe(L.promptFor(at(step), desktop, W));
        }
    });
});
