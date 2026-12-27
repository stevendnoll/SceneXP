// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * sound.js - how a sound is heard: from where, how loud, how late, and through
 * how much air (TASKS N2). PURE: no Web Audio here, so every rule below is
 * tested without a browser. audio.js plays what this decides, and walkplay.js
 * asks for it.
 *
 * ADAPTED FROM EMBER TITANS' sound.js, whose ear this is: a sound is later,
 * quieter, duller and more echoed the farther off it is made. What is
 * different is what a walk in the dark needs.
 *
 * A SOUND HAS A PLACE, ALL THE WAY ROUND. The Titans' gun looks one way,
 * so their ear only says left or right. Here the thing to be heard is very
 * often behind the visitor, so every cue carries where it is in the world
 * (`at`), and with headphones audio.js places it there in three dimensions.
 * It also carries a plain left-or-right (`pan`) for speakers, and where it
 * is from the view (`bearing`).
 *
 *   LATE      Sound covers 343 meters a second. At thirty meters that is
 *             under a tenth of a second, and it is kept anyway, for the
 *             thunder and because it is true.
 *   QUIETER   As the distance to a power under one (`rolloff`), from a
 *             voice's own reference distance, so a step at the tree line
 *             is faint and still there.
 *   DULLER    Air takes the highs off a far sound, so each voice goes
 *             through a lowpass that falls with distance. NEVER BELOW
 *             `air.floor`: a crunch of leaves is all top, and muffled under
 *             that line it would be silence, on a phone most of all.
 *   WETTER    More of a far sound arrives off the trunks than straight
 *             through them, so the share sent to the echo grows with
 *             distance. A forest scatters and does not ring, so the echo is
 *             short.
 *
 * THREE WAYS TO LISTEN (`cleanMode`, PRD 8.2): headphones, speakers, or no
 * sound at all. The choice is the visitor's and is never kept.
 *
 * TWO SILENCES, AND ONE PLACE THAT COMBINES THEM (`levelOf`): the visitor's
 * own choice, and a walk that is held (paused, or the tab hidden). Keeping
 * them apart is how coming back from a pause never un-mutes someone who chose
 * silence (Earth Defense's lesson, by way of the Titans).
 *
 * A STEP IS NEVER THE SAME TWICE. Each cue's pitch and level move a little
 * at random (`vary`), which costs nothing and is most of what keeps a walk
 * of steps from sounding like a tape.
 *
 * NOTHING IS LOUD BY ACCIDENT. A voice is held under the fire's own level
 * (config `sound.ceiling`) unless it says that it is `loud`, and then it is
 * held under `sound.shock` (tests/nightmare-sound).
 */

import { aimDirection, turnByAim } from './light.min.js';

/** The three ways to listen. */
const MODES = Object.freeze(['headphones', 'speakers', 'none']);

/** A way to listen, from anything at all: one of the three, and no sound
 *  for anything that is not. */
export function cleanMode(raw) {
    return MODES.includes(raw) ? raw : 'none';
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** The lowpass a sound this far away is heard through, in hertz: the air's
 *  `near` at `at` meters and nearer, falling as a power of the distance,
 *  and never under `floor`. */
export function muffleOf(distance, air) {
    return Math.max(air.floor, air.near * (air.at / Math.max(air.at, distance)) ** air.power);
}

/**
 * How a sound at `point` ([x, y, z], meters) reaches the listener
 * ({ x, y, z, yaw }: the ear, and where the view points):
 * `{ distance, delay, gain, pan, bearing, muffle, wet }`. `ref` is the
 * distance a voice is at its full level, and `wet` its share sent to the
 * echo when near. `bearing` is where it is from the view, in radians,
 * positive to the right and PI behind.
 */
export function earOf(point, listener, S, { ref = S.ref, wet = 0 } = {}) {
    const dx = point[0] - listener.x;
    const dy = point[1] - listener.y;
    const dz = point[2] - listener.z;
    const distance = Math.hypot(dx, dy, dz);
    const flat = Math.hypot(dx, dz);
    // The view's right and its ahead, for a yaw: ahead is -z, and a turn to
    // the right is toward +x.
    const right = flat > 0 ? (dx * Math.cos(listener.yaw) + dz * Math.sin(listener.yaw)) / flat : 0;
    const ahead = flat > 0 ? (dx * Math.sin(listener.yaw) - dz * Math.cos(listener.yaw)) / flat : 1;
    const far = clamp(distance / S.wet.at, 0, 1);
    return {
        distance,
        delay: distance / S.speed,
        gain: Math.min(1, (ref / Math.max(ref, distance)) ** S.rolloff),
        pan: clamp(right, -1, 1) * S.pan.width,
        bearing: Math.atan2(right, ahead),
        muffle: muffleOf(distance, S.air),
        // Grows toward the far share with distance, and never falls below
        // the voice's own.
        wet: Math.min(1, Math.max(wet, wet + (S.wet.far - wet) * far))
    };
}

/**
 * How loud everything is, all told: the master level, or nothing. `on` is the
 * visitor's choice, and `held` a pause or a hidden tab. Either is silence.
 */
export function levelOf({ on, held }, master) {
    return on && !held ? master : 0;
}

/**
 * A cue for `voice`: what it plays, how loud, how changed, and from where.
 * Heard in the visitor's own ear (`at` null) or from a point. `rng` draws the
 * variation, `after` is seconds before it is made, and `level` is the share of
 * its loudness it is at. Null for a voice there is none of.
 */
export function cueOf(voice, at, listener, S, { rng = Math.random, after = 0, level = 1 } = {}) {
    const spec = S.voices[voice];
    if (!spec) return null;
    const vary = spec.vary || { pitch: 0, level: 0 };
    const swing = () => rng() * 2 - 1;
    const gain = Math.max(0, 1 + swing() * vary.level) * level;
    const rate = 1 + swing() * vary.pitch;
    if (!at) {
        return {
            voice, delay: Math.max(0, after), gain, pan: 0, bearing: 0, muffle: null,
            wet: spec.wet || 0, rate, distance: 0, at: null
        };
    }
    const ear = earOf(at, listener, S, { ref: spec.ref || S.ref, wet: spec.wet || 0 });
    return {
        voice, delay: Math.max(0, after) + ear.delay, gain: gain * ear.gain, pan: ear.pan, bearing: ear.bearing,
        muffle: ear.muffle, wet: ear.wet, rate, distance: ear.distance, at: [at[0], at[1], at[2]]
    };
}

/**
 * The listener's own axes for a view: `{ forward, up }`, each [x, y, z].
 * What the browser's listener is turned to, so a placed sound stays where
 * it is in the world as the view turns toward it.
 */
export function listenerAxes(yaw, pitch) {
    const f = aimDirection(yaw, pitch);
    const u = turnByAim({ x: 0, y: 1, z: 0 }, yaw, pitch);
    return { forward: [f.x, f.y, f.z], up: [u.x, u.y, u.z] };
}

/**
 * The bed's levels for a moment: `{ fire, insects, wind, gust, rain }`. The
 * fire is as loud as it is fed (`fuel`, 0 to 1), and silent when it is out.
 * The wind rises with the weather (`wind`, 0 to 1), and `gust` is the share
 * of that level it is blowing at this moment: its floor in a lull, and all
 * of it at the height of the hardest gust (`gust`, 0 to 1, weather.js
 * `gustShare`). The rain is as loud as it is heavy (`rain`, 0 to 1). The
 * insects thin as something comes near (`hush`, 0 to 1), and stop for the
 * rain. `drawn` is how much of the fire's roar is lost for being a long way
 * off (0 to 1). `off` silences all of it.
 */
export function bedOf({ fuel = 0, wind = 0, gust = 0, rain = 0, hush = 0, drawn = 0, off = false } = {}, B) {
    const f = clamp(fuel, 0, 1) * (1 - clamp(drawn, 0, 0.99));
    const w = clamp(wind, 0, 1);
    const r = clamp(rain, 0, 1);
    return {
        fire: off || f <= 0 ? 0 : B.fire.low + (B.fire.full - B.fire.low) * f ** 0.8,
        insects: off ? 0 : B.insects.level * (1 - clamp(hush, 0, 1)) * (1 - r),
        wind: off ? 0 : B.wind.calm + (B.wind.storm - B.wind.calm) * w,
        gust: B.wind.floor + (1 - B.wind.floor) * clamp(gust, 0, 1),
        rain: off ? 0 : B.rain.full * r
    };
}

/**
 * THE SCORE'S MOMENT (2026-12-23, config `sound.score`): `{ whine, cents,
 * rate, shake, drone }`.
 *
 * THE WHINE is the high note, and it follows `dread` (0 to 1, walkground.js
 * `dreadOf`): silent with nothing to dread, and with more of it louder
 * (`whine`, its level), higher (`cents` above where it began), and shaking
 * faster and deeper (`rate` in hertz, `shake` the share of its level the
 * shaking takes). THE DRONE is the low one, and it is the night's: at
 * `floor` of its level as the dark falls and all of it by morning (`depth`,
 * 0 to 1), and never less than there is to dread.
 *
 * `off` is none of it: a walk that is not being played, the sound board's
 * switch, and a visitor who has turned the music off.
 */
export function scoreOf({ dread = 0, depth = 0, off = false } = {}, K) {
    const d = clamp(dread, 0, 1);
    const n = clamp(depth, 0, 1);
    const h = off ? 0 : 1;
    const W = K.whine;
    const D = K.drone;
    const between = (pair, share) => pair[0] + (pair[1] - pair[0]) * share;
    return {
        whine: W.level * d ** W.curve * h,
        cents: W.rise * d,
        rate: between(W.tremolo.rate, d),
        shake: between(W.tremolo.depth, d),
        drone: D.level * (D.floor + (1 - D.floor) * Math.max(n, d)) * h
    };
}

/**
 * What each tone of a part of the score is turned up to, so that THE PART'S
 * LEVEL IS ITS LOUDNESS, as a layer's gain is: the tones' own `gain`s are
 * only their shares of it. Each is divided by what its wave carries through
 * the part's filter (`toneShare`), and the lot by the root of their sum.
 */
export function toneGains(part, sampleRate) {
    const norm = Math.sqrt(part.tones.reduce((sum, tone) => sum + tone.gain ** 2, 0));
    return part.tones.map((tone) => tone.gain / norm / Math.sqrt(toneShare(tone.wave || 'sine', tone.hz, part.through || null, sampleRate)));
}

/**
 * When the fire next cracks after `from` seconds, for a fuel level: sooner
 * and oftener the more there is to burn, and never for a fire that is out
 * (Infinity). `P` is the config's `bed.fire.pops`.
 */
export function nextPop(from, fuel, rng, P) {
    const f = clamp(fuel, 0, 1);
    if (f <= 0) return Infinity;
    const [soon, late] = P.every;
    // A low fire waits up to three times as long between cracks.
    return from + Math.max(P.least, (soon + rng() * (late - soon)) * (3 - 2 * f));
}

/**
 * THE VISITOR'S OWN HEART, with the nearest of them `nearest` meters off:
 * `{ level, every }`, the share of its loudness it is at and the seconds
 * from one beat to the next. Louder and quicker the closer it is, from
 * `from` meters to `full`. `H` is the config's `heart`.
 */
export function heartOf(nearest, H) {
    const k = clamp((H.from - nearest) / (H.from - H.full), 0, 1);
    return { level: H.level[0] + (H.level[1] - H.level[0]) * k, every: H.every[0] + (H.every[1] - H.every[0]) * k };
}

/** |H(f)|^2 of a Web Audio biquad at `f` hertz, as the browser builds it
 *  (the Web Audio spec's RBJ cookbook filters). A LOWPASS'S AND A
 *  HIGHPASS'S Q IS IN DECIBELS there, and a bandpass's is a plain ratio. */
export function biquadPower(type, hz, q, f, sampleRate) {
    const nyquist = sampleRate / 2;
    const w0 = 2 * Math.PI * Math.min(hz, nyquist * 0.999) / sampleRate;
    const cos = Math.cos(w0);
    const sin = Math.sin(w0);
    const alpha = type === 'bandpass' ? sin / (2 * q) : sin / (2 * 10 ** (q / 20));
    let b;
    if (type === 'bandpass') b = [alpha, 0, -alpha];
    else if (type === 'highpass') b = [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2];
    else b = [(1 - cos) / 2, 1 - cos, (1 - cos) / 2];
    const a = [1 + alpha, -2 * cos, 1 - alpha];
    const w = 2 * Math.PI * f / sampleRate;
    const c1 = Math.cos(w);
    const s1 = Math.sin(w);
    const c2 = Math.cos(2 * w);
    const s2 = Math.sin(2 * w);
    const nr = b[0] + b[1] * c1 + b[2] * c2;
    const ni = -(b[1] * s1 + b[2] * s2);
    const dr = a[0] + a[1] * c1 + a[2] * c2;
    const di = -(a[1] * s1 + a[2] * s2);
    return (nr * nr + ni * ni) / (dr * dr + di * di);
}

/**
 * The share of white noise's power a Web Audio biquad passes, from 0 hertz
 * to `hi` (the whole band by default).
 *
 * WHY IT IS HERE: a noise layer's loudness is set by how much of the
 * spectrum its filter passes far more than by its gain (High Water's
 * lesson). audio.js divides each noise layer by the root of this, so a
 * layer's `gain` in the config IS its loudness, whatever its filter's width.
 */
export function noiseShare(type, hz, q, sampleRate, hi = sampleRate / 2) {
    const nyquist = sampleRate / 2;
    const steps = 2048;
    const top = Math.min(hi, nyquist);
    let sum = 0;
    for (let i = 0; i < steps; i++) {
        sum += biquadPower(type, hz, q, (i + 0.5) / steps * top, sampleRate);
    }
    return sum / steps * (top / nyquist);
}

/**
 * The power of an oscillator's wave of unit height at `hz`, through a
 * filter `through` ({ type, hz, q }) or none: the sum over its harmonics.
 * A sine alone is a half. audio.js divides a tone by the root of this, so
 * a tone's `gain` is its loudness too.
 */
export function toneShare(wave, hz, through, sampleRate) {
    const nyquist = sampleRate / 2;
    let sum = 0;
    for (let n = 1; n * hz < nyquist && n <= 400; n++) {
        let a = 0;
        if (wave === 'sawtooth') a = 2 / (Math.PI * n);
        else if (wave === 'square') a = n % 2 ? 4 / (Math.PI * n) : 0;
        else if (wave === 'triangle') a = n % 2 ? 8 / (Math.PI * Math.PI * n * n) : 0;
        else a = n === 1 ? 1 : 0;
        if (!a) continue;
        const h = through ? biquadPower(through.type, through.hz, through.q, n * hz, sampleRate) : 1;
        sum += (a * a / 2) * h;
    }
    return sum;
}

/** How long a layer holds at its height. */
export function holdOf(layer) {
    return layer.hold || 0;
}

/** How long a layer sounds, from the voice's start: its own delay, its
 *  attack, its hold, and enough of its decay to fall sixty decibels. */
export function layerEnd(layer) {
    return (layer.at || 0) + layer.attack + holdOf(layer) + layer.decay * 7;
}
