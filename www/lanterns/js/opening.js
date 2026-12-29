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
 *   woods    dark, and the light comes on
 *   far      she is standing in it, a long way off
 *   run      it dies, and bare feet come at them, and go by
 *   gone     it is back, and she is not there
 *   behind   she is breathing behind them, and they turn round
 *   face     or do not, and it fails, and there she is, and SCREAMS
 *   title    black, and not a sound, the name of it, and what to do
 *
 * AND THEY WAKE IN A CABIN, WITH THE DOOR OPEN (2026-12-26). It was a bad
 * dream, and there is a fire behind them, and the first lantern flares up out
 * there in the fog.
 *
 * EACH THING IN IT IS WHY THE NEXT ONE HAPPENS, AND THERE IS ONE SCREAM.
 * (Steve, 2026-12-25: "it just seems confusing and disjointed". She was far,
 * then near, then gone, then behind, with a cry each time and the light out
 * between, and the loudest thing in it came after her, over the black.)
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
 * Where the dream is: among the trees by the first lantern, ON THE FAR SIDE OF
 * IT from the cabin, which is not to be seen from there. They face a little to
 * one side of it, with clear ground and a clear sight of her. OF ALL SUCH PLACES, THE ONE THE LANTERN IS HARDEST TO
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
    const away = bearingOf(lantern.x - from.x, lantern.z - from.z);
    let best = null;
    for (let off = O.off[0]; off <= O.off[1]; off += 0.5) for (let slip = -O.slip; slip <= O.slip; slip += 5) {
        const me = place(lantern, away + slip * DEG, off);
        const run = bearingOf(lantern.x - me.x, lantern.z - me.z);
        if (!standable(me.x, me.z, woods, 0.5) || !seen(me, lantern, W.lantern.high, run, 0.45)) continue;
        const spot = facing(me, run);
        if (!spot) continue;
        const score = openFrom(me) - Math.abs(off - O.best) * 0.015 - Math.abs(slip) * 0.001;
        if (!best || score > best.score) best = { spot, score };
    }
    if (best) return best.spot;
    const me = place(lantern, away, O.best);
    return { ...me, yaw: away + Math.PI, her: place(me, away + Math.PI, O.gap) };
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

/** Right behind whoever is looking, with room to stand in it. */
function atTheirBack(walk) {
    const { me, woods, W } = walk;
    const O = W.opening;
    const place = (aside, range) => {
        const spot = pointAt(me.yaw + Math.PI + aside, range);
        return { x: me.x + spot.x, z: me.z + spot.z };
    };
    for (const range of [O.behind, O.behind + 0.3, O.behind - 0.2, O.behind + 0.7]) for (const aside of [0, 0.25, -0.25, 0.5, -0.5, 0.8, -0.8]) {
        const at = place(aside, range);
        if (standable(at.x, at.z, woods, 0.3)) return at;
    }
    return place(0, O.behind);
}

/** In the dark, wherever they go, she is at their back. */
function follows(walk, dt) {
    const { me, figures: { her }, W } = walk;
    const gap = gapOf(walk, her);
    her.lit = false;
    face(walk, her);
    if (gap > W.opening.behind && !isLit(walk, her)) go(walk, her, me, Math.min(W.her.pace[1] * dt, gap - W.opening.behind), { body: W.her.body, stride: W.her.step });
}

/** THERE SHE IS. It is the one time she screams. */
function screams(walk) {
    const { torch, figures: { her }, W } = walk;
    her.look = 2;
    // (Turned down already for something so near, or she is a flash of white
    // before the eye has her.)
    torch.share = clamp(((gapOf(walk, her) - 0.15) / W.dim.far) ** W.dim.curve, W.dim.least, 1);
    turnTo(walk.opening, 'face');
}
/** Whether they have come round to her, with the light on. */
const isTurnedTo = (walk) => walk.torch.on && asideOf(walk, walk.her) < walk.W.opening.view && isLit(walk, walk.her);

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
    /** Dark, until she is there to be seen in the light. (She has to have
     *  been made to be there at all, and is not waited for for ever.) */
    woods(walk) {
        const { opening: open, falter, figures: { her }, W } = walk;
        const O = W.opening;
        if (her.mode === 'away') {
            if (walk.ready('her') || open.time > O.dark + O.made) stand(walk, her, open.her, 'shown');
            else falter.left = Math.max(falter.left, O.dark / 2);
        }
        if (falter.left === 0) turnTo(open, 'far');
    },
    far(walk, dt) {
        const { opening: open, figures: { her }, W } = walk;
        const O = W.opening;
        shown(walk, dt);
        // (Close to, she is a finer figure, and it is worth the wait.)
        if (!walk.close('her') && open.time < O.far + O.made) return;
        if (!fails(walk, O.far, O.run)) return;
        // PAST THEM, on whichever side there is, and the feet are heard to go.
        Object.assign(open, { from: { x: her.x, z: her.z }, side: walk.random() < 0.5 ? -1 : 1, ran: 0 });
        her.lit = false;
        turnTo(open, 'run');
    },
    /** BARE FEET, FROM WHERE SHE WAS TO WHERE SHE IS: at them, by them, and
     *  then nothing. */
    run(walk) {
        const { opening: open, falter, me, figures: { her }, W } = walk;
        const O = W.opening;
        const k = clamp(open.time / (O.run * 0.85), 0, 1);
        const by = pointAt(me.yaw + open.side * 90 * DEG, O.past);
        const legs = [open.from, { x: me.x + by.x, z: me.z + by.z }, atTheirBack(walk)];
        const [a, b] = [0, 1].map((n) => Math.hypot(legs[n + 1].x - legs[n].x, legs[n + 1].z - legs[n].z));
        const [far, first] = [k * (a + b), k * (a + b) <= a];
        const part = first ? far / (a || 1) : (far - a) / (b || 1);
        const [p, q] = first ? legs : legs.slice(1);
        Object.assign(her, { x: p.x + (q.x - p.x) * part, z: p.z + (q.z - p.z) * part });
        face(walk, her);
        her.look = 1;
        if (k < 1 && far >= (open.ran + 1) * O.stride) {
            open.ran = Math.floor(far / O.stride);
            walk.events.push({ type: 'step', who: 'her', x: her.x, z: her.z, gap: gapOf(walk, her), run: true });
        }
        if (falter.left > 0) {
            falter.gone = true;
            return;
        }
        her.mode = 'coming';
        turnTo(open, 'gone');
    },
    /** AND SHE IS NOT THERE, for as long as it takes to see that. */
    gone(walk, dt) {
        const { opening: open, figures: { her }, W } = walk;
        if (isTurnedTo(walk)) {
            screams(walk);
            return;
        }
        follows(walk, dt);
        if (open.time < W.opening.quiet) return;
        walk.events.push({ type: 'breath', who: 'her', x: her.x, z: her.z, gap: gapOf(walk, her) });
        turnTo(open, 'behind');
    },
    behind(walk, dt) {
        const { opening: open, falter, torch, figures: { her }, W } = walk;
        const O = W.opening;
        if (isTurnedTo(walk)) {
            screams(walk);
            return;
        }
        follows(walk, dt);
        // (Somebody on their way round, however slowly, is let get there.)
        const aside = asideOf(walk, her);
        if (open.began === undefined) open.began = aside;
        if (open.time < O.turns || (open.time < O.most && aside < open.began - 20 * DEG)) return;
        const at = inTheirSight(walk, O.face) || inTheirSight(walk, O.face + 1);
        if (!at) {
            name(walk);
            return;
        }
        falter.left = O.out;
        torch.on = false;
        walk.events.push({ type: 'falter' });
        stand(walk, her, at, 'shown');
        screams(walk);
    },
    /** She is in their face, and that is what they see last. */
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
    /** AND THEY WAKE, just inside the cabin's open door, with its clocks at
     *  nothing. THE LANTERN FLARES out there as there is light to see by
     *  again: that is the way. */
    title(walk) {
        const { falter, me, lantern, W } = walk;
        if (falter.left > 0) return;
        if (lantern) lantern.flare = 1;
        const goal = lantern || walk.goal;
        Object.assign(me, W.start, { yaw: bearingOf(goal.x - W.start.x, goal.z - W.start.z), pitch: 0, vx: 0, vz: 0, pace: 0 });
        walk.trail = [];
        Object.assign(falter, { used: 0, flicks: 0, held: 0, next: null, warned: false, gone: false });
        Object.assign(walk, { opening: null, time: 0, legTime: 0, legFrom: { x: me.x, z: me.z }, heard: null, tryAt: 0 });
        walk.events.push({ type: 'opened', yaw: me.yaw });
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
