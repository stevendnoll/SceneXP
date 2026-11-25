// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * field.js - the battlefield as numbers: the fog's curve, the stages of a
 * titan's arrival, and the lanes the titans walk.
 *
 * ENTIRELY PURE. No THREE, no DOM, no clock. The rules read a titan's stage
 * from here, the view dims its glowing things from here, and a test holds
 * `visibility` to the formula three's own fog shader uses, so what the rules
 * believe is hidden is what the renderer hides.
 *
 * Positions are plain `{ x, z }` on the plain. The gun is the origin and the
 * visitor looks down -Z, so a bearing b at a distance d is
 * `(d sin b, -d cos b)`.
 */

const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** GLSL's smoothstep, which is what three's linear fog really is. */
export function smoothstep(edge0, edge1, x) {
    if (edge1 === edge0) return x < edge0 ? 0 : 1;
    const t = clamp01((x - edge0) / (edge1 - edge0));
    return t * t * (3 - 2 * t);
}

/**
 * How much of a thing at `distance` meters from the eye comes through the
 * fog: 1 is untouched, 0 is the fog's own color. The complement of three's
 * `smoothstep( fogNear, fogFar, vFogDepth )`.
 */
export function visibility(distance, fog) {
    // With the fog off, all of everything shows, at any distance.
    if (fog.on === false) return 1;
    return 1 - smoothstep(fog.near, fog.far, distance);
}

/**
 * How much of the fog's color is over a thing `distance` meters from the
 * eye and `height` meters above the airfield: 0 is none, 1 is all of it.
 * THE FOG IS A BANK. Inside it, up to its top, this is the fog's own curve,
 * the complement of `visibility`. Above it there is only haze, thinner and
 * reaching further, and never more than the bank would be at that distance.
 * Between the two it is between the two. stage.js writes the shader from
 * these same numbers, and tests/titan-field holds the two together.
 */
export function fogAt(distance, height, fog) {
    if (fog.on === false) return 0;
    const bank = smoothstep(fog.near, fog.far, distance);
    const B = fog.bank;
    const haze = Math.min(bank, B.haze.most * smoothstep(fog.near * B.haze.near, fog.far * B.haze.far, distance));
    const low = 1 - smoothstep(B.top[0], B.top[1], height);
    return haze + (bank - haze) * low;
}

/**
 * How brightly a titan's seams show at `distance`. THEIR OWN CURVE, gentler
 * than the fog's and reaching further, which is the whole of the "lights"
 * stage: for the eighty meters between `seamGone` and the fog's far edge the
 * seams are all there is to see.
 */
export function seamVisibility(distance, stages, fog = null) {
    // With the fog off there is nothing to dim them toward: an ember is
    // seen at any distance (Steve's QA, 2026-11-25: far titans were dark).
    if (fog && fog.on === false) return 1;
    return clamp01((stages.seamGone - distance) / (stages.seamGone - stages.seamFull));
}

/** The stages of an arrival, in the order they happen. */
export const STAGES = Object.freeze(['hidden', 'lights', 'silhouette', 'emerged']);

/** Which stage a titan at `distance` from the gun is in (PRD 8.3). */
export function stageAt(distance, stages) {
    if (distance <= stages.emerged) return 'emerged';
    if (distance <= stages.silhouette) return 'silhouette';
    if (distance <= stages.lights) return 'lights';
    return 'hidden';
}

/** The point at a bearing and a distance from the gun. */
export function pointAt(bearing, distance) {
    return { x: distance * Math.sin(bearing), z: -distance * Math.cos(bearing) };
}

/** The bearing of a point from the gun, positive to the right. */
export function bearingOf(point) {
    return Math.atan2(point.x, -point.z);
}

/** A point's distance from the gun, along the ground. */
export function rangeOf(point) {
    return Math.hypot(point.x, point.z);
}

/**
 * A lane, from its config entry: the straight line from its release point
 * to its standing spot, with its length and the heading a titan on it faces
 * (the angle about +Y that turns a body facing +Z to face down the lane).
 */
export function buildLane(spec, release) {
    const from = pointAt(spec.from, release);
    const to = pointAt(spec.to, spec.stand);
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const length = Math.hypot(dx, dz);
    return {
        id: spec.id,
        from,
        to,
        length,
        dir: { x: dx / length, z: dz / length },
        heading: Math.atan2(dx, dz)
    };
}

/** Every lane in the config, built. */
export function buildLanes(config) {
    return config.lanes.map((spec) => buildLane(spec, config.stages.release));
}

/** The lane with this id, or the first if there is none. */
export function laneById(lanes, id) {
    return lanes.find((lane) => lane.id === id) || lanes[0];
}

/**
 * The point `walked` meters down a lane, and `aside` meters to the left of
 * it as the titan faces (which is +X in the titan's own frame). Not clamped:
 * a foot planted half a step past the standing spot is a real place.
 */
export function lanePoint(lane, walked, aside = 0) {
    return {
        x: lane.from.x + lane.dir.x * walked + lane.dir.z * aside,
        z: lane.from.z + lane.dir.z * walked - lane.dir.x * aside
    };
}

/**
 * How far down a lane a titan is when it is `range` meters from the gun. A
 * lane closes on the gun the whole way (a test holds that), so there is one
 * answer, found by bisection. Used to pose a titan at a named distance.
 */
export function walkedAtRange(lane, range) {
    let lo = 0;
    let hi = lane.length;
    if (range >= rangeOf(lane.from)) return 0;
    if (range <= rangeOf(lane.to)) return lane.length;
    for (let i = 0; i < 48; i++) {
        const mid = (lo + hi) / 2;
        if (rangeOf(lanePoint(lane, mid)) > range) lo = mid;
        else hi = mid;
    }
    return (lo + hi) / 2;
}

/**
 * The lane ONE KIND of titan walks: the config's lane, stopped `back` meters
 * further out (a taller titan stands further off), and stretched backward
 * into the fog until it is a whole number of that kind's steps and a half.
 * A titan walks the whole steps and then closes its feet with the half, so
 * it arrives standing square on its spot and not mid-stride somewhere short
 * of it. The extra length is all beyond the release distance, where nothing
 * can be seen. `steps` is the count of whole ones.
 */
export function laneFor(spec, release, step, back = 0) {
    const base = buildLane({ ...spec, stand: spec.stand + back }, release);
    const steps = Math.max(1, Math.ceil((base.length - step / 2) / step - 1e-9));
    const length = (steps + 0.5) * step;
    return {
        ...base,
        from: { x: base.to.x - base.dir.x * length, z: base.to.z - base.dir.z * length },
        length,
        steps
    };
}

/**
 * The unit direction the gun points for a yaw (to the right) and a pitch
 * (up), both radians. The rules' own copy of stage.js `aimDirection`, since
 * the rules import nothing that draws. tests/titan-sim holds the two equal.
 */
export function aimRay(yaw, pitch) {
    const flat = Math.cos(pitch);
    return [Math.sin(yaw) * flat, Math.sin(pitch), -Math.cos(yaw) * flat];
}

/** Where a ray meets the plain, as `{ t, point }`, or null if it never does. */
export function groundAt(origin, dir) {
    if (!(dir[1] < -1e-9)) return null;
    const t = -origin[1] / dir[1];
    return { t, point: [origin[0] + dir[0] * t, 0, origin[2] + dir[2] * t] };
}
