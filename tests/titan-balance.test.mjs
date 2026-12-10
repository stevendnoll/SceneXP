// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The balance bands (specs/titan PLANNING 15.3).
 *
 * Three scripted players of stated skill play whole runs through the real
 * rules (tests/helpers/titan-bot.mjs). This file holds the four outcomes the
 * difficulty table exists to produce (PRD 12):
 *
 *   - the modest player wins Easy most of the time;
 *   - and loses Hard nearly always;
 *   - the competent player wins Medium about half the time;
 *   - the skilled player wins Hard more often than not.
 *
 * EVERY RUN HERE IS SEEDED, so each count below is the same every time and
 * this cannot fail by luck. What it can fail for is a real change to a rule
 * or a number, which is the point: retune, print the table again
 * (scripts/titan-balance.mjs), and write the new counts here beside the
 * bands. Each band is set from a wider sample, with how far inside it the
 * measurement sits written next to it.
 *
 * The players set a starting point. They are not evidence about a real
 * visitor, and Steve's own play overrules them.
 */
import { PLAYERS, playRun, seeded } from './helpers/titan-bot.mjs';
import { outside } from './helpers/outside.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');

const RUNS = 10;
const SEED = 20261123;

// THE BATCHES RUN OUTSIDE JEST'S SANDBOX, in worker threads, which are plain
// Node (tests/helpers/outside.mjs). Forty whole runs took thirty-three
// seconds inside the sandbox and take about three outside it, side by side.
// The rules those runs drive are covered by the suites that step them here:
// titan-sim, titan-titans, titan-gun, titan-radio, titan-pickups.
const batch = async ({ difficulty, player, runs, seed }, load) => {
    const { TITAN_CONFIG } = await load('www/titan/js/config.js');
    const { playMany } = await load('tests/helpers/titan-bot.mjs');
    const r = playMany(TITAN_CONFIG, difficulty, player, runs, seed);
    // Plain numbers only: this crosses back from the worker.
    return {
        wins: r.wins, timeouts: r.timeouts, wonSeconds: r.wonSeconds, lostAt: r.lostAt,
        arrived: r.arrived, blows: r.blows, fellAt: r.fellAt, air: r.air, icons: r.icons
    };
};

const cell = (difficulty, player) => outside(batch, { difficulty, player, runs: RUNS, seed: SEED });
// All four started at once, each awaited by the test that reads it.
const BATCHES = {
    easyModest: cell('easy', 'modest'),
    hardModest: cell('hard', 'modest'),
    mediumCompetent: cell('medium', 'competent'),
    hardSkilled: cell('hard', 'skilled')
};
// A batch that fails is reported by its own test, not as a stray rejection.
for (const pending of Object.values(BATCHES)) pending.catch(() => {});

describe('the scripted players', () => {
    test('three of them, each steadier, sharper and quicker than the last', () => {
        const { modest, competent, skilled } = PLAYERS;
        expect(Object.keys(PLAYERS)).toEqual(['modest', 'competent', 'skilled']);
        for (const [worse, better] of [[modest, competent], [competent, skilled]]) {
            expect(better.wobble).toBeLessThan(worse.wobble);
            expect(better.weak).toBeGreaterThan(worse.weak);
            expect(better.react).toBeLessThan(worse.react);
            expect(better.icons).toBeGreaterThan(worse.icons);
        }
    });

    test('a seed is a run: the same seed plays the same game, and another plays another', () => {
        // Short runs: a minute and a half each is plenty to tell them apart.
        const a = playRun(CONFIG, 'easy', 'competent', 7, { maxSeconds: 90 });
        const b = playRun(CONFIG, 'easy', 'competent', 7, { maxSeconds: 90 });
        const c = playRun(CONFIG, 'easy', 'competent', 8, { maxSeconds: 90 });
        expect(b).toEqual(a);
        expect(c.time === a.time && c.fired === a.fired).toBe(false);
        const random = seeded(1);
        const first = [random(), random(), random()];
        const again = seeded(1);
        expect([again(), again(), again()]).toEqual(first);
        expect(first.every((v) => v >= 0 && v < 1)).toBe(true);
    });

    test('they play the game a visitor plays: they hit most of what they aim at, and the sharper ones find the seams', () => {
        const hits = {};
        const weak = {};
        const seam = {};
        for (const player of Object.keys(PLAYERS)) {
            const run = playRun(CONFIG, 'easy', player, SEED, { maxSeconds: 150 });
            hits[player] = run.hitRate;
            weak[player] = run.weakRate;
            seam[player] = run.seamRate;
            // A weak point is a seam, so there are never more of them.
            expect(run.weakRate).toBeLessThanOrEqual(run.seamRate);
            expect(run.fired).toBeGreaterThan(150);
            // A titan is a hundred meters tall. Nobody misses it often. (A
            // boulder is nine meters across and far off, and an unsteady
            // hand does miss that, so the bar is a little under what it
            // was before titans threw them.)
            expect([player, run.hitRate > 0.6, run.hitRate <= 1]).toEqual([player, true, true]);
        }
        // Each sharper player puts more of its rounds on a seam.
        expect(seam.competent).toBeGreaterThan(seam.modest);
        expect(seam.skilled).toBeGreaterThan(seam.competent);
        // The three small ones, which are all the rules call a weak point,
        // are another matter and are NOT ordered by skill. These players
        // are chest shooters by design: the sharper one opens fire deeper
        // in the fog, where only the chest is a fair target, and has felled
        // a titan before its head or its knees are worth going for. So each
        // lands some rounds on them, and nothing more is claimed.
        for (const player of Object.keys(PLAYERS)) expect([player, weak[player] > 0]).toEqual([player, true]);
        expect(hits.skilled).toBeGreaterThan(hits.modest);
    });
});

describe('EACH WEAPON ARRIVES WHEN IT HAS SOMETHING TO DO (TASKS T4)', () => {
    // The first icon of a run is the one a good player can meet over an
    // empty plain: the first titan is down and the second is still in the
    // fog. Measured 2026-11-24 with the first rockets ten seconds sooner
    // than they are now: the skilled player had a titan in view while that
    // icon hung in 5 runs of 20 on Medium and in none of 20 on Hard.
    const firstIcons = async ({ difficulty, player, seeds }, load) => {
        const { TITAN_CONFIG } = await load('www/titan/js/config.js');
        const { iconsWithTargets } = await load('tests/helpers/titan-bot.mjs');
        return seeds.map((seed) => iconsWithTargets(TITAN_CONFIG, difficulty, player, seed, 1)[0]);
    };
    const SEEDS = Array.from({ length: 12 }, (_, i) => (SEED + i * 7919) >>> 0);

    test('the first icon of a run never hangs over an empty plain, for either player who takes icons, on any difficulty', async () => {
        const jobs = [];
        for (const difficulty of ['easy', 'medium', 'hard']) {
            for (const player of ['competent', 'skilled']) {
                jobs.push(outside(firstIcons, { difficulty, player, seeds: SEEDS }).then((seen) => ({ difficulty, player, seen })));
            }
        }
        for (const { difficulty, player, seen } of await Promise.all(jobs)) {
            expect(seen).toHaveLength(SEEDS.length);
            expect([difficulty, player, seen.filter(Boolean).length]).toEqual([difficulty, player, SEEDS.length]);
        }
    });

    test('and the schedules are still what the brief asks: the same list every run, in time order, a different one for each difficulty', () => {
        const lists = ['easy', 'medium', 'hard'].map((difficulty) => CONFIG.pickups[difficulty]);
        for (const list of lists) {
            for (let i = 1; i < list.length; i++) expect(list[i].at).toBeGreaterThan(list[i - 1].at + CONFIG.pickups.live);
            // Rockets first, on every difficulty: the plainest of the three to use.
            expect(list[0].weapon).toBe('rockets');
        }
        // Ten on Medium and twelve on Hard since every icon became rockets,
        // one every thirty-five seconds (Steve's QA, 2026-11-25).
        expect(lists.map((list) => list.length)).toEqual([2, 10, 12]);
    });
});

describe('THE FOUR BANDS', () => {
    test('the modest player wins Easy most of the time', async () => {
        // Measured 2026-11-23: 10 of 10 here, and 40 of 40 on each of two
        // other seeds. The band is 7 or more: three runs of margin.
        const r = await BATCHES.easyModest;
        expect(r.timeouts).toBe(0);
        expect(r.wins).toBeGreaterThanOrEqual(7);
        // And a won run is about as long as the PRD asks (three minutes):
        // between two and six. Measured 4:44.
        expect(r.wonSeconds).toBeGreaterThan(120);
        expect(r.wonSeconds).toBeLessThan(360);
    });

    test('and loses Hard nearly always', async () => {
        // Measured: 0 of 10 here, 0 of 40 on each of two other seeds. The
        // band is 1 or fewer.
        const r = await BATCHES.hardModest;
        expect(r.timeouts).toBe(0);
        expect(r.wins).toBeLessThanOrEqual(1);
        // It does not lose at once: titans fall first.
        expect(r.lostAt).toBeGreaterThan(1);
    });

    test('the competent player wins Medium about half the time', async () => {
        // Measured: 7 of 10 here, 65 and 70 percent of 40 on two other
        // seeds. "About half" is held as 3 to 9 of 10: neither a walkover
        // nor out of reach. It sat toward the easy side, on purpose, until
        // Steve had played it. He found Medium too easy (2026-11-25), and
        // since the lance was cut, Medium's throws became volleys and a
        // weapon just taken waits: 6 of 10 here. His play sets it now, not
        // this count, and nothing was tuned to it.
        const r = await BATCHES.mediumCompetent;
        expect(r.timeouts).toBe(0);
        expect(r.wins).toBeGreaterThanOrEqual(3);
        expect(r.wins).toBeLessThanOrEqual(9);
        // About five minutes, the PRD asks. Measured 6:02.
        expect(r.wonSeconds).toBeGreaterThan(240);
        expect(r.wonSeconds).toBeLessThan(480);
        // TITANS REACH THE LINE AND STRIKE. A balance that fells every one
        // in the fog is a game nobody sees: the first table did exactly
        // that, at 430 meters and no blows. Measured: 4.3 arrive, 10 blows,
        // and they fall 180 meters out on average.
        expect(r.arrived).toBeGreaterThan(1.5);
        expect(r.blows).toBeGreaterThan(3);
        expect(r.fellAt).toBeLessThan(CONFIG.stages.emerged - 100);
    });

    test('the skilled player wins Hard more often than not', async () => {
        // Measured: 7 of 10 here, 70 and 80 percent of 40 on two other
        // seeds. The band is 5 or more. Since 2026-11-25 (the lance cut, a
        // weapon just taken waits): 5 of 10 here. With Medium's volley on
        // Hard as well it was 2, which is why Hard throws one.
        const r = await BATCHES.hardSkilled;
        expect(r.timeouts).toBe(0);
        expect(r.wins).toBeGreaterThanOrEqual(5);
        // About eight minutes, the PRD asks. Measured 6:53.
        expect(r.wonSeconds).toBeGreaterThan(300);
        expect(r.wonSeconds).toBeLessThan(600);
        // Hard is won with the radio and the icons, not the gun alone
        // (PRD 12.3). Measured: 6.8 strikes and 5.8 of 6 icons a run.
        expect(r.air).toBeGreaterThan(3);
        expect(r.icons).toBeGreaterThan(4);
        // And it is a fight at the line even for this player: titans arrive
        // and the emplacement is struck. Measured: 5.0 arrive, 7.2 blows.
        // A Hard as gentle as Easy is one where none do (measured: none
        // arrived, in ten runs out of ten won).
        expect(r.arrived).toBeGreaterThan(2);
        expect(r.blows).toBeGreaterThan(2);
    });
});
