// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * footfall.js - the visitor's own steps on the walk (2026-12-24). PURE: a
 * seed in, a list of samples out, the same one every time.
 *
 * Steve, of the first ones: "The user's footsteps don't sound quite right."
 * They were three short hisses, the same three every time. Of the second:
 * "a little worse. It sounds like the user is walking in water." AND THAT IS
 * WHAT IT WAS: every crackle in it was a small ringing note, nine hundred of
 * them a second, over a swell of hush, and a cloud of small notes over a
 * hush is how a splash is made.
 *
 * SO NOTHING IN HERE RINGS. A step is this, and it is short:
 *
 *   THE THUD   a boot on packed earth: noise with everything over a couple
 *              of hundred hertz taken off, gone in a twentieth of a second.
 *   THE GRIT   what is under the sole, ground against the earth. Not a
 *              hush: it is cut into grains a thousandth of a second long,
 *              each as loud as it likes, and most of them nearly nothing.
 *   THE TICKS  a dry leaf's edge or a bit of twig, a few to a step and not
 *              hundreds. Each is a click and is over at once.
 *
 * Heel, and then the same again and less as the foot rolls onto its toe.
 *
 * NO TWO ARE ALIKE: there are `takes` of them, left and right by turns.
 * Nothing is recorded.
 */
import { seeded } from './woods.min.js';
import { RATE, loudest } from './voicebox.min.js';

/**
 * What is underfoot. `long` is how many seconds a step lasts, `roll` how long
 * after the heel the toe is (least and most) and `toe` how much of the heel it is.
 * `thud`, `grit` and `ticks` are how loud each part is against the others,
 * `low` the hertz the thud is under, `rough` the hertz the grit is over, and
 * `count` how many ticks there are at the heel and at the toe.
 *
 * THERE ARE THREE, since nobody can hear a number: `earth` is the one the
 * walk has, and the sound board (`?board`) plays all of them.
 */
export const MATERIALS = Object.freeze({
    earth: Object.freeze({ long: 0.32, roll: [0.11, 0.14], toe: 0.5, thud: 1, grit: 0.42, ticks: 0.4, low: 210, rough: 1500, count: [3, 6] }),
    leaves: Object.freeze({ long: 0.36, roll: [0.11, 0.15], toe: 0.65, thud: 0.6, grit: 0.7, ticks: 0.9, low: 190, rough: 2400, count: [9, 16] }),
    soft: Object.freeze({ long: 0.28, roll: [0.1, 0.13], toe: 0.4, thud: 1, grit: 0.16, ticks: 0.1, low: 160, rough: 1200, count: [1, 2] })
});
export const STEP = Object.freeze({ ...MATERIALS.earth, takes: 8 });

/** One step, its loudest eighth of a second at an RMS of one. `take` is
 *  which of them it is: the odd ones are the left foot's. */
export function footfall(seed, take = 0, M = STEP) {
    const random = seeded(seed + take * 7919);
    const between = (a, b) => a + (b - a) * random();
    const length = Math.ceil(M.long * RATE);
    const foot = take % 2 ? 0.92 : 1.05;
    // The heel and the toe, each `[when, how much of it, how long it lasts]`.
    const blows = [[0.002, 1, 1], [between(...M.roll), M.toe * between(0.75, 1.2), 1.5]];
    const pressing = (t, rise, fall) => blows.reduce((sum, [at, level, slow]) => {
        const u = t - at;
        return u < 0 ? sum : sum + level * Math.min(1, u / (rise * slow)) * Math.exp(-u / (fall * slow));
    }, 0);
    const [thud, grit, ticks] = [0, 1, 2].map(() => new Float32Array(length));

    // THE THUD, twice through the same filter so that nothing of it hisses.
    const k = 1 - Math.exp(-2 * Math.PI * M.low * foot / RATE);
    let [once, twice] = [0, 0];
    for (let n = 0; n < length; n++) {
        once += ((random() * 2 - 1) - once) * k;
        twice += (once - twice) * k;
        thud[n] = twice * pressing(n / RATE, 0.003, 0.022);
    }

    // THE GRIT, a grain at a time.
    const rough = Math.exp(-2 * Math.PI * M.rough / RATE);
    let [high, before, left, grain] = [0, 0, 0, 0];
    for (let n = 0; n < length; n++) {
        if (left <= 0) {
            left = Math.round(between(0.0004, 0.0021) * RATE);
            grain = random() ** 5;
        }
        left -= 1;
        const white = random() * 2 - 1;
        high = rough * (high + white - before);
        before = white;
        grit[n] = high * grain * pressing(n / RATE, 0.004, 0.026);
    }

    // THE TICKS: a handful of samples each, no two of them the same way up
    // twice running, so there is no note in one.
    blows.forEach(([at, level], i) => {
        const some = Math.round(M.count[i] * between(0.7, 1.3));
        for (let j = 0; j < some; j++) {
            const from = Math.floor((at + random() ** 1.6 * 0.085) * RATE);
            const loud = level * random() ** 2.2;
            const gone = between(1.2, 5);
            for (let n = 0; n < 24 && from + n < length; n++) ticks[from + n] += loud * (random() * 2 - 1) * Math.exp(-n / gone);
        }
    });

    const out = new Float32Array(length);
    for (const [part, share] of [[thud, M.thud], [grit, M.grit], [ticks, M.ticks]]) {
        const by = share / (loudest(part) || 1);
        for (let n = 0; n < length; n++) out[n] += part[n] * by;
    }
    const level = 1 / (loudest(out) || 1);
    const ends = RATE * 0.03;
    for (let n = 0; n < length; n++) out[n] *= level * Math.min(1, (length - 1 - n) / ends);
    return out;
}

const kindOf = (M, takes) => Object.freeze({ takes, make: (seed, take) => footfall(seed, take, M) });

/** What is made ahead of time with the cries (voicebox.js `createCries`). */
export const FOOTFALLS = Object.freeze({ footfall: kindOf(STEP, STEP.takes) });

/** And as a voice. IT IS AT THE VISITOR'S OWN FEET, so it is nowhere round
 *  them, and it is under anything of theirs that is near: standing still is
 *  how to hear them. */
const voiceOf = (cry, M) => ({
    bus: 'world', ref: 1, wet: 0.02, gap: 0.12, vary: { pitch: 0.05, level: 0.16 },
    layers: [{ cry, gain: 0.0135, at: 0, attack: 0.001, hold: M.long * 1.08, decay: 0.01 }]
});
/** ONE TOO MANY (follow.js): the same foot in the same leaves, behind them. It
 *  is out there and not at their feet, so it has a place, and it is a little
 *  over their own, or whoever stopped to listen would not be sure of it. */
export const OWN_STEP = Object.freeze({
    mine: voiceOf('footfall', STEP),
    extra: { ...voiceOf('footfall', STEP), bus: 'figures', ref: 3, wet: 0.05, layers: [{ cry: 'footfall', gain: 0.034, at: 0, attack: 0.001, hold: STEP.long * 1.08, decay: 0.01 }] }
});

/** THE OTHERS, for the sound board alone: each by the name it has there. */
export const OTHER_STEPS = Object.freeze({
    voices: Object.freeze({ mineLeaves: voiceOf('leaves', MATERIALS.leaves), mineSoft: voiceOf('soft', MATERIALS.soft) }),
    cries: Object.freeze({ leaves: kindOf(MATERIALS.leaves, 6), soft: kindOf(MATERIALS.soft, 6) })
});
