// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * walk.js - THE WALK (2026-12-24): what happens when a visitor leaves the
 * fire. PURE: no three.js and no DOM.
 *
 * Steve, of the game before this one: "it just isn't scary. And it still feels
 * kind of boring." It was played sitting down, everything came to the seat,
 * and every one of them was met the same way. So here the visitor gets up.
 * With one lantern and one figure he said "Now that is what I call creepy!",
 * and this is the whole of it. IT IS THE GAME NOW ("we're good to replace the
 * preview camp fire game with the new walk game play"), and the one before it
 * was taken out on 2026-12-27.
 *
 * IT BEGINS WITH HER, out among the trees, and with no walking first
 * (opening.js, 2026-12-25). THAT WAS A BAD DREAM, AND THEY WAKE IN A CABIN
 * (cabin.js, 2026-12-26), with the door open and a light out in the fog. It is
 * the only safe place there is, and the way to begin is to leave it. On the way
 * out somebody goes by in front of the light: crossing.js.
 *
 * FIVE LANTERNS, through the woods and round, and then back to the cabin.
 * Only the next one shows, and only once the last is lit. Each is a few
 * seconds with a hand on it and a back to the woods.
 *
 * WHO IS OUT THERE is walkers.js, and when is trip.js: each of the three
 * alone, and then two of them together. EVERY WALK IS ANOTHER ONE
 * (2026-12-26): where the lanterns are, who is on the way to each, how and
 * when. And her one warning is not always hers: feint.js.
 *
 * WHAT A LANTERN SHOWS is different every time, and one shows nothing, so
 * that nobody lights one easily. As the flame takes, everything out there is
 * gone for a moment, and that is when they change places.
 *
 * TO BE CAUGHT COSTS THE WAY FROM THE LAST LANTERN, and not all of it.
 *
 * THE WAY HOME IS ITS OWN (homeward.js, 2026-12-25).
 *
 * AND TO LEAVE THE PAGE IS TO LOOK AWAY (`lookAway`, 2026-12-25).
 *
 * WHAT COMES UP BEHIND THEM, a step too many and a hand over the flashlight,
 * is follow.js (2026-12-25). THE WEATHER, which is worse with every lantern, is
 * walkweather.js, and she is in the lightning in strikes.js. AND THERE IS NEVER
 * NOTHING: stir.js. NOR ANYWHERE THAT NOBODY IS STANDING: shapes.js.
 */

import { seeded, pointAt, standable, blocked, sightAt, bearingOf } from './woods.min.js';
import { isHome, wallAt } from './cabin.min.js';
import { WALK, DEG, clamp, flat, moved, wayRound, isLit, lightsOf, asideOf, lanternSpots } from './walkground.min.js';
import { figureOf, isThere, gapOf, face, stand, putOut, stepHer, stepSmile, stepBlind } from './walkers.min.js';
import { openingSpot, openOn, stepOpening, isTitle } from './opening.min.js';
import { beginLast, stepLast, isRun, comeHome, stepEnd, roomAt } from './homeward.min.js';
import { echoOf, stepEcho, beginHand, stepHand, early } from './follow.min.js';
import { skyOf, stepSky } from './walkweather.min.js';
import { beginStorm, stepStorm } from './strikes.min.js';
import { printsOf, stepPrints } from './tracks.min.js';
import { stirOf, stepStir } from './stir.min.js';
import { shapesOf, stepShapes } from './shapes.min.js';
import { tripOf, firstTrip, dueOn } from './trip.min.js';
import { beginFeint, stepFeint } from './feint.min.js';
import { beginStutter, stepStutter } from './stutter.min.js';
import { beginCross, stepCross } from './crossing.min.js';

export * from './walkground.min.js';
export * from './walkers.min.js';
export { openingSpot, isTitle, isRun, tripOf, firstTrip };

/**
 * A walk, about to begin. `phase` is `walking`, `caught` (and `by` whom) or
 * `home`. `leg` is how many lanterns are lit, `lantern` the next to light or
 * null, and `goal` where they are going. `me` is the visitor and `figures`
 * the three (`her` is the wet hair's own). `from` is how many lanterns were
 * lit before, for somebody going on. `ready(who)` is whether a figure can
 * be drawn yet, and `close(who)` whether one can be from near. `opening` is
 * for the first time only: it begins with her (opening.js), and `hand` false
 * for somebody who has had her hand over their flashlight already, as
 * `echoed` is for the first footstep too many (follow.js), and `storm` false
 * for one who has met her in the lightning (strikes.js), and `stutter` for one
 * whose flashlight has stuttered (stutter.js). `trip` is what was
 * drawn for this walk (trip.js), THE SAME ONE FOR WHOEVER GOES ON WITH IT, and
 * without one it is the walk that was always the same. `feint` is false for
 * somebody who has had a breath and nobody on this stretch. `woods` is
 * woods.js's, built from `walkRules`.
 */
export function createWalk(woods, C, { seed = 1, W = WALK, from = 0, opening = false, hand = true, echoed = false, storm = true, feint = true, stutter = true, trip = firstTrip(W), ready = () => true, close = () => true } = {}) {
    const lanterns = lanternSpots(woods, C, W, trip.places).map((spot, i) => ({
        ...spot, lit: i < from, level: i < from && from < trip.places.length ? 1 : 0, progress: i < from ? 1 : 0, ready: false, dip: 0, flare: 0, glow: i === from ? 1 : 0
    }));
    const figures = { her: figureOf('her'), smile: figureOf('smile'), blind: figureOf('blind') };
    const goal = lanterns[from] || C.home;
    const me = { x: 0, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, gone: 0, steps: 0, pace: 0 };
    let first = null;
    if (from) {
        const last = lanterns[from - 1];
        const way = pointAt(bearingOf(goal.x - last.x, goal.z - last.z), 1.2);
        me.x = last.x + way.x;
        me.z = last.z + way.z;
        me.yaw = bearingOf(goal.x - me.x, goal.z - me.z);
    } else if (opening) {
        first = openingSpot(woods, C, lanterns[0], W);
        Object.assign(me, { x: first.x, z: first.z, yaw: first.yaw });
    } else {
        // In the cabin, looking out of its door at the first of them.
        Object.assign(me, W.start, { yaw: bearingOf(goal.x - W.start.x, goal.z - W.start.z) });
    }
    const walk = {
        C, W, woods, trip, seed, ready, close, random: seeded(seed + from * 101),
        solids: lanterns.map(({ x, z }) => ({ x, z, radius: W.lantern.body })),
        phase: 'walking', by: null, leg: from, time: 0, legTime: from ? 10 : 0, me, legFrom: { x: me.x, z: me.z },
        torch: { on: true, share: 1, sway: null, flick: 1, cover: 0 },
        lanterns, lantern: lanterns[from] || null, goal,
        figures, her: figures.her, due: dueOn(trip, from, seed, W, hand), heard: null,
        // (Going on from the fifth, they are out already, and stay out.)
        show: null, dark: from < lanterns.length ? null : { out: from }, falter: { left: 0, used: 0, flicks: 0, held: 0, next: null, warned: false }, watched: 0, events: [],
        // The opening, while there is one, and whether she is only here
        // because they left the page.
        opening: null, visit: false,
        // What comes up behind them. `hand` is hers while it is over the
        // flashlight, and `handy` whether it is still to come.
        echo: echoOf(echoed), hand: null, handy: hand,
        // A breath with nobody there, while they have still to look, and
        // whether there may be one on this stretch (feint.js).
        feint: null, tricky: feint,
        // The flashlight, stuttering, while it does, and whether it still may.
        stutter: null, steady: stutter,
        // Somebody going by in front of the first lantern, while she is, and
        // whether that is over with (crossing.js).
        cross: null, crossed: from > 0,
        // How far to each side the picture goes, for nobody to be put in it,
        // and how far open the cabin's door is.
        half: 0.8, door: 1, fire: 1,
        // The weather. She is in the lightning (`storm`), if that is still to
        // come (`stormy`). The visitor's own way on this leg, and whose feet
        // have been over it.
        sky: skyOf(from, W, seed), storm: null, stormy: storm, trail: [], prints: null,
        // What there is when there is nothing else, and whether she is
        // behind somebody who walked on from the first lantern.
        stir: stirOf(), tail: false,
        // And whoever is out there in the fog, who is nothing to any of it.
        shapes: shapesOf(seed, from, W),
        // The way home, once all five are lit, and the end of it in the
        // cabin. `over` is when there is nothing more to see.
        last: null, end: null, over: false
    };
    if (opening && first) openOn(walk, first.her);
    if (!walk.lantern) {
        beginLast(walk, 1);
        walk.prints = { list: printsOf(walk), found: false };
    }
    return walk;
}

/** How near the nearest of them is, or Infinity. */
export function nearestOf(walk) {
    return Math.min(...Object.values(walk.figures).map((figure) => gapOf(walk, figure)));
}

// ---- A moment of it ---------------------------------------------------------------

/** The visitor, one step on. `input` is `{ forward, side }`, -1 to 1 each. */
function stepMe(walk, input, dt) {
    const { me, W, woods } = walk;
    // (WITH THE LIGHT GONE FOR GOOD NOBODY WALKS: whoever is going, runs.)
    const running = isRun(walk);
    const M = running ? { ...W.me, pace: W.me.pace * W.me.run.pace, stride: W.me.stride * W.me.run.stride } : W.me;
    // (Nobody walks through any of them.)
    const solids = [...walk.solids, ...Object.values(walk.figures).filter(isThere).map(({ x, z }) => ({ x, z, radius: 0.36 }))];
    let f = clamp(input.forward || 0, -1, 1);
    let s = clamp(input.side || 0, -1, 1);
    const l = Math.hypot(f, s);
    if (l > 1) { f /= l; s /= l; }
    const ahead = f * M.pace * (f < 0 ? M.back : 1);
    const aside = s * M.pace * M.side;
    const want = {
        x: Math.sin(me.yaw) * ahead + Math.cos(me.yaw) * aside,
        z: -Math.cos(me.yaw) * ahead + Math.sin(me.yaw) * aside
    };
    const k = 1 - Math.exp(-M.ease * dt);
    me.vx += (want.x - me.vx) * k;
    me.vz += (want.z - me.vz) * k;
    const at = moved(me, me.vx * dt, me.vz * dt, M.body, woods, solids);
    const out = Math.hypot(at.x, at.z);
    if (out > M.most) { at.x *= M.most / out; at.z *= M.most / out; }
    const went = flat(at, me);
    me.x = at.x;
    me.z = at.z;
    // SOMEBODY SETTING OFF PUTS A FOOT DOWN AT ONCE, and not a whole stride
    // later.
    if (l > 0 && me.pace < 0.1) me.gone = Math.max(me.gone, (me.steps + 1 - M.first) * W.me.stride);
    me.pace = dt > 0 ? went / dt : 0;
    // (`gone` is in steps of a walk, however long each is.)
    me.gone += went * W.me.stride / M.stride;
    if (me.gone >= (me.steps + 1) * W.me.stride) {
        me.steps = Math.floor(me.gone / W.me.stride);
        // (Somebody pushed aside where they stand has not taken a step.)
        if (l > 0) {
            walk.heard = { x: me.x, z: me.z, at: walk.time };
            walk.trail.push({ x: me.x, z: me.z });
        }
        walk.events.push({ type: 'mine', run: running });
    }
}

/** The flashlight, turned down for whatever is near in front of it (an eye
 *  does the same), and out altogether while it falters. */
function stepTorch(walk, dt) {
    const { torch, falter, me, W, woods } = walk;
    // (A sputter is for the eye, and she is held through it.)
    torch.flick += (1 - torch.flick) * (1 - Math.exp(-14 * dt));
    if (falter.left > 0) {
        falter.left = Math.max(0, falter.left - dt);
        torch.on = false;
        if (falter.left > 0) return;
        torch.on = true;
        torch.flick = 1;
        walk.events.push({ type: 'relit', gone: falter.gone === true, opening: Boolean(walk.opening), hand: falter.hand === true, storm: falter.storm || 0 });
        falter.gone = false;
        falter.hand = false;
        falter.storm = 0;
    }
    const D = W.dim;
    const reach = D.far + 1;
    const local = { trunks: [] };
    // (Every tree there is, every frame, so nothing is made of one that is
    // nowhere near.)
    for (const trunk of woods.trunks) {
        const dx = trunk.x - me.x;
        const dz = trunk.z - me.z;
        if (Math.abs(dx) < reach && Math.abs(dz) < reach && Math.hypot(dx, dz) < reach) local.trunks.push({ x: dx, z: dz, radius: trunk.radius });
    }
    let near = Math.min(...[-0.1, 0, 0.1].map((off) => sightAt(me.yaw + off, local, D.far)), wallAt(me, me.yaw, woods.cabin, D.far));
    const things = [...walk.lanterns, ...Object.values(walk.figures).filter(isThere)];
    for (const thing of things) {
        const off = Math.max(0.45, flat(thing, me) - (thing.stoop || 0) * W.blind.leans);
        if (off < D.far && asideOf(walk, thing) < 16 * DEG) near = Math.min(near, Math.max(0, off - 0.15));
    }
    const share = clamp((near / D.far) ** D.curve, D.least, 1);
    torch.share += (share - torch.share) * (1 - Math.exp(-D.rate * dt));
}

/** The lanterns: whether the next can be lit from here, how far that has
 *  got, and how brightly each of them burns. */
function stepLanterns(walk, input, dt) {
    const { me, W, lantern } = walk;
    const L = W.lantern;
    if (lantern) {
        lantern.ready = lantern.glow > 0 && flat(lantern, me) < L.reach && asideOf(walk, lantern) < L.view;
        if (lantern.ready && input.act) {
            lantern.progress = Math.min(1, lantern.progress + dt / L.seconds);
            if (lantern.progress >= 1) light(walk);
        }
    }
    walk.lanterns.forEach((one, i) => {
        if (one.dip > 0) one.dip = Math.max(0, one.dip - dt);
        if (one.flare > 0) one.flare = Math.max(0, one.flare - dt / W.opening.flare);
        const out = !one.lit || one.dip > 0 || (walk.dark !== null && i < walk.dark.out);
        one.level += ((out ? 0 : 1) - one.level) * (1 - Math.exp(-(out ? 30 : 5) * dt));
        if (one.level < 0.02 && out) one.level = 0;
    });
    // The next one shows, a little after.
    const next = walk.lantern;
    if (next && next.glow === 0 && walk.legTime > L.next && !walk.show) {
        next.glow = 1;
        walk.events.push({ type: 'next', x: next.x, z: next.z });
    }
}

/** The lantern in hand takes: another leg begins. */
function light(walk) {
    const { W, C, trip, lantern, falter } = walk;
    const { shows } = trip.legs[walk.leg];
    lantern.lit = true;
    lantern.ready = false;
    lantern.dip = W.lantern.catch;
    // (She is not in the lightning any more, if she was: the flashlight would
    // never have come back.)
    falter.left = walk.storm || walk.stutter ? W.lantern.catch : Math.max(falter.left, W.lantern.catch);
    walk.storm = null;
    walk.stutter = null;
    walk.cross = null;
    walk.crossed = true;
    Object.assign(falter, { used: 0, flicks: 0, held: 0, next: null, warned: false });
    walk.torch.on = false;
    walk.leg += 1;
    walk.legTime = 0;
    walk.legFrom = { x: walk.me.x, z: walk.me.z };
    walk.lantern = walk.lanterns[walk.leg] || null;
    walk.goal = walk.lantern || C.home;
    walk.due = dueOn(trip, walk.leg, walk.seed, W, walk.handy);
    Object.assign(walk, { feint: null, tricky: true });
    walk.heard = null;
    walk.visit = false;
    walk.tail = false;
    Object.assign(walk.echo, { walked: 0, left: null });
    Object.assign(walk.stir, { quiet: 0, going: null, dashed: false });
    if (!walk.lantern) {
        beginLast(walk);
        walk.prints = { list: printsOf(walk), found: false };
    }
    walk.trail = [];
    // In that moment of dark there is nobody out there at all.
    for (const figure of Object.values(walk.figures)) Object.assign(figure, figureOf(figure.who));
    walk.show = shows ? { what: shows, by: lantern, time: 0, met: 0, part: 0, left: 0 } : null;
    walk.events.push({ type: 'lit', x: lantern.x, z: lantern.z, count: walk.leg });
}

// ---- What a lantern shows -------------------------------------------------------------

/** Somewhere to stand in the lantern's light, the first of these there is. */
function roomIn(walk, by, tries, margin = 0.3) {
    const { me, woods, W } = walk;
    for (const [aside, range] of tries) {
        const spot = pointAt(me.yaw + aside, range);
        const at = { x: me.x + spot.x, z: me.z + spot.z };
        if (!standable(at.x, at.z, woods, margin) || flat(at, by) > W.lantern.circle - 0.3 || flat(at, by) < 0.5) continue;
        return at;
    }
    return null;
}
const rounds = (angles, ranges) => ranges.flatMap((range) => angles.map((angle) => [angle, range]));

/** It is over: the flame goes down, and whoever it was goes with it. */
function gutter(walk, figure) {
    const { show } = walk;
    show.by.dip = 0.55;
    show.part = 9;
    walk.events.push({ type: 'gutter', x: show.by.x, z: show.by.z, who: figure ? figure.who : null });
}

/** THEY HAVE WALKED ON, AND NOT LOOKED ROUND. The lantern behind them goes
 *  down, and she has left it. (She stood there until 2026-12-25, for fourteen
 *  seconds, with nobody else let come: which was all of the way to the second
 *  lantern, and nothing on it.) Returns whether there was room for her. */
function comeAfter(walk, show) {
    const { me, W, falter, figures: { her } } = walk;
    const F = W.follows;
    if (!walk.ready('her')) return false;
    const lights = lightsOf(walk, W.her.clear);
    const at = rounds(F.round, F.off).map((one) => roomAt(walk, me.yaw + Math.PI, [one])).find((spot) => spot && !lights.some((light) => flat(spot, light) < light.radius));
    if (!at) return false;
    show.by.dip = 0.55;
    walk.events.push({ type: 'gutter', x: show.by.x, z: show.by.z, who: null });
    stand(walk, her, at, 'coming');
    Object.assign(her, { darkFor: 0, look: 1, seen: 0 });
    // (Only visiting: a light that fails on her is the last of her. Unless
    // the stretch is hers, and then this is how she comes on it.)
    Object.assign(her, { mode: 'away' });
    early(walk);
    her.mode = 'coming';
    walk.tail = true;
    Object.assign(falter, { next: null, warned: false, flicks: 0, held: 0, used: Math.min(falter.used, W.falter.times - 1) });
    return true;
}

const SHOWS = {
    /** SHE IS STANDING BEHIND WHOEVER LIT IT, until she has been seen and
     *  looked away from. Or she comes after them. */
    her(walk, show, dt) {
        const { her } = walk.figures;
        if (show.part === 0) {
            const at = roomIn(walk, show.by, rounds([Math.PI, Math.PI + 0.25, Math.PI - 0.25, Math.PI + 0.5, Math.PI - 0.5, Math.PI + 0.8, Math.PI - 0.8], [3.4, 2.9, 3.9, 2.4]));
            if (!at) return true;
            stand(walk, her, at, 'shown');
            her.look = 1;
            show.part = 1;
        }
        if (show.part === 1) {
            const lit = isLit(walk, her);
            if (lit && !her.lit) walk.events.push({ type: 'found', who: 'her', gap: gapOf(walk, her), first: false, x: her.x, z: her.z, shown: true });
            her.lit = lit;
            if (asideOf(walk, her) < 28 * DEG) show.met += dt;
            const F = walk.W.follows;
            if (show.met < 0.5 && flat(walk.me, show.by) > F.from && comeAfter(walk, show)) return true;
            if ((show.met > 0.5 && asideOf(walk, her) > 55 * DEG) || show.time > F.waits) gutter(walk, her);
            return false;
        }
        return leave(walk, show, her);
    },
    /** IT IS JUST PAST THE LANTERN, where they are already looking. The
     *  flame goes down and comes up, and it is nearer. And down again. */
    smile(walk, show, dt) {
        const { smile } = walk.figures;
        const put = (tries) => {
            const at = roomIn(walk, show.by, tries);
            if (at) {
                stand(walk, smile, at, 'shown');
                walk.events.push({ type: 'found', who: 'smile', gap: gapOf(walk, smile), first: false, x: smile.x, z: smile.z, shown: true });
            }
            return Boolean(at);
        };
        const faced = [0.22, -0.22, 0.34, -0.34, 0.5, -0.5, 0.7, -0.7];
        if (show.part === 0) {
            if (!put(rounds(faced, [3.6, 4.2, 3.1]))) return true;
            show.part = 1;
        }
        smile.lit = true;
        if (asideOf(walk, smile) < 32 * DEG) show.met += dt;
        if (show.part === 1 && (show.met > 1.1 || show.time > 4)) {
            show.by.dip = 0.5;
            show.part = 2;
            walk.events.push({ type: 'gutter', x: show.by.x, z: show.by.z, who: null });
        } else if (show.part === 2 && show.by.dip === 0) {
            // (THEY HAVE WALKED ON, and there is nowhere nearer to put it: it
            // goes with the flame. Until 2026-12-27 it was left standing there
            // for the whole of the next stretch, and nothing that wants them
            // alone, which is most of how she comes, could begin.)
            const nearer = put(rounds(faced, [1.75, 2.1, 2.5]));
            show.met = 0;
            show.left = 1.5;
            show.part = 3;
            if (!nearer) gutter(walk, smile);
        } else if (show.part === 3) {
            show.left -= dt;
            if (show.left <= 0) gutter(walk, smile);
        }
        return leave(walk, show, smile);
    },
    /** IT IS GOING BY, just the other side of the lantern, and does not know
     *  that anybody is there. Unless they move. */
    blind(walk, show, dt) {
        const { blind } = walk.figures;
        const { me, W } = walk;
        if (show.part === 0) {
            const side = walk.random() < 0.5 ? -1 : 1;
            const at = roomIn(walk, show.by, rounds([-0.95 * side, -0.8 * side, -1.1 * side, -0.65 * side], [4.3, 3.9, 4.8]), W.girth.blind[1]);
            if (!at) return true;
            stand(walk, blind, at, 'shown');
            blind.yaw = me.yaw + side * 90 * DEG;
            blind.goal = { x: at.x + Math.sin(blind.yaw) * 9, z: at.z - Math.cos(blind.yaw) * 9 };
            walk.events.push({ type: 'heard', who: 'blind', x: at.x, z: at.z, gap: gapOf(walk, blind), first: false, shown: true });
            show.part = 1;
        }
        if (show.part === 1) {
            blind.lit = true;
            // (Round a tree, and on across.)
            const { way, side } = wayRound(blind, blind.yaw, { body: W.blind.body, girth: W.girth.blind, woods: walk.woods, solids: walk.solids, side: blind.side });
            blind.side = side;
            const before = { x: blind.x, z: blind.z };
            const at = moved(blind, Math.sin(way) * 0.8 * dt, -Math.cos(way) * 0.8 * dt, W.blind.body, walk.woods, walk.solids);
            Object.assign(blind, { x: at.x, z: at.z });
            blind.walked += flat(before, blind);
            if (blind.walked >= (blind.steps + 1) * W.blind.step) {
                blind.steps += 1;
                walk.events.push({ type: 'step', who: 'blind', x: blind.x, z: blind.z, gap: gapOf(walk, blind), run: false });
            }
            if (walk.heard && show.time > 0.8) {
                // It stops, and turns its head.
                face(walk, blind);
                blind.look = 1;
                show.left = 1.4;
                show.part = 2;
                walk.events.push({ type: 'listen', who: 'blind', x: blind.x, z: blind.z, gap: gapOf(walk, blind) });
            } else if (flat(blind, show.by) > W.lantern.circle - 0.8 && show.time > 2.5) gutter(walk, blind);
            else if (show.time > 9) gutter(walk, blind);
        } else if (show.part === 2) {
            show.left -= dt;
            if (show.left <= 0) gutter(walk, blind);
        }
        return leave(walk, show, blind);
    },
    /** NOTHING, for a moment. Then the first of them goes out, a long way
     *  back round the camp, and then the next. */
    dark(walk, show) {
        const D = walk.W.dark;
        if (walk.dark === null) walk.dark = { out: 0 };
        const out = clamp(Math.floor((show.time - D.after) / D.each) + 1, 0, walk.lanterns.length);
        while (walk.dark.out < out) {
            const one = walk.lanterns[walk.dark.out];
            walk.dark.out += 1;
            walk.events.push({ type: 'gutter', x: one.x, z: one.z, who: null, count: walk.dark.out });
        }
        return walk.dark.out === walk.lanterns.length && show.time > D.after + D.each * walk.lanterns.length;
    }
};

/** Once the flame is all the way down it goes. Returns whether it has gone. */
function leave(walk, show, figure) {
    if (show.part !== 9 || show.by.level > 0) return false;
    walk.events.push({ type: 'fled', who: figure.who, x: figure.x, z: figure.z });
    Object.assign(figure, figureOf(figure.who));
    return true;
}

/** The ways she comes that are more than being put somewhere: whether it is
 *  still to come, what begins it, and whose numbers it goes by. Two of them
 *  are a breath and nobody at all, and her seen and no more than that: after
 *  those nobody comes (`nobody`). `spare` is which of those numbers is the least
 *  there is to be still to go. */
const ENTRANCES = Object.freeze({
    hand: { left: 'handy', begin: (walk) => beginHand(walk, true), by: 'hand', spare: 'spare' }, storm: { left: 'stormy', begin: beginStorm, by: 'storm', spare: 'room' },
    feint: { left: 'tricky', begin: (walk) => beginFeint(walk, true), by: 'feint' },
    reach: { left: 'handy', begin: (walk) => beginHand(walk, false), by: 'hand', nobody: true, spare: 'visits' },
    sham: { left: 'tricky', begin: (walk) => beginFeint(walk, false), by: 'feint', nobody: true },
    stutter: { left: 'steady', begin: (walk) => beginStutter(walk, true), by: 'stutter' },
    glimpse: { left: 'steady', begin: (walk) => beginStutter(walk, false), by: 'stutter', nobody: true, spare: 'spare' }
});

/** Whoever is due on this leg, once the visitor is far enough along it. */
function stepArrivals(walk) {
    if (walk.show) return;
    const { figures, W, due, me } = walk;
    // (One at a time, until this stretch's own has been met.)
    if (walk.tail && isThere(figures.her)) return;
    walk.tail = false;
    // (Nor while she only stands there, to be turned to.)
    if (isThere(figures.her) && figures.her.darkFor < 0) return;
    const gone = flat(me, walk.legFrom);
    const left = flat(me, walk.goal);
    // One left behind comes again, ahead.
    const { smile } = figures;
    if (smile.mode === 'away' && smile.moves > 0 && smile.dueAt > 0 && walk.time > smile.dueAt && left > W.smile.keep + 3) {
        smile.dueAt = walk.time + 0.25;
        if (putOut(walk, smile, 'way', walk.goal)) smile.dueAt = 0;
    }
    if (!due.length || walk.time < (walk.tryAt || 0)) return;
    const first = due[0];
    // (Nearly at the lantern there is only room behind them.)
    if (gone < first.after || left < (first.how === 'behind' ? W.her.keep : W.smile.keep) || !walk.ready(first.who)) return;
    // (HER BREATH IS ALL THE WARNING THERE IS, and nobody begins to come over a
    // voice out of the fog, stir.js. As long as there is still room to.)
    if (walk.time < walk.stir.until && left > W.smile.keep + 6) return;
    // (Not a search every frame.)
    walk.tryAt = walk.time + 0.2;
    const figure = figures[first.who];
    // (Her hand wants its moment, and so does she in the lightning, and there
    // may not be one.)
    const own = ENTRANCES[first.how];
    // (No room left for it and for whoever comes after: at once, or there
    // would be none for them either.)
    const late = own && own.spare && left < W[own.by][own.spare];
    if (own && walk[own.left] && !late && gone < first.after + W[own.by].give) {
        walk.tryAt = 0;
        if (!own.begin(walk)) return;
        walk[own.left] = false;
        due.shift();
        return;
    }
    if (own && own.nobody) {
        due.shift();
        return;
    }
    // (NEARLY TOO LATE, ANYWHERE WILL DO that nobody sees them come to: with
    // the lantern in the way of the one place, they were never met at all.)
    const ways = own ? ['behind'] : left < W.smile.keep + 3.5 ? [first.how, 'aside', 'wide', 'way'] : [first.how];
    if (!ways.some((how) => putOut(walk, figure, how, walk.goal))) return;
    due.shift();
    walk.events.push({ type: 'out', who: first.who, x: figure.x, z: figure.z });
}

/**
 * THE VISITOR HAS LEFT THE PAGE, and whoever is not looking at her is in the
 * dark (Steve, 2026-12-25, of a visitor with "a minimal attention span").
 * She is in front of them when they come back, and as near as she can be,
 * with the light on her. SHE HAS NOT CAUGHT THEM, and nothing moves until
 * they go on, and then she is under her own rule again: the light fails, and
 * she is behind them. On a leg that was not hers she is gone with it
 * (walkers.js `giveOut`, `visit`).
 *
 * SHE KEEPS TO HER RULES. She does not come into the cabin or the light of a
 * lantern, so somebody who leaves from there finds her at the edge of it. Nor
 * does she come where there would be three of them, or with another too near
 * to be fair, or once they are all running. Returns whether she has come.
 */
export function lookAway(walk) {
    const { me, W, woods, falter, torch, figures } = walk;
    const { her } = figures;
    const A = W.away;
    if (walk.phase !== 'walking' || walk.opening || walk.show || walk.hand || walk.storm || walk.feint || walk.stutter || walk.cross || isRun(walk) || !walk.ready('her')) return false;
    const others = Object.values(figures).filter((one) => one !== her && isThere(one));
    if (others.length > 1 || others.some((one) => flat(one, me) < A[one.who])) return false;
    const lights = lightsOf(walk, W.her.clear);
    let at = null;
    for (const gap of A.gaps) for (const aside of A.aside) {
        if (at) break;
        const way = pointAt(me.yaw + aside, gap);
        const spot = { x: me.x + way.x, z: me.z + way.z };
        if (Math.hypot(spot.x, spot.z) > W.me.most || !standable(spot.x, spot.z, woods, 0.3)) continue;
        if (lights.some((light) => flat(spot, light) < light.radius) || walk.lanterns.some((one) => flat(spot, one) < A.lantern)) continue;
        if (blocked({ x: me.x, y: W.eye, z: me.z }, { ...spot, y: W.eye - 0.1 }, woods)) continue;
        at = spot;
    }
    if (!at) return false;
    // Hers already, or hers to come: she is early. Or she is only visiting.
    early(walk);
    stand(walk, her, at, 'coming');
    // (Found again, she says so.)
    Object.assign(her, { look: gapOf(walk, her) > W.her.looks[1] ? 1 : 2, seen: 0 });
    // (Lit, and turned down as it would have been for somebody so near.)
    Object.assign(falter, { left: 0, next: null, warned: false, flicks: 0, held: 0, gone: false, used: Math.min(falter.used, W.falter.times - 1) });
    Object.assign(torch, { on: true, flick: 1, share: clamp(((flat(at, me) - 0.15) / W.dim.far) ** W.dim.curve, W.dim.least, 1) });
    Object.assign(me, { vx: 0, vz: 0, pace: 0 });
    return true;
}

/**
 * One moment of the walk, `dt` seconds on. `view` is where the visitor is
 * looking (`{ yaw, pitch }`) and how the hand has the beam (`sway`), and
 * `input` what is held: `{ forward, side, act }`, with whatever the weather
 * is told (walkweather.js `stepSky`). Returns what happened, as
 * a list of `{ type, ... }`, most of them with `who` it was and where:
 *   mine, step      a footstep, the visitor's and theirs (`run`, running)
 *   title, opened   the opening is black, with its name on it, and over, and
 *                   they are in the cabin, facing `yaw`
 *   crossing, crossed   somebody is going by in front of the first lantern
 *   out             one of them is out there
 *   found           a light has come onto one of them
 *   breath          she is near, in the dark (or it is `nobody`, feint.js)
 *   heard, listen   the one with no eyes has heard a step, or lost it
 *   sputter, falter, relit   the flashlight, about to go out, out, and back.
 *                   `gone` with the last if she is not where she was
 *   lit, gutter     a lantern, and `next` the next one showing
 *   fled            whoever a lantern showed is gone
 *   echo            one footstep too many, and `who` made it, or null
 *   hand, finger, covered   hers, over the flashlight, a finger at a time,
 *                   and the `relit` after it has `hand`
 *   gust            the wind gets up (`alone` if nobody is about)
 *   rain            it rains, once it is to be said, and again when it is `heavy`
 *   fireout         the fire in the cabin goes out (homeward.js)
 *   snap, pace, dash, stood   when there is nothing else (stir.js)
 *   murmur          somebody laughing or whispering, by `name`, with nobody
 *                   there (stir.js), and from a `second` place after it, or not
 *   shape           somebody is out in the fog, and it is nobody (shapes.js)
 *   stroke, seen    lightning, and her in it (or not, if not `there`)
 *   blink, blinked  the flashlight stutters: out, and back, and her in it (or
 *                   not, if not `there`)
 *   prints          the flashlight has found the bare feet
 *   dead            the flashlight, for good, and all of them running
 *   caught, home    how it ended. In the cabin, `watched` that they have looked
 *                   round, `slam` the door, `breath` the one that is missing,
 *                   `turned` that they have seen it, and `over`
 */
export function stepWalk(walk, view, input, dt) {
    const { W } = walk;
    walk.events = [];
    walk.me.yaw = view.yaw;
    walk.me.pitch = view.pitch;
    walk.torch.sway = view.sway || null;
    if (input.half) walk.half = input.half;
    if (!(dt > 0) || walk.phase === 'caught') return walk.events;
    if (walk.phase === 'home') {
        if (walk.over) return walk.events;
        stepTorch(walk, dt);
        stepEnd(walk, dt);
        stepSky(walk, input, dt);
        return walk.events;
    }
    // (A slow frame is several short moments, or one of them would step over
    // the distance at which it is heard.)
    const parts = Math.ceil(dt / 0.034);
    for (let i = 0; i < parts && walk.phase === 'walking'; i++) {
        const part = dt / parts;
        walk.time += part;
        walk.legTime += part;
        // (Nobody walks about behind the title, or through her.)
        stepMe(walk, isTitle(walk) || (walk.opening && walk.opening.part === 'face') ? {} : input, part);
        stepTorch(walk, part);
        stepLanterns(walk, walk.opening ? {} : input, part);
        if (walk.opening) {
            stepOpening(walk, part);
            stepSky(walk, input, part);
            continue;
        }
        if (walk.show && walk.falter.left === 0) {
            walk.show.time += part;
            if (SHOWS[walk.show.what](walk, walk.show, part)) walk.show = null;
        }
        if (walk.hand) stepHand(walk, part);
        else if (walk.storm) stepStorm(walk, part);
        else if (walk.feint) stepFeint(walk, input, part);
        else if (walk.stutter) stepStutter(walk, part);
        else if (walk.cross) stepCross(walk, part);
        else if (walk.last) {
            if (!walk.show) stepLast(walk, part);
        } else if (!beginCross(walk) && (walk.leg > 0 || walk.crossed)) stepArrivals(walk);
        const { her, smile, blind } = walk.figures;
        // (A FLASH IS A LIGHT, and she does not move in one.)
        const lit = walk.sky.flash > W.sky.strokes.holds;
        if (walk.phase === 'walking' && !lit && (her.mode === 'waiting' || her.mode === 'coming')) stepHer(walk, part);
        if (walk.phase === 'walking' && smile.mode === 'coming') stepSmile(walk, part);
        if (walk.phase === 'walking' && blind.mode === 'coming') stepBlind(walk, part);
        if (walk.phase === 'walking' && !walk.show && !walk.last && !walk.hand && !walk.storm && !walk.feint && !walk.stutter && !walk.cross && !walk.sky.heavy) stepEcho(walk, Math.hypot(input.forward || 0, input.side || 0) > 0.1, part);
        if (walk.phase === 'walking' && !walk.lantern && isHome(walk.me, walk.woods.cabin)) {
            walk.phase = 'home';
            comeHome(walk);
            walk.events.push({ type: 'home' });
        }
        stepPrints(walk);
        if (walk.phase === 'walking') {
            stepStir(walk, input, part);
            stepShapes(walk, part);
        }
        // (Last, for it to know whether she has drawn her breath.)
        stepSky(walk, input, part);
    }
    return walk.events;
}

/**
 * AND THE STORM GOES ON WITHOUT THEM: a moment of the weather and of nothing
 * else, once they have been caught or are home, while there is a card to read.
 * (Steve, 2026-12-27: "let's just keep it rainy and windy throughout". Left as
 * it stood, a gust that was blowing as they were caught blew until they had
 * read it.)
 */
export function stepAfter(walk, dt) {
    if (!(dt > 0)) return;
    walk.events = [];
    stepSky(walk, {}, dt);
    walk.events = [];
}
