// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * Which prompt shows now (www/titan/js/teach.js, PRD 15.5).
 *
 * One at a time, in the order a first run meets them, each the first time
 * it matters and gone once acted on. Pure, so it is walked here through
 * made-up runs and through a real one.
 */
import { marksman } from './helpers/titan-bot.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const { PROMPTS, createTeach, factsOf, stepTeach, promptText, howToPlay } = await import('../www/titan/js/teach.js');
const { createSim } = await import('../www/titan/js/sim.js');
const { WEAK } = await import('../www/titan/js/zones.js');

const T = CONFIG.teach;
/** Facts of a run in which nothing has happened yet. */
const facts = (over = {}) => ({
    time: 0, seen: false, fired: 0, hits: 0, weak: 0, beltShare: 1, struck: false, out: 0, icons: 0,
    called: { ammo: 0, repair: 0, air: 0 }, repairs: true, taken: 0, rocks: 0, shotDown: 0, nearFuel: false, blown: 0, ...over
});

describe('the eight prompts', () => {
    test('firing first, then the three that are about something gone in seconds, then the rest in the order a first run meets them', () => {
        // A jet or a truck a titan is passing is trodden flat within
        // seconds (Steve's QA, 2026-11-25, made them something to shoot).
        // The repair before the rest since the titans walked faster
        // (2026-11-25): the line being hit is the lesson that cannot wait.
        expect(PROMPTS).toEqual(['fire', 'rubble', 'pickup', 'repair', 'fuel', 'aim', 'ammo', 'air']);
    });

    test('nothing is prompted until something matters', () => {
        const teach = createTeach();
        expect(stepTeach(teach, facts(), T)).toBeNull();
        expect(stepTeach(teach, facts({ time: 5 }), T)).toBeNull();
    });

    test('EACH THE FIRST TIME IT MATTERS, AND GONE ONCE ACTED ON', () => {
        const cases = [
            ['fire', { seen: true }, { fired: 1 }],
            ['aim', { hits: 1 }, { weak: 1 }],
            ['ammo', { beltShare: T.lowBelt - 0.01 }, { called: { ammo: 1, repair: 0, air: 0 } }],
            ['repair', { struck: true }, { called: { ammo: 0, repair: 1, air: 0 } }],
            ['air', { out: 2 }, { called: { ammo: 0, repair: 0, air: 1 } }],
            ['pickup', { icons: 1 }, { taken: 1 }],
            ['fuel', { nearFuel: true }, { blown: 1 }]
        ];
        for (const [id, when, until] of cases) {
            const teach = createTeach();
            expect([id, stepTeach(teach, facts(), T)]).toEqual([id, null]);
            expect([id, stepTeach(teach, facts({ time: 1, ...when }), T)]).toEqual([id, id]);
            // Still there a moment later, with nothing done.
            expect(stepTeach(teach, facts({ time: 2, ...when }), T)).toBe(id);
            // Done: gone, and it does not come back when the moment does.
            expect([id, stepTeach(teach, facts({ time: 3, ...when, ...until }), T)]).toEqual([id, null]);
            expect(stepTeach(teach, facts({ time: 4, ...when, ...until }), T)).toBeNull();
        }
    });

    test('the belt is not low at exactly the mark, and one titan out is not two', () => {
        const teach = createTeach();
        expect(stepTeach(teach, facts({ beltShare: T.lowBelt, out: 1 }), T)).toBeNull();
    });

    test('ONE AT A TIME: with several due, the earliest in the list shows, and the next takes its place when it is done', () => {
        const teach = createTeach();
        const all = { seen: true, rocks: 1, hits: 3, beltShare: 0.1, struck: true, out: 3, icons: 1, nearFuel: true };
        const done = {};
        const order = [];
        const acts = [{ fired: 5 }, { shotDown: 1 }, { taken: 1 }, { called: { ammo: 0, repair: 1, air: 0 } }, { blown: 1 }, { weak: 1 },
            { called: { ammo: 1, repair: 1, air: 0 } }, { called: { ammo: 1, repair: 1, air: 1 } }];
        for (let i = 0; i <= acts.length; i++) {
            const showing = stepTeach(teach, facts({ time: i, ...all, ...done }), T);
            order.push(showing);
            if (i < acts.length) Object.assign(done, acts[i]);
        }
        expect(order).toEqual([...PROMPTS, null]);
    });

    test('a later lesson never talks over an earlier one, however long ago its moment came', () => {
        const teach = createTeach();
        // The belt ran low before anything else.
        expect(stepTeach(teach, facts({ time: 1, beltShare: 0.1 }), T)).toBe('ammo');
        // Then a titan is seen: firing is the earlier lesson, and takes over.
        expect(stepTeach(teach, facts({ time: 2, beltShare: 0.1, seen: true }), T)).toBe('fire');
        expect(stepTeach(teach, facts({ time: 3, beltShare: 0.1, seen: true, fired: 1 }), T)).toBe('ammo');
    });

    test('something done before it was ever asked for is never asked for', () => {
        const teach = createTeach();
        // The visitor called a repair on their own, before being struck.
        stepTeach(teach, facts({ time: 1, called: { ammo: 0, repair: 1, air: 0 } }), T);
        expect(stepTeach(teach, facts({ time: 2, struck: true, called: { ammo: 0, repair: 1, air: 0 } }), T)).toBeNull();
    });

    test('A PROMPT NOBODY ACTS ON STEPS ASIDE, so the next can be seen', () => {
        const teach = createTeach();
        const now = { struck: true, out: 2 };
        expect(stepTeach(teach, facts({ time: 10, ...now }), T)).toBe('repair');
        expect(stepTeach(teach, facts({ time: 10 + T.giveUp - 0.1, ...now }), T)).toBe('repair');
        expect(stepTeach(teach, facts({ time: 10 + T.giveUp, ...now }), T)).toBe('air');
        // The next one's time starts when it is shown, not when it fell due.
        expect(stepTeach(teach, facts({ time: 10 + 2 * T.giveUp - 0.1, ...now }), T)).toBe('air');
        expect(stepTeach(teach, facts({ time: 10 + 2 * T.giveUp, ...now }), T)).toBeNull();
        // And the one that gave up does not come back.
        expect(stepTeach(teach, facts({ time: 500, ...now }), T)).toBeNull();
        expect(T.giveUp).toBeGreaterThanOrEqual(15);
    });

    test('WITH TIPS OFF NOTHING SHOWS, but what was done is still noted, so turning them on does not replay it', () => {
        const teach = createTeach();
        expect(stepTeach(teach, facts({ time: 1, seen: true }), T, false)).toBeNull();
        expect(stepTeach(teach, facts({ time: 2, seen: true, fired: 1, hits: 1 }), T, false)).toBeNull();
        // Turned on: firing was done, so aiming is the lesson.
        expect(stepTeach(teach, facts({ time: 3, seen: true, fired: 1, hits: 1 }), T, true)).toBe('aim');
        // And off again takes it down.
        expect(stepTeach(teach, facts({ time: 4, seen: true, fired: 1, hits: 1 }), T, false)).toBeNull();
        // A prompt that is hidden is not using up its time on the screen:
        // turned on again long after, it is shown, and has its whole time.
        const later = 4 + T.giveUp * 3;
        expect(stepTeach(teach, facts({ time: later, seen: true, fired: 1, hits: 1 }), T, false)).toBeNull();
        expect(stepTeach(teach, facts({ time: later + 1, seen: true, fired: 1, hits: 1 }), T, true)).toBe('aim');
        expect(stepTeach(teach, facts({ time: later + T.giveUp, seen: true, fired: 1, hits: 1 }), T, true)).toBe('aim');
        expect(stepTeach(teach, facts({ time: later + 1 + T.giveUp, seen: true, fired: 1, hits: 1 }), T, true)).toBeNull();
    });
});

describe('what a run says about itself', () => {
    test('the facts are read from the rules\' own state', () => {
        const sim = createSim(CONFIG, 'medium');
        expect(factsOf(sim.state)).toEqual(facts());
        // The first titan's lights show a few seconds after it is released.
        for (let i = 0; i < 9 * 60; i++) sim.step({});
        const seen = factsOf(sim.state);
        expect(seen).toMatchObject({ seen: true, out: 0, fired: 0 });
        expect(seen.time).toBeCloseTo(9, 9);
        // Fire: a round is fired, and then lands.
        // On the chest for five seconds: rounds land, and none is a weak point.
        marksman(sim, CONFIG, (s) => s.state.stats.weak > 0, { box: 'chest', seconds: 5 });
        expect(factsOf(sim.state).hits).toBeGreaterThan(20);
        expect(factsOf(sim.state).weak).toBe(0);
        // On the head: the first that lands is one.
        marksman(sim, CONFIG, (s) => s.state.stats.weak > 0, { box: 'head', seconds: 5 });
        expect(factsOf(sim.state)).toMatchObject({ seen: true, weak: 1 });
        expect(factsOf(sim.state).fired).toBeGreaterThan(0);
        expect(factsOf(sim.state).beltShare).toBeLessThan(1);
    });

    test('through a real run with nobody at the gun: fire is prompted when the lights show, the jets and trucks when a titan comes past one, a pickup when an icon is up, repair after the first blow', () => {
        const sim = createSim(CONFIG, 'medium');
        const teach = createTeach();
        const first = {};
        while (sim.state.phase === 'running' && sim.state.step < 400 * 60) {
            sim.step({});
            sim.drain();
            const showing = stepTeach(teach, factsOf(sim.state), T);
            if (showing && first[showing] === undefined) first[showing] = sim.state.time;
        }
        // Fire first, within seconds of the first titan's release at 2 s.
        expect(first.fire).toBeGreaterThan(2);
        expect(first.fire).toBeLessThan(12);
        // Nobody acted on anything, so each gave way to the next in time.
        // The first titan walks past a fuel tank beyond the jets (Steve's
        // QA, 2026-11-25, put five there) just before it throws, so the
        // fuel tip is up first and the rubble tip, earlier in the list,
        // takes its place as the boulder flies. The repair the landed
        // boulder made due comes as the rubble tip steps aside, before the
        // fuel tip can come back, and gives way to the icon. (Until the
        // titans walked faster, the same day, the repair came after the
        // fuel tip, and a run nobody defends was lost before it was said.)
        expect(Object.keys(first)).toEqual(['fire', 'fuel', 'rubble', 'repair', 'pickup']);
        expect(first.fuel).toBeGreaterThan(first.fire);
        expect(first.rubble).toBeGreaterThan(first.fuel);
        expect(first.rubble).toBeLessThan(CONFIG.pickups.medium[0].at);
        expect(first.repair).toBeCloseTo(first.rubble + T.giveUp, 0);
        // AN ICON IS NOT KEPT WAITING: its prompt is up the moment it is,
        // though the call for repairs was showing.
        expect(first.pickup).toBeCloseTo(CONFIG.pickups.medium[0].at, 0);
        expect(first.repair).toBeLessThan(first.pickup);
        // Nothing was fired, so aiming and ammunition never mattered.
        expect(first.aim).toBeUndefined();
        expect(first.ammo).toBeUndefined();
    });
});

describe('ON CHAOS, NO REPAIRS (Steve, 2026-11-27)', () => {
    test('the repair tip is never due where there are none, however hard the emplacement is hit, and the next lesson is not held up for it', () => {
        const teach = createTeach();
        expect(stepTeach(teach, facts({ struck: true, repairs: false }), T)).toBeNull();
        expect(stepTeach(teach, facts({ struck: true, repairs: false, out: 2 }), T)).toBe('air');
        // Where there are repairs, the same blow is the tip's moment.
        expect(stepTeach(createTeach(), facts({ struck: true }), T)).toBe('repair');
    });

    test('through a real Chaos run with nobody at the gun: the emplacement is struck, F is refused in words, and the repair tip never shows', () => {
        const sim = createSim(CONFIG, 'chaos');
        expect(factsOf(sim.state).repairs).toBe(false);
        expect(factsOf(createSim(CONFIG, 'hard').state).repairs).toBe(true);
        const teach = createTeach();
        const shown = new Set();
        let struckAt = null;
        let said = null;
        // To the end of the run: nobody defends it, so it is lost.
        while (sim.state.phase === 'running' && sim.state.step < 300 * 60) {
            // F, on the step after the first blow, while the run is on.
            const press = struckAt !== null && said === null;
            sim.step({ callRepair: press });
            const events = sim.drain();
            if (press) {
                said = events.filter((e) => e.type === 'call' && e.call === 'repair');
                expect(sim.refusals().repair).toBe('no-repairs');
            }
            const f = factsOf(sim.state);
            if (f.struck && struckAt === null) struckAt = f.time;
            const showing = stepTeach(teach, f, T);
            if (showing) shown.add(showing);
        }
        expect(sim.state.phase).toBe('lost');
        expect(struckAt).not.toBeNull();
        expect(sim.state.time - struckAt).toBeGreaterThan(T.giveUp);
        expect(said).toEqual([{ type: 'call', call: 'repair', ok: false, reason: 'no-repairs' }]);
        expect(sim.state.radio.used.repair).toBe(0);
        expect(shown.has('repair')).toBe(false);
        // Tips did show on that run: it is the repair tip that is missing.
        expect(shown.has('fire')).toBe(true);
    });
});

describe('the words', () => {
    test('every prompt has words for a keyboard and for a thumb, and they name the right control', () => {
        for (const id of PROMPTS) {
            const keys = promptText(id, false);
            const touch = promptText(id, true);
            expect([id, keys.length > 20, touch.length > 20]).toEqual([id, true, true]);
            expect(touch).not.toMatch(/Press |mouse|Space/);
            expect(keys).not.toMatch(/Tap |thumb/);
        }
        expect(promptText('ammo')).toMatch(/Press R/);
        expect(promptText('repair')).toMatch(/Press F/);
        expect(promptText('air')).toMatch(/press G/);
        expect(promptText('ammo', true)).toMatch(/Tap AMMO/);
        expect(promptText('pickup', true)).toMatch(/Tap it/);
        expect(promptText('nonsense')).toBe('');
    });

    test('THE AIM TIP NAMES THE WEAK POINTS THE RULES MARK, and no others: it goes when one of them is hit', () => {
        // The tip is retired by the first round on a weak point. If it named
        // the chest, a visitor would hit the chest and watch it stay.
        const words = { head: /\bhead\b/, neck: /\bneck\b/, knee: /\bknees\b/, chest: /\bchest\b/ };
        for (const touch of [false, true]) {
            const tip = promptText('aim', touch);
            for (const zone of ['head', 'neck', 'knee', 'chest']) {
                expect([touch, zone, words[zone].test(tip)]).toEqual([touch, zone, WEAK.includes(zone)]);
            }
            expect(tip).toMatch(/weak points\.$/);
        }
        // The briefing's line is about the seams, which glow on all four
        // and take more damage on all four.
        for (const touch of [false, true]) expect(howToPlay(touch)[1]).toMatch(/head, neck, chest and knees/);
    });

    test('the briefing\'s three lines say how to aim and fire, where to aim, and what the radio is', () => {
        for (const touch of [false, true]) {
            const lines = howToPlay(touch);
            expect(lines).toHaveLength(3);
            expect(lines[0]).toMatch(/aim/);
            expect(lines[0]).toMatch(touch ? /FIRE/ : /fire/);
            expect(lines[1]).toMatch(/head, neck, chest and knees/);
            expect(lines[2]).toMatch(/Calls are limited/);
        }
        expect(howToPlay(false)[2]).toMatch(/R for ammunition, F for repairs and G for air support/);
    });

    test('the house style: no dashes for commas, no semicolons, American spelling', () => {
        const all = [...PROMPTS.flatMap((id) => [promptText(id, false), promptText(id, true)]), ...howToPlay(false), ...howToPlay(true)];
        for (const words of all) {
            expect(words).not.toMatch(/[—;]/);
            expect(words).not.toMatch(/armour|colour|centre|metre/i);
            expect(words).toMatch(/\.$/);
        }
    });
});
