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
 *
 * THE WEAPON IN HAND IS SEEN AT THE GUN TOO (TASKS T4). Each pickup puts
 * boxes of its own on the gun: a launch tube over the barrel, a sleeve and
 * a wide brake at the muzzle, two long rails. A CHANGE OF WEAPON IS A DIP:
 * the gun goes down, the boxes change at the bottom where the change is
 * least seen, and it comes up as the new thing (`swapPose`, `bodyAt`). The
 * dip is the view's own half second and not the rules': the weapon is in
 * hand, and fires, from the step the icon was taken.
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
 * How far the gun has dipped `share` of the way through a change of weapon
 * (0 as it begins, 1 as it ends), in radians: nothing at either end, and
 * all of `look.dip` half way.
 */
export function swapPose(share, look) {
    if (!(share > 0) || !(share < 1)) return 0;
    return look.dip * Math.sin(Math.PI * share);
}

/** Which weapon's boxes are on the gun `share` of the way through a change
 *  from one to another: the old until the bottom of the dip, the new after. */
export function bodyAt(share, from, to) {
    return share >= 0.5 ? to : from;
}

/**
 * Build the gun onto `camera`. Returns `{ group, body, tip, can, feed,
 * bodies, apply }`, where `tip` is an empty object at the muzzle, `bodies`
 * the boxes of each pickup weapon by its name, and
 * `apply({ reload, weapon }, delta)` poses the gun: `reload` is the share of
 * a reload done, or null when there is none, `weapon` what is in hand, and
 * `delta` the seconds a change of weapon moves on by.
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

    // The boxes each pickup weapon puts on the gun, placed from the muzzle
    // as the can is, and hidden until that weapon is in hand.
    const weaponLook = config.weaponView.gun;
    const fitted = new THREE.MeshLambertMaterial({ color: weaponLook.color, flatShading: true });
    const bodies = {};
    for (const weapon of ['rockets', 'flak', 'lance']) {
        bodies[weapon] = weaponLook[weapon].map((part) => {
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(part.size[0], part.size[1], part.size[2]), fitted);
            mesh.name = `${weapon}-${part.name}`;
            mesh.visible = false;
            return put(mesh, m.x + part.at[0], m.y + part.at[1], m.z + part.at[2]);
        });
    }
    // What is drawn on the gun now, and a change under way: from what, to
    // what, and how many seconds in.
    let drawn = 'mg';
    let swap = null;

    // Where rounds leave. The orchestrator works the muzzle's place out from
    // the aim alone (stage.js gunPoint), and tests/titan-drawn holds that
    // arithmetic to where this marker really is, with the gun at rest.
    const tip = new THREE.Object3D();
    tip.name = 'muzzle';
    put(tip, m.x, m.y, m.z);

    /** Pose the gun for this frame. Returns the pose, with the weapon whose
     *  boxes are on the gun now. */
    function apply({ reload = null, weapon = drawn } = {}, delta = 0) {
        const pose = reloadPose(reload === null ? 0 : reload, look.reload);
        // A change of weapon: begun when what is in hand is not what is
        // being changed to (or drawn), and moved on by the frame.
        if (weapon !== (swap ? swap.to : drawn)) swap = { from: drawn, to: weapon, t: 0 };
        let dip = 0;
        if (swap) {
            swap.t += delta;
            const share = swap.t / weaponLook.swap.seconds;
            drawn = bodyAt(share, swap.from, swap.to);
            dip = swapPose(share, weaponLook.swap);
            if (share >= 1) swap = null;
        }
        for (const [name, meshes] of Object.entries(bodies)) {
            for (const mesh of meshes) mesh.visible = name === drawn;
        }
        // Muzzle down, and leaning away from the can so the can is seen.
        body.rotation.set(-(pose.dip + dip), 0, -pose.roll);
        // The can drops down and a little out, and the belt goes with it.
        can.position.x = canRest.x - pose.can * 0.35;
        can.position.y = canRest.y - pose.can;
        feed.visible = pose.can < look.reload.drop * 0.1;
        return { dip: pose.dip + dip, roll: pose.roll, can: pose.can, weapon: drawn };
    }

    /** Put the gun as a run begins: the machine gun, level, nothing changing. */
    function reset() {
        swap = null;
        drawn = 'mg';
        return apply({ reload: null, weapon: 'mg' });
    }

    camera.add(group);
    return { group, body, tip, can, feed, bodies, apply, reset };
}
