// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The rest of the line (www/titan/js/line.js, lineview.js): the howitzers,
 * the stores, the tents and masts on the berm toward either end of it, and
 * the helicopters over its flanks.
 *
 * It is what a visitor sees at either limit of the gun, and what is held
 * here is that they DO see it, and that it gets in nothing's way: every
 * thing is on the berm and inside the frame at the limit, no two are one
 * clump, nothing stands on what was already there, nothing is ever between
 * the gun and a titan, and a gun that fires, fires by the run's own clock
 * and only while there is something to fire at.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const L = await import('../www/titan/js/line.js');
const { fovFor, acrossFor } = await import('../www/titan/js/stage.js');
const { laneAside } = await import('../www/titan/js/world.js');
const { moteAt } = await import('../www/titan/js/motes.js');

const DEG = Math.PI / 180;
const K = CONFIG.line;
const W = CONFIG.world;
const TOP = W.ridge.top;
const bearingOf = (spot) => Math.atan2(spot.x, -spot.z) / DEG;
// The furthest round the widest ordinary frame sees, at the gun's limit.
const EDGE = CONFIG.seat.yawLimit / DEG + acrossFor(16 / 9, fovFor(16 / 9, CONFIG.lens)) / 2;

/** Everything line.js stands on the berm, by kind. */
const standing = () => [
    ...K.howitzers.map((spot) => ({ kind: 'howitzer', ...spot, reach: 4.5 })),
    ...K.crates.stacks.map((spot) => ({ kind: 'stack', ...spot, reach: 3.5 })),
    ...K.tents.map((spot) => ({ kind: 'tent', ...spot, reach: 4.5 })),
    ...K.mast.spots.map((spot) => ({ kind: 'mast', ...spot, reach: 1.6 }))
];

describe('where it stands', () => {
    test('EVERYTHING IS ON THE BERM, with room round it, and the same on both flanks', () => {
        const r = W.ridge;
        for (const thing of standing()) {
            expect([thing.kind, Math.abs(thing.x) + thing.reach < r.width / 2]).toEqual([thing.kind, true]);
            expect([thing.kind, thing.z - thing.reach > r.front, thing.z + thing.reach < r.front + r.depth]).toEqual([thing.kind, true, true]);
        }
        for (const kind of ['howitzer', 'stack', 'tent', 'mast']) {
            const mine = standing().filter((thing) => thing.kind === kind);
            expect(mine.filter((thing) => thing.x < 0).length).toBe(mine.filter((thing) => thing.x > 0).length);
        }
        expect(K.howitzers.length).toBeGreaterThanOrEqual(6);
    });

    test('IT IS ALL IN THE FRAME AT THE GUN\'S LIMIT, and all of it past ninety degrees, where no titan, icon or neighbor is', () => {
        const outer = Math.max(...CONFIG.lanes.map((lane) => Math.abs(lane.to))) / DEG;
        for (const thing of standing()) {
            const bearing = Math.abs(bearingOf(thing));
            const half = Math.atan2(thing.reach, Math.hypot(thing.x, thing.z)) / DEG;
            expect([thing.kind, bearing - half > 88]).toEqual([thing.kind, true]);
            expect([thing.kind, bearing < EDGE]).toEqual([thing.kind, true]);
            expect(bearing).toBeGreaterThan(outer + 30);
        }
        // Every weapon icon hangs on a bearing far inside all of it.
        for (const level of ['easy', 'medium', 'hard']) {
            for (const icon of CONFIG.pickups[level]) expect(Math.abs(icon.bearing) / DEG).toBeLessThan(60);
        }
    });

    test('NO TWO HOWITZERS ARE ONE CLUMP: each has a bearing and a distance of its own', () => {
        for (const side of [-1, 1]) {
            const guns = K.howitzers.filter((spot) => Math.sign(spot.x) === side).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
            expect(guns).toHaveLength(3);
            for (let i = 1; i < guns.length; i++) {
                expect(Math.abs(bearingOf(guns[i]) - bearingOf(guns[i - 1]))).toBeGreaterThan(3);
                expect(Math.hypot(guns[i].x, guns[i].z) - Math.hypot(guns[i - 1].x, guns[i - 1].z)).toBeGreaterThan(12);
            }
            // The nearest is near enough to be a thing and not a mark.
            expect(Math.hypot(guns[0].x, guns[0].z)).toBeLessThan(60);
        }
    });

    test('NOTHING STANDS ON WHAT WAS THERE: clear of the trench, the neighbors\' guns, the searchlights, the parked trucks, and each other', () => {
        const trench = W.soldiers.trench;
        const was = [
            ...CONFIG.ambient.guns.spots.map((spot) => ({ ...spot, reach: CONFIG.ambient.guns.ring + 1 })),
            ...CONFIG.ambient.searchlights.spots.map((spot) => ({ ...spot, reach: 2 })),
            ...W.trucks.filter((truck) => truck.y).map((spot) => ({ ...spot, reach: W.truck.length / 2 }))
        ];
        const things = standing();
        for (const thing of things) {
            expect([thing.kind, thing.z - thing.reach > trench.z + trench.width]).toEqual([thing.kind, true]);
            for (const other of was) {
                expect([thing.kind, Math.hypot(thing.x - other.x, thing.z - other.z) > thing.reach + other.reach]).toEqual([thing.kind, true]);
            }
        }
        for (let i = 0; i < things.length; i++) {
            for (let j = i + 1; j < things.length; j++) {
                const apart = Math.hypot(things[i].x - things[j].x, things[i].z - things[j].z);
                expect([things[i].kind, things[j].kind, apart > (things[i].reach + things[j].reach) * 0.8]).toEqual([things[i].kind, things[j].kind, true]);
            }
        }
        // The visitor's own gun, and the seat, are far from all of it.
        for (const thing of things) expect(Math.hypot(thing.x, thing.z)).toBeGreaterThan(40);
    });
});

describe('the howitzers', () => {
    const Hz = K.howitzer;
    const plan = L.firePlan(K.howitzers, Hz);

    test('the same plan every run, no two guns in step, each firing every few seconds', () => {
        expect(L.firePlan(K.howitzers, Hz)).toEqual(plan);
        expect(plan).toHaveLength(K.howitzers.length);
        for (const gun of plan) {
            expect(gun.every).toBeGreaterThanOrEqual(Hz.every[0]);
            expect(gun.every).toBeLessThanOrEqual(Hz.every[1]);
            expect(gun.first).toBeGreaterThan(1);
        }
        expect(new Set(plan.map((gun) => gun.every.toFixed(3))).size).toBe(plan.length);
        const shots = [];
        for (const gun of plan) for (let t = gun.first; t < 400; t += gun.every) shots.push(t);
        shots.sort((a, b) => a - b);
        // SIX GUNS ON SIX CLOCKS DO FIRE TOGETHER NOW AND THEN, and the
        // light waits its turn: of all those shots, the ones that flash
        // are never more than two in any second, which leaves the comfort
        // rule's third for the visitor's own.
        const together = shots.filter((t, i) => i > 0 && t - shots[i - 1] < 0.1).length;
        expect(together).toBeGreaterThan(0);
        const flashes = [];
        let lastFlash = -Infinity;
        for (const t of shots) {
            if (!L.flashDue(t, lastFlash, Hz.flash)) continue;
            flashes.push(t);
            lastFlash = t;
        }
        expect(flashes.length).toBeLessThan(shots.length);
        expect(flashes.length).toBeGreaterThan(shots.length * 0.7);
        let most = 0;
        for (let i = 0; i < flashes.length; i++) {
            let n = 1;
            while (i + n < flashes.length && flashes[i + n] - flashes[i] < CONFIG.comfort.window) n += 1;
            most = Math.max(most, n);
        }
        expect(most).toBeLessThan(CONFIG.comfort.most);
        // The first flash of a run is never held back.
        expect(L.flashDue(0, -Infinity, Hz.flash)).toBe(true);
        expect(L.flashDue(1.2, 1, Hz.flash)).toBe(false);
        expect(L.flashDue(1 + Hz.flash.gap, 1, Hz.flash)).toBe(true);
        // And somewhere on the line a gun fires every couple of seconds.
        expect(shots.length / 400).toBeGreaterThan(0.4);
        expect(shots.length / 400).toBeLessThan(1.2);
    });

    test('shots are counted from the clock, so the same run fires the same shells however the frames fall', () => {
        const gun = { first: 3, every: 8 };
        expect(L.shotsBy(gun, 0)).toBe(0);
        expect(L.shotsBy(gun, 2.99)).toBe(0);
        expect(L.shotsBy(gun, 3)).toBe(1);
        expect(L.shotsBy(gun, 10.99)).toBe(1);
        expect(L.shotsBy(gun, 11)).toBe(2);
        expect(L.shotsBy(gun, 83.5)).toBe(11);
    });

    test('the barrel kicks all the way back at once and runs out slowly, and is home by the time the gun fires again', () => {
        expect(L.recoilOf(0, Hz)).toBe(Hz.kick);
        expect(L.recoilOf(Hz.settle, Hz)).toBe(0);
        expect(L.recoilOf(-1, Hz)).toBe(0);
        expect(L.recoilOf(Infinity, Hz)).toBe(0);
        expect(L.recoilOf(NaN, Hz)).toBe(0);
        let last = Hz.kick;
        for (let t = 0.02; t < Hz.settle; t += 0.02) {
            const back = L.recoilOf(t, Hz);
            expect(back).toBeLessThanOrEqual(last + 1e-12);
            last = back;
        }
        // SLOWLY: half way through, it is still about half way out, and
        // it is not home until the very end.
        expect(L.recoilOf(Hz.settle / 2, Hz)).toBeGreaterThan(Hz.kick * 0.35);
        expect(L.recoilOf(Hz.settle / 2, Hz)).toBeLessThan(Hz.kick * 0.65);
        expect(L.recoilOf(Hz.settle * 0.9, Hz)).toBeGreaterThan(0);
        expect(Hz.settle).toBeLessThan(Hz.every[0]);
        // The kick is shorter than the breech is long: nothing comes off.
        const breech = L.barrelPieces(Hz).find((piece) => piece.name === 'breech');
        expect(Hz.kick).toBeLessThan(breech.size[2]);
    });

    test('every gun points over the line and into the city, tipped up, and its muzzle is a barrel\'s length from its trunnion', () => {
        for (const spot of K.howitzers) {
            const dir = L.boreOf(spot, Hz);
            expect(Math.hypot(...dir)).toBeCloseTo(1, 12);
            // Forward, and up: never back over the tents, never level at the trench.
            expect(dir[2]).toBeLessThan(-0.7);
            expect(dir[1]).toBeGreaterThan(0.4);
            // Turned a little toward the runway's line from wherever it stands... or along it.
            expect(Math.abs(spot.yaw)).toBeLessThan(0.3);
            const muzzle = L.muzzleOf(spot, Hz, TOP);
            expect(Math.hypot(muzzle[0] - spot.x, muzzle[1] - (TOP + Hz.trunnion), muzzle[2] - spot.z)).toBeCloseTo(Hz.barrel, 9);
            // Its shell clears the heads in the trench by a long way.
            const trench = W.soldiers.trench.z;
            const t = (trench - spot.z) / dir[2];
            expect(TOP + Hz.trunnion + dir[1] * t).toBeGreaterThan(TOP + 6);
        }
        // The barrel's pieces lie along the bore, breech behind the trunnion and brake at the muzzle.
        const pieces = L.barrelPieces(Hz);
        expect(pieces.map((piece) => piece.name)).toEqual(['breech', 'barrel', 'brake']);
        expect(pieces[0].along).toBeGreaterThan(0);
        expect(pieces[1].along - pieces[1].size[2] / 2).toBeCloseTo(-Hz.barrel, 9);
        expect(pieces[2].along).toBeLessThan(-Hz.barrel * 0.9);
    });

    test('a round leaves smoke that goes on along the bore, is stopped by the air, and is carried off downwind', () => {
        const dir = [0, 0.5, -0.866];
        const smoke = L.muzzleSmoke([10, 14, -3], dir, 99, Hz.smoke);
        expect(smoke).toHaveLength(Hz.smoke.puffs);
        expect(L.muzzleSmoke([10, 14, -3], dir, 99, Hz.smoke)).toEqual(smoke);
        expect(L.muzzleSmoke([10, 14, -3], dir, 100, Hz.smoke)).not.toEqual(smoke);
        for (const puff of smoke) {
            expect(puff.at).toEqual([10, 14, -3]);
            // Thrown forward and up, mostly along the bore.
            expect(puff.v[2]).toBeLessThan(0);
            expect(puff.v[1]).toBeGreaterThan(0);
            const early = moteAt(puff, 0.3, 0);
            const late = moteAt(puff, puff.life * 0.9, 1);
            const calm = moteAt(puff, puff.life * 0.9, 0);
            expect(early.point[2]).toBeLessThan(-3);
            // The wind takes it toward +X.
            expect(late.point[0]).toBeGreaterThan(calm.point[0] + 3);
            // It never goes far: this is fifty meters from the eye.
            expect(Math.hypot(calm.point[0] - 10, calm.point[2] + 3)).toBeLessThan(15);
            expect(moteAt(puff, puff.life, 0)).toBeNull();
        }
    });

    test('nothing fires at an empty field, at a titan still in the ground, or with the background off', () => {
        const living = [{ living: true, out: true }];
        expect(L.busy(living, 0.65)).toBe(0.65);
        // Released, but nothing of it above the ground yet.
        expect(L.busy([{ living: true, out: false }], 1)).toBe(0);
        expect(L.busy([{ living: true, out: false }, { living: true, out: true }], 1)).toBe(1);
        expect(L.busy(living, 0)).toBe(0);
        expect(L.busy([], 1)).toBe(0);
        expect(L.busy([{ living: false, out: true }], 1)).toBe(0);
        expect(L.busy(living, 7)).toBe(1);
    });
});

describe('what feeds them', () => {
    test('NO CRATE FLOATS: every one above the ground has one under it, and the same stacks every time', () => {
        const crates = L.crateSpots(K.crates, TOP);
        expect(L.crateSpots(K.crates, TOP)).toEqual(crates);
        const [w, h, d] = K.crates.size;
        const whole = K.crates.stacks.reduce((sum, stack) => sum + stack.wide * stack.deep * stack.high, 0);
        expect(crates.length).toBeLessThan(whole);
        expect(crates.length).toBeGreaterThan(whole * 0.6);
        for (const crate of crates) {
            const level = Math.round((crate.y - TOP) / h - 0.5);
            expect(crate.y).toBeCloseTo(TOP + h * (level + 0.5), 9);
            expect([crate.width, crate.height, crate.depth]).toEqual([w, h, d]);
            expect(K.crates.colors).toContain(crate.color);
            if (level === 0) continue;
            const under = crates.some((other) => Math.abs(other.y - (crate.y - h)) < 1e-9 && Math.hypot(other.x - crate.x, other.z - crate.z) < 0.01);
            expect(under).toBe(true);
        }
        // More than one color, and no stack taller than a howitzer's shield.
        expect(new Set(crates.map((crate) => crate.color)).size).toBeGreaterThan(2);
        expect(Math.max(...crates.map((crate) => crate.y)) - TOP).toBeLessThan(3);
    });

    test('a mast\'s lamp winks slowly, each mast out of step, and never fast enough to trouble anyone', () => {
        const lamp = K.mast.lamp;
        // Under one wink a second, by a long way (WCAG 2.3.1 is three).
        expect(1 / lamp.every).toBeLessThan(1);
        let lit = 0;
        let changes = 0;
        let last = L.lampOn(0, 0, lamp);
        const steps = 6000;
        for (let i = 1; i <= steps; i++) {
            const on = L.lampOn(0, i * lamp.every * 10 / steps, lamp);
            if (on) lit += 1;
            if (on !== last) changes += 1;
            last = on;
        }
        expect(lit / steps).toBeCloseTo(lamp.on / lamp.every, 2);
        expect(changes).toBe(20);
        const out = Array.from({ length: 200 }, (_, i) => L.lampOn(0, i * 0.05, lamp) !== L.lampOn(1, i * 0.05, lamp));
        expect(out.some(Boolean)).toBe(true);
    });
});

describe('the helicopters', () => {
    const H = K.helis;

    test('two to a flank, one of each for a phone, each in the frame at the gun\'s limit and over the horizon', () => {
        for (const side of [-1, 1]) {
            const mine = H.spots.filter((spot) => Math.sign(spot.x) === side);
            expect(mine).toHaveLength(2);
            expect(mine.filter((spot) => spot.phone)).toHaveLength(1);
            for (const spot of mine) {
                const bearing = Math.abs(bearingOf(spot));
                // Seen with the gun at its limit, and not until it is turned most of the way there.
                expect(bearing).toBeLessThan(EDGE - 5);
                expect(bearing).toBeGreaterThan(50);
                const up = Math.atan2(spot.y - H.drift[1] - CONFIG.seat.eyeHeight, Math.hypot(spot.x, spot.z)) / DEG;
                expect(up).toBeGreaterThan(5);
                expect(up).toBeLessThan(25);
                // Drawn large enough to be a helicopter and not a mark: over two degrees long.
                expect(Math.atan2(17 * H.scale, Math.hypot(spot.x, spot.z)) / DEG).toBeGreaterThan(2);
            }
        }
    });

    test('A HELICOPTER NEVER HANGS IN FRONT OF A TITAN: every station is far outside the outermost lane, all the way down it', () => {
        const arm = CONFIG.titans.frame.shoulderHalf + CONFIG.titans.frame.upperArm;
        const widest = Math.max(...Object.values(CONFIG.titans.kinds).map((kind) => kind.height / 100 * kind.broad)) * arm;
        for (const spot of H.spots) {
            const side = Math.sign(spot.x);
            for (let dz = -H.drift[2]; dz <= H.drift[2]; dz += H.drift[2] / 2) {
                const depth = -(spot.z + dz);
                const lane = Math.max(...CONFIG.lanes.map((spec) => side * laneAside(spec, Math.max(0, depth), CONFIG.stages.release)));
                expect(L.heliAside(spot, H) - lane).toBeGreaterThan(widest + 60);
            }
            // And well over the water or the apron, not over the runway.
            expect(L.heliAside(spot, H)).toBeGreaterThan(200);
            // That number is the nearest it really comes, as it wanders: it
            // reaches it, and never passes it.
            let nearest = Infinity;
            for (let t = 0; t < 400; t += 0.25) nearest = Math.min(nearest, Math.abs(L.heliAt(spot, H.spots.indexOf(spot), t, H).point[0]));
            expect(nearest).toBeGreaterThanOrEqual(L.heliAside(spot, H) - 1e-9);
            expect(nearest).toBeLessThan(L.heliAside(spot, H) + 1);
        }
        // And every one is higher than anything the airfield stands up.
        const tall = Math.max(W.tower.height, W.masts.height, ...W.hangars.map((hangar) => hangar.height));
        for (const spot of H.spots) {
            const near = Math.hypot(spot.x - W.tower.x, spot.z - W.tower.z);
            if (near < 120) expect(spot.y - H.drift[1]).toBeGreaterThan(tall + 20);
            expect(spot.y - H.drift[1]).toBeGreaterThan(40);
        }
    });

    test('it holds its station, wandering a few meters about it, leaning the way it slides, and never the same twice', () => {
        const spot = H.spots[0];
        const seen = new Set();
        let last = L.heliAt(spot, 0, 0, H);
        for (let t = 0.1; t <= 240; t += 0.1) {
            const now = L.heliAt(spot, 0, t, H);
            expect(Math.abs(now.point[0] - spot.x)).toBeLessThanOrEqual(H.drift[0] + 1e-9);
            expect(Math.abs(now.point[1] - spot.y)).toBeLessThanOrEqual(H.drift[1] + 1e-9);
            expect(Math.abs(now.point[2] - spot.z)).toBeLessThanOrEqual(H.drift[2] + 1e-9);
            expect(Math.abs(now.roll)).toBeLessThanOrEqual(H.bank + 1e-9);
            // It moves like a thing with weight: a few meters a second at most.
            expect(Math.hypot(now.point[0] - last.point[0], now.point[1] - last.point[1], now.point[2] - last.point[2]) / 0.1).toBeLessThan(5);
            // Sliding to the right, it leans to the right.
            const sliding = now.point[0] - last.point[0];
            if (Math.abs(sliding) > 0.05) expect(Math.sign(now.roll)).toBe(Math.sign(sliding));
            seen.add(now.point.map((v) => v.toFixed(1)).join(','));
            last = now;
        }
        expect(seen.size).toBeGreaterThan(2000);
        // And two of them are never in step.
        const a = L.heliAt(spot, 0, 31, H);
        const b = L.heliAt(spot, 1, 31, H);
        expect(Math.hypot(a.point[0] - b.point[0], a.point[1] - b.point[1], a.point[2] - b.point[2])).toBeGreaterThan(1);
    });
});

describe('the shapes, on real three', () => {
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

    test('a howitzer\'s carriage stands on its wheels, its trails run out behind it, and nothing of it is taller than a soldier', () => {
        const Hz = K.howitzer;
        const box = boundsOf(L.howitzerParts(Hz));
        expect(box.min.y).toBeGreaterThan(-0.05);
        expect(box.min.y).toBeLessThan(0.1);
        expect(box.max.y).toBeLessThan(2.6);
        expect(box.max.y).toBeGreaterThan(Hz.trunnion);
        // The muzzle is toward -z, so the trails are toward +z.
        expect(box.max.z).toBeGreaterThan(Hz.trail * 0.8);
        expect(-box.min.z).toBeLessThan(1.5);
        expect(box.max.x).toBeCloseTo(-box.min.x, 3);
    });

    test('a tent stands on the ground, as wide, as tall and as long as the config says, with its ridge along its length', () => {
        const [wide, tall, long] = K.tent.size;
        const box = boundsOf(L.tentParts(K.tent));
        expect(box.min.y).toBeCloseTo(0, 3);
        expect(box.max.y).toBeCloseTo(tall, 3);
        expect(box.max.x - box.min.x).toBeCloseTo(wide, 2);
        expect(box.max.z - box.min.z).toBeGreaterThan(long - 0.01);
        expect(box.max.z - box.min.z).toBeLessThan(long + 0.3);
        // The canvas alone: its highest points are on its middle line.
        const canvas = V.solidOf([L.tentParts(K.tent)[0]], 0xffffff).getAttribute('position');
        for (let i = 0; i < canvas.count; i++) {
            if (canvas.getY(i) > tall - 0.01) expect(Math.abs(canvas.getX(i))).toBeLessThan(0.01);
        }
    });

    test('a radio mast is as tall as the config says, and a helicopter is a helicopter: longer than it is wide, its tail behind it, its rotor wider than its body', () => {
        expect(boundsOf(L.radioParts(K.mast)).max.y).toBeCloseTo(K.mast.height, 3);
        const H = K.helis;
        const body = boundsOf(L.heliParts(H));
        const long = body.max.z - body.min.z;
        const wide = body.max.x - body.min.x;
        expect(long).toBeGreaterThan(wide * 2);
        // The nose is toward -z: the long thin end is the other one.
        expect(body.max.z).toBeGreaterThan(-body.min.z * 1.5);
        const rotor = boundsOf(L.rotorParts(H.rotor));
        expect(rotor.max.x - rotor.min.x).toBeCloseTo(H.rotor.span, 3);
        expect(rotor.max.z - rotor.min.z).toBeCloseTo(H.rotor.span, 3);
        expect(H.rotor.span).toBeGreaterThan(wide);
        // The rotor turns clear of the fin, and above the engines.
        expect(H.rotor.lift).toBeGreaterThan(2.4);
        expect(H.rotor.span / 2).toBeLessThan(body.max.z - 1.5);
        // And its gun is under its nose.
        expect(H.gun.at[2]).toBeLessThan(body.min.z + 2);
        expect(H.gun.at[1]).toBeLessThan(0);
    });

    test('THE VIEW: the guns fire by the clock, only at a field with a titan on it, the barrels recoil and return, and a new run starts the plan again', async () => {
        const { createLineView } = await import('../www/titan/js/lineview.js');
        const scene = new THREE.Scene();
        const thrown = [];
        const view = createLineView(scene, CONFIG, { motes: { emit: (list, time) => thrown.push({ list, time }) } });
        const names = new Set();
        scene.traverse((object) => { if (object.material) names.add(object.name); });
        for (const name of ['howitzers', 'howitzer-barrels', 'line-crates', 'line-tents', 'line-masts', 'line-lamp', 'line-paths', 'helicopter-body', 'helicopter-rotor', 'helicopter-tail-rotor', 'line-flashes', 'line-tracers']) {
            expect([name, names.has(name)]).toEqual([name, true]);
        }
        expect(view.state().helis).toBe(K.helis.spots.length);
        // Light fades itself, and everything solid takes the fog.
        scene.traverse((object) => {
            if (!object.material) return;
            const light = object.name === 'line-flashes' || object.name === 'line-tracers';
            expect([object.name, object.material.fog, Boolean(object.material.userData.selfFog)]).toEqual([object.name, !light, light]);
        });

        const barrelAt = (index) => {
            const m = new THREE.Matrix4();
            view.barrels.getMatrixAt(index * 3 + 1, m);
            return new THREE.Vector3().setFromMatrixPosition(m);
        };
        const rest = barrelAt(0);
        // The barrel's middle is half a barrel up the bore from the trunnion.
        const spot = K.howitzers[0];
        const dir = L.boreOf(spot, K.howitzer);
        expect(rest.x).toBeCloseTo(spot.x + dir[0] * K.howitzer.barrel / 2, 4);
        expect(rest.y).toBeCloseTo(TOP + K.howitzer.trunnion + dir[1] * K.howitzer.barrel / 2, 4);

        // An empty field: a whole minute, and not a shell.
        for (let t = 0; t <= 60; t += 0.25) view.sync({ time: t, delta: 0.25, titans: [], strength: 0.65 });
        expect(view.state().shells).toBe(0);
        expect(thrown).toHaveLength(0);
        expect(view.flashes.active()).toBe(0);

        // A titan on the field: every gun fires what the plan says, no more.
        view.reset();
        const titans = [{ living: true, out: true, stage: 'emerged', range: 300, chest: [20, 60, -300] }];
        const plan = L.firePlan(K.howitzers, K.howitzer);
        let kicked = 0;
        let toward = 0;
        for (let t = 0; t <= 60; t += 1 / 30) {
            view.sync({ time: t, clock: t, delta: 1 / 30, titans, strength: 0.65 });
            const moved = barrelAt(0).sub(rest);
            if (moved.length() > kicked) {
                kicked = moved.length();
                // How far along the bore it went: backward is negative.
                toward = moved.dot(new THREE.Vector3(dir[0], dir[1], dir[2]));
            }
        }
        // BACK, away from the muzzle, straight down its own bore.
        expect(toward).toBeCloseTo(-kicked, 4);
        const owed = plan.reduce((sum, gun) => sum + L.shotsBy(gun, 60), 0);
        expect(owed).toBeGreaterThan(20);
        expect(view.state().shells).toBe(owed);
        expect(thrown).toHaveLength(owed);
        // Nearly every one flashed, and none within half a second of another.
        expect(view.state().flashed).toBeGreaterThan(owed * 0.7);
        expect(view.state().flashed).toBeLessThanOrEqual(owed);
        // Its barrel went back by the kick, along its own bore.
        expect(kicked).toBeGreaterThan(K.howitzer.kick * 0.9);
        expect(kicked).toBeLessThanOrEqual(K.howitzer.kick + 1e-6);
        // The helicopters fired too, at the titan, and turned to face it.
        expect(view.state().rounds).toBeGreaterThan(10);
        const heli = view.helis[0];
        const want = Math.atan2(20 - heli.craft.position.x, -(-300 - heli.craft.position.z));
        expect(Math.abs(heli.yaw - want)).toBeLessThan(0.1);

        // With calmer effects: the shells and the smoke, and no flash.
        view.reset();
        expect(view.state().shells).toBe(0);
        for (let t = 0; t <= 30; t += 1 / 30) view.sync({ time: t, clock: 60 + t, delta: 1 / 30, titans, strength: 0.2, calm: true });
        expect(view.state().shells).toBe(plan.reduce((sum, gun) => sum + L.shotsBy(gun, 30), 0));
        expect(view.state().flashed).toBe(0);
        expect(view.flashes.active()).toBe(0);
        // With the background off, the helicopters are put away.
        view.sync({ time: 31, clock: 91, delta: 0, titans, strength: 0 });
        expect(view.helis.every((one) => !one.craft.visible)).toBe(true);
        view.sync({ time: 31, clock: 91, delta: 0, titans, strength: 0.65 });
        expect(view.helis.every((one) => one.craft.visible)).toBe(true);

        // THE HELICOPTERS HANG BY THE SETTING'S CLOCK: a run beginning
        // (its own clock back at nothing) does not move one.
        const before = view.helis[0].craft.position.clone();
        view.reset();
        view.sync({ time: 0, clock: 91, delta: 0, titans: [], strength: 0.65 });
        expect(view.helis[0].craft.position.distanceTo(before)).toBeLessThan(1e-9);

        // A phone draws one helicopter a flank.
        const small = createLineView(new THREE.Scene(), CONFIG, { mobile: true });
        expect(small.state().helis).toBe(K.helis.spots.filter((one) => one.phone).length);
    });
});

describe('WHAT THE LINE FIRES IS TOLD TO THE SOUND, ONCE (T8 round 2)', () => {
    let THREE;
    beforeAll(async () => {
        THREE = await loadRealThree();
        globalThis.THREE = THREE;
    });
    afterAll(() => { delete globalThis.THREE; });

    test('each howitzer\'s shell from its muzzle and each helicopter\'s round, as many as are drawn, and the reports empty when taken', async () => {
        const { createLineView } = await import('../www/titan/js/lineview.js');
        const view = createLineView(new THREE.Scene(), CONFIG, { motes: { emit: () => {} } });
        const titans = [{ living: true, out: true, stage: 'emerged', range: 300, chest: [20, 60, -300] }];
        for (let t = 0; t <= 60; t += 1 / 30) view.sync({ time: t, clock: t, delta: 1 / 30, titans, strength: 0.65 });
        const heard = view.takeHeard();
        const state = view.state();
        expect(heard.filter((one) => one.kind === 'howitzer')).toHaveLength(state.shells);
        expect(heard.filter((one) => one.kind === 'round')).toHaveLength(state.rounds);
        expect(state.shells).toBeGreaterThan(2);
        for (const one of heard) expect(one.point).toHaveLength(3);
        expect(view.takeHeard()).toEqual([]);
        view.sync({ time: 61, clock: 61, delta: 1 / 30, titans, strength: 0.65 });
        view.reset();
        expect(view.takeHeard()).toEqual([]);
    });
});
