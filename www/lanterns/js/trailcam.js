// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * trailcam.js - where to see it from (2026-12-24). PURE.
 *
 * A trail camera is what people strap to a tree to see what goes by at
 * night, and what is on one in the morning has frightened people for as long
 * as there have been any. So the visitor's own last moments are seen by one:
 * it does not move, it sees in the dark, and THEY ARE IN THE PICTURE, with
 * whatever was behind them.
 *
 * WHERE IT IS STRAPPED is looked for (`placeCam`): all the way round where it
 * happened, near and farther, for the place that can see both of them for
 * longest, with nothing in the way, with the two of them side by side and
 * not one behind the other, and the visitor's face to it if it can be. Where
 * there is no such place, `chaseCam` is over the visitor's shoulder.
 */
import { isRoomIn, inCabin } from './cabin.min.js';
import { bearingOf, standable, blocked, turnBetween } from './woods.min.js';
import { DEG, clamp, flat } from './walkground.min.js';
import { ghostAt } from './tape.min.js';

/**
 * `high` is how far up its tree it is, `ranges` how far from them it may be,
 * `round` how finely the way round is looked at, `looks` how many moments of
 * the strip it is judged by, `half` the least and most it takes in to each side,
 * `least` what a place has to be worth to be used at all, and `bright` how far
 * its light holds for each meter they are off.
 */
export const CAM = Object.freeze({
    high: 2.1, ranges: Object.freeze([3, 3.8, 4.8, 6]), indoors: Object.freeze([2.1, 2.5, 2.9, 1.8]), round: 15 * DEG, looks: 8, half: Object.freeze([14 * DEG, 22 * DEG]), least: 0.55, bright: 5.2,
    chase: Object.freeze({ back: 2.6, high: 2.25, aside: 0.55, fov: 62 })
});

const present = (figure) => figure.mode !== 'away';

/** Whoever it is about: the nearest of them as it ends. */
export function subjectOf(strip, at = strip.to) {
    const { figures, me } = ghostAt(strip, at);
    const there = Object.values(figures).filter(present).sort((a, b) => flat(a, me) - flat(b, me));
    return there.length ? there[0].who : null;
}

/** The lens for a camera that takes in `half` to each side of a picture
 *  `aspect` wide for its height: its whole height in degrees. */
export const lensFor = (half, aspect) => clamp(2 * Math.atan(Math.tan(half) / aspect) / DEG, 38, 78);

/** One place it might be, and what it is worth. */
function judge(at, looks, who, woods, aspect) {
    const eye = { x: at.x, y: CAM.high, z: at.z };
    const last = looks[looks.length - 1];
    const it = who ? last.figures[who] : null;
    // It is turned to the middle of the two of them as it ends.
    const bearings = [last.me, ...(it && present(it) ? [it] : [])].map((one) => bearingOf(one.x - at.x, one.z - at.z));
    const apart = bearings.length > 1 ? turnBetween(bearings[1], bearings[0]) : 0;
    const yaw = bearings[0] + apart / 2;
    const half = clamp(Math.abs(apart) / 2 + 8 * DEG, ...CAM.half);
    const sees = (one, y) => {
        if (Math.abs(turnBetween(bearingOf(one.x - at.x, one.z - at.z), yaw)) > half - 2 * DEG) return 0;
        return blocked(eye, { x: one.x, y, z: one.z }, woods) ? 0 : 1;
    };
    // THE END OF IT IS WHAT IT IS FOR, so a place that cannot see that is not
    // one, however well it sees the rest.
    if (!sees(last.me, 1.25) || (it && present(it) && !sees(it, 1.25))) return null;
    let [got, all] = [0, 0];
    looks.forEach(({ me, figures }, i) => {
        // The end of it matters most.
        const weight = 0.3 + (i / (looks.length - 1)) ** 2;
        got += weight * sees(me, 1.25);
        all += weight;
        if (!who || !present(figures[who])) return;
        got += weight * 1.3 * sees(figures[who], 1.25);
        all += weight * 1.3;
    });
    const worth = got / all;
    const far = flat(last.me, at);
    const nearIt = it && present(it) ? flat(it, at) : Infinity;
    if (far < 2 || nearIt < 1.5) return null;
    // Apart in the picture, the visitor's face to it, and neither far off.
    const side = bearings.length > 1 ? clamp((Math.abs(apart) - 3 * DEG) / (9 * DEG), 0, 1) : 0.5;
    const facing = (1 + Math.cos(turnBetween(bearingOf(at.x - last.me.x, at.z - last.me.z), last.me.yaw))) / 2;
    const score = worth + side * 0.35 + facing * 0.25 - Math.max(0, far - 4.5) * 0.05;
    const mean = (far + Math.min(nearIt, far + 4)) / 2;
    // (As bright on them from wherever it is: a camera sees to that.)
    const reach = clamp(far * CAM.bright, 11, 16);
    return { x: at.x, y: CAM.high, z: at.z, reach, yaw, pitch: -Math.atan2(CAM.high - 1.02, mean), half, fov: lensFor(half, aspect), worth, score };
}

/**
 * Where a camera sees `from` to `to` of a strip best, in a picture `aspect`
 * wide for its height: `{ x, y, z, yaw, pitch, fov, reach, who }`, or null where
 * nowhere will do.
 */
export function placeCam(strip, { from = strip.from, to = strip.to, aspect = 9 / 16 } = {}) {
    const { woods } = strip.place;
    const who = subjectOf(strip, to);
    const looks = Array.from({ length: CAM.looks }, (_, i) => ghostAt(strip, from + (to - from) * i / (CAM.looks - 1)));
    const last = looks[looks.length - 1];
    const it = who ? last.figures[who] : null;
    // (Round the two of them, or round the visitor, if it is a way off.)
    const share = it ? Math.min(0.5, 1.6 / Math.max(0.1, flat(it, last.me))) : 0;
    const middle = it ? { x: last.me.x + (it.x - last.me.x) * share, z: last.me.z + (it.z - last.me.z) * share } : last.me;
    let best = null;
    // (In the cabin it is up in a corner, and everything is nearer.)
    const inside = inCabin(last.me.x, last.me.z, woods.cabin);
    const mayBe = (at) => (inside ? isRoomIn(at.x, at.z, woods.cabin, 0.12) : standable(at.x, at.z, woods, 0.45));
    for (const range of inside ? CAM.indoors : CAM.ranges) for (let round = 0; round < Math.PI * 2 - 1e-6; round += CAM.round) {
        const at = { x: middle.x + Math.sin(round) * range, z: middle.z - Math.cos(round) * range };
        if (!mayBe(at)) continue;
        const one = judge(at, looks, who, woods, aspect);
        if (one && one.worth >= CAM.least && (!best || one.score > best.score)) best = one;
    }
    return best ? { ...best, who } : null;
}

/** Over the visitor's shoulder, wherever they go. */
export function chaseCam(ghost) {
    const { me, woods } = ghost;
    const K = CAM.chase;
    const at = (back) => ({
        x: me.x - Math.sin(me.yaw) * back + Math.cos(me.yaw) * K.aside, z: me.z + Math.cos(me.yaw) * back + Math.sin(me.yaw) * K.aside
    });
    let back = K.back;
    // Nearer, if there is a tree in the way.
    while (back > 1.1 && blocked({ ...at(back), y: K.high }, { x: me.x, y: 1.5, z: me.z }, woods)) back -= 0.25;
    return { ...at(back), y: K.high, yaw: me.yaw - 0.06, pitch: -0.2, reach: 12, fov: K.fov, who: null };
}
