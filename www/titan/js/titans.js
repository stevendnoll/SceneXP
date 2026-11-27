// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * titans.js - one titan's life.
 *
 * ENTIRELY PURE. No THREE, no DOM, no clock. A titan is a plain object of
 * numbers, and everything here is a function of one.
 *
 *     released -> rising -> walking -> at the line: waiting -> windup -> striking -> recovering -> waiting ...
 *                              |                       |
 *                              +------ staggered ------+          anything living -> falling -> gone
 *
 * IT CLIMBS OUT OF THE GROUND BEFORE IT WALKS (config `rise`; Steve's look
 * at T6). A titan is released under the head of its lane and spends its
 * first seconds coming up out of it. It is in the fight from the moment it
 * breaks the surface: what is above the ground can be hit. Its knees do
 * not fold while it climbs, and one killed in the pit sinks back into it.
 *
 * WHERE IT IS, IS WORKED OUT, NEVER STORED. A titan keeps how far its stride
 * has carried it, which state it is in, and how long it has been there.
 * `poseOf` turns those into a pose and a place, the same answer every time,
 * and both the rules (to score a round) and the view (to draw it) ask that
 * one function. There is no second copy of a titan's position to drift.
 *
 * IT THROWS AS IT WALKS (config `rubble`, rubble.js). At each of its kind's
 * distances it winds an arm up, in its stride, and hurls a boulder at the
 * line. The boulder is the rules' from the moment it leaves the hand
 * (sim.js). A knee folded during the wind-up stops the throw, and it winds
 * up again once it is walking.
 *
 * A STRIKE ONLY EVER FOLLOWS A COMPLETE WIND-UP (PRD 8.7.3). The only road
 * to `striking` is out of the end of `windup`, so the emplacement is never
 * hurt by something the visitor could not have seen coming. A stagger
 * cancels either, and a staggered titan starts its wait again.
 *
 * A DEAD TITAN IS NOT A TARGET AND NOT A THREAT, AT ONCE (PRD 8.8.4). It
 * stays in the list while it falls and lies, for the view, with `fall` set.
 * Nothing steps it but the fall's own clock.
 *
 * A BLAST ROCKS IT (config `reel`, Steve's QA of 2026-11-25). A rocket, a
 * fuel blast or an air strike that does not kill it leans it back and over,
 * away from the blast, for a second. The lean is part of its pose, so it is
 * scored as it is drawn. A titan felled while it rocks falls from the lean
 * it had.
 */

import { laneFor, lanePoint, rangeOf, stageAt } from './field.min.js';
import { buildOf, jointsOf } from './rig.min.js';
import {
    walkPlacement, plantedSpot, standStance, mixStance, stancePose, kneelPose,
    blendPose, rootFor, fallPlacement, risePlacement, sinkPlacement, throwPose, smooth, settlePlacement, stompPlacement
} from './gait.min.js';
import { throwsOf, throwSeconds } from './rubble.min.js';

const other = (which) => (which === 'L' ? 'R' : 'L');
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** How long a titan at the line waits between the end of one blow and the
 *  start of the next wind-up, so a whole cycle is `strike.every` seconds. */
export function waitOf(strike) {
    return Math.max(0, strike.every - strike.windup - strike.swing - strike.recover);
}

/** Half the width a build takes up at the line: a shoulder and an arm. */
export function halfWidthOf(build) {
    return build.shoulderHalf + build.thick.upperArm[0] / 2;
}

/** The lane a kind walks, by the lane's id (field.js laneFor). */
export function laneOf(kind, laneId, config) {
    const spec = config.lanes.find((lane) => lane.id === laneId) || config.lanes[0];
    const kindSpec = config.titans.kinds[kind] || config.titans.kinds.walker;
    return laneFor(spec, config.stages.release, kindSpec.step, kindSpec.back || 0);
}

/**
 * Whether two titans would stand shoulder into shoulder at the line. The
 * lanes fan out, but a broad titan beside another broad one still wants
 * more room than they leave, so waves.js holds one back while it would.
 */
export function crowds(a, b) {
    const apart = Math.hypot(a.lane.to.x - b.lane.to.x, a.lane.to.z - b.lane.to.z);
    return apart < halfWidthOf(a.build) + halfWidthOf(b.build);
}

/** How long a build takes to climb out of the ground: longer for a taller
 *  one, by the square root of its height. */
export function riseSeconds(build, config) {
    return config.rise.seconds * Math.sqrt(build.height / 100);
}

/**
 * A titan, just released: under the ground at the far end of its lane, and
 * about to climb out of it. `level` is the difficulty's entry in the
 * config. With `risen`, it is already out and walking, for a screenshot
 * state or a test that is about something else.
 */
export function createTitan(id, entry, config, level, { risen = false } = {}) {
    const spec = config.titans.kinds[entry.kind] || config.titans.kinds.walker;
    const build = buildOf(entry.kind, config.titans);
    const lane = laneOf(build.kind, entry.lane, config);
    const health = Math.round(spec.health * level.titanHealth);
    return {
        id,
        kind: build.kind,
        laneId: lane.id,
        build,
        lane,
        hp: health,
        maxHp: health,
        // Steps come this much sooner. Never a speed added to a position.
        speed: level.titanSpeed,
        blow: spec.strike * level.titanDamage,
        state: risen ? 'walking' : 'rising',
        t: 0,
        // How long its climb takes, and how many of the climb's moments
        // have been told.
        rise: riseSeconds(build, config),
        told: risen ? config.rise.moments.length : 0,
        // The distances it throws at, how many it has thrown, and the
        // throw under way: `{ t, side, flung }`, or null.
        throws: throwsOf(build.kind, level, config.rubble),
        thrown: 0,
        throwing: null,
        walked: 0,
        range: rangeOf(lane.from),
        stage: 'hidden',
        // Damage taken on each knee since it last gave way, and what the
        // next stagger needs.
        knee: { L: 0, R: 0 },
        // How far down its lane it may walk this step, behind another in
        // the same lane (sim.js, Chaos), or null.
        hold: null,
        need: config.stagger.need,
        staggers: 0,
        stagger: null,
        // Rocked by a blast: `{ from, to, t }` (`reelOf`), or null.
        reel: null,
        fall: null,
        gone: false
    };
}

/** Whether a titan is still in the fight. */
export function isLiving(titan) {
    return !titan.fall && !titan.gone;
}

// ---- One step ---------------------------------------------------------------------

function footfall(titan, which, spot, events) {
    events.push({ type: 'footfall', id: titan.id, foot: which, x: spot.x, z: spot.z, range: rangeOf(spot) });
}

function walk(titan, dt, config, events) {
    const { build, lane } = titan;
    const before = titan.walked;
    let to = before + (build.step * titan.speed / build.stepSeconds) * dt;
    // HELD BEHIND THE ONE AHEAD in its lane (Chaos, sim.js `hold`): no
    // further than `hold` meters down it, and stopped on a whole step, as a
    // foot comes down, so it stands on both feet and not on one with the
    // other in the air. Never back the way it came.
    if (typeof titan.hold === 'number') {
        to = Math.min(to, Math.max(before, Math.floor(titan.hold / build.step) * build.step));
    }
    titan.walked = Math.min(lane.length, to);

    // A foot comes down at the start of each whole step: the one that step
    // is planted on.
    const first = Math.floor(before / build.step) + 1;
    const last = Math.min(lane.steps, Math.floor(titan.walked / build.step));
    for (let k = first; k <= last; k++) {
        const which = k % 2 === 0 ? 'L' : 'R';
        footfall(titan, which, plantedSpot(build, lane, k, which), events);
    }

    titan.range = rangeOf(lanePoint(lane, titan.walked));
    const stage = stageAt(titan.range, config.stages);
    if (stage !== titan.stage) {
        titan.stage = stage;
        events.push({ type: 'stage', id: titan.id, stage, range: titan.range });
    }

    if (titan.walked >= lane.length) {
        // The closing half step ends with the other foot set down beside it.
        const which = other(lane.steps % 2 === 0 ? 'L' : 'R');
        footfall(titan, which, lanePoint(lane, lane.length, which === 'L' ? build.hipHalf : -build.hipHalf), events);
        titan.state = 'waiting';
        titan.t = 0;
        // At the line its arms are the strike's.
        titan.throwing = null;
        events.push({ type: 'arrived', id: titan.id });
    }
}

/**
 * One step of a titan's throwing. A walking titan begins a wind-up when it
 * comes within its next distance, and the throw under way moves on. The
 * boulder leaves its hand on the step the fling ends (`throw`, which sim.js
 * makes a boulder of), and that is when the throw is counted: a wind-up
 * that is stopped is not a throw, and is begun again later.
 *
 * A STOPPED THROW IS LOWERED, NOT DROPPED. A knee folded in the wind-up
 * stops it (`stopped` is when), and the arm then comes back down over the
 * follow-through's time, so nothing jumps.
 */
function hurl(titan, dt, config, events) {
    const R = config.rubble;
    const throwing = titan.throwing;
    if (!throwing) {
        if (titan.state !== 'walking' || titan.stagger) return;
        if (titan.thrown >= titan.throws.length || titan.range > titan.throws[titan.thrown]) return;
        // One arm and then the other.
        titan.throwing = { t: 0, side: titan.thrown % 2 === 0 ? 'R' : 'L', flung: false, stopped: null };
        events.push({ type: 'throw-windup', id: titan.id, side: titan.throwing.side, seconds: R.windup + R.fling });
        return;
    }
    throwing.t += dt;
    if (throwing.stopped !== null) {
        if (throwing.t >= throwing.stopped + R.follow) titan.throwing = null;
        return;
    }
    if (!throwing.flung && throwing.t >= R.windup + R.fling) {
        throwing.flung = true;
        titan.thrown += 1;
        events.push({ type: 'throw', id: titan.id, side: throwing.side });
    }
    if (throwing.t >= throwSeconds(R)) titan.throwing = null;
}

/** How far through its climb a titan is, 0 to 1 (1 for one that is out). */
export function riseShare(titan) {
    return titan.state === 'rising' ? clamp01(titan.t / titan.rise) : 1;
}

/**
 * One step of a climb. Each of the config's moments is told once as the
 * climb passes it (`breach`, with where and how tall, for whoever draws the
 * ground breaking), and at the end the titan is walking.
 */
function climb(titan, dt, config, events) {
    titan.t += dt;
    const share = titan.t / titan.rise;
    const moments = config.rise.moments;
    while (titan.told < moments.length && share >= moments[titan.told].at) {
        events.push({
            type: 'breach', id: titan.id, kind: titan.kind, moment: moments[titan.told].kind,
            x: titan.lane.from.x, z: titan.lane.from.z, height: titan.build.height, range: rangeOf(titan.lane.from)
        });
        titan.told += 1;
    }
    if (titan.t >= titan.rise) {
        // What is left of the step goes into the walk, so nothing is lost.
        const over = titan.t - titan.rise;
        titan.state = 'walking';
        titan.t = 0;
        events.push({ type: 'risen', id: titan.id });
        if (over > 0) walk(titan, over, config, events);
    }
}

/**
 * One step of one titan. Returns the damage it did to the emplacement this
 * step, which is nothing except on the step a blow lands.
 */
export function stepTitan(titan, dt, config, events) {
    if (titan.gone) return 0;
    if (titan.fall) {
        titan.fall.t += dt;
        if (titan.fall.t >= titan.fall.seconds + config.fall.lie) {
            titan.gone = true;
            events.push({ type: 'gone', id: titan.id });
        }
        return 0;
    }
    if (titan.reel) {
        titan.reel.t += dt;
        if (titan.reel.t >= config.reel.up + config.reel.back) titan.reel = null;
    }
    hurl(titan, dt, config, events);
    if (titan.stagger) {
        const s = titan.stagger;
        s.t += dt;
        if (s.t >= config.stagger.down + config.stagger.rise) {
            titan.state = s.from === 'walk' ? 'walking' : 'waiting';
            titan.t = 0;
            titan.stagger = null;
            events.push({ type: 'rise', id: titan.id });
        }
        return 0;
    }

    const strike = config.strike;
    switch (titan.state) {
        case 'rising':
            climb(titan, dt, config, events);
            return 0;
        case 'walking':
            walk(titan, dt, config, events);
            return 0;
        case 'waiting':
            titan.t += dt;
            if (titan.t >= waitOf(strike)) {
                titan.state = 'windup';
                titan.t -= waitOf(strike);
                // How long the visitor has before the blow lands.
                events.push({ type: 'windup', id: titan.id, seconds: strike.windup + strike.swing });
            }
            return 0;
        case 'windup':
            titan.t += dt;
            if (titan.t >= strike.windup) {
                titan.state = 'striking';
                titan.t -= strike.windup;
            }
            return 0;
        case 'striking':
            titan.t += dt;
            if (titan.t >= strike.swing) {
                titan.state = 'recovering';
                titan.t -= strike.swing;
                events.push({ type: 'strike', id: titan.id, damage: titan.blow });
                return titan.blow;
            }
            return 0;
        default:
            titan.t += dt;
            if (titan.t >= strike.recover) {
                titan.state = 'waiting';
                titan.t -= strike.recover;
            }
            return 0;
    }
}

// ---- Being hurt ---------------------------------------------------------------------

/** The fall a killing blow earns (PRD 8.8.3). One still climbing out of
 *  the ground has nowhere to fall: it sinks back into it. */
export function fallFor(zone, cause, state = 'walking') {
    if (state === 'rising') return 'sink';
    if (cause === 'air' || cause === 'rockets' || cause === 'fuel') return 'blast';
    if (zone === 'head' || zone === 'neck') return 'topple';
    return 'crumple';
}

function stagger(titan, down, config, events) {
    const gait = config.gait;
    const { build, lane } = titan;
    const from = titan.state === 'walking' ? 'walk' : 'line';
    const cancelled = titan.state === 'windup' || titan.state === 'striking';
    let anchor;
    let ahead;
    let stance = null;
    if (from === 'walk') {
        // It goes down on whichever foot is on the ground. If that is the
        // good leg, the foot stays where it is under the hips. If it is the
        // struck one, the body falls forward onto that knee and the other
        // leg comes through to catch it.
        const placed = walkPlacement(build, lane, titan.walked, gait);
        anchor = placed.planted;
        if (anchor === down) {
            ahead = gait.kneel.lunge * build.leg;
        } else {
            const joints = jointsOf(build, placed.pose, placed.place);
            const ankle = joints[`ankle${anchor}`];
            const hip = joints[`hip${anchor}`];
            ahead = (ankle[0] - hip[0]) * lane.dir.x + (ankle[2] - hip[2]) * lane.dir.z;
        }
    } else {
        anchor = other(down);
        ahead = 0;
        stance = stanceOf(titan, config);
    }
    titan.stagger = { down, t: 0, from, anchor, ahead, stance };
    // Down on a knee, it throws nothing: a wind-up is stopped and the arm
    // comes down, and one that had already let go finishes as it would.
    if (titan.throwing && !titan.throwing.flung && titan.throwing.stopped === null) {
        titan.throwing.stopped = titan.throwing.t;
        events.push({ type: 'throw-stopped', id: titan.id });
    }
    titan.state = 'staggered';
    titan.t = 0;
    titan.knee[down] = 0;
    titan.need *= config.stagger.grow;
    titan.staggers += 1;
    events.push({ type: 'stagger', id: titan.id, knee: down, cancelled, seconds: config.stagger.down + config.stagger.rise });
}

/** What rocks a titan when it is hurt (config `reel`): a blast. */
export const REELS = Object.freeze(['rockets', 'fuel', 'air']);

/**
 * How far a blast has a titan rocked, `{ x, z }` radians of chest (lean
 * back and tip over), for its `reel` `{ from, to, t }`: from where it was
 * toward `to` over `up` seconds, and back to upright over `back`. Nothing
 * for no reel.
 */
export function reelOf(reel, spec) {
    if (!reel) return { x: 0, z: 0 };
    if (reel.t < spec.up) {
        const u = smooth(reel.t / spec.up);
        return { x: reel.from.x + (reel.to.x - reel.from.x) * u, z: reel.from.z + (reel.to.z - reel.from.z) * u };
    }
    const left = 1 - smooth((reel.t - spec.up) / spec.back);
    return { x: reel.to.x * left, z: reel.to.z * left };
}

/**
 * Rock a titan with a blast worth `amount`, thrown `away` (+1 or -1, as a
 * fall is): back, and over to the side away from it. From wherever it is
 * already rocked to, so a second blast never jumps it.
 */
export function reelBy(titan, amount, away, config) {
    const spec = config.reel;
    const share = Math.min(1, amount / spec.full);
    if (!(share >= spec.least)) return;
    const from = reelOf(titan.reel, spec);
    // Rotation about +Z by a positive angle takes the top toward -X, so a
    // blast on its +X side (`away` +1) tips it the positive way.
    titan.reel = { from, to: { x: -spec.lean * share, z: spec.tip * share * (away === -1 ? -1 : 1) }, t: 0 };
}

/**
 * Hurt a titan. `hit` is `{ amount, zone, side, cause, away }`: the damage
 * after its multiplier, the zone and side it landed on, what did it, and
 * for a blast which way the titan is thrown (+1 or -1). Returns the damage
 * that counted. Nothing counts against a titan that is already falling.
 */
export function hurtTitan(titan, hit, config, events) {
    if (!isLiving(titan) || !(hit.amount > 0)) return 0;
    const dealt = Math.min(titan.hp, hit.amount);
    titan.hp -= dealt;
    if (titan.hp <= 0) {
        titan.hp = 0;
        const kind = fallFor(hit.zone, hit.cause, titan.state);
        titan.fall = {
            kind,
            side: hit.away === -1 ? -1 : 1,
            t: 0,
            // A taller titan has further to fall, or to sink.
            seconds: (kind === 'sink' ? config.rise.sink : config.fall.seconds) * Math.sqrt(titan.build.height / 100)
        };
        events.push({ type: 'death', id: titan.id, kind: titan.kind, fall: kind, zone: hit.zone, cause: hit.cause });
        return dealt;
    }
    if (REELS.includes(hit.cause)) reelBy(titan, hit.amount, hit.away, config);
    // A knee gives way when it has taken enough, unless the titan is
    // already down. Damage to a knee while it is down is still damage, and
    // does not count toward the next time. Nor does damage to one while
    // the titan is climbing out of the ground: there is nothing for it to
    // fall onto yet.
    if (hit.zone === 'knee' && hit.side && !titan.stagger && titan.state !== 'rising') {
        titan.knee[hit.side] += hit.amount;
        if (titan.knee[hit.side] >= titan.need) stagger(titan, hit.side, config, events);
    }
    return dealt;
}

// ---- Where it is ---------------------------------------------------------------------

/** The stance a titan at the line is holding (gait.js stancePose). */
export function stanceOf(titan, config) {
    const gait = config.gait;
    const stand = standStance(gait);
    const strike = config.strike;
    switch (titan.state) {
        case 'windup':
            // Up in the first part of the wind-up and held there, so the
            // telegraph is a pose and not a blur.
            return mixStance(stand, gait.stances.windup, smooth(titan.t / (strike.windup * 0.6)));
        case 'striking': {
            const u = clamp01(titan.t / strike.swing);
            return mixStance(gait.stances.windup, gait.stances.strike, u * u);
        }
        case 'recovering':
            return mixStance(gait.stances.strike, stand, smooth(titan.t / strike.recover));
        default:
            return stand;
    }
}

/** How far down onto its knee a staggered titan is, 0 to 1. */
export function kneelWeight(t, stagger) {
    if (t >= stagger.down) return 1 - smooth((t - stagger.down) / stagger.rise);
    return smooth(t / stagger.fall);
}

/** A walking pose with the throwing arm where its throw has it, if it is
 *  throwing. */
function thrown(titan, pose, config) {
    const throwing = titan.throwing;
    return throwing ? throwPose(pose, throwing.side, throwing.t, config.rubble, throwing.stopped) : pose;
}

/** A living titan's pose and place, rocked by any blast it is reeling from:
 *  the chest leans, and the head leans as far again by `head`. */
function living(titan, config) {
    const alive = upright(titan, config);
    if (!titan.reel) return alive;
    const by = reelOf(titan.reel, config.reel);
    const chest = alive.pose.chest || {};
    const head = alive.pose.head || {};
    const more = config.reel.head;
    const pose = {
        ...alive.pose,
        chest: { ...chest, x: (chest.x || 0) + by.x, z: (chest.z || 0) + by.z },
        head: { ...head, x: (head.x || 0) + by.x * more, z: (head.z || 0) + by.z * more }
    };
    return { ...alive, pose };
}

function upright(titan, config) {
    const gait = config.gait;
    const { build, lane } = titan;
    if (titan.stagger) {
        const s = titan.stagger;
        const kneel = kneelPose(build, s.down, s.ahead, gait);
        const w = kneelWeight(s.t, config.stagger);
        if (s.from === 'walk') {
            const base = walkPlacement(build, lane, titan.walked, gait);
            const pose = blendPose(thrown(titan, base.pose, config), kneel, w);
            return { pose, place: rootFor(build, pose, lane.heading, base.spot, s.anchor), planted: s.anchor };
        }
        // It went down out of whatever it was doing, and gets up to standing.
        const rising = s.t >= config.stagger.down;
        const pose = blendPose(stancePose(build, rising ? standStance(gait) : s.stance), kneel, w);
        const spot = lanePoint(lane, lane.length, s.anchor === 'L' ? build.hipHalf : -build.hipHalf);
        return { pose, place: rootFor(build, pose, lane.heading, spot, s.anchor), planted: s.anchor };
    }
    if (titan.state === 'rising') {
        const placed = risePlacement(build, lane, titan.t / titan.rise, gait);
        return { pose: placed.pose, place: placed.place, planted: placed.planted };
    }
    if (titan.state === 'walking') {
        const placed = walkPlacement(build, lane, titan.walked, gait);
        return { pose: thrown(titan, placed.pose, config), place: placed.place, planted: placed.planted };
    }
    const pose = stancePose(build, stanceOf(titan, config));
    const spot = lanePoint(lane, lane.length, build.hipHalf);
    return { pose, place: rootFor(build, pose, lane.heading, spot, 'L'), planted: 'L' };
}

/**
 * One step of a titan still standing when the line falls (TASKS T9c): it
 * stops what it was doing and eases to standing where it is (`settle`, the
 * seconds since, which poseOf turns into a pose), and one still climbing
 * out of the ground goes on climbing to the top. No blow, no throw, no
 * step: nothing it does now is heard or felt.
 */
export function settleTitan(titan, dt) {
    if (titan.state === 'rising') {
        titan.t = Math.min(titan.rise, titan.t + dt);
        return;
    }
    titan.settle = (titan.settle || 0) + dt;
}

/** How far down a falling titan is, 0 to 1. It gathers speed as it goes. */
export function fallWeight(fall) {
    const u = clamp01(fall.t / fall.seconds);
    return u * u;
}

/**
 * A titan's pose and place, now: `{ pose, place, planted }`. The rules score
 * rounds against this and the view draws it.
 */
export function poseOf(titan, config) {
    const alive = living(titan, config);
    if (!titan.fall) {
        // The line has fallen: it eases to standing where it is (T9c), and
        // the one the ending has chosen then stamps (`stomp`, 0 to 1).
        if (titan.settle !== undefined && titan.state !== 'rising') {
            if (titan.stomp > 0) {
                const square = settlePlacement(titan.build, alive, 1, config.gait);
                return stompPlacement(titan.build, square, titan.stomp, config.gait);
            }
            return settlePlacement(titan.build, alive, titan.settle / config.gait.settle, config.gait);
        }
        return alive;
    }
    if (titan.fall.kind === 'sink') {
        const sunk = sinkPlacement(titan.build, alive, fallWeight(titan.fall), config.gait);
        return { pose: sunk.pose, place: sunk.place, planted: null };
    }
    const fallen = fallPlacement(titan.build, alive, titan.fall.kind, titan.fall.side, fallWeight(titan.fall), config.gait);
    return { pose: fallen.pose, place: fallen.place, planted: null };
}
