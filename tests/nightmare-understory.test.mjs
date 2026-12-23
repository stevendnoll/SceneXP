// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The undergrowth, and the leaves that have not come down
 * (www/nightmare/js/understory.js, Steve, 2026-12-22: "bushes/shrubs in the
 * tree line - probably further away closer to the back forest canopy", and
 * "some dead leaves on the tree branches that blow in the wind").
 *
 * WHAT IS HELD. No bush is anywhere one of them can be, because a bush is
 * not in the rule of light and would hide a figure that is lit. And a leaf
 * is on its limb, and takes that limb's own share of the wind, so it is
 * never parted from it.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const U = await import('../www/nightmare/js/understory.js');
const W = await import('../www/nightmare/js/woods.js');
const WV = await import('../www/nightmare/js/woodsview.js');
const L = await import('../www/nightmare/js/stage.js');

const S = C.woods.shrubs;
const F = C.woods.foliage;
const woods = W.buildWoods(C.woods, C.camp);
const bare = Array.from({ length: C.woods.variants }, (_, v) => W.treeOf(C.woods.seed + 101 * (v + 1), C.woods.tree));
const bendOf = (y, fork) => WV.bendAt(y, fork, C.woods.sway.curve);

let THREE;
beforeAll(async () => {
    THREE = await loadRealThree();
    globalThis.THREE = THREE;
});
afterAll(() => {
    delete globalThis.THREE;
});

describe('THE UNDERGROWTH', () => {
    const spots = U.shrubSpots(S, woods);

    test('NO BUSH WHERE ONE OF THEM CAN BE: all of it past the farthest any of them begins, walks or is driven back to', () => {
        const farthest = Math.max(...C.watch.from, ...C.watch.first, ...C.watch.caller.from, C.watch.stare.back);
        expect(S.from).toBeGreaterThan(farthest + 1);
        expect(spots).toHaveLength(S.count);
        for (const spot of spots) {
            const range = Math.hypot(spot.x, spot.z);
            // Its near side too, turned as it is square to the seat.
            expect(range).toBeGreaterThanOrEqual(S.from);
            expect(range).toBeLessThanOrEqual(S.to);
        }
        // "Closer to the back forest canopy": in front of it, and more of
        // them in its half of the woods than in the camp's.
        expect(S.to).toBeLessThan(C.woods.deep.radius);
        const middle = (S.from + S.to) / 2;
        expect(spots.filter((spot) => Math.hypot(spot.x, spot.z) > middle).length).toBeGreaterThan(spots.length * 0.3);
        // And all the way round, with no side of the camp left bare.
        for (let k = 0; k < 8; k++) {
            const there = spots.filter((spot) => Math.floor((Math.atan2(spot.x, -spot.z) + Math.PI) / (Math.PI / 4)) % 8 === k);
            expect(there.length).toBeGreaterThan(8);
        }
    });

    test('none inside a trunk or on top of another, every kind of them, and the same ones every time', () => {
        for (const [i, spot] of spots.entries()) {
            expect(W.standable(spot.x, spot.z, woods, 0.2)).toBe(true);
            for (let j = 0; j < i; j++) expect(Math.hypot(spots[j].x - spot.x, spots[j].z - spot.z)).toBeGreaterThanOrEqual(S.apart);
        }
        expect(new Set(spots.map((spot) => spot.kind)).size).toBe(U.KINDS.length);
        expect(S.often).toHaveLength(U.KINDS.length);
        expect(U.shrubSpots(S, woods)).toEqual(spots);
        expect(U.shrubSpots({ ...S, seed: S.seed + 1 }, woods)).not.toEqual(spots);
        // A phone has the first of a desktop's.
        expect(S.mobile).toBeLessThan(S.count);
        expect(U.shrubSpots(S, woods, S.mobile)).toEqual(spots.slice(0, S.mobile));
    });

    test('FOUR PICTURES OF BUSHES: each grows from the ground, none is cut off by the edge of its square, and no two are alike', () => {
        const side = S.texels;
        const wide = side * U.KINDS.length;
        const pixels = U.shrubPixels(S);
        expect(pixels).toHaveLength(wide * side * 4);
        const on = (k, x, y) => pixels[(y * wide + k * side + x) * 4 + 3] === 255;
        U.KINDS.forEach((name, k) => {
            let painted = 0;
            let edge = 0;
            let ground = 0;
            for (let y = 0; y < side; y++) {
                for (let x = 0; x < side; x++) {
                    if (!on(k, x, y)) continue;
                    painted += 1;
                    if (y === 0) ground += 1;
                    // The last two texels each side are clear, so nothing
                    // of one kind is drawn along the edge of the next.
                    if (x < 2 || x > side - 3 || y > side - 3) throw new Error(`${name} over its edge`);
                    // And the next two all but clear: cut off square is a
                    // fan and not a bush, which is what three of these
                    // were (125 texels and more of each).
                    if (x < 4 || x > side - 5 || y > side - 5) edge += 1;
                }
            }
            expect(`${name} ground ${ground > 0}`).toBe(`${name} ground true`);
            expect(painted / side ** 2).toBeGreaterThan(0.15);
            expect(edge).toBeLessThan(80);
        });
        expect(Buffer.from(U.shrubPixels(S)).equals(Buffer.from(pixels))).toBe(true);
    });

    test('each is one flat piece, square to the seat, on the ground: its foot does not move and its top does', () => {
        const arrays = U.shrubArrays(spots, S);
        expect(arrays.triangles).toBe(spots.length * 2);
        spots.forEach((spot, i) => {
            const corner = (c) => [...arrays.position.slice((i * 4 + c) * 3, (i * 4 + c) * 3 + 3)];
            const [a, b, c] = [corner(0), corner(1), corner(2)];
            // Across the line of sight, and standing.
            expect((b[0] - a[0]) * spot.x + (b[2] - a[2]) * spot.z).toBeCloseTo(0, 3);
            expect(Math.hypot(b[0] - a[0], b[2] - a[2])).toBeCloseTo(spot.wide, 4);
            expect(a[1]).toBeLessThan(0);
            expect(c[1]).toBeGreaterThan(0.6);
            expect(c[1]).toBeLessThan(3.3);
            // Faced to be seen from the seat.
            const u = b.map((v, k) => v - a[k]);
            const w = c.map((v, k) => v - a[k]);
            const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
            expect(n[0] * spot.x + n[2] * spot.z).toBeLessThan(0);
            expect([...arrays.bend.slice(i * 4, i * 4 + 4)].map((v) => Number(v.toFixed(4)))).toEqual([0, 0, S.bend, S.bend]);
            // Its own quarter of the picture, and never into the next.
            for (let v = 0; v < 4; v++) {
                const across = arrays.uv[(i * 4 + v) * 2] * U.KINDS.length;
                expect(across).toBeGreaterThanOrEqual(spot.kind - 1e-6);
                expect(across).toBeLessThanOrEqual(spot.kind + 1 + 1e-6);
            }
        });
    });
});

describe('THE LEAVES THAT HAVE NOT COME DOWN', () => {
    const near = woods.trunks.filter((trunk) => trunk.near);
    const arrays = U.leafArrays(C, woods, bare, bendOf, F.mobile);

    test('as many as were asked for, two triangles each, UNEVENLY: some trees have kept a good many and some have none', () => {
        expect(arrays.kept).toHaveLength(near.length);
        expect(arrays.kept.reduce((sum, n) => sum + n, 0)).toBe(F.mobile);
        expect(arrays.triangles).toBe(F.mobile * 2);
        const sorted = arrays.kept.slice().sort((a, b) => a - b);
        expect(sorted[Math.floor(sorted.length * 0.1)]).toBeLessThanOrEqual(2);
        expect(sorted[sorted.length - 1]).toBeGreaterThan(F.mobile / near.length * 2);
        expect(U.leafArrays(C, woods, bare, bendOf, F.mobile).position).toEqual(arrays.position);
        // And a desktop's, the whole of them.
        expect(U.leafArrays(C, woods, bare, bendOf).triangles).toBe(F.count * 2);
    });

    test('EVERY ONE IS ON A LIMB OF ITS OWN TREE, AND TAKES THAT LIMB\'S SHARE OF THE WIND: it is never parted from it', () => {
        const reference = C.woods.tree.reference;
        let leaf = 0;
        let stubs = 0;
        near.forEach((trunk, t) => {
            const tree = bare[trunk.variant];
            // The tree as three.js stands it: its own matrix.
            const girth = trunk.radius / reference.radius;
            const matrix = new THREE.Matrix4().compose(
                new THREE.Vector3(trunk.x, 0, trunk.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), trunk.turn),
                new THREE.Vector3(girth * reference.height, trunk.height, girth * reference.height)
            );
            const limbs = tree.segments.map((limb) => ({
                stub: Boolean(limb.stub),
                from: new THREE.Vector3(...limb.from).applyMatrix4(matrix), to: new THREE.Vector3(...limb.to).applyMatrix4(matrix)
            }));
            const line = new THREE.Line3();
            const nearest = new THREE.Vector3();
            for (let i = 0; i < arrays.kept[t]; i++, leaf++) {
                const v = leaf * 4;
                const stalk = new THREE.Vector3().fromArray(arrays.position, v * 3);
                let off = Infinity;
                let on = null;
                for (const limb of limbs) {
                    line.set(limb.from, limb.to).closestPointToPoint(stalk, true, nearest);
                    const d = nearest.distanceTo(stalk);
                    if (d < off) { off = d; on = limb; }
                }
                if (off > 0.002) throw new Error(`leaf ${leaf} is ${off} m off its tree`);
                if (on.stub) stubs += 1;
                // The bend is the one woodsview.js gives a corner of the
                // tree at that height.
                const bend = bendOf(stalk.y / trunk.height, tree.fork);
                for (let c = 0; c < 4; c++) {
                    if (Math.abs(arrays.bend[v + c] - bend) > 1e-3) throw new Error(`leaf ${leaf} bends ${arrays.bend[v + c]}, its limb ${bend}`);
                    if (Math.abs(arrays.root[(v + c) * 2] - trunk.x) > 1e-4 || Math.abs(arrays.root[(v + c) * 2 + 1] - trunk.z) > 1e-4) throw new Error('another tree\'s wind');
                }
            }
        });
        expect(leaf).toBe(F.mobile);
        // A few on the dead stubs low on the trunk, where the beam goes.
        expect(stubs).toBeGreaterThan(F.mobile * F.stubs * 0.5);
        expect(stubs).toBeLessThan(F.mobile * F.stubs * 1.8);
    });

    test('NO BIGGER THAN A HAND, hanging, and turning about a stalk that stays where it is', () => {
        for (let leaf = 0; leaf < F.mobile; leaf++) {
            const at = (c) => new THREE.Vector3().fromArray(arrays.position, (leaf * 4 + c) * 3);
            const flap = (c) => new THREE.Vector3().fromArray(arrays.flap, (leaf * 4 + c) * 3).length();
            const long = at(0).distanceTo(at(3));
            if (long < F.size[0] - 1e-4 || long > F.size[1] + 1e-4) throw new Error(`${long} m long`);
            if (at(3).y >= at(0).y) throw new Error('growing up');
            if (flap(0) !== 0) throw new Error('its stalk moves');
            // The tip goes farthest, and never farther than its own length
            // and a half at the hardest (`LEAF_SWAY`: a wave of one and a
            // half of a half, on both together).
            if (!(flap(3) > flap(1) && flap(3) < long * 1.1)) throw new Error('its tip');
        }
        expect(F.size[1]).toBeLessThan(0.3);
        expect(F.flutter[1]).toBeLessThan(1);
    });
});

describe('IN THE SCENE', () => {
    test('one draw each, matte, in the night\'s fade, throwing no shadow; fewer on a phone; and none where they are turned off', () => {
        const make = (config, mobile) => WV.createWoodsView(L.buildScene(config, { aspect: 16 / 9 }).scene, config, woods, { mobile });
        const [desk, phone] = [make(C, false), make(C, true)];
        for (const view of [desk, phone]) {
            for (const mesh of [view.shrubs, view.foliage]) {
                expect(mesh.isMesh).toBe(true);
                expect(mesh.material.isMeshLambertMaterial).toBe(true);
                expect(mesh.material.fog).toBe(true);
                expect(mesh.material.transparent).toBe(false);
                // The only shadows are of what the rule says is in the way.
                expect(mesh.castShadow).toBe(false);
            }
        }
        const count = (mesh) => mesh.geometry.index.count / 6;
        expect([count(desk.shrubs), count(phone.shrubs)]).toEqual([S.count, S.mobile]);
        expect([count(desk.foliage), count(phone.foliage)]).toEqual([F.count, F.mobile]);
        // The bushes are cut out of their picture, not blended.
        expect(desk.shrubs.material.alphaTest).toBe(S.cutout);
        const none = make({ ...C, scenery: { ...C.scenery, shrubs: false, leaves: false } }, false);
        expect(none.shrubs).toBe(null);
        expect(none.foliage).toBe(null);
        none.blow(1 / 60, { wind: 1, gust: 1 });
    });
});
