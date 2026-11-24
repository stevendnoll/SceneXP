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
const { createTitanView, seamColorAt, blotOpacity } = await import('../www/titan/js/titanview.js');
const { createGunView } = await import('../www/titan/js/gunview.js');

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
        expect(box.min.y).toBeCloseTo(0, 6);
        expect(box.max.y).toBeCloseTo(build.height, 6);
        // Facing +Z, its toes are ahead of its heels.
        expect(box.max.z).toBeCloseTo(Math.max(build.footFront, box.max.z), 6);
        expect(box.max.z).toBeGreaterThan(-box.min.z);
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

    test('the view sets them from the titan\'s own distance', () => {
        const build = buildOf('walker', CONFIG.titans);
        const titan = createTitanView(build, CONFIG);
        const lane = laneById(lanes, 3);
        const far = placeStanding(build, lane, 0, CONFIG.gait);
        titan.apply(far.pose, far.place);
        expect(titan.seam.color.getHex(THREE.SRGBColorSpace)).toBe(CONFIG.fog.color);
        const near = placeStanding(build, lane, lane.length, CONFIG.gait);
        titan.apply(near.pose, near.place);
        expect(titan.seam.color.getHex(THREE.SRGBColorSpace)).toBe(CONFIG.titans.look.seam);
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
