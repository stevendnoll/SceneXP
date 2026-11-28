// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * sound.js - what is heard, and when, and from where (TASKS T8). PURE: no
 * Web Audio here, so every rule below is tested without a browser.
 * audio.js plays what this decides.
 *
 * THE RULES SAY WHAT HAPPENED, AND THIS SAYS HOW IT SOUNDS FROM THE SEAT.
 * main.js hands the same events to the effects, the HUD and `hear`, so a
 * sound is only ever made by something that is also drawn (PRD 17.4,
 * tests/titan-sound holds it against main.js's own list). The setting's
 * views report what they began each frame, and `hearSetting` hears that.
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
 * A THING THAT MOVES IS FOLLOWED (`pathCue`, round 2): an aircraft or a
 * thrown boulder is placed every fraction of a second along its way, each
 * place heard as late as its own distance makes it, and its pitch rises
 * while it closes and falls as it goes, as the sound's own arrival is
 * squeezed and stretched (a share of the real Doppler shift).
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
 *
 * THE WIND GUSTS (Steve's QA of round 1: "too loud and constant"). Gusts
 * come one at a time from a random schedule (`nextGust`), with lulls
 * between where the wind falls to a breath.
 */

import { arcOf } from './rubble.min.js';
import { aircraftOf, lengthOf } from './ambient.min.js';

/**
 * The events that make a sound, and so must each be drawn too. Round 1's
 * seven, then round 2's: the titans, the rubble, the radio, the pickups,
 * the strike and the alarm.
 */
export const SOUNDING = Object.freeze([
    'fired', 'hit', 'ground', 'burst', 'footfall', 'reload-start', 'reload-end',
    'released', 'breach', 'risen', 'windup', 'strike', 'stagger', 'death', 'throw', 'rock', 'rock-shattered',
    'rock-landed', 'call', 'repair-start', 'strike-marked', 'icon-shown', 'icon-taken', 'weapon',
    'belt-empty', 'damaged', 'hazard-hit', 'hazard-blown', 'friendly'
]);

/** The voice each weapon's shot is. */
const SHOT = Object.freeze({ mg: 'gun', rockets: 'rocket' });

/** The voice each weapon's burst is. */
const BURST = Object.freeze({ rockets: 'blast' });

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
 * gun (`at` null) or from a point. `size` scales a voice by the titan's
 * height, `rng` draws the variation, `calm` softens a `loud` voice,
 * `after` is seconds before it is made, `length` how long a `sustain`
 * voice holds, and `bus` sends it somewhere other than its own.
 */
export function cueOf(voice, at, listener, S, { size = 0, rng = Math.random, calm = false, after = 0, length = 0, bus = null } = {}) {
    const spec = S.voices[voice];
    if (!spec) return null;
    const vary = spec.vary || { pitch: 0, level: 0 };
    const swing = () => rng() * 2 - 1;
    let gain = 1 + swing() * vary.level;
    let rate = 1 + swing() * vary.pitch;
    if (size > 0 && spec.size) {
        // A bigger titan is a louder and a deeper voice.
        gain *= (size / spec.size.of) ** spec.size.louder;
        rate *= (spec.size.of / size) ** spec.size.deeper;
    }
    if (calm && spec.loud) gain *= S.calm;
    const extra = {};
    if (bus) extra.bus = bus;
    if (spec.sustain) extra.length = Math.max(0, length);
    if (!at) {
        return {
            voice, delay: Math.max(0, after), gain: Math.max(0, gain), pan: spec.pan || 0, muffle: null,
            wet: spec.wet || 0, rate, distance: 0, ...extra
        };
    }
    const ear = earOf(at, listener, S, { ref: spec.ref || S.ref, wet: spec.wet || 0 });
    return {
        voice, delay: Math.max(0, after) + ear.delay, gain: Math.max(0, gain * ear.gain), pan: ear.pan,
        muffle: ear.muffle, wet: ear.wet, rate, distance: ear.distance, ...extra
    };
}

/**
 * A cue that FOLLOWS a moving thing: `positionAt(t)` says where it is at
 * `t` seconds of the run's clock (or null where it is not), from `from` to
 * `to`, and `now` is the clock now. Each place is heard as late as its own
 * distance makes it. Returns a cue whose `path` is `{ at, gain, pan,
 * muffle, rate }` from its start, or null if it is never anywhere.
 */
export function pathCue(voice, positionAt, from, to, now, listener, S, { rng = Math.random, calm = false, bus = null } = {}) {
    const spec = S.voices[voice];
    if (!spec || !(to > from)) return null;
    const P = S.path;
    const ref = spec.ref || S.ref;
    const points = [];
    const steps = Math.ceil((to - from) / P.step - 1e-9);
    for (let i = 0; i <= steps; i++) {
        const t = Math.min(to, from + i * P.step);
        const p = positionAt(t);
        if (!p) continue;
        const ear = earOf(p, listener, S, { ref, wet: spec.wet || 0 });
        points.push({ t, arrive: t - now + ear.delay, ear });
    }
    if (points.length < 2) return null;
    const base = cueOf(voice, null, listener, S, { rng, calm, bus });
    const share = spec.doppler || 0;
    const delay = Math.max(0, points[0].arrive);
    const path = points.map((point, i) => {
        // How much faster the sound arrives than it was sent: the Doppler
        // factor, from this place's neighbors, a share of it, held in.
        const a = points[Math.max(0, i - 1)];
        const b = points[Math.min(points.length - 1, i + 1)];
        const sent = b.t - a.t;
        const heard = b.arrive - a.arrive;
        const raw = heard > 0 ? sent / heard : 1;
        const rate = clamp(1 + (raw - 1) * share, 1 / P.most, P.most);
        return {
            at: Math.max(0, point.arrive - delay),
            gain: point.ear.gain,
            pan: point.ear.pan,
            muffle: point.ear.muffle,
            rate
        };
    });
    const wet = points.reduce((sum, p) => sum + p.ear.wet, 0) / points.length;
    const closest = points.reduce((most, p) => Math.min(most, p.ear.distance), Infinity);
    return {
        ...base,
        delay,
        pan: path[0].pan,
        muffle: path[0].muffle,
        wet,
        distance: closest,
        length: path[path.length - 1].at,
        path
    };
}

/** Where a titan's head is, or its hands, from the page's `whereOf(id)`
 *  ({ x, z, height }): `up` of its height above its feet. */
function partOf(where, up) {
    return where ? [where.x, where.height * up, where.z] : null;
}

/**
 * What a batch of the rules' events sounds like: a list of cues. `time` is
 * the run's clock now. The page says what only it knows: `sizeOf(id)` a
 * titan's height, `whereOf(id)` where a titan stands (`{ x, z, height,
 * rise }`), `rockOf(id)` a boulder in the air, `strikePlan()` the air
 * strike just called (`{ lands, aircraft: [positionAt], blasts: [{ at,
 * point }] }`), `maxHealth`, `fallSeconds` (how long a fall takes),
 * `calm`, and `rng`, the variation's dice.
 */
export function hear(hearing, events, listener, S, {
    time = 0, sizeOf = () => 0, whereOf = () => null, rockOf = () => null, strikePlan = () => null,
    maxHealth = 0, fallSeconds = 0, calm = false, rng = Math.random
} = {}) {
    const cues = [];
    const gapped = (voice) => {
        const spec = S.voices[voice];
        if (!spec) return true;
        const last = hearing.last.get(voice);
        if (spec.gap > 0 && last !== undefined && time - last < spec.gap) return true;
        hearing.last.set(voice, time);
        return false;
    };
    const say = (voice, at, extra = {}) => {
        if (gapped(voice)) return;
        const cue = cueOf(voice, at, listener, S, { calm, ...extra, rng });
        if (cue) cues.push(cue);
    };
    /** A titan's voice, from its head, scaled by its height. */
    const titanSays = (voice, id, up = 0.85, extra = {}) => {
        const where = whereOf(id);
        if (!where) return;
        say(voice, partOf(where, up), { size: where.height, ...extra });
    };
    for (const event of events) {
        switch (event.type) {
            case 'fired':
                say(SHOT[event.weapon] || 'gun', null);
                break;
            case 'hit':
                // A blast is its own sound, so only a round chips stone.
                // A ROCKET ON A TITAN breaks pieces off it (main.js throws
                // them), heard as a boulder coming apart, under the blast.
                if (!BURST[event.weapon]) say('stone', event.point);
                else if (event.id !== undefined && event.damage > 0) say('shatter', event.point);
                // A weak point cracks under it, heard from the titan (Steve's
                // QA, 2026-11-27: the reticle's ding is gone).
                if (event.weak && !event.spent) say('crack', event.point);
                break;
            case 'ground':
                say('dirt', event.point);
                break;
            // A jet or a truck on the field (hazards.js): a round striking
            // something hard, and, gone up, as heavy a blast as a bomb's.
            case 'hazard-hit':
                if (!BURST[event.weapon]) say('stone', event.point);
                break;
            case 'hazard-blown':
                say('bomb', event.point);
                break;
            // Friendly fire (friends.js): a round striking steel or glass,
            // heard as one striking anything hard. A rocket's is its blast.
            case 'friendly':
                if (!BURST[event.weapon]) say('stone', event.point);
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

            // ---- The titans --------------------------------------------
            case 'released': {
                // A titan is released climbing out of the ground (titans.js
                // `rising`), and the ground shakes for as long as the climb
                // takes. (The rules' `rise` is something else: getting up
                // from a knee, which is silent, its groan having gone down
                // with it.)
                const where = whereOf(event.id);
                if (where) say('rumble', [where.x, 0, where.z], { size: where.height, length: where.rise || 0 });
                break;
            }
            case 'breach':
                say('breach', [event.x, 0, event.z], { size: event.height });
                break;
            case 'risen':
                titanSays('roar', event.id);
                break;
            case 'windup':
                titanSays('heave', event.id, 0.7);
                break;
            case 'strike':
                // The blow lands on the emplacement itself.
                say('blow', null);
                break;
            case 'stagger':
                titanSays('groan', event.id);
                break;
            case 'death': {
                titanSays('death', event.id);
                // And the body coming down, when the fall ends.
                const where = whereOf(event.id);
                if (where) say('fall', [where.x, 0, where.z], { size: where.height, after: fallSeconds });
                break;
            }

            // ---- The rubble --------------------------------------------
            case 'throw':
                titanSays('hurl', event.id, 0.6);
                break;
            case 'rock': {
                const rock = rockOf(event.id);
                if (!rock || gapped('incoming')) break;
                const cue = pathCue('incoming', (t) => arcOf(rock, clamp((t - time) / rock.seconds, 0, 1)),
                    time, time + rock.seconds, time, listener, S, { rng, calm });
                if (cue) cues.push(cue);
                break;
            }
            case 'rock-shattered':
                say('shatter', event.point);
                break;
            case 'rock-landed':
                // Heard only where it is drawn: when it reached the line.
                if (event.damage > 0) say('impact', event.point);
                break;

            // ---- The radio, the pickups and the alarm ----------------------
            case 'call':
                say(event.ok ? 'radio' : 'refused', null);
                break;
            case 'repair-start':
                say('weld', null, { length: event.seconds });
                break;
            case 'icon-shown':
                say('icon', null);
                break;
            case 'icon-taken':
                say('taken', null);
                break;
            case 'weapon':
                // Taking a weapon is the icon's sound. Back to the machine
                // gun is a swap of its own.
                if (event.weapon === 'mg') say('swap', null);
                break;
            case 'belt-empty':
                say('empty', null);
                break;
            case 'damaged': {
                // As the health falls THROUGH the line the HUD turns red at:
                // above it before this blow, at or under it after. So once,
                // and again only after a repair has lifted it back above
                // (a repair is not an event, and needs none).
                if (!(maxHealth > 0)) break;
                const line = maxHealth * S.alarm.below;
                const before = event.health + (event.amount || 0);
                if (before > line && event.health <= line) say('alarm', null);
                break;
            }

            // ---- The air strike --------------------------------------------
            case 'strike-marked': {
                const plan = strikePlan();
                if (!plan) break;
                // Each aircraft followed over, and each blast where it is drawn.
                for (const positionAt of plan.aircraft) {
                    const cue = pathCue('jet', positionAt, time, plan.lands + S.strike.after, time, listener, S, { rng, calm });
                    if (cue) cues.push(cue);
                }
                for (const blast of plan.blasts) {
                    const cue = cueOf('bomb', blast.point, listener, S, { rng, calm, after: blast.at - time });
                    if (cue) cues.push(cue);
                }
                break;
            }
            default:
        }
    }
    return cues;
}

/**
 * What the setting began this frame sounds like. Each view reports its own
 * (`happenings`): `{ kind: 'piece', piece }` for a set piece begun
 * (ambient.js), `{ kind: 'round', point }` for a neighbor's or a
 * helicopter's round, `{ kind: 'howitzer', point }`, `{ kind: 'stroke' }`
 * for lightning, `{ kind: 'topple', point, after }` for a tower in the
 * city coming down, `{ kind: 'naval', point }` and `{ kind: 'shellfall',
 * point }` for the warship's guns and its shells landing (and the
 * bombers' bombs on the far city, raids.js), `{ kind: 'depot', point }`
 * for a fuel depot going up there, and `{ kind:
 * 'flight', positionAt, from, to, now }` for bombers setting out. `time` is the setting's clock, `pieces` the config's
 * `ambient.pieces`, `storm` the lightning's range (`{ near, far, closing }`,
 * how far into the storm, 0 to 1).
 */
export function hearSetting(hearing, happenings, listener, S, { time = 0, pieces = null, storm = null, calm = false, rng = Math.random } = {}) {
    const cues = [];
    const say = (voice, at, extra = {}) => {
        const spec = S.voices[voice];
        if (!spec) return;
        const last = hearing.last.get(voice);
        if (spec.gap > 0 && last !== undefined && time - last < spec.gap) return;
        hearing.last.set(voice, time);
        const cue = cueOf(voice, at, listener, S, { calm, ...extra, rng });
        if (cue) cues.push(cue);
    };
    for (const one of happenings) {
        if (one.kind === 'round') say('neighbor', one.point);
        else if (one.kind === 'howitzer') say('howitzer', one.point);
        else if (one.kind === 'naval') say('naval', one.point);
        else if (one.kind === 'shellfall') say('shellfall', one.point);
        // The other fight, a kilometer off: its blows a far crump, its
        // soldiers' guns and rockets a far boom, its fall a rumble.
        else if (one.kind === 'farblow') say('shellfall', one.point);
        // A won run's star shells: each going up, and each bursting.
        else if (one.kind === 'shell') say('launch', one.point);
        else if (one.kind === 'starburst') say('starburst', one.point);
        // A lost run's mount, giving way under the gun, the nearest titan
        // roaring as it charges, and its foot coming down on the gun.
        else if (one.kind === 'mount') say('mount', one.point);
        else if (one.kind === 'charge') say('roar', one.point);
        // The line's siren, as the Apex breaks ground (TASKS T9d).
        else if (one.kind === 'siren') say('siren', one.point);
        else if (one.kind === 'stomp') say('stomp', one.point);
        else if (one.kind === 'farshot') say('howitzer', one.point);
        // A fuel depot going up beyond the city (raids.js): the heaviest
        // blast there is, two kilometers off. (Its bombs are `shellfall`.)
        else if (one.kind === 'depot') say('bomb', one.point);
        else if (one.kind === 'farfall') say('collapse', one.point);
        else if (one.kind === 'flight' && one.positionAt) {
            // A flight of bombers, followed over by its leader's way, on the
            // setting's own clock (`now`).
            const cue = pathCue('drone', one.positionAt, one.from, one.to, one.now === undefined ? time : one.now, listener, S, { rng, calm });
            if (cue) cues.push(cue);
        }
        else if (one.kind === 'topple') say('collapse', one.point, { after: one.after || 0 });
        else if (one.kind === 'stroke' && storm) {
            // Somewhere in the lightning's own range, nearer as the storm
            // closes in, and to one side or the other of straight out.
            const closing = clamp(storm.closing || 0, 0, 1);
            const spread = (rng() * 2 - 1) * 0.2;
            const d = storm.far + (storm.near - storm.far) * clamp(closing + spread, 0, 1);
            const bearing = (rng() * 2 - 1) * S.thunder.bearing;
            say('thunder', [d * Math.sin(bearing), 0, -d * Math.cos(bearing)]);
        } else if (one.kind === 'piece' && pieces) {
            cues.push(...piecesHeard(one.piece, time, listener, S, { pieces, calm, rng }));
        }
    }
    return cues;
}

/** The sounds of one set piece of the background (ambient.js), all on the
 *  setting's bus: a salvo's launches and its landings, the aircraft of a
 *  pair, a flyover or a transport followed across. Wreckage is silent: it
 *  falls into the bay far off and is a sight, not a sound. */
function piecesHeard(piece, time, listener, S, { pieces, calm, rng }) {
    const cues = [];
    if (piece.kind === 'salvo') {
        for (const rocket of piece.rockets) {
            const up = cueOf('launch', rocket.from, listener, S, { rng, calm, after: rocket.at - time });
            const down = cueOf('blast', rocket.to, listener, S, { rng, calm, after: rocket.at + pieces.salvo.seconds - time, bus: 'setting' });
            if (up) cues.push(up);
            if (down) cues.push(down);
        }
        return cues;
    }
    const voice = piece.kind === 'transport' ? 'airliner' : 'jet';
    if (!['pair', 'flyover', 'transport'].includes(piece.kind)) return cues;
    const count = aircraftOf(piece, piece.at, pieces).length;
    const ends = piece.at + lengthOf(piece, pieces);
    for (let i = 0; i < count; i++) {
        const at = (t) => {
            const all = aircraftOf(piece, t, pieces);
            return all[i] ? all[i].point : null;
        };
        const cue = pathCue(voice, at, piece.at, ends, time, listener, S, { rng, calm, bus: 'setting' });
        if (cue) cues.push(cue);
    }
    return cues;
}

/**
 * The bed's levels for a moment: `{ wind, rumble, duck }`. The wind rises
 * with the storm (`weather` 0 to 1). While the visitor fires, the bed steps
 * back by `duck`, so the background is always quieter than the visitor
 * (PRD 7.3) and the gun is never fighting the weather. `off` silences it
 * (the sound board, to tell it from everything else).
 */
export function bedOf({ weather = 0, firing = false, off = false, fallen = false } = {}, B) {
    const w = clamp(weather, 0, 1);
    return {
        wind: off ? 0 : B.wind.calm + (B.wind.storm - B.wind.calm) * w,
        rumble: off ? 0 : B.rumble.level,
        // While the visitor fires, and (`fallen`) for a while after a titan
        // dies, so its cry and its fall are heard over nothing else. Both
        // at once is both.
        duck: (firing ? B.duck : 1) * (fallen ? B.fall.duck : 1)
    };
}

/**
 * The wind's next gust after `from` seconds: it waits a lull, rises to its
 * `peak` share of the wind's level, holds, and falls back to the floor.
 * Every length is drawn from the config's range with `rng`.
 * Returns `{ at, peak, rise, hold, fall, ends }`.
 */
export function nextGust(from, rng, G) {
    const pick = ([lo, hi]) => lo + rng() * (hi - lo);
    const at = from + pick(G.lull);
    const peak = pick(G.peak);
    const rise = pick(G.rise);
    const hold = pick(G.hold);
    const fall = pick(G.fall);
    return { at, peak, rise, hold, fall, ends: at + rise + hold + fall };
}

/** The gusts' events as the audio thread is given them: toward each peak
 *  from its start, and back toward the floor once it has held, each with
 *  a time constant a third of its length. */
export function gustEvents(gusts, G) {
    return gusts.flatMap((g) => [
        { at: g.at, target: g.peak, tau: g.rise / 3 },
        { at: g.at + g.rise + g.hold, target: G.floor, tau: g.fall / 3 }
    ]);
}

/** The gusts' share of the wind at `t`, exactly as Web Audio's
 *  setTargetAtTime makes it from those events, starting at the floor. */
export function gustLevel(gusts, t, G) {
    let value = G.floor;
    let target = G.floor;
    let tau = 1;
    let clock = 0;
    for (const e of gustEvents(gusts, G)) {
        if (e.at > t) break;
        value = target + (value - target) * Math.exp(-(e.at - clock) / tau);
        clock = e.at;
        target = e.target;
        tau = e.tau;
    }
    return target + (value - target) * Math.exp(-(Math.max(clock, t) - clock) / tau);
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

/** How long a layer holds at its height: its own `hold`, or, in a voice
 *  that sustains, as long as the cue asks less the rise. */
export function holdOf(layer, spec, length = 0) {
    if (spec && spec.sustain) return Math.max(0, length - layer.attack);
    return layer.hold || 0;
}

/** How long a layer sounds, from its start: its attack, its hold, and
 *  enough of its decay to fall sixty decibels. */
export function layerEnd(layer, spec = null, length = 0) {
    return (layer.at || 0) + layer.attack + holdOf(layer, spec, length) + layer.decay * 7;
}

/** How long a voice sounds, all its layers through. */
export function voiceLength(spec, length = 0) {
    return spec.layers.reduce((most, layer) => Math.max(most, layerEnd(layer, spec, length)), 0);
}
