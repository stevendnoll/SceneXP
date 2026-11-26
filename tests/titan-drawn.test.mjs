// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * What is drawn, measured on real three.js through the real camera.
 *
 * The test stub's meshes have no vertices and its cameras project nothing,
 * so every claim about what a visitor SEES is made here: how much of the
 * frame a titan fills, whether its head is out of the top at the line, and
 * whether the skeleton the rules will use is the skeleton on the screen.
 *
 * TWO REQUIREMENTS OF THE PRD (8.1) ARE HELD HERE AS PROPERTIES:
 *
 *   - a standard titan fills at least a fifth of the frame's height when it
 *     has emerged, on a wide screen and on a phone held upright;
 *   - at the line, with the gun level, its head is out of the top of the
 *     frame, and the gun can be raised far enough to find it.
 *
 * The first one failed on the phone at the lens the plan started with (72
 * degrees gave 18 percent), which is why `lens.tallFov` is what it is. A
 * frame is a tangent, not an angle, and the plan's arithmetic had treated it
 * as an angle.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const { buildLanes, laneById, walkedAtRange } = await import('../www/titan/js/field.js');
const { BONES, buildOf, framesOf, pointIn, jointsOf } = await import('../www/titan/js/rig.js');
const { placeWalker, placeStanding, walkPose } = await import('../www/titan/js/gait.js');
const {
    fovFor, acrossFor, aimCamera, aimDirection, turnByAim, gunPoint, skyColorAt, rgbOf, buildScene
} = await import('../www/titan/js/stage.js');
const { createTitanView, seamColorAt, blotOpacity, woundOn, woundHeat } = await import('../www/titan/js/titanview.js');
const { createGunView, reloadPose, swapPose, bodyAt } = await import('../www/titan/js/gunview.js');
const { shapesOf, cornersOf, firstHit } = await import('../www/titan/js/zones.js');
const { createTitan, stepTitan, hurtTitan, poseOf } = await import('../www/titan/js/titans.js');

const DEG = Math.PI / 180;
// A desktop window, a phone held upright, a taller phone still, and a phone
// on its side. The two upright ones are held by different numbers: `tall`
// by the lens's `minAcross`, and `taller` by its `tallFov`, which only
// starts to bind once a frame is narrower than about 9 by 20.
const SHAPES = [['wide', 16 / 9], ['tall', 9 / 19.5], ['taller', 9 / 21], ['flat', 19.5 / 9]];
const KINDS = Object.keys(CONFIG.titans.kinds);
const lanes = buildLanes(CONFIG);

let THREE;
beforeAll(async () => {
    THREE = await loadRealThree();
    globalThis.THREE = THREE;
});
afterAll(() => { delete globalThis.THREE; });

/** The game's camera for a frame shape, pointed. */
function cameraFor(aspect, yaw = 0, pitch = 0) {
    const camera = new THREE.PerspectiveCamera(fovFor(aspect, CONFIG.lens), aspect, CONFIG.lens.near, CONFIG.lens.far);
    camera.position.set(0, CONFIG.seat.eyeHeight, 0);
    camera.rotation.order = 'YXZ';
    aimCamera(camera, yaw, pitch);
    camera.updateMatrixWorld(true);
    return camera;
}

/** Where a world point lands in the frame: -1 is the bottom edge, +1 the top. */
const heightIn = (camera, point) => new THREE.Vector3(point[0], point[1], point[2]).project(camera).y;

describe('the lens', () => {
    test('a wide screen gets the wide lens, and a tall one opens up to keep its width', () => {
        expect(fovFor(16 / 9, CONFIG.lens)).toBe(CONFIG.lens.wideFov);
        expect(fovFor(4 / 3, CONFIG.lens)).toBe(CONFIG.lens.wideFov);
        expect(fovFor(1, CONFIG.lens)).toBe(CONFIG.lens.wideFov);
        const tall = fovFor(9 / 19.5, CONFIG.lens);
        expect(tall).toBeGreaterThan(CONFIG.lens.wideFov);
        expect(tall).toBeLessThanOrEqual(CONFIG.lens.tallFov);
        expect(acrossFor(9 / 19.5, tall)).toBeCloseTo(CONFIG.lens.minAcross, 6);
        // Taller still, and it stops opening.
        expect(fovFor(9 / 30, CONFIG.lens)).toBe(CONFIG.lens.tallFov);
        expect(fovFor(0, CONFIG.lens)).toBe(CONFIG.lens.wideFov);
        expect(acrossFor(16 / 9, 60)).toBeCloseTo(91.4928, 3);
    });

    test('the camera three builds from it has that field of view across', () => {
        for (const [, aspect] of SHAPES) {
            const camera = cameraFor(aspect);
            // A point on the right-hand edge of the frame, straight ahead in height.
            const across = acrossFor(aspect, camera.fov) * DEG / 2;
            const edge = [Math.sin(across) * 100, CONFIG.seat.eyeHeight, -Math.cos(across) * 100];
            expect(new THREE.Vector3(...edge).project(camera).x).toBeCloseTo(1, 6);
        }
    });
});

describe('aiming', () => {
    test('the plain arithmetic points where the camera points', () => {
        for (const [yaw, pitch] of [[0, 0], [0.4, 0.2], [-1.1, 0.9], [0.7, -0.1]]) {
            const camera = cameraFor(16 / 9, yaw, pitch);
            const real = camera.getWorldDirection(new THREE.Vector3());
            const mine = aimDirection(yaw, pitch);
            expect(mine.x).toBeCloseTo(real.x, 12);
            expect(mine.y).toBeCloseTo(real.y, 12);
            expect(mine.z).toBeCloseTo(real.z, 12);
        }
        // Yaw is to the right and pitch is up.
        expect(aimDirection(0.3, 0).x).toBeGreaterThan(0);
        expect(aimDirection(0, 0.3).y).toBeGreaterThan(0);
        expect(aimDirection(0, 0)).toEqual({ x: 0, y: 0, z: -1 });
    });

    test('THE MUZZLE IS WHERE THE ARITHMETIC SAYS: the marker on the real gun agrees', () => {
        const { camera } = buildScene(CONFIG, { aspect: 16 / 9 });
        const gun = createGunView(camera, CONFIG);
        for (const [yaw, pitch] of [[0, 0], [0.5, 0.3], [-1.0, 1.1], [0.9, -0.12]]) {
            aimCamera(camera, yaw, pitch);
            camera.updateMatrixWorld(true);
            const real = gun.tip.getWorldPosition(new THREE.Vector3());
            const mine = gunPoint(CONFIG.gun.muzzle, yaw, pitch, CONFIG.seat.eyeHeight);
            expect(mine.x).toBeCloseTo(real.x, 10);
            expect(mine.y).toBeCloseTo(real.y, 10);
            expect(mine.z).toBeCloseTo(real.z, 10);
        }
        expect(turnByAim({ x: 0, y: 0, z: -1 }, 0.4, 0.2)).toEqual(aimDirection(0.4, 0.2));
    });

    test('the gun sits low: its muzzle is in the frame and below the middle of it', () => {
        for (const [, aspect] of SHAPES) {
            const camera = cameraFor(aspect);
            const m = gunPoint(CONFIG.gun.muzzle, 0, 0, CONFIG.seat.eyeHeight);
            const y = heightIn(camera, [m.x, m.y, m.z]);
            expect(y).toBeLessThan(-0.2);
            expect(y).toBeGreaterThan(-1);
        }
    });
});

describe('THE RELOAD IS SEEN AT THE GUN (PRD 10.2.1, TASKS T3)', () => {
    const LOOK = CONFIG.gunView.reload;
    const REST = { dip: 0, roll: 0, can: 0 };

    test('AT REST AT BOTH ENDS, and outside a reload: it begins and ends without a jump', () => {
        for (const share of [0, 1, -0.2, 1.4, null, undefined, NaN]) expect([share, reloadPose(share, LOOK)]).toEqual([share, REST]);
        // And it leaves and comes back to rest smoothly: a frame in, it has barely moved.
        const frame = 1 / (CONFIG.gun.reload * CONFIG.sim.hz);
        for (const share of [frame, 1 - frame]) {
            const pose = reloadPose(share, LOOK);
            expect(pose.dip).toBeLessThan(LOOK.dip * 0.01);
            expect(pose.can).toBe(0);
        }
    });

    test('never a jump: from one frame of a reload to the next, nothing moves more than a little', () => {
        const frames = CONFIG.gun.reload * CONFIG.sim.hz;
        let before = reloadPose(0, LOOK);
        for (let i = 1; i <= frames; i++) {
            const now = reloadPose(i / frames, LOOK);
            expect(Math.abs(now.dip - before.dip)).toBeLessThan(LOOK.dip * 0.07);
            expect(Math.abs(now.roll - before.roll)).toBeLessThan(LOOK.roll * 0.07);
            expect(Math.abs(now.can - before.can)).toBeLessThan(LOOK.drop * 0.07);
            before = now;
        }
    });

    test('down, held while the can is changed, and level again: the can leaves only once the gun is down and is back before it rises', () => {
        // Fully down through the middle.
        for (const share of [0.25, 0.4, 0.5, 0.6, 0.75]) {
            expect(reloadPose(share, LOOK).dip).toBeCloseTo(LOOK.dip, 9);
            expect(reloadPose(share, LOOK).roll).toBeCloseTo(LOOK.roll, 9);
        }
        // The can is all the way out between a third and just past half.
        for (const share of [0.36, 0.45, 0.54]) expect(reloadPose(share, LOOK).can).toBeCloseTo(LOOK.drop, 9);
        // Still on the gun as it starts to tip, and back on before it levels.
        expect(reloadPose(0.15, LOOK).can).toBe(0);
        expect(reloadPose(0.8, LOOK).can).toBeCloseTo(0, 9);
        expect(reloadPose(0.1, LOOK).dip).toBeGreaterThan(0);
        expect(reloadPose(0.9, LOOK).dip).toBeGreaterThan(0);
        // Nothing ever past its limit.
        for (let share = 0; share <= 1; share += 0.01) {
            const pose = reloadPose(share, LOOK);
            expect(pose.dip >= 0 && pose.dip <= LOOK.dip + 1e-12).toBe(true);
            expect(pose.can >= 0 && pose.can <= LOOK.drop + 1e-12).toBe(true);
        }
    });

    describe('on the real gun', () => {
        let camera;
        let gun;
        const at = (object) => object.getWorldPosition(new THREE.Vector3());
        beforeEach(() => {
            camera = cameraFor(16 / 9);
            gun = createGunView(camera, CONFIG);
            camera.updateMatrixWorld(true);
        });

        test('the ammunition can is on the gun\'s left, in the frame on every screen, and below the middle of it', () => {
            for (const [name, aspect] of SHAPES) {
                const cam = cameraFor(aspect);
                const view = createGunView(cam, CONFIG);
                cam.updateMatrixWorld(true);
                const can = at(view.can).project(cam);
                expect([name, can.x < 0, can.x > -1, can.y < -0.2, can.y > -1]).toEqual([name, true, true, true, true]);
                // Its belt runs up from it toward the gun.
                const feed = at(view.feed);
                expect(feed.y).toBeGreaterThan(at(view.can).y);
                expect(Math.abs(feed.x)).toBeLessThan(Math.abs(at(view.can).x));
            }
        });

        test('at rest it is the gun it always was: nothing turned, and the muzzle where the tracers leave it', () => {
            const pose = gun.apply({ reload: null });
            camera.updateMatrixWorld(true);
            expect(pose).toEqual({ ...REST, weapon: 'mg' });
            expect(gun.body.rotation.x).toBeCloseTo(0, 12);
            expect(gun.body.rotation.z).toBeCloseTo(0, 12);
            const tip = at(gun.tip);
            const mine = gunPoint(CONFIG.gun.muzzle, 0, 0, CONFIG.seat.eyeHeight);
            expect([tip.x, tip.y, tip.z].map((v) => Number(v.toFixed(9)))).toEqual([mine.x, mine.y, mine.z].map((v) => Number(v.toFixed(9))));
            expect(gun.feed.visible).toBe(true);
        });

        test('mid-reload the muzzle is down, the gun leans away from the can, and the can has dropped out of the frame', () => {
            const rest = { tip: at(gun.tip), can: at(gun.can) };
            const pose = gun.apply({ reload: 0.45 });
            camera.updateMatrixWorld(true);
            expect(pose.dip).toBeCloseTo(LOOK.dip, 9);
            const tip = at(gun.tip);
            // The muzzle has come down by about its distance from the mount times the tip.
            expect(rest.tip.y - tip.y).toBeGreaterThan(0.2);
            // It is still in the frame: the gun tips, it does not leave.
            expect(tip.clone().project(camera).y).toBeGreaterThan(-1);
            // Leaning to the right: the left plate of the shield is the higher one.
            const plates = gun.body.children.filter((child) => child.name === 'shield').map(at).sort((a, b) => a.x - b.x);
            expect(plates[0].y).toBeGreaterThan(plates[1].y);
            // The can is gone below the frame, and its belt with it.
            expect(at(gun.can).y).toBeLessThan(rest.can.y - LOOK.drop * 0.8);
            expect(at(gun.can).project(camera).y).toBeLessThan(-1);
            expect(gun.feed.visible).toBe(false);
        });

        test('IT TURNS ABOUT ITS MOUNT, NOT ABOUT THE EYE: the shield barely moves while the muzzle swings', () => {
            const before = gun.body.children.filter((child) => child.name === 'shield').map(at);
            const tipBefore = at(gun.tip);
            gun.apply({ reload: 0.5 });
            camera.updateMatrixWorld(true);
            const after = gun.body.children.filter((child) => child.name === 'shield').map(at);
            const moved = Math.max(...after.map((p, i) => p.distanceTo(before[i])));
            expect(moved).toBeLessThan(0.06);
            expect(at(gun.tip).distanceTo(tipBefore)).toBeGreaterThan(moved * 4);
        });

        test('when the reload ends everything is exactly where it was', () => {
            const rest = { tip: at(gun.tip), can: at(gun.can) };
            for (const share of [0.1, 0.45, 0.9]) gun.apply({ reload: share });
            gun.apply({ reload: null });
            camera.updateMatrixWorld(true);
            expect(at(gun.tip).distanceTo(rest.tip)).toBeLessThan(1e-9);
            expect(at(gun.can).distanceTo(rest.can)).toBeLessThan(1e-9);
            expect(gun.feed.visible).toBe(true);
        });
    });

    describe('THE CAN IS SMALL, AND HARD AGAINST THE BARREL (Steve\'s captures, 2026-11-24)', () => {
        const SPEC = CONFIG.gunView.can;
        const BARREL = 0.1;

        /** The rectangle a set of world points covers in the frame, x and y from -1 to 1. */
        function rectOf(points, camera) {
            const seen = points.map((p) => new THREE.Vector3(p[0], p[1], p[2]).project(camera));
            return {
                x0: Math.min(...seen.map((v) => v.x)), x1: Math.max(...seen.map((v) => v.x)),
                y0: Math.min(...seen.map((v) => v.y)), y1: Math.max(...seen.map((v) => v.y))
            };
        }
        const areaOf = (r) => Math.max(0, r.x1 - r.x0) * Math.max(0, r.y1 - r.y0);
        const overlap = (a, b) => areaOf({
            x0: Math.max(a.x0, b.x0), x1: Math.min(a.x1, b.x1), y0: Math.max(a.y0, b.y0), y1: Math.min(a.y1, b.y1)
        });
        /** The can's eight corners in the world, on a gun built onto `camera`. */
        function canCorners(camera) {
            const gun = createGunView(camera, CONFIG);
            camera.updateMatrixWorld(true);
            const box = new THREE.Box3().setFromObject(gun.can);
            const out = [];
            for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) out.push([x, y, z]);
            return out;
        }

        test('it touches the barrel\'s side: no gap between them, and it is not inside it', () => {
            // `at` is from the muzzle, and the barrel is a tenth of a meter across.
            const inner = SPEC.at[0] + SPEC.size[0] / 2;
            expect(inner).toBeCloseTo(-BARREL / 2, 9);
            // Narrower than the barrel, and no taller.
            expect(SPEC.size[0]).toBeLessThan(BARREL);
            expect(SPEC.size[1]).toBeLessThan(BARREL);
            // Its top is not above the barrel's.
            expect(SPEC.at[1] + SPEC.size[1] / 2).toBeLessThanOrEqual(BARREL / 2);
        });

        test('IT DOES NOT SIT OVER A KNEE: with the gun on the chest of a titan at the line, most of each knee is clear of it', () => {
            // The knees are a weak point the visitor is told to aim for, and
            // at the line they are in the lower frame, where the gun is. At
            // its first size, a hand's width clear of the barrel, the can
            // covered most of one.
            const level = CONFIG.difficulty.medium;
            for (const kind of KINDS) {
                const titan = createTitan(1, { kind, lane: 3 }, CONFIG, level, { risen: true });
                titan.walked = titan.lane.length;
                titan.state = 'waiting';
                titan.t = 0;
                const placed = poseOf(titan, CONFIG);
                const frames = framesOf(titan.build, placed.pose, placed.place);
                const shapes = shapesOf(titan.build);
                const chest = shapes.find((shape) => shape.name === 'chest');
                const middle = pointIn(frames[chest.bone], chest.center);
                const pitch = Math.atan2(middle[1] - CONFIG.seat.eyeHeight, Math.hypot(middle[0], middle[2]));
                for (const [name, aspect] of SHAPES) {
                    const camera = cameraFor(aspect, Math.atan2(middle[0], -middle[2]), pitch);
                    const can = rectOf(canCorners(camera), camera);
                    for (const knee of shapes.filter((shape) => shape.zone === 'knee')) {
                        const rect = rectOf(cornersOf(frames[knee.bone], knee), camera);
                        const covered = overlap(can, rect) / areaOf(rect);
                        expect([kind, name, knee.name, covered < 0.3]).toEqual([kind, name, knee.name, true]);
                    }
                }
            }
        });

        test('it is a small thing in the frame: under a hundredth of it, on a wide screen and a tall one', () => {
            for (const [name, aspect] of SHAPES) {
                const camera = cameraFor(aspect);
                const share = areaOf(rectOf(canCorners(camera), camera)) / 4;
                expect([name, share < 0.01]).toEqual([name, true]);
            }
        });
    });

    test('the whole of it fits the time the rules give a reload', () => {
        // The pose is a share of the reload, so it cannot outlast it. What
        // can be wrong is the reload being too short to read.
        expect(CONFIG.gun.reload).toBeGreaterThanOrEqual(1.5);
    });
});

describe('THE WEAPON IN HAND IS SEEN AT THE GUN (TASKS T4)', () => {
    const LOOK = CONFIG.weaponView.gun;
    // The rockets alone since the flak cannon and the lance were retired
    // (Steve's QA, 2026-11-25).
    const WEAPONS = ['rockets'];
    const BARREL = 0.1;
    const at = (object) => object.getWorldPosition(new THREE.Vector3());

    test('a change of weapon is a dip: nothing at either end, all of it half way, and the boxes change at the bottom', () => {
        for (const share of [0, 1, -1, 2, NaN, undefined]) expect([share, swapPose(share, LOOK.swap)]).toEqual([share, 0]);
        expect(swapPose(0.5, LOOK.swap)).toBeCloseTo(LOOK.swap.dip, 12);
        expect(swapPose(0.25, LOOK.swap)).toBeCloseTo(swapPose(0.75, LOOK.swap), 12);
        expect(swapPose(0.25, LOOK.swap)).toBeLessThan(LOOK.swap.dip);
        // Smooth away from rest, so it begins and ends without a jump.
        expect(swapPose(0.02, LOOK.swap)).toBeLessThan(LOOK.swap.dip * 0.08);
        expect(bodyAt(0, 'mg', 'rockets')).toBe('mg');
        expect(bodyAt(0.49, 'mg', 'rockets')).toBe('mg');
        expect(bodyAt(0.5, 'mg', 'rockets')).toBe('rockets');
        expect(bodyAt(1.7, 'mg', 'rockets')).toBe('rockets');
        // Quick: a weapon is in hand, and fires, from the step it is taken.
        expect(LOOK.swap.seconds).toBeLessThanOrEqual(0.6);
        expect(LOOK.swap.seconds).toBeGreaterThanOrEqual(0.3);
    });

    test('the rockets have boxes of their own, and nothing else that is gone has any left', () => {
        expect(Object.keys(LOOK).filter((key) => Array.isArray(LOOK[key]))).toEqual(WEAPONS);
        for (const weapon of WEAPONS) expect(LOOK[weapon].length).toBeGreaterThan(0);
    });

    test('NONE STANDS HIGHER THAN THE BARREL, AND ALL ARE OUT AT ITS FAR END, so nothing stands over what the reticle is on', () => {
        for (const weapon of WEAPONS) {
            for (const part of LOOK[weapon]) {
                // `at` is from the muzzle, on the barrel's own axis.
                expect([weapon, part.name, part.at[1] + part.size[1] / 2 <= BARREL / 2 + 1e-9]).toEqual([weapon, part.name, true]);
                // Its near end is no nearer the eye than 0.7 m back from the muzzle.
                expect([weapon, part.name, part.at[2] + part.size[2] / 2 <= 0.7 + 1e-9]).toEqual([weapon, part.name, true]);
            }
        }
    });

    test('on every screen, with any weapon on it, the gun\'s top line in the frame is no higher than a hand above the bare barrel\'s', () => {
        for (const [name, aspect] of SHAPES) {
            const top = (weapon) => {
                const camera = cameraFor(aspect);
                const gun = createGunView(camera, CONFIG);
                gun.apply({ reload: null, weapon }, LOOK.swap.seconds);
                camera.updateMatrixWorld(true);
                let highest = -Infinity;
                gun.body.traverse((object) => {
                    if (!object.isMesh || !object.visible || object.name === 'receiver') return;
                    const box = new THREE.Box3().setFromObject(object);
                    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
                        highest = Math.max(highest, new THREE.Vector3(x, y, z).project(camera).y);
                    }
                });
                return highest;
            };
            const bare = top('mg');
            for (const weapon of WEAPONS) expect([name, weapon, top(weapon) - bare < 0.08]).toEqual([name, weapon, true]);
        }
    });

    describe('on the real gun', () => {
        let camera;
        let gun;
        const shown = () => WEAPONS.filter((weapon) => gun.bodies[weapon].some((mesh) => mesh.visible));
        beforeEach(() => {
            camera = cameraFor(16 / 9);
            gun = createGunView(camera, CONFIG);
            camera.updateMatrixWorld(true);
        });

        test('with the machine gun in hand none of them is on it', () => {
            // As built, before anything has posed it: the briefing and the
            // posed screenshot states draw the gun and never pose it.
            expect(shown()).toEqual([]);
            for (const weapon of WEAPONS) expect(gun.bodies[weapon].every((mesh) => mesh.visible === false)).toBe(true);
            expect(gun.apply({ reload: null })).toMatchObject({ weapon: 'mg', dip: 0 });
            expect(shown()).toEqual([]);
            for (const weapon of WEAPONS) expect(gun.bodies[weapon]).toHaveLength(LOOK[weapon].length);
        });

        test('TAKING A WEAPON: the gun dips, the boxes change at the bottom, and it comes up as the new thing', () => {
            const half = LOOK.swap.seconds / 2;
            // The step it is taken on: nothing has moved yet.
            expect(gun.apply({ reload: null, weapon: 'rockets' }, 0)).toMatchObject({ weapon: 'mg', dip: 0 });
            expect(shown()).toEqual([]);
            // Just before the bottom: well down, and still the old gun.
            const before = gun.apply({ reload: null, weapon: 'rockets' }, half * 0.9);
            expect(before.weapon).toBe('mg');
            expect(before.dip).toBeGreaterThan(LOOK.swap.dip * 0.9);
            expect(gun.body.rotation.x).toBeCloseTo(-before.dip, 12);
            // Just after: the new one.
            const after = gun.apply({ reload: null, weapon: 'rockets' }, half * 0.2);
            expect(after.weapon).toBe('rockets');
            expect(shown()).toEqual(['rockets']);
            // And level again when it is done.
            const done = gun.apply({ reload: null, weapon: 'rockets' }, half);
            expect(done).toMatchObject({ weapon: 'rockets', dip: 0 });
            expect(gun.body.rotation.x).toBeCloseTo(0, 12);
            expect(shown()).toEqual(['rockets']);
        });

        test('a clock that stands still changes nothing: a pause in the middle of the dip holds it there', () => {
            gun.apply({ reload: null, weapon: 'rockets' }, LOOK.swap.seconds * 0.3);
            const held = gun.body.rotation.x;
            for (let i = 0; i < 30; i++) gun.apply({ reload: null, weapon: 'rockets' }, 0);
            expect(gun.body.rotation.x).toBe(held);
            expect(shown()).toEqual([]);
        });

        test('spent: it dips again and the machine gun comes back, and a weapon taken back before the last is up changes straight to it', () => {
            gun.apply({ reload: null, weapon: 'rockets' }, LOOK.swap.seconds);
            expect(shown()).toEqual(['rockets']);
            gun.apply({ reload: null, weapon: 'mg' }, LOOK.swap.seconds * 0.6);
            expect(shown()).toEqual([]);
            gun.apply({ reload: null, weapon: 'mg' }, LOOK.swap.seconds);
            expect(gun.apply({ reload: null, weapon: 'mg' })).toMatchObject({ weapon: 'mg', dip: 0 });
            // Rockets, and the machine gun back before the rockets are even up.
            gun.apply({ reload: null, weapon: 'rockets' }, LOOK.swap.seconds * 0.2);
            gun.apply({ reload: null, weapon: 'mg' }, 0);
            const done = gun.apply({ reload: null, weapon: 'mg' }, LOOK.swap.seconds);
            expect(done).toMatchObject({ weapon: 'mg', dip: 0 });
            expect(shown()).toEqual([]);
        });

        test('a reload and a change at once: the gun is down by both, and level when both are done', () => {
            const both = gun.apply({ reload: 0.5, weapon: 'rockets' }, LOOK.swap.seconds / 2);
            expect(both.dip).toBeCloseTo(CONFIG.gunView.reload.dip + LOOK.swap.dip, 6);
            expect(gun.apply({ reload: null, weapon: 'rockets' }, LOOK.swap.seconds).dip).toBe(0);
        });

        test('a new run puts the machine gun back at once, whatever was on it or changing', () => {
            gun.apply({ reload: null, weapon: 'rockets' }, LOOK.swap.seconds * 0.7);
            expect(shown()).toEqual(['rockets']);
            expect(gun.reset()).toEqual({ dip: 0, roll: 0, can: 0, weapon: 'mg' });
            expect(shown()).toEqual([]);
            expect(gun.body.rotation.x).toBeCloseTo(0, 12);
            // And nothing is left changing.
            expect(gun.apply({ reload: null, weapon: 'mg' }, 0.1)).toMatchObject({ weapon: 'mg', dip: 0 });
        });

        test('the muzzle is where it was with any weapon on the gun: the tracers still leave from it', () => {
            const rest = at(gun.tip);
            for (const weapon of WEAPONS) {
                gun.apply({ reload: null, weapon }, LOOK.swap.seconds);
                camera.updateMatrixWorld(true);
                expect(at(gun.tip).distanceTo(rest)).toBeLessThan(1e-9);
            }
        });

        test('what a weapon adds is at the muzzle: its boxes are well ahead of the shield, not back at it', () => {
            const shield = gun.body.children.find((child) => child.name === 'shield');
            for (const weapon of WEAPONS) {
                gun.apply({ reload: null, weapon }, LOOK.swap.seconds);
                camera.updateMatrixWorld(true);
                for (const mesh of gun.bodies[weapon]) {
                    const box = new THREE.Box3().setFromObject(mesh);
                    // Every part of it is at least 0.6 m ahead of the shield (further from the eye).
                    expect([weapon, mesh.name, box.max.z < at(shield).z - 0.6]).toEqual([weapon, mesh.name, true]);
                }
            }
        });
    });
});

describe('DOES A TITAN LOOK ENORMOUS', () => {
    const walker = buildOf('walker', CONFIG.titans);
    const middle = laneById(lanes, CONFIG.loop.lane);

    test.each(SHAPES)('%s: a walker that has just emerged fills at least a fifth of the frame\'s height', (_name, aspect) => {
        const camera = cameraFor(aspect);
        const stood = placeStanding(walker, middle, walkedAtRange(middle, CONFIG.stages.emerged), CONFIG.gait);
        const j = jointsOf(walker, stood.pose, stood.place);
        const share = (heightIn(camera, j.headTop) - heightIn(camera, j.soleL)) / 2;
        expect(share).toBeGreaterThanOrEqual(0.2);
        // And it is all in the frame: this is the moment its bar appears.
        expect(heightIn(camera, j.headTop)).toBeLessThan(1);
        expect(heightIn(camera, j.soleL)).toBeGreaterThan(-1);
    });

    test.each(SHAPES)('%s: at the line, with the gun level, its head is out of the top of the frame', (_name, aspect) => {
        const camera = cameraFor(aspect);
        for (const lane of lanes) {
            const stood = placeStanding(walker, lane, lane.length, CONFIG.gait);
            const j = jointsOf(walker, stood.pose, stood.place);
            // The camera is turned to face it, and kept level.
            const facing = cameraFor(aspect, Math.atan2(j.headCenter[0], -j.headCenter[2]), 0);
            expect([lane.id, heightIn(facing, j.headCenter) > 1]).toEqual([lane.id, true]);
            expect(camera.fov).toBe(facing.fov);
        }
    });

    test.each(KINDS)('the gun can be raised to the head of a %s standing at any lane\'s end', (kind) => {
        const build = buildOf(kind, CONFIG.titans);
        for (const lane of lanes) {
            const stood = placeStanding(build, lane, lane.length, CONFIG.gait);
            const head = jointsOf(build, stood.pose, stood.place).headCenter;
            const pitch = Math.atan2(head[1] - CONFIG.seat.eyeHeight, Math.hypot(head[0], head[2]));
            const yaw = Math.atan2(head[0], -head[2]);
            expect(pitch).toBeLessThan(CONFIG.seat.pitchUp);
            expect(Math.abs(yaw)).toBeLessThan(CONFIG.seat.yawLimit);
            // Raised to it, the head is dead center.
            const camera = cameraFor(16 / 9, yaw, pitch);
            const at = new THREE.Vector3(...head).project(camera);
            expect(at.x).toBeCloseTo(0, 6);
            expect(at.y).toBeCloseTo(0, 6);
        }
    });

    test('its knees are near the eye\'s own level at the line, which is what makes them a target', () => {
        const stood = placeStanding(walker, middle, middle.length, CONFIG.gait);
        const knee = jointsOf(walker, stood.pose, stood.place).kneeL;
        const pitch = Math.atan2(knee[1] - CONFIG.seat.eyeHeight, Math.hypot(knee[0], knee[2]));
        expect(pitch).toBeGreaterThan(0);
        expect(pitch).toBeLessThan(15 * DEG);
    });
});

describe.each(KINDS)('THE SKELETON ON THE SCREEN IS THE SKELETON IN THE ARITHMETIC: %s', (kind) => {
    const build = buildOf(kind, CONFIG.titans);

    test('every bone is where rig.js says it is, in every pose tried', () => {
        const titan = createTitanView(build, CONFIG);
        const poses = [
            [{}, { x: 0, y: build.hipHeight, z: 0, heading: 0 }],
            [{ chest: { x: 0.3, z: -0.2 }, neck: { x: -0.2 }, head: { z: 0.4 } }, { x: 40, y: 50, z: -300, heading: 0.9 }],
            [{ pelvis: { x: 0.2, z: 0.15 }, thighL: { x: -0.6, z: 0.1 }, shinL: { x: 0.9 }, footL: { x: -0.3 } }, { x: -12, y: 44, z: -120, heading: -2.2 }],
            [{ upperArmL: { x: 1.1, z: 0.5 }, forearmL: { x: -1.3 }, upperArmR: { z: -0.7 }, forearmR: { x: -0.2 } }, { x: 0, y: 48, z: -90, heading: 3.0 }],
            [walkPose(build, 0.37, 'R', CONFIG.gait), { x: 7, y: 47, z: -200, heading: 0.31 }]
        ];
        for (const lane of [lanes[0], lanes[4]]) {
            const w = placeWalker(build, lane, 211.3, CONFIG.gait);
            poses.push([w.pose, w.place]);
        }
        const probe = [1.3, -2.1, 0.7];
        let worst = 0;
        for (const [pose, place] of poses) {
            titan.apply(pose, place);
            titan.group.updateMatrixWorld(true);
            const frames = framesOf(build, pose, place);
            for (const bone of BONES) {
                const pivot = titan.bones[bone.name];
                const origin = pivot.getWorldPosition(new THREE.Vector3());
                const o = frames[bone.name].o;
                worst = Math.max(worst, Math.hypot(origin.x - o[0], origin.y - o[1], origin.z - o[2]));
                // A point off every axis, so a wrong turn about any of them shows.
                const real = pivot.localToWorld(new THREE.Vector3(...probe));
                const mine = pointIn(frames[bone.name], probe);
                worst = Math.max(worst, Math.hypot(real.x - mine[0], real.y - mine[1], real.z - mine[2]));
            }
        }
        // Meters. A tenth of a micron on a hundred meter titan.
        expect(worst).toBeLessThan(1e-7);
    });

    test('its boxes stand on the ground and reach its full height', () => {
        const titan = createTitanView(build, CONFIG);
        titan.apply({}, { x: 0, y: build.hipHeight, z: 0, heading: 0 });
        titan.group.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(titan.bones.pelvis);
        // Each block is the box the rules score, hard-edged, so its soles
        // are on the ground and its crown is at its full height, for every
        // kind. Nothing stands over an apex's head.
        expect(box.min.y).toBeGreaterThanOrEqual(-1e-4);
        expect(box.min.y).toBeLessThan(1e-4);
        expect(box.max.y).toBeLessThanOrEqual(build.height + 1e-4);
        expect(box.max.y).toBeGreaterThan(build.height - 1e-4);
        // Facing +Z, its toes are ahead of its heels.
        const foot = new THREE.Box3().setFromObject(titan.group.getObjectByName('footL-box'));
        expect(foot.max.z).toBeLessThanOrEqual(build.footFront + 1e-4);
        expect(foot.max.z).toBeGreaterThan(build.footFront - 1e-4);
        expect(foot.max.z).toBeGreaterThan(-foot.min.z);
    });

    test('a blot lies on the plain under each foot, dark when planted and gone when lifted', () => {
        const titan = createTitanView(build, CONFIG);
        const lane = laneById(lanes, 3);
        const w = placeWalker(build, lane, build.step * 2.5, CONFIG.gait);
        titan.apply(w.pose, w.place);
        const j = jointsOf(build, w.pose, w.place);
        for (const which of ['L', 'R']) {
            const blot = titan.blots[which];
            expect(blot.position.x).toBeCloseTo(j[`sole${which}`][0], 9);
            expect(blot.position.z).toBeCloseTo(j[`sole${which}`][2], 9);
            expect(blot.position.y).toBeGreaterThan(0);
            expect(blot.position.y).toBeLessThan(1);
        }
        const look = CONFIG.titans.look.blot;
        const swing = w.planted === 'L' ? 'R' : 'L';
        expect(titan.blots[w.planted].material.opacity).toBeCloseTo(look.opacity, 9);
        expect(titan.blots[swing].material.opacity).toBeLessThan(look.opacity);
        expect(blotOpacity(0, look)).toBe(look.opacity);
        expect(blotOpacity(look.fadeHeight, look)).toBe(0);
        expect(blotOpacity(look.fadeHeight * 3, look)).toBe(0);
        expect(blotOpacity(-2, look)).toBe(look.opacity);
    });
});

describe('WHAT IS SCORED IS WHAT IS DRAWN (PLANNING 6.3)', () => {
    const DT = 1 / CONFIG.sim.hz;
    const EYE = [0, CONFIG.seat.eyeHeight, 0];

    /** A titan put through the rules into each pose they hold. */
    function posed(kind) {
        const level = CONFIG.difficulty.medium;
        const make = (lane = 2) => createTitan(1, { kind, lane }, CONFIG, level, { risen: true });
        const run = (titan, seconds) => { for (let i = 0; i < Math.round(seconds / DT); i++) stepTitan(titan, DT, CONFIG, []); return titan; };
        const atLine = (lane = 4) => { const t = make(lane); t.walked = t.lane.length - 1e-6; return run(t, DT); };
        const S = CONFIG.strike;
        const wait = S.every - S.windup - S.swing - S.recover;
        const striding = (u, lane) => { const t = make(lane); t.walked = (7 + u) * t.build.step; return t; };
        const closing = make(3);
        closing.walked = closing.lane.length - closing.build.step * 0.2;
        const kneel = (down, from) => {
            const t = from === 'line' ? atLine(2) : striding(0.35, 5);
            hurtTitan(t, { amount: t.need, zone: 'knee', side: down, cause: 'mg' }, CONFIG, []);
            return run(t, 1.6);
        };
        const fall = (zone, cause, share) => {
            const t = striding(0.6, 1);
            hurtTitan(t, { amount: 1e9, zone, cause, away: -1 }, CONFIG, []);
            return run(t, t.fall.seconds * share);
        };
        return {
            'stride, early': striding(0.12, 1),
            'stride, middle': striding(0.5, 3),
            'stride, late': striding(0.9, 5),
            closing,
            standing: atLine(3),
            'wound up': run(atLine(4), wait + S.windup * 0.8),
            'mid swing': run(atLine(4), wait + S.windup + S.swing * 0.6),
            struck: run(atLine(2), wait + S.windup + S.swing + DT),
            'kneeling, left': kneel('L', 'walk'),
            'kneeling, right': kneel('R', 'walk'),
            'kneeling at the line': kneel('L', 'line'),
            'going down': run((() => { const t = striding(0.7, 3); hurtTitan(t, { amount: t.need, zone: 'knee', side: 'R', cause: 'mg' }, CONFIG, []); return t; })(), 0.35),
            'crumpling': fall('knee', 'mg', 0.55),
            'toppled': fall('head', 'mg', 1),
            'blown over': fall('body', 'air', 0.8)
        };
    }

    /** The eight corners of a drawn box, in the world, sorted. */
    // THE BOX A ROCK IS LAID IN, not the rock (TASKS T5). Each bone's stone
    // is made in a cube one unit on a side and stretched to its bone, as
    // the plain box it replaced was, so that cube's corners are the box the
    // rules score. That the rock itself stays inside it is held below, and
    // in tests/titan-stone.
    function meshCorners(mesh) {
        const min = { x: -0.5, y: -0.5, z: -0.5 };
        const max = { x: 0.5, y: 0.5, z: 0.5 };
        const out = [];
        for (const x of [min.x, max.x]) {
            for (const y of [min.y, max.y]) {
                for (const z of [min.z, max.z]) {
                    const p = mesh.localToWorld(new THREE.Vector3(x, y, z));
                    out.push([p.x, p.y, p.z]);
                }
            }
        }
        return out;
    }
    const sorted = (corners) => corners.map((c) => c.map((v) => Math.round(v * 1e4) / 1e4 + 0)).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);

    test('every box the rules score is the box on the screen, corner for corner, in fifteen poses of every kind', () => {
        let compared = 0;
        for (const kind of KINDS) {
            const view = createTitanView(buildOf(kind, CONFIG.titans), CONFIG);
            for (const [name, titan] of Object.entries(posed(kind))) {
                const placed = poseOf(titan, CONFIG);
                view.apply(placed.pose, placed.place);
                view.group.updateMatrixWorld(true);
                const frames = framesOf(titan.build, placed.pose, placed.place);
                const shapes = shapesOf(titan.build);
                for (const shape of shapes) {
                    const mesh = view.group.getObjectByName(`${shape.name}-box`);
                    expect([kind, shape.name, Boolean(mesh)]).toEqual([kind, shape.name, true]);
                    const mine = sorted(cornersOf(frames[shape.bone], shape));
                    const drawn = sorted(meshCorners(mesh));
                    // Float32 vertices: a tenth of a millimeter.
                    for (let i = 0; i < 8; i++) {
                        for (let k = 0; k < 3; k++) {
                            if (Math.abs(mine[i][k] - drawn[i][k]) > 2e-4) {
                                throw new Error(`${kind}, ${name}: ${shape.name} is not where it is drawn (${mine[i]} against ${drawn[i]})`);
                            }
                        }
                    }
                    compared += 1;
                }
                // And nothing is drawn as stone that is not scored: every
                // box mesh on the titan has its shape.
                const boxes = [];
                view.group.traverse((node) => { if (node.isMesh && node.name.endsWith('-box')) boxes.push(node.name); });
                expect(boxes.sort()).toEqual(shapes.map((sh) => `${sh.name}-box`).sort());
            }
        }
        expect(compared).toBe(KINDS.length * 15 * 16);
    });

    test('a round and three\'s own raycaster agree on what was hit, and how far away, across the whole figure', () => {
        const caster = new THREE.Raycaster();
        let hits = 0;
        let misses = 0;
        for (const kind of ['walker', 'brute']) {
            const view = createTitanView(buildOf(kind, CONFIG.titans), CONFIG);
            const all = posed(kind);
            for (const name of ['stride, middle', 'wound up', 'struck', 'kneeling, left', 'crumpling']) {
                const titan = all[name];
                const placed = poseOf(titan, CONFIG);
                view.apply(placed.pose, placed.place);
                view.group.updateMatrixWorld(true);
                const frames = framesOf(titan.build, placed.pose, placed.place);
                const shapes = shapesOf(titan.build);
                const meshes = [];
                view.group.traverse((node) => { if (node.isMesh && node.name.endsWith('-box')) meshes.push(node); });
                // Cast at the box each rock is laid in, which is what the
                // rules score, and not at the rock, which is inside it.
                const unit = new THREE.BoxGeometry(1, 1, 1);
                for (const mesh of meshes) mesh.geometry = unit;
                // A grid of rays from the seat across the titan and a little past it.
                const h = titan.build.height;
                for (let ix = -6; ix <= 6; ix++) {
                    for (let iy = 0; iy <= 14; iy++) {
                        const at = [placed.place.x + ix * h * 0.07, iy * h * 0.075, placed.place.z];
                        const d = [at[0] - EYE[0], at[1] - EYE[1], at[2] - EYE[2]];
                        const n = Math.hypot(...d);
                        const dir = d.map((v) => v / n);
                        const mine = firstHit(EYE, dir, shapes, frames, CONFIG.zones);
                        caster.set(new THREE.Vector3(...EYE), new THREE.Vector3(...dir));
                        const real = caster.intersectObjects(meshes, false)[0];
                        if (!real) {
                            if (mine) throw new Error(`${kind}, ${name}: the rules hit ${mine.shape.name} where nothing is drawn`);
                            misses += 1;
                            continue;
                        }
                        if (!mine) throw new Error(`${kind}, ${name}: ${real.object.name} is drawn where the rules hit nothing`);
                        expect(Math.abs(mine.t - real.distance)).toBeLessThan(1e-3);
                        // The same box, unless two are entered at the same
                        // place, where the rules take the dearer zone.
                        if (`${mine.shape.name}-box` !== real.object.name) {
                            const second = caster.intersectObjects(meshes, false).find((one) => one.object.name === `${mine.shape.name}-box`);
                            expect(Math.abs(second.distance - real.distance)).toBeLessThan(1e-3);
                        }
                        hits += 1;
                    }
                }
            }
        }
        // Most of the grid is titan, and some of it is sky: both were tested.
        expect(hits).toBeGreaterThan(400);
        expect(misses).toBeGreaterThan(200);
    });

    test('the knee\'s block is drawn, on the shin, and turns with it', () => {
        const build = buildOf('walker', CONFIG.titans);
        const view = createTitanView(build, CONFIG);
        for (const which of ['L', 'R']) {
            const mesh = view.group.getObjectByName(`knee${which}-box`);
            expect(mesh.parent).toBe(view.bones[`shin${which}`]);
            expect(mesh.material).toBe(view.stone);
            // A unit cube, scaled to the block.
            expect(mesh.scale.toArray()).toEqual(build.knee);
        }
        // Bend the left knee a right angle: the block has turned with the shin.
        view.apply({ shinL: { x: Math.PI / 2 } }, { x: 0, y: build.hipHeight, z: 0, heading: 0 });
        view.group.updateMatrixWorld(true);
        const up = view.group.getObjectByName('kneeL-box').localToWorld(new THREE.Vector3(0, 1, 0))
            .sub(view.group.getObjectByName('kneeL-box').getWorldPosition(new THREE.Vector3())).normalize();
        expect(up.y).toBeCloseTo(0, 6);
        expect(Math.abs(up.z)).toBeCloseTo(1, 6);
        // And its seam is in front of the block, not buried in it.
        const seam = view.bones.shinL.children.find((c) => c.name === 'seam-knee');
        expect(seam.position.z).toBeGreaterThan(build.knee[2] / 2);
    });
});

describe('ONE VIEW SERVES EVERY KIND', () => {
    test('rebuilt for another kind, a view is box for box the view that kind was made with', () => {
        const pose = walkPose(buildOf('walker', CONFIG.titans), 0.3, 'L', CONFIG.gait);
        for (const from of KINDS) {
            for (const to of KINDS) {
                const made = createTitanView(buildOf(to, CONFIG.titans), CONFIG);
                const reused = createTitanView(buildOf(from, CONFIG.titans), CONFIG);
                reused.rebuild(buildOf(to, CONFIG.titans));
                expect(reused.build.kind).toBe(to);
                expect(reused.group.name).toBe(`titan-${to}`);
                const place = { x: 40, y: buildOf(to, CONFIG.titans).hipHeight, z: -300, heading: 0.3 };
                made.apply(pose, place);
                reused.apply(pose, place);
                made.group.updateMatrixWorld(true);
                reused.group.updateMatrixWorld(true);
                // Every piece that is shown. (The pieces only an apex wears
                // are made for every view, and hidden on the rest.)
                const boxes = (view) => {
                    const out = {};
                    view.group.traverse((node) => {
                        if (node.isMesh && node.visible) out[node.name] = new THREE.Box3().setFromObject(node);
                    });
                    return out;
                };
                const a = boxes(made);
                const b = boxes(reused);
                expect(Object.keys(b).sort()).toEqual(Object.keys(a).sort());
                for (const name of Object.keys(a)) {
                    for (const end of ['min', 'max']) {
                        expect(b[name][end].distanceTo(a[name][end])).toBeLessThan(1e-4);
                    }
                }
            }
        }
    });

    test('and nothing is made to do it: the same meshes, the same two materials, the same rocks', () => {
        const view = createTitanView(buildOf('walker', CONFIG.titans), CONFIG);
        const before = [];
        view.group.traverse((node) => { if (node.isMesh) before.push(node); });
        const rocks = before.map((mesh) => mesh.geometry);
        view.rebuild(buildOf('apex', CONFIG.titans));
        const after = [];
        view.group.traverse((node) => { if (node.isMesh) after.push(node); });
        expect(new Set(after)).toEqual(new Set(before));
        expect(after).toHaveLength(before.length);
        before.forEach((mesh, i) => expect(mesh.geometry).toBe(rocks[i]));
        for (const mesh of after.filter((m) => m.name.endsWith('-box'))) expect(mesh.material).toBe(view.stone);
        // And a second view is made of the very same rocks: six views share
        // one set.
        const other = createTitanView(buildOf('brute', CONFIG.titans), CONFIG);
        for (const name of ['chest-box', 'head-box', 'kneeL-box', 'plate-brow']) {
            expect(other.group.getObjectByName(name).geometry).toBe(view.group.getObjectByName(name).geometry);
        }
        // Each bone has a rock of its own.
        expect(view.group.getObjectByName('chest-box').geometry).not.toBe(view.group.getObjectByName('head-box').geometry);
        // An apex is twice a walker.
        expect(view.group.getObjectByName('chest-box').scale.y).toBeCloseTo(52, 9);
    });
});

describe('A ROCKET LEAVES A WOUND (Steve\'s QA, 2026-11-25: "flashier damage when a rocket strikes a titan")', () => {
    const W = CONFIG.titans.look.wound;
    const build = buildOf('walker', CONFIG.titans);
    const pose = walkPose(build, 0.3, 'L', CONFIG.gait);
    const place = { x: 40, y: build.hipHeight, z: -300, heading: 0.3 };
    const chest = shapesOf(build).find((shape) => shape.name === 'chest');
    // A point on the chest's front face (+Z in its own frame), as a rocket
    // that struck it says (sim.js `local`).
    const front = [chest.center[0] + 4, chest.center[1] + 3, chest.center[2] + chest.half[2]];
    // Read straight from the matrix: each column's length is a size, and
    // the last is the place. (three's own `decompose` calls a matrix of
    // nothing a scale of one.)
    const parts = (view, i) => {
        const m = new THREE.Matrix4();
        view.woundMesh.getMatrixAt(i, m);
        const e = m.elements;
        const column = (k) => Math.hypot(e[k], e[k + 1], e[k + 2]);
        return { at: new THREE.Vector3(e[12], e[13], e[14]), size: new THREE.Vector3(column(0), column(4), column(8)) };
    };
    const brightness = (hex) => ((hex >> 16) & 255) + ((hex >> 8) & 255) + (hex & 255);

    test('LAID FLAT ON THE FACE IT STRUCK, where the drawn stone has that face, half in it and half proud of it', () => {
        const view = createTitanView(build, CONFIG);
        expect(view.wound('chest', front, 0)).toBe(true);
        view.apply(pose, place, { time: 0.1 });
        view.group.updateMatrixWorld(true);
        const { at, size } = parts(view, 0);
        const want = pointIn(framesOf(build, pose, place).chest, front);
        // (An instance's matrix is single precision: hundredths of a millimeter out here.)
        expect(at.distanceTo(new THREE.Vector3(...want))).toBeLessThan(1e-4);
        // On the DRAWN chest's front face, inside its edges.
        const onFace = view.group.getObjectByName('chest-box').worldToLocal(at.clone());
        expect(onFace.z).toBeCloseTo(0.5, 4);
        expect(Math.abs(onFace.x)).toBeLessThan(0.5);
        expect(Math.abs(onFace.y)).toBeLessThan(0.5);
        // Thin through the face, as wide as the config says across it.
        expect(size.z).toBeCloseTo(W.depth, 4);
        expect(size.x).toBeCloseTo(W.size, 4);
        expect(size.y).toBeCloseTo(W.size, 4);
        // And it stands prouder than a plate on that face does, so no plate hides it.
        const plate = CONFIG.titans.look.plates.find((one) => one.bone === 'chest' && one.at[2] > 0);
        expect(W.depth / 2).toBeGreaterThan(plate.size[2] * chest.half[2]);
    });

    test('NEVER WIDER THAN THE FACE, NOR OVER ITS EDGE: on every box of every kind, at its corners', () => {
        for (const kind of KINDS) {
            const made = buildOf(kind, CONFIG.titans);
            const scale = made.height / 100;
            for (const shape of shapesOf(made)) {
                for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const face of [0, 1, 2]) for (const out of [-1, 1]) {
                    // A point on a face (either of the two across that axis),
                    // near one of its corners: a wound laid there is pulled in
                    // off the edge, and lies on that face and not the other.
                    const across = [0, 1, 2].filter((i) => i !== face);
                    const local = shape.center.map((c, i) => c + shape.half[i] * (i === face ? out : (i === across[0] ? sx : sy) * 0.97));
                    const box = woundOn(shape, local, W.size * scale, W.depth * scale);
                    expect([kind, shape.name, box.face]).toEqual([kind, shape.name, face]);
                    for (let i = 0; i < 3; i++) {
                        if (i === face) continue;
                        expect(box.center[i] + box.size[i] / 2).toBeLessThanOrEqual(shape.center[i] + shape.half[i] + 1e-9);
                        expect(box.center[i] - box.size[i] / 2).toBeGreaterThanOrEqual(shape.center[i] - shape.half[i] - 1e-9);
                    }
                    expect(box.center[face]).toBeCloseTo(shape.center[face] + out * shape.half[face], 9);
                }
            }
        }
    });

    test('IT COOLS: white hot, orange, a dull red, and a dark scorch that stays; and a clock that stands still holds it', () => {
        expect(woundHeat(0, W.heat)).toBe(W.heat[0][1]);
        expect(woundHeat(-1, W.heat)).toBe(W.heat[0][1]);
        expect(woundHeat(999, W.heat)).toBe(W.heat[W.heat.length - 1][1]);
        // Never brighter than a moment before (but for a channel rounding
        // the other way between two stops).
        let before = Infinity;
        for (let t = 0; t <= W.heat[W.heat.length - 1][0] + 1; t += 0.1) {
            const now = brightness(woundHeat(t, W.heat));
            expect(now).toBeLessThanOrEqual(before + 1);
            before = now;
        }
        // Hot for a second or so, a scorch within ten.
        expect(brightness(woundHeat(1, W.heat))).toBeGreaterThan(brightness(0x808080));
        expect(brightness(woundHeat(10, W.heat))).toBeLessThan(brightness(CONFIG.titans.look.stone));
        // As drawn.
        const view = createTitanView(build, CONFIG);
        view.wound('chest', front, 5);
        const color = () => {
            const c = new THREE.Color();
            view.woundMesh.getColorAt(0, c);
            return c.getHex(THREE.SRGBColorSpace);
        };
        view.apply(pose, place, { time: 5.05 });
        const hot = color();
        view.apply(pose, place, { time: 5.05 });
        expect(color()).toBe(hot);
        view.apply(pose, place, { time: 25 });
        expect(brightness(color())).toBeLessThan(brightness(hot) / 4);
    });

    test('THE OLDEST GIVES WAY: never more than its count on a titan, none on a new titan given the view, and none once it crumbles', () => {
        const view = createTitanView(build, CONFIG);
        for (let i = 0; i < W.count + 3; i++) view.wound('chest', front, i);
        expect(view.wounds()).toBe(W.count);
        expect(view.woundMesh.count).toBe(W.count);
        view.apply(pose, place, { time: 20 });
        for (let i = 0; i < W.count; i++) expect(parts(view, i).size.x).toBeGreaterThan(0);
        // Crumbling: all gone.
        view.apply(pose, place, { time: 20, crumble: 0.2 });
        for (let i = 0; i < W.count; i++) expect(parts(view, i).size.x).toBe(0);
        // Given to the next titan: none, and nothing of the last is drawn.
        view.rebuild(buildOf('brute', CONFIG.titans));
        expect(view.wounds()).toBe(0);
        view.apply(pose, place, { time: 21 });
        for (let i = 0; i < W.count; i++) expect(parts(view, i).size.x).toBe(0);
        // A box it does not have, or no point, lays nothing.
        expect(view.wound('wing', front, 0)).toBe(false);
        expect(view.wound('chest', null, 0)).toBe(false);
        expect(view.wounds()).toBe(0);
    });

    test('ONE DRAW A TITAN: an instanced box of its own, unlit, looking after its own fading as the seams do', () => {
        const view = createTitanView(build, CONFIG);
        const mesh = view.woundMesh;
        expect(mesh.isInstancedMesh).toBe(true);
        expect(mesh.name).toBe('wounds');
        expect(mesh.parent).toBe(view.group);
        expect(mesh.material.isMeshBasicMaterial).toBe(true);
        expect(mesh.material.fog).toBe(false);
        expect(mesh.material.userData.selfFog).toBe(true);
        expect(mesh.instanceColor).toBeTruthy();
    });
});

describe('the seams', () => {
    const fog = rgbOf(CONFIG.fog.color);
    const seam = rgbOf(CONFIG.titans.look.seam);
    const at = (d) => seamColorAt(d, CONFIG.stages, CONFIG.titans.look.seam, CONFIG.fog.color);

    test('they are the fog\'s own color until they begin to show, and their own up close', () => {
        expect(at(CONFIG.stages.release)).toEqual(fog);
        expect(at(CONFIG.stages.seamGone)).toEqual(fog);
        expect(at(CONFIG.stages.seamFull)).toEqual(seam);
        expect(at(20)).toEqual(seam);
        const mid = at((CONFIG.stages.seamGone + CONFIG.stages.seamFull) / 2);
        mid.forEach((v, i) => expect(v).toBeCloseTo((fog[i] + seam[i]) / 2, 9));
    });

    test('in the fog the view dims them by the titan\'s own distance', () => {
        const foggy = { ...CONFIG, fog: { ...CONFIG.fog, on: true } };
        const build = buildOf('walker', CONFIG.titans);
        const titan = createTitanView(build, foggy);
        const lane = laneById(lanes, 3);
        const far = placeStanding(build, lane, 0, CONFIG.gait);
        titan.apply(far.pose, far.place);
        expect(titan.seam.color.getHex(THREE.SRGBColorSpace)).toBe(CONFIG.fog.color);
        const near = placeStanding(build, lane, lane.length, CONFIG.gait);
        titan.apply(near.pose, near.place);
        expect(titan.seam.color.getHex(THREE.SRGBColorSpace)).toBe(CONFIG.titans.look.seam);
    });

    test('WITH THE FOG OFF, AS IT SHIPS, AN EMBER IS AN EMBER AT ANY DISTANCE (Steve\'s QA, 2026-11-25: far titans were dark)', () => {
        expect(CONFIG.fog.on).toBe(false);
        const build = buildOf('apex', CONFIG.titans);
        const titan = createTitanView(build, CONFIG);
        const lane = laneById(lanes, 3);
        for (const walked of [0, lane.length / 2, lane.length]) {
            const placed = placeStanding(build, lane, walked, CONFIG.gait);
            titan.apply(placed.pose, placed.place);
            expect([walked, titan.seam.color.getHex(THREE.SRGBColorSpace)]).toEqual([walked, CONFIG.titans.look.seam]);
        }
        for (const d of [CONFIG.stages.release, 1000]) expect(at(d)).toEqual(fog);
        expect(seamColorAt(CONFIG.stages.release, CONFIG.stages, CONFIG.titans.look.seam, CONFIG.fog.color, CONFIG.fog)).toEqual(seam);
    });

    test('A VIEW HANDED ON FROM A TITAN THAT CRUMBLED IS WHOLE AGAIN, seams and all, for a titan of the same kind or another (Steve\'s QA, 2026-11-25: "black blocky figures")', () => {
        const lane = laneById(lanes, 3);
        const seamsOf = (view) => {
            const out = [];
            view.group.traverse((node) => { if (node.isMesh && /^seam-/.test(node.name)) out.push(node); });
            return out;
        };
        const scalesOf = (view) => {
            const out = [];
            view.group.traverse((node) => { if (node.isMesh) out.push(`${node.name}:${node.visible ? node.scale.toArray().map((v) => v.toFixed(4)).join(',') : 'hidden'}`); });
            return out.sort();
        };
        for (const [first, next] of [['walker', 'brute'], ['walker', 'walker'], ['apex', 'strider']]) {
            const view = createTitanView(buildOf(first, CONFIG.titans), CONFIG);
            const fell = placeStanding(view.build, lane, lane.length, CONFIG.gait);
            view.apply(fell.pose, fell.place, { share: 0, crumble: 1 });
            expect(seamsOf(view).every((mesh) => !mesh.visible)).toBe(true);
            // Handed to the next titan, as main.js viewFor does.
            const build = buildOf(next, CONFIG.titans);
            view.rebuild(build);
            const placed = placeStanding(build, lane, 0, CONFIG.gait);
            view.apply(placed.pose, placed.place, { share: 1, crumble: 0 });
            const shown = seamsOf(view);
            expect(shown.length).toBe(5);
            for (const mesh of shown) expect([first, next, mesh.name, mesh.visible]).toEqual([first, next, mesh.name, true]);
            // And it is exactly what a fresh view of that kind is.
            const fresh = createTitanView(build, CONFIG);
            fresh.apply(placed.pose, placed.place, { share: 1, crumble: 0 });
            expect(scalesOf(view)).toEqual(scalesOf(fresh));
        }
    });
});

describe('the sky\'s colors', () => {
    test('the fog\'s color to `flatTo`, the zenith\'s from `zenithAt`, and between them in between', () => {
        const fog = rgbOf(CONFIG.fog.color);
        const zenith = rgbOf(CONFIG.sky.zenith);
        expect(skyColorAt(-90, CONFIG.sky, CONFIG.fog.color)).toEqual(fog);
        expect(skyColorAt(0, CONFIG.sky, CONFIG.fog.color)).toEqual(fog);
        expect(skyColorAt(CONFIG.sky.flatTo, CONFIG.sky, CONFIG.fog.color)).toEqual(fog);
        const top = skyColorAt(90, CONFIG.sky, CONFIG.fog.color);
        top.forEach((v, i) => expect(v).toBeCloseTo(zenith[i], 12));
        const mid = skyColorAt((CONFIG.sky.flatTo + CONFIG.sky.zenithAt) / 2, CONFIG.sky, CONFIG.fog.color);
        mid.forEach((v, i) => expect(v).toBeCloseTo((fog[i] + zenith[i]) / 2, 9));
        expect(rgbOf(0xff8000)).toEqual([1, 128 / 255, 0]);
    });

    test('THE SKY IS FOG COLORED WHEREVER A TITAN CAN BE: the tallest head at the fog line is inside the flat band', () => {
        const apex = buildOf('apex', CONFIG.titans);
        const elevation = Math.atan2(apex.height - CONFIG.seat.eyeHeight, CONFIG.fog.far) / DEG;
        expect(elevation).toBeLessThan(CONFIG.sky.flatTo);
        // And nearer than that, while any fog is left on it, it is still inside.
        for (let d = CONFIG.fog.far; d >= CONFIG.stages.emerged; d -= 10) {
            const at = Math.atan2(apex.height - CONFIG.seat.eyeHeight, d) / DEG;
            expect([d, at < CONFIG.sky.flatTo]).toEqual([d, true]);
        }
    });
});

describe('THE SETTING, THROUGH THE LENS (TASKS E1)', () => {
    let coastRange;
    let wheelSite;
    let wheelSpan;
    let barSpots;
    beforeAll(async () => {
        ({ coastRange } = await import('../www/titan/js/sea.js'));
        ({ wheelSite, wheelSpan } = await import('../www/titan/js/skyline.js'));
        ({ barSpots } = await import('../www/titan/js/world.js'));
    });
    const W = CONFIG.world;
    /** Where a point lands across the frame: -1 is the left edge, +1 the right. */
    const acrossIn = (camera, point) => new THREE.Vector3(point[0], point[1], point[2]).project(camera).x;

    test('THE LOW SEAT FLATTENS THE BAY: with the gun at its left limit, all the water there is to see is a band a few percent of the frame tall', () => {
        const yaw = -CONFIG.seat.yawLimit;
        const shares = {};
        for (const [name, aspect] of SHAPES) {
            const camera = cameraFor(aspect, yaw, 0);
            // Straight down the gun's line: from where the land ends to
            // where the fog has taken everything.
            const coast = coastRange(CONFIG.seat.yawLimit, -1, CONFIG);
            const at = (range) => [range * Math.sin(yaw), CONFIG.sea.level, -range * Math.cos(yaw)];
            const near = heightIn(camera, at(coast));
            const far = heightIn(camera, at(CONFIG.fog.far));
            // Both below the horizon, the far one nearer it.
            expect(near).toBeLessThan(far);
            expect(far).toBeLessThan(0);
            shares[name] = (far - near) / 2;
            // The water begins about a hundred and fifty meters off.
            expect(coast).toBeGreaterThan(130);
            expect(coast).toBeLessThan(170);
        }
        // Nine percent of a desktop's height, and less of a phone's (it
        // was seven until the water was set lower for the swell, which
        // shows a little more of it past the land's edge). This is why the
        // sea is made rough in its OUTLINE (PLANNING 5.8), and why it
        // SHINES: there is little room in a band this thin for shading.
        expect(shares.wide).toBeGreaterThan(0.05);
        expect(shares.wide).toBeLessThan(0.11);
        for (const name of ['tall', 'taller', 'flat']) {
            expect(shares[name]).toBeGreaterThan(0.03);
            expect(shares[name]).toBeLessThan(0.11);
        }
    });

    test('at rest a desktop sees no water at all near the gun: the land\'s edge beside the line is outside the frame', () => {
        const camera = cameraFor(16 / 9);
        for (const side of [-1, 1]) {
            // The nearest water on each flank, level with the gun.
            const edge = [side * W.ridge.width / 2, CONFIG.sea.level, -1];
            expect(Math.abs(acrossIn(camera, edge))).toBeGreaterThan(1);
        }
    });

    test('THE RUNWAY IS A RULER FOR THE FIRST THREE HUNDRED METERS: its bars close up toward the horizon, and the far pairs are a few pixels apart', () => {
        const camera = cameraFor(16 / 9);
        const ranges = [...new Set(barSpots(W.runway).map((b) => b.range))].slice(0, 4);
        // On a frame 900 pixels tall.
        const px = ranges.map((range) => heightIn(camera, [0, 0, -range]) * 450);
        for (let i = 1; i < px.length; i++) {
            expect(px[i]).toBeGreaterThan(px[i - 1]);
            expect(px[i]).toBeLessThan(0);
        }
        const gaps = px.slice(1).map((y, i) => y - px[i]);
        // 150 to 300 is easily told apart, and each gap is smaller than the
        // one before: about 33, 11 and 6 pixels.
        expect(gaps[0]).toBeGreaterThan(25);
        expect(gaps[1]).toBeGreaterThan(8);
        expect(gaps[1]).toBeLessThan(gaps[0] / 2);
        expect(gaps[2]).toBeGreaterThan(4);
        expect(gaps[2]).toBeLessThan(8);
        // And they are across the runway, well inside the frame.
        for (const bar of barSpots(W.runway).slice(0, 8)) expect(Math.abs(acrossIn(camera, [bar.x, 0, bar.z]))).toBeLessThan(0.2);
    });

    test('THE WHEEL: at rest a desktop has its near rim in the frame and its hub just out, and turned to lane five the whole of it', () => {
        const rest = cameraFor(16 / 9);
        const wheel = CONFIG.city.wheel;
        for (const which of ['near', 'far']) {
            const site = wheelSite(CONFIG, which);
            const [a, b] = wheelSpan(CONFIG, which);
            const inner = Math.abs(a.x) < Math.abs(b.x) ? a : b;
            const outer = inner === a ? b : a;
            // Its inner rim, at the hub's height, is inside the frame.
            expect([which, Math.abs(acrossIn(rest, [inner.x, wheel.hub, inner.z])) < 1]).toEqual([which, true]);
            // Its top is under the top of the frame with the gun level (and
            // high in it: at the frame's edge a thing is drawn taller).
            expect(heightIn(rest, [site.x, wheel.hub + wheel.radius, site.z])).toBeLessThan(0.9);
            expect(heightIn(rest, [site.x, wheel.hub + wheel.radius, site.z])).toBeGreaterThan(0.2);
            // Turned to where lane five's titan stands, all of it is in.
            const five = CONFIG.lanes.find((spec) => spec.id === 5);
            const turned = cameraFor(16 / 9, five.to, 0);
            for (const p of [inner, outer]) expect(Math.abs(acrossIn(turned, [p.x, wheel.hub, p.z]))).toBeLessThan(1);
        }
        // The near one's hub is just outside a desktop's frame at rest, and
        // the far one's just inside. That is the trade between them.
        const hub = (which) => { const s = wheelSite(CONFIG, which); return acrossIn(rest, [s.x, wheel.hub, s.z]); };
        expect(hub('near')).toBeGreaterThan(1);
        expect(hub('near')).toBeLessThan(1.15);
        expect(hub('far')).toBeLessThan(1);
        expect(hub('far')).toBeGreaterThan(0.85);
    });

    test('a phone held upright sees neither the wheel nor the water at rest, and both once the gun is turned to lane five or lane one', () => {
        const rest = cameraFor(9 / 19.5);
        const site = wheelSite(CONFIG);
        const [a, b] = wheelSpan(CONFIG);
        for (const p of [a, b]) expect(Math.abs(acrossIn(rest, [p.x, CONFIG.city.wheel.hub, p.z]))).toBeGreaterThan(1);
        const five = CONFIG.lanes.find((spec) => spec.id === 5);
        const turned = cameraFor(9 / 19.5, five.to, 0);
        expect(Math.abs(acrossIn(turned, [site.x, CONFIG.city.wheel.hub, site.z]))).toBeLessThan(1);
        // And to lane one, where there is water behind the titan.
        const one = CONFIG.lanes.find((spec) => spec.id === 1);
        const left = cameraFor(9 / 19.5, one.to, 0);
        const coast = coastRange(-one.to, -1, CONFIG);
        const water = [(coast + 60) * Math.sin(one.to), CONFIG.sea.level, -(coast + 60) * Math.cos(one.to)];
        expect(Math.abs(acrossIn(left, water))).toBeLessThan(0.1);
        expect(heightIn(left, water)).toBeGreaterThan(-1);
        expect(heightIn(left, water)).toBeLessThan(0);
    });
});
