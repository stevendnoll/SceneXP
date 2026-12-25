// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * opening.js - the first ten seconds (2026-12-25): what happens when a
 * visitor turns on their flashlight for the first time. PURE: no three.js and
 * no DOM.
 *
 * Steve: "we should assume that anyone who stumbles upon the game has found
 * it from social media, with a minimal attention span." They had a card to
 * read, and then half a minute of walking before anything happened. So now
 * THE GAME BEGINS WITH THE THING ITSELF, and says its name afterward, as a
 * film does:
 *
 *   woods    the light comes on, and there is nobody
 *   far      it blinks, and she is standing in it
 *   near     it fails, and she is close
 *   gone     it fails again, and she is not there
 *   behind   she is breathing behind them, and they turn round
 *   face     or do not, and it fails once more, and there she is
 *   title    black, the name of it, and what to do
 *
 * and then they are walking, and the first lantern flares up in front of
 * them. (Steve, 2026-12-25: "a little more refinement". She was there before
 * there was anywhere for her to be, and whoever stood still at the breath had
 * four seconds of nothing.)
 *
 * NOBODY IS CAUGHT IN IT. They have been told no rules yet, and whoever does
 * nothing at all sees the whole of it. It is the one time she does not keep
 * to hers: how near she comes is written here, and not in walkers.js. SHE
 * STILL NEVER MOVES IN THE LIGHT, because that is what it is teaching.
 */

import { pointAt, bearingOf, standable, blocked } from './woods.min.js';
import { WALK, DEG, clamp, isLit, asideOf } from './walkground.min.js';
import { figureOf, gapOf, stand, face, go } from './walkers.min.js';

/**
 * Where a walk begins: among the trees by the first lantern, on the side of
 * it toward the fire, facing a little to one side, with clear ground and a
 * clear sight of her. OF ALL SUCH PLACES, THE ONE THE LANTERN IS HARDEST TO
 * LOSE FROM: whoever has backed away from her, or run at her, is a few steps
 * from here as it begins. Returns `{ x, z, yaw, her }`, and `her` is where
 * she stands.
 */
export function openingSpot(woods, C, lantern, W = WALK) {
    const O = W.opening;
    const from = W.start;
    const place = (at, bearing, out) => {
        const spot = pointAt(bearing, out);
        return { x: at.x + spot.x, z: at.z + spot.z };
    };
    const sees = (me, at, high) => !blocked({ x: me.x, y: W.eye, z: me.z }, { x: at.x, y: high, z: at.z }, woods);
    const seen = (me, at, high, run, wide) => [-1, 0, 1].every((side) => sees(me, { x: at.x + Math.cos(run) * side * wide, z: at.z + Math.sin(run) * side * wide }, high));
    /** How much of the ground about somewhere has the lantern in sight. */
    const openFrom = (me) => {
        let [got, all] = [0, 0];
        for (let out = 1; out <= O.open; out += 1) for (let i = 0; i < 12; i++) {
            all += 1;
            if (sees(place(me, i * 30 * DEG, out), lantern, W.lantern.high)) got += 1;
        }
        return got / all;
    };
    const facing = (me, run) => {
        for (const aside of O.aside) {
            const yaw = run + aside * DEG;
            const clear = [0.2, 0.35, 0.5, 0.7, 0.85, 1].every((k) => {
                const at = place(me, yaw, O.gap * k);
                return standable(at.x, at.z, woods, 0.35);
            });
            const back = place(me, yaw + Math.PI, O.behind);
            const her = place(me, yaw, O.gap);
            if (clear && standable(back.x, back.z, woods, 0.35) && seen(me, her, 1.3, yaw, 0.3)) return { ...me, yaw, her };
        }
        return null;
    };
    const home = bearingOf(from.x - lantern.x, from.z - lantern.z);
    let best = null;
    for (let off = O.off[0]; off <= O.off[1]; off += 0.5) for (let slip = -O.slip; slip <= O.slip; slip += 5) {
        const me = place(lantern, home + slip * DEG, off);
        const run = bearingOf(lantern.x - me.x, lantern.z - me.z);
        if (!standable(me.x, me.z, woods, 0.5) || !seen(me, lantern, W.lantern.high, run, 0.45)) continue;
        const spot = facing(me, run);
        if (!spot) continue;
        const score = openFrom(me) - Math.abs(off - O.best) * 0.015 - Math.abs(slip) * 0.001;
        if (!best || score > best.score) best = { spot, score };
    }
    if (best) return best.spot;
    const run = bearingOf(lantern.x - from.x, lantern.z - from.z);
    return { ...from, yaw: run, her: place(from, run, O.gap) };
}

/** The opening, about to begin: the flashlight off, and nobody there. `her`
 *  is where she will be. */
export function openOn(walk, her) {
    walk.opening = { part: 'woods', time: 0, met: 0, seen: false, warned: false, pace: 0, her };
    walk.falter.left = walk.W.opening.dark;
    walk.torch.on = false;
}

/** On to the next part of it. */
function turnTo(open, part) {
    Object.assign(open, { part, time: 0, met: 0, seen: false, warned: false });
}

/** The light is on her, and is noticed to be. `head` is which one she has. */
function shown(walk, dt) {
    const { opening: open, figures: { her } } = walk;
    her.lit = true;
    if (!open.seen) {
        open.seen = true;
        walk.events.push({ type: 'found', who: 'her', gap: gapOf(walk, her), first: false, x: her.x, z: her.z, shown: true });
    }
    if (asideOf(walk, her) < walk.W.opening.view) open.met += dt;
}

/** The flashlight sputters once she has been seen for `long`, and then goes
 *  out for `out`. Whoever looks somewhere else is waited for, and not for
 *  long. Returns whether it has just gone. */
function fails(walk, long, out) {
    const { opening: open, torch, falter, W } = walk;
    const O = W.opening;
    const left = Math.min(long - open.met, long + O.waits - open.time);
    if (left <= W.falter.warn && !open.warned) {
        open.warned = true;
        torch.flick = 0.25;
        walk.events.push({ type: 'sputter' });
    }
    if (left > 0) return false;
    falter.left = out;
    torch.on = false;
    walk.events.push({ type: 'falter' });
    return true;
}

/** Somewhere behind whoever is looking, with room to stand in it. */
function atTheirBack(walk) {
    const { me, woods, W } = walk;
    const O = W.opening;
    const place = (aside, range) => {
        const spot = pointAt(me.yaw + Math.PI + aside, range);
        return { x: me.x + spot.x, z: me.z + spot.z };
    };
    for (const range of [O.behind, O.behind + 0.5, O.behind - 0.4, O.behind + 1]) for (const aside of [0, 0.25, -0.25, 0.5, -0.5, 0.8, -0.8]) {
        const at = place(aside, range);
        if (standable(at.x, at.z, woods, 0.3)) return at;
    }
    return place(0, O.behind);
}

/** Somewhere in front of whoever is looking, about `range` off, with room
 *  to stand and nothing in the way, or null. */
function inTheirSight(walk, range, slips = [0, 0.3, -0.3, 0.7, 1.2]) {
    const { me, woods, W } = walk;
    for (const slip of slips) for (const aside of [0, 0.08, -0.08, 0.16, -0.16]) {
        const spot = pointAt(me.yaw + aside, range + slip);
        const at = { x: me.x + spot.x, z: me.z + spot.z };
        if (!standable(at.x, at.z, woods, 0.3)) continue;
        if (!blocked({ x: me.x, y: W.eye, z: me.z }, { ...at, y: 1.3 }, woods)) return at;
    }
    return null;
}

/** All of it stops, and it says its name. */
function name(walk) {
    const { opening: open, falter, figures: { her }, W } = walk;
    Object.assign(her, figureOf('her'));
    falter.left = W.opening.title;
    walk.torch.on = false;
    turnTo(open, 'title');
    walk.events.push({ type: 'title' });
}

const PARTS = {
    /** NOBODY, for as long as it takes to see that there is nobody. And one
     *  small light, a way off. */
    woods(walk) {
        const { opening: open, falter, torch, figures: { her }, W } = walk;
        const O = W.opening;
        if (falter.left > 0) {
            open.time = 0;
            return;
        }
        // (She has to have been made to be there at all.)
        if (open.time < O.empty || (!walk.ready('her') && open.time < O.empty + O.made)) return;
        falter.left = O.blink;
        torch.on = false;
        walk.events.push({ type: 'sputter' });
        stand(walk, her, inTheirSight(walk, O.gap, [0, -0.5, 0.5, -1]) || open.her, 'shown');
        turnTo(open, 'far');
    },
    far(walk, dt) {
        const { opening: open, falter, figures: { her }, W } = walk;
        const O = W.opening;
        if (falter.left > 0) {
            // (In the blink she is only standing there. In the next dark she
            // is on her way.)
            if (!open.pace) open.time = 0;
            else {
                her.lit = false;
                go(walk, her, walk.me, Math.min(open.pace * dt, Math.max(0, gapOf(walk, her) - O.near)), { body: W.her.body, stride: W.her.step, run: true });
                face(walk, her);
                her.look = 1;
            }
            return;
        }
        if (open.pace) {
            open.pace = 0;
            turnTo(open, 'near');
            return;
        }
        shown(walk, dt);
        // (Close to, she is a finer figure, and it is worth the wait.)
        if (!walk.close('her') && open.time < O.far + O.made) return;
        if (fails(walk, O.far, O.out[0])) open.pace = Math.max(1, (gapOf(walk, her) - O.near) / (O.out[0] * 0.8));
    },
    near(walk, dt) {
        const { opening: open, falter, figures: { her }, W } = walk;
        shown(walk, dt);
        if (!fails(walk, W.opening.close, W.opening.out[1])) return;
        falter.gone = true;
        stand(walk, her, atTheirBack(walk), 'coming');
        her.look = 2;
        turnTo(open, 'gone');
    },
    gone(walk) {
        const { opening: open, falter, figures: { her }, W } = walk;
        if (falter.left > 0) {
            open.time = 0;
            return;
        }
        if (open.time < W.opening.quiet) return;
        walk.events.push({ type: 'breath', who: 'her', x: her.x, z: her.z, gap: gapOf(walk, her) });
        turnTo(open, 'behind');
    },
    behind(walk, dt) {
        const { opening: open, me, falter, torch, figures: { her }, W } = walk;
        const O = W.opening;
        const gap = gapOf(walk, her);
        if (asideOf(walk, her) < O.view && isLit(walk, her)) shown(walk, dt);
        else {
            her.lit = false;
            face(walk, her);
            // (Whoever walks off is followed.)
            if (gap > O.behind && !isLit(walk, her)) go(walk, her, me, Math.min(W.her.pace[1] * dt, gap - O.behind), { body: W.her.body, stride: W.her.step });
        }
        if (open.met >= O.met) {
            name(walk);
            return;
        }
        // (Somebody on their way round, however slowly, is let get there.)
        const aside = asideOf(walk, her);
        if (open.began === undefined) open.began = aside;
        if (open.time < O.turns || (open.time < O.most && aside < open.began - 20 * DEG)) return;
        const at = inTheirSight(walk, O.face);
        if (!at) {
            name(walk);
            return;
        }
        falter.left = O.out[2];
        torch.on = false;
        walk.events.push({ type: 'falter' });
        stand(walk, her, at, 'shown');
        her.look = 2;
        // (Turned down already for something so near, or she is a flash of
        // white before the eye has her.)
        torch.share = clamp(((gapOf(walk, her) - 0.15) / W.dim.far) ** W.dim.curve, W.dim.least, 1);
        turnTo(open, 'face');
    },
    /** SHE CAME ROUND TO THEM. */
    face(walk, dt) {
        const { opening: open, falter, W } = walk;
        const O = W.opening;
        if (falter.left > 0) {
            open.time = 0;
            return;
        }
        shown(walk, dt);
        if (open.met >= O.stare || open.time >= O.stare + 0.5) name(walk);
    },
    /** And the walk begins, from where they are, with its clocks at nothing.
     *  THE LANTERN FLARES as there is light to see by again: that is the way. */
    title(walk) {
        const { falter, me, lantern } = walk;
        if (falter.left > 0) return;
        if (lantern) lantern.flare = 1;
        Object.assign(falter, { used: 0, next: null, warned: false, gone: false });
        Object.assign(walk, { opening: null, time: 0, legTime: 0, legFrom: { x: me.x, z: me.z }, heard: null, tryAt: 0 });
        walk.events.push({ type: 'opened' });
    }
};

/** A moment of it. */
export function stepOpening(walk, dt) {
    const { opening } = walk;
    opening.time += dt;
    PARTS[opening.part](walk, dt);
}

/** Whether there is nothing to be seen but the name of it. */
export const isTitle = (walk) => Boolean(walk.opening) && walk.opening.part === 'title';
