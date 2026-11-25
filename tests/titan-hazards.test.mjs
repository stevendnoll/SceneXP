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
 * leg as a knee. That one trodden flat first is gone. That one sets off its
 * neighbors, taking turns, never three in a second. That the rules flatten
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
const { walkedAtRange } = await import('../www/titan/js/field.js');
const { giveWeapon } = await import('../www/titan/js/gun.js');
const { markerFor } = await import('../www/titan/js/radio.js');
const { blastText, blastTold, sentencesFor } = await import('../www/titan/js/hud.js');
const { createHazardView, dueBy, wreckStrength, flameSpot } = await import('../www/titan/js/hazardview.js');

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
/** The barricade's middle airliner, which lane 3 walks through. */
const MIDDLE = SPOTS.airliners.findIndex((spot) => spot.x === 0);

describe('which things can go up', () => {
    test('every airliner of the barricade and every truck out on the field the gun can turn to, none of the three parked on the berm beside the gun', () => {
        const hazards = fresh();
        const airliners = hazards.list.filter((h) => h.kind === 'airliner');
        const trucks = hazards.list.filter((h) => h.kind === 'truck');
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
        expect(trucks).toHaveLength(7);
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
    test('FROM THE SEAT EVERY ONE IS A TARGET: the reticle on its middle is on it, within the gun\'s reach, in front of the ground behind it', () => {
        const hazards = fresh();
        for (const h of hazards.list) {
            const middle = H.centerOf(h, CONFIG);
            // And the gun turns that far: within its traverse and its tilt.
            const at = anglesTo(middle, CONFIG);
            expect(Math.abs(at.yaw)).toBeLessThanOrEqual(CONFIG.seat.yawLimit);
            expect(-at.pitch).toBeLessThanOrEqual(CONFIG.seat.pitchDown);
            const met = H.firstHazard(EYE, toward(middle), hazards, CONFIG);
            expect([h.kind, h.index, met && met.hazard.id]).toEqual([h.kind, h.index, h.id]);
            expect(met.t).toBeLessThan(CONFIG.gun.reach);
            expect(met.t).toBeLessThan(Math.hypot(middle[0] - EYE[0], middle[1] - EYE[1], middle[2] - EYE[2]) + 0.01);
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

describe('one sets off the next, and they take turns', () => {
    test('the middle airliner lights its neighbors, nearest first, and none further than its reach', () => {
        const hazards = fresh();
        const middle = hazards.list.find((h) => h.kind === 'airliner' && h.index === MIDDLE);
        H.blowUp(hazards, middle);
        const lit = H.lightChain(hazards, middle, CONFIG);
        const reach = CONFIG.hazards.airliner.chain;
        expect(lit.length).toBeGreaterThanOrEqual(2);
        for (const one of lit) expect(Math.hypot(one.x - middle.x, one.z - middle.z)).toBeLessThanOrEqual(reach);
        for (const one of hazards.list.filter((h) => h !== middle && !lit.includes(h))) {
            expect(Math.hypot(one.x - middle.x, one.z - middle.z)).toBeGreaterThan(reach);
        }
        const far = lit.map((one) => Math.hypot(one.x - middle.x, one.z - middle.z));
        expect(far).toEqual([...far].sort((a, b) => a - b));
    });

    test('THE FUSES TAKE TURNS: the whole barricade goes up one after another, a fuse apart, never three in one second', () => {
        const hazards = fresh();
        const middle = hazards.list.find((h) => h.kind === 'airliner' && h.index === MIDDLE);
        H.blowUp(hazards, middle);
        H.lightChain(hazards, middle, CONFIG);
        const times = [0];
        for (let i = 0; i < 20 * HZ; i++) {
            for (const one of H.stepFuses(hazards, DT)) {
                H.blowUp(hazards, one);
                H.lightChain(hazards, one, CONFIG);
                times.push(hazards.clock);
            }
        }
        // Every airliner went up.
        expect(hazards.list.filter((h) => h.kind === 'airliner').every((h) => h.state === 'blown')).toBe(true);
        for (let i = 1; i < times.length; i++) expect(times[i] - times[i - 1]).toBeGreaterThanOrEqual(CONFIG.hazards.fuse - DT / 2);
        for (const t of times) expect(times.filter((u) => u >= t && u < t + 1).length).toBeLessThanOrEqual(3);
        // Every fuse is lit at least a fuse after the blast that lit it,
        // the strike's too, which is why a queue of them is enough.
        expect(CONFIG.hazards.afterStrike).toBeGreaterThanOrEqual(CONFIG.hazards.fuse);
        // And it is quick enough to be one event: under five seconds for the line.
        const line = hazards.list.filter((h) => h.kind === 'airliner').length;
        expect(times[line - 1]).toBeLessThan(5);
    });

    test('a fuse already lit is not lit again, and one put out under a foot is not set off by it', () => {
        const hazards = fresh();
        const middle = hazards.list.find((h) => h.kind === 'airliner' && h.index === MIDDLE);
        const next = hazards.list.find((h) => h.kind === 'airliner' && h.index === MIDDLE + 1);
        expect(H.crush(hazards, { kind: 'airliner', index: MIDDLE + 1 })).toBe(next);
        expect(H.isLive(next)).toBe(false);
        expect(hazards.crushed).toBe(1);
        expect(H.crush(hazards, { kind: 'airliner', index: MIDDLE + 1 })).toBeNull();
        expect(H.crush(hazards, { kind: 'mast', index: 0 })).toBeNull();
        H.blowUp(hazards, middle);
        const lit = H.lightChain(hazards, middle, CONFIG);
        expect(lit).not.toContain(next);
        const fuses = lit.map((one) => one.fuse);
        expect(H.lightChain(hazards, middle, CONFIG)).toEqual([]);
        expect(lit.map((one) => one.fuse)).toEqual(fuses);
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

    test('THROUGH THE RULES THE BARRICADE GOES UP IN TURN: the neighbors a fuse later, and every blast told to the page', () => {
        const sim = started();
        const airliner = find(sim, 'airliner', MIDDLE);
        giveWeapon(sim.state.gun, 'lance', CONFIG, [], { now: true });
        const aim = anglesTo(H.centerOf(airliner, CONFIG), CONFIG);
        const times = [];
        for (let i = 0; i < 8 * HZ; i++) {
            sim.step({ ...aim, fire: sim.state.stats.fired === 0 });
            for (const e of sim.drain()) if (e.type === 'hazard-blown') times.push({ t: sim.state.time, kind: e.kind, index: e.index, cause: e.cause });
        }
        expect(times[0]).toMatchObject({ kind: 'airliner', index: MIDDLE, cause: 'lance' });
        expect(times.filter((one) => one.kind === 'airliner')).toHaveLength(SPOTS.airliners.length);
        expect(times.slice(1).every((one) => one.cause === 'chain')).toBe(true);
        expect(times[1].t - times[0].t).toBeCloseTo(CONFIG.hazards.fuse, 1);
        for (const one of times) expect(times.filter((u) => u.t >= one.t && u.t < one.t + 1).length).toBeLessThanOrEqual(3);
        expect(sim.state.stats.blown).toBe(times.length);
        // The marks of the field are down for each.
        for (const one of times) expect(sim.state.marks[`${one.kind}s`][one.index].down).toBe(true);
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
        for (const text of [blastText('truck', 2), blastText('airliner', 0)]) expect(text).not.toMatch(/[;—]/);
    });

    test('A BARRICADE GOING UP IS TOLD ONCE: a chain blast is said only if it caught a titan', () => {
        expect(blastTold({ cause: 'mg', hurt: [] })).toBe(true);
        expect(blastTold({ cause: 'chain', hurt: [] })).toBe(false);
        expect(blastTold({ cause: 'chain', hurt: [4] })).toBe(true);
        const said = sentencesFor([
            { type: 'hazard-blown', kind: 'airliner', cause: 'lance', hurt: [] },
            { type: 'hazard-blown', kind: 'airliner', cause: 'chain', hurt: [] },
            { type: 'hazard-blown', kind: 'truck', cause: 'chain', hurt: [2] }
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
