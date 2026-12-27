// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * stutter.js - THE FLASHLIGHT STUTTERS, AND SHE IS SOMEWHERE ELSE EACH TIME
 * (2026-12-26). PURE: no three.js and no DOM.
 *
 * Steve: "The moments when a visible figure disappears and teleports to a new
 * location are some of the best parts of the game." There was one way of it,
 * a light that failed on her once she had been held in it, and this is another
 * that nobody has to have found her for.
 *
 *   The light goes, for less than a blink, and she is standing in it, far off.
 *   It goes, and she is nearer, on the other side, with her head up.
 *   It goes, and she is right there.
 *   It goes, and it is a while coming back. There is nobody.
 *
 * IT IS HER OWN RULE, AND THE PLAINEST THERE IS OF IT. She does not move while
 * the light is on her, and it is all she does when it is not. She never has
 * anybody by it: the light is what is failing, and they have done nothing
 * wrong. On a stretch of hers she is behind them afterward, and has still to
 * come, and to breathe. On anybody else's she is gone (`real`), and there is
 * no telling which.
 *
 * ONCE A WALK, like her hand (follow.js), and most often on the second stretch,
 * which was the quietest of them. NOTHING HERE FLASHES: it is a light that goes
 * out, four times in about four seconds (WCAG 2.3.1 has three in one).
 */

import { clamp, flat, isLit } from './walkground.min.js';
import { figureOf, isThere, gapOf, stand } from './walkers.min.js';
import { bearingOf } from './woods.min.js';
import { inFront, comeBehind } from './strikes.min.js';

/** Where she can be the `count`th time: in front of them, WHICHEVER WAY THEY
 *  HAVE TURNED BY THEN, and with the light all but on her already. */
function placeFor(walk, count, side) {
    const { me, her, torch, W: { stutter: Q } } = walk;
    const lit = { ...walk, torch: { ...torch, on: true } };
    const may = (at) => isLit(lit, { ...her, ...at, yaw: bearingOf(me.x - at.x, me.z - at.z) });
    return inFront(walk, Q.stands[count], { asides: Q.aside[count].map((aside) => aside * side), may });
}

/** It begins, if this is a moment for it: nobody about, the flashlight on and
 *  held level, with some way still to go, and somewhere for her to be each
 *  time. Returns whether it has. */
export function beginStutter(walk, real) {
    const { me, torch, falter, goal, echo, stir, W } = walk;
    const Q = W.stutter;
    if (walk.stutter || stir.going || echo.left !== null || !torch.on || falter.left > 0 || Object.values(walk.figures).some(isThere) || !walk.ready('her')) return false;
    if (Math.abs(me.pitch) > Q.level || flat(me, goal) < (real ? Q.room : Q.spare) || walk.sky.calm > 0) return false;
    // (One way round or the other. With only one of them tried, it was a tree
    // that decided it for one walk in four.)
    const first = walk.random() < 0.5 ? -1 : 1;
    const side = [first, -first].find((way) => Q.stands.every((_, count) => placeFor(walk, count, way)));
    if (!side) return false;
    walk.stutter = { real, side, part: 'warn', time: 0, count: 0 };
    torch.flick = 0.25;
    walk.events.push({ type: 'sputter' });
    return true;
}

/** And goes on: `warn`, and then `out` and `on` by turns. */
export function stepStutter(walk, dt) {
    const { stutter, falter, torch, her, echo, W } = walk;
    const Q = W.stutter;
    stutter.time += dt;
    const turn = (part) => Object.assign(stutter, { part, time: 0 });
    const goOut = () => {
        Object.assign(her, figureOf('her'));
        Object.assign(falter, { left: Infinity, next: null, warned: false });
        torch.on = false;
        walk.events.push({ type: 'blink', count: stutter.count });
        turn('out');
    };
    if (stutter.part === 'warn') {
        if (stutter.time >= W.falter.warn) goOut();
    } else if (stutter.part === 'on') {
        if (stutter.time < Q.stays[stutter.count]) return;
        stutter.count += 1;
        goOut();
    } else {
        if (stutter.time < Q.out[stutter.count]) return;
        const at = stutter.count < Q.stands.length ? placeFor(walk, stutter.count, stutter.side) : null;
        falter.left = 0;
        Object.assign(torch, { on: true, flick: 1 });
        if (at) {
            stand(walk, her, at, 'shown');
            Object.assign(her, { look: stutter.count, lit: true });
            // (Turned down already for how near she is, or she is only white.)
            torch.share = clamp(((gapOf(walk) - 0.15) / W.dim.far) ** W.dim.curve, W.dim.least, 1);
        }
        walk.events.push({ type: 'blinked', who: 'her', count: stutter.count, there: Boolean(at), ...(at ? { x: at.x, z: at.z, gap: gapOf(walk) } : {}) });
        if (stutter.count < Q.stands.length) {
            turn('on');
            return;
        }
        walk.stutter = null;
        // (It was not one footstep too many that stopped them.)
        echo.walked = 0;
        // (Or as soon as there is room for her to.)
        if (stutter.real && !comeBehind(walk)) walk.due.unshift({ who: 'her', how: 'behind', after: 0 });
    }
}
