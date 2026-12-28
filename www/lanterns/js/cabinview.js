// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * cabinview.js - the cabin, drawn (2026-12-26): cabinshape.js's shapes, the
 * door on its hinges, the lit windows, and THE LIGHT IN THE DOORWAY.
 *
 * That last is what there is to run at. The fog closes long before anybody can
 * see a cabin through it (fog.js), and with every lantern out and no
 * flashlight there would be nothing at all to say which way home was. So the
 * open door is seen from far off as a lantern is, a soft light and no more,
 * and only from the side the door is on. It goes as the door itself is seen.
 *
 * FOUR DRAWS AT THE MOST, AND ONE FROM FAR OFF: the fog has the rest.
 */

import { cabinOf, inCabin } from './cabin.min.js';
import { cabinArrays, doorArrays, paneArrays, LOOK } from './cabinshape.min.js';

/** How far round the door goes when it stands open, in radians: back against
 *  the wall. */
const OPEN = 168 * Math.PI / 180;
/** The light in the doorway: how wide, where it is all there, and where the
 *  door has taken over from it, in meters. (It is as low as a door is, or the
 *  ground would cut it off in a line.) */
export const BEACON = Object.freeze({ wide: 1.75, tall: 1.75, high: 1.3, from: 15, gone: 8, color: [1, 0.56, 0.24], level: 1 });

const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** How much of the light in the doorway there is to see from a place, 0 to 1,
 *  with the door so far `open`. */
export function beaconAt(eye, cabin, open = 1) {
    const ahead = cabin.front - eye.z;
    const off = Math.hypot(eye.x - cabin.home.x, ahead);
    if (ahead <= 0 || off < 1e-6) return 0;
    // (From the side of the house a door is an edge.)
    const facing = clamp01((ahead / off - 0.12) / 0.4);
    return facing * open * clamp01((off - BEACON.gone) / (BEACON.from - BEACON.gone));
}

function geometryOf(arrays) {
    const geometry = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'color']) geometry.setAttribute(name, new THREE.BufferAttribute(arrays[name], 3));
    return geometry;
}

/** A disc that is brightest in the middle and gone at its rim. */
function softDisc() {
    const disc = new THREE.RingGeometry(0.0001, 1, 30, 10);
    const spots = disc.attributes.position;
    const colors = new Float32Array(spots.count * 3);
    for (let i = 0; i < spots.count; i++) {
        const k = Math.max(0, 1 - Math.hypot(spots.array[i * 3], spots.array[i * 3 + 1])) ** 5;
        colors.set(BEACON.color.map((c) => c * k), i * 3);
    }
    disc.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return disc;
}

/**
 * The cabin in the scene. `update(eye, { open, shimmer, from, fire })` each frame:
 * where it is seen from, how far open the door is (0 to 1), how the fire is
 * burning, where the flashlight is, and how much of the fire is left (0 to 1). It returns whether any of the house is
 * near enough to be drawn, which is whether the fire in it is.
 */
export function createCabinView(scene, config) {
    const cabin = cabinOf(config.camp.cabin);
    const far = config.night.fog ? config.night.fog.far : 40;
    const group = new THREE.Group();
    group.name = 'cabin';

    const arrays = cabinArrays(cabin, config.camp);
    const matte = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, dithering: true });
    const house = new THREE.Mesh(geometryOf(arrays), matte);
    house.name = 'house';

    const leaf = doorArrays(cabin);
    const door = new THREE.Mesh(geometryOf(leaf), matte);
    door.name = 'door';
    door.position.set(cabin.hinge.x, 0, cabin.hinge.z);
    for (const mesh of [house, door]) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
    }

    const lights = paneArrays(cabin);
    const panes = new THREE.Mesh(geometryOf(lights), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    panes.name = 'panes';
    const pane = new THREE.Color(LOOK.colors.pane);
    group.add(house, door, panes);

    const glow = new THREE.Mesh(softDisc(), new THREE.MeshBasicMaterial({
        color: 0xffffff, vertexColors: true, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending
    }));
    glow.name = 'doorlight';
    glow.position.set(cabin.home.x, BEACON.high, cabin.front - 0.1);
    glow.scale.set(BEACON.wide, BEACON.tall, 1);

    const middle = { x: 0, z: (cabin.front + cabin.back) / 2 };
    const across = Math.hypot(cabin.half, (cabin.back - cabin.front) / 2) + 0.6;

    function update(eye, { open = 1, shimmer = 1, from = eye, fire = 1 } = {}) {
        const near = Math.hypot(eye.x - middle.x, eye.z - middle.z) < far + across;
        group.visible = near;
        // (Nor does a flashlight ask it for a shadow from out in the trees. AND
        // NOT OF THE HOUSE, FOR SOMEBODY LOOKING FROM IN IT, which is the most
        // there ever is to draw: whatever its walls would keep the light off
        // is behind them from there as well.)
        const casts = Math.hypot(from.x - middle.x, from.z - middle.z) < far + across;
        house.castShadow = casts && !inCabin(eye.x, eye.z, cabin);
        door.castShadow = casts;
        // It is shut across +x from its hinge, and opens into the room.
        door.rotation.y = -OPEN * clamp01(open);
        panes.material.color.copy(pane).multiplyScalar((0.5 + 0.4 * shimmer) * fire);
        const level = beaconAt(eye, cabin, clamp01(open)) * BEACON.level;
        glow.visible = level > 0;
        if (glow.visible) {
            glow.material.color.setScalar(level * shimmer);
            glow.rotation.y = Math.atan2(eye.x - glow.position.x, eye.z - glow.position.z);
        }
        return near;
    }

    scene.add(group, glow);
    return { group, house, door, panes, glow, cabin, update, triangles: arrays.triangles + leaf.triangles + lights.triangles };
}
