// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The three nearly human figures to choose between (stranger.js,
 * strangerview.js, `?figure=` on a local address, 2026-12-24).
 *
 * What can be held here is that each is a whole, closed, standing person
 * with the face it says it has, and that the look that is meant to be of a
 * face is of its face. Whether any of them frightens is for an eye, and was
 * judged from scripts/nightmare-preview.mjs `stranger`.
 *
 * They are cut COARSELY here (`fine`), which is the same field in fewer
 * pieces: nothing below depends on how finely.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const THREE = await loadRealThree();
globalThis.THREE = THREE;
const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const S = await import('../www/nightmare/js/stranger.js');
const { createStrangerView, LOOKS, FINISH } = await import('../www/nightmare/js/strangerview.js');
const { aimCamera } = await import('../www/nightmare/js/stage.js');

const COARSE = { fine: 0.007 };
const whole = Object.fromEntries(S.NAMES.map((kind) => [kind, S.strangerOf(kind, COARSE)]));
const partsOf = (kind, name) => whole[kind].parts.filter((part) => part.name === name);
const cornersOf = (part) => Array.from({ length: part.position.length / 3 }, (_, i) => [part.position[i * 3], part.position[i * 3 + 1], part.position[i * 3 + 2]]);

describe('finding a surface', () => {
    const R = 0.1;
    const ball = S.sculpt((x, y, z) => Math.hypot(x, y, z) - R, { min: [-0.13, -0.13, -0.13], max: [0.13, 0.13, 0.13], cell: 0.011 });

    test('a ball comes out a ball: every corner on it, every normal straight out', () => {
        const points = cornersOf(ball);
        expect(points.length).toBeGreaterThan(200);
        const off = Math.max(...points.map((p) => Math.abs(Math.hypot(...p) - R)));
        expect(off).toBeLessThan(0.0005);
        const least = Math.min(...points.map((p, i) => (p[0] * ball.normal[i * 3] + p[1] * ball.normal[i * 3 + 1] + p[2] * ball.normal[i * 3 + 2]) / R));
        expect(least).toBeGreaterThan(0.99);
    });

    test('it is closed, and every triangle faces out (or it would be drawn from the inside)', () => {
        const points = cornersOf(ball);
        const sides = new Map();
        let inward = 0;
        for (let t = 0; t < ball.index.length; t += 3) {
            const ids = [ball.index[t], ball.index[t + 1], ball.index[t + 2]];
            const [a, b, c] = ids.map((i) => points[i]);
            const u = b.map((v, k) => v - a[k]);
            const v = c.map((w, k) => w - a[k]);
            const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
            if (n[0] * a[0] + n[1] * a[1] + n[2] * a[2] <= 0) inward += 1;
            ids.forEach((id, k) => {
                const key = [id, ids[(k + 1) % 3]].sort((p, q) => p - q).join('-');
                sides.set(key, (sides.get(key) || 0) + 1);
            });
        }
        expect(inward).toBe(0);
        expect([...sides.values()].filter((n) => n !== 2)).toEqual([]);
    });
});

describe('AN OUTLINE IS ALL THERE IS OF ANYBODY IN A FOG', () => {
    /** How wide one is across at a height, without its arms, and whether there
     *  is a gap down the middle of it there. */
    const across = (kind, y, more = () => true) => {
        const xs = [];
        for (const part of whole[kind].parts) {
            if (part.name === 'hair' || !more(part)) continue;
            for (let i = 0; i < part.position.length; i += 3) if (Math.abs(part.position[i + 1] - y) < 0.02) xs.push(part.position[i]);
        }
        return { wide: Math.max(...xs) - Math.min(...xs), gap: Math.min(...xs.map(Math.abs)) };
    };
    const tall = { veiled: 1.725, smiling: 1.79, sealed: 1.92 };

    test('ONE OF THEM IS IN A GOWN, and the other two stand on two legs, with daylight between', () => {
        for (const [kind, gown] of [['veiled', true], ['smiling', false], ['sealed', false]]) {
            const { gap } = across(kind, tall[kind] * 0.3);
            if (gown) expect(across(kind, tall[kind] * 0.3).wide).toBeGreaterThan(0.35);
            else expect(gap).toBeGreaterThan(0.004);
        }
    });

    test('the man is half as wide again across the shoulders as she is, and the thin one is no wider than she is', () => {
        const wide = Object.fromEntries(S.NAMES.map((kind) => [kind, across(kind, tall[kind] * 0.78, (part) => part.name === 'cloth').wide]));
        expect(wide.sealed).toBeGreaterThan(wide.veiled * 1.4);
        expect(wide.sealed).toBeGreaterThan(wide.smiling * 1.25);
        expect(wide.smiling / tall.smiling).toBeLessThan(wide.veiled / tall.veiled * 1.2);
    });

    test('and all three of them have the long black hair', () => {
        for (const kind of S.NAMES) {
            const hair = whole[kind].parts.find(({ name }) => name === 'hair');
            const ys = hair.position.filter((_, i) => i % 3 === 1).sort();
            // Down past the shoulders, and dark.
            expect(ys[ys.length - 1] - ys[0]).toBeGreaterThan(tall[kind] * 0.2);
            expect(hair.color.every((v) => v < 0.05)).toBe(true);
        }
    });
});

describe.each(S.NAMES)('%s', (kind) => {
    test('is made of numbers, every corner of it, and only of things there is a finish for', () => {
        for (const part of whole[kind].parts) {
            expect(Object.keys(FINISH)).toContain(part.name);
            expect(part.index.length).toBeGreaterThan(0);
            const count = part.position.length / 3;
            expect(part.normal.length).toBe(count * 3);
            expect(part.color.length).toBe(count * 3);
            expect(part.position.every(Number.isFinite) && part.normal.every(Number.isFinite)).toBe(true);
            expect(part.color.every((v) => v >= 0 && v <= 1)).toBe(true);
            expect(part.index.every((i) => i < count)).toBe(true);
        }
    });

    test('is a person: as tall as one, with its feet on the ground', () => {
        let low = Infinity;
        let high = -Infinity;
        for (const part of whole[kind].parts) for (let i = 1; i < part.position.length; i += 3) {
            low = Math.min(low, part.position[i]);
            high = Math.max(high, part.position[i]);
        }
        expect(Math.abs(low)).toBeLessThan(0.01);
        // (NOT ALL OF ONE HEIGHT any more: a woman, a thin one, and a big man.)
        const [least, most] = { veiled: [1.62, 1.8], smiling: [1.72, 1.86], sealed: [1.86, 2] }[kind];
        expect(high).toBeGreaterThan(least);
        expect(high).toBeLessThan(most);
    });

    test('its mouth is in its face, and does not come out through its cheek', () => {
        // Beside the corner of the mouth, at the depth the opening runs to,
        // there is still cheek. (The first cut of the open one had none:
        // from the side, a bite had been taken out of it.)
        const M = S.KINDS[kind].mouth;
        const head = S.headField(kind);
        const y = -0.06 - (M.low || 0) + M.lift;
        for (const side of [1, -1]) expect(head(side * (M.wide + 0.004), y, 0.03)).toBeLessThan(0);
    });
});

describe('what each of them has to show', () => {
    test('two of them have two eyes, on whoever is looking, whichever way the head is over. One has none', () => {
        expect(partsOf('sealed', 'eyes')).toHaveLength(0);
        for (const kind of ['veiled', 'smiling']) {
            const eyes = partsOf(kind, 'eyes');
            expect(eyes).toHaveLength(2);
            // The first corner of an eye is the middle of the front of it.
            for (const eye of eyes) expect(eye.normal[2]).toBeGreaterThan(0.99);
        }
        expect(partsOf('smiling', 'teeth')).toHaveLength(1);
    });

    test('HERS ARE BLACK FROM LID TO LID AND THE SMILE\'S ARE WHITE (Steve, 2026-12-26), with every head they have, and nobody has a pupil', async () => {
        const { HEADS } = await import('../www/nightmare/js/walkfigures.js');
        /** The colors of its eyes, by how far round from the middle each is. */
        const colors = (kind) => S.strangerOf(kind).parts.filter(({ name }) => name === 'eyes').flatMap(({ color, normal }) => {
            const middle = [...normal.slice(0, 3)];
            return Array.from({ length: color.length / 3 }, (_, i) => ({
                rgb: [...color.slice(i * 3, i * 3 + 3)],
                off: Math.acos(Math.min(1, middle.reduce((sum, v, k) => sum + v * normal[i * 3 + k], 0))) * 180 / Math.PI
            }));
        });
        for (const head of HEADS.her) for (const { rgb } of colors(head)) expect(Math.max(...rgb)).toBeLessThan(0.002);
        for (const head of HEADS.smile) {
            const all = colors(head);
            // All of what shows between its lids is white, and as good as gray:
            // nothing blue, and nothing in the middle of it.
            const seen = all.filter(({ off }) => off < 40);
            expect(seen.length).toBeGreaterThan(20);
            for (const { rgb } of seen) {
                expect(Math.min(...rgb)).toBeGreaterThan(0.45);
                expect(rgb[2]).toBeLessThanOrEqual(rgb[0]);
                expect(Math.max(...rgb) / Math.min(...rgb)).toBeLessThan(1.15);
            }
            // It is darker toward the lids, or it is a ball.
            expect(Math.min(...all.filter(({ off }) => off > 95).map(({ rgb }) => rgb[0]))).toBeLessThan(0.3);
        }
        // What makes one an eye is the flashlight on it: wet, and nothing else is as wet.
        const { FINISH } = await import('../www/nightmare/js/strangerview.js');
        for (const [name, { roughness }] of Object.entries(FINISH)) if (name !== 'eyes') expect(roughness).toBeGreaterThan(FINISH.eyes.roughness);
    });

    /** How many corners of hair hang in front of a place on its face. */
    const hairOver = (kind, [x, y], wide) => {
        const at = S.headFrame(kind).from(x, y, 0.075);
        return cornersOf(partsOf(kind, 'hair')[0])
            .filter((p) => p[2] > at[2] - 0.03 && Math.abs(p[0] - at[0]) < wide && Math.abs(p[1] - at[1]) < wide).length;
    };

    test('THE HAIR HIDES WHAT IT IS MEANT TO, and hangs clear of what it is not', () => {
        // One eye of the veiled one is covered, and the other is not but for
        // a stray. (It was the wrong way about at first: the gap was an angle
        // round the head, and hair hangs straight down from a head that is
        // over on one side.)
        const covered = hairOver('veiled', [-0.0315, 0.008], 0.01);
        const seen = hairOver('veiled', [0.0315, 0.008], 0.01);
        expect(covered).toBeGreaterThan(40);
        expect(seen).toBeLessThan(covered * 0.2);
        for (const x of [0.0315, -0.0315]) expect(hairOver('smiling', [x, 0.008], 0.01)).toBeLessThan(covered * 0.2);
    });

    test('the same one is the same every time', () => {
        const again = S.strangerOf('sealed', COARSE);
        expect(again.triangles).toBe(whole.sealed.triangles);
        const hair = again.parts.find((part) => part.name === 'hair');
        expect(Buffer.from(hair.position.buffer).equals(Buffer.from(partsOf('sealed', 'hair')[0].position.buffer))).toBe(true);
    });
});

describe('the looks at it', () => {
    const scene = new THREE.Scene();
    const bearing = 0.6;
    const view = createStrangerView(scene, C, { bearing, ...COARSE });
    const camera = new THREE.PerspectiveCamera(C.lens.wideFov, 16 / 9, C.lens.near, C.lens.far);
    camera.position.set(0, C.seat.eyeHeight, 0);
    camera.rotation.order = 'YXZ';

    /** Where the middle of its face is in the picture, -1 to 1 each way. */
    const faceOn = (kind, look) => {
        const seen = view.show(kind, look);
        aimCamera(camera, seen.yaw, seen.pitch);
        scene.updateMatrixWorld(true);
        camera.updateMatrixWorld(true);
        const figure = view.group.children.find((child) => child.visible);
        return new THREE.Vector3(...view.face(kind)).applyMatrix4(figure.matrixWorld).project(camera);
    };

    test.each(S.NAMES)('%s, face to face, has its face in the middle of the picture', (kind) => {
        // (A head well over on its side was a third of the way to the edge.)
        const at = faceOn(kind, 'face');
        expect(Math.abs(at.x)).toBeLessThan(0.04);
        expect(Math.abs(at.y)).toBeLessThan(0.08);
        expect(at.z).toBeLessThan(1);
    });

    test('one at a time, on the ground until it bends down, and each look nearer than the last', () => {
        let last = Infinity;
        for (const { name } of LOOKS) {
            view.show('smiling', name);
            expect(view.group.children.filter((child) => child.visible)).toHaveLength(1);
            const { x, y, z } = view.group.children.find((child) => child.visible).position;
            expect(Math.hypot(x, z)).toBeLessThan(last);
            last = Math.hypot(x, z);
            if (name !== 'face') expect(y).toBe(0);
        }
    });
});
