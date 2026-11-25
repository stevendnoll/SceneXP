// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * audio.js - the sound, played (TASKS T8). sound.js decides what is heard;
 * this builds it out of Web Audio and nothing else.
 *
 * NO AUDIO FILES, EVER (PRD 17.1). Every voice is oscillators and one
 * buffer of noise, shaped by the layer lists in config `sound.voices`. So
 * nothing is downloaded, nothing can fail to load halfway through a run,
 * and the page's security policy needs no media-src.
 *
 * OFF ON EVERY ARRIVAL, AND NOTHING BUILT UNTIL THE VISITOR ASKS (PRD 17.2).
 * No AudioContext exists until the visitor turns the sound on, which is
 * also the gesture a browser needs before it will play anything. A page
 * that is never asked makes no sound and holds no audio hardware. The
 * choice is not remembered (PLANNING 10).
 *
 * ON AN iPHONE plain Web Audio is muted by the ring switch. A visitor who
 * turns the sound on has asked for it, so where Safari offers
 * navigator.audioSession it is set to playback, through the switch, as
 * www/leaves and www/derby do. That needs no audio element and no change to
 * the page's security policy. An iPhone older than iOS 17 has no such
 * thing, and there the switch still decides.
 *
 * ONE VOICE, MANY LAYERS, ALL LET GO. A cue builds its layers (a sine, or
 * noise through a filter), each with its own rise and fall, through the
 * voice's own lowpass for distance and its pan, into a bus, with a share
 * sent to the echo. Every node is disconnected when the longest layer ends,
 * so nothing piles up across a run.
 *
 * THE MIX: four buses (the gun, the field, the HUD, the bed) into one mix,
 * through a limiter, then the master, which is where the three silences
 * act (sound.js levelOf). The echo is one convolver for everything, its
 * room made here from decaying noise (`fillReverb`).
 *
 * ASLEEP WHEN SILENT. A muted, paused or finished game fades out and then
 * suspends the context, so it costs no battery, and anything already
 * scheduled waits in the stopped audio clock and plays when the game goes
 * on: a footfall on its way when the pause came is heard after it.
 *
 * Every call is safe before the context exists, after it has gone, and in
 * a browser with no Web Audio at all, which is simply a quiet game.
 */

import { levelOf, bedOf, noiseShare, layerEnd } from './sound.min.js';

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
 * `bright` to `dark`), as a city's walls give back less of the highs the
 * further the sound has travelled.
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
 * The sound, off. `S` is config.sound. `mobile` takes the smaller cap and
 * the shorter echo. `win` and `nav` are the window and navigator, read when
 * the sound is first turned on.
 *
 * Returns { isOn, setOn, toggle, wake, play, bed, silence, state, dispose }.
 */
export function createAudio(S, {
    mobile = false,
    win = () => (typeof window === 'undefined' ? null : window),
    nav = () => (typeof navigator === 'undefined' ? null : navigator),
    rng = Math.random,
    timers = { set: (fn, ms) => setTimeout(fn, ms), clear: (id) => clearTimeout(id) }
} = {}) {
    let ctx = null;
    let failed = false;
    let on = false;
    // A gesture has happened, so a context may be made.
    let unlocked = false;
    let held = false;
    let over = false;
    let master = null;
    let mix = null;
    let send = null;
    let noise = null;
    const buses = {};
    let bedParts = null;
    let bedWant = { weather: 0, firing: false };
    let bedSent = null;
    let sleepTimer = null;
    let live = [];
    let played = 0;
    let dropped = 0;
    const shares = new Map();
    const cap = mobile ? S.mobileCap : S.cap;

    const level = () => levelOf({ on, held, over }, S.master);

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

    function filter(type, hz, q) {
        const f = ctx.createBiquadFilter();
        f.type = type;
        f.frequency.value = hz;
        // Always set: an unset Q is the browser's default, which rings.
        f.Q.value = q;
        return f;
    }

    function noiseSource() {
        const source = ctx.createBufferSource();
        source.buffer = noise;
        source.loop = true;
        return source;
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
            } else {
                mix.connect(master);
            }
            for (const name of ['gun', 'world', 'hud', 'bed']) {
                buses[name] = ctx.createGain();
                buses[name].connect(mix);
            }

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
            return true;
        } catch (e) {
            ctx = null;
            failed = true;
            return false;
        }
    }

    // ---- The bed ------------------------------------------------------------

    /** The wind and the rumble: always running while the sound is on. */
    function buildBed() {
        const B = S.bed;
        const now = ctx.currentTime;
        const wind = ctx.createGain();
        wind.gain.value = 0;
        const gust = ctx.createGain();
        gust.gain.value = 1;
        wind.connect(gust);
        gust.connect(buses.bed);
        const sources = [];
        for (const band of B.wind.bands) {
            const source = noiseSource();
            const f = filter('bandpass', band.hz, band.q);
            const g = ctx.createGain();
            g.gain.value = noiseGain('bandpass', band.hz, band.q, band.gain);
            source.connect(f);
            f.connect(g);
            g.connect(wind);
            source.start(now, rng() * 1.9);
            sources.push(source);
        }
        // Gusts: slow swells added to the gust gain.
        for (const swell of B.wind.gusts) {
            const osc = ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.value = swell.hz;
            const depth = ctx.createGain();
            depth.gain.value = swell.depth;
            osc.connect(depth);
            depth.connect(gust.gain);
            osc.start(now);
            sources.push(osc);
        }
        const R = B.rumble;
        const source = noiseSource();
        const f = filter('lowpass', R.hz, R.q);
        const g = ctx.createGain();
        g.gain.value = noiseGain('lowpass', R.hz, R.q, 1);
        const rumble = ctx.createGain();
        rumble.gain.value = 0;
        source.connect(f);
        f.connect(g);
        g.connect(rumble);
        rumble.connect(buses.bed);
        source.start(now, rng() * 1.9);
        sources.push(source);
        bedParts = { wind, rumble, sources };
        bedSent = null;
        applyBed();
    }

    /** Move a param toward `value` with time constant `tau`, from a moment
     *  just ahead of the audio clock. */
    function glide(param, value, tau) {
        param.setTargetAtTime(value, ctx.currentTime + S.ahead, tau);
    }

    /** Send the bed's levels, but only those that have moved enough to
     *  hear, so a steady storm is not an event a frame. */
    function applyBed() {
        if (!ctx || !bedParts) return;
        const B = S.bed;
        const want = bedOf(bedWant, B);
        if (!bedSent) bedSent = { wind: NaN, rumble: NaN, duck: 1 };
        // NaN has never been sent, so it always counts as moved.
        const moved = (key) => !(Math.abs(want[key] - bedSent[key]) <= B.still);
        if (moved('wind')) glide(bedParts.wind.gain, want.wind, B.swell);
        if (moved('rumble')) glide(bedParts.rumble.gain, want.rumble, B.swell);
        if (moved('duck')) glide(buses.bed.gain, want.duck, want.duck < bedSent.duck ? B.attack : B.release);
        for (const key of ['wind', 'rumble', 'duck']) if (moved(key)) bedSent[key] = want[key];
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
        sleepTimer = timers.set(() => {
            sleepTimer = null;
            if (ctx && level() === 0 && ctx.suspend) quietly(ctx.suspend());
        }, S.sleepAfter * 1000);
    }

    // ---- A cue ----------------------------------------------------------------

    /** Glide a frequency from `hz` to `to` over `seconds`, from `at`. */
    function sweep(param, hz, to, seconds, at) {
        param.setValueAtTime(hz, at);
        if (to && seconds > 0) param.exponentialRampToValueAtTime(to, at + seconds);
    }

    /** Build one voice for `cue`, starting at `t0`. Returns when it ends. */
    function voice(spec, cue, t0) {
        const nodes = [];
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
        if (cue.pan && ctx.createStereoPanner) {
            const pan = ctx.createStereoPanner();
            pan.pan.value = cue.pan;
            head.connect(pan);
            nodes.push(pan);
            head = pan;
        }
        head.connect(buses[spec.bus] || buses.world);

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
                source.type = 'sine';
                sweep(source.frequency, layer.hz * rate, layer.to ? layer.to * rate : 0, layer.glide || 0, start);
                source.connect(env);
                // A sine's RMS is its peak over the root of two.
                peak = layer.gain * Math.SQRT2;
                source.start(start);
            } else {
                source = noiseSource();
                const f = filter(layer.noise, layer.hz * rate, layer.q);
                sweep(f.frequency, layer.hz * rate, layer.to ? layer.to * rate : 0, layer.glide || 0, start);
                source.connect(f);
                f.connect(env);
                nodes.push(f);
                peak = noiseGain(layer.noise, layer.hz, layer.q, layer.gain);
                // From somewhere in the noise, so no two rounds are the
                // same stretch of it.
                source.start(start, rng() * 1.5);
            }
            nodes.push(source);
            env.gain.setValueAtTime(0, start);
            env.gain.linearRampToValueAtTime(peak * cue.gain, start + layer.attack);
            env.gain.setTargetAtTime(0, start + layer.attack, layer.decay);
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
        return end;
    }

    // ---- What main.js calls -----------------------------------------------------

    /** The visitor's own choice, from a control or M (a gesture), or a
     *  choice made for them (`chosen: false`, the QA address), which waits
     *  for a gesture to be heard. */
    function setOn(next, { chosen = true } = {}) {
        on = Boolean(next);
        if (chosen) {
            unlocked = true;
            audioSession(nav(), on);
        }
        if (on && unlocked && !ctx && !failed) build();
        apply();
        return on;
    }

    return {
        isOn: () => on,
        setOn,
        toggle: () => setOn(!on),

        /** A gesture: the moment a browser will let audio start or resume.
         *  Builds the context if the sound was chosen without one, and
         *  wakes it if a phone put it to sleep, even while a pause still
         *  holds the master at nothing. */
        wake() {
            if (!on) return false;
            if (!unlocked) {
                unlocked = true;
                audioSession(nav(), true);
            }
            if (!ctx && !failed) build();
            if (ctx && ctx.state !== 'running' && ctx.resume) quietly(ctx.resume());
            apply();
            return Boolean(ctx);
        },

        /** Play sound.js's cues. Nothing while silent: a cue in a muted game
         *  is not saved for later. Returns how many were played. */
        play(cues) {
            if (!ctx || level() === 0 || !cues || !cues.length) return 0;
            const now = ctx.currentTime;
            live = live.filter((end) => end > now);
            let count = 0;
            for (const cue of cues) {
                const spec = S.voices[cue.voice];
                if (!spec) continue;
                if (live.length >= cap && !spec.keep) {
                    dropped += 1;
                    continue;
                }
                live.push(voice(spec, cue, now + S.ahead + Math.max(0, cue.delay || 0)));
                count += 1;
            }
            played += count;
            return count;
        },

        /** The bed's moment: how far into the storm, and whether the
         *  visitor is firing. Cheap to call every frame. */
        bed(want) {
            bedWant = { weather: want.weather || 0, firing: Boolean(want.firing) };
            applyBed();
        },

        /** The game's two silences: `held` (paused, or the tab hidden) and
         *  `over` (the run has ended). Only acts on a change. */
        silence(next) {
            const nextHeld = Boolean(next.held);
            const nextOver = Boolean(next.over);
            if (nextHeld === held && nextOver === over) return;
            const fading = nextOver && !over && !nextHeld;
            held = nextHeld;
            over = nextOver;
            apply(fading ? S.overFade : S.fade);
        },

        state() {
            return {
                on, built: Boolean(ctx), failed, held, over, level: level(),
                running: ctx ? ctx.state : null,
                live: ctx ? live.filter((end) => end > ctx.currentTime).length : 0,
                played, dropped
            };
        },

        dispose() {
            clearSleep();
            if (ctx && ctx.close) quietly(ctx.close());
            ctx = null;
            bedParts = null;
            live = [];
        }
    };
}
