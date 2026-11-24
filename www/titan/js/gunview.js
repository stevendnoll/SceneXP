// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * gunview.js - the gun in the frame.
 *
 * AT T0 IT IS THREE BOXES: a barrel, a receiver and a shield, parented to
 * the camera so they follow the aim. The living gun (recoil, a muzzle flash
 * that asks the comfort governor first, a barrel that glows after a long
 * burst, falling links) is T7.
 *
 * It sits low in the frame on purpose. The subject of this game is tall, so
 * the middle and the top of the frame are kept clear.
 */

/**
 * Build the gun onto `camera`. Returns `{ group, tip }`, where `tip` is an
 * empty object at the muzzle.
 */
export function createGunView(camera, config) {
    const gun = config.gun;
    const metal = new THREE.MeshLambertMaterial({ color: gun.color, flatShading: true });
    const group = new THREE.Group();
    group.name = 'gun';

    const m = gun.muzzle;
    const barrelLength = 1.5;
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, barrelLength), metal);
    barrel.position.set(m.x, m.y, m.z + barrelLength / 2);
    barrel.name = 'barrel';
    group.add(barrel);

    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.7), metal);
    receiver.position.set(m.x, m.y - 0.03, m.z + barrelLength + 0.3);
    receiver.name = 'receiver';
    group.add(receiver);

    // The shield, in two halves with the barrel between them. Kept low and
    // small: at its first size it filled the bottom third of the frame, and
    // on a phone held upright nearly the whole width with it.
    for (const sign of [-1, 1]) {
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.26, 0.04), metal);
        plate.position.set(m.x + sign * 0.24, m.y - 0.06, m.z + barrelLength - 0.1);
        plate.name = 'shield';
        group.add(plate);
    }

    // Where rounds leave. The orchestrator works the muzzle's place out from
    // the aim alone (stage.js gunPoint), and tests/titan-drawn holds that
    // arithmetic to where this marker really is.
    const tip = new THREE.Object3D();
    tip.position.set(m.x, m.y, m.z);
    tip.name = 'muzzle';
    group.add(tip);

    camera.add(group);
    return { group, tip };
}
