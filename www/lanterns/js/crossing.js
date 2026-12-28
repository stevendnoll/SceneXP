// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * crossing.js - somebody goes by in front of the first lantern (2026-12-26).
 * PURE: no three.js and no DOM.
 *
 * Steve, of the walk as it began: "nothing really happens before the first
 * lantern", and of her standing beside it, "doesn't seem right either".
 *
 * They have woken in the cabin, with the door open and one faint light out in
 * the fog. That is where they have to go, and it is what they are looking at.
 * SO SOMEBODY WALKS ACROSS IT, once, from one side to the other, and is gone,
 * and they still have to go there.
 *
 * SHE IS ONLY A SHAPE ON THE LIGHT. She is past where anything can be seen
 * (fog.js), so before and after there is nothing there: she is not seen to
 * arrive or to go. And she is in the dark, so she keeps her own rule in it.
 */
import { flat, asideOf, clamp } from './walkground.min.js';
import { figureOf, isThere, face, gapOf, stand } from './walkers.min.js';
import { bearingOf, standable, blocked } from './woods.min.js';

/** Where she is, `k` of the way across (-1 to 1). */
const placeOf = ({ middle, across }, k) => ({ x: middle.x + across.x * k, z: middle.z + across.z * k });

/** It begins, if they are awake and looking at the light and it is far enough
 *  off: AS SOON AS THEY SET OFF, or in a moment, for whoever is only standing
 *  there. (She waited for a second to go by, and whoever set off at once never
 *  saw her.) Whoever is already near it has missed it, and nobody else comes
 *  until it is over or missed (walk.js). Returns whether it has begun. */
export function beginCross(walk) {
    const { me, W, W: { cross: Q }, lantern, woods, figures: { her } } = walk;
    if (walk.crossed || walk.cross || walk.leg > 0 || !lantern) return false;
    if (walk.legTime < Q.after && flat(me, walk.legFrom) < Q.sets) return false;
    if (walk.legTime > Q.give || flat(me, lantern) - Q.before < Q.least + 1) {
        walk.crossed = true;
        return false;
    }
    if (!walk.ready('her') || isThere(her) || asideOf(walk, lantern) > Q.view) return false;
    const way = bearingOf(lantern.x - me.x, lantern.z - me.z);
    const eye = { x: me.x, y: W.eye, z: me.z };
    const side = walk.random() < 0.5 ? -1 : 1;
    // (A little nearer or farther, or not quite square across, for there to be
    // no tree in her way, or in front of her in the middle of it. One to the
    // side of the light is only something for her to come out from behind.)
    for (const more of [0, 0.5, -0.4, 1, 1.6, 2.4, 3.2]) for (const skew of [0, 0.35, -0.35]) {
        const off = flat(me, lantern) - Q.before - more;
        if (off < Q.least + 1) continue;
        const cross = {
            time: 0, k: -1, middle: { x: me.x + Math.sin(way) * off, z: me.z - Math.cos(way) * off },
            across: { x: Math.cos(way + skew) * Q.wide * side, z: Math.sin(way + skew) * Q.wide * side }
        };
        const free = [-0.75, -0.6, -0.45, -0.3, -0.15, 0, 0.15, 0.3, 0.45, 0.6, 0.75].every((k) => {
            const at = placeOf(cross, k);
            return standable(at.x, at.z, woods, W.girth.her[1]) && (k !== 0 || !blocked(eye, { ...at, y: 1.2 }, woods));
        });
        if (!free) continue;
        walk.crossed = true;
        walk.cross = cross;
        stand(walk, her, placeOf(cross, -1), 'crossing');
        walk.events.push({ type: 'crossing', who: 'her', x: her.x, z: her.z, gap: gapOf(walk) });
        return true;
    }
    // (Behind a tree from where they are. It keeps until they have moved.)
    return false;
}

/** And on across. Whoever has run at her finds nobody. */
export function stepCross(walk, dt) {
    const { cross, her, W: { cross: Q, her: H } } = walk;
    cross.time += dt;
    const before = { x: her.x, z: her.z };
    cross.k = clamp(cross.time * Q.pace / Q.wide - 1, -1, 1);
    Object.assign(her, placeOf(cross, cross.k));
    her.yaw = bearingOf(cross.across.x, cross.across.z);
    her.walked += flat(before, her);
    // (She turns her head to them, half way.)
    if (Math.abs(cross.k) < 0.14) face(walk, her);
    if (her.walked >= (her.steps + 1) * H.step) her.steps = Math.floor(her.walked / H.step);
    if (cross.k < 1 && gapOf(walk) > Q.least) return;
    walk.cross = null;
    Object.assign(her, figureOf('her'));
    walk.events.push({ type: 'crossed' });
}
