// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The night (www/nightmare/js/night.js, PLANNING 9): dusk, the fall of the
 * light, and the first of the dark.
 *
 * What is held here is the ORDER of the opening, because the first minute
 * is judged as a stranger would judge it: the flashlight is off until the
 * light has gone, nothing is in the woods until it is on, their knock comes
 * before the first of them, and the first of them comes from behind.
 */
const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const N = await import('../www/nightmare/js/night.js');
const { buildWoods } = await import('../www/nightmare/js/woods.js');
const { HEARD } = await import('../www/nightmare/js/sound.js');
const { wordsKey } = await import('../www/nightmare/js/cues.js');
const W = await import('../www/nightmare/js/watchers.js');

const woods = buildWoods(C.woods, C.camp);
const home = { yaw: 0, pitch: 1, act: false, nightfall: false };

/** Run a night for `seconds`, collecting `{ time, event }`. */
function run(night, seconds, input = home) {
    const log = [];
    for (let i = 0; i < Math.round(seconds * 60); i++) {
        for (const event of N.stepNight(night, typeof input === 'function' ? input(night) : input, C, woods)) log.push({ time: night.time, dark: night.darkTime, event });
    }
    return log;
}

describe('dusk', () => {
    test('a night begins in the last light, flashlight off, fire low, nobody about', () => {
        const night = N.createNight(C, 'easy', { seed: 5 });
        expect(night).toMatchObject({ phase: 'dusk', dark: 0, torch: false, time: 0, darkTime: 0, lesson: true });
        expect(night.fire.fuel).toBe(C.fuel.start);
        expect(night.fire.logs).toBe(C.levels.easy.logs);
        expect(night.figures).toEqual([]);
        // The last light is in nobody's reckoning: the rule sees no torch.
        expect(N.lightState(night, { yaw: 1, pitch: 0.2 })).toEqual({ yaw: 1, pitch: 0.2, torch: false, fuel: C.fuel.start, dip: 0, flare: false, sky: 0 });
    });

    test('it stays dusk for as long as the lesson needs, and no longer than its limit', () => {
        const night = N.createNight(C, 'easy', { seed: 5 });
        run(night, 30);
        expect(night.phase).toBe('dusk');
        expect(night.dark).toBe(0);
        const log = run(night, C.dusk.latest - 30 + 0.1);
        expect(night.phase).toBe('falling');
        expect(log.map((one) => one.event.type)).toContain('nightfall');
    });

    test('the lesson\'s word lets it fall at once', () => {
        const night = N.createNight(C, 'easy', { seed: 5 });
        run(night, 4);
        const log = run(night, 0.05, { ...home, nightfall: true });
        expect(log.map((one) => one.event.type)).toEqual(['nightfall']);
        expect(night.phase).toBe('falling');
    });

    test('a visitor who has had the lesson gets a short dusk', () => {
        const night = N.createNight(C, 'easy', { seed: 5, lesson: false });
        run(night, C.dusk.short - 0.1);
        expect(night.phase).toBe('dusk');
        run(night, 0.2);
        expect(night.phase).toBe('falling');
        expect(C.dusk.short).toBeLessThan(10);
    });

    test('NOTHING WALKS IN THE LAST LIGHT: whatever stands in the woods at dusk stands until dark', () => {
        // Nothing is out there at dusk yet (the posts are N6). Stood there
        // by hand, in the open, unlit and with its step due, it stays.
        const night = N.createNight(C, 'easy', { seed: 5 });
        const { createWatcher } = W;
        night.figures.push({ ...createWatcher(9, 0, 4001), state: 'coming', x: 0, z: 20, timer: 0 });
        const log = run(night, 6);
        expect(night.phase).toBe('dusk');
        expect(log.filter((one) => one.event.type === 'step')).toEqual([]);
        expect([night.figures[0].x, night.figures[0].z, night.figures[0].steps]).toEqual([0, 20, 0]);
        // And while the light is going.
        run(night, 0.1, { ...home, nightfall: true });
        expect(night.phase).toBe('falling');
        expect(run(night, 4).filter((one) => one.event.type === 'step')).toEqual([]);
        expect(night.figures[0].z).toBe(20);
    });

    test('the light goes steadily, and THE FLASHLIGHT COMES ON ONLY WHEN IT HAS GONE', () => {
        const night = N.createNight(C, 'easy', { seed: 5, lesson: false });
        run(night, C.dusk.short + 0.05);
        let last = 0;
        for (let i = 0; i < 10; i++) {
            run(night, C.dusk.fall / 12);
            expect(night.dark).toBeGreaterThan(last);
            expect(night.dark).toBeLessThan(1);
            expect(night.torch).toBe(false);
            expect(night.figures).toEqual([]);
            last = night.dark;
        }
        const log = run(night, C.dusk.fall / 4);
        expect(log.filter((one) => one.event.type === 'torch-on')).toHaveLength(1);
        expect(night).toMatchObject({ phase: 'dark', dark: 1, torch: true });
    });
});

describe('the first of the dark', () => {
    /** A night at the moment the flashlight comes on. */
    function darkNight(seed, lesson = false) {
        const night = N.createNight(C, 'easy', { seed, lesson });
        let guard = 0;
        while (night.phase !== 'dark') {
            N.stepNight(night, { ...home, nightfall: true }, C, woods);
            expect(guard++).toBeLessThan(60 * 120);
        }
        return night;
    }

    test('their knock comes first, from far off, and then the first of them', () => {
        const night = darkNight(5);
        const log = run(night, 14);
        const first = (type) => log.find((one) => one.event.type === type);
        const knock = first('knock');
        const arrived = first('arrived');
        expect(knock.dark).toBeCloseTo(C.first.knock.after, 1);
        expect(arrived.dark).toBeGreaterThan(knock.dark + 2);
        expect(arrived.dark).toBeCloseTo(C.first.arrival.after, 1);
        expect(Math.hypot(knock.event.at[0], knock.event.at[2])).toBeCloseTo(C.first.knock.range, 6);
        expect(log.filter((one) => one.event.type === 'knock')).toHaveLength(1);
        // Nothing walked before it arrived.
        expect(first('step').dark).toBeGreaterThan(arrived.dark);
    });

    test('THE FIRST OF THEM COMES FROM BEHIND, where the visitor is not looking, whatever the night', () => {
        for (const seed of [1, 2, 3, 5, 8, 13, 21, 34]) {
            const night = darkNight(seed);
            const log = run(night, C.first.arrival.after + 1);
            const arrived = log.find((one) => one.event.type === 'arrived');
            expect(arrived).toBeDefined();
            const [x, , z] = arrived.event.at;
            const fromBehind = Math.abs(Math.atan2(x, z));
            expect(fromBehind).toBeLessThanOrEqual(C.watch.rear + 1e-9);
            expect(Math.hypot(x, z)).toBeGreaterThanOrEqual(28);
        }
    });

    test('left alone in the dark it walks in, a step every second or so, each one an event with its place', () => {
        const night = darkNight(5);
        const log = run(night, 40, () => ({ ...home }));
        const steps = log.filter((one) => one.event.type === 'step');
        expect(steps.length).toBeGreaterThan(15);
        for (let i = 1; i < steps.length; i++) {
            const gap = steps[i].time - steps[i - 1].time;
            // Its pace, or a wait at the edge of the fire's light.
            if (gap < 2) expect(gap).toBeCloseTo(C.levels.easy.stepEvery[0], 1);
        }
        for (const one of steps) expect(one.event.at).toHaveLength(3);
        expect(N.standing(night)).toHaveLength(1);
        expect(N.standing(night)[0]).toEqual({
            x: night.figures[0].x, z: night.figures[0].z, pose: night.figures[0].pose, leg: night.figures[0].leg, seed: night.figures[0].seed
        });
    });

    test('the light on it stops it, and says so once', () => {
        const night = darkNight(5);
        run(night, C.first.arrival.after + 6);
        const figure = night.figures[0];
        // Turn to face it, level.
        const at = { yaw: Math.atan2(figure.x, -figure.z), pitch: 0.02, act: false };
        const log = run(night, 6, at);
        expect(log.filter((one) => one.event.type === 'held')).toHaveLength(1);
        expect(log.filter((one) => one.event.type === 'step')).toHaveLength(0);
        expect(N.anyHeld(night)).toBe(true);
        // Look away: it is let go, and walks.
        const after = run(night, 6);
        expect(after.filter((one) => one.event.type === 'released')).toHaveLength(1);
        expect(after.filter((one) => one.event.type === 'step').length).toBeGreaterThan(1);
        expect(N.anyHeld(night)).toBe(false);
    });

    test('the insects are all there with it far off, and thin as it comes', () => {
        const night = darkNight(47);
        run(night, C.first.arrival.after + 2);
        expect(N.hushNow(night, C)).toBe(0);
        night.fire.fuel = 0;
        run(night, 70, () => { night.fire.fuel = 0; return home; });
        expect(N.hushNow(night, C)).toBe(1);
    });

    test('the fire burns through all of it, and is fed by looking at it and holding on', () => {
        const night = N.createNight(C, 'easy', { seed: 5 });
        const aim = { yaw: 0, pitch: Math.atan2(C.fire.at.y - C.seat.eyeHeight, -C.fire.at.z) };
        const log = run(night, 2.2, { ...aim, act: true, nightfall: false });
        expect(log.map((one) => one.event.type)).toEqual(['feeding', 'fed']);
        expect(night.fire.logs).toBe(C.levels.easy.logs - 1);
        // Holding the action anywhere else does nothing.
        const idle = run(night, 3, { yaw: 2, pitch: 0, act: true, nightfall: false });
        expect(idle).toEqual([]);
    });
});

describe('the clock', () => {
    test('a frame is as many fixed steps as it holds, and what is left over is kept', () => {
        const night = N.createNight(C, 'easy', { seed: 5 });
        N.advanceNight(night, home, 0.025, C, woods);
        expect(night.time).toBeCloseTo(N.STEP, 9);
        N.advanceNight(night, home, 0.025, C, woods);
        expect(night.time).toBeCloseTo(N.STEP * 3, 9);
        expect(N.STEP).toBeCloseTo(1 / 60, 12);
    });

    test('a long frame does not run the night it missed', () => {
        const night = N.createNight(C, 'easy', { seed: 5 });
        N.advanceNight(night, home, 30, C, woods);
        expect(night.time).toBeCloseTo(N.STEP * N.MOST_STEPS, 9);
        expect(N.MOST_STEPS).toBe(5);
        // And a frame of no time is no step.
        N.advanceNight(night, home, 0, C, woods);
        N.advanceNight(night, home, -1, C, woods);
        expect(night.time).toBeCloseTo(N.STEP * N.MOST_STEPS, 9);
    });
});

describe('NOTHING SOUNDS THAT IS NOT THERE: every event that is heard is also drawn or captioned', () => {
    test('each sounding event has a caption, or is something on screen', () => {
        // What is drawn where it happens: a figure caught in the beam, and
        // the fire, cracking.
        const DRAWN = ['held', 'pop'];
        for (const type of Object.keys(HEARD)) {
            const captioned = wordsKey(type, 10, C.cues) !== null;
            expect(`${type} is captioned or drawn: ${captioned || DRAWN.includes(type)}`).toBe(`${type} is captioned or drawn: true`);
        }
    });
});
