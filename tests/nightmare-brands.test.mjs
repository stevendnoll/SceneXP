// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * A burning stick, thrown from the fire (www/nightmare/js/brands.js, and
 * its part of the rule of light in light.js).
 *
 * Steve, after whole nights (2026-12-13): "There just isn't much for the
 * user to do, and the only strategy that I can think of is making sure the
 * wood lasts until dawn." A stick is the one thing a visitor does AHEAD of
 * them, and it is paid for out of the fire, so it is a trade and not a
 * gift.
 *
 * What is held here: that it is light and nothing else (whatever stands in
 * its circle is held by the rule of light, with no rule of its own), that
 * the fire pays for it, that it lands where the visitor is looking and
 * never where a stick could not lie, and that it burns down and goes out.
 */
const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const B = await import('../www/nightmare/js/brands.js');
const L = await import('../www/nightmare/js/light.js');
const F = await import('../www/nightmare/js/fire.js');
const { buildWoods } = await import('../www/nightmare/js/woods.js');

const K = C.brand;
const DEG = Math.PI / 180;
const woods = buildWoods(C.woods, C.camp);
const EYE = C.seat.eyeHeight;
/** A fire with `fuel` in it. */
const fireOf = (fuel) => ({ ...F.createFire(C.fuel, 10), fuel, out: fuel <= 0 });
/** The pitch at which the line of sight meets the ground `range` meters out. */
const pitchFor = (range) => -Math.atan(EYE / range);
const DT = 1 / 60;
const runFor = (brands, seconds) => {
    const events = [];
    for (let i = 0; i < Math.round(seconds * 60); i++) events.push(...B.stepBrands(brands, DT, C));
    return events;
};

describe('where it lands', () => {
    test('WHERE THE VISITOR IS LOOKING: where the line of sight meets the ground, on the bearing of the view', () => {
        for (const range of [5, 7.5, 10]) {
            for (const degrees of [0, 40, -120, 180]) {
                const view = { yaw: degrees * DEG, pitch: pitchFor(range) };
                expect(B.throwRange(view, C)).toBeCloseTo(range, 9);
                const to = B.landingFor(view, C);
                expect(Math.hypot(to.x, to.z)).toBeCloseTo(range, 9);
                expect(Math.atan2(to.x, -to.z)).toBeCloseTo(Math.atan2(Math.sin(view.yaw), Math.cos(view.yaw)), 9);
            }
        }
    });

    test('no nearer than a toss and no farther than a throw, and a level view or a raised one is a long throw', () => {
        expect(B.throwRange({ yaw: 0, pitch: -1.2 }, C)).toBe(K.near);
        expect(B.throwRange({ yaw: 0, pitch: pitchFor(K.near - 1) }, C)).toBe(K.near);
        expect(B.throwRange({ yaw: 0, pitch: pitchFor(K.far + 5) }, C)).toBe(K.far);
        expect(B.throwRange({ yaw: 0, pitch: 0 }, C)).toBe(K.far);
        expect(B.throwRange({ yaw: 0, pitch: 0.4 }, C)).toBe(K.far);
        // Past the fire, which is under two meters off, and inside what
        // the fire lights when it is full: a stick is for where the fire
        // has drawn back from, or for the far side of it.
        expect(K.near).toBeGreaterThan(Math.hypot(C.fire.at.x, C.fire.at.z) + 1);
        expect(K.far).toBeGreaterThan(C.fire.circle.most);
        expect(K.far).toBeLessThan(C.watch.first[0]);
    });

    test('NEVER IN A TRUNK, UNDER THE TENT, OR BACK IN THE FIRE: the nearest clear ground on that bearing', () => {
        let moved = 0;
        for (let degrees = -180; degrees < 180; degrees += 3) {
            for (const range of [4, 6, 8, 11]) {
                const view = { yaw: degrees * DEG, pitch: pitchFor(range) };
                const to = B.landingFor(view, C, woods);
                expect(to).not.toBeNull();
                // On the bearing still.
                const off = Math.atan2(to.x, -to.z) - degrees * DEG;
                expect(Math.abs(Math.atan2(Math.sin(off), Math.cos(off)))).toBeLessThan(1e-9);
                const at = Math.hypot(to.x, to.z);
                expect(at).toBeGreaterThanOrEqual(K.near - 1e-9);
                expect(at).toBeLessThanOrEqual(K.far + 1e-9);
                // Clear of everything a stick cannot lie in.
                for (const trunk of woods.trunks) expect(Math.hypot(to.x - trunk.x, to.z - trunk.z)).toBeGreaterThanOrEqual(trunk.radius + 0.25 - 1e-9);
                expect(Math.hypot(to.x - C.fire.at.x, to.z - C.fire.at.z)).toBeGreaterThanOrEqual(C.watch.firePit);
                if (Math.abs(at - range) > 1e-6) moved += 1;
            }
        }
        // The woods are woods: some of those throws had to land beside
        // where they were aimed. (The tent is among them.)
        expect(moved).toBeGreaterThan(3);
        // Toward the tent, the stick lands short of it or past it.
        const T = woods.tent;
        const tentView = { yaw: Math.atan2(T.x, -T.z), pitch: pitchFor(Math.hypot(T.x, T.z)) };
        const by = B.landingFor(tentView, C, woods);
        expect(Math.abs(Math.hypot(by.x, by.z) - Math.hypot(T.x, T.z))).toBeGreaterThan(T.halfLength - 0.3);
    });

    test('ground with nowhere to lie on that bearing at all is no throw', () => {
        // A wall of trunks, all the way out.
        const wall = { trunks: [], tent: null };
        for (let r = K.near - 1; r <= K.far + 1; r += 0.2) wall.trunks.push({ x: 0, z: -r, radius: 0.3 });
        expect(B.landingFor({ yaw: 0, pitch: pitchFor(7) }, C, wall)).toBeNull();
        const brands = [];
        const fire = fireOf(0.8);
        expect(B.throwBrand(brands, fire, { yaw: 0, pitch: pitchFor(7) }, C, wall)).toEqual([{ type: 'refused', why: 'nowhere' }]);
        // And nothing was paid for it.
        expect(fire.fuel).toBe(0.8);
        expect(brands).toEqual([]);
    });
});

describe('what it costs', () => {
    test('THE FIRE PAYS AS IT LEAVES THE HAND, and the fire\'s own circle draws in by that much', () => {
        const brands = [];
        const fire = fireOf(0.8);
        const view = { yaw: 30 * DEG, pitch: pitchFor(8) };
        const events = B.throwBrand(brands, fire, view, C, woods);
        expect(events).toHaveLength(1);
        expect(events[0]).toMatchObject({ type: 'thrown', id: 1 });
        expect(fire.fuel).toBeCloseTo(0.8 - K.cost, 12);
        expect(L.circleOf(fire.fuel, C)).toBeLessThan(L.circleOf(0.8, C));
        // A real cost: a good part of a log, and not so much that one is
        // never worth it.
        expect(K.cost).toBeGreaterThanOrEqual(C.fuel.log * 0.2);
        expect(K.cost).toBeLessThanOrEqual(C.fuel.log * 0.6);
        // It left from beside the visitor, under the eye, and is going
        // where they are looking.
        const [x, y, z] = events[0].at;
        expect(Math.hypot(x, z)).toBeLessThan(0.6);
        expect(y).toBeLessThan(EYE);
        expect(y).toBeGreaterThan(EYE - 0.5);
        expect(events[0].to[1]).toBe(0);
        expect(Math.hypot(events[0].to[0], events[0].to[2])).toBeGreaterThanOrEqual(K.near - 1e-9);
        expect(brands).toEqual([{ id: 1, x: events[0].to[0], z: events[0].to[2], from: { x, y, z }, air: 0, landed: false, left: 0 }]);
    });

    test('A FIRE BURNING LOW HAS NONE TO SPARE, and a fire that is out has none at all', () => {
        expect(B.refusal([], fireOf(K.least), C)).toBeNull();
        expect(B.refusal([], fireOf(K.least - 0.001), C)).toBe('low');
        expect(B.refusal([], fireOf(0), C)).toBe('low');
        expect(B.refusal([], { ...fireOf(0.5), out: true }, C)).toBe('low');
        const fire = fireOf(K.least - 0.01);
        const brands = [];
        expect(B.throwBrand(brands, fire, { yaw: 0, pitch: -0.2 }, C, woods)).toEqual([{ type: 'refused', why: 'low' }]);
        expect(fire.fuel).toBe(K.least - 0.01);
        expect(brands).toEqual([]);
        // The last stick a fire can spare leaves it burning, not out: a
        // throw never puts the fire out by itself.
        expect(K.least - K.cost).toBeGreaterThan(0.05);
        // And "too low" for a stick is about where the fire is called low.
        expect(Math.abs(K.least - C.fuel.low)).toBeLessThanOrEqual(0.1);
    });

    test('ONLY SO MANY BURN AT ONCE, in the air or on the ground, and each has its own number', () => {
        const brands = [];
        const fire = fireOf(1);
        const view = (degrees) => ({ yaw: degrees * DEG, pitch: pitchFor(7) });
        for (let i = 0; i < K.most; i++) expect(B.throwBrand(brands, fire, view(i * 90), C)[0].type).toBe('thrown');
        expect(B.refusal(brands, fire, C)).toBe('many');
        const paid = fire.fuel;
        expect(B.throwBrand(brands, fire, view(200), C)).toEqual([{ type: 'refused', why: 'many' }]);
        expect(fire.fuel).toBe(paid);
        expect(brands.map((brand) => brand.id)).toEqual([1, 2]);
        expect(K.most).toBe(2);
        // When one has gone out there is room again, and its number is new.
        runFor(brands, K.flight + 0.1);
        brands[0].left = 0.0001;
        runFor(brands, 0.1);
        expect(brands.map((brand) => brand.id)).toEqual([2]);
        expect(B.throwBrand(brands, fire, view(200), C)[0]).toMatchObject({ type: 'thrown', id: 3 });
        // A fire too low is said before too many are burning.
        expect(B.refusal([{}, {}], fireOf(0.01), C)).toBe('low');
    });
});

describe('its flight, and its burning', () => {
    const thrown = (degrees = 0, range = 8) => {
        const brands = [];
        B.throwBrand(brands, fireOf(1), { yaw: degrees * DEG, pitch: pitchFor(range) }, C);
        return brands;
    };

    test('it goes up and over from the hand and comes down where it was thrown, in under a second', () => {
        const brands = thrown(20, 9);
        const [brand] = brands;
        const start = B.brandAt(brand, C);
        expect(start).toEqual(brand.from);
        let highest = 0;
        let last = start;
        for (let i = 0; i < Math.round(K.flight * 60) - 1; i++) {
            expect(B.stepBrands(brands, DT, C)).toEqual([]);
            const at = B.brandAt(brand, C);
            highest = Math.max(highest, at.y);
            // Going away from the hand all the while, and never a jump.
            expect(Math.hypot(at.x - start.x, at.z - start.z)).toBeGreaterThan(Math.hypot(last.x - start.x, last.z - start.z));
            expect(Math.hypot(at.x - last.x, at.y - last.y, at.z - last.z)).toBeLessThan(0.5);
            expect(at.y).toBeGreaterThan(K.height);
            last = at;
        }
        expect(highest).toBeGreaterThan(start.y + 0.5);
        expect(B.flightOf(brand, C)).toBeGreaterThan(0.9);
        expect(B.flightOf(brand, C)).toBeLessThan(1);
        // And it is down.
        const events = runFor(brands, 0.05);
        expect(events).toEqual([{ type: 'landed', id: 1, at: [brand.x, K.height, brand.z] }]);
        expect(B.flightOf(brand, C)).toBe(1);
        expect(B.brandAt(brand, C)).toEqual({ x: brand.x, y: K.height, z: brand.z });
        expect(brand.landed).toBe(true);
        // All of it still to burn, but for the moment since.
        expect(brand.left).toBeGreaterThan(0.99);
        expect(K.flight).toBeLessThan(1);
    });

    test('IN THE AIR IT GIVES NO LIGHT THAT COUNTS, and landed it is all there', () => {
        const brands = thrown();
        expect(B.burning(brands)).toEqual([]);
        runFor(brands, K.flight - 0.1);
        expect(B.burning(brands)).toEqual([]);
        runFor(brands, 0.15);
        expect(B.burning(brands)).toEqual([{ x: brands[0].x, z: brands[0].z, left: brands[0].left }]);
        expect(brands[0].left).toBeGreaterThan(0.99);
    });

    test('it burns for its time, steadily, goes out once, and is gone from the list', () => {
        const brands = thrown();
        runFor(brands, K.flight + DT);
        runFor(brands, K.burn / 2);
        expect(brands[0].left).toBeCloseTo(0.5, 1);
        const events = runFor(brands, K.burn / 2 + 0.2);
        expect(events).toEqual([{ type: 'spent', id: 1, at: [expect.any(Number), K.height, expect.any(Number)] }]);
        expect(brands).toEqual([]);
        expect(runFor(brands, 5)).toEqual([]);
        // Long enough to plan round, and far short of a log's burning.
        expect(K.burn).toBeGreaterThanOrEqual(15);
        expect(K.burn).toBeLessThanOrEqual(40);
    });
});

describe('IT IS LIGHT, AND SO IT NEEDS NO RULE OF ITS OWN', () => {
    const HOLD = C.light.hold;
    /** The light on one of them standing `range` meters from a stick lying
     *  at the origin of this little world, far from the fire. */
    const at = { x: 40, z: 40 };
    const state = (left) => ({ yaw: 0, pitch: 0, torch: false, fuel: 0, brands: left === null ? [] : [{ ...at, left }] });
    const lightOn = (range, left, size = 1) => L.figureLight({ x: at.x + range, z: at.z, size }, state(left), C);

    test('its circle is designed, and its brightness solved from the circle, as the fire\'s is', () => {
        expect(L.brandCircle(1, C)).toBe(K.circle);
        expect(L.brandCircle(0, C)).toBe(0);
        expect(L.brandCircle(0.25, C)).toBeCloseTo(K.circle * 0.25 ** K.curve, 12);
        expect(L.brandCircle(7, C)).toBe(K.circle);
        expect(L.brandCircle(-1, C)).toBe(0);
        expect(L.brandIntensity(0, C)).toBe(0);
        for (const left of [1, 0.6, 0.2]) {
            const radius = L.brandCircle(left, C);
            // At the edge of its circle the light is exactly the hold.
            expect(L.brandIntensity(left, C) * L.distanceAttenuation(radius, K.cutoff, K.decay)).toBeCloseTo(HOLD, 12);
        }
        // Its light is over it, and the stick itself lies on the ground.
        expect(L.brandPlace({ x: 3, z: -4 }, C)).toEqual({ x: 3, y: K.lamp, z: -4 });
        expect(K.lamp).toBeGreaterThan(K.height + 0.3);
        expect(K.height).toBeLessThan(K.stick.radius * 3);
        expect(K.height).toBeGreaterThanOrEqual(K.stick.radius);
        // Smaller than the fire's (which came in from ten meters to six
        // and a half, 2026-12-20), and well inside its own cutoff.
        expect(K.circle).toBeLessThan(C.fire.circle.most * 0.7);
        expect(K.circle).toBeGreaterThan(3);
        expect(K.cutoff).toBeGreaterThan(K.circle * 1.5);
    });

    test('WHATEVER STANDS IN ITS CIRCLE IS HELD, and a step outside it is not', () => {
        for (const left of [1, 0.5, 0.15]) {
            const radius = L.brandCircle(left, C);
            expect(L.held(lightOn(radius - 0.35, left), C)).toBe(true);
            expect(L.held(lightOn(radius + 0.35, left), C)).toBe(false);
        }
        // A small one too: it is measured where it is.
        expect(L.held(lightOn(K.circle - 0.35, 1, C.watch.kinds.small.size), C)).toBe(true);
        expect(L.held(lightOn(K.circle + 0.35, 1, C.watch.kinds.small.size), C)).toBe(false);
        // No stick, or a spent one, is no light.
        expect(lightOn(1, null)).toBe(0);
        expect(lightOn(1, 0)).toBe(0);
    });

    test('its circle draws in as it burns, slowly at first and then all at once', () => {
        const radii = [1, 0.75, 0.5, 0.25, 0.05].map((left) => L.brandCircle(left, C));
        for (let i = 1; i < radii.length; i++) expect(radii[i]).toBeLessThan(radii[i - 1]);
        // Half burned, it still holds most of its ground.
        expect(radii[2]).toBeGreaterThan(K.circle * 0.65);
    });

    test('it is one more light in the sum: with the fire, with another stick, and under the flashlight', () => {
        const point = { x: 6, y: 1, z: -3 };
        const base = { yaw: 0, pitch: 0, torch: true, fuel: 0.5 };
        const one = { x: 6.5, z: -2, left: 0.8 };
        const two = { x: 4, z: -4, left: 0.4 };
        const none = L.lightAt(point, base, C);
        const withOne = L.lightAt(point, { ...base, brands: [one] }, C);
        const withBoth = L.lightAt(point, { ...base, brands: [one, two] }, C);
        const alone = (brand) => L.lightAt(point, { yaw: 0, pitch: 0, torch: false, fuel: 0, brands: [brand] }, C);
        expect(withOne).toBeCloseTo(none + alone(one), 12);
        expect(withBoth).toBeCloseTo(none + alone(one) + alone(two), 12);
        expect(alone(one)).toBeGreaterThan(0);
        // Worked out once, it is the same sum.
        const lit = L.lightFrom({ ...base, brands: [one, two] }, C);
        expect(lit.brands).toEqual([
            { x: 6.5, y: K.lamp, z: -2, intensity: L.brandIntensity(0.8, C) },
            { x: 4, y: K.lamp, z: -4, intensity: L.brandIntensity(0.4, C) }
        ]);
        expect(L.lightWith(point, lit, C)).toBeCloseTo(withBoth, 12);
        // A state that names no sticks has none.
        expect(L.lightFrom(base, C).brands).toEqual([]);
    });

    test('BUT IT WEARS NOTHING DOWN: the flashlight\'s own light on a figure is the flashlight\'s alone', () => {
        const figure = { x: at.x + 1, z: at.z };
        const lit = L.lightFrom({ yaw: 0, pitch: 0, torch: true, fuel: 1, brands: [{ ...at, left: 1 }] }, C);
        // Held by the stick, and the beam (pointing the other way) not on it.
        expect(L.held(L.figureLightWith(figure, lit, C), C)).toBe(true);
        expect(L.figureBeamWith(figure, lit, C)).toBe(0);
        // With no flashlight at all there is no beam to count.
        expect(L.figureBeamWith(figure, L.lightFrom({ yaw: 0, pitch: 0, torch: false, fuel: 1 }, C), C)).toBe(0);
        // Dead ahead, the beam's own light is all of the light when the
        // fire is out and no stick burns.
        const ahead = { x: 0, z: -15 };
        const beamOnly = L.lightFrom({ yaw: 0, pitch: 0, torch: true, fuel: 0 }, C);
        expect(L.figureBeamWith(ahead, beamOnly, C)).toBeCloseTo(L.figureLightWith(ahead, beamOnly, C), 12);
        expect(L.figureBeamWith(ahead, beamOnly, C)).toBeGreaterThan(HOLD);
    });
});
