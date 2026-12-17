// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * weather.js - the night's weather (PRD 4.4, 4.5 and 5.6, PLANNING 8,
 * TASKS N5). PURE: no THREE, no DOM, no sound. Everything here is a
 * function of the dark's own clock and the night's seed.
 *
 * EACH ACT ADDS ONE PRESSURE, AND THIS IS WHAT IT IS MADE OF.
 *
 *   THE WIND, in the second act. It comes in gusts with lulls between, and
 *   a gust is ONE THING: `gustShare` is how hard it is blowing, and that
 *   one number is the wind's voice, the flames leaning over, the leaves
 *   crossing the clearing, and the DIP in the fire's circle, which is the
 *   rule's own (light.js `circleOf`). So a visitor who hears the wind get
 *   up is hearing the light draw in, and one of them standing at its edge
 *   may take a step or two before it blows itself out.
 *
 *   THE RAIN, in the third. Its hiss covers the far steps (config
 *   `sound.bed.rain`) and it eats the fire (each level's `weather`). It
 *   stops a little before first light.
 *
 *   THE LIGHTNING, in the rain. A few strokes at authored times, each
 *   moved a little by the seed. THE FIRST ONE IS THE COUNT: it waits, for
 *   up to `wait` seconds, until at least two of them are standing in the
 *   picture. The moment is chosen. Where they stand never is.
 *
 * NOTHING HERE CHANGES WHAT ELSE A SEED MEANS. The gusts and the strokes
 * are drawn from sources of their own, so the same seed brings the same
 * figures by the same roads with the weather on or off.
 */

import { seeded, blocked } from './woods.min.js';

const DEG = Math.PI / 180;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

function smooth(low, high, x) {
    const t = clamp01((x - low) / (high - low));
    return t * t * (3 - 2 * t);
}

/** A value along `keys`, each `[at, value]` in order, in straight lines. */
function along(keys, t) {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
        const [from, a] = keys[i - 1];
        const [to, b] = keys[i];
        if (t <= to) return to > from ? a + (b - a) * (t - from) / (to - from) : b;
    }
    return keys[keys.length - 1][1];
}

/** When the second act and the third begin, when the rain has stopped, and
 *  when first light comes, in seconds of the dark. `L` is a level, `A` the
 *  config's `arc`, and `W` its `weather`. */
export function partsOf(L, A, W) {
    const light = L.dark - A.dawn;
    return { wind: A.acts[0] * light, storm: A.acts[1] * light, over: light - W.rain.ends, light };
}

/** Still air, for the dusk and for a night with the weather off. */
export function stillAir(W) {
    return { wind: W.wind.calm, rain: 0, cloud: 0 };
}

/**
 * The weather `t` seconds into the dark: `{ wind, rain, cloud }`, each 0
 * to 1. It never jumps: every change takes its own few seconds.
 */
export function weatherAt(t, L, A, W) {
    const P = partsOf(L, A, W);
    const K = W.wind;
    return {
        wind: along([
            [P.wind, K.calm], [P.wind + W.ease, K.act[0]], [P.storm, K.act[1]],
            [P.storm + W.ease, K.storm], [P.over, K.storm], [P.light + A.dawn / 2, K.dawn]
        ], t),
        rain: Math.min(along([[P.storm, 0], [P.storm + W.rain.rise, 1]], t), along([[P.over - W.rain.fall, 1], [P.over, 0]], t)),
        cloud: smooth(P.wind, P.wind + W.cloud, t)
    };
}

// ---- The gusts --------------------------------------------------------------------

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

/** A night's gusts, about to begin: the one that comes next, and the
 *  source the rest are drawn from. */
export function createGusts(seed, G, from = 0) {
    const rng = seeded(seed + 577);
    return { rng, next: nextGust(from, rng, G) };
}

/** Bring the gusts to `t`. Returns how hard it is blowing, 0 to 1, and
 *  whether a gust began in this step: `{ share, began }`. */
export function stepGusts(gusts, t, dt, G) {
    while (t >= gusts.next.ends) gusts.next = nextGust(gusts.next.ends, gusts.rng, G);
    const { at } = gusts.next;
    return { share: gustShare(gusts.next, t), began: t >= at && t - dt < at };
}

/**
 * How far a gust draws the fire's circle in, as a share of it: nothing in
 * the first act's light air (`from`), and up to `most` in a hard gust of a
 * strong wind (`full`).
 */
export function dipOf(share, wind, G) {
    return G.dip.most * clamp01(share) * clamp01((wind - G.dip.from) / (G.dip.full - G.dip.from));
}

// ---- The lightning ---------------------------------------------------------------

/**
 * The night's strokes, in order: `[{ at, distance, aside, first }]`. `at`
 * is seconds into the dark, `distance` meters off (what the thunder is late
 * by), and `aside` -1 to 1, how far to the left or right of the view it
 * falls. Those before `from` are left out (a night begun part way through).
 */
export function strokesOf(seed, L, A, W, from = 0) {
    const S = W.strokes;
    const P = partsOf(L, A, W);
    const rng = seeded(seed + 4409);
    return S.at.map((share, i) => ({
        at: P.storm + share * (P.over - P.storm) + (rng() * 2 - 1) * S.jitter,
        distance: S.distance[i % S.distance.length],
        // To one side or the other, and never straight ahead, where
        // whatever it lit would be lit from behind.
        aside: (rng() < 0.5 ? -1 : 1) * (0.35 + rng() * 0.5),
        first: i === 0
    })).filter((stroke) => stroke.at >= from);
}

/** The least turn from one bearing to another, 0 to PI. */
function turnBetween(a, b) {
    const turn = Math.PI * 2;
    const d = (((a - b) % turn) + turn) % turn;
    return d > Math.PI ? turn - d : d;
}

/**
 * How many of `figures` are in the picture: in the woods, within `half`
 * radians of where the view points, and with nothing between the eye and
 * the head. (Whether there is light on them is not asked. There is about to
 * be.)
 */
export function inPicture(figures, view, half, C, woods = null) {
    const eye = { x: 0, y: C.seat.eyeHeight, z: 0 };
    let count = 0;
    for (const figure of figures) {
        if (figure.state === 'waiting') continue;
        if (turnBetween(Math.atan2(figure.x, -figure.z), view.yaw) > half) continue;
        const head = { x: figure.x, y: C.figure.points.head * figure.size, z: figure.z };
        if (woods && blocked(eye, head, woods)) continue;
        count += 1;
    }
    return count;
}

/** Whether a stroke whose time has come is let fall now: the first waits
 *  for `seen` of them in the picture, and for no longer than `wait`. */
export function strokeFalls(stroke, t, seen, S) {
    if (t < stroke.at) return false;
    return !stroke.first || seen >= S.seen || t - stroke.at >= S.wait;
}

// ---- What is drawn ----------------------------------------------------------------

/**
 * The rain round the seat: `count` streaks, each `{ x, z, phase }`, even
 * over the ground of a shell from `from` to `to` meters. None is nearer the
 * lens than `from`, where a streak would be a bar across the picture.
 */
export function rainSpots(R, count = R.count) {
    const random = seeded(R.seed);
    return Array.from({ length: count }, () => {
        const range = Math.sqrt(R.from ** 2 + random() * (R.to ** 2 - R.from ** 2));
        const bearing = random() * Math.PI * 2;
        return { x: Math.sin(bearing) * range, z: -Math.cos(bearing) * range, phase: random() };
    });
}

/**
 * Where a streak is at `t`: `{ x, top, low, z, dx, dz }`, its upper end, and
 * how far its lower end is carried by the wind (`toward`, a bearing). It
 * falls `height` meters and begins again, so a few streaks are a whole
 * night's rain.
 */
export function rainAt(spot, t, R, toward) {
    const gone = (((t * R.fall / R.height + spot.phase) % 1) + 1) % 1;
    const top = R.height * (1 - gone);
    const lean = R.length * R.slant;
    return {
        x: spot.x, z: spot.z, top, low: Math.max(0, top - R.length),
        dx: Math.sin(toward) * lean, dz: -Math.cos(toward) * lean
    };
}

/**
 * The fallen leaves a gust picks up: each `{ u, v, lift, spin, size, tint }`.
 * `u` is how far along the wind it begins, and `v` how far to the side of
 * the seat its road runs. NONE CROSSES THE FIRE OR THE VISITOR'S FACE:
 * `clear` meters either side of the line through the seat are left empty.
 */
export function leafSpots(V, count = V.count) {
    const random = seeded(V.seed);
    return Array.from({ length: count }, () => ({
        u: random() * 2 * V.reach - V.reach,
        v: (random() < 0.5 ? -1 : 1) * (V.clear + random() * (V.reach - V.clear)),
        lift: V.lift[0] + random() * (V.lift[1] - V.lift[0]),
        spin: random() * Math.PI * 2,
        size: V.size[0] + random() * (V.size[1] - V.size[0]),
        tint: Math.floor(random() * 1e6)
    }));
}

/**
 * Where a leaf is once the wind has carried the air `blown` meters, with it
 * blowing `share` hard this moment: `{ x, y, z, turn }`. In a lull it lies
 * where it was left.
 */
export function leafAt(leaf, blown, share, V, toward) {
    const round = 2 * V.reach;
    const u = ((((leaf.u + blown * (0.7 + 0.6 * (leaf.lift / V.lift[1]))) + V.reach) % round) + round) % round - V.reach;
    const ax = Math.sin(toward);
    const az = -Math.cos(toward);
    const hop = Math.abs(Math.sin(blown * 1.7 + leaf.spin));
    return {
        x: ax * u - az * leaf.v,
        z: az * u + ax * leaf.v,
        y: V.lies + leaf.lift * clamp01(share) * hop,
        turn: leaf.spin + blown * 2.3
    };
}

/**
 * The stars: each `{ x, y, z, glow, cover }`, on a dome of one meter, over
 * `low` degrees up. `cover` is how closed the sky is, 0 to 1, when the
 * cloud reaches it: the cloud comes over from the side the wind blows
 * from, and does not simply dim them all together.
 */
export function starSpots(T, toward) {
    const random = seeded(T.seed);
    const floor = Math.sin(T.low * DEG);
    return Array.from({ length: T.count }, () => {
        const y = floor + random() * (1 - floor);
        const flat = Math.sqrt(1 - y * y);
        const bearing = random() * Math.PI * 2;
        const x = Math.sin(bearing) * flat;
        const z = -Math.cos(bearing) * flat;
        // From 0 (upwind) to 1 (downwind), a little ragged.
        const down = (x * Math.sin(toward) - z * Math.cos(toward) + 1) / 2;
        return { x, y, z, glow: T.glow[0] + (T.glow[1] - T.glow[0]) * random() ** 3, cover: 0.1 + 0.8 * clamp01(down + (random() - 0.5) * 0.16) };
    });
}

/** How much of a star is seen through a sky this closed. */
export function starShare(star, cloud) {
    return 1 - smooth(star.cover - 0.08, star.cover + 0.08, cloud);
}
