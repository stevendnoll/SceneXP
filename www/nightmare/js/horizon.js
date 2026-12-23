// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * horizon.js - what stands past the last tree: the mountains, the moon and
 * the clouds, as plain arrays (Steve, 2026-12-22: "a mountain range in the
 * far distance, clouds in the sky").
 *
 * PURE. No three.js and no DOM, so the page (horizonview.js), the preview
 * script and the tests all have the same mountains.
 *
 * WHY THERE IS A MOON. The sky behind the treetops at night is two, three
 * and six of 255. Mountains and clouds put up there by themselves were black
 * shapes on black, seen at dusk, in a stroke of lightning and at sunrise,
 * and not for one second of the night between. So something up there gives
 * light. The moon does, and it is what the snow and the clouds are seen by.
 *
 * IT LIGHTS NOTHING ELSE. There is no moonlight on the ground, on a trunk or
 * on any of them: the rule of light has never counted the sky (PRD 5.1), and
 * the night is as dark as it was. What the moon gives is something for the
 * bare trees to be black against.
 *
 * AND THE STORM PUTS IT OUT. The cloud that comes over the stars in the
 * second act comes over the moon as well (`moonOut`), and the mountains go
 * with it. The last of the night is darker than the first.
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

/** The turn from one bearing to another, from -PI to PI. */
function turnTo(from, to) {
    let d = (to - from) % TURN;
    if (d > Math.PI) d -= TURN;
    if (d < -Math.PI) d += TURN;
    return d;
}

// ---- The mountains ------------------------------------------------------------

/**
 * How high the mountains stand at a place on them, as an elevation in
 * radians. `bearing` is which way it is from the seat and `back` how far up
 * the slope toward the crest, 0 at their feet and 1 along the skyline.
 *
 * Each peak is a cone whose sides are cut into ridges and gullies (`cuts`
 * of them, `cut` deep), and the mountains are whichever peak is highest
 * there. A peak's ridges are its own, by its place in the list.
 */
export function slopeAt(R, bearing, back) {
    let high = 0;
    for (let i = 0; i < R.peaks.length; i++) {
        const peak = R.peaks[i];
        const aside = turnTo(peak.at, bearing) / peak.wide;
        const under = 1 - back;
        const out = Math.hypot(aside, under);
        const round = Math.atan2(under, aside);
        // Two waves that do not keep time, so no two ridges are alike.
        const ridge = 0.6 * Math.abs(Math.sin(round * R.cuts / 2 + i * 1.7)) + 0.4 * Math.abs(Math.sin(round * R.cuts * 0.81 + i * 2.9));
        const fall = out * (1 + R.cut * (ridge - 0.5) * Math.min(1, out * 3));
        high = Math.max(high, peak.high * (1 - clamp01(fall)) ** R.curve);
    }
    return high;
}

/** The skyline: how high the mountains stand at a bearing, in radians. */
export function skylineAt(R, bearing) {
    return slopeAt(R, bearing, 1);
}

/** The bearings the mountains are built along, least first: every `step`
 *  from one end to the other, with the nearest one to each peak moved onto
 *  it, so every summit is a point and none is cut flat between two. */
export function rangeColumns(R) {
    const [from, to] = R.span;
    const count = Math.round((to - from) / R.step);
    const columns = Array.from({ length: count + 1 }, (_, i) => mix(from, to, i / count));
    for (const peak of R.peaks) {
        let nearest = 0;
        columns.forEach((bearing, i) => {
            if (Math.abs(bearing - peak.at) < Math.abs(columns[nearest] - peak.at)) nearest = i;
        });
        columns[nearest] = peak.at;
    }
    return columns;
}

/**
 * The mountains, as `{ position, night, moon, day, triangles }`: every
 * triangle its own three corners, each with one flat color, which is how
 * everything else in this scene is cut. `position` is from the eye.
 *
 * THREE COLORS A CORNER, for three kinds of light, and the view adds them
 * up: `night` is what the sky itself gives them (multiplied by however
 * bright the sky is, so a stroke of lightning lights them with it), `moon`
 * is the moon full on them, and `day` is a morning. `sun` is the bearing the
 * sun comes up at.
 *
 * THE MOON THAT LIGHTS THEM IS NOT QUITE WHERE THE MOON IS. It stands over
 * the mountains, so every slope the visitor can see has its back to it, and
 * a true one would light none of them. The light comes from its side of the
 * sky (`R.lit`), and nobody has ever asked a painting why.
 */
export function rangeArrays(R, sun = 0) {
    const random = seeded(R.seed);
    const columns = rangeColumns(R);
    const rows = R.rows;
    const summit = Math.max(...R.peaks.map((peak) => peak.high));
    const [near, far] = R.out;
    // Each corner twice: where it is drawn, and where it stands to be
    // lit, with the slopes laid back as far as real ones are. (What is
    // drawn is only as deep as the room between the trees and the stars.)
    const grid = columns.map((bearing, i) => Array.from({ length: rows + 1 }, (_, k) => {
        const back = k / rows;
        const edge = i === 0 || i === columns.length - 1;
        const loose = k === 0 || k === rows || edge ? 0 : 1;
        const at = bearing + (random() - 0.5) * R.step * R.loose * loose;
        const up = clamp01(back + (random() - 0.5) / rows * R.loose * loose);
        const rise = slopeAt(R, at, up) * (1 + (random() - 0.5) * R.rough * loose);
        const elevation = k === 0 ? -R.sunk : Math.max(-R.sunk, rise);
        const range = mix(near, far, up);
        const deep = far - (1 - up) * R.laid;
        const flat = [Math.sin(at), -Math.cos(at)];
        const tall = Math.tan(elevation) * range;
        return {
            drawn: [flat[0] * range, tall, flat[1] * range],
            stands: [flat[0] * deep, tall, flat[1] * deep],
            share: clamp01(elevation / summit)
        };
    }));

    const rock = linearOf(R.rock);
    const snow = linearOf(R.snow);
    const cold = linearOf(R.night);
    const pale = linearOf(R.moon.color);
    const gray = linearOf(R.day.sky);
    const warm = linearOf(R.day.sun);
    const haze = linearOf(R.day.haze);
    const moonWay = wayOf(R.lit.bearing, R.lit.elevation);
    const sunWay = wayOf(sun, R.day.elevation);

    const position = [];
    const night = [];
    const moon = [];
    const day = [];
    const face = (a, b, c) => {
        const u = b.stands.map((v, i) => v - a.stands[i]);
        const w = c.stands.map((v, i) => v - a.stands[i]);
        let n = unit([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]);
        if (n[1] < 0) n = n.map((v) => -v);
        const share = (a.share + b.share + c.share) / 3;
        // SNOW LIES HIGH, AND NOT ON WHAT IS TOO STEEP TO HOLD IT.
        const held = share + (n[1] - 0.6) * R.steep + (random() - 0.5) * R.patchy;
        const white = smooth(R.snowline - 0.05, R.snowline + 0.05, held);
        const own = 1 + (random() - 0.5) * R.grain;
        const stuff = rock.map((v, i) => mix(v, snow[i], white) * own);
        // They come up out of the dark: the feet of them are the night's.
        const out = mix(R.feet, 1, smooth(0.1, 0.65, share));
        const turned = Math.max(0, dot(n, moonWay));
        const byMoon = (R.moon.least + (1 - R.moon.least) * turned ** R.moon.hard) * R.moon.level * out;
        // (By the sky's own light too, so lightning finds the shape of them.)
        const bySky = out * (0.45 + 0.75 * turned);
        const bySun = Math.max(0, dot(n, sunWay)) * R.day.level;
        const veil = R.day.veil * (1 - share * 0.6);
        for (const corner of [a, b, c]) {
            position.push(...corner.drawn);
            for (let i = 0; i < 3; i++) {
                night.push(stuff[i] * cold[i] * bySky);
                moon.push(stuff[i] * pale[i] * byMoon);
                day.push(mix(stuff[i] * (gray[i] + warm[i] * bySun), haze[i], veil));
            }
        }
    };
    for (let i = 0; i + 1 < grid.length; i++) {
        for (let k = 0; k < rows; k++) {
            const [a, b, c, d] = [grid[i][k], grid[i + 1][k], grid[i][k + 1], grid[i + 1][k + 1]];
            // Wound to face the seat, and split one way and then the
            // other, so no row of facets all lean alike.
            if ((i + k) % 2) {
                face(a, b, c);
                face(c, b, d);
            } else {
                face(a, b, d);
                face(a, d, c);
            }
        }
    }
    return {
        position: Float32Array.from(position), night: Float32Array.from(night),
        moon: Float32Array.from(moon), day: Float32Array.from(day), triangles: position.length / 9
    };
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
