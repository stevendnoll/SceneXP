// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The bombers and their contrails (www/titan/js/bombers.js and
 * bomberview.js, Steve's request of 2026-11-25: "bombers fly high overhead
 * leaving contrails").
 *
 * High: over the cloud deck, overhead as they pass the seat, and far ahead
 * still inside a wide frame at rest, every point of the way inside the
 * lens's far plane. Their contrails are where they have been: thin by the
 * plane, wide and faint behind, drifting downwind, and gone after their
 * life. Drawn as one ribbon that faces the seat, in the sky's own color,
 * looking after its own fading, and each flight told to the sound once.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const BM = await import('../www/titan/js/bombers.js');
const { fovFor } = await import('../www/titan/js/stage.js');
const { lookAt } = await import('../www/titan/js/weather.js');

const B = CONFIG.bombers;
const C = B.trail;
const DEG = Math.PI / 180;
const EYE = [0, CONFIG.seat.eyeHeight, 0];
const dist = (p) => Math.hypot(p[0] - EYE[0], p[1] - EYE[1], p[2] - EYE[2]);
const flights = Array.from({ length: 12 }, (_, k) => BM.flightOf(k, B));
/** Every place of every plane of a flight, a quarter second apart. */
const ways = (flight) => {
    const out = [];
    for (let t = flight.at; t <= flight.at + flight.seconds + 3; t += 0.25) {
        for (let i = 0; i < B.count; i++) {
            const at = BM.planeAt(flight, i, t, B);
            if (at && at.flying) out.push(at.point);
        }
    }
    return out;
};

describe('WHERE THEY FLY', () => {
    test('HIGH: over the tops of the cloud deck all the way', () => {
        const clouds = CONFIG.backdrop.clouds;
        const tops = clouds.height[1] + clouds.size.thick[1];
        for (const flight of flights) for (const p of ways(flight)) expect(p[1]).toBeGreaterThan(tops + 100);
    });

    test('EVERY POINT OF THE WAY INSIDE THE LENS\'S FAR PLANE, contrails included, so nothing is cut off', () => {
        for (const flight of flights) {
            for (const p of ways(flight)) expect(dist(p)).toBeLessThan(CONFIG.lens.far - 150);
            for (let t = flight.at; t < flight.at + flight.seconds + C.life; t += 2) {
                for (const side of [-1, 1]) for (const point of BM.trailOf(flight, 0, side, t, 1, B)) expect(dist(point.point)).toBeLessThan(CONFIG.lens.far - 50);
            }
        }
    });

    test('OVERHEAD, then away over the city: each flight passes over the field near the seat, and far ahead is inside a wide frame at rest', () => {
        const across = fovFor(16 / 9, CONFIG.lens) / 2 * DEG;
        for (const flight of flights) {
            const points = ways(flight);
            const nearest = Math.min(...points.map((p) => Math.hypot(p[0], p[2])));
            expect(nearest).toBeLessThan(700);
            const last = points[points.length - 1];
            const up = Math.atan2(last[1] - EYE[1], Math.hypot(last[0], last[2]));
            expect(up).toBeGreaterThan(12 * DEG);
            expect(up).toBeLessThan(across - 3 * DEG);
            // From behind the seat and away over the city.
            expect(flight.from[2]).toBeGreaterThan(0);
            expect(flight.to[2]).toBeLessThan(-2000);
        }
    });

    test('the flights take the sides by turns, come now and then and not too often, and are the same every time', () => {
        flights.slice(1).forEach((flight, k) => {
            expect(Math.sign(flight.from[0])).toBe(-Math.sign(flights[k].from[0]));
            const gap = flight.at - flights[k].at;
            expect(gap).toBeGreaterThanOrEqual(B.every[0]);
            expect(gap).toBeLessThanOrEqual(B.every[1]);
        });
        expect(flights[0].at).toBe(B.first);
        expect(BM.flightOf(4, B)).toEqual(flights[4]);
        // A new flight never sets out while the last is still overhead.
        for (let k = 1; k < flights.length; k++) expect(flights[k].at).toBeGreaterThan(flights[k - 1].at + flights[k - 1].seconds + 10);
    });

    test('A V: the leader on the line and each wingman behind and to a side of its own', () => {
        const flight = flights[0];
        const t = flight.at + 10;
        const [lead, left, right] = [0, 1, 2].map((i) => BM.planeAt(flight, i, t, B).point);
        const back = (p) => (lead[0] - p[0]) * flight.dir[0] + (lead[1] - p[1]) * flight.dir[1] + (lead[2] - p[2]) * flight.dir[2];
        expect(back(left)).toBeCloseTo(B.formation.back, 6);
        expect(back(right)).toBeCloseTo(B.formation.back, 6);
        expect(Math.hypot(left[0] - right[0], left[2] - right[2])).toBeCloseTo(2 * B.formation.aside, 3);
        expect(BM.planeAt(flight, 0, flight.at - 1, B)).toBeNull();
        expect(BM.planeAt(flight, 0, flight.at + flight.seconds + 1, B).flying).toBe(false);
    });
});

describe('THEIR CONTRAILS', () => {
    const flight = flights[0];

    test('WHERE THE PLANE HAS BEEN: oldest first, forming a little behind it, each point on its engine\'s own way', () => {
        const t = flight.at + 20;
        const trail = BM.trailOf(flight, 0, 1, t, 0, B);
        expect(trail.length).toBeGreaterThan(10);
        for (let k = 1; k < trail.length; k++) expect(trail[k].age).toBeLessThan(trail[k - 1].age);
        const plane = BM.planeAt(flight, 0, t, B).point;
        const newest = trail[trail.length - 1].point;
        // Forms `gap` meters behind, beside the engine on that side.
        const along = (plane[0] - newest[0]) * flight.dir[0] + (plane[1] - newest[1]) * flight.dir[1] + (plane[2] - newest[2]) * flight.dir[2];
        expect(along).toBeGreaterThanOrEqual(C.gap - 1e-6);
        expect(along).toBeLessThan(C.gap + C.step * B.speed + 1);
        const across = Math.hypot(...[0, 1, 2].map((i) => plane[i] + flight.dir[i] * -along - newest[i]));
        expect(across).toBeCloseTo(C.engines, 3);
        // And nothing before the plane set out.
        expect(BM.trailOf(flight, 0, 1, flight.at - 5, 0, B)).toEqual([]);
    });

    test('THIN BY THE PLANE, WIDE AND FAINT BEHIND: wider with age, fading in as it forms and out as it dies, and gone after its life', () => {
        // While it flies: thin and only just forming by the plane, wider and
        // full behind.
        const flying = BM.trailOf(flight, 0, -1, flight.at + flight.seconds - 1, 0, B);
        for (let k = 1; k < flying.length; k++) expect(flying[k].width).toBeLessThanOrEqual(flying[k - 1].width + 1e-9);
        const newest = flying[flying.length - 1];
        expect(newest.width).toBeLessThan(C.width[0] + 2);
        expect(newest.alpha).toBeLessThan(C.alpha * 0.5);
        expect(Math.max(...flying.map((p) => p.alpha))).toBeCloseTo(C.alpha, 2);
        expect(flying[0].width).toBeGreaterThan(newest.width * 4);
        // Long after it has gone over: wide, and the oldest of it fading out.
        const later = BM.trailOf(flight, 0, -1, flight.at + C.life * 0.97, 0, B);
        expect(later[0].width).toBeGreaterThan(C.width[1] * 0.9);
        expect(later[0].alpha).toBeLessThan(C.alpha * 0.2);
        for (const p of later) expect(p.age).toBeLessThanOrEqual(C.life + 1e-9);
        // Long after the flight, nothing at all.
        expect(BM.trailOf(flight, 0, -1, flight.at + flight.seconds + C.life + 5, 0, B)).toEqual([]);
    });

    test('NOT HUNG IN THE SKY (Steve\'s QA, 2026-11-25: "persist a bit too long"): a stretch of contrail is gone within half a minute, and is full for half of that', () => {
        expect(C.life).toBeLessThanOrEqual(30);
        // Shorter-lived than a flight takes to cross, so it does not outstay it.
        expect(C.life).toBeLessThan(flight.seconds);
        // Full for the first half of its life, before it fades.
        const half = BM.trailOf(flight, 0, -1, flight.at + flight.seconds * 0.9, 0, B)
            .filter((p) => p.age > C.form * 2 && p.age < C.life * (1 - C.fade));
        expect(half.length).toBeGreaterThan(3);
        for (const p of half) expect(p.alpha).toBeCloseTo(C.alpha, 6);
        // Spreading about as fast as it did: it reaches its full width over its life.
        expect((C.width[1] - C.width[0]) / C.life).toBeGreaterThan(1);
        expect((C.width[1] - C.width[0]) / C.life).toBeLessThan(1.4);
    });

    test('they drift downwind with age, and not at all in still air', () => {
        const t = flight.at + 30;
        const still = BM.trailOf(flight, 1, 1, t, 0, B);
        const windy = BM.trailOf(flight, 1, 1, t, 1, B);
        still.forEach((p, k) => expect(windy[k].point[0] - p.point[0]).toBeCloseTo(C.drift * p.age, 6));
    });

    test('the sky has a flight in it while anything of one is left, and no more than two at once', () => {
        for (let t = 0; t < 2000; t += 3) {
            const live = BM.flightsAt(t, B);
            expect(live.length).toBeLessThanOrEqual(2);
            for (const one of live) expect(one.at).toBeLessThanOrEqual(t);
        }
        expect(BM.flightsAt(B.first - 1, B)).toEqual([]);
        expect(BM.flightsAt(B.first + 1, B).map((f) => f.k)).toEqual([0]);
    });
});

describe('as they are drawn, on real three.js', () => {
    let THREE;
    let view;
    beforeAll(async () => {
        THREE = await loadRealThree();
        globalThis.THREE = THREE;
        const { createBomberView } = await import('../www/titan/js/bomberview.js');
        view = createBomberView(new THREE.Scene(), CONFIG);
    });
    afterAll(() => { delete globalThis.THREE; });

    test('PLANES ONLY WHILE THEY FLY, and a ribbon that is the sky\'s color, fades itself and writes no depth', () => {
        view.sync({ time: B.first - 1, look: lookAt(0, CONFIG) });
        expect(view.state()).toMatchObject({ flights: 0, flying: 0, points: 0 });
        view.sync({ time: B.first + 12, look: lookAt(0, CONFIG) });
        expect(view.state().flying).toBe(B.count);
        expect(view.planes.filter((p) => p.visible)).toHaveLength(B.count);
        expect(view.state().points).toBeGreaterThan(B.count * 2 * 5);
        const paint = view.contrails.material;
        expect(paint.fog).toBe(false);
        expect(paint.userData.selfFog).toBe(true);
        expect(paint.transparent).toBe(true);
        expect(paint.depthWrite).toBe(false);
        expect(paint.vertexColors).toBe(true);
        expect(view.contrails.geometry.getAttribute('color').itemSize).toBe(4);
        expect(view.planes[0].material.fog).toBe(true);
    });

    test('THE STORM GREYS THEM: the ribbon is darker in the storm\'s look than in the opening\'s', () => {
        view.sync({ time: B.first + 12, look: lookAt(0, CONFIG) });
        const calm = view.contrails.material.color.clone();
        view.sync({ time: B.first + 12, look: lookAt(1, CONFIG) });
        const storm = view.contrails.material.color.clone();
        expect(storm.r + storm.g + storm.b).toBeLessThan(calm.r + calm.g + calm.b - 0.1);
    });

    test('EACH QUAD FACES THE SEAT: the ribbon\'s width lies across the line of sight, at the width the trail says', () => {
        view.sync({ time: B.first + 25, look: lookAt(0, CONFIG), wind: 0.4 });
        const positions = view.contrails.geometry.getAttribute('position').array;
        const alpha = view.contrails.geometry.getAttribute('color').array;
        let checked = 0;
        for (let v = 0; v < positions.length / 3; v += 2) {
            if (alpha[v * 4 + 3] <= 0.01) continue;
            const a = [positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2]];
            const b = [positions[v * 3 + 3], positions[v * 3 + 4], positions[v * 3 + 5]];
            const mid = a.map((x, i) => (x + b[i]) / 2);
            const toEye = mid.map((x, i) => x - EYE[i]);
            const across = a.map((x, i) => b[i] - x);
            const dot = across.reduce((s, x, i) => s + x * toEye[i], 0) / (Math.hypot(...across) * Math.hypot(...toEye));
            expect(Math.abs(dot)).toBeLessThan(1e-3);
            expect(Math.hypot(...across)).toBeGreaterThan(C.width[0] - 1e-3);
            expect(Math.hypot(...across)).toBeLessThan(C.width[1] + 1e-3);
            checked += 1;
        }
        expect(checked).toBeGreaterThan(20);
    });

    test('EACH FLIGHT IS TOLD TO THE SOUND ONCE, as it sets out, with its leader\'s way; and put away with the sky while the fog is on', () => {
        view.takeHeard();
        const fresh = flights[1];
        view.sync({ time: fresh.at - 0.5 });
        expect(view.takeHeard()).toEqual([]);
        view.sync({ time: fresh.at + 0.2 });
        const heard = view.takeHeard();
        expect(heard).toHaveLength(1);
        expect(heard[0]).toMatchObject({ kind: 'flight', from: fresh.at, to: fresh.at + fresh.seconds });
        expect(heard[0].positionAt(fresh.at + 5)).toEqual(BM.planeAt(fresh, 0, fresh.at + 5, B).point);
        expect(heard[0].positionAt(fresh.at + fresh.seconds + 5)).toBeNull();
        view.sync({ time: fresh.at + 3 });
        expect(view.takeHeard()).toEqual([]);
        view.show(false);
        expect(view.group.visible).toBe(false);
        view.show(true);
    });
});
