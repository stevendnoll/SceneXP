// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * bark.js - what a trunk is covered in (Steve, 2026-12-24: "could we add
 * some bark to the trees so they look a little more realistic?"). PURE:
 * a picture painted in code, and how it is laid on a tree.
 *
 * LONG BROKEN RIDGES, WITH DARK FURROWS BETWEEN THEM THAT FORK AND CLOSE,
 * as an old oak or an ash has it. Each ridge is a long lozenge, no two the
 * same height, frayed at its edges, split up and down by fine cracks and
 * across by a few short ones. (The first was plates with a line round each,
 * and was a crocodile. The second was soft lines that wandered, and was a
 * plank: "the tree bark patterns don't look quite right". What was wrong
 * with it was that nothing in it was sharp and nothing in it was deep.)
 *
 * IT IS LIT IN THE PICTURE. The furrows are dark because light does not get
 * down them, and each ridge has a bright side and a dull one, so that it
 * stands out from the trunk without a triangle more.
 *
 * AND IT TAKES NO LIGHT FROM THE TREES: the material is made brighter by as
 * much as the picture is darker than white (`meanOf`), so from across the
 * camp a trunk is the color it always was. The picture meets itself on every
 * side, so it can go round a trunk and up it any number of times.
 */
import { seeded } from './woods.min.js';

// (Asked for millions of times to a picture, and a name in here is found
// sooner than one on `Math`: in a test's sandbox, twenty times sooner.)
const { floor, abs, max, min, round } = Math;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, v) => { const k = clamp01((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const TO_BYTES = Uint8Array.from({ length: 4097 }, (_, i) => { const v = i / 4096; return round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); });
const toBytes = (v) => TO_BYTES[round(clamp01(v) * 4096)];

/** Soft noise that meets itself: `across` by `up` lumps of it to the
 *  picture, 0 to 1. */
function lumps(random, across, up) {
    const grid = Float32Array.from({ length: across * up }, () => random());
    // (Asked ten times for every dot of the picture, so it makes nothing.)
    return (u, v) => {
        const x = u * across;
        const y = v * up;
        const i = floor(x);
        const j = floor(y);
        let a = x - i;
        let b = y - j;
        a = a * a * (3 - 2 * a);
        b = b * b * (3 - 2 * b);
        const left = ((i % across) + across) % across;
        const right = left + 1 === across ? 0 : left + 1;
        const low = (((j % up) + up) % up) * across;
        const high = low + across === grid.length ? 0 : low + across;
        return (grid[low + left] * (1 - a) + grid[low + right] * a) * (1 - b) + (grid[high + left] * (1 - a) + grid[high + right] * a) * b;
    };
}

/** Where the ridges are: for a place in the picture, how far it is from the
 *  line between the two nearest of them (0 is on it), and which is nearest.
 *  They stand in columns, each half a ridge up from the last, and distance
 *  is counted across and up and not straight, which is what makes a ridge a
 *  lozenge with a point at each end. */
function ridges(random, across, up) {
    const spots = Float32Array.from({ length: across * up * 3 }, () => random());
    const found = { edge: 0, own: 0 };
    return (u, v) => {
        const x = u * across;
        const i = floor(x);
        let first = 9;
        let second = 9;
        let ax = 0;
        let ay = 0;
        let bx = 0;
        let by = 0;
        for (let p = i - 1; p <= i + 1; p++) {
            const column = ((p % across) + across) % across;
            const y = v * up + (column % 2) * 0.5;
            const j = floor(y);
            for (let q = j - 1; q <= j + 1; q++) {
                const o = ((((q % up) + up) % up) * across + column) * 3;
                const dx = x - p - 0.5 - (spots[o] - 0.5) * 0.6;
                const dy = y - q - 0.5 - (spots[o + 1] - 0.5) * 0.7;
                const far = abs(dx) * 1.2 + abs(dy);
                if (far < first) {
                    second = first;
                    bx = ax;
                    by = ay;
                    first = far;
                    ax = dx;
                    ay = dy;
                    found.own = spots[o + 2];
                } else if (far < second) {
                    second = far;
                    bx = dx;
                    by = dy;
                }
            }
        }
        // A furrow is as narrow over the end of a ridge as down its side,
        // though a ridge is five times as long as it is wide.
        const beside = abs(ax - bx);
        const above = abs(ay - by);
        found.edge = (second - first) * (beside + 4.5 * above) / (beside + above + 1e-6);
        return found;
    };
}

/** The picture, `wide` by `tall`, as RGBA bytes. `G` is the config's
 *  `woods.grain`. The same every time for the same seed. */
export function barkPixels(G, [wide, tall]) {
    const random = seeded(G.seed);
    const [across, up] = G.ridges;
    const ridge = ridges(random, across, up);
    const [stray, fray, rag] = [lumps(random, 5, 7), lumps(random, 29, 23), lumps(random, 97, 131)];
    const [deep, crack, check] = [lumps(random, 9, 11), lumps(random, 71, 13), lumps(random, 17, 91)];
    const [grit, moss, tone] = [lumps(random, 170, 26), lumps(random, 3, 4), lumps(random, 4, 3)];
    const flake = lumps(random, 37, 19);
    // HOW HIGH IT STANDS, all of it first: what is dark and what is bright
    // is a matter of what is next to it.
    const height = new Float32Array(wide * tall);
    for (let y = 0; y < tall; y++) {
        const v = y / tall;
        for (let x = 0; x < wide; x++) {
            const u = x / wide;
            // Nothing in it is straight, and every edge is torn.
            const torn = (fray(u, v) - 0.5) * G.fray + (rag(u, v) - 0.5) * G.fray * 0.8;
            const at = ridge(u + (stray(u, v) - 0.5) * G.bend + torn, v + (stray(v, u) - 0.5) * G.bend + torn * 0.7);
            // A furrow is wide here and narrow there, and in places it has
            // closed, and the two ridges are one.
            const open = 0.4 + 0.6 * smooth(0.22, 0.52, deep(u, v));
            const back = 1 - open * (1 - smooth(0.02, G.wide * (0.5 + open), at.edge));
            const split = smooth(0.6, 0.72, crack(u + torn, v)) * 0.4 + smooth(0.74, 0.82, check(u, v + torn)) * 0.34;
            // (A ridge's back has come away in flakes, and is all fibers.)
            const worn = smooth(0.47, 0.53, flake(u + torn, v + torn)) * 0.14;
            height[y * wide + x] = back * (0.66 + 0.26 * at.own + worn) * (1 - split) + (grit(u, v) - 0.5) * 0.24 * back;
        }
    }
    const data = new Uint8Array(wide * tall * 4);
    // (As steep on a phone's smaller picture as on the whole one.)
    const reach = max(1, round(wide / 256));
    const high = (x, y) => height[((y + tall) % tall) * wide + ((x + wide) % wide)];
    for (let y = 0; y < tall; y++) {
        const v = y / tall;
        for (let x = 0; x < wide; x++) {
            const u = x / wide;
            const h = height[y * wide + x];
            const slope = (h - high(x - reach, y)) + 0.6 * (h - high(x, y + reach));
            const lit = 1 + G.relief * max(-0.7, min(0.7, slope));
            const light = (G.crack + (1 - G.crack) * clamp01(h) ** 1.35) * lit * (0.8 + 0.28 * tone(u, v));
            const lichen = G.lichen * smooth(0.6, 0.85, moss(u, v)) * smooth(0.55, 0.9, h) * smooth(0.4, 0.7, fray(u + 0.3, v));
            const o = (y * wide + x) * 4;
            // A furrow is browner than a ridge, which is nearly gray.
            const gray = clamp01(h);
            data[o] = toBytes(light * (1 - lichen * 0.12));
            data[o + 1] = toBytes(light * (0.86 + 0.12 * gray) * (1 + lichen * 0.1));
            data[o + 2] = toBytes(light * (0.7 + 0.24 * gray) * (1 - lichen * 0.06));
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
