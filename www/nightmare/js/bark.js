// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * bark.js - what a trunk is covered in (Steve, 2026-12-24: "could we add
 * some bark to the trees so they look a little more realistic?"). PURE:
 * a picture painted in code, and how it is laid on a tree.
 *
 * LONG RIDGES THAT WEAVE UP THE TRUNK and run into each other, with dark
 * furrows between them, smaller ones on their backs, a grain up and down
 * all of it, a crack across here and there, and a little lichen. (The first
 * was plates with a line round each, and it was a crocodile.) The picture
 * meets itself on every side, so it can go round a trunk and up it any
 * number of times.
 *
 * IT COSTS NO TRIANGLE. And it takes no light from the trees: it is painted
 * from dark to white, and the material is made brighter by as much as the
 * picture is darker than white (`meanOf`), so from across the camp a trunk
 * is the color it always was.
 */
import { seeded } from './woods.min.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, v) => { const k = clamp01((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toBytes = (v) => Math.round(255 * clamp01(v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));

/** Soft noise that meets itself: `across` by `up` lumps of it to the
 *  picture, 0 to 1. */
function lumps(random, across, up) {
    const grid = Float32Array.from({ length: across * up }, () => random());
    return (u, v) => {
        const [x, y] = [u * across, v * up];
        const [i, j] = [Math.floor(x), Math.floor(y)];
        const [a, b] = [smooth(0, 1, x - i), smooth(0, 1, y - j)];
        const at = (p, q) => grid[(((q % up) + up) % up) * across + (((p % across) + across) % across)];
        return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
    };
}

/** The picture, `wide` by `tall`, as RGBA bytes. `G` is the config's
 *  `woods.grain`. The same every time for the same seed. */
export function barkPixels(G, [wide, tall]) {
    const random = seeded(G.seed);
    const [across, up] = G.ridges;
    const big = lumps(random, across, up);
    const small = lumps(random, across * 2 + 1, up * 2 + 1);
    const [stray, fine, streak] = [lumps(random, 5, 6), lumps(random, 64, 40), lumps(random, 72, 7)];
    const [split, moss, tone] = [lumps(random, 9, 46), lumps(random, 3, 4), lumps(random, 4, 3)];
    const data = new Uint8Array(wide * tall * 4);
    for (let y = 0; y < tall; y++) {
        for (let x = 0; x < wide; x++) {
            const [u, v] = [x / wide, y / tall];
            // Nothing in it is straight.
            const bent = u + (stray(u, v) - 0.5) * G.bend + (fine(u, v) - 0.5) * 0.012;
            // A FURROW IS WHERE THE NOISE CROSSES ITS OWN MIDDLE: a line
            // that wanders, forks and closes on itself, as they do.
            const ridge = smooth(0, G.wide, Math.abs(big(bent, v) * 2 - 1));
            const back = smooth(0, 0.6, Math.abs(small(bent, v) * 2 - 1));
            const broken = 1 - 0.6 * smooth(0.66, 0.86, split(bent + (small(u, v) - 0.5) * 0.05, v + (small(v, u) - 0.5) * 0.03)) * ridge;
            const height = (0.45 * ridge + 0.55 * ridge * back) * broken;
            const grain = 0.7 + 0.42 * streak(bent, v) * 0.7 + 0.3 * (fine(u, v) - 0.5);
            const light = (G.crack + (1 - G.crack) * height) * grain * (0.78 + 0.3 * tone(u, v));
            const lichen = G.lichen * smooth(0.6, 0.85, moss(u, v)) * smooth(0.4, 0.9, height) * smooth(0.35, 0.7, fine(u + 0.3, v));
            const o = (y * wide + x) * 4;
            // A furrow is browner than a ridge, which is nearly gray.
            data[o] = toBytes(light * (1 - lichen * 0.12));
            data[o + 1] = toBytes(light * (0.88 + 0.12 * height) * (1 + lichen * 0.08));
            data[o + 2] = toBytes(light * (0.74 + 0.24 * height) * (1 - lichen * 0.08));
            data[o + 3] = 255;
        }
    }
    return data;
}

/** How bright the picture is all told, 0 to 1, as light is added up. */
export function meanOf(data) {
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) sum += toLinear(data[i] / 255) + toLinear(data[i + 1] / 255) + toLinear(data[i + 2] / 255);
    return sum / (data.length / 4 * 3);
}

/**
 * How the picture lies on one piece of a tree: `{ round, open, foot, head }`.
 * `round` is how many times it goes round, `foot` and `head` where along it
 * the piece begins and ends. `open` says that the last corner of a ring is
 * not the first one over again: a twig has its picture folded, there and
 * back, and wants no corner more than it had. `tile` is the meters of bark
 * the picture is, across and up.
 */
export function layOf(s, order, { height, radius }, tile) {
    const girth = 2 * Math.PI * radius * Math.max(s.r0, s.r1);
    // THE TRUNK'S PIECES GO ON FROM EACH OTHER, by how high they are.
    if (s.depth === 0 && !s.stub) return { round: Math.max(1, Math.round(2 * Math.PI * radius / tile[0])), open: false, foot: s.from[1] * height / tile[1], head: s.to[1] * height / tile[1] };
    const long = Math.hypot(...[0, 1, 2].map((k) => s.to[k] - s.from[k])) * height;
    const open = s.stub || s.depth > 1;
    const round = open ? 0.5 : 1;
    // A thin limb's bark is finer, and never so fine that it is a buzz.
    const scale = Math.max(0.35, girth / tile[0]);
    const foot = (order * 0.37) % 1;
    return { round, open, foot, head: foot + long / (tile[1] * scale) };
}

/** Where across the picture corner `j` of a ring of `n` is. */
export function acrossOf(j, n, { round, open }) {
    return open ? round * Math.abs(2 * j / n - 1) : round * j / n;
}
