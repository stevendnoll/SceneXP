// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * One titan's life (www/titan/js/titans.js): the walk in, the blows at the
 * line, the stagger, and the fall. All of it pure, so all of it is stepped
 * here a sixtieth of a second at a time with no renderer.
 *
 * THREE SENTENCES OF THE PRD ARE HELD HERE AS PROPERTIES, not as examples:
 *
 *   - the emplacement is only ever hurt by a blow the visitor could have
 *     seen coming: every strike follows a complete wind-up (8.7.3);
 *   - a stagger cancels a wind-up (8.5.3);
 *   - a dying titan stops being a threat and a target at once (8.8.4).
 *
 * And one of the plan's: what is drawn is what is scored, so the pose a
 * titan is in must never jump, and the foot it stands on must never slide,
 * in ANY state, not only the walk.
 */

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const { rangeOf, STAGES } = await import('../www/titan/js/field.js');
const { jointsOf } = await import('../www/titan/js/rig.js');
const { lowestOf, walkPlacement, plantedSpot } = await import('../www/titan/js/gait.js');
const {
    createTitan, stepTitan, hurtTitan, poseOf, isLiving, waitOf, halfWidthOf, laneOf, crowds, fallFor,
    stanceOf, kneelWeight, fallWeight, reelOf, reelBy, REELS
} = await import('../www/titan/js/titans.js');

const KINDS = Object.keys(CONFIG.titans.kinds);
const DT = 1 / CONFIG.sim.hz;
const MEDIUM = CONFIG.difficulty.medium;
const other = (which) => (which === 'L' ? 'R' : 'L');
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const make = (kind = 'walker', lane = 3, level = MEDIUM) => createTitan(1, { kind, lane }, CONFIG, level, { risen: true });

/** Step a titan for `seconds`, gathering its events and what it struck for. */
function run(titan, seconds, events = []) {
    let blows = 0;
    for (let i = 0; i < Math.round(seconds / DT); i++) blows += stepTitan(titan, DT, CONFIG, events);
    return { events, blows };
}

/** A titan standing at the line, having just arrived. */
function atLine(kind = 'walker', lane = 3, level = MEDIUM) {
    const titan = make(kind, lane, level);
    titan.walked = titan.lane.length - 1e-6;
    run(titan, DT);
    return titan;
}

const joints = (titan) => {
    const placed = poseOf(titan, CONFIG);
    return jointsOf(titan.build, placed.pose, placed.place);
};

/** Fold a knee: exactly enough damage to it, in one blow. */
const fold = (titan, down, events = []) => hurtTitan(titan, { amount: titan.need, zone: 'knee', side: down, cause: 'mg' }, CONFIG, events);

describe('a titan, released', () => {
    test('it is walking, hidden, at the far end of its own lane, with its kind\'s health', () => {
        for (const kind of KINDS) {
            const titan = make(kind);
            const spec = CONFIG.titans.kinds[kind];
            // Its kind's health, by the difficulty's own share of it.
            const health = Math.round(spec.health * MEDIUM.titanHealth);
            expect(titan).toMatchObject({ kind, laneId: 3, state: 'walking', stage: 'hidden', walked: 0, hp: health, maxHp: health });
            expect(titan.range).toBeGreaterThanOrEqual(CONFIG.stages.release - 1e-9);
            expect(isLiving(titan)).toBe(true);
        }
    });

    test('a difficulty scales its health, its pace and its blow, and nothing else', () => {
        const easy = make('brute', 2, CONFIG.difficulty.easy);
        const hard = make('brute', 2, CONFIG.difficulty.hard);
        const spec = CONFIG.titans.kinds.brute;
        expect(easy.maxHp).toBe(Math.round(spec.health * CONFIG.difficulty.easy.titanHealth));
        expect(hard.maxHp).toBe(Math.round(spec.health * CONFIG.difficulty.hard.titanHealth));
        expect(hard.blow).toBeCloseTo(spec.strike * CONFIG.difficulty.hard.titanDamage, 12);
        expect(hard.speed).toBe(CONFIG.difficulty.hard.titanSpeed);
        expect(hard.lane.length).toBe(easy.lane.length);
        expect(hard.need).toBe(easy.need);
    });

    test('a taller kind stands further out, and its lane ends on its own spot', () => {
        for (const kind of KINDS) {
            for (const spec of CONFIG.lanes) {
                const lane = laneOf(kind, spec.id, CONFIG);
                expect(rangeOf(lane.to)).toBeCloseTo(spec.stand + CONFIG.titans.kinds[kind].back, 9);
            }
        }
        expect(rangeOf(laneOf('apex', 3, CONFIG).to)).toBeGreaterThan(rangeOf(laneOf('walker', 3, CONFIG).to) + 30);
    });
});

describe('walking in', () => {
    test('its pace is its step over its step time, hurried by the difficulty, and it never passes its spot', () => {
        const titan = make('strider', 4, CONFIG.difficulty.hard);
        run(titan, 10);
        const spec = CONFIG.titans.kinds.strider;
        expect(titan.walked).toBeCloseTo(10 * spec.step * CONFIG.difficulty.hard.titanSpeed / spec.stepSeconds, 6);
        run(titan, 200);
        expect(titan.walked).toBe(titan.lane.length);
        expect(titan.range).toBeCloseTo(rangeOf(titan.lane.to), 9);
    });

    test('one footfall a step, feet in turn, each where that foot is planted, and one more to close', () => {
        for (const kind of KINDS) {
            const titan = make(kind, 2);
            const { events } = run(titan, 200);
            const falls = events.filter((e) => e.type === 'footfall');
            // A foot lands at the start of each whole step after the first,
            // and the closing half step sets the last one down.
            expect(falls).toHaveLength(titan.lane.steps + 1);
            falls.slice(0, -1).forEach((fall, i) => {
                const step = i + 1;
                const which = step % 2 === 0 ? 'L' : 'R';
                const spot = plantedSpot(titan.build, titan.lane, step, which);
                expect([kind, step, fall.foot]).toEqual([kind, step, which]);
                expect(fall.x).toBeCloseTo(spot.x, 9);
                expect(fall.z).toBeCloseTo(spot.z, 9);
            });
            for (let i = 1; i < falls.length; i++) expect(falls[i].foot).not.toBe(falls[i - 1].foot);
            // The last two are side by side at the line, a hip's width apart.
            const [a, b] = falls.slice(-2);
            expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeCloseTo(titan.build.hipHalf * 2, 6);
        }
    });

    test('where the rules say a foot fell is where the drawn foot is', () => {
        const titan = make('walker', 5);
        const events = [];
        for (let i = 0; i < 60 * 30; i++) {
            const before = events.length;
            stepTitan(titan, DT, CONFIG, events);
            const fall = events.slice(before).find((e) => e.type === 'footfall');
            if (!fall) continue;
            const sole = joints(titan)[`sole${fall.foot}`];
            // The step it lands on: within a step's travel of the spot, and down.
            expect(Math.hypot(sole[0] - fall.x, sole[2] - fall.z)).toBeLessThan(0.2);
            expect(Math.abs(sole[1])).toBeLessThan(0.05);
        }
        expect(events.filter((e) => e.type === 'footfall').length).toBeGreaterThan(5);
    });

    test('its arrival is staged, each stage once and in order, and then it has arrived', () => {
        for (const kind of KINDS) {
            const titan = make(kind, 1);
            const { events } = run(titan, 200);
            expect(events.filter((e) => e.type === 'stage').map((e) => e.stage)).toEqual(STAGES.slice(1));
            expect(events.filter((e) => e.type === 'arrived')).toHaveLength(1);
            expect(titan.state).not.toBe('walking');
            // Nothing is reported out of order: the arrival is after the last stage.
            const last = events.map((e) => e.type).lastIndexOf('stage');
            expect(events.findIndex((e) => e.type === 'arrived')).toBeGreaterThan(last);
        }
    });

    test('a walker is in view on Medium for about fifty seconds (PRD 8.1.4)', () => {
        const titan = make('walker', 3);
        const { events } = run(titan, 200);
        void events;
        const speed = titan.build.step / titan.build.stepSeconds;
        const seen = (CONFIG.stages.silhouette - 80 - rangeOf(titan.lane.to)) / speed;
        // From the silhouette showing (about 520 meters) to the line.
        expect(seen).toBeGreaterThan(40);
        expect(seen).toBeLessThan(60);
    });
});

describe('at the line', () => {
    const S = CONFIG.strike;

    test('it waits, winds up, swings, and the blow lands as the swing ends: once every cycle, to the step', () => {
        const titan = atLine('walker');
        const landed = [];
        const wound = [];
        for (let i = 1; i <= Math.round(3.6 * S.every / DT); i++) {
            const events = [];
            const blow = stepTitan(titan, DT, CONFIG, events);
            if (events.some((e) => e.type === 'windup')) wound.push(i);
            if (blow > 0) {
                landed.push(i);
                expect(blow).toBe(titan.blow);
                expect(events.find((e) => e.type === 'strike')).toMatchObject({ id: titan.id, damage: titan.blow });
            }
        }
        const steps = (seconds) => Math.round(seconds / DT);
        expect(landed).toHaveLength(3);
        // The first lands a wait, a wind-up and a swing after it arrived.
        expect(Math.abs(landed[0] - steps(waitOf(S) + S.windup + S.swing))).toBeLessThanOrEqual(1);
        expect(Math.abs(landed[1] - landed[0] - steps(S.every))).toBeLessThanOrEqual(1);
        expect(Math.abs(landed[2] - landed[1] - steps(S.every))).toBeLessThanOrEqual(1);
        // And the visitor is told the whole telegraph ahead of each.
        expect(wound).toHaveLength(4);
        landed.forEach((at, i) => expect(Math.abs(at - wound[i] - steps(S.windup + S.swing))).toBeLessThanOrEqual(1));
    });

    test('the telegraph says how long there is, and it is long enough to answer', () => {
        const titan = atLine('brute');
        const { events } = run(titan, S.every);
        const windup = events.find((e) => e.type === 'windup');
        expect(windup.seconds).toBeCloseTo(S.windup + S.swing, 12);
        expect(S.windup).toBeGreaterThanOrEqual(1.5);
        expect(waitOf(S)).toBeGreaterThan(0);
        expect(waitOf(S) + S.windup + S.swing + S.recover).toBeCloseTo(S.every, 12);
    });

    test('NO BLOW WITHOUT A COMPLETE WIND-UP, however it is staggered (PRD 8.7.3)', () => {
        // A long life at the line, with knees folded at seeded moments.
        let seed = 20261123;
        const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
        for (const kind of KINDS) {
            const titan = atLine(kind);
            let woundAt = null;
            let blows = 0;
            let cancelled = 0;
            for (let i = 1; i <= 60 * 400; i++) {
                const events = [];
                // Often enough while it is winding up or swinging that about
                // half of its blows are cut short, and now and then otherwise.
                const busy = titan.state === 'windup' || titan.state === 'striking';
                if (random() < (busy ? 0.005 : 0.0004) && !titan.stagger) {
                    // Each fold needs more than the last, so top its health
                    // up first: this is a test of blows, not of dying.
                    titan.hp = titan.maxHp + titan.need;
                    fold(titan, random() < 0.5 ? 'L' : 'R', events);
                    const stagger = events.find((e) => e.type === 'stagger');
                    if (stagger && stagger.cancelled) cancelled += 1;
                    // Whatever it was winding up is gone.
                    woundAt = null;
                }
                const blow = stepTitan(titan, DT, CONFIG, events);
                if (events.some((e) => e.type === 'windup')) woundAt = i;
                if (blow > 0) {
                    blows += 1;
                    expect([kind, i, woundAt !== null]).toEqual([kind, i, true]);
                    expect((i - woundAt) * DT).toBeGreaterThanOrEqual(S.windup + S.swing - 2 * DT);
                    woundAt = null;
                }
            }
            // The run did strike, and did have wind-ups cut short.
            expect(blows).toBeGreaterThan(10);
            expect(cancelled).toBeGreaterThan(10);
            expect(isLiving(titan)).toBe(true);
        }
    });

    test('a staggered titan does not strike, and starts its wait again when it is up', () => {
        const titan = atLine('walker');
        run(titan, waitOf(S) + S.windup * 0.7);
        expect(titan.state).toBe('windup');
        const events = [];
        fold(titan, 'R', events);
        expect(events.find((e) => e.type === 'stagger')).toMatchObject({ knee: 'R', cancelled: true });
        const down = run(titan, CONFIG.stagger.down + CONFIG.stagger.rise - 2 * DT);
        expect(down.blows).toBe(0);
        expect(titan.state).toBe('staggered');
        const up = run(titan, 4 * DT);
        expect(up.events.some((e) => e.type === 'rise')).toBe(true);
        expect(titan.state).toBe('waiting');
        expect(titan.t).toBeLessThan(4 * DT);
        // The next blow is a whole wait, wind-up and swing away.
        const next = run(titan, waitOf(S) + S.windup + S.swing - 6 * DT);
        expect(next.blows).toBe(0);
        expect(run(titan, 8 * DT).blows).toBe(titan.blow);
    });

    test('a stagger in the middle of the swing stops the blow too', () => {
        const titan = atLine('walker');
        run(titan, waitOf(S) + S.windup + S.swing * 0.5);
        expect(titan.state).toBe('striking');
        const events = [];
        fold(titan, 'L', events);
        expect(events.find((e) => e.type === 'stagger').cancelled).toBe(true);
        expect(run(titan, S.swing).blows).toBe(0);
    });
});

describe('a knee', () => {
    test('only damage to a knee folds it, each knee keeps its own count, and it folds at the need exactly', () => {
        const titan = make('brute');
        titan.walked = 200;
        const events = [];
        const need = titan.need;
        hurtTitan(titan, { amount: need * 2, zone: 'chest', side: null, cause: 'mg' }, CONFIG, events);
        // The thigh and the shin are the same leg, and are not the knee.
        hurtTitan(titan, { amount: need * 2, zone: 'body', side: 'L', cause: 'mg' }, CONFIG, events);
        expect(titan.knee).toEqual({ L: 0, R: 0 });
        hurtTitan(titan, { amount: need * 0.6, zone: 'knee', side: 'L', cause: 'mg' }, CONFIG, events);
        hurtTitan(titan, { amount: need * 0.6, zone: 'knee', side: 'R', cause: 'mg' }, CONFIG, events);
        expect(titan.stagger).toBeNull();
        expect(titan.knee).toEqual({ L: need * 0.6, R: need * 0.6 });
        hurtTitan(titan, { amount: need * 0.4 - 1, zone: 'knee', side: 'L', cause: 'mg' }, CONFIG, events);
        expect(titan.stagger).toBeNull();
        hurtTitan(titan, { amount: 1, zone: 'knee', side: 'L', cause: 'mg' }, CONFIG, events);
        expect(titan.stagger).toMatchObject({ down: 'L', from: 'walk' });
        expect(titan.state).toBe('staggered');
        expect(events.filter((e) => e.type === 'stagger')).toHaveLength(1);
        // The folded knee starts again from nothing. The other keeps what it had.
        expect(titan.knee).toEqual({ L: 0, R: need * 0.6 });
    });

    test('each later stagger needs half as much again, and damage while it is down does not count toward it', () => {
        const titan = make('brute');
        titan.walked = 200;
        const first = titan.need;
        expect(first).toBe(CONFIG.stagger.need);
        fold(titan, 'L');
        expect(titan.need).toBeCloseTo(first * CONFIG.stagger.grow, 9);
        expect(titan.staggers).toBe(1);
        // Hammering the knees of a titan that is down hurts it and folds nothing.
        const hp = titan.hp;
        for (let i = 0; i < 20; i++) hurtTitan(titan, { amount: 100, zone: 'knee', side: 'R', cause: 'mg' }, CONFIG, []);
        expect(titan.hp).toBe(hp - 2000);
        expect(titan.knee.R).toBe(0);
        expect(titan.staggers).toBe(1);
        run(titan, CONFIG.stagger.down + CONFIG.stagger.rise + DT);
        expect(titan.stagger).toBeNull();
        // Up again: the old need is no longer enough, the new one is.
        hurtTitan(titan, { amount: first, zone: 'knee', side: 'R', cause: 'mg' }, CONFIG, []);
        expect(titan.stagger).toBeNull();
        hurtTitan(titan, { amount: first * (CONFIG.stagger.grow - 1), zone: 'knee', side: 'R', cause: 'mg' }, CONFIG, []);
        expect(titan.stagger).toMatchObject({ down: 'R' });
    });

    test('a staggered walker stops where it is for the whole of it, and walks on from there', () => {
        const titan = make('walker');
        run(titan, 20);
        const walked = titan.walked;
        const events = [];
        fold(titan, 'L', events);
        expect(events.find((e) => e.type === 'stagger').cancelled).toBe(false);
        const total = CONFIG.stagger.down + CONFIG.stagger.rise;
        run(titan, total - 2 * DT);
        expect(titan.walked).toBe(walked);
        run(titan, 4 * DT);
        expect(titan.state).toBe('walking');
        run(titan, 1);
        expect(titan.walked).toBeGreaterThan(walked + 5);
    });

    test('down on a knee, its head and chest come into easier reach (PRD 8.5.3)', () => {
        for (const kind of KINDS) {
            for (const down of ['L', 'R']) {
                for (const where of ['walk', 'line']) {
                    const titan = where === 'walk' ? make(kind) : atLine(kind);
                    if (where === 'walk') titan.walked = 6.4 * titan.build.step;
                    const before = joints(titan);
                    fold(titan, down);
                    run(titan, CONFIG.stagger.fall + 1);
                    const after = joints(titan);
                    const drop = (name) => before[name][1] - after[name][1];
                    expect([kind, down, where, drop('headCenter') > titan.build.height * 0.2]).toEqual([kind, down, where, true]);
                    expect(drop('neckBase')).toBeGreaterThan(titan.build.height * 0.15);
                    // And it is on that knee: the joint is down by the ankles.
                    expect(after[`knee${down}`][1]).toBeLessThan(titan.build.knee[2]);
                    expect(after[`knee${other(down)}`][1]).toBeGreaterThan(after[`knee${down}`][1] + titan.build.shin * 0.3);
                }
            }
        }
    });
});

describe('dying', () => {
    test('damage counts in the fog: a titan nobody can see yet can be hurt, and killed (PRD 8.3)', () => {
        const titan = make('walker');
        run(titan, 2);
        expect(titan.stage).toBe('hidden');
        expect(hurtTitan(titan, { amount: 500, zone: 'chest', side: null, cause: 'mg' }, CONFIG, [])).toBe(500);
        expect(titan.hp).toBe(titan.maxHp - 500);
        const events = [];
        hurtTitan(titan, { amount: 1e6, zone: 'chest', side: null, cause: 'mg' }, CONFIG, events);
        expect(events.find((e) => e.type === 'death')).toMatchObject({ id: 1, kind: 'walker', fall: 'crumple' });
    });

    test('HELD BEHIND ANOTHER (Chaos, two to a lane): no further than its hold, stopped on a whole step, never back the way it came, and on again when let go', () => {
        const titan = createTitan(1, { kind: 'walker', lane: 3 }, CONFIG, CONFIG.difficulty.chaos, { risen: true });
        expect(titan).toMatchObject({ state: 'walking', hold: null });
        const step = titan.build.step;
        titan.walked = 100;
        // A hold behind where it already is does not walk it back.
        titan.hold = 40;
        for (let i = 0; i < 60; i++) stepTitan(titan, 1 / 60, CONFIG, []);
        expect(titan.walked).toBe(100);
        // A hold further on: it walks to the last whole step short of it.
        titan.hold = 200;
        const events = [];
        for (let i = 0; i < 60 * 60; i++) stepTitan(titan, 1 / 60, CONFIG, events);
        expect(titan.walked).toBe(Math.floor(200 / step) * step);
        expect(titan.walked).toBeLessThanOrEqual(200);
        // And let go, it walks on.
        titan.hold = null;
        for (let i = 0; i < 60; i++) stepTitan(titan, 1 / 60, CONFIG, events);
        expect(titan.walked).toBeGreaterThan(Math.floor(200 / step) * step);
    });

    test('the killing blow chooses the fall (PRD 8.8.3)', () => {
        expect(fallFor('head', 'mg')).toBe('topple');
        expect(fallFor('neck', 'mg')).toBe('topple');
        expect(fallFor('knee', 'mg')).toBe('crumple');
        expect(fallFor('chest', 'mg')).toBe('crumple');
        expect(fallFor('body', 'mg')).toBe('crumple');
        // A blast is a blast wherever it landed.
        expect(fallFor('head', 'rockets')).toBe('blast');
        expect(fallFor('body', 'air')).toBe('blast');
        // A jet or a fuel truck going up under it (hazards.js) is one too,
        // though what it reached first was a knee.
        expect(fallFor('knee', 'fuel')).toBe('blast');
    });

    test('A DYING TITAN IS NO THREAT AND NO TARGET, AT ONCE: mid-swing, the blow never lands (PRD 8.8.4)', () => {
        const S = CONFIG.strike;
        const titan = atLine('apex');
        run(titan, waitOf(S) + S.windup + S.swing - 3 * DT);
        expect(titan.state).toBe('striking');
        const events = [];
        const dealt = hurtTitan(titan, { amount: 1e9, zone: 'head', side: null, cause: 'mg' }, CONFIG, events);
        expect(dealt).toBe(titan.maxHp);
        expect(titan.hp).toBe(0);
        expect(isLiving(titan)).toBe(false);
        expect(titan.fall.kind).toBe('topple');
        // Nothing more it does hurts anybody, and nothing more hurts it.
        const after = run(titan, 30);
        expect(after.blows).toBe(0);
        expect(after.events.filter((e) => e.type === 'strike' || e.type === 'windup')).toHaveLength(0);
        expect(hurtTitan(titan, { amount: 100, zone: 'chest', side: null, cause: 'mg' }, CONFIG, events)).toBe(0);
        expect(events.filter((e) => e.type === 'death')).toHaveLength(1);
    });

    test('it takes a while to come down, longer the taller it is, lies a while, and then is gone', () => {
        const seconds = {};
        for (const kind of KINDS) {
            const titan = make(kind);
            titan.walked = 300;
            hurtTitan(titan, { amount: 1e9, zone: 'chest', side: null, cause: 'mg' }, CONFIG, []);
            seconds[kind] = titan.fall.seconds;
            const early = run(titan, titan.fall.seconds + CONFIG.fall.lie - 3 * DT);
            expect(early.events.some((e) => e.type === 'gone')).toBe(false);
            expect(titan.gone).toBe(false);
            const late = run(titan, 6 * DT);
            expect(late.events.filter((e) => e.type === 'gone')).toHaveLength(1);
            expect(titan.gone).toBe(true);
            // Stepping what is gone does nothing at all.
            expect(run(titan, 1).events).toHaveLength(0);
        }
        expect(seconds.walker).toBeCloseTo(CONFIG.fall.seconds, 9);
        expect(seconds.apex).toBeCloseTo(CONFIG.fall.seconds * Math.SQRT2, 9);
        expect(seconds.strider).toBeGreaterThan(seconds.walker);
    });

    test('a blast throws it away from where the blast was', () => {
        const left = make('walker');
        const right = make('walker');
        hurtTitan(left, { amount: 1e9, zone: 'body', side: null, cause: 'air', away: -1 }, CONFIG, []);
        hurtTitan(right, { amount: 1e9, zone: 'body', side: null, cause: 'air', away: 1 }, CONFIG, []);
        expect([left.fall.kind, left.fall.side, right.fall.side]).toEqual(['blast', -1, 1]);
        run(left, left.fall.seconds);
        run(right, right.fall.seconds);
        const a = poseOf(left, CONFIG).place;
        const b = poseOf(right, CONFIG).place;
        // Lane three runs straight at the gun, so aside is along X, and the
        // two were thrown opposite ways by the same distance.
        expect(Math.abs(a.x)).toBeGreaterThan(left.build.height * 0.2);
        expect(a.x).toBeCloseTo(-b.x, 6);
    });
});

describe('WHERE IT IS: the pose the rules score and the view draws', () => {
    test('the foot it stands on does not move through three blows at the line', () => {
        for (const kind of KINDS) {
            const titan = atLine(kind, 4);
            const start = joints(titan);
            let slid = 0;
            let low = Infinity;
            for (let i = 0; i < Math.round(3.2 * CONFIG.strike.every / DT); i++) {
                stepTitan(titan, DT, CONFIG, []);
                const now = joints(titan);
                slid = Math.max(slid, dist(now.soleL, start.soleL), dist(now.soleR, start.soleR));
                const placed = poseOf(titan, CONFIG);
                low = Math.min(low, lowestOf(titan.build, placed.pose, placed.place));
            }
            // Both feet, exactly where they were, flat on the plain.
            expect([kind, slid < 1e-9]).toEqual([kind, true]);
            // Its fists come down ONTO the plain, and go no deeper into it
            // than a fist would (measured: 1.2 meters for a walker).
            expect(low).toBeGreaterThan(-0.02 * titan.build.height);
            expect(low).toBeLessThan(0.02 * titan.build.height);
        }
    });

    test('folding a knee mid-stride, on either foot, never moves the foot that is on the ground', () => {
        for (const kind of KINDS) {
            for (const u of [0.08, 0.5, 0.93]) {
                for (const down of ['L', 'R']) {
                    const titan = make(kind, 2);
                    titan.walked = (7 + u) * titan.build.step;
                    const planted = walkPlacement(titan.build, titan.lane, titan.walked, CONFIG.gait).planted;
                    const before = joints(titan);
                    fold(titan, down);
                    expect(titan.stagger.anchor).toBe(planted);
                    let slid = 0;
                    const total = CONFIG.stagger.down + CONFIG.stagger.rise;
                    for (let i = 0; i < Math.round(total / DT) - 1; i++) {
                        stepTitan(titan, DT, CONFIG, []);
                        slid = Math.max(slid, dist(joints(titan)[`sole${planted}`], before[`sole${planted}`]));
                    }
                    expect([kind, u, down, slid < 1e-9]).toEqual([kind, u, down, true]);
                    // Up again, it is in exactly the stride it went down from.
                    run(titan, 3 * DT);
                    expect(titan.state).toBe('walking');
                    const after = joints(titan);
                    // (It has walked on for a step or two of the clock.)
                    for (const name of Object.keys(before)) expect(dist(after[name], before[name])).toBeLessThan(1.2);
                }
            }
        }
    });

    test('NOTHING JUMPS, in a whole life: walk, stagger, arrive, strike, stagger out of a wind-up, die, fall', () => {
        for (const kind of KINDS) {
            const titan = make(kind, 3, CONFIG.difficulty.hard);
            // A long way down the lane, so the life fits in a short test.
            titan.walked = titan.lane.length - 3.4 * titan.build.step;
            let prev = joints(titan);
            let worst = 0;
            const seen = [];
            /** Step until an event of `type` (or `limit` seconds), watching every joint. */
            const until = (type, limit) => {
                for (let i = 0; i < Math.round(limit / DT); i++) {
                    const events = [];
                    stepTitan(titan, DT, CONFIG, events);
                    if (titan.gone) return;
                    const now = joints(titan);
                    for (const name of Object.keys(now)) worst = Math.max(worst, dist(now[name], prev[name]));
                    prev = now;
                    seen.push(...events.map((e) => e.type));
                    if (type && events.some((e) => e.type === type)) return;
                }
            };
            until(null, 2);
            fold(titan, 'L');
            titan.hp = titan.maxHp;
            // Up, on to the line, and through one whole blow and its recovery.
            until('strike', 60);
            until(null, CONFIG.strike.recover + 0.5);
            // Into the next wind-up, and cut it short.
            until('windup', 10);
            until(null, CONFIG.strike.windup * 0.5);
            fold(titan, 'R');
            titan.hp = titan.maxHp;
            until('rise', 10);
            until(null, 1);
            hurtTitan(titan, { amount: 1e9, zone: 'head', side: null, cause: 'mg' }, CONFIG, []);
            until(null, 8);
            // It really did all of it.
            for (const type of ['footfall', 'arrived', 'windup', 'strike', 'rise']) expect([kind, type, seen.includes(type)]).toEqual([kind, type, true]);
            expect(seen.filter((type) => type === 'rise')).toHaveLength(2);
            expect(titan.fall).not.toBeNull();
            // The fastest thing a titan does is bring its fists down, and
            // that is under 8 percent of its height in a step (measured: 5.6
            // meters for a walker). A pose that jumped on a change of state
            // would move a hand by half its height at once, and a swing of
            // a third of a second, which the plan began with, moves it 12.
            expect([kind, worst < titan.build.height * 0.08]).toEqual([kind, true]);
            expect(worst).toBeGreaterThan(titan.build.height * 0.04);
        }
    });

    test('a wind-up is a pose that is reached and held, and the swing ends folded forward', () => {
        const S = CONFIG.strike;
        const titan = atLine('walker');
        const stand = joints(titan);
        run(titan, waitOf(S) + S.windup * 0.7);
        const up = joints(titan);
        run(titan, S.windup * 0.2);
        const held = joints(titan);
        // Both fists over the head, and not moving any more.
        expect(up.handL[1]).toBeGreaterThan(stand.headTop[1]);
        expect(up.handR[1]).toBeGreaterThan(stand.headTop[1]);
        expect(dist(up.handL, held.handL)).toBeLessThan(1e-9);
        // It leans back to do it: the head goes away from the gun.
        expect(up.headCenter[2]).toBeLessThan(stand.headCenter[2] - 2);
        run(titan, S.windup * 0.1 + S.swing + DT);
        expect(titan.state).toBe('recovering');
        const struck = joints(titan);
        // Fists down on the plain, well out in front of its feet.
        expect(struck.handL[1]).toBeLessThan(titan.build.height * 0.1);
        expect(struck.handL[2]).toBeGreaterThan(stand.soleL[2] + titan.build.height * 0.25);
        expect(struck.headTop[1]).toBeLessThan(stand.headTop[1] * 0.75);
        // The stance mixes are what say so.
        expect(stanceOf({ ...titan, state: 'waiting' }, CONFIG).arm).toBe(0);
    });

    test('each fall starts exactly where the titan was, never sinks into the plain, and ends lying down', () => {
        const blows = [['head', 'mg', 1], ['knee', 'mg', 1], ['body', 'air', 1], ['body', 'rockets', -1]];
        for (const kind of KINDS) {
            for (const [zone, cause, away] of blows) {
                for (const setup of ['stride', 'line', 'kneeling']) {
                    const titan = setup === 'line' ? atLine(kind, 2) : make(kind, 2);
                    if (setup !== 'line') titan.walked = 8.6 * titan.build.step;
                    if (setup === 'kneeling') { fold(titan, 'L'); run(titan, 2); }
                    const before = joints(titan);
                    hurtTitan(titan, { amount: 1e9, zone, cause, away }, CONFIG, []);
                    const at = joints(titan);
                    for (const name of Object.keys(before)) expect(dist(at[name], before[name])).toBeLessThan(1e-9);

                    let low = Infinity;
                    const label = [kind, zone, cause, setup];
                    for (let i = 0; i < Math.round(titan.fall.seconds / DT) + 2; i++) {
                        stepTitan(titan, DT, CONFIG, []);
                        const placed = poseOf(titan, CONFIG);
                        low = Math.min(low, lowestOf(titan.build, placed.pose, placed.place));
                    }
                    // Never deeper than it already was as it died (a walking
                    // foot is a hand's breadth into the plain).
                    const was = poseOf({ ...titan, fall: null }, CONFIG);
                    const floor = Math.min(0, lowestOf(titan.build, was.pose, was.place));
                    // (A broad titan's shin is thicker than its ankle is
                    // tall, so laid along the plain it is a little into it.)
                    expect(floor).toBeGreaterThan(-0.02 * titan.build.height);
                    expect([...label, low > floor - 1e-6]).toEqual([...label, true]);
                    // Lying: resting ON the plain, with its head near the ground.
                    const placed = poseOf(titan, CONFIG);
                    const rest = lowestOf(titan.build, placed.pose, placed.place);
                    expect(rest).toBeGreaterThan(-1e-6);
                    expect(rest).toBeLessThan(0.02 * titan.build.height);
                    const end = joints(titan);
                    expect([...label, end.headTop[1] < titan.build.height * 0.3]).toEqual([...label, true]);
                    expect(end.pelvis[1]).toBeLessThan(titan.build.height * 0.2);
                }
            }
        }
    });

    test('a fall gathers speed, and the kneel eases down and up', () => {
        expect(fallWeight({ t: 0, seconds: 2 })).toBe(0);
        expect(fallWeight({ t: 1, seconds: 2 })).toBeCloseTo(0.25, 12);
        expect(fallWeight({ t: 2, seconds: 2 })).toBe(1);
        expect(fallWeight({ t: 9, seconds: 2 })).toBe(1);
        const s = CONFIG.stagger;
        expect(kneelWeight(0, s)).toBe(0);
        expect(kneelWeight(s.fall / 2, s)).toBeCloseTo(0.5, 12);
        expect(kneelWeight(s.fall, s)).toBe(1);
        expect(kneelWeight(s.down - 0.01, s)).toBe(1);
        expect(kneelWeight(s.down + s.rise / 2, s)).toBeCloseTo(0.5, 12);
        expect(kneelWeight(s.down + s.rise, s)).toBe(0);
    });
});

describe('A BLAST ROCKS IT (config `reel`; Steve\'s QA, 2026-11-25: "flashier damage when a rocket strikes a titan")', () => {
    const R = CONFIG.reel;
    const chestOf = (titan) => poseOf(titan, CONFIG).pose.chest;

    test('only a blast: a rocket, a jet or truck going up, an air strike. A round does not, nor a blast too far off to matter', () => {
        expect([...REELS].sort()).toEqual(['air', 'fuel', 'rockets']);
        for (const cause of ['mg', 'rockets', 'fuel', 'air']) {
            const titan = atLine();
            hurtTitan(titan, { amount: R.full, zone: 'chest', side: null, cause, away: 1 }, CONFIG, []);
            expect([cause, titan.reel !== null]).toEqual([cause, cause !== 'mg']);
        }
        const edge = atLine();
        hurtTitan(edge, { amount: R.full * R.least * 0.9, zone: 'body', side: null, cause: 'rockets', away: 1 }, CONFIG, []);
        expect(edge.reel).toBeNull();
        // Nor one that kills it: it falls from where it stood.
        const last = atLine();
        hurtTitan(last, { amount: last.hp, zone: 'chest', side: null, cause: 'rockets', away: 1 }, CONFIG, []);
        expect(last.fall).not.toBeNull();
        expect(last.reel).toBeNull();
    });

    test('back and over, away from the blast, all of it at `up` and none of it once `back` has gone by, and then forgotten', () => {
        for (const away of [1, -1]) {
            const titan = atLine();
            const still = chestOf(titan);
            reelBy(titan, R.full * 2, away, CONFIG);
            expect(reelOf(titan.reel, R)).toEqual({ x: 0, z: 0 });
            const head = poseOf(titan, CONFIG).pose.head;
            run(titan, R.up);
            const top = chestOf(titan);
            expect(top.x - still.x).toBeCloseTo(-R.lean, 2);
            expect((top.z || 0) - (still.z || 0)).toBeCloseTo(R.tip * away, 2);
            // The head goes `head` as far again, on top of the chest.
            const nod = poseOf(titan, CONFIG).pose.head;
            expect(nod.x - (head.x || 0)).toBeCloseTo(-R.lean * R.head, 2);
            expect((nod.z || 0) - (head.z || 0)).toBeCloseTo(R.tip * R.head * away, 2);
            run(titan, R.back * 0.5);
            const half = reelOf(titan.reel, R);
            expect(Math.abs(half.z)).toBeLessThan(R.tip * 0.75);
            expect(Math.abs(half.z)).toBeGreaterThan(R.tip * 0.25);
            run(titan, R.back * 0.5 + DT);
            expect(titan.reel).toBeNull();
            expect(chestOf(titan)).toEqual(still);
        }
    });

    test('by how much the blast was worth, never more than the whole of it', () => {
        const titan = atLine();
        reelBy(titan, R.full * 0.5, 1, CONFIG);
        titan.reel.t = R.up;
        expect(reelOf(titan.reel, R).z).toBeCloseTo(R.tip * 0.5, 9);
        reelBy(titan, R.full * 9, 1, CONFIG);
        titan.reel.t = R.up;
        expect(reelOf(titan.reel, R).z).toBeCloseTo(R.tip, 9);
    });

    test('A SECOND BLAST NEVER JUMPS IT: from wherever the first has it, even the other way, the lean moves on smoothly', () => {
        const titan = atLine();
        reelBy(titan, R.full, 1, CONFIG);
        run(titan, R.up * 0.6);
        let was = reelOf(titan.reel, R);
        reelBy(titan, R.full, -1, CONFIG);
        expect(reelOf(titan.reel, R)).toEqual(was);
        // Step by step through the turn back the other way: no step moves
        // it by more than its smooth turn does at its quickest (a sixth and
        // a bit of a whole tip a step, over the `up` it has), where starting
        // again from upright would have jumped it by over half of one.
        expect(Math.abs(was.z)).toBeGreaterThan(R.tip * 0.5);
        const quickest = (Math.abs(was.z) + R.tip) * 1.5 / R.up * DT;
        let most = 0;
        for (let i = 0; i < Math.round((R.up + R.back) / DT); i++) {
            run(titan, DT);
            const now = reelOf(titan.reel, R);
            most = Math.max(most, Math.abs(now.z - was.z), Math.abs(now.x - was.x));
            was = now;
        }
        expect(most).toBeLessThanOrEqual(quickest + 1e-9);
        expect(most).toBeLessThan(R.tip * 0.3);
        expect(titan.reel).toBeNull();
    });

    test('it rocks the chest and the head and nothing below: its feet stay where they are', () => {
        const titan = make();
        titan.walked = 200;
        const before = joints(titan);
        reelBy(titan, R.full, 1, CONFIG);
        titan.reel.t = R.up;
        const after = joints(titan);
        for (const name of ['pelvis', 'hipL', 'hipR', 'kneeL', 'kneeR', 'ankleL', 'ankleR', 'soleL', 'soleR']) {
            expect([name, dist(before[name], after[name]) < 1e-9]).toEqual([name, true]);
        }
        expect(dist(before.headTop, after.headTop)).toBeGreaterThan(3);
    });
});

describe('room at the line', () => {
    test('half a titan\'s width is a shoulder and an arm', () => {
        const walker = make('walker');
        expect(halfWidthOf(walker.build)).toBeCloseTo(19 + 4, 9);
        expect(halfWidthOf(make('brute').build)).toBeGreaterThan(halfWidthOf(walker.build) * 1.5);
    });

    test('two walkers fit side by side in any two neighboring lanes, and two brutes do not', () => {
        for (let lane = 1; lane < CONFIG.lanes.length; lane++) {
            expect(crowds(make('walker', lane), make('walker', lane + 1))).toBe(false);
            expect(crowds(make('brute', lane), make('brute', lane + 1))).toBe(true);
        }
        // Nothing crowds a titan two lanes over.
        for (const a of KINDS) {
            for (const b of KINDS) {
                expect([a, b, crowds(make(a, 1), make(b, 3))]).toEqual([a, b, false]);
                expect([a, b, crowds(make(a, 3), make(b, 5))]).toEqual([a, b, false]);
            }
        }
    });

    test('measured, in the pose it stands in: two that do not crowd do not touch', () => {
        const a = atLine('walker', 2);
        const b = atLine('walker', 3);
        const ja = joints(a);
        const jb = joints(b);
        // Nearest hands: one's right and the other's left.
        const gap = Math.min(...['handL', 'handR', 'shoulderL', 'shoulderR'].flatMap((m) =>
            ['handL', 'handR', 'shoulderL', 'shoulderR'].map((n) => dist(ja[m], jb[n]))));
        expect(gap).toBeGreaterThan(a.build.thick.forearm[0]);
    });
});
