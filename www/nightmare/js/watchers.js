// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * watchers.js - how a figure behaves (PRD 5.2 and 6.3, PLANNING 6). Pure:
 * no THREE, no DOM. A figure is a small record, and this file is the whole
 * of what it may do.
 *
 * IT CANNOT MOVE IN LIGHT, AND THAT IS ONE CHECK MADE TWICE. Each moment a
 * figure is asked how much light is on it, by the same rule that draws the
 * picture (light.js, handed in as `lightOn`). Held, it does nothing at all:
 * not a step, not a change of pose. Not held, it waits out its nerve and
 * then its step timer, and tries a step. THE STEP IS ONLY TAKEN IF THE
 * FOOTING IT WOULD LAND ON IS NOT HELD EITHER. A figure never steps into
 * light. That second check is the whole ratchet (PRD 5.2): the fire's
 * circle stops them because it is light, a fire burning down lets them
 * follow its edge in, and a fire fed holds them where they now stand.
 *
 * THE NERVE is what makes a moving light worth more than a parked one. A
 * figure caught by the light, however briefly, must wait a moment in the
 * dark before it dares step again. A quick pass of the beam costs every
 * figure it crosses that wait.
 *
 * THE MANNERS (PRD 6.3) are promises to the visitor and are tests
 * (tests/nightmare-watchers): no movement of any kind while held, every
 * change of place is one step with its sound, no step is longer than a
 * step, nobody begins near or in the light, and inside three meters there
 * is breath. Nobody is caught without warning.
 *
 * THE END IS ALWAYS READABLE (PRD 5.2). Inside three meters only one of
 * them comes on at a time: the nearest that is not held. The others wait
 * where they stand until it is caught by the light, and then the next
 * nearest may come. So a visitor at the end is losing to one figure they
 * can name, and never to a crowd.
 *
 * THE CATCH IS A STEP LIKE ANY OTHER: one that lands within reach of the
 * seat. It is taken in the dark, onto dark ground, as every step is, and
 * it makes its sound. Nothing here knows that the night ends with it.
 */

import { standable, bearingOf } from './woods.min.js';

/** A figure, not yet in the woods. It arrives at `at` seconds. */
export function createWatcher(id, at, seed) {
    return {
        id, seed, at,
        state: 'waiting',
        x: 0, z: 0,
        pose: 'stand', leg: null,
        held: false,
        // Seconds it must still wait in the dark, and until its next step.
        nerve: 0,
        timer: 0,
        steps: 0,
        // When it next breathes, on the night's clock.
        breathAt: 0
    };
}

/** How far a figure is from the seat, in meters. */
export function rangeOf(figure) {
    return Math.hypot(figure.x, figure.z);
}

/** Whether a ground spot is free to stand on for `figure`: clear of the
 *  trunks and the tent, the fire, and every other figure in the woods. */
export function clearAt(x, z, figure, others, C, woods) {
    const W = C.watch;
    if (!standable(x, z, woods, W.margin)) return false;
    if (Math.hypot(x - C.fire.at.x, z - C.fire.at.z) < W.firePit) return false;
    for (const other of others) {
        if (other === figure || other.state === 'waiting') continue;
        if (Math.hypot(x - other.x, z - other.z) < W.apart) return false;
    }
    return true;
}

/**
 * Where a figure's next step would land: one step toward the seat, eased
 * round whatever is in the way by trying each veer in turn. Null if it is
 * boxed in, or if the step would bring it inside `stopAt` meters.
 */
export function footingFor(figure, others, C, woods, stopAt) {
    const W = C.watch;
    const range = rangeOf(figure);
    if (range <= 0) return null;
    // AT THE LINE IT STANDS. A step straight in would cross it, so there is
    // no step: sideways is for getting round a trunk, and a figure that
    // sidled along the line would be circling the seat.
    if (range - W.step < stopAt) return null;
    const ux = -figure.x / range;
    const uz = -figure.z / range;
    for (const veer of W.veer) {
        const c = Math.cos(veer);
        const s = Math.sin(veer);
        const x = figure.x + (ux * c - uz * s) * W.step;
        const z = figure.z + (ux * s + uz * c) * W.step;
        // Sideways is for getting round something, never for backing off.
        if (Math.hypot(x, z) >= range) continue;
        if (clearAt(x, z, figure, others, C, woods)) return { x, z };
    }
    return null;
}

/** The least turn between two bearings, in radians, 0 to PI. */
function turnBetween(a, b) {
    const turn = Math.PI * 2;
    const d = (((a - b) % turn) + turn) % turn;
    return d > Math.PI ? turn - d : d;
}

/**
 * How much room a bearing has from the figures already in the woods
 * (`here`): the turn to the nearest of them, a half turn at most, counted
 * for more the farther round toward the rear it is. Straight behind the
 * seat counts `rearBias` more than its room, dead ahead not at all.
 */
export function roomAt(bearing, here, W) {
    let room = Math.PI;
    for (const other of here) room = Math.min(room, turnBetween(bearing, bearingOf(other.x, other.z)));
    return room * (1 + W.rearBias * (1 - Math.cos(bearing)) / 2);
}

/**
 * Where a figure begins: far out, on ground it can stand on, and in the
 * dark. THE FIRST OF THEM COMES FROM BEHIND, within `rear` of it, so the
 * first sound of the night is one to turn toward, AND FROM NEARER, so that
 * turning finds a figure and not a shape among the trunks (`first`). EACH ONE AFTER TAKES THE
 * WIDEST GAP round the circle, counted toward the rear (`roomAt`), so they
 * close in from all sides and never queue up on one. `lightOn(spot)` is
 * the light on a figure standing at `{ x, z }`, and `dark(level)` whether
 * that leaves it free. Null if no such place is found this time (the beam
 * is on the only good one, say), and it is asked again.
 */
export function arrivalFor(figure, others, C, woods, rng, lightOn, dark) {
    const W = C.watch;
    const here = others.filter((other) => other !== figure && other.state !== 'waiting');
    const tries = [];
    for (let i = 0; i < W.tries; i++) {
        const bearing = here.length ? (rng() * 2 - 1) * Math.PI : Math.PI + (rng() * 2 - 1) * W.rear;
        // The first of them begins nearer than the rest (see the config).
        const band = here.length ? W.from : W.first;
        const range = band[0] + rng() * (band[1] - band[0]);
        tries.push({ bearing, range, room: here.length ? roomAt(bearing, here, W) : 0 });
    }
    // The most room first. (With nobody out there every place is as good.)
    tries.sort((a, b) => b.room - a.room);
    for (const one of tries) {
        const x = Math.sin(one.bearing) * one.range;
        const z = -Math.cos(one.bearing) * one.range;
        if (!clearAt(x, z, figure, others, C, woods)) continue;
        if (!dark(lightOn({ x, z }))) continue;
        return { x, z };
    }
    return null;
}

/**
 * Whether `figure` may be the one that comes on inside the lead's ground:
 * no other figure there is nearer the seat and free to move. (Two the same
 * distance off: the earlier arrival.) `free(other)` says whether a figure
 * is free this moment. It is asked of the light itself and not of the
 * figure's `held` mark, which for a figure later in the list is still last
 * moment's.
 */
export function mayLead(figure, figures, W, free = (other) => !other.held) {
    const mine = rangeOf(figure);
    for (const other of figures) {
        if (other === figure || other.state === 'waiting') continue;
        const theirs = rangeOf(other);
        if (theirs >= W.lead) continue;
        if (theirs > mine || (theirs === mine && other.id > figure.id)) continue;
        if (free(other)) return false;
    }
    return true;
}

/** How a figure holds itself after its `steps`th step, `range` meters off. */
export function poseAfter(figure, range, W) {
    if (range < W.reachWithin) return 'reach';
    if (figure.steps % W.poseEvery !== 0) return figure.pose;
    return W.poses[Math.floor(figure.steps / W.poseEvery) % W.poses.length];
}

/**
 * One moment, `dt` seconds, for every figure. `now` is:
 *   time       the night's clock, seconds
 *   lightOn    (spot) => the light on a figure standing at `{ x, z }`
 *   dark       (level) => whether that light leaves it free to move
 *   stepEvery  seconds between steps at this point in the night
 *   stopAt     how near the seat a step may land: the grace's distance, or
 *              as near as a body stands (`watch.touch`)
 *   nerve      the share of its nerve a figure has at this point (1)
 *   rng        the night's seeded random source
 * Returns the events: `arrived`, `held`, `released`, `step`, `breath` and
 * `caught`, each with the figure's `id` and its place `at` as `[x, y, z]`.
 * A `caught` is the last event there is: nothing moves after it.
 */
export function stepWatchers(figures, now, dt, C, woods) {
    const W = C.watch;
    const events = [];
    const nerve = now.nerve === undefined ? 1 : now.nerve;
    for (const figure of figures) {
        if (figure.state === 'waiting') {
            if (now.time < figure.at) continue;
            const spot = arrivalFor(figure, figures, C, woods, now.rng, now.lightOn, now.dark);
            if (!spot) continue;
            figure.x = spot.x;
            figure.z = spot.z;
            figure.state = 'coming';
            figure.timer = now.stepEvery;
            events.push({ type: 'arrived', id: figure.id, at: [figure.x, 0, figure.z] });
            continue;
        }
        const range = rangeOf(figure);
        // Breath is a sound and not a movement: it is there held or not.
        if (range < W.breath.within && now.time >= figure.breathAt) {
            figure.breathAt = now.time + W.breath.every[0] + now.rng() * (W.breath.every[1] - W.breath.every[0]);
            events.push({ type: 'breath', id: figure.id, at: [figure.x, W.breath.height, figure.z] });
        }
        const free = now.dark(now.lightOn(figure));
        if (!free) {
            // HELD. Nothing below this line happens to it: no timer runs,
            // no pose changes, no step is taken.
            if (!figure.held) {
                figure.held = true;
                // Its nerve goes, once, as the light lands.
                figure.nerve = (W.nerve[0] + now.rng() * (W.nerve[1] - W.nerve[0])) * nerve;
                events.push({ type: 'held', id: figure.id, at: [figure.x, C.figure.points.shoulder, figure.z] });
            }
            continue;
        }
        if (figure.held) {
            figure.held = false;
            events.push({ type: 'released', id: figure.id, at: [figure.x, 0, figure.z] });
        }
        if (figure.nerve > 0) {
            figure.nerve -= dt;
            continue;
        }
        figure.timer -= dt;
        if (figure.timer > 0) continue;
        // THE LEAD: a step that would stand it inside three meters waits
        // while a nearer one there is free to come on.
        if (range - W.step < W.lead && !mayLead(figure, figures, W, (other) => now.dark(now.lightOn(other)))) {
            figure.timer = W.retry;
            continue;
        }
        const footing = footingFor(figure, figures, C, woods, now.stopAt);
        // THE CHECK BEFORE A STEP: never into light.
        if (!footing || !now.dark(now.lightOn(footing))) {
            figure.timer = W.retry;
            continue;
        }
        figure.x = footing.x;
        figure.z = footing.z;
        figure.steps += 1;
        figure.leg = figure.leg === 'left' ? 'right' : 'left';
        figure.pose = poseAfter(figure, rangeOf(figure), W);
        figure.timer = now.stepEvery;
        events.push({ type: 'step', id: figure.id, at: [figure.x, 0.05, figure.z] });
        // WITHIN REACH. That step was the last of the night.
        if (rangeOf(figure) < C.figure.reach) {
            events.push({ type: 'caught', id: figure.id, at: [figure.x, C.figure.points.shoulder, figure.z] });
            break;
        }
    }
    return events;
}

/** The nearest figure in the woods to the seat, in meters, or Infinity. */
export function nearestOf(figures) {
    let nearest = Infinity;
    for (const figure of figures) {
        if (figure.state !== 'waiting') nearest = Math.min(nearest, rangeOf(figure));
    }
    return nearest;
}

/** How much the insects have thinned, 0 (all there) to 1 (silent), for the
 *  nearest figure's distance. */
export function hushOf(nearest, W) {
    const H = W.hush;
    return Math.max(0, Math.min(1, (H.from - nearest) / (H.from - H.full)));
}
