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
 * WHAT A VISITOR CAN DO ABOUT THEM (2026-12-13, config `play`). The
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
 * THE FRIGHT (2026-12-20, config `scare`, scares.js). Steve, of everything
 * above: "it is just not scary", and "the same thing from start to finish".
 * So a night now has PIECES, shuffled and timed by its seed, and each is a
 * way of TAKING THE LIGHT AWAY, because nothing here moves in it:
 *
 *   THE FLASHLIGHT FALTERS (`falter`). With the beam on one of them it goes
 *   dark three times, and in each dark that one runs. It is seen to come,
 *   as a thing is seen under a failing light: here, then nearer, then
 *   nearer. THE FIRST TIME ONE IS FOUND ON ANY NIGHT IT HAPPENS, which is
 *   the lesson shown instead of told.
 *
 *   EVERY LIGHT GOES OUT (`blackout`). Three quick knocks, and a second
 *   later the fire and the flashlight are both dark for a second and a
 *   half, and one of them runs for the seat. It stops short. The lights
 *   come back on whatever is there.
 *
 *   THE WOODS GO QUIET (`silence`), and nobody steps. Then a knock right
 *   behind the visitor, and every one of them moves.
 *
 *   SOMETHING SHAKES THE TENT (`lure`). The light that is turned to it has
 *   been taken off the others.
 *
 *   AND THE FIRST OF THEM TO REACH THE SEAT IS THROWN OFF (`grab`). The
 *   night stops for it, as it does for the loss, and then goes on with
 *   less fire and a flashlight that falters from then on.
 *
 * ALL OF IT IS THE SAME ONE LIGHT RECORD. A faltering or failed flashlight
 * is `torch` false, and a fire put out is a `dip` of all of it (`snuff`),
 * so the rule that holds them and the picture a visitor sees cannot
 * disagree about what is dark.
 *
 * THE LIGHTNING IS ASKED FOR HERE AND SHAPED ELSEWHERE. The night says when
 * a stroke falls, having asked the flash governor (comfort.js). How bright
 * the sky is at each moment after that is the shared lightning part's
 * (stormview.js), and it comes back in with the next step as `input.flash`:
 * the level that is on the screen is the level the rule is given.
 */

import { seeded, bearingOf, turnBetween } from './woods.min.js';
import { figureLightWith, figureBeamWith, figureShineWith, lightFrom, held } from './light.min.js';
import { createFire, stepFire, onFire, drawnAt } from './fire.min.js';
import { createWatcher, stepWatchers, nearestOf, hushOf, kindOf, driveBack, stir, rangeOf, leave, comeFrom, setRunning, arrivalFor } from './watchers.min.js';
import { createDeck, falterPlan, gapAt, within, scareRng, PIECES } from './scares.min.js';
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
 * in, and `fuel` sets the fire, both for a local address (qa.js), and so
 * is `scare`: a night with that one piece and no other, a few seconds in.
 *
 * NOBODY IS OUT THERE UNTIL THE DARK. Each of them comes when its time
 * does, far out and unlit (watchers.js `arrivalFor`), and is under the rule
 * from its first moment: the first thing a visitor sees of one is a thing
 * the light stops.
 */
export function createNight(C, level = 'easy', { seed = 1, lesson = true, from = 0, fuel = null, scare = null } = {}) {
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
        // Until when the woods may stay empty: a flare's quiet is not cut
        // short (watchers.js `fillLull`).
        calmTill: 0,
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
        // ---- THE FRIGHT (config `scare`) ----
        // Its own source of numbers, the pieces still to fall (made as the
        // dark begins), and the one piece a local address asked for.
        scareRng: scareRng(seed),
        deck: null,
        only: PIECES.includes(scare) ? scare : null,
        // Whether the first of them has been seen to come.
        opened: false,
        // The flashlight faltering: `{ age, gap, gaps, ids }`.
        falter: null,
        // Every light out: `{ age, phase, id, stop }`, and the share of the
        // fire it has, 0 to 1.
        blackout: null,
        snuff: 0,
        // The woods gone quiet: `{ age, quiet, knocked }`, and how much of
        // their sound is withheld, 0 to 1.
        hushed: null,
        stillness: 0,
        // The tent being shaken: `{ age, left, nextAt, looked, doneAt }`.
        lure: null,
        // How many of them may still be thrown off, the one that has hold
        // of the visitor this moment (`{ id, at, age }`), and whether the
        // flashlight has been damaged and when it next falters.
        grabs: C.play && C.play.grabs && C.scare ? C.scare.grab.most : 0,
        grab: null,
        cracked: false,
        crackAt: Infinity,
        // Simulation time not yet stepped.
        owed: 0
    };
    night.figures = castOf(night, L, C);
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
        dip: fireDown(night), flare: C ? flareNow(night, C) : 0, brands: burning(night.brands), sky: Math.max(day, bolt)
    };
}

/** How far the fire is down this moment, 0 to 1 of its circle, whatever has
 *  it down: a gust, a knock, or every light having been put out. */
export function fireDown(night) {
    return 1 - (1 - night.dip) * (1 - night.drawn) * (1 - (night.snuff || 0));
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
 * night begun part way through has them a little apart.
 */
function castOf(night, L, C) {
    const P = C.play || {};
    return L.arrivals.map((at, i) => {
        const kind = P.kinds && L.cast && L.cast[i] ? L.cast[i] : 'tall';
        const figure = createWatcher(i, Math.max(at, night.darkFrom + i * 0.5), 1009 + i * 7919, kind);
        figure.size = kindOf(figure, C.watch).size;
        return figure;
    });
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
        // THE QUIET A FLARE BUYS IS KEPT: nobody is brought on early into
        // woods that a flare has just emptied.
        if (C.watch.lull) night.calmTill = night.darkTime + C.watch.lull.flare;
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
const THEIRS = Object.freeze(['step', 'knock', 'call', 'turned', 'breath', 'raps', 'slam', 'rush', 'burst']);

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
    night.snuff *= left;
    night.stillness *= left;
}

// ---- The fright (config `scare`, scares.js) -------------------------------------

/**
 * THE FLASHLIGHT BEGINS TO FALTER, if there is anything to see by it: one
 * of them that is coming, that the beam has been on for a moment, far
 * enough off to have somewhere to run. Whether it began.
 */
function beginFalter(night, input, C, events) {
    const F = C.scare.falter;
    const ids = night.figures
        .filter((figure) => figure.state === 'coming' && figure.kind !== 'caller' && figure.beamedFor >= F.heldFor && rangeOf(figure) >= F.far)
        .map((figure) => figure.id);
    if (!ids.length) return false;
    night.falter = { age: 0, gap: -1, gaps: falterPlan(night.scareRng, F, Boolean(input.still)), ids };
    events.push({ type: 'falter' });
    return true;
}

/** A faltering flashlight, one step on. As each dark begins whoever it was
 *  on is set running, and each time the light comes back it is counted as
 *  a flash (comfort.js). */
function stepFalter(night, dt, C, events) {
    const F = C.scare.falter;
    const f = night.falter;
    f.age += dt;
    const gap = gapAt(f.gaps, f.age);
    if (gap !== f.gap) {
        f.gap = gap;
        night.torch = gap < 0;
        if (gap >= 0) {
            for (const figure of night.figures) {
                if (figure.state === 'coming' && f.ids.includes(figure.id)) setRunning(figure, F.steps, F.pace, C.scare.rush.stop);
            }
        } else {
            askFlash(night.governor, night.time, 'visitor', C.comfort);
        }
        events.push({ type: 'flicker', off: gap >= 0 });
    }
    if (gap < 0 && f.age >= f.gaps[f.gaps.length - 1].till) {
        night.falter = null;
        events.push({ type: 'steady' });
    }
}

/** The one of them nearest the seat that could run for it: coming, and
 *  not a caller. Null with nobody. */
function nearestComing(night) {
    let found = null;
    for (const figure of night.figures) {
        if (figure.state !== 'coming' || figure.kind === 'caller') continue;
        if (!found || rangeOf(figure) < rangeOf(found)) found = figure;
    }
    return found;
}

/**
 * THREE QUICK KNOCKS. Whether the piece began: not in a night's first
 * seconds. They come from the one that will run, if one is near enough to
 * get there in the dark, and otherwise from where one will be brought on.
 */
function beginBlackout(night, C, events) {
    const B = C.scare.blackout;
    // (A night that is this piece and nothing else, on a local address,
    // does not wait for it.)
    if (night.darkTime < B.after && night.only !== 'blackout') return false;
    const rng = night.scareRng;
    const near = nearestComing(night);
    const runner = near && rangeOf(near) <= B.from[1] + 2 ? near : null;
    const bearing = runner ? bearingOf(runner.x, runner.z) : (rng() * 2 - 1) * Math.PI;
    const range = runner ? rangeOf(runner) : B.from[1];
    night.blackout = { age: 0, phase: 'warn', id: runner ? runner.id : null, stop: within(B.stop, rng) };
    events.push({ type: 'raps', at: [Math.sin(bearing) * range, C.arc.knock.height, -Math.cos(bearing) * range] });
    return true;
}

/**
 * Every light out, one step on. After the warning the fire and the
 * flashlight are both dark, and one of them runs: the one that knocked, or,
 * with nobody near, the next of the night, brought on close (nothing is
 * lit, so anywhere it can stand is dark). Then the flashlight is back, at
 * once, and the fire over a moment.
 */
function stepBlackout(night, view, dt, C, woods, events) {
    const B = C.scare.blackout;
    const b = night.blackout;
    b.age += dt;
    if (b.phase === 'warn' && b.age >= B.warn) {
        b.phase = 'dark';
        night.torch = false;
        night.snuff = 1;
        events.push({ type: 'blackout' });
        let runner = night.figures.find((figure) => figure.id === b.id && figure.state === 'coming') || null;
        if (!runner) {
            // Whoever is due soonest comes now, from close by.
            let next = null;
            for (const figure of night.figures) {
                if (figure.state === 'waiting' && figure.kind !== 'caller' && (!next || figure.at < next.at)) next = figure;
            }
            const lit = lightFrom(lightState(night, view, C), C);
            const now = {
                time: night.darkTime, stepEvery: stepEveryAt(night, C), rng: night.rng, runners: 0
            };
            const spot = next ? arrivalFor(next, night.figures, C, woods, night.scareRng,
                (at) => figureLightWith(at, lit, C, woods), (level) => !held(level, C), B.from) : null;
            if (spot) {
                for (const event of comeFrom(next, spot, now, C)) events.push(event);
                runner = next;
            }
        }
        if (runner) {
            runner.rushed = true;
            setRunning(runner, Infinity, B.pace, b.stop, B.pace);
        }
    } else if (b.phase === 'dark' && b.age >= B.warn + B.dark) {
        b.phase = 'rise';
        night.torch = true;
        askFlash(night.governor, night.time, 'visitor', C.comfort);
        events.push({ type: 'relit' });
    }
    if (b.phase === 'rise') {
        night.snuff = Math.max(0, 1 - (b.age - B.warn - B.dark) / B.rise);
        if (night.snuff <= 0) night.blackout = null;
    }
}

/**
 * The woods gone quiet, one step on. Their sound falls away, and for as
 * long as it is gone nobody makes one: not a step, not a knock. Then ONE
 * KNOCK, right behind wherever the visitor is looking. It is a knock like
 * any other, so the fire is drawn down and every one of them is set
 * stepping. And the woods come back.
 */
function stepSilence(night, input, dt, C, events) {
    const Q = C.scare.silence;
    const h = night.hushed;
    h.age += dt;
    if (!h.knocked) {
        night.stillness = Math.min(1, h.age / Q.fall);
        night.holdTill = Math.max(night.holdTill, night.darkTime + dt * 2);
        if (h.age < Q.fall + h.quiet) return;
        h.knocked = true;
        h.age = 0;
        const bearing = input.yaw + Math.PI;
        events.push({ type: 'slam', at: [Math.sin(bearing) * Q.behind, Q.height, -Math.cos(bearing) * Q.behind] });
        if (C.play && C.play.calls) {
            drawFire(night, C);
            stir(night.figures, null, true, night.rng, C.watch.caller);
        }
        return;
    }
    night.stillness = Math.max(0, 1 - h.age / Q.lift);
    if (night.stillness <= 0) night.hushed = null;
}

/**
 * The tent being shaken, one step on. A visitor who turns to it has taken
 * the light off everything else, and when the shaking stops each of them
 * that is free runs a few steps. One who does not look has lost nothing.
 */
function stepLure(night, input, dt, C, woods, events) {
    const U = C.scare.lure;
    const R = C.scare.rush;
    const u = night.lure;
    const tent = woods ? woods.tent : null;
    if (!tent) {
        night.lure = null;
        return;
    }
    u.age += dt;
    if (u.left < U.shakes && turnBetween(input.yaw, bearingOf(tent.x, tent.z)) < U.looked) u.looked = true;
    if (u.left > 0 && u.age >= u.nextAt) {
        u.left -= 1;
        u.nextAt = u.age + within(U.every, night.scareRng);
        if (u.left === 0) u.doneAt = u.age + U.shake;
        events.push({ type: 'shake', at: [tent.x, U.height, tent.z] });
    }
    if (u.age < u.doneAt) return;
    night.lure = null;
    if (!u.looked) return;
    let told = false;
    for (const figure of night.figures) {
        if (figure.state !== 'coming' || figure.kind === 'caller' || figure.held || figure.run > 0) continue;
        setRunning(figure, U.steps, R.pace, R.stop, R.windup);
        if (!told) events.push({ type: 'rush', id: figure.id, kind: figure.kind, at: [figure.x, C.figure.points.shoulder * figure.size, figure.z] });
        told = true;
    }
}

/**
 * The night's pieces, one step on: whichever is under way, and then, with
 * none, whatever has come due. NOTHING BEGINS UNDER A FLARE, where it would
 * not be seen, or in the gray before morning.
 */
function stepScares(night, input, view, dt, C, woods, events) {
    const P = C.play || {};
    const SC = C.scare;
    if (!SC) return;
    if (!night.deck) {
        if (night.only) night.deck = [{ kind: night.only, at: night.darkFrom + SC.deck.only }];
        else night.deck = P.pieces ? createDeck(night.seed, levelOf(C, night.level), C.arc, SC, night.darkFrom) : [];
    }
    if (night.falter) stepFalter(night, dt, C, events);
    if (night.blackout) stepBlackout(night, view, dt, C, woods, events);
    if (night.hushed) stepSilence(night, input, dt, C, events);
    if (night.lure) stepLure(night, input, dt, C, woods, events);
    if (night.falter || night.blackout || night.hushed || night.lure || night.flare || night.dawn > 0) return;
    const t = night.darkTime;
    const rng = night.scareRng;
    // THE FIRST TIME ONE IS FOUND, and a flashlight that has been damaged.
    if (P.falter && (!night.opened || (night.cracked && t >= night.crackAt)) && beginFalter(night, input, C, events)) {
        if (night.opened) night.crackAt = t + within(SC.grab.cracked, rng);
        night.opened = true;
        return;
    }
    const next = night.deck[0];
    if (!next || t < next.at) return;
    let began = false;
    if (next.kind === 'falter') {
        began = Boolean(P.falter) && beginFalter(night, input, C, events);
    } else if (next.kind === 'blackout') {
        began = beginBlackout(night, C, events);
    } else if (next.kind === 'silence') {
        night.hushed = { age: 0, quiet: within(SC.silence.quiet, rng), knocked: false };
        events.push({ type: 'hush' });
        began = true;
    } else if (next.kind === 'lure') {
        night.lure = { age: 0, left: SC.lure.shakes, nextAt: 0, looked: false, doneAt: Infinity };
        began = true;
    }
    // One that cannot begin waits, and after its patience is let go.
    if (began || t > next.at + SC.falter.patience) night.deck.shift();
}

/** One of them has hold of the visitor, and it is not the end. Whatever
 *  piece was under way is over, and the night stops until it is thrown
 *  off (`stepGrab`): what is seen and heard meanwhile is main.js's, staged
 *  as the loss is (finale.js `faceAt`). */
function beginGrab(night, event) {
    night.grabs -= 1;
    night.grab = { id: event.id, at: event.at, age: 0 };
    night.falter = null;
    night.blackout = null;
    night.hushed = null;
    night.lure = null;
    night.snuff = 0;
    night.stillness = 0;
    night.torch = true;
}

/**
 * A grab, one step on, and nothing else in the night moves while it lasts.
 * When it is over the one that had hold is gone, in the dark, and the rest
 * are driven back as a flare drives them. WHAT IT COST: some of the fire,
 * which is scattered, and the flashlight, which falters from now on.
 */
function stepGrab(night, dt, C, events) {
    const G = C.scare.grab;
    night.grab.age += dt;
    if (night.grab.age < C.ending.face.back) return events;
    const rng = night.scareRng;
    const one = night.figures.find((figure) => figure.id === night.grab.id);
    if (one) leave(one, night.darkTime + within(G.rest, rng));
    const count = driveBack(night.figures);
    if (count) events.push({ type: 'driven', count });
    night.calmTill = night.darkTime + G.calm;
    const fire = night.fire;
    fire.fuel = Math.max(Math.min(fire.fuel, G.least), fire.fuel - G.fuel);
    fire.low = fire.fuel > 0 && fire.fuel < C.fuel.low;
    fire.out = fire.fuel <= 0;
    night.cracked = true;
    night.crackAt = night.darkTime + within(G.cracked, rng);
    night.grab = null;
    events.push({ type: 'freed', left: night.grabs });
    return events;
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
    // WITH ONE OF THEM IN THE VISITOR'S FACE, NOTHING ELSE HAPPENS.
    if (night.grab) return stepGrab(night, dt, C, events);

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
        // The night's pieces, before the light is asked about: a
        // flashlight that has just failed is dark for this very step.
        stepScares(night, input, view, dt, C, woods, events);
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
        // And all of it but the flashlight's.
        const rest = { ...lit, beam: null };
        const SC = C.scare || null;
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
            lull: Boolean(P.lull) && night.darkTime >= night.calmTill,
            stepEvery: stepEveryAt(night, C),
            stopAt: stopAtFor(night, C),
            nerve: C.watch.nerveByAct[night.act],
            // THE FRIGHT. Nobody begins a run of its own while a piece has
            // them running already, under a flare, or in the moment a knock
            // has the fire down: one knock is one step.
            runners: P.rush && SC ? SC.rush.chance : 0,
            rush: P.rush && SC && !night.falter && !night.blackout && !night.flare && !(drawnFor(night, C) > 0) ? SC.rush : null,
            find: SC && (P.rush || P.falter || P.pieces) ? SC.find : null,
            restOn: P.burst ? (spot) => figureLightWith(spot, rest, C, woods) : null,
            grab: Boolean(P.grabs) && night.grabs > 0,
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
            if (event.type === 'grabbed') beginGrab(night, event);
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

/** The one that has hold of the visitor this moment, or null. */
export function grabber(night) {
    return night.grab ? night.figures.find((figure) => figure.id === night.grab.id) || null : null;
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

/** Whether the flashlight is on one of them that is too far off for it to
 *  wear down (config `watch.stare.reach`): held, and no more than held. */
export function farNow(night) {
    return night.figures.some((figure) => figure.state === 'coming' && figure.far);
}

/** How much the insects have thinned, 0 to 1. */
export function hushNow(night, C) {
    return hushOf(nearestOf(night.figures), C.watch);
}

/** Whether any figure is held just now. */
export function anyHeld(night) {
    return night.figures.some((figure) => figure.state !== 'waiting' && figure.held);
}
