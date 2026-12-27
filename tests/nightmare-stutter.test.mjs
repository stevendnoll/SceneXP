// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * THE FLASHLIGHT STUTTERS, AND SHE IS SOMEWHERE ELSE EACH TIME (stutter.js,
 * 2026-12-26). Steve: "The moments when a visible figure disappears and
 * teleports to a new location are some of the best parts of the game."
 *
 * What is held here is that it is her own rule and nothing but, that it is
 * never how anybody is caught, and that it is never in the way of whoever
 * else they were about to meet.
 */
const { NIGHTMARE_CONFIG } = await import('../www/nightmare/js/config.js');
const K = await import('../www/nightmare/js/walk.js');
const { beginStutter } = await import('../www/nightmare/js/stutter.js');
const { createTape } = await import('../www/nightmare/js/tape.js');
const { buildWoods } = await import('../www/nightmare/js/woods.js');

const C = K.walkRules(NIGHTMARE_CONFIG);
const W = K.WALK;
const Q = W.stutter;
const woods = buildWoods(C.woods, C.camp);
const DT = 1 / 30;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const toward = (a, b) => Math.atan2(b.x - a.x, -(b.z - a.z));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Somebody on a stretch with one on it, who walks on (`forward`), and looks
 *  round by `turn` radians a second if they do. `more` is who else is due. */
function meet({ seed = 2, from = 1, how = 'glimpse', forward = 1, turn = 0, more = [], long = 9, each = () => {}, make = () => {}, stutter = true } = {}) {
    const trip = K.tripOf(seed * 37 + from);
    trip.legs[from] = { figures: [{ who: 'her', how, after: 0 }, ...more], shows: null };
    const walk = K.createWalk(woods, C, { seed, from, trip, stutter });
    make(walk);
    const { me, her } = walk;
    const got = { walk, events: [], looks: [], least: Infinity };
    let [yaw, t] = [me.yaw, 0];
    for (; t < long && walk.phase === 'walking' && walk.leg === from; t += DT) {
        yaw = turn && walk.stutter ? yaw + turn * DT : yaw + Math.max(-5 * DT, Math.min(5 * DT, wrap(toward(me, walk.goal) - yaw)));
        for (const event of K.stepWalk(walk, { yaw, pitch: 0 }, { forward, half: 0.8 }, DT)) got.events.push({ ...event, t });
        got.looks.push({ t, on: walk.torch.on, count: walk.stutter ? walk.stutter.count : null, mode: her.mode, x: her.x, z: her.z, look: her.look, aside: K.asideOf(walk, her), lit: her.mode === 'shown' ? K.isLit(walk, her) : null, side: Math.sign(wrap(toward(me, her) - yaw)) });
        if (her.mode === 'shown') got.least = Math.min(got.least, flat(me, her));
        each(walk, t);
    }
    return got;
}
const backs = ({ events }) => events.filter(({ type }) => type === 'blinked');
const many = (options, n = 24) => Array.from({ length: n }, (_, i) => meet({ seed: i + 1, from: 1 + i % 3, ...options })).filter((one) => backs(one).length);

describe('what it is', () => {
    const all = many({});

    test('FAR OFF, AND NEARER, AND RIGHT THERE, AND NOBODY', () => {
        // (The shortest stretches have no room for it and for somebody else.)
        expect(all.length).toBeGreaterThan(15);
        let there = 0;
        for (const one of all) {
            const back = backs(one);
            expect(back.map(({ count }) => count)).toEqual([0, 1, 2, 3]);
            expect(back[3].there).toBe(false);
            const gaps = back.filter((event) => event.there).map(({ gap }) => gap);
            there += gaps.length;
            for (let i = 1; i < gaps.length; i++) expect(gaps[i]).toBeLessThan(gaps[i - 1] - 1);
            for (const event of back.slice(0, 3)) if (event.there) expect(Q.stands[event.count].some((far) => Math.abs(far - event.gap) < 0.1)).toBe(true);
        }
        // (A tree may be in the way of one of them by the time it comes.)
        expect(there / (all.length * 3)).toBeGreaterThan(0.9);
    });

    test('SHE IS IN THE LIGHT AND IN THE PICTURE EACH TIME, a phone\'s as well, with a different head, and not on the one side', () => {
        const sides = [];
        for (const { looks } of all) {
            const first = [0, 1, 2].map((count) => looks.find((one) => one.count === count && one.mode === 'shown')).filter(Boolean);
            for (const one of first) {
                expect(one.lit).toBe(true);
                expect(one.aside).toBeLessThan(0.2);
                expect(one.look).toBe(one.count);
            }
            sides.push(first.slice(0, 2).map(({ side }) => side).join());
        }
        expect(sides.filter((pair) => ['1,-1', '-1,1'].includes(pair)).length).toBeGreaterThan(sides.length * 0.5);
    });

    test('IT IS HER OWN RULE: with the light on her she does not move at all, and nobody sees her go or come', () => {
        for (const { looks } of all) for (let i = 1; i < looks.length; i++) {
            const [a, b] = [looks[i - 1], looks[i]];
            if (a.mode === 'shown' && b.mode === 'shown' && a.count === b.count) expect(flat(a, b)).toBe(0);
            // Gone the moment that the light is, and back the moment that it is.
            if (a.mode === 'shown' && b.mode !== 'shown') expect(b.on).toBe(false);
            if (a.mode !== 'shown' && b.mode === 'shown') expect(a.on).toBe(false);
            if (!b.on) expect(b.mode).not.toBe('shown');
        }
    });

    test('NOTHING FLASHES: the light never goes three times in a second, and it is all over in five', () => {
        for (const { events } of all) {
            const outs = events.filter(({ type }) => type === 'blink').map(({ t }) => t);
            expect(outs).toHaveLength(4);
            for (const t of outs) expect(outs.filter((other) => other >= t && other < t + 1).length).toBeLessThanOrEqual(2);
            const from = events.find(({ type }) => type === 'sputter').t;
            expect(events.find(({ type, count }) => type === 'blinked' && count === 3).t - from).toBeLessThan(5);
        }
    });
});

describe('what it is not', () => {
    test('IT IS NEVER HOW ANYBODY IS CAUGHT, or run into, by walking on, by standing, or by turning round all the while', () => {
        for (const how of ['glimpse', 'stutter']) for (const options of [{}, { forward: 0.6 }, { turn: 1.6 }]) {
            const some = many({ how, ...options }, 9);
            expect(some.length).toBeGreaterThan(5);
            for (const { least, events, walk } of some) {
                expect(least).toBeGreaterThan(1.2);
                // (On a stretch of hers she may have them after, and never without her breath.)
                const got = events.find(({ type }) => type === 'caught');
                if (got) expect(events.some(({ type, t }) => type === 'breath' && t < got.t)).toBe(true);
                if (how === 'glimpse') expect(walk.phase).toBe('walking');
            }
        }
    });

    test('ON A STRETCH OF HERS SHE IS BEHIND THEM AFTER IT, and on anybody else\'s she is gone, and there is no telling which', () => {
        const [hers, gone] = ['stutter', 'glimpse'].map((how) => many({ how, long: 7 }, 15));
        for (const { looks, events } of hers) {
            const end = events.find(({ type, count }) => type === 'blinked' && count === 3).t;
            expect(looks.find(({ t }) => t > end + 0.05).mode).toBe('coming');
            expect(looks.find(({ t }) => t > end + 0.05).aside).toBeGreaterThan(1.5);
        }
        for (const { looks, events } of gone) {
            const end = events.find(({ type, count }) => type === 'blinked' && count === 3).t;
            for (const one of looks.filter(({ t }) => t > end)) expect(one.mode).toBe('away');
        }
        const shape = ({ events }) => backs({ events }).map(({ count, there }) => `${count}${there}`).join();
        expect(shape(hers[0])).toBe(shape(gone[0]));
    });

    test('WHOEVER ELSE THEY WERE TO MEET THERE, THEY MEET, however short the stretch, and not while it lasts', () => {
        // (One in ten was not, at first: there was no room left for them.)
        for (const who of ['smile', 'blind']) {
            let met = 0;
            const some = Array.from({ length: 24 }, (_, i) => {
                let during = false;
                const one = meet({ seed: i + 1, from: 1 + i % 3, more: [{ who, how: 'way', after: 4 }], long: 30, each: (walk) => { if (walk.stutter && K.isThere(walk.figures[who])) during = true; } });
                if (one.events.some((event) => event.type === 'out' && event.who === who)) met += 1;
                expect(during).toBe(false);
                return one;
            });
            expect(some.filter((one) => backs(one).length).length).toBeGreaterThan(15);
            expect(met).toBe(24);
        }
    });

    test('AND WHERE THERE WOULD BE NO ROOM FOR THEM IT IS LET GO AT ONCE, and not waited for', () => {
        // Fifteen meters to go: enough for her, and not for her and somebody else.
        const near = () => {
            const trip = K.tripOf(77);
            trip.legs[1] = { figures: [{ who: 'her', how: 'glimpse', after: 0 }, { who: 'smile', how: 'way', after: 0 }], shows: null };
            const walk = K.createWalk(woods, C, { from: 1, trip });
            const k = 1 - 15 / flat(walk.me, walk.goal);
            Object.assign(walk.me, { x: walk.me.x + (walk.goal.x - walk.me.x) * k, z: walk.me.z + (walk.goal.z - walk.me.z) * k });
            walk.legFrom = { x: walk.me.x, z: walk.me.z };
            return walk;
        };
        expect(beginStutter(near(), false)).toBe(false);
        expect(beginStutter(near(), true)).toBe(true);
        const walk = near();
        const came = [];
        for (let i = 0; i < 150; i++) came.push(...K.stepWalk(walk, { yaw: toward(walk.me, walk.goal), pitch: 0 }, { forward: 1, half: 0.8 }, DT).filter(({ type }) => ['out', 'sputter'].includes(type)));
        expect(came.map(({ type, who }) => `${type} ${who}`)).toEqual(['out smile']);
    });

    test('there is none with anybody about, with the light off or on the ground, by a lantern, or twice in a walk', () => {
        const fresh = () => {
            const walk = K.createWalk(woods, C, { from: 1 });
            walk.show = null;
            return walk;
        };
        const could = Array.from({ length: 12 }, (_, i) => i * 0.5).some((far) => {
            const walk = fresh();
            Object.assign(walk.me, { x: walk.me.x + Math.sin(walk.me.yaw) * far, z: walk.me.z - Math.cos(walk.me.yaw) * far });
            if (!beginStutter(walk, false)) return false;
            // The same moment, with one thing the matter with it.
            const wrong = [
                (one) => K.stand(one, one.figures.smile, { x: one.me.x + 9, z: one.me.z + 9 }, 'coming'),
                (one) => { one.torch.on = false; }, (one) => { one.falter.left = 0.4; }, (one) => { one.me.pitch = -0.6; },
                (one) => { one.goal = { x: one.me.x + 8, z: one.me.z }; }, (one) => { one.sky.calm = 2; }, (one) => { one.echo.left = 0.3; },
                (one) => { one.ready = () => false; }, (one) => { one.stutter = { count: 0 }; }
            ];
            for (const spoil of wrong) {
                const one = fresh();
                Object.assign(one.me, { x: walk.me.x, z: walk.me.z });
                spoil(one);
                expect(beginStutter(one, false)).toBe(false);
            }
            return true;
        });
        expect(could).toBe(true);
        // Whoever goes on after being caught has had theirs.
        expect(backs(meet({ stutter: false }))).toHaveLength(0);
        expect(meet({ stutter: false, how: 'stutter' }).walk.her.mode).toBe('coming');
    });

    test('nothing is added to it: no step behind them, nothing small, no lightning, and the page left in the middle of it is nothing', () => {
        for (const { events } of many({ long: 7 }, 12)) {
            const [from, to] = [events.find(({ type }) => type === 'sputter').t, events.find(({ type, count }) => type === 'blinked' && count === 3).t];
            const kinds = events.filter(({ t }) => t > from && t < to).map(({ type }) => type);
            for (const type of ['echo', 'snap', 'pace', 'dash', 'stood', 'stroke', 'relit', 'found', 'out', 'breath']) expect(kinds).not.toContain(type);
        }
        const { walk } = meet({ long: 0.6 });
        for (let i = 0; i < 400 && !walk.stutter; i++) K.stepWalk(walk, { yaw: toward(walk.me, walk.goal), pitch: 0 }, { forward: 1, half: 0.8 }, DT);
        expect(walk.stutter).not.toBeNull();
        expect(K.lookAway(walk)).toBe(false);
    });

    test('the high note gets up as she gets nearer', () => {
        const heard = {};
        meet({ each: (walk) => { if (walk.stutter) heard[walk.stutter.count] = K.dreadOf(walk); } });
        expect(Object.keys(heard)).toEqual(['0', '1', '2', '3']);
        expect(heard[1]).toBeGreaterThan(heard[0]);
        expect(heard[2]).toBeGreaterThan(heard[1]);
        expect(heard[3]).toBeLessThanOrEqual(1);
    });
});

describe('where it is', () => {
    const trips = Array.from({ length: 500 }, (_, i) => K.tripOf(i + 1));
    const where = ({ legs }) => legs.flatMap(({ figures }, leg) => figures.map(({ how }, i) => ({ how, leg, i }))).filter(({ how }) => ['stutter', 'glimpse'].includes(how));

    test('ONCE A WALK, on nearly every one, the second stretch more often than not, and before anybody else there', () => {
        const all = trips.map(where);
        expect(Math.max(...all.map((list) => list.length))).toBe(1);
        expect(all.filter((list) => list.length).length / trips.length).toBeGreaterThan(0.97);
        const on = (leg) => all.filter(([one]) => one && one.leg === leg).length / trips.length;
        expect(on(1)).toBeGreaterThan(0.6);
        expect(on(1)).toBeLessThan(0.9);
        expect(on(2) + on(3)).toBeGreaterThan(0.1);
        expect(on(0) + on(4)).toBe(0);
        for (const [one] of all) if (one) expect(one.i).toBe(0);
    });

    test('it is how she comes where she was to come, and where she was not she is only seen', () => {
        for (const { legs } of trips) for (const { figures } of legs) {
            const hers = figures.filter(({ who }) => who === 'her');
            expect(hers.length).toBeLessThanOrEqual(1);
            if (hers.length && hers[0].how === 'glimpse') expect(figures.length).toBeLessThanOrEqual(2);
        }
    });
});

test('THE TRAIL CAMERA HAS IT, and thinks nearly as well of it as of the lightning', () => {
    const tape = createTape();
    const { walk } = meet({ each: (now, t) => tape.roll(now, t) });
    expect(walk.steady).toBe(false);
    tape.note('found', 'her', 3, 4);
    tape.note('stutter', 'her', 3, 4.2);
    for (let t = 9; t < 13; t += 0.05) tape.roll(walk, t);
    expect(tape.best()).toMatchObject({ type: 'stutter', who: 'her' });
});
