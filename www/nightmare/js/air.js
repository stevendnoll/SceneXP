// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * air.js - what hangs in the air: dust, and a few moths (TASKS N1).
 *
 * PURE. No three.js. airview.js draws what this places.
 *
 * A BEAM NOBODY CAN SEE IS A CIRCLE ON THE GROUND. What makes a flashlight
 * a beam is the air it passes through, so the air here is full of dust that
 * is only ever seen where the light is. Sweep the flashlight and a
 * different stretch of it lights up.
 *
 * THE DUST IS IN THE WORLD, NOT IN THE BEAM. Each mote has its own spot
 * round the seat and drifts a hand's width about it. Nothing follows the
 * flashlight, so the beam passes through the dust and the dust does not
 * come with it.
 *
 * THE MOTHS COME TO THE LIGHT. A few keep to the beam, a little way down
 * it, darting about as moths do, and a few circle the fire.
 *
 * EVERY ONE OF THEM IS LIT BY THE RULE (light.js). A mote's brightness is
 * the light the rule says reaches the place it is, the same arithmetic that
 * holds a figure there. So the air shows the visitor, honestly, where the
 * beam is: dust behind a trunk the beam cannot pass is dark, and where the
 * dust glows a figure would be held. (Not the other way about: dust only
 * shows in strong light, well over what holds a figure, so the far end of
 * the beam holds without a mote in it.)
 *
 * DUST SHOWS IN THE BEAM AND NOWHERE ELSE. The first sheet lit it by the
 * fire as well, and by anything from the sky, and every mote in the camp
 * glowed like a star. Dust is seen in a shaft of light against the dark,
 * so it is the beam's alone. A moth is lit by whatever it is near: pale in
 * the beam, and the fire's color at the fire.
 *
 * FOR A VISITOR WHO ASKS FOR LESS MOTION (`still`) the dust hangs where it
 * is and there are no moths.
 */

import { seeded } from './woods.min.js';
import { beamAt, fireAt, flareAt, torchPlace, aimDirection, turnByAim } from './light.min.js';

const TURN = Math.PI * 2;

/**
 * Where the dust hangs: `count` motes, each `{ x, y, z, phase }`, scattered
 * evenly over the ground of a shell round the seat and through its height.
 * `phase` is three numbers, a mote's own place in its drift. `A` is the
 * config's `air`.
 */
export function dustSpots(A, count, seed = A.seed) {
    const random = seeded(seed);
    const D = A.dust;
    const spots = [];
    for (let i = 0; i < count; i++) {
        // Even over the ground: the square root spreads them by area.
        const range = Math.sqrt(D.from ** 2 + random() * (D.to ** 2 - D.from ** 2));
        const bearing = random() * TURN;
        spots.push({
            x: Math.sin(bearing) * range,
            y: 0.15 + random() * (D.height - 0.15),
            z: -Math.cos(bearing) * range,
            phase: [random() * TURN, random() * TURN, random() * TURN]
        });
    }
    return spots;
}

/** Where a mote of dust is at `t` seconds: drifting about its own spot. */
export function dustAt(spot, t, A, still = false) {
    if (still) return { x: spot.x, y: spot.y, z: spot.z };
    const D = A.dust;
    const turn = t * D.rate * TURN;
    return {
        x: spot.x + D.drift * Math.sin(turn + spot.phase[0]),
        y: spot.y + D.drift * 0.6 * Math.sin(turn * 0.7 + spot.phase[1]),
        z: spot.z + D.drift * Math.sin(turn * 1.3 + spot.phase[2])
    };
}

/**
 * The moths: `[{ kind, along, orbit, lift, phase }]`, the beam's first and
 * then the fire's. `along` is how far down the beam one keeps, 0 to 1.
 * `orbit` and `lift` are how wide and how high one circles the fire.
 */
export function mothList(A, seed = A.seed + 1) {
    const random = seeded(seed);
    const M = A.moths;
    const moths = [];
    for (let i = 0; i < M.beam + M.fire; i++) {
        moths.push({
            kind: i < M.beam ? 'beam' : 'fire',
            along: random(),
            orbit: M.orbit[0] + random() * (M.orbit[1] - M.orbit[0]),
            lift: M.lift[0] + random() * (M.lift[1] - M.lift[0]),
            phase: [random() * TURN, random() * TURN, random() * TURN]
        });
    }
    return moths;
}

/**
 * Where a moth is at `t` seconds, for a view `{ yaw, pitch }`. One of the
 * beam's keeps to its own stretch of the beam and darts about it. One of
 * the fire's goes round the fire. `C` is the whole config.
 */
export function mothAt(moth, t, view, C) {
    const M = C.air.moths;
    const beat = t * M.rate * TURN;
    const dart = {
        x: M.flutter * (Math.sin(beat + moth.phase[0]) + 0.5 * Math.sin(beat * 2.3 + moth.phase[1])),
        y: M.flutter * (Math.sin(beat * 1.4 + moth.phase[1]) + 0.5 * Math.sin(beat * 3.1 + moth.phase[2])),
        z: M.flutter * Math.sin(beat * 0.8 + moth.phase[2])
    };
    if (moth.kind === 'fire') {
        const round = moth.phase[0] + t * M.rate * 0.35 * TURN;
        return {
            x: C.fire.at.x + Math.cos(round) * moth.orbit + dart.x * 0.5,
            y: moth.lift + dart.y * 0.5,
            z: C.fire.at.z + Math.sin(round) * moth.orbit + dart.z * 0.5
        };
    }
    const from = torchPlace(view.yaw, view.pitch, C);
    const axis = aimDirection(view.yaw, view.pitch);
    const out = M.near + (M.far - M.near) * moth.along;
    // Its darting is across the beam, in the view's own frame.
    const across = turnByAim(dart, view.yaw, view.pitch);
    return {
        x: from.x + axis.x * out + across.x,
        y: Math.max(0.1, from.y + axis.y * out + across.y),
        z: from.z + axis.z * out + across.z
    };
}

/**
 * THE BATS (2026-12-21): `[{ range, height, turn, speed, lobes, phase }]`.
 * Each has a ring round the camp, `range` out and `height` up, that it
 * flies one way round (`turn`, 1 or -1) at `speed` meters a second.
 * `lobes` is how many times in a round it comes in and goes out again.
 * `A` is the config's `air`.
 */
export function batList(A, count = A.bats.count, seed = A.seed + 2) {
    const random = seeded(seed);
    const B = A.bats;
    const within = (band) => band[0] + random() * (band[1] - band[0]);
    const bats = [];
    for (let i = 0; i < count; i++) {
        bats.push({
            range: within(B.range),
            height: within(B.height),
            turn: random() < 0.5 ? -1 : 1,
            speed: within(B.speed),
            lobes: 2 + Math.floor(random() * 3),
            phase: [random() * TURN, random() * TURN, random() * TURN]
        });
    }
    return bats;
}

/**
 * Where a bat is at `t` seconds: `{ x, y, z, heading, flap }`. It goes
 * round its ring, in toward the camp and out again `lobes` times a round
 * and up and down at a pace of its own, so it is never on the same line
 * twice running. `heading` is the bearing it flies along, and `flap` where
 * its wings are in their beat, -1 (down) to 1 (up). `B` is the config's
 * `air.bats`.
 */
export function batAt(bat, t, B) {
    const round = bat.phase[0] + bat.turn * t * bat.speed / bat.range;
    const out = bat.range * (1 + B.wander * Math.sin(round * bat.lobes + bat.phase[1]));
    const y = bat.height * (1 + B.swoop * Math.sin(round * 1.7 + bat.phase[2]))
        + 0.25 * Math.sin(t * 2.3 + bat.phase[1]);
    // It flies along its ring, and turns in and out as the ring does.
    const inward = bat.range * B.wander * bat.lobes * Math.cos(round * bat.lobes + bat.phase[1]);
    const heading = round + Math.PI / 2 - Math.atan2(inward, out) + (bat.turn > 0 ? 0 : Math.PI);
    return {
        x: Math.sin(round) * out,
        y: Math.max(B.floor, y),
        z: -Math.cos(round) * out,
        heading,
        flap: Math.sin(t * B.flap * TURN + bat.phase[2])
    };
}

/**
 * How bright a bat is, as `{ beam, fire, flare, sky }`, each 0 to 1: by
 * the flashlight's light where it is, the fire's, a flare's and a stroke
 * of lightning's, which are four colors. All of one at `lit` times the
 * light that holds a figure, so a bat crossing the beam ten meters out is
 * plainly lit, and one at the far end of it is a little.
 *
 * (Dust shows only in light far stronger than reaches where a bat flies:
 * lit by dust's rule a bat in the beam stayed dark, which a test found.)
 */
export function batGlow(point, state, C, woods = null) {
    const full = C.light.hold * C.air.bats.lit;
    const share = (light) => Math.max(0, Math.min(1, light / full));
    return {
        beam: state.torch === false ? 0 : share(beamAt(point, state, C, woods)),
        fire: share(fireAt(point, state.fuel || 0, C, state.dip || 0)),
        flare: share(flareAt(point, C) * Math.max(0, Math.min(1, Number(state.flare) || 0))),
        sky: share(state.sky || 0)
    };
}

/** How many of the bats are out: none for a visitor who asks for less
 *  motion (a bat is nothing but its flight), none in the rain or by day,
 *  and otherwise the `share` of them that the hour has. */
export function batsOut(count, share, rain, B, still = false) {
    if (still || !(share > 0) || rain > B.rain) return 0;
    return Math.max(0, Math.min(count, Math.round(count * share)));
}

/** How bright a point in the air is for the light reaching it, 0 to 1:
 *  nothing under the light dust first shows at, and all of it at the light
 *  it is brightest in. */
export function glowOf(light, A) {
    return Math.max(0, Math.min(1, (light - A.glow.from) / (A.glow.full - A.glow.from)));
}

/**
 * How bright a mote of dust is, 0 to 1: the BEAM's light where it is, and
 * no other. `state` is light.js lightAt's, and `woods` what may stand
 * between the mote and the flashlight.
 */
export function dustGlow(point, state, C, woods = null) {
    if (state.torch === false) return 0;
    return glowOf(beamAt(point, state, C, woods), C.air);
}

/**
 * How bright a moth is, as `{ beam, fire }`, each 0 to 1: by the beam's
 * light and by the fire's, which are different colors.
 */
export function mothGlow(point, state, C, woods = null) {
    return {
        beam: dustGlow(point, state, C, woods),
        fire: glowOf(fireAt(point, state.fuel || 0, C, state.dip || 0), C.air)
    };
}
