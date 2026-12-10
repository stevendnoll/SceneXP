// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * navy.js - the warship in the bay, as arithmetic (Steve, 2026-11-25: "a
 * warship in the bay firing its main guns"). navyview.js draws it.
 *
 * PURE. No THREE, no clock, no chance of its own: the same salvos at the
 * same moments, aimed at the same places, every run.
 *
 * IT DECIDES NOTHING (PRD 7.3). Its shells come down in the city the titans
 * come out of, far beyond any lane, and no titan is ever hurt by one. Like
 * the howitzers it fires only while a titan is out of the ground (line.js
 * `busy`), so a quiet field is quiet.
 *
 * IT LIES ACROSS THE LINE OF SIGHT. A long thing seen end on is a lump (a
 * line down the line of sight is a point), and the seat never moves, so the
 * ship is placed broadside to the gun (config `navy.ship.heading` is its
 * bearing from the seat less a quarter turn).
 *
 * Every distance is meters, every angle radians, and a bearing is from -z
 * (straight ahead) round toward +x (to the right), as everywhere here.
 */

import { seeded } from './stone.min.js';
import { boxPart as box, tubePart as tube } from './landmarks.min.js';

const lerp = (a, b, u) => a + (b - a) * u;

/** The way a bearing points on the ground, as [x, z]. */
const along = (bearing) => [Math.sin(bearing), -Math.cos(bearing)];

/** Wrap an angle into -pi..pi. */
export function wrap(angle) {
    return Math.atan2(Math.sin(angle), Math.cos(angle));
}

/**
 * THE WARSHIP, IN PARTS (landmarks.js shapes), everything fixed on it: the
 * hull with a fine bow and a squared stern, the deck, the superstructure
 * amidships with its bridge, a mast, the casing the two funnels stand on
 * and the funnels raked aft, an after house, and a barbette under every
 * turret. Its bow is toward -z, its waterline at 0. The turrets are not
 * here: they turn (`turretParts`).
 *
 * EVERYTHING STANDS ON SOMETHING (Steve's QA, 2026-11-27: "it looks like
 * the turrets and smokestacks are floating above the hull"). They were:
 * the after funnel's foot was six and a half meters over open deck, the
 * forward one ran past the end of the superstructure, and the raised
 * turret stood 3.4 meters up on a barbette 1.6 tall. Now the funnels stand
 * in a casing that runs from the superstructure to the after house, and
 * each barbette is part of the hull, as a real one is, from under the
 * deck up into its turret, however high that turret is raised.
 * tests/titan-navy holds every part to resting on another.
 */
export function warshipParts(N) {
    const S = N.ship;
    const L = S.length;
    const B = S.beam;
    // The deck's height over the water, and the middle of the hull.
    const above = S.hull - S.draft;
    const mid = above - S.hull / 2;
    const T = N.turret;
    const barbettes = N.turrets.map((turret) => {
        const [, floor, z] = turretLocal(turret, N);
        // From under the deck to a little into the turret's floor.
        const foot = above - T.sink;
        const head = floor + T.into;
        return tube([T.size[0] * 0.9, head - foot, T.size[0] * 0.9], [0, (foot + head) / 2, z], [0, 0, 0], 0.8, { sides: 10 });
    });
    // The casing: from the superstructure's after end to the after house's
    // forward end, the funnels' feet sunk into its roof.
    const casing = { from: -L * 0.07 + L * 0.1 - 1, to: L * 0.2 - L * 0.05 + 1, height: 6 };
    const funnel = (height, z) => {
        const foot = above + casing.height - 1;
        return tube([5, height, 6.5], [0, foot + height / 2, z], [0.1, 0, 0], 0.85, { sides: 8, color: S.dark });
    };
    return [
        box([B, S.hull, L * 0.78], [0, mid, L * 0.03]),
        // The bow, a block turned corner-on, and its stem.
        box([B * 0.7, S.hull, B * 0.7], [0, mid, -L * 0.39], [0, Math.PI / 4, 0], 0.95),
        box([B * 0.42, S.hull * 1.05, B * 0.42], [0, mid + 0.3, -L * 0.46], [0, Math.PI / 4, 0], 0.92),
        // The stern, squared off and a little lower.
        box([B * 0.92, S.hull * 0.9, L * 0.07], [0, mid - S.hull * 0.05, L * 0.45], [0, 0, 0], 0.9),
        box([B * 0.98, 0.5, L * 0.86], [0, above + 0.25, 0], [0, 0, 0], 1, S.deck),
        // The superstructure, its bridge, and the bridge's roof.
        box([B * 0.62, 7, L * 0.2], [0, above + 3.5, -L * 0.07], [0, 0, 0], 1, S.house),
        box([B * 0.5, 5, L * 0.08], [0, above + 9.5, -L * 0.12], [0, 0, 0], 0.96, S.house),
        box([B * 0.7, 1.2, L * 0.05], [0, above + 12.6, -L * 0.12], [0, 0, 0], 0.9, S.house),
        // The mast and its yard.
        tube([0.9, 24, 0.9], [0, above + 19, -L * 0.1], [0, 0, 0], 0.6, { sides: 6, color: S.dark }),
        box([8, 0.6, 0.6], [0, above + 25, -L * 0.1], [0, 0, 0], 0.6, S.dark),
        // The casing, and two funnels standing in it, raked aft (a turn
        // about x that is positive tips the top toward +z, the stern).
        box([B * 0.46, casing.height, casing.to - casing.from], [0, above + casing.height / 2, (casing.from + casing.to) / 2], [0, 0, 0], 0.97, S.house),
        funnel(10, L * 0.035),
        funnel(9, L * 0.125),
        // The after house.
        box([B * 0.5, 4, L * 0.1], [0, above + 2, L * 0.2], [0, 0, 0], 1, S.house),
        ...barbettes
    ];
}

/** A turret's housing, in parts, its guns toward -z and its floor at 0.
 *  Its barbette is the hull's (`warshipParts`), since it does not turn. */
export function turretParts(T) {
    const [w, h, l] = T.size;
    return [
        box([w, h, l], [0, h / 2, 0]),
        // The face, sloped back.
        box([w * 0.94, h * 0.8, 1.6], [0, h * 0.45, -l / 2 - 0.3], [0.35, 0, 0], 0.92)
    ];
}

/** Where each barrel stands across a turret's face, meters from its middle. */
export function barrelOffsets(T) {
    return Array.from({ length: T.barrels }, (_, i) => (i - (T.barrels - 1) / 2) * T.apart);
}

/** A turret's floor in the ship's own frame: on the deck, `along` toward
 *  the bow (which is toward -z), raised by its `lift`. */
export function turretLocal(turret, N) {
    const deck = N.ship.hull - N.ship.draft + 0.5;
    return [0, deck + turret.lift, -turret.along];
}

/**
 * Where a turret is in the world, for a ship placed at `place` (sea.js
 * shipAt, `{ x, y, z, heading }`). Aiming takes the ship as level: it
 * rolls a degree or two, which no eye can see at this distance in a gun's
 * train.
 */
export function turretWorld(place, turret, N) {
    const [lx, ly, lz] = turretLocal(turret, N);
    // The ship's local -z is its heading's way, and its local +x its right.
    const [fx, fz] = along(place.heading);
    const rx = -fz;
    const rz = fx;
    return [place.x + rx * lx - fx * lz, place.y + ly, place.z + rz * lx - fz * lz];
}

/** The bearing from one point to another on the ground. */
export function bearingTo(from, to) {
    return Math.atan2(to[0] - from[0], -(to[2] - from[2]));
}

/**
 * Turn a turret from `now` toward `want` (both bearings) by at most `most`
 * radians, the short way round.
 */
export function trainToward(now, want, most) {
    const d = wrap(want - now);
    return Math.abs(d) <= most ? want : wrap(now + Math.sign(d) * most);
}

/**
 * When salvo `k` (0, 1, 2...) is fired, on the run's clock: the first at
 * `first`, then every `every[0]` to `every[1]` seconds, drawn the same
 * every run.
 */
export function salvoTime(k, F) {
    let t = F.first;
    for (let j = 0; j < k; j++) t += lerp(F.every[0], F.every[1], seeded(F.seed + j * 7919)());
    return t;
}

/** The mark salvo `k` is aimed at: a point on the city's ground, the same
 *  every run. */
export function markOf(k, N) {
    const S = N.shells;
    const random = seeded(N.fire.seed * 3 + k * 104729);
    const range = lerp(S.range[0], S.range[1], random());
    const bearing = lerp(S.bearing[0], S.bearing[1], random());
    const [dx, dz] = along(bearing);
    return [dx * range, 0, dz * range];
}

/** Where turret `i`'s shells of salvo `k` come down: the salvo's mark and a
 *  little to one side, `height` up for the bloom over the rooftops. */
export function shellPoint(k, i, N) {
    const S = N.shells;
    const mark = markOf(k, N);
    const random = seeded(N.fire.seed * 5 + k * 31 + i * 7);
    const angle = random() * Math.PI * 2;
    const off = S.spread * Math.sqrt(random());
    return [mark[0] + Math.cos(angle) * off, S.height, mark[2] + Math.sin(angle) * off];
}

/** When turret `i` fires in salvo `k`, and when its shells come down. */
export function shotTime(k, i, N) {
    return salvoTime(k, N.fire) + i * N.fire.ripple;
}
export function landTime(k, i, N) {
    return shotTime(k, i, N) + N.shells.flight;
}

/**
 * Where a turret's muzzles are, as one point (the middle barrel's), when it
 * points along `bearing`: `barrel` meters out from its face, raised by the
 * guns' elevation. And the unit way they point.
 */
export function muzzleOf(at, bearing, N) {
    const T = N.turret;
    const [fx, fz] = along(bearing);
    const reach = T.size[2] / 2 + T.barrel;
    const flat = Math.cos(T.elevation) * reach;
    return {
        point: [at[0] + fx * flat, at[1] + T.size[1] * 0.55 + Math.sin(T.elevation) * reach, at[2] + fz * flat],
        dir: [fx * Math.cos(T.elevation), Math.sin(T.elevation), fz * Math.cos(T.elevation)]
    };
}

/**
 * How far back the barrels are, meters, `since` seconds after they fired:
 * all of the kick at once, and run slowly out again by `settle`.
 */
export function recoilOf(since, F) {
    if (!(since >= 0) || since >= F.settle) return 0;
    const u = since / F.settle;
    return F.kick * (1 - u * u * (3 - 2 * u));
}

/**
 * The dust a shell throws up where it comes down (motes.js): a few big soft
 * puffs, rising and spreading, that the wind takes.
 */
export function shellDust(point, seed, dust) {
    const random = seeded(seed);
    const out = [];
    for (let i = 0; i < dust.puffs; i++) {
        const speed = lerp(dust.speed[0], dust.speed[1], random());
        const angle = random() * Math.PI * 2;
        out.push({
            at: [point[0], point[1] * 0.5, point[2]],
            v: [Math.cos(angle) * speed * 0.6, speed, Math.sin(angle) * speed * 0.6],
            size: lerp(dust.size[0], dust.size[1], random()),
            life: lerp(dust.life[0], dust.life[1], random()),
            grow: dust.grow, gravity: 0, drag: dust.drag, wind: dust.wind, color: dust.color
        });
    }
    return out;
}
