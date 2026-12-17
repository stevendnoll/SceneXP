// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The flash governor (www/nightmare/js/comfort.js, PRD 12).
 *
 * The promise is a hard one and a plain one: never more than three large
 * flashes of the whole picture in any second, whatever asks and however
 * often. Held here on the governor, and then over a whole night's strokes
 * and flares, since a governor nobody asks keeps no promise at all.
 */
import { seeded } from '../www/nightmare/js/woods.js';

const { NIGHTMARE_CONFIG: C, NIGHTMARE_LIGHTNING: STORM } = await import('../www/nightmare/js/config.js');
const G = await import('../www/nightmare/js/comfort.js');
const N = await import('../www/nightmare/js/night.js');
const { buildWoods } = await import('../www/nightmare/js/woods.js');

const K = C.comfort;
const woods = buildWoods(C.woods, C.camp);

/** The most in any window that slides over a list of times. */
const worst = (times, window) => Math.max(0, ...times.map((from) => times.filter((at) => at >= from && at < from + window).length));

describe('the governor', () => {
    test('three a second is the most there is, which is the limit the guidance gives', () => {
        expect(K.window).toBe(1);
        expect(K.most).toBe(3);
    });

    test('NEVER MORE THAN THREE IN ANY SECOND, whatever asks and however often', () => {
        for (const seed of [2, 9, 31]) {
            const rng = seeded(seed);
            const governor = G.createGovernor();
            const given = [];
            const kinds = [...Object.keys(K.keep), 'something-new'];
            for (let t = 0; t < 60; t += 0.01 + rng() * 0.05) {
                if (G.askFlash(governor, t, kinds[Math.floor(rng() * kinds.length)], K)) given.push(t);
            }
            expect(given.length).toBeGreaterThan(60);
            expect(worst(given, K.window)).toBeLessThanOrEqual(K.most);
        }
    });

    test('a kind leaves free what it must, and a refusal is not counted', () => {
        const governor = G.createGovernor();
        // The storm may have two in a second and no more, so there is
        // always one for the visitor's own flare.
        expect(G.askFlash(governor, 10, 'storm', K)).toBe(true);
        expect(G.askFlash(governor, 10.1, 'storm', K)).toBe(true);
        expect(G.askFlash(governor, 10.2, 'storm', K)).toBe(false);
        expect(G.askFlash(governor, 10.2, 'background', K)).toBe(false);
        expect(G.flashesIn(governor, 10.2, K.window)).toBe(2);
        expect(G.askFlash(governor, 10.3, 'visitor', K)).toBe(true);
        expect(G.askFlash(governor, 10.4, 'visitor', K)).toBe(false);
        // A second on, the first has been forgotten.
        expect(G.askFlash(governor, 11.01, 'visitor', K)).toBe(true);
    });

    test('A RANK NOBODY NAMED GIVES WAY TO EVERYTHING, even one named for a thing every object has', () => {
        for (const rank of ['nonsense', undefined, 'toString', 'constructor']) {
            const governor = G.createGovernor();
            expect(G.askFlash(governor, 0, rank, K)).toBe(true);
            expect(G.askFlash(governor, 0.1, rank, K)).toBe(false);
        }
        expect(K.keep.visitor).toBe(0);
        expect(K.keep.storm).toBeGreaterThan(K.keep.visitor);
    });
});

describe('and it is asked', () => {
    const view = { yaw: 0, pitch: 1, act: false, nightfall: true };
    /** A night in its storm, with a flash asked for by nobody yet. */
    const inStorm = (seed = 11) => {
        const from = C.arc.acts[1] * (C.levels.medium.dark - C.arc.dawn);
        const night = N.createNight(C, 'medium', { seed, from, woods, lesson: false });
        for (let i = 0; night.phase !== 'dark' && i < 60 * 60; i++) N.stepNight(night, view, C, woods);
        expect(night.phase).toBe('dark');
        return night;
    };

    test('NO STROKE WITHOUT ITS YES: with the second already spent, it is dropped, not shown late, and not heard', () => {
        const open = inStorm();
        const shut = inStorm();
        const seen = { open: [], shut: [] };
        for (let i = 0; i < 60 * 118; i++) {
            for (const [name, night] of [['open', open], ['shut', shut]]) {
                // Nobody is let near enough to end it.
                for (const figure of night.figures) if (figure.state === 'coming') figure.timer = 9;
                // One night's governor has had all the storm may have.
                if (name === 'shut') night.governor.flashes = [night.time, night.time];
                for (const event of N.stepNight(night, view, C, woods)) if (event.type === 'stroke' || event.type === 'thunder') seen[name].push(event.type);
            }
        }
        expect(seen.open.filter((type) => type === 'stroke')).toHaveLength(C.weather.strokes.at.length);
        expect(seen.open.filter((type) => type === 'thunder')).toHaveLength(C.weather.strokes.at.length);
        expect(seen.shut).toEqual([]);
        expect(shut.strokes).toHaveLength(0);
        expect(shut.thunder).toHaveLength(0);
    });

    test('a flare is counted as it lights and as it dies, and nothing it does is quick', () => {
        const night = inStorm();
        N.stepNight(night, view, C, woods);
        night.strokes = [];
        N.lightFlare(night, C);
        expect(night.governor.flashes).toEqual([night.time]);
        for (let i = 0; i < 60 * (C.flare.light + C.flare.burn + 0.2); i++) N.stepNight(night, view, C, woods);
        expect(G.flashesIn(night.governor, night.time, K.window)).toBe(1);
        expect(C.flare.light).toBeGreaterThanOrEqual(0.5);
        expect(C.flare.fade).toBeGreaterThanOrEqual(0.5);
    });

    test('A STROKE IS ONE SWELL AND NEVER TWO, and the shared part keeps its own floor between them', () => {
        const L = STORM.storm.lightning;
        expect(L.strokeChance).toBe(0);
        expect(L.reduced.strokeChance).toBe(0);
        expect(L.minGapSeconds).toBeGreaterThan(1 / 3);
        // Its own schedule never fires: every stroke is the night's.
        expect(L.rate.every((key) => key.value === 0)).toBe(true);
        // And the authored ones are never near each other.
        const span = 0.35 * (C.levels.easy.dark - C.arc.dawn) - C.weather.rain.ends;
        const S = C.weather.strokes;
        for (let i = 1; i < S.at.length; i++) {
            expect((S.at[i] - S.at[i - 1]) * span - 2 * S.jitter - (i === 1 ? S.wait : 0)).toBeGreaterThan(0);
        }
    });

    test('THE GLIMPSE NEED NOT ASK, because nothing can have flashed in the second before it', () => {
        // The night stops at the catch, so the last flash there can have
        // been is one at that moment. The glimpse comes more than a whole
        // window after it, and is one. (Nor is one drawn on past the catch:
        // the storm is put out with the lights, tests/nightmare-main.)
        expect(C.ending.lost.glimpse[0]).toBeGreaterThanOrEqual(K.window);
    });
});
