// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The sound, played (www/titan/js/audio.js, TASKS T8), against a recording
 * AudioContext (tests/helpers/fake-audio.mjs).
 *
 * MOSTLY ABOUT SILENCE, as the PRD is (17.2, 17.6): no AudioContext until
 * the visitor asks, a browser without Web Audio or one that refuses left
 * quiet and unbroken, each of the three silences holding the master at
 * nothing, and a silent game put to sleep.
 *
 * THEN THE SOUND ITSELF, worked out from the graph the code built, with
 * this file's OWN copy of the Web Audio spec's filter formulas (not
 * sound.js's), so a mistake in the code's arithmetic cannot agree with
 * itself here: every filter's Q chosen; a noise layer's gain is its
 * loudness whatever its filter's width; the gun is a low chug, with almost
 * none of its energy above two kilohertz; nothing piles up; a crowd of
 * small sounds never crowds out the gun or a footfall.
 */
import { installFakeAudio, endAll, reaches } from './helpers/fake-audio.mjs';

const { createAudio, fillReverb } = await import('../www/titan/js/audio.js');
const { cueOf, pathCue } = await import('../www/titan/js/sound.js');
const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');

const S = CONFIG.sound;
const EYE = { x: 0, y: CONFIG.seat.eyeHeight, z: 0, yaw: 0 };
const spot = (range) => [0, 0, -range];
const still = () => 0.5;

let win;
let nav;
let record;
let timers;

/** Timers the test runs by hand. */
function handTimers() {
    const list = [];
    return {
        list,
        set(fn, ms) { list.push({ fn, ms, done: false }); return list.length - 1; },
        clear(id) { if (list[id]) list[id].done = true; },
        runAll() { for (const t of list) if (!t.done) { t.done = true; t.fn(); } }
    };
}

function make(options = {}) {
    timers = handTimers();
    return createAudio(S, { win: () => win, nav: () => nav, rng: still, timers, ...options });
}

beforeEach(() => {
    win = {};
    nav = { audioSession: { type: 'auto' } };
    record = installFakeAudio(win);
});

const ctx = () => record.contexts[0];
/** The master: the gain that feeds the destination. */
const masterOf = () => record.nodes.find((n) => n.kind === 'gain' && n.to.includes(ctx().destination));
const lastTarget = (param) => param.calls.filter((c) => c[0] === 'target').pop();
/** Let the fake context's promised state changes land. */
const settle = async () => { for (let i = 0; i < 4; i++) await Promise.resolve(); };

// ---- This file's own Web Audio filter (the spec's RBJ cookbook) -----------

/** |H|^2 of a Web Audio biquad at frequency f. Q is in decibels for a
 *  lowpass and a highpass, and a plain ratio for a bandpass (Web Audio
 *  spec, BiquadFilterNode). */
function response(type, hz, q, f, rate) {
    const w0 = 2 * Math.PI * hz / rate;
    const alpha = type === 'bandpass' ? Math.sin(w0) / (2 * q) : Math.sin(w0) / (2 * Math.pow(10, q / 20));
    const c = Math.cos(w0);
    const b = type === 'bandpass' ? [alpha, 0, -alpha]
        : type === 'highpass' ? [(1 + c) / 2, -(1 + c), (1 + c) / 2]
            : [(1 - c) / 2, 1 - c, (1 - c) / 2];
    const a = [1 + alpha, -2 * c, 1 - alpha];
    const w = 2 * Math.PI * f / rate;
    const re = (k) => k[0] + k[1] * Math.cos(w) + k[2] * Math.cos(2 * w);
    const im = (k) => -(k[1] * Math.sin(w) + k[2] * Math.sin(2 * w));
    return (re(b) ** 2 + im(b) ** 2) / (re(a) ** 2 + im(a) ** 2);
}

/** The share of white noise's power the filter passes between lo and hi hertz. */
function passed(filter, lo, hi, rate) {
    const n = 4000;
    const nyq = rate / 2;
    let sum = 0;
    for (let i = 0; i < n; i++) {
        const f = lo + (i + 0.5) / n * (hi - lo);
        sum += response(filter.type, filter.frequency.value, filter.Q.value, f, rate);
    }
    return sum / n * (hi - lo) / nyq;
}

/**
 * Each layer of the voice just played, read back from the graph: its
 * source, its filter (for noise), and its envelope's peak, rise and fall.
 */
/** A slow wave moving a parameter (a tremolo or a vibrato): an oscillator
 *  into a gain that is connected to a parameter, not to a node. */
const isWobble = (n) => n.kind === 'oscillator' && n.to[0] && n.to[0].kind === 'gain' && n.to[0].to[0] && !n.to[0].to[0].kind;

function layersOf(nodes) {
    const sources = nodes.filter((n) => (n.kind === 'oscillator' || n.kind === 'source') && !isWobble(n));
    return sources.map((source) => {
        let at = source.to[0];
        const filter = at.kind === 'filter' ? at : null;
        if (filter) at = filter.to[0];
        // Past a tremolo's own gain, to the envelope: the gain that rises.
        let trem = null;
        while (at && !(at.gain && at.gain.calls.some((c) => c[0] === 'linear'))) {
            trem = at;
            at = at.to[0];
        }
        const env = at;
        const calls = env.gain.calls;
        const set = calls.find((c) => c[0] === 'set');
        const peak = calls.find((c) => c[0] === 'linear');
        const fall = calls.find((c) => c[0] === 'target');
        return {
            source, filter, trem, env, tone: source.kind === 'oscillator',
            peak: peak[1], start: set[2], attack: peak[2] - set[2], hold: fall[2] - peak[2], decay: fall[3],
            hz: source.kind === 'oscillator' ? source.frequency.calls[0][1] : null
        };
    });
}

/** The power of a wave of unit height at `hz` through a filter node (or
 *  none), summed over its harmonics: this file's own, from the Fourier
 *  series of each wave and the spec's filter. */
function wavePower(wave, hz, filter, rate) {
    let sum = 0;
    for (let n = 1; n * hz < rate / 2 && n <= 400; n++) {
        const a = wave === 'sawtooth' ? 2 / (Math.PI * n)
            : wave === 'square' ? (n % 2 ? 4 / (Math.PI * n) : 0)
                : wave === 'triangle' ? (n % 2 ? 8 / (Math.PI * Math.PI * n * n) : 0)
                    : (n === 1 ? 1 : 0);
        if (!a) continue;
        const h = filter ? response(filter.type, filter.frequency.value, filter.Q.value, n * hz, rate) : 1;
        sum += a * a / 2 * h;
    }
    return sum;
}

/** A layer's energy (the integral of its power over time), all of it or
 *  only between lo and hi hertz. A sine's power is its peak squared over
 *  two, and noise drawn evenly from -1 to 1 has a power of a third. */
function energy(layer, rate, lo = 0, hi = rate / 2) {
    const shape = layer.attack / 3 + layer.decay / 2;
    if (!layer.filter) return layer.hz >= lo && layer.hz < hi ? layer.peak ** 2 / 2 * shape : 0;
    return layer.peak ** 2 * (1 / 3) * passed(layer.filter, lo, hi, rate) * shape;
}

/** A layer's power at its peak, between lo and hi hertz. */
function power(layer, rate, lo = 0, hi = rate / 2) {
    if (!layer.filter) return layer.hz >= lo && layer.hz < hi ? layer.peak ** 2 / 2 : 0;
    return layer.peak ** 2 * (1 / 3) * passed(layer.filter, lo, hi, rate);
}

describe('NOTHING UNTIL THE VISITOR ASKS (PRD 17.2)', () => {
    test('off from the start: cues, the bed and the silences make no AudioContext', () => {
        const audio = make();
        expect(audio.isOn()).toBe(false);
        expect(audio.play([cueOf('gun', null, EYE, S, { rng: still })])).toBe(0);
        audio.bed({ weather: 1, firing: true });
        audio.silence({ held: true, over: false });
        audio.silence({ held: false, over: false });
        expect(audio.wake()).toBe(false);
        expect(record.contexts).toHaveLength(0);
        expect(nav.audioSession.type).toBe('auto');
    });

    test('turned on by the visitor: one context, asked to play through an iPhone\'s ring switch, however often it is toggled', () => {
        const audio = make();
        expect(audio.setOn(true)).toBe(true);
        expect(record.contexts).toHaveLength(1);
        expect(nav.audioSession.type).toBe('playback');
        audio.toggle();
        expect(nav.audioSession.type).toBe('auto');
        audio.toggle();
        audio.toggle();
        audio.toggle();
        expect(record.contexts).toHaveLength(1);
        // Two seconds of noise made here, and the echo's room, and no file.
        const noise = record.buffers.find((b) => b.numberOfChannels === 1);
        expect(noise.length).toBe(96000);
        expect(Math.max(...noise.getChannelData(0).slice(0, 1000).map(Math.abs))).toBeLessThanOrEqual(1);
    });

    test('chosen without a press (the QA address), it waits: no context until a gesture wakes it', () => {
        const audio = make();
        audio.setOn(true, { chosen: false });
        expect(audio.isOn()).toBe(true);
        expect(record.contexts).toHaveLength(0);
        expect(nav.audioSession.type).toBe('auto');
        expect(audio.wake()).toBe(true);
        expect(record.contexts).toHaveLength(1);
        expect(nav.audioSession.type).toBe('playback');
    });

    test('turned on, the master rises to its level, and turned off it falls to nothing and then sleeps', async () => {
        const audio = make();
        audio.setOn(true);
        expect(lastTarget(masterOf().gain)[1]).toBe(S.master);
        await settle();
        expect(record.resumed).toBeGreaterThan(0);
        audio.setOn(false);
        expect(lastTarget(masterOf().gain)[1]).toBe(0);
        expect(record.suspended).toBe(0);
        timers.runAll();
        expect(record.suspended).toBe(1);
    });

    test('a browser with no Web Audio, or one that refuses, is a quiet game and not a broken one', () => {
        win = {};
        const none = make();
        expect(() => {
            none.setOn(true);
            none.play([cueOf('footfall', spot(200), EYE, S, { rng: still })]);
            none.bed({ weather: 0.5 });
            none.silence({ held: true });
            none.wake();
            none.dispose();
        }).not.toThrow();
        expect(none.state()).toMatchObject({ on: true, built: false, failed: true });

        win = {};
        installFakeAudio(win, { throws: true });
        const refused = make();
        expect(() => {
            refused.setOn(true);
            refused.play([cueOf('gun', null, EYE, S, { rng: still })]);
        }).not.toThrow();
        expect(refused.state()).toMatchObject({ built: false, failed: true });
    });
});

describe('THE THREE SILENCES', () => {
    async function on() {
        const audio = make();
        audio.setOn(true);
        await settle();
        return audio;
    }

    test('held (a pause, a hidden tab): the master falls to nothing, the audio sleeps, and it all comes back', async () => {
        const audio = await on();
        audio.silence({ held: true, over: false });
        expect(lastTarget(masterOf().gain)[1]).toBe(0);
        timers.runAll();
        await settle();
        expect(record.suspended).toBe(1);
        expect(ctx().state).toBe('suspended');
        const resumed = record.resumed;
        audio.silence({ held: false, over: false });
        expect(record.resumed).toBe(resumed + 1);
        expect(lastTarget(masterOf().gain)[1]).toBe(S.master);
    });

    test('over (the end card): a slower fade to nothing', async () => {
        const audio = await on();
        audio.silence({ held: false, over: true });
        const fade = lastTarget(masterOf().gain);
        expect(fade[1]).toBe(0);
        expect(fade[3]).toBe(S.overFade);
        expect(S.overFade).toBeGreaterThan(S.fade * 5);
    });

    test('resuming never un-mutes, and lifting one silence leaves the others in force', async () => {
        const audio = await on();
        audio.setOn(false);
        audio.silence({ held: true, over: false });
        audio.silence({ held: false, over: false });
        expect(lastTarget(masterOf().gain)[1]).toBe(0);
        audio.setOn(true);
        audio.silence({ held: true, over: true });
        audio.silence({ held: false, over: true });
        expect(lastTarget(masterOf().gain)[1]).toBe(0);
        expect(audio.state().level).toBe(0);
    });

    test('THE VISITOR\'S VOLUME scales the master, nothing at all is silence that sleeps, and it is held between nothing and all', async () => {
        const audio = await on();
        expect(audio.setVolume(0.4)).toBe(0.4);
        expect(lastTarget(masterOf().gain)[1]).toBeCloseTo(S.master * 0.4, 12);
        expect(audio.state()).toMatchObject({ volume: 0.4, level: S.master * 0.4 });
        audio.setVolume(0);
        expect(lastTarget(masterOf().gain)[1]).toBe(0);
        timers.runAll();
        expect(record.suspended).toBe(1);
        expect(audio.setVolume(7)).toBe(1);
        expect(lastTarget(masterOf().gain)[1]).toBe(S.master);
        expect(audio.setVolume(-2)).toBe(0);
        // A volume set before the sound is on is the one it comes on at.
        const later = make();
        later.setVolume(0.5);
        expect(record.contexts).toHaveLength(1);
        later.setOn(true);
        expect(lastTarget(record.nodes.filter((n) => n.kind === 'gain' && n.to.includes(record.contexts[1].destination)).pop().gain)[1]).toBeCloseTo(S.master * 0.5, 12);
    });

    test('a sleep asked for is not taken if the sound came back first', async () => {
        const audio = await on();
        audio.silence({ held: true, over: false });
        audio.silence({ held: false, over: false });
        timers.runAll();
        expect(record.suspended).toBe(0);
    });

    test('nothing is played into a silence, and a wake in a pause wakes the audio but keeps the master down', async () => {
        const audio = await on();
        audio.silence({ held: true, over: false });
        expect(audio.play([cueOf('gun', null, EYE, S, { rng: still })])).toBe(0);
        timers.runAll();
        await settle();
        audio.wake();
        await settle();
        expect(ctx().state).toBe('running');
        expect(lastTarget(masterOf().gain)[1]).toBe(0);
    });
});

describe('A CUE IS BUILT AS ITS RECIPE SAYS', () => {
    async function playOne(voice, at, extra = {}) {
        const audio = make();
        audio.setOn(true);
        await settle();
        const before = record.nodes.length;
        const cue = { ...cueOf(voice, at, EYE, S, { rng: still, ...extra }), ...(extra.cue || {}) };
        expect(audio.play([cue])).toBe(1);
        return { audio, cue, nodes: record.nodes.slice(before) };
    }

    test('every layer is a source started when the cue says and stopped when it has fallen silent', async () => {
        const { cue, nodes } = await playOne('footfall', spot(400), { size: 100 });
        const layers = layersOf(nodes);
        const spec = S.voices.footfall;
        expect(layers).toHaveLength(spec.layers.length);
        const t0 = ctx().currentTime + S.ahead + cue.delay;
        spec.layers.forEach((layer, i) => {
            const got = layers[i];
            expect(got.source.started).toBeCloseTo(t0 + (layer.at || 0), 9);
            expect(got.source.stopped).toBeGreaterThan(got.source.started + layer.attack + layer.decay * 6);
            expect(got.attack).toBeCloseTo(layer.attack, 9);
            expect(got.decay).toBe(layer.decay);
            if (!layer.tone) {
                expect(got.filter.type).toBe(layer.noise);
                expect(got.source.loop).toBe(true);
            }
        });
        // Late, by its distance.
        expect(cue.delay).toBeGreaterThan(1.1);
    });

    test('EVERY FILTER THE SOUND MAKES HAS ITS Q CHOSEN, the bed\'s and the air\'s included', async () => {
        await playOne('blast', spot(500));
        const filters = record.nodes.filter((n) => n.kind === 'filter');
        expect(filters.length).toBeGreaterThan(5);
        for (const f of filters) expect([f.type, f.Q.assigned]).toEqual([f.type, true]);
    });

    test('a far sound goes through the air\'s lowpass, is panned to its side and sent to the echo, and a near shot is none of these', async () => {
        const far = await playOne('stone', [200, 0, -300]);
        const air = far.nodes.find((n) => n.kind === 'filter' && n.frequency.value === far.cue.muffle);
        expect(air).toBeTruthy();
        expect(air.type).toBe('lowpass');
        const pan = far.nodes.find((n) => n.kind === 'panner');
        expect(pan.pan.value).toBeGreaterThan(0.3);
        const convolver = record.nodes.find((n) => n.kind === 'convolver');
        expect(reaches(air, convolver)).toBe(true);

        const gun = await playOne('gun', null);
        expect(gun.nodes.some((n) => n.kind === 'panner')).toBe(false);
        expect(gun.nodes.filter((n) => n.kind === 'filter')).toHaveLength(S.voices.gun.layers.filter((l) => !l.tone).length);
    });

    test('everything reaches the speakers through the limiter and the master', async () => {
        const { nodes } = await playOne('footfall', spot(200));
        const limiter = record.nodes.find((n) => n.kind === 'compressor');
        expect(limiter.threshold.value).toBe(S.limiter.threshold);
        for (const layer of layersOf(nodes)) {
            expect(reaches(layer.env, limiter)).toBe(true);
            expect(reaches(layer.env, ctx().destination)).toBe(true);
        }
        expect(reaches(limiter, masterOf())).toBe(true);
    });

    test('NOTHING PILES UP: when a voice\'s longest layer ends, every node it made lets go', async () => {
        const { nodes } = await playOne('footfall', spot(300));
        expect(nodes.every((n) => !n.disconnected)).toBe(true);
        endAll(record);
        expect(nodes.filter((n) => !n.disconnected).map((n) => n.kind)).toEqual([]);
    });

    test('A FAR SOUND IS QUIETER WHERE IT IS PLAYED: every layer\'s peak carries the cue\'s level', async () => {
        const near = await playOne('footfall', spot(100));
        const far = await playOne('footfall', spot(700));
        expect(far.cue.gain).toBeLessThan(near.cue.gain * 0.5);
        const nearPeaks = layersOf(near.nodes).map((l) => l.peak);
        layersOf(far.nodes).forEach((l, i) => expect(l.peak / nearPeaks[i]).toBeCloseTo(far.cue.gain / near.cue.gain, 9));
    });

    test('a pitch change moves every frequency in the voice together', async () => {
        const low = await playOne('footfall', spot(200), { cue: { rate: 0.8 } });
        const lows = layersOf(low.nodes);
        S.voices.footfall.layers.forEach((layer, i) => {
            const param = layer.tone ? lows[i].source.frequency : lows[i].filter.frequency;
            expect(param.calls[0][1]).toBeCloseTo(layer.hz * 0.8, 6);
            if (layer.to) expect(param.calls.find((c) => c[0] === 'exp')[1]).toBeCloseTo(layer.to * 0.8, 6);
        });
    });
});

describe('A LAYER\'S GAIN IS ITS LOUDNESS, WHATEVER ITS FILTER (High Water\'s lesson)', () => {
    test('noise through a narrow band and through a broad lowpass, at one gain, come out at one level', async () => {
        const audio = make();
        audio.setOn(true);
        const rate = ctx().sampleRate;
        for (const voice of Object.values(S.voices)) {
            for (const layer of voice.layers) {
                if (layer.tone) continue;
                const before = record.nodes.length;
                // Kept, so a long list of probes never meets the cap.
                const probe = { ...voice, keep: true, layers: [{ ...layer, to: undefined, at: 0 }] };
                S.voices.__probe = probe;
                audio.play([{ voice: '__probe', delay: 0, gain: 1, pan: 0, muffle: null, wet: 0, rate: 1 }]);
                delete S.voices.__probe;
                const [got] = layersOf(record.nodes.slice(before));
                const rms = got.peak * Math.sqrt(passed(got.filter, 0, rate / 2, rate) / 3);
                expect([layer.noise, layer.hz, layer.q, rms]).toEqual([layer.noise, layer.hz, layer.q, expect.any(Number)]);
                expect(rms / layer.gain).toBeGreaterThan(0.97);
                expect(rms / layer.gain).toBeLessThan(1.03);
            }
        }
    });

    test('A TITAN\'S THROAT TOO: a sawtooth or a triangle, through its own filter or none, comes out at its gain', async () => {
        const audio = make();
        audio.setOn(true);
        const rate = ctx().sampleRate;
        let checked = 0;
        for (const voice of Object.values(S.voices)) {
            for (const layer of voice.layers) {
                if (!layer.tone || (!layer.through && !layer.wave)) continue;
                const before = record.nodes.length;
                S.voices.__probe = { ...voice, keep: true, sustain: false, layers: [{ ...layer, to: undefined, at: 0, through: layer.through ? { ...layer.through, to: undefined } : undefined }] };
                audio.play([{ voice: '__probe', delay: 0, gain: 1, pan: 0, muffle: null, wet: 0, rate: 1 }]);
                delete S.voices.__probe;
                const [got] = layersOf(record.nodes.slice(before));
                expect(got.source.type).toBe(layer.wave || 'sine');
                const rms = got.peak * Math.sqrt(wavePower(got.source.type, layer.hz, got.filter, rate));
                expect([layer.wave, layer.hz, rms / layer.gain > 0.97 && rms / layer.gain < 1.03]).toEqual([layer.wave, layer.hz, true]);
                checked += 1;
            }
        }
        expect(checked).toBeGreaterThan(15);
    });

    test('and a sine at a gain comes out at that RMS too: its peak is the gain times the root of two', async () => {
        const audio = make();
        audio.setOn(true);
        const before = record.nodes.length;
        audio.play([{ voice: 'gun', delay: 0, gain: 1, pan: 0, muffle: null, wet: 0, rate: 1 }]);
        const tones = layersOf(record.nodes.slice(before)).filter((l) => !l.filter);
        const specs = S.voices.gun.layers.filter((l) => l.tone);
        expect(tones).toHaveLength(specs.length);
        tones.forEach((tone, i) => expect(tone.peak / Math.SQRT2).toBeCloseTo(specs[i].gain, 9));
    });
});

describe('THE GUN IS A LOW CHUG, NOT A HISS (PRD 17.5, PLANNING 10)', () => {
    async function gunLayers(voice = 'gun') {
        const audio = make();
        audio.setOn(true);
        const before = record.nodes.length;
        audio.play([{ voice, delay: 0, gain: 1, pan: 0, muffle: null, wet: 0, rate: 1 }]);
        return layersOf(record.nodes.slice(before));
    }

    test('under five per cent of one round\'s energy is above two kilohertz, where the ear is sharpest', async () => {
        const layers = await gunLayers();
        const rate = ctx().sampleRate;
        const all = layers.reduce((sum, l) => sum + energy(l, rate), 0);
        const high = layers.reduce((sum, l) => sum + energy(l, rate, 2000), 0);
        expect(high / all).toBeLessThan(0.05);
        // And there is a crack at all: not a dull thud with nothing on top.
        expect(high / all).toBeGreaterThan(0.002);
    });

    test('most of it is below 500 hertz, and a phone still gets a body between 500 and 2000', async () => {
        const layers = await gunLayers();
        const rate = ctx().sampleRate;
        const all = layers.reduce((sum, l) => sum + energy(l, rate), 0);
        const low = layers.reduce((sum, l) => sum + energy(l, rate, 0, 500), 0);
        const middle = layers.reduce((sum, l) => sum + energy(l, rate, 500, 2000), 0);
        expect(low / all).toBeGreaterThan(0.6);
        expect(middle / all).toBeGreaterThan(0.05);
    });

    test('A PHONE STILL HEARS A FOOTFALL: between 500 and 2000 hertz a near one is at least as loud as a round of the gun', async () => {
        // A handset plays almost nothing under 500 hertz, and a footfall is
        // nearly all down there. What a phone gets of it is its crunch.
        // Loudness is power, not energy (a footfall is long), so each is
        // taken at its height, every layer at its peak together.
        const rate = 48000;
        const gun = await gunLayers('gun');
        const foot = await gunLayers('footfall');
        const loudest = (layers) => layers.reduce((s, l) => s + power(l, rate, 500, 2000), 0);
        expect(loudest(foot)).toBeGreaterThanOrEqual(loudest(gun));
    });

    test('flak is the same kind of sound, heavier', async () => {
        const rate = 48000;
        const gun = await gunLayers('gun');
        const flak = await gunLayers('flak');
        const sum = (layers, lo, hi) => layers.reduce((s, l) => s + energy(l, rate, lo, hi), 0);
        expect(sum(flak, 2000, 24000) / sum(flak, 0, 24000)).toBeLessThan(0.05);
        expect(sum(flak, 0, 24000)).toBeGreaterThan(sum(gun, 0, 24000));
    });
});

describe('A CROWD OF SMALL SOUNDS NEVER CROWDS OUT THE ONES THAT MATTER', () => {
    test('past the cap, chips on stone wait for room, and the gun and a footfall still sound', async () => {
        const audio = make();
        audio.setOn(true);
        const chips = Array.from({ length: 100 }, () => cueOf('stone', spot(300), EYE, S, { rng: still }));
        expect(audio.play(chips)).toBe(S.cap);
        expect(audio.state()).toMatchObject({ live: S.cap, dropped: 100 - S.cap });
        expect(audio.play([cueOf('gun', null, EYE, S, { rng: still }), cueOf('footfall', spot(300), EYE, S, { rng: still })])).toBe(2);
        expect(audio.play([cueOf('stone', spot(300), EYE, S, { rng: still })])).toBe(0);
        // Once they have sounded, there is room again.
        ctx().currentTime += 10;
        expect(audio.play([cueOf('stone', spot(300), EYE, S, { rng: still })])).toBe(1);
    });

    test('a phone has a smaller cap and a shorter echo', () => {
        const audio = make({ mobile: true });
        audio.setOn(true);
        const chips = Array.from({ length: 60 }, () => cueOf('stone', spot(300), EYE, S, { rng: still }));
        expect(audio.play(chips)).toBe(S.mobileCap);
        const room = record.buffers.find((b) => b.numberOfChannels === 2);
        expect(room.length).toBe(Math.floor(48000 * S.reverb.mobileSeconds));
    });
});

describe('THE BED', () => {
    const B = S.bed;
    const G = B.wind.gusts;
    /** The bed's parts, found by their wiring: the rumble's lowpass leads to
     *  the bus, and a wind band leads through the wind's level and the gust
     *  gain to the same bus. */
    async function bedOn() {
        const audio = make();
        audio.setOn(true);
        await settle();
        const low = record.nodes.find((n) => n.kind === 'filter' && n.type === 'lowpass' && n.frequency.value === B.rumble.hz);
        const rumble = low.to[0].to[0];
        const bus = rumble.to[0];
        const band = record.nodes.find((n) => n.kind === 'filter' && n.type === 'bandpass' && n.frequency.value === B.wind.bands[0].hz);
        const wind = band.to[0].to[0];
        const gust = wind.to[0];
        return { audio, bus, wind, gust, rumble };
    }

    test('wind and rumble start when the sound does and run on their own, looping, and nothing in them swells forever', async () => {
        const { bus, gust } = await bedOn();
        const loops = record.nodes.filter((n) => n.kind === 'source' && n.loop);
        expect(loops).toHaveLength(B.wind.bands.length + 1);
        for (const source of loops) {
            expect(source.started).toBeDefined();
            expect(source.stopped).toBeUndefined();
            expect(reaches(source, bus)).toBe(true);
        }
        expect(gust.to[0]).toBe(bus);
        // No slow oscillator anywhere in the bed: the gusts are a schedule.
        expect(record.nodes.filter((n) => n.kind === 'oscillator')).toHaveLength(0);
    });

    test('THE GUSTS ARE SCHEDULED AHEAD on the audio clock, one at a time, between the floor and a gust\'s top', async () => {
        const { gust } = await bedOn();
        const events = gust.gain.calls.filter((c) => c[0] === 'target');
        // It starts at the floor: a breath, not a gust.
        expect(gust.gain.values[0]).toBe(G.floor);
        expect(events.length).toBeGreaterThanOrEqual(2);
        const last = events[events.length - 1];
        expect(last[2]).toBeGreaterThan(ctx().currentTime + G.ahead / 2);
        for (let i = 0; i < events.length; i++) {
            expect(events[i][1]).toBeGreaterThanOrEqual(G.floor);
            expect(events[i][1]).toBeLessThanOrEqual(Math.max(...G.peak));
            if (i) expect(events[i][2]).toBeGreaterThan(events[i - 1][2]);
        }
        // Up and down by turns.
        events.forEach((e, i) => expect(e[1] === G.floor).toBe(i % 2 === 1));
    });

    test('more gusts are scheduled only once half of those ahead have been used', async () => {
        const { audio, gust } = await bedOn();
        const count = () => gust.gain.calls.length;
        const first = count();
        ctx().currentTime += G.ahead * 0.3;
        audio.bed({ weather: 0, firing: false });
        expect(count()).toBe(first);
        ctx().currentTime += G.ahead;
        audio.bed({ weather: 0, firing: false });
        expect(count()).toBeGreaterThan(first);
        const events = gust.gain.calls.filter((c) => c[0] === 'target');
        expect(events[events.length - 1][2]).toBeGreaterThan(ctx().currentTime + G.ahead / 2);
    });

    test('a steady storm is not an event a frame for the audio thread', async () => {
        const { audio } = await bedOn();
        const count = () => record.nodes.reduce((sum, n) => sum + (n.gain ? n.gain.calls.length : 0), 0);
        audio.bed({ weather: 0.6, firing: false });
        const after = count();
        for (let i = 0; i < 120; i++) audio.bed({ weather: 0.6 + i * 1e-6, firing: false });
        expect(count()).toBe(after);
    });

    test('the wind follows the storm, and the board can take the bed away', async () => {
        const { audio, wind, rumble } = await bedOn();
        audio.bed({ weather: 1 });
        expect(lastTarget(wind.gain)[1]).toBeCloseTo(B.wind.storm, 9);
        audio.bed({ weather: 1, off: true });
        expect(lastTarget(wind.gain)[1]).toBe(0);
        expect(lastTarget(rumble.gain)[1]).toBe(0);
    });

    test('A TITAN\'S FALL STEPS THE BED AND THE SETTING BACK TOGETHER, and the bed\'s state says so', async () => {
        const { audio, bus } = await bedOn();
        const setting = record.nodes.find((n) => n.kind === 'gain' && n !== bus && n.gain.value === S.setting);
        audio.bed({ weather: 0, fallen: true });
        expect(lastTarget(bus.gain)[1]).toBeCloseTo(B.fall.duck, 12);
        expect(lastTarget(setting.gain)[1]).toBeCloseTo(S.setting * B.fall.duck, 12);
        expect(audio.state().bed.duck).toBeCloseTo(B.fall.duck, 12);
        audio.bed({ weather: 0, fallen: true, firing: true });
        expect(lastTarget(bus.gain)[1]).toBeCloseTo(B.fall.duck * B.duck, 12);
        audio.bed({ weather: 0 });
        expect(lastTarget(bus.gain)[1]).toBe(1);
    });

    test('FIRING STEPS THE BED AND THE SETTING BACK TOGETHER, quickly, and letting go brings them back slowly', async () => {
        const { audio, bus } = await bedOn();
        const setting = record.nodes.find((n) => n.kind === 'gain' && n !== bus && n.gain.value === S.setting);
        expect(setting).toBeTruthy();
        audio.bed({ weather: 0, firing: true });
        expect([lastTarget(bus.gain)[1], lastTarget(bus.gain)[3]]).toEqual([B.duck, B.attack]);
        expect([lastTarget(setting.gain)[1], lastTarget(setting.gain)[3]]).toEqual([S.setting * B.duck, B.attack]);
        audio.bed({ weather: 0, firing: false });
        expect([lastTarget(bus.gain)[1], lastTarget(bus.gain)[3]]).toEqual([1, B.release]);
        expect([lastTarget(setting.gain)[1], lastTarget(setting.gain)[3]]).toEqual([S.setting, B.release]);
        expect(B.release).toBeGreaterThan(B.attack * 5);
        expect(S.setting).toBeLessThan(1);
    });
});

describe('ROUND 2 IN THE GRAPH', () => {
    async function on() {
        const audio = make();
        audio.setOn(true);
        await settle();
        return audio;
    }

    test('A MOVING SOUND IS MOVED: its level, side, dullness and every pitch in it follow its path', async () => {
        const audio = await on();
        const cue = pathCue('jet', (t) => [-800 + 200 * t, 200, -300], 0, 8, 0, EYE, S, { rng: still });
        const before = record.nodes.length;
        audio.play([cue]);
        const nodes = record.nodes.slice(before);
        const t0 = ctx().currentTime + S.ahead + cue.delay;
        const out = nodes[0];
        const ramps = out.gain.calls.filter((c) => c[0] === 'linear');
        expect(ramps).toHaveLength(cue.path.length - 1);
        ramps.forEach((r, i) => {
            expect(r[1]).toBeCloseTo(cue.path[i + 1].gain, 9);
            expect(r[2]).toBeCloseTo(t0 + cue.path[i + 1].at, 9);
        });
        const pan = nodes.find((n) => n.kind === 'panner');
        expect(pan.pan.calls.filter((c) => c[0] === 'linear').map((c) => c[1])).toEqual(cue.path.slice(1).map((p) => p.pan));
        const air = nodes.find((n) => n.kind === 'filter' && n.type === 'lowpass' && n.Q.value === S.air.q && n.frequency.calls.length > 2);
        expect(air.frequency.calls.filter((c) => c[0] === 'exp').map((c) => c[1])).toEqual(cue.path.slice(1).map((p) => p.muffle));
        for (const layer of layersOf(nodes)) {
            const base = S.voices.jet.layers.find((l) => Math.abs(l.hz * cue.rate * cue.path[0].rate - layer.filter.frequency.calls[0][1]) < 1e-6);
            expect(base).toBeTruthy();
            const pitched = layer.filter.frequency.calls.filter((c) => c[0] === 'exp').map((c) => c[1]);
            pitched.forEach((hz, i) => expect(hz).toBeCloseTo(base.hz * cue.rate * cue.path[i + 1].rate, 6));
        }
        // It holds for the whole way.
        for (const layer of layersOf(nodes)) expect(layer.hold).toBeCloseTo(cue.length - layer.attack, 6);
    });

    test('A TREMBLE CAN NEVER OPEN A CLOSED LAYER: it moves a gain of its own, between none and all, before the envelope', async () => {
        const audio = await on();
        const before = record.nodes.length;
        audio.play([cueOf('roar', [0, 85, -300], EYE, S, { rng: still, size: 100 })]);
        const nodes = record.nodes.slice(before);
        const trembling = layersOf(nodes).filter((l) => l.trem);
        expect(trembling.length).toBe(S.voices.roar.layers.filter((l) => l.tremolo).length);
        for (const layer of trembling) {
            const wobble = nodes.find((n) => isWobble(n) && n.to[0].to[0] === layer.trem.gain);
            expect(wobble).toBeTruthy();
            const depth = wobble.to[0].gain.value;
            expect(layer.trem.gain.value + depth).toBeLessThanOrEqual(1 + 1e-9);
            expect(layer.trem.gain.value - depth).toBeGreaterThanOrEqual(-1e-9);
            // And nothing wobbles the envelope itself.
            expect(nodes.some((n) => isWobble(n) && n.to[0].to[0] === layer.env.gain)).toBe(false);
            expect(wobble.stopped).toBeCloseTo(layer.source.stopped, 9);
        }
        // The vibrato moves the tone's detune, in cents.
        const vib = nodes.find((n) => isWobble(n) && n.to[0].gain.value === S.voices.roar.layers[0].vibrato.cents);
        expect(vib).toBeTruthy();
    });

    test('a repair crackles for as long as it takes, and then lets go', async () => {
        const audio = await on();
        const before = record.nodes.length;
        audio.play([cueOf('weld', null, EYE, S, { rng: still, length: 5 })]);
        for (const layer of layersOf(record.nodes.slice(before))) {
            expect(layer.attack + layer.hold).toBeCloseTo(5, 9);
            expect(layer.source.stopped).toBeGreaterThan(layer.start + 5);
        }
        // Beside the gun, a little to the right.
        expect(record.nodes.slice(before).find((n) => n.kind === 'panner').pan.value).toBe(S.voices.weld.pan);
    });

    test('a cue sent to the setting\'s bus goes there, and its own bus otherwise', async () => {
        const audio = await on();
        const setting = record.nodes.find((n) => n.kind === 'gain' && n.gain.value === S.setting);
        const before = record.nodes.length;
        audio.play([cueOf('blast', [0, 0, -500], EYE, S, { rng: still, bus: 'setting' }), cueOf('blast', [0, 0, -500], EYE, S, { rng: still })]);
        const outs = record.nodes.slice(before).filter((n) => n.kind === 'panner' || (n.kind === 'filter' && n.to.some((t) => t.kind === 'gain' && t !== n)));
        const toSetting = record.nodes.slice(before).filter((n) => n.to.includes(setting));
        expect(toSetting).toHaveLength(1);
        expect(outs.length).toBeGreaterThan(0);
    });

    test('CUT: a new run stops everything the last one scheduled, footfalls on their way and aircraft included, and the bed plays on', async () => {
        const audio = await on();
        const loops = record.nodes.filter((n) => n.kind === 'source' && n.loop && n.stopped === undefined);
        const before = record.nodes.length;
        audio.play([
            cueOf('footfall', [0, 0, -600], EYE, S, { rng: still, size: 100 }),
            pathCue('jet', (t) => [-800 + 200 * t, 200, -300], 0, 8, 0, EYE, S, { rng: still }),
            cueOf('bomb', [0, 14, -400], EYE, S, { rng: still, after: 9 })
        ]);
        const made = record.nodes.slice(before);
        expect(audio.state().live).toBe(3);
        const now = ctx().currentTime;
        expect(audio.cut()).toBe(3);
        expect(audio.state().live).toBe(0);
        for (const source of made.filter((n) => n.kind === 'oscillator' || n.kind === 'source')) {
            expect(source.stopped).toBeLessThanOrEqual(now + 0.15 + 1e-9);
        }
        for (const out of made.filter((n) => n.kind === 'gain' && n.gain.calls.some((c) => c[0] === 'cancel'))) {
            expect(lastTarget(out.gain)[1]).toBe(0);
        }
        expect(made.filter((n) => n.kind === 'gain' && n.gain.calls.some((c) => c[0] === 'cancel'))).toHaveLength(3);
        for (const loop of loops) expect(loop.stopped).toBeUndefined();
        // Nothing to cut is nothing cut, and a page with no sound has nothing.
        expect(audio.cut()).toBe(0);
        expect(make().cut()).toBe(0);
    });
});

describe('THE ECHO\'S ROOM (fillReverb)', () => {
    const R = S.reverb;
    const RATE = 48000;
    let seed = 1;
    const rng = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
    };
    const room = () => {
        const data = [new Float32Array(Math.floor(RATE * R.seconds))];
        fillReverb(data, RATE, R, R.seconds, rng);
        return data[0];
    };
    const rms = (a) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);

    test('silent for its predelay, then falling sixty decibels over its length', () => {
        const data = room();
        const pre = Math.floor(R.predelay * RATE);
        expect(data.slice(0, pre).every((v) => v === 0)).toBe(true);
        const tenth = Math.floor((data.length - pre) / 10);
        const first = rms(data.slice(pre, pre + tenth));
        const last = rms(data.slice(data.length - tenth));
        expect(first).toBeGreaterThan(0);
        expect(20 * Math.log10(last / first)).toBeLessThan(-40);
    });

    test('and darkening as it falls: less of its change from one sample to the next, for its level', () => {
        const data = room();
        const pre = Math.floor(R.predelay * RATE);
        const brightness = (a) => {
            let d = 0;
            for (let i = 1; i < a.length; i++) d += (a[i] - a[i - 1]) ** 2;
            return Math.sqrt(d / (a.length - 1)) / rms(a);
        };
        const span = 4800;
        expect(brightness(data.slice(pre + 20 * span, pre + 21 * span))).toBeLessThan(brightness(data.slice(pre, pre + span)) * 0.6);
    });
});
