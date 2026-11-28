// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The warship in the bay (www/titan/js/navy.js and navyview.js, Steve's
 * request of 2026-11-25: "a warship in the bay firing its main guns").
 *
 * Where it lies is a matter of the eye and of the water: all of it on open
 * water, lying across the line of sight, outside every lane, clear of the
 * wheel, and seen over the berm. What it does decides nothing: it fires
 * only while a titan is out, on the same schedule every run, at marks in
 * the city far beyond any lane, and every shot and landing is told to the
 * sound as it is drawn.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const NV = await import('../www/titan/js/navy.js');
const { shipAt } = await import('../www/titan/js/sea.js');
const { isLand } = await import('../www/titan/js/world.js');
const { buildLanes } = await import('../www/titan/js/field.js');
const { fovFor } = await import('../www/titan/js/stage.js');
const { trenchBags } = await import('../www/titan/js/soldiers.js');

const N = CONFIG.navy;
const S = N.ship;
const DEG = Math.PI / 180;
const EYE = [0, CONFIG.seat.eyeHeight, 0];
const bearingOf = (x, z) => Math.atan2(x, -z);
const calm = shipAt(0, CONFIG.weather.sea.calm, CONFIG, S);

describe('WHERE IT LIES', () => {
    /** Points round the hull and a margin, in the world. */
    const outline = (margin) => {
        const fx = Math.sin(S.heading);
        const fz = -Math.cos(S.heading);
        const out = [];
        for (let a = -S.length / 2 - margin; a <= S.length / 2 + margin; a += 8) {
            for (const s of [-S.beam / 2 - margin, 0, S.beam / 2 + margin]) out.push([S.x + fx * a - fz * s, S.z + fz * a + fx * s]);
        }
        return out;
    };

    test('ON OPEN WATER: every part of it and twenty meters round it is off the land and off the city\'s ground', () => {
        const dry = outline(20).filter(([x, z]) => isLand(x, z, CONFIG));
        expect(dry).toEqual([]);
    });

    test('ACROSS THE LINE OF SIGHT, as a long thing seen from a seat that never moves must be: broadside to the gun', () => {
        const bearing = bearingOf(S.x, S.z);
        // A quarter turn from its bearing, one way or the other.
        expect(Math.abs(Math.abs(NV.wrap(S.heading - bearing)) - Math.PI / 2)).toBeLessThan(5 * DEG);
    });

    test('CLEAR OF EVERY LANE until the line, so a walking titan is never in front of it or behind it (one at the line, close by, stands in front of everything); and clear of the freighter and the wheel', () => {
        const bearings = outline(0).map(([x, z]) => Math.abs(bearingOf(x, z)));
        const nearest = Math.min(...bearings);
        for (const lane of buildLanes(CONFIG)) {
            // Every lane's ground but its last tenth, which for the
            // leftmost is the last 150 meters, where it turns in to the line.
            let widest = 0;
            for (let u = 0; u <= 0.9; u += 0.05) {
                widest = Math.max(widest, Math.abs(bearingOf(lane.from.x + lane.dir.x * lane.length * u, lane.from.z + lane.dir.z * lane.length * u)));
            }
            expect([lane.id, nearest > widest + 5 * DEG]).toEqual([lane.id, true]);
        }
        expect(Math.hypot(S.x - CONFIG.sea.ship.x, S.z - CONFIG.sea.ship.z)).toBeGreaterThan(250);
        const wheel = CONFIG.city.wheel.sites[CONFIG.city.wheel.site];
        expect(Math.hypot(S.x - wheel.x, S.z - wheel.z)).toBeGreaterThan(250);
    });

    test('OUT OF THE FRAME AT REST, where the titans come, and all of it in the frame turned to the flank', () => {
        const bearings = outline(0).map(([x, z]) => bearingOf(x, z));
        const across = Math.atan(Math.tan(fovFor(16 / 9, CONFIG.lens) / 2 * DEG) * 16 / 9);
        // At rest: none of it.
        expect(Math.min(...bearings.map(Math.abs))).toBeGreaterThan(across);
        // Turned as far as the seat goes toward it: all of it.
        const side = Math.sign(S.x);
        const turned = side * CONFIG.seat.yawLimit;
        for (const b of bearings) expect(Math.abs(b - turned)).toBeLessThan(across);
    });

    test('NOTHING ON THE AIRFIELD STANDS BETWEEN IT AND THE SEAT: no hangar, tank, tower or neighbor\'s gun at its bearings and nearer', () => {
        const bearings = outline(0).map(([x, z]) => bearingOf(x, z));
        const lo = Math.min(...bearings) - 2 * DEG;
        const hi = Math.max(...bearings) + 2 * DEG;
        const W = CONFIG.world;
        const standing = [
            ...W.hangars.map((h) => ({ x: h.x, z: h.z, half: Math.max(h.width, h.depth) / 2 })),
            ...W.tanks.map((t) => ({ x: t.x, z: t.z, half: 10 })),
            { x: W.tower.x, z: W.tower.z, half: 12 },
            ...CONFIG.ambient.guns.spots.map((g) => ({ x: g.x, z: g.z, half: 3 }))
        ];
        for (const thing of standing) {
            const range = Math.hypot(thing.x, thing.z);
            const spread = Math.atan2(thing.half, range);
            const b = bearingOf(thing.x, thing.z);
            const between = b + spread > lo && b - spread < hi;
            expect([thing.x, thing.z, between]).toEqual([thing.x, thing.z, false]);
        }
    });

    test('NEARER THAN THE FREIGHTER, AND NOT IN FRONT OF IT (Steve, 2026-11-25: the two traded places): their bearings from the seat do not overlap', () => {
        const F = CONFIG.sea.ship;
        const span = (ship) => {
            const fx = Math.sin(ship.heading);
            const fz = -Math.cos(ship.heading);
            const bearings = [];
            for (const a of [-ship.length / 2, ship.length / 2]) {
                for (const s of [-ship.beam / 2, ship.beam / 2]) bearings.push(bearingOf(ship.x + fx * a - fz * s, ship.z + fz * a + fx * s));
            }
            return [Math.min(...bearings), Math.max(...bearings)];
        };
        expect(Math.hypot(S.x, S.z)).toBeLessThan(Math.hypot(F.x, F.z));
        const [lo, hi] = span(S);
        const [flo, fhi] = span(F);
        expect(fhi < lo || flo > hi).toBe(true);
    });

    test('SEEN OVER THE BERM: its deck stands above the berm\'s front lip at its bearing, and its waterline too', () => {
        const range = Math.hypot(S.x, S.z);
        const bearing = bearingOf(S.x, S.z);
        const ridge = CONFIG.world.ridge;
        // The berm's top runs `front` meters ahead of the seat, so the lip at
        // this bearing is that far ahead along it.
        const lip = Math.atan2(ridge.top - EYE[1], -ridge.front / Math.cos(bearing));
        const waterline = Math.atan2(CONFIG.sea.level - EYE[1], range);
        expect(waterline).toBeGreaterThan(lip + 1 * DEG);
    });

    test('SEEN OVER THE TRENCH\'S SANDBAGS: at every bearing it spans, its deck stands above every bag there (at the freighter\'s old spot it did not, and only its funnels and bridge showed)', () => {
        const T = CONFIG.world.soldiers.trench;
        const bags = trenchBags(CONFIG.world.soldiers, CONFIG.world.ridge.top).map((bag) => {
            const range = Math.hypot(bag.x, bag.z);
            return {
                bearing: bearingOf(bag.x, bag.z),
                half: Math.atan2(T.bag[0] / 2, range),
                top: Math.atan2(bag.y + T.bag[1] / 2 - EYE[1], range)
            };
        });
        const deckY = CONFIG.sea.level + S.hull - S.draft;
        let checked = 0;
        for (const [x, z] of outline(0)) {
            const bearing = bearingOf(x, z);
            const deck = Math.atan2(deckY - EYE[1], Math.hypot(x, z));
            for (const bag of bags) {
                if (Math.abs(bag.bearing - bearing) > bag.half) continue;
                checked += 1;
                expect([x, z, deck > bag.top]).toEqual([x, z, true]);
            }
        }
        // The bags do stand at its bearings, so this was asked of something.
        expect(checked).toBeGreaterThan(10);
    });

    test('it rides the same swell as the freighter: lifted and tipped by the waves, and more in the storm', () => {
        const heights = [];
        const tips = [];
        for (let t = 0; t < 30; t += 0.5) {
            const at = shipAt(t, CONFIG.weather.sea.full, CONFIG, S);
            heights.push(at.y);
            tips.push(Math.abs(at.pitch) + Math.abs(at.roll));
        }
        expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.3);
        expect(Math.max(...tips)).toBeGreaterThan(0.002);
        expect(calm.x).toBe(S.x);
        expect(calm.heading).toBe(S.heading);
    });
});

describe('WHAT IT DOES', () => {
    test('THE SAME SALVOS AT THE SAME MOMENTS EVERY RUN: the first at the config\'s, then every so often within its range', () => {
        expect(NV.salvoTime(0, N.fire)).toBe(N.fire.first);
        for (let k = 1; k < 30; k++) {
            const gap = NV.salvoTime(k, N.fire) - NV.salvoTime(k - 1, N.fire);
            expect(gap).toBeGreaterThanOrEqual(N.fire.every[0]);
            expect(gap).toBeLessThanOrEqual(N.fire.every[1]);
        }
        expect(NV.salvoTime(7, N.fire)).toBe(NV.salvoTime(7, N.fire));
        // The turrets one after another, and each shell down a flight later.
        expect(NV.shotTime(3, 2, N) - NV.shotTime(3, 0, N)).toBeCloseTo(2 * N.fire.ripple, 12);
        expect(NV.landTime(3, 1, N) - NV.shotTime(3, 1, N)).toBeCloseTo(N.shells.flight, 9);
    });

    test('ITS SHELLS COME DOWN IN THE CITY, far beyond any lane and never on a titan\'s own ground, so they are never taken for the visitor\'s air strike', () => {
        for (let k = 0; k < 60; k++) {
            for (let i = 0; i < N.turrets.length; i++) {
                const p = NV.shellPoint(k, i, N);
                const range = Math.hypot(p[0], p[2]);
                expect(range).toBeGreaterThan(CONFIG.stages.release + 400);
                expect(range).toBeLessThan(CONFIG.lens.far);
                expect(isLand(p[0], p[2], CONFIG)).toBe(true);
                expect(Math.abs(bearingOf(p[0], p[2]))).toBeLessThan(35 * DEG);
            }
        }
    });

    test('A TURRET TRAINS THE SHORT WAY ROUND, no faster than it can, and comes to rest on its mark', () => {
        expect(NV.trainToward(0, 1, 0.1)).toBeCloseTo(0.1, 12);
        expect(NV.trainToward(3, -3, 0.1)).toBeGreaterThan(3);
        expect(NV.trainToward(0.5, 0.52, 0.1)).toBe(0.52);
        const at = NV.turretWorld(calm, N.turrets[0], N);
        const want = NV.bearingTo(at, NV.markOf(0, N));
        let yaw = S.heading;
        for (let i = 0; i < 600; i++) yaw = NV.trainToward(yaw, want, N.turret.turn / 60);
        expect(yaw).toBeCloseTo(want, 9);
    });

    test('a turret is where the ship carries it: on the deck, toward the bow by its place, and its muzzles out along the way it points', () => {
        const fore = NV.turretWorld(calm, N.turrets[0], N);
        const aft = NV.turretWorld(calm, N.turrets[2], N);
        // The bow is the heading's way.
        const way = [Math.sin(S.heading), -Math.cos(S.heading)];
        const d = [fore[0] - aft[0], fore[2] - aft[2]];
        expect((d[0] * way[0] + d[1] * way[1]) / Math.hypot(...d)).toBeCloseTo(1, 6);
        expect(Math.hypot(...d)).toBeCloseTo(N.turrets[0].along - N.turrets[2].along, 6);
        expect(fore[1]).toBeCloseTo(calm.y + S.hull - S.draft + 0.5 + N.turrets[0].lift, 9);
        const muzzle = NV.muzzleOf(fore, 0.3, N);
        const reach = N.turret.size[2] / 2 + N.turret.barrel;
        expect(Math.hypot(muzzle.point[0] - fore[0], muzzle.point[2] - fore[2])).toBeCloseTo(Math.cos(N.turret.elevation) * reach, 9);
        expect(muzzle.dir[1]).toBeGreaterThan(0);
        expect(Math.atan2(muzzle.dir[0], -muzzle.dir[2])).toBeCloseTo(0.3, 9);
    });

    test('the barrels kick back at once and run out slowly, and the dust rises', () => {
        expect(NV.recoilOf(0, N.fire)).toBe(N.fire.kick);
        expect(NV.recoilOf(N.fire.settle / 2, N.fire)).toBeCloseTo(N.fire.kick / 2, 9);
        expect(NV.recoilOf(N.fire.settle, N.fire)).toBe(0);
        expect(NV.recoilOf(-1, N.fire)).toBe(0);
        const dust = NV.shellDust([0, 30, -1500], 5, N.shells.dust);
        expect(dust).toHaveLength(N.shells.dust.puffs);
        for (const puff of dust) expect(puff.v[1]).toBeGreaterThan(0);
    });
});

describe('as it is drawn, on real three.js', () => {
    let THREE;
    beforeAll(async () => {
        THREE = await loadRealThree();
        globalThis.THREE = THREE;
    });
    afterAll(() => { delete globalThis.THREE; });

    const make = (options = {}) => {
        const { createNavyView } = options.module;
        const scene = new THREE.Scene();
        const emitted = [];
        const view = createNavyView(scene, CONFIG, { motes: { emit: (list, time) => emitted.push({ list, time }) }, ...options.more });
        return { scene, view, emitted };
    };
    const out = [{ living: true, out: true, range: 600, chest: [0, 40, -600] }];
    const play = (view, from, to, titans = out, more = {}) => {
        for (let t = from; t <= to; t += 1 / 30) view.sync({ time: t, clock: t, delta: 1 / 30, titans, strength: 0.65, ...more });
    };

    /** Each part's box in the ship's own frame, from the geometry drawn. */
    const boundsOf = async (parts) => {
        const { partGeometry } = await import('../www/titan/js/landmarkview.js');
        return parts.map((part) => {
            const geometry = partGeometry(part);
            geometry.applyMatrix4(new THREE.Matrix4().compose(
                new THREE.Vector3(...part.at),
                new THREE.Quaternion().setFromEuler(new THREE.Euler(...part.turn)),
                new THREE.Vector3(...part.size)
            ));
            geometry.computeBoundingBox();
            return { part, box: geometry.boundingBox };
        });
    };
    /** Whether something in `all` but `self` holds up the point (x, y, z). */
    const held = (all, self, x, y, z) => all.some(({ box }) => box !== self
        && x >= box.min.x && x <= box.max.x && z >= box.min.z && z <= box.max.z
        && y >= box.min.y - 0.05 && y <= box.max.y + 0.05);

    test('EVERYTHING ON IT STANDS ON SOMETHING (Steve\'s QA, 2026-11-27: "the turrets and smokestacks are floating above the hull"): every part out of the water rests on another at its middle, and a funnel, the mast or a barbette across the whole of its foot', async () => {
        const all = await boundsOf(NV.warshipParts(N));
        const above = S.hull - S.draft;
        let tubes = 0;
        for (const { part, box } of all) {
            if (box.min.y <= 0) continue;
            const y = box.min.y;
            const mx = (box.min.x + box.max.x) / 2;
            const mz = (box.min.z + box.max.z) / 2;
            expect({ part: part.at, held: held(all, box, mx, y, mz) }).toEqual({ part: part.at, held: true });
            if (part.shape !== 'tube') continue;
            tubes += 1;
            for (const u of [0.1, 0.5, 0.9]) {
                for (const v of [0.1, 0.5, 0.9]) {
                    const x = box.min.x + (box.max.x - box.min.x) * u;
                    const z = box.min.z + (box.max.z - box.min.z) * v;
                    expect({ part: part.at, u, v, held: held(all, box, x, y, z) }).toEqual({ part: part.at, u, v, held: true });
                }
            }
        }
        // Two funnels, the mast, and a barbette a turret.
        expect(tubes).toBe(3 + N.turrets.length);
        // The funnels lean aft: their tops toward the stern, +z.
        const funnels = all.filter(({ part }) => part.shape === 'tube' && part.color === S.dark && part.size[0] > 2);
        expect(funnels).toHaveLength(2);
        for (const { part } of funnels) expect(part.turn[0]).toBeGreaterThan(0);
        expect(above).toBeGreaterThan(0);
    });

    test('EVERY TURRET STANDS ON ITS BARBETTE, the raised one too: a part of the hull under its middle from below the deck up into its floor', async () => {
        const all = await boundsOf(NV.warshipParts(N));
        const deck = S.hull - S.draft + 0.5;
        for (const turret of N.turrets) {
            const [x, floor, z] = NV.turretLocal(turret, N);
            const under = all.filter(({ box }) => x >= box.min.x && x <= box.max.x && z >= box.min.z && z <= box.max.z
                && box.min.y <= deck && box.max.y >= floor && box.max.y <= floor + N.turret.size[1] / 2);
            expect({ turret, borne: under.length > 0 }).toEqual({ turret, borne: true });
            expect(floor).toBeGreaterThanOrEqual(deck - 1e-9);
        }
        // And the turret itself turns: no barbette in what turns.
        expect(NV.turretParts(N.turret).some((part) => part.shape === 'tube')).toBe(false);
    });

    test('A HULL, THREE TURRETS AND THEIR BARRELS, riding where the swell has it, and every solid thing takes the fog', async () => {
        const module = await import('../www/titan/js/navyview.js');
        const { scene, view } = make({ module });
        const names = [];
        scene.traverse((o) => { if (o.isMesh) names.push(o.name); });
        expect(names.filter((n) => n === 'warship')).toHaveLength(1);
        expect(names.filter((n) => n === 'warship-turret')).toHaveLength(N.turrets.length);
        expect(names.filter((n) => n === 'warship-barrel')).toHaveLength(N.turrets.length * N.turret.barrels);
        expect(view.hull.material.fog).toBe(true);
        view.sync({ time: 0, clock: 12, delta: 0, titans: [], strength: 0.65, sea: CONFIG.weather.sea.full });
        const at = shipAt(12, CONFIG.weather.sea.full, CONFIG, S);
        expect(view.ship.position.y).toBeCloseTo(at.y, 9);
        // A turret drawn where navy.js says it is, but for the tilt navy.js
        // leaves out (it aims as if the deck were level): no further off
        // than the swell's pitch and roll carry a point that far from the
        // ship's middle.
        view.ship.updateMatrixWorld(true);
        const drawn = new THREE.Vector3();
        view.turrets[0].mount.getWorldPosition(drawn);
        const said = NV.turretWorld(at, N.turrets[0], N);
        const tilt = Math.abs(at.pitch) + Math.abs(at.roll);
        expect(tilt).toBeGreaterThan(0);
        expect(drawn.distanceTo(new THREE.Vector3(...said))).toBeLessThan(Math.hypot(...NV.turretLocal(N.turrets[0], N)) * tilt + 0.05);
    });

    test('IT FIRES ONLY WHILE A TITAN IS OUT OF THE GROUND: a quiet field is quiet, and nothing is saved up for later', async () => {
        const module = await import('../www/titan/js/navyview.js');
        const { view } = make({ module });
        play(view, 0, 60, []);
        play(view, 60, 60.1, [{ living: true, out: false, range: 700 }]);
        expect(view.state()).toMatchObject({ salvos: 0, shots: 0 });
        expect(view.takeHeard()).toEqual([]);
        play(view, 60.1, 60 + N.fire.every[1] + 1);
        expect(view.state().salvos).toBe(1);
    });

    test('A SALVO: each turret in its turn, a flash and smoke at its muzzles, its barrels kicked back, and its shells down a flight later, every one told to the sound once', async () => {
        const module = await import('../www/titan/js/navyview.js');
        const { view, emitted } = make({ module });
        const first = NV.salvoTime(0, N.fire);
        play(view, 0, first + 0.05);
        // The first turret's flash, as it fires.
        expect(view.state().shots).toBe(1);
        expect(view.bursts.active()).toBe(1);
        play(view, first + 0.05, first + N.fire.ripple * N.turrets.length + 0.1);
        expect(view.state().shots).toBe(N.turrets.length);
        expect(view.state().back.every((b) => b > 0)).toBe(true);
        expect(emitted.length).toBe(N.turrets.length);
        let heard = view.takeHeard();
        expect(heard.map((h) => h.kind)).toEqual(Array(N.turrets.length).fill('naval'));
        play(view, first + N.fire.ripple * N.turrets.length + 0.1, first + N.fire.ripple * N.turrets.length + N.shells.flight + 0.2);
        heard = view.takeHeard();
        expect(heard.map((h) => h.kind)).toEqual(Array(N.turrets.length).fill('shellfall'));
        heard.forEach((h, i) => expect(h.point).toEqual(NV.shellPoint(0, i, N)));
        expect(view.state().landed).toBe(N.turrets.length);
        expect(view.takeHeard()).toEqual([]);
    });

    test('its turrets are trained on the next salvo\'s mark before it fires', async () => {
        const module = await import('../www/titan/js/navyview.js');
        const { view } = make({ module });
        play(view, 0, NV.salvoTime(0, N.fire) - 0.1);
        view.state().yaw.forEach((yaw, i) => {
            const want = NV.bearingTo(NV.turretWorld(shipAt(NV.salvoTime(0, N.fire) - 0.1, CONFIG.weather.sea.calm, CONFIG, S), N.turrets[i], N), NV.markOf(0, N));
            expect(Math.abs(NV.wrap(yaw - want))).toBeLessThan(0.02);
        });
    });

    test('UNDER CALMER EFFECTS no flash at all, though it still fires, smokes and is heard; a new run is quiet and every barrel is home', async () => {
        const module = await import('../www/titan/js/navyview.js');
        const { view, emitted } = make({ module });
        play(view, 0, NV.salvoTime(0, N.fire) + 0.05, out, { calm: true });
        // The first turret has just fired, and there is no flash.
        expect(view.state().shots).toBe(1);
        expect(view.bursts.active()).toBe(0);
        play(view, NV.salvoTime(0, N.fire) + 0.05, NV.salvoTime(0, N.fire) + 1.5, out, { calm: true });
        expect(view.state().shots).toBe(N.turrets.length);
        expect(view.bursts.active()).toBe(0);
        expect(emitted.length).toBe(N.turrets.length);
        expect(view.takeHeard().length).toBe(N.turrets.length);
        view.reset();
        expect(view.state()).toMatchObject({ salvos: 0, shots: 0, landed: 0, inAir: 0 });
        expect(view.state().back.every((b) => b === 0)).toBe(true);
        expect(view.takeHeard()).toEqual([]);
        // And the new run's first salvo comes when the first one always does.
        play(view, 0, NV.salvoTime(0, N.fire) + 0.05);
        expect(view.state().shots).toBe(1);
    });

    test('a QA address has it fire with no titan out', async () => {
        const module = await import('../www/titan/js/navyview.js');
        const { view } = make({ module, more: { always: true } });
        play(view, 0, NV.salvoTime(0, N.fire) + 1.5, []);
        expect(view.state().shots).toBe(N.turrets.length);
    });
});
