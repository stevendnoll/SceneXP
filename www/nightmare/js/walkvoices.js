// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * walkvoices.js - what the three on the walk sound like (2026-12-24). PURE:
 * a list of voices (sound.js has what a layer is), and which of them are
 * whose.
 *
 * Steve: "could we add some new sounds when the flashlight is shined at the
 * monster/figure? The current shrieks are good, but it could use a little
 * variety." So EACH OF THEM HAS A VOICE OF ITS OWN, and three ways to use
 * it when a light finds it, never the same one twice running. That is also
 * how a visitor learns which of them they have found without looking long:
 * hers are breath and grief, the smile's are amusement, and the one with no
 * eyes makes the noises of something finding its way by ear and nose.
 *
 * FOUND CLOSE there is a loud one as well, which is the old shriek or their
 * own, and so there is when one of them has a visitor.
 *
 * They are all made of noise, as every voice in these woods is, in bands
 * narrow enough to be nearly a voice. Nothing here is a recording.
 */

const each = (times, layers) => times.flatMap((at, i) => layers(i).map((layer) => ({ ...layer, at: at + (layer.at || 0) })));

export const VOICES = Object.freeze({
    // A DRY CLICKING IN A THROAT, which is how the one with no eyes finds
    // its way about, and how a visitor knows where it is.
    throat: {
        bus: 'figures', ref: 4, wet: 0.1, gap: 0.3, vary: { pitch: 0.12, level: 0.15 },
        layers: each([0, 0.07, 0.13, 0.18, 0.225, 0.262, 0.3, 0.35], (i) => [
            { noise: 'bandpass', hz: 1150 - i * 45, q: 4, gain: 0.05 * (1 - i * 0.07), attack: 0.0008, decay: 0.014 },
            { noise: 'bandpass', hz: 420, q: 2, gain: 0.03 * (1 - i * 0.07), attack: 0.001, decay: 0.012 }
        ])
    },
    // TEETH, tapped together.
    teeth: {
        bus: 'figures', ref: 4, wet: 0.06, gap: 0.12, vary: { pitch: 0.1, level: 0.15 },
        layers: each([0, 0.052, 0.101, 0.155, 0.2], (i) => [
            { noise: 'bandpass', hz: 3100 - (i % 2) * 500, q: 3, gain: 0.05, attack: 0.0005, decay: 0.008 }
        ])
    },

    // ---- Wet hair ----
    // A GASP, as somebody makes who has come up from under water: all of it
    // drawn in, and it stops dead, with a catch at the end.
    gasp: {
        bus: 'figures', ref: 5, wet: 0.08, gap: 1.2, pitched: true, vary: { pitch: 0.08, level: 0.1 },
        layers: [
            { noise: 'bandpass', hz: 820, to: 2300, glide: 0.4, q: 2.6, gain: 0.028, attack: 0.2, hold: 0.18, decay: 0.022 },
            { noise: 'bandpass', hz: 3400, q: 0.8, gain: 0.0148, attack: 0.24, hold: 0.14, decay: 0.02 },
            { noise: 'bandpass', hz: 1500, q: 4, gain: 0.0193, at: 0.52, attack: 0.002, decay: 0.014 }
        ]
    },
    // A MOAN, low and running down, with the breath it is made on.
    moan: {
        bus: 'figures', ref: 5, wet: 0.14, gap: 1.6, pitched: true, vary: { pitch: 0.09, level: 0.1 },
        layers: [
            { noise: 'bandpass', hz: 470, to: 330, glide: 1.0, q: 13, gain: 0.029, attack: 0.2, hold: 0.55, decay: 0.16 },
            { noise: 'bandpass', hz: 930, to: 670, glide: 1.0, q: 12, gain: 0.02, attack: 0.24, hold: 0.45, decay: 0.14 },
            { noise: 'bandpass', hz: 2300, q: 0.8, gain: 0.0059, attack: 0.25, hold: 0.4, decay: 0.2 }
        ]
    },
    // SOBS: three of them, each a fall and a breath, and no two as far apart.
    sob: {
        bus: 'figures', ref: 5, wet: 0.1, gap: 1.6, pitched: true, vary: { pitch: 0.1, level: 0.1 },
        layers: each([0, 0.3, 0.52], (i) => [
            { noise: 'bandpass', hz: 880 - i * 70, to: 560 - i * 50, glide: 0.13, q: 9, gain: 0.04 - i * 0.0064, attack: 0.02, hold: 0.07, decay: 0.035 },
            { noise: 'bandpass', hz: 2200, q: 1, gain: 0.0145, attack: 0.015, hold: 0.05, decay: 0.05 }
        ])
    },

    // ---- The smile ----
    // A GIGGLE behind the teeth: six quick puffs of it, going down.
    giggle: {
        bus: 'figures', ref: 5, wet: 0.08, gap: 1.2, pitched: true, vary: { pitch: 0.08, level: 0.1 },
        layers: each([0, 0.115, 0.225, 0.33, 0.45, 0.59], (i) => [
            { noise: 'bandpass', hz: 1500 - i * 90, to: 1180 - i * 80, glide: 0.06, q: 9, gain: 0.049 - i * 0.0044, attack: 0.008, hold: 0.02, decay: 0.02 },
            { noise: 'bandpass', hz: 2900, q: 1.6, gain: 0.0174, attack: 0.006, hold: 0.012, decay: 0.018 }
        ])
    },
    // A HUM, through a closed mouth: two notes, as if it had been asked
    // something and were pleased.
    hum: {
        bus: 'figures', ref: 5, wet: 0.1, gap: 1.6, pitched: true, vary: { pitch: 0.05, level: 0.1 },
        layers: [
            { noise: 'bandpass', hz: 560, to: 545, glide: 0.2, q: 15, gain: 0.029, attack: 0.05, hold: 0.16, decay: 0.05 },
            { noise: 'bandpass', hz: 1120, q: 12, gain: 0.0094, attack: 0.05, hold: 0.14, decay: 0.04 },
            { noise: 'bandpass', hz: 690, to: 640, glide: 0.4, q: 15, gain: 0.032, at: 0.36, attack: 0.05, hold: 0.32, decay: 0.09 },
            { noise: 'bandpass', hz: 1370, q: 12, gain: 0.01, at: 0.36, attack: 0.05, hold: 0.28, decay: 0.07 }
        ]
    },
    // A WET BREATH IN THROUGH ITS TEETH, and they meet on it.
    slurp: {
        bus: 'figures', ref: 5, wet: 0.06, gap: 1.2, vary: { pitch: 0.08, level: 0.1 },
        layers: [
            { noise: 'bandpass', hz: 3300, to: 4700, glide: 0.4, q: 2.4, gain: 0.026, attack: 0.1, hold: 0.24, decay: 0.03 },
            ...each([0.04, 0.09, 0.15, 0.2, 0.27, 0.33], (i) => [
                { noise: 'bandpass', hz: 1500 + (i % 3) * 420, q: 4, gain: 0.023, attack: 0.002, decay: 0.012 }
            ]),
            ...each([0.46, 0.52], () => [{ noise: 'bandpass', hz: 2900, q: 3, gain: 0.038, attack: 0.0005, decay: 0.009 }])
        ]
    },

    // ---- No eyes ----
    // A CROAK that runs down and stops: a throat with something in it.
    croak: {
        bus: 'figures', ref: 5, wet: 0.1, gap: 1.2, vary: { pitch: 0.1, level: 0.12 },
        layers: each([0, 0.032, 0.066, 0.102, 0.14, 0.182, 0.228, 0.28, 0.34, 0.41, 0.5, 0.62], (i) => [
            { noise: 'bandpass', hz: 560 - i * 14, q: 3, gain: 0.082 - i * 0.004, attack: 0.001, decay: 0.013 },
            { noise: 'bandpass', hz: 1400 - i * 30, q: 3, gain: 0.042 - i * 0.0021, attack: 0.001, decay: 0.009 }
        ])
    },
    // A RASP: one long breath let out through the same throat.
    rasp: {
        bus: 'figures', ref: 5, wet: 0.08, gap: 1.6, vary: { pitch: 0.08, level: 0.1 },
        layers: [
            { noise: 'bandpass', hz: 1900, to: 1300, glide: 0.9, q: 0.9, gain: 0.021, attack: 0.14, hold: 0.55, decay: 0.14 },
            ...each(Array.from({ length: 16 }, (_, i) => 0.05 + i * 0.053 + (i % 3) * 0.006), (i) => [
                { noise: 'bandpass', hz: 760 - i * 12, q: 2.4, gain: 0.049 * Math.sin(Math.PI * (i + 1.5) / 18), attack: 0.004, decay: 0.014 }
            ])
        ]
    },
    // IT SNIFFS: twice, and once more, longer. (It cannot see the light.)
    sniff: {
        bus: 'figures', ref: 5, wet: 0.05, gap: 1.4, vary: { pitch: 0.08, level: 0.1 },
        layers: [[0, 0.05], [0.21, 0.05], [0.5, 0.22]].flatMap(([at, hold]) => [
            { noise: 'bandpass', hz: 1700, to: 2600, glide: 0.1 + hold, q: 1.6, gain: 0.026, at, attack: 0.035, hold, decay: 0.018 },
            { noise: 'bandpass', hz: 780, q: 2, gain: 0.0114, at, attack: 0.03, hold, decay: 0.02 }
        ])
    },

    // ---- Loud, and meant to be (config `sound.shock`) ----
    // HERS: it begins high and comes all the way down.
    wail: {
        bus: 'figures', ref: 6, wet: 0.14, gap: 1.5, loud: true, pitched: true, vary: { pitch: 0.06, level: 0.05 },
        layers: [
            { noise: 'lowpass', hz: 190, q: -3, gain: 0.102, attack: 0.002, hold: 0.05, decay: 0.09 },
            { noise: 'bandpass', hz: 2500, to: 980, glide: 0.62, q: 10, gain: 0.102, attack: 0.012, hold: 0.5, decay: 0.12 },
            { noise: 'bandpass', hz: 3450, to: 1390, glide: 0.66, q: 10, gain: 0.068, attack: 0.016, hold: 0.46, decay: 0.12 },
            { noise: 'bandpass', hz: 3100, q: 0.7, gain: 0.026, attack: 0.01, hold: 0.4, decay: 0.1 }
        ]
    },
    // THE SMILE'S: a laugh with its mouth open.
    cackle: {
        bus: 'figures', ref: 6, wet: 0.1, gap: 1.5, loud: true, pitched: true, vary: { pitch: 0.06, level: 0.05 },
        layers: [
            { noise: 'lowpass', hz: 190, q: -3, gain: 0.113, attack: 0.002, hold: 0.03, decay: 0.08 },
            ...each([0, 0.12, 0.23, 0.335, 0.435, 0.53, 0.63], (i) => [
                { noise: 'bandpass', hz: 1250 + i * 130, to: 1750 + i * 130, glide: 0.05, q: 7, gain: 0.142, attack: 0.006, hold: 0.045, decay: 0.014 },
                { noise: 'bandpass', hz: 2650 + i * 90, q: 5, gain: 0.076, attack: 0.006, hold: 0.04, decay: 0.012 }
            ])
        ]
    },
    // AND NO EYES': a bellow, out of a mouth that takes up most of its face.
    bellow: {
        bus: 'figures', ref: 6, wet: 0.12, gap: 1.5, loud: true, pitched: true, vary: { pitch: 0.06, level: 0.05 },
        layers: [
            { noise: 'lowpass', hz: 210, q: -3, gain: 0.116, attack: 0.006, hold: 0.5, decay: 0.1 },
            { noise: 'bandpass', hz: 640, to: 430, glide: 0.65, q: 6, gain: 0.116, attack: 0.016, hold: 0.5, decay: 0.1 },
            { noise: 'bandpass', hz: 1280, to: 900, glide: 0.65, q: 6, gain: 0.089, attack: 0.02, hold: 0.48, decay: 0.1 },
            ...each(Array.from({ length: 11 }, (_, i) => 0.03 + i * 0.05), () => [
                { noise: 'bandpass', hz: 2300, q: 2, gain: 0.062, attack: 0.002, decay: 0.014 }
            ])
        ]
    }
});

/** Whose is which: `found` when a light comes onto one, `close` the loud one
 *  when it is near as well, `held` while the light stays on it, and `face`
 *  when it has a visitor. */
export const OWN = Object.freeze({
    her: { found: ['gasp', 'moan', 'sob'], close: ['sting', 'wail'], held: ['moan', 'sob', 'breath'], face: ['shriek', 'wail'] },
    smile: { found: ['giggle', 'hum', 'slurp'], close: ['sting', 'cackle'], held: [], face: ['cackle', 'shriek'] },
    blind: { found: ['croak', 'rasp', 'sniff'], close: ['sting', 'bellow'], held: ['sniff', 'rasp'], face: ['bellow', 'shriek'] }
});

/** Something that picks one of a list, and never the same twice running.
 *  `rng` is the chance in it. */
export function createPick(rng) {
    const last = new Map();
    return (list) => {
        const left = list.length > 1 ? list.filter((one) => one !== last.get(list)) : list;
        const one = left[Math.min(left.length - 1, Math.floor(rng() * left.length))];
        last.set(list, one);
        return one;
    };
}
