// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The sound, played (www/nightmare/js/audio.js, TASKS N2), against a
 * recording AudioContext (tests/helpers/fake-audio.mjs).
 *
 * FIRST ABOUT SILENCE, as the PRD is (8.2): no AudioContext until the
 * visitor chooses a way to listen, a browser without Web Audio or one that
 * refuses left quiet and unbroken, each of the three silences holding the
 * master at nothing, and a silent night put to sleep.
 *
 * THEN ABOUT PLACE, which is what this engine adds to the Titans'. With
 * headphones a voice that has a place goes through a panner set to HRTF, at
 * that place, with the panner's own falloff switched off, and the listener
 * is turned to the view. On speakers the same voice is panned left or
 * right. The fire is placed like any voice. All of it read back from the
 * graph the code built.
 *
 * THEN THE SOUND ITSELF: every filter's Q chosen, a layer's gain made its
 * loudness whatever its filter's width (measured with this file's OWN copy
 * of the Web Audio spec's filter, not sound.js's), and nothing piling up.
 */
import { installFakeAudio, endAll, reaches } from './helpers/fake-audio.mjs';

const { createAudio, fillReverb } = await import('../www/nightmare/js/audio.js');
const K = await import('../www/nightmare/js/sound.js');
const { NIGHTMARE_CONFIG: CONFIG } = await import('../www/nightmare/js/config.js');

const S = CONFIG.sound;
const DEG = Math.PI / 180;
const EAR = { x: 0, y: CONFIG.seat.eyeHeight, z: 0 };
const FIRE = [CONFIG.fire.at.x, CONFIG.fire.at.y, CONFIG.fire.at.z];
const LISTENER = { ...EAR, yaw: 0 };
const spot = (range, degrees = 180, height = 0.05) => [Math.sin(degrees * DEG) * range, height, -Math.cos(degrees * DEG) * range];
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
    return createAudio(S, { ear: EAR, fire: FIRE, win: () => win, nav: () => nav, rng: still, timers, ...options });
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
const kinds = (nodes, kind) => nodes.filter((n) => n.kind === kind);
const place = (panner) => [panner.positionX.value, panner.positionY.value, panner.positionZ.value];

/** Play one cue and give back the nodes made for it. */
function played(audio, cue) {
    const before = record.nodes.length;
    expect(audio.play([cue])).toBe(1);
    return record.nodes.slice(before);
}

// ---- This file's own Web Audio filter (the spec's RBJ cookbook) -----------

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

/** The share of white noise's power a filter node passes. */
function passed(filter, rate) {
    const n = 4000;
    let sum = 0;
    for (let i = 0; i < n; i++) sum += response(filter.type, filter.frequency.value, filter.Q.value, (i + 0.5) / n * rate / 2, rate);
    return sum / n;
}

// ---- Silence ----------------------------------------------------------------------

describe('silent until the visitor chooses', () => {
    test('nothing is built, and nothing is held, until a way to listen is chosen', () => {
        const audio = make();
        expect(record.contexts).toHaveLength(0);
        expect(audio.mode()).toBe('none');
        expect(audio.isOn()).toBe(false);
        // Everything is safe to call on a night nobody is listening to.
        expect(audio.play([K.cueOf('step', spot(5), LISTENER, S)])).toBe(0);
        expect(audio.listen(0.4, 0.1)).toBe(false);
        expect(audio.wake()).toBe(false);
        expect(audio.cut()).toBe(0);
        audio.bed({ fuel: 1 });
        audio.silence({ held: true, over: false });
        audio.setVolume(0.5);
        expect(record.contexts).toHaveLength(0);
        expect(audio.state()).toMatchObject({ mode: 'none', on: false, built: false, level: 0, live: 0, fire: null });
    });

    test('choosing no sound builds nothing either', () => {
        const audio = make();
        audio.setMode('none');
        audio.setMode('very loud');
        expect(record.contexts).toHaveLength(0);
        expect(audio.mode()).toBe('none');
    });

    test('choosing headphones or speakers builds it once, and brings the master up', () => {
        for (const mode of ['headphones', 'speakers']) {
            win = {};
            record = installFakeAudio(win);
            const audio = make();
            expect(audio.setMode(mode)).toBe(mode);
            expect(record.contexts).toHaveLength(1);
            expect(audio.state()).toMatchObject({ mode, on: true, built: true, level: S.master });
            // From nothing, so it never starts with a bang.
            expect(masterOf().gain.values[0]).toBe(0);
            expect(lastTarget(masterOf().gain)[1]).toBe(S.master);
            // Choosing again builds no second one.
            audio.setMode(mode);
            expect(record.contexts).toHaveLength(1);
            expect(record.resumed).toBeGreaterThan(0);
        }
    });

    test('a way to listen chosen FOR the visitor waits for their first press', () => {
        const audio = make();
        audio.setMode('headphones', { chosen: false });
        expect(audio.mode()).toBe('headphones');
        expect(record.contexts).toHaveLength(0);
        expect(nav.audioSession.type).toBe('auto');
        expect(audio.wake()).toBe(true);
        expect(record.contexts).toHaveLength(1);
        expect(nav.audioSession.type).toBe('playback');
    });

    test('an iPhone is asked to play through its ring switch while the sound is on, and not after', () => {
        const audio = make();
        audio.setMode('speakers');
        expect(nav.audioSession.type).toBe('playback');
        audio.setMode('none');
        expect(nav.audioSession.type).toBe('auto');
        // A browser with no such thing is simply left alone.
        nav = {};
        expect(() => make().setMode('headphones')).not.toThrow();
        nav = null;
        expect(() => make().setMode('headphones')).not.toThrow();
    });

    test('a browser with no Web Audio, or one that refuses, is a quiet night and not a broken one', () => {
        win = {};
        const none = make();
        expect(none.setMode('headphones')).toBe('headphones');
        expect(none.state()).toMatchObject({ built: false, failed: true });
        expect(none.play([K.cueOf('step', spot(5), LISTENER, S)])).toBe(0);
        expect(none.wake()).toBe(false);

        win = {};
        installFakeAudio(win, { throws: true });
        const refused = make();
        expect(() => refused.setMode('speakers')).not.toThrow();
        expect(refused.state()).toMatchObject({ built: false, failed: true });
        // Asked once, and not again on every press.
        refused.wake();
        expect(refused.state().failed).toBe(true);
    });
});

describe('the three silences', () => {
    test('held is silence, and coming back from it is sound again', () => {
        const audio = make();
        audio.setMode('headphones');
        audio.silence({ held: true, over: false });
        expect(audio.state().level).toBe(0);
        expect(lastTarget(masterOf().gain)[1]).toBe(0);
        expect(audio.play([K.cueOf('step', spot(5), LISTENER, S)])).toBe(0);
        audio.silence({ held: false, over: false });
        expect(lastTarget(masterOf().gain)[1]).toBe(S.master);
        expect(audio.play([K.cueOf('step', spot(5), LISTENER, S)])).toBe(1);
    });

    test('COMING BACK FROM A PAUSE NEVER UN-MUTES SOMEONE WHO CHOSE SILENCE', () => {
        const audio = make();
        audio.setMode('speakers');
        audio.silence({ held: true, over: false });
        audio.setMode('none');
        audio.silence({ held: false, over: false });
        expect(audio.state().level).toBe(0);
        expect(lastTarget(masterOf().gain)[1]).toBe(0);
        // And choosing sound while it is held does not sound until it is let go.
        audio.silence({ held: true, over: false });
        audio.setMode('headphones');
        expect(audio.state().level).toBe(0);
        audio.silence({ held: false, over: false });
        expect(audio.state().level).toBe(S.master);
    });

    test('a night that is over fades out slowly, and a pause quickly', () => {
        const audio = make();
        audio.setMode('headphones');
        audio.silence({ held: false, over: true });
        expect(lastTarget(masterOf().gain)).toEqual(['target', 0, ctx().currentTime + S.ahead, S.overFade]);
        audio.silence({ held: false, over: false });
        audio.silence({ held: true, over: false });
        expect(lastTarget(masterOf().gain)[3]).toBe(S.fade);
        expect(S.overFade).toBeGreaterThan(S.fade * 5);
    });

    test('a silent night is put to sleep, and a press wakes it', async () => {
        const audio = make();
        audio.setMode('headphones');
        await settle();
        expect(ctx().state).toBe('running');
        audio.silence({ held: true, over: false });
        expect(record.suspended).toBe(0);
        expect(timers.list.filter((t) => !t.done)).toHaveLength(1);
        expect(timers.list[timers.list.length - 1].ms).toBe(S.sleepAfter * 1000);
        timers.runAll();
        await settle();
        expect(record.suspended).toBe(1);
        expect(ctx().state).toBe('suspended');
        // Let go before it slept: it never does.
        audio.silence({ held: false, over: false });
        await settle();
        audio.silence({ held: true, over: false });
        audio.silence({ held: false, over: false });
        timers.runAll();
        expect(record.suspended).toBe(1);
        expect(audio.wake()).toBe(true);
    });

    test('the visitor\'s volume scales it, is held to its range, and nothing at all is silence', () => {
        const audio = make();
        audio.setMode('speakers');
        expect(audio.setVolume(0.5)).toBe(0.5);
        expect(lastTarget(masterOf().gain)[1]).toBeCloseTo(S.master * 0.5, 12);
        expect(audio.setVolume(7)).toBe(1);
        expect(audio.setVolume(-1)).toBe(0);
        expect(audio.state().level).toBe(0);
        expect(audio.setVolume('loud')).toBe(0);
    });
});

// ---- Place ------------------------------------------------------------------------

describe('WITH HEADPHONES A SOUND IS WHERE IT IS', () => {
    test('a voice with a place goes through a panner set to HRTF, at that place', () => {
        const audio = make();
        audio.setMode('headphones');
        for (const at of [spot(12, 180), spot(30, -90), spot(2, 45, 1.6)]) {
            const nodes = played(audio, K.cueOf('step', at, LISTENER, S, { rng: still }));
            const panners = kinds(nodes, 'panner3d');
            expect(panners).toHaveLength(1);
            expect(panners[0].panningModel).toBe('HRTF');
            expect(place(panners[0])).toEqual(at);
            // And is not also panned left and right.
            expect(kinds(nodes, 'panner')).toHaveLength(0);
        }
        expect(audio.state().placed).toBe(3);
    });

    test('THE PANNER\'S OWN FALLOFF IS OFF: the ear has already done the distance', () => {
        const audio = make();
        audio.setMode('headphones');
        played(audio, K.cueOf('knock', spot(40, -45, 1.4), LISTENER, S, { rng: still }));
        played(audio, K.cueOf('stepNear', spot(2), LISTENER, S, { rng: still }));
        const panners = kinds(record.nodes, 'panner3d');
        expect(panners.length).toBeGreaterThanOrEqual(3);
        for (const panner of panners) expect(panner.rolloffFactor).toBe(0);
        // The distance is in the cue: the far knock is made quieter by it.
        const far = K.cueOf('knock', spot(40, -45, 1.4), LISTENER, S, { rng: still });
        expect(far.gain).toBeLessThan(0.3);
    });

    test('it reaches the figures\' part of the mix through its panner, and the echo before it', () => {
        const audio = make();
        audio.setMode('headphones');
        const nodes = played(audio, K.cueOf('step', spot(20), LISTENER, S, { rng: still }));
        const panner = kinds(nodes, 'panner3d')[0];
        const out = nodes[0];
        expect(reaches(out, panner)).toBe(true);
        expect(reaches(panner, masterOf())).toBe(true);
        // The echo's share leaves before the panner, so the echo is all round.
        const convolver = record.nodes.find((n) => n.kind === 'convolver');
        const send = nodes.find((n) => n.kind === 'gain' && n !== out && reaches(n, convolver));
        expect(send).toBeDefined();
        expect(send.gain.value).toBeCloseTo(K.cueOf('step', spot(20), LISTENER, S, { rng: still }).wet, 12);
        expect(reaches(panner, convolver)).toBe(false);
    });

    test('a voice with no place is not placed at all', () => {
        const audio = make();
        audio.setMode('headphones');
        const nodes = played(audio, K.cueOf('tick', null, LISTENER, S, { rng: still }));
        expect(kinds(nodes, 'panner3d')).toHaveLength(0);
        expect(kinds(nodes, 'panner')).toHaveLength(0);
    });

    test('the listener sits at the ear and is turned to the view', () => {
        const audio = make();
        audio.setMode('headphones');
        const L = ctx().listener;
        expect([L.positionX.value, L.positionY.value, L.positionZ.value]).toEqual([EAR.x, EAR.y, EAR.z]);
        for (const [yaw, pitch] of [[90, 0], [-135, 20], [180, -30]]) {
            expect(audio.listen(yaw * DEG, pitch * DEG)).toBe(true);
            const axes = K.listenerAxes(yaw * DEG, pitch * DEG);
            expect([L.forwardX.value, L.forwardY.value, L.forwardZ.value]).toEqual(axes.forward);
            expect([L.upX.value, L.upY.value, L.upZ.value]).toEqual(axes.up);
        }
        // Looking behind, ahead is +z.
        audio.listen(Math.PI, 0);
        expect(L.forwardZ.value).toBeCloseTo(1, 12);
    });

    test('the audio thread is told only when the view has turned enough to hear', () => {
        const audio = make();
        audio.setMode('headphones');
        const L = ctx().listener;
        expect(audio.listen(0.5, 0)).toBe(true);
        const sent = L.forwardX.values.length;
        expect(audio.listen(0.5 + S.listen.turn / 2, 0)).toBe(false);
        expect(audio.listen(0.5, S.listen.turn / 2)).toBe(false);
        expect(L.forwardX.values.length).toBe(sent);
        expect(audio.listen(0.5 + S.listen.turn * 2, 0)).toBe(true);
        expect(L.forwardX.values.length).toBe(sent + 1);
        // Well under a degree: a slow turn is still followed.
        expect(S.listen.turn).toBeLessThan(0.5 * DEG);
    });

    test('an older browser, with a listener and a panner that take methods and not parameters, is turned and placed all the same', () => {
        const audio = make();
        const calls = [];
        const Ctx = win.AudioContext;
        win.AudioContext = class extends Ctx {
            constructor() {
                super();
                this.listener = {
                    setPosition: (...v) => calls.push(['position', ...v]),
                    setOrientation: (...v) => calls.push(['orientation', ...v])
                };
            }

            createPanner() {
                const panner = super.createPanner();
                delete panner.positionX;
                delete panner.positionY;
                delete panner.positionZ;
                panner.setPosition = (...v) => { panner.at = v; };
                return panner;
            }
        };
        audio.setMode('headphones');
        expect(calls[0]).toEqual(['position', EAR.x, EAR.y, EAR.z]);
        audio.listen(90 * DEG, 0);
        const axes = K.listenerAxes(90 * DEG, 0);
        expect(calls[calls.length - 1]).toEqual(['orientation', ...axes.forward, ...axes.up]);
        const at = spot(9, 135);
        const nodes = played(audio, K.cueOf('step', at, LISTENER, S, { rng: still }));
        expect(kinds(nodes, 'panner3d')[0].at).toEqual(at);
    });

    test('only so many voices are placed at once, and the rest are still heard, left and right', () => {
        const audio = make();
        audio.setMode('headphones');
        const cues = Array.from({ length: S.placed + 3 }, (_, i) => K.cueOf('snap', spot(10 + i, 90), LISTENER, S, { rng: still }));
        expect(audio.play(cues)).toBe(cues.length);
        const state = audio.state();
        expect(state.placed).toBe(S.placed);
        expect(state.live).toBe(cues.length);
        // The fire's own panner, and one for each placed voice.
        expect(kinds(record.nodes, 'panner3d')).toHaveLength(S.placed + 1);
        // A phone places fewer.
        expect(S.mobilePlaced).toBeLessThan(S.placed);
    });
});

describe('ON SPEAKERS A SOUND IS TO ONE SIDE', () => {
    test('a voice with a place is panned left or right of the view, and nothing is placed', () => {
        const audio = make();
        audio.setMode('speakers');
        const right = K.cueOf('step', spot(12, 90), LISTENER, S, { rng: still });
        const nodes = played(audio, right);
        expect(kinds(nodes, 'panner3d')).toHaveLength(0);
        expect(kinds(nodes, 'panner')).toHaveLength(1);
        expect(kinds(nodes, 'panner')[0].pan.value).toBeCloseTo(S.pan.width, 9);
        const left = played(audio, K.cueOf('step', spot(12, -90), LISTENER, S, { rng: still }));
        expect(kinds(left, 'panner')[0].pan.value).toBeCloseTo(-S.pan.width, 9);
        expect(kinds(record.nodes, 'panner3d')).toHaveLength(0);
        expect(audio.state().placed).toBe(0);
    });

    test('a voice dead ahead or dead behind needs no panner', () => {
        const audio = make();
        audio.setMode('speakers');
        const nodes = played(audio, K.cueOf('step', spot(12, 0), LISTENER, S, { rng: still }));
        expect(kinds(nodes, 'panner')).toHaveLength(0);
    });
});

describe('THE FIRE IS PLACED TOO', () => {
    /** The fire's level: the gain every fire band feeds. */
    const fireNodes = () => {
        const filters = kinds(record.nodes, 'filter').filter((f) => S.bed.fire.bands.some((band) => band.hz === f.frequency.value && band.type === f.type));
        const level = record.nodes.find((n) => n.kind === 'gain' && filters.every((f) => f.to[0].to.includes(n)));
        return { filters, level };
    };

    test('with headphones its roar comes from where the fire is', () => {
        const audio = make();
        audio.setMode('headphones');
        const { filters, level } = fireNodes();
        expect(filters).toHaveLength(S.bed.fire.bands.length);
        const panner = level.to.find((n) => n.kind === 'panner3d');
        expect(panner).toBeDefined();
        expect(panner.panningModel).toBe('HRTF');
        expect(panner.rolloffFactor).toBe(0);
        expect(place(panner)).toEqual(FIRE);
        expect(audio.state().fire).toBe('placed');
    });

    test('on speakers it moves to the side the fire is on as the view turns', () => {
        const audio = make();
        audio.setMode('speakers');
        const { level } = fireNodes();
        const pan = level.to.find((n) => n.kind === 'panner');
        expect(pan).toBeDefined();
        expect(audio.state().fire).toBe('stereo');
        // At home the fire is dead ahead.
        expect(pan.pan.value).toBeCloseTo(0, 9);
        // Turned a quarter to the right, it is on the left.
        audio.listen(90 * DEG, 0);
        expect(lastTarget(pan.pan)[1]).toBeCloseTo(-S.pan.width, 9);
        audio.listen(-90 * DEG, 0);
        expect(lastTarget(pan.pan)[1]).toBeCloseTo(S.pan.width, 9);
    });

    test('changing the way of listening moves the fire from one to the other', () => {
        const audio = make();
        audio.setMode('headphones');
        const { level } = fireNodes();
        const placed = level.to.find((n) => n.kind === 'panner3d');
        audio.setMode('speakers');
        expect(placed.disconnected).toBe(true);
        expect(audio.state().fire).toBe('stereo');
        expect(record.contexts).toHaveLength(1);
        audio.setMode('headphones');
        expect(audio.state().fire).toBe('placed');
        // Silence and back does not lose it.
        audio.setMode('none');
        audio.setMode('headphones');
        expect(audio.state().fire).toBe('placed');
        expect(record.contexts).toHaveLength(1);
    });
});

// ---- The sound itself ---------------------------------------------------------------

describe('the graph', () => {
    test('it is five parts of a mix, through a limiter, to the master', () => {
        const audio = make();
        audio.setMode('headphones');
        const limiter = record.nodes.find((n) => n.kind === 'compressor');
        expect(limiter.threshold.value).toBe(S.limiter.threshold);
        expect(limiter.ratio.value).toBe(S.limiter.ratio);
        expect(limiter.to).toContain(masterOf());
        const mix = record.nodes.find((n) => n.kind === 'gain' && n.to.includes(limiter));
        const buses = record.nodes.filter((n) => n.kind === 'gain' && n.to.includes(mix) && n.to.length === 1);
        // The four buses and the score's (2026-12-23), and the echo's way
        // back.
        expect(buses.length).toBe(6);
        expect(audio.state().running).toBe('suspended');
    });

    test('the noise is made here, two seconds of it, and the echo is a short one', () => {
        const audio = make();
        audio.setMode('speakers');
        const [noise, room] = record.buffers;
        expect(noise.numberOfChannels).toBe(1);
        expect(noise.length).toBe(48000 * 2);
        expect(room.numberOfChannels).toBe(2);
        expect(room.length).toBe(Math.floor(48000 * S.reverb.seconds));
        // A forest does not ring.
        expect(S.reverb.seconds).toBeLessThan(1.2);
        // A phone's is shorter still.
        win = {};
        record = installFakeAudio(win);
        make({ mobile: true }).setMode('speakers');
        expect(record.buffers[1].length).toBe(Math.floor(48000 * S.reverb.mobileSeconds));
        expect(audio.state().built).toBe(true);
    });

    test('the echo\'s room begins with a moment of nothing and then only ever dies away', () => {
        const data = new Float32Array(48000);
        let seed = 5;
        const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
        fillReverb([data], 48000, S.reverb, 1, rng);
        const pre = Math.floor(S.reverb.predelay * 48000);
        for (let i = 0; i < pre; i++) expect(data[i]).toBe(0);
        const rms = (from, to) => Math.sqrt(data.slice(from, to).reduce((sum, v) => sum + v * v, 0) / (to - from));
        expect(rms(pre, pre + 4800)).toBeGreaterThan(rms(19200, 24000) * 3);
        expect(rms(19200, 24000)).toBeGreaterThan(rms(43200, 48000) * 3);
    });

    test('EVERY FILTER\'S Q IS CHOSEN, never left to the browser\'s default, which rings', () => {
        const audio = make();
        audio.setMode('headphones');
        for (const voice of Object.keys(S.voices)) audio.play([K.cueOf(voice, spot(9), LISTENER, S, { rng: still })]);
        const filters = kinds(record.nodes, 'filter');
        expect(filters.length).toBeGreaterThan(20);
        for (const f of filters) {
            expect(f.Q.assigned).toBe(true);
            if (f.type === 'lowpass' || f.type === 'highpass') expect(f.Q.value).toBeLessThanOrEqual(-3);
        }
    });

    test('a far voice goes through the air\'s lowpass, at the pitch the ear worked out', () => {
        const audio = make();
        audio.setMode('speakers');
        const cue = K.cueOf('step', spot(30), LISTENER, S, { rng: still });
        const nodes = played(audio, cue);
        const air = kinds(nodes, 'filter').find((f) => f.type === 'lowpass' && f.frequency.value === cue.muffle);
        expect(air).toBeDefined();
        expect(air.Q.value).toBe(S.air.q);
        expect(nodes[0].to).toContain(air);
    });

    test('A CRY IS PLAYED AS IT WAS MADE: its own samples, handed over once, at the pitch and the loudness asked for', () => {
        const samples = Float32Array.from([0, 0.5, -0.5, 0]);
        const asked = [];
        const spec = { bus: 'figures', ref: 5, wet: 0, gap: 0, vary: { pitch: 0, level: 0 }, layers: [{ cry: 'moan', gain: 0.03, at: 0.2, attack: 0.002, hold: 1, decay: 0.01 }] };
        const mine = { ...S, voices: { ...S.voices, moan: spec }, cries: { rate: 24000, next: (name) => { asked.push(name); return samples; } } };
        const audio = createAudio(mine, { ear: EAR, fire: FIRE, win: () => win, nav: () => nav, rng: still, timers: handTimers() });
        audio.setMode('speakers');
        const from = record.nodes.length;
        const cue = { ...K.cueOf('moan', null, LISTENER, mine, { rng: still }), gain: 0.5, rate: 0.9 };
        expect(audio.play([cue, cue])).toBe(2);
        const sources = kinds(record.nodes.slice(from), 'source');
        expect(sources).toHaveLength(2);
        expect(asked).toEqual(['moan', 'moan']);
        expect(sources[0].buffer).toBe(sources[1].buffer);
        expect(sources[0].buffer.sampleRate).toBe(24000);
        expect(Array.from(sources[0].buffer.getChannelData(0))).toEqual(Array.from(samples));
        expect([sources[0].loop, sources[0].playbackRate.value]).toEqual([false, 0.9]);
        expect(sources[0].started).toBeCloseTo(10 + S.ahead + 0.2, 6);
        // Nothing between it and its own loudness: no filter.
        const [env] = sources[0].to;
        expect(env.kind).toBe('gain');
        expect(JSON.stringify(env.gain)).toContain('0.015');
        audio.dispose();
    });

    test('A LAYER\'S GAIN IS ITS LOUDNESS, whatever its filter\'s width', () => {
        // Each layer's envelope peak, times the root of what its filter
        // passes, times the noise's own level, is its gain in the config.
        const audio = make();
        audio.setMode('speakers');
        const cue = { ...K.cueOf('knock', null, LISTENER, S, { rng: still }), gain: 1 };
        const nodes = played(audio, cue);
        const spec = S.voices.knock;
        const sources = kinds(nodes, 'source');
        expect(sources).toHaveLength(spec.layers.length);
        sources.forEach((source, i) => {
            const layer = spec.layers[i];
            const filter = source.to[0];
            const env = filter.to[0];
            expect(filter.type).toBe(layer.noise);
            expect(filter.frequency.calls[0]).toEqual(['set', layer.hz, source.started]);
            const peak = env.gain.calls.find((c) => c[0] === 'linear')[1];
            const loudness = peak * Math.sqrt(passed(filter, 48000)) / Math.sqrt(3);
            expect(loudness).toBeCloseTo(layer.gain, 3);
        });
        // The narrow first band needs far more gain than the wide click to
        // be as loud as its number says.
        const peaks = sources.map((source) => source.to[0].to[0].gain.calls.find((c) => c[0] === 'linear')[1] / spec.layers[sources.indexOf(source)].gain);
        expect(peaks[0]).toBeGreaterThan(peaks[2] * 2);
    });

    test('each layer rises, falls and stops on the cue\'s own clock, late by its distance', () => {
        const audio = make();
        audio.setMode('speakers');
        const cue = K.cueOf('knock', spot(34.3, 0, CONFIG.seat.eyeHeight), LISTENER, S, { rng: still });
        const nodes = played(audio, cue);
        const t0 = ctx().currentTime + S.ahead + cue.delay;
        expect(cue.delay).toBeCloseTo(0.1, 6);
        const sources = kinds(nodes, 'source');
        sources.forEach((source, i) => {
            const layer = S.voices.knock.layers[i];
            const start = t0 + (layer.at || 0);
            expect(source.started).toBeCloseTo(start, 9);
            expect(source.stopped).toBeCloseTo(t0 + K.layerEnd(layer), 9);
            const env = source.to[0].to[0];
            expect(env.gain.calls[0]).toEqual(['set', 0, start]);
            expect(env.gain.calls[1][2]).toBeCloseTo(start + layer.attack, 9);
            expect(env.gain.calls[2]).toEqual(['target', 0, start + layer.attack + (layer.hold || 0), layer.decay]);
        });
        // The second knock is the second knock.
        expect(sources[3].started - sources[0].started).toBeCloseTo(S.voices.knock.layers[3].at, 9);
    });

    test('a step\'s pitch moves with the cue, so no two are the same step', () => {
        const audio = make();
        audio.setMode('speakers');
        const cue = { ...K.cueOf('step', null, LISTENER, S, { rng: still }), rate: 1.1 };
        const nodes = played(audio, cue);
        const first = kinds(nodes, 'source')[0].to[0];
        expect(first.frequency.calls[0][1]).toBeCloseTo(S.voices.step.layers[0].hz * 1.1, 9);
    });

    test('when a voice has finished, everything made for it is let go', () => {
        const audio = make();
        audio.setMode('headphones');
        const nodes = played(audio, K.cueOf('step', spot(9), LISTENER, S, { rng: still }));
        expect(nodes.every((n) => !n.disconnected)).toBe(true);
        endAll(record);
        expect(nodes.every((n) => n.disconnected)).toBe(true);
        // The bed is not.
        expect(masterOf().disconnected).toBe(false);
    });

    test('nothing piles up: past the cap a voice is dropped, and room comes back as voices end', () => {
        const audio = make();
        audio.setMode('speakers');
        const cues = Array.from({ length: S.cap + 5 }, () => K.cueOf('tick', null, LISTENER, S, { rng: still }));
        expect(audio.play(cues)).toBe(S.cap);
        expect(audio.state()).toMatchObject({ live: S.cap, played: S.cap, dropped: 5 });
        ctx().currentTime += 5;
        expect(audio.state().live).toBe(0);
        expect(audio.play(cues.slice(0, 3))).toBe(3);
        // A phone's cap is lower.
        expect(S.mobileCap).toBeLessThan(S.cap);
    });

    test('a cut stops everything still sounding, softly, and the bed plays on', () => {
        const audio = make();
        audio.setMode('speakers');
        const nodes = played(audio, K.cueOf('breath', null, LISTENER, S, { rng: still }));
        expect(audio.cut()).toBe(1);
        expect(lastTarget(nodes[0].gain)).toEqual(['target', 0, ctx().currentTime, 0.02]);
        for (const source of kinds(nodes, 'source')) expect(source.stopped).toBeCloseTo(ctx().currentTime + 0.15, 9);
        expect(audio.state().live).toBe(0);
        expect(audio.cut()).toBe(0);
    });

    test('a cue for no voice, or no cue at all, is passed over', () => {
        const audio = make();
        audio.setMode('speakers');
        expect(audio.play([null, { voice: 'yodel', gain: 1 }, K.cueOf('tick', null, LISTENER, S)])).toBe(1);
        expect(audio.play([])).toBe(0);
        expect(audio.play(null)).toBe(0);
    });
});

describe('the bed', () => {
    /** The gain a set of filters feeds through their own gains. */
    const fedBy = (filters) => record.nodes.find((n) => n.kind === 'gain' && filters.length && filters.every((f) => f.to[0].to.includes(n)));

    test('the fire follows the fuel, the wind the weather, and what has not changed is not sent again', () => {
        const audio = make();
        audio.setMode('headphones');
        const fireFilters = kinds(record.nodes, 'filter').filter((f) => S.bed.fire.bands.some((band) => band.hz === f.frequency.value && band.type === f.type));
        const windFilters = kinds(record.nodes, 'filter').filter((f) => S.bed.wind.bands.some((band) => band.hz === f.frequency.value) && f.type === 'bandpass');
        const fire = fedBy(fireFilters);
        const wind = fedBy(windFilters);
        // Silent until told how the fire is.
        expect(fire.gain.values[0]).toBe(0);
        audio.bed({ fuel: 1, wind: 0 });
        expect(lastTarget(fire.gain)[1]).toBeCloseTo(S.bed.fire.full, 12);
        expect(lastTarget(wind.gain)[1]).toBeCloseTo(S.bed.wind.calm, 12);
        const sent = fire.gain.calls.length;
        audio.bed({ fuel: 1, wind: 0 });
        audio.bed({ fuel: 1 - S.bed.still / 10, wind: 0 });
        expect(fire.gain.calls.length).toBe(sent);
        audio.bed({ fuel: 0.3, wind: 1 });
        expect(lastTarget(fire.gain)[1]).toBeCloseTo(K.bedOf({ fuel: 0.3 }, S.bed).fire, 12);
        expect(lastTarget(wind.gain)[1]).toBeCloseTo(S.bed.wind.storm, 12);
        expect(audio.state().bed.fire).toBeCloseTo(K.bedOf({ fuel: 0.3 }, S.bed).fire, 12);
        // The board can take it all away.
        audio.bed({ fuel: 1, wind: 1, off: true });
        expect(lastTarget(fire.gain)[1]).toBe(0);
        expect(lastTarget(wind.gain)[1]).toBe(0);
    });

    // PRD 4.7: "every sound stops at once". The bed's own pace is a slow
    // swell, which is a fire dying away, not a silence falling.
    test('THE MOMENT A NIGHT IS LOST THE BED STOPS AT ONCE: the same silence, got to in a blink and not at the bed\'s own slow pace', () => {
        const audio = make();
        audio.setMode('headphones');
        const fireFilters = kinds(record.nodes, 'filter').filter((f) => S.bed.fire.bands.some((band) => band.hz === f.frequency.value && band.type === f.type));
        const windFilters = kinds(record.nodes, 'filter').filter((f) => S.bed.wind.bands.some((band) => band.hz === f.frequency.value) && f.type === 'bandpass');
        const one = S.bed.insects.voices[0];
        const insects = kinds(record.nodes, 'oscillator').find((o) => o.frequency.value === one.hz).to[0].to[0].to[0].to[0];
        const fire = fedBy(fireFilters);
        const wind = fedBy(windFilters);
        audio.bed({ fuel: 0.8, wind: 0.5 });
        for (const part of [fire, wind, insects]) {
            expect(lastTarget(part.gain)[1]).toBeGreaterThan(0);
            expect(lastTarget(part.gain)[3]).toBe(S.bed.swell);
        }
        audio.bed({ fuel: 0.8, wind: 0.5, off: true, sudden: true });
        for (const part of [fire, wind, insects]) {
            expect(lastTarget(part.gain)[1]).toBe(0);
            expect(lastTarget(part.gain)[3]).toBe(S.fade);
        }
        expect(audio.state().bed).toMatchObject({ fire: 0, insects: 0, wind: 0 });
        // A blink beside the swell, and still a fade: nothing clicks.
        expect(S.fade).toBeLessThan(S.bed.swell / 10);
        expect(S.fade).toBeGreaterThan(0.01);
        // Silence already sent is not sent again while it lasts.
        const sent = fire.gain.calls.length;
        audio.bed({ fuel: 0.8, wind: 0.5, off: true, sudden: true });
        expect(fire.gain.calls.length).toBe(sent);
        // And the next night's fire comes up at its own pace again.
        audio.bed({ fuel: 0.8, wind: 0.5 });
        expect(lastTarget(fire.gain)[1]).toBeCloseTo(K.bedOf({ fuel: 0.8 }, S.bed).fire, 12);
        expect(lastTarget(fire.gain)[3]).toBe(S.bed.swell);
        // The board's own silence is not a sudden one.
        audio.bed({ fuel: 0.8, wind: 0.5, off: true });
        expect(lastTarget(fire.gain)[1]).toBe(0);
        expect(lastTarget(fire.gain)[3]).toBe(S.bed.swell);
    });

    test('A LEVEL THAT CREEPS DOWN TO NOTHING ENDS AT NOTHING, not a step too small to send short of it', () => {
        const audio = make();
        audio.setMode('speakers');
        const one = S.bed.insects.voices[0];
        const osc = kinds(record.nodes, 'oscillator').find((o) => o.frequency.value === one.hz);
        const insects = osc.to[0].to[0].to[0].to[0];
        // The insects thin as something comes near, a little at a time.
        for (let hush = 0; hush < 1; hush += 0.02) audio.bed({ fuel: 1, hush });
        const nearly = audio.state().bed.insects;
        expect(nearly).toBeGreaterThan(0);
        expect(nearly).toBeLessThan(S.bed.still);
        audio.bed({ fuel: 1, hush: 1 });
        expect(audio.state().bed.insects).toBe(0);
        expect(lastTarget(insects.gain)[1]).toBe(0);
        // And silence already sent is not sent again.
        const sent = insects.gain.calls.length;
        audio.bed({ fuel: 1, hush: 1 });
        expect(insects.gain.calls.length).toBe(sent);
    });

    test('each fire band is as loud as its number says, by this file\'s own measure', () => {
        const audio = make();
        audio.setMode('speakers');
        for (const band of S.bed.fire.bands) {
            const filter = kinds(record.nodes, 'filter').find((f) => f.frequency.value === band.hz && f.type === band.type);
            const gain = filter.to[0];
            expect(gain.gain.value * Math.sqrt(passed(filter, 48000)) / Math.sqrt(3)).toBeCloseTo(band.gain, 3);
        }
        expect(audio.isOn()).toBe(true);
    });

    test('THE GUSTS ARE THE NIGHT\'S: the wind blows as hard as it is told to, and is followed closely', () => {
        const audio = make();
        audio.setMode('speakers');
        const { floor } = S.bed.wind;
        const gust = record.nodes.find((n) => n.kind === 'gain' && n.gain.values[0] === floor);
        // It is in series with the wind, and after it.
        const winds = kinds(record.nodes, 'filter').filter((f) => S.bed.wind.bands.some((band) => band.hz === f.frequency.value) && f.type === 'bandpass');
        expect(fedBy(winds).to).toContain(gust);
        // In a lull it keeps its floor, however long the night goes on:
        // nothing here gets up by itself.
        audio.bed({ fuel: 1, wind: 1 });
        ctx().currentTime += 60;
        audio.bed({ fuel: 1, wind: 1 });
        for (const call of gust.gain.calls.filter((c) => c[0] === 'target')) expect(call[1]).toBe(floor);
        audio.bed({ fuel: 1, wind: 1, gust: 1 });
        expect(lastTarget(gust.gain)[1]).toBe(1);
        // Close behind the gust itself, which is already a slow thing.
        expect(lastTarget(gust.gain)[3]).toBe(S.bed.gustFollow);
        expect(S.bed.gustFollow).toBeLessThan(S.bed.swell / 3);
        const sent = gust.gain.calls.length;
        audio.bed({ fuel: 1, wind: 1, gust: 1 - S.bed.gustStep / 2 });
        expect(gust.gain.calls.length).toBe(sent);
        audio.bed({ fuel: 1, wind: 1, gust: 0 });
        expect(lastTarget(gust.gain)[1]).toBe(floor);
    });

    test('THE RAIN is its own part of the bed, silent until it falls, and stops for the board and for a night that is lost', () => {
        const audio = make();
        audio.setMode('speakers');
        const rain = fedBy(kinds(record.nodes, 'filter').filter((f) => f.type === 'bandpass' && S.bed.rain.bands.some((band) => band.hz === f.frequency.value)));
        expect(rain).toBeDefined();
        audio.bed({ fuel: 1 });
        for (const call of rain.gain.calls) expect(call[1] || 0).toBe(0);
        audio.bed({ fuel: 1, rain: 1 });
        expect(lastTarget(rain.gain)[1]).toBeCloseTo(S.bed.rain.full, 12);
        audio.bed({ fuel: 1, rain: 0.00001 });
        audio.bed({ fuel: 1, rain: 0 });
        expect(lastTarget(rain.gain)[1]).toBe(0);
        audio.bed({ fuel: 1, rain: 1 });
        audio.bed({ fuel: 1, rain: 1, off: true, sudden: true });
        expect(lastTarget(rain.gain)[1]).toBe(0);
        expect(lastTarget(rain.gain)[3]).toBe(S.fade);
    });

    test('the insects are two tones, one toward each ear, pulsed and never steady', () => {
        const audio = make();
        audio.setMode('speakers');
        const voices = S.bed.insects.voices;
        for (const one of voices) {
            const osc = kinds(record.nodes, 'oscillator').find((o) => o.frequency.value === one.hz);
            expect(osc).toBeDefined();
            expect(osc.started).toBe(ctx().currentTime);
            // Through two gains, each swung by a slow wave of its own.
            const pulsed = osc.to[0];
            const grouped = pulsed.to[0];
            for (const [gain, hz] of [[pulsed, one.pulse], [grouped, one.group]]) {
                expect(gain.gain.value).toBe(0.5);
                const lfo = kinds(record.nodes, 'oscillator').find((o) => o.frequency.value === hz);
                expect(lfo.to[0].gain.value).toBe(0.5);
                expect(lfo.to[0].to).toContain(gain.gain);
            }
            expect(grouped.to[0].kind).toBe('panner');
            expect(grouped.to[0].pan.value).toBe(one.pan);
        }
        expect(Math.sign(voices[0].pan)).toBe(-Math.sign(voices[1].pan));
        expect(audio.state().bed.insects).toBeCloseTo(S.bed.insects.level, 12);
    });
});

describe('putting it away', () => {
    test('dispose closes the context and leaves every call safe', async () => {
        const audio = make();
        audio.setMode('headphones');
        audio.silence({ held: true, over: false });
        audio.dispose();
        await settle();
        expect(record.closed).toBe(1);
        expect(timers.list.every((t) => t.done)).toBe(true);
        expect(audio.play([K.cueOf('tick', null, LISTENER, S)])).toBe(0);
        expect(audio.listen(1, 0)).toBe(false);
        expect(audio.state().built).toBe(false);
        expect(() => audio.dispose()).not.toThrow();
    });
});

describe('THE NIGHT, TAPED (`tape`, for the share\'s video, 2026-12-21)', () => {
    /** A browser that can hand a stream of the sound to a recorder. */
    const withTape = () => {
        record.Ctx.prototype.createMediaStreamDestination = function tapeOut() {
            const track = { kind: 'audio' };
            return this.node('tape', { stream: { getAudioTracks: () => [track] } });
        };
    };
    afterEach(() => {
        delete record.Ctx.prototype.createMediaStreamDestination;
    });
    const tapeOf = () => record.nodes.find((n) => n.kind === 'tape');
    /** The gain that feeds the tape. */
    const tapOf = () => record.nodes.find((n) => n.kind === 'gain' && n.to.includes(tapeOf()));

    test('IT IS TAKEN BEFORE THE MASTER: the limiter feeds it, the master does not, and it is silent until it is asked for', () => {
        withTape();
        const audio = make();
        audio.setMode('headphones');
        expect(tapeOf()).toBeUndefined();
        expect(audio.isTaping()).toBe(false);
        const stream = audio.tape(true);
        expect(stream).toBe(tapeOf().stream);
        expect(stream.getAudioTracks()).toHaveLength(1);
        expect(audio.isTaping()).toBe(true);
        expect(audio.state().taping).toBe(true);
        const limiter = record.nodes.find((n) => n.kind === 'compressor');
        expect(limiter.to).toContain(tapOf());
        expect(limiter.to).toContain(masterOf());
        expect(reaches(masterOf(), tapeOf())).toBe(false);
        // At the mix's own level, whatever the visitor's volume is.
        expect(tapOf().gain.values[0]).toBe(0);
        expect(lastTarget(tapOf().gain)[1]).toBe(S.master);
        audio.setVolume(0.2);
        expect(lastTarget(tapOf().gain)[1]).toBe(S.master);
        expect(lastTarget(masterOf().gain)[1]).toBeCloseTo(S.master * 0.2, 9);
        // Stopped, and made once however often it is asked for.
        expect(audio.tape(false)).toBeNull();
        expect(lastTarget(tapOf().gain)[1]).toBe(0);
        expect(audio.isTaping()).toBe(false);
        audio.tape(true);
        expect(record.nodes.filter((n) => n.kind === 'tape')).toHaveLength(1);
    });

    test('A NIGHT THAT IS OVER IS HEARD AGAIN WHILE IT IS TAPED, by a visitor with sound on, and is silent again after', () => {
        withTape();
        const audio = make();
        audio.setMode('speakers');
        audio.silence({ held: false, over: true });
        expect(audio.state().level).toBe(0);
        expect(audio.play([K.cueOf('shriek', null, LISTENER, S)])).toBe(0);
        audio.tape(true);
        expect(audio.state().level).toBe(S.master);
        expect(lastTarget(masterOf().gain)[1]).toBe(S.master);
        expect(audio.play([K.cueOf('shriek', null, LISTENER, S)])).toBe(1);
        expect(audio.hears()).toBe(true);
        audio.tape(false);
        expect(audio.state().level).toBe(0);
        expect(lastTarget(masterOf().gain)[1]).toBe(0);
        expect(audio.play([K.cueOf('shriek', null, LISTENER, S)])).toBe(0);
        // A page that is put away is silent, taped or not.
        audio.tape(true);
        audio.silence({ held: true, over: true });
        expect(audio.state().level).toBe(0);
    });

    test('A VISITOR WHO CHOSE NO SOUND GETS A VIDEO WITH SOUND IN IT AND A SILENT DEVICE: the context is first made for the tape, and the master never leaves nothing', async () => {
        withTape();
        const audio = make();
        expect(record.contexts).toHaveLength(0);
        expect(audio.hears()).toBe(false);
        const stream = audio.tape(true);
        expect(record.contexts).toHaveLength(1);
        expect(stream).not.toBeNull();
        expect(audio.mode()).toBe('none');
        expect(audio.isOn()).toBe(false);
        // The page asks `hears`, which is now true.
        expect(audio.hears()).toBe(true);
        await settle();
        expect(ctx().state).toBe('running');
        // Something asked for is played, to the tape and to nobody's ears.
        expect(audio.state().level).toBe(0);
        expect(audio.play([K.cueOf('shriek', null, LISTENER, S)])).toBe(1);
        expect(masterOf().gain.value).toBe(0);
        for (const call of masterOf().gain.calls) expect(call[1]).toBe(0);
        expect(lastTarget(tapOf().gain)[1]).toBe(S.master);
        // NOT PUT TO SLEEP WHILE IT IS TAPED, silent as the speakers are.
        timers.runAll();
        await settle();
        expect(record.suspended).toBe(0);
        expect(ctx().state).toBe('running');
        // And put to sleep once it is not.
        audio.tape(false);
        expect(audio.hears()).toBe(false);
        expect(audio.play([K.cueOf('shriek', null, LISTENER, S)])).toBe(0);
        timers.runAll();
        await settle();
        expect(record.suspended).toBe(1);
    });

    test('a browser with no stream to give, or no audio at all, gives none and nothing breaks', () => {
        // No MediaStreamDestination.
        const plain = make();
        plain.setMode('headphones');
        expect(plain.tape(true)).toBeNull();
        expect(plain.isTaping()).toBe(false);
        expect(plain.tape(false)).toBeNull();
        // One that throws making it.
        record.Ctx.prototype.createMediaStreamDestination = () => { throw new Error('refused'); };
        const refused = make();
        refused.setMode('speakers');
        expect(refused.tape(true)).toBeNull();
        expect(refused.isTaping()).toBe(false);
        // No Web Audio.
        win = {};
        const none = make();
        expect(none.tape(true)).toBeNull();
        expect(none.hears()).toBe(false);
        expect(none.tape(false)).toBeNull();
        // Put away, it is not taping, and can be asked again safely.
        withTape();
        win = {};
        record = installFakeAudio(win);
        withTape();
        const audio = make();
        audio.setMode('speakers');
        audio.tape(true);
        audio.dispose();
        expect(audio.isTaping()).toBe(false);
        expect(audio.tape(false)).toBeNull();
    });
});

// Steve, 2026-12-23: "most horror movies use a high-pitched sound to get the
// hairs on the backs of people's necks to stand up."
describe('THE SCORE, PLAYED (`score`, config `sound.score`, 2026-12-23)', () => {
    const SC = S.score;
    const oscAt = (hz, type = 'sine') => kinds(record.nodes, 'oscillator').find((o) => o.frequency.values[0] === hz && o.type === type);
    /** The graph's parts, found from the tones themselves. */
    const parts = () => {
        const tones = SC.whine.tones.map((tone) => oscAt(tone.hz));
        // tone -> its own gain -> (its side) -> the shaker -> the level.
        const after = (osc) => {
            let n = osc.to[0];
            const own = n;
            n = n.to[0];
            const side = n.kind === 'panner' ? n : null;
            if (side) n = n.to[0];
            return { own, side, shaker: n, level: n.to[0] };
        };
        const high = tones.map(after);
        const lows = SC.drone.tones.map((tone) => oscAt(tone.hz, tone.wave));
        const through = lows[0].to[0].to[0];
        return { tones, high, shaker: high[0].shaker, whine: high[0].level, lows, through, drone: through.to[0] };
    };
    const limiterOf = () => record.nodes.find((n) => n.kind === 'compressor');

    test('IT IS BUILT WITH THE REST AND IS SILENT: every tone running, each part at nothing until a night says', () => {
        const audio = make();
        audio.setMode('headphones');
        const P = parts();
        for (const osc of [...P.tones, ...P.lows]) {
            expect(Boolean(osc)).toBe(true);
            expect(osc.started).toBe(10);
            expect(osc.stopped).toBeUndefined();
        }
        // One shaker and one level for the high note, one filter and one
        // level for the low one.
        for (const one of P.high) {
            expect(one.shaker).toBe(P.shaker);
            expect(one.level).toBe(P.whine);
        }
        for (const low of P.lows) expect(low.to[0].to[0]).toBe(P.through);
        expect(P.through.kind).toBe('filter');
        expect(P.through.type).toBe(SC.drone.through.type);
        expect(P.through.frequency.value).toBe(SC.drone.through.hz);
        expect(P.through.Q.assigned).toBe(true);
        expect(P.through.Q.value).toBe(SC.drone.through.q);
        expect(P.whine.gain.values[0]).toBe(0);
        expect(P.drone.gain.values[0]).toBe(0);
        // Nothing has been asked of it, and it is off until something is.
        expect(lastTarget(P.whine.gain)[1]).toBe(0);
        expect(lastTarget(P.drone.gain)[1]).toBe(0);
        expect(audio.state().score).toMatchObject({ whine: 0, drone: 0 });
    });

    test('IT IS NOT IN THE WOODS: it goes to the mix by a way of its own, through the limiter, and nothing places it', () => {
        const audio = make();
        audio.setMode('headphones');
        const P = parts();
        const limiter = limiterOf();
        const mix = record.nodes.find((n) => n.kind === 'gain' && n.to.includes(limiter));
        // Both parts feed one bus, which feeds the mix and nothing else.
        expect(P.whine.to).toHaveLength(1);
        expect(P.drone.to).toEqual(P.whine.to);
        expect(P.whine.to[0].to).toEqual([mix]);
        // Nothing else is on that bus: not the fire, and no voice.
        const fed = record.nodes.filter((n) => n.to.includes(P.whine.to[0]));
        expect(fed.sort()).toEqual([P.whine, P.drone].sort());
        audio.play([K.cueOf('step', spot(5), LISTENER, S), K.cueOf('heart', null, LISTENER, S)]);
        expect(record.nodes.filter((n) => n.to.includes(P.whine.to[0]))).toHaveLength(2);
        // No tone of it passes through a place in the world, in headphones
        // or out of them, and none goes to the echo.
        const placed = kinds(record.nodes, 'panner3d');
        expect(placed.length).toBeGreaterThan(0);
        const convolver = record.nodes.find((n) => n.kind === 'convolver');
        for (const osc of [...P.tones, ...P.lows]) {
            for (const place of placed) expect(reaches(osc, place)).toBe(false);
            expect(reaches(osc, convolver)).toBe(false);
            expect(reaches(osc, masterOf())).toBe(true);
            expect(reaches(osc, limiter)).toBe(true);
        }
        // Each high tone is a little to one side, as the config has it, and
        // turning the view does not move it.
        P.high.forEach((one, i) => {
            expect(one.side.pan.value).toBe(SC.whine.tones[i].pan);
        });
        const sides = P.high.map((one) => one.side.pan.calls.length);
        audio.listen(2.1, 0.3);
        expect(P.high.map((one) => one.side.pan.calls.length)).toEqual(sides);
    });

    test('A PART\'S LEVEL IS ITS LOUDNESS: each tone is turned up to its share, by this file\'s own arithmetic', () => {
        make().setMode('speakers');
        const P = parts();
        // The high note: sines, and a sine of height one carries a half.
        const high = P.high.reduce((sum, one) => sum + one.own.gain.value ** 2 / 2, 0);
        expect(high).toBeCloseTo(1, 9);
        const norm = Math.sqrt(SC.whine.tones.reduce((sum, tone) => sum + tone.gain ** 2, 0));
        P.high.forEach((one, i) => expect(one.own.gain.value).toBeCloseTo(SC.whine.tones[i].gain / norm * Math.SQRT2, 9));
        // The low one: each saw's harmonics through the filter, summed.
        let low = 0;
        P.lows.forEach((osc) => {
            expect(osc.type).toBe('sawtooth');
            const g = osc.to[0].gain.value;
            for (let n = 1; n * osc.frequency.value < 24000; n++) {
                low += g * g * (2 / (Math.PI * n)) ** 2 / 2 * response(P.through.type, P.through.frequency.value, P.through.Q.value, n * osc.frequency.value, 48000);
            }
        });
        expect(low).toBeGreaterThan(0.98);
        expect(low).toBeLessThan(1.02);
    });

    test('IT FOLLOWS THE DREAD: louder, higher and shaking harder with more of it, and what has not moved is not sent again', () => {
        const audio = make();
        audio.setMode('headphones');
        const P = parts();
        const lfo = kinds(record.nodes, 'oscillator').find((o) => o.to.length === 1 && o.to[0].to.includes(P.shaker.gain));
        expect(Boolean(lfo)).toBe(true);
        const depth = lfo.to[0];
        audio.score({ dread: 0.5, depth: 0.25 });
        const half = K.scoreOf({ dread: 0.5, depth: 0.25 }, SC);
        expect(lastTarget(P.whine.gain)[1]).toBeCloseTo(half.whine, 12);
        expect(lastTarget(P.whine.gain)[3]).toBe(SC.whine.swell);
        expect(lastTarget(P.drone.gain)[1]).toBeCloseTo(half.drone, 12);
        expect(lastTarget(P.drone.gain)[3]).toBe(SC.drone.swell);
        P.tones.forEach((osc, i) => {
            expect(lastTarget(osc.frequency)[1]).toBeCloseTo(SC.whine.tones[i].hz * 2 ** (half.cents / 1200), 9);
            expect(lastTarget(osc.frequency)[3]).toBe(SC.whine.bend);
        });
        expect(lastTarget(lfo.frequency)[1]).toBeCloseTo(half.rate, 12);
        // It swings between all of its level and that less the shake.
        expect(lastTarget(P.shaker.gain)[1] + lastTarget(depth.gain)[1]).toBeCloseTo(1, 12);
        expect(lastTarget(P.shaker.gain)[1] - lastTarget(depth.gain)[1]).toBeCloseTo(1 - half.shake, 12);
        // Every change is from a moment ahead of the clock.
        expect(lastTarget(P.whine.gain)[2]).toBeCloseTo(10 + S.ahead, 12);
        expect(audio.state().score).toMatchObject({ whine: half.whine, cents: half.cents, drone: half.drone });
        // The same again, and a hair off it, is nothing sent.
        const count = () => [P.whine.gain, P.drone.gain, P.tones[0].frequency, lfo.frequency, P.shaker.gain].map((param) => param.calls.length);
        const sent = count();
        audio.score({ dread: 0.5, depth: 0.25 });
        audio.score({ dread: 0.5 + SC.still.level / SC.whine.level / 4, depth: 0.25 });
        expect(count()).toEqual(sent);
        // More of it.
        audio.score({ dread: 1, depth: 0.25 });
        const all = K.scoreOf({ dread: 1, depth: 0.25 }, SC);
        expect(lastTarget(P.whine.gain)[1]).toBeCloseTo(SC.whine.level, 12);
        expect(lastTarget(P.tones[0].frequency)[1]).toBeGreaterThan(SC.whine.tones[0].hz * 1.1);
        expect(lastTarget(lfo.frequency)[1]).toBeCloseTo(all.rate, 12);
        expect(lastTarget(P.drone.gain)[1]).toBeCloseTo(SC.drone.level, 12);
    });

    test('IT GOES FASTER THAN IT COMES: found by a light it falls away at once, and it creeps back', () => {
        const audio = make();
        audio.setMode('headphones');
        const P = parts();
        audio.score({ dread: 0.9, depth: 0.5 });
        expect(lastTarget(P.whine.gain)[3]).toBe(SC.whine.swell);
        audio.score({ dread: 0.9 * SC.dread.held, depth: 0.5 });
        expect(lastTarget(P.whine.gain)[1]).toBeCloseTo(K.scoreOf({ dread: 0.9 * SC.dread.held }, SC).whine, 12);
        expect(lastTarget(P.whine.gain)[3]).toBe(SC.whine.ease);
        audio.score({ dread: 0.9, depth: 0.5 });
        expect(lastTarget(P.whine.gain)[3]).toBe(SC.whine.swell);
        // Its pitch is not in that hurry either way.
        expect(lastTarget(P.tones[0].frequency)[3]).toBe(SC.whine.bend);
    });

    test('A SILENCE TAKES IT, OFF IS NONE OF IT, and with one of them in a visitor\'s face it stops as the bed does: at once', () => {
        const audio = make();
        audio.setMode('headphones');
        const P = parts();
        audio.score({ dread: 0.8, depth: 0.6 });
        audio.score({ dread: 0.8, depth: 0.6, heard: 0 });
        expect(lastTarget(P.whine.gain)[1]).toBe(0);
        expect(lastTarget(P.drone.gain)[1]).toBe(0);
        // At its own pace: a hush, not a cut.
        expect(lastTarget(P.whine.gain)[3]).toBe(SC.whine.ease);
        expect(lastTarget(P.drone.gain)[3]).toBe(SC.drone.swell);
        audio.score({ dread: 0.8, depth: 0.6 });
        expect(lastTarget(P.whine.gain)[1]).toBeGreaterThan(0);
        audio.score({ dread: 0.8, depth: 0.6, off: true, sudden: true });
        for (const part of [P.whine, P.drone]) {
            expect(lastTarget(part.gain)[1]).toBe(0);
            expect(lastTarget(part.gain)[3]).toBe(S.fade);
        }
        // SILENCE IS ALWAYS SENT, however small the step down to it is.
        audio.score({ dread: SC.still.level / SC.whine.level / 2, depth: 0 });
        audio.score({ dread: 0, depth: 0, off: true });
        expect(lastTarget(P.whine.gain)[1]).toBe(0);
        expect(lastTarget(P.drone.gain)[1]).toBe(0);
        expect(audio.state().score).toMatchObject({ whine: 0, drone: 0 });
    });

    test('asked for before there is any sound, it is nothing until there is, and then it is where it was asked to be', () => {
        const audio = make();
        audio.score({ dread: 0.7, depth: 0.4 });
        expect(record.contexts).toHaveLength(0);
        expect(audio.state().score).toBeNull();
        audio.setMode('speakers');
        const P = parts();
        const want = K.scoreOf({ dread: 0.7, depth: 0.4 }, SC);
        expect(lastTarget(P.whine.gain)[1]).toBeCloseTo(want.whine, 12);
        expect(lastTarget(P.drone.gain)[1]).toBeCloseTo(want.drone, 12);
        // The three silences are the master's, so a paused night and a
        // muted one are silent without it being told.
        audio.silence({ held: true, over: false });
        expect(lastTarget(masterOf().gain)[1]).toBe(0);
        audio.setMode('none');
        expect(lastTarget(masterOf().gain)[1]).toBe(0);
    });

    test('IT IS ON THE TAPE: a video of the night has the score in it, whatever the speakers are doing', () => {
        record.Ctx.prototype.createMediaStreamDestination = function tapeOut() {
            return this.node('tape', { stream: { getAudioTracks: () => [{ kind: 'audio' }] } });
        };
        try {
            // A visitor who chose no sound: the tape is the first context.
            const audio = make();
            const stream = audio.tape(true);
            expect(stream).not.toBeNull();
            const P = parts();
            const out = record.nodes.find((n) => n.kind === 'tape');
            for (const osc of [...P.tones, ...P.lows]) expect(reaches(osc, out)).toBe(true);
            audio.score({ dread: 1, depth: 1 });
            expect(lastTarget(P.whine.gain)[1]).toBeCloseTo(SC.whine.level, 12);
            // And their speakers have none of it.
            expect(lastTarget(masterOf().gain)[1]).toBe(0);
            audio.tape(false);
        } finally {
            delete record.Ctx.prototype.createMediaStreamDestination;
        }
    });

    test('a browser with no stereo panner still has all of it, down the middle, and one put away has none', () => {
        delete record.Ctx.prototype.createStereoPanner;
        const audio = make();
        audio.setMode('speakers');
        const tones = SC.whine.tones.map((tone) => oscAt(tone.hz));
        for (const osc of tones) {
            expect(osc.to[0].to[0].kind).toBe('gain');
            expect(reaches(osc, masterOf())).toBe(true);
        }
        audio.score({ dread: 1 });
        expect(audio.state().score.whine).toBeCloseTo(SC.whine.level, 12);
        audio.dispose();
        expect(() => audio.score({ dread: 0.5 })).not.toThrow();
    });
});
