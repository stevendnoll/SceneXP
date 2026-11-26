// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * Who comes next (www/titan/js/waves.js).
 *
 * The three authored lists, and the rules that decide WHEN each titan on
 * them is released. The lists are data, so their shape is held here (the
 * totals the PRD's table gives, a walker first, the apex last). The rules
 * are held against generated patterns of titans dying: whatever the visitor
 * does, the plain never holds more than the difficulty's limit, no lane
 * ever holds two, nobody stands shoulder into shoulder, and the list comes
 * out whole and in order.
 */

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const { createWaves, stepWaves, hasRoom, allReleased, totalOf } = await import('../www/titan/js/waves.js');
const { createTitan, crowds } = await import('../www/titan/js/titans.js');

const DIFFICULTIES = ['easy', 'medium', 'hard'];
const KINDS = Object.keys(CONFIG.titans.kinds);
const DT = 1 / CONFIG.sim.hz;

function seeded(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * Play a difficulty's list with titans that each live as long as `lifeOf`
 * says, a tenth of a second at a time (the rules here read the clock and
 * nothing else, so the size of a step does not matter to them). Returns
 * every release as `{ time, entry, before }`, how long a titan that was due
 * was kept waiting for room, and the three things that must hold on every
 * step, counted as the steps they did not.
 */
function play(difficulty, lifeOf, seconds = 1500) {
    const level = CONFIG.difficulty[difficulty];
    const waves = createWaves(CONFIG.waves[difficulty]);
    const releases = [];
    const broken = { limit: 0, lane: 0, crowded: 0 };
    let waited = 0;
    let living = [];
    let id = 1;
    const tick = 0.1;
    const perLane = level.perLane || 1;
    for (let step = 1; step <= seconds / tick && !(allReleased(waves) && living.length === 0); step++) {
        const time = step * tick;
        living = living.filter((titan) => titan.dies > time);
        // Each walks down its lane once it has climbed out, as the rules
        // have it (no nearer the one ahead than that one is: two to a lane
        // is held apart by sim.js, and only Chaos has two).
        for (const titan of living) {
            const pace = titan.build.step * titan.speed / titan.build.stepSeconds;
            titan.walked = Math.min(titan.lane.length, Math.max(0, time - titan.born - CONFIG.rise.seconds) * pace);
        }
        if (!allReleased(waves)) {
            const next = waves.list[waves.next];
            if (time - waves.last >= next.gap && living.length < level.limit && !hasRoom(next, living, CONFIG, level)) waited += tick;
        }
        const entry = stepWaves(waves, time, living, CONFIG, level);
        if (entry) {
            const titan = createTitan(id++, entry, CONFIG, level);
            titan.dies = time + lifeOf(entry, releases.length);
            titan.born = time;
            // A second in a lane only once the first is clear of the pit.
            const ahead = living.filter((one) => one.laneId === titan.laneId);
            if (ahead.some((one) => !(one.walked >= CONFIG.waves.queue.clear))) broken.lane += 1;
            releases.push({ time, entry, before: living.length });
            living.push(titan);
            if (living.length > level.limit) broken.limit += 1;
            const lanes = new Map();
            for (const one of living) lanes.set(one.laneId, (lanes.get(one.laneId) || 0) + 1);
            if ([...lanes.values()].some((n) => n > perLane)) broken.lane += 1;
            for (const other of living) {
                if (other !== titan && Math.abs(other.laneId - titan.laneId) === 1 && crowds(other, titan)) broken.crowded += 1;
            }
        }
    }
    return { releases, waves, left: living.length, broken, waited };
}

const SOUND = { limit: 0, lane: 0, crowded: 0 };

describe('the three lists', () => {
    test('five, thirteen and nineteen titans, the apex included (PRD 12, and Steve\'s QA of 2026-11-25: more on Medium and Hard)', () => {
        expect(DIFFICULTIES.map((d) => CONFIG.waves[d].length)).toEqual([5, 13, 19]);
        expect(totalOf(createWaves(CONFIG.waves.hard))).toBe(19);
    });

    test('MORE, NOT DIFFERENT: the lists Medium and Hard had are where they were, and the new titans come before the last two and the apex', () => {
        // What a visitor learned of the first minutes of a list still holds.
        const before = {
            medium: ['walker 3 2', 'walker 5 45', 'strider 1 26', 'brute 4 26', 'walker 3 24', 'brute 2 26', 'strider 5 24'],
            hard: [
                'walker 3 2', 'walker 5 45', 'strider 1 24', 'brute 4 24', 'walker 2 22', 'strider 3 22', 'walker 5 22',
                'brute 4 24', 'strider 1 22', 'walker 3 22', 'brute 2 24', 'walker 5 22', 'strider 1 22'
            ]
        };
        for (const [level, kept] of Object.entries(before)) {
            const list = CONFIG.waves[level].map((entry) => `${entry.kind} ${entry.lane} ${entry.gap}`);
            expect(list.slice(0, kept.length)).toEqual(kept);
            // The two before the apex take lanes one and five, so it has the middle.
            expect(CONFIG.waves[level].slice(-3, -1).map((entry) => entry.lane).sort()).toEqual([1, 5]);
        }
    });

    test('the first is a walker down the middle, soon, and the visitor has it to themselves', () => {
        for (const difficulty of DIFFICULTIES) {
            const [first, second] = CONFIG.waves[difficulty];
            expect(first).toEqual({ kind: 'walker', lane: 3, gap: 2 });
            // Long enough to walk most of the way in before another comes.
            expect(second.gap).toBeGreaterThanOrEqual(40);
        }
    });

    test('the last is the apex, down the middle, and it is the only one', () => {
        for (const difficulty of DIFFICULTIES) {
            const list = CONFIG.waves[difficulty];
            expect(list[list.length - 1]).toMatchObject({ kind: 'apex', lane: 3 });
            expect(list.filter((entry) => entry.kind === 'apex')).toHaveLength(1);
        }
    });

    test('every entry names a real kind and a real lane, and waits a real time', () => {
        const lanes = CONFIG.lanes.map((lane) => lane.id);
        for (const difficulty of DIFFICULTIES) {
            for (const entry of CONFIG.waves[difficulty]) {
                expect(KINDS).toContain(entry.kind);
                expect(lanes).toContain(entry.lane);
                expect(entry.gap).toBeGreaterThan(0);
            }
            // Every kind is met on Medium and on Hard. Easy leaves the brute out.
            const met = new Set(CONFIG.waves[difficulty].map((entry) => entry.kind));
            expect(met.size).toBe(difficulty === 'easy' ? 3 : 4);
        }
    });

    test('a harder difficulty is harder in every column of the table', () => {
        const [easy, medium, hard] = DIFFICULTIES.map((d) => CONFIG.difficulty[d]);
        for (const key of ['titanHealth', 'titanSpeed', 'limit', 'titanDamage']) {
            expect([key, easy[key] < medium[key], medium[key] < hard[key]]).toEqual([key, true, true]);
        }
        // Calls return no sooner as it gets harder, and Hard holds fewer.
        expect(easy.calls / easy.callSeconds).toBeGreaterThan(medium.calls / medium.callSeconds);
        expect(medium.calls / medium.callSeconds).toBeGreaterThan(hard.calls / hard.callSeconds);
    });
});

describe('when the next one is released', () => {
    const level = CONFIG.difficulty.medium;
    const list = CONFIG.waves.medium;
    const stand = (kind, lane) => createTitan(99, { kind, lane }, CONFIG, level, { risen: true });

    test('the first comes when its gap from the start has passed, and not before, and no breath hurries it', () => {
        const waves = createWaves(list);
        expect(stepWaves(waves, 1.99, [], CONFIG, level)).toBeNull();
        // The plain has been empty since the start, far longer than a breath
        // would be if the gap were shorter. It still waits.
        expect(CONFIG.waves.breath).toBeGreaterThan(list[0].gap);
        const slow = createWaves([{ kind: 'walker', lane: 3, gap: 20 }, list[1]]);
        expect(stepWaves(slow, 0.1, [], CONFIG, level)).toBeNull();
        expect(stepWaves(slow, 19, [], CONFIG, level)).toBeNull();
        expect(stepWaves(slow, 20, [], CONFIG, level)).toBe(slow.list[0]);
        expect(stepWaves(waves, 2, [], CONFIG, level)).toBe(list[0]);
        expect(waves.next).toBe(1);
    });

    test('the second waits out its long gap while the first lives', () => {
        const waves = createWaves(list);
        stepWaves(waves, 2, [], CONFIG, level);
        const first = [stand('walker', 3)];
        expect(stepWaves(waves, 30, first, CONFIG, level)).toBeNull();
        expect(stepWaves(waves, 2 + list[1].gap - 0.01, first, CONFIG, level)).toBeNull();
        expect(stepWaves(waves, 2 + list[1].gap, first, CONFIG, level)).toBe(list[1]);
    });

    test('AN EMPTY PLAIN BRINGS THE NEXT ONE EARLY, after a breath (PRD 12.6)', () => {
        const waves = createWaves(list);
        stepWaves(waves, 2, [], CONFIG, level);
        const first = [stand('walker', 3)];
        expect(stepWaves(waves, 20, first, CONFIG, level)).toBeNull();
        // The first falls at 20.5. Nothing yet: the breath runs from here.
        expect(stepWaves(waves, 20.5, [], CONFIG, level)).toBeNull();
        expect(stepWaves(waves, 20.5 + CONFIG.waves.breath - 0.01, [], CONFIG, level)).toBeNull();
        expect(stepWaves(waves, 20.5 + CONFIG.waves.breath, [], CONFIG, level)).toBe(list[1]);
        // And the one after that is measured from this release, not the clock.
        const second = [stand('walker', 4)];
        expect(stepWaves(waves, 30, second, CONFIG, level)).toBeNull();
        expect(stepWaves(waves, 20.5 + CONFIG.waves.breath + list[2].gap, second, CONFIG, level)).toBe(list[2]);
    });

    test('a full plain makes the next one wait, however long its gap has been over', () => {
        const waves = createWaves(list);
        waves.next = 3;
        waves.last = 0;
        // The fourth of the list is a brute for lane four. Three titans it
        // has room beside are out, and that is Medium's limit.
        expect(list[3]).toMatchObject({ kind: 'brute', lane: 4 });
        const full = [stand('walker', 2), stand('walker', 3), stand('walker', 5)].map((t, i) => ({ ...t, id: i + 1 }));
        expect(full).toHaveLength(level.limit);
        expect(hasRoom(list[3], full, CONFIG)).toBe(true);
        expect(stepWaves(waves, 500, full, CONFIG, level)).toBeNull();
        expect(stepWaves(waves, 501, full.slice(1), CONFIG, level)).toBe(list[3]);
    });

    test('a titan is not released into a lane that holds one', () => {
        const entry = { kind: 'walker', lane: 2, gap: 5 };
        expect(hasRoom(entry, [stand('walker', 2)], CONFIG)).toBe(false);
        expect(hasRoom(entry, [stand('walker', 3)], CONFIG)).toBe(true);
        expect(hasRoom(entry, [], CONFIG)).toBe(true);
    });

    test('nor beside one it would stand shoulder into shoulder with, and it keeps its place while it waits', () => {
        const brute = { kind: 'brute', lane: 2, gap: 5 };
        expect(hasRoom(brute, [stand('brute', 3)], CONFIG)).toBe(false);
        expect(hasRoom(brute, [stand('brute', 1)], CONFIG)).toBe(false);
        expect(hasRoom(brute, [stand('brute', 4)], CONFIG)).toBe(true);
        // Lanes two and four are where a brute fits: beside a walker or a
        // strider either side of it there.
        for (const lane of [2, 4]) {
            for (const beside of ['walker', 'strider']) {
                const wide = { kind: 'brute', lane, gap: 5 };
                expect([lane, beside, hasRoom(wide, [stand(beside, lane - 1), stand(beside, lane + 1)], CONFIG)]).toEqual([lane, beside, true]);
            }
        }
        // And the apex, down the middle, wants both of them clear.
        const apex = { kind: 'apex', lane: 3, gap: 5 };
        expect(hasRoom(apex, [stand('walker', 2)], CONFIG)).toBe(false);
        expect(hasRoom(apex, [stand('walker', 4)], CONFIG)).toBe(false);
        expect(hasRoom(apex, [stand('brute', 1), stand('strider', 5)], CONFIG)).toBe(true);

        const waves = createWaves([brute, { kind: 'walker', lane: 5, gap: 1 }]);
        const beside = [stand('brute', 3)];
        // Its gap is long over, and so is the walker's behind it. Neither comes.
        expect(stepWaves(waves, 100, beside, CONFIG, { ...level, limit: 9 })).toBeNull();
        expect(stepWaves(waves, 200, beside, CONFIG, { ...level, limit: 9 })).toBeNull();
        expect(waves.next).toBe(0);
        // The neighbor falls, and the brute is next, not the walker.
        expect(stepWaves(waves, 200 + CONFIG.waves.breath + 1, [], CONFIG, level)).toBe(brute);
    });
});

describe('WHATEVER THE VISITOR DOES', () => {
    test('nobody shoots: the plain fills to its limit at the authored gaps and stays there', () => {
        for (const difficulty of DIFFICULTIES) {
            // Every titan outlives the test: the worst a visitor can do.
            const { releases, waves, broken, waited } = play(difficulty, () => 1e9, 400);
            const level = CONFIG.difficulty[difficulty];
            expect(broken).toEqual(SOUND);
            expect([difficulty, releases.length]).toEqual([difficulty, level.limit]);
            expect(allReleased(waves)).toBe(false);
            // They came at their gaps, each measured from the one before,
            // and none was kept waiting for room on the way.
            let at = 0;
            releases.forEach((release, i) => {
                at += CONFIG.waves[difficulty][i].gap;
                expect(release.time).toBeCloseTo(at, 6);
            });
            expect(waited).toBe(0);
        }
    });

    test('everything dies at once: the whole list comes, in order, a breath apart', () => {
        for (const difficulty of DIFFICULTIES) {
            const { releases, waves, left, broken } = play(difficulty, () => 0.5);
            const list = CONFIG.waves[difficulty];
            expect(broken).toEqual(SOUND);
            expect(allReleased(waves)).toBe(true);
            expect(left).toBe(0);
            expect(releases.map((r) => r.entry)).toEqual(list);
            for (let i = 1; i < releases.length; i++) {
                // Each dies half a second in, and the next follows a breath later.
                expect(releases[i].time - releases[i - 1].time).toBeCloseTo(0.5 + CONFIG.waves.breath, 1);
                expect(releases[i].before).toBe(0);
            }
            // Far sooner than the gaps alone would have brought them.
            const gaps = list.reduce((sum, entry) => sum + entry.gap, 0);
            expect(releases[releases.length - 1].time).toBeLessThan(gaps * 0.5);
        }
    });

    test('titans that die when they please, over three hundred generated runs: the limit holds, no lane holds two, nobody is crowded, and the list comes out whole', () => {
        const random = seeded(8675309);
        for (let run = 0; run < 300; run++) {
            const difficulty = DIFFICULTIES[run % 3];
            // Some runs are quick kills, some slow, some a mix of both.
            const pace = [8, 40, 90, 200][run % 4];
            const { releases, waves, left, broken } = play(difficulty, () => 1 + random() * pace, 6000);
            expect([run, broken]).toEqual([run, SOUND]);
            expect([run, allReleased(waves), left]).toEqual([run, true, 0]);
            expect(releases.map((r) => r.entry)).toEqual(CONFIG.waves[difficulty]);
            // Released one at a time, and time runs forward.
            for (let i = 1; i < releases.length; i++) expect(releases[i].time).toBeGreaterThan(releases[i - 1].time);
        }
    });

    test('AS AUTHORED, NOBODY WAITS FOR ROOM on a middling run, where every titan lives seventy seconds', () => {
        for (const difficulty of DIFFICULTIES) {
            // Seventy seconds is long enough to be standing at the line
            // beside the next two or three.
            const { waves, broken, waited, releases } = play(difficulty, () => 70, 2000);
            expect(broken).toEqual(SOUND);
            expect(allReleased(waves)).toBe(true);
            // Measured 2026-11-23: no waiting at all, on any difficulty, at
            // forty and at seventy seconds. (At a hundred, Hard's apex waits
            // twenty-four seconds for the middle to clear, and nothing else
            // waits anywhere.)
            expect([difficulty, waited]).toEqual([difficulty, 0]);
            const apexAt = releases[releases.length - 1].time;
            const gaps = CONFIG.waves[difficulty].reduce((sum, entry) => sum + entry.gap, 0);
            expect(apexAt).toBeLessThan(gaps + 30);
        }
    });
});

describe('CHAOS (Steve\'s QA, 2026-11-25: "3x the number of titans but the user gets the rocket launcher with unlimited ammo")', () => {
    const LIST = CONFIG.waves.chaos;
    const LEVEL = CONFIG.difficulty.chaos;

    test('three times Medium\'s nine, eight out at once (two to a lane), faster than Hard, one apex and it is last, and every kind met', () => {
        // Three times Medium as Medium was when Chaos was made. Medium has
        // thirteen since (2026-11-25), and Chaos was left as it was.
        expect(LIST).toHaveLength(27);
        // Steve's QA, 2026-11-25: "way too easy, we need more simultaneous
        // titans and the titans could be a little faster".
        expect(LEVEL.perLane).toBe(2);
        expect(LEVEL.limit).toBeGreaterThan(CONFIG.lanes.length);
        expect(LEVEL.limit).toBeLessThanOrEqual(CONFIG.lanes.length * LEVEL.perLane);
        expect(LEVEL.titanSpeed).toBeGreaterThan(CONFIG.difficulty.hard.titanSpeed);
        // Every other difficulty keeps one to a lane.
        for (const name of DIFFICULTIES) expect(CONFIG.difficulty[name].perLane || 1).toBe(1);
        expect(LIST[0]).toEqual({ kind: 'walker', lane: 3, gap: 2 });
        expect(LIST[LIST.length - 1]).toMatchObject({ kind: 'apex', lane: 3 });
        expect(LIST.filter((entry) => entry.kind === 'apex')).toHaveLength(1);
        expect(new Set(LIST.map((entry) => entry.kind)).size).toBe(KINDS.length);
        const lanes = CONFIG.lanes.map((lane) => lane.id);
        for (const entry of LIST) {
            expect(KINDS).toContain(entry.kind);
            expect(lanes).toContain(entry.lane);
            expect(entry.gap).toBeGreaterThan(0);
        }
        // A brute only where a brute has room: lanes two and four.
        for (const entry of LIST.filter((one) => one.kind === 'brute')) expect([2, 4]).toContain(entry.lane);
        // Rockets in hand from the start, and one stone a throw.
        expect(LEVEL).toMatchObject({ home: 'rockets', volley: 1 });
    });

    test('A SECOND IN A LANE only once the first is clear of its pit, never a third, and only on Chaos', () => {
        const Q = CONFIG.waves.queue;
        const walker = { kind: 'walker', lane: 3, gap: 1 };
        const ahead = (walked) => Object.assign(createTitan(70, { kind: 'walker', lane: 3 }, CONFIG, LEVEL), { walked });
        expect(hasRoom(walker, [ahead(Q.clear - 1)], CONFIG, LEVEL)).toBe(false);
        expect(hasRoom(walker, [ahead(Q.clear)], CONFIG, LEVEL)).toBe(true);
        expect(hasRoom(walker, [ahead(400), ahead(300)], CONFIG, LEVEL)).toBe(false);
        expect(hasRoom(walker, [ahead(400)], CONFIG, CONFIG.difficulty.medium)).toBe(false);
        expect(hasRoom(walker, [ahead(400)], CONFIG)).toBe(false);
        // Clear of the pit: more than the widest titan's climb throws up.
        expect(Q.clear).toBeGreaterThanOrEqual(100);
    });

    test('A SECOND HELD BEHIND ONE AT THE LINE WAITS IN FRONT OF THE JETS, well back from it: every pair the Chaos list can put in one lane', async () => {
        const { lanePoint, rangeOf, walkedAtRange } = await import('../www/titan/js/field.js');
        const { laneOf } = await import('../www/titan/js/titans.js');
        const Q = CONFIG.waves.queue;
        let pairs = 0;
        for (let i = 0; i < LIST.length; i++) {
            for (let j = i + 1; j < LIST.length; j++) {
                if (LIST[i].lane !== LIST[j].lane) continue;
                pairs += 1;
                const ahead = laneOf(LIST[i].kind, LIST[i].lane, CONFIG);
                const mine = laneOf(LIST[j].kind, LIST[j].lane, CONFIG);
                const front = rangeOf(lanePoint(ahead, ahead.length));
                const step = CONFIG.titans.kinds[LIST[j].kind].step;
                // As sim.js holds it, and titans.js stops it on a whole step.
                const walked = Math.max(0, Math.floor(walkedAtRange(mine, front + Q.behind) / step) * step);
                const range = rangeOf(lanePoint(mine, walked));
                expect([i, j, range < CONFIG.world.barricade.range - 10, range - front > 100]).toEqual([i, j, true, true]);
            }
        }
        expect(pairs).toBeGreaterThan(40);
    });

    test('THE LANES TAKE TURNS: each titan but the apex takes the lane of the one five before it', () => {
        for (let i = 5; i < LIST.length - 2; i++) expect([i, LIST[i].lane]).toEqual([i, LIST[i - 5].lane]);
    });

    test('whatever the visitor does, over a hundred generated runs: the limit holds, no lane holds two, nobody is crowded, and the list comes out whole', () => {
        const random = seeded(4815162342);
        for (let run = 0; run < 100; run++) {
            const pace = [8, 40, 90, 200][run % 4];
            const { releases, waves, left, broken } = play('chaos', () => 1 + random() * pace, 9000);
            expect([run, broken]).toEqual([run, SOUND]);
            expect([run, allReleased(waves), left]).toEqual([run, true, 0]);
            expect(releases.map((r) => r.entry)).toEqual(LIST);
        }
    });

    test('AS AUTHORED, NOBODY WAITS FOR ROOM when every titan is felled within forty seconds, and a slower visitor has eight out', () => {
        const { waves, broken, waited, releases } = play('chaos', () => 40, 2000);
        expect(broken).toEqual(SOUND);
        expect(allReleased(waves)).toBe(true);
        // Nobody but the apex, which waits for the middle to clear.
        expect(waited).toBeLessThan(25);
        // Six or seven out at once at that pace (a titan every six seconds),
        // more than five lanes could ever hold one to a lane.
        expect(Math.max(...releases.map((r) => r.before))).toBeGreaterThanOrEqual(CONFIG.lanes.length);
        const slow = play('chaos', () => 70, 3000);
        expect(slow.broken).toEqual(SOUND);
        expect(Math.max(...slow.releases.map((r) => r.before))).toBe(LEVEL.limit - 1);
        // The last of them out three minutes or so in: half again as quick
        // as when they came ten seconds apart.
        const apexAt = releases[releases.length - 1].time;
        expect(apexAt).toBeGreaterThan(150);
        expect(apexAt).toBeLessThan(240);
    });
});
