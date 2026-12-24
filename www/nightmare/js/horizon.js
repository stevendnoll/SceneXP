// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * horizon.js - what is over the last tree: the moon and the clouds, as plain
 * arrays (Steve, 2026-12-22: "clouds in the sky").
 *
 * PURE. No three.js and no DOM, so the page (horizonview.js), the preview
 * script and the tests all have the same sky.
 *
 * THERE WERE MOUNTAINS HERE FOR A DAY (2026-12-22, asked for with the
 * clouds), and Steve had them out again after one look: "Could we please
 * remove the mountains from the background?" (2026-12-23). They are gone
 * whole, and nothing of them is left to switch back on.
 *
 * WHY THERE IS A MOON. The sky behind the treetops at night is two, three
 * and six of 255. Clouds put up there by themselves were black shapes on
 * black, seen at dusk, in a stroke of lightning and at sunrise, and not for
 * one second of the night between. So something up there gives light. The
 * moon does, and it is what the clouds are seen by.
 *
 * IT LIGHTS NOTHING ELSE. There is no moonlight on the ground, on a trunk or
 * on any of them: the rule of light has never counted the sky (PRD 5.1), and
 * the night is as dark as it was. What the moon gives is something for the
 * bare trees to be black against.
 *
 * AND THE STORM PUTS IT OUT. The cloud that comes over the stars in the
 * second act comes over the moon as well (`moonOut`). The last of the night
 * is darker than the first.
 *
 * Every direction here is a bearing from straight ahead, positive to the
 * right, and an elevation, both in radians and both from the visitor's eye.
 * Every color handed out is linear light, ready for a vertex.
 */

import { seeded } from './woods.min.js';

const TURN = Math.PI * 2;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const mix = (a, b, k) => a + (b - a) * k;
const smooth = (from, to, v) => {
    const t = clamp01((v - from) / (to - from));
    return t * t * (3 - 2 * t);
};
const unit = (v) => {
    const length = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / length, v[1] / length, v[2] / length];
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** A color as it is written, `0xrrggbb`, as linear light: `[r, g, b]`. */
export function linearOf(hex) {
    return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((c) => toLinear(c / 255));
}

/** The way a bearing and an elevation point, one unit long. */
export function wayOf(bearing, elevation) {
    const flat = Math.cos(elevation);
    return [Math.sin(bearing) * flat, Math.sin(elevation), -Math.cos(bearing) * flat];
}

// ---- Noise that has no edge -----------------------------------------------------

/**
 * A square of soft noise, `side` texels each way and 0 to 1, that meets
 * itself on every side. `cells` is how many lumps across the largest are,
 * and each of `octaves` after it is twice as fine and half as strong.
 */
export function noiseField(side, cells, octaves, seed) {
    const out = new Float32Array(side * side);
    let most = 0;
    let strength = 1;
    for (let octave = 0; octave < octaves; octave++) {
        const n = cells * 2 ** octave;
        const random = seeded(seed + octave * 7919);
        const lattice = Float32Array.from({ length: n * n }, () => random());
        for (let y = 0; y < side; y++) {
            const v = y / side * n;
            const y0 = Math.floor(v);
            const ky = smooth(0, 1, v - y0);
            const low = y0 % n * n;
            const high = (y0 + 1) % n * n;
            for (let x = 0; x < side; x++) {
                const u = x / side * n;
                const x0 = Math.floor(u);
                const kx = smooth(0, 1, u - x0);
                const left = x0 % n;
                const right = (x0 + 1) % n;
                out[y * side + x] += strength * mix(
                    mix(lattice[low + left], lattice[low + right], kx),
                    mix(lattice[high + left], lattice[high + right], kx), ky
                );
            }
        }
        most += strength;
        strength *= 0.5;
    }
    for (let i = 0; i < out.length; i++) out[i] /= most;
    return out;
}

// ---- The moon -------------------------------------------------------------------

/**
 * The moon's face, `side` texels square as RGBA bytes: a disc a little past
 * full, its dark seas from the same noise as the clouds, softened over a
 * texel at its rim and clear outside it.
 */
export function moonPixels(M) {
    const side = M.texels;
    const seas = noiseField(side, 3, 4, M.seed);
    const data = new Uint8Array(side * side * 4);
    const light = [(M.color >> 16) & 255, (M.color >> 8) & 255, M.color & 255];
    for (let y = 0; y < side; y++) {
        for (let x = 0; x < side; x++) {
            const u = (x + 0.5) / side * 2 - 1;
            const v = (y + 0.5) / side * 2 - 1;
            const out = Math.hypot(u, v);
            const sea = smooth(0.5, 0.62, seas[y * side + x]) * M.seas;
            // Its shaded limb: past full, so one side goes first.
            const limb = 1 - M.wane * smooth(0.45, 1.05, out * (0.62 - 0.5 * u - 0.3 * v) + 0.32);
            const o = (y * side + x) * 4;
            for (let i = 0; i < 3; i++) data[o + i] = Math.round(light[i] * (1 - sea) * limb);
            data[o + 3] = Math.round(255 * clamp01((1 - out) * side / 2));
        }
    }
    return data;
}

/** The glow round it, `side` texels square as RGBA bytes: strongest at the
 *  middle, and nothing before it reaches the edge. */
export function glowPixels(side) {
    const data = new Uint8Array(side * side * 4);
    for (let y = 0; y < side; y++) {
        for (let x = 0; x < side; x++) {
            const out = Math.hypot((x + 0.5) / side * 2 - 1, (y + 0.5) / side * 2 - 1);
            const v = Math.round(255 * clamp01(1 - out) ** 2.4);
            data.set([v, v, v, 255], (y * side + x) * 4);
        }
    }
    return data;
}

/** How much of the moon is out, 0 to 1: the front that closes over the stars
 *  (`cloud`, weather.js) closes over it, and a morning puts it out. */
export function moonOut(M, cloud = 0, morning = 0) {
    return (1 - smooth(M.closes[0], M.closes[1], cloud)) * (1 - clamp01(morning * 2.5));
}

// ---- The clouds -----------------------------------------------------------------

/**
 * The clouds' picture, `texels` square as RGBA bytes, meeting itself on every
 * side. Alpha is how thick a cloud is there. The color is how much light
 * comes through or off it: a thin edge is bright and a deep middle is dark,
 * with one side of each lump lighter than the other.
 */
export function cloudPixels(K) {
    const side = K.texels;
    const field = noiseField(side, K.cells, K.octaves, K.seed);
    const data = new Uint8Array(side * side * 4);
    const off = Math.max(1, Math.round(side / 48));
    for (let y = 0; y < side; y++) {
        for (let x = 0; x < side; x++) {
            const here = field[y * side + x];
            const beside = field[((y + off) % side) * side + (x + off) % side];
            const thick = smooth(K.open, K.open + K.soft, here);
            const tone = clamp01(1 - K.dark * smooth(K.open + K.soft * 0.35, K.open + K.soft * 1.6, here) + (here - beside) * K.relief);
            const o = (y * side + x) * 4;
            data[o] = data[o + 1] = data[o + 2] = Math.round(255 * tone);
            data[o + 3] = Math.round(255 * K.most * thick);
        }
    }
    return data;
}

/**
 * The ceiling the clouds are on, as `{ position, uv, night, moon, day, index,
 * triangles }`, from the eye: highest overhead and coming down to the ground
 * all the way round, out past everything else but the sky. THE PICTURE IS
 * LAID ON IT FLAT, by where each corner is over the ground, so the clouds
 * crowd together toward the horizon as clouds do.
 *
 * `moon` is the way to the moon and `sun` the way to the sunrise (`wayOf`):
 * a cloud is as bright as it is near either.
 */
export function cloudArrays(K, moon, sun) {
    const position = [];
    const uv = [];
    const night = [];
    const byMoon = [];
    const day = [];
    const tone = linearOf(K.night);
    const pale = linearOf(K.moon.color);
    const gray = linearOf(K.day.color);
    const warm = linearOf(K.day.sun);
    const corner = (range, bearing) => {
        const share = range / K.rim;
        const at = [Math.sin(bearing) * range, K.low + (K.high - K.low) * (1 - share * share), -Math.cos(bearing) * range];
        position.push(...at);
        uv.push(at[0] / K.across, at[2] / K.across);
        const way = unit(at);
        const off = Math.acos(Math.max(-1, Math.min(1, dot(way, moon))));
        const near = K.moon.close * Math.exp(-off / K.moon.within) + K.moon.round * Math.exp(-((off / K.moon.reach) ** 2)) + K.moon.far;
        const lit = Math.exp(-((Math.acos(Math.max(-1, Math.min(1, dot(way, sun)))) / K.day.reach) ** 2));
        for (let i = 0; i < 3; i++) {
            night.push(tone[i]);
            byMoon.push(pale[i] * near);
            day.push(mix(gray[i], warm[i], lit));
        }
    };
    corner(0, 0);
    for (const share of K.rings) for (let j = 0; j < K.sides; j++) corner(share * K.rim, j / K.sides * TURN);
    // Wound to be seen from under it.
    const index = [];
    for (let j = 0; j < K.sides; j++) {
        const next = (j + 1) % K.sides;
        index.push(0, 1 + j, 1 + next);
        for (let r = 1; r < K.rings.length; r++) {
            const inner = 1 + (r - 1) * K.sides;
            const outer = 1 + r * K.sides;
            index.push(inner + j, outer + j, inner + next, inner + next, outer + j, outer + next);
        }
    }
    return {
        position: Float32Array.from(position), uv: Float32Array.from(uv), night: Float32Array.from(night),
        moon: Float32Array.from(byMoon), day: Float32Array.from(day), index, triangles: index.length / 3
    };
}

/**
 * How far the clouds have gone over, `dt` seconds on, in meters each way:
 * downwind, `speed[0]` meters a second in still air and `speed[1]` in the
 * hardest. IT IS ADDED UP and never worked out from the clock, so a change
 * of wind changes how fast they go and not where they are. `at` is
 * `{ x, z }` and is changed. With `still` they stand.
 */
export function driftClouds(at, K, toward, wind, dt, still = false) {
    if (still) return at;
    const go = mix(K.speed[0], K.speed[1], clamp01(wind)) * Math.max(0, dt);
    at.x = (at.x + Math.sin(toward) * go) % K.across;
    at.z = (at.z - Math.cos(toward) * go) % K.across;
    return at;
}
