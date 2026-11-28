// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * drops.js - paratroopers over the other fight, as arithmetic (Steve,
 * 2026-11-27: "Paratroopers that parachute down into the city").
 * dropview.js draws them.
 *
 * PURE. No THREE, no clock and no chance of its own: the drops are on the
 * setting's clock, as the bombers and the other fight are, so a new run
 * brings none back, and the same moment is the same sky.
 *
 * WHERE THEY HAVE A JOB. Each drop goes in over the other fight
 * (farfight.js): two transports cross the line of sight over a ZONE on the
 * far side of whichever arena has a bout on as they come down, behind the
 * soldiers there, and put out a stick each, timed so the middle man of it
 * lands in the zone. Dropped into the city at large they would land among
 * the titans, and two kilometers off a man is under a pixel.
 *
 * A JUMPER falls free for a moment, carried on by the plane's speed until
 * the air takes it off him; his canopy opens and he comes down slowly,
 * drifting downwind and swaying; on the ground his canopy collapses and he
 * is gone a moment later (into the fight, which is not drawn).
 *
 * IT DECIDES NOTHING: far beyond every lane, and behind every titan the
 * visitor can see, so none of it is ever in front of one.
 */

import { seeded } from './stone.min.js';
import { boxPart as box, tubePart as tube } from './landmarks.min.js';
import { cityGround } from './skyline.min.js';

const G = 9.81;
const lerp = (a, b, u) => a + (b - a) * u;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (u) => {
    const t = clamp01(u);
    return t * t * (3 - 2 * t);
};

/** A transport in parts (landmarks.js shapes), its nose toward +z: a deep
 *  body, a high straight wing with four engines under it, and a tall fin
 *  with the tailplane on top. (A tube stands along y, so the body and the
 *  engines are laid down along z.) */
export function transportParts(P) {
    const parts = [
        tube([P.body, P.length, P.body], [0, 0, 0], [Math.PI / 2, 0, 0], 1, { taper: 0.75, sides: 8 }),
        box([P.span, 0.6, P.chord], [0, P.body * 0.48, P.length * 0.08], [0, 0, 0], 0.9),
        box([0.6, P.fin, P.chord * 0.9], [0, P.body * 0.3 + P.fin / 2, -P.length * 0.42], [0, 0, 0], 0.85),
        box([P.tail, 0.45, P.chord * 0.7], [0, P.body * 0.3 + P.fin, -P.length * 0.45], [0, 0, 0], 0.9)
    ];
    for (const x of [-0.36, -0.2, 0.2, 0.36]) {
        parts.push(tube([1.3, 3.6, 1.3], [x * P.span, P.body * 0.3, P.length * 0.16], [Math.PI / 2, 0, 0], 0.75, { sides: 6 }));
    }
    return parts;
}

/** When drop `k` (0, 1, 2...) goes in, on the setting's clock: its leading
 *  transport at the start of its pass. */
export function dropTime(k, D) {
    let t = D.first;
    for (let j = 0; j < k; j++) t += lerp(D.every[0], D.every[1], seeded(D.seed + j * 7919)());
    return t;
}

/** How long a jumper takes from leaving the plane to the ground, from
 *  `height` over it. */
export function descentOf(D, height) {
    const free = 0.5 * G * D.freefall * D.freefall;
    return D.freefall + Math.max(0, height - free) / D.sink;
}

/**
 * Drop `k`: `{ k, at, arena, zone, u, right, from, carry, height }`. `bouts`
 * is farfight.js createBouts: its zone is `zone.out` beyond the middle of
 * the arena whose bout is on as the stick comes down, on the side away from
 * the seat, `u` the way the transports fly (across the line of sight, the
 * side they come from taken by turns), `from` where the leader starts its
 * pass, and `carry` how far a jumper is carried on along `u` after he
 * leaves the plane.
 */
export function dropOf(k, config, bouts, at = dropTime(k, config.drops)) {
    const D = config.drops;
    const lands = at + D.across / 2 / D.speed + descentOf(D, D.height);
    const arena = bouts.at(lands).arena;
    const far = Math.hypot(arena.x, arena.z) || 1;
    const away = [arena.x / far, arena.z / far];
    const zone = [arena.x + away[0] * D.zone.out, 0, arena.z + away[1] * D.zone.out];
    zone[1] = cityGround(zone[0], zone[2], config);
    const side = k % 2 === 0 ? 1 : -1;
    const u = [-away[1] * side, away[0] * side];
    const right = [-u[1], u[0]];
    const height = zone[1] + D.height;
    return {
        k, at, arena, zone, u, right, height,
        from: [zone[0] - u[0] * D.across / 2, height, zone[2] - u[1] * D.across / 2],
        carry: D.speed / D.carry
    };
}

/**
 * Where transport `p` of a drop is at `time`: `{ point, dir, flying }`,
 * or null before it starts. The leader on the line, each other `trail`
 * behind the one ahead and `aside` to one side by turns.
 */
export function transportAt(drop, p, time, D) {
    const s = (time - drop.at) * D.speed - p * D.trail;
    if (s < -D.trail * D.planes) return null;
    const side = p === 0 ? 0 : (p % 2 ? 1 : -1) * Math.ceil(p / 2);
    return {
        point: [
            drop.from[0] + drop.u[0] * s + drop.right[0] * side * D.aside,
            drop.height,
            drop.from[2] + drop.u[1] * s + drop.right[1] * side * D.aside
        ],
        dir: [drop.u[0], 0, drop.u[1]],
        flying: s >= 0 && s <= D.across
    };
}

/** How many jumpers each transport puts out: all of them, or a phone's
 *  `thin`. */
export const jumpersOf = (D, thin = 1) => Math.max(3, Math.round(D.jumpers * thin));

/** When jumper `j` of transport `p` leaves it (the `count` of a stick), and
 *  how far along the pass: the middle one where he will be carried on to
 *  the zone. */
export function exitOf(drop, p, j, D, count = D.jumpers) {
    const s = D.across / 2 - drop.carry + (j - (count - 1) / 2) * D.gap * D.speed;
    return { s, at: drop.at + (s + p * D.trail) / D.speed };
}

/**
 * Jumper `j` of transport `p` at `time`: `{ point, open, down, sway,
 * landed }`, or null while he is still in the plane or once he has gone.
 * `open` is how far his canopy is open (0 falling free, 1 open), `down`
 * how far it has collapsed on the ground, and `wind` 0 to 1 (toward +x as
 * everything else goes).
 */
export function jumperAt(drop, p, j, time, wind, D, count = D.jumpers) {
    const exit = exitOf(drop, p, j, D, count);
    const age = time - exit.at;
    if (!(age >= 0)) return null;
    const plane = transportAt(drop, p, exit.at, D);
    const start = plane.point;
    const ground = drop.zone[1];
    const fallen = 0.5 * G * D.freefall * D.freefall;
    // On the ground once he has come all the way down.
    const lands = D.freefall + Math.max(0, start[1] - fallen - ground) / D.sink;
    if (age >= lands + D.land + D.linger) return null;
    const flying = Math.min(age, lands);
    const free = Math.min(flying, D.freefall);
    const under = Math.max(0, flying - D.freefall);
    const carried = drop.carry * (1 - Math.exp(-D.carry * flying));
    const y = age >= lands ? ground : start[1] - 0.5 * G * free * free - D.sink * under;
    const open = smooth((age - D.freefall) / D.open);
    return {
        point: [start[0] + drop.u[0] * carried + wind * D.drift * under, y, start[2] + drop.u[1] * carried],
        open,
        down: clamp01((age - lands) / D.land),
        sway: D.sway * open * Math.sin(age * 0.9 + j * 1.7 + p * 2.3),
        landed: age >= lands
    };
}

/** How long after it goes in anything of a drop can still show. */
export function dropLength(drop, D) {
    const last = exitOf(drop, D.planes - 1, D.jumpers - 1, D);
    const pass = (D.across + (D.planes - 1) * D.trail) / D.speed;
    return Math.max(pass, last.at - drop.at + descentOf(D, drop.height - drop.zone[1]) + D.land + D.linger + 1);
}

/** Every drop with anything in the sky or on the ground at `time`, oldest
 *  first. */
export function dropsAt(time, config, bouts) {
    const D = config.drops;
    const out = [];
    let at = D.first;
    for (let k = 0; k < 100000; k++) {
        if (k) at += lerp(D.every[0], D.every[1], seeded(D.seed + (k - 1) * 7919)());
        if (at > time) break;
        const drop = dropOf(k, config, bouts, at);
        if (time < drop.at + dropLength(drop, D)) out.push(drop);
    }
    return out;
}
