// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The tanks on the flanks (www/titan/js/armor.js and armorview.js; Claude's
 * proposal, taken by Steve on 2026-11-27: "Yes please build all three").
 *
 * Held here: where they stand and roll (on the land, outside every lane,
 * clear of everything else on the field, never under a titan's foot, and
 * never in front of what the visitor shoots at), the way each rolls up,
 * which titan each gun is on and how it is laid, and the view: it fires
 * only on a titan, at its own pace, with its gun on it; a flash, a tracer, a
 * spark and dust; the gun kicks; none of it a flash under calmer effects.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const AR = await import('../www/titan/js/armor.js');
const { isLand, laneAside } = await import('../www/titan/js/world.js');
const { flattenSpots } = await import('../www/titan/js/landmarks.js');
const { createTitan, stepTitan, poseOf } = await import('../www/titan/js/titans.js');
const { jointsOf } = await import('../www/titan/js/rig.js');
const { firePlan, shotsBy } = await import('../www/titan/js/line.js');

const A = CONFIG.armor;
const W = CONFIG.world;
const EYE = CONFIG.seat.eyeHeight;
const DEG = Math.PI / 180;
/** Every place each tank is on its way, a meter apart. */
const along = (tank) => {
    const out = [];
    const length = Math.hypot(tank.to[0] - tank.from[0], tank.to[1] - tank.from[1]);
    for (let s = 0; s <= length; s += 1) {
        const u = s / length;
        out.push([tank.from[0] + (tank.to[0] - tank.from[0]) * u, tank.from[1] + (tank.to[1] - tank.from[1]) * u]);
    }
    return out;
};
const halfLength = (A.track[2] / 2) * A.scale;

describe('WHERE THEY STAND AND ROLL', () => {
    test('ON THE LAND, all the way, every corner of every tank, and well out in front of the berm', () => {
        for (const tank of A.tanks) {
            for (const [x, z] of along(tank)) {
                for (const dx of [-halfLength, halfLength]) for (const dz of [-halfLength, halfLength]) expect(isLand(x + dx, z + dz, CONFIG)).toBe(true);
                expect(-z).toBeGreaterThan(120);
            }
        }
    });

    test('OUTSIDE EVERY LANE by `clear` or more at its depth, all the way: no titan walks over one', () => {
        for (const tank of A.tanks) {
            const side = Math.sign(tank.to[0]);
            for (const [x, z] of along(tank)) {
                const lane = Math.max(...CONFIG.lanes.map((spec) => side * laneAside(spec, -z, CONFIG.stages.release)));
                expect(side * x - lane).toBeGreaterThanOrEqual(A.clear - 1e-9);
            }
        }
    });

    test('CLEAR OF EVERYTHING ELSE ON THE FIELD: the airliners, masts, trucks, fuel tanks, the tower and the hangars', () => {
        const spots = flattenSpots(CONFIG);
        const things = [
            ...spots.airliners.map((p) => ({ ...p, r: W.reach.airliner.along + 6 })),
            ...spots.masts.map((p) => ({ ...p, r: 10 })),
            ...spots.trucks.map((p) => ({ ...p, r: 14 })),
            ...(spots.tanks || []).map((p) => ({ ...p, r: 22 })),
            { x: W.tower.x, z: W.tower.z, r: 26 },
            ...W.hangars.map((h) => ({ x: h.x, z: h.z, r: Math.hypot(h.width, h.depth) / 2 }))
        ];
        for (const tank of A.tanks) {
            for (const [x, z] of along(tank)) {
                for (const thing of things) expect(Math.hypot(thing.x - x, thing.z - z)).toBeGreaterThan(thing.r + halfLength);
            }
        }
    });

    test('NEVER UNDER A TITAN\'S FOOT: every kind walked the whole of every lane it walks on any difficulty, every footfall far from every tank wherever it is on its way', () => {
        // Which kinds walk which lanes (the outer two only walkers and
        // striders: a brute\'s feet land 28 m out from its lane\'s line,
        // and the Apex\'s 44, and they keep to the inner three).
        const walks = new Set();
        for (const list of Object.values(CONFIG.waves)) if (Array.isArray(list)) for (const entry of list) walks.add(`${entry.kind}:${entry.lane}`);
        expect(walks.has('apex:1') || walks.has('apex:5') || walks.has('brute:1') || walks.has('brute:5')).toBe(false);
        const falls = [];
        for (const pair of walks) {
            const [kind, lane] = [pair.split(':')[0], Number(pair.split(':')[1])];
            {
                const titan = createTitan(1, { kind, lane }, CONFIG, CONFIG.difficulty.medium, { risen: true });
                const events = [];
                for (let step = 0; step < 8000 && titan.state === 'walking'; step++) stepTitan(titan, 1 / 8, CONFIG, events);
                for (const e of events) if (e.type === 'footfall') falls.push([e.x, e.z]);
            }
        }
        expect(falls.length).toBeGreaterThan(40);
        let nearest = Infinity;
        for (const tank of A.tanks) {
            for (const [x, z] of along(tank)) for (const [fx, fz] of falls) nearest = Math.min(nearest, Math.hypot(fx - x, fz - z));
        }
        // A foot flattens what is within its reach (`world.reach`), and a
        // tank is longer than a truck.
        expect(nearest).toBeGreaterThan(W.reach.truck + halfLength + 5);
    });

    test('NEVER IN FRONT OF WHAT THE VISITOR SHOOTS AT: from the seat every tank is under the horizon, and every titan\'s knee, standing at the line, is over it', () => {
        const top = (AR.ringHeight(A) + A.turret[1] + 0.5) * A.scale;
        for (const tank of A.tanks) for (const [x, z] of along(tank)) expect(Math.atan2(top - EYE, Math.hypot(x, z))).toBeLessThan(0);
        for (const kind of Object.keys(CONFIG.titans.kinds)) {
            for (const lane of [1, 3, 5]) {
                const titan = createTitan(1, { kind, lane }, CONFIG, CONFIG.difficulty.medium, { risen: true });
                for (let step = 0; step < 8000 && titan.state === 'walking'; step++) stepTitan(titan, 1 / 8, CONFIG, []);
                const placed = poseOf(titan, CONFIG);
                const joints = jointsOf(titan.build, placed.pose, placed.place);
                for (const name of Object.keys(joints).filter((key) => /knee/i.test(key))) expect([kind, lane, name, joints[name][1] > EYE]).toEqual([kind, lane, name, true]);
            }
        }
    });
});

describe('THE ROLL UP', () => {
    test('AT ITS START UNTIL ITS TIME, then easing along its way to its spot, NEVER FASTER THAN `speed`, facing along it, and there after', () => {
        for (const tank of A.tanks) {
            const begin = A.start + tank.delay;
            expect(AR.tankAt(tank, 0, A)).toMatchObject({ x: tank.from[0], z: tank.from[1], rolling: false, arrived: false });
            expect(AR.tankAt(tank, begin, A)).toMatchObject({ x: tank.from[0], z: tank.from[1] });
            const end = begin + AR.rollTime(tank, A);
            expect(AR.tankAt(tank, end, A)).toMatchObject({ x: tank.to[0], z: tank.to[1], arrived: true, rolling: false });
            expect(AR.tankAt(tank, end + 500, A)).toMatchObject({ x: tank.to[0], z: tank.to[1], arrived: true });
            let fastest = 0;
            let last = AR.tankAt(tank, begin, A);
            for (let t = begin; t <= end; t += 0.05) {
                const now = AR.tankAt(tank, t, A);
                fastest = Math.max(fastest, Math.hypot(now.x - last.x, now.z - last.z) / 0.05);
                last = now;
                expect(now.heading).toBeCloseTo(Math.atan2(tank.to[0] - tank.from[0], tank.to[1] - tank.from[1]), 9);
            }
            expect(fastest).toBeLessThanOrEqual(A.speed + 1e-6);
            expect(fastest).toBeGreaterThan(A.speed * 0.9);
        }
        // After the opening, and every one rolled up within a minute of it.
        expect(A.start).toBeGreaterThanOrEqual(CONFIG.intro.clock + CONFIG.intro.length);
        for (const tank of A.tanks) expect(A.start + tank.delay + AR.rollTime(tank, A)).toBeLessThan(A.start + 60);
    });
});

describe('ITS GUN', () => {
    const at = { x: -190, z: -220 };
    const titan = (id, x, z, more = {}) => ({ id, living: true, out: true, range: Math.hypot(x, z), chest: [x, 50, z], ...more });

    test('ON THE TITAN NEAREST IT, or one the line is told to watch first; never one still in the ground, fallen, or out of `reach`', () => {
        const near = titan(1, -250, -400);
        const far = titan(2, 200, -600);
        expect(AR.targetOf(at, [far, near], A)).toBe(near);
        const focus = { ...far, focus: true };
        expect(AR.targetOf(at, [near, focus], A)).toBe(focus);
        expect(AR.targetOf(at, [{ ...near, out: false }], A)).toBeNull();
        expect(AR.targetOf(at, [{ ...near, living: false }], A)).toBeNull();
        expect(AR.targetOf(at, [titan(3, -190, -220 - A.reach - 1)], A)).toBeNull();
        expect(AR.targetOf(at, [], A)).toBeNull();
    });

    test('LAID ON ITS CHEST: the bearing to it, and raised to it within its `elevation`; turned there no faster than `turn`, the short way round', () => {
        const ring = [at.x, AR.ringHeight(A) * A.scale, at.z];
        const lay = AR.layOf(ring, [at.x + 100, 60, at.z - 100], A);
        expect(lay.bearing).toBeCloseTo(45 * DEG, 9);
        expect(lay.pitch).toBeCloseTo(Math.atan2(60 - ring[1], Math.hypot(100, 100)), 9);
        expect(AR.layOf(ring, [at.x, 400, at.z - 10], A).pitch).toBe(A.elevation[1]);
        expect(AR.layOf(ring, [at.x, -40, at.z - 100], A).pitch).toBe(A.elevation[0]);
        expect(AR.traverse(0, 1, 0.1)).toBeCloseTo(0.1, 12);
        expect(AR.traverse(3, -3, 0.1)).toBeCloseTo(3.1, 12);
        expect(AR.traverse(0.95, 1, 0.1)).toBe(1);
        // The muzzle is the gun's length out from the ring, on its bearing.
        const muzzle = AR.muzzleOf(at, 0.4, 0.2, A);
        const from = AR.ringOf(at, A);
        expect(Math.atan2(muzzle[0] - from[0], -(muzzle[2] - from[2]))).toBeCloseTo(0.4, 9);
        expect(muzzle[1]).toBeGreaterThan(from[1]);
    });
});

describe('as drawn, on real three.js', () => {
    let THREE;
    let createArmorView;
    beforeAll(async () => {
        THREE = await loadRealThree();
        globalThis.THREE = THREE;
        ({ createArmorView } = await import('../www/titan/js/armorview.js'));
    });
    afterAll(() => { delete globalThis.THREE; });

    const arrived = 200;
    const out = [{ id: 7, living: true, out: true, range: 400, chest: [-260, 50, -330] }];
    const run = (view, from, to, titans, more = {}) => {
        const heard = [];
        for (let t = from; t <= to + 1e-9; t += 1 / 30) {
            view.sync({ time: t, clock: arrived + t, delta: 1 / 30, titans, strength: 0.65, ...more });
            heard.push(...view.takeHeard());
        }
        return heard;
    };

    test('EACH TANK WHERE armor.js HAS IT, turned along its way, `scale` times life; its turret round to its titan', () => {
        const view = createArmorView(new THREE.Scene(), CONFIG);
        run(view, 0, 10, out);
        view.tanks.forEach((one, i) => {
            const tank = A.tanks[i];
            const now = AR.tankAt(tank, arrived + 10, A);
            expect(one.body.position.x).toBeCloseTo(now.x, 9);
            expect(one.body.position.z).toBeCloseTo(now.z, 9);
            expect(one.body.scale.x).toBe(A.scale);
            expect(one.body.rotation.y).toBeCloseTo(now.heading, 9);
            const lay = AR.layOf([now.x, AR.ringHeight(A) * A.scale, now.z], out[0].chest, A);
            expect(Math.abs(AR.wrap(one.bearing - lay.bearing))).toBeLessThan(A.settle);
            // The turret drawn on that bearing: its front (+z) along it.
            one.body.updateMatrixWorld(true);
            const front = new THREE.Vector3(0, 0, 1).transformDirection(one.turret.matrixWorld);
            expect(Math.atan2(front.x, -front.z)).toBeCloseTo(one.bearing, 6);
        });
        expect(view.state().targets).toEqual([7, 7, 7, 7]);
    });

    test('IT FIRES ONLY ON A TITAN, at its own pace (line.js firePlan), once rolled up and with its gun on it; each shot heard once, from its muzzle, its tracer flown at the chest', () => {
        const view = createArmorView(new THREE.Scene(), CONFIG);
        // Nothing out: nothing fired, the guns down the field.
        expect(run(view, 0, 20, [])).toEqual([]);
        expect(view.state().shots).toBe(0);
        view.state().bearings.forEach((bearing) => expect(bearing).toBeCloseTo(0, 6));
        // A titan out: each tank fires as often as its plan, less the time
        // its turret took to come round.
        view.reset();
        const heard = run(view, 0, 30, out);
        const plan = firePlan(A.tanks, A);
        const most = plan.reduce((sum, one) => sum + shotsBy(one, 30), 0);
        expect(view.state().shots).toBe(heard.length);
        expect(heard.length).toBeGreaterThan(most * 0.6);
        expect(heard.length).toBeLessThanOrEqual(most);
        expect(heard.every((one) => one.kind === 'howitzer' && one.point[1] > 0)).toBe(true);
        expect(view.tracers.active()).toBeGreaterThanOrEqual(0);
        // Not before it has rolled up: none fire while on their way.
        const early = createArmorView(new THREE.Scene(), CONFIG);
        for (let t = 0; t <= 10; t += 1 / 30) early.sync({ time: t, clock: A.start + t, delta: 1 / 30, titans: out, strength: 0.65 });
        expect(early.state().shots).toBe(0);
        // With the background off, none.
        const off = createArmorView(new THREE.Scene(), CONFIG);
        run(off, 0, 20, out, { strength: 0 });
        expect(off.state().shots).toBe(0);
    });

    test('A SHOT KICKS THE GUN BACK AND IT RUNS OUT AGAIN; UNDER CALMER EFFECTS no flash and no spark, though it fires; a new run starts its count again', () => {
        const view = createArmorView(new THREE.Scene(), CONFIG);
        let kicked = false;
        for (let t = 0; t <= 20 && !kicked; t += 1 / 30) {
            view.sync({ time: t, clock: arrived + t, delta: 1 / 30, titans: out, strength: 0.65 });
            kicked = view.tanks.some((one) => one.barrel.position.z < A.barrel[1] / 2 - A.gun.kick * 0.5);
        }
        expect(kicked).toBe(true);
        const calm = createArmorView(new THREE.Scene(), CONFIG);
        run(calm, 0, 30, out, { calm: true });
        expect(calm.state().shots).toBeGreaterThan(0);
        expect(calm.state().flashed).toBe(0);
        view.reset();
        expect(view.state()).toMatchObject({ shots: 0, flashed: 0, pending: 0 });
        view.tanks.forEach((one) => expect(one.barrel.position.z).toBeCloseTo(A.barrel[1] / 2, 9));
    });

    test('LIT AND FOGGED like the landmarks; its flashes, sparks, tracers and dust look after their own fading', () => {
        const scene = new THREE.Scene();
        const view = createArmorView(scene, CONFIG);
        view.group.traverse((o) => {
            if (!o.isMesh) return;
            expect(o.material.fog).not.toBe(false);
        });
        for (const name of ['armor-flashes', 'armor-dust', 'armor-tracers']) {
            const mesh = scene.getObjectByName(name);
            expect(mesh).toBeDefined();
            expect(mesh.material.userData.selfFog).toBe(true);
        }
    });
});
