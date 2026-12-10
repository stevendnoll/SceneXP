// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The airfield (www/titan/js/world.js): where the land ends, what stands on
 * it, and whether a titan can walk it.
 *
 * THE SETTING MOVED NO RULE (TASKS E1). The lanes, the standing spots and
 * the distances are as T0 to T4 measured them, and the land is whatever the
 * lanes need, and a margin. So the claim worth holding is not a number in
 * the config. It is that EVERY TITAN OF EVERY RUN, walked down its own lane
 * through its walk and its strikes by the rules themselves, never puts a
 * living foot over water and never touches anything that is meant to stay
 * standing. The airliners and the light masts are meant to be walked
 * through, and are left out of that.
 *
 * Mostly arithmetic. What is BUILT is checked on real three.js at the end.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const {
    laneAside, landHalf, onSpit, isLand, spitRows, stripeSpots, barSpots, lightSpots, barricadeSpots, mastSpots,
    seawallSpots, landPositions, buildWorld, runwayMarks, flattenSpots
} = await import('../www/titan/js/world.js');
const { pavedSpots, capSpots } = await import('../www/titan/js/landmarks.js');
const { createTitan, stepTitan, poseOf } = await import('../www/titan/js/titans.js');
const { framesOf, buildOf } = await import('../www/titan/js/rig.js');
const { shapesOf, cornersOf } = await import('../www/titan/js/zones.js');
const { buildLanes } = await import('../www/titan/js/field.js');
const { wheelSpan, cityShore } = await import('../www/titan/js/skyline.js');
const { buildScene } = await import('../www/titan/js/stage.js');

const DEG = Math.PI / 180;
const W = CONFIG.world;
// An eighth of a second: a titan walks a meter in that, and a fist comes
// down about ten.
const DT = 1 / 8;

/** Every kind in every lane that any difficulty's list sends. */
function authored() {
    const pairs = new Map();
    for (const level of ['easy', 'medium', 'hard']) {
        for (const entry of CONFIG.waves[level]) pairs.set(`${entry.kind}:${entry.lane}`, { kind: entry.kind, lane: entry.lane });
    }
    return [...pairs.values()];
}

/**
 * Every corner of every box of a titan, from its release to twenty-five
 * seconds at the line (five strikes), as `{ foot, point }`.
 */
function walked(entry) {
    const titan = createTitan(1, entry, CONFIG, CONFIG.difficulty.medium, { risen: true });
    const shapes = shapesOf(titan.build);
    const out = [];
    let arrived = null;
    for (let step = 0; step < 6000; step++) {
        stepTitan(titan, DT, CONFIG, []);
        if (titan.state !== 'walking' && arrived === null) arrived = step;
        if (arrived !== null && step > arrived + 25 / DT) break;
        const placed = poseOf(titan, CONFIG);
        const frames = framesOf(titan.build, placed.pose, placed.place);
        for (const shape of shapes) {
            const foot = shape.name.startsWith('foot');
            for (const point of cornersOf(frames[shape.bone], shape)) out.push({ foot, point });
        }
    }
    return { titan, corners: out, arrived };
}

const sweeps = new Map();
const sweepOf = (entry) => {
    const key = `${entry.kind}:${entry.lane}`;
    if (!sweeps.has(key)) sweeps.set(key, walked(entry));
    return sweeps.get(key);
};

/** How far inside the land's edge a point is (negative: over water). */
const inside = (x, z) => Math.min(x + landHalf(-z, -1, CONFIG), landHalf(-z, 1, CONFIG) - x);

describe('the land is what the lanes need, and a margin', () => {
    test('a lane is as far aside as its own straight line, and no nearer the middle than its standing spot', () => {
        const release = CONFIG.stages.release;
        for (const spec of CONFIG.lanes) {
            const stand = spec.stand * Math.cos(spec.to);
            const out = release * Math.cos(spec.from);
            expect(laneAside(spec, stand, release)).toBeCloseTo(spec.stand * Math.sin(spec.to), 9);
            expect(laneAside(spec, out, release)).toBeCloseTo(release * Math.sin(spec.from), 9);
            // Half way along it is half way between.
            expect(laneAside(spec, (stand + out) / 2, release))
                .toBeCloseTo((spec.stand * Math.sin(spec.to) + release * Math.sin(spec.from)) / 2, 9);
            // Nearer than the standing spot, it is the standing spot's.
            expect(laneAside(spec, 0, release)).toBe(spec.stand * Math.sin(spec.to));
            expect(laneAside(spec, -40, release)).toBe(spec.stand * Math.sin(spec.to));
        }
    });

    test('the edge on each flank is the outermost lane on that side, plus the margin, at every depth', () => {
        const release = CONFIG.stages.release;
        for (const depth of [-60, 0, 58, 150, 300, 450, 600, 700, 760]) {
            const left = Math.max(...CONFIG.lanes.map((spec) => -laneAside(spec, depth, release)));
            const right = Math.max(...CONFIG.lanes.map((spec) => laneAside(spec, depth, release)));
            expect(landHalf(depth, -1, CONFIG)).toBeCloseTo(left + W.spit.margin, 9);
            // Past the apron the right flank is the left one's mirror.
            if (depth >= W.spit.apron.to) expect(landHalf(depth, 1, CONFIG)).toBeCloseTo(right + W.spit.margin, 9);
            else expect(landHalf(depth, 1, CONFIG)).toBeGreaterThan(right + W.spit.margin);
        }
        // The apron is all there out to where it begins to narrow.
        expect(landHalf(W.spit.apron.from, 1, CONFIG) - landHalf(W.spit.apron.from, -1, CONFIG)).toBeCloseTo(W.spit.apron.width, 9);
        expect(landHalf(0, 1, CONFIG) - landHalf(0, -1, CONFIG)).toBeCloseTo(W.spit.apron.width, 9);
    });

    test('THE WATER IS AS NEAR AS THE TITANS ALLOW: beside the line it is the outer standing spot and the margin away', () => {
        const outer = Math.max(...CONFIG.lanes.map((spec) => spec.stand * Math.sin(Math.abs(spec.to))));
        expect(landHalf(0, -1, CONFIG)).toBeCloseTo(outer + W.spit.margin, 9);
        // About 135 meters, which is inside the frame whenever the gun is on
        // an outer lane.
        expect(landHalf(0, -1, CONFIG)).toBeGreaterThan(120);
        expect(landHalf(0, -1, CONFIG)).toBeLessThan(150);
    });

    test('a point is on the spit between its edges, from behind the gun to the city\'s waterfront, and nowhere else', () => {
        expect(onSpit(0, 0, CONFIG)).toBe(true);
        expect(onSpit(0, W.spit.back - 1, CONFIG)).toBe(true);
        expect(onSpit(0, W.spit.back + 1, CONFIG)).toBe(false);
        expect(onSpit(0, -W.spit.shore + 1, CONFIG)).toBe(true);
        expect(onSpit(0, -W.spit.shore - 1, CONFIG)).toBe(false);
        const edge = landHalf(200, -1, CONFIG);
        expect(onSpit(-(edge - 1), -200, CONFIG)).toBe(true);
        expect(onSpit(-(edge + 1), -200, CONFIG)).toBe(false);
        const right = landHalf(200, 1, CONFIG);
        expect(onSpit(right - 1, -200, CONFIG)).toBe(true);
        expect(onSpit(right + 1, -200, CONFIG)).toBe(false);
        // Beyond the waterfront it is the city's ground that is land.
        expect(isLand(0, -W.spit.shore - 50, CONFIG)).toBe(true);
        expect(isLand(-(edge + 40), -200, CONFIG)).toBe(false);
        expect(cityShore(0, CONFIG)).toBe(-W.spit.shore);
    });

    test('the spit joins the city beyond where a titan is released, so every lane is on it from its first step', () => {
        expect(W.spit.shore).toBeGreaterThan(CONFIG.stages.release);
        for (const lane of buildLanes(CONFIG)) {
            expect(onSpit(lane.from.x, lane.from.z, CONFIG)).toBe(true);
            expect(onSpit(lane.to.x, lane.to.z, CONFIG)).toBe(true);
        }
    });
});

describe('EVERY TITAN OF EVERY RUN, walked by the rules', () => {
    test('the lists send eleven pairs of kind and lane, and every one arrives', () => {
        const pairs = authored();
        expect(pairs.length).toBeGreaterThanOrEqual(8);
        for (const entry of pairs) {
            const sweep = sweepOf(entry);
            expect([entry.kind, entry.lane, sweep.arrived !== null]).toEqual([entry.kind, entry.lane, true]);
            expect(sweep.corners.length).toBeGreaterThan(10000);
        }
    });

    test('NO LIVING FOOT IS EVER OVER WATER, and none comes within twenty meters of it', () => {
        const nearest = [];
        for (const entry of authored()) {
            let least = Infinity;
            for (const { foot, point } of sweepOf(entry).corners) {
                if (foot) least = Math.min(least, inside(point[0], point[2]));
            }
            nearest.push([`${entry.kind}:${entry.lane}`, least > 20]);
        }
        expect(nearest.filter(([, ok]) => !ok)).toEqual([]);
    });

    test('nothing that is meant to stay standing is touched: the control tower, the hangars, and the wheel at either place', () => {
        const solids = [
            { name: 'tower', x: W.tower.x, z: W.tower.z, hw: W.tower.cab / 2, hd: W.tower.cab / 2 },
            ...W.hangars.map((h, i) => ({ name: `hangar ${i}`, x: h.x, z: h.z, hw: h.width / 2, hd: h.depth / 2 })),
            // T6: the fuel farm, which no titan should ever wade through.
            // (Its first four tanks. The five past the jets, since Steve's
            // QA of 2026-11-25, stand beside the lanes and are trodden flat
            // now and then, as a truck is: tests/titan-landmarks.)
            ...W.tanks.slice(0, 4).map((tank, i) => ({ name: `tank ${i}`, x: tank.x, z: tank.z, hw: W.tank.across / 2, hd: W.tank.across / 2 }))
        ];
        const toSolid = (s, p) => Math.hypot(Math.max(0, Math.abs(p[0] - s.x) - s.hw), Math.max(0, Math.abs(p[2] - s.z) - s.hd));
        const toSpan = ([a, b], p) => {
            const vx = b.x - a.x;
            const vz = b.z - a.z;
            const t = Math.max(0, Math.min(1, ((p[0] - a.x) * vx + (p[2] - a.z) * vz) / (vx * vx + vz * vz)));
            return Math.hypot(p[0] - a.x - vx * t, p[2] - a.z - vz * t);
        };
        const spans = { near: wheelSpan(CONFIG, 'near'), far: wheelSpan(CONFIG, 'far') };
        const least = {};
        for (const entry of authored()) {
            for (const { point } of sweepOf(entry).corners) {
                for (const s of solids) least[s.name] = Math.min(least[s.name] ?? Infinity, toSolid(s, point));
                for (const which of ['near', 'far']) least[`wheel ${which}`] = Math.min(least[`wheel ${which}`] ?? Infinity, toSpan(spans[which], point));
            }
        }
        const close = Object.entries(least).filter(([, gap]) => !(gap > 25)).map(([name, gap]) => `${name} ${gap.toFixed(1)}`);
        expect(close).toEqual([]);
        expect(Object.keys(least).sort()).toEqual(['hangar 0', 'hangar 1', 'tank 0', 'tank 1', 'tank 2', 'tank 3', 'tower', 'wheel far', 'wheel near']);
    });
});

describe('what stands on the airfield', () => {
    test('THE RUNWAY IS THE RULER: its bars are every 150 meters, the fog is complete at the fourth pair, and a titan emerges between the second and the third', () => {
        const bars = barSpots(W.runway);
        const ranges = [...new Set(bars.map((b) => b.range))];
        expect(ranges.slice(0, 4)).toEqual([150, 300, 450, 600]);
        expect(ranges[3]).toBe(CONFIG.fog.far);
        expect(CONFIG.stages.emerged).toBeGreaterThan(ranges[1]);
        expect(CONFIG.stages.emerged).toBeLessThan(ranges[2]);
        // A pair: one each side of the centerline, clear of its stripe, and
        // on the runway.
        for (const range of ranges) {
            const pair = bars.filter((b) => b.range === range);
            expect(pair.map((b) => Math.sign(b.x)).sort()).toEqual([-1, 1]);
            for (const b of pair) {
                expect(Math.abs(b.x) - b.width / 2).toBeGreaterThan(W.runway.stripe.width);
                expect(Math.abs(b.x) + b.width / 2).toBeLessThan(W.runway.half);
                expect(b.z).toBe(-range);
            }
        }
    });

    test('the stripes run down the centerline, a stripe and a gap at a time, and stop before the runway does', () => {
        const stripes = stripeSpots(W.runway);
        const S = W.runway.stripe;
        expect(stripes.length).toBeGreaterThan(10);
        stripes.forEach((s, i) => {
            expect(s.x).toBe(0);
            expect(s.length).toBe(S.length);
            expect(-s.z).toBeCloseTo(S.from + S.length / 2 + i * (S.length + S.gap), 9);
            expect(-s.z + S.length / 2).toBeLessThanOrEqual(-W.runway.to + 1e-9);
        });
    });

    test('its edge lights stand on both edges every sixty meters', () => {
        const lights = lightSpots(W.runway);
        expect(lights.length).toBe(2 * Math.floor(-W.runway.to / W.runway.lights.every));
        for (const l of lights) expect(Math.abs(l.x)).toBe(W.runway.half);
        expect(lights.filter((l) => l.x < 0).length).toBe(lights.length / 2);
        expect(-lights[0].z).toBe(W.runway.lights.every);
    });

    test('lane three walks straight down the runway, and the runway is on the land for all of its length', () => {
        const three = CONFIG.lanes.find((spec) => spec.id === 3);
        expect(three.from).toBe(0);
        expect(three.to).toBe(0);
        for (const depth of [20, 200, 400, 600, 760]) {
            expect(landHalf(depth, -1, CONFIG)).toBeGreaterThan(W.runway.half + 50);
        }
        expect(W.runway.to).toBe(-W.spit.shore);
    });

    test('THE AIRLINERS LIE ACROSS THE FIELD where the highway did: nose to tail, on the land, nearer than a titan emerges', () => {
        const spots = barricadeSpots(W.barricade);
        expect(spots.length).toBeGreaterThanOrEqual(5);
        expect(W.barricade.range).toBeLessThan(CONFIG.stages.emerged);
        expect(W.barricade.range).toBe(300);
        for (let i = 0; i < spots.length; i++) {
            expect(spots[i].z).toBe(-W.barricade.range);
            // On the land: its nose and tail, and the tips of its wing, which
            // lies across it and so reaches nearer the gun, where the land
            // is narrower.
            expect(Math.abs(spots[i].x) + W.airliner.length / 2).toBeLessThan(landHalf(W.barricade.range, -1, CONFIG));
            expect(Math.abs(spots[i].x) + W.airliner.chord).toBeLessThan(landHalf(W.barricade.range - W.airliner.wing / 2, -1, CONFIG));
            if (i) {
                const gap = spots[i].x - spots[i - 1].x - W.airliner.length;
                expect(gap).toBeGreaterThan(0);
                expect(gap).toBeLessThan(W.airliner.length / 2);
                expect(spots[i].nose).toBe(-spots[i - 1].nose);
            }
        }
        // Everybody knows about how big an airliner is.
        expect(W.airliner.length).toBeGreaterThan(55);
        expect(W.airliner.length).toBeLessThan(75);
    });

    test('THE MASTS STAND WHERE A TITAN EMERGES, come to its hip, and the runway runs between two of them', () => {
        const spots = mastSpots(W.masts);
        expect(spots.length).toBeGreaterThanOrEqual(4);
        for (const s of spots) expect(s.z).toBe(-W.masts.range);
        expect(Math.abs(W.masts.range - CONFIG.stages.emerged)).toBeLessThan(40);
        expect(W.masts.height).toBeLessThan(buildOf('walker', CONFIG.titans).hipHeight);
        const nearest = Math.min(...spots.map((s) => Math.abs(s.x)));
        expect(nearest).toBeGreaterThan(buildOf('walker', CONFIG.titans).shoulderHalf + 10);
        expect(nearest).toBeGreaterThan(W.runway.half);
        for (const s of spots) expect(Math.abs(s.x) + W.masts.head).toBeLessThan(landHalf(W.masts.range, -1, CONFIG));
    });

    test('every lane passes at least two landmarks on its way in (PRD 7.2.4)', () => {
        // The barricade and the row of masts both cross the whole of the
        // lanes' fan, so every lane crosses both.
        for (const spec of CONFIG.lanes) {
            for (const row of [W.barricade, W.masts]) {
                const aside = Math.abs(laneAside(spec, row.range, CONFIG.stages.release));
                expect(aside).toBeLessThanOrEqual(Math.max(Math.abs(row.from), Math.abs(row.to)) + row.every / 2);
            }
        }
    });

    test('the tower and the hangars are on the land, out on the right flank, and clear of the gun\'s own position', () => {
        for (const h of W.hangars) {
            for (const dz of [-h.depth / 2, h.depth / 2]) {
                expect(landHalf(-(h.z + dz), 1, CONFIG)).toBeGreaterThan(h.x + h.width / 2);
            }
            expect(h.x - h.width / 2).toBeGreaterThan(W.ridge.width / 2);
        }
        expect(landHalf(-W.tower.z, 1, CONFIG)).toBeGreaterThan(W.tower.x + W.tower.cab / 2);
        // The one building on an airfield everybody can name, and taller
        // than the masts.
        expect(W.tower.height).toBeGreaterThan(W.masts.height);
    });

    test('the seawall follows the left edge of the land, stretch by stretch', () => {
        const rows = spitRows(CONFIG);
        const wall = seawallSpots(CONFIG);
        expect(wall).toHaveLength(rows.length - 1);
        wall.forEach((piece, i) => {
            expect(piece.x).toBeCloseTo((rows[i].left + rows[i + 1].left) / 2, 9);
            expect(piece.z).toBeCloseTo((rows[i].z + rows[i + 1].z) / 2, 9);
            expect(piece.depth).toBeGreaterThanOrEqual(W.spit.step);
            expect(piece.x).toBeLessThan(0);
        });
        // Where the edge runs straight back it is not turned, and where the
        // lanes fan out it turns with them.
        expect(wall[0].turn).toBeCloseTo(0, 9);
        expect(Math.abs(wall[wall.length - 1].turn)).toBeGreaterThan(20 * DEG);
    });

    test('the berm reaches the land\'s edge and no further', () => {
        expect(W.ridge.width / 2).toBeLessThanOrEqual(landHalf(0, -1, CONFIG) + 1e-9);
        expect(W.ridge.width / 2).toBeGreaterThan(landHalf(0, -1, CONFIG) - 5);
    });
});

describe('as it is built, on real three.js', () => {
    let THREE;
    let built;
    let world;
    beforeAll(async () => {
        THREE = await loadRealThree();
        globalThis.THREE = THREE;
        built = buildScene(CONFIG, { aspect: 16 / 9 });
        world = buildWorld(built.scene, CONFIG);
        built.scene.updateMatrixWorld(true);
    });
    afterAll(() => { delete globalThis.THREE; });

    const named = (name) => built.scene.getObjectByName(name);

    test('one box for every answer the arithmetic gives', () => {
        // The runway's paint is its stripes, its bars, its threshold and its
        // number (T6).
        expect(named('runway-paint').count).toBe(runwayMarks(W).length);
        expect(runwayMarks(W).length).toBeGreaterThan(stripeSpots(W.runway).length + barSpots(W.runway).length + 12);
        expect(named('runway-lights').geometry.getAttribute('position').count).toBe(lightSpots(W.runway).length);
        // Each kind a foot can flatten is two meshes, standing and down.
        for (const name of ['airliners', 'airliners-down']) expect(named(name).count).toBe(barricadeSpots(W.barricade).length);
        for (const name of ['masts', 'masts-down', 'mast-lamps']) expect(named(name).count).toBe(mastSpots(W.masts).length);
        for (const name of ['trucks', 'trucks-down']) expect(named(name).count).toBe(W.trucks.length);
        expect(named('hangars').count).toBe(W.hangars.length);
        expect(named('fuel-tanks').count).toBe(W.tanks.length);
        expect(named('paved').count).toBe(pavedSpots(W).length);
        expect(named('craters').count).toBe(W.craters.count);
        expect(named('parapet-cap').count).toBe(capSpots(W).length);
        expect(named('seawall').count).toBe(seawallSpots(CONFIG).length);
    });

    test('the land is one mesh: flat under the airfield, every corner of the spit on it, and rising behind the city\'s shore', () => {
        const ground = named('ground');
        const position = ground.geometry.getAttribute('position');
        expect(position.count).toBe(landPositions(CONFIG).length / 3);
        let spit = 0;
        let hill = 0;
        let highest = 0;
        for (let i = 0; i < position.count; i++) {
            const x = position.getX(i);
            const y = position.getY(i);
            const z = position.getZ(i);
            highest = Math.max(highest, y);
            if (-z <= W.spit.shore + 1e-3 && onSpit(x * 0.999, z, CONFIG)) {
                spit += 1;
                expect(y).toBe(0);
            } else if (y > 1) {
                hill += 1;
                // Only ever behind the city's own shore.
                expect(z).toBeLessThan(cityShore(x, CONFIG));
            }
        }
        expect(spit).toBeGreaterThan(100);
        expect(hill).toBeGreaterThan(100);
        // Corner Office's hill, less the quay the spit joins at.
        expect(highest).toBeCloseTo(43, 4);
        expect(ground.position.y).toBe(0);
    });

    test('the runway and its paint lie on the land and not in it, and are drawn a hair nearer than what they lie on', () => {
        const strip = new THREE.Box3().setFromObject(named('runway'));
        expect(strip.min.y).toBeCloseTo(0, 5);
        expect(strip.max.y).toBeCloseTo(W.runway.lift, 5);
        expect(strip.max.x).toBeCloseTo(W.runway.half, 4);
        expect(strip.min.z).toBeCloseTo(W.runway.to, 3);
        expect(strip.max.z).toBeCloseTo(W.runway.from, 4);
        for (const name of ['runway', 'runway-paint']) {
            expect(named(name).material.polygonOffset).toBe(true);
            expect(named(name).material.polygonOffsetFactor).toBeLessThan(0);
        }
        expect(named('runway-paint').material.polygonOffsetFactor).toBeLessThan(named('runway').material.polygonOffsetFactor);
    });

    /** One instance of an instanced mesh, as the box it fills in the world. */
    const instanceBox = (name, i) => {
        const mesh = named(name);
        const matrix = new THREE.Matrix4();
        mesh.getMatrixAt(i, matrix);
        mesh.geometry.computeBoundingBox();
        return { box: mesh.geometry.boundingBox.clone().applyMatrix4(matrix), drawn: Math.abs(matrix.determinant()) > 0, matrix };
    };

    test('an airliner is the config\'s length and span, standing on its wheels across the field, nose to tail', () => {
        const a = W.airliner;
        barricadeSpots(W.barricade).forEach((spot, i) => {
            const { box, drawn, matrix } = instanceBox('airliners', i);
            expect(drawn).toBe(true);
            expect(box.max.x - box.min.x).toBeGreaterThan(a.length - 2);
            expect(box.max.x - box.min.x).toBeLessThan(a.length + 2);
            expect(box.max.z - box.min.z).toBeGreaterThan(a.wing - 2);
            expect(box.min.y).toBeCloseTo(0, 4);
            expect(box.max.y).toBeGreaterThan(17);
            expect(box.max.y).toBeLessThan(23);
            expect((box.min.x + box.max.x) / 2).toBeGreaterThan(spot.x - 4);
            expect((box.min.x + box.max.x) / 2).toBeLessThan(spot.x + 4);
            // Its nose (built toward +x) points the way the spot says.
            const nose = new THREE.Vector3(1, 0, 0).transformDirection(matrix);
            expect(nose.x).toBeCloseTo(spot.nose, 6);
            // And nothing of its flattened self is drawn yet.
            expect(instanceBox('airliners-down', i).drawn).toBe(false);
        });
    });

    test('A TITAN KNOCKS DOWN WHAT IT WALKS THROUGH: flatten swaps the standing thing for what is left of it, and reset stands it up', () => {
        const spots = flattenSpots(CONFIG);
        const up = (name, i) => instanceBox(name, i).drawn;
        world.flatten({ kind: 'airliner', index: 2, toward: 0 });
        expect([up('airliners', 2), up('airliners-down', 2)]).toEqual([false, true]);
        expect([up('airliners', 3), up('airliners-down', 3)]).toEqual([true, false]);
        const wreck = instanceBox('airliners-down', 2).box;
        expect(wreck.max.y).toBeLessThan(13);
        expect((wreck.min.x + wreck.max.x) / 2).toBeGreaterThan(spots.airliners[2].x - 6);
        expect((wreck.min.x + wreck.max.x) / 2).toBeLessThan(spots.airliners[2].x + 6);

        // A mast falls the way it was pushed, and its lamps go out with it.
        world.flatten({ kind: 'mast', index: 1, toward: -Math.PI / 2 });
        expect([up('masts', 1), up('masts-down', 1), up('mast-lamps', 1)]).toEqual([false, true, false]);
        expect(up('mast-lamps', 0)).toBe(true);
        const fallen = instanceBox('masts-down', 1).box;
        // Toward the gun: it reaches its own height that way, and lies low.
        expect(fallen.max.z).toBeGreaterThan(spots.masts[1].z + W.masts.height * 0.9);
        expect(fallen.min.z).toBeGreaterThan(spots.masts[1].z - 8);
        expect(fallen.max.y).toBeLessThan(6);

        world.flatten({ kind: 'truck', index: 0, toward: 0 });
        expect([up('trucks', 0), up('trucks-down', 0)]).toEqual([false, true]);

        // A runway light that is out is not there to be seen.
        const lights = named('runway-lights').geometry.getAttribute('position');
        expect(lights.getY(5)).toBeCloseTo(W.runway.lights.height, 6);
        world.flatten({ kind: 'light', index: 5 });
        expect(lights.getY(5)).toBeLessThan(-100);
        expect(lights.getY(4)).toBeCloseTo(W.runway.lights.height, 6);
        // Something the world has no kind for is nothing.
        expect(() => world.flatten({ kind: 'cloud', index: 0 })).not.toThrow();
        expect(() => world.flatten({ kind: 'light', index: 999 })).not.toThrow();

        world.reset();
        expect([up('airliners', 2), up('airliners-down', 2)]).toEqual([true, false]);
        expect([up('masts', 1), up('masts-down', 1), up('mast-lamps', 1)]).toEqual([true, false, true]);
        expect([up('trucks', 0), up('trucks-down', 0)]).toEqual([true, false]);
        expect(lights.getY(5)).toBeCloseTo(W.runway.lights.height, 6);
    });

    test('the trucks stand where the config parks them, on the ground or up on the berm, and each hangar is its own size', () => {
        W.trucks.forEach((truck, i) => {
            const { box } = instanceBox('trucks', i);
            expect(box.min.y).toBeCloseTo(truck.y || 0, 4);
            expect(box.max.y - box.min.y).toBeGreaterThan(W.truck.height);
            expect(Math.hypot((box.min.x + box.max.x) / 2 - truck.x, (box.min.z + box.max.z) / 2 - truck.z)).toBeLessThan(1);
            // Parked on the land, and one on the berm is on the berm.
            expect(isLand(truck.x, truck.z, CONFIG)).toBe(true);
            if (truck.y) expect(Math.abs(truck.x)).toBeLessThan(W.ridge.width / 2);
        });
        W.hangars.forEach((hangar, i) => {
            const { box } = instanceBox('hangars', i);
            expect(box.max.y).toBeCloseTo(hangar.height, 3);
            expect(box.max.z - box.min.z).toBeCloseTo(hangar.depth, 3);
            expect(box.max.x).toBeCloseTo(hangar.x + hangar.width / 2, 3);
        });
    });

    test('what is poured and painted lies on the land and not in it: the taxiways under the runway, the craters over both, the paint over all', () => {
        const offset = (name) => named(name).material.polygonOffsetFactor;
        expect(named('paved').material.polygonOffset).toBe(true);
        expect(offset('paved')).toBeGreaterThan(offset('runway'));
        expect(offset('craters')).toBeLessThan(offset('runway'));
        expect(offset('runway-paint')).toBeLessThan(offset('craters'));
        for (const name of ['paved', 'craters']) {
            const box = new THREE.Box3().setFromObject(named(name));
            expect(box.min.y).toBeGreaterThanOrEqual(0);
            expect(box.max.y).toBeLessThan(0.2);
        }
        // Each strip in its own color.
        const tint = new THREE.Color();
        named('paved').getColorAt(0, tint);
        expect(tint.getHex()).toBe(W.apron.color);
        named('paved').getColorAt(1, tint);
        expect(tint.getHex()).toBe(W.taxiway.color);
    });

    test('the control tower stands where the config puts it: its cab of glass at its full height, its roof and mast over that', () => {
        const box = new THREE.Box3().setFromObject(named('control-tower'));
        expect(box.max.y).toBeGreaterThan(W.tower.height);
        expect(box.max.y).toBeLessThan(W.tower.height + 12);
        expect(box.min.y).toBeCloseTo(0, 5);
        const cab = new THREE.Box3().setFromObject(named('control-cab'));
        expect(cab.max.y).toBeCloseTo(W.tower.height, 4);
        expect((cab.min.x + cab.max.x) / 2).toBeCloseTo(W.tower.x, 4);
        expect((cab.min.z + cab.max.z) / 2).toBeCloseTo(W.tower.z, 4);
        expect(cab.max.x - cab.min.x).toBeGreaterThan(W.tower.cab - 0.5);
        expect(cab.max.x - cab.min.x).toBeLessThan(W.tower.cab + 0.5);
        // The glass is darker than the concrete under it.
        const shade = (name) => named(name).geometry.getAttribute('color').getX(0);
        expect(shade('control-cab')).toBeLessThan(shade('control-shaft'));
    });

    test('NOTHING IS BUILT FAR BEHIND THE SEAT: the land stops where the config says, and nothing stands behind it', () => {
        const world = named('world');
        let behind = 0;
        world.traverse((object) => {
            if (!object.geometry || object.name === 'ground') return;
            const box = new THREE.Box3().setFromObject(object);
            if (box.min.z > W.spit.back) behind += 1;
        });
        expect(behind).toBe(0);
        const ground = new THREE.Box3().setFromObject(named('ground'));
        expect(ground.max.z).toBeCloseTo(W.spit.back, 4);
    });

    test('the masts\' lamps are lit, and the runway\'s lights and they take the fog like everything else', () => {
        expect(named('mast-lamps').material.isMeshBasicMaterial).toBe(true);
        expect(named('mast-lamps').material.fog).toBe(true);
        expect(named('runway-lights').material.fog).toBe(true);
        expect(named('runway-lights').material.sizeAttenuation).toBe(true);
    });
});
