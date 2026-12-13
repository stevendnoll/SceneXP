// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The lesson (www/nightmare/js/lesson.js, PRD 4.2 and 4.3): one line at a
 * time, each gone when what it asked for is done, in an order that cannot
 * strand anybody.
 */
const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const L = await import('../www/nightmare/js/lesson.js');

const T = C.lesson;
const W = C.words;
const DT = 1 / 60;
const desktop = { mobile: false, canLock: true, locked: true };
const step = { type: 'step' };
/** Run `seconds` of the same facts. */
const run = (lesson, facts, seconds) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) L.stepLesson(lesson, { turned: 0, held: false, events: [], ...facts }, DT, T);
    return lesson;
};
const once = (lesson, facts) => L.stepLesson(lesson, { turned: 0, held: false, events: [], ...facts }, DT, T);

describe('the order', () => {
    test('look, feed, the fall of night, the four lines, and then the two about the fire', () => {
        const lesson = L.createLesson();
        const seen = [];
        const note = () => { if (seen[seen.length - 1] !== lesson.step) seen.push(lesson.step); };
        note();
        once(lesson, { turned: T.turn + 0.1 }); note();
        expect(lesson.nightfall).toBe(false);
        once(lesson, { events: [{ type: 'fed' }] }); note();
        expect(lesson.nightfall).toBe(true);
        once(lesson, { events: [{ type: 'dark' }] }); note();
        once(lesson, { events: [step] }); note();
        once(lesson, { held: true }); note();
        run(lesson, { held: true }, T.ruleFor + 0.1); note();
        once(lesson, { events: [step] }); note();
        once(lesson, { events: [step] }); note();
        once(lesson, { held: true }); note();
        run(lesson, {}, T.lastFor + 0.1); note();
        run(lesson, {}, T.lastFor + 0.1); note();
        run(lesson, {}, T.lastFor + 0.1); note();
        expect(seen).toEqual(['look', 'feed', 'fall', 'wait', 'listen', 'rule', 'away', 'back', 'leaves', 'glow', 'burn', 'done']);
    });

    test('each line is the PRD\'s, and there is one at a time', () => {
        const lesson = L.createLesson();
        const line = () => L.promptFor(lesson, desktop, W);
        expect(line()).toBe(W.look.locked);
        once(lesson, { turned: 9 });
        expect(line()).toBe(W.feed.desktop);
        once(lesson, { events: [{ type: 'fed' }] });
        // Nothing is said while the light goes, or in the dark before a sound.
        expect(line()).toBe('');
        once(lesson, { events: [{ type: 'dark' }] });
        expect(line()).toBe('');
        once(lesson, { events: [step] });
        expect(line()).toBe(W.listen);
        once(lesson, { held: true });
        expect(line()).toBe('It cannot move while your light is on it.');
        run(lesson, { held: true }, T.ruleFor + 0.1);
        expect(line()).toBe('Now look away.');
        once(lesson, { events: [step, step] });
        expect(line()).toBe('Look back.');
        once(lesson, { held: true });
        expect(line()).toBe('Listen for the leaves. That is how you will find them.');
        // WHAT THE FIRE IS FOR (Steve, 2026-12-13: "what does the fire do?
        // What happens if the fire goes out?"). Nothing said it before.
        run(lesson, {}, T.lastFor + 0.1);
        expect(line()).toBe('Your fire stops them too. They cannot step into its light, on any side.');
        // Each stays its whole time, and no longer.
        run(lesson, {}, T.lastFor - 0.3);
        expect(lesson.step).toBe('glow');
        run(lesson, {}, 0.4);
        expect(line()).toBe('It burns down, and its light shrinks. Keep it fed, or they come in with the dark.');
        run(lesson, {}, T.lastFor + 0.1);
        expect(line()).toBe('');
        expect(lesson.step).toBe('done');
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
    test('a visitor who never turns is moved on to the fire, and one who never feeds it gets the night anyway', () => {
        const lesson = L.createLesson();
        run(lesson, {}, T.lookFor - 1);
        expect(lesson.step).toBe('look');
        run(lesson, {}, 1.1);
        expect(lesson.step).toBe('feed');
        run(lesson, {}, T.feedFor - 1);
        expect(lesson.nightfall).toBe(false);
        run(lesson, {}, 1.1);
        expect(lesson.step).toBe('fall');
        expect(lesson.nightfall).toBe(true);
    });

    test('a little turning is not learning to look: half a turn is', () => {
        const lesson = L.createLesson();
        once(lesson, { turned: 1 });
        expect(lesson.step).toBe('look');
        once(lesson, { turned: T.turn - 0.01 });
        expect(lesson.step).toBe('look');
        once(lesson, { turned: T.turn });
        expect(lesson.step).toBe('feed');
        // Half way round, which is far enough to have looked behind. (It
        // was three quarters, and dusk was too long: see the config.)
        expect(T.turn).toBeGreaterThan(Math.PI * 0.9);
        expect(T.turn).toBeLessThan(Math.PI * 1.2);
    });

    test('a night that falls without the lesson\'s say-so still moves it on', () => {
        const lesson = L.createLesson();
        once(lesson, { events: [{ type: 'nightfall' }] });
        expect(lesson.nightfall).toBe(true);
    });

    test('found before it was heard, the rule is said at once', () => {
        const lesson = { ...L.createLesson(), step: 'wait' };
        once(lesson, { held: true });
        expect(lesson.step).toBe('rule');
    });

    test('a visitor who looks away before being told to is simply a line ahead', () => {
        const lesson = { ...L.createLesson(), step: 'rule' };
        run(lesson, { held: true }, T.ruleFor / 2);
        expect(lesson.step).toBe('rule');
        once(lesson, { events: [step] });
        expect(lesson.step).toBe('rule');
        once(lesson, { events: [step] });
        expect(lesson.step).toBe('back');
    });

    test('the rule\'s line stays for as long as the light does, and "look back" waits for real steps', () => {
        const lesson = { ...L.createLesson(), step: 'rule' };
        // Held in bits: only holding counts.
        run(lesson, { held: true }, T.ruleFor - 0.5);
        run(lesson, { held: false }, 5);
        expect(lesson.step).toBe('rule');
        run(lesson, { held: true }, 0.6);
        expect(lesson.step).toBe('away');
        // Still holding it: no steps, no next line, however long.
        run(lesson, { held: true }, 30);
        expect(lesson.step).toBe('away');
        // One step, then caught again, then one more: that is not two unwatched.
        once(lesson, { events: [step] });
        once(lesson, { held: true });
        once(lesson, { events: [step] });
        expect(lesson.step).toBe('away');
        once(lesson, { events: [step] });
        expect(lesson.step).toBe('back');
        // And "look back" stays until they do.
        run(lesson, { events: [step] }, 10);
        expect(lesson.step).toBe('back');
    });

    test('a visitor who has had it gets none of it, and the night straight away', () => {
        const lesson = L.createLesson({ skip: true });
        expect(lesson.step).toBe('done');
        expect(lesson.nightfall).toBe(true);
        run(lesson, { held: true, turned: 99, events: [step] }, 5);
        expect(lesson.step).toBe('done');
        expect(L.promptFor(lesson, desktop, W)).toBe('');
    });
});

describe('the words are for what is in the visitor\'s hand', () => {
    test('looking: a finger, a mouse that is theirs, a mouse that could be, or the keys alone', () => {
        const lesson = L.createLesson();
        expect(L.promptFor(lesson, { mobile: true, canLock: false, locked: false }, W)).toBe(W.look.touch);
        expect(L.promptFor(lesson, { mobile: false, canLock: true, locked: true }, W)).toBe(W.look.locked);
        expect(L.promptFor(lesson, { mobile: false, canLock: true, locked: false }, W)).toBe(W.look.lockable);
        expect(L.promptFor(lesson, { mobile: false, canLock: false, locked: false }, W)).toBe(W.look.keys);
        expect(W.look.touch).toMatch(/^Drag/);
        expect(W.look.lockable).toMatch(/arrow keys/);
    });

    test('feeding: a button on a phone, Space or the mouse on a desktop', () => {
        const lesson = { ...L.createLesson(), step: 'feed' };
        expect(L.promptFor(lesson, { mobile: true }, W)).toMatch(/hold the fire button/);
        expect(L.promptFor(lesson, desktop, W)).toMatch(/hold Space or the mouse button/);
        for (const words of [W.feed.touch, W.feed.desktop]) expect(words).toMatch(/^Your fire is low\. Face it and hold/);
    });

    test('A HOLD MADE OFF THE FIRE IS ANSWERED, while feeding is what is being taught', () => {
        // Steve, 2026-12-13: "nothing happens when I hold or click." The
        // line did not change and nothing else did either.
        const lesson = { ...L.createLesson(), step: 'feed' };
        expect(L.promptFor(lesson, desktop, W, { missed: true })).toBe(W.feed.aim);
        expect(L.promptFor(lesson, { mobile: true }, W, { missed: true })).toBe(W.feed.aim);
        expect(L.promptFor(lesson, desktop, W, { missed: false })).toBe(W.feed.desktop);
        // It is the feeding lesson's line and no other step's: a hold on
        // the dark, later in the night, is not corrected.
        for (const step of ['look', 'fall', 'wait', 'listen', 'rule', 'away', 'back', 'leaves', 'done']) {
            const other = { ...L.createLesson(), step };
            expect(L.promptFor(other, desktop, W, { missed: true })).toBe(L.promptFor(other, desktop, W));
        }
    });
});
