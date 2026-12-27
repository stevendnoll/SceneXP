// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * walkweather.js - the weather on the walk (2026-12-25). PURE: no three.js
 * and no DOM. walkair.js draws it and walkplay.js is what it sounds like.
 *
 * IT RAINS THE WHOLE WAY OUT, with leaves blowing in it and mist on the
 * ground, and more of all three with every lantern lit (`WALK.sky.legs`).
 * (Steve, 2026-12-25: "Maybe we should have the rain falling and leaves blowing
 * the whole time? Also I think we could use more fog." Each stretch had one
 * thing of its own until then, and the first had none.) The third lantern
 * brings lightning, and the fourth a downpour.
 *
 * NONE OF IT IS ONLY WEATHER, because weather by itself frightens nobody, and
 * nobody hears a rain that does not change:
 *
 *   IT ALL STOPS DEAD WHEN SOMETHING IS CLOSE (`calm`), rain and wind, and
 *   never otherwise. It gets worse first, as that comes, so that there is
 *   something to stop. So WHAT THERE IS TO BE AFRAID OF IS QUIET, and the
 *   rain coming back is being let go of.
 *   HER BREATH IS NEVER UNDER IT. It is the one warning she gives.
 *   IN THE DOWNPOUR IT STOPS FOR NOTHING ELSE, and it covers her steps.
 *   THE MIST IS PARTED BY WHATEVER WALKS IN IT, and stays so for a while.
 *   A FLASH IS LIGHT, so she does not move in one (walk.js).
 *   AND AT THE FIFTH LANTERN IT IS OVER. The way home has no sound in it.
 *
 * THERE IS NO GRAY IN IT. The mist and the rain are only ever as bright as the
 * light on them, so what was black is black, and she is as plain at ten
 * meters as she was.
 */

import { nextGust, gustShare } from './weather.min.js';
import { createGovernor, askFlash } from './comfort.min.js';
import { seeded, blocked } from './woods.min.js';
import { asideOf } from './walkground.min.js';

const between = ([low, high], rng) => low + (high - low) * rng();
const toward = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

/** A breath of wind every so often, which is all the first stretch has. */
export const lightGust = (at) => Math.max(0, Math.sin(at * 0.23) + Math.sin(at * 0.37 + 1) - 0.9) / 1.1;

/**
 * The weather as a walk begins, or is gone on with, `leg` lanterns lit.
 * `wind`, `gust`, `leaves`, `mist`, `cloud` and `rain` are 0 to 1, `blown` how
 * far the wind has carried the air, `clock` how long there has been any
 * weather, and `flash` how bright the lightning is, which is told to it.
 * `wakes` is where something has walked. It has a source of its own, so that
 * nobody stands anywhere else for there being weather.
 */
export function skyOf(leg, W, seed = 1) {
    const L = W.sky.legs[leg];
    const { wind, leaves, mist, cloud } = L;
    const rng = seeded(seed * 31 + leg * 7 + 5077);
    return {
        rng, base: wind, wind, gust: 0, leaves, mist, cloud, rain: L.rain * W.sky.rain.swell[0], blown: 0, clock: 0,
        gusts: { next: nextGust(1, rng, W.sky.gusts) },
        // (`air` is how much of the wind is left, and `calm` how long it is
        // to be gone.)
        air: 1, calm: 0, calmAt: 0, sudden: 0,
        // (`falls` is 'on', 'held' while it is calm, or 'over'.)
        falls: 'none', pour: L.rain, wet: 1, heavy: false, poured: 0,
        flash: 0, bearing: 0, strikeAt: null, struck: 0, governor: createGovernor(),
        wakes: []
    };
}

const isOut = (one) => one.mode !== 'away';
const gapTo = (walk, one) => Math.hypot(one.x - walk.me.x, one.z - walk.me.z);

/** How near the nearest is that is coming, with no light on it. (The one with
 *  no eyes is not, while it is going away.) */
export function closing(walk) {
    let least = Infinity;
    for (const one of Object.values(walk.figures)) {
        if (one.mode !== 'coming' || one.lit || (one.who === 'blind' && one.mind === 'roam')) continue;
        least = Math.min(least, gapTo(walk, one));
    }
    return least;
}

/** Everything stops, all at once, for as long as something is there. */
function stopDead(walk, breath) {
    const { sky, W: { sky: { calm: Q } } } = walk;
    sky.calm = Q.lasts;
    sky.sudden = Q.sudden;
    sky.wet = 0;
    if (breath) sky.air = 0;
    if (sky.falls === 'on') sky.falls = 'held';
    walk.events.push({ type: 'calm', breath });
}

/** The wind: its gusts, and the times it stops. */
function stepWind(walk, L, dt) {
    const { sky, W: { sky: S } } = walk;
    const Q = S.calm;
    const { clock } = sky;
    if (!L.leaves) {
        sky.gust = lightGust(walk.time) * sky.air;
        sky.calm = 0;
    } else {
        const near = closing(walk);
        const ready = sky.calm === 0 && clock >= sky.calmAt && !L.pours && !walk.show;
        const breath = walk.events.some((event) => event.type === 'breath' && event.who === 'her');
        // IT GETS UP FIRST, or there would be nothing to hear stop.
        if (ready && near < Q.rises && near > Q.near && gustShare(sky.gusts.next, clock) === 0) {
            sky.gusts.next = { at: clock, peak: 1, rise: Q.rise, hold: Q.holds, fall: 1.5, ends: clock + Q.rise + Q.holds + 1.5 };
        }
        if (sky.calm === 0 && (breath || (ready && near <= Q.near))) stopDead(walk, breath);
        else if (sky.calm > 0) {
            sky.calm = Math.max(0, sky.calm - dt);
            // (Found, or gone: and not back at once, or it was never still.
            // In the opening there is only the one of them.)
            if (near > Q.near * 1.3 && sky.calm < Q.lasts - Q.least) sky.calm = 0;
            if (breath) sky.calm = Q.lasts;
            // (Nor while there is a breath they have still to look for.)
            if (walk.opening || walk.feint) sky.calm = Math.max(sky.calm, 0.6);
            if (sky.calm === 0) {
                sky.calmAt = clock + Q.again;
                sky.gusts.next = nextGust(clock + 1, sky.rng, S.gusts);
            }
        }
        while (clock >= sky.gusts.next.ends) sky.gusts.next = nextGust(sky.gusts.next.ends, sky.rng, S.gusts);
        const { at } = sky.gusts.next;
        if (sky.calm === 0 && clock >= at && clock - dt < at) walk.events.push({ type: 'gust', alone: near === Infinity });
        sky.gust = gustShare(sky.gusts.next, clock) * sky.air;
    }
    sky.air = sky.calm > 0 ? toward(sky.air, 0, Q.dies, dt) : toward(sky.air, 1, Q.back, dt);
    if (sky.air < 0.004) sky.air = 0;
    sky.wind = sky.base * sky.air;
}

/** The rain: heavier with every lantern, and with every gust, and not there at
 *  all while it is calm. `pour` is how hard it would be raining, and `wet` how
 *  much of that has come back. */
function stepRain(walk, L, dt) {
    const { sky, W: { sky: { rain: R, calm: Q } } } = walk;
    if (!L.rain) {
        // THE FIFTH LANTERN, and it is over. There is no wind after it either.
        if (sky.falls === 'on' || sky.falls === 'held') {
            Object.assign(sky, { falls: 'over', sudden: Q.sudden, air: 0 });
            walk.events.push({ type: 'dry' });
        }
        Object.assign(sky, { pour: 0, rain: 0 });
        return;
    }
    sky.pour = toward(sky.pour, L.rain, R.ease, dt);
    if (sky.calm === 0) {
        sky.wet = Math.min(1, sky.wet + dt / R.rise);
        if (sky.falls !== 'on' && !walk.opening) {
            walk.events.push({ type: 'rain', again: sky.falls === 'held', heavy: Boolean(L.pours) });
            sky.falls = 'on';
            sky.heavy = Boolean(L.pours);
        } else if (L.pours && !sky.heavy && sky.pour > R.heavy) {
            sky.heavy = true;
            walk.events.push({ type: 'rain', again: false, heavy: true });
        }
    }
    // (How long it has come down like that.)
    if (L.pours && sky.calm === 0 && sky.pour > R.heavy) sky.poured += dt;
    sky.rain = Math.min(1, sky.pour * sky.wet * (R.swell[0] + R.swell[1] * sky.gust));
}

/** Whether somebody is out there to be seen by a flash: in the picture, with
 *  nothing in the way, and not in the flashlight's light already. */
export function isInPicture(walk, half) {
    const { me, W, woods, torch } = walk;
    return Object.values(walk.figures).some((one) => {
        if (!isOut(one) || one.lit || gapTo(walk, one) > W.sky.strokes.sees) return false;
        const aside = asideOf(walk, one);
        if (aside > half || (torch.on && aside < W.torch.angle)) return false;
        return !blocked({ x: me.x, y: W.eye, z: me.z }, { x: one.x, y: W.eye - 0.1, z: one.z }, woods);
    });
}

/**
 * A stroke of lightning, if there may be one (comfort.js: never more than so
 * many in a second, whatever asks). `aside` is how far round it falls from
 * where they are looking, and `distance` how far off, in meters. Returns
 * whether it fell.
 */
export function strike(walk, { aside = 0.5, distance = 600 } = {}) {
    const { sky, C, me } = walk;
    if (!askFlash(sky.governor, sky.clock, 'storm', C.comfort)) return false;
    const side = sky.rng() < 0.5 ? -1 : 1;
    sky.struck += 1;
    walk.events.push({ type: 'stroke', bearing: me.yaw + aside * side, side, distance });
    return true;
}

/** THE MOMENT IS CHOSEN, AND WHERE THEY STAND NEVER IS: a stroke that is due
 *  waits a while for there to be somebody to see by it. */
function stepStrokes(walk, L, half) {
    const { sky, W: { sky: { strokes: Q } } } = walk;
    const busy = walk.show || walk.hand || walk.storm || walk.feint || walk.stutter || walk.stir.going || walk.due.some((one) => one.how === 'storm');
    if (!L.strokes || busy) {
        sky.strikeAt = null;
        return;
    }
    if (sky.strikeAt === null) sky.strikeAt = sky.clock + between(Q.first, sky.rng);
    if (sky.clock < sky.strikeAt || !(isInPicture(walk, half) || sky.clock > sky.strikeAt + Q.waits)) return;
    if (strike(walk, { aside: half * (0.3 + 0.5 * sky.rng()), distance: between(Q.distance, sky.rng) })) sky.strikeAt = sky.clock + between(Q.every, sky.rng);
}

/** Where they have walked, for the mist to be parted there. (A new list each
 *  time it changes: the tape keeps the old ones.) */
function stepWakes(walk) {
    const { sky, W: { sky: { wake: Q } } } = walk;
    const old = sky.wakes.length && sky.clock - sky.wakes[0].at > Q.lasts;
    if (old) sky.wakes = sky.wakes.filter((one) => sky.clock - one.at <= Q.lasts);
    if (sky.mist < 0.05) return;
    for (const { who, x, z, mode } of Object.values(walk.figures)) {
        if (mode === 'away' || gapTo(walk, { x, z }) > Q.within) continue;
        if (sky.wakes.some((one) => one.who === who && Math.hypot(one.x - x, one.z - z) < Q.every)) continue;
        sky.wakes = [...sky.wakes, { who, x, z, at: sky.clock }].slice(-Q.most);
    }
}

/**
 * A moment of weather, `dt` seconds on. `flash` is how bright the lightning is
 * as it is drawn, `half` how far to each side the picture goes, and `held`
 * how far everything out there has stopped (walkplay.js), leaves and all.
 */
export function stepSky(walk, { flash = 0, half = 0.6, held = 0 } = {}, dt) {
    const { sky, W: { sky: S } } = walk;
    const L = S.legs[walk.leg];
    const on = dt * (1 - held);
    sky.clock += on;
    sky.flash = flash;
    sky.sudden = Math.max(0, sky.sudden - dt);
    for (const [key, wanted] of [['base', L.wind], ['leaves', L.leaves], ['mist', L.mist], ['cloud', L.cloud]]) sky[key] = toward(sky[key], wanted, S.ease, on);
    stepWind(walk, L, on);
    stepRain(walk, L, on);
    stepStrokes(walk, L, half);
    stepWakes(walk);
    sky.blown += sky.gust * on * S.speed;
}
