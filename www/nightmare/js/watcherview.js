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
 * A figure faces the seat, and casts into the beam's shadow map, so each
 * throws a long shadow away behind it.
 *
 * THREE THINGS A FIGURE CAN NOW SAY WITHOUT MOVING (2026-12-13):
 *
 *   ITS SIZE. A small one is the same carving cut at a little over half
 *   the height (`size`), from the same seed, so it is plainly one of them.
 *
 *   ITS BACK. One that has given up turns to go (`away`), in the dark, and
 *   is seen from behind from then on: the only figure in these woods that
 *   does not face the seat.
 *
 *   ITS EYES (`glint`). While the flashlight is wearing one down the
 *   hollows under its brow catch the light, as bright as it has will left,
 *   so they dim as it weakens and go out as it gives up. Each figure has
 *   its own glint for that, where there used to be one for all of them.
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

/** A three.js geometry for a figure in a pose, at `size` of its height. */
export function figureGeometry(seed, pose, F, size = 1) {
    const arrays = figureArrays(piecesOf(seed, pose, { height: F.height * size, cut: F.cut }));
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
 * `{ x, z, pose, leg, seed, size, away }`, a ground spot, a pose by name, a
 * leg forward or none, the seed it is cut by, its size (1 unless it says)
 * and whether it has turned its back. Figures beyond the list's length are
 * put away. `glint(levels)` sets how brightly each one's eyes catch the
 * light, 0 to 1, in the list's order, and `setShine(level)` sets them all.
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
    // Each figure's own glint, in the order of the meshes.
    const eyes = [];
    // One geometry for each figure in each pose it has stood in.
    const cut = new Map();

    function geometryFor(seed, pose, leg, size = 1) {
        const key = `${seed}|${pose}|${leg || ''}|${size}`;
        if (!cut.has(key)) cut.set(key, figureGeometry(seed, poseOf(pose, leg), F, size));
        return cut.get(key);
    }

    function shine(material, level) {
        const k = Math.max(0, Math.min(1, level || 0));
        material.opacity = k;
        material.visible = k > 0;
    }

    function place(list) {
        list.forEach((figure, i) => {
            const size = figure.size > 0 ? figure.size : 1;
            if (!meshes[i]) {
                eyes[i] = eye.clone();
                eyes[i].visible = false;
                const mesh = new THREE.Mesh(geometryFor(figure.seed, figure.pose, figure.leg, size), [wood, dark, eyes[i], mask]);
                mesh.name = `watcher-${i}`;
                mesh.castShadow = true;
                mesh.receiveShadow = true;
                meshes[i] = mesh;
                group.add(mesh);
            }
            const mesh = meshes[i];
            mesh.geometry = geometryFor(figure.seed, figure.pose, figure.leg, size);
            mesh.position.set(figure.x, 0, figure.z);
            // Facing the seat, or with its back to it.
            mesh.rotation.set(0, facingOf(figure.x, figure.z) + (figure.away ? Math.PI : 0), 0);
            mesh.visible = true;
        });
        for (let i = list.length; i < meshes.length; i++) meshes[i].visible = false;
        standing = list.length;
    }
    let standing = 0;

    /** How brightly each figure's eyes catch the light, in `place`'s order. */
    function glint(levels) {
        for (let i = 0; i < eyes.length; i++) shine(eyes[i], levels && levels[i]);
    }

    /** The same glint in every eye (the look proof's). */
    function setShine(level) {
        shine(eye, level);
        for (const own of eyes) shine(own, level);
    }

    scene.add(group);
    return { group, place, glint, setShine, materials, eyes, count: () => standing };
}
