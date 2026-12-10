// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * farfight.js - the other fight: a titan in the city, far beyond the lanes,
 * fighting soldiers of its own (Steve's QA, 2026-11-25: "another titan
 * fighting another group of soldiers in the background ... as long as it
 * stays back in the city skyline area, and never gets a health bar or turns
 * fully toward the user").
 *
 * ENTIRELY PURE: where it is, what it is doing and who is firing at it, at
 * any moment of the setting's clock, the same every time. farfightview.js
 * draws it. It decides nothing: the rules never hear of it, the gun cannot
 * touch it, and the HUD has no bar for it.
 *
 * IT IS A TITAN, POSED AS ONE. Its build is the rig's, and its climb, its
 * stride, its blows, its stagger and its fall are gait.js's and titans.js's
 * own, so it moves as the titans on the lanes do, only far off.
 *
 * BOUTS. One climbs out of the ground in one of the config's arenas (open
 * ground among the towers, to one side of the lanes, where the seat sees
 * all of it over the nearer towers), fights for a few minutes, and is
 * brought down: it crumples, lies, crumbles and is gone. A while later the
 * next climbs out in the next arena.
 *
 * IT NEVER FACES THE SEAT. Every heading it takes is at least `away` from
 * the way to the seat, so at most it stands side on, and the soldiers it
 * turns on are all on the far side of it.
 */

import { buildOf, jointsOf } from './rig.min.js';
import {
    walkPlacement, standStance, stancePose, kneelPose, blendPose, rootFor, fallPlacement, risePlacement, sinkPlacement, smooth
} from './gait.min.js';
import { riseSeconds, stanceOf, kneelWeight, fallWeight } from './titans.min.js';
import { seeded } from './stone.min.js';
import { cityGround } from './skyline.min.js';

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** An angle brought into -PI to PI. */
export function wrap(angle) {
    return ((((angle + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
}

/** The heading (as a titan's, from +z toward +x) from a point to the seat. */
export function seatward(x, z) {
    return Math.atan2(-x, -z);
}

/** A heading turned out, if it must be, to the nearest one at least `away`
 *  from the way to the seat. */
export function awayFrom(heading, x, z, away) {
    const s = seatward(x, z);
    const d = wrap(heading - s);
    if (Math.abs(d) >= away) return wrap(heading);
    return wrap(s + (d < 0 ? -away : away));
}

/**
 * How far to turn from one heading to another, standing at (x, z), the
 * way round that never passes the seat: the short way, unless the two are
 * either side of the way to the seat, and then the long way, behind it.
 */
export function turnBetween(from, to, x, z) {
    const s = seatward(x, z);
    const a = wrap(from - s);
    const b = wrap(to - s);
    if (Math.sign(a) === Math.sign(b) || a === 0 || b === 0) return b - a;
    return a > 0 ? b + TAU - a : b - TAU - a;
}

/** A stride of `steps` whole steps and the closing half, from `at`. */
function strideFrom(at, heading, steps, build) {
    return {
        from: { x: at.x, z: at.z }, dir: { x: Math.sin(heading), z: Math.cos(heading) }, heading,
        steps, length: (steps + 0.5) * build.step
    };
}

/** Where a stride ends: the hips over both feet, square. */
export function strideEnd(stride) {
    return { x: stride.from.x + stride.dir.x * stride.length, z: stride.from.z + stride.dir.z * stride.length };
}

/** How long a stride takes, at its kind's pace. */
function strideSeconds(stride, build) {
    return (stride.steps + 0.5) * build.stepSeconds;
}

/**
 * Bout `k`, beginning `at` seconds into the setting's clock: everything it
 * will do, worked out at once. `{ k, at, arena, build, ground, posts, moves,
 * rise, fallAt, fallSeconds, lie, ends }`, the times in `moves` and the rest
 * from its own start. `moves` are, in order: its climb, its strides, the
 * turns between, its blows (each at one of the posts, landing at `lands`),
 * the pauses after them, and once its knee.
 */
export function planBout(k, at, config) {
    const F = config.farfight;
    const S = config.strike;
    const random = seeded(F.seed + k * 7919);
    const build = buildOf(F.kind, config.titans);
    const arena = F.arenas[k % F.arenas.length];
    const ground = cityGround(arena.x, arena.z, config);
    const inside = (p) => Math.hypot(p.x - arena.x, p.z - arena.z) <= arena.radius;
    const toward = seatward(arena.x, arena.z);

    // ITS SOLDIERS, round the far side of the arena, spread across it.
    const posts = [];
    for (let i = 0; i < F.posts.count; i++) {
        const spread = lerp(-1, 1, (i + 0.15 + random() * 0.7) / F.posts.count);
        const bearing = wrap(toward + Math.PI + spread * (Math.PI - F.away - F.posts.margin));
        const reach = lerp(F.posts.ring[0], F.posts.ring[1], random());
        posts.push({
            i, kind: F.posts.kinds[i % F.posts.kinds.length],
            x: arena.x + Math.sin(bearing) * reach, z: arena.z + Math.cos(bearing) * reach,
            period: lerp(F.fire.period[0], F.fire.period[1], random()), phase: random() * F.fire.period[1]
        });
    }

    // Where it climbs out, side on to the seat (or a little away), and
    // stepping across the arena's middle as it begins: across the line of
    // sight, so there is room to stride back the other way, where one that
    // had gone straight away from the seat could only come toward it.
    let heading = wrap(toward + (random() < 0.5 ? -1 : 1) * lerp(F.away, F.away + 0.6, random()));
    const back = (strideFrom({ x: 0, z: 0 }, heading, 1, build).length / 2) * lerp(0.8, 1, random());
    let here = { x: arena.x - Math.sin(heading) * back, z: arena.z - Math.cos(heading) * back };
    const first = strideFrom(here, heading, 1, build);
    const rise = riseSeconds(build, config);
    const moves = [{ kind: 'rise', t0: 0, t1: rise, stride: first }];
    let t = rise;
    moves.push({ kind: 'walk', t0: t, t1: t + strideSeconds(first, build), stride: first, blend: 0 });
    t += strideSeconds(first, build);
    here = strideEnd(first);

    const turnTo = (want) => {
        const by = turnBetween(heading, want, here.x, here.z);
        const seconds = Math.abs(by) / F.turn;
        if (seconds > 0.05) {
            moves.push({ kind: 'turn', t0: t, t1: t + seconds, at: here, from: heading, by });
            t += seconds;
        }
        heading = want;
    };

    const fight = lerp(F.fight[0], F.fight[1], random());
    const knee = lerp(0.25, 0.75, random()) * fight;
    let knelt = false;
    while (t < rise + fight) {
        // A blow or two at whoever is firing.
        const blows = 1 + Math.floor(random() * F.blows);
        for (let b = 0; b < blows && t < rise + fight; b++) {
            const post = posts[Math.floor(random() * posts.length)];
            turnTo(awayFrom(Math.atan2(post.x - here.x, post.z - here.z), here.x, here.z, F.away));
            const swing = S.windup + S.swing + S.recover;
            moves.push({ kind: 'strike', t0: t, t1: t + swing, at: here, heading, post: post.i, lands: t + S.windup + S.swing });
            t += swing;
            const pause = lerp(F.pause[0], F.pause[1], random());
            moves.push({ kind: 'stand', t0: t, t1: t + pause, at: here, heading });
            t += pause;
        }
        // Once, part way through, a heavy hit puts it down on a knee.
        if (!knelt && t - rise > knee) {
            knelt = true;
            const seconds = config.stagger.down + config.stagger.rise;
            moves.push({ kind: 'knee', t0: t, t1: t + seconds, at: here, heading, down: random() < 0.5 ? 'L' : 'R' });
            t += seconds;
        }
        // And a step or two somewhere else in the arena: across its middle
        // (a stride is longer than the arena is wide from its middle), or
        // any way at all that keeps it in.
        for (let tries = 0; tries < 10; tries++) {
            const across = Math.atan2(arena.x - here.x, arena.z - here.z) + (random() - 0.5) * 1.4;
            const want = tries < 7 ? across : random() * TAU - Math.PI;
            if (Math.abs(wrap(want - seatward(here.x, here.z))) < F.away) continue;
            const stride = strideFrom(here, want, 1 + Math.floor(random() * F.steps), build);
            if (!inside(strideEnd(stride))) continue;
            turnTo(want);
            moves.push({ kind: 'walk', t0: t, t1: t + strideSeconds(stride, build), stride, blend: F.blend });
            t += strideSeconds(stride, build);
            here = strideEnd(stride);
            break;
        }
    }
    // It falls on its face, so it turns to the arena's middle first (as
    // far as it may), and lies across the open ground and not the towers.
    turnTo(awayFrom(Math.atan2(arena.x - here.x, arena.z - here.z), here.x, here.z, F.away));
    const fallSeconds = config.fall.seconds * Math.sqrt(build.height / 100);
    const lie = config.fall.lie * F.lie;
    const rest = lerp(F.rest[0], F.rest[1], random());
    return {
        k, at, arena, build, ground, posts, moves, rise,
        fallAt: t, fallSeconds, lie, side: random() < 0.5 ? -1 : 1,
        ends: t + fallSeconds + lie + rest
    };
}

/**
 * The bouts as the setting's clock runs: `at(time)` is the bout under way
 * then (or the one still to begin, before the first), each planned once.
 * The same every time for the same config.
 */
export function createBouts(config) {
    const F = config.farfight;
    const made = [planBout(0, F.first, config)];
    return {
        at(time) {
            let i = 0;
            for (;;) {
                const bout = made[i];
                if (time < bout.at + bout.ends || i > 10000) return bout;
                if (!made[i + 1]) made.push(planBout(i + 1, bout.at + bout.ends, config));
                i += 1;
            }
        },
        planned: () => made.length
    };
}

/**
 * THE BOUT BROUGHT TO AN END `t` seconds into it (TASKS T9b, Steve's look at
 * the win: "could we make the titan in the background also fall to the
 * ground?"): its titan falls there and then, from whatever it was doing, as
 * if its soldiers had brought it down as the visitor's last fell. One still
 * climbing out of the ground sinks back into it. A bout whose titan is
 * already falling or down is left as it is, and one not yet begun never
 * climbs out at all (`never`).
 */
export function fellBout(bout, t) {
    if (!(t < bout.fallAt)) return bout;
    // One not yet begun never begins.
    if (t < 0) return { ...bout, fallAt: -Infinity, wear: bout.fallAt, sinks: false, never: true };
    // (Worn down as it was going to be, so its seams and plates do not jump.)
    return { ...bout, fallAt: t, wear: bout.fallAt, sinks: t < bout.rise };
}

/** A standing pose at `at`, facing `heading`, its left foot planted. */
function standing(build, pose, heading, at) {
    const spot = { x: at.x + Math.cos(heading) * build.hipHalf, z: at.z - Math.sin(heading) * build.hipHalf };
    return { pose, place: rootFor(build, pose, heading, spot, 'L'), planted: 'L' };
}

/** The move under way `t` seconds into a bout, or null once it is falling. */
export function moveAt(bout, t) {
    if (t < 0 || t >= bout.fallAt) return null;
    for (const move of bout.moves) if (t < move.t1) return move;
    return bout.moves[bout.moves.length - 1];
}

/** A living titan's pose and place `t` seconds into a bout, from its move. */
function alive(bout, t, config) {
    const { build } = bout;
    const gait = config.gait;
    const move = moveAt(bout, t) || bout.moves[bout.moves.length - 1];
    const u = (t - move.t0) / Math.max(1e-6, move.t1 - move.t0);
    const square = stancePose(build, standStance(gait));
    switch (move.kind) {
        case 'rise':
            return risePlacement(build, move.stride, clamp01(u), gait);
        case 'walk': {
            const walked = Math.min(move.stride.length, (t - move.t0) * build.step / build.stepSeconds);
            const placed = walkPlacement(build, move.stride, walked, gait);
            // Out of standing square and into its stride, over the blend.
            if (!(move.blend > 0) || t - move.t0 >= move.blend) return { pose: placed.pose, place: placed.place, planted: placed.planted };
            const w = smooth((t - move.t0) / move.blend);
            const from = standing(build, square, move.stride.heading, move.stride.from);
            return {
                pose: blendPose(from.pose, placed.pose, w),
                place: {
                    x: lerp(from.place.x, placed.place.x, w), y: lerp(from.place.y, placed.place.y, w),
                    z: lerp(from.place.z, placed.place.z, w), heading: move.stride.heading
                },
                planted: placed.planted
            };
        }
        case 'turn':
            return standing(build, square, wrap(move.from + move.by * smooth(clamp01(u))), move.at);
        case 'strike': {
            const S = config.strike;
            const since = t - move.t0;
            const state = since < S.windup ? 'windup' : since < S.windup + S.swing ? 'striking' : 'recovering';
            const into = state === 'windup' ? since : state === 'striking' ? since - S.windup : since - S.windup - S.swing;
            return standing(build, stancePose(build, stanceOf({ state, t: into }, config)), move.heading, move.at);
        }
        case 'knee': {
            const since = t - move.t0;
            const anchor = move.down === 'L' ? 'R' : 'L';
            const pose = blendPose(square, kneelPose(build, move.down, 0, gait), kneelWeight(since, config.stagger));
            const sign = anchor === 'L' ? 1 : -1;
            const spot = { x: move.at.x + Math.cos(move.heading) * build.hipHalf * sign, z: move.at.z - Math.sin(move.heading) * build.hipHalf * sign };
            return { pose, place: rootFor(build, pose, move.heading, spot, anchor), planted: anchor };
        }
        default:
            return standing(build, square, move.heading, move.at);
    }
}

/**
 * The titan of a bout `t` seconds in: `{ phase, pose, place, share, crumble,
 * out }`, with its place on the city's ground, or null when there is none
 * (before it climbs and after it has crumbled away). `phase` is rise, fight,
 * fall or lie; `share` its health as its seams and plates show it, from
 * whole as it climbs to a sixth as it falls; `out` whether its soldiers can
 * see enough of it to fire.
 */
export function titanAt(bout, t, config) {
    const F = config.farfight;
    if (t < 0 || t >= bout.fallAt + bout.fallSeconds + bout.lie) return null;
    const lift = (placed) => ({ ...placed.place, y: placed.place.y + bout.ground });
    const fought = clamp01((t - bout.rise) / Math.max(1e-6, (bout.wear || bout.fallAt) - bout.rise));
    if (t < bout.fallAt) {
        const placed = alive(bout, t, config);
        const phase = t < bout.rise ? 'rise' : 'fight';
        return {
            phase, pose: placed.pose, place: lift(placed), planted: placed.planted,
            share: 1 - (1 - F.last) * fought, crumble: 0,
            out: phase === 'fight' || t / bout.rise >= F.outAt
        };
    }
    // Brought down where it stood, onto its face, away from the seat (or,
    // felled while still climbing out, back into the ground: fellBout).
    const from = alive(bout, bout.fallAt - 1e-6, config);
    const fall = { t: t - bout.fallAt, seconds: bout.fallSeconds };
    const placed = bout.sinks
        ? sinkPlacement(bout.build, from, fallWeight(fall), config.gait)
        : fallPlacement(bout.build, from, 'crumple', bout.side, fallWeight(fall), config.gait);
    return {
        phase: fall.t < fall.seconds ? 'fall' : 'lie', pose: placed.pose, place: lift(placed), planted: null,
        share: 0, crumble: clamp01((fall.t - fall.seconds) / bout.lie), out: false
    };
}

/** The joints of a bout's titan as `titanAt` has it (rig.js jointsOf), on
 *  the city's ground. */
export function jointsAt(bout, titan) {
    return jointsOf(bout.build, titan.pose, { ...titan.place, y: titan.place.y - bout.ground });
}

/** Where on the titan a post aims (`joints` from `jointsAt`): its chest, or
 *  its head, a little apart for each post. */
export function aimOf(bout, joints, post) {
    const high = post.i % 3 === 0;
    const a = high ? joints.headBase : joints.waist;
    const b = high ? joints.headBase : joints.neckBase;
    const k = ((post.i * 0.37) % 1) * 0.6 + 0.2;
    return [lerp(a[0], b[0], k), lerp(a[1], b[1], k) + bout.ground, lerp(a[2], b[2], k)];
}

/** Whether a post has been silenced at `t`: for `silence` seconds after
 *  a blow lands on it. */
export function silenced(bout, post, t, F) {
    return bout.moves.some((move) => move.kind === 'strike' && move.post === post.i && t >= move.lands && t < move.lands + F.silence);
}

/** Whether a post is firing `t` seconds into a bout: while the titan is out,
 *  not silenced, and in one of its bursts. */
export function firing(bout, post, t, titan, F) {
    if (!titan || !titan.out) return false;
    if (silenced(bout, post, t, F)) return false;
    const u = (t + post.phase) / post.period;
    return u - Math.floor(u) < F.fire.duty;
}

/** The starts of a post's bursts in (a, b], seconds into the bout. */
export function burstsBetween(post, a, b) {
    const out = [];
    const first = Math.floor((a + post.phase) / post.period) + 1;
    for (let n = first; n * post.period - post.phase <= b; n++) out.push(n * post.period - post.phase);
    return out;
}

/**
 * The tracers of a firing post at `t`: `dashes` streaks along the line from
 * its muzzle to its aim, moving up it at `speed`, each `{ from, to }`.
 */
export function tracersOf(post, ground, aim, t, T) {
    const muzzle = [post.x, ground + T.muzzle, post.z];
    const d = [aim[0] - muzzle[0], aim[1] - muzzle[1], aim[2] - muzzle[2]];
    const length = Math.hypot(d[0], d[1], d[2]) || 1;
    const out = [];
    for (let j = 0; j < T.dashes; j++) {
        const s = (((t * T.speed) / length + j / T.dashes + post.i * 0.13) % 1) * length;
        const s0 = Math.max(0, s - T.length);
        out.push({
            from: [muzzle[0] + (d[0] * s0) / length, muzzle[1] + (d[1] * s0) / length, muzzle[2] + (d[2] * s0) / length],
            to: [muzzle[0] + (d[0] * s) / length, muzzle[1] + (d[1] * s) / length, muzzle[2] + (d[2] * s) / length]
        });
    }
    return out;
}
