// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * lesson.js - the lesson (PRD 4.2 and 4.3, PLANNING 12). Pure: a small
 * state machine over facts, as the Titans' teach.js is.
 *
 * WHAT IT IS NOW IS THE LAST PART OF THIS, "AND THEN IT WAS TURNED ROUND":
 * the night falls at once, and the lesson is given in the dark. What
 * comes first here is the lesson AS IT WAS until 2026-12-20's evening,
 * kept because it says why each line is worded as it is.
 *
 * THE FIRST ENCOUNTER IS THE WHOLE TUTORIAL. At dusk a visitor learns to
 * look round and to feed the fire, which is honest because the fire really
 * is low. Then the light goes, something walks in the leaves behind them,
 * and four lines teach the rule by letting them try it:
 *
 * (A HOLD THAT DOES NOTHING IS ANSWERED. While the feeding line is up, a
 * visitor holding the action with the view off the fire is told to face
 * it, `promptFor`'s `missed`. At N3 that hold did nothing at all, and
 * Steve's first play stopped there.)
 *
 *   1. "It cannot move while your light is on it."   (they have found it)
 *   2. "Now look away."                               (they have held it)
 *   3. "Look back."                                   (it has stepped)
 *   4. "Listen for the leaves. That is how you will find them."
 *
 * AND THEN WHAT THE FIRE IS FOR, in two lines more (2026-12-13). Until
 * then nothing said it: the fire could be fed and nobody was told why, and
 * Steve, who had read every word of the plan, asked what it did.
 *
 *   5. "Your fire stops them too. They cannot step into its light, on any
 *      side."
 *   6. "It burns down, and its light shrinks. Keep it fed, or they come in
 *      with the dark."
 *
 * After that there are no more words but two, on any night: a line when
 * the fire burns low and a line when it goes out (main.js, hud.js
 * `setNotice`). ONE LINE AT A TIME, and each goes
 * when what it asked for has been done, so nothing is ever read that is
 * already known.
 *
 * NOBODY IS HELD AT A LINE FOR EVER. Looking and feeding each give up after
 * a while and let the night fall, and a visitor who looks away before being
 * told to is simply a line ahead.
 *
 * AND THEN THE FIRST OF THEM WAS MADE TO COME (2026-12-20, config `scare`).
 * The first time the flashlight finds one on any night, it falters, and in
 * each dark the thing is nearer. That shows a visitor in two seconds what
 * lines 2 and 3 took a quarter of a minute to say, so on a night that has
 * it they are not said: from "It cannot move while your light is on it" the
 * lesson goes straight to keeping the light there. (They are still here
 * for a night with that switched off, and "Now look away" gives up after a
 * while, since one that has come to the fire's edge has no step to take.)
 * Dusk is shorter too: a quarter turn of looking, the fire fed, and night.
 *
 * AND THEN IT WAS TURNED ROUND (2026-12-20, evening). Steve: "We need to
 * optimize the game for people with no attention span." All of the above
 * began with a dusk as long as its first two lines took, in which a
 * visitor was taught to look and to feed a fire with nothing in the woods,
 * and it was half a minute before anything walked. NOW THE NIGHT FALLS AT
 * ONCE, ON A FIRST NIGHT AS ON ANY OTHER, AND THE LESSON IS GIVEN IN THE
 * DARK, each line where it is first true:
 *
 *   look     how to look round, until the visitor has, or has found it
 *   listen   "Listen. Something is out there. Find it with your light."
 *            Until it is found, or for long enough.
 *   rule     "It cannot move while your light is on it." The flashlight
 *            falters (config `scare`), and it is seen to come.
 *   press    WHAT TO DO ABOUT IT: hold the action with the light on it,
 *            and it burns. Until it has, or long enough has been had.
 *   leaves   "It will come back. Listen for the leaves."
 *   glow     what the fire is for
 *   burn     and that it burns down
 *   feed     how to put a log on, until one is on
 *   throw    the burning stick, which now sets them alight
 *
 * The first of them is burned inside a quarter of a minute, and the fire
 * is explained in the quiet after it. Nothing waits on a line: the night
 * is under way from its second moment, whatever has been read.
 *
 * The steps: 'look', 'listen', 'rule', 'press', 'leaves', 'glow', 'burn',
 * 'feed', 'throw', 'done'.
 */

/** A lesson, about to begin. `skip` is a visitor who has had it. */
export function createLesson({ skip = false } = {}) {
    return {
        step: skip ? 'done' : 'look',
        // Seconds in this step, and seconds the figure has been held in it.
        age: 0,
        heldFor: 0
    };
}

function go(lesson, step) {
    lesson.step = step;
    lesson.age = 0;
    lesson.heldFor = 0;
}

/**
 * One frame. `facts` is `{ turned, held, events, stare, brands }`: how far
 * the visitor has turned the view in all (radians), whether any figure is
 * held just now, this frame's events, and whether burning one and the
 * burning stick are part of this night at all (each is unless it is
 * `false`: config `play`). `T` is the config's `lesson`.
 */
export function stepLesson(lesson, facts, dt, T) {
    if (lesson.step === 'done') return lesson;
    lesson.age += dt;
    const events = facts.events || [];
    const saw = (type) => events.some((event) => event.type === type);
    // What comes after the rule: what to do about it, on a night that has
    // that.
    const next = facts.stare === false ? 'leaves' : 'press';

    switch (lesson.step) {
        case 'look':
            // Found before anything was said: straight to the rule.
            if (facts.held) go(lesson, 'rule');
            else if (facts.turned >= T.turn || lesson.age >= T.lookFor) go(lesson, 'listen');
            break;
        case 'listen':
            if (facts.held) go(lesson, 'rule');
            // Burned before it was explained, by a visitor who knew how.
            // And one who has not found it in all this time is told the
            // rest: nobody is held at a line for ever.
            else if (saw('burst') || lesson.age >= T.listenFor) go(lesson, 'leaves');
            break;
        case 'rule':
            if (saw('burst')) {
                go(lesson, 'leaves');
                break;
            }
            // THE FLASHLIGHT HAS FALTERED, and it has been seen to come
            // (config `scare`). What is said next is what to do about it.
            if (saw('steady')) {
                go(lesson, next);
                break;
            }
            // (And on a night without that, or with the first of them
            // found too near for it, the line is read and done.)
            if (facts.held) lesson.heldFor += dt;
            if (lesson.heldFor >= T.ruleFor || lesson.age >= T.lastFor) go(lesson, next);
            break;
        case 'press':
            // It has gone up, or the visitor has had long enough to try.
            if (saw('burst') || lesson.age >= T.pressFor) go(lesson, 'leaves');
            break;
        case 'leaves':
            if (lesson.age >= T.lineFor) go(lesson, 'glow');
            break;
        case 'glow':
            if (lesson.age >= T.lineFor) go(lesson, 'burn');
            break;
        case 'burn':
            if (lesson.age >= T.lineFor) go(lesson, 'feed');
            break;
        case 'feed':
            if (saw('fed') || lesson.age >= T.feedFor) go(lesson, facts.brands === false ? 'done' : 'throw');
            break;
        case 'throw':
            if (saw('thrown') || lesson.age >= T.throwFor) go(lesson, 'done');
            break;
        default:
            break;
    }
    return lesson;
}

/**
 * The line for this step, or nothing. `device` is `{ mobile, canLock,
 * locked }`, since how to look and what to hold depend on what is in the
 * visitor's hand. `words` is the config's `words`. `missed` is the action
 * held with the view off the fire: while feeding is being taught, that is
 * answered.
 */
export function promptFor(lesson, device, words, { missed = false } = {}) {
    switch (lesson.step) {
        case 'look':
            if (device.mobile) return words.look.touch;
            if (device.canLock && device.locked) return words.look.locked;
            if (device.canLock) return words.look.lockable;
            return words.look.keys;
        case 'feed':
            if (missed) return words.feed.aim;
            return device.mobile ? words.feed.touch : words.feed.desktop;
        case 'listen': return words.listen;
        case 'rule': return words.rule;
        case 'press': return device.mobile ? words.press.touch : words.press.desktop;
        case 'throw': return device.mobile ? words.throw.touch : words.throw.desktop;
        case 'leaves': return words.leaves;
        case 'glow': return words.glow;
        case 'burn': return words.burn;
        default: return '';
    }
}
