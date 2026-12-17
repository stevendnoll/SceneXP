// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * comfort.js - the flash governor (PRD 12, TASKS N5). ENTIRELY PURE. Time
 * comes in as an argument.
 *
 * EMBER TITANS' GOVERNOR, unchanged in substance, with this scene's ranks.
 *
 * ONE GOVERNOR, ASKED BY EVERYTHING THAT CHANGES THE WHOLE FRAME AT ONCE.
 * Nothing may flash a large part of the picture more than three times in
 * any second, and that is a limit on the FRAME, not on each effect. So a
 * stroke of lightning is not shown until it has asked here, and one that is
 * refused is not shown late. It is dropped.
 *
 * THE VISITOR'S OWN ARE SERVED FIRST. Each kind has a rank (`keep`): how
 * many of a second's flashes it must leave free for the kinds above it. A
 * flare is the visitor's, and is counted as one as it lights and one as it
 * dies, though it does neither quickly. The storm leaves one free, so
 * lightning can never be the reason a flare does not light.
 *
 * THE GLIMPSE AT THE END OF A LOST NIGHT DOES NOT ASK, and does not need
 * to: the night stops at the catch, so nothing can have asked in the second
 * before it. A test holds its moment to that (tests/nightmare-comfort).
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
 * one that gives way to everything. `comfort` is the config's.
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
