// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The storm (www/titan/js/weather.js) and the flash governor
 * (www/titan/js/comfort.js).
 *
 * THREE CLAIMS ARE WORTH HOLDING. The weather follows the fight and never
 * jumps: however the titans are released, the arc only ever creeps toward
 * where it is aimed. The opening of a run is the dusk Steve approved, to the
 * last digit, and the storm changes what color the fog is and NEVER how far
 * it reaches, except for as long as a flash lasts. And nothing flashes the
 * frame more than three times in a second, whoever asks.
 *
 * Pure arithmetic, all of it.
 */
const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const {
    aimOf, stepWeather, weatherAt, rgb, lookAt, flashed, createStorm, stepStorm, rainStreaks, streakPositions
} = await import('../www/titan/js/weather.js');
const { createGovernor, flashesIn, askFlash, resetGovernor } = await import('../www/titan/js/comfort.js');
const { seeded } = await import('../www/titan/js/skyline.js');
const { createWaves, stepWaves, totalOf } = await import('../www/titan/js/waves.js');
const { createTitan } = await import('../www/titan/js/titans.js');

const W = CONFIG.weather;
const HZ = CONFIG.sim.hz;

describe('where the weather is heading', () => {
    test('nothing until a fifth of the run\'s titans are out, and all of it when the last one is', () => {
        expect(aimOf(0, 9, W)).toBe(0);
        expect(aimOf(1, 9, W)).toBe(0);
        expect(aimOf(9, 9, W)).toBe(1);
        expect(aimOf(5, 5, W)).toBe(1);
        // Half way between `from` and the end is half the arc.
        expect(aimOf(6, 10, W)).toBeCloseTo((0.6 - W.from) / (1 - W.from), 12);
        expect(aimOf(3, 10, W)).toBeGreaterThan(0);
        // A run with no titans, or a count gone wrong, is the opening.
        expect(aimOf(0, 0, W)).toBe(0);
        expect(aimOf(3, 0, W)).toBe(0);
        expect(aimOf(20, 9, W)).toBe(1);
    });

    test('THE APEX\'S RELEASE AIMS IT AT THE STORM on every difficulty, and each release aims it no lower than the last', () => {
        for (const level of ['easy', 'medium', 'hard']) {
            const total = CONFIG.waves[level].length;
            expect(CONFIG.waves[level][total - 1].kind).toBe('apex');
            let last = 0;
            for (let released = 0; released <= total; released++) {
                const aim = aimOf(released, total, W);
                expect(aim).toBeGreaterThanOrEqual(last);
                last = aim;
            }
            expect(last).toBe(1);
            // And the one before the apex is not yet all of it.
            expect(aimOf(total - 1, total, W)).toBeLessThan(1);
            // Lightning has begun by the time the apex is out, and not
            // before the run is half over.
            expect(aimOf(total, total, W)).toBeGreaterThanOrEqual(W.lightning);
            expect(aimOf(Math.floor(total / 2), total, W)).toBeLessThan(W.lightning);
        }
    });
});

describe('it eases there, and never jumps', () => {
    test('toward its aim by no more than its rate, never past it, and never back', () => {
        expect(stepWeather(0, 1, 1, W)).toBeCloseTo(W.rate, 12);
        expect(stepWeather(0.2, 1, 10, W)).toBeCloseTo(0.2 + 10 * W.rate, 12);
        expect(stepWeather(0.2, 0.25, 100, W)).toBe(0.25);
        // An aim behind it does not pull it back.
        expect(stepWeather(0.6, 0.1, 100, W)).toBe(0.6);
        expect(stepWeather(0.6, 0.6, 5, W)).toBe(0.6);
        // No time, or time gone backward, moves nothing.
        expect(stepWeather(0.3, 1, 0, W)).toBe(0.3);
        expect(stepWeather(0.3, 1, -4, W)).toBe(0.3);
        expect(stepWeather(0.99, 1, 1000, W)).toBe(1);
    });

    test('A REAL RUN, RELEASED BY THE RULES: the look never moves faster than the rate, and the storm has come by the end', () => {
        for (const level of ['easy', 'medium', 'hard']) {
            const waves = createWaves(CONFIG.waves[level]);
            const total = totalOf(waves);
            let released = 0;
            let weather = 0;
            let fastest = 0;
            // Nobody fires, so the plain fills and releases wait their turn.
            // Titans are taken off the plain a minute after they set out.
            const out = [];
            for (let step = 0; step < 900 * HZ; step++) {
                const time = step / HZ;
                const living = out.filter((t) => time - t.at < 60).map((t) => t.titan);
                const entry = stepWaves(waves, time, living, CONFIG, CONFIG.difficulty[level]);
                if (entry) {
                    released += 1;
                    out.push({ at: time, titan: createTitan(released, entry, CONFIG, CONFIG.difficulty[level]) });
                }
                const next = stepWeather(weather, aimOf(released, total, W), 1 / HZ, W);
                fastest = Math.max(fastest, (next - weather) * HZ);
                weather = next;
            }
            expect([level, released]).toEqual([level, total]);
            expect(fastest).toBeLessThanOrEqual(W.rate + 1e-9);
            expect(weather).toBe(1);
        }
    });

    test('the whole arc takes the best part of a minute at its fastest, so no release is a change of scene', () => {
        expect(1 / W.rate).toBeGreaterThanOrEqual(40);
        expect(1 / W.rate).toBeLessThanOrEqual(90);
    });
});

describe('what the weather is, along the arc', () => {
    test('the opening is dry, light and the sea at its calmest, and the storm is all of everything', () => {
        expect(weatherAt(0, W)).toEqual({ at: 0, wind: 0, rain: 0, dark: 0, sea: W.sea.calm, lightning: false });
        expect(weatherAt(1, W)).toEqual({ at: 1, wind: 1, rain: 1, dark: 1, sea: 1, lightning: true });
        expect(weatherAt(-3, W)).toEqual(weatherAt(0, W));
        expect(weatherAt(7, W)).toEqual(weatherAt(1, W));
    });

    test('NOTHING EVER EASES BACK: wind, rain, dark and the sea only grow along the arc', () => {
        let last = weatherAt(0, W);
        for (let p = 0.01; p <= 1.0001; p += 0.01) {
            const now = weatherAt(p, W);
            for (const key of ['wind', 'rain', 'dark', 'sea']) expect(now[key]).toBeGreaterThanOrEqual(last[key] - 1e-12);
            expect(Number(now.lightning)).toBeGreaterThanOrEqual(Number(last.lightning));
            last = now;
        }
    });

    test('the wind comes first, then the dark, then the rain, and the lightning last', () => {
        // The wind is all there before the rain has begun in earnest.
        expect(weatherAt(W.wind[1], W).wind).toBe(1);
        expect(weatherAt(W.rain[0], W).rain).toBe(0);
        expect(weatherAt(W.rain[0], W).dark).toBeGreaterThan(0.3);
        expect(W.lightning).toBeGreaterThan(W.rain[0]);
        expect(weatherAt(W.lightning - 0.001, W).lightning).toBe(false);
        expect(weatherAt(W.lightning, W).lightning).toBe(true);
        // By the time there is lightning it is raining and most of the
        // light has gone.
        expect(weatherAt(W.lightning, W).rain).toBeGreaterThan(0.3);
        expect(weatherAt(W.lightning, W).dark).toBeGreaterThan(0.85);
        // The sea is at its largest before the storm proper.
        expect(weatherAt(W.sea.full, W).sea).toBe(1);
        expect(weatherAt(W.sea.full / 2, W).sea).toBeCloseTo((W.sea.calm + 1) / 2, 12);
    });
});

describe('the look', () => {
    const start = lookAt(0, CONFIG);
    const storm = lookAt(1, CONFIG);

    test('a color is three numbers from 0 to 1, as seen on the screen', () => {
        expect(rgb(0xff8000)).toEqual([1, 128 / 255, 0]);
        expect(rgb(0x000000)).toEqual([0, 0, 0]);
        expect(rgb(0x0000ff)).toEqual([0, 0, 1]);
    });

    test('THE OPENING IS THE DUSK STEVE APPROVED, to the last digit', () => {
        expect(start.fog).toEqual(rgb(CONFIG.fog.color));
        expect(start.zenith).toEqual(rgb(CONFIG.sky.zenith));
        expect(start.sun).toEqual({ color: rgb(CONFIG.light.sun.color), intensity: CONFIG.light.sun.intensity });
        expect(start.fill).toEqual({
            color: rgb(CONFIG.light.sky.color), ground: rgb(CONFIG.light.sky.ground), intensity: CONFIG.light.sky.intensity
        });
    });

    test('the storm is the config\'s storm, and darker in every way', () => {
        for (let i = 0; i < 3; i++) {
            expect(storm.fog[i]).toBeCloseTo(rgb(W.storm.fog)[i], 12);
            expect(storm.zenith[i]).toBeCloseTo(rgb(W.storm.zenith)[i], 12);
            expect(storm.sun.color[i]).toBeCloseTo(rgb(W.storm.sun.color)[i], 12);
            expect(storm.fill.color[i]).toBeCloseTo(rgb(W.storm.sky.color)[i], 12);
            expect(storm.fill.ground[i]).toBeCloseTo(rgb(W.storm.sky.ground)[i], 12);
        }
        expect(storm.sun.intensity).toBeCloseTo(W.storm.sun.intensity, 12);
        expect(storm.fill.intensity).toBeCloseTo(W.storm.sky.intensity, 12);
        const bright = (c) => c[0] + c[1] + c[2];
        expect(bright(storm.fog)).toBeLessThan(bright(start.fog) * 0.5);
        expect(bright(storm.zenith)).toBeLessThan(bright(storm.fog));
        expect(storm.sun.intensity).toBeLessThan(start.sun.intensity * 0.3);
        expect(storm.fill.intensity).toBeLessThan(start.fill.intensity);
    });

    test('THE FOG\'S DISTANCES ARE THE CONFIG\'S AT EVERY POINT OF THE ARC', () => {
        for (let p = 0; p <= 1.0001; p += 0.05) {
            const look = lookAt(p, CONFIG);
            expect(look.near).toBe(CONFIG.fog.near);
            expect(look.far).toBe(CONFIG.fog.far);
        }
    });

    test('between the two it is between the two, by how dark the weather says it is', () => {
        const p = 0.5;
        const k = weatherAt(p, W).dark;
        const look = lookAt(p, CONFIG);
        for (let i = 0; i < 3; i++) {
            expect(look.fog[i]).toBeCloseTo(start.fog[i] + (storm.fog[i] - start.fog[i]) * k, 12);
            expect(look.zenith[i]).toBeCloseTo(start.zenith[i] + (storm.zenith[i] - start.zenith[i]) * k, 12);
            expect(look.fill.ground[i]).toBeCloseTo(start.fill.ground[i] + (storm.fill.ground[i] - start.fill.ground[i]) * k, 12);
        }
        expect(look.sun.intensity).toBeCloseTo(start.sun.intensity + (storm.sun.intensity - start.sun.intensity) * k, 12);
        expect(k).toBeGreaterThan(0.3);
        expect(k).toBeLessThan(0.7);
    });
});

describe('a flash of lightning in the look', () => {
    const storm = lookAt(1, CONFIG);
    const F = W.flash;

    test('A FLASH OF ZERO HANDS THE LOOK BACK UNTOUCHED, the very same one', () => {
        expect(flashed(storm, 0, W)).toBe(storm);
        expect(flashed(storm, -1, W)).toBe(storm);
    });

    test('the fog and the sky go toward the flash\'s color TOGETHER, by the same share', () => {
        const lit = flashed(storm, 1, W);
        const to = rgb(F.color);
        for (let i = 0; i < 3; i++) {
            expect(lit.fog[i]).toBeCloseTo(storm.fog[i] + (to[i] - storm.fog[i]) * F.strength, 12);
            expect(lit.zenith[i]).toBeCloseTo(storm.zenith[i] + (to[i] - storm.zenith[i]) * F.strength, 12);
        }
        const half = flashed(storm, 0.5, W);
        expect(half.fog[0]).toBeCloseTo(storm.fog[0] + (to[0] - storm.fog[0]) * F.strength * 0.5, 12);
        // Brighter than the storm, and never the flash's own full white.
        expect(lit.fog[0]).toBeGreaterThan(storm.fog[0] * 2);
        expect(lit.fog[0]).toBeLessThan(to[0]);
        // More than all of a flash is all of a flash.
        expect(flashed(storm, 5, W)).toEqual(lit);
    });

    test('THE FOG\'S FAR DISTANCE EASES OUT, so what stands in the fog shows against it, and its near distance does not move', () => {
        expect(flashed(storm, 1, W).far).toBe(F.reveal);
        expect(flashed(storm, 0.5, W).far).toBeCloseTo((CONFIG.fog.far + F.reveal) / 2, 9);
        expect(flashed(storm, 0.25, W).near).toBe(CONFIG.fog.near);
        // Far enough to show the city's waterfront and a titan just set out.
        expect(F.reveal).toBeGreaterThan(CONFIG.world.spit.shore);
        expect(F.reveal).toBeGreaterThan(CONFIG.stages.release * 1.5);
        expect(F.reveal).toBeLessThan(CONFIG.lens.far);
    });

    test('the light itself is left alone: a flash is the fog and the sky, and the lightning part brings its own', () => {
        const lit = flashed(storm, 0.8, W);
        expect(lit.sun).toBe(storm.sun);
        expect(lit.fill).toBe(storm.fill);
    });
});

describe('when the lightning strikes', () => {
    const S = W.strokes;
    const run = (seconds, at) => {
        const storm = createStorm(S);
        const strokes = [];
        for (let step = 0; step <= seconds * HZ; step++) {
            const time = step / HZ;
            if (stepStorm(storm, { time, ...at(time) }, S)) strokes.push(time);
        }
        return { storm, strokes };
    };

    test('NONE BEFORE THE STORM HAS REACHED LIGHTNING, and the first is never a backlog of them', () => {
        const quiet = run(120, (time) => ({ lightning: false, released: Math.floor(time / 20) }));
        expect(quiet.strokes).toEqual([]);
        // Five titans released in the dry, and then the storm ten seconds
        // after the fifth: not one stroke is owed for any of them.
        const late = run(200, (time) => ({ lightning: time >= 110, released: Math.min(6, Math.floor(time / 20)) }));
        expect(late.strokes[0]).toBeGreaterThanOrEqual(110 + S.every[0] - 1e-9);
        expect(late.strokes.filter((t) => t < 110)).toEqual([]);
        // The sixth, released in the storm, has its stroke.
        expect(late.strokes.some((t) => Math.abs(t - (120 + S.after)) < 1.5 / HZ)).toBe(true);
    });

    test('A STROKE BEHIND EVERY RELEASE, which is what shows the newcomer in the fog', () => {
        const releases = [10, 37, 61];
        const { strokes } = run(80, (time) => ({ lightning: true, released: releases.filter((r) => r <= time).length }));
        for (const at of releases) {
            expect(strokes.some((t) => Math.abs(t - (at + S.after)) < 1.5 / HZ)).toBe(true);
        }
    });

    test('and others between, no nearer together than the config\'s least and no further apart than its most', () => {
        const { strokes } = run(600, () => ({ lightning: true, released: 0 }));
        expect(strokes.length).toBeGreaterThan(600 / S.every[1] - 1);
        expect(strokes.length).toBeLessThan(600 / S.every[0] + 1);
        for (let i = 1; i < strokes.length; i++) {
            const gap = strokes[i] - strokes[i - 1];
            expect(gap).toBeGreaterThanOrEqual(S.every[0] - 1e-9);
            expect(gap).toBeLessThanOrEqual(S.every[1] + 1 / HZ + 1e-9);
        }
        // Not a metronome.
        const gaps = strokes.slice(1).map((t, i) => t - strokes[i]);
        expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThan(3);
    });

    test('the same run has the same storm', () => {
        const at = (time) => ({ lightning: time > 30, released: Math.floor(time / 25) });
        expect(run(300, at).strokes).toEqual(run(300, at).strokes);
        expect(run(300, at).strokes.length).toBeGreaterThan(10);
        // Called once a frame at any rate, it is the same count of strokes.
        const storm = createStorm(S);
        let coarse = 0;
        for (let time = 0; time <= 300; time += 1 / 24) if (stepStorm(storm, { time, ...at(time) }, S)) coarse += 1;
        expect(Math.abs(coarse - run(300, at).strokes.length)).toBeLessThanOrEqual(1);
    });

    test('A STROKE THAT WOULD FALL ROUND AN AIR STRIKE\'S LANDING IS DROPPED, not put off', () => {
        const releases = [10];
        const landing = 10 + S.after;
        const at = (time) => ({ lightning: true, released: releases.filter((r) => r <= time).length, strikeAt: landing });
        const { strokes, storm } = run(60, at);
        expect(strokes.some((t) => Math.abs(t - landing) < S.clear)).toBe(false);
        // The one behind the release was dropped, and none took its place a
        // moment after the window closed.
        const without = run(60, (time) => ({ lightning: true, released: releases.filter((r) => r <= time).length }));
        expect(strokes.length).toBeLessThan(without.strokes.length);
        expect(strokes.some((t) => t > landing + S.clear && t < landing + S.clear + 1)).toBe(false);
        expect(storm.struck).toBe(strokes.length);
        // Well clear of the landing, a stroke falls as it would have.
        const far = run(60, (time) => ({ ...at(time), strikeAt: landing + 30 }));
        expect(far.strokes.some((t) => Math.abs(t - landing) < 1.5 / HZ)).toBe(true);
    });

    test('a release is only ever counted once, however the count is reported', () => {
        const storm = createStorm(S);
        let strokes = 0;
        for (let step = 0; step < 30 * HZ; step++) {
            const time = step / HZ;
            // The count flickers back to nothing, as it does when a run ends.
            const released = step % 7 === 0 ? 0 : 1;
            if (stepStorm(storm, { time, lightning: true, released }, { ...S, every: [1000, 1000] })) strokes += 1;
        }
        expect(strokes).toBe(1);
    });
});

describe('the rain', () => {
    const R = W.rainfall;
    const streaks = rainStreaks(R);

    test('so many streaks in a box of air round the eye, every time the same', () => {
        expect(streaks).toHaveLength(R.count);
        expect(rainStreaks(R)).toEqual(streaks);
        expect(rainStreaks(R, R.mobile)).toHaveLength(R.mobile);
        expect(R.mobile).toBeLessThan(R.count / 2);
        for (const [x, y, z, phase] of streaks) {
            expect(x).toBeGreaterThanOrEqual(R.box.x[0]);
            expect(x).toBeLessThanOrEqual(R.box.x[1]);
            expect(y).toBeGreaterThanOrEqual(R.box.y[0]);
            expect(y).toBeLessThanOrEqual(R.box.y[1]);
            expect(z).toBeGreaterThanOrEqual(R.box.z[0]);
            expect(z).toBeLessThanOrEqual(R.box.z[1]);
            expect(phase).toBeGreaterThanOrEqual(0);
            expect(phase).toBeLessThan(1);
        }
    });

    test('IT IS NEAR THE LENS AND NOWHERE ELSE: the box is nowhere near where a titan\'s weak points are found', () => {
        const farthest = Math.hypot(Math.max(...R.box.x.map(Math.abs)), Math.max(...R.box.z.map(Math.abs)));
        expect(farthest).toBeLessThan(CONFIG.fog.near);
        // And mostly ahead of the seat, where it is looked through.
        expect(-R.box.z[0]).toBeGreaterThan(R.box.z[1] * 4);
    });

    test('a streak falls, leaning with the wind, and comes round to the top of the box again', () => {
        const lift = CONFIG.seat.eyeHeight;
        const at0 = streakPositions(streaks, 0, R, lift);
        const at1 = streakPositions(streaks, 0.1, R, lift);
        expect(at0).toHaveLength(streaks.length * 6);
        const span = R.box.y[1] - R.box.y[0];
        let fell = 0;
        for (let i = 0; i < streaks.length; i++) {
            const a = i * 6;
            // Its head is in the box, lifted to the eye, and its tail hangs
            // a streak's length under it, leaning.
            expect(at0[a + 1]).toBeGreaterThan(R.box.y[0] + lift - 1e-3);
            expect(at0[a + 1]).toBeLessThanOrEqual(R.box.y[1] + lift + 1e-3);
            expect(at0[a + 1] - at0[a + 4]).toBeCloseTo(R.length, 4);
            expect(at0[a + 3] - at0[a]).toBeCloseTo(R.length * R.slant, 4);
            expect(at0[a + 2]).toBe(at0[a + 5]);
            const drop = at0[a + 1] - at1[a + 1];
            // Either it fell a tenth of a second's worth, or it wrapped.
            if (Math.abs(drop - R.fall * 0.1) < 1e-3) fell += 1;
            else expect(Math.abs(drop - R.fall * 0.1 + span)).toBeLessThan(1e-3);
        }
        expect(fell).toBeGreaterThan(streaks.length * 0.8);
        // Written into the array it is handed, and that array handed back.
        const out = new Float32Array(streaks.length * 6);
        expect(streakPositions(streaks, 2, R, lift, out)).toBe(out);
        // The same at any moment a whole fall later.
        const later = streakPositions(streaks, span / R.fall, R, lift);
        for (let i = 0; i < 60; i++) expect(later[i]).toBeCloseTo(at0[i], 3);
    });
});

describe('THE FLASH GOVERNOR', () => {
    const C = CONFIG.comfort;

    test('no more than three large flashes in any second, and a fourth is refused', () => {
        const g = createGovernor();
        expect(askFlash(g, 0, 'visitor', C)).toBe(true);
        expect(askFlash(g, 0.2, 'visitor', C)).toBe(true);
        expect(askFlash(g, 0.4, 'visitor', C)).toBe(true);
        expect(askFlash(g, 0.6, 'visitor', C)).toBe(false);
        expect(flashesIn(g, 0.6, C.window)).toBe(3);
        // Counted over the last second only, whenever it is asked.
        expect(flashesIn(g, 1.1, C.window)).toBe(2);
        expect(flashesIn(g, 1.3, C.window)).toBe(1);
        expect(flashesIn(g, 1.5, C.window)).toBe(0);
        // A second after the first, there is room for one again.
        expect(askFlash(g, 1.001, 'visitor', C)).toBe(true);
        expect(askFlash(g, 1.002, 'visitor', C)).toBe(false);
        expect(C.most).toBe(3);
        expect(C.window).toBe(1);
    });

    test('A REFUSED FLASH IS NOT COUNTED, so asking and being refused costs nobody anything', () => {
        const g = createGovernor();
        for (let i = 0; i < 3; i++) askFlash(g, 0, 'visitor', C);
        for (let i = 0; i < 50; i++) expect(askFlash(g, 0.1, 'visitor', C)).toBe(false);
        expect(flashesIn(g, 0.1, C.window)).toBe(3);
        expect(askFlash(g, 1.01, 'visitor', C)).toBe(true);
    });

    test('THE VISITOR\'S OWN ARE SERVED FIRST: the storm leaves one of a second\'s flashes free, and the background two', () => {
        expect(C.keep.visitor).toBe(0);
        expect(C.keep.strike).toBe(0);
        expect(C.keep.storm).toBe(1);
        expect(C.keep.background).toBe(2);
        const g = createGovernor();
        expect(askFlash(g, 0, 'storm', C)).toBe(true);
        expect(askFlash(g, 0.1, 'storm', C)).toBe(true);
        // Two are out. The storm may not take the third.
        expect(askFlash(g, 0.2, 'storm', C)).toBe(false);
        expect(askFlash(g, 0.2, 'background', C)).toBe(false);
        // The strike and the visitor still may.
        expect(askFlash(g, 0.3, 'strike', C)).toBe(true);
        expect(askFlash(g, 0.4, 'visitor', C)).toBe(false);

        const b = createGovernor();
        expect(askFlash(b, 0, 'background', C)).toBe(true);
        expect(askFlash(b, 0.1, 'background', C)).toBe(false);
        expect(askFlash(b, 0.1, 'storm', C)).toBe(true);
        expect(askFlash(b, 0.2, 'visitor', C)).toBe(true);
    });

    test('a kind nobody named gives way to everything, as the background does', () => {
        const g = createGovernor();
        expect(askFlash(g, 0, 'confetti', C)).toBe(true);
        expect(askFlash(g, 0.1, 'confetti', C)).toBe(false);
        expect(askFlash(g, 0.1, 'visitor', C)).toBe(true);
    });

    test('UNDER A STORM OF REQUESTS from every kind at once, no window of a second ever holds more than three', () => {
        const random = seeded(90210);
        const kinds = ['visitor', 'strike', 'storm', 'background', 'unnamed'];
        const g = createGovernor();
        const shown = [];
        let time = 0;
        for (let i = 0; i < 20000; i++) {
            time += random() * 0.05;
            if (askFlash(g, time, kinds[Math.floor(random() * kinds.length)], C)) shown.push(time);
        }
        expect(shown.length).toBeGreaterThan(1000);
        for (let i = 0; i + C.most < shown.length; i++) {
            // The flash `most` after this one is at least a window later.
            expect(shown[i + C.most] - shown[i]).toBeGreaterThanOrEqual(C.window);
        }
        // And it is not simply refusing everything: the frame is kept full.
        expect(shown.length).toBeGreaterThan(time * C.most * 0.9);
    });

    test('a new run starts with nothing counted', () => {
        const g = createGovernor();
        for (let i = 0; i < 3; i++) askFlash(g, 0, 'visitor', C);
        resetGovernor(g);
        expect(flashesIn(g, 0, C.window)).toBe(0);
        expect(askFlash(g, 0, 'visitor', C)).toBe(true);
    });
});
