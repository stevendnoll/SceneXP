// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * How a figure behaves (www/nightmare/js/watchers.js and night.js, PRD 5.2
 * and 6.3, PLANNING 6).
 *
 * THE MANNERS ARE PROMISES, AND EACH IS HELD OVER MANY NIGHTS. A figure is
 * followed through whole seeded nights with a scripted visitor sweeping the
 * light about at random, and every moment of every night is checked: not a
 * single example that happens to pass. The light a figure is checked
 * against here is worked out by this file from the rule of light, at the
 * moment after each step, and not taken from the code's own say-so.
 */
const { NIGHTMARE_CONFIG: BASE } = await import('../www/nightmare/js/config.js');
const N = await import('../www/nightmare/js/night.js');
const W = await import('../www/nightmare/js/watchers.js');
const L = await import('../www/nightmare/js/light.js');
const { buildWoods, seeded } = await import('../www/nightmare/js/woods.js');

// Dusk is another file's business: here the night is dark at once.
const C = { ...BASE, dusk: { ...BASE.dusk, fall: 0.05, short: 0.02 }, first: { ...BASE.first, arrival: { after: 0.1 } } };
const woods = buildWoods(C.woods, C.camp);
const DEG = Math.PI / 180;
const HOLD = C.light.hold;

/** A visitor who sweeps the light about: a new place to point every second
 *  or three, turned toward at a human speed. */
function sweeper(seed) {
    const rng = seeded(seed);
    const view = { yaw: 0, pitch: -0.1 };
    let target = { yaw: 0, pitch: 0 };
    let until = 0;
    return (time) => {
        if (time >= until) {
            target = { yaw: (rng() * 2 - 1) * Math.PI, pitch: (rng() - 0.6) * 0.5 };
            until = time + 0.6 + rng() * 2.4;
        }
        const turn = Math.atan2(Math.sin(target.yaw - view.yaw), Math.cos(target.yaw - view.yaw));
        view.yaw += Math.max(-0.05, Math.min(0.05, turn));
        view.pitch += Math.max(-0.03, Math.min(0.03, target.pitch - view.pitch));
        return { yaw: view.yaw, pitch: view.pitch, act: false, nightfall: false };
    };
}

/** The light on a figure standing at a spot, by the rule, as the night is. */
const lightOn = (night, input, spot) => L.figureLight(spot, N.lightState(night, input), C, woods);

/**
 * Run a night for `seconds`, calling `each(night, input, events, before)`
 * after every fixed step. `before` is each figure as it was before the
 * step. `lesson` gives the grace.
 */
function runNight(seed, seconds, each, { lesson = false, visitor = sweeper(seed * 7 + 1), config = C, fuel = null } = {}) {
    const night = N.createNight(config, 'easy', { seed, lesson });
    for (let i = 0; i < Math.round(seconds * 60); i++) {
        const input = visitor(night.time);
        if (lesson) input.nightfall = true;
        if (fuel !== null) night.fire.fuel = typeof fuel === 'function' ? fuel(night) : fuel;
        const before = night.figures.map((figure) => ({ ...figure }));
        const events = N.stepNight(night, input, config, woods);
        each(night, input, events, before);
    }
    return night;
}

const SEEDS = [3, 11, 29, 47, 101, 233];

describe('THE MANNERS, over whole nights with a visitor sweeping the light about', () => {
    test('NO STEP IS EVER TAKEN FROM LIGHT OR INTO LIGHT', () => {
        let steps = 0;
        for (const seed of SEEDS) {
            runNight(seed, 70, (night, input, events, before) => {
                for (const event of events) {
                    if (event.type !== 'step') continue;
                    steps += 1;
                    const was = before.find((figure) => figure.id === event.id);
                    const now = night.figures.find((figure) => figure.id === event.id);
                    expect(lightOn(night, input, was)).toBeLessThan(HOLD);
                    expect(lightOn(night, input, now)).toBeLessThan(HOLD);
                }
            });
        }
        // The nights were nights: it walked.
        expect(steps).toBeGreaterThan(100);
    });

    test('NOT A TWITCH WHILE HELD: nothing about a figure in the light changes', () => {
        let heldMoments = 0;
        for (const seed of SEEDS) {
            runNight(seed, 70, (night, input, events, before) => {
                for (const figure of night.figures) {
                    const was = before.find((one) => one.id === figure.id);
                    if (!was || was.state === 'waiting') continue;
                    if (lightOn(night, input, was) < HOLD) continue;
                    heldMoments += 1;
                    expect([figure.x, figure.z, figure.pose, figure.leg, figure.steps]).toEqual([was.x, was.z, was.pose, was.leg, was.steps]);
                }
            });
        }
        expect(heldMoments).toBeGreaterThan(200);
    });

    test('EVERY CHANGE OF PLACE IS ONE STEP, WITH ITS SOUND, AND NO LONGER THAN A STEP', () => {
        for (const seed of SEEDS) {
            runNight(seed, 70, (night, input, events, before) => {
                for (const figure of night.figures) {
                    const was = before.find((one) => one.id === figure.id);
                    if (!was || was.state === 'waiting') continue;
                    const moved = Math.hypot(figure.x - was.x, figure.z - was.z);
                    const stepped = events.filter((event) => event.type === 'step' && event.id === figure.id);
                    if (moved === 0) {
                        expect(stepped).toHaveLength(0);
                        continue;
                    }
                    expect(stepped).toHaveLength(1);
                    expect(moved).toBeLessThanOrEqual(C.watch.step + 1e-9);
                    expect(stepped[0].at[0]).toBe(figure.x);
                    expect(stepped[0].at[2]).toBe(figure.z);
                    // And it is nearer for it: nobody backs off, or circles.
                    expect(W.rangeOf(figure)).toBeLessThan(W.rangeOf(was));
                }
            });
        }
    });

    test('NOBODY APPEARS FROM NOTHING: each begins far out, behind, in the dark, on ground it can stand on', () => {
        let arrivals = 0;
        for (const seed of [...SEEDS, 5, 7, 13, 17, 19, 23]) {
            runNight(seed, 3, (night, input, events) => {
                for (const event of events) {
                    if (event.type !== 'arrived') continue;
                    arrivals += 1;
                    const figure = night.figures.find((one) => one.id === event.id);
                    const range = W.rangeOf(figure);
                    expect(range).toBeGreaterThanOrEqual(28);
                    expect(range).toBeLessThanOrEqual(C.watch.from[1]);
                    expect(lightOn(night, input, figure)).toBeLessThan(HOLD);
                    // In the rear half: behind the seat as it faces the fire.
                    expect(figure.z).toBeGreaterThan(0);
                    expect(W.clearAt(figure.x, figure.z, figure, [], C, woods)).toBe(true);
                }
            });
        }
        expect(arrivals).toBe(12);
    });

    test('AND NEVER IN THE BEAM, even with the visitor already looking straight at where it would have begun', () => {
        // Looking behind from the moment the light comes on, level, into
        // the half of the woods they begin in.
        let arrivals = 0;
        for (let seed = 1; seed <= 40; seed++) {
            const yaw = Math.PI + ((seed % 9) - 4) * 0.2;
            runNight(seed, 2, (night, input, events) => {
                for (const event of events) {
                    if (event.type !== 'arrived') continue;
                    arrivals += 1;
                    const figure = night.figures.find((one) => one.id === event.id);
                    expect(lightOn(night, input, figure)).toBeLessThan(HOLD);
                }
            }, { visitor: () => ({ yaw, pitch: 0.02, act: false }) });
        }
        expect(arrivals).toBe(40);
    });

    test('it never stands in a trunk, under the tent, or on the fire', () => {
        for (const seed of SEEDS) {
            runNight(seed, 90, (night) => {
                for (const figure of night.figures) {
                    if (figure.state === 'waiting') continue;
                    expect(W.clearAt(figure.x, figure.z, figure, [], C, woods)).toBe(true);
                }
            }, { visitor: () => ({ yaw: 0, pitch: 1, act: false }), fuel: 0 });
        }
    });

    test('the same seed and the same visitor are the same night, step for step', () => {
        const record = (seed) => {
            const out = [];
            runNight(seed, 40, (night, input, events) => {
                for (const event of events) out.push(`${night.time.toFixed(3)} ${event.type} ${event.at ? event.at.map((v) => v.toFixed(4)).join(',') : ''}`);
            });
            return out;
        };
        const first = record(29);
        expect(first.length).toBeGreaterThan(10);
        expect(record(29)).toEqual(first);
        expect(record(30)).not.toEqual(first);
    });
});

describe('THE RATCHET (PRD 5.2): the fire\'s circle is light, and that is all it takes', () => {
    // A visitor looking up at the sky, so the beam is on nothing.
    const away = () => ({ yaw: 0, pitch: 1, act: false });

    test('a full fire stops it at the edge of the light, and it never sets foot inside', () => {
        const night = runNight(11, 150, (now, input) => {
            for (const figure of now.figures) {
                if (figure.state !== 'waiting') expect(lightOn(now, input, figure)).toBeLessThan(HOLD * 1.0001);
            }
        }, { visitor: away, fuel: 1 });
        const figure = night.figures[0];
        // It came all the way in to the edge, and is standing there.
        const range = W.rangeOf(figure);
        expect(range).toBeLessThan(13);
        expect(range).toBeGreaterThan(6);
        expect(figure.steps).toBeGreaterThan(20);
        // One more step would be into light, which is why it stands.
        const footing = W.footingFor(figure, night.figures, C, woods, C.figure.reach);
        expect(lightOn(night, away(), footing)).toBeGreaterThanOrEqual(HOLD);
    });

    test('as the fire burns down it follows the edge in, and a fed fire holds it where it now stands', () => {
        let fuel = 1;
        const ranges = {};
        let fed = null;
        runNight(11, 260, (night) => {
            const figure = night.figures[0];
            if (!figure || figure.state === 'waiting') return;
            const t = Math.round(night.time);
            if (t === 120) ranges.full = W.rangeOf(figure);
            if (t === 121) fuel = 0.35;
            if (t === 200) {
                ranges.low = W.rangeOf(figure);
                fed = { x: figure.x, z: figure.z, steps: figure.steps };
            }
            if (t === 201) fuel = 1;
            if (t === 259) ranges.after = W.rangeOf(figure);
        }, { visitor: away, fuel: () => fuel });
        // It gained ground as the light drew in.
        expect(ranges.low).toBeLessThan(ranges.full - 2);
        // And kept every meter of it: the light came back out over it and
        // held it there.
        expect(ranges.after).toBe(ranges.low);
        expect(fed.steps).toBeGreaterThan(0);
    });

    test('with no fire and no light on it, it comes all the way, and stops at reach', () => {
        const night = runNight(47, 120, () => {}, { visitor: away, fuel: 0 });
        const range = W.rangeOf(night.figures[0]);
        expect(range).toBeGreaterThanOrEqual(C.figure.reach);
        expect(range).toBeLessThan(C.figure.reach + C.watch.step + 0.01);
    });
});

describe('the grace, the nerve and the breath', () => {
    const away = () => ({ yaw: 0, pitch: 1, act: false });

    test('ON A FIRST NIGHT NOBODY COMES WITHIN TWO METERS IN THE FIRST NINETY SECONDS', () => {
        let nearest = Infinity;
        let atGraceEnd = null;
        runNight(47, C.grace.seconds + 30, (night) => {
            const figure = night.figures[0];
            if (!figure || figure.state === 'waiting') return;
            if (night.darkTime < C.grace.seconds) {
                nearest = Math.min(nearest, W.rangeOf(figure));
                atGraceEnd = W.rangeOf(figure);
            }
        }, { visitor: away, fuel: 0, lesson: true });
        expect(nearest).toBeGreaterThanOrEqual(C.grace.distance);
        // It was waiting at the line, not far off.
        expect(atGraceEnd).toBeLessThan(C.grace.distance + C.watch.step + 0.01);
        expect(N.stopAtFor({ lesson: true, darkTime: C.grace.seconds - 1 }, C)).toBe(C.grace.distance);
        expect(N.stopAtFor({ lesson: true, darkTime: C.grace.seconds + 1 }, C)).toBe(C.figure.reach);
        expect(N.stopAtFor({ lesson: false, darkTime: 1 }, C)).toBe(C.figure.reach);
        expect(C.grace.distance).toBeGreaterThan(C.figure.reach);
    });

    test('a pass of the light costs it its nerve: no step for at least half a second after', () => {
        // Followed by hand: one figure, in the open, lit for one moment.
        const figure = { ...W.createWatcher(0, 0, 1), state: 'coming', x: 0, z: 20, timer: 0.01 };
        let lit = false;
        const now = () => ({
            time: 0, lightOn: () => (lit ? 1 : 0), dark: (level) => level < HOLD,
            stepEvery: 1, stopAt: 1.2, rng: seeded(4)
        });
        const dt = 1 / 60;
        lit = true;
        expect(W.stepWatchers([figure], now(), dt, C, woods).map((event) => event.type)).toEqual(['held']);
        expect(figure.nerve).toBeGreaterThanOrEqual(C.watch.nerve[0]);
        expect(figure.nerve).toBeLessThanOrEqual(C.watch.nerve[1]);
        lit = false;
        const nerve = figure.nerve;
        let waited = 0;
        let events = W.stepWatchers([figure], now(), dt, C, woods);
        expect(events.map((event) => event.type)).toEqual(['released']);
        while (!events.some((event) => event.type === 'step')) {
            waited += dt;
            events = W.stepWatchers([figure], now(), dt, C, woods);
            expect(waited).toBeLessThan(5);
        }
        expect(waited).toBeGreaterThanOrEqual(nerve - dt * 2);
        // Without the light it would have stepped at once.
        const bold = { ...W.createWatcher(1, 0, 1), state: 'coming', x: 0, z: 20, timer: 0.01 };
        expect(W.stepWatchers([bold], now(), dt, C, woods).map((event) => event.type)).toEqual(['step']);
    });

    test('caught and released are each said once, however long the light stays', () => {
        const figure = { ...W.createWatcher(0, 0, 1), state: 'coming', x: 0, z: 20, timer: 9 };
        const now = (lit) => ({ time: 0, lightOn: () => (lit ? 1 : 0), dark: (level) => level < HOLD, stepEvery: 1, stopAt: 1.2, rng: seeded(4) });
        const types = [];
        for (let i = 0; i < 120; i++) types.push(...W.stepWatchers([figure], now(i >= 10 && i < 70), 1 / 60, C, woods).map((event) => event.type));
        expect(types).toEqual(['held', 'released']);
    });

    test('INSIDE THREE METERS THERE IS BREATH, held or not, and none outside', () => {
        const breaths = (z, lit) => {
            const figure = { ...W.createWatcher(0, 0, 1), state: 'coming', x: 0, z, timer: 99 };
            const rng = seeded(8);
            let count = 0;
            for (let i = 0; i < 60 * 20; i++) {
                const events = W.stepWatchers([figure], {
                    time: i / 60, lightOn: () => (lit ? 1 : 0), dark: (level) => level < HOLD, stepEvery: 99, stopAt: 1.2, rng
                }, 1 / 60, C, woods);
                count += events.filter((event) => event.type === 'breath').length;
            }
            return count;
        };
        expect(breaths(2.5, false)).toBeGreaterThanOrEqual(4);
        expect(breaths(2.5, false)).toBeLessThanOrEqual(8);
        expect(breaths(2.5, true)).toBeGreaterThanOrEqual(4);
        expect(breaths(3.5, false)).toBe(0);
        expect(C.watch.breath.within).toBe(3);
    });

    test('a step swaps the leg, a pose changes every few steps, and close in it reaches', () => {
        const far = { ...W.createWatcher(0, 0, 1), state: 'coming', x: 0, z: 20, timer: 0 };
        const now = { time: 0, lightOn: () => 0, dark: () => true, stepEvery: 0.001, stopAt: 1.2, rng: seeded(4) };
        const legs = [];
        const poses = [];
        for (let i = 0; i < 12; i++) {
            far.timer = 0;
            W.stepWatchers([far], now, 1 / 60, C, woods);
            legs.push(far.leg);
            poses.push(far.pose);
        }
        expect(legs.slice(0, 4)).toEqual(['left', 'right', 'left', 'right']);
        expect(new Set(poses).size).toBeGreaterThan(1);
        for (const pose of poses) expect(C.watch.poses).toContain(pose);
        // A pose is kept for a few steps at a time.
        expect(poses[0]).toBe(poses[1]);
        expect(W.poseAfter({ steps: 5, pose: 'tilt' }, C.watch.reachWithin - 0.1, C.watch)).toBe('reach');
        expect(W.poseAfter({ steps: 5, pose: 'tilt' }, C.watch.reachWithin + 0.1, C.watch)).toBe('tilt');
    });

    test('the insects thin as one comes near', () => {
        const H = C.watch.hush;
        expect(W.hushOf(Infinity, C.watch)).toBe(0);
        expect(W.hushOf(H.from + 1, C.watch)).toBe(0);
        expect(W.hushOf((H.from + H.full) / 2, C.watch)).toBeCloseTo(0.5, 9);
        expect(W.hushOf(H.full, C.watch)).toBe(1);
        expect(W.hushOf(1, C.watch)).toBe(1);
        expect(W.nearestOf([{ state: 'waiting', x: 0, z: 1 }, { state: 'coming', x: 3, z: 4 }])).toBe(5);
        expect(W.nearestOf([])).toBe(Infinity);
    });
});

describe('finding its footing', () => {
    test('straight at the seat where the way is clear', () => {
        const figure = { ...W.createWatcher(0, 0, 1), state: 'coming', x: 0, z: -9 };
        const open = { trunks: [], tent: null };
        const footing = W.footingFor(figure, [figure], C, open, 1.2);
        expect(footing.x).toBeCloseTo(0, 9);
        expect(footing.z).toBeCloseTo(-9 + C.watch.step, 9);
    });

    test('round a trunk that is in the way, by a full step and still nearer', () => {
        const figure = { ...W.createWatcher(0, 0, 1), state: 'coming', x: 0, z: 12 };
        const one = { trunks: [{ x: 0, z: 12 - C.watch.step, radius: 0.3 }], tent: null };
        const footing = W.footingFor(figure, [figure], C, one, 1.2);
        expect(Math.hypot(footing.x - figure.x, footing.z - figure.z)).toBeCloseTo(C.watch.step, 9);
        expect(Math.abs(footing.x)).toBeGreaterThan(0.2);
        expect(Math.hypot(footing.x, footing.z)).toBeLessThan(12);
    });

    test('never nearer than it is allowed, never onto another, and nowhere if boxed in', () => {
        const figure = { ...W.createWatcher(0, 0, 1), state: 'coming', x: 0, z: 2.5 };
        const open = { trunks: [], tent: null };
        // At the line it stands: it does not sidle along it.
        expect(W.footingFor(figure, [figure], C, open, 2)).toBe(null);
        expect(W.footingFor({ ...figure, z: 2.74 }, [], C, open, 2)).toBe(null);
        expect(W.footingFor({ ...figure, z: 2.76 }, [], C, open, 2)).not.toBe(null);
        expect(W.footingFor(figure, [figure], C, open, 1.2)).not.toBe(null);
        const other = { ...W.createWatcher(1, 0, 2), state: 'coming', x: 0.35, z: 2.5 - C.watch.step };
        const round = W.footingFor(figure, [figure, other], C, open, 1.2);
        expect(Math.hypot(round.x - other.x, round.z - other.z)).toBeGreaterThanOrEqual(C.watch.apart);
        expect(round.x).toBeLessThan(0);
        // With one standing square in its way it waits behind it.
        expect(W.footingFor(figure, [figure, { ...other, x: 0 }], C, open, 1.2)).toBe(null);
        // One still waiting in the trees is in nobody's way.
        const waiting = { ...other, state: 'waiting' };
        expect(W.footingFor(figure, [figure, waiting], C, open, 1.2).x).toBeCloseTo(0, 9);
        const wall = { trunks: [{ x: 0, z: 0, radius: 2.4 }], tent: null };
        expect(W.footingFor({ ...figure, z: 3 }, [figure], C, wall, 1.2)).toBe(null);
    });
});
