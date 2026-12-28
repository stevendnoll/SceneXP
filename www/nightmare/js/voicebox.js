// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * voicebox.js - a throat, made in code (2026-12-24). PURE: a cry in, a list
 * of samples out, the same one every time for the same seed.
 *
 * Steve, of the walk's first voices: "the sounds the figures make still
 * aren't quite scary enough." They were hiss through a filter, which is what
 * wind is. A listener knows a throat when they hear one, and is only afraid
 * of a throat. So this is how one works, in its order:
 *
 *   THE CORDS   open and shut `pitch` times a second, and shut hard. No two
 *               openings are quite as long (`ragged`) or as strong
 *               (`uneven`), and in a voice that is breaking every other one
 *               is weak (`split`), which is heard an octave under it.
 *   THE BREATH  hiss, let through as the cords open.
 *   THE MOUTH   five resonances, which are what a vowel is. `size` is how
 *               big a body it is in: over 1 is bigger than anybody.
 *   ROUGHNESS   (`rough`) thirty to a hundred and fifty flutters a second.
 *               It is what a scream has that singing does not, and what an
 *               ear takes for danger. `drive` is a throat pushed too hard.
 *
 * Nothing is recorded and nothing is loaded. audio.js plays what comes out
 * (a layer with a `cry`), and `createCries` keeps them, made ahead of time.
 */
import { seeded } from './woods.min.js';

/** Samples a second. Nothing in a voice worth hearing is over half this. */
export const RATE = 24000;
/** How often what is slow about a cry is looked at again, in samples. */
const STEP = 24;

/** The mouth's shapes, each five resonances as [hertz, how wide]. */
export const MOUTHS = Object.freeze({
    a: [[850, 90], [1220, 110], [2810, 170], [3800, 250], [4950, 300]],
    o: [[500, 80], [850, 90], [2700, 160], [3600, 250], [4800, 300]],
    u: [[370, 70], [800, 90], [2670, 170], [3500, 250], [4700, 300]],
    e: [[610, 80], [2000, 120], [2950, 180], [4000, 250], [5000, 300]],
    i: [[310, 60], [2700, 150], [3310, 200], [4200, 250], [5100, 300]],
    // Not quite any of them, and shut.
    x: [[560, 90], [1500, 120], [2600, 170], [3700, 250], [4800, 300]],
    m: [[270, 60], [1050, 260], [2200, 320], [3300, 380], [4500, 450]]
});

/** The value at `t` of points `[[time, value], ...]`, a straight line from
 *  each to the next. */
export function curveAt(points, t) {
    if (t <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i++) {
        const [at, value] = points[i];
        if (t < at) {
            const [from, was] = points[i - 1];
            return was + (value - was) * (t - from) / (at - from);
        }
    }
    return points[points.length - 1][1];
}

/** The mouth at `t`, on its way from one shape to the next, into `out`. */
function mouthAt(mouth, t, size, out) {
    let i = 1;
    while (i < mouth.length && mouth[i][0] <= t) i++;
    const [from, was] = mouth[i - 1];
    const [at, next] = mouth[Math.min(i, mouth.length - 1)];
    const k = at > from ? Math.max(0, Math.min(1, (t - from) / (at - from))) : 0;
    for (let f = 0; f < 5; f++) {
        const [a, b] = [MOUTHS[was][f], MOUTHS[next][f]];
        out[f * 2] = (a[0] + (b[0] - a[0]) * k) / size;
        out[f * 2 + 1] = a[1] + (b[1] - a[1]) * k;
    }
}

/** One throat, before it is made any particular loudness. */
function throat(cry, random, { ratio = 1, late = 0, size = 1 } = {}) {
    const {
        long, pitch, mouth, voice = [[0, 0]], breath = [[0, 0]], hiss = null, ragged = 0.01, uneven = 0.08,
        split = 0, open = 0.6, sway = [5, 0.01], rough = null, soft = 0
    } = cry;
    // No two takes are as long or as high as each other.
    const slow = 1 + (random() - 0.5) * 0.14;
    const high = (1 + (random() - 0.5) * 0.1) * ratio;
    const length = Math.ceil((long * slow + late) * RATE);
    const out = new Float32Array(length);
    const logs = pitch.map(([at, hz]) => [at, Math.log(hz)]);
    const shape = new Float64Array(10);
    const [A, B, C] = [new Float64Array(5), new Float64Array(5), new Float64Array(5)];
    const [y1, y2] = [new Float64Array(5), new Float64Array(5)];
    let phase = random();
    let cycle = 0;
    let [bent, strong] = [1, 1];
    let [turn, drift, wander] = [random() * 6, 0, 0];
    let flutter = random();
    let [hz, loud, air, sharp] = [0, 0, 0, 0];
    let [tilted, was] = [0, 0];
    for (let n = Math.floor(late * RATE); n < length; n++) {
        if (n % STEP === 0 || hz === 0) {
            const t = (n / RATE - late) / slow;
            // The slow unsteadiness of anybody's voice, and it is never a
            // machine's: how fast it sways wanders too.
            wander += (random() - 0.5) * 0.35 - wander * 0.03;
            turn += (sway[0] * (1 + wander)) * STEP / RATE * Math.PI * 2;
            drift = drift * 0.992 + (random() - 0.5) * 0.004;
            hz = Math.exp(curveAt(logs, t)) * high * (1 + Math.sin(turn) * sway[1] + drift);
            loud = curveAt(voice, t);
            air = curveAt(breath, t);
            sharp = hiss ? curveAt(hiss, t) : 0;
            mouthAt(mouth, t, (cry.size || 1) * size, shape);
            for (let f = 0; f < 5; f++) {
                C[f] = -Math.exp(-2 * Math.PI * shape[f * 2 + 1] / RATE);
                B[f] = 2 * Math.exp(-Math.PI * shape[f * 2 + 1] / RATE) * Math.cos(2 * Math.PI * Math.min(shape[f * 2], RATE * 0.48) / RATE);
                A[f] = 1 - B[f] - C[f];
            }
        }
        // THE CORDS, twice a sample, so shutting hard is not a buzz.
        let push = 0;
        for (let half = 0; half < 2; half++) {
            phase += hz * bent / (2 * RATE);
            if (phase >= 1) {
                phase -= 1;
                cycle += 1;
                bent = Math.max(0.3, 1 + (random() + random() - 1) * 2 * ragged);
                strong = (1 - uneven * random()) * (cycle % 2 ? 1 - split : 1);
            }
            const x = phase / open;
            if (x < 1) push += (2 * x - 3 * x * x) * strong * 0.5;
        }
        tilted += (push - tilted) * (1 - soft);
        const white = random() * 2 - 1;
        let sound = tilted * loud + white * air * (phase < open ? 0.3 : 0.14);
        if (rough) {
            flutter += rough[0] * (0.7 + random() * 0.6) / RATE;
            sound *= 1 - rough[1] * (0.5 + 0.5 * Math.sin(flutter * Math.PI * 2));
        }
        // THE MOUTH.
        for (let f = 0; f < 5; f++) {
            const y = A[f] * sound + B[f] * y1[f] + C[f] * y2[f];
            y2[f] = y1[f];
            y1[f] = y;
            sound = y;
        }
        // And what is made at the teeth, in front of it.
        out[n] = sound + (white - was) * sharp * 0.5;
        was = white;
    }
    return out;
}

/** The most its loudness comes to over an eighth of a second. */
export function loudest(samples, rate = RATE) {
    const window = Math.min(samples.length, Math.round(rate / 8));
    let sum = 0;
    let most = 0;
    for (let i = 0; i < samples.length; i++) {
        sum += samples[i] * samples[i];
        if (i >= window) sum -= samples[i - window] * samples[i - window];
        most = Math.max(most, sum);
    }
    return Math.sqrt(most / window);
}

/**
 * A cry, as samples at `RATE`, its loudest eighth of a second at an RMS of
 * one, so that a layer's `gain` is its loudness here as everywhere.
 *   long     how many seconds
 *   pitch, voice, breath, hiss   [[time, value], ...]: how high, and how
 *            much of the cords, of the breath and of the teeth there is
 *   mouth    [[time, shape], ...], shapes from `MOUTHS`
 *   sway     [turns a second, share of the pitch]
 *   rough    [flutters a second, depth]
 *   with     other throats at once: { ratio, late, size, level }
 *   drive    how far past itself it is pushed, or none
 */
export function sing(cry, seed) {
    const random = seeded(seed);
    const own = throat(cry, random);
    const parts = [[own, 1], ...(cry.with || []).map((one) => [throat(cry, random, one), one.level === undefined ? 1 : one.level])];
    const out = new Float32Array(Math.max(...parts.map(([part]) => part.length)));
    for (const [part, level] of parts) {
        const k = level / (loudest(part) || 1);
        for (let i = 0; i < part.length; i++) out[i] += part[i] * k;
    }
    const { drive = 0.35 } = cry;
    const k = drive / (loudest(out) || 1);
    // Pushed, and then nothing under seventy hertz but a hum in the speaker.
    let [low, before] = [0, 0];
    const keep = Math.exp(-2 * Math.PI * 70 / RATE);
    for (let i = 0; i < out.length; i++) {
        const pushed = Math.tanh(out[i] * k);
        low = keep * (low + pushed - before);
        before = pushed;
        out[i] = low;
    }
    const level = 1 / (loudest(out) || 1);
    const ends = Math.round(RATE * 0.004);
    for (let i = 0; i < out.length; i++) out[i] *= level * Math.min(1, i / ends, (out.length - 1 - i) / ends);
    return out;
}

/**
 * All of `cries` (`{ name: cry }`), `takes` of each and no two alike:
 *   warm()      makes one that is not made yet, and says if there was one.
 *               Each is a few hundredths of a second on a phone, which is
 *               nothing on a card and a stumble in the middle of a fright.
 *   next(name)  the samples of the next take of it, made now if need be.
 *   left()      how many are still to be made.
 *   jobs(first) all of those, `{ name, take }` each, in the order `warm` has
 *               them, but for the names in `first`, which come before the rest.
 *   one(name, take)  the samples of that one, made now if need be.
 *   give(name, take, samples)  one that was made somewhere else (voicemaker.js).
 *               IF IT IS HERE ALREADY IT IS NOT TAKEN: it may be sounding.
 * Something that is not a throat says how it is made (`make`, given a seed
 * and which take it is) and may want more `takes` (footfall.js).
 */
export function createCries(cries, { takes = 2, seed = 71 } = {}) {
    const names = Object.keys(cries);
    const made = new Map(names.map((name) => [name, []]));
    const used = new Map(names.map((name) => [name, 0]));
    const takesOf = (name) => cries[name].takes || takes;
    const most = Math.max(...names.map(takesOf));
    const make = (name, take) => {
        const all = made.get(name);
        const own = seed + names.indexOf(name) * 131;
        if (!all[take]) all[take] = cries[name].make ? cries[name].make(own, take) : sing(cries[name], own + take * 7919);
        return all[take];
    };
    return {
        rate: RATE,
        warm() {
            for (let take = 0; take < most; take++) {
                const name = names.find((one) => take < takesOf(one) && !made.get(one)[take]);
                if (name === undefined) continue;
                make(name, take);
                return true;
            }
            return false;
        },
        jobs(first = []) {
            const all = [];
            for (let take = 0; take < most; take++) for (const name of names) if (take < takesOf(name) && !made.get(name)[take]) all.push({ name, take });
            return [...all.filter(({ name }) => first.includes(name)), ...all.filter(({ name }) => !first.includes(name))];
        },
        one: make,
        give(name, take, samples) {
            const all = made.get(name);
            if (all && !all[take]) all[take] = samples;
        },
        left: () => names.reduce((sum, name) => sum + takesOf(name) - made.get(name).filter(Boolean).length, 0),
        next(name) {
            const take = used.get(name);
            used.set(name, (take + 1) % takesOf(name));
            return make(name, take);
        }
    };
}
