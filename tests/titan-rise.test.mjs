// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * A titan climbs out of the ground (www/titan/js/gait.js risePlacement,
 * titans.js, breach.js and breachview.js).
 *
 * Steve's look at T6: "Instead of having the titans just appear on screen,
 * could we have a short animation where it looks like they're climbing out
 * of the ground?"
 *
 * WHAT IS HELD HERE. At the start nothing of it is above the ground, and at
 * the end it is exactly a walking titan that has not yet taken a step, so
 * the climb runs into the walk with no seam. In between its hips only ever
 * come up, nothing jumps, and the foot it steps out on does not move once
 * it is down. It is in the fight from the moment it breaks the surface:
 * what is above the ground can be hit and what is under it cannot. It takes
 * as long as a thing that size must. And the ground it broke stays broken.
 */
import { readFile } from 'node:fs/promises';
import { loadRealThree } from './helpers/real-three.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const { keyed, highestOf, lowestOf, risePlacement, risePose, sinkPlacement, walkPlacement, plantedSpot, speedOf } = await import('../www/titan/js/gait.js');
const { buildOf, jointsOf, framesOf, soleOf } = await import('../www/titan/js/rig.js');
const { createTitan, stepTitan, hurtTitan, poseOf, isLiving, riseSeconds, riseShare, fallFor, laneOf } = await import('../www/titan/js/titans.js');
const { createSim } = await import('../www/titan/js/sim.js');
const { shapesOf, cornersOf } = await import('../www/titan/js/zones.js');
const { sight } = await import('../www/titan/js/gun.js');
const { rangeOf } = await import('../www/titan/js/field.js');
const { moundSpots, pitOf, pushedAt } = await import('../www/titan/js/breach.js');
const { createBreachView } = await import('../www/titan/js/breachview.js');
const { factsOf, promptText } = await import('../www/titan/js/teach.js');
const { sentencesFor } = await import('../www/titan/js/hud.js');
const { anglesTo } = await import('./helpers/titan-bot.mjs');

const GAIT = CONFIG.gait;
const R = GAIT.rise;
const KINDS = Object.keys(CONFIG.titans.kinds);
const MEDIUM = CONFIG.difficulty.medium;
const HZ = CONFIG.sim.hz;
const LANES = CONFIG.lanes.map((lane) => lane.id);
const make = (kind = 'walker', lane = 3) => createTitan(1, { kind, lane }, CONFIG, MEDIUM);

describe('the house rules', () => {
    test('breach.js is pure, and its view imports no rule', async () => {
        const source = await readFile(new URL('../www/titan/js/breach.js', import.meta.url), 'utf8');
        expect(source).not.toMatch(/\bTHREE\b\./);
        expect(source).not.toMatch(/Math\.random|Date\.now|performance\.|document\.|window\./);
        const view = await readFile(new URL('../www/titan/js/breachview.js', import.meta.url), 'utf8');
        const imports = [...view.matchAll(/from '([^']+)'/g)].map((match) => match[1]);
        expect(imports.sort()).toEqual(['./breach.min.js', './effects.min.js', './landmarkview.min.js']);
    });
});

describe('a number that comes to rest at every key', () => {
    const keys = [[0, 0], [0.3, 0.33], [0.5, 0.42], [1, 1]];

    test('it passes through each key, and holds the first and the last outside them', () => {
        for (const [at, value] of keys) expect(keyed(keys, at)).toBeCloseTo(value, 12);
        expect(keyed(keys, -1)).toBe(0);
        expect(keyed(keys, 2)).toBe(1);
    });

    test('it is at rest at a key: it hardly moves just either side of one, and moves most between two', () => {
        const near = Math.abs(keyed(keys, 0.31) - keyed(keys, 0.29));
        const between = Math.abs(keyed(keys, 0.16) - keyed(keys, 0.14));
        expect(near).toBeLessThan(between * 0.3);
        // And it never goes back on itself when its keys only climb.
        let last = -Infinity;
        for (let u = 0; u <= 1; u += 0.005) {
            const value = keyed(keys, u);
            expect(value).toBeGreaterThanOrEqual(last - 1e-12);
            last = value;
        }
    });
});

describe('THE CLIMB, AS A SHAPE', () => {
    const every = [];
    for (const kind of KINDS) for (const lane of LANES) every.push({ kind, lane, build: buildOf(kind, CONFIG.titans), path: laneOf(kind, lane, CONFIG) });

    test('AT THE START NOTHING OF IT IS ABOVE THE GROUND: its highest point is under the surface by the cover, for every kind in every lane', () => {
        for (const { kind, lane, build, path } of every) {
            const placed = risePlacement(build, path, 0, GAIT);
            const high = highestOf(build, placed.pose, placed.place);
            expect([kind, lane, high < 0]).toEqual([kind, lane, true]);
            expect(high).toBeCloseTo(-R.cover * build.height, 6);
            expect(placed.deep).toBeCloseTo(placed.place.y, 12);
        }
    });

    test('AT THE END IT IS EXACTLY A WALKING TITAN THAT HAS NOT TAKEN A STEP: the same pose and the same place, so the walk begins with no seam', () => {
        for (const { build, path } of every) {
            const end = walkPlacement(build, path, 0, GAIT);
            const placed = risePlacement(build, path, 1, GAIT);
            expect(placed.pose).toEqual(end.pose);
            expect(placed.place).toEqual(end.place);
            expect(placed.planted).toBe(end.planted);
            // And the moment before is the same to a hair: every joint
            // within a few centimeters of where the walk has it.
            const before = risePlacement(build, path, 1 - 1e-4, GAIT);
            const a = jointsOf(build, before.pose, before.place);
            const b = jointsOf(build, end.pose, end.place);
            for (const name of Object.keys(b)) {
                expect(Math.hypot(a[name][0] - b[name][0], a[name][1] - b[name][1], a[name][2] - b[name][2])).toBeLessThan(0.05 * build.height / 100);
            }
        }
    });

    test('its hips come straight up and never go back down: they do not move over the ground at all', () => {
        for (const { build, path } of every.filter((one) => one.lane === 3 || one.lane === 1)) {
            const end = walkPlacement(build, path, 0, GAIT);
            let last = -Infinity;
            for (let u = 0; u <= 1 + 1e-9; u += 0.01) {
                const placed = risePlacement(build, path, Math.min(1, u), GAIT);
                expect(placed.place.x).toBeCloseTo(end.place.x, 9);
                expect(placed.place.z).toBeCloseTo(end.place.z, 9);
                expect(placed.place.heading).toBe(end.place.heading);
                expect(placed.place.y).toBeGreaterThanOrEqual(last - 1e-9);
                last = placed.place.y;
            }
            expect(last).toBeCloseTo(end.place.y, 9);
        }
    });

    test('IT COMES UP WHERE ITS LANE BEGINS, which is where the walk starts from', () => {
        for (const { build, path } of every) {
            const placed = risePlacement(build, path, 0.4, GAIT);
            expect(Math.hypot(placed.place.x - path.from.x, placed.place.z - path.from.z)).toBeLessThan(0.5);
            // On the land, short of the city's waterfront.
            expect(rangeOf(path.from)).toBeLessThan(CONFIG.world.spit.shore);
            expect(rangeOf(path.from)).toBeGreaterThanOrEqual(CONFIG.stages.release - 1e-6);
        }
    });

    test('ITS FISTS BREAK THE GROUND FIRST: when a hand is first above the surface its head is still under it', () => {
        const build = buildOf('walker', CONFIG.titans);
        const path = laneOf('walker', 3, CONFIG);
        let hand = null;
        let head = null;
        for (let u = 0; u <= 1; u += 0.002) {
            const placed = risePlacement(build, path, u, GAIT);
            const joints = jointsOf(build, placed.pose, placed.place);
            if (hand === null && Math.max(joints.handL[1], joints.handR[1]) > 0) hand = u;
            if (head === null && joints.headTop[1] > 0) head = u;
        }
        expect(hand).not.toBeNull();
        expect(head).not.toBeNull();
        expect(hand).toBeLessThan(head);
        expect(hand).toBeLessThan(0.15);
        // Its head is out before the climb is half done.
        expect(head).toBeLessThan(0.5);
    });

    test('its arms are laid on the ground ahead of it before it heaves: both hands near the surface, in front, the right a moment after the left', () => {
        const build = buildOf('walker', CONFIG.titans);
        const path = laneOf('walker', 3, CONFIG);
        const at = (u) => { const placed = risePlacement(build, path, u, GAIT); return { joints: jointsOf(build, placed.pose, placed.place), placed }; };
        const laid = at(0.56).joints;
        const ahead = (point, placed) => (point[0] - placed.place.x) * path.dir.x + (point[2] - placed.place.z) * path.dir.z;
        for (const hand of ['handL', 'handR']) {
            expect(Math.abs(laid[hand][1])).toBeLessThan(build.height * 0.12);
            expect(ahead(laid[hand], at(0.56).placed)).toBeGreaterThan(build.height * 0.25);
        }
        // Part way down, the left hand is lower than the right: it leads.
        const coming = at(0.42).joints;
        expect(coming.handL[1]).toBeLessThan(coming.handR[1]);
        // And at the very end the two are level again (the walk's own arms).
        expect(R.lag).toBeGreaterThan(0);
    });

    test('THE FOOT IT STEPS OUT ON DOES NOT MOVE ONCE IT IS DOWN: flat on the ground where the walk\'s first step is planted, while the hips rise over it', () => {
        for (const { kind, build, path } of every.filter((one) => one.lane === 3 || one.lane === 5)) {
            const end = walkPlacement(build, path, 0, GAIT);
            const spot = plantedSpot(build, path, 0, end.planted);
            const down = R.step + (1 - R.step) * R.lands;
            let hipsBefore = null;
            for (let u = down; u <= 1 + 1e-9; u += 0.004) {
                const placed = risePlacement(build, path, Math.min(1, u), GAIT);
                const sole = soleOf(build, framesOf(build, placed.pose, placed.place), end.planted);
                expect([kind, Math.abs(sole[1]) < 1e-6]).toEqual([kind, true]);
                expect(sole[0]).toBeCloseTo(spot.x, 6);
                expect(sole[2]).toBeCloseTo(spot.z, 6);
                if (hipsBefore === null) hipsBefore = placed.place.y;
            }
            // The hips came up a good way while it stood on that foot.
            expect(end.place.y - hipsBefore).toBeGreaterThan(build.height * 0.03);
        }
    });

    test('the other foot comes up last and is set down half a step behind, and neither foot is ever above the ground on its way', () => {
        const build = buildOf('walker', CONFIG.titans);
        const path = laneOf('walker', 3, CONFIG);
        const end = walkPlacement(build, path, 0, GAIT);
        const other = end.planted === 'L' ? 'R' : 'L';
        const trailing = (u) => { const placed = risePlacement(build, path, u, GAIT); return soleOf(build, framesOf(build, placed.pose, placed.place), other); };
        expect(trailing(1 - 1e-6)[1]).toBeCloseTo(0, 3);
        expect(trailing(0.93)[1]).toBeLessThan(-0.5);
        for (let u = 0; u <= 1; u += 0.01) {
            const placed = risePlacement(build, path, u, GAIT);
            const frames = framesOf(build, placed.pose, placed.place);
            for (const which of ['L', 'R']) expect(soleOf(build, frames, which)[1]).toBeLessThan(0.01);
        }
        // Both feet are deep in the ground for most of the climb.
        expect(trailing(0.5)[1]).toBeLessThan(-build.height * 0.3);
    });

    test('NOTHING JUMPS: from one sixtieth of a second to the next no joint moves further than a thing that size could', () => {
        for (const kind of ['walker', 'apex']) {
            const build = buildOf(kind, CONFIG.titans);
            const path = laneOf(kind, 3, CONFIG);
            const seconds = CONFIG.rise.seconds * Math.sqrt(build.height / 100);
            const frames = Math.round(seconds * 60);
            let before = null;
            let fastest = 0;
            for (let i = 0; i <= frames; i++) {
                const placed = risePlacement(build, path, i / frames, GAIT);
                const joints = jointsOf(build, placed.pose, placed.place);
                if (before) {
                    for (const name of Object.keys(joints)) {
                        const moved = Math.hypot(joints[name][0] - before[name][0], joints[name][1] - before[name][1], joints[name][2] - before[name][2]);
                        fastest = Math.max(fastest, moved * 60);
                    }
                }
                before = joints;
            }
            // Meters a second. A fist on the end of a forty-meter arm is the
            // quickest thing on it, and stays well under what a falling
            // body reaches from that height.
            expect([kind, fastest < build.height * 0.7]).toEqual([kind, true]);
            expect(fastest).toBeGreaterThan(build.height * 0.1);
        }
    });

    test('the pose is the keys\' own at each key, and the right arm runs behind the left only in the middle', () => {
        const build = buildOf('walker', CONFIG.titans);
        const path = laneOf('walker', 3, CONFIG);
        const end = walkPlacement(build, path, 0, GAIT);
        const first = risePose(build, 0, end, -80, GAIT).pose;
        expect(first.chest.x).toBeCloseTo(R.chest[0][1], 12);
        expect(first.upperArmL.x).toBeCloseTo(R.arm[0][1], 12);
        expect(first.upperArmR.x).toBeCloseTo(R.arm[0][1], 12);
        // Opened the same amount, to either side.
        expect(first.upperArmL.z).toBeCloseTo(-first.upperArmR.z, 12);
        const mid = risePose(build, 0.4, end, -30, GAIT).pose;
        expect(mid.upperArmL.x).not.toBeCloseTo(mid.upperArmR.x, 3);
        expect(mid.chest.x).toBeGreaterThan(0);
    });
});

describe('THE CLIMB, IN THE RULES', () => {
    test('a titan is released under the ground at the head of its lane, and is in the fight', () => {
        const titan = make();
        expect(titan).toMatchObject({ state: 'rising', t: 0, walked: 0, told: 0, stage: 'hidden' });
        expect(isLiving(titan)).toBe(true);
        expect(riseShare(titan)).toBe(0);
        const placed = poseOf(titan, CONFIG);
        expect(highestOf(titan.build, placed.pose, placed.place)).toBeLessThan(0);
        expect(titan.range).toBeCloseTo(rangeOf(titan.lane.from), 9);
    });

    test('IT IS NOT SHORT, AND CANNOT BE: seven and a half seconds for a walker, and longer for a taller one by the square root of its height', () => {
        expect(CONFIG.rise.seconds).toBeGreaterThanOrEqual(6);
        expect(CONFIG.rise.seconds).toBeLessThanOrEqual(9);
        for (const kind of KINDS) {
            const build = buildOf(kind, CONFIG.titans);
            expect(riseSeconds(build, CONFIG)).toBeCloseTo(CONFIG.rise.seconds * Math.sqrt(build.height / 100), 12);
            expect(make(kind).rise).toBe(riseSeconds(build, CONFIG));
        }
        expect(riseSeconds(buildOf('apex', CONFIG.titans), CONFIG)).toBeGreaterThan(10);
        // Its head comes up at a speed a thing can have: slower than it
        // would be going if it had fallen that far.
        const build = buildOf('walker', CONFIG.titans);
        const path = laneOf('walker', 3, CONFIG);
        const top = (u) => { const placed = risePlacement(build, path, u, GAIT); return jointsOf(build, placed.pose, placed.place).headTop[1]; };
        let fastest = 0;
        const frames = Math.round(CONFIG.rise.seconds * 60);
        for (let i = 1; i <= frames; i++) fastest = Math.max(fastest, (top(i / frames) - top((i - 1) / frames)) * 60);
        expect(fastest).toBeLessThan(Math.sqrt(2 * 9.81 * build.height));
    });

    test('it climbs for exactly that long and then walks: nothing is walked, no foot falls and its distance does not change until it is out', () => {
        const titan = make();
        const events = [];
        const steps = Math.round(titan.rise * HZ);
        for (let i = 0; i < steps - 1; i++) stepTitan(titan, 1 / HZ, CONFIG, events);
        expect(titan.state).toBe('rising');
        expect(titan.walked).toBe(0);
        expect(titan.range).toBeCloseTo(rangeOf(titan.lane.from), 9);
        expect(events.some((e) => e.type === 'footfall' || e.type === 'risen' || e.type === 'arrived')).toBe(false);
        expect(riseShare(titan)).toBeGreaterThan(0.99);
        stepTitan(titan, 1 / HZ, CONFIG, events);
        stepTitan(titan, 1 / HZ, CONFIG, events);
        expect(titan.state).toBe('walking');
        expect(events.filter((e) => e.type === 'risen')).toEqual([{ type: 'risen', id: titan.id }]);
        expect(riseShare(titan)).toBe(1);
        expect(titan.walked).toBeGreaterThan(0);
        expect(titan.walked).toBeLessThan(speedOf(titan.build) * titan.speed * 3 / HZ);
    });

    test('what is left of the step it finishes on goes into the walk, so a slow frame loses nothing', () => {
        const fine = make();
        const coarse = make();
        for (let i = 0; i < Math.round((fine.rise + 1) * 600); i++) stepTitan(fine, 1 / 600, CONFIG, []);
        const steps = Math.ceil((coarse.rise + 1) / 0.25);
        for (let i = 0; i < steps; i++) stepTitan(coarse, 0.25, CONFIG, []);
        // At the level's pace (Medium's titans walk a tenth faster since 2026-11-25).
        const pace = speedOf(coarse.build) * coarse.speed;
        expect(coarse.walked).toBeCloseTo((steps * 0.25 - coarse.rise) * pace, 6);
        expect(fine.walked).toBeCloseTo(1 * pace, 1);
    });

    test('EACH MOMENT OF THE CLIMB IS TOLD ONCE, IN ORDER, WITH WHERE AND HOW TALL: the fists, each hand, the heave and the step out', () => {
        for (const kind of ['walker', 'apex']) {
            const titan = make(kind, kind === 'apex' ? 3 : 5);
            const events = [];
            const at = [];
            for (let i = 0; i < Math.round((titan.rise + 2) * HZ); i++) {
                const before = events.length;
                stepTitan(titan, 1 / HZ, CONFIG, events);
                for (const event of events.slice(before)) if (event.type === 'breach') at.push((i + 1) / HZ / titan.rise);
            }
            const told = events.filter((e) => e.type === 'breach');
            expect(told.map((e) => e.moment)).toEqual(CONFIG.rise.moments.map((m) => m.kind));
            expect(told.map((e) => e.moment)).toEqual(['crack', 'slam', 'slam', 'heave', 'step']);
            told.forEach((event, i) => {
                expect(event).toMatchObject({ id: titan.id, kind, x: titan.lane.from.x, z: titan.lane.from.z, height: titan.build.height });
                expect(event.range).toBeCloseTo(rangeOf(titan.lane.from), 9);
                // On the step the climb passes its share, and not before.
                expect(at[i]).toBeGreaterThanOrEqual(CONFIG.rise.moments[i].at);
                expect(at[i]).toBeLessThan(CONFIG.rise.moments[i].at + 2 / HZ / titan.rise + 1e-9);
            });
            expect(titan.told).toBe(CONFIG.rise.moments.length);
        }
    });

    test('the moments are the climb\'s own: the hands come down as the arms are laid, the heave as the hips come up, the step as the foot lands', () => {
        const share = Object.fromEntries(CONFIG.rise.moments.map((m, i) => [`${m.kind}${i}`, m.at]));
        expect(share.crack0).toBeLessThan(0.05);
        // Laid at half way, the left a little before the right.
        expect(share.slam1).toBeGreaterThan(0.4);
        expect(share.slam2).toBeGreaterThan(share.slam1);
        expect(share.slam2).toBeLessThan(0.6);
        expect(share.heave3).toBeGreaterThan(share.slam2);
        // The leading foot is down by now.
        expect(share.step4).toBeCloseTo(R.step + (1 - R.step) * R.lands, 1);
        const ats = CONFIG.rise.moments.map((m) => m.at);
        expect([...ats].sort((a, b) => a - b)).toEqual(ats);
    });

    test('a titan made already risen is walking at once and tells no moment: for a screenshot state, or a test about something else', () => {
        const titan = createTitan(1, { kind: 'walker', lane: 3 }, CONFIG, MEDIUM, { risen: true });
        expect(titan.state).toBe('walking');
        const events = [];
        for (let i = 0; i < 5 * HZ; i++) stepTitan(titan, 1 / HZ, CONFIG, events);
        expect(events.some((e) => e.type === 'breach' || e.type === 'risen')).toBe(false);
        expect(titan.walked).toBeCloseTo(5 * speedOf(titan.build) * titan.speed, 6);
    });

    test('EVERY ARRIVAL IS LATER BY THE CLIMB AND NOTHING ELSE: it reaches the line in its climb and then the walk it always had', () => {
        for (const kind of KINDS) {
            const climbed = make(kind, 3);
            const walked = createTitan(2, { kind, lane: 3 }, CONFIG, MEDIUM, { risen: true });
            const arrive = (titan) => {
                for (let i = 1; i < 400 * HZ; i++) {
                    stepTitan(titan, 1 / HZ, CONFIG, []);
                    if (titan.state === 'waiting') return i / HZ;
                }
                return null;
            };
            const a = arrive(climbed);
            const b = arrive(walked);
            expect(a - b).toBeGreaterThan(climbed.rise - 2 / HZ);
            expect(a - b).toBeLessThan(climbed.rise + 2 / HZ);
        }
    });
});

describe('IT IS IN THE FIGHT FROM THE MOMENT IT BREAKS THE GROUND', () => {
    const eye = [0, CONFIG.seat.eyeHeight, 0];
    const dirTo = (point) => { const d = point.map((v, i) => v - eye[i]); const n = Math.hypot(...d); return d.map((v) => v / n); };
    /** What the reticle meets, aimed at a point of a titan part way up. */
    function aimedAt(titan, point) {
        const placed = poseOf(titan, CONFIG);
        const frames = framesOf(titan.build, placed.pose, placed.place);
        return sight(eye, dirTo(point), { titans: [{ titan, shapes: shapesOf(titan.build), frames }], icons: null }, CONFIG);
    }
    const climbedTo = (share, kind = 'walker') => {
        const titan = make(kind);
        for (let i = 0; i < Math.round(titan.rise * share * HZ); i++) stepTitan(titan, 1 / HZ, CONFIG, []);
        return titan;
    };

    test('WHAT IS ABOVE THE GROUND CAN BE HIT, AND WHAT IS UNDER IT CANNOT: a round meets the ground first', () => {
        const titan = climbedTo(0.62);
        const placed = poseOf(titan, CONFIG);
        const joints = jointsOf(titan.build, placed.pose, placed.place);
        // Its head is out, and a round at it finds it.
        expect(joints.headCenter[1]).toBeGreaterThan(5);
        const head = aimedAt(titan, joints.headCenter);
        expect(head.kind).toBe('titan');
        expect(head.shape.zone).toBe('head');
        // Its knees are far under, and a round at one finds the ground.
        expect(joints.kneeL[1]).toBeLessThan(-10);
        expect(aimedAt(titan, joints.kneeL).kind).toBe('ground');
        expect(aimedAt(titan, joints.ankleR).kind).toBe('ground');
    });

    test('before its fists come through there is nothing to hit at all, anywhere on it', () => {
        const titan = make();
        const placed = poseOf(titan, CONFIG);
        const frames = framesOf(titan.build, placed.pose, placed.place);
        for (const shape of shapesOf(titan.build)) {
            for (const corner of cornersOf(frames[shape.bone], shape)) {
                expect(corner[1]).toBeLessThan(0);
                expect(aimedAt(titan, corner).kind).not.toBe('titan');
            }
        }
    });

    test('it is within the gun\'s reach where it comes up, for every kind in every lane a run sends it down', () => {
        for (const level of ['easy', 'medium', 'hard']) {
            for (const entry of CONFIG.waves[level]) {
                const titan = createTitan(1, entry, CONFIG, CONFIG.difficulty[level]);
                expect(rangeOf(titan.lane.from) + titan.build.thick.chest[1]).toBeLessThan(CONFIG.gun.reach);
            }
        }
    });

    test('damage counts while it climbs, and its knees do not fold: there is nothing to fall onto yet', () => {
        const titan = climbedTo(0.5);
        const events = [];
        expect(hurtTitan(titan, { amount: 400, zone: 'chest', side: null, cause: 'mg' }, CONFIG, events)).toBe(400);
        expect(titan.hp).toBe(titan.maxHp - 400);
        // Far more than a knee needs to fold, and it does not.
        hurtTitan(titan, { amount: CONFIG.stagger.need * 2, zone: 'knee', side: 'L', cause: 'mg' }, CONFIG, events);
        expect(titan.stagger).toBeNull();
        expect(titan.state).toBe('rising');
        expect(titan.knee.L).toBe(0);
        expect(events.some((e) => e.type === 'stagger')).toBe(false);
        // Once it is out, a knee folds at the need exactly, as ever.
        for (let i = 0; i < Math.round(titan.rise * HZ); i++) stepTitan(titan, 1 / HZ, CONFIG, []);
        expect(titan.state).toBe('walking');
        hurtTitan(titan, { amount: CONFIG.stagger.need, zone: 'knee', side: 'L', cause: 'mg' }, CONFIG, events);
        expect(titan.stagger).not.toBeNull();
    });

    test('KILLED IN THE PIT, IT SINKS BACK INTO IT: it does not fall over, nothing of it is left above the ground, and then it is gone', () => {
        expect(fallFor('head', 'mg', 'rising')).toBe('sink');
        expect(fallFor('chest', 'air', 'rising')).toBe('sink');
        expect(fallFor('head', 'mg')).toBe('topple');
        for (const [share, cause] of [[0.35, 'mg'], [0.7, 'air'], [0.95, 'rockets']]) {
            const titan = climbedTo(share);
            const events = [];
            hurtTitan(titan, { amount: Infinity, zone: 'head', side: null, cause, away: 1 }, CONFIG, events);
            expect(events[0]).toMatchObject({ type: 'death', fall: 'sink' });
            expect(isLiving(titan)).toBe(false);
            expect(titan.fall.seconds).toBeCloseTo(CONFIG.rise.sink, 9);
            // It starts exactly where it was.
            const was = poseOf({ ...titan, fall: null }, CONFIG);
            const start = poseOf(titan, CONFIG);
            expect(start.place).toEqual(was.place);
            const high = (t) => { const placed = poseOf(t, CONFIG); return highestOf(t.build, placed.pose, placed.place); };
            let last = high(titan);
            expect(last).toBeGreaterThan(0);
            const x = start.place.x;
            for (let i = 0; i < Math.round(titan.fall.seconds * HZ); i++) {
                stepTitan(titan, 1 / HZ, CONFIG, events);
                const now = high(titan);
                // Only ever down, and never thrown aside or over.
                expect(now).toBeLessThanOrEqual(last + 0.5);
                expect(poseOf(titan, CONFIG).place.x).toBeCloseTo(x, 9);
                last = now;
            }
            expect(last).toBeLessThan(0);
            expect(events.some((e) => e.type === 'footfall' || e.type === 'breach')).toBe(false);
            for (let i = 0; i < Math.round((CONFIG.fall.lie + 0.2) * HZ); i++) stepTitan(titan, 1 / HZ, CONFIG, events);
            expect(titan.gone).toBe(true);
        }
    });

    test('through a real run: the first titan breaks the ground two seconds in, a marksman on its head hurts it before it has walked a step, and the run counts it', () => {
        const sim = createSim(CONFIG, 'medium');
        const all = [];
        let hurtWhileRising = 0;
        for (let i = 0; i < 9 * HZ; i++) {
            const titan = sim.state.titans[0];
            let aim = { yaw: 0, pitch: 0 };
            if (titan) {
                const placed = sim.placed(titan);
                aim = anglesTo(jointsOf(titan.build, placed.pose, placed.place).headCenter, CONFIG);
            }
            sim.step({ ...aim, fire: Boolean(titan) });
            const events = sim.drain();
            all.push(...events);
            if (titan && titan.state === 'rising') hurtWhileRising += events.filter((e) => e.type === 'hit' && e.damage > 0).length;
        }
        const released = all.findIndex((e) => e.type === 'released');
        const crack = all.findIndex((e) => e.type === 'breach' && e.moment === 'crack');
        expect(released).toBeGreaterThanOrEqual(0);
        expect(crack).toBeGreaterThan(released);
        expect(sim.state.titans[0].state).toBe('rising');
        expect(hurtWhileRising).toBeGreaterThan(5);
        expect(sim.state.titans[0].hp).toBeLessThan(sim.state.titans[0].maxHp);
        // At that distance a round is worth a quarter, so it is hurt and
        // not felled: the climb is no free kill.
        expect(sim.state.titans[0].hp).toBeGreaterThan(sim.state.titans[0].maxHp * 0.85);
        expect(sim.state.stats.hits).toBeGreaterThan(5);
    });

    test('the visitor is told: the first prompt comes as it breaks the ground and says so, and so does the live region', () => {
        const sim = createSim(CONFIG, 'medium');
        const all = [];
        for (let i = 0; i < 2.5 * HZ; i++) { sim.step({}); all.push(...sim.drain()); }
        expect(factsOf(sim.state).seen).toBe(true);
        expect(promptText('fire')).toContain('climbing out of the ground');
        expect(promptText('fire', true)).toContain('climbing out of the ground');
        const said = sentencesFor(all, { titans: sim.state.titans, maxHealth: 100, healthBefore: 100, total: sim.state.total }).map((s) => s.text);
        expect(said).toEqual(['Walker breaking out of the ground straight ahead.']);
        // Before it has broken through, nothing has been seen.
        const early = createSim(CONFIG, 'medium');
        for (let i = 0; i < 2 * HZ; i++) early.step({});
        expect(factsOf(early.state).seen).toBe(false);
    });
});

describe('THE GROUND IT BROKE STAYS BROKEN', () => {
    const M = CONFIG.breach.mound;
    const spot = { x: 0, z: -714 };
    const dir = { x: 0, z: 1 };
    const half = CONFIG.world.runway.half;
    const slabs = moundSpots(spot, 100, dir, 5, M, half);

    test('a ring of slabs round the pit, each as tall as a house, the same for the same seed', () => {
        expect(slabs).toHaveLength(M.count);
        expect(moundSpots(spot, 100, dir, 5, M, half)).toEqual(slabs);
        expect(moundSpots(spot, 100, dir, 6, M, half)).not.toEqual(slabs);
        for (const slab of slabs) {
            const far = Math.hypot(slab.x - spot.x, slab.z - spot.z);
            expect(far).toBeGreaterThanOrEqual(100 * M.ring[0] - 1e-9);
            expect(far).toBeLessThanOrEqual(100 * M.ring[1] + 1e-9);
            // WHAT STANDS UP IS WHAT IS SEEN from a seat this low: meters tall.
            expect(slab.height).toBeGreaterThan(3);
            expect(slab.width).toBeGreaterThanOrEqual(100 * M.size[0] - 1e-9);
            expect(slab.tilt).toBeGreaterThan(0);
            expect(slab.at).toBeGreaterThanOrEqual(M.from);
            expect(slab.at).toBeLessThanOrEqual(M.by);
        }
    });

    test('THE WAY IT WALKS OUT IS LEFT OPEN: no slab stands in front of it, in any lane', () => {
        for (const lane of LANES) {
            const path = laneOf('walker', lane, CONFIG);
            const ring = moundSpots(path.from, 100, path.dir, 9, M, half);
            for (const slab of ring) {
                const dx = slab.x - path.from.x;
                const dz = slab.z - path.from.z;
                const off = Math.acos((dx * path.dir.x + dz * path.dir.z) / Math.hypot(dx, dz));
                expect(off).toBeGreaterThanOrEqual(M.gap - 1e-9);
            }
            // And the first foot it sets down is inside the ring, on the pit.
            const first = plantedSpot(buildOf('walker', CONFIG.titans), path, 0);
            expect(Math.hypot(first.x - path.from.x, first.z - path.from.z)).toBeLessThan(100 * M.ring[0]);
        }
    });

    test('a larger titan breaks more ground, and a slab that was runway is told from one that was earth', () => {
        const apex = moundSpots(spot, 200, dir, 5, M, half);
        apex.forEach((slab, i) => {
            expect(slab.width).toBeCloseTo(slabs[i].width * 2, 9);
            expect(Math.hypot(slab.x - spot.x, slab.z - spot.z)).toBeCloseTo(Math.hypot(slabs[i].x - spot.x, slabs[i].z - spot.z) * 2, 6);
        });
        expect(pitOf(spot, 200, M).radius).toBe(pitOf(spot, 100, M).radius * 2);
        for (const slab of apex) expect(slab.paved).toBe(Math.abs(slab.x) <= half);
        expect(apex.some((slab) => slab.paved)).toBe(true);
        expect(apex.some((slab) => !slab.paved)).toBe(true);
        expect(M.paved).not.toBe(M.earth);
    });

    test('a slab is pushed up at its own moment, fast, and then stays up', () => {
        expect(pushedAt(0.1, 0.2, M)).toBe(0);
        expect(pushedAt(0.2, 0.2, M)).toBe(0);
        expect(pushedAt(0.2 + M.push / 2, 0.2, M)).toBeCloseTo(0.75, 9);
        expect(pushedAt(0.2 + M.push, 0.2, M)).toBe(1);
        expect(pushedAt(1, 0.2, M)).toBe(1);
        // Every slab is up before the titan steps out.
        const steps = CONFIG.rise.moments.find((m) => m.kind === 'step').at;
        expect(M.by + M.push).toBeLessThan(steps);
    });

    describe('as it is drawn, on real three.js', () => {
        let THREE;
        beforeAll(async () => {
            THREE = await loadRealThree();
            globalThis.THREE = THREE;
        });
        afterAll(() => { delete globalThis.THREE; });
        const shownIn = (mesh) => {
            const matrix = new THREE.Matrix4();
            let n = 0;
            for (let i = 0; i < mesh.count; i++) {
                mesh.getMatrixAt(i, matrix);
                if (Math.abs(matrix.elements[0]) + Math.abs(matrix.elements[1]) + Math.abs(matrix.elements[2]) > 1e-9) n += 1;
            }
            return n;
        };

        test('two draw calls for every breach of a run, lit and fogged like the ground, and a small pool of light that fades itself', () => {
            const view = createBreachView(new THREE.Scene(), CONFIG);
            expect(view.slabs.count).toBe(CONFIG.breach.most * M.count);
            expect(view.pits.count).toBe(CONFIG.breach.most);
            // Hard sends the most titans, and every one has a slot.
            expect(CONFIG.breach.most).toBeGreaterThanOrEqual(Math.max(...Object.values(CONFIG.waves).filter(Array.isArray).map((list) => list.length)));
            expect(CONFIG.breach.most).toBeGreaterThanOrEqual(CONFIG.waves.chaos.length);
            for (const mesh of [view.slabs, view.pits]) {
                expect(mesh.material.isMeshLambertMaterial).toBe(true);
                expect(mesh.material.fog).toBe(true);
                expect(mesh.frustumCulled).toBe(false);
            }
            expect(view.glow.mesh.material.blending).toBe(THREE.AdditiveBlending);
            expect(view.glow.mesh.material.userData.selfFog).toBe(true);
            expect(view.glow.size).toBe(CONFIG.breach.glow.pool);
            expect(shownIn(view.slabs)).toBe(0);
            expect(shownIn(view.pits)).toBe(0);
        });

        test('THE GROUND HEAVES UP WITH THE CLIMB AND STAYS: nothing at the start, every slab standing by the step out, and still there afterward', () => {
            const view = createBreachView(new THREE.Scene(), CONFIG);
            view.breakGround(7, spot, 100, dir);
            expect(view.state()).toMatchObject({ open: 1, used: 1 });
            expect(shownIn(view.slabs)).toBe(0);
            view.grow(7, 0.3);
            const some = shownIn(view.slabs);
            expect(some).toBeGreaterThan(0);
            expect(some).toBeLessThan(M.count);
            expect(shownIn(view.pits)).toBe(1);
            view.grow(7, 1);
            expect(shownIn(view.slabs)).toBe(M.count);
            // Where the arithmetic puts them, out of the ground.
            const made = moundSpots(spot, 100, dir, M.seed + 131, M, CONFIG.world.runway.half);
            const matrix = new THREE.Matrix4();
            const at = new THREE.Vector3();
            made.forEach((slab, i) => {
                view.slabs.getMatrixAt(i, matrix);
                at.setFromMatrixPosition(matrix);
                expect(at.x).toBeCloseTo(slab.x, 4);
                expect(at.z).toBeCloseTo(slab.z, 4);
                expect(at.y).toBeCloseTo(slab.y, 4);
            });
            // Its colors: runway where it was runway.
            const color = new THREE.Color();
            made.forEach((slab, i) => {
                view.slabs.getColorAt(i, color);
                expect(color.getHex()).toBe(slab.paved ? M.paved : M.earth);
            });
            // A titan with no breach of its own changes nothing.
            view.grow(99, 0.5);
            expect(shownIn(view.slabs)).toBe(M.count);
            // The same titan breaking ground again is the same breach.
            view.breakGround(7, spot, 100, dir);
            expect(view.state().used).toBe(1);
        });

        test('ON A HILL (the other fight\'s, TASKS T9a): each slab stands on the ground under it, and the pit lies on the ground under its middle, a little over it, TIPPED TO THE SLOPE; on the flat, as it always was', () => {
            const slope = { x: 0.1, z: -0.05 };
            const groundAt = (x, z) => 30 + slope.x * x + slope.z * z;
            const hill = createBreachView(new THREE.Scene(), CONFIG);
            hill.breakGround(1, spot, 100, dir, { groundAt });
            hill.grow(1, 1);
            const made = moundSpots(spot, 100, dir, M.seed + 131, M, CONFIG.world.runway.half);
            const matrix = new THREE.Matrix4();
            const at = new THREE.Vector3();
            made.forEach((slab, i) => {
                hill.slabs.getMatrixAt(i, matrix);
                at.setFromMatrixPosition(matrix);
                expect(at.y).toBeCloseTo(groundAt(slab.x, slab.z) + slab.y, 4);
            });
            const lift = CONFIG.world.runway.lift;
            const upOf = (mesh) => {
                mesh.getMatrixAt(0, matrix);
                at.setFromMatrixPosition(matrix);
                const q = new THREE.Quaternion();
                matrix.decompose(new THREE.Vector3(), q, new THREE.Vector3());
                return { y: at.y, up: new THREE.Vector3(0, 1, 0).applyQuaternion(q) };
            };
            const pit = upOf(hill.pits);
            // (An instance's matrix is single precision.)
            expect(pit.y).toBeCloseTo(groundAt(spot.x, spot.z) + CONFIG.breach.hill + lift, 4);
            const normal = new THREE.Vector3(-slope.x, 1, -slope.z).normalize();
            expect(pit.up.angleTo(normal)).toBeLessThan(1e-6);
            expect(CONFIG.breach.hill).toBeGreaterThan(0.2);
            expect(CONFIG.breach.hill).toBeLessThan(1);
            // The flat field's breaches are where they always were: on the
            // runway's own height, and lying flat.
            const flat = createBreachView(new THREE.Scene(), CONFIG);
            flat.breakGround(1, spot, 100, dir);
            flat.grow(1, 1);
            const level = upOf(flat.pits);
            expect(level.y).toBeCloseTo(lift, 6);
            expect(level.up.angleTo(new THREE.Vector3(0, 1, 0))).toBeLessThan(1e-6);
        });

        test('each titan of a run leaves its own, a new run clears every one, and the light at the pit is its own pool', () => {
            const view = createBreachView(new THREE.Scene(), CONFIG);
            for (let id = 1; id <= 5; id++) {
                view.breakGround(id, { x: id * 60 - 180, z: -720 }, 100, dir);
                view.grow(id, 1);
            }
            expect(view.state()).toMatchObject({ open: 5, used: 5 });
            expect(shownIn(view.slabs)).toBe(5 * M.count);
            expect(shownIn(view.pits)).toBe(5);
            view.light(spot, 100);
            expect(view.state().lit).toBe(1);
            view.update(0.5, { x: 0, y: CONFIG.seat.eyeHeight, z: 0 });
            expect(view.state().lit).toBe(1);
            view.update(CONFIG.breach.glow.light.life, { x: 0, y: CONFIG.seat.eyeHeight, z: 0 });
            expect(view.state().lit).toBe(0);
            view.light(spot, 100);
            view.clear();
            expect(view.state()).toEqual({ open: 0, used: 0, lit: 0 });
            expect(shownIn(view.slabs)).toBe(0);
            expect(shownIn(view.pits)).toBe(0);
        });
    });
});
