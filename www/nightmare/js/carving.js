// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * carving.js - a carved figure, as a list of cut blocks (PLANNING 5.1).
 *
 * PURE. No three.js: a figure here is nothing but corners, so its shape and
 * its poses are tested and drawn to a still without a browser.
 * watcherview.js turns the corners into triangles.
 *
 * THE POLYGONS ARE THE FICTION (PRD principle 8). These are figures somebody
 * cut out of wood with an axe: a head taller than it is wide under a heavy
 * brow, a narrow body, arms hung from the shoulders that reach too far
 * down, two legs. No mouth. Every face of every block is a flat cut, and no
 * two figures are cut quite alike, because each corner is pulled about a
 * little by the figure's own seed.
 *
 * A BLOCK IS A COLUMN: a stack of rectangles, each with its own width and
 * depth, so it tapers, thickens and bends on its way up (`BLOCKS`). What
 * comes out is one PIECE for each stretch between two of them: its foot's
 * corners and then its top's, each going round the same way (back left,
 * back right, front right, front left, with the ridge between the two
 * fronts where a block has one). A figure stands on y = 0 facing +z, with
 * +x to its own left.
 *
 * A POSE IS A FEW ANGLES AND NOTHING ELSE. The figures are never animated:
 * a figure is only ever seen standing still, in one pose or another, and it
 * changes pose only in the dark. So a pose turns whole blocks about a joint
 * (the neck, each shoulder, each hip, the hips again for a lean), and there
 * is nothing in between two poses to draw.
 *
 * BUILT TO BE SEEN FROM THREE METERS (PLANNING 5.3). The fire's ebb brings
 * figures into the camp, so the planes are large and the edges hard, and
 * every block of the body is at least `LEAST` across.
 *
 * WHAT THE FIRST STILLS TAUGHT (2026-12-12, scripts/nightmare-preview.mjs).
 * Plain boxes with square black eyes were a toy robot. A wide chest over a
 * thin waist was a cartoon strongman. Arms held out level were a
 * sleepwalker. What reads as carved, and as wrong in the right way, is
 * narrow, long in the head, close in the arms, ridged down its front, and
 * hollow under the brow without being black there.
 *
 * WHAT STEVE'S FIRST NIGHTS TAUGHT (2026-12-13: "a good start, but they
 * could be a little scarier. Maybe taller, thinner, and a little darker").
 * At 2.1 m and a person's proportions it was a person made of wood, and a
 * person is not frightening to be watched by. It is cut again at 2.7 m and
 * NOTHING ABOUT IT IS A PERSON'S SIZE: the legs are half of it, the body
 * is short and narrow over them, the neck is long and carries the head
 * forward, the head is no bigger than it was and so is small up there, and
 * the arms hang past the knee to a long tapered end. Among bare trunks,
 * in the dark, it is one more trunk until the light finds its face.
 */

import { seeded } from './woods.min.js';

/** The height the blocks below are measured for. A figure of another
 *  height is this one scaled. */
export const DRAWN_HEIGHT = 2.7;

/** The least any block of the body measures, across, at the drawn height.
 *  The face's own cuts (the brow, the nose, the hollows) are finer. */
export const LEAST = 0.05;

/**
 * The blocks of a figure standing straight, at the drawn height. Each is
 * `{ name, part, tone, x, sections, ridge, face }`. A block is a COLUMN: a
 * stack of rectangles, `sections`, each `[y, width, depth, z]`, the height
 * it is at, how wide and deep the block is there, and how far forward its
 * middle sits. Two sections make a plain tapered block. More make one that
 * thickens, thins and bends on its way up, as a limb roughed out with an
 * axe does. `x` is where its middle is, side to side.
 *
 * A RIDGE IS WHAT MAKES IT A CARVING AND NOT A BOX. A block with `ridge`
 * has a fifth corner at the middle of its front, that much proud of it, so
 * its front is two planes that meet along a line: the keel down a chest,
 * the line of a nose down a mask, a shin. Lit from one side the two planes
 * take the light differently, and the figure has a shape even in a light
 * that comes from straight ahead.
 *
 * `part` is the joint a block turns with, and `tone` what it is cut from:
 * the wood of the body, the paler wood of the mask (the face is what the
 * light is looking for, so it is the last of it to go dark), the dark of
 * a hollow, or the glint of an eye.
 *
 * THE WHOLE FIGURE FITS INSIDE THE LOG IT WAS CUT FROM. It is narrow, its
 * arms lie against its sides, its legs are parted by a slot, and its head
 * is a long mask under a heavy brow, pushed a little forward. Standing as
 * a post it is a carving. With an arm away from its side it is something
 * else.
 */
export const BLOCKS = Object.freeze([
    // Legs: half the figure, thin, on narrow feet, with a slot between.
    { name: 'foot-left', part: 'legLeft', tone: 'wood', x: 0.072, sections: [[0, 0.11, 0.27, 0.05], [0.1, 0.1, 0.2, 0.03]] },
    { name: 'foot-right', part: 'legRight', tone: 'wood', x: -0.072, sections: [[0, 0.11, 0.27, 0.05], [0.1, 0.1, 0.2, 0.03]] },
    { name: 'leg-left', part: 'legLeft', tone: 'wood', x: 0.072, ridge: 0.02, sections: [[0.05, 0.092, 0.11, 0], [0.72, 0.1, 0.125, 0.026], [1.42, 0.125, 0.15, 0]] },
    { name: 'leg-right', part: 'legRight', tone: 'wood', x: -0.072, ridge: 0.02, sections: [[0.05, 0.092, 0.11, 0], [0.72, 0.1, 0.125, 0.026], [1.42, 0.125, 0.15, 0]] },
    // The body: short and narrow over those legs, hardly waisted, hunched
    // forward at the top, with a keel down its front.
    {
        name: 'body', part: 'body', tone: 'wood', x: 0, ridge: 0.04,
        sections: [[1.36, 0.262, 0.165, 0], [1.62, 0.222, 0.15, 0.004], [1.96, 0.262, 0.18, 0.022], [2.14, 0.246, 0.158, 0.046]]
    },
    // A long neck, carrying the head forward of the shoulders.
    { name: 'neck', part: 'body', tone: 'wood', x: 0, sections: [[2.1, 0.105, 0.11, 0.058], [2.3, 0.092, 0.1, 0.085]] },
    // The head: a long mask, narrow at the chin and widest at the brow,
    // its two halves meeting along the line of the nose. No bigger than a
    // person's, which at this height is small.
    {
        name: 'head', part: 'head', tone: 'mask', x: 0, ridge: 0.028,
        sections: [[2.26, 0.1, 0.125, 0.09], [2.39, 0.165, 0.185, 0.095], [2.525, 0.192, 0.205, 0.1], [2.635, 0.17, 0.185, 0.088], [2.7, 0.1, 0.115, 0.076]]
    },
    { name: 'brow', part: 'head', tone: 'mask', x: 0, face: true, ridge: 0.026, sections: [[2.515, 0.2, 0.07, 0.188], [2.562, 0.19, 0.056, 0.182]] },
    { name: 'nose', part: 'head', tone: 'mask', x: 0, face: true, ridge: 0.018, sections: [[2.35, 0.028, 0.028, 0.212], [2.52, 0.046, 0.054, 0.226]] },
    // Two long hollows under the brow, and what is in them.
    { name: 'hollow-left', part: 'head', tone: 'dark', x: 0.058, face: true, sections: [[2.425, 0.046, 0.02, 0.2], [2.515, 0.064, 0.02, 0.209]] },
    { name: 'hollow-right', part: 'head', tone: 'dark', x: -0.058, face: true, sections: [[2.425, 0.046, 0.02, 0.2], [2.515, 0.064, 0.02, 0.209]] },
    { name: 'eye-left', part: 'head', tone: 'eye', x: 0.058, face: true, sections: [[2.468, 0.015, 0.01, 0.2155], [2.483, 0.015, 0.01, 0.2155]] },
    { name: 'eye-right', part: 'head', tone: 'eye', x: -0.058, face: true, sections: [[2.468, 0.015, 0.01, 0.2155], [2.483, 0.015, 0.01, 0.2155]] },
    // Arms that lie against the body and hang past the knee: a thin upper
    // arm, a wrist, a long hand, and a tapered end.
    { name: 'arm-left', part: 'armLeft', tone: 'wood', x: 0.172, sections: [[0.58, 0.05, 0.05, 0.03], [0.82, 0.068, 0.06, 0.026], [0.98, 0.05, 0.062, 0.016], [1.5, 0.064, 0.088, 0.008], [2.12, 0.074, 0.105, 0.038]] },
    { name: 'arm-right', part: 'armRight', tone: 'wood', x: -0.172, sections: [[0.58, 0.05, 0.05, 0.03], [0.82, 0.068, 0.06, 0.026], [0.98, 0.05, 0.062, 0.016], [1.5, 0.064, 0.088, 0.008], [2.12, 0.074, 0.105, 0.038]] }
]);

/** Where each part turns, at the drawn height. `hips` is where a lean
 *  bends: everything above it goes over, and the legs stay planted. */
export const JOINTS = Object.freeze({
    head: { x: 0, y: 2.29, z: 0.085 },
    armLeft: { x: 0.172, y: 2.08, z: 0.038 },
    armRight: { x: -0.172, y: 2.08, z: 0.038 },
    legLeft: { x: 0.072, y: 1.42, z: 0 },
    legRight: { x: -0.072, y: 1.42, z: 0 },
    hips: { x: 0, y: 1.4, z: 0 }
});

/**
 * The poses, in radians.
 *   tilt   the head toward its own left shoulder.
 *   turn   the head to its own left.
 *   nod    the head down. Every pose but the post's looks down a little:
 *          the visitor is seated, and it is taller than they are.
 *   left, right   each arm as [forward, out from the body].
 *   lean   everything above the hips toward its own left: how it looks
 *          round a trunk.
 *   apart  each leg out from the other.
 */
export const POSES = Object.freeze({
    // As a post: everything straight and close.
    post: { tilt: 0, turn: 0, nod: 0, left: [0, 0], right: [0, 0], lean: 0, apart: 0 },
    stand: { tilt: 0, turn: 0, nod: 0.1, left: [0.02, 0.015], right: [0.03, 0.015], lean: 0, apart: 0.012 },
    tilt: { tilt: 0.4, turn: 0.08, nod: 0.1, left: [0.02, 0.015], right: [0.04, 0.02], lean: 0, apart: 0.012 },
    lift: { tilt: -0.13, turn: 0, nod: 0.14, left: [0.03, 0.015], right: [0.9, 0.1], lean: 0, apart: 0.012 },
    // Down toward somebody sitting, one hand ahead of the other. The arms
    // are a meter and a half long, so they are let down and not held out:
    // at the nearest it can be seen (1.25 m) the nearer hand stops a
    // forearm short of the seat (0.3 m), below the eye and out of a level
    // view, and it is there to be found by looking down.
    reach: { tilt: 0.1, turn: 0, nod: 0.36, left: [0.66, 0.05], right: [0.46, 0.09], lean: 0, apart: 0.02 },
    lean: { tilt: -0.24, turn: -0.1, nod: 0.1, left: [0.04, 0.16], right: [0.02, 0.01], lean: 0.27, apart: 0.012 }
});

/** How far a leg swings forward and the other back, in a step. */
export const STRIDE = Object.freeze({ forward: 0.2, back: 0.13 });

/**
 * A pose by name, with a leg forward or neither: `{ ...angles, legLeft,
 * legRight }`, each leg's swing forward. An unknown name stands.
 */
export function poseOf(name, leg = null) {
    const pose = POSES[name] || POSES.stand;
    return {
        ...pose,
        legLeft: leg === 'left' ? STRIDE.forward : (leg === 'right' ? -STRIDE.back : 0),
        legRight: leg === 'right' ? STRIDE.forward : (leg === 'left' ? -STRIDE.back : 0)
    };
}

/** Turn a point about the X axis through `pivot` by `angle`: positive
 *  swings what hangs below the pivot toward +z, the figure's front. */
function swing(p, pivot, angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const y = p[1] - pivot.y;
    const z = p[2] - pivot.z;
    return [p[0], pivot.y + y * c + z * s, pivot.z - y * s + z * c];
}

/** Turn a point about the Z axis through `pivot` by `angle`: positive
 *  leans what stands above the pivot toward +x. */
function roll(p, pivot, angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const x = p[0] - pivot.x;
    const y = p[1] - pivot.y;
    return [pivot.x + x * c + y * s, pivot.y - x * s + y * c, p[2]];
}

/** Turn a point about the Y axis through `pivot` by `angle`: positive
 *  turns the front toward +x. */
function spin(p, pivot, angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const x = p[0] - pivot.x;
    const z = p[2] - pivot.z;
    return [pivot.x + x * c + z * s, p[1], pivot.z - x * s + z * c];
}

/** A point of one part, put where the pose has it. */
function posed(p, part, pose) {
    let q = p;
    if (part === 'head') {
        const J = JOINTS.head;
        q = swing(q, J, -pose.nod);
        q = spin(q, J, pose.turn);
        q = roll(q, J, pose.tilt);
    } else if (part === 'armLeft' || part === 'armRight') {
        const J = JOINTS[part];
        const [forward, out] = part === 'armLeft' ? pose.left : pose.right;
        q = swing(q, J, forward);
        // Out from the body is toward +x for the left arm, -x for the right.
        q = roll(q, J, part === 'armLeft' ? -out : out);
    } else if (part === 'legLeft' || part === 'legRight') {
        const J = JOINTS[part];
        q = swing(q, J, pose[part]);
        q = roll(q, J, part === 'legLeft' ? -pose.apart : pose.apart);
    }
    // A lean bends at the hips: the legs stay where they are planted.
    const legs = part === 'legLeft' || part === 'legRight';
    return pose.lean && !legs ? roll(q, JOINTS.hips, pose.lean) : q;
}

/**
 * A figure's blocks, cut and posed: `[{ name, part, tone, corners }]`, each
 * `corners` the piece's foot and then its top, going round the same way
 * (eight `[x, y, z]` points, or ten for a block with a ridge), in meters,
 * for a figure `height` meters tall standing on y = 0 and facing +z. A column of several sections
 * comes out as one piece for each stretch between two of them, sharing the
 * corners where they meet, so it has no gaps.
 *
 * `seed` cuts this figure its own way: each corner is pulled by up to `cut`
 * of its block's own size, the same way every time for the same seed, and
 * in the same way whatever the pose, so a figure is recognizably itself
 * from one pose to the next. Corners on the ground stay on the ground.
 */
export function piecesOf(seed, pose, { height = DRAWN_HEIGHT, cut = 0.07 } = {}) {
    const random = seeded(seed);
    const scale = height / DRAWN_HEIGHT;
    const pieces = [];
    for (const block of BLOCKS) {
        // What glints is not cut about at all, and a hollow only a little.
        const loose = block.tone === 'eye' ? 0 : (block.tone === 'dark' ? 0.4 : 1);
        const rings = block.sections.map(([y, w, d, z], level) => {
            const next = block.sections[Math.min(block.sections.length - 1, level + 1)];
            const before = block.sections[Math.max(0, level - 1)];
            const tall = Math.max(next[0] - y, y - before[0]);
            // Round the block: back left, back right, front right, the
            // ridge if it has one, front left.
            const round = block.ridge
                ? [[-1, -1, 0], [1, -1, 0], [1, 1, 0], [0, 1, block.ridge], [-1, 1, 0]]
                : [[-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0]];
            return round.map(([sx, sz, proud]) => {
                // Three draws a corner, always, so every figure spends the
                // same numbers and one block's cut never moves another's.
                const jx = (random() * 2 - 1) * cut * w * loose;
                const jy = (random() * 2 - 1) * cut * Math.min(tall, 0.25) * loose;
                const jz = (random() * 2 - 1) * cut * d * loose;
                const p = [block.x + sx * w / 2 + jx, y <= 0 ? 0 : y + jy, z + sz * d / 2 + proud + jz];
                const q = posed(p, block.part, pose);
                return [q[0] * scale, Math.max(0, q[1]) * scale, q[2] * scale];
            });
        });
        for (let level = 0; level + 1 < rings.length; level++) {
            pieces.push({
                name: rings.length > 2 ? `${block.name}-${level}` : block.name,
                block: block.name, part: block.part, tone: block.tone,
                corners: [...rings[level], ...rings[level + 1]]
            });
        }
    }
    return pieces;
}

/**
 * A piece's triangles, every one facing out: `[[a, b, c], ...]`, each a
 * corner as `[x, y, z]`. `corners` is its foot and then its top, the same
 * number of points in each, going round the same way. A side of a cut
 * block is not quite flat, so it is two triangles with a crease between
 * them, and `flip` says which way each side's crease runs.
 */
export function trianglesOf(corners, flip = 0) {
    const n = corners.length / 2;
    const middle = [0, 0, 0];
    for (const c of corners) for (let k = 0; k < 3; k++) middle[k] += c[k] / corners.length;
    const out = [];
    const add = (p, q, r) => {
        const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
        const v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
        const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const away = [(p[0] + q[0] + r[0]) / 3 - middle[0], (p[1] + q[1] + r[1]) / 3 - middle[1], (p[2] + q[2] + r[2]) / 3 - middle[2]];
        // Wound so its own normal points away from the piece's middle.
        out.push(normal[0] * away[0] + normal[1] * away[1] + normal[2] * away[2] >= 0 ? [p, q, r] : [p, r, q]);
    };
    // The foot and the top, each as a fan.
    for (const base of [0, n]) for (let i = 1; i + 1 < n; i++) add(corners[base], corners[base + i], corners[base + i + 1]);
    // The sides.
    for (let j = 0; j < n; j++) {
        const a = corners[j];
        const b = corners[(j + 1) % n];
        const c = corners[n + (j + 1) % n];
        const d = corners[n + j];
        if ((flip >> j) & 1) {
            add(a, b, d);
            add(b, c, d);
        } else {
            add(a, b, c);
            add(a, c, d);
        }
    }
    return out;
}
