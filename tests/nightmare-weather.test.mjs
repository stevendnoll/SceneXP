// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The night's weather (www/nightmare/js/weather.js, PLANNING 8) and its
 * flares (js/flares.js, PRD 5.5), on their own clocks.
 *
 * EACH ACT ADDS ONE PRESSURE: wind in the second, rain and lightning in the
 * third, and both going as the sky grays. What is held is that shape, that
 * nothing in it jumps, and that the same seed brings the same weather. What
 * the weather DOES to the figures is in tests/nightmare-night.
 */
const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const W = await import('../www/nightmare/js/weather.js');
const F = await import('../www/nightmare/js/flares.js');
const { seeded, buildWoods } = await import('../www/nightmare/js/woods.js');

const K = C.weather;
const A = C.arc;
const G = K.gusts;
const LEVELS = ['easy', 'medium', 'hard'];
const parts = (level) => W.partsOf(C.levels[level], A, K);
const at = (t, level = 'medium') => W.weatherAt(t, C.levels[level], A, K);

describe('the night\'s weather', () => {
    test('EACH ACT HAS ITS OWN: still air, then wind and a closing sky, then rain, and all of it going by first light', () => {
        for (const level of LEVELS) {
            const P = parts(level);
            expect(P.wind).toBeCloseTo(A.acts[0] * P.light, 9);
            expect(P.storm).toBeCloseTo(A.acts[1] * P.light, 9);
            // The first act: nothing yet.
            for (const share of [0, 0.5, 0.99]) expect(at(P.wind * share, level)).toEqual({ wind: K.wind.calm, rain: 0, cloud: 0 });
            // The second: wind, rising, and the stars going. No rain.
            const early = at(P.wind + K.ease, level);
            const late = at(P.storm - 0.01, level);
            expect(early.wind).toBeCloseTo(K.wind.act[0], 6);
            expect(late.wind).toBeCloseTo(K.wind.act[1], 2);
            expect(late.wind).toBeGreaterThan(early.wind);
            expect(late.rain).toBe(0);
            expect(late.cloud).toBe(1);
            expect(early.cloud).toBeLessThan(0.2);
            // The third: rain, all of it.
            expect(at((P.storm + P.over) / 2, level)).toEqual({ wind: K.wind.storm, rain: 1, cloud: 1 });
            // The rain stops before first light, so the last half minute is
            // quiet enough to hear them in.
            expect(P.light - P.over).toBe(K.rain.ends);
            expect(at(P.over, level).rain).toBe(0);
            expect(at(P.light, level).rain).toBe(0);
            expect(at(C.levels[level].dark, level).wind).toBeCloseTo(K.wind.dawn, 6);
        }
    });

    test('nothing in it jumps', () => {
        const dt = 0.1;
        let last = at(0);
        for (let t = dt; t <= C.levels.medium.dark; t += dt) {
            const now = at(t);
            for (const key of ['wind', 'rain', 'cloud']) {
                expect(Math.abs(now[key] - last[key])).toBeLessThan(0.03);
                expect(now[key]).toBeGreaterThanOrEqual(0);
                expect(now[key]).toBeLessThanOrEqual(1);
            }
            last = now;
        }
        expect(W.stillAir(K)).toEqual(at(0));
    });
});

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

    test('a night\'s gusts are the seed\'s, begin once each, and leave more of the night still than blowing', () => {
        const blow = (seed) => {
            const gusts = W.createGusts(seed, G);
            const out = { began: 0, hard: 0, steps: 0, most: 0, jump: 0 };
            let last = 0;
            for (let t = 0; t < 400; t += 1 / 60) {
                const now = W.stepGusts(gusts, t, 1 / 60, G);
                if (now.began) out.began += 1;
                if (now.share > 0.5) out.hard += 1;
                out.most = Math.max(out.most, now.share);
                out.jump = Math.max(out.jump, Math.abs(now.share - last));
                out.steps += 1;
                last = now.share;
            }
            return out;
        };
        expect(blow(8)).toEqual(blow(8));
        expect(blow(8)).not.toEqual(blow(9));
        for (const seed of [1, 8, 40]) {
            const night = blow(seed);
            expect(night.began).toBeGreaterThan(15);
            expect(night.began).toBeLessThan(45);
            expect(night.most).toBeGreaterThan(0.9);
            expect(night.hard / night.steps).toBeLessThan(0.5);
            // It is heard getting up before it has got up.
            expect(night.jump).toBeLessThan(0.03);
        }
    });

    test('A GUST DRAWS THE FIRE IN, never by more than fifteen hundredths, and not at all in the first act\'s air', () => {
        expect(G.dip.most).toBe(0.15);
        expect(W.dipOf(1, 1, G)).toBeCloseTo(0.15, 12);
        expect(W.dipOf(1, K.wind.storm, G)).toBeCloseTo(0.15, 12);
        expect(W.dipOf(1, K.wind.calm, G)).toBe(0);
        expect(W.dipOf(0, 1, G)).toBe(0);
        // Harder in a harder wind, and with a harder gust.
        expect(W.dipOf(1, 0.4, G)).toBeGreaterThan(W.dipOf(1, 0.3, G));
        expect(W.dipOf(0.9, 0.5, G)).toBeGreaterThan(W.dipOf(0.5, 0.5, G));
        expect(W.dipOf(0.5, 0.5, G)).toBeGreaterThan(0);
        // The second act is told of by its first gust, which is after its
        // wind is up.
        expect(G.told).toBeGreaterThan(K.wind.calm);
        expect(G.told).toBeLessThan(K.wind.act[0]);
    });
});

describe('the strokes', () => {
    test('four, all in the rain, in order, moved a little by the seed and never by more than they may be', () => {
        for (const level of LEVELS) {
            const P = parts(level);
            for (const seed of [1, 6, 47]) {
                const strokes = W.strokesOf(seed, C.levels[level], A, K);
                expect(strokes).toHaveLength(4);
                strokes.forEach((stroke, i) => {
                    const meant = P.storm + K.strokes.at[i] * (P.over - P.storm);
                    expect(Math.abs(stroke.at - meant)).toBeLessThanOrEqual(K.strokes.jitter);
                    expect(at(stroke.at, level).rain).toBeGreaterThan(0.5);
                    if (i) expect(stroke.at).toBeGreaterThan(strokes[i - 1].at + 5);
                    expect(stroke.first).toBe(i === 0);
                    // In the picture, and never in the middle of it.
                    expect(Math.abs(stroke.aside)).toBeGreaterThan(0.3);
                    expect(Math.abs(stroke.aside)).toBeLessThan(0.9);
                });
                expect(W.strokesOf(seed, C.levels[level], A, K)).toEqual(strokes);
            }
            expect(W.strokesOf(1, C.levels[level], A, K)).not.toEqual(W.strokesOf(2, C.levels[level], A, K));
            // A night begun part way through has only those still to come.
            expect(W.strokesOf(1, C.levels[level], A, K, (P.storm + P.over) / 2).length).toBeLessThan(4);
        }
    });

    test('THE THUNDER IS LATE BY ITS DISTANCE: seconds and not moments, and the third stroke is the nearest', () => {
        const D = K.strokes.distance;
        expect(D).toHaveLength(K.strokes.at.length);
        expect(Math.min(...D)).toBe(D[2]);
        for (const distance of D) {
            expect(distance / C.sound.speed).toBeGreaterThan(1.5);
            expect(distance / C.sound.speed).toBeLessThan(6);
        }
    });

    test('THE FIRST WAITS FOR TWO OF THEM TO BE IN THE PICTURE, and no longer than its wait', () => {
        const S = K.strokes;
        const first = { at: 100, first: true };
        const later = { at: 100, first: false };
        expect(W.strokeFalls(first, 99.9, 5, S)).toBe(false);
        expect(W.strokeFalls(first, 100, 0, S)).toBe(false);
        expect(W.strokeFalls(first, 100, 1, S)).toBe(false);
        expect(W.strokeFalls(first, 100, 2, S)).toBe(true);
        expect(W.strokeFalls(first, 100 + S.wait - 0.1, 1, S)).toBe(false);
        expect(W.strokeFalls(first, 100 + S.wait, 0, S)).toBe(true);
        // (Ten seconds, on a night whose rain was a minute and a half. It is under one now.)
        expect(S.wait).toBeGreaterThanOrEqual(5);
        expect(S.wait).toBeLessThanOrEqual(10);
        expect(W.strokeFalls(later, 100, 0, S)).toBe(true);
        expect(W.strokeFalls(later, 99.9, 9, S)).toBe(false);
    });

    test('who is in the picture: in the woods, inside its edges all the way round, and not behind a trunk', () => {
        const woods = buildWoods(C.woods, C.camp);
        const half = 0.6;
        const one = (degrees, range, state = 'coming') => {
            const a = degrees * Math.PI / 180;
            return { x: Math.sin(a) * range, z: -Math.cos(a) * range, size: 1, state };
        };
        const ahead = { yaw: 0, pitch: 0 };
        expect(W.inPicture([one(0, 9), one(30, 9), one(-30, 9)], ahead, half, C)).toBe(3);
        expect(W.inPicture([one(0, 9, 'waiting'), one(40, 9), one(180, 9)], ahead, half, C)).toBe(0);
        // Across the seam behind the seat.
        expect(W.inPicture([one(175, 9), one(-175, 9)], { yaw: Math.PI, pitch: 0 }, half, C)).toBe(2);
        expect(W.inPicture([one(175, 9), one(-175, 9)], { yaw: -Math.PI + 0.05, pitch: 0 }, half, C)).toBe(2);
        // Right behind a trunk.
        const trunk = woods.trunks.find((tree) => Math.hypot(tree.x, tree.z) > 12);
        const range = Math.hypot(trunk.x, trunk.z);
        const hidden = { x: trunk.x * (range + 1.2) / range, z: trunk.z * (range + 1.2) / range, size: 1, state: 'coming' };
        const toward = { yaw: Math.atan2(trunk.x, -trunk.z), pitch: 0 };
        expect(W.inPicture([hidden], toward, half, C)).toBe(1);
        expect(W.inPicture([hidden], toward, half, C, woods)).toBe(0);
    });
});

describe('what is drawn of it', () => {
    test('the rain is all round the seat, with none of it in the visitor\'s face, and falls and begins again', () => {
        const R = K.rainfall;
        const spots = W.rainSpots(R);
        expect(spots).toHaveLength(R.count);
        expect(W.rainSpots(R, 40)).toHaveLength(40);
        expect(W.rainSpots(R)).toEqual(spots);
        const quarters = [0, 0, 0, 0];
        for (const spot of spots) {
            const range = Math.hypot(spot.x, spot.z);
            expect(range).toBeGreaterThanOrEqual(R.from - 1e-9);
            expect(range).toBeLessThanOrEqual(R.to + 1e-9);
            quarters[(spot.x >= 0 ? 0 : 1) + (spot.z >= 0 ? 0 : 2)] += 1;
        }
        for (const count of quarters) expect(count).toBeGreaterThan(R.count * 0.18);
        const toward = K.wind.toward;
        const spot = { x: 1, z: 2, phase: 0.2 };
        const a = W.rainAt(spot, 0, R, toward);
        const b = W.rainAt(spot, 0.05, R, toward);
        expect(a.top - b.top).toBeCloseTo(R.fall * 0.05, 9);
        // Never over the top or under the ground, whenever it is asked.
        for (let t = -2; t < 8; t += 0.037) {
            const now = W.rainAt(spot, t, R, toward);
            expect(now.top).toBeGreaterThan(0);
            expect(now.top).toBeLessThanOrEqual(R.height + 1e-9);
            expect(now.low).toBeGreaterThanOrEqual(0);
            expect(now.low).toBeLessThanOrEqual(now.top);
        }
        // It slants the way the wind blows.
        expect(Math.atan2(a.dx, -a.dz)).toBeCloseTo(toward, 9);
    });

    test('A LEAF LIES STILL UNTIL THE WIND MOVES IT, goes the way the wind goes, and none crosses the fire or the visitor\'s face', () => {
        const V = K.leaves;
        const leaves = W.leafSpots(V);
        const toward = K.wind.toward;
        expect(leaves).toHaveLength(V.count);
        for (const leaf of leaves) {
            const lying = W.leafAt(leaf, 3, 0, V, toward);
            expect(lying.y).toBe(V.lies);
            const flying = W.leafAt(leaf, 3, 1, V, toward);
            expect(flying.y).toBeGreaterThanOrEqual(V.lies);
            expect(flying.y).toBeLessThanOrEqual(V.lies + V.lift[1]);
            // Lifted or lying, over the same ground: the wind carries it
            // and the gust only picks it up.
            expect(flying.x).toBeCloseTo(lying.x, 12);
            // It keeps to its own road, which never passes through the seat.
            for (const blown of [0, 4.4, 17, 260]) {
                const now = W.leafAt(leaf, blown, 1, V, toward);
                const across = now.x * Math.cos(toward) + now.z * Math.sin(toward);
                expect(Math.abs(across)).toBeGreaterThanOrEqual(V.clear - 1e-9);
                expect(Math.hypot(now.x, now.z)).toBeLessThan(V.reach * 1.5);
            }
        }
        const leaf = { ...leaves[0], u: 0 };
        const from = W.leafAt(leaf, 0, 1, V, toward);
        const to = W.leafAt(leaf, 1, 1, V, toward);
        expect(Math.atan2(to.x - from.x, -(to.z - from.z))).toBeCloseTo(toward, 6);
    });

    test('the stars are over the trees and go out from the side the wind blows from, until none is left', () => {
        const T = K.stars;
        const stars = W.starSpots(T, K.wind.toward);
        expect(stars).toHaveLength(T.count);
        for (const star of stars) {
            expect(Math.hypot(star.x, star.y, star.z)).toBeCloseTo(1, 9);
            expect(star.y).toBeGreaterThanOrEqual(Math.sin(T.low * Math.PI / 180) - 1e-9);
            expect(star.glow).toBeGreaterThanOrEqual(T.glow[0]);
            expect(star.glow).toBeLessThanOrEqual(T.glow[1]);
            expect(W.starShare(star, 0)).toBe(1);
            expect(W.starShare(star, 1)).toBe(0);
        }
        // Half closed, the upwind ones have gone and the downwind ones are
        // still out.
        const along = (star) => star.x * Math.sin(K.wind.toward) - star.z * Math.cos(K.wind.toward);
        for (const star of stars) {
            if (along(star) < -0.4) expect(W.starShare(star, 0.5)).toBeLessThan(0.1);
            if (along(star) > 0.4) expect(W.starShare(star, 0.5)).toBeGreaterThan(0.9);
        }
        // Most are faint.
        const middle = stars.map((star) => star.glow).sort((a, b) => a - b)[Math.floor(stars.length / 2)];
        expect(middle).toBeLessThan((T.glow[0] + T.glow[1]) / 3);
    });
});

describe('a flare', () => {
    const FL = C.flare;
    const night = (extra = {}) => ({ phase: 'dark', flare: null, flares: 2, ...extra });

    test('it comes up in half a second and more, burns level for eight, and goes in under one', () => {
        expect(F.flareShare(0, FL)).toBe(0);
        expect(F.flareShare(-1, FL)).toBe(0);
        expect(F.flareShare(FL.light, FL)).toBe(1);
        expect(FL.burn).toBe(8);
        expect(FL.fade).toBeLessThan(1);
        let last = 0;
        for (let t = 0; t <= FL.light; t += 0.02) {
            expect(F.flareShare(t, FL)).toBeGreaterThanOrEqual(last);
            last = F.flareShare(t, FL);
        }
        // STEADY, all the way through: it never flickers.
        for (let t = FL.light; t < FL.light + FL.burn; t += 0.05) expect(F.flareShare(t, FL)).toBe(1);
        last = 1;
        for (let t = FL.light + FL.burn; t < FL.light + FL.burn + FL.fade; t += 0.02) {
            expect(F.flareShare(t, FL)).toBeLessThanOrEqual(last);
            last = F.flareShare(t, FL);
        }
        expect(F.flareShare(FL.light + FL.burn + FL.fade, FL)).toBe(0);
        expect(F.flareShare(99, FL)).toBe(0);
    });

    test('it says once that it has begun to die, and then that it has gone', () => {
        const flare = F.createFlare();
        const log = [];
        for (let i = 0; i < 60 * 12; i++) {
            const now = F.burnFlare(flare, 1 / 60, FL);
            if (now.dying) log.push(['dying', i / 60]);
            if (now.out) {
                log.push(['out', i / 60]);
                break;
            }
        }
        expect(log.map((one) => one[0])).toEqual(['dying', 'out']);
        expect(log[0][1]).toBeCloseTo(FL.light + FL.burn, 1);
        expect(log[1][1] - log[0][1]).toBeCloseTo(FL.fade, 1);
        // Held for a capture, it does neither.
        const held = F.createFlare();
        expect(F.burnFlare(held, 1e6, { ...FL, burn: Infinity })).toEqual({ dying: false, out: false });
    });

    test('why one cannot be lit: one is burning, none are left, or it is not dark yet', () => {
        expect(F.flareRefusal(night())).toBe(null);
        expect(F.flareRefusal(night({ flares: 0 }))).toBe('none');
        expect(F.flareRefusal(night({ flare: F.createFlare() }))).toBe('burning');
        for (const phase of ['dusk', 'falling']) expect(F.flareRefusal(night({ phase }))).toBe('dusk');
        // NONE ONCE A CATCH HAS BEGUN: the night is over at that moment.
        for (const phase of ['won', 'lost']) expect(F.flareRefusal(night({ phase }))).toBe('over');
        // What is said of each is in the words.
        for (const why of ['none', 'dusk']) expect(C.words.status.flare[why]).toMatch(/\.$/);
    });

    test('three on Easy, two on Medium, one on Hard', () => {
        expect(LEVELS.map((level) => C.levels[level].flares)).toEqual([3, 2, 1]);
    });
});
