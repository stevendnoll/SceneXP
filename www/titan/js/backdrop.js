// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * backdrop.js - the sky and the far horizon, as arithmetic: the sun, the
 * cloud deck, the smoke standing over the city, the hills beyond it and
 * across the bay, a broken bridge and a container port.
 *
 * ENTIRELY PURE. No THREE, no DOM, no clock. backdropview.js draws the
 * answers.
 *
 * WHY THIS EXISTS (Steve's look at the round after T6: "The distant sky
 * above/behind the city could use more detail", and "The scene/environment
 * could use more details when the user looks fully left or right"). The sky
 * was one gradient, and past the last tower on either hand the world was a
 * line where the water met it. A sky is where a battle this size would
 * show most: the smoke of a city, a sun going down in it, weather coming.
 *
 * EVERYTHING HERE IS FAR, AND STAYS OUT OF THE FIGHT'S WAY.
 *
 *   1. NOTHING HERE IS EVER IN FRONT OF A TITAN. The lowest cloud is more
 *      than twice as high as the tallest titan stands, the smoke rises
 *      from the city, which is behind every lane, and the hills, the bridge
 *      and the port are further off than anything a titan walks on.
 *      tests/titan-backdrop holds each.
 *   2. NOTHING HERE IS DARKER THAN THE CITY. A titan is dark stone, and it
 *      is read against whatever is behind it. The clouds and the hills are
 *      colors taken from the sky's own two (weather.js lookAt), a little
 *      darker, so they darken with the storm and flash with the lightning
 *      and never come near the stone's own tone. The smoke takes a share
 *      of the light behind it away, as all the smoke here does, and at its
 *      thickest leaves the sky about as dark as the city.
 *   3. IT MOVES, SLOWLY, AND DECIDES NOTHING. The clouds ride the wind, the
 *      smoke climbs and leans with it, and both keep the storm's clock, so
 *      a pause holds them.
 */

import { seeded } from './stone.min.js';
import { fireSpots } from './skyline.min.js';
import { boxPart as box, tubePart as tube } from './landmarks.min.js';

const lerp = (a, b, t) => a + (b - a) * t;
const pick = (pair, t) => lerp(pair[0], pair[1], t);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => { const x = clamp01(t); return x * x * (3 - 2 * x); };
const frac = (v) => v - Math.floor(v);

// ---- The sun ----------------------------------------------------------------

/**
 * Where the sun's disc hangs, and how wide it is: on the bearing and at the
 * height the scene's own light comes from (config `light.sun`), `range`
 * meters from the eye, `across` radians from edge to edge.
 */
export function sunPlace(config) {
    const sun = config.backdrop.sun;
    const from = config.light.sun;
    const flat = Math.cos(from.elevation) * sun.range;
    return {
        point: [Math.sin(from.bearing) * flat, config.seat.eyeHeight + Math.sin(from.elevation) * sun.range, -Math.cos(from.bearing) * flat],
        radius: sun.range * Math.tan(sun.across / 2)
    };
}

/** How much of the sun shows, 1 to 0, as the storm darkens: all of it in
 *  the opening's dusk, and none once the overcast has closed. */
export function sunShare(dark, sun) {
    return 1 - smooth((dark - sun.fade[0]) / (sun.fade[1] - sun.fade[0]));
}

// ---- The look ---------------------------------------------------------------

/**
 * A color of the sky's own: `mix` of the way from the horizon's color to
 * the zenith's (weather.js lookAt gives both, each [r, g, b] as seen), and
 * `shade` of that. This is what everything far is colored by.
 */
export function skyTone(look, mix, shade = 1) {
    return look.fog.map((low, i) => clamp01((low + (look.zenith[i] - low) * mix) * shade));
}

// ---- The cloud deck ---------------------------------------------------------

/**
 * The clouds at rest, the same every time: `{ x, y, z, field, deck, lumps }`
 * each. A cloud is a few lumps laid along the wind (which blows toward +X),
 * each `{ at, size, turn }` from the cloud's own middle. `deck` is `low` or
 * `high`, by which half of the height band it is in.
 *
 * A CLOUD LIES ACROSS THE VIEW, NOT DOWN IT. A long thing seen end on is a
 * lump (a line down the line of sight is a point), and the seat never
 * moves, so every cloud is turned to lie across the line from the gun to
 * wherever it is now (`cloudAt` gives the turn, and `lumpAt` lays each lump
 * by it): a streak from the seat, wherever in the sky it is.
 *
 * THE DECK IS FAR OFF, ALL OF IT. A cloud lives in one of the `fields`: the
 * band beyond the airfield, over the city, or one of the two out over the
 * bay on either hand. None of them comes near the gun, so none is ever
 * overhead, where a flat-bottomed cloud is a slab hanging in the air, and
 * the sky a titan's head stands against at the line is left clear.
 */
export function cloudSpots(clouds, count = clouds.count) {
    const random = seeded(clouds.seed);
    const out = [];
    // Each field has its share of the clouds, by how much sky it covers.
    const areas = clouds.fields.map((field) => (field.x[1] - field.x[0]) * (field.z[1] - field.z[0]));
    const whole = areas.reduce((sum, area) => sum + area, 0);
    const fieldOf = (i) => {
        let roll = (i + 0.5) / count * whole;
        for (let f = 0; f < areas.length; f++) {
            roll -= areas[f];
            if (roll < 0) return f;
        }
        return areas.length - 1;
    };
    for (let i = 0; i < count; i++) {
        const field = clouds.fields[fieldOf(i)];
        const y = pick(clouds.height, random());
        const long = pick(clouds.size.long, random());
        const deep = pick(clouds.size.deep, random());
        const thick = pick(clouds.size.thick, random());
        const n = Math.round(pick(clouds.lumps, random()));
        const lumps = [];
        for (let k = 0; k < n; k++) {
            // The first is the body. The rest ride along it, smaller. `at`
            // is along the cloud's length, up, and across it.
            const s = k === 0 ? 1 : 0.45 + 0.4 * random();
            lumps.push({
                at: k === 0 ? [0, 0, 0] : [(random() * 2 - 1) * long * 0.42, (random() * 2 - 1) * thick * 0.35, (random() * 2 - 1) * deep * 0.4],
                size: [long * s, thick * (0.7 + 0.5 * random()) * (k === 0 ? 1 : 0.8), deep * s],
                turn: (random() * 2 - 1) * 0.25
            });
        }
        out.push({
            x: pick(field.x, random()), y, z: pick(field.z, random()), field,
            deck: y < (clouds.height[0] + clouds.height[1]) / 2 ? 'low' : 'high',
            lumps
        });
    }
    return out;
}

/** How fast the deck rides the wind, meters a second, for a wind 0 to 1. */
export function cloudSpeed(wind, clouds) {
    return lerp(clouds.drift[0], clouds.drift[1], clamp01(wind));
}

/**
 * Where a cloud is once the wind has carried the deck `carried` meters:
 * `{ x, scale, turn }`. It goes round its own field, and near either side
 * of the field it is drawn smaller, down to nothing at the edge itself, so
 * it thins away at one side and gathers again at the other without ever
 * being seen to jump. `turn` lays its length across the line from the gun.
 */
export function cloudAt(cloud, carried, clouds) {
    const [lo, hi] = cloud.field.x;
    const x = lo + ((((cloud.x + carried - lo) % (hi - lo)) + (hi - lo)) % (hi - lo));
    const edge = Math.min(x - lo, hi - x);
    return { x, scale: smooth(edge / clouds.edge), turn: Math.atan2(-x, -cloud.z) };
}

/**
 * One lump of a cloud that is at `now` (`cloudAt`): `{ point, size, turn }`,
 * where its middle is, how big it is drawn, and its turn about the upright.
 * A lump's length lies along +x turned by `turn` toward -z.
 */
export function lumpAt(cloud, lump, now) {
    const cos = Math.cos(now.turn);
    const sin = Math.sin(now.turn);
    const [along, up, across] = lump.at;
    return {
        point: [
            now.x + (along * cos + across * sin) * now.scale,
            cloud.y + up * now.scale,
            cloud.z + (-along * sin + across * cos) * now.scale
        ],
        size: [lump.size[0] * now.scale, lump.size[1] * now.scale, lump.size[2] * now.scale],
        turn: now.turn + lump.turn
    };
}

// ---- The smoke over the city --------------------------------------------------

/**
 * Where each column of smoke stands: on every `step`th of the city's
 * burning towers (skyline.js fireSpots), the same every time. `{ at, tall,
 * phase, pace }` each: its foot, how high it climbs, and where it is in its
 * own slow roll.
 */
export function plumeSpots(config, count = config.backdrop.plumes.count) {
    const plumes = config.backdrop.plumes;
    const fires = fireSpots(config);
    const random = seeded(plumes.seed);
    const out = [];
    for (let i = 0; i < count && fires.length; i++) {
        const fire = fires[Math.floor((i + 0.5) * fires.length / count)];
        out.push({
            at: [fire.range * Math.sin(fire.bearing), fire.y, -fire.range * Math.cos(fire.bearing)],
            tall: pick(plumes.height, random()),
            phase: random(),
            pace: 0.8 + 0.4 * random()
        });
    }
    return out;
}

/**
 * One puff of a column at `time`: `{ point, size, strength }`. Each puff
 * climbs the whole column over and over, `1 / rate` seconds a climb,
 * swelling as it goes, leaning downwind (+X) more the higher it is and the
 * harder the wind blows (0 to 1). `strength` is how much of itself it
 * shows, 0 to 1: it comes in at the foot and has thinned to nothing at the
 * top, where the next is already coming up. Nothing is added up frame by
 * frame, so a pause holds the smoke where it is.
 */
export function plumeLump(plume, index, time, wind, plumes) {
    const u = frac(index / plumes.lumps + plume.phase + time * plumes.rate * plume.pace);
    const rise = plume.tall * u;
    const lean = plume.tall * plumes.lean * u * u * (0.35 + 0.65 * clamp01(wind));
    const girth = lerp(plumes.width[0], plumes.width[1], u ** 0.8);
    const sway = Math.sin(u * 9 + index * 2.4 + plume.phase * 6.28) * girth * 0.22;
    return {
        point: [plume.at[0] + lean + sway, plume.at[1] + rise, plume.at[2] + sway * 0.6],
        size: girth,
        strength: smooth(u / 0.08) * (1 - smooth((u - 0.55) / 0.45))
    };
}

// ---- The hills ----------------------------------------------------------------

/**
 * A ridge's line: `{ bearing, height }` every `hills.step` radians from one
 * side of the view to the other, the same every time. A few slow swells and
 * a little of its own roughness at every step, between the ridge's two
 * heights.
 */
export function ridgeLine(ridge, hills) {
    const random = seeded(ridge.seed);
    const waves = [0, 1, 2].map((k) => ({ rate: (1.7 + k * 2.3) * (0.8 + 0.4 * random()), phase: random() * 6.28, share: [0.55, 0.3, 0.15][k] }));
    const out = [];
    const steps = Math.round((hills.to - hills.from) / hills.step);
    for (let i = 0; i <= steps; i++) {
        const bearing = hills.from + (hills.to - hills.from) * i / steps;
        let h = 0;
        for (const wave of waves) h += wave.share * (0.5 + 0.5 * Math.sin(bearing * wave.rate + wave.phase));
        h = clamp01(h * (1 - ridge.rough) + random() * ridge.rough);
        out.push({ bearing, height: pick(ridge.height, h) });
    }
    return out;
}

/**
 * A ridge as triangles, for a mesh: `{ positions, shades }`, three numbers
 * a corner. A wall standing on the ridge's circle round the gun, from under
 * the horizon up to its line, cut into two rows so that it has planes, each
 * triangle a shade of its own (and all of them times the ridge's `tone`).
 */
export function ridgeSolid(ridge, hills) {
    const line = ridgeLine(ridge, hills);
    const random = seeded(ridge.seed + 17);
    const positions = [];
    const shades = [];
    const at = (bearing, y) => [ridge.range * Math.sin(bearing), y, -ridge.range * Math.cos(bearing)];
    const mids = line.map((p) => p.height * (0.42 + 0.2 * random()));
    const tri = (a, b, c) => {
        positions.push(...a, ...b, ...c);
        const shade = ridge.tone * (1 - hills.shade * random());
        shades.push(shade, shade, shade, shade, shade, shade, shade, shade, shade);
    };
    for (let i = 0; i < line.length - 1; i++) {
        const a = line[i];
        const b = line[i + 1];
        const rows = [[hills.foot, hills.foot], [mids[i], mids[i + 1]], [a.height, b.height]];
        for (let r = 0; r < 2; r++) {
            const p0 = at(a.bearing, rows[r][0]);
            const p1 = at(b.bearing, rows[r][1]);
            const p2 = at(b.bearing, rows[r + 1][1]);
            const p3 = at(a.bearing, rows[r + 1][0]);
            tri(p0, p1, p2);
            tri(p0, p2, p3);
        }
    }
    return { positions: new Float32Array(positions), shades: new Float32Array(shades) };
}

// ---- The bridge and the port -----------------------------------------------------

/**
 * The bridge over the mouth of the bay, broken: in its own frame, its
 * length along x and its middle at the origin, the water at y = 0. Two
 * towers, the deck between and beyond them with a gap where it has gone, a
 * length of deck hanging down into the gap from either side, and the stays
 * from each tower's top to whatever deck is still there.
 */
export function bridgeParts(bridge) {
    const b = bridge;
    const half = b.length / 2;
    const out = [];
    const stands = (x) => x >= -half && x <= half && (x <= b.gap[0] || x >= b.gap[1]);
    // The deck, either side of the gap.
    for (const [from, to] of [[-half, b.gap[0]], [b.gap[1], half]]) {
        out.push(box([to - from, b.thick, b.width], [(from + to) / 2, b.deck, 0], [0, 0, 0], 1));
        // A rail's worth of shadow under it, so it has an edge at a mile.
        out.push(box([to - from, b.thick * 0.5, b.width * 0.7], [(from + to) / 2, b.deck - b.thick * 0.75, 0], [0, 0, 0], 0.7));
    }
    // What hangs into the gap, hinged where the deck ends.
    for (const [edge, way] of [[b.gap[0], 1], [b.gap[1], -1]]) {
        const long = b.hang.length * (way > 0 ? 1 : 0.55);
        const tilt = b.hang.tilt * (way > 0 ? 1 : 1.5);
        out.push(box([long, b.thick, b.width], [edge + way * Math.cos(tilt) * long / 2, b.deck - Math.sin(tilt) * long / 2, 0], [0, 0, -way * tilt], 0.82));
    }
    for (const x of b.towers) {
        for (const side of [-1, 1]) {
            out.push(box([b.leg, b.tower + b.foot, b.leg], [x, (b.tower - b.foot) / 2, side * b.width / 2], [0, 0, 0], 0.92));
        }
        out.push(box([b.leg * 0.8, b.leg * 0.7, b.width], [x, b.tower - b.leg, 0], [0, 0, 0], 0.86));
        out.push(box([b.leg * 0.8, b.leg * 0.7, b.width], [x, b.deck - b.thick * 2, 0], [0, 0, 0], 0.86));
        // The stays, a fan from the top to the deck on both hands.
        for (let k = 1; k <= b.stays; k++) {
            for (const way of [-1, 1]) {
                const foot = x + way * k * b.stayGap;
                if (!stands(foot)) continue;
                const dx = foot - x;
                const dy = b.deck - (b.tower - b.leg * 0.5);
                const long = Math.hypot(dx, dy);
                for (const side of [-1, 1]) {
                    out.push(box([long, b.cable, b.cable], [x + dx / 2, b.tower - b.leg * 0.5 + dy / 2, side * b.width / 2], [0, 0, Math.atan2(dy, dx)], 0.78));
                }
            }
        }
    }
    return out;
}

/**
 * The container port across the water on the right: in its own frame, its
 * quay along z and the water toward -x. A quay, a row of gantry cranes on
 * it with their booms out over the water (the last of them down), and
 * stacks of containers behind.
 */
export function portParts(port) {
    const p = port;
    const out = [];
    const c = p.crane;
    out.push(box([p.quay[0], p.quay[1], p.quay[2]], [0, p.top - p.quay[1] / 2, 0], [0, 0, 0], 0.8));
    p.cranes.forEach((z, i) => {
        const down = i === p.cranes.length - 1;
        const x = -p.quay[0] / 2 + c.back + c.gauge / 2;
        for (const sx of [-1, 1]) {
            for (const sz of [-1, 1]) out.push(box([c.leg, c.tall, c.leg], [x + sx * c.gauge / 2, p.top + c.tall / 2, z + sz * c.base / 2], [0, 0, 0], 1));
            out.push(box([c.leg, c.leg, c.base], [x + sx * c.gauge / 2, p.top + c.tall * 0.45, z], [0, 0, 0], 0.9));
        }
        out.push(box([c.gauge + c.leg, c.leg * 1.4, c.base + c.leg], [x, p.top + c.tall, z], [0, 0, 0], 0.94));
        out.push(box([c.house[0], c.house[1], c.house[2]], [x + c.gauge * 0.2, p.top + c.tall + c.house[1] / 2 + c.leg * 0.7, z], [0, 0, 0], 0.84));
        // The frame over it, and the boom out over the water: level on a
        // working crane, and fallen forward on the one that is down.
        const apex = p.top + c.tall + c.frame;
        out.push(box([c.leg, c.frame, c.leg], [x - c.gauge * 0.3, p.top + c.tall + c.frame / 2, z], [0, 0, 0], 0.9));
        const tilt = down ? c.fallen : 0;
        const hinge = [x - c.gauge / 2, p.top + c.tall + c.leg];
        const mid = [hinge[0] - Math.cos(tilt) * c.boom / 2, hinge[1] - Math.sin(tilt) * c.boom / 2];
        out.push(box([c.boom, c.leg * 1.1, c.leg * 1.6], [mid[0], mid[1], z], [0, 0, tilt], 0.96));
        if (!down) {
            // Its stays, from the top of the frame out to the boom.
            for (const share of [0.45, 0.92]) {
                const foot = [hinge[0] - c.boom * share, hinge[1]];
                const dx = foot[0] - (x - c.gauge * 0.3);
                const dy = foot[1] - apex;
                out.push(box([Math.hypot(dx, dy), c.cable, c.cable], [x - c.gauge * 0.3 + dx / 2, apex + dy / 2, z], [0, 0, Math.atan2(dy, dx)], 0.74));
            }
        }
    });
    // The stacks, in rows behind the cranes.
    const random = seeded(p.seed);
    const s = p.stack;
    for (let row = 0; row < s.rows; row++) {
        for (let z = -p.quay[2] / 2 + s.size[2]; z < p.quay[2] / 2 - s.size[2]; z += s.size[2] + s.gap) {
            const high = 1 + Math.floor(random() * s.high);
            if (random() < s.empty) continue;
            const color = s.colors[Math.floor(random() * s.colors.length)];
            out.push(box([s.size[0], s.size[1] * high, s.size[2]], [s.from + row * (s.size[0] + s.gap), p.top + s.size[1] * high / 2, z], [0, 0, 0], 0.9, color));
        }
    }
    // A light on a pole at each end of the quay.
    for (const z of [-p.quay[2] / 2 + 6, p.quay[2] / 2 - 6]) {
        out.push(tube([1.6, p.mast, 1.6], [p.quay[0] / 2 - 8, p.top + p.mast / 2, z], [0, 0, 0], 0.7, { taper: 0.5, sides: 6 }));
    }
    return out;
}
