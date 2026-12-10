// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * comfort.js - the flash governor.
 *
 * ENTIRELY PURE. Time comes in as an argument.
 *
 * ONE GOVERNOR, ASKED BY EVERY EFFECT (PLANNING 9). Nothing flashes a large
 * part of the frame more than three times in any second (PRD 16.1), and that
 * is a limit on the FRAME, not on each effect: a strike landing in the storm
 * with every gun firing is one frame. So a large flash is not shown until
 * it has asked here, and a flash that is refused is not shown late. It is
 * dropped, or drawn as a swell.
 *
 * THE VISITOR'S OWN EFFECTS ARE SERVED FIRST. Each kind of effect has a rank
 * (`comfort.keep`): how many of a second's flashes it must leave free for
 * the kinds above it. The visitor's fire and the air strike they paid a
 * radio call for keep nothing back. The storm leaves one. The background
 * leaves two. So lightning can never be the reason a strike's blast is
 * drawn as a swell.
 *
 * AT E1 THIS IS THE FLASH COUNTER AND NOTHING ELSE, built early because a
 * stroke of lightning cannot be shown without it. Shake, slow motion and the
 * rest of calm mode are T7's.
 */

/** A governor with nothing counted. */
export function createGovernor() {
    return { flashes: [] };
}

/** How many large flashes have been allowed in the `window` up to `now`. */
export function flashesIn(governor, now, window) {
    let count = 0;
    for (const at of governor.flashes) if (at > now - window && at <= now) count += 1;
    return count;
}

/**
 * May a large flash of this `rank` be shown at `now`? If so it is counted,
 * and true comes back. A rank the config does not name is treated as the
 * background's, the one that gives way to everything.
 */
export function askFlash(governor, now, rank, comfort) {
    const named = Object.prototype.hasOwnProperty.call(comfort.keep, rank);
    const keep = named ? comfort.keep[rank] : Math.max(...Object.values(comfort.keep));
    // Forget what no window can still hold.
    governor.flashes = governor.flashes.filter((at) => at > now - comfort.window);
    if (governor.flashes.length >= comfort.most - keep) return false;
    governor.flashes.push(now);
    return true;
}

/** Put the governor back to nothing counted, for a new run. */
export function resetGovernor(governor) {
    governor.flashes = [];
}
