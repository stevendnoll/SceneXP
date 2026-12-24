// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * audio.js - the sound, played (TASKS N2). sound.js decides what is heard,
 * and this builds it out of Web Audio and nothing else.
 *
 * ADAPTED FROM EMBER TITANS' audio.js. What is kept is most of it: voices
 * made of layers, a layer's gain made its loudness, every filter's Q set,
 * one echo for everything, a limiter, and a context that sleeps when
 * silent. What is new is where a sound is.
 *
 * NO AUDIO FILES, EVER (PRD 8.1). Every voice is noise through filters (or
 * a tone), shaped by the layer lists in config `sound.voices`. So nothing
 * is downloaded, nothing can fail to load half way through a night, and
 * the page's security policy needs no media-src.
 *
 * SILENT UNTIL THE VISITOR CHOOSES (PRD 8.2). No AudioContext exists until
 * a way to listen is chosen, which is also the gesture a browser needs
 * before it will play anything. A page that is never asked makes no sound
 * and holds no audio hardware. The choice is not remembered.
 *
 * THREE WAYS TO LISTEN (`setMode`).
 *
 *   HEADPHONES  A voice with a place goes through a PannerNode set to HRTF,
 *               at that place in the world, and the context's listener is
 *               turned to the view (`listen`). So a step behind the visitor
 *               is behind them, and it stays where it is as they turn
 *               toward it: turning the head is how a listener tells front
 *               from back, and turning the view is the whole of this game.
 *               THE PANNER'S OWN DISTANCE MODEL IS SWITCHED OFF
 *               (`rolloffFactor` 0): sound.js's ear has already made the
 *               sound quieter, duller and later for its distance, and a
 *               second falloff on top would make a far step inaudible.
 *   SPEAKERS    The same voice goes through a StereoPanner, left or right
 *               of the view, as the Titans' does.
 *   NONE        No context is made.
 *
 * THE FIRE IS PLACED TOO. Its roar is not in the visitor's head but a
 * meter and a half in front of the seat, so with headphones it is behind
 * them when they look behind. It is the one sound that is always there,
 * and it tells the visitor which way they are facing with their eyes shut.
 *
 * ON AN iPHONE plain Web Audio is muted by the ring switch. A visitor who
 * has chosen to listen has asked for it, so where Safari offers
 * navigator.audioSession it is set to playback, through the switch.
 *
 * ASLEEP WHEN SILENT. A muted, paused or finished night fades out and then
 * suspends the context, so it costs no battery.
 *
 * Every call is safe before the context exists, after it has gone, and in
 * a browser with no Web Audio at all, which is simply a quiet night.
 */

import { levelOf, bedOf, scoreOf, toneGains, noiseShare, toneShare, layerEnd, holdOf, cleanMode, listenerAxes, earOf } from './sound.min.js';

// White noise drawn evenly from -1 to 1 has this RMS level.
const NOISE_RMS = 1 / Math.sqrt(3);

/** The browser's AudioContext, or null. */
function contextClass(win) {
    if (!win) return null;
    return win.AudioContext || win.webkitAudioContext || null;
}

/** Ask an iPhone to play through the ring switch while the sound is on. */
function audioSession(nav, on) {
    try {
        if (nav && nav.audioSession) nav.audioSession.type = on ? 'playback' : 'auto';
    } catch (e) { /* not settable */ }
}

/** Let a promise from the audio API fail quietly (some return none). */
function quietly(p) {
    if (p && typeof p.catch === 'function') p.catch(() => {});
}

/**
 * Fill each channel (Float32Arrays) with the echo's room: `predelay`
 * seconds of nothing, then noise falling sixty decibels over `seconds`,
 * darkening as it goes (a one-pole lowpass whose coefficient slides from
 * `bright` to `dark`).
 */
export function fillReverb(channels, rate, R, seconds, rng = Math.random) {
    const tau = seconds / 6.9;
    const pre = Math.floor(R.predelay * rate);
    for (const data of channels) {
        let low = 0;
        for (let i = 0; i < data.length; i++) {
            if (i < pre) {
                data[i] = 0;
                continue;
            }
            const t = (i - pre) / rate;
            const share = Math.min(1, t / seconds);
            const k = R.bright + (R.dark - R.bright) * share;
            low += k * ((rng() * 2 - 1) - low);
            data[i] = low * Math.exp(-t / tau);
        }
    }
}

/**
 * The sound, silent. `S` is config.sound. `ear` is where the listener is
 * ({ x, y, z }) and `fire` where the fire is ([x, y, z]). `mobile` takes
 * the smaller caps and the shorter echo. `win` and `nav` are the window
 * and navigator, read when a way to listen is first chosen.
 *
 * Returns { mode, isOn, setMode, wake, play, bed, listen, moveFire, setVolume,
 * silence, cut, tape, isTaping, hears, state, dispose }.
 */
export function createAudio(S, {
    mobile = false,
    ear = { x: 0, y: 0, z: 0 },
    fire = [0, 0, 0],
    win = () => (typeof window === 'undefined' ? null : window),
    nav = () => (typeof navigator === 'undefined' ? null : navigator),
    rng = Math.random,
    timers = { set: (fn, ms) => setTimeout(fn, ms), clear: (id) => clearTimeout(id) }
} = {}) {
    let ctx = null;
    let failed = false;
    let mode = 'none';
    // A gesture has happened, so a context may be made.
    let unlocked = false;
    let held = false;
    let over = false;
    // The visitor's volume, a share of the mix's own level (settings).
    let volume = 1;
    let master = null;
    // What the master is fed: the limiter, or the mix where there is none.
    let fed = null;
    // THE TAPE (`tape`): a second way out of the mix, taken BEFORE the
    // master, so it carries the night whatever the speakers are doing.
    let tap = null;
    let tapOut = null;
    let taping = false;
    let mix = null;
    let send = null;
    let noise = null;
    const buses = {};
    let bedParts = null;
    let bedWant = { fuel: 0, wind: 0, gust: 0, rain: 0, hush: 0, drawn: 0, off: false };
    let bedSent = null;
    // THE SCORE (`score`): off until a night is being played.
    let scoreParts = null;
    let scoreWant = { dread: 0, depth: 0, heard: 1, off: true, sudden: false };
    let scoreSent = null;
    let sleepTimer = null;
    // Where the view points, as the listener was last told.
    let facing = null;
    // Every voice still sounding or still to sound:
    // `{ end, placed, sources, out }`.
    let live = [];
    let played = 0;
    let dropped = 0;
    const shares = new Map();
    // The cries this context has been given, by their samples.
    const cried = new Map();
    const cap = mobile ? S.mobileCap : S.cap;
    const placedCap = mobile ? S.mobilePlaced : S.placed;

    // A NIGHT THAT IS OVER IS HEARD AGAIN WHILE IT IS TAPED (`tape`): the
    // video of it is being made, and a visitor with sound on hears it made.
    const level = () => levelOf({ on: mode !== 'none', held, over: over && !taping }, S.master * volume);

    /** How much of white noise's power this filter passes, remembered. */
    function shareOf(type, hz, q) {
        const key = `${type}|${hz}|${q}`;
        if (!shares.has(key)) shares.set(key, noiseShare(type, hz, q, ctx.sampleRate));
        return shares.get(key);
    }

    /** The gain that makes noise through this filter come out at `rms`. */
    function noiseGain(type, hz, q, rms) {
        return rms / (NOISE_RMS * Math.sqrt(Math.max(1e-9, shareOf(type, hz, q))));
    }

    /** The gain that makes a tone of this wave, through this filter, come
     *  out at `rms`. A sine alone is its RMS times the root of two. */
    function toneGain(layer, rms) {
        const wave = layer.wave || 'sine';
        const key = `tone|${wave}|${layer.hz}|${layer.through ? `${layer.through.type}|${layer.through.hz}|${layer.through.q}` : ''}`;
        if (!shares.has(key)) shares.set(key, toneShare(wave, layer.hz, layer.through || null, ctx.sampleRate));
        return rms / Math.sqrt(Math.max(1e-9, shares.get(key)));
    }

    function filter(type, hz, q) {
        const f = ctx.createBiquadFilter();
        f.type = type;
        f.frequency.value = hz;
        // Always set: an unset Q is the browser's default, which rings.
        f.Q.value = q;
        return f;
    }

    /** A cry (voicebox.js), as the browser plays it. `S.cries` keeps the
     *  samples, and each is handed over once. */
    function crySource(name, rate) {
        const samples = S.cries.next(name);
        if (!cried.has(samples)) {
            const buffer = ctx.createBuffer(1, samples.length, S.cries.rate);
            buffer.getChannelData(0).set(samples);
            cried.set(samples, buffer);
        }
        const source = ctx.createBufferSource();
        source.buffer = cried.get(samples);
        source.playbackRate.value = rate;
        return source;
    }

    function noiseSource() {
        const source = ctx.createBufferSource();
        source.buffer = noise;
        source.loop = true;
        return source;
    }

    /** Set three of an object's AudioParams by name, or call the older
     *  method where a browser has only that. */
    function setThree(target, names, values, method) {
        if (target[names[0]] && typeof target[names[0]] === 'object') {
            names.forEach((name, i) => { target[name].value = values[i]; });
        } else if (typeof target[method] === 'function') {
            target[method](...values);
        }
    }

    /** A placed voice's panner, at a point in the world. Null where the
     *  browser has none. */
    function placedAt(at) {
        if (!ctx.createPanner) return null;
        const panner = ctx.createPanner();
        panner.panningModel = 'HRTF';
        // The ear in sound.js has already done the distance.
        panner.distanceModel = 'inverse';
        panner.refDistance = 1;
        panner.rolloffFactor = 0;
        setThree(panner, ['positionX', 'positionY', 'positionZ'], at, 'setPosition');
        return panner;
    }

    /** Turn the browser's listener to the view. */
    function turnListener(yaw, pitch) {
        const L = ctx.listener;
        if (!L) return;
        const axes = listenerAxes(yaw, pitch);
        if (L.forwardX && typeof L.forwardX === 'object') {
            setThree(L, ['forwardX', 'forwardY', 'forwardZ'], axes.forward, '');
            setThree(L, ['upX', 'upY', 'upZ'], axes.up, '');
        } else if (typeof L.setOrientation === 'function') {
            L.setOrientation(...axes.forward, ...axes.up);
        }
    }

    function build() {
        const Ctor = contextClass(win());
        if (!Ctor) {
            failed = true;
            return false;
        }
        try {
            ctx = new Ctor();
            master = ctx.createGain();
            master.gain.value = 0;
            master.connect(ctx.destination);
            mix = ctx.createGain();
            const L = S.limiter;
            if (L && ctx.createDynamicsCompressor) {
                const limiter = ctx.createDynamicsCompressor();
                limiter.threshold.value = L.threshold;
                limiter.knee.value = L.knee;
                limiter.ratio.value = L.ratio;
                limiter.attack.value = L.attack;
                limiter.release.value = L.release;
                mix.connect(limiter);
                limiter.connect(master);
                fed = limiter;
            } else {
                mix.connect(master);
                fed = mix;
            }
            for (const name of ['visitor', 'figures', 'world', 'bed', 'score']) {
                buses[name] = ctx.createGain();
                buses[name].connect(mix);
            }
            // The listener sits at the ear, facing home until told.
            if (ctx.listener) setThree(ctx.listener, ['positionX', 'positionY', 'positionZ'], [ear.x, ear.y, ear.z], 'setPosition');
            facing = null;

            // Two seconds of white noise, made here, not loaded.
            const frames = Math.floor(ctx.sampleRate * 2);
            noise = ctx.createBuffer(1, frames, ctx.sampleRate);
            const data = noise.getChannelData(0);
            for (let i = 0; i < frames; i++) data[i] = rng() * 2 - 1;

            // The echo, where the browser has one.
            if (ctx.createConvolver) {
                const R = S.reverb;
                const seconds = mobile ? R.mobileSeconds : R.seconds;
                const length = Math.floor(ctx.sampleRate * seconds);
                const room = ctx.createBuffer(2, length, ctx.sampleRate);
                fillReverb([room.getChannelData(0), room.getChannelData(1)], ctx.sampleRate, R, seconds, rng);
                const convolver = ctx.createConvolver();
                convolver.buffer = room;
                send = ctx.createGain();
                const back = ctx.createGain();
                back.gain.value = R.level;
                send.connect(convolver);
                convolver.connect(back);
                back.connect(mix);
            }
            buildBed();
            if (S.score) buildScore();
            return true;
        } catch (e) {
            ctx = null;
            failed = true;
            return false;
        }
    }

    // ---- The bed ------------------------------------------------------------

    /** Put the fire where it is, for the way the visitor is listening:
     *  placed in the world for headphones, left or right for speakers. */
    function placeFire() {
        if (!bedParts) return;
        const F = bedParts.fire;
        if (F.place) F.place.disconnect();
        if (F.level.disconnect) F.level.disconnect();
        F.place = null;
        F.kind = 'plain';
        if (mode === 'headphones') {
            F.place = placedAt(fire);
            if (F.place) F.kind = 'placed';
        }
        if (!F.place && ctx.createStereoPanner) {
            F.place = ctx.createStereoPanner();
            F.place.pan.value = earOf(fire, { ...ear, yaw: facing ? facing.yaw : 0 }, S).pan;
            F.kind = 'stereo';
        }
        if (F.place) {
            F.level.connect(F.place);
            F.place.connect(buses.bed);
        } else {
            F.level.connect(buses.bed);
        }
    }

    /** The fire, the insects, the wind and the rain: always running while
     *  the sound is on, each at whatever level it is at. */
    function buildBed() {
        const B = S.bed;
        const now = ctx.currentTime;
        const sources = [];

        // The fire's roar.
        const fireLevel = ctx.createGain();
        fireLevel.gain.value = 0;
        for (const band of B.fire.bands) {
            const source = noiseSource();
            const f = filter(band.type, band.hz, band.q);
            const g = ctx.createGain();
            g.gain.value = noiseGain(band.type, band.hz, band.q, band.gain);
            source.connect(f);
            f.connect(g);
            g.connect(fireLevel);
            source.start(now, rng() * 1.9);
            sources.push(source);
        }

        // The insects: each a tone pulsed fast, in groups that come and go,
        // one toward each ear.
        const insects = ctx.createGain();
        insects.gain.value = 0;
        insects.connect(buses.bed);
        for (const one of B.insects.voices) {
            const osc = ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.value = one.hz;
            let head = osc;
            for (const hz of [one.pulse, one.group]) {
                // A gain that swings from nothing to one at `hz`.
                const g = ctx.createGain();
                g.gain.value = 0.5;
                const lfo = ctx.createOscillator();
                lfo.type = 'sine';
                lfo.frequency.value = hz;
                const depth = ctx.createGain();
                depth.gain.value = 0.5;
                lfo.connect(depth);
                depth.connect(g.gain);
                lfo.start(now);
                sources.push(lfo);
                head.connect(g);
                head = g;
            }
            if (ctx.createStereoPanner) {
                const pan = ctx.createStereoPanner();
                pan.pan.value = one.pan;
                head.connect(pan);
                head = pan;
            }
            head.connect(insects);
            osc.start(now);
            sources.push(osc);
        }

        // Steady noise in bands, through one level.
        const bands = (list, into) => {
            for (const band of list) {
                const source = noiseSource();
                const f = filter('bandpass', band.hz, band.q);
                const g = ctx.createGain();
                g.gain.value = noiseGain('bandpass', band.hz, band.q, band.gain);
                source.connect(f);
                f.connect(g);
                g.connect(into);
                source.start(now, rng() * 1.9);
                sources.push(source);
            }
        };

        // The wind, and in series with it a gain that carries the gusts.
        // THE GUSTS ARE THE NIGHT'S (TASKS N5). They were drawn here, on the
        // audio's own clock, until the night had weather: a wind that got
        // up when nothing else did.
        const wind = ctx.createGain();
        wind.gain.value = 0;
        const gust = ctx.createGain();
        gust.gain.value = B.wind.floor;
        wind.connect(gust);
        gust.connect(buses.bed);
        bands(B.wind.bands, wind);

        // The rain, on everything at once and from nowhere in particular.
        const rain = ctx.createGain();
        rain.gain.value = 0;
        rain.connect(buses.bed);
        bands(B.rain.bands, rain);

        bedParts = { fire: { level: fireLevel, place: null, kind: 'plain' }, insects, wind, gust, rain, sources };
        bedSent = null;
        placeFire();
        applyBed();
    }

    /** Move a param toward `value` with time constant `tau`, from a moment
     *  just ahead of the audio clock. */
    function glide(param, value, tau) {
        param.setTargetAtTime(value, ctx.currentTime + S.ahead, tau);
    }

    /** Send the bed's levels, but only those that have moved enough to
     *  hear, so a steady fire is not an event a frame. */
    function applyBed() {
        if (!ctx || !bedParts) return;
        const B = S.bed;
        const want = bedOf(bedWant, B);
        if (!bedSent) bedSent = { fire: NaN, insects: NaN, wind: NaN, gust: NaN, rain: NaN };
        // NaN has never been sent, so it always counts as moved. AND
        // SILENCE IS ALWAYS SENT: a level creeping down in steps too small
        // to hear must still end at nothing, not a step short of it.
        // (A gust is a share and not a level, so its own step is its own.)
        const still = { gust: B.gustStep };
        const moved = (key) => !(Math.abs(want[key] - bedSent[key]) <= (still[key] || B.still)) || (want[key] === 0 && bedSent[key] !== 0);
        // The bed swells and settles slowly, except when it is asked to
        // stop AT ONCE (`sudden`: the moment a night is lost).
        const tau = bedWant.sudden ? S.fade : B.swell;
        // A fire that a knock has drawn down goes as fast as it is seen to.
        if (moved('fire')) glide(bedParts.fire.level.gain, want.fire, bedWant.drawn > 0 ? Math.min(tau, B.drawFollow) : tau);
        if (moved('insects')) glide(bedParts.insects.gain, want.insects, tau);
        if (moved('wind')) glide(bedParts.wind.gain, want.wind, tau);
        if (moved('rain')) glide(bedParts.rain.gain, want.rain, tau);
        // The gust is a moving thing already, so it is followed closely:
        // what is heard getting up is what is drawing the fire in.
        if (moved('gust')) glide(bedParts.gust.gain, want.gust, B.gustFollow);
        for (const key of Object.keys(bedSent)) if (moved(key)) bedSent[key] = want[key];
    }

    // ---- The score ----------------------------------------------------------

    /**
     * THE SCORE (2026-12-23, config `sound.score`, sound.js `scoreOf`): a
     * high note that follows how much there is to dread, and a low one that
     * follows the night. Always running while the sound is on, each at
     * whatever level it is at, as the bed is, so neither ever begins.
     *
     * IT IS NOT IN THE WOODS, SO IT IS NOT PLACED: each high tone is a
     * little to one side and stays there, however the view turns. And each
     * part's level is its loudness (`toneGains`), as a layer's gain is.
     */
    function buildScore() {
        const K = S.score;
        const now = ctx.currentTime;
        const sources = [];

        // The high note: its tones, shaken together by one slow wave.
        const whine = ctx.createGain();
        whine.gain.value = 0;
        whine.connect(buses.score);
        const shaker = ctx.createGain();
        shaker.gain.value = 1;
        shaker.connect(whine);
        const lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = K.whine.tremolo.rate[0];
        const depth = ctx.createGain();
        depth.gain.value = 0;
        lfo.connect(depth);
        depth.connect(shaker.gain);
        lfo.start(now);
        sources.push(lfo);
        const high = toneGains(K.whine, ctx.sampleRate);
        const tones = K.whine.tones.map((tone, i) => {
            const osc = ctx.createOscillator();
            osc.type = tone.wave || 'sine';
            osc.frequency.value = tone.hz;
            const g = ctx.createGain();
            g.gain.value = high[i];
            osc.connect(g);
            let head = g;
            if (tone.pan && ctx.createStereoPanner) {
                const pan = ctx.createStereoPanner();
                pan.pan.value = tone.pan;
                head.connect(pan);
                head = pan;
            }
            head.connect(shaker);
            osc.start(now);
            sources.push(osc);
            return osc;
        });

        // The low one: its tones through one filter.
        const drone = ctx.createGain();
        drone.gain.value = 0;
        drone.connect(buses.score);
        const T = K.drone.through;
        const through = T ? filter(T.type, T.hz, T.q) : null;
        if (through) through.connect(drone);
        const low = toneGains(K.drone, ctx.sampleRate);
        K.drone.tones.forEach((tone, i) => {
            const osc = ctx.createOscillator();
            osc.type = tone.wave || 'sine';
            osc.frequency.value = tone.hz;
            const g = ctx.createGain();
            g.gain.value = low[i];
            osc.connect(g);
            g.connect(through || drone);
            osc.start(now);
            sources.push(osc);
        });

        scoreParts = { whine, shaker, lfo, depth, tones, drone, sources };
        scoreSent = null;
        applyScore();
    }

    /** Send the score's moment, but only what has moved enough to hear. */
    function applyScore() {
        if (!ctx || !scoreParts) return;
        const K = S.score;
        const want = scoreOf(scoreWant, K);
        if (!scoreSent) scoreSent = { whine: NaN, cents: NaN, rate: NaN, shake: NaN, drone: NaN };
        const step = { whine: K.still.level, drone: K.still.level, cents: K.still.cents, rate: K.still.rate, shake: K.still.shake };
        // (As the bed has it: what was never sent has always moved, and
        // silence is always sent.)
        const moved = (key) => !(Math.abs(want[key] - scoreSent[key]) <= step[key]) || (want[key] === 0 && scoreSent[key] !== 0);
        const sudden = scoreWant.sudden;
        if (moved('whine')) {
            // IT GOES FASTER THAN IT COMES. Found by a light it falls away
            // while the visitor is still looking at what they found, and it
            // creeps back.
            const tau = sudden ? S.fade : (want.whine < scoreSent.whine ? K.whine.ease : K.whine.swell);
            glide(scoreParts.whine.gain, want.whine, tau);
        }
        if (moved('drone')) glide(scoreParts.drone.gain, want.drone, sudden ? S.fade : K.drone.swell);
        // Its pitch is slower than its level, so a step nearer is a slide.
        if (moved('cents')) {
            const ratio = 2 ** (want.cents / 1200);
            scoreParts.tones.forEach((osc, i) => glide(osc.frequency, K.whine.tones[i].hz * ratio, K.whine.bend));
        }
        if (moved('rate')) glide(scoreParts.lfo.frequency, want.rate, K.whine.bend);
        if (moved('shake')) {
            // It swings between all of its level and that less the shake.
            glide(scoreParts.shaker.gain, 1 - want.shake / 2, K.whine.bend);
            glide(scoreParts.depth.gain, want.shake / 2, K.whine.bend);
        }
        for (const key of Object.keys(scoreSent)) if (moved(key)) scoreSent[key] = want[key];
    }

    // ---- The silences -------------------------------------------------------

    function clearSleep() {
        if (sleepTimer !== null) {
            timers.clear(sleepTimer);
            sleepTimer = null;
        }
    }

    /** Bring the master to where the three silences say, and put the audio
     *  to sleep once it has gone quiet, or wake it. */
    function apply(tau = S.fade) {
        if (!ctx) return;
        const target = level();
        clearSleep();
        if (target > 0) {
            if (ctx.state !== 'running' && ctx.resume) quietly(ctx.resume());
            glide(master.gain, target, tau);
            return;
        }
        glide(master.gain, 0, tau);
        // A night being taped is awake, however silent the speakers are.
        if (taping) {
            if (ctx.state !== 'running' && ctx.resume) quietly(ctx.resume());
            return;
        }
        sleepTimer = timers.set(() => {
            sleepTimer = null;
            if (ctx && level() === 0 && !taping && ctx.suspend) quietly(ctx.suspend());
        }, S.sleepAfter * 1000);
    }

    // ---- A cue ----------------------------------------------------------------

    /** Glide a frequency from `hz` to `to` over `seconds`, from `at`. */
    function sweep(param, hz, to, seconds, at) {
        param.setValueAtTime(hz, at);
        if (to && seconds > 0) param.exponentialRampToValueAtTime(to, at + seconds);
    }

    /** Build one voice for `cue`, starting at `t0`. `place3d` is whether it
     *  may be placed in three dimensions. Returns its record. */
    function voice(spec, cue, t0, place3d) {
        const nodes = [];
        const sources = [];
        const out = ctx.createGain();
        nodes.push(out);
        let head = out;
        if (cue.muffle) {
            const air = filter('lowpass', cue.muffle, S.air.q);
            head.connect(air);
            nodes.push(air);
            head = air;
        }
        if (cue.wet > 0 && send) {
            const wet = ctx.createGain();
            wet.gain.value = cue.wet;
            head.connect(wet);
            wet.connect(send);
            nodes.push(wet);
        }
        let placed = false;
        if (cue.at && place3d) {
            const panner = placedAt(cue.at);
            if (panner) {
                head.connect(panner);
                nodes.push(panner);
                head = panner;
                placed = true;
            }
        }
        if (!placed && cue.pan && ctx.createStereoPanner) {
            const pan = ctx.createStereoPanner();
            pan.pan.value = cue.pan;
            head.connect(pan);
            nodes.push(pan);
            head = pan;
        }
        head.connect(buses[cue.bus || spec.bus] || buses.world);

        const rate = cue.rate || 1;
        let end = t0;
        let last = null;
        for (const layer of spec.layers) {
            const start = t0 + (layer.at || 0);
            const stop = t0 + layerEnd(layer);
            const env = ctx.createGain();
            env.gain.value = 0;
            nodes.push(env);
            let source;
            let peak;
            if (layer.tone) {
                source = ctx.createOscillator();
                source.type = layer.wave || 'sine';
                sweep(source.frequency, layer.hz * rate, layer.to ? layer.to * rate : 0, layer.glide || 0, start);
                if (layer.through) {
                    const T = layer.through;
                    const f = filter(T.type, T.hz * rate, T.q);
                    source.connect(f);
                    f.connect(env);
                    nodes.push(f);
                } else {
                    source.connect(env);
                }
                peak = toneGain(layer, layer.gain);
                source.start(start);
            } else if (layer.cry) {
                // ONE OF THE WALK'S (walkvoices.js): a throat, and it is
                // already as loud as it says.
                source = crySource(layer.cry, rate);
                source.connect(env);
                peak = layer.gain;
                source.start(start);
            } else {
                source = noiseSource();
                const f = filter(layer.noise, layer.hz * rate, layer.q);
                sweep(f.frequency, layer.hz * rate, layer.to ? layer.to * rate : 0, layer.glide || 0, start);
                source.connect(f);
                f.connect(env);
                nodes.push(f);
                peak = noiseGain(layer.noise, layer.hz, layer.q, layer.gain);
                // From somewhere in the noise, so no two steps are the
                // same stretch of it.
                source.start(start, rng() * 1.5);
            }
            nodes.push(source);
            sources.push(source);
            env.gain.setValueAtTime(0, start);
            env.gain.linearRampToValueAtTime(peak * cue.gain, start + layer.attack);
            env.gain.setTargetAtTime(0, start + layer.attack + holdOf(layer), layer.decay);
            env.connect(out);
            source.stop(stop);
            if (stop >= end) {
                end = stop;
                last = source;
            }
        }
        if (last) {
            const letGo = () => { for (const n of nodes) n.disconnect(); };
            if (last.addEventListener) last.addEventListener('ended', letGo);
            else last.onended = letGo;
        }
        return { end, placed, sources, out };
    }

    // ---- What main.js calls -----------------------------------------------------

    /** How the visitor listens: 'headphones', 'speakers' or 'none'. From a
     *  control (a gesture), or chosen for them (`chosen: false`, a QA
     *  address), which waits for a gesture to be heard. */
    function setMode(next, { chosen = true } = {}) {
        const was = mode;
        mode = cleanMode(next);
        const on = mode !== 'none';
        if (chosen) {
            unlocked = true;
            audioSession(nav(), on);
        }
        if (on && unlocked && !ctx && !failed) build();
        else if (ctx && was !== mode && on) placeFire();
        apply();
        return mode;
    }

    return {
        mode: () => mode,
        isOn: () => mode !== 'none',
        setMode,

        /** A gesture: the moment a browser will let audio start or resume.
         *  Builds the context if a way to listen was chosen without one,
         *  and wakes it if a phone put it to sleep. */
        wake() {
            if (mode === 'none') return false;
            if (!unlocked) {
                unlocked = true;
                audioSession(nav(), true);
            }
            if (!ctx && !failed) build();
            if (ctx && ctx.state !== 'running' && ctx.resume) quietly(ctx.resume());
            apply();
            return Boolean(ctx);
        },

        /** Play sound.js's cues. Nothing while silent: a cue in a muted
         *  night is not saved for later. (A night being taped is not
         *  silent, whatever the speakers are doing.) Returns how many were
         *  played. */
        play(cues) {
            if (!ctx || (level() === 0 && !taping) || !cues || !cues.length) return 0;
            const now = ctx.currentTime;
            live = live.filter((one) => one.end > now);
            let count = 0;
            for (const cue of cues) {
                if (!cue) continue;
                const spec = S.voices[cue.voice];
                if (!spec) continue;
                if (live.length >= cap) {
                    dropped += 1;
                    continue;
                }
                const room = live.filter((one) => one.placed).length < placedCap;
                live.push(voice(spec, cue, now + S.ahead + Math.max(0, cue.delay || 0), mode === 'headphones' && room));
                count += 1;
            }
            played += count;
            return count;
        },

        /** Stop everything still sounding or still to sound, at once and
         *  without a click. The bed plays on. */
        cut() {
            if (!ctx) return 0;
            const now = ctx.currentTime;
            const count = live.length;
            for (const one of live) {
                if (one.out.gain.cancelScheduledValues) one.out.gain.cancelScheduledValues(now);
                one.out.gain.setTargetAtTime(0, now, 0.02);
                for (const source of one.sources) {
                    try { source.stop(now + 0.15); } catch (e) { /* already stopped */ }
                }
            }
            live = [];
            return count;
        },

        /** The bed's moment: how well the fire is fed, how hard the wind
         *  blows and how hard it is gusting, how heavy the rain is, how
         *  near something is, how far a knock has the fire down, whether it
         *  is off (the sound board, or a night just lost), and whether it gets there at once
         *  (`sudden`) and not at its own slow pace. Cheap to call every
         *  frame. */
        bed(want) {
            bedWant = {
                fuel: want.fuel || 0, wind: want.wind || 0, gust: want.gust || 0, rain: want.rain || 0,
                hush: want.hush || 0, drawn: want.drawn || 0, off: Boolean(want.off),
                sudden: Boolean(want.sudden)
            };
            applyBed();
        },

        /** The score's moment (sound.js `scoreOf`): how much there is to
         *  dread, how deep into the dark the night is, the share of it a
         *  silence leaves, whether it is off (no night being played, or a
         *  visitor who does not want it), and whether it stops at once
         *  (`sudden`). Cheap to call every frame. */
        score(want) {
            scoreWant = {
                dread: want.dread || 0, depth: want.depth || 0, heard: want.heard === undefined ? 1 : want.heard,
                off: Boolean(want.off), sudden: Boolean(want.sudden)
            };
            applyScore();
        },

        /** Where the view points. The listener is turned to it, so a placed
         *  sound stays where it is, and on speakers the fire is moved to
         *  the side it is now on. Cheap to call every frame: the audio
         *  thread is only told when the view has turned enough to hear. */
        listen(yaw, pitch) {
            if (!ctx) return false;
            if (facing && Math.abs(yaw - facing.yaw) < S.listen.turn && Math.abs(pitch - facing.pitch) < S.listen.turn) return false;
            facing = { yaw, pitch };
            turnListener(yaw, pitch);
            if (bedParts && bedParts.fire.kind === 'stereo') {
                glide(bedParts.fire.place.pan, earOf(fire, { ...ear, yaw }, S).pan, 0.03);
            }
            return true;
        },

        /** The fire is somewhere else from the ear now ([x, y, z]): the
         *  visitor has walked (walkplay.js). Told only when it has moved
         *  enough to hear. */
        moveFire(at) {
            if (Math.hypot(at[0] - fire[0], at[1] - fire[1], at[2] - fire[2]) < 0.15) return false;
            fire = [at[0], at[1], at[2]];
            if (!ctx || !bedParts) return true;
            const F = bedParts.fire;
            if (F.kind === 'placed') setThree(F.place, ['positionX', 'positionY', 'positionZ'], fire, 'setPosition');
            else if (F.kind === 'stereo') glide(F.place.pan, earOf(fire, { ...ear, yaw: facing ? facing.yaw : 0 }, S).pan, 0.05);
            return true;
        },

        /** The visitor's volume, 0 to 1 of the mix's own level. */
        setVolume(next) {
            const v = Math.max(0, Math.min(1, Number(next)));
            if (!Number.isFinite(v) || v === volume) return volume;
            volume = v;
            apply();
            return volume;
        },

        /** The night's two silences: `held` (paused, or the tab hidden) and
         *  `over` (the night has ended). Only acts on a change. */
        silence(next) {
            const nextHeld = Boolean(next.held);
            const nextOver = Boolean(next.over);
            if (nextHeld === held && nextOver === over) return;
            const fading = nextOver && !over && !nextHeld;
            held = nextHeld;
            over = nextOver;
            apply(fading ? S.overFade : S.fade);
        },

        /**
         * THE NIGHT, TAPED, for a video of it (postcard.js, main.js). Turned
         * on, it returns a MediaStream carrying everything the night
         * sounds like from here on, or null where a browser has none to
         * give. Turned off, the tape stops.
         *
         * IT IS TAKEN BEFORE THE MASTER, at the mix's own level, so the
         * video sounds the same whatever the visitor's volume is, AND A
         * VISITOR WHO CHOSE NO SOUND STILL GETS A VIDEO WITH SOUND IN IT:
         * their speakers stay silent (the master is theirs) and the tape
         * is not. For them this is the first time a context is made, which
         * a browser allows because making a video is a press.
         */
        tape(on) {
            if (!on) {
                taping = false;
                if (tap && ctx) glide(tap.gain, 0, 0.02);
                apply();
                return null;
            }
            if (!ctx && !failed) build();
            if (!ctx || !ctx.createMediaStreamDestination) return null;
            if (!tap) {
                try {
                    tapOut = ctx.createMediaStreamDestination();
                    tap = ctx.createGain();
                    tap.gain.value = 0;
                    fed.connect(tap);
                    tap.connect(tapOut);
                } catch (e) {
                    tap = null;
                    tapOut = null;
                    return null;
                }
            }
            taping = true;
            glide(tap.gain, S.master, 0.02);
            apply();
            return tapOut.stream || null;
        },

        /** Whether the night is being taped. */
        isTaping: () => taping,

        /** Whether anything asked for will be heard by somebody: the
         *  visitor, or the tape. */
        hears: () => mode !== 'none' || taping,

        state() {
            const now = ctx ? ctx.currentTime : 0;
            const sounding = ctx ? live.filter((one) => one.end > now) : [];
            return {
                mode, on: mode !== 'none', built: Boolean(ctx), failed, held, over, taping, level: level(), volume,
                bed: bedSent ? { ...bedSent } : null,
                score: scoreSent ? { ...scoreSent } : null,
                fire: bedParts ? bedParts.fire.kind : null,
                running: ctx ? ctx.state : null,
                live: sounding.length,
                placed: sounding.filter((one) => one.placed).length,
                played, dropped
            };
        },

        dispose() {
            clearSleep();
            if (ctx && ctx.close) quietly(ctx.close());
            ctx = null;
            bedParts = null;
            scoreParts = null;
            live = [];
            tap = null;
            tapOut = null;
            taping = false;
        }
    };
}
