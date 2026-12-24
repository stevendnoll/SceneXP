// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * sound.js - what is heard, and when, and from where (TASKS N2). PURE: no
 * Web Audio here, so every rule below is tested without a browser.
 * audio.js plays what this decides.
 *
 * ADAPTED FROM EMBER TITANS' sound.js, whose ear this is: a sound is later,
 * quieter, duller and more echoed the farther off it is made. What is
 * different is what a night at a fire needs.
 *
 * A SOUND HAS A PLACE, ALL THE WAY ROUND. The Titans' gun looks one way,
 * so their ear only says left or right. Here the thing to be heard is very
 * often behind the visitor, so every cue carries where it is in the world
 * (`at`), and with headphones audio.js places it there in three dimensions.
 * It also carries a plain left-or-right (`pan`) for speakers, and where it
 * is from the view (`bearing`), which the visual cues will read (N3).
 *
 * EVERY SOUND MEANS SOMETHING (PRD principle 4). A step is one sound and
 * one distance gained, so a step's loudness, dullness and lateness are all
 * honest: they are what that distance does. Nothing here is turned up to
 * frighten, and nothing may be: no voice is more than a fixed margin over
 * the fire (config `sound.ceiling`, tests/nightmare-sound).
 *
 *   LATE      Sound covers 343 meters a second. At thirty meters that is
 *             under a tenth of a second, and it is kept anyway, for the
 *             thunder to come and because it is true.
 *   QUIETER   As the distance to a power under one (`rolloff`), from a
 *             voice's own reference distance, so a step at the tree line
 *             is faint and still there.
 *   DULLER    Air takes the highs off a far sound, so each voice goes
 *             through a lowpass that falls with distance. NEVER BELOW
 *             `air.floor`: a crunch of leaves is all top, and muffled under
 *             that line it would be silence, on a phone most of all.
 *   WETTER    More of a far sound reaches the seat off the trunks than
 *             straight across the clearing, so the share sent to the echo
 *             grows with distance. A forest scatters and does not ring, so
 *             the echo is short.
 *
 * THREE WAYS TO LISTEN (`MODES`, PRD 8.2): headphones, speakers, or no
 * sound at all. The choice is the visitor's and is never kept.
 *
 * THREE SILENCES, AND ONE PLACE THAT COMBINES THEM (`levelOf`). The
 * visitor's own choice, a night that is held (paused, or the tab hidden),
 * and a night that is over. Each answers to a different thing, and keeping
 * them apart is how coming back from a pause never un-mutes someone who
 * chose silence (Earth Defense's lesson, by way of the Titans).
 *
 * A STEP IS NEVER THE SAME TWICE. Each cue's pitch and level move a little
 * at random (`vary`), which costs nothing and is most of what keeps a walk
 * of steps from sounding like a tape.
 *
 * NOT EVERYTHING MAY SPEAK EVERY TIME. A voice's `gap` is the least time
 * between two of it.
 *
 * ONE FOUND CLOSE IS HEARD TO STOP (2026-12-19, `voiceFor`). A figure the
 * light catches makes one small tick, anywhere. One the FLASHLIGHT catches
 * inside `close` meters, where it is bent over the camp, makes the whole
 * sound of something that size stopping at once (`rattle`). It is still the
 * honest sound of the same event, and still under the ceiling: what is new
 * is that finding the near one is something heard.
 *
 * AND THEN SOME OF IT WAS MADE LOUD (2026-12-20). Steve, of a game in which
 * nothing was: "it is just not scary", and of what to do about it, "I'm all
 * for a jump scare". A few voices are now over the ceiling on purpose (a
 * voice with `loud`, config `sound.shock`): one found inside a few meters
 * (`sting`), the knock that ends a silence (`slam`), and one in the
 * visitor's face (`shriek`). Each is still the sound of a thing that has
 * happened, where it happened. A step of a run is its own voice (`run`),
 * harder and closer on the last than a walk's.
 */

import { aimDirection, turnByAim } from './light.min.js';

/** The three ways to listen. */
export const MODES = Object.freeze(['headphones', 'speakers', 'none']);

/** A way to listen, from anything at all: one of the three, and no sound
 *  for anything that is not. */
export function cleanMode(raw) {
    return MODES.includes(raw) ? raw : 'none';
}

/**
 * The events that make a sound, and the voice each is. (The night's rules
 * are N3's. These are the ones round one has a voice for.)
 */
export const HEARD = Object.freeze({
    step: 'step',
    snap: 'snap',
    knock: 'knock',
    held: 'tick',
    breath: 'breath',
    pop: 'pop',
    // What a visitor can do about them (2026-12-13). A caller's knock is
    // their voice, from where it stands. A burning stick is a rush of air
    // as it leaves the hand, its landing, and a small hiss as it goes out.
    call: 'knock',
    thrown: 'toss',
    landed: 'land',
    spent: 'hiss',
    // The storm, and a flare going out high over the seat (TASKS N5). The
    // wind and the rain are the bed's, below.
    thunder: 'thunder',
    'flare-out': 'hiss',
    // A false alarm is the voice of whatever made it (`voiceFor`, TASKS N7).
    alarm: 'owl',
    // THE FRIGHT (2026-12-20, config `scare`). One found close by the
    // flashlight, which is the loudest thing there is. One gathering itself
    // to run. Three quick knocks before every light goes, and the one
    // knock that ends a silence. One of them going up (2026-12-20,
    // evening: burned by the flashlight, or by a stick). The tent, shaken.
    found: 'sting',
    rush: 'rattle',
    raps: 'raps',
    slam: 'slam',
    burst: 'scream',
    shake: 'rustle'
});

/** What the visitor does that is heard: each event's voice, and where it
 *  is made (`'fire'`, or null for in the hand). (The flashlight's switch
 *  has a voice, `click`, and no event: the flashlight is on from the first
 *  moment now. It is the loss's to use, N6.) */
export const OWN = Object.freeze({
    fed: Object.freeze({ voice: 'log', at: 'fire' }),
    'flare-lit': Object.freeze({ voice: 'flare', at: null }),
    // The flashlight failing, and coming back: its switch, in the hand.
    flicker: Object.freeze({ voice: 'fizz', at: null }),
    blackout: Object.freeze({ voice: 'click', at: null }),
    relit: Object.freeze({ voice: 'click', at: null }),
    // Each shake of one that has hold of the visitor: wood, giving.
    shook: Object.freeze({ voice: 'creak', at: null })
});

/** The voices asked for by name, at moments of their own (main.js): the
 *  loss's two (finale.js), the flashlight's switch as it fails and the one
 *  knock, and the visitor's own heart (`heartOf`). Then the voices a step
 *  can be besides its own, and the three a false alarm can be
 *  (`voiceFor`). */
export const STAGED = Object.freeze(['click', 'rap', 'heart', 'shriek', 'split']);
export const WALKED = Object.freeze(['stepNear', 'stepAway', 'patter', 'tread', 'run']);
export const WOODS = Object.freeze(['owl', 'branch', 'animal']);
/** And what one caught by the light can be besides a tick: found close,
 *  by the flashlight. */
export const FOUND = Object.freeze(['rattle']);

/** The event kinds that make a sound, and so must each be drawn or
 *  captioned too. */
export const SOUNDING = Object.freeze(Object.keys(HEARD));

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
 * How loud everything is, all told: the master level, or nothing. THE ONE
 * PLACE THE THREE SILENCES MEET. `on` is the visitor's choice, `held` a
 * pause or a hidden tab, `over` a night that has ended. Any one is silence.
 */
export function levelOf({ on, held, over }, master) {
    return on && !held && !over ? master : 0;
}

/** A hearing: what each voice last said, for its `gap`. */
export function createHearing() {
    return { last: new Map() };
}

/** Forget, for a new night. */
export function resetHearing(hearing) {
    hearing.last.clear();
}

/** The voice an event is at this distance: a step is the heavier one
 *  inside `near` meters, and everything else is what `HEARD` says.
 *  `event` is the event itself, where there is one: a step going AWAY is
 *  a softer voice, a small one's step a lighter and quicker one, and the
 *  tallest one's a slow heavy one. ONE CAUGHT BY THE FLASHLIGHT (`beam`)
 *  INSIDE `close` METERS RATTLES: by how far it stands from the seat
 *  (`range`, as its poses count it) where the event says, and by ear if not. */
export function voiceFor(kind, distance, S, event = null) {
    const voice = HEARD[kind] || null;
    if (kind === 'alarm') return event && WOODS.includes(event.kind) ? event.kind : null;
    if (voice === 'step' && event && event.away) return 'stepAway';
    // A step of a run is a run's, whoever is running.
    if (voice === 'step' && event && event.run) return 'run';
    if (voice === 'step' && event && event.kind === 'small') return 'patter';
    if (voice === 'step' && event && event.kind === 'giant') return 'tread';
    if (voice === 'step' && distance < S.near) return 'stepNear';
    if (kind === 'held' && event && event.beam) {
        const range = Number.isFinite(event.range) ? event.range : distance;
        if (range < S.close) return 'rattle';
    }
    return voice;
}

/** The voices that are one walk, and so wait on each other's `gap`. */
const WALK = Object.freeze(['stepNear', 'stepAway']);

/**
 * A cue for `voice`: what it plays, how loud, how changed, and from where.
 * Heard at the seat (`at` null) or from a point. `rng` draws the variation,
 * `after` is seconds before it is made, `bus` sends it somewhere other
 * than its own, and `level` is the share of its loudness it is at. Null for
 * a voice there is none of.
 */
export function cueOf(voice, at, listener, S, { rng = Math.random, after = 0, bus = null, level = 1 } = {}) {
    const spec = S.voices[voice];
    if (!spec) return null;
    const vary = spec.vary || { pitch: 0, level: 0 };
    const swing = () => rng() * 2 - 1;
    const gain = Math.max(0, 1 + swing() * vary.level) * level;
    const rate = 1 + swing() * vary.pitch;
    const extra = bus ? { bus } : {};
    if (!at) {
        return {
            voice, delay: Math.max(0, after), gain, pan: 0, bearing: 0, muffle: null,
            wet: spec.wet || 0, rate, distance: 0, at: null, ...extra
        };
    }
    const ear = earOf(at, listener, S, { ref: spec.ref || S.ref, wet: spec.wet || 0 });
    return {
        voice, delay: Math.max(0, after) + ear.delay, gain: gain * ear.gain, pan: ear.pan, bearing: ear.bearing,
        muffle: ear.muffle, wet: ear.wet, rate, distance: ear.distance, at: [at[0], at[1], at[2]], ...extra
    };
}

/**
 * What is heard of these events: a cue for each that makes a sound, has a
 * place, and whose voice has waited out its `gap`. `events` are
 * `{ type, at: [x, y, z] }`. `time` is the night's clock, for the gaps.
 */
export function hear(hearing, events, listener, S, { time = 0, rng = Math.random, fire = null } = {}) {
    const cues = [];
    for (const event of events) {
        // The visitor's own: the flashlight's switch in the hand, and a log
        // going on, at the fire.
        const own = event ? OWN[event.type] : null;
        if (own) {
            const cue = cueOf(own.voice, own.at === 'fire' ? fire : null, listener, S, { rng });
            if (cue) cues.push(cue);
            continue;
        }
        if (!event || !event.at || !HEARD[event.type]) continue;
        const distance = Math.hypot(event.at[0] - listener.x, event.at[1] - listener.y, event.at[2] - listener.z);
        const voice = voiceFor(event.type, distance, S, event);
        const spec = S.voices[voice];
        if (!spec) continue;
        // A step and a near step are one walk: they wait on each other.
        const key = WALK.includes(voice) ? 'step' : voice;
        const last = hearing.last.get(key);
        if (last !== undefined && time - last < (spec.gap || 0)) continue;
        hearing.last.set(key, time);
        cues.push(cueOf(voice, event.at, listener, S, { rng }));
    }
    return cues;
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
 * `gustShare`, the same number that draws the fire in). The rain is as loud
 * as it is heavy (`rain`, 0 to 1). The insects thin as something comes near
 * (`hush`, 0 to 1), and stop for the rain. `drawn` is how far a knock has
 * the fire down (0 to 1 of its circle, fire.js), and its roar falls with
 * it, so the steps it lets in are heard. `off` silences all of it (the
 * sound board, to tell the bed from everything else).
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
 * THE WHINE is the high note, and it follows `dread` (0 to 1, watchers.js
 * `dreadOf`): silent with nothing to dread, and with more of it louder
 * (`whine`, its level), higher (`cents` above where it began), and shaking
 * faster and deeper (`rate` in hertz, `shake` the share of its level the
 * shaking takes). THE DRONE is the low one, and it is the night's: at
 * `floor` of its level as the dark falls and all of it by morning (`depth`,
 * 0 to 1), and never less than there is to dread.
 *
 * `heard` is the share of it a SILENCE leaves (1 is all of it): what takes
 * the wind and the insects takes this too, so the quiet before a knock is
 * quiet. `off` is none of it: a night that is not being played, the sound
 * board's switch, and a visitor who has turned the music off.
 */
export function scoreOf({ dread = 0, depth = 0, heard = 1, off = false } = {}, K) {
    const d = clamp(dread, 0, 1);
    const n = clamp(depth, 0, 1);
    const h = off ? 0 : clamp(heard, 0, 1);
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

/** How long a voice sounds, all its layers through. */
export function voiceLength(spec) {
    return spec.layers.reduce((most, layer) => Math.max(most, layerEnd(layer)), 0);
}
