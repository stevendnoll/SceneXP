// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * friends.js - what is on our side and in the gun's reach, as the rules see
 * it: the observation wheel, the control tower, the warship in the bay and
 * the helicopters, where a round meets them, and what it does to them.
 *
 * FRIENDLY FIRE (Steve, 2026-11-27: "It would be cool if the user could
 * shoot down the helicopters and do damage to things like the warship,
 * ferris wheel, control tower, and container ship. Even though it
 * represents friendly fire it would make the scene seem more realistic and
 * interactive."). He took the recommendation that EVERYTHING REACTS AND
 * NOTHING DIES: a round that meets one of these stops there and leaves its
 * mark, enough of them set it alight, a helicopter that is struck breaks
 * off and comes back, and none of it is ever brought down. The freighter
 * is out of reach (900 meters off, at 68 degrees: the gun turns 65 and a
 * round carries 760), so it is not here.
 *
 * IT DECIDES NOTHING OF THE FIGHT. A round that meets a friend is a round
 * that met nothing a titan could feel; a rocket that meets one bursts there
 * as it would anywhere. A friend's wear is kept here only so a run is the
 * same however it is drawn, and the view (friendview.js) shows it.
 *
 * THE SHAPES ARE NEAR ENOUGH WHAT IS DRAWN, and the view finds the exact
 * surface for its marks by casting the round's own line at what is drawn.
 * The wheel is its ring (rims and gondolas, the spokes' gaps let a round
 * through), its hub and its legs; the tower its shaft and its glass cab;
 * the warship its parts and turrets as boxes in its own frame, a little
 * larger, since it rides the swell and the rules do not follow it; a tank
 * its hull, tracks and the turn of its turret, where the setting's clock
 * has rolled it (armor.js); and a
 * helicopter a ball round its middle, wherever the setting's clock and its
 * own breaking off have it (line.js heliAt, evadeOf).
 *
 * AND WATER IS NOT GROUND (`groundOrSea`). The plain is at height 0 and the
 * bay 8.6 meters under it, so a round that came down over the water was
 * stopped in the air over it, and the warship's hull, which is under the
 * plain's height, could not be reached at all. Now a round that crosses
 * the plain's height off the land goes on down to the sea.
 *
 * Pure: no THREE, no clock of its own. Every distance is meters.
 */

import { wheelSite } from './skyline.min.js';
import { isLand } from './world.min.js';
import { heliAt, evadeOf, evadeLength } from './line.min.js';
import { warshipParts, turretLocal } from './navy.min.js';
import { shipAt } from './sea.min.js';
import { tankAt, hullParts, turretParts, ringHeight } from './armor.min.js';

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const along = (o, d, t) => [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];

/** The kinds of friend there are. */
export const KINDS = Object.freeze(['wheel', 'tower', 'warship', 'heli', 'tank']);

/** Turn [x, y, z] about the up axis by `a`, as three.js's rotation.y does. */
export function turnY(v, a) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
}

/** Turn [x, y, z] by Euler angles `turn` in three.js's own order (XYZ). */
function turnXYZ(v, turn) {
    const [rx, ry, rz] = turn;
    let [x, y, z] = v;
    // Z first, then Y, then X: the matrix is X Y Z.
    [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
    [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
    [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
    return [x, y, z];
}

// ---- Where a ray meets things ---------------------------------------------------

/** Where a ray from `o` along unit `d` first meets a ball at `c`, `r` round,
 *  or null. */
export function rayBall(o, d, c, r) {
    const oc = [o[0] - c[0], o[1] - c[1], o[2] - c[2]];
    const b = dot(oc, d);
    const disc = b * b - (dot(oc, oc) - r * r);
    if (disc < 0) return null;
    const s = Math.sqrt(disc);
    const t = -b - s >= 0 ? -b - s : -b + s;
    return t >= 0 ? t : null;
}

/**
 * Where a ray meets a rod from `a` to `b`, `r` round, near enough: where
 * it passes nearest the rod, if that is within `r` of it, less the way back
 * to its skin. Or null.
 */
export function rayRod(o, d, a, b, r) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const w = [o[0] - a[0], o[1] - a[1], o[2] - a[2]];
    const B = dot(d, u);
    const C = dot(u, u);
    const D = dot(d, w);
    const E = dot(u, w);
    const den = C - B * B;
    let s = den > 1e-9 ? (E - B * D) / den : 0;
    s = Math.max(0, Math.min(1, s));
    const t = Math.max(0, B * s - D);
    const p = along(o, d, t);
    const q = [a[0] + u[0] * s, a[1] + u[1] * s, a[2] + u[2] * s];
    const gap = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    if (gap > r) return null;
    return Math.max(0, t - Math.sqrt(r * r - gap * gap));
}

/** Where a ray first meets a box from `min` to `max` (its own frame), or
 *  null. One that starts inside meets it at once. */
export function rayBox(o, d, min, max) {
    let near = 0;
    let far = Infinity;
    for (let k = 0; k < 3; k++) {
        if (Math.abs(d[k]) < 1e-12) {
            if (o[k] < min[k] || o[k] > max[k]) return null;
            continue;
        }
        let t1 = (min[k] - o[k]) / d[k];
        let t2 = (max[k] - o[k]) / d[k];
        if (t1 > t2) [t1, t2] = [t2, t1];
        near = Math.max(near, t1);
        far = Math.min(far, t2);
        if (near > far) return null;
    }
    return near;
}

/** Where a ray first meets the side of an upright post at `(cx, cz)`, `r`
 *  round, from `y0` to `y1` high, or null. */
export function rayPost(o, d, cx, cz, r, y0, y1) {
    const ox = o[0] - cx;
    const oz = o[2] - cz;
    const a = d[0] * d[0] + d[2] * d[2];
    if (a < 1e-12) return null;
    const b = ox * d[0] + oz * d[2];
    const disc = b * b - a * (ox * ox + oz * oz - r * r);
    if (disc < 0) return null;
    const s = Math.sqrt(disc);
    for (const t of [(-b - s) / a, (-b + s) / a]) {
        if (t < 0) continue;
        const y = o[1] + d[1] * t;
        if (y >= y0 && y <= y1) return t;
    }
    return null;
}

/**
 * Where a ray comes down: on the plain (height 0) if that is land, and on
 * the sea (`sea.level`) if it is not. `{ t, point, water }`, or null for a
 * ray that never comes down.
 */
export function groundOrSea(origin, dir, config) {
    if (!(dir[1] < -1e-9)) return null;
    const t = -origin[1] / dir[1];
    const point = along(origin, dir, t);
    if (isLand(point[0], point[2], config)) return { t, point: [point[0], 0, point[2]], water: false };
    const down = (config.sea.level - origin[1]) / dir[1];
    const sea = along(origin, dir, down);
    return { t: down, point: [sea[0], config.sea.level, sea[2]], water: true };
}

// ---- The friends ----------------------------------------------------------------

/** A part's box in its owner's frame, `pad` larger every way. */
function boundsOf(part, pad) {
    const [w, h, l] = part.size;
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (const x of [-w / 2, w / 2]) {
        for (const y of [-h / 2, h / 2]) {
            for (const z of [-l / 2, l / 2]) {
                const c = turnXYZ([x, y, z], part.turn);
                for (let k = 0; k < 3; k++) {
                    min[k] = Math.min(min[k], c[k] + part.at[k] - pad);
                    max[k] = Math.max(max[k], c[k] + part.at[k] + pad);
                }
            }
        }
    }
    return { min, max };
}

/**
 * The friends of a run: `{ list, wear, broke, struck }`. `list` is each
 * friend, `{ id, kind, ... }`; `wear` is how worn each that wears is (0 to
 * 1); `broke` when each helicopter last broke off, on the run's clock; and
 * `struck` how many times any was struck. `helis` says which helicopters
 * are drawn ('all', 'phone' for those a phone draws, or 'none'), so none
 * can be struck that is not there, and each is numbered as its view
 * numbers it (lineview.js).
 */
export function createFriends(config, { helis = 'all' } = {}) {
    const N = config.navy;
    const F = config.friendly;
    const list = [
        { id: 'wheel', kind: 'wheel', site: wheelSite(config) },
        { id: 'tower', kind: 'tower' }
    ];
    // The warship, still, and its parts and turrets in its own frame.
    const T = N.turret;
    const reach = Math.max(T.size[0], T.size[2]) / 2;
    const boxes = warshipParts(N).map((part) => boundsOf(part, F.warship.pad));
    for (const turret of N.turrets) {
        const [x, floor, z] = turretLocal(turret, N);
        boxes.push({ min: [x - reach, floor, z - reach], max: [x + reach, floor + T.size[1] + F.warship.pad, z + reach] });
    }
    list.push({ id: 'warship', kind: 'warship', place: shipAt(0, config.weather.sea.calm, config, N.ship), boxes });
    const H = config.line.helis;
    const drawn = helis === 'none' ? [] : H.spots.filter((spot) => helis === 'all' || spot.phone);
    drawn.forEach((spot, index) => list.push({ id: `heli-${index}`, kind: 'heli', spot, index }));
    // The tanks on the flanks (armor.js): each as boxes in its own frame,
    // its hull and tracks and, since it turns, its turret as the square it
    // sweeps, all `scale` times life as they are drawn.
    const A = config.armor;
    if (A) {
        const scaled = (part) => ({ ...part, size: part.size.map((v) => v * A.scale), at: part.at.map((v) => v * A.scale) });
        const hull = hullParts(A).map((part) => boundsOf(scaled(part), F.tank.pad));
        const sweep = Math.hypot(A.turret[0] / 2, A.turret[2] * 0.62) * A.scale + F.tank.pad;
        const ring = ringHeight(A) * A.scale;
        hull.push({ min: [-sweep, ring, -sweep], max: [sweep, ring + A.turret[1] * A.scale + F.tank.pad, sweep] });
        A.tanks.forEach((tank, index) => list.push({ id: `tank-${index}`, kind: 'tank', tank, index, boxes: hull }));
    }
    return {
        list,
        wear: Object.fromEntries(list.filter((one) => one.kind !== 'heli').map((one) => [one.id, 0])),
        broke: Object.fromEntries(list.filter((one) => one.kind === 'heli').map((one) => [one.id, -Infinity])),
        struck: 0
    };
}

/** Where a helicopter is now, its breaking off counted: `clock` is the
 *  setting's (what it hangs by) and `time` the run's (what it broke off
 *  by). */
export function heliPoint(friends, friend, { clock = 0, time = 0 }, config) {
    const H = config.line.helis;
    const hung = heliAt(friend.spot, friend.index, clock, H).point;
    const off = evadeOf(friend.spot, time - friends.broke[friend.id], H.evade).offset;
    return [hung[0] + off[0], hung[1] + off[1], hung[2] + off[2]];
}

/**
 * What a ray from `origin` along unit `dir` meets first of the friends,
 * within `reach`: `{ t, point, friend, part }`, or null. `when` is `{
 * clock, time }` (the setting's clock and the run's). `part` is where on
 * it: the wheel's 'ring' (which turns), 'hub' or 'legs'; the tower's
 * 'shaft' or 'cab' (glass); the warship's 'ship'; a helicopter's 'body'.
 */
export function firstFriend(origin, dir, friends, when, config, reach = Infinity) {
    const F = config.friendly;
    let best = null;
    const consider = (t, friend, part) => {
        if (t !== null && t <= reach && (!best || t < best.t)) best = { t, friend, part };
    };
    for (const friend of friends.list) {
        if (friend.kind === 'wheel') {
            const W = config.city.wheel;
            const site = friend.site;
            // Into the wheel's own frame: x across its face, y up, z along
            // its axle (which points at the gun), its foot at the origin.
            const o = turnY([origin[0] - site.x, origin[1], origin[2] - site.z], -site.yaw);
            const d = turnY(dir, -site.yaw);
            if (Math.abs(d[2]) > 1e-9) {
                const t = -o[2] / d[2];
                if (t > 0) {
                    const across = Math.hypot(o[0] + d[0] * t, o[1] + d[1] * t - W.hub);
                    if (Math.abs(across - W.radius) <= F.wheel.band) consider(t, friend, 'ring');
                }
            }
            consider(rayRod(o, d, [0, W.hub, -W.apart / 2], [0, W.hub, W.apart / 2], F.wheel.hub), friend, 'hub');
            for (const end of [-1, 1]) {
                for (const side of [-1, 1]) {
                    consider(rayRod(o, d, [side * W.legs / 2, 0, end * W.apart / 2], [0, W.hub, end * W.apart / 2], F.wheel.leg), friend, 'legs');
                }
            }
        } else if (friend.kind === 'tower') {
            const T = config.world.tower;
            const below = T.height - T.cabHeight;
            consider(rayPost(origin, dir, T.x, T.z, F.tower.shaft, 0, below), friend, 'shaft');
            consider(rayPost(origin, dir, T.x, T.z, F.tower.cab, below, T.height + 1.3), friend, 'cab');
            // The low building at its foot.
            const foot = [T.shaft * 1.3, 6, T.shaft * 1.05];
            consider(rayBox(origin, dir, [T.x - foot[0], 0, T.z - foot[2]], [T.x + foot[0], foot[1], T.z + foot[2]]), friend, 'shaft');
        } else if (friend.kind === 'tank') {
            // Where it is on the setting's clock, turned as it is drawn
            // (its rotation.y is its heading).
            const at = tankAt(friend.tank, when.clock || 0, config.armor);
            const o = turnY([origin[0] - at.x, origin[1], origin[2] - at.z], -at.heading);
            const d = turnY(dir, -at.heading);
            for (const box of friend.boxes) consider(rayBox(o, d, box.min, box.max), friend, 'tank');
        } else if (friend.kind === 'warship') {
            const at = friend.place;
            const o = turnY([origin[0] - at.x, origin[1] - at.y, origin[2] - at.z], at.heading);
            const d = turnY(dir, at.heading);
            for (const box of friend.boxes) consider(rayBox(o, d, box.min, box.max), friend, 'ship');
        } else {
            consider(rayBall(origin, dir, heliPoint(friends, friend, when, config), F.heli.radius), friend, 'body');
        }
    }
    return best ? { ...best, point: along(origin, dir, best.t) } : null;
}

/**
 * A friend struck by `amount` of damage at `time` (the run's clock): `{
 * wear, stages, evade }`. Something that wears is worn by `amount` over its
 * `tough`, to no more than 1, and `stages` is how many of the config's
 * `stages` that took it past (each a fire, friendview.js). A helicopter
 * breaks off (`evade` true), unless it is breaking off already: a round
 * that finds it on its way out sends it no further.
 */
export function strikeFriend(friends, friend, amount, time, config) {
    const F = config.friendly;
    friends.struck += 1;
    if (friend.kind === 'heli') {
        const since = time - friends.broke[friend.id];
        const fresh = !(since < evadeLength(config.line.helis.evade));
        if (fresh) friends.broke[friend.id] = time;
        return { wear: 0, stages: 0, evade: fresh };
    }
    const was = friends.wear[friend.id];
    // (Summed in small steps it comes to a hair under all of it: that is all.)
    const sum = was + Math.max(0, amount) / F[friend.kind].tough;
    const now = sum > 1 - 1e-9 ? 1 : sum;
    friends.wear[friend.id] = now;
    return { wear: now, stages: F.stages.filter((stage) => was < stage && now >= stage).length, evade: false };
}

/** How long ago each drawn helicopter broke off, by its view's number,
 *  on the run's clock (null for one that never has). */
export function brokeOff(friends, time) {
    return friends.list.filter((one) => one.kind === 'heli').map((one) => {
        const at = friends.broke[one.id];
        return Number.isFinite(at) ? time - at : null;
    });
}
