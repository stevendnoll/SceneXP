// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * charge.js - a lost run's last titan (TASKS T9c, PRD 13.1): the nearest one
 * standing turns to the gun, charges it, and stamps on it. (Steve, having
 * seen the camera put on the ground under a fade: "What if the losing
 * animation starts with the first-person view from the live gameplay, and
 * then we have the closest titan step over the embankment and then stomp
 * down on the user? If a titan is far away when the game ends then we'll
 * need them to basically run/charge toward the user so the animation
 * doesn't take too much time.")
 *
 * ENTIRELY PURE. A plan is made once, as the line falls, from where the
 * titan was (`chargeOf`), and from it where the titan is at any moment of
 * the ending (`chargeAt`): the rules hold it (titans.js poseOf), the view
 * draws it, and the camera watches it (finale.js lostAt). Its footfalls
 * (`plan.falls`) are the rules' to tell, so the seat feels each one.
 *
 * THREE PARTS, each beginning exactly where the last left it:
 *
 *   gather   it stops what it was doing, turns on its planted foot to face
 *            the gun, and stands square, leaning in (`charge.gather`)
 *   charge   a half step off (gait.js openPose), whole strides (walkPose),
 *            and a half step to stand (closePose), on a gait of its own
 *            (`charge.gait`: leaning in, knees high, arms pumping). Every
 *            stride the same length, as few as keep each under `stride` of
 *            its leg, each taking `pace` seconds for a walker (a taller
 *            titan's longer, by the square root of its height, as a
 *            pendulum's swing is), and quicker if that would take more
 *            than `most` seconds in all, though never quicker than
 *            `quickest`: a far titan runs
 *   stamp    standing a stamp's reach out from the gun, squared up to it
 *            (turned on its front foot as it stops, to no more than
 *            `square` degrees off straight down the runway), it brings the
 *            other foot up over the berm's lip and down on the gun (gait.js
 *            stompPose, `charge.stamp` seconds for a walker), landing on
 *            the berm's top
 *
 * ITS FEET ARE PUT DOWN IN A STRAIGHT LINE AT THE GUN, the line aimed so
 * that the stamping foot's sole comes down with its middle `toward` meters
 * past the seat (beyond the eye, so the sole's heel is what the camera
 * sees come down), and every foot lands where the stride before put it: a
 * foot planted never slides, here as anywhere (gait.js).
 */

import { framesOf, soleOf, pointIn } from './rig.min.js';
import { blendPose, stancePose, standStance, rootFor, openPose, walkPose, closePose, stompPose, stompFoot } from './gait.min.js';
import { rangeOf } from './field.min.js';

const other = (which) => (which === 'L' ? 'R' : 'L');
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (u) => {
    const t = clamp01(u);
    return t * t * (3 - 2 * t);
};

/** The way from one heading to another, the short way round. */
function turnBetween(a, b) {
    let d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
}

/** The charge's own gait: the game's, with `charge.gait` over it. */
export function chargeGait(config) {
    return { ...config.gait, ...config.finale.lost.charge.gait };
}

/**
 * THE PLAN, as the line falls. `build` is the titan's, `start` where it was
 * (`{ pose, place, planted }`, the rules' last placement of it), and `seat`
 * the gun's eye. Returns plain numbers and the build, for the rules to
 * hold: `{ build, start, heading, facing, stations, squared, first, front,
 * stamp, strides, step, pace, gather, run, stampAt, stampSeconds, rise,
 * dark, card, falls, target }`. Every time is seconds from the line falling.
 */
export function chargeOf(build, start, config) {
    const L = config.finale.lost;
    const C = L.charge;
    const gait = chargeGait(config);
    const S = gait.stomp;
    const A = start.planted || 'L';
    const B = other(A);
    const stand = stancePose(build, standStance(gait));
    const P0 = soleOf(build, framesOf(build, start.pose, start.place), A);
    const reach = S.reach * build.leg + (build.footFront - build.footBack) / 2;
    const stride = C.stride * build.leg;
    const k = Math.sqrt(build.height / 100);
    // Each foot's place, standing square facing `heading`, from the middle
    // between them.
    const offsetsAt = (heading) => {
        const frames = framesOf(build, stand, rootFor(build, stand, heading, { x: 0, z: 0 }, A));
        const soles = { L: soleOf(build, frames, 'L'), R: soleOf(build, frames, 'R') };
        const middle = [(soles.L[0] + soles.R[0]) / 2, (soles.L[2] + soles.R[2]) / 2];
        return { L: [soles.L[0] - middle[0], soles.L[2] - middle[1]], R: [soles.R[0] - middle[0], soles.R[2] - middle[1]] };
    };
    const aheadOf = (heading) => [Math.sin(heading), 0, Math.cos(heading)];
    // IT STAMPS SQUARED UP TO THE GUN: facing it from no more than `square`
    // degrees off straight down the runway, so it stands well out in front
    // of the berm whichever way it came (a titan from an outer lane comes
    // in fifty degrees off it, and a stamp's reach along that line would
    // put its front foot into the berm's face).
    const limit = C.square * Math.PI / 180;
    const facing = Math.max(-limit, Math.min(limit, Math.atan2(-P0[0], -P0[2])));
    const dS = aheadOf(facing);
    const target = [dS[0] * C.toward, 0, dS[2] * C.toward];
    const offS = offsetsAt(facing);
    // Where its front foot must be for the `stamp` foot to come down on the
    // target, and the run that puts it there: a straight line from the
    // middle of its feet as it stands gathered (facing `heading`), the
    // front foot down at station `strides`.
    const runTo = (stamp) => {
        const front = other(stamp);
        const middleS = [target[0] - dS[0] * reach - offS[stamp][0], target[2] - dS[2] * reach - offS[stamp][1]];
        const F = [middleS[0] + offS[front][0], middleS[1] + offS[front][1]];
        let heading = Math.atan2(F[0] - P0[0], F[1] - P0[2]);
        let run = null;
        for (let i = 0; i < 30; i++) {
            const off = offsetsAt(heading);
            const middle = [P0[0] - off[A][0], P0[2] - off[A][1]];
            const want = [F[0] - off[front][0] - middle[0], F[1] - off[front][1] - middle[1]];
            run = { heading, off, middle, want, F, middleS, travel: Math.max(0.25 * build.leg, Math.hypot(want[0], want[1])) };
            const next = Math.atan2(want[0], want[1]);
            if (Math.abs(turnBetween(heading, next)) < 1e-12) break;
            heading = next;
        }
        return run;
    };
    // How many strides: as few as keep each under `stride` of the leg. The
    // count decides which foot is in front when it stands (the one down
    // last, at station `strides`: the first down is B, at 1, so B after an
    // odd count and A after an even one), and so which stamps, and which
    // stamps moves where it must stand by its whole stance: so both are
    // tried, and the one with fewer strides taken.
    const ways = [['A', A], ['B', B]].map(([name, stampWith]) => {
        const run = runTo(stampWith);
        let n = Math.max(1, Math.ceil(run.travel / stride - 1e-9));
        // B stamps when A is in front: an even count. A stamps after an odd.
        const odd = stampWith === A;
        if ((n % 2 === 1) !== odd) n += 1;
        return { name, run, strides: n, stamp: stampWith };
    }).sort((a, b) => a.strides - b.strides || a.run.travel - b.run.travel);
    const { run: plan, strides, stamp } = ways[0];
    const front = other(stamp);
    const step = plan.travel / strides;
    // Each stride `pace` seconds, quicker if that would make the run longer
    // than `most`, but never quicker than `quickest`: a titan caught far out
    // runs, but not so fast that it stops dead and whips the eye round.
    const pace = Math.max(C.quickest * k, Math.min(C.pace * k, C.most / strides));
    const run = strides * pace;
    const gather = C.gather;
    const stampAt = gather + run;
    const stampSeconds = C.stamp * k;
    const rise = config.world.ridge.top / build.leg;
    const dR = aheadOf(plan.heading);
    // Station `n` for a foot: where it is put down `n` strides on.
    const station = (n, which) => [
        plan.middle[0] + dR[0] * step * n + plan.off[which][0],
        plan.middle[1] + dR[2] * step * n + plan.off[which][1]
    ];
    const stations = Array.from({ length: strides + 1 }, (_, n) => ({ L: station(n, 'L'), R: station(n, 'R') }));
    // Where it stands to stamp: the front foot where the run put it, and the
    // other beside it, squared up.
    const squared = { [front]: stations[strides][front], [stamp]: [plan.middleS[0] + offS[stamp][0], plan.middleS[1] + offS[stamp][1]] };
    // Each foot as it comes down: the first at station 1, one a stride, the
    // last of the run at `strides`, and the other set down beside it.
    const falls = [];
    for (let n = 1; n <= strides; n++) {
        const which = n % 2 === 1 ? B : A;
        falls.push({ t: gather + pace / 2 + (n - 1) * pace, foot: which, at: stations[n][which] });
    }
    falls.push({ t: stampAt, foot: stamp, at: squared[stamp] });
    // THE DARK: the moment the sole is `dark` meters over the eye, as it
    // comes down (the eye where the mount's lurch leaves it).
    const eye = config.seat.eyeHeight - L.tip.drop;
    const over = (eye + C.dark) / build.leg;
    let lo = S.down;
    let hi = 1;
    for (let i = 0; i < 40; i++) {
        const mid = (lo + hi) / 2;
        if (stompFoot(mid, S, rise).lift > over) lo = mid;
        else hi = mid;
    }
    const dark = stampAt + lo * stampSeconds;
    return {
        build,
        start: { pose: start.pose, place: { ...start.place }, planted: A },
        heading: plan.heading,
        facing,
        stations,
        squared,
        first: A,
        front,
        stamp,
        strides,
        step,
        pace,
        gather,
        run,
        stampAt,
        stampSeconds,
        rise,
        dark,
        card: dark + L.hold,
        falls,
        target
    };
}

/**
 * Where the charging titan is `t` seconds after the line fell: `{ pose,
 * place, planted }`, as every placement in the rules is. `config` is the
 * game's (the charge's own gait is made from it here).
 */
export function chargeAt(plan, t, config) {
    const { build } = plan;
    const gait = chargeGait(config);
    const H = plan.heading;
    const spot = (n, which) => ({ x: plan.stations[n][which][0], z: plan.stations[n][which][1] });
    if (t < plan.gather) {
        // Gathering: to standing square, turned on its planted foot.
        const w = smooth(t / plan.gather);
        const pose = blendPose(plan.start.pose, stancePose(build, standStance(gait)), w);
        const sole = soleOf(build, framesOf(build, plan.start.pose, plan.start.place), plan.first);
        const heading = plan.start.place.heading + turnBetween(plan.start.place.heading, H) * w;
        return { pose, place: rootFor(build, pose, heading, { x: sole[0], z: sole[2] }, plan.first), planted: plan.first };
    }
    if (t < plan.stampAt) {
        const strider = { ...build, step: plan.step };
        const s = (t - plan.gather) / plan.pace;
        if (s < 0.5) {
            const pose = openPose(strider, s / 0.5, plan.first, gait);
            return { pose, place: rootFor(build, pose, H, spot(0, plan.first), plan.first), planted: plan.first };
        }
        if (s < plan.strides - 0.5) {
            const n = Math.floor(s - 0.5) + 1;
            const planted = n % 2 === 1 ? other(plan.first) : plan.first;
            const pose = walkPose(strider, s - 0.5 - (n - 1), planted, gait);
            return { pose, place: rootFor(build, pose, H, spot(n, planted), planted), planted };
        }
        // The half step to stand, turning on the front foot to square up.
        const v = (s - (plan.strides - 0.5)) / 0.5;
        const pose = closePose(strider, v, plan.front, gait);
        const heading = H + turnBetween(H, plan.facing) * smooth(v);
        return { pose, place: rootFor(build, pose, heading, spot(plan.strides, plan.front), plan.front), planted: plan.front };
    }
    const u = Math.min(1, (t - plan.stampAt) / plan.stampSeconds);
    const pose = stompPose(build, u, plan.front, gait, plan.rise);
    return { pose, place: rootFor(build, pose, plan.facing, spot(plan.strides, plan.front), plan.front), planted: plan.front };
}

/** The footfalls of a charge between two moments, `(from, to]`, as the
 *  rules tell a footfall. */
export function fallsBetween(plan, from, to, id) {
    return plan.falls.filter((f) => f.t > from && f.t <= to).map((f) => ({
        type: 'footfall', id, foot: f.foot, x: f.at[0], z: f.at[1], range: rangeOf({ x: f.at[0], z: f.at[1] })
    }));
}

/** The middle of the titan's chest at `t`: what the camera watches. */
export function chestAt(plan, t, config) {
    const placed = chargeAt(plan, t, config);
    const frames = framesOf(plan.build, placed.pose, placed.place);
    const waist = frames.chest.o;
    const top = pointIn(frames.chest, [0, plan.build.chest, 0]);
    return [0, 1, 2].map((k) => (waist[k] + top[k]) / 2);
}
