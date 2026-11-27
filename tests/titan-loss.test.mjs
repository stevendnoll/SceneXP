// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * A lost run's ending (www/titan/js/finale.js `lostAt`, TASKS T9c, PRD
 * 13.1): about six seconds from the blow that ends the line. (Steve's look
 * at the first cuts: "First the screen goes blurry, then it gets clear and
 * zooms out, then some jets fly away... How about... the camera lying on
 * the ground looking up at the titan, and then... the titan step on the
 * camera and end with that?")
 *
 * Held here: the timeline (the visitor's own frame, the mount giving way and
 * going over as the dark closes, the camera put on the ground ONLY under the
 * whole dark, a dark that fades both ways and comes back at once only as the
 * foot comes down), the camera on the ground (under the foot that comes
 * down, for every kind in every lane and one caught walking, aimed up at it
 * with the titan in the frame on any screen as it looks down, the foot in
 * the frame on its way, and the dark before the sole is near the lens), the
 * stamp itself (from standing square without a jump, the planted foot never
 * moving, no foot under the ground, the stamping foot where its path puts
 * it, hanging and then coming down faster and faster, after the titan has
 * stood), none left standing, the calm still, the dust over the line, the
 * bodies kept out of the camera's way, the rules (every titan still up eases
 * to standing on the foot it had planted, the chosen one stamps on the
 * ending's clock and no other, one climbing out goes on climbing, the fallen
 * stay, a win and a loss in one step is a win, a screenshot address's
 * blow), the mount and the stamp heard, the dark drawn, and the page.
 */
import { jest } from '@jest/globals';
import { installThree } from './helpers/three-stub.mjs';
import { installDom, flushAsync, fire } from './helpers/dom-stub.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const { lostAt, lurch, groundOf, bankOf, liesOver } = await import('../www/titan/js/finale.js');
const { createSim } = await import('../www/titan/js/sim.js');
const { isLiving, createTitan, poseOf, settleTitan, hurtTitan, stepTitan } = await import('../www/titan/js/titans.js');
const {
    settlePlacement, stancePose, standStance, walkPlacement, kneelPose, blendPose, rootFor,
    stompPlacement, stompPose, stompFoot, stompSpot
} = await import('../www/titan/js/gait.js');
const { jointsOf, framesOf, pointIn } = await import('../www/titan/js/rig.js');
const { lanePoint } = await import('../www/titan/js/field.js');
const { aimDirection, fovFor, acrossFor, zoomedFov } = await import('../www/titan/js/stage.js');
const { hearSetting, createHearing } = await import('../www/titan/js/sound.js');
const { moteAt } = await import('../www/titan/js/motes.js');
const { AT_GUN } = await import('../www/titan/js/board.js');

const L = CONFIG.finale.lost;
const G = L.ground;
const S = CONFIG.gait.stomp;
const DEG = Math.PI / 180;
const SEAT = [0, CONFIG.seat.eyeHeight, 0];
const LIMIT = CONFIG.seat.yawLimit;
const FROMS = [
    { yaw: 0, pitch: 0.1, zoom: 1 },
    { yaw: -LIMIT, pitch: 0.42, zoom: 3 },
    { yaw: LIMIT, pitch: -0.05, zoom: 2 },
    { yaw: 0.7123, pitch: 0.3333, zoom: 1.5 }
];
const SCREENS = [16 / 9, 4 / 3, 9 / 16, 9 / 19.5];
const KINDS = Object.keys(CONFIG.titans.kinds);
// How far past its rest the mount's lurch goes, at most.
const DEEPEST = Math.max(...Array.from({ length: 1001 }, (_, i) => lurch(i / 1000, L.tip.back)));
const sub = (a, b) => a.map((v, k) => v - b[k]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const moments = (until) => Array.from({ length: Math.round(until * 60) + 1 }, (_, i) => i / 60);

/** A titan of `kind` standing square at the line of `lane` (or `walked`
 *  meters down it, caught mid-stride), eased there: `{ titan, square }`. */
function squareAt(kind, lane, walked = null) {
    const titan = createTitan(1, { kind, lane }, CONFIG, CONFIG.difficulty.hard, { risen: true });
    const at = walked === null ? titan.lane.steps * titan.build.step + titan.build.step / 2 : walked;
    const alive = walkPlacement(titan.build, titan.lane, at, CONFIG.gait);
    return { titan, alive, square: settlePlacement(titan.build, alive, 1, CONFIG.gait) };
}

/** Every titan a loss can leave standing: each kind at the line of each
 *  lane, and a walker and an apex caught mid-stride far out. */
const STANDING = [
    ...KINDS.flatMap((kind) => CONFIG.lanes.map((lane) => ({ kind, lane: lane.id, walked: null }))),
    { kind: 'walker', lane: 2, walked: 6.3 * CONFIG.titans.kinds.walker.step },
    { kind: 'apex', lane: 4, walked: 3.7 * CONFIG.titans.kinds.apex.step }
].map((one) => ({ ...one, ...squareAt(one.kind, one.lane, one.walked) }));

const WALKER = STANDING.find((one) => one.kind === 'walker' && one.lane === 3);
const GROUND = groundOf(WALKER.titan.build, WALKER.square, CONFIG);

/** Where `point` is on a camera's frame, rolled as it is, as a share of the
 *  half frame (over 1 is off it), for a screen of `aspect`. */
function shareOnScreen(at, point, aspect) {
    const f = aimDirection(at.yaw, at.pitch);
    const ahead = [f.x, f.y, f.z];
    const flatRight = [Math.cos(at.yaw), 0, Math.sin(at.yaw)];
    const flatUp = cross(flatRight, ahead);
    const r = at.roll || 0;
    const right = flatRight.map((v, k) => v * Math.cos(r) + flatUp[k] * Math.sin(r));
    const up = flatUp.map((v, k) => -flatRight[k] * Math.sin(r) + v * Math.cos(r));
    const d = sub(point, at.eye);
    const z = dot(d, ahead);
    if (z <= 0) return Infinity;
    const tall = zoomedFov(fovFor(aspect, CONFIG.lens), at.zoom);
    const wide = acrossFor(aspect, tall);
    return Math.max(Math.abs(dot(d, right) / z) / Math.tan(wide * DEG / 2), Math.abs(dot(d, up) / z) / Math.tan(tall * DEG / 2));
}

/** A world point in a bone's own frame (the inverse of rig.js pointIn). */
function inFrame(frame, point) {
    const d = sub(point, frame.o);
    return [0, 1, 2].map((i) => frame.m[i] * d[0] + frame.m[3 + i] * d[1] + frame.m[6 + i] * d[2]);
}

/** The stamping foot's frame `u` of the way through the stamp. */
function stampingFoot(one, u) {
    const p = stompPlacement(one.titan.build, one.square, u, CONFIG.gait);
    const stamp = p.planted === 'L' ? 'R' : 'L';
    return { frame: framesOf(one.titan.build, p.pose, p.place)[`foot${stamp}`], placed: p, stamp };
}

/** Whether a point is over the sole of a foot (in its footprint, seen from
 *  above), with `margin` meters to spare on every side. */
function overSole(build, frame, point, margin = 0) {
    const local = inFrame(frame, point);
    const half = build.thick.foot[0] / 2;
    return Math.abs(local[0]) <= half - margin && local[2] >= -build.footBack + margin && local[2] <= build.footFront - margin;
}

/** The sole's height over the ground: its lowest corner. */
function soleHeight(build, frame) {
    let low = Infinity;
    for (const x of [-1, 1]) for (const z of [-build.footBack, build.footFront]) low = Math.min(low, pointIn(frame, [x * build.thick.foot[0] / 2, -build.ankle, z])[1]);
    return low;
}

describe('the timeline', () => {
    const CARD = GROUND.dark + L.hold;
    const MOMENTS = moments(CARD + 0.5);

    test('IT BEGINS ON THE VISITOR\'S OWN FRAME, exactly: the seat, the aim, the sight\'s zoom, level, nothing dark', () => {
        for (const from of FROMS) {
            const at = lostAt(0, from, GROUND, 0.6, CONFIG);
            expect(at.eye).toEqual(SEAT);
            expect([at.yaw, at.pitch, at.zoom, at.roll]).toEqual([from.yaw, from.pitch, from.zoom, 0]);
            expect(at).toMatchObject({ away: 0, pace: 1, hud: 1, gun: 1, shade: 0, stomp: 0, grounded: false, card: false, done: false });
        }
    });

    test('THE MOUNT GIVES WAY: the eye drops, tips down and rolls, past where it comes to rest by a little and back, and the sight lets go', () => {
        expect(lurch(0, L.tip.back)).toBe(0);
        expect(lurch(1, L.tip.back)).toBe(1);
        expect(DEEPEST).toBeGreaterThan(1.02);
        expect(DEEPEST).toBeLessThan(1.15);
        for (const from of FROMS) {
            // Before it goes over.
            const at = lostAt(L.fall.at[0], from, GROUND, 0.6, CONFIG);
            expect(at.eye[1]).toBeLessThan(SEAT[1] - L.tip.drop * 0.5);
            expect(at.pitch).toBeLessThan(from.pitch - 0.05);
            expect(Math.abs(at.roll)).toBeGreaterThan(3 * DEG);
            expect(Math.abs(at.zoom - 1)).toBeLessThan(Math.abs(from.zoom - 1) * 0.5 + 1e-12);
            // Still in the emplacement: the shake goes on, and the eye is never
            // under where the mount drops it, nor off the seat.
            expect(at.away).toBe(0);
            for (const t of MOMENTS) {
                const now = lostAt(t, from, GROUND, 0.6, CONFIG);
                if (now.grounded) break;
                expect(now.eye[1]).toBeGreaterThanOrEqual(SEAT[1] - L.tip.drop * DEEPEST - 1e-9);
                expect([now.eye[0], now.eye[2]]).toEqual([0, 0]);
            }
        }
    });

    test('AND OVER IT GOES AS THE DARK CLOSES: tipped further and rolled more, faster and faster, the gun gone and the HUD with it', () => {
        const [a, b] = L.fall.at;
        const mid = (a + b) / 2;
        for (const from of FROMS) {
            const start = lostAt(a, from, GROUND, 0.6, CONFIG);
            const half = lostAt(mid, from, GROUND, 0.6, CONFIG);
            const end = lostAt(b, from, GROUND, 0.6, CONFIG);
            // The lurch has come to rest by the fall's middle, so the tip is the fall's.
            const firstHalf = Math.abs(half.pitch - start.pitch);
            const secondHalf = Math.abs(end.pitch - half.pitch);
            expect(end.pitch).toBeLessThan(start.pitch - 0.3);
            expect(secondHalf).toBeGreaterThan(firstHalf * 1.5);
            expect(Math.abs(end.roll)).toBeGreaterThan(Math.abs(start.roll) + 0.2);
            expect(end.shade).toBeGreaterThan(0.85);
        }
        for (const t of MOMENTS) {
            const at = lostAt(t, FROMS[0], GROUND, 0.6, CONFIG);
            if (at.shade < 0.99 && t > L.shade.close[1]) expect([t, at.gun, at.hud]).toEqual([t, 0, 0]);
        }
    });

    test('THE CAMERA GOES DOWN ONLY UNDER THE WHOLE DARK: no frame shows the jump, and it never comes back to the seat', () => {
        for (const from of FROMS) {
            let last = lostAt(0, from, GROUND, 0.6, CONFIG);
            let jumps = 0;
            for (const t of MOMENTS.slice(1)) {
                const at = lostAt(t, from, GROUND, 0.6, CONFIG);
                const moved = Math.hypot(...sub(at.eye, last.eye));
                if (moved > 1) {
                    jumps += 1;
                    // The last frame from the seat all but dark, and the first
                    // from the ground wholly.
                    expect([t, last.shade > 0.99, at.shade]).toEqual([t, true, 1]);
                    expect(at.grounded).toBe(true);
                }
                if (at.grounded && t < L.shade.open[0]) expect(at.shade).toBe(1);
                if (last.grounded) expect(at.grounded).toBe(true);
                last = at;
            }
            expect(jumps).toBe(1);
        }
    });

    test('THE DARK IS A FADE BOTH WAYS (a quick one closing, a slower one opening), and comes back at once only as the foot comes down, and stays for the card', () => {
        let last = lostAt(0, FROMS[1], GROUND, 0.6, CONFIG);
        let cut = 0;
        for (const t of MOMENTS.slice(1)) {
            const at = lostAt(t, FROMS[1], GROUND, 0.6, CONFIG);
            const step = at.shade - last.shade;
            // Lighter by at most a twentieth a frame (a fade of half a second
            // or more), darker by at most a tenth (a quarter of a second).
            expect(-step).toBeLessThan(0.05);
            if (step >= 0.1) {
                cut += 1;
                expect([t >= GROUND.dark, at.shade]).toEqual([true, 1]);
            }
            if (t >= GROUND.dark) expect(at.shade).toBe(1);
            last = at;
        }
        expect(cut).toBe(1);
        // Wide open on the ground from the end of the opening to the foot.
        for (let t = L.shade.open[1]; t < GROUND.dark; t += 0.05) expect(lostAt(t, FROMS[0], GROUND, 0.6, CONFIG).shade).toBe(0);
        expect(lostAt(CARD - 0.01, FROMS[0], GROUND, 0.6, CONFIG).card).toBe(false);
        expect(lostAt(CARD, FROMS[0], GROUND, 0.6, CONFIG)).toMatchObject({ card: true, done: true, shade: 1 });
    });

    test('ONCE DOWN IT LIES WHERE IT FELL: one place, one aim, rolled as a thing dropped lies, through its own lens, and nothing shakes it', () => {
        const down = MOMENTS.map((t) => lostAt(t, FROMS[2], GROUND, 0.6, CONFIG)).filter((at) => at.grounded);
        expect(down.length).toBeGreaterThan(60 * 3);
        for (const at of down) {
            expect(at.eye).toEqual(GROUND.eye);
            expect([at.yaw, at.pitch, at.roll, at.zoom]).toEqual([down[0].yaw, down[0].pitch, G.roll, G.zoom]);
            expect([at.away, at.near, at.far]).toEqual([1, G.near, CONFIG.intro.far]);
            expect([at.hud, at.gun]).toEqual([0, 0]);
        }
        expect(Math.abs(G.roll)).toBeGreaterThan(5 * DEG);
        expect(down[0].pitch).toBeGreaterThan(30 * DEG);
    });

    test('ABOUT SIX SECONDS, and never more than eight, whatever stamps', () => {
        for (const one of STANDING) {
            const card = groundOf(one.titan.build, one.square, CONFIG).dark + L.hold;
            expect([one.kind, card > 5, card < 8]).toEqual([one.kind, true, true]);
        }
    });

    test('THE STORM STAYS WHERE THE RUN LEFT IT: a loss never clears, and is never slowed', () => {
        for (const t of MOMENTS) expect(lostAt(t, FROMS[0], GROUND, 0.63, CONFIG)).toMatchObject({ weather: 0.63, clearing: 0, pace: 1 });
    });

    test('NONE LEFT STANDING TO STAMP: the dark closes as ever and stays, the camera never leaves the seat, and the card at the old moment', () => {
        for (const t of moments(L.calm.card + 0.5)) {
            const at = lostAt(t, FROMS[3], null, 0.6, CONFIG);
            expect([at.grounded, at.stomp, at.eye[0], at.eye[2]]).toEqual([false, 0, 0, 0]);
            if (t >= L.shade.close[1]) expect(at.shade).toBe(1);
            expect(at.card).toBe(t >= L.calm.card);
        }
    });

    test('UNDER CALM, A STILL: the visitor\'s frame throughout, the dark faded up and never cut, no stamp, and the card at the old moment', () => {
        for (const from of FROMS) {
            let last = 0;
            for (const t of moments(L.calm.card + 0.5)) {
                const at = lostAt(t, from, GROUND, 0.6, CONFIG, { calm: true });
                expect(at.eye).toEqual(SEAT);
                expect([at.yaw, at.pitch, at.roll, at.zoom, at.stomp, at.grounded]).toEqual([from.yaw, from.pitch, 0, from.zoom, 0, false]);
                expect(at.shade - last).toBeGreaterThanOrEqual(0);
                expect(at.shade - last).toBeLessThan(0.03);
                expect(at.card).toBe(t >= L.calm.card);
                last = at.shade;
            }
            expect(last).toBe(1);
        }
    });
});

describe('THE CAMERA ON THE GROUND (finale.js groundOf)', () => {
    test('UNDER THE FOOT THAT COMES DOWN, for every kind in every lane and one caught walking: low on the ground, well inside the sole as it lands', () => {
        for (const one of STANDING) {
            const { build } = one.titan;
            const ground = groundOf(build, one.square, CONFIG);
            expect(ground.eye[1]).toBe(G.height);
            const { frame } = stampingFoot(one, 1);
            // Landed flat on the ground.
            expect(Math.abs(soleHeight(build, frame))).toBeLessThan(1e-6);
            // Deep inside it: two fifths of the foot's width clear of every edge.
            expect([one.kind, one.lane, overSole(build, frame, ground.eye, build.thick.foot[0] * 0.4)]).toEqual([one.kind, one.lane, true]);
            // In front of the titan: further from where it stood than its feet were.
            const feet = jointsOf(build, one.square.pose, one.square.place);
            const ahead = stompSpot(build, one.square, CONFIG.gait).ahead;
            expect(dot(sub(ground.eye, feet.soleL), ahead)).toBeGreaterThan(build.leg * 0.5);
            expect(dot(sub(ground.eye, feet.soleR), ahead)).toBeGreaterThan(build.leg * 0.5);
        }
    });

    test('LOOKING UP AT IT AS IT LOOKS DOWN: its head and its hips in the frame on every screen, from the dark opening to the bow, and its face turned down toward the lens', () => {
        for (const one of STANDING.filter((o) => o.walked === null)) {
            const { build } = one.titan;
            const ground = groundOf(build, one.square, CONFIG);
            const at = lostAt(L.shade.open[1], FROMS[0], ground, 0.6, CONFIG);
            const bowAt = L.stomp.at + S.look[1] * ground.seconds;
            for (const [t, u] of [[L.shade.open[1], 0], [bowAt, S.look[1]]]) {
                const view = lostAt(t, FROMS[0], ground, 0.6, CONFIG);
                const p = stompPlacement(build, one.square, u, CONFIG.gait);
                const j = jointsOf(build, p.pose, p.place);
                for (const aspect of SCREENS) {
                    for (const [name, point] of [['head', j.headCenter], ['pelvis', j.pelvis]]) {
                        expect([one.kind, one.lane, t, aspect, name, shareOnScreen(view, point, aspect) < 0.95]).toEqual([one.kind, one.lane, t, aspect, name, true]);
                    }
                }
            }
            // Its face: the way the head looks, against the way to the lens.
            const facing = (u) => {
                const p = stompPlacement(build, one.square, u, CONFIG.gait);
                const head = framesOf(build, p.pose, p.place).head;
                const look = sub(pointIn(head, [0, 0, 1]), head.o);
                const toLens = sub(at.eye, pointIn(head, [0, build.head / 2, 0]));
                return Math.acos(dot(look, toLens) / Math.hypot(...look) / Math.hypot(...toLens)) / DEG;
            };
            expect(facing(S.look[1])).toBeLessThan(facing(0) - 25);
        }
    });

    test('THE FOOT COMES INTO THE FRAME ON ITS WAY, on every screen, before it is over the lens', () => {
        for (const one of STANDING.filter((o) => o.walked === null)) {
            const ground = groundOf(one.titan.build, one.square, CONFIG);
            for (const aspect of SCREENS) {
                let seen = false;
                for (let u = 0; u <= S.down; u += 0.02) {
                    const view = lostAt(L.stomp.at + u * ground.seconds, FROMS[0], ground, 0.6, CONFIG);
                    const { frame } = stampingFoot(one, u);
                    const middle = pointIn(frame, [0, -one.titan.build.ankle / 2, (one.titan.build.footFront - one.titan.build.footBack) / 2]);
                    if (shareOnScreen(view, middle, aspect) < 0.9) seen = true;
                }
                expect([one.kind, one.lane, aspect, seen]).toEqual([one.kind, one.lane, aspect, true]);
            }
        }
    });

    test('THE DARK COMES BEFORE THE SOLE IS NEAR THE LENS: it is over the lens before it comes down, and `stomp.dark` meters above it at the dark, never lower before', () => {
        for (const one of STANDING) {
            const { build } = one.titan;
            const ground = groundOf(build, one.square, CONFIG);
            // As far through as the ending has it.
            const uAt = (t) => lostAt(t, FROMS[0], ground, 0.6, CONFIG).stomp;
            for (let u = S.down; u <= 1; u += 0.01) expect(overSole(build, stampingFoot(one, u).frame, ground.eye, 1)).toBe(true);
            const atDark = soleHeight(build, stampingFoot(one, uAt(ground.dark)).frame);
            expect(atDark - G.height).toBeCloseTo(L.stomp.dark, 3);
            for (let t = L.stomp.at; t < ground.dark; t += 1 / 60) {
                const { frame } = stampingFoot(one, uAt(t));
                if (overSole(build, frame, ground.eye)) expect(soleHeight(build, frame) - G.height).toBeGreaterThan(L.stomp.dark - 1e-6);
            }
            // And well clear of the near plane all the while.
            expect(L.stomp.dark).toBeGreaterThan(G.near * 4);
        }
    });

    test('A BODY LYING OVER THE SPOT IS KEPT OUT OF THE WAY, and one further off is not', () => {
        const far = [GROUND.eye[0] + G.clear + 5, 0, GROUND.eye[2]];
        const near = [GROUND.eye[0] + G.clear - 5, 0, GROUND.eye[2]];
        expect(liesOver({ a: far, b: [far[0] + 20, 0, far[2]] }, GROUND.eye, CONFIG)).toBe(false);
        expect(liesOver({ a: far, b: near }, GROUND.eye, CONFIG)).toBe(true);
        // A fallen titan's reach: as far as a whole body lies from the lens.
        expect(G.clear).toBeGreaterThan(CONFIG.titans.frame.chest);
    });
});

describe('THE STAMP (gait.js stompPose)', () => {
    test('IT BEGINS AS THE TITAN STANDS SQUARE, without a jump, for every kind', () => {
        for (const kind of KINDS) {
            const one = STANDING.find((o) => o.kind === kind);
            const start = stompPlacement(one.titan.build, one.square, 0, CONFIG.gait);
            const square = stancePose(one.titan.build, standStance(CONFIG.gait));
            for (const bone of new Set([...Object.keys(start.pose), ...Object.keys(square)])) {
                const a = start.pose[bone] || {};
                const b = square[bone] || {};
                expect([kind, bone, a.x || 0, a.z || 0]).toEqual([kind, bone, expect.closeTo(b.x || 0, 12), expect.closeTo(b.z || 0, 12)]);
            }
            expect(start.place.x).toBeCloseTo(one.square.place.x, 9);
            expect(start.place.z).toBeCloseTo(one.square.place.z, 9);
            expect(start.place.y).toBeCloseTo(one.square.place.y, 9);
        }
    });

    test('THE PLANTED FOOT NEVER MOVES, no foot goes under the ground, and the stamping foot goes where its path puts it (both legs reach)', () => {
        for (const one of STANDING) {
            const { build } = one.titan;
            const planted = one.square.planted;
            const stamp = planted === 'L' ? 'R' : 'L';
            const was = jointsOf(build, one.square.pose, one.square.place);
            const ahead = stompSpot(build, one.square, CONFIG.gait).ahead;
            for (let u = 0; u <= 1.00001; u += 0.02) {
                const p = stompPlacement(build, one.square, u, CONFIG.gait);
                const j = jointsOf(build, p.pose, p.place);
                expect(Math.hypot(...sub(j[`sole${planted}`], was[`sole${planted}`]))).toBeLessThan(1e-6);
                expect(Math.min(j.soleL[1], j.soleR[1])).toBeGreaterThan(-1e-6);
                const foot = stompFoot(u, S);
                const moved = sub(j[`sole${stamp}`], was[`sole${stamp}`]);
                expect([one.kind, u, moved[1]]).toEqual([one.kind, u, expect.closeTo(foot.lift * build.leg, 4)]);
                expect([one.kind, u, dot(moved, ahead)]).toEqual([one.kind, u, expect.closeTo(foot.forward * build.leg, 4)]);
            }
        }
    });

    test('IT RISES, HANGS OVER THE SPOT, AND COMES DOWN FASTER AND FASTER, landing flat', () => {
        expect(stompFoot(0, S)).toEqual({ forward: 0, lift: 0 });
        expect(stompFoot(1, S).forward).toBe(S.reach);
        expect(stompFoot(1, S).lift).toBeCloseTo(0, 12);
        // Forward all the way before it hangs, and high.
        expect(S.over[1]).toBeLessThan(S.down);
        expect(stompFoot(S.down, S)).toEqual({ forward: S.reach, lift: S.lift });
        expect(S.lift).toBeGreaterThan(0.35);
        let lastDrop = 0;
        let lastLift = S.lift;
        for (let u = S.down + 0.01; u <= 1.00001; u += 0.01) {
            const lift = stompFoot(u, S).lift;
            const drop = lastLift - lift;
            expect(drop).toBeGreaterThan(lastDrop);
            lastDrop = drop;
            lastLift = lift;
        }
    });

    test('IT WAITS FOR THE TITAN TO STAND, and for the dark to open on it', () => {
        expect(L.stomp.at).toBeGreaterThanOrEqual(CONFIG.gait.settle + 0.5);
        expect(L.stomp.at).toBeGreaterThanOrEqual(L.shade.open[1]);
        expect(L.shade.open[0]).toBeGreaterThan(L.shade.close[1]);
    });
});

describe('THE DUST OVER THE LINE', () => {
    const B = L.bank;
    const groups = bankOf(B, 5);

    test('billows along the trench, from the gun outward, thrown while the frame is still open, the same every time', () => {
        expect(groups).toHaveLength(B.count);
        expect(bankOf(B, 5)).toEqual(groups);
        for (let i = 1; i < groups.length; i++) expect(groups[i].after).toBeGreaterThanOrEqual(groups[i - 1].after);
        const reach = Math.max(Math.abs(B.x[0]), Math.abs(B.x[1]));
        for (const g of groups) {
            const [m] = g.list;
            expect(m.hot).toBeFalsy();
            expect(m.at[0]).toBeGreaterThanOrEqual(B.x[0]);
            expect(m.at[0]).toBeLessThanOrEqual(B.x[1]);
            expect(m.at[2]).toBeGreaterThanOrEqual(B.z[0]);
            expect(m.at[2]).toBeLessThanOrEqual(B.z[1]);
            expect(B.colors).toContain(m.color);
            expect(g.after).toBeGreaterThanOrEqual(B.at[0] + (B.at[1] - B.at[0]) * Math.abs(m.at[0]) / reach - 1e-9);
            expect(g.after).toBeLessThan(L.shade.close[1]);
        }
        // Some of it right in front of the gun.
        expect(groups.some((g) => Math.abs(g.list[0].at[0]) < 20 && g.after < L.shade.close[0])).toBe(true);
    });

    test('NONE OF IT IS IN THE WAY ON THE GROUND: from the moment the dark opens, every billow is gone or well clear of any camera, in the strongest wind', () => {
        let checked = 0;
        for (const one of STANDING) {
            const eye = groundOf(one.titan.build, one.square, CONFIG).eye;
            for (const g of groups) {
                for (const m of g.list) {
                    for (let t = L.shade.open[0]; t <= L.shade.open[1] + 3; t += 0.1) {
                        const now = moteAt(m, t - g.after, 1);
                        if (!now || !(now.size > 0)) continue;
                        checked += 1;
                        expect(Math.hypot(...sub(now.point, eye))).toBeGreaterThan(now.size);
                    }
                }
            }
        }
        expect(checked).toBeGreaterThan(0);
    });

    test('A PHONE THROWS HALF, and every billow fits the soft pool at once', () => {
        const share = CONFIG.motes.pool.mobile.share;
        expect(bankOf(B, 5, share)).toHaveLength(Math.round(B.count * share));
        expect(B.count).toBeLessThan(CONFIG.motes.pool.soft / 4);
        expect(Math.round(B.count * share)).toBeLessThan(CONFIG.motes.pool.mobile.soft / 4);
    });
});

describe('THE RULES, when the line has fallen', () => {
    const atLine = (titan) => isLiving(titan) && titan.state !== 'rising' && titan.state !== 'walking';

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

    test('THE ONE THE ENDING CHOSE STAMPS, ON THE ENDING\'S CLOCK, and no other: as far through as it is told, from standing where it eased to', () => {
        const sim = lostRun(95);
        const up = sim.state.titans.filter((t) => isLiving(t) && t.state !== 'rising');
        expect(up.length).toBeGreaterThan(1);
        const [chosen, other] = up;
        // Told while the run is on, it does nothing.
        sim.step({ stomp: { id: chosen.id, u: 0.5 } });
        expect(chosen.stomp).toBeUndefined();
        sim.state.health = 0;
        sim.step({});
        expect(sim.state.phase).toBe('lost');
        for (let i = 0; i < CONFIG.gait.settle * CONFIG.sim.hz + 2; i++) sim.step({});
        const square = sim.placed(chosen);
        for (const u of [0.3, 0.8, 1, 7]) {
            sim.step({ stomp: { id: chosen.id, u } });
            const want = stompPlacement(chosen.build, square, Math.min(1, u), CONFIG.gait);
            const p = sim.placed(chosen);
            expect(p.place.x).toBeCloseTo(want.place.x, 9);
            expect(p.place.z).toBeCloseTo(want.place.z, 9);
            for (const bone of Object.keys(want.pose)) expect(p.pose[bone].x).toBeCloseTo(want.pose[bone].x, 12);
            expect(sim.placed(other).pose).toEqual(stancePose(other.build, standStance(CONFIG.gait)));
        }
        // Nothing of it is heard or felt: the stamp's sound is the ending's.
        const said = sim.drain().map((e) => e.type);
        for (const type of ['strike', 'footfall', 'damaged']) expect(said).not.toContain(type);
        // One climbing out of the ground is never told to.
        const rising = createTitan(9, { kind: 'walker', lane: 3 }, CONFIG, CONFIG.difficulty.hard);
        sim.state.titans.push(rising);
        sim.step({ stomp: { id: 9, u: 0.5 } });
        expect(rising.stomp).toBeUndefined();
    });

    test('ONE CLIMBING OUT GOES ON CLIMBING, to the top and no further, and nothing a titan does now is heard or felt', () => {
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
        const titan = sim.state.titans.find(atLine) || sim.state.titans.find(isLiving);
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
        const won = createSim({ ...CONFIG, waves: { ...CONFIG.waves, easy: [{ kind: 'walker', lane: 3, gap: 0 }] } }, 'easy');
        for (let i = 0; i < 60 * CONFIG.sim.hz && !won.state.titans.some((t) => isLiving(t) && t.state === 'walking'); i++) won.step({});
        won.fell(won.state.titans.find(isLiving).id, CONFIG.qa.ending.blow);
        won.step({});
        expect(won.state.phase).toBe('won');
        const left = won.state.health;
        expect(left).toBeGreaterThan(0);
        expect(won.ruin(1)).toBe(0);
        expect(won.state.health).toBe(left);
        won.drain();
        won.step({});
        expect(won.state.phase).toBe('won');
    });
});

describe('THE MOUNT AND THE STAMP, HEARD', () => {
    const at = { x: 0, y: CONFIG.seat.eyeHeight, z: 0, yaw: 0 };

    test('the mount: steel giving way and the gun\'s weight coming down on it, at the gun, on the board with the gun\'s own', () => {
        const cues = hearSetting(createHearing(), [{ kind: 'mount', point: [0, CONFIG.seat.eyeHeight - 3, 0] }], at, CONFIG.sound, { rng: () => 0.5 });
        expect(cues.map((c) => c.voice)).toEqual(['mount']);
        expect(cues[0].delay).toBeLessThan(0.02);
        const layers = CONFIG.sound.voices.mount.layers;
        expect(layers.some((l) => l.noise === 'bandpass' && l.tremolo)).toBe(true);
        expect(layers.some((l) => l.tone && l.hz < 60 && l.at > 0.1)).toBe(true);
        expect(AT_GUN).toContain('mount');
    });

    test('the stamp: at once, from right under it, a weight lower and longer than any footfall, and the lens cracking, on the board', () => {
        const cues = hearSetting(createHearing(), [{ kind: 'stomp', point: [0, CONFIG.seat.eyeHeight, 0] }], at, CONFIG.sound, { rng: () => 0.5 });
        expect(cues.map((c) => c.voice)).toEqual(['stomp']);
        expect(cues[0].delay).toBeLessThan(0.01);
        const V = CONFIG.sound.voices;
        const lowest = (voice) => Math.min(...voice.layers.filter((l) => l.tone).map((l) => l.to || l.hz));
        const longest = (voice) => Math.max(...voice.layers.map((l) => l.decay));
        expect(lowest(V.stomp)).toBeLessThan(lowest(V.footfall));
        expect(longest(V.stomp)).toBeGreaterThan(longest(V.footfall));
        expect(V.stomp.layers.some((l) => l.noise === 'bandpass' && l.hz >= 2000 && l.decay < 0.1)).toBe(true);
        expect(V.stomp.loud).toBe(true);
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
        // With no element on the page, nothing breaks.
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
    const cardAt = () => main.getState().ending.ground.dark + L.hold;

    test('THE BLOW THAT ENDS THE LINE BEGINS THE SHOT: the felled counted, the buttons gone, the HUD fading, the mouse handed back, Skip up and focused', async () => {
        await boot();
        play(1 / 60);
        const s = main.getState();
        expect(s).toMatchObject({ phase: 'lost', card: null });
        expect(s.ending).toMatchObject({ kind: 'lost', over: false, held: false, calm: false, grounded: false });
        expect(s.run.felled).toBe(felled());
        for (const id of ['fire-btn', 'zoom-btn', 'pause-btn', 'sound-btn']) expect([id, shown(id)]).toEqual([id, false]);
        expect(dom.el('game-hud').classList.contains('ending')).toBe(true);
        expect(shown('skip-ending-btn')).toBe(true);
        expect(dom.documentStub.activeElement).toBe(dom.el('skip-ending-btn'));
        expect(cardsUp()).toEqual([]);
    });

    test('THE NEAREST TITAN STANDING IS THE ONE THAT STAMPS, of several, and never one still climbing out', async () => {
        await boot({ search: '?ending=lost&felled=0' });
        play(1 / 60);
        const sim = main.__test__.sim();
        const standing = sim.state.titans.filter((t) => isLiving(t) && t.state !== 'rising').sort((a, b) => a.range - b.range);
        expect(standing.length).toBeGreaterThan(1);
        expect(standing[standing.length - 1].range).toBeGreaterThan(standing[0].range + 50);
        expect(main.getState().ending.ground.id).toBe(standing[0].id);
    });

    test('THE MOUNT GIVES WAY AND THE DARK CLOSES: heard once, the dust thrown over the line, the frame rolled, then dark', async () => {
        await boot();
        play(1 / 60);
        const thrown = main.getState().motes.emitted;
        play(L.tip.at + L.tip.seconds * 0.6);
        let s = main.getState();
        expect(s.ending.heard).toBe(1);
        expect(Math.abs(s.ending.roll)).toBeGreaterThan(3 * DEG);
        play(L.bank.at[1] + L.bank.jitter);
        s = main.getState();
        expect(s.ending.dust).toBe(L.bank.count);
        expect(s.motes.emitted - thrown).toBeGreaterThanOrEqual(L.bank.count);
        play(L.shade.close[1] - main.getState().ending.t + 0.02);
        expect(shown('ending-shade')).toBe(true);
        expect(Number(dom.el('ending-shade').style.opacity)).toBe(1);
        expect(main.getState().finale.shade).toBe(1);
    });

    test('THE TITANS LEFT EASE TO STANDING where they are, on the page\'s own rules', async () => {
        await boot();
        play(1 / 60);
        play(CONFIG.gait.settle + 0.2);
        const sim = main.__test__.sim();
        const up = sim.state.titans.filter((t) => isLiving(t) && t.state !== 'rising');
        expect(up.length).toBeGreaterThan(0);
        for (const t of up) {
            const square = stancePose(t.build, standStance(CONFIG.gait));
            const pose = sim.placed(t).pose;
            for (const [bone, a] of Object.entries(square)) expect(pose[bone].x).toBeCloseTo(a.x || 0, 9);
        }
    });

    test('DOWN ON THE GROUND UNDER IT, IN THE RAIN, AND ITS FOOT COMES DOWN ON THE LENS: the stamp on the page\'s own rules, heard once, dark, and the card', async () => {
        await boot({ search: '?ending=lost&weather=1' });
        play(1 / 60);
        const ground = main.getState().ending.ground;
        play(L.shade.open[1]);
        let s = main.getState();
        expect(s.ending.grounded).toBe(true);
        expect(s.ending.eye).toEqual(ground.eye);
        expect(shown('ending-shade')).toBe(false);
        // The rain falls round the camera where it lies.
        expect(s.storm.raining).toBe(true);
        expect(s.storm.around).toEqual(ground.eye);
        const sim = main.__test__.sim();
        const stamper = sim.state.titans.find((t) => t.id === ground.id);
        const square = sim.placed(stamper);
        play(ground.dark - main.getState().ending.t - 0.05);
        s = main.getState();
        expect(s.ending.stomp).toBeGreaterThan(0.9);
        expect(s.ending.heard).toBe(1);
        // Its foot over the lens, low and coming down.
        const p = sim.placed(stamper);
        const j = jointsOf(stamper.build, p.pose, p.place);
        const stamp = square.planted === 'L' ? 'R' : 'L';
        expect(Math.hypot(j[`sole${stamp}`][0] - ground.eye[0], j[`sole${stamp}`][2] - ground.eye[2])).toBeLessThan(CONFIG.titans.frame.footFront * stamper.build.height / 100);
        expect(j[`sole${stamp}`][1]).toBeLessThan(L.stomp.dark + G.height + 4);
        play(0.1);
        s = main.getState();
        expect(s.ending.shade).toBe(1);
        expect(Number(dom.el('ending-shade').style.opacity)).toBe(1);
        expect(s.ending.heard).toBe(2);
        expect(cardsUp()).toEqual([]);
        play(cardAt() - main.getState().ending.t + 0.05);
        s = main.getState();
        expect(cardsUp()).toEqual(['end']);
        expect(dom.el('end-card').classList.contains('arriving')).toBe(true);
        expect(dom.el('end-title').textContent).toBe('The line fell');
        expect(dom.el('end-summary').textContent).toContain(`${felled()} transports got away`);
        expect(s.ending).toMatchObject({ over: true, weather: s.weather, clearing: 0, shade: 1 });
        expect(shown('skip-ending-btn')).toBe(false);
        expect(s.ending.heard).toBe(2);
        // The card stays over the dark.
        const t = s.ending.t;
        play(1);
        expect(main.getState().ending.t).toBe(t);
    });

    test('A BODY LYING ACROSS THE SPOT IS NOT DRAWN once the camera is down there, and is until then', async () => {
        await boot();
        play(1 / 60);
        const ground = main.getState().ending.ground;
        const sim = main.__test__.sim();
        const stamper = sim.state.titans.find((t) => t.id === ground.id);
        // One fallen right where it stands, crumpled forward over the spot.
        const body = createTitan(99, { kind: stamper.kind, lane: stamper.laneId }, CONFIG, CONFIG.difficulty.easy, { risen: true });
        body.walked = stamper.walked;
        hurtTitan(body, { ...CONFIG.qa.ending.blow, zone: 'chest' }, CONFIG, []);
        expect(body.fall.kind).toBe('crumple');
        for (let i = 0; i < 4 * CONFIG.sim.hz; i++) stepTitan(body, 1 / CONFIG.sim.hz, { ...CONFIG, fall: { ...CONFIG.fall, lie: Infinity } }, []);
        sim.state.titans.push(body);
        play(0.2);
        expect(main.getState().ending.hidden).toBe(0);
        play(L.shade.open[1]);
        expect(main.getState().ending.hidden).toBe(1);
    });

    test('NONE LEFT STANDING: the dark closes and stays, and the card at the old moment', async () => {
        await boot();
        // Every one left still climbing out of the ground.
        for (const titan of main.__test__.sim().state.titans) {
            if (!isLiving(titan)) continue;
            titan.state = 'rising';
            titan.t = 0;
        }
        play(1 / 60);
        expect(main.getState()).toMatchObject({ phase: 'lost' });
        expect(main.getState().ending.ground).toBe(null);
        play(L.calm.card - 0.1);
        expect(main.getState().ending).toMatchObject({ grounded: false, shade: 1 });
        expect(cardsUp()).toEqual([]);
        play(0.15);
        expect(cardsUp()).toEqual(['end']);
    });

    test('SKIP, OR ESCAPE, GOES STRAIGHT TO THE CARD over the dark, the dust as old as it would be', async () => {
        for (const how of ['button', 'escape']) {
            await boot();
            play(0.5);
            if (how === 'button') dom.el('skip-ending-btn').click();
            else key('Escape');
            expect([how, cardsUp()]).toEqual([how, ['end']]);
            const s = main.getState();
            expect(s.ending).toMatchObject({ over: true, shade: 1 });
            expect(s.ending.t).toBe(s.ending.ground.dark + L.hold);
            expect(s.ending.launched).toBe(s.ending.groups);
            dom.uninstall();
            dom = null;
        }
    });

    test('PLAY AGAIN AND CHANGE DIFFICULTY LEAVE IT BEHIND: no dark, the rain round the seat, the trench manned, the HUD whole', async () => {
        await boot();
        play(1 / 60);
        play(cardAt() + 0.1);
        dom.el('again-btn').click();
        play(1 / 60);
        let s = main.getState();
        expect(s).toMatchObject({ phase: 'playing', ending: null });
        expect(shown('ending-shade')).toBe(false);
        expect(s.finale.shade).toBe(0);
        expect(s.storm.around).toBe(null);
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

    test('UNDER REDUCED MOTION, A STILL: no dust thrown, no stamp, the frame faded to dark, the mount still heard, and the card at the old moment', async () => {
        await boot({ reduced: true });
        play(1 / 60);
        expect(main.getState().ending).toMatchObject({ calm: true, dust: 0, ground: null });
        expect(dom.el('game-hud').classList.contains('ended')).toBe(true);
        play(L.calm.shade[1] + 0.05);
        expect(shown('ending-shade')).toBe(true);
        expect(Number(dom.el('ending-shade').style.opacity)).toBeCloseTo(1, 2);
        expect(main.getState().ending).toMatchObject({ heard: 1, grounded: false, stomp: 0 });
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

    test('?ending=lost&at=4 HOLDS IT THERE, mid-stamp, until Skip goes on to the card; and not from the public site', async () => {
        await boot({ search: '?ending=lost&at=4' });
        const held = main.getState();
        expect(held.ending.t).toBeCloseTo(4, 1);
        expect(held.ending).toMatchObject({ held: true, over: false, kind: 'lost', grounded: true });
        expect(held.ending.stomp).toBeGreaterThan(0);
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
