// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * woods.js - the place, as plain records: where every trunk stands, where
 * the tent is, and what stands between two points.
 *
 * PURE. No three.js and no DOM, so the place is the same thing to the three
 * that read it: the views draw these records, the rule of light tests its
 * sightlines against them (light.js), and the preview script renders them
 * (scripts/nightmare-preview.mjs). A trunk that is drawn is a trunk that
 * gives cover, because it is one record.
 *
 * THE SEAT NEVER MOVES, so everything that depends on distance is decided
 * once, here: a trunk is `near` (drawn as a whole bare tree) or it is not
 * (drawn as a plain trunk), for good.
 *
 * SEEDED. The same seed gives the same woods, trunk for trunk, on every
 * visit and under test. Changing the seed moves every trunk, which moves
 * every sightline, so the look proof's frames find their own clear line to
 * a figure rather than trusting a bearing (qa.js).
 *
 * Units are meters, the seat is the origin, the fire is down the negative Z
 * axis, and a bearing is measured from straight ahead, positive to the right.
 *
 * THE WALK HAS A CABIN where the seat has a tent and a fire (cabin.js). Its
 * walls are in the way of a line and of a body here as a trunk is, and a
 * place that has none is as it always was.
 */

import { cabinOf, cabinBlocks, inCabin } from './cabin.min.js';

/** A repeatable source of numbers from 0 up to 1 (mulberry32). */
export function seeded(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** The ground point `range` meters from the seat at `bearing`. */
export function pointAt(bearing, range) {
    return { x: Math.sin(bearing) * range, z: -Math.cos(bearing) * range };
}

/** The bearing of a ground point from the seat, from -PI to PI. */
export function bearingOf(x, z) {
    return Math.atan2(x, -z);
}

/**
 * The tent as the rule and the views both need it: its middle on the
 * ground, the unit direction its ridge runs (away from the seat), the unit
 * direction across it, its half length and half width, and the ridge's
 * height. `tent` is the config's `camp.tent`.
 */
export function tentOf(tent) {
    const along = pointAt(tent.bearing, 1);
    const middle = tent.front + tent.length / 2;
    return {
        x: along.x * middle,
        z: along.z * middle,
        along,
        across: { x: -along.z, z: along.x },
        halfLength: tent.length / 2,
        halfWidth: tent.width / 2,
        ridge: tent.ridge
    };
}

/**
 * How high the tent's cloth is over a ground point: the ridge's height along
 * its middle, falling in a straight line to nothing at each side, and
 * nothing at all outside its floor, or where there is no tent.
 */
export function tentHeightAt(x, z, tent) {
    if (!tent) return 0;
    const dx = x - tent.x;
    const dz = z - tent.z;
    const along = dx * tent.along.x + dz * tent.along.z;
    const across = dx * tent.across.x + dz * tent.across.z;
    if (Math.abs(along) > tent.halfLength || Math.abs(across) > tent.halfWidth) return 0;
    return tent.ridge * (1 - Math.abs(across) / tent.halfWidth);
}

/** The least turn between two bearings, in radians, 0 to PI. */
export function turnBetween(a, b) {
    const turn = Math.PI * 2;
    const d = (((a - b) % turn) + turn) % turn;
    return d > Math.PI ? turn - d : d;
}

/**
 * The part of the circle the tent stands in, as the seat has it: the
 * `bearing` of its middle and the `half` angle its floor takes up either
 * side of that, or null where there is no tent. Anything farther off than
 * the tent and inside that span has the cloth between it and the seat, and
 * is seen, if at all, over the ridge.
 */
export function tentSpan(tent) {
    if (!tent) return null;
    const bearing = bearingOf(tent.x, tent.z);
    let half = 0;
    for (const along of [-tent.halfLength, tent.halfLength]) {
        for (const across of [-tent.halfWidth, tent.halfWidth]) {
            const x = tent.x + tent.along.x * along + tent.across.x * across;
            const z = tent.z + tent.along.z * along + tent.across.z * across;
            half = Math.max(half, turnBetween(bearingOf(x, z), bearing));
        }
    }
    return { bearing, half };
}

/**
 * Whether the tent is in the way of a bearing: whether that line from the
 * seat crosses its floor, or passes within `clear` radians of doing so.
 */
export function behindTent(bearing, tent, clear = 0) {
    const span = tentSpan(tent);
    return Boolean(span) && turnBetween(bearing, span.bearing) < span.half + clear;
}

/** How many places along a line the tent is tested at. Its floor is a
 *  little over two meters, so on a line of any length in the camp these are
 *  never more than a hand apart across it. */
const TENT_SAMPLES = 48;

/**
 * Whether the tent stands between two points ({ x, y, z } each): whether the
 * straight line from one to the other passes under its cloth anywhere.
 */
export function tentBlocks(from, to, tent) {
    if (!tent) return false;
    for (let i = 1; i < TENT_SAMPLES; i++) {
        const t = i / TENT_SAMPLES;
        const x = from.x + (to.x - from.x) * t;
        const z = from.z + (to.z - from.z) * t;
        const y = from.y + (to.y - from.y) * t;
        if (y < tentHeightAt(x, z, tent)) return true;
    }
    return false;
}

/**
 * Whether a trunk stands between two points. A trunk is taller than
 * anything that looks past it, so this is asked on the ground: whether the
 * line passes within the trunk's radius of its middle.
 */
export function trunkBlocks(from, to, trunk) {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const length2 = dx * dx + dz * dz;
    // How far along the line the trunk's middle is nearest, held to the line.
    const t = length2 > 0 ? Math.max(0, Math.min(1, ((trunk.x - from.x) * dx + (trunk.z - from.z) * dz) / length2)) : 0;
    const nx = from.x + dx * t - trunk.x;
    const nz = from.z + dz * t - trunk.z;
    return nx * nx + nz * nz < trunk.radius * trunk.radius;
}

/**
 * Whether anything in the woods stands between two points ({ x, y, z }): a
 * trunk, the tent, or a wall. `woods` is what `buildWoods` returns.
 */
export function blocked(from, to, woods) {
    if (!woods) return false;
    if (tentBlocks(from, to, woods.tent) || cabinBlocks(from, to, woods.cabin)) return true;
    for (const trunk of woods.trunks) if (trunkBlocks(from, to, trunk)) return true;
    return false;
}

/**
 * How far the seat can see along a bearing before a trunk is in the way, or
 * `reach` if none is: the nearest crossing of that line with any trunk.
 */
export function sightAt(bearing, woods, reach) {
    const dir = pointAt(bearing, 1);
    let nearest = reach;
    for (const trunk of woods.trunks) {
        // The trunk's middle, along the line and off it.
        const along = trunk.x * dir.x + trunk.z * dir.z;
        if (along <= 0) continue;
        const off2 = trunk.x * trunk.x + trunk.z * trunk.z - along * along;
        const r2 = trunk.radius * trunk.radius;
        if (off2 >= r2) continue;
        const hit = along - Math.sqrt(r2 - off2);
        if (hit < nearest) nearest = Math.max(0, hit);
    }
    return nearest;
}

/**
 * The things in the camp that nobody can stand in (TASKS N8): the woodpile
 * and the pack, each `{ name, x, z, radius }`. The kettle is inside the
 * ring round the fire nobody stands in anyway (`watch.firePit`). `camp` is
 * the config's, and a thing it does not have is not here.
 */
export function propsOf(camp) {
    return ['woodpile', 'pack'].filter((name) => camp[name] && camp[name].clear > 0)
        .map((name) => ({ name, ...pointAt(camp[name].bearing, camp[name].range), radius: camp[name].clear }));
}

/**
 * Whether a ground point is free to stand on: `margin` meters clear of
 * every trunk, not under the tent, not in the cabin, and not in anything in
 * the camp.
 */
export function standable(x, z, woods, margin = 0.35) {
    if (tentHeightAt(x, z, woods.tent) > 0 || inCabin(x, z, woods.cabin, margin)) return false;
    for (const prop of woods.props || []) if (Math.hypot(x - prop.x, z - prop.z) < prop.radius) return false;
    for (const trunk of woods.trunks) {
        const reach = trunk.radius + margin;
        const dx = x - trunk.x;
        const dz = z - trunk.z;
        if (dx * dx + dz * dz < reach * reach) return false;
    }
    return true;
}

// ---- A bare tree ------------------------------------------------------------------

const unit = (v) => {
    const length = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / length, v[1] / length, v[2] / length];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const between = (pair, k) => pair[0] + (pair[1] - pair[0]) * k;

/** A direction `angle` radians off `dir`, round it by `turn`. */
function bent(dir, angle, turn) {
    const side = unit(cross(dir, Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    const other = cross(dir, side);
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const off = [side[0] * c + other[0] * s, side[1] * c + other[1] * s, side[2] * c + other[2] * s];
    return unit([
        dir[0] * Math.cos(angle) + off[0] * Math.sin(angle),
        dir[1] * Math.cos(angle) + off[1] * Math.sin(angle),
        dir[2] * Math.cos(angle) + off[2] * Math.sin(angle)
    ]);
}

/**
 * A bare tree, as segments: `[{ from, to, r0, r1, depth }]`, each end an
 * `[x, y, z]`. The tree stands on the origin and is one unit tall, and its
 * trunk is one unit of radius at the ground, so whoever draws it scales
 * height and girth apart. `depth` is 0 for the trunk and its dead stubs and
 * counts up through the limbs. `T` is the config's `woods.tree`.
 *
 * Late autumn: the leaves are on the ground. A long trunk with a few dead
 * stubs, a first fork well over a figure's head, and limbs that fork again
 * and bend back toward the sky.
 */
export function treeOf(seed, T) {
    const random = seeded(seed);
    const segments = [];
    const forkAt = between(T.trunk.share, random());

    // The trunk, in pieces, straight up through its first.
    let at = [0, 0, 0];
    let radius = 1;
    const piece = forkAt / T.trunk.pieces;
    for (let i = 0; i < T.trunk.pieces; i++) {
        const stray = i === 0 ? 0 : T.trunk.wander;
        const to = [at[0] + (random() * 2 - 1) * stray, at[1] + piece, at[2] + (random() * 2 - 1) * stray];
        const next = radius * (1 - T.trunk.taper / T.trunk.pieces);
        segments.push({ from: at, to, r0: radius, r1: next, depth: 0 });
        at = to;
        radius = next;
    }

    // The limbs.
    function grow(from, dir, length, girth, depth) {
        const [least, most] = depth === 1 ? T.limbs : [2, 2];
        const count = least + Math.floor(random() * (most - least + 1)) + (depth > 1 && random() < T.third ? 1 : 0);
        const start = random() * Math.PI * 2;
        for (let i = 0; i < count; i++) {
            const angle = between(T.spread, random()) * Math.PI / 180;
            const turn = start + (i + (random() - 0.5) * 0.5) * Math.PI * 2 / count;
            const out = bent(dir, angle, turn);
            const way = unit([out[0], out[1] + T.lift, out[2]]);
            const reach = length * (0.78 + random() * 0.4);
            const to = [from[0] + way[0] * reach, from[1] + way[1] * reach, from[2] + way[2] * reach];
            const r0 = girth * T.radiusRatio;
            const r1 = r0 * T.taper;
            segments.push({ from, to, r0, r1, depth });
            if (depth < T.depth) grow(to, way, length * T.lengthRatio, r1, depth + 1);
        }
    }
    grow(at, [0, 1, 0], T.length, radius, 1);

    // Dead stubs on the bare trunk. (Out of the middle of it as it stands,
    // and not as it would if it were straight: some began outside it, with
    // their open ends showing.)
    const middle = (y) => {
        const s = segments.find((one) => one.depth === 0 && y <= one.to[1]);
        const k = (y - s.from[1]) / (s.to[1] - s.from[1]);
        return [s.from[0] + (s.to[0] - s.from[0]) * k, y, s.from[2] + (s.to[2] - s.from[2]) * k];
    };
    const S = T.stubs;
    const stubs = S.count[0] + Math.floor(random() * (S.count[1] - S.count[0] + 1));
    for (let i = 0; i < stubs; i++) {
        const y = between([S.from, forkAt * 0.92], random());
        const turn = random() * Math.PI * 2;
        const rise = between(S.rise, random()) * Math.PI / 180;
        const reach = between(S.length, random());
        const girth = between(S.radius, random());
        const way = [Math.cos(turn) * Math.cos(rise), Math.sin(rise), Math.sin(turn) * Math.cos(rise)];
        const root = middle(y);
        segments.push({
            from: root,
            to: [root[0] + way[0] * reach, y + way[1] * reach, root[2] + way[2] * reach],
            // (Snapped off to a point. It was an open tube, and a light close
            // to the trunk could see down it.)
            r0: girth, r1: girth * 0.12, depth: 0, stub: true
        });
    }

    // One unit tall, whatever the forks came to.
    let top = 0;
    for (const s of segments) top = Math.max(top, s.to[1]);
    const k = top > 0 ? 1 / top : 1;
    for (const s of segments) {
        s.from = [s.from[0] * k, s.from[1] * k, s.from[2] * k];
        s.to = [s.to[0] * k, s.to[1] * k, s.to[2] * k];
    }
    return { segments, fork: forkAt * k };
}

/** Throw trunks into a ring until `count` stand or no more fit: each at
 *  least `spacing` from every other, and `inward` above 1 gathers them
 *  toward the ring's inner edge. */
function plant(trunks, random, W, { from, to, count, spacing, inward, near }) {
    const [rMin, rMax] = W.trunk.radius;
    const [hMin, hMax] = W.trunk.height;
    let placed = 0;
    for (let attempt = 0; attempt < count * 80 && placed < count; attempt++) {
        const range = from + (to - from) * random() ** inward;
        const bearing = (random() * 2 - 1) * Math.PI;
        const spot = pointAt(bearing, range);
        // Every draw is made before the spot is judged, so a rejected spot
        // costs the same numbers as a kept one and the list stays stable.
        const radius = rMin + (rMax - rMin) * random() ** 1.6;
        const height = hMin + (hMax - hMin) * random();
        const variant = Math.floor(random() * W.variants);
        const turn = random() * Math.PI * 2;
        let free = true;
        for (const other of trunks) {
            const dx = spot.x - other.x;
            const dz = spot.z - other.z;
            if (dx * dx + dz * dz < spacing * spacing) {
                free = false;
                break;
            }
        }
        if (!free) continue;
        trunks.push({ x: spot.x, z: spot.z, radius, height, variant, turn, near });
        placed += 1;
    }
}

/**
 * The woods. `W` is the config's `woods` and `camp` its `camp`.
 * Returns `{ clearing, trunks, tent, cabin, props }`: every trunk as
 * `{ x, z, radius, height, variant, turn, near }`, the tent as `tentOf`
 * gives it and the cabin as `cabinOf` does (each null where the camp has
 * none), and what else in the camp cannot be stood in (`propsOf`).
 */
export function buildWoods(W, camp, seed = W.seed) {
    const random = seeded(seed);
    const trunks = [];
    // The near ring leans toward the clearing's edge, so there is a tree
    // line to stand in. The far ring is spread evenly over its ground.
    plant(trunks, random, W, { from: W.clearing, to: W.near.to, count: W.near.count, spacing: W.near.spacing, inward: 1.6, near: true });
    plant(trunks, random, W, { from: W.near.to, to: W.far.to, count: W.far.count, spacing: W.far.spacing, inward: 0.62, near: false });
    return { clearing: W.clearing, trunks, tent: camp.tent ? tentOf(camp.tent) : null, cabin: camp.cabin ? cabinOf(camp.cabin) : null, props: propsOf(camp) };
}
