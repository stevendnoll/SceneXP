// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * campview.js - the camp, drawn (TASKS N8): everything in it that never
 * moves, as one mesh, and the fallen leaves near the seat, as one more.
 *
 * camp.js has the shapes and says why. Nothing here is decided: the camp is
 * lit by the scene's own lights like the figures are, throws the beam's
 * shadows, and takes the night's fade.
 *
 * THE LEAVES LIE STILL. They are the ground, seen close. The ones the wind
 * takes are airview.js's, and are the same leaf.
 */

import { campArrays, leafArrays, litterSpots } from './camp.min.js';

/** A fallen leaf, as a geometry: the litter's, and the wind's. */
export function leafGeometry() {
    const leaf = leafArrays();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(leaf.position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(leaf.normal, 3));
    return geometry;
}

/**
 * The camp in the scene. `woods` is woods.js `buildWoods`'s. Returns
 * `{ group, camp, litter, spots, triangles }`.
 */
export function createCampView(scene, config, woods, { mobile = false } = {}) {
    const group = new THREE.Group();
    group.name = 'camp';

    const arrays = campArrays(config, woods);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(arrays.position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(arrays.normal, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(arrays.color, 3));
    const camp = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, dithering: true }));
    camp.name = 'things';
    camp.castShadow = true;
    camp.receiveShadow = true;
    group.add(camp);

    const L = config.camp.litter;
    const spots = litterSpots(config, woods, mobile ? L.mobile : L.count);
    const litter = new THREE.InstancedMesh(
        leafGeometry(), new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide, dithering: true }), spots.length
    );
    litter.name = 'litter';
    litter.receiveShadow = true;
    litter.frustumCulled = false;
    const lying = new THREE.Object3D();
    const tint = new THREE.Color();
    spots.forEach((leaf, i) => {
        lying.position.set(leaf.x, leaf.y, leaf.z);
        lying.rotation.set(leaf.tip, leaf.turn, leaf.roll);
        lying.scale.set(leaf.size, leaf.size, leaf.size);
        lying.updateMatrix();
        litter.setMatrixAt(i, lying.matrix);
        litter.setColorAt(i, tint.set(config.weather.leaves.colors[leaf.tint]));
    });
    litter.instanceMatrix.needsUpdate = true;
    group.add(litter);

    scene.add(group);
    return { group, camp, litter, spots, triangles: arrays.triangles };
}
