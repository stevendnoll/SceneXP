// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * weather.js - a gust of wind (TASKS N5). PURE: no THREE, no DOM, no sound.
 *
 * IT IS ONE THING. `gustShare` is how hard it is blowing, and that one number is
 * the wind's voice, the rain coming harder, the branches going over and the
 * leaves with them. walkweather.js says when one gets up.
 */

const clamp01 = (v) => Math.max(0, Math.min(1, v));

function smooth(low, high, x) {
    const t = clamp01((x - low) / (high - low));
    return t * t * (3 - 2 * t);
}

/**
 * The wind's next gust after `from` seconds: it waits a lull, rises to its
 * `peak`, holds, and falls away. Every length is drawn from the config's
 * range with `rng`. Returns `{ at, peak, rise, hold, fall, ends }`.
 */
export function nextGust(from, rng, G) {
    const pick = ([lo, hi]) => lo + rng() * (hi - lo);
    const at = from + pick(G.lull);
    const peak = pick(G.peak);
    const rise = pick(G.rise);
    const hold = pick(G.hold);
    const fall = pick(G.fall);
    return { at, peak, rise, hold, fall, ends: at + rise + hold + fall };
}

/** How hard a gust is blowing at `t`, 0 to 1: nothing before it and after
 *  it, its peak while it holds, and eased between. */
export function gustShare(gust, t) {
    if (!gust || t <= gust.at || t >= gust.ends) return 0;
    const up = smooth(gust.at, gust.at + gust.rise, t);
    const down = 1 - smooth(gust.at + gust.rise + gust.hold, gust.ends, t);
    return gust.peak * Math.min(up, down);
}
