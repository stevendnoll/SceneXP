// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The night (www/nightmare/js/night.js, PLANNING 9): dusk, the fall of the
 * light, the dark from ten in the evening to six in the morning, and how
 * it ends.
 *
 * What is held here is the ORDER of the opening, because the first minute
 * is judged as a stranger would judge it: the flashlight is on from the
 * first moment, nothing is in the woods until the light has gone, their
 * knock comes before the first of them, and the first of them comes in
 * just outside the picture. And then the SHAPE of the whole night: three
 * acts, each begun by a knock and quicker than the last, an hour said as
 * each turns, a gray sky at the end of it, and one of two endings.
 *
 * AND IT IS A SHORT ONE (2026-12-20, evening). Steve: "it still has a lot
 * of boring parts", "too many lulls in the action", "We need to optimize
 * the game for people with no attention span". Three minutes, three and a
 * half and four, where it was five and six. Dusk is two seconds for
 * everybody, the lesson being given in the dark, and every one of them
 * comes in just outside what the flashlight can burn.
 *
 * NOTHING HERE MEASURES HOW HARD A NIGHT IS. That is judged by playing it.
 * Two things are held instead: the wood's arithmetic, which is a design
 * number (PRD 5.7), and that a visitor who does everything right can see
 * the morning on Easy, which is a promise.
 */
const { NIGHTMARE_CONFIG: FULL } = await import('../www/nightmare/js/config.js');
/**
 * THE FRIGHT HAS ITS OWN FILE (tests/nightmare-scares, 2026-12-20): a
 * flashlight that fails the first time it finds one, one that runs, and the
 * night's set pieces. What is held HERE is the night they are laid over, so
 * here it is played without those, and without their fighting the light
 * (`strain`). (Burning one, one of them having hold of the visitor, and
 * how far the flashlight reaches are rules of every night, and are in.)
 * That a careful visitor still sees the morning WITH all of it on is held
 * there too, by a whole night played once.
 */
const C = Object.freeze({ ...FULL, play: Object.freeze({ ...FULL.play, falter: false, rush: false, pieces: false, strain: false }) });
const N = await import('../www/nightmare/js/night.js');
const W_WOODS = await import('../www/nightmare/js/woods.js');
const { buildWoods } = W_WOODS;
const { HEARD } = await import('../www/nightmare/js/sound.js');
const { wordsKey } = await import('../www/nightmare/js/cues.js');
const W = await import('../www/nightmare/js/watchers.js');
const F = await import('../www/nightmare/js/fire.js');
const L = await import('../www/nightmare/js/light.js');

// A night in which a fed fire holds them, knock or no knock.
const HELD = { ...C, play: { ...C.play, calls: false } };
const woods = buildWoods(C.woods, C.camp);
const EASY = C.levels.easy;
const DEG = Math.PI / 180;

/** A night at the moment the light has gone. */
function nightAtDark(level, options) {
    const night = N.createNight(C, level, options);
    let guard = 0;
    while (night.phase !== 'dark') {
        N.stepNight(night, { yaw: 0, pitch: 1, act: false }, C, woods);
        if (guard++ > 60 * 120) throw new Error('the night never fell');
    }
    return night;
}
const home = { yaw: 0, pitch: 1, act: false };

/** Run a night for `seconds`, collecting `{ time, event }`. */
function run(night, seconds, input = home, config = C) {
    const log = [];
    for (let i = 0; i < Math.round(seconds * 60); i++) {
        for (const event of N.stepNight(night, typeof input === 'function' ? input(night) : input, config, woods)) log.push({ time: night.time, dark: night.darkTime, event });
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
        // none of them is out there.
        expect(night.figures).toHaveLength(EASY.arrivals.length);
        expect(night.figures.every((figure) => figure.state === 'waiting')).toBe(true);
        expect(N.standing(night)).toEqual([]);
        expect(night.brands).toEqual([]);
        expect(night.sway).toEqual({ x: 0, y: 0 });
        expect(N.lightState(night, { yaw: 1, pitch: 0.2 })).toEqual({
            yaw: 1, pitch: 0.2, sway: { x: 0, y: 0 }, torch: true, fuel: C.fuel.start, dip: 0, flare: 0, brands: [], sky: 0, focus: 0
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

    test('DUSK IS SHORT, FOR EVERYBODY: a first night falls when any night does, whatever its visitor has done or been told', () => {
        // It was as long as the lesson needed, up to half a minute, and
        // the lesson could let it fall. A first visitor stood in the last
        // light being told things, with nothing in the woods. The lesson
        // is given in the dark now (lesson.js), and has no say in this.
        for (const lesson of [true, false]) {
            const night = N.createNight(C, 'easy', { seed: 5, lesson });
            run(night, C.dusk.short - 0.1);
            expect(night.phase).toBe('dusk');
            expect(night.dark).toBe(0);
            const log = run(night, 0.2);
            expect(night.phase).toBe('falling');
            expect(log.map((one) => one.event.type)).toEqual(['nightfall']);
        }
        expect(C.dusk.short).toBeLessThanOrEqual(3);
        expect(C.dusk.latest).toBeUndefined();
        // The dark is on inside ten seconds of the page being pressed.
        expect(C.dusk.short + C.dusk.fall).toBeLessThan(10);
    });

    test('NOTHING WALKS IN THE LAST LIGHT: whatever stands in the woods at dusk stands until dark', () => {
        // Stood there by hand, in the open, unlit and with its step due,
        // it stays. (The ones who really are out there at dusk are below.)
        const night = N.createNight(C, 'easy', { seed: 5 });
        const { createWatcher } = W;
        night.figures = [{ ...createWatcher(9, 0, 4001), state: 'coming', x: 0, z: 20, timer: 0 }];
        const log = run(night, C.dusk.short - 0.2);
        expect(night.phase).toBe('dusk');
        expect(log.filter((one) => one.event.type === 'step')).toEqual([]);
        expect([night.figures[0].x, night.figures[0].z, night.figures[0].steps]).toEqual([0, 20, 0]);
        // And while the light is going.
        run(night, 0.3);
        expect(night.phase).toBe('falling');
        expect(run(night, C.dusk.fall - 0.3).filter((one) => one.event.type === 'step')).toEqual([]);
        expect(night.phase).toBe('falling');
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
        // (Half a second after it, 2026-12-20: it was a second and a half,
        // and nobody is kept waiting for the first of them now.)
        expect(arrived.dark).toBeGreaterThan(knock.dark + 0.3);
        expect(arrived.dark).toBeCloseTo(EASY.arrivals[0], 1);
        expect(Math.hypot(knock.event.at[0], knock.event.at[2])).toBeCloseTo(C.first.knock.range, 6);
        expect(log.filter((one) => one.event.type === 'knock')).toHaveLength(1);
        // Nothing walked before it arrived.
        expect(first('step').dark).toBeGreaterThan(arrived.dark);
    });

    test('THE FIRST OF THEM COMES IN JUST OUTSIDE THE PICTURE, to one side of where the visitor is looking, whatever the night', () => {
        // It came from behind until 2026-12-20's evening, which was half a
        // turn of looking for it on a night that now has no seconds to
        // spare. A short turn finds it, and it is not there to be seen
        // before one.
        const B = C.watch.beside;
        const sides = [];
        for (const seed of [1, 2, 3, 5, 8, 13, 21, 34]) {
            for (const yaw of [0, 2.2]) {
                const night = darkNight(seed);
                const log = run(night, EASY.arrivals[0] + 1, { ...home, yaw });
                const arrived = log.find((one) => one.event.type === 'arrived');
                expect(arrived).toBeDefined();
                const [x, , z] = arrived.event.at;
                const off = Math.atan2(Math.sin(Math.atan2(x, -z) - yaw), Math.cos(Math.atan2(x, -z) - yaw));
                expect(Math.abs(off)).toBeGreaterThanOrEqual(B[0] - 1e-9);
                expect(Math.abs(off)).toBeLessThanOrEqual(B[1] + 1e-9);
                sides.push(Math.sign(off));
                // AND JUST OUTSIDE WHAT THE FLASHLIGHT CAN BURN: a step or
                // two and it is something to do.
                expect(Math.hypot(x, z)).toBeGreaterThanOrEqual(C.watch.first[0]);
                expect(Math.hypot(x, z)).toBeLessThanOrEqual(C.watch.first[1]);
            }
        }
        // Not always the same side.
        expect(new Set(sides).size).toBe(2);
        // Outside the picture (half of which is some thirty degrees on the
        // narrowest phone held upright, and more on anything wider), and
        // not as far round as straight to the side.
        expect(B[0]).toBeGreaterThan(35 * DEG);
        expect(B[1]).toBeLessThan(90 * DEG);
        expect(C.watch.first[1]).toBeLessThanOrEqual(C.watch.from[1]);
        // Still well outside the fire's light at its fullest, and well
        // inside what the beam holds.
        expect(C.watch.first[0]).toBeGreaterThan(C.fire.circle.most + 2);
        expect(C.watch.first[1]).toBeLessThan(30);
        // WITH NO VIEW TO GO BY it comes from behind the seat, as it did.
        const blind = W.arrivalFor(W.createWatcher(0, 0, 1009), [], C, woods, W_WOODS.seeded(7), () => 0, () => true);
        expect(Math.abs(Math.atan2(blind.x, blind.z))).toBeLessThanOrEqual(C.watch.rear + 1e-9);
    });

    // Steve, 2026-12-13: "it currently takes too long for the first figure
    // to show up, I'm worried people will quit the game before they even
    // see a figure."
    test('NOBODY WAITS LONG FOR THE FIRST OF THEM: a night has one in the woods inside eight seconds, on every level', () => {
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
            // In the woods eight seconds in, and heard within two more.
            // (Twelve and fifteen until 2026-12-20's evening.)
            expect(arrived).toBeLessThan(8);
            expect(stepped).toBeLessThan(arrived + 2.5);
            expect(stepped).toBeLessThan(10.5);
            // It was dusk, then the fall of night, then no time at all.
            expect(arrived).toBeCloseTo(C.dusk.short + C.dusk.fall + C.levels[level].arrivals[0], 0);
            expect(C.levels[level].arrivals[0]).toBeLessThanOrEqual(3);
        }
    });

    test('AND A FIRST NIGHT IS NO SLOWER: with nobody turning and nobody feeding, the first of them is in the woods at the same moment', () => {
        // (It was up to three quarters of a minute, while the lesson was
        // given at dusk.)
        const arrivedAt = (lesson) => {
            const night = N.createNight(C, 'medium', { seed: 9, lesson });
            for (let guard = 0; guard < 60 * 90; guard++) {
                if (N.stepNight(night, { ...home }, C, woods).some((event) => event.type === 'arrived')) return night.time;
            }
            throw new Error('nobody came');
        };
        expect(arrivedAt(true)).toBeCloseTo(arrivedAt(false), 6);
        expect(arrivedAt(true)).toBeLessThan(8);
    });

    test('left alone in the dark it walks in, a step every second or so, each one an event with its place', () => {
        const night = darkNight(5);
        // (Until the second of them is due: these are the first one's.)
        const log = run(night, EASY.arrivals[1] - 1, () => ({ ...home }));
        const steps = log.filter((one) => one.event.type === 'step');
        expect(steps.length).toBeGreaterThan(5);
        expect(steps.every((one) => one.event.id === 0)).toBe(true);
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
            size: C.watch.kinds.tall.size, away: false,
            // Who it is from one moment to the next (what the glide of its
            // eyes goes by), which carving it is, and how far up a tree
            // (2026-12-23).
            id: night.figures[0].id, make: night.figures[0].make, up: 0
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
        run(night, EASY.arrivals[0] - 0.3);
        expect(N.hushNow(night, C)).toBe(0);
        // THEY THIN A LITTLE THE MOMENT THE FIRST OF THEM IS THERE
        // (2026-12-20): it comes from nearer than it did, just inside
        // where they begin to go quiet. That is a thing to notice.
        run(night, 1);
        expect(N.standing(night)).toHaveLength(1);
        expect(N.hushNow(night, C)).toBeGreaterThan(0);
        expect(N.hushNow(night, C)).toBeLessThan(0.3);
        expect(C.watch.first[1]).toBeLessThanOrEqual(C.watch.hush.from + 1);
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
        const log = run(night, 2.2, { ...aim, act: true });
        // (The night falls meanwhile, and says so: dusk is that short.)
        expect(log.map((one) => one.event.type).filter((type) => type !== 'nightfall')).toEqual(['feeding', 'fed']);
        expect(night.fire.logs).toBe(EASY.logs - 1);
        // Holding the action anywhere else does nothing.
        const idle = run(night, 3, { yaw: 2, pitch: 0, act: true });
        expect(idle).toEqual([]);
    });

    test('AND FROM THE VIEW THE NIGHT OPENS ON, WITHOUT TURNING AT ALL: a hold there is a log', () => {
        // The first thing a visitor is asked to do, done from where they
        // sit. At N3 this view was two degrees outside the cone, the hold
        // did nothing, and no test stood here (Steve, 2026-12-13).
        const night = N.createNight(C, 'easy', { seed: 5 });
        const opening = { yaw: C.qa.home.yaw * DEG, pitch: C.qa.home.pitch * DEG };
        const log = run(night, C.fuel.feed.seconds + 0.2, { ...opening, act: true });
        expect(log.map((one) => one.event.type).filter((type) => type !== 'nightfall')).toEqual(['feeding', 'fed']);
        expect(night.fire.logs).toBe(EASY.logs - 1);
        expect(night.fire.fuel).toBeGreaterThan(C.fuel.start + C.fuel.log - 0.03);
    });
});

describe('THE WHOLE NIGHT: ten in the evening to six in the morning', () => {
    const sky = { yaw: 0, pitch: 1, act: false };

    /** A night with the fire kept full by hand and nobody touching the
     *  light: nothing can come near, so the night's own shape is all
     *  there is to see. Every event, with the dark's clock. */
    function kept(level, seed = 5) {
        // (With nobody's knock drawing the fire down, or a night nobody
        // plays would end early: that is the point of it, held below.)
        const night = nightAtDark(level, { seed, lesson: false });
        const log = [];
        let guard = 0;
        while (night.phase === 'dark') {
            night.fire.fuel = 1;
            for (const event of N.stepNight(night, sky, HELD, woods)) log.push({ dark: night.darkTime, event });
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
        // Three minutes, three and a half, and four (2026-12-20, evening.
        // They were a little over five, and six on the harder nights).
        expect(EASY.dark).toBe(180);
        expect(C.levels.medium.dark).toBe(210);
        expect(C.levels.hard.dark).toBe(240);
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

    test('FIRST LIGHT: the sky grays over the last third of a minute, said once, and nothing is safe until six', () => {
        const A = C.arc;
        const first = easy.of('first-light');
        expect(first).toHaveLength(1);
        expect(first[0].dark).toBeCloseTo(EASY.dark - A.dawn, 1);
        expect(A.dawn).toBe(20);
        // Half way through it the sky is half way there, and the rule of
        // light has not changed: gray is not yet light enough to hold.
        const night = nightAtDark('easy', { seed: 5, lesson: false, from: EASY.dark - A.dawn / 2 });
        run(night, 0.1, sky);
        expect(night.dawn).toBeCloseTo(0.5 + 0.1 / A.dawn, 6);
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
        expect(due).toBeGreaterThanOrEqual(3);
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
    const sky = { yaw: 0, pitch: 1, act: false };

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
            // IT HAD HOLD OF THEM FIRST, and a visitor who does nothing
            // does not shake it off (`scare.grab`, tests/nightmare-scares).
            const grabbed = log.filter((one) => one.event.type === 'grabbed');
            expect(grabbed).toHaveLength(1);
            expect(grabbed[0].event.id).toBe(last.id);
            expect(night.caught).toEqual({ id: last.id, at: last.at, held: true });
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
            N.stepNight(night, { ...sky }, C, woods);
            if (guard++ > 60 * 700) throw new Error('the night never ended');
        }
        expect(night.darkTime).toBeGreaterThan(C.grace.seconds);
    });

    /**
     * A visitor who does everything right, and no more than a person
     * could: turns at the speed a hand turns, feeds the fire when it is
     * low, and otherwise keeps the light on whichever of them is nearest
     * and not already held by the fire, HOLDS THE ACTION ON IT while the
     * ring is there, and presses to shake off one that has hold.
     */
    function careful() {
        const view = { yaw: 0, pitch: -0.14 };
        const aim = F.fireAim(C);
        let tick = 0;
        return (night) => {
            tick += 1;
            if (night.grab) return { yaw: view.yaw, pitch: view.pitch, act: tick % 10 < 5 };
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
                act = Boolean(N.ringed(night));
            }
            const turn = Math.atan2(Math.sin(target.yaw - view.yaw), Math.cos(target.yaw - view.yaw));
            view.yaw += Math.max(-0.06, Math.min(0.06, turn));
            view.pitch += Math.max(-0.04, Math.min(0.04, target.pitch - view.pitch));
            return { yaw: view.yaw, pitch: view.pitch, act };
        };
    }

    test('A VISITOR WHO DOES EVERYTHING RIGHT SEES THE MORNING ON EASY, with wood to spare', () => {
        for (const seed of [13]) {
            const { night, log } = play('easy', seed, careful());
            expect(night.phase).toBe('won');
            expect(night.darkTime).toBe(EASY.dark);
            expect(log.filter((one) => one.event.type === 'caught')).toEqual([]);
            // All of them came, and the fire never went out. (More than
            // once, every one of them: one that is burned is back from
            // the trees in seconds, and this visitor burns them.)
            const arrived = log.filter((one) => one.event.type === 'arrived');
            expect(new Set(arrived.map((one) => one.event.id)).size).toBe(EASY.arrivals.length);
            expect(arrived.length).toBeGreaterThan(EASY.arrivals.length);
            // Each time one came again it had first gone: burned where it
            // stood. (The last few to go had not come again by morning.)
            const left = log.filter((one) => one.event.type === 'burst');
            expect(left.length).toBeGreaterThanOrEqual(arrived.length - EASY.arrivals.length);
            // By the dozen: a night is something to do.
            expect(left.length).toBeGreaterThan(12);
            // NOT ONE OF THEM GOT A HAND ON THIS VISITOR.
            expect(log.filter((one) => one.event.type === 'grabbed')).toEqual([]);
            expect(night.grabs).toBe(0);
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

    test('a harder night is longer, has less wood for what it burns, a faster fire, more of them, and quicker', () => {
        const [easy, medium, hard] = ['easy', 'medium', 'hard'].map((level) => C.levels[level]);
        const ratio = (level) => N.woodOf(level, C).ratio;
        expect(ratio('medium')).toBeLessThan(ratio('easy'));
        expect(ratio('hard')).toBeLessThan(ratio('medium'));
        for (const [gentler, harder] of [[easy, medium], [medium, hard]]) {
            // (No more logs, and a longer night to burn them through. Hard
            // had fewer than Medium while the two were as long as each
            // other: 2026-12-20's evening made it the longer.)
            expect(harder.logs).toBeLessThanOrEqual(gentler.logs);
            expect(harder.dark).toBeGreaterThan(gentler.dark);
            expect(harder.pack).toBeGreaterThan(gentler.pack);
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
        // fire cracking, and a stick thrown and landing, which is thrown
        // where the visitor is looking.
        // (And a flare dying, which is the red light leaving everything.)
        const DRAWN = ['held', 'pop', 'thrown', 'landed', 'flare-out'];
        // And what is written for the eye where it may be out of sight: a
        // stick going out is a notice (main.js, tests/nightmare-main).
        // (And, 2026-12-20, one found close and one going up in flames.
        // Both are in the light when they sound, and each is SAID as well,
        // for a visitor who cannot hear what the sound was.)
        const NOTICED = { spent: C.words.status.spent, found: C.words.status.found, burst: C.words.status.burst };
        for (const words of Object.values(NOTICED)) expect(words.length).toBeGreaterThan(10);
        for (const type of Object.keys(HEARD)) {
            const captioned = wordsKey(type, 10, C.cues, type === 'alarm' ? { type, kind: 'owl' } : null) !== null;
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
        expect(night.figures.every((figure) => figure.kind === 'tall' && figure.size === C.watch.kinds.tall.size)).toBe(true);
        expect(night.figures.map((figure) => figure.at)).toEqual(C.levels.hard.arrivals);
        const kinds = N.createNight(C, 'hard', { seed: 5 });
        expect(night.figures.map((figure) => figure.seed)).toEqual(kinds.figures.map((figure) => figure.seed));
    });

    test('NO TWO ALIKE (2026-12-23, `figure.makes`): each of a night\'s own is the next carving in turn, the first of them the whole one, and a night without it has only that', () => {
        const makes = C.figure.makes;
        for (const level of ['easy', 'medium', 'hard']) {
            const night = N.createNight(C, level, { seed: 5 });
            expect(night.figures.map((figure) => figure.make)).toEqual(night.figures.map((figure, i) => makes[i % makes.length]));
            expect(night.figures[0].make).toBe('whole');
            // Everything a level has out at once is a different thing, as
            // far as there are different things.
            expect(new Set(night.figures.slice(0, makes.length).map((figure) => figure.make)).size).toBe(Math.min(makes.length, night.figures.length));
            // What it is is not drawn for: the same night, with and without.
            const plain = N.createNight({ ...C, play: { ...C.play, makes: false } }, level, { seed: 5 });
            expect(plain.figures.every((figure) => figure.make === 'whole')).toBe(true);
            expect(plain.figures.map((figure) => [figure.seed, figure.at, figure.kind])).toEqual(night.figures.map((figure) => [figure.seed, figure.at, figure.kind]));
        }
        expect(N.makeFor(0, C)).toBe('whole');
        expect(N.makeFor(makes.length + 2, C)).toBe(makes[2]);
        expect(N.makeFor(3, { ...C, play: { ...C.play, makes: false } })).toBe('whole');
        expect(N.makeFor(3, { ...C, figure: { ...C.figure, makes: [] } })).toBe('whole');
        expect(N.makeFor(3, { figure: C.figure })).toBe('whole');
    });

    test('WHAT THE VIEW IS GIVEN of each of them: who it is, which carving, how far up a tree, and whether a light has it', () => {
        const night = nightAtDark('easy', { seed: 5 });
        run(night, 20);
        const out = night.figures.filter((figure) => figure.state !== 'waiting');
        expect(out.length).toBeGreaterThan(1);
        out[0].held = true;
        out[1].held = false;
        out[1].up = 2;
        const shown = N.standing(night);
        expect(shown.map((one) => one.id)).toEqual(out.map((figure) => figure.id));
        expect(shown.map((one) => one.make)).toEqual(out.map((figure) => figure.make));
        expect(shown[0].up).toBe(0);
        expect(shown[1].up).toBe(2);
        // In the same order, so the view can ask of the same one.
        expect(N.heldNow(night)).toEqual(out.map((figure) => Boolean(figure.held)));
        expect(N.heldNow(night).slice(0, 2)).toEqual([true, false]);
        expect(N.heldNow(night)).toHaveLength(shown.length);
    });

    test('A NIGHT TELLS ITS FIGURES WHETHER THEY MAY POINT, CRAWL AND CLIMB (`play`): with all three off nobody ever does, and with them on the second of a night is one that crawls', () => {
        const strange = /^(point|crawl|cling)/;
        const played = (config) => {
            const night = N.createNight(config, 'easy', { seed: 5 });
            const seen = { crawler: 0, climber: 0, poses: new Set() };
            for (let i = 0; i < 60 * 70; i++) {
                N.stepNight(night, { yaw: (i / 400) % (2 * Math.PI), pitch: 0.6, act: false }, config, woods);
                night.fire.fuel = 0.5;
                for (const figure of night.figures) {
                    if (figure.state === 'waiting') continue;
                    seen.crawler += figure.crawler ? 1 : 0;
                    seen.climber += figure.climber ? 1 : 0;
                    seen.poses.add(figure.pose);
                }
            }
            return seen;
        };
        const off = played({ ...C, play: { ...C.play, point: false, crawl: false, climb: false } });
        expect(off.crawler).toBe(0);
        expect(off.climber).toBe(0);
        expect([...off.poses].filter((pose) => strange.test(pose))).toEqual([]);
        const on = played(C);
        expect(on.crawler).toBeGreaterThan(0);
        expect([...on.poses].some((pose) => /^crawl/.test(pose))).toBe(true);
        // Either way they are found as the new bands have them.
        for (const seen of [off, on]) expect([...seen.poses]).toEqual(expect.arrayContaining(['back']));
    });

    test('a night begun part way through has them a little apart, as before', () => {
        const night = N.createNight(C, 'easy', { seed: 5, from: 120 });
        const due = night.figures.map((figure) => figure.at);
        for (let i = 1; i < due.length; i++) expect(due[i]).toBeGreaterThanOrEqual(due[i - 1] + 0.5 - 1e-9);
        expect(due[0]).toBeGreaterThanOrEqual(120);
        expect(due[due.length - 1]).toBeLessThan(120 + due.length);
    });
});

describe('NOBODY IS OUT THERE UNTIL THE DARK (Steve, 2026-12-19)', () => {
    // From 2026-12-13 the first four tall ones stood among the trees from
    // dusk, as posts, and did nothing when lit: "visible - but
    // non-interactable (shining the flashlight at them doesn't do
    // anything) - as soon as the game starts". What is held here is that
    // the first a visitor sees of any of them is one the light stops.
    const inWoods = (night) => night.figures.filter((figure) => figure.state !== 'waiting');

    test('a night begins with every one of them waiting, on every level, and nobody to draw', () => {
        for (const level of Object.keys(C.levels)) {
            for (const seed of [1, 5, 13, 34, 89]) {
                const night = N.createNight(C, level, { seed });
                expect(night.figures).toHaveLength(C.levels[level].arrivals.length);
                expect(inWoods(night)).toEqual([]);
                expect(N.standing(night)).toEqual([]);
                expect(N.glints(night)).toEqual([]);
            }
        }
    });

    test('NOT ONE OF THEM IS IN THE WOODS IN THE LAST LIGHT, or while it goes, whatever the visitor does', () => {
        const night = N.createNight(C, 'easy', { seed: 5 });
        let yaw = 0;
        const sweep = () => { yaw += 0.03; return { yaw, pitch: 0, act: false }; };
        const log = run(night, C.dusk.short - 0.1, sweep);
        expect(night.phase).toBe('dusk');
        expect(inWoods(night)).toEqual([]);
        run(night, 0.2, { ...home });
        const falling = run(night, C.dusk.fall - 0.5, sweep);
        expect(night.phase).toBe('falling');
        expect(inWoods(night)).toEqual([]);
        // Nothing of theirs was heard, either.
        for (const one of [...log, ...falling]) expect(['step', 'arrived', 'held', 'breath', 'call']).not.toContain(one.event.type);
    });

    test('EACH IS UNDER THE RULE FROM ITS FIRST MOMENT: it comes at its hour, coming, far out and in the dark', () => {
        for (const seed of [5, 13, 34]) {
            const night = N.createNight(HELD, 'easy', { seed, lesson: false });
            const arrived = [];
            let firstStep = null;
            // A visitor looking up at the sky, a fire kept full, and long
            // enough for the fourth of them to be due. (And no knock to
            // bring that fire down, or with nobody watching one of them is
            // at the seat before the fourth is due.)
            const due = EASY.arrivals[3];
            let guard = 0;
            while (night.phase !== 'dark' || night.darkTime < due + 3) {
                night.fire.fuel = 1;
                const view = { ...home };
                for (const event of N.stepNight(night, view, HELD, woods)) {
                    if (event.type === 'step' && firstStep === null) firstStep = event;
                    if (event.type !== 'arrived') continue;
                    const figure = night.figures.find((one) => one.id === event.id);
                    arrived.push({ id: event.id, dark: night.darkTime, state: figure.state, range: W.rangeOf(figure), lit: L.figureLight(figure, N.lightState(night, view, C), C, woods) });
                }
                if (guard++ > 60 * 400) throw new Error('they never came');
            }
            expect(arrived.map((one) => one.id)).toEqual([0, 1, 2, 3]);
            arrived.forEach((one, i) => {
                // On time, and from that moment one the light can stop.
                expect(one.dark).toBeGreaterThanOrEqual(EASY.arrivals[i]);
                expect(one.dark).toBeLessThan(EASY.arrivals[i] + 1);
                expect(one.state).toBe('coming');
                expect(L.held(one.lit, C)).toBe(false);
                // The first from nearer, and every one after from far out:
                // none of them is put down where it can already be seen.
                // (One that stands off and knocks begins where it will
                // stand, since it comes no closer: `watch.caller.from`.)
                const knocks = EASY.cast[i] === 'caller';
                const band = i === 0 ? C.watch.first : (knocks ? C.watch.caller.from : C.watch.from);
                if (knocks) expect(band[0]).toBeGreaterThan(C.fire.circle.most + 5);
                expect(one.range).toBeGreaterThanOrEqual(band[0] - 1e-9);
                expect(one.range).toBeLessThanOrEqual(band[1] + 1e-9);
            });
            // The first of them is the first to move.
            expect(firstStep.id).toBe(0);
        }
    });
});

describe('BURNING ONE, IN A NIGHT: the ring on it, its eyes, and who may do it', () => {
    /** A dark night with the first of them arrived and found: the view on
     *  it. It is stood `range` meters off, on the line it came by: INSIDE
     *  WHAT THE FLASHLIGHT CAN BURN unless a test says where (config
     *  `watch.stare.reach`), and still well out in the dark. */
    function found(config = C, options = {}, range = 8) {
        const night = N.createNight(config, 'easy', { seed: 5, lesson: false, ...options });
        let guard = 0;
        while (!night.figures.some((figure) => figure.state === 'coming')) {
            night.fire.fuel = 1;
            N.stepNight(night, { ...home }, config, woods);
            if (guard++ > 60 * 120) throw new Error('nobody came');
        }
        const figure = night.figures.find((one) => one.state === 'coming');
        if (range) {
            const by = range / W.rangeOf(figure);
            figure.x *= by;
            figure.z *= by;
        }
        const view = { yaw: Math.atan2(figure.x, -figure.z), pitch: 0.02, act: false };
        return { night, figure, view };
    }
    const own = (log, figure, type) => log.filter((one) => one.event.type === type && one.event.id === figure.id);

    test('TOO FAR OFF, THE FLASHLIGHT ONLY HOLDS IT (config `watch.stare.reach`, 2026-12-20): it has to be let come closer, which is the frightening part', () => {
        // Where it arrives: just outside it.
        const { night, figure, view } = found(C, {}, 0);
        expect(W.rangeOf(figure)).toBeGreaterThan(C.watch.stare.reach);
        // The light on it and the action held, for as long as it would
        // take to burn two of them.
        const log = run(night, 6, { ...view, act: true });
        // Held, the whole time, and not worn down at all.
        expect(own(log, figure, 'held')).toHaveLength(1);
        expect(own(log, figure, 'step')).toEqual([]);
        expect(log.filter((one) => one.event.type === 'burst')).toEqual([]);
        expect(figure).toMatchObject({ state: 'coming', will: 1, held: true, far: true, reached: false });
        // No ring on it, its eyes as bright as they were, and the night
        // says that it is one too far off, for the page to say so once.
        expect(N.staredNow(night)).toBeNull();
        expect(N.ringed(night)).toBeNull();
        expect(N.farNow(night)).toBe(true);
        // Let go, it comes on, and inside the reach it is burned like any.
        run(night, 0.2);
        expect(N.farNow(night)).toBe(false);
        const by = (C.watch.stare.reach - 0.5) / W.rangeOf(figure);
        figure.x *= by;
        figure.z *= by;
        const near = { ...view, yaw: Math.atan2(figure.x, -figure.z), act: true };
        run(night, 0.5, near);
        expect(N.staredNow(night)).toBe(figure);
        expect(N.farNow(night)).toBe(false);
        expect(figure.will).toBeLessThan(1);
        // The reach is past where the fire holds them and a step short of
        // where they come from, or it would be no rule at all.
        expect(C.watch.stare.reach).toBeGreaterThan(C.fire.circle.most + 2);
        expect(C.watch.stare.reach).toBeLessThan(C.watch.first[0]);
        expect(C.watch.first[0] - C.watch.stare.reach).toBeLessThanOrEqual(C.watch.step);
    });

    test('AT THE EDGE OF THE BEAM IT IS HELD AND NOT OFFERED: a hold draws the beam in, so one is burned only where the drawn-in beam will still have it', () => {
        // Found in a still (scripts/nightmare-preview.mjs `burn`) and then
        // measured: the wide beam holds one that is up to eleven degrees
        // to its side, and drawn in, seven. In between, one was offered,
        // held on, LEFT IN THE DARK by the beam that was to burn it, and
        // offered again as the beam opened: a ring and a beam that pulsed.
        const T = C.torch;
        const { night, figure, view } = found(C, {}, 7);
        const edge = { ...view, yaw: view.yaw + 9 * DEG };
        expect(9 * DEG).toBeLessThan(T.angle);
        expect(9 * DEG).toBeGreaterThan(T.angle * T.focus.angle);
        // The wide beam has it: it is stopped, and it stays stopped.
        const log = run(night, 3, { ...edge, act: true });
        expect(figure).toMatchObject({ state: 'coming', held: true, beamed: true, will: 1, reached: false, far: false });
        expect(own(log, figure, 'step')).toEqual([]);
        // Nothing is offered, nothing is burned, and THE BEAM NEVER MOVED.
        expect(N.ringed(night)).toBeNull();
        expect(night.hold).toBe(null);
        expect(night.focus).toBe(0);
        expect(log.filter((one) => one.event.type === 'burst')).toEqual([]);
        // The light put on it, it is offered, and a hold on it holds: the
        // beam goes all the way in and stays there until it has gone up.
        const on = { ...view, yaw: view.yaw + 4 * DEG };
        run(night, 0.1, on);
        expect(N.ringed(night)).toEqual({ figure, held: false });
        let most = 0;
        let fell = 0;
        let lost = 0;
        let burned = false;
        for (let i = 0; i < 60 * 6 && !burned; i++) {
            const was = night.focus;
            const events = N.stepNight(night, { ...on, act: true }, C, woods);
            burned = events.some((event) => event.type === 'burst' && event.id === figure.id);
            if (burned) break;
            // IT ONLY EVER DRAWS IN, and the ring on it is never let go.
            if (night.focus < was) fell += 1;
            most = Math.max(most, night.focus);
            if (i > 2 && (!N.ringed(night) || !N.ringed(night).held)) lost += 1;
        }
        expect(burned).toBe(true);
        expect(most).toBeGreaterThan(0.95);
        expect(fell).toBe(0);
        expect(lost).toBe(0);
    });

    test('HELD ON IT, THE FLASHLIGHT BURNS IT, and the night says which one, and how far along', () => {
        const { night, figure, view } = found();
        expect(N.staredNow(night)).toBeNull();
        // (Before the flashlight is on it, its eyes have what little of
        // the fire's light gets that far: it comes from nearer now.)
        expect(N.glints(night)).toEqual([figure.shine]);
        expect(figure.shine).toBeLessThan(1);
        // THE LIGHT ALONE: it is held, a ring is on it that says a hold
        // would burn it, and nothing is worn down.
        let log = run(night, 0.5, view);
        expect(log.map((one) => one.event.type)).toContain('held');
        expect(N.staredNow(night)).toBeNull();
        expect(N.burnable(night)).toBe(figure);
        expect(N.ringed(night)).toEqual({ figure, held: false });
        expect(figure.will).toBe(1);
        // THE ACTION HELD ON IT: it burns.
        const burning = { ...view, act: true };
        log = run(night, 0.5, burning);
        expect(N.staredNow(night)).toBe(figure);
        expect(N.ringed(night)).toEqual({ figure, held: true });
        expect(figure.will).toBeLessThan(1);
        expect(figure.will).toBeGreaterThan(0.3);
        // Its eyes catch the light by as much as it has left.
        expect(N.glints(night)).toEqual([figure.will]);
        // Kept up, it goes up: in seconds, where it stands.
        const at = [figure.x, figure.z];
        const rest = run(night, 4, burning);
        const burst = own(rest, figure, 'burst');
        expect(burst).toHaveLength(1);
        expect(burst[0].event).toMatchObject({ by: 'light', kind: 'tall', size: figure.size, seed: figure.seed });
        expect([burst[0].event.at[0], burst[0].event.at[2]]).toEqual(at);
        expect(own(rest, figure, 'step')).toEqual([]);
        // Gone, it is not one of those standing in the woods, there is no
        // ring, and no eyes.
        expect(figure.state).toBe('waiting');
        expect(N.staredNow(night)).toBeNull();
        expect(N.ringed(night)).toBeNull();
        expect(N.standing(night).some((one) => one.seed === figure.seed)).toBe(false);
        expect(N.glints(night)).toHaveLength(N.standing(night).length);
        // And it is on its way back already.
        // (In the rule's few seconds, the woods being empty without it:
        // `watch.lull`. Never longer than its own rest.)
        const R = C.watch.stare.rest;
        expect(figure.at - burst[0].dark).toBeGreaterThanOrEqual(C.watch.lull.seconds - 0.05);
        expect(figure.at - burst[0].dark).toBeLessThanOrEqual(R[1] + 1e-9);
        const again = run(night, R[1] + 1, { ...home });
        expect(own(again, figure, 'arrived')).toHaveLength(1);
        expect(figure).toMatchObject({ state: 'coming', will: 1 });
    });

    test('THE FIRE ALONE WEARS NOTHING DOWN: one standing at the edge of its light all night has all its will', () => {
        // (No knock to bring the fire down: with one, and nobody looking,
        // it is at the seat inside two minutes, which is its own test.)
        const { night, figure } = found(HELD, {}, 0);
        // A full fire, a visitor looking at the sky, two minutes.
        run(night, 120, (now) => { now.fire.fuel = 1; return { ...home }; }, HELD);
        expect(figure.state).toBe('coming');
        expect(figure.will).toBe(1);
        expect(N.staredNow(night)).toBeNull();
    });

    test('not with burning off (`play.stare`), and the page has no say in it: the lesson holds nothing back', () => {
        const plain = { ...C, play: { ...C.play, stare: false } };
        const off = found(plain);
        for (let i = 0; i < 60 * 6; i++) N.stepNight(off.night, { ...off.view, act: true }, plain, woods);
        expect(off.figure).toMatchObject({ state: 'coming', will: 1, held: true, reached: false });
        expect(N.staredNow(off.night)).toBeNull();
        expect(N.burnable(off.night)).toBeNull();
        expect(off.night.hold).toBeNull();
        // (The flashlight wore nothing down until the lesson's line for it
        // had been said, which the page handed in as `stare`. A first
        // night's first figure could not be touched for most of a minute.
        // The night does not read it now.)
        const early = found(C, { lesson: true });
        const log = run(early.night, 4, { ...early.view, act: true, stare: false });
        expect(own(log, early.figure, 'burst')).toHaveLength(1);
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
    const ahead = { yaw: 0, pitch: -0.1, act: false };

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

describe('THE WOODS ARE NEVER EMPTY FOR LONG, in a night (config `watch.lull`, Steve, 2026-12-20)', () => {
    // "On medium difficulty there's too much of a lull between the first
    // figure and the next group. By 11:00pm on the game clock I had only
    // seen one figure." Eleven was 47 seconds into a Medium dark then.
    const OFF = { ...C, play: { ...C.play, lull: false } };
    /** A night whose first is burned as soon as it comes INSIDE WHAT THE
     *  FLASHLIGHT CAN BURN, and then nothing is done: the dark second it
     *  went up at, and the second the next of them arrived at, whoever
     *  that was. */
    function afterTheFirst(config, level) {
        const night = N.createNight(config, level, { seed: 5, lesson: false });
        let burst = null;
        for (let guard = 0; guard < 60 * 200; guard++) {
            night.fire.fuel = 1;
            const first = burst === null && night.figures.find((figure) => figure.id === 0 && figure.state === 'coming' && W.rangeOf(figure) <= config.watch.stare.reach);
            const view = first ? { yaw: Math.atan2(first.x, -first.z), pitch: 0.02, act: true } : { ...home };
            for (const event of N.stepNight(night, view, config, woods)) {
                if (event.type === 'burst' && burst === null) burst = night.darkTime;
                else if (event.type === 'arrived' && burst !== null) return { burst, next: night.darkTime };
            }
        }
        throw new Error('nobody came after the first');
    }

    test('the hour Steve named: eleven is 26 seconds into a Medium dark now, and the second of them is due well before it', () => {
        const hour = C.levels.medium.dark / 8;
        expect(hour).toBeCloseTo(26.25, 2);
        // (The second was not due until after that hour, and the rule was
        // what brought it sooner. From 2026-12-20's evening the night's own
        // hours have it there, and the rule is for the seconds between.)
        expect(C.levels.medium.arrivals[1]).toBeLessThan(hour * 0.6);
        expect(C.levels.medium.arrivals.slice(0, 3)).toEqual([1.5, 14, 40]);
        expect(C.levels.medium.arrivals).toHaveLength(6);
        expect(C.levels.easy.arrivals.slice(0, 3)).toEqual([1.5, 16, 60]);
        expect(C.levels.hard.arrivals).toHaveLength(7);
    });

    test('WITH THE FIRST BURNED, THE WOODS ARE EMPTY FOR A FEW SECONDS AND NO MORE, on every level: and without the rule, for as long as its rest', () => {
        const U = C.watch.lull;
        const R = C.watch.stare.rest;
        expect(U.seconds).toBeLessThan(R[0]);
        expect(U.seconds).toBeLessThanOrEqual(4);
        for (const level of ['easy', 'medium', 'hard']) {
            const due = C.levels[level].arrivals[1];
            const { burst, next } = afterTheFirst(C, level);
            // Its walk in to where the light can burn it, and the hold.
            expect(burst).toBeLessThan(due);
            // Whoever is due soonest is due in the rule's few seconds: the
            // second of the night if its hour is sooner still.
            expect(next - burst).toBeLessThanOrEqual(Math.min(U.seconds, Math.max(0, due - burst)) + 0.1);
            const late = afterTheFirst(OFF, level);
            expect(late.burst).toBe(burst);
            // Left to itself, nobody comes until the second's hour or the
            // first's own return, whichever is sooner.
            expect(late.next - late.burst).toBeGreaterThanOrEqual(Math.min(R[0], due - late.burst) - 0.1);
        }
        // On Easy the second is not due for a while, so the two differ.
        const easy = afterTheFirst(C, 'easy');
        expect(C.levels.easy.arrivals[1] - easy.burst).toBeGreaterThan(R[0]);
        expect(afterTheFirst(OFF, 'easy').next).toBeGreaterThan(easy.next + 0.5);
    });

    test('LEFT ALONE, THE NIGHT IS ON ITS OWN HOURS: with the first of them still coming, the second is not hurried', () => {
        const night = N.createNight(C, 'medium', { seed: 5, lesson: false });
        const at = [];
        // The fire kept high and the light kept off them: the first comes
        // to the edge of the fire's light and stands there, coming.
        for (let i = 0; i < 60 * 70 && at.length < 2; i++) {
            night.fire.fuel = 1;
            for (const event of N.stepNight(night, { ...home }, C, woods)) if (event.type === 'arrived') at.push(night.darkTime);
        }
        expect(at).toHaveLength(2);
        expect(at[1]).toBeGreaterThanOrEqual(C.levels.medium.arrivals[1]);
        expect(at[1]).toBeLessThan(C.levels.medium.arrivals[1] + 1);
    });
});

// ---- N5: the flare, the gust and the stroke ---------------------------------------

describe('A FLARE (PRD 5.5): everything is held, and then everything goes', () => {
    const CALM = { ...C, play: { ...C.play, storm: false, calls: false } };
    const up = { yaw: 0, pitch: 1.2, act: false };
    /** A dark night with figures standing where they are put, all awake and
     *  ready to step, and nobody else coming. */
    function withFigures(places, { config = CALM, level = 'medium' } = {}) {
        const night = N.createNight(config, level, { seed: 5, lesson: false, from: 40 });
        for (let i = 0; night.phase !== 'dark' && i < 60 * 60; i++) N.stepNight(night, up, config, woods);
        night.figures = places.map(([range, degrees, extra = {}], i) => ({
            ...W.createWatcher(i, 0, 1), state: 'coming', timer: 0, nerve: 0, breathAt: 1e9,
            x: Math.sin(degrees * DEG) * range, z: -Math.cos(degrees * DEG) * range, ...extra
        }));
        night.fire.fuel = 0.1;
        return night;
    }
    const ranges = (night) => night.figures.map((figure) => W.rangeOf(figure));
    const step = (night, seconds, input = up, config = CALM) => {
        const events = [];
        for (let i = 0; i < Math.round(seconds * 60); i++) {
            night.fire.fuel = 0.1;
            for (const event of N.stepNight(night, input, config, woods)) events.push({ ...event, time: night.time });
        }
        return events;
    };
    const RING = [[8, 170], [12, -100], [20, 60], [33, 140]];

    test('it costs one, it says how many it shows, and everything inside the tree line and past it is HELD BY THE LIGHT', () => {
        const night = withFigures(RING);
        const had = night.flares;
        expect(had).toBe(C.levels.medium.flares);
        expect(N.lightFlare(night, CALM)).toEqual([{ type: 'flare-lit', left: had - 1, seen: 4 }]);
        expect(night.flares).toBe(had - 1);
        // Half a second to come up, and from then on nobody moves.
        step(night, C.flare.light);
        const where = ranges(night);
        expect(N.flareNow(night, C)).toBe(1);
        const events = step(night, C.flare.burn - 0.2);
        expect(ranges(night)).toEqual(where);
        expect(events.filter((event) => event.type === 'step')).toEqual([]);
        for (const figure of night.figures) {
            expect(figure.held).toBe(true);
            // And it is the rule's own light that does it.
            expect(L.figureLight(figure, N.lightState(night, up, C), C, woods)).toBeGreaterThanOrEqual(C.light.hold);
            expect(W.rangeOf(figure)).toBeLessThan(C.flare.reach);
        }
        // Pressed again while it burns, nothing is lost and nothing said.
        expect(N.lightFlare(night, CALM)).toEqual([]);
        expect(night.flares).toBe(had - 1);
    });

    test('THEN ALL OF THEM ARE DRIVEN BACK, in the dark, quickly, and heard going. None comes a step nearer', () => {
        const night = withFigures(RING);
        const from = ranges(night);
        N.lightFlare(night, CALM);
        step(night, C.flare.light + C.flare.burn - 0.1);
        const at = ranges(night);
        const events = step(night, 8);
        expect(events.filter((event) => event.type === 'driven')).toEqual([expect.objectContaining({ count: 4 })]);
        expect(events.filter((event) => event.type === 'flare-out')).toHaveLength(1);
        expect(night.flare).toBe(null);
        night.figures.forEach((figure, i) => {
            const steps = events.filter((event) => event.type === 'step' && event.id === i);
            // Either gone already, or well on its way: and every step it
            // took was a step away.
            expect(figure.state === 'waiting' || W.rangeOf(figure) > at[i] + 2).toBe(true);
            for (const one of steps) {
                expect(one.away).toBe(true);
                expect(Math.hypot(one.at[0], one.at[2])).toBeGreaterThan(at[i] - 1e-9);
            }
            expect(at[i]).toBeLessThanOrEqual(from[i] + 1e-9);
        });
        // Twice the pace of one coming on, or better.
        const near = events.filter((event) => event.type === 'step' && event.id === 0).map((event) => event.time);
        expect(near.length).toBeGreaterThan(8);
        expect((near[near.length - 1] - near[0]) / (near.length - 1)).toBeLessThan(0.5);
        for (const event of events.filter((one) => one.type === 'turned')) expect(event.driven).toBe(true);
    });

    test('THE QUIET A FLARE BUYS IS KEPT (config `watch.lull`, 2026-12-20): nobody is brought on early into woods a flare has just emptied', () => {
        const U = C.watch.lull;
        /** A night with one of them near the trees, and one more that is
         *  not due for a long while. */
        const begin = () => {
            const night = withFigures([[26, 170]]);
            const late = { ...W.createWatcher(1, night.darkTime + 200, 2) };
            night.figures.push(late);
            return { night, late, due: late.at };
        };
        /** Whoever has gone back to the trees stays there, so the woods
         *  stay empty and only the late one is in question. */
        const keepOut = (night) => {
            for (const figure of night.figures) if (figure.id === 0 && figure.state === 'waiting') figure.at = night.darkTime + 500;
        };
        const { night, late, due } = begin();
        N.lightFlare(night, CALM);
        let died = null;
        for (let i = 0; i < 60 * 20 && died === null; i++) {
            if (step(night, 1 / 60).some((event) => event.type === 'flare-out')) died = night.darkTime;
        }
        expect(died).not.toBe(null);
        expect(night.calmTill).toBeCloseTo(died + U.flare, 6);
        // All through the quiet the late one keeps its hour, with nobody
        // coming at all for most of it.
        let empty = 0;
        while (night.darkTime < night.calmTill - 0.1) {
            step(night, 1 / 60);
            keepOut(night);
            if (!night.figures.some((figure) => figure.state === 'coming')) empty += 1;
            expect(late).toMatchObject({ state: 'waiting', at: due });
        }
        expect(empty / 60).toBeGreaterThan(U.flare * 0.6);
        // And then the rule has it again: a few seconds from the quiet's end.
        step(night, 0.2);
        expect(late.at).toBeLessThan(due - 100);
        expect(late.at - night.calmTill).toBeGreaterThanOrEqual(U.seconds - 1e-6);
        expect(late.at - night.calmTill).toBeLessThan(U.seconds + 0.05);
        // WITHOUT A FLARE the same woods have the late one at once.
        const plain = begin();
        plain.night.figures[0].state = 'going';
        step(plain.night, 1 / 60);
        expect(plain.late.at).toBeLessThan(plain.night.darkTime + U.seconds + 1e-6);
        // And a quiet is longer than the rule's wait by a good deal, and
        // no longer than a flare burns and the walk back.
        expect(U.flare).toBeGreaterThanOrEqual(U.seconds * 3);
        expect(U.flare).toBeLessThanOrEqual(30);
    });

    test('NOT ONE STEP IS TAKEN TOWARD THE SEAT WHILE IT DIES, by however quick a one, however far out', () => {
        // The light leaves the far ones first, up to half a second before
        // it has gone, and one with no nerve to wait out is ready at once.
        const night = withFigures([[8, 170], [30, 60], [42, 140]]);
        N.lightFlare(night, CALM);
        step(night, C.flare.light + C.flare.burn - 0.1);
        const at = ranges(night);
        for (const figure of night.figures) Object.assign(figure, { nerve: 0, timer: 0 });
        let released = 0;
        for (let i = 0; i < 60 * (C.flare.fade + 0.1); i++) {
            for (const event of step(night, 1 / 60)) {
                if (event.type === 'released' && night.flare) released += 1;
                if (event.type === 'step') expect(event.away).toBe(true);
            }
        }
        // (It was tried: some were in the dark with it still dying.)
        expect(released).toBeGreaterThan(0);
        night.figures.forEach((figure, i) => {
            if (figure.state !== 'waiting') expect(W.rangeOf(figure)).toBeGreaterThanOrEqual(at[i] - 1e-9);
        });
    });

    test('NOTHING MOVES IN THE LIGHT, NO EXCEPTIONS: one the flashlight has stays where it is until it is let go, and goes then', () => {
        // (It stands past what the flashlight can break, so the light on
        // it holds it and does no more: see the test after this one.)
        const out = C.watch.stare.reach + 1;
        const night = withFigures([[out, 20], [9, 200]]);
        const onIt = { ...up, yaw: 20 * DEG, pitch: 0.02 };
        N.lightFlare(night, CALM);
        step(night, C.flare.light + C.flare.burn + C.flare.fade + 3, onIt);
        expect(night.flare).toBe(null);
        const [kept, gone] = night.figures;
        expect(kept.state).toBe('going');
        expect(W.rangeOf(kept)).toBeCloseTo(out, 9);
        expect(kept.held).toBe(true);
        expect(gone.state === 'waiting' || W.rangeOf(gone) > 11).toBe(true);
        step(night, 3, up);
        expect(W.rangeOf(kept)).toBeGreaterThan(out + 1);
    });

    test('BURNED UNDER A FLARE, IT GOES UP AS IT DOES ANYWHERE (2026-12-20): there, and then not, and not a step of it', () => {
        const night = withFigures([[9, 20], [9, 200]]);
        const onIt = { ...up, yaw: 20 * DEG, pitch: 0.02, act: true };
        N.lightFlare(night, CALM);
        const events = step(night, C.flare.light + C.flare.burn * 0.8, onIt);
        expect(night.flare).not.toBe(null);
        const [burnt, other] = night.figures;
        expect(events.filter((event) => event.type === 'burst').map((event) => event.id)).toEqual([0]);
        // It did not move: it was there, and then it was not.
        expect(events.filter((event) => event.type === 'step' && event.id === 0)).toEqual([]);
        expect(burnt.state).toBe('waiting');
        // The one the flashlight was never on is held, and goes with the flare.
        expect(other).toMatchObject({ state: 'coming', held: true, will: 1 });
        // WITHOUT THE HOLD it is as the other is: lit, held, and whole.
        const plain = withFigures([[9, 20]]);
        N.lightFlare(plain, CALM);
        const was = step(plain, C.flare.light + C.flare.burn * 0.8, { ...onIt, act: false });
        expect(was.filter((event) => event.type === 'burst')).toEqual([]);
        expect(plain.figures[0]).toMatchObject({ state: 'coming', held: true, will: 1 });
        expect(W.rangeOf(plain.figures[0])).toBeCloseTo(9, 9);
    });

    test('one driven back stays away a while and then comes again, as itself', () => {
        const night = withFigures([[7, 170]]);
        N.lightFlare(night, CALM);
        step(night, C.flare.light + C.flare.burn + C.flare.fade);
        let away = 0;
        while (night.figures[0].state !== 'waiting' && away < 60) { step(night, 0.5); away += 0.5; }
        expect(night.figures[0].state).toBe('waiting');
        // (Longer than one that was burned is: a flare is spent for this.)
        const back = night.figures[0].at - night.darkTime;
        expect(back).toBeGreaterThan(C.watch.stare.rest[1]);
        expect(back).toBeGreaterThanOrEqual(C.watch.stare.driven[0] - 1);
        expect(back).toBeLessThanOrEqual(C.watch.stare.driven[1]);
        for (let t = 0; night.figures[0].state !== 'coming' && t < 60; t += 1) step(night, 1);
        expect(night.figures[0]).toMatchObject({ state: 'coming', driven: false, turned: false });
    });

    test('NONE ONCE A CATCH HAS BEGUN, none before dark, none when they are gone, and each refusal says why', () => {
        const night = withFigures(RING);
        night.phase = 'lost';
        expect(N.lightFlare(night, CALM)).toEqual([]);
        expect(night.flare).toBe(null);
        night.phase = 'dusk';
        expect(N.lightFlare(night, CALM)).toEqual([{ type: 'refused', why: 'dusk', of: 'flare' }]);
        night.phase = 'dark';
        night.flares = 0;
        expect(N.lightFlare(night, CALM)).toEqual([{ type: 'refused', why: 'none', of: 'flare' }]);
        expect(night.governor.flashes).toEqual([]);
        // And a night without flares in it has nothing to press for.
        const without = { ...CALM, play: { ...CALM.play, flares: false } };
        expect(N.createNight(without, 'easy', { seed: 5 }).flares).toBe(0);
        expect(N.lightFlare(withFigures(RING), without)).toEqual([]);
    });

    test('A GUST LETS ONE AT THE EDGE TAKE A STEP, and still air does not', () => {
        // One standing just past the fire's edge to the left of the seat,
        // on open ground, its next step a step into light.
        const fuel = 0.6;
        const side = { x: Math.sin(-95 * DEG), z: -Math.cos(-95 * DEG) };
        const stood = (dip) => {
            const night = withFigures([[5, -95]]);
            const lit = (range) => L.figureLight({ x: side.x * range, z: side.z * range }, { yaw: 0, pitch: 1.2, torch: false, fuel }, C);
            let range = 2;
            while (lit(range) >= C.light.hold) range += 0.01;
            Object.assign(night.figures[0], { x: side.x * (range + 0.05), z: side.z * (range + 0.05) });
            for (let i = 0; i < 60 * 4; i++) {
                night.fire.fuel = fuel;
                night.dip = dip;
                N.stepNight(night, up, CALM, woods);
            }
            return { from: range + 0.05, to: W.rangeOf(night.figures[0]) };
        };
        const calm = stood(0);
        expect(calm.to).toBeCloseTo(calm.from, 9);
        const blown = stood(C.weather.gusts.dip.most);
        expect(blown.to).toBeLessThan(blown.from - C.watch.step * 0.5);
        // A step or two, and not the whole way in: the circle is only
        // fifteen hundredths smaller.
        expect(blown.to).toBeGreaterThan(blown.from - C.watch.step * 3);
    });

    test('A STROKE HOLDS EVERYONE FOR AS LONG AS IT IS ON THE SCREEN, and not a moment longer', () => {
        const night = withFigures(RING);
        const before = ranges(night);
        step(night, 1.5, { ...up, flash: 1 });
        expect(ranges(night)).toEqual(before);
        for (const figure of night.figures) expect(figure.held).toBe(true);
        expect(N.lightState(night, up, C).sky).toBeCloseTo(C.flash.level, 12);
        // Down to the least that holds, and under it.
        const least = C.light.hold / C.flash.level;
        step(night, 0.1, { ...up, flash: least * 1.01 });
        for (const figure of night.figures) expect(figure.held).toBe(true);
        step(night, 0.1, { ...up, flash: least * 0.9 });
        expect(night.figures.some((figure) => figure.held)).toBe(false);
        step(night, 5, up);
        expect(ranges(night)).not.toEqual(before);
    });
});

describe('THE WEATHER IN A NIGHT (PLANNING 8)', () => {
    /** A whole night in an empty wood, and what the weather did in it.
     *  (A figure is most of what a step costs here, and the weather asks
     *  nothing of them but who is in the picture.) `place(night)` before
     *  each step may put some there. It runs from `from` seconds into the
     *  dark, until `until(log)` or the morning. */
    function whole(config, { seed = 8, level = 'medium', from = 0, place = (night) => { night.figures = []; }, until = () => false } = {}) {
        const night = N.createNight(config, level, { seed, lesson: false, from });
        const log = [];
        const input = { yaw: 0, pitch: 0.02, act: false, half: 0.6 };
        for (let i = 0; i < 60 * 500 && night.phase !== 'won' && !until(log, night); i++) {
            night.fire.fuel = 1;
            place(night);
            for (const event of N.stepNight(night, input, config, woods)) log.push({ ...event, dark: night.darkTime });
        }
        return { night, log };
    }
    const ACTS = C.arc.acts.map((share) => share * (C.levels.medium.dark - C.arc.dawn));
    const times = (log, type) => log.filter((event) => event.type === type).map((event) => event.dark);
    const CALM = { ...C, play: { ...C.play, storm: false, calls: false } };
    let storm;
    beforeAll(() => { storm = whole(C); });

    test('the first act is still, the second has its gusts, and the third its rain, which has stopped before first light', () => {
        const light = C.levels.medium.dark - C.arc.dawn;
        const gusts = times(storm.log, 'gust');
        expect(gusts.length).toBeGreaterThan(8);
        expect(Math.min(...gusts)).toBeGreaterThan(C.arc.acts[0] * light);
        const rain = storm.log.filter((event) => event.type === 'rain');
        expect(rain.map((event) => event.on)).toEqual([true, false]);
        expect(rain[0].dark).toBeCloseTo(C.arc.acts[1] * light, 0);
        expect(rain[1].dark).toBeCloseTo(light - C.weather.rain.ends, 0);
    });

    test('FOUR STROKES, AND AFTER EACH ITS THUNDER, late by how far off it was and from the side it fell', () => {
        // (Five, in a storm twice as long: 2026-12-20's evening.)
        const strokes = storm.log.filter((event) => event.type === 'stroke');
        const thunder = storm.log.filter((event) => event.type === 'thunder');
        expect(C.weather.strokes.at).toHaveLength(4);
        expect(strokes).toHaveLength(4);
        expect(thunder).toHaveLength(4);
        strokes.forEach((stroke, i) => {
            expect(thunder[i].dark - stroke.dark).toBeCloseTo(stroke.distance / C.sound.speed, 1);
            const [x, y, z] = thunder[i].at;
            expect(Math.atan2(x, -z)).toBeCloseTo(stroke.bearing, 6);
            expect(y).toBe(C.weather.thunder.height);
            // In the picture: to one side of where the view pointed.
            expect(Math.abs(stroke.bearing)).toBeLessThan(0.6);
            expect(Math.sign(stroke.bearing)).toBe(stroke.side);
        });
        expect(strokes.map((stroke) => stroke.first)).toEqual([true, false, false, false]);
    });

    test('THE FIRST CHOOSES ITS MOMENT: it waits while nobody is in the picture, and falls when two are', () => {
        /** Two of them behind the visitor until `t` seconds into the dark,
         *  and in front from then on. */
        const put = (t) => (night) => {
            night.figures = [-10, 8].map((degrees, i) => {
                const bearing = degrees * DEG + (night.darkTime >= t ? 0 : Math.PI);
                return { ...W.createWatcher(i, 0, 1), state: 'coming', x: Math.sin(bearing) * 8, z: -Math.cos(bearing) * 8, timer: 9, breathAt: 1e9 };
            });
        };
        const struck = (log) => log.some((event) => event.type === 'stroke');
        const firstOf = (place) => whole(C, { place, from: ACTS[1], until: struck }).log.find((event) => event.type === 'stroke').dark;
        const ready = firstOf(put(0));
        const never = firstOf(put(1e9));
        // Nobody in front: it waits as long as it may, and falls anyway.
        expect(never - ready).toBeCloseTo(C.weather.strokes.wait, 1);
        const during = firstOf(put(ready + 4));
        expect(during - ready).toBeCloseTo(4, 1);
    });

    test('NO LIGHTNING UNDER A FLARE, where nobody would see it', () => {
        const night = N.createNight(C, 'medium', { seed: 8, lesson: false, from: ACTS[1] });
        const input = { yaw: 0, pitch: 1.2, act: false };
        let under = 0;
        for (let i = 0; i < 60 * 100; i++) {
            night.figures = [];
            if (night.phase === 'dark' && !night.flare) {
                night.flares = 1;
                N.lightFlare(night, C);
            }
            const events = N.stepNight(night, input, C, woods);
            if (!night.flare) continue;
            under += 1;
            if (events.some((event) => event.type === 'stroke')) throw new Error('a stroke fell under a flare');
        }
        expect(under).toBeGreaterThan(60 * 60);
    });

    test('THE SAME SEED BRINGS THE SAME NIGHT, and the weather changes nobody in it: who comes, when, and by which road', () => {
        expect(whole(C).log).toEqual(storm.log);
        const calm = whole(CALM);
        // With its own people in it, over the last of the still air and
        // into the wind, nobody let take a step.
        const place = (night) => { for (const figure of night.figures) if (figure.state === 'coming') figure.timer = 9; };
        const during = (config) => {
            const until = (log, night) => night.darkTime > ACTS[0] + 40;
            return whole(config, { place, from: ACTS[0] - 10, until }).night.figures.map((figure) => [figure.id, figure.kind, figure.state, figure.x, figure.z]);
        };
        const cast = during(C);
        expect(cast.filter((one) => one[2] === 'coming').length).toBeGreaterThan(1);
        expect(during({ ...C, play: { ...C.play, storm: false } })).toEqual(cast);
        for (const type of ['gust', 'rain', 'stroke', 'thunder']) expect(calm.log.some((event) => event.type === type)).toBe(false);
        expect(calm.night.weather).toEqual({ wind: C.weather.wind.calm, rain: 0, cloud: 0 });
    });

    test('in the morning what was in the air dies away: the gust, and a flare still burning, which drives nobody', () => {
        const night = N.createNight(C, 'medium', { seed: 8, lesson: false });
        night.phase = 'won';
        night.gust = 1;
        night.dip = 0.15;
        night.flare = { age: C.flare.light + 1, dying: false };
        const states = night.figures.map((figure) => figure.state);
        let last = night.dip;
        for (let i = 0; i < 60 * 12; i++) {
            N.settleNight(night, 1 / 60, C);
            expect(night.dip).toBeLessThanOrEqual(last);
            last = night.dip;
        }
        expect(night.dip).toBeLessThan(0.001);
        expect(night.gust).toBeLessThan(0.01);
        expect(night.flare).toBe(null);
        expect(night.figures.map((figure) => figure.state)).toEqual(states);
    });
});

// 2026-12-23: what the score follows (config `sound.score`, sound.js
// `scoreOf`).
describe('HOW MUCH THERE IS TO DREAD, AND HOW DEEP THE NIGHT IS, in a night (`dreadNow`, `depthNow`, 2026-12-23)', () => {
    const D = C.sound.score.dread;
    const sky = { yaw: 0, pitch: 1, act: false };

    test('the night\'s depth is nothing until the dark, and then the share of the dark that has gone', () => {
        const night = N.createNight(C, 'easy', { seed: 5, lesson: false });
        expect(N.depthNow(night, C)).toBe(0);
        run(night, 2);
        expect(night.phase).toBe('dusk');
        expect(N.depthNow(night, C)).toBe(0);
        const dark = nightAtDark('easy', { seed: 5, lesson: false });
        expect(N.depthNow(dark, C)).toBeLessThan(0.01);
        run(dark, 30);
        expect(N.depthNow(dark, C)).toBeCloseTo(dark.darkTime / EASY.dark, 12);
        expect(N.depthNow(dark, C)).toBeGreaterThan(0);
        // On every level it is the level's own night, and never past it.
        for (const level of ['easy', 'medium', 'hard']) {
            const one = nightAtDark(level, { seed: 5, lesson: false });
            one.darkTime = C.levels[level].dark / 2;
            expect(N.depthNow(one, C)).toBeCloseTo(0.5, 12);
            one.darkTime = C.levels[level].dark * 3;
            expect(N.depthNow(one, C)).toBe(1);
        }
    });

    test('there is nothing to dread at dusk, and it is the night\'s own figures that are: the worst of them that are coming', () => {
        const night = N.createNight(C, 'easy', { seed: 5, lesson: false });
        run(night, 2);
        expect(N.dreadNow(night, C)).toBe(0);
        const dark = nightAtDark('easy', { seed: 5, lesson: false });
        // As the dark falls nobody is out, and the first of them are at
        // the trees, which is far.
        expect(N.dreadNow(dark, C)).toBe(0);
        run(dark, 4);
        expect(N.dreadNow(dark, C)).toBe(0);
        const out = dark.figures.filter((figure) => figure.state === 'coming');
        expect(out.length).toBeGreaterThan(0);
        // Put one of them close with no light on it, and then light it.
        const one = out[0];
        one.x = 0;
        one.z = -4;
        one.held = false;
        expect(N.dreadNow(dark, C)).toBeCloseTo((D.from - 4) / (D.from - D.full), 12);
        expect(N.dreadNow(dark, C)).toBe(W.dreadOf(dark.figures, D));
        one.held = true;
        expect(N.dreadNow(dark, C)).toBeCloseTo((D.from - 4) / (D.from - D.full) * D.held, 12);
    });

    test('NO NIGHT IS LOST WITHOUT ALL OF IT FIRST: a visitor who does nothing hears it climb, and it is at its height before one of them has them', () => {
        for (const [level, seed] of [['easy', 5], ['medium', 11], ['hard', 23]]) {
            const night = N.createNight(C, level, { seed, lesson: false });
            const heard = [];
            let grabbedAt = null;
            let guard = 0;
            while (night.phase !== 'lost') {
                const events = N.stepNight(night, sky, C, woods);
                if (grabbedAt === null && events.some((event) => event.type === 'grabbed')) grabbedAt = heard.length;
                heard.push(N.dreadNow(night, C));
                if (guard++ > 60 * 700) throw new Error('the night never ended');
            }
            expect(grabbedAt).not.toBeNull();
            // It was all there before the hand was on them, and it stays
            // while they are held.
            expect(Math.max(...heard.slice(0, grabbedAt))).toBe(1);
            expect(heard[grabbedAt]).toBe(1);
            // And the night did not begin at its height: for the first of
            // the dark there was little of it, or none.
            const first = heard.findIndex((dread) => dread >= 1);
            expect(first).toBeGreaterThan(60 * 15);
            expect(heard.slice(0, 60 * 5).every((dread) => dread === 0)).toBe(true);
            // It never leaves 0 to 1.
            expect(heard.every((dread) => dread >= 0 && dread <= 1)).toBe(true);
        }
    });

    test('A FIRE KEPT FED IS A QUIETER NIGHT: with its light on all of them there is far less to dread than with none', () => {
        const dreadOver = (fed) => {
            const night = nightAtDark('easy', { seed: 5, lesson: false });
            let sum = 0;
            let count = 0;
            for (let i = 0; i < 60 * 40 && night.phase === 'dark'; i++) {
                if (fed) night.fire.fuel = 1;
                N.stepNight(night, sky, C, woods);
                sum += N.dreadNow(night, C);
                count += 1;
            }
            return sum / count;
        };
        const kept = dreadOver(true);
        const let_ = dreadOver(false);
        expect(kept).toBeLessThan(let_ * 0.75);
        expect(kept).toBeLessThan(0.45);
    });
});
