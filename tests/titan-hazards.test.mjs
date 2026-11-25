// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The jets and fuel trucks on the field that a visitor can set off
 * (www/titan/js/hazards.js, their place in sim.js, and hazardview.js).
 *
 * Steve's QA, 2026-11-25: "What if we made the objects on the runway
 * interactable/explodable if the user shoots them? ... If the user shoots
 * unexploded jets/fuel trucks a few times, they should explode and cause
 * damage to any nearby titans."
 *
 * WHAT IS HELD HERE. Which things can go up, and that each is a target from
 * the seat where it is drawn. That a few rounds set one off, and a rocket or
 * the lance at once. That its blast hurts the titans it reaches, and takes a
 * leg as a knee. That one trodden flat first is gone. That one going up
 * sets its neighbors burning and no more, and an air strike's set off in
 * turn, never three in a second. That the rules flatten
 * exactly what the page used to. And that the view burns what the rules
 * say is burning, on the run's clock.
 */
import { loadRealThree } from './helpers/real-three.mjs';
import { anglesTo } from './helpers/titan-bot.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const H = await import('../www/titan/js/hazards.js');
const { createLandmarks, flattenSpots, stepOn } = await import('../www/titan/js/landmarks.js');
const { createSim } = await import('../www/titan/js/sim.js');
const { createTitan } = await import('../www/titan/js/titans.js');
const { walkedAtRange, lanePoint } = await import('../www/titan/js/field.js');
const { laneOf } = await import('../www/titan/js/titans.js');
const { giveWeapon } = await import('../www/titan/js/gun.js');
const { markerFor } = await import('../www/titan/js/radio.js');
const { blastText, blastTold, sentencesFor, hazardName } = await import('../www/titan/js/hud.js');
const { createHazardView, dueBy, wreckStrength, flameSpot, sizeOf, goesUpBig } = await import('../www/titan/js/hazardview.js');

const HZ = CONFIG.sim.hz;
const DT = 1 / HZ;
const EYE = [0, CONFIG.seat.eyeHeight, 0];
const SPOTS = flattenSpots(CONFIG);
const fresh = () => H.createHazards(SPOTS, CONFIG);
const toward = (to, from = EYE) => {
    const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
    const n = Math.hypot(...d);
    return d.map((v) => v / n);
};
const stepFor = (sim, steps, input = {}) => {
    const all = [];
    for (let i = 0; i < steps; i++) {
        sim.step(typeof input === 'function' ? input(sim) : input);
        all.push(...sim.drain());
    }
    return all;
};
/** A Medium run a step old, with its hazards. */
const started = () => {
    const sim = createSim(CONFIG, 'medium');
    sim.step({});
    sim.drain();
    return sim;
};
const find = (sim, kind, index) => sim.state.hazards.list.find((h) => h.kind === kind && h.index === index);
/** Where a visitor aims at one: its middle, or a tank's upper part, which
 *  is what shows over the jets from the seat. */
const aimOf = (h) => {
    if (h.kind !== 'tank') return H.centerOf(h, CONFIG);
    return [h.x, (CONFIG.world.tank.height + CONFIG.world.tank.cap) * 0.85, h.z];
};
/** The barricade's middle airliner, which lane 3 walks through. */
const MIDDLE = SPOTS.airliners.findIndex((spot) => spot.x === 0);

describe('which things can go up', () => {
    test('every airliner of the barricade, every truck out on the field the gun can turn to, and every fuel tank; none of the three trucks parked on the berm beside the gun', () => {
        const hazards = fresh();
        const airliners = hazards.list.filter((h) => h.kind === 'airliner');
        const trucks = hazards.list.filter((h) => h.kind === 'truck');
        const tanks = hazards.list.filter((h) => h.kind === 'tank');
        // The farm's four and, since Steve's QA of 2026-11-25, five past the jets.
        expect(tanks).toHaveLength(SPOTS.tanks.length);
        expect(tanks).toHaveLength(9);
        expect(airliners).toHaveLength(SPOTS.airliners.length);
        expect(airliners).toHaveLength(7);
        // The berm's three are left out for being on the line, whatever
        // the traverse says: by the spots alone, before the gun is asked.
        const spotted = H.hazardSpots(SPOTS);
        expect(spotted.filter((h) => h.kind === 'truck')).toHaveLength(SPOTS.trucks.filter((t) => t.y === undefined).length);
        expect(spotted.some((h) => h.kind === 'truck' && SPOTS.trucks[h.index].y !== undefined)).toBe(false);
        expect(H.hazardSpots({ trucks: [{ x: 0, z: -200, y: 11.4 }, { x: 0, z: -220 }] }).map((h) => h.index)).toEqual([1]);
        // The one on the apron past the gun's traverse could never be shot.
        const field = SPOTS.trucks.filter((t) => t.y === undefined);
        const out = field.filter((t) => !H.withinTraverse(t, CONFIG));
        expect(out).toHaveLength(1);
        expect(Math.abs(Math.atan2(out[0].x, -out[0].z))).toBeGreaterThan(CONFIG.seat.yawLimit);
        expect(trucks).toHaveLength(field.length - out.length);
        // Seven, and six more beside the lanes since Steve's QA of 2026-11-25.
        expect(trucks).toHaveLength(13);
        // The index is the world's own, so the rules and the view name the same one.
        for (const h of hazards.list) {
            const spot = SPOTS[`${h.kind}s`][h.index];
            expect([h.x, h.z]).toEqual([spot.x, spot.z]);
        }
        // None is on the line: every one is well out on the field.
        for (const h of hazards.list) expect(Math.hypot(h.x, h.z)).toBeGreaterThan(150);
        expect(new Set(hazards.list.map((h) => h.id)).size).toBe(hazards.list.length);
        expect(hazards.list.every((h) => h.state === 'standing' && h.hp === h.maxHp && h.fuse === null)).toBe(true);
    });

    test('rules that import nothing, and a view that decides nothing', async () => {
        const { readFile } = await import('node:fs/promises');
        const rules = await readFile(new URL('../www/titan/js/hazards.js', import.meta.url), 'utf8');
        expect(rules).not.toMatch(/^\s*import\s/m);
        expect(rules).not.toMatch(/\bTHREE\.|Math\.random|Date\.now|performance\./);
        const view = await readFile(new URL('../www/titan/js/hazardview.js', import.meta.url), 'utf8');
        expect(view).not.toMatch(/from '\.\/(hazards|sim|titans)\.min\.js'/);
        expect(view).not.toMatch(/Math\.random|Date\.now/);
    });
});

describe('to a round', () => {
    test('FROM THE SEAT EVERY ONE IS A TARGET: the reticle on it (on a tank, high up) is on it, within the gun\'s reach, in front of the ground behind it', () => {
        const hazards = fresh();
        for (const h of hazards.list) {
            const middle = aimOf(h);
            // And the gun turns that far: within its traverse and its tilt.
            const at = anglesTo(middle, CONFIG);
            expect(Math.abs(at.yaw)).toBeLessThanOrEqual(CONFIG.seat.yawLimit);
            expect(-at.pitch).toBeLessThanOrEqual(CONFIG.seat.pitchDown);
            // Somewhere across its width, as the seat sees it: the farm's
            // tanks stand in a cluster, and one is partly behind another.
            const wide = h.kind === 'tank' ? CONFIG.world.tank.across : 0;
            const bearing = Math.atan2(h.x, -h.z);
            const across = [Math.cos(bearing), Math.sin(bearing)];
            const met = [0, -0.4, 0.4]
                .map((share) => H.firstHazard(EYE, toward([middle[0] + share * wide * across[0], middle[1], middle[2] + share * wide * across[1]]), hazards, CONFIG))
                .find((one) => one && one.hazard.id === h.id);
            // The farm's back tank is wholly behind two of the others,
            // until they go up (below).
            if (h.kind === 'tank' && h.index === 3) {
                expect(met).toBeUndefined();
                continue;
            }
            expect([h.kind, h.index, Boolean(met)]).toEqual([h.kind, h.index, true]);
            expect(met.t).toBeLessThan(CONFIG.gun.reach);
            expect(met.t).toBeLessThan(Math.hypot(middle[0] - EYE[0], middle[1] - EYE[1], middle[2] - EYE[2]) + wide);
        }
    });

    test('THE FARM\'S BACK TANK IS BEHIND TWO OTHERS, and is a target once they have gone up', () => {
        const hazards = fresh();
        const farm = hazards.list.filter((h) => h.kind === 'tank' && h.index < 4);
        const back = farm.find((h) => h.index === 3);
        const at = aimOf(back);
        const before = H.firstHazard(EYE, toward(at), hazards, CONFIG);
        expect(before.hazard.kind).toBe('tank');
        expect(before.hazard.index).not.toBe(3);
        for (const h of farm.filter((one) => one !== back)) H.blowUp(hazards, h);
        expect(H.firstHazard(EYE, toward(at), hazards, CONFIG).hazard).toBe(back);
    });

    test('PAST THE JETS, A TANK SHOWS OVER THEM (Steve\'s QA, 2026-11-25): the top of every one is seen from the seat across its whole width, clear of every tail fin', () => {
        const hazards = fresh();
        const jets = { list: hazards.list.filter((h) => h.kind === 'airliner') };
        const k = CONFIG.world.tank;
        const past = hazards.list.filter((h) => h.kind === 'tank' && Math.hypot(h.x, h.z) > CONFIG.world.barricade.range);
        expect(past).toHaveLength(5);
        for (const h of past) {
            for (const across of [-0.4, -0.2, 0, 0.2, 0.4]) {
                const top = [h.x + across * k.across, (k.height + k.cap) * 0.85, h.z];
                const far = Math.hypot(top[0] - EYE[0], top[1] - EYE[1], top[2] - EYE[2]);
                const met = H.firstHazard(EYE, toward(top), jets, CONFIG);
                expect([h.index, across, Boolean(met && met.t < far)]).toEqual([h.index, across, false]);
            }
        }
        // And a truck there would not be: its roof is under the jets' line.
        const t = CONFIG.world.truck;
        for (const h of past) {
            const roof = [h.x, t.height, h.z];
            const met = H.firstHazard(EYE, toward(roof), jets, CONFIG);
            expect([h.index, Boolean(met)]).toEqual([h.index, Math.abs(Math.atan2(h.x, -h.z)) < 36 * Math.PI / 180]);
        }
    });

    test('EVERY ONE IS A TRAP SOME TITAN WALKS PAST: a lane runs within its blast of it', () => {
        const hazards = fresh();
        const lanes = CONFIG.lanes.map((lane) => laneOf('walker', lane.id, CONFIG));
        const nearest = (h) => Math.min(...lanes.map((lane) => {
            let least = Infinity;
            for (let walked = 0; walked <= lane.length; walked += 2) {
                const p = lanePoint(lane, walked);
                least = Math.min(least, Math.hypot(p.x - h.x, p.z - h.z));
            }
            return least;
        }));
        // The fuel farm and the truck on the apron beside it stand off every
        // lane: they are there to be shot, not used. Every other one is.
        const offLane = (one) => (one.kind === 'tank' && one.index < 4) || (one.kind === 'truck' && one.index === 6);
        expect(hazards.list.filter(offLane)).toHaveLength(5);
        for (const h of hazards.list.filter((one) => !offLane(one))) {
            expect([h.kind, h.index, nearest(h) < CONFIG.hazards[h.kind].radius]).toEqual([h.kind, h.index, true]);
        }
    });

    test('a little larger than it is drawn, and no larger than that: over its roof is a miss', () => {
        const a = CONFIG.world.airliner;
        const t = CONFIG.world.truck;
        const [body, wing, fin] = H.boxesOf('airliner', CONFIG);
        expect(body.half[0] * 2).toBeGreaterThan(a.length);
        expect(body.half[0] * 2).toBeLessThan(a.length * 1.25);
        expect(wing.half[2] * 2).toBeGreaterThan(a.wing);
        expect(fin.center[1] + fin.half[1]).toBeGreaterThan(a.belly + a.body + a.fin - 1.7);
        const [truck] = H.boxesOf('truck', CONFIG);
        expect(truck.half[0] * 2).toBeGreaterThan(t.length);
        expect(truck.center[1] + truck.half[1]).toBeGreaterThan(t.height);
        // A ray five meters over a truck's roof misses it.
        const hazards = fresh();
        const one = hazards.list.find((h) => h.kind === 'truck');
        const over = [one.x, truck.center[1] + truck.half[1] + 5, one.z];
        const ray = toward(over);
        expect(H.rayHazard(EYE, ray, one, CONFIG)).toBeNull();
    });

    test('TURNED AS IT STANDS, the way the view turns it (real three.js): along a truck\'s length is a hit, as far across it is not', async () => {
        const THREE = await loadRealThree();
        const hazards = fresh();
        const truck = hazards.list.find((h) => h.kind === 'truck' && Math.abs(Math.sin(h.turn)) > 0.9);
        expect(truck).toBeDefined();
        // Where the view would draw a point of it (landmarkview.js placed()).
        const object = new THREE.Object3D();
        object.position.set(truck.x, 0, truck.z);
        object.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), truck.turn);
        object.updateMatrixWorld(true);
        const along = object.localToWorld(new THREE.Vector3(5, 2, 0));
        const across = object.localToWorld(new THREE.Vector3(0, 2, 5));
        expect(H.rayHazard(EYE, toward([along.x, along.y, along.z]), truck, CONFIG)).not.toBeNull();
        expect(H.rayHazard(EYE, toward([across.x, across.y, across.z]), truck, CONFIG)).toBeNull();
        // And how far a point is from it: nothing inside, the gap outside.
        expect(H.distanceToHazard([along.x, along.y, along.z], truck, CONFIG)).toBe(0);
        const out = object.localToWorld(new THREE.Vector3(0, 2, 12));
        const half = H.boxesOf('truck', CONFIG)[0].half[2];
        expect(H.distanceToHazard([out.x, out.y, out.z], truck, CONFIG)).toBeCloseTo(12 - half, 6);
    });

    test('a few rounds: eight for an airliner, five for a truck, and one rocket or lance shot for either; the first hit sets it burning', () => {
        expect(Math.ceil(CONFIG.hazards.airliner.health / CONFIG.gun.damage)).toBe(8);
        expect(Math.ceil(CONFIG.hazards.truck.health / CONFIG.gun.damage)).toBe(5);
        for (const kind of H.HAZARD_KINDS) {
            expect(CONFIG.weapons.rockets.damage).toBeGreaterThanOrEqual(CONFIG.hazards[kind].health);
            expect(CONFIG.weapons.lance.damage).toBeGreaterThanOrEqual(CONFIG.hazards[kind].health);
        }
        const hazards = fresh();
        const truck = hazards.list.find((h) => h.kind === 'truck');
        expect(H.hurtHazard(hazards, truck, 10)).toEqual({ dealt: 10, lit: true, blown: false });
        expect(truck.state).toBe('burning');
        expect(H.hurtHazard(hazards, truck, 10)).toEqual({ dealt: 10, lit: false, blown: false });
        expect(H.hurtHazard(hazards, truck, 100)).toEqual({ dealt: 30, lit: false, blown: true });
        expect(truck).toMatchObject({ state: 'blown', hp: 0 });
        expect(hazards.blown).toBe(1);
        // Gone up, it is no longer anything to a round.
        expect(H.hurtHazard(hazards, truck, 10)).toEqual({ dealt: 0, lit: false, blown: false });
        expect(H.firstHazard(EYE, toward(H.centerOf(truck, CONFIG)), { list: [truck] }, CONFIG)).toBeNull();
    });
});

describe('ONE THAT GOES UP SETS ITS NEIGHBORS BURNING (Steve\'s QA, 2026-11-25: one jet shot set off the whole row)', () => {
    test('the middle airliner scorches its neighbors, nearest first, each one round from going up, and none further than its spread', () => {
        const hazards = fresh();
        const middle = hazards.list.find((h) => h.kind === 'airliner' && h.index === MIDDLE);
        H.blowUp(hazards, middle);
        const scorched = H.scorchNear(hazards, middle, CONFIG);
        const reach = CONFIG.hazards.airliner.spread;
        const near = scorched.map((one) => one.hazard);
        expect(near.length).toBeGreaterThanOrEqual(2);
        for (const one of scorched) {
            expect(Math.hypot(one.hazard.x - middle.x, one.hazard.z - middle.z)).toBeLessThanOrEqual(reach);
            expect(one.hazard).toMatchObject({ state: 'burning', hp: CONFIG.hazards.scorch, fuse: null });
            expect(one).toMatchObject({ lit: true, dealt: one.hazard.maxHp - CONFIG.hazards.scorch });
        }
        for (const one of hazards.list.filter((h) => h !== middle && !near.includes(h))) {
            expect(Math.hypot(one.x - middle.x, one.z - middle.z)).toBeGreaterThan(reach);
            expect(one.state).toBe('standing');
        }
        const far = near.map((one) => Math.hypot(one.x - middle.x, one.z - middle.z));
        expect(far).toEqual([...far].sort((a, b) => a - b));
        // NOTHING ELSE WENT UP: one shot is one jet.
        expect(hazards.blown).toBe(1);
        // One round each, and no more.
        expect(CONFIG.hazards.scorch).toBeLessThanOrEqual(CONFIG.gun.damage);
        expect(CONFIG.hazards.scorch).toBeGreaterThan(0);
    });

    test('one already burning is not caught again, one lower still keeps what it has, and one put out under a foot is passed by', () => {
        const hazards = fresh();
        const middle = hazards.list.find((h) => h.kind === 'airliner' && h.index === MIDDLE);
        const left = hazards.list.find((h) => h.kind === 'airliner' && h.index === MIDDLE - 1);
        const right = hazards.list.find((h) => h.kind === 'airliner' && h.index === MIDDLE + 1);
        expect(H.crush(hazards, { kind: 'airliner', index: MIDDLE + 1 })).toBe(right);
        expect(H.isLive(right)).toBe(false);
        expect(hazards.crushed).toBe(1);
        expect(H.crush(hazards, { kind: 'airliner', index: MIDDLE + 1 })).toBeNull();
        expect(H.crush(hazards, { kind: 'mast', index: 0 })).toBeNull();
        H.hurtHazard(hazards, left, left.maxHp - 4);
        H.blowUp(hazards, middle);
        const scorched = H.scorchNear(hazards, middle, CONFIG);
        expect(scorched.map((one) => one.hazard)).not.toContain(right);
        expect(scorched.find((one) => one.hazard === left)).toMatchObject({ lit: false, dealt: 0 });
        expect(left.hp).toBe(4);
        expect(right.state).toBe('crushed');
    });

    test('AN AIR STRIKE\'S FUSES TAKE TURNS: the whole barricade lit at once goes up one after another, a fuse apart, never three in one second', () => {
        const hazards = fresh();
        const line = hazards.list.filter((h) => h.kind === 'airliner');
        H.lightFuses(hazards, line, CONFIG, CONFIG.hazards.afterStrike);
        // Lit again, nothing changes.
        const fuses = line.map((one) => one.fuse);
        H.lightFuses(hazards, line, CONFIG, CONFIG.hazards.afterStrike);
        expect(line.map((one) => one.fuse)).toEqual(fuses);
        const times = [];
        for (let i = 0; i < 20 * HZ; i++) {
            for (const one of H.stepFuses(hazards, DT)) {
                H.blowUp(hazards, one);
                times.push(hazards.clock);
            }
        }
        expect(line.every((h) => h.state === 'blown')).toBe(true);
        expect(times[0]).toBeCloseTo(CONFIG.hazards.afterStrike, 1);
        for (let i = 1; i < times.length; i++) expect(times[i] - times[i - 1]).toBeGreaterThanOrEqual(CONFIG.hazards.fuse - DT / 2);
        for (const t of times) expect(times.filter((u) => u >= t && u < t + 1).length).toBeLessThanOrEqual(3);
        // Every fuse is lit at least a fuse after the blast that lit it,
        // which is why a queue of them is enough.
        expect(CONFIG.hazards.afterStrike).toBeGreaterThanOrEqual(CONFIG.hazards.fuse);
        // And one crushed while its fuse burned does not go up.
        const again = fresh();
        const two = again.list.filter((h) => h.kind === 'airliner').slice(0, 2);
        H.lightFuses(again, two, CONFIG, CONFIG.hazards.afterStrike);
        H.crush(again, { kind: 'airliner', index: two[1].index });
        const gone = [];
        for (let i = 0; i < 5 * HZ; i++) {
            for (const one of H.stepFuses(again, DT)) if (H.blowUp(again, one)) gone.push(one);
        }
        expect(gone).toEqual([two[0]]);
    });
});

describe('through the rules', () => {
    test('FIVE ROUNDS SET A TRUCK OFF: each a hit, the first catching it alight, and then it is gone from the field', () => {
        const sim = started();
        const truck = sim.state.hazards.list.find((h) => h.kind === 'truck');
        const aim = anglesTo(H.centerOf(truck, CONFIG), CONFIG);
        const events = [];
        for (let i = 0; i < 3 * HZ && truck.state !== 'blown'; i++) {
            sim.step({ ...aim, fire: true });
            events.push(...sim.drain());
        }
        const hits = events.filter((e) => e.type === 'hazard-hit');
        expect(hits).toHaveLength(5);
        expect(hits.map((e) => e.lit)).toEqual([true, false, false, false, false]);
        expect(hits.every((e) => e.weapon === 'mg' && e.id === truck.id && e.damage === CONFIG.gun.damage)).toBe(true);
        const blown = events.filter((e) => e.type === 'hazard-blown');
        expect(blown).toHaveLength(1);
        expect(blown[0]).toMatchObject({ id: truck.id, kind: 'truck', index: truck.index, radius: CONFIG.hazards.truck.radius, hurt: [], cause: 'mg' });
        expect(sim.state.stats.blown).toBe(1);
        expect(sim.state.stats.hits).toBeGreaterThanOrEqual(5);
        // What is left of it lies there, and no foot will flatten it again.
        expect(sim.state.marks.trucks[truck.index].down).toBe(true);
        // A round at where it stood meets the ground behind it now.
        const after = stepFor(sim, 12, { ...aim, fire: true }).filter((e) => e.type === 'fired');
        expect(after.length).toBeGreaterThan(0);
        for (const shot of after) expect(shot.meets).not.toBe('hazard');
    });

    test('A BLAST HURTS THE TITANS IT REACHES, BY THE LEG, AS A KNEE: a titan near enough goes down onto it', () => {
        const sim = started();
        // A walker in the middle lane, held a little beyond the middle
        // airliner, its knee nearly ready to give.
        const titan = createTitan(91, { kind: 'walker', lane: 3 }, CONFIG, sim.level, { risen: true });
        titan.walked = walkedAtRange(titan.lane, 360);
        titan.speed = 0;
        titan.knee.L = titan.knee.R = titan.need - 1;
        sim.state.titans.push(titan);
        const airliner = find(sim, 'airliner', MIDDLE);
        const hp = titan.hp;
        const aim = anglesTo(H.centerOf(airliner, CONFIG), CONFIG);
        const events = stepFor(sim, 2 * HZ, (s) => ({ ...aim, fire: airliner.state !== 'blown' }));
        const blown = events.find((e) => e.type === 'hazard-blown' && e.id === airliner.id);
        expect(blown.hurt).toEqual([titan.id]);
        expect(titan.hp).toBeLessThan(hp);
        expect(hp - titan.hp).toBeLessThan(CONFIG.hazards.airliner.damage);
        // It reached a leg, so it was a knee hit, and the knee gave.
        expect(events.some((e) => e.type === 'stagger' && e.id === titan.id)).toBe(true);
    });

    test('a titan out of its reach is not hurt, and nothing on the field is hurt by the gun\'s own line', () => {
        const sim = started();
        const titan = createTitan(92, { kind: 'walker', lane: 3 }, CONFIG, sim.level, { risen: true });
        titan.walked = walkedAtRange(titan.lane, 520);
        titan.speed = 0;
        sim.state.titans.push(titan);
        const hp = titan.hp;
        const airliner = find(sim, 'airliner', MIDDLE);
        const aim = anglesTo(H.centerOf(airliner, CONFIG), CONFIG);
        const events = stepFor(sim, 2 * HZ, (s) => ({ ...aim, fire: airliner.state !== 'blown' }));
        expect(events.find((e) => e.type === 'hazard-blown' && e.id === airliner.id).hurt).toEqual([]);
        expect(titan.hp).toBe(hp);
        expect(sim.state.health).toBe(sim.state.maxHealth);
    });

    test('A ROCKET OR THE LANCE SETS ONE OFF AT ONCE, and a rocket into the ground beside a truck does too', () => {
        for (const weapon of ['lance', 'rockets']) {
            const sim = started();
            const airliner = find(sim, 'airliner', MIDDLE);
            giveWeapon(sim.state.gun, weapon, CONFIG, [], { now: true });
            const aim = anglesTo(H.centerOf(airliner, CONFIG), CONFIG);
            const events = stepFor(sim, 4 * HZ, (s) => ({ ...aim, fire: s.state.stats.fired === 0 }));
            expect([weapon, sim.state.stats.fired]).toEqual([weapon, 1]);
            expect([weapon, events.find((e) => e.type === 'hazard-blown' && e.id === airliner.id).cause]).toEqual([weapon, weapon]);
        }
        const sim = started();
        const truck = sim.state.hazards.list.find((h) => h.kind === 'truck');
        giveWeapon(sim.state.gun, 'rockets', CONFIG, [], { now: true });
        // Ten meters short of it, on the ground.
        const d = Math.hypot(truck.x, truck.z);
        const short = [truck.x * (d - 10) / d, 0, truck.z * (d - 10) / d];
        const events = stepFor(sim, 4 * HZ, (s) => ({ ...anglesTo(short, CONFIG), fire: s.state.stats.fired === 0 }));
        expect(events.find((e) => e.type === 'hazard-blown' && e.id === truck.id)).toBeDefined();
    });

    test('THROUGH THE RULES, ONE SHOT IS ONE JET: its neighbors burn one round from going up, and a round each sets them off in turn', () => {
        const sim = started();
        const airliner = find(sim, 'airliner', MIDDLE);
        const aim = anglesTo(H.centerOf(airliner, CONFIG), CONFIG);
        // The machine gun on the middle jet until it goes up, and then
        // eight seconds more of nothing.
        const events = stepFor(sim, 8 * HZ, (s) => ({ ...aim, fire: airliner.state !== 'blown' }));
        const blown = events.filter((e) => e.type === 'hazard-blown');
        expect(blown).toHaveLength(1);
        expect(blown[0]).toMatchObject({ kind: 'airliner', index: MIDDLE, cause: 'mg' });
        const scorched = events.filter((e) => e.type === 'hazard-scorched');
        expect(scorched.map((e) => e.id).sort()).toEqual([...blown[0].scorched].sort());
        expect(scorched.length).toBeGreaterThanOrEqual(2);
        for (const e of scorched) expect(e).toMatchObject({ by: airliner.id, hp: CONFIG.hazards.scorch, lit: true });
        expect(sim.state.stats.blown).toBe(1);
        // A neighbor: one machine-gun round sets it off, and it scorches the next.
        const next = find(sim, 'airliner', MIDDLE - 1);
        expect(next.state).toBe('burning');
        const there = anglesTo(H.centerOf(next, CONFIG), CONFIG);
        const after = stepFor(sim, HZ, (s) => ({ ...there, fire: s.state.hazards.list.find((h) => h.id === next.id).state === 'burning' }));
        expect(after.filter((e) => e.type === 'hazard-hit' && e.id === next.id)).toHaveLength(1);
        const second = after.find((e) => e.type === 'hazard-blown');
        expect(second).toMatchObject({ id: next.id, cause: 'mg' });
        expect(find(sim, 'airliner', MIDDLE - 2).state).toBe('burning');
        expect(sim.state.stats.blown).toBe(2);
        for (const e of [...blown, second]) expect(sim.state.marks[`${e.kind}s`][e.index].down).toBe(true);
    });

    test('AN AIR STRIKE SETS OFF WHAT IT REACHES, once its own blasts are done, and a strike can be marked on a jet', () => {
        const sim = started();
        const airliner = find(sim, 'airliner', MIDDLE);
        const at = anglesTo(H.centerOf(airliner, CONFIG), CONFIG);
        const aimed = sim.sight();
        expect(aimed.kind).not.toBe('hazard');
        // The reticle on the jet: the strike goes there.
        stepFor(sim, 1, at);
        expect(sim.sight().kind).toBe('hazard');
        expect(markerFor(sim.sight(), CONFIG.radio.air)).not.toBeNull();
        const marked = stepFor(sim, 1, { ...at, callAir: true }).find((e) => e.type === 'strike-marked');
        expect(Math.hypot(marked.x - airliner.x, marked.z - airliner.z)).toBeLessThan(15);
        const events = stepFor(sim, (CONFIG.radio.air.delay + 6) * HZ, at);
        const landed = events.findIndex((e) => e.type === 'strike-landed');
        const first = events.findIndex((e) => e.type === 'hazard-blown');
        expect(landed).toBeGreaterThanOrEqual(0);
        expect(first).toBeGreaterThan(landed);
        expect(airliner.state).toBe('blown');
    });

    test('THE RULES FLATTEN EXACTLY WHAT THE PAGE USED TO: every footfall of a whole Medium run, replayed through stepOn, flattens the same things', () => {
        // Nobody at the gun, so nothing is set off and every one is trodden.
        const sim = createSim(CONFIG, 'medium');
        const marks = createLandmarks(flattenSpots(CONFIG));
        const said = [];
        const replayed = [];
        const feet = new Map();
        for (let i = 0; i < 400 * HZ && sim.state.phase === 'running'; i++) {
            sim.step({});
            for (const titan of sim.state.titans) feet.set(titan.id, titan.build.footFront);
            for (const e of sim.drain()) {
                if (e.type === 'flattened') said.push([e.kind, e.index, e.by]);
                if (e.type === 'footfall') {
                    for (const hit of stepOn(marks, { x: e.x, z: e.z, foot: feet.get(e.id) }, CONFIG.world.reach)) replayed.push([hit.kind, hit.index, e.id]);
                }
            }
        }
        expect(said.length).toBeGreaterThan(5);
        expect(said).toEqual(replayed);
        // And every hazard that was trodden flat is crushed, and can no longer go up.
        const crushed = sim.state.hazards.list.filter((h) => h.state === 'crushed');
        expect(crushed.length).toBeGreaterThan(2);
        for (const h of crushed) expect(said.some(([kind, index]) => kind === h.kind && index === h.index)).toBe(true);
    });

    test('the rules note when a titan is within reach of one that could still go up, which the tips read', () => {
        const sim = started();
        expect(sim.state.hazards.near).toBe(false);
        const titan = createTitan(93, { kind: 'walker', lane: 3 }, CONFIG, sim.level, { risen: true });
        titan.walked = walkedAtRange(titan.lane, 300 + CONFIG.hazards.airliner.radius - 5);
        titan.speed = 0;
        sim.state.titans.push(titan);
        stepFor(sim, 1, {});
        expect(sim.state.hazards.near).toBe(true);
        // Gone up, there is nothing near it to set off.
        for (const h of sim.state.hazards.list) H.blowUp(sim.state.hazards, h);
        stepFor(sim, 1, {});
        expect(sim.state.hazards.near).toBe(false);
    });
});

describe('the words', () => {
    test('what went up, and how many titans it caught, in the house style', () => {
        expect(blastText('truck', 0)).toBe('Fuel truck destroyed.');
        expect(blastText('airliner', 1)).toBe('Airliner destroyed. The blast caught a titan.');
        expect(blastText('airliner', 3)).toBe('Airliner destroyed. The blast caught 3 titans.');
        expect(blastText('tank', 1)).toBe('Fuel tank destroyed. The blast caught a titan.');
        expect(H.HAZARD_KINDS.map(hazardName)).toEqual(['Airliner', 'Fuel truck', 'Fuel tank']);
        for (const text of [blastText('truck', 2), blastText('airliner', 0)]) expect(text).not.toMatch(/[;—]/);
    });

    test('A STRIKE ON THE BARRICADE IS TOLD ONCE: what the strike set off is said only if it caught a titan', () => {
        expect(blastTold({ cause: 'mg', hurt: [] })).toBe(true);
        expect(blastTold({ cause: 'strike', hurt: [] })).toBe(false);
        expect(blastTold({ cause: 'strike', hurt: [4] })).toBe(true);
        const said = sentencesFor([
            { type: 'hazard-blown', kind: 'airliner', cause: 'lance', hurt: [] },
            { type: 'hazard-blown', kind: 'airliner', cause: 'strike', hurt: [] },
            { type: 'hazard-blown', kind: 'truck', cause: 'strike', hurt: [2] }
        ], { titans: [], maxHealth: 100, healthBefore: 100, total: 9 });
        expect(said.map((s) => s.text)).toEqual(['Airliner destroyed.', 'Fuel truck destroyed. The blast caught a titan.']);
    });
});

describe('as it is seen', () => {
    let THREE;
    beforeAll(async () => {
        THREE = await loadRealThree();
        globalThis.THREE = THREE;
    });
    afterAll(() => { delete globalThis.THREE; });
    const V = CONFIG.hazardView;
    const one = (kind = 'truck', state = 'burning') => ({ id: 3, kind, index: 0, x: 40, z: -220, turn: 0.4, state });

    test('on the run clock: one at once and one each interval, nothing for a clock that has not moved, and a wreck that dies away', () => {
        expect(dueBy(0, 0.5)).toBe(1);
        expect(dueBy(0.49, 0.5)).toBe(1);
        expect(dueBy(0.5, 0.5)).toBe(2);
        expect(dueBy(-1, 0.5)).toBe(0);
        expect(wreckStrength(0, V.wreck)).toBe(1);
        expect(wreckStrength(V.wreck.seconds * (1 - V.wreck.fade), V.wreck)).toBe(1);
        expect(wreckStrength(V.wreck.seconds * (1 - V.wreck.fade / 2), V.wreck)).toBeCloseTo(0.5, 6);
        expect(wreckStrength(V.wreck.seconds, V.wreck)).toBe(0);
        // Flames along it, on it: never off its ends, never under it.
        const h = one('airliner');
        const size = [CONFIG.world.airliner.length, CONFIG.world.airliner.belly + CONFIG.world.airliner.body];
        for (let i = 0; i < 50; i++) {
            const at = flameSpot(h, i, size, V.spread);
            expect(Math.hypot(at[0] - h.x, at[2] - h.z)).toBeLessThanOrEqual(size[0] * V.spread / 2 + 1e-9);
            expect(at[1]).toBeGreaterThan(size[1] * 0.6);
        }
    });

    test('EACH BURNS AS LARGE AS IT IS: flames along its length and over its top, and an airliner or a tank goes up big', () => {
        const W = CONFIG.world;
        expect(sizeOf('airliner', W)).toEqual([W.airliner.length, W.airliner.belly + W.airliner.body]);
        expect(sizeOf('truck', W)).toEqual([W.truck.length, W.truck.height]);
        expect(sizeOf('tank', W)).toEqual([W.tank.across, W.tank.height + W.tank.cap]);
        expect(H.HAZARD_KINDS.map(goesUpBig)).toEqual([true, false, true]);
        // A tank's flames are on its roof, thirteen meters up, not a truck's.
        const tank = one('tank');
        for (let i = 0; i < 20; i++) expect(flameSpot(tank, i, sizeOf('tank', W), V.spread)[1]).toBeGreaterThan(W.tank.height * 0.8);
    });

    test('ALIGHT, IT BURNS: flames and smoke as its time goes on, none while the clock stands still, and out when a foot comes down on it', () => {
        const view = createHazardView(new THREE.Scene(), CONFIG);
        const h = one();
        view.lit(h, 10);
        view.sync(10);
        const first = view.state();
        expect(first).toMatchObject({ burning: 1, wrecks: 0, flames: 1, puffs: 1, blasts: 0 });
        view.sync(10);
        expect(view.state().flames).toBe(1);
        view.sync(12);
        expect(view.state().flames).toBe(dueBy(2, V.burning.flicker));
        expect(view.state().puffs).toBe(dueBy(2, V.burning.smoke));
        view.update(0.1, { x: 0, y: 13, z: 0 });
        expect(view.state().glows).toBeGreaterThan(0);
        expect(view.state().smoke).toBeGreaterThan(0);
        // Trodden flat: out.
        h.state = 'crushed';
        view.sync(13);
        expect(view.state().burning).toBe(0);
        const shown = view.state().flames;
        view.sync(20);
        expect(view.state().flames).toBe(shown);
    });

    test('GONE UP: a fireball, a flash at its heart (none under calmer effects), a pall, and a wreck that burns its time and goes out', () => {
        const view = createHazardView(new THREE.Scene(), CONFIG);
        const h = one('airliner', 'blown');
        view.blow(h, [h.x, 6, h.z], 30);
        view.update(0.05, { x: 0, y: 13, z: 0 });
        expect(view.state()).toMatchObject({ blasts: 1, wrecks: 1, glows: 2, smoke: 1 });
        const calm = createHazardView(new THREE.Scene(), CONFIG);
        calm.blow(h, [h.x, 6, h.z], 30, { calm: true });
        calm.update(0.05, { x: 0, y: 13, z: 0 });
        expect(calm.state().glows).toBe(1);
        // REFUSED BY THE FLASH GOVERNOR (comfort.js): a swell, and no flash
        // at its heart. The swell comes up over several times as long.
        const refused = createHazardView(new THREE.Scene(), CONFIG);
        refused.blow(h, [h.x, 6, h.z], 30, { bright: false });
        refused.update(0.05, { x: 0, y: 13, z: 0 });
        expect(refused.state().glows).toBe(1);
        expect(V.glow.fireballBigSwell.swell).toBeGreaterThanOrEqual(V.glow.fireballBig.swell * 3);
        expect(CONFIG.weaponView.glow.rocketSwell.swell).toBeGreaterThanOrEqual(CONFIG.weaponView.glow.rocketBlast.swell * 3);
        view.sync(30 + V.wreck.seconds * 0.4);
        expect(view.state().wrecks).toBe(1);
        expect(view.state().flames).toBeGreaterThan(10);
        view.sync(30 + V.wreck.seconds + 0.1);
        expect(view.state().wrecks).toBe(0);
        view.clear();
        expect(view.state()).toMatchObject({ burning: 0, wrecks: 0, flames: 0, blasts: 0 });
    });

    test('a phone shows about half, and two pools of its own: lights added to the frame, and smoke taken from it', () => {
        const desk = createHazardView(new THREE.Scene(), CONFIG);
        const phone = createHazardView(new THREE.Scene(), CONFIG, { mobile: true });
        for (const view of [desk, phone]) {
            view.lit(one(), 0);
            view.sync(10);
        }
        expect(phone.state().flames).toBeLessThan(desk.state().flames * 0.6);
        expect(phone.state().flames).toBeGreaterThan(desk.state().flames * 0.4);
        expect(desk.glow.mesh.material.blending).toBe(THREE.AdditiveBlending);
        expect(desk.dark.mesh.material.blending).toBe(THREE.SubtractiveBlending);
        expect(desk.glow.mesh.name).toBe('hazard-glow');
        expect(desk.dark.mesh.name).toBe('hazard-smoke');
    });
});
