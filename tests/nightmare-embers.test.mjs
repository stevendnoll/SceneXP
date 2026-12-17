// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * What comes up off the fire (www/nightmare/js/embers.js, TASKS N8): the
 * embers that rise all night, and the sparks a log or a stick throws up.
 */
const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const M = await import('../www/nightmare/js/embers.js');

const E = C.fire.embers;
const FIRE = { x: C.fire.at.x, y: C.fire.at.y, z: C.fire.at.z };
const embers = M.emberList(E);
/** How brightly the fire's embers glow all together, over a few seconds. */
const glowOf = (fuel, drawn = 0) => {
    let sum = 0;
    for (let t = 0; t < 12; t += 0.25) {
        embers.forEach((ember, i) => { sum += M.emberGlow(M.emberAt(ember, t, E).age, i, embers.length, fuel, drawn); });
    }
    return sum;
};

describe('the embers', () => {
    test('each goes up from the fire, slowing, strays a little, and is out by the end of its life', () => {
        for (const [i, ember] of embers.entries()) {
            let last = null;
            for (let k = 0; k <= 40; k++) {
                // From birth to just short of the next one.
                const t = ember.life * (1 - ember.phase + k / 40.01);
                const at = M.emberAt(ember, t, E);
                expect(at.age).toBeCloseTo(k / 40.01, 6);
                if (last) expect(at.y).toBeGreaterThan(last.y);
                last = at;
                expect(at.y).toBeGreaterThanOrEqual(E.from);
                expect(at.y).toBeLessThanOrEqual(E.from + E.rise[1]);
                // Never off across the camp with no wind to take it.
                expect(Math.hypot(at.x, at.z)).toBeLessThan(E.out + E.stray * 1.5);
            }
            expect(M.emberGlow(0, i, embers.length, 1)).toBe(0);
            expect(M.emberGlow(1, i, embers.length, 1)).toBe(0);
            expect(M.emberGlow(0.2, i, embers.length, 1)).toBeGreaterThan(0.5);
        }
    });

    test('FEWER AS THE FIRE BURNS DOWN, and none from a fire that is out', () => {
        const at = [1, 0.75, 0.5, 0.25, 0.1].map((fuel) => glowOf(fuel));
        at.slice(1).forEach((glow, i) => expect(glow).toBeLessThan(at[i] * 0.95));
        expect(at[4]).toBeGreaterThan(0);
        expect(glowOf(0)).toBe(0);
        // A knock that draws the fire down takes them with it.
        expect(glowOf(1, 1)).toBe(0);
        expect(glowOf(1, 0.5)).toBeCloseTo(glowOf(1) / 2, 9);
    });

    test('a gust carries them the way the wind blows, the older the farther', () => {
        const ember = embers[0];
        for (const toward of [0, 1.2, -2.6]) {
            const moved = (age) => {
                const t = ember.life * (1 - ember.phase + age);
                const still = M.emberAt(ember, t, E, toward, 0);
                const blown = M.emberAt(ember, t, E, toward, 1);
                const x = blown.x - still.x;
                const z = blown.z - still.z;
                // Along `toward`, a bearing: 0 is -z and it turns right.
                expect(x * Math.cos(toward) + z * Math.sin(toward)).toBeCloseTo(0, 9);
                return x * Math.sin(toward) - z * Math.cos(toward);
            };
            expect(moved(0.9)).toBeGreaterThan(moved(0.4));
            expect(moved(0.4)).toBeGreaterThan(0);
        }
    });

    test('they are hot when they are new and dull as they go, and the same fire every time', () => {
        expect(M.heatOf(0)).toEqual([1, 0, 0]);
        expect(M.heatOf(0.5)).toEqual([0, 1, 0]);
        expect(M.heatOf(1)).toEqual([0, 0, 1]);
        for (let age = 0; age <= 1; age += 0.05) expect(M.heatOf(age).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
        expect(M.emberList(E)).toEqual(embers);
        expect(M.emberList(E, E.mobile)).toEqual(embers.slice(0, E.mobile));
    });
});

describe('the sparks', () => {
    test('thrown all at once from one place, they go up and out, slow, come down, and are gone', () => {
        const sparks = M.createSparks(E);
        expect(M.throwSparks(sparks, FIRE, E.sparks.log, E)).toBe(E.sparks.log);
        for (const spark of sparks.list) expect(M.sparkAt(spark, E)).toMatchObject({ x: FIRE.x, y: FIRE.y, z: FIRE.z, age: 0 });
        M.stepSparks(sparks, 0.25);
        const up = sparks.list.map((spark) => M.sparkAt(spark, E));
        expect(up.every((at) => at.y > FIRE.y)).toBe(true);
        // Every way round, and none of them far.
        expect(up.some((at) => at.x > FIRE.x) && up.some((at) => at.x < FIRE.x)).toBe(true);
        expect(up.some((at) => at.z > FIRE.z) && up.some((at) => at.z < FIRE.z)).toBe(true);
        let nearest = Infinity;
        for (let t = 0.25; t < E.sparks.life[1] + 0.1; t += 0.05) {
            for (const spark of sparks.list) {
                const at = M.sparkAt(spark, E);
                expect(at.y).toBeGreaterThan(0);
                expect(at.y).toBeLessThan(FIRE.y + 1.6);
                nearest = Math.min(nearest, Math.hypot(at.x, at.z));
            }
            M.stepSparks(sparks, 0.05);
        }
        // NONE OF THEM REACHES THE VISITOR.
        expect(nearest).toBeGreaterThan(0.6);
        expect(sparks.list).toEqual([]);
    });

    test('a visitor who feeds the fire as fast as they can never has more than there is room for', () => {
        const sparks = M.createSparks(E, E.sparks.mobile);
        for (let i = 0; i < 6; i++) M.throwSparks(sparks, { ...FIRE, x: i }, E.sparks.log, E);
        expect(sparks.list).toHaveLength(E.sparks.mobile);
        // The newest are the ones kept.
        expect(sparks.list[sparks.list.length - 1].from.x).toBe(5);
        expect(sparks.list.filter((spark) => spark.from.x === 5)).toHaveLength(E.sparks.log);
    });

    test('one that has come down lies on the ground and not under it', () => {
        const spark = { from: { x: 0, y: 0.05, z: 0 }, vx: 0, vy: 0, vz: 0, life: 10, age: 5 };
        expect(M.sparkAt(spark, E).y).toBe(0.01);
    });
});
