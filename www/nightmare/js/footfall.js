// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * footfall.js - the visitor's own steps on the walk (2026-12-24). PURE: a
 * seed in, a list of samples out, the same one every time.
 *
 * Steve: "The user's footsteps don't sound quite right." They were a figure's
 * step turned down: three short hisses a twentieth of a second apart, the
 * same three every time, nearly three times a second. That is a shaker. A
 * boot coming down in dry leaves is this, in this order:
 *
 *   THE HEEL    a soft weight on earth, felt more than heard.
 *   THE CRUSH   leaves giving way under it, for as long as it is going down.
 *   THE CRACKLE a hundred or so separate little breaks, each its own size
 *               and pitch, most of them tiny and a few not, thick while the
 *               weight is moving and thin after.
 *   THE TOE     and then all of it again, less, as the foot rolls and
 *               pushes off, most of a fifth of a second later.
 *
 * NO TWO ARE ALIKE: there are `takes` of them, left and right by turns, and
 * one of them has a twig in it. Nothing is recorded.
 */
import { seeded } from './woods.min.js';
import { RATE, loudest } from './voicebox.min.js';

/**
 * `long` is how many seconds one lasts, `roll` how long after the heel the
 * toe is (least and most) and `toe` how much of the heel it is. `crackle` is
 * how many breaks a second there are at the most, and `pitch` how high they
 * are. `mix` is the loudness of each part against the others.
 */
export const STEP = Object.freeze({
    long: 0.56, roll: [0.15, 0.2], toe: 0.6, crackle: 900, pitch: [1100, 5600],
    mix: { weight: 0.7, crush: 0.7, crackle: 1 }, takes: 8
});

/** How hard the foot is pressing, `t` seconds in. */
function pressing(t, roll, toe) {
    const push = (from, rise, fall) => {
        const u = t - from;
        if (u < 0) return 0;
        return u < rise ? u / rise : Math.exp(-(u - rise) / fall);
    };
    return push(0, 0.014, 0.036) + toe * push(roll, 0.045, 0.05);
}

/** One step, its loudest eighth of a second at an RMS of one. `take` is
 *  which of them it is: the odd ones are the left foot's. */
export function footfall(seed, take = 0, S = STEP) {
    const random = seeded(seed + take * 7919);
    const between = (a, b) => a + (b - a) * random();
    const length = Math.ceil(S.long * RATE);
    const roll = between(...S.roll);
    const toe = S.toe * between(0.75, 1.2);
    const foot = take % 2 ? 0.93 : 1.04;
    const [weight, crush, crackle] = [0, 1, 2].map(() => new Float32Array(length));

    // THE WEIGHT: two soft blows on earth, each a little lower as it goes.
    for (const [at, level] of [[0, 1], [roll + 0.02, 0.3 * toe]]) {
        const hz = between(92, 112) * foot;
        let turn = 0;
        for (let n = Math.floor(at * RATE); n < length; n++) {
            const u = n / RATE - at;
            turn += hz * (0.62 + 0.38 * Math.exp(-u / 0.03)) / RATE;
            weight[n] += level * Math.sin(turn * Math.PI * 2) * Math.min(1, u / 0.004) * Math.exp(-u / 0.034);
        }
    }

    // THE CRUSH: a broad hush, with neither end of it sharp.
    let [low, lower, high] = [0, 0, 0];
    for (let n = 0; n < length; n++) {
        const white = random() * 2 - 1;
        low += (white - low) * 0.52;
        lower += (low - lower) * 0.52;
        high += (lower - high) * 0.065;
        crush[n] = (lower - high) * pressing(n / RATE, roll, toe);
    }

    // THE CRACKLE: each break rings for a thousandth of a second or two.
    const snap = (at, hz, ring, level) => {
        const from = Math.floor(at * RATE);
        const phase = random() * Math.PI * 2;
        const last = Math.min(length, from + Math.ceil(ring * 7 * RATE));
        for (let n = from; n < last; n++) crackle[n] += level * Math.sin(phase + 2 * Math.PI * hz * (n - from) / RATE) * Math.exp(-(n - from) / (ring * RATE));
    };
    for (let t = 0; t < S.long - 0.03;) {
        // (Leaves go on settling when the foot has stopped.)
        const press = Math.min(1, pressing(t, roll, toe) + 0.045 * Math.exp(-t / 0.2));
        t += -Math.log(1 - random() * 0.999) / (S.crackle * Math.max(0.02, press));
        if (t >= S.long - 0.03) break;
        const size = Math.min(6, (1 - random()) ** -0.62);
        // A big one is lower, and rings longer.
        const hz = S.pitch[0] * (S.pitch[1] / S.pitch[0]) ** (random() ** (0.7 + size * 0.12)) * foot;
        snap(t, hz, between(0.0005, 0.0013) * (1 + size * 0.22), size * (0.35 + 0.65 * press));
    }
    if (take === S.takes - 3) {
        // (As the weight goes onto the toe, which is when one goes.)
        snap(roll + 0.03, 1350, 0.005, 9);
        snap(roll + 0.034, 2450, 0.0025, 7);
    }

    const out = new Float32Array(length);
    for (const [part, share] of [[weight, S.mix.weight], [crush, S.mix.crush], [crackle, S.mix.crackle]]) {
        const k = share / (loudest(part) || 1);
        for (let n = 0; n < length; n++) out[n] += part[n] * k;
    }
    const level = 1 / (loudest(out) || 1);
    const ends = RATE * 0.02;
    for (let n = 0; n < length; n++) out[n] *= level * Math.min(1, (length - 1 - n) / ends);
    return out;
}

/** What is made ahead of time with the cries (voicebox.js `createCries`). */
export const FOOTFALLS = Object.freeze({ footfall: Object.freeze({ takes: STEP.takes, make: footfall }) });

/** And as a voice. IT IS AT THE VISITOR'S OWN FEET, so it is nowhere round
 *  them, and it is under anything of theirs that is near: standing still is
 *  how to hear them. */
export const OWN_STEP = Object.freeze({
    mine: {
        bus: 'world', ref: 1, wet: 0.03, gap: 0.12, vary: { pitch: 0.05, level: 0.14 },
        layers: [{ cry: 'footfall', gain: 0.0115, at: 0, attack: 0.001, hold: STEP.long * 1.08, decay: 0.01 }]
    }
});
