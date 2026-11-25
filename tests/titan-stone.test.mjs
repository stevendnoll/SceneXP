// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * What a titan is made of (www/titan/js/stone.js, and titanview.js which
 * makes meshes of it): a rock for each bone, the plates that break away, the
 * seams that burn hotter, the apex's own silhouette, and the crumble.
 *
 * THE CLAIM THAT MATTERS MOST IS THAT STONE IS NEVER DRAWN OUTSIDE WHAT IS
 * SCORED. The rules score a box a bone (zones.js). Until T5 the box was
 * what was drawn. Now a rock is, and a rock that stood outside its box
 * would be stone a round passed through. So every vertex of every rock, on
 * every kind of titan, in every pose, is held inside its bone's box, and
 * the rock is held to filling most of it, so the box is not scored where
 * there is plainly air either.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const { seeded, rockUnit, pieceOn, plateStands, platesLost, seamHeat, crumbleAt, crumbleOf } = await import('../www/titan/js/stone.js');
const { createTitanView } = await import('../www/titan/js/titanview.js');
const { BONES, buildOf, framesOf, boxOf } = await import('../www/titan/js/rig.js');
const { shapesOf, localOf } = await import('../www/titan/js/zones.js');
const { createTitan, stepTitan, hurtTitan, poseOf } = await import('../www/titan/js/titans.js');
const { buildScene } = await import('../www/titan/js/stage.js');

const LOOK = CONFIG.titans.look;
// A ROCK, AS THE RUBBLE OF THE CITY IS ONE. A titan's own blocks are plain
// boxes again (below), so what makes a rock a rock is held on a thing that
// still is one.
const ROCK = CONFIG.city.rubble.lump;
const KINDS = Object.keys(CONFIG.titans.kinds);

describe('a rock', () => {
    const rock = rockUnit(101, ROCK);

    test('the same rock for the same seed, and another for another', () => {
        expect(rockUnit(101, ROCK)).toEqual(rock);
        expect(Array.from(rockUnit(118, ROCK).positions)).not.toEqual(Array.from(rock.positions));
        const a = seeded(5);
        const b = seeded(5);
        expect([a(), a(), a()]).toEqual([b(), b(), b()]);
        expect(seeded(6)()).not.toBe(seeded(5)());
    });

    test('IT NEVER LEAVES ITS CUBE: every vertex is inside one unit, and it reaches most of the way to every face', () => {
        const reach = [[1, -1], [1, -1], [1, -1]];
        for (let i = 0; i < rock.positions.length; i += 3) {
            for (let axis = 0; axis < 3; axis++) {
                const v = rock.positions[i + axis];
                expect(Math.abs(v)).toBeLessThanOrEqual(0.5);
                reach[axis][0] = Math.min(reach[axis][0], v);
                reach[axis][1] = Math.max(reach[axis][1], v);
            }
        }
        for (const [low, high] of reach) {
            // A face is pulled in by a tenth of the inset at most.
            expect(low).toBeLessThan(-0.5 + ROCK.inset * 0.11);
            expect(high).toBeGreaterThan(0.5 - ROCK.inset * 0.11);
        }
        // Its corners are knocked in: nothing is left at a cube's corner.
        let nearest = Infinity;
        for (let i = 0; i < rock.positions.length; i += 3) {
            nearest = Math.min(nearest, Math.hypot(0.5 - Math.abs(rock.positions[i]), 0.5 - Math.abs(rock.positions[i + 1]), 0.5 - Math.abs(rock.positions[i + 2])));
        }
        expect(nearest).toBeGreaterThan(ROCK.inset * 0.4);
    });

    test('it is closed and faces out: every triangle looks away from the middle, and every edge is shared by two', () => {
        expect(rock.triangles).toBe(rock.positions.length / 9);
        // Two triangles a face of the cut block: 2 by 3 by 2.
        expect(rock.triangles).toBe(2 * 2 * (2 * 3 + 3 * 2 + 2 * 2));
        const edges = new Map();
        for (let t = 0; t < rock.triangles; t++) {
            const p = [0, 1, 2].map((k) => [rock.positions[t * 9 + k * 3], rock.positions[t * 9 + k * 3 + 1], rock.positions[t * 9 + k * 3 + 2]]);
            const u = p[1].map((v, i) => v - p[0][i]);
            const w = p[2].map((v, i) => v - p[0][i]);
            const normal = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
            const middle = p[0].map((v, i) => (v + p[1][i] + p[2][i]) / 3);
            expect(normal[0] * middle[0] + normal[1] * middle[1] + normal[2] * middle[2]).toBeGreaterThan(0);
            const key = (q) => q.map((v) => v.toFixed(5)).join(',');
            for (let k = 0; k < 3; k++) {
                const edge = [key(p[k]), key(p[(k + 1) % 3])].sort().join('|');
                edges.set(edge, (edges.get(edge) || 0) + 1);
            }
        }
        expect([...edges.values()].every((count) => count === 2)).toBe(true);
    });

    test('EACH FACE IS A SHADE OF ITS OWN: one shade a triangle, between the stone\'s color and a little darker, and not all alike', () => {
        expect(rock.shades).toHaveLength(rock.triangles * 3);
        const seen = new Set();
        for (let t = 0; t < rock.triangles; t++) {
            const shade = rock.shades[t * 3];
            expect(rock.shades[t * 3 + 1]).toBe(shade);
            expect(rock.shades[t * 3 + 2]).toBe(shade);
            expect(shade).toBeLessThanOrEqual(1);
            expect(shade).toBeGreaterThanOrEqual(1 - ROCK.shade - 1e-6);
            seen.add(shade.toFixed(2));
        }
        expect(seen.size).toBeGreaterThan(8);
    });
});

describe('A TITAN IS HARD-EDGED SLABS (Steve\'s look at T6: "The titans looked better before the stone updates")', () => {
    const slab = rockUnit(101, LOOK.rock);

    test('nothing is knocked in, roughened or shaded: the config says so in three zeros', () => {
        expect(LOOK.rock).toEqual({ inset: 0, rough: 0, shade: 0 });
    });

    test('A BLOCK IS ITS BOX, EXACTLY: every vertex is on the cube\'s surface, and all eight corners are there', () => {
        const corners = new Set();
        for (let i = 0; i < slab.positions.length; i += 3) {
            const p = [slab.positions[i], slab.positions[i + 1], slab.positions[i + 2]];
            // On a face: at least one coordinate is at a half, and none is past it.
            expect(Math.max(...p.map(Math.abs))).toBeCloseTo(0.5, 9);
            if (p.every((v) => Math.abs(Math.abs(v) - 0.5) < 1e-9)) corners.add(p.map(Math.sign).join(','));
        }
        expect(corners.size).toBe(8);
    });

    test('every face is flat: each triangle lies in one of the cube\'s six planes, and the planes are all used', () => {
        const planes = new Set();
        for (let t = 0; t < slab.triangles; t++) {
            const p = [0, 1, 2].map((k) => [slab.positions[t * 9 + k * 3], slab.positions[t * 9 + k * 3 + 1], slab.positions[t * 9 + k * 3 + 2]]);
            const axis = [0, 1, 2].find((a) => p.every((q) => Math.abs(q[a] - p[0][a]) < 1e-9 && Math.abs(Math.abs(q[a]) - 0.5) < 1e-9));
            expect(axis).toBeDefined();
            planes.add(`${axis}:${Math.sign(p[0][axis])}`);
        }
        expect(planes.size).toBe(6);
    });

    test('ONE COLOR: no facet is darker than another, so the light alone shades it, and every block is the same block', () => {
        expect(Array.from(slab.shades).every((shade) => shade === 1)).toBe(true);
        // Another seed cuts its faces into triangles another way, and is
        // the same block: the same points, on the same six planes.
        const points = (unit) => {
            const out = new Set();
            for (let i = 0; i < unit.positions.length; i += 3) out.add([0, 1, 2].map((k) => unit.positions[i + k].toFixed(6)).join(','));
            return [...out].sort();
        };
        expect(points(rockUnit(118, LOOK.rock))).toEqual(points(slab));
    });

    test('and a rock is still a rock where one is wanted: the rubble and the sandbags are knocked in', () => {
        for (const lump of [CONFIG.city.rubble.lump, CONFIG.world.cap.lump]) {
            expect(lump.inset).toBeGreaterThan(0.2);
            expect(lump.shade).toBeGreaterThan(0.1);
        }
    });
});

describe('the pieces that lie on a bone', () => {
    const box = { size: [30, 26, 16], center: [0, 13, 0] };

    test('a piece is a share of its bone\'s box, placed from the box\'s middle', () => {
        expect(pieceOn(box, { at: [0, 0, 0], size: [1, 1, 1] })).toEqual(box);
        expect(pieceOn(box, { at: [0.25, 0.1, 0.5], size: [0.4, 0.5, 0.2] })).toEqual({ size: [12, 13, 3.2], center: [7.5, 15.6, 8] });
    });

    test('A PLATE BREAKS AWAY WHEN THE HEALTH PASSES IT, some at two thirds and the rest at one third', () => {
        const plates = LOOK.plates;
        expect(platesLost(plates, 1)).toBe(0);
        expect(platesLost(plates, 0.67)).toBe(0);
        const first = platesLost(plates, 0.66);
        expect(first).toBeGreaterThanOrEqual(2);
        expect(first).toBeLessThan(plates.length);
        expect(platesLost(plates, 0.34)).toBe(first);
        expect(platesLost(plates, 0.33)).toBe(plates.length);
        expect(platesLost(plates, 0)).toBe(plates.length);
        expect(plateStands({ until: 2 / 3 }, 2 / 3)).toBe(false);
        expect(plateStands({ until: 2 / 3 }, 0.7)).toBe(true);
        // Every plate is on a real bone, and they come in pairs or on the middle.
        for (const plate of plates) {
            expect(BONES.some((bone) => bone.name === plate.bone)).toBe(true);
            expect([1 / 3, 2 / 3]).toContain(plate.until);
        }
        expect(plates.filter((p) => p.at[0] > 0).length).toBe(plates.filter((p) => p.at[0] < 0).length);
    });

    test('ONLY THE APEX HAS A SILHOUETTE OF ITS OWN, AND IT HAS NO HORNS: a ridge down its back and a slab on each shoulder, on real bones', () => {
        expect(Object.keys(LOOK.crests)).toEqual(['apex']);
        for (const crest of LOOK.crests.apex) expect(BONES.some((bone) => bone.name === crest.bone)).toBe(true);
        // Two blocks leaning apart on a head are ears. Nothing stands on it.
        expect(LOOK.crests.apex.filter((c) => c.bone === 'head')).toHaveLength(0);
        expect(LOOK.crests.apex.filter((c) => c.name.startsWith('ridge')).length).toBeGreaterThanOrEqual(2);
        const slabs = LOOK.crests.apex.filter((c) => c.name.startsWith('boulder'));
        expect(slabs).toHaveLength(2);
        expect(Math.sign(slabs[0].at[0])).toBe(-Math.sign(slabs[1].at[0]));
        // The ridge is behind the chest, where the visitor sees it as an
        // outline when the apex turns or falls.
        for (const ridge of LOOK.crests.apex.filter((c) => c.name.startsWith('ridge'))) expect(ridge.at[2]).toBeLessThan(-0.5);
    });
});

describe('a seam burns hotter, and a fallen titan crumbles', () => {
    test('whole, a seam is its own color, and with nothing left it is the hot one, and it only ever gets hotter', () => {
        const rgb = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
        expect(seamHeat(1, LOOK.seam, LOOK.seamHot)).toEqual(rgb(LOOK.seam));
        expect(seamHeat(0, LOOK.seam, LOOK.seamHot)).toEqual(rgb(LOOK.seamHot));
        expect(seamHeat(7, LOOK.seam, LOOK.seamHot)).toEqual(rgb(LOOK.seam));
        expect(seamHeat(-1, LOOK.seam, LOOK.seamHot)).toEqual(rgb(LOOK.seamHot));
        let last = 0;
        for (let share = 1; share >= 0; share -= 0.1) {
            const light = seamHeat(share, LOOK.seam, LOOK.seamHot).reduce((n, v) => n + v, 0);
            expect(light).toBeGreaterThanOrEqual(last);
            last = light;
        }
        // Hotter is brighter on every channel.
        rgb(LOOK.seamHot).forEach((v, i) => expect(v).toBeGreaterThanOrEqual(rgb(LOOK.seam)[i]));
    });

    test('IT FALLS APART, A PIECE AT A TIME: all of every piece at first, none of any at the end, and the first is gone before the last begins', () => {
        const count = 16;
        for (let i = 0; i < count; i++) {
            expect(crumbleAt(i, count, 0)).toBe(1);
            expect(crumbleAt(i, count, 1)).toBe(0);
            let last = 1;
            for (let u = 0; u <= 1.0001; u += 0.05) {
                const left = crumbleAt(i, count, u);
                expect(left).toBeLessThanOrEqual(last + 1e-12);
                last = left;
            }
        }
        expect(crumbleAt(0, count, 0.5)).toBe(0);
        expect(crumbleAt(count - 1, count, 0.45)).toBe(1);
        expect(crumbleAt(8, count, 0.5)).toBeCloseTo(0.5, 12);
        expect(crumbleAt(3, count, -4)).toBe(1);
        expect(crumbleAt(3, count, 9)).toBe(0);
    });

    test('a titan crumbles for as long as the rules let it lie: not while it is falling, and all of it by the time it is gone', () => {
        const lie = CONFIG.fall.lie;
        expect(crumbleOf(null, lie)).toBe(0);
        expect(crumbleOf({ t: 1, seconds: 2.6 }, lie)).toBe(0);
        expect(crumbleOf({ t: 2.6, seconds: 2.6 }, lie)).toBe(0);
        expect(crumbleOf({ t: 2.6 + lie / 2, seconds: 2.6 }, lie)).toBeCloseTo(0.5, 12);
        expect(crumbleOf({ t: 2.6 + lie, seconds: 2.6 }, lie)).toBe(1);
        expect(crumbleOf({ t: 99, seconds: 2.6 }, lie)).toBe(1);
    });
});

describe('as it is drawn, on real three.js', () => {
    let THREE;
    beforeAll(async () => {
        THREE = await loadRealThree();
        globalThis.THREE = THREE;
    });
    afterAll(() => { delete globalThis.THREE; });

    /** A titan of a kind in each of the poses the rules hold. */
    function posed(kind) {
        const level = CONFIG.difficulty.medium;
        const make = () => createTitan(1, { kind, lane: kind === 'apex' ? 3 : 2 }, CONFIG, level, { risen: true });
        const run = (titan, seconds) => { for (let i = 0; i < Math.round(seconds * 30); i++) stepTitan(titan, 1 / 30, CONFIG, []); return titan; };
        const walking = run(make(), 20);
        const standing = run(make(), 140);
        const struck = make();
        run(struck, 140);
        while (struck.state !== 'striking') stepTitan(struck, 1 / 30, CONFIG, []);
        const kneeling = run(make(), 30);
        hurtTitan(kneeling, { amount: CONFIG.stagger.need, zone: 'knee', side: 'L', cause: 'gun' }, CONFIG, []);
        run(kneeling, 2);
        const falling = run(make(), 30);
        hurtTitan(falling, { amount: 1e9, zone: 'chest', cause: 'air', away: 1 }, CONFIG, []);
        run(falling, 1.5);
        return { walking, standing, struck, kneeling, falling };
    }

    test('STONE IS NEVER DRAWN OUTSIDE WHAT IS SCORED: every vertex of every bone\'s rock is in that bone\'s box, for every kind in every pose', () => {
        let checked = 0;
        const point = new THREE.Vector3();
        for (const kind of KINDS) {
            const view = createTitanView(buildOf(kind, CONFIG.titans), CONFIG);
            for (const titan of Object.values(posed(kind))) {
                const placed = poseOf(titan, CONFIG);
                view.apply(placed.pose, placed.place);
                view.group.updateMatrixWorld(true);
                const frames = framesOf(titan.build, placed.pose, placed.place);
                for (const shape of shapesOf(titan.build)) {
                    const mesh = view.group.getObjectByName(`${shape.name}-box`);
                    const position = mesh.geometry.getAttribute('position');
                    let widest = [0, 0, 0];
                    for (let i = 0; i < position.count; i++) {
                        point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
                        const local = localOf(frames[shape.bone], [point.x, point.y, point.z]);
                        for (let axis = 0; axis < 3; axis++) {
                            const off = Math.abs(local[axis] - shape.center[axis]);
                            if (off > shape.half[axis] + 1e-3) throw new Error(`${kind}: ${shape.name}'s rock is outside its box by ${(off - shape.half[axis]).toFixed(3)} m`);
                            widest[axis] = Math.max(widest[axis], off / shape.half[axis]);
                        }
                    }
                    // And it IS its box: out to every face of it.
                    for (const reach of widest) expect(reach).toBeGreaterThan(0.999);
                    checked += 1;
                }
            }
        }
        expect(checked).toBe(KINDS.length * 5 * 16);
    });

    test('every bone has a block of its own, in the one stone material, and its corners are its box\'s corners', () => {
        const build = buildOf('walker', CONFIG.titans);
        const view = createTitanView(build, CONFIG);
        const blocks = new Set();
        for (const bone of BONES) {
            const mesh = view.group.getObjectByName(`${bone.name}-box`);
            expect(mesh.material).toBe(view.stone);
            expect(mesh.geometry.getAttribute('color').count).toBe(mesh.geometry.getAttribute('position').count);
            blocks.add(mesh.geometry);
            // As large as the box the rules score, to the millimeter.
            mesh.geometry.computeBoundingBox();
            const size = new THREE.Vector3();
            mesh.geometry.boundingBox.getSize(size);
            const box = boxOf(build, bone);
            expect(size.x * mesh.scale.x).toBeCloseTo(box.size[0], 3);
            expect(size.y * mesh.scale.y).toBeCloseTo(box.size[1], 3);
            expect(size.z * mesh.scale.z).toBeCloseTo(box.size[2], 3);
        }
        expect(blocks.size).toBe(BONES.length);
        expect(view.stone.vertexColors).toBe(true);
        expect(view.stone.flatShading).toBe(true);
        expect(view.stone.fog).toBe(true);
        expect(view.stone.color.getHex(THREE.SRGBColorSpace)).toBe(LOOK.stone);
    });

    test('THE PLATES BREAK AWAY AS IT IS HURT, each once, and are all back when the view is another titan\'s', () => {
        const view = createTitanView(buildOf('walker', CONFIG.titans), CONFIG);
        const stand = { x: 0, y: view.build.hipHeight, z: -200, heading: 0 };
        const up = () => view.plates.filter(({ mesh }) => mesh.visible).length;
        view.apply({}, stand, { share: 1 });
        expect(up()).toBe(LOOK.plates.length);
        expect(view.lost).toBe(0);
        view.apply({}, stand, { share: 0.6 });
        expect(view.lost).toBe(platesLost(LOOK.plates, 0.6));
        expect(up()).toBe(LOOK.plates.length - view.lost);
        expect(view.plates.find(({ plate }) => plate.name === 'chest-L').mesh.visible).toBe(false);
        expect(view.plates.find(({ plate }) => plate.name === 'brow').mesh.visible).toBe(true);
        view.apply({}, stand, { share: 0.2 });
        expect(up()).toBe(0);
        // With nothing said of its health, it is whole.
        view.rebuild(buildOf('brute', CONFIG.titans));
        expect(up()).toBe(LOOK.plates.length);
        view.apply({}, stand);
        expect(up()).toBe(LOOK.plates.length);
    });

    test('a plate lies ON its bone: it stands a little proud of the box, and no more than a fifth of the bone\'s depth', () => {
        const build = buildOf('walker', CONFIG.titans);
        const view = createTitanView(build, CONFIG);
        view.apply({}, { x: 0, y: build.hipHeight, z: 0, heading: 0 });
        view.group.updateMatrixWorld(true);
        for (const { plate, mesh } of view.plates) {
            const bone = BONES.find((one) => one.name === plate.bone);
            const box = boxOf(build, bone);
            const want = pieceOn(box, plate);
            expect(mesh.scale.x).toBeCloseTo(want.size[0], 6);
            expect(mesh.position.y).toBeCloseTo(want.center[1], 6);
            for (let axis = 0; axis < 3; axis++) {
                const proud = Math.abs(want.center[axis] - box.center[axis]) + want.size[axis] / 2 - box.size[axis] / 2;
                expect(proud).toBeLessThan(box.size[axis] * 0.2);
            }
        }
    });

    test('ONLY AN APEX WEARS ITS RIDGE AND ITS SHOULDERS: the same view shows them as an apex and hides them as anything else', () => {
        const view = createTitanView(buildOf('walker', CONFIG.titans), CONFIG);
        const worn = () => view.crests.filter((mesh) => mesh.visible).length;
        expect(view.crests).toHaveLength(LOOK.crests.apex.length);
        expect(worn()).toBe(0);
        view.rebuild(buildOf('apex', CONFIG.titans));
        expect(worn()).toBe(LOOK.crests.apex.length);
        // Each on the bone it belongs to, leaning as the config says.
        view.crests.forEach((mesh, i) => {
            expect(mesh.parent).toBe(view.bones[LOOK.crests.apex[i].bone]);
            expect(mesh.rotation.z).toBe(LOOK.crests.apex[i].lean);
        });
        // NOTHING STANDS OVER ITS HEAD. It is as tall as its build says and
        // no taller, and it is wider at the shoulder for its slabs.
        view.apply({}, { x: 0, y: view.build.hipHeight, z: 0, heading: 0 });
        view.group.updateMatrixWorld(true);
        const apex = new THREE.Box3().setFromObject(view.bones.pelvis);
        expect(apex.max.y).toBeLessThan(view.build.height + 0.01);
        expect(apex.max.y).toBeGreaterThan(view.build.height - 0.01);
        view.rebuild(buildOf('strider', CONFIG.titans));
        expect(worn()).toBe(0);
    });

    test('its seams burn hotter the more it is hurt, at the same distance', () => {
        const view = createTitanView(buildOf('walker', CONFIG.titans), CONFIG);
        const stand = { x: 0, y: view.build.hipHeight, z: -200, heading: 0 };
        const light = (share) => { view.apply({}, stand, { share }); return view.seam.color.r + view.seam.color.g + view.seam.color.b; };
        const whole = light(1);
        const half = light(0.5);
        const nearly = light(0.05);
        expect(half).toBeGreaterThan(whole);
        expect(nearly).toBeGreaterThan(half);
        view.apply({}, stand, { share: 1 });
        expect(view.seam.color.getHex(THREE.SRGBColorSpace)).toBe(LOOK.seam);
    });

    test('A FALLEN TITAN CRUMBLES AND DOES NOT VANISH: its pieces shrink away one after another, and the view is whole again for the next titan', () => {
        const view = createTitanView(buildOf('walker', CONFIG.titans), CONFIG);
        const stand = { x: 0, y: view.build.hipHeight, z: -200, heading: 0 };
        const sizes = () => view.pieces.map((piece) => piece.mesh.scale.x / piece.size[0]);
        view.apply({}, stand, { crumble: 0 });
        expect(sizes().every((s) => Math.abs(s - 1) < 1e-9)).toBe(true);
        view.apply({}, stand, { crumble: 0.5 });
        const mid = sizes();
        expect(mid[0]).toBeCloseTo(0, 9);
        expect(mid[mid.length - 1]).toBeGreaterThan(0.9);
        expect(mid.filter((s) => s > 0.01 && s < 0.99).length).toBeGreaterThan(3);
        view.apply({}, stand, { crumble: 1 });
        expect(sizes().every((s) => s < 1e-9)).toBe(true);
        // Every piece of stone crumbles: the bones, the knees, the plates.
        expect(view.pieces.length).toBe(BONES.length + 2 + LOOK.plates.length + LOOK.crests.apex.length);
        view.rebuild(buildOf('walker', CONFIG.titans));
        view.apply({}, stand);
        expect(sizes().every((s) => Math.abs(s - 1) < 1e-9)).toBe(true);
    });

    test('nothing new is exempt from the fog: plates and horns are stone, and stone takes it', () => {
        const built = buildScene(CONFIG, { aspect: 16 / 9 });
        const view = createTitanView(buildOf('apex', CONFIG.titans), CONFIG);
        built.scene.add(view.group);
        let stone = 0;
        view.group.traverse((node) => {
            if (!node.isMesh || !/^(plate|crest)-/.test(node.name)) return;
            stone += 1;
            expect(node.material).toBe(view.stone);
            expect(node.material.fog).toBe(true);
        });
        expect(stone).toBe(LOOK.plates.length + LOOK.crests.apex.length);
    });
});
