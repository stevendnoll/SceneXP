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
 * burning wreckage out of the fog, and once, as a run begins, the last
 * transport out.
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
        begun: 0
    };
}

/** How long a set piece lasts, in seconds, from what was drawn for it. */
export function lengthOf(piece, pieces) {
    switch (piece.kind) {
        case 'salvo': return (piece.rockets.length - 1) * pieces.salvo.gap + pieces.salvo.seconds + pieces.salvo.bloom;
        case 'pair': return (pieces.pair.span * 2) / pieces.pair.speed;
        case 'flyover': return Math.hypot(piece.drift, pieces.flyover.to[0] - pieces.flyover.from[0], pieces.flyover.to[1] - pieces.flyover.from[1]) / pieces.flyover.speed;
        case 'wreckage': return pieces.wreckage.seconds + pieces.wreckage.splash.rise + pieces.wreckage.splash.fall;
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
 * whether the hush holds, when an air strike lands (or null), and the
 * strength. A run's first step sends the last transport out. After that one
 * piece begins whenever one is due, the hush is not on, no strike is
 * landing, and what it would use is free. Held back, it waits `settle`
 * seconds after whatever held it.
 */
export function stepAmbient(state, { time, hush, strikeAt = null, strength }, config) {
    const P = config.ambient.pieces;
    const begun = [];
    if (!(strength > 0)) return begun;
    if (!state.transport) {
        state.transport = true;
        // Only at the very start of a run. A run joined part way in has no
        // transport still leaving.
        if (time < 1) {
            const piece = { kind: 'transport', at: time };
            state.free.aircraft = time + lengthOf(piece, P);
            begun.push(piece);
            state.begun += 1;
        }
    }
    const striking = strikeAt !== null && Math.abs(strikeAt - time) < P.clear;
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
 * `{ point, splash }` where it lands, `splash` the height of the white
 * column, and null before and after.
 */
export function wreckageAt(piece, time, wreckage) {
    const age = time - piece.at;
    if (age < 0) return null;
    if (age < wreckage.seconds) {
        return { point: arcAt(piece.from, piece.to, wreckage.peak, age / wreckage.seconds), turn: age * piece.spin, flying: true, splash: 0 };
    }
    const S = wreckage.splash;
    const after = age - wreckage.seconds;
    if (after >= S.rise + S.fall) return null;
    // Up fast, and down slower.
    const up = after < S.rise ? after / S.rise : 1 - (after - S.rise) / S.fall;
    return { point: piece.to, turn: 0, flying: false, splash: S.height * Math.sin(up * Math.PI / 2) };
}

// ---- The answering layer: the neighboring guns ------------------------------------

/**
 * Which titan the neighbors fire at: the nearest living one that has
 * EMERGED, or null. Never one the fog is still hiding, so a gun that turns
 * gives nothing away.
 */
export function gunTarget(titans) {
    let best = null;
    for (const titan of titans) {
        if (!titan.living || titan.stage !== 'emerged') continue;
        if (!best || titan.range < best.range) best = titan;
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
