// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * line.js - the rest of the line, as arithmetic: what stands on the berm out
 * toward either end of it, and what holds the air over its flanks.
 *
 * ENTIRELY PURE. No THREE, no DOM, no clock. lineview.js draws the answers.
 *
 * WHY THIS EXISTS (Steve's look at the round after T6: "The
 * scene/environment could use more details when the user looks fully left
 * or right"). The gun turns sixty-five degrees either way and the frame
 * sees forty-five more, so a visitor at either limit is looking ALONG the
 * berm and a little behind it, and all that was there was its bare top.
 * This is what a line that size would have on it: a battery of howitzers
 * firing over the visitor's shoulder into the city, the stacks and tents
 * and the radio mast that feed them, and helicopters holding station over
 * the water at either end.
 *
 * IT IS THE BACKGROUND, AND KEEPS THE BACKGROUND'S MANNERS (ambient.js):
 * it decides nothing, its shells and rounds score nothing, it runs on the
 * run's own clock from a seeded plan, and with calmer effects its muzzles
 * do not flash.
 *
 * WHERE THINGS STAND IS CHOSEN BY BEARING, NOT BY A PLAN SEEN FROM ABOVE.
 * The eye is a meter and a half above the berm's top, so everything on it
 * is seen side on, at its own height, and two things on one bearing are one
 * clump (a line down the line of sight is a point). Each howitzer, stack,
 * tent and mast has a bearing and a distance of its own, all of them past
 * ninety degrees, where there is no titan, no icon and no neighbor's gun.
 *
 * A HELICOPTER NEVER HANGS IN FRONT OF A TITAN. Each holds station further
 * out to the side than the outermost lane ever runs, and tests/titan-line
 * walks every lane to hold that.
 */

import { seeded } from './stone.min.js';
import { boxPart as box, tubePart as tube, finPart as fin } from './landmarks.min.js';

const HALF = Math.PI / 2;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// ---- The howitzers ------------------------------------------------------------

/**
 * A howitzer's carriage, its muzzle toward -z and its wheels on the ground:
 * two wheels on an axle, the saddle the gun sits in, a shield, and two
 * trails splayed out behind with their spades dug in. The barrel is not
 * here: it moves (`barrelPieces`).
 */
export function howitzerParts(h) {
    const out = [];
    for (const side of [-1, 1]) {
        out.push(tube([h.wheel, 0.42, h.wheel], [side * h.track / 2, h.wheel / 2, 0], [0, 0, HALF], 1, { sides: 10, color: h.dark }));
        out.push(box([0.24, 0.26, h.trail], [side * (0.35 + Math.sin(h.splay) * h.trail / 2), 0.42, 0.5 + Math.cos(h.splay) * h.trail / 2], [0.05, side * h.splay, 0], 0.9));
        out.push(box([0.7, 0.5, 0.16], [side * (0.35 + Math.sin(h.splay) * h.trail), 0.25, 0.5 + Math.cos(h.splay) * h.trail], [0, side * h.splay, 0], 0.7));
    }
    out.push(box([h.track - 0.3, 0.34, 0.5], [0, h.wheel / 2, 0], [0, 0, 0], 0.85));
    out.push(box([0.9, h.trunnion - h.wheel / 2, 1.1], [0, (h.trunnion + h.wheel / 2) / 2, 0.1], [0, 0, 0], 0.92));
    // The shield, in two halves with the barrel between them.
    for (const side of [-1, 1]) {
        out.push(box([h.shield[0], h.shield[1], h.shield[2]], [side * (h.shield[0] / 2 + 0.28), h.trunnion + 0.1, -0.7], [0.2, 0, 0], 1));
    }
    return out;
}

/**
 * The pieces of a howitzer that recoil, in the gun's own frame: the middle
 * of each along the barrel's line from the trunnion (negative is toward the
 * muzzle), and its size across, up and along. The breech, the barrel, and
 * the brake at its muzzle.
 */
export function barrelPieces(h) {
    return [
        { name: 'breech', size: [0.62, 0.62, 1.5], along: 0.55 },
        { name: 'barrel', size: [h.bore, h.bore, h.barrel], along: -h.barrel / 2 },
        { name: 'brake', size: [h.bore * 1.9, h.bore * 1.5, 0.6], along: -h.barrel + 0.2 }
    ];
}

/**
 * When each howitzer fires, the same every run: `{ first, every }` for each
 * spot, no two in step.
 */
export function firePlan(spots, h) {
    const random = seeded(h.seed);
    return spots.map(() => {
        const every = h.every[0] + (h.every[1] - h.every[0]) * random();
        return { first: 1.5 + random() * every, every };
    });
}

/** How many times a howitzer has fired by `time`, were it firing the whole
 *  while. The view fires the difference between two frames. */
export function shotsBy(plan, time) {
    return time < plan.first ? 0 : 1 + Math.floor((time - plan.first) / plan.every);
}

/**
 * How far back the barrel is, in meters, `since` seconds after its round:
 * all of its kick at once, and run slowly out again by `settle`. A gun this
 * size does not snap back.
 */
export function recoilOf(since, h) {
    if (!(since >= 0) || since >= h.settle) return 0;
    const u = since / h.settle;
    return h.kick * (1 - u * u * (3 - 2 * u));
}

/**
 * Whether a muzzle may flash at `time`, when the last flash anywhere on the
 * line was at `last`: not within `flash.gap` seconds of it. Six guns on six
 * clocks will now and then fire together, and three flashes in one moment
 * is what the comfort rules exist to stop (config `comfort`). The gun still
 * fires, kicks and smokes. It is only the light that waits its turn.
 */
export function flashDue(time, last, flash) {
    return !(time - last < flash.gap);
}

/** The way a howitzer at `spot` points, as a unit vector: `spot.yaw` to the
 *  right of straight ahead, and tipped up by the gun's `lift`. */
export function boreOf(spot, h) {
    const flat = Math.cos(h.lift);
    return [Math.sin(spot.yaw) * flat, Math.sin(h.lift), -Math.cos(spot.yaw) * flat];
}

/** Where a howitzer's muzzle is, on a berm whose top is at `top`. */
export function muzzleOf(spot, h, top) {
    const dir = boreOf(spot, h);
    return [spot.x + dir[0] * h.barrel, top + h.trunnion + dir[1] * h.barrel, spot.z + dir[2] * h.barrel];
}

/**
 * The smoke a round leaves at the muzzle (motes.js): a few soft puffs
 * thrown on along the bore, stopped by the air and carried off downwind.
 */
export function muzzleSmoke(point, dir, seed, smoke) {
    const random = seeded(seed);
    const out = [];
    for (let i = 0; i < smoke.puffs; i++) {
        const speed = smoke.speed[0] + (smoke.speed[1] - smoke.speed[0]) * random();
        out.push({
            at: [point[0], point[1], point[2]],
            v: [dir[0] * speed + (random() - 0.5) * 2, dir[1] * speed + random() * 1.5, dir[2] * speed + (random() - 0.5) * 2],
            size: smoke.size[0] + (smoke.size[1] - smoke.size[0]) * random(),
            life: smoke.life[0] + (smoke.life[1] - smoke.life[0]) * random(),
            grow: smoke.grow, gravity: 0, drag: smoke.drag, wind: smoke.wind, color: smoke.color
        });
    }
    return out;
}

// ---- What feeds them ------------------------------------------------------------

/**
 * Every crate of every stack: `{ x, y, z, turn, width, height, depth, color }`
 * each, the same every time. A stack is `wide` by `deep` crates on the
 * ground and `high` of them tall, with some of its top course missing and
 * no crate quite square to the next. `top` is the ground they stand on.
 */
export function crateSpots(crates, top) {
    const random = seeded(crates.seed);
    const [w, h, d] = crates.size;
    const out = [];
    for (const stack of crates.stacks) {
        const cos = Math.cos(stack.turn || 0);
        const sin = Math.sin(stack.turn || 0);
        for (let level = 0; level < stack.high; level++) {
            for (let i = 0; i < stack.wide; i++) {
                for (let k = 0; k < stack.deep; k++) {
                    // The top course is never complete.
                    if (level > 0 && level === stack.high - 1 && random() < crates.missing) continue;
                    const lx = (i - (stack.wide - 1) / 2) * (w + 0.08);
                    const lz = (k - (stack.deep - 1) / 2) * (d + 0.08);
                    out.push({
                        x: stack.x + lx * cos + lz * sin, y: top + h * (level + 0.5), z: stack.z - lx * sin + lz * cos,
                        turn: (stack.turn || 0) + (random() - 0.5) * 0.08,
                        width: w, height: h, depth: d,
                        color: crates.colors[Math.floor(random() * crates.colors.length)]
                    });
                }
            }
        }
    }
    return out;
}

/**
 * A ridge tent, its ridge along z and its floor on the ground: the canvas,
 * which is a prism three sides round laid on its side, and a dark doorway
 * at one end.
 */
export function tentParts(tent) {
    const [wide, tall, long] = tent.size;
    // A three-sided tube a unit across is 0.866 wide and 0.75 tall, and its
    // middle is a third of the way up it.
    return [
        tube([wide / 0.866, long, tall / 0.75], [0, tall / 3, 0], [-HALF, 0, 0], 1, { sides: 3 }),
        box([wide * 0.22, tall * 0.5, 0.1], [0, tall * 0.25, -long / 2 - 0.02], [0, 0, 0], 1, tent.door)
    ];
}

/** A radio mast: a hut, a thin lattice of a mast on it, and two yards. */
export function radioParts(mast) {
    return [
        box([2.6, 2.2, 2.2], [0, 1.1, 0], [0, 0, 0], 0.9),
        tube([0.55, mast.height, 0.55], [0, mast.height / 2, 0], [0, 0, 0], 1, { taper: 0.3, sides: 4 }),
        box([2.4, 0.12, 0.12], [0, mast.height * 0.86, 0], [0, 0, 0], 0.8),
        box([1.5, 0.12, 0.12], [0, mast.height * 0.7, 0], [0, 0, 0], 0.8)
    ];
}

/** Whether a mast's lamp is lit at `time`: on for `lamp.on` of every
 *  `lamp.every` seconds, each mast out of step with the next. A slow wink,
 *  far under any rate that could trouble anyone. */
export function lampOn(index, time, lamp) {
    const t = (time + index * lamp.every * 0.43) / lamp.every;
    return (t - Math.floor(t)) * lamp.every < lamp.on;
}

// ---- The helicopters ----------------------------------------------------------

/**
 * A helicopter's body, its nose toward -z and its middle at the origin: a
 * cabin with a dark canopy, the engines over it, a tail boom with a swept
 * fin, two stub wings with a pod under each, and its skids. The rotors are
 * not here: they turn (`rotorParts`).
 */
export function heliParts(heli) {
    const dark = heli.glass;
    return [
        box([2.5, 2.5, 5.6], [0, 0, -0.5]),
        box([2.0, 1.6, 2.4], [0, -0.4, -4.3], [0, 0, 0], 0.94),
        box([2.1, 1.05, 2.3], [0, 0.6, -3.1], [-0.25, 0, 0], 1, dark),
        box([1.8, 0.9, 3.6], [0, 1.6, 0.3], [0, 0, 0], 0.86),
        box([0.3, 0.8, 0.3], [0, 2.3, 0], [0, 0, 0], 0.7),
        // The boom, the fin (raked back) and the small tailplane.
        box([0.75, 0.85, 7.4], [0, 0.35, 6], [0.04, 0, 0], 0.92),
        fin([2.6, 3.1, 0.3], [0, 2.1, 9.1], [0, HALF, 0], 0.96, { taper: 0.45, sweep: 0.5 }),
        box([3.2, 0.14, 0.9], [0, 0.8, 8.6], [0, 0, 0], 0.88),
        // The stub wings, and what hangs under them.
        box([6.4, 0.24, 1.3], [0, -0.3, -0.2], [0, 0, 0], 0.9),
        tube([0.72, 2.4, 0.72], [2.9, -0.75, -0.3], [HALF, 0, 0], 0.7, { sides: 8 }),
        tube([0.72, 2.4, 0.72], [-2.9, -0.75, -0.3], [HALF, 0, 0], 0.7, { sides: 8 }),
        // The skids and their struts.
        box([0.16, 0.16, 4.8], [1.25, -1.95, -0.9], [0, 0, 0], 0.6),
        box([0.16, 0.16, 4.8], [-1.25, -1.95, -0.9], [0, 0, 0], 0.6),
        box([2.6, 0.12, 0.12], [0, -1.6, -2.2], [0, 0, 0], 0.6),
        box([2.6, 0.12, 0.12], [0, -1.6, 0.6], [0, 0, 0], 0.6)
    ];
}

/** The main rotor: two blades crossed, about its own middle. */
export function rotorParts(rotor) {
    return [
        box([rotor.span, 0.1, rotor.chord], [0, 0, 0], [0, 0, 0], 1),
        box([rotor.chord, 0.1, rotor.span], [0, 0, 0], [0, 0, 0], 1),
        box([0.5, 0.3, 0.5], [0, 0, 0], [0, 0, 0], 0.8)
    ];
}

/**
 * Where a helicopter is at `time`, and how it hangs: `{ point, roll }`. It
 * holds its station, wandering a few meters about it on three slow swings
 * of different lengths, so it never repeats while anyone is watching, and
 * it leans the way it is sliding.
 */
export function heliAt(spot, index, time, helis) {
    const [dx, dy, dz] = helis.drift;
    const [rx, ry, rz] = helis.rate;
    const a = time * rx + index * 1.7;
    const b = time * ry + index * 2.3;
    const c = time * rz + index * 0.9;
    return {
        point: [spot.x + dx * Math.sin(a), spot.y + dy * Math.sin(b), spot.z + dz * Math.sin(c)],
        roll: helis.bank * Math.cos(a)
    };
}

/** How long a helicopter takes to break off and come back (`evadeOf`). */
export function evadeLength(evade) {
    return evade.go + evade.hold + evade.home;
}

/**
 * A HELICOPTER BREAKING OFF, struck by the visitor's own gun (friendly fire,
 * Steve, 2026-11-27): how far it is from where it would hang, `since`
 * seconds after the round found it, and how it is banked: `{ offset: [x,
 * y, z], roll }`, nothing at all before or after. It runs straight out from
 * the gun and climbs, banked hard into the break, holds off, and comes back
 * to its station, banked a little the other way, easing in and out of each.
 * Pure, so the rules (friends.js) and the view put it in one place.
 */
export function evadeOf(spot, since, evade) {
    if (!(since >= 0) || since >= evadeLength(evade)) return { offset: [0, 0, 0], roll: 0 };
    const far = Math.hypot(spot.x, spot.z) || 1;
    const side = Math.sign(spot.x) || 1;
    let share;
    let roll;
    if (since < evade.go) {
        const u = since / evade.go;
        share = 1 - (1 - u) * (1 - u);
        roll = side * evade.bank * Math.sin(Math.PI * u);
    } else if (since < evade.go + evade.hold) {
        share = 1;
        roll = 0;
    } else {
        const u = (since - evade.go - evade.hold) / evade.home;
        share = 1 - u * u * (3 - 2 * u);
        roll = -side * evade.bank * 0.4 * Math.sin(Math.PI * u);
    }
    return {
        offset: [(spot.x / far) * evade.out * share, evade.up * share, (spot.z / far) * evade.out * share],
        roll
    };
}

/** How far a helicopter's station is out to the side of the runway's line,
 *  at its nearest: its place less its wander. */
export function heliAside(spot, helis) {
    return Math.abs(spot.x) - helis.drift[0];
}

/** How much of the line's shooting there is, 0 to 1: the background's own
 *  strength, and none of it until a titan is OUT of the ground, or once a
 *  run has no titan left to shoot at. */
export function busy(titans, strength) {
    return titans.some((titan) => titan.living && titan.out) ? clamp01(strength) : 0;
}
