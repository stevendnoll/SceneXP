// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * shapes.js - SOMEBODY OUT IN THE FOG (2026-12-26). PURE: no three.js and no
 * DOM. shapeview.js draws them.
 *
 * Steve: "What if we added some non-interactive NPC figures in the background?
 * Barely visible through the fog, and they never get too close to the user?"
 *
 * So there are shapes, as black as anybody is out there with no light on them,
 * and as far off as anything can be made out at all. Each has the outline of one
 * of the three, and one of three ways about it (`WAYS`):
 *
 *   stands  it is standing there, and turns as they go by
 *   paces   it goes where they go, as far off as it was, and stops when they do
 *   goes    it has its back to them, and walks off into the fog
 *
 * THEY ARE NEVER ANY NEARER. Walked toward, the fog has had one before it is
 * `gone` meters off, and it does the same with one that a flashlight is held on
 * (`looks`). THAT IS HOW THEY ARE TOLD FROM HER, who is lit by it and stands
 * there: so to look is always right, and what it finds is nobody.
 *
 * NOTHING THEY DO IS ANYTHING TO THE WALK. Nobody is caught by one, held up by
 * one or heard, and a walk with them is the same walk without them. For that they
 * have dice of their own.
 *
 * THERE ARE MORE OF THEM WITH EVERY LANTERN (`most`), and none before the first,
 * which is hers. AND WITH THE FIFTH LANTERN ALL OF THEM ARE GONE: on the way home
 * there are two to be seen, and in the cabin they are counted.
 *
 * And none is where it would be taken for something else. Nobody is in two places:
 * one with the outline of somebody who is really there goes at once. They go for
 * anything that is being shown (stir.js `isShown`), they go with the flashlight,
 * and no more of them come while there is somebody near.
 */

import { flat, asideOf, clamp, lightsOf, moved, wayRound } from './walkground.min.js';
import { isThere, gapOf } from './walkers.min.js';
import { isShown } from './stir.min.js';
import { seeded, pointAt, bearingOf, standable, blocked } from './woods.min.js';

const WHO = ['her', 'smile', 'blind'];
const spread = ({ random }, [low, high]) => low + (high - low) * random();

/** Nobody yet. `wait` is how long until there may be another. */
export const shapesOf = (seed = 1, from = 0, W = null) => ({
    list: [], wait: W ? W.shapes.after : 0, last: null, count: 0, random: seeded(seed * 7919 + from * 104729 + 5)
});

/** How much of one there is to see from `eye`, 0 to 1, for how near it is: none
 *  of it at all by `gone` meters. (The fog does the rest.) */
export const shownFrom = (one, eye, { keep, gone }) => clamp((flat(one, eye) - gone) / (keep - gone), 0, 1);

/** Toward somewhere, round the trees. */
function walks(walk, one, way, speed, dt) {
    one.speed += (speed - one.speed) * (1 - Math.exp(-walk.W.shapes.ease * dt));
    if (one.speed < 0.05) return;
    const before = { x: one.x, z: one.z };
    const { woods, solids, W: { her: { body }, girth } } = walk;
    const round = wayRound(one, way, { body, girth: girth[one.who], woods, solids, side: one.side });
    one.side = round.side;
    const at = moved(one, Math.sin(round.way) * one.speed * dt, -Math.cos(round.way) * one.speed * dt, body, woods, solids);
    Object.assign(one, { x: at.x, z: at.z });
    one.walked += flat(before, one);
}

const WAYS = {
    stands(walk, one) {
        one.yaw = bearingOf(walk.me.x - one.x, walk.me.z - one.z);
    },
    paces(walk, one, dt) {
        const { me, W: { shapes: Q } } = walk;
        const to = { x: me.x + one.off.x - one.x, z: me.z + one.off.z - one.z };
        const left = Math.hypot(to.x, to.z);
        // (IT STOPS WHEN THEY STOP, a moment late.)
        walks(walk, one, bearingOf(to.x, to.z), me.pace > 0.4 && left > 0.05 ? Math.min(Q.pace, me.pace + left) : 0, dt);
        one.yaw = bearingOf(me.x - one.x, me.z - one.z);
    },
    goes(walk, one, dt) {
        const { me, W: { shapes: Q } } = walk;
        // FASTER THAN THEY COME AFTER IT, if it can be, and it is not hurrying.
        const from = bearingOf(one.x - me.x, one.z - me.z);
        const after = Math.max(0, me.vx * Math.sin(from) - me.vz * Math.cos(from));
        walks(walk, one, one.way, Math.min(Q.pace, Math.max(Q.strolls, after + Q.leads)), dt);
        one.yaw = one.way;
    }
};

/** Somewhere for another of them, if there is anywhere, and it is there. */
function begin(walk) {
    const { me, shapes, figures, woods, half, W } = walk;
    const Q = W.shapes;
    const free = WHO.filter((who) => !isThere(figures[who]) && !shapes.list.some((one) => one.who === who) && walk.ready(who));
    const hows = Object.keys(WAYS).filter((how) => how !== shapes.last && (how !== 'paces' || me.pace > 1));
    if (!free.length) return false;
    const who = free[Math.floor(shapes.random() * free.length)];
    const how = hows[Math.floor(shapes.random() * hows.length)];
    // OUT OF THE FLASHLIGHT, AND IN THE PICTURE. (A phone held upright has not
    // the room for both, and there it is at the very edge of the light.)
    const most = half * Q.wide;
    const least = Math.min(W.torch.angle + Q.margin, half * Q.narrow);
    const lights = lightsOf(walk, Q.clear);
    const eye = { x: me.x, y: W.eye, z: me.z };
    for (let i = 0; i < Q.tries; i++) {
        const side = shapes.random() < 0.5 ? -1 : 1;
        const way = me.yaw + side * spread(shapes, [least, most]);
        const off = pointAt(way, spread(shapes, Q.off[how]));
        const at = { x: me.x + off.x, z: me.z + off.z };
        if (Math.hypot(at.x, at.z) > W.me.most || !standable(at.x, at.z, woods, W.girth[who][1])) continue;
        if (lights.some((light) => flat(light, at) < light.radius) || flat(at, walk.goal) < Q.clear) continue;
        if ([...shapes.list, ...Object.values(figures).filter(isThere)].some((one) => flat(one, at) < Q.apart)) continue;
        if ([-0.2, 0.2].some((x) => blocked(eye, { x: at.x + Math.cos(way) * x, y: 1.3, z: at.z + Math.sin(way) * x }, woods))) continue;
        shapes.count += 1;
        shapes.last = how;
        const one = {
            id: shapes.count, who, how, mode: 'walking', ...at, off, way: way + side * spread(shapes, Q.turned), yaw: 0,
            walked: 0, speed: 0, side: 0, time: 0, looked: 0, part: 0, leaves: false, stays: spread(shapes, Q.stays)
        };
        one.yaw = how === 'goes' ? one.way : bearingOf(-off.x, -off.z);
        shapes.list.push(one);
        walk.events.push({ type: 'shape', who, how, x: at.x, z: at.z, gap: flat(at, me) });
        return true;
    }
    return false;
}

/** One of them, a moment on. Returns whether it is still there. */
function lasts(walk, one, dt) {
    const { me, torch, sky, figures, W } = walk;
    const Q = W.shapes;
    one.time += dt;
    WAYS[one.how](walk, one, dt);
    const gap = flat(one, me);
    if (one.part > 0.5 && Math.abs(asideOf(walk, one)) < W.torch.angle * Q.beam) one.looked += dt;
    one.leaves = one.leaves || one.time > one.stays || one.looked > Q.looks || gap < (Q.keep + Q.gone) / 2 || isThere(figures[one.who]) || isShown(walk)
        || lightsOf(walk, 0).some((light) => flat(light, one) < light.radius);
    // (Nobody comes or goes in a flash of lightning, or they would be seen to.)
    if (sky.flash <= W.sky.strokes.holds) one.part = clamp(one.part + (one.leaves ? -dt / Q.fades : dt / Q.comes), 0, 1);
    // THE FLASHLIGHT GOES, AND SO DO THEY: there is nothing to be seen for as
    // long as it takes.
    return torch.on && gap > Q.gone && gap < W.fog && (!one.leaves || one.part > 0);
}

/** A moment of it. */
export function stepShapes(walk, dt) {
    const { shapes, figures, leg, W: { shapes: Q } } = walk;
    const most = Q.most[leg] || 0;
    if (!most) {
        shapes.list = [];
        return;
    }
    shapes.list = shapes.list.filter((one) => lasts(walk, one, dt));
    if (isShown(walk) || !walk.torch.on || walk.sky.flash > 0) return;
    shapes.wait -= dt;
    if (shapes.wait > 0 || shapes.list.length >= most) return;
    // (Whoever is near is all there is to think about.)
    if (walk.legTime < Q.after || Object.values(figures).some((one) => isThere(one) && gapOf(walk, one) < Q.near)) return;
    shapes.wait = begin(walk) ? spread(shapes, Q.every) : 0.4;
}
