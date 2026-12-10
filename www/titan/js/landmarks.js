// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * landmarks.js - what stands on the airfield, as arithmetic: what each thing
 * is made of, standing and flattened, what is painted on the ground, and
 * what a titan's foot knocks down.
 *
 * ENTIRELY PURE. No THREE, no DOM, no clock. landmarkview.js makes meshes of
 * the answers, and world.js stands them on the field.
 *
 * A THING IS A LIST OF PARTS, each `{ shape, size, at, turn, tone }` in the
 * thing's own frame: its middle on the ground at the origin, y up. A `box`
 * is `size` across, up and deep. A `tube` stands on end, `size[1]` tall and
 * `size[0]` by `size[2]` through, its top `taper` times as wide as its foot
 * (0 is a cone), and `turn` lays it over. A `fin` is a swept, tapered slab:
 * `size[0]` long at its root, `size[1]` from root to tip and `size[2]`
 * thick, its tip `taper` times as long as its root and carried `sweep` of
 * the root's length toward -x (landmarkview.js finGeometry). `tone` is a
 * share of the thing's own color, and a part may name a `color` of its own.
 *
 * A TITAN KNOCKS DOWN WHAT IT WALKS THROUGH (PLANNING 5.6). Every airliner,
 * mast and truck has a second list of parts for what is left of it, and
 * `stepOn` says which a footfall flattens. That is decided by where the
 * foot came down and by nothing else, so the same run flattens the same
 * things at the same moments, and nothing here can change a rule: it reads
 * the footfalls the rules made and gives nothing back to them.
 */

const HALF = Math.PI / 2;

/** A small seeded source (mulberry32). */
function seeded(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const box = (size, at, turn = [0, 0, 0], tone = 1, color = null) => ({ shape: 'box', size, at, turn, tone, color });
const tube = (size, at, turn = [0, 0, 0], tone = 1, { taper = 1, sides = 10, color = null } = {}) => ({
    shape: 'tube', size, at, turn, tone, taper, sides, color
});

const fin = (size, at, turn = [0, 0, 0], tone = 1, { taper = 0.4, sweep = 0.5, color = null } = {}) => ({
    shape: 'fin', size, at, turn, tone, taper, sweep, color
});

// The three makers of a part, for the other files that describe things in
// parts (backdrop.js, line.js).
export { box as boxPart, tube as tubePart, fin as finPart };

// ---- What each thing is made of ----------------------------------------------

/**
 * An airliner, its nose toward +x and its wheels on the ground. Standing, it
 * is as long as `a.length` and as wide as `a.wing`. Flattened, its back is
 * broken: two halves of a body on the ground, one wing flat and one snapped
 * up, the fin fallen.
 */
export function airlinerParts(a, down = false) {
    const r = a.body / 2;
    const body = a.length * 0.72;
    const nose = a.length * 0.13;
    const tail = a.length * 0.15;
    const dark = 0.34;
    if (!down) {
        const y = a.belly + r;
        const front = body / 2 - a.length * 0.02;
        const rear = -body / 2 - a.length * 0.02;
        // A wing from a meter inside the body's side out to its tip, its
        // root `a.chord` and a half long, and half a tailplane.
        const reach = a.wing / 2 - r + 1;
        const root = a.chord * 1.5;
        const wingAt = a.length * 0.02;
        const plane = a.wing * 0.17;
        return [
            tube([a.body, body, a.body], [(front + rear) / 2, y, 0], [0, 0, -HALF]),
            tube([a.body, nose, a.body], [front + nose / 2, y - r * 0.12, 0], [0, 0, -HALF], 1, { taper: 0.22 }),
            tube([a.body, tail, a.body], [rear - tail / 2, y + r * 0.25, 0], [0, 0, HALF], 0.96, { taper: 0.2 }),
            // The row of windows, a dark band standing a hair proud.
            box([body * 0.86, a.body * 0.09, a.body * 1.02], [(front + rear) / 2 + 1, y + r * 0.22, 0], [0, 0, 0], dark),
            // The wings: each a slab that narrows to its tip and is swept
            // back, laid on its side from the body out, and an engine
            // under each.
            fin([root, reach, 0.7], [wingAt, a.belly + r * 0.55, r - 1 + reach / 2], [HALF, 0, 0], 0.93, a.sweep.wing),
            fin([root, reach, 0.7], [wingAt, a.belly + r * 0.55, -(r - 1 + reach / 2)], [-HALF, 0, 0], 0.93, a.sweep.wing),
            tube([2.7, 6.2, 2.7], [1.5, a.belly + 0.2, a.wing * 0.19], [0, 0, -HALF], 0.72, { sides: 8 }),
            tube([2.7, 6.2, 2.7], [1.5, a.belly + 0.2, -a.wing * 0.19], [0, 0, -HALF], 0.72, { sides: 8 }),
            // THE FIN IS A FIN: long where it meets the body, short at its
            // top, its leading edge raked well back. And the tailplane is
            // two small wings of the same cut.
            fin([a.finLength, a.fin, 0.7], [rear - tail * 0.2, a.belly + a.body + a.fin / 2 - 1.6, 0], [0, 0, 0], 0.98, a.sweep.fin),
            fin([a.finLength * 0.62, plane, 0.5], [rear - tail * 0.42, y + r * 0.5, r * 0.5 + plane / 2], [HALF, 0, 0], 0.93, a.sweep.tail),
            fin([a.finLength * 0.62, plane, 0.5], [rear - tail * 0.42, y + r * 0.5, -(r * 0.5 + plane / 2)], [-HALF, 0, 0], 0.93, a.sweep.tail),
            // Its wheels.
            box([0.9, a.belly + 0.6, 0.9], [front - 3, (a.belly + 0.6) / 2, 0], [0, 0, 0], dark),
            box([1.4, a.belly + 0.6, 1.2], [-a.length * 0.07, (a.belly + 0.6) / 2, r + 1.2], [0, 0, 0], dark),
            box([1.4, a.belly + 0.6, 1.2], [-a.length * 0.07, (a.belly + 0.6) / 2, -(r + 1.2)], [0, 0, 0], dark)
        ];
    }
    const half = body / 2;
    const span = (a.wing - a.body) / 2;
    return [
        // The front half, nose down, and the rear half slewed round.
        tube([a.body, half, a.body * 0.86], [half * 0.56, r * 0.86, 1.5], [0, 0.1, -HALF - 0.09], 0.92),
        tube([a.body, nose, a.body * 0.86], [half * 1.06 + nose / 2, r * 0.6, -0.6], [0, 0.1, -HALF - 0.12], 0.92, { taper: 0.22 }),
        tube([a.body, half, a.body * 0.8], [-half * 0.62, r * 0.8, -2.5], [0.5, -0.24, -HALF + 0.05], 0.84),
        tube([a.body, tail, a.body * 0.8], [-half * 1.16 - tail / 2, r * 0.9, -9.5], [0.5, -0.24, HALF + 0.05], 0.8, { taper: 0.2 }),
        // The break itself, dark.
        box([2.4, a.body * 0.7, a.body * 0.8], [-0.6, r * 0.6, -0.4], [0, 0.3, 0.2], dark),
        // One wing flat, one snapped upward.
        box([a.chord, 0.7, span], [-a.length * 0.05, 0.5, r + span / 2], [0.03, -0.5, 0], 0.86),
        box([a.chord, 0.7, span * 0.8], [-a.length * 0.1, r + 2.5, -(r + span * 0.36)], [0.55, 0.52, 0], 0.86),
        tube([2.7, 6.2, 2.7], [7, 1.35, a.wing * 0.26], [0, 0.7, -HALF], 0.66, { sides: 8 }),
        tube([2.7, 6.2, 2.7], [-9, 1.35, -a.wing * 0.4], [0, -0.5, -HALF], 0.66, { sides: 8 }),
        // The fin on its side.
        fin([a.finLength, a.fin, 0.7], [-half * 1.3, 0.5, 7], [HALF, 0.5, 0], 0.9, a.sweep.fin)
    ];
}

/**
 * A light mast. Standing, it is `m.height` tall with a cross head. Fallen,
 * it lies along +x from a stump: the view turns it the way it was pushed.
 */
export function mastParts(m, down = false) {
    if (!down) {
        return [
            tube([m.shaft, m.height, m.shaft], [0, m.height / 2, 0], [0, 0, 0], 1, { taper: 0.5, sides: 6 }),
            box([m.head, m.shaft * 0.6, m.shaft * 0.6], [0, m.height - m.shaft * 0.3, 0], [0, 0, 0], 0.95),
            box([m.head * 0.7, m.shaft * 0.45, m.shaft * 0.45], [0, m.height - m.shaft * 2, 0], [0, 0, 0], 0.9),
            // Its footing.
            box([m.shaft * 2.2, 1.2, m.shaft * 2.2], [0, 0.6, 0], [0, 0, 0], 0.7)
        ];
    }
    const stump = m.height * 0.09;
    const lying = m.height - stump;
    return [
        box([m.shaft * 2.2, 1.2, m.shaft * 2.2], [0, 0.6, 0], [0, 0, 0], 0.7),
        tube([m.shaft, stump, m.shaft], [0, stump / 2, 0], [0, 0, 0.12], 0.9, { taper: 0.9, sides: 6 }),
        // The shaft on the ground, its thin end away from the stump.
        tube([m.shaft, lying, m.shaft], [stump * 0.6 + lying / 2, m.shaft * 0.42, 0], [0, 0, -HALF + 0.015], 0.9, { taper: 0.5, sides: 6 }),
        box([m.shaft * 0.6, m.shaft * 0.6, m.head], [stump * 0.6 + lying - 1, m.shaft * 0.3, 0.8], [0, 0.2, 0], 0.85)
    ];
}

/** A fuel truck, its cab toward +x. Flattened, it is flattened. */
export function truckParts(t, down = false) {
    const dark = t.dark;
    if (!down) {
        const tank = t.length * 0.64;
        return [
            box([t.length, 0.5, t.width * 0.82], [0, 0.95, 0], [0, 0, 0], 0.6),
            box([t.length * 0.22, t.height * 0.72, t.width * 0.94], [t.length * 0.37, 1.2 + t.height * 0.36, 0], [0, 0, 0], 0.92),
            tube([t.height * 0.78, tank, t.width * 0.9], [-t.length * 0.14, 1.2 + t.height * 0.39, 0], [0, 0, -HALF], 1, { sides: 8 }),
            box([1.25, 1.25, t.width + 0.1], [t.length * 0.36, 0.625, 0], [0, 0, 0], 1, dark),
            box([1.25, 1.25, t.width + 0.1], [-t.length * 0.16, 0.625, 0], [0, 0, 0], 1, dark),
            box([1.25, 1.25, t.width + 0.1], [-t.length * 0.36, 0.625, 0], [0, 0, 0], 1, dark)
        ];
    }
    return [
        box([t.length * 1.06, 0.8, t.width * 1.34], [0, 0.4, 0], [0, 0.06, 0], 0.62),
        box([t.length * 0.24, 1.1, t.width * 1.1], [t.length * 0.37, 0.85, 0.2], [0, 0.1, 0.05], 0.7),
        box([t.length * 0.5, 0.7, t.width * 0.9], [-t.length * 0.16, 0.95, -0.2], [0.08, -0.05, 0], 0.8),
        box([1.25, 0.7, 1.1], [t.length * 0.2, 0.35, t.width * 0.95], [0, 0.6, 0], 1, dark),
        box([1.25, 0.7, 1.1], [-t.length * 0.3, 0.35, -t.width * 0.9], [0, -0.4, 0], 1, dark)
    ];
}

/**
 * The control tower below its cab: a shaft that narrows as it climbs, the
 * flare the cab sits on, the roof and the mast on it. The cab is its own
 * part, in dark glass (`cabParts`).
 */
export function towerParts(t) {
    const shaft = t.height - t.cabHeight;
    const flare = t.cabHeight * 0.7;
    return [
        tube([t.shaft * 1.25, shaft - flare, t.shaft * 1.25], [0, (shaft - flare) / 2, 0], [0, 0, 0], 1, { taper: 0.72, sides: 8 }),
        tube([t.shaft * 0.9, flare, t.shaft * 0.9], [0, shaft - flare / 2, 0], [0, 0, 0], 0.9, { taper: t.cab / (t.shaft * 0.9) * 0.94, sides: 8 }),
        tube([t.cab * 1.1, 1.3, t.cab * 1.1], [0, t.height + 0.65, 0], [0, 0, 0], 0.82, { sides: 8 }),
        box([0.5, 9, 0.5], [t.cab * 0.3, t.height + 5.8, t.cab * 0.2], [0, 0, 0], 0.6),
        // The low building at its foot.
        box([t.shaft * 2.6, 6, t.shaft * 2.1], [0, 3, 0], [0, 0, 0], 0.86)
    ];
}

/** The control tower's cab: glass all round, wider at the top. */
export function cabParts(t) {
    const shaft = t.height - t.cabHeight;
    return [tube([t.cab * 0.9, t.cabHeight, t.cab * 0.9], [0, shaft + t.cabHeight / 2, 0], [0, 0, 0], 1, { taper: 1.11, sides: 8 })];
}

/**
 * A hangar ONE UNIT wide, tall and deep, for the view to stretch to each
 * hangar's own size: walls, a barrel roof over them, and its great door on
 * the side that faces the runway (-x).
 */
export function hangarParts(hangar) {
    const wall = hangar.wall;
    return [
        box([1, wall, 1], [0, wall / 2, 0]),
        // The roof: a tube on its side, half of it inside the walls.
        tube([1, 1, (1 - wall) * 2], [0, wall, 0], [HALF, 0, 0], 0.88, { sides: 14 }),
        box([0.012, wall * 0.84, 0.68], [-0.5 - 0.004, wall * 0.42, 0], [0, 0, 0], 1, hangar.door)
    ];
}

/**
 * A fuel tank: a drum, a low cone on it, and a painted band. Gone up or
 * trodden on, it is burst: the lowest third of its wall still standing,
 * scorched and torn open, its roof down beside it, and two plates of its
 * wall thrown flat.
 */
export function tankParts(tank, down = false) {
    if (down) {
        const low = tank.height * 0.32;
        return [
            tube([tank.across, low, tank.across], [0, low / 2, 0], [0, 0, 0], 0.55, { sides: 12 }),
            tube([tank.across * 1.012, low * 0.3, tank.across * 1.012], [0, low * 0.8, 0], [0, 0, 0], 0.45, { sides: 12, color: tank.band }),
            tube([tank.across * 0.92, tank.cap, tank.across * 0.92], [tank.across * 0.8, 1.1, tank.across * 0.25], [0.3, 0, 0.22], 0.5, { taper: 0.12, sides: 12 }),
            box([tank.across * 0.45, 0.3, tank.height * 0.35], [-tank.across * 0.85, 0.2, 2], [0, 0.6, 0], 0.5),
            box([tank.across * 0.4, 0.3, tank.height * 0.3], [tank.across * 0.1, 0.2, -tank.across * 0.85], [0, -0.4, 0], 0.5)
        ];
    }
    return [
        tube([tank.across, tank.height, tank.across], [0, tank.height / 2, 0], [0, 0, 0], 1, { sides: 12 }),
        tube([tank.across, tank.cap, tank.across], [0, tank.height + tank.cap / 2, 0], [0, 0, 0], 0.9, { taper: 0.12, sides: 12 }),
        tube([tank.across * 1.012, tank.height * 0.16, tank.across * 1.012], [0, tank.height * 0.72, 0], [0, 0, 0], 1, { sides: 12, color: tank.band })
    ];
}

/**
 * A freighter, its bow toward -z and its waterline at y = 0: a hull that
 * comes to a point, a deck, hatches of cargo along it, and the house and
 * funnel aft.
 */
export function shipParts(ship) {
    const L = ship.length;
    const above = ship.hull - ship.draft;
    const mid = above - ship.hull / 2;
    const parts = [
        box([ship.beam, ship.hull, L * 0.8], [0, mid, L * 0.06]),
        // The bow: a block turned corner-on.
        box([ship.beam * 0.72, ship.hull, ship.beam * 0.72], [0, mid, -L * 0.34], [0, Math.PI / 4, 0], 0.94),
        box([ship.beam * 0.5, ship.hull * 1.06, ship.beam * 0.5], [0, mid + 0.4, -L * 0.42], [0, Math.PI / 4, 0], 0.9),
        box([ship.beam * 0.96, 0.6, L * 0.8], [0, above + 0.3, L * 0.06], [0, 0, 0], 1, ship.deck),
        // The house, the bridge across it, and the funnel.
        box([ship.beam * 0.8, 9, L * 0.12], [0, above + 4.5, L * 0.36], [0, 0, 0], 1, ship.house),
        box([ship.beam * 1.04, 3, L * 0.07], [0, above + 10.5, L * 0.345], [0, 0, 0], 0.94, ship.house),
        tube([4.2, 7, 4.2], [0, above + 15, L * 0.385], [0.08, 0, 0], 0.5, { sides: 8 }),
        // A mast forward.
        box([0.7, 13, 0.7], [0, above + 6.5, -L * 0.3], [0, 0, 0], 0.5)
    ];
    ship.cargo.forEach((color, i) => {
        parts.push(box([ship.beam * 0.78, 3.4 + (i % 2) * 2.6, L * 0.115], [0, above + 2 + (i % 2) * 1.3, -L * 0.2 + i * L * 0.135], [0, 0, 0], 1, color));
    });
    return parts;
}

// ---- What is painted and poured on the ground ---------------------------------

// The seven strokes of a digit: top, upper right, lower right, bottom, lower
// left, upper left, middle.
const STROKES = {
    0: [1, 1, 1, 1, 1, 1, 0], 1: [0, 1, 1, 0, 0, 0, 0], 2: [1, 1, 0, 1, 1, 0, 1], 3: [1, 1, 1, 1, 0, 0, 1],
    4: [0, 1, 1, 0, 0, 1, 1], 5: [1, 0, 1, 1, 0, 1, 1], 6: [1, 0, 1, 1, 1, 1, 1], 7: [1, 1, 1, 0, 0, 0, 0],
    8: [1, 1, 1, 1, 1, 1, 1], 9: [1, 1, 1, 1, 0, 1, 1]
};

/**
 * One digit as strokes of paint, `{ x, z, width, length }` each, its middle
 * at (`x`, `z`). Its top is AWAY from the seat (toward -z), so it reads the
 * right way up from there, and its right is +x.
 */
export function digitMarks(digit, x, z, number) {
    const lit = STROKES[digit] || STROKES[8];
    const { tall, wide, stroke } = number;
    const side = (tall - stroke) / 2;
    const across = (at) => ({ x, z: z + at, width: wide, length: stroke });
    const upright = (sx, at) => ({ x: x + sx * (wide - stroke) / 2, z: z + at, width: stroke, length: side + stroke });
    const all = [
        across(-(tall - stroke) / 2), upright(1, -side / 2), upright(1, side / 2), across((tall - stroke) / 2),
        upright(-1, side / 2), upright(-1, -side / 2), across(0)
    ];
    return all.filter((_, i) => lit[i]);
}

/** The runway's number, and the bars of its threshold, as paint. */
export function thresholdMarks(world) {
    const out = [];
    const t = world.threshold;
    for (const side of [-1, 1]) {
        for (let i = 0; i < t.each; i++) {
            out.push({ x: side * (t.aside + t.width / 2 + i * (t.width + t.gap)), z: -(t.from + t.length / 2), width: t.width, length: t.length });
        }
    }
    const n = world.number;
    const digits = String(n.text).split('');
    digits.forEach((digit, i) => {
        const x = (i - (digits.length - 1) / 2) * n.apart;
        out.push(...digitMarks(digit, x, -(n.near + n.tall / 2), n));
    });
    return out;
}

/** The taxiways and the apron: `{ x, z, width, length, color }` each. */
export function pavedSpots(world) {
    const a = world.apron;
    return [
        { x: a.x, z: a.z, width: a.width, length: a.length, color: a.color },
        ...world.taxiway.strips.map((strip) => ({ ...strip, color: world.taxiway.color }))
    ];
}

/**
 * The craters: `{ x, z, width, length, turn }` each, the same every time.
 * `landHalf(depth, side)` says how far the land reaches, so none lies in the
 * bay.
 */
export function craterSpots(world, landHalf) {
    const c = world.craters;
    const random = seeded(c.seed);
    const out = [];
    for (let i = 0; i < c.count; i++) {
        const depth = c.from + (c.to - c.from) * random();
        const side = random() < 0.5 ? -1 : 1;
        const reach = Math.max(0, landHalf(depth, side) - c.inside);
        const radius = c.radius[0] + (c.radius[1] - c.radius[0]) * random() * random();
        out.push({
            x: side * reach * Math.sqrt(random()), z: -depth,
            width: radius * 2, length: radius * 2 * (0.6 + 0.4 * random()), turn: random() * Math.PI
        });
    }
    return out;
}

/** The sandbags that cap the parapet: `{ x, y, z, turn }` each, along its
 *  front wall and back along each side. */
export function capSpots(world) {
    const p = world.parapet;
    const bag = world.cap.bag;
    const y = world.ridge.top + p.height + world.cap.rise - bag[1] / 2;
    const out = [];
    const across = Math.round((p.half * 2 + p.thick) / bag[0]);
    for (let i = 0; i < across; i++) {
        out.push({ x: (i - (across - 1) / 2) * bag[0], y, z: p.front, turn: (i % 2 ? 0.07 : -0.05) });
    }
    const along = Math.floor((-p.front - bag[2]) / bag[0]);
    for (const side of [-1, 1]) {
        for (let i = 0; i < along; i++) {
            out.push({ x: side * p.half, y, z: p.front + bag[2] / 2 + bag[0] * (i + 0.5), turn: Math.PI / 2 + (i % 2 ? 0.06 : -0.06) });
        }
    }
    return out;
}

// ---- Where the things a foot can knock down stand ---------------------------
//
// (In world.js until 2026-11-25, when the rules began to read them for the
// hazards. world.js still hands them on, from here.)

/** Evenly spaced numbers from `from` to `to` inclusive, `every` apart. */
function spaced(from, to, every) {
    const out = [];
    for (let v = from; v <= to + 1e-6; v += every) out.push(v);
    return out;
}

/** The runway's edge lights, both edges. */
export function lightSpots(runway) {
    const out = [];
    for (const range of spaced(runway.lights.every, -runway.to, runway.lights.every)) {
        for (const side of [-1, 1]) out.push({ x: side * runway.half, z: -range });
    }
    return out;
}

/** Where each airliner of the barricade stands: its middle, which way its
 *  nose points along the line (`nose`, -1 or 1), and the turn that is. */
export function barricadeSpots(barricade) {
    return spaced(barricade.from, barricade.to, barricade.every).map((x, i) => ({
        x, z: -barricade.range, nose: i % 2 === 0 ? 1 : -1, turn: i % 2 === 0 ? 0 : Math.PI
    }));
}

/** Where the light masts stand. */
export function mastSpots(masts) {
    return spaced(masts.from, masts.to, masts.every).map((x) => ({ x, z: -masts.range }));
}

/** Everything a foot can flatten, and where (createLandmarks). */
export function flattenSpots(config) {
    const world = config.world;
    return {
        airliners: barricadeSpots(world.barricade),
        masts: mastSpots(world.masts),
        trucks: world.trucks,
        tanks: world.tanks,
        lights: lightSpots(world.runway)
    };
}

// ---- What a foot knocks down --------------------------------------------------

/**
 * Everything a foot can flatten, standing: the airliners, the masts, the
 * trucks and the runway's lights, each with where it is. `spots` is the
 * world's own answers (`{ airliners, masts, trucks, lights }`).
 */
export function createLandmarks(spots) {
    const standing = (list) => list.map((spot) => ({ x: spot.x, z: spot.z, down: false, toward: 0 }));
    return {
        airliners: standing(spots.airliners),
        masts: standing(spots.masts),
        // A truck parked up on the berm is out of any foot's reach by where
        // it is, and needs no rule of its own.
        trucks: standing(spots.trucks),
        tanks: standing(spots.tanks || []),
        lights: standing(spots.lights),
        flattened: 0
    };
}

/** Which way something falls when a foot at `step` knocks it: straight away
 *  from the foot, as an angle from +x toward -z (a turn about y). */
export function fallToward(thing, step) {
    const dx = thing.x - step.x;
    const dz = thing.z - step.z;
    // Stepped on squarely, it goes the way the titan is walking: at the gun.
    if (Math.hypot(dx, dz) < 1e-6) return -Math.PI / 2;
    return Math.atan2(-dz, dx);
}

/**
 * How far a foot `foot` meters long reaches each kind of thing, from where
 * it came down. A FOOT IS NOT A POINT: the rules say where its ankle
 * landed, and the foot runs on ahead of that by its own length and is most
 * of that wide, so a bigger titan flattens more. Each reach is the config's
 * own, and the foot's length (or a share of it) more.
 */
export function reachOf(foot, reach) {
    return {
        airliner: { along: reach.airliner.along + foot * 0.7, across: reach.airliner.across + foot },
        mast: reach.mast + foot,
        truck: reach.truck + foot,
        tank: reach.tank + foot,
        light: reach.light + foot
    };
}

/**
 * A foot has come down at `step` (`{ x, z, foot }`, `foot` its length).
 * Flattens what it reaches, once each, and returns what it flattened:
 * `{ kind, index, x, z, toward }` for each airliner, mast and truck, and
 * `{ kind: 'light', index }` for each runway light put out.
 */
export function stepOn(marks, step, base) {
    const reach = reachOf(step.foot || 0, base);
    const out = [];
    const fell = (kind, list, index) => {
        const thing = list[index];
        thing.down = true;
        thing.toward = fallToward(thing, step);
        if (kind !== 'light') marks.flattened += 1;
        out.push({ kind, index, x: thing.x, z: thing.z, toward: thing.toward });
    };
    marks.airliners.forEach((plane, i) => {
        if (plane.down) return;
        if (Math.abs(step.x - plane.x) <= reach.airliner.along && Math.abs(step.z - plane.z) <= reach.airliner.across) fell('airliner', marks.airliners, i);
    });
    for (const [kind, list, far] of [
        ['mast', marks.masts, reach.mast], ['truck', marks.trucks, reach.truck], ['tank', marks.tanks, reach.tank], ['light', marks.lights, reach.light]
    ]) {
        list.forEach((thing, i) => {
            if (thing.down) return;
            if (Math.hypot(step.x - thing.x, step.z - thing.z) <= far) fell(kind, list, i);
        });
    }
    return out;
}
