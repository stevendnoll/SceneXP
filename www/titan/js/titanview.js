// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * titanview.js - a titan, drawn.
 *
 * A TITAN IS LIVING STONE, IN HARD-EDGED SLABS. One block a bone, on the
 * real skeleton, a block on each knee, a glowing seam at each of the four
 * weak points and a soft dark blot under each foot. T5 rounded each block
 * into a rock, and Steve's look at it was that the titans had looked
 * better before, so the block is the bone's box again (config
 * `titans.look.rock`). It is still made by stone.js and laid onto its bone
 * the same way, so what the visitor sees is the box the rules score, and
 * every mesh keeps its name.
 *
 * DAMAGE SHOWS ON THE CREATURE. Plates of rock lie on its chest, its
 * thighs, its back, its shoulders and its brow, and break away as its
 * health falls past two thirds and one third. Its seams burn hotter the
 * more it is hurt. And when it has fallen it does not vanish: it crumbles,
 * a piece at a time, for as long as the rules let it lie.
 *
 * A ROCKET KNOCKS ITS ARMOR OFF (Steve's QA, 2026-11-27: a rocket "leaves
 * behind dark red squares/cubes - instead of just knocking away the
 * titan's armor"). The plate nearest the blast, if one is still on and
 * within `look.knock` of the titan's height of it, comes away as a plate
 * the health passes does, in pieces (`shed`), and stays off (`knock`).
 * (Until then a rocket left a WOUND: a slab of light 7 meters across laid
 * on the box it struck, half of it proud of the stone, cooling to a dark
 * red block that stayed. That was the squares.)
 *
 * THE APEX HAS A SILHOUETTE OF ITS OWN: a ridge down its back and a slab
 * on each shoulder. They are made for every view and shown only when the
 * view is an apex's.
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
import { rockUnit, pieceOn, plateStands, seamHeat, crumbleAt } from './stone.min.js';

// Every rock ever made, by its seed, so six views share sixteen rocks and
// nothing is built twice. Kept apart for each three.js in use.
const ROCKS = new Map();

/** The rock for a seed, as a geometry: its faces, and a shade on each. */
function rockGeometry(seed, rock) {
    const made = ROCKS.get(THREE.BufferGeometry) || new Map();
    ROCKS.set(THREE.BufferGeometry, made);
    if (made.has(seed)) return made.get(seed);
    const unit = rockUnit(seed, rock);
    const colors = new Float32Array(unit.shades.length * 3);
    for (let i = 0; i < unit.shades.length; i++) colors.fill(unit.shades[i], i * 3, i * 3 + 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(unit.positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    made.set(seed, geometry);
    return geometry;
}

/** A seam's color at a distance, as seen: the fog's color far off, its own
 *  up close, and its own at any distance when the fog is off (`fog`, the
 *  config's). Plain [r, g, b] from two 0xrrggbb numbers. */
export function seamColorAt(distance, stages, seamColor, fogColor, fog = null) {
    const k = seamVisibility(distance, stages, fog);
    const out = [];
    for (const shift of [16, 8, 0]) {
        const far = ((fogColor >> shift) & 255) / 255;
        const near = ((seamColor >> shift) & 255) / 255;
        out.push(far + (near - far) * k);
    }
    return out;
}

/**
 * Which of the plates still on a titan (their middles `points`, in the
 * world) a blast at `point` knocks off: the nearest, if it is within
 * `reach` meters, or null.
 */
export function nearestPlate(points, point, reach) {
    let best = null;
    let near = Infinity;
    points.forEach((p, i) => {
        const d = Math.hypot(p[0] - point[0], p[1] - point[1], p[2] - point[2]);
        if (d <= reach && d < near) {
            near = d;
            best = i;
        }
    });
    return best;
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

    // Each face of a rock is a shade of this color.
    const stone = new THREE.MeshLambertMaterial({ color: look.stone, flatShading: true, vertexColors: true });
    const seam = new THREE.MeshBasicMaterial({ color: look.seam, fog: false });
    seam.userData.selfFog = true;
    const cube = new THREE.BoxGeometry(1, 1, 1);

    // Everything of stone, in the order it crumbles, each with the size it
    // was last laid at.
    const pieces = [];
    let nextSeed = 101;

    /** A unit shape that `shape` (a size and a center) is laid onto later:
     *  a rock when it is stone, and a plain cube for a seam. */
    const boxed = (name, material, parent) => {
        const rock = material === stone;
        const mesh = new THREE.Mesh(rock ? rockGeometry(nextSeed, look.rock) : cube, material);
        if (rock) {
            nextSeed += 17;
            pieces.push({ mesh, size: [1, 1, 1] });
        }
        mesh.name = name;
        parent.add(mesh);
        return mesh;
    };
    const lay = (mesh, shape) => {
        mesh.scale.set(shape.size[0], shape.size[1], shape.size[2]);
        mesh.position.set(shape.center[0], shape.center[1], shape.center[2]);
        const piece = pieces.find((p) => p.mesh === mesh);
        if (piece) piece.size = shape.size;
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

    // The plates that break away, and the pieces only some kinds wear.
    const boneOf = (name) => BONES.find((bone) => bone.name === name);
    const plates = look.plates.map((plate) => ({ plate, mesh: boxed(`plate-${plate.name}`, stone, bones[plate.bone]) }));
    const most = Math.max(0, ...Object.values(look.crests).map((list) => list.length));
    const crests = Array.from({ length: most }, (_, i) => boxed(`crest-${i}`, stone, group));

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

    // The plates a rocket has knocked off (by name), which stay off until
    // the view is another titan's, and those knocked off since the last
    // `apply`, to be shed by it.
    const knocked = new Set();
    let knockedNow = [];

    // `shed` is the plates that broke away on the last `apply`: where each
    // was, how wide, and which way is out from the body, for whoever throws
    // its pieces into the air (motes.js plateOf).
    // `blasts` counts the rockets' blasts it has been told of (`knock`).
    const view = { group, bones, blots, seam, stone, plates, crests, pieces, build: null, lost: 0, shed: [], blasts: 0 };
    const where = new THREE.Vector3();
    // What the last frame did to it, so a frame that changes nothing writes
    // nothing.
    let shownShare = null;
    let crumbled = 0;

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
        // SHOWN AGAIN. A view is handed from a titan that crumbled (which
        // hid its seams) to the next one, and a new titan's crumble is the
        // same nothing the reset below writes, so nothing else would ever
        // show them: every titan drawn on a reused view was dark stone
        // with no seams at all (Steve's QA, 2026-11-25).
        for (const { entry, mesh } of seams) {
            lay(mesh, seamBoxOf(next, entry));
            mesh.visible = true;
        }
        for (const { plate, mesh } of plates) {
            lay(mesh, pieceOn(boxOf(next, boneOf(plate.bone)), plate));
            mesh.visible = true;
        }
        const worn = look.crests[next.kind] || [];
        crests.forEach((mesh, i) => {
            const crest = worn[i];
            mesh.visible = Boolean(crest);
            // One this kind does not wear is put back to a plain unit, so
            // nothing of the last titan's crumbling is left on it.
            if (!crest) {
                lay(mesh, { size: [1, 1, 1], center: [0, 0, 0] });
                return;
            }
            bones[crest.bone].add(mesh);
            lay(mesh, pieceOn(boxOf(next, boneOf(crest.bone)), crest));
            mesh.rotation.set(0, 0, crest.lean || 0);
        });
        shownShare = null;
        crumbled = 0;
        view.lost = 0;
        // No plate the last titan lost is missing from this one.
        knocked.clear();
        knockedNow = [];
        view.blasts = 0;
        const radius = (next.footFront + next.footBack) * look.blot.radius;
        for (const which of ['L', 'R']) blots[which].scale.set(radius, radius, 1);
    }

    /**
     * A rocket's blast at `point` (the world's, sim.js `hit`): the plate still
     * on it nearest the blast, if one is within `look.knock` of its height,
     * comes off, to be shed on the next `apply` and never put back for this
     * titan. Returns the plate's name, or null.
     */
    function knock(point) {
        if (!Array.isArray(point) || !view.build) return null;
        view.blasts += 1;
        if (typeof group.updateMatrixWorld === 'function') group.updateMatrixWorld(true);
        const on = plates.filter(({ mesh }) => mesh.visible);
        if (!on.length || typeof on[0].mesh.getWorldPosition !== 'function') return null;
        const at = on.map(({ mesh }) => {
            mesh.getWorldPosition(where);
            return [where.x, where.y, where.z];
        });
        const index = nearestPlate(at, point, look.knock * view.build.height);
        if (index === null) return null;
        const { plate, mesh } = on[index];
        knocked.add(plate.name);
        mesh.visible = false;
        knockedNow.push(mesh);
        view.lost = plates.filter((one) => !one.mesh.visible).length;
        return plate.name;
    }

    /**
     * Pose and place it. `state` is what else the rules say of it: `share`,
     * how much of its health is left (1 if not said), `crumble`, how far a
     * fallen one is through falling apart, 0 to 1. (`time` is no longer
     * read: it was the clock a rocket's wound cooled by.)
     */
    function apply(pose, place, state = {}) {
        const made = view.build;
        const share = state.share === undefined ? 1 : state.share;
        const crumble = state.crumble || 0;
        // A plate goes when the health passes it, or a rocket knocks it off,
        // and does not come back until the view is another titan's.
        const gone = knockedNow;
        knockedNow = [];
        view.shed = [];
        if (share !== shownShare) {
            // Only a plate lost to damage is shed: not one that was never
            // on this titan as the view first shows it.
            const hurt = shownShare !== null && share < shownShare;
            shownShare = share;
            view.lost = 0;
            for (const { plate, mesh } of plates) {
                const stood = mesh.visible;
                mesh.visible = !knocked.has(plate.name) && plateStands(plate, share);
                if (!mesh.visible) view.lost += 1;
                if (hurt && stood && !mesh.visible) gone.push(mesh);
            }
        }
        // A fallen titan crumbles: each piece shrinks away in its turn.
        if (crumble !== crumbled) {
            crumbled = crumble;
            pieces.forEach((piece, i) => {
                const left = crumbleAt(i, pieces.length, crumble);
                piece.mesh.scale.set(piece.size[0] * left, piece.size[1] * left, piece.size[2] * left);
            });
            for (const { mesh } of seams) mesh.visible = crumble < 0.35;
        }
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
        // Where each plate that has just gone was, now that the bones are
        // where this frame has them.
        if (gone.length && typeof group.updateMatrixWorld === 'function' && typeof gone[0].getWorldPosition === 'function') {
            group.updateMatrixWorld(true);
            for (const mesh of gone) {
                mesh.getWorldPosition(where);
                const dx = where.x - place.x;
                const dz = where.z - place.z;
                const far = Math.hypot(dx, dz) || 1;
                view.shed.push({ point: [where.x, where.y, where.z], out: [dx / far, 0, dz / far], size: Math.max(mesh.scale.x, mesh.scale.y) });
            }
        }
        const range = Math.hypot(place.x, place.z);
        // Hotter as it is hurt, and then dimmed for its distance as before.
        const hot = seamHeat(share, look.seam, look.seamHot);
        const heated = (Math.round(hot[0] * 255) << 16) | (Math.round(hot[1] * 255) << 8) | Math.round(hot[2] * 255);
        const [r, g, b] = seamColorAt(range, config.stages, heated, config.fog.color, config.fog);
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
    view.knock = knock;
    /** The plates rockets have knocked off it, for the suite and the QA hook. */
    view.knocked = () => [...knocked];
    return view;
}
