// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * rubble.js - what a titan throws: a boulder in the air, where it is, where
 * it comes down, and whether a round found it.
 *
 * ENTIRELY PURE. No THREE, no DOM, no clock. sim.js keeps the boulders of a
 * run and asks these, and rubbleview.js draws from the same answers.
 *
 * WHY IT EXISTS. Until this, nothing could hurt the emplacement before a
 * titan had walked the whole runway, so for the first minute of a run the
 * visitor was shooting at something that could not shoot back, and a call
 * for repairs had nothing to repair. A titan now tears a piece of rock off
 * itself as it comes and hurls it at the line. (This was the plan's open
 * question 9, kept back until a whole run could be played.)
 *
 * IT IS A TARGET, AND IT IS FAIR. A boulder is thrown only after a wind-up
 * the visitor can see (titans.js), it is the size of a house and glows as
 * a titan's seams do, it takes seconds to arrive, and a short burst on it
 * breaks it in the air, where it does nothing. Folding the thrower's knee
 * in the wind-up stops the throw. Only one that is let land costs anything.
 *
 * A BOULDER IS A FROM, A TO AND A TIME. Where it is, is worked out and
 * never stored (`rockAt`), like a titan: an arc from the hand that threw it
 * to a spot on the berm's face, in front of the gun and to one side, never
 * at the eye.
 */

const lerp = (a, b, t) => a + (b - a) * t;
const frac = (v) => v - Math.floor(v);

/**
 * The ranges at which a kind of titan throws, nearest last, on a
 * difficulty: the config's list for that kind, cut to as many throws as
 * the level allows a titan.
 */
export function throwsOf(kind, level, rubble) {
    return (rubble.throws[kind] || []).slice(0, Math.max(0, level.throws === undefined ? Infinity : level.throws));
}

/** How long a whole throw takes, wind-up to arm back at its side. */
export function throwSeconds(rubble) {
    return rubble.windup + rubble.fling + rubble.follow;
}

/**
 * Where the `count`th boulder of a run comes down: on the berm's forward
 * face, under its lip, to one side of the gun and then the other, a little
 * nearer or further out each time. Never at the seat.
 */
export function landingOf(count, rubble) {
    const side = count % 2 === 0 ? -1 : 1;
    const aside = lerp(rubble.land.aside[0], rubble.land.aside[1], frac(count * 0.6180339887498949));
    return [side * aside, rubble.land.y, rubble.land.z];
}

/** How many boulders one throw lets go of, on a difficulty (`volley`). */
export function volleyOf(level) {
    return Math.max(1, Math.floor(Number(level.volley) || 1));
}

/**
 * A boulder, just thrown: `titan` threw it from `from` (its hand), and it is
 * the `count`th of the run. Sized by its thrower, as strong as its size,
 * and worth what the thrower's kind is worth, by the difficulty.
 *
 * A THROW MAY LET GO OF SEVERAL (`of`, from `volleyOf`), and this is the
 * `nth` of them, from 0. Each of a volley is smaller and weaker than a
 * boulder thrown alone (`rubble.volley.size`, `.health`) and costs the line
 * as much. They leave the hand together and part in the air: each after
 * the first flies `slower` and arcs `higher` than the one before, and the
 * landing spots take turns either side of the gun, so they arrive one after
 * another, as targets of their own.
 */
export function createRock(id, titan, from, count, config, level, { of = 1, nth = 0 } = {}) {
    const R = config.rubble;
    const V = R.volley;
    const to = landingOf(count, R);
    const far = Math.hypot(to[0] - from[0], to[2] - from[2]);
    const scale = titan.build.height / 100;
    const part = of > 1;
    const hp = Math.round(R.health * scale * (part ? V.health : 1));
    return {
        id,
        by: titan.id,
        kind: titan.kind,
        from: [from[0], from[1], from[2]],
        to,
        // Over the ground it flies at one speed, so a throw from further
        // off is longer in the air.
        seconds: far / (R.speed * (1 - nth * V.slower)),
        peak: far * R.peak * (1 + nth * V.higher),
        t: 0,
        size: R.size * titan.build.height * (part ? V.size : 1),
        hp,
        maxHp: hp,
        damage: (R.damage[titan.kind] || R.damage.walker) * level.titanDamage
    };
}

/** How far through its flight a boulder is, 0 to 1. */
export function flightOf(rock) {
    return Math.max(0, Math.min(1, rock.t / rock.seconds));
}

/** Where a boulder is `u` of the way through its flight: an arc that stands
 *  `peak` meters over the straight line at its middle. */
export function arcOf(rock, u) {
    return [
        lerp(rock.from[0], rock.to[0], u),
        lerp(rock.from[1], rock.to[1], u) + 4 * rock.peak * u * (1 - u),
        lerp(rock.from[2], rock.to[2], u)
    ];
}

/** Where a boulder is now. */
export function rockAt(rock) {
    return arcOf(rock, flightOf(rock));
}

/** How fast a boulder is going now, as `[x, y, z]` meters a second. */
export function velocityOf(rock) {
    const u = flightOf(rock);
    return [
        (rock.to[0] - rock.from[0]) / rock.seconds,
        ((rock.to[1] - rock.from[1]) + 4 * rock.peak * (1 - 2 * u)) / rock.seconds,
        (rock.to[2] - rock.from[2]) / rock.seconds
    ];
}

/** Seconds until a boulder lands. */
export function timeLeft(rock) {
    return Math.max(0, rock.seconds - rock.t);
}

/**
 * Where a ray enters a boulder: the distance along it, or null. A boulder
 * is scored as a ball `forgive` times its own width, since it is tumbling
 * and nobody should lose a round to a corner that had just turned away.
 */
export function rayRock(origin, dir, rock, rubble) {
    const c = rockAt(rock);
    const r = rock.size / 2 * rubble.forgive;
    const ox = origin[0] - c[0];
    const oy = origin[1] - c[1];
    const oz = origin[2] - c[2];
    const b = ox * dir[0] + oy * dir[1] + oz * dir[2];
    const q = ox * ox + oy * oy + oz * oz - r * r;
    const disc = b * b - q;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const far = -b + root;
    if (far < 0) return null;
    return Math.max(0, -b - root);
}

/**
 * The first boulder a ray enters, of a list: `{ t, rock, point }`, or null.
 */
export function firstRock(origin, dir, rocks, rubble) {
    let best = null;
    for (const rock of rocks) {
        const t = rayRock(origin, dir, rock, rubble);
        if (t !== null && (!best || t < best.t)) best = { t, rock };
    }
    if (!best) return null;
    return { ...best, point: [origin[0] + dir[0] * best.t, origin[1] + dir[1] * best.t, origin[2] + dir[2] * best.t] };
}

/**
 * How much of the boulder in a titan's hand there is, `t` seconds into its
 * throw: it grows out of the fist over the wind-up, is whole as the arm
 * comes over, and is gone from the hand the moment it is flung.
 */
export function heldShare(t, rubble) {
    if (!(t >= 0) || t >= rubble.windup + rubble.fling) return 0;
    const u = Math.min(1, t / (rubble.windup * 0.8));
    return u * u * (3 - 2 * u);
}
