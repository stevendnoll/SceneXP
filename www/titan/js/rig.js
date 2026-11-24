// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * rig.js - the titan's skeleton, and where each bone is.
 *
 * ENTIRELY PURE. No THREE. This is the one description of the skeleton, and
 * two things read it: the rules, which need to know where a knee is without
 * a renderer, and the view (titanview.js), which builds one THREE group a
 * bone from the same list and turns each by the same angles. Because both
 * read `BONES`, a bone moved here moves in both, and tests/titan-drawn
 * builds the real groups and checks the two agree to a fraction of a
 * millimeter.
 *
 * THE FRAME. A titan faces +Z in its own frame, +Y is up, and +X is ITS LEFT
 * (right-handed, so left it is). The root is the pelvis, at the height of
 * the hips. A pose is a plain object of angles keyed by bone name, in
 * radians, each relative to its parent:
 *
 *     { thighL: { x: -0.3 }, shinL: { x: 0.5 }, chest: { x: 0.07, z: 0 } }
 *
 * A missing bone, or a missing axis, is zero. `x` pitches and `z` rolls, and
 * the two compose as Rx then Rz, which is three's default Euler order with
 * no yaw. The root alone also takes the heading, about +Y, applied first
 * (three's 'YXZ').
 *
 * WHICH WAY IS FORWARD. A positive pitch turns +Y toward +Z. So a torso,
 * which points up, leans FORWARD with a positive `x`, and a leg or an arm,
 * which hangs down, swings BACKWARD with one. gait.js speaks in "forward"
 * angles and does the one sign flip itself.
 */

// ---- A little 3x3 arithmetic, row-major -------------------------------------

function rotX(t) {
    const c = Math.cos(t);
    const s = Math.sin(t);
    return [1, 0, 0, 0, c, -s, 0, s, c];
}

function rotY(t) {
    const c = Math.cos(t);
    const s = Math.sin(t);
    return [c, 0, s, 0, 1, 0, -s, 0, c];
}

function rotZ(t) {
    const c = Math.cos(t);
    const s = Math.sin(t);
    return [c, -s, 0, s, c, 0, 0, 0, 1];
}

function mul(a, b) {
    const out = new Array(9);
    for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
            out[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c];
        }
    }
    return out;
}

function turn(m, v) {
    return [
        m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
        m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
        m[6] * v[0] + m[7] * v[1] + m[8] * v[2]
    ];
}

// ---- The skeleton -----------------------------------------------------------

const side = (name, sign) => [
    { name: `upperArm${name}`, part: 'upperArm', parent: 'chest', at: (b) => [sign * b.shoulderHalf, b.chest - b.shoulderDrop, 0] },
    { name: `forearm${name}`, part: 'forearm', parent: `upperArm${name}`, at: (b) => [0, -b.upperArm, 0] },
    { name: `thigh${name}`, part: 'thigh', parent: 'pelvis', at: (b) => [sign * b.hipHalf, 0, 0] },
    { name: `shin${name}`, part: 'shin', parent: `thigh${name}`, at: (b) => [0, -b.thigh, 0] },
    { name: `foot${name}`, part: 'foot', parent: `shin${name}`, at: (b) => [0, -b.shin, 0] }
];

/**
 * The fourteen bones, parents before children. `at` is where a bone's pivot
 * sits in its parent's frame, for a given build. `part` names its entry in
 * the build's `thick` table, which the two sides share.
 */
export const BONES = Object.freeze([
    { name: 'pelvis', part: 'pelvis', parent: null, at: () => [0, 0, 0] },
    { name: 'chest', part: 'chest', parent: 'pelvis', at: (b) => [0, b.pelvis, 0] },
    { name: 'neck', part: 'neck', parent: 'chest', at: (b) => [0, b.chest, 0] },
    { name: 'head', part: 'head', parent: 'neck', at: (b) => [0, b.neck, 0] },
    ...side('L', 1),
    ...side('R', -1)
]);

/** The four places a titan is weak (PRD 8.5), each a glowing seam on a bone. */
export const SEAMS = Object.freeze([
    { zone: 'head', bone: 'head' },
    { zone: 'neck', bone: 'neck' },
    { zone: 'chest', bone: 'chest' },
    { zone: 'knee', bone: 'shinL' },
    { zone: 'knee', bone: 'shinR' }
]);

const LENGTHS = ['ankle', 'shin', 'thigh', 'pelvis', 'chest', 'neck', 'head', 'shoulderDrop', 'upperArm', 'forearm'];
const SPANS = ['hipHalf', 'shoulderHalf', 'footFront', 'footBack'];

/**
 * A kind of titan as real lengths: the standard frame scaled to the kind's
 * height, with every width and depth scaled again by its `broad`. The hips
 * and shoulders spread with the widths, so a broad titan is not a wide box
 * on narrow legs.
 */
export function buildOf(kind, titans) {
    const spec = titans.kinds[kind] || titans.kinds.walker;
    const f = titans.frame;
    const k = spec.height / 100;
    const wide = k * spec.broad;
    const build = { kind: titans.kinds[kind] ? kind : 'walker', step: spec.step, stepSeconds: spec.stepSeconds, thick: {} };
    for (const key of LENGTHS) build[key] = f[key] * k;
    for (const key of SPANS) build[key] = f[key] * (key.startsWith('foot') ? k : wide);
    for (const [part, [w, d]] of Object.entries(f.thick)) {
        build.thick[part] = part === 'foot' ? [w * wide, d * k] : [w * wide, d * wide];
    }
    // Hip to ankle, with the knee straight, and how far up the hips are when
    // the titan stands.
    build.leg = build.thigh + build.shin;
    // The knee's block: [width, height, depth].
    build.knee = [
        build.thick.thigh[0] * f.knee.wide,
        (build.thigh + build.shin) * f.knee.tall,
        build.thick.thigh[1] * f.knee.wide
    ];
    build.hipHeight = build.leg + build.ankle;
    build.height = build.hipHeight + build.pelvis + build.chest + build.neck + build.head;
    return build;
}

// ---- Where the bones are ----------------------------------------------------

/**
 * Every bone's frame for a pose and a place: `{ o, m }`, the pivot's world
 * position and the bone's orientation. `place` is `{ x, y, z, heading }`,
 * where the pelvis is and which way the titan faces.
 */
export function framesOf(build, pose = {}, place = {}) {
    const frames = {};
    for (const bone of BONES) {
        const angles = pose[bone.name] || {};
        let local = mul(rotX(angles.x || 0), rotZ(angles.z || 0));
        if (!bone.parent) {
            frames[bone.name] = {
                o: [place.x || 0, place.y || 0, place.z || 0],
                m: mul(rotY(place.heading || 0), local)
            };
            continue;
        }
        const parent = frames[bone.parent];
        const at = turn(parent.m, bone.at(build));
        local = mul(parent.m, local);
        frames[bone.name] = { o: [parent.o[0] + at[0], parent.o[1] + at[1], parent.o[2] + at[2]], m: local };
    }
    return frames;
}

/** A point given in a bone's own frame, in the world. */
export function pointIn(frame, local) {
    const v = turn(frame.m, local);
    return [frame.o[0] + v[0], frame.o[1] + v[1], frame.o[2] + v[2]];
}

/** The middle of a foot's sole, in the world. `which` is 'L' or 'R'. */
export function soleOf(build, frames, which) {
    return pointIn(frames[`foot${which}`], [0, -build.ankle, 0]);
}

/**
 * The named points the rules and the tests ask for, in the world: the top
 * of the head, the joints, and both soles.
 */
export function jointsOf(build, pose = {}, place = {}) {
    const f = framesOf(build, pose, place);
    const out = {
        pelvis: f.pelvis.o,
        waist: f.chest.o,
        neckBase: f.neck.o,
        headBase: f.head.o,
        headCenter: pointIn(f.head, [0, build.head / 2, 0]),
        headTop: pointIn(f.head, [0, build.head, 0])
    };
    for (const s of ['L', 'R']) {
        out[`shoulder${s}`] = f[`upperArm${s}`].o;
        out[`elbow${s}`] = f[`forearm${s}`].o;
        out[`hand${s}`] = pointIn(f[`forearm${s}`], [0, -build.forearm, 0]);
        out[`hip${s}`] = f[`thigh${s}`].o;
        out[`knee${s}`] = f[`shin${s}`].o;
        out[`ankle${s}`] = f[`foot${s}`].o;
        out[`sole${s}`] = soleOf(build, f, s);
    }
    return out;
}

// ---- The shapes hung on the bones --------------------------------------------

/**
 * The box a bone is drawn as in the gray-box, in the bone's own frame:
 * `{ size: [w, h, d], center: [x, y, z] }`. A torso bone's box rises from its
 * pivot and a limb's hangs from it.
 */
export function boxOf(build, bone) {
    const [w, d] = build.thick[bone.part];
    switch (bone.part) {
        case 'pelvis':
            // A little below the hips as well as above, so the legs meet a body.
            return { size: [w, build.pelvis * 1.5, d], center: [0, build.pelvis * 0.25, 0] };
        case 'chest':
        case 'neck':
        case 'head':
            return { size: [w, build[bone.part], d], center: [0, build[bone.part] / 2, 0] };
        case 'foot': {
            const length = build.footFront + build.footBack;
            return { size: [w, build.ankle, length], center: [0, -build.ankle / 2, (build.footFront - build.footBack) / 2] };
        }
        default:
            return { size: [w, build[bone.part], d], center: [0, -build[bone.part] / 2, 0] };
    }
}

/**
 * A seam's glowing box, in its bone's own frame. Each sits just proud of the
 * bone's front face (the neck's is a collar all the way round), so nothing
 * of the bone is in front of it from where the visitor sits.
 */
export function seamBoxOf(build, seam) {
    const proud = 0.004 * build.height;
    const thin = 0.006 * build.height;
    switch (seam.zone) {
        case 'head': {
            const [w, d] = build.thick.head;
            return { size: [w * 0.72, build.head * 0.2, thin], center: [0, build.head * 0.58, d / 2 + proud] };
        }
        case 'neck': {
            const [w, d] = build.thick.neck;
            return { size: [w + 4 * proud, build.neck * 0.34, d + 4 * proud], center: [0, build.neck * 0.5, 0] };
        }
        case 'chest': {
            const [w, d] = build.thick.chest;
            return { size: [w * 0.3, build.chest * 0.3, thin], center: [0, build.chest * 0.6, d / 2 + proud] };
        }
        default: {
            // A kneecap, on the shin at the knee's own pivot, just proud of
            // the front face of the knee's block.
            const [w] = build.thick.shin;
            return { size: [w * 0.8, w * 0.8, thin], center: [0, 0, build.knee[2] / 2 + proud] };
        }
    }
}

/**
 * A knee's block, in its SHIN's own frame: centered on the joint, so it
 * turns with the shin when the knee bends. It is drawn (titanview.js) and it
 * is scored (zones.js), from this one description.
 */
export function kneeBoxOf(build) {
    return { size: [build.knee[0], build.knee[1], build.knee[2]], center: [0, 0, 0] };
}

export const __test__ = { rotX, rotY, rotZ, mul, turn };
