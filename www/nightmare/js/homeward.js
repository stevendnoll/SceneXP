// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * homeward.js - the way home (2026-12-25): what happens between the fifth
 * lantern and the last of the game. PURE: no three.js and no DOM.
 *
 * Steve: "getting back to the camp fire after lighting the fifth lantern
 * seemed way too easy and wasn't really scary at all." It was worse than
 * that. Nobody could come while the lanterns were going out, and by the time
 * they had there was nowhere left to put anybody: WHOEVER WALKED STRAIGHT TO
 * THE FIRE MET NOBODY. So nothing here is left to where there is room:
 *
 *   dark      the lanterns go out, the farthest first, coming their way
 *   behind    the fifth goes, and she is already at their back
 *   blocked   the light fails, and when it is back SOMETHING IS STANDING IN
 *             FRONT OF THE FIRE
 *   run       the flashlight dies for good, and all three of them run
 *
 * and at the fire (`comeHome`):
 *
 *   look      there are two of them where the light ends, and not three
 *   back      the third is breathing behind them
 *   face      they turn, and there it is, and everything goes black
 *
 * SHE AND THE SMILE KEEP TO THEIR OWN RULES until the light dies. THEN THERE
 * IS ONE RULE AND IT IS THE OTHER WAY ROUND: everything so far has taught a
 * visitor to stop or to turn round, and now that is what loses. Whoever
 * keeps walking to the fire gets there, with something at their heels.
 *
 * SHE AND THE SMILE STILL DO NOT COME INTO THE FIRELIGHT. THE ONE WITH NO
 * EYES DOES, because light has never been anything to it. That is who is
 * missing at the end. NOBODY IS CAUGHT AT THE FIRE: they have won, and it is
 * only the last thing they see.
 */

import { pointAt, bearingOf, standable, blocked } from './woods.min.js';
import { DEG, clamp, flat, isBeamed, lightsOf, asideOf } from './walkground.min.js';
import { figureOf, isThere, gapOf, stand, face, go, caught } from './walkers.min.js';

/** The way home, about to begin, `after` so many seconds more. */
export function beginLast(walk, after = 0) {
    walk.last = { part: 'dark', time: -after, left: flat(walk.me, walk.C.fire.at), idle: 0, warned: false, seen: false, owed: 0 };
}

/** Whether nothing holds any of them any more. */
export const isRun = (walk) => Boolean(walk.last) && walk.last.part === 'run' && walk.phase !== 'home';

function turnTo(last, part) {
    Object.assign(last, { part, time: 0, warned: false, seen: false });
}

/** The first of some places, each `[aside, range]` from a bearing, with room
 *  to stand in it, or null. */
export function roomAt(walk, bearing, tries, margin = 0.3) {
    const { me, woods, W, C } = walk;
    for (const [aside, range] of tries) {
        const spot = pointAt(bearing + aside, range);
        const at = { x: me.x + spot.x, z: me.z + spot.z };
        if (Math.hypot(at.x, at.z) > W.me.most || !standable(at.x, at.z, woods, margin) || flat(at, C.fire.at) < 1.1) continue;
        return at;
    }
    return null;
}
export const rounds = (angles, ranges) => ranges.flatMap((range) => angles.map((angle) => [angle, range]));

/** The flashlight sputters and then goes out for `out` seconds. Returns
 *  whether it just has. */
function fails(walk, out) {
    const { last, torch, falter, W } = walk;
    if (!last.warned) {
        last.warned = true;
        last.time = 0;
        torch.flick = 0.25;
        walk.events.push({ type: 'sputter' });
    }
    if (last.time < W.falter.warn) return false;
    falter.left = out;
    falter.next = null;
    torch.on = false;
    return true;
}

/**
 * Where to stand to be IN FRONT OF THE FIRE to somebody who looks at it: on
 * the line to it from WHERE THEY WILL BE WHEN THE LIGHT IS BACK, since they
 * may be walking, and with nothing else on that line.
 */
function before(walk) {
    const { me, C, W, woods, falter } = walk;
    const L = W.last;
    const fire = C.fire.at;
    const eye = { x: me.x + me.vx * falter.left, z: me.z + me.vz * falter.left };
    const back = bearingOf(eye.x - fire.x, eye.z - fire.z);
    const left = flat(eye, fire);
    const clear = (a, b) => !blocked({ x: a.x, y: W.eye, z: a.z }, { x: b.x, y: 1, z: b.z }, woods);
    // On the line first, wherever along it there is room: half a meter to one
    // side, and the fire is still to be seen. For somebody already near it,
    // nearer than it should be is better than nothing there. And for somebody
    // with a tree in the way of the fire, to be seen at all.
    for (const least of [L.clear, 3.5]) for (const need of [2, 1, 0]) for (const aside of [0, 0.01, -0.01, 0.02, -0.02]) for (const off of [0, -0.4, 0.4, -0.8, 0.8, -1.2, 1.2, -1.6, -2]) {
        const out = L.stands + off;
        const spot = pointAt(back + aside, out);
        const at = { x: fire.x + spot.x, z: fire.z + spot.z };
        if (left - out < least || !standable(at.x, at.z, woods, 0.3)) continue;
        if ((need > 0 && !clear(eye, at)) || (need > 1 && !clear(at, fire))) continue;
        return at;
    }
    return null;
}

/** In the dark, the smile is put between them and the fire. */
function blockFire(walk) {
    const { figures: { smile, her }, W, last } = walk;
    // (SHE BREATHES AGAIN BEFORE SHE HAS THEM, for whoever walked on from her.
    // Her last was a good while ago, and now there is this to look at.)
    her.breath = null;
    const at = walk.ready('smile') ? before(walk) : null;
    if (at) {
        stand(walk, smile, at, 'coming');
        // (Walked round, it is not ahead again. There is worse behind.)
        smile.moves = W.smile.moves;
    }
    turnTo(last, 'blocked');
}

const PARTS = {
    /** (walk.js has the lanterns going out. This is what is left of it.) */
    dark(walk) {
        const { last, me, W, figures: { her } } = walk;
        if (last.time < W.last.hush) return;
        const at = walk.ready('her') ? roomAt(walk, me.yaw + Math.PI, rounds([0, 0.2, -0.2, 0.45, -0.45, 0.75, -0.75], W.last.behind)) : null;
        if (at) {
            stand(walk, her, at, 'coming');
            // (She draws that breath at once: whoever is walking is out of
            // her reach by the time she would have.)
            her.darkFor = W.her.grace;
        }
        turnTo(last, 'behind');
        last.came = Boolean(at);
    },
    /** SHE IS AT THEIR BACK, and under her own rule. Met, the light fails and
     *  she is gone (walkers.js `giveOut`). Walked away from, she follows, and
     *  the light fails anyway. */
    behind(walk) {
        const { last, figures: { her }, falter, torch, C, me, W } = walk;
        if (last.came && !isThere(her) && falter.left > 0) {
            blockFire(walk);
            return;
        }
        const left = flat(me, C.fire.at);
        // (Somebody looking at her is left to it, and not all the way home.)
        const met = isThere(her) && her.lit && torch.on && left > W.last.blocks - 4;
        if (!last.warned && (falter.left > 0 || met || left > W.last.blocks)) return;
        if (!fails(walk, W.last.out)) return;
        walk.events.push({ type: 'falter' });
        blockFire(walk);
    },
    /** SOMETHING IS IN FRONT OF THE FIRE, and to look at the fire is to have
     *  a light on it. */
    blocked(walk) {
        const { last, figures: { smile }, torch, falter, C, me, W } = walk;
        if (!last.seen && torch.on && isThere(smile) && asideOf(walk, smile) < 20 * DEG) {
            last.seen = true;
            walk.events.push({ type: 'blocked', who: 'smile', x: smile.x, z: smile.z, gap: gapOf(walk, smile) });
        }
        if (!last.warned && (falter.left > 0 || flat(me, C.fire.at) > W.last.runs)) return;
        if (fails(walk, Infinity)) loose(walk);
    },
    run
};

/** THE LIGHT IS DEAD AND THEY ARE ALL AT THEIR BACK. */
function loose(walk) {
    const { last, figures, C, me, W } = walk;
    const back = bearingOf(me.x - C.fire.at.x, me.z - C.fire.at.z);
    turnTo(last, 'run');
    Object.assign(last, { idle: -W.last.grace, left: flat(me, C.fire.at), owed: 0 });
    for (const [who, [aside, range]] of Object.entries(W.last.from)) {
        const figure = figures[who];
        const slips = [0, 0.15, -0.15, 0.3, -0.3, 0.5, -0.5];
        const at = walk.ready(who) ? roomAt(walk, back + aside, rounds(slips, [range, range + 0.7, range - 0.5, range + 1.4])) : null;
        if (!at) {
            Object.assign(figure, figureOf(who));
            continue;
        }
        stand(walk, figure, at, 'running');
        Object.assign(figure, { look: who === 'smile' ? 1 : 2, heat: 1, mind: 'hunt' });
    }
    walk.events.push({ type: 'dead' });
}

/**
 * THEY RUN. While a visitor is getting nearer the fire they are only ever
 * gaining: each is as fast as it has to be to be `keep` meters behind as
 * they get there. WHOEVER STOPS, OR TURNS ROUND, OR BACKS AWAY FROM THEM is
 * not getting nearer, and after `slack` seconds of that they come `pace`.
 * IT IS WHERE THEY ARE TRYING TO GO THAT COUNTS, and not how they are getting
 * on: somebody with a tree or a tent in their way in the dark is still
 * walking to the fire, and was told that is enough. (Nor is a moment's fright
 * the end of anybody: there are `grace` seconds more before the first of it
 * counts.)
 */
function run(walk, dt) {
    const { last, figures, me, C, W } = walk;
    const L = W.last;
    const left = flat(me, C.fire.at);
    const rate = (last.left - left) / dt;
    last.left = left;
    const meant = left > 0 ? (me.vx * (C.fire.at.x - me.x) + me.vz * (C.fire.at.z - me.z)) / left : 0;
    last.idle = meant > L.headway * W.me.pace ? 0 : last.idle + dt;
    const flees = last.idle < L.slack;
    const to = Math.max(0.25, (left - W.home) / W.me.pace);
    // (Its steps have nothing in between, even now.)
    last.owed += dt;
    const steps = last.owed >= L.every;
    for (const figure of Object.values(figures)) {
        if (figure.mode !== 'running') continue;
        const gap = gapOf(walk, figure);
        const pace = flees ? clamp(Math.max(0, rate) + (gap - L.keep) / to, 0, L.pace) : L.pace;
        const bare = figure.who === 'blind';
        if (figure.who !== 'smile' || steps) {
            const far = pace * (figure.who === 'smile' ? last.owed : dt);
            go(walk, figure, me, Math.min(far, Math.max(0, gap - W.her.touch * 0.9)), { body: W.her.body, stride: L.stride, clear: bare ? null : W.her.clear, run: true });
            face(walk, figure);
        }
        if (gapOf(walk, figure) < W.her.touch) {
            caught(walk, figure);
            return;
        }
    }
    if (steps) last.owed = 0;
}

/** A moment of the way home. */
export function stepLast(walk, dt) {
    walk.last.time += dt;
    PARTS[walk.last.part](walk, dt);
}

// ---- At the fire --------------------------------------------------------------------

/** THEY HAVE FOLLOWED AS FAR AS THE LIGHT GOES, two of them, with room for
 *  another in between. The flashlight comes back, to count them by. */
export function comeHome(walk) {
    const { C, W, me, figures, woods, falter } = walk;
    const fire = C.fire.at;
    const back = bearingOf(me.x - fire.x, me.z - fire.z);
    const [edge] = lightsOf(walk, 0.1);
    for (const figure of Object.values(figures)) Object.assign(figure, figureOf(figure.who));
    for (const [who, aside] of [['her', -W.last.apart], ['smile', W.last.apart]]) {
        for (const [slip, out] of [[0, 0], [0.05, 0], [-0.05, 0], [0, 0.5], [0.08, 0.5], [-0.08, 0.5], [0, 1], [0.1, 1], [-0.1, 1]]) {
            const spot = pointAt(back + aside + slip, edge.radius + out);
            const at = { x: fire.x + spot.x, z: fire.z + spot.z };
            if (!standable(at.x, at.z, woods, 0.25) || !walk.ready(who)) continue;
            stand(walk, figures[who], at, 'watching');
            figures[who].look = who === 'her' ? 1 : 0;
            break;
        }
    }
    Object.assign(me, { vx: 0, vz: 0, pace: 0 });
    Object.assign(falter, { left: W.last.relights, gone: false });
    walk.torch.on = false;
    walk.end = { part: 'look', time: 0 };
}

const ENDS = {
    /** Round they look, and count. Whoever does not is not waited for. */
    look(walk, dt) {
        const { end, figures, torch, W } = walk;
        // (To look at the room between them is to have both in the picture.)
        const met = Object.values(figures).some((figure) => isThere(figure) && asideOf(walk, figure) < 30 * DEG);
        if (met && torch.on) {
            if (walk.watched === 0) walk.events.push({ type: 'watched' });
            walk.watched += dt;
        }
        if (walk.watched < W.last.counts && end.time < W.last.waits) return;
        const { blind } = figures;
        const at = walk.ready('blind') ? roomAt(walk, walk.me.yaw + Math.PI, rounds([0, 0.2, -0.2, 0.4, -0.4, 0.7, -0.7], W.last.back)) : null;
        if (at) {
            // (Light is nothing to it, and neither is a fire.)
            stand(walk, blind, at, 'watching');
            blind.look = 2;
            walk.events.push({ type: 'breath', who: 'blind', x: at.x, z: at.z, gap: gapOf(walk, blind) });
        }
        Object.assign(end, { part: 'back', time: at ? 0 : W.last.most });
    },
    back(walk) {
        const { end, figures: { blind }, W } = walk;
        if (isThere(blind) && asideOf(walk, blind) < W.last.view) {
            blind.lit = true;
            walk.events.push({ type: 'turned', who: 'blind', x: blind.x, z: blind.z, gap: gapOf(walk, blind) });
            Object.assign(end, { part: 'face', time: 0 });
        } else if (end.time >= W.last.most) over(walk);
    },
    face(walk) {
        if (walk.end.time >= walk.W.last.face) over(walk);
    }
};

/** And that is all there is. */
function over(walk) {
    walk.over = true;
    walk.torch.on = false;
    walk.events.push({ type: 'over' });
}

/** At the fire, with nothing to do but look round. */
export function stepEnd(walk, dt) {
    const { figures: { smile }, end } = walk;
    // (Its eyes are drawn by whatever light is on it.)
    smile.lit = isThere(smile) && isBeamed(walk, smile, walk.W.smile.heed);
    end.time += dt;
    ENDS[end.part](walk, dt);
}
