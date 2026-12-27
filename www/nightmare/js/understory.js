// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * understory.js - the leaves that have not come down off the trees, as plain
 * arrays (Steve, 2026-12-22: "some dead leaves on the tree branches that blow
 * in the wind").
 *
 * PURE. No three.js and no DOM: woodsview.js draws them, in the same wind as
 * the trees.
 *
 * NONE OF THEM IS ANY PART OF THE RULE OF LIGHT, so none may ever come between
 * one of the figures and the flashlight. They are up in the branches, or no
 * bigger than a hand on a stub.
 *
 * A PHONE IS NEAR ITS BUDGET, so a leaf is two triangles, and all of them are
 * one draw.
 */

import { seeded } from './woods.min.js';
import { rgbOf } from './camp.min.js';

const TURN = Math.PI * 2;
const mix = (a, b, k) => a + (b - a) * k;
const between = ([least, most], k) => mix(least, most, k);
const unit = (v) => {
    const length = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / length, v[1] / length, v[2] / length];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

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
    const tones = F.colors.map(rgbOf);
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
