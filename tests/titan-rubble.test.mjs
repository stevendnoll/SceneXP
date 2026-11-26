// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * A titan throws rubble at the line (www/titan/js/rubble.js, the throw in
 * titans.js and gait.js, the boulders in sim.js, and rubbleview.js).
 *
 * WHAT IS HELD HERE. It is fair: thrown only after a wind-up that can be
 * seen, from far out, with seconds in the air, and a short burst breaks it
 * where it does nothing. Folding the thrower's knee stops the throw, and
 * the arm comes down without a jump. Only a boulder that is let land costs
 * anything, and it never comes at the eye. It is a target like any other
 * to every weapon. And the same inputs are the same boulders.
 */
import { readFile } from 'node:fs/promises';
import { loadRealThree } from './helpers/real-three.mjs';
import { anglesTo } from './helpers/titan-bot.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const {
    throwsOf, throwSeconds, landingOf, createRock, flightOf, arcOf, rockAt, velocityOf, timeLeft, rayRock, firstRock, heldShare, volleyOf
} = await import('../www/titan/js/rubble.js');
const { createTitan, stepTitan, hurtTitan, poseOf, isLiving } = await import('../www/titan/js/titans.js');
const { throwPose, walkPlacement } = await import('../www/titan/js/gait.js');
const { buildOf, jointsOf, framesOf, soleOf } = await import('../www/titan/js/rig.js');
const { createSim } = await import('../www/titan/js/sim.js');
const { giveWeapon } = await import('../www/titan/js/gun.js');
const { sentencesFor, rockText, edgeMarker } = await import('../www/titan/js/hud.js');
const { factsOf, promptText } = await import('../www/titan/js/teach.js');
const { createRubbleView } = await import('../www/titan/js/rubbleview.js');
const { createMoteView } = await import('../www/titan/js/moteview.js');

const R = CONFIG.rubble;
const HZ = CONFIG.sim.hz;
const MEDIUM = CONFIG.difficulty.medium;
const KINDS = Object.keys(CONFIG.titans.kinds);
const walking = (kind = 'walker', lane = 3) => createTitan(1, { kind, lane }, CONFIG, MEDIUM, { risen: true });
/** Step a titan until an event of `type`, or `seconds`. Returns the events. */
function until(titan, type, seconds = 200) {
    const all = [];
    for (let i = 0; i < seconds * HZ; i++) {
        const events = [];
        stepTitan(titan, 1 / HZ, CONFIG, events);
        all.push(...events);
        if (events.some((e) => e.type === type)) break;
    }
    return all;
}

describe('the house rules', () => {
    test('rubble.js is pure and imports nothing, and its view imports no rule', async () => {
        const source = await readFile(new URL('../www/titan/js/rubble.js', import.meta.url), 'utf8');
        expect(source).not.toMatch(/\bTHREE\b\./);
        expect(source).not.toMatch(/Math\.random|Date\.now|performance\.|document\.|window\./);
        expect([...source.matchAll(/^import /gm)]).toHaveLength(0);
        const view = await readFile(new URL('../www/titan/js/rubbleview.js', import.meta.url), 'utf8');
        const imports = [...view.matchAll(/from '([^']+)'/g)].map((match) => match[1]);
        expect(imports.sort()).toEqual(['./effects.min.js', './landmarkview.min.js', './rubble.min.js']);
    });
});

describe('WHEN A TITAN THROWS', () => {
    test('ONE THROW A TITAN, FROM FAR OUT: every kind has one distance, well short of where it emerges and long before the line', () => {
        for (const kind of KINDS) {
            const list = throwsOf(kind, MEDIUM, R);
            expect([kind, list.length]).toEqual([kind, 1]);
            expect(list[0]).toBeGreaterThan(CONFIG.stages.emerged + 50);
            expect(list[0]).toBeLessThan(CONFIG.stages.release - 100);
        }
        // A difficulty may cut the list shorter, and none does.
        expect(throwsOf('apex', { throws: 0 }, R)).toEqual([]);
        expect(throwsOf('nobody', MEDIUM, R)).toEqual([]);
        for (const level of Object.values(CONFIG.difficulty)) expect(level.throws).toBeUndefined();
    });

    test('it winds up when it comes within its distance, in its stride, and the boulder leaves its hand as the fling ends: never before', () => {
        for (const kind of KINDS) {
            const titan = walking(kind);
            expect(titan).toMatchObject({ thrown: 0, throwing: null });
            const events = until(titan, 'throw');
            const types = events.map((e) => e.type).filter((type) => type.startsWith('throw'));
            expect([kind, types]).toEqual([kind, ['throw-windup', 'throw']]);
            const windup = events.find((e) => e.type === 'throw-windup');
            expect(windup.seconds).toBeCloseTo(R.windup + R.fling, 12);
            // The wind-up began at its distance, and it walked on meanwhile.
            expect(titan.range).toBeLessThan(R.throws[kind][0]);
            expect(titan.state).toBe('walking');
            expect(titan.thrown).toBe(1);
            // The visitor had the whole wind-up to see it coming.
            const from = events.indexOf(windup);
            const to = events.findIndex((e) => e.type === 'throw');
            expect(to).toBeGreaterThan(from);
            expect(titan.throwing.t).toBeGreaterThanOrEqual(R.windup + R.fling);
            // And it throws no more.
            const rest = until(titan, 'arrived');
            expect(rest.some((e) => e.type === 'throw' || e.type === 'throw-windup')).toBe(false);
            expect(titan.throwing).toBeNull();
        }
    });

    test('A WHOLE THROW IS SECONDS LONG, and the arm is brought over no faster than a strike\'s fists come down', () => {
        expect(throwSeconds(R)).toBeCloseTo(R.windup + R.fling + R.follow, 12);
        expect(R.windup).toBeGreaterThan(1.5);
        expect(R.fling).toBeGreaterThanOrEqual(CONFIG.strike.swing);
        // The fist, on the end of the arm, through the whole throw.
        const build = buildOf('walker', CONFIG.titans);
        const titan = walking('walker');
        until(titan, 'throw-windup');
        let before = null;
        let fastest = 0;
        for (let i = 0; i < Math.round(throwSeconds(R) * HZ) + 5; i++) {
            stepTitan(titan, 1 / HZ, CONFIG, []);
            const placed = poseOf(titan, CONFIG);
            const hand = jointsOf(build, placed.pose, placed.place).handR;
            if (before) fastest = Math.max(fastest, Math.hypot(hand[0] - before[0], hand[1] - before[1], hand[2] - before[2]) * HZ);
            before = hand;
        }
        // Meters a second. A strike brings the fists ninety meters down in
        // seven tenths of a second.
        expect(fastest).toBeLessThan(90 / CONFIG.strike.swing * 1.5);
        expect(fastest).toBeGreaterThan(30);
    });

    test('ONLY THE ARM IS TOUCHED: it throws in its stride, and the foot on the ground does not move for it', () => {
        const build = buildOf('walker', CONFIG.titans);
        const titan = walking('walker');
        until(titan, 'throw-windup');
        for (let i = 0; i < Math.round(throwSeconds(R) * HZ); i++) {
            stepTitan(titan, 1 / HZ, CONFIG, []);
            const placed = poseOf(titan, CONFIG);
            const plain = walkPlacement(build, titan.lane, titan.walked, CONFIG.gait);
            expect(placed.place).toEqual(plain.place);
            for (const bone of Object.keys(plain.pose)) {
                if (bone === 'upperArmR' || bone === 'forearmR') continue;
                expect(placed.pose[bone]).toEqual(plain.pose[bone]);
            }
            const sole = soleOf(build, framesOf(build, placed.pose, placed.place), plain.planted);
            expect(Math.abs(sole[1])).toBeLessThan(0.6);
        }
    });

    test('the arm is drawn back and held, brought over, and is the walk\'s own again at the end', () => {
        const pose = { upperArmR: { x: 0.2 }, forearmR: { x: -0.28 }, upperArmL: { x: -0.2 }, chest: { x: 0.07 } };
        expect(throwPose(pose, 'R', 0, R).upperArmR.x).toBeCloseTo(0.2, 12);
        const held = throwPose(pose, 'R', R.windup * 0.9, R);
        expect(held.upperArmR.x).toBeCloseTo(R.arm.back, 12);
        expect(held.forearmR.x).toBeCloseTo(R.arm.bent, 12);
        // Held: it is there for the last third of the wind-up.
        expect(throwPose(pose, 'R', R.windup * 0.7, R).upperArmR.x).toBeCloseTo(R.arm.back, 12);
        const over = throwPose(pose, 'R', R.windup + R.fling, R);
        expect(over.upperArmR.x).toBeCloseTo(R.arm.over, 9);
        const done = throwPose(pose, 'R', throwSeconds(R), R);
        expect(done.upperArmR.x).toBeCloseTo(0.2, 12);
        expect(done.forearmR.x).toBeCloseTo(-0.28, 12);
        // The other arm, and everything else, is never touched.
        expect(held.upperArmL).toBe(pose.upperArmL);
        expect(held.chest).toBe(pose.chest);
        // The left arm opens the other way.
        expect(Math.sign(throwPose(pose, 'L', R.windup * 0.9, R).upperArmL.z)).toBe(-Math.sign(held.upperArmR.z));
    });

    test('A KNEE FOLDED IN THE WIND-UP STOPS THE THROW: nothing leaves its hand, the arm comes down without a jump, and it winds up again when it is walking', () => {
        const build = buildOf('walker', CONFIG.titans);
        const titan = walking('walker');
        until(titan, 'throw-windup');
        for (let i = 0; i < Math.round(R.windup * 0.8 * HZ); i++) stepTitan(titan, 1 / HZ, CONFIG, []);
        const hand = (t) => { const placed = poseOf(t, CONFIG); return jointsOf(build, placed.pose, placed.place).handR; };
        const before = hand(titan);
        const events = [];
        hurtTitan(titan, { amount: CONFIG.stagger.need, zone: 'knee', side: 'L', cause: 'mg' }, CONFIG, events);
        expect(events.map((e) => e.type)).toEqual(['throw-stopped', 'stagger']);
        expect(titan.throwing.stopped).not.toBeNull();
        // The same moment, the same place: nothing has jumped.
        const after = hand(titan);
        expect(Math.hypot(after[0] - before[0], after[1] - before[1], after[2] - before[2])).toBeLessThan(0.01);
        // And from one step to the next the hand never moves far.
        let last = after;
        const rest = [];
        for (let i = 0; i < Math.round((CONFIG.stagger.down + CONFIG.stagger.rise + 1) * HZ); i++) {
            stepTitan(titan, 1 / HZ, CONFIG, rest);
            const now = hand(titan);
            expect(Math.hypot(now[0] - last[0], now[1] - last[1], now[2] - last[2])).toBeLessThan(build.height * 0.08);
            last = now;
        }
        expect(titan.thrown).toBe(0);
        expect(rest.filter((e) => e.type === 'throw' && rest.indexOf(e) < rest.findIndex((x) => x.type === 'rise'))).toHaveLength(0);
        // Back on its feet it winds up again, and this time lets go.
        const again = [...rest, ...until(titan, 'throw')];
        expect(again.filter((e) => e.type === 'throw-windup')).toHaveLength(1);
        expect(again.filter((e) => e.type === 'throw')).toHaveLength(1);
        expect(titan.thrown).toBe(1);
    });

    test('a knee folded after it has let go changes nothing about the boulder: the throw was already made', () => {
        const titan = walking('walker');
        until(titan, 'throw');
        const events = [];
        hurtTitan(titan, { amount: CONFIG.stagger.need, zone: 'knee', side: 'L', cause: 'mg' }, CONFIG, events);
        expect(events.map((e) => e.type)).toEqual(['stagger']);
        expect(titan.thrown).toBe(1);
    });

    test('a titan killed in its wind-up throws nothing, and one still climbing out of the ground or standing at the line does not throw', () => {
        const dying = walking('walker');
        until(dying, 'throw-windup');
        hurtTitan(dying, { amount: Infinity, zone: 'head', side: null, cause: 'mg' }, CONFIG, []);
        const after = [];
        for (let i = 0; i < 10 * HZ; i++) stepTitan(dying, 1 / HZ, CONFIG, after);
        expect(after.some((e) => e.type === 'throw')).toBe(false);
        // A titan made close to the line, already inside its distance: it
        // throws as it walks, and never once it has arrived.
        const rising = createTitan(2, { kind: 'walker', lane: 3 }, CONFIG, MEDIUM);
        const events = [];
        for (let i = 0; i < Math.round((rising.rise - 0.1) * HZ); i++) stepTitan(rising, 1 / HZ, CONFIG, events);
        expect(rising.state).toBe('rising');
        expect(events.some((e) => e.type.startsWith('throw'))).toBe(false);
    });
});

describe('A BOULDER IN THE AIR', () => {
    const titan = walking('walker');
    const from = [20, 70, -450];
    const rock = createRock(1, titan, from, 0, CONFIG, MEDIUM);

    test('sized by its thrower, as strong as its size, worth its kind by the difficulty', () => {
        expect(rock).toMatchObject({ id: 1, by: titan.id, kind: 'walker', t: 0, size: R.size * 100, hp: R.health, maxHp: R.health, damage: R.damage.walker * MEDIUM.titanDamage });
        const apex = createRock(2, walking('apex'), from, 0, CONFIG, CONFIG.difficulty.hard);
        expect(apex.size).toBeCloseTo(rock.size * 2, 9);
        expect(apex.hp).toBe(R.health * 2);
        expect(apex.damage).toBeCloseTo(R.damage.apex * CONFIG.difficulty.hard.titanDamage, 12);
        // TWO ROUNDS BREAK A WALKER'S, and four an apex's.
        expect(Math.ceil(rock.hp / CONFIG.gun.damage)).toBe(2);
        expect(Math.ceil(apex.hp / CONFIG.gun.damage)).toBe(4);
    });

    test('IT IS SECONDS IN THE AIR: it flies at one speed over the ground, so a throw from further off is longer', () => {
        const far = Math.hypot(rock.to[0] - from[0], rock.to[2] - from[2]);
        expect(rock.seconds).toBeCloseTo(far / R.speed, 12);
        expect(rock.seconds).toBeGreaterThan(5);
        // From where each kind really throws.
        for (const kind of KINDS) {
            const thrower = walking(kind);
            until(thrower, 'throw');
            const placed = poseOf(thrower, CONFIG);
            const hand = jointsOf(thrower.build, placed.pose, placed.place).handR;
            const one = createRock(9, thrower, hand, 0, CONFIG, MEDIUM);
            expect([kind, one.seconds > 5.5, one.seconds < 10]).toEqual([kind, true, true]);
        }
    });

    test('where it is, is worked out: an arc from the hand to the berm, highest in the middle, and its speed is the arc\'s own', () => {
        expect(rockAt(rock)).toEqual(rock.from);
        expect(arcOf(rock, 1)).toEqual(rock.to);
        const mid = arcOf(rock, 0.5);
        expect(mid[1]).toBeCloseTo((rock.from[1] + rock.to[1]) / 2 + rock.peak, 9);
        expect(rock.peak).toBeCloseTo(Math.hypot(rock.to[0] - from[0], rock.to[2] - from[2]) * R.peak, 9);
        // The speed is how far it goes in a moment.
        const moving = { ...rock, t: rock.seconds * 0.3 };
        const next = { ...rock, t: rock.seconds * 0.3 + 0.001 };
        const a = rockAt(moving);
        const b = rockAt(next);
        const v = velocityOf(moving);
        for (let i = 0; i < 3; i++) expect((b[i] - a[i]) / 0.001).toBeCloseTo(v[i], 1);
        expect(Math.hypot(v[0], v[2])).toBeCloseTo(R.speed, 9);
        expect(flightOf(moving)).toBeCloseTo(0.3, 12);
        expect(timeLeft(moving)).toBeCloseTo(rock.seconds * 0.7, 12);
        expect(flightOf({ ...rock, t: 99 })).toBe(1);
    });

    test('IT NEVER COMES AT THE EYE: it lands on the berm\'s face, under the lip, to one side of the gun and then the other', () => {
        const top = CONFIG.world.ridge.top;
        const sides = [];
        for (let count = 0; count < 30; count++) {
            const [x, y, z] = landingOf(count, R);
            sides.push(Math.sign(x));
            expect(Math.abs(x)).toBeGreaterThanOrEqual(R.land.aside[0] - 1e-9);
            expect(Math.abs(x)).toBeLessThanOrEqual(R.land.aside[1] + 1e-9);
            // Under the berm's lip, and in front of it.
            expect(y).toBeLessThan(top - 3);
            expect(z).toBeLessThan(CONFIG.world.ridge.front - 3);
            // Its whole flight, from any lane, stays clear of the seat: it
            // is never nearer the eye than a boulder is wide, twice over.
            for (const lane of [1, 3, 5]) {
                const thrower = createTitan(1, { kind: 'apex', lane }, CONFIG, MEDIUM, { risen: true });
                const one = createRock(1, thrower, [thrower.lane.from.x * 0.7, 180, thrower.lane.from.z * 0.7], count, CONFIG, MEDIUM);
                for (let u = 0; u <= 1; u += 0.01) {
                    const p = arcOf(one, u);
                    expect(Math.hypot(p[0], p[1] - CONFIG.seat.eyeHeight, p[2])).toBeGreaterThan(one.size * 0.75);
                }
            }
        }
        // One side and then the other.
        for (let i = 1; i < sides.length; i++) expect(sides[i]).toBe(-sides[i - 1]);
        expect(landingOf(4, R)).toEqual(landingOf(4, R));
    });

    test('a round finds it as a ball a little wider than it is, where it is NOW, and the nearest of several', () => {
        const eye = [0, CONFIG.seat.eyeHeight, 0];
        const moving = { ...rock, t: rock.seconds * 0.4 };
        const at = rockAt(moving);
        const toward = (point) => { const d = point.map((v, i) => v - eye[i]); const n = Math.hypot(...d); return d.map((v) => v / n); };
        const far = Math.hypot(at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]);
        const radius = moving.size / 2 * R.forgive;
        expect(rayRock(eye, toward(at), moving, R)).toBeCloseTo(far - radius, 6);
        // Just inside its edge is a hit, and just outside is not.
        const off = (meters) => toward([at[0] + meters, at[1], at[2]]);
        expect(rayRock(eye, off(radius * 0.9), moving, R)).not.toBeNull();
        expect(rayRock(eye, off(radius * 1.2), moving, R)).toBeNull();
        // Behind the gun it is not found.
        expect(rayRock(eye, toward(at).map((v) => -v), moving, R)).toBeNull();
        // Where it WAS is a miss: it has moved on.
        expect(rayRock(eye, toward(rockAt({ ...rock, t: 0 })), moving, R)).toBeNull();
        expect(R.forgive).toBeGreaterThan(1);
        expect(R.forgive).toBeLessThan(1.5);
        const nearer = { ...rock, id: 2, t: rock.seconds * 0.4, from: [from[0], from[1], from[2] + 150], to: [rock.to[0], rock.to[1], rock.to[2] + 0] };
        const both = firstRock(eye, toward(rockAt(nearer)), [moving, nearer], R);
        expect(both.rock.id).toBe(2);
        expect(firstRock(eye, [0, 1, 0], [moving, nearer], R)).toBeNull();
    });

    test('the boulder in its fist grows out of it over the wind-up, is whole as the arm comes over, and is gone from the hand as it is flung', () => {
        expect(heldShare(-1, R)).toBe(0);
        expect(heldShare(0, R)).toBe(0);
        expect(heldShare(R.windup * 0.4, R)).toBeGreaterThan(0.2);
        expect(heldShare(R.windup * 0.4, R)).toBeLessThan(0.8);
        expect(heldShare(R.windup, R)).toBe(1);
        expect(heldShare(R.windup + R.fling * 0.9, R)).toBe(1);
        expect(heldShare(R.windup + R.fling, R)).toBe(0);
    });
});

describe('THROUGH THE RULES', () => {
    /** A run stepped with nobody at the gun until an event of `type`. On
     *  Easy, where a throw is one boulder: a volley is held on its own, in
     *  "A VOLLEY" below. */
    function runUntil(type, seconds = 120, difficulty = 'easy') {
        const sim = createSim(CONFIG, difficulty);
        const all = [];
        for (let i = 0; i < seconds * HZ; i++) {
            sim.step({});
            const events = sim.drain();
            all.push(...events);
            if (events.some((e) => e.type === type)) break;
        }
        return { sim, all };
    }
    const aimAt = (point) => anglesTo(point, CONFIG);

    test('the throw becomes a boulder on the step it leaves the hand, from the hand, and the run counts it', () => {
        const { sim, all } = runUntil('rock');
        const thrown = all.filter((e) => e.type === 'throw');
        const made = all.filter((e) => e.type === 'rock');
        expect(thrown).toHaveLength(1);
        expect(made).toHaveLength(1);
        expect(all.indexOf(made[0])).toBe(all.indexOf(thrown[0]) + 1);
        expect(sim.state.rocks).toHaveLength(1);
        const rock = sim.state.rocks[0];
        expect(made[0]).toMatchObject({ id: rock.id, by: thrown[0].id, kind: 'walker', from: rock.from, to: rock.to, seconds: rock.seconds, size: rock.size });
        // From its hand, high over the runway and far off.
        expect(rock.from[1]).toBeGreaterThan(30);
        expect(Math.hypot(rock.from[0], rock.from[2])).toBeGreaterThan(400);
        expect(sim.state.stats).toMatchObject({ thrown: 1, rocks: 0, landed: 0 });
        expect(sim.flying().rocks).toBe(sim.state.rocks);
        // The first boulder of a run comes about forty seconds in: the
        // walker has climbed out and walked to its distance.
        expect(sim.state.time).toBeGreaterThan(30);
        expect(sim.state.time).toBeLessThan(55);
    });

    test('LET LAND, IT COSTS THE LINE ITS DAMAGE, ONCE, on the step it lands, and says so', () => {
        const { sim } = runUntil('rock');
        const rock = sim.state.rocks[0];
        const before = sim.state.health;
        const all = [];
        for (let i = 0; i < Math.ceil(rock.seconds * HZ) + 2; i++) { sim.step({}); all.push(...sim.drain()); }
        const landed = all.filter((e) => e.type === 'rock-landed');
        expect(landed).toHaveLength(1);
        expect(landed[0]).toMatchObject({ id: rock.id, point: rock.to, damage: rock.damage });
        expect(sim.state.health).toBeCloseTo(before - rock.damage, 9);
        expect(landed[0].health).toBeCloseTo(sim.state.health, 9);
        const damaged = all.filter((e) => e.type === 'damaged');
        expect(damaged).toEqual([{ type: 'damaged', id: rock.by, amount: rock.damage, health: sim.state.health, cause: 'rubble' }]);
        expect(sim.state.rocks).toHaveLength(0);
        expect(sim.state.stats).toMatchObject({ landed: 1, taken: rock.damage });
        // A few points: a hit, and not a blow.
        expect(rock.damage).toBeLessThan(CONFIG.titans.kinds.walker.strike);
        expect(rock.damage).toBeGreaterThan(0);
    });

    test('SHOT, IT BREAKS IN THE AIR AND COSTS NOTHING: two rounds on a walker\'s, each a hit, and the run counts one shot down', () => {
        const { sim } = runUntil('rock');
        const rock = sim.state.rocks[0];
        const all = [];
        for (let i = 0; i < 3 * HZ && sim.state.rocks.length; i++) {
            sim.step({ ...aimAt(rockAt(rock)), fire: true });
            all.push(...sim.drain());
        }
        expect(sim.state.rocks).toHaveLength(0);
        const hits = all.filter((e) => e.type === 'hit' && e.rock === rock.id);
        expect(hits).toHaveLength(2);
        for (const hit of hits) expect(hit).toMatchObject({ zone: 'rock', weak: false, damage: CONFIG.gun.damage, weapon: 'mg' });
        const broke = all.filter((e) => e.type === 'rock-shattered');
        expect(broke).toHaveLength(1);
        expect(broke[0]).toMatchObject({ id: rock.id, by: rock.by, size: rock.size });
        // Where it was when it broke, and going the way it was going.
        expect(broke[0].point[1]).toBeGreaterThan(20);
        expect(broke[0].velocity[2]).toBeGreaterThan(30);
        expect(sim.state.stats).toMatchObject({ rocks: 1, landed: 0, taken: 0 });
        expect(sim.state.stats.hits).toBeGreaterThanOrEqual(2);
        expect(sim.state.health).toBe(100);
        // Rounds already in the air when it broke do nothing, and nothing lands later.
        for (let i = 0; i < 10 * HZ; i++) { sim.step({}); all.push(...sim.drain()); }
        expect(all.some((e) => e.type === 'rock-landed')).toBe(false);
        expect(all.filter((e) => e.type === 'rock-shattered')).toHaveLength(1);
    });

    test('A ROUND IS DECIDED WHEN IT IS FIRED: the reticle on the boulder is a hit though the boulder has moved on by the time the round arrives', () => {
        const { sim } = runUntil('rock');
        const rock = sim.state.rocks[0];
        // One step of fire, and then the gun is swung away.
        sim.step({ ...aimAt(rockAt(rock)), fire: true });
        const fired = sim.drain().filter((e) => e.type === 'fired');
        expect(fired).toHaveLength(1);
        expect(fired[0].meets).toBe('rock');
        const all = [];
        for (let i = 0; i < 2 * HZ; i++) { sim.step({ yaw: 1, pitch: 0.5 }); all.push(...sim.drain()); }
        const hits = all.filter((e) => e.type === 'hit' && e.rock === rock.id);
        expect(hits).toHaveLength(1);
        expect(rock.hp).toBe(rock.maxHp - CONFIG.gun.damage);
        // A boulder is nearer than the titan behind it, and takes the round.
        expect(all.some((e) => e.type === 'hit' && e.id !== undefined)).toBe(false);
    });

    test('a rocket that meets one breaks it (the only pickup weapon since Steve\'s QA of 2026-11-25)', () => {
        for (const weapon of ['rockets']) {
            const { sim } = runUntil('rock');
            const rock = sim.state.rocks[0];
            giveWeapon(sim.state.gun, weapon, CONFIG, [], { now: true });
            const all = [];
            for (let i = 0; i < 6 * HZ && sim.state.rocks.length; i++) {
                // A rocket is slow: it is fired at where the boulder will be.
                const lead = weapon === 'rockets' ? Math.min(0.5, (i / HZ) * 0 + 0.33) : 0;
                const ahead = { ...rock, t: Math.min(rock.seconds, rock.t + lead * rock.seconds) };
                sim.step({ ...aimAt(rockAt(weapon === 'rockets' ? ahead : rock)), fire: true });
                all.push(...sim.drain());
            }
            expect([weapon, sim.state.rocks.length]).toEqual([weapon, 0]);
            expect([weapon, all.filter((e) => e.type === 'rock-shattered').length]).toEqual([weapon, 1]);
            expect(sim.state.stats.landed).toBe(0);
        }
    });

    test('a boulder still in the air when the run is decided comes down and costs nothing', () => {
        const { sim } = runUntil('rock');
        // The line falls to something else while the boulder is in the air.
        sim.state.health = 0;
        sim.step({});
        const first = sim.drain();
        expect(first.some((e) => e.type === 'result')).toBe(true);
        expect(sim.state.rocks.length).toBe(1);
        const all = [];
        for (let i = 0; i < 10 * HZ; i++) { sim.step({}); all.push(...sim.drain()); }
        const landed = all.filter((e) => e.type === 'rock-landed');
        expect(landed).toHaveLength(1);
        expect(landed[0].damage).toBe(0);
        expect(all.some((e) => e.type === 'damaged')).toBe(false);
        expect(sim.state.rocks).toHaveLength(0);
    });

    test('THE SAME INPUTS ARE THE SAME BOULDERS: two runs with nobody at the gun throw and land them on the same steps', () => {
        const run = () => {
            const sim = createSim(CONFIG, 'hard');
            const out = [];
            for (let i = 0; i < 150 * HZ; i++) {
                sim.step({});
                for (const e of sim.drain()) if (e.type.startsWith('rock') || e.type.startsWith('throw')) out.push([sim.state.step, e.type, e.id]);
            }
            return out;
        };
        const a = run();
        expect(a.length).toBeGreaterThan(6);
        expect(run()).toEqual(a);
    });

    test('EVERY BOULDER OF A MEDIUM RUN LET LAND IS A REAL COST AND NOT A LOSS BY ITSELF: more than half of the line, and less than the line and one set of repairs', () => {
        // Between a quarter and a half of it when a throw was one boulder.
        // The volley (Steve's QA, 2026-11-25) doubled it on purpose: on
        // Medium the rubble is a second job, and cannot be left to land.
        // It was less than the whole line until Medium's list grew from
        // nine to thirteen (Steve's QA, later the same day: "we need more
        // titans"): each titan throws what it did, and a longer run throws
        // more, 124 in all. The run is longer by as much, and its repairs
        // come back as often, so it is still not a loss by itself to a
        // visitor who calls for them.
        const total = CONFIG.waves.medium.reduce((sum, entry) => sum + throwsOf(entry.kind, MEDIUM, R).length * volleyOf(MEDIUM) * R.damage[entry.kind] * MEDIUM.titanDamage, 0);
        expect(total).toBeGreaterThan(CONFIG.emplacement.health * 0.5);
        expect(total).toBeLessThan(CONFIG.emplacement.health + MEDIUM.calls * CONFIG.radio.repair.amount);
        for (const kind of KINDS) expect(R.damage[kind]).toBeLessThan(CONFIG.titans.kinds[kind].strike);
    });

    test('the visitor is told: a notice of where it comes from, a prompt until one is shot down, and a marker when it is off to a side', () => {
        const { sim, all } = runUntil('rock');
        const said = sentencesFor(all, { titans: sim.state.titans, maxHealth: 100, healthBefore: 100, total: sim.state.total }).map((s) => s.text);
        expect(said).toContain('Rubble incoming straight ahead. Shoot it out of the air.');
        expect(factsOf(sim.state)).toMatchObject({ rocks: 1, shotDown: 0 });
        expect(promptText('rubble')).toMatch(/Shoot it out of the air before it lands\.$/);
        expect(rockText(3.2)).toBe('Rubble 4 s');
        expect(rockText(0.01)).toBe('Rubble 1 s');
        // Off to the right of the frame it has a marker, and in the frame none.
        const hud = { ...CONFIG.hud, barHalf: 46 };
        expect(edgeMarker({ x: 1.4, y: 0.2, ahead: true }, { width: 1280, height: 720 }, hud)).toMatchObject({ side: 'right' });
        expect(edgeMarker({ x: 0.3, y: 0.2, ahead: true }, { width: 1280, height: 720 }, hud)).toBeNull();
        const shot = sentencesFor([{ type: 'rock-shattered', id: 1 }], { titans: [], maxHealth: 100, healthBefore: 100, total: 9 });
        expect(shot.map((s) => s.text)).toEqual(['Rubble shot down.']);
    });
});

describe('A VOLLEY (Steve\'s QA, 2026-11-25: "had the titans throw multiple stones")', () => {
    const titan = walking('walker');
    const from = [20, 70, -450];

    test('Easy throws one, Medium two, and Hard one, whose rubble is already as much as Medium\'s; a level that says nothing throws one', () => {
        expect(volleyOf(CONFIG.difficulty.easy)).toBe(1);
        expect(volleyOf(MEDIUM)).toBe(2);
        expect(volleyOf(CONFIG.difficulty.hard)).toBe(1);
        // Every stone of a run let land, Hard against Medium: within an
        // eighth (a tenth until both lists grew, 2026-11-25: 110 and 124).
        const total = (d) => CONFIG.waves[d].reduce((sum, entry) => sum
            + throwsOf(entry.kind, CONFIG.difficulty[d], R).length * volleyOf(CONFIG.difficulty[d]) * R.damage[entry.kind] * CONFIG.difficulty[d].titanDamage, 0);
        expect(Math.abs(total('hard') - total('medium')) / total('medium')).toBeLessThan(0.125);
        expect(volleyOf({})).toBe(1);
        expect(volleyOf({ volley: 0 })).toBe(1);
        expect(volleyOf({ volley: 2.7 })).toBe(2);
    });

    test('each stone of one is smaller and weaker than a boulder thrown alone, still two rounds for a walker\'s, and costs the line as much', () => {
        const alone = createRock(1, titan, from, 0, CONFIG, MEDIUM);
        const first = createRock(2, titan, from, 0, CONFIG, MEDIUM, { of: 2, nth: 0 });
        expect(first.size).toBeCloseTo(alone.size * R.volley.size, 9);
        expect(first.size).toBeLessThan(alone.size);
        expect(first.hp).toBe(Math.round(R.health * R.volley.health));
        expect(first.hp).toBeLessThan(alone.hp);
        expect(first.damage).toBe(alone.damage);
        expect(Math.ceil(first.hp / CONFIG.gun.damage)).toBe(2);
        const apex = createRock(3, walking('apex'), from, 0, CONFIG, MEDIUM, { of: 2, nth: 1 });
        expect(Math.ceil(apex.hp / CONFIG.gun.damage)).toBeGreaterThanOrEqual(3);
        // And still the size of a house from a walker: something to aim at.
        expect(first.size).toBeGreaterThan(6);
    });

    test('they part in the air: the second flies slower on a higher arc, and lands on the gun\'s other side', () => {
        const first = createRock(1, titan, from, 4, CONFIG, MEDIUM, { of: 2, nth: 0 });
        const second = createRock(2, titan, from, 5, CONFIG, MEDIUM, { of: 2, nth: 1 });
        expect(second.from).toEqual(first.from);
        expect(Math.sign(second.to[0])).toBe(-Math.sign(first.to[0]));
        expect(second.seconds).toBeGreaterThan(first.seconds + 0.5);
        expect(second.peak).toBeGreaterThan(first.peak * 1.3);
        // Half way, they are far enough apart to be two targets: more than
        // the width of both together, seen from the gun.
        const a = arcOf(first, 0.5);
        const b = arcOf(second, first.seconds * 0.5 / second.seconds);
        expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])).toBeGreaterThan(first.size + second.size);
    });

    test('THROUGH THE RULES ON MEDIUM: one throw lets go of two on the same step, from the same hand, and each is a target and a cost of its own', () => {
        const sim = createSim(CONFIG, 'medium');
        const all = [];
        for (let i = 0; i < 120 * HZ && !all.some((e) => e.type === 'rock'); i++) { sim.step({}); all.push(...sim.drain()); }
        const thrown = all.filter((e) => e.type === 'throw');
        const made = all.filter((e) => e.type === 'rock');
        expect(thrown).toHaveLength(1);
        expect(made).toHaveLength(2);
        expect(made[1].from).toEqual(made[0].from);
        expect(sim.state.stats.thrown).toBe(2);
        const [first, second] = sim.state.rocks;
        // About a second apart at the line, and each with seconds to spare.
        expect(second.seconds - first.seconds).toBeGreaterThan(0.5);
        expect(first.seconds).toBeGreaterThan(5);
        // The first shot down: the second flies on, lands, and costs its own.
        const events = [];
        for (let i = 0; i < 3 * HZ && sim.state.rocks.includes(first); i++) {
            sim.step({ ...anglesTo(rockAt(first), CONFIG), fire: true });
            events.push(...sim.drain());
        }
        expect(sim.state.rocks).toEqual([second]);
        for (let i = 0; i < 12 * HZ && sim.state.rocks.length; i++) { sim.step({}); events.push(...sim.drain()); }
        const landed = events.filter((e) => e.type === 'rock-landed');
        expect(landed.map((e) => e.id)).toEqual([second.id]);
        expect(landed[0].damage).toBe(second.damage);
        expect(sim.state.stats).toMatchObject({ thrown: 2, rocks: 1, landed: 1 });
    });
});

describe('as it is drawn, on real three.js', () => {
    let THREE;
    beforeAll(async () => {
        THREE = await loadRealThree();
        globalThis.THREE = THREE;
    });
    afterAll(() => { delete globalThis.THREE; });
    const EYE = { x: 0, y: CONFIG.seat.eyeHeight, z: 0 };
    const V = CONFIG.rubbleView;
    const shownIn = (mesh) => {
        const matrix = new THREE.Matrix4();
        let n = 0;
        for (let i = 0; i < mesh.count; i++) {
            mesh.getMatrixAt(i, matrix);
            if (Math.abs(matrix.elements[0]) + Math.abs(matrix.elements[1]) + Math.abs(matrix.elements[2]) > 1e-9) n += 1;
        }
        return n;
    };
    const rockOf = (t) => ({ ...createRock(1, walking('walker'), [20, 70, -450], 0, CONFIG, MEDIUM), t });

    test('two draw calls: lumps that are lit, burn a little of their own and take the fog, and lights that are added and fade themselves', () => {
        const view = createRubbleView(new THREE.Scene(), CONFIG);
        expect(view.lumps.count).toBe(V.pool);
        expect(view.glows.count).toBe(V.pool);
        expect(view.lumps.material.isMeshLambertMaterial).toBe(true);
        expect(view.lumps.material.fog).toBe(true);
        expect(view.lumps.material.emissive.getHex(THREE.SRGBColorSpace)).toBe(V.ember);
        expect(view.glows.material.blending).toBe(THREE.AdditiveBlending);
        expect(view.glows.material.fog).toBe(false);
        expect(view.glows.material.userData.selfFog).toBe(true);
        expect(shownIn(view.lumps)).toBe(0);
        // The pool holds every boulder a run can have in the air and in a
        // fist at once: each titan out with one in its fist and a volley in
        // the air, on every difficulty.
        for (const level of Object.values(CONFIG.difficulty)) {
            expect(V.pool).toBeGreaterThanOrEqual(level.limit * (1 + volleyOf(level)));
        }
    });

    test('a boulder is drawn where the rules have it, as large as it is, with a light on it that is never too small to find', () => {
        const view = createRubbleView(new THREE.Scene(), CONFIG);
        const rock = rockOf(2);
        view.sync({ rocks: [rock], held: [], lead: 0, time: 10 }, EYE);
        expect(view.state().shown).toBe(1);
        const matrix = new THREE.Matrix4();
        view.lumps.getMatrixAt(0, matrix);
        const at = new THREE.Vector3().setFromMatrixPosition(matrix);
        const want = rockAt(rock);
        expect(at.x).toBeCloseTo(want[0], 4);
        expect(at.y).toBeCloseTo(want[1], 4);
        expect(at.z).toBeCloseTo(want[2], 4);
        expect(new THREE.Vector3().setFromMatrixColumn(matrix, 0).length()).toBeCloseTo(rock.size, 4);
        view.glows.getMatrixAt(0, matrix);
        const wide = new THREE.Vector3().setFromMatrixColumn(matrix, 0).length();
        const far = Math.hypot(want[0], want[1] - EYE.y, want[2]);
        expect(wide).toBeGreaterThanOrEqual(V.glow.minAngle * far - 1e-6);
        expect(wide).toBeGreaterThan(rock.size);
        // Drawn a little ahead of the rules' last step, it has moved on.
        view.sync({ rocks: [rock], held: [], lead: 0.01, time: 10 }, EYE);
        view.lumps.getMatrixAt(0, matrix);
        expect(new THREE.Vector3().setFromMatrixPosition(matrix).z).toBeGreaterThan(at.z);
        // Gone from the rules, gone from the frame.
        view.sync({ rocks: [], held: [], lead: 0, time: 11 }, EYE);
        expect(shownIn(view.lumps)).toBe(0);
        expect(shownIn(view.glows)).toBe(0);
    });

    test('the boulder in a fist grows there, and is not drawn once it is flung', () => {
        const view = createRubbleView(new THREE.Scene(), CONFIG);
        const matrix = new THREE.Matrix4();
        const size = () => { view.lumps.getMatrixAt(0, matrix); return new THREE.Vector3().setFromMatrixColumn(matrix, 0).length(); };
        view.sync({ held: [{ point: [0, 80, -400], size: 9, t: R.windup * 0.3 }] }, EYE);
        const small = size();
        view.sync({ held: [{ point: [0, 80, -400], size: 9, t: R.windup }] }, EYE);
        expect(size()).toBeCloseTo(9, 4);
        expect(small).toBeGreaterThan(0);
        expect(small).toBeLessThan(9);
        view.sync({ held: [{ point: [0, 80, -400], size: 9, t: R.windup + R.fling }] }, EYE);
        expect(shownIn(view.lumps)).toBe(0);
    });

    test('it lays its trail by distance, into the pool it was given: a puff every so many meters, none in a pause, and none without a pool', () => {
        const scene = new THREE.Scene();
        const motes = createMoteView(scene, CONFIG);
        const view = createRubbleView(scene, CONFIG, { motes });
        const rock = rockOf(0);
        const far = Math.hypot(rock.to[0] - rock.from[0], rock.to[2] - rock.from[2]);
        for (let i = 0; i <= Math.ceil(rock.seconds * 60); i++) {
            rock.t = Math.min(rock.seconds, i / 60);
            view.sync({ rocks: [rock], time: i / 60 }, EYE);
        }
        expect(motes.state().emitted).toBe(Math.floor(far / V.trail.every));
        // The same moment again lays nothing more.
        const laid = motes.state().emitted;
        view.sync({ rocks: [rock], time: 99 }, EYE);
        expect(motes.state().emitted).toBe(laid);
        const bare = createRubbleView(new THREE.Scene(), CONFIG);
        expect(() => bare.sync({ rocks: [rockOf(3)], time: 1 }, EYE)).not.toThrow();
        view.clear();
        expect(view.state().shown).toBe(0);
    });
});
