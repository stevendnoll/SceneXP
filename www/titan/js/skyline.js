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
 * Every tower as the city draws it: `ruined`, with the opening's towers
 * (`openingTowers`) in their places, dressed in their own facade.
 */
export function cityTowers(config, city = OFFICE) {
    const dressed = new Map(openingTowers(config, city).map((tower) => [tower.index, tower]));
    return ruined(config, city).map((tower, index) => dressed.get(index) || tower);
}

/**
 * THE OPENING'S TOWERS (TASKS T9a): the `collapse.opening.count` tallest
 * towers within `within` meters of `near` that could come down as a run's
 * do (whole or broken or leaning, not burning, at least `least` tall) and
 * are not already one of a run's. Tallest first. They fall in the opening
 * and never stand again, so a run keeps all of its own.
 */
export function openingTowers(config, city = OFFICE) {
    const C = config.city.collapse;
    const O = C.opening;
    const taken = new Set(doomed(config, city).map((tower) => tower.index));
    return ruined(config, city)
        .map((tower, index) => ({ ...tower, index, range: Math.hypot(tower.x, tower.z), bearing: Math.atan2(tower.x, -tower.z) }))
        .filter((tower) => !taken.has(tower.index) && !tower.burning && tower.state !== 'fallen' && tower.stands >= C.least
            && Math.hypot(tower.x - O.near[0], tower.z - O.near[1]) <= O.within)
        .sort((a, b) => b.stands - a.stands)
        .slice(0, O.count)
        // Seen close, falling in the middle of the opening's frame: drawn
        // with a facade of its own (`detailBoxes`).
        .map((tower) => ({ ...tower, detail: config.city.detail }));
}

/**
 * How much of a falling tower's height is left `u` of the way through its
 * collapse: all of it while it breaks and its top tips (`collapse.hold` of
 * the fall), then down to `collapse.stump` of it, faster and faster, as a
 * building that has given way comes down (`collapse.power`: 2 is a steady
 * pull, as gravity is).
 */
export function standsAt(u, collapse) {
    const t = Math.max(0, Math.min(1, (u - collapse.hold) / (1 - collapse.hold)));
    return 1 - (1 - collapse.stump) * t ** collapse.power;
}

// ---- A tower comes down (TASKS T9a) ------------------------------------------
//
// STEVE, ON THE OPENING'S FIRST FALL: "Since it's one of the first thing
// that's moving and it's in the center of the screen it draws attention. We
// should really make that first falling building look fantastic." Until
// then a falling tower's corners were drawn down toward its foot, which
// SQUEEZED IT: its floors, and the windows on them, pressed together as it
// shrank, a box squashing and not a building falling. Now it comes down as
// buildings do. It breaks at a floor (its first setback, if it has one) and
// the block above tips; then it is CRUSHED FROM THE TOP DOWN: each of its
// boxes is cut off at a front that comes down faster and faster, and what
// still stands below the front keeps every floor and window it had, as the
// part of a building not yet reached does. What is cut away goes as dust
// and pieces from the front (motes.js fallOf). A tower that already leans
// leans further as it goes, and one with no setback leans as a whole.

/** How tall a tower's boxes stand above its foot, roof and all: where its
 *  crushing front begins (what lies on the ground, its podium and rubble,
 *  is not counted). */
export function heightOf(boxes, base) {
    const parts = boxes.filter((box) => box.part !== 'podium' && box.part !== 'rubble');
    return Math.max(...parts.map((box) => box.y + box.h)) - base;
}

/** Where a tower breaks, in meters above its foot: its first setback under
 *  its top, or 0 if it has none (it has no block of its own to tip, and
 *  leans as a whole). */
export function breakOf(tower, fall) {
    const tiers = (tower.tiers || []).filter((tier) => tier.from > 0 && tier.from < tower.stands);
    return tiers.length ? tiers[0].from : 0;
}

/** The way a falling tower tips, as `leanPoint` takes it: across the line
 *  from the seat, so the tip is seen side on, to the side its seed says. A
 *  tower that already leans goes on leaning its own way. */
export function fallToward(tower, fall) {
    if (tower.lean) return tower.toward;
    const side = seeded(fall.seed + (tower.index || 0) * 31)() < 0.5 ? -1 : 1;
    return Math.atan2(tower.x, tower.z) + side * Math.PI / 2;
}

/** How far the falling block has tipped, radians, `u` of the way through. */
export function tipAt(u, fall) {
    const t = Math.max(0, Math.min(1, u / fall.leanBy));
    return fall.lean * t * t * (3 - 2 * t);
}

/**
 * What motes.js `fallOf` needs to know of one tower's fall, `seconds` long:
 * its middle and foot, the height it breaks at (its first setback, or
 * `fall.burstAt` of its height), its crushing front's height `t` seconds
 * in, its width at a height (its widest box there, or its top box's), and
 * its widest at the foot.
 */
export function fallPlan(tower, collapse, seconds) {
    const boxes = towerBoxes(tower).filter((box) => box.part !== 'podium' && box.part !== 'rubble');
    const hb = breakOf(tower, collapse.fall);
    const full = heightOf(boxes, tower.base);
    return {
        x: tower.x,
        z: tower.z,
        base: tower.base,
        breakAt: tower.base + (hb > 0 ? hb : tower.stands * collapse.fall.burstAt),
        seconds,
        topAt: (t) => tower.base + full * standsAt(t / seconds, collapse),
        // Where the tower's own upright line is at height `y` (as it stood)
        // `t` seconds in: carried round as the block above the break tips,
        // or the whole tower leans, so what the front throws comes from
        // where the falling top really is.
        axisAt: (t, y) => {
            const tip = tipAt(t / seconds, collapse.fall);
            if (!(tip > 0)) return [tower.x, y, tower.z];
            const toward = fallToward(tower, collapse.fall);
            const whole = tower.lean ? tower.lean + tip * collapse.fall.whole : tip * collapse.fall.whole;
            const angle = hb > 0 && !tower.lean ? tip : whole;
            const pivot = hb > 0 && !tower.lean ? tower.base + hb : tower.base;
            if (y <= pivot) return [tower.x, y, tower.z];
            const at = leanPoint([0, y - pivot, 0], angle, tower.lean ? tower.toward : toward);
            return [tower.x + at[0], pivot + at[1], tower.z + at[2]];
        },
        widthAt: (y) => {
            const here = boxes.filter((box) => box.y <= y + 1e-6 && box.y + box.h >= y - 1e-6);
            const from = here.length ? here : boxes.slice(-1);
            return Math.max(...from.map((box) => Math.max(box.w, box.d)));
        },
        wide: Math.max(tower.w, tower.d)
    };
}

/**
 * A tower's boxes (`towerBoxes`) as they are drawn `u` of the way through
 * its fall, the same list in the same order, each a box `boxTriangles` and
 * `boxWalls` draw. A box above the front is cut to it, its windows left
 * where they were; one the front has passed is nothing (no width, depth or
 * height). The block above the break tips about the break, as one. At `u`
 * 0 every box is the one it was, exactly.
 */
export function fallingBoxes(tower, boxes, u, collapse) {
    const F = collapse.fall;
    // Nothing is cut until the front moves (a roof's own top, worked out
    // again, can come back a hair short of where it was).
    const share = standsAt(u, collapse);
    const top = share >= 1 ? Infinity : tower.base + heightOf(boxes, tower.base) * share;
    const tip = tipAt(u, F);
    const hb = breakOf(tower, F);
    const toward = fallToward(tower, F);
    const hinge = [tower.x, tower.base + hb, tower.z];
    return boxes.map((box) => {
        const h = Math.max(0, Math.min(box.h, top - box.y));
        // Gone: nothing, folded down to the front, where its dust is.
        if (!(h > 1e-6)) {
            const y = Math.min(box.y, top);
            return { ...box, y, pivot: y, w: 0, h: 0, d: 0 };
        }
        let out = h < box.h ? { ...box, h } : box;
        // What lies on the ground (the podium, the rubble) stays put.
        if (!(tip > 0) || box.part === 'podium' || box.part === 'rubble') return out;
        if (tower.lean) {
            // It leans further, the way it already leaned, about its foot.
            if (box.lean) out = { ...out, lean: box.lean + tip * F.whole };
            return out;
        }
        if (hb > 0 && box.y < hinge[1] - 1e-6) return out;
        // The block above the break, or the whole tower if it has none,
        // turned about the hinge as one: each box's foot is carried round
        // the hinge, and the box tipped about its own foot by as much.
        const angle = hb > 0 ? tip : tip * F.whole;
        const at = leanPoint([box.x - hinge[0], box.y - hinge[1], box.z - hinge[2]], angle, toward);
        const y = hinge[1] + at[1];
        return { ...out, x: hinge[0] + at[0], y, z: hinge[2] + at[2], pivot: y, lean: angle, toward };
    });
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
 * toward, shade, part }` with (x, y, z) the middle of its FOOT. In order:
 * what still stands, as the `body` and a `section` above each of its
 * setbacks; what is on its roof, if its top still stands; the crown of a
 * broken one; its podium; and the rubble round its foot.
 *
 * THE TOWERS ARE NOT ALL ONE BOX (Steve's QA, 2026-11-25: "the city
 * buildings look a little too uniform"). Corner Office's plan gives a tall
 * tower setbacks (`tiers`) and a penthouse on its roof (www/office/js/
 * city.js `outline` and `rooftop`, whose arithmetic is followed here), and
 * this game drew neither until then. A tower that broke off has a jagged
 * crown: the snapped corner it always had, a lower step beside it, two
 * floor slabs torn out over the side it fell to, and the stubs of two
 * columns. All of it its own every time (`faceSeed`).
 *
 * Three more numbers some boxes carry, for leaning and for windows:
 * `pivot`, the height a leaning box tips about (its tower's foot, so a
 * section leans with the tower and not about its own foot); `rise`, how
 * far up its tower's walls its own foot is, so the floors run on across a
 * setback; and `tall`, the height of the tower it belongs to, which is what
 * says whether its walls have floors at all. `plain` boxes never do.
 */
export function towerBoxes(tower) {
    const out = [];
    const y = tower.base;
    const lean = tower.lean || 0;
    const shape = { lean, toward: tower.toward, pivot: y, tall: tower.stands, shade: tower.tone };
    // What stands: a section from the ground, and another from each
    // setback that is below the break.
    const tiers = (tower.tiers || []).filter((tier) => tier.from > 0 && tier.from < tower.stands);
    const cuts = [0, ...tiers.map((tier) => tier.from), tower.stands];
    let inset = 0;
    for (let i = 0; i < cuts.length - 1; i++) {
        if (i > 0) inset += tiers[i - 1].inset;
        out.push({
            ...shape, x: tower.x, y: y + cuts[i], z: tower.z,
            w: Math.max(8, tower.w - inset * 2), h: cuts[i + 1] - cuts[i], d: Math.max(8, tower.d - inset * 2),
            rise: cuts[i], part: i === 0 ? 'body' : 'section'
        });
    }
    const top = out[out.length - 1];
    if (tower.state === 'whole' || tower.state === 'leaning') {
        // Corner Office's penthouse, on whatever the top section is.
        out.push({
            ...shape, x: tower.x, y: y + tower.stands, z: tower.z,
            w: top.w * (0.4 + tower.tone * 0.2), h: tower.low ? 3 : Math.min(12, 4 + tower.h * 0.025), d: top.d * (0.35 + (1 - tower.tone) * 0.2),
            shade: tower.tone * 0.85, plain: true, part: 'roof'
        });
    }
    if (tower.state === 'broken') {
        const random = seeded(faceSeed(tower) + 1);
        // A broken top is not flat: a corner stands a little above the rest.
        const rise = Math.min(tower.h - tower.stands, tower.h * 0.09 + 4);
        const side = Math.sin(tower.toward) >= 0 ? 1 : -1;
        const end = Math.cos(tower.toward) >= 0 ? 1 : -1;
        const at = y + tower.stands;
        const crown = { lean: 0, toward: 0, pivot: at, tall: tower.stands, shade: tower.tone, part: 'top' };
        out.push({
            ...crown, x: tower.x + side * top.w * 0.25, y: at, z: tower.z + end * top.d * 0.25,
            w: top.w * 0.5, h: rise, d: top.d * 0.5, rise: tower.stands
        });
        // A lower step beside it, on the other side.
        const step = rise * (0.3 + random() * 0.3);
        if (step >= 1.5) {
            out.push({
                ...crown, x: tower.x - side * top.w * 0.2, y: at, z: tower.z + end * top.d * (0.15 + random() * 0.15),
                w: top.w * (0.3 + random() * 0.15), h: step, d: top.d * (0.3 + random() * 0.2), rise: tower.stands
            });
        }
        // The floors it tore off with it, sticking out over the side it fell
        // to, one under the other.
        const floor = 3.8;
        for (let k = 1; k <= 2; k++) {
            const reach = 1.5 + k + random() * 2;
            out.push({
                ...crown, x: tower.x + side * (top.w / 2 + reach / 2 - 0.5), y: at - floor * (k - 0.2 + random() * 0.4), z: tower.z + (random() - 0.5) * top.d * 0.3,
                w: reach, h: 0.6, d: top.d * (0.65 - k * 0.15), plain: true, part: 'slab'
            });
        }
        // And what is left of two columns, at the corners the crown is not
        // on. Nothing of a broken tower stands above where it used to end.
        for (const [sx, sz] of [[-side, -end], [side, -end]]) {
            out.push({
                ...crown, x: tower.x + sx * (top.w / 2 - 1.5), y: at, z: tower.z + sz * (top.d / 2 - 1.5),
                w: 1.4, h: Math.min(rise, rise * (0.35 + random() * 0.5) + 2), d: 1.4, plain: true, part: 'column'
            });
        }
    }
    if (tower.detail && (tower.state === 'whole' || tower.state === 'leaning')) out.push(...detailBoxes(tower, out, tower.detail));
    if (tower.podium && tower.state !== 'fallen') {
        out.push({ x: tower.x, y, z: tower.z, w: tower.podium.w, h: tower.podium.h, d: tower.podium.d, lean: 0, toward: 0, shade: tower.tone * 0.6, part: 'podium' });
    }
    if (tower.rubble > 0) {
        const reach = Math.max(tower.w, tower.d) * (1 + tower.rubble);
        out.push({ x: tower.x, y, z: tower.z, w: reach, h: 3 + tower.h * 0.035, d: reach, lean: 0, toward: 0, shade: 0.15, plain: true, part: 'rubble' });
    }
    return out;
}

/**
 * A FACADE OF ITS OWN, for a tower seen close (TASKS T9a, Steve on the
 * opening's first falling tower: "could we add more detail to the sides of
 * the building?"). In real boxes, standing proud of its walls, chunky on
 * purpose: at a kilometer and a half a line under two meters wide is less
 * than a pixel and shimmers as the camera moves. For each section of it
 * (`sections`, its body and setbacks, as `towerBoxes` made them):
 *
 *   piers     a pier up each corner, and one every `pier.every` meters up
 *             each face, darker than the glass between
 *   bands     a band round every `band.every` meters (four floors), paler
 *   ledge     a ledge round its top, where it steps back, darker
 *
 * and on the top of it, plant (`crown.plant`, boxes as shares of the roof)
 * and a mast (`crown.mast`): the outline a tower is seen by against the
 * sky. Each is `plain` (no windows) and `tint`ed, and a part of the tower
 * like any other, so it is crushed by the front and tips with the block
 * above the break as it falls (`fallingBoxes`).
 */
export function detailBoxes(tower, sections, spec) {
    const out = [];
    const shape = { lean: tower.lean || 0, toward: tower.toward, pivot: tower.base, tall: tower.stands, plain: true, part: 'detail' };
    const body = sections.filter((box) => box.part === 'body' || box.part === 'section');
    const P = spec.pier;
    const Bd = spec.band;
    const L = spec.ledge;
    for (const box of body) {
        const top = box.y + box.h;
        // Round its four corners in turn: a face runs from one corner to
        // the next, its piers stand just proud of it (`out`, along the
        // face's outward normal), and each face draws the pier at the
        // corner it starts from, so every corner has one.
        const ring = [[-box.w / 2, -box.d / 2], [box.w / 2, -box.d / 2], [box.w / 2, box.d / 2], [-box.w / 2, box.d / 2]];
        for (let f = 0; f < 4; f++) {
            const [ax, az] = ring[f];
            const [bx, bz] = ring[(f + 1) % 4];
            const length = Math.hypot(bx - ax, bz - az);
            const ux = (bx - ax) / length;
            const uz = (bz - az) / length;
            // Outward: the face's normal, turned from its run.
            const nx = uz;
            const nz = -ux;
            const count = Math.max(1, Math.round(length / P.every));
            for (let k = 0; k < count; k++) {
                const corner = k === 0;
                const wide = corner ? P.corner : P.width;
                const deep = corner ? P.corner : P.out;
                const along = (length * k) / count;
                const cx = ax + ux * along + nx * (deep / 2);
                const cz = az + uz * along + nz * (deep / 2);
                // Its width runs along the face, its depth out from it.
                const alongX = Math.abs(ux) > 0.5;
                out.push({
                    ...shape, x: box.x + cx, y: box.y, z: box.z + cz,
                    w: alongX ? wide : deep, h: box.h, d: alongX ? deep : wide, tint: P.tint
                });
            }
        }
        // Bands round it, every few floors, from its foot to under its top.
        for (let y = box.y + Bd.every; y < top - Bd.height; y += Bd.every) {
            out.push({ ...shape, x: box.x, y, z: box.z, w: box.w + Bd.out * 2, h: Bd.height, d: box.d + Bd.out * 2, tint: Bd.tint });
        }
        // And a ledge round its top.
        out.push({ ...shape, x: box.x, y: top - L.height, z: box.z, w: box.w + L.out * 2, h: L.height, d: box.d + L.out * 2, tint: L.tint });
    }
    // Its roof: plant, and a mast, on the highest section.
    const crown = body[body.length - 1];
    if (crown) {
        const y = crown.y + crown.h;
        spec.crown.plant.forEach(([fx, fz, fw, fd, h]) => {
            out.push({ ...shape, x: crown.x + fx * crown.w, y, z: crown.z + fz * crown.d, w: fw * crown.w, h, d: fd * crown.d, tint: spec.crown.tint });
        });
        const M = spec.crown.mast;
        out.push({ ...shape, x: crown.x + M.at[0] * crown.w, y, z: crown.z + M.at[1] * crown.d, w: M.width, h: M.height, d: M.width, tint: M.tint });
    }
    return out;
}

const CORNERS = [
    [-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1],
    [-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]
];
// Four walls and a lid, wound to face out. A tower's underside is never seen.
const FACES = [[0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0], [4, 7, 6, 5]];

/** The eight corners of one of `towerBoxes`' boxes, in the world. A box
 *  leans about its `pivot` (its own foot if it has none). */
export function boxCorners(box) {
    const pivot = box.pivot === undefined ? box.y : box.pivot;
    const lift = box.y - pivot;
    return CORNERS.map(([sx, sy, sz]) => {
        const p = leanPoint([sx * box.w / 2, lift + sy * box.h, sz * box.d / 2], box.lean, box.toward);
        return [box.x + p[0], pivot + p[1], box.z + p[2]];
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
 * from `at`: how far along the wall, and how far up it, in meters, the
 * second from its tower's foot (`rise` and the box's own height), so the
 * floors of a setback run on from those below it. A box whose tower is
 * shorter than `least` (its `tall`, or its own height if it has none), a
 * `plain` box, and every lid, is given -1 up, which says "no windows here".
 * Returns the next place.
 */
export function boxWalls(box, least, out, at) {
    let i = at;
    const plain = Boolean(box.plain) || (box.tall === undefined ? box.h : box.tall) < least;
    const rise = box.rise || 0;
    FACES.forEach((face, index) => {
        const lid = index === FACES.length - 1;
        // Walls 0 and 2 run across the box, 1 and 3 along its depth.
        const wide = index % 2 === 0 ? box.w : box.d;
        // The corners in boxTriangles' order: p, q, r, p, r, s, where p and
        // s are the wall's foot and q and r its top.
        const corners = [[0, 0], [0, box.h], [wide, box.h], [0, 0], [wide, box.h], [wide, 0]];
        for (const [along, up] of corners) {
            out[i] = lid || plain ? 0 : along;
            out[i + 1] = lid || plain ? -1 : rise + up;
            i += 2;
        }
    });
    return i;
}

// ---- The towers' faces (Steve's QA, 2026-11-25) ------------------------------

/**
 * WHICH FACADE A TOWER WEARS: Corner Office's choice (www/office/js/city.js
 * `towerStyle`, copied 2026-11-25), so the towers seen from the bay are
 * dressed as the office sees them: a tall one in glass, on a grid or
 * behind fins, a lower one in either of those or in bands, by its tone.
 * The low blocks, which Corner Office gives bands, are bands or rows of
 * punched windows here, half and half, which is this game's own.
 */
export function towerStyle(tower) {
    if (tower.low) return tower.tone < 0.5 ? 'punched' : 'bands';
    if (tower.h > 160) return tower.tone < 0.55 ? 'grid' : 'fins';
    return ['grid', 'bands', 'fins'][Math.floor(tower.tone * 3) % 3];
}

/**
 * A small number of a tower's own, 0 to 88, for its windows' dice and its
 * crown's: the same every time. Small, because the GPU hashes it in single
 * precision, where a large argument is a different hash from the one a
 * browser on another card would draw.
 */
export function faceSeed(tower) {
    return Math.abs(Math.round(tower.x * 7.3 + tower.z * 3.1)) % 89;
}

/** How worn a tower's walls are, 0 to `most`: what became of it, and more
 *  if it burns (config `city.windows.wear`). */
export function wearOf(tower, wear) {
    return Math.min(wear.most, (wear[tower.state] || 0) + (tower.burning ? wear.burning : 0));
}

/**
 * What a tower's windows need, as the numbers each corner carries to the
 * shader (cityview.js windowChunk): `facade`, [across, floor, pane width,
 * pane height], the cell a window sits in in meters and the share of it the
 * pane is; `wear`, [dark, seed, worn, broken], how much light a pane takes,
 * the tower's dice, how worn its walls are, and how far up its walls it was
 * snapped off (-1 for one whose top still stands); and `far`, the even
 * darkening it all comes to where a window is too small to draw
 * (`farDarkening`). A podium is in the config's podium facade.
 */
export function faceOf(tower, part, W) {
    const style = W.styles[part === 'podium' ? W.podium : towerStyle(tower)];
    const facade = [style.across, style.floor, style.pane[0], style.pane[1]];
    const broken = tower.state === 'broken' || tower.state === 'fallen' ? tower.stands : -1;
    const wear = [style.dark, faceSeed(tower), wearOf(tower, W.wear), broken];
    return { facade, wear, far: farDarkening(facade, wear, W) };
}

/**
 * THE EVEN DARKENING A WALL COMES TO FAR OFF, where its windows and the
 * patches of ruin across them are smaller than a pixel: what the shader
 * fades to, so the city does not shimmer, and what the city's whole tone
 * is (tests/titan-skyline holds its mean to what one window everywhere
 * gave, so a titan is no harder to see against it). The pane's share of
 * the wall, darkened by the pane's own (its glints of sky taken in) or,
 * where it is blown out, by `blown`; and the wall between, sooted where
 * the patches are and in the streaks above them.
 */
export function farDarkening(facade, wear, W) {
    const pane = facade[2] * facade[3];
    const worn = wear[2];
    const glints = 1 + W.bright.share * (W.bright.dark - 1);
    const blown = worn + (1 - worn) * worn * W.stray;
    const windows = wear[0] * glints * (1 - blown) + W.blown * blown;
    const wall = worn * W.ruin.soot + worn * (1 - worn) * W.ruin.soot * W.ruin.streak * 0.5;
    return wall + (Math.max(windows, wall) - wall) * pane;
}

/** How many numbers `boxLook` writes for one box: four of each a corner. */
export const LOOK_FLOATS = FACES.length * 6 * 4;

/**
 * One box's corners' facade and wear (`faceOf`), written into `facades` and
 * `wears` from `at`, and its far darkening into `fars` from `at / 4`. Each
 * wall rolls its own dice (its seed moved on by thirteen a wall), so the
 * four walls of a tower are not the same wall. Returns the next place.
 */
export function boxLook(look, facades, wears, fars, at) {
    let i = at;
    for (let face = 0; face < FACES.length; face++) {
        for (let corner = 0; corner < 6; corner++) {
            facades.set(look.facade, i);
            wears.set([look.wear[0], look.wear[1] + face * 13, look.wear[2], look.wear[3]], i);
            fars[i / 4] = look.far;
            i += 4;
        }
    }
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
