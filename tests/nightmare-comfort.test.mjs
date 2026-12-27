// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The flash governor (www/nightmare/js/comfort.js, PRD 12).
 *
 * Nothing may flash a large part of the picture more than three times in any
 * second, and this walk is held under that, whatever asks and however often.
 * That every stroke of lightning does ask, and is dropped when it is refused, is
 * held here too, since a governor nobody asks keeps no promise at all.
 */
const { NIGHTMARE_CONFIG, NIGHTMARE_LIGHTNING: STORM } = await import('../www/nightmare/js/config.js');
const G = await import('../www/nightmare/js/comfort.js');
const K = await import('../www/nightmare/js/walk.js');
const { strike } = await import('../www/nightmare/js/walkweather.js');
const { buildWoods, seeded } = await import('../www/nightmare/js/woods.js');

const { comfort } = NIGHTMARE_CONFIG;

/** The most in any window that slides over a list of times. */
const worst = (times, window) => Math.max(0, ...times.map((from) => times.filter((at) => at >= from && at < from + window).length));

describe('the governor', () => {
    test('two a second is the most there is, and the guidance gives three', () => {
        expect(comfort.window).toBe(1);
        expect(comfort.most).toBeLessThan(3);
    });

    test('NEVER MORE IN ANY SECOND, whatever asks and however often', () => {
        for (const seed of [2, 9, 31]) {
            const rng = seeded(seed);
            const governor = G.createGovernor();
            const given = [];
            for (let t = 0; t < 60; t += 0.01 + rng() * 0.05) if (G.askFlash(governor, t, comfort)) given.push(t);
            expect(given.length).toBeGreaterThan(60);
            expect(worst(given, comfort.window)).toBe(comfort.most);
        }
    });

    test('a refusal is not counted, and a second on, the first has been forgotten', () => {
        const governor = G.createGovernor();
        expect(G.askFlash(governor, 10, comfort)).toBe(true);
        expect(G.askFlash(governor, 10.1, comfort)).toBe(true);
        for (const at of [10.2, 10.5, 10.99]) expect(G.askFlash(governor, at, comfort)).toBe(false);
        expect(G.askFlash(governor, 11.01, comfort)).toBe(true);
        expect(G.askFlash(governor, 11.02, comfort)).toBe(false);
    });
});

describe('and it is asked', () => {
    test('NO STROKE WITHOUT ITS YES: with the second already spent, it is dropped, not shown late, and not heard', () => {
        const C = K.walkRules(NIGHTMARE_CONFIG);
        const walk = K.createWalk(buildWoods(C.woods, C.camp), C, { seed: 1, from: 3 });
        const strokes = () => walk.events.filter(({ type }) => type === 'stroke').length;
        walk.events.length = 0;
        walk.sky.governor.flashes = Array.from({ length: comfort.most }, () => walk.sky.clock);
        expect(strike(walk, {})).toBe(false);
        expect(strokes()).toBe(0);
        expect(walk.sky.struck).toBe(0);
        // A second later there is room for one.
        walk.sky.clock += comfort.window + 0.01;
        expect(strike(walk, {})).toBe(true);
        expect(strokes()).toBe(1);
    });

    test('A STROKE IS ONE SWELL AND NEVER TWO, and the shared part never strikes by itself', () => {
        const L = STORM.storm.lightning;
        expect(L.strokeChance).toBe(0);
        expect(L.reduced.strokeChance).toBe(0);
        expect(L.minGapSeconds).toBeGreaterThan(1 / 3);
        // Its own schedule never fires: every stroke is the walk's.
        expect(L.rate.every((key) => key.value === 0)).toBe(true);
    });
});
