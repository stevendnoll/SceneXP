// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * stranger.js - three nearly human figures, to be chosen between
 * (2026-12-24). Pure: no THREE, no DOM. strangerview.js draws them, and
 * they are seen only at `?figure=1`, `2` and `3` on a local address.
 *
 * WHY. Steve, of the carved figures, for the fifth time: "the figures
 * themselves still don't look scary enough." Every round before this one
 * changed the carving's height, its pose, its hands or its mouth, and close
 * up it was still a cream colored block with square holes in it. This is
 * the other way to go about it: a person of ordinary height, standing
 * still, with something wrong.
 *
 * HOW ONE IS MADE. A face cannot be built from a few flat blocks, so it is
 * SCULPTED: `field(x, y, z)` says how far a point is from the surface (less
 * than nothing inside it), as a handful of soft shapes melted together, and
 * `sculpt` finds the surface. Its normals come from the field and not from
 * the triangles, so skin is smooth whatever it is cut from. How deep in a
 * hollow a point lies (`shelter`) is asked of the same field and painted in.
 *
 * THE THREE, by how much of the face there is to see (`KINDS`):
 *   veiled    wet hair over all of it but one eye and half of a mouth that
 *             is too wide
 *   smiling   the hair parted, both eyes open too far, and all of its teeth
 *   sealed    skin where its eyes should be, and its mouth hanging open
 *
 * AND BY WHO THEY ARE. (Steve, 2026-12-26: "why do all of our figures look like
 * women in dresses?" They had one body between them, narrow and in a gown, and
 * in a fog an outline is all there is of anybody.) The first is still a woman
 * in a gown. THE ONE THAT SMILES IS A CHILD, in what it was put to bed in, and
 * THE ONE WITH NO EYES IS A MAN, and a big one (`BUILDS`). The long black hair
 * they all have.
 *
 * In meters, standing at the origin, facing +z, its left at +x.
 */

// (Taken out of Math once, and a length worked out by hand: a face is some
// millions of these, and `Math.hypot` alone was most of the wait for one.)
const { sqrt, abs, min: least, max: most, sin, cos, atan2, asin, floor, ceil, round: nearest, exp, imul, PI } = Math;
const hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c);

const DEG = PI / 180;

// ---- Shapes -------------------------------------------------------------------

const clamp = (v, low, high) => (v < low ? low : v > high ? high : v);
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (low, high, v) => {
    const t = clamp((v - low) / (high - low), 0, 1);
    return t * t * (3 - 2 * t);
};
/** A bump of height 1 at 0, gone by about twice `wide`. */
const bump = (v, wide) => exp(-(v * v) / (wide * wide));

/** Two shapes melted together over `k` meters. */
export function join(a, b, k) {
    const h = most(k - abs(a - b), 0) / k;
    return least(a, b) - h * h * k * 0.25;
}

/** `b` taken out of `a`, its edge softened over `k` meters. */
export function carve(a, b, k) {
    return -join(-a, b, k);
}

function ellipsoid(x, y, z, cx, cy, cz, rx, ry, rz) {
    const px = (x - cx) / rx;
    const py = (y - cy) / ry;
    const pz = (z - cz) / rz;
    const k0 = sqrt(px * px + py * py + pz * pz);
    const k1 = sqrt((px / rx) ** 2 + (py / ry) ** 2 + (pz / rz) ** 2);
    return k1 < 1e-9 ? -least(rx, ry, rz) : k0 * (k0 - 1) / k1;
}

/** A limb from `a` to `b`, `ra` thick at one end and `rb` at the other. */
function limb(x, y, z, a, b, ra, rb) {
    const bx = b[0] - a[0];
    const by = b[1] - a[1];
    const bz = b[2] - a[2];
    const px = x - a[0];
    const py = y - a[1];
    const pz = z - a[2];
    const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1);
    return hypot(px - bx * t, py - by * t, pz - bz * t) - mix(ra, rb, t);
}

// ---- Noise --------------------------------------------------------------------

/** A repeatable number from 0 to 1 for a whole-numbered place. */
function hash(i, j, k) {
    let h = imul(i, 374761393) ^ imul(j, 668265263) ^ imul(k, 1274126177);
    h = imul(h ^ (h >>> 13), 1103515245);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Soft noise, -1 to 1. */
export function noise(x, y, z) {
    const i = floor(x);
    const j = floor(y);
    const k = floor(z);
    const u = smooth(0, 1, x - i);
    const v = smooth(0, 1, y - j);
    const w = smooth(0, 1, z - k);
    const at = (a, b, c) => hash(i + a, j + b, k + c);
    return 2 * mix(
        mix(mix(at(0, 0, 0), at(1, 0, 0), u), mix(at(0, 1, 0), at(1, 1, 0), u), v),
        mix(mix(at(0, 0, 1), at(1, 0, 1), u), mix(at(0, 1, 1), at(1, 1, 1), u), v), w
    ) - 1;
}

/** The same, with finer noise laid over it. */
const rough = (x, y, z) => noise(x, y, z) * 0.6 + noise(x * 2.1 + 7, y * 2.1, z * 2.1) * 0.28 + noise(x * 4.3, y * 4.3 + 3, z * 4.3) * 0.12;

function dice(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = imul(a ^ (a >>> 15), 1 | a);
        t = (t + imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// ---- Finding the surface ----------------------------------------------------------

/** Which way is out of a field at a point. */
export function outOf(field, x, y, z, e = 0.0008) {
    const nx = field(x + e, y, z) - field(x - e, y, z);
    const ny = field(x, y + e, z) - field(x, y - e, z);
    const nz = field(x, y, z + e) - field(x, y, z - e);
    const l = hypot(nx, ny, nz) || 1;
    return [nx / l, ny / l, nz / l];
}

/**
 * The surface of `field` inside the box `min` to `max`, cut into cells
 * `cell` meters across: `{ position, normal, index }`. One corner is put in
 * each cell the surface passes through and then moved onto it, and the
 * corners of neighboring cells are joined (surface nets).
 *
 * Most of a box is nowhere near the surface, so it is asked about in blocks
 * first, and only a block the surface might be in is looked at closely.
 */
export function sculpt(field, { min, max, cell }) {
    const n = [0, 1, 2].map((a) => ceil((max[a] - min[a]) / cell) + 1);
    const [nx, ny, nz] = n;
    const value = new Float32Array(nx * ny * nz).fill(1);
    const B = 4;
    const reach = B * cell * sqrt(3);
    for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
        const middle = field(min[0] + (i + B / 2) * cell, min[1] + (j + B / 2) * cell, min[2] + (k + B / 2) * cell);
        const far = abs(middle) > reach * 1.5;
        for (let c = k; c < least(nz, k + B); c++) for (let b = j; b < least(ny, j + B); b++) for (let a = i; a < least(nx, i + B); a++) {
            value[(c * ny + b) * nx + a] = far ? middle : field(min[0] + a * cell, min[1] + b * cell, min[2] + c * cell);
        }
    }
    const corner = new Int32Array(nx * ny * nz).fill(-1);
    const position = [];
    const at = (a, b, c) => value[(c * ny + b) * nx + a];
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
        let inside = 0;
        for (let c = 0; c < 8; c++) if (at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2)) < 0) inside++;
        if (inside === 0 || inside === 8) continue;
        let sx = 0;
        let sy = 0;
        let sz = 0;
        let crossed = 0;
        for (let c = 0; c < 8; c++) for (const axis of [1, 2, 4]) {
            if (c & axis) continue;
            const d = c | axis;
            const p = at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2));
            const q = at(i + (d & 1), j + ((d >> 1) & 1), k + (d >> 2));
            if ((p < 0) === (q < 0)) continue;
            const t = p / (p - q);
            sx += (c & 1) + (axis === 1 ? t : 0);
            sy += ((c >> 1) & 1) + (axis === 2 ? t : 0);
            sz += (c >> 2) + (axis === 4 ? t : 0);
            crossed++;
        }
        corner[(k * ny + j) * nx + i] = position.length / 3;
        position.push(min[0] + (i + sx / crossed) * cell, min[1] + (j + sy / crossed) * cell, min[2] + (k + sz / crossed) * cell);
    }
    const index = [];
    const quad = (a, b, c, d, flip) => {
        if (a < 0 || b < 0 || c < 0 || d < 0) return;
        if (flip) index.push(a, c, b, a, d, c);
        else index.push(a, b, c, a, c, d);
    };
    const cornerAt = (a, b, c) => corner[(c * ny + b) * nx + a];
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
        const here = at(i, j, k) < 0;
        if (here !== at(i + 1, j, k) < 0) quad(cornerAt(i, j - 1, k - 1), cornerAt(i, j, k - 1), cornerAt(i, j, k), cornerAt(i, j - 1, k), !here);
        if (here !== at(i, j + 1, k) < 0) quad(cornerAt(i - 1, j, k - 1), cornerAt(i - 1, j, k), cornerAt(i, j, k), cornerAt(i, j, k - 1), !here);
        if (here !== at(i, j, k + 1) < 0) quad(cornerAt(i - 1, j - 1, k), cornerAt(i, j - 1, k), cornerAt(i, j, k), cornerAt(i - 1, j, k), !here);
    }
    const normal = new Float32Array(position.length);
    for (let v = 0; v < position.length; v += 3) {
        const p = [position[v], position[v + 1], position[v + 2]];
        const out = outOf(field, p[0], p[1], p[2], cell * 0.4);
        // Onto the surface itself, and no farther than a cell to get there.
        const off = clamp(field(p[0], p[1], p[2]), -cell * 0.5, cell * 0.5);
        for (let a = 0; a < 3; a++) position[v + a] -= out[a] * off;
        normal.set(outOf(field, position[v], position[v + 1], position[v + 2], cell * 0.4), v);
    }
    return { position: new Float32Array(position), normal, index: new Uint32Array(index) };
}

/** How open to the air a point on a surface is, 0 (deep in a fold) to 1.
 *  `size` is how large a hollow counts. */
export function shelter(field, p, n, size) {
    let shut = 0;
    let every = 0;
    for (let i = 1; i <= 5; i++) {
        const h = size * i / 5;
        const w = 1 / i;
        shut += w * clamp((h - field(p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h)) / h, 0, 1);
        every += w;
    }
    return clamp(1 - shut / every, 0, 1);
}

/** Color a sculpted part: `paint(p, n, open)` gives `[r, g, b]`, 0 to 1 as a
 *  light would find it (linear). */
function painted(part, field, size, paint) {
    const color = new Float32Array(part.position.length);
    for (let v = 0; v < part.position.length; v += 3) {
        const p = [part.position[v], part.position[v + 1], part.position[v + 2]];
        const n = [part.normal[v], part.normal[v + 1], part.normal[v + 2]];
        color.set(paint(p, n, shelter(field, p, n, size)), v);
    }
    return { ...part, color };
}

const linear = (hex) => [16, 8, 0].map((s) => {
    const v = ((hex >> s) & 255) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
});
const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], clamp(t, 0, 1)));

// ---- The three ------------------------------------------------------------------

/**
 * WHAT EACH OF THEM IS.
 *   head    `roll` its head over on one side and `pitch` it down, in degrees
 *   eyes    how far its lids are apart, in meters, or null for none at all.
 *           An ordinary eye at rest is about 0.0045. They are black from
 *           lid to lid, or `white`
 *   mouth   `wide` from the middle to a corner (0.026 is ordinary), `lift`
 *           of the corners, `open` at the middle, `low` how much farther
 *           down it is than a shut one, `teeth` or none, and `bite` if they
 *           are to be at its lips and not in the middle of it
 *   hair    `clear` the places on its face no lock may hang in front of,
 *           each `[x, y, radius]` in its head's frame, `stray` the share
 *           of those that do anyway, thin, `locks` how many, `long` in
 *           meters
 *   gown    what it wears, dry and where it is wet and dirty, and whether
 *           its arms are bare, or `legs`, which is its trousers
 *   build   whose body it has (`BUILDS`), if that is not hers
 */
/**
 * A BIG MAN'S BODY, AND A THIN ONE'S, in meters, standing. (The thin one was a
 * child for a day, and was too small to be seen in the fog. Steve, 2026-12-26:
 * "maybe we should drop that option.")
 *   neck    where its head turns, and how big its `head` is of hers. `jaw` is
 *           one with corners to it, a heavy brow and a thick neck
 *   chest, belly, hips   each a middle and how far it goes each way, melted
 *           together, and `trap` is from the neck to the shoulder
 *   arm, leg             the joints of its left ones, `thick` how thick an arm is
 *           at the shoulder, the elbow, below it and the wrist, and `trouser`
 *           a leg in cloth at the hip, the knee and the foot
 *   hand, foot           how big, of hers
 *   sleeve  how much of the upper arm is covered, or 1 for all of an arm.
 *           `shirt` is where the hem of it is, how much wider it has got by
 *           there (`flare`), and `cuff` is where that of the trousers is
 */
export const BUILDS = Object.freeze({
    man: {
        neck: [0, 1.625, -0.02], head: 1.1, jaw: true, hand: 1.42, foot: 1.3, sleeve: 0.52, shirt: 0.88, cuff: 0.15,
        chest: [0, 1.36, -0.012, 0.205, 0.25, 0.142], belly: [0, 1.1, 0, 0.17, 0.24, 0.128], hips: [0, 0.94, -0.006, 0.168, 0.13, 0.126],
        trap: [[0.045, 1.6, -0.03], 0.075, 0.095], arm: { shoulder: [0.238, 1.478, -0.02], elbow: [0.318, 1.15, -0.045], wrist: [0.338, 0.85, 0.03] },
        thick: [0.079, 0.056, 0.05, 0.034], leg: { hip: [0.1, 0.9, 0], knee: [0.122, 0.5, 0.018], ankle: [0.135, 0.09, -0.02] }, trouser: [0.108, 0.082, 0.073]
    },
    thin: {
        neck: [0, 1.53, -0.02], head: 0.98, hand: 1.14, foot: 1.12, sleeve: 1, shirt: 0.755, flare: 0.27, cuff: 0.2,
        chest: [0, 1.29, -0.01, 0.142, 0.22, 0.096], belly: [0, 1.06, 0.002, 0.112, 0.2, 0.084], hips: [0, 0.93, -0.004, 0.124, 0.11, 0.09],
        trap: [[0.032, 1.5, -0.024], 0.044, 0.056], arm: { shoulder: [0.178, 1.424, -0.014], elbow: [0.226, 1.075, -0.03], wrist: [0.236, 0.75, 0.016] },
        thick: [0.046, 0.036, 0.031, 0.022], leg: { hip: [0.076, 0.9, 0], knee: [0.084, 0.49, 0.014], ankle: [0.09, 0.084, -0.018] }, trouser: [0.076, 0.058, 0.05]
    }
});

export const KINDS = Object.freeze({
    veiled: {
        name: 'Wet hair, one eye', seed: 41,
        head: { roll: 17, pitch: 13 },
        eyes: 0.0066, mouth: { wide: 0.041, lift: 0.006, open: 0.0016, teeth: false },
        hair: { clear: [[0.034, 0.008, 0.016], [0.026, -0.058, 0.017]], stray: 0.12, locks: 250, long: [0.42, 0.62] },
        gown: { dry: 0x827d72, wet: 0x2a241e, bare: false }
    },
    smiling: {
        name: 'The one who smiles', seed: 97, build: BUILDS.thin,
        head: { roll: -17, pitch: 2 },
        eyes: 0.0082, white: true, mouth: { wide: 0.0425, lift: 0.0165, open: 0.0092, teeth: true },
        hair: { clear: [[0.032, 0.008, 0.02], [-0.032, 0.008, 0.02], [0, -0.05, 0.03], [0.03, -0.045, 0.014], [-0.03, -0.045, 0.014]], stray: 0.1, locks: 150, long: [0.4, 0.62] },
        gown: { dry: 0x716c60, wet: 0x241f19, legs: 0x2c2a27 }
    },
    sealed: {
        name: 'The man with no eyes', seed: 23, build: BUILDS.man,
        head: { roll: 9, pitch: 9 },
        eyes: null, mouth: { wide: 0.0185, lift: -0.004, open: 0.0275, low: 0.02, teeth: false },
        hair: { clear: [[0.03, 0.006, 0.014], [-0.03, 0.006, 0.02], [0, -0.075, 0.022]], stray: 0.3, locks: 125, long: [0.36, 0.6] },
        gown: { dry: 0x4a453d, wet: 0x120f0d, legs: 0x24211f }
    }
});

/** Their names, in the order an address counts them. */
export const NAMES = Object.freeze(Object.keys(KINDS));

/** One of the three by its name, or a record like theirs: the walk
 *  (walkview.js) has one of them hold her head three ways. */
const kindOf = (kind) => (typeof kind === 'string' ? KINDS[kind] : kind);

/** Where a head turns, and where the middle of it is when it is upright. */
const NECK = [0, 1.455, -0.022];
const HEAD = [0, 1.6, 0.004];
export const TALL = 1.725;

/** Turns between a figure's own frame and its head's: `into` and `from` for
 *  points, `turnFrom` for directions. (A head is made at the one size, and is
 *  as big as its body wants on the way out.) */
export function headFrame(kind) {
    const { head: { roll, pitch }, build } = kindOf(kind);
    const [nx, ny, nz] = build ? build.neck : NECK;
    const size = build ? build.head : 1;
    const cr = cos(roll * DEG);
    const sr = sin(roll * DEG);
    const cp = cos(pitch * DEG);
    const sp = sin(pitch * DEG);
    // Tipped forward about the neck, and then over to one side.
    const turnFrom = (x, y, z) => {
        const py = y * cp - z * sp;
        const pz = y * sp + z * cp;
        return [x * cr - py * sr, x * sr + py * cr, pz];
    };
    const turnInto = (x, y, z) => {
        const rx = x * cr + y * sr;
        const ry = -x * sr + y * cr;
        return [rx, ry * cp + z * sp, -ry * sp + z * cp];
    };
    const up = [HEAD[0] - NECK[0], HEAD[1] - NECK[1], HEAD[2] - NECK[2]];
    return {
        turnFrom, turnInto,
        from: (x, y, z) => { const p = turnFrom(x + up[0], y + up[1], z + up[2]); return [p[0] * size + nx, p[1] * size + ny, p[2] * size + nz]; },
        into: (x, y, z) => { const p = turnInto((x - nx) / size, (y - ny) / size, (z - nz) / size); return [p[0] - up[0], p[1] - up[1], p[2] - up[2]]; }
    };
}

// ---- The head ---------------------------------------------------------------------

const EYE = { x: 0.0315, y: 0.008, z: 0.0625, r: 0.0122 };
const MOUTH = { y: -0.06 };

/** The line a mouth is drawn along, and how far apart its lips are, at `x`. */
function lipsAt(x, M) {
    const t = clamp(abs(x) / M.wide, 0, 1);
    return { mid: MOUTH.y - (M.low || 0) + M.lift * t * t, gap: M.open * sqrt(most(0, 1 - t * t)), t };
}

/**
 * A head, in its own frame (its middle at the origin, its chin about 0.11
 * under it): a gaunt one. What is under the skin is there to be seen,
 * because what frightens in a face is a skull that shows.
 */
export function headField(kind) {
    const K = kindOf(kind);
    const B = K.build || {};
    const M = K.mouth;
    // A jaw that hangs takes the chin with it.
    const drop = M.open > 0.02 ? 0.036 : 0;
    return (x, y, z) => {
        const ax = abs(x);
        let d = ellipsoid(x, y, z, 0, 0.042, -0.012, 0.0725, 0.082, 0.094);
        d = join(d, ellipsoid(x, y, z, 0, -0.018, 0.02, 0.0565, 0.084, 0.0655), 0.03);
        d = join(d, ellipsoid(x, y, z, 0, -0.07 - drop, 0.026, 0.041, 0.033, 0.05), 0.028);
        d = join(d, hypot(x, y + 0.099 + drop, z - 0.0635) - 0.0125, 0.026);
        if (B.jaw) {
            d = join(d, limb(ax, y, z, [0.055, -0.052 - drop * 0.6, -0.004], [0.026, -0.1 - drop, 0.05], 0.0155, 0.0165), 0.02);
            d = join(d, limb(ax, y, z, [0.008, 0.032, 0.0795], [0.05, 0.034, 0.058], 0.0115, 0.0095), 0.014);
            d = join(d, limb(x, y, z, [0, -0.05, -0.034], [0, -0.2, -0.04], 0.058, 0.07), 0.03);
        }
        // Cheekbones, with the cheeks fallen in under them.
        d = join(d, limb(ax, y, z, [0.034, -0.014, 0.0665], [0.0605, -0.004, 0.028], 0.0105, 0.0095), 0.018);
        d = carve(d, ellipsoid(ax, y, z, 0.0615 + M.lift * 0.45, -0.052 - drop * 0.4, 0.043, 0.0155, 0.029, 0.026), 0.024);
        // Temples.
        d = carve(d, ellipsoid(ax, y, z, 0.082, 0.028, 0.036, 0.013, 0.026, 0.026), 0.024);
        // With its mouth that far open, the skin between is pulled tight.
        if (drop) d = join(d, ellipsoid(x, y, z, 0, -0.078, 0.02, 0.0425, 0.052, 0.0545), 0.018);
        // The brow, over the hollows its eyes are in.
        d = join(d, limb(ax, y, z, [0.012, 0.0265, 0.0785], [0.047, 0.031, 0.0595], 0.0075, 0.0065), 0.016);
        if (K.eyes !== null) d = carve(d, ellipsoid(ax, y, z, 0.032, 0.007, 0.0905, 0.0195, 0.0145, 0.0205), 0.015);
        else d = carve(d, ellipsoid(ax, y, z, 0.032, 0.005, 0.094, 0.0215, 0.0175, 0.029), 0.016);
        // The nose, thin along the bridge.
        d = join(d, limb(x, y, z, [0, 0.022, 0.0785], [0, -0.0225, 0.1], 0.0058, 0.0083), 0.0125);
        d = join(d, limb(ax, y, z, [0.0035, -0.0265, 0.0985], [0.0118, -0.029, 0.0865], 0.0065, 0.0056), 0.0065);
        d = carve(d, ellipsoid(ax, y, z, 0.0062, -0.0355, 0.0935, 0.0031, 0.0042, 0.0055), 0.003);
        // An ear, mostly under hair.
        const ez = z + 0.012 + (y + 0.004) * 0.22;
        let ear = ellipsoid(ax - ez * -0.28, y, ez, 0.0735, -0.004, 0, 0.0052, 0.0255 , 0.0145);
        ear = carve(ear, ellipsoid(ax - ez * -0.28, y, ez, 0.0795, -0.001, 0.0015, 0.0048, 0.0165, 0.0085), 0.004);
        d = join(d, ear, 0.007);
        // The neck, and the two cords that stand out in it.
        d = join(d, limb(x, y, z, [0, -0.065, -0.024], [0, -0.2, -0.03], 0.0435, 0.047), 0.022);
        d = join(d, limb(ax, y, z, [0.05, -0.052, -0.012], [0.014, -0.18, 0.018], 0.0085, 0.0095), 0.012);
        // WHAT IS DRAWN ON THE FRONT OF IT, as so much more or less skin.
        const front = smooth(0.025, 0.06, z);
        if (front > 0) {
            const { mid, gap, t } = lipsAt(x, M);
            const lip = abs(y - mid) - gap;
            const lips = y > mid ? 0.0048 : 0.0058;
            const edge = sqrt(most(0, 1 - t ** 4));
            let more = 0.0036 * bump(lip - lips * 0.75, lips) * edge;
            // Where the lips meet.
            if (M.open < 0.004) more -= 0.0052 * bump(y - mid, 0.0014 + M.open) * smooth(1.06, 0.9, abs(x) / M.wide);
            // A line from the nose past the corner of the mouth, deeper the
            // farther the corner has been pulled.
            const foldAt = mix(0.0165, M.wide + 0.0075, smooth(-0.018, MOUTH.y + M.lift - 0.012, y));
            more -= (0.0013 + M.lift * 0.055) * bump(ax - foldAt, 0.0075) * smooth(-0.088, -0.066, y) * smooth(-0.018, -0.036, y);
            more += M.lift * 0.24 * bump(ax - foldAt - 0.012, 0.0095) * bump(y + 0.038, 0.02);
            // Tired skin under the eyes, and lines across the brow.
            more -= 0.0014 * bump(hypot((ax - 0.031) / 1.7, y + 0.011) - 0.008, 0.0026) * (y < 0.004 ? 1 : 0);
            more -= 0.0007 * bump(sin(y * 390 + noise(x * 30, 1, 2) * 1.6), 0.45) * smooth(0.04, 0.055, y) * smooth(0.098, 0.08, y) * smooth(0.055, 0.03, ax);
            d -= more * front;
            if (gap > 0.004) {
                // An open mouth is a hole with a back to it.
                const hole = most(lip, 0.012 - z, abs(x) - least(M.wide, mix(0.012, M.wide * 1.02, smooth(0.012, 0.056, z))));
                d = carve(d, hole, 0.0028);
            }
        }
        if (K.eyes !== null) {
            // LIDS: a thin shell over each eye, with an almond cut in it.
            const ex = ax - EYE.x;
            const ey = y - EYE.y;
            const lid = hypot(ex, ey, z - EYE.z) - (EYE.r + 0.0022);
            const across = clamp(ex / 0.0136, -1, 1);
            const tall = K.eyes * (1 - across * across) * (ey > 0 ? 1.12 : 0.88);
            const slit = most(abs(ey) - tall, abs(ex) - 0.0136);
            d = join(d, lid, 0.0042);
            if (z > EYE.z) d = carve(d, most(slit * 0.9, -(z - EYE.z)), 0.0016);
            // (Behind the opening there is room for the eye itself.)
            d = carve(d, hypot(ex, ey, z - EYE.z) - (EYE.r + 0.0003), 0.0006);
        } else {
            // SKIN GROWN OVER: something round is still under there.
            d = join(d, hypot(ax - EYE.x, y - EYE.y + 0.001, z - EYE.z + 0.0035) - 0.0118, 0.017);
        }
        // Skin is never quite smooth.
        return d - 0.00035 * noise(x * 190, y * 190, z * 190) - 0.0006 * noise(x * 60, y * 60, z * 60);
    };
}

/** Its teeth, in its head's frame: a row above and a row below on the curve
 *  of its jaw, and too many of them. */
export function teethField(kind) {
    const M = kindOf(kind).mouth;
    return (x, y, z) => {
        const { mid: middle, gap } = lipsAt(x, M);
        const over = y > middle;
        // (In a mouth that gapes each row stays with its own lip.)
        const mid = M.bite ? middle + (over ? 1 : -1) * most(0, gap - 0.0092) : middle;
        const row = over ? 0 : 0.0032;
        const arc = asin(clamp(x / 0.052, -1, 1)) * 0.052 + row;
        const each = 0.0072;
        const across = arc / each - floor(arc / each) - 0.5;
        const who = floor(arc / each) + (over ? 0 : 40);
        const long = (over ? 0.0102 : 0.0088) + (hash(who, 3, 1) - 0.5) * 0.0026;
        const shell = abs(ellipsoid(x, y, z, 0, -0.018, 0.0165, 0.0475, 0.079, 0.0605) + (hash(who, 9, 2) - 0.5) * 0.0016) - 0.0026 + 0.0058 * across * across;
        const from = abs(y - mid - (over ? 0.0006 : -0.0006));
        const side = (abs(across) - 0.43 - 0.03 * smooth(0, 0.35, from / long) + 0.12 * smooth(0.45, 1, from / long)) * each;
        return most(shell, side, 0.0002 - (over ? y - mid : mid - y), from - long, 0.02 - z, abs(x) - M.wide - 0.002) - 0.0004;
    };
}

// ---- The body ---------------------------------------------------------------------

/** The gown from the hem up: height, half its width and half its depth. */
const GOWN = [
    [0.3, 0.232, 0.19], [0.6, 0.2, 0.162], [0.88, 0.166, 0.124], [1.03, 0.136, 0.1], [1.16, 0.13, 0.094],
    [1.28, 0.142, 0.102], [1.37, 0.142, 0.088], [1.43, 0.098, 0.066], [1.5, 0.056, 0.052]
];

function gownAt(y) {
    let i = 0;
    while (i < GOWN.length - 2 && y > GOWN[i + 1][0]) i++;
    const t = smooth(0, 1, (y - GOWN[i][0]) / (GOWN[i + 1][0] - GOWN[i][0])) * 0.5 + clamp((y - GOWN[i][0]) / (GOWN[i + 1][0] - GOWN[i][0]), 0, 1) * 0.5;
    return [mix(GOWN[i][1], GOWN[i + 1][1], t), mix(GOWN[i][2], GOWN[i + 1][2], t)];
}

/** An arm, hanging: shoulder, elbow and wrist, on its left. */
const ARM = { shoulder: [0.158, 1.385, -0.012], elbow: [0.205, 1.115, -0.026], wrist: [0.212, 0.872, 0.012] };
const LEG = { hip: [0.075, 0.7, 0], knee: [0.078, 0.45, 0.012], ankle: [0.082, 0.075, -0.018] };

/** Folds in wet cloth that hangs from the waist. */
function foldsAt(x, y, z, seed) {
    const round = atan2(x, z);
    const down = smooth(1.12, 0.45, y);
    const wander = noise(round * 1.3 + seed, y * 3.2, 5) * 1.2;
    return down * (0.0125 * sin(round * 9 + wander * 2 + seed) + 0.0075 * sin(round * 17 + wander * 3 + seed * 2))
        + (1 - down) * 0.0035 * noise(x * 16, y * 22, z * 16 + seed);
}

/** A sleeve, loose, and longer than the arm in it. (`ax` is on its own side.) */
function sleeveAt(ax, x, y, z) {
    const upper = limb(ax, y, z, ARM.shoulder, ARM.elbow, 0.049, 0.044);
    const lower = limb(ax, y, z, ARM.elbow, [ARM.wrist[0], ARM.wrist[1] + 0.012, ARM.wrist[2]], 0.044, 0.05);
    const ruck = 0.0045 * sin(y * 95 + noise(x * 22, y * 9, z * 22) * 3.2) * smooth(1.33, 1.1, y);
    const cuff = ARM.wrist[1] + 0.006 + 0.012 * noise(x * 40, 1, z * 40);
    return most(join(upper, lower, 0.02) - ruck, cuff - y);
}

/** (Without its `arms` it is what the rest of her moves in: they are pieces of
 *  their own, or there would be a web between them and her side.) */
export function gownField(kind, { arms = true } = {}) {
    const K = kindOf(kind);
    const s = K.seed % 7;
    return (x, y, z) => {
        const ax = abs(x);
        const [rx, rz] = gownAt(y);
        const l = hypot(x / rx, z / rz);
        let d = (l - 1) * least(rx, rz) * 0.92;
        d = join(d, limb(ax, y, z, [0.045, 1.432, -0.012], ARM.shoulder, 0.034, 0.05), 0.045);
        if (K.gown.bare) d = join(d, limb(ax, y, z, ARM.shoulder, [0.18, 1.29, -0.018], 0.05, 0.053), 0.02);
        else if (arms) d = join(d, sleeveAt(ax, x, y, z), 0.012);
        d -= foldsAt(x, y, z, s);
        // The hem is torn.
        const round = atan2(x, z);
        const hem = 0.335 + 0.045 * noise(round * 2.6 + s, 2, 1) + 0.022 * noise(round * 9 + s, 4, 1);
        return most(d, hem - y, y - 1.392 - least(0.05, 5.2 * x * x) - (z < 0 ? 0.03 : 0) - 0.004 * noise(x * 60, 5, z * 60));
    };
}

/** What its gown leaves bare at the neck: collarbones, and not much else. */
export function chestField() {
    return (x, y, z) => {
        const ax = abs(x);
        let d = ellipsoid(x, y, z, 0, 1.315, -0.006, 0.125, 0.13, 0.08);
        d = join(d, limb(ax, y, z, [0.03, 1.425, -0.02], [0.15, 1.385, -0.014], 0.03, 0.036), 0.03);
        d = join(d, limb(x, y, z, [0, 1.36, -0.018], [0, 1.47, -0.022], 0.05, 0.043), 0.03);
        d = join(d, limb(ax, y, z, [0.018, 1.4, 0.046], [0.125, 1.422, 0.012], 0.0075, 0.0068), 0.01);
        d = carve(d, ellipsoid(x, y, z, 0, 1.414, 0.058, 0.016, 0.014, 0.013), 0.02);
        d = carve(d, ellipsoid(ax, y, z, 0.075, 1.437, 0.016, 0.034, 0.012, 0.02), 0.014);
        for (let i = 0; i < 3; i++) d -= 0.0016 * bump(y - 1.372 + i * 0.026 + ax * 0.12, 0.006) * smooth(0.02, 0.05, z);
        return d;
    };
}

/** An arm from the elbow, and the hand on it, on its left (`side` 1) or its
 *  right (-1). A HAND LIKE ANYBODY'S, with nothing in it and nothing to do. */
export function handField(side) {
    const [wx, wy, wz] = ARM.wrist;
    // Each finger: how far toward the front it is rooted, how long, how far
    // it is let fall toward the leg.
    const fingers = [[0.0245, 0.076, 0.9], [0.0085, 0.085, 1.05], [-0.0078, 0.079, 1.2], [-0.0228, 0.061, 1.4]].map(([front, long, bend]) => {
        const at = [[wx + 0.001, wy - 0.083 - (front > 0.02 || front < -0.02 ? -0.004 : 0), wz + 0.012 + front]];
        let turn = 0.1 * bend;
        for (const share of [0.45, 0.31, 0.24]) {
            const last = at[at.length - 1];
            at.push([last[0] - sin(turn) * long * share, last[1] - cos(turn) * long * share, last[2] + front * 0.32 * share]);
            turn += 0.23 * bend;
        }
        return at;
    });
    return (px, y, z) => {
        const x = px * side;
        let d = limb(x, y, z, [ARM.shoulder[0], ARM.shoulder[1] - 0.05, ARM.shoulder[2]], ARM.elbow, 0.036, 0.0305);
        d = join(d, limb(x, y, z, ARM.elbow, ARM.wrist, 0.031, 0.0205), 0.012);
        // The palm: a flat thing with a heel to it.
        const rx = most(0, abs(x - wx) - 0.0045);
        const ry = most(0, abs(y - wy + 0.046) - 0.034);
        const rz = most(0, abs(z - wz - 0.012) - 0.0245);
        d = join(d, hypot(rx, ry, rz) - 0.0095, 0.018);
        for (const [i, at] of fingers.entries()) {
            const thick = [0.0082, 0.0084, 0.0079, 0.007][i];
            let one = limb(x, y, z, at[0], at[1], thick, thick * 0.93);
            one = join(one, limb(x, y, z, at[1], at[2], thick * 0.96, thick * 0.86), 0.002);
            one = join(one, limb(x, y, z, at[2], at[3], thick * 0.88, thick * 0.7), 0.002);
            // Knuckles, and the cords that run back from them.
            one = join(one, hypot(x - at[0][0] - 0.004, y - at[0][1], z - at[0][2]) - thick * 0.92, 0.005);
            one = join(one, limb(x, y, z, [at[0][0] + 0.0085, at[0][1] + 0.006, at[0][2]], [wx + 0.007, wy - 0.012, wz + 0.012 + (at[0][2] - wz - 0.012) * 0.4], 0.0026, 0.0022), 0.005);
            d = join(d, one, 0.0045);
        }
        const root = [wx - 0.004, wy - 0.022, wz + 0.028];
        const joint = [wx - 0.014, wy - 0.056, wz + 0.052];
        d = join(d, limb(x, y, z, root, joint, 0.0125, 0.0092), 0.012);
        d = join(d, limb(x, y, z, joint, [wx - 0.022, wy - 0.087, wz + 0.056], 0.0092, 0.0068), 0.003);
        return d - 0.0004 * noise(x * 120, y * 120, z * 120);
    };
}

export function legField() {
    return (x, y, z) => {
        const ax = abs(x);
        let d = limb(ax, y, z, LEG.hip, LEG.knee, 0.062, 0.047);
        d = join(d, limb(ax, y, z, LEG.knee, LEG.ankle, 0.043, 0.026), 0.025);
        d = join(d, ellipsoid(ax, y, z, 0.079, 0.3, -0.022, 0.034, 0.105, 0.036), 0.03);
        d = join(d, ellipsoid(ax, y, z, 0.084, 0.03, -0.034, 0.026, 0.032, 0.03), 0.02);
        d = join(d, limb(ax, y, z, [0.083, 0.045, 0.005], [0.094, 0.018, 0.1], 0.028, 0.0165), 0.022);
        for (let i = 0; i < 5; i++) {
            const tx = 0.072 + i * 0.0125;
            const tz = 0.142 - i * i * 0.0022;
            d = join(d, limb(ax, y, z, [tx, 0.016, 0.1], [tx, 0.011, tz], 0.0095 - i * 0.0006, 0.0085 - i * 0.0008), 0.006);
        }
        return most(d, -y);
    };
}

// ---- A big man's, and a thin one's ------------------------------------------------

/** How big a built one is of hers, for a fold or a seam to be as big as it
 *  would be on it. */
const sizeOf = (B) => B.neck[1] / NECK[1];

/** A trunk with shoulders on it, which are `full`, or slighter for a sleeve to
 *  go over. */
const torso = (B, x, y, z, full = 1) => {
    const ax = abs(x);
    let d = ellipsoid(x, y, z, ...B.chest);
    d = join(d, ellipsoid(x, y, z, ...B.belly), 0.05);
    d = join(d, ellipsoid(x, y, z, ...B.hips), 0.05);
    return join(d, limb(ax, y, z, B.trap[0], B.arm.shoulder, B.trap[1], B.trap[2] * full), 0.05);
};

/** A shirt: open at the neck, torn round the hem, and with its sleeves torn
 *  off where `sleeve` says, or as long as its arms are. (Without its `arms`, or
 *  `only` the sleeve on one side, 1 or -1, as with the gown.) */
export function shirtField(kind, { arms = true, only = 0 } = {}) {
    const K = kindOf(kind);
    const B = K.build;
    const s = K.seed % 7;
    const size = sizeOf(B);
    const { shoulder, elbow, wrist } = B.arm;
    const whole = B.sleeve >= 1;
    const end = whole ? wrist : shoulder.map((v, a) => mix(v, elbow[a], B.sleeve * 1.5));
    const yoke = B.trap[0].map((v, a) => mix(v, shoulder[a], 0.4));
    return (x, y, z) => {
        const ax = only ? x * only : abs(x);
        let d = torso(B, x, y, z, arms ? 1 : 0.8) - 0.014 * size;
        // It hangs from the chest, and does not follow the waist in. (A long one
        // is wider by its hem, to go over what is under it.)
        const flare = 1 + (B.flare || 0) * smooth(B.belly[1], B.hips[1] - 0.12, y);
        const l = hypot(x / (B.chest[3] * 0.98 * flare), z / (B.chest[5] * 1.02 * flare));
        d = join(d, most((l - 1) * B.chest[5] * 0.9, y - B.chest[1] + 0.04 * size), 0.05 * size);
        let arm;
        if (whole) arm = join(limb(ax, y, z, shoulder, elbow, B.trap[2] * 0.94, B.thick[1] * 1.35), limb(ax, y, z, elbow, wrist, B.thick[1] * 1.35, B.thick[3] * 2.1), 0.015);
        else arm = limb(ax, y, z, shoulder, end, B.trap[2] * 0.92, B.thick[1] * 1.4);
        arm = most(arm, end[1] + 0.012 * noise(x * 40, 2, z * 40) - y);
        // (A sleeve that is a piece of its own goes up over the shoulder and in
        // toward the neck, where it lies along what is under it.)
        if (only) d = join(arm, limb(ax, y, z, yoke, shoulder, mix(B.trap[1], B.trap[2], 0.4), B.trap[2] * 1.02), 0.03 * size) - 0.012 * size;
        else if (arms) d = join(d, arm, 0.03 * size);
        // Wet cloth hangs in long folds from the shoulders and is dragged in at
        // the waist: down it and across it, and never the same twice.
        const [fx, fy, fz] = [x / size, y / size, z / size];
        const slant = noise(fx * 5 + s, fy * 2.2, fz * 5) * 2.6;
        const pull = 0.0075 * noise(fx * 21 + slant, fy * 4.2 + slant, fz * 21) + 0.005 * (1 - abs(noise(fx * 9 + fy * 5, fy * 9 - fx * 4, fz * 9 + s))) * smooth(1.35, 1.0, fy);
        d -= (pull + 0.008 * noise(x * 9 / size, y * 7 / size, z * 9 / size + s) + 0.004 * noise(x * 24, y * 14, z * 24)) * size;
        const round = atan2(x, z);
        const hem = B.shirt + (0.03 * noise(round * 2.4 + s, 2, 1) + 0.016 * noise(round * 8 + s, 4, 1)) * size;
        // Open at the neck.
        const collar = B.neck[1] - 0.045 * size - most(0, 0.16 * size - ax * 1.7) * smooth(0.0, 0.06 * size, z);
        return only ? d : most(d, hem - y, y - collar - 0.004 * noise(x * 60, 5, z * 60));
    };
}

/** Its trousers, soaked, and gone at the ankles. */
export function trouserField(kind) {
    const B = kindOf(kind).build;
    const size = sizeOf(B);
    const { hip, knee, ankle } = B.leg;
    return (x, y, z) => {
        const ax = abs(x);
        let d = limb(ax, y, z, hip, knee, B.trouser[0], B.trouser[1]);
        d = join(d, limb(ax, y, z, knee, [ankle[0], ankle[1] + 0.03, ankle[2]], B.trouser[1], B.trouser[2]), 0.03);
        d = join(d, ellipsoid(x, y, z, B.hips[0], B.hips[1], B.hips[2], B.hips[3] * 1.05, B.hips[4], B.hips[5] * 1.05), 0.04 * size);
        const low = smooth(knee[1], ankle[1], y);
        d -= (0.011 * noise(x / size * 13, y / size * 20 + noise(x * 9, y * 5, z * 9) * 2, z / size * 13) * (0.35 + low) + 0.006 * noise(x * 12, y * 7, z * 12)) * size;
        const round = atan2(ax - knee[0], z);
        const hem = B.cuff + (0.03 * noise(round * 2.2 + (x > 0 ? 3 : 9), 1, 1) + 0.014 * noise(round * 7, 4, 1)) * size;
        return most(d, hem - y, y - B.hips[1] - 0.06 * size);
    };
}

/** What is bare of it: its neck, and as much of its chest as the collar shows. */
export function throatField(kind) {
    const B = kindOf(kind).build;
    const size = sizeOf(B);
    return (x, y, z) => {
        const ax = abs(x);
        let d = torso(B, x, y, z);
        d = join(d, limb(x, y, z, [0, B.neck[1] - 0.12 * size, -0.02], [0, B.neck[1] + 0.02, -0.024], B.trap[1], B.trap[1] * 0.92), 0.04 * size);
        const top = B.arm.shoulder[1];
        d = join(d, limb(ax, y, z, [0.02 * size, top - 0.012, B.chest[5] * 0.62], [B.arm.shoulder[0] * 0.8, top + 0.03 * size, 0.01], 0.0095 * size, 0.009 * size), 0.014);
        return carve(d, ellipsoid(x, y, z, 0, top + 0.004, B.chest[5] * 0.8, 0.018 * size, 0.016 * size, 0.014 * size), 0.02);
    };
}

/** An arm of its own, with hers from the wrist down, as big as this one's. */
function builtArm(kind, side) {
    const B = kindOf(kind).build;
    const hand = handField(1);
    const k = B.hand;
    const [wx, wy, wz] = ARM.wrist;
    const { shoulder, elbow, wrist } = B.arm;
    return (px, y, z) => {
        const x = px * side;
        // (Only from the wrist down is it taken from hers.)
        const hx = (x - wrist[0]) / k + wx;
        const hy = (y - wrist[1]) / k + wy;
        const hz = (z - wrist[2]) / k + wz;
        let d = most(hand(hx, hy, hz) * k, y - wrist[1] - 0.03 * k);
        d = join(d, limb(x, y, z, elbow, wrist, B.thick[1], B.thick[3]), 0.018 * k);
        d = join(d, ellipsoid(x, y, z, elbow[0] + 0.004, mix(elbow[1], wrist[1], 0.28), mix(elbow[2], wrist[2], 0.28), B.thick[1] * 1.12, (elbow[1] - wrist[1]) * 0.36, B.thick[1] * 1.2), 0.03);
        return join(d, limb(x, y, z, shoulder, elbow, B.thick[0], B.thick[1]), 0.02);
    };
}

/** And her feet, on its ankles. */
function builtFeet(kind) {
    const B = kindOf(kind).build;
    const feet = legField();
    const k = B.foot;
    const { knee, ankle } = B.leg;
    return (x, y, z) => {
        const ax = abs(x);
        const d = most(feet((ax - ankle[0]) / k + LEG.ankle[0], y / k, (z - ankle[2]) / k + LEG.ankle[2]) * k, y - 0.16 * k);
        return most(join(d, limb(ax, y, z, knee, ankle, B.thick[1], B.thick[3]), 0.02), -y);
    };
}

// ---- Hair -------------------------------------------------------------------------

/**
 * WET HAIR: `locks` of it, each several strands drawn together to a point,
 * grown from the crown. Each lies along whatever is under it (the head, and
 * then the shoulders) until there is nothing under it, and then hangs. A
 * lock that would come down over the `gap` is not grown, but for a few thin
 * ones.
 *
 * Each strand is a ribbon two triangles to a step, lit as if it were round.
 */
export function growHair(kind, solid, frame, { strands: each = 6, step: STEP = 0.017, thick = 1 } = {}) {
    const K = kindOf(kind);
    const H = K.hair;
    const roll = dice(K.seed * 131);
    const position = [];
    const normal = [];
    const color = [];
    const index = [];
    const dark = linear(0x0d0a09);
    const pale = linear(0x2a2220);
    const clear = H.clear.map(([x, y, r]) => ({ at: frame.from(x, y, 0.075), r }));
    for (let i = 0; i < H.locks; i++) {
        // Round from the front, toward its left, evenly but not exactly.
        const round = ((i + roll() * 0.9) / H.locks) * 360 - 180;
        const down = mix(6, 38, roll() ** 0.8);
        const dirAt = (polar) => [sin(round * DEG) * sin(polar), cos(polar), cos(round * DEG) * sin(polar)];
        const root = dirAt(down * DEG);
        let p = frame.from(root[0] * 0.08, 0.042 + root[1] * 0.088, -0.012 + root[2] * 0.1);
        const off = 0.0025 + roll() * 0.0075;
        const long = mix(H.long[0], H.long[1], roll());
        const guide = [];
        const away = frame.turnFrom(sin(round * DEG), 0, cos(round * DEG));
        let going = [away[0], 0, away[2]];
        const curl = roll() * 9;
        let stuck = 0;
        for (let gone = 0; gone < long; gone += STEP) {
            let under = solid(p[0], p[1], p[2]);
            let out = outOf(solid, p[0], p[1], p[2], 0.002);
            if (under < off) {
                p = p.map((v, a) => v + out[a] * (off - under));
                under = off;
            }
            guide.push({ p, out });
            // Down, and along what it lies on.
            const lying = smooth(off + 0.02, off, under);
            const want = [away[0] * 0.75 * lying * smooth(0.13, 0, gone), -1, away[2] * 0.75 * lying * smooth(0.13, 0, gone)];
            const into = least(0, want[0] * out[0] + want[1] * out[1] + want[2] * out[2]) * lying;
            const next = want.map((v, a) => v - out[a] * into);
            const wave = 0.07 * sin(gone * 34 + curl);
            next[0] += wave * cos(round * DEG);
            next[2] -= wave * sin(round * DEG);
            going = going.map((v, a) => v * 0.35 + next[a] * 0.65);
            const l = hypot(...going) || 1;
            const high = p[1];
            p = p.map((v, a) => v + going[a] / l * STEP);
            // One that has come to rest on a shoulder ends there.
            stuck = gone > 0.2 && high - p[1] < STEP * 0.45 ? stuck + 1 : 0;
            if (stuck > 2) break;
        }
        // Does it come down in front of something that is to be seen?
        const over = guide.some(({ p: q }) => clear.some(({ at, r }) => q[2] > at[2] - 0.035 && abs(q[0] - at[0]) < r && abs(q[1] - at[1]) < r + 0.01));
        const thin = over && roll() < H.stray;
        if (over && !thin) continue;
        const strands = thin ? least(2, each) : each;
        for (let s = 0; s < strands; s++) {
            const aside = (roll() - 0.5) * (thin ? 0.003 : 0.015);
            const lift = (roll() - 0.35) * 0.0045;
            const wide = (thin ? 0.0007 : 0.0016) * thick * (0.7 + roll() * 0.7);
            const short = most(4, nearest(guide.length * (0.72 + roll() * 0.28)));
            const tone = blend(dark, pale, roll() ** 2);
            const first = position.length / 3;
            for (let g = 0; g < short; g++) {
                const t = g / (short - 1);
                const here = guide[g];
                const ahead = guide[least(guide.length - 1, g + 1)].p;
                const behind = guide[most(0, g - 1)].p;
                const run = ahead.map((v, a) => v - behind[a]);
                const rl = hypot(...run) || 1;
                // Which way is outward for a ribbon: from the middle of the
                // figure, so it is lit as the curtain it is part of.
                const o = here.out.map((v, a) => v * 0.5 + away[a] * 0.6);
                const w = [run[1] * o[2] - run[2] * o[1], run[2] * o[0] - run[0] * o[2], run[0] * o[1] - run[1] * o[0]].map((v) => v / rl);
                const wl = hypot(...w) || 1;
                const across = w.map((v) => v / wl);
                const face = [across[1] * run[2] - across[2] * run[1], across[2] * run[0] - across[0] * run[2], across[0] * run[1] - across[1] * run[0]].map((v) => v / rl);
                const gather = mix(1, 0.22, t ** 0.7);
                const middle = here.p.map((v, a) => v + across[a] * aside * gather + face[a] * lift * gather);
                const half = wide * mix(1, 0.25, t ** 2.5);
                for (const edge of [-1, 1]) {
                    position.push(...middle.map((v, a) => v + across[a] * half * edge));
                    const lit = face.map((v, a) => v + across[a] * edge * 0.75);
                    const ll = hypot(...lit) || 1;
                    normal.push(...lit.map((v) => v / ll));
                    color.push(...tone);
                }
                if (g > 0) {
                    const b = first + g * 2;
                    index.push(b - 2, b - 1, b, b - 1, b + 1, b);
                }
            }
        }
    }
    return { position: new Float32Array(position), normal: new Float32Array(normal), color: new Float32Array(color), index: new Uint32Array(index) };
}

// ---- The eyes ---------------------------------------------------------------------

/** One eye, a ball with its rings drawn round the way it looks (`gaze`, in
 *  the head's frame). NOBODY'S EYES (Steve, 2026-12-26: "a little less human
 *  and a little more possessed/demonic"). They had a small pupil in a pale
 *  ring, which was blue in this light. HERS ARE BLACK from lid to lid, like her
 *  mouth, and THE SMILE'S ARE WHITE, which can be seen in the dark: a little
 *  gray toward the lids, with a vein here and there, or it was a ball.
 *
 *  All that is on one is the flashlight, wet, and that is what says that it is
 *  an eye and that it is on whoever is holding one. */
function eyeball(centre, gaze, seed, ROUND = 40, white = false) {
    const RINGS = [0, 14, 28, 36, 48, 62, 80, 100, 130, 180];
    const black = linear(0x050404);
    const pale = linear(0xd2d0c8);
    const gray = linear(0x5e5a55);
    const up = abs(gaze[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const unit = (v) => { const l = hypot(...v) || 1; return v.map((c) => c / l); };
    const u = unit(cross(up, gaze));
    const v = cross(gaze, u);
    const position = [];
    const normal = [];
    const color = [];
    const index = [];
    RINGS.forEach((deg, r) => {
        for (let k = 0; k < ROUND; k++) {
            const a = k / ROUND * PI * 2;
            const s = sin(deg * DEG);
            const c = cos(deg * DEG);
            const n = [0, 1, 2].map((i) => gaze[i] * c + (u[i] * cos(a) + v[i] * sin(a)) * s);
            position.push(...n.map((w, i) => centre[i] + w * EYE.r));
            normal.push(...n);
            const vein = hash(k >> 1, seed, 7) > 0.72 ? 0.12 * smooth(30, 48, deg) : 0;
            const tone = white ? blend(pale, gray, smooth(44, 84, deg) * 0.75 + vein) : black;
            color.push(...tone);
            if (r > 0) {
                const b = r * ROUND + k;
                const next = r * ROUND + (k + 1) % ROUND;
                index.push(b - ROUND, b, next, b - ROUND, next, next - ROUND);
            }
        }
    });
    return { position: new Float32Array(position), normal: new Float32Array(normal), color: new Float32Array(color), index: new Uint32Array(index) };
}

// ---- All of it --------------------------------------------------------------------

/** A part moved out of the head's frame into the figure's. */
function placed(part, frame) {
    const position = new Float32Array(part.position.length);
    const normal = new Float32Array(part.normal.length);
    for (let v = 0; v < position.length; v += 3) {
        position.set(frame.from(part.position[v], part.position[v + 1], part.position[v + 2]), v);
        normal.set(frame.turnFrom(part.normal[v], part.normal[v + 1], part.normal[v + 2]), v);
    }
    return { ...part, position, normal };
}

/**
 * One of the three, whole: `{ parts, face, triangles }`. Each part is
 * `{ name, position, normal, color, index }`, and `name` says what it is
 * made of (strangerview.js): `skin`, `eyes`, `teeth`, `cloth`, `hair` or
 * `dark`.
 * `face` is where the middle of its face is. `fine` is how closely it is
 * cut, in meters a cell at its face. `hair` thins its hair out: `strands` to
 * a lock, the `step` along each, and how `thick` one is. `small` is how much
 * more coarsely its teeth and its eyes are cut than they might be. `only` is `head`
 * (with its hair) or `body`, for one body with more than one head.
 */
export function strangerOf(kind, { fine = 0.0026, hair = {}, small = 1, only = null } = {}) {
    const K = kindOf(kind);
    const frame = headFrame(kind);
    const M = K.mouth;
    const parts = [];
    const skin = linear(0xa99c8e);
    const bruise = linear(0x4a3436);
    const lip = linear(0x5e4242);
    const earth = linear(0x241c16);
    const scalp = linear(0x0d0a09);
    const blood = linear(0x140a09);
    const mottle = (p) => 1 + 0.2 * rough(p[0] * 28, p[1] * 28, p[2] * 28) + 0.1 * noise(p[0] * 210, p[1] * 210, p[2] * 210);

    const head = headField(kind);
    const drop = M.open > 0.02 ? 0.036 : 0;
    if (only !== 'body') {
        parts.push({
            name: 'skin',
            ...placed(painted(sculpt(head, { min: [-0.088, -0.19, -0.115], max: [0.088, 0.134, 0.122], cell: fine }), head, 0.022, (p, n, open) => {
                const [x, y, z] = p;
                const ax = abs(x);
                let tone = skin.map((c) => c * mottle(p));
                // Dark round the eyes, and down from them.
                const socket = hypot((ax - 0.031) / 1.25, y - 0.004);
                tone = blend(tone, bruise, (K.eyes === null ? 0.5 : 0.85) * smooth(0.027, 0.01, socket) * smooth(0.03, 0.05, z));
                const { mid, gap, t } = lipsAt(x, M);
                const off = abs(y - mid) - gap;
                if (z > 0.035) {
                    tone = blend(tone, lip, 0.85 * smooth(0.0085, 0.0045, off) * smooth(1.08, 0.94, abs(x) / M.wide));
                    // What has dried at the corners of its mouth and run from it.
                    const run = noise(x * 170, 3, K.seed) * 0.5 + 0.5;
                    tone = blend(tone, blood, 0.75 * smooth(0.52, 0.8, run) * smooth(1.25, 0.8, t) * smooth(-0.135 - drop, -0.07, y) * smooth(mid + 0.002, mid - 0.006, y));
                    // And from where its eyes were.
                    if (K.eyes === null) {
                        const tear = bump(ax - 0.031 - 0.0025 * noise(y * 45, 2, x > 0 ? 1 : 5), 0.0032) * smooth(0.012, -0.004, y) * smooth(-0.088, -0.02, y);
                        tone = blend(tone, blood, 0.6 * tear);
                    }
                }
                if (M.open > 0.004 && z > 0 && abs(x) < M.wide) tone = blend(tone, linear(0x060303), smooth(0.0005, -0.002, off));
                // Veins at the temples and down the neck.
                const vein = 1 - abs(noise(x * 48 + 9, y * 34, z * 48));
                tone = blend(tone, bruise, 0.4 * smooth(0.94, 0.995, vein) * (smooth(0.035, 0.055, ax) + smooth(-0.1, -0.13, y)));
                // Nothing of its scalp is bare but where its hair is thin.
                const crown = smooth(0.062, 0.082, y + (z < 0.02 ? (0.02 - z) * 1.6 : 0) + 0.006 * noise(x * 90, y * 90, z * 90));
                tone = blend(tone, scalp, crown * (K.hair.locks > 100 ? 1 : 0.82));
                return tone.map((c) => c * mix(0.12, 1, open ** 1.35));
            }), frame)
        });

        if (K.eyes !== null) {
            // THEY LOOK AT WHOEVER IS LOOKING, whichever way its head is.
            for (const side of [1, -1]) {
                const gaze = frame.turnInto(0, -0.05, 1);
                const l = hypot(...gaze);
                parts.push({ name: 'eyes', ...placed(eyeball([EYE.x * side, EYE.y, EYE.z], gaze.map((v) => v / l), side + 4, nearest(40 / small), K.white), frame) });
            }
        }
        if (M.open > 0.004) {
            // THE INSIDE OF A MOUTH IS NOTHING AT ALL. It was the back of the
            // hole, painted black, and wet: a flashlight found a wall in there.
            const { mid } = lipsAt(0, M);
            const deep = (x, y, z) => ellipsoid(x, y, z, 0, mid + M.lift * 0.4, 0.03, M.wide * 1.02, M.open + 0.008 + M.lift * 0.4, M.teeth ? 0.034 : 0.031);
            parts.push({ name: 'dark', ...placed(painted(sculpt(deep, { min: [-0.05, -0.13, -0.012], max: [0.05, -0.01, 0.075], cell: 0.004 * sqrt(small) }), deep, 0.01, () => [0, 0, 0]), frame) });
        }
        if (M.teeth) {
            const teeth = teethField(kind);
            const ivory = linear(0xb3aa94);
            const root = linear(0x3d2a1c);
            parts.push({
                name: 'teeth',
                ...placed(painted(sculpt(teeth, { min: [-0.056, M.bite ? -0.116 : -0.086, 0.012], max: [0.056, -0.026, 0.09], cell: least(0.0011, fine * 0.42) * small }), teeth, 0.004, (p, n, open) => {
                    const { mid: middle, gap } = lipsAt(p[0], M);
                    const mid = M.bite ? middle + (p[1] > middle ? 1 : -1) * most(0, gap - 0.0092) : middle;
                    return blend(ivory, root, smooth(0.004, 0.011, abs(p[1] - mid)) * 0.8 + 0.2 * noise(p[0] * 160, p[1] * 90, 1)).map((c) => c * mix(0.25, 1, open) * mix(1, 0.45, smooth(0.02, 0.047, abs(p[0]))));
                }), frame)
            });
        }

    }

    const B = K.build;
    const gown = B ? shirtField(kind) : gownField(kind);
    const throat = B ? throatField(kind) : null;
    const paintLimb = (field, tips) => (p, n, open) => {
        let tone = skin.map((c) => c * 0.92 * mottle(p));
        const vein = 1 - abs(noise(p[0] * 55, p[1] * 26, p[2] * 55));
        tone = blend(tone, bruise, 0.35 * smooth(0.93, 0.995, vein));
        tone = blend(tone, earth, tips(p));
        return tone.map((c) => c * mix(0.2, 1, open));
    };
    if (B && only !== 'head') {
        const size = sizeOf(B);
        const cut = fine * sqrt(size);
        const { wrist, elbow, shoulder } = B.arm;
        const wide = wrist[0] + 0.12;
        const deep = B.chest[5] + 0.09;
        const sewn = (field, dry, box, more = {}) => {
            const [clean, wet] = [linear(dry), linear(K.gown.wet)];
            parts.push({
                name: 'cloth', ...more,
                ...painted(sculpt(field, { ...box, cell: cut * 4.7 }), field, 0.05 * size, (p, n, open) => {
                    const [x, y, z] = p.map((v) => v / size);
                    const soaked = smooth(0.8, 0.1, y) * 0.9 + 0.75 * rough(x * 6 + K.seed, y * 3.4, z * 6);
                    const spill = smooth(-0.05, 0.3, noise(x * 13, y * 4, K.seed)) * smooth(0.98, 1.3, y) * smooth(0.15, 0.05, abs(x)) * smooth(0.02, 0.06, z);
                    return blend(clean, wet, clamp(soaked, 0, 1) * 0.92 + spill * 0.6).map((c) => c * (1 + 0.1 * noise(x * 160, y * 160, z * 160)) * mix(0.2, 1, open));
                })
            });
        };
        sewn(shirtField(kind, { arms: false }), K.gown.dry, { min: [-wide, B.shirt - 0.08, -deep], max: [wide, B.neck[1] + 0.05, deep] });
        // (Each sleeve goes with its arm.)
        const end = B.sleeve >= 1 ? wrist[1] : mix(shoulder[1], elbow[1], B.sleeve * 1.5);
        for (const side of [1, -1]) {
            const [near, far] = [mix(B.trap[0][0], shoulder[0], 0.4) - B.trap[2] - 0.03, wide];
            sewn(shirtField(kind, { only: side }), K.gown.dry, {
                min: [side > 0 ? near : -far, end - 0.05, -0.15], max: [side > 0 ? far : -near, B.trap[0][1] + B.trap[2] + 0.03, 0.15]
            }, { arm: side });
        }
        sewn(trouserField(kind), K.gown.legs, { min: [-0.3, B.cuff - 0.06, -0.2], max: [0.3, B.hips[1] + 0.09, 0.2] }, { legs: true });
        // (Its feet are black with earth, and are one piece with its trousers.)
        const feet = builtFeet(kind);
        parts.push({
            name: 'cloth', legs: true,
            ...painted(sculpt(feet, { min: [-0.26, -0.02, -0.12], max: [0.26, B.cuff + 0.14, 0.26 * B.foot], cell: cut * 3.6 }), feet, 0.025,
                paintLimb(feet, (p) => 0.95 * smooth(0.34, 0.06, p[1] / size + 0.06 * noise(p[0] * 26, p[1] * 14, p[2] * 26))))
        });
        const high = B.sleeve >= 1 ? wrist[1] + 0.07 : elbow[1] + 0.2;
        for (const side of [1, -1]) {
            const arm = builtArm(kind, side);
            parts.push({
                name: 'skin', arm: side,
                ...painted(sculpt(arm, {
                    min: [side > 0 ? shoulder[0] - 0.1 : -wide, wrist[1] - 0.2 * B.hand, -0.16], max: [side > 0 ? wide : 0.1 - shoulder[0], high, 0.19], cell: cut * 2
                }), arm, 0.025, paintLimb(arm, (p) => 0.85 * smooth(wrist[1] - 0.09 * B.hand, wrist[1] - 0.17 * B.hand, p[1] + 0.012 * noise(p[0] * 90, p[1] * 90, p[2] * 90))))
            });
        }
        parts.push({
            name: 'skin',
            ...painted(sculpt(throat, { min: [-wide * 0.8, B.chest[1] - 0.06, -deep], max: [wide * 0.8, B.neck[1] + 0.03, deep], cell: cut * 3 }), throat, 0.03, paintLimb(throat, () => 0))
        });
    } else if (only !== 'head') {
        const dry = linear(K.gown.dry);
        const wet = linear(K.gown.wet);
        const sewn = (field, box, more = {}) => parts.push({
            name: 'cloth', ...more,
            ...painted(sculpt(field, { ...box, cell: fine * 4.2 }), gown, 0.05, (p, n, open) => {
                const [x, y, z] = p;
                const soaked = smooth(1.12, 0.4, y) * 0.95 + 0.75 * rough(x * 6 + K.seed, y * 3.4, z * 6);
                const spill = smooth(-0.05, 0.3, noise(x * 13, y * 4, K.seed)) * smooth(0.98, 1.36, y) * smooth(0.13, 0.05, abs(x)) * smooth(0.02, 0.06, z);
                return blend(dry, wet, clamp(soaked, 0, 1) * 0.92 + spill * 0.6).map((c) => c * (1 + 0.1 * noise(x * 160, y * 160, z * 160)) * mix(0.2, 1, open));
            })
        });

        sewn(gownField(kind, { arms: false }), { min: [-0.33, 0.24, -0.27], max: [0.33, 1.5, 0.27] });
        if (!K.gown.bare) for (const side of [1, -1]) {
            sewn((x, y, z) => sleeveAt(x * side, x, y, z), { min: [side > 0 ? 0.08 : -0.3, 0.8, -0.1], max: [side > 0 ? 0.3 : -0.08, 1.47, 0.1] }, { arm: side });
        }

        for (const side of [1, -1]) {
            const hand = handField(side);
            const [wx, wy, wz] = ARM.wrist;
            const high = K.gown.bare ? 1.36 : wy + 0.07;
            // (Dirt under its nails, and up its fingers.)
            const dirty = paintLimb(hand, (p) => 0.85 * smooth(wy - 0.11, wy - 0.17, p[1] + 0.012 * noise(p[0] * 90, p[1] * 90, p[2] * 90)));
            parts.push({
                name: 'skin', arm: side,
                ...painted(sculpt(hand, {
                    min: [side > 0 ? wx - 0.1 : -wx - 0.055, wy - 0.2, wz - 0.085], max: [side > 0 ? wx + 0.055 : -wx + 0.1, high, wz + 0.09], cell: fine * (K.gown.bare ? 1.5 : 1.25)
                }), hand, 0.014, dirty)
            });
        }
        const chest = chestField();
        parts.push({
            name: 'skin',
            ...painted(sculpt(chest, { min: [-0.15, 1.3, -0.1], max: [0.15, 1.47, 0.1], cell: fine * 1.6 }), chest, 0.03, paintLimb(chest, () => 0))
        });
        const legs = legField();
        parts.push({
            name: 'skin', legs: true,
            ...painted(sculpt(legs, { min: [-0.16, -0.02, -0.1], max: [0.16, 0.5, 0.17], cell: fine * 3 }), legs, 0.02,
                paintLimb(legs, (p) => 0.95 * smooth(0.34, 0.06, p[1] + 0.06 * noise(p[0] * 26, p[1] * 14, p[2] * 26))))
        });

    }

    // Hair lies on the head and on the shoulders.
    const solid = (x, y, z) => {
        const q = frame.into(x, y, z);
        if (B) return least(head(q[0], q[1], q[2]) * B.head, gown(x, y, z), y < B.neck[1] + 0.02 ? throat(x, y, z) : 1);
        return least(y > 1.3 ? head(q[0], q[1], q[2]) : 1, y < 1.55 ? gown(x, y, z) : 1);
    };
    if (only !== 'body') parts.push({ name: 'hair', ...growHair(kind, solid, frame, hair) });

    return {
        parts, face: frame.from(0, -0.022, 0.08),
        triangles: parts.reduce((sum, part) => sum + part.index.length / 3, 0)
    };
}
