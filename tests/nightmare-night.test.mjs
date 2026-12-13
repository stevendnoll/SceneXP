// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The night (www/nightmare/js/night.js, PLANNING 9): dusk, the fall of the
 * light, the dark from ten in the evening to six in the morning, and how
 * it ends.
 *
 * What is held here is the ORDER of the opening, because the first minute
 * is judged as a stranger would judge it: the flashlight is on from the
 * first moment, nothing is in the woods until the light has gone, their
 * knock comes before the first of them, and the first of them comes from
 * behind. And then the SHAPE of the whole night: three acts, each begun by
 * a knock and quicker than the last, an hour said as each turns, a gray
 * sky for the last half minute, and one of two endings.
 *
 * NOTHING HERE MEASURES HOW HARD A NIGHT IS. That is judged by playing it.
 * Two things are held instead: the wood's arithmetic, which is a design
 * number (PRD 5.7), and that a visitor who does everything right can see
 * the morning on Easy, which is a promise.
 */
const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const N = await import('../www/nightmare/js/night.js');
const { buildWoods } = await import('../www/nightmare/js/woods.js');
const { HEARD } = await import('../www/nightmare/js/sound.js');
const { wordsKey } = await import('../www/nightmare/js/cues.js');
const W = await import('../www/nightmare/js/watchers.js');
const F = await import('../www/nightmare/js/fire.js');
const L = await import('../www/nightmare/js/light.js');

const woods = buildWoods(C.woods, C.camp);
const EASY = C.levels.easy;
const DEG = Math.PI / 180;

/** A night at the moment the light has gone. */
function nightAtDark(level, options) {
    const night = N.createNight(C, level, options);
    let guard = 0;
    while (night.phase !== 'dark') {
        N.stepNight(night, { yaw: 0, pitch: 1, act: false, nightfall: true }, C, woods);
        if (guard++ > 60 * 120) throw new Error('the night never fell');
    }
    return night;
}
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
    test('a night begins in the last light, THE FLASHLIGHT ON, fire low, nobody about', () => {
        // It was off until dark at N3, and a visitor who could not get the
        // fire fed sat through a minute and a half without it (Steve,
        // 2026-12-13: "the flashlight view looked great").
        const night = N.createNight(C, 'easy', { seed: 5 });
        expect(night).toMatchObject({ phase: 'dusk', dark: 0, dawn: 0, torch: true, time: 0, darkTime: 0, lesson: true, level: 'easy', act: 0, caught: null });
        expect(night.fire.fuel).toBe(C.fuel.start);
        expect(night.fire.logs).toBe(EASY.logs);
        expect(night.figures).toEqual([]);
        expect(N.lightState(night, { yaw: 1, pitch: 0.2 })).toEqual({ yaw: 1, pitch: 0.2, torch: true, fuel: C.fuel.start, dip: 0, flare: false, sky: 0 });
    });

    test('each night is its level\'s, and a name that is no level is the gentlest', () => {
        for (const level of ['easy', 'medium', 'hard']) {
            const night = N.createNight(C, level, { seed: 5 });
            expect(night.level).toBe(level);
            expect(night.fire.logs).toBe(C.levels[level].logs);
            expect(N.levelOf(C, level)).toBe(C.levels[level]);
        }
        expect(N.createNight(C, 'nightmare', { seed: 5 }).level).toBe('easy');
        expect(N.createNight(C, 'constructor', { seed: 5 }).fire.logs).toBe(EASY.logs);
        expect(N.levelOf(C, 'toString')).toBe(EASY);
    });

    test('a local address may set the fire, and it is low or out as that leaves it', () => {
        expect(N.createNight(C, 'easy', { fuel: 0.9 }).fire).toMatchObject({ fuel: 0.9, low: false, out: false });
        expect(N.createNight(C, 'easy', { fuel: 0.1 }).fire).toMatchObject({ fuel: 0.1, low: true, out: false });
        expect(N.createNight(C, 'easy', { fuel: 0 }).fire).toMatchObject({ fuel: 0, low: false, out: true });
        expect(N.createNight(C, 'easy', { fuel: 7 }).fire.fuel).toBe(1);
        expect(N.createNight(C, 'easy', { fuel: null }).fire.fuel).toBe(C.fuel.start);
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

    test('the light goes steadily, the flashlight stays on through it, and THE DARK IS SAID ONCE, WHEN IT HAS GONE', () => {
        const night = N.createNight(C, 'easy', { seed: 5, lesson: false });
        run(night, C.dusk.short + 0.05);
        let last = 0;
        for (let i = 0; i < 10; i++) {
            run(night, C.dusk.fall / 12);
            expect(night.dark).toBeGreaterThan(last);
            expect(night.dark).toBeLessThan(1);
            expect(night.torch).toBe(true);
            expect(night.figures).toEqual([]);
            last = night.dark;
        }
        const log = run(night, C.dusk.fall / 4);
        expect(log.filter((one) => one.event.type === 'dark')).toHaveLength(1);
        // Nothing clicks: there is no switch to throw.
        expect(log.filter((one) => one.event.type === 'torch-on')).toEqual([]);
        expect(night).toMatchObject({ phase: 'dark', dark: 1, torch: true });
        // And at that moment all of them are out there, waiting their hour.
        expect(night.figures).toHaveLength(EASY.arrivals.length);
        expect(night.figures.every((figure) => figure.state === 'waiting')).toBe(true);
        expect(night.figures.map((figure) => figure.at)).toEqual(EASY.arrivals);
        expect(new Set(night.figures.map((figure) => figure.seed)).size).toBe(EASY.arrivals.length);
    });
});

describe('the first of the dark', () => {
    const darkNight = (seed, lesson = false) => nightAtDark('easy', { seed, lesson });

    test('their knock comes first, from far off, and then the first of them', () => {
        const night = darkNight(5);
        const log = run(night, 14);
        const first = (type) => log.find((one) => one.event.type === type);
        const knock = first('knock');
        const arrived = first('arrived');
        expect(knock.dark).toBeCloseTo(C.first.knock.after, 1);
        expect(arrived.dark).toBeGreaterThan(knock.dark + 1);
        expect(arrived.dark).toBeCloseTo(EASY.arrivals[0], 1);
        expect(Math.hypot(knock.event.at[0], knock.event.at[2])).toBeCloseTo(C.first.knock.range, 6);
        expect(log.filter((one) => one.event.type === 'knock')).toHaveLength(1);
        // Nothing walked before it arrived.
        expect(first('step').dark).toBeGreaterThan(arrived.dark);
    });

    test('THE FIRST OF THEM COMES FROM BEHIND, where the visitor is not looking, whatever the night', () => {
        for (const seed of [1, 2, 3, 5, 8, 13, 21, 34]) {
            const night = darkNight(seed);
            const log = run(night, EASY.arrivals[0] + 1);
            const arrived = log.find((one) => one.event.type === 'arrived');
            expect(arrived).toBeDefined();
            const [x, , z] = arrived.event.at;
            const fromBehind = Math.abs(Math.atan2(x, z));
            expect(fromBehind).toBeLessThanOrEqual(C.watch.rear + 1e-9);
            // AND FROM NEARER THAN THE REST WILL: about twenty meters,
            // where turning the light finds a figure and not a thin shape
            // among the trunks.
            expect(Math.hypot(x, z)).toBeGreaterThanOrEqual(C.watch.first[0]);
            expect(Math.hypot(x, z)).toBeLessThanOrEqual(C.watch.first[1]);
        }
        expect(C.watch.first[1]).toBeLessThan(C.watch.from[0] - 4);
        // Still far outside the fire's light at its fullest, and well
        // inside what the beam holds.
        expect(C.watch.first[0]).toBeGreaterThan(C.fire.circle.most + 6);
        expect(C.watch.first[1]).toBeLessThan(30);
    });

    // Steve, 2026-12-13: "it currently takes too long for the first figure
    // to show up, I'm worried people will quit the game before they even
    // see a figure."
    test('NOBODY WAITS LONG FOR THE FIRST OF THEM: a night after the first has one in the woods inside a quarter of a minute, on every level', () => {
        for (const level of ['easy', 'medium', 'hard']) {
            const night = N.createNight(C, level, { seed: 9, lesson: false });
            let arrived = null;
            let stepped = null;
            let guard = 0;
            while (stepped === null) {
                for (const event of N.stepNight(night, { ...home }, C, woods)) {
                    if (event.type === 'arrived' && arrived === null) arrived = night.time;
                    if (event.type === 'step' && stepped === null) stepped = night.time;
                }
                if (guard++ > 60 * 60) throw new Error('nobody came');
            }
            // In the woods twelve seconds in, and heard within two more.
            expect(arrived).toBeLessThan(12);
            expect(stepped).toBeLessThan(arrived + 2.5);
            expect(stepped).toBeLessThan(15);
            // It was dusk, then the fall of night, then no time at all.
            expect(arrived).toBeCloseTo(C.dusk.short + C.dusk.fall + C.levels[level].arrivals[0], 0);
            expect(C.levels[level].arrivals[0]).toBeLessThanOrEqual(3);
        }
    });

    test('and a first night, however slowly its lesson is taken, has one inside three quarters of a minute', () => {
        const T = C.lesson;
        const slowest = Math.min(C.dusk.latest, T.lookFor + T.feedFor) + C.dusk.fall + C.levels.medium.arrivals[0];
        expect(slowest).toBeLessThan(45);
        // And the night that falls whatever the visitor does: nobody
        // turning, nobody feeding, the lesson never saying so.
        const night = N.createNight(C, 'medium', { seed: 9, lesson: true });
        let arrived = null;
        let guard = 0;
        while (arrived === null) {
            for (const event of N.stepNight(night, { ...home, nightfall: false }, C, woods)) {
                if (event.type === 'arrived') arrived = night.time;
            }
            if (guard++ > 60 * 90) throw new Error('nobody came');
        }
        expect(arrived).toBeLessThan(C.dusk.latest + C.dusk.fall + 4);
        expect(arrived).toBeLessThan(50);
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
        run(night, EASY.arrivals[0] + 6);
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
        run(night, EASY.arrivals[0] + 2);
        expect(N.hushNow(night, C)).toBe(0);
        // With no fire it walks in, and before it is near enough to touch
        // they have gone quiet altogether.
        let guard = 0;
        while (N.hushNow(night, C) < 1) {
            night.fire.fuel = 0;
            N.stepNight(night, home, C, woods);
            expect(guard++).toBeLessThan(60 * 90);
        }
        expect(night.phase).toBe('dark');
        expect(W.nearestOf(night.figures)).toBeGreaterThan(C.figure.reach + C.watch.step);
    });

    test('the fire burns through all of it, and is fed by looking at it and holding on', () => {
        const night = N.createNight(C, 'easy', { seed: 5 });
        const aim = { yaw: 0, pitch: Math.atan2(C.fire.at.y - C.seat.eyeHeight, -C.fire.at.z) };
        const log = run(night, 2.2, { ...aim, act: true, nightfall: false });
        expect(log.map((one) => one.event.type)).toEqual(['feeding', 'fed']);
        expect(night.fire.logs).toBe(EASY.logs - 1);
        // Holding the action anywhere else does nothing.
        const idle = run(night, 3, { yaw: 2, pitch: 0, act: true, nightfall: false });
        expect(idle).toEqual([]);
    });

    test('AND FROM THE VIEW THE NIGHT OPENS ON, WITHOUT TURNING AT ALL: a hold there is a log', () => {
        // The first thing a visitor is asked to do, done from where they
        // sit. At N3 this view was two degrees outside the cone, the hold
        // did nothing, and no test stood here (Steve, 2026-12-13).
        const night = N.createNight(C, 'easy', { seed: 5 });
        const opening = { yaw: C.qa.home.yaw * DEG, pitch: C.qa.home.pitch * DEG };
        const log = run(night, C.fuel.feed.seconds + 0.2, { ...opening, act: true, nightfall: false });
        expect(log.map((one) => one.event.type)).toEqual(['feeding', 'fed']);
        expect(night.fire.logs).toBe(EASY.logs - 1);
        expect(night.fire.fuel).toBeGreaterThan(C.fuel.start + C.fuel.log - 0.03);
    });
});

describe('THE WHOLE NIGHT: ten in the evening to six in the morning', () => {
    const sky = { yaw: 0, pitch: 1, act: false, nightfall: true };

    /** A night with the fire kept full by hand and nobody touching the
     *  light: nothing can come near, so the night's own shape is all
     *  there is to see. Every event, with the dark's clock. */
    function kept(level, seed = 5) {
        const night = nightAtDark(level, { seed, lesson: false });
        const log = [];
        let guard = 0;
        while (night.phase === 'dark') {
            night.fire.fuel = 1;
            for (const event of N.stepNight(night, sky, C, woods)) log.push({ dark: night.darkTime, event });
            if (guard++ > 60 * 600) throw new Error('the night never ended');
        }
        return { night, log, of: (type) => log.filter((one) => one.event.type === type) };
    }
    const easy = kept('easy');

    test('it lasts as long as its level says, and ends in the morning', () => {
        expect(easy.night.phase).toBe('won');
        expect(easy.night.darkTime).toBe(EASY.dark);
        expect(easy.night.dawn).toBe(1);
        expect(easy.night.caught).toBe(null);
        expect(easy.of('won')).toHaveLength(1);
        expect(easy.log[easy.log.length - 1].event.type).toBe('won');
        // A little over five minutes, six on the harder nights (PRD 4.4).
        expect(EASY.dark).toBe(315);
        expect(C.levels.medium.dark).toBe(375);
        expect(C.levels.hard.dark).toBe(375);
    });

    test('a night that is over does not go on: nothing more happens, and its clock has stopped', () => {
        const before = JSON.stringify(easy.night);
        for (let i = 0; i < 120; i++) expect(N.stepNight(easy.night, { ...sky, act: true }, C, woods)).toEqual([]);
        expect(N.advanceNight(easy.night, sky, 0.5, C, woods)).toEqual([]);
        expect(JSON.stringify({ ...easy.night, owed: 0 })).toBe(JSON.stringify({ ...JSON.parse(before), owed: 0 }));
    });

    test('THE CLOCK runs from ten to six, evenly, whatever the level, and each hour is said as it turns', () => {
        const K = C.arc.clock;
        expect([K.from, K.to]).toEqual([22 * 60, 30 * 60]);
        for (const level of ['easy', 'hard']) {
            const dark = C.levels[level].dark;
            const at = (darkTime) => N.clockAt({ level, darkTime }, C);
            expect(at(0)).toBe(K.from);
            expect(at(dark)).toBe(K.to);
            expect(at(dark / 2)).toBeCloseTo(26 * 60, 9);
            expect(at(dark / 4)).toBeCloseTo(24 * 60, 9);
            // Never before ten or after six.
            expect(at(-5)).toBe(K.from);
            expect(at(dark + 50)).toBe(K.to);
        }
        // Eleven, midnight, one, two, three, four, five. Six is the morning.
        expect(easy.of('hour').map((one) => one.event.hour)).toEqual([23, 0, 1, 2, 3, 4, 5]);
        const each = EASY.dark / 8;
        easy.of('hour').forEach((one, i) => expect(one.dark).toBeCloseTo(each * (i + 1), 1));
    });

    test('THREE ACTS: calm for the first three tenths, the wind to two thirds, and the storm until first light', () => {
        const A = C.arc;
        const span = EASY.dark - A.dawn;
        expect(A.acts).toEqual([0.3, 0.65]);
        expect(N.actAt(0, EASY, A)).toBe(0);
        expect(N.actAt(span * 0.3 - 0.1, EASY, A)).toBe(0);
        expect(N.actAt(span * 0.3 + 0.1, EASY, A)).toBe(1);
        expect(N.actAt(span * 0.65 - 0.1, EASY, A)).toBe(1);
        expect(N.actAt(span * 0.65 + 0.1, EASY, A)).toBe(2);
        expect(N.actAt(EASY.dark, EASY, A)).toBe(2);
        const acts = easy.of('act');
        expect(acts.map((one) => one.event.act)).toEqual([1, 2]);
        expect(acts[0].dark).toBeCloseTo(span * 0.3, 1);
        expect(acts[1].dark).toBeCloseTo(span * 0.65, 1);
    });

    test('EACH ACT BEGINS WITH A KNOCK, nearer each time, and there is no other', () => {
        const A = C.arc;
        const knocks = easy.of('knock');
        const acts = easy.of('act');
        expect(knocks).toHaveLength(3);
        const range = (one) => Math.hypot(one.event.at[0], one.event.at[2]);
        expect(knocks[0].dark).toBeCloseTo(C.first.knock.after, 1);
        expect(range(knocks[0])).toBeCloseTo(C.first.knock.range, 6);
        knocks.slice(1).forEach((knock, i) => {
            expect(knock.dark).toBeCloseTo(acts[i].dark + A.knock.after, 1);
            expect(range(knock)).toBeCloseTo(A.knock.range[i], 6);
            expect(knock.event.at[1]).toBe(A.knock.height);
        });
        expect(range(knocks[0])).toBeGreaterThan(range(knocks[1]));
        expect(range(knocks[1])).toBeGreaterThan(range(knocks[2]));
        // Still out in the trees, the nearest of them: not in the camp.
        expect(range(knocks[2])).toBeGreaterThan(woods.clearing);
    });

    test('they step quicker as the night goes on, and the weather eats the fire', () => {
        const A = C.arc;
        for (const level of ['easy', 'medium', 'hard']) {
            const V = C.levels[level];
            const [first, last] = V.stepEvery;
            expect(N.stepEveryAt({ level, act: 0 }, C)).toBe(first);
            expect(N.stepEveryAt({ level, act: 1 }, C)).toBeCloseTo((first + last) / 2, 12);
            expect(N.stepEveryAt({ level, act: 2 }, C)).toBe(last);
            expect(last).toBeLessThan(first);
            const span = V.dark - A.dawn;
            expect(N.burnFasterAt(1, V, A)).toBe(1);
            expect(N.burnFasterAt(span * 0.5, V, A)).toBe(V.weather[0]);
            expect(N.burnFasterAt(span * 0.9, V, A)).toBe(V.weather[1]);
            expect(V.weather[1]).toBeGreaterThan(V.weather[0]);
            expect(V.weather[0]).toBeGreaterThan(1);
            // The storm has blown itself out by first light.
            expect(N.burnFasterAt(span + 1, V, A)).toBe(1);
        }
    });

    test('the fire in the dark burns at the act\'s rate, and at its own in the last light', () => {
        const burned = (night, seconds) => {
            night.fire.fuel = 1;
            run(night, seconds, sky);
            return (1 - night.fire.fuel) / seconds;
        };
        expect(burned(N.createNight(C, 'easy', { seed: 5 }), 3)).toBeCloseTo(1 / EASY.burn, 5);
        const span = EASY.dark - C.arc.dawn;
        const calm = nightAtDark('easy', { seed: 5, lesson: false });
        expect(burned(calm, 3)).toBeCloseTo(1 / EASY.burn, 5);
        const windy = nightAtDark('easy', { seed: 5, lesson: false, from: span * 0.5 });
        expect(burned(windy, 3)).toBeCloseTo(EASY.weather[0] / EASY.burn, 5);
        const storm = nightAtDark('easy', { seed: 5, lesson: false, from: span * 0.9 });
        expect(burned(storm, 3)).toBeCloseTo(EASY.weather[1] / EASY.burn, 5);
    });

    test('FIRST LIGHT: the sky grays over the last half minute, said once, and nothing is safe until six', () => {
        const A = C.arc;
        const first = easy.of('first-light');
        expect(first).toHaveLength(1);
        expect(first[0].dark).toBeCloseTo(EASY.dark - A.dawn, 1);
        expect(A.dawn).toBe(30);
        // Half way through it the sky is half way there, and the rule of
        // light has not changed: gray is not yet light enough to hold.
        const night = nightAtDark('easy', { seed: 5, lesson: false, from: EASY.dark - A.dawn / 2 });
        run(night, 0.1, sky);
        expect(night.dawn).toBeCloseTo(0.5, 2);
        expect(N.lightState(night, sky, C).sky).toBe(0);
        expect(night.phase).toBe('dark');
    });

    test('IN THE MORNING THEY ARE STANDING WHERE THE LIGHT FOUND THEM: every one of them held, and none any nearer', () => {
        const night = easy.night;
        const standing = night.figures.filter((figure) => figure.state !== 'waiting');
        expect(standing).toHaveLength(EASY.arrivals.length);
        expect(N.lightState(night, sky, C).sky).toBe(C.light.hold);
        // With no fire and no flashlight at all, the sky alone holds them.
        const morning = { ...N.lightState(night, sky, C), fuel: 0, torch: false };
        for (const figure of standing) expect(L.held(L.figureLight(figure, morning, C, woods), C)).toBe(true);
        // Without being told the rules, the sky is not asked: the night is.
        expect(N.lightState(night, sky).sky).toBe(0);
        expect(N.standing(night)).toHaveLength(EASY.arrivals.length);
    });

    test('a local address may begin the dark part way through: the hour is that hour, and whoever was due is on the way', () => {
        const from = EASY.dark * 5 / 8;
        const night = nightAtDark('easy', { seed: 5, lesson: false, from });
        expect(night.darkTime).toBe(from);
        expect(N.clockAt(night, C)).toBeCloseTo(27 * 60, 9);
        expect(night.act).toBe(N.actAt(from, EASY, C.arc));
        expect(night.hour).toBe(27);
        // Those already due arrive one after another, not all at once and
        // not on top of each other.
        const due = EASY.arrivals.filter((at) => at <= from).length;
        expect(due).toBeGreaterThan(3);
        // (The first of them is there as the dark begins.)
        expect(N.standing(night)).toHaveLength(1);
        const log = run(night, due * 0.5 + 2, sky);
        const arrived = log.filter((one) => one.event.type === 'arrived');
        expect(arrived).toHaveLength(due - 1);
        expect(N.standing(night)).toHaveLength(due);
        for (let i = 1; i < arrived.length; i++) expect(arrived[i].dark - arrived[i - 1].dark).toBeGreaterThan(0.4);
        // Never past the end: there is always a moment of night left.
        expect(N.createNight(C, 'easy', { from: 9999 }).darkFrom).toBe(EASY.dark - 1);
        expect(N.createNight(C, 'easy', { from: -4 }).darkFrom).toBe(0);
    });
});

describe('HOW IT ENDS', () => {
    const sky = { yaw: 0, pitch: 1, act: false, nightfall: true };

    /** Play a night to its end with a visitor, `(night) => input`. */
    function play(level, seed, visitor, options = {}) {
        const night = N.createNight(C, level, { seed, lesson: false, ...options });
        const log = [];
        let guard = 0;
        while (night.phase !== 'won' && night.phase !== 'lost') {
            for (const event of N.stepNight(night, visitor(night), C, woods)) log.push({ dark: night.darkTime, event });
            if (guard++ > 60 * 700) throw new Error('the night never ended');
        }
        return { night, log };
    }

    test('A NIGHT NOBODY PLAYS IS LOST: the fire burns down, and one of them walks in', () => {
        for (const level of ['easy', 'medium', 'hard']) {
            const { night, log } = play(level, 5, () => sky);
            expect(night.phase).toBe('lost');
            const last = log[log.length - 1].event;
            expect(last.type).toBe('caught');
            expect(night.caught).toEqual({ id: last.id, at: last.at });
            expect(Math.hypot(last.at[0], last.at[2])).toBeLessThan(C.figure.reach);
            // Long before morning, and not in the first moments either.
            expect(night.darkTime).toBeGreaterThan(20);
            expect(night.darkTime).toBeLessThan(C.levels[level].dark / 2);
            expect(night.dawn).toBe(0);
            // And then it is over.
            expect(N.stepNight(night, sky, C, woods)).toEqual([]);
        }
    });

    test('ON A FIRST NIGHT IT IS NOT LOST IN THE GRACE, even by a visitor who does nothing at all', () => {
        const night = N.createNight(C, 'easy', { seed: 5, lesson: true });
        let guard = 0;
        while (night.phase !== 'lost') {
            N.stepNight(night, { ...sky, nightfall: false }, C, woods);
            if (guard++ > 60 * 700) throw new Error('the night never ended');
        }
        expect(night.darkTime).toBeGreaterThan(C.grace.seconds);
    });

    /**
     * A visitor who does everything right, and no more than a person
     * could: turns at the speed a hand turns, feeds the fire when it is
     * low, and otherwise keeps the light on whichever of them is nearest
     * and not already held by the fire.
     */
    function careful() {
        const view = { yaw: 0, pitch: -0.14 };
        const aim = F.fireAim(C);
        return (night) => {
            const fire = night.fire;
            let target = null;
            let act = false;
            if ((fire.logs > 0 && fire.fuel + fire.owed < 0.6 && !fire.spent) || fire.feed > 0) {
                target = aim;
                act = F.onFire(view, C);
            } else {
                let best = null;
                // What the fire alone is holding needs no flashlight.
                const byFire = L.lightFrom({ ...N.lightState(night, view, C), torch: false }, C);
                for (const figure of night.figures) {
                    if (figure.state === 'waiting') continue;
                    if (best && W.rangeOf(figure) >= W.rangeOf(best)) continue;
                    if (L.held(L.figureLightWith(figure, byFire, C), C)) continue;
                    best = figure;
                }
                target = best ? { yaw: Math.atan2(best.x, -best.z), pitch: 0.02 } : { yaw: Math.PI, pitch: 0 };
            }
            const turn = Math.atan2(Math.sin(target.yaw - view.yaw), Math.cos(target.yaw - view.yaw));
            view.yaw += Math.max(-0.06, Math.min(0.06, turn));
            view.pitch += Math.max(-0.04, Math.min(0.04, target.pitch - view.pitch));
            return { yaw: view.yaw, pitch: view.pitch, act, nightfall: true };
        };
    }

    test('A VISITOR WHO DOES EVERYTHING RIGHT SEES THE MORNING ON EASY, with wood to spare', () => {
        for (const seed of [13]) {
            const { night, log } = play('easy', seed, careful());
            expect(night.phase).toBe('won');
            expect(night.darkTime).toBe(EASY.dark);
            expect(log.filter((one) => one.event.type === 'caught')).toEqual([]);
            // All of them came, and the fire never went out.
            expect(log.filter((one) => one.event.type === 'arrived')).toHaveLength(EASY.arrivals.length);
            expect(log.filter((one) => one.event.type === 'fire-out')).toEqual([]);
            expect(night.fire.logs).toBeGreaterThanOrEqual(2);
        }
    });

    test('THE WOOD (PRD 5.7): about twice what the night burns on Easy, a log to spare on Medium, not quite enough on Hard', () => {
        const wood = (level) => N.woodOf(level, C);
        // What there is: the fire as it starts, and every log on the pile.
        for (const level of ['easy', 'medium', 'hard']) {
            expect(wood(level).supply).toBeCloseTo(C.fuel.start + C.levels[level].logs * C.fuel.log, 12);
        }
        expect(wood('easy').ratio).toBeGreaterThan(1.75);
        expect(wood('easy').ratio).toBeLessThan(2.05);
        expect(wood('medium').ratio).toBeGreaterThan(1.05);
        expect(wood('medium').ratio).toBeLessThan(1.2);
        expect(wood('hard').ratio).toBeGreaterThan(0.86);
        expect(wood('hard').ratio).toBeLessThan(0.98);
        // On Medium the margin really is about a log, and on Hard the
        // shortfall is under one: a night to be got through, not a wall.
        const spare = (level) => (wood(level).supply - wood(level).demand) / C.fuel.log;
        expect(spare('medium')).toBeGreaterThan(0.8);
        expect(spare('medium')).toBeLessThan(1.8);
        expect(spare('hard')).toBeLessThan(0);
        expect(spare('hard')).toBeGreaterThan(-1.2);
    });

    test('what the night burns is worked out from its acts, and agrees with a fire left to burn through one', () => {
        // The sum, against the fire itself: a night with a bottomless fire
        // and the burning counted moment by moment. (With nobody in the
        // woods: only the fire is in question.)
        for (const level of ['easy', 'hard']) {
            const V = C.levels[level];
            const empty = { ...C, levels: { ...C.levels, [level]: { ...V, arrivals: [] } } };
            const night = N.createNight(empty, level, { seed: 5, lesson: false });
            let burned = 0;
            let guard = 0;
            while (night.phase !== 'won') {
                night.fire.fuel = 1;
                N.stepNight(night, sky, empty, woods);
                if (night.phase === 'dark') burned += 1 - night.fire.fuel;
                if (guard++ > 60 * 600) throw new Error('the night never ended');
            }
            // The dark's share of the sum: all of it but the dusk before.
            expect(burned).toBeCloseTo(N.woodOf(level, C).demand - C.arc.dusk / V.burn, 1);
        }
    });

    test('a harder night has less wood, a faster fire, more of them, and quicker', () => {
        const [easy, medium, hard] = ['easy', 'medium', 'hard'].map((level) => C.levels[level]);
        for (const [gentler, harder] of [[easy, medium], [medium, hard]]) {
            expect(harder.logs).toBeLessThan(gentler.logs);
            expect(harder.burn).toBeLessThan(gentler.burn);
            expect(harder.arrivals.length).toBeGreaterThan(gentler.arrivals.length);
            expect(harder.stepEvery[1]).toBeLessThan(gentler.stepEvery[1]);
            expect(harder.flares).toBeLessThan(gentler.flares);
        }
        // The pile drawn has a place for every log of the most generous night.
        expect(C.camp.woodpile.logs).toBeGreaterThanOrEqual(easy.logs);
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
