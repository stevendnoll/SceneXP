// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * stride.js - HOW THEY WALK (2026-12-26). PURE: no three.js and no DOM.
 *
 * Steve: "the figures' movements still don't look right", and before that "what
 * if we added some motion to the figures' arms/shoulders?" The rules say where
 * one of them is and how far it has walked. This is what its body does about it,
 * and bones.js puts it there.
 *
 * A FOOT THAT IS DOWN STAYS WHERE IT IS until it is lifted, in the world and not
 * under the figure, and it comes down on the very step that is heard. A foot can
 * only go so often: when the steps that are heard come faster than `most`, it is
 * every second one of them that is seen to land, and the stride is as long.
 *
 * EVERYTHING ELSE FOLLOWS FROM THE FEET. The hips go down as the legs part and
 * over onto the one that is bearing them, the chest turns against the hips, and
 * the arms hang from the shoulders and are late. Each of the three has numbers
 * of its own (`GAITS`): SHE LURCHES, one leg dragged up to the other and an arm
 * that does nothing. THE MAN IS HEAVY, limps on the other leg, and his shoulders
 * roll. THE ONE THAT SMILES has long arms and loose knees, and each time the light
 * has let it move it has stopped in the middle of a step.
 *
 * ITS BODY FACES THE WAY IT IS GOING, and its head and shoulders are turned to
 * whoever it is after, as far as a neck goes. (On the run home they went
 * backwards, for they were only ever drawn facing the visitor.)
 */

import { DEG, smooth, poseOf, moved } from './bones.min.js';

const { sin, cos, sqrt, max, min, abs, hypot, atan2, exp, floor, PI } = Math;
const clamp = (v, low, high) => max(low, min(high, v));
const mix = (a, b, t) => a + (b - a) * t;
const around = (turn) => atan2(sin(turn), cos(turn));

/** How tall each is, of what they were made. And, of hers, how big the FACE of
 *  each is then. */
export const SIZE = Object.freeze({ her: 1, smile: 1.07, blind: 1.18 });
export const FACE = Object.freeze({ her: 1, smile: 1.05, blind: 1.3 });

/**
 * HOW EACH OF THEM GOES. Angles in degrees, lengths in meters of what it was
 * made. `good` is the leg it puts out in front (1 its left, -1 its right, 0 for
 * neither), and by how much of a step it is `ahead`. `lift` is how high each foot
 * is carried, the good one's first. It is bent at the knees by `crouch`, drops
 * `dip` more onto the bad leg, and goes `over` onto it. `lean` is forward,
 * standing and going. `sway` is from foot to foot, and `roll` its shoulders
 * against that. Of its arms: how far they `swing`, the good leg's side first, how
 * far `out` they are, and how much they are bent. `loll` is its head's.
 */
export const GAITS = Object.freeze({
    her: {
        good: -1, ahead: 0.24, lift: [0.075, 0.018], crouch: 0.02, dip: 0.05, over: 9, lean: [5, 13], sway: 0.03, roll: 3,
        swing: [20, 5], out: [3, 7], bend: [10, 5], shoulder: -4, loll: 7, turned: 6
    },
    smile: {
        good: 0, ahead: 0, lift: [0.13, 0.13], crouch: 0.035, dip: 0, over: 0, lean: [2, 7], sway: 0.035, roll: 7,
        swing: [24, 24], out: [6, 6], bend: [9, 9], shoulder: 5, loll: 9, turned: 11
    },
    blind: {
        good: 1, ahead: 0.16, lift: [0.07, 0.03], crouch: 0.03, dip: 0.045, over: 6, lean: [4, 10], sway: 0.045, roll: 6,
        swing: [19, 12], out: [9, 11], bend: [11, 16], shoulder: 0, loll: 4, turned: 9
    }
});

/** The most steps a second that a foot is seen to take. How long the smile is in
 *  getting from one place to the next, in seconds. How far a neck turns, and what
 *  of that is the shoulders. How fast its body comes round, and how far a foot may
 *  be turned from it before it is put down again. */
const HOW = Object.freeze({ most: 4.2, hop: 0.11, neck: 74 * DEG, shoulders: 0.4, comes: 7, twist: 34 * DEG, shuffle: 0.34 });

/** HOW THE ONE WITH NO EYES BENDS DOWN to whoever is standing still, all the way:
 *  its hips, its waist and its chest, forward, in degrees, and how far forward its
 *  head is by then. Its hips go back, in meters, for it not to fall over. */
const STOOP = Object.freeze({ hips: 34, waist: 21, chest: 18, head: 7, back: 0.05, down: 0.02, arms: 5 });

/** A pose with everything where it was made. */
export const restOf = (J) => ({
    at: [0, 0, 0], hips: [0, 0, 0], waist: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0], fringe: [0, 0, 0],
    arms: { L: { swing: 0, out: 0, bend: 0 }, R: { swing: 0, out: 0, bend: 0 } },
    feet: { L: { at: [...J.ankle], tip: 0, out: 0 }, R: { at: [-J.ankle[0], J.ankle[1], J.ankle[2]], tip: 0, out: 0 } }
});

/** Bent down by `k` of all the way, on top of a pose. */
function stooped(P, k) {
    if (!(k > 0)) return P;
    const S = STOOP;
    P.at[2] -= S.back * k;
    P.at[1] -= S.down * k;
    P.hips[0] = mix(P.hips[0], S.hips * DEG, k);
    P.waist[0] = mix(P.waist[0], S.waist * DEG, k);
    P.chest[0] = mix(P.chest[0], S.chest * DEG, k);
    P.head[0] = mix(P.head[0], S.head * DEG, k);
    for (const arm of Object.values(P.arms)) arm.swing = mix(arm.swing, S.arms * DEG, k);
    return P;
}

/** Standing, bent by `k`, for a face to face: `{ pose, face }`, where `face` is
 *  where that puts a place on its head. */
export function facingOf(J, k = 0, at = [0, 0, 0]) {
    const pose = poseOf(J, stooped(restOf(J), k));
    return { pose, face: moved(pose[3], at) };
}

/**
 * One of them, walking. `step(she, { t, still, long })` once for each picture:
 * what the rules have of it, the time, whether as little as may be is to move,
 * and how far apart the steps are that are heard. It returns `{ x, z, yaw, pose }`:
 * where it stands, which way its body is, and where that puts its bones.
 */
export function createStride(who, J) {
    const G = GAITS[who];
    const size = SIZE[who];
    const leg = hypot(J.knee[1] - J.hip[1], J.knee[2] - J.hip[2]) + hypot(J.ankle[1] - J.knee[1], J.ankle[2] - J.knee[2]);
    const wide = J.ankle[0] * 0.92;
    const SIDES = [1, -1];
    let s = null;

    /** From its own space to the world, along the ground, and back. */
    const out = (ox, oz) => [s.x + size * (-cos(s.yaw) * ox + sin(s.yaw) * oz), s.z + size * (-sin(s.yaw) * ox - cos(s.yaw) * oz)];
    const own = (x, z) => {
        const [dx, dz] = [(x - s.x) / size, (z - s.z) / size];
        return [-dx * cos(s.yaw) - dz * sin(s.yaw), dx * sin(s.yaw) - dz * cos(s.yaw)];
    };

    /** Put there, and standing. */
    function begin(she, t, long) {
        const last = floor(she.walked / long + 1e-6);
        s = {
            t, x: she.x, z: she.z, yaw: she.yaw, way: she.yaw, walked: she.walked, speed: 0, going: 0, hop: null,
            last, next: last + 1, count: last, f: she.walked / long - last, long, apart: long,
            weight: 0.5, low: 0, look: 0, stoop: she.stoop || 0, arms: [{ at: 0, v: 0 }, { at: 0, v: 0 }], head: { at: 0, v: 0 }, feet: null, pose: null, told: null
        };
        s.feet = SIDES.map((side, i) => {
            const [x, z] = out(side * wide, (i ? -0.02 : 0.02));
            // (Which of them landed last goes by the count, or a step would be
            // taken with the foot that is standing.)
            return { x, z, yaw: s.yaw, y: 0, tip: 0, q: 0, down: last % 2 === i ? last : last - 1, moves: null };
        });
    }

    /** The next foot is down. */
    function land() {
        s.count += 1;
        const foot = s.feet[((s.count % 2) + 2) % 2];
        foot.down = s.count;
        foot.q = 0;
        const often = s.speed / s.long;
        s.last = s.next;
        s.next += who === 'smile' && s.hop ? 1 : max(1, Math.ceil(often / HOW.most - 0.05));
        s.apart = (s.next - s.last) * s.long;
    }

    /** How far it has gone since, and which way that was. */
    function goes(she, t, dt, long) {
        const was = { x: s.x, z: s.z };
        const went = she.walked - s.walked;
        if (who === 'smile' && she.mode !== 'running' && she.mode !== 'walking') {
            // IT IS THERE BEFORE ANYBODY HAS SEEN IT MOVE, or all but: one step,
            // in a tenth of a second, and it has stopped as its foot comes down.
            if (went > 1e-5) {
                if (!s.hop || s.hop.k >= 1) s.hop = { k: 0 };
                Object.assign(s.hop, { from: { x: s.x, z: s.z }, t: t - dt, since: s.hop.k });
                s.apart = max(0.1, hypot(she.x - s.x, she.z - s.z));
            }
            if (s.hop && s.hop.k < 1) {
                const k = clamp((t - s.hop.t) / HOW.hop, 0, 1);
                s.x = mix(s.hop.from.x, she.x, k);
                s.z = mix(s.hop.from.z, she.z, k);
                s.hop.k = s.hop.since + (1 - s.hop.since) * k;
                s.f = s.hop.k;
                if (k >= 1) s.hop.k = 1;
            }
        } else {
            s.hop = null;
            s.x = she.x;
            s.z = she.z;
            s.f = (she.walked / long - s.last) / (s.next - s.last);
        }
        s.walked = she.walked;
        const [dx, dz] = [s.x - was.x, s.z - was.z];
        const far = hypot(dx, dz);
        s.speed += (far / dt - s.speed) * (1 - exp(-14 * dt));
        const moves = far / dt > 0.06;
        if (moves) s.way += around(atan2(dx, -dz) - s.way) * (1 - exp(-16 * dt));
        // (The smile is stopped in its step, and does not finish it.)
        s.going += (Number(moves || (who === 'smile' && Boolean(s.hop))) - s.going) * (1 - exp(-(moves ? 12 : 7) * dt));
        // ITS BODY GOES THE WAY IT IS GOING, or round to them when it is not.
        const to = moves || s.going > 0.6 ? s.way : she.yaw;
        const turn = around(to - s.yaw);
        s.yaw += clamp(turn * (1 - exp(-HOW.comes * dt)), -6 * dt, 6 * dt);
    }

    /** Both feet, in the world. */
    function steps(dt) {
        while (s.f >= 1 - 1e-9) {
            const over = (s.f - 1) * (s.next - s.last);
            place(1);
            land();
            s.f = s.hop ? 0 : max(0, over / (s.next - s.last));
            if (s.hop) break;
        }
        place(s.f);
        // STANDING, a foot that is left turned away or a long way off is put
        // down again, one at a time, and nobody hears it.
        s.feet.forEach((foot, i) => {
            if (s.going > 0.25) { foot.moves = null; return; }
            const side = SIDES[i];
            const [x, z] = own(foot.x, foot.z);
            const off = abs(around(foot.yaw - s.yaw)) > HOW.twist || x * side < 0.02 || hypot(x - side * wide, z) > 0.4;
            if (!foot.moves && off && !s.feet[1 - i].moves) foot.moves = { k: 0 };
            if (!foot.moves) return;
            const k = min(1, foot.moves.k + dt / HOW.shuffle);
            const share = (k - foot.moves.k) / (1 - foot.moves.k || 1);
            const [tx, tz] = out(side * wide, side * 0.03);
            foot.x += (tx - foot.x) * share;
            foot.z += (tz - foot.z) * share;
            foot.yaw += around(s.yaw - foot.yaw) * share;
            foot.y = 0.035 * sin(k * PI);
            foot.moves = k >= 1 ? null : { k };
            if (k >= 1) foot.y = 0;
        });
    }

    /** How long a foot is down for, in steps: more than one of them is walking,
     *  and less is running. (And no longer than its leg can reach back to it.) */
    const stays = () => clamp(leg * size * 1.12 / s.apart, 0.4, mix(1.24, 0.85, smooth(2.6, 4.6, s.speed)));

    /** As they are `f` of the way from one landing to the next. */
    function place(f) {
        const down = stays();
        const fast = smooth(2.2, 4.4, s.speed);
        const S = s.apart / size;
        s.feet.forEach((foot, i) => {
            const side = SIDES[i];
            const good = !G.good || side === G.good;
            const age = s.count + f - foot.down;
            if (age <= down || foot.moves) {
                // DOWN. The heel comes up before the rest of it does.
                foot.q = 0;
                foot.y *= 0.4;
                foot.tip = 42 * DEG * smooth(down - 0.62, down + 0.12, age) * s.going - 13 * DEG * (good ? 1 : 0) * smooth(0.16, 0, age) * s.going;
                return;
            }
            const q = clamp((age - down) / (2 - down), 0, 1);
            const ease = (v) => v * v * (3 - 2 * v);
            const share = q >= 1 ? 1 : max(0, (ease(q) - ease(foot.q)) / (1 - ease(foot.q)));
            // Where they will be when it lands, and as far in front of that as it
            // has to be to be under them in the middle of its time down.
            const reach = min(leg * 0.62, down / 2 * S + (G.good ? (good ? 1 : -1) * min(G.ahead * S, 0.13) : 0));
            const rest = (2 - age) * S + reach;
            const [fx, fz] = [sin(s.way), -cos(s.way)];
            const [sx, sz] = [-cos(s.yaw) * side * wide, -sin(s.yaw) * side * wide];
            foot.x += (s.x + size * (fx * rest + sx) - foot.x) * share;
            foot.z += (s.z + size * (fz * rest + sz) - foot.z) * share;
            foot.yaw += around(s.yaw - foot.yaw) * share;
            const high = (good ? G.lift[0] : G.lift[1]) + 0.2 * fast;
            foot.y = high * sin(PI * q ** 0.8) * s.going;
            foot.tip = (good ? mix(46, -13, smooth(0.05, 0.85, q)) : mix(46, 12, q)) * DEG * s.going;
            foot.q = q;
        });
    }

    /** A thing that hangs, and is late. */
    function hangs(one, to, dt, tight, loose) {
        const n = max(1, Math.ceil(dt / 0.012));
        for (let i = 0; i < n; i++) {
            one.v += ((to - one.at) * tight * tight - 2 * loose * tight * one.v) * dt / n;
            one.at += one.v * dt / n;
        }
        return one.at;
    }

    function body(she, dt, still) {
        const calm = still ? 0 : 1;
        const P = restOf(J);
        const { going } = s;
        const fast = smooth(2.4, 5, s.speed);
        const toe = 0.125 * (J.foot || 1);
        // Its feet, in its own space, with each ankle over whatever of it is down.
        const at = s.feet.map((foot, i) => {
            const [x, z] = own(foot.x, foot.z);
            const tip = foot.tip;
            const y = J.ankle[1] + foot.y + (tip > 0 ? toe * sin(tip) : 0.05 * sin(-tip));
            const turnedBy = -around(foot.yaw - s.yaw) * SIDES[i];
            P.feet[i ? 'R' : 'L'] = { at: [x, y, z + J.ankle[2] + (tip > 0 ? toe * (1 - cos(tip)) : 0)], tip, out: turnedBy + 5 * DEG };
            return { x, y, z };
        });
        // WHICH OF THEM IT IS STANDING ON, 0 its right and 1 its left.
        const newest = ((s.count % 2) + 2) % 2 === 0 ? 1 : 0;
        const bears = going < 0.3 ? 0.5 : mix(1 - newest, newest, smooth(-0.05, 0.36, s.f));
        s.weight += (bears - s.weight) * (1 - exp(-16 * dt));
        const lean = 2 * s.weight - 1;
        const bad = G.good ? clamp(-lean * G.good, 0, 1) * going * calm : 0;

        // Down as far as its legs are apart, and no farther up than they reach.
        const drop = (G.crouch + G.dip * bad + 0.012 * calm * cos(s.f * 2 * PI) + 0.05 * fast) * going;
        let most = Infinity;
        s.feet.forEach((foot, i) => {
            if (foot.q > 0.06) return;
            const off = hypot(at[i].x - SIDES[i] * J.hip[0], at[i].z);
            most = min(most, at[i].y + sqrt(max(0.01, (leg * 0.992) ** 2 - off * off)));
        });
        const low = min(0.2, max(drop, most < Infinity ? J.hip[1] - most : drop));
        s.low += (low - s.low) * (1 - exp(-(low > s.low ? 40 : 18) * dt));
        P.at = [(lean * G.sway * calm + (at[0].x + at[1].x) * 0.25) * max(going, 0.3), -s.low, (0.02 + 0.03 * fast) * going];

        // ITS HIPS GO WITH ITS LEGS, and its chest against them.
        const apart = clamp((at[0].z - at[1].z) / leg, -1, 1);
        const twist = -G.turned * 1.5 * DEG * apart * calm;
        const list = lean * 3.5 * DEG * going * calm;
        P.hips = [2 * DEG * going, twist, list];
        // How far round it is looking, from the way that it is going.
        const wants = clamp(-around(she.yaw - s.yaw), -HOW.neck, HOW.neck);
        s.look += (wants - s.look) * (1 - exp(-8 * dt));
        const turns = s.look * HOW.shoulders;
        const over = -bad * G.over * DEG * -G.good;
        const slope = G.shoulder * DEG * (0.4 + 0.6 * going) * calm - lean * G.roll * DEG * going * calm + over;
        const tips = (mix(G.lean[0], G.lean[1], going) + 7 * fast + 5 * bad) * DEG;
        P.waist = [tips * 0.5, -twist * 0.9 + turns * 0.4, -list * 0.7 + slope * 0.4];
        P.chest = [tips * 0.4, -twist * 1.1 + turns * 0.6, -list * 0.3 + slope * 0.6];
        // Its head stays where it is looking, and falls to one side, late.
        const loll = hangs(s.head, calm ? (lean * G.loll * going + 0.6 * bad * G.over * G.good) * DEG : 0, dt, 8, 0.4);
        P.head = [(3 + 3 * fast + 3 * bad) * DEG * going, s.look, loll];
        P.fringe = [-6 * DEG * fast * calm, s.look, loll * 0.4];

        // AND ITS ARMS HANG, each going with the other leg, and behind it.
        SIDES.forEach((side, i) => {
            const which = !G.good || side === G.good ? 0 : 1;
            const to = calm * (-G.swing[which] * (1.5 + 0.5 * fast) * apart * side * going - 4 * going - 14 * fast * (who === 'blind' ? 0 : 1)) * DEG;
            const swing = clamp(hangs(s.arms[i], to, dt, 10.5, 0.62), -65 * DEG, 65 * DEG);
            P.arms[i ? 'R' : 'L'] = {
                swing, round: 0, out: (G.out[which] * (0.35 + 0.65 * going) + 2 * fast) * DEG - slope * 0.3 * side,
                bend: (G.bend[which] * (0.45 + 0.55 * going) + 22 * fast) * DEG + max(0, swing) * 0.3
            };
        });
        s.stoop = she.stoop || 0;
        return stooped(P, s.stoop);
    }

    return {
        step(she, { t, still = false, long }) {
            const dt = s ? t - s.t : 0;
            const went = s ? she.walked - s.walked : 0;
            // (Put somewhere, and not walked there, it stands as anybody does.
            // And one that has not been looked at for a while is not in a step.)
            const jumped = !s || dt < 0 || dt > 0.4 || went < -1e-6 || s.long !== long || (dt === 0 && abs((she.stoop || 0) - s.stoop) > 0.01) || hypot(she.x - s.told.x, she.z - s.told.z) > went + 0.05;
            if (jumped) {
                begin(she, t, long);
                s.pose = poseOf(J, body(she, 1 / 60, still));
            } else if (dt > 0) {
                s.t = t;
                // A LIGHT STOPS HER AS SHE IS, with a foot dragging.
                if (!(who === 'her' && she.lit && went < 1e-6)) {
                    goes(she, t, dt, long);
                    steps(dt);
                    s.pose = poseOf(J, body(she, dt, still));
                }
            }
            s.told = { x: she.x, z: she.z };
            return { x: s.x, z: s.z, yaw: s.yaw, pose: s.pose };
        },
        /** For whoever wants to look inside. */
        get state() { return s; }
    };
}
