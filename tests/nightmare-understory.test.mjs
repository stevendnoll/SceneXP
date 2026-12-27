// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The leaves that have not come down (www/nightmare/js/understory.js, Steve,
 * 2026-12-22: "some dead leaves on the tree branches that blow in the wind").
 *
 * WHAT IS HELD. A leaf is on its limb, and takes that limb's own share of the
 * wind, so it is never parted from it.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { NIGHTMARE_CONFIG } = await import('../www/nightmare/js/config.js');
const { walkRules } = await import('../www/nightmare/js/walkground.js');
const U = await import('../www/nightmare/js/understory.js');
const W = await import('../www/nightmare/js/woods.js');
const WV = await import('../www/nightmare/js/woodsview.js');
const L = await import('../www/nightmare/js/stage.js');

const C = walkRules(NIGHTMARE_CONFIG);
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
    test('one draw, matte, in the fog, throwing no shadow, and fewer of them on a phone', () => {
        for (const mobile of [false, true]) {
            const { foliage } = WV.createWoodsView(L.buildScene(C, { aspect: 16 / 9 }).scene, C, woods, { mobile });
            expect(foliage.isMesh).toBe(true);
            expect(foliage.material.isMeshLambertMaterial).toBe(true);
            expect(foliage.material.fog).toBe(true);
            expect(foliage.material.transparent).toBe(false);
            // The only shadows are of what the rule says is in the way.
            expect(foliage.castShadow).toBe(false);
            expect(foliage.geometry.index.count / 6).toBe(mobile ? F.mobile : F.count);
        }
    });
});
