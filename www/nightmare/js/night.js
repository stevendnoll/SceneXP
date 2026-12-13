// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * night.js - the night (PLANNING 9). Pure: no THREE, no DOM. The Titans'
 * sim in miniature: a fixed step of a sixtieth of a second, a seeded random
 * source, and events out.
 *
 * A WHOLE NIGHT, IN CALM AIR (TASKS N4). It opens in the last light. When
 * the lesson is done (or the visitor has plainly had long enough) the light
 * goes over a few seconds, their knock is heard from far off, and they
 * start in from the trees, one after another, on the night's own schedule.
 * The dark runs from ten in the evening to six in the morning on a clock of
 * its own, in three acts, each with more of them and a quicker step. In the
 * last half minute the sky grays, and they can still step. Then it is
 * morning, and the night is WON. Or one of them comes within reach of the
 * seat first, and it is LOST.
 *
 * THE FLASHLIGHT IS ON FROM THE FIRST MOMENT (Steve, 2026-12-13). At N3 it
 * was off until the dark, which took the scene's best look out of its own
 * first minute. Nothing is out there at dusk for it to hold, so the rule
 * is untouched.
 *
 * ONE LIGHT, ASKED ONE WAY. `lightState` is what the rule of light needs to
 * know about this moment, and it is the same record whether a figure is
 * asking if it may step or the stage is setting its lamps. The last light
 * of dusk is not in it, nor the gray before morning: the sky never holds
 * anyone (PRD 5.1) until it is day, and then it holds all of them.
 *
 * EVENTS are everything that is heard, drawn or spoken. main.js hands the
 * one list to the views, the sound, the cues and the lesson.
 *
 * SEEDED: the same seed and the same inputs give the same night, which is
 * what lets the manners be tested over many nights.
 */

import { seeded } from './woods.min.js';
import { figureLightWith, lightFrom, held } from './light.min.js';
import { createFire, stepFire, onFire } from './fire.min.js';
import { createWatcher, stepWatchers, nearestOf, hushOf } from './watchers.min.js';

/** The fixed step, in seconds, and the most of them taken in one frame. */
export const STEP = 1 / 60;
export const MOST_STEPS = 5;

/** The config's record for a level by name, and Easy for anything else. */
export function levelOf(C, level) {
    return C.levels[levelName(C, level)];
}

/** A level's name if it is one, and the gentlest night's if it is not.
 *  (Asked of the levels themselves: "constructor" is no night.) */
export function levelName(C, level) {
    return Object.prototype.hasOwnProperty.call(C.levels, level) ? level : 'easy';
}

/**
 * A night, about to begin. `level` names one of the config's `levels`.
 * `lesson` is whether this visitor is being taught: without it dusk is
 * short and there is no grace. `from` starts the dark that many seconds
 * in, and `fuel` sets the fire, both for a local address (qa.js).
 */
export function createNight(C, level = 'easy', { seed = 1, lesson = true, from = 0, fuel = null } = {}) {
    const which = levelName(C, level);
    const L = C.levels[which];
    const fire = createFire(C.fuel, L.logs);
    if (fuel !== null) {
        fire.fuel = Math.max(0, Math.min(1, fuel));
        fire.low = fire.fuel > 0 && fire.fuel < C.fuel.low;
        fire.out = fire.fuel <= 0;
    }
    return {
        level: which,
        seed,
        lesson,
        rng: seeded(seed),
        // Seconds since the night began, and since it was dark.
        time: 0,
        darkTime: 0,
        darkFrom: Math.max(0, Math.min(L.dark - 1, from)),
        // 'dusk', then 'falling', then 'dark', and at the end 'won' or
        // 'lost'.
        phase: 'dusk',
        // How far the light has gone, 0 (dusk) to 1 (night), and how far
        // the morning has come, 0 to 1.
        dark: 0,
        dawn: 0,
        // Always on (see the header). Kept as a field because the rule of
        // light asks for it, and the loss (N6) puts it out.
        torch: true,
        fire,
        figures: [],
        // Which act of the dark it is, 0 to 2, the hour the clock last
        // showed, and the knocks still to come, each `{ at, bearing, range }`.
        act: 0,
        hour: null,
        knocks: [],
        // The figure that ended the night, `{ id, at }`, or null.
        caught: null,
        // Simulation time not yet stepped.
        owed: 0
    };
}

/** What the rule of light needs to know about this moment of the night,
 *  for a view `{ yaw, pitch }`. In the morning the sky holds everything. */
export function lightState(night, view, C = null) {
    const sky = night.phase === 'won' && C ? C.light.hold : 0;
    return { yaw: view.yaw, pitch: view.pitch, torch: night.torch, fuel: night.fire.fuel, dip: 0, flare: false, sky };
}

/** Which act the dark is in `darkTime` seconds along: 0, 1 or 2. */
export function actAt(darkTime, L, A) {
    const span = L.dark - A.dawn;
    if (darkTime < A.acts[0] * span) return 0;
    if (darkTime < A.acts[1] * span) return 1;
    return 2;
}

/** Seconds between a figure's steps at this point in the night: the first
 *  of the level's two in the first act, the second in the last. */
export function stepEveryAt(night, C) {
    const [first, last] = levelOf(C, night.level).stepEvery;
    return first + (last - first) * night.act / 2;
}

/** How much faster than in calm air the fire burns `darkTime` seconds into
 *  the dark: the second act's wind, the third's rain, and calm again at
 *  first light, when the rain has stopped. */
export function burnFasterAt(darkTime, L, A) {
    if (darkTime >= L.dark - A.dawn) return 1;
    const act = actAt(darkTime, L, A);
    return act === 0 ? 1 : L.weather[act - 1];
}

/**
 * THE WOOD ARITHMETIC (PLANNING 7.1), for a level by name: the wood on
 * hand as fuel (`supply`: what the fire starts with, and every log), the
 * fuel a whole night burns (`demand`), and one over the other (`ratio`).
 * This is the night's economy in one number, and a test holds each level's
 * in its band so that tuning one number cannot quietly break it.
 */
export function woodOf(level, C) {
    const L = levelOf(C, level);
    const A = C.arc;
    const span = L.dark - A.dawn;
    const first = A.acts[0] * span;
    const second = (A.acts[1] - A.acts[0]) * span;
    const third = span - first - second;
    const burned = A.dusk + first + second * L.weather[0] + third * L.weather[1] + A.dawn;
    const supply = C.fuel.start + L.logs * C.fuel.log;
    const demand = burned / L.burn;
    return { supply, demand, ratio: supply / demand };
}

/** The hour the night's clock shows, in minutes after the midnight before:
 *  ten in the evening as the dark begins, six in the morning as it ends. */
export function clockAt(night, C) {
    const K = C.arc.clock;
    const L = levelOf(C, night.level);
    return K.from + (K.to - K.from) * Math.max(0, Math.min(1, night.darkTime / L.dark));
}

/** How near the seat a step may land: the grace's distance on a first
 *  night's first seconds, and as near as a body stands after. */
export function stopAtFor(night, C) {
    const G = C.grace;
    if (night.lesson && night.darkTime < G.seconds) return G.distance;
    return C.watch.touch;
}

/** Everyone who will come tonight, waiting: one for each of the level's
 *  arrivals. A night begun part way through has them a little apart. */
function castOf(night, L) {
    return L.arrivals.map((at, i) => createWatcher(i, Math.max(at, night.darkFrom + i * 0.5), 1009 + i * 7919));
}

/**
 * One fixed step. `input` is `{ yaw, pitch, act, nightfall }`: where the
 * view points, whether the action is held, and whether the lesson has said
 * the night may fall. Returns the events. A night that is over does
 * nothing more.
 */
export function stepNight(night, input, C, woods) {
    if (night.phase === 'won' || night.phase === 'lost') return [];
    const dt = STEP;
    const D = C.dusk;
    const A = C.arc;
    const L = levelOf(C, night.level);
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
            night.darkTime = night.darkFrom;
            night.act = actAt(night.darkTime, L, A);
            night.hour = Math.floor(clockAt(night, C) / 60);
            night.figures = castOf(night, L);
            const K = C.first.knock;
            night.knocks.push({ at: night.darkTime + K.after, bearing: K.bearing, range: K.range, height: K.height });
            events.push({ type: 'dark' });
        }
    } else {
        night.darkTime += dt;
        // MORNING. It is light enough to hold them, for good.
        if (night.darkTime >= L.dark) {
            night.darkTime = L.dark;
            night.dawn = 1;
            night.phase = 'won';
            events.push({ type: 'won' });
            return events;
        }
        const act = actAt(night.darkTime, L, A);
        if (act !== night.act) {
            night.act = act;
            events.push({ type: 'act', act });
            // Their knock opens it, from somewhere new, and nearer.
            night.knocks.push({
                at: night.darkTime + A.knock.after,
                bearing: (night.rng() * 2 - 1) * Math.PI,
                range: A.knock.range[act - 1],
                height: A.knock.height
            });
        }
        while (night.knocks.length && night.darkTime >= night.knocks[0].at) {
            const K = night.knocks.shift();
            events.push({ type: 'knock', at: [Math.sin(K.bearing) * K.range, K.height, -Math.cos(K.bearing) * K.range] });
        }
        const hour = Math.floor(clockAt(night, C) / 60);
        if (hour !== night.hour) {
            night.hour = hour;
            events.push({ type: 'hour', hour: hour % 24 });
        }
        const dawn = Math.max(0, Math.min(1, (night.darkTime - (L.dark - A.dawn)) / A.dawn));
        if (dawn > 0 && night.dawn <= 0) events.push({ type: 'first-light' });
        night.dawn = dawn;
    }

    const view = { yaw: input.yaw, pitch: input.pitch };
    const faster = night.phase === 'dark' ? burnFasterAt(night.darkTime, L, A) : 1;
    for (const event of stepFire(night.fire, { act: Boolean(input.act), onFire: onFire(view, C) }, dt, C.fuel, { burn: L.burn, faster })) {
        events.push(event);
    }

    if (night.phase === 'dark') {
        // The light as it is this moment, worked out once for all of them.
        const lit = lightFrom(lightState(night, view, C), C);
        const moved = stepWatchers(night.figures, {
            time: night.darkTime,
            lightOn: (spot) => figureLightWith(spot, lit, C, woods),
            dark: (level) => !held(level, C),
            stepEvery: stepEveryAt(night, C),
            stopAt: stopAtFor(night, C),
            nerve: C.watch.nerveByAct[night.act],
            rng: night.rng
        }, dt, C, woods);
        for (const event of moved) {
            events.push(event);
            if (event.type === 'caught') {
                night.phase = 'lost';
                night.caught = { id: event.id, at: event.at };
            }
        }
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
