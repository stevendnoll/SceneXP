// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * What comes up off the fire (www/nightmare/js/embers.js, TASKS N8).
 */
const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const M = await import('../www/nightmare/js/embers.js');

const E = C.fire.embers;
const embers = M.emberList(E);
/** How brightly the fire's embers glow all together, over a few seconds. */
const glowOf = (fuel) => {
    let sum = 0;
    for (let t = 0; t < 12; t += 0.25) {
        embers.forEach((ember, i) => { sum += M.emberGlow(M.emberAt(ember, t, E).age, i, embers.length, fuel); });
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
                // Never out across the room.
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

