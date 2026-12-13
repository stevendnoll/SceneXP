// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The carved figure (www/nightmare/js/carving.js) and its triangles
 * (www/nightmare/js/watcherview.js figureArrays).
 *
 * A figure is never animated: it is only ever seen standing still, in one
 * pose or another. So what there is to hold is its shape (narrow, taller
 * than a person, cut in flat facets, standing on the ground), that each
 * pose is the pose it is named for, that a figure is itself from one pose
 * to the next, and that its triangles are a closed solid facing out, which
 * a single-sided material and a shadow pass both need and which no
 * flat-shaded still can show.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const K = await import('../www/nightmare/js/carving.js');
const V = await import('../www/nightmare/js/watcherview.js');

const F = C.figure;
const POSES = Object.keys(K.POSES);
const cutOf = (seed, name, leg = null) => K.piecesOf(seed, K.poseOf(name, leg), { height: F.height, cut: F.cut });
/** The box round some pieces: `{ min, max }`, each [x, y, z]. */
const boxOf = (pieces) => {
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (const piece of pieces) {
        for (const corner of piece.corners) {
            for (let k = 0; k < 3; k++) {
                min[k] = Math.min(min[k], corner[k]);
                max[k] = Math.max(max[k], corner[k]);
            }
        }
    }
    return { min, max };
};
const blockOf = (pieces, name) => pieces.filter((piece) => piece.block === name);
/** The lowest ring of a block: the end of an arm, the sole of a foot. */
const footOf = (pieces, name) => {
    const first = blockOf(pieces, name)[0];
    const ring = first.corners.slice(0, first.corners.length / 2);
    return [0, 1, 2].map((k) => ring.reduce((sum, c) => sum + c[k], 0) / ring.length);
};
const topOf = (pieces, name) => {
    const all = blockOf(pieces, name);
    const last = all[all.length - 1];
    const ring = last.corners.slice(last.corners.length / 2);
    return [0, 1, 2].map((k) => ring.reduce((sum, c) => sum + c[k], 0) / ring.length);
};

describe('the cut', () => {
    test('the same seed cuts the same figure, and another seed another', () => {
        expect(cutOf(1009, 'stand')).toEqual(cutOf(1009, 'stand'));
        expect(cutOf(1010, 'stand')).not.toEqual(cutOf(1009, 'stand'));
    });

    test('a figure is itself from one pose to the next', () => {
        // What a pose does not move is cut exactly as it was.
        const standing = cutOf(1009, 'stand');
        for (const name of ['tilt', 'lift', 'reach']) {
            const posed = cutOf(1009, name);
            expect(blockOf(posed, 'body')).toEqual(blockOf(standing, 'body'));
            expect(blockOf(posed, 'leg-left').map((p) => p.corners.length)).toEqual(blockOf(standing, 'leg-left').map((p) => p.corners.length));
        }
        // And the head keeps its own shape when it tilts: the same
        // distances between its corners.
        const span = (pieces) => {
            const head = blockOf(pieces, 'head')[1].corners;
            return head.map((a) => Math.hypot(a[0] - head[0][0], a[1] - head[0][1], a[2] - head[0][2]));
        };
        const a = span(standing);
        const b = span(cutOf(1009, 'tilt'));
        a.forEach((d, i) => expect(b[i]).toBeCloseTo(d, 9));
    });

    test('it is as tall as the config says, in every pose that stands straight', () => {
        for (const name of ['post', 'stand', 'lift']) {
            const { max } = boxOf(cutOf(1009, name));
            expect(max[1]).toBeGreaterThan(F.height * 0.95);
            expect(max[1]).toBeLessThan(F.height * 1.04);
        }
        // A figure of another height is this one scaled.
        const small = K.piecesOf(1009, K.poseOf('post'), { height: F.height / 2, cut: F.cut });
        expect(boxOf(small).max[1]).toBeCloseTo(boxOf(cutOf(1009, 'post')).max[1] / 2, 9);
    });

    test('TALL AND THIN (Steve, 2026-12-13: "taller, thinner"): nothing about it is a person\'s size', () => {
        const scale = F.height / K.DRAWN_HEIGHT;
        // Seated, the visitor's eye is below its hips: the legs are half of it.
        expect(K.JOINTS.hips.y * scale).toBeGreaterThan(C.seat.eyeHeight + 0.15);
        expect(K.JOINTS.hips.y / K.DRAWN_HEIGHT).toBeGreaterThan(0.5);
        for (const seed of [1009, 8928, 16847]) {
            const post = cutOf(seed, 'post');
            const { min, max } = boxOf(post);
            // Half again a tall person, and across the shoulders, arms and
            // all, under a sixth of that: a person is a quarter.
            expect(max[1]).toBeGreaterThan(2.55);
            expect(max[0] - min[0]).toBeLessThan(max[1] / 6);
            // The head is small up there: a long mask still, and well
            // under the fifth of the figure it was at 2.1 m.
            const head = boxOf(blockOf(post, 'head'));
            expect(head.max[1] - head.min[1]).toBeLessThan(max[1] / 5.5);
            // And the arms hang past the knee, which is half way up a leg.
            for (const arm of ['arm-left', 'arm-right']) expect(footOf(post, arm)[1]).toBeLessThan(K.JOINTS.legLeft.y * scale * 0.5);
        }
    });

    test('it stands on the ground and nothing of it is under the ground, in any pose or step', () => {
        for (const seed of [1009, 8928, 16847]) {
            for (const name of POSES) {
                for (const leg of [null, 'left', 'right']) {
                    const { min } = boxOf(cutOf(seed, name, leg));
                    expect(min[1]).toBe(0);
                }
            }
        }
    });

    test('as a post it fits inside the log it was cut from', () => {
        const { min, max } = boxOf(cutOf(1009, 'post'));
        expect(max[0] - min[0]).toBeLessThan(0.62);
        expect(max[2] - min[2]).toBeLessThan(0.45);
        // More than three and a half times as tall as it is wide.
        expect(max[1] / (max[0] - min[0])).toBeGreaterThan(3.5);
    });

    test('every block of the body is big enough to be seen from three meters', () => {
        for (const block of K.BLOCKS) {
            if (block.face) continue;
            for (const [, width, depth] of block.sections) {
                expect(width).toBeGreaterThanOrEqual(K.LEAST);
                expect(depth).toBeGreaterThanOrEqual(K.LEAST);
            }
        }
        // The face's own cuts are the only fine ones, and there are few.
        expect(K.BLOCKS.filter((block) => block.face).map((block) => block.name).sort())
            .toEqual(['brow', 'eye-left', 'eye-right', 'hollow-left', 'hollow-right', 'nose']);
    });

    test('it has no mouth, and the glint in each eye is the only thing not cut from wood or shadow', () => {
        expect(K.BLOCKS.some((block) => /mouth|lip|teeth/.test(block.name))).toBe(false);
        expect(K.BLOCKS.filter((block) => block.tone === 'eye')).toHaveLength(2);
        expect(K.BLOCKS.filter((block) => block.tone === 'dark')).toHaveLength(2);
        expect([...new Set(K.BLOCKS.map((block) => block.tone))].sort()).toEqual(['dark', 'eye', 'mask', 'wood']);
        // THE MASK IS THE HEAD AND NOTHING ELSE (2026-12-13): the face is a
        // paler wood than the body, so the light finds a face first.
        const masked = K.BLOCKS.filter((block) => block.tone === 'mask');
        expect(masked.map((block) => block.name).sort()).toEqual(['brow', 'head', 'nose']);
        for (const block of masked) expect(block.part).toBe('head');
    });

    test('a ridge puts the middle of a front proud of its corners', () => {
        const body = blockOf(cutOf(1009, 'post'), 'body')[1];
        // Five corners round: back left, back right, front right, the
        // ridge, front left.
        expect(body.corners).toHaveLength(10);
        const [, , frontRight, ridge, frontLeft] = body.corners;
        expect(ridge[2]).toBeGreaterThan(Math.max(frontRight[2], frontLeft[2]) + 0.02);
        expect(ridge[0]).toBeGreaterThan(frontLeft[0]);
        expect(ridge[0]).toBeLessThan(frontRight[0]);
        // A plain block has four.
        expect(blockOf(cutOf(1009, 'post'), 'arm-left')[0].corners).toHaveLength(8);
    });
});

describe('the poses', () => {
    const standing = cutOf(1009, 'stand');

    test('every pose is a different figure to look at', () => {
        const seen = POSES.map((name) => JSON.stringify(cutOf(1009, name)));
        expect(new Set(seen).size).toBe(POSES.length);
    });

    test('a pose nobody named is standing', () => {
        expect(K.poseOf('dancing')).toEqual(K.poseOf('stand'));
        expect(K.poseOf('stand').legLeft).toBe(0);
        expect(K.poseOf('stand').legRight).toBe(0);
    });

    test('as a post its arms lie against its sides and its legs are together', () => {
        const post = cutOf(1009, 'post');
        const body = boxOf(blockOf(post, 'body'));
        const arm = boxOf(blockOf(post, 'arm-left'));
        // No more than a finger's gap between the arm and the body.
        expect(arm.min[0] - body.max[0]).toBeLessThan(0.03);
        const legs = boxOf([...blockOf(post, 'leg-left'), ...blockOf(post, 'leg-right')]);
        expect(legs.max[0] - legs.min[0]).toBeLessThan(0.36);
    });

    test('tilted, its head goes over to one side and nothing else moves', () => {
        const tilted = cutOf(1009, 'tilt');
        expect(topOf(tilted, 'head')[0] - topOf(standing, 'head')[0]).toBeGreaterThan(0.1);
        expect(blockOf(tilted, 'body')).toEqual(blockOf(standing, 'body'));
        expect(blockOf(tilted, 'leg-right')).toEqual(blockOf(standing, 'leg-right'));
    });

    test('lifting, one arm comes forward and up, and the other stays down', () => {
        const lifted = cutOf(1009, 'lift');
        const right = footOf(lifted, 'arm-right');
        const rightDown = footOf(standing, 'arm-right');
        expect(right[2]).toBeGreaterThan(rightDown[2] + 0.5);
        expect(right[1]).toBeGreaterThan(rightDown[1] + 0.3);
        const left = footOf(lifted, 'arm-left');
        const leftDown = footOf(standing, 'arm-left');
        expect(Math.hypot(left[0] - leftDown[0], left[1] - leftDown[1], left[2] - leftDown[2])).toBeLessThan(0.05);
    });

    test('reaching, both hands come forward and stay low, toward somebody sitting', () => {
        const reaching = cutOf(1009, 'reach');
        const chestFront = boxOf(blockOf(reaching, 'body')).max[2];
        for (const arm of ['arm-left', 'arm-right']) {
            const hand = footOf(reaching, arm);
            expect(hand[2]).toBeGreaterThan(chestFront + 0.35);
            // Below its own shoulders, above its own knees (0.72 m, now
            // that the legs are half of it): not held out level like a
            // sleepwalker.
            expect(hand[1]).toBeLessThan(1.45);
            expect(hand[1]).toBeGreaterThan(0.7);
            // AND SHORT OF THE SEAT at the nearest it is ever seen, so no
            // hand is ever inside the visitor's head: the arms are a meter
            // and a half long.
            expect(hand[2]).toBeLessThan(C.figure.reach - 0.2);
        }
        // One hand ahead of the other.
        expect(Math.abs(footOf(reaching, 'arm-left')[2] - footOf(reaching, 'arm-right')[2])).toBeGreaterThan(0.08);
        // And it looks down.
        expect(topOf(reaching, 'head')[2]).toBeGreaterThan(topOf(standing, 'head')[2] + 0.05);
    });

    test('leaning, everything above the hips goes over and the feet stay planted', () => {
        const leaning = cutOf(1009, 'lean');
        const feet = boxOf([...blockOf(leaning, 'foot-left'), ...blockOf(leaning, 'foot-right')]);
        const stood = boxOf([...blockOf(standing, 'foot-left'), ...blockOf(standing, 'foot-right')]);
        expect(feet.min[0]).toBeCloseTo(stood.min[0], 1);
        expect(feet.max[0]).toBeCloseTo(stood.max[0], 1);
        // Its shoulders are well out over one foot.
        expect(Math.abs(topOf(leaning, 'body')[0])).toBeGreaterThan(0.14);
        expect(Math.abs(topOf(standing, 'body')[0])).toBeLessThan(0.03);
    });

    test('a step puts one foot forward and the other back', () => {
        const left = cutOf(1009, 'stand', 'left');
        const right = cutOf(1009, 'stand', 'right');
        expect(footOf(left, 'foot-left')[2]).toBeGreaterThan(footOf(standing, 'foot-left')[2] + 0.12);
        expect(footOf(left, 'foot-right')[2]).toBeLessThan(footOf(standing, 'foot-right')[2] - 0.06);
        expect(footOf(right, 'foot-right')[2]).toBeGreaterThan(footOf(standing, 'foot-right')[2] + 0.12);
        expect(footOf(right, 'foot-left')[2]).toBeLessThan(footOf(standing, 'foot-left')[2] - 0.06);
        // The body does not go with it.
        expect(blockOf(left, 'body')).toEqual(blockOf(standing, 'body'));
    });
});

describe('the triangles', () => {
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

    test('every piece is a closed solid with every triangle facing out', () => {
        for (const name of POSES) {
            for (const piece of cutOf(1009, name, 'left')) {
                const n = piece.corners.length / 2;
                const triangles = K.trianglesOf(piece.corners, 21);
                // Two fans of n - 2, and two triangles a side.
                expect(triangles).toHaveLength(2 * (n - 2) + 2 * n);
                const middle = [0, 1, 2].map((k) => piece.corners.reduce((sum, c) => sum + c[k], 0) / piece.corners.length);
                const edges = new Map();
                for (const [a, b, c] of triangles) {
                    const normal = cross(sub(b, a), sub(c, a));
                    const center = [0, 1, 2].map((k) => (a[k] + b[k] + c[k]) / 3);
                    expect(dot(normal, sub(center, middle))).toBeGreaterThan(0);
                    for (const [p, q] of [[a, b], [b, c], [c, a]]) {
                        const key = [piece.corners.indexOf(p), piece.corners.indexOf(q)].sort((x, y) => x - y).join('-');
                        edges.set(key, (edges.get(key) || 0) + 1);
                    }
                }
                // Closed: every edge is shared by exactly two triangles.
                for (const count of edges.values()) expect(count).toBe(2);
            }
        }
    });

    test('which way a side\'s crease runs is the caller\'s, and either way it is still closed', () => {
        const piece = cutOf(1009, 'stand')[2];
        const a = K.trianglesOf(piece.corners, 0);
        const b = K.trianglesOf(piece.corners, 0b1111);
        expect(b).toHaveLength(a.length);
        expect(JSON.stringify(b)).not.toBe(JSON.stringify(a));
    });

    test('a figure\'s arrays are flat faces, in four groups, and few', () => {
        const arrays = V.figureArrays(cutOf(1009, 'reach'));
        expect(arrays.position).toHaveLength(arrays.triangles * 9);
        expect(arrays.normal).toHaveLength(arrays.triangles * 9);
        // Cheap enough for a dozen of them on a phone.
        expect(arrays.triangles).toBeLessThan(450);
        expect(arrays.triangles).toBeGreaterThan(200);
        for (let t = 0; t < arrays.triangles; t++) {
            const corner = (k) => [0, 1, 2].map((i) => arrays.position[t * 9 + k * 3 + i]);
            const normal = (k) => [0, 1, 2].map((i) => arrays.normal[t * 9 + k * 3 + i]);
            // One normal for the whole triangle, a unit long, and its own.
            expect(normal(1)).toEqual(normal(0));
            expect(normal(2)).toEqual(normal(0));
            expect(Math.hypot(...normal(0))).toBeCloseTo(1, 5);
            const real = cross(sub(corner(1), corner(0)), sub(corner(2), corner(0)));
            expect(dot(real, normal(0))).toBeGreaterThan(0);
        }
        // Wood, then the hollows, then the glint, then the mask, and
        // together all of it.
        expect(arrays.groups.map((g) => g.material)).toEqual([0, 1, 2, 3]);
        expect(arrays.groups[0].start).toBe(0);
        expect(arrays.groups.reduce((sum, g) => sum + g.count, 0)).toBe(arrays.triangles * 3);
        arrays.groups.slice(1).forEach((g, i) => expect(g.start).toBe(arrays.groups[i].start + arrays.groups[i].count));
        expect(V.TONES).toEqual(['wood', 'dark', 'eye', 'mask']);
    });

    test('built on three.js, the geometry is that figure', async () => {
        const saved = globalThis.THREE;
        globalThis.THREE = await loadRealThree();
        try {
            const geometry = V.figureGeometry(1009, K.poseOf('stand'), F);
            const arrays = V.figureArrays(cutOf(1009, 'stand'));
            expect(geometry.attributes.position.count).toBe(arrays.triangles * 3);
            expect(geometry.index).toBe(null);
            expect(geometry.groups).toHaveLength(4);
            geometry.computeBoundingBox();
            expect(geometry.boundingBox.min.y).toBe(0);
            expect(geometry.boundingBox.max.y).toBeGreaterThan(F.height * 0.95);
        } finally {
            globalThis.THREE = saved;
        }
    });

    test('a figure faces the seat from wherever it stands', () => {
        for (const [x, z] of [[0, -10], [7, -3], [5, 9], [-12, 4], [-0.5, 2]]) {
            const turn = V.facingOf(x, z);
            // Its front, +z, turned about the upright axis.
            const front = [Math.sin(turn), Math.cos(turn)];
            const range = Math.hypot(x, z);
            expect(front[0]).toBeCloseTo(-x / range, 9);
            expect(front[1]).toBeCloseTo(-z / range, 9);
        }
    });
});
