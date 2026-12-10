// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * breach.js - the hole a titan leaves where it climbed out of the ground:
 * a ring of heaved-up slabs round a scorched pit, as arithmetic.
 *
 * ENTIRELY PURE. No THREE, no DOM, no clock. breachview.js draws the
 * answers, and motes.js throws what flies.
 *
 * WHY A RING OF SLABS, AND NOT A CRACK. A titan breaks ground seven hundred
 * meters out, and the seat is thirteen meters up, so the ground there is
 * seen at one degree: a crack drawn on it, however wide, is a line a pixel
 * thick (the lesson of the air strike's marker, and of the runway's
 * number). What reads at that angle STANDS UP. So the ground is heaved up
 * round the pit in slabs as tall as houses, which also hide the line where
 * a body the size of a tower passes through a flat plane.
 *
 * IT STAYS. Each titan leaves its own, for the rest of the run, so the far
 * end of the field is more broken with every arrival.
 */

import { seeded } from './stone.min.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));

/**
 * The slabs round one breach: `{ x, y, z, width, height, depth, turn, tilt,
 * at, paved }` each. `spot` is where the titan comes up (`{ x, z }`),
 * `height` how tall it is, and `dir` the way its lane runs (a unit `{ x, z }`),
 * which is LEFT OPEN: no slab stands within `mound.gap` radians of the way
 * it walks out. `turn` is about the upright and `tilt` leans a slab outward
 * from the pit. `at` is the share of the climb at which it is pushed up,
 * and `paved` whether it was runway. The same for the same seed.
 */
export function moundSpots(spot, height, dir, seed, mound, runwayHalf = 0) {
    const random = seeded(seed);
    const out = [];
    const forward = Math.atan2(dir.x, dir.z);
    const open = Math.PI * 2 - mound.gap * 2;
    for (let i = 0; i < mound.count; i++) {
        // Spread round the arc that is not the way out, each a little off
        // its place.
        const angle = forward + mound.gap + open * (i + 0.15 + random() * 0.7) / mound.count;
        const reach = height * (mound.ring[0] + (mound.ring[1] - mound.ring[0]) * random());
        const wide = height * (mound.size[0] + (mound.size[1] - mound.size[0]) * random());
        const tall = wide * (mound.tall[0] + (mound.tall[1] - mound.tall[0]) * random());
        const x = spot.x + Math.sin(angle) * reach;
        const z = spot.z + Math.cos(angle) * reach;
        out.push({
            x, y: tall * 0.3, z,
            width: wide, height: tall, depth: wide * (0.5 + 0.4 * random()),
            // Broadside to the pit, and leaning away from it.
            turn: angle + (random() - 0.5) * 0.5,
            tilt: mound.tilt[0] + (mound.tilt[1] - mound.tilt[0]) * random(),
            at: mound.from + (mound.by - mound.from) * random(),
            paved: Math.abs(x) <= runwayHalf
        });
    }
    return out;
}

/** The scorched pit itself: where, and how far across. */
export function pitOf(spot, height, mound) {
    return { x: spot.x, z: spot.z, radius: height * mound.pit };
}

/**
 * How much of a slab is up when the climb is `share` of the way through:
 * nothing before its own moment, all of it `mound.push` of the climb later,
 * and it comes up fast and settles.
 */
export function pushedAt(share, at, mound) {
    const t = clamp01((share - at) / mound.push);
    return 1 - (1 - t) * (1 - t);
}
