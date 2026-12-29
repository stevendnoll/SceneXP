// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * comfort.js - the flash governor (PRD 12, TASKS N5). ENTIRELY PURE. Time
 * comes in as an argument.
 *
 * EMBER TITANS' GOVERNOR. Nothing may flash a large part of the picture more
 * than three times in any second, and here never more than `most`, which is
 * under that. So a stroke of lightning is not shown until it has asked here,
 * and one that is refused is not shown late. It is dropped.
 *
 * ANYTHING ELSE THAT EVER CHANGES THE WHOLE PICTURE AT ONCE HAS TO ASK THE SAME
 * GOVERNOR, since the limit is on the picture and not on each effect.
 */

/** A governor with nothing counted. */
export function createGovernor() {
    return { flashes: [] };
}

/** May a large flash be shown at `now`? If so it is counted, and true comes
 *  back. `comfort` is the config's. */
export function askFlash(governor, now, comfort) {
    // Forget what no window can still hold.
    governor.flashes = governor.flashes.filter((at) => at > now - comfort.window);
    if (governor.flashes.length >= comfort.most) return false;
    governor.flashes.push(now);
    return true;
}
