// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * What is heard, and from where (www/nightmare/js/sound.js), and the voices
 * themselves (config `sound`).
 *
 * Two kinds of promise. The ear's arithmetic: a sound is later, quieter,
 * duller and more echoed the farther off it is made, and it has a place all
 * the way round the visitor. And what the visitor's own ear makes of the
 * voices, which no number in the config says by itself: nothing is loud that is
 * not meant to be, what has to be heard over the storm is, and nothing rings.
 *
 * THIS FILE HAS ITS OWN EAR. Loudness is measured here from the layer
 * lists, through the A-weighting of IEC 61672 and the Web Audio spec's
 * filters written out again (Ember Titans' lesson: raw RMS called a wind
 * quiet that was nearly as loud as the gun).
 *
 * AND THE EAR TAKES TIME. The first round measured every voice at the
 * instant of its onset, held each to ten decibels over the fire there, and
 * sent Steve steps he found faint: a crunch is over in a twentieth of a
 * second, and so short a sound is heard about nine decibels under its
 * peak. So a voice is measured here as a sound-level meter measures a
 * short sound, through the FAST time weighting (an eighth of a second), and
 * its peak is held as well, since the peak is what startles.
 */
const { NIGHTMARE_CONFIG } = await import('../www/nightmare/js/config.js');
const { walkRules, WALK } = await import('../www/nightmare/js/walkground.js');
const K = await import('../www/nightmare/js/sound.js');
const L = await import('../www/nightmare/js/light.js');
const { VOICES: WALKED, CRIES } = await import('../www/nightmare/js/walkvoices.js');
const { createCries } = await import('../www/nightmare/js/voicebox.js');

const C = walkRules(NIGHTMARE_CONFIG);
const S = C.sound;
/** Those that belong to nobody in particular, all of them made of noise. */
const PLAIN = NIGHTMARE_CONFIG.sound.voices;
const B = S.bed;
const DEG = Math.PI / 180;
const EAR = { x: 0, y: C.seat.eyeHeight, z: 0, yaw: 0 };
/** A spot `range` meters out at a bearing, in degrees, on the ground. */
const spot = (range, degrees = 0, height = 0.05) => [Math.sin(degrees * DEG) * range, height, -Math.cos(degrees * DEG) * range];
const still = () => 0.5;
const dB = (a, b) => 10 * Math.log10(a / b);
/** How long a voice lasts, in seconds. */
const voiceLength = (spec) => Math.max(...spec.layers.map(K.layerEnd));

// ---- This file's own ear ---------------------------------------------------------

/** The A-weighting as a power factor at `f` hertz. */
function aWeight(f) {
    const f2 = f * f;
    const r = (12194 ** 2 * f2 * f2) / ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2));
    return (r * 10 ** (2 / 20)) ** 2;
}

/** |H|^2 of a Web Audio biquad (the spec: a lowpass's Q in decibels). */
function H2(type, hz, q, f, rate = 48000) {
    const w0 = 2 * Math.PI * hz / rate;
    const a = type === 'bandpass' ? Math.sin(w0) / (2 * q) : Math.sin(w0) / (2 * 10 ** (q / 20));
    const c = Math.cos(w0);
    const b = type === 'bandpass' ? [a, 0, -a] : type === 'highpass' ? [(1 + c) / 2, -(1 + c), (1 + c) / 2] : [(1 - c) / 2, 1 - c, (1 - c) / 2];
    const A = [1 + a, -2 * c, 1 - a];
    const w = 2 * Math.PI * f / rate;
    const re = (k) => k[0] + k[1] * Math.cos(w) + k[2] * Math.cos(2 * w);
    const im = (k) => -(k[1] * Math.sin(w) + k[2] * Math.sin(2 * w));
    return (re(b) ** 2 + im(b) ** 2) / (re(A) ** 2 + im(A) ** 2);
}

/** The same band is measured once, however often it is asked for. */
const measured = new Map();

/**
 * Heard power of noise through a filter at RMS `g` (a config gain), then
 * through the air's lowpass at `muffle` hertz if there is one, counting
 * only what lies between `lo` and `hi` hertz.
 */
function heardNoise(type, hz, q, g, { muffle = null, lo = 0, hi = 24000 } = {}) {
    const key = [type, hz, q, muffle, lo, hi].join();
    if (!measured.has(key)) {
        let num = 0;
        let den = 0;
        for (let i = 0; i < 4000; i++) {
            const f = (i + 0.5) / 4000 * 24000;
            const h = H2(type, hz, q, f);
            den += h;
            if (f < lo || f >= hi) continue;
            num += h * aWeight(f) * (muffle ? H2('lowpass', muffle, S.air.q, f) : 1);
        }
        measured.set(key, num / den);
    }
    return g * g * measured.get(key);
}

/**
 * What the ear meets as a voice sounds: its layers that begin together,
 * each at its height at once, and of those moments the loudest.
 */
function onsetOf(spec, options) {
    const moments = new Map();
    for (const layer of spec.layers) {
        const at = layer.at || 0;
        moments.set(at, (moments.get(at) || 0) + heardNoise(layer.noise, layer.hz, layer.q, layer.gain, options));
    }
    return Math.max(...moments.values());
}

/** A layer's envelope `t` seconds into its voice, as audio.js plays it:
 *  a straight rise over its attack, its hold, then a fall by e every
 *  `decay` seconds. */
function envelopeAt(layer, t) {
    const u = t - (layer.at || 0);
    if (u < 0) return 0;
    if (u < layer.attack) return u / layer.attack;
    const hold = layer.hold || 0;
    if (u < layer.attack + hold) return 1;
    return Math.exp(-(u - layer.attack - hold) / layer.decay);
}

/**
 * How loud a voice is AS A SHORT SOUND IS HEARD, and at its loudest
 * instant: `{ fast, peak }`, both heard powers. `fast` is the most its
 * power comes to through a sound-level meter's fast time weighting (IEC
 * 61672: an exponential average over an eighth of a second), which is how a
 * steady sound and a short one are put on one scale. `gain` scales it.
 */
function loudnessOf(spec, { muffle = null, gain = 1, lo = 0, hi = 24000 } = {}) {
    const powers = spec.layers.map((layer) => heardNoise(layer.noise, layer.hz, layer.q, layer.gain * gain, { muffle, lo, hi }));
    const window = 0.125;
    const dt = 0.0005;
    let average = 0;
    let fast = 0;
    let peak = 0;
    for (let t = 0; t < 3; t += dt) {
        let power = 0;
        spec.layers.forEach((layer, i) => { power += powers[i] * envelopeAt(layer, t) ** 2; });
        peak = Math.max(peak, power);
        average += (power - average) * (dt / window);
        fast = Math.max(fast, average);
    }
    return { fast, peak };
}

/** A cry's own power as the ear weighs it, one number every `HOP` samples:
 *  a Fourier transform written out here, each hertz by its A-weighting. */
const HOP = 256;
const WIDE = HOP * 2;
// (Every sine it needs, once: there are a great many samples to put through it.)
const { cos, sin, max, round, exp } = Math;
const TURN = Float64Array.from({ length: WIDE / 2 }, (_, k) => cos(-2 * Math.PI * k / WIDE));
const RISE = Float64Array.from({ length: WIDE / 2 }, (_, k) => sin(-2 * Math.PI * k / WIDE));
const WINDOW = Float64Array.from({ length: WIDE }, (_, i) => 0.5 - 0.5 * cos(2 * Math.PI * i / WIDE));
const PLACE = Uint16Array.from({ length: WIDE }, (_, i) => { let j = 0; for (let b = 1, k = i; b < WIDE; b <<= 1, k >>= 1) j = (j << 1) | (k & 1); return j; });
function heardCry(samples, rate, { lo = 0, hi = 24000, muffle = null } = {}) {
    const N = WIDE;
    const out = [];
    const weigh = Float64Array.from({ length: N / 2 }, (_, i) => { const f = i * rate / N; return f >= lo && f < hi ? aWeight(max(f, 1)) * (muffle ? H2('lowpass', muffle, S.air.q, f) : 1) : 0; });
    const re = new Float64Array(N);
    const im = new Float64Array(N);
    for (let at = 0; at + N <= samples.length; at += HOP) {
        im.fill(0);
        for (let i = 0; i < N; i++) re[PLACE[i]] = samples[at + i] * WINDOW[i];
        for (let size = 2; size <= N; size <<= 1) {
            const half = size / 2;
            const each = N / size;
            for (let k = 0; k < half; k++) {
                const c = TURN[k * each];
                const s = RISE[k * each];
                for (let a = k; a < N; a += size) {
                    const b = a + half;
                    const x = re[b] * c - im[b] * s;
                    const y = re[b] * s + im[b] * c;
                    re[b] = re[a] - x; im[b] = im[a] - y;
                    re[a] += x; im[a] += y;
                }
            }
        }
        // (Three eighths is what the window leaves of the power.)
        let power = 0;
        for (let i = 1; i < N / 2; i++) power += 2 * (re[i] * re[i] + im[i] * im[i]) * weigh[i];
        out.push(power / (N * N * 0.375));
    }
    return out;
}

/** `loudnessOf` for a voice with a cry in it: the loudest of its takes. */
function loudnessOfCry(spec, cries, takes, { gain = 1, lo = 0, hi = 24000, muffle = null } = {}) {
    let fast = 0;
    for (let take = 0; take < takes; take++) {
        const layers = spec.layers.map((layer) => (layer.cry ? { layer, powers: heardCry(cries.next(layer.cry), cries.rate, { lo, hi, muffle }) } : { layer, power: heardNoise(layer.noise, layer.hz, layer.q, layer.gain * gain, { lo, hi, muffle }) }));
        const dt = HOP / cries.rate;
        let average = 0;
        const eased = 1 - exp(-dt / 0.125);
        for (let t = 0; t < 3.5; t += dt) {
            let power = 0;
            for (const { layer, powers, power: steady } of layers) {
                if (powers) power += (powers[round((t - layer.at) / dt)] || 0) * (layer.gain * gain) ** 2;
                else power += steady * envelopeAt(layer, t) ** 2;
            }
            average += (power - average) * eased;
            fast = max(fast, average);
        }
    }
    return fast;
}

/** The fire's roar, as heard, for a fuel level. */
function heardFire(fuel) {
    const level = K.bedOf({ fuel }, B).fire;
    return B.fire.bands.reduce((sum, band) => sum + heardNoise(band.type, band.hz, band.q, level * band.gain), 0);
}

/** The wind, as heard, at a level and a gust's share of it. */
function heardWind(level, gust) {
    return B.wind.bands.reduce((sum, band) => sum + heardNoise('bandpass', band.hz, band.q, level * band.gain * gust), 0);
}

/** The rain, as heard, at a share of its full weight. */
function heardRain(rain, options) {
    return B.rain.bands.reduce((sum, band) => sum + heardNoise('bandpass', band.hz, band.q, B.rain.full * rain * band.gain, options), 0);
}

// ---- The ear ---------------------------------------------------------------------

describe('the ear', () => {
    test('a sound is later by its distance at the speed of sound', () => {
        expect(K.earOf(spot(343), EAR, S).delay).toBeCloseTo(1, 3);
        expect(K.earOf(spot(30), EAR, S).delay).toBeGreaterThan(0.08);
        expect(K.earOf(spot(30), EAR, S).delay).toBeLessThan(0.1);
        expect(K.earOf(spot(30), EAR, S).distance).toBeCloseTo(Math.hypot(30, C.seat.eyeHeight - 0.05), 9);
    });

    test('it is at its full level inside its own reference distance, and only ever quieter past it', () => {
        expect(K.earOf(spot(1), EAR, S, { ref: 3 }).gain).toBe(1);
        expect(K.earOf(spot(2.4), EAR, S, { ref: 3 }).gain).toBe(1);
        let last = 1;
        for (let range = 4; range <= 60; range += 2) {
            const gain = K.earOf(spot(range), EAR, S, { ref: 3 }).gain;
            expect(gain).toBeLessThan(last);
            expect(gain).toBeGreaterThan(0);
            last = gain;
        }
        // A voice with a longer reach is louder at the same distance.
        expect(K.earOf(spot(20), EAR, S, { ref: 6 }).gain).toBeGreaterThan(K.earOf(spot(20), EAR, S, { ref: 3 }).gain);
    });

    test('it falls more gently than the inverse distance law, so the edge of the fog is not silent', () => {
        expect(S.rolloff).toBeLessThan(1);
        const at30 = K.earOf(spot(30), EAR, S, { ref: 3 }).gain;
        expect(at30).toBeGreaterThan(3 / 30);
        // Ten times the distance is under twenty decibels down, and still
        // enough down that far and near are told apart.
        expect(-20 * Math.log10(at30)).toBeLessThan(15);
        expect(-20 * Math.log10(at30)).toBeGreaterThan(12);
    });

    test('it is duller the farther off it is, and never under the floor', () => {
        expect(K.muffleOf(1, S.air)).toBe(S.air.near);
        expect(K.muffleOf(S.air.at, S.air)).toBe(S.air.near);
        let last = S.air.near;
        for (let range = 8; range <= 40; range += 4) {
            const hz = K.muffleOf(range, S.air);
            expect(hz).toBeLessThan(last);
            last = hz;
        }
        expect(K.muffleOf(100000, S.air)).toBe(S.air.floor);
        expect(K.earOf(spot(30), EAR, S).muffle).toBeCloseTo(K.muffleOf(Math.hypot(30, C.seat.eyeHeight - 0.05), S.air), 9);
        // A crunch of leaves is all top: the floor leaves it something.
        expect(S.air.floor).toBeGreaterThan(1200);
    });

    test('more of it comes off the trunks the farther off it is, and never less than the voice\'s own', () => {
        expect(K.earOf(spot(0.5), EAR, S, { wet: 0.1 }).wet).toBeGreaterThanOrEqual(0.1);
        expect(K.earOf(spot(20), EAR, S, { wet: 0.1 }).wet).toBeGreaterThan(K.earOf(spot(5), EAR, S, { wet: 0.1 }).wet);
        expect(K.earOf(spot(S.wet.at), EAR, S, { wet: 0.1 }).wet).toBeCloseTo(S.wet.far, 2);
        expect(K.earOf(spot(500), EAR, S, { wet: 0.1 }).wet).toBeCloseTo(S.wet.far, 9);
        // A voice wetter than the far share stays as wet as it is.
        expect(K.earOf(spot(500), EAR, S, { wet: 0.8 }).wet).toBeCloseTo(0.8, 9);
    });

    test('on speakers it is to the left or the right of the VIEW, and never all the way to one ear', () => {
        expect(K.earOf(spot(10, 90), EAR, S).pan).toBeCloseTo(S.pan.width, 9);
        expect(K.earOf(spot(10, -90), EAR, S).pan).toBeCloseTo(-S.pan.width, 9);
        expect(K.earOf(spot(10, 0), EAR, S).pan).toBeCloseTo(0, 9);
        expect(K.earOf(spot(10, 180), EAR, S).pan).toBeCloseTo(0, 9);
        expect(S.pan.width).toBeLessThan(1);
        // Turn the view to the right and what was ahead is on the left.
        const turned = { ...EAR, yaw: 90 * DEG };
        expect(K.earOf(spot(10, 0), turned, S).pan).toBeCloseTo(-S.pan.width, 9);
        expect(K.earOf(spot(10, 90), turned, S).pan).toBeCloseTo(0, 9);
        expect(K.earOf(spot(10, 180), turned, S).pan).toBeCloseTo(S.pan.width, 9);
    });

    test('it says where a sound is from the view, all the way round, which a pan cannot', () => {
        expect(K.earOf(spot(10, 0), EAR, S).bearing).toBeCloseTo(0, 9);
        expect(K.earOf(spot(10, 90), EAR, S).bearing).toBeCloseTo(90 * DEG, 9);
        expect(K.earOf(spot(10, -135), EAR, S).bearing).toBeCloseTo(-135 * DEG, 9);
        expect(Math.abs(K.earOf(spot(10, 180), EAR, S).bearing)).toBeCloseTo(Math.PI, 9);
        // Ahead and behind have the same pan and opposite bearings.
        const ahead = K.earOf(spot(10, 30), EAR, S);
        const behind = K.earOf(spot(10, 150), EAR, S);
        expect(ahead.pan).toBeCloseTo(behind.pan, 9);
        expect(Math.abs(behind.bearing)).toBeGreaterThan(Math.abs(ahead.bearing) * 4);
        // From a view turned to face it, anything is dead ahead.
        expect(K.earOf(spot(10, 150), { ...EAR, yaw: 150 * DEG }, S).bearing).toBeCloseTo(0, 9);
    });

    test('the listener\'s axes are the view\'s own: ahead where it points, and up square to that', () => {
        const home = K.listenerAxes(0, 0);
        expect(home.forward).toEqual([0, 0, -1]);
        expect(home.up[1]).toBeCloseTo(1, 12);
        for (const [yaw, pitch] of [[40, 0], [-120, 20], [170, -30], [0, 55]]) {
            const axes = K.listenerAxes(yaw * DEG, pitch * DEG);
            const want = L.aimDirection(yaw * DEG, pitch * DEG);
            expect(axes.forward[0]).toBeCloseTo(want.x, 12);
            expect(axes.forward[1]).toBeCloseTo(want.y, 12);
            expect(axes.forward[2]).toBeCloseTo(want.z, 12);
            expect(Math.hypot(...axes.up)).toBeCloseTo(1, 12);
            expect(axes.forward[0] * axes.up[0] + axes.forward[1] * axes.up[1] + axes.forward[2] * axes.up[2]).toBeCloseTo(0, 12);
            expect(axes.up[1]).toBeGreaterThan(0);
        }
    });
});

describe('the silences and the ways to listen', () => {
    test('either of the two is silence, and only both clear is sound', () => {
        expect(K.levelOf({ on: true, held: false }, 0.7)).toBe(0.7);
        expect(K.levelOf({ on: false, held: false }, 0.7)).toBe(0);
        expect(K.levelOf({ on: true, held: true }, 0.7)).toBe(0);
    });

    test('there are three ways to listen, and anything else is no sound', () => {
        expect(K.cleanMode('headphones')).toBe('headphones');
        expect(K.cleanMode('speakers')).toBe('speakers');
        for (const raw of ['none', 'loud', '', null, undefined, 3, 'Headphones']) expect(K.cleanMode(raw)).toBe('none');
    });
});

describe('a cue', () => {
    test('from a place, it carries the ear\'s whole answer and the place itself', () => {
        const at = spot(12, 135);
        const cue = K.cueOf('stepHer', at, EAR, S, { rng: still });
        const ear = K.earOf(at, EAR, S, { ref: S.voices.stepHer.ref, wet: S.voices.stepHer.wet });
        expect(cue).toEqual({
            voice: 'stepHer', delay: ear.delay, gain: ear.gain, pan: ear.pan, bearing: ear.bearing,
            muffle: ear.muffle, wet: ear.wet, rate: 1, distance: ear.distance, at
        });
        // Its own copy of the place: moving the caller's does not move it.
        expect(cue.at).not.toBe(at);
    });

    test('with no place it is heard in the visitor\'s own ear: full, dry of distance, in the middle', () => {
        const cue = K.cueOf('click', null, EAR, S, { rng: still, after: 0.3 });
        expect(cue).toMatchObject({ voice: 'click', delay: 0.3, gain: 1, pan: 0, muffle: null, distance: 0, at: null });
        expect(cue.wet).toBe(S.voices.click.wet || 0);
    });

    test('no two are the same: its pitch and level move, by no more than the voice allows', () => {
        const spec = S.voices.stepHer;
        const seen = new Set();
        let seed = 1;
        const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
        for (let i = 0; i < 200; i++) {
            const cue = K.cueOf('stepHer', null, EAR, S, { rng });
            expect(cue.rate).toBeGreaterThanOrEqual(1 - spec.vary.pitch);
            expect(cue.rate).toBeLessThanOrEqual(1 + spec.vary.pitch);
            expect(cue.gain).toBeGreaterThanOrEqual(1 - spec.vary.level);
            expect(cue.gain).toBeLessThanOrEqual(1 + spec.vary.level);
            seen.add(`${cue.rate.toFixed(4)}|${cue.gain.toFixed(4)}`);
        }
        expect(seen.size).toBeGreaterThan(190);
    });

    test('a wait before it is made is added to how late its distance makes it', () => {
        const at = spot(34.3, 0, C.seat.eyeHeight);
        expect(K.cueOf('knock', at, EAR, S, { rng: still, after: 2 }).delay).toBeCloseTo(2.1, 6);
        expect(K.cueOf('knock', at, EAR, S, { rng: still, after: -5 }).delay).toBeCloseTo(0.1, 6);
    });

    test('a voice there is none of is no cue', () => {
        expect(K.cueOf('yodel', spot(5), EAR, S)).toBe(null);
    });
});

describe('the heart, and a fire a long way off', () => {
    const event = (type, range, degrees = 180) => ({ type, at: spot(range, degrees) });

    test('THE HEART IS LOUDER AND QUICKER THE CLOSER ONE IS, and is faint where it begins', () => {
        const H = S.heart;
        expect(K.heartOf(H.from, H)).toEqual({ level: H.level[0], every: H.every[0] });
        expect(K.heartOf(H.full, H).level).toBeCloseTo(H.level[1], 12);
        expect(K.heartOf(H.full, H).every).toBeCloseTo(H.every[1], 12);
        expect(K.heartOf(0.5, H)).toEqual(K.heartOf(H.full, H));
        expect(K.heartOf(Infinity, H)).toEqual(K.heartOf(H.from, H));
        let last = K.heartOf(H.from, H);
        for (let near = H.from - 0.4; near > H.full; near -= 0.4) {
            const now = K.heartOf(near, H);
            expect(now.level).toBeGreaterThan(last.level);
            expect(now.every).toBeLessThan(last.every);
            last = now;
        }
        // Sixty-odd beats a minute at rest, and twice that with one at hand.
        expect(60 / H.every[0]).toBeGreaterThan(55);
        expect(60 / H.every[1]).toBeLessThan(140);
        // And a share of its loudness is what a cue is made at.
        const whole = K.cueOf('heart', null, EAR, S, { rng: still });
        expect(whole.at).toBe(null);
        expect(K.cueOf('heart', null, EAR, S, { rng: still, level: 0.4 }).gain).toBeCloseTo(whole.gain * 0.4, 12);
    });

    test('A FIRE IS LESS THE FARTHER OFF IT IS (`drawn`), and nothing else of the bed is', () => {
        const near = K.bedOf({ fuel: 1, wind: 0.5 }, B);
        const far = K.bedOf({ fuel: 1, wind: 0.5, drawn: 0.6 }, B);
        expect(far.fire).toBeLessThan(near.fire * 0.75);
        expect(far.fire).toBeGreaterThan(0);
        expect({ ...far, fire: 0 }).toEqual({ ...near, fire: 0 });
        expect(K.bedOf({ fuel: 0.6, drawn: 0 }, B)).toEqual(K.bedOf({ fuel: 0.6 }, B));
        // Even all the way off it is a fire that is burning.
        expect(K.bedOf({ fuel: 1, drawn: 1 }, B).fire).toBeGreaterThan(0);
        expect(K.bedOf({ fuel: 0, drawn: 1 }, B).fire).toBe(0);
    });
});

describe('the bed', () => {
    test('the fire is as loud as it is fed, and silent when it is out', () => {
        expect(K.bedOf({ fuel: 0 }, B).fire).toBe(0);
        expect(K.bedOf({ fuel: 1 }, B).fire).toBeCloseTo(B.fire.full, 12);
        let last = 0;
        for (let fuel = 0.05; fuel <= 1; fuel += 0.05) {
            const level = K.bedOf({ fuel }, B).fire;
            expect(level).toBeGreaterThan(last);
            last = level;
        }
        // Even a low fire is a fire.
        expect(K.bedOf({ fuel: 0.02 }, B).fire).toBeGreaterThan(B.fire.low);
        expect(K.bedOf({ fuel: 9 }, B).fire).toBeCloseTo(B.fire.full, 12);
    });

    test('the wind rises with the weather, the insects thin as something comes near, and the board can take it all away', () => {
        expect(K.bedOf({ wind: 0 }, B).wind).toBe(B.wind.calm);
        expect(K.bedOf({ wind: 1 }, B).wind).toBeCloseTo(B.wind.storm, 12);
        expect(K.bedOf({ wind: 0.5 }, B).wind).toBeGreaterThan(B.wind.calm);
        expect(K.bedOf({}, B).insects).toBe(B.insects.level);
        expect(K.bedOf({ hush: 0.5 }, B).insects).toBeCloseTo(B.insects.level / 2, 12);
        expect(K.bedOf({ hush: 1 }, B).insects).toBe(0);
        expect(K.bedOf({ fuel: 1, wind: 1, rain: 1, off: true }, B)).toEqual({ fire: 0, insects: 0, wind: 0, rain: 0, gust: B.wind.floor });
    });

    test('THE GUST IS A SHARE OF THE WIND, from its floor in a lull to all of it, and the rain rises with the rain and stops the insects', () => {
        expect(K.bedOf({}, B).gust).toBe(B.wind.floor);
        expect(K.bedOf({ gust: 1 }, B).gust).toBe(1);
        expect(K.bedOf({ gust: 0.5 }, B).gust).toBeCloseTo((1 + B.wind.floor) / 2, 12);
        expect(K.bedOf({ gust: 7 }, B).gust).toBe(1);
        expect(K.bedOf({}, B).rain).toBe(0);
        expect(K.bedOf({ rain: 1 }, B).rain).toBe(B.rain.full);
        expect(K.bedOf({ rain: 0.5 }, B).rain).toBeCloseTo(B.rain.full / 2, 12);
        expect(K.bedOf({ rain: 1 }, B).insects).toBe(0);
        expect(K.bedOf({ rain: 0.5 }, B).insects).toBeCloseTo(B.insects.level / 2, 12);
    });

    test('the fire cracks on no beat, oftener the better it is fed, and not at all when it is out', () => {
        const P = B.fire.pops;
        let seed = 7;
        const rng = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
        const waits = (fuel) => Array.from({ length: 300 }, () => K.nextPop(100, fuel, rng, P) - 100);
        const full = waits(1);
        const low = waits(0.15);
        const mean = (list) => list.reduce((sum, v) => sum + v, 0) / list.length;
        for (const wait of [...full, ...low]) expect(wait).toBeGreaterThanOrEqual(P.least);
        expect(Math.min(...full)).toBeLessThan(P.every[0] * 1.2);
        expect(Math.max(...full)).toBeLessThanOrEqual(P.every[1]);
        expect(mean(low)).toBeGreaterThan(mean(full) * 2);
        // No two waits the same: it is not a metronome.
        expect(new Set(full.map((wait) => wait.toFixed(3))).size).toBeGreaterThan(250);
        expect(K.nextPop(100, 0, rng, P)).toBe(Infinity);
    });
});

describe('the level arithmetic', () => {
    test('the filter\'s power is the Web Audio spec\'s, written out again here', () => {
        for (const [type, hz, q] of [['lowpass', 520, -3], ['bandpass', 2600, 0.9], ['bandpass', 540, 5], ['highpass', 900, -3]]) {
            for (const f of [50, 300, 1000, 2600, 8000, 15000]) {
                expect(K.biquadPower(type, hz, q, f, 48000)).toBeCloseTo(H2(type, hz, q, f), 9);
            }
        }
        // A lowpass's Q is in decibels: at -3 it is flat, with no peak.
        let peak = 0;
        for (let f = 20; f < 2000; f += 5) peak = Math.max(peak, K.biquadPower('lowpass', 500, -3, f, 48000));
        expect(peak).toBeLessThanOrEqual(1.0001);
    });

    test('a narrow band passes less of the noise than a wide one, which is why a gain alone says nothing', () => {
        const narrow = K.noiseShare('bandpass', 540, 5, 48000);
        const wide = K.noiseShare('bandpass', 2600, 0.9, 48000);
        expect(wide).toBeGreaterThan(narrow * 10);
        expect(K.noiseShare('lowpass', 23000, -3, 48000)).toBeGreaterThan(0.9);
        // Counted only up to a frequency, it is that much less.
        expect(K.noiseShare('bandpass', 2600, 0.9, 48000, 1000)).toBeLessThan(wide / 4);
    });

    test('a sine is half its height squared, and a sawtooth through a lowpass keeps only its low harmonics', () => {
        expect(K.toneShare('sine', 100, null, 48000)).toBeCloseTo(0.5, 12);
        const saw = K.toneShare('sawtooth', 60, null, 48000);
        expect(saw).toBeCloseTo(1 / 3, 2);
        expect(K.toneShare('sawtooth', 60, { type: 'lowpass', hz: 200, q: -3 }, 48000)).toBeLessThan(saw);
        expect(K.toneShare('square', 100, null, 48000)).toBeGreaterThan(K.toneShare('triangle', 100, null, 48000));
    });

    test('a voice lasts until its last layer has fallen sixty decibels', () => {
        const layer = { attack: 0.01, hold: 0.2, decay: 0.1, at: 0.5 };
        expect(K.holdOf(layer)).toBe(0.2);
        expect(K.holdOf({ attack: 0.01, decay: 0.1 })).toBe(0);
        expect(K.layerEnd(layer)).toBeCloseTo(0.5 + 0.01 + 0.2 + 0.7, 12);
        // Nothing lingers but the thunder, which rolls.
        for (const [name, spec] of Object.entries(PLAIN)) {
            const most = name === 'thunder' ? 8 : 4;
            expect(`${name} is over in ${most} seconds: ${voiceLength(spec) < most}`).toBe(`${name} is over in ${most} seconds: true`);
        }
    });
});

// ---- What the ear makes of the voices ------------------------------------------------

describe('NOTHING IS LOUD (PRD 8.4)', () => {
    const full = heardFire(1);
    const low = heardFire(0.2);

    test('the measure itself: a steady sound reads as its level, and a short one well under its peak', () => {
        // Held for a second, a band is heard at its own level.
        const steady = { layers: [{ noise: 'bandpass', hz: 2000, q: 1, gain: 0.05, attack: 0.001, hold: 1.5, decay: 0.01 }] };
        const held = loudnessOf(steady);
        expect(dB(held.fast, held.peak)).toBeGreaterThan(-0.1);
        // The same band for a fiftieth of a second is heard eight to
        // twelve decibels under its peak.
        const brief = { layers: [{ noise: 'bandpass', hz: 2000, q: 1, gain: 0.05, attack: 0.001, decay: 0.02 }] };
        const short = loudnessOf(brief);
        expect(short.peak).toBeCloseTo(held.peak, 9);
        expect(dB(short.fast, short.peak)).toBeLessThan(-8);
        expect(dB(short.fast, short.peak)).toBeGreaterThan(-12);
        // Twice the gain is six decibels on both.
        expect(dB(loudnessOf(brief, { gain: 2 }).fast, short.fast)).toBeCloseTo(6.02, 1);
    });

    test('no voice, at its loudest and from as near as it is ever at its full level, is heard more than the ceiling over the fire', () => {
        expect(S.ceiling).toBeLessThanOrEqual(6);
        for (const [name, spec] of Object.entries(PLAIN)) {
            // (The few that are loud on purpose have their own limit, below.)
            if (spec.loud) continue;
            const loudest = loudnessOf(spec, { gain: 1 + spec.vary.level }).fast;
            expect(`${name}: ${dB(loudest, full).toFixed(1)} dB over the fire is within the ceiling: ${dB(loudest, full) <= S.ceiling}`)
                .toBe(`${name}: ${dB(loudest, full).toFixed(1)} dB over the fire is within the ceiling: true`);
        }
    });

    test('and none startles: its loudest instant is within the peak, however its layers land together', () => {
        expect(S.peak).toBeLessThanOrEqual(15);
        for (const [name, spec] of Object.entries(PLAIN)) {
            if (spec.loud) continue;
            // Every layer that begins together taken at its full height at
            // once, which is as bad as it can be.
            const loudest = onsetOf(spec) * (1 + spec.vary.level) ** 2;
            expect(`${name}: a peak ${dB(loudest, full).toFixed(1)} dB over the fire is allowed: ${dB(loudest, full) <= S.peak}`)
                .toBe(`${name}: a peak ${dB(loudest, full).toFixed(1)} dB over the fire is allowed: true`);
        }
    });

    test('and nothing meant ever reaches the limiter: the loudest voice, peaks and all, is under its threshold', () => {
        expect(S.limiter.threshold).toBeLessThan(0);
        expect(S.limiter.ratio).toBeGreaterThanOrEqual(8);
        // What goes into the limiter, before the master: the layers that
        // sound together, as amplitude. Noise peaks at about three times
        // its level (ten decibels), so that much room is kept.
        for (const [name, spec] of Object.entries(PLAIN)) {
            if (spec.loud) continue;
            const moments = new Map();
            for (const layer of spec.layers) moments.set(layer.at || 0, (moments.get(layer.at || 0) || 0) + layer.gain ** 2);
            const level = Math.sqrt(Math.max(...moments.values())) * (1 + spec.vary.level);
            const peaks = 20 * Math.log10(level) + 10;
            expect(`${name} peaks at ${peaks.toFixed(1)} dB, under the limiter: ${peaks <= S.limiter.threshold}`)
                .toBe(`${name} peaks at ${peaks.toFixed(1)} dB, under the limiter: true`);
        }
        // The bed is far under it even in a storm, so the master may sit
        // above one. (Three noises that know nothing of each other add as
        // power.)
        expect(20 * Math.log10(Math.hypot(B.fire.full, B.wind.storm, B.rain.full)) + 10).toBeLessThan(S.limiter.threshold - 8);
        expect(S.master).toBeLessThan(1.5);
    });

    test('A SHOCK IS LOUD ON PURPOSE, AND NOT WITHOUT LIMIT (2026-12-20): the door going to, over the ceiling, and under the shock and full scale', () => {
        expect(S.shock).toBeLessThanOrEqual(19);
        expect(S.shock).toBeGreaterThan(S.ceiling + 6);
        expect(S.brim).toBeLessThanOrEqual(0);
        // None of those that belong to nobody in particular is one.
        expect(Object.keys(PLAIN).filter((name) => PLAIN[name].loud)).toEqual([]);
        const spec = S.voices.slam;
        const heard = dB(loudnessOf(spec, { gain: 1 + spec.vary.level }).fast, full);
        expect(heard).toBeGreaterThan(S.ceiling);
        expect(heard).toBeLessThanOrEqual(S.shock);
        // Going into the limiter its peaks are under full scale, on the
        // measure the limiter's own test uses.
        const moments = new Map();
        for (const layer of spec.layers) moments.set(layer.at || 0, (moments.get(layer.at || 0) || 0) + layer.gain ** 2);
        expect(20 * Math.log10(Math.sqrt(Math.max(...moments.values())) * (1 + spec.vary.level)) + 10).toBeLessThanOrEqual(S.brim);
    });

    test('THE WALK\'S OWN VOICES are held to every one of the same limits (walkvoices.js, 2026-12-24)', () => {
        const cries = createCries(CRIES);
        const takes = 2;
        for (const [name, spec] of Object.entries(WALKED)) {
            const top = 1 + spec.vary.level;
            const all = loudnessOfCry(spec, cries, takes, { gain: top });
            const heard = dB(all, full);
            // What a layer comes to at its height: a cry's is known, sample
            // by sample, and noise is ten decibels over its level.
            const moments = new Map();
            for (const layer of spec.layers) {
                let height = layer.gain * 10 ** 0.5;
                if (layer.cry) for (let take = 0; take < takes; take++) height = Math.max(take ? height : 0, layer.gain * cries.next(layer.cry).reduce((most, v) => Math.max(most, Math.abs(v)), 0));
                moments.set(layer.at || 0, (moments.get(layer.at || 0) || 0) + height ** 2);
            }
            const peaks = 10 * Math.log10(Math.max(...moments.values())) + 20 * Math.log10(top);
            const within = spec.loud
                ? { heard: heard <= S.shock, over: heard > S.ceiling + 3, peaks: peaks <= S.brim }
                : { heard: heard <= S.ceiling, peaks: peaks <= S.limiter.threshold };
            expect({ name, heard: heard.toFixed(1), peaks: peaks.toFixed(1), ...within })
                .toEqual({ name, heard: heard.toFixed(1), peaks: peaks.toFixed(1), ...Object.fromEntries(Object.keys(within).map((key) => [key, true])) });
            // A cry or noise, all of it, over soon, and every lowpass flat.
            expect(spec.layers.every((layer) => Boolean(layer.noise) !== Boolean(layer.cry) && !layer.tone && layer.gain > 0)).toBe(true);
            expect(voiceLength(spec)).toBeLessThan(3.4);
            for (const layer of spec.layers) if (layer.noise === 'lowpass') expect(layer.q).toBeLessThanOrEqual(-3);
            // And a phone can play it: most of it is over five hundred hertz.
            expect({ name, most: loudnessOfCry(spec, cries, takes, { gain: top, lo: 500 }) / all > 0.5 }).toEqual({ name, most: true });
        }
    }, 30000);

    test('AND WHAT HAS TO BE HEARD OVER THE STORM IS, on every stretch and in the whole of a gust, since it stops for nobody: her breath, and a finger on the flashlight (Steve, 2026-12-27)', async () => {
        const { OVER, overRain } = await import('../www/nightmare/js/weathervoices.js');
        const { swell } = WALK.sky.rain;
        const cries = createCries(CRIES);
        /** How far over the rain and the wind it is, in decibels, and how far it
         *  would be if it were no louder for them. */
        const overBed = (name, range, leg, gust, level = 1) => {
            const { wind, rain } = WALK.sky.legs[leg];
            const falls = Math.min(1, rain * (swell[0] + swell[1] * gust));
            const bed = K.bedOf({ fuel: 0, wind, gust, rain: falls }, B);
            const noise = B.wind.bands.reduce((sum, band) => sum + heardNoise('bandpass', band.hz, band.q, bed.wind * bed.gust * band.gain), 0)
                + B.rain.bands.reduce((sum, band) => sum + heardNoise('bandpass', band.hz, band.q, bed.rain * band.gain), 0);
            const spec = S.voices[name];
            const ear = range ? K.earOf([0, 1.5, range], EAR, S, { ref: spec.ref, wet: spec.wet }) : { gain: 1, muffle: null };
            const of = (more) => dB(loudnessOf(spec, { muffle: ear.muffle, gain: ear.gain * level * more }).fast, noise);
            return { is: of(overRain(name, falls)), was: of(1), power: loudnessOf(spec, { muffle: ear.muffle, gain: ear.gain * overRain(name, falls) }).fast };
        };
        for (let leg = 0; leg < 6; leg++) for (const gust of [0, 0.5, 1]) {
            // (From where she stops for it. And the quietest finger is the first.)
            const breath = overBed('breath', WALK.her.near, leg, gust);
            const nail = overBed('nail', null, leg, gust, 0.85);
            // (Her hand is never on the first two stretches.)
            expect({ leg, gust, breath: breath.is > 6, nail: leg < 2 || nail.is > 5 }).toEqual({ leg, gust, breath: true, nail: true });
        }
        // In the downpour both were under it.
        expect(overBed('breath', 2.7, 4, 0.5).was).toBeLessThan(0);
        expect(overBed('nail', null, 4, 0.5).was).toBeLessThan(0);
        // AND IT IS STILL A BREATH: a scream is far over it, whatever the rain.
        const scream = Math.min(...['wail', 'howl', 'drawn', 'broken'].map((name) => loudnessOfCry(WALKED[name], cries, 2).fast || loudnessOfCry(WALKED[name], cries, 2)));
        expect(dB(scream, overBed('breath', 2.7, 5, 1).power)).toBeGreaterThan(6);
        // Nor is either so loud that the limiter has to hold it down.
        for (const [name, level] of [['breath', 1], ['nail', 1.05]]) {
            const spec = S.voices[name];
            // (What begins together adds up, as in the rule for the rest.)
            const moments = new Map();
            for (const { at = 0, gain } of spec.layers) moments.set(at, (moments.get(at) || 0) + gain ** 2);
            const height = Math.sqrt(Math.max(...moments.values())) * level * overRain(name, 1) * (1 + spec.vary.level);
            expect({ name, under: 20 * Math.log10(height) + 10 <= S.limiter.threshold }).toEqual({ name, under: true });
        }
        expect(Object.keys(OVER).sort()).toEqual(['breath', 'nail']);
    }, 30000);

    test('THE VISITOR\'S OWN STEP ON THE WALK is heard over the wind and through the rain, and is well under a figure\'s close by, so theirs is still the one that is listened for', async () => {
        const { OWN_STEP, THEIR_STEPS, FOOTFALLS, THEIR_FEET, FEET } = await import('../www/nightmare/js/footfall.js');
        /** THE STEP STEVE APPROVED, which all of them had until each was given its
         *  own: how loud it was from so many meters, in decibels over a full
         *  fire. (Under about fifteen a short sound is lost in a steady one.) */
        const APPROVED = { 2: 2.3, 4: -1.1, 7: -5.4, 12: -8.8 };
        const RUNNING = 2.3;
        const CLOSE = 4.1;
        const spec = OWN_STEP.mine;
        const cries = createCries({ ...FOOTFALLS, ...THEIR_FEET });
        const { takes } = FEET.mine;
        const own = loudnessOfCry(spec, cries, takes, { gain: 1 + spec.vary.level });
        expect(dB(own, full)).toBeLessThan(0);
        expect(own).toBeGreaterThan(heardWind(B.wind.calm, 1));
        expect(CLOSE - dB(own, full)).toBeGreaterThan(3.5);
        // And a phone's small speaker has most of it.
        expect(loudnessOfCry(spec, cries, takes, { gain: 1 + spec.vary.level, lo: 500 }) / own).toBeGreaterThan(0.5);
        // THE RAIN CAME AFTER THE STEP DID (2026-12-26), and was as loud as it
        // at its lightest. Over the first stretches' rain, all told, and in the
        // middle of the sound over a downpour.
        const usual = (options) => loudnessOfCry(spec, cries, takes, options);
        const rain = heardRain;
        const legs = WALK.sky.legs.map((leg) => leg.rain);
        expect(dB(usual(), rain(legs[0]))).toBeGreaterThan(5);
        expect(dB(usual(), rain(legs[1]))).toBeGreaterThan(3);
        const middle = { lo: 250, hi: 900 };
        expect(dB(usual(middle), rain(1, middle))).toBeGreaterThan(4);

        // THEIRS ARE AS LOUD AS THE ONE THEY ALL HAD, near and far, so what a
        // step says about how far off it is has not changed.
        const theirs = (name, who, range) => {
            const voice = THEIR_STEPS[name];
            const { gain, muffle } = K.earOf(spot(range, 180), EAR, S, { ref: voice.ref, wet: voice.wet });
            return loudnessOfCry(voice, cries, FEET[who].takes, { gain, muffle });
        };
        for (const [name, who] of [['stepHer', 'her'], ['stepSmile', 'smile'], ['stepBlind', 'blind']]) {
            for (const range of [2, 4, 7, 12]) {
                const change = dB(theirs(name, who, range), full) - APPROVED[range];
                expect({ name, range, change: change.toFixed(1), within: Math.abs(change) < 2.5 }).toEqual({ name, range, change: change.toFixed(1), within: true });
            }
            expect(theirs(name, who, 2)).toBeGreaterThan(usual());
        }
        expect(Math.abs(dB(theirs('stepRun', 'run', 4), full) - RUNNING)).toBeLessThan(2.5);
    }, 30000);

    test('the fire is the loudest thing that is always there', () => {
        expect(dB(heardWind(B.wind.calm, 1), full)).toBeLessThan(-8);
        // The insects are two pulsed tones, heard at well under the fire.
        const insects = B.insects.voices.reduce((sum, one) => sum + (B.insects.level ** 2 / 2) * aWeight(one.hz) * 0.25, 0);
        expect(dB(insects, full)).toBeLessThan(-15);
        // And a low fire is still most of a fire: under ten decibels down.
        expect(dB(heardFire(0.15), full)).toBeGreaterThan(-10);
        expect(dB(heardFire(0.15), full)).toBeLessThan(-4);
        // The rain at its hardest is as loud as a full fire, and no louder.
        expect(dB(heardRain(1), full)).toBeLessThan(0);
        expect(dB(heardRain(1), low)).toBeGreaterThan(0);
    });

    test('THUNDER IS FAR AND LOW (PRD 8.4): it comes up slowly, most of it is deep, and a phone can still play some', () => {
        const thunder = S.voices.thunder;
        for (const layer of thunder.layers) expect(layer.attack).toBeGreaterThanOrEqual(0.1);
        // As plain power, what is under three hundred hertz and what is over.
        const raw = (pick) => thunder.layers.filter(pick).reduce((sum, layer) => sum + layer.gain ** 2, 0);
        expect(raw((layer) => layer.hz < 300)).toBeGreaterThan(raw((layer) => layer.hz >= 300) * 20);
        expect(dB(loudnessOf(thunder, { lo: 500 }).fast, full)).toBeGreaterThan(-12);
        // From as near as a stroke falls and as far, over the rain.
        for (const distance of WALK.sky.strokes.distance) {
            const at = [0, 20, -distance * C.weather.thunder.share];
            const ear = K.earOf(at, EAR, S, { ref: thunder.ref, wet: thunder.wet });
            const heard = loudnessOf(thunder, { gain: ear.gain, muffle: ear.muffle }).fast;
            expect(dB(heard, heardRain(1))).toBeGreaterThan(0.5);
            expect(dB(heard, full)).toBeLessThan(4);
        }
    });
});

describe('NOTHING RINGS', () => {
    test('no voice has a tone in it: nothing in these woods dings', () => {
        for (const [name, spec] of Object.entries(S.voices)) {
            expect(`${name} has a tone: ${spec.layers.some((layer) => layer.tone)}`).toBe(`${name} has a tone: false`);
        }
    });

    test('every lowpass is flat (a Q in decibels at or under minus three), and every Q is set', () => {
        const filters = [];
        for (const spec of Object.values(S.voices)) for (const layer of spec.layers) if (!layer.cry) filters.push([layer.noise, layer.q]);
        for (const band of B.fire.bands) filters.push([band.type, band.q]);
        for (const band of [...B.wind.bands, ...B.rain.bands]) filters.push(['bandpass', band.q]);
        filters.push(['lowpass', S.air.q]);
        for (const [type, q] of filters) {
            expect(Number.isFinite(q)).toBe(true);
            if (type === 'lowpass' || type === 'highpass') expect(q).toBeLessThanOrEqual(-3);
            else expect(q).toBeGreaterThan(0);
        }
    });

    test('a narrow band is over before it can be heard as a note', () => {
        // A resonant band held long is a pitch. Anything sharper than a Q
        // of 2 has died away within about a tenth of a second.
        // (What is meant to be a note is a cry: walkvoices.js.)
        for (const [name, spec] of Object.entries(PLAIN)) {
            for (const layer of spec.layers) {
                if (layer.noise !== 'bandpass' || layer.q <= 2) continue;
                const rings = layer.attack + (layer.hold || 0) + layer.decay * 3;
                expect(`${name} at ${layer.hz} Hz rings for ${rings.toFixed(3)} s: ${rings < 0.11}`).toBe(`${name} at ${layer.hz} Hz rings for ${rings.toFixed(3)} s: true`);
                expect(layer.q).toBeLessThanOrEqual(6);
            }
        }
    });

    test('the knock is two knocks, a little over half a second apart, the second no louder', () => {
        const starts = [...new Set(S.voices.knock.layers.map((layer) => layer.at || 0))];
        expect(starts).toHaveLength(2);
        expect(starts[1] - starts[0]).toBeGreaterThan(0.45);
        expect(starts[1] - starts[0]).toBeLessThan(0.75);
        const heardAt = (at) => S.voices.knock.layers.filter((layer) => (layer.at || 0) === at)
            .reduce((sum, layer) => sum + heardNoise(layer.noise, layer.hz, layer.q, layer.gain), 0);
        expect(heardAt(starts[1])).toBeLessThanOrEqual(heardAt(starts[0]));
        expect(dB(heardAt(starts[0]), heardAt(starts[1]))).toBeLessThan(3);
    });

    test('the wind is a wind and not a hiss: none of its bands is centered above two kilohertz', () => {
        for (const band of B.wind.bands) expect(band.hz).toBeLessThan(2000);
    });
});

// Steve, 2026-12-23: "Could we add a creepy sound track, or work on using
// audio to our advantage a little more? For example, most horror movies use
// a high-pitched sound to get the hairs on the backs of people's necks to
// stand up. Something about the high pitch really puts people on high
// alert."
describe('THE SCORE: a high note for how much there is to dread, and a low one for the night (2026-12-23)', () => {
    const SC = S.score;
    const D = SC.dread;
    const full = heardFire(1);
    const low = heardFire(0.2);
    /** One of them `range` meters off, coming unless said. */
    const one = (range, fields = {}) => ({ state: 'coming', x: 0, z: -range, held: false, ...fields });
    /** A part of the score as heard at a level: its tones through its
     *  filter, harmonic by harmonic, by this file's own ear. `lo` counts
     *  only what is over that many hertz. */
    const heardPart = (part, level, { lo = 0, bend = 1 } = {}) => {
        const norm = Math.sqrt(part.tones.reduce((sum, tone) => sum + tone.gain ** 2, 0));
        let heard = 0;
        for (const tone of part.tones) {
            const amps = [];
            for (let n = 1; n * tone.hz < 24000 && n <= 400; n++) {
                const a = tone.wave === 'sawtooth' ? 2 / (Math.PI * n) : n === 1 ? 1 : 0;
                if (a) amps.push({ f: n * tone.hz * bend, p: (a * a / 2) * (part.through ? H2(part.through.type, part.through.hz, part.through.q, n * tone.hz) : 1) });
            }
            const whole = amps.reduce((sum, h) => sum + h.p, 0);
            const g = level * tone.gain / norm;
            for (const h of amps) if (h.f >= lo) heard += (h.p / whole) * g * g * aWeight(h.f);
        }
        return heard;
    };
    /** The share of its power a note keeps while it shakes by `shake`. */
    const shaken = (shake) => (1 - shake / 2) ** 2 + (shake / 2) ** 2 / 2;
    /** The whine as heard for a dread. */
    const heardWhine = (dread) => {
        const at = K.scoreOf({ dread }, SC);
        return heardPart(SC.whine, at.whine, { bend: 2 ** (at.cents / 1200) }) * shaken(at.shake);
    };

    test('the moment of it: silent with nothing to dread, and with more of it louder, higher, and shaking faster and deeper', () => {
        const none = K.scoreOf({ dread: 0, depth: 0.5 }, SC);
        expect(none.whine).toBe(0);
        expect(none.cents).toBe(0);
        let last = none;
        for (let dread = 0.1; dread <= 1.0001; dread += 0.1) {
            const at = K.scoreOf({ dread, depth: 0.5 }, SC);
            for (const key of ['whine', 'cents', 'rate', 'shake']) expect(at[key]).toBeGreaterThan(last[key]);
            last = at;
        }
        expect(last.whine).toBeCloseTo(SC.whine.level, 12);
        expect(last.cents).toBeCloseTo(SC.whine.rise, 12);
        expect(last.rate).toBeCloseTo(SC.whine.tremolo.rate[1], 12);
        expect(last.shake).toBeCloseTo(SC.whine.tremolo.depth[1], 12);
        // Nonsense is no dread, and too much is all of it.
        expect(K.scoreOf({ dread: -3 }, SC).whine).toBe(0);
        expect(K.scoreOf({ dread: 9 }, SC).whine).toBeCloseTo(SC.whine.level, 12);
        expect(K.scoreOf(undefined, SC)).toMatchObject({ whine: 0, cents: 0 });
    });

    test('THE LOW ONE IS THE NIGHT\'S: a share of it as the dark falls, all of it by morning, and never less than there is to dread', () => {
        const drone = (fields) => K.scoreOf(fields, SC).drone;
        expect(drone({ depth: 0 })).toBeCloseTo(SC.drone.level * SC.drone.floor, 12);
        expect(drone({ depth: 1 })).toBeCloseTo(SC.drone.level, 12);
        let last = 0;
        for (let depth = 0; depth <= 1.0001; depth += 0.125) {
            expect(drone({ depth })).toBeGreaterThan(last);
            last = drone({ depth });
        }
        // Early in the night with one of them on a visitor it is all there.
        expect(drone({ depth: 0.1, dread: 1 })).toBeCloseTo(SC.drone.level, 12);
        expect(drone({ depth: 0.8, dread: 0.2 })).toBeCloseTo(drone({ depth: 0.8 }), 12);
        expect(SC.drone.floor).toBeGreaterThan(0.1);
        expect(SC.drone.floor).toBeLessThan(0.6);
    });

    test('OFF IS NONE OF IT, and it comes back where it left off', () => {
        expect(K.scoreOf({ dread: 1, depth: 1, off: true }, SC)).toMatchObject({ whine: 0, drone: 0 });
        // Its pitch is where the dread has it all the same, so it does not
        // slide up from the bottom.
        expect(K.scoreOf({ dread: 0.8, off: true }, SC).cents).toBe(K.scoreOf({ dread: 0.8 }, SC).cents);
    });

    test('A PART\'S LEVEL IS ITS LOUDNESS (`toneGains`): its tones are shares of it, whatever their waves and whatever they go through', () => {
        for (const part of [SC.whine, SC.drone]) {
            const gains = K.toneGains(part, 48000);
            expect(gains).toHaveLength(part.tones.length);
            const power = part.tones.reduce((sum, tone, i) => sum + gains[i] ** 2 * K.toneShare(tone.wave || 'sine', tone.hz, part.through || null, 48000), 0);
            expect(power).toBeCloseTo(1, 9);
            // Each in its own proportion.
            const share = (i) => gains[i] ** 2 * K.toneShare(part.tones[i].wave || 'sine', part.tones[i].hz, part.through || null, 48000);
            for (let i = 1; i < gains.length; i++) expect(share(i) / share(0)).toBeCloseTo((part.tones[i].gain / part.tones[0].gain) ** 2, 9);
        }
        // A sine of height one carries a half, so one tone alone at a level
        // of one is the root of two high.
        expect(K.toneGains({ tones: [{ hz: 2000, gain: 3 }] }, 48000)[0]).toBeCloseTo(Math.SQRT2, 9);
    });

    test('THE HIGH NOTE IS WHERE AN EAR IS KEENEST, and it is a note that grates: two tones that beat, a semitone over them, and a tritone', () => {
        const hz = SC.whine.tones.map((tone) => tone.hz).sort((a, b) => a - b);
        for (const f of hz) {
            // Over nothing on the A curve is the two to five thousand hertz
            // an ear canal rings at.
            expect(aWeight(f)).toBeGreaterThan(1);
            expect(f).toBeGreaterThan(1800);
            expect(f).toBeLessThan(3600);
        }
        // Two a hair apart: a slow beat, not a third pitch.
        expect(hz[1] - hz[0]).toBeGreaterThan(1);
        expect(hz[1] - hz[0]).toBeLessThan(8);
        // (To each ear its own, so in headphones the beat is in the head.)
        const side = (f) => SC.whine.tones.find((tone) => tone.hz === f).pan;
        expect(Math.sign(side(hz[0]))).toBe(-Math.sign(side(hz[1])));
        const semitones = (a, b) => 12 * Math.log2(b / a);
        expect(semitones(hz[0], hz[2])).toBeCloseTo(1, 1);
        expect(semitones(hz[0], hz[3])).toBeCloseTo(6, 1);
        // IT IS NOT THE INSECTS, at its lowest or at its highest.
        const top = hz[3] * 2 ** (SC.whine.rise / 1200);
        for (const insect of B.insects.voices) expect(insect.hz - top).toBeGreaterThan(400);
        // It climbs a tone or so, and it never shakes all the way to
        // nothing, which would be a pulse and not a held note.
        expect(SC.whine.rise).toBeGreaterThanOrEqual(100);
        expect(SC.whine.rise).toBeLessThanOrEqual(300);
        expect(SC.whine.tremolo.depth[1]).toBeLessThan(0.6);
        expect(SC.whine.tremolo.rate[1]).toBeLessThan(16);
        // IT GOES FASTER THAN IT COMES, and its pitch is the slowest of it.
        expect(SC.whine.ease).toBeLessThan(SC.whine.swell / 2);
        expect(SC.whine.bend).toBeGreaterThan(SC.whine.swell);
    });

    test('NOTHING IS LOUD, AND THIS IS NOT: by ear the high note at its height is no louder than a full fire, and plain over a low one', () => {
        const most = heardWhine(1);
        expect(dB(most, full)).toBeLessThan(0);
        expect(dB(most, full)).toBeGreaterThan(-4);
        expect(dB(most, low)).toBeGreaterThan(3);
        // Far under anything that is let be loud.
        expect(dB(most, full)).toBeLessThan(S.ceiling - 6);
        // IT IS HEARD ALL THE SAME, BEING A NOTE WHERE THE FIRE IS A ROAR.
        // An ear tells a tone from a noise by what of the noise is at the
        // tone's own pitch, a band a few hundred hertz wide, and there the
        // note is over the fire.
        const round = B.fire.bands.reduce((sum, band) => sum + heardNoise(band.type, band.hz, band.q, K.bedOf({ fuel: 1 }, B).fire * band.gain, { lo: 1900, hi: 2500 }), 0);
        expect(dB(most, round)).toBeGreaterThan(8);
        expect(dB(most, round)).toBeLessThan(15);
        // The insects are still under it.
        const insects = B.insects.voices.reduce((sum, voice) => sum + (B.insects.level ** 2 / 2) * aWeight(voice.hz) * 0.25, 0);
        expect(dB(most, insects)).toBeGreaterThan(6);
    });

    test('the low one is low, under the high one and well under the fire, and a phone can still play some of it', () => {
        for (const tone of SC.drone.tones) {
            expect(tone.hz).toBeLessThan(200);
            expect(tone.hz).toBeGreaterThan(60);
        }
        expect(SC.drone.through.type).toBe('lowpass');
        const most = heardPart(SC.drone, SC.drone.level);
        expect(dB(most, full)).toBeLessThan(-9);
        expect(dB(most, full)).toBeGreaterThan(-20);
        expect(dB(most, heardWhine(1))).toBeLessThan(-3);
        // Over three hundred hertz, which is about where a phone begins.
        expect(heardPart(SC.drone, SC.drone.level, { lo: 300 }) / most).toBeGreaterThan(0.2);
        // Two of its tones are a fraction apart, so it turns over slowly.
        const hz = SC.drone.tones.map((tone) => tone.hz).sort((a, b) => a - b);
        expect(hz[1] - hz[0]).toBeGreaterThan(0.2);
        expect(hz[1] - hz[0]).toBeLessThan(2);
        // And it comes and goes slower than anything else here does.
        expect(SC.drone.swell).toBeGreaterThan(SC.whine.swell);
        expect(SC.drone.swell).toBeGreaterThan(B.swell);
    });

    test('what is not sent is too small to hear: a step of the level is a hundredth of the high note, and of the pitch a few cents', () => {
        expect(SC.still.level).toBeLessThan(SC.whine.level / 20);
        expect(SC.still.level).toBeLessThan(SC.drone.level * SC.drone.floor / 10);
        expect(SC.still.cents).toBeLessThanOrEqual(5);
        expect(SC.still.rate).toBeLessThan((SC.whine.tremolo.rate[1] - SC.whine.tremolo.rate[0]) / 10);
        expect(SC.still.shake).toBeLessThan((SC.whine.tremolo.depth[1] - SC.whine.tremolo.depth[0]) / 10);
    });
});
