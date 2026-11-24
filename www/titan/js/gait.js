// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * gait.js - how a titan holds itself from one moment to the next. At T0 that
 * is the walk and nothing else. The kneel, the wind-up, the strike and the
 * falls arrive with the rules (TASKS T1).
 *
 * ENTIRELY PURE. No THREE.
 *
 * THE WALK IS BUILT AROUND THE PLANTED FOOT. A titan's position is not a
 * speed added up frame by frame: it is a count of steps. Step n plants one
 * foot at a fixed spot on the lane, and for the whole of that step the body
 * is placed FROM that foot, back up through the ankle, the knee and the hip
 * (`rootFor`), whatever the pose is. So the foot on the ground cannot slide,
 * by construction, which at this scale is most of what makes a walk read as
 * weight. tests/titan-rig walks a stride and checks it anyway.
 *
 * ONE STEP, u from 0 to 1. The planted leg is straight and carries the body
 * over itself like an upturned pendulum: the foot starts half a step ahead
 * of the hips and ends half a step behind, so the hips rise to the middle of
 * the step and sink toward each footfall. The other foot swings from half a
 * step behind to half a step ahead, and lands exactly as u reaches 1, where
 * it becomes the planted foot of step n + 1 with the body in the same place
 * and at the same height. Nothing jumps at the hand-over.
 *
 * THE SWINGING FOOT IS GIVEN A PATH, AND THE LEG IS SOLVED TO REACH IT
 * (`legFor`). The first version turned the thigh and bent the knee by two
 * curves and let the foot fall where it fell, and it fell half a meter
 * UNDER the ground late in every step: once the thigh is forward, bending
 * the knee stands the shin up straighter and makes the leg longer downward,
 * not shorter. A foot whose height is chosen cannot do that.
 *
 * THE BODY DOES NOT GLIDE. `easeTravel` slows it over each footfall and
 * hurries it between them. A titan that moves at an even speed looks like a
 * statue on a trolley.
 */

import { framesOf, soleOf } from './rig.min.js';
import { lanePoint, rangeOf } from './field.min.js';

const TAU = Math.PI * 2;
const other = (which) => (which === 'L' ? 'R' : 'L');
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** 3u^2 - 2u^3: the swinging leg leaves and arrives gently. */
export function smooth(u) {
    const t = clamp(u, 0, 1);
    return t * t * (3 - 2 * t);
}

/**
 * How far through its step's travel the body is at `u`, with `ease` of slow
 * at each end. 0 and 1 map to themselves, so steps join up.
 */
export function easeTravel(u, ease) {
    return u - ease * Math.sin(TAU * u) / TAU;
}

/**
 * The two angles that put a leg's ankle `forward` meters ahead of its hip
 * and `drop` meters below it: how far forward the thigh swings, and how far
 * the knee bends back, both radians. The knee only ever bends one way. A
 * spot further off than the leg is long gets a straight leg pointed at it.
 */
export function legFor(build, forward, drop) {
    const t = build.thigh;
    const s = build.shin;
    const reach = Math.min(Math.hypot(forward, drop), t + s);
    const toward = Math.atan2(forward, drop);
    if (!(reach > 1e-9)) return { thigh: toward, knee: 0 };
    // The thigh sits ahead of the line from hip to ankle by the angle
    // opposite the shin, and the knee makes up the rest.
    const ahead = Math.acos(clamp((t * t + reach * reach - s * s) / (2 * t * reach), -1, 1));
    const inside = Math.acos(clamp((t * t + s * s - reach * reach) / (2 * t * s), -1, 1));
    return { thigh: toward + ahead, knee: Math.PI - inside };
}

/** The angle a straight leg makes at each end of a step: half a step over the leg. */
export function reachOf(build) {
    return Math.asin(clamp(build.step / (2 * build.leg), -1, 1));
}

/** Which step a titan `walked` meters down its lane is in, how far through
 *  it, and which foot is planted for it. */
export function stepAt(build, walked) {
    const steps = Math.max(0, walked) / build.step;
    const step = Math.floor(steps);
    return { step, u: steps - step, planted: step % 2 === 0 ? 'L' : 'R' };
}

/** Where on the plain the foot planted for step n stands: under its own hip,
 *  half a step into the step. */
export function plantedSpot(build, lane, step, which = step % 2 === 0 ? 'L' : 'R') {
    return lanePoint(lane, (step + 0.5) * build.step, which === 'L' ? build.hipHalf : -build.hipHalf);
}

/**
 * The pose `u` of the way through a step with `planted` on the ground.
 * Angles here are FORWARD angles for the limbs, and the sign is flipped once
 * on the way into the pose (see rig.js on which way is forward).
 */
export function walkPose(build, u, planted, gait) {
    const swing = other(planted);
    const travel = easeTravel(u, gait.ease);

    // The planted leg, straight: its foot is (0.5 - travel) of a step ahead
    // of the hips.
    const stance = Math.asin(clamp((0.5 - travel) * build.step / build.leg, -1, 1));
    // The swinging foot: from half a step behind the hips to half a step
    // ahead, lifted clear of the ground in between, and the leg solved to
    // put it there. The hips are `leg * cos(stance)` above the ankles.
    const forward = (smooth(u) - 0.5) * build.step;
    const lifted = gait.lift * build.leg * Math.sin(Math.PI * u);
    const leg = legFor(build, forward, build.leg * Math.cos(stance) - lifted);
    const swung = leg.thigh;
    const knee = leg.knee;
    const lean = planted === 'L' ? -1 : 1;

    return {
        // A little weight over the planted foot, gone again by each footfall.
        pelvis: { z: lean * gait.roll * Math.sin(Math.PI * u) },
        chest: { x: gait.lean, z: -lean * gait.roll * Math.sin(Math.PI * u) },
        head: { x: -gait.lean * 0.6 },

        [`thigh${planted}`]: { x: -stance },
        [`shin${planted}`]: { x: 0 },
        [`foot${planted}`]: { x: stance },

        [`thigh${swing}`]: { x: -swung },
        [`shin${swing}`]: { x: knee },
        // Flat to the ground the whole way, so it lands on its whole sole.
        [`foot${swing}`]: { x: swung - knee },

        // Each arm swings against its own leg.
        [`upperArm${planted}`]: { x: gait.armSwing * stance },
        [`upperArm${swing}`]: { x: gait.armSwing * swung },
        [`forearm${planted}`]: { x: -gait.elbow },
        [`forearm${swing}`]: { x: -gait.elbow }
    };
}

/** Standing square, at rest. */
export function standPose(gait) {
    return {
        chest: { x: gait.lean * 0.5 },
        forearmL: { x: -gait.elbow * 0.6 },
        forearmR: { x: -gait.elbow * 0.6 }
    };
}

/**
 * Where the pelvis must be for the `which` sole to stand on `spot`, for this
 * pose and heading. The body is placed from the foot, never the other way.
 */
export function rootFor(build, pose, heading, spot, which) {
    const sole = soleOf(build, framesOf(build, pose, { heading }), which);
    return { x: spot.x - sole[0], y: -sole[1], z: spot.z - sole[2], heading };
}

/**
 * A walking titan `walked` meters down `lane`: its pose, where its pelvis is,
 * which foot is planted and where, and its distance from the gun.
 */
export function placeWalker(build, lane, walked, gait) {
    const at = stepAt(build, walked);
    const pose = walkPose(build, at.u, at.planted, gait);
    const spot = plantedSpot(build, lane, at.step, at.planted);
    const place = rootFor(build, pose, lane.heading, spot, at.planted);
    return { ...at, pose, place, spot, range: rangeOf(place) };
}

/** A titan standing square on a point of a lane, `walked` meters down it. */
export function placeStanding(build, lane, walked, gait) {
    const at = lanePoint(lane, walked);
    const place = { x: at.x, y: build.hipHeight, z: at.z, heading: lane.heading };
    return { pose: standPose(gait), place, range: rangeOf(place) };
}

/**
 * The titan's speed over the ground, meters a second, averaged over a step.
 * Never a free number: it is the step length over the step time.
 */
export function speedOf(build) {
    return build.step / build.stepSeconds;
}
