// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * night.js - the night (PLANNING 9). Pure: no THREE, no DOM. The Titans'
 * sim in miniature: a fixed step of a sixtieth of a second, a seeded random
 * source, and events out.
 *
 * A WHOLE NIGHT (TASKS N4, and N5's weather). It opens in the last light. When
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
 *
 * WHAT A VISITOR CAN DO ABOUT THEM (2026-12-13, config `play`). The cast
 * is made as the night is, not as the dark falls, because the first few
 * of them are standing out in the trees at dusk (`dusk.posts`). The
 * flashlight's own light on a figure is handed to the figures' rules
 * beside all the light on it, since that is what wears one down
 * (watchers.js). Burning sticks are stepped here and are part of the one
 * light record (`throwStick`, brands.js). And the flashlight's shake when
 * one is close is worked out here (`tremorOf`), once a step, and is part
 * of that record too, so the rule and the stage lean the same beam.
 *
 * THE WEATHER AND THE FLARES ARE THE NIGHT'S TOO (TASKS N5), and both work
 * through that same record and nothing else. A gust is a `dip` in the fire.
 * A flare is light over everything, and a stroke of lightning is light from
 * the sky, so each holds whatever it lights and no rule says so.
 *
 * THE LIGHTNING IS ASKED FOR HERE AND SHAPED ELSEWHERE. The night says when
 * a stroke falls, having asked the flash governor (comfort.js). How bright
 * the sky is at each moment after that is the shared lightning part's
 * (stormview.js), and it comes back in with the next step as `input.flash`:
 * the level that is on the screen is the level the rule is given.
 */

import { seeded } from './woods.min.js';
import { figureLightWith, figureBeamWith, figureShineWith, lightFrom, held } from './light.min.js';
import { createFire, stepFire, onFire, drawnAt } from './fire.min.js';
import { createWatcher, stepWatchers, nearestOf, hushOf, kindOf, postSpots, driveBack, stir } from './watchers.min.js';
import { throwBrand, stepBrands, burning } from './brands.min.js';
import { createFlare, flareShare, flareRefusal, burnFlare } from './flares.min.js';
import { stillAir, weatherAt, createGusts, stepGusts, dipOf, strokesOf, strokeFalls, inPicture } from './weather.min.js';
import { createGovernor, askFlash } from './comfort.min.js';
import { createAlarms, stepAlarms } from './alarms.min.js';

/** The fixed step, in seconds, and the most of them taken in one frame. */
export const STEP = 1 / 60;
export const MOST_STEPS = 5;

/** Half of the narrowest picture there is, in radians (a phone held
 *  upright, config `lens.minAcross`), for a caller that does not say how
 *  wide its own is. */
const HALF = 18 * Math.PI / 180;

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
 * in, and `fuel` sets the fire, both for a local address (qa.js). `woods`
 * (woods.js buildWoods) is what the posts at dusk are stood among: leave
 * it out and nobody is out there until the dark.
 */
export function createNight(C, level = 'easy', { seed = 1, lesson = true, from = 0, fuel = null, woods = null } = {}) {
    const which = levelName(C, level);
    const L = C.levels[which];
    const fire = createFire(C.fuel, L.logs);
    if (fuel !== null) {
        fire.fuel = Math.max(0, Math.min(1, fuel));
        fire.low = fire.fuel > 0 && fire.fuel < C.fuel.low;
        fire.out = fire.fuel <= 0;
    }
    const night = {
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
        // The burning sticks out there (brands.js), and how far an
        // unsteady hand leans the beam off the line of sight this moment.
        brands: [],
        sway: { x: 0, y: 0 },
        // Which act of the dark it is, 0 to 2, the hour the clock last
        // showed, and the knocks still to come, each `{ at, bearing, range }`.
        act: 0,
        hour: null,
        knocks: [],
        // THE WEATHER this moment (weather.js), how hard a gust is blowing
        // and how far it has drawn the fire in, the gusts to come, the
        // strokes still to fall, and the thunder on its way.
        weather: stillAir(C.weather),
        gust: 0,
        dip: 0,
        // How far a knock has drawn the fire down, 0 to 1 of its circle, and
        // the seconds since each that still does (fire.js `drawnAt`).
        drawn: 0,
        draws: [],
        gusts: null,
        strokes: [],
        thunder: [],
        // THE FALSE ALARMS to come (alarms.js), how long since any of them
        // last made a sound, and until when none of them may.
        alarms: null,
        quiet: 0,
        holdTill: 0,
        // Whether the visitor's heart can be heard, and when that was last
        // told of.
        heart: false,
        heartTold: -Infinity,
        // How bright the sky is with lightning, 0 to 1, as it is drawn.
        flash: 0,
        // Every large flash asks here first (comfort.js).
        governor: createGovernor(),
        // The flares left, and the one that is burning (flares.js).
        flares: C.play && C.play.flares ? L.flares : 0,
        flare: null,
        // The figure that ended the night, `{ id, at }`, or null.
        caught: null,
        // Simulation time not yet stepped.
        owed: 0
    };
    night.figures = castOf(night, L, C, woods);
    return night;
}

/** What the rule of light needs to know about this moment of the night,
 *  for a view `{ yaw, pitch }`. In the morning the sky holds everything,
 *  and for as long as it lasts, so does a stroke of lightning. */
export function lightState(night, view, C = null) {
    const day = night.phase === 'won' && C ? C.light.hold : 0;
    const bolt = night.flash > 0 && C ? C.flash.level * night.flash : 0;
    return {
        yaw: view.yaw, pitch: view.pitch, sway: night.sway, torch: night.torch, fuel: night.fire.fuel,
        dip: 1 - (1 - night.dip) * (1 - night.drawn), flare: C ? flareNow(night, C) : 0, brands: burning(night.brands), sky: Math.max(day, bolt)
    };
}

/** The share of its light the flare is giving this moment, 0 to 1. */
export function flareNow(night, C) {
    return night.flare ? flareShare(night.flare.age, C.flare) : 0;
}

/**
 * How far an unsteady hand leans the beam, `{ x, y }` in radians to the
 * right and up, with the nearest of them `nearest` meters off at `time`
 * seconds: nothing until one is inside `from`, all of `most` by `full`,
 * and a few slow sines between, so it trembles and never jumps. `T` is
 * the config's `tremor`.
 */
export function tremorOf(nearest, time, T) {
    const k = Math.max(0, Math.min(1, (T.from - nearest) / (T.from - T.full)));
    if (!(k > 0)) return { x: 0, y: 0 };
    let x = 0;
    let y = 0;
    for (let i = 0; i < T.rates.length; i++) {
        const turn = time * T.rates[i] * Math.PI * 2;
        x += T.shares[i] * Math.sin(turn + i * 1.7);
        y += T.shares[i] * Math.sin(turn * 1.31 + i * 2.9 + 1);
    }
    return { x: T.most * k * x, y: T.most * k * y };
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

/**
 * Everyone who will come tonight: one for each of the level's arrivals,
 * of the kind its `cast` says (all of them tall with `play.kinds` off). A
 * night begun part way through has them a little apart. With `woods`, and
 * `play.posts`, THE FIRST FEW TALL ONES ARE ALREADY STANDING OUT THERE, as
 * posts, where each will start from (watchers.js `postSpots`). Their
 * places are drawn from the night's seed by a source of their own, so
 * standing them changes nothing else about the night.
 */
function castOf(night, L, C, woods) {
    const P = C.play || {};
    const figures = L.arrivals.map((at, i) => {
        const kind = P.kinds && L.cast && L.cast[i] ? L.cast[i] : 'tall';
        const figure = createWatcher(i, Math.max(at, night.darkFrom + i * 0.5), 1009 + i * 7919, kind);
        figure.size = kindOf(figure, C.watch).size;
        return figure;
    });
    if (P.posts && woods && C.dusk.posts) {
        const posts = figures.filter((figure) => figure.kind === 'tall').slice(0, C.dusk.posts.count);
        const spots = postSpots(posts.length, C, woods, seeded(night.seed + 9973));
        posts.forEach((figure, i) => {
            if (!spots[i]) return;
            figure.x = spots[i].x;
            figure.z = spots[i].z;
            figure.state = 'post';
            figure.pose = 'post';
        });
    }
    return figures;
}

/** Whether a night is one a stick can be thrown in: under way. */
function underWay(night) {
    return night.phase === 'dusk' || night.phase === 'falling' || night.phase === 'dark';
}

/**
 * Throw a burning stick where the view points (brands.js). Returns the
 * events, as a step does: `thrown`, or `refused` with its `why`. Nothing
 * at all on a night that is over, or with `play.brands` off. A press is a
 * moment and not a state, so this is called when it happens and not from
 * the fixed step.
 */
export function throwStick(night, view, C, woods) {
    if (!underWay(night) || !(C.play && C.play.brands)) return [];
    return throwBrand(night.brands, night.fire, view, C, woods);
}

/**
 * Light a flare (flares.js). Returns the events, as a throw does:
 * `flare-lit`, or `refused` with its `why`. A press is a moment, so this
 * is called when it happens. It is one of the visitor's own flashes, and
 * is counted as one, so no lightning falls on top of it.
 */
export function lightFlare(night, C) {
    if (!(C.play && C.play.flares)) return [];
    const why = flareRefusal(night);
    // A second press on one that is burning is not worth a word, and
    // nothing is said to a night that is over.
    if (why === 'over' || why === 'burning') return [];
    if (why) return [{ type: 'refused', why, of: 'flare' }];
    night.flares -= 1;
    night.flare = createFlare();
    askFlash(night.governor, night.time, 'visitor', C.comfort);
    // How many of them it shows, for a visitor who cannot count them.
    return [{ type: 'flare-lit', left: night.flares, seen: countOf(night) }];
}

/** How many of them are out there at all, walking or standing. */
function countOf(night) {
    return night.figures.filter((figure) => figure.state !== 'waiting').length;
}

/** The flare that is burning, one step on: as it begins to die every one of
 *  them that was coming gives up (watchers.js), and then it has gone. */
function stepFlare(night, dt, C, events) {
    if (!night.flare) return;
    const burned = burnFlare(night.flare, dt, C.flare);
    if (burned.dying) {
        askFlash(night.governor, night.time, 'visitor', C.comfort);
        events.push({ type: 'flare-out', at: [0, C.flare.height, 0] });
        const count = driveBack(night.figures);
        if (count) events.push({ type: 'driven', count });
    }
    if (burned.out) night.flare = null;
}

/**
 * A KNOCK DRAWS THE FIRE DOWN, from this moment. It is a change to the
 * whole picture, so it is counted as one (comfort.js). It is the rule's own
 * light and is never refused: the lightning is what gives way.
 */
function drawFire(night, C) {
    night.draws.push(0);
    askFlash(night.governor, night.time, 'visitor', C.comfort);
}

/** The sounds that are theirs: what a false alarm keeps clear of. */
const THEIRS = Object.freeze(['step', 'knock', 'call', 'turned', 'breath']);

/** A false alarm, if one is due and nobody is making a sound, and then none
 *  of them does for a moment after it. */
function ring(night, C, events) {
    const A = C.alarms;
    if (!night.alarms) night.alarms = createAlarms(night.seed, A, night.darkTime);
    const alarm = stepAlarms(night.alarms, {
        time: night.darkTime, act: night.act, quiet: night.quiet,
        figures: night.figures.filter((figure) => figure.state !== 'waiting')
    }, A);
    if (!alarm) return;
    night.holdTill = night.darkTime + A.clear;
    events.push(alarm);
}

/** The visitor's heart: heard once one of them is inside `from` meters, and
 *  until none is inside `till`. It is told of as it begins, and not again
 *  for a while. */
function beat(night, nearest, C, events) {
    const H = C.sound.heart;
    const was = night.heart;
    night.heart = nearest < (was ? H.till : H.from);
    if (!night.heart || was || night.time - night.heartTold < H.again) return;
    night.heartTold = night.time;
    events.push({ type: 'heart', distance: nearest });
}

/** Seconds until the fire is back from the last knock, or 0. */
function drawnFor(night, C) {
    if (!night.draws.length) return 0;
    const D = C.watch.caller.draw;
    return D.fall + D.hold + D.rise - Math.min(...night.draws);
}

/** The knocks that still have the fire down, one step on. Two at once are
 *  no deeper than one. */
function stepDraws(night, dt, C) {
    const D = C.watch.caller.draw;
    night.draws = night.draws.map((age) => age + dt).filter((age) => age < D.fall + D.hold + D.rise);
    night.drawn = night.draws.reduce((most, age) => Math.max(most, drawnAt(age, D)), 0);
}

/** What is left over when a night is won: a flare goes on burning down, and
 *  drives nobody, since the morning has them, and a gust blows itself out. */
export function settleNight(night, dt, C) {
    if (night.flare && burnFlare(night.flare, dt, C.flare).out) night.flare = null;
    const left = Math.max(0, 1 - dt / C.weather.settle);
    night.gust *= left;
    night.dip *= left;
    night.drawn *= left;
}

/**
 * The weather, one step on: the wind and its gusts, the rain coming on and
 * stopping, and whatever lightning and thunder has come due. `input.half`
 * is half of how wide the picture is, in radians.
 */
function stepWeather(night, input, dt, C, woods, events) {
    const W = C.weather;
    const L = levelOf(C, night.level);
    const t = night.darkTime;
    if (!night.gusts) {
        night.gusts = createGusts(night.seed, W.gusts, t);
        night.strokes = strokesOf(night.seed, L, C.arc, W, t);
    }
    const rained = night.weather.rain > 0;
    night.weather = weatherAt(t, L, C.arc, W);
    const raining = night.weather.rain > 0;
    if (raining !== rained) events.push({ type: 'rain', on: raining });

    const blow = stepGusts(night.gusts, t, dt, W.gusts);
    night.gust = blow.share;
    night.dip = dipOf(blow.share, night.weather.wind, W.gusts);
    if (blow.began && night.weather.wind >= W.gusts.told) events.push({ type: 'gust' });

    // NO LIGHTNING UNDER A FLARE, where nobody would see it, and none once
    // the rain has gone: one that waited too long is let go.
    const next = night.strokes[0];
    if (next && t >= next.at && !night.flare) {
        const seen = next.first ? inPicture(night.figures, input, input.half || HALF, C, woods) : 0;
        if (!raining && t > next.at) {
            night.strokes.shift();
        } else if (strokeFalls(next, t, seen, W.strokes)) {
            night.strokes.shift();
            // EVERY STROKE ASKS FIRST, and one that is refused is dropped
            // and not shown late. Nor is it heard.
            if (askFlash(night.governor, night.time, 'storm', C.comfort)) {
                const bearing = input.yaw + next.aside * (input.half || HALF);
                events.push({ type: 'stroke', bearing, side: Math.sign(next.aside), distance: next.distance, first: next.first, seen: countOf(night) });
                night.thunder.push({ at: t + next.distance / C.sound.speed, bearing, distance: next.distance });
            }
        }
    }
    while (night.thunder.length && t >= night.thunder[0].at) {
        const roll = night.thunder.shift();
        const range = roll.distance * W.thunder.share;
        events.push({ type: 'thunder', at: [Math.sin(roll.bearing) * range, W.thunder.height, -Math.cos(roll.bearing) * range] });
    }
}

/**
 * One fixed step. `input` is `{ yaw, pitch, act, nightfall, stare, still,
 * flash, half }`: where the view points, whether the action is held,
 * whether the lesson has said the night may fall, whether it has got as far
 * as staring one down (anything but `false` is yes), whether the visitor
 * asks for less motion, which is a steady hand, how bright the sky is with
 * lightning as it is drawn this frame (0 to 1), and half of how wide the
 * picture is. Returns the events. A night that is over does nothing more.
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
        while (night.knocks.length && night.darkTime >= night.knocks[0].at && night.darkTime >= night.holdTill) {
            const K = night.knocks.shift();
            events.push({ type: 'knock', at: [Math.sin(K.bearing) * K.range, K.height, -Math.cos(K.bearing) * K.range] });
            // EVERY KNOCK DOES THE SAME THING, whoever made it. So the first
            // of the night, with nobody yet near, shows what one does.
            if (C.play && C.play.calls) {
                drawFire(night, C);
                stir(night.figures, null, true, night.rng, C.watch.caller);
            }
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
    const P = C.play || {};
    night.flash = Math.max(0, Math.min(1, input.flash || 0));
    if (night.phase === 'dark') {
        if (P.storm) stepWeather(night, input, dt, C, woods, events);
        stepFlare(night, dt, C, events);
        stepDraws(night, dt, C);
    }
    const faster = night.phase === 'dark' ? burnFasterAt(night.darkTime, L, A) : 1;
    for (const event of stepFire(night.fire, { act: Boolean(input.act), onFire: onFire(view, C) }, dt, C.fuel, { burn: L.burn, faster })) {
        events.push(event);
    }
    for (const event of stepBrands(night.brands, dt, C)) events.push(event);
    // AN UNSTEADY HAND, with one of them close. Part of the light, below.
    const nearest = night.phase === 'dark' ? nearestOf(night.figures) : Infinity;
    const shaking = P.tremor && C.tremor && !input.still && night.phase === 'dark';
    night.sway = shaking ? tremorOf(nearest, night.time, C.tremor) : { x: 0, y: 0 };
    if (P.heart) beat(night, nearest, C, events);

    if (night.phase === 'dark') {
        // The light as it is this moment, worked out once for all of them.
        const lit = lightFrom(lightState(night, view, C), C);
        night.quiet = events.some((event) => THEIRS.includes(event.type)) ? 0 : night.quiet + dt;
        if (P.alarms) ring(night, C, events);
        const moved = stepWatchers(night.figures, {
            time: night.darkTime,
            lightOn: (spot) => figureLightWith(spot, lit, C, woods),
            beamOn: (spot) => figureBeamWith(spot, lit, C, woods),
            dark: (level) => !held(level, C),
            stare: Boolean(P.stare) && input.stare !== false,
            draws: Boolean(P.calls),
            drawnFor: drawnFor(night, C),
            shineOn: P.shine ? (figure, level) => figureShineWith(figure, level, lit, C, woods) : null,
            lean: Boolean(P.lean),
            hold: night.darkTime < night.holdTill,
            stepEvery: stepEveryAt(night, C),
            stopAt: stopAtFor(night, C),
            nerve: C.watch.nerveByAct[night.act],
            rng: night.rng
        }, dt, C, woods);
        for (const event of moved) {
            events.push(event);
            if (THEIRS.includes(event.type)) night.quiet = 0;
            if (event.type === 'call' && P.calls) drawFire(night, C);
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
 *  `[{ x, z, pose, leg, seed, size, away }]`. `away` is one that has
 *  turned to go, and is seen from behind. */
export function standing(night) {
    return night.figures.filter((figure) => figure.state !== 'waiting')
        .map((figure) => ({
            x: figure.x, z: figure.z, pose: figure.pose, leg: figure.leg, seed: figure.seed,
            size: figure.size, away: figure.state === 'going' && figure.turned
        }));
}

/**
 * How brightly each of those figures' eyes catch the light, 0 to 1, in the
 * order of `standing`. While the flashlight is wearing one down it is what
 * is left of its will: they dim as it weakens, and go out when it gives
 * up. Otherwise it is whatever light too weak to hold it is on them
 * (`figure.shine`, TASKS N8), so in the dark eyes mean it can still step.
 */
export function glints(night) {
    return night.figures.filter((figure) => figure.state !== 'waiting')
        .map((figure) => (figure.stared ? figure.will : figure.shine));
}

/** The one the flashlight is wearing down this moment (the weakest of
 *  them, if it is on more than one), or null. */
export function staredNow(night) {
    let found = null;
    for (const figure of night.figures) {
        if (figure.state === 'waiting' || !figure.stared) continue;
        if (!found || figure.will < found.will) found = figure;
    }
    return found;
}

/** How much the insects have thinned, 0 to 1. */
export function hushNow(night, C) {
    return hushOf(nearestOf(night.figures), C.watch);
}

/** Whether any figure is held just now. */
export function anyHeld(night) {
    return night.figures.some((figure) => figure.state !== 'waiting' && figure.held);
}
