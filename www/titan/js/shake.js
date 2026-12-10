// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * shake.js - the weight of things, felt at the seat: how far the view is
 * jolted when a foot a house long comes down, when a blow lands on the
 * emplacement, when the ground breaks.
 *
 * ENTIRELY PURE. No THREE, no DOM, no clock. main.js adds the answer to the
 * camera after it has been aimed.
 *
 * ONE NUMBER, AND IT ONLY EVER FADES. Everything that shakes the seat adds
 * to `trauma` (0 to 1), and that drains away at a steady rate. The view is
 * moved by a power of it, so two things landing together are a harder jolt
 * and not two jolts fighting, and a small thing far off is next to nothing.
 * What moves the view is a few sines of the shake's own clock, not chance,
 * so the same run shakes the same way.
 *
 * IT DECIDES NOTHING. The gun's aim, and so where a round goes, is never
 * touched: only the camera is. At its worst the view is turned about a
 * degree for a moment, on the frame a titan's fists land on the parapet.
 *
 * NONE OF IT UNDER CALMER EFFECTS, nor for a visitor whose device asks for
 * reduced motion (PRD 16): `offsetOf` then says "no movement", whatever has
 * landed.
 */

const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** A seat at rest. */
export function createShake() {
    return { trauma: 0, t: 0 };
}

/** Add a jolt of `amount` (0 to 1). It never goes over 1. */
export function kick(shake, amount) {
    if (amount > 0) shake.trauma = clamp01(shake.trauma + amount);
    return shake.trauma;
}

/** A frame goes by: the jolt drains, and its clock moves on. */
export function stepShake(shake, dt, config) {
    if (!(dt > 0)) return;
    shake.t += dt;
    shake.trauma = Math.max(0, shake.trauma - config.decay * dt);
}

/**
 * How much of a jolt something `range` meters off is worth: all of `amount`
 * within `near` meters, and less beyond, falling away by `power`. `scale`
 * is how large the thing is against the one the numbers are for.
 */
export function joltAt(range, spec, scale = 1) {
    const share = range <= spec.near ? 1 : (spec.near / range) ** spec.power;
    return clamp01(spec.amount * scale * share);
}

/** How hard a foot `foot` meters long coming down `range` meters off jolts
 *  the seat. */
export function footJolt(range, foot, config) {
    return joltAt(range, config.footfall, foot / config.footfall.foot);
}

/** How hard a titan `height` meters tall breaking the ground `range` meters
 *  off jolts the seat. */
export function breachJolt(range, height, config) {
    return joltAt(range, config.breach, height / 100);
}

const wave = (t, a, b, c) => (Math.sin(t * a) + Math.sin(t * b + 1.3) * 0.6 + Math.sin(t * c + 2.1) * 0.4) / 2;

/**
 * How far the view is moved now: `{ pitch, yaw, roll, lift }`, radians and
 * meters, to add to the camera after it is aimed. All zero at rest, and all
 * zero with `calm`.
 */
export function offsetOf(shake, config, calm = false) {
    if (calm || !(shake.trauma > 0)) return { pitch: 0, yaw: 0, roll: 0, lift: 0 };
    const k = shake.trauma ** config.curve;
    const t = shake.t * config.rate;
    return {
        pitch: config.pitch * k * wave(t, 1, 2.3, 3.7),
        yaw: config.yaw * k * wave(t + 40, 1.3, 1.9, 4.1),
        roll: config.roll * k * wave(t + 80, 0.9, 2.7, 3.1),
        lift: config.lift * k * wave(t + 120, 1.1, 2.1, 4.3)
    };
}
