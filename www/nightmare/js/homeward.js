// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * homeward.js - the way home (2026-12-25, and made again 2026-12-26): what
 * happens between the fifth lantern and the last of the game. PURE: no
 * three.js and no DOM.
 *
 * Steve: "getting back to the camp fire after lighting the fifth lantern
 * seemed way too easy and wasn't really scary at all." And of the camp fire,
 * once it was hard to get to: it "doesn't really feel like a safe space at the
 * end." So there is a cabin, with its door open and a fire in it, and THE
 * WHOLE OF THE WAY HOME IS A RUN FOR THAT DOOR:
 *
 *   dark      the lanterns go out, the farthest first, coming their way
 *   behind    the fifth goes, and she is already at their back
 *   run       the flashlight dies for good, a long way from the door, and all
 *             three of them run
 *
 * and in the cabin (`comeHome`):
 *
 *   in        they are over the threshold, and cannot stop
 *   look      there are two of them outside of the door, and not three
 *   shut      the door swings to, and it is quiet, and that is that
 *   back      the third is breathing behind them, IN THE ROOM
 *   face      they turn, and it comes at them, and everything goes black
 *
 * SHE KEEPS TO HER OWN RULE until the light dies. THEN THERE IS ONE RULE AND
 * IT IS THE OTHER WAY ROUND: everything so far has taught a visitor to stop or
 * to turn round, and now that is what loses.
 *
 * ONLY WHOEVER GOES STRAIGHT FOR THE DOOR GETS THERE. (Steve: "only users who
 * sprint as directly as possible to the cabin's door survive.") Whatever they
 * lose in looking round, or in going some other way, stays lost.
 *
 * NONE OF THEM IS KEPT OUT OF ANY LIGHT ANY MORE, and they come as far as the
 * door. NOBODY IS CAUGHT IN THE CABIN: they have won, and it is only the last
 * thing they see.
 */

import { pointAt, bearingOf, standable } from './woods.min.js';
import { DEG, clamp, flat, isBeamed, asideOf } from './walkground.min.js';
import { figureOf, isThere, gapOf, stand, face, go, caught } from './walkers.min.js';

/** The way home, about to begin, `after` so many seconds more. */
export function beginLast(walk, after = 0) {
    walk.last = { part: 'dark', time: -after, left: flat(walk.me, walk.C.home), lost: 0, warned: false, owed: 0, came: false };
}

/** Whether nothing holds any of them any more. */
export const isRun = (walk) => Boolean(walk.last) && walk.last.part === 'run' && walk.phase !== 'home';

function turnTo(last, part) {
    Object.assign(last, { part, time: 0, warned: false });
}

/** The first of some places, each `[aside, range]` from a bearing, with room
 *  to stand in it, or null. */
export function roomAt(walk, bearing, tries, margin = 0.3) {
    const { me, woods, W } = walk;
    for (const [aside, range] of tries) {
        const spot = pointAt(bearing + aside, range);
        const at = { x: me.x + spot.x, z: me.z + spot.z };
        if (Math.hypot(at.x, at.z) > W.me.most || !standable(at.x, at.z, woods, margin)) continue;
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
     *  she is gone (walkers.js `giveOut`). Walked away from, she follows. AND
     *  THEN THE LIGHT DIES FOR GOOD, a long way from the door: or for somebody
     *  who is not going there, wherever they are. */
    behind(walk) {
        const { last, falter, C, me, W } = walk;
        const left = flat(me, C.home);
        if (!last.warned && (falter.left > 0 || (left > W.last.dies && last.time < W.last.waits))) return;
        if (fails(walk, Infinity)) loose(walk);
    },
    run
};

/** THE LIGHT IS DEAD AND THEY ARE ALL AT THEIR BACK. */
function loose(walk) {
    const { last, figures, C, me, W } = walk;
    const back = bearingOf(me.x - C.home.x, me.z - C.home.z);
    turnTo(last, 'run');
    Object.assign(last, { lost: -W.last.grace, left: flat(me, C.home), owed: 0 });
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
 * THEY RUN. While a visitor is running for the door they are only ever
 * gaining: each is as fast as it has to be to be `keep` meters behind as they
 * get there. EVERY MOMENT THAT IS NOT GOING STRAIGHT FOR IT IS LOST, and it all
 * adds up. Once there is `slack` seconds of that they come at `pace`, which is
 * a good deal faster than anybody runs, and that is the end of it for whoever
 * is not nearly there.
 *
 * IT IS WHERE THEY ARE TRYING TO GO THAT COUNTS, and not how they are getting
 * on: nobody loses anything by a tree that was in their way in the dark. (Nor
 * is a moment's fright the end of anybody: there are `grace` seconds before
 * any of it counts, which is time to turn round.)
 */
function run(walk, dt) {
    const { last, figures, me, C, W } = walk;
    const L = W.last;
    const fast = W.me.pace * W.me.run.pace;
    const left = flat(me, C.home);
    const rate = (last.left - left) / dt;
    last.left = left;
    const meant = left > 0 ? (me.vx * (C.home.x - me.x) + me.vz * (C.home.z - me.z)) / left : 0;
    // (At the doorstep there is no way that is not to it.)
    if (left > 1.2 && meant < L.headway * fast) last.lost += dt;
    const flees = last.lost < L.slack;
    const to = Math.max(0.25, left / fast);
    // (The smile's steps have nothing in between, even now.)
    last.owed += dt;
    const steps = last.owed >= L.every;
    for (const figure of Object.values(figures)) {
        if (figure.mode !== 'running') continue;
        const gap = gapOf(walk, figure);
        // (How near the smile was when it last moved, and not how far they have
        // got since: it was closing on that as well.)
        const near = figure.who === 'smile' ? gap - Math.max(0, rate) * last.owed : gap;
        const pace = flees ? clamp(Math.max(0, rate) + (near - L.keep) / to, 0, L.pace) : L.pace;
        if (figure.who !== 'smile' || steps) {
            const far = pace * (figure.who === 'smile' ? last.owed : dt);
            go(walk, figure, me, Math.min(far, Math.max(0, gap - W.her.touch * 0.9)), { body: W.her.body, stride: L.stride, run: true });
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

// ---- In the cabin -------------------------------------------------------------------

/** THEY HAVE FOLLOWED AS FAR AS THE DOOR, two of them, and there is room for
 *  another in between. The flashlight comes back, to count them by. */
export function comeHome(walk) {
    const { W: { end: E }, me, figures, falter } = walk;
    for (const figure of Object.values(figures)) Object.assign(figure, figureOf(figure.who));
    for (const [who, [x, z]] of Object.entries(E.out)) {
        if (!walk.ready(who)) continue;
        // (They look at whoever is in the room, and not at where they came in.)
        Object.assign(figures[who], figureOf(who), { mode: 'watching', x, z, look: who === 'her' ? 1 : 0, yaw: bearingOf(E.stands.x - x, E.stands.z - z) });
    }
    walk.end = { part: 'in', time: 0, from: { x: me.x, z: me.z }, k: 0 };
    Object.assign(me, { vx: 0, vz: 0, pace: 0 });
    Object.assign(falter, { left: E.relights, gone: false });
    walk.torch.on = false;
}

const next = (end, part) => Object.assign(end, { part, time: 0 });

const ENDS = {
    /** Over the threshold, and a few steps more before they can stop. */
    in(walk) {
        const { end, me, W: { end: E } } = walk;
        const k = clamp(end.time / E.in, 0, 1);
        const part = 1 - (1 - k) ** 2;
        Object.assign(me, { x: end.from.x + (E.stands.x - end.from.x) * part, z: end.from.z + (E.stands.z - end.from.z) * part });
        if (k >= 1) next(end, 'look');
    },
    /** Round they look, and count. Whoever does not is not waited for. */
    look(walk, dt) {
        const { end, figures, torch, W: { end: E } } = walk;
        // (To look at the room between them is to have both in the picture.)
        const met = Object.values(figures).some((figure) => isThere(figure) && asideOf(walk, figure) < 30 * DEG);
        if (met && torch.on) {
            if (walk.watched === 0) walk.events.push({ type: 'watched' });
            walk.watched += dt;
        }
        if (walk.watched < E.counts && end.time < E.waits) return;
        next(end, 'shut');
    },
    /** THE DOOR SHUTS ON THEM, BY ITSELF. It is over. They are safe. */
    shut(walk) {
        const { end, figures, W: { end: E } } = walk;
        const was = walk.door;
        walk.door = clamp(1 - end.time / E.shut, 0, 1);
        if (was > 0 && walk.door === 0) {
            walk.events.push({ type: 'slam' });
            for (const who of Object.keys(E.out)) Object.assign(figures[who], figureOf(who));
        }
        if (end.time < E.shut + E.quiet) return;
        const { blind } = figures;
        if (walk.ready('blind')) {
            // (Light is nothing to it, and neither is a door. IT IS AT THEIR
            // BACK WHICHEVER WAY THAT IS: whoever never turned round is still
            // looking at the fire.)
            const [at] = [E.back, E.door].sort((a, b) => asideOf(walk, b) - asideOf(walk, a));
            stand(walk, blind, at, 'watching');
            blind.look = 2;
            walk.events.push({ type: 'breath', who: 'blind', x: blind.x, z: blind.z, gap: gapOf(walk, blind) });
        }
        next(end, 'back');
        if (!isThere(blind)) end.time = E.most;
    },
    back(walk) {
        const { end, figures: { blind }, W: { end: E } } = walk;
        if (isThere(blind) && asideOf(walk, blind) < E.view) {
            blind.lit = true;
            end.from = { x: blind.x, z: blind.z };
            walk.events.push({ type: 'turned', who: 'blind', x: blind.x, z: blind.z, gap: gapOf(walk, blind) });
            next(end, 'face');
        } else if (end.time >= E.most) over(walk);
    },
    /** AND IT COMES AT THEM, until there is nothing in the picture but its
     *  face. `k` is how far it has got, 1 when it is there, and it creeps on a
     *  little from that (walkplay.js has the picture). */
    face(walk) {
        const { end, me, figures: { blind }, W: { end: E } } = walk;
        const came = clamp(end.time / E.lunge, 0, 1);
        end.k = came + E.creeps * clamp((end.time - E.lunge) / (E.stare - E.lunge), 0, 1);
        const gap = flat(end.from, me);
        const part = came ** 1.6 * (1 - E.near / gap);
        Object.assign(blind, { x: end.from.x + (me.x - end.from.x) * part, z: end.from.z + (me.z - end.from.z) * part });
        if (end.time >= E.stare) over(walk);
    }
};

/** And that is all there is. */
function over(walk) {
    walk.over = true;
    walk.torch.on = false;
    walk.events.push({ type: 'over' });
}

/** In the cabin, with nothing to do but look round. */
export function stepEnd(walk, dt) {
    const { figures: { smile }, end } = walk;
    // (Its eyes are drawn by whatever light is on it.)
    smile.lit = isThere(smile) && isBeamed(walk, smile, walk.W.smile.heed);
    end.time += dt;
    ENDS[end.part](walk, dt);
}
