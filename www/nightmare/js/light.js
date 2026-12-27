// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * light.js - the rule of light (PLANNING 4): how much light reaches a point.
 * What moves only in the dark, and what moves only in the light, is decided
 * by it (walkground.js `isLit`).
 *
 * PURE. No three.js here, so the rule is tested without a browser.
 *
 * THE RULE AND THE PICTURE ARE ONE THING (PRD 5.1). A visitor has to be able
 * to see, at a glance, who has light on them. So this file computes the light
 * at a point with the SAME arithmetic the vendored three.js r186 uses to
 * shade it. Two functions are copied out of its shader (`lights_pars_begin`
 * in www/lib/three/r186/three.module.js):
 *
 *   getDistanceAttenuation( d, cutoff, decay ) =
 *       1 / max( d^decay, 0.01 ) * saturate( 1 - ( d / cutoff )^4 )^2
 *   getSpotAttenuation( coneCos, penumbraCos, angleCos ) =
 *       smoothstep( coneCos, penumbraCos, angleCos )
 *
 * and tests/nightmare-light holds these copies against that text, so an
 * upgrade of three.js that reworded either would fail the suite rather than
 * quietly part the rule from the picture.
 *
 * ONE THRESHOLD FOR EVERY SOURCE (`light.hold`). The fire, the flashlight,
 * the lanterns and the lightning all add into one number, and somebody is
 * lit when that number is at or above the threshold.
 *
 * THE FIRE'S CIRCLE IS WHAT IS DESIGNED, and the fire's intensity is solved
 * from it (`fireIntensity`), as a lantern's is from its own.
 *
 * THE BEAM COMES FROM THE HAND (`torchPlace`), not the eye, as it is drawn.
 *
 * EVERYTHING HERE HAS THE VISITOR AT THE MIDDLE OF IT, facing down the
 * negative Z axis. The walk brings a point to them before it asks
 * (walkground.js `beamOn`), and says what stands between.
 */

const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** GLSL's smoothstep. */
export function smoothstep(low, high, x) {
    const t = clamp01((x - low) / (high - low));
    return t * t * (3 - 2 * t);
}

/** three.js's `getDistanceAttenuation`: how a point light or a spotlight
 *  falls off `distance` meters away. A `cutoff` of zero is no cutoff. */
export function distanceAttenuation(distance, cutoff, decay) {
    let falloff = 1 / Math.max(distance ** decay, 0.01);
    if (cutoff > 0) falloff *= clamp01(1 - (distance / cutoff) ** 4) ** 2;
    return falloff;
}

/** three.js's `getSpotAttenuation`: full inside the soft edge, nothing
 *  outside the cone, each given as the cosine of its angle from the axis. */
export function spotAttenuation(coneCos, penumbraCos, angleCos) {
    return smoothstep(coneCos, penumbraCos, angleCos);
}

/**
 * The unit direction the view points for a yaw (to the right) and a pitch
 * (up), both radians: ahead is down the negative Z axis.
 */
export function aimDirection(yaw, pitch) {
    const flat = Math.cos(pitch);
    return { x: Math.sin(yaw) * flat, y: Math.sin(pitch), z: -Math.cos(yaw) * flat };
}

/**
 * A vector given in the view's own frame (x right, y up, -z ahead), in the
 * world's, for a yaw and a pitch: the same turn the camera makes.
 */
export function turnByAim(local, yaw, pitch) {
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const y = local.y * cp - local.z * sp;
    const z = local.y * sp + local.z * cp;
    return { x: cy * local.x - sy * z, y, z: sy * local.x + cy * z };
}

/** Where the flashlight is in the world, held in the hand, for a view. */
export function torchPlace(yaw, pitch, C) {
    const hand = turnByAim(C.torch.hand, yaw, pitch);
    return { x: hand.x, y: hand.y + C.seat.eyeHeight, z: hand.z };
}

const distance3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

// ---- The fire -----------------------------------------------------------------

/**
 * The fire's intensity, as three.js's PointLight takes it, for a fuel level
 * from 0 to 1: whatever makes the light at the edge of its circle exactly
 * the holding level. Nothing at all with no fuel.
 */
export function fireIntensity(fuel, C) {
    const F = C.fire;
    const radius = F.circle.most * clamp01(fuel) ** F.circle.curve;
    if (radius <= 0) return 0;
    // (`gain` is a hearth's, walkground.js: the same fire in a room.)
    return (F.gain || 1) * C.light.hold / distanceAttenuation(radius, F.cutoff, F.decay);
}

/** The fire's light arriving at a point ({ x, y, z }). */
export function fireAt(point, fuel, C) {
    const intensity = fireIntensity(fuel, C);
    if (intensity <= 0) return 0;
    return intensity * distanceAttenuation(distance3(point, C.fire.at), C.fire.cutoff, C.fire.decay);
}

// ---- The flashlight -------------------------------------------------------------

/**
 * A sway as a direction in the view's own frame (x right, y up, -z ahead),
 * one unit long: `sway` is `{ x, y }`, radians the beam leans to the right
 * and up off the line of sight. It is where the stage puts the
 * flashlight's target from the hand (stage.js setSway), so the beam that
 * is drawn and the beam the rule measures lean together.
 */
export function swayLocal(sway) {
    const x = Math.tan((sway && sway.x) || 0);
    const y = Math.tan((sway && sway.y) || 0);
    const length = Math.hypot(x, y, 1);
    return { x: x / length, y: y / length, z: -1 / length };
}

/** Which way the beam points for a view `{ yaw, pitch, sway }`: down the
 *  line of sight, leaned by an unsteady hand's `sway` if there is one. */
export function beamAxis(view) {
    const sway = view.sway;
    if (!sway || (!sway.x && !sway.y)) return aimDirection(view.yaw, view.pitch);
    return turnByAim(swayLocal(sway), view.yaw, view.pitch);
}

/** How far the flashlight leans off the line of sight, `{ x, y }` in radians
 *  to the right and up, to be on a thing `distance` meters straight ahead of
 *  the eye. THE BEAM IS THE HAND'S, and the hand is beside and below the eye:
 *  on anything a meter off, a beam along the line of sight passes under it. */
export function beamOnto(distance, C) {
    const H = C.torch.hand;
    const out = Math.max(0.05, distance + H.z);
    return { x: Math.atan2(-H.x, out), y: Math.atan2(-H.y, out) };
}

/** The beam's light arriving at a point, for a view `{ yaw, pitch, sway }`,
 *  with nothing in the way of it. */
export function beamAt(point, view, C) {
    const T = C.torch;
    const from = torchPlace(view.yaw, view.pitch, C);
    const axis = beamAxis(view);
    const dx = point.x - from.x;
    const dy = point.y - from.y;
    const dz = point.z - from.z;
    const distance = Math.hypot(dx, dy, dz);
    if (distance <= 0 || distance >= T.reach) return 0;
    const angleCos = (dx * axis.x + dy * axis.y + dz * axis.z) / distance;
    const spot = spotAttenuation(Math.cos(T.angle), Math.cos(T.angle * (1 - T.penumbra)), angleCos);
    if (spot <= 0) return 0;
    return T.intensity * spot * distanceAttenuation(distance, T.reach, T.decay);
}

/** One sRGB channel, 0 to 255, as a linear level, 0 to 1. */
export function toLinear(channel) {
    const v = clamp01(channel / 255);
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}
