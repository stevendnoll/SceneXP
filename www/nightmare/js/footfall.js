// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * footfall.js - everybody's steps on the walk (2026-12-24, and made again
 * 2026-12-26). PURE: a seed in, a list of samples out, the same one every time.
 *
 * Steve, of the first ones: "The user's footsteps don't sound quite right."
 * They were three short hisses, the same three every time. Of the second: "It
 * sounds like the user is walking in water", and every crackle in it was a
 * small ringing note. The third had nothing in it that rang, AND THEN IT BEGAN
 * TO RAIN. It was two ticks, a twentieth of a second of them, nearly all over
 * two thousand hertz: that is where rain is, and that is what a raindrop is.
 * And the figures still had the seated game's step, three puffs of hiss at the
 * same three moments, all of them the same one. (Steve, 2026-12-26: "The user's
 * footsteps and the figures' footsteps still don't sound quite right.")
 *
 * SO A STEP IS A WEIGHT COMING DOWN ON LEAVES, AND IT TAKES ITS TIME:
 *
 *   THE WEIGHT  one push on the ground, falling as it goes and over in a
 *               cycle or two, which is too short to be a note.
 *   THE GIVING  leaves and earth pressed down: the middle of the sound, where
 *               there is no rain, and where a laptop and a phone can play it.
 *   THE CRUNCH  things breaking under it, a few hundred, and NOT EVENLY: it
 *               gives, and holds, and gives again. Each is a scrap of noise, a
 *               thousandth of a second or so, the bigger ones longer and lower.
 *               Most are nearly nothing and a few are not.
 *
 * THE HEEL COMES DOWN, AND THEN THE FOOT ROLLS, which is not a second blow:
 * it is more leaves giving, without a gap and without a thud. (With one, a
 * walk was a gallop, and somebody quick had four feet.) A few leaves are
 * brushed on the way in and a few fall back after. NOTHING RINGS, and nothing
 * in it stands far over the rest (`most`), or it is a click.
 *
 * NO TWO ARE ALIKE: there are `takes` of each, left and right by turns.
 * Nothing is recorded.
 */
import { seeded } from './woods.min.js';
import { RATE, loudest } from './voicebox.min.js';

/**
 * WHOSE FEET, AND THEY CAN BE TOLD APART WITH THE LIGHT OFF.
 *   mine    boots, at a walk.
 *   her     quick and light, a brush of leaves with every one.
 *   smile   careful. The heel is set down, and then all of it leans in.
 *   blind   bare and heavy: more weight than crunch, and it drags.
 *   run     anybody, running: one blow, and what it throws up.
 *
 * `long` is how many seconds a step lasts, `heel` how much of a blow it begins
 * with, and `roll` from when to when the foot rolls, or none, with `toe` how
 * much of it that is. `slow` is how slowly the heel is over, and `press` the
 * seconds the weight takes to come on. `weight`, `giving` and `crunch` are how
 * loud each part is against the others, `low` the hertz of the weight, `middle`
 * what the giving is between, `size` how big the pieces are, `gives` how many
 * times it gives at the heel and in the roll, `grains` how many things break
 * each time, and `brush` and `settle` the few before and after.
 */
export const FEET = Object.freeze({
    mine: Object.freeze({ takes: 10, long: 0.42, heel: 1, roll: [0.04, 0.25], toe: 0.42, slow: 1.1, press: 0.019, most: 5, weight: 0.6, giving: 0.95, crunch: 0.95, low: 92, middle: [230, 760], size: 1.35, gives: [8, 8], grains: 26, brush: 7, settle: 6 }),
    her: Object.freeze({ takes: 6, long: 0.27, heel: 1, roll: [0.025, 0.12], toe: 0.35, slow: 0.8, press: 0.012, most: 5, weight: 0.3, giving: 0.7, crunch: 1, low: 125, middle: [330, 1050], size: 0.95, gives: [6, 4], grains: 20, brush: 9, settle: 7 }),
    smile: Object.freeze({ takes: 6, long: 0.44, heel: 0.6, roll: [0.03, 0.31], toe: 0.72, slow: 1, press: 0.02, most: 5.5, weight: 0.5, giving: 0.75, crunch: 1.2, low: 85, middle: [230, 720], size: 1.5, gives: [5, 14], grains: 18, brush: 2, settle: 4 }),
    blind: Object.freeze({ takes: 6, long: 0.46, heel: 1, roll: [0.07, 0.36], toe: 0.3, slow: 1.4, press: 0.02, most: 4.5, weight: 0.85, giving: 1.25, crunch: 0.75, low: 66, middle: [170, 600], size: 1.8, gives: [7, 9], grains: 22, brush: 5, settle: 6 }),
    run: Object.freeze({ takes: 8, long: 0.27, heel: 1, roll: null, toe: 0, slow: 0.95, press: 0.014, most: 5, weight: 0.75, giving: 1.05, crunch: 1, low: 88, middle: [230, 820], size: 1.25, gives: [8, 0], grains: 26, brush: 0, settle: 10 })
});
export const STEP = FEET.mine;

/** WHAT ELSE THE VISITOR COULD HAVE UNDERFOOT, since nobody can hear a number:
 *  the sound board (`?board`) plays both beside the one the walk has. */
export const MATERIALS = Object.freeze({
    earth: STEP,
    leaves: Object.freeze({ ...STEP, takes: 6, weight: 0.45, giving: 0.7, crunch: 1.3, size: 1.05, gives: [10, 11], brush: 12, settle: 10 }),
    soft: Object.freeze({ ...STEP, takes: 6, weight: 0.8, giving: 1.3, crunch: 0.45, size: 1.7, gives: [6, 5], brush: 3, settle: 3 })
});

/** One step, its loudest eighth of a second at an RMS of one. `take` is
 *  which of them it is: the odd ones are the left foot's. */
export function footfall(seed, take = 0, M = STEP) {
    const random = seeded(seed + take * 7919);
    const between = (a, b) => a + (b - a) * random();
    const { sin, exp, log, floor, min, max, round, PI } = Math;
    const length = Math.ceil(M.long * RATE);
    const foot = take % 2 ? 0.94 : 1.05;
    const down = 0.01;
    // How far on the foot's roll is, there and gone again with no edge to it.
    const [from, to] = M.roll || [0, 0];
    const share = M.toe * between(0.8, 1.2);
    const rolling = (t) => (M.roll && t > from && t < to ? share * sin(PI * (t - from) / (to - from)) : 0);
    const [weight, giving, crunch] = [0, 1, 2].map(() => new Float32Array(length));

    // THE WEIGHT, and it comes down once.
    let turn = 0;
    for (let n = floor(down * RATE) + 1; n < length; n++) {
        const u = n / RATE - down;
        turn += 2 * PI * M.low * foot * (0.62 + 0.5 * exp(-u / 0.018)) / RATE;
        weight[n] = sin(turn) * min(1, u / 0.0015) * exp(-u / (0.021 * M.slow));
    }

    // THE GIVING: noise, with what is over the middle taken off it twice, and
    // what is under it once.
    const [under, over] = M.middle.map((hz) => 1 - exp(-2 * PI * hz * foot / RATE));
    let [once, twice, deep] = [0, 0, 0];
    for (let n = 0; n < length; n++) {
        once += ((random() * 2 - 1) - once) * over;
        twice += (once - twice) * over;
        deep += (twice - deep) * under;
        const u = n / RATE - down;
        const on = u > 0 ? M.heel * min(1, u / 0.005) * exp(-u / (0.034 * M.slow)) : 0;
        // (Little of it in the roll, which is things breaking and not a hush.)
        giving[n] = (twice - deep) * (on + rolling(n / RATE) * 0.3);
    }

    // THE CRUNCH, a scrap at a time.
    const scrap = (when, level, size) => {
        const first = max(0, floor(when * RATE));
        const gone = between(6, 22) * size;
        const dull = 1 - exp(-2 * PI * between(1500, 5200) / size / RATE);
        const loud = level / Math.sqrt(dull);
        const till = min(length, first + Math.ceil(gone * 5));
        let [sound, slow] = [0, 0];
        for (let n = first; n < till; n++) {
            sound += ((random() * 2 - 1) - sound) * dull;
            slow += (sound - slow) * 0.09;
            crunch[n] += loud * (sound - slow) * exp(-(n - first) / gone);
        }
    };
    // It gives, once: a little rush of them, from `when`.
    const give = (when, level) => {
        const lasts = between(0.006, 0.016) * M.slow;
        const many = round(M.grains * between(0.6, 1.3));
        for (let k = 0; k < many; k++) {
            scrap(when - log(1 - random() * 0.98) * lasts, level * min(1, 0.09 * (1 - random()) ** -0.62), M.size * between(0.6, 1.3));
        }
    };
    const some = (count) => round(count * between(0.8, 1.25));
    for (let j = some(M.gives[0]); j > 0; j--) {
        // (Most of them soon after the foot is down, and none at once.)
        const u = -log((1 - random() * 0.97) * (1 - random() * 0.97)) * M.press * M.slow;
        give(down + u, M.heel * (0.3 + 0.7 * random() ** 1.3) * min(1.1, 0.75 + u / 0.05));
    }
    const rolls = some(M.gives[1]);
    for (let j = 0; j < rolls; j++) {
        const when = from + (to - from) * (j + random()) / rolls;
        give(when, rolling(when) * (0.5 + random() ** 1.3));
    }
    const last = M.roll ? to - 0.06 : down + 0.03;
    for (let j = 0; j < M.brush; j++) scrap(random() * 0.09, 0.1 * random() ** 1.5, M.size * 0.7);
    for (let j = 0; j < M.settle; j++) scrap(last + random() ** 1.4 * (M.long - last - 0.04), 0.16 * random() ** 1.8, M.size * 0.8);

    const out = new Float32Array(length);
    for (const [part, much] of [[weight, M.weight], [giving, M.giving], [crunch, M.crunch]]) {
        const by = much / (loudest(part) || 1);
        for (let n = 0; n < length; n++) out[n] += part[n] * by;
    }
    const top = (loudest(out) || 1) * M.most;
    for (let n = 0; n < length; n++) out[n] = Math.tanh(out[n] / top) * top;
    const level = 1 / (loudest(out) || 1);
    const ends = RATE * 0.04;
    for (let n = 0; n < length; n++) out[n] *= level * min(1, (length - 1 - n) / ends);
    return out;
}

const kindOf = (M) => Object.freeze({ takes: M.takes, make: (seed, take) => footfall(seed, take, M) });

/** What is made ahead of time with the cries (voicebox.js `createCries`): the
 *  visitor's own, and then everybody else's. */
export const FOOTFALLS = Object.freeze({ footfall: kindOf(STEP) });
export const THEIR_FEET = Object.freeze({
    feetHer: kindOf(FEET.her), feetSmile: kindOf(FEET.smile), feetBlind: kindOf(FEET.blind), feetRun: kindOf(FEET.run)
});

/** And as a voice. IT IS AT THE VISITOR'S OWN FEET, so it is nowhere round
 *  them, and it is under anything of theirs that is near: standing still is
 *  how to hear them. */
const layerOf = (cry, M, gain) => [{ cry, gain, at: 0, attack: 0.001, hold: M.long * 1.12, decay: 0.01 }];
const voiceOf = (cry, M) => ({
    bus: 'world', ref: 1, wet: 0.03, gap: 0.12, vary: { pitch: 0.06, level: 0.14 }, layers: layerOf(cry, M, 0.0205)
});
/** ONE TOO MANY (follow.js): the same foot in the same leaves, behind them. It
 *  is out there and not at their feet, so it has a place, and it is a little
 *  over their own, or whoever stopped to listen would not be sure of it. */
export const OWN_STEP = Object.freeze({
    mine: voiceOf('footfall', STEP),
    extra: { ...voiceOf('footfall', STEP), bus: 'figures', ref: 3, wet: 0.05, layers: layerOf('footfall', STEP, 0.034) }
});
/** ONE FOOT AND THEN THE OTHER, and softer the slower they go: how the
 *  visitor's own is played, for how many they have taken and their share of a
 *  whole walk's pace. `SIDE` is how far to each side of them it is heard, and
 *  `LEAST` how much of its loudness there is in one that is hardly moving. */
const [SIDE, LEAST] = [0.16, 0.65];
export const gaitOf = (steps, pace) => ({ pan: steps % 2 ? -SIDE : SIDE, level: LEAST + (1 - LEAST) * Math.max(0, Math.min(1, pace)) });

/** THEIRS. Each is as loud, near and far, as the step it had before it. */
const theirs = (cry, M, gain, more) => ({
    bus: 'figures', ref: 2, wet: 0.05, gap: 0.12, vary: { pitch: 0.08, level: 0.16 }, layers: layerOf(cry, M, gain), ...more
});
export const THEIR_STEPS = Object.freeze({
    stepHer: theirs('feetHer', FEET.her, 0.036),
    stepSmile: theirs('feetSmile', FEET.smile, 0.035),
    stepBlind: theirs('feetBlind', FEET.blind, 0.048),
    stepRun: theirs('feetRun', FEET.run, 0.038, { ref: 4, gap: 0.06, vary: { pitch: 0.1, level: 0.18 } })
});
/** The voice of a step of whoever it is (null is nobody they know), and how
 *  high a runner's is: something small, or something that is not. */
export const stepOf = (who, run) => (run && who !== 'smile' ? 'stepRun' : { her: 'stepHer', smile: 'stepSmile', blind: 'stepBlind' }[who] || 'stepHer');
export const RUNS = Object.freeze({ her: 1.08, blind: 0.86 });

/** THE OTHERS, for the sound board alone: each by the name it has there. */
export const OTHER_STEPS = Object.freeze({
    voices: Object.freeze({ mineLeaves: voiceOf('leaves', MATERIALS.leaves), mineSoft: voiceOf('soft', MATERIALS.soft) }),
    cries: Object.freeze({ leaves: kindOf(MATERIALS.leaves), soft: kindOf(MATERIALS.soft) })
});
