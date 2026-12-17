// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * flares.js - a flare, as plain records (PRD 5.5, TASKS N5). PURE: no
 * THREE, no DOM. night.js keeps the one burning and the count, light.js
 * has its light in the sum, and flareview.js draws it.
 *
 * A FLARE IS A RESCUE AND A LOOK AT HOW BAD THINGS ARE. For eight seconds
 * the clearing and the trees round it are red, and everything within
 * forty-five meters is held, because it is lit: there is no rule here that
 * says a flare stops them. Then it dies, and every one of them that was
 * coming has had enough of it, and goes back to the trees (watchers.js
 * `driveBack`).
 *
 * THEY ARE TURNED AS IT BEGINS TO DIE, not once it has gone. The light
 * leaves the far ones first and the near ones last, and each goes the
 * moment it is in the dark. Turned only at the end, one that was quick
 * could take a step TOWARD the seat in the half second between.
 *
 * IT IS STEADY LIGHT AND NOT A FLASH. It comes up over `light` seconds, is
 * level for `burn`, and goes over `fade`, with nothing in it that flickers.
 */

/** GLSL's smoothstep, from nothing to all of it. */
function ease(x) {
    const t = Math.max(0, Math.min(1, x));
    return t * t * (3 - 2 * t);
}

/** A flare, as it leaves the hand. */
export function createFlare() {
    return { age: 0, dying: false };
}

/** The share of its light a flare gives `age` seconds after it was lit. */
export function flareShare(age, F) {
    if (!(age > 0)) return 0;
    const dies = F.light + F.burn;
    if (age < F.light) return ease(age / F.light);
    if (age < dies) return 1;
    return 1 - ease((age - dies) / F.fade);
}

/**
 * Why a flare cannot be lit this moment, or null if it can: `dusk` (there
 * is nothing out there yet for it to stop, and a flare is too dear to lose
 * to a stray press), `none` left, or one `burning` already. A night that
 * is over is `over`. `night` is night.js's.
 */
export function flareRefusal(night) {
    if (night.phase === 'won' || night.phase === 'lost') return 'over';
    if (night.phase !== 'dark') return 'dusk';
    if (night.flare) return 'burning';
    return night.flares > 0 ? null : 'none';
}

/**
 * One step of `dt` seconds for the flare that is burning. Returns
 * `{ dying, out }`: whether this is the step in which it began to die, and
 * whether it has now gone.
 */
export function burnFlare(flare, dt, F) {
    const was = flare.dying;
    flare.age += dt;
    flare.dying = flare.age >= F.light + F.burn;
    return { dying: flare.dying && !was, out: flare.age >= F.light + F.burn + F.fade };
}
