// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * weather.js - the storm: where on its arc a run is, what that looks like,
 * when the lightning strikes, and where the rain is.
 *
 * ENTIRELY PURE. No THREE, no DOM, no clock.
 *
 * ONE STORM, THE SAME EVERY RUN (PRD 7.4). A run opens on the dusk Steve
 * approved at T0, the wind rises, the light drops, the rain comes, and the
 * storm breaks for the apex. It is an arc and not a dice roll, so the fight
 * stays one a visitor can learn, and so a run has a shape that is felt with
 * the sound off: it gets darker and wilder as it gets harder.
 *
 * IT FOLLOWS THE FIGHT AND NOT THE CLOCK. A run's length bends to the
 * player (waves.js releases the next titan early when the plain is empty),
 * so "the last third" is not a number of seconds. The weather aims at a
 * point on the arc given by how many titans have been RELEASED (`aimOf`) and
 * eases toward it in rule time (`stepWeather`), slowly enough that no
 * release makes the light jump. It reads the rules' state and has no way to
 * write to it: nothing here changes an outcome.
 *
 * THE FOG'S DISTANCES ARE NOT WEATHER. Every measured thing in this game
 * hangs on a fog that is clear to 100 meters and complete at 600. The storm
 * changes what COLOR the fog is, and with it the sky and the far ground,
 * which stay equal to each other at every moment (stage.js setLook). The one
 * exception is a flash, which shows what is standing in the fog for the
 * third of a second it lasts (`flashed`).
 *
 * A DARKER FOG IS WHAT MAKES EVERY LIGHT SHOW. T3 found that light added to
 * pale amber fog is a faint paler patch. Tracers, seams, fires, lamps and
 * lightning are all light.
 */

import { seeded } from './skyline.min.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;

function smoothstep(edge0, edge1, x) {
    if (edge1 <= edge0) return x < edge0 ? 0 : 1;
    const t = clamp01((x - edge0) / (edge1 - edge0));
    return t * t * (3 - 2 * t);
}

/**
 * Where on the arc the weather is heading, 0 to 1, when `released` of a
 * run's `total` titans have set out: nothing until `from` of them have, and
 * all of it when the last one, which is the apex, has.
 */
export function aimOf(released, total, weather) {
    if (!(total > 0)) return 0;
    const share = clamp01(released / total);
    return clamp01((share - weather.from) / (1 - weather.from));
}

/**
 * The arc `seconds` later: moved toward `aim` by no more than `rate` of the
 * arc a second, and never back. A storm that has come in does not go out
 * again until the run is over.
 */
export function stepWeather(now, aim, seconds, weather) {
    // Time gone backward moves nothing: it is never allowed to go back.
    return clamp01(Math.max(now, Math.min(aim, now + seconds * weather.rate)));
}

/**
 * What the weather is at a point `at` on the arc: `wind`, `rain` and `dark`
 * each 0 to 1, `sea` the size of the waves as a share of their largest, and
 * `lightning`, whether a stroke may come.
 */
export function weatherAt(at, weather) {
    const p = clamp01(at);
    return {
        at: p,
        wind: smoothstep(weather.wind[0], weather.wind[1], p),
        rain: smoothstep(weather.rain[0], weather.rain[1], p),
        dark: smoothstep(weather.dark[0], weather.dark[1], p),
        sea: lerp(weather.sea.calm, 1, smoothstep(0, weather.sea.full, p)),
        lightning: p >= weather.lightning
    };
}

/** A 0xrrggbb number as [r, g, b], each 0 to 1, as seen on the screen. */
export function rgb(hex) {
    return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
}

const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/**
 * The look at a point on the arc: the fog's color, the sky's zenith, the sun
 * and the fill, each a color as seen on the screen (three numbers, 0 to 1)
 * and an intensity. At 0 it is the config's own dusk to the last digit, and
 * at 1 it is `weather.storm`. The fog's two distances are the config's at
 * every point.
 *
 * AND PAST THE DUSK, WHEN THE LINE HAS HELD (TASKS T9b): `clearing`, 0 to 1,
 * takes the look on from wherever the arc has it toward `weather.clear`, a
 * clear blue day, and says how far (`clear`). Only a won run's ending ever
 * asks for it; at 0 the look is the arc's own, exactly.
 */
export function lookAt(at, config, clearing = 0) {
    const k = weatherAt(at, config.weather).dark;
    const storm = config.weather.storm;
    const L = config.light;
    const look = {
        fog: mix3(rgb(config.fog.color), rgb(storm.fog), k),
        zenith: mix3(rgb(config.sky.zenith), rgb(storm.zenith), k),
        near: config.fog.near,
        far: config.fog.far,
        sun: { color: mix3(rgb(L.sun.color), rgb(storm.sun.color), k), intensity: lerp(L.sun.intensity, storm.sun.intensity, k) },
        fill: {
            color: mix3(rgb(L.sky.color), rgb(storm.sky.color), k),
            ground: mix3(rgb(L.sky.ground), rgb(storm.sky.ground), k),
            intensity: lerp(L.sky.intensity, storm.sky.intensity, k)
        }
    };
    const c = clamp01(clearing);
    if (c === 0) return look;
    const C = config.weather.clear;
    return {
        ...look,
        // How far the day has come, for what takes its own colors from it:
        // the clouds (backdropview.js) and the bay (sea.js).
        clear: c,
        fog: mix3(look.fog, rgb(C.fog), c),
        zenith: mix3(look.zenith, rgb(C.zenith), c),
        sun: { color: mix3(look.sun.color, rgb(C.sun.color), c), intensity: lerp(look.sun.intensity, C.sun.intensity, c) },
        fill: {
            color: mix3(look.fill.color, rgb(C.sky.color), c),
            ground: mix3(look.fill.ground, rgb(C.sky.ground), c),
            intensity: lerp(look.fill.intensity, C.sky.intensity, c)
        }
    };
}

/**
 * A look with a flash of lightning in it. `level` is the flash, 0 to 1. The
 * fog and the sky go toward the flash's color TOGETHER, so they are still
 * one color, and the fog's far distance eases out toward `reveal`, so what
 * stands between is dark against a bright fog. A level of 0 hands the look
 * back untouched.
 */
export function flashed(look, level, weather) {
    const k = clamp01(level);
    if (k === 0) return look;
    const F = weather.flash;
    const to = rgb(F.color);
    const share = k * F.strength;
    return {
        ...look,
        fog: mix3(look.fog, to, share),
        zenith: mix3(look.zenith, to, share),
        far: lerp(look.far, F.reveal, k)
    };
}

// ---- The lightning: when ------------------------------------------------------

/** A run's lightning, not yet begun. */
export function createStorm(strokes) {
    return { random: seeded(strokes.seed), released: 0, due: [], next: null, struck: 0 };
}

/**
 * Whether a stroke of lightning falls now. Called once a step of the rules
 * with the run's clock, whether the storm has reached lightning, how many
 * titans have been released, and when an air strike lands (or null).
 *
 *   - a stroke `after` seconds behind every release, which is what shows the
 *     newcomer standing in the fog;
 *   - and others between, `every[0]` to `every[1]` seconds apart.
 *
 * A stroke that would fall within `clear` seconds of an air strike's landing
 * is DROPPED, not put off: the strike's blasts have the frame to themselves.
 * Before the storm has reached lightning nothing is kept, so the first
 * stroke is never a backlog of them. (The weather never eases back, so
 * lightning that has begun does not stop until the run does.)
 */
export function stepStorm(storm, { time, lightning, released, strikeAt = null }, strokes) {
    const fresh = released > storm.released;
    storm.released = Math.max(storm.released, released);
    // A release in the dry is not remembered, so nothing is owed for it.
    if (!lightning) return false;
    if (fresh) storm.due.push(time + strokes.after);
    if (storm.next === null) storm.next = time + strokes.every[0] + storm.random() * (strokes.every[1] - strokes.every[0]);

    let wanted = false;
    while (storm.due.length && storm.due[0] <= time) {
        storm.due.shift();
        wanted = true;
    }
    if (storm.next <= time) {
        storm.next = time + strokes.every[0] + storm.random() * (strokes.every[1] - strokes.every[0]);
        wanted = true;
    }
    if (!wanted) return false;
    if (strikeAt !== null && Math.abs(strikeAt - time) < strokes.clear) return false;
    storm.struck += 1;
    return true;
}

// ---- The rain -------------------------------------------------------------------

/**
 * The rain's streaks: `count` of them in a box of air round the eye, each
 * `[x, y, z, phase]`. Corner Office's rain (www/office/js/weather.js), in
 * this game's box.
 */
export function rainStreaks(rain, count = rain.count) {
    const random = seeded(rain.seed);
    const { x, y, z } = rain.box;
    const pick = ([lo, hi]) => lo + random() * (hi - lo);
    return Array.from({ length: count }, () => [pick(x), pick(y), pick(z), random()]);
}

/**
 * Every streak's two ends at `seconds`, falling `fall` meters a second and
 * leaning with the wind, wrapping from the bottom of the box back to its
 * top, written into `out` (six numbers a streak). `lift` is where the box
 * sits: the eye's height.
 */
export function streakPositions(streaks, seconds, rain, lift = 0, out = new Float32Array(streaks.length * 6)) {
    const [lo, hi] = rain.box.y;
    const span = hi - lo;
    for (let i = 0; i < streaks.length; i++) {
        const [x, y, z, phase] = streaks[i];
        const dropped = (((hi - y) + seconds * rain.fall + phase * span) % span + span) % span;
        const top = hi - dropped + lift;
        const at = i * 6;
        out[at] = x;
        out[at + 1] = top;
        out[at + 2] = z;
        out[at + 3] = x + rain.length * rain.slant;
        out[at + 4] = top - rain.length;
        out[at + 5] = z;
    }
    return out;
}
