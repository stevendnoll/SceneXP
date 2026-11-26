// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * zones.js - what a round hit.
 *
 * ENTIRELY PURE. No THREE, no DOM, no clock.
 *
 * WHAT IS SCORED IS WHAT IS DRAWN, AND HERE THAT IS LITERAL. A titan is
 * drawn as one box a bone, plus a block around each knee (titanview.js, from
 * rig.js `boxOf` and `kneeBoxOf`). A round is tested against those same
 * boxes, read from the same two functions, turned by the same angles. There
 * is no second, rounder shape standing in for the body that could disagree
 * with it. tests/titan-drawn builds the real meshes in a dozen poses and
 * holds every box here to the corners of the mesh it is.
 *
 * (The plan said capsules. Boxes are what the gray-box draws, they cost the
 * same to test, and a capsule round a chest thirty meters wide and sixteen
 * deep would score air. If the stone titan of T5 is not boxes, this is the
 * file that changes with it.)
 *
 * A ZONE is what a hit is worth (PRD 8.5): the head, the neck, the chest, a
 * knee, and everything else. Each bone is one zone. A knee's block overlaps
 * the thigh above it and the shin below, and is wider than both, so a ray
 * reaches it first from any side a gun can be on. Where two boxes are
 * entered at the same distance the dearer zone wins.
 */

import { BONES, boxOf, kneeBoxOf, pointIn } from './rig.min.js';

/** The zones, dearest first. */
export const ZONES = Object.freeze(['head', 'neck', 'knee', 'chest', 'body']);

/**
 * The zones a hit is called a weak point for: the three small ones. THE
 * CHEST IS NOT ONE OF THEM, though it takes half as much damage again (the
 * multipliers are the config's, and the brief's four zones all have one).
 * It was, until Steve's first whole run (2026-11-24): the chest is thirty
 * meters wide and is where anybody aims, so 96 percent of his hits were
 * "weak point" hits, the reticle's diamond showed on nearly every round,
 * and a mark that is always there says nothing. A weak point is something
 * a visitor has to choose to aim at.
 */
export const WEAK = Object.freeze(['head', 'neck', 'knee']);

const ZONE_OF = { head: 'head', neck: 'neck', chest: 'chest' };

/**
 * The boxes a build is scored against, each in its bone's own frame:
 * `{ name, bone, zone, side, center, half }`. `side` is 'L' or 'R' for a
 * limb and null for the trunk. Sixteen of them: the fourteen bones and the
 * two knees.
 */
export function shapesOf(build) {
    const shapes = [];
    for (const bone of BONES) {
        const box = boxOf(build, bone);
        const end = bone.name.slice(-1);
        shapes.push({
            name: bone.name,
            bone: bone.name,
            zone: ZONE_OF[bone.name] || 'body',
            side: bone.parent && (end === 'L' || end === 'R') ? end : null,
            center: box.center,
            half: box.size.map((v) => v / 2)
        });
    }
    for (const which of ['L', 'R']) {
        const box = kneeBoxOf(build);
        shapes.push({
            name: `knee${which}`,
            bone: `shin${which}`,
            zone: 'knee',
            side: which,
            center: box.center,
            half: box.size.map((v) => v / 2)
        });
    }
    return shapes;
}

/** What a zone multiplies a round's damage by. */
export function multiplierOf(zone, zones) {
    return zones[zone] || zones.body;
}

/** Whether a zone is one of the weak points: the head, the neck, a knee. */
export function isWeak(zone) {
    return WEAK.includes(zone);
}

// A frame's matrix is row-major and orthonormal, so its transpose turns a
// world vector into the bone's own.
function intoFrame(frame, v) {
    const m = frame.m;
    return [
        m[0] * v[0] + m[3] * v[1] + m[6] * v[2],
        m[1] * v[0] + m[4] * v[1] + m[7] * v[2],
        m[2] * v[0] + m[5] * v[1] + m[8] * v[2]
    ];
}

/** A world point in a bone's own frame. */
export function localOf(frame, point) {
    return intoFrame(frame, [point[0] - frame.o[0], point[1] - frame.o[1], point[2] - frame.o[2]]);
}

/**
 * Where a ray enters a box: the distance along it, or null if it misses or
 * the box is wholly behind it. A ray that starts inside enters at zero. The
 * ray is taken into the bone's frame, where the box is square to the axes
 * and the test is three pairs of planes.
 */
export function rayBox(origin, dir, frame, shape) {
    const o = localOf(frame, origin);
    const d = intoFrame(frame, dir);
    let near = -Infinity;
    let far = Infinity;
    for (let i = 0; i < 3; i++) {
        const lo = shape.center[i] - shape.half[i];
        const hi = shape.center[i] + shape.half[i];
        if (Math.abs(d[i]) < 1e-12) {
            if (o[i] < lo || o[i] > hi) return null;
            continue;
        }
        let a = (lo - o[i]) / d[i];
        let b = (hi - o[i]) / d[i];
        if (a > b) [a, b] = [b, a];
        if (a > near) near = a;
        if (b < far) far = b;
        if (near > far) return null;
    }
    if (far < 0) return null;
    return Math.max(0, near);
}

// Two entries this close together, in meters, are the same entry, and the
// dearer zone takes it.
const TIE = 1e-6;

/**
 * The first box of one titan a ray enters: `{ t, shape, local, point }`, or
 * null. `local` is the point in the bone's own frame, which is how a round
 * remembers where it will land (gun.js), and `point` is the same place in
 * the world, now.
 */
export function firstHit(origin, dir, shapes, frames, zones) {
    let best = null;
    for (const shape of shapes) {
        const t = rayBox(origin, dir, frames[shape.bone], shape);
        if (t === null) continue;
        if (best && t > best.t + TIE) continue;
        if (best && Math.abs(t - best.t) <= TIE
            && multiplierOf(shape.zone, zones) <= multiplierOf(best.shape.zone, zones)) continue;
        best = { t, shape };
    }
    if (!best) return null;
    const point = [origin[0] + dir[0] * best.t, origin[1] + dir[1] * best.t, origin[2] + dir[2] * best.t];
    return { t: best.t, shape: best.shape, point, local: localOf(frames[best.shape.bone], point) };
}

/** A point remembered in a bone's frame, in the world, for the pose it is in now. */
export function worldOf(frames, bone, local) {
    return pointIn(frames[bone], local);
}

/** How far a world point is from a box's surface. Zero inside it. */
export function distanceToBox(point, frame, shape) {
    const p = localOf(frame, point);
    let sum = 0;
    for (let i = 0; i < 3; i++) {
        const over = Math.abs(p[i] - shape.center[i]) - shape.half[i];
        if (over > 0) sum += over * over;
    }
    return Math.sqrt(sum);
}

/**
 * What a blast at `point` reaches on one titan: the nearest box, and how far
 * it is. `{ distance, shape }`, or null when nothing is within `radius`.
 * (It also named the dearest zone within reach, for the flak shell's
 * forgiving burst, until the flak cannon was retired.)
 */
export function burstOn(point, radius, shapes, frames) {
    let nearest = null;
    for (const shape of shapes) {
        const distance = distanceToBox(point, frames[shape.bone], shape);
        if (distance > radius) continue;
        if (!nearest || distance < nearest.distance) nearest = { distance, shape };
    }
    return nearest;
}

/**
 * The point of a box nearest to `local` (both in the bone's own frame): the
 * point itself if it is inside or on the box. Where a blast beside a titan
 * reached it, for the scorch it leaves (sim.js, titanview.js `wound`).
 */
export function onBox(local, shape) {
    return [0, 1, 2].map((i) => Math.min(shape.center[i] + shape.half[i], Math.max(shape.center[i] - shape.half[i], local[i])));
}

/** The eight corners of a box, in the world, for a pose. For the tests and
 *  for measuring how big a zone is on a screen. */
export function cornersOf(frame, shape) {
    const out = [];
    for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
            for (const sz of [-1, 1]) {
                out.push(pointIn(frame, [
                    shape.center[0] + sx * shape.half[0],
                    shape.center[1] + sy * shape.half[1],
                    shape.center[2] + sz * shape.half[2]
                ]));
            }
        }
    }
    return out;
}
