// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * night.js - the night (PLANNING 9). Pure: no THREE, no DOM. The Titans'
 * sim in miniature: a fixed step of a sixtieth of a second, a seeded random
 * source, and events out.
 *
 * WHAT IS HERE AT N3 IS DUSK AND THE FIRST OF THE DARK. The night opens in
 * the last light with the flashlight off. When the lesson is done (or the
 * visitor has plainly had long enough) the light goes over a few seconds,
 * the flashlight comes on, their knock is heard from far off, and the first
 * figure starts in from the trees behind the seat. Nothing ends the night
 * yet: the catch, the clock and the morning are N4, and until they are here
 * a figure stops short of the seat however long it is left.
 *
 * ONE LIGHT, ASKED ONE WAY. `lightState` is what the rule of light needs to
 * know about this moment, and it is the same record whether a figure is
 * asking if it may step or the stage is setting its lamps. The last light
 * of dusk is not in it: the sky never holds anyone (PRD 5.1).
 *
 * EVENTS are everything that is heard, drawn or spoken. main.js hands the
 * one list to the views, the sound, the cues and the lesson.
 *
 * SEEDED: the same seed and the same inputs give the same night, which is
 * what lets the manners be tested over many nights.
 */

import { seeded } from './woods.min.js';
import { figureLight, held } from './light.min.js';
import { createFire, stepFire, onFire } from './fire.min.js';
import { createWatcher, stepWatchers, nearestOf, hushOf } from './watchers.min.js';

/** The fixed step, in seconds, and the most of them taken in one frame. */
export const STEP = 1 / 60;
export const MOST_STEPS = 5;

/**
 * A night, about to begin. `level` names one of the config's `levels`.
 * `lesson` is whether this visitor is being taught: without it dusk is
 * short and there is no grace.
 */
export function createNight(C, level = 'easy', { seed = 1, lesson = true } = {}) {
    const L = C.levels[level] || C.levels.easy;
    return {
        level,
        seed,
        lesson,
        rng: seeded(seed),
        // Seconds since the night began, and since the flashlight came on.
        time: 0,
        darkTime: 0,
        // 'dusk', then 'falling', then 'dark'.
        phase: 'dusk',
        // How far the light has gone, 0 (dusk) to 1 (night).
        dark: 0,
        torch: false,
        fire: createFire(C.fuel, L.logs),
        figures: [],
        knocked: false,
        // Simulation time not yet stepped.
        owed: 0
    };
}

/** What the rule of light needs to know about this moment of the night,
 *  for a view `{ yaw, pitch }`. */
export function lightState(night, view) {
    return { yaw: view.yaw, pitch: view.pitch, torch: night.torch, fuel: night.fire.fuel, dip: 0, flare: false, sky: 0 };
}

/** Seconds between a figure's steps at this point in the night. (One act
 *  until N4, so the first of the two.) */
export function stepEveryAt(night, C) {
    return (C.levels[night.level] || C.levels.easy).stepEvery[0];
}

/** How near the seat a step may land: the grace's distance on a first
 *  night's first seconds, and reach after. */
export function stopAtFor(night, C) {
    const G = C.grace;
    if (night.lesson && night.darkTime < G.seconds) return G.distance;
    return C.figure.reach;
}

/**
 * One fixed step. `input` is `{ yaw, pitch, act, nightfall }`: where the
 * view points, whether the action is held, and whether the lesson has said
 * the night may fall. Returns the events.
 */
export function stepNight(night, input, C, woods) {
    const dt = STEP;
    const D = C.dusk;
    const L = C.levels[night.level] || C.levels.easy;
    const events = [];
    night.time += dt;

    if (night.phase === 'dusk') {
        const due = night.lesson ? (input.nightfall || night.time >= D.latest) : night.time >= D.short;
        if (due) {
            night.phase = 'falling';
            events.push({ type: 'nightfall' });
        }
    } else if (night.phase === 'falling') {
        night.dark = Math.min(1, night.dark + dt / D.fall);
        if (night.dark >= 1) {
            night.phase = 'dark';
            night.torch = true;
            // The first of them, on its way.
            night.figures.push(createWatcher(0, C.first.arrival.after, 1009));
            events.push({ type: 'torch-on' });
        }
    } else {
        night.darkTime += dt;
        const K = C.first.knock;
        if (!night.knocked && night.darkTime >= K.after) {
            night.knocked = true;
            events.push({ type: 'knock', at: [Math.sin(K.bearing) * K.range, K.height, -Math.cos(K.bearing) * K.range] });
        }
    }

    const view = { yaw: input.yaw, pitch: input.pitch };
    for (const event of stepFire(night.fire, { act: Boolean(input.act), onFire: onFire(view, C) }, dt, C.fuel, { burn: L.burn })) {
        events.push(event);
    }

    if (night.phase === 'dark') {
        const state = lightState(night, view);
        const moved = stepWatchers(night.figures, {
            time: night.darkTime,
            lightOn: (spot) => figureLight(spot, state, C, woods),
            dark: (level) => !held(level, C),
            stepEvery: stepEveryAt(night, C),
            stopAt: stopAtFor(night, C),
            rng: night.rng
        }, dt, C, woods);
        for (const event of moved) events.push(event);
    }
    return events;
}

/**
 * A frame of `delta` seconds: as many fixed steps as it holds, at most
 * `MOST_STEPS` (a tab coming back from behind another does not run the
 * night it missed). Returns every event, in order.
 */
export function advanceNight(night, input, delta, C, woods) {
    night.owed = Math.min(night.owed + Math.max(0, delta), STEP * MOST_STEPS);
    const events = [];
    while (night.owed >= STEP - 1e-9) {
        night.owed -= STEP;
        for (const event of stepNight(night, input, C, woods)) events.push(event);
    }
    return events;
}

/** The figures that are in the woods, as the view stands them:
 *  `[{ x, z, pose, leg, seed }]`. */
export function standing(night) {
    return night.figures.filter((figure) => figure.state !== 'waiting')
        .map((figure) => ({ x: figure.x, z: figure.z, pose: figure.pose, leg: figure.leg, seed: figure.seed }));
}

/** How much the insects have thinned, 0 to 1. */
export function hushNow(night, C) {
    return hushOf(nearestOf(night.figures), C.watch);
}

/** Whether any figure is held just now. */
export function anyHeld(night) {
    return night.figures.some((figure) => figure.state !== 'waiting' && figure.held);
}
