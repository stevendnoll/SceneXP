// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * tracks.js - the footprints on the way home (2026-12-25). PURE: no three.js
 * and no DOM.
 *
 * It has rained, and somebody has been over the ground since, with nothing on
 * their feet. THEY CAME THE WAY THE VISITOR CAME, step for step, as far as the
 * fifth lantern. AND THEN THEY WENT ON AHEAD, TO THE FIRE, which is where the
 * visitor is going. The flashlight finds them the moment it is turned for
 * home. They stop in the middle of open ground, and where they stop is where
 * something will be standing (homeward.js `blocked`).
 *
 * WHOSE THEY ARE IS NEVER SAID. At the end there is one of the three missing
 * from the edge of the light, and it is the one with bare feet.
 */

import { pointAt, bearingOf, standable } from './woods.min.js';
import { flat, moved, asideOf } from './walkground.min.js';

/** Where they walked, in short steps: the end of the visitor's own way there
 *  (`trail`), and from it round the trunks to where they stop. */
function wayOf(walk) {
    const { trail, lanterns, C, W, woods } = walk;
    const Q = W.prints;
    const last = lanterns[lanterns.length - 1];
    const fire = C.fire.at;
    const way = trail.slice(-Q.trail).map(({ x, z }) => ({ x, z }));
    const from = pointAt(bearingOf(fire.x - last.x, fire.z - last.z), 0.7);
    let at = { x: last.x + from.x, z: last.z + from.z };
    way.push(at);
    for (let i = 0; i < 400 && flat(at, fire) > Q.stops; i++) {
        const on = bearingOf(fire.x - at.x, fire.z - at.z);
        at = moved(at, Math.sin(on) * 0.15, -Math.cos(on) * 0.15, 0.24, woods, walk.solids);
        way.push(at);
    }
    return way;
}

/** The prints: `[{ x, z, yaw, side }]`, in the order they were made, `side` 1
 *  for the right foot. */
export function printsOf(walk) {
    const { W, woods, random } = walk;
    const Q = W.prints;
    const way = wayOf(walk);
    const prints = [];
    let left = 0;
    let side = 1;
    for (let i = 1; i < way.length; i++) {
        const [a, b] = [way[i - 1], way[i]];
        const long = flat(a, b);
        const yaw = bearingOf(b.x - a.x, b.z - a.z);
        while (left < long) {
            const k = left / long;
            const x = a.x + (b.x - a.x) * k + Math.cos(yaw) * Q.wide * side;
            const z = a.z + (b.z - a.z) * k + Math.sin(yaw) * Q.wide * side;
            if (standable(x, z, woods, 0.02)) prints.push({ x, z, yaw: yaw + side * 0.1 + (random() - 0.5) * 0.12, side });
            side = -side;
            left += Q.stride * (0.94 + 0.12 * random());
        }
        left -= long;
    }
    return prints.slice(-Q.most);
}

/** Whether the flashlight has just come onto them. */
export function stepPrints(walk) {
    const { prints, torch, W } = walk;
    if (!prints || prints.found || !torch.on || walk.show) return;
    if (!prints.list.some((one) => flat(one, walk.me) < W.prints.sees && asideOf(walk, one) < W.torch.angle)) return;
    prints.found = true;
    walk.events.push({ type: 'prints' });
}
