// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * sound.js - what is heard, and when, and from where (TASKS T8). PURE: no
 * Web Audio here, so every rule below is tested without a browser.
 * audio.js plays what this decides.
 *
 * THE RULES SAY WHAT HAPPENED, AND THIS SAYS HOW IT SOUNDS FROM THE SEAT.
 * main.js hands the same events to the effects, the HUD and `hear`, so a
 * sound is only ever made by something that is also drawn (PRD 17.4,
 * tests/titan-sound holds it against main.js's own list).
 *
 * WHAT MAKES A TITAN SOUND ENORMOUS is distance, done the way air does it:
 *
 *   LATE      Sound covers 343 meters a second. A footfall 400 meters out
 *             is heard 1.2 seconds after its dust is seen, and the gap is
 *             the strongest scale cue there is (PLANNING 10).
 *   QUIETER   As one over the distance, from a voice's own reference
 *             distance, so a footfall is still big at 700 meters and a
 *             round's chip on stone is small at 400.
 *   DULLER    Air takes the highs off a far sound, so each far voice goes
 *             through a lowpass that falls with distance. A near footfall
 *             has its crunch and a far one is a thud. NEVER BELOW
 *             `air.floor`: a phone's speaker plays almost nothing under
 *             about 500 hertz (Earth Defense's lesson), and a far sound
 *             muffled under that line would be silence on a phone.
 *   WETTER    More of a far sound reaches the seat off the city than
 *             straight across the field, so the share sent to the echo
 *             grows with distance.
 *   TO ONE SIDE  Left or right of where the gun points. The seat never
 *             moves, it only turns, so a pan is all the placing there is
 *             to do, and it is never all the way to one ear (`pan.width`).
 *
 * THREE SILENCES, AND ONE PLACE THAT COMBINES THEM (`levelOf`). The visitor's
 * own off, a game that is held (paused, or the tab hidden), and a run that
 * is over. Each answers to a different thing, and keeping them apart is how
 * resuming from a pause never un-mutes someone who muted (Earth Defense).
 *
 * A ROUND IS NEVER THE SAME TWICE. Ten a second of one identical sound is a
 * machine gun in a cartoon. Each cue's pitch and level move a little at
 * random (`vary`), which costs nothing and is most of what keeps a long
 * burst from tiring the ear.
 *
 * NOT EVERYTHING MAY SPEAK EVERY TIME. A voice's `gap` is the least time
 * between two of it, so a storm of hits on stone is a rattle and not a wall.
 * The gun itself has none: every round fired is heard.
 */

/** The events that make a sound, and so must each be drawn too. */
export const SOUNDING = Object.freeze(['fired', 'hit', 'ground', 'burst', 'footfall', 'reload-start', 'reload-end']);

/** The voice each weapon's shot is. */
const SHOT = Object.freeze({ mg: 'gun', flak: 'flak', rockets: 'rocket', lance: 'lance' });

/** The voice each weapon's burst is. */
const BURST = Object.freeze({ rockets: 'blast', flak: 'airburst' });

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * How a sound at `point` ([x, y, z], meters) reaches the listener
 * ({ x, y, z, yaw }): `{ distance, delay, gain, pan, muffle, wet }`.
 * `ref` is the distance a voice is at its full level, and `wet` its share
 * sent to the echo when near.
 */
export function earOf(point, listener, S, { ref = S.ref, wet = 0 } = {}) {
    const dx = point[0] - listener.x;
    const dy = point[1] - listener.y;
    const dz = point[2] - listener.z;
    const distance = Math.hypot(dx, dy, dz);
    const flat = Math.hypot(dx, dz);
    // The gun's right, for a yaw (stage.js aimDirection: ahead is -z, and a
    // turn to the right is toward +x).
    const right = flat > 0 ? (dx * Math.cos(listener.yaw) + dz * Math.sin(listener.yaw)) / flat : 0;
    const far = clamp(distance / S.wet.at, 0, 1);
    return {
        distance,
        delay: distance / S.speed,
        gain: Math.min(1, (ref / Math.max(ref, distance)) ** S.rolloff),
        pan: clamp(right, -1, 1) * S.pan.width,
        muffle: muffleOf(distance, S.air),
        // Grows toward the far share with distance, and never falls below
        // the voice's own.
        wet: Math.min(1, Math.max(wet, wet + (S.wet.far - wet) * far))
    };
}

/** The lowpass a sound this far away is heard through, in hertz: the air's
 *  `near` at `at` meters and nearer, falling as a power of the distance,
 *  and never under `floor`. */
export function muffleOf(distance, air) {
    return Math.max(air.floor, air.near * (air.at / Math.max(air.at, distance)) ** air.power);
}

/**
 * How loud everything is, all told: the master level, or nothing. THE ONE
 * PLACE THE THREE SILENCES MEET. `on` is the visitor's choice, `held` a
 * pause or a hidden tab, `over` a run that has ended. Any one is silence.
 */
export function levelOf({ on, held, over }, master) {
    return on && !held && !over ? master : 0;
}

/** A hearing: what each voice last said, for its `gap`. */
export function createHearing() {
    return { last: new Map() };
}

/** Forget, for a new run. */
export function resetHearing(hearing) {
    hearing.last.clear();
}

/**
 * A cue for `voice`: what it plays, how loud, and how changed. Heard at the
 * gun (`at` null) or from a point. `size` scales a footfall by the titan's
 * height, `rng` draws the variation.
 */
export function cueOf(voice, at, listener, S, { size = 0, rng = Math.random } = {}) {
    const spec = S.voices[voice];
    if (!spec) return null;
    const vary = spec.vary || { pitch: 0, level: 0 };
    const swing = () => rng() * 2 - 1;
    let gain = 1 + swing() * vary.level;
    let rate = 1 + swing() * vary.pitch;
    if (size > 0 && spec.size) {
        // A bigger titan is a louder and a deeper footfall.
        gain *= (size / spec.size.of) ** spec.size.louder;
        rate *= (spec.size.of / size) ** spec.size.deeper;
    }
    if (!at) {
        return { voice, delay: 0, gain: Math.max(0, gain), pan: 0, muffle: null, wet: spec.wet || 0, rate, distance: 0 };
    }
    const ear = earOf(at, listener, S, { ref: spec.ref || S.ref, wet: spec.wet || 0 });
    return {
        voice, delay: ear.delay, gain: Math.max(0, gain * ear.gain), pan: ear.pan,
        muffle: ear.muffle, wet: ear.wet, rate, distance: ear.distance
    };
}

/**
 * What a batch of the rules' events sounds like: a list of cues. `time` is
 * the run's clock (for each voice's `gap`), `sizeOf(id)` a titan's height
 * in meters, and `rng` the variation's dice.
 */
export function hear(hearing, events, listener, S, { time = 0, sizeOf = () => 0, rng = Math.random } = {}) {
    const cues = [];
    const say = (voice, at, extra) => {
        const spec = S.voices[voice];
        if (!spec) return;
        const last = hearing.last.get(voice);
        if (spec.gap > 0 && last !== undefined && time - last < spec.gap) return;
        hearing.last.set(voice, time);
        const cue = cueOf(voice, at, listener, S, { ...extra, rng });
        if (cue) cues.push(cue);
    };
    for (const event of events) {
        switch (event.type) {
            case 'fired':
                say(SHOT[event.weapon] || 'gun', null);
                break;
            case 'hit':
                // A blast or a shell's burst is its own sound, so only a
                // round or the lance chips stone.
                if (!BURST[event.weapon]) say('stone', event.point);
                // The mark on the reticle for a weak point, heard at once:
                // it is the HUD's, not the field's.
                if (event.weak && !event.spent) say('mark', null);
                break;
            case 'ground':
                say('dirt', event.point);
                break;
            case 'burst':
                say(BURST[event.weapon] || 'blast', event.point);
                break;
            case 'footfall':
                say('footfall', [event.x, 0, event.z], { size: sizeOf(event.id) });
                break;
            case 'reload-start':
                say('reload', null);
                break;
            case 'reload-end':
                say('reloaded', null);
                break;
            default:
        }
    }
    return cues;
}

/**
 * The bed's levels for a moment: `{ wind, rumble, duck }`. The wind rises
 * with the storm (`weather` 0 to 1). While the visitor fires, the bed steps
 * back by `duck`, so the background is always quieter than the visitor
 * (PRD 7.3) and the gun is never fighting the weather.
 */
export function bedOf({ weather = 0, firing = false } = {}, B) {
    const w = clamp(weather, 0, 1);
    return {
        wind: B.wind.calm + (B.wind.storm - B.wind.calm) * w,
        rumble: B.rumble.level,
        duck: firing ? B.duck : 1
    };
}

/**
 * The share of white noise's power a Web Audio biquad passes, from 0 hertz
 * to `hi` (the whole band by default), as the browser builds it (the Web
 * Audio spec's RBJ cookbook filters). A LOWPASS'S AND A HIGHPASS'S Q IS IN
 * DECIBELS there, and a bandpass's is a plain ratio.
 *
 * WHY IT IS HERE: a noise layer's loudness is set by how much of the
 * spectrum its filter passes far more than by its gain (High Water's
 * lesson). audio.js divides each noise layer by the root of this, so a
 * layer's `gain` in the config IS its loudness, whatever its filter's width.
 */
export function noiseShare(type, hz, q, sampleRate, hi = sampleRate / 2) {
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
    const steps = 2048;
    const top = Math.min(hi, nyquist);
    let sum = 0;
    for (let i = 0; i < steps; i++) {
        const f = (i + 0.5) / steps * top;
        const w = 2 * Math.PI * f / sampleRate;
        const c1 = Math.cos(w);
        const s1 = Math.sin(w);
        const c2 = Math.cos(2 * w);
        const s2 = Math.sin(2 * w);
        const nr = b[0] + b[1] * c1 + b[2] * c2;
        const ni = -(b[1] * s1 + b[2] * s2);
        const dr = a[0] + a[1] * c1 + a[2] * c2;
        const di = -(a[1] * s1 + a[2] * s2);
        sum += (nr * nr + ni * ni) / (dr * dr + di * di);
    }
    return sum / steps * (top / nyquist);
}

/** How long a layer sounds, from its start: its attack and enough of its
 *  decay to fall sixty decibels. */
export function layerEnd(layer) {
    return (layer.at || 0) + layer.attack + layer.decay * 7;
}

/** How long a voice sounds, all its layers through. */
export function voiceLength(spec) {
    return spec.layers.reduce((most, layer) => Math.max(most, layerEnd(layer)), 0);
}
