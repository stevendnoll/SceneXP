// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * THE FRIGHT (2026-12-20: config `scare`, scares.js, and what night.js and
 * watchers.js do with it).
 *
 * Steve, of the game as it was: "it is just not scary", "it's just the same
 * thing from start to finish", "the figures look too small". And of what to
 * do about it: "I'm all for a jump scare. It would be cool if we could
 * randomize the timing of any jump scares so they trigger at different times
 * with each play through."
 *
 * WHAT IS HELD TO HERE, since a fright is the easiest thing there is to
 * build by breaking the game's one promise:
 *   - NOTHING MOVES IN LIGHT, still. Every piece is a way of taking the
 *     light away, and whatever comes on does it in that dark.
 *   - no two nights fall the same way, and one seed always does
 *   - a flashlight that falters never flashes more than three times in a
 *     second, and for a visitor who asks for less motion it blinks once
 *   - one of them at the seat is not the end: it is shaken off, and that
 *     is paid for
 *
 * AND WHAT THE EVENING OF THE SAME DAY ADDED. Steve, of the game with all of
 * that in it: "it still has a lot of boring parts", "It just doesn't feel
 * interactive enough", "too many lulls in the action", "We need to optimize
 * the game for people with no attention span". So:
 *   - they are BURNED, by holding the action on one the flashlight is on,
 *     and light alone only holds them
 *   - THEY FIGHT IT: the light gives out while one burns, and in each dark
 *     it runs at the seat (which is still nothing moving in light)
 *   - one that has hold is SHAKEN OFF BY PRESSING, each harder than the last
 *   - a BURNING STICK sets alight what it lands beside
 *   - EVERY HOUR of the night's clock brings a piece, never the same two
 *     hours running, and there are three more of them
 */
const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const N = await import('../www/nightmare/js/night.js');
const W = await import('../www/nightmare/js/watchers.js');
const X = await import('../www/nightmare/js/scares.js');
const L = await import('../www/nightmare/js/light.js');
const F = await import('../www/nightmare/js/fire.js');
const { buildWoods } = await import('../www/nightmare/js/woods.js');

const SC = C.scare;
const DEG = Math.PI / 180;
const woods = buildWoods(C.woods, C.camp);
/** The view turned up at the sky: the flashlight is on nobody. */
const up = { yaw: 0, pitch: 1.2, act: false };
/** The view on a spot `degrees` round, level. */
const aimAt = (degrees, extra = {}) => ({ yaw: degrees * DEG, pitch: 0.02, act: false, ...extra });
/** The view on one of them, level. */
const toward = (figure, extra = {}) => ({ yaw: Math.atan2(figure.x, -figure.z), pitch: 0.02, act: false, ...extra });
/** The night with nothing in it but what is asked for: no weather, no false
 *  alarms, no heart, nobody knocking, and none of the fright (no deck, no
 *  flashlight that fails, nobody running, nobody with hold of the visitor,
 *  nothing fighting the light). */
const bare = (play = {}, scare = {}) => ({
    ...C,
    play: {
        ...C.play, storm: false, alarms: false, heart: false, calls: false, lull: false,
        pieces: false, falter: false, rush: false, grabs: false, strain: false, ...play
    },
    scare: { ...SC, ...scare }
});
const rangeOf = (figure) => Math.hypot(figure.x, figure.z);
const fromFire = (figure) => Math.hypot(figure.x - C.fire.at.x, figure.z - C.fire.at.z);

/** A dark night with one of them at each [range, degrees, extra], and
 *  nobody else to come. `options` is createNight's. */
function withFigures(places, config, options = {}) {
    const night = N.createNight(config, 'easy', { seed: 5, lesson: false, ...options });
    let guard = 0;
    while (night.phase !== 'dark') {
        N.stepNight(night, up, config, woods);
        if (guard++ > 6000) throw new Error('it never got dark');
    }
    night.figures.length = 0;
    night.knocks.length = 0;
    places.forEach(([range, degrees, extra = {}], i) => {
        const figure = W.createWatcher(i, 0, 900 + i * 37, extra.kind);
        figure.size = W.kindOf(figure, config.watch).size;
        night.figures.push(Object.assign(figure, {
            state: 'coming', x: Math.sin(degrees * DEG) * range, z: -Math.cos(degrees * DEG) * range, timer: 99
        }, extra));
    });
    return night;
}

/** Step a night on for `seconds`, with the fire kept at `fuel` (null leaves
 *  it to burn). Returns each event with the moment and what the lights were
 *  doing as it happened. */
function run(night, seconds, input, config, fuel = 1) {
    const log = [];
    for (let i = 0; i < Math.round(seconds * 60); i++) {
        if (fuel !== null) night.fire.fuel = fuel;
        const view = typeof input === 'function' ? input(night) : input;
        for (const event of N.stepNight(night, view, config, woods)) {
            log.push({ time: night.time, dark: night.darkTime, torch: night.torch, snuff: night.snuff, drawn: night.drawn, gutted: night.gutted, event });
        }
    }
    return log;
}
/** The same, up to and with the step in which a `type` is heard, or for
 *  `most` seconds. `input` is asked each step. */
function until(night, type, most, input, config, fuel = 1) {
    const log = [];
    for (let i = 0; i < Math.round(most * 60); i++) {
        for (const entry of run(night, 1 / 60, input, config, fuel)) log.push(entry);
        if (log.some((entry) => entry.event.type === type)) break;
    }
    return log;
}
const typesOf = (log) => log.map((one) => one.event.type);
const only = (log, type) => log.filter((one) => one.event.type === type);

// ---- The deck ---------------------------------------------------------------------

describe('THE DECK: which pieces a night has, and when each falls (scares.js)', () => {
    const LEVELS = Object.keys(C.levels);
    const D = SC.deck;
    const deckOf = (level, seed, from = 0) => X.createDeck(seed, C.levels[level], C.arc, SC, from);
    const hour = (n, level) => X.hourAt(n, C.levels[level], C.arc);
    /** Every deck of a level's first `count` seeds that `wrong` finds fault
     *  with, as its seed. (One expectation a level, and not one a deck:
     *  an expect in a hot loop is the runtime.) */
    const faults = (level, count, wrong) => {
        const bad = [];
        for (let seed = 1; seed <= count; seed++) if (wrong(deckOf(level, seed))) bad.push(seed);
        return bad;
    };

    test('every level names pieces that exist, one for each hour and each a different thing, and a harder night brings a bigger pack', () => {
        expect(X.PIECES).toEqual(['falter', 'blackout', 'silence', 'lure', 'pack', 'twins', 'gutter']);
        expect(D.hours).toBe(6);
        for (const level of LEVELS) {
            const named = C.levels[level].scares;
            for (const kind of named) expect(X.PIECES).toContain(kind);
            expect(named).toHaveLength(D.hours);
            expect(new Set(named).size).toBe(named.length);
            // (A flashlight that falters is no hour's: it is the first one
            // found, and a damaged flashlight's.)
            expect(named).not.toContain('falter');
        }
        expect(C.levels.easy.pack).toBeGreaterThanOrEqual(2);
        expect(C.levels.medium.pack).toBeGreaterThan(C.levels.easy.pack);
        expect(C.levels.hard.pack).toBeGreaterThan(C.levels.medium.pack);
    });

    test('AN HOUR IS THE CLOCK\'S: the first to turn in the dark is eleven, and each turns where the clock on the page does', () => {
        for (const level of LEVELS) {
            const L = C.levels[level];
            expect(hour(1, level)).toBeCloseTo(L.dark / 8, 9);
            for (let n = 1; n <= D.hours; n++) {
                const before = N.clockAt({ level, darkTime: hour(n, level) - 0.05 }, C);
                const after = N.clockAt({ level, darkTime: hour(n, level) + 0.05 }, C);
                expect(Math.floor(before / 60) % 24).toBe((22 + n - 1) % 24);
                expect(Math.floor(after / 60) % 24).toBe((22 + n) % 24);
            }
        }
    });

    test('ONE TO AN HOUR, EACH INSIDE ITS OWN, and every piece the level names is in it once, whatever the seed', () => {
        for (const level of LEVELS) {
            const named = [...C.levels[level].scares].sort();
            expect(faults(level, 150, (deck) => deck.map((piece) => piece.hour).join() !== '1,2,3,4,5,6')).toEqual([]);
            expect(faults(level, 150, (deck) => deck.map((piece) => piece.kind).sort().join() !== named.join())).toEqual([]);
            expect(faults(level, 150, (deck) => deck.some((piece) => piece.at < hour(piece.hour, level) || piece.at >= hour(piece.hour + 1, level)))).toEqual([]);
        }
    });

    test('none before the first hour turns or in the gray before morning, never two close together, and the lights never all go out first', () => {
        expect(D.apart).toBeGreaterThanOrEqual(8);
        for (const level of LEVELS) {
            const last = C.levels[level].dark - C.arc.dawn - D.tail;
            // The first of them is not in a night's first seconds, and the
            // last hour of them turns before the gray.
            expect(hour(1, level)).toBeGreaterThanOrEqual(20);
            expect(hour(D.hours, level)).toBeLessThan(last);
            expect(faults(level, 150, (deck) => deck[0].at < hour(1, level) || deck[deck.length - 1].at > last)).toEqual([]);
            expect(faults(level, 150, (deck) => deck.some((piece, i) => i > 0 && piece.at - deck[i - 1].at < D.apart - 1e-9))).toEqual([]);
            expect(faults(level, 150, (deck) => deck[0].kind === 'blackout')).toEqual([]);
        }
        // (With nothing else to open with, it opens with that.)
        expect(X.createDeck(4, { ...C.levels.easy, scares: ['blackout'] }, C.arc, SC).map((piece) => piece.kind)).toEqual(['blackout']);
    });

    test('NEVER THE SAME THING TWO HOURS RUNNING, and nothing oftener than the level names it', () => {
        const twice = { ...C.levels.easy, scares: ['silence', 'silence', 'lure', 'lure', 'pack', 'pack'] };
        const shapes = new Set();
        for (let seed = 1; seed <= 150; seed++) {
            const kinds = X.createDeck(seed, twice, C.arc, SC).map((piece) => piece.kind);
            const running = kinds.some((kind, i) => i > 0 && kind === kinds[i - 1]);
            const most = Math.max(...['silence', 'lure', 'pack'].map((kind) => kinds.filter((one) => one === kind).length));
            // (An hour whose only pieces left are the hour before's has none.)
            shapes.add(`${running} ${most} ${kinds.length >= 5}`);
        }
        expect([...shapes]).toEqual(['false 2 true']);
        // One thing named three times is that thing once.
        const same = X.createDeck(9, { ...C.levels.easy, scares: ['silence', 'silence', 'silence'] }, C.arc, SC);
        expect(same.map((piece) => piece.kind)).toEqual(['silence']);
    });

    test('NO TWO NIGHTS ALIKE, AND ONE SEED ALWAYS THE SAME: the order changes, and the same piece is hours apart from night to night', () => {
        for (const level of LEVELS) {
            expect(deckOf(level, 77)).toEqual(deckOf(level, 77));
            const decks = [];
            for (let seed = 1; seed <= 60; seed++) decks.push(deckOf(level, seed));
            // The order.
            const orders = new Set(decks.map((deck) => deck.map((piece) => piece.kind).join(' ')));
            expect(orders.size).toBeGreaterThan(40);
            // What a night opens with: anything but every light going out.
            expect([...new Set(decks.map((deck) => deck[0].kind))].sort()).toEqual(C.levels[level].scares.filter((kind) => kind !== 'blackout').sort());
            // Which hour the silence falls in, and the one the lights go in.
            for (const kind of ['silence', 'blackout']) {
                const times = decks.map((deck) => deck.find((piece) => piece.kind === kind).at);
                expect(Math.max(...times) - Math.min(...times)).toBeGreaterThan(3 * hour(1, level));
                // Not in a handful of places: scattered.
                expect(new Set(times.map((at) => Math.round(at / 5))).size).toBeGreaterThan(10);
            }
            // And when in its hour the first thing happens at all.
            const firsts = decks.map((deck) => deck[0].at);
            const room = Math.min(hour(1, level) - D.apart, hour(1, level) * D.spread);
            expect(Math.max(...firsts) - Math.min(...firsts)).toBeGreaterThan(room * 0.8);
            expect(Math.max(...firsts) - Math.min(...firsts)).toBeLessThanOrEqual(room);
        }
        // Next door seeds are not next door nights.
        const near = [1, 2, 3, 4, 5, 6].map((seed) => deckOf('easy', seed).map((piece) => piece.kind).join(' '));
        expect(new Set(near).size).toBeGreaterThan(3);
    });

    test('a night begun part way through leaves out what fell before, a thing that is no piece is left out, and no pieces is no deck', () => {
        const whole = deckOf('medium', 9);
        const late = deckOf('medium', 9, whole[2].at + 0.5);
        expect(late).toEqual(whole.slice(3));
        const odd = X.createDeck(9, { ...C.levels.easy, scares: ['silence', 'a parade', 'lure'] }, C.arc, SC);
        expect(odd.map((piece) => piece.kind).sort()).toEqual(['lure', 'silence']);
        expect(X.createDeck(9, { ...C.levels.easy, scares: [] }, C.arc, SC)).toEqual([]);
        expect(X.createDeck(9, { ...C.levels.easy, scares: undefined }, C.arc, SC)).toEqual([]);
        // A night too short to hold any is given none.
        expect(X.createDeck(9, { ...C.levels.easy, dark: 30 }, C.arc, SC)).toEqual([]);
    });

    test('THE PIECES ARE DRAWN APART FROM THE FIGURES: a night with more of them has everybody where they were', () => {
        const more = { ...C, levels: { ...C.levels, easy: { ...C.levels.easy, scares: [...C.levels.easy.scares, 'lure', 'silence'] } } };
        const a = N.createNight(C, 'easy', { seed: 21, lesson: false });
        const b = N.createNight(more, 'easy', { seed: 21, lesson: false });
        expect(b.figures.map((figure) => [figure.kind, figure.at, figure.seed])).toEqual(a.figures.map((figure) => [figure.kind, figure.at, figure.seed]));
        // And its own numbers are its own: another seed's are different.
        expect(X.scareRng(21)()).toBe(X.scareRng(21)());
        expect(X.scareRng(21)()).not.toBe(X.scareRng(22)());
    });

    test('a band is a number drawn from it, and a plain number is itself', () => {
        expect(X.within(4, () => 0.9)).toBe(4);
        expect(X.within([2, 6], () => 0)).toBe(2);
        expect(X.within([2, 6], () => 0.5)).toBe(4);
    });
});

// ---- A flashlight that falters ----------------------------------------------------

describe('A FLASHLIGHT THAT FALTERS: the plan of it (scares.js falterPlan)', () => {
    const F = SC.falter;

    test('a few stretches of dark, each long enough to run in, with light between and after', () => {
        for (let seed = 1; seed <= 200; seed++) {
            const gaps = X.falterPlan(X.scareRng(seed), F);
            expect(gaps).toHaveLength(F.gaps);
            expect(gaps[0].from).toBe(0);
            gaps.forEach((gap, i) => {
                const dark = gap.till - gap.from;
                expect(dark).toBeGreaterThanOrEqual(F.dark[0] - 1e-9);
                expect(dark).toBeLessThanOrEqual(F.dark[1] + 1e-9);
                if (i) {
                    const lit = gap.from - gaps[i - 1].till;
                    expect(lit).toBeGreaterThanOrEqual(F.lit[0] - 1e-9);
                    expect(lit).toBeLessThanOrEqual(F.lit[1] + 1e-9);
                }
            });
        }
        // A dark is long enough for most of the steps it is given.
        expect(F.dark[0]).toBeGreaterThanOrEqual(F.pace * (F.steps - 1));
    });

    test('NEVER MORE THAN THREE FLASHES IN A SECOND (PRD 12), whatever is drawn, and the measure can tell', () => {
        expect(C.comfort.most).toBe(3);
        for (let seed = 1; seed <= 400; seed++) {
            expect(X.flashesIn(X.falterPlan(X.scareRng(seed), F))).toBeLessThan(C.comfort.most);
        }
        // The quickest it can be drawn is still under it.
        expect(Math.floor(1 / (F.dark[0] + F.lit[0])) + 1).toBeLessThanOrEqual(C.comfort.most);
        // And a plan that did flicker would be seen to.
        const quick = [0, 0.2, 0.4, 0.6, 0.8].map((from) => ({ from, till: from + 0.1 }));
        expect(X.flashesIn(quick)).toBe(5);
        expect(X.flashesIn(quick, 0.3)).toBe(2);
        expect(X.flashesIn([])).toBe(0);
    });

    test('A VISITOR WHO ASKS FOR LESS MOTION IS GIVEN ONE LONG BLINK, and nothing that flickers', () => {
        for (let seed = 1; seed <= 50; seed++) {
            const gaps = X.falterPlan(X.scareRng(seed), F, true);
            expect(gaps).toEqual([{ from: 0, till: F.still.dark }]);
            expect(X.flashesIn(gaps)).toBe(1);
        }
        expect(F.still.dark).toBeGreaterThanOrEqual(0.5);
    });

    test('which stretch a moment is in', () => {
        const gaps = [{ from: 0, till: 0.3 }, { from: 0.7, till: 1.1 }];
        expect(X.gapAt(gaps, 0)).toBe(0);
        expect(X.gapAt(gaps, 0.29)).toBe(0);
        expect(X.gapAt(gaps, 0.3)).toBe(-1);
        expect(X.gapAt(gaps, 0.9)).toBe(1);
        expect(X.gapAt(gaps, 5)).toBe(-1);
    });
});

describe('A FLASHLIGHT THAT FALTERS, IN A NIGHT: stop motion', () => {
    const F = SC.falter;
    const falters = bare({ falter: true });

    test('THE FIRST TIME ONE IS FOUND: the light fails, it is nearer each time the light comes back, and it is never seen to move', () => {
        const night = withFigures([[13, 0]], falters);
        const one = night.figures[0];
        const places = [];
        const log = [];
        for (let i = 0; i < 60 * 5; i++) {
            // (A fire burnt nearly out, so the dark has room in it. With a
            // full one it stops where the light begins: the next test.)
            night.fire.fuel = 0.02;
            const lit = night.torch;
            const before = [one.x, one.z];
            for (const event of N.stepNight(night, aimAt(0), falters, woods)) log.push({ time: night.time, torch: night.torch, event });
            // IT IS WHERE IT WAS for every step the flashlight was on it,
            // before and after.
            if (lit && night.torch) expect([one.x, one.z]).toEqual(before);
            places.push({ torch: night.torch, range: rangeOf(one) });
        }
        const types = typesOf(log);
        // It began once the beam had been on it a moment, and ended.
        expect(types.filter((type) => type === 'falter')).toHaveLength(1);
        expect(types.filter((type) => type === 'steady')).toHaveLength(1);
        expect(types.indexOf('held')).toBeLessThan(types.indexOf('falter'));
        expect(log.find((one) => one.event.type === 'falter').time - log.find((one) => one.event.type === 'held').time).toBeGreaterThanOrEqual(F.heldFor - 0.05);
        // Off and on, as many times as the plan has darks.
        const flicker = only(log, 'flicker').map((one) => one.event.off);
        expect(flicker).toEqual(Array.from({ length: F.gaps * 2 }, (_, i) => i % 2 === 0));
        // EVERY STEP IT TOOK, IT TOOK WITH THE LIGHT OUT, and each was a
        // run's step, with its sound.
        const steps = only(log, 'step');
        expect(steps.length).toBeGreaterThan(F.gaps * (F.steps - 1) - 1);
        expect(steps.length).toBeLessThanOrEqual(F.gaps * F.steps);
        for (const step of steps) {
            expect(step.torch).toBe(false);
            expect(step.event.run).toBe(true);
        }
        // Nearer by meters, and not on top of the seat.
        expect(rangeOf(one)).toBeLessThan(13 - (F.gaps * (F.steps - 1) - 1) * C.watch.step);
        expect(rangeOf(one)).toBeGreaterThanOrEqual(SC.rush.stop - 1e-9);
        // The light is back, and it is held by it.
        expect(night.torch).toBe(true);
        expect(night.falter).toBeNull();
        expect(one.held).toBe(true);
        // NEVER MORE THAN THREE TIMES IN A SECOND, as it was played.
        const relit = only(log, 'flicker').filter((one) => !one.event.off).map((one) => one.time);
        for (const at of relit) expect(relit.filter((other) => other >= at && other < at + 1).length).toBeLessThan(C.comfort.most);
        // ONCE A NIGHT, by itself: the light stays on the next one found.
        night.figures.push(Object.assign(W.createWatcher(9, 0, 1234), { state: 'coming', x: Math.sin(90 * DEG) * 13, z: -Math.cos(90 * DEG) * 13, timer: 99 }));
        const after = run(night, 4, aimAt(90), falters, 0.02);
        expect(typesOf(after)).not.toContain('falter');
        expect(only(after, 'held').some((one) => one.event.id === 9)).toBe(true);
    });

    test('never out of the dark into the firelight: with a fire burning it stops where the light begins', () => {
        const night = withFigures([[13, 0]], falters);
        const one = night.figures[0];
        run(night, 5, aimAt(0), falters);
        // A full fire holds its ground whether the flashlight is on or off.
        expect(fromFire(one)).toBeGreaterThan(L.circleOf(1, C) - C.watch.step);
        expect(L.figureLightWith(one, L.lightFrom({ ...N.lightState(night, up, falters), torch: false }, falters), falters, woods)).toBeLessThan(C.light.hold);
    });

    test('A VISITOR WHO ASKS FOR LESS MOTION: one blink, in which it comes on, and no flicker', () => {
        const night = withFigures([[13, 0]], falters);
        const log = run(night, 5, aimAt(0, { still: true }), falters);
        expect(only(log, 'flicker').map((one) => one.event.off)).toEqual([true, false]);
        const steps = only(log, 'step');
        expect(steps).toHaveLength(F.steps);
        for (const step of steps) expect(step.torch).toBe(false);
        expect(typesOf(log)).toContain('steady');
    });

    test('NOT FOR NOTHING: it wants one that is coming, far enough off to run, that the light has been on. Not one that knocks, not with the thing turned off', () => {
        // Nobody in the beam.
        let night = withFigures([[13, 180]], falters);
        expect(typesOf(run(night, 4, aimAt(0), falters))).not.toContain('falter');
        expect(night.opened).toBe(false);
        // One too near to have anywhere to run.
        expect(F.far).toBeGreaterThan(SC.rush.stop + F.steps * C.watch.step);
        night = withFigures([[F.far - 1.5, 90]], falters);
        expect(typesOf(run(night, 4, aimAt(90), falters, 0.05))).not.toContain('falter');
        // One that stands off and knocks.
        night = withFigures([[13, 0, { kind: 'caller' }]], falters);
        expect(typesOf(run(night, 4, aimAt(0), falters))).not.toContain('falter');
        // And a night without it.
        night = withFigures([[13, 0]], bare());
        expect(typesOf(run(night, 4, aimAt(0), bare()))).not.toContain('falter');
        expect(night.torch).toBe(true);
    });
});

// ---- One that runs -----------------------------------------------------------------

describe('ONE THAT RUNS (config `scare.rush`): left in the dark too long, it comes all at once', () => {
    const R = SC.rush;
    const rushes = bare({ rush: true });

    test('it gathers itself, which is heard, and then every step of its run is a step: in the dark, with a sound, a step long', () => {
        const night = withFigures([[10.5, 180, { runner: true }]], rushes);
        const one = night.figures[0];
        const log = run(night, R.after + 6, up, rushes, 0.02);
        const types = typesOf(log);
        expect(types.filter((type) => type === 'rush')).toHaveLength(1);
        const began = log.find((entry) => entry.event.type === 'rush');
        // Not until it has been left alone for a while.
        expect(began.dark - log[0].dark).toBeGreaterThan(R.after - 1.5);
        const steps = only(log, 'step').filter((entry) => entry.time > began.time);
        const ran = steps.filter((entry) => entry.event.run);
        expect(ran.length).toBeGreaterThan(7);
        // It gathers first.
        expect(ran[0].time - began.time).toBeGreaterThanOrEqual(R.windup - 0.02);
        // Quick, and no quicker than its pace.
        for (let i = 1; i < ran.length; i++) expect(ran[i].time - ran[i - 1].time).toBeGreaterThanOrEqual(R.pace - 0.02);
        expect(ran[ran.length - 1].time - ran[0].time).toBeLessThan(ran.length * R.pace * 1.3);
        // A STEP IS A STEP: none of them longer than any other step.
        let last = [Math.sin(180 * DEG) * 10.5, -Math.cos(180 * DEG) * 10.5];
        for (const entry of only(log, 'step')) {
            const [x, , z] = entry.event.at;
            expect(Math.hypot(x - last[0], z - last[1])).toBeLessThan(C.watch.step * 1.3);
            last = [x, z];
        }
        // IT STOPS SHORT OF THE SEAT, and comes the rest of the way at a walk.
        const stopped = ran[ran.length - 1].event.at;
        expect(Math.hypot(stopped[0], stopped[2])).toBeGreaterThanOrEqual(R.stop - 1e-9);
        expect(Math.hypot(stopped[0], stopped[2])).toBeLessThan(R.stop + C.watch.step * 1.5);
        expect(one.rushed).toBe(true);
    });

    test('LIGHT ENDS IT: caught in the beam it stops where it is, and does not run again when it is let go', () => {
        const night = withFigures([[10.5, 180, { runner: true }]], rushes);
        const one = night.figures[0];
        let log = run(night, R.after + 1.2, up, rushes, 0.02);
        expect(typesOf(log)).toContain('rush');
        expect(one.run).toBeGreaterThan(0);
        // The view is turned round to it, however long that takes.
        const facing = { yaw: Math.atan2(one.x, -one.z), pitch: 0.02, act: false };
        log = run(night, 0.2, facing, rushes, 0.02);
        const at = [one.x, one.z];
        log = run(night, 2, facing, rushes, 0.02);
        expect([one.x, one.z]).toEqual(at);
        expect(one.run).toBe(0);
        expect(one.held).toBe(true);
        // Let go, it walks. It has had its run.
        log = run(night, 3, up, rushes, 0.02);
        expect(only(log, 'step').some((entry) => entry.event.run)).toBe(false);
        expect(typesOf(log)).not.toContain('rush');
    });

    test('NEVER INTO THE FIRELIGHT: with a full fire it runs to where the light begins and stands there', () => {
        const night = withFigures([[10.9, 180, { runner: true }]], rushes);
        const one = night.figures[0];
        run(night, R.after + 5, up, rushes, 1);
        expect(fromFire(one)).toBeGreaterThan(L.circleOf(1, C) - C.watch.step);
        expect(one.run).toBe(0);
        // And there it stays, for as long as the fire is kept.
        const at = [one.x, one.z];
        run(night, 4, up, rushes, 1);
        expect([one.x, one.z]).toEqual(at);
    });

    test('ONE KNOCK, ONE STEP, FOR ONE THAT IS RUNNING TOO: a knock that draws the fire down does not let it run through the light', () => {
        const calls = bare({ rush: true, calls: true });
        const D = C.watch.caller.draw;
        const night = withFigures([[10.9, 180, { runner: true }]], calls);
        const one = night.figures[0];
        // Run it until it is under way, then knock.
        let guard = 0;
        while (!(one.run > 0 && rangeOf(one) < 9.5)) {
            night.fire.fuel = 1;
            N.stepNight(night, up, calls, woods);
            if (guard++ > 60 * 12) throw new Error('it never ran');
        }
        night.knocks.push({ at: night.darkTime, bearing: 1.2, range: 30 });
        const log = run(night, D.fall + D.hold + D.rise + 0.3, up, calls, 1);
        expect(log.length).toBeGreaterThan(0);
        // What it took while the fire was down: one step, and its run is over.
        expect(only(log, 'step').filter((entry) => entry.drawn > 0).length).toBeLessThanOrEqual(1);
        expect(only(log, 'step').filter((entry) => entry.event.run).length).toBeLessThanOrEqual(1);
        expect(one.run).toBe(0);
        // The fire is back, and it is not standing a run's length inside it.
        expect(fromFire(one)).toBeGreaterThan(L.circleOf(1, C) - C.watch.step * 1.5);
    });

    test('WHO RUNS: most of them, never the tallest and never one that knocks, each once a visit, and nobody with the thing off', () => {
        expect(R.chance).toBeGreaterThan(0.4);
        expect(R.chance).toBeLessThan(1);
        expect(C.watch.kinds.giant.runs).toBe(false);
        const now = (rng) => ({ time: 10, stepEvery: 1, rng, runners: 1 });
        const arrived = (kind) => {
            const figure = W.createWatcher(1, 0, 99, kind);
            W.comeFrom(figure, { x: 0, z: -20 }, now(() => 0.5), C);
            return figure;
        };
        expect(arrived('tall').runner).toBe(true);
        expect(arrived('small').runner).toBe(true);
        expect(arrived('giant').runner).toBe(false);
        expect(arrived('caller').runner).toBe(false);
        // By chance, and not with the chance at nothing.
        const chancy = W.createWatcher(1, 0, 99, 'tall');
        W.comeFrom(chancy, { x: 0, z: -20 }, { time: 10, stepEvery: 1, rng: () => 0.9, runners: 0.7 }, C);
        expect(chancy.runner).toBe(false);
        W.comeFrom(chancy, { x: 0, z: -20 }, { time: 10, stepEvery: 1, rng: () => 0.1, runners: 0 }, C);
        expect(chancy.runner).toBe(false);
        // One that is not a runner walks, however long it is left.
        let night = withFigures([[10.5, 180, { runner: false }]], rushes);
        let log = run(night, R.after + 4, up, rushes, 0.02);
        expect(typesOf(log)).not.toContain('rush');
        // And with the thing off, so does one that is.
        night = withFigures([[10.5, 180, { runner: true }]], bare());
        log = run(night, R.after + 4, up, bare(), 0.02);
        expect(typesOf(log)).not.toContain('rush');
        expect(only(log, 'step').some((entry) => entry.event.run)).toBe(false);
    });
});

// ---- Found close, too far, and broken in the firelight ---------------------------

describe('FOUND CLOSE, TOO FAR OFF, AND BURNED WHERE IT STANDS', () => {
    const plain = bare();
    // (Told of in a night that has any of the fright in it. And here with
    // nothing wearing it down, so it stands to be found again.)
    const finds = bare({ rush: true, stare: false });

    test('FOUND: the light landing on one inside a few meters is told of, once, and not again for a while', () => {
        const within = SC.find.within;
        expect(within).toBe(C.watch.breath.within);
        expect(within).toBe(C.sound.heart.from);
        const night = withFigures([[within - 0.8, 90]], finds);
        const one = night.figures[0];
        run(night, 0.5, up, finds, 0.02);
        const at = toward(one);
        let log = run(night, 1, at, finds, 0.02);
        const found = only(log, 'found');
        expect(found).toHaveLength(1);
        expect(found[0].event.id).toBe(0);
        expect(found[0].event.range).toBeCloseTo(rangeOf(one), 6);
        // Kept on it, nothing more is said.
        expect(typesOf(run(night, 1, at, finds, 0.02))).not.toContain('found');
        // Looked away from and straight back to: not again yet.
        one.will = 1;
        one.timer = 99;
        run(night, 0.3, up, finds, 0.02);
        expect(typesOf(run(night, 0.5, toward(one), finds, 0.02))).not.toContain('found');
        // After a while, it is.
        one.will = 1;
        one.timer = 99;
        run(night, SC.find.again, up, finds, 0.02);
        one.timer = 99;
        expect(typesOf(run(night, 0.5, toward(one), finds, 0.02))).toContain('found');
        // One farther off is caught by the light and is no shock.
        const far = withFigures([[within + 2, 90]], finds);
        const log2 = run(far, 1, toward(far.figures[0]), finds, 0.02);
        expect(typesOf(log2)).toContain('held');
        expect(typesOf(log2)).not.toContain('found');
        // And in a night with none of the fright, nothing is.
        const quiet = withFigures([[within - 0.8, 90]], plain);
        run(quiet, 0.5, up, plain, 0.02);
        const log3 = run(quiet, 1, toward(quiet.figures[0]), plain, 0.02);
        expect(typesOf(log3)).toContain('held');
        expect(typesOf(log3)).not.toContain('found');
    });

    test('LIGHT ALONE HOLDS ONE AND DOES NO MORE: it is burned by holding the action on it, and let go, it gets its will back', () => {
        // Until 2026-12-20's evening the flashlight kept on one wore it
        // down by itself. Steve: "It just doesn't feel interactive enough".
        const night = withFigures([[3.4, 90]], plain);
        const one = night.figures[0];
        const at = [one.x, one.z];
        const log = run(night, 8, toward(one), plain);
        expect(typesOf(log)).toContain('held');
        expect(typesOf(log)).not.toContain('burst');
        expect(one.will).toBe(1);
        expect(one.state).toBe('coming');
        expect([one.x, one.z]).toEqual(at);
        // WHAT THE RING ON IT SAYS: a hold would burn it, and none is.
        expect(one.reached).toBe(true);
        expect(N.burnable(night)).toBe(one);
        expect(N.staredNow(night)).toBeNull();
        expect(N.ringed(night)).toEqual({ figure: one, held: false });
        expect(night.press).toBe(false);
        expect(night.focus).toBe(0);
        // Held, it wears down, the ring says so, and the beam draws in.
        run(night, 0.5, toward(one, { act: true }), plain);
        expect(one.will).toBeLessThan(1);
        expect(one.will).toBeGreaterThan(0);
        expect(N.staredNow(night)).toBe(one);
        expect(N.ringed(night)).toEqual({ figure: one, held: true });
        expect(night.press).toBe(true);
        expect(night.hold).toBe('burn');
        expect(night.focus).toBeGreaterThan(0.9);
        // Let go with the light still on it, it comes back, all of it.
        const left = one.will;
        run(night, 0.2, toward(one), plain);
        expect(one.will).toBeGreaterThan(left);
        run(night, C.watch.stare.recover, toward(one), plain);
        expect(one.will).toBe(1);
        expect(night.hold).toBeNull();
        expect(night.focus).toBe(0);
        // The light off it, a hold is on nothing: nothing burns.
        run(night, 2, { ...up, act: true }, plain);
        expect(one.will).toBe(1);
        expect(N.burnable(night)).toBeNull();
        expect(N.ringed(night)).toBeNull();
        expect(night.hold).toBeNull();
        // And with the thing off (`play.stare`), no hold burns anything.
        const off = bare({ stare: false });
        const other = withFigures([[3.4, 90]], off);
        const log2 = run(other, 8, toward(other.figures[0], { act: true }), off);
        expect(typesOf(log2)).not.toContain('burst');
        expect(other.figures[0].will).toBe(1);
        expect(N.burnable(other)).toBeNull();
    });

    test('TOO FAR OFF TO BURN (config `watch.stare.reach`): past it the light holds one and a hold does no more, and the night says so', () => {
        const reach = C.watch.stare.reach;
        // It takes in the edge of a full fire's light on every side.
        expect(reach).toBeGreaterThan(L.circleOf(1, C) + Math.hypot(C.fire.at.x, C.fire.at.z));
        expect(reach).toBeLessThanOrEqual(11);
        // EVERY ONE OF THEM COMES IN JUST OUTSIDE IT (2026-12-20, evening:
        // they began twenty meters out, and a night was mostly the wait).
        for (const band of [C.watch.from, C.watch.first]) {
            expect(band[0]).toBeGreaterThan(reach);
            expect(band[0] - reach).toBeLessThanOrEqual(C.watch.step);
            expect(band[1]).toBeLessThanOrEqual(reach + 5 * C.watch.step);
        }
        const night = withFigures([[reach + 3, 0]], plain);
        const one = night.figures[0];
        const log = run(night, 6, aimAt(0, { act: true }), plain);
        expect(typesOf(log)).toContain('held');
        expect(one.held).toBe(true);
        expect(one.will).toBe(1);
        expect(one.far).toBe(true);
        expect(one.reached).toBe(false);
        expect(N.farNow(night)).toBe(true);
        expect(N.staredNow(night)).toBeNull();
        expect(N.burnable(night)).toBeNull();
        expect(typesOf(log)).not.toContain('burst');
        // Let go, it is not too far off for anything: nothing is on it.
        run(night, 0.2, up, plain);
        expect(N.farNow(night)).toBe(false);
        // Inside it, the same hold wears it down.
        const near = withFigures([[reach - 1.5, 0]], plain);
        run(near, 1, aimAt(0, { act: true }), plain);
        expect(near.figures[0].will).toBeLessThan(1);
        expect(near.figures[0].far).toBe(false);
        expect(N.staredNow(near)).toBe(near.figures[0]);
        // ONE THAT STANDS OFF AND KNOCKS never comes in, so it is reached
        // where it stands.
        const knocker = withFigures([[reach + 3, 0, { kind: 'caller' }]], plain);
        run(knocker, 1, aimAt(0, { act: true }), plain);
        expect(knocker.figures[0].will).toBeLessThan(1);
        expect(knocker.figures[0].far).toBe(false);
    });

    test('BURNED, IT GOES UP WHERE IT STANDS, in the firelight or out in the dark: it is there and then it is not, and not a step of it', () => {
        const R = C.watch.stare.rest;
        const took = [];
        for (const [range, degrees] of [[3.4, 90], [8.5, 180]]) {
            const night = withFigures([[range, degrees]], plain);
            const one = night.figures[0];
            const at = [one.x, one.z];
            const began = night.darkTime;
            const log = until(night, 'burst', 12, () => toward(one, { act: true }), plain);
            const types = typesOf(log);
            expect(types.filter((type) => type === 'burst')).toHaveLength(1);
            const burst = log[log.length - 1];
            took.push(burst.dark - began);
            // WHAT IS SAID OF IT, for the scream, the sparks and the fire
            // that is drawn on it where it stood (main.js).
            expect(burst.event).toEqual({
                type: 'burst', id: 0, kind: 'tall', by: 'light', range: expect.closeTo(range, 6),
                at: [at[0], C.figure.points.shoulder * one.size, at[1]],
                size: one.size, pose: 'stand', leg: null, seed: one.seed, away: false,
                // Which carving it was, and how far up a tree (2026-12-23).
                make: 'whole', up: 0
            });
            // NOT A STEP OF IT: nothing moved, and nothing walked away.
            for (const type of ['step', 'turned', 'broke', 'gone']) expect(types).not.toContain(type);
            // It is gone, and it will be back, soon.
            expect(one.state).toBe('waiting');
            expect(one.will).toBe(1);
            expect(one.reached).toBe(false);
            expect(one.at - night.darkTime).toBeGreaterThanOrEqual(R[0]);
            expect(one.at - night.darkTime).toBeLessThanOrEqual(R[1]);
            expect(N.standing(night)).toHaveLength(0);
            expect(N.ringed(night)).toBeNull();
        }
        // A near one is a short hold and a far one a longer one, and
        // neither is long.
        expect(took[0]).toBeLessThan(took[1]);
        expect(took[0]).toBeGreaterThan(0.8);
        expect(took[1]).toBeLessThan(3);
        // (And it is back in seconds, not half a minute: the woods are
        // never empty for long.)
        expect(R[0]).toBeGreaterThanOrEqual(4);
        expect(R[1]).toBeLessThanOrEqual(10);
    });

    test('A SMALL ONE GOES UP AT A TOUCH, AND THE TALLEST TAKES THE LONGEST', () => {
        const seconds = (kind) => {
            const night = withFigures([[6, 120, { kind }]], plain);
            const began = night.darkTime;
            const log = until(night, 'burst', 12, () => toward(night.figures[0], { act: true }), plain);
            expect(log[log.length - 1].event).toMatchObject({ type: 'burst', kind });
            return log[log.length - 1].dark - began;
        };
        const small = seconds('small');
        const tall = seconds('tall');
        const giant = seconds('giant');
        expect(small).toBeLessThan(tall * 0.5);
        expect(giant).toBeGreaterThan(tall * 1.3);
    });
});

// ---- What a hold is for -----------------------------------------------------------

describe('ONE BUTTON, TWO JOBS: what the action is held on is what it does, until it is let go', () => {
    const plain = bare();
    const onFire = (extra = {}) => ({ ...F.fireAim(C), act: false, ...extra });

    test('on the fire it puts a log on, on one of them it burns it, and on the dark it does nothing', () => {
        const night = withFigures([[6, 120]], plain);
        const one = night.figures[0];
        night.fire.fuel = 0.4;
        let log = run(night, 0.3, onFire({ act: true }), plain, null);
        expect(night.hold).toBe('feed');
        expect(night.press).toBe(false);
        expect(night.fire.feed).toBeGreaterThan(0);
        expect(one.will).toBe(1);
        // Let go, it is nothing's.
        run(night, 0.1, onFire(), plain, null);
        expect(night.hold).toBeNull();
        log = run(night, 0.3, toward(one, { act: true }), plain, null);
        expect(night.hold).toBe('burn');
        expect(night.press).toBe(true);
        expect(night.fire.feed).toBe(0);
        expect(typesOf(log)).not.toContain('fed');
        run(night, 0.1, up, plain, null);
        run(night, 0.5, { ...up, act: true }, plain, null);
        expect(night.hold).toBeNull();
        expect(night.fire.feed).toBe(0);
    });

    test('HELD AND CARRIED ACROSS, it is the fire\'s only while the view is on the fire, and one of theirs only while there is one', () => {
        const night = withFigures([[6, 120]], plain);
        const one = night.figures[0];
        night.fire.fuel = 0.4;
        const logs = night.fire.logs;
        run(night, 0.2, onFire({ act: true }), plain, null);
        expect(night.hold).toBe('feed');
        // Turned off the fire with the button still down: the log is
        // dropped (fire.js), and the hold is free to be for what is next.
        run(night, 0.2, { ...up, act: true }, plain, null);
        expect(night.hold).toBeNull();
        expect(night.fire.feed).toBe(0);
        expect(night.fire.logs).toBe(logs);
        // On to one of them, never having let go: it burns.
        const log = until(night, 'burst', 6, () => toward(one, { act: true }), plain, null);
        expect(log[log.length - 1].event.type).toBe('burst');
        // And with nothing left to burn, back on the fire, it feeds it.
        run(night, 0.2, onFire({ act: true }), plain, null);
        expect(night.hold).toBe('feed');
        expect(night.fire.feed).toBeGreaterThan(0);
    });

    test('A PRESS IS THE MOMENT IT GOES DOWN: held from before, it is not a press, and each new one is', () => {
        const night = withFigures([], plain);
        const seen = [];
        for (const act of [false, true, true, true, false, true, false, false, true]) {
            const was = night.actWas;
            N.stepNight(night, { ...up, act }, plain, woods);
            seen.push(act && !was);
            expect(night.actWas).toBe(act);
        }
        expect(seen).toEqual([false, true, false, false, false, true, false, false, true]);
    });
});

// ---- They fight the light ---------------------------------------------------------

describe('THEY FIGHT THE LIGHT (config `scare.strain`): while one burns the light gives out, and in each dark it runs at the seat', () => {
    const S = SC.strain;
    const fights = bare({ strain: true });
    /** Burn the first of a night's figures, following it, until one of
     *  `ends` is heard or `most` seconds: each step's events with where it
     *  stood and what it had left after them. */
    function duel(night, config, ends = ['burst', 'caught', 'grabbed'], most = 20, extra = {}) {
        const one = night.figures[0];
        const rows = [];
        for (let i = 0; i < most * 60; i++) {
            night.fire.fuel = 1;
            const before = { x: one.x, z: one.z, torch: night.torch };
            const events = N.stepNight(night, toward(one, { act: true, ...extra }), config, woods);
            rows.push({
                dark: night.darkTime, events, before, moved: one.x !== before.x || one.z !== before.z,
                torch: night.torch, choke: night.choke, range: rangeOf(one), will: one.will, focus: night.focus, hold: night.hold
            });
            if (events.some((event) => ends.includes(event.type))) break;
        }
        return rows;
    }
    const flickers = (rows) => rows.flatMap((row) => row.events.filter((event) => event.type === 'flicker').map((event) => ({ ...row, off: event.off })));

    test('the light goes and comes back, again and again, for as long as it burns: and it is nearer every time', () => {
        const night = withFigures([[9.5, 120]], fights);
        const one = night.figures[0];
        const began = night.darkTime;
        const rows = duel(night, fights);
        const last = rows[rows.length - 1];
        expect(last.events.map((event) => event.type)).toContain('burst');
        const seen = flickers(rows);
        // Off, on, off, on: at least twice, and never two alike in a row.
        expect(seen.length).toBeGreaterThanOrEqual(4);
        expect(seen.map((one_) => one_.off)).toEqual(seen.map((_, i) => i % 2 === 0));
        // The first of them a moment into the burn, not at once.
        expect(seen[0].dark - began).toBeGreaterThanOrEqual(S.first[0]);
        expect(seen[0].dark - began).toBeLessThanOrEqual(S.first[1] + 0.1);
        for (let i = 1; i < seen.length; i++) {
            const lasted = seen[i].dark - seen[i - 1].dark;
            const band = seen[i].off ? S.lit : S.dark;
            expect(lasted).toBeGreaterThanOrEqual(band[0] - 1e-9);
            expect(lasted).toBeLessThanOrEqual(band[1] + 2 / 60);
        }
        // NEARER EVERY TIME THE LIGHT COMES BACK, by no more than its steps.
        const back = seen.filter((one_) => !one_.off).map((one_) => one_.range);
        let from = 9.5;
        for (const range of back) {
            expect(range).toBeLessThan(from);
            expect(from - range).toBeLessThanOrEqual(S.steps * C.watch.step + 1e-9);
            from = range;
        }
        // It went up nearer than it was found, and not at the seat.
        const burst = last.events.find((event) => event.type === 'burst');
        expect(burst.range).toBeLessThan(9.5 - C.watch.step);
        expect(burst.range).toBeGreaterThan(C.figure.reach);
        expect(one.state).toBe('waiting');
    });

    test('NOTHING MOVES IN LIGHT, STILL: every step of it is taken with the flashlight out, one step long, and with its sound', () => {
        const night = withFigures([[9.5, 120]], fights);
        const rows = duel(night, fights);
        const moved = rows.filter((row) => row.moved);
        expect(moved.length).toBeGreaterThanOrEqual(2);
        for (const row of moved) {
            // The flashlight was out as it stepped: out already, or put out
            // in that step before anybody in it moved. And out after.
            const types = row.events.map((event) => event.type);
            const wentOut = types.indexOf('flicker') >= 0 && types.indexOf('flicker') < types.indexOf('step');
            expect(row.before.torch === false || wentOut).toBe(true);
            expect(row.torch).toBe(false);
            const steps = row.events.filter((event) => event.type === 'step');
            expect(steps).toHaveLength(1);
            expect(steps[0].run).toBe(true);
            expect(Math.hypot(steps[0].at[0] - row.before.x, steps[0].at[2] - row.before.z)).toBeLessThanOrEqual(C.watch.step + 1e-9);
        }
        // And no step that was not a move.
        expect(rows.filter((row) => row.events.some((event) => event.type === 'step')).length).toBe(moved.length);
    });

    test('THE FIRE GOES WITH IT, and a dark it is coming on in is no rest: what it had left, it has left when the light is back', () => {
        expect(S.dip).toBeGreaterThan(0.5);
        const night = withFigures([[9.5, 120]], fights);
        const rows = duel(night, fights);
        const dark = rows.filter((row) => row.torch === false);
        const lit = rows.filter((row) => row.torch !== false);
        expect(dark.length).toBeGreaterThan(10);
        for (const row of dark) expect(row.choke).toBe(S.dip);
        for (const row of lit) expect(row.choke).toBe(0);
        // The stage is told the same: the fire is that far down (`fireDown`).
        const probe = withFigures([[9.5, 120]], fights);
        duel(probe, fights, ['flicker'], 3);
        expect(probe.torch).toBe(false);
        expect(N.fireDown(probe)).toBeGreaterThanOrEqual(S.dip);
        expect(N.lightState(probe, up, fights).torch).toBe(false);
        // Its will is never more after a dark than before it...
        for (let i = 1; i < rows.length; i++) {
            if (rows[i].torch === false) expect(rows[i].will).toBeLessThanOrEqual(rows[i - 1].will);
        }
        // ...the hold is still a hold, the ring is still on it...
        for (const row of dark) expect(row.hold).toBe('burn');
        expect(N.ringed(probe)).toEqual({ figure: probe.figures[0], held: true });
        // ...and the beam comes back as it went: drawn in.
        for (const row of dark) expect(row.focus).toBeGreaterThan(0.9);
    });

    test('LET GO IN THE DARK OF IT, the ring is not on it: and the light comes back all the same', () => {
        const night = withFigures([[9.5, 120]], fights);
        const one = night.figures[0];
        duel(night, fights, ['flicker'], 3);
        expect(night.torch).toBe(false);
        N.stepNight(night, toward(one), fights, woods);
        expect(night.press).toBe(false);
        expect(N.ringed(night)).toBeNull();
        const log = run(night, S.dark[1] + 0.1, (now) => toward(now.figures[0]), fights);
        expect(only(log, 'flicker').map((entry) => entry.event.off)).toEqual([false]);
        expect(night.torch).toBe(true);
        expect(night.choke).toBe(0);
        // It is over a moment after, and the next burn begins afresh.
        run(night, S.rest + 0.1, (now) => toward(now.figures[0]), fights);
        expect(night.strain).toBeNull();
        expect(typesOf(run(night, 2, (now) => toward(now.figures[0]), fights))).not.toContain('flicker');
    });

    test('NEVER MORE THAN THREE FLASHES IN A SECOND (PRD 12), and a visitor who asks for less motion burns one under a steady light', () => {
        // The quickest it can go, by its own numbers.
        expect(1 / (S.dark[0] + S.lit[0])).toBeLessThan(2);
        const night = withFigures([[13, 120, { kind: 'caller' }]], fights);
        const back = flickers(duel(night, fights)).filter((one) => !one.off).map((one) => one.dark);
        expect(back.length).toBeGreaterThanOrEqual(2);
        for (const at of back) expect(back.filter((other) => other >= at && other < at + 1).length).toBeLessThanOrEqual(2);
        // Less motion.
        const still = withFigures([[9.5, 120]], fights);
        const rows = duel(still, fights, ['burst', 'caught', 'grabbed'], 20, { still: true });
        expect(flickers(rows)).toHaveLength(0);
        expect(rows.filter((row) => row.moved)).toHaveLength(0);
        expect(rows[rows.length - 1].events.map((event) => event.type)).toContain('burst');
        expect(still.strain).toBeNull();
        // And with the thing off, nobody's does.
        const off = bare();
        const plainNight = withFigures([[9.5, 120]], off);
        const calm = duel(plainNight, off);
        expect(flickers(calm)).toHaveLength(0);
        expect(calm.filter((row) => row.moved)).toHaveLength(0);
    });

    test('ONE THAT STANDS OFF AND KNOCKS DOES NOT COME IN FOR THIS, and the tallest takes its own count of steps', () => {
        const night = withFigures([[13, 120, { kind: 'caller' }]], fights);
        const rows = duel(night, fights);
        expect(flickers(rows).length).toBeGreaterThanOrEqual(2);
        expect(rows.filter((row) => row.moved)).toHaveLength(0);
        expect(rows[rows.length - 1].events.find((event) => event.type === 'burst').range).toBeCloseTo(13, 6);
        // (The config has the tallest at the same count as the rest just
        // now. Given one of its own, it takes that many.)
        const heavy = bare({ strain: true }, { strain: { ...S, heavy: 1 } });
        const stepsIn = (kind) => {
            const one = withFigures([[8, 120, { kind }]], heavy);
            const upTo = duel(one, heavy, ['burst', 'caught', 'grabbed'], 20);
            const first = flickers(upTo).filter((entry) => !entry.off)[0];
            return upTo.filter((row) => row.moved && row.dark <= first.dark).length;
        };
        expect(stepsIn('giant')).toBe(1);
        expect(stepsIn('tall')).toBe(S.steps);
    });

    test('FOUND TOO CLOSE, IT IS AT THE SEAT IN ONE DARK: it has hold of the visitor, as one that walked there has', () => {
        // (Found by a probe on 2026-12-20: a run could not grab, so one
        // that ran in through its own burning stood at the seat all night.)
        expect(S.stop).toBeLessThan(C.figure.reach);
        const both = bare({ strain: true, grabs: true });
        const night = withFigures([[2.2, 180]], both);
        const rows = duel(night, both);
        const last = rows[rows.length - 1];
        expect(last.events.map((event) => event.type)).toContain('grabbed');
        expect(last.before.torch).toBe(false);
        expect(last.range).toBeLessThan(C.figure.reach);
        expect(night.grab).not.toBeNull();
        expect(night.grab.id).toBe(0);
        // Whatever was under way is over: the lights are the night's again.
        expect(night.strain).toBeNull();
        expect(night.torch).toBe(true);
        expect(night.choke).toBe(0);
        expect(night.focus).toBe(0);
        // And with nobody thrown off in this night, that is the end of it.
        const lone = withFigures([[2.2, 180]], fights);
        const ended = duel(lone, fights);
        expect(ended[ended.length - 1].events.map((event) => event.type)).toContain('caught');
        expect(lone.phase).toBe('lost');
    });
});

// ---- A burning stick --------------------------------------------------------------

describe('A BURNING STICK SETS ALIGHT WHAT IT LANDS BESIDE (config `brand.catch`)', () => {
    const plain = bare();
    const B = C.brand;
    /** Throw one with this view and let it land: the events of the throw
     *  and of the two seconds after. */
    const thrown = (night, view, config = plain) => {
        night.fire.fuel = 1;
        const first = N.throwStick(night, view, config, woods);
        return [...first, ...run(night, 2, up, config).map((entry) => entry.event)];
    };

    test('THROWN AT ONE OF THEM, it comes down at its feet and not meters past it, and it goes up', () => {
        const night = withFigures([[6, 120]], plain);
        const one = night.figures[0];
        const at = [one.x, one.z];
        // A visitor looking at one of them is looking at its chest, and the
        // ground behind that is far past it.
        const view = toward(one, { pitch: 0 });
        expect(N.thrownAt(night, view, C)).toBeCloseTo(6 - B.short, 9);
        const events = thrown(night, view);
        const types = events.map((event) => event.type);
        expect(types.slice(0, 1)).toEqual(['thrown']);
        const landed = events.find((event) => event.type === 'landed');
        expect(Math.hypot(landed.at[0] - at[0], landed.at[2] - at[1])).toBeLessThan(B.catch);
        expect(Math.hypot(landed.at[0], landed.at[2])).toBeLessThan(6);
        const burst = events.find((event) => event.type === 'burst');
        expect(burst).toMatchObject({ id: 0, by: 'stick', kind: 'tall', size: one.size });
        expect([burst.at[0], burst.at[2]]).toEqual(at);
        expect(types.indexOf('burst')).toBe(types.indexOf('landed') + 1);
        // Gone, to come again, as one the flashlight burned is.
        expect(one.state).toBe('waiting');
        expect(one.at - night.darkTime).toBeLessThanOrEqual(C.watch.stare.rest[1]);
        expect(N.standing(night)).toHaveLength(0);
        // The stick lies where it fell and burns on (brands.js).
        expect(night.brands).toHaveLength(1);
    });

    test('it needs no flashlight on it and no hold, it reaches past the flashlight\'s burn, and two standing together both go up', () => {
        expect(B.far).toBeLessThanOrEqual(C.watch.stare.reach);
        expect(B.far).toBeLessThan(C.watch.first[0]);
        // Two of them a meter apart, in the dark behind.
        const night = withFigures([[6, 176], [6.2, 186]], plain);
        const [a, b] = night.figures;
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(B.catch);
        const events = thrown(night, toward(a, { pitch: 0 }));
        const bursts = events.filter((event) => event.type === 'burst');
        expect(bursts.map((event) => event.id).sort()).toEqual([0, 1]);
        for (const event of bursts) expect(event.by).toBe('stick');
        expect(night.figures.every((figure) => figure.state === 'waiting')).toBe(true);
    });

    test('BESIDE ONE IS NOT AT ONE: thrown wide it lands where the view meets the ground, and one out of its reach stands', () => {
        const night = withFigures([[6, 120]], plain);
        const one = night.figures[0];
        // The view a figure's width and more to the side of it.
        const wide = toward(one, { pitch: 0 });
        wide.yaw += Math.atan2(B.aim * one.size, 6) + 0.08;
        expect(N.thrownAt(night, wide, C)).toBeNull();
        // Over its head, and under its feet.
        expect(N.thrownAt(night, toward(one, { pitch: 0.6 }), C)).toBeNull();
        expect(N.thrownAt(night, toward(one, { pitch: -0.6 }), C)).toBeNull();
        // Nobody out there at all.
        expect(N.thrownAt(withFigures([], plain), wide, C)).toBeNull();
        // Of two in a line, the nearer.
        const line = withFigures([[8, 120], [5, 120]], plain);
        expect(N.thrownAt(line, toward(line.figures[0], { pitch: 0 }), C)).toBeCloseTo(5 - B.short, 9);
        // One that has not come yet is not there to throw at.
        line.figures[1].state = 'waiting';
        expect(N.thrownAt(line, toward(line.figures[0], { pitch: 0 }), C)).toBeCloseTo(8 - B.short, 9);
        // Thrown level and wide of it, the stick goes long (brands.js) and
        // the one it passed is as it was.
        const far = withFigures([[4.2, 120]], plain);
        const off = toward(far.figures[0], { pitch: 0 });
        off.yaw += 0.5;
        const events = thrown(far, off);
        const landed = events.find((event) => event.type === 'landed');
        expect(Math.hypot(landed.at[0] - far.figures[0].x, landed.at[2] - far.figures[0].z)).toBeGreaterThan(B.catch);
        expect(events.map((event) => event.type)).not.toContain('burst');
        expect(far.figures[0].state).toBe('coming');
        expect(far.figures[0].will).toBe(1);
    });

    test('WITH THE THING OFF (`brand.catch` of nothing) a stick is a light and no more, and is thrown where the view meets the ground', () => {
        const off = { ...plain, brand: { ...B, catch: 0 } };
        const night = withFigures([[6, 120]], off);
        const one = night.figures[0];
        const view = toward(one, { pitch: 0 });
        expect(N.thrownAt(night, view, off)).toBeNull();
        const events = thrown(night, view, off);
        expect(events.map((event) => event.type)).toContain('landed');
        expect(events.map((event) => event.type)).not.toContain('burst');
        expect(one.state).toBe('coming');
    });
});

// ---- The night's pieces, each by itself -------------------------------------------

describe('EVERY LIGHT OUT (config `scare.blackout`): three quick knocks, and then the dark', () => {
    const B = SC.blackout;
    const alone = bare();

    test('the warning, the dark, one of them running in it, and the lights back: in that order, and the fire is as dark as the flashlight', () => {
        const night = withFigures([[10, 150]], alone, { scare: 'blackout' });
        const one = night.figures[0];
        expect(night.only).toBe('blackout');
        const log = run(night, SC.deck.only + B.warn + B.dark + B.rise + 3, up, alone);
        const types = typesOf(log);
        const at = (type) => log.find((entry) => entry.event.type === type);
        expect(types.filter((type) => type === 'raps')).toHaveLength(1);
        expect(types.filter((type) => type === 'blackout')).toHaveLength(1);
        expect(types.filter((type) => type === 'relit')).toHaveLength(1);
        // THE KNOCKS COME FROM THE ONE THAT WILL RUN.
        expect(Math.hypot(at('raps').event.at[0] - Math.sin(150 * DEG) * 10, at('raps').event.at[2] + Math.cos(150 * DEG) * 10)).toBeLessThan(1.5);
        // A second's warning, and then the dark for as long as it says.
        expect(at('blackout').time - at('raps').time).toBeCloseTo(B.warn, 1);
        expect(at('relit').time - at('blackout').time).toBeCloseTo(B.dark, 1);
        expect(at('blackout').torch).toBe(false);
        expect(at('blackout').snuff).toBe(1);
        expect(at('relit').torch).toBe(true);
        // IT RAN IN THE DARK AND AT NO OTHER TIME. Every step it took was
        // with both lights out.
        const steps = only(log, 'step');
        expect(steps.length).toBeGreaterThan(5);
        for (const step of steps) {
            expect(step.event.run).toBe(true);
            expect(step.torch).toBe(false);
            expect(step.snuff).toBe(1);
            expect(step.time).toBeGreaterThan(at('blackout').time);
            expect(step.time).toBeLessThan(at('relit').time);
        }
        // Close, and not within reach: this piece by itself catches nobody.
        expect(rangeOf(one)).toBeGreaterThanOrEqual(B.stop[0] - 1e-9);
        expect(rangeOf(one)).toBeLessThan(B.stop[1] + C.watch.step);
        expect(types).not.toContain('caught');
        expect(types).not.toContain('grabbed');
        // The fire comes back, and the piece is over.
        expect(night.snuff).toBe(0);
        expect(night.blackout).toBeNull();
        expect(night.torch).toBe(true);
        // And with the fire back, it is held where it stands.
        expect(one.held).toBe(true);
    });

    test('THE FIRE IS DARK TO THE RULE AND NOT ONLY TO THE EYE: while it lasts nothing is held by it, and the stage is told the same', () => {
        const night = withFigures([[4, 90]], alone, { scare: 'blackout' });
        const one = night.figures[0];
        run(night, SC.deck.only - 0.5, up, alone);
        expect(one.held).toBe(true);
        run(night, 0.5 + B.warn + 0.3, up, alone);
        expect(night.snuff).toBe(1);
        expect(N.fireDown(night)).toBe(1);
        expect(N.lightState(night, up, alone).dip).toBe(1);
        expect(N.lightState(night, up, alone).torch).toBe(false);
        expect(one.held).toBe(false);
    });

    test('WITH NOBODY NEAR, ONE IS BROUGHT ON: the next of the night, from close by, in the dark', () => {
        const night = withFigures([], alone, { scare: 'blackout' });
        const waiting = W.createWatcher(3, 9999, 4321);
        waiting.size = 1;
        night.figures.push(waiting);
        const log = run(night, SC.deck.only + B.warn + B.dark + B.rise + 1, up, alone);
        const arrived = log.find((entry) => entry.event.type === 'arrived');
        expect(arrived).toBeDefined();
        expect(arrived.torch).toBe(false);
        const [x, , z] = arrived.event.at;
        expect(Math.hypot(x, z)).toBeGreaterThanOrEqual(B.from[0] - 1e-9);
        expect(Math.hypot(x, z)).toBeLessThanOrEqual(B.from[1] + 1e-9);
        expect(waiting.state).toBe('coming');
        expect(only(log, 'step').length).toBeGreaterThan(5);
        expect(rangeOf(waiting)).toBeLessThan(B.from[0]);
        expect(rangeOf(waiting)).toBeGreaterThanOrEqual(B.stop[0] - 1e-9);
    });

    test('in a night of its own it is not in the first of the dark, and one that knocks is never the one that runs', () => {
        expect(B.after).toBeGreaterThanOrEqual(20);
        // (It is never a night's first piece, so the deck never has it
        // before the second hour turns, which is later than that. The
        // wait is for a night whose deck is not the deck's own.)
        for (const level of Object.values(C.levels)) expect(X.hourAt(2, level, C.arc)).toBeGreaterThan(B.after);
        // A night whose deck has it early waits for it.
        // (With a shorter wait than the night's, so this is seconds.)
        const wait = 14;
        const early = {
            ...bare({ pieces: true }),
            levels: { ...C.levels, easy: { ...C.levels.easy, scares: ['blackout'] } },
            scare: { ...SC, blackout: { ...B, after: wait } }
        };
        const night = withFigures([[12, 0, { kind: 'caller' }]], early);
        // Its deck has it due at once.
        night.deck = [{ kind: 'blackout', at: 5 }];
        const log = run(night, wait + 8, up, early);
        const raps = log.find((entry) => entry.event.type === 'raps');
        expect(raps).toBeDefined();
        expect(raps.dark).toBeGreaterThanOrEqual(wait);
        expect(raps.dark).toBeLessThan(wait + 1);
        expect(night.figures[0].run).toBe(0);
        expect(only(log, 'step')).toHaveLength(0);
    });
});

describe('THE WOODS GO QUIET (config `scare.silence`), and then one knock, right behind', () => {
    const Q = SC.silence;
    const alone = bare({ calls: true });

    test('the sound falls away, nobody makes one for as long as it is gone, and the knock is behind wherever the visitor is looking', () => {
        const night = withFigures([[14, 120], [16, -60]], alone, { scare: 'silence' });
        for (const figure of night.figures) figure.timer = 0.4;
        const facing = aimAt(40);
        const log = run(night, SC.deck.only + Q.fall + Q.quiet[1] + Q.lift + 2, { ...facing, pitch: 1.2 }, alone, 0.02);
        const hush = log.find((entry) => entry.event.type === 'hush');
        const slam = log.find((entry) => entry.event.type === 'slam');
        expect(hush).toBeDefined();
        expect(slam).toBeDefined();
        expect(hush.dark - log[0].dark).toBeGreaterThan(SC.deck.only - 1);
        // As long as it says, and no longer.
        expect(slam.time - hush.time).toBeGreaterThanOrEqual(Q.fall + Q.quiet[0] - 0.05);
        expect(slam.time - hush.time).toBeLessThanOrEqual(Q.fall + Q.quiet[1] + 0.05);
        // NOT A SOUND FROM ANY OF THEM IN IT. They were walking before.
        const theirs = (entry) => ['step', 'call', 'knock', 'breath'].includes(entry.event.type);
        expect(log.filter((entry) => theirs(entry) && entry.time < hush.time).length).toBeGreaterThan(2);
        expect(log.filter((entry) => theirs(entry) && entry.time > hush.time + 0.05 && entry.time < slam.time)).toHaveLength(0);
        // RIGHT BEHIND: an arm's length, opposite the view.
        const [x, , z] = slam.event.at;
        expect(Math.hypot(x, z)).toBeCloseTo(Q.behind, 6);
        expect(Q.behind).toBeLessThan(1.2);
        expect(Math.cos(Math.atan2(x, -z) - 40 * DEG)).toBeCloseTo(-1, 6);
        // And the woods come back.
        expect(night.hushed).toBeNull();
        expect(night.stillness).toBe(0);
    });

    test('the stillness rises to all of it and falls away after, and it is a knock like any other: the fire is drawn down and they are set stepping', () => {
        const night = withFigures([[4.2, 95]], alone, { scare: 'silence' });
        const one = night.figures[0];
        let most = 0;
        let drawn = 0;
        let slamAt = null;
        const from = rangeOf(one);
        const seen = [];
        for (let i = 0; i < 60 * (SC.deck.only + Q.fall + Q.quiet[1] + Q.lift + 3); i++) {
            night.fire.fuel = 1;
            for (const event of N.stepNight(night, up, alone, woods)) {
                seen.push(event.type);
                if (event.type === 'slam') slamAt = night.time;
            }
            most = Math.max(most, night.stillness);
            if (slamAt !== null) drawn = Math.max(drawn, night.drawn);
            if (slamAt === null) expect(night.drawn).toBe(0);
        }
        expect(most).toBe(1);
        expect(night.stillness).toBe(0);
        expect(drawn).toBe(C.watch.caller.draw.most);
        // ONE KNOCK, ONE STEP: the one the fire was holding took one.
        expect(seen.filter((type) => type === 'step')).toHaveLength(1);
        expect(rangeOf(one)).toBeLessThan(from - 0.1);
        expect(rangeOf(one)).toBeGreaterThan(from - C.watch.step * 1.5);
    });
});

describe('THE TENT IS SHAKEN (config `scare.lure`): a visitor who turns to look has taken the light off the rest', () => {
    const U = SC.lure;
    const alone = bare();
    const tentAt = Math.atan2(woods.tent.x, -woods.tent.z);

    test('three times, at the tent, a moment apart', () => {
        const night = withFigures([], alone, { scare: 'lure' });
        const log = run(night, SC.deck.only + U.shakes * U.every[1] + 2, up, alone);
        const shakes = only(log, 'shake');
        expect(shakes).toHaveLength(U.shakes);
        for (const shake of shakes) {
            expect(shake.event.at[0]).toBe(woods.tent.x);
            expect(shake.event.at[2]).toBe(woods.tent.z);
        }
        for (let i = 1; i < shakes.length; i++) {
            expect(shakes[i].time - shakes[i - 1].time).toBeGreaterThanOrEqual(U.every[0] - 0.05);
            expect(shakes[i].time - shakes[i - 1].time).toBeLessThanOrEqual(U.every[1] + 0.05);
        }
        expect(night.lure).toBeNull();
    });

    test('ONE WHO LOOKS: when the shaking stops each of them that is free runs a few steps, and that is heard', () => {
        // Two out in the dark on the far side from the tent, and a fire too
        // low to hold either.
        const away = tentAt / DEG + 180;
        const night = withFigures([[12, away - 20], [13, away + 25]], alone, { scare: 'lure' });
        const from = night.figures.map(rangeOf);
        const looking = { yaw: tentAt, pitch: 0.02, act: false };
        const log = run(night, SC.deck.only + U.shakes * U.every[1] + 3, looking, alone, 0.02);
        expect(only(log, 'shake')).toHaveLength(U.shakes);
        expect(only(log, 'rush')).toHaveLength(1);
        const ran = only(log, 'step').filter((entry) => entry.event.run);
        expect(ran.length).toBeGreaterThan(U.steps);
        expect(ran.length).toBeLessThanOrEqual(U.steps * 2);
        // Not until it stopped.
        const lastShake = only(log, 'shake')[U.shakes - 1];
        for (const step of ran) expect(step.time).toBeGreaterThan(lastShake.time);
        night.figures.forEach((figure, i) => {
            expect(rangeOf(figure)).toBeLessThan(from[i] - (U.steps - 2) * C.watch.step);
            expect(rangeOf(figure)).toBeGreaterThanOrEqual(SC.rush.stop - 1e-9);
        });
    });

    test('ONE WHO DOES NOT HAS LOST NOTHING: nobody runs', () => {
        const away = tentAt / DEG + 180;
        const night = withFigures([[12, away - 20], [13, away + 25]], alone, { scare: 'lure' });
        const elsewhere = { yaw: tentAt + (U.looked + 20 * DEG), pitch: 1.2, act: false };
        const log = run(night, SC.deck.only + U.shakes * U.every[1] + 3, elsewhere, alone, 0.02);
        expect(only(log, 'shake')).toHaveLength(U.shakes);
        expect(typesOf(log)).not.toContain('rush');
        expect(only(log, 'step').some((entry) => entry.event.run)).toBe(false);
    });
});

// ---- The hour's own: a pack, a pair, and the wind at the fire -------------------

describe('A PACK (config `scare.pack`): small ones, more of them than one flashlight can hold', () => {
    const packs = (level = 'easy') => ({
        ...bare({ pieces: true }),
        levels: { ...C.levels, [level]: { ...C.levels[level], scares: ['pack'] } }
    });

    test('as many as the level says, small, a breath apart, each from the dark and under the rule from its first moment', () => {
        const config = packs();
        const night = withFigures([], config);
        night.deck = [{ kind: 'pack', at: night.darkTime }];
        const log = run(night, 3, up, config);
        const pack = only(log, 'pack');
        expect(pack).toHaveLength(1);
        expect(pack[0].event.count).toBe(C.levels.easy.pack);
        const came = only(log, 'arrived');
        expect(came).toHaveLength(C.levels.easy.pack);
        for (let i = 1; i < came.length; i++) {
            expect(came[i].dark - came[i - 1].dark).toBeGreaterThanOrEqual(SC.pack.apart - 2 / 60);
        }
        expect(night.figures).toHaveLength(C.levels.easy.pack);
        for (const figure of night.figures) {
            expect(figure.kind).toBe('small');
            expect(figure.guest).toBe(true);
            expect(figure.size).toBe(C.watch.kinds.small.size);
        }
        // Out where any of them begins, outside the flashlight's burn, and
        // no two from the same place.
        const places = came.map((entry) => [entry.event.at[0], entry.event.at[2]]);
        for (const [x, z] of places) {
            expect(Math.hypot(x, z)).toBeGreaterThan(C.watch.stare.reach);
            expect(Math.hypot(x, z)).toBeLessThanOrEqual(C.watch.from[1] + 1e-9);
        }
        for (let i = 0; i < places.length; i++) {
            for (let j = i + 1; j < places.length; j++) {
                expect(Math.hypot(places[i][0] - places[j][0], places[i][1] - places[j][1])).toBeGreaterThan(1);
            }
        }
        // They are quick: three seconds on, each has come in from there.
        for (const figure of night.figures) expect(rangeOf(figure)).toBeLessThan(C.watch.from[1]);
        expect(night.deck).toEqual([]);
    });

    test('ONE OF AN HOUR\'S OWN COMES ONCE: burned, it is gone for the night, and the night\'s own come again', () => {
        const config = packs();
        const night = withFigures([[6, 120]], config);
        night.deck = [{ kind: 'pack', at: night.darkTime }];
        const own = night.figures[0];
        // (Three seconds in the dark, so that they have come inside what
        // the flashlight can burn.)
        run(night, 3, up, config);
        const guests = night.figures.filter((figure) => figure.guest).sort((a, b) => rangeOf(a) - rangeOf(b));
        expect(guests).toHaveLength(C.levels.easy.pack);
        expect(rangeOf(guests[0])).toBeLessThan(C.watch.stare.reach);
        // (Whichever of the pack the light burns first: two of them may
        // stand in one beam.)
        const log = until(night, 'burst', 8, () => toward(guests[0], { act: true }), config);
        const burnt = log[log.length - 1].event;
        expect(burnt.type).toBe('burst');
        expect(guests.map((figure) => figure.id)).toContain(burnt.id);
        expect(night.figures.some((figure) => figure.id === burnt.id)).toBe(false);
        expect(night.figures.filter((figure) => figure.guest).length).toBeLessThan(C.levels.easy.pack);
        // The night's own, burned, waits to come back.
        const log2 = until(night, 'burst', 8, () => toward(own, { act: true }), config);
        expect(log2[log2.length - 1].event).toMatchObject({ type: 'burst', id: own.id });
        expect(night.figures).toContain(own);
        expect(own.state).toBe('waiting');
        expect(own.done).toBe(false);
    });

    test('a harder night\'s is bigger, and with the kinds off they are the tall ones', () => {
        for (const level of ['medium', 'hard']) {
            const config = packs(level);
            const night = N.createNight(config, level, { seed: 5, lesson: false });
            let guard = 0;
            while (night.phase !== 'dark' && guard++ < 6000) N.stepNight(night, up, config, woods);
            night.figures.length = 0;
            night.knocks.length = 0;
            night.deck = [{ kind: 'pack', at: night.darkTime }];
            const log = run(night, 0.2, up, config);
            expect(only(log, 'pack')[0].event.count).toBe(C.levels[level].pack);
            expect(night.figures).toHaveLength(C.levels[level].pack);
        }
        const plainKinds = { ...packs(), play: { ...packs().play, kinds: false } };
        const night = withFigures([], plainKinds);
        night.deck = [{ kind: 'pack', at: night.darkTime }];
        run(night, 0.2, up, plainKinds);
        expect(night.figures.map((figure) => figure.kind)).toEqual(Array(C.levels.easy.pack).fill('tall'));
    });
});

describe('A PAIR (config `scare.twins`): two at the same moment, on opposite sides, close', () => {
    const T = SC.twins;
    const pairs = { ...bare({ pieces: true }), levels: { ...C.levels, easy: { ...C.levels.easy, scares: ['twins'] } } };
    const bearing = (figure) => Math.atan2(figure.x, -figure.z);
    const apart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

    test('two tall ones in the same step, each to a side of the view, so that turning to one turns away from the other', () => {
        const spans = [];
        for (const seed of [3, 5, 8, 13, 21, 34]) {
            // (A low fire, so there is dark ground near on every side.)
            const night = withFigures([], pairs, { seed });
            night.deck = [{ kind: 'twins', at: night.darkTime }];
            const view = aimAt(40);
            const log = run(night, 1 / 60, view, pairs, 0.3);
            const twins = only(log, 'twins');
            expect(twins).toHaveLength(1);
            expect(twins[0].event.count).toBe(2);
            expect(only(log, 'arrived')).toHaveLength(2);
            const [a, b] = night.figures;
            expect(night.figures).toHaveLength(2);
            for (const figure of [a, b]) {
                expect(figure.kind).toBe('tall');
                expect(figure.guest).toBe(true);
                expect(figure.state).toBe('coming');
                expect(rangeOf(figure)).toBeGreaterThanOrEqual(T.from[0] - 1e-9);
                expect(rangeOf(figure)).toBeLessThanOrEqual(T.from[1] + 1e-9);
                // Neither is in the middle of the view, or right behind it.
                expect(apart(bearing(figure), view.yaw)).toBeGreaterThan(T.beside - T.spread - 1e-6);
                expect(apart(bearing(figure), view.yaw)).toBeLessThan(Math.PI - (T.beside - T.spread) + 1e-6);
            }
            // On opposite sides of the seat: no beam is on both.
            expect(apart(bearing(a), bearing(b))).toBeGreaterThan(Math.PI - 2 * T.spread - 1e-6);
            // A PAIR IS A PAIR (2026-12-23): whichever carving the first of
            // them is, the other is too.
            expect(C.figure.makes).toContain(a.make);
            expect(b.make).toBe(a.make);
            spans.push(Math.sign(Math.sin(bearing(a) - view.yaw)));
            // The sound is where the first of them is.
            expect([twins[0].event.at[0], twins[0].event.at[2]]).toEqual([a.x, a.z]);
        }
        // Not always the same side first.
        expect(new Set(spans).size).toBe(2);
    });

    test('NEVER PUT DOWN IN LIGHT: with no dark ground that near, the piece waits, and after its patience is let go', () => {
        // (A sky lit for as long as that is no night's: it is what a stroke
        // of lightning is for a moment, and lightning holds everything.)
        const night = withFigures([], pairs);
        night.deck = [{ kind: 'twins', at: night.darkTime }];
        const lit = aimAt(40, { flash: 1 });
        let log = run(night, SC.deck.patience - 1, lit, pairs);
        expect(typesOf(log)).not.toContain('twins');
        expect(typesOf(log)).not.toContain('arrived');
        expect(night.figures).toHaveLength(0);
        expect(night.guests).toBe(0);
        // It is still waiting, and would come with the dark.
        expect(night.deck).toHaveLength(1);
        const dark = withFigures([], pairs);
        dark.deck = [{ kind: 'twins', at: dark.darkTime }];
        run(dark, 1, lit, pairs);
        expect(typesOf(run(dark, 0.1, aimAt(40), pairs))).toContain('twins');
        // Kept waiting past its patience, it is let go.
        log = run(night, 1.5, lit, pairs);
        expect(night.deck).toEqual([]);
        expect(typesOf(run(night, 1, aimAt(40), pairs))).not.toContain('twins');
    });
});

describe('THE WIND AT THE FIRE (config `scare.gutter`): a gust lays it down to its embers, and it comes back', () => {
    const G = SC.gutter;
    const gusts = { ...bare({ pieces: true }), levels: { ...C.levels, easy: { ...C.levels.easy, scares: ['gutter'] } } };

    test('down over a moment, down for some seconds, and back: nothing is burned up by it, and it is seen', () => {
        const night = withFigures([], gusts);
        night.deck = [{ kind: 'gutter', at: night.darkTime }];
        const logs = night.fire.logs;
        const began = night.darkTime;
        const rows = [];
        const heard = [];
        for (let i = 0; i < 60 * (G.fall + G.low[1] + G.rise + 1); i++) {
            night.fire.fuel = 0.8;
            for (const event of N.stepNight(night, up, gusts, woods)) heard.push({ type: event.type, at: night.darkTime - began });
            rows.push({ at: night.darkTime - began, gutted: night.gutted, down: N.fireDown(night), gust: night.gust });
        }
        expect(heard.filter((one) => one.type === 'gutter')).toHaveLength(1);
        expect(heard.find((one) => one.type === 'gutter').at).toBeLessThan(0.05);
        // It falls, and does not drop.
        const falling = rows.filter((row) => row.at < G.fall - 0.02);
        for (let i = 1; i < falling.length; i++) expect(falling[i].gutted).toBeGreaterThan(falling[i - 1].gutted);
        expect(falling[0].gutted).toBeLessThan(0.05);
        // Down, it is down to that much, for `low` seconds.
        const most = Math.max(...rows.map((row) => row.gutted));
        expect(most).toBe(G.most);
        const low = rows.filter((row) => row.gutted === G.most);
        const lasted = low[low.length - 1].at - low[0].at;
        expect(lasted).toBeGreaterThanOrEqual(G.low[0] - 0.05);
        expect(lasted).toBeLessThanOrEqual(G.low[1] + 0.05);
        // The rule and the stage are told the same thing (`fireDown`), and
        // the flames are laid over as a gust lays them.
        for (const row of low) {
            expect(row.down).toBeGreaterThanOrEqual(G.most);
            expect(row.gust).toBeGreaterThanOrEqual(G.most);
        }
        // Back, and said to be, once, as it begins to rise.
        const back = heard.filter((one) => one.type === 'rekindled');
        expect(back).toHaveLength(1);
        expect(back[0].at).toBeGreaterThan(low[low.length - 1].at - 0.02);
        expect(rows[rows.length - 1].gutted).toBe(0);
        expect(night.gutter).toBeNull();
        // The wood is as it was.
        expect(night.fire.logs).toBe(logs);
    });

    test('WHAT THE FIRE WAS HOLDING IS THE FLASHLIGHT\'S TO HOLD: one stopped at its edge steps while it is down, and stops when it is back', () => {
        expect(G.most).toBeGreaterThan(0.5);
        expect(G.most).toBeLessThan(1);
        // Beside the seat, in a full fire's light.
        const night = withFigures([[4, 90, { timer: 0.1 }]], gusts);
        const one = night.figures[0];
        let log = run(night, 2, up, gusts);
        expect(one.held).toBe(true);
        expect(only(log, 'step')).toHaveLength(0);
        const from = rangeOf(one);
        night.deck = [{ kind: 'gutter', at: night.darkTime }];
        log = run(night, G.fall + G.low[0], up, gusts);
        expect(only(log, 'step').length).toBeGreaterThan(0);
        expect(rangeOf(one)).toBeLessThan(from);
        // Every step of it with the fire down.
        for (const entry of only(log, 'step')) expect(entry.gutted).toBeGreaterThan(0.3);
    });
});

// ---- A grab, shaken off -----------------------------------------------------------

describe('ONE OF THEM AT THE SEAT IS SHAKEN OFF, BY PRESSING (config `scare.grab`)', () => {
    const G = SC.grab;
    const grabs = bare({ grabs: true });
    /** A dark night with one of them a step from the seat, behind it, and
     *  the fire's light gone for the moment (as a knock takes it, or three
     *  of them): so there is a fire to lose, and nothing holding it off. */
    const cornered = (config, others = []) => {
        const night = withFigures([[C.figure.reach + C.watch.step * 0.8, 180], ...others], config);
        night.figures[0].timer = 0.2;
        night.snuff = 1;
        return night;
    };
    /** One of them has hold: the night a moment after. */
    const grabbed = (config = grabs, others = [], fuel = 0.6) => {
        const night = cornered(config, others);
        night.fire.fuel = fuel;
        const log = until(night, 'grabbed', 2, () => up, config, null);
        if (!night.grab) throw new Error(`nobody had hold: ${typesOf(log).join()}`);
        return night;
    };
    /** A visitor who presses `rate` times a second, down for half of each. */
    const pressing = (rate) => {
        let tick = 0;
        const every = Math.round(60 / rate);
        return () => ({ ...up, act: tick++ % every < every / 2 });
    };

    test('HOW HARD EACH IS: the first a few presses in a few seconds, each after it more presses in less time, and never no time at all', () => {
        expect(N.shakeFor(0, G)).toEqual({ need: G.need, window: G.window });
        expect(N.shakeFor(1, G)).toEqual({ need: G.need + G.more, window: G.window - G.less });
        expect(N.shakeFor(-3, G)).toEqual(N.shakeFor(0, G));
        for (let n = 1; n < 12; n++) {
            expect(N.shakeFor(n, G).need).toBeGreaterThan(N.shakeFor(n - 1, G).need);
            expect(N.shakeFor(n, G).window).toBeLessThanOrEqual(N.shakeFor(n - 1, G).window);
            expect(N.shakeFor(n, G).window).toBeGreaterThanOrEqual(G.shortest);
        }
        expect(N.shakeFor(40, G).window).toBe(G.shortest);
        // The first is two presses a second, which anybody can do.
        expect(G.need / G.window).toBeLessThan(2);
        // NOBODY IS SHUT OUT OF THE FIRST: a button held down, and never
        // pressed, is worth `hold` presses a second, and that shakes the
        // first off with a second to spare. No later one, by that alone
        // (with the one press that putting it down is).
        const byHolding = (count) => G.hold * N.shakeFor(count, G).window / N.shakeFor(count, G).need;
        expect(N.shakeFor(0, G).window - G.need / G.hold).toBeGreaterThanOrEqual(0.8);
        expect(byHolding(1) + 1 / N.shakeFor(1, G).need).toBeLessThan(0.97);
        expect(byHolding(2)).toBeLessThan(byHolding(1));
    });

    test('it is not the end: the night stops for it, each press is one of what it takes, and then it is gone and the rest are driven back', () => {
        const night = grabbed(grabs, [[9, 60]]);
        expect(night.phase).toBe('dark');
        expect(night.grabs).toBe(1);
        expect(night.grab).toMatchObject({ id: 0, age: 0, shake: 0, need: G.need, window: G.window, presses: 0 });
        expect(N.grabber(night)).toBe(night.figures[0]);
        // NOTHING ELSE HAPPENS WHILE IT HAS HOLD: the night's clock is
        // stopped, and not an event comes out of it.
        const held = night.darkTime;
        const other = [night.figures[1].x, night.figures[1].z];
        const burnt = night.fire.fuel;
        let log = run(night, G.lead + 0.5, up, grabs, null);
        expect(log).toHaveLength(0);
        expect(night.darkTime).toBe(held);
        expect(night.fire.fuel).toBe(burnt);
        expect([night.figures[1].x, night.figures[1].z]).toEqual(other);
        // EACH PRESS IS HEARD, and says how far along it is.
        const shares = [];
        const tap = () => {
            const down = N.stepNight(night, { ...up, act: true }, grabs, woods);
            if (night.grab) expect(N.stepNight(night, up, grabs, woods)).toEqual([]);
            return down;
        };
        let events = [];
        for (let i = 0; i < G.need - 1; i++) {
            events = tap();
            expect(events.map((event) => event.type)).toEqual(['shook']);
            shares.push(events[0].share);
        }
        for (let i = 1; i < shares.length; i++) expect(shares[i]).toBeGreaterThan(shares[i - 1]);
        expect(shares[0]).toBeGreaterThanOrEqual(1 / G.need);
        expect(night.grab.presses).toBe(G.need - 1);
        expect(night.grab).not.toBeNull();
        // The last of them.
        events = tap();
        expect(events.map((event) => event.type)).toEqual(['shook', 'driven', 'freed']);
        expect(events[0].share).toBe(1);
        expect(events[2]).toEqual({ type: 'freed', grabs: 1 });
        expect(night.grab).toBeNull();
        expect(N.grabber(night)).toBeNull();
        expect(night.phase).toBe('dark');
        // The one that had hold is gone, to come again. The other is going.
        expect(night.figures[0].state).toBe('waiting');
        expect(night.figures[0].at).toBeGreaterThanOrEqual(night.darkTime + G.rest[0] - 1e-9);
        expect(night.figures[1].state).toBe('going');
        expect(night.figures[1].driven).toBe(true);
        // And there is a moment's peace.
        expect(night.calmTill).toBeCloseTo(night.darkTime + G.calm, 6);
    });

    test('NOTHING COUNTS UNTIL IT IS SEEN TO HAVE HOLD, and a button held down is one press and a slow push after', () => {
        const night = grabbed();
        // Hammered in the first moment, before its face is there.
        const early = pressing(15);
        for (let i = 0; i < Math.floor(G.lead * 60) - 1; i++) N.stepNight(night, early(), grabs, woods);
        expect(night.grab.presses).toBe(0);
        expect(night.grab.shake).toBe(0);
        N.stepNight(night, up, grabs, woods);
        N.stepNight(night, up, grabs, woods);
        // Held, and kept held.
        const first = N.stepNight(night, { ...up, act: true }, grabs, woods);
        expect(first.map((event) => event.type)).toEqual(['shook']);
        const after = night.grab.shake;
        const log = run(night, 1, { ...up, act: true }, grabs, null);
        expect(only(log, 'shook')).toHaveLength(0);
        expect(night.grab.presses).toBe(1);
        expect((night.grab.shake - after) * G.need).toBeCloseTo(G.hold, 1);
    });

    test('HELD AND NOTHING ELSE, THE FIRST IS SHAKEN OFF: and the second is not, by that alone', () => {
        const night = grabbed();
        const log = run(night, G.lead + G.window + 0.2, { ...up, act: true }, grabs, null);
        expect(typesOf(log)).toContain('freed');
        expect(typesOf(log)).not.toContain('caught');
        expect(night.phase).toBe('dark');
        // The second: a second one, a step away, in the dark.
        night.calmTill = 0;
        night.snuff = 1;
        night.figures.push(Object.assign(W.createWatcher(8, 0, 888), {
            state: 'coming', x: 0, z: C.figure.reach + C.watch.step * 0.8, timer: 0.2
        }));
        until(night, 'grabbed', 2, () => up, grabs, 0);
        expect(night.grab).toMatchObject({ id: 8, need: G.need + G.more, window: G.window - G.less });
        expect(night.grabs).toBe(2);
        const log2 = run(night, G.lead + G.window + 0.2, { ...up, act: true }, grabs, 0);
        expect(typesOf(log2)).toContain('caught');
        expect(night.phase).toBe('lost');
    });

    test('NOT SHAKEN OFF IN ITS TIME, IT IS THE END OF THE NIGHT: and it is said to have had hold', () => {
        const night = grabbed();
        // Too few, too slowly.
        const log = run(night, G.lead + G.window + 0.2, pressing(0.5), grabs, null);
        const caught = only(log, 'caught');
        expect(caught).toHaveLength(1);
        expect(caught[0].event).toMatchObject({ id: 0, held: true });
        expect(typesOf(log)).not.toContain('freed');
        expect(night.phase).toBe('lost');
        expect(night.caught).toMatchObject({ id: 0, held: true });
        expect(night.grab).toBeNull();
        // Not a moment before its time was up.
        const slow = grabbed();
        run(slow, G.lead + G.window - 0.1, up, grabs, null);
        expect(slow.phase).toBe('dark');
        expect(slow.grab).not.toBeNull();
        run(slow, 0.2, up, grabs, null);
        expect(slow.phase).toBe('lost');
        // A night that is over takes no more steps.
        expect(N.stepNight(slow, { ...up, act: true }, grabs, woods)).toEqual([]);
    });

    test('WHAT IT COST: some of the fire, never the last of it, and the flashlight, which falters from then on', () => {
        const night = grabbed(grabs, [], 0.6);
        const before = night.fire.fuel;
        run(night, G.lead + 2, pressing(6), grabs, null);
        expect(night.grab).toBeNull();
        expect(night.fire.fuel).toBeLessThan(before - G.fuel + 0.01);
        expect(night.fire.fuel).toBeGreaterThan(before - G.fuel - 0.05);
        expect(night.cracked).toBe(true);
        expect(night.crackAt).toBeGreaterThanOrEqual(night.darkTime + G.cracked[0] - 2);
        // A low fire is left with a little, and one already under that
        // with what it had.
        const low = grabbed(grabs, [], 0.3);
        run(low, G.lead + 2, pressing(6), grabs, null);
        expect(low.grab).toBeNull();
        expect(low.fire.fuel).toBeGreaterThan(G.least - 0.03);
        expect(low.fire.fuel).toBeLessThanOrEqual(G.least);
        expect(low.fire.out).toBe(false);
        const embers = grabbed(grabs, [], 0.08);
        run(embers, G.lead + 2, pressing(6), grabs, null);
        expect(embers.grab).toBeNull();
        expect(embers.fire.fuel).toBeGreaterThan(0.05);
        expect(embers.fire.fuel).toBeLessThanOrEqual(0.08);
    });

    test('A DAMAGED FLASHLIGHT FALTERS AGAIN AND AGAIN, when it has one of them in it', () => {
        // (Sooner than the night has it, so this is seconds and not a minute.)
        const soon = [4, 7];
        expect(G.cracked[0]).toBeGreaterThanOrEqual(10);
        const both = bare({ grabs: true, falter: true }, { grab: { ...G, cracked: soon } });
        const night = grabbed(both);
        night.opened = true;
        run(night, G.lead + 2, pressing(6), both, null);
        expect(night.grab).toBeNull();
        expect(night.cracked).toBe(true);
        const freedAt = night.darkTime;
        // One comes, far off, and is kept in the beam.
        night.figures.push(Object.assign(W.createWatcher(7, 0, 777), { state: 'coming', x: 0, z: -14, timer: 99 }));
        const log = run(night, soon[1] * 2 + 6, aimAt(0), both, 1);
        const falters = only(log, 'falter');
        expect(falters.length).toBeGreaterThanOrEqual(1);
        // Not at once, and not long after.
        expect(falters[0].dark).toBeGreaterThanOrEqual(freedAt + soon[0] - 2);
        expect(falters[0].dark).toBeLessThanOrEqual(freedAt + soon[1] + 2);
        // And the next is set for later.
        expect(night.crackAt).toBeGreaterThan(falters[falters.length - 1].dark);
        // One that was never damaged does not.
        const whole = withFigures([[14, 0]], both);
        whole.opened = true;
        expect(typesOf(run(whole, soon[1] * 2 + 6, aimAt(0), both, 1))).not.toContain('falter');
    });

    test('EVERY ONE THAT GETS THERE HAS HOLD, each harder than the last, and with the thing off the first ends the night', () => {
        const night = grabbed(grabs, [], 0);
        run(night, G.lead + 2, pressing(6), grabs, null);
        expect(night.phase).toBe('dark');
        expect(night.grabs).toBe(1);
        for (let count = 1; count <= 2; count++) {
            // Another, a step away, in the dark.
            night.calmTill = 0;
            night.figures.push(Object.assign(W.createWatcher(8 + count, 0, 888 + count), {
                state: 'coming', x: 0, z: C.figure.reach + C.watch.step * 0.8, timer: 0.2
            }));
            const log = until(night, 'grabbed', 2, () => up, grabs, 0);
            expect(typesOf(log)).not.toContain('caught');
            expect(night.grab).toMatchObject({ id: 8 + count, ...N.shakeFor(count, G) });
            expect(night.grabs).toBe(count + 1);
            // (Twelve presses a second gets out of these, so the night goes on.)
            run(night, G.lead + 2, pressing(12), grabs, 0);
            expect(night.grab).toBeNull();
            expect(night.phase).toBe('dark');
        }
        // Without it.
        const plain = cornered(bare());
        plain.fire.fuel = 0;
        const log2 = run(plain, 1.5, up, bare(), 0);
        expect(typesOf(log2)).toContain('caught');
        expect(typesOf(log2)).not.toContain('grabbed');
        expect(plain.phase).toBe('lost');
        expect(plain.grabs).toBe(0);
        expect(plain.caught.held).toBeUndefined();
    });

    test('a piece that was under way is over when one of them has hold, and the lights are the night\'s again', () => {
        const night = cornered(grabs, []);
        night.fire.fuel = 0;
        night.blackout = { age: 0.2, phase: 'dark', id: null, stop: 3 };
        night.falter = { age: 0, gap: 0, gaps: [{ from: 0, till: 5 }], ids: [] };
        night.lure = { age: 0, left: 2, nextAt: 9, looked: false, doneAt: Infinity };
        night.gutter = { age: 0.1, low: 6, back: false };
        night.strain = { age: 0, dark: true, at: 0, till: 9, idle: 0, ids: [] };
        night.snuff = 1;
        night.choke = 0.85;
        night.gutted = 0.6;
        night.focus = 1;
        night.stillness = 0.8;
        night.torch = false;
        run(night, 1.2, up, grabs, 0);
        expect(night.grab).not.toBeNull();
        for (const piece of ['blackout', 'falter', 'lure', 'hushed', 'gutter', 'strain']) expect(`${piece}: ${night[piece]}`).toBe(`${piece}: null`);
        for (const level of ['snuff', 'choke', 'gutted', 'focus', 'stillness']) expect(`${level}: ${night[level]}`).toBe(`${level}: 0`);
        expect(night.torch).toBe(true);
    });
});

// ---- Whole nights -------------------------------------------------------------------

describe('WHOLE NIGHTS, with everything in them', () => {
    /** A visitor who keeps the fire fed, puts the light on the nearest of
     *  them and holds the action on it while the ring is there, and shakes
     *  off one that has hold. (It is told where they are, which no visitor
     *  is: this is about what the night does, and tests/nightmare-knock has
     *  the one who goes by what the page says.)
     *
     *  IT AIMS AT THE ONE IT IS LOOKING AT, and not at a height (2026-12-23).
     *  It used to raise the light a fixed nine degrees, which is the chest
     *  of one standing. One on all fours is under that: held by the wide
     *  beam and never under the beam a hold draws in, so this visitor stood
     *  with the light over a crawler's back all night and burned nothing
     *  (a third fewer went up, and the woods went fifty seconds without
     *  one). Nobody playing does that. They look at its face. */
    function keeper() {
        const view = { yaw: 0, pitch: 0 };
        let tick = 0;
        const turn = (target) => {
            const round = Math.atan2(Math.sin(target.yaw - view.yaw), Math.cos(target.yaw - view.yaw));
            view.yaw += Math.max(-0.06, Math.min(0.06, round));
            view.pitch += Math.max(-0.04, Math.min(0.04, target.pitch - view.pitch));
        };
        return (night) => {
            tick += 1;
            if (night.grab) return { ...view, act: tick % 10 < 5, flash: 0, half: 0.6 };
            const fire = night.fire;
            const coming = night.figures.filter((figure) => figure.state === 'coming').sort((a, b) => rangeOf(a) - rangeOf(b));
            const feed = (fire.logs > 0 && fire.fuel + fire.owed < 0.55 && !fire.spent) || fire.feed > 0;
            const ring = N.ringed(night);
            let target = { yaw: view.yaw + 0.03, pitch: 0 };
            let act = false;
            // The middle of it, wherever its pose and its place have that.
            const aimAt = (figure) => {
                const points = L.figurePoints(figure, C);
                const middle = points.reduce((sum, point) => sum + point.y, 0) / points.length;
                return { yaw: Math.atan2(figure.x, -figure.z), pitch: Math.atan2(middle - (C.seat.eyeHeight + C.torch.hand.y), rangeOf(figure)) };
            };
            if (coming.length && rangeOf(coming[0]) < 9 && !feed) {
                target = aimAt(coming[0]);
                act = Boolean(ring);
            } else if (feed) {
                target = F.fireAim(C);
                act = F.onFire(view, C);
            } else if (coming.length) {
                target = aimAt(coming[0]);
                act = Boolean(ring);
            }
            turn(target);
            return { ...view, act, flash: 0, half: 0.6 };
        };
    }

    /** Play a night, to its end or for `most` seconds of its dark. `lit`
     *  counts any of them that moved while it was held before the step and
     *  after it. */
    function play(level, seed, config = C, most = Infinity) {
        const night = N.createNight(config, level, { seed, lesson: false });
        const visitor = keeper();
        const heard = [];
        let lit = 0;
        let guard = 0;
        while (night.phase !== 'won' && night.phase !== 'lost' && night.darkTime < most) {
            const input = visitor(night);
            const before = night.figures.map((figure) => [figure.x, figure.z, figure.state, figure.held, figure]);
            const events = N.stepNight(night, input, config, woods);
            for (const [x, z, state, held, figure] of before) {
                if (held && figure.held && state === 'coming' && figure.state === 'coming' && (figure.x !== x || figure.z !== z)) lit += 1;
            }
            for (const event of events) heard.push({ dark: night.darkTime, type: event.type, run: Boolean(event.run), by: event.by, kind: event.kind });
            if (guard++ > 60 * 800) throw new Error('the night never ended');
        }
        return { night, heard, lit };
    }
    // (Whole nights are slow under Jest, so each is played once.)
    const played = new Map();
    const nightOf = (seed) => {
        if (!played.has(seed)) played.set(seed, play('easy', seed));
        return played.get(seed);
    };
    /** What is heard as each piece begins. */
    const BEGINS = { silence: 'hush', lure: 'shake', blackout: 'raps', pack: 'pack', twins: 'twins', gutter: 'gutter' };

    test('EVERY HOUR BRINGS ITS PIECE, in the deck\'s order, at about its time, and nothing moved while it was held', () => {
        const seed = 11;
        const deck = X.createDeck(seed, C.levels.easy, C.arc, SC);
        expect(deck).toHaveLength(SC.deck.hours);
        const { night, heard, lit } = nightOf(seed);
        expect(night.phase).toBe('won');
        expect(lit).toBe(0);
        const first = (type, after = 0) => heard.find((one) => one.type === type && one.dark >= after);
        // Each begins in its time or is let go when its patience is out
        // (a pair with no dark ground to stand on, every light going out
        // with one of them in the visitor's face).
        let began = 0;
        for (const piece of deck) {
            const one = first(BEGINS[piece.kind], piece.at - 0.5);
            if (!one || one.dark - piece.at > SC.deck.patience + 6) continue;
            began += 1;
        }
        expect(began).toBeGreaterThanOrEqual(deck.length - 1);
        // In the order the deck has them.
        const order = heard.filter((one) => Object.values(BEGINS).includes(one.type) && (one.type !== 'shake' || one === first('shake')))
            .map((one) => Object.keys(BEGINS).find((kind) => BEGINS[kind] === one.type));
        expect(deck.map((piece) => piece.kind).filter((kind) => order.includes(kind))).toEqual(order);
        // THE FIRST ONE FOUND made the flashlight fail, inside half a minute.
        expect(first('falter').dark).toBeLessThan(30);
        // Somebody ran.
        expect(heard.some((one) => one.type === 'step' && one.run)).toBe(true);
        // And nothing began in the gray before morning.
        const dawn = C.levels.easy.dark - C.arc.dawn;
        for (const type of ['falter', ...Object.values(BEGINS)]) {
            for (const one of heard.filter((entry) => entry.type === type)) expect(one.dark).toBeLessThan(dawn);
        }
    }, 180000);

    test('A NIGHT IS SOMETHING TO DO: they are burned by the dozen, they fight it, and the first is found in the night\'s first seconds', () => {
        const { heard } = nightOf(11);
        const bursts = heard.filter((one) => one.type === 'burst');
        // (Thirty and more in a probe of the same night. Ten is a floor
        // that says the woods were never empty for a minute, and no more.)
        expect(bursts.length).toBeGreaterThan(10);
        expect(bursts.every((one) => one.by === 'light')).toBe(true);
        // The first of them inside a quarter of a minute of the dark.
        expect(bursts[0].dark).toBeLessThan(15);
        // Never half a minute without one going up, until the gray.
        const dawn = C.levels.easy.dark - C.arc.dawn;
        let longest = bursts[0].dark;
        for (let i = 1; i < bursts.length; i++) longest = Math.max(longest, bursts[i].dark - bursts[i - 1].dark);
        expect(longest).toBeLessThan(30);
        expect(dawn - bursts[bursts.length - 1].dark).toBeLessThan(30);
        // The light gave out under them, over and over.
        expect(heard.filter((one) => one.type === 'flicker').length).toBeGreaterThan(20);
        // And the small ones of the pack were among them.
        expect(bursts.some((one) => one.kind === 'small')).toBe(true);
    }, 180000);

    test('TWO NIGHTS, TWO SEEDS: the pieces fell where this night\'s deck put them, and another seed\'s deck puts them somewhere else', () => {
        const { heard } = nightOf(11);
        const fell = (type) => heard.find((one) => one.type === type).dark;
        const put = (seed, kind) => X.createDeck(seed, C.levels.easy, C.arc, SC).find((piece) => piece.kind === kind).at;
        // (These three can always begin, so they are on time.)
        for (const kind of ['silence', 'pack', 'gutter']) {
            expect(fell(BEGINS[kind]) - put(11, kind)).toBeGreaterThanOrEqual(-0.5);
            expect(fell(BEGINS[kind]) - put(11, kind)).toBeLessThan(SC.deck.patience + 2);
        }
        // (A whole second night is slow under Jest, and the deck is the
        // part of it that the seed decides: see the deck's own tests.)
        const apart = Object.keys(BEGINS).map((kind) => Math.abs(put(11, kind) - put(12, kind)));
        expect(Math.max(...apart)).toBeGreaterThan(20);
    }, 180000);

    test('WITH NONE OF IT (?play=off, or each switch): a night has no piece, nobody runs, nothing fights the light, and the first to the seat would end it', () => {
        const none = { ...C, play: { ...C.play, falter: false, rush: false, grabs: false, strain: false, pieces: false } };
        // (Two minutes of its dark, in which the night with all of it has
        // had a failing flashlight and most of its pieces.)
        const { night, heard } = play('easy', 11, none, 120);
        for (const type of ['falter', 'flicker', 'raps', 'blackout', 'relit', 'hush', 'slam', 'shake', 'rush', 'found', 'grabbed', 'shook', 'freed', 'pack', 'twins', 'gutter', 'rekindled']) {
            expect(`${type}: ${heard.some((one) => one.type === type)}`).toBe(`${type}: false`);
        }
        expect(heard.some((one) => one.run)).toBe(false);
        expect(night.grabs).toBe(0);
        expect(night.deck).toEqual([]);
        expect(night.figures.some((figure) => figure.guest)).toBe(false);
        // (They are still burned: that is the flashlight's, and not the fright's.)
        expect(heard.some((one) => one.type === 'burst')).toBe(true);
        const with_ = nightOf(11).heard.filter((one) => one.dark < 120).map((one) => one.type);
        expect(with_).toContain('falter');
        expect(with_).toContain('flicker');
        expect(with_.filter((type) => Object.values(BEGINS).includes(type)).length).toBeGreaterThan(2);
    }, 180000);
});
