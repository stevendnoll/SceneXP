// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * weathervoices.js - what the weather on the walk sounds like (2026-12-25).
 * PURE: a list of voices (sound.js has what a layer is), and a seed in and a
 * list of samples out. The wind and the rain themselves are the bed's
 * (config `sound.bed`), and far thunder is the game's own (`thunder`).
 *
 *   skitter   DRY LEAVES, BLOWN OVER THE GROUND. It is the sound of small
 *             quick feet, which is what it is for. So it is only made when
 *             there is nobody about whose feet are to be listened for
 *             (walkplay.js), and it goes by with the wind.
 *   clap      THUNDER THAT IS OVERHEAD. It is meant to make somebody jump,
 *             and is still well under a scream.
 *
 * Nothing here is a recording.
 */
import { seeded } from './woods.min.js';
import { RATE, loudest } from './voicebox.min.js';

/** THE RAIN IS HEAVIER THAN THE CAMP'S WAS: a step is under it from `hides`
 *  meters off, and that is half as far (tests/nightmare-sound). */
export const HEAVY = Object.freeze({ full: 0.0146, hides: 4 });

/** AND WHAT HAS TO BE HEARD OVER IT, since it stops for nobody: how much is
 *  added to the level of each in the hardest of the rain, and less of that the
 *  less it rains. (As an ear has it her breath is never less than six decibels
 *  over the rain and the wind together from where she stops for it, nor a finger
 *  on the flashlight less than five. As they were, both would have been under
 *  them: tests/nightmare-sound.) */
export const OVER = Object.freeze({ breath: 2.4, nail: 2.2 });
export const overRain = (voice, rain) => 1 + OVER[voice] * rain;

const LONG = 1.25;
const TAKES = 5;

/** A gust's leaves going over the ground: hundreds of dry edges, each a click
 *  and over at once (footfall.js: "nothing in here rings"), IN LITTLE RUSHES,
 *  since they go a hand's width and lie down and go again. */
export function skitter(seed, take = 0) {
    const random = seeded(seed + take * 7919);
    const between = (a, b) => a + (b - a) * random();
    const length = Math.ceil(LONG * RATE);
    const out = new Float32Array(length);
    let at = 0.03;
    while (at < LONG - 0.15) {
        const rush = between(0.05, 0.16);
        const loud = Math.sin(Math.PI * Math.min(1, at / LONG)) * between(0.5, 1);
        const some = Math.round(rush * between(90, 170));
        for (let j = 0; j < some; j++) {
            const from = Math.floor((at + random() * rush) * RATE);
            const level = loud * random() ** 2.4;
            const gone = between(1.5, 8);
            for (let n = 0; n < 36 && from + n < length; n++) out[from + n] += level * (random() * 2 - 1) * Math.exp(-n / gone);
        }
        at += rush + between(0.015, 0.09);
    }
    const by = 1 / (loudest(out) || 1);
    for (let n = 0; n < length; n++) out[n] *= by;
    return out;
}

/** What is made ahead of time with the cries (voicebox.js `createCries`). */
export const WEATHER_CRIES = Object.freeze({ skitter: Object.freeze({ takes: TAKES, make: skitter }) });

export const WEATHER_VOICES = Object.freeze({
    skitter: {
        bus: 'world', ref: 3, wet: 0.05, gap: 0.2, vary: { pitch: 0.14, level: 0.2 },
        layers: [{ cry: 'skitter', gain: 0.0125, at: 0, attack: 0.002, hold: LONG * 1.15, decay: 0.01 }]
    },
    // The air tearing, the blow, and what rolls away from it.
    clap: {
        bus: 'world', ref: 32, wet: 0.2, gap: 1, loud: true, vary: { pitch: 0.08, level: 0.08 },
        layers: [
            { noise: 'bandpass', hz: 2400, q: 0.6, gain: 0.034, attack: 0.002, hold: 0.05, decay: 0.09 },
            { noise: 'bandpass', hz: 900, q: 0.6, gain: 0.056, at: 0.012, attack: 0.003, hold: 0.12, decay: 0.22 },
            { noise: 'lowpass', hz: 170, q: -3, gain: 0.09, at: 0.02, attack: 0.012, hold: 0.3, decay: 0.45 },
            { noise: 'bandpass', hz: 620, q: 0.7, gain: 0.02, at: 0.42, attack: 0.05, hold: 0.1, decay: 0.3 },
            { noise: 'lowpass', hz: 110, q: -3, gain: 0.06, at: 0.8, attack: 0.25, hold: 0.4, decay: 0.6 }
        ]
    }
});
