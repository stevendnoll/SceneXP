// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * landmarkview.js - landmarks.js's lists of parts, as meshes.
 *
 * ONE MESH A KIND. `solidOf` merges a thing's parts into a single geometry,
 * each part its own shade, and `stood` stands one copy of it at every spot
 * as an InstancedMesh, so seven airliners are one draw call and so are six
 * masts. A kind that can be flattened is two of them, one standing and one
 * down, and flattening an instance moves it from the first to the second:
 * nothing is built or thrown away during play.
 *
 * Every material here takes scene fog, like the rest of the airfield.
 */

import { rockUnit } from './stone.min.js';

/** Whether this three.js has real geometry to read (the test stub has not). */
function real() {
    const probe = new THREE.BoxGeometry(1, 1, 1);
    const position = probe.attributes && probe.attributes.position;
    return Boolean(position && ArrayBuffer.isView(position.array));
}

/**
 * A swept, tapered slab, ONE UNIT long at its root, tall and thick: the
 * shape of a fin, a tailplane or a wing. Its root runs along the bottom
 * from x = -0.5 to 0.5, and its tip is at the top, `taper` times as long
 * and carried `sweep` of the root's length toward -x. Stood up it is a
 * fin, and turned onto its side it is half a wing. (A box leaned back, which
 * is what every tail here was, is a rectangle from the side at any lean:
 * Steve's look at the airliners.) Under the test stub, a plain box.
 */
export function finGeometry(taper = 0.4, sweep = 0.5) {
    if (!real()) return new THREE.BoxGeometry(1, 1, 1);
    // The outline, counter-clockwise seen from +z: root trailing, root
    // leading, tip leading, tip trailing.
    const outline = [[-0.5, -0.5], [0.5, -0.5], [0.5 - sweep, 0.5], [0.5 - sweep - taper, 0.5]];
    const positions = [];
    for (const z of [0.5, -0.5]) for (const [x, y] of outline) positions.push(x, y, z);
    const n = outline.length;
    // The two faces, and a wall for every edge of the outline, each wound
    // so that it faces outward.
    const index = [0, 1, 2, 0, 2, 3, n, n + 2, n + 1, n, n + 3, n + 2];
    for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        index.push(i, n + i, n + j, i, n + j, j);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
    geometry.setIndex(index);
    return geometry;
}

/** One part's own geometry, a unit across, before it is stretched and
 *  stood where it belongs. */
export function partGeometry(part) {
    if (part.shape === 'tube') return new THREE.CylinderGeometry(0.5 * part.taper, 0.5, 1, part.sides);
    if (part.shape === 'fin') return finGeometry(part.taper, part.sweep);
    return new THREE.BoxGeometry(1, 1, 1);
}

/**
 * A list of parts as one geometry, each part shaded by its `tone` of
 * `color`, or in a color of its own. Under the test stub, a plain box.
 */
export function solidOf(parts, color) {
    if (!real()) return new THREE.BoxGeometry(1, 1, 1);
    const positions = [];
    const colors = [];
    const matrix = new THREE.Matrix4();
    const at = new THREE.Vector3();
    const turn = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const scale = new THREE.Vector3();
    const tint = new THREE.Color();
    for (const part of parts) {
        const made = partGeometry(part);
        const flat = made.toNonIndexed();
        at.set(part.at[0], part.at[1], part.at[2]);
        turn.setFromEuler(euler.set(part.turn[0], part.turn[1], part.turn[2]));
        scale.set(part.size[0], part.size[1], part.size[2]);
        flat.applyMatrix4(matrix.compose(at, turn, scale));
        const array = flat.getAttribute('position').array;
        tint.set(part.color === null || part.color === undefined ? color : part.color).multiplyScalar(part.tone);
        for (let i = 0; i < array.length; i += 3) {
            positions.push(array[i], array[i + 1], array[i + 2]);
            colors.push(tint.r, tint.g, tint.b);
        }
        made.dispose();
        flat.dispose();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colors), 3));
    geometry.computeVertexNormals();
    return geometry;
}

/** A lump: one of stone.js's rocks as a geometry, for a sandbag or a piece
 *  of rubble. Each face is a shade of whatever color its material has. */
export function lumpOf(seed, rock) {
    if (!real()) return new THREE.BoxGeometry(1, 1, 1);
    const unit = rockUnit(seed, rock);
    const colors = new Float32Array(unit.shades.length * 3);
    for (let i = 0; i < unit.shades.length; i++) colors.fill(unit.shades[i], i * 3, i * 3 + 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(unit.positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    return geometry;
}

/** The material of everything built from parts: lit, flat, shaded by part. */
export function partMaterial() {
    return new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true, vertexColors: true });
}

// Made at the first use and not when the file is read: a test reads this
// file before it has a three.js to give it.
let work = null;

/** Where an instance stands: at a spot, turned about y, stretched if the
 *  spot says so. `gone` draws it as nothing. */
function placed(spot, turn = spot.turn || 0, gone = false) {
    if (!work || work.three !== THREE) {
        work = {
            matrix: new THREE.Matrix4(), position: new THREE.Vector3(), quaternion: new THREE.Quaternion(),
            scale: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), three: THREE
        };
    }
    work.position.set(spot.x, spot.y || 0, spot.z);
    work.quaternion.setFromAxisAngle(work.up, turn);
    if (gone) work.scale.set(0, 0, 0);
    else work.scale.set(spot.width || 1, spot.height || 1, spot.depth || 1);
    return work.matrix.compose(work.position, work.quaternion, work.scale);
}

/** One geometry stood at every spot, as one instanced mesh. */
export function stood(geometry, material, spots, name) {
    const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
    spots.forEach((spot, i) => mesh.setMatrixAt(i, placed(spot)));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.name = name;
    // Spread across the whole field, and culled by one copy's bounds.
    mesh.frustumCulled = false;
    return mesh;
}

/**
 * A kind that a foot can flatten: `up` and `down` geometries, stood at
 * `spots`. Returns `{ up, down, flatten(index, toward), reset() }`.
 * `flatten` takes the standing one away and puts the flattened one there,
 * turned to `toward` when the kind falls a way (a mast), and left as it
 * stood when it does not (an airliner, a truck).
 */
export function flattenable(up, down, material, spots, name, { falls = false } = {}) {
    const standing = stood(up, material, spots, name);
    const fallen = stood(down, material, spots, `${name}-down`);
    const reset = () => {
        spots.forEach((spot, i) => {
            standing.setMatrixAt(i, placed(spot));
            fallen.setMatrixAt(i, placed(spot, 0, true));
        });
        standing.instanceMatrix.needsUpdate = true;
        fallen.instanceMatrix.needsUpdate = true;
    };
    reset();
    return {
        up: standing,
        down: fallen,
        reset,
        flatten(index, toward = 0) {
            const spot = spots[index];
            if (!spot) return;
            standing.setMatrixAt(index, placed(spot, 0, true));
            fallen.setMatrixAt(index, placed(spot, falls ? toward : (spot.turn || 0)));
            standing.instanceMatrix.needsUpdate = true;
            fallen.instanceMatrix.needsUpdate = true;
        }
    };
}
