// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * gun.js - the gun's rules. At T0 that is one function, the cadence, and
 * the rest arrives with the rules (TASKS T1): the belt, the reload, the
 * reserve, a round decided when it is fired and landed when it arrives, and
 * the three pickup weapons.
 *
 * ENTIRELY PURE. No THREE, no DOM, no clock.
 *
 * CADENCE IS A COUNT, NOT A YES OR NO. `stepCadence` says how many rounds a
 * stretch of time earned, so a long frame fires the right number instead of
 * silently dropping the rest. It is also CAPPED, because the other failure
 * is a tab that sat in the background for a minute coming back and emptying
 * four hundred rounds into whatever is in front of the gun. The cap throws
 * the backlog away. It does not defer it, since a delayed burst is the same
 * bug arriving late. (The shared weapons part learned both halves first.)
 */

/**
 * `interval` seconds a round, `delta` seconds gone by, and what was left
 * over from last time. Returns the rounds earned and the new remainder.
 */
export function stepCadence(accumulator, delta, interval, maxRounds) {
    if (!(interval > 0) || !(delta >= 0)) return { rounds: 0, accumulator: 0 };
    let left = accumulator + delta;
    let rounds = Math.floor(left / interval);
    if (rounds > maxRounds) {
        // Capped: the backlog is discarded, and the next round is a full
        // interval away.
        return { rounds: maxRounds, accumulator: 0 };
    }
    left -= rounds * interval;
    return { rounds, accumulator: left };
}
