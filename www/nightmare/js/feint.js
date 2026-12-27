// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * feint.js - A BREATH, AND NOBODY THERE (2026-12-26). PURE: no three.js and no
 * DOM.
 *
 * She breathes behind somebody and they turn round, and that has always been
 * the end of it: the one warning there is, and it was never once wrong. A
 * warning that is never wrong is a comfort. So now and then the breath is
 * behind them, the rain stops dead for it as it does for hers, they turn, and
 * THERE IS NOBODY. And when they turn back she is standing in front of them.
 * Or she is not, which there is no telling (`sham`).
 *
 * IT IS FAIR. It is never how anybody is caught: there is nobody at the
 * breath, and where she stands is where their light is about to be. She stands
 * there long enough to be turned to (`stands`), and is then under her own
 * rule, with a breath of her own still to draw. WHOEVER DOES NOT TURN ROUND is
 * let off, and she comes up behind them as she would have, and that breath is
 * hers.
 */

import { flat, asideOf, isLit } from './walkground.min.js';
import { isThere, stand } from './walkers.min.js';
import { bearingOf } from './woods.min.js';
import { roomAt, rounds } from './homeward.min.js';
import { inFront } from './strikes.min.js';

/** Where she will be when they turn back: on their way, and SQUARE IN THE
 *  LIGHT. (At the edge of it half of them walked by her, and so they did where
 *  a trunk beside them was in the way of the flashlight and not of the eye.) */
function ahead(walk) {
    const { me, her, goal, torch, W: { feint: Q } } = walk;
    const yaw = bearingOf(goal.x - me.x, goal.z - me.z);
    const turned = { ...walk, me: { ...me, yaw, pitch: 0 }, torch: { ...torch, on: true, sway: null } };
    return inFront(walk, Q.front, { yaw, asides: Q.aside, may: (at) => isLit(turned, { ...her, ...at, yaw: yaw + Math.PI }) });
}

/**
 * It begins, if this is a moment for it: somebody walking on with their
 * flashlight on and nobody about, with some way still to go, somewhere behind
 * them for it to be, and (if she is to be there, `real`) somewhere in front.
 * Returns whether it has.
 */
export function beginFeint(walk, real) {
    const { me, torch, falter, goal, echo, stir, W } = walk;
    const Q = W.feint;
    if (walk.feint || stir.going || echo.left !== null || !torch.on || falter.left > 0 || Object.values(walk.figures).some(isThere) || !walk.ready('her')) return false;
    if (me.pace < Q.pace || flat(me, goal) < Q.room || walk.sky.calm > 0) return false;
    if (asideOf(walk, goal) > Q.on || (real && !ahead(walk))) return false;
    const at = roomAt(walk, me.yaw + Math.PI, rounds([0, 0.25, -0.25, 0.5, -0.5], Q.behind));
    if (!at) return false;
    walk.feint = { real, at, time: 0, met: 0, there: false };
    walk.events.push({ type: 'breath', who: 'her', nobody: true, x: at.x, z: at.z, gap: flat(at, me) });
    return true;
}

/** She is standing there, and it is all of her: she is not only visiting, so
 *  the flashlight fails on her as often as it ever does. */
function standAt(walk, at) {
    const { her, W: { feint: Q } } = walk;
    stand(walk, her, at, 'coming');
    Object.assign(her, { darkFor: -Q.stands, look: 1, seen: 0 });
}

/**
 * And goes on, until they have looked, or have had long enough to. `half` is
 * how far to each side the picture goes.
 *
 * THEN SHE KEEPS IN FRONT OF THEM UNTIL THEY ARE NEARLY ROUND, in the dark and
 * out of the picture. (Nobody stands still to turn round. They come back to it
 * a meter to one side of where they were, and she was at the edge of the
 * light, or past it, for nearly half of them.)
 */
export function stepFeint(walk, { half = 0.6 } = {}, dt) {
    const { feint, her, echo, falter, W } = walk;
    const Q = W.feint;
    const over = () => {
        walk.feint = null;
        // (It was their own step that stopped. There is not one more besides.)
        echo.walked = 0;
    };
    feint.time += dt;
    if (feint.there) {
        if (her.lit || feint.time > Q.waits) {
            over();
            return;
        }
        // (NEVER WHERE THEY COULD SEE HER GO, from there or to there.)
        const hidden = (spot) => asideOf(walk, spot) > half + Q.margin;
        const at = hidden(her) ? ahead(walk) : null;
        if (at && hidden(at)) standAt(walk, at);
        return;
    }
    if (asideOf(walk, feint.at) < Q.view) feint.met += dt;
    if (feint.met < Q.looks && feint.time < Q.waits) return;
    if (feint.real && feint.met < Q.looks) walk.due.unshift({ who: 'her', how: 'behind', after: 0 });
    // THEY ARE LOOKING THE OTHER WAY, and she is where they were going.
    const at = feint.real && feint.met >= Q.looks ? ahead(walk) : null;
    if (!at || asideOf(walk, at) < Q.away || isLit(walk, { ...her, ...at })) {
        over();
        return;
    }
    walk.visit = false;
    standAt(walk, at);
    Object.assign(falter, { next: null, warned: false, flicks: 0, held: 0 });
    Object.assign(feint, { there: true, time: 0 });
}
