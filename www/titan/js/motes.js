// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * motes.js - the small things a big thing throws into the air: spray, dust,
 * clods of earth, pieces of stone. Where each is at any moment, and the
 * recipes that say what a splash, a footfall, a breach or a shattered
 * boulder is made of.
 *
 * ENTIRELY PURE. No THREE, no DOM, no clock, and its random numbers are
 * seeded, so the same splash is the same splash. moteview.js draws the
 * answers.
 *
 * WHY THIS EXISTS (Steve's look at T6: the column a piece of wreckage raised
 * in the bay "looks pretty bad and super low-res"). It was three white boxes
 * stacked on each other, scaled up and down. A splash is not a shape. It is
 * a few dozen things each going its own way, and the shape is what they
 * make between them for a moment. So is the dust under a foot a hundred
 * meters tall, and the earth a titan throws off as it climbs out of the
 * ground.
 *
 * A MOTE IS A STARTING POINT, A VELOCITY AND A LIFE, AND NOTHING IS ADDED UP
 * FRAME BY FRAME. `moteAt` is where it is `age` seconds on, in closed form,
 * so a pause holds it, a slow phone draws the same arc as a fast desktop,
 * and a test can ask where a drop is at 1.7 seconds without stepping there.
 *
 * THREE KINDS. A SOFT mote is a round soft-edged square that faces the eye:
 * a drop of spray, a puff of dust. It swells as it goes and shrinks away at
 * the end of its life, since a thing that fades by shrinking needs no
 * see-through sorting. A SOLID one is a lump of rock that tumbles: a clod,
 * a slab of runway, a piece of a boulder. A HOT one (`hot`) is a soft one
 * that glows, added to the frame and not lit: an ember (moteview.js draws
 * each kind in its own pool).
 *
 * THINGS THIS SIZE MOVE SLOWLY. Gravity here is the real one. A column of
 * water forty meters tall takes three seconds to go up and three to come
 * down, and a clod thrown from a foot that long hangs in the air. Hurried
 * along it reads as small and near (the same lesson as a titan's swing,
 * config `strike`).
 */

import { seeded } from './stone.min.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (edge0, edge1, x) => {
    const t = clamp01((x - edge0) / (edge1 - edge0));
    return t * t * (3 - 2 * t);
};
const pick = (pair, t) => pair[0] + (pair[1] - pair[0]) * t;

/** The real one, meters a second squared. */
export const GRAVITY = 9.81;

/**
 * Where a mote is `age` seconds after it began: `{ point, size, turn }`, or
 * null before it begins, once its life is over, or once it has fallen to
 * its `floor`.
 *
 * `mote` is `{ at, v, size, life }` and whatever of these it wants:
 *   gravity   meters a second squared downward (the real one if not said)
 *   drag      how fast the air stops it, per second. With drag it settles
 *             to falling at `gravity / drag` and drifting with the wind
 *   wind      meters a second it is carried toward +X at full wind
 *   grow      how many times its first size it has swollen to by the end
 *   floor     the height at which it is gone (the sea, the ground)
 *   solid     a lump, which tumbles (`spin` radians a second) and does not
 *             swell. `shape` stretches it: [wide, tall, deep] of its size
 *   hot       an ember: soft, but drawn as added light (moteview.js)
 */
export function moteAt(mote, age, wind = 0) {
    if (!(age >= 0) || age >= mote.life) return null;
    const g = mote.gravity === undefined ? GRAVITY : mote.gravity;
    const k = mote.drag || 0;
    const [x, y, z] = mote.at;
    const [vx, vy, vz] = mote.v;
    let point;
    if (k > 0) {
        // It heads for a steady fall and a steady drift, and the air takes
        // away what it started with.
        const tx = (mote.wind || 0) * wind;
        const ty = -g / k;
        const gone = (1 - Math.exp(-k * age)) / k;
        point = [x + tx * age + (vx - tx) * gone, y + ty * age + (vy - ty) * gone, z + vz * gone];
    } else {
        point = [x + vx * age, y + vy * age - g * age * age / 2, z + vz * age];
    }
    if (mote.floor !== undefined && point[1] < mote.floor && age > 0) return null;
    const u = age / mote.life;
    if (mote.solid) {
        // Whole until the last of its life, then gone quickly.
        return { point, size: mote.size * (1 - smooth(0.82, 1, u)), turn: (mote.spin || 0) * age };
    }
    const swollen = 1 + ((mote.grow || 1) - 1) * u;
    // In at once, and away over the last third.
    return { point, size: mote.size * swollen * Math.min(1, u * 10) * (1 - smooth(0.62, 1, u)), turn: 0 };
}

/** How high a thing thrown up at `speed` meters a second gets, with no air. */
export function riseOf(speed, gravity = GRAVITY) {
    return speed * speed / (2 * gravity);
}

/** The speed that throws a thing `height` meters up, with no air. */
export function throwFor(height, gravity = GRAVITY) {
    return Math.sqrt(2 * gravity * Math.max(0, height));
}

/** How many of a recipe's `count` a `share` of it is: at least one of
 *  anything there was any of. */
export function shareOf(count, share) {
    return count > 0 ? Math.max(1, Math.round(count * clamp01(share))) : 0;
}

// ---- The recipes ------------------------------------------------------------
//
// Each returns a list of motes, ready for `moteAt`. `seed` makes it the same
// list every time, and `share` (0 to 1) thins it for a phone or for calmer
// effects without changing its shape.

/**
 * A SPLASH: something heavy going into the bay at `point` (config
 * `motes.splash`). A core that jets straight up, a crown thrown outward
 * round it, and mist that hangs and leans with the wind after the water has
 * come down.
 */
export function splashOf(point, seed, spec, share = 1) {
    const random = seeded(seed);
    const out = [];
    const floor = point[1] - 0.5;
    for (let i = 0; i < shareOf(spec.core.count, share); i++) {
        const angle = random() * Math.PI * 2;
        const out2 = spec.core.spread * random();
        out.push({
            at: [point[0] + Math.cos(angle) * out2 * 0.3, point[1], point[2] + Math.sin(angle) * out2 * 0.3],
            v: [Math.cos(angle) * out2, throwFor(pick(spec.core.height, random())), Math.sin(angle) * out2],
            size: pick(spec.core.size, random()), life: spec.core.life, grow: 1.8, floor, color: spec.color
        });
    }
    for (let i = 0; i < shareOf(spec.crown.count, share); i++) {
        // Evenly round the ring, each a little off its place.
        const angle = (i + random() * 0.8) / spec.crown.count * Math.PI * 2;
        const away = pick(spec.crown.out, random());
        out.push({
            at: [point[0] + Math.cos(angle) * spec.crown.ring, point[1], point[2] + Math.sin(angle) * spec.crown.ring],
            v: [Math.cos(angle) * away, throwFor(pick(spec.crown.height, random())), Math.sin(angle) * away],
            size: pick(spec.crown.size, random()), life: spec.crown.life, grow: 1.5, floor, color: spec.color
        });
    }
    for (let i = 0; i < shareOf(spec.mist.count, share); i++) {
        const angle = random() * Math.PI * 2;
        const reach = spec.mist.spread * Math.sqrt(random());
        out.push({
            at: [point[0] + Math.cos(angle) * reach, point[1] + pick(spec.mist.lift, random()), point[2] + Math.sin(angle) * reach],
            v: [0, pick(spec.mist.rise, random()), 0], size: pick(spec.mist.size, random()), life: pick(spec.mist.life, random()),
            grow: 2.2, gravity: 0.6, drag: 0.5, wind: spec.mist.wind, color: spec.mistColor
        });
    }
    return out;
}

/**
 * THE SEA BREAKS ON THE LAND (config `motes.breaker`): a crest coming in
 * against the spit's edge at `station` (sea.js breakerStations) throws a
 * sheet of spray up over it, spread along the edge, a little of it carried
 * inland, with mist behind. `hard` is 0 to 1: how big a crest it was.
 */
export function breakerOf(station, hard, seed, spec, share = 1) {
    const random = seeded(seed);
    const out = [];
    const strength = clamp01(hard);
    for (let i = 0; i < shareOf(spec.count, share * (0.5 + 0.5 * strength)); i++) {
        const along = (random() * 2 - 1) * spec.along;
        out.push({
            at: [station.x + station.side * random() * 2, 0, station.z + along],
            // Up, and back over the land.
            v: [-station.side * pick(spec.inland, random()), throwFor(pick(spec.height, random()) * (0.45 + 0.55 * strength)), (random() - 0.5) * 3],
            size: pick(spec.size, random()), life: spec.life, grow: 1.7, floor: -1, color: spec.color
        });
    }
    for (let i = 0; i < shareOf(spec.mist, share * strength); i++) {
        out.push({
            at: [station.x, 2 + random() * 5, station.z + (random() * 2 - 1) * spec.along],
            v: [-station.side * random() * 2, 1 + random() * 2.5, 0], size: pick(spec.mistSize, random()), life: pick(spec.mistLife, random()),
            grow: 2.2, gravity: 0.5, drag: 0.5, wind: spec.wind, color: spec.mistColor
        });
    }
    return out;
}

/**
 * How wide the ring of foam a splash leaves on the water is, and how much of
 * it is left, `age` seconds after: `{ radius, share }`, or null once it has
 * gone. It spreads fast and slows, and thins as it goes.
 */
export function foamRingAt(age, ring) {
    const u = age / ring.life;
    if (!(u >= 0) || u >= 1) return null;
    return { radius: ring.radius * (1 - (1 - u) * (1 - u)), share: (1 - u) * (1 - u) };
}

/**
 * A FOOT COMES DOWN (config `motes.footfall`): a ring of dust driven out
 * along the ground from under it, and clods of earth kicked up. `foot` is
 * the foot's length in meters, which is what everything is sized by, so an
 * apex's step is twice a walker's.
 */
export function footfallOf(spot, foot, seed, spec, share = 1) {
    const random = seeded(seed);
    const scale = foot / spec.foot;
    const out = [];
    const count = shareOf(spec.ring.count, share);
    for (let i = 0; i < count; i++) {
        const angle = (i + random() * 0.7) / count * Math.PI * 2;
        const away = pick(spec.ring.out, random()) * scale;
        out.push({
            at: [spot.x + Math.cos(angle) * foot * 0.5, pick(spec.ring.lift, random()) * scale, spot.z + Math.sin(angle) * foot * 0.5],
            v: [Math.cos(angle) * away, pick(spec.ring.rise, random()), Math.sin(angle) * away],
            size: pick(spec.ring.size, random()) * scale, life: pick(spec.ring.life, random()),
            grow: 2.4, gravity: 0, drag: spec.ring.drag, wind: spec.ring.wind,
            color: spec.colors[Math.floor(random() * spec.colors.length)]
        });
    }
    for (let i = 0; i < shareOf(spec.clods.count, share); i++) {
        const angle = random() * Math.PI * 2;
        const away = pick(spec.clods.out, random()) * Math.sqrt(scale);
        out.push({
            at: [spot.x + Math.cos(angle) * foot * 0.4, 0.5, spot.z + Math.sin(angle) * foot * 0.4],
            v: [Math.cos(angle) * away, throwFor(pick(spec.clods.height, random()) * scale), Math.sin(angle) * away],
            // Thrown higher by a longer foot, and so longer in the air.
            size: pick(spec.clods.size, random()) * scale, life: spec.clods.life * Math.sqrt(scale), floor: 0,
            solid: true, spin: pick(spec.clods.spin, random()), color: spec.clod
        });
    }
    return out;
}

/**
 * THE GROUND BREAKS (config `motes.breach`): one burst of a titan's climb
 * out of the ground. `size` is the titan's height in meters, and `kind`
 * names the moment (titans.js riseMoments): `crack` as its fists come
 * through, `slam` as a hand comes down on the runway, `heave` as its body
 * comes up, and `step` as it stands out of the pit. Each is slabs and clods
 * thrown up and out, and a bank of dust.
 */
export function breachOf(spot, size, kind, seed, spec, share = 1) {
    const random = seeded(seed);
    const one = spec[kind] || spec.crack;
    const scale = size / 100;
    const out = [];
    const wide = one.wide * scale;
    for (let i = 0; i < shareOf(one.slabs, share); i++) {
        const angle = random() * Math.PI * 2;
        const from = wide * Math.sqrt(random());
        const away = pick(spec.slab.out, random()) * Math.sqrt(scale);
        out.push({
            at: [spot.x + Math.cos(angle) * from, 1, spot.z + Math.sin(angle) * from],
            v: [Math.cos(angle) * away, throwFor(pick(one.height, random()) * scale), Math.sin(angle) * away],
            // A taller titan throws them higher, and they are in the air
            // longer by the square root of that. Slabs: flat, and long.
            size: pick(spec.slab.size, random()) * scale, life: spec.slab.life * Math.sqrt(scale), floor: 0,
            solid: true, spin: pick(spec.slab.spin, random()), shape: [1, 0.36, 1.35],
            color: spec.slab.colors[Math.floor(random() * spec.slab.colors.length)]
        });
    }
    for (let i = 0; i < shareOf(one.dust, share); i++) {
        const angle = random() * Math.PI * 2;
        const from = wide * Math.sqrt(random());
        const away = pick(spec.dust.out, random()) * scale;
        out.push({
            at: [spot.x + Math.cos(angle) * from, pick(spec.dust.lift, random()) * scale, spot.z + Math.sin(angle) * from],
            v: [Math.cos(angle) * away, pick(spec.dust.rise, random()) * scale, Math.sin(angle) * away],
            size: pick(spec.dust.size, random()) * scale, life: pick(spec.dust.life, random()),
            grow: 2.6, gravity: 0, drag: spec.dust.drag, wind: spec.dust.wind,
            color: spec.dust.colors[Math.floor(random() * spec.dust.colors.length)]
        });
    }
    return out;
}

/**
 * DUST ROLLING OUT OF THE PIT WHILE A TITAN CLIMBS (config `motes.breach`,
 * `every`, `puff` and `roll`): one puff, `puff` billows of the breach's own
 * dust, smaller and slower than a burst's (`roll`), rolling from round the
 * pit's edge and drifting out low. One every `every`
 * seconds of a climb hides the line where a body as big as a tower passes
 * through flat ground, and the ground round it, from far off. `size` is the
 * titan's height in meters, as for `breachOf`.
 */
export function climbDustOf(spot, size, seed, spec, share = 1) {
    const random = seeded(seed);
    const scale = size / 100;
    const D = spec.dust;
    const R = spec.roll;
    const out = [];
    for (let i = 0; i < shareOf(spec.puff, share); i++) {
        const angle = random() * Math.PI * 2;
        const from = spec.heave.wide * scale * (0.5 + 0.5 * random());
        const away = pick(D.out, random()) * scale;
        out.push({
            at: [spot.x + Math.cos(angle) * from, pick(D.lift, random()) * scale * 0.5, spot.z + Math.sin(angle) * from],
            v: [Math.cos(angle) * away, pick(D.rise, random()) * scale * R.rise, Math.sin(angle) * away],
            size: pick(D.size, random()) * scale * R.size, life: pick(D.life, random()),
            grow: R.grow, gravity: 0, drag: D.drag, wind: D.wind,
            color: D.colors[Math.floor(random() * D.colors.length)]
        });
    }
    return out;
}

/**
 * A BOULDER COMES APART IN THE AIR (config `motes.shatter`), shot down at
 * `point` while it was moving at `velocity`. Its pieces keep most of its
 * way and are thrown outward from its middle, in a puff of its own dust.
 * `size` is how far across it was.
 */
export function shatterOf(point, velocity, size, seed, spec, share = 1) {
    const random = seeded(seed);
    const out = [];
    const toward = () => {
        // A direction, even over the ball.
        const y = random() * 2 - 1;
        const a = random() * Math.PI * 2;
        const flat = Math.sqrt(1 - y * y);
        return [Math.cos(a) * flat, y, Math.sin(a) * flat];
    };
    for (let i = 0; i < shareOf(spec.pieces, share); i++) {
        const d = toward();
        const burst = pick(spec.burst, random());
        out.push({
            at: [point[0] + d[0] * size * 0.25, point[1] + d[1] * size * 0.25, point[2] + d[2] * size * 0.25],
            v: [velocity[0] * spec.carry + d[0] * burst, velocity[1] * spec.carry + d[1] * burst, velocity[2] * spec.carry + d[2] * burst],
            size: size * pick(spec.size, random()), life: spec.life, floor: spec.floor,
            solid: true, spin: pick(spec.spin, random()), color: spec.color
        });
    }
    for (let i = 0; i < shareOf(spec.dust, share); i++) {
        const d = toward();
        out.push({
            at: point.slice(),
            v: [velocity[0] * 0.3 + d[0] * spec.puff, velocity[1] * 0.3 + d[1] * spec.puff, velocity[2] * 0.3 + d[2] * spec.puff],
            size: size * pick(spec.dustSize, random()), life: pick(spec.dustLife, random()),
            grow: 2.4, gravity: 0.8, drag: 0.9, wind: 6, color: spec.dustColor
        });
    }
    return out;
}

/**
 * A BOULDER LANDS ON THE LINE (config `motes.impact`): earth thrown up over
 * the berm's lip from where it struck, and a bank of dust that rolls back
 * toward the gun.
 */
export function impactOf(point, seed, spec, share = 1) {
    const random = seeded(seed);
    const out = [];
    for (let i = 0; i < shareOf(spec.clods, share); i++) {
        const angle = random() * Math.PI * 2;
        const away = pick(spec.out, random());
        out.push({
            at: [point[0] + Math.cos(angle) * 2, point[1], point[2] + Math.sin(angle) * 2],
            v: [Math.cos(angle) * away, throwFor(pick(spec.height, random())), Math.sin(angle) * away],
            size: pick(spec.size, random()), life: spec.life, floor: point[1] - 6,
            solid: true, spin: pick(spec.spin, random()), color: spec.color
        });
    }
    for (let i = 0; i < shareOf(spec.dust, share); i++) {
        const angle = random() * Math.PI * 2;
        const away = pick(spec.dustOut, random());
        out.push({
            at: [point[0] + Math.cos(angle) * 3, point[1] + random() * 3, point[2] + Math.sin(angle) * 3],
            v: [Math.cos(angle) * away, pick(spec.dustRise, random()), Math.sin(angle) * away],
            size: pick(spec.dustSize, random()), life: pick(spec.dustLife, random()),
            grow: 2.6, gravity: 0, drag: 0.8, wind: 5,
            color: spec.dustColors[Math.floor(random() * spec.dustColors.length)]
        });
    }
    return out;
}

/**
 * A PLATE BREAKS AWAY (config `motes.plate`): a titan's armor coming off at
 * `point`, thrown the way `out` points (a unit vector, away from its
 * body), in slabs that fall the long way down and a puff of stone dust.
 * `size` is how wide the plate was.
 */
export function plateOf(point, out, size, seed, spec, share = 1) {
    const random = seeded(seed);
    const list = [];
    for (let i = 0; i < shareOf(spec.slabs, share); i++) {
        const push = pick(spec.push, random());
        list.push({
            at: [point[0] + (random() - 0.5) * size * 0.7, point[1] + (random() - 0.5) * size * 0.7, point[2] + (random() - 0.5) * size * 0.3],
            v: [out[0] * push + (random() - 0.5) * spec.scatter, pick(spec.lift, random()), out[2] * push + (random() - 0.5) * spec.scatter],
            size: size * pick(spec.size, random()), life: spec.life, floor: 0,
            solid: true, spin: pick(spec.spin, random()), shape: [1, 1.2, 0.4], color: spec.color
        });
    }
    for (let i = 0; i < shareOf(spec.dust, share); i++) {
        list.push({
            at: [point[0] + (random() - 0.5) * size, point[1] + (random() - 0.5) * size, point[2]],
            v: [out[0] * 4 + (random() - 0.5) * 5, 1 + random() * 3, out[2] * 4 + (random() - 0.5) * 5],
            size: size * pick(spec.dustSize, random()), life: pick(spec.dustLife, random()),
            grow: 2.4, gravity: 1.2, drag: 0.7, wind: 6, color: spec.dustColor
        });
    }
    return list;
}

/**
 * A TOWER COMES DOWN (config `motes.fall`; TASKS T9a, Steve: make the first
 * falling building "look fantastic"). What the fall throws out, laid out
 * over its seconds, as `[{ after, list }]`: `after` is seconds into the fall
 * and `list` the motes that begin then. `fall` says where and how:
 *
 *   x, z, base   the tower's middle, and its foot's height
 *   breakAt      the height it breaks at (the floor where its top tips)
 *   seconds      how long it takes to come down
 *   topAt(t)     the height of the crushing front `t` seconds in
 *   axisAt(t, y) where the tower's upright line at height `y` (as it stood)
 *                is `t` seconds in, tipped as its top is (optional)
 *   widthAt(y)   how wide the tower is at height `y`, meters
 *   wide         its widest, at the foot
 *
 * NOTHING HANGS OVER IT (Steve's look: "the rubble flying out of the top
 * doesn't look quite right - it seems to defy gravity"). The front comes
 * down faster than a thing let go of would fall (a tall tower is crushed
 * in a few seconds), so pieces thrown up and left to ordinary gravity were
 * left hanging over the falling top. Now a piece leaves the front moving
 * down with it (`chunk.carry` of its speed), is never thrown up, and falls
 * by the front's own pull or more (`chunk.ahead`), so it falls ahead of the
 * front, as the debris of a falling building does. The front's dust leaves
 * moving down with it too (`front.carry`), and settles.
 *
 * THREE THINGS, as a building that has given way throws them:
 *
 *   the break     floors blowing out where it breaks: dust driven out of
 *                 every face, pieces, and embers
 *   the front     as the front comes down, dust bursting out of the faces
 *                 at the front, every `every` seconds, and pieces raining
 *                 down outside the foot
 *   the ground    from `ground.from` of the fall, and in one last heave as
 *                 it ends, a cloud rolling out low from its foot
 */
export function fallOf(fall, seed, spec, share = 1) {
    const random = seeded(seed);
    const groups = [];
    const D = spec.dust;
    const C = spec.chunk;
    // How fast the front is coming down `t` seconds in, and the most it is
    // pulled down by at any moment, from its own heights.
    const h = 0.02;
    const speedAt = (t) => Math.max(0, (fall.topAt(t - h) - fall.topAt(t + h)) / (2 * h));
    let pull = 0;
    for (let t = h; t < fall.seconds - h; t += fall.seconds / 50) {
        pull = Math.max(pull, -(fall.topAt(t + h) - 2 * fall.topAt(t) + fall.topAt(t - h)) / (h * h));
    }
    const falls = Math.max(GRAVITY, pull * C.ahead);
    // A billow of dust driven out of the faces at height `y`, `kind` its
    // recipe, at a share `size` of the tower's width there, leaving with
    // `kind.carry` of the front's speed `speed`.
    // The middle of the tower at height `y`, `after` seconds in: on its own
    // line, carried round as its top tips.
    const middle = (after, y) => (fall.axisAt ? fall.axisAt(after, y) : [fall.x, y, fall.z]);
    const billow = (y, kind, width, speed = 0, after = 0) => {
        const angle = random() * Math.PI * 2;
        const away = pick(kind.out, random());
        const [cx, cy, cz] = middle(after, y);
        return {
            at: [cx + Math.cos(angle) * width * 0.5, cy, cz + Math.sin(angle) * width * 0.5],
            v: [Math.cos(angle) * away, pick(kind.rise, random()) - speed * (kind.carry || 0), Math.sin(angle) * away],
            size: width * pick(kind.size, random()), life: pick(kind.life, random()),
            grow: kind.grow, gravity: kind.gravity || 0, drag: D.drag, wind: D.wind,
            color: D.colors[Math.floor(random() * D.colors.length)]
        };
    };
    // A piece knocked out of the faces at height `y`, going down with the
    // front (`speed`) and falling ahead of it to the ground.
    const piece = (y, width, speed = 0, after = 0) => {
        const angle = random() * Math.PI * 2;
        const away = pick(C.out, random());
        const [cx, cy, cz] = middle(after, y);
        return {
            at: [cx + Math.cos(angle) * width * 0.5, cy, cz + Math.sin(angle) * width * 0.5],
            v: [Math.cos(angle) * away, pick(C.lift, random()) - speed * C.carry, Math.sin(angle) * away],
            size: pick(C.size, random()), life: C.life, floor: fall.base, gravity: falls,
            solid: true, spin: pick(C.spin, random()), shape: [1, 0.55, 0.8],
            color: C.colors[Math.floor(random() * C.colors.length)]
        };
    };

    // THE BREAK.
    const B = spec.break;
    const wideAtBreak = fall.widthAt(fall.breakAt);
    const broken = [];
    for (let i = 0; i < shareOf(B.jets, share); i++) broken.push(billow(fall.breakAt, B, wideAtBreak));
    for (let i = 0; i < shareOf(B.chunks, share); i++) broken.push(piece(fall.breakAt, wideAtBreak));
    broken.push(...embersOf([fall.x, fall.breakAt, fall.z], [0, 0, 0], 0, Math.sqrt(wideAtBreak / 40), random, B, share));
    groups.push({ after: 0, list: broken });

    // THE FRONT, AND THE GROUND.
    const Fr = spec.front;
    const G = spec.ground;
    const steps = Math.floor(fall.seconds / spec.every + 1e-9);
    for (let k = 1; k <= steps; k++) {
        const after = k * spec.every;
        const list = [];
        const y = fall.topAt(after);
        if (fall.topAt(after - spec.every) - y > Fr.least) {
            const width = fall.widthAt(y);
            const speed = speedAt(after);
            for (let i = 0; i < shareOf(Fr.jets, share); i++) list.push(billow(y, Fr, width, speed, after));
            for (let i = 0; i < shareOf(Fr.chunks, share); i++) list.push(piece(y, width, speed, after));
        }
        if (after >= fall.seconds * G.from) {
            for (let i = 0; i < shareOf(G.puffs, share); i++) list.push(billow(fall.base + pick(G.lift, random()), G, fall.wide * G.ring));
        }
        if (list.length) groups.push({ after, list });
    }
    const last = [];
    for (let i = 0; i < shareOf(G.last, share); i++) last.push(billow(fall.base + pick(G.lift, random()), G, fall.wide * G.ring));
    groups.push({ after: fall.seconds, list: last });
    return groups;
}

/** A direction even over the ball, from two draws of `random`. */
function anyWay(random) {
    const y = random() * 2 - 1;
    const a = random() * Math.PI * 2;
    const flat = Math.sqrt(1 - y * y);
    return [Math.cos(a) * flat, y, Math.sin(a) * flat];
}

/** Embers thrown from `point`, leaning `lean` of the way toward `out` (a
 *  unit vector), hot and quick to go: an `embers` count, `burst` speeds,
 *  `emberSize`, `emberLife` and `emberColors` from `spec`, each size times
 *  `scale`. */
function embersOf(point, out, lean, scale, random, spec, share) {
    const list = [];
    for (let i = 0; i < shareOf(spec.embers, share); i++) {
        const d = anyWay(random);
        const w = [d[0] + out[0] * lean, Math.abs(d[1]) * 0.8 + 0.3 + out[1] * lean, d[2] + out[2] * lean];
        const n = Math.hypot(w[0], w[1], w[2]) || 1;
        const speed = pick(spec.burst, random());
        list.push({
            at: point.slice(),
            v: [w[0] / n * speed, w[1] / n * speed, w[2] / n * speed],
            size: pick(spec.emberSize, random()) * scale, life: pick(spec.emberLife, random()),
            grow: 0.45, gravity: GRAVITY, drag: spec.drag, wind: 2, hot: true,
            color: spec.emberColors[Math.floor(random() * spec.emberColors.length)]
        });
    }
    return list;
}

/**
 * A HELICOPTER'S FLARES (config `motes.flares`; friendly fire, 2026-11-27):
 * as it breaks off, hot points thrown out to either side of it and down,
 * slowed by the air and falling slowly, each gone in a couple of seconds.
 * `side` is which way it is breaking (+1 to the right), and they go out
 * from both sides, more of them behind its turn.
 */
export function flaresOf(point, side, seed, spec, share = 1) {
    const random = seeded(seed);
    const list = [];
    const count = shareOf(spec.count, share);
    for (let i = 0; i < count; i++) {
        // Alternately to each side, out and a little down.
        const out = (i % 2 === 0 ? -side : side) * (0.6 + random() * 0.4);
        const speed = pick(spec.speed, random());
        const v = [out * speed, -0.2 * speed + random() * 3, (random() - 0.5) * speed * 0.8];
        list.push({
            at: point.slice(), v, size: pick(spec.size, random()), life: pick(spec.life, random()),
            grow: 0.6, gravity: spec.gravity, drag: spec.drag, wind: 3, hot: true,
            color: spec.colors[Math.floor(random() * spec.colors.length)]
        });
    }
    return list;
}

/**
 * GLASS FROM THE TOWER'S CAB (config `friendView.glass`; friendly fire,
 * 2026-11-27): small pale pieces knocked out of it at `point`, out along
 * `out` (the way back toward the gun, a unit vector) and falling the long
 * way to the ground.
 */
export function glassOf(point, out, seed, spec, share = 1) {
    const random = seeded(seed);
    const list = [];
    for (let i = 0; i < shareOf(spec.pieces, share); i++) {
        const push = pick(spec.push, random());
        const side = (random() - 0.5) * push;
        list.push({
            at: [point[0] + (random() - 0.5), point[1] + (random() - 0.5), point[2] + (random() - 0.5)],
            v: [out[0] * push - out[2] * side, pick(spec.lift, random()), out[2] * push + out[0] * side],
            size: pick(spec.size, random()), life: spec.life, floor: 0,
            solid: true, spin: 3 + random() * 4, shape: [1, 0.15, 0.8], color: spec.color
        });
    }
    return list;
}

/**
 * A ROCKET BREAKS PIECES OFF A TITAN (config `motes.chunks`; Steve's QA,
 * 2026-11-25: "flashier damage when a rocket strikes a titan"). Slabs of
 * its stone blown off at `point`, back the way the rocket came (`out`, a
 * unit vector along the ground toward the gun: what a blast spalls off a
 * face comes off the face it struck) and left to fall the long way down, a
 * spray of embers from the seams behind the stone, and a puff of stone
 * dust. `scale` is the titan's height over a walker's, so an apex sheds
 * slabs twice the size.
 */
export function chunksOf(point, out, scale, seed, spec, share = 1) {
    const random = seeded(seed);
    const list = [];
    for (let i = 0; i < shareOf(spec.pieces, share); i++) {
        const push = pick(spec.push, random());
        const side = (random() - 0.5) * spec.scatter;
        list.push({
            at: [point[0] + (random() - 0.5) * 3 * scale, point[1] + (random() - 0.5) * 3 * scale, point[2] + (random() - 0.5) * 3 * scale],
            // Out, and to either side across `out` (its normal on the ground).
            v: [out[0] * push - out[2] * side, pick(spec.lift, random()), out[2] * push + out[0] * side],
            size: pick(spec.size, random()) * scale, life: spec.life, floor: 0,
            solid: true, spin: pick(spec.spin, random()), shape: [1, 0.8, 0.55], color: spec.color
        });
    }
    list.push(...embersOf(point, [out[0], 0, out[2]], spec.lean, Math.sqrt(scale), random, spec, share));
    for (let i = 0; i < shareOf(spec.dust, share); i++) {
        const d = anyWay(random);
        list.push({
            at: [point[0] + d[0] * 2, point[1] + d[1] * 2, point[2] + d[2] * 2],
            v: [out[0] * spec.puff + d[0] * spec.puff * 0.6, 1 + random() * 3, out[2] * spec.puff + d[2] * spec.puff * 0.6],
            size: pick(spec.dustSize, random()) * scale, life: pick(spec.dustLife, random()),
            grow: 2.2, gravity: 0.8, drag: 0.8, wind: 6, color: spec.dustColor
        });
    }
    return list;
}

/**
 * ONE BLAST OF AN AIR STRIKE ON THE GROUND (config `motes.strike`; Steve's
 * QA, 2026-11-25: "the air strike explosions [could be] a little bigger and
 * more noticeable"). Earth and wreckage thrown high, a ring of dust driven
 * out along the ground from under it as the shock goes out, and embers. At
 * `point` on the plain.
 */
export function blastOf(point, seed, spec, share = 1) {
    const random = seeded(seed);
    const list = [];
    for (let i = 0; i < shareOf(spec.clods, share); i++) {
        const angle = random() * Math.PI * 2;
        const away = pick(spec.out, random());
        list.push({
            at: [point[0] + Math.cos(angle) * 4, point[1] + 1, point[2] + Math.sin(angle) * 4],
            v: [Math.cos(angle) * away, throwFor(pick(spec.height, random())), Math.sin(angle) * away],
            size: pick(spec.size, random()), life: spec.life, floor: 0,
            solid: true, spin: pick(spec.spin, random()), color: spec.color
        });
    }
    const ring = spec.ring;
    const count = shareOf(ring.count, share);
    for (let i = 0; i < count; i++) {
        const angle = (i + random() * 0.7) / count * Math.PI * 2;
        const away = pick(ring.out, random());
        list.push({
            at: [point[0] + Math.cos(angle) * 6, pick(ring.lift, random()), point[2] + Math.sin(angle) * 6],
            v: [Math.cos(angle) * away, pick(ring.rise, random()), Math.sin(angle) * away],
            size: pick(ring.size, random()), life: pick(ring.life, random()),
            grow: 2.4, gravity: 0, drag: ring.drag, wind: ring.wind,
            color: spec.colors[Math.floor(random() * spec.colors.length)]
        });
    }
    list.push(...embersOf([point[0], point[1] + 6, point[2]], [0, 1, 0], 0.6, 1, random, spec, share));
    return list;
}
