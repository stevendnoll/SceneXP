// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The carved figure (www/nightmare/js/carving.js) and its triangles
 * (www/nightmare/js/watcherview.js figureArrays).
 *
 * A figure is never animated: it is only ever seen standing still, in one
 * pose or another. So what there is to hold is its shape (narrow, taller
 * than a person, cut round in flat facets, sloped at the shoulders, a hand
 * with long fingers at the end of each arm, standing on the ground), that each
 * pose is the pose it is named for, that a figure is itself from one pose
 * to the next, and that its triangles are a closed solid facing out, which
 * a single-sided material and a shadow pass both need and which no
 * flat-shaded still can show.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const K = await import('../www/nightmare/js/carving.js');
const V = await import('../www/nightmare/js/watcherview.js');
const { rgbOf } = await import('../www/nightmare/js/camp.js');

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
            // And the arms hang past the knee, which is half way up a leg:
            // the wrist is above it and the longest finger ends below it.
            for (const side of ['left', 'right']) {
                expect(footOf(post, `arm-${side}`)[1]).toBeGreaterThan(K.JOINTS.legLeft.y * scale * 0.5);
                expect(footOf(post, `middle-${side}`)[1]).toBeLessThan(K.JOINTS.legLeft.y * scale * 0.5 - 0.1);
            }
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
            if (block.face || block.fine) continue;
            for (const [, width, depth] of block.sections) {
                // (A hand is flat: it is its width that is seen.)
                expect(width).toBeGreaterThanOrEqual(K.LEAST);
                if (!/^hand-/.test(block.name)) expect(depth).toBeGreaterThanOrEqual(K.LEAST);
            }
        }
        // The face's own cuts and the fingers are the only fine ones.
        expect(K.BLOCKS.filter((block) => block.face).map((block) => block.name).sort())
            .toEqual(['brow', 'eye-left', 'eye-right', 'hollow-left', 'hollow-right', 'mouth', 'nose']);
        expect(K.BLOCKS.filter((block) => block.fine).map((block) => block.name).sort()).toEqual([
            'index-left', 'index-right', 'little-left', 'little-right', 'middle-left', 'middle-right',
            'ring-left', 'ring-right', 'thumb-left', 'thumb-right'
        ]);
    });

    test('THREE HOLES IN A MASK (Steve, 2026-12-19: "still don\'t look scary"): two hollows that are not a pair, a mouth under the nose, and the glint in each eye the only thing not cut from wood or shadow', () => {
        const named = (name) => K.BLOCKS.find((block) => block.name === name);
        const dark = K.BLOCKS.filter((block) => block.tone === 'dark');
        expect(dark.map((block) => block.name).sort()).toEqual(['hollow-left', 'hollow-right', 'mouth']);
        for (const block of dark) expect(block.part).toBe('head');
        expect(K.BLOCKS.filter((block) => block.tone === 'eye')).toHaveLength(2);
        expect([...new Set(K.BLOCKS.map((block) => block.tone))].sort()).toEqual(['dark', 'eye', 'mask', 'wood']);
        // NOT A PAIR OF GOGGLES: one hollow is a good deal longer than the
        // other and wider at the brow, and each still has its eye in it.
        const tall = (block) => block.sections[block.sections.length - 1][0] - block.sections[0][0];
        const wide = (block) => block.sections[block.sections.length - 1][1];
        expect(tall(named('hollow-left'))).toBeGreaterThan(tall(named('hollow-right')) * 1.3);
        expect(wide(named('hollow-left'))).toBeGreaterThan(wide(named('hollow-right')) + 0.005);
        for (const side of ['left', 'right']) {
            const hollow = named(`hollow-${side}`);
            const eye = named(`eye-${side}`);
            expect(Math.abs(eye.x - hollow.x)).toBeLessThan(0.005);
            expect(eye.sections[0][0]).toBeGreaterThan(hollow.sections[0][0]);
            expect(eye.sections[1][0]).toBeLessThan(hollow.sections[1][0]);
        }
        // THE MOUTH is on the middle line, under a nose that stops short of
        // it, inside the mask's own width, and narrower at the bottom.
        const mouth = named('mouth');
        const head = named('head');
        expect(mouth.x).toBe(0);
        expect(mouth.sections[1][0]).toBeLessThan(named('nose').sections[0][0] - 0.02);
        expect(mouth.sections[0][0]).toBeGreaterThan(head.sections[0][0] + 0.03);
        expect(mouth.sections[1][1]).toBeLessThan(head.sections[1][1] * 0.5);
        expect(mouth.sections[0][1]).toBeLessThan(mouth.sections[1][1]);
        // And it is the last block there is, so every block cut before it
        // is cut by the same numbers of its figure's seed as it was.
        expect(K.BLOCKS[K.BLOCKS.length - 1]).toBe(mouth);
        // THE MASK IS THE HEAD AND NOTHING ELSE (2026-12-13): the face is a
        // paler wood than the body, so the light finds a face first.
        const masked = K.BLOCKS.filter((block) => block.tone === 'mask');
        expect(masked.map((block) => block.name).sort()).toEqual(['brow', 'head', 'nose']);
        for (const block of masked) expect(block.part).toBe('head');
    });

    test('a ridge puts the middle of a front proud of its corners', () => {
        const head = blockOf(cutOf(1009, 'post'), 'head')[1];
        // On a rectangle, five corners round: back left, back right, front
        // right, the ridge, front left.
        expect(head.corners).toHaveLength(10);
        const [, , frontRight, ridge, frontLeft] = head.corners;
        expect(ridge[2]).toBeGreaterThan(Math.max(frontRight[2], frontLeft[2]) + 0.01);
        expect(ridge[0]).toBeGreaterThan(frontLeft[0]);
        expect(ridge[0]).toBeLessThan(frontRight[0]);
        // A rectangle without one has four.
        expect(blockOf(cutOf(1009, 'post'), 'hollow-left')[0].corners).toHaveLength(8);
        // On a round block it is the middle corner, the front one: the
        // keel down the chest stands proud of the corner either side of it
        // by more than the round of the chest alone would put it.
        const body = blockOf(cutOf(1009, 'post'), 'body')[2];
        expect(body.corners).toHaveLength(16);
        const [, , , right, keel, left] = body.corners;
        expect(keel[2]).toBeGreaterThan(Math.max(right[2], left[2]) + 0.035);
        expect(keel[0]).toBeGreaterThan(left[0]);
        expect(keel[0]).toBeLessThan(right[0]);
    });

    // Steve, 2026-12-13: "the figures are a little too square/boxy - would
    // it be possible to round their shoulders/arms/legs/feet?"
    test('ROUND, NOT SQUARE: the limbs, the body, the neck and the feet are cut with eight sides, and the face is as it was', () => {
        const sides = (name) => K.BLOCKS.find((block) => block.name === name).round || 0;
        for (const name of ['foot-left', 'foot-right', 'leg-left', 'leg-right', 'body', 'neck', 'arm-left', 'arm-right', 'hand-left', 'hand-right']) {
            expect(sides(name)).toBe(8);
        }
        for (const name of ['head', 'brow', 'nose', 'hollow-left', 'eye-right']) expect(sides(name)).toBe(0);
        // Cut, a round block's ring is that many corners on an oval: none
        // of them out at the corner of the box the old block filled.
        const post = K.piecesOf(1009, K.poseOf('post'), { height: F.height, cut: 0 });
        for (const name of ['leg-left', 'arm-right', 'body', 'foot-left']) {
            const block = K.BLOCKS.find((b) => b.name === name);
            const piece = blockOf(post, name)[1];
            const ring = piece.corners.slice(0, piece.corners.length / 2);
            expect(ring).toHaveLength(8);
            const [, w, d, z, dx = 0] = block.sections[1];
            for (const [k, corner] of ring.entries()) {
                const x = (corner[0] - block.x - dx) / (w / 2);
                const front = k === 4 ? (block.ridge || 0) : 0;
                const deep = (corner[2] - z - front) / (d / 2);
                expect(Math.hypot(x, deep)).toBeCloseTo(1, 6);
            }
            // And it goes round the way a rectangle does: from the back,
            // by its own left, to the front.
            expect(ring[0][2]).toBeLessThan(ring[4][2]);
            expect(ring[2][0]).toBeGreaterThan(ring[6][0]);
        }
    });

    test('THE SHOULDERS SLOPE: the body is widest where the arms hang, reaches into each of them, and comes up and in to the neck', () => {
        const body = K.BLOCKS.find((block) => block.name === 'body');
        const neck = K.BLOCKS.find((block) => block.name === 'neck');
        const arm = K.BLOCKS.find((block) => block.name === 'arm-left');
        const widest = body.sections.reduce((a, b) => (b[1] > a[1] ? b : a));
        const top = body.sections[body.sections.length - 1];
        const armTop = arm.sections[arm.sections.length - 1];
        const armWidest = arm.sections.reduce((a, b) => (b[1] > a[1] ? b : a));
        // Widest at the shoulder line, which is where the arm turns.
        expect(Math.abs(widest[0] - K.JOINTS.armLeft.y)).toBeLessThan(0.04);
        // It reaches past the arm's inner edge: no gap, and no corner.
        expect(widest[1] / 2).toBeGreaterThan(arm.x - armWidest[1] / 2 + 0.01);
        expect(widest[1] / 2).toBeLessThan(arm.x + armWidest[1] / 2);
        // From there it narrows to the neck, above.
        expect(top[0]).toBeGreaterThan(widest[0] + 0.08);
        expect(top[1]).toBeLessThan(widest[1] * 0.45);
        expect(Math.abs(top[1] - neck.sections[0][1])).toBeLessThan(0.02);
        // AND THE ARM IS CAPPED OVER ITS TOP, under the line of that slope
        // (the first cut had the arms standing above the shoulders like
        // two more posts): it ends well narrower than its widest, no
        // higher than the body does.
        expect(armTop[1]).toBeLessThan(armWidest[1] * 0.7);
        expect(armTop[0]).toBeGreaterThan(armWidest[0] + 0.05);
        expect(armTop[0]).toBeLessThan(top[0]);
        // Cut, in every pose, the top of each arm stays inside the
        // shoulder it turns in: within a hand's width of where it began.
        const post = cutOf(1009, 'post');
        const FLUNG = ['run', 'lunge', 'maw'];
        for (const name of FLUNG) expect(Math.max(K.POSES[name].left[0], K.POSES[name].right[0])).toBeGreaterThan(1.1);
        for (const name of POSES) {
            const posed = cutOf(1009, name);
            for (const side of ['left', 'right']) {
                const a = topOf(post, `arm-${side}`);
                // (Of a body that leans, the shoulder is where the lean has
                // taken it.)
                const over = K.leaned(a[0], a[1], name, F.height, a[2]);
                const b = topOf(posed, `arm-${side}`);
                // (An arm thrown out ahead, of one running or at the seat,
                // has turned most of a right angle in its shoulder, and its
                // top has gone a little farther round with it.)
                const within = FLUNG.includes(name) ? 0.14 : 0.09;
                expect(`${name} ${side} ${Math.hypot(over.side - b[0], over.y - b[1], a[2] + over.fore - b[2]) < within}`).toBe(`${name} ${side} true`);
            }
        }
    });
});

// Steve, 2026-12-13: "Could we give the figures more realistic hands, but
// with long thin craw-like fingers?"
describe('the hands', () => {
    const FINGERS = ['index', 'middle', 'ring', 'little'];
    const block = (name) => K.BLOCKS.find((b) => b.name === name);
    const lengthOf = (b) => b.sections[b.sections.length - 1][0] - b.sections[0][0];

    test('each arm ends in a hand: four fingers and a thumb, and they turn with the arm', () => {
        for (const side of ['left', 'right']) {
            const part = side === 'left' ? 'armLeft' : 'armRight';
            for (const name of ['hand', 'thumb', ...FINGERS]) expect(block(`${name}-${side}`).part).toBe(part);
            // The hand begins where the arm ends, at the wrist.
            const hand = block(`hand-${side}`);
            const arm = block(`arm-${side}`);
            expect(Math.abs(hand.sections[hand.sections.length - 1][0] - arm.sections[0][0])).toBeLessThan(0.02);
        }
        expect(K.BLOCKS.filter((b) => /^(index|middle|ring|little|thumb)-/.test(b.name))).toHaveLength(10);
    });

    test('LONG AND THIN: every finger is longer than the hand it hangs from, the longest more than twice, and none is thicker than a thumb', () => {
        const hand = lengthOf(block('hand-left'));
        for (const name of FINGERS) {
            const finger = block(`${name}-left`);
            expect(lengthOf(finger)).toBeGreaterThan(hand * 1.4);
            for (const [, w, d] of finger.sections) {
                expect(w).toBeLessThanOrEqual(0.02);
                expect(d).toBeLessThanOrEqual(0.02);
            }
            // Many times longer than it is thick.
            expect(lengthOf(finger) / finger.sections[finger.sections.length - 1][1]).toBeGreaterThan(10);
        }
        expect(lengthOf(block('middle-left'))).toBeGreaterThan(hand * 2);
        // The middle finger is the longest and the little one the shortest.
        const longs = FINGERS.map((name) => lengthOf(block(`${name}-left`)));
        expect(Math.max(...longs)).toBe(longs[1]);
        expect(Math.min(...longs)).toBe(longs[3]);
        // The thumb is shorter than any of them, and begins higher.
        expect(lengthOf(block('thumb-left'))).toBeLessThan(Math.min(...longs));
        expect(block('thumb-left').sections[2][0]).toBeGreaterThan(block('index-left').sections[3][0] + 0.08);
    });

    test('A CLAW: each finger tapers to a point, and its last joint hooks back toward the palm, which faces behind', () => {
        for (const name of FINGERS) {
            const [tip, last, middle, root] = block(`${name}-left`).sections;
            // Root to point, thinner at every joint.
            expect(root[1]).toBeGreaterThan(middle[1]);
            expect(middle[1]).toBeGreaterThan(last[1]);
            expect(last[1]).toBeGreaterThan(tip[1] * 2);
            expect(tip[1]).toBeLessThan(0.008);
            // It bows forward to the middle joint, then comes back past
            // where it began: the hook is in the last joint.
            expect(middle[3]).toBeGreaterThan(root[3] + 0.008);
            expect(last[3]).toBeLessThan(root[3]);
            expect(tip[3]).toBeLessThan(last[3] - 0.03);
            // Steeper at the end than before it.
            const slope = (a, b) => Math.abs(a[3] - b[3]) / Math.abs(a[0] - b[0]);
            expect(slope(tip, last)).toBeGreaterThan(slope(last, middle) * 1.5);
        }
    });

    test('SEEN FROM IN FRONT, WHICH IS HOW A FIGURE IS ALWAYS SEEN: the four fingers are side by side, apart at the knuckle and no closer at the tip', () => {
        for (const seed of [1009, 8928, 16847]) {
            for (const name of ['post', 'stand', 'tilt']) {
                const cut = cutOf(seed, name);
                for (const [side, sign] of [['left', 1], ['right', -1]]) {
                    // From the thumb's side outward, at the knuckle and at
                    // the tip, each is farther out than the one before.
                    const knuckles = FINGERS.map((finger) => topOf(cut, `${finger}-${side}`)[0] * sign);
                    const tips = FINGERS.map((finger) => footOf(cut, `${finger}-${side}`)[0] * sign);
                    for (let i = 1; i < 4; i++) {
                        expect(knuckles[i] - knuckles[i - 1]).toBeGreaterThan(0.01);
                        expect(tips[i] - tips[i - 1]).toBeGreaterThan(0.012);
                    }
                    // The thumb is on the body's side of all of them.
                    expect(footOf(cut, `thumb-${side}`)[0] * sign).toBeLessThan(tips[0]);
                    // And the hand is flat to the front: wider than deep.
                    const hand = boxOf(blockOf(cut, `hand-${side}`));
                    expect(hand.max[0] - hand.min[0]).toBeGreaterThan((hand.max[2] - hand.min[2]) * 1.3);
                }
            }
        }
    });

    test('hanging, a hand is clear of the leg beside it: no finger is cut through the thigh', () => {
        for (const seed of [1009, 8928, 16847]) {
            for (const name of ['post', 'stand', 'tilt']) {
                for (const leg of [null, 'left', 'right']) {
                    const cut = cutOf(seed, name, leg);
                    for (const [side, sign] of [['left', 1], ['right', -1]]) {
                        const thigh = boxOf(blockOf(cut, `leg-${side}`).filter((piece) => {
                            const low = Math.min(...piece.corners.map((c) => c[1]));
                            const high = Math.max(...piece.corners.map((c) => c[1]));
                            return high > 0.5 && low < 1.05;
                        }));
                        for (const finger of FINGERS) {
                            const box = boxOf(blockOf(cut, `${finger}-${side}`));
                            const inner = sign > 0 ? box.min[0] : -box.max[0];
                            const outer = sign > 0 ? thigh.max[0] : -thigh.min[0];
                            expect(inner).toBeGreaterThan(outer);
                        }
                    }
                }
            }
        }
    });

    test('the two hands are each other in a mirror', () => {
        for (const name of ['arm', 'hand', 'thumb', ...FINGERS]) {
            const left = block(`${name}-left`);
            const right = block(`${name}-right`);
            expect(right.x).toBe(-left.x);
            expect(right.sections.map(([y, w, d, z, dx = 0]) => [y, w, d, z, -dx])).toEqual(left.sections.map(([y, w, d, z, dx = 0]) => [y, w, d, z, dx]));
        }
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
        for (const side of ['left', 'right']) {
            // The wrist, which is where the arm ends and the hand begins.
            const wrist = footOf(reaching, `arm-${side}`);
            expect(wrist[2]).toBeGreaterThan(chestFront + 0.3);
            // Below its own shoulders, above its own knees (0.72 m, now
            // that the legs are half of it): not held out level like a
            // sleepwalker.
            expect(wrist[1]).toBeLessThan(1.45);
            expect(wrist[1]).toBeGreaterThan(0.9);
            // THE FINGERS ARE WHAT COMES NEAREST, and they hang from the
            // hand toward somebody sitting: lower than the wrist, farther
            // forward, and their points hooked under.
            const hand = boxOf(['index', 'middle', 'ring', 'little', 'thumb'].flatMap((name) => blockOf(reaching, `${name}-${side}`)));
            expect(hand.min[1]).toBeLessThan(wrist[1] - 0.2);
            expect(hand.min[1]).toBeGreaterThan(0.55);
            expect(hand.max[2]).toBeGreaterThan(wrist[2] + 0.1);
            // AND SHORT OF THE SEAT at the nearest it is ever seen, so no
            // finger is ever inside the visitor's head: the arms are a
            // meter and a half long, fingers and all.
            expect(hand.max[2]).toBeLessThan(C.figure.reach - 0.2);
        }
        // One hand ahead of the other.
        expect(Math.abs(footOf(reaching, 'arm-left')[2] - footOf(reaching, 'arm-right')[2])).toBeGreaterThan(0.08);
        // And it looks down.
        expect(topOf(reaching, 'head')[2]).toBeGreaterThan(topOf(standing, 'head')[2] + 0.05);
    });

    test('ITS MOUTH OPENS, AND THE FACE GROWS LONGER AS IT DOES: the chin and the bottom of the mouth go down together, and nothing else of it moves', () => {
        const cut = (gape) => K.piecesOf(1009, { ...K.poseOf('post'), gape }, { height: F.height, cut: F.cut });
        const shut = cut(0);
        const open = cut(1);
        const tall = (pieces, name) => { const box = boxOf(blockOf(pieces, name)); return box.max[1] - box.min[1]; };
        for (const name of ['head', 'mouth']) {
            expect(tall(open, name)).toBeCloseTo(tall(shut, name) + K.GAPE.drop, 9);
            // The top of it stays where it is.
            expect(boxOf(blockOf(open, name)).max[1]).toBeCloseTo(boxOf(blockOf(shut, name)).max[1], 9);
        }
        // Half open, half as far.
        expect(tall(cut(0.5), 'mouth')).toBeCloseTo(tall(shut, 'mouth') + K.GAPE.drop / 2, 9);
        // SHUT IT IS A NOTCH, shorter than the smaller eye. OPEN IT IS THE
        // LARGEST HOLE IN THE FACE, and the mask is a quarter longer.
        expect(tall(shut, 'mouth')).toBeLessThan(tall(shut, 'hollow-right'));
        expect(tall(open, 'mouth')).toBeGreaterThan(tall(open, 'hollow-left') * 1.25);
        expect(tall(open, 'head')).toBeGreaterThan(tall(shut, 'head') * 1.22);
        // The chin comes a little forward as it drops, so a head looking
        // down does not put it through the neck.
        expect(footOf(open, 'head')[2]).toBeCloseTo(footOf(shut, 'head')[2] + K.GAPE.forward, 9);
        // Nothing else is touched: every other block is the block it was.
        for (const piece of shut) {
            if (piece.block === 'head' || piece.block === 'mouth') continue;
            expect(open.find((one) => one.name === piece.name)).toEqual(piece);
        }
        // And the mouth is still on the face, proud of the mask in front
        // of it all the way down, shut or open.
        for (const pieces of [shut, open]) {
            const mouth = blockOf(pieces, 'mouth')[0];
            const chin = blockOf(pieces, 'head')[0];
            for (const end of [0, 4]) {
                const front = Math.max(...mouth.corners.slice(end, end + 4).map((c) => c[2]));
                const y = mouth.corners[end][1];
                // The mask's ridge at that height, between its two rings.
                const low = Math.max(...chin.corners.slice(0, 5).map((c) => c[2]));
                const high = Math.max(...chin.corners.slice(5).map((c) => c[2]));
                const y0 = chin.corners[0][1];
                const y1 = chin.corners[5][1];
                const ridge = low + (high - low) * (y - y0) / (y1 - y0);
                expect(front).toBeGreaterThan(ridge);
                expect(front).toBeLessThan(ridge + 0.04);
            }
        }
    });

    test('EVERY POSE SAYS HOW FAR ITS MOUTH IS OPEN, ITS BACK BENT AND ITS HANDS OPEN, and a post is shut, straight and closed', () => {
        for (const name of POSES) {
            const pose = K.POSES[name];
            for (const key of ['gape', 'stoop', 'splay']) {
                expect(`${name}.${key} ${typeof pose[key] === 'number' && pose[key] >= 0 && pose[key] <= 1}`).toBe(`${name}.${key} true`);
            }
        }
        expect(K.POSES.post).toMatchObject({ gape: 0, stoop: 0, splay: 0 });
        // The poses it takes from far off to the seat, each with its mouth
        // wider than the last.
        const order = ['stand', 'tilt', 'crook', 'loom', 'reach'].map((name) => K.POSES[name].gape);
        for (let i = 1; i < order.length; i++) expect(order[i]).toBeGreaterThan(order[i - 1]);
        expect(K.POSES.reach.gape).toBe(1);
    });

    test('crooked, its head is right over on its shoulder, farther than a tilt, and its feet have not moved', () => {
        const crooked = cutOf(1009, 'crook');
        const tilted = cutOf(1009, 'tilt');
        expect(topOf(crooked, 'head')[0]).toBeGreaterThan(topOf(tilted, 'head')[0] + 0.08);
        // The top of its head is hardly higher than where its neck begins.
        expect(topOf(crooked, 'head')[1]).toBeLessThan(topOf(standing, 'head')[1] - 0.06);
        for (const side of ['left', 'right']) expect(blockOf(crooked, `foot-${side}`)).toEqual(blockOf(standing, `foot-${side}`));
    });

    test('LOOMING, it is bent forward over the camp from the hips, its arms out from its sides and its hands open, and its legs are planted', () => {
        const looming = cutOf(1009, 'loom');
        // Head and shoulders forward of where they stood, and lower.
        expect(topOf(looming, 'body')[2]).toBeGreaterThan(topOf(standing, 'body')[2] + 0.15);
        expect(topOf(looming, 'head')[2]).toBeGreaterThan(topOf(standing, 'head')[2] + 0.2);
        expect(topOf(looming, 'head')[1]).toBeLessThan(topOf(standing, 'head')[1]);
        // The legs are the legs it stood on.
        const planted = K.piecesOf(1009, { ...K.poseOf('stand'), apart: K.POSES.loom.apart }, { height: F.height, cut: F.cut });
        for (const side of ['left', 'right']) {
            expect(blockOf(looming, `leg-${side}`)).toEqual(blockOf(planted, `leg-${side}`));
            // Each hand is well out from the body (which is 0.15 m to a
            // side), forward of the feet, and nowhere near the seat.
            const wrist = footOf(looming, `arm-${side}`);
            expect(Math.abs(wrist[0])).toBeGreaterThan(0.3);
            expect(wrist[2]).toBeGreaterThan(0.3);
            expect(wrist[2]).toBeLessThan(1.2);
            expect(wrist[1]).toBeGreaterThan(0.7);
        }
        // Wider across the hands than it is anywhere else.
        const across = (pieces) => { const box = boxOf(pieces); return box.max[0] - box.min[0]; };
        expect(across(looming)).toBeGreaterThan(across(standing) * 2.2);
    });

    test('A HAND OPENS: with `splay` each finger turns from its knuckle, so the tips are farther apart than the knuckles and the knuckles have not moved', () => {
        const cut = (splay) => K.piecesOf(1009, { ...K.poseOf('post'), splay }, { height: F.height, cut: 0 });
        const closed = cut(0);
        const open = cut(1);
        for (const side of ['left', 'right']) {
            const tip = (pieces, name) => footOf(pieces, `${name}-${side}`);
            const knuckle = (pieces, name) => topOf(pieces, `${name}-${side}`);
            const spread = (pieces, at) => Math.abs(at(pieces, 'little')[0] - at(pieces, 'index')[0]);
            expect(spread(open, tip)).toBeGreaterThan(spread(closed, tip) + 0.1);
            expect(Math.abs(spread(open, knuckle) - spread(closed, knuckle))).toBeLessThan(0.012);
            // The little finger goes outward and the first inward, on
            // either hand, and no finger is any longer than it was.
            const out = side === 'left' ? 1 : -1;
            expect((tip(open, 'little')[0] - tip(closed, 'little')[0]) * out).toBeGreaterThan(0.04);
            expect((tip(open, 'index')[0] - tip(closed, 'index')[0]) * out).toBeLessThan(-0.04);
            for (const name of ['index', 'middle', 'ring', 'little', 'thumb']) {
                const long = (pieces) => { const a = tip(pieces, name); const b = knuckle(pieces, name); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); };
                expect(long(open)).toBeCloseTo(long(closed), 6);
            }
            // In order across the hand still: no two of them have crossed.
            const xs = ['index', 'middle', 'ring', 'little'].map((name) => tip(open, name)[0] * out);
            for (let i = 1; i < xs.length; i++) expect(xs[i]).toBeGreaterThan(xs[i - 1] + 0.02);
        }
        // The arm and the hand itself are untouched.
        for (const name of ['arm-left', 'hand-left', 'body', 'head']) expect(blockOf(open, name)).toEqual(blockOf(closed, name));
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

    test('a figure\'s arrays are flat faces, in three tones and ONE DRAW, and few', () => {
        const pieces = cutOf(1009, 'reach');
        const arrays = V.figureArrays(pieces, F);
        expect(arrays.position).toHaveLength(arrays.triangles * 9);
        expect(arrays.normal).toHaveLength(arrays.triangles * 9);
        // Cheap enough for a dozen of them on a phone: it was under 450
        // when every limb was a square stick, and round limbs and ten
        // fingers are three times that. A dozen is still fewer triangles
        // than the trees in the beam.
        expect(arrays.triangles).toBeLessThan(1800);
        expect(arrays.triangles).toBeGreaterThan(900);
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
        // Each face is in its own block's tone, the same on all three
        // corners, and there is as much of each tone as was cut in it.
        expect(arrays.color).toHaveLength(arrays.triangles * 9);
        expect(V.TONES).toEqual(['wood', 'dark', 'mask']);
        const found = { wood: 0, dark: 0, mask: 0 };
        const tones = V.TONES.map((name) => [name, Float32Array.from(rgbOf(F[name]))]);
        for (let t = 0; t < arrays.triangles; t++) {
            const [a, b, c] = [0, 1, 2].map((k) => Array.from(arrays.color.slice(t * 9 + k * 3, t * 9 + k * 3 + 3)));
            expect(b).toEqual(a);
            expect(c).toEqual(a);
            const tone = tones.find(([, rgb]) => rgb.every((v, k) => v === a[k]));
            found[tone[0]] += 1;
        }
        for (const name of V.TONES) {
            const cut = pieces.filter((piece) => piece.tone === name).reduce((sum, piece) => sum + K.trianglesOf(piece.corners, 0).length, 0);
            expect(`${name} ${found[name]}`).toBe(`${name} ${cut}`);
            expect(cut).toBeGreaterThan(0);
        }
    });

    test('ITS EYES ARE IN ITS HEAD, in every pose, and are not among its triangles', () => {
        for (const name of POSES) {
            const pieces = cutOf(1009, name);
            const eyes = V.eyesOf(pieces);
            expect(eyes).toHaveLength(2);
            const mask = boxOf(pieces.filter((piece) => piece.tone === 'mask'));
            const body = boxOf(blockOf(pieces, 'body'));
            for (const eye of eyes) {
                // Within the mask from side to side, and above the shoulders.
                expect(eye[0]).toBeGreaterThan(mask.min[0]);
                expect(eye[0]).toBeLessThan(mask.max[0]);
                expect(eye[1]).toBeGreaterThan(body.max[1]);
            }
            expect(Math.hypot(...eyes[0].map((v, k) => v - eyes[1][k]))).toBeGreaterThan(0.04);
            const without = pieces.filter((piece) => piece.tone !== 'eye');
            expect(V.figureArrays(pieces, F).triangles).toBe(V.figureArrays(without, F).triangles);
        }
    });

    test('LEANING THE OTHER WAY IS THE SAME POSE IN A MIRROR', () => {
        // A figure's own cut is not even, so it is the middle of its head
        // and its hands' heights that are held, not its corners.
        const head = (name) => {
            const box = boxOf(blockOf(cutOf(1009, name), 'head'));
            return [(box.min[0] + box.max[0]) / 2, (box.min[1] + box.max[1]) / 2];
        };
        const [stood] = head('stand');
        const [left, leftUp] = head('lean');
        const [right, rightUp] = head('leanRight');
        expect(Math.abs(left - stood)).toBeGreaterThan(0.2);
        expect(Math.sign(left - stood)).toBe(-Math.sign(right - stood));
        expect(Math.abs((left - stood) + (right - stood))).toBeLessThan(0.06);
        expect(Math.abs(leftUp - rightUp)).toBeLessThan(0.04);
        // Both feet stay where they were.
        for (const name of ['lean', 'leanRight']) {
            for (const side of ['left', 'right']) {
                const foot = footOf(cutOf(1009, name), `leg-${side}`);
                expect(Math.hypot(...footOf(cutOf(1009, 'stand'), `leg-${side}`).map((v, k) => v - foot[k]))).toBeLessThan(0.03);
            }
        }
    });

    test('the rule measures a leaning figure where it is drawn (`leaned`)', () => {
        for (const name of ['lean', 'leanRight']) {
            const box = boxOf(blockOf(cutOf(1009, name), 'head'));
            const stood = boxOf(blockOf(cutOf(1009, 'stand'), 'head'));
            const at = K.leaned((stood.min[0] + stood.max[0]) / 2, (stood.min[1] + stood.max[1]) / 2, name, F.height);
            expect(Math.abs(at.side - (box.min[0] + box.max[0]) / 2)).toBeLessThan(0.07);
            expect(Math.abs(at.y - (box.min[1] + box.max[1]) / 2)).toBeLessThan(0.07);
        }
        // Below the hips nothing goes over, and a pose that does not lean
        // moves nothing.
        expect(K.leaned(0.1, 0.4, 'lean', F.height)).toEqual({ side: 0.1, y: 0.4, fore: 0 });
        expect(K.leaned(0.1, 2, 'stand', F.height)).toEqual({ side: 0.1, y: 2, fore: 0 });
        expect(K.leaned(0.1, 2, 'no such pose', F.height)).toEqual({ side: 0.1, y: 2, fore: 0 });
        expect(K.leaned(0.1, 2, 'lean', F.height).fore).toBe(0);
    });

    test('AND ONE THAT IS BENT OVER THE CAMP: every pose\'s shoulders are where `leaned` says, forward as well as over', () => {
        const post = cutOf(1009, 'post');
        const shoulders = topOf(post, 'body');
        for (const name of POSES) {
            const drawn = topOf(cutOf(1009, name), 'body');
            // (Told how far ahead of the hips the shoulders began, it is
            // exact, however far over the back is bent.)
            const at = K.leaned(shoulders[0], shoulders[1], name, F.height, shoulders[2]);
            expect(`${name} ${Math.hypot(at.side - drawn[0], at.y - drawn[1], shoulders[2] + at.fore - drawn[2]) < 0.002}`).toBe(`${name} true`);
            // And not told, as the rule of light asks, it is within a
            // hand's width even for one bent double.
            const rough = K.leaned(shoulders[0], shoulders[1], name, F.height);
            expect(`${name} ${Math.hypot(rough.side - drawn[0], rough.y - drawn[1], shoulders[2] + rough.fore - drawn[2]) < 0.05}`).toBe(`${name} true`);
        }
        // Stooped, they are well forward of where they were, and no higher.
        const loom = K.leaned(0, C.figure.points.head, 'loom', F.height);
        expect(loom.fore).toBeGreaterThan(0.25);
        expect(loom.y).toBeLessThan(C.figure.points.head);
        expect(loom.y).toBeGreaterThan(C.figure.points.head - 0.12);
        expect(K.leaned(0, 0.9, 'loom', F.height)).toEqual({ side: 0, y: 0.9, fore: 0 });
    });

    test('built on three.js, the geometry is that figure', async () => {
        const saved = globalThis.THREE;
        globalThis.THREE = await loadRealThree();
        try {
            const geometry = V.figureGeometry(1009, K.poseOf('stand'), F);
            const arrays = V.figureArrays(cutOf(1009, 'stand'), F);
            expect(geometry.attributes.position.count).toBe(arrays.triangles * 3);
            expect(geometry.index).toBe(null);
            expect(geometry.attributes.color.count).toBe(arrays.triangles * 3);
            expect(geometry.groups).toHaveLength(0);
            expect(geometry.userData.eyes).toHaveLength(2);
            expect(V.figureMaterial().vertexColors).toBe(true);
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
