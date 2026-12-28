// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * follow.js - what comes up behind a visitor (2026-12-25). PURE: no three.js
 * and no DOM. Two things, and neither is a chase:
 *
 *   echo   ONE FOOTSTEP TOO MANY. They stop walking, and there is one more
 *          step, behind them, a beat after their own last one. Nearly always
 *          there is nobody. Now and then there is, and the step is the same.
 *   hand   HER HAND OVER THE FLASHLIGHT, once a walk. It does not go out.
 *          Fingers close over it from behind, one at a time, and what they
 *          throw on the trees is as tall as the trees are. ON EVERY WALK
 *          (trip.js; Steve, 2026-12-27: "Let's put it back"), and where it is on
 *          a stretch that is not hers she is only visiting.
 *
 * Steve asked what else could make it scarier, 2026-12-25, and said yes to
 * both. They are for what the walk was short of: the quiet stretches, where
 * walking was only walking, and a flashlight that by the third lantern has
 * failed the same way half a dozen times.
 *
 * SHE IS UNDER HER OWN RULE IN BOTH. She only ever comes in the dark behind
 * somebody, a light stops her, and she breathes before she has them. After
 * the hand she is behind them and has still to draw that breath. The step is
 * never made while there is anybody near whose own steps are to be listened
 * for: with the one with no eyes about, a step after theirs MEANS something.
 */

import { clamp, flat, isLit, lightsOf } from './walkground.min.js';
import { figureOf, isThere, gapOf, stand, face } from './walkers.min.js';
import { pointAt } from './woods.min.js';
import { roomAt, rounds } from './homeward.min.js';

const spread = (walk, [low, high]) => low + (high - low) * walk.random();
const others = (walk) => Object.values(walk.figures).filter((one) => one !== walk.her && isThere(one));

/** Whether somewhere is out of the light she keeps out of. */
const inDark = (walk, at) => !lightsOf(walk, walk.W.her.clear).some((light) => flat(at, light) < light.radius);

/** She is here before she was due, or was not due at all and is only
 *  visiting (walkers.js `giveOut`). Her hand is still to come either way, and
 *  so is a breath that is nobody's. */
export function early(walk) {
    const mine = walk.due.findIndex((one) => one.who === 'her' && !['hand', 'reach', 'sham', 'glimpse'].includes(one.how));
    walk.visit = walk.visit || (mine < 0 && !isThere(walk.her));
    if (mine >= 0) walk.due.splice(mine, 1);
}

// ---- One footstep too many --------------------------------------------------------------

/** Nothing heard yet. `walked` is how long they have been walking without a
 *  stop, `left` the beat until the step or null, and `real` how many of them
 *  were hers. Whoever has `echoed` on an earlier try has had the one that is
 *  nobody. */
export const echoOf = (echoed = false) => ({ walked: 0, left: null, count: echoed ? 1 : 0, real: 0, next: 0 });

/** Whether a step out there would only be itself. */
function isAlone(walk) {
    const Q = walk.W.echo;
    return !isThere(walk.her) && others(walk).every((one) => gapOf(walk, one) > Q.clear[one.who]);
}

/** The visitor has been walking (`going`), or has not, for `dt` more. */
export function stepEcho(walk, going, dt) {
    const { echo, me, her, W } = walk;
    const Q = W.echo;
    if (going) {
        echo.walked += dt;
        // (Off again before it came: it is their own step they hear.)
        echo.left = null;
        return;
    }
    if (echo.walked > 0) {
        const long = echo.walked >= Q.after;
        echo.walked = 0;
        if (long && echo.count < Q.most && walk.time >= echo.next && isAlone(walk) && (echo.count === 0 || walk.random() < Q.chance)) echo.left = spread(walk, Q.beat);
    }
    if (echo.left === null) return;
    echo.left -= dt;
    if (echo.left > 0) return;
    echo.left = null;
    const at = isAlone(walk) ? roomAt(walk, me.yaw + Math.PI, rounds([0, 0.25, -0.25, 0.5, -0.5], Q.behind)) : null;
    if (!at) return;
    echo.count += 1;
    echo.next = walk.time + Q.apart;
    // THE FIRST IS NOBODY, and one of the next two is not. There is no
    // telling which from the sound of it. (Not with somebody else still to
    // come on this leg, who may be being met for the first time.)
    const could = walk.leg > 0 && walk.due.every((one) => one.who === 'her') && walk.ready('her') && others(walk).length < 2 && inDark(walk, at) && !isLit(walk, { ...her, ...at });
    const hers = could && echo.real < Q.real && echo.count > 1 && (walk.random() < 0.7 || (echo.real === 0 && echo.count > 2));
    if (hers) {
        echo.real += 1;
        early(walk);
        stand(walk, her, at, 'coming');
        // (She stands where that step was, long enough to be turned to.)
        Object.assign(her, { darkFor: -Q.stands, look: 1, seen: 0 });
        Object.assign(walk.falter, { next: null, warned: false, flicks: 0, held: 0, used: Math.min(walk.falter.used, W.falter.times - 1) });
    }
    walk.events.push({ type: 'echo', who: hers ? 'her' : null, x: at.x, z: at.z, gap: flat(at, me) });
}

// ---- Her hand ------------------------------------------------------------------------------

/** Where she is while she does it: at their back, wherever that is now. */
function atBack(walk) {
    const { me, her, W } = walk;
    const spot = pointAt(me.yaw + Math.PI, W.hand.back);
    const at = { x: me.x + spot.x, z: me.z + spot.z };
    her.walked += isThere(her) ? flat(her, at) : 0;
    Object.assign(her, at);
    face(walk, her);
}

/**
 * It begins, if this is a moment for it: a flashlight that is on, with
 * nobody else about, somebody walking, dark at their back, and far enough to
 * the nearest thing in front of them for a shadow to be seen on something.
 * Returns whether it has.
 */
export function beginHand(walk, real = true) {
    const { me, her, torch, falter, W } = walk;
    const H = W.hand;
    if (walk.hand || !torch.on || falter.left > 0 || isThere(her) || others(walk).length || !walk.ready('her')) return false;
    if (me.pace < H.pace || torch.share < H.room || !inDark(walk, me)) return false;
    Object.assign(her, figureOf('her'), { mode: 'reaching', x: me.x, z: me.z, look: 1 });
    atBack(walk);
    her.walked = 0;
    walk.hand = { time: 0, k: 0, fingers: 0, yaw: me.yaw };
    // (Not her stretch: she is gone with the light the first time it fails on
    // her, and whoever's it is waits until then.)
    if (!real) walk.visit = walk.tail = true;
    walk.events.push({ type: 'hand', who: 'her', x: her.x, z: her.z, gap: gapOf(walk) });
    return true;
}

/** She lets go, and is a step or two behind them. */
function letGo(walk) {
    const { me, her, W } = walk;
    walk.hand = null;
    const at = roomAt(walk, me.yaw + Math.PI, rounds([0, 0.2, -0.2, 0.45, -0.45, 0.75, -0.75], W.hand.behind));
    if (!at || !inDark(walk, at)) {
        Object.assign(her, figureOf('her'));
        walk.visit = false;
        return;
    }
    stand(walk, her, at, 'coming');
    // SHE IS HEARD AS THE LIGHT COMES BACK. (Given a moment first, she was
    // out of reach of somebody walking, and they had four seconds of thinking
    // it was over.)
    Object.assign(her, { darkFor: W.her.grace, seen: 0, look: 1 });
}

/** And goes on: a finger at a time, and then all the light there was. */
export function stepHand(walk, dt) {
    const { hand, me, torch, falter, W } = walk;
    const H = W.hand;
    if (hand.k >= 1) {
        // (Dark, with her at their back, until the flashlight is let go of.)
        if (falter.left === 0) letGo(walk);
        else atBack(walk);
        return;
    }
    hand.time += dt;
    // WHOEVER TURNS ROUND ON HER IS TOO LATE: it shuts at once.
    const turned = Math.abs(Math.atan2(Math.sin(me.yaw - hand.yaw), Math.cos(me.yaw - hand.yaw)));
    if (turned > H.turn) hand.time = H.close;
    hand.k = clamp(hand.time / H.close, 0, 1);
    torch.cover = hand.k;
    while (hand.fingers < H.lands.length && hand.k >= H.lands[hand.fingers]) {
        hand.fingers += 1;
        walk.events.push({ type: 'finger', count: hand.fingers });
    }
    atBack(walk);
    if (hand.k < 1) return;
    torch.cover = 0;
    torch.on = false;
    Object.assign(falter, { left: H.out, next: null, warned: false, hand: true });
    walk.events.push({ type: 'covered' });
}
