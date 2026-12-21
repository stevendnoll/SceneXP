// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * lesson.js - the lesson (PRD 4.2 and 4.3, PLANNING 12). Pure: a small
 * state machine over facts, as the Titans' teach.js is.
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
 * AND WHAT CAN BE DONE ABOUT THEM (2026-12-13), which is three lines more,
 * each where it is first true. After "Look back." the first of them is
 * closer, and that is the moment to be told that the light can do more
 * than stop it:
 *
 *   "Now keep your light on it. Hold it there until it gives up."
 *   "It has given up. Look away and it will go back to the trees. It will
 *    come again."
 *
 * UNTIL THAT LINE THE FLASHLIGHT WEARS NOTHING DOWN (`lesson.stare`, which
 * the night is handed). The first three lines are taught by holding the
 * light on the first of them for some seconds, and it would give up and
 * walk off in the middle of being told that it cannot move. A visitor who
 * never gets that far is not left without it: after `stareAfter` seconds
 * of the dark it is theirs anyway, unsaid.
 *
 * And last of all, once the fire has been explained, the burning stick,
 * which is paid for out of it.
 *
 * The steps: 'look', 'feed', 'fall' (night is falling, nothing is said),
 * 'wait' (dark, nothing yet), 'listen', 'rule', 'away', 'back', 'stare',
 * 'sent', 'leaves', 'glow', 'burn', 'throw', 'done'.
 */

/** A lesson, about to begin. `skip` is a visitor who has had it. */
export function createLesson({ skip = false } = {}) {
    return {
        step: skip ? 'done' : 'look',
        // Seconds in this step, seconds the figure has been held in it, and
        // steps heard since it was last held.
        age: 0,
        heldFor: 0,
        steps: 0,
        // Whether the night may fall.
        nightfall: Boolean(skip),
        // Whether the flashlight wears them down yet, and how long it has
        // been dark.
        stare: Boolean(skip),
        darkFor: -1,
        // Whether the one being stared down has turned to go.
        turned: false
    };
}

function go(lesson, step) {
    lesson.step = step;
    lesson.age = 0;
    lesson.heldFor = 0;
    lesson.steps = 0;
    lesson.turned = false;
    if (step === 'stare' || step === 'done') lesson.stare = true;
}

/**
 * One frame. `facts` is `{ turned, held, events, stare, brands }`: how far
 * the visitor has turned the view in all (radians), whether any figure is
 * held just now, this frame's events, and whether staring one down and the
 * burning stick are part of this night at all (each is unless it is
 * `false`: config `play`). `T` is the config's `lesson`.
 */
export function stepLesson(lesson, facts, dt, T) {
    if (lesson.step === 'done') return lesson;
    lesson.age += dt;
    const events = facts.events || [];
    const saw = (type) => events.some((event) => event.type === type);
    // A step going away is not one coming, and nor is a step of a run: that
    // is the flashlight failing, and is its own lesson.
    const stepped = events.filter((event) => event.type === 'step' && !event.away && !event.run).length;
    if (saw('dark')) lesson.darkFor = 0;
    else if (lesson.darkFor >= 0) lesson.darkFor += dt;
    // Nobody is left without it for a whole night.
    if (lesson.darkFor >= T.stareAfter) lesson.stare = true;

    switch (lesson.step) {
        case 'look':
            if (facts.turned >= T.turn || lesson.age >= T.lookFor) go(lesson, 'feed');
            break;
        case 'feed':
            if (saw('fed') || lesson.age >= T.feedFor) {
                lesson.nightfall = true;
                go(lesson, 'fall');
            }
            break;
        case 'fall':
            if (saw('dark')) go(lesson, 'wait');
            break;
        case 'wait':
            // Found before it was heard: straight to the rule.
            if (facts.held) go(lesson, 'rule');
            else if (stepped) go(lesson, 'listen');
            break;
        case 'listen':
            if (facts.held) go(lesson, 'rule');
            break;
        case 'rule':
            // THE FLASHLIGHT HAS FALTERED, and it has been seen to come
            // (2026-12-20). That is "look away" and "look back" shown, so
            // neither is said: what is said next is what to do about it.
            if (saw('steady')) {
                go(lesson, facts.stare === false ? 'leaves' : 'stare');
                break;
            }
            if (facts.held) {
                lesson.heldFor += dt;
                lesson.steps = 0;
                if (lesson.heldFor >= T.ruleFor) go(lesson, 'away');
            } else {
                // Looked away before being asked to.
                lesson.steps += stepped;
                if (lesson.steps >= T.steps) go(lesson, 'back');
            }
            break;
        case 'away':
            if (facts.held) lesson.steps = 0;
            else lesson.steps += stepped;
            if (lesson.steps >= T.steps) go(lesson, 'back');
            // One standing at the fire's edge has no step to take, and
            // nobody is held at a line for ever.
            else if (lesson.age >= T.lastFor) go(lesson, facts.stare === false ? 'leaves' : 'stare');
            break;
        case 'back':
            if (facts.held) go(lesson, facts.stare === false ? 'leaves' : 'stare');
            break;
        case 'stare':
            // BROKEN WHERE THE FIRE'S LIGHT HAD IT TOO, IT HAS GONE TO
            // PIECES (2026-12-20), and there is nobody left to look away
            // from: that line is not said. (The page says what happened.)
            if (saw('burst')) go(lesson, 'leaves');
            // It has given up, or the visitor has had long enough to try.
            else if (saw('broke')) go(lesson, 'sent');
            else if (lesson.age >= T.stareFor) go(lesson, 'leaves');
            break;
        case 'sent':
            // Read, and then done: it has turned to go. (Or the fire came
            // up over it as it stood there, and it is in pieces.)
            if (saw('turned')) lesson.turned = true;
            if (saw('burst') || (lesson.turned && lesson.age >= T.ruleFor) || lesson.age >= T.lastFor * 2) go(lesson, 'leaves');
            break;
        case 'leaves':
            if (lesson.age >= T.lastFor) go(lesson, 'glow');
            break;
        case 'glow':
            if (lesson.age >= T.lastFor) go(lesson, 'burn');
            break;
        case 'burn':
            if (lesson.age >= T.lastFor) go(lesson, facts.brands === false ? 'done' : 'throw');
            break;
        case 'throw':
            if (saw('thrown') || lesson.age >= T.throwFor) go(lesson, 'done');
            break;
        default:
            break;
    }
    // The night falls whatever the lesson is doing once it has been asked.
    if (saw('nightfall')) lesson.nightfall = true;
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
        case 'away': return words.away;
        case 'back': return words.back;
        case 'stare': return words.stare;
        case 'sent': return words.sent;
        case 'throw': return device.mobile ? words.throw.touch : words.throw.desktop;
        case 'leaves': return words.leaves;
        case 'glow': return words.glow;
        case 'burn': return words.burn;
        default: return '';
    }
}
