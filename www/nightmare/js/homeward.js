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
 *             three of them run: SHE IS BEHIND, AND THERE IS ONE ON EACH SIDE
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
 * AND THEY SEE IT COMING. (Steve, 2026-12-26: "the problem is that all 3 figures
 * are roughly equal distance behind the user ... have the other 2 figures come in
 * from the left and right sides of the screen? So the user sees the 2 side figures
 * closing in as they race for the cabin door.") The other two are out in front of
 * them, one to each side of the way there (`beside`). THEY STAND, and are seen to.
 * THEN THEY RUN ON AHEAD in the dark, turn round short of the door, AND COME BACK AT
 * WHOEVER IS RUNNING FOR IT, and go by them on both sides, and are behind them
 * with her. (They only kept in front of them before, which was running to the
 * door backwards. Steve: "the figures' movements still don't look right.") With
 * the flashlight dead there is only THE LIGHTNING to see them by, so it is not
 * left to chance here: they are lit up once as they stand there, and once as they
 * come.
 *
 * NONE OF THEM IS KEPT OUT OF ANY LIGHT ANY MORE, and they come as far as the
 * door. NOBODY IS CAUGHT IN THE CABIN: they have won, and it is only the last
 * thing they see.
 */

import { pointAt, bearingOf, standable, blocked } from './woods.min.js';
import { DEG, clamp, mix, flat, isBeamed, asideOf } from './walkground.min.js';
import { figureOf, isThere, gapOf, stand, face, go, caught } from './walkers.min.js';
import { strike } from './walkweather.min.js';

/** The way home, about to begin, `after` so many seconds more. */
export function beginLast(walk, after = 0) {
    walk.last = { part: 'dark', time: -after, left: flat(walk.me, walk.C.home), lost: 0, warned: false, came: false, sides: {}, way: 0, flashes: 0, lit: null, shown: null };
}

/** A turn, the short way round, to either side. */
const around = (turn) => Math.atan2(Math.sin(turn), Math.cos(turn));

/** Whether nothing holds any of them any more. */
export const isRun = (walk) => Boolean(walk.last) && walk.last.part === 'run' && walk.phase !== 'home';

function turnTo(last, part) {
    Object.assign(last, { part, time: 0, warned: false });
}

/** The first of some places, each `[aside, range]` from a bearing, with room
 *  to stand in it, or null. (`seen` if there is to be nothing in front of it.) */
export function roomAt(walk, bearing, tries, margin = 0.3, seen = false) {
    const { me, woods, W } = walk;
    for (const [aside, range] of tries) {
        const spot = pointAt(bearing + aside, range);
        const at = { x: me.x + spot.x, z: me.z + spot.z };
        if (Math.hypot(at.x, at.z) > W.me.most || !standable(at.x, at.z, woods, margin)) continue;
        if (seen && blocked({ x: me.x, y: W.eye, z: me.z }, { ...at, y: 1 }, woods)) continue;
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

/**
 * A PLACE BESIDE THE WAY THEY ARE GOING: `ahead` of them, and to its own `side`
 * of that (-1 or 1), as near as it may be to `aside` of it. IT IS KEPT IN THE
 * PICTURE, which on a phone held upright is most of what there is to do, but it is
 * never so near the way there as to be in it. (Nor in the wall of the cabin.)
 * `sooner` is how much nearer to it they are to have got and still see it there.
 */
export function flankAt(walk, side, ahead, way = bearingOf(walk.C.home.x - walk.me.x, walk.C.home.z - walk.me.z), sooner = 0) {
    const { me, C, W: { last: { flank: S } } } = walk;
    const slope = Math.tan(clamp(walk.half * S.within, 0.12, 0.9));
    const least = mix(S.passes[1], S.passes[0], clamp((ahead - 2) / 2, 0, 1));
    const wide = Math.max(least, Math.min(S.aside, Math.max(0, ahead - sooner) * slope));
    const [on, over] = [pointAt(way, ahead), pointAt(way + Math.PI / 2, side)];
    const at = { x: me.x + on.x + over.x * wide, z: me.z + on.z + over.z * wide };
    if (Math.abs(at.x) < C.camp.cabin.half + S.clear) at.z = Math.min(at.z, C.camp.cabin.front - S.clear);
    return at;
}

/** THE LIGHT IS DEAD. She is at their back, and the other two are in front of
 *  them, one on each side. (Or behind them, for one with no room to be there.) */
function loose(walk) {
    const { last, figures, C, me, W } = walk;
    const { from, flank: S } = W.last;
    const back = bearingOf(me.x - C.home.x, me.z - C.home.z);
    turnTo(last, 'run');
    Object.assign(last, { lost: -W.last.grace, left: flat(me, C.home), sides: {}, way: back + Math.PI, flashes: 0, lit: null, shown: null });
    const hand = walk.random() < 0.5 ? -1 : 1;
    for (const [who, [aside, range]] of Object.entries(from)) {
        const figure = figures[who];
        const side = who === 'her' ? 0 : who === 'smile' ? hand : -hand;
        let at = null;
        if (walk.ready(who) && side) {
            const spot = flankAt(walk, side, S.ahead, undefined, S.sooner);
            const [way, off] = [bearingOf(spot.x - me.x, spot.z - me.z), flat(spot, me)];
            at = roomAt(walk, way, rounds([0, -0.05, 0.05, -0.1, 0.12, 0.18].map((slip) => slip * side), [off, off - 0.8, off + 0.6, off - 1.6]), 0.3, true);
        }
        if (at) last.sides[who] = { side, part: 'stands', pace: 0 };
        else if (walk.ready(who)) at = roomAt(walk, back + aside, rounds([0, 0.15, -0.15, 0.3, -0.3, 0.5, -0.5], [range, range + 0.7, range - 0.5, range + 1.4]));
        if (!at) {
            Object.assign(figure, figureOf(who));
            continue;
        }
        stand(walk, figure, at, 'running');
        // (Its steps are longer from here, and are counted again: hers were not
        // heard until she had gone as far as all of those that she had taken.)
        Object.assign(figure, { look: who === 'smile' ? 1 : 2, heat: 1, mind: 'hunt', steps: Math.floor(figure.walked / W.last.stride) });
    }
    walk.events.push({ type: 'dead', sides: Object.keys(last.sides).length });
}

/** Whether both of them are there to be seen, with no tree in the way. */
function areSeen(walk) {
    const { last, me, woods, figures, W } = walk;
    return Object.keys(last.sides).every((who) => asideOf(walk, figures[who]) < walk.half * 0.95
        && !blocked({ x: me.x, y: W.eye, z: me.z }, { x: figures[who].x, y: 1, z: figures[who].z }, woods));
}

/** The lightning they are seen by: as they set out, and as they are nearly on
 *  them, overhead. It waits a moment for a tree to be out of the way. (And is
 *  asked for again if it may not be yet, comfort.js.) */
function flashes(walk) {
    const { last, W: { last: { flank: S } } } = walk;
    if (last.flashes >= S.flash.length) return;
    const { after, left, distance, waits } = S.flash[last.flashes];
    // (Sooner, if they are about to be out of the picture.)
    const going = Object.entries(last.sides).some(([who, one]) => one.part === 'comes' && asideOf(walk, walk.figures[who]) > walk.half * 0.85);
    if (last.time < after || (last.left > left && !going)) return;
    if (last.lit === null) last.lit = last.time;
    if (!areSeen(walk) && last.time < last.lit + waits) return;
    if (strike(walk, { aside: walk.half * 0.4, distance })) Object.assign(last, { flashes: last.flashes + 1, lit: null, shown: last.shown === null ? last.time : last.shown });
}

/** ONE OF THE TWO BESIDE THEM. It `stands` until it has been seen to, `leads`
 *  them to the door, and `comes` at them from there. Once it is level with them
 *  it is only another one behind them, and has no side any more. */
function beside(walk, figure, dt, left, fast) {
    const { last, me, W: { her, last: L } } = walk;
    const { flank: S } = L;
    const one = last.sides[figure.who];
    const on = pointAt(last.way, 1);
    const ahead = (figure.x - me.x) * on.x + (figure.z - me.z) * on.z;
    if (one.part === 'stands' && (last.shown === null ? last.time > S.stands[1] : last.time - last.shown > S.stands[0])) one.part = 'leads';
    if (one.part !== 'comes' && (left < S.turns || ahead < S.near)) one.part = 'comes';
    if (one.part === 'comes' && ahead < 0.2) {
        delete last.sides[figure.who];
        return;
    }
    let to = null;
    let pace = 0;
    if (one.part === 'leads') {
        // (To be there, and turned round, as they come in sight of the door.)
        to = flankAt(walk, one.side, Math.max(S.near, left - S.short), last.way);
        pace = Math.min(L.pace, flat(to, figure) / Math.max(0.15, (left - S.turns) / fast));
    } else if (one.part === 'comes') {
        // (Along the edge of the picture, and past them.)
        to = flankAt(walk, one.side, Math.max(0, ahead - 1.2), last.way);
        pace = S.pace;
    }
    // (Nobody is running all at once.)
    one.pace += clamp(pace - one.pace, -S.gathers * 1.6 * dt, S.gathers * dt);
    const gap = gapOf(walk, figure);
    if (gap < S.room) go(walk, figure, { x: figure.x * 2 - me.x, z: figure.z * 2 - me.z }, Math.min(L.pace * dt, S.room - gap), { body: her.body, stride: L.stride, run: true });
    else if (to) go(walk, figure, to, Math.min(one.pace * dt, flat(to, figure)), { body: her.body, stride: L.stride, run: true });
    face(walk, figure);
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
 *
 * THE TWO IN FRONT COME IN FROM THE SIDES (`beside`), and until then have nobody:
 * whoever goes straight for the door goes in between them.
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
    // (Beside the way they are going, and not only the way there: and that is
    // not to be thrown about by one step round a tree.)
    const there = bearingOf(C.home.x - me.x, C.home.z - me.z);
    const off = Math.hypot(me.vx, me.vz) > 1 ? around(bearingOf(me.vx, me.vz) - there) : 0;
    last.way += around(there + clamp(off, -L.flank.swerves, L.flank.swerves) - last.way) * (1 - Math.exp(-4 * dt));
    for (const figure of Object.values(figures)) {
        if (figure.mode !== 'running') continue;
        if (flees && last.sides[figure.who]) {
            beside(walk, figure, dt, left, fast);
            continue;
        }
        const gap = gapOf(walk, figure);
        const pace = flees ? clamp(Math.max(0, rate) + (gap - L.keep) / to, 0, L.pace) : L.pace;
        // (THEY ARE AT THEIR HEELS AND NOT ON THEM, for whoever has lost nothing. One
        // that has just gone by is nearer than any that only follow.)
        go(walk, figure, me, Math.min(pace * dt, Math.max(0, gap - (flees ? L.flank.room : W.her.touch * 0.9))), { body: W.her.body, stride: L.stride, run: true });
        face(walk, figure);
        if (gapOf(walk, figure) < W.her.touch) {
            caught(walk, figure);
            return;
        }
    }
    flashes(walk);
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
        next(end, 'dark');
        walk.events.push({ type: 'fireout' });
    },
    /** AND THEN THE FIRE GOES OUT (Steve, 2026-12-26: "what if we had the fire
     *  in the cabin dim, or go out completely? ... The fire going out also nudges
     *  the user to turn around"). The light goes from the wall in front of them,
     *  and there is a moment of there being only the flashlight. It sinks, and
     *  comes up a little, and is gone. */
    dark(walk) {
        const { end, figures, W: { end: E } } = walk;
        const k = clamp(end.time / E.dies, 0, 1);
        walk.fire = k >= 1 ? 0 : (1 - k) ** 1.5 * (1 - 0.45 * Math.sin(k * Math.PI * 3) ** 2);
        if (end.time < E.dies + E.black) return;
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
