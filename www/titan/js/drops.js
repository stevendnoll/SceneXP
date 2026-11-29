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
 * soldiers there, and put out a stick each, timed so the middle of it
 * lands in the zone. Dropped into the city at large they would land among
 * the titans, and two kilometers off a man is under a pixel.
 *
 * A JUMPER falls free for a moment, carried on by the plane's speed until
 * the air takes it off him; his canopy fills and brakes him, and he comes
 * down slowly, drifting downwind and swinging under it; on the ground his
 * canopy collapses and he is gone a moment later (into the fight, which is
 * not drawn). NO TWO COME DOWN ALIKE (traitsOf): each leaves, opens, sinks,
 * swings and drifts in his own way, so a stick spreads out as it comes down
 * and lands over many seconds, not as one rigid line.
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

/** Where his lines meet the risers in his hands, left and right, in the
 *  figure's own meters (jumperParts). */
export const HANDS = [[-0.19, 2.15, 0], [0.19, 2.15, 0]];

/**
 * A PARATROOPER, NOT A BOX (Steve's QA, 2026-11-29: "The paratroopers'
 * bodies just look like dark/black rectangles - they don't read as
 * people"). In parts, in meters at life size, standing on the origin and
 * facing +z: legs together and a little bent for the landing, boots, a body
 * broader at the shoulders than the hips, the reserve on his chest and the
 * pack on his back, a face, a helmet, and both arms up on the risers, so
 * his hands are the top of him (`HANDS`), where his lines meet. `J` is the
 * config's `jumper`: `boot`, `face` and `hand` are colors of their own.
 */
export function jumperParts(J) {
    const parts = [
        box([0.4, 0.6, 0.26], [0, 1.19, 0], [0, 0, 0], 1),
        box([0.52, 0.15, 0.28], [0, 1.46, 0], [0, 0, 0], 0.95),
        box([0.3, 0.2, 0.12], [0, 1.13, 0.18], [0, 0, 0], 0.78),
        box([0.34, 0.46, 0.16], [0, 1.22, -0.2], [0, 0, 0], 0.82),
        box([0.15, 0.16, 0.17], [0, 1.6, 0.01], [0, 0, 0], 1, J.face),
        tube([0.27, 0.15, 0.3], [0, 1.74, 0], [0, 0, 0], 0.72, { taper: 0.7, sides: 8 })
    ];
    for (const side of [-1, 1]) {
        parts.push(
            box([0.15, 0.82, 0.18], [side * 0.095, 0.5, 0.03], [-0.1, 0, 0], side < 0 ? 0.9 : 0.85),
            box([0.14, 0.1, 0.28], [side * 0.095, 0.06, 0.08], [0, 0, 0], 1, J.boot),
            box([0.1, 0.62, 0.11], [side * 0.215, 1.8, 0], [0, 0, side * 0.083], 0.92),
            box([0.09, 0.1, 0.09], [side * HANDS[1][0], HANDS[1][1] - 0.03, 0], [0, 0, 0], 1, J.hand)
        );
    }
    return parts;
}

/**
 * A ROUND CANOPY FULL OF AIR, as `[radius, height]` from its skirt (at 0)
 * up to its crown (at 1), turned round its middle (a lathe): widest a third
 * of the way up, and its skirt pulled in by the lines (`SKIRT` of its
 * widest), as a real one is. Steve's QA, 2026-11-29: "could be a little
 * bigger/rounder" (it was a flattened half ball).
 */
export const CANOPY_PROFILE = [[0.86, 0], [0.97, 0.18], [1, 0.38], [0.94, 0.62], [0.76, 0.84], [0.46, 0.97], [0, 1]];
export const SKIRT = CANOPY_PROFILE[0][0];

/** When drop `k` (0, 1, 2...) goes in, on the setting's clock: its leading
 *  transport at the start of its pass. */
export function dropTime(k, D) {
    let t = D.first;
    for (let j = 0; j < k; j++) t += lerp(D.every[0], D.every[1], seeded(D.seed + j * 7919)());
    return t;
}

/** The middle of a `[low, high]` range. */
const middle = (range) => (range[0] + range[1]) / 2;

/** How long a man takes to come down `height` meters: falling free for
 *  `freefall` seconds, braked by his canopy over about `brake`, then at
 *  `sink`. */
function fallOf(height, freefall, sink, brake) {
    const fallen = 0.5 * G * freefall * freefall;
    const braking = Math.max(0, G * freefall - sink) * brake;
    return freefall + Math.max(0, height - fallen - braking) / sink;
}

/** How long a jumper of the middle sort takes from leaving the plane to the
 *  ground, from `height` over it. */
export function descentOf(D, height) {
    return fallOf(height, middle(D.freefall), middle(D.sink), middle(D.open) / 3);
}

/** How long the slowest man there could be takes: the longest of the free
 *  falls, the slowest sink, and no braking. Nobody takes longer. */
function slowestOf(D, height) {
    return Math.max(...D.freefall.map((free) => fallOf(height, free, D.sink[0], 0)));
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

/**
 * EACH MAN HIS OWN (Steve's QA, 2026-11-29: "Their descents seem too
 * uniform. All of the paratroopers lower at the same rate"). Drawn for man
 * `j` of transport `p` of a drop from a seed of his own, so the same man
 * comes down the same way every time the drop is drawn:
 *
 *   late     seconds he leaves early or late of his place in the stick
 *   freefall how long he falls before his canopy starts to fill
 *   open     how long it takes to fill; it brakes him over about a third
 *            of that (`brake`), not all at once
 *   sink     how fast he comes down under it (a heavier man faster)
 *   sway     how far he swings under it at most, `swing` radians a second,
 *            round an ellipse `cone` as wide as it is long, in a direction
 *            of its own (`plane`), from `phase`
 *   glide    how fast he drifts off the line, toward `heading`
 *   spin     how fast his canopy turns, and him under it
 *   size     his canopy's size, of the config's
 */
export function traitsOf(drop, p, j, D) {
    const r = seeded(D.seed + 0x2545f491 + 7919 * drop.k + 613 * p + 37 * j);
    const pick = (range) => lerp(range[0], range[1], r());
    const open = pick(D.open);
    return {
        late: (r() * 2 - 1) * D.late,
        freefall: pick(D.freefall),
        open,
        brake: open / 3,
        sink: pick(D.sink),
        sway: pick(D.sway),
        swing: pick(D.swing),
        cone: pick(D.cone),
        phase: r() * Math.PI * 2,
        plane: r() * Math.PI,
        glide: r() * D.glide,
        heading: r() * Math.PI * 2,
        spin: (r() * 2 - 1) * D.spin,
        size: pick(D.canopy.size)
    };
}

/** Where transport `p`'s stick stands along the pass, in gaps: the sticks
 *  share the gaps between them, so from the seat (looking across the pass,
 *  with the transports side by side down the line of sight) the men of one
 *  come down between the men of the other and not one behind another. */
const staggerOf = (p, D) => (p + 0.5) / D.planes - 0.5;

/** When jumper `j` of transport `p` leaves it (the `count` of a stick), and
 *  how far along the pass: his place in the stick, the middle of the sticks
 *  where they will be carried on to the zone, give or take his own `late`. */
export function exitOf(drop, p, j, D, count = D.jumpers, traits = traitsOf(drop, p, j, D)) {
    const s = D.across / 2 - drop.carry + ((j - (count - 1) / 2 + staggerOf(p, D)) * D.gap + traits.late) * D.speed;
    return { s, at: drop.at + (s + p * D.trail) / D.speed };
}

/**
 * Jumper `j` of transport `p` at `time`: `{ point, open, down, tilt, yaw,
 * size, landed }`, or null while he is still in the plane or once he has
 * gone. `point` is under his feet, and his canopy over it. `open` is how far
 * his canopy is open (0 falling free, 1 open), `down` how far it has
 * collapsed on the ground, `tilt` his swing as small turns about x and z
 * (the whole of him and his canopy swinging from its skirt), `yaw` which
 * way he and his canopy face, `size` his canopy's, and `wind` 0 to 1
 * (toward +x as everything else goes).
 */
export function jumperAt(drop, p, j, time, wind, D, count = D.jumpers) {
    const T = traitsOf(drop, p, j, D);
    const exit = exitOf(drop, p, j, D, count, T);
    const age = time - exit.at;
    if (!(age >= 0)) return null;
    const start = transportAt(drop, p, exit.at, D).point;
    const ground = drop.zone[1];
    // On the ground once he has come all the way down.
    const lands = fallOf(start[1] - ground, T.freefall, T.sink, T.brake);
    if (age >= lands + D.land + D.linger) return null;
    const flying = Math.min(age, lands);
    const free = Math.min(flying, T.freefall);
    const under = Math.max(0, flying - T.freefall);
    // Slowed from the speed he fell free at to his own sink, as it fills.
    const braking = Math.max(0, G * T.freefall - T.sink) * T.brake * (1 - Math.exp(-under / T.brake));
    const y = age >= lands ? ground : Math.max(ground, start[1] - 0.5 * G * free * free - braking - T.sink * under);
    const carried = drop.carry * (1 - Math.exp(-D.carry * flying));
    const open = smooth((age - T.freefall) / T.open);
    // His swing, round its ellipse, dying away over the last `settle`
    // seconds so he is still as he lands.
    const reach = T.sway * open * clamp01((lands - age) / D.settle);
    const phase = T.phase + T.swing * age;
    const a = reach * Math.sin(phase);
    const b = reach * T.cone * Math.cos(phase);
    const c = Math.cos(T.plane);
    const s = Math.sin(T.plane);
    return {
        point: [
            start[0] + drop.u[0] * carried + wind * D.drift * under + Math.cos(T.heading) * T.glide * under,
            y,
            start[2] + drop.u[1] * carried + Math.sin(T.heading) * T.glide * under
        ],
        open,
        down: clamp01((age - lands) / D.land),
        tilt: [a * c - b * s, a * s + b * c],
        yaw: Math.atan2(drop.u[0], drop.u[1]) + T.spin * under,
        size: T.size,
        landed: age >= lands
    };
}

/** How long after it goes in anything of a drop can still show: until the
 *  last man there could be, leaving as late as any can and coming down as
 *  slowly, is down and gone. */
export function dropLength(drop, D) {
    const last = (D.across / 2 - drop.carry + (((D.jumpers - 1) / 2 + staggerOf(D.planes - 1, D)) * D.gap + D.late) * D.speed + (D.planes - 1) * D.trail) / D.speed;
    const pass = (D.across + (D.planes - 1) * D.trail) / D.speed;
    return Math.max(pass, last + slowestOf(D, drop.height - drop.zone[1]) + D.land + D.linger + 1);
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
