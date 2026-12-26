// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * cabinvoices.js - what the cabin sounds like (2026-12-26). PURE: a list of
 * voices (sound.js has what a layer is), and a seed in and a list of samples
 * out. The fire in it is the bed's.
 *
 *   boards    THE VISITOR'S OWN STEP, INDOORS: a boot on planks with nothing
 *             under them. It is how they know with their eyes shut that they
 *             are out of the woods, and it is gone with the first step off the
 *             doorstep.
 *   slam      the door, with nobody near it. The blow, the wall taking it, and
 *             then the latch, which is the sound of being safe.
 *   loom      somebody goes by in front of the only light there is. Hardly a
 *             sound at all: a weight in the air, there and gone.
 *
 * Nothing here is a recording.
 */
import { seeded } from './woods.min.js';
import { RATE, loudest } from './voicebox.min.js';

/** A boot on planks: `long` seconds of it, `low` the hertz the floor gives
 *  back, which is over in a cycle or three (a floor is not a drum), and how
 *  long after the heel the `toe` is down. */
export const BOARDS = Object.freeze({ takes: 6, long: 0.3, low: [104, 186], gone: [0.03, 0.018], toe: 0.115, scuff: 0.3 });

/** One step on them, its loudest eighth of a second at an RMS of one. */
export function boardstep(seed, take = 0, M = BOARDS) {
    const random = seeded(seed + take * 7919);
    const between = (a, b) => a + (b - a) * random();
    const length = Math.ceil(M.long * RATE);
    const out = new Float32Array(length);
    // (No two planks are the same width.)
    const plank = between(0.9, 1.12);
    const blow = (when, level) => {
        const first = Math.floor(when * RATE);
        M.low.forEach((hz, i) => {
            let turn = 0;
            for (let n = first; n < length; n++) {
                const u = (n - first) / RATE;
                turn += 2 * Math.PI * hz * plank * (1 + 0.35 * Math.exp(-u / 0.008)) / RATE;
                out[n] += level * (i ? 0.5 : 1) * Math.sin(turn) * Math.min(1, u / 0.0012) * Math.exp(-u / M.gone[i]);
            }
        });
        // The heel itself, on wood.
        let slow = 0;
        for (let n = first; n < Math.min(length, first + RATE * 0.03); n++) {
            const u = (n - first) / RATE;
            slow += ((random() * 2 - 1) - slow) * 0.42;
            out[n] += level * 0.85 * slow * Math.exp(-u / 0.0042);
        }
    };
    blow(0.008, 1);
    blow(M.toe * between(0.9, 1.15), 0.38);
    // What was brought in on it, between the two.
    let grit = 0;
    for (let n = 0; n < length; n++) {
        const u = n / RATE;
        grit += ((random() * 2 - 1) - grit) * 0.3;
        const on = u > 0.02 && u < 0.2 ? Math.sin(Math.PI * (u - 0.02) / 0.18) ** 2 : 0;
        out[n] += M.scuff * on * grit * (random() < 0.3 ? 1 : 0.35) * 0.5;
    }
    const top = (loudest(out) || 1) * 4.5;
    for (let n = 0; n < length; n++) out[n] = Math.tanh(out[n] / top) * top;
    const by = 1 / (loudest(out) || 1);
    const ends = RATE * 0.03;
    for (let n = 0; n < length; n++) out[n] *= by * Math.min(1, (length - 1 - n) / ends);
    return out;
}

/** What is made ahead of time with the cries (voicebox.js `createCries`). */
export const CABIN_CRIES = Object.freeze({ boards: Object.freeze({ takes: BOARDS.takes, make: boardstep }) });

export const CABIN_VOICES = Object.freeze({
    boards: {
        bus: 'world', ref: 1, wet: 0.05, gap: 0.12, vary: { pitch: 0.05, level: 0.14 },
        layers: [{ cry: 'boards', gain: 0.021, at: 0, attack: 0.001, hold: BOARDS.long * 1.1, decay: 0.01 }]
    },
    slam: {
        bus: 'world', ref: 5, wet: 0.1, gap: 1, loud: true, vary: { pitch: 0.03, level: 0.05 },
        layers: [
            { noise: 'bandpass', hz: 1500, q: 0.7, gain: 0.05, attack: 0.001, hold: 0.008, decay: 0.03 },
            { noise: 'bandpass', hz: 420, q: 0.8, gain: 0.075, attack: 0.001, hold: 0.03, decay: 0.08 },
            { noise: 'lowpass', hz: 150, q: -3, gain: 0.12, at: 0.004, attack: 0.002, hold: 0.07, decay: 0.16 },
            // (What is on the shelf jumps.)
            { noise: 'bandpass', hz: 2600, q: 3, gain: 0.008, at: 0.07, attack: 0.001, hold: 0.004, decay: 0.02 },
            { noise: 'bandpass', hz: 3100, q: 3, gain: 0.006, at: 0.13, attack: 0.001, hold: 0.004, decay: 0.02 },
            // The latch.
            { noise: 'bandpass', hz: 1900, q: 1.6, gain: 0.026, at: 0.24, attack: 0.0008, hold: 0.004, decay: 0.014 },
            { noise: 'bandpass', hz: 1250, q: 1.6, gain: 0.03, at: 0.3, attack: 0.0008, hold: 0.004, decay: 0.018 }
        ]
    },
    loom: {
        bus: 'figures', ref: 14, wet: 0.2, gap: 2, vary: { pitch: 0.04, level: 0.05 },
        layers: [
            { noise: 'lowpass', hz: 120, q: -3, gain: 0.075, attack: 0.7, hold: 0.35, decay: 0.8 },
            { noise: 'bandpass', hz: 310, q: 1.1, gain: 0.018, attack: 0.9, hold: 0.2, decay: 0.7 }
        ]
    }
});
