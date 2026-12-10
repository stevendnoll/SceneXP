// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * What stands on the airfield and what a titan does to it
 * (www/titan/js/landmarks.js, and landmarkview.js which makes meshes of it).
 *
 * THE CLAIM THAT MATTERS: A TITAN KNOCKS DOWN WHAT IT WALKS THROUGH, AND
 * NOTHING ELSE. A foot planted on an airliner that is still standing is the
 * bug a visitor would see, and so is a truck flattened by nobody. So every
 * titan of every run is walked down its own lane by the rules themselves,
 * its footfalls are given to `stepOn`, and at every footfall the planted
 * foot's own box is laid against everything still standing.
 *
 * The rules say where a foot's ANKLE came down. The foot runs on ahead of
 * that by its own length, which is why a reach grows with the foot: the
 * first numbers here were a plain distance, and a walker's toe stood on a
 * fuel truck its ankle was sixteen meters from.
 */
import { readFile } from 'node:fs/promises';
import { loadRealThree } from './helpers/real-three.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const L = await import('../www/titan/js/landmarks.js');
const { flattenSpots, landHalf, onSpit, runwayMarks, barricadeSpots, mastSpots } = await import('../www/titan/js/world.js');
const { createTitan, stepTitan, poseOf } = await import('../www/titan/js/titans.js');
const { framesOf } = await import('../www/titan/js/rig.js');
const { shapesOf, cornersOf } = await import('../www/titan/js/zones.js');

const W = CONFIG.world;
const fresh = () => L.createLandmarks(flattenSpots(CONFIG));

/** Every kind in every lane that any difficulty's list sends. */
function authored() {
    const pairs = new Map();
    for (const level of ['easy', 'medium', 'hard']) {
        for (const entry of CONFIG.waves[level]) pairs.set(`${entry.kind}:${entry.lane}`, { kind: entry.kind, lane: entry.lane });
    }
    return [...pairs.values()];
}

/**
 * One titan walked from its release to the line by the rules, its footfalls
 * given to `stepOn` on fresh landmarks. Returns what it flattened, in
 * order, and every time a planted foot's box lay on something still up.
 */
function walk(entry) {
    const marks = fresh();
    const titan = createTitan(1, entry, CONFIG, CONFIG.difficulty.medium, { risen: true });
    const feet = shapesOf(titan.build).filter((shape) => shape.name.startsWith('foot'));
    const flattened = [];
    const trodden = [];
    let steps = 0;
    for (let step = 0; step < 6000 && titan.state === 'walking'; step++) {
        const events = [];
        stepTitan(titan, 1 / 8, CONFIG, events);
        const falls = events.filter((event) => event.type === 'footfall');
        if (!falls.length) continue;
        const placed = poseOf(titan, CONFIG);
        const frames = framesOf(titan.build, placed.pose, placed.place);
        for (const fall of falls) {
            steps += 1;
            for (const hit of L.stepOn(marks, { x: fall.x, z: fall.z, foot: titan.build.footFront }, W.reach)) flattened.push(hit);
            // The planted foot's own box, on the ground.
            const shape = feet.find((one) => one.name === `foot${fall.foot}`);
            const corners = cornersOf(frames[shape.bone], shape);
            const xs = corners.map((c) => c[0]);
            const zs = corners.map((c) => c[2]);
            const on = (thing, hw, hd) => Math.max(
                Math.min(...xs) - (thing.x + hw), (thing.x - hw) - Math.max(...xs),
                Math.min(...zs) - (thing.z + hd), (thing.z - hd) - Math.max(...zs)
            ) <= 0;
            const a = W.airliner;
            marks.airliners.forEach((plane, i) => {
                // Its body, and its wings across it.
                if (!plane.down && (on(plane, a.length / 2, a.body / 2) || on(plane, a.chord, a.wing / 2))) trodden.push(`airliner ${i}`);
            });
            marks.masts.forEach((mast, i) => { if (!mast.down && on(mast, W.masts.shaft * 1.1, W.masts.shaft * 1.1)) trodden.push(`mast ${i}`); });
            marks.trucks.forEach((truck, i) => { if (!truck.down && on(truck, W.truck.length / 2, W.truck.length / 2)) trodden.push(`truck ${i}`); });
            marks.lights.forEach((light, i) => { if (!light.down && on(light, 0.5, 0.5)) trodden.push(`light ${i}`); });
        }
    }
    return { marks, flattened, trodden, steps };
}

const walks = new Map();
const walkOf = (entry) => {
    const key = `${entry.kind}:${entry.lane}`;
    if (!walks.has(key)) walks.set(key, walk(entry));
    return walks.get(key);
};

describe('it decides nothing', () => {
    test('landmarks.js imports nothing: it is told where a foot came down and gives nothing back to the rules', async () => {
        const source = await readFile(new URL('../www/titan/js/landmarks.js', import.meta.url), 'utf8');
        expect(source).not.toMatch(/^\s*import\s/m);
        expect(source).not.toMatch(/\bTHREE\b\./);
        expect(source).not.toMatch(/Math\.random|Date\.now|performance\./);
    });

    test('and of the rules, only sim.js reads it: to flatten what a foot comes down on, since a jet or a truck trodden flat can no longer be set off', async () => {
        // Until 2026-11-25 no rule module read the landmarks at all: what a
        // foot flattened was the page's business and decided nothing. Then
        // the jets and trucks became things to shoot (hazards.js), and one
        // trodden flat first is crushed, so the rules keep the field.
        for (const name of ['titans', 'gait', 'waves', 'gun', 'zones', 'radio', 'pickups', 'field', 'hazards']) {
            const source = await readFile(new URL(`../www/titan/js/${name}.js`, import.meta.url), 'utf8');
            expect([name, /from '\.\/(landmarks|soldiers)/.test(source)]).toEqual([name, false]);
        }
        // hazards.js imports nothing at all: it is told where things stand.
        const hazards = await readFile(new URL('../www/titan/js/hazards.js', import.meta.url), 'utf8');
        expect(hazards).not.toMatch(/^\s*import\s/m);
        const sim = await readFile(new URL('../www/titan/js/sim.js', import.meta.url), 'utf8');
        expect(sim).toMatch(/import \{ createLandmarks, flattenSpots, stepOn \} from '\.\/landmarks\.min\.js';/);
        expect(sim).not.toMatch(/soldiers/);
        // And the page no longer flattens anything itself: it draws what
        // the rules say was flattened.
        const main = await readFile(new URL('../www/titan/js/main.js', import.meta.url), 'utf8');
        expect(main).not.toMatch(/stepOn|createLandmarks/);
        expect(main).toMatch(/case 'flattened':[^}]*?world\.flatten\(event\);/);
        // And what went up lies where it stood, in its flattened shape.
        expect(main).toMatch(/case 'hazard-blown': \{[^}]*?world\.flatten\(\{ kind: event\.kind, index: event\.index/);
    });
});

describe('what a foot knocks down', () => {
    test('everything stands at first, where the world says it is', () => {
        const marks = fresh();
        const spots = flattenSpots(CONFIG);
        expect(marks.airliners).toHaveLength(barricadeSpots(W.barricade).length);
        expect(marks.masts).toHaveLength(mastSpots(W.masts).length);
        expect(marks.trucks).toHaveLength(W.trucks.length);
        expect(marks.lights).toHaveLength(spots.lights.length);
        expect(marks.flattened).toBe(0);
        for (const kind of ['airliners', 'masts', 'trucks', 'lights']) {
            marks[kind].forEach((thing, i) => {
                expect(thing.down).toBe(false);
                expect([thing.x, thing.z]).toEqual([spots[kind][i].x, spots[kind][i].z]);
            });
        }
    });

    test('A REACH GROWS WITH THE FOOT: a foot of no size has the config\'s own, and a longer foot reaches further in every way', () => {
        expect(L.reachOf(0, W.reach)).toEqual(W.reach);
        const walker = L.reachOf(10, W.reach);
        const apex = L.reachOf(20, W.reach);
        expect(walker.truck).toBe(W.reach.truck + 10);
        expect(apex.mast).toBe(W.reach.mast + 20);
        expect(apex.light).toBe(W.reach.light + 20);
        expect(apex.airliner.across).toBe(W.reach.airliner.across + 20);
        expect(apex.airliner.along).toBeGreaterThan(walker.airliner.along);
        expect(walker.airliner.along).toBeGreaterThan(W.reach.airliner.along);
    });

    test('a truck is flattened by a foot just inside its reach and not by one just outside, once, and it stays down', () => {
        const marks = fresh();
        const truck = marks.trucks[0];
        const far = W.reach.truck + 10;
        expect(L.stepOn(marks, { x: truck.x + far + 0.5, z: truck.z, foot: 10 }, W.reach).filter((hit) => hit.kind === 'truck')).toEqual([]);
        expect(truck.down).toBe(false);
        const hits = L.stepOn(marks, { x: truck.x + far - 0.5, z: truck.z, foot: 10 }, W.reach).filter((hit) => hit.kind === 'truck');
        expect(hits).toEqual([{ kind: 'truck', index: 0, x: truck.x, z: truck.z, toward: truck.toward }]);
        expect(truck.down).toBe(true);
        expect(marks.flattened).toBe(1);
        // Stepped on again, it is not flattened again.
        expect(L.stepOn(marks, { x: truck.x, z: truck.z, foot: 10 }, W.reach).filter((hit) => hit.kind === 'truck')).toEqual([]);
        expect(marks.flattened).toBe(1);
    });

    test('an airliner is long and its wings are wide: it has a reach along it and one across it, and a foot off its end leaves it standing', () => {
        const reach = L.reachOf(10, W.reach).airliner;
        const tryAt = (dx, dz) => {
            const marks = fresh();
            const plane = marks.airliners[3];
            L.stepOn(marks, { x: plane.x + dx, z: plane.z + dz, foot: 10 }, W.reach);
            return plane.down;
        };
        expect(tryAt(reach.along - 0.5, 0)).toBe(true);
        expect(tryAt(reach.along + 0.5, 0)).toBe(false);
        expect(tryAt(0, reach.across - 0.5)).toBe(true);
        expect(tryAt(0, -(reach.across - 0.5))).toBe(true);
        expect(tryAt(0, reach.across + 0.5)).toBe(false);
        // The corner of the rectangle, which a circle would have missed.
        expect(tryAt(reach.along - 0.5, reach.across - 0.5)).toBe(true);
        // It covers the whole of the airliner and its wings.
        expect(reach.along).toBeGreaterThan(W.airliner.length / 2);
        expect(reach.across).toBeGreaterThan(W.airliner.wing / 2);
    });

    test('a mast falls AWAY from the foot that knocked it, and a runway light put out is not counted as flattened', () => {
        const marks = fresh();
        const mast = marks.masts[2];
        // A foot beyond it (further from the gun): it falls toward the gun.
        const [hit] = L.stepOn(marks, { x: mast.x, z: mast.z - 10, foot: 10 }, W.reach).filter((one) => one.kind === 'mast');
        // `toward` turns +x about y: +x turned by it points the way it fell.
        const fell = [Math.cos(hit.toward), -Math.sin(hit.toward)];
        expect(fell[0]).toBeCloseTo(0, 9);
        expect(fell[1]).toBeCloseTo(1, 9);
        expect(L.fallToward({ x: 0, z: 0 }, { x: -5, z: 0 })).toBeCloseTo(0, 9);
        expect(Math.cos(L.fallToward({ x: 0, z: 0 }, { x: 5, z: 0 }))).toBeCloseTo(-1, 9);
        // Stepped on squarely, it goes the way the titan is walking.
        expect(L.fallToward({ x: 3, z: 4 }, { x: 3, z: 4 })).toBeCloseTo(-Math.PI / 2, 9);

        const before = marks.flattened;
        const light = marks.lights[4];
        const out = L.stepOn(marks, { x: light.x, z: light.z, foot: 0 }, W.reach).filter((one) => one.kind === 'light');
        expect(out.map((one) => one.index)).toEqual([4]);
        expect(light.down).toBe(true);
        expect(marks.flattened).toBe(before);
    });
});

describe('EVERY TITAN OF EVERY RUN, walked by the rules', () => {
    test('NO FOOT IS EVER PLANTED ON SOMETHING STILL STANDING: at every footfall, what the foot\'s own box lies on is already down', () => {
        const bad = [];
        let steps = 0;
        for (const entry of authored()) {
            const done = walkOf(entry);
            steps += done.steps;
            if (done.trodden.length) bad.push(`${entry.kind}:${entry.lane} ${[...new Set(done.trodden)].join(', ')}`);
        }
        expect(bad).toEqual([]);
        expect(steps).toBeGreaterThan(150);
    });

    test('every one of them knocks something down on its way in, and an airliner always', () => {
        for (const entry of authored()) {
            const kinds = walkOf(entry).flattened.map((hit) => hit.kind);
            expect([entry.kind, entry.lane, kinds.includes('airliner')]).toEqual([entry.kind, entry.lane, true]);
        }
    });

    test('between them they flatten the whole barricade and every truck that stands on a lane, and nothing that stands off one', () => {
        const all = fresh();
        for (const entry of authored()) {
            walkOf(entry).marks.airliners.forEach((plane, i) => { if (plane.down) all.airliners[i].down = true; });
            walkOf(entry).marks.trucks.forEach((truck, i) => { if (truck.down) all.trucks[i].down = true; });
            walkOf(entry).marks.tanks.forEach((tank, i) => { if (tank.down) all.tanks[i].down = true; });
            walkOf(entry).marks.masts.forEach((mast, i) => { if (mast.down) all.masts[i].down = true; });
        }
        expect(all.airliners.every((plane) => plane.down)).toBe(true);
        // The first six trucks stand where a lane runs. The next five are on
        // the apron and up on the berm.
        expect(all.trucks.slice(0, 11).map((truck) => truck.down)).toEqual(W.trucks.slice(0, 11).map((_, i) => i < 6));
        // THE SIX BESIDE THE LANES (Steve's QA, 2026-11-25) are trodden
        // flat only now and then, by the widest titans: over every titan
        // of every list, at least half of them never are, and stay traps.
        const beside = all.trucks.slice(11);
        expect(beside).toHaveLength(6);
        expect(beside.filter((truck) => !truck.down).length).toBeGreaterThanOrEqual(3);
        // The fuel farm is never reached. The tanks past the jets, beside
        // the lanes, are now and then, and not all of them.
        expect(all.tanks.slice(0, 4).every((tank) => !tank.down)).toBe(true);
        const far = all.tanks.slice(4);
        expect(far).toHaveLength(5);
        expect(far.some((tank) => !tank.down)).toBe(true);
        expect(far.some((tank) => tank.down)).toBe(true);
        // Some masts are walked through and some are walked between.
        const down = all.masts.filter((mast) => mast.down).length;
        expect(down).toBeGreaterThan(0);
        expect(down).toBeLessThan(all.masts.length);
    });

    test('ONLY THE BIG ONES DARKEN THE RUNWAY: an apex down the middle puts out more of its lights than a walker does', () => {
        const out = (kind) => walkOf({ kind, lane: 3 }).marks.lights.filter((light) => light.down).length;
        expect(out('apex')).toBeGreaterThan(6);
        expect(out('apex')).toBeGreaterThan(out('walker') + 4);
        // And a titan on an outer lane never comes near them.
        expect(walkOf({ kind: 'walker', lane: 1 }).marks.lights.filter((light) => light.down)).toHaveLength(0);
    });

    test('the same walk flattens the same things in the same order, every time', () => {
        const entry = { kind: 'brute', lane: 2 };
        expect(walk(entry).flattened).toEqual(walkOf(entry).flattened);
        expect(walkOf(entry).flattened.length).toBeGreaterThan(2);
    });
});

describe('what is on the ground', () => {
    test('the runway\'s number reads the right way up from the seat: its top is away, and a 9 is missing its lower left', () => {
        const n = W.number;
        const all = L.digitMarks(8, 0, -100, n);
        expect(all).toHaveLength(7);
        const nine = L.digitMarks(9, 0, -100, n);
        expect(nine).toHaveLength(6);
        // Lower is nearer the seat (greater z), left is -x.
        const missing = all.filter((stroke) => !nine.some((one) => one.x === stroke.x && one.z === stroke.z));
        expect(missing).toHaveLength(1);
        expect(missing[0].x).toBeLessThan(0);
        expect(missing[0].z).toBeGreaterThan(-100);
        // A 1 is its two right-hand strokes.
        expect(L.digitMarks(1, 0, -100, n).every((stroke) => stroke.x > 0)).toBe(true);
        // A digit is as tall and as wide as the config says.
        const far = Math.min(...all.map((s) => s.z - s.length / 2));
        const near = Math.max(...all.map((s) => s.z + s.length / 2));
        expect(near - far).toBeCloseTo(n.tall, 9);
        expect(Math.max(...all.map((s) => s.x + s.width / 2)) - Math.min(...all.map((s) => s.x - s.width / 2))).toBeCloseTo(n.wide, 9);
    });

    test('the threshold and the number lie on the runway, the number beyond the threshold, and none of it under the bars', () => {
        const marks = L.thresholdMarks(W);
        expect(marks.length).toBe(W.threshold.each * 2 + 6 + 6);
        for (const mark of marks) {
            expect(Math.abs(mark.x) + mark.width / 2).toBeLessThan(W.runway.half);
            // Short of the first pair of bars.
            expect(-mark.z + mark.length / 2).toBeLessThan(W.runway.bars.every - W.runway.bars.length / 2);
            // AND WHERE THE SEAT CAN SEE IT: past the ground the berm's own
            // lip hides. (The first numbers put it 36 meters out, where a
            // real one is and where nobody would ever have seen it.)
            const hidden = CONFIG.seat.eyeHeight * -W.ridge.front / (CONFIG.seat.eyeHeight - W.ridge.top);
            expect(hidden).toBeGreaterThan(75);
            expect(-mark.z - mark.length / 2).toBeGreaterThan(hidden);
        }
        expect(W.number.near).toBeGreaterThanOrEqual(W.threshold.from + W.threshold.length);
        // The runway's paint is its stripes, its bars and these.
        expect(runwayMarks(W).length).toBeGreaterThan(marks.length + 20);
    });

    test('every taxiway and the apron is on the land, corner for corner, and the fuel farm and the parked trucks stand on the apron', () => {
        for (const strip of L.pavedSpots(W)) {
            for (const sx of [-1, 1]) {
                for (const sz of [-1, 1]) {
                    const corner = [strip.x + sx * strip.width / 2, strip.z + sz * strip.length / 2];
                    expect([strip.x, strip.z, onSpit(corner[0], corner[1], CONFIG)]).toEqual([strip.x, strip.z, true]);
                }
            }
        }
        const a = W.apron;
        const onApron = (p) => Math.abs(p.x - a.x) < a.width / 2 && Math.abs(p.z - a.z) < a.length / 2;
        // The farm's four tanks: the rest stand past the jets.
        for (const tank of W.tanks.slice(0, 4)) expect(onApron(tank)).toBe(true);
        expect(onApron(W.trucks[6]) && onApron(W.trucks[7])).toBe(true);
        expect(L.pavedSpots(W)[0].color).toBe(a.color);
    });

    test('the craters are the same every time, on the land with room to spare, and scattered down the whole field', () => {
        const half = (depth, side) => landHalf(depth, side, CONFIG);
        const craters = L.craterSpots(W, half);
        expect(craters).toEqual(L.craterSpots(W, half));
        expect(craters).toHaveLength(W.craters.count);
        for (const crater of craters) {
            const side = crater.x < 0 ? -1 : 1;
            expect(Math.abs(crater.x) + crater.width / 2).toBeLessThan(half(-crater.z, side));
            expect(crater.width).toBeGreaterThanOrEqual(W.craters.radius[0] * 2);
            expect(crater.width).toBeLessThanOrEqual(W.craters.radius[1] * 2);
            expect(crater.length).toBeLessThanOrEqual(crater.width);
        }
        const depths = craters.map((crater) => -crater.z);
        expect(Math.min(...depths)).toBeLessThan(200);
        expect(Math.max(...depths)).toBeGreaterThan(550);
        expect(craters.some((crater) => crater.x < -60) && craters.some((crater) => crater.x > 60)).toBe(true);
    });

    test('THE SANDBAGS ON THE PARAPET DO NOT RAISE IT: their tops are a hand above its own, and they lie along its three walls', () => {
        const bags = L.capSpots(W);
        const p = W.parapet;
        const top = W.ridge.top + p.height;
        expect(bags.length).toBeGreaterThanOrEqual(7);
        for (const bag of bags) {
            expect(bag.y + W.cap.bag[1] / 2).toBeCloseTo(top + W.cap.rise, 9);
            const onFront = Math.abs(bag.z - p.front) < 1e-9 && Math.abs(bag.x) <= p.half + p.thick;
            const onSide = Math.abs(Math.abs(bag.x) - p.half) < 1e-9 && bag.z > p.front && bag.z < 0;
            expect(onFront || onSide).toBe(true);
        }
        expect(W.cap.rise).toBeLessThan(0.1);
    });
});

describe('as they are built, on real three.js', () => {
    let THREE;
    let V;
    beforeAll(async () => {
        THREE = await loadRealThree();
        globalThis.THREE = THREE;
        V = await import('../www/titan/js/landmarkview.js');
    });
    afterAll(() => { delete globalThis.THREE; });

    const boundsOf = (parts) => {
        const geometry = V.solidOf(parts, 0xffffff);
        geometry.computeBoundingBox();
        return geometry.boundingBox;
    };

    test('an airliner is as long and as wide as the config says, on its wheels, its fin the tallest thing on it', () => {
        const a = W.airliner;
        const box = boundsOf(L.airlinerParts(a));
        expect(box.max.x - box.min.x).toBeGreaterThan(a.length - 2);
        expect(box.max.x - box.min.x).toBeLessThan(a.length + 2);
        expect(box.max.z - box.min.z).toBeGreaterThan(a.wing - 2);
        expect(box.max.z - box.min.z).toBeLessThan(a.wing + 2);
        expect(box.min.y).toBeCloseTo(0, 5);
        expect(box.max.y).toBeGreaterThan(a.belly + a.body + a.fin * 0.8);
        expect(box.max.y).toBeLessThan(a.belly + a.body + a.fin + 1);
        // Its nose is toward +x: the narrow end is the far one.
        expect(box.max.x).toBeGreaterThan(a.length * 0.44);
    });

    test('FLATTENED IS LOWER, AND STILL THERE: each thing down is under half as tall as it stood and lies where it stood', () => {
        const pairs = [
            ['airliner', L.airlinerParts(W.airliner), L.airlinerParts(W.airliner, true), 0.6],
            ['mast', L.mastParts(W.masts), L.mastParts(W.masts, true), 0.15],
            ['truck', L.truckParts(W.truck), L.truckParts(W.truck, true), 0.5],
            // A tank burst (Steve's QA, 2026-11-25: tanks can go up and be trodden on).
            ['tank', L.tankParts(W.tank), L.tankParts(W.tank, true), 0.5]
        ];
        for (const [name, up, down, most] of pairs) {
            const stood = boundsOf(up);
            const fell = boundsOf(down);
            expect([name, fell.max.y < stood.max.y * most]).toEqual([name, true]);
            expect([name, fell.max.y > 0.8]).toEqual([name, true]);
            // Something of it is still over the spot it stood on.
            expect(fell.min.x).toBeLessThan(0);
            expect(fell.max.x).toBeGreaterThan(0);
        }
        // A fallen mast lies along +x, its whole height on the ground.
        const mast = boundsOf(L.mastParts(W.masts, true));
        expect(mast.max.x).toBeGreaterThan(W.masts.height * 0.9);
        expect(mast.min.x).toBeGreaterThan(-W.masts.shaft * 1.2);
    });

    test('the tower, a hangar, a fuel tank and the ship are the sizes the config gives them', () => {
        const t = W.tower;
        const cab = boundsOf(L.cabParts(t));
        expect(cab.max.y).toBeCloseTo(t.height, 4);
        expect(cab.min.y).toBeCloseTo(t.height - t.cabHeight, 4);
        expect(cab.max.x - cab.min.x).toBeGreaterThan(t.cab - 0.5);
        expect(cab.max.x - cab.min.x).toBeLessThan(t.cab + 0.5);
        const shaft = boundsOf(L.towerParts(t));
        expect(shaft.min.y).toBeCloseTo(0, 5);
        // The roof and its mast stand over the cab.
        expect(shaft.max.y).toBeGreaterThan(t.height);
        expect(shaft.max.y).toBeLessThan(t.height + 12);

        // A hangar is one unit on a side, for the view to stretch.
        const hangar = boundsOf(L.hangarParts(W.hangar));
        expect(hangar.max.y).toBeCloseTo(1, 5);
        expect(hangar.min.y).toBeCloseTo(0, 5);
        expect(hangar.max.z - hangar.min.z).toBeCloseTo(1, 5);
        expect(hangar.max.x).toBeCloseTo(0.5, 5);
        // Its door stands a hair proud of the wall that faces the runway.
        expect(hangar.min.x).toBeLessThan(-0.5);
        expect(hangar.min.x).toBeGreaterThan(-0.52);

        const tank = boundsOf(L.tankParts(W.tank));
        expect(tank.max.y).toBeCloseTo(W.tank.height + W.tank.cap, 4);

        const ship = boundsOf(L.shipParts(CONFIG.sea.ship));
        expect(ship.max.z - ship.min.z).toBeGreaterThan(CONFIG.sea.ship.length * 0.9);
        expect(ship.max.z - ship.min.z).toBeLessThan(CONFIG.sea.ship.length * 1.05);
        // Its waterline is y = 0: it draws its draft, and its bow is at -z.
        expect(ship.min.y).toBeCloseTo(-CONFIG.sea.ship.draft, 4);
        expect(-ship.min.z).toBeGreaterThan(ship.max.z);
    });

    test('a thing is ONE mesh: every part in one geometry, each a shade of its own, with a normal for every corner', () => {
        const parts = L.airlinerParts(W.airliner);
        const geometry = V.solidOf(parts, W.airliner.color);
        const position = geometry.getAttribute('position');
        const color = geometry.getAttribute('color');
        expect(color.count).toBe(position.count);
        expect(geometry.getAttribute('normal').count).toBe(position.count);
        expect(geometry.index).toBeNull();
        expect(position.count % 3).toBe(0);
        // The window band and the wheels are darker than the body.
        const shades = new Set();
        for (let i = 0; i < color.count; i++) shades.add(color.getX(i).toFixed(3));
        expect(shades.size).toBeGreaterThan(4);
        expect(V.partMaterial().vertexColors).toBe(true);
        expect(V.partMaterial().fog).toBe(true);
    });

    test('a kind that can be flattened is two instanced meshes, and flattening moves one instance from the first to the second', () => {
        const spots = [{ x: 10, z: -20 }, { x: 40, z: -20, turn: Math.PI }];
        const kind = V.flattenable(new THREE.BoxGeometry(1, 2, 1), new THREE.BoxGeometry(2, 0.5, 1), V.partMaterial(), spots, 'things', { falls: true });
        expect(kind.up.name).toBe('things');
        expect(kind.down.name).toBe('things-down');
        const matrix = new THREE.Matrix4();
        const sized = (mesh, i) => { mesh.getMatrixAt(i, matrix); return Math.abs(matrix.determinant()); };
        const at = (mesh, i) => { mesh.getMatrixAt(i, matrix); return new THREE.Vector3().setFromMatrixPosition(matrix).toArray(); };
        expect([sized(kind.up, 0), sized(kind.down, 0)]).toEqual([1, 0]);
        kind.flatten(0, Math.PI / 2);
        expect([sized(kind.up, 0), sized(kind.down, 0)]).toEqual([0, 1]);
        expect(at(kind.down, 0)).toEqual([10, 0, -20]);
        // The other is untouched.
        expect([sized(kind.up, 1), sized(kind.down, 1)]).toEqual([1, 0]);
        // It lies the way it was pushed: +x turned a quarter about y is -z.
        kind.down.getMatrixAt(0, matrix);
        const along = new THREE.Vector3(1, 0, 0).transformDirection(matrix);
        expect(along.x).toBeCloseTo(0, 6);
        expect(along.z).toBeCloseTo(-1, 6);
        // An index nothing stands at does nothing.
        expect(() => kind.flatten(9)).not.toThrow();
        kind.reset();
        expect([sized(kind.up, 0), sized(kind.down, 0)]).toEqual([1, 0]);
    });

    test('a lump is one of the stone\'s rocks, shaded face by face, for a sandbag or a piece of rubble', () => {
        const lump = V.lumpOf(7, W.cap.lump);
        const position = lump.getAttribute('position');
        expect(lump.getAttribute('color').count).toBe(position.count);
        lump.computeBoundingBox();
        expect(lump.boundingBox.max.y).toBeLessThanOrEqual(0.5);
        expect(lump.boundingBox.min.y).toBeGreaterThanOrEqual(-0.5);
    });
});

describe('a tail is not a rectangle (the swept fin)', () => {
    let THREE;
    let V;
    let L;
    let CONFIG;
    beforeAll(async () => {
        const { loadRealThree } = await import('./helpers/real-three.mjs');
        THREE = await loadRealThree();
        globalThis.THREE = THREE;
        V = await import('../www/titan/js/landmarkview.js');
        L = await import('../www/titan/js/landmarks.js');
        ({ TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js'));
    });
    afterAll(() => { delete globalThis.THREE; });

    /** The corners of a geometry, as [x, y, z] each. */
    const cornersOf = (geometry) => {
        const at = geometry.getAttribute('position');
        return Array.from({ length: at.count }, (_, i) => [at.getX(i), at.getY(i), at.getZ(i)]);
    };

    test('the shape itself: long at its root, short at its tip, the tip carried back, and a unit tall and thick', () => {
        const fin = V.finGeometry(0.4, 0.7);
        const corners = cornersOf(fin);
        expect(corners).toHaveLength(8);
        const root = corners.filter((c) => c[1] === -0.5).map((c) => c[0]);
        const tip = corners.filter((c) => c[1] === 0.5).map((c) => c[0]);
        expect(root).toHaveLength(4);
        expect(tip).toHaveLength(4);
        expect(Math.max(...root) - Math.min(...root)).toBeCloseTo(1, 12);
        expect(Math.max(...tip) - Math.min(...tip)).toBeCloseTo(0.4, 6);
        // Its leading edge is raked back (toward -x) by the sweep, and its
        // trailing edge by more: NEITHER EDGE IS UPRIGHT, which is what a
        // leaned box could never be.
        expect(Math.max(...tip)).toBeCloseTo(Math.max(...root) - 0.7, 6);
        expect(Math.min(...tip)).toBeCloseTo(Math.min(...root) - 0.1, 6);
        expect(new Set(corners.map((c) => c[2]))).toEqual(new Set([0.5, -0.5]));
        // A different cut is a different shape.
        const blunt = cornersOf(V.finGeometry(0.8, 0.1)).filter((c) => c[1] === 0.5).map((c) => c[0]);
        expect(Math.max(...blunt) - Math.min(...blunt)).toBeCloseTo(0.8, 6);
    });

    test('IT IS A SOLID SEEN FROM OUTSIDE: every face of it is wound to face away from its middle', () => {
        // (The page draws one side of a face. Wound inward, a fin would be
        // invisible from wherever it was looked at.)
        const flat = V.finGeometry(0.34, 0.6).toNonIndexed();
        const at = flat.getAttribute('position');
        expect(at.count).toBe(36);
        const a = new THREE.Vector3();
        const b = new THREE.Vector3();
        const c = new THREE.Vector3();
        const middle = new THREE.Vector3();
        for (let i = 0; i < at.count; i++) middle.add(a.fromBufferAttribute(at, i));
        middle.divideScalar(at.count);
        for (let i = 0; i < at.count; i += 3) {
            a.fromBufferAttribute(at, i);
            b.fromBufferAttribute(at, i + 1);
            c.fromBufferAttribute(at, i + 2);
            const normal = b.clone().sub(a).cross(c.clone().sub(a));
            expect(normal.length()).toBeGreaterThan(1e-6);
            const out = a.clone().add(b).add(c).divideScalar(3).sub(middle);
            expect(normal.dot(out)).toBeGreaterThan(0);
        }
    });

    test('a part that says it is a fin is drawn as one, and a box and a tube are still themselves', () => {
        const part = (shape, extra = {}) => ({ shape, size: [1, 1, 1], at: [0, 0, 0], turn: [0, 0, 0], tone: 1, color: null, ...extra });
        expect(V.partGeometry(part('fin', { taper: 0.4, sweep: 0.5 })).getAttribute('position').count).toBe(8);
        expect(V.partGeometry(part('box')).getAttribute('position').count).toBe(24);
        expect(V.partGeometry(part('tube', { taper: 1, sides: 10 })).getAttribute('position').count).toBeGreaterThan(24);
    });

    test('THE AIRLINER\'S TAIL, FROM THE SIDE: its top is a third as long as its foot and well behind it, so no edge of it stands upright', () => {
        const a = CONFIG.world.airliner;
        const fins = L.airlinerParts(a).filter((part) => part.shape === 'fin');
        // The fin, two halves of a tailplane, and two wings.
        expect(fins).toHaveLength(5);
        const upright = fins.filter((part) => part.turn.every((t) => t === 0));
        expect(upright).toHaveLength(1);
        const corners = cornersOf(V.solidOf(upright, a.color));
        const top = Math.max(...corners.map((c) => c[1]));
        const foot = Math.min(...corners.map((c) => c[1]));
        const along = (y) => corners.filter((c) => Math.abs(c[1] - y) < 1e-4).map((c) => c[0]);
        const topSpan = [Math.min(...along(top)), Math.max(...along(top))];
        const footSpan = [Math.min(...along(foot)), Math.max(...along(foot))];
        expect(top - foot).toBeCloseTo(a.fin, 4);
        expect(footSpan[1] - footSpan[0]).toBeCloseTo(a.finLength, 4);
        expect(topSpan[1] - topSpan[0]).toBeLessThan((footSpan[1] - footSpan[0]) * 0.5);
        // The nose is toward +x, so "back" is toward -x: the top's front is
        // well behind the foot's front, and its back behind the foot's back.
        expect(topSpan[1]).toBeLessThan(footSpan[1] - a.finLength * 0.4);
        expect(topSpan[0]).toBeLessThan(footSpan[0]);
        // And the whole of it is at the tail end of the aircraft.
        expect(footSpan[1]).toBeLessThan(-a.length * 0.25);
        // Every part that is a fin is cut that way: its tip is carried back
        // by more than it is shorter, so both of its edges rake back.
        for (const cut of Object.values(a.sweep)) expect(cut.sweep + cut.taper).toBeGreaterThan(1);
        // The wings narrow to their tips and are swept the same way: the
        // tip of each is behind its root and under half as long.
        const wings = fins.filter((part) => part.size[1] > a.wing * 0.4);
        expect(wings).toHaveLength(2);
        for (const wing of wings) {
            const c = cornersOf(V.solidOf([wing], a.color));
            const far = Math.max(...c.map((p) => Math.abs(p[2])));
            const near = Math.min(...c.map((p) => Math.abs(p[2])));
            const xs = (z) => c.filter((p) => Math.abs(Math.abs(p[2]) - z) < 1e-3).map((p) => p[0]);
            expect(Math.max(...xs(far)) - Math.min(...xs(far))).toBeLessThan((Math.max(...xs(near)) - Math.min(...xs(near))) * 0.5);
            expect(Math.max(...xs(far))).toBeLessThan(Math.max(...xs(near)) - 5);
            expect(far).toBeCloseTo(a.wing / 2, 3);
        }
        // What is left of a flattened one keeps its fin, lying down.
        expect(L.airlinerParts(a, true).filter((part) => part.shape === 'fin')).toHaveLength(1);
    });
});
