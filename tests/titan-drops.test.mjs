// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * Paratroopers over the other fight (www/titan/js/drops.js and dropview.js;
 * Steve, 2026-11-27: "Paratroopers that parachute down into the city").
 *
 * Dropped where they have a job: over the arena whose bout is on as they
 * come down, on its far side. Held here: the schedule and the zone, the
 * transports' pass, each man's fall (free, then braked under his canopy,
 * then down and gone), that NO TWO COME DOWN ALIKE and none ever passes
 * through another (Steve's QA, 2026-11-29: "Their descents seem too
 * uniform"), that all of it is far behind everything the visitor fights,
 * and the view: a figure under each canopy and joined to it by his lines
 * (the same QA: "dark/black rectangles"), drawn larger than life, lit and
 * fogged, heard as a flight.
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
/** Every man of a drop, as `[p, j]`. */
const everyMan = () => Array.from({ length: D.planes * D.jumpers }, (_, i) => [Math.floor(i / D.jumpers), i % D.jumpers]);
/** How far along the pass, and across it, a point is from the zone. */
const alongOf = (drop, point) => (point[0] - drop.zone[0]) * drop.u[0] + (point[2] - drop.zone[2]) * drop.u[1];
const acrossOf = (drop, point) => (point[0] - drop.zone[0]) * drop.right[0] + (point[2] - drop.zone[2]) * drop.right[1];
/** Where a man lands (with `wind`), and when, to a hundredth of a second:
 *  stepped through his fall a few seconds at a time, then halved down to the
 *  moment (a fine step all the way is slow inside Jest). */
function landingOf(drop, p, j, wind = 0) {
    const exit = DR.exitOf(drop, p, j, D);
    const landed = (t) => DR.jumperAt(drop, p, j, t, wind, D).landed;
    let high = exit.at;
    while (!landed(high)) high += 4;
    let low = high - 4;
    while (high - low > 0.01) {
        const mid = (low + high) / 2;
        if (landed(mid)) high = mid;
        else low = mid;
    }
    return { t: high, point: DR.jumperAt(drop, p, j, high, wind, D).point, exit: exit.at };
}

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
    const life = (p, j, wind = 0) => {
        const out = [];
        const exit = DR.exitOf(drop, p, j, D);
        for (let t = exit.at - 0.5; t < exit.at + 200; t += 0.1) out.push({ t: t - exit.at, at: DR.jumperAt(drop, p, j, t, wind, D) });
        return out;
    };

    test('NOWHERE UNTIL HE LEAVES THE PLANE, and then where it was; each stick put out in order, `gap` apart give or take `late` (and not all exactly `gap`), and the two sticks\' men between each other\'s', () => {
        const odd = [];
        for (const [p, j] of everyMan()) {
            const exit = DR.exitOf(drop, p, j, D);
            expect(DR.jumperAt(drop, p, j, exit.at - 0.01, 0, D)).toBeNull();
            const first = DR.jumperAt(drop, p, j, exit.at, 0, D);
            const plane = DR.transportAt(drop, p, exit.at, D);
            expect(Math.hypot(...first.point.map((v, k) => v - plane.point[k]))).toBeLessThan(1e-6);
            expect(plane.flying).toBe(true);
            if (j) {
                const gap = exit.at - DR.exitOf(drop, p, j - 1, D).at;
                expect(gap).toBeGreaterThanOrEqual(D.gap - 2 * D.late - 1e-9);
                expect(gap).toBeLessThanOrEqual(D.gap + 2 * D.late + 1e-9);
                odd.push(Math.abs(gap - D.gap));
            }
        }
        expect(Math.max(...odd)).toBeGreaterThan(0.05);
        // Along the pass, the second stick's men fall between the first's,
        // so from the seat none comes down straight behind another.
        for (let j = 0; j < D.jumpers; j++) {
            const s1 = DR.exitOf(drop, 1, j, D).s;
            expect(s1).toBeGreaterThan(DR.exitOf(drop, 0, j, D).s);
            if (j < D.jumpers - 1) expect(s1).toBeLessThan(DR.exitOf(drop, 0, j + 1, D).s);
        }
    });

    test('HE FALLS FREE, HIS CANOPY FILLS AND BRAKES HIM (not dead in an instant), and he comes down under it at his own `sink`; down on the zone\'s ground, never under it, and gone `land` and `linger` after', () => {
        for (const [p, j] of everyMan()) {
            const T = DR.traitsOf(drop, p, j, D);
            const steps = life(p, j);
            const live = steps.filter((one) => one.at);
            const y = (t) => DR.jumperAt(drop, p, j, DR.exitOf(drop, p, j, D).at + t, 0, D).point[1];
            // Falling free: no canopy.
            expect(live.filter((one) => one.t < T.freefall).every((one) => one.at.open === 0)).toBe(true);
            // Open by the time it can be.
            expect(live.find((one) => one.t > T.freefall + T.open + 0.05).at.open).toBeCloseTo(1, 9);
            // Braked over a moment: a quarter second in, still falling well
            // faster than he will sink.
            expect((y(T.freefall + 0.2) - y(T.freefall + 0.3)) / 0.1).toBeGreaterThan(T.sink + 3);
            // Then at his own sink.
            const settled = T.freefall + T.open + 2;
            expect((y(settled) - y(settled + 10)) / 10).toBeCloseTo(T.sink, 1);
            // Never under the ground, and down on it.
            for (const one of live) expect(one.at.point[1]).toBeGreaterThanOrEqual(drop.zone[1] - 1e-9);
            const down = live.find((one) => one.at.landed);
            expect(down.at.point[1]).toBe(drop.zone[1]);
            // His canopy falls in over `land`, and he is gone `linger` after.
            const fell = live.filter((one) => one.at.landed);
            expect(fell[fell.length - 1].at.down).toBe(1);
            expect(steps[steps.length - 1].at).toBeNull();
            expect(fell[fell.length - 1].t - down.t).toBeLessThan(D.land + D.linger + 0.2);
        }
    });

    test('THE STICKS LAND ON THE ZONE: their middle along the pass within a few meters of it, and across it where the transports flew', () => {
        for (let k = 0; k < 12; k++) {
            const one = dropAt(k);
            const half = one.at + D.across / 2 / D.speed;
            const landed = everyMan().map(([p, j]) => landingOf(one, p, j).point);
            const along = landed.map((point) => alongOf(one, point));
            expect(Math.abs(along.reduce((a, b) => a + b) / along.length)).toBeLessThan(10);
            const flew = everyMan().map(([p]) => acrossOf(one, DR.transportAt(one, p, half, D).point));
            const mean = (list) => list.reduce((a, b) => a + b) / list.length;
            expect(Math.abs(mean(landed.map((point) => acrossOf(one, point))) - mean(flew))).toBeLessThan(10);
        }
    });

    test('NO TWO COME DOWN ALIKE (Steve\'s QA, 2026-11-29: "Their descents seem too uniform"): each man\'s own, within the config\'s ranges and the same every time; in every drop the quickest and slowest descents seconds apart, and a stick\'s men never at heights in one straight line', () => {
        const seen = { sink: [], freefall: [], open: [], sway: [] };
        for (let k = 0; k < 24; k++) {
            const one = dropAt(k);
            const took = [];
            for (const [p, j] of everyMan()) {
                const T = DR.traitsOf(one, p, j, D);
                expect(DR.traitsOf(dropAt(k), p, j, D)).toEqual(T);
                for (const key of Object.keys(seen)) {
                    expect(T[key]).toBeGreaterThanOrEqual(D[key][0]);
                    expect(T[key]).toBeLessThanOrEqual(D[key][1]);
                    seen[key].push(T[key]);
                }
                expect(T.size).toBeGreaterThanOrEqual(D.canopy.size[0]);
                expect(T.size).toBeLessThanOrEqual(D.canopy.size[1]);
                expect(Math.abs(T.late)).toBeLessThanOrEqual(D.late);
                const landed = landingOf(one, p, j);
                took.push(landed.t - landed.exit);
            }
            // Before, every man took the same time to the ground to the
            // hundredth of a second.
            expect(Math.max(...took) - Math.min(...took)).toBeGreaterThan(5);
            // Before, a stick's heights at any moment lay on one straight
            // line (each man one `gap` of sinking above the one ahead).
            const heights = Array.from({ length: D.jumpers }, (_, j) => DR.jumperAt(one, 0, j, one.at + 40, 0, D).point[1]);
            const off = heights.map((h, j) => Math.abs(h - (heights[0] + (heights[D.jumpers - 1] - heights[0]) * j / (D.jumpers - 1))));
            expect(Math.max(...off)).toBeGreaterThan(2);
        }
        // Each range is used from end to end, not one value from it.
        for (const key of Object.keys(seen)) {
            const width = D[key][1] - D[key][0];
            expect(Math.min(...seen[key])).toBeLessThan(D[key][0] + width * 0.15);
            expect(Math.max(...seen[key])).toBeGreaterThan(D[key][1] - width * 0.15);
        }
        // And the same man of the next drop comes down his own way.
        expect(DR.traitsOf(dropAt(3), 0, 1, D).sink).not.toBe(DR.traitsOf(dropAt(4), 0, 1, D).sink);
    });

    test('HE SWINGS UNDER HIS CANOPY at his own pace and reach, never past his `sway`, not at all before it opens, and still as he lands', () => {
        const moments = {};
        for (const [p, j] of everyMan()) {
            const T = DR.traitsOf(drop, p, j, D);
            const live = life(p, j).filter((one) => one.at);
            let most = 0;
            for (const one of live) {
                const reach = Math.hypot(...one.at.tilt);
                expect(reach).toBeLessThanOrEqual(T.sway + 1e-9);
                if (one.at.open === 0 || one.at.landed) expect(reach).toBe(0);
                most = Math.max(most, reach);
            }
            expect(most).toBeGreaterThan(T.sway * 0.5);
            moments[`${p}${j}`] = live.find((one) => one.t > 30).at.tilt;
        }
        // Not in step: no two men tilted alike at the same age.
        const tilts = Object.values(moments).map((t) => t.map((v) => v.toFixed(3)).join());
        expect(new Set(tilts).size).toBe(tilts.length);
    });

    test('THE WIND CARRIES HIM DOWNWIND (+x) while his canopy is open, and not before, and the sticks land spread along the pass', () => {
        const T = DR.traitsOf(drop, 1, 2, D);
        const still = life(1, 2, 0).filter((one) => one.at);
        const windy = life(1, 2, 1).filter((one) => one.at);
        const at = (list, t) => list.find((one) => one.t >= t).at.point[0];
        expect(at(windy, T.freefall * 0.9) - at(still, T.freefall * 0.9)).toBeCloseTo(0, 9);
        expect(at(windy, 40) - at(still, 40)).toBeCloseTo(D.drift * (40 - T.freefall), 0);
        // From the first of the first stick to the last of the last, every
        // place in both sticks, give or take each man's `late` and glide.
        const along = everyMan().map(([p, j]) => alongOf(drop, landingOf(drop, p, j).point));
        const places = D.jumpers - 1 + 1 - 1 / D.planes;
        expect(Math.abs(Math.max(...along) - Math.min(...along) - places * D.gap * D.speed)).toBeLessThan(2 * (D.late * D.speed + D.glide * 90));
    });

    test('NEVER THROUGH ONE ANOTHER: two men under canopies at the same height are always more than their canopies\' widths (as drawn, at `scale`) apart, over many drops', () => {
        const span = (D.canopy.lift + D.canopy.height) * D.scale;
        let closest = Infinity;
        for (let k = 0; k < 24; k++) {
            const one = dropAt(k);
            for (let t = one.at; t < one.at + DR.dropLength(one, D); t += 0.5) {
                const men = everyMan().map(([p, j]) => DR.jumperAt(one, p, j, t, 1, D)).filter((man) => man && man.open > 0 && !man.landed);
                for (let a = 0; a < men.length; a++) {
                    for (let b = a + 1; b < men.length; b++) {
                        const A = men[a];
                        const B = men[b];
                        if (Math.abs(A.point[1] - B.point[1]) > span) continue;
                        const apart = Math.hypot(A.point[0] - B.point[0], A.point[2] - B.point[2]);
                        closest = Math.min(closest, apart - D.canopy.radius * D.scale * (A.size + B.size));
                    }
                }
            }
        }
        expect(closest).toBeGreaterThan(5);
    });

    test('ALL OF IT FAR BEHIND WHAT THE VISITOR FIGHTS (past the lanes\' release), inside the lens, canopies and all, and in a wide frame at rest', () => {
        const crown = (D.canopy.lift + D.canopy.height) * D.scale * D.canopy.size[1];
        for (let k = 0; k < 8; k++) {
            const one = dropAt(k);
            const points = [];
            for (let t = one.at; t < one.at + DR.dropLength(one, D); t += 1) {
                for (let p = 0; p < D.planes; p++) {
                    const plane = DR.transportAt(one, p, t, D);
                    if (plane && plane.flying) points.push(plane.point);
                    for (let j = 0; j < D.jumpers; j++) {
                        const man = DR.jumperAt(one, p, j, t, 1, D);
                        if (man) points.push(man.point, [man.point[0], man.point[1] + crown, man.point[2]]);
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

    test('EVERY MAN IS DOWN AND GONE BY THE DROP\'S END, the slowest there could be among them', () => {
        for (let k = 0; k < 24; k++) {
            const one = dropAt(k);
            const end = one.at + DR.dropLength(one, D);
            let last = 0;
            for (const [p, j] of everyMan()) {
                expect(DR.jumperAt(one, p, j, end, 1, D)).toBeNull();
                last = Math.max(last, landingOf(one, p, j).t + D.land + D.linger);
            }
            // And not long after the last of them has gone.
            expect(end - last).toBeLessThan(25);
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
    const S = D.scale;
    const big = S * D.jumper.big;

    test('THE TRANSPORTS ON THEIR PASS, the men falling and under canopy as drops.js has them, a canopy over each man and larger than life; heard once, as a flight', () => {
        const view = createDropView(new THREE.Scene(), CONFIG);
        view.sync({ time: drop.at - 1, wind: 0 });
        expect(view.state()).toMatchObject({ transports: 0, falling: 0, open: 0, lines: 0 });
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
        // A canopy over its man, as wide as `scale` and his `size` make it,
        // and rounder than the flattened half ball it was (0.58 as tall).
        const said = DR.jumperAt(drop, 0, 0, drop.at + 30, 0, D);
        const m = new THREE.Matrix4();
        view.canopies.getMatrixAt(0, m);
        const canopy = new THREE.Vector3().setFromMatrixPosition(m);
        const stretch = new THREE.Vector3().setFromMatrixScale(m);
        expect(stretch.x).toBeCloseTo(D.canopy.radius * S * said.size, 4);
        expect(stretch.y / stretch.x).toBeGreaterThan(0.75);
        view.men.getMatrixAt(0, m);
        const man = new THREE.Vector3().setFromMatrixPosition(m);
        expect(canopy.y - man.y).toBeGreaterThan(D.canopy.lift * S * 0.95);
        // He hangs under it, swung off the point no further than his sway.
        const swung = D.canopy.lift * S * D.sway[1];
        expect(Math.hypot(canopy.x - man.x, canopy.z - man.z)).toBeLessThan(swung);
        expect(man.distanceTo(new THREE.Vector3(...said.point))).toBeLessThan(swung);
        // All down and gone at the end.
        view.sync({ time: drop.at + DR.dropLength(drop, D) + 1, wind: 0 });
        expect(view.state()).toMatchObject({ transports: 0, falling: 0, open: 0, down: 0, lines: 0 });
        expect(view.men.count).toBe(0);
    });

    test('ONE THING, NOT TWO (Steve\'s QA, 2026-11-29: "dark/black rectangles"): each man a figure standing on his feet with his hands at the top of him, and his lines running from his hands up to his canopy\'s skirt, swinging with him', () => {
        const view = createDropView(new THREE.Scene(), CONFIG);
        // A figure of many parts, not a box: on his feet, hands highest.
        const shape = view.men.geometry;
        shape.computeBoundingBox();
        expect(shape.getAttribute('position').count).toBeGreaterThan(36 * 10);
        expect(shape.boundingBox.min.y).toBeCloseTo(0, 1);
        expect(shape.boundingBox.max.y - DR.HANDS[0][1]).toBeLessThan(0.05);
        expect(shape.boundingBox.max.y - DR.HANDS[0][1]).toBeGreaterThanOrEqual(0);
        // His lines, at several moments of his swing.
        const hand = Math.hypot(...DR.HANDS[0]) * big;
        let swinging = 0;
        for (const t of [20, 30, 41.3, 52.7]) {
            view.sync({ time: drop.at + t, wind: 0.6 });
            const state = view.state();
            expect(state.lines).toBe(state.open * D.lines.count);
            const ends = view.lines.geometry.getAttribute('position').array;
            const m = new THREE.Matrix4();
            for (let s = 0; s < state.lines; s++) {
                const n = Math.floor(s / D.lines.count);
                view.men.getMatrixAt(n, m);
                const feet = new THREE.Vector3().setFromMatrixPosition(m);
                view.canopies.getMatrixAt(n, m);
                const skirt = new THREE.Vector3().setFromMatrixPosition(m);
                const r = new THREE.Vector3().setFromMatrixScale(m).x;
                const low = new THREE.Vector3(...ends.slice(s * 6, s * 6 + 3));
                const high = new THREE.Vector3(...ends.slice(s * 6 + 3, s * 6 + 6));
                // From a hand, to the skirt's rim, upward.
                expect(low.distanceTo(feet)).toBeCloseTo(hand, 3);
                expect(high.distanceTo(skirt)).toBeCloseTo(DR.SKIRT * r, 3);
                expect(high.y).toBeGreaterThan(low.y);
                if (Math.abs(skirt.x - feet.x) + Math.abs(skirt.z - feet.z) > 0.3) swinging += 1;
            }
        }
        // And swung off the plumb line at some of those moments.
        expect(swinging).toBeGreaterThan(0);
    });

    test('LIT AND FOGGED like the landmarks; A PHONE PUTS OUT FEWER; the fog puts them away with the sky\'s things', () => {
        const view = createDropView(new THREE.Scene(), CONFIG);
        for (const mesh of [view.canopies, view.men, view.transports[0], view.lines]) {
            expect(mesh.material.fog).not.toBe(false);
        }
        for (const mesh of [view.canopies, view.men, view.transports[0]]) {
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
