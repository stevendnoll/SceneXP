// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * Paratroopers over the other fight (www/titan/js/drops.js and dropview.js;
 * Steve, 2026-11-27: "Paratroopers that parachute down into the city").
 *
 * Dropped where they have a job: over the arena whose bout is on as they
 * come down, on its far side. Held here: the schedule and the zone, the
 * transports' pass, each man's fall (free, then under canopy, then down
 * and gone), that all of it is far behind everything the visitor fights,
 * and the view: drawn larger than life, lit and fogged, heard as a flight.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const DR = await import('../www/titan/js/drops.js');
const { createBouts } = await import('../www/titan/js/farfight.js');

const D = CONFIG.drops;
const DEG = Math.PI / 180;
const bouts = createBouts(CONFIG);
const dropAt = (k) => DR.dropOf(k, CONFIG, bouts);
const rangeOf = (p) => Math.hypot(p[0], p[2]);

describe('THE DROP: where and when', () => {
    test('ON THE SETTING\'S CLOCK, the same every time: the first at `first`, then every `every` apart, never two at once over an hour', () => {
        expect(DR.dropTime(0, D)).toBe(D.first);
        for (let k = 1; k < 20; k++) {
            const gap = DR.dropTime(k, D) - DR.dropTime(k - 1, D);
            expect(gap).toBeGreaterThanOrEqual(D.every[0]);
            expect(gap).toBeLessThanOrEqual(D.every[1]);
        }
        expect(DR.dropOf(3, CONFIG, createBouts(CONFIG))).toEqual(dropAt(3));
        let most = 0;
        for (let t = 0; t < 3600; t += 3) most = Math.max(most, DR.dropsAt(t, CONFIG, bouts).length);
        expect(most).toBe(1);
    });

    test('OVER THE OTHER FIGHT: the zone `zone.out` beyond the middle of the arena whose bout is on as the stick comes down, on the side away from the seat; the pass across the line of sight, from either side by turns', () => {
        for (let k = 0; k < 12; k++) {
            const drop = dropAt(k);
            const lands = drop.at + D.across / 2 / D.speed + DR.descentOf(D, D.height);
            expect(drop.arena).toBe(bouts.at(lands).arena);
            const a = drop.arena;
            expect(Math.hypot(drop.zone[0] - a.x, drop.zone[2] - a.z)).toBeCloseTo(D.zone.out, 6);
            expect(rangeOf(drop.zone)).toBeCloseTo(Math.hypot(a.x, a.z) + D.zone.out, 6);
            // Across the line of sight.
            const toward = [drop.zone[0] / rangeOf(drop.zone), drop.zone[2] / rangeOf(drop.zone)];
            expect(Math.abs(drop.u[0] * toward[0] + drop.u[1] * toward[1])).toBeLessThan(1e-9);
            if (k) expect(drop.u[0] * dropAt(k - 1).u[0] + drop.u[1] * dropAt(k - 1).u[1]).not.toBeCloseTo(1, 3);
        }
    });

    test('THE TRANSPORTS: each across its pass at `height` over the zone\'s ground, the leader straight over the zone half way, the other behind and to one side; nowhere before or after it', () => {
        const drop = dropAt(1);
        const half = drop.at + D.across / 2 / D.speed;
        const lead = DR.transportAt(drop, 0, half, D);
        expect(Math.hypot(lead.point[0] - drop.zone[0], lead.point[2] - drop.zone[2])).toBeLessThan(1e-6);
        expect(lead.point[1]).toBeCloseTo(drop.zone[1] + D.height, 9);
        expect(lead.flying).toBe(true);
        const other = DR.transportAt(drop, 1, half, D);
        const back = (lead.point[0] - other.point[0]) * drop.u[0] + (lead.point[2] - other.point[2]) * drop.u[1];
        expect(back).toBeCloseTo(D.trail, 6);
        expect(Math.abs((other.point[0] - lead.point[0]) * drop.right[0] + (other.point[2] - lead.point[2]) * drop.right[1])).toBeCloseTo(D.aside, 6);
        expect(DR.transportAt(drop, 0, drop.at - 1, D).flying).toBe(false);
        expect(DR.transportAt(drop, 0, drop.at + D.across / D.speed + 1, D).flying).toBe(false);
    });
});

describe('A JUMPER', () => {
    const drop = dropAt(2);
    const middle = (D.jumpers - 1) / 2;
    const life = (p, j, wind = 0) => {
        const out = [];
        const exit = DR.exitOf(drop, p, j, D);
        for (let t = exit.at - 0.5; t < exit.at + 200; t += 0.1) out.push({ t: t - exit.at, at: DR.jumperAt(drop, p, j, t, wind, D) });
        return out;
    };

    test('NOWHERE UNTIL HE LEAVES THE PLANE, and then where it was: the planes put a stick out across the zone, `gap` apart', () => {
        for (let j = 0; j < D.jumpers; j++) {
            const exit = DR.exitOf(drop, 0, j, D);
            expect(DR.jumperAt(drop, 0, j, exit.at - 0.01, 0, D)).toBeNull();
            const first = DR.jumperAt(drop, 0, j, exit.at, 0, D);
            const plane = DR.transportAt(drop, 0, exit.at, D);
            expect(Math.hypot(...first.point.map((v, k) => v - plane.point[k]))).toBeLessThan(1e-6);
            expect(plane.flying).toBe(true);
            if (j) expect(exit.at - DR.exitOf(drop, 0, j - 1, D).at).toBeCloseTo(D.gap, 9);
        }
    });

    test('HE FALLS FREE, his canopy opens, and he comes down under it at `sink`; down on the zone\'s ground, never under it; and the middle man of the leader\'s stick lands on the zone', () => {
        const steps = life(0, middle);
        const live = steps.filter((one) => one.at);
        // Falling free: no canopy, and faster than he will sink.
        const free = live.filter((one) => one.t < D.freefall);
        expect(free.every((one) => one.at.open === 0)).toBe(true);
        // Open by the time it can be.
        expect(live.find((one) => one.t > D.freefall + D.open + 0.05).at.open).toBeCloseTo(1, 9);
        // Coming down at `sink` under it.
        const a = live.find((one) => one.t > 20);
        const b = live.find((one) => one.t > 30);
        expect((a.at.point[1] - b.at.point[1]) / (b.t - a.t)).toBeCloseTo(D.sink, 1);
        // Never under the ground.
        for (const one of live) expect(one.at.point[1]).toBeGreaterThanOrEqual(drop.zone[1] - 1e-9);
        const down = live.find((one) => one.at.landed);
        expect(down.at.point[1]).toBe(drop.zone[1]);
        expect(Math.hypot(down.at.point[0] - drop.zone[0], down.at.point[2] - drop.zone[2])).toBeLessThan(2);
        // His canopy falls in over `land`, and he is gone `linger` after.
        const fell = live.filter((one) => one.at.landed);
        expect(fell[fell.length - 1].at.down).toBe(1);
        expect(steps[steps.length - 1].at).toBeNull();
        expect(fell[fell.length - 1].t - down.t).toBeLessThan(D.land + D.linger + 0.2);
    });

    test('THE WIND CARRIES HIM DOWNWIND (+x) while his canopy is open, and not before, and a stick lands spread along the pass', () => {
        const still = life(1, 2, 0).filter((one) => one.at);
        const windy = life(1, 2, 1).filter((one) => one.at);
        const at = (list, t) => list.find((one) => one.t >= t).at.point[0];
        expect(at(windy, D.freefall * 0.9) - at(still, D.freefall * 0.9)).toBeCloseTo(0, 9);
        expect(at(windy, 40) - at(still, 40)).toBeCloseTo(D.drift * (40 - D.freefall), 0);
        const landed = [];
        for (let j = 0; j < D.jumpers; j++) landed.push(life(0, j).find((one) => one.at && one.at.landed).at.point);
        const along = landed.map((p) => (p[0] - drop.zone[0]) * drop.u[0] + (p[2] - drop.zone[2]) * drop.u[1]);
        expect(Math.max(...along) - Math.min(...along)).toBeCloseTo((D.jumpers - 1) * D.gap * D.speed, 0);
    });

    test('ALL OF IT FAR BEHIND WHAT THE VISITOR FIGHTS (past the lanes\' release), inside the lens, and in a wide frame at rest', () => {
        for (let k = 0; k < 8; k++) {
            const one = dropAt(k);
            const points = [];
            for (let t = one.at; t < one.at + DR.dropLength(one, D); t += 1) {
                for (let p = 0; p < D.planes; p++) {
                    const plane = DR.transportAt(one, p, t, D);
                    if (plane && plane.flying) points.push(plane.point);
                    for (let j = 0; j < D.jumpers; j++) {
                        const man = DR.jumperAt(one, p, j, t, 1, D);
                        if (man) points.push(man.point);
                    }
                }
            }
            for (const p of points) {
                expect(rangeOf(p)).toBeGreaterThan(CONFIG.stages.release + 300);
                expect(Math.hypot(rangeOf(p), p[1])).toBeLessThan(CONFIG.lens.far);
                expect(Math.atan2(p[1] - CONFIG.seat.eyeHeight, rangeOf(p))).toBeLessThan(CONFIG.lens.wideFov / 2 * DEG);
            }
            // The zone itself in a wide frame at rest.
            expect(Math.abs(Math.atan2(one.zone[0], -one.zone[2]))).toBeLessThan(40 * DEG);
        }
    });
});

describe('as drawn, on real three.js', () => {
    let THREE;
    let createDropView;
    beforeAll(async () => {
        THREE = await loadRealThree();
        globalThis.THREE = THREE;
        ({ createDropView } = await import('../www/titan/js/dropview.js'));
    });
    afterAll(() => { delete globalThis.THREE; });

    const drop = dropAt(0);

    test('THE TRANSPORTS ON THEIR PASS, the men falling and under canopy as drops.js has them, a canopy over each man and larger than life; heard once, as a flight', () => {
        const view = createDropView(new THREE.Scene(), CONFIG);
        view.sync({ time: drop.at - 1, wind: 0 });
        expect(view.state()).toMatchObject({ transports: 0, falling: 0, open: 0 });
        expect(view.takeHeard()).toEqual([]);
        view.sync({ time: drop.at + 0.5, wind: 0 });
        const heard = view.takeHeard();
        expect(heard).toHaveLength(1);
        expect(heard[0]).toMatchObject({ kind: 'flight', from: drop.at, to: drop.at + D.across / D.speed });
        expect(heard[0].positionAt(drop.at + 1)).toEqual(DR.transportAt(drop, 0, drop.at + 1, D).point);
        expect(view.state().transports).toBe(1);
        // The other `trail` behind: both on the pass a moment later.
        view.sync({ time: drop.at + D.trail / D.speed + 0.5, wind: 0 });
        expect(view.state().transports).toBe(D.planes);
        view.sync({ time: drop.at + 30, wind: 0 });
        expect(view.takeHeard()).toEqual([]);
        expect(view.state().open).toBe(D.planes * D.jumpers);
        expect(view.canopies.count).toBe(D.planes * D.jumpers);
        // A canopy over its man, as wide as `scale` makes it.
        const m = new THREE.Matrix4();
        view.canopies.getMatrixAt(0, m);
        const canopy = new THREE.Vector3().setFromMatrixPosition(m);
        const width = new THREE.Vector3().setFromMatrixScale(m).x;
        expect(width).toBeCloseTo(D.canopy.radius * D.scale, 4);
        view.men.getMatrixAt(0, m);
        const man = new THREE.Vector3().setFromMatrixPosition(m);
        expect(canopy.y).toBeGreaterThan(man.y);
        expect(Math.hypot(canopy.x - man.x, canopy.z - man.z)).toBeLessThan(1);
        const said = DR.jumperAt(drop, 0, 0, drop.at + 30, 0, D);
        expect(man.distanceTo(new THREE.Vector3(...said.point))).toBeLessThan(D.jumper.size[1] * D.scale);
        // All down and gone at the end.
        view.sync({ time: drop.at + DR.dropLength(drop, D) + 1, wind: 0 });
        expect(view.state()).toMatchObject({ transports: 0, falling: 0, open: 0, down: 0 });
        expect(view.men.count).toBe(0);
    });

    test('LIT AND FOGGED like the landmarks; A PHONE PUTS OUT FEWER; the fog puts them away with the sky\'s things', () => {
        const view = createDropView(new THREE.Scene(), CONFIG);
        for (const mesh of [view.canopies, view.men, view.transports[0]]) {
            expect(mesh.material.fog).not.toBe(false);
            expect(mesh.material.isMeshBasicMaterial).not.toBe(true);
        }
        const phone = createDropView(new THREE.Scene(), CONFIG, { mobile: true });
        view.sync({ time: drop.at + 30, wind: 0 });
        phone.sync({ time: drop.at + 30, wind: 0 });
        expect(phone.state().open).toBeLessThan(view.state().open);
        expect(phone.state().open).toBe(D.planes * DR.jumpersOf(D, D.thin));
        view.show(false);
        expect(view.group.visible).toBe(false);
    });
});
