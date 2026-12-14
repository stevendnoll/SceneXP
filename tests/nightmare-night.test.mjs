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
const W_WOODS = await import('../www/nightmare/js/woods.js');
const { buildWoods } = W_WOODS;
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
        // Everyone who will come tonight is known from the start, and
        // (with no woods to stand them in) none of them is out there.
        expect(night.figures).toHaveLength(EASY.arrivals.length);
        expect(night.figures.every((figure) => figure.state === 'waiting')).toBe(true);
        expect(N.standing(night)).toEqual([]);
        expect(night.brands).toEqual([]);
        expect(night.sway).toEqual({ x: 0, y: 0 });
        expect(N.lightState(night, { yaw: 1, pitch: 0.2 })).toEqual({
            yaw: 1, pitch: 0.2, sway: { x: 0, y: 0 }, torch: true, fuel: C.fuel.start, dip: 0, flare: false, brands: [], sky: 0
        });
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
        // Stood there by hand, in the open, unlit and with its step due,
        // it stays. (The ones who really are out there at dusk are below.)
        const night = N.createNight(C, 'easy', { seed: 5 });
        const { createWatcher } = W;
        night.figures = [{ ...createWatcher(9, 0, 4001), state: 'coming', x: 0, z: 20, timer: 0 }];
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
            expect(N.standing(night)).toEqual([]);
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
            x: night.figures[0].x, z: night.figures[0].z, pose: night.figures[0].pose, leg: night.figures[0].leg, seed: night.figures[0].seed,
            // Its size, for the carving, and that it is coming and not going.
            size: 1, away: false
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
            // All of them came, and the fire never went out. (More than
            // once, some of them: a light kept on one sends it back to
            // the trees for a while, and this visitor keeps the light on.)
            const arrived = log.filter((one) => one.event.type === 'arrived');
            expect(new Set(arrived.map((one) => one.event.id)).size).toBe(EASY.arrivals.length);
            expect(arrived.length).toBeGreaterThan(EASY.arrivals.length);
            // Each time one came again it had first gone. (The last few to
            // go had not come again by morning.)
            expect(log.filter((one) => one.event.type === 'gone').length).toBeGreaterThanOrEqual(arrived.length - EASY.arrivals.length);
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
        // What is drawn where it happens: a figure caught in the beam, the
        // fire cracking, one giving up (it is in the beam, under a ring
        // that has just closed), and a stick thrown and landing, which is
        // thrown where the visitor is looking.
        const DRAWN = ['held', 'pop', 'broke', 'thrown', 'landed'];
        // And what is written for the eye where it may be out of sight: a
        // stick going out is a notice (main.js, tests/nightmare-main).
        const NOTICED = { spent: C.words.status.spent };
        for (const type of Object.keys(HEARD)) {
            const captioned = wordsKey(type, 10, C.cues) !== null;
            const shown = captioned || DRAWN.includes(type) || Boolean(NOTICED[type]);
            expect(`${type} is captioned or drawn: ${shown}`).toBe(`${type} is captioned or drawn: true`);
        }
        // A caller's knock has the knock's words.
        expect(wordsKey('call', 10, C.cues)).toBe('knock');
        expect(wordsKey('call', C.cues.far + 1, C.cues)).toBe('knockFar');
    });
});

describe('WHO COMES TONIGHT (config `levels.*.cast`, `play.kinds`)', () => {
    test('each level\'s cast, in its order, each at its hour and of its size', () => {
        for (const level of ['easy', 'medium', 'hard']) {
            const night = N.createNight(C, level, { seed: 5 });
            const cast = C.levels[level].cast;
            expect(night.figures.map((figure) => figure.kind)).toEqual(cast);
            expect(night.figures.map((figure) => figure.at)).toEqual(C.levels[level].arrivals);
            expect(night.figures.map((figure) => figure.id)).toEqual(cast.map((kind, i) => i));
            for (const figure of night.figures) expect(figure.size).toBe(C.watch.kinds[figure.kind].size);
            expect(new Set(night.figures.map((figure) => figure.seed)).size).toBe(cast.length);
        }
    });

    test('with kinds off, every one of them is a tall one, and nothing else about the night is different', () => {
        const plain = { ...C, play: { ...C.play, kinds: false } };
        const night = N.createNight(plain, 'hard', { seed: 5 });
        expect(night.figures.every((figure) => figure.kind === 'tall' && figure.size === 1)).toBe(true);
        expect(night.figures.map((figure) => figure.at)).toEqual(C.levels.hard.arrivals);
        const kinds = N.createNight(C, 'hard', { seed: 5 });
        expect(night.figures.map((figure) => figure.seed)).toEqual(kinds.figures.map((figure) => figure.seed));
    });

    test('a night begun part way through has them a little apart, as before', () => {
        const night = N.createNight(C, 'easy', { seed: 5, from: 200 });
        const due = night.figures.map((figure) => figure.at);
        for (let i = 1; i < due.length; i++) expect(due[i]).toBeGreaterThanOrEqual(due[i - 1] + 0.5 - 1e-9);
        expect(due[0]).toBeGreaterThanOrEqual(200);
    });
});

describe('THEY ARE STANDING OUT THERE AT DUSK (config `dusk.posts`, PRD 4.6)', () => {
    const P = C.dusk.posts;
    const postsOf = (night) => night.figures.filter((figure) => figure.state === 'post');
    const bearing = (spot) => Math.atan2(spot.x, -spot.z);
    const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    const SEEDS = [1, 2, 3, 5, 8, 13, 21, 34, 55, 89];

    test('THE FIRST FEW TALL ONES, from the first moment, as posts: the night\'s own cast, where each will start from', () => {
        for (const level of ['easy', 'medium', 'hard']) {
            const night = N.createNight(C, level, { seed: 5, woods });
            const posts = postsOf(night);
            expect(posts).toHaveLength(P.count);
            // The first of the tall ones, in the order they will come.
            const tall = night.figures.filter((figure) => figure.kind === 'tall').slice(0, P.count);
            expect(posts.map((figure) => figure.id)).toEqual(tall.map((figure) => figure.id));
            expect(posts[0].id).toBe(0);
            for (const post of posts) expect(post).toMatchObject({ pose: 'post', steps: 0, held: false, will: 1 });
            // Everyone else is not in the woods yet.
            expect(night.figures.filter((figure) => figure.state === 'waiting')).toHaveLength(night.figures.length - P.count);
            // And they are what is drawn, from the first frame.
            expect(N.standing(night)).toHaveLength(P.count);
            expect(N.standing(night).every((one) => one.pose === 'post' && one.away === false && one.size === 1)).toBe(true);
        }
        expect(P.count).toBeGreaterThanOrEqual(3);
        expect(P.count).toBeLessThanOrEqual(5);
    });

    test('ONE BEHIND, where the first sound will come from, and the rest AHEAD AND TO THE SIDES, IN PLAIN SIGHT of the seat', () => {
        const eye = { x: 0, y: C.seat.eyeHeight, z: 0 };
        const { blocked } = W_WOODS;
        for (const seed of SEEDS) {
            const night = N.createNight(C, 'easy', { seed, woods });
            const [first, ...rest] = postsOf(night);
            // Behind, and near, as the first arrival always was. (Moved a
            // little, if it must be, to ground it can stand on.)
            expect(turn(bearing(first), Math.PI)).toBeLessThanOrEqual(C.watch.rear + 14.01 * DEG);
            expect(W.rangeOf(first)).toBeGreaterThanOrEqual(C.watch.first[0]);
            expect(W.rangeOf(first)).toBeLessThanOrEqual(C.watch.first[1]);
            rest.forEach((post, i) => {
                // On its own bearing, give or take the night and the trees.
                expect(turn(bearing(post), P.ahead[i] * DEG)).toBeLessThanOrEqual((P.jitter + 14.01) * DEG);
                expect(W.rangeOf(post)).toBeGreaterThanOrEqual(P.band[0]);
                expect(W.rangeOf(post)).toBeLessThanOrEqual(P.band[1]);
                // Its head and both its shoulders are seen past every trunk.
                for (const point of L.figurePoints(post, C).slice(0, 3)) expect(blocked(eye, point, woods)).toBe(false);
            });
            // All on ground they can stand on, and well apart.
            const posts = postsOf(night);
            for (const post of posts) expect(W.clearAt(post.x, post.z, post, [], C, woods)).toBe(true);
            for (let i = 0; i < posts.length; i++) {
                for (let j = i + 1; j < posts.length; j++) {
                    expect(Math.hypot(posts[i].x - posts[j].x, posts[i].z - posts[j].z)).toBeGreaterThanOrEqual(C.watch.apart * 3);
                }
            }
        }
        // Where the last light still shows a shape, past anything the
        // fire will ever light, and inside what the flashlight holds.
        expect(P.band[0]).toBeGreaterThan(C.fire.circle.most + 6);
        expect(P.band[1]).toBeLessThan(L.holdRange(C));
        // The bearings are spread: no two within a hand of each other,
        // and both sides of the fire.
        expect(P.ahead.some((degrees) => degrees < 0)).toBe(true);
        expect(P.ahead.some((degrees) => degrees > 0)).toBe(true);
        for (let i = 0; i < P.ahead.length; i++) {
            for (let j = i + 1; j < P.ahead.length; j++) expect(Math.abs(P.ahead[i] - P.ahead[j])).toBeGreaterThan(30);
        }
    });

    test('the same night has the same posts, another night has others, and STANDING THEM CHANGES NOTHING ELSE about the night', () => {
        const spots = (seed) => postsOf(N.createNight(C, 'easy', { seed, woods })).map((post) => [post.x, post.z]);
        expect(spots(29)).toEqual(spots(29));
        expect(spots(29)).not.toEqual(spots(30));
        // Their places are drawn by a source of their own: the night's
        // own next draw is the same with them and without.
        const withPosts = N.createNight(C, 'easy', { seed: 29, woods });
        const without = N.createNight(C, 'easy', { seed: 29 });
        expect(withPosts.rng()).toBe(without.rng());
    });

    test('with posts off, or with no woods to stand them in, nobody is out there until dark', () => {
        const off = N.createNight({ ...C, play: { ...C.play, posts: false } }, 'easy', { seed: 5, woods });
        expect(postsOf(off)).toEqual([]);
        expect(N.standing(off)).toEqual([]);
        expect(postsOf(N.createNight(C, 'easy', { seed: 5 }))).toEqual([]);
    });

    test('NOT ONE OF THEM STIRS IN THE LAST LIGHT, or while it goes, whatever the visitor does', () => {
        const night = N.createNight(C, 'easy', { seed: 5, woods });
        const was = postsOf(night).map((post) => ({ ...post }));
        let yaw = 0;
        const sweep = () => { yaw += 0.03; return { yaw, pitch: 0, act: false, nightfall: false }; };
        const log = run(night, 12, sweep);
        expect(night.phase).toBe('dusk');
        expect(postsOf(night)).toEqual(was);
        run(night, 0.1, { ...home, nightfall: true });
        const falling = run(night, C.dusk.fall - 0.5, sweep);
        expect(night.phase).toBe('falling');
        expect(postsOf(night)).toEqual(was);
        // Nothing of theirs was heard, either.
        for (const one of [...log, ...falling]) expect(['step', 'arrived', 'held', 'breath', 'call']).not.toContain(one.event.type);
    });

    test('AT ITS HOUR EACH STARTS IN FROM WHERE IT HAS STOOD ALL ALONG, and the first sound of the night is the one behind', () => {
        for (const seed of [5, 13, 34]) {
            const night = N.createNight(C, 'easy', { seed, lesson: false, woods });
            const stood = new Map(postsOf(night).map((post) => [post.id, [post.x, post.z]]));
            const arrived = [];
            let firstStep = null;
            // A visitor looking up at the sky, a fire kept full, and long
            // enough for the last of the posts to be due.
            const lastDue = Math.max(...postsOf(night).map((post) => post.at));
            let guard = 0;
            while (night.phase !== 'dark' || night.darkTime < lastDue + 3) {
                night.fire.fuel = 1;
                for (const event of N.stepNight(night, { ...home }, C, woods)) {
                    if (event.type === 'arrived') arrived.push({ ...event, dark: night.darkTime });
                    if (event.type === 'step' && firstStep === null) firstStep = event;
                }
                if (guard++ > 60 * 400) throw new Error('the posts never came');
            }
            for (const [id, at] of stood) {
                const event = arrived.find((one) => one.id === id);
                expect(event).toBeDefined();
                // From exactly where it stood. Nothing appeared from nothing.
                expect([event.at[0], event.at[2]]).toEqual(at);
                // On time: at its hour, and not before.
                const due = night.figures.find((figure) => figure.id === id).at;
                expect(event.dark).toBeGreaterThanOrEqual(due);
                expect(event.dark).toBeLessThan(due + 0.1);
            }
            // The one behind is the first to move.
            expect(firstStep.id).toBe(0);
            expect(firstStep.at[2]).toBeGreaterThan(0);
            // And a post that has stirred is a post no longer.
            expect(night.figures.find((figure) => figure.id === 0).pose).not.toBe('post');
        }
    });

    test('A POST IS UNDER THE RULE ALREADY: with the light on it at its hour, it is a post for as long as the light stays', () => {
        const night = N.createNight(C, 'easy', { seed: 5, lesson: false, woods });
        // The second post, which is ahead and in plain sight.
        const post = postsOf(night)[1];
        const view = { yaw: bearing(post), pitch: 0.02, act: false, nightfall: false };
        let guard = 0;
        while (night.phase !== 'dark' || night.darkTime < post.at + 20) {
            night.fire.fuel = 1;
            N.stepNight(night, view, C, woods);
            if (guard++ > 60 * 400) throw new Error('its hour never came');
        }
        expect(post).toMatchObject({ state: 'post', pose: 'post', steps: 0, will: 1 });
        // It is not being worn down, either: there is nothing to give up.
        expect(N.staredNow(night)).toBeNull();
        // The light goes elsewhere, and it starts in at once.
        const log = run(night, 0.1, { ...home });
        expect(log.filter((one) => one.event.type === 'arrived').map((one) => one.event.id)).toContain(post.id);
        expect(post.state).toBe('coming');
    });
});

describe('STARING ONE DOWN, IN A NIGHT: the ring on it, its eyes, and who may do it', () => {
    /** A dark night with the first of them arrived and found: the view on it. */
    function found(config = C, options = {}) {
        const night = N.createNight(config, 'easy', { seed: 5, lesson: false, ...options });
        let guard = 0;
        while (!night.figures.some((figure) => figure.state === 'coming')) {
            night.fire.fuel = 1;
            N.stepNight(night, { ...home }, config, woods);
            if (guard++ > 60 * 120) throw new Error('nobody came');
        }
        const figure = night.figures.find((one) => one.state === 'coming');
        const view = { yaw: Math.atan2(figure.x, -figure.z), pitch: 0.02, act: false, nightfall: false };
        return { night, figure, view };
    }

    test('THE FLASHLIGHT KEPT ON IT WEARS IT DOWN, and the night says which one, and how far along', () => {
        const { night, figure, view } = found();
        expect(N.staredNow(night)).toBeNull();
        expect(N.glints(night)).toEqual([0]);
        const log = run(night, 0.5, view);
        expect(log.map((one) => one.event.type)).toContain('held');
        expect(N.staredNow(night)).toBe(figure);
        expect(figure.will).toBeLessThan(1);
        expect(figure.will).toBeGreaterThan(0.5);
        // Its eyes catch the light by as much as it has left.
        expect(N.glints(night)).toEqual([figure.will]);
        // Kept up, it gives up: inside the time the config allows for the
        // edge of the light, and it is nearer than that.
        const rest = run(night, C.watch.stare.seconds, view);
        expect(rest.filter((one) => one.event.type === 'broke')).toHaveLength(1);
        expect(figure.state).toBe('going');
        // Given up, it is no longer the one with a ring on it, and its
        // eyes are out.
        expect(N.staredNow(night)).toBeNull();
        expect(N.glints(night)).toEqual([0]);
        // And it is drawn from behind from the moment it turns to go,
        // which is not until the light has left it.
        expect(N.standing(night)[0].away).toBe(false);
        run(night, 2, view);
        expect(N.standing(night)[0].away).toBe(false);
        let turned = false;
        for (let i = 0; i < 60 * 8 && !turned; i++) {
            turned = N.stepNight(night, { ...home }, C, woods).some((event) => event.type === 'turned');
            if (!turned) expect(N.standing(night)[0].away).toBe(false);
        }
        expect(turned).toBe(true);
        expect(N.standing(night)[0].away).toBe(true);
        // Then it walks off, and is gone from the picture.
        const after = run(night, 12, { ...home });
        expect(after.map((one) => one.event.type)).toContain('gone');
        expect(after.filter((one) => one.event.type === 'step').every((one) => one.event.away)).toBe(true);
        expect(N.standing(night)).toEqual([]);
    });

    test('THE FIRE ALONE WEARS NOTHING DOWN: one standing at the edge of its light all night has all its will', () => {
        const { night, figure } = found();
        // A full fire, a visitor looking at the sky, three minutes.
        run(night, 180, (now) => { now.fire.fuel = 1; return { ...home }; });
        expect(figure.state).toBe('coming');
        expect(figure.will).toBe(1);
        expect(N.staredNow(night)).toBeNull();
    });

    test('not with staring off, and not until the lesson has reached it', () => {
        const plain = { ...C, play: { ...C.play, stare: false } };
        const off = found(plain);
        for (let i = 0; i < 60 * 15; i++) N.stepNight(off.night, off.view, plain, woods);
        expect(off.figure).toMatchObject({ state: 'coming', will: 1, held: true });
        expect(N.staredNow(off.night)).toBeNull();
        // The lesson's say-so, which the page hands in.
        const early = found();
        run(early.night, 15, { ...early.view, stare: false });
        expect(early.figure).toMatchObject({ state: 'coming', will: 1, held: true });
        // Anything but a plain no is yes: the tests above never named it.
        run(early.night, C.watch.stare.seconds, { ...early.view, stare: true });
        expect(early.figure.state).toBe('going');
    });

    test('of two in the light, the ring is on the one nearer to giving up', () => {
        const night = N.createNight(C, 'easy', { seed: 5 });
        const make = (id, will, stared, state = 'coming') => ({ ...W.createWatcher(id, 0, id), state, will, stared, x: id, z: -9 });
        night.figures = [make(1, 0.7, true), make(2, 0.3, true), make(3, 0.1, false), make(4, 0.05, true, 'waiting')];
        expect(N.staredNow(night).id).toBe(2);
        expect(N.glints(night)).toEqual([0.7, 0.3, 0]);
    });
});

describe('A BURNING STICK, IN A NIGHT (brands.js)', () => {
    const down = (degrees, range = 7) => ({ yaw: degrees * DEG, pitch: -Math.atan(C.seat.eyeHeight / range) });

    test('it is thrown at the press, the fire pays, it lands, and it is part of the light from then on', () => {
        const night = nightAtDark('easy', { seed: 5, lesson: false, fuel: 0.9 });
        const fuel = night.fire.fuel;
        const view = down(60);
        const thrown = N.throwStick(night, view, C, woods);
        expect(thrown.map((event) => event.type)).toEqual(['thrown']);
        expect(night.fire.fuel).toBeCloseTo(fuel - C.brand.cost, 12);
        expect(night.brands).toHaveLength(1);
        // In the air it is no light.
        expect(N.lightState(night, view, C).brands).toEqual([]);
        const log = run(night, C.brand.flight + 0.1);
        expect(log.map((one) => one.event.type)).toContain('landed');
        const lit = N.lightState(night, view, C).brands;
        expect(lit).toHaveLength(1);
        expect(lit[0]).toMatchObject({ x: night.brands[0].x, z: night.brands[0].z });
        // And it goes out, and says so.
        const later = run(night, C.brand.burn + 0.5, (now) => { now.fire.fuel = 0.9; return { ...home }; });
        expect(later.filter((one) => one.event.type === 'spent')).toHaveLength(1);
        expect(night.brands).toEqual([]);
        expect(N.lightState(night, view, C).brands).toEqual([]);
    });

    test('NOTHING STEPS INTO ITS LIGHT: with the fire out and the flashlight on the sky, one walking in stops at the edge of it', () => {
        // The fire is out, so nothing else holds anybody.
        const night = nightAtDark('easy', { seed: 5, lesson: false, fuel: 0 });
        night.figures = [{ ...W.createWatcher(0, 0, 1009), state: 'coming', x: 0, z: -22, timer: 0 }];
        // A stick lying dead ahead, as if just landed, kept burning.
        const stick = { id: 1, x: 0, z: -8, from: { x: 0, y: 1, z: 0 }, air: 9, landed: true, left: 1 };
        night.brands = [stick];
        const figure = night.figures[0];
        const log = run(night, 40, (now) => { stick.left = 1; now.fire.fuel = 0; return { ...home }; });
        expect(log.filter((one) => one.event.type === 'caught')).toEqual([]);
        // It came in to the edge of the stick's circle, and no farther.
        const gap = Math.hypot(figure.x - stick.x, figure.z - stick.z);
        expect(gap).toBeGreaterThan(L.brandCircle(1, C) - 0.4);
        expect(gap).toBeLessThan(L.brandCircle(1, C) + C.watch.step + 0.4);
        expect(figure.will).toBe(1);
        // The stick goes out, and it comes on.
        night.brands = [];
        const was = W.rangeOf(figure);
        run(night, 4, (now) => { now.fire.fuel = 0; return { ...home }; });
        expect(W.rangeOf(figure)).toBeLessThan(was - 1);
    });

    test('none is thrown with sticks off, or on a night that is over, and a refusal is said and costs nothing', () => {
        const plain = { ...C, play: { ...C.play, brands: false } };
        const off = nightAtDark('easy', { seed: 5, lesson: false, fuel: 0.9 });
        const had = off.fire.fuel;
        expect(N.throwStick(off, down(0), plain, woods)).toEqual([]);
        expect(off.brands).toEqual([]);
        expect(off.fire.fuel).toBe(had);
        for (const phase of ['won', 'lost']) {
            const over = nightAtDark('easy', { seed: 5, lesson: false, fuel: 0.9 });
            over.phase = phase;
            expect(N.throwStick(over, down(0), C, woods)).toEqual([]);
            expect(over.brands).toEqual([]);
        }
        const low = nightAtDark('easy', { seed: 5, lesson: false, fuel: 0.1 });
        const fuel = low.fire.fuel;
        expect(N.throwStick(low, down(0), C, woods)).toEqual([{ type: 'refused', why: 'low' }]);
        expect(low.fire.fuel).toBe(fuel);
        // At dusk, with the fire as a night begins, one can be thrown:
        // a visitor may try the thing they were just told about.
        const dusk = N.createNight(C, 'easy', { seed: 5, fuel: 0.9 });
        expect(N.throwStick(dusk, down(0), C, woods).map((event) => event.type)).toEqual(['thrown']);
    });
});

describe('AN UNSTEADY HAND (config `tremor`): the beam shakes when one of them is close', () => {
    const T = C.tremor;

    test('steady until one is close, then more the nearer it is, and never past its most', () => {
        expect(N.tremorOf(Infinity, 3, T)).toEqual({ x: 0, y: 0 });
        expect(N.tremorOf(T.from, 3, T)).toEqual({ x: 0, y: 0 });
        expect(N.tremorOf(T.from + 5, 3, T)).toEqual({ x: 0, y: 0 });
        const most = (range) => {
            let peak = 0;
            for (let i = 0; i < 2400; i++) {
                const sway = N.tremorOf(range, i / 60, T);
                peak = Math.max(peak, Math.hypot(sway.x, sway.y));
            }
            return peak;
        };
        const far = most(T.from - 0.5);
        const mid = most((T.from + T.full) / 2);
        const near = most(T.full);
        expect(far).toBeGreaterThan(0);
        expect(mid).toBeGreaterThan(far * 2);
        expect(near).toBeGreaterThan(mid * 1.5);
        // Inside `full` it is no worse.
        expect(most(0.5)).toBeCloseTo(near, 9);
        // Never past its most on either axis, and it does get near it.
        expect(near).toBeLessThanOrEqual(T.most * Math.SQRT2 + 1e-9);
        expect(near).toBeGreaterThan(T.most * 0.6);
        expect(T.shares.reduce((sum, share) => sum + share, 0)).toBeCloseTo(1, 9);
    });

    test('IT TREMBLES AND NEVER JUMPS, and it is small: a figure held in the middle of the beam stays held', () => {
        let last = N.tremorOf(1, 0, T);
        let biggest = 0;
        for (let i = 1; i < 1800; i++) {
            const sway = N.tremorOf(1, i / 60, T);
            biggest = Math.max(biggest, Math.hypot(sway.x - last.x, sway.y - last.y));
            last = sway;
        }
        // Quick, as a shaking hand is, and one piece: at its quickest it
        // crosses its own reach in about two frames, never in one.
        expect(biggest).toBeLessThan(T.most * 0.6);
        expect(biggest * 60).toBeLessThan(30 * DEG);
        // A degree or so: a nervous hand, not a lost grip. Much less than
        // the beam is wide.
        expect(T.most).toBeLessThan(1.5 * DEG);
        expect(T.most).toBeLessThan(C.torch.angle * 0.12);
        // It begins when one is nearer than the insects go quiet at.
        expect(T.from).toBeLessThan(C.watch.hush.from);
        expect(T.full).toBeGreaterThan(C.figure.reach);
    });

    /** A dark night with one of them `range` meters ahead, held there. */
    const near = (range, config = C) => {
        const night = nightAtDark('easy', { seed: 5, lesson: false, fuel: 0 });
        night.figures = [{ ...W.createWatcher(0, 0, 1009), state: 'coming', x: 0, z: -range, timer: 99 }];
        return { night, config };
    };
    const ahead = { yaw: 0, pitch: -0.1, act: false, nightfall: false };

    test('THE NIGHT\'S BEAM IS THE SHAKEN ONE: what the rule measures and what is drawn lean together', () => {
        const { night } = near(4);
        let moved = 0;
        for (let i = 0; i < 120; i++) {
            N.stepNight(night, ahead, C, woods);
            const wanted = N.tremorOf(4, night.time, T);
            expect(night.sway).toEqual(wanted);
            // The light state the page reads for the stage carries it.
            expect(N.lightState(night, ahead, C).sway).toBe(night.sway);
            if (Math.hypot(night.sway.x, night.sway.y) > 0) moved += 1;
        }
        expect(moved).toBeGreaterThan(100);
        // And the beam the rule uses points where the sway says.
        const lit = L.lightFrom(N.lightState(night, ahead, C), C);
        const steady = L.lightFrom({ ...N.lightState(night, ahead, C), sway: null }, C);
        const off = Math.acos(Math.min(1, lit.beam.axis.x * steady.beam.axis.x + lit.beam.axis.y * steady.beam.axis.y + lit.beam.axis.z * steady.beam.axis.z));
        expect(off).toBeGreaterThan(0);
        expect(off).toBeLessThanOrEqual(T.most * Math.SQRT2 + 1e-6);
    });

    test('a steady hand for a visitor who asks for less motion, with the tremor off, with nobody close, and before dark', () => {
        const still = near(4);
        for (let i = 0; i < 60; i++) {
            N.stepNight(still.night, { ...ahead, still: true }, C, woods);
            expect(still.night.sway).toEqual({ x: 0, y: 0 });
        }
        const plain = { ...C, play: { ...C.play, tremor: false } };
        const off = near(4);
        for (let i = 0; i < 60; i++) {
            N.stepNight(off.night, ahead, plain, woods);
            expect(off.night.sway).toEqual({ x: 0, y: 0 });
        }
        const far = near(T.from + 2);
        for (let i = 0; i < 60; i++) {
            N.stepNight(far.night, ahead, C, woods);
            expect(far.night.sway).toEqual({ x: 0, y: 0 });
        }
        const dusk = N.createNight(C, 'easy', { seed: 5 });
        dusk.figures = [{ ...W.createWatcher(0, 0, 1009), state: 'coming', x: 0, z: -3, timer: 99 }];
        for (let i = 0; i < 60; i++) {
            N.stepNight(dusk, ahead, C, woods);
            expect(dusk.sway).toEqual({ x: 0, y: 0 });
        }
    });
});
