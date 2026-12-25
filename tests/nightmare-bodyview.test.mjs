// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The visitor, seen from outside (www/nightmare/js/bodyview.js, 2026-12-24),
 * on real three.js and with the site's own avatars: that whoever they have
 * made stands on the ground, walks, and has the flashlight in their hand and
 * not beside it. And what the stage does for a camera that is not their eye.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const THREE = await loadRealThree();
globalThis.THREE = THREE;
const { NIGHTMARE_CONFIG } = await import('../www/nightmare/js/config.js');
const { walkRules, WALK } = await import('../www/nightmare/js/walkground.js');
const { buildScene } = await import('../www/nightmare/js/stage.js');
const { createBody, heldAt, reachFor, HELD } = await import('../www/nightmare/js/bodyview.js');
const kit = await import('../www/shared/js/avatar-1.0.0.js');
const figure = await import('../www/shared/js/avatar-figure-1.0.0.js');

const C = walkRules(NIGHTMARE_CONFIG);
const ghost = (me = {}, on = true) => ({ W: WALK, torch: { on }, me: { x: 4, z: -7, yaw: 0.8, pitch: -0.05, gone: 0.3, pace: WALK.me.pace, ...me } });

/** Somebody with `avatar` saved, or with nothing. */
async function bodyOf(avatar = null) {
    const scene = new THREE.Scene();
    const store = { hasSaved: () => Boolean(avatar), load: () => avatar };
    const body = createBody(scene, { saved: () => Boolean(avatar), load: async () => ({ kit: { ...kit, createAvatarStore: () => store }, figure }) });
    expect(await body.ready()).toBe(true);
    const [torch, group] = scene.children;
    return { scene, body, torch, group };
}

test('IT IS THEIR OWN AVATAR, or the site\'s own for whoever has none, and it is not there until it is wanted', async () => {
    const mine = await bodyOf({ ...kit.DEFAULT_AVATAR, build: 'curvy' });
    expect(mine.body.own()).toBe(true);
    const { body, torch, group } = await bodyOf();
    expect(body.own()).toBe(false);
    expect([torch.visible, group.visible]).toEqual([false, false]);
    body.show(ghost());
    expect([torch.visible, group.visible]).toEqual([true, true]);
    body.hide();
    expect([torch.visible, group.visible]).toEqual([false, false]);
    // Nothing of them is in the way of their own flashlight.
    group.traverse((node) => { if (node.isMesh) expect(node.castShadow).toBe(false); });
});

test('THEY STAND WHERE THEY STOOD, facing the way they were going, on the ground, and their legs go', async () => {
    const { scene, body, group } = await bodyOf();
    const angles = new Set();
    for (const gone of [0.1, 0.4, 0.7, 1]) {
        const world = ghost({ gone });
        body.show(world);
        scene.updateMatrixWorld(true);
        expect([group.position.x, group.position.z]).toEqual([4, -7]);
        const front = new THREE.Vector3(0, 0, 1).applyQuaternion(group.quaternion);
        expect(front.x).toBeCloseTo(Math.sin(0.8), 6);
        expect(front.z).toBeCloseTo(-Math.cos(0.8), 6);
        const box = new THREE.Box3().setFromObject(group);
        expect(box.min.y).toBeGreaterThan(-0.05);
        expect(box.min.y).toBeLessThan(0.16);
        group.traverse((node) => { if (node.userData.isLeg) angles.add(node.rotation.x.toFixed(3)); });
    }
    expect(angles.size).toBeGreaterThan(4);
    // Standing still, they are standing still.
    body.show(ghost({ pace: 0 }));
    group.traverse((node) => { if (node.userData.isLeg) expect(Math.abs(node.rotation.x)).toBe(0); });
});

test('THE FLASHLIGHT IS IN THEIR HAND, whatever they are built like, and points where they look, and is out when it is out', async () => {
    const everybody = [...kit.BUILDS.map(({ id }) => ({ build: id })), ...kit.MUSCLES.map(({ id }) => ({ muscles: id }))];
    expect(everybody.length).toBeGreaterThanOrEqual(9);
    for (const avatar of [null, ...everybody.map((one) => ({ ...kit.DEFAULT_AVATAR, ...one }))]) {
        const { scene, body, torch, group } = await bodyOf(avatar);
        body.show(ghost());
        scene.updateMatrixWorld(true);
        let hand = null;
        group.traverse((node) => { if (node.userData.isHand && node.getWorldPosition(new THREE.Vector3()).distanceTo(torch.position) < 0.1) hand = node; });
        expect(hand).not.toBe(null);
        // On their right, out ahead of them, at about the height of a waist.
        const ahead = (torch.position.x - 4) * Math.sin(0.8) - (torch.position.z + 7) * Math.cos(0.8);
        const right = (torch.position.x - 4) * Math.cos(0.8) + (torch.position.z + 7) * Math.sin(0.8);
        expect(ahead).toBeGreaterThan(0.25);
        expect(right).toBeGreaterThan(0.08);
        expect(torch.position.y).toBeGreaterThan(0.85);
        expect(torch.position.y).toBeLessThan(1.4);
        const beam = new THREE.Vector3(0, 0, -1).applyQuaternion(torch.quaternion);
        expect(beam.x).toBeCloseTo(Math.sin(0.8) * Math.cos(0.05), 4);
        const lens = torch.children[1].material.color;
        expect(lens.r).toBe(1);
        body.show(ghost({}, false));
        expect(lens.r).toBeLessThan(0.1);
    }
});

test('an arm reaches what it can, and points at what it cannot', () => {
    const [upper, fore] = [0.3, 0.32];
    for (const [ahead, down] of [[0.4, 0.2], [0.1, 0.4], [0.5, 0.3]]) {
        const bend = reachFor(ahead, down, upper, fore);
        const z = upper * Math.sin(bend.upper) + fore * Math.sin(bend.upper + bend.fore);
        const y = upper * Math.cos(bend.upper) + fore * Math.cos(bend.upper + bend.fore);
        expect(z).toBeCloseTo(ahead, 2);
        expect(y).toBeCloseTo(down, 2);
        // The elbow is under it and not over it.
        expect(bend.fore).toBeGreaterThanOrEqual(0);
    }
    expect(reachFor(3, 0, upper, fore).fore).toBeLessThan(0.1);
});

test('A PICTURE WITH NOBODY IN IT is still one: if their figure will not come, the flashlight is there without them', async () => {
    const scene = new THREE.Scene();
    const body = createBody(scene, { load: async () => { throw new Error('offline'); } });
    expect(await body.ready()).toBe(false);
    body.show(ghost());
    expect(scene.children).toHaveLength(1);
    const at = heldAt(ghost().me);
    expect(scene.children[0].position.toArray()).toEqual([at.x, at.y, at.z]);
    expect(at.y).toBe(HELD.up);
    body.hide();
    expect(scene.children[0].visible).toBe(false);
});

describe('the stage, for a camera that is not their eye (stage.js)', () => {
    const built = buildScene(C, { aspect: 9 / 16 });
    const place = (node) => node.getWorldPosition(new THREE.Vector3());

    test('THE FLASHLIGHT GOES WHERE THEY CARRY IT, and comes back to the eye exactly as it was', () => {
        const before = [built.torch.position.toArray(), built.torch.target.position.toArray(), built.torch.parent];
        built.carry({ x: 3, y: 1.1, z: -2, yaw: Math.PI / 2, pitch: 0 });
        built.scene.updateMatrixWorld(true);
        expect(place(built.torch).toArray().map((v) => Number(v.toFixed(6)))).toEqual([3, 1.1, -2]);
        // (A quarter turn to the right is along x.)
        const aim = place(built.torch.target).sub(place(built.torch));
        expect(aim.x).toBeCloseTo(1, 6);
        expect(aim.z).toBeCloseTo(0, 6);
        built.carry(null);
        expect([built.torch.position.toArray(), built.torch.target.position.toArray(), built.torch.parent]).toEqual(before);
    });

    test('WHAT IT SEES BY is at the camera, as bright as asked at the distance asked, and is out again after', () => {
        const { color } = built.flare;
        const was = [color.getHex(), built.flare.position.toArray(), built.flare.intensity];
        built.setNightEye({ x: 1, y: 2, z: 3, reach: 12 });
        expect(built.flare.position.toArray()).toEqual([1, 2, 3]);
        expect(built.flare.intensity / 12 ** built.flare.decay).toBeCloseTo(C.light.hold, 9);
        expect(color.getHex()).toBe(0xffffff);
        built.setNightEye(null);
        expect([color.getHex(), built.flare.position.toArray(), built.flare.intensity]).toEqual(was);
    });
});
