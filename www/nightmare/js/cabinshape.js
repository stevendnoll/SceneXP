// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * cabinshape.js - what the cabin looks like (2026-12-26). PURE: no three.js,
 * and made of the same flat cut shapes as the camp was (camp.js), by the same
 * hand: every shape is three plain lists.
 *
 * Steve: "The interior of the cabin should be lit by a fireplace and should be
 * minimally decorated, but decorated enough to look like a real log cabin."
 *
 *   the house   round logs one on another, notched past each other at the
 *               corners, a plank roof on a ridge pole, and a plank floor
 *   the hearth  a stone chimney with a timber over it, and the fire in it
 *   the room    a bed under a quilt, a table with a mug on it, split wood, a rug
 *               a pack, antlers, AND A COAT ON A PEG BY THE DOOR, which is the
 *               height of somebody
 *   the door    planks, on hinges, standing open (`doorShape`: it is its own
 *               mesh, because it shuts)
 *   the panes   lit from in here, for whoever is out there
 *
 * WHERE THE WALLS ARE IS cabin.js's, and so is what cannot be walked through.
 * The outside is as plain as it can be: nobody sees it from farther off than
 * the fog closes, and most of the time they are running at it.
 */
import { seeded } from './woods.min.js';
import { rgbOf, shape, stack, tube, stand, face, level, worn, soft, arraysOf, logShape, mugShape, packShape } from './camp.min.js';

/** Its colors, and how it is built.
 *   log       a wall log's radius, and how far apart they lie
 *   past      how far they go on past the corners
 *   eaves     how far the roof comes out, at the sides and at the front */
export const LOOK = Object.freeze({
    seed: 4127, log: { radius: 0.128, apart: 0.235, sides: 7 }, past: 0.17, eaves: { side: 0.34, front: 0.5, back: 0.3 },
    colors: Object.freeze({
        log: 0x6b4a30, cut: 0xb08a5a, plank: 0x755539, floor: 0x5d4229, roof: 0x3a332c, under: 0x54402c, frame: 0x4a3524,
        stone: 0x66625b, soot: 0x15120f, slab: 0x57534d, iron: 0x23221f,
        quilt: Object.freeze([0x7a2b25, 0x9a7a4a, 0x3c4d56, 0x8b8069]), sheet: 0xa79f8c, tick: 0x857a63, rug: Object.freeze([0x6a2a22, 0x8d6c3f, 0x2f3b40]),
        coat: 0x2c2f2b, hat: 0x3b2f22, bone: 0xb9ab8c, candle: 0xc9bd9c, tin: 0x5b6264, glass: 0x10151b, pane: 0xffa54e
    })
});

const times = (a, k) => a.map((v) => v * k);

/** A block with square corners, `[x0, x1]` by `[y0, y1]` by `[z0, z1]`. */
export function block(out, [x0, x1], [y0, y1], [z0, z1], color) {
    const ring = (y) => [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]];
    stack(out, [ring(y0), ring(y1)], color);
}

/** One four-sided piece, facing away from `inside`. */
function board(out, a, b, c, d, inside, color) {
    face(out, a, b, c, inside, color);
    face(out, a, c, d, inside, color);
}

/** What is left of a run from `a` to `b` with some gaps cut out of it. */
export function leftOf([a, b], gaps) {
    let runs = [[a, b]];
    for (const [low, high] of gaps) runs = runs.flatMap(([p, q]) => (high <= p || low >= q ? [[p, q]] : [[p, Math.min(q, low)], [Math.max(p, high), q]]));
    return runs.filter(([p, q]) => q - p > 0.05);
}

/** A wall of logs: `along` is 'x' or 'z', from `from` to `to`, its middle at
 *  `at` the other way. `holes` are `[from, to, low, high]` each, and `odd` lifts
 *  it half a log, since the walls that meet it lie between. */
function wallOf(out, { along, from, to, at, high, holes = [], odd = false }, random) {
    const { log: L, past, colors } = LOOK;
    const ends = { end: rgbOf(colors.cut), heart: times(rgbOf(colors.cut), 0.6) };
    const point = (k, y) => (along === 'x' ? [k, y, at] : [at, y, k]);
    for (let y = L.radius * (odd ? 1.9 : 0.95); y < high + L.radius * 0.6; y += L.apart) {
        const gaps = holes.filter(([, , low, top]) => y + L.radius * 0.45 > low && y - L.radius * 0.45 < top);
        for (const [a, b] of leftOf([from - past, to + past], gaps)) {
            const r = L.radius * (0.94 + random() * 0.1);
            tube(out, [point(a, y), point((a + b) / 2, y + (random() - 0.5) * 0.012), point(b, y)], [r, r * 1.02, r * 0.97], L.sides, worn(times(rgbOf(colors.log), 0.86 + random() * 0.3), 0.16, random), ends);
        }
    }
}

/** How wide the timber round a hole is. THE LOGS STOP IN THE MIDDLE OF IT, and
 *  not at its edge: there their sawn ends were flush with the inside of the
 *  frame, and showed through it (Steve, 2026-12-26). */
const T = 0.075;
const sawn = ([from, to, low, high]) => [from - T / 2, to + T / 2, low, high];

/** Timber round a hole in a wall that runs along x (`turn` for along z). */
function frameOf(out, { from, to, low, high, at, thick, along = 'x' }, color) {
    const put = (a, b, y0, y1) => (along === 'x' ? block(out, [a, b], [y0, y1], [at - thick, at + thick], color) : block(out, [at - thick, at + thick], [y0, y1], [a, b], color));
    put(from - T, from, low, high + T);
    put(to, to + T, low, high + T);
    put(from, to, high, high + T);
    if (low > 0.1) put(from - T, to + T, low - T, low);
}

/** Where a window is: the wall's middle line, and the run of it. */
function paneOf(pane, cabin) {
    const { half, front, wall } = cabin;
    const along = pane.side === 'front' ? 'x' : 'z';
    const at = pane.side === 'front' ? front + wall / 2 : (half - wall / 2) * (pane.side === 'left' ? -1 : 1);
    return { along, at, from: pane.at - pane.wide / 2, to: pane.at + pane.wide / 2, low: pane.low, high: pane.low + pane.tall, out: pane.side === 'front' || pane.side === 'left' ? -1 : 1 };
}

/** The walls, with their holes, the two ends under the roof, and the timber
 *  round the door and the windows. */
function wallsShape(out, cabin, random) {
    const { half, front, back, wall, high, ridge, door } = cabin;
    const { log: L, colors } = LOOK;
    const middle = wall / 2;
    const panes = cabin.panes.map((pane) => paneOf(pane, cabin));
    const holesOf = (at) => panes.filter((one) => Math.abs(one.at - at) < 0.01).map((one) => sawn([one.from, one.to, one.low, one.high]));
    const doorway = sawn([-door.half, door.half, 0, door.high]);
    const ends = [[front + middle, [doorway, ...holesOf(front + middle)]], [back - middle, []]];
    for (const [at, holes] of ends) wallOf(out, { along: 'x', from: -half + middle, to: half - middle, at, high, holes }, random);
    for (const at of [-half + middle, half - middle]) wallOf(out, { along: 'z', from: front + middle, to: back - middle, at, high, holes: holesOf(at), odd: true }, random);
    // Under the roof the logs are shorter and shorter.
    for (const [at] of ends) for (let y = high + L.apart * 0.7; y < ridge - 0.12; y += L.apart) {
        const reach = (half - 0.02) * (ridge - y) / (ridge - high) + 0.05;
        tube(out, [[-reach, y, at], [reach, y, at]], L.radius, L.sides, worn(times(rgbOf(colors.log), 0.8 + random() * 0.3), 0.16, random));
    }
    const timber = worn(rgbOf(colors.frame), 0.1, random);
    frameOf(out, { from: -door.half, to: door.half, low: 0, high: door.high, at: front + middle, thick: 0.16 }, timber);
    for (const one of panes) {
        frameOf(out, { ...one, thick: 0.15 }, timber);
        // The bars, and the dark glass from in here.
        const [x, y] = [(one.from + one.to) / 2, (one.low + one.high) / 2];
        const bar = (a, b, y0, y1) => (one.along === 'x' ? block(out, [a, b], [y0, y1], [one.at - 0.02, one.at + 0.02], timber) : block(out, [one.at - 0.02, one.at + 0.02], [y0, y1], [a, b], timber));
        bar(x - 0.014, x + 0.014, one.low, one.high);
        bar(one.from, one.to, y - 0.014, y + 0.014);
        const corner = (k, h) => (one.along === 'x' ? [k, h, one.at] : [one.at, h, k]);
        const outside = one.along === 'x' ? [x, y, one.at + one.out] : [one.at + one.out, y, x];
        board(out, corner(one.from, one.low), corner(one.to, one.low), corner(one.to, one.high), corner(one.from, one.high), outside, rgbOf(colors.glass));
    }
}

/** The roof: shakes above, planks below, and the poles they lie on. */
function roofShape(out, cabin, random) {
    const { half, front, back, high, ridge } = cabin;
    const { eaves, colors } = LOOK;
    const fall = (ridge - high) / half;
    const [z0, z1] = [front - eaves.front, back + eaves.back];
    const wide = half + eaves.side;
    const [rows, across] = [7, 5];
    for (const side of [-1, 1]) for (let i = 0; i < rows; i++) for (let j = 0; j < across; j++) {
        const [a, b] = [i / rows * wide, (i + 1) / rows * wide];
        const [p, q] = [z0 + (z1 - z0) * j / across, z0 + (z1 - z0) * (j + 1) / across];
        const at = (x, z, lift) => [side * x, ridge - x * fall + lift, z];
        // (Each row's lower edge stands off the one under it.)
        board(out, at(a, p, 0.09), at(b, p, 0.13), at(b, q, 0.13), at(a, q, 0.09), [0, 0, (p + q) / 2], times(rgbOf(colors.roof), 0.7 + random() * 0.6));
        board(out, at(a, p, 0.02), at(b, p, 0.02), at(b, q, 0.02), at(a, q, 0.02), [side * wide, ridge + 3, (p + q) / 2], times(rgbOf(colors.under), 0.75 + random() * 0.5));
    }
    const pole = (x, y, r) => tube(out, [[x, y, z0 + 0.06], [x, y, z1 - 0.06]], r, 6, worn(rgbOf(colors.log), 0.12, random), { end: rgbOf(colors.cut) });
    pole(0, ridge - 0.12, 0.11);
    for (const side of [-1, 1]) pole(side * half * 0.52, ridge - half * 0.52 * fall - 0.1, 0.08);
    // Two beams across the room, over everybody's head.
    for (const z of [2.1, 3.9]) tube(out, [[-half + 0.1, high + 0.04, z], [half - 0.1, high + 0.04, z]], 0.1, 6, worn(rgbOf(colors.log), 0.14, random));
}

/** The floor, a plank at a time, and the stone outside the door. */
function floorShape(out, cabin, random) {
    const { half, front, back, door } = cabin;
    const { colors } = LOOK;
    const [x0, x1, z0, z1] = [-half + 0.1, half - 0.1, front + 0.05, back - 0.1];
    const planks = 15;
    for (let i = 0; i < planks; i++) {
        const [a, b] = [x0 + (x1 - x0) * i / planks, x0 + (x1 - x0) * (i + 1) / planks - 0.012];
        const joint = z0 + (z1 - z0) * (0.25 + random() * 0.5);
        for (const [p, q] of [[z0, joint - 0.006], [joint + 0.006, z1]]) board(out, [a, 0.045, p], [b, 0.045, p], [b, 0.045, q], [a, 0.045, q], [0, -5, 3], times(rgbOf(colors.floor), 0.68 + random() * 0.64));
    }
    // (What shows between them.)
    board(out, [x0, 0.03, z0], [x1, 0.03, z0], [x1, 0.03, z1], [x0, 0.03, z1], [0, -5, 3], times(rgbOf(colors.floor), 0.16));
    block(out, [-door.half, door.half], [0, 0.055], [front - 0.02, front + 0.26], times(rgbOf(colors.frame), 1.1));
    stack(out, [level(0, 0, front - 0.36, 1.35, 0.62, 9, { rough: 0.07, random }), level(0, 0.045, front - 0.36, 1.28, 0.56, 9, { rough: 0.05, random })], worn(rgbOf(colors.slab), 0.14, random));
}

/** The chimney: stones laid in rows round a dark hole, a timber over it with
 *  what is kept there, and a flat hearth in front. */
function hearthShape(out, cabin, random) {
    const { colors } = LOOK;
    const [x0, x1, z0, z1] = cabin.things.chimney;
    const hole = { half: 0.5, high: 0.86 };
    const gray = rgbOf(colors.stone);
    const row = (from, to, y, tall, shelf) => {
        for (let x = from; x < to - 0.02;) {
            const wide = Math.min(to - x, 0.2 + random() * 0.24);
            const end = to - x - wide < 0.12 ? to : x + wide;
            const proud = random() * 0.05;
            block(out, [x + 0.008, end - 0.008], [y + 0.008, y + tall - 0.008], [z0 + shelf - proud, z1], times(gray, 0.62 + random() * 0.7));
            x = end;
        }
    };
    const rows = 13;
    const top = cabin.ridge - 0.25;
    for (let i = 0; i < rows; i++) {
        const [y, tall] = [top * i / rows, top / rows];
        // (It draws in above the timber, as a chimney does.)
        const draw = Math.max(0, Math.min(1, (y - 1.35) / 0.8)) * 0.34;
        for (const [a, b] of leftOf([x0 + draw, x1 - draw], y < hole.high - 0.05 ? [[-hole.half, hole.half]] : [])) row(a, b, y, tall, draw * 0.5);
    }
    // The hole, black with soot, and its floor.
    const soot = rgbOf(colors.soot);
    const deep = z1 - 0.06;
    const eye = [0, 0.4, z0 - 1];
    for (const side of [-1, 1]) board(out, [side * hole.half, 0, z0], [side * hole.half, hole.high, z0], [side * hole.half * 0.8, hole.high, deep], [side * hole.half * 0.8, 0, deep], [side * 3, 0.4, 5], times(soot, 1.7));
    board(out, [-hole.half, 0, deep], [hole.half, 0, deep], [hole.half, hole.high + 0.1, deep], [-hole.half, hole.high + 0.1, deep], [0, 0.4, deep + 1], soot);
    board(out, [-hole.half, 0.07, z0 - 0.02], [hole.half, 0.07, z0 - 0.02], [hole.half, 0.07, deep], [-hole.half, 0.07, deep], [0, -1, 5], times(soot, 1.5));
    block(out, [x0 - 0.08, x1 + 0.08], [0, 0.075], [z0 - 0.46, z0 + 0.02], worn(rgbOf(colors.slab), 0.12, random));
    // The timber.
    const timber = worn(times(rgbOf(colors.frame), 1.25), 0.12, random);
    block(out, [x0 - 0.1, x1 + 0.1], [1.2, 1.33], [z0 - 0.24, z0 + 0.1], timber);
    for (const [x, tall] of [[-0.78, 0.13], [-0.66, 0.07], [0.6, 0.1]]) tube(out, [[x, 1.33, z0 - 0.1], [x, 1.33 + tall, z0 - 0.1]], 0.024, 6, rgbOf(colors.candle));
    stand(out, mugShape(CUP), { x: 0.82, y: 1.33, z: z0 - 0.08, turn: 0.8 });
    // Two irons with two logs across them, and the fire is on those.
    const H = cabin.hearth;
    for (const side of [-1, 1]) {
        const x = H.x + side * 0.27;
        tube(out, [[x, 0.07, H.z + 0.2], [x, 0.17, H.z + 0.18], [x, 0.17, H.z - 0.22], [x, 0.07, H.z - 0.25]], 0.014, 5, rgbOf(colors.iron));
        tube(out, [[x, 0.07, H.z - 0.25], [x, 0.36, H.z - 0.25]], [0.016, 0.022], 5, rgbOf(colors.iron));
    }
    const char = worn(times(soot, 1.6), 0.4, random);
    tube(out, [[H.x - 0.38, 0.23, H.z + 0.07], [H.x + 0.38, 0.24, H.z + 0.05]], 0.062, 7, char, { end: times(rgbOf(colors.cut), 0.5) });
    tube(out, [[H.x - 0.36, 0.22, H.z - 0.1], [H.x + 0.36, 0.23, H.z - 0.09]], 0.055, 7, char, { end: times(rgbOf(colors.cut), 0.5) });
    // Antlers over it.
    const bone = worn(rgbOf(colors.bone), 0.1, random);
    const root = [0, 1.86, z0 + 0.04];
    block(out, [-0.1, 0.1], [1.74, 1.98], [z0 - 0.02, z0 + 0.12], timber);
    for (const side of [-1, 1]) {
        const beam = [[0.03, 0, -0.05], [0.19, 0.1, -0.16], [0.36, 0.27, -0.2], [0.4, 0.48, -0.13]].map(([x, y, z]) => [root[0] + side * x, root[1] + y, root[2] + z]);
        tube(out, beam, [0.021, 0.018, 0.014, 0.004], 5, bone);
        for (const [from, x, y] of [[1, 0.02, 0.17], [2, -0.09, 0.2]]) tube(out, [beam[from], [beam[from][0] + side * x, beam[from][1] + y, beam[from][2] - 0.05]], [0.012, 0.003], 4, bone);
    }
}

const CUP = Object.freeze({ width: 0.085, height: 0.09, color: 0xcfc7b4, trim: 0x2d4560, inside: 0x1c120c });

/** What somebody has brought in and left about. */
function roomShape(out, cabin, camp, random) {
    const { colors } = LOOK;
    const { things } = cabin;
    const timber = worn(rgbOf(colors.plank), 0.12, random);

    // The bed, along the wall: a frame, a tick, a pillow and a quilt of squares.
    const [x0, x1, z0, z1] = things.bed;
    for (const [x, z] of [[x0 + 0.05, z0 + 0.05], [x1 - 0.05, z0 + 0.05]]) block(out, [x - 0.045, x + 0.045], [0, 0.74], [z - 0.045, z + 0.045], timber);
    block(out, [x0, x1], [0.24, 0.36], [z0, z1 - 0.2], timber);
    block(out, [x0, x1], [0.36, 0.72], [z0, z0 + 0.05], timber);
    const top = 0.52;
    block(out, [x0 + 0.03, x1 - 0.03], [0.36, top], [z0 + 0.06, z1 - 0.22], rgbOf(colors.tick));
    const pillow = (y, k) => soft((x0 + x1) / 2, y, z1 - 0.48, 0.62 * k, 0.36 * k);
    stack(out, [pillow(top, 0.86), pillow(top + 0.06, 1), pillow(top + 0.13, 0.7)], rgbOf(colors.sheet));
    const [long, wide] = [7, 5];
    const lift = (i, j) => top + 0.025 + 0.03 * Math.sin(i * 1.7 + j * 2.3);
    for (let i = 0; i < long; i++) for (let j = 0; j < wide; j++) {
        const at = (p, q) => [x0 + (x1 + 0.04 - x0) * q / wide, lift(p, q), z0 + 0.07 + 1.42 * p / long];
        board(out, at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), [0, -4, 4], times(rgbOf(colors.quilt[(i * 3 + j * 2 + (i * j) % 3) % colors.quilt.length]), 0.85 + random() * 0.3));
    }
    for (let i = 0; i < long; i++) {
        const at = (p, y) => [x1 + 0.04, y === null ? lift(p, wide) : y, z0 + 0.07 + 1.42 * p / long];
        board(out, at(i, null), at(i + 1, null), at(i + 1, 0.27 + 0.02 * (i % 2)), at(i, 0.27), [x0, 0.4, 4], times(rgbOf(colors.quilt[(i * 3) % colors.quilt.length]), 0.8));
    }

    // The table, what is on it, and a stump to sit on.
    const [a, b, c, d] = things.table;
    block(out, [a, b], [0.7, 0.75], [c, d], timber);
    for (const x of [a + 0.07, b - 0.07]) for (const z of [c + 0.07, d - 0.07]) block(out, [x - 0.035, x + 0.035], [0, 0.7], [z - 0.035, z + 0.035], timber);
    stand(out, mugShape(CUP), { x: a + 0.2, y: 0.75, z: c + 0.35, turn: 2 });
    const tin = rgbOf(colors.tin);
    const at = { x: a + 0.45, z: c + 0.72 };
    const ring = (y, k) => level(at.x, 0.75 + y, at.z, 0.13 * k, 0.13 * k, 8);
    stack(out, [ring(0, 1), ring(0.05, 1), ring(0.07, 0.7)], tin);
    stack(out, [ring(0.07, 0.62), ring(0.13, 0.8), ring(0.2, 0.5)], times(rgbOf(colors.glass), 2));
    stack(out, [ring(0.2, 0.62), ring(0.24, 0.62), ring(0.28, 0.2)], tin);
    board(out, [a + 0.12, 0.753, d - 0.36], [a + 0.5, 0.753, d - 0.42], [a + 0.55, 0.753, d - 0.1], [a + 0.17, 0.753, d - 0.05], [0, -4, 3], rgbOf(colors.sheet));
    tube(out, [[a - 0.24, 0.02, c + 0.62], [a - 0.24, 0.42, c + 0.62]], [0.19, 0.17], 9, worn(rgbOf(colors.log), 0.14, random), { end: rgbOf(colors.cut), heart: times(rgbOf(colors.cut), 0.7) });

    // The rug, worn, in rings of three colors, and not quite straight.
    const mat = [[1, 0], [0.86, 1], [0.66, 2], [0.5, 0], [0.3, 1]];
    mat.forEach(([k, tint], i) => {
        const edge = level(0.06, 0.05 + i * 0.002, 3.2, 1.7 * k, 1.25 * k, 14, { turn: 0.2 });
        edge.forEach((p, n) => face(out, [0.06, 0.05 + i * 0.002, 3.2], p, edge[(n + 1) % edge.length], [0, -4, 3], times(rgbOf(colors.rug[tint]), 0.85 + random() * 0.3)));
    });

    // Split wood by the fire, on its side.
    const [l0, , w0] = things.logs;
    const P = { ...camp.woodpile, length: 0.44, radius: 0.066 };
    const log = logShape(P);
    for (let n = 0, i = 0; n < 4; n++) for (let j = 0; j < 5 - n; j++, i++) {
        // (Lying along z, sawn ends to the room.)
        const lying = shape();
        for (let k = 0; k < log.position.length; k += 3) {
            lying.position.push(log.position[k], -log.position[k + 2], log.position[k + 1]);
            lying.normal.push(log.normal[k], -log.normal[k + 2], log.normal[k + 1]);
            lying.color.push(...times(log.color.slice(k, k + 3), 0.8 + ((i * 7) % 5) * 0.09));
        }
        stand(out, lying, { x: l0 + 0.09 + (j + n / 2) * 0.142, y: 0.11 + n * 0.122, z: w0 + 0.2, turn: ((i * 5) % 3 - 1) * 0.05 });
    }

    // The visitor's own pack, put down by the door.
    stand(out, packShape(camp.pack), { x: 1.15, y: 0.045, z: 1.27, turn: 0.15, lean: -0.1 });

    // A COAT AND A HAT ON A PEG, on the wall by the bed, where a head would be.
    const peg = { x: -cabin.half + cabin.wall + 0.02, z: 1.62 };
    tube(out, [[peg.x - 0.05, 1.78, peg.z], [peg.x + 0.14, 1.82, peg.z]], 0.015, 5, timber);
    const cloth = worn(rgbOf(colors.coat), 0.12, random);
    const fold = (y, w, t, x = 0.1) => soft(peg.x + x, y, peg.z, t, w);
    stack(out, [fold(0.72, 0.5, 0.2), fold(1.0, 0.46, 0.2), fold(1.36, 0.42, 0.21), fold(1.58, 0.46, 0.2), fold(1.7, 0.2, 0.15)], cloth);
    for (const side of [-1, 1]) tube(out, [[peg.x + 0.1, 1.56, peg.z + side * 0.2], [peg.x + 0.12, 1.25, peg.z + side * 0.28], [peg.x + 0.12, 0.95, peg.z + side * 0.29]], [0.075, 0.066, 0.056], 6, cloth);
    const felt = worn(rgbOf(colors.hat), 0.08, random);
    const brim = (y, k) => level(peg.x + 0.13, y, peg.z, 0.34 * k, 0.34 * k, 9);
    stack(out, [brim(1.8, 1), brim(1.82, 1)], felt);
    stack(out, [brim(1.82, 0.6), brim(1.93, 0.52), brim(1.95, 0.3)], felt);
}

/** The cabin and everything in it that never moves, where it stands, as
 *  typed arrays ready for one mesh. `camp` is the config's. */
export function cabinArrays(cabin, camp) {
    const out = shape();
    const random = seeded(LOOK.seed);
    wallsShape(out, cabin, random);
    roofShape(out, cabin, random);
    floorShape(out, cabin, random);
    hearthShape(out, cabin, random);
    roomShape(out, cabin, camp, random);
    return arraysOf(out);
}

/** The door, shut, about its hinge (cabin.js): five planks and what holds them
 *  together. It goes from the hinge along +x, and laps the frame. */
export function doorArrays(cabin) {
    const { door } = cabin;
    const { colors } = LOOK;
    const random = seeded(LOOK.seed + 9);
    const out = shape();
    const wide = door.half * 2 + 0.06;
    const planks = 5;
    for (let i = 0; i < planks; i++) block(out, [0.008 + wide * i / planks, wide * (i + 1) / planks], [0.055, door.high + 0.03], [-0.025, 0.025], times(rgbOf(colors.plank), 0.72 + random() * 0.5));
    const timber = worn(rgbOf(colors.frame), 0.12, random);
    for (const y of [0.35, 1.62]) for (const side of [-1, 1]) block(out, [0.05, wide - 0.04], [y, y + 0.13], side < 0 ? [-0.055, -0.025] : [0.025, 0.055], timber);
    const iron = rgbOf(colors.iron);
    for (const side of [-1, 1]) block(out, [wide - 0.14, wide - 0.06], [0.98, 1.12], side < 0 ? [-0.085, -0.025] : [0.025, 0.085], iron);
    return arraysOf(out);
}

/** The lit panes, as they are from outside: one flat piece for each window, a
 *  hand's width in from the face of the wall. `{ position }`. */
export function paneArrays(cabin) {
    const out = shape();
    for (const pane of cabin.panes) {
        const one = paneOf(pane, cabin);
        const at = one.at + one.out * 0.012;
        const corner = (k, y) => (one.along === 'x' ? [k, y, at] : [at, y, k]);
        const inside = one.along === 'x' ? [pane.at, one.low, at - one.out] : [at - one.out, one.low, pane.at];
        board(out, corner(one.from, one.low), corner(one.to, one.low), corner(one.to, one.high), corner(one.from, one.high), inside, [1, 1, 1]);
    }
    return arraysOf(out);
}
