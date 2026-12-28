// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * strikes.js - SHE IS IN THE LIGHTNING (2026-12-25): how she comes on the last
 * stretch before the fifth lantern. PURE: no three.js and no DOM.
 *
 * It is pouring, and nothing can be heard. The flashlight fails.
 *
 *   A FLASH, and she is standing in front of them, a long way off.
 *   The flashlight is back, and nobody is there. It fails again.
 *   A FLASH, and she is close.
 *   A FLASH, and she is not there.
 *
 * And the light comes back, and she is behind them. FROM THERE SHE IS UNDER
 * HER OWN RULE: she comes in the dark, a light stops her, and she breathes
 * before she has them, louder than the rain (weathervoices.js `OVER`), which is the
 * first thing they have heard over it in twenty seconds.
 *
 * SHE IS IN FRONT OF THEM AND NOT TO ONE SIDE because the picture on a phone
 * is hardly wider than the flashlight's beam. It is dark, and there is one
 * thing to look at. She cannot have them from there, and nothing about the
 * other one, whose steps matter, is any different meanwhile.
 *
 * ONCE A WALK, like her hand (follow.js). After that she only comes up behind.
 */

import { pointAt, standable, blocked } from './woods.min.js';
import { flat, lightsOf } from './walkground.min.js';
import { figureOf, isThere, gapOf, stand } from './walkers.min.js';
import { roomAt, rounds } from './homeward.min.js';
import { strike } from './walkweather.min.js';

/** Somewhere in front of them she can be seen to be standing, or null. (`yaw`
 *  is which way that is, for somebody who is about to turn to it, and
 *  `asides` how far to each side of it she may be, and `may` whatever else
 *  there is to ask of a place.) */
export function inFront(walk, ranges, { yaw = walk.me.yaw, asides = walk.W.storm.aside, may = () => true } = {}) {
    const { me, woods, W, figures: { smile, blind } } = walk;
    const lights = lightsOf(walk, W.her.clear);
    for (const range of ranges) for (const aside of asides) {
        const way = pointAt(yaw + aside, range);
        const at = { x: me.x + way.x, z: me.z + way.z };
        if (Math.hypot(at.x, at.z) > W.me.most || !standable(at.x, at.z, woods, 0.3)) continue;
        if (lights.some((light) => flat(at, light) < light.radius) || walk.lanterns.some((one) => flat(at, one) < 1.2)) continue;
        if ([smile, blind].some((one) => isThere(one) && flat(one, at) < 1.6)) continue;
        // (All of her, and not a hand past a trunk.)
        const seen = (x, y) => !blocked({ x: me.x, y: W.eye, z: me.z }, { x: at.x + Math.cos(yaw) * x, y, z: at.z + Math.sin(yaw) * x }, woods);
        if (seen(0, 1.5) && seen(0.2, 1.2) && seen(-0.2, 1.2) && may(at)) return at;
    }
    return null;
}

/** It begins, if this is a moment for it: pouring, with the flashlight on and
 *  the other one not after them. Returns whether it has. */
export function beginStorm(walk) {
    const { sky, torch, falter, me, goal, W, figures: { blind, her } } = walk;
    const Q = W.storm;
    if (walk.storm || !sky.falls || sky.poured < Q.wet || walk.stir.going || !torch.on || falter.left > 0) return false;
    if (isThere(her) || !walk.ready('her') || flat(me, goal) < Q.room) return false;
    if (isThere(blind) && (gapOf(walk, blind) < Q.clear || blind.mind === 'hunt')) return false;
    if (!inFront(walk, Q.far) || !inFront(walk, Q.near)) return false;
    walk.storm = { part: 'warn', time: 0, count: 0 };
    torch.flick = 0.25;
    walk.events.push({ type: 'sputter' });
    return true;
}

/** She is behind them, wherever there is room for her. Returns whether there
 *  was any. */
export function comeBehind(walk) {
    const { her, me, W, falter } = walk;
    const at = roomAt(walk, me.yaw + Math.PI, rounds([0, 0.2, -0.2, 0.45, -0.45, 0.75, -0.75], W.storm.behind));
    if (!at || lightsOf(walk, W.her.clear).some((light) => flat(at, light) < light.radius)) return false;
    stand(walk, her, at, 'coming');
    Object.assign(her, { darkFor: W.her.grace, seen: 0, look: 1 });
    Object.assign(falter, { next: null, warned: false, flicks: 0, held: 0, used: Math.min(falter.used, W.falter.times - 1) });
    return true;
}

/** And goes on: `warn`, `dark`, `flash`, `lit`, and the first three again. */
export function stepStorm(walk, dt) {
    const { storm, falter, torch, sky, her, W } = walk;
    const Q = W.storm;
    storm.time += dt;
    const turn = (part) => Object.assign(storm, { part, time: 0 });
    /** The flashlight, back in so many seconds. */
    const relight = (left) => Object.assign(falter, { left, gone: true, storm: storm.count });
    if (storm.part === 'warn') {
        if (storm.time < W.falter.warn) return;
        Object.assign(falter, { left: Infinity, next: null, warned: false });
        torch.on = false;
        walk.events.push({ type: 'falter' });
        turn('dark');
    } else if (storm.part === 'dark') {
        if (storm.time < Q.dark[storm.count] || !strike(walk, { aside: 0.3, distance: Q.distance[storm.count] })) return;
        const at = storm.count < 2 ? inFront(walk, storm.count ? Q.near : Q.far) : null;
        if (at) {
            stand(walk, her, at, 'shown');
            her.look = storm.count ? 2 : 0;
        }
        walk.events.push({ type: 'seen', who: 'her', count: storm.count, there: Boolean(at), ...(at ? { x: at.x, z: at.z, gap: gapOf(walk) } : {}) });
        turn('flash');
    } else if (storm.part === 'flash') {
        // (SHE IS NOT SEEN TO GO: not while there is anything of it left.)
        if (storm.time < Q.shown || (sky.flash > 0.03 && storm.time < Q.most)) return;
        Object.assign(her, figureOf('her'));
        storm.count += 1;
        if (storm.count === 1) {
            relight(Q.back);
            turn('lit');
        } else if (storm.count === 2) turn('dark');
        else {
            relight(Q.back);
            walk.storm = null;
            comeBehind(walk);
        }
    } else if (storm.part === 'lit' && storm.time > Q.back + Q.lit) {
        torch.flick = 0.25;
        walk.events.push({ type: 'sputter' });
        turn('warn');
    }
}
