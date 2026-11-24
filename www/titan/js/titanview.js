// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * titanview.js - a titan, drawn.
 *
 * UNTIL T5 A TITAN IS A STACK OF BOXES: one box a bone, on the real
 * skeleton, a block on each knee, a glowing seam at each of the four weak
 * points and a soft dark blot under each foot. The stone is T5, and it
 * hangs on these same groups.
 *
 * THE SKELETON IS rig.js's, NOT A COPY OF IT. One THREE group is made for
 * each entry of `BONES`, placed at that entry's own offset, and turned each
 * frame by the pose's own angles, in the order rig.js documents. So the
 * pure arithmetic the rules will use and the groups the visitor sees cannot
 * drift apart quietly, and tests/titan-drawn compares them on real three.
 *
 * THE SEAMS LOOK AFTER THEIR OWN FADING. They ignore scene fog and are
 * dimmed toward the fog's color by `seamVisibility`, a gentler curve that
 * reaches further, so for a stretch of the approach they are the only thing
 * to be seen (the "lights" stage, PRD 8.3). Their material carries
 * `userData.selfFog` for tests/titan-fog.
 */

import { BONES, SEAMS, boxOf, seamBoxOf, kneeBoxOf, framesOf, soleOf } from './rig.min.js';
import { seamVisibility } from './field.min.js';

/** A seam's color at a distance, as seen: the fog's color far off, its own
 *  up close. Plain [r, g, b] from two 0xrrggbb numbers. */
export function seamColorAt(distance, stages, seamColor, fogColor) {
    const k = seamVisibility(distance, stages);
    const out = [];
    for (const shift of [16, 8, 0]) {
        const far = ((fogColor >> shift) & 255) / 255;
        const near = ((seamColor >> shift) & 255) / 255;
        out.push(far + (near - far) * k);
    }
    return out;
}

/** How dark a foot's blot is, from the sole's height: full on the ground,
 *  gone by `fadeHeight`. */
export function blotOpacity(height, blot) {
    const k = 1 - Math.max(0, height) / blot.fadeHeight;
    return blot.opacity * Math.max(0, Math.min(1, k));
}

/**
 * Build a titan's view. Returns `{ group, bones, blots, seam, stone, apply,
 * rebuild, build }`. `apply(pose, place)` poses and places it, dims its
 * seams for its distance from the gun, and moves the blots under its feet.
 *
 * ONE VIEW SERVES EVERY KIND. Each box is the same unit cube, scaled to its
 * bone, so `rebuild(build)` turns a walker's view into an apex's by moving
 * and scaling what is already there. The page makes six views once, before
 * the first frame, and hands them out as titans are released: nothing is
 * built, and no shader is compiled, in the middle of a fight.
 */
export function createTitanView(build, config) {
    const look = config.titans.look;
    const group = new THREE.Group();

    const stone = new THREE.MeshLambertMaterial({ color: look.stone, flatShading: true });
    const seam = new THREE.MeshBasicMaterial({ color: look.seam, fog: false });
    seam.userData.selfFog = true;
    const cube = new THREE.BoxGeometry(1, 1, 1);

    /** A unit cube that `shape` (a size and a center) is laid onto later. */
    const boxed = (name, material, parent) => {
        const mesh = new THREE.Mesh(cube, material);
        mesh.name = name;
        parent.add(mesh);
        return mesh;
    };
    const lay = (mesh, shape) => {
        mesh.scale.set(shape.size[0], shape.size[1], shape.size[2]);
        mesh.position.set(shape.center[0], shape.center[1], shape.center[2]);
    };

    const bones = {};
    const boxes = {};
    for (const bone of BONES) {
        const pivot = new THREE.Group();
        pivot.name = bone.name;
        boxes[bone.name] = boxed(`${bone.name}-box`, stone, pivot);
        bones[bone.name] = pivot;
        if (bone.parent) bones[bone.parent].add(pivot);
    }
    // The root alone takes the heading, applied before its own lean.
    bones.pelvis.rotation.order = 'YXZ';
    group.add(bones.pelvis);

    // A block around each knee, on the shin so it turns with it. It is the
    // knee the rules score (zones.js reads the same `kneeBoxOf`).
    const knees = {};
    for (const which of ['L', 'R']) knees[which] = boxed(`knee${which}-box`, stone, bones[`shin${which}`]);

    const seams = SEAMS.map((entry) => ({ entry, mesh: boxed(`seam-${entry.zone}`, seam, bones[entry.bone]) }));

    // The blots lie on the plain and do not turn with the titan, so they are
    // the group's children and not the feet's.
    const blots = {};
    const disc = new THREE.CircleGeometry(1, 20);
    for (const which of ['L', 'R']) {
        const material = new THREE.MeshBasicMaterial({
            color: 0x000000, transparent: true, opacity: look.blot.opacity, depthWrite: false
        });
        const blot = new THREE.Mesh(disc, material);
        blot.rotation.x = -Math.PI / 2;
        blot.name = `blot-${which}`;
        blot.renderOrder = 1;
        group.add(blot);
        blots[which] = blot;
    }

    const view = { group, bones, blots, seam, stone, build: null };

    /** Make this the view of a kind: every box and pivot to its size and place. */
    function rebuild(next) {
        view.build = next;
        group.name = `titan-${next.kind}`;
        for (const bone of BONES) {
            const at = bone.at(next);
            bones[bone.name].position.set(at[0], at[1], at[2]);
            lay(boxes[bone.name], boxOf(next, bone));
        }
        for (const which of ['L', 'R']) lay(knees[which], kneeBoxOf(next));
        for (const { entry, mesh } of seams) lay(mesh, seamBoxOf(next, entry));
        const radius = (next.footFront + next.footBack) * look.blot.radius;
        for (const which of ['L', 'R']) blots[which].scale.set(radius, radius, 1);
    }

    function apply(pose, place) {
        const made = view.build;
        for (const bone of BONES) {
            const angles = pose[bone.name] || {};
            const pivot = bones[bone.name];
            if (!bone.parent) {
                pivot.position.set(place.x, place.y, place.z);
                pivot.rotation.set(angles.x || 0, place.heading || 0, angles.z || 0);
            } else {
                pivot.rotation.set(angles.x || 0, 0, angles.z || 0);
            }
        }
        const range = Math.hypot(place.x, place.z);
        const [r, g, b] = seamColorAt(range, config.stages, look.seam, config.fog.color);
        seam.color.setRGB(r, g, b, THREE.SRGBColorSpace);

        const frames = framesOf(made, pose, place);
        for (const which of ['L', 'R']) {
            const sole = soleOf(made, frames, which);
            const blot = blots[which];
            // Just clear of the ground. At this camera a third of a meter is
            // many meters of depth along the line of sight, so it cannot fight.
            blot.position.set(sole[0], 0.3, sole[2]);
            blot.material.opacity = blotOpacity(sole[1], look.blot);
        }
    }

    rebuild(build);
    view.apply = apply;
    view.rebuild = rebuild;
    return view;
}
