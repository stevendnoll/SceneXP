// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * A lost run's ending (www/titan/js/finale.js `lostAt` and charge.js, TASKS
 * T9c, PRD 13.1): about six seconds from the blow that ends the line, from
 * the seat throughout. (Steve, round 4: "What if the losing animation
 * starts with the first-person view from the live gameplay, and then we
 * have the closest titan step over the embankment and then stomp down on
 * the user? If a titan is far away when the game ends then we'll need them
 * to basically run/charge toward the user so the animation doesn't take
 * too much time.")
 *
 * Held here: THE CHARGE (from any pose it was caught in, at the line or far
 * out, for every kind in every lane: no jump between its parts, a foot
 * planted never slides and each comes down where the plan says, no foot
 * under the ground or in the berm, strides as few as keep each in reach,
 * the run never longer than its most, the stamp over the berm's lip and
 * down on the gun, the head bowed to it, the dark before the sole is near),
 * THE CAMERA (the visitor's own frame first, never out of the seat, never a
 * fade before the foot comes down and then dark at once, a turn onto the
 * titan that can be watched, the titan and its foot in the frame on any
 * screen, the whole frame covered by the sole at the dark), none left
 * standing, the calm still, the rules (the rest ease to standing, the
 * chosen one charges on the ending's clock and its footfalls are told once
 * and come down on what is there), the sounds, the dark drawn, and the page.
 */
import { jest } from '@jest/globals';
import { installThree } from './helpers/three-stub.mjs';
import { installDom, flushAsync, fire } from './helpers/dom-stub.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const { lostAt, lurch } = await import('../www/titan/js/finale.js');
const { chargeOf, chargeAt, chargeGait, fallsBetween, chestAt } = await import('../www/titan/js/charge.js');
const { createSim } = await import('../www/titan/js/sim.js');
const { isLiving, createTitan, poseOf, settleTitan } = await import('../www/titan/js/titans.js');
const {
    settlePlacement, stancePose, standStance, walkPlacement, kneelPose, blendPose, rootFor, stompFoot
} = await import('../www/titan/js/gait.js');
const { jointsOf, framesOf, pointIn } = await import('../www/titan/js/rig.js');
const { lanePoint, walkedAtRange } = await import('../www/titan/js/field.js');
const { aimDirection, fovFor, acrossFor, zoomedFov } = await import('../www/titan/js/stage.js');
const { hearSetting, createHearing } = await import('../www/titan/js/sound.js');
const { AT_GUN } = await import('../www/titan/js/board.js');

const L = CONFIG.finale.lost;
const C = L.charge;
const S = CONFIG.gait.stomp;
const RIDGE = CONFIG.world.ridge;
const DEG = Math.PI / 180;
const SEAT = [0, CONFIG.seat.eyeHeight, 0];
const EYE = [0, CONFIG.seat.eyeHeight - L.tip.drop, 0];
const LIMIT = CONFIG.seat.yawLimit;
const FROMS = [
    { yaw: 0, pitch: 0.1, zoom: 1 },
    { yaw: -LIMIT, pitch: 0.42, zoom: 3 },
    { yaw: LIMIT, pitch: -0.05, zoom: 2 },
    { yaw: 0.7123, pitch: 0.3333, zoom: 1.5 }
];
const SCREENS = [16 / 9, 4 / 3, 9 / 16, 9 / 19.5];
const KINDS = Object.keys(CONFIG.titans.kinds);
const DEEPEST = Math.max(...Array.from({ length: 1001 }, (_, i) => lurch(i / 1000, L.tip.back)));
const sub = (a, b) => a.map((v, k) => v - b[k]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const moments = (until, every = 1 / 60) => Array.from({ length: Math.round(until / every) + 1 }, (_, i) => i * every);

/** A titan of `kind` in `lane` as the line falls: standing at the line, or
 *  walking `range` meters out, mid-stride, or in a `stance` at the line. */
function caught(kind, lane, { range = null, stance = null } = {}) {
    const titan = createTitan(1, { kind, lane }, CONFIG, CONFIG.difficulty.hard, { risen: true });
    const { build } = titan;
    let start;
    if (stance) {
        const pose = stancePose(build, stance);
        start = { pose, place: rootFor(build, pose, titan.lane.heading, lanePoint(titan.lane, titan.lane.length, build.hipHalf), 'L'), planted: 'L' };
    } else {
        const walked = range === null ? titan.lane.steps * build.step + build.step / 2 : walkedAtRange(titan.lane, range) + 0.37 * build.step;
        const w = walkPlacement(build, titan.lane, walked, CONFIG.gait);
        start = { pose: w.pose, place: w.place, planted: w.planted };
    }
    return { kind, lane, range, titan, build, start, plan: chargeOf(build, start, CONFIG) };
}

const AT_LINE = KINDS.flatMap((kind) => CONFIG.lanes.map((lane) => caught(kind, lane.id)));
const FAR = [
    caught('walker', 2, { range: 300 }), caught('strider', 1, { range: 450 }),
    caught('apex', 4, { range: 650 }), caught('walker', 3, { range: 650 })
];
const POSED = [
    caught('brute', 2, { stance: CONFIG.gait.stances.strike }), caught('walker', 5, { stance: CONFIG.gait.stances.windup })
];
const ALL = [...AT_LINE, ...FAR, ...POSED];
const WALKER = AT_LINE.find((one) => one.kind === 'walker' && one.lane === 3);

/** The corners of a foot's box, in the world. */
function footCorners(build, frame) {
    const out = [];
    const [w] = build.thick.foot;
    for (const x of [-w / 2, w / 2]) for (const y of [0, -build.ankle]) for (const z of [-build.footBack, build.footFront]) out.push(pointIn(frame, [x, y, z]));
    return out;
}

/** A world point in a bone's own frame (rig.js pointIn, the other way). */
function inFrame(frame, point) {
    const d = sub(point, frame.o);
    return [0, 1, 2].map((i) => frame.m[i] * d[0] + frame.m[3 + i] * d[1] + frame.m[6 + i] * d[2]);
}

/** Whether a point is over a foot's sole, `margin` meters in from each edge. */
function overSole(build, frame, point, margin = 0) {
    const local = inFrame(frame, point);
    return Math.abs(local[0]) <= build.thick.foot[0] / 2 - margin && local[2] >= -build.footBack + margin && local[2] <= build.footFront - margin;
}

/** The sole's lowest corner. */
const soleHeight = (build, frame) => Math.min(...footCorners(build, frame).map((p) => p[1]));

/** The stamping foot's frame at `t`. */
const stampingFoot = (one, t) => {
    const p = chargeAt(one.plan, t, CONFIG);
    return framesOf(one.build, p.pose, p.place)[`foot${one.plan.stamp}`];
};

/** Inside the berm's box. */
const inBerm = (p) => Math.abs(p[0]) < RIDGE.width / 2 && p[1] < RIDGE.top - 1e-6 && p[2] > RIDGE.front && p[2] < RIDGE.front + RIDGE.depth;

/** The camera's frame: its ahead, right and up, rolled as it is. */
function axesOf(at) {
    const f = aimDirection(at.yaw, at.pitch);
    const ahead = [f.x, f.y, f.z];
    const flatRight = [Math.cos(at.yaw), 0, Math.sin(at.yaw)];
    const flatUp = cross(flatRight, ahead);
    const r = at.roll || 0;
    return {
        ahead,
        right: flatRight.map((v, k) => v * Math.cos(r) + flatUp[k] * Math.sin(r)),
        up: flatUp.map((v, k) => -flatRight[k] * Math.sin(r) + v * Math.cos(r))
    };
}

/** Where `point` is on a camera's frame, as a share of the half frame (over
 *  1 is off it), for a screen of `aspect`. */
function shareOnScreen(at, point, aspect) {
    const { ahead, right, up } = axesOf(at);
    const d = sub(point, at.eye);
    const z = dot(d, ahead);
    if (z <= 0) return Infinity;
    const tall = zoomedFov(fovFor(aspect, CONFIG.lens), at.zoom);
    const wide = acrossFor(aspect, tall);
    return Math.max(Math.abs(dot(d, right) / z) / Math.tan(wide * DEG / 2), Math.abs(dot(d, up) / z) / Math.tan(tall * DEG / 2));
}

/** The rays through a frame's corners and middle, for a screen of `aspect`. */
function raysOf(at, aspect) {
    const { ahead, right, up } = axesOf(at);
    const tall = zoomedFov(fovFor(aspect, CONFIG.lens), at.zoom);
    const wide = acrossFor(aspect, tall);
    const out = [];
    for (const [sx, sy] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) {
        out.push([0, 1, 2].map((k) => ahead[k] + right[k] * sx * Math.tan(wide * DEG / 2) + up[k] * sy * Math.tan(tall * DEG / 2)));
    }
    return out;
}

/** How fast the aim turns between two frames, degrees a second. */
function turnRate(a, b, dt) {
    const p = aimDirection(a.yaw, a.pitch);
    const q = aimDirection(b.yaw, b.pitch);
    return Math.acos(Math.min(1, p.x * q.x + p.y * q.y + p.z * q.z)) / DEG / dt;
}

describe('THE CHARGE (charge.js)', () => {
    test('IT BEGINS WHERE IT WAS CAUGHT, without a jump, at the line, far out mid-stride, or in a blow: and gathers on its planted foot to stand square facing the gun', () => {
        const gait = chargeGait(CONFIG);
        for (const one of ALL) {
            const first = chargeAt(one.plan, 0, CONFIG);
            const was = jointsOf(one.build, one.start.pose, one.start.place);
            const now = jointsOf(one.build, first.pose, first.place);
            for (const k of Object.keys(was)) expect([one.kind, one.lane, k, Math.hypot(...sub(now[k], was[k])) < 1e-6]).toEqual([one.kind, one.lane, k, true]);
            const planted = `sole${one.start.planted}`;
            for (let t = 0; t <= one.plan.gather; t += 0.05) {
                const p = chargeAt(one.plan, t, CONFIG);
                expect(Math.hypot(...sub(jointsOf(one.build, p.pose, p.place)[planted], was[planted]))).toBeLessThan(1e-6);
            }
            const square = chargeAt(one.plan, one.plan.gather - 1e-9, CONFIG);
            const stand = stancePose(one.build, standStance(gait));
            for (const bone of Object.keys(stand)) expect(square.pose[bone].x).toBeCloseTo(stand[bone].x || 0, 6);
            // Facing the way it will run, which is toward the gun: the gun
            // is no more than forty degrees off that way.
            expect(square.place.heading).toBeCloseTo(one.plan.heading, 9);
            const pelvis = jointsOf(one.build, square.pose, square.place).pelvis;
            const toGun = Math.atan2(-pelvis[0], -pelvis[2]);
            expect(Math.abs(((square.place.heading - toGun + 3 * Math.PI) % (2 * Math.PI)) - Math.PI)).toBeLessThan(40 * DEG);
        }
    });

    test('EVERY PART BEGINS EXACTLY WHERE THE LAST LEFT IT: the gather, the half step off, each stride, the half step to stand, and the stamp', () => {
        for (const one of ALL) {
            const P = one.plan;
            const bounds = [P.gather, P.stampAt];
            for (let n = 0; n < P.strides; n++) bounds.push(P.gather + P.pace / 2 + n * P.pace);
            for (const b of bounds) {
                const before = chargeAt(P, b - 1e-7, CONFIG);
                const after = chargeAt(P, b + 1e-7, CONFIG);
                const j0 = jointsOf(one.build, before.pose, before.place);
                const j1 = jointsOf(one.build, after.pose, after.place);
                for (const k of Object.keys(j0)) expect([one.kind, one.lane, b, k, Math.hypot(...sub(j0[k], j1[k])) < 0.01]).toEqual([one.kind, one.lane, b, k, true]);
            }
        }
    });

    test('NOTHING IS THROWN IN A FRAME: from the line, no joint moves more than a thirtieth of the titan\'s height in a sixtieth of a second (a hand or a knee once snapped twice that, gait.js armAgainst and liftAt)', () => {
        for (const one of AT_LINE) {
            let last = null;
            let most = 0;
            for (let i = 0; i <= Math.round(one.plan.card * 60); i++) {
                const p = chargeAt(one.plan, i / 60, CONFIG);
                const j = jointsOf(one.build, p.pose, p.place);
                if (last) for (const k of Object.keys(j)) most = Math.max(most, Math.hypot(...sub(j[k], last[k])));
                last = j;
            }
            expect([one.kind, one.lane, most < one.build.height * 0.036]).toEqual([one.kind, one.lane, true]);
        }
    });

    test('A FOOT PLANTED NEVER SLIDES, each comes down where the plan says it does, and no foot is ever under the ground or in the berm', () => {
        for (const one of ALL) {
            const P = one.plan;
            for (const fall of P.falls) {
                const p = chargeAt(P, fall.t - 1e-7, CONFIG);
                const sole = jointsOf(one.build, p.pose, p.place)[`sole${fall.foot}`];
                expect([one.kind, one.lane, fall.t, Math.hypot(sole[0] - fall.at[0], sole[2] - fall.at[1]) < 1e-3, Math.abs(sole[1]) < 1e-3]).toEqual([one.kind, one.lane, fall.t, true, true]);
            }
            let last = null;
            for (let t = P.gather; t <= P.card; t += 1 / 30) {
                const p = chargeAt(P, t, CONFIG);
                const j = jointsOf(one.build, p.pose, p.place);
                expect(Math.min(j.soleL[1], j.soleR[1])).toBeGreaterThan(-1e-6);
                if (last && last.planted === p.planted) {
                    expect(Math.hypot(...sub(j[`sole${p.planted}`], last.j[`sole${p.planted}`]))).toBeLessThan(1e-6);
                }
                const frames = framesOf(one.build, p.pose, p.place);
                for (const which of ['L', 'R']) {
                    for (const corner of footCorners(one.build, frames[`foot${which}`])) {
                        expect([one.kind, one.lane, t, which, inBerm(corner)]).toEqual([one.kind, one.lane, t, which, false]);
                    }
                }
                last = { planted: p.planted, j };
            }
        }
    });

    test('AS FEW STRIDES AS KEEP EACH IN REACH, every one the same, a titan at the line never rushed, and never longer than its most however far out', () => {
        for (const one of ALL) {
            const P = one.plan;
            expect(P.step).toBeLessThanOrEqual(C.stride * one.build.leg * 1.02);
            // (Which foot stamps goes with whether the count is odd or even,
            // so the next fewer for the same foot is two fewer.)
            if (P.strides > 2) expect(P.step * P.strides / (P.strides - 2)).toBeGreaterThan(C.stride * one.build.leg);
            // Inside its most, unless that would take strides quicker than
            // the quickest it is let run.
            expect(P.run).toBeLessThanOrEqual(Math.max(C.most, P.strides * C.quickest * Math.sqrt(one.build.height / 100)) + 1e-9);
            expect(P.pace).toBeGreaterThanOrEqual(C.quickest * Math.sqrt(one.build.height / 100) - 1e-12);
            expect(P.run).toBeCloseTo(P.strides * P.pace, 9);
        }
        for (const one of AT_LINE) expect(one.plan.pace).toBeCloseTo(C.pace * Math.sqrt(one.build.height / 100), 9);
        // A far one runs, and quicker than any at the line.
        const quickestAtLine = Math.min(...AT_LINE.map((one) => one.plan.pace));
        for (const one of FAR.filter((o) => o.range >= 450)) expect(one.plan.pace).toBeLessThan(quickestAtLine);
    });

    test('ABOUT SIX SECONDS FROM THE LINE, and never past ten from anywhere a titan can be caught', () => {
        for (const one of AT_LINE) expect([one.kind, one.lane, one.plan.card > 5, one.plan.card < 8]).toEqual([one.kind, one.lane, true, true]);
        for (const one of ALL) expect(one.plan.card).toBeLessThan(10);
    });

    test('THE STAMP COMES DOWN ON THE GUN: squared up to it, over the berm\'s lip, flat on its top, with the eye well inside the sole', () => {
        for (const one of ALL) {
            expect(Math.abs(one.plan.facing)).toBeLessThanOrEqual(C.square * DEG + 1e-12);
            expect(chargeAt(one.plan, one.plan.stampAt + 0.01, CONFIG).place.heading).toBeCloseTo(one.plan.facing, 12);
            const end = stampingFoot(one, one.plan.stampAt + one.plan.stampSeconds);
            expect(soleHeight(one.build, end)).toBeCloseTo(RIDGE.top, 6);
            expect([one.kind, one.lane, overSole(one.build, end, EYE, one.build.thick.foot[0] * 0.4)]).toEqual([one.kind, one.lane, true]);
            // From standing in front of the berm, never on it.
            for (const foot of Object.values(one.plan.squared)) expect([one.kind, one.lane, foot[1] < RIDGE.front - 12]).toEqual([one.kind, one.lane, true]);
        }
    });

    test('IT COMES DOWN FASTER AND FASTER, and it hangs over the gun first', () => {
        const rise = RIDGE.top / WALKER.build.leg;
        expect(stompFoot(S.down, S, rise)).toEqual({ forward: S.reach, lift: S.lift });
        expect(stompFoot(1, S, rise).lift).toBeCloseTo(rise, 12);
        expect(S.over[1]).toBeLessThan(S.down);
        let lastDrop = 0;
        let lastLift = S.lift;
        for (let u = S.down + 0.01; u <= 1.00001; u += 0.01) {
            const lift = stompFoot(u, S, rise).lift;
            expect(lastLift - lift).toBeGreaterThan(lastDrop);
            lastDrop = lastLift - lift;
            lastLift = lift;
        }
    });

    test('IT BOWS ITS HEAD TO THE GUN before it stamps: its face turned down toward the eye', () => {
        for (const one of AT_LINE) {
            const facing = (t) => {
                const p = chargeAt(one.plan, t, CONFIG);
                const head = framesOf(one.build, p.pose, p.place).head;
                const look = sub(pointIn(head, [0, 0, 1]), head.o);
                const toEye = sub(EYE, pointIn(head, [0, one.build.head / 2, 0]));
                return Math.acos(dot(look, toEye) / Math.hypot(...look) / Math.hypot(...toEye)) / DEG;
            };
            const bowed = one.plan.stampAt + S.look[1] * one.plan.stampSeconds;
            expect([one.kind, one.lane, facing(bowed) < facing(one.plan.stampAt) - 15]).toEqual([one.kind, one.lane, true]);
        }
    });

    test('THE DARK COMES AS THE SOLE IS `dark` METERS OVER THE EYE, and it is never nearer before', () => {
        for (const one of ALL) {
            const P = one.plan;
            expect(soleHeight(one.build, stampingFoot(one, P.dark)) - EYE[1]).toBeCloseTo(C.dark, 3);
            for (let t = P.stampAt; t < P.dark; t += 1 / 60) {
                const foot = stampingFoot(one, t);
                if (overSole(one.build, foot, EYE)) expect(soleHeight(one.build, foot) - EYE[1]).toBeGreaterThan(C.dark - 1e-6);
            }
        }
        expect(C.dark).toBeGreaterThan(CONFIG.lens.near * 4);
    });

    test('ITS FOOTFALLS: one a landing, in order, all before the stamp, and each told once however the clock is cut', () => {
        for (const one of ALL) {
            const P = one.plan;
            expect(P.falls).toHaveLength(P.strides + 1);
            for (let i = 1; i < P.falls.length; i++) expect(P.falls[i].t).toBeGreaterThan(P.falls[i - 1].t);
            expect(P.falls[P.falls.length - 1].t).toBeLessThanOrEqual(P.stampAt);
            let told = [];
            let from = 0;
            for (const to of [0.3, 1.1, 1.1, 2.0, 3.3, 7.7, P.card]) {
                told = told.concat(fallsBetween(P, from, to, 4));
                from = Math.max(from, to);
            }
            expect(told.map((f) => [f.x, f.z])).toEqual(P.falls.map((f) => [f.at[0], f.at[1]]));
            for (const f of told) expect(f).toMatchObject({ type: 'footfall', id: 4, range: expect.any(Number) });
        }
    });
});

describe('THE CAMERA (finale.js lostAt)', () => {
    const P = WALKER.plan;
    const MOMENTS = moments(P.card + 0.5);

    test('IT BEGINS ON THE VISITOR\'S OWN FRAME, exactly: the seat, the aim, the sight\'s zoom, level, nothing dark', () => {
        for (const from of FROMS) {
            const at = lostAt(0, from, P, 0.6, CONFIG);
            expect(at.eye).toEqual(SEAT);
            expect([at.yaw, at.pitch, at.zoom, at.roll]).toEqual([from.yaw, from.pitch, from.zoom, 0]);
            expect(at).toMatchObject({ away: 0, pace: 1, hud: 1, gun: 1, shade: 0, charge: 0, card: false, done: false });
        }
    });

    test('IT NEVER LEAVES THE SEAT: the eye where the mount drops it and no further, the game\'s own lens, the seat\'s shake felt', () => {
        for (const one of [WALKER, ...FAR]) {
            for (const from of FROMS) {
                for (const t of moments(one.plan.card, 1 / 20)) {
                    const at = lostAt(t, from, one.plan, 0.6, CONFIG);
                    expect([at.eye[0], at.eye[2]]).toEqual([0, 0]);
                    expect(at.eye[1]).toBeGreaterThanOrEqual(SEAT[1] - L.tip.drop * DEEPEST - 1e-9);
                    expect(at.eye[1]).toBeLessThanOrEqual(SEAT[1]);
                    expect([at.near, at.far, at.away]).toEqual([CONFIG.lens.near, CONFIG.lens.far, 0]);
                }
            }
        }
    });

    test('NO FADE: the frame is open until the sole comes down, then dark AT ONCE, and dark for the card', () => {
        for (const one of [WALKER, ...FAR]) {
            for (const t of moments(one.plan.card + 0.5)) {
                const at = lostAt(t, FROMS[1], one.plan, 0.6, CONFIG);
                expect([t, at.shade]).toEqual([t, t >= one.plan.dark ? 1 : 0]);
                expect(at.card).toBe(t >= one.plan.card);
                expect(at.charge).toBe(t);
            }
        }
    });

    test('THE MOUNT GIVES WAY: the eye drops, tips and rolls, past where it rests and back, the sight lets go, the gun goes down and the HUD away', () => {
        expect(DEEPEST).toBeGreaterThan(1.02);
        expect(DEEPEST).toBeLessThan(1.15);
        for (const from of FROMS) {
            const at = lostAt(L.tip.at + L.tip.seconds * 0.6, from, P, 0.6, CONFIG);
            expect(at.eye[1]).toBeLessThan(SEAT[1] - L.tip.drop * 0.5);
            expect(Math.abs(at.roll)).toBeGreaterThan(2 * DEG);
            const rest = lostAt(L.tip.at + L.tip.seconds, from, P, 0.6, CONFIG);
            expect(rest.eye[1]).toBeCloseTo(EYE[1], 9);
            expect(rest.zoom).toBe(1);
            expect([rest.gun, rest.hud]).toEqual([0, 0]);
        }
    });

    test('IT TURNS TO THE TITAN AS IT CHARGES, never faster than can be watched, from any aim, and rolls nearly level', () => {
        for (const one of [WALKER, ...FAR, AT_LINE.find((o) => o.kind === 'apex' && o.lane === 1)]) {
            for (const from of FROMS) {
                let last = lostAt(0, from, one.plan, 0.6, CONFIG);
                for (const t of moments(one.plan.dark).slice(1)) {
                    const at = lostAt(t, from, one.plan, 0.6, CONFIG);
                    expect([one.kind, from.yaw, t, turnRate(last, at, 1 / 60) < 120]).toEqual([one.kind, from.yaw, t, true]);
                    last = at;
                }
                const settled = lostAt(one.plan.stampAt, from, one.plan, 0.6, CONFIG);
                expect(Math.abs(settled.roll - L.watch.roll)).toBeLessThan(1e-6);
            }
        }
    });

    test('THE TITAN IN THE FRAME, from the turn to the stamp, its head and its chest, on every screen', () => {
        for (const one of [...AT_LINE, ...FAR]) {
            for (const from of [FROMS[1], FROMS[2]]) {
                // Turned on to it by then, however far the turn was.
                for (let t = L.watch.at + 2.5; t <= one.plan.stampAt; t += 0.1) {
                    const at = lostAt(t, from, one.plan, 0.6, CONFIG);
                    const p = chargeAt(one.plan, t, CONFIG);
                    const j = jointsOf(one.build, p.pose, p.place);
                    for (const aspect of SCREENS) {
                        expect([one.kind, one.lane, t, aspect, shareOnScreen(at, j.headCenter, aspect) < 1, shareOnScreen(at, chestAt(one.plan, t, CONFIG), aspect) < 0.1]).toEqual([one.kind, one.lane, t, aspect, true, true]);
                    }
                }
            }
        }
    });

    test('ITS FOOT COMES INTO THE FRAME ON ITS WAY, on every screen, and AT THE DARK THE SOLE COVERS ALL OF IT', () => {
        for (const one of AT_LINE) {
            const B = one.build;
            for (const aspect of SCREENS) {
                let seen = false;
                for (let u = 0; u <= S.down; u += 0.02) {
                    const t = one.plan.stampAt + u * one.plan.stampSeconds;
                    const foot = stampingFoot(one, t);
                    const middle = pointIn(foot, [0, -B.ankle / 2, (B.footFront - B.footBack) / 2]);
                    if (shareOnScreen(lostAt(t, FROMS[0], one.plan, 0.6, CONFIG), middle, aspect) < 0.9) seen = true;
                }
                expect([one.kind, one.lane, aspect, seen]).toEqual([one.kind, one.lane, aspect, true]);
                // Every ray through the frame meets the sole's underside.
                const at = lostAt(one.plan.dark, FROMS[0], one.plan, 0.6, CONFIG);
                const foot = stampingFoot(one, one.plan.dark);
                const under = soleHeight(B, foot);
                for (const ray of raysOf(at, aspect)) {
                    expect(ray[1]).toBeGreaterThan(0);
                    const k = (under - at.eye[1]) / ray[1];
                    const hit = [at.eye[0] + ray[0] * k, under, at.eye[2] + ray[2] * k];
                    expect([one.kind, one.lane, aspect, overSole(B, foot, hit)]).toEqual([one.kind, one.lane, aspect, true]);
                }
            }
        }
    });

    test('THE STORM STAYS WHERE THE RUN LEFT IT: a loss never clears, and is never slowed', () => {
        for (const t of MOMENTS) expect(lostAt(t, FROMS[0], P, 0.63, CONFIG)).toMatchObject({ weather: 0.63, clearing: 0, pace: 1 });
    });

    test('NONE LEFT STANDING: the mount gives way, the frame fades to dark, and the card at the old moment', () => {
        let last = 0;
        for (const t of moments(L.calm.card + 0.5)) {
            const at = lostAt(t, FROMS[3], null, 0.6, CONFIG);
            expect([at.eye[0], at.eye[2], at.charge]).toEqual([0, 0, null]);
            expect(at.shade - last).toBeGreaterThanOrEqual(0);
            expect(at.shade - last).toBeLessThan(0.03);
            expect(at.card).toBe(t >= L.calm.card);
            last = at.shade;
        }
        expect(last).toBe(1);
    });

    test('UNDER CALM, A STILL: the visitor\'s frame throughout, the dark faded up and never cut, no charge, and the card at the old moment', () => {
        for (const from of FROMS) {
            let last = 0;
            for (const t of moments(L.calm.card + 0.5)) {
                const at = lostAt(t, from, P, 0.6, CONFIG, { calm: true });
                expect(at.eye).toEqual(SEAT);
                expect([at.yaw, at.pitch, at.roll, at.zoom, at.charge]).toEqual([from.yaw, from.pitch, 0, from.zoom, null]);
                expect(at.shade - last).toBeGreaterThanOrEqual(0);
                expect(at.shade - last).toBeLessThan(0.03);
                expect(at.card).toBe(t >= L.calm.card);
                last = at.shade;
            }
            expect(last).toBe(1);
        }
    });
});

describe('THE RULES, when the line has fallen', () => {
    /** A medium run played `seconds` with nobody at the gun and the line kept
     *  up, then ended. */
    function lostRun(seconds) {
        const sim = createSim(CONFIG, 'medium');
        for (let i = 0; i < seconds * CONFIG.sim.hz && sim.state.phase === 'running'; i++) {
            sim.step({});
            sim.state.health = sim.state.maxHealth;
        }
        sim.drain();
        return sim;
    }

    test('EVERY TITAN STILL UP EASES TO STANDING WHERE IT IS, ON THE FOOT IT HAD PLANTED: that foot never moves, no foot goes under the ground, and it ends standing square', () => {
        const seen = new Set();
        for (const seconds of [40, 60, 75, 95, 120]) {
            const sim = lostRun(seconds);
            const up = sim.state.titans.filter((t) => isLiving(t) && t.state !== 'rising');
            for (const t of up) seen.add(t.state + (t.throwing ? '+throw' : ''));
            const before = new Map(up.map((t) => {
                const p = sim.placed(t);
                return [t.id, { planted: p.planted || 'L', joints: jointsOf(t.build, p.pose, p.place) }];
            }));
            sim.state.health = 0;
            sim.step({});
            expect(sim.state.phase).toBe('lost');
            for (let i = 0; i < (CONFIG.gait.settle + 0.5) * CONFIG.sim.hz; i++) {
                sim.step({});
                for (const t of up) {
                    const was = before.get(t.id);
                    const p = sim.placed(t);
                    const j = jointsOf(t.build, p.pose, p.place);
                    const sole = `sole${was.planted}`;
                    expect(Math.hypot(j[sole][0] - was.joints[sole][0], j[sole][2] - was.joints[sole][2])).toBeLessThan(1e-6);
                    expect(Math.min(j.soleL[1], j.soleR[1])).toBeGreaterThan(-1e-6);
                }
            }
            for (const t of up) {
                const square = stancePose(t.build, standStance(CONFIG.gait));
                const p = sim.placed(t);
                for (const [bone, a] of Object.entries(square)) {
                    expect([t.id, bone, p.pose[bone].x]).toEqual([t.id, bone, expect.closeTo(a.x || 0, 12)]);
                    expect([t.id, bone, p.pose[bone].z || 0]).toEqual([t.id, bone, expect.closeTo(a.z || 0, 12)]);
                }
            }
        }
        expect([...seen].some((s) => s.startsWith('walking'))).toBe(true);
        expect([...seen].some((s) => !s.startsWith('walking'))).toBe(true);
    });

    test('NO JUMP AS IT BEGINS: the first step of easing is the pose it was frozen in, near enough', () => {
        const sim = lostRun(75);
        const up = sim.state.titans.filter((t) => isLiving(t) && t.state !== 'rising');
        expect(up.length).toBeGreaterThan(0);
        sim.state.health = 0;
        sim.step({});
        expect(sim.state.phase).toBe('lost');
        const frozen = new Map(up.map((t) => [t.id, sim.placed(t)]));
        sim.step({});
        for (const t of up) {
            const was = frozen.get(t.id);
            const now = sim.placed(t);
            for (const bone of Object.keys(was.pose)) {
                expect(Math.abs((now.pose[bone].x || 0) - (was.pose[bone].x || 0))).toBeLessThan(0.01);
            }
            expect(Math.hypot(now.place.x - was.place.x, now.place.z - was.place.z)).toBeLessThan(0.05);
        }
    });

    test('FROM ANY POSE THE RULES HAVE: mid-stride on either foot, the wind-up, the blow, and a knee, each on its own planted foot', () => {
        const gait = CONFIG.gait;
        for (const kind of KINDS) {
            const titan = createTitan(1, { kind, lane: 2 }, CONFIG, CONFIG.difficulty.hard, { risen: true });
            const { build, lane } = titan;
            const alives = [];
            for (const walked of [0.3, 0.5, 0.9, 1.4].map((k) => k * build.step + 2 * build.step)) {
                const w = walkPlacement(build, lane, walked, gait);
                alives.push({ pose: w.pose, place: w.place, planted: w.planted });
            }
            const lineSpot = lanePoint(lane, lane.length, build.hipHalf);
            for (const stance of [gait.stances.windup, gait.stances.strike]) {
                const pose = stancePose(build, stance);
                alives.push({ pose, place: rootFor(build, pose, lane.heading, lineSpot, 'L'), planted: 'L' });
            }
            const kneel = blendPose(stancePose(build, standStance(gait)), kneelPose(build, 'R', build.step * 0.4, gait), 0.8);
            alives.push({ pose: kneel, place: rootFor(build, kneel, lane.heading, lineSpot, 'L'), planted: 'L' });
            for (const alive of alives) {
                const sole = jointsOf(build, alive.pose, alive.place)[`sole${alive.planted}`];
                for (let u = 0; u <= 1.0001; u += 0.05) {
                    const now = settlePlacement(build, alive, u, gait);
                    const j = jointsOf(build, now.pose, now.place);
                    expect(Math.hypot(j[`sole${alive.planted}`][0] - sole[0], j[`sole${alive.planted}`][2] - sole[2])).toBeLessThan(1e-6);
                    expect(j[`sole${alive.planted}`][1]).toBeCloseTo(0, 6);
                }
                expect(settlePlacement(build, alive, 1, gait).pose).toEqual(stancePose(build, standStance(gait)));
            }
        }
    });

    test('THE ONE THE ENDING CHOSE CHARGES, ON THE ENDING\'S CLOCK, and no other: placed as its plan has it, each footfall told once and in order, and nothing else of it heard', () => {
        const sim = lostRun(95);
        const up = sim.state.titans.filter((t) => isLiving(t) && t.state !== 'rising').sort((a, b) => a.range - b.range);
        expect(up.length).toBeGreaterThan(1);
        const [chosen, other] = up;
        // Told while the run is on, it does nothing.
        const early = chargeOf(chosen.build, sim.placed(chosen), CONFIG);
        sim.step({ charge: { id: chosen.id, plan: early, t: 1 } });
        expect(chosen.charge).toBeUndefined();
        sim.state.health = 0;
        sim.step({});
        expect(sim.state.phase).toBe('lost');
        sim.drain();
        const plan = chargeOf(chosen.build, sim.placed(chosen), CONFIG);
        const told = [];
        for (const t of [...moments(plan.card, 1 / 60), 2.5, plan.card + 1]) {
            sim.step({ charge: { id: chosen.id, plan, t } });
            const want = chargeAt(plan, Math.max(t, chosen.charge.t), CONFIG);
            const p = sim.placed(chosen);
            expect(Math.hypot(p.place.x - want.place.x, p.place.z - want.place.z)).toBeLessThan(1e-9);
            told.push(...sim.drain());
        }
        const falls = told.filter((e) => e.type === 'footfall');
        expect(falls.map((e) => [e.id, e.x, e.z])).toEqual(plan.falls.map((f) => [chosen.id, f.at[0], f.at[1]]));
        for (const type of ['strike', 'windup', 'throw', 'damaged', 'released']) expect(told.map((e) => e.type)).not.toContain(type);
        // The rest stand where they eased to.
        expect(sim.placed(other).pose).toEqual(stancePose(other.build, standStance(CONFIG.gait)));
        // One climbing out of the ground is never told to.
        const rising = createTitan(99, { kind: 'walker', lane: 3 }, CONFIG, CONFIG.difficulty.hard);
        sim.state.titans.push(rising);
        sim.step({ charge: { id: 99, plan, t: 1 } });
        expect(rising.charge).toBeUndefined();
    });

    test('ONE CLIMBING OUT GOES ON CLIMBING, to the top and no further, and with no charge nothing a titan does now is heard or felt', () => {
        const titan = createTitan(1, { kind: 'walker', lane: 3 }, CONFIG, CONFIG.difficulty.hard);
        expect(titan.state).toBe('rising');
        titan.t = titan.rise * 0.4;
        settleTitan(titan, 1);
        expect(titan.t).toBeCloseTo(titan.rise * 0.4 + 1, 9);
        for (let i = 0; i < 100; i++) settleTitan(titan, 1);
        expect(titan.t).toBe(titan.rise);
        expect(titan.settle).toBeUndefined();
        expect(poseOf(titan, CONFIG)).toBeDefined();
        const sim = lostRun(75);
        sim.state.health = 0;
        sim.step({});
        sim.drain();
        for (let i = 0; i < 4 * CONFIG.sim.hz; i++) sim.step({});
        const said = sim.drain().map((e) => e.type);
        for (const type of ['strike', 'windup', 'step', 'footfall', 'throw', 'risen', 'breach', 'released', 'damaged']) expect(said).not.toContain(type);
    });

    test('WHAT FELL STAYS WHERE IT FELL for the shot and the card, as on a win', () => {
        const sim = createSim(CONFIG, 'easy');
        for (let i = 0; i < 20 * CONFIG.sim.hz; i++) sim.step({});
        const titan = sim.state.titans.find(isLiving);
        sim.fell(titan.id, CONFIG.qa.ending.blow);
        sim.state.health = 0;
        sim.step({});
        expect(sim.state.phase).toBe('lost');
        for (let i = 0; i < 30 * CONFIG.sim.hz; i++) sim.step({});
        const lying = sim.state.titans.find((t) => t.id === titan.id);
        expect(lying).toBeDefined();
        expect(lying.gone).toBeFalsy();
    });

    test('A WIN AND A LOSS IN THE SAME STEP IS A WIN (PRD 13.3)', () => {
        const sim = createSim({ ...CONFIG, waves: { ...CONFIG.waves, easy: [{ kind: 'walker', lane: 3, gap: 0 }] } }, 'easy');
        for (let i = 0; i < 60 * CONFIG.sim.hz && !sim.state.titans.some((t) => isLiving(t) && t.state === 'walking'); i++) sim.step({});
        const last = sim.state.titans.find(isLiving);
        sim.fell(last.id, CONFIG.qa.ending.blow);
        sim.state.health = 0;
        sim.step({});
        expect(sim.state.phase).toBe('won');
    });

    test('A SCREENSHOT ADDRESS CAN END THE LINE as a titan\'s own blow, and nothing else: all the health there is, once', () => {
        const sim = lostRun(75);
        const titan = sim.state.titans.find((t) => isLiving(t) && t.state !== 'rising' && t.state !== 'walking') || sim.state.titans.find(isLiving);
        const health = sim.state.health;
        expect(sim.ruin(titan.id)).toBe(health);
        expect(sim.drain()).toEqual([
            { type: 'strike', id: titan.id, damage: health },
            { type: 'damaged', id: titan.id, amount: health, health: 0 }
        ]);
        expect(sim.ruin(titan.id)).toBe(0);
        sim.step({});
        expect(sim.state.phase).toBe('lost');
        expect(sim.ruin(titan.id)).toBe(0);
    });
});

describe('THE MOUNT, THE CHARGE AND THE STAMP, HEARD', () => {
    const at = { x: 0, y: CONFIG.seat.eyeHeight, z: 0, yaw: 0 };

    test('the mount: steel giving way and the gun\'s weight coming down on it, at the gun, on the board with the gun\'s own', () => {
        const cues = hearSetting(createHearing(), [{ kind: 'mount', point: [0, CONFIG.seat.eyeHeight - 3, 0] }], at, CONFIG.sound, { rng: () => 0.5 });
        expect(cues.map((c) => c.voice)).toEqual(['mount']);
        expect(cues[0].delay).toBeLessThan(0.02);
        expect(AT_GUN).toContain('mount');
    });

    test('the charge: the titan\'s roar as it sets off, from where it is, late by its distance', () => {
        const cues = hearSetting(createHearing(), [{ kind: 'charge', point: [0, 90, -100] }], at, CONFIG.sound, { rng: () => 0.5 });
        expect(cues.map((c) => c.voice)).toEqual(['roar']);
        expect(cues[0].delay).toBeCloseTo(Math.hypot(90 - CONFIG.seat.eyeHeight, 100) / 343, 1);
    });

    test('the stamp: at once, from right over the eye, a weight lower and longer than any footfall, and the lens cracking, on the board', () => {
        const cues = hearSetting(createHearing(), [{ kind: 'stomp', point: [0, CONFIG.seat.eyeHeight, 0] }], at, CONFIG.sound, { rng: () => 0.5 });
        expect(cues.map((c) => c.voice)).toEqual(['stomp']);
        expect(cues[0].delay).toBeLessThan(0.01);
        const V = CONFIG.sound.voices;
        const lowest = (voice) => Math.min(...voice.layers.filter((l) => l.tone).map((l) => l.to || l.hz));
        const longest = (voice) => Math.max(...voice.layers.map((l) => l.decay));
        expect(lowest(V.stomp)).toBeLessThan(lowest(V.footfall));
        expect(longest(V.stomp)).toBeGreaterThan(longest(V.footfall));
        expect(V.stomp.layers.some((l) => l.noise === 'bandpass' && l.hz >= 2000 && l.decay < 0.1)).toBe(true);
        expect(AT_GUN).toContain('stomp');
    });
});

describe('THE DARK, DRAWN (finaleview.js)', () => {
    test('shown only while it darkens anything, its opacity, and gone again', async () => {
        const { createFinaleView } = await import('../www/titan/js/finaleview.js');
        const classes = new Set();
        const shade = {
            classList: { toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)) },
            style: {}
        };
        const view = createFinaleView({ shade });
        view.shadeTo(0.5);
        expect(classes.has('visible')).toBe(true);
        expect(shade.style.opacity).toBe('0.500');
        expect(view.state()).toEqual({ shade: 0.5 });
        view.shadeTo(1.4);
        expect(shade.style.opacity).toBe('1.000');
        view.reset();
        expect(classes.has('visible')).toBe(false);
        expect(view.state()).toEqual({ shade: 0 });
        expect(() => createFinaleView().shadeTo(0.7)).not.toThrow();
    });
});

describe('the loss on the page', () => {
    let dom;
    let main;

    beforeEach(() => {
        jest.useFakeTimers({ doNotFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'queueMicrotask', 'nextTick', 'setImmediate'] });
    });
    afterEach(() => {
        jest.clearAllTimers();
        jest.useRealTimers();
        if (dom) dom.uninstall();
        dom = null;
    });

    async function boot({ search = '?ending=lost', reduced = false } = {}) {
        installThree();
        dom = installDom();
        Object.assign(dom.windowStub.location, { hostname: 'localhost', search });
        dom.windowStub.matchMedia = (media) => ({ media, matches: reduced && /reduced-motion/.test(media) });
        jest.resetModules();
        main = await import('../www/titan/js/main.js');
        await flushAsync(40);
        return main;
    }

    const CARDS = ['briefing', 'pause', 'settings', 'end'];
    const cardsUp = () => CARDS.filter((card) => !dom.el(`${card}-card`).classList.contains('hidden'));
    const shown = (id) => dom.el(id).classList.contains('visible');
    const key = (code) => fire(dom.documentStub, 'keydown', { code, target: dom.documentStub.body, preventDefault() {} });
    const play = (seconds) => { for (let i = 0; i < Math.round(seconds * 60); i++) main.frame(1 / 60); };
    const felled = () => Math.min(CONFIG.qa.ending.felled, CONFIG.waves.easy.length - 1);

    test('THE BLOW THAT ENDS THE LINE BEGINS THE SHOT: the felled counted, the buttons gone, the HUD fading, the mouse handed back, Skip up and focused', async () => {
        await boot();
        play(1 / 60);
        const s = main.getState();
        expect(s).toMatchObject({ phase: 'lost', card: null });
        expect(s.ending).toMatchObject({ kind: 'lost', over: false, held: false, calm: false });
        expect(s.run.felled).toBe(felled());
        for (const id of ['fire-btn', 'zoom-btn', 'pause-btn', 'sound-btn']) expect([id, shown(id)]).toEqual([id, false]);
        expect(dom.el('game-hud').classList.contains('ending')).toBe(true);
        expect(shown('skip-ending-btn')).toBe(true);
        expect(dom.documentStub.activeElement).toBe(dom.el('skip-ending-btn'));
        expect(cardsUp()).toEqual([]);
    });

    test('THE NEAREST TITAN STANDING IS THE ONE THAT CHARGES, of several, and never one still climbing out', async () => {
        await boot({ search: '?ending=lost&felled=0' });
        play(1 / 60);
        const sim = main.__test__.sim();
        const standing = sim.state.titans.filter((t) => isLiving(t) && t.state !== 'rising').sort((a, b) => a.range - b.range);
        expect(standing.length).toBeGreaterThan(1);
        expect(standing[standing.length - 1].range).toBeGreaterThan(standing[0].range + 50);
        expect(main.getState().ending.plan.id).toBe(standing[0].id);
    });

    test('FROM THE SEAT, NO FADE: it charges on the page\'s own rules, each footfall felt at the seat and its dust thrown, its roar heard, and the frame open until its foot is over the gun', async () => {
        await boot();
        play(1 / 60);
        const plan = main.getState().ending.plan;
        const sim = main.__test__.sim();
        const titan = sim.state.titans.find((t) => t.id === plan.id);
        const before = jointsOf(titan.build, sim.placed(titan).pose, sim.placed(titan).place).pelvis;
        const thrown = main.getState().motes.emitted;
        let shaken = 0;
        while (main.getState().ending.t < plan.dark - 0.05) {
            main.frame(1 / 60);
            const s = main.getState();
            expect(shown('ending-shade')).toBe(false);
            expect([s.ending.eye[0], s.ending.eye[2]]).toEqual([0, 0]);
            shaken = Math.max(shaken, s.shake);
        }
        let s = main.getState();
        expect(shaken).toBeGreaterThan(0.2);
        expect(s.motes.emitted - thrown).toBeGreaterThan(plan.strides * 5);
        // The mount, then the roar.
        expect(s.ending.heard).toBe(2);
        // It came: its stamping foot is over the gun, low, and coming down.
        const p = sim.placed(titan);
        const j = jointsOf(titan.build, p.pose, p.place);
        expect(Math.hypot(j.pelvis[0], j.pelvis[2])).toBeLessThan(Math.hypot(before[0], before[2]) - 30);
        const soles = [j.soleL, j.soleR].sort((a, b) => Math.hypot(a[0], a[2]) - Math.hypot(b[0], b[2]));
        expect(Math.hypot(soles[0][0], soles[0][2])).toBeLessThan(CONFIG.titans.frame.footFront * titan.build.height / 100);
        expect(soles[0][1]).toBeLessThan(EYE[1] + C.dark + 4);
        play(0.1);
        s = main.getState();
        expect(shown('ending-shade')).toBe(true);
        expect(Number(dom.el('ending-shade').style.opacity)).toBe(1);
        expect(s.ending.heard).toBe(3);
        expect(cardsUp()).toEqual([]);
        play(plan.card - main.getState().ending.t + 0.05);
        s = main.getState();
        expect(cardsUp()).toEqual(['end']);
        expect(dom.el('end-card').classList.contains('arriving')).toBe(true);
        expect(dom.el('end-title').textContent).toBe('The line fell');
        expect(dom.el('end-summary').textContent).toContain(`${felled()} transports got away`);
        expect(s.ending).toMatchObject({ over: true, weather: s.weather, clearing: 0, shade: 1 });
        expect(shown('skip-ending-btn')).toBe(false);
        expect(s.ending.heard).toBe(3);
        const t = s.ending.t;
        play(1);
        expect(main.getState().ending.t).toBe(t);
    });

    test('THE LINE FIGHTS TO THE LAST (TASKS T9c): while it charges, what is left of the line is on it and firing, and the trench aims at it; and all of it falls quiet once its foot is down', async () => {
        await boot();
        play(1 / 60);
        const plan = main.getState().ending.plan;
        const fired = main.getState().ambient.rounds;
        let aimed = 0;
        let aiming = false;
        let frames = 0;
        while (main.getState().ending.t < plan.dark - 0.05) {
            main.frame(1 / 60);
            frames += 1;
            const s = main.getState();
            if (s.ambient.aimedAt === plan.id) aimed += 1;
            if (s.soldiers.aiming) aiming = true;
        }
        expect(aimed).toBeGreaterThan(frames * 0.8);
        expect(main.getState().ambient.rounds).toBeGreaterThan(fired);
        expect(aiming).toBe(true);
        play(plan.card - main.getState().ending.t + 0.5);
        expect(main.getState().ambient.aimedAt).toBe(null);
        const after = main.getState().ambient.rounds;
        play(1);
        expect(main.getState().ambient.rounds).toBe(after);
    });

    test('ONE CAUGHT FAR OUT RUNS (`&range=500`): more strides, quicker, flattening what it runs over, and the card still inside ten seconds', async () => {
        await boot({ search: '?ending=lost&range=500' });
        const flat = main.getState().flattened;
        play(1 / 60);
        const plan = main.getState().ending.plan;
        const sim = main.__test__.sim();
        expect(sim.state.titans.find((t) => t.id === plan.id).range).toBeGreaterThan(400);
        expect(plan.strides).toBeGreaterThan(4);
        const charger = sim.state.titans.find((t) => t.id === plan.id);
        expect(plan.pace).toBeLessThan(C.pace * Math.sqrt(charger.build.height / 100));
        expect(plan.card).toBeLessThan(10);
        play(plan.card + 0.1);
        expect(cardsUp()).toEqual(['end']);
        expect(main.getState().flattened).toBeGreaterThan(flat);
    });

    test('NONE LEFT STANDING: the frame fades to dark, and the card at the old moment', async () => {
        await boot();
        for (const titan of main.__test__.sim().state.titans) {
            if (!isLiving(titan)) continue;
            titan.state = 'rising';
            titan.t = 0;
        }
        play(1 / 60);
        expect(main.getState()).toMatchObject({ phase: 'lost' });
        expect(main.getState().ending.plan).toBe(null);
        play(L.calm.card - 0.1);
        expect(main.getState().ending.shade).toBeGreaterThan(0.99);
        expect(cardsUp()).toEqual([]);
        play(0.15);
        expect(cardsUp()).toEqual(['end']);
    });

    test('SKIP, OR ESCAPE, GOES STRAIGHT TO THE CARD over the dark', async () => {
        for (const how of ['button', 'escape']) {
            await boot();
            play(0.5);
            if (how === 'button') dom.el('skip-ending-btn').click();
            else key('Escape');
            expect([how, cardsUp()]).toEqual([how, ['end']]);
            const s = main.getState();
            expect(s.ending).toMatchObject({ over: true, shade: 1 });
            expect(s.ending.t).toBe(s.ending.plan.card);
            expect(s.ending.launched).toBe(s.ending.groups);
            dom.uninstall();
            dom = null;
        }
    });

    test('PLAY AGAIN AND CHANGE DIFFICULTY LEAVE IT BEHIND: no dark, the trench manned, the HUD whole', async () => {
        await boot();
        play(1 / 60);
        play(main.getState().ending.plan.card + 0.1);
        dom.el('again-btn').click();
        play(1 / 60);
        let s = main.getState();
        expect(s).toMatchObject({ phase: 'playing', ending: null });
        expect(shown('ending-shade')).toBe(false);
        expect(s.finale.shade).toBe(0);
        expect(s.soldiers.standing).toBe(s.soldiers.soldiers);
        expect(dom.el('game-hud').classList.contains('ending')).toBe(false);
        dom.uninstall();
        await boot();
        play(1);
        dom.el('skip-ending-btn').click();
        dom.el('end-level-btn').click();
        s = main.getState();
        expect(s).toMatchObject({ phase: 'briefing', ending: null });
        expect(shown('ending-shade')).toBe(false);
    });

    test('UNDER REDUCED MOTION, A STILL: no charge, the frame faded to dark, the mount still heard, and the card at the old moment', async () => {
        await boot({ reduced: true });
        play(1 / 60);
        expect(main.getState().ending).toMatchObject({ calm: true, plan: null });
        expect(dom.el('game-hud').classList.contains('ended')).toBe(true);
        play(L.calm.shade[1] + 0.05);
        expect(shown('ending-shade')).toBe(true);
        expect(Number(dom.el('ending-shade').style.opacity)).toBeCloseTo(1, 2);
        expect(main.getState().ending).toMatchObject({ heard: 1, charge: null });
        play(L.calm.card - L.calm.shade[1]);
        expect(cardsUp()).toEqual(['end']);
        dom.uninstall();
        await boot({ reduced: true });
        play(0.5);
        dom.el('skip-ending-btn').click();
        expect(main.getState().ending.t).toBe(L.calm.card);
    });

    test('A WIN AND A LOSS IN THE SAME STEP IS THE WIN\'S SHOT', async () => {
        await boot({ search: '?ending=won' });
        main.__test__.sim().state.health = 0;
        play(1 / 60);
        expect(main.getState()).toMatchObject({ phase: 'won' });
        expect(main.getState().ending.kind).toBe('won');
    });

    test('?ending=lost&at=3 HOLDS IT THERE, mid-charge, until Skip goes on to the card; and not from the public site', async () => {
        await boot({ search: '?ending=lost&at=3' });
        const held = main.getState();
        expect(held.ending.t).toBeCloseTo(3, 1);
        expect(held.ending).toMatchObject({ held: true, over: false, kind: 'lost', shade: 0 });
        play(1);
        expect(main.getState().ending.t).toBe(held.ending.t);
        dom.el('skip-ending-btn').click();
        expect(cardsUp()).toEqual(['end']);
        dom.uninstall();
        installThree();
        dom = installDom();
        Object.assign(dom.windowStub.location, { hostname: 'www.scenexp.com', search: '?ending=lost' });
        jest.resetModules();
        main = await import('../www/titan/js/main.js');
        await flushAsync(40);
        expect(main.getState()).toMatchObject({ phase: 'intro', ending: null, run: null });
    });
});
