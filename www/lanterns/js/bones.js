// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * bones.js - WHAT IS INSIDE OF THEM (2026-12-26). PURE: no three.js and no DOM.
 *
 * Steve: "the figures' movements still don't look right." They had two legs
 * like the hands of a clock, and nothing else in them that moved: no knee, no
 * elbow, and shoulders that never turned. Measured over ten walks, she took
 * eleven steps a second on them. So each has a skeleton now: a hip, a waist, a
 * chest and a head, and shoulders, elbows, hips, knees and ankles.
 *
 *   skeletonOf(kind)   where its joints are, as it was sculpted (stranger.js)
 *   carriedBy(...)     which bones carry a corner of it, and by how much
 *   weightsOf(part)    all of a part's, as the graphics card has them
 *   poseOf(J, P)       where every bone is, for a pose (stride.js has those)
 *   carried(...)       where that puts one corner: the same sum the card does
 *
 * THE FEET ARE PUT WHERE THEY ARE TO BE AND THE KNEES ARE WORKED OUT, and not
 * the other way about: it is the only way that a foot on the ground stays
 * there. The arms and the head are told which way they hang in the world, for
 * an arm hangs straight down from somebody bent over, and a head looks where it
 * likes.
 */

const { sin, cos, sqrt, max, min, abs, PI } = Math;
export const DEG = PI / 180;
export const smooth = (low, high, v) => {
    const t = max(0, min(1, (v - low) / (high - low)));
    return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

/** Every bone, in the order the graphics card has them. (`L` is its own left,
 *  which is +x. `fringe` is the hair in front of its face, which hangs.) */
export const BONES = Object.freeze([
    'hips', 'waist', 'chest', 'head', 'fringe', 'armL', 'foreL', 'armR', 'foreR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'
]);
const B = Object.freeze(Object.fromEntries(BONES.map((name, i) => [name, i])));

/** Her joints. (Her gown is all there is of her above the knee.) */
const HERS = Object.freeze({
    neck: [0, 1.455, -0.022], shoulder: [0.158, 1.385, -0.012], elbow: [0.205, 1.115, -0.026], wrist: [0.212, 0.872, 0.012],
    hip: [0.08, 0.87, 0], knee: [0.079, 0.45, 0.012], ankle: [0.082, 0.075, -0.018], hips: 0.9, foot: 1, head: 1
});

/** The joints of one of KINDS, in meters, as it was sculpted. */
export function skeletonOf({ build = null } = {}) {
    const from = build ? {
        neck: build.neck, ...build.arm, ...build.leg, hips: build.hips[1], foot: build.foot, head: build.head
    } : HERS;
    const { neck, shoulder, hips } = from;
    const waist = hips + 0.05;
    return Object.freeze({
        ...from, gown: !build, hips: [0, hips, 0], waist: [0, waist, -0.004], chest: [0, mix(waist, shoulder[1], 0.45), -0.01],
        // Where the hair in front of its face leaves its head.
        fringe: [0, neck[1] + 0.085 * from.head, 0.05]
    });
}

// ---- What carries what ----------------------------------------------------------------

/** Up its back: `[bone, share]` for as high as `y`. */
function byBack(J, y) {
    const waist = smooth(J.hips[1] - 0.05, J.waist[1] + 0.09, y);
    const chest = smooth(J.chest[1] - 0.1, J.chest[1] + 0.1, y);
    return [[B.hips, 1 - waist], [B.waist, waist * (1 - chest)], [B.chest, waist * chest]];
}
const shared = (list, k) => list.map(([bone, share]) => [bone, share * k]);

/** The bones that carry a corner of `part` (`name`, with `arm` 1 or -1 for one
 *  of an arm, `legs` of a leg, `head` of a head), as `[bone, share]`. */
export function carriedBy(J, part, x, y, z) {
    if (part.arm) {
        const fore = smooth(J.elbow[1] + 0.05, J.elbow[1] - 0.05, y);
        const [arm, low] = part.arm > 0 ? [B.armL, B.foreL] : [B.armR, B.foreR];
        // (The top of its shoulder is its chest's, or the end of the arm would
        // come up out of it like a ball.)
        const free = smooth(J.shoulder[1] + 0.03, J.shoulder[1] - 0.09, y);
        return [[B.chest, 1 - free], [arm, free * (1 - fore)], [low, free * fore]];
    }
    const left = (wide) => smooth(-wide, wide, x);
    const leg = (thigh, shin, foot, k, side) => [
        [B.thighL, thigh * k * side], [B.shinL, shin * k * side], [B.footL, foot * k * side],
        [B.thighR, thigh * k * (1 - side)], [B.shinR, shin * k * (1 - side)], [B.footR, foot * k * (1 - side)]
    ];
    if (part.legs) {
        const up = smooth(J.hip[1] - 0.1, J.hip[1] + 0.05, y);
        const low = smooth(J.knee[1] + 0.06, J.knee[1] - 0.06, y);
        const foot = smooth(J.ankle[1] + 0.055, J.ankle[1] - 0.005, y);
        // (Between its legs there is a seam, and below that they are two.)
        return [[B.hips, up], ...leg(1 - low, low * (1 - foot), low * foot, 1 - up, left(mix(0.006, 0.075, smooth(J.hip[1] - 0.56, J.hip[1] - 0.16, y))))];
    }
    if (part.name === 'cloth' || (part.name === 'skin' && !part.head)) {
        // A GOWN GOES WITH THE LEGS THAT ARE IN IT, more so the lower down.
        // (And a shirt that is long enough to be over them does, a little.)
        const skirt = J.gown ? smooth(J.hips[1] - 0.02, J.knee[1] + 0.02, y) * 0.86 : smooth(J.hips[1] - 0.06, J.hips[1] - 0.26, y) * 0.8;
        const low = smooth(J.knee[1] + 0.12, J.knee[1] - 0.14, y) * 0.5;
        const neck = part.name === 'skin' ? smooth(J.neck[1] - 0.03, J.neck[1] + 0.06, y) * 0.6 : 0;
        return [...shared(byBack(J, y), (1 - skirt) * (1 - neck)), [B.head, neck], ...(skirt ? leg(1 - low, low, 0, skirt, left(J.gown ? 0.17 : 0.13)) : [])];
    }
    if (part.name !== 'hair' && part.name !== 'skin') return [[B.head, 1]];
    // (The chin is lower than the top of its neck, and goes with the head.)
    const head = smooth(J.neck[1] - 0.03, J.neck[1] + 0.05, y + 0.8 * max(0, z));
    // HAIR IN FRONT HANGS from where it leaves the head, and what is down its
    // back lies there.
    const loose = part.name === 'hair' ? smooth(-0.05, 0.02, z) * smooth(J.fringe[1], J.fringe[1] - 0.07, y) : 0;
    return [[B.fringe, loose], [B.head, head * (1 - loose)], ...shared(byBack(J, y), (1 - head) * (1 - loose))];
}

/** All of a part's: four bones to a corner, and the share of each. */
export function weightsOf(J, part) {
    const count = part.position.length / 3;
    const bone = new Uint8Array(count * 4);
    const share = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
        const most = carriedBy(J, part, part.position[i * 3], part.position[i * 3 + 1], part.position[i * 3 + 2])
            .filter((one) => one[1] > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 4);
        const all = most.reduce((sum, one) => sum + one[1], 0);
        most.forEach(([which, k], n) => {
            bone[i * 4 + n] = which;
            share[i * 4 + n] = k / all;
        });
    }
    return { bone, share };
}

// ---- Where they are -------------------------------------------------------------------

/** Turns, as nine numbers in rows. `turn(x, y, z)` is z first, then x, then y. */
export function turn(x = 0, y = 0, z = 0) {
    const [cx, sx, cy, sy, cz, sz] = [cos(x), sin(x), cos(y), sin(y), cos(z), sin(z)];
    return [
        cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx,
        cx * sz, cx * cz, -sx,
        -sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx
    ];
}
export const times = (a, b) => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => a[r * 3] * b[c] + a[r * 3 + 1] * b[c + 3] + a[r * 3 + 2] * b[c + 6]));
export const turned = (r, [x, y, z]) => [r[0] * x + r[1] * y + r[2] * z, r[3] * x + r[4] * y + r[5] * z, r[6] * x + r[7] * y + r[8] * z];
const plus = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const long = (a) => sqrt(dot(a, a));
const unit = (a) => { const l = long(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Three square axes, as a turn: down `along`, with its front to `front`. */
function facing(along, front) {
    const u = unit(along);
    const w = unit(less(front, u.map((v) => v * dot(front, u))));
    const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
    return [v[0], u[0], w[0], v[1], u[1], w[1], v[2], u[2], w[2]];
}
const flipped = (r) => [r[0], r[3], r[6], r[1], r[4], r[7], r[2], r[5], r[8]];
/** The turn that takes one bone, as it was sculpted, to where it goes now. */
const swung = (was, now, front) => times(facing(now, front), flipped(facing(was, [0, 0, 1])));

/** A bone turned by `r` about its joint, which is at `at` now: every corner it
 *  carries goes to `r` times it, and `t` more. */
const bone = (r, joint, at) => ({ r, t: less(at, turned(r, joint)) });
export const moved = ({ r, t }, p) => plus(turned(r, p), t);

const other = ([x, y, z], side) => [x * side, y, z];

/**
 * Where every bone is, in BONES' order, each `{ r, t }`, for a pose:
 *
 *   at                       how far its hips are from where they were made
 *   hips, waist, chest       turns, `[forward, round, over]` in radians, each
 *                            on top of the one below it
 *   head, fringe             the same, but in the world
 *   arms                     for each side, `{ swing, out, bend, round }`: how far
 *                            forward of straight down, how far out, and its elbow
 *   feet                     for each side, `{ at: [x, y, z], tip, out }`: where
 *                            its ankle is to be, toes down, and turned out
 */
export function poseOf(J, P) {
    const out = new Array(BONES.length);
    const set = (name, r, joint, at) => { out[B[name]] = bone(r, joint, at); };
    const hips = turn(...P.hips);
    set('hips', hips, J.hips, plus(J.hips, P.at));
    const waist = times(hips, turn(...P.waist));
    set('waist', waist, J.waist, moved(out[B.hips], J.waist));
    const chest = times(waist, turn(...P.chest));
    set('chest', chest, J.chest, moved(out[B.waist], J.chest));
    set('head', turn(...P.head), J.neck, moved(out[B.chest], J.neck));
    set('fringe', turn(...P.fringe), J.fringe, moved(out[B.head], J.fringe));
    for (const side of [1, -1]) {
        const s = side > 0 ? 'L' : 'R';
        const { swing, out: wide, bend, round = 0 } = P.arms[s];
        const shoulder = other(J.shoulder, side);
        const elbow = other(J.elbow, side);
        const arm = turn(-swing, round, wide * side);
        set(`arm${s}`, arm, shoulder, moved(out[B.chest], shoulder));
        set(`fore${s}`, times(arm, turn(-bend, 0, 0)), elbow, moved(out[B[`arm${s}`]], elbow));

        // Its hip is where it is, its ankle is to be there, and its knee is in
        // front of the line between them.
        const foot = P.feet[s];
        const [hip, knee, ankle] = [other(J.hip, side), other(J.knee, side), other(J.ankle, side)];
        const from = moved(out[B.hips], hip);
        const [a, b] = [long(less(knee, hip)), long(less(ankle, knee))];
        const way = less(foot.at, from);
        const far = max(abs(a - b) + 0.02, min((a + b) * 0.9985, long(way)));
        const u = unit(way);
        const there = plus(from, u.map((v) => v * far));
        const front = [sin(foot.out * side * 0.7 + P.hips[1]), 0, cos(foot.out * side * 0.7 + P.hips[1])];
        const w = unit(less(front, u.map((v) => v * dot(front, u))));
        const along = (a * a - b * b + far * far) / (2 * far);
        const off = sqrt(max(0, a * a - along * along));
        const at = plus(from, plus(u.map((v) => v * along), w.map((v) => v * off)));
        set(`thigh${s}`, swung(less(knee, hip), less(at, from), front), hip, from);
        set(`shin${s}`, swung(less(ankle, knee), less(there, at), front), knee, at);
        set(`foot${s}`, turn(foot.tip, foot.out * side, 0), ankle, there);
    }
    return out;
}

/** Where a pose puts one corner of a part, and which way is out of it. */
export function carried(pose, list, p, n = null) {
    const all = list.reduce((sum, one) => sum + one[1], 0);
    const at = [0, 0, 0];
    const out = [0, 0, 0];
    for (const [which, k] of list) {
        const q = moved(pose[which], p);
        const m = n ? turned(pose[which].r, n) : out;
        for (let i = 0; i < 3; i++) {
            at[i] += q[i] * k / all;
            if (n) out[i] += m[i] * k / all;
        }
    }
    return n ? { position: at, normal: unit(out) } : at;
}
