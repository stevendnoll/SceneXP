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
 *   far      the light comes on, and she is standing in it
 *   near     it fails, and she is close
 *   gone     it fails again, and she is not there
 *   behind   she is breathing behind them, and they turn round, or do not
 *   title    black, the name of it, and what to do
 *
 * and then they are walking, half way to the first lantern.
 *
 * NOBODY IS CAUGHT IN IT. They have been told no rules yet, and whoever does
 * nothing at all sees the whole of it. It is the one time she does not keep
 * to hers: how near she comes is written here, and not in walkers.js. SHE
 * STILL NEVER MOVES IN THE LIGHT, because that is what it is teaching.
 */

import { pointAt, bearingOf, standable, blocked } from './woods.min.js';
import { WALK, DEG, isLit, asideOf } from './walkground.min.js';
import { figureOf, gapOf, stand, face, go } from './walkers.min.js';

/**
 * Where a walk begins: out among the trees, `along` meters from the fire's
 * side toward the first lantern or as near that as there is room, facing a
 * little to one side of it, with clear ground and a clear sight of her.
 * Returns `{ x, z, yaw, her }`, and `her` is where she stands.
 */
export function openingSpot(woods, C, lantern, W = WALK) {
    const O = W.opening;
    const from = W.start;
    const run = bearingOf(lantern.x - from.x, lantern.z - from.z);
    const place = (at, bearing, out) => {
        const spot = pointAt(bearing, out);
        return { x: at.x + spot.x, z: at.z + spot.z };
    };
    const seen = (me, at, high) => [-0.3, 0, 0.3].every((side) => !blocked(
        { x: me.x, y: W.eye, z: me.z }, { x: at.x + Math.cos(run) * side, y: high, z: at.z + Math.sin(run) * side }, woods
    ));
    for (let give = 0; give <= O.give; give += 0.5) for (const way of give ? [1, -1] : [1]) {
        const me = place(from, run, O.along + way * give);
        if (!standable(me.x, me.z, woods, 0.5) || !seen(me, lantern, W.lantern.high)) continue;
        for (const aside of O.aside) {
            const yaw = run + aside * DEG;
            const clear = [0.2, 0.35, 0.5, 0.7, 0.85, 1].every((k) => {
                const at = place(me, yaw, O.gap * k);
                return standable(at.x, at.z, woods, 0.35);
            });
            const back = place(me, yaw + Math.PI, O.behind);
            const her = place(me, yaw, O.gap);
            if (clear && standable(back.x, back.z, woods, 0.35) && seen(me, her, 1.3)) return { ...me, yaw, her };
        }
    }
    return { ...from, yaw: run, her: place(from, run, O.gap) };
}

/** The opening, about to begin: the flashlight off, and her in front of it. */
export function openOn(walk, her) {
    walk.opening = { part: 'far', time: 0, met: 0, seen: false, warned: false, pace: 0 };
    stand(walk, walk.figures.her, her, 'shown');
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

const PARTS = {
    far(walk, dt) {
        const { opening: open, falter, figures: { her }, W } = walk;
        const O = W.opening;
        if (falter.left > 0) {
            // (The first dark is before the first light, and she is only
            // standing there. In the next she is on her way.)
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
        const { opening: open, me, falter, figures: { her }, W } = walk;
        const O = W.opening;
        const gap = gapOf(walk, her);
        if (asideOf(walk, her) < O.view && isLit(walk, her)) shown(walk, dt);
        else {
            her.lit = false;
            face(walk, her);
            // (Whoever walks off is followed.)
            if (gap > O.behind && !isLit(walk, her)) go(walk, her, me, Math.min(W.her.pace[1] * dt, gap - O.behind), { body: W.her.body, stride: W.her.step });
        }
        if (open.met < O.met && open.time < O.most) return;
        Object.assign(her, figureOf('her'));
        falter.left = O.title;
        walk.torch.on = false;
        turnTo(open, 'title');
        walk.events.push({ type: 'title' });
    },
    /** And the walk begins, from where they are, with its clocks at nothing. */
    title(walk) {
        const { falter, me } = walk;
        if (falter.left > 0) return;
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
