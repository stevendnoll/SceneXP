// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * titans.js - one titan's life.
 *
 * ENTIRELY PURE. No THREE, no DOM, no clock. A titan is a plain object of
 * numbers, and everything here is a function of one.
 *
 *     released -> walking -> at the line: waiting -> windup -> striking -> recovering -> waiting ...
 *                    |                       |
 *                    +------ staggered ------+          anything living -> falling -> gone
 *
 * WHERE IT IS, IS WORKED OUT, NEVER STORED. A titan keeps how far its stride
 * has carried it, which state it is in, and how long it has been there.
 * `poseOf` turns those into a pose and a place, the same answer every time,
 * and both the rules (to score a round) and the view (to draw it) ask that
 * one function. There is no second copy of a titan's position to drift.
 *
 * A STRIKE ONLY EVER FOLLOWS A COMPLETE WIND-UP (PRD 8.7.3). The only road
 * to `striking` is out of the end of `windup`, so the emplacement is never
 * hurt by something the visitor could not have seen coming. A stagger
 * cancels either, and a staggered titan starts its wait again.
 *
 * A DEAD TITAN IS NOT A TARGET AND NOT A THREAT, AT ONCE (PRD 8.8.4). It
 * stays in the list while it falls and lies, for the view, with `fall` set.
 * Nothing steps it but the fall's own clock.
 */

import { laneFor, lanePoint, rangeOf, stageAt } from './field.min.js';
import { buildOf, jointsOf } from './rig.min.js';
import {
    walkPlacement, plantedSpot, standStance, mixStance, stancePose, kneelPose,
    blendPose, rootFor, fallPlacement, smooth
} from './gait.min.js';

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

/**
 * A titan, just released: walking, invisible, at the far end of its lane.
 * `level` is the difficulty's entry in the config.
 */
export function createTitan(id, entry, config, level) {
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
        state: 'walking',
        t: 0,
        walked: 0,
        range: rangeOf(lane.from),
        stage: 'hidden',
        // Damage taken on each knee since it last gave way, and what the
        // next stagger needs.
        knee: { L: 0, R: 0 },
        need: config.stagger.need,
        staggers: 0,
        stagger: null,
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
    titan.walked = Math.min(lane.length, before + (build.step * titan.speed / build.stepSeconds) * dt);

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
        events.push({ type: 'arrived', id: titan.id });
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

/** The fall a killing blow earns (PRD 8.8.3). */
export function fallFor(zone, cause) {
    if (cause === 'air' || cause === 'rockets') return 'blast';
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
    titan.state = 'staggered';
    titan.t = 0;
    titan.knee[down] = 0;
    titan.need *= config.stagger.grow;
    titan.staggers += 1;
    events.push({ type: 'stagger', id: titan.id, knee: down, cancelled, seconds: config.stagger.down + config.stagger.rise });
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
        const kind = fallFor(hit.zone, hit.cause);
        titan.fall = {
            kind,
            side: hit.away === -1 ? -1 : 1,
            t: 0,
            // A taller titan has further to fall.
            seconds: config.fall.seconds * Math.sqrt(titan.build.height / 100)
        };
        events.push({ type: 'death', id: titan.id, kind: titan.kind, fall: kind, zone: hit.zone, cause: hit.cause });
        return dealt;
    }
    // A knee gives way when it has taken enough, unless the titan is
    // already down. Damage to a knee while it is down is still damage, and
    // does not count toward the next time.
    if (hit.zone === 'knee' && hit.side && !titan.stagger) {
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

function living(titan, config) {
    const gait = config.gait;
    const { build, lane } = titan;
    if (titan.stagger) {
        const s = titan.stagger;
        const kneel = kneelPose(build, s.down, s.ahead, gait);
        const w = kneelWeight(s.t, config.stagger);
        if (s.from === 'walk') {
            const base = walkPlacement(build, lane, titan.walked, gait);
            const pose = blendPose(base.pose, kneel, w);
            return { pose, place: rootFor(build, pose, lane.heading, base.spot, s.anchor), planted: s.anchor };
        }
        // It went down out of whatever it was doing, and gets up to standing.
        const rising = s.t >= config.stagger.down;
        const pose = blendPose(stancePose(build, rising ? standStance(gait) : s.stance), kneel, w);
        const spot = lanePoint(lane, lane.length, s.anchor === 'L' ? build.hipHalf : -build.hipHalf);
        return { pose, place: rootFor(build, pose, lane.heading, spot, s.anchor), planted: s.anchor };
    }
    if (titan.state === 'walking') {
        const placed = walkPlacement(build, lane, titan.walked, gait);
        return { pose: placed.pose, place: placed.place, planted: placed.planted };
    }
    const pose = stancePose(build, stanceOf(titan, config));
    const spot = lanePoint(lane, lane.length, build.hipHalf);
    return { pose, place: rootFor(build, pose, lane.heading, spot, 'L'), planted: 'L' };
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
    if (!titan.fall) return alive;
    const fallen = fallPlacement(titan.build, alive, titan.fall.kind, titan.fall.side, fallWeight(titan.fall), config.gait);
    return { pose: fallen.pose, place: fallen.place, planted: null };
}
