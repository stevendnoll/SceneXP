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
    BONES, SEAMS, buildOf, framesOf, pointIn, soleOf, jointsOf, boxOf, seamBoxOf, kneeBoxOf
} = await import('../www/titan/js/rig.js');
const {
    smooth, easeTravel, legFor, reachOf, stepAt, plantedSpot, walkPose, standPose, rootFor,
    placeWalker, placeStanding, speedOf, blendPose, closePose, walkPlacement, standStance, mixStance,
    stancePose, kneelPose, lowestOf, FALLS, fallPlacement
} = await import('../www/titan/js/gait.js');
const { laneFor } = await import('../www/titan/js/field.js');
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
        expect(brute.thigh).toBeCloseTo(walker.thigh * CONFIG.titans.kinds.brute.height / 100, 9);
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

// ---- What the rules added (TASKS T1) ------------------------------------------

/** The lane a kind really walks: whole steps and a closing half. */
const ownLane = (kind, id = 3) => {
    const spec = CONFIG.lanes.find((lane) => lane.id === id);
    const k = CONFIG.titans.kinds[kind];
    return laneFor(spec, CONFIG.stages.release, k.step, k.back);
};

describe.each(KINDS)('a %s closing its feet at the line', (kind) => {
    const build = buildOf(kind, CONFIG.titans);
    const lane = ownLane(kind, 2);
    const whole = lane.steps * build.step;
    const at = (walked) => {
        const w = walkPlacement(build, lane, walked, CONFIG.gait);
        return { ...w, joints: jointsOf(build, w.pose, w.place) };
    };

    test('the walk runs into the closing half step without a seam', () => {
        // (A knee straightens like a square root as its foot lands, so the
        // step before the join is taken very small, as it is in the walk's
        // own test above.)
        const before = at(whole - 1e-10);
        const after = at(whole + 1e-10);
        for (const name of Object.keys(before.joints)) {
            expect([name, dist(before.joints[name], after.joints[name]) < 1e-3]).toEqual([name, true]);
        }
        expect(before.closing).toBe(0);
        expect(after.closing).toBeGreaterThan(0);
        // The foot that lands at the end of the last whole step is the one
        // the closing step stands on.
        expect(after.planted).toBe(lane.steps % 2 === 0 ? 'L' : 'R');
    });

    test('the body is still moving at the walk\'s own speed as it starts, and has stopped as it ends', () => {
        const d = 1e-3;
        const along = (walked) => Math.hypot(at(walked + d).place.x - at(walked).place.x, at(walked + d).place.z - at(walked).place.z) / d;
        // Meters of body for a meter of stride, either side of the join.
        expect(along(whole + 0.01)).toBeCloseTo(along(whole - 0.02), 2);
        expect(along(whole + 0.01)).toBeCloseTo(1 - CONFIG.gait.ease, 1);
        expect(along(lane.length - 0.02)).toBeLessThan(0.02);
    });

    test('the planted foot does not move, and the other is lifted, brought up beside it, and set down', () => {
        const start = at(whole);
        const swing = other(start.planted);
        let slid = 0;
        let lifted = 0;
        let low = Infinity;
        for (let i = 0; i <= 60; i++) {
            const now = at(whole + (build.step / 2) * i / 60);
            slid = Math.max(slid, dist(now.joints[`sole${start.planted}`], start.joints[`sole${start.planted}`]));
            lifted = Math.max(lifted, now.joints[`sole${swing}`][1]);
            low = Math.min(low, now.joints[`sole${swing}`][1]);
        }
        expect(slid).toBeLessThan(1e-9);
        expect(lifted).toBeGreaterThan(build.leg * CONFIG.gait.lift * 0.7);
        expect(low).toBeGreaterThan(-0.02);
        // It ends a hip's width from the planted one, beside it and not ahead.
        const end = at(lane.length);
        const a = end.joints.soleL;
        const b = end.joints.soleR;
        expect(dist(a, b)).toBeCloseTo(build.hipHalf * 2, 6);
        expect(Math.abs((a[0] - b[0]) * lane.dir.x + (a[2] - b[2]) * lane.dir.z)).toBeLessThan(1e-6);
        expect(a[1]).toBeCloseTo(0, 6);
        expect(b[1]).toBeCloseTo(0, 6);
    });

    test('IT ARRIVES STANDING SQUARE ON ITS OWN SPOT, and that is the standing stance exactly', () => {
        const end = at(lane.length);
        expect(end.closing).toBe(1);
        expect(end.place.x).toBeCloseTo(lane.to.x, 6);
        expect(end.place.z).toBeCloseTo(lane.to.z, 6);
        expect(end.place.y).toBeCloseTo(build.hipHeight, 6);
        // Walking further changes nothing.
        expect(at(lane.length + 50).joints.pelvis).toEqual(end.joints.pelvis);
        // The pose the rules hold at the line starts from here, so they
        // must be the same pose: no jump on arriving.
        const stand = stancePose(build, standStance(CONFIG.gait));
        const placed = rootFor(build, stand, lane.heading, plantedSpot(build, lane, lane.steps, end.planted), end.planted);
        const standing = jointsOf(build, stand, placed);
        for (const name of Object.keys(standing)) {
            expect([name, dist(standing[name], end.joints[name]) < 1e-6]).toEqual([name, true]);
        }
    });
});

describe('a lane for one kind', () => {
    test('whole steps and a half, ending on the spot, and stretched only backward into the fog', () => {
        for (const kind of KINDS) {
            const k = CONFIG.titans.kinds[kind];
            for (const spec of CONFIG.lanes) {
                const lane = laneFor(spec, CONFIG.stages.release, k.step, k.back);
                expect(lane.length / k.step - lane.steps).toBeCloseTo(0.5, 9);
                expect(Number.isInteger(lane.steps)).toBe(true);
                expect(Math.hypot(lane.to.x, lane.to.z)).toBeCloseTo(spec.stand + k.back, 9);
                // It begins at the release distance or up to a step beyond it.
                const far = Math.hypot(lane.from.x, lane.from.z);
                expect(far).toBeGreaterThanOrEqual(CONFIG.stages.release - 1e-6);
                expect(far).toBeLessThan(CONFIG.stages.release + k.step + 1e-6);
                // And is the same straight line as the lane it came from.
                const base = laneFor(spec, CONFIG.stages.release, k.step, 0);
                expect(lane.heading).toBeCloseTo(laneFor({ ...spec, stand: spec.stand + k.back }, CONFIG.stages.release, 1, 0).heading, 9);
                expect(lane.id).toBe(base.id);
            }
        }
    });

    test('a taller kind stops further out, by its own `back`', () => {
        const walker = ownLane('walker');
        const apex = ownLane('apex');
        expect(Math.hypot(apex.to.x, apex.to.z) - Math.hypot(walker.to.x, walker.to.z)).toBeCloseTo(CONFIG.titans.kinds.apex.back, 9);
        // From there the gun can still be raised to its head, with room to spare.
        const build = buildOf('apex', CONFIG.titans);
        const up = Math.atan2(build.height - CONFIG.seat.eyeHeight, Math.hypot(apex.to.x, apex.to.z));
        expect(up).toBeLessThan(CONFIG.seat.pitchUp - 0.2);
        // And a walker at its own spot is still looked up at.
        expect(Math.atan2(100 - CONFIG.seat.eyeHeight, Math.hypot(walker.to.x, walker.to.z))).toBeGreaterThan(0.6);
    });

    test('the kinds are four sizes, the walker the smallest and the apex twice it', () => {
        const heights = Object.fromEntries(KINDS.map((kind) => [kind, CONFIG.titans.kinds[kind].height]));
        expect(heights.walker).toBe(100);
        for (const kind of KINDS.filter((k) => k !== 'walker')) expect(heights[kind]).toBeGreaterThanOrEqual(120);
        expect(heights.apex).toBe(200);
        expect(Math.max(...Object.values(heights))).toBe(heights.apex);
        // A step a titan can take: shorter than its two legs can span.
        for (const kind of KINDS) {
            const build = buildOf(kind, CONFIG.titans);
            expect(build.step).toBeLessThan(build.leg * 1.2);
            expect(reachOf(build)).toBeLessThan(0.6);
        }
    });
});

describe('poses on two planted feet', () => {
    test('whatever the stance, and whatever two are mixed, neither foot moves and both are flat', () => {
        const stances = [standStance(CONFIG.gait), CONFIG.gait.stances.windup, CONFIG.gait.stances.strike];
        for (const kind of KINDS) {
            const build = buildOf(kind, CONFIG.titans);
            const spot = { x: 30, z: -200 };
            const base = jointsOf(build, stancePose(build, stances[0]), rootFor(build, stancePose(build, stances[0]), 0.4, spot, 'L'));
            for (const a of stances) {
                for (const b of stances) {
                    for (const w of [0, 0.25, 0.5, 0.8, 1]) {
                        const pose = stancePose(build, mixStance(a, b, w));
                        const j = jointsOf(build, pose, rootFor(build, pose, 0.4, spot, 'L'));
                        for (const which of ['L', 'R']) {
                            expect(dist(j[`sole${which}`], base[`sole${which}`])).toBeLessThan(1e-9);
                            // Flat: the ankle is straight above the sole.
                            expect(j[`ankle${which}`][1] - j[`sole${which}`][1]).toBeCloseTo(build.ankle, 9);
                        }
                    }
                }
            }
        }
    });

    test('a mix of two stances is each of them at its ends and between them in between', () => {
        const a = standStance(CONFIG.gait);
        const b = CONFIG.gait.stances.strike;
        expect(mixStance(a, b, 0)).toEqual(a);
        expect(mixStance(a, b, 1)).toEqual(b);
        // Past either end is that end, never further on.
        expect(mixStance(a, b, 7)).toEqual(b);
        expect(mixStance(a, b, -3)).toEqual(a);
        const half = mixStance(a, b, 0.5);
        for (const key of Object.keys(a)) expect(half[key]).toBeCloseTo((a[key] + b[key]) / 2, 12);
    });

    test('the wind-up reaches up and leans back, and the strike folds forward and comes down', () => {
        const build = buildOf('walker', CONFIG.titans);
        const of = (stance) => {
            const pose = stancePose(build, stance);
            return jointsOf(build, pose, rootFor(build, pose, 0, { x: build.hipHalf, z: 0 }, 'L'));
        };
        const stand = of(standStance(CONFIG.gait));
        const up = of(CONFIG.gait.stances.windup);
        const down = of(CONFIG.gait.stances.strike);
        expect(up.handL[1]).toBeGreaterThan(stand.headTop[1] + 5);
        expect(up.headTop[2]).toBeLessThan(stand.headTop[2]);
        expect(down.handL[1]).toBeLessThan(10);
        expect(down.handL[2]).toBeGreaterThan(30);
        expect(down.pelvis[1]).toBeLessThan(stand.pelvis[1] * 0.8);
        // The hips go with it, over feet that stay where they are: back a
        // little for the wind-up, forward for the blow.
        expect(up.pelvis[2] - stand.pelvis[2]).toBeCloseTo(CONFIG.gait.stances.windup.shift * build.leg, 6);
        expect(down.pelvis[2] - stand.pelvis[2]).toBeCloseTo(CONFIG.gait.stances.strike.shift * build.leg, 6);
        expect(CONFIG.gait.stances.windup.shift).toBeLessThan(0);
        expect(CONFIG.gait.stances.strike.shift).toBeGreaterThan(0);
        // The arms are a little apart, left to the left and right to the right.
        expect(up.handL[0]).toBeGreaterThan(up.shoulderL[0]);
        expect(up.handR[0]).toBeLessThan(up.shoulderR[0]);
    });
});

describe('down on one knee', () => {
    test('that knee is on the plain, both feet are flat, and the other foot is where it was asked to be', () => {
        for (const kind of KINDS) {
            const build = buildOf(kind, CONFIG.titans);
            for (const down of ['L', 'R']) {
                const good = other(down);
                for (const ahead of [-0.3, 0, 0.35].map((s) => s * build.leg)) {
                    const pose = kneelPose(build, down, ahead, CONFIG.gait);
                    const place = rootFor(build, pose, 0, { x: 0, z: 0 }, good);
                    const j = jointsOf(build, pose, place);
                    // The knee's block rests on the plain.
                    expect(j[`knee${down}`][1]).toBeCloseTo(build.knee[2] / 2, 6);
                    for (const which of ['L', 'R']) {
                        expect(j[`sole${which}`][1]).toBeCloseTo(0, 6);
                        expect(j[`ankle${which}`][1]).toBeCloseTo(build.ankle, 6);
                    }
                    // The good foot is `ahead` of its own hip.
                    expect(j[`ankle${good}`][2] - j[`hip${good}`][2]).toBeCloseTo(ahead, 6);
                    // The kneeling shin is laid back behind the knee.
                    expect(j[`ankle${down}`][2]).toBeLessThan(j[`knee${down}`][2] - build.shin * 0.9);
                    // And the whole figure rests on the plain, give or take
                    // the thickness of a broad shin.
                    const low = lowestOf(build, pose, place);
                    expect(low).toBeGreaterThan(-0.02 * build.height);
                    expect(low).toBeLessThan(0.01 * build.height);
                }
            }
        }
    });

    test('a foot asked for further off than the leg can reach is brought in to where it can', () => {
        const build = buildOf('walker', CONFIG.titans);
        const pose = kneelPose(build, 'L', build.leg * 3, CONFIG.gait);
        const j = jointsOf(build, pose, rootFor(build, pose, 0, { x: 0, z: 0 }, 'R'));
        expect(j.soleR[1]).toBeCloseTo(0, 6);
        expect(j.ankleR[2] - j.hipR[2]).toBeLessThan(build.leg);
        expect(j.ankleR[2] - j.hipR[2]).toBeGreaterThan(build.leg * 0.5);
        // And the knee it is down on is still on the plain: a leg stretched
        // straight at a foot too far off would have pulled the hips down
        // and buried it.
        expect(j.kneeL[1]).toBeCloseTo(build.knee[2] / 2, 6);
    });
});

describe('mixing two poses', () => {
    test('each of them at its ends, halfway at the half, and a bone only one of them names is mixed with zero', () => {
        const a = { chest: { x: 0.2 }, thighL: { x: -0.4, z: 0.1 } };
        const b = { chest: { x: 0.6, z: 0.2 }, head: { x: 1 } };
        expect(blendPose(a, b, 0)).toBe(a);
        expect(blendPose(a, b, 1)).toBe(b);
        expect(blendPose(a, b, -3)).toBe(a);
        const half = blendPose(a, b, 0.5);
        expect(half.chest.x).toBeCloseTo(0.4, 12);
        expect(half.chest.z).toBeCloseTo(0.1, 12);
        expect(half.thighL.x).toBeCloseTo(-0.2, 12);
        expect(half.thighL.z).toBeCloseTo(0.05, 12);
        expect(half.head.x).toBeCloseTo(0.5, 12);
        // Neither of the two it was given is changed.
        expect(a).toEqual({ chest: { x: 0.2 }, thighL: { x: -0.4, z: 0.1 } });
    });
});

describe('the falls, as shapes', () => {
    const build = buildOf('walker', CONFIG.titans);
    const from = (() => {
        const lane = ownLane('walker', 3);
        const w = walkPlacement(build, lane, 5.3 * build.step, CONFIG.gait);
        return { pose: w.pose, place: w.place };
    })();
    const at = (kind, w, side = 1) => {
        const f = fallPlacement(build, from, kind, side, w, CONFIG.gait);
        return { ...f, joints: jointsOf(build, f.pose, f.place) };
    };

    test('three of them, and they end in three different places', () => {
        expect(FALLS).toEqual(['crumple', 'topple', 'blast']);
        const start = jointsOf(build, from.pose, from.place);
        const ends = Object.fromEntries(FALLS.map((kind) => [kind, at(kind, 1).joints]));
        // Lane three runs straight at the gun: forward is +Z.
        // Crumpled: on its face, further on than it stood, head toward the gun.
        expect(ends.crumple.headTop[2]).toBeGreaterThan(start.pelvis[2] + 40);
        // Toppled: on its back, head away from the gun, feet toward it.
        expect(ends.topple.headTop[2]).toBeLessThan(start.pelvis[2] - 60);
        expect(ends.topple.soleL[2]).toBeGreaterThan(ends.topple.headTop[2] + 60);
        // Blown over: thrown aside as well, and turned.
        expect(Math.abs(ends.blast.pelvis[0] - start.pelvis[0])).toBeGreaterThan(20);
        expect(at('blast', 1).place.heading).not.toBeCloseTo(from.place.heading, 2);
        expect(at('topple', 1).place.heading).toBe(from.place.heading);
        // Arms flung wide where it was thrown, by its sides where it toppled.
        const span = (j) => dist(j.handL, j.handR);
        expect(span(ends.blast)).toBeGreaterThan(span(ends.topple) * 1.6);
    });

    test('a blast throws it the way it is told, and the two ways mirror each other', () => {
        const a = at('blast', 1, 1);
        const b = at('blast', 1, -1);
        // Mirrored about where it stood (a walker mid-stride is a little
        // off its lane's middle).
        expect(a.place.x - from.place.x).toBeCloseTo(-(b.place.x - from.place.x), 6);
        expect(Math.abs(a.place.x - from.place.x)).toBeCloseTo(CONFIG.gait.fall.thrown * build.height, 6);
        expect(a.place.z).toBeCloseTo(b.place.z, 6);
        expect(a.place.heading - from.place.heading).toBeCloseTo(-(b.place.heading - from.place.heading), 9);
    });

    test('it comes down the whole way: the head falls, and goes on falling, to near the plain', () => {
        for (const kind of FALLS) {
            let last = at(kind, 0).joints.headTop[1];
            expect(last).toBeGreaterThan(90);
            for (let w = 0.1; w <= 1.0001; w += 0.1) {
                const now = at(kind, w).joints.headTop[1];
                // (A crumple's head dips and rises a little as it pitches over.)
                expect([kind, w.toFixed(1), now < last + 3]).toEqual([kind, w.toFixed(1), true]);
                last = now;
            }
            expect(last).toBeLessThan(30);
            // And past the end is the end.
            expect(at(kind, 4).joints.headTop).toEqual(at(kind, 1).joints.headTop);
        }
    });
});

describe('the knee\'s block', () => {
    test('centered on the joint, wider and deeper than the thigh, a fifth of the leg tall', () => {
        for (const kind of KINDS) {
            const build = buildOf(kind, CONFIG.titans);
            const box = kneeBoxOf(build);
            expect(box.center).toEqual([0, 0, 0]);
            expect(box.size[0]).toBeCloseTo(build.thick.thigh[0] * CONFIG.titans.frame.knee.wide, 9);
            expect(box.size[1]).toBeCloseTo(build.leg * CONFIG.titans.frame.knee.tall, 9);
            expect(box.size[2]).toBeCloseTo(build.thick.thigh[1] * CONFIG.titans.frame.knee.wide, 9);
            // The kneecap's seam sits just in front of it.
            const seam = seamBoxOf(build, SEAMS.find((entry) => entry.zone === 'knee'));
            expect(seam.center[2] - seam.size[2] / 2).toBeGreaterThan(box.size[2] / 2);
            expect(seam.center[2]).toBeLessThan(box.size[2] / 2 + build.height * 0.02);
        }
    });
});
