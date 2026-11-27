// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * gait.js - how a titan holds itself from one moment to the next: the climb
 * out of the ground, the walk, the half step that closes its feet at the
 * line, the poses it holds on two planted feet (standing, wound up,
 * struck), down on one knee, and the ways it falls. WHEN each happens is
 * titans.js. This file is only shapes.
 *
 * ENTIRELY PURE. No THREE.
 *
 * THE RULES READ THESE POSES, NOT ONLY THE VIEW. A round is scored against
 * boxes hung on this skeleton (zones.js), so the pose here at the moment a
 * round is fired is what it hits. That is why every pose is plain arithmetic
 * on a count of steps and a few timers, and none of it is an animation the
 * renderer plays by itself.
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

import { BONES, boxOf, kneeBoxOf, framesOf, pointIn, soleOf } from './rig.min.js';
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
 * How high the swinging foot is lifted `u` of the way through its swing:
 * `lift` of the leg at the middle, none at either end. With `gait.soft` it
 * leaves and lands on a curve that is flat at each end (sine squared): a
 * leg that straightens as its foot comes down straightens all at once in
 * the last frame otherwise, which at a walk is a few centimeters and at a
 * run (charge.js) is a knee thrown meters in a frame.
 */
function liftAt(u, build, gait) {
    const arch = Math.sin(Math.PI * u);
    return gait.lift * build.leg * (gait.soft ? arch * arch : arch);
}

/**
 * The angle the swinging leg's arm is at: its own leg's thigh (`swung`), as
 * the walk has it, or, with `gait.counter`, the planted leg's stance turned
 * the other way. The two agree at every footfall, but a thigh turns fastest
 * just as its leg straightens to land, and at a run (a lost run's charge,
 * charge.js) an arm forty meters long carried on it whips its hand several
 * meters in a frame. The planted leg's stance turns smoothly through it.
 */
function armAgainst(swung, stance, gait) {
    return gait.counter ? -stance : swung;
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
    const lifted = liftAt(u, build, gait);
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

        // Each arm swings against its own leg (or, `counter`, against the
        // other arm: see `armAgainst`).
        [`upperArm${planted}`]: { x: gait.armSwing * stance },
        [`upperArm${swing}`]: { x: gait.armSwing * armAgainst(swung, stance, gait) },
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

// ---- The climb out of the ground ---------------------------------------------

/** The highest point of a posed titan's boxes, in the world. */
export function highestOf(build, pose, place) {
    const frames = framesOf(build, pose, place);
    let high = -Infinity;
    const reach = (frame, box) => {
        for (const sx of [-1, 1]) {
            for (const sy of [-1, 1]) {
                for (const sz of [-1, 1]) {
                    const y = pointIn(frame, [
                        box.center[0] + sx * box.size[0] / 2,
                        box.center[1] + sy * box.size[1] / 2,
                        box.center[2] + sz * box.size[2] / 2
                    ])[1];
                    if (y > high) high = y;
                }
            }
        }
    };
    for (const bone of BONES) reach(frames[bone.name], boxOf(build, bone));
    return high;
}

/**
 * A number that passes through each of `keys` (`[at, value]`, in order of
 * `at`) and comes to rest at every one, at `u`. Easing in and out of each
 * key is what makes a climb a series of efforts and not a lift.
 */
export function keyed(keys, u) {
    if (u <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
        if (u <= keys[i][0]) {
            const [a, from] = keys[i - 1];
            const [b, to] = keys[i];
            return from + (to - from) * smooth((u - a) / (b - a));
        }
    }
    return keys[keys.length - 1][1];
}

/**
 * The pose `u` of the way through a climb (0 as its fists break the ground,
 * 1 as it stands out of it), and how its two feet are held. Returns
 * `{ pose, feet }`, `feet` being for each foot how far ahead of its hip the
 * ankle is and how far below.
 *
 * `end` is the walk's first moment (`walkPlacement` at no distance walked),
 * and AT 1 THE POSE IS THAT POSE, so the climb runs into the walk with no
 * seam. `hips` is how high the hips are now.
 *
 * THE BODY, by the config's `gait.rise` keys: it comes up bowed with both
 * arms reaching overhead, so the fists are what break the ground. The arms
 * come down and are laid on the ground ahead (the right a moment after the
 * left). It heaves its chest up between them, and stands.
 *
 * THE LEGS ARE SOLVED, as everywhere (`legFor`). They are folded under it
 * until the last quarter. Then the foot the walk begins on is lifted up and
 * forward out of the pit and set down flat, half a step ahead of the hips,
 * and FROM THE MOMENT IT LANDS IT DOES NOT MOVE: the hips rise over it. The
 * other foot comes up last and is set down half a step behind, which is
 * where the walk's first step lifts it from.
 */
export function risePose(build, u, end, hips, gait) {
    const R = gait.rise;
    const t = clamp(u, 0, 1);
    const planted = end.planted;
    const swing = other(planted);
    const final = end.pose;
    const angle = (bone) => (final[bone] && final[bone].x) || 0;
    // The right arm follows the left, and both arrive together.
    const late = clamp(t - R.lag * Math.sin(Math.PI * t), 0, 1);
    const key = (name, at, last) => keyed([...R[name], [1, last]], at);

    const pose = {
        pelvis: { x: 0, z: 0 },
        chest: { x: key('chest', t, angle('chest')), z: 0 },
        head: { x: key('head', t, angle('head')) }
    };
    for (const [which, sign, at] of [['L', 1, t], ['R', -1, late]]) {
        pose[`upperArm${which}`] = { x: key('arm', at, angle(`upperArm${which}`)), z: sign * key('spread', at, 0) };
        pose[`forearm${which}`] = { x: key('elbow', at, angle(`forearm${which}`)) };
    }

    // The feet. Folded under the hips, straightening as it comes up, until
    // the step out begins.
    const half = build.step / 2;
    const out = clamp((t - R.step) / (1 - R.step), 0, 1);
    const folded = build.leg * (R.fold[0] + (R.fold[1] - R.fold[0]) * smooth(t / R.step));
    // Where each sole is when the step out begins: under the ground.
    const pit = (at) => at - folded - build.ankle;
    const feet = {};
    {
        // The leading foot: up and forward, down flat by `lands`, and still.
        const w = smooth(out / R.lands);
        const sole = Math.min(0, pit(hips)) * (1 - w);
        feet[planted] = { forward: half * w, drop: out > 0 ? Math.max(build.leg * 0.2, hips - build.ankle - sole) : folded };
    }
    {
        // The trailing foot: up last, and down half a step behind.
        const w = smooth((out - R.trails) / (1 - R.trails));
        const sole = Math.min(0, pit(hips)) * (1 - w);
        feet[swing] = { forward: -half * w, drop: out > 0 ? Math.max(build.leg * 0.2, hips - build.ankle - sole) : folded };
    }
    for (const which of ['L', 'R']) {
        const leg = legFor(build, feet[which].forward, feet[which].drop);
        pose[`thigh${which}`] = { x: -leg.thigh };
        pose[`shin${which}`] = { x: leg.knee };
        // Flat to the ground the whole way, so it lands on its whole sole.
        pose[`foot${which}`] = { x: leg.thigh - leg.knee };
    }
    return { pose, feet };
}

/**
 * A titan `u` of the way through climbing out of the ground at the head of
 * its lane (config `gait.rise`): `{ pose, place, planted, deep }`. Its hips
 * do not move over the ground: they come straight up, from `deep` (where
 * all of it is under the ground, its highest point `rise.cover` of its
 * height below the surface) to where the walk's first moment has them. So
 * at 0 nothing of it can be seen or hit, and at 1 it is exactly a walking
 * titan that has not yet taken a step.
 */
export function risePlacement(build, lane, u, gait) {
    const R = gait.rise;
    const t = clamp(u, 0, 1);
    const end = walkPlacement(build, lane, 0, gait);
    if (t >= 1) return { pose: end.pose, place: end.place, planted: end.planted, deep: null };
    const at = { x: end.place.x, z: end.place.z, heading: end.place.heading };
    // How deep it starts: far enough that its fists are under the ground.
    const first = risePose(build, 0, end, 0, gait).pose;
    const deep = -(highestOf(build, first, { ...at, y: 0 }) + R.cover * build.height);
    const hips = deep + (end.place.y - deep) * keyed(R.climb, t);
    const { pose } = risePose(build, t, end, hips, gait);
    return { pose, place: { ...at, y: hips }, planted: end.planted, deep };
}

/**
 * A titan killed while it was still climbing out, `w` of the way back down
 * (0 as it died, 1 gone). It does not fall over, since most of it is in the
 * ground: it goes slack and SINKS back the way it came, until nothing of it
 * is above the surface.
 */
export function sinkPlacement(build, from, w, gait) {
    const e = clamp(w, 0, 1);
    const slack = { chest: { x: 0.5 }, head: { x: 0.45 } };
    for (const which of ['L', 'R']) {
        slack[`upperArm${which}`] = { x: -0.5, z: which === 'L' ? 0.25 : -0.25 };
        slack[`forearm${which}`] = { x: -0.2 };
        for (const bone of ['thigh', 'shin', 'foot']) slack[`${bone}${which}`] = from.pose[`${bone}${which}`] || {};
    }
    const pose = blendPose(from.pose, slack, Math.min(1, e * 2));
    // Down by however far its highest point is above the ground, and the
    // cover again. (`w` already gathers speed: titans.js fallWeight.)
    const high = highestOf(build, pose, from.place);
    const down = Math.max(0, high) + gait.rise.cover * build.height;
    return { pose, place: { ...from.place, y: from.place.y - down * e } };
}

// ---- The throw -------------------------------------------------------------------

/**
 * A walking pose with one arm throwing (config `rubble`). `t` is seconds
 * into the throw. The arm is drawn back and up over the wind-up and held
 * there, brought over and down in the fling, and eased back to wherever
 * the walk has it. ONLY THAT ARM IS TOUCHED: the feet are the walk's, so a
 * titan throws in its stride and the foot on the ground does not move.
 *
 * `stopped` is when a throw was cut short, if it was (a knee folded under
 * it): from then the arm comes down from wherever it had got to, over the
 * follow-through's time, and is the walk's again at the end.
 */
export function throwPose(pose, side, t, rubble, stopped = null) {
    const A = rubble.arm;
    const upper = `upperArm${side}`;
    const fore = `forearm${side}`;
    const sign = side === 'L' ? 1 : -1;
    const base = { [upper]: { x: 0, z: 0, ...pose[upper] }, [fore]: { x: 0, z: 0, ...pose[fore] } };
    const back = { [upper]: { x: A.back, z: sign * A.out }, [fore]: { x: A.bent, z: 0 } };
    const over = { [upper]: { x: A.over, z: sign * A.out * 0.4 }, [fore]: { x: A.straight, z: 0 } };
    /** The arm `at` seconds into a throw nobody stopped. */
    const armAt = (at) => {
        // Up in the first two thirds of the wind-up, and held: the
        // telegraph is a pose, as a strike's is.
        if (at < rubble.windup) return blendPose(base, back, smooth(at / (rubble.windup * 0.66)));
        if (at < rubble.windup + rubble.fling) return blendPose(back, over, smooth((at - rubble.windup) / rubble.fling));
        return blendPose(over, base, smooth((at - rubble.windup - rubble.fling) / rubble.follow));
    };
    const arm = stopped === null ? armAt(t) : blendPose(armAt(stopped), base, smooth((t - stopped) / rubble.follow));
    return { ...pose, [upper]: arm[upper], [fore]: arm[fore] };
}

// ---- Mixing ---------------------------------------------------------------------

/** `w` of the way from pose `a` to pose `b`, angle by angle. */
export function blendPose(a, b, w) {
    if (w <= 0) return a;
    if (w >= 1) return b;
    const out = {};
    for (const name of new Set([...Object.keys(a), ...Object.keys(b)])) {
        const p = a[name] || {};
        const q = b[name] || {};
        const px = p.x || 0;
        const pz = p.z || 0;
        out[name] = { x: px + ((q.x || 0) - px) * w, z: pz + ((q.z || 0) - pz) * w };
    }
    return out;
}

// ---- The closing half step ---------------------------------------------------

/**
 * The half step that ends a walk, `v` from 0 to 1. The body comes to rest
 * over the planted foot and the other is brought up beside it and set down.
 * At 0 it is exactly the start of an ordinary step (so the walk runs into it
 * without a seam, and the body is still moving at the walk's own speed), and
 * at 1 it is exactly `stancePose` of `standStance`, standing square.
 */
export function closePose(build, v, planted, gait) {
    const swing = other(planted);
    const t = clamp(v, 0, 1);
    // A cubic that leaves at the walk's speed over a footfall and arrives
    // stopped, covering the half step the body still has to travel.
    const leave = 1 - gait.ease;
    const travel = 0.5 * ((t * t * t - 2 * t * t + t) * leave + (3 * t * t - 2 * t * t * t));
    const stance = Math.asin(clamp((0.5 - travel) * build.step / build.leg, -1, 1));
    const forward = -0.5 * build.step * (1 - smooth(t));
    const lifted = liftAt(t, build, gait);
    const leg = legFor(build, forward, build.leg * Math.cos(stance) - lifted);
    const lean = planted === 'L' ? -1 : 1;
    // The hips' roll over the planted foot leaves at the walk's own rate
    // and dies away to nothing, so the body does not stop with a sideways
    // jolt.
    const roll = 0.5 * gait.roll * Math.sin(Math.PI * t) * (1 - t);

    return {
        pelvis: { z: lean * roll },
        chest: { x: gait.lean, z: -lean * roll },
        head: { x: -gait.lean * 0.6 },
        [`thigh${planted}`]: { x: -stance },
        [`shin${planted}`]: { x: 0 },
        [`foot${planted}`]: { x: stance },
        [`thigh${swing}`]: { x: -leg.thigh },
        [`shin${swing}`]: { x: leg.knee },
        [`foot${swing}`]: { x: leg.thigh - leg.knee },
        [`upperArm${planted}`]: { x: gait.armSwing * stance },
        [`upperArm${swing}`]: { x: gait.armSwing * armAgainst(leg.thigh, stance, gait) },
        [`forearm${planted}`]: { x: -gait.elbow },
        [`forearm${swing}`]: { x: -gait.elbow }
    };
}

/**
 * THE HALF STEP THAT STARTS A WALK FROM STANDING, `v` from 0 to 1: the
 * closing half step (`closePose`) the other way round. At 0 it is exactly
 * standing square (`stancePose` of `standStance`) on the `planted` foot,
 * at rest; the body sets off over it, and the other foot is carried from
 * beside it to half a step ahead of the hips and set down as `v` reaches 1,
 * where the body is moving at the walk's own speed and the pose is exactly
 * the end of an ordinary step (`walkPose` at 1): so it runs on into the
 * walk without a seam. A lost run's charge begins with it (finale.js).
 */
export function openPose(build, v, planted, gait) {
    const swing = other(planted);
    const t = clamp(v, 0, 1);
    // Leaves at rest and arrives at the walk's speed over a footfall: the
    // closing half step's travel, run backward from its end.
    const r = 1 - t;
    const leave = 1 - gait.ease;
    const travel = 0.5 - 0.5 * ((r * r * r - 2 * r * r + r) * leave + (3 * r * r - 2 * r * r * r));
    const stance = Math.asin(clamp(-travel * build.step / build.leg, -1, 1));
    const forward = 0.5 * build.step * smooth(t);
    const lifted = liftAt(t, build, gait);
    const leg = legFor(build, forward, build.leg * Math.cos(stance) - lifted);
    const lean = planted === 'L' ? -1 : 1;
    const roll = 0.5 * gait.roll * Math.sin(Math.PI * t) * t;

    return {
        pelvis: { z: lean * roll },
        chest: { x: gait.lean, z: -lean * roll },
        head: { x: -gait.lean * 0.6 },
        [`thigh${planted}`]: { x: -stance },
        [`shin${planted}`]: { x: 0 },
        [`foot${planted}`]: { x: stance },
        [`thigh${swing}`]: { x: -leg.thigh },
        [`shin${swing}`]: { x: leg.knee },
        [`foot${swing}`]: { x: leg.thigh - leg.knee },
        [`upperArm${planted}`]: { x: gait.armSwing * stance },
        [`upperArm${swing}`]: { x: gait.armSwing * armAgainst(leg.thigh, stance, gait) },
        [`forearm${planted}`]: { x: -gait.elbow },
        [`forearm${swing}`]: { x: -gait.elbow }
    };
}

/**
 * A titan anywhere on its lane, from release to standing at the line: whole
 * steps for `lane.steps` of them, then the closing half. `walked` is how far
 * down the lane its stride has carried it, and stops at `lane.length`.
 * Returns what `placeWalker` does, and `closing` (0 to 1) once it is there.
 */
export function walkPlacement(build, lane, walked, gait) {
    const whole = lane.steps * build.step;
    if (walked < whole) return { ...placeWalker(build, lane, walked, gait), closing: 0 };
    const planted = lane.steps % 2 === 0 ? 'L' : 'R';
    const v = clamp((walked - whole) / (build.step / 2), 0, 1);
    const pose = closePose(build, v, planted, gait);
    const spot = plantedSpot(build, lane, lane.steps, planted);
    const place = rootFor(build, pose, lane.heading, spot, planted);
    return { step: lane.steps, u: v / 2, planted, pose, place, spot, range: rangeOf(place), closing: v };
}

// ---- On two planted feet -------------------------------------------------------

const STANCE_KEYS = ['drop', 'shift', 'chest', 'head', 'arm', 'elbow', 'spread'];

/** Standing square at the line: where the closing half step ends. */
export function standStance(gait) {
    return { drop: 0, shift: 0, chest: gait.lean, head: -gait.lean * 0.6, arm: 0, elbow: -gait.elbow, spread: 0 };
}

/** `w` of the way from one stance to another, number by number. */
export function mixStance(a, b, w) {
    const t = clamp(w, 0, 1);
    const out = {};
    // Exactly the second at the end, not a rounding of it.
    for (const key of STANCE_KEYS) out[key] = t >= 1 ? b[key] : a[key] + (b[key] - a[key]) * t;
    return out;
}

/**
 * The pose for a stance (config `gait.stances`). The hips are lowered by
 * `drop` of the leg and moved forward by `shift` of it, and BOTH LEGS ARE
 * SOLVED to keep their feet flat where they stand. So a titan winding up and
 * striking moves over its feet and never slides them, by construction, and
 * mixing two stances mixes these numbers and solves again, which keeps it
 * true in between.
 */
export function stancePose(build, stance) {
    const leg = legFor(build, -stance.shift * build.leg, build.leg * (1 - stance.drop));
    const pose = { chest: { x: stance.chest }, head: { x: stance.head } };
    for (const [which, sign] of [['L', 1], ['R', -1]]) {
        pose[`thigh${which}`] = { x: -leg.thigh };
        pose[`shin${which}`] = { x: leg.knee };
        pose[`foot${which}`] = { x: leg.thigh - leg.knee };
        // +X is its left, so a positive roll swings the left arm outward.
        pose[`upperArm${which}`] = { x: stance.arm, z: sign * stance.spread };
        pose[`forearm${which}`] = { x: stance.elbow };
    }
    return pose;
}

// ---- At rest, the line having fallen --------------------------------------------

/**
 * A titan easing to standing where it is, `u` of the way (0 to 1, eased):
 * the line has fallen and nothing is left to walk to or strike (TASKS T9c).
 * From whatever it was doing (`alive`, `{ pose, place, planted }`: a
 * stride, a blow, a throw, a knee) to standing square, ON THE FOOT IT HAD
 * PLANTED, which never moves: the body comes up over it and the other leg
 * is brought in beside it.
 */
export function settlePlacement(build, alive, u, gait) {
    const which = alive.planted || 'L';
    const pose = blendPose(alive.pose, stancePose(build, standStance(gait)), smooth(u));
    const sole = soleOf(build, framesOf(build, alive.pose, alive.place), which);
    return { pose, place: rootFor(build, pose, alive.place.heading, { x: sole[0], z: sole[2] }, which), planted: which };
}

// ---- The stamp that ends a lost run ----------------------------------------------

/**
 * Where the stamping foot is `u` of the way through a stamp (config
 * `gait.stomp`), as shares of the leg: `forward`, how far ahead of where
 * it stood, and `lift`, how high its sole is over the ground it stood on.
 * It rises and comes forward, hangs over what it means to step on, and then
 * COMES DOWN GATHERING SPEED, as a weight dropped does, landing at 1 with
 * its sole flat `reach` ahead and `rise` up (on top of the berm, where the
 * gun is: a lost run's stamp, finale.js chargeOf).
 */
export function stompFoot(u, S, rise = 0) {
    const t = clamp(u, 0, 1);
    const forward = S.reach * smooth((t - S.over[0]) / (S.over[1] - S.over[0]));
    if (t < S.down) return { forward, lift: S.lift * smooth((t - S.up[0]) / (S.up[1] - S.up[0])) };
    const v = (t - S.down) / (1 - S.down);
    return { forward, lift: rise + (S.lift - rise) * (1 - v * v) };
}

/**
 * The pose `u` of the way through a stamp, `planted` the foot that stays,
 * landing `rise` of the leg up. At 0 it is exactly standing square
 * (`stancePose` of `standStance`), where a closing half step leaves a titan
 * (`closePose`), so it begins without a jump. The head and the chest bow to
 * look down at what is in front of it, the other foot is raised, carried
 * forward and brought down (`stompFoot`), the hips follow it forward and
 * sink, and BOTH LEGS ARE SOLVED, the planted one to keep its foot where it
 * is and the other to put its foot on its path, flat the whole way.
 */
export function stompPose(build, u, planted, gait, rise = 0) {
    const S = gait.stomp;
    const stamp = other(planted);
    const stand = standStance(gait);
    const look = smooth((u - S.look[0]) / (S.look[1] - S.look[0]));
    const carry = smooth((u - S.over[0]) / (1 - S.over[0]));
    const hips = S.shift * S.reach * build.leg * carry;
    const high = build.leg * (1 - S.drop * carry);
    const foot = stompFoot(u, S, rise);
    const back = legFor(build, -hips, high);
    const reach = legFor(build, foot.forward * build.leg - hips, high - foot.lift * build.leg);
    // The arm on the stamping side goes back as its leg comes forward, and
    // the other forward, for balance.
    const swing = S.arm * smooth((u - S.up[0]) / (S.up[1] - S.up[0]));
    const side = (which) => (which === 'L' ? 1 : -1);
    return {
        chest: { x: stand.chest + S.chest * look },
        head: { x: stand.head + S.head * look },
        [`thigh${planted}`]: { x: -back.thigh },
        [`shin${planted}`]: { x: back.knee },
        [`foot${planted}`]: { x: back.thigh - back.knee },
        [`thigh${stamp}`]: { x: -reach.thigh },
        [`shin${stamp}`]: { x: reach.knee },
        [`foot${stamp}`]: { x: reach.thigh - reach.knee },
        [`upperArm${planted}`]: { x: stand.arm - swing, z: side(planted) * stand.spread },
        [`upperArm${stamp}`]: { x: stand.arm + swing, z: side(stamp) * stand.spread },
        [`forearm${planted}`]: { x: stand.elbow },
        [`forearm${stamp}`]: { x: stand.elbow }
    };
}

/**
 * A titan standing square (`from`: `{ pose, place, planted }`) `u` of the
 * way through a stamp that lands `rise` of the leg up. Its planted foot
 * never moves: the body is placed from it, as every pose here is.
 */
export function stompPlacement(build, from, u, gait, rise = 0) {
    const which = from.planted || 'L';
    const sole = soleOf(build, framesOf(build, from.pose, from.place), which);
    const pose = stompPose(build, u, which, gait, rise);
    return { pose, place: rootFor(build, pose, from.place.heading, { x: sole[0], z: sole[2] }, which), planted: which };
}

// ---- Down on one knee ----------------------------------------------------------

/**
 * Down on the `down` knee. That knee is on the ground just behind its hip
 * with the shin laid back along the plain, the other foot is flat, `ahead`
 * meters in front of its own hip, and its leg is solved to reach. The body
 * bows forward, which is what brings the head and chest down into reach
 * (PRD 8.5).
 *
 * BOTH FEET STAY FLAT ON THE PLAIN in this pose, the kneeling one included
 * (its ankle is simply folded under the shin). That is not anatomy. It is
 * what lets either foot be the one the body is placed from, so a titan
 * caught on either foot goes down without that foot moving.
 */
export function kneelPose(build, down, ahead, gait) {
    const k = gait.kneel;
    const good = other(down);
    // The knee's block rests on the plain, so the joint is half the block
    // above it, and the shin slopes back down to an ankle at its usual
    // height.
    const rise = Math.max(0, build.knee[2] / 2 - build.ankle);
    const slope = Math.asin(clamp(rise / build.shin, -1, 1));
    // How far the hips are above the ankles.
    const drop = build.thigh * Math.cos(k.thigh) + rise;
    const most = Math.sqrt(Math.max(0, build.leg * build.leg - drop * drop)) * 0.97;
    const leg = legFor(build, clamp(ahead, -most, most), drop);
    const laid = Math.PI / 2 - slope;
    const pose = {
        chest: { x: k.chest },
        head: { x: k.head },
        [`thigh${down}`]: { x: k.thigh },
        [`shin${down}`]: { x: laid - k.thigh },
        [`foot${down}`]: { x: -laid },
        [`thigh${good}`]: { x: -leg.thigh },
        [`shin${good}`]: { x: leg.knee },
        [`foot${good}`]: { x: leg.thigh - leg.knee }
    };
    for (const which of ['L', 'R']) {
        pose[`upperArm${which}`] = { x: k.arm };
        pose[`forearm${which}`] = { x: k.elbow };
    }
    return pose;
}

// ---- The falls -------------------------------------------------------------------

/** The three ways a titan comes down (PRD 8.8), named by how it was killed.
 *  (One killed while still climbing out of the ground does none of them:
 *  it sinks, `sinkPlacement`.) */
export const FALLS = Object.freeze(['crumple', 'topple', 'blast']);

const lerp = (a, b, t) => a + (b - a) * t;
const limbs = (pose, entries) => {
    for (const [part, [x, z]] of Object.entries(entries)) {
        pose[`${part}L`] = { x, z };
        pose[`${part}R`] = { x, z: -z };
    }
    return pose;
};

/** The lowest point of a posed titan's boxes, in the world. */
export function lowestOf(build, pose, place) {
    const frames = framesOf(build, pose, place);
    let low = Infinity;
    const dip = (frame, box) => {
        for (const sx of [-1, 1]) {
            for (const sy of [-1, 1]) {
                for (const sz of [-1, 1]) {
                    const y = pointIn(frame, [
                        box.center[0] + sx * box.size[0] / 2,
                        box.center[1] + sy * box.size[1] / 2,
                        box.center[2] + sz * box.size[2] / 2
                    ])[1];
                    if (y < low) low = y;
                }
            }
        }
    };
    for (const bone of BONES) dip(frames[bone.name], boxOf(build, bone));
    for (const which of ['L', 'R']) dip(frames[`shin${which}`], kneeBoxOf(build));
    return low;
}

/**
 * A falling titan, `w` of the way down (0 is the moment it died, 1 is lying
 * on the plain). `from` is its pose and place as it died, so a fall begins
 * exactly where the titan was. `side` is +1 or -1: which way a blast throws
 * it.
 *
 *   topple    a head or neck kill. It goes over backward, stiff, like a
 *             felled tree, and lies with its arms by its sides.
 *   blast     an air strike or a rocket. It is thrown off its feet, turned
 *             and flung aside, and lands on its back spread wide.
 *   crumple   anything else. The legs fold, it drops to its knees, and
 *             pitches forward onto its face with its arms out ahead.
 *
 * IT NEVER SINKS INTO THE PLAIN. Each fall is a path the hips would take
 * with nothing in the way, and then the whole body is lifted by however far
 * its lowest corner would be under the ground. So it comes down ONTO its
 * knees, its hands or its back, whichever meets the plain first, and that
 * holds for a pose nobody thought to check. The first version was the paths
 * alone, and a crumpling walker's feet went sixteen meters under.
 *
 * NOTHING IS SCORED AGAINST A FALLING TITAN, so these are for the eye alone,
 * and they live here because the view must draw from the same pose the
 * rules hold.
 */
export function fallPlacement(build, from, kind, side, w, gait) {
    const e = clamp(w, 0, 1);
    const start = from.place;
    const heading = start.heading || 0;
    const forward = [Math.sin(heading), Math.cos(heading)];
    const right = [-Math.cos(heading), Math.sin(heading)];
    const rest = build.thick.chest[1] * gait.fall.rest;
    const was = from.pose.pelvis || {};
    const quarter = Math.PI / 2;
    let pose;
    let place;

    if (kind === 'topple' || kind === 'blast') {
        const thrown = kind === 'blast';
        const angle = quarter * e;
        // The limbs go slack early. The body turns the whole way down.
        const slack = Math.min(1, e * 2.5);
        const target = thrown
            ? limbs({ chest: { x: 0 }, head: { x: 0.1 } }, {
                thigh: [0.05, 0.38], shin: [0.2, 0], foot: [0, 0], upperArm: [-0.1, 1.25], forearm: [-0.2, 0]
            })
            : limbs({ chest: { x: 0 }, head: { x: 0.1 } }, {
                thigh: [0.03, 0.06], shin: [0.06, 0], foot: [0, 0], upperArm: [-0.06, 0.12], forearm: [-0.12, 0]
            });
        pose = { ...blendPose(from.pose, target, slack) };
        pose.pelvis = { x: lerp(was.x || 0, -quarter, e), z: lerp(was.z || 0, 0, slack) };
        const over = start.y * Math.sin(angle);
        // A blast also carries it sideways and turns it as it goes.
        const aside = thrown ? side * gait.fall.thrown * build.height * e : 0;
        place = {
            x: start.x - forward[0] * over + right[0] * aside,
            y: start.y * Math.cos(angle) + rest * (1 - Math.cos(angle)),
            z: start.z - forward[1] * over + right[1] * aside,
            heading: heading + (thrown ? side * gait.fall.spin * smooth(e) : 0)
        };
    } else {
        // Crumple. First the legs fold and the hips come down onto them.
        const fold = { thigh: 1.0, knee: 2.2 };
        const folded = limbs({ chest: { x: 0.25 }, head: { x: 0.2 } }, {
            thigh: [-fold.thigh, 0], shin: [fold.knee, 0], foot: [fold.thigh - fold.knee, 0],
            upperArm: [-0.3, 0.15], forearm: [-0.3, 0]
        });
        const split = 0.45;
        if (e < split) {
            const a = smooth(e / split);
            pose = { ...blendPose(from.pose, folded, a) };
            pose.pelvis = { x: lerp(was.x || 0, 0.3, a), z: lerp(was.z || 0, 0, a) };
            place = { ...start, y: lerp(start.y, rest, a) };
        } else {
            // Then it pitches forward onto its face, arms out ahead of it.
            const b = (e - split) / (1 - split);
            const down = b * b;
            const prone = limbs({ chest: { x: 0.04 }, head: { x: -0.25 } }, {
                thigh: [0.1, 0.12], shin: [0.25, 0], foot: [0, 0], upperArm: [-3.35, 0.35], forearm: [0.3, 0]
            });
            // The legs stay folded under it until it is well on its way
            // over. Straightened any sooner, with its feet on the plain,
            // they stand it back up before it falls.
            pose = { ...blendPose(folded, prone, smooth((down - 0.35) / 0.65)) };
            pose.pelvis = { x: lerp(0.3, quarter, down), z: 0 };
            const slide = gait.fall.pitch * build.height * down;
            place = { x: start.x + forward[0] * slide, y: rest, z: start.z + forward[1] * slide, heading };
        }
    }

    // A walking titan's foot is already a hand's breadth into the plain (its
    // hips roll over the planted foot), so the floor starts where the titan
    // was and comes up to the plain as it falls. A fall that began by
    // lifting the whole titan clear would begin with a jump.
    const floor = Math.min(0, lowestOf(build, from.pose, start)) * (1 - e);
    const low = lowestOf(build, pose, place);
    if (low < floor) place.y += floor - low;
    return { pose, place };
}

/**
 * The titan's speed over the ground, meters a second, averaged over a step.
 * Never a free number: it is the step length over the step time.
 */
export function speedOf(build) {
    return build.step / build.stepSeconds;
}
