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
 * FOUND CLOSE there is a loud one as well, and so there is when one of them
 * has a visitor. The loud ones were two each, and one of the two was the old
 * shriek, the same for all three. Steve, 2026-12-25: "the game seems to
 * re-use the same shriek whenever I shine the light on one of the figures."
 * It did: a list of two that never repeats itself is two sounds taking
 * turns, some nine times a walk, and nearly all of them hers. SO THE LOUD
 * ONES ARE THEIR OWN, she has the most of them, and nothing is heard again
 * until the rest of its list has been (`createPick`).
 *
 * THE FIRST ROUND OF THEM WAS HISS, and Steve: "still aren't quite scary
 * enough." So most of them are cries now, out of a throat (voicebox.js):
 * something with cords and a mouth and a body of its own size, and all
 * three are a little wrong. Hers breaks. The smile's is a child's, and
 * keeps time too well. The other's is too big. The clicks, the sniffs and
 * the wet teeth are noise still, because that is what those are.
 *
 * AND ONCE OR TWICE A WALK SHE SAYS NOTHING (`createAnswer`, 2026-12-25):
 * everything out there stops, and she looks at them, and then the light goes
 * and she screams.
 *
 * Nothing here is a recording.
 */

const each = (times, layers) => times.flatMap((at, i) => layers(i).map((layer) => ({ ...layer, at: at + (layer.at || 0) })));

/** Notes one after another, each `[at, hertz, seconds, how loud]`, each a
 *  little fall with a breath before it: what laughing is, and sobbing. */
function notes(list, { fall = 0.86, breath = 0.5, before = 0.05 } = {}) {
    const [pitch, voice, air] = [[], [[0, 0]], [[0, 0]]];
    for (const [at, hz, long, loud] of list) {
        pitch.push([at, hz], [at + long, hz * fall]);
        voice.push([at, 0], [at + long * 0.22, loud], [at + long * 0.6, loud * 0.75], [at + long, 0]);
        air.push([Math.max(0.001, at - before), 0], [at, breath * loud], [at + long * 0.5, breath * loud * 0.3], [at + long + 0.03, 0]);
    }
    return { pitch, voice, breath: air };
}

/** THE CRIES (voicebox.js `sing` has what each number is). */
export const CRIES = Object.freeze({
    // ---- Wet hair: a woman, and her voice breaks ----
    // Air dragged in over cords that catch on it, and it stops dead.
    gasp: {
        long: 0.95, pitch: [[0, 420], [0.3, 610], [0.62, 980], [0.7, 1050]], mouth: [[0, 'x'], [0.25, 'a'], [0.7, 'e']],
        voice: [[0, 0], [0.12, 0.35], [0.4, 0.75], [0.66, 1], [0.7, 0], [0.8, 0], [0.82, 0.4], [0.86, 0]],
        breath: [[0, 0], [0.1, 0.8], [0.6, 1.3], [0.69, 1], [0.71, 0]], hiss: [[0, 0], [0.3, 0.05], [0.66, 0.12], [0.7, 0]],
        ragged: 0.07, uneven: 0.6, split: 0.4, open: 0.7, sway: [9, 0.05], drive: 0.6
    },
    // Two of her, not quite on the same note, and it runs down until it is
    // only the cords knocking.
    moan: {
        long: 2.3, pitch: [[0, 262], [0.35, 349], [0.9, 311], [1.5, 220], [1.9, 150], [2.2, 62]], mouth: [[0, 'm'], [0.3, 'o'], [1.1, 'a'], [1.7, 'u'], [2.2, 'x']],
        voice: [[0, 0], [0.25, 0.7], [0.8, 1], [1.5, 0.8], [2.1, 0.7], [2.3, 0]], breath: [[0, 0.1], [0.8, 0.5], [2.2, 0.3], [2.3, 0]],
        ragged: 0.02, uneven: 0.25, split: 0.12, open: 0.66, sway: [5.4, 0.028], drive: 0.5,
        with: [{ ratio: 1.058, late: 0.06, level: 0.75 }]
    },
    // Sobbing, with a breath snatched between, and it jumps where it breaks.
    sob: {
        long: 2.05, mouth: [[0, 'a'], [0.5, 'e'], [0.95, 'a'], [1.6, 'x'], [2, 'o']],
        ...notes([[0.04, 520, 0.24, 0.8], [0.36, 455, 0.17, 0.7], [0.6, 880, 0.09, 0.45], [0.72, 610, 0.3, 1], [1.12, 1180, 0.13, 0.32], [1.33, 470, 0.5, 0.85]], { fall: 0.68, breath: 1.1 }),
        ragged: 0.035, uneven: 0.4, split: 0.3, open: 0.68, sway: [11, 0.045], drive: 0.7
    },
    // WHISPERING, three of her at once and nothing that can be made out.
    whisper: {
        long: 2.2, pitch: [[0, 200]], voice: [[0, 0]],
        mouth: [[0, 'i'], [0.14, 'x'], [0.27, 'a'], [0.4, 'u'], [0.55, 'e'], [0.7, 'i'], [0.86, 'a'], [1, 'o'], [1.16, 'e'], [1.3, 'u'], [1.5, 'a'], [1.75, 'i'], [2, 'x']],
        breath: [[0, 0], [0.06, 2.4], [0.13, 0.2], [0.2, 2.8], [0.33, 0.5], [0.4, 2.2], [0.5, 0.1], [0.58, 3], [0.69, 0.4], [0.8, 2.6], [0.93, 0.2], [1.02, 2.4], [1.12, 0.3], [1.22, 3], [1.36, 0.2], [1.5, 3.2], [1.8, 1.6], [2.2, 0]],
        hiss: [[0, 0.3], [0.05, 0], [0.13, 0.32], [0.19, 0], [0.47, 0], [0.51, 0.4], [0.57, 0], [0.9, 0], [0.94, 0.34], [1, 0], [1.32, 0], [1.38, 0.42], [1.47, 0], [2.2, 0]],
        drive: 0.6, with: [{ late: 0.17, level: 0.8, size: 0.94 }, { late: 0.31, level: 0.6, size: 1.1 }]
    },

    // ---- The smile: a child, laughing at nothing, in perfect time ----
    giggle: {
        long: 1.95, size: 0.82, mouth: [[0, 'i'], [0.5, 'e'], [1.2, 'i'], [1.6, 'e']],
        ...notes([[0.03, 640, 0.13, 0.7], [0.23, 700, 0.13, 0.9], [0.43, 660, 0.13, 1], [0.63, 610, 0.13, 0.9], [0.83, 560, 0.13, 0.8], [1.03, 520, 0.14, 0.7], [1.42, 990, 0.34, 0.4]], { fall: 0.8, breath: 0.9 }),
        ragged: 0.012, uneven: 0.15, open: 0.62, sway: [7, 0.012], drive: 0.6
    },
    // FOUR NOTES OF SOMETHING SUNG TO CHILDREN, through a shut mouth, and
    // the last one goes flat and stays there. (A round of our own.)
    hum: {
        long: 2.7, size: 0.86, mouth: [[0, 'm'], [1.9, 'm'], [2.4, 'u'], [2.7, 'm']],
        pitch: [[0, 587], [0.46, 587], [0.5, 698], [0.96, 698], [1, 554], [1.46, 554], [1.52, 587], [1.8, 582], [2.6, 494]],
        voice: [[0, 0], [0.07, 0.9], [0.4, 0.7], [0.48, 0.3], [0.56, 1], [0.9, 0.7], [0.98, 0.3], [1.06, 0.9], [1.42, 0.7], [1.5, 0.3], [1.6, 1], [2.3, 0.8], [2.7, 0]],
        breath: [[0, 0.12], [2.7, 0.2]], ragged: 0.006, uneven: 0.08, open: 0.7, sway: [5, 0.008], drive: 0.4,
        with: [{ ratio: 0.5, late: 0.03, size: 1.5, level: 0.3 }]
    },

    // ---- No eyes: too big, and it does not use its voice much ----
    // A DEATH RATTLE. The cords fall open one at a time, and each is heard.
    croak: {
        long: 2.3, size: 1.22, pitch: [[0, 46], [0.5, 34], [1.2, 27], [1.8, 19], [2.3, 11]], mouth: [[0, 'x'], [0.6, 'a'], [1.5, 'o'], [2.2, 'a']],
        voice: [[0, 0], [0.06, 0.9], [0.7, 1], [1.7, 0.95], [2.2, 0.7], [2.3, 0]], breath: [[0, 0.1], [0.8, 0.9], [2.1, 0.7], [2.3, 0]],
        ragged: 0.34, uneven: 0.55, split: 0.3, open: 0.22, sway: [3, 0.05], drive: 1.1
    },
    // THE SAME THROAT BREATHING IN, and it growls on the way.
    rasp: {
        long: 1.75, size: 1.18, pitch: [[0, 52], [0.8, 74], [1.5, 118]], mouth: [[0, 'u'], [0.7, 'x'], [1.6, 'a']],
        voice: [[0, 0], [0.3, 0.5], [1.2, 0.9], [1.58, 1], [1.66, 0]], breath: [[0, 0], [0.25, 0.7], [1.3, 0.8], [1.6, 0.6], [1.7, 0]],
        ragged: 0.13, uneven: 0.5, split: 0.5, open: 0.34, rough: [31, 0.45], drive: 1
    },
    // What it says when it has finished smelling the air.
    grunt: {
        long: 0.62, size: 1.25, pitch: [[0, 78], [0.2, 92], [0.6, 40]], mouth: [[0, 'm'], [0.2, 'o'], [0.6, 'm']],
        voice: [[0, 0], [0.08, 1], [0.35, 0.8], [0.6, 0]], breath: [[0, 0.4], [0.6, 0.2]],
        ragged: 0.12, uneven: 0.5, split: 0.35, open: 0.4, drive: 1.2
    },

    // ---- Loud, and meant to be ----
    // HERS: up from nothing until it cannot hold, and it does not stop there.
    wail: {
        long: 1.75, pitch: [[0, 390], [0.12, 830], [0.4, 1240], [0.75, 1130], [0.8, 1480], [1.15, 1190], [1.6, 540]], mouth: [[0, 'e'], [0.15, 'a'], [1.2, 'a'], [1.7, 'o']],
        voice: [[0, 0], [0.04, 0.9], [0.3, 1], [1.25, 0.95], [1.75, 0]], breath: [[0, 0.3], [0.4, 0.45], [1.75, 0.3]],
        ragged: 0.045, uneven: 0.4, split: 0.42, open: 0.5, sway: [8, 0.035], rough: [74, 0.62], drive: 2.2,
        with: [{ ratio: 1.06, late: 0.02, level: 0.7 }, { ratio: 0.5, late: 0, size: 1.15, level: 0.5 }]
    },
    // GRIEF, from the top of her voice all the way down to the bottom of it.
    howl: {
        long: 2.05, pitch: [[0, 1010], [0.07, 1330], [0.45, 1080], [0.5, 1290], [0.95, 800], [1.4, 430], [1.75, 230], [2.05, 120]], mouth: [[0, 'a'], [0.6, 'a'], [1.1, 'o'], [1.8, 'u'], [2.05, 'x']],
        voice: [[0, 0], [0.015, 1], [0.8, 1], [1.5, 0.8], [1.95, 0.6], [2.05, 0]], breath: [[0, 0.2], [1, 0.5], [2.05, 0.6]],
        ragged: 0.06, uneven: 0.45, split: 0.5, open: 0.52, sway: [5, 0.05], rough: [46, 0.55], drive: 2,
        with: [{ ratio: 0.943, late: 0.05, level: 0.75 }]
    },
    // A SCREAM BREATHED IN, which is not a thing people do. It goes up, and
    // it is cut off at the top.
    drawn: {
        long: 1.3, pitch: [[0, 310], [0.35, 520], [0.8, 1050], [1.1, 1720], [1.22, 1950]], mouth: [[0, 'x'], [0.4, 'u'], [0.8, 'e'], [1.2, 'i']],
        voice: [[0, 0], [0.1, 0.45], [0.7, 0.8], [1.2, 1], [1.23, 0], [1.3, 0]], breath: [[0, 0], [0.08, 1.5], [0.8, 1.7], [1.2, 1.2], [1.23, 0]],
        hiss: [[0, 0], [0.5, 0.08], [1.2, 0.2], [1.23, 0]],
        ragged: 0.09, uneven: 0.6, split: 0.35, open: 0.6, sway: [13, 0.04], rough: [118, 0.6], drive: 1.8
    },
    // THE SAME BREATH BROKEN IN PIECES: three that do not come out, and one
    // that does.
    broken: {
        long: 1.75, mouth: [[0, 'e'], [0.3, 'a'], [0.8, 'a'], [1.7, 'e']],
        ...notes([[0.02, 760, 0.11, 0.85], [0.21, 910, 0.1, 0.9], [0.38, 840, 0.15, 1], [0.68, 1610, 1, 1]], { fall: 0.62, breath: 0.8 }),
        ragged: 0.07, uneven: 0.5, split: 0.55, open: 0.48, sway: [10, 0.06], rough: [62, 0.6], drive: 2.3,
        with: [{ ratio: 1.5, late: 0.01, level: 0.35 }]
    },
    // THE SMILE'S: the same laugh with its mouth open, each one higher, and
    // the last is not a laugh.
    cackle: {
        long: 1.75, size: 0.84, mouth: [[0, 'e'], [0.7, 'a'], [1.7, 'a']],
        pitch: [[0, 560], [0.1, 480], [0.12, 620], [0.22, 530], [0.24, 700], [0.33, 600], [0.35, 800], [0.43, 690], [0.45, 930], [0.53, 800], [0.56, 1050], [0.8, 1420], [1.3, 1320], [1.7, 760]],
        voice: [[0, 0], [0.02, 1], [0.08, 0.7], [0.11, 0.05], [0.13, 1], [0.2, 0.7], [0.23, 0.05], [0.25, 1], [0.31, 0.7], [0.34, 0.05], [0.36, 1], [0.41, 0.7], [0.44, 0.05], [0.46, 1], [0.51, 0.7], [0.54, 0.1], [0.6, 1], [1.35, 1], [1.75, 0]],
        breath: [[0, 0.8], [0.6, 0.8], [1.75, 0.5]], ragged: 0.03, uneven: 0.3, split: 0.3, open: 0.5, rough: [92, 0.5], drive: 2,
        with: [{ ratio: 0.944, late: 0.01, level: 0.7 }]
    },
    // DELIGHT: a child who has been found at hide and seek.
    squeal: {
        long: 1.35, size: 0.78, pitch: [[0, 880], [0.1, 1540], [0.5, 1820], [0.95, 1690], [1.05, 2050], [1.3, 1450]], mouth: [[0, 'e'], [0.15, 'i'], [0.9, 'i'], [1.3, 'e']],
        voice: [[0, 0], [0.03, 1], [1.1, 0.95], [1.35, 0]], breath: [[0, 0.3], [0.6, 0.35], [1.35, 0.4]],
        ragged: 0.015, uneven: 0.2, split: 0.12, open: 0.55, sway: [14, 0.06], rough: [132, 0.5], drive: 1.7,
        with: [{ ratio: 1.03, late: 0.015, level: 0.6 }]
    },
    // IT DOES HER SCREAM, not very well, and it thinks that is funny.
    mimic: {
        long: 1.8, size: 0.85, mouth: [[0, 'e'], [0.15, 'a'], [0.85, 'a'], [1, 'i'], [1.7, 'e']],
        pitch: [[0, 390], [0.12, 830], [0.4, 1190], [0.7, 1130], [0.85, 640], [0.98, 760], [1.12, 660], [1.16, 800], [1.3, 690], [1.34, 850], [1.48, 730], [1.52, 900], [1.72, 600]],
        voice: [[0, 0], [0.05, 0.9], [0.3, 1], [0.72, 1], [0.86, 0], [0.96, 0], [1, 0.95], [1.1, 0.4], [1.14, 0], [1.18, 1], [1.28, 0.4], [1.32, 0], [1.36, 1], [1.46, 0.4], [1.5, 0], [1.54, 0.9], [1.8, 0]],
        breath: [[0, 0.3], [0.7, 0.3], [0.9, 1.1], [1.8, 0.6]], ragged: 0.02, uneven: 0.25, split: 0.2, open: 0.54, sway: [8, 0.02], rough: [84, 0.45], drive: 1.8,
        with: [{ ratio: 0.53, late: 0.02, size: 1.5, level: 0.4 }]
    },
    // AND NO EYES': a bellow, out of a mouth that takes up most of its face.
    bellow: {
        long: 1.85, size: 1.32, pitch: [[0, 88], [0.18, 172], [0.7, 150], [1.3, 104], [1.8, 58]], mouth: [[0, 'o'], [0.14, 'a'], [1.2, 'a'], [1.8, 'o']],
        voice: [[0, 0], [0.04, 1], [1.4, 1], [1.85, 0]], breath: [[0, 0.3], [0.8, 0.4], [1.85, 0.3]],
        ragged: 0.035, uneven: 0.3, split: 0.55, open: 0.36, sway: [6, 0.03], rough: [34, 0.5], drive: 1.5,
        with: [{ ratio: 1.51, late: 0.02, size: 0.8, level: 0.55 }]
    },
    // SOMETHING COMING UP: two heaves at it, and then it is out.
    retch: {
        long: 1.8, size: 1.28, mouth: [[0, 'u'], [0.3, 'x'], [0.75, 'o'], [0.95, 'a'], [1.7, 'x']],
        ...notes([[0.03, 74, 0.24, 0.8], [0.37, 92, 0.24, 0.9], [0.74, 236, 1.02, 1]], { fall: 0.42, breath: 1.3 }),
        ragged: 0.12, uneven: 0.5, split: 0.6, open: 0.32, sway: [7, 0.06], rough: [41, 0.6], drive: 1.7,
        with: [{ ratio: 0.5, late: 0.03, size: 1.2, level: 0.6 }]
    }
});

/** A cry, as a layer: all of it, whatever length the take of it is. */
const cried = (name, gain, at = 0) => {
    const cry = CRIES[name];
    const late = Math.max(0, ...(cry.with || []).map((one) => one.late));
    return { cry: name, gain, at, attack: 0.002, hold: cry.long * 1.12 + late, decay: 0.01 };
};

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
    // A FINGER, LANDING ON THE FLASHLIGHT (follow.js): a nail on the glass,
    // and the tube it is in.
    nail: {
        bus: 'world', ref: 1, wet: 0, gap: 0.05, vary: { pitch: 0.05, level: 0.1 },
        layers: [
            { noise: 'bandpass', hz: 3500, q: 5, gain: 0.034, attack: 0.0004, decay: 0.006 },
            { noise: 'bandpass', hz: 1180, q: 9, gain: 0.02, attack: 0.0008, decay: 0.026 }
        ]
    },
    // TEETH, tapped together.
    teeth: {
        bus: 'figures', ref: 4, wet: 0.06, gap: 0.12, vary: { pitch: 0.1, level: 0.15 },
        layers: each([0, 0.052, 0.101, 0.155, 0.2], (i) => [
            { noise: 'bandpass', hz: 3100 - (i % 2) * 500, q: 3, gain: 0.05, attack: 0.0005, decay: 0.008 }
        ])
    },

    // ---- Wet hair ----
    gasp: { bus: 'figures', ref: 5, wet: 0.08, gap: 1.2, pitched: true, vary: { pitch: 0.04, level: 0.1 }, layers: [cried('gasp', 0.036)] },
    moan: { bus: 'figures', ref: 5, wet: 0.14, gap: 1.6, pitched: true, vary: { pitch: 0.04, level: 0.1 }, layers: [cried('moan', 0.035)] },
    sob: { bus: 'figures', ref: 5, wet: 0.1, gap: 1.6, pitched: true, vary: { pitch: 0.04, level: 0.1 }, layers: [cried('sob', 0.034)] },
    whisper: { bus: 'figures', ref: 5, wet: 0.04, gap: 1.6, vary: { pitch: 0.05, level: 0.1 }, layers: [cried('whisper', 0.033)] },

    // ---- The smile ----
    giggle: { bus: 'figures', ref: 5, wet: 0.08, gap: 1.2, pitched: true, vary: { pitch: 0.03, level: 0.1 }, layers: [cried('giggle', 0.043)] },
    hum: { bus: 'figures', ref: 5, wet: 0.1, gap: 1.6, pitched: true, vary: { pitch: 0.02, level: 0.1 }, layers: [cried('hum', 0.045)] },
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
    croak: { bus: 'figures', ref: 5, wet: 0.1, gap: 1.2, pitched: true, vary: { pitch: 0.05, level: 0.12 }, layers: [cried('croak', 0.035)] },
    rasp: { bus: 'figures', ref: 5, wet: 0.08, gap: 1.6, pitched: true, vary: { pitch: 0.05, level: 0.1 }, layers: [cried('rasp', 0.035)] },
    // IT SNIFFS: twice, and says something about it. (It cannot see the light.)
    sniff: {
        bus: 'figures', ref: 5, wet: 0.05, gap: 1.4, pitched: true, vary: { pitch: 0.05, level: 0.1 },
        layers: [
            ...[[0, 0.05], [0.21, 0.16]].flatMap(([at, hold]) => [
                { noise: 'bandpass', hz: 1700, to: 2600, glide: 0.1 + hold, q: 1.6, gain: 0.026, at, attack: 0.035, hold, decay: 0.018 },
                { noise: 'bandpass', hz: 780, q: 2, gain: 0.0114, at, attack: 0.03, hold, decay: 0.02 }
            ]),
            cried('grunt', 0.038, 0.72)
        ]
    },

    // ---- Loud, and meant to be (config `sound.shock`): a cry, on a blow ----
    wail: {
        bus: 'figures', ref: 6, wet: 0.14, gap: 1.5, loud: true, pitched: true, vary: { pitch: 0.04, level: 0.05 },
        layers: [{ noise: 'lowpass', hz: 190, q: -3, gain: 0.102, attack: 0.002, hold: 0.05, decay: 0.09 }, cried('wail', 0.139)]
    },
    howl: {
        bus: 'figures', ref: 6, wet: 0.14, gap: 1.5, loud: true, pitched: true, vary: { pitch: 0.04, level: 0.05 },
        layers: [{ noise: 'lowpass', hz: 190, q: -3, gain: 0.102, attack: 0.002, hold: 0.05, decay: 0.09 }, cried('howl', 0.138)]
    },
    // (Nothing hits, with this one. It is drawn in, and it stops.)
    drawn: {
        bus: 'figures', ref: 6, wet: 0.05, gap: 1.5, loud: true, pitched: true, vary: { pitch: 0.04, level: 0.05 },
        layers: [{ noise: 'lowpass', hz: 190, q: -3, gain: 0.06, attack: 0.3, hold: 0.6, decay: 0.05 }, cried('drawn', 0.145)]
    },
    broken: {
        bus: 'figures', ref: 6, wet: 0.12, gap: 1.5, loud: true, pitched: true, vary: { pitch: 0.04, level: 0.05 },
        layers: [{ noise: 'lowpass', hz: 190, q: -3, gain: 0.102, attack: 0.002, hold: 0.05, decay: 0.09 }, cried('broken', 0.137)]
    },
    squeal: {
        bus: 'figures', ref: 6, wet: 0.1, gap: 1.5, loud: true, pitched: true, vary: { pitch: 0.04, level: 0.05 },
        layers: [{ noise: 'lowpass', hz: 190, q: -3, gain: 0.113, attack: 0.002, hold: 0.03, decay: 0.08 }, cried('squeal', 0.125)]
    },
    mimic: {
        bus: 'figures', ref: 6, wet: 0.1, gap: 1.5, loud: true, pitched: true, vary: { pitch: 0.04, level: 0.05 },
        layers: [{ noise: 'lowpass', hz: 190, q: -3, gain: 0.09, attack: 0.002, hold: 0.03, decay: 0.08 }, cried('mimic', 0.137)]
    },
    retch: {
        bus: 'figures', ref: 6, wet: 0.12, gap: 1.5, loud: true, pitched: true, vary: { pitch: 0.04, level: 0.05 },
        layers: [{ noise: 'lowpass', hz: 210, q: -3, gain: 0.1, attack: 0.006, hold: 0.3, decay: 0.1 }, cried('retch', 0.171)]
    },
    cackle: {
        bus: 'figures', ref: 6, wet: 0.1, gap: 1.5, loud: true, pitched: true, vary: { pitch: 0.04, level: 0.05 },
        layers: [{ noise: 'lowpass', hz: 190, q: -3, gain: 0.113, attack: 0.002, hold: 0.03, decay: 0.08 }, cried('cackle', 0.132)]
    },
    bellow: {
        bus: 'figures', ref: 6, wet: 0.12, gap: 1.5, loud: true, pitched: true, vary: { pitch: 0.04, level: 0.05 },
        layers: [{ noise: 'lowpass', hz: 210, q: -3, gain: 0.116, attack: 0.006, hold: 0.5, decay: 0.1 }, cried('bellow', 0.166)]
    }
});

/** Whose is which: `found` when a light comes onto one, `close` the loud one
 *  when it is near as well, `held` while the light stays on it, and `face`
 *  when it has a visitor, which are ones that are loud at once. NOTHING IN
 *  `close` IS IN ANYBODY ELSE'S, AND NOTHING HERE IS THE GAME'S OLD SHRIEK, or
 *  its `sting` (Steve, 2026-12-25: "which is the worst shriek"). */
export const OWN = Object.freeze({
    her: { found: ['gasp', 'moan', 'sob'], close: ['wail', 'howl', 'drawn', 'broken'], held: ['moan', 'sob', 'whisper'], face: ['howl', 'wail'] },
    smile: { found: ['giggle', 'hum', 'slurp'], close: ['cackle', 'squeal', 'mimic'], held: [], face: ['squeal', 'mimic'] },
    blind: { found: ['croak', 'rasp', 'sniff'], close: ['bellow', 'retch'], held: ['sniff', 'croak'], face: ['bellow'] }
});

const round = (from, to) => Object.freeze([from * Math.PI / 180, to * Math.PI / 180]);

/**
 * WHAT IS HEARD WITH NOBODY THERE (stir.js `murmur`). Steve, 2026-12-26: "when
 * the user is walking between lanterns with no figures in view, what if we used
 * more audio that sounded like laughter, whispering, or other creepy sounds?"
 *
 * They are the voices the three have, from out in the fog: each `off` so many
 * meters, `round` so far from the view, at a `pitch` and a `level` of its own.
 * `again` is one that is ANSWERED FROM THE OTHER SIDE, so long after, by another
 * pitch. `words` is the voice it is written down as, if not its own. `who` is
 * whose it is as well: with the smile out there in the dark, it is one of its,
 * and is where it is. (The levels are measured: all of them within a few
 * decibels of one another, and over the rain.) NONE OF THEM IS A LOUD ONE, and none is a throat clicking
 * or a breath, which are what there is to listen for.
 */
export const MURMURS = Object.freeze([
    { name: 'laughs', voice: 'giggle', off: [7, 9.5], round: round(65, 160), who: 'smile' },
    { name: 'answers', voice: 'giggle', off: [6, 8], round: round(70, 120), again: { after: 2.3, pitch: 0.8 } },
    { name: 'whispers', voice: 'whisper', off: [1.1, 1.5], round: round(95, 150) },
    { name: 'around', voice: 'whisper', off: [1.6, 2.2], round: round(80, 120), pitch: 0.92, again: { after: 1.7, pitch: 1.1 } },
    { name: 'sings', voice: 'hum', off: [7, 10], round: round(60, 165), who: 'smile' },
    { name: 'sings low', voice: 'hum', off: [6, 8.5], round: round(80, 165), pitch: 0.56, level: 1.9 },
    { name: 'cries', voice: 'sob', off: [7, 10], round: round(60, 165) },
    { name: 'moans', voice: 'moan', off: [8, 11], round: round(60, 165), pitch: 0.9 },
    { name: 'laughs low', voice: 'giggle', off: [6, 8.5], round: round(80, 165), pitch: 0.6, level: 0.75, words: 'cackle' }
].map((one) => Object.freeze({ pitch: 1, level: 1, again: null, words: one.voice, who: null, ...one })));
/** Those of them that may be the smile. */
export const SMILES = Object.freeze(MURMURS.filter(({ who }) => who === 'smile'));

/** Something that picks one of a list: every one of them once, in no order,
 *  before any is heard again, and never what that list gave last, or what
 *  was picked last out of any. `rng` is the chance in it. */
export function createPick(rng) {
    const rest = new Map();
    const gave = new Map();
    let last = null;
    return (list) => {
        const left = rest.get(list) || [];
        const from = left.length ? left : list;
        const not = (...these) => (one) => !these.includes(one);
        // (What is left may be the one thing it cannot be.)
        const some = [from.filter(not(last, gave.get(list))), list.filter(not(last, gave.get(list))), list.filter(not(gave.get(list))), list].find((these) => these.length);
        last = some[Math.min(some.length - 1, Math.floor(rng() * some.length))];
        gave.set(list, last);
        rest.set(list, from.filter(not(last)));
        return last;
    };
}

/** How near is close, how near is the whole of its voice, and how long a
 *  loud one has to itself, and a quiet one. `hushes` is for hers: how many
 *  screams there are before the first of them, how many between one and the
 *  next, and how many there are in a walk. */
export const ANSWER = Object.freeze({ close: 5, near: 3, loud: 2, quiet: 1.5, soon: 0.12, late: 1.6, hushes: { first: [4, 7], apart: [9, 14], most: 2 } });

/**
 * WHAT A LIGHT IS ANSWERED WITH: `(who, gap, t, may)` in, and out `said`,
 * what is heard, each `{ voice, level, after }`, and `still`, whether instead
 * of that the whole of the woods stops. FOUND CLOSE, SHE SCREAMS. Once or
 * twice in a walk she does not, and then it is owed: whoever asked has her
 * `scream` when the light fails (walkplay.js), so it is only asked for (`may`)
 * when the light is going to. (Steve, 2026-12-25: "it doesn't feel as scary as
 * a few iterations ago". She had been silent three times in four, with
 * nothing after it. That was eight screams a minute made into two.)
 * ONE LOUD ONE AT A TIME: a light waved over somebody is not a scream for
 * every time it crosses them. `spoke` is when each of them last made a sound,
 * for whoever else has them make one.
 */
export function createAnswer(pick, spoke, rng = Math.random) {
    const H = ANSWER.hushes;
    const some = ([least, most]) => least + Math.min(most - least, Math.floor(rng() * (most - least + 1)));
    let cried = -Infinity;
    let left = some(H.first);
    let hushed = 0;
    function answer(who, gap, t, may = false) {
        const out = [];
        const close = gap < ANSWER.close && t - cried > ANSWER.loud;
        if (close && who === 'her') {
            if (may && left <= 0 && hushed < H.most) {
                hushed += 1;
                left = some(H.apart);
                cried = t;
                spoke[who] = t;
                return { said: out, still: true };
            }
            left -= 1;
        }
        if (close) {
            cried = t;
            out.push({ voice: pick(OWN[who].close), level: gap < ANSWER.near ? 1 : 0.6, after: 0 });
        } else if (t - spoke[who] < ANSWER.quiet) return { said: out, still: false };
        spoke[who] = t;
        // (A loud one is most of two seconds, and is let finish.)
        out.push({ voice: pick(OWN[who].found), level: 1, after: close ? ANSWER.late : ANSWER.soon });
        return { said: out, still: false };
    }
    /** The one that was owed, whichever it is. */
    answer.scream = (t) => {
        cried = t;
        spoke.her = t;
        return pick(OWN.her.close);
    };
    /** Another walk, from the beginning of it. */
    answer.anew = () => {
        hushed = 0;
        left = some(H.first);
    };
    return answer;
}
