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
 *   - the first of them to reach the seat is thrown off, once, and that is
 *     paid for. The second ends the night.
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
const up = { yaw: 0, pitch: 1.2, act: false, nightfall: true };
/** The view on a spot `degrees` round, level. */
const aimAt = (degrees, extra = {}) => ({ yaw: degrees * DEG, pitch: 0.02, act: false, nightfall: true, ...extra });
/** The night with nothing in it but what is asked for: no weather, no false
 *  alarms, no heart, nobody knocking, and none of the fright (no deck, no
 *  flashlight that fails, nobody running, nobody thrown off, nobody going
 *  to pieces). */
const bare = (play = {}, scare = {}) => ({
    ...C,
    play: {
        ...C.play, storm: false, alarms: false, heart: false, calls: false, lull: false,
        pieces: false, falter: false, rush: false, grabs: false, burst: false, ...play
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
            log.push({ time: night.time, dark: night.darkTime, torch: night.torch, snuff: night.snuff, drawn: night.drawn, event });
        }
    }
    return log;
}
const typesOf = (log) => log.map((one) => one.event.type);
const only = (log, type) => log.filter((one) => one.event.type === type);

// ---- The deck ---------------------------------------------------------------------

describe('THE DECK: which pieces a night has, and when each falls (scares.js)', () => {
    const LEVELS = Object.keys(C.levels);
    const deckOf = (level, seed, from = 0) => X.createDeck(seed, C.levels[level], C.arc, SC, from);

    test('every level names pieces that exist, and a harder night has more of them', () => {
        expect(X.PIECES).toEqual(['falter', 'blackout', 'silence', 'lure']);
        for (const level of LEVELS) {
            for (const kind of C.levels[level].scares) expect(X.PIECES).toContain(kind);
        }
        expect(C.levels.easy.scares.length).toBeGreaterThanOrEqual(4);
        expect(C.levels.medium.scares.length).toBeGreaterThan(C.levels.easy.scares.length);
        expect(C.levels.hard.scares.length).toBeGreaterThan(C.levels.medium.scares.length);
        // Every night has each kind of piece in it at least once.
        for (const level of LEVELS) expect([...new Set(C.levels[level].scares)].sort()).toEqual([...X.PIECES].sort());
    });

    test('EVERY PIECE THE LEVEL NAMES IS IN IT, once for each time it is named, whatever the seed', () => {
        for (const level of LEVELS) {
            for (let seed = 1; seed <= 150; seed++) {
                expect(deckOf(level, seed).map((piece) => piece.kind).sort()).toEqual([...C.levels[level].scares].sort());
            }
        }
    });

    test('none in a night\'s first seconds or its last, never two close together, and the lights never all go out first', () => {
        const D = SC.deck;
        expect(D.first).toBeGreaterThanOrEqual(20);
        expect(D.apart).toBeGreaterThanOrEqual(10);
        for (const level of LEVELS) {
            const last = C.levels[level].dark - C.arc.dawn - D.tail;
            for (let seed = 1; seed <= 150; seed++) {
                const deck = deckOf(level, seed);
                expect(deck[0].at).toBeGreaterThanOrEqual(D.first);
                expect(deck[deck.length - 1].at).toBeLessThanOrEqual(last);
                for (let i = 1; i < deck.length; i++) expect(deck[i].at - deck[i - 1].at).toBeGreaterThanOrEqual(D.apart - 1e-9);
                expect(deck[0].kind).not.toBe('blackout');
            }
        }
    });

    test('NO TWO NIGHTS ALIKE, AND ONE SEED ALWAYS THE SAME: the order changes, and the same piece is minutes apart from night to night', () => {
        for (const level of LEVELS) {
            expect(deckOf(level, 77)).toEqual(deckOf(level, 77));
            const decks = [];
            for (let seed = 1; seed <= 60; seed++) decks.push(deckOf(level, seed));
            // The order.
            const orders = new Set(decks.map((deck) => deck.map((piece) => piece.kind).join(' ')));
            expect(orders.size).toBeGreaterThan(12);
            // What a night opens with.
            expect(new Set(decks.map((deck) => deck[0].kind)).size).toBe(3);
            // When the silence falls, and when the lights first go.
            for (const kind of ['silence', 'blackout']) {
                const times = decks.map((deck) => deck.find((piece) => piece.kind === kind).at);
                expect(Math.max(...times) - Math.min(...times)).toBeGreaterThan(120);
                // Not in a handful of places: scattered.
                expect(new Set(times.map((at) => Math.round(at / 5))).size).toBeGreaterThan(10);
            }
            // And when the first thing happens at all.
            const firsts = decks.map((deck) => deck[0].at);
            expect(Math.max(...firsts) - Math.min(...firsts)).toBeGreaterThan(10);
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
        const facing = { yaw: Math.atan2(one.x, -one.z), pitch: 0.02, act: false, nightfall: true };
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

describe('FOUND CLOSE, TOO FAR OFF, AND BROKEN IN THE FIRELIGHT', () => {
    const plain = bare();
    // (Told of in a night that has any of the fright in it. And here with
    // nothing wearing it down, so it stands to be found again.)
    const finds = bare({ rush: true, stare: false });
    const toward = (figure) => ({ yaw: Math.atan2(figure.x, -figure.z), pitch: 0.02, act: false, nightfall: true });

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

    test('TOO FAR OFF TO BREAK (config `watch.stare.reach`): past it the light holds one and does no more, and the night says so', () => {
        const reach = C.watch.stare.reach;
        // It takes in the edge of a full fire's light on every side.
        expect(reach).toBeGreaterThan(L.circleOf(1, C) + Math.hypot(C.fire.at.x, C.fire.at.z));
        expect(reach).toBeLessThanOrEqual(11);
        const night = withFigures([[reach + 3, 0]], plain);
        const one = night.figures[0];
        const log = run(night, 6, aimAt(0), plain);
        expect(typesOf(log)).toContain('held');
        expect(one.held).toBe(true);
        expect(one.will).toBe(1);
        expect(one.far).toBe(true);
        expect(N.farNow(night)).toBe(true);
        expect(N.staredNow(night)).toBeNull();
        expect(typesOf(log)).not.toContain('broke');
        // Let go, it is not too far off for anything: nothing is on it.
        run(night, 0.2, up, plain);
        expect(N.farNow(night)).toBe(false);
        // Inside it, the same look wears it down.
        const near = withFigures([[reach - 1.5, 0]], plain);
        run(near, 1.5, aimAt(0), plain);
        expect(near.figures[0].will).toBeLessThan(1);
        expect(near.figures[0].far).toBe(false);
        expect(N.staredNow(near)).toBe(near.figures[0]);
        // ONE THAT STANDS OFF AND KNOCKS never comes in, so it is reached
        // where it stands.
        const knocker = withFigures([[reach + 3, 0, { kind: 'caller' }]], plain);
        run(knocker, 1.5, aimAt(0), plain);
        expect(knocker.figures[0].will).toBeLessThan(1);
        expect(knocker.figures[0].far).toBe(false);
    });

    test('BROKEN IN THE FIRELIGHT, IT GOES TO PIECES: it could never have walked away, so it is there and then it is not', () => {
        const bursts = bare({ burst: true });
        // Three meters to the side, well inside a full fire's light.
        const night = withFigures([[3.4, 90]], bursts);
        const one = night.figures[0];
        expect(fromFire(one)).toBeLessThan(L.circleOf(1, C) - 1);
        const at = [one.x, one.z];
        const log = run(night, 6, toward(one), bursts);
        const types = typesOf(log);
        expect(types).toContain('broke');
        expect(types.filter((type) => type === 'burst')).toHaveLength(1);
        expect(types.indexOf('burst')).toBeGreaterThan(types.indexOf('broke'));
        const burst = log.find((entry) => entry.event.type === 'burst');
        expect([burst.event.at[0], burst.event.at[2]]).toEqual(at);
        // NOT A STEP OF IT: nothing moved.
        expect(types).not.toContain('step');
        expect(types).not.toContain('turned');
        // It is gone, and it will be back.
        expect(one.state).toBe('waiting');
        expect(one.will).toBe(1);
        expect(one.at).toBeGreaterThan(night.darkTime);
        expect(N.standing(night)).toHaveLength(0);
    });

    test('and only there: one broken out in the dark walks back to the trees, and with the thing off one in the firelight stands as it did', () => {
        const bursts = bare({ burst: true });
        const night = withFigures([[8.5, 180]], bursts);
        const one = night.figures[0];
        expect(fromFire(one)).toBeGreaterThan(L.circleOf(1, C) + 1);
        let log = run(night, 8, toward(one), bursts);
        expect(typesOf(log)).toContain('broke');
        expect(typesOf(log)).not.toContain('burst');
        log = run(night, 4, up, bursts);
        expect(typesOf(log)).toContain('turned');
        // Without it.
        const plainNight = withFigures([[3.4, 90]], plain);
        log = run(plainNight, 6, toward(plainNight.figures[0]), plain);
        expect(typesOf(log)).toContain('broke');
        expect(typesOf(log)).not.toContain('burst');
        expect(plainNight.figures[0].state).toBe('going');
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
        expect(B.after).toBeGreaterThanOrEqual(30);
        expect(SC.deck.first).toBeLessThan(B.after);
        // A night whose deck has it early waits for it.
        // (With a shorter wait than the night's, so this is seconds.)
        const wait = 14;
        const early = {
            ...bare({ pieces: true }),
            levels: { ...C.levels, easy: { ...C.levels.easy, scares: ['blackout'] } },
            scare: { ...SC, blackout: { ...B, after: wait }, deck: { ...SC.deck, first: 5, tail: 250 } }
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
        const looking = { yaw: tentAt, pitch: 0.02, act: false, nightfall: true };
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
        const elsewhere = { yaw: tentAt + (U.looked + 20 * DEG), pitch: 1.2, act: false, nightfall: true };
        const log = run(night, SC.deck.only + U.shakes * U.every[1] + 3, elsewhere, alone, 0.02);
        expect(only(log, 'shake')).toHaveLength(U.shakes);
        expect(typesOf(log)).not.toContain('rush');
        expect(only(log, 'step').some((entry) => entry.event.run)).toBe(false);
    });
});

// ---- A grab, survived once --------------------------------------------------------

describe('THE FIRST OF THEM TO REACH THE SEAT IS THROWN OFF, ONCE (config `scare.grab`)', () => {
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

    test('it is not the end: the night stops for it, and then it is gone, the rest are driven back, and the night goes on', () => {
        expect(G.most).toBe(1);
        const night = cornered(grabs, [[9, 60]]);
        expect(night.grabs).toBe(1);
        const fuel = 0.6;
        night.fire.fuel = fuel;
        // (No fire kept: the one behind is in the dark, a step away.)
        let log = run(night, 1.5, up, grabs, null);
        const types = typesOf(log);
        expect(types).toContain('grabbed');
        expect(types).not.toContain('caught');
        const grabbed = log.find((entry) => entry.event.type === 'grabbed');
        expect(grabbed.event.id).toBe(0);
        expect(night.phase).toBe('dark');
        expect(night.grab).not.toBeNull();
        expect(N.grabber(night)).toBe(night.figures[0]);
        // NOTHING ELSE HAPPENS WHILE IT HAS HOLD: the night's clock is
        // stopped, and not an event comes out of it.
        const held = night.darkTime;
        const other = [night.figures[1].x, night.figures[1].z];
        const burnt = night.fire.fuel;
        log = run(night, C.ending.face.back - 1.6, up, grabs, null);
        expect(log).toHaveLength(0);
        expect(night.darkTime).toBe(held);
        expect(night.fire.fuel).toBe(burnt);
        expect([night.figures[1].x, night.figures[1].z]).toEqual(other);
        // And then it is thrown off.
        log = run(night, 0.4, up, grabs, null);
        expect(typesOf(log)).toEqual(expect.arrayContaining(['driven', 'freed']));
        expect(log.find((entry) => entry.event.type === 'freed').event.left).toBe(0);
        expect(night.grab).toBeNull();
        expect(N.grabber(night)).toBeNull();
        expect(night.grabs).toBe(0);
        expect(night.phase).toBe('dark');
        // The one that had hold is gone, to come again. The other is going.
        expect(night.figures[0].state).toBe('waiting');
        expect(night.figures[0].at).toBeGreaterThanOrEqual(night.darkTime + G.rest[0] - 1e-9);
        expect(night.figures[1].state).toBe('going');
        expect(night.figures[1].driven).toBe(true);
    });

    test('WHAT IT COST: some of the fire, never the last of it, and the flashlight, which falters from then on', () => {
        const night = cornered(grabs);
        night.fire.fuel = 0.6;
        run(night, C.ending.face.back + 1.5, up, grabs, null);
        expect(night.grab).toBeNull();
        expect(night.fire.fuel).toBeLessThan(0.6 - G.fuel + 0.01);
        expect(night.fire.fuel).toBeGreaterThan(0.6 - G.fuel - 0.05);
        expect(night.cracked).toBe(true);
        expect(night.crackAt).toBeGreaterThanOrEqual(night.darkTime + G.cracked[0] - 1);
        // A low fire is left with a little, and one already under that
        // with what it had.
        const low = cornered(grabs);
        low.fire.fuel = 0.3;
        run(low, C.ending.face.back + 1.5, up, grabs, null);
        expect(low.fire.fuel).toBeGreaterThan(G.least - 0.03);
        expect(low.fire.fuel).toBeLessThanOrEqual(G.least);
        expect(low.fire.out).toBe(false);
        const embers = cornered(grabs);
        embers.fire.fuel = 0.08;
        run(embers, C.ending.face.back + 1.5, up, grabs, null);
        expect(embers.fire.fuel).toBeGreaterThan(0.05);
        expect(embers.fire.fuel).toBeLessThanOrEqual(0.08);
    });

    test('A DAMAGED FLASHLIGHT FALTERS AGAIN AND AGAIN, when it has one of them in it', () => {
        // (Sooner than the night has it, so this is seconds and not a minute.)
        const soon = [4, 7];
        expect(G.cracked[0]).toBeGreaterThanOrEqual(15);
        const both = bare({ grabs: true, falter: true }, { grab: { ...G, cracked: soon } });
        const night = cornered(both);
        night.opened = true;
        night.fire.fuel = 0.6;
        run(night, C.ending.face.back + 1.5, up, both, null);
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

    test('THE SECOND ONE ENDS THE NIGHT, and with the thing off so does the first', () => {
        const night = cornered(grabs);
        night.fire.fuel = 0;
        run(night, C.ending.face.back + 1.5, up, grabs, null);
        expect(night.phase).toBe('dark');
        expect(night.grabs).toBe(0);
        // Another, a step away, in the dark.
        night.calmTill = 0;
        night.figures.push(Object.assign(W.createWatcher(8, 0, 888), {
            state: 'coming', x: 0, z: C.figure.reach + C.watch.step * 0.8, timer: 0.2
        }));
        const log = run(night, 2, up, grabs, 0);
        expect(typesOf(log)).toContain('caught');
        expect(typesOf(log)).not.toContain('grabbed');
        expect(night.phase).toBe('lost');
        expect(night.caught.id).toBe(8);
        // Without it.
        const plain = cornered(bare());
        expect(plain.grabs).toBe(0);
        plain.fire.fuel = 0;
        const log2 = run(plain, 1.5, up, bare(), 0);
        expect(typesOf(log2)).toContain('caught');
        expect(plain.phase).toBe('lost');
    });

    test('a piece that was under way is over when one of them has hold, and the lights are the night\'s again', () => {
        const night = cornered(grabs, [], {});
        night.fire.fuel = 0;
        night.blackout = { age: 0.2, phase: 'dark', id: null, stop: 3 };
        night.falter = { age: 0, gap: 0, gaps: [{ from: 0, till: 5 }], ids: [] };
        night.lure = { age: 0, left: 2, nextAt: 9, looked: false, doneAt: Infinity };
        night.snuff = 1;
        night.stillness = 0.8;
        night.torch = false;
        run(night, 1.2, up, grabs, 0);
        expect(night.grab).not.toBeNull();
        expect(night.blackout).toBeNull();
        expect(night.falter).toBeNull();
        expect(night.lure).toBeNull();
        expect(night.hushed).toBeNull();
        expect(night.snuff).toBe(0);
        expect(night.stillness).toBe(0);
        expect(night.torch).toBe(true);
    });
});

// ---- Whole nights -------------------------------------------------------------------

describe('WHOLE NIGHTS, with everything in them', () => {
    /** A visitor who keeps the fire fed, and puts the light on the nearest
     *  of them. (It is told where they are, which no visitor is: this is
     *  about what the night does, and tests/nightmare-knock has the one
     *  who goes by what the page says.) */
    function keeper() {
        const view = { yaw: 0, pitch: 0 };
        const toward = (target) => {
            const turn = Math.atan2(Math.sin(target.yaw - view.yaw), Math.cos(target.yaw - view.yaw));
            view.yaw += Math.max(-0.06, Math.min(0.06, turn));
            view.pitch += Math.max(-0.04, Math.min(0.04, target.pitch - view.pitch));
        };
        return (night) => {
            const fire = night.fire;
            const coming = night.figures.filter((figure) => figure.state === 'coming').sort((a, b) => rangeOf(a) - rangeOf(b));
            const feed = (fire.logs > 0 && fire.fuel + fire.owed < 0.55 && !fire.spent) || fire.feed > 0;
            let target = { yaw: view.yaw + 0.03, pitch: 0 };
            let act = false;
            if (coming.length && rangeOf(coming[0]) < 9 && !feed) {
                target = { yaw: Math.atan2(coming[0].x, -coming[0].z), pitch: 0.15 };
            } else if (feed) {
                target = F.fireAim(C);
                act = F.onFire(view, C);
            } else if (coming.length) {
                target = { yaw: Math.atan2(coming[0].x, -coming[0].z), pitch: 0.1 };
            }
            toward(target);
            return { ...view, act, flash: 0, nightfall: true, half: 0.6 };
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
            const before = night.figures.map((figure) => [figure.x, figure.z, figure.state, figure.held]);
            const events = N.stepNight(night, input, config, woods);
            for (let i = 0; i < before.length; i++) {
                const figure = night.figures[i];
                if (before[i][3] && figure.held && before[i][2] === 'coming' && figure.state === 'coming'
                    && (figure.x !== before[i][0] || figure.z !== before[i][1])) lit += 1;
            }
            for (const event of events) heard.push({ dark: night.darkTime, type: event.type, run: Boolean(event.run) });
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

    test('EVERY PIECE IN THE DECK IS PLAYED OR LET GO, in its order, at about its time, and nothing moved while it was held', () => {
        const seed = 11;
        const deck = X.createDeck(seed, C.levels.easy, C.arc, SC);
        const { night, heard, lit } = nightOf(seed);
        expect(night.phase).toBe('won');
        expect(lit).toBe(0);
        const first = (type, after = 0) => heard.find((one) => one.type === type && one.dark >= after);
        // A silence and a shaken tent can always begin, so they are on time.
        for (const piece of deck) {
            const type = { silence: 'hush', lure: 'shake' }[piece.kind];
            if (!type) continue;
            const began = first(type, piece.at - 0.5);
            expect(began).toBeDefined();
            expect(began.dark - piece.at).toBeLessThan(12);
        }
        // The lights went out as many times as the deck says, or fewer
        // (one that cannot begin is let go), and never before the first.
        const raps = heard.filter((one) => one.type === 'raps');
        const blackouts = deck.filter((piece) => piece.kind === 'blackout');
        expect(raps.length).toBeGreaterThan(0);
        expect(raps.length).toBeLessThanOrEqual(blackouts.length);
        expect(raps[0].dark).toBeGreaterThanOrEqual(blackouts[0].at - 0.5);
        // THE FIRST ONE FOUND made the flashlight fail, inside half a minute.
        expect(first('falter').dark).toBeLessThan(30);
        // Somebody ran.
        expect(heard.some((one) => one.type === 'step' && one.run)).toBe(true);
        // And nothing began in the gray before morning.
        const dawn = C.levels.easy.dark - C.arc.dawn;
        for (const type of ['hush', 'raps', 'falter', 'shake']) {
            for (const one of heard.filter((entry) => entry.type === type)) expect(one.dark).toBeLessThan(dawn);
        }
    }, 180000);

    test('TWO NIGHTS, TWO SEEDS: the pieces fell where this night\'s deck put them, and another seed\'s deck puts them somewhere else', () => {
        const { heard } = nightOf(11);
        const fell = (type) => heard.find((one) => one.type === type).dark;
        const put = (seed, kind) => X.createDeck(seed, C.levels.easy, C.arc, SC).find((piece) => piece.kind === kind).at;
        expect(fell('hush') - put(11, 'silence')).toBeGreaterThanOrEqual(-0.5);
        expect(fell('hush') - put(11, 'silence')).toBeLessThan(12);
        expect(fell('shake') - put(11, 'lure')).toBeGreaterThanOrEqual(-0.5);
        expect(fell('shake') - put(11, 'lure')).toBeLessThan(12);
        // (A whole second night is slow under Jest, and the deck is the
        // part of it that the seed decides: see the deck's own tests.)
        const apart = ['silence', 'lure', 'blackout'].map((kind) => Math.abs(put(11, kind) - put(12, kind)));
        expect(Math.max(...apart)).toBeGreaterThan(20);
    }, 180000);

    test('WITH NONE OF IT (?play=off, or each switch): a night has no piece, nobody runs, and the first to the seat would end it', () => {
        const none = { ...C, play: { ...C.play, falter: false, rush: false, grabs: false, burst: false, pieces: false } };
        // (Two minutes of its dark, in which the night with all of it has
        // had a failing flashlight and two or three of its pieces.)
        const { night, heard } = play('easy', 11, none, 120);
        for (const type of ['falter', 'flicker', 'raps', 'blackout', 'relit', 'hush', 'slam', 'shake', 'rush', 'burst', 'found', 'grabbed', 'freed']) {
            expect(heard.some((one) => one.type === type)).toBe(false);
        }
        expect(heard.some((one) => one.run)).toBe(false);
        expect(night.grabs).toBe(0);
        expect(night.deck).toEqual([]);
        const with_ = nightOf(11).heard.filter((one) => one.dark < 120).map((one) => one.type);
        expect(with_).toContain('falter');
        expect(with_.filter((type) => ['hush', 'raps', 'shake'].includes(type)).length).toBeGreaterThan(0);
    }, 180000);
});
