// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * armor.js - the tanks on the flanks, as arithmetic (Claude's proposal,
 * taken by Steve on 2026-11-27 with the raids and the paratroopers):
 * where each rolls to, which titan its gun is on, and when it fires.
 * armorview.js draws them.
 *
 * PURE. No THREE, no clock and no chance of its own. Where a tank is comes
 * from the setting's clock (it rolls up once, after the opening, and
 * stays), and when it fires from the run's (line.js firePlan, as the
 * howitzers do), so a pause holds both and a new run does not send it back.
 *
 * IT DECIDES NOTHING. Its shells are a tracer and a spark, and no titan is
 * hurt by one. It stands outside every lane, where no titan's foot comes
 * down, and from the seat it is always under the horizon, where no titan's
 * knee ever is (tests/titan-armor holds both). The visitor's own gun can
 * strike one, as it can the wheel and the warship: friends.js.
 *
 * A tank's frame: its front toward +z, its tracks on the ground at y 0.
 */

import { boxPart as box, tubePart as tube } from './landmarks.min.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (u) => {
    const t = clamp(u, 0, 1);
    return t * t * (3 - 2 * t);
};

/** Wrap an angle into -pi..pi. */
export function wrap(angle) {
    return Math.atan2(Math.sin(angle), Math.cos(angle));
}

/** A tank's hull and tracks in parts (landmarks.js shapes), its front
 *  toward +z: the turret and the gun turn, and are not here. */
export function hullParts(A) {
    const [w, h, l] = A.hull;
    const [tw, th, tl] = A.track;
    return [
        box([w, h, l], [0, th * 0.55 + h / 2, 0], [0, 0, 0], 1),
        // The glacis, sloped back at the front.
        box([w * 0.96, h * 0.7, 1.4], [0, th * 0.55 + h * 0.45, l / 2 + 0.3], [0.5, 0, 0], 0.92),
        box([tw, th, tl], [-(w / 2 + tw / 2 - 0.2), th / 2, 0], [0, 0, 0], 0.7, A.dark),
        box([tw, th, tl], [w / 2 + tw / 2 - 0.2, th / 2, 0], [0, 0, 0], 0.7, A.dark)
    ];
}

/** Its turret in parts, about the ring it turns on (at its middle, on the
 *  hull's top): the gun is not here, it is raised and kicks. */
export function turretParts(A) {
    const [w, h, l] = A.turret;
    return [
        box([w, h, l], [0, h / 2, -l * 0.12], [0, 0, 0], 0.95),
        box([w * 0.5, h * 0.5, 1.2], [0, h * 0.9, -l * 0.35], [0, 0, 0], 0.85, A.dark),
        tube([1.1, 0.5, 1.1], [0, -0.1, 0], [0, 0, 0], 0.8, { sides: 10 })
    ];
}

/** How high a tank's turret ring stands over its tracks. */
export function ringHeight(A) {
    return A.track[1] * 0.55 + A.hull[1];
}

/** How long tank `tank` takes to roll its way, easing in and out and
 *  never faster than `speed` (an eased roll's fastest is half again its
 *  mean). */
export function rollTime(tank, A) {
    return (1.5 * Math.hypot(tank.to[0] - tank.from[0], tank.to[1] - tank.from[1])) / A.speed;
}

/**
 * Where tank `tank` is at `clock` (the setting's): `{ x, z, heading,
 * rolling, arrived }`, its heading (from +z toward +x, as everything's)
 * along its way. At `from` until `start` + its `delay`, easing along to
 * `to`, and there after.
 */
export function tankAt(tank, clock, A) {
    const begin = A.start + tank.delay;
    const length = rollTime(tank, A);
    const raw = clamp((clock - begin) / length, 0, 1);
    // (A hair short of the end, by rounding, is the end.)
    const u = raw > 1 - 1e-9 ? 1 : raw;
    const s = smooth(u);
    const dx = tank.to[0] - tank.from[0];
    const dz = tank.to[1] - tank.from[1];
    return {
        x: tank.from[0] + dx * s,
        z: tank.from[1] + dz * s,
        heading: Math.atan2(dx, dz),
        rolling: u > 0 && u < 1,
        arrived: u >= 1
    };
}

/**
 * The titan a tank at `at` puts its gun on, of those it is told of
 * (main.js: `{ living, out, range, chest, focus }`), or null: one the line
 * is told to watch first, and otherwise the nearest to it, of those out of
 * the ground and within `reach`.
 */
export function targetOf(at, titans, A) {
    let best = null;
    let nearest = Infinity;
    for (const titan of titans) {
        if (!titan.living || !titan.out || !titan.chest) continue;
        const far = Math.hypot(titan.chest[0] - at.x, titan.chest[2] - at.z);
        if (far > A.reach) continue;
        const first = Boolean(titan.focus) && !(best && best.focus);
        if (!best || first || (Boolean(titan.focus) === Boolean(best.focus) && far < nearest)) {
            best = titan;
            nearest = far;
        }
    }
    return best;
}

/** Where a gun at `from` must point to put its shell on `to`: a bearing
 *  (from -z toward +x) and an elevation, held within `elevation`. */
export function layOf(from, to, A) {
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const dz = to[2] - from[2];
    return {
        bearing: Math.atan2(dx, -dz),
        pitch: clamp(Math.atan2(dy, Math.hypot(dx, dz)), A.elevation[0], A.elevation[1])
    };
}

/** A turret's bearing moved toward `want` by no more than `most`, the short
 *  way round. */
export function traverse(now, want, most) {
    const gap = wrap(want - now);
    return Math.abs(gap) <= most ? want : wrap(now + Math.sign(gap) * most);
}

/** Where a tank's gun ring is in the world, for a tank at `at`. */
export function ringOf(at, A) {
    return [at.x, ringHeight(A) * A.scale + A.turret[1] * 0.45 * A.scale, at.z];
}

/** Where its muzzle is, its gun on `bearing` raised `pitch`: the barrel's
 *  length out from the ring. */
export function muzzleOf(at, bearing, pitch, A) {
    const ring = ringOf(at, A);
    const reach = (A.turret[2] * 0.38 + A.barrel[1]) * A.scale;
    return [
        ring[0] + Math.sin(bearing) * Math.cos(pitch) * reach,
        ring[1] + Math.sin(pitch) * reach,
        ring[2] - Math.cos(bearing) * Math.cos(pitch) * reach
    ];
}

/** How far the hull is rocked back, radians, `since` seconds after a shot. */
export function rockOf(since, A) {
    if (!(since >= 0) || since >= A.gun.settle) return 0;
    const u = since / A.gun.settle;
    return A.rock * (1 - u) * (1 - u) * Math.cos(u * 9);
}
