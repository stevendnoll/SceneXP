// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * gunview.js - the gun in the frame.
 *
 * IT IS STILL BOXES: a barrel, a receiver and a shield, parented to the
 * camera so they follow the aim, and since T3 an ammunition can on its left
 * side with the belt's feed running up from it. The living gun (recoil, a
 * muzzle flash that asks the comfort governor first, a barrel that glows
 * after a long burst, falling links) is T7.
 *
 * It sits low in the frame on purpose. The subject of this game is tall, so
 * the middle and the top of the frame are kept clear.
 *
 * THE RELOAD IS SEEN AT THE GUN (PRD 10.2.1). The belt is only ever
 * refilled over the radio, and for the two seconds that takes the gun
 * cannot fire it. So the gun says so itself: it tips forward on its mount,
 * the can drops away and a full one comes up in its place, and it levels as
 * the belt is ready. `reloadPose` is that motion as plain numbers, and it is
 * AT REST AT BOTH ENDS, so the reload begins and ends without a jump and the
 * muzzle is where a tracer leaves it on the first round after.
 *
 * THE GUN TURNS ABOUT ITS MOUNT, NOT ABOUT THE EYE. Everything that moves
 * is inside `body`, whose origin is the mount under the shield. Turned
 * about the eye instead, the whole gun would swing through the frame like a
 * thing held in the hand.
 */

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (v) => {
    const t = clamp01(v);
    return t * t * (3 - 2 * t);
};

/**
 * The gun's pose `share` of the way through a reload (0 as it begins, 1 as
 * the belt is full): `{ dip, roll, can }`. `dip` is how far the muzzle has
 * tipped down and `roll` how far the gun leans, in radians, and `can` is how
 * many meters the ammunition can has dropped away. All three are zero
 * outside a reload and at both of its ends.
 *
 * Down over the first fifth, held while the can is changed, and level over
 * the last fifth. The can is away between a third and just past half.
 */
export function reloadPose(share, look) {
    if (!(share > 0) || !(share < 1)) return { dip: 0, roll: 0, can: 0 };
    const down = ease(share / 0.2) * (1 - ease((share - 0.8) / 0.2));
    const away = ease((share - 0.15) / 0.2) * (1 - ease((share - 0.55) / 0.25));
    return { dip: look.dip * down, roll: look.roll * down, can: look.drop * away };
}

/**
 * Build the gun onto `camera`. Returns `{ group, body, tip, can, apply }`,
 * where `tip` is an empty object at the muzzle and `apply({ reload })` poses
 * the gun: `reload` is the share of a reload done, or null when there is
 * none.
 */
export function createGunView(camera, config) {
    const gun = config.gun;
    const look = config.gunView;
    const metal = new THREE.MeshLambertMaterial({ color: gun.color, flatShading: true });
    const group = new THREE.Group();
    group.name = 'gun';

    const m = gun.muzzle;
    const barrelLength = 1.5;
    // The mount: under the shield, where the gun turns when it tips.
    const mount = { x: m.x, y: m.y - 0.06, z: m.z + barrelLength - 0.1 };
    const body = new THREE.Group();
    body.name = 'gun-body';
    body.position.set(mount.x, mount.y, mount.z);
    group.add(body);
    // Everything is placed by where it is in the camera's frame, as before,
    // and the mount's own place is taken off.
    const put = (mesh, x, y, z) => {
        mesh.position.set(x - mount.x, y - mount.y, z - mount.z);
        body.add(mesh);
        return mesh;
    };

    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, barrelLength), metal);
    barrel.name = 'barrel';
    put(barrel, m.x, m.y, m.z + barrelLength / 2);

    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.7), metal);
    receiver.name = 'receiver';
    put(receiver, m.x, m.y - 0.03, m.z + barrelLength + 0.3);

    // The shield, in two halves with the barrel between them. Kept low and
    // small: at its first size it filled the bottom third of the frame, and
    // on a phone held upright nearly the whole width with it.
    for (const sign of [-1, 1]) {
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.26, 0.04), metal);
        plate.name = 'shield';
        put(plate, m.x + sign * 0.24, m.y - 0.06, m.z + barrelLength - 0.1);
    }

    // The ammunition can, on the gun's left, far enough forward to be in
    // the frame, and the feed that carries the belt up from it. `at` is from
    // the muzzle's own place.
    const canSpec = look.can;
    const can = new THREE.Mesh(
        new THREE.BoxGeometry(canSpec.size[0], canSpec.size[1], canSpec.size[2]),
        new THREE.MeshLambertMaterial({ color: canSpec.color, flatShading: true })
    );
    can.name = 'ammo-can';
    put(can, m.x + canSpec.at[0], m.y + canSpec.at[1], m.z + canSpec.at[2]);
    const canRest = { x: can.position.x, y: can.position.y };

    const feedSpec = look.feed;
    const feed = new THREE.Mesh(
        new THREE.BoxGeometry(feedSpec.size[0], feedSpec.size[1], feedSpec.size[2]),
        new THREE.MeshLambertMaterial({ color: feedSpec.color, flatShading: true })
    );
    feed.name = 'feed';
    put(feed, m.x + feedSpec.at[0], m.y + feedSpec.at[1], m.z + feedSpec.at[2]);

    // Where rounds leave. The orchestrator works the muzzle's place out from
    // the aim alone (stage.js gunPoint), and tests/titan-drawn holds that
    // arithmetic to where this marker really is, with the gun at rest.
    const tip = new THREE.Object3D();
    tip.name = 'muzzle';
    put(tip, m.x, m.y, m.z);

    /** Pose the gun for this frame. */
    function apply({ reload = null } = {}) {
        const pose = reloadPose(reload === null ? 0 : reload, look.reload);
        // Muzzle down, and leaning away from the can so the can is seen.
        body.rotation.set(-pose.dip, 0, -pose.roll);
        // The can drops down and a little out, and the belt goes with it.
        can.position.x = canRest.x - pose.can * 0.35;
        can.position.y = canRest.y - pose.can;
        feed.visible = pose.can < look.reload.drop * 0.1;
        return pose;
    }

    camera.add(group);
    return { group, body, tip, can, feed, apply };
}
