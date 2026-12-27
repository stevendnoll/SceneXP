// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * embers.js - what comes up off the fire: where every ember is, and how
 * brightly it glows. PURE: no three.js, so it is tested without a browser.
 * emberview.js draws it.
 *
 * They rise all the time, as many as the fire is fed. Where one is depends on
 * nothing but the clock, so there is no state to keep.
 *
 * PICTURE ONLY. None of it is light by the rule, and none of it lights
 * anything: a handful of dots, far too small to be a flash.
 */

import { seeded } from './woods.min.js';

const TURN = Math.PI * 2;
const between = (pair, k) => pair[0] + (pair[1] - pair[0]) * k;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** The embers, each with its own life, path and turn. `E` is the config's
 *  `fire.embers`. */
export function emberList(E, count = E.count) {
    const random = seeded(E.seed);
    return Array.from({ length: count }, () => ({
        life: between(E.life, random()),
        rise: between(E.rise, random()),
        out: E.out * Math.sqrt(random()),
        angle: random() * TURN,
        phase: random(),
        sway: [random() * TURN, random() * TURN]
    }));
}

/**
 * Where an ember is at `t` seconds, from the fire's own middle, and how far
 * through its life it is: `{ x, y, z, age }`, `age` 0 to 1. It slows as it
 * climbs, and strays more the higher it is.
 */
export function emberAt(ember, t, E) {
    const age = (((t / ember.life + ember.phase) % 1) + 1) % 1;
    const high = 1 - (1 - age) ** 1.6;
    const stray = E.stray * age;
    return {
        x: Math.cos(ember.angle) * ember.out + Math.sin(age * 5 + ember.sway[0]) * stray,
        y: E.from + ember.rise * high,
        z: Math.sin(ember.angle) * ember.out + Math.sin(age * 4 + ember.sway[1]) * stray,
        age
    };
}

/**
 * How brightly the `i`th of `count` embers glows, 0 to 1: up quickly, and
 * down all the way to nothing by the end of its life, and only if the fire
 * has that many in it (`fuel`).
 */
export function emberGlow(age, i, count, fuel) {
    // Fewer as the fire burns down, the last one to go fading out.
    const has = clamp01(clamp01(fuel) ** 0.7 * (count + 1) - i);
    return has * Math.min(1, age * 8) * (1 - age) ** 1.4;
}

/** How hot something is at `age` through its life, as three shares of the
 *  three `colors`: new, older, nearly gone. */
export function heatOf(age) {
    const k = clamp01(age) * 2;
    return k < 1 ? [1 - k, k, 0] : [0, 2 - k, k - 1];
}

// ---- A dot ------------------------------------------------------------------------

/** How many pixels across a point's picture is. */
export const DISC_SIDE = 16;

/**
 * A point's picture, as `DISC_SIDE` squared RGBA bytes: a soft round dot,
 * white at its middle and black at its rim. three.js draws a point as a
 * square, and added to the frame a black rim adds nothing, so this is what
 * makes a mote round.
 */
export function discPixels() {
    const side = DISC_SIDE;
    const data = new Uint8Array(side * side * 4);
    for (let y = 0; y < side; y++) {
        for (let x = 0; x < side; x++) {
            const out = Math.hypot(x + 0.5 - side / 2, y + 0.5 - side / 2) / (side / 2);
            const v = Math.round(255 * Math.max(0, 1 - out) ** 1.5);
            const o = (y * side + x) * 4;
            data[o] = v;
            data[o + 1] = v;
            data[o + 2] = v;
            data[o + 3] = 255;
        }
    }
    return data;
}
