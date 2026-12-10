// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * One run of the game, as rules (www/titan/js/sim.js).
 *
 * The four things the plan asks of this file (PLANNING 15.1): the same
 * inputs give the same event log, frames of any length give the same log,
 * the backlog cap discards, and a win beats a loss. And the two that the
 * gun's own suite hands over because they need titans: a round lands on the
 * bone it was fired at after the leg has moved, and a round at a dead titan
 * does nothing.
 */
import { anglesTo, aimAtBox, marksman, createBot, PLAYERS } from './helpers/titan-bot.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const { aimRay } = await import('../www/titan/js/field.js');
const { shapesOf, distanceToBox, multiplierOf, worldOf, localOf } = await import('../www/titan/js/zones.js');
const { createSim, takeSteps, DIFFICULTIES } = await import('../www/titan/js/sim.js');
const { isLiving, createTitan, hurtTitan, poseOf } = await import('../www/titan/js/titans.js');
const { soleOf, framesOf } = await import('../www/titan/js/rig.js');
const { giveWeapon, strengthAt, flightSteps } = await import('../www/titan/js/gun.js');
const { aimDirection } = await import('../www/titan/js/stage.js');

const HZ = CONFIG.sim.hz;
const DT = 1 / HZ;

function seeded(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const stepFor = (sim, steps, input = {}) => {
    const all = [];
    for (let i = 0; i < steps; i++) {
        sim.step(typeof input === 'function' ? input(sim) : input);
        all.push(...sim.drain());
    }
    return all;
};

/** A Medium run with its first walker walked in, untouched, to `range`. */
function walkedIn(range, difficulty = 'medium') {
    const sim = createSim(CONFIG, difficulty);
    marksman(sim, CONFIG, (s) => s.state.titans.some((t) => t.range < range), { fire: false, seconds: 300 });
    return { sim, titan: sim.state.titans[0] };
}

describe('a run, at its start', () => {
    test('a whole emplacement, a full belt, every call held, and nothing on the plain', () => {
        for (const difficulty of DIFFICULTIES) {
            const sim = createSim(CONFIG, difficulty);
            expect(sim.state).toMatchObject({
                difficulty, step: 0, time: 0, phase: 'running', health: 100, maxHealth: 100,
                titans: [], icons: [], released: 0, felled: 0, total: CONFIG.waves[difficulty].length
            });
            expect(sim.state.gun.belt).toBe(CONFIG.gun.belt);
            expect(sim.state.radio.calls).toBe(CONFIG.difficulty[difficulty].calls);
            expect(sim.drain()).toEqual([]);
        }
        expect(DIFFICULTIES).toEqual(['easy', 'medium', 'hard', 'chaos']);
    });

    test('CHAOS: twenty-seven to come, rockets up from the start, and the ammunition call refused, since they never run out', () => {
        const sim = createSim(CONFIG, 'chaos');
        expect(sim.state).toMatchObject({ difficulty: 'chaos', total: 27 });
        expect(sim.state.gun).toMatchObject({ weapon: 'rockets', shots: Infinity });
        expect(sim.refusals().ammo).toBe('unlimited');
        sim.step({ callAmmo: true });
        expect(sim.drain().find((e) => e.type === 'call')).toMatchObject({ call: 'ammo', ok: false, reason: 'unlimited' });
        expect(sim.state.radio.used.ammo).toBe(0);
        // A rocket goes as soon as the trigger is held.
        sim.step({ fire: true });
        expect(sim.drain().find((e) => e.type === 'fired')).toMatchObject({ weapon: 'rockets' });
        // Elsewhere the call is the same as ever.
        expect(createSim(CONFIG, 'medium').refusals().ammo).toBe('belt-full');
    });

    test('CHAOS, TWO TO A LANE (Steve\'s QA, 2026-11-25): the second follows the first, held back on both feet and never nearer than it may be, and walks on when the first falls', () => {
        const Q = CONFIG.waves.queue;
        const sim = createSim(CONFIG, 'chaos');
        let pair = null;
        for (let i = 0; i < 120 * HZ && !pair; i++) {
            sim.step({});
            sim.drain();
            const living = sim.state.titans.filter(isLiving);
            for (const one of living) {
                const ahead = living.find((other) => other !== one && other.laneId === one.laneId && other.walked > one.walked);
                if (ahead) pair = { front: ahead, back: one };
            }
        }
        expect(pair).not.toBeNull();
        const { front, back } = pair;
        // Released only once the first was well clear of the pit.
        expect(front.walked).toBeGreaterThanOrEqual(Q.clear);
        // Played on until the first is at the line and the second held.
        let held = 0;
        let stepsWhileHeld = 0;
        for (let i = 0; i < 120 * HZ; i++) {
            const before = back.walked;
            sim.step({});
            const events = sim.drain();
            if (!isLiving(back) || !isLiving(front)) break;
            // Never nearer the gun than the hold allows: by range, since
            // each kind's lane is its own length.
            expect(back.range - front.range).toBeGreaterThanOrEqual(Q.behind - 1e-3);
            if (back.state === 'walking' && back.walked === before && back.walked > 0) {
                held += 1;
                // On a whole step, both feet down, and no foot coming down.
                expect(back.walked % back.build.step).toBeCloseTo(0, 6);
                expect(events.some((e) => e.type === 'footfall' && e.id === back.id)).toBe(false);
                if (held === 30) {
                    const frames = sim.frames(back);
                    for (const side of ['L', 'R']) expect([side, soleOf(back.build, frames, side)[1] < 0.6]).toEqual([side, true]);
                }
                if (front.state !== 'walking' && held > 120) {
                    stepsWhileHeld = held;
                    // With the first at the line, the second waits well
                    // back from it and in front of the jets, where it can
                    // be seen and shot.
                    expect(back.range - front.range).toBeGreaterThan(100);
                    expect(back.range).toBeLessThan(CONFIG.world.barricade.range);
                    break;
                }
            }
        }
        expect(stepsWhileHeld).toBeGreaterThan(120);
        // The first falls: the second walks on to the line.
        hurtTitan(front, { amount: Infinity, zone: 'chest', side: null, cause: 'mg', away: 1 }, CONFIG, []);
        const was = back.walked;
        stepFor(sim, 10 * HZ, {});
        expect(back.walked).toBeGreaterThan(was + 40);
        // Every other difficulty keeps one to a lane.
        expect(CONFIG.difficulty.medium.perLane || 1).toBe(1);
    });

    test('HELD BY RANGE, WHATEVER THE TWO KINDS: a walker behind a strider at the line waits no nearer than it may, though their lanes are not the same length', () => {
        const Q = CONFIG.waves.queue;
        const sim = createSim(CONFIG, 'chaos');
        stepFor(sim, 1, {});
        // A strider at the line in the middle lane, and a walker climbing out behind it.
        const front = createTitan(81, { kind: 'strider', lane: 3 }, CONFIG, sim.level, { risen: true });
        front.walked = front.lane.length;
        front.state = 'waiting';
        front.range = Math.hypot(front.lane.to.x, front.lane.to.z);
        const back = createTitan(82, { kind: 'walker', lane: 3 }, CONFIG, sim.level, { risen: true });
        sim.state.titans.push(front, back);
        // Their lanes differ: the same walked is not the same place.
        expect(Math.abs(front.lane.length - back.lane.length)).toBeGreaterThan(5);
        let last = -1;
        for (let i = 0; i < 90 * HZ && back.walked !== last; i++) {
            last = back.walked;
            stepFor(sim, HZ, {});
            expect(back.range - front.range).toBeGreaterThanOrEqual(Q.behind - 1e-3);
        }
        expect(back.walked).toBe(last);
        expect(back.range - front.range).toBeLessThan(Q.behind + back.build.step + 1);
    });

    test('a difficulty nobody defined is Medium, not a crash', () => {
        expect(createSim(CONFIG, 'nightmare').state.difficulty).toBe('medium');
        expect(createSim(CONFIG).state.difficulty).toBe('medium');
    });

    test('the first titan is released two seconds in, a walker down the middle, on every difficulty', () => {
        for (const difficulty of DIFFICULTIES) {
            const sim = createSim(CONFIG, difficulty);
            const before = stepFor(sim, 2 * HZ - 1);
            expect(before).toEqual([]);
            const events = stepFor(sim, 1);
            expect(events).toHaveLength(1);
            expect(events[0]).toMatchObject({ type: 'released', id: 1, kind: 'walker', lane: 3 });
            expect(sim.state.released).toBe(1);
            expect(sim.state.time).toBeCloseTo(2, 12);
        }
    });

    test('the run clock is the step count and nothing else', () => {
        const sim = createSim(CONFIG, 'easy');
        stepFor(sim, 777);
        expect(sim.state.step).toBe(777);
        expect(sim.state.time).toBe(777 * DT);
    });
});

describe('the gun points where the camera does', () => {
    test('the rules\' aim is the stage\'s aim, for any yaw and pitch', () => {
        for (let yaw = -1.2; yaw <= 1.2; yaw += 0.3) {
            for (let pitch = -0.2; pitch <= 1.3; pitch += 0.25) {
                const a = aimRay(yaw, pitch);
                const b = aimDirection(yaw, pitch);
                expect(a[0]).toBeCloseTo(b.x, 14);
                expect(a[1]).toBeCloseTo(b.y, 14);
                expect(a[2]).toBeCloseTo(b.z, 14);
                expect(Math.hypot(...a)).toBeCloseTo(1, 12);
            }
        }
        // Straight ahead is down -Z, a positive yaw is to the right, and a positive pitch is up.
        expect(aimRay(0, 0)).toEqual([0, 0, -1]);
        expect(aimRay(0.5, 0)[0]).toBeGreaterThan(0);
        expect(aimRay(0, 0.5)[1]).toBeGreaterThan(0);
    });

    test('the rules hold the gun inside the seat\'s limits whatever they are handed', () => {
        const sim = createSim(CONFIG, 'medium');
        sim.step({ yaw: 9, pitch: 9 });
        expect(sim.state.aim).toEqual({ yaw: CONFIG.seat.yawLimit, pitch: CONFIG.seat.pitchUp });
        sim.step({ yaw: -9, pitch: -9 });
        expect(sim.state.aim).toEqual({ yaw: -CONFIG.seat.yawLimit, pitch: -CONFIG.seat.pitchDown });
        sim.step({ yaw: 'left', pitch: undefined });
        expect(sim.state.aim).toEqual({ yaw: 0, pitch: 0 });
        expect(() => sim.step()).not.toThrow();
    });
});

describe('THE SAME INPUTS ARE THE SAME RUN', () => {
    /** A scripted player's whole run, as the list of inputs it gave. */
    function record(difficulty, player, seed, seconds) {
        const sim = createSim(CONFIG, difficulty);
        const bot = createBot(PLAYERS[player], seed, CONFIG);
        const inputs = [];
        const log = [];
        while (sim.state.phase === 'running' && sim.state.step < seconds * HZ) {
            const input = bot.input(sim);
            inputs.push(input);
            sim.step(input);
            log.push(...sim.drain());
        }
        return { inputs, log, sim };
    }

    test('a log of inputs replays to the same events, every one, in order', () => {
        for (const [difficulty, player] of [['easy', 'modest'], ['medium', 'competent'], ['hard', 'skilled']]) {
            const first = record(difficulty, player, 4242, 150);
            expect(first.log.length).toBeGreaterThan(500);
            const again = createSim(CONFIG, difficulty);
            const log = [];
            for (const input of first.inputs) {
                again.step(input);
                log.push(...again.drain());
            }
            expect(JSON.stringify(log)).toBe(JSON.stringify(first.log));
            expect(again.state.health).toBe(first.sim.state.health);
            expect(again.state.stats).toEqual(first.sim.state.stats);
            expect(again.state.titans.map((t) => [t.id, t.hp, t.walked, t.state])).toEqual(first.sim.state.titans.map((t) => [t.id, t.hp, t.walked, t.state]));
        }
    });

    test('and a different hand is a different run, so the log is not empty agreement', () => {
        const a = record('medium', 'competent', 1, 120);
        const b = record('medium', 'competent', 2, 120);
        expect(JSON.stringify(a.log)).not.toBe(JSON.stringify(b.log));
    });

    test('there is no chance in the rules: nobody shooting is the same run twice, to the last blow', () => {
        const one = createSim(CONFIG, 'hard');
        const two = createSim(CONFIG, 'hard');
        const a = stepFor(one, 400 * HZ);
        const b = stepFor(two, 400 * HZ);
        expect(one.state.phase).toBe('lost');
        expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    });
});

describe('FRAMES OF ANY LENGTH ARE THE SAME RUN', () => {
    test('a frame earns the steps its length is worth, and carries the rest', () => {
        expect(takeSteps(0, DT, CONFIG)).toEqual({ steps: 1, accumulator: 0 });
        const half = takeSteps(0, DT / 2, CONFIG);
        expect(half.steps).toBe(0);
        expect(takeSteps(half.accumulator, DT / 2, CONFIG).steps).toBe(1);
        // A thirty hertz frame is two steps, a hundred and twenty hertz one is half of one.
        expect(takeSteps(0, 2 * DT + 1e-9, CONFIG).steps).toBe(2);
        let acc = 0;
        let steps = 0;
        for (let i = 0; i < 240; i++) {
            const earned = takeSteps(acc, 1 / 120, CONFIG);
            acc = earned.accumulator;
            steps += earned.steps;
        }
        expect(Math.abs(steps - 120)).toBeLessThanOrEqual(1);
    });

    test('whatever the frames, the steps add up to the time, and the run is the same run', () => {
        const random = seeded(99);
        // The input is a function of the run, so it is the same at step n
        // however the frames fell.
        const input = (sim) => {
            const target = sim.state.titans.find(isLiving);
            const aim = target ? aimAtBox(sim, target, 'thighL', CONFIG) : { yaw: 0, pitch: 0 };
            return { ...aim, fire: Boolean(target) && target.range < 500, callAmmo: sim.state.gun.belt < 40 };
        };
        const steady = createSim(CONFIG, 'medium');
        const steadyLog = stepFor(steady, 90 * HZ, input);

        for (const pace of [1 / 144, 1 / 30, 1 / 24]) {
            const sim = createSim(CONFIG, 'medium');
            const log = [];
            let acc = 0;
            let clock = 0;
            while (sim.state.step < 90 * HZ) {
                // Uneven frames around the pace, none past the cap.
                const delta = pace * (0.5 + random());
                clock += delta;
                const earned = takeSteps(acc, delta, CONFIG);
                acc = earned.accumulator;
                for (let i = 0; i < earned.steps && sim.state.step < 90 * HZ; i++) {
                    sim.step(input(sim));
                    log.push(...sim.drain());
                }
            }
            // No time was lost or made up: the steps are the clock's.
            expect(Math.abs(sim.state.step - clock * HZ)).toBeLessThan(CONFIG.sim.maxSteps + 1);
            expect([pace, JSON.stringify(log) === JSON.stringify(steadyLog)]).toEqual([pace, true]);
        }
    });

    test('THE BACKLOG IS THROWN AWAY, NOT DEFERRED: a tab that was away a minute does not play a minute at once, or later', () => {
        const back = takeSteps(0.004, 60, CONFIG);
        expect(back).toEqual({ steps: CONFIG.sim.maxSteps, accumulator: 0 });
        // The frames after it are ordinary frames.
        expect(takeSteps(back.accumulator, DT, CONFIG).steps).toBe(1);
        expect(CONFIG.sim.maxSteps).toBeGreaterThanOrEqual(3);
        expect(CONFIG.sim.maxSteps).toBeLessThanOrEqual(8);
    });
});

describe('A ROUND IS DECIDED WHEN IT IS FIRED AND LANDS WHEN IT ARRIVES', () => {
    test('a round at the chest: it is in the air for its distance over its speed, and then it hurts', () => {
        const { sim, titan } = walkedIn(300);
        const hp = titan.hp;
        const aim = aimAtBox(sim, titan, 'chest', CONFIG);
        const fired = stepFor(sim, 1, { ...aim, fire: true }).find((e) => e.type === 'fired');
        expect(fired).toMatchObject({ weapon: 'mg', meets: 'titan', id: titan.id, zone: 'chest', reserve: false });
        expect(fired.distance).toBeGreaterThan(270);
        const steps = flightSteps(fired.distance, CONFIG.gun.speed, HZ);
        expect(fired.seconds).toBeCloseTo(steps * DT, 12);
        expect(sim.flying().pending).toHaveLength(1);
        // Nothing yet.
        expect(stepFor(sim, steps - 1, aim).filter((e) => e.type === 'hit')).toHaveLength(0);
        expect(titan.hp).toBe(hp);
        const hit = stepFor(sim, 1, aim).find((e) => e.type === 'hit');
        // The chest takes half as much damage again, and is NOT called a
        // weak point: it is where anybody aims.
        expect(hit).toMatchObject({ id: titan.id, zone: 'chest', weak: false, weapon: 'mg' });
        expect(hit.damage).toBeCloseTo(CONFIG.gun.damage * CONFIG.zones.chest, 9);
        expect(CONFIG.zones.chest).toBeGreaterThan(1);
        expect(titan.hp).toBeCloseTo(hp - hit.damage, 9);
        expect(sim.flying().pending).toHaveLength(0);
        expect(sim.state.stats).toMatchObject({ fired: 1, hits: 1, weak: 0 });
    });

    test('each zone is worth its multiplier, the body is worth one, and A WEAK POINT IS THE HEAD, THE NECK OR A KNEE', () => {
        for (const [box, zone] of [['head', 'head'], ['neck', 'neck'], ['kneeL', 'knee'], ['chest', 'chest'], ['pelvis', 'body'], ['thighR', 'body']]) {
            const { sim, titan } = walkedIn(250);
            const events = stepFor(sim, 30, (s) => ({ ...aimAtBox(s, titan, box, CONFIG), fire: s.state.stats.fired === 0 }));
            const hit = events.find((e) => e.type === 'hit');
            expect([box, hit.zone, hit.weak]).toEqual([box, zone, ['head', 'neck', 'knee'].includes(zone)]);
            expect(hit.damage).toBeCloseTo(CONFIG.gun.damage * multiplierOf(zone, CONFIG.zones), 9);
            // And the end card counts what the reticle marked.
            expect([box, sim.state.stats.weak]).toEqual([box, hit.weak ? 1 : 0]);
        }
    });

    test('IT LANDS ON THE BONE IT WAS FIRED AT, THOUGH THE LEG HAS MOVED', () => {
        const { sim, titan } = walkedIn(420);
        const shapes = shapesOf(titan.build);
        let checked = 0;
        // A swinging foot moves several meters in the half second a round
        // is in the air. Fire at whichever shin is swinging, a dozen times.
        for (let shot = 0; shot < 12; shot++) {
            stepFor(sim, 37, {});
            const swing = sim.placed(titan).planted === 'L' ? 'R' : 'L';
            const name = `shin${swing}`;
            const aim = aimAtBox(sim, titan, name, CONFIG);
            const fired = stepFor(sim, 1, { ...aim, fire: true }).find((e) => e.type === 'fired');
            if (fired.meets !== 'titan' || fired.zone !== 'body') continue;
            // Where the ray met it, now.
            const dir = aimRay(aim.yaw, aim.pitch);
            const met = [sim.eye[0] + dir[0] * fired.distance, sim.eye[1] + dir[1] * fired.distance, sim.eye[2] + dir[2] * fired.distance];
            const shape = shapes.find((s) => s.name === name);
            expect(distanceToBox(met, sim.frames(titan)[name], shape)).toBeLessThan(1e-6);
            const events = stepFor(sim, Math.round(fired.seconds * HZ), {});
            const hit = events.find((e) => e.type === 'hit');
            expect(hit).toMatchObject({ id: titan.id, zone: 'body' });
            // It landed on the surface of that same shin, where the shin now
            // is, and that is not where the round was aimed.
            expect(distanceToBox(hit.point, sim.frames(titan)[name], shape)).toBeLessThan(1e-6);
            const moved = Math.hypot(hit.point[0] - met[0], hit.point[1] - met[1], hit.point[2] - met[2]);
            if (moved > 1) checked += 1;
            // The old place is empty air now, or a different part of it.
            expect(moved).toBeGreaterThan(0.05);
        }
        expect(checked).toBeGreaterThanOrEqual(6);
    });

    test('A ROUND AT A DEAD TITAN DOES NOTHING: it lands on the fall, and is not counted', () => {
        const { sim, titan } = walkedIn(400);
        const aim = aimAtBox(sim, titan, 'chest', CONFIG);
        // A stream of rounds on their way.
        stepFor(sim, 28, { ...aim, fire: true });
        const inAir = sim.flying().pending.length;
        expect(inAir).toBeGreaterThanOrEqual(3);
        const before = { ...sim.state.stats };
        // The next to land kills it.
        titan.hp = 1;
        const events = stepFor(sim, 60, aim);
        const hits = events.filter((e) => e.type === 'hit');
        expect(events.filter((e) => e.type === 'death')).toHaveLength(1);
        expect(hits).toHaveLength(inAir);
        expect(hits[0].damage).toBe(1);
        expect(hits[0].spent).toBeUndefined();
        for (const hit of hits.slice(1)) {
            expect(hit).toMatchObject({ id: titan.id, damage: 0, weak: false, spent: true });
            // It is drawn where the falling body is, not where the titan stood.
            expect(hit.point.every(Number.isFinite)).toBe(true);
        }
        expect(sim.state.stats.hits).toBe(before.hits + 1);
        expect(sim.state.stats.damage).toBe(before.damage + 1);
        expect(sim.state.felled).toBe(1);
        // And a round fired at where it lies meets nothing to score.
        const late = stepFor(sim, 1, { ...aim, fire: true }).find((e) => e.type === 'fired');
        expect(late.meets).not.toBe('titan');
    });

    test('a round into the fog counts, and is worth a fraction (PRD 8.3)', () => {
        const { sim, titan } = walkedIn(640);
        expect(titan.stage).toBe('lights');
        const events = stepFor(sim, 80, (s) => ({ ...aimAtBox(s, titan, 'chest', CONFIG), fire: s.state.stats.fired === 0 }));
        const hit = events.find((e) => e.type === 'hit');
        const far = Math.hypot(hit.point[0], hit.point[2]);
        expect(far).toBeGreaterThan(CONFIG.gun.falloff.to);
        expect(hit.damage).toBeCloseTo(CONFIG.gun.damage * CONFIG.zones.chest * CONFIG.gun.falloff.floor, 9);
        expect(strengthAt(far, CONFIG.gun.falloff)).toBe(CONFIG.gun.falloff.floor);
        expect(titan.hp).toBeLessThan(titan.maxHp);
    });

    test('HOWEVER STEADY THE HAND, A WALKER WALKS OUT OF THE FOG BEFORE IT FALLS', () => {
        // A perfect shot holds the trigger on the first walker's chest from
        // the moment its lights show. This is what the falloff and the
        // walker's health are for: measured, it falls at 344 meters, having
        // emerged at 380. With no falloff it fell at 471, and with the
        // health the rules began with it fell before anybody saw it.
        const sim = createSim(CONFIG, 'medium');
        let fellAt = null;
        while (fellAt === null && sim.state.step < 120 * HZ) {
            const titan = sim.state.titans[0];
            const seen = titan && !titan.fall && titan.stage !== 'hidden';
            sim.step(seen ? { ...aimAtBox(sim, titan, 'chest', CONFIG), fire: true, callAmmo: sim.state.gun.belt === 0 } : {});
            if (sim.drain().some((e) => e.type === 'death')) fellAt = titan.range;
        }
        expect(fellAt).not.toBeNull();
        expect(fellAt).toBeLessThan(CONFIG.stages.emerged - 15);
        // And it is not a slog either: it does not reach the line.
        expect(fellAt).toBeGreaterThan(200);
    });

    test('a round at the plain kicks up the plain, and a round at the sky is gone', () => {
        const sim = createSim(CONFIG, 'medium');
        const down = anglesTo([30, 0, -200], CONFIG);
        const fired = stepFor(sim, 1, { ...down, fire: true }).find((e) => e.type === 'fired');
        expect(fired.meets).toBe('ground');
        const ground = stepFor(sim, 30, down).find((e) => e.type === 'ground');
        expect(ground.point[0]).toBeCloseTo(30, 6);
        expect(ground.point[2]).toBeCloseTo(-200, 6);
        const up = stepFor(sim, 1, { yaw: 0, pitch: 0.7, fire: true }).find((e) => e.type === 'fired');
        expect(up).toMatchObject({ meets: 'sky', distance: CONFIG.gun.reach });
        const rest = stepFor(sim, 120, { yaw: 0, pitch: 0.7 });
        expect(rest.filter((e) => e.type === 'hit' || e.type === 'ground')).toHaveLength(0);
        expect(sim.flying().pending).toHaveLength(0);
        expect(sim.state.stats).toMatchObject({ fired: 2, hits: 0 });
    });

    test('what the reticle is on is there for the asking, for the bar in the HUD', () => {
        const { sim, titan } = walkedIn(300);
        stepFor(sim, 1, aimAtBox(sim, titan, 'head', CONFIG));
        const on = sim.sight();
        expect(on.kind).toBe('titan');
        expect(on.titan).toBe(titan);
        expect(on.shape.zone).toBe('head');
        stepFor(sim, 1, { yaw: 1, pitch: 0.9 });
        expect(sim.sight().kind).toBe('sky');
    });
});

describe('the pickup weapons, through the rules', () => {
    test('a rocket is a thing in the air: slow, and it bursts where it meets something', () => {
        const { sim, titan } = walkedIn(200);
        // Standing still, so it need not be led: fold a knee first.
        titan.knee.L = titan.need - 1;
        stepFor(sim, 40, (s) => ({ ...aimAtBox(s, titan, 'kneeL', CONFIG), fire: s.state.stats.fired === 0 }));
        expect(titan.stagger).not.toBeNull();
        stepFor(sim, 90, {});
        giveWeapon(sim.state.gun, 'rockets', CONFIG, [], { now: true });
        const hp = titan.hp;
        const aim = aimAtBox(sim, titan, 'chest', CONFIG);
        const fired = stepFor(sim, 1, { ...aim, fire: true }).find((e) => e.type === 'fired');
        expect(fired).toMatchObject({ weapon: 'rockets', meets: 'flight' });
        expect(sim.flying().rockets).toHaveLength(1);
        // A round would be there in a fifth of a second. A rocket is not.
        const early = stepFor(sim, 30, aim);
        expect(early.some((e) => e.type === 'hit')).toBe(false);
        expect(titan.hp).toBe(hp);
        const later = stepFor(sim, 80, aim);
        const burst = later.find((e) => e.type === 'burst');
        const hit = later.find((e) => e.type === 'hit');
        expect(burst).toMatchObject({ weapon: 'rockets', radius: CONFIG.weapons.rockets.blast });
        // A blast: all of its damage, whatever it struck, and no multiplier.
        expect(hit).toMatchObject({ id: titan.id, zone: 'chest', weak: false, weapon: 'rockets' });
        expect(hit.damage).toBe(CONFIG.weapons.rockets.damage);
        expect(sim.flying().rockets).toHaveLength(0);
        // About a second and a third to cover what it covered.
        const flown = Math.hypot(burst.point[0], burst.point[1] - sim.eye[1], burst.point[2]);
        expect(flown / CONFIG.weapons.rockets.speed).toBeGreaterThan(1);
    });

    test('a rocket into the plain beside a titan still hurts it, by how near it was, and one into empty plain hurts nothing', () => {
        const { sim, titan } = walkedIn(200);
        titan.knee.L = titan.need - 1;
        stepFor(sim, 40, (s) => ({ ...aimAtBox(s, titan, 'kneeL', CONFIG), fire: s.state.stats.fired === 0 }));
        stepFor(sim, 90, {});
        giveWeapon(sim.state.gun, 'rockets', CONFIG, [], { now: true });
        const place = sim.placed(titan).place;
        const hp = titan.hp;
        // Into the plain between its feet and the gun, ten meters short of a foot.
        const short = anglesTo([place.x + titan.build.hipHalf, 0, place.z + titan.build.footFront + 22], CONFIG);
        const near = stepFor(sim, 200, (s) => ({ ...short, fire: s.state.gun.shots === CONFIG.weapons.rockets.shots }));
        const hit = near.find((e) => e.type === 'hit');
        expect(near.find((e) => e.type === 'burst').point[1]).toBeCloseTo(0, 6);
        expect(hit.damage).toBeGreaterThan(0);
        expect(hit.damage).toBeLessThan(CONFIG.weapons.rockets.damage * 0.8);
        expect(titan.hp).toBeCloseTo(hp - hit.damage, 9);
        // And one a long way off.
        const wide = anglesTo([place.x + 150, 0, place.z], CONFIG);
        const left = sim.state.gun.shots;
        const before = { ...sim.state.stats };
        const far = stepFor(sim, 260, (s) => ({ ...wide, fire: s.state.gun.shots === left }));
        expect(far.filter((e) => e.type === 'burst')).toHaveLength(1);
        expect(far.filter((e) => e.type === 'hit')).toHaveLength(0);
        // Fired, and not a hit: it hurt nothing.
        expect(sim.state.stats.fired).toBe(before.fired + 1);
        expect(sim.state.stats.hits).toBe(before.hits);
        expect(sim.state.stats.weak).toBe(before.weak);
    });

    test('AN UNLED ROCKET STILL FINDS A WALKING TITAN: they walk at the gun, so there is nothing to lead', () => {
        // The plan expected a rocket to have to be led ("a rocket can miss
        // a walking titan"). Measured, it does not: a titan closes on the
        // gun at eight meters a second and hardly crosses the view, and a
        // rocket at a hundred and forty is on it before it has moved off
        // the line. If a lane or a speed ever changes that, this fails, and
        // the weapon is a different weapon.
        for (const [seconds, index, box] of [[20, 0, 'head'], [40, 0, 'head'], [70, 1, 'head'], [80, 1, 'chest'], [95, 2, 'head']]) {
            const sim = createSim(CONFIG, 'medium');
            stepFor(sim, seconds * HZ, {});
            const titan = sim.state.titans[index];
            expect(titan.state).toBe('walking');
            giveWeapon(sim.state.gun, 'rockets', CONFIG, [], { now: true });
            // Aimed once, at where the titan is NOW, and held there.
            const aim = aimAtBox(sim, titan, box, CONFIG);
            const far = titan.range;
            const events = stepFor(sim, 6 * HZ, (s) => ({ ...aim, fire: s.state.gun.shots === CONFIG.weapons.rockets.shots }));
            const hit = events.find((e) => e.type === 'hit');
            expect([seconds, box, hit && hit.id, hit && hit.zone]).toEqual([seconds, box, titan.id, box]);
            expect(hit.damage).toBe(CONFIG.weapons.rockets.damage);
            // It was seconds in the air, and the titan walked on meanwhile.
            expect(far - titan.range).toBeGreaterThan(10);
        }
    });

    test('EACH ROCKET HIT SAYS WHERE ON THE TITAN, for the wound it leaves: the box it struck, and the point on it in its bone\'s own frame', () => {
        const { sim, titan } = walkedIn(200);
        titan.knee.L = titan.need - 1;
        stepFor(sim, 40, (s) => ({ ...aimAtBox(s, titan, 'kneeL', CONFIG), fire: s.state.stats.fired === 0 }));
        stepFor(sim, 90, {});
        giveWeapon(sim.state.gun, 'rockets', CONFIG, [], { now: true });
        const aim = aimAtBox(sim, titan, 'chest', CONFIG);
        stepFor(sim, 1, { ...aim, fire: true });
        // Step by step, so the frames read are the step it burst on.
        let hit = null;
        for (let i = 0; i < 120 && !hit; i++) hit = stepFor(sim, 1, aim).find((e) => e.type === 'hit');
        expect(hit).toMatchObject({ id: titan.id, zone: 'chest', shape: 'chest' });
        const frames = sim.frames(titan);
        const back = worldOf(frames, 'chest', hit.local);
        for (let k = 0; k < 3; k++) expect(back[k]).toBeCloseTo(hit.point[k], 6);
        // On the box's surface: one of its three is at a face.
        const chest = shapesOf(titan.build).find((one) => one.name === 'chest');
        const at = [0, 1, 2].map((k) => Math.abs(Math.abs(hit.local[k] - chest.center[k]) - chest.half[k]));
        expect(Math.min(...at)).toBeLessThan(1e-6);
    });

    test('A KNEE IS NAMED AS THE KNEE, not as the shin it rides on, and the point is on the knee\'s own block', () => {
        const { sim, titan } = walkedIn(200);
        titan.knee.L = titan.need - 1;
        stepFor(sim, 40, (s) => ({ ...aimAtBox(s, titan, 'kneeL', CONFIG), fire: s.state.stats.fired === 0 }));
        stepFor(sim, 90, {});
        expect(titan.stagger).not.toBeNull();
        giveWeapon(sim.state.gun, 'rockets', CONFIG, [], { now: true });
        const aim = aimAtBox(sim, titan, 'kneeR', CONFIG);
        stepFor(sim, 1, { ...aim, fire: true });
        let hit = null;
        for (let i = 0; i < 120 && !hit; i++) hit = stepFor(sim, 1, aim).find((e) => e.type === 'hit');
        expect(hit).toMatchObject({ zone: 'knee', shape: 'kneeR' });
        const knee = shapesOf(titan.build).find((one) => one.name === hit.shape);
        expect(knee.bone).toBe('shinR');
        expect(distanceToBox(worldOf(sim.frames(titan), knee.bone, hit.local), sim.frames(titan)[knee.bone], knee)).toBeLessThan(1e-6);
    });

    test('and one into the plain beside a titan names the nearest box, and the point of it nearest the blast', () => {
        const { sim, titan } = walkedIn(200);
        titan.knee.L = titan.need - 1;
        stepFor(sim, 40, (s) => ({ ...aimAtBox(s, titan, 'kneeL', CONFIG), fire: s.state.stats.fired === 0 }));
        stepFor(sim, 90, {});
        giveWeapon(sim.state.gun, 'rockets', CONFIG, [], { now: true });
        const place = sim.placed(titan).place;
        const short = anglesTo([place.x + titan.build.hipHalf, 0, place.z + titan.build.footFront + 22], CONFIG);
        stepFor(sim, 1, { ...short, fire: true });
        let events = [];
        for (let i = 0; i < 200 && !events.some((e) => e.type === 'hit'); i++) events = stepFor(sim, 1, short);
        const burst = events.find((e) => e.type === 'burst');
        const hit = events.find((e) => e.type === 'hit');
        const frames = sim.frames(titan);
        const shape = shapesOf(titan.build).find((one) => one.name === hit.shape);
        const nearest = worldOf(frames, shape.bone, hit.local);
        // As far from the blast as the box is, and no nearer.
        const far = Math.hypot(nearest[0] - burst.point[0], nearest[1] - burst.point[1], nearest[2] - burst.point[2]);
        expect(far).toBeCloseTo(distanceToBox(burst.point, frames[shape.bone], shape), 6);
        expect(far).toBeGreaterThan(1);
        expect(far).toBeLessThan(CONFIG.weapons.rockets.blast);
    });

    test('A BLAST ROCKS A TITAN (Steve\'s QA, 2026-11-25): back and over, away from it, as it is drawn and as it is scored, and upright again a second later', () => {
        const { sim, titan } = walkedIn(300);
        const R = CONFIG.reel;
        giveWeapon(sim.state.gun, 'rockets', CONFIG, [], { now: true });
        const aim = aimAtBox(sim, titan, 'chest', CONFIG);
        stepFor(sim, 1, { ...aim, fire: true });
        let hit = null;
        for (let i = 0; i < 180 && !hit; i++) hit = stepFor(sim, 1, aim).find((e) => e.type === 'hit');
        expect(hit.damage).toBe(CONFIG.weapons.rockets.damage);
        expect(titan.reel).not.toBeNull();
        // At the top of it: leaning back, and tipped over, by the whole of
        // it, against the same titan at the same moment with no blast.
        stepFor(sim, Math.round(R.up * HZ), {});
        // (The rules step a titan before its rockets fly, so the step it was
        // hit on counted none of it.)
        expect(titan.reel.t).toBeCloseTo(Math.round(R.up * HZ) * DT, 6);
        expect(titan.reel.t).toBeGreaterThanOrEqual(R.up);
        const rocked = sim.placed(titan);
        const plain = poseOf({ ...titan, reel: null }, CONFIG);
        const lean = rocked.pose.chest.x - (plain.pose.chest.x || 0);
        const tip = rocked.pose.chest.z - (plain.pose.chest.z || 0);
        expect(lean).toBeCloseTo(-R.lean, 2);
        expect(Math.abs(tip)).toBeCloseTo(R.tip, 2);
        // Away from the blast: the blast was on one side of its middle, and
        // its head goes to the other.
        const frames = sim.frames(titan);
        const still = framesOf(titan.build, plain.pose, plain.place);
        const side = localOf(still.pelvis, hit.point)[0];
        const moved = localOf(still.pelvis, frames.head.o)[0] - localOf(still.pelvis, still.head.o)[0];
        expect(Math.sign(moved)).toBe(-Math.sign(side));
        // The boxes the rules score lean with it, by meters at the head (its
        // top moves further than its root, where this is measured).
        expect(Math.hypot(frames.head.o[0] - still.head.o[0], frames.head.o[2] - still.head.o[2])).toBeGreaterThan(2);
        // The feet do not move.
        expect(frames.footL.o).toEqual(still.footL.o);
        // And it comes back upright, and forgets the blast.
        stepFor(sim, Math.round((R.back + 0.1) * HZ), {});
        expect(titan.reel).toBeNull();
        // The machine gun does not rock it.
        const mg = createSim(CONFIG, 'medium');
        stepFor(mg, 40 * HZ, {});
        const target = mg.state.titans[0];
        stepFor(mg, 60, (s) => ({ ...aimAtBox(s, target, 'chest', CONFIG), fire: true }));
        expect(target.reel).toBeNull();
    });
});

describe('how a run ends', () => {
    test('nobody shoots: the titans arrive, strike, and the emplacement falls. Every point of it was a blow that was wound up, or a boulder that was let land', () => {
        const sim = createSim(CONFIG, 'medium');
        const events = stepFor(sim, 400 * HZ);
        expect(sim.state.phase).toBe('lost');
        expect(sim.state.health).toBe(0);
        const results = events.filter((e) => e.type === 'result');
        expect(results).toHaveLength(1);
        expect(results[0]).toMatchObject({ result: 'lost', felled: 0, total: CONFIG.waves.medium.length, fired: 0 });
        expect(results[0].time).toBe(sim.state.time);
        // The health it lost is the blows it took and the boulders nobody
        // shot down, and nothing else took any.
        const all = events.filter((e) => e.type === 'damaged');
        const rubble = all.filter((e) => e.cause === 'rubble');
        const landed = events.filter((e) => e.type === 'rock-landed');
        expect(rubble.length).toBeGreaterThan(0);
        expect(rubble).toHaveLength(landed.length);
        rubble.forEach((event, i) => expect(event.amount).toBe(landed[i].damage));
        expect(all.reduce((sum, e) => sum + e.amount, 0)).toBeGreaterThanOrEqual(100);
        expect(all[all.length - 1].health).toBe(0);
        // Every boulder that was thrown either landed or was still in the
        // air when the line fell: none was shot down, since nobody shot.
        expect(sim.state.stats.rocks).toBe(0);
        expect(events.filter((e) => e.type === 'rock')).toHaveLength(sim.state.stats.thrown);
        const damaged = all.filter((e) => e.cause !== 'rubble');
        const strikes = events.filter((e) => e.type === 'strike');
        expect(damaged).toHaveLength(strikes.length);
        // Each blow took exactly what it was worth, and never below nothing.
        damaged.forEach((event, i) => expect(event.amount).toBe(strikes[i].damage));
        let health = 100;
        for (const event of all) {
            health = Math.max(0, health - event.amount);
            expect(event.health).toBeCloseTo(health, 9);
        }
        for (const strike of strikes) {
            const at = events.indexOf(strike);
            expect(events.slice(0, at).some((e) => e.type === 'windup' && e.id === strike.id)).toBe(true);
        }
        // The first blow is not until a titan has walked the whole plain.
        const firstBlow = events.indexOf(strikes[0]);
        expect(events.slice(0, firstBlow).some((e) => e.type === 'arrived')).toBe(true);
    });

    test('a decided run stays decided: the clock stops, nothing more is released or struck, and only the fallen go on falling', () => {
        const sim = createSim(CONFIG, 'medium');
        stepFor(sim, 400 * HZ);
        expect(sim.state.phase).toBe('lost');
        const frozen = { step: sim.state.step, time: sim.state.time, health: sim.state.health, released: sim.state.released };
        const walked = sim.state.titans.map((t) => t.walked);
        const after = stepFor(sim, 20 * HZ, { fire: true, callRepair: true, callAmmo: true, callAir: true });
        expect(after.filter((e) => e.type !== 'gone')).toEqual([]);
        expect({ step: sim.state.step, time: sim.state.time, health: sim.state.health, released: sim.state.released }).toEqual(frozen);
        expect(sim.state.titans.map((t) => t.walked)).toEqual(walked);
        expect(sim.state.stats.fired).toBe(0);
    });

    test('every titan felled is a win, with the count, the time and the shooting on the result', () => {
        const sim = createSim(CONFIG, 'easy');
        const events = marksman(sim, CONFIG, null, { box: 'head', seconds: 600 });
        expect(sim.state.phase).toBe('won');
        const result = events.find((e) => e.type === 'result');
        expect(result).toMatchObject({ result: 'won', felled: 5, total: 5 });
        expect(result.time).toBe(sim.state.time);
        expect(result.fired).toBe(sim.state.stats.fired);
        expect(result.hits).toBeLessThanOrEqual(result.fired);
        expect(result.weak).toBeLessThanOrEqual(result.hits);
        expect(sim.state.felled).toBe(5);
        expect(sim.state.released).toBe(5);
        expect(events.filter((e) => e.type === 'death')).toHaveLength(5);
        expect(events.filter((e) => e.type === 'released').map((e) => e.kind)).toEqual(CONFIG.waves.easy.map((e) => e.kind));
        // The last to fall was the apex, and it is still coming down.
        const deaths = events.filter((e) => e.type === 'death');
        expect(deaths[deaths.length - 1].kind).toBe('apex');
        expect(sim.state.titans.some((t) => t.fall && !t.gone)).toBe(true);
        // IT COMES DOWN, AND STAYS DOWN (TASKS T9b): what fell in a won run
        // lies where it fell for the ending, and is never taken away.
        const falling = stepFor(sim, 30 * HZ);
        expect(falling.filter((e) => e.type === 'gone')).toHaveLength(0);
        expect(sim.state.titans.length).toBeGreaterThanOrEqual(1);
        for (const titan of sim.state.titans) {
            expect(titan.fall.t).toBeGreaterThan(titan.fall.seconds);
            expect(titan.gone).toBe(false);
        }
    });

    test('A FALLEN TITAN IS GONE TO THE RULES AT ONCE: the next comes a breath after it dies, while it is still coming down', () => {
        const sim = createSim(CONFIG, 'easy');
        let diedAt = null;
        let nextAt = null;
        let stillFalling = null;
        marksman(sim, CONFIG, (s, events) => {
            for (const event of events) {
                if (event.type === 'death' && diedAt === null) diedAt = s.state.time;
                if (event.type === 'released' && event.id === 2) {
                    nextAt = s.state.time;
                    stillFalling = s.state.titans.some((t) => t.id === 1 && t.fall && !t.gone);
                }
            }
            return nextAt !== null;
        }, { box: 'head', seconds: 200 });
        // Well inside the second titan's own long gap.
        expect(diedAt).toBeLessThan(CONFIG.waves.easy[1].gap);
        expect(nextAt - diedAt).toBeCloseTo(CONFIG.waves.breath, 1);
        expect(stillFalling).toBe(true);
        expect(CONFIG.fall.seconds + CONFIG.fall.lie).toBeGreaterThan(CONFIG.waves.breath);
    });

    /** An Easy run played to its last titan, the apex, alive and alone. */
    function lastTitan() {
        const sim = createSim(CONFIG, 'easy');
        marksman(sim, CONFIG, (s) => s.state.released === s.state.total && s.state.titans.filter(isLiving).length === 1
            && s.state.titans.find(isLiving).range < 300, { box: 'chest', seconds: 600 });
        const titan = sim.state.titans.find(isLiving);
        expect(titan.kind).toBe('apex');
        expect(sim.state.phase).toBe('running');
        return { sim, titan };
    }

    test('A WIN BEATS A LOSS IN THE SAME STEP (PRD 13.3)', () => {
        const { sim, titan } = lastTitan();
        // Let what is in the air land, then put one round on its way.
        stepFor(sim, 60, aimAtBox(sim, titan, 'chest', CONFIG));
        const aim = aimAtBox(sim, titan, 'chest', CONFIG);
        const fired = stepFor(sim, 1, { ...aim, fire: true }).find((e) => e.type === 'fired');
        expect(fired.meets).toBe('titan');
        const steps = Math.round(fired.seconds * HZ);
        stepFor(sim, steps - 1, aim);
        expect(sim.state.phase).toBe('running');
        // The step it lands on, the emplacement has nothing left and the
        // last titan has one point.
        titan.hp = 1;
        sim.state.health = 0;
        const events = stepFor(sim, 1, aim);
        expect(events.some((e) => e.type === 'death')).toBe(true);
        expect(events.find((e) => e.type === 'result')).toMatchObject({ result: 'won' });
        expect(sim.state.phase).toBe('won');
    });

    test('and with the last titan still standing, nothing left is a loss', () => {
        const { sim, titan } = lastTitan();
        stepFor(sim, 60, {});
        sim.state.health = 0;
        const events = stepFor(sim, 1, {});
        expect(isLiving(titan)).toBe(true);
        expect(events.find((e) => e.type === 'result')).toMatchObject({ result: 'lost', felled: 4, total: 5 });
    });

    test('a titan still falling is felled: the run is won the moment the last one dies, not when it is gone', () => {
        const { sim, titan } = lastTitan();
        titan.hp = 1;
        const events = marksman(sim, CONFIG, null, { box: 'chest', seconds: 30 });
        const died = events.findIndex((e) => e.type === 'death');
        const won = events.findIndex((e) => e.type === 'result');
        expect(died).toBeGreaterThan(-1);
        expect(won).toBeGreaterThan(died);
        expect(events.slice(died, won).some((e) => e.type === 'gone' && e.id === titan.id)).toBe(false);
    });
});
