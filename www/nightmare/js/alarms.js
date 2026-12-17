// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * alarms.js - the false alarms (PRD 8.3, TASKS N7). Pure.
 *
 * SOME SOUNDS ARE ONLY AN OWL (PRD principle 6). An owl, a branch coming
 * down, a small animal running off: each is worth a look the first time and
 * not the next, and learning to tell them from a step is most of what there
 * is to learn in these woods.
 *
 * NEVER ON A STEP. A false alarm that covered a real one would be a trick,
 * and a visitor who lost to it could not say what they did wrong (PRD
 * principle 7). So one is made only in a quiet moment, `clear` seconds
 * after the last thing any of them did, AND THEY HOLD STILL FOR AS LONG
 * AFTER IT (night.js, watchers.js `now.hold`). If no such moment comes
 * within `wait` seconds it is not made at all.
 *
 * NEVER WHERE ONE OF THEM IS, either: it comes from the side with the most
 * room, so a light turned to it finds what the sound said, which is nothing.
 *
 * THE WOODS ARE TRUE TO THE WEATHER. An owl does not call in the rain and a
 * small thing does not run about in it. What falls in a storm is branches.
 */

import { seeded, bearingOf } from './woods.min.js';

/** The three of them. */
export const ALARMS = Object.freeze(['owl', 'branch', 'animal']);

/** The alarms of a night from `seed`, the first of them due after `from`
 *  seconds of the dark. `A` is the config's `alarms`. */
export function createAlarms(seed, A, from = 0) {
    const rng = seeded(seed + 70207);
    return { rng, at: from + A.first[0] + rng() * (A.first[1] - A.first[0]), last: null };
}

/** The kinds an act may have, less the one just heard if there is another
 *  to choose. */
function kindFor(alarms, act, A) {
    const all = A.acts[Math.max(0, Math.min(A.acts.length - 1, act))];
    const fresh = all.filter((kind) => kind !== alarms.last);
    const from = fresh.length ? fresh : all;
    return from[Math.min(from.length - 1, Math.floor(alarms.rng() * from.length))];
}

/** How far round, in radians, the nearest of `bearings` is from one. */
function roomRound(bearing, bearings) {
    let least = Math.PI;
    for (const other of bearings) {
        const off = Math.abs(Math.atan2(Math.sin(bearing - other), Math.cos(bearing - other)));
        least = Math.min(least, off);
    }
    return least;
}

/**
 * One moment. `now` is the night's `{ time, act, quiet, figures }`: seconds
 * of the dark, which act it is, seconds since any of them last made a
 * sound, and those who are out there (`{ x, z }` each). Returns the alarm,
 * `{ type: 'alarm', kind, at }`, or null.
 */
export function stepAlarms(alarms, now, A) {
    if (now.time < alarms.at) return null;
    const next = () => { alarms.at = now.time + A.every[0] + alarms.rng() * (A.every[1] - A.every[0]); };
    if (now.quiet < A.clear) {
        // Too busy for too long: let it go.
        if (now.time > alarms.at + A.wait) next();
        return null;
    }
    const kind = kindFor(alarms, now.act, A);
    const spec = A.kinds[kind];
    const taken = now.figures.map((figure) => bearingOf(figure.x, figure.z));
    let best = null;
    for (let i = 0; i < A.tries; i++) {
        const bearing = (alarms.rng() * 2 - 1) * Math.PI;
        const room = roomRound(bearing, taken);
        if (!best || room > best.room) best = { bearing, room };
    }
    const range = spec.range[0] + alarms.rng() * (spec.range[1] - spec.range[0]);
    alarms.last = kind;
    next();
    return { type: 'alarm', kind, at: [Math.sin(best.bearing) * range, spec.height, -Math.cos(best.bearing) * range] };
}
