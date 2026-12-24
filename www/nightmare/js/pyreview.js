// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * pyreview.js - the fire the sun sets on them (pyre.js), drawn.
 *
 * Every tongue of flame on every one of them is one instance of the same
 * four-sided spike, in one draw: additive, so where two cross it is
 * hotter, and written to no depth, so a flame never cuts a hole in the
 * one behind it. A tongue is the color of its heat, pale at the hottest
 * and a deep orange as it dies.
 *
 * `update(t, burning, { still })` each frame of a morning: `burning` is
 * one `{ x, z, size, seed, flame }` for each of them (pyre.js `burnAt`
 * gives `flame`). `clear()` puts every one of them out.
 */

import { tongueAt } from './pyre.min.js';
import { mostOf } from './watchers.min.js';
import { standOf } from './carving.min.js';

/** One tongue: a spike a meter tall on a base a meter across, four sides
 *  and no floor, as `[x, y, z]` corners, three to a triangle. */
export function spikeCorners() {
    const base = [[0.5, 0, 0], [0, 0, 0.5], [-0.5, 0, 0], [0, 0, -0.5]];
    const tip = [0, 1, 0];
    const corners = [];
    for (let i = 0; i < 4; i++) corners.push(base[i], base[(i + 1) % 4], tip);
    return corners;
}

export function createPyreView(scene, config) {
    const B = config.ending.won.burn;
    // Room for every one of them there can be at once (watchers.js
    // `mostOf`): a night's own, and an hour's pack and pair. Each burns
    // in the morning, and any of them may be burned in the night.
    const room = mostOf(config) * B.tongues;
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.BufferAttribute(new Float32Array(spikeCorners().flat()), 3));
    const mesh = new THREE.InstancedMesh(shape, new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide, fog: false
    }), room);
    mesh.name = 'pyres';
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.visible = false;
    const hot = new THREE.Color(B.hot);
    const cool = new THREE.Color(B.cool);
    const tint = new THREE.Color();
    for (let i = 0; i < room; i++) mesh.setColorAt(i, cool);
    const stand = new THREE.Object3D();

    function update(t, burning, { still = false } = {}) {
        let drawn = 0;
        for (const one of burning || []) {
            if (!(one.flame > 0)) continue;
            for (let j = 0; j < B.tongues && drawn < room; j++) {
                // (Up the length of it AS IT IS: one that squats is under
                // half as tall as one that stands.)
                const at = tongueAt(one, j, B.tongues, one.flame, t, config.figure.height * standOf(one.pose), B, still);
                if (!(at.tall > 0.01)) continue;
                stand.position.set(at.x, at.y, at.z);
                stand.rotation.set(0, j * 1.3, 0);
                stand.scale.set(at.wide, at.tall, at.wide);
                stand.updateMatrix();
                mesh.setMatrixAt(drawn, stand.matrix);
                tint.copy(cool).lerp(hot, Math.max(0, Math.min(1, at.heat))).multiplyScalar(0.35 + 0.65 * at.heat);
                mesh.setColorAt(drawn, tint);
                drawn += 1;
            }
        }
        mesh.count = drawn;
        mesh.visible = drawn > 0;
        if (drawn) {
            mesh.instanceMatrix.needsUpdate = true;
            if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        }
        return drawn;
    }

    function clear() {
        mesh.count = 0;
        mesh.visible = false;
    }

    scene.add(mesh);
    return { mesh, update, clear, room };
}
