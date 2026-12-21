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
 * THREE TONES, ONE DRAW. The wood of the body, the dark of the hollows
 * under the brow and the paler wood of the mask are colors in the corners
 * of one mesh. They were three materials until TASKS N8, which made each
 * figure three draws and three more into the beam's shadows: with twelve
 * out there they were most of what a frame cost. The colors are the same
 * numbers through the same arithmetic, so nothing is seen to have changed.
 *
 * THEIR EYES ARE DRAWN APART, all of them in one draw: two soft round dots
 * a figure, unlit, facing the seat, where the carving has its eyes
 * (carving.js, the `eye` blocks) and a hair in front of the face. None is
 * drawn until `glint` or `setShine` shows it. AN EYE IS NEVER SMALLER ON
 * THE SCREEN THAN A DOT CAN BE SEEN (config `figure.shine.least`): at its
 * true size it is under a pixel from fifteen meters off, which is where
 * most of them are, and never so big that a pair runs into one.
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
 *   so they dim as it weakens and go out as it gives up. And in light too
 *   weak to hold one they shine, which is how one is found in the dark that
 *   can still step (PRD 6.2, light.js shineOf).
 */

import { piecesOf, poseOf, trianglesOf } from './carving.min.js';
import { rgbOf } from './camp.min.js';
import { discPixels, DISC_SIDE } from './airview.min.js';

/** The tones a figure is cut in. (Its eyes are drawn apart.) */
export const TONES = Object.freeze(['wood', 'dark', 'mask']);

/**
 * A posed figure's triangles as plain arrays:
 * `{ position, normal, color, triangles }`, with no index, every triangle
 * flat and in its own block's tone. `pieces` is carving.js `piecesOf`'s,
 * and `F` the config's `figure`, which has the tones. The eyes are left
 * out: `eyesOf` says where they are.
 */
export function figureArrays(pieces, F) {
    const tones = Object.fromEntries(TONES.map((name) => [name, rgbOf(F[name])]));
    const triangles = [];
    pieces.forEach((piece, p) => {
        if (piece.tone === 'eye') return;
        const tone = tones[piece.tone] || tones.wood;
        // Which way each face's crease runs is the block's own, so it is
        // the same in every pose.
        for (const corners of trianglesOf(piece.corners, (p * 37 + 11) & 63)) triangles.push({ corners, tone });
    });
    const count = triangles.length;
    const position = new Float32Array(count * 9);
    const normal = new Float32Array(count * 9);
    const color = new Float32Array(count * 9);
    triangles.forEach(({ corners: [a, b, c], tone }, t) => {
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const length = Math.hypot(n[0], n[1], n[2]) || 1;
        [a, b, c].forEach((corner, k) => {
            position.set(corner, t * 9 + k * 3);
            normal.set([n[0] / length, n[1] / length, n[2] / length], t * 9 + k * 3);
            color.set(tone, t * 9 + k * 3);
        });
    });
    return { position, normal, color, triangles: count };
}

/** Where a posed figure's two eyes are, each `[x, y, z]` in its own frame,
 *  from the pieces it is cut in. */
export function eyesOf(pieces) {
    return pieces.filter((piece) => piece.tone === 'eye').map((piece) => [0, 1, 2]
        .map((k) => piece.corners.reduce((sum, corner) => sum + corner[k], 0) / piece.corners.length));
}

/** A three.js geometry for a figure in a pose, at `size` of its height. Its
 *  eyes' places are on it, as `userData.eyes`. */
export function figureGeometry(seed, pose, F, size = 1) {
    const pieces = piecesOf(seed, pose, { height: F.height * size, cut: F.cut });
    const arrays = figureArrays(pieces, F);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(arrays.position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(arrays.normal, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(arrays.color, 3));
    geometry.userData.eyes = eyesOf(pieces);
    return geometry;
}

/** A figure's one material: white, under the colors in its corners. */
export function figureMaterial() {
    return new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, dithering: true });
}

/**
 * How wide an eye is drawn, in meters, `distance` from the seat: its own
 * size, or the least that can be seen from there, and never so wide that
 * two of them `apart` meters from each other touch. `S` is the config's
 * `figure.shine`.
 */
export function eyeWidth(distance, apart, S) {
    return Math.min(apart * 0.95, Math.max(S.size, distance * S.least));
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
 * and whether it has turned its back. One may also say how far under the
 * ground it stands (`y`, never above it: finale.js `faceFrame`). Figures beyond the list's length are
 * put away. `glint(levels)` sets how brightly each one's eyes catch the
 * light, 0 to 1, in the list's order, and `setShine(level)` sets them all.
 * `shining()` is those levels as they are drawn.
 */
export function createWatcherView(scene, config) {
    const F = config.figure;
    const group = new THREE.Group();
    group.name = 'watchers';
    const material = figureMaterial();
    const meshes = [];

    // Every eye there is, in one draw: a pair for each figure in its turn,
    // so the `i`th figure's are 2i and 2i + 1.
    const room = 2 * Math.max(F.shine.figures, ...Object.values(config.levels).map((level) => level.arrivals.length));
    const disc = new THREE.DataTexture(discPixels(), DISC_SIDE, DISC_SIDE);
    disc.magFilter = THREE.LinearFilter;
    disc.minFilter = THREE.LinearFilter;
    disc.needsUpdate = true;
    const eyes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
        color: F.eye, map: disc, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    }), room);
    eyes.name = 'eyes';
    eyes.frustumCulled = false;
    eyes.visible = false;
    const black = new THREE.Color(0, 0, 0);
    for (let i = 0; i < room; i++) eyes.setColorAt(i, black);
    scene.add(eyes);
    const seat = new THREE.Vector3(0, config.seat.eyeHeight, 0);
    const spot = new THREE.Object3D();
    const other = new THREE.Vector3();
    const glow = new THREE.Color();
    // How bright each figure's are, as they were last drawn, how many
    // figures are standing, and which of them have turned their backs.
    let levels = [];
    let standing = 0;
    let turned = [];
    // One geometry for each figure in each pose it has stood in.
    const cut = new Map();

    function geometryFor(seed, pose, leg, size = 1) {
        const key = `${seed}|${pose}|${leg || ''}|${size}`;
        if (!cut.has(key)) cut.set(key, figureGeometry(seed, poseOf(pose, leg), F, size));
        return cut.get(key);
    }

    /** Put the `i`th figure's eyes where its carving has them, each turned
     *  to the seat and a little in front of the face. */
    function setEyes(i) {
        const mesh = meshes[i];
        const pair = mesh.geometry.userData.eyes;
        if (!pair || pair.length !== 2 || i * 2 + 1 >= room) return;
        mesh.updateMatrix();
        const [left, right] = pair.map((eye) => new THREE.Vector3(eye[0], eye[1], eye[2]).applyMatrix4(mesh.matrix));
        const apart = left.distanceTo(right);
        [left, right].forEach((at, side) => {
            const distance = at.distanceTo(seat);
            const wide = eyeWidth(distance, apart, F.shine);
            other.copy(seat).sub(at).normalize();
            spot.position.copy(at).addScaledVector(other, F.shine.ahead);
            spot.lookAt(seat);
            spot.scale.set(wide, wide, wide);
            spot.updateMatrix();
            eyes.setMatrixAt(i * 2 + side, spot.matrix);
        });
        eyes.instanceMatrix.needsUpdate = true;
    }

    /** Show each figure's eyes at its level, 0 to 1. A figure with its back
     *  turned has none to see. Written only when something has changed. */
    function shine(wanted) {
        const next = meshes.map((mesh, i) => (i < standing && !turned[i]
            ? Math.max(0, Math.min(1, (wanted && wanted[i]) || 0)) : 0));
        if (next.length === levels.length && next.every((level, i) => level === levels[i])) return;
        levels = next;
        levels.forEach((level, i) => {
            if (i * 2 + 1 >= room) return;
            glow.setScalar(level);
            eyes.setColorAt(i * 2, glow);
            eyes.setColorAt(i * 2 + 1, glow);
        });
        eyes.instanceColor.needsUpdate = true;
        eyes.visible = levels.some((level) => level > 0);
    }

    // One that is burning is drawn in a material of its own (pyre.js).
    const burnt = [];
    const ember = new THREE.Color(config.ending.won.burn.ember);
    const ash = new THREE.Color(config.ending.won.burn.ash);

    /**
     * THE SUN ON THEM (pyre.js `burnAt`): `list` is one `{ char, left }`
     * for each figure, in `place`'s order, or null for none of it. One
     * that is burning goes from its own colors to black (`char`), glows
     * like an ember on the way, and then thins to nothing (`left`).
     * NOTHING OF IT MOVES. It casts no shadow once it is going.
     */
    function burn(list) {
        meshes.forEach((mesh, i) => {
            const one = list && i < standing ? list[i] : null;
            if (!one || !(one.char > 0 || one.left < 1)) {
                if (mesh.material !== material) {
                    mesh.material = material;
                    mesh.castShadow = true;
                }
                return;
            }
            if (!burnt[i]) {
                burnt[i] = material.clone();
                burnt[i].transparent = true;
            }
            const own = burnt[i];
            const char = Math.max(0, Math.min(1, one.char));
            const left = Math.max(0, Math.min(1, one.left));
            own.color.setRGB(1, 1, 1).lerp(ash, char);
            // Hottest half way to black.
            own.emissive.copy(ember).multiplyScalar(Math.sin(char * Math.PI) * 0.55 * left);
            own.opacity = left;
            mesh.material = own;
            mesh.castShadow = false;
            mesh.visible = i < standing && left > 0.01;
        });
    }

    function place(list) {
        // Whoever is placed is whole again.
        burn(null);
        list.forEach((figure, i) => {
            const size = figure.size > 0 ? figure.size : 1;
            if (!meshes[i]) {
                const mesh = new THREE.Mesh(geometryFor(figure.seed, figure.pose, figure.leg, size), material);
                mesh.name = `watcher-${i}`;
                mesh.castShadow = true;
                mesh.receiveShadow = true;
                meshes[i] = mesh;
                group.add(mesh);
            }
            const mesh = meshes[i];
            mesh.geometry = geometryFor(figure.seed, figure.pose, figure.leg, size);
            // On the ground, unless it says how far under it (the face).
            mesh.position.set(figure.x, figure.y || 0, figure.z);
            // Facing the seat, or with its back to it.
            mesh.rotation.set(0, facingOf(figure.x, figure.z) + (figure.away ? Math.PI : 0), 0);
            mesh.visible = true;
            setEyes(i);
        });
        for (let i = list.length; i < meshes.length; i++) meshes[i].visible = false;
        standing = list.length;
        turned = list.map((figure) => Boolean(figure.away));
        // Whoever has gone has taken their eyes with them.
        shine(levels.slice());
    }

    /** How brightly each figure's eyes catch the light, in `place`'s order. */
    function glint(wanted) {
        shine(wanted);
    }

    /** The same glint in every eye (a still's). */
    function setShine(level) {
        shine(meshes.map(() => level));
    }

    scene.add(group);
    return { group, place, glint, setShine, burn, material, eyes, shining: () => levels.slice(0, standing), count: () => standing };
}
