// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The titan's skeleton and its walk (www/titan/js/rig.js and gait.js). All
 * pure arithmetic, so everything here is asserted on real numbers.
 *
 * The properties that matter are the ones a visitor would see broken at a
 * hundred meters tall: a planted foot that slides, a swinging foot that
 * dips under the ground, and a body that jumps when the feet change over.
 * The first version of the walk did the second of those by half a meter, and
 * the test that caught it is kept below with what it found.
 */
const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const {
    BONES, SEAMS, buildOf, framesOf, pointIn, soleOf, jointsOf, boxOf, seamBoxOf
} = await import('../www/titan/js/rig.js');
const {
    smooth, easeTravel, legFor, reachOf, stepAt, plantedSpot, walkPose, standPose, rootFor,
    placeWalker, placeStanding, speedOf
} = await import('../www/titan/js/gait.js');
const { buildLanes, laneById, lanePoint, rangeOf } = await import('../www/titan/js/field.js');

const KINDS = Object.keys(CONFIG.titans.kinds);
const lanes = buildLanes(CONFIG);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const other = (which) => (which === 'L' ? 'R' : 'L');

describe('the builds', () => {
    test('a walker is a hundred meters tall and the rest are their own heights', () => {
        const walker = buildOf('walker', CONFIG.titans);
        expect(walker.height).toBeCloseTo(100, 9);
        expect(walker.hipHeight).toBeCloseTo(48, 9);
        expect(walker.leg).toBeCloseTo(44, 9);
        for (const kind of KINDS) {
            const build = buildOf(kind, CONFIG.titans);
            expect(build.kind).toBe(kind);
            expect(build.height).toBeCloseTo(CONFIG.titans.kinds[kind].height, 9);
            expect(build.step).toBe(CONFIG.titans.kinds[kind].step);
        }
        expect(buildOf('apex', CONFIG.titans).height).toBeGreaterThan(walker.height * 1.5);
    });

    test('a broad titan is broad everywhere: its hips and shoulders spread with it', () => {
        const walker = buildOf('walker', CONFIG.titans);
        const brute = buildOf('brute', CONFIG.titans);
        const scale = (CONFIG.titans.kinds.brute.height / 100) * CONFIG.titans.kinds.brute.broad;
        expect(brute.thick.chest[0]).toBeCloseTo(walker.thick.chest[0] * scale, 9);
        expect(brute.hipHalf).toBeCloseTo(walker.hipHalf * scale, 9);
        expect(brute.shoulderHalf).toBeCloseTo(walker.shoulderHalf * scale, 9);
        // But no longer in the leg than its height says.
        expect(brute.thigh).toBeCloseTo(walker.thigh * 1.05, 9);
        // The legs do not overlap: the gap between the thighs stays open.
        for (const kind of KINDS) {
            const b = buildOf(kind, CONFIG.titans);
            expect(b.hipHalf * 2).toBeGreaterThan(b.thick.thigh[0]);
        }
    });

    test('a kind nobody defined is a walker, not a crash', () => {
        expect(buildOf('kraken', CONFIG.titans).kind).toBe('walker');
        expect(buildOf('kraken', CONFIG.titans).height).toBeCloseTo(100, 9);
    });
});

describe('the skeleton', () => {
    const build = buildOf('walker', CONFIG.titans);

    test('fourteen bones, every parent listed before its children', () => {
        expect(BONES).toHaveLength(14);
        const seen = new Set();
        for (const bone of BONES) {
            if (bone.parent) expect(seen.has(bone.parent)).toBe(true);
            seen.add(bone.name);
            expect(build.thick[bone.part]).toBeDefined();
        }
        expect(BONES.filter((b) => !b.parent).map((b) => b.name)).toEqual(['pelvis']);
    });

    test('standing square: the head is at full height and both soles are on the ground', () => {
        const j = jointsOf(build, {}, { x: 0, y: build.hipHeight, z: 0 });
        expect(j.headTop[1]).toBeCloseTo(100, 9);
        expect(j.soleL[1]).toBeCloseTo(0, 9);
        expect(j.soleR[1]).toBeCloseTo(0, 9);
        expect(j.kneeL[1]).toBeCloseTo(build.ankle + build.shin, 9);
        // +X IS THE TITAN'S LEFT.
        expect(j.hipL[0]).toBeCloseTo(build.hipHalf, 9);
        expect(j.hipR[0]).toBeCloseTo(-build.hipHalf, 9);
        expect(j.shoulderL[0]).toBeGreaterThan(0);
        expect(j.handL[1]).toBeCloseTo(j.shoulderL[1] - build.upperArm - build.forearm, 9);
    });

    test('WHICH WAY IS FORWARD: a torso leans forward and a limb swings back on a positive pitch', () => {
        const at = { x: 0, y: build.hipHeight, z: 0 };
        // The titan faces +Z.
        expect(jointsOf(build, { chest: { x: 0.2 } }, at).headTop[2]).toBeGreaterThan(1);
        expect(jointsOf(build, { thighL: { x: 0.2 } }, at).kneeL[2]).toBeLessThan(-1);
        expect(jointsOf(build, { upperArmR: { x: 0.2 } }, at).elbowR[2]).toBeLessThan(-1);
        // A positive roll tips the top toward the titan's right (-X).
        expect(jointsOf(build, { chest: { z: 0.2 } }, at).headTop[0]).toBeLessThan(-1);
        // A bent knee carries the foot back and up, and moves nothing above it.
        const bent = jointsOf(build, { shinL: { x: 0.6 } }, at);
        expect(bent.ankleL[2]).toBeLessThan(-1);
        expect(bent.ankleL[1]).toBeGreaterThan(build.ankle);
        expect(bent.kneeL).toEqual(jointsOf(build, {}, at).kneeL);
    });

    test('the heading turns the whole titan, and is applied before its own lean', () => {
        // The lean is on the ROOT. Leaning only the chest passed with the
        // root's two turns in either order, since a root with no lean of its
        // own has nothing for the order to change.
        const pose = { pelvis: { x: 0.3 } };
        const north = jointsOf(build, pose, { x: 10, y: build.hipHeight, z: -20, heading: 0 });
        const east = jointsOf(build, pose, { x: 10, y: build.hipHeight, z: -20, heading: Math.PI / 2 });
        // Facing +Z it leans toward +Z. Turned a quarter, it leans toward +X.
        expect(north.headTop[2] - (-20)).toBeGreaterThan(1);
        expect(east.headTop[0] - 10).toBeCloseTo(north.headTop[2] - (-20), 9);
        expect(east.headTop[2]).toBeCloseTo(-20, 9);
        expect(east.headTop[1]).toBeCloseTo(north.headTop[1], 9);
        // And its left hip, +X when facing +Z, is toward -Z when facing +X.
        expect(east.hipL[2]).toBeCloseTo(-20 - build.hipHalf, 9);
    });

    test('a point in a bone\'s frame goes with the bone', () => {
        const frames = framesOf(build, { thighR: { x: -0.4 } }, { x: 0, y: build.hipHeight, z: 0 });
        expect(pointIn(frames.thighR, [0, 0, 0])).toEqual(frames.thighR.o);
        expect(dist(pointIn(frames.thighR, [0, -build.thigh, 0]), frames.shinR.o)).toBeLessThan(1e-9);
        expect(dist(soleOf(build, frames, 'R'), pointIn(frames.footR, [0, -build.ankle, 0]))).toBe(0);
    });
});

describe('the shapes hung on the bones', () => {
    test.each(KINDS)('%s: the boxes meet, from the sole to the top of the head', (kind) => {
        const build = buildOf(kind, CONFIG.titans);
        const bone = (name) => BONES.find((b) => b.name === name);
        const head = boxOf(build, bone('head'));
        expect(head.center[1] + head.size[1] / 2).toBeCloseTo(build.head, 9);
        const thigh = boxOf(build, bone('thighL'));
        expect(thigh.center[1] - thigh.size[1] / 2).toBeCloseTo(-build.thigh, 9);
        expect(thigh.center[1] + thigh.size[1] / 2).toBeCloseTo(0, 9);
        const foot = boxOf(build, bone('footL'));
        expect(foot.center[1] - foot.size[1] / 2).toBeCloseTo(-build.ankle, 9);
        // The toes are ahead of the ankle and the heel behind it.
        expect(foot.center[2] + foot.size[2] / 2).toBeCloseTo(build.footFront, 9);
        expect(foot.center[2] - foot.size[2] / 2).toBeCloseTo(-build.footBack, 9);
        // The pelvis reaches below the hips, so the legs meet a body.
        const pelvis = boxOf(build, bone('pelvis'));
        expect(pelvis.center[1] - pelvis.size[1] / 2).toBeLessThan(0);
        expect(pelvis.center[1] + pelvis.size[1] / 2).toBeCloseTo(build.pelvis, 9);
    });

    test.each(KINDS)('%s: every weak point has a seam, proud of the stone in front of it', (kind) => {
        const build = buildOf(kind, CONFIG.titans);
        expect(SEAMS.map((s) => s.zone).sort()).toEqual(['chest', 'head', 'knee', 'knee', 'neck']);
        for (const seam of SEAMS) {
            const shape = seamBoxOf(build, seam);
            const part = BONES.find((b) => b.name === seam.bone).part;
            const depth = seam.zone === 'knee' ? build.thick.thigh[1] : build.thick[part][1];
            // Its near face is in front of the bone's own front face.
            expect(shape.center[2] + shape.size[2] / 2).toBeGreaterThan(depth / 2);
            if (seam.zone === 'neck') {
                // The collar goes all the way round.
                expect(shape.size[0]).toBeGreaterThan(build.thick.neck[0]);
                expect(shape.size[2]).toBeGreaterThan(build.thick.neck[1]);
            } else {
                // The others' back faces are clear of the stone too.
                expect(shape.center[2] - shape.size[2] / 2).toBeGreaterThan(depth / 2);
            }
        }
    });
});

describe('the pieces of a step', () => {
    test('the easings start and end where they should, and never run backward', () => {
        expect(smooth(0)).toBe(0);
        expect(smooth(1)).toBe(1);
        expect(smooth(-3)).toBe(0);
        expect(smooth(0.5)).toBeCloseTo(0.5, 12);
        expect(easeTravel(0, 0.35)).toBe(0);
        expect(easeTravel(1, 0.35)).toBeCloseTo(1, 12);
        let last = -1;
        for (let u = 0; u <= 1.0001; u += 0.01) {
            expect(easeTravel(u, CONFIG.gait.ease)).toBeGreaterThan(last);
            last = easeTravel(u, CONFIG.gait.ease);
        }
    });

    test('THE BODY DOES NOT GLIDE: it lags at each footfall and catches up between', () => {
        expect(easeTravel(0.1, CONFIG.gait.ease)).toBeLessThan(0.1 - 0.02);
        expect(easeTravel(0.9, CONFIG.gait.ease)).toBeGreaterThan(0.9 + 0.02);
        expect(easeTravel(0.5, CONFIG.gait.ease)).toBeCloseTo(0.5, 12);
        // With no ease it is a straight line.
        expect(easeTravel(0.3, 0)).toBe(0.3);
    });

    test('a leg solved for a spot puts its ankle on that spot', () => {
        const build = buildOf('walker', CONFIG.titans);
        const at = { x: 0, y: build.hipHeight, z: 0 };
        for (const [forward, drop] of [[0, 40], [10, 38], [-14, 39], [16, 30], [3, 20]]) {
            const leg = legFor(build, forward, drop);
            expect(leg.knee).toBeGreaterThanOrEqual(0);
            const j = jointsOf(build, { thighL: { x: -leg.thigh }, shinL: { x: leg.knee } }, at);
            expect(j.ankleL[2] - j.hipL[2]).toBeCloseTo(forward, 9);
            expect(j.hipL[1] - j.ankleL[1]).toBeCloseTo(drop, 9);
        }
    });

    test('a spot out of reach gets a straight leg pointed at it, and one at the hip gets no bend', () => {
        const build = buildOf('walker', CONFIG.titans);
        const far = legFor(build, 30, 60);
        expect(far.knee).toBeCloseTo(0, 6);
        expect(far.thigh).toBeCloseTo(Math.atan2(30, 60), 9);
        expect(legFor(build, 0, build.leg).knee).toBeCloseTo(0, 6);
        expect(legFor(build, 0, 0)).toEqual({ thigh: 0, knee: 0 });
    });

    test('which step, how far through it, and which foot', () => {
        const build = buildOf('walker', CONFIG.titans);
        expect(stepAt(build, 0)).toEqual({ step: 0, u: 0, planted: 'L' });
        expect(stepAt(build, build.step * 1.25)).toEqual({ step: 1, u: 0.25, planted: 'R' });
        expect(stepAt(build, build.step * 6).planted).toBe('L');
        expect(stepAt(build, -5)).toEqual({ step: 0, u: 0, planted: 'L' });
        expect(reachOf(build)).toBeCloseTo(Math.asin(32 / 88), 12);
        expect(speedOf(build)).toBeCloseTo(8, 12);
    });

    test('the feet are planted on alternate sides, a step apart, half a step into each step', () => {
        const build = buildOf('walker', CONFIG.titans);
        const lane = laneById(lanes, 3);
        const a = plantedSpot(build, lane, 4);
        const b = plantedSpot(build, lane, 5);
        expect(a.x).toBeCloseTo(build.hipHalf, 9);
        expect(b.x).toBeCloseTo(-build.hipHalf, 9);
        expect(b.z - a.z).toBeCloseTo(build.step, 9);
        expect(a.z).toBeCloseTo(lanePoint(lane, 4.5 * build.step).z, 9);
    });
});

describe.each(KINDS)('the walk of a %s', (kind) => {
    const build = buildOf(kind, CONFIG.titans);

    test.each(lanes.map((l) => [l.id, l]))('lane %i: THE PLANTED FOOT DOES NOT SLIDE', (_id, lane) => {
        let worst = 0;
        for (let walked = 0; walked < build.step * 4; walked += build.step / 97) {
            const w = placeWalker(build, lane, walked, CONFIG.gait);
            const sole = jointsOf(build, w.pose, w.place)[`sole${w.planted}`];
            worst = Math.max(worst, Math.hypot(sole[0] - w.spot.x, sole[2] - w.spot.z), Math.abs(sole[1]));
        }
        expect(worst).toBeLessThan(1e-9);
    });

    test('THE SWINGING FOOT NEVER GOES UNDER THE GROUND, and clears it properly in between', () => {
        // The first version turned the thigh and bent the knee by two curves
        // and measured -0.49 m here, late in every step.
        const lane = laneById(lanes, 3);
        let lowest = Infinity;
        let highest = 0;
        for (let walked = 0; walked < build.step * 2; walked += build.step / 211) {
            const w = placeWalker(build, lane, walked, CONFIG.gait);
            const sole = jointsOf(build, w.pose, w.place)[`sole${other(w.planted)}`];
            lowest = Math.min(lowest, sole[1]);
            highest = Math.max(highest, sole[1]);
        }
        expect(lowest).toBeGreaterThan(-1e-6);
        expect(highest).toBeGreaterThan(0.08 * build.leg);
    });

    test('the swinging foot leaves the last spot and lands on the next', () => {
        const lane = laneById(lanes, 2);
        const step = 3;
        const swing = other(stepAt(build, step * build.step).planted);
        const leaving = placeWalker(build, lane, step * build.step, CONFIG.gait);
        const landing = placeWalker(build, lane, (step + 1) * build.step - 1e-9, CONFIG.gait);
        const from = plantedSpot(build, lane, step - 1);
        const to = plantedSpot(build, lane, step + 1);
        const a = jointsOf(build, leaving.pose, leaving.place)[`sole${swing}`];
        const b = jointsOf(build, landing.pose, landing.place)[`sole${swing}`];
        expect(Math.hypot(a[0] - from.x, a[2] - from.z)).toBeLessThan(1e-6);
        expect(Math.hypot(b[0] - to.x, b[2] - to.z)).toBeLessThan(1e-6);
        expect(Math.abs(a[1])).toBeLessThan(1e-6);
        expect(Math.abs(b[1])).toBeLessThan(1e-6);
    });

    test('NOTHING JUMPS WHEN THE FEET CHANGE OVER', () => {
        const lane = laneById(lanes, 4);
        // A landing leg straightens like a square root as it arrives, so the
        // moment just before is taken very close, and a millimeter allowed.
        // A real jump here would be meters.
        for (const step of [1, 2, 7]) {
            const before = placeWalker(build, lane, step * build.step - 1e-10, CONFIG.gait);
            const after = placeWalker(build, lane, step * build.step, CONFIG.gait);
            expect(before.planted).not.toBe(after.planted);
            const a = jointsOf(build, before.pose, before.place);
            const b = jointsOf(build, after.pose, after.place);
            for (const name of Object.keys(a)) {
                expect([name, dist(a[name], b[name]) < 1e-3]).toEqual([name, true]);
            }
        }
    });

    test('the hips rise over the planted foot and sink toward each footfall', () => {
        const lane = laneById(lanes, 3);
        const at = (u) => placeWalker(build, lane, (2 + u) * build.step, CONFIG.gait).place.y;
        // At mid-step the planted leg is upright, and the little roll over
        // it lifts the middle of the pelvis by a hair more.
        expect(at(0.5)).toBeGreaterThanOrEqual(build.hipHeight - 1e-9);
        expect(at(0.5)).toBeLessThan(build.hipHeight + build.hipHalf * CONFIG.gait.roll + 1e-6);
        expect(at(0)).toBeLessThan(at(0.25));
        expect(at(0.25)).toBeLessThan(at(0.5));
        expect(at(0.999)).toBeLessThan(at(0.75));
        expect(at(0)).toBeCloseTo(build.ankle + build.leg * Math.cos(reachOf(build)), 6);
    });

    test('it gets where it is going: a step of walking is a step of ground, and one footfall', () => {
        const lane = laneById(lanes, 3);
        const start = placeWalker(build, lane, 0, CONFIG.gait).place;
        const later = placeWalker(build, lane, 10 * build.step, CONFIG.gait).place;
        expect(Math.hypot(later.x - start.x, later.z - start.z)).toBeCloseTo(10 * build.step, 6);
        // Released exactly at the release distance.
        expect(rangeOf(start)).toBeCloseTo(CONFIG.stages.release, 6);
        let falls = 0;
        let last = 0;
        for (let i = 0; i <= 500; i++) {
            const { step } = stepAt(build, (i / 50) * build.step + 1e-9);
            // Never two at once: a footfall is one step going by.
            expect(step - last).toBeLessThanOrEqual(1);
            falls += step - last;
            last = step;
        }
        expect(falls).toBe(10);
    });

    test('the arms swing against the legs', () => {
        const pose = walkPose(build, 0, 'L', CONFIG.gait);
        // At the footfall the planted (left) leg is forward, so the left arm
        // is back, and the right arm is forward.
        const j = jointsOf(build, pose, { x: 0, y: build.hipHeight, z: 0 });
        expect(j.soleL[2]).toBeGreaterThan(j.hipL[2]);
        expect(j.elbowL[2]).toBeLessThan(j.shoulderL[2]);
        expect(j.elbowR[2]).toBeGreaterThan(j.shoulderR[2]);
    });
});

describe('placing a titan', () => {
    const build = buildOf('walker', CONFIG.titans);

    test('the body is placed from the foot, whatever the pose', () => {
        const pose = { pelvis: { z: 0.1 }, thighR: { x: -0.5 }, shinR: { x: 0.3 }, chest: { x: 0.4 } };
        const spot = { x: 12, z: -340 };
        for (const heading of [0, 0.7, -2.1]) {
            const place = rootFor(build, pose, heading, spot, 'R');
            const sole = jointsOf(build, pose, place).soleR;
            expect(sole[0]).toBeCloseTo(12, 9);
            expect(sole[1]).toBeCloseTo(0, 9);
            expect(sole[2]).toBeCloseTo(-340, 9);
            expect(place.heading).toBe(heading);
        }
    });

    test('standing square on a point of a lane, facing down it', () => {
        const lane = laneById(lanes, 5);
        const s = placeStanding(build, lane, 300, CONFIG.gait);
        const want = lanePoint(lane, 300);
        expect(s.place.x).toBeCloseTo(want.x, 9);
        expect(s.place.z).toBeCloseTo(want.z, 9);
        expect(s.place.y).toBe(build.hipHeight);
        expect(s.place.heading).toBe(lane.heading);
        expect(s.range).toBeCloseTo(rangeOf(want), 9);
        const j = jointsOf(build, s.pose, s.place);
        expect(j.soleL[1]).toBeCloseTo(0, 9);
        expect(j.soleR[1]).toBeCloseTo(0, 9);
        expect(standPose(CONFIG.gait).chest.x).toBeGreaterThan(0);
    });
});
