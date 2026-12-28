// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * walkers.js - the three who are out there on the walk, and the one rule each
 * of them has. PURE: no three.js and no DOM. walkground.js has the numbers
 * and the light, and walk.js says which of them is awake and when.
 *
 * Steve, of all three figures: "Could we use all three in the game?" They
 * can be, because EACH WANTS SOMETHING DIFFERENT OF A VISITOR:
 *
 *   her     wet hair. MOVES ONLY IN THE DARK. Keep a light on her.
 *   smile   MOVES ONLY IN THE LIGHT. Keep the flashlight off it.
 *   blind   no eyes. MOVES ONLY WHILE THE VISITOR DOES, to the sound of it,
 *           and does not care about light at all. Stand still.
 *
 * Alone each is a rule to learn. Two at once is what to do about it: with
 * her behind and the smile ahead, the light is wanted on one and off the
 * other. With no eyes near there is no backing away from either of them.
 *
 * EVERY ONE OF THEM CAN BE SEEN COMING, and every one is stopped by doing
 * the right thing, from however near. Nothing here is luck.
 *
 * NOBODY IS SEEN TO ARRIVE. A figure is only ever put outside of the picture,
 * behind a trunk, OR PAST WHERE THE FOG CLOSES, and then they come out of it.
 */

import { pointAt, bearingOf, standable, blocked } from './woods.min.js';
import { aimDirection } from './light.min.js';
import { DEG, clamp, mix, flat, moved, wayRound, isBarred, isLit, isBeamed, lightsOf, asideOf } from './walkground.min.js';

/** A figure, nowhere yet. `mode` is `away`, `waiting` (standing where it will
 *  be found), `coming` (awake), `crossing` (going by in front of a light,
 *  crossing.js), `reaching` (her hand is over the flashlight, follow.js),
 *  `shown` (what a lantern shows), `running` (nothing holds it, homeward.js)
 *  or `watching` (at the end, at the cabin). `look` is which head it has. */
export function figureOf(who) {
    return {
        who, mode: 'away', x: 0, z: 0, yaw: 0, look: 0, lit: false, litFor: 0, darkFor: 0, seen: 0, wait: 0, walked: 0, steps: 0,
        // hers
        coming: 0, breath: null, hurry: 0,
        // the smile's
        heat: 0, next: 0, moves: 0, dueAt: 0,
        // the one with no eyes
        mind: 'listen', left: 3, goal: null, going: 0, turning: 0, quiet: 0, sure: 0, known: false, stoop: 0, side: 0
    };
}

export const isThere = (figure) => figure.mode !== 'away';

/** How far a figure is from the visitor, or Infinity if it is nowhere. */
export function gapOf(walk, figure = walk.her) {
    return isThere(figure) ? flat(figure, walk.me) : Infinity;
}

/** It faces whoever it has come for. */
export function face(walk, figure) {
    figure.yaw = bearingOf(walk.me.x - figure.x, walk.me.z - figure.z);
}

/** Stand a figure somewhere, as if it had been there all along. */
export function stand(walk, figure, at, mode) {
    const { moves, seen, steps, walked, who } = figure;
    Object.assign(figure, figureOf(who), { moves, seen, steps, walked, x: at.x, z: at.z, mode });
    face(walk, figure);
}

// ---- Where one is put ------------------------------------------------------------

const spread = (walk, range) => mix(range[0], range[1], walk.random());
const either = (walk) => (walk.random() < 0.5 ? -1 : 1);

/** The ways to put one: each gives a place to try, from where the visitor is
 *  and where they are going (`goal`). */
export const PLACES = Object.freeze({
    /** In front of them, and to be SEEN: she is the first there is. */
    ahead: (walk, goal) => around(walk, goal, spread(walk, [3 * DEG, 13 * DEG]) * either(walk), spread(walk, [walk.W.sees + 0.1, 14])),
    /** A little to one side of the way, to be come upon. */
    aside: (walk, goal) => around(walk, goal, spread(walk, [10 * DEG, 30 * DEG]) * either(walk), spread(walk, [walk.W.sees + 0.1, 14.5])),
    /** Behind, and already coming. */
    behind: (walk, goal) => around(walk, goal, Math.PI + spread(walk, [-50 * DEG, 50 * DEG]), spread(walk, [7.8, 10.5])),
    /** In the way. */
    way: (walk, goal) => around(walk, goal, spread(walk, [-9 * DEG, 9 * DEG]), spread(walk, [walk.W.sees + 0.1, 15.5])),
    /** Off to one side, to be heard before it is seen. */
    wide: (walk, goal) => around(walk, goal, spread(walk, walk.W.blind.wide) * either(walk), spread(walk, walk.W.blind.out))
});

function around(walk, goal, aside, range) {
    const { me } = walk;
    const spot = pointAt(bearingOf(goal.x - me.x, goal.z - me.z) + aside, range);
    return { x: me.x + spot.x, z: me.z + spot.z };
}

/** Whether a figure can be put somewhere: open ground, clear of the lanterns
 *  and everybody else, in the dark, and WHERE IT IS NOT SEEN TO COME: past the
 *  fog, out of the picture, or behind a trunk. (Out of the beam was enough
 *  when the night was black. Now they are a shape on the fog without one.) */
function willDo(walk, figure, at) {
    const { C, W, woods, me } = walk;
    if (Math.hypot(at.x, at.z) > W.me.most || !standable(at.x, at.z, woods, Math.max(0.4, W.girth[figure.who][1]))) return false;
    if (lightsOf(walk, W.her.clear + 0.6).some((light) => flat(at, light) < light.radius)) return false;
    if (walk.lanterns.some((one) => flat(at, one) < 3)) return false;
    if (Object.values(walk.figures).some((one) => one !== figure && isThere(one) && flat(one, at) < 4)) return false;
    const there = { ...figure, ...at, yaw: bearingOf(me.x - at.x, me.z - at.z) };
    if (isLit(walk, there)) return false;
    if (flat(at, me) > W.sees || asideOf(walk, at) > walk.half + 4 * DEG) return true;
    return blocked({ x: me.x, y: C.seat.eyeHeight, z: me.z }, { x: at.x, y: W.eye - 0.1, z: at.z }, woods);
}

/** Put a figure out there, `how`. Returns whether there was anywhere. */
export function putOut(walk, figure, how, goal) {
    for (let i = 0; i < 30; i++) {
        const at = PLACES[how](walk, goal);
        if (!willDo(walk, figure, at)) continue;
        // (No tree between them and one who is there to be seen.)
        if (how === 'ahead' && blocked({ x: walk.me.x, y: walk.W.eye, z: walk.me.z }, { ...at, y: 1.4 }, walk.woods)) continue;
        stand(walk, figure, at, how === 'behind' || figure.who !== 'her' ? 'coming' : 'waiting');
        return true;
    }
    return false;
}

// ---- Going from one place to another -------------------------------------------------

/** One step of `far` meters toward `goal`, round the trunks and the walls and,
 *  for those who stay out of the light, round that. A footstep every `stride`. */
export function go(walk, figure, goal, far, { body, stride, clear = null, run = false, ...shy }) {
    const { woods, solids, me } = walk;
    const { way, side } = wayRound(figure, bearingOf(goal.x - figure.x, goal.z - figure.z), {
        off: flat(goal, figure), body, girth: walk.W.girth[figure.who], woods, solids, side: figure.side, ...shy
    });
    figure.side = side;
    const at = moved(figure, Math.sin(way) * far, -Math.cos(way) * far, body, woods, solids);
    if (clear !== null) for (const light of lightsOf(walk, clear)) {
        const off = flat(at, light);
        if (off >= light.radius) continue;
        const k = off > 1e-6 ? light.radius / off : 0;
        at.x = k ? light.x + (at.x - light.x) * k : light.x + light.radius;
        at.z = k ? light.z + (at.z - light.z) * k : light.z;
    }
    // (Put out of a light all at once it would be seen to jump.)
    const went = flat(at, figure);
    const most = Math.max(far, 0) * 1.6 + 1e-6;
    const k = went > most ? most / went : 1;
    figure.x += (at.x - figure.x) * k;
    figure.z += (at.z - figure.z) * k;
    figure.walked += went * k;
    if (figure.walked >= (figure.steps + 1) * stride) {
        figure.steps = Math.floor(figure.walked / stride);
        walk.events.push({ type: 'step', who: figure.who, x: figure.x, z: figure.z, gap: flat(figure, me), run, n: figure.steps });
    }
}

/** One of them has them. */
export function caught(walk, figure) {
    walk.phase = 'caught';
    walk.by = figure.who;
    walk.events.push({ type: 'caught', who: figure.who });
}

/** What a light on a figure does to its clocks. Returns whether it has just
 *  come on. */
function underLight(figure, lit, dt) {
    // (Not each time the edge of the beam slips off and back.)
    const fresh = lit && !figure.lit && (figure.seen === 0 || figure.darkFor > 0.5);
    figure.lit = lit;
    if (lit) {
        figure.litFor += dt;
        figure.darkFor = 0;
        figure.seen += dt;
    } else {
        figure.darkFor += dt;
        figure.litFor = 0;
    }
    return fresh;
}

// ---- Wet hair ------------------------------------------------------------------------

/** Whether the flashlight, kept on her, is going to go out. */
function isFailing(walk) {
    const { her, falter, W: { falter: Q } } = walk;
    return falter.left === 0 && gapOf(walk, her) <= Q.to && isHeld(walk);
}

/** Whether it is their flashlight that is on her, and not only the light from
 *  the cabin's doorway. (WHEREVER IN IT SHE IS: only the middle of the beam
 *  counted, and at the edge of it she could be kept for ever.) */
const isHeld = (walk) => isBeamed(walk, walk.her) || (walk.torch.on && gapOf(walk) < 1.7 && asideOf(walk, walk.her) < 30 * DEG);

/** SHE IS NOT THERE. She is behind them, and which way to look is what her
 *  breath is for, and she has still to draw it. */
function comeRound(walk) {
    const { her, falter, me, woods, W } = walk;
    const Q = W.falter;
    falter.gone = true;
    falter.used += 1;
    falter.flicks = 0;
    for (let i = 0; i < 40; i++) {
        const spot = pointAt(me.yaw + Math.PI + spread(walk, [-0.5, 0.5]) * (1 + i / 20), spread(walk, Q.behind));
        const at = { x: me.x + spot.x, z: me.z + spot.z };
        if (Math.hypot(at.x, at.z) > W.me.most || !standable(at.x, at.z, woods, 0.3) || lightsOf(walk, W.her.clear).some((light) => flat(at, light) < light.radius)) continue;
        stand(walk, her, at, 'coming');
        her.darkFor = -falter.left;
        return;
    }
    // (With a lantern or a tree wherever that would be, it is in a moment.)
    Object.assign(her, figureOf('her'));
    walk.due.unshift({ who: 'her', how: 'behind', after: 0 });
}

/**
 * THE FLASHLIGHT GIVES OUT while she is held in it (walkground.js `falter`).
 * Returns whether it just has.
 *
 * TWICE AT THE MOST, AND THE SECOND TIME SHE IS NOT THERE (Steve, 2026-12-26:
 * "Figure 1 stays in the flashlight for too long before it teleports"). The
 * first brings her nearer. It was as many times as it took for her to be in
 * their face, which from across a clearing was four, and once she had been
 * round behind them and been found again she could be kept for good.
 *
 * AND SHE DOES NOT GO ROUND THEM FOR EVER. Found again when she has been behind
 * them as often as she will be on this stretch, the light goes and so has she:
 * whoever has learned to find her is not made to go on and on finding her.
 */
function giveOut(walk, dt, gap) {
    const { her, falter, torch, W } = walk;
    const Q = W.falter;
    if (!isFailing(walk)) return false;
    // (All of the time that it has been on her. A hand is never still, and each
    // time the edge of the beam slipped off her it had all to do again.)
    falter.held += dt;
    if (falter.next === null) falter.next = spread(walk, Q.after[Math.min(falter.flicks, Q.after.length - 1)]);
    if (!falter.warned && falter.held > falter.next - Q.warn) {
        falter.warned = true;
        torch.flick = 0.25;
        walk.events.push({ type: 'sputter' });
    }
    if (falter.held <= falter.next) return false;
    const lets = falter.used >= (walk.leg ? Q.times : Q.first);
    Object.assign(falter, { left: spread(walk, Q.out), next: null, warned: false, held: 0, flicks: falter.flicks + 1 });
    torch.on = false;
    walk.events.push({ type: 'falter', lets });
    // (Come only because they left the page, she is gone for good. On the way
    // home as well: there is something else to look at, homeward.js.)
    if (walk.visit || walk.last || lets) {
        walk.visit = false;
        falter.gone = true;
        Object.assign(her, figureOf('her'));
    } else if (gap < Q.face || falter.flicks >= Q.after.length) comeRound(walk);
    else Object.assign(her, { mode: 'coming', hurry: falter.left, darkFor: W.her.grace });
    return true;
}

/**
 * SHE MOVES ONLY IN THE DARK. While any light is on her, the flashlight's,
 * the cabin's or a lantern's, she does not move at all.
 *
 * SHE GOES ROUND BEHIND. In the dark she does not come straight on: she
 * makes for a place at the visitor's back, so whoever looks away from her
 * and looks again finds nobody there.
 *
 * SHE GIVES ONE WARNING. Coming up in the dark she stops a moment, near
 * enough to be heard breathing, and that is the time to turn round.
 *
 * SHE DOES NOT COME INTO THE LIGHT of the cabin or a lit lantern. She stands
 * at the edge of it.
 *
 * AND A FLASHLIGHT DOES NOT HOLD HER FOR EVER (`giveOut`).
 */
export function stepHer(walk, dt) {
    const { her, me, W } = walk;
    const H = W.her;
    const seen = her.seen;
    const gap = flat(her, me);
    if (underLight(her, isLit(walk, her), dt)) walk.events.push({ type: 'found', who: 'her', gap, first: seen === 0, x: her.x, z: her.z });

    const Q = W.falter;
    if (her.lit && giveOut(walk, dt, gap)) return;
    if (her.darkFor > Q.slips) walk.falter.held = 0;
    if (her.mode === 'waiting') {
        her.wait += dt;
        if (!her.lit) face(walk, her);
        if ((her.seen > 0.2 && !her.lit && her.darkFor > 0.7) || her.wait > H.waits) her.mode = 'coming';
        return;
    }
    if (her.lit) return;

    // IN THE DARK.
    face(walk, her);
    her.coming += dt;
    const hurried = her.hurry > 0;
    her.hurry = Math.max(0, her.hurry - dt);
    if (!hurried) her.look = gap > H.looks[0] ? 0 : gap > H.looks[1] ? 1 : 2;
    else her.look = gap > H.looks[1] ? 1 : 2;
    if (her.darkFor < H.grace) return;
    if (gap > H.again) her.breath = null;
    if (hurried && gap <= Q.stop) return;
    if (!hurried && gap < H.near) {
        if (her.breath === null) {
            her.breath = H.breath;
            walk.events.push({ type: 'breath', who: 'her', x: her.x, z: her.z, gap });
        }
        if (her.breath > 0) {
            her.breath = Math.max(0, her.breath - dt);
            return;
        }
    }
    let pace = mix(H.pace[0], H.pace[1], clamp(her.coming / H.eager, 0, 1));
    if (hurried) pace = Q.pace;
    // Round behind, and straight on once she is near.
    const behind = aimDirection(me.yaw, 0);
    const wide = hurried || gap < 4 ? 0 : Math.min(gap * 0.55, H.round);
    go(walk, her, { x: me.x - behind.x * wide, z: me.z - behind.z * wide }, Math.min(pace * dt, hurried ? Math.max(0, gap - Q.stop) : gap),
        { body: H.body, stride: H.step, clear: H.clear, run: hurried });
    face(walk, her);
    if (flat(her, me) < H.touch) {
        her.look = 2;
        caught(walk, her);
    }
}

// ---- The smile -------------------------------------------------------------------------

/**
 * IT MOVES ONLY IN THE LIGHT, and only the flashlight's: she has taught a
 * visitor to keep the light on what frightens them, and this is what that
 * costs. It stands in the way. Found, it lets a moment pass, and then it is
 * nearer, and nearer, A STEP AT A TIME WITH NOTHING IN BETWEEN, and the
 * longer it is lit the faster they come.
 *
 * WITH THE LIGHT OFF IT, IT IS STILL, from however near, and may be walked
 * round.
 *
 * LEFT BEHIND, IT IS AHEAD AGAIN.
 */
export function stepSmile(walk, dt) {
    const { figures: { smile }, me, W } = walk;
    const B = W.smile;
    const seen = smile.seen;
    const gap = flat(smile, me);
    if (underLight(smile, isBeamed(walk, smile, B.heed), dt)) {
        walk.events.push({ type: 'found', who: 'smile', gap, first: seen === 0, x: smile.x, z: smile.z });
    }
    if (!smile.lit) {
        smile.heat = Math.max(0, smile.heat - dt / B.cool);
        smile.next = 0;
        if (smile.darkFor > 0.2) face(walk, smile);
        const goal = walk.goal;
        const behind = Math.abs(asideOf({ me: { ...me, yaw: bearingOf(goal.x - me.x, goal.z - me.z) } }, smile)) > 100 * DEG;
        if (gap > B.lost || (behind && gap > 5)) {
            const hidden = asideOf(walk, smile) > 50 * DEG || gap > B.lost;
            if (hidden && smile.moves < B.moves) {
                smile.moves += 1;
                smile.mode = 'away';
                smile.dueAt = walk.time + B.again;
            }
        }
        return;
    }
    smile.heat = Math.min(1, smile.heat + dt / B.heat);
    if (smile.litFor < B.grace * (1 - smile.heat * 0.7)) return;
    smile.next -= dt;
    if (smile.next > 0) return;
    smile.next = mix(B.every[0], B.every[1], smile.heat);
    go(walk, smile, me, Math.min(B.stride, Math.max(0, gap - B.touch * 0.9)), { body: B.body, stride: B.stride * 0.6, clear: B.clear, run: smile.heat > 0.55 });
    face(walk, smile);
    if (flat(smile, me) < B.touch) {
        smile.look = 1;
        caught(walk, smile);
    }
}

// ---- No eyes ---------------------------------------------------------------------------

/** How long the one with no eyes would be in reaching them, both of them
 *  going on as they are, in seconds. Never, for whoever is walking away. */
export function reachesIn(walk) {
    const { figures: { blind }, me, W: { blind: B } } = walk;
    const gap = flat(blind, me);
    const nearing = B.pace[0] + (me.vx * (blind.x - me.x) + me.vz * (blind.z - me.z)) / (gap || 1);
    return nearing > 0 ? Math.max(0, gap - B.touch) / nearing : Infinity;
}

/**
 * IT MOVES ONLY WHILE THE VISITOR DOES. It has no eyes and comes to the sound
 * of steps, so light is nothing to it, and neither is a lantern's circle,
 * which is the one place she would not follow. It is slower than a walk.
 *
 * STAND STILL AND IT STOPS, one step after they do, wherever it is. It
 * listens, and if there is not another step it goes off ahead, and will hear
 * them again from there. A step while it listens brings it on again.
 *
 * (Steve, 2026-12-24, twice: "it seems to get me every time", and "I don't
 * know how to make it stop chasing me". It used to go on to where the last
 * step was, so whoever did the right thing watched it walk eight meters
 * nearer, took that for the wrong thing, and moved. A RULE HAS TO BE SEEN TO
 * WORK BY WHOEVER IS KEEPING IT.)
 *
 * AND IT BENDS DOWN TO WHOEVER IS STANDING STILL (`stoop`, and stride.js), the
 * nearer it is to them the farther, until its face is a hand or two from
 * theirs. It is only listening. It stands up again to go.
 *
 * A LIGHT ON IT CHANGES NOTHING, AND IS ANSWERED (`found`). It said nothing
 * at all, once, and a visitor with their light on it and it still coming
 * could only think the light was broken.
 */
export function stepBlind(walk, dt) {
    const { figures: { blind }, me, W, heard } = walk;
    const B = W.blind;
    const gap = flat(blind, me);
    if (underLight(blind, isBeamed(walk, blind), dt)) walk.events.push({ type: 'found', who: 'blind', gap, first: !blind.known, x: blind.x, z: blind.z });
    // (Until when it is sure there is nobody there, and it is not to find out
    // that there is from right beside them.)
    const since = walk.time - blind.sure;
    // (NOR WHILE SHE IS IN THE LIGHTNING. Their flashlight is out for that, and
    // nobody is to be asked to stop for something they cannot see.)
    const deaf = Boolean(walk.storm) || (blind.sure > 0 && (since < B.sure[0] || (since < B.sure[1] && gap < B.wakes)));
    const hears = deaf ? B.under : B.hears;
    const walking = me.pace > 0.4;
    const down = blind.mind === 'listen' && blind.known ? clamp((B.stoops[0] - gap) / (B.stoops[0] - B.stoops[1]), 0, 1) : 0;
    blind.stoop += (down - blind.stoop) * (1 - Math.exp(-B.bends * dt));
    blind.quiet = walking ? 0 : blind.quiet + dt;
    const fresh = walking && heard !== null && walk.time - heard.at < B.fresh && gap < hears;
    if (fresh) {
        if (blind.mind !== 'hunt') {
            // Its head comes round first, and a good deal quicker for a step
            // it was already listening for.
            blind.turning = B.turns[blind.mind === 'listen' && blind.known ? 1 : 0];
            blind.sure = 0;
            walk.events.push({ type: 'heard', who: 'blind', x: blind.x, z: blind.z, gap, first: !blind.known });
            blind.known = true;
        }
        blind.mind = 'hunt';
        // TO WHERE THEY ARE GOING, and not to where they were: going to the
        // last step it only ever trailed whoever walked by.
        const speed = Math.hypot(me.vx, me.vz) || 1;
        const ahead = Math.min(gap * B.lead[0], B.lead[1]);
        blind.goal = { x: heard.x + me.vx / speed * ahead, z: heard.z + me.vz / speed * ahead };
        // A step taken within its reach is the last one.
        if (gap < B.touch) {
            blind.look = 2;
            caught(walk, blind);
            return;
        }
    }

    const listen = (range) => {
        blind.mind = 'listen';
        blind.left = spread(walk, range);
        blind.look = 1;
        walk.events.push({ type: 'listen', who: 'blind', x: blind.x, z: blind.z, gap });
    };
    // ONE STEP MORE THAN THEIRS, and it has stopped as well. (Or they have
    // walked out of its hearing.)
    if (blind.mind === 'hunt' && (blind.quiet > B.over || (walking && !fresh))) {
        listen(B.listens);
        return;
    }
    if (blind.mind === 'listen') {
        blind.left -= dt;
        if (blind.left > 0) return;
        // ON TO WHERE THEY WERE GOING, since that is the last it knew of
        // them, and quicker than a walk. (It went off to one side, and what
        // hears them again from beside or behind them, and is slower, is
        // never any nearer: Steve, 2026-12-25, "it doesn't seem to walk
        // toward the user anymore".) A LITTLE TO ONE SIDE, out of the way of
        // whoever has been waiting to go on, and the side it is on already,
        // or it would cross in front of them.
        const way = bearingOf(walk.goal.x - me.x, walk.goal.z - me.z);
        const away = bearingOf(blind.x - me.x, blind.z - me.z);
        const aside = Math.atan2(Math.sin(away - way), Math.cos(away - way));
        const side = Math.abs(aside) > 5 * DEG ? Math.sign(aside) : either(walk);
        const spot = pointAt(way + spread(walk, B.aside) * side, spread(walk, B.off));
        const at = { x: me.x + spot.x, z: me.z + spot.z };
        const out = Math.hypot(at.x, at.z);
        const most = W.me.most - 1;
        blind.goal = out > most ? { x: at.x * most / out, z: at.z * most / out } : at;
        blind.mind = 'roam';
        blind.sure = walk.time;
        blind.going = 0;
        blind.look = 0;
        walk.events.push({ type: 'leaves', who: 'blind', x: blind.x, z: blind.z, gap });
        return;
    }
    blind.look = 0;
    const { goal } = blind;
    const off = flat(blind, goal);
    blind.going += dt;
    // (BESIDE A PLACE IT CANNOT STAND IN, inside of a tree or between two, or
    // where they are standing now, it is there. It would go round and round it.)
    const roams = blind.mind === 'roam';
    const there = off < Math.max(
        roams ? 0.6 : 0, isBarred(goal, B.body, walk.woods, walk.solids) ? B.beside : 0, roams && flat(goal, me) < B.room[0] ? B.room[0] + 0.1 : 0
    );
    if (roams && (there || blind.going > 11)) { listen([1.6, 2.6]); return; }
    if (there) return;
    const pace = B.pace[blind.mind === 'hunt' ? 0 : 1];
    const way = bearingOf(goal.x - blind.x, goal.z - blind.z);
    blind.yaw += clamp(Math.atan2(Math.sin(way - blind.yaw), Math.cos(way - blind.yaw)), -4.5 * dt, 4.5 * dt);
    if (blind.turning > 0) {
        blind.turning -= dt;
        return;
    }
    // ONLY SOMEBODY STANDING STILL IS STOPPED SHORT OF. One that is still
    // making steps for it to go to, it reaches.
    const far = Math.min(pace * dt, off, blind.mind === 'roam' ? Infinity : Math.max(0, gap - (walking ? B.touch * 0.9 : B.stop)));
    // AND ROUND WHOEVER IT IS LEAVING (Steve, 2026-12-27: it "tends to get stuck
    // next to trees", and "its legs move but it stands in one spot"). On its way
    // off it was turned back from them every other frame, and with a tree behind
    // it, that was all it did.
    go(walk, blind, goal, far, { body: B.body, stride: B.step, run: false, ...(blind.mind === 'roam' ? { shy: me, room: B.room } : {}) });
}

/** How much there is to dread this moment, 0 to 1, for the high note. */
export function dreadOf(walk) {
    if (walk.phase !== 'walking') return 0;
    if (walk.last && walk.last.part === 'run') return 1;
    const { her, smile, blind } = walk.figures;
    // (Each time the flashlight stutters she is nearer, and it is not over.)
    let most = walk.storm ? 0.6 : walk.stutter ? 0.3 + 0.2 * walk.stutter.count : 0;
    if (her.mode === 'coming') most = clamp((13 - gapOf(walk, her)) / 11, 0, 1) * (her.lit ? 0.3 : 1);
    if (smile.mode === 'coming') most = Math.max(most, clamp((15 - gapOf(walk, smile)) / 12, 0, 1) * (smile.lit ? 0.45 + 0.55 * smile.heat : 0.2 + smile.heat * 0.3));
    if (blind.mode === 'coming') most = Math.max(most, clamp((9 - gapOf(walk, blind)) / 7.5, 0, 1) * (blind.mind === 'roam' ? 0.5 : 0.95));
    return most;
}
