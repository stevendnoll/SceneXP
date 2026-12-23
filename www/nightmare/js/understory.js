// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * understory.js - what grows under the trees, and the leaves that have not
 * come down off them, as plain arrays (Steve, 2026-12-22: "bushes/shrubs in
 * the tree line", and "some dead leaves on the tree branches that blow in
 * the wind").
 *
 * PURE. No three.js and no DOM: woodsview.js draws these, in the same wind
 * as the trees.
 *
 * NONE OF IT IS ANY PART OF THE RULE OF LIGHT, so none of it may ever come
 * between one of them and the flashlight. The bushes are all farther out
 * than any of them ever goes (`woods.shrubs.from` against `watch`, held by
 * tests/nightmare-understory). The leaves are up in the branches, or no
 * bigger than a hand on a stub.
 *
 * A PHONE IS NEAR ITS BUDGET, so a bush is one flat picture of a bush,
 * turned to a seat that never moves, and a leaf is two triangles. All the
 * bushes are one draw and all the leaves are another.
 */

import { seeded, pointAt, standable } from './woods.min.js';
import { linearOf } from './horizon.min.js';

const TURN = Math.PI * 2;
const mix = (a, b, k) => a + (b - a) * k;
const between = ([least, most], k) => mix(least, most, k);
const unit = (v) => {
    const length = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / length, v[1] / length, v[2] / length];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// ---- The undergrowth ------------------------------------------------------------

/** What there is to choose from, in the order of the config's `often`. */
export const KINDS = Object.freeze(['thicket', 'beech', 'bracken', 'bramble']);

/** How tall each kind stands, as a share of what was drawn for it. */
const STATURE = [0.95, 1.05, 0.8, 0.85];

/**
 * Where the bushes are: `count` of them, or as many as fit, each `{ x, z,
 * tall, wide, kind, flip, shade }`. `S` is the config's `woods.shrubs` and
 * `woods` woods.js `buildWoods`'s.
 */
export function shrubSpots(S, woods, count = S.count) {
    const random = seeded(S.seed);
    const out = [];
    const trunks = woods.trunks.filter((t) => Math.hypot(t.x, t.z) > S.from - S.beside[1]);
    const all = S.often.reduce((sum, n) => sum + n, 0);
    for (let attempt = 0; attempt < count * 40 && out.length < count; attempt++) {
        let spot;
        // (Every number is drawn before the place is judged, so one that
        // does not fit costs the same as one that does.)
        const [a, b, c, d, e, f, g] = [random(), random(), random(), random(), random(), random(), random()];
        if (a < S.gathered && trunks.length) {
            const trunk = trunks[Math.floor(b * trunks.length)];
            const off = trunk.radius + between(S.beside, c);
            spot = { x: trunk.x + Math.cos(d * TURN) * off, z: trunk.z + Math.sin(d * TURN) * off };
        } else {
            // As many to the acre far out as near.
            spot = pointAt(b * TURN, Math.sqrt(mix(S.from ** 2, S.to ** 2, c)));
        }
        const range = Math.hypot(spot.x, spot.z);
        if (range < S.from || range > S.to || !standable(spot.x, spot.z, woods, 0.2)) continue;
        if (out.some((other) => Math.hypot(other.x - spot.x, other.z - spot.z) < S.apart)) continue;
        let pick = e * all;
        let kind = 0;
        while (kind < S.often.length - 1 && pick >= S.often[kind]) {
            pick -= S.often[kind];
            kind += 1;
        }
        const tall = between(S.tall, f) * STATURE[kind];
        out.push({ ...spot, tall, wide: between(S.tall, f) * S.wide * (0.85 + g * 0.3), kind, flip: g < 0.5, shade: 0.75 + d * 0.35 });
    }
    return out;
}

/**
 * The four kinds, painted side by side: `texels` square each, as RGBA bytes,
 * the first row the ground. Where nothing is painted the alpha is 0, and the
 * color is still a twig's, so the edge of a twig is not a dark line.
 */
export function shrubPixels(S) {
    const side = S.texels;
    const wide = side * KINDS.length;
    const data = new Uint8Array(wide * side * 4);
    const rgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
    const twig = rgb(S.twig);
    for (let i = 0; i < data.length; i += 4) data.set([twig[0] * 0.8, twig[1] * 0.8, twig[2] * 0.8, 0], i);

    KINDS.forEach((kind, k) => {
        const random = seeded(S.seed + 131 * (k + 1));
        // Clear all the way round but at the ground, so no kind bleeds
        // into the one beside it.
        const put = (x, y, color, tone) => {
            const [i, j] = [Math.round(x * side), Math.round(y * side)];
            if (i < 2 || i > side - 3 || j < 0 || j > side - 3) return;
            data.set([color[0] * tone, color[1] * tone, color[2] * tone, 255].map((v) => Math.min(255, v)), (j * wide + k * side + i) * 4);
        };
        /** A stem from (x, y), `lean` off straight up, that bows over by
         *  `bow` along its length. `each` is told where it has got to. */
        const stem = (x, y, lean, length, girth, bow, color, tone, each = null) => {
            const steps = Math.max(2, Math.ceil(length * side * 1.3));
            let [px, py, way] = [x, y, lean];
            for (let i = 0; i <= steps; i++) {
                const t = i / steps;
                const half = Math.max(0.5, girth * (1 - 0.75 * t) * side / 2);
                for (let w = -half; w < half; w += 1) put(px + (w + 0.5) / side * Math.cos(way), py - (w + 0.5) / side * Math.sin(way), color, tone * (0.85 + random() * 0.25));
                if (each) each(px, py, t, way);
                px += Math.sin(way) * length / steps;
                py += Math.cos(way) * length / steps;
                way += bow / steps;
            }
            return [px, py, way];
        };
        /** A leaf: a small blot, longer than it is wide, hanging. */
        const leaf = (x, y, size, color, tone) => {
            const tip = random() * TURN;
            const reach = Math.max(1, size * side);
            for (let i = 0; i <= reach; i++) {
                const wideHere = Math.sin((i + 0.6) / (reach + 1.2) * Math.PI) * reach * 0.32;
                for (let w = -wideHere; w <= wideHere; w += 0.7) {
                    put(x + (Math.cos(tip) * i * 0.5 + Math.sin(tip) * w) / side, y + (-Math.abs(Math.sin(tip)) * i - 0.35 * i + Math.cos(tip) * w) / side, color, tone);
                }
            }
        };
        const pick = (list) => rgb(list[Math.floor(random() * list.length)]);
        const forked = (x, y, lean, length, girth, forks, each) => {
            const [tx, ty, way] = stem(x, y, lean, length, girth, (random() - 0.5) * 0.5, twig, 0.7 + random() * 0.4, each);
            if (forks <= 0) return;
            const count = random() < 0.4 ? 3 : 2;
            for (let i = 0; i < count; i++) forked(tx, ty, way * 0.75 + (i / (count - 1) - 0.5) * (0.7 + random() * 0.5), length * (0.6 + random() * 0.25), girth * 0.62, forks - 1, each);
        };
        if (kind === 'thicket') {
            // Bare stems, fanning out from the ground, a leaf here and
            // there. The outer ones are shorter: a mound, and not a basket.
            for (let i = 0; i < 17; i++) {
                const out = (i / 16 - 0.5) * 2;
                const long = (0.19 + random() * 0.13) * (1 - 0.42 * out * out);
                forked(0.5 + out * 0.13, 0, out * 0.66 + (random() - 0.5) * 0.3, long, 0.017, 3,
                    (x, y, t) => { if (t > 0.7 && random() < 0.014) leaf(x, y, 0.035, pick(S.leaf), 0.8 + random() * 0.3); });
            }
        } else if (kind === 'beech') {
            // A young beech keeps its dead leaves all winter, pale and dry.
            const shed = (x, y, t) => {
                if (random() < 0.11 && y > 0.14) leaf(x + (random() - 0.5) * 0.05, y + (random() - 0.5) * 0.04, 0.045 + random() * 0.025, pick(S.leaf), 0.55 + t * 0.2 + random() * 0.4);
            };
            for (const [x, lean] of [[0.47, -0.12], [0.53, 0.14]]) {
                stem(x, 0, lean, 0.8, 0.028, -lean * 0.8, twig, 0.8, (px, py, t, way) => {
                    if (t < 0.14 || random() > 0.13) return;
                    const aside = random() < 0.5 ? -1 : 1;
                    forked(px, py, way + aside * (0.75 + random() * 0.5), 0.21 * (1.15 - t * 0.75), 0.011, 1, shed);
                });
            }
        } else if (kind === 'bracken') {
            // Dead fronds, each going its own way, over at the ends, and
            // some of them broken down across the rest.
            for (let i = 0; i < 24; i++) {
                const out = (random() + random() - 1) * 1.25;
                const color = pick(S.bracken);
                const tone = 0.5 + (i / 23) * 0.5 + random() * 0.25;
                const long = 0.34 + random() * 0.3;
                stem(0.5 + out * 0.1, 0, out * 0.75, long, 0.012, (out < 0 ? -1 : 1) * (0.5 + random() * 1.3), color, tone, (x, y, t, way) => {
                    if (t < 0.22) return;
                    // Its leaflets: longest a third of the way up it, and
                    // nothing at its tip.
                    const reach = 0.062 * (1 - t) ** 0.7 * Math.min(1, (t - 0.2) * 6) + 0.006;
                    for (const aside of [-1, 1]) if (random() < 0.4) stem(x, y, way + aside * 1.05, reach, 0.009, aside * 0.4, color, tone * (0.75 + random() * 0.45));
                });
            }
        } else {
            // A mound of canes, thick with small dark leaves.
            for (let i = 0; i < 34; i++) {
                const out = (random() - 0.5) * 2;
                const color = pick(S.bramble);
                stem(0.5 + out * 0.2, 0, out * 0.35 + (random() - 0.5) * 0.6, 0.3 + random() * 0.26 * (1.3 - Math.abs(out)), 0.011, (random() < 0.5 ? -1 : 1) * (0.9 + random() * 1.3), twig, 0.65, (x, y) => {
                    if (random() < 0.24) leaf(x + (random() - 0.5) * 0.03, y + 0.015, 0.03 + random() * 0.025, color, 0.7 + random() * 0.6);
                });
            }
        }
    });
    return data;
}

/**
 * The bushes as one mesh, each a flat piece standing square to the seat:
 * `{ position, normal, uv, color, bend, root, index, triangles }`. `bend` is
 * how much of the wind a corner takes, nothing at the ground, and `root`
 * where the bush stands, which is what puts it out of step with the next.
 */
export function shrubArrays(spots, S) {
    const n = spots.length;
    const position = new Float32Array(n * 12);
    const normal = new Float32Array(n * 12);
    const uv = new Float32Array(n * 8);
    const color = new Float32Array(n * 12);
    const bend = new Float32Array(n * 4);
    const root = new Float32Array(n * 8);
    const index = [];
    spots.forEach((spot, i) => {
        const range = Math.hypot(spot.x, spot.z) || 1;
        const out = [spot.x / range, 0, spot.z / range];
        // To the right, for somebody looking out at it.
        const right = [-out[2], 0, out[0]];
        const lit = unit([-out[0], 0.55, -out[2]]);
        for (let c = 0; c < 4; c++) {
            const aside = c % 2 ? 0.5 : -0.5;
            const top = c > 1 ? 1 : 0;
            const v = i * 4 + c;
            position.set([spot.x + right[0] * aside * spot.wide, top * spot.tall - 0.04, spot.z + right[2] * aside * spot.wide], v * 3);
            normal.set(lit, v * 3);
            const across = spot.flip ? 0.5 - aside : 0.5 + aside;
            uv.set([(spot.kind + across) / KINDS.length, top], v * 2);
            color.set([spot.shade, spot.shade, spot.shade], v * 3);
            bend[v] = top * S.bend;
            root.set([spot.x, spot.z], v * 2);
        }
        index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
    });
    return { position, normal, uv, color, bend, root, index, triangles: index.length / 3 };
}

// ---- The leaves that have not come down -------------------------------------------

/**
 * The leaves on the near trees as one mesh, `count` of them: `{ position,
 * normal, color, bend, root, flap, phase, index, triangles, kept }`.
 *
 * `trees` is the config's bare trees (woods.js `treeOf`), one to a variant,
 * `woods` where they stand, and `bendOf(y, fork)` how much of the wind a
 * height takes: THE LIMB'S OWN, so a leaf goes with the twig it is on.
 *
 *   root    where its tree stands: every leaf of a tree swings with it
 *   flap    how far each corner goes to one side as the leaf turns about
 *           its stalk, in meters, with a flutter of one: nothing at the
 *           stalk and the most at the tip
 *   phase   where in its turning it is
 *   kept    how many each near trunk has, for the tests
 */
export function leafArrays(config, woods, trees, bendOf, count = config.woods.foliage.count) {
    const F = config.woods.foliage;
    const reference = config.woods.tree.reference;
    const random = seeded(F.seed);
    const near = woods.trunks.filter((t) => t.near);
    // Uneven: a tree that has kept a good many beside one that has none.
    const share = near.map(() => random() ** F.held);
    const total = share.reduce((sum, v) => sum + v, 0) || 1;
    const twigs = trees.map((tree) => tree.segments.filter((s) => !s.stub && s.depth >= 3));
    const stubs = trees.map((tree) => tree.segments.filter((s) => s.stub));
    const tones = F.colors.map(linearOf);
    const kept = [];
    const position = [];
    const normal = [];
    const color = [];
    const bend = [];
    const root = [];
    const flap = [];
    const phase = [];
    const index = [];
    near.forEach((trunk, t) => {
        // (Counted as they go, so rounding never loses or adds any.)
        const before = share.slice(0, t).reduce((sum, v) => sum + v, 0);
        const mine = Math.round((before + share[t]) / total * count) - Math.round(before / total * count);
        kept.push(mine);
        const tree = trees[trunk.variant];
        const girth = trunk.radius / reference.radius * reference.height;
        const [c, s] = [Math.cos(trunk.turn), Math.sin(trunk.turn)];
        /** A place on the bare tree, in the woods. */
        const placed = (p) => {
            const [x, z] = [p[0] * girth, p[2] * girth];
            return [x * c + z * s + trunk.x, p[1] * trunk.height, -x * s + z * c + trunk.z];
        };
        for (let i = 0; i < mine; i++) {
            const from = random() < F.stubs && stubs[trunk.variant].length ? stubs[trunk.variant] : twigs[trunk.variant];
            const limb = from[Math.floor(random() * from.length)];
            // Toward the end of it, where leaves are.
            const along = limb.stub ? 0.6 + random() * 0.4 : random() ** 0.6;
            const on = limb.from.map((v, k) => mix(v, limb.to[k], along));
            const stalk = placed(on);
            const taken = bendOf(on[1], tree.fork);
            const size = between(F.size, random());
            // It hangs, more or less.
            const down = unit([(random() - 0.5) * 1.5, -1, (random() - 0.5) * 1.5]);
            const spin = random() * TURN;
            const level = [Math.cos(spin), 0, Math.sin(spin)];
            const side = unit(cross(down, level));
            const face = cross(side, down);
            const tone = tones[Math.floor(random() * tones.length)];
            const shade = 0.7 + random() * 0.5;
            const turn = random() * TURN;
            const base = position.length / 3;
            const half = size * F.wide / 2;
            for (const [reach, aside, weight, tilt] of [[0, 0, 0, 0], [0.45, half, 0.5, 0.5], [0.45, -half, 0.5, -0.5], [1, 0, 1, 0]]) {
                // A little folded down its middle.
                const fold = aside ? size * 0.09 : 0;
                for (let k = 0; k < 3; k++) {
                    position.push(stalk[k] + down[k] * reach * size + side[k] * aside + face[k] * fold);
                    flap.push((face[k] + side[k] * 0.35) * size * weight);
                    color.push(tone[k] * shade);
                }
                normal.push(...unit([face[0] + side[0] * tilt, face[1] + side[1] * tilt, face[2] + side[2] * tilt]));
                bend.push(taken);
                root.push(trunk.x, trunk.z);
                phase.push(turn);
            }
            index.push(base, base + 1, base + 3, base, base + 3, base + 2);
        }
    });
    return {
        position: Float32Array.from(position), normal: Float32Array.from(normal), color: Float32Array.from(color),
        bend: Float32Array.from(bend), root: Float32Array.from(root), flap: Float32Array.from(flap), phase: Float32Array.from(phase),
        index, triangles: index.length / 3, kept
    };
}
