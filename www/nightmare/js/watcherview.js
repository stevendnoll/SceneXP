// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * watcherview.js - the figures, drawn.
 *
 * A FIGURE IS NEVER ANIMATED (PRD principle 1 and 8). It is only ever seen
 * standing still, so there is no skeleton here and nothing eased between
 * two poses. A figure in a pose is one flat-shaded mesh, and a change of
 * pose, which only ever happens in the dark, is a change of geometry.
 *
 * EVERY FACE IS A FLAT CUT. carving.js gives each block as corners, and
 * each of a block's triangles carries its own normal on all three corners,
 * so no edge is ever smoothed. That is the look: wood cut with an axe.
 *
 * FOUR TONES, ONE MESH. The wood of the body, the dark of the hollows
 * under the brow, the glint in them, and the paler wood of the mask are
 * four materials on one geometry's groups (the mask came last, 2026-12-13,
 * so it is last in the list and the first three kept their places). The
 * glint is unlit and is not drawn at all until `setShine` shows it: it
 * belongs to the soft edge of the beam, where a figure is not yet held
 * (PRD 6.2), and the rules that decide that are N3's.
 *
 * A figure faces the seat, always, and casts into the beam's shadow map,
 * so each throws a long shadow away behind it.
 */

import { piecesOf, poseOf, trianglesOf } from './carving.min.js';

/** The tones, in the order of the mesh's materials. */
export const TONES = Object.freeze(['wood', 'dark', 'eye', 'mask']);

/**
 * A posed figure's triangles as plain arrays:
 * `{ position, normal, groups, triangles }`, with no index, every triangle
 * flat. `pieces` is carving.js `piecesOf`'s. `groups` is
 * `[{ start, count, material }]`, one for each tone that has anything in it.
 */
export function figureArrays(pieces) {
    const byTone = TONES.map(() => []);
    pieces.forEach((piece, p) => {
        const tone = Math.max(0, TONES.indexOf(piece.tone));
        // Which way each face's crease runs is the block's own, so it is
        // the same in every pose.
        for (const triangle of trianglesOf(piece.corners, (p * 37 + 11) & 63)) byTone[tone].push(triangle);
    });
    const count = byTone.reduce((sum, list) => sum + list.length, 0);
    const position = new Float32Array(count * 9);
    const normal = new Float32Array(count * 9);
    const groups = [];
    let t = 0;
    byTone.forEach((list, tone) => {
        if (!list.length) return;
        groups.push({ start: t * 3, count: list.length * 3, material: tone });
        for (const [a, b, c] of list) {
            const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
            const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
            const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
            const length = Math.hypot(n[0], n[1], n[2]) || 1;
            [a, b, c].forEach((corner, k) => {
                position.set(corner, t * 9 + k * 3);
                normal.set([n[0] / length, n[1] / length, n[2] / length], t * 9 + k * 3);
            });
            t += 1;
        }
    });
    return { position, normal, groups, triangles: count };
}

/** A three.js geometry for a figure in a pose. */
export function figureGeometry(seed, pose, F) {
    const arrays = figureArrays(piecesOf(seed, pose, { height: F.height, cut: F.cut }));
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(arrays.position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(arrays.normal, 3));
    for (const g of arrays.groups) geometry.addGroup(g.start, g.count, g.material);
    return geometry;
}

/** The turn about the upright axis that faces a figure at (x, z) to the
 *  seat. A figure is cut facing +z. */
export function facingOf(x, z) {
    return Math.atan2(-x, -z);
}

/**
 * The figures in the scene. `place(list)` stands them: each of `list` is
 * `{ x, z, pose, leg, seed }`, a ground spot, a pose by name, a leg forward
 * or none, and the seed it is cut by. Figures beyond the list's length are
 * put away. `setShine(level)` shows the glint in every eye, 0 to 1.
 */
export function createWatcherView(scene, config) {
    const F = config.figure;
    const group = new THREE.Group();
    group.name = 'watchers';
    const wood = new THREE.MeshLambertMaterial({ color: F.wood, dithering: true });
    const dark = new THREE.MeshLambertMaterial({ color: F.dark, dithering: true });
    const eye = new THREE.MeshBasicMaterial({ color: F.eye, transparent: true, opacity: 0 });
    eye.visible = false;
    const mask = new THREE.MeshLambertMaterial({ color: F.mask, dithering: true });
    const materials = [wood, dark, eye, mask];
    const meshes = [];
    // One geometry for each figure in each pose it has stood in.
    const cut = new Map();

    function geometryFor(seed, pose, leg) {
        const key = `${seed}|${pose}|${leg || ''}`;
        if (!cut.has(key)) cut.set(key, figureGeometry(seed, poseOf(pose, leg), F));
        return cut.get(key);
    }

    function place(list) {
        list.forEach((figure, i) => {
            if (!meshes[i]) {
                const mesh = new THREE.Mesh(geometryFor(figure.seed, figure.pose, figure.leg), materials);
                mesh.name = `watcher-${i}`;
                mesh.castShadow = true;
                mesh.receiveShadow = true;
                meshes[i] = mesh;
                group.add(mesh);
            }
            const mesh = meshes[i];
            mesh.geometry = geometryFor(figure.seed, figure.pose, figure.leg);
            mesh.position.set(figure.x, 0, figure.z);
            mesh.rotation.set(0, facingOf(figure.x, figure.z), 0);
            mesh.visible = true;
        });
        for (let i = list.length; i < meshes.length; i++) meshes[i].visible = false;
        standing = list.length;
    }
    let standing = 0;

    function setShine(level) {
        const k = Math.max(0, Math.min(1, level));
        eye.opacity = k;
        eye.visible = k > 0;
    }

    scene.add(group);
    return { group, place, setShine, materials, count: () => standing };
}
