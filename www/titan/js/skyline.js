// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * skyline.js - the city across the water: where every tower stands, what is
 * left of it, and where the observation wheel is.
 *
 * ENTIRELY PURE. No THREE, no DOM, no clock.
 *
 * THIS IS CORNER OFFICE'S CITY, SEEN FROM THE OTHER SIDE (PRD 7.1). Somebody
 * who has sat in the corner office has looked down at this skyline from the
 * fortieth floor on an ordinary afternoon. This game stands them across the
 * bay on the day it fell, looking back at the tower they sat in.
 *
 * THE TOWER PLAN IS A COPY, AND A FAITHFUL ONE. `officeTowers` is
 * www/office/js/city.js `cityTowers` with the arithmetic it depends on
 * (`shoreZ`, `elevation`, `blockAt`, `districtOf`, the seeded source), copied
 * on 2026-11-24 with its seed. The copy draws its random numbers in the same
 * order, so every tower is where Corner Office has it, as wide and as tall.
 * It is copied and not imported for three reasons. No scene on the site
 * imports another scene's folder. Corner Office is released, and this game
 * must not be able to change under it or be changed by it. And this game
 * needs a fraction of that file. IT IS A SNAPSHOT: if Corner Office's city
 * is retuned one day, this one does not follow. tests/titan-skyline holds
 * the copy to what Corner Office gave on the day it was taken.
 *
 * WHAT IS THIS GAME'S OWN: the towers to the south, which the office never
 * looks at and so never builds (`southTowers`, the same rules from a second
 * seed), the turn into this game's frame, the cut, and the ruin.
 *
 * THE FRAMES. Corner Office's: the office at the origin, west is -z, north
 * is +x, and the shore is 640 meters west. This game's: the gun at the
 * origin looking down -z, which is EAST, at the city, from out over the bay.
 * So a point turns half way round and moves back: `x` becomes `-x`, and `z`
 * becomes `-(z + seat)`, where the seat is the shore's 640 meters and the
 * spit's length again west of the office. The office's own tower is dead
 * ahead. North is on the left.
 */

// ---- The copy (www/office/js/city.js, 2026-11-24) ---------------------------

/** Corner Office's own numbers for its city. */
export const OFFICE = Object.freeze({
    altitude: 150,
    hill: 45,
    block: 76,
    street: 22,
    radius: 2600,
    ownTower: Object.freeze({ x0: -73, x1: 3, z0: -2.5, z1: 73.5 }),
    shore: Object.freeze({ z: -640, bend: 0.28, bendFrom: 250 }),
    seed: 20260924
});

/** Where the waterfront is, as a z, at a point x along the shore. */
export function shoreZ(x, city = OFFICE) {
    return city.shore.z - city.shore.bend * Math.min(3000, Math.max(0, x - city.shore.bendFrom));
}

const smooth = (t) => {
    const x = Math.min(1, Math.max(0, t));
    return x * x * (3 - 2 * x);
};

/** The ground's height above the water at a point in Corner Office's frame. */
export function elevation(x, z, city = OFFICE) {
    const s = shoreZ(x, city);
    if (z < s) return -6;
    return 2 + (city.hill - 2) * smooth((z - s) / 560);
}

/** Corner Office's seeded source (a Park and Miller generator). */
export function seeded(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => {
        s = (s * 16807) % 2147483647;
        return (s - 1) / 2147483646;
    };
}

/** Block (k, m)'s corners: k counts north along x, m east along z. */
export function blockAt(k, m, city = OFFICE) {
    const pitch = city.block + city.street;
    const x0 = city.ownTower.x0 + k * pitch;
    const z0 = city.ownTower.z0 + m * pitch;
    return { x0, x1: x0 + city.block, z0, z1: z0 + city.block, cx: x0 + city.block / 2, cz: z0 + city.block / 2 };
}

/** What a block holds, by where it is. */
export function districtOf(b, city = OFFICE) {
    const d = Math.hypot(b.cx, b.cz);
    if (b.cz - shoreZ(b.cx, city) < 200) return { district: 'waterfront', lo: 14, hi: 40 };
    if (d < 480) return { district: 'core', lo: 90, hi: 300 };
    if (d < 1150) return { district: 'mid', lo: 90, hi: 220 };
    return { district: 'outer', lo: 35, hi: 140 };
}

/**
 * The towers of the blocks `wanted(block)` says yes to, drawn from `random`
 * in block order. The body of Corner Office's `cityTowers`, line for line:
 * the order of the draws is the skyline.
 */
function towersOf(city, random, wanted) {
    const pitch = city.block + city.street;
    const n = Math.ceil(city.radius / pitch);
    const towers = [];
    for (let k = -n; k <= n; k++) {
        for (let m = -n; m <= n; m++) {
            if (k === 0 && m === 0) continue;
            const b = blockAt(k, m, city);
            if (Math.hypot(b.cx, b.cz) > city.radius) continue;
            if (!wanted(b)) continue;
            const corners = [[b.x0, b.z0], [b.x1, b.z0], [b.x1, b.z1], [b.x0, b.z1]];
            if (!corners.every(([x, z]) => z >= shoreZ(x, city) + 8)) continue;
            const { district, lo, hi } = districtOf(b, city);
            const roll = random();
            const base = elevation(b.cx, b.cz, city);
            if (m === -1 && k >= -1 && k <= 2) {
                towers.push({
                    x: b.cx, z: b.cz, w: city.block - 8, d: city.block - 8, h: 18 + random() * 22, base,
                    form: 'box', tiers: [], podium: null, tone: random(), low: true
                });
                continue;
            }
            const open = district === 'core' ? 0.24 : district === 'mid' ? 0.3 : district === 'outer' ? 0.45 : 0;
            if (roll < open) {
                if (random() < 0.5) {
                    towers.push({
                        x: b.cx, z: b.cz, w: city.block - 10, d: city.block - 10, h: 12 + random() * 18, base,
                        form: 'box', tiers: [], podium: null, tone: random(), low: true
                    });
                }
                continue;
            }
            const pair = district !== 'waterfront' && random() < 0.22;
            const count = pair ? 2 : 1;
            for (let i = 0; i < count; i++) {
                const tall = lo + (hi - lo) * random() ** 1.8;
                const w = pair ? 30 + random() * 8 : district === 'waterfront' ? city.block - 8 : 44 + random() * 22;
                const d = pair ? 30 + random() * 8 : district === 'waterfront' ? city.block - 12 : 44 + random() * 22;
                const x = pair ? b.cx + (i ? 1 : -1) * 19 : b.cx + (random() - 0.5) * (city.block - w) * 0.8;
                const z = pair ? b.cz + (i ? -1 : 1) * 17 : b.cz + (random() - 0.5) * (city.block - d) * 0.8;
                const formRoll = random();
                const form = pair && formRoll < 0.3 ? 'round' : formRoll < 0.35 ? 'chamfer' : 'box';
                const tiers = [];
                if (tall > 120 && random() < 0.65) tiers.push({ from: tall * (0.55 + random() * 0.2), inset: 3 + random() * 4 });
                if (tall > 200 && random() < 0.45) tiers.push({ from: tall * (0.82 + random() * 0.08), inset: 3 + random() * 3 });
                const podium = !pair && district !== 'waterfront' && random() < 0.5
                    ? { h: 14 + random() * 14, w: city.block - 6, d: city.block - 6 } : null;
                towers.push({
                    x, z, w, d, h: district === 'waterfront' ? tall * 0.9 : tall, base, form, tiers, podium,
                    tone: random(), low: false
                });
            }
        }
    }
    return towers;
}

/** Whether Corner Office builds on a block: not far east, and not south. */
const officeBuilds = (b) => !(b.cz > 400 || b.cx < -600);

/** Corner Office's downtown, tower for tower, in Corner Office's frame. */
export function officeTowers(city = OFFICE) {
    return towersOf(city, seeded(city.seed), officeBuilds);
}

// ---- This game's own ---------------------------------------------------------

/**
 * The towers south of the office, which Corner Office leaves unbuilt because
 * its windows face west and north. From the bay they are the right-hand half
 * of the skyline. The same rules, from another seed, on those blocks only.
 */
export function southTowers(seed, city = OFFICE) {
    return towersOf(city, seeded(seed), (b) => b.cx < -600 && b.cz <= 400);
}

/** How far west of the office the seat is, in Corner Office's meters. */
export function seatOf(config) {
    return config.city.officeShore + config.world.spit.shore;
}

/** A point of Corner Office's frame, in this game's. */
export function turned(x, z, seat) {
    // `0 - x` and not `-x`: a point on the office's own line is at 0, not at
    // a negative zero that no test would call equal to it.
    return { x: 0 - x, z: -(z + seat) };
}

/** Where the city's waterfront is, as a z in this game's frame, at an x. */
export function cityShore(x, config, city = OFFICE) {
    return -(shoreZ(0 - x, city) + seatOf(config));
}

/** How high Corner Office's waterfront stands above its water. The spit
 *  joins the city there, so that is the airfield's own height. */
const QUAY = 2;

/**
 * How high the city's ground is above the airfield at a point of this
 * game's frame: nothing at the waterfront, where the spit joins it, and
 * Corner Office's hill behind. Zero anywhere off the city's ground.
 */
export function cityGround(x, z, config, city = OFFICE) {
    return Math.max(0, elevation(0 - x, -z - seatOf(config), city) - QUAY);
}

/**
 * The skyline as this game stands it: every tower of Corner Office's and of
 * the south, turned into this game's frame, and cut to the slice in front of
 * the seat. `base` becomes the height of the tower's ground above the
 * AIRFIELD (Corner Office measures it from the water). The same list every
 * time.
 */
export function plan(config, city = OFFICE) {
    const seat = seatOf(config);
    const cut = config.city.cut;
    const level = -QUAY;
    const out = [];
    for (const [south, towers] of [[false, officeTowers(city)], [true, southTowers(config.city.southSeed, city)]]) {
        for (const t of towers) {
            const at = turned(t.x, t.z, seat);
            if (Math.abs(at.x) > cut.half) continue;
            out.push({ ...t, x: at.x, z: at.z, base: t.base + level, south });
        }
    }
    return out;
}

/**
 * What is left of one tower: `kept` (the share of its height still standing),
 * `lean` (radians off upright) toward `toward` (a heading about +Y), whether
 * it is `burning`, and `rubble` (the radius of what lies at its foot, as a
 * share of its width). Four draws a tower, always, so one tower's fate never
 * moves another's.
 */
export function ruin(tower, random, rules) {
    const fate = random();
    const size = random();
    const turn = random();
    const fire = random();
    const mix = (pair) => pair[0] + (pair[1] - pair[0]) * size;
    let kept = 1;
    let lean = 0;
    let state = 'whole';
    if (fate < rules.whole) {
        state = 'whole';
    } else if (fate < rules.whole + rules.leaning && !tower.low) {
        state = 'leaning';
        lean = mix(rules.lean);
    } else if (fate < rules.whole + rules.leaning + rules.fallen) {
        state = 'fallen';
        kept = mix(rules.stump);
    } else {
        state = 'broken';
        kept = mix(rules.kept);
    }
    return {
        state,
        kept,
        lean,
        toward: turn * Math.PI * 2,
        // Nothing left standing burns for long, and a whole tower was spared.
        burning: state !== 'whole' && fire < rules.burning,
        rubble: state === 'whole' ? 0 : 0.5 + (1 - kept) * 0.9
    };
}

/**
 * The ruined city: each tower of the plan with its fate, and `stands`, the
 * height that is still there. The same every time.
 */
export function ruined(config, city = OFFICE) {
    const random = seeded(config.city.ruin.seed);
    return plan(config, city).map((tower) => {
        const fate = ruin(tower, random, config.city.ruin);
        return { ...tower, ...fate, stands: tower.h * fate.kept };
    });
}

/**
 * THE CITY KEEPS DYING (config `city.collapse`): the towers that come down
 * DURING a run, one as each titan heaves itself out of the ground, each
 * `{ ...tower, index }` with `index` its place in `ruined`. Tall ones that
 * are still standing, near the runway's line and near the front, where the
 * seat sees them, and none that is burning (its fire would be left hanging
 * in the air). The same towers every time.
 */
export function doomed(config, city = OFFICE) {
    const C = config.city.collapse;
    const random = seeded(C.seed);
    const able = ruined(config, city)
        .map((tower, index) => ({ ...tower, index, range: Math.hypot(tower.x, tower.z), bearing: Math.atan2(tower.x, -tower.z) }))
        .filter((tower) => !tower.burning && tower.state !== 'fallen' && tower.stands >= C.least
            && tower.range <= C.within && Math.abs(tower.bearing) <= C.bearing);
    // Drawn without putting one back, so no tower is doomed twice.
    const out = [];
    while (out.length < C.count && able.length) out.push(able.splice(Math.floor(random() * able.length), 1)[0]);
    return out;
}

/**
 * How much of a falling tower's height is left `u` of the way through its
 * collapse: all of it at first, `collapse.stump` of it at the end, coming
 * down slowly and then all at once, as a building does.
 */
export function standsAt(u, collapse) {
    const t = Math.max(0, Math.min(1, u));
    return 1 - (1 - collapse.stump) * t * t * t;
}

/**
 * Which of the towers still to fall comes down for a titan rising on a
 * `bearing`: the one nearest that bearing, so it is the skyline behind the
 * titan that gives way. `left` is the doomed towers not yet down. Null when
 * there are none.
 */
export function nextToFall(left, bearing) {
    let best = null;
    for (const tower of left) {
        if (!best || Math.abs(tower.bearing - bearing) < Math.abs(best.bearing - bearing)) best = tower;
    }
    return best;
}

/**
 * The wheel where it stands: the foot of its hub at `{ x, z }`, turned to
 * face the gun (`yaw`, the heading of its axle about +Y), with its `range`
 * and `bearing` from the seat. `which` is one of the config's two places.
 */
export function wheelSite(config, which = config.city.wheel.site) {
    const sites = config.city.wheel.sites;
    const spot = sites[which] || sites[config.city.wheel.site];
    return {
        x: spot.x,
        z: spot.z,
        range: Math.hypot(spot.x, spot.z),
        bearing: Math.atan2(spot.x, -spot.z),
        // The axle points at the gun, so the visitor sees the whole ring.
        yaw: Math.atan2(-spot.x, -spot.z)
    };
}

/**
 * The two ends of the wheel's rim on the ground plan, as the visitor sees
 * it: its width across the line of sight. What a titan has to clear.
 */
export function wheelSpan(config, which = config.city.wheel.site) {
    const site = wheelSite(config, which);
    const r = config.city.wheel.radius;
    // Across the axle: the axle is (sin yaw, cos yaw), so the rim's plane
    // runs along (cos yaw, -sin yaw).
    const ax = Math.cos(site.yaw);
    const az = -Math.sin(site.yaw);
    return [
        { x: site.x - ax * r, z: site.z - az * r },
        { x: site.x + ax * r, z: site.z + az * r }
    ];
}

/**
 * How brightly a lamp `distance` meters off shows: the fog's own share of
 * it, and never less than `floor`. A light is seen through fog that hides
 * the thing it hangs on.
 */
export function lampShare(visible, floor) {
    return Math.max(floor, Math.min(1, visible));
}

/**
 * The far glows: `{ bearing, range, width, height, phase, rate }` each, the
 * same every time. They are spread either side of the runway's line and
 * none stands within `gap` of it.
 */
export function glowSpots(glow) {
    const random = seeded(glow.seed);
    const pick = (pair) => pair[0] + (pair[1] - pair[0]) * random();
    const out = [];
    for (let i = 0; i < glow.count; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        out.push({
            bearing: side * (glow.gap + random() * (glow.spread - glow.gap)),
            range: pick(glow.range),
            width: pick(glow.width),
            height: pick(glow.height),
            phase: random() * Math.PI * 2,
            rate: pick(glow.rate)
        });
    }
    return out;
}

/**
 * The fires, for a scene with no fog: one on each of up to `count` of the
 * city's burning towers, spread across the skyline, each at its tower's top
 * and about as wide as the tower. The same shape `glowSpots` gives, with
 * `y`, the height of its middle. With the fog off there is no fog's edge
 * for a glow to hang at, and a fire belongs on what is burning.
 */
export function fireSpots(config, city = OFFICE) {
    const glow = config.city.glow;
    const random = seeded(glow.seed);
    const burning = ruined(config, city).filter((tower) => tower.burning)
        .sort((a, b) => Math.atan2(a.x, -a.z) - Math.atan2(b.x, -b.z));
    const count = Math.min(glow.count, burning.length);
    const out = [];
    for (let i = 0; i < count; i++) {
        const tower = burning[Math.floor((i + 0.5) * burning.length / count)];
        out.push({
            bearing: Math.atan2(tower.x, -tower.z),
            range: Math.hypot(tower.x, tower.z),
            width: Math.max(tower.w, tower.d) * 2.4,
            height: Math.max(tower.w, tower.d) * 1.8,
            y: tower.base + tower.stands,
            phase: random() * Math.PI * 2,
            rate: glow.rate[0] + (glow.rate[1] - glow.rate[0]) * random()
        });
    }
    return out;
}

/** How bright a glow is at `seconds`: its strength, breathing. */
export function glowLevel(spot, seconds, glow) {
    const wave = Math.sin(seconds * spot.rate + spot.phase) * 0.6 + Math.sin(seconds * spot.rate * 2.7 + spot.phase * 1.9) * 0.4;
    return glow.strength * (1 - glow.flicker * (0.5 + 0.5 * wave));
}

// ---- Shapes, as plain numbers ------------------------------------------------

/**
 * A point `[x, y, z]` measured from a tower's foot, tipped over by `lean`
 * radians toward the heading `toward`, about the foot.
 */
export function leanPoint([x, y, z], lean, toward) {
    if (!lean) return [x, y, z];
    const tx = Math.sin(toward);
    const tz = Math.cos(toward);
    // Along the way it tips, and across it. Only the first turns.
    const along = x * tx + z * tz;
    const across = x * tz - z * tx;
    const c = Math.cos(lean);
    const s = Math.sin(lean);
    const a = along * c + y * s;
    const up = y * c - along * s;
    return [a * tx + across * tz, up, a * tz - across * tx];
}

/**
 * The boxes one ruined tower is drawn as, each `{ x, y, z, w, h, d, lean,
 * toward, shade, part }` with (x, y, z) the middle of its FOOT: what still stands,
 * a broken corner above it where it was snapped off, its podium, and the
 * rubble round its foot.
 */
export function towerBoxes(tower) {
    const out = [];
    const y = tower.base;
    const lean = tower.lean || 0;
    out.push({ x: tower.x, y, z: tower.z, w: tower.w, h: tower.stands, d: tower.d, lean, toward: tower.toward, shade: tower.tone, part: 'body' });
    if (tower.state === 'broken') {
        // A broken top is not flat: a corner stands a little above the rest.
        const rise = Math.min(tower.h - tower.stands, tower.h * 0.09 + 4);
        const side = Math.sin(tower.toward) >= 0 ? 1 : -1;
        const end = Math.cos(tower.toward) >= 0 ? 1 : -1;
        out.push({
            x: tower.x + side * tower.w * 0.25, y: y + tower.stands, z: tower.z + end * tower.d * 0.25,
            w: tower.w * 0.5, h: rise, d: tower.d * 0.5, lean: 0, toward: 0, shade: tower.tone, part: 'top'
        });
    }
    if (tower.podium && tower.state !== 'fallen') {
        out.push({ x: tower.x, y, z: tower.z, w: tower.podium.w, h: tower.podium.h, d: tower.podium.d, lean: 0, toward: 0, shade: tower.tone * 0.6, part: 'podium' });
    }
    if (tower.rubble > 0) {
        const reach = Math.max(tower.w, tower.d) * (1 + tower.rubble);
        out.push({ x: tower.x, y, z: tower.z, w: reach, h: 3 + tower.h * 0.035, d: reach, lean: 0, toward: 0, shade: 0.15, part: 'rubble' });
    }
    return out;
}

const CORNERS = [
    [-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1],
    [-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]
];
// Four walls and a lid, wound to face out. A tower's underside is never seen.
const FACES = [[0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0], [4, 7, 6, 5]];

/** The eight corners of one of `towerBoxes`' boxes, in the world. */
export function boxCorners(box) {
    return CORNERS.map(([sx, sy, sz]) => {
        const p = leanPoint([sx * box.w / 2, sy * box.h, sz * box.d / 2], box.lean, box.toward);
        return [box.x + p[0], box.y + p[1], box.z + p[2]];
    });
}

/** How many numbers `boxTriangles` writes for one box. */
export const BOX_FLOATS = FACES.length * 6 * 3;

/** One box as triangles, written into `out` from `at`. Returns the next. */
export function boxTriangles(box, out, at) {
    const c = boxCorners(box);
    let i = at;
    for (const [p, q, r, s] of FACES) {
        for (const corner of [p, q, r, p, r, s]) {
            out[i] = c[corner][0];
            out[i + 1] = c[corner][1];
            out[i + 2] = c[corner][2];
            i += 3;
        }
    }
    return i;
}

/** How many numbers `boxWalls` writes for one box: two a corner. */
export const WALL_FLOATS = FACES.length * 6 * 2;

/**
 * Where on its wall each corner `boxTriangles` writes is, written into `out`
 * from `at`: how far along the wall, and how far up it, in meters. A box
 * shorter than `least`, and every lid, is given -1 up, which says "no
 * windows here". Returns the next place.
 */
export function boxWalls(box, least, out, at) {
    let i = at;
    const plain = box.h < least;
    FACES.forEach((face, index) => {
        const lid = index === FACES.length - 1;
        // Walls 0 and 2 run across the box, 1 and 3 along its depth.
        const wide = index % 2 === 0 ? box.w : box.d;
        // The corners in boxTriangles' order: p, q, r, p, r, s, where p and
        // s are the wall's foot and q and r its top.
        const corners = [[0, 0], [0, box.h], [wide, box.h], [0, 0], [wide, box.h], [wide, 0]];
        for (const [along, up] of corners) {
            out[i] = lid || plain ? 0 : along;
            out[i + 1] = lid || plain ? -1 : up;
            i += 2;
        }
    });
    return i;
}

/**
 * The rubble at the feet of the ruined towers: `{ x, y, z, width, height,
 * depth, turn }` each, the same every time. Only towers near enough to be
 * told apart from the seat, and no more pieces than the config allows.
 */
export function rubbleSpots(config, city = OFFICE) {
    const R = config.city.rubble;
    const random = seeded(R.seed);
    const out = [];
    for (const tower of ruined(config, city)) {
        if (!(tower.rubble > 0) || Math.hypot(tower.x, tower.z) > R.within) continue;
        const count = Math.round(R.each * Math.min(1, tower.rubble / 1.4));
        const slab = 3 + tower.h * 0.035;
        for (let i = 0; i < count; i++) {
            const angle = random() * Math.PI * 2;
            const reach = Math.max(tower.w, tower.d) * (0.45 + (0.25 + tower.rubble * 0.5) * random());
            const size = R.size[0] + (R.size[1] - R.size[0]) * random() * random();
            const height = size * (0.45 + 0.5 * random());
            const piece = {
                x: tower.x + Math.sin(angle) * reach, y: tower.base + slab + height * 0.25, z: tower.z + Math.cos(angle) * reach,
                width: size * (0.7 + 0.6 * random()), height, depth: size * (0.7 + 0.6 * random()), turn: random() * Math.PI
            };
            // None of it in the bay: a piece that would lie past the
            // waterfront is left out (after its draws, so leaving it out
            // moves no other piece).
            if (piece.z + size > cityShore(piece.x, config, city)) continue;
            out.push(piece);
            if (out.length >= R.most) return out;
        }
    }
    return out;
}

/** Where each gondola hangs on the wheel's ring, from its hub: `[x, y, z]`. */
export function gondolaSpots(wheel) {
    const out = [];
    for (let i = 0; i < wheel.gondolas; i++) {
        const angle = (i + 0.5) / wheel.gondolas * Math.PI * 2;
        out.push([Math.cos(angle) * wheel.radius, Math.sin(angle) * wheel.radius, 0]);
    }
    return out;
}

/**
 * The wheel's still and turning parts as boxes in its own frame (x along its
 * face, y up, z along its axle, the origin at the middle of its foot):
 * `legs`, which stand, and `spokes`, which turn about the hub and are given
 * from the hub's own middle. Each is `{ x, y, z, w, h, d, roll }`, with
 * `roll` a turn about the axle.
 */
export function wheelParts(wheel) {
    const legs = [];
    const reach = Math.hypot(wheel.legs, wheel.hub);
    for (const end of [-1, 1]) {
        for (const side of [-1, 1]) {
            legs.push({
                x: side * wheel.legs / 2, y: wheel.hub / 2, z: end * wheel.apart / 2,
                w: wheel.tube * 1.4, h: reach, d: wheel.tube * 1.4, roll: side * Math.atan2(wheel.legs, wheel.hub)
            });
        }
    }
    const spokes = [];
    for (const end of [-1, 1]) {
        for (let i = 0; i < wheel.spokes; i++) {
            spokes.push({ x: 0, y: 0, z: end * wheel.apart / 2, w: wheel.tube * 0.5, h: wheel.radius * 2, d: wheel.tube * 0.5, roll: (i / wheel.spokes) * Math.PI });
        }
    }
    return { legs, spokes };
}

/**
 * Where the wheel's lit lamps hang, in the turning frame (the hub at the
 * origin): `lamps` round each of its two rims, less the dead ones, which are
 * the same ones every time.
 */
export function lampSpots(wheel) {
    const random = seeded(wheel.deadSeed);
    const out = [];
    for (const end of [-1, 1]) {
        for (let i = 0; i < wheel.lamps; i++) {
            const dead = random() < wheel.dead;
            if (dead) continue;
            const a = (i / wheel.lamps) * Math.PI * 2;
            out.push([Math.cos(a) * wheel.radius, Math.sin(a) * wheel.radius, end * wheel.apart / 2]);
        }
    }
    return out;
}

/** The wheel's turn, radians, at `seconds`. */
export function wheelTurn(seconds, wheel) {
    return (seconds / wheel.turn) * Math.PI * 2;
}
