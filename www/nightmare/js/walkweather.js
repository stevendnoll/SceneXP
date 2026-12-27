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
 * IT NEVER STOPS, FOR ANYBODY. (Steve, 2026-12-27: "Let's not have the rain
 * stop, let's just keep the storm going", and "Let's not have the game go
 * silent, let's just keep it rainy and windy throughout." For two days all of it
 * stopped dead whenever something was close, and for her breath, and once in a
 * while so did every other sound there was.) It goes on past the fifth lantern
 * and in the cabin, and after they have been caught (`stepAfter`, walk.js).
 *
 * AND STILL NONE OF IT IS ONLY WEATHER, because weather by itself frightens
 * nobody, and nobody hears a rain that does not change:
 *
 *   A GUST GETS UP AS SOMETHING COMES NEAR (`comes`), and the rain with it.
 *   HER BREATH IS LOUDER THE HARDER IT RAINS (weathervoices.js `OVER`). It is the
 *   one warning she gives.
 *   THE DOWNPOUR COVERS HER STEPS.
 *   THE MIST IS PARTED BY WHATEVER WALKS IN IT, and stays so for a while.
 *   A FLASH IS LIGHT, so she does not move in one (walk.js). And there is no
 *   lightning once the cabin's door is on its way shut, for what is in there
 *   with them to be heard.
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
        rng, wind, gust: 0, leaves, mist, cloud, rain: L.rain * W.sky.rain.swell[0], blown: 0, clock: 0,
        // (`comesAt` is when one may get up for somebody again.)
        gusts: { next: nextGust(1, rng, W.sky.gusts) }, comesAt: 0,
        // (`falls` is whether it has been said that it rains, and `poured` how
        // long it has come down as hard as it can.)
        falls: false, pour: L.rain, heavy: false, poured: 0,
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

/** The wind, and its gusts: some of them for nothing, and one for whoever is
 *  coming. */
function stepWind(walk, L, dt) {
    const { sky, W: { sky: S } } = walk;
    const Q = S.comes;
    const { clock } = sky;
    const near = closing(walk);
    // (Not in the downpour, which has no more to give, nor over what a lantern
    // is showing them.)
    if (clock >= sky.comesAt && !L.pours && !walk.show && near < Q.from && near > Q.to && gustShare(sky.gusts.next, clock) === 0) {
        sky.gusts.next = { at: clock, peak: 1, rise: Q.rise, hold: Q.holds, fall: Q.falls, ends: clock + Q.rise + Q.holds + Q.falls };
        sky.comesAt = clock + Q.again;
    }
    while (clock >= sky.gusts.next.ends) sky.gusts.next = nextGust(sky.gusts.next.ends, sky.rng, S.gusts);
    const { at } = sky.gusts.next;
    if (clock >= at && clock - dt < at) walk.events.push({ type: 'gust', alone: near === Infinity && !walk.last });
    sky.gust = gustShare(sky.gusts.next, clock);
}

/** The rain: heavier with every lantern, and with every gust. `pour` is how
 *  hard it would be raining with neither. */
function stepRain(walk, L, dt) {
    const { sky, W: { sky: { rain: R } } } = walk;
    sky.pour = toward(sky.pour, L.rain, R.ease, dt);
    if (!sky.falls && !walk.opening) {
        sky.falls = true;
        sky.heavy = Boolean(L.pours);
        walk.events.push({ type: 'rain', heavy: sky.heavy });
    } else if (sky.falls && L.pours && !sky.heavy && sky.pour > R.heavy) {
        sky.heavy = true;
        walk.events.push({ type: 'rain', heavy: true });
    }
    if (L.pours && sky.pour > R.heavy) sky.poured += dt;
    sky.rain = Math.min(1, sky.pour * (R.swell[0] + R.swell[1] * sky.gust));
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
    // (On the run it falls where it is told to, homeward.js.)
    const run = walk.last && walk.last.part === 'run' && walk.phase !== 'home';
    const busy = run || walk.show || walk.hand || walk.storm || walk.feint || walk.stutter || walk.stir.going || walk.due.some((one) => one.how === 'storm');
    // (Nor once the door is on its way shut, for a reason, nor over the card of
    // somebody who has been caught.)
    if (!L.strokes || busy || walk.phase === 'caught' || (walk.end && walk.door < 1)) {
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
 * as it is drawn, and `half` how far to each side the picture goes.
 */
export function stepSky(walk, { flash = 0, half = 0.6 } = {}, dt) {
    const { sky, W: { sky: S } } = walk;
    const L = S.legs[walk.leg];
    sky.clock += dt;
    sky.flash = flash;
    for (const key of ['wind', 'leaves', 'mist', 'cloud']) sky[key] = toward(sky[key], L[key], S.ease, dt);
    stepWind(walk, L, dt);
    stepRain(walk, L, dt);
    stepStrokes(walk, L, half);
    stepWakes(walk);
    sky.blown += sky.gust * dt * S.speed;
}
