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
    test('look, feed, the fall of night, the four lines, staring one down, the two about the fire, and the stick', () => {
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
        // It gives up, and then it is seen to turn and go.
        once(lesson, { held: true, events: [{ type: 'broke' }] }); note();
        once(lesson, { events: [{ type: 'turned' }] }); note();
        run(lesson, {}, T.ruleFor + 0.1); note();
        run(lesson, {}, T.lastFor + 0.1); note();
        run(lesson, {}, T.lastFor + 0.1); note();
        run(lesson, {}, T.lastFor + 0.1); note();
        once(lesson, { events: [{ type: 'thrown' }] }); note();
        expect(seen).toEqual(['look', 'feed', 'fall', 'wait', 'listen', 'rule', 'away', 'back', 'stare', 'sent', 'leaves', 'glow', 'burn', 'throw', 'done']);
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
        // WHAT CAN BE DONE ABOUT THEM (Steve, 2026-12-13: "there just
        // isn't much for the user to do").
        expect(line()).toBe('Now keep your light on it. Hold it there until it gives up.');
        once(lesson, { held: true, events: [{ type: 'broke' }] });
        expect(line()).toBe('It has given up. Look away and it will go back to the trees. It will come again.');
        once(lesson, { events: [{ type: 'turned' }] });
        run(lesson, {}, T.ruleFor + 0.1);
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
        // And last, the burning stick, which is paid for out of the fire.
        run(lesson, {}, T.lastFor + 0.1);
        expect(line()).toBe('Press E or right-click to throw a burning stick. It stops them, and costs some fire.');
        expect(L.promptFor(lesson, { mobile: true }, W)).toBe('Tap Throw to toss a burning stick. It stops them, and costs some fire.');
        once(lesson, { events: [{ type: 'thrown' }] });
        expect(line()).toBe('');
        expect(lesson.step).toBe('done');
    });

    test('THE FLASHLIGHT WEARS NOTHING DOWN UNTIL ITS LINE: the first three are taught by holding the light on one', () => {
        // It would give up and walk off in the middle of being told that
        // it cannot move.
        const lesson = L.createLesson();
        expect(lesson.stare).toBe(false);
        once(lesson, { turned: 9 });
        once(lesson, { events: [{ type: 'fed' }] });
        once(lesson, { events: [{ type: 'dark' }] });
        once(lesson, { events: [step] });
        once(lesson, { held: true });
        run(lesson, { held: true }, T.ruleFor + 0.1);
        once(lesson, { events: [step, step] });
        expect(lesson.step).toBe('back');
        expect(lesson.stare).toBe(false);
        once(lesson, { held: true });
        expect(lesson.step).toBe('stare');
        expect(lesson.stare).toBe(true);
        // And it stays theirs.
        once(lesson, { events: [{ type: 'broke' }] });
        run(lesson, {}, 60);
        expect(lesson.stare).toBe(true);
        // A visitor who has had the lesson has it from the first moment.
        expect(L.createLesson({ skip: true }).stare).toBe(true);
    });

    test('and nobody is left without it: so long into the dark it is theirs, wherever the lesson has got to', () => {
        const lesson = L.createLesson();
        once(lesson, { turned: 9 });
        once(lesson, { events: [{ type: 'fed' }] });
        // Dusk does not count, however long.
        run(lesson, {}, T.stareAfter + 5);
        expect(lesson.stare).toBe(false);
        once(lesson, { events: [{ type: 'dark' }] });
        run(lesson, {}, T.stareAfter - 1);
        expect(lesson.stare).toBe(false);
        expect(lesson.step).toBe('wait');
        run(lesson, {}, 1.1);
        expect(lesson.stare).toBe(true);
        expect(lesson.step).toBe('wait');
        // Long enough for the four lines to have been had by anybody who
        // was going to have them.
        expect(T.stareAfter).toBeGreaterThan(T.ruleFor * 5);
    });

    test('A STEP GOING AWAY IS NOT ONE COMING: it wakes no line and counts for nothing', () => {
        const away = { type: 'step', away: true };
        const waiting = { ...L.createLesson(), step: 'wait' };
        once(waiting, { events: [away] });
        expect(waiting.step).toBe('wait');
        const told = { ...L.createLesson(), step: 'away' };
        run(told, { events: [away, away] }, 2);
        expect(told.step).toBe('away');
        once(told, { events: [step, step] });
        expect(told.step).toBe('back');
    });

    test('a night with no staring or no sticks in it is not taught them', () => {
        const plain = { ...L.createLesson(), step: 'back' };
        once(plain, { held: true, stare: false });
        expect(plain.step).toBe('leaves');
        const fire = { ...L.createLesson(), step: 'burn' };
        run(fire, { brands: false }, T.lastFor + 0.1);
        expect(fire.step).toBe('done');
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

    test('a little turning is not learning to look: a quarter of a turn is', () => {
        const lesson = L.createLesson();
        once(lesson, { turned: 1 });
        expect(lesson.step).toBe('look');
        once(lesson, { turned: T.turn - 0.01 });
        expect(lesson.step).toBe('look');
        once(lesson, { turned: T.turn });
        expect(lesson.step).toBe('feed');
        // A QUARTER OF THE WAY ROUND, which is enough to have found out
        // that the view turns. (It was three quarters, then half. A visitor
        // has to have met one of them inside half a minute, 2026-12-20,
        // and half a turn was most of that.)
        expect(T.turn).toBeGreaterThan(Math.PI * 0.5);
        expect(T.turn).toBeLessThan(Math.PI * 0.6);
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
        // Still holding it: no steps, and no next line for as long as a
        // line is ever left up.
        run(lesson, { held: true }, T.lastFor - 0.7);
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

    test('one that will not be stared down, one never seen to go, and a stick never thrown each give way in time', () => {
        const lesson = { ...L.createLesson(), step: 'stare' };
        run(lesson, { held: true }, T.stareFor - 0.5);
        expect(lesson.step).toBe('stare');
        run(lesson, {}, 0.6);
        expect(lesson.step).toBe('leaves');
        // It gave up and the visitor never looked away, so it never turned.
        const sent = { ...L.createLesson(), step: 'sent' };
        run(sent, { held: true }, T.lastFor * 2 - 0.5);
        expect(sent.step).toBe('sent');
        run(sent, { held: true }, 0.6);
        expect(sent.step).toBe('leaves');
        // It turned at once: the line still has its seconds to be read.
        const quick = { ...L.createLesson(), step: 'sent' };
        once(quick, { events: [{ type: 'turned' }] });
        run(quick, {}, T.ruleFor - 0.5);
        expect(quick.step).toBe('sent');
        run(quick, {}, 0.6);
        expect(quick.step).toBe('leaves');
        // The stick's line goes when one is thrown, or after its time.
        const stick = { ...L.createLesson(), step: 'throw' };
        run(stick, {}, T.throwFor - 0.5);
        expect(stick.step).toBe('throw');
        run(stick, {}, 0.6);
        expect(stick.step).toBe('done');
        // A stick refused is not a stick thrown.
        const refused = { ...L.createLesson(), step: 'throw' };
        once(refused, { events: [{ type: 'refused', why: 'low' }] });
        expect(refused.step).toBe('throw');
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

describe('THE LESSON AND A FLASHLIGHT THAT FAILS (2026-12-20): the first one found makes it falter', () => {
    const run4 = [1, 2, 3, 4].map(() => ({ type: 'step', run: true }));

    test('IT HAS BEEN SEEN TO COME, so "look away" and "look back" are not said: the next line is what to do about it', () => {
        const lesson = { ...L.createLesson(), step: 'rule' };
        // The light on it, the light failing, and it running in each dark.
        run(lesson, { held: true }, 0.4);
        once(lesson, { events: [{ type: 'falter' }] });
        once(lesson, { events: [{ type: 'flicker', off: true }, ...run4] });
        once(lesson, { held: true, events: [{ type: 'flicker', off: false }] });
        expect(lesson.step).toBe('rule');
        once(lesson, { held: true, events: [{ type: 'steady' }] });
        expect(lesson.step).toBe('stare');
        expect(L.promptFor(lesson, desktop, W)).toBe(W.stare);
        // And where the flashlight wears nobody down, it is the leaves.
        const plain = { ...L.createLesson(), step: 'rule' };
        once(plain, { held: true, stare: false, events: [{ type: 'steady' }] });
        expect(plain.step).toBe('leaves');
    });

    test('A STEP OF A RUN IS NOT A STEP LEFT UNWATCHED: the flashlight failed, and nobody looked away', () => {
        const lesson = { ...L.createLesson(), step: 'rule' };
        once(lesson, { events: run4 });
        expect(lesson.step).toBe('rule');
        expect(lesson.steps).toBe(0);
        const away = { ...L.createLesson(), step: 'away' };
        once(away, { events: run4 });
        expect(away.step).toBe('away');
        // Its own steps, at a walk, still are.
        once(away, { events: [step, step] });
        expect(away.step).toBe('back');
        // And one running is not what wakes the lesson: a walk is.
        const waiting = { ...L.createLesson(), step: 'wait' };
        once(waiting, { events: run4 });
        expect(waiting.step).toBe('wait');
        once(waiting, { events: [step] });
        expect(waiting.step).toBe('listen');
    });

    test('ONE THAT GOES TO PIECES IS NOT ONE TO LOOK AWAY FROM: "It has given up. Look away" is not said of it, or is taken down', () => {
        // Broken with the fire's light on it too: both are said at once.
        const lesson = { ...L.createLesson(), step: 'stare' };
        once(lesson, { held: true, events: [{ type: 'broke' }, { type: 'burst' }] });
        expect(lesson.step).toBe('leaves');
        expect(L.promptFor(lesson, desktop, W)).toBe(W.leaves);
        // Broken at the edge, and then the fire came up over it.
        const sent = { ...L.createLesson(), step: 'stare' };
        once(sent, { held: true, events: [{ type: 'broke' }] });
        expect(sent.step).toBe('sent');
        run(sent, { held: true }, 1);
        once(sent, { held: true, events: [{ type: 'burst' }] });
        expect(sent.step).toBe('leaves');
        // Anywhere else in the lesson it changes nothing.
        for (const step of ['rule', 'away', 'back', 'glow']) {
            const other = { ...L.createLesson(), step };
            once(other, { events: [{ type: 'burst' }] });
            expect(other.step).toBe(step);
        }
    });

    test('ONE AT THE FIRE\'S EDGE HAS NO STEP TO TAKE: "look away" gives way in time, to what to do about it', () => {
        const lesson = { ...L.createLesson(), step: 'away' };
        run(lesson, {}, T.lastFor - 0.3);
        expect(lesson.step).toBe('away');
        run(lesson, {}, 0.4);
        expect(lesson.step).toBe('stare');
        const plain = { ...L.createLesson(), step: 'away' };
        run(plain, { stare: false }, T.lastFor + 0.1);
        expect(plain.step).toBe('leaves');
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
        for (const step of ['look', 'fall', 'wait', 'listen', 'rule', 'away', 'back', 'stare', 'sent', 'leaves', 'throw', 'done']) {
            const other = { ...L.createLesson(), step };
            expect(L.promptFor(other, desktop, W, { missed: true })).toBe(L.promptFor(other, desktop, W));
        }
    });
});
