// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * A gust of wind (www/nightmare/js/weather.js): that it waits, rises, holds and
 * goes, each inside its range. When one gets up, and all the rest of the storm,
 * is tests/nightmare-walkweather.
 */
const W = await import('../www/nightmare/js/weather.js');
const { WALK } = await import('../www/nightmare/js/walkground.js');
const { seeded } = await import('../www/nightmare/js/woods.js');

const G = WALK.sky.gusts;

describe('the gusts', () => {
    test('a gust waits out a lull, rises, holds and goes, each inside its range, and no two the same', () => {
        const rng = seeded(3);
        const peaks = new Set();
        let from = 0;
        for (let i = 0; i < 60; i++) {
            const gust = W.nextGust(from, rng, G);
            expect(gust.at - from).toBeGreaterThanOrEqual(G.lull[0]);
            expect(gust.at - from).toBeLessThanOrEqual(G.lull[1]);
            expect(gust.peak).toBeGreaterThanOrEqual(G.peak[0]);
            expect(gust.peak).toBeLessThanOrEqual(G.peak[1]);
            expect(gust.ends).toBeCloseTo(gust.at + gust.rise + gust.hold + gust.fall, 9);
            // Nothing in the lull, its peak while it holds, nothing after.
            expect(W.gustShare(gust, gust.at)).toBe(0);
            expect(W.gustShare(gust, gust.at + gust.rise + gust.hold / 2)).toBeCloseTo(gust.peak, 9);
            expect(W.gustShare(gust, gust.ends)).toBe(0);
            peaks.add(gust.peak.toFixed(4));
            from = gust.ends;
        }
        expect(peaks.size).toBeGreaterThan(50);
        expect(W.gustShare(null, 4)).toBe(0);
    });
});

