// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * bombers.js - heavy bombers high over the field, and their contrails, as
 * arithmetic (Steve, 2026-11-25: "bombers fly high overhead leaving
 * contrails"). bomberview.js draws them.
 *
 * PURE. No THREE, no clock, no chance of its own: the same flights at the
 * same moments on the setting's clock, which never starts again, so a new
 * run does not bring a flight back that had gone.
 *
 * THEY DECIDE NOTHING, and they are the sky's: a V of bombers from behind
 * the seat and to one side, out over the field and away over the city, a
 * kilometer up (over the cloud deck), every point of the way inside the
 * lens's far plane (tests/titan-bombers). Overhead they are over the
 * visitor; far ahead they are about twenty degrees up, inside a wide frame
 * at rest, and their contrails reach from one to the other.
 *
 * A CONTRAIL IS WHERE THE PLANE HAS BEEN. Each point of one is a moment of
 * the plane's own path, as old as the time since: thin and new by the
 * plane, wide, drifting and faint far back, and gone after its life.
 */

import { seeded } from './stone.min.js';
import { boxPart as box, tubePart as tube } from './landmarks.min.js';

const lerp = (a, b, u) => a + (b - a) * u;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (u) => {
    const t = clamp01(u);
    return t * t * (3 - 2 * t);
};

/** A heavy bomber in parts (landmarks.js shapes), its nose toward +z: a
 *  long body, a long straight wing with four engines, a tailplane and a
 *  tall fin. Plain blocks: a kilometer up it is a couple of degrees across,
 *  and what reads is the cross of it. (A tube stands along y, so the body
 *  and the engines are laid down along z.) */
export function bomberParts(P) {
    const parts = [
        tube([P.body, P.length, P.body], [0, 0, 0], [Math.PI / 2, 0, 0], 1, { taper: 0.7, sides: 8 }),
        box([P.span, 0.7, P.chord], [0, 0.2, P.length * 0.06], [0, 0, 0], 0.9),
        box([P.tail, 0.5, P.chord * 0.6], [0, 0.6, -P.length * 0.44], [0, 0, 0], 0.9),
        box([0.6, P.fin, P.chord * 0.8], [0, P.fin / 2 + 0.8, -P.length * 0.42], [0, 0, 0], 0.85)
    ];
    for (const x of [-0.36, -0.18, 0.18, 0.36]) {
        parts.push(tube([1.6, 4.5, 1.6], [x * P.span, -0.4, P.length * 0.12], [Math.PI / 2, 0, 0], 0.75, { sides: 6 }));
    }
    return parts;
}

/**
 * When flight `k` (0, 1, 2...) sets out, on the setting's clock: the first
 * at `first`, then every `every[0]` to `every[1]` seconds.
 */
export function flightTime(k, B) {
    let t = B.first;
    for (let j = 0; j < k; j++) t += lerp(B.every[0], B.every[1], seeded(B.seed + j * 7919)());
    return t;
}

/**
 * Flight `k`: `{ k, at, from, to, dir, length, seconds }`. It comes from
 * behind the seat on one side and goes away over the city on the other,
 * the sides taken by turns and the rest drawn the same every time.
 */
export function flightOf(k, B, at = flightTime(k, B)) {
    const random = seeded(B.seed * 3 + k * 104729);
    const side = k % 2 === 0 ? -1 : 1;
    const from = [side * lerp(B.from.x[0], B.from.x[1], random()), B.height, B.from.z];
    const to = [-side * lerp(B.to.x[0], B.to.x[1], random()), B.height + B.climb, B.to.z];
    const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
    const length = Math.hypot(d[0], d[1], d[2]);
    return {
        k, at, from, to,
        dir: [d[0] / length, d[1] / length, d[2] / length],
        length, seconds: length / B.speed
    };
}

/**
 * Where plane `i` of a flight is at `time`, `{ point, dir, flying }`, or
 * null before it sets out: the leader on the line, each wingman `back`
 * behind and `aside` to one side by turns, in a V. After the flight's
 * length it has gone (`flying` false).
 */
export function planeAt(flight, i, time, B) {
    const run = (time - flight.at) * B.speed;
    if (run < 0) return null;
    const rank = Math.ceil(i / 2);
    const side = i === 0 ? 0 : (i % 2 ? -1 : 1);
    const back = rank * B.formation.back;
    const s = run - back;
    // The wing's way: across the line of flight, level.
    const flat = Math.hypot(flight.dir[0], flight.dir[2]) || 1;
    const right = [-flight.dir[2] / flat, 0, flight.dir[0] / flat];
    const aside = side * rank * B.formation.aside;
    return {
        point: [
            flight.from[0] + flight.dir[0] * s + right[0] * aside,
            flight.from[1] + flight.dir[1] * s,
            flight.from[2] + flight.dir[2] * s + right[2] * aside
        ],
        dir: flight.dir,
        flying: s >= 0 && s <= flight.length
    };
}

/** How many planes a flight has. */
export const planesOf = (B) => B.count;

/** How many points a contrail is drawn with, at most. */
export function trailLength(B) {
    return Math.ceil(B.trail.life / B.trail.step) + 2;
}

/**
 * Contrail `side` (-1 or 1, the outer engine on that side) of plane `i` at
 * `time`: its points from the oldest to the newest, each `{ point, width,
 * alpha, age }`. Each is where the engine was `age` seconds ago, carried
 * downwind since by `wind` (0 to 1, toward +x as the clouds go), as wide as
 * that age makes it, faint as it forms and as it dies. Empty before the
 * plane sets out and after the last of it has gone.
 */
export function trailOf(flight, i, side, time, wind, B) {
    const C = B.trail;
    const out = [];
    const flown = time - flight.at - (Math.ceil(i / 2) * B.formation.back) / B.speed;
    // Points every `step` seconds of the plane's own way, from as old as a
    // contrail lives (or as old as the flight) to where it forms behind it.
    const newest = Math.min(flown - C.gap / B.speed, flight.length / B.speed);
    const oldest = Math.max(0, flown - C.life);
    if (newest <= oldest) return out;
    const flat = Math.hypot(flight.dir[0], flight.dir[2]) || 1;
    const right = [-flight.dir[2] / flat, 0, flight.dir[0] / flat];
    const steps = Math.ceil((newest - oldest) / C.step);
    for (let n = 0; n <= steps; n++) {
        const s = Math.min(newest, oldest + n * C.step);
        const age = flown - s;
        const at = planeAt(flight, i, flight.at + s + (Math.ceil(i / 2) * B.formation.back) / B.speed, B);
        const u = clamp01(age / C.life);
        out.push({
            point: [
                at.point[0] + right[0] * side * C.engines + wind * C.drift * age,
                at.point[1],
                at.point[2] + right[2] * side * C.engines
            ],
            width: lerp(C.width[0], C.width[1], u),
            alpha: C.alpha * smooth(age / C.form) * (1 - smooth((u - (1 - C.fade)) / C.fade)),
            age
        });
        if (s >= newest) break;
    }
    return out;
}

/**
 * The flights that have anything in the sky at `time` (a plane flying or a
 * contrail not yet gone), oldest first.
 */
export function flightsAt(time, B) {
    const out = [];
    let at = B.first;
    for (let k = 0; k < 10000; k++) {
        if (k) at += lerp(B.every[0], B.every[1], seeded(B.seed + (k - 1) * 7919)());
        if (at > time) break;
        const flight = flightOf(k, B, at);
        const gone = flight.at + flight.seconds + (Math.ceil((B.count - 1) / 2) * B.formation.back) / B.speed + B.trail.life;
        if (time < gone) out.push(flight);
    }
    return out;
}
