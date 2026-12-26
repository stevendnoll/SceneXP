// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * walkweather.js - the weather on the walk (2026-12-25). PURE: no three.js
 * and no DOM. walkair.js draws it and walkplay.js is what it sounds like.
 *
 * Steve: "what else could we do with the world/environment design that would
 * make it scarier? How about adding some fog? Or maybe we add some rain?
 * Maybe have more leaves blowing through the trees?" All of them, and NOT ALL
 * AT ONCE: each stretch of the walk has its own (`WALK.sky.legs`), and there
 * is more of it with every lantern lit.
 *
 *   the first    still, as it was
 *   the second   wind, and leaves in it
 *   the third    and a mist on the ground, no higher than a knee
 *   the fourth   and lightning
 *   the fifth    a downpour
 *   the way home nothing at all, and wet ground (tracks.js)
 *
 * NONE OF IT IS ONLY WEATHER, because weather by itself frightens nobody:
 *
 *   THE WIND DIES WHEN SOMETHING IS CLOSE, all at once, and never otherwise.
 *   A gust gets up first, as it comes, so there is something to stop.
 *   THE MIST IS PARTED BY WHATEVER WALKS IN IT, and stays so for a while.
 *   A FLASH IS LIGHT, so she does not move in one (walk.js).
 *   THE RAIN COVERS THEIR STEPS, and to be fair the visitor's from the one
 *   that listens. AND IT STOPS DEAD WHEN SHE DRAWS HER BREATH, which is the
 *   one warning she gives: it is never what gets anybody caught.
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
    const { wind, leaves, mist, cloud } = W.sky.legs[leg];
    const rng = seeded(seed * 31 + leg * 7 + 5077);
    return {
        rng, base: wind, wind, gust: 0, leaves, mist, cloud, rain: 0, blown: 0, clock: 0,
        gusts: { next: nextGust(1, rng, W.sky.gusts) },
        // (`air` is how much of the wind is left, and `calm` how long it is
        // to be gone.)
        air: 1, calm: 0, calmAt: 0, sudden: 0,
        falls: 'none', rainFor: 0,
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

/** The wind: its gusts, and the one time it stops. */
function stepWind(walk, L, dt) {
    const { sky, W: { sky: S } } = walk;
    const Q = S.calm;
    const { clock } = sky;
    if (!L.leaves) {
        sky.gust = lightGust(walk.time) * sky.air;
    } else {
        const near = closing(walk);
        const ready = sky.calm === 0 && clock >= sky.calmAt && sky.falls !== 'on' && !walk.show;
        // IT GETS UP FIRST, or there would be nothing to hear stop.
        if (ready && near < Q.rises && near > Q.near && gustShare(sky.gusts.next, clock) === 0) {
            sky.gusts.next = { at: clock, peak: 1, rise: Q.rise, hold: Q.holds, fall: 1.5, ends: clock + Q.rise + Q.holds + 1.5 };
        }
        if (ready && near <= Q.near) {
            sky.calm = Q.lasts;
            sky.sudden = Q.sudden;
            walk.events.push({ type: 'calm' });
        } else if (sky.calm > 0) {
            sky.calm = Math.max(0, sky.calm - dt);
            // (Found, or gone: and not back at once, or it was never still.)
            if (near > Q.near * 1.3 && sky.calm < Q.lasts - Q.least) sky.calm = 0;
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

/** The rain: when it comes, and when it stops, which is all at once. */
function stepRain(walk, L, dt) {
    const { sky, me, W: { sky: S } } = walk;
    const R = S.rain;
    if (sky.falls === 'none' && L.rain && !walk.show && Math.hypot(me.x - walk.legFrom.x, me.z - walk.legFrom.z) > R.after) {
        sky.falls = 'on';
        sky.rainFor = 0;
        walk.events.push({ type: 'rain' });
    }
    if (sky.falls !== 'on') return;
    sky.rainFor += dt;
    sky.rain = Math.min(1, sky.rain + dt / R.rise);
    const breath = walk.events.some((event) => event.type === 'breath' && event.who === 'her');
    if (!breath && L.rain && sky.rainFor < R.most) return;
    sky.falls = 'over';
    sky.rain = 0;
    sky.sudden = S.calm.sudden;
    // THERE IS NO WIND AFTER IT EITHER.
    Object.assign(sky, { air: 0, calm: Math.max(sky.calm, R.still) });
    walk.events.push({ type: 'dry', breath });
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
    const busy = walk.show || walk.hand || walk.storm || walk.due.some((one) => one.how === 'storm');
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
