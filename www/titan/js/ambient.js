// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * ambient.js - the background: everything that moves and decides nothing.
 *
 * ENTIRELY PURE. No THREE, no DOM, no clock. It says what is where, from a
 * clock and what the rules say of the run, and ambientview.js draws that,
 * the way airstrike.js and its view are split.
 *
 * "MOTION MOTION MOTION. THE GAME SHOULD NEVER FEEL STILL" (Steve's second
 * brief). AND IT HAS MANNERS (PRD 7.3), which are what keep a background
 * from burying the game it is behind:
 *
 *   1. IT DECIDES NOTHING. Nothing here is handed anything it could change:
 *      it is given a titan's stage and where its chest is, and a time. A
 *      neighbor's round ends in a spark and scores nothing.
 *   2. IT RUNS ON THE RUN'S OWN CLOCK, from a seeded source, so the same run
 *      has the same background and a pause holds all of it.
 *   3. IT IS QUIETER THAN THE VISITOR. (The view's business: thinner, dimmer,
 *      colder tracers.)
 *   4. IT KEEPS TO THE EDGES AND THE SKY. Rockets arc over, aircraft cross
 *      above the fog bank, and wreckage falls in the bay.
 *   5. IT EBBS BEFORE A REVEAL. While any titan is between its release and
 *      its silhouette no set piece begins (`hushed`), and every set piece is
 *      over inside eight seconds, so one that began just before a release
 *      has gone before the shape shows. Nothing has to predict a release.
 *   6. IT NEVER IMPERSONATES THE AIR STRIKE. No set piece begins round a
 *      strike's landing.
 *   7. IT OBEYS THE COMFORT RULES. Nothing here is a large flash, and with
 *      calmer effects the whole of it thins.
 *   8. IT IS BUDGETED. One strength scales every count and every rate, and
 *      a phone starts lower.
 *
 * THREE LAYERS. The BASE moves by the clock alone (the embers here, and the
 * sea, the rain and the wheel elsewhere). The ANSWERING layer follows the
 * run: each neighboring gun turns to the nearest emerged titan and fires at
 * it. The SET PIECES come on a seeded schedule: a salvo of rockets, a pair
 * of aircraft crossing high, two more from behind the line, a throw of
 * burning wreckage out of the fog. AND THE TRANSPORTS, which are what the
 * fight is for: one lifts away as a run begins, and one more for every
 * titan that falls (`away`), each low and slow over the bay to the left.
 */

import { seeded } from './skyline.min.js';
import { landHalf } from './world.min.js';

const lerp = (a, b, t) => a + (b - a) * t;
const pick = (pair, t) => lerp(pair[0], pair[1], t);

// ---- Strength -------------------------------------------------------------------

/**
 * How much background there is, 0 to 1. `asked` is a name from the address
 * (off, low, mid, high) or null, in which case it is the device's own. With
 * calmer effects it is a fraction of whichever it would have been.
 */
export function strengthOf(asked, { mobile = false, calm = false } = {}, ambient) {
    const names = ambient.strengths;
    const name = Object.prototype.hasOwnProperty.call(names, asked) ? asked : (mobile ? ambient.mobile : ambient.desktop);
    return names[name] * (calm ? ambient.calm : 1);
}

// ---- The hush -------------------------------------------------------------------

/**
 * Whether a titan is on its way through the fog and has not yet shown its
 * shape: any living titan the rules have at "hidden" or "lights". While
 * this holds, no set piece begins.
 */
export function hushed(titans) {
    return titans.some((titan) => titan.living && (titan.stage === 'hidden' || titan.stage === 'lights'));
}

// ---- The set pieces: when ---------------------------------------------------------

/** What each kind of set piece keeps busy while it lasts. */
const USES = { salvo: 'rockets', pair: 'aircraft', flyover: 'aircraft', wreckage: 'wreckage' };

/** A run's background, not yet begun. */
export function createAmbient(ambient) {
    return {
        random: seeded(ambient.seed),
        next: ambient.pieces.first,
        // When each thing a set piece uses is free again.
        free: { rockets: 0, aircraft: 0, wreckage: 0 },
        transport: false,
        // How many transports have left, of those the run has earned.
        sent: 0,
        begun: 0
    };
}

/** How long a set piece lasts, in seconds, from what was drawn for it. */
export function lengthOf(piece, pieces) {
    switch (piece.kind) {
        case 'salvo': return (piece.rockets.length - 1) * pieces.salvo.gap + pieces.salvo.seconds + pieces.salvo.bloom;
        case 'pair': return (pieces.pair.span * 2) / pieces.pair.speed;
        case 'flyover': return Math.hypot(piece.drift, pieces.flyover.to[0] - pieces.flyover.from[0], pieces.flyover.to[1] - pieces.flyover.from[1]) / pieces.flyover.speed;
        case 'wreckage': return pieces.wreckage.seconds + pieces.wreckage.splash.life;
        case 'transport': return distance(pieces.transport.from, pieces.transport.to) / pieces.transport.speed;
        default: return 0;
    }
}

function distance(a, b) {
    return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
}

/** One set piece of a kind, with everything about it drawn from `random`. */
export function drawPiece(kind, at, random, config) {
    const P = config.ambient.pieces;
    if (kind === 'salvo') {
        const S = P.salvo;
        const count = Math.round(pick(S.count, random()));
        const middle = (random() * 2 - 1) * S.to.bearing;
        const rockets = [];
        for (let i = 0; i < count; i++) {
            const bearing = middle + (random() * 2 - 1) * 0.12;
            const range = pick(S.to.range, random());
            rockets.push({
                at: at + i * S.gap,
                from: [pick(S.from.x, random()), S.from.y, S.from.z],
                to: [range * Math.sin(bearing), 0, -range * Math.cos(bearing)]
            });
        }
        return { kind, at, rockets };
    }
    if (kind === 'pair') {
        return { kind, at, side: random() < 0.5 ? -1 : 1, range: pick(P.pair.range, random()) };
    }
    if (kind === 'flyover') {
        return { kind, at, x: pick(P.flyover.x, random()), drift: (random() * 2 - 1) * 220 };
    }
    if (kind === 'wreckage') {
        const K = P.wreckage;
        const depth = pick(K.land.depth, random());
        const aside = pick(K.land.aside, random());
        const bearing = (random() * 2 - 1) * K.from.bearing;
        return {
            kind,
            at,
            from: [K.from.range * Math.sin(bearing), K.from.y, -K.from.range * Math.cos(bearing)],
            // In the bay on the left flank: outside the land's edge there.
            to: [-(landHalf(depth, -1, config) + aside), config.sea.level, -depth],
            spin: 2 + random() * 3
        };
    }
    return { kind, at };
}

/**
 * The set pieces that begin now. Called once a frame with the run's clock,
 * whether the hush holds, when an air strike lands (or null), the strength,
 * and `away`, how many transports the run has earned so far (one as it
 * begins, and one for every titan down). A run's first step sends the first
 * transport out. After that one piece begins whenever one is due, the hush
 * is not on, no strike is landing, and what it would use is free. Held
 * back, it waits `settle` seconds after whatever held it.
 *
 * A TRANSPORT THAT HAS BEEN EARNED DOES NOT WAIT FOR THE HUSH. It is the
 * answer to a titan falling, and on a busy run another titan is nearly
 * always climbing out by then. It flies low over the bay behind and to the
 * left, nowhere near where a titan arrives. It does wait for the sky to be
 * clear of other aircraft, and for a strike to land.
 */
export function stepAmbient(state, { time, hush, strikeAt = null, strength, away = 0 }, config) {
    const P = config.ambient.pieces;
    const begun = [];
    if (!(strength > 0)) return begun;
    const striking = strikeAt !== null && Math.abs(strikeAt - time) < P.clear;
    const send = () => {
        const piece = { kind: 'transport', at: time };
        state.free.aircraft = time + lengthOf(piece, P);
        begun.push(piece);
        state.begun += 1;
        state.sent += 1;
    };
    if (!state.transport) {
        state.transport = true;
        // Only at the very start of a run. A run joined part way in has no
        // transport still leaving, and is owed none for what fell before.
        if (time < 1) send();
        state.sent = Math.max(state.sent, away);
    } else if (away > state.sent && !striking && state.free.aircraft <= time) {
        send();
    }
    if (hush || striking) {
        state.next = Math.max(state.next, time + P.settle);
        return begun;
    }
    if (time < state.next) return begun;

    // One of the kinds whose own thing is free, by weight.
    const open = Object.keys(P.weights).filter((kind) => state.free[USES[kind]] <= time);
    if (!open.length) return begun;
    const total = open.reduce((sum, kind) => sum + P.weights[kind], 0);
    let roll = state.random() * total;
    let kind = open[open.length - 1];
    for (const name of open) {
        roll -= P.weights[name];
        if (roll < 0) { kind = name; break; }
    }
    const piece = drawPiece(kind, time, state.random, config);
    state.free[USES[kind]] = time + lengthOf(piece, P);
    state.next = time + pick(P.every, state.random()) / strength;
    state.begun += 1;
    begun.push(piece);
    return begun;
}

// ---- The set pieces: where --------------------------------------------------------

/** A point `u` of the way along an arc from `from` to `to`, `peak` meters
 *  above the straight line at its middle. */
export function arcAt(from, to, peak, u) {
    return [
        lerp(from[0], to[0], u),
        lerp(from[1], to[1], u) + 4 * peak * u * (1 - u),
        lerp(from[2], to[2], u)
    ];
}

/**
 * One rocket of a salvo at `time`: `{ point, flying }` while it is in the
 * air, `{ point, bloom }` (1 falling to 0) while it blooms where it landed,
 * and null before it is launched or once it is done.
 */
export function rocketAt(rocket, time, salvo) {
    const age = time - rocket.at;
    if (age < 0) return null;
    if (age < salvo.seconds) return { point: arcAt(rocket.from, rocket.to, salvo.peak, age / salvo.seconds), flying: true, bloom: 0 };
    const after = (age - salvo.seconds) / salvo.bloom;
    if (after >= 1) return null;
    return { point: rocket.to, flying: false, bloom: (1 - after) * (1 - after) };
}

/**
 * The aircraft of a pair, a flyover or the transport at `time`: each
 * `{ point, heading, climb }`, or an empty list once they have gone.
 * `heading` turns a nose that points down +Z toward the way it flies.
 */
export function aircraftOf(piece, time, pieces) {
    const age = time - piece.at;
    if (age < 0) return [];
    let from;
    let to;
    let speed;
    let apart;
    let count = 2;
    if (piece.kind === 'pair') {
        const A = pieces.pair;
        from = [-piece.side * A.span, A.height, -piece.range];
        to = [piece.side * A.span, A.height, -piece.range];
        speed = A.speed;
        apart = A.apart;
    } else if (piece.kind === 'flyover') {
        const F = pieces.flyover;
        from = [piece.x, F.from[0], F.from[1]];
        to = [piece.x + piece.drift, F.to[0], F.to[1]];
        speed = F.speed;
        apart = F.apart;
    } else if (piece.kind === 'transport') {
        from = pieces.transport.from;
        to = pieces.transport.to;
        speed = pieces.transport.speed;
        apart = 0;
        count = 1;
    } else {
        return [];
    }
    const length = distance(from, to);
    const u = (age * speed) / length;
    if (u >= 1) return [];
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const dz = to[2] - from[2];
    const flat = Math.hypot(dx, dz);
    const heading = Math.atan2(dx, dz);
    const climb = Math.atan2(dy, flat);
    const out = [];
    for (let i = 0; i < count; i++) {
        // The wingman flies beside and a little behind.
        const back = i * apart * 0.8;
        const side = i * apart;
        out.push({
            point: [
                from[0] + dx * u - (dx / length) * back + (dz / flat) * side,
                from[1] + dy * u - (dy / length) * back,
                from[2] + dz * u - (dz / length) * back - (dx / flat) * side
            ],
            heading,
            climb
        });
    }
    return out;
}

/**
 * A throw of wreckage at `time`: `{ point, turn, flying }` in the air, then
 * `{ point, landed }` where it went in, `landed` the seconds since, for as
 * long as its ring of foam lasts, and null before and after. (The splash
 * itself is thrown into the air once, as it lands, and outlives this:
 * motes.js `splashOf`.)
 */
export function wreckageAt(piece, time, wreckage) {
    const age = time - piece.at;
    if (age < 0) return null;
    if (age < wreckage.seconds) {
        return { point: arcAt(piece.from, piece.to, wreckage.peak, age / wreckage.seconds), turn: age * piece.spin, flying: true, landed: null };
    }
    const after = age - wreckage.seconds;
    if (after >= wreckage.splash.life) return null;
    return { point: piece.to, turn: 0, flying: false, landed: after };
}

// ---- The answering layer: the neighboring guns ------------------------------------

/**
 * Which titan the neighbors fire at: the nearest living one that is OUT
 * (main.js: any of it above the ground, or with the fog on, emerged from
 * it), or null. So they open up as one starts to climb out (Steve's QA,
 * 2026-11-25), and a gun that turns never gives away one still hidden.
 * ONE THE LINE IS TOLD TO WATCH COMES FIRST (`focus`: the Apex as it breaks
 * ground, TASKS T9d), however near the others are.
 */
export function gunTarget(titans) {
    let best = null;
    for (const titan of titans) {
        // OUT of the ground (main.js says so), not merely through some fog
        // stage: the line opens up as a titan starts to climb out.
        if (!titan.living || !titan.out) continue;
        const first = Boolean(titan.focus) && !(best && best.focus);
        if (!best || first || (Boolean(titan.focus) === Boolean(best.focus) && titan.range < best.range)) best = titan;
    }
    return best;
}

/** The yaw (to the right) and pitch (up) from `from` to `to`, radians. */
export function aimTo(from, to) {
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const dz = to[2] - from[2];
    return { yaw: Math.atan2(dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
}

/** An angle moved toward another by no more than `most`. */
export function turnToward(now, want, most) {
    const gap = want - now;
    if (Math.abs(gap) <= most) return want;
    return now + Math.sign(gap) * most;
}

/**
 * How many rounds gun `index` has fired by `time`, were it firing the whole
 * while: bursts of `burst` seconds every `burst + rest`, each gun a little
 * out of step with the next, `rate` rounds a second at full strength. The
 * view fires the difference between two frames, so the count is the same
 * however the frames fall.
 */
export function roundsBy(index, time, strength, guns) {
    const cycle = guns.burst + guns.rest;
    const t = Math.max(0, time + index * cycle * 0.37);
    const whole = Math.floor(t / cycle);
    const into = Math.min(guns.burst, t - whole * cycle);
    return Math.floor((whole * guns.burst + into) * guns.rate * strength);
}

/**
 * The direction of one round from a gun at `from` to a titan's chest at
 * `to`, a little off true: a unit vector and the distance to the chest.
 * `shot` is the round's number, which is what its scatter is drawn from.
 */
export function roundTo(from, to, index, shot, guns) {
    const random = seeded(1 + index * 7919 + shot * 104729);
    const aim = aimTo(from, to);
    const yaw = aim.yaw + (random() * 2 - 1) * guns.scatter;
    const pitch = aim.pitch + (random() * 2 - 1) * guns.scatter;
    const flat = Math.cos(pitch);
    return {
        dir: [Math.sin(yaw) * flat, Math.sin(pitch), -Math.cos(yaw) * flat],
        far: distance(from, to)
    };
}

/** Where gun `index`'s muzzles are: on the berm, above its spot. */
export function gunPoint(index, config) {
    const spot = config.ambient.guns.spots[index];
    return [spot.x, config.world.ridge.top + config.ambient.guns.height, spot.z];
}

// ---- The line takes losses --------------------------------------------------------

/**
 * How many losses the line has taken, from the LOWEST the emplacement's
 * health has been this run: one for each of `losses.at` it has been down
 * to. It only ever grows: what is lost stays lost.
 */
export function lossesOf(lowest, max, losses) {
    const share = max > 0 ? lowest / max : 1;
    return losses.at.filter((mark) => share <= mark + 1e-9).length;
}

/** Whether neighboring gun `index` is out, at a count of losses. */
export function gunLost(index, count, losses) {
    return losses.guns.slice(0, count).includes(index);
}

/** Whether searchlight `index` is dark, at a count of losses: one of them,
 *  from the second loss on. */
export function lightLost(index, count, losses) {
    return count >= 2 && index === losses.light;
}

/** The share of the line's soldiers that are gone, at a count of losses. */
export function soldiersLost(count, losses) {
    return count > 0 ? losses.soldiers[Math.min(count, losses.soldiers.length) - 1] : 0;
}

// ---- The base layer: embers -------------------------------------------------------

/** The embers at rest: `[x, y, z, phase]` each, in a box of air round the eye. */
export function emberSpots(embers, count = embers.count) {
    const random = seeded(embers.seed);
    const { x, y, z } = embers.box;
    return Array.from({ length: count }, () => [pick(x, random()), pick(y, random()), pick(z, random()), random()]);
}

const wrap = (value, lo, hi) => lo + ((((value - lo) % (hi - lo)) + (hi - lo)) % (hi - lo));

/** How fast the wind carries an ember, as a multiple of still air's drift. */
export function blowOf(wind) {
    return 1 + wind * 1.5;
}

/**
 * Every ember at `seconds`: carried `carried` seconds' worth of drift by the
 * wind, swaying, and wrapping round the box, written into `out` (three
 * numbers an ember). `carried` is the clock with the wind in it: the view
 * adds `blowOf(wind)` of each frame's time to it, so a wind that rises
 * hurries the embers from then on and does not move where they have been.
 * `lift` is where the box sits: the eye's height.
 */
export function emberPositions(spots, seconds, carried, embers, lift = 0, out = new Float32Array(spots.length * 3)) {
    const { x, y, z } = embers.box;
    for (let i = 0; i < spots.length; i++) {
        const [sx, sy, sz, phase] = spots[i];
        const turn = seconds * (0.6 + phase) + phase * 40;
        out[i * 3] = wrap(sx + carried * embers.drift[0] + Math.sin(turn) * embers.sway, x[0], x[1]);
        out[i * 3 + 1] = wrap(sy + seconds * embers.drift[1] + Math.cos(turn * 0.7) * embers.sway * 0.5, y[0], y[1]) + lift;
        out[i * 3 + 2] = wrap(sz + carried * embers.drift[2], z[0], z[1]);
    }
    return out;
}

/**
 * How much of a light `distance` meters off shows: what the fog leaves of
 * it, and never less than `floor`. A light is seen through fog that hides
 * the thing carrying it.
 */
export function lightShare(clear, floor) {
    return Math.max(floor, Math.min(1, clear));
}

// ---- Dressed (TASKS E3) -----------------------------------------------------------

/**
 * How far back a barrel is, in meters, `since` seconds after its round: all
 * of its kick at once, and home again by `settle`.
 */
export function recoilAt(since, guns) {
    if (!(since >= 0) || since >= guns.settle) return 0;
    const u = since / guns.settle;
    return guns.kick * (1 - u) * (1 - u);
}

/** Where gun `index`'s sandbags stand: `{ x, z, turn }` each, in an arc
 *  across its front. */
export function sandbagSpots(index, config) {
    const G = config.ambient.guns;
    const at = gunPoint(index, config);
    const out = [];
    for (let i = 0; i < G.bags; i++) {
        const angle = (i / (G.bags - 1) - 0.5) * G.arc;
        out.push({ x: at[0] + Math.sin(angle) * G.ring, z: at[2] - Math.cos(angle) * G.ring, turn: -angle });
    }
    return out;
}

/** How many puffs of trail something has laid when it has flown `flown`
 *  meters, one every `every`. */
export function puffsBy(flown, every) {
    return flown > 0 ? Math.floor(flown / every) : 0;
}

/** How far along an arc a point `u` of the way is, in meters, near enough:
 *  the arc walked in twenty straight pieces. */
export function arcLength(from, to, peak, u) {
    let length = 0;
    let last = from;
    const steps = Math.max(1, Math.ceil(u * 20));
    for (let i = 1; i <= steps; i++) {
        const at = arcAt(from, to, peak, (u * i) / steps);
        length += Math.hypot(at[0] - last[0], at[1] - last[1], at[2] - last[2]);
        last = at;
    }
    return length;
}

/**
 * A puff of smoke `age` seconds old that began at `from`: where it is (risen,
 * and leaning with the wind, which blows toward +X), how big, and how much of
 * itself is left, or null once it is gone.
 */
export function puffAt(from, age, wind, kind) {
    const u = age / kind.life;
    if (!(u >= 0) || u >= 1) return null;
    return {
        point: [from[0] + kind.lean * wind * age * (0.4 + u), from[1] + kind.rise * age, from[2]],
        size: kind.size * (0.5 + 1.5 * u),
        strength: (1 - u) * Math.min(1, u * 6)
    };
}

/** How many puffs a fire has sent up by `time`, one every `every` seconds. */
export function puffsOf(time, every) {
    return time > 0 ? Math.floor(time / every) : 0;
}

/** How bright a fire's flame is at `time`, 0.55 to 1: it never holds still. */
export function flameAt(index, time) {
    const t = time * 7 + index * 3.1;
    return 0.775 + 0.14 * Math.sin(t) + 0.085 * Math.sin(t * 2.7 + 1.3);
}

/**
 * Where searchlight `index` points at `time`: a yaw (to the right) and a
 * pitch (up), sweeping slowly and never the same way as its neighbor.
 */
export function beamAim(index, time, lights) {
    const spot = lights.spots[index];
    const yaw = spot.bearing + lights.swing * Math.sin(time * lights.rate[0] + index * 2.1);
    const mid = (lights.pitch[0] + lights.pitch[1]) / 2;
    const half = (lights.pitch[1] - lights.pitch[0]) / 2;
    return { yaw, pitch: mid + half * Math.sin(time * lights.rate[1] + index * 1.3) };
}

/**
 * Where searchlight `index` points at `time` with its sweep given up `lean`
 * of the way (0 to 1, eased) for a point it is told to light (`target`,
 * the Apex's pit as it breaks ground and then the Apex, TASKS T9d): turned
 * from its own lamp (on the berm's `top`) the short way round.
 */
export function beamOn(index, time, lights, target, lean, top) {
    const sweep = beamAim(index, time, lights);
    if (!target || !(lean > 0)) return sweep;
    const spot = lights.spots[index];
    const on = aimTo([spot.x, top + lights.lift, spot.z], target);
    const u = Math.min(1, lean);
    const w = u * u * (3 - 2 * u);
    let turn = (on.yaw - sweep.yaw) % (Math.PI * 2);
    if (turn > Math.PI) turn -= Math.PI * 2;
    if (turn < -Math.PI) turn += Math.PI * 2;
    return { yaw: sweep.yaw + turn * w, pitch: sweep.pitch + (on.pitch - sweep.pitch) * w };
}

/**
 * How long searchlight `index`'s beam is drawn, and how wide across its far
 * end, as it swings `lean` of the way (0 to 1, eased as `beamOn` eases)
 * on to a point it lights (`target`): `{ length, far }`. Sweeping, its own
 * `length` and `radius[1]`; on the point, drawn out (or in) to END THERE and
 * tightened to `focus`, as a searchlight is focused on what it has found
 * (Steve's QA, 2026-11-27: the beams stopped 110 to 165 meters short of the
 * Apex in the air, and their wide far ends ran into the field).
 */
export function beamReach(index, target, lean, lights, top) {
    if (!target || !(lean > 0)) return { length: lights.length, far: lights.radius[1] };
    const spot = lights.spots[index];
    const u = Math.min(1, lean);
    const w = u * u * (3 - 2 * u);
    const to = Math.hypot(target[0] - spot.x, target[1] - (top + lights.lift), target[2] - spot.z);
    return { length: lerp(lights.length, to, w), far: lerp(lights.radius[1], lights.focus, w) };
}

/**
 * The point a lamp lights on a titan: its face, `face` meters under the top
 * of its head, never lower than `floor` meters over the plain. While the
 * titan climbs out, its head is under that height, so the lamps light the
 * air over its pit for it to come up into, and then rise with its face as
 * it climbs: one point all the way, which never jumps (the line's own aim
 * point moves from the head to the chest as the chest comes out, which is
 * what the guns want, and which dropped the lamps forty meters at once).
 */
export function lightPoint(head, lights) {
    return [head[0], Math.max(lights.floor, head[1] - lights.face), head[2]];
}

/**
 * How wide a searchlight's beam is `along` meters from its lamp, in meters
 * across: narrow at the lamp, and spreading all the way out.
 */
export function beamWidth(along, lights) {
    const u = Math.max(0, Math.min(1, along / lights.length));
    return 2 * lerp(lights.radius[0], lights.radius[1], u);
}

/** How brightly a searchlight shows: faint at dusk, and more as it darkens. */
export function beamShare(dark, lights) {
    return lerp(lights.dim, lights.bright, Math.max(0, Math.min(1, dark)));
}

/** The radar's turn at `time`, radians. */
export function radarTurn(time, radar) {
    return (time / radar.turn) * Math.PI * 2;
}

/**
 * How the windsock hangs: `droop` radians below level (none of it in a full
 * wind) and a `sway` from side to side that never stops.
 */
export function windsockAt(time, wind, sock) {
    const w = Math.max(0, Math.min(1, wind));
    return {
        droop: sock.droop * (1 - w) + sock.flutter * Math.sin(time * (3 + w * 5)),
        sway: sock.flutter * (0.5 + w) * Math.sin(time * (2.3 + w * 4) + 1)
    };
}

// ---- Gulls --------------------------------------------------------------------------

/** The flocks at rest: one a spot, none of them in the air. `upAt` is when a
 *  flock last went up, or null. */
export function createGulls(gulls) {
    const random = seeded(gulls.seed);
    return {
        flocks: gulls.spots.map((spot) => ({
            spot,
            upAt: null,
            birds: Array.from({ length: gulls.each }, () => ({
                dx: (random() * 2 - 1) * gulls.spread, dz: (random() * 2 - 1) * gulls.spread,
                way: random() * Math.PI * 2, phase: random()
            }))
        }))
    };
}

/**
 * Send up any resting flock a foot has come down near. `steps` are this
 * frame's footfalls, `{ x, z }` each. A flock in the air stays there for its
 * `seconds`, and comes down where it went up. Returns how many went up.
 */
export function stepGulls(state, steps, time, gulls) {
    let went = 0;
    for (const flock of state.flocks) {
        if (flock.upAt !== null && time - flock.upAt >= gulls.seconds) flock.upAt = null;
        if (flock.upAt !== null) continue;
        if (steps.some((step) => Math.hypot(step.x - flock.spot.x, step.z - flock.spot.z) < gulls.scare)) {
            flock.upAt = time;
            went += 1;
        }
    }
    return went;
}

/**
 * One gull at `time`: `{ point, heading, wings }`. At rest it stands where it
 * was, wings folded (`wings` 0). In the air it goes up and out the way it
 * faces, wheels round, and comes back, beating its wings (`wings` from -1 to
 * 1).
 */
export function gullAt(flock, bird, time, gulls) {
    const rest = [flock.spot.x + bird.dx, 0.4, flock.spot.z + bird.dz];
    if (flock.upAt === null) return { point: rest, heading: bird.way, wings: 0 };
    const u = Math.max(0, Math.min(1, (time - flock.upAt) / gulls.seconds));
    // Up and out and back: nothing at either end, all of it in the middle.
    const away = Math.sin(u * Math.PI);
    const way = bird.way + u * 4.2;
    return {
        point: [
            rest[0] + Math.sin(way) * gulls.out * away * (0.6 + 0.4 * bird.phase),
            rest[1] + gulls.up * away * (0.7 + 0.3 * bird.phase),
            rest[2] + Math.cos(way) * gulls.out * away * (0.6 + 0.4 * bird.phase)
        ],
        heading: way + Math.PI / 2,
        wings: Math.sin((time * gulls.flap + bird.phase) * Math.PI * 2)
    };
}
