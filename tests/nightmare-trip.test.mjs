// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * EVERY WALK IS ANOTHER ONE (trip.js), and the breath with nobody there
 * (feint.js), 2026-12-26. Steve: "nothing about it seems scary anymore". It
 * was the same walk every time.
 *
 * What is held here is that they do differ, that what is fair about one is
 * true of all of them, and that a warning which is not hers is never how
 * anybody is caught.
 */
const { NIGHTMARE_CONFIG } = await import('../www/nightmare/js/config.js');
const K = await import('../www/nightmare/js/walk.js');
const { dueOn } = await import('../www/nightmare/js/trip.js');
const { buildWoods, standable, blocked } = await import('../www/nightmare/js/woods.js');
const { createTape } = await import('../www/nightmare/js/tape.js');

const C = K.walkRules(NIGHTMARE_CONFIG);
const W = K.WALK;
const woods = buildWoods(C.woods, C.camp);
const DT = 1 / 30;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const toward = (a, b) => Math.atan2(b.x - a.x, -(b.z - a.z));
const SEEDS = Array.from({ length: 600 }, (_, i) => i + 1);
const trips = SEEDS.map((seed) => K.tripOf(seed));
/** Who is out on a stretch. (A breath and nobody is nobody, and so is she
 *  where she is only seen, and gone: stutter.js.) */
const namesOn = (leg) => leg.figures.filter(({ how }) => !['sham', 'glimpse', 'reach'].includes(how)).map(({ who }) => who);
const share = (test) => trips.filter(test).length / trips.length;
const has = (trip, how) => trip.legs.some(({ figures }) => figures.some((one) => one.how === how));

describe('what is drawn for a walk', () => {
    test('NO TWO ARE THE SAME, or hardly: who is where, how she comes, and which way round', () => {
        const casts = new Set(trips.map(({ legs }) => JSON.stringify(legs)));
        expect(casts.size).toBeGreaterThan(250);
        const second = new Set(trips.map(({ legs }) => namesOn(legs[1]).join()));
        expect([...second].sort()).toEqual(['blind', 'smile']);
        // SHE IS THE FIRST OF THEM, on every walk (Steve, 2026-12-26).
        for (const { legs } of trips) expect(namesOn(legs[0])).toEqual(['her']);
        // Half of them go each way, by all of the ways there are.
        expect(share(({ hand }) => hand > 0)).toBeGreaterThan(0.4);
        expect(share(({ hand }) => hand > 0)).toBeLessThan(0.6);
        expect(new Set(trips.map(({ hand, way }) => `${hand} ${way}`)).size).toBe(W.trip.right.length + W.trip.left.length);
    });

    test('ONE SEED AND THE NEXT ARE NOTHING ALIKE, and the same seed is the same walk', () => {
        let same = 0;
        for (let i = 1; i < trips.length; i++) if (trips[i].way === trips[i - 1].way && trips[i].hand === trips[i - 1].hand) same += 1;
        expect(same / trips.length).toBeLessThan(0.08);
        expect(K.tripOf(47)).toEqual(K.tripOf(47));
    });

    test('BEGIN AGAIN AND IT GOES THE OTHER WAY ROUND', () => {
        let before = K.tripOf(9);
        for (let seed = 10; seed < 30; seed++) {
            const next = K.tripOf(seed, W, before);
            expect(next.hand).toBe(-before.hand);
            expect((next.hand > 0 ? W.trip.right : W.trip.left)[next.way]).toEqual(next.places);
            before = next;
        }
    });

    test('EACH IS MET ALONE FIRST, there are never more than two, and the way home is its own, WHATEVER IS DRAWN', () => {
        for (const { legs } of trips) {
            expect(legs).toHaveLength(6);
            const met = new Set();
            for (const leg of legs.slice(0, 5)) {
                const names = namesOn(leg);
                expect(new Set(names).size).toBe(names.length);
                expect(names.length).toBeLessThanOrEqual(2);
                if (names.length === 2) expect(names.filter((who) => !met.has(who))).toEqual([]);
                for (const who of names) met.add(who);
            }
            // (And all three of them are met, before they all run.)
            expect(met.size).toBe(3);
            for (const i of [0, 1, 2]) expect(namesOn(legs[i])).toHaveLength(1);
            expect(namesOn(legs[4])).toHaveLength(2);
            expect(legs[5]).toEqual({ figures: [], shows: null });
        }
    });

    test('SHE IS ON BOTH OF THE LAST TWO, on every walk, and no stretch has nobody (Steve, 2026-12-27: "Not much happened between lanterns 3, 4, and 5", and she is "the most interactive and scary")', () => {
        for (const { legs } of trips) {
            for (const i of [3, 4]) expect(namesOn(legs[i])).toContain('her');
            for (const leg of legs.slice(0, 5)) expect(namesOn(leg).length).toBeGreaterThan(0);
        }
        // Alone with them on some, and with either of the others on the rest.
        const between = trips.map(({ legs }) => namesOn(legs[3]).filter((who) => who !== 'her').join());
        for (const [who, least] of [['', 0.1], ['smile', 0.25], ['blind', 0.25]]) expect(between.filter((one) => one === who).length / trips.length).toBeGreaterThan(least);
        // AND HOW SHE COMES IS NOT TO BE KNOWN: there are three ways and more.
        for (const i of [3, 4]) {
            const ways = trips.map(({ legs }) => legs[i].figures.find(({ who }) => who === 'her').how || 'plain');
            expect(new Set(ways).size).toBeGreaterThanOrEqual(4);
            for (const way of new Set(ways)) expect(ways.filter((one) => one === way).length / ways.length).toBeLessThan(0.7);
        }
    });

    test('HER HAND IS ON EVERY WALK, once, and never on the stretch it was on the walk before (Steve, 2026-12-27: "Let\'s put it back")', () => {
        const on = ({ legs }) => legs.flatMap(({ figures }, i) => (figures.some(({ who, how }) => who === 'her' && ['hand', 'reach'].includes(how)) ? [i] : []));
        let before = null;
        const where = [];
        for (const seed of SEEDS) {
            const trip = K.tripOf(seed, W, before);
            expect(on(trip)).toEqual([trip.reaches]);
            if (before) expect(trip.reaches).not.toBe(before.reaches);
            // On somebody else's stretch she is only visiting.
            expect(trip.legs[trip.reaches].figures[0]).toEqual({ who: 'her', how: trip.reaches === 2 ? 'reach' : 'hand' });
            where.push(trip.reaches);
            before = trip;
        }
        expect([...new Set(where)].sort()).toEqual([2, 3, 4]);
        for (const leg of [2, 3, 4]) expect(where.filter((one) => one === leg).length / where.length).toBeGreaterThan(0.25);
    });

    test('AND IF THERE WAS NO MOMENT FOR IT, it is how she comes on the next stretch that is hers, and only until they have had it', () => {
        const trip = trips.find(({ reaches }) => reaches === 2);
        const hers = (leg, handy) => dueOn(trip, leg, 9, W, handy).filter(({ who }) => who === 'her').map(({ how }) => how);
        for (const leg of [3, 4]) {
            const due = dueOn(trip, leg, 9, W, true);
            expect(due[0]).toMatchObject({ who: 'her', how: 'hand' });
            // Whoever else is due there is still due, and nobody twice.
            expect(due.map(({ who }) => who).sort()).toEqual(namesOn(trip.legs[leg]).sort());
            expect(hers(leg, false)).not.toContain('hand');
        }
        expect(hers(2, true)).toEqual(['reach']);
        expect(dueOn(trip, 1, 9, W, true)).toEqual(dueOn(trip, 1, 9, W, false));
    });

    test('a lantern shows somebody who has been met, nobody twice, and at least one of them nothing', () => {
        for (const { legs } of trips) {
            const met = new Set(['her']);
            const shown = [];
            for (const leg of legs.slice(0, 4)) {
                for (const who of namesOn(leg)) met.add(who);
                if (leg.shows) {
                    expect(met.has(leg.shows)).toBe(true);
                    shown.push(leg.shows);
                }
            }
            expect(new Set(shown).size).toBe(shown.length);
            expect(shown.length).toBeLessThan(4);
            expect(shown.length).toBeGreaterThan(0);
            // The fifth puts them all out, which is how the way home begins.
            expect(legs[4].shows).toBe('dark');
        }
        // Which one shows nothing is not to be known.
        for (const i of [0, 1, 2, 3]) expect(share(({ legs }) => legs[i].shows === null)).toBeGreaterThan(0.15);
    });

    test('THE LIGHTNING AND THE BREATH ARE EACH ONCE AT THE MOST, where there can be one, and most walks have one of them besides her hand', () => {
        for (const trip of trips) {
            const all = trip.legs.flatMap(({ figures }, leg) => figures.map((one, i) => ({ ...one, i, leg, of: figures.length })));
            for (const how of ['storm', 'feint', 'stutter']) expect(all.filter((one) => one.how === how).length).toBeLessThanOrEqual(1);
            for (const one of all.filter(({ how }) => how)) {
                expect(one.who).toBe('her');
                // (The first stretch is short, and somebody has crossed it already.)
                expect(one.leg).toBeGreaterThan(0);
                // It pours on the fifth, and the lightning takes most of it.
                if (one.how === 'storm') expect([one.leg, one.i]).toEqual([4, one.of - 1]);
                // The others want nobody else about.
                else expect(one.i).toBe(0);
            }
        }
        expect(share((trip) => has(trip, 'storm') || has(trip, 'feint'))).toBeGreaterThan(0.85);
        for (const how of ['storm', 'feint']) {
            expect(share((trip) => has(trip, how))).toBeGreaterThan(0.45);
            expect(share((trip) => has(trip, how))).toBeLessThan(0.85);
        }
        // And a breath with nobody at all, now and then.
        expect(share((trip) => has(trip, 'sham'))).toBeGreaterThan(0.06);
        expect(share((trip) => has(trip, 'sham'))).toBeLessThan(0.25);
    });

    test('WHO IT WAS IS THE SAME FOR WHOEVER GOES ON, and where and when are not', () => {
        const trip = trips.find(({ legs }) => legs[1].figures.length === 1 && !legs[1].figures[0].how);
        const goes = Array.from({ length: 30 }, (_, i) => dueOn(trip, 1, 300 + i));
        for (const due of goes) expect(due.map(({ who }) => who)).toEqual(trip.legs[1].figures.map(({ who }) => who));
        const after = goes.map(([one]) => one.after);
        expect(Math.max(...after) - Math.min(...after)).toBeGreaterThan(5);
        for (const [one] of goes) expect(W.trip.how[one.who]).toContain(one.how);
        // Whatever the walk has settled is left alone.
        expect(dueOn(K.firstTrip(W), 2, 5)).toEqual(W.legs[2].figures);
    });
});

const routes = [...W.trip.right.map((_, way) => [1, way]), ...W.trip.left.map((_, way) => [-1, way])];
const tripBy = (hand, way, legs = W.legs) => ({ ...K.firstTrip(W), hand, way, places: (hand > 0 ? W.trip.right : W.trip.left)[way], legs });

// Steve, 2026-12-26: "Now nothing really happens before the first lantern", and
// of her standing by it, "Having her stand by the lantern doesn't seem right
// either". So they begin in the cabin, and SOMEBODY GOES BY IN FRONT OF THE
// LIGHT they have to walk to (crossing.js).
describe('BEFORE THE FIRST LANTERN', () => {
    const facing = (walk) => ({ yaw: toward(walk.me, walk.goal), pitch: 0 });
    const firstBy = (who) => [{ figures: [{ who }], shows: null }, ...W.legs.slice(1)];
    /** Somebody who `waits` in the doorway so long, and then walks to it and
     *  lights it. */
    const walksOn = (trip, seed, { waits = 0, most = 30, each = () => {}, ready } = {}) => {
        const walk = K.createWalk(woods, C, { seed, trip, ...(ready && { ready }) });
        const all = [];
        for (let t = 0; t < most && walk.leg === 0 && walk.phase === 'walking'; t += DT) {
            const by = walk.lantern.ready && flat(walk.goal, walk.me) < 1.7;
            for (const event of K.stepWalk(walk, facing(walk), { forward: by || t < waits ? 0 : 1, act: by, half: 0.8 }, DT)) all.push({ ...event, t });
            each(walk, t);
        }
        return { walk, all };
    };

    test('NOBODY STANDS BY IT, on any walk, and somebody goes across in front of it, once, whichever way round and however soon they set off', () => {
        for (const [hand, way] of routes) for (const waits of [0, 3]) {
            let [between, near, middle] = [false, Infinity, { off: Infinity }];
            const { all } = walksOn(tripBy(hand, way, firstBy('her')), 40 + way, { waits, most: 9, each: (walk, t) => {
                if (t === 0) expect(K.nearestOf(walk)).toBe(Infinity);
                if (!walk.cross) return;
                near = Math.min(near, K.gapOf(walk));
                // ON THE LINE TO THE LIGHT, or she would be a shape on nothing.
                const off = K.asideOf(walk, walk.her);
                if (off < 0.012) between = true;
                if (off < middle.off) middle = { off, hidden: blocked({ x: walk.me.x, y: W.eye, z: walk.me.z }, { x: walk.her.x, y: 1.2, z: walk.her.z }, woods) };
                expect(flat(walk.her, walk.me)).toBeLessThan(flat(walk.goal, walk.me));
            } });
            const crossings = all.filter(({ type }) => type === 'crossing');
            expect(`${hand} ${way} ${waits} ${crossings.length} ${between}`).toBe(`${hand} ${way} ${waits} 1 true`);
            expect(crossings[0].t).toBeLessThan(1.6);
            expect(all.filter(({ type }) => type === 'crossed')).toHaveLength(1);
            // SHE IS NEVER MORE THAN A SHAPE: past where a light shows anything.
            expect(near).toBeGreaterThan(W.sees);
            // And no tree is in front of her just then, for whoever has not moved.
            if (waits) expect(`${hand} ${way} ${middle.hidden}`).toBe(`${hand} ${way} false`);
        }
    });

    test('she is there for long enough to be seen, and not long enough to be sure', () => {
        const { all } = walksOn(tripBy(1, 0, firstBy('her')), 3, { waits: 9, most: 9 });
        const [from, to] = ['crossing', 'crossed'].map((type) => all.find((one) => one.type === type).t);
        expect(to - from).toBeGreaterThan(1.5);
        expect(to - from).toBeLessThan(4);
    });

    test('it is not spent behind a tree: whoever has one between them and the light sees her once they are out from behind it', () => {
        const walk = K.createWalk(woods, C, { seed: 40, trip: tripBy(1, 0, firstBy('her')) });
        const hidden = () => blocked({ x: walk.me.x, y: W.eye, z: walk.me.z }, { x: walk.goal.x, y: 1.2, z: walk.goal.z }, woods);
        const crossings = (seconds) => { let n = 0; for (let t = 0; t < seconds; t += DT) n += K.stepWalk(walk, facing(walk), {}, DT).filter(({ type }) => type === 'crossing').length; return n; };
        Object.assign(walk.me, { x: -3, z: -2.5 });
        expect(hidden()).toBe(true);
        expect(crossings(3)).toBe(0);
        Object.assign(walk.me, { x: 0, z: -1 });
        expect(hidden()).toBe(false);
        expect(crossings(0.5)).toBe(1);
    });

    test('it waits for whoever is looking the other way, or for her to have been made, and there is none for whoever is nearly at the light', () => {
        const walk = K.createWalk(woods, C, { seed: 4 });
        const seen = [];
        const step = (yaw, seconds) => { for (let t = 0; t < seconds; t += DT) seen.push(...K.stepWalk(walk, { yaw, pitch: 0 }, {}, DT).map(({ type }) => type)); };
        step(Math.PI, 3);
        expect(seen).not.toContain('crossing');
        step(facing(walk).yaw, 0.2);
        expect(seen).toContain('crossing');
        const late = K.createWalk(woods, C, { seed: 4, ready: () => late && late.time > 2.5 });
        const when = [];
        for (let t = 0; t < 4; t += DT) if (K.stepWalk(late, facing(late), {}, DT).some(({ type }) => type === 'crossing')) when.push(t);
        expect(when).toHaveLength(1);
        expect(when[0]).toBeGreaterThan(2.4);
        const near = K.createWalk(woods, C, { seed: 4 });
        Object.assign(near.me, { z: -7 });
        for (let t = 0; t < 4; t += DT) expect(K.stepWalk(near, facing(near), {}, DT).map(({ type }) => type)).not.toContain('crossing');
    });

    test('AND THEN SOMEBODY DOES COME, on the way to it, whoever is drawn, and she has nobody who only walks to it without her breath first', () => {
        for (const who of ['her', 'smile', 'blind']) {
            const all = routes.filter((_, i) => i % 3 === ['her', 'smile', 'blind'].indexOf(who)).map(([hand, way], i) => walksOn(tripBy(hand, way, firstBy(who)), 100 + i));
            for (const { all: events } of all) expect(events.filter(({ type }) => type === 'out').map((one) => one.who)).toEqual([who]);
            for (const { walk, all: events } of all) {
                if (walk.phase !== 'caught') continue;
                // (THE ONE WITH NO EYES IS SLOWER THAN A WALK, and the smile is
                // only where they put their light.)
                expect(walk.by).toBe(who);
                const [end, warned] = [events.find(({ type }) => type === 'caught'), events.filter(({ type }) => type === { her: 'breath', smile: 'found', blind: 'heard' }[who]).pop()];
                expect(end.t - warned.t).toBeGreaterThan(1.5);
            }
        }
    });

    test('SHE IS SEEN BEFORE THE FIRST LANTERN IS LIT, by whoever only walks to it, a moment after the shape on the light has gone (Steve, 2026-12-26: "I didn\'t see the first figure until after I lit the first lantern")', () => {
        let seen = 0;
        for (let seed = 1; seed <= 60; seed++) {
            let shown = 0;
            const { all } = walksOn(K.tripOf(seed), seed, { most: 9, each: (walk) => {
                if (walk.her.mode === 'crossing' || !K.isThere(walk.her) || flat(walk.her, walk.me) > W.sees) return;
                if (K.asideOf(walk, walk.her) < 0.5 && !blocked({ x: walk.me.x, y: W.eye, z: walk.me.z }, { x: walk.her.x, y: 1.4, z: walk.her.z }, woods)) shown += DT;
            } });
            const [crossed, out] = ['crossed', 'out'].map((type) => all.find((one) => one.type === type));
            expect(out).toMatchObject({ who: 'her' });
            expect(out.t).toBeGreaterThanOrEqual(crossed.t);
            if (shown > 0.4) seen += 1;
        }
        expect(seen).toBeGreaterThanOrEqual(57);
    });

    test('nobody comes while she is crossing, nor anything small, nor is it the first time she is met', () => {
        for (let seed = 1; seed <= 12; seed++) {
            const { all } = walksOn(K.tripOf(seed), seed, { most: 6 });
            const [from, to] = ['crossing', 'crossed'].map((type) => all.find((one) => one.type === type).t);
            const types = all.filter(({ t }) => t > from && t < to).map(({ type }) => type);
            for (const type of ['out', 'stroke', 'snap', 'pace', 'dash', 'echo', 'hand', 'found']) expect(types).not.toContain(type);
        }
    });
});

describe('the routes', () => {
    test('they all begin at one door, and no two are the same', () => {
        expect(routes.length).toBeGreaterThanOrEqual(20);
        expect(new Set(routes.map(([hand, way]) => JSON.stringify(tripBy(hand, way).places))).size).toBe(routes.length);
        expect(W.trip.right).toContainEqual(W.lantern.places);
    });

    test.each(routes)('going round %i by way %i, each lantern is seen from the one before, the first from the cabin, and its doorway from the last', (hand, way) => {
        const walk = K.createWalk(woods, C, { trip: tripBy(hand, way) });
        const { lanterns: spots, me } = walk;
        const seen = (a, b, high) => !blocked({ x: a.x, y: W.eye, z: a.z }, { x: b.x, y: high, z: b.z }, woods);
        expect(spots).toHaveLength(5);
        spots.forEach((spot, i) => {
            const from = i ? spots[i - 1] : me;
            expect(seen(from, spot, W.lantern.high)).toBe(true);
            expect(standable(spot.x, spot.z, woods, 1)).toBe(true);
            expect(Math.hypot(spot.x, spot.z)).toBeLessThan(W.me.most);
            // FARTHER THAN ANYBODY SEES, and not so far as to be lost.
            expect(flat(spot, from)).toBeGreaterThan(W.sees + 5);
            expect(flat(spot, from)).toBeLessThan(28);
        });
        expect(seen(spots[4], C.home, 1.2)).toBe(true);
        // (Far enough from the door for there to be a run.)
        expect(flat(spots[4], C.home)).toBeGreaterThan(W.last.dies + 5);
        // THE FIRST IS TO BE SEEN FROM ALL OVER THE DOORWAY, and as they go out
        // of it.
        let [sees, all] = [0, 0];
        const to = toward(me, spots[0]);
        for (let aside = -0.3; aside <= 0.31; aside += 0.1) for (let on = 0; on < 7; on += 0.4) {
            all += 1;
            if (seen({ x: me.x + Math.sin(to) * on + Math.cos(to) * aside, z: me.z - Math.cos(to) * on + Math.sin(to) * aside }, spots[0], W.lantern.high)) sees += 1;
        }
        expect(sees / all).toBeGreaterThan(0.93);
    });
});

/** Somebody walking to the light and no more, on a stretch of a drawn walk. */
function stroll(walk, seconds, see) {
    const from = walk.leg;
    // (Until there is nobody still to come.)
    for (let t = 0; t < seconds && walk.phase === 'walking' && walk.leg === from && walk.due.length; t += DT) {
        for (const event of K.stepWalk(walk, { yaw: toward(walk.me, walk.goal), pitch: 0 }, { forward: 1, half: 0.8 }, DT)) see(event, t);
    }
}

test('NOBODY IS SEEN TO ARRIVE, AND NOBODY ARRIVES NEAR, on any walk that is drawn', () => {
    const out = { her: 0, smile: 0, blind: 0 };
    for (let seed = 1; seed <= 16; seed++) for (let from = 0; from < 5; from++) {
        const walk = K.createWalk(woods, C, { seed, from, trip: K.tripOf(seed) });
        stroll(walk, 11, (event) => {
            if (event.type !== 'out') return;
            out[event.who] += 1;
            const figure = walk.figures[event.who];
            const seen = K.asideOf(walk, figure) < W.torch.angle && flat(figure, walk.me) < W.sees
                && !blocked({ x: walk.me.x, y: W.eye, z: walk.me.z }, { x: figure.x, y: W.eye - 0.1, z: figure.z }, woods);
            if (K.isLit(walk, figure) || seen || flat(figure, walk.me) < 7.5) throw new Error(`${event.who} was seen to arrive: seed ${seed}, stretch ${from}`);
        });
    }
    for (const who of Object.keys(out)) expect(out[who]).toBeGreaterThan(8);
});

// (Drawn is not met. The fourth stretch had her put off until there was no room
// left for her on one walk in four, and the smile left standing at a lantern was
// in the way of her hand on half of them: 2026-12-27.)
describe('AND IT HAPPENS, for somebody who only walks to the light', () => {
    /** What comes to them on one stretch of a drawn walk, and whether she did. */
    const along = (seed, from, handy) => {
        const walk = K.createWalk(woods, C, { seed, from, trip: K.tripOf(seed), hand: handy });
        const got = { her: false, hand: false };
        for (let t = 0; t < 40 && walk.phase === 'walking' && walk.leg === from; t += DT) {
            const by = walk.lantern.ready && flat(walk.goal, walk.me) < 1.7;
            // (Whoever stops for the one with no eyes is let go on.)
            const waits = K.isThere(walk.figures.blind) && walk.figures.blind.mind === 'hunt';
            const events = K.stepWalk(walk, { yaw: toward(walk.me, walk.goal), pitch: 0 }, { forward: by || waits ? 0 : 1, act: by, half: 0.8 }, DT);
            if (events.some(({ type }) => type === 'hand')) got.hand = true;
            if (walk.her.mode !== 'shown' && K.isThere(walk.her)) got.her = true;
            if (walk.storm || walk.stutter) got.her = true;
            if (got.her && (got.hand || !handy)) break;
        }
        return got;
    };

    test('SHE IS THERE between the third lantern and the fourth, and between the fourth and the fifth', () => {
        for (const from of [3, 4]) {
            const met = Array.from({ length: 24 }, (_, i) => along(i + 1, from, i % 2 === 0).her);
            expect(`${from} ${met.filter(Boolean).length >= 23}`).toBe(`${from} true`);
        }
    }, 30000);

    test('HER HAND IS THERE, on the stretch it is drawn for or on her next one', () => {
        let [had, first] = [0, 0];
        for (let seed = 1; seed <= 24; seed++) {
            const { reaches } = K.tripOf(seed);
            for (let from = reaches; from < 5; from++) if (along(seed, from, true).hand) {
                had += 1;
                if (from === reaches) first += 1;
                break;
            }
        }
        expect(had).toBeGreaterThanOrEqual(22);
        expect(first).toBeGreaterThanOrEqual(18);
    }, 30000);

    test('NOBODY IS LEFT STANDING AT A LANTERN that they were shown by, however soon they walk on', () => {
        for (const [i, who] of ['smile', 'blind', 'her'].entries()) for (const stays of [0, 0.6, 1.3, 2.5]) {
            const trip = K.tripOf(3);
            trip.legs = trip.legs.map((leg, n) => ({ ...leg, figures: n === 2 ? [] : leg.figures, shows: n === 1 ? who : leg.shows }));
            const walk = K.createWalk(woods, C, { seed: 5 + i, from: 1, trip, hand: false, stutter: false });
            walk.due = [];
            const go = (seconds, input, until = () => false) => { for (let t = 0; t < seconds && !until(); t += DT) K.stepWalk(walk, { yaw: toward(walk.me, walk.goal), pitch: 0 }, { half: 0.8, ...input() }, DT); };
            const by = () => (walk.lantern.ready && flat(walk.goal, walk.me) < 1.7 ? { act: true } : { forward: 1 });
            go(40, by, () => walk.leg === 2);
            expect(walk.show && walk.show.what).toBe(who);
            go(stays, () => ({}));
            go(5, () => ({ forward: 1 }));
            // (She may have come after them, and is no longer only shown.)
            go(12, () => ({}), () => !walk.show);
            expect(`${who} ${stays} ${walk.show ? 'shown still' : walk.figures[who].mode === 'shown'}`).toBe(`${who} ${stays} false`);
        }
    }, 30000);
});

test('WHOEVER IS CAUGHT GOES ON ON THE SAME WALK: the lanterns are where they were', () => {
    const trip = K.tripOf(12);
    const [one, two] = [K.createWalk(woods, C, { seed: 5, trip }), K.createWalk(woods, C, { seed: 6, from: 2, trip })];
    expect(two.lanterns.map(({ x, z }) => [x, z])).toEqual(one.lanterns.map(({ x, z }) => [x, z]));
    const other = K.createWalk(woods, C, { seed: 5, trip: K.tripOf(13, W, trip) });
    // (The first is always out of the door.)
    expect(flat(other.lanterns[1], one.lanterns[1])).toBeGreaterThan(5);
});

test('AND THE TRAIL CAMERA HAS THE LANTERNS OF THE WALK IT SAW, and not of the one before', () => {
    const tape = createTape();
    const more = { yaw: 0, pitch: 0, zoom: 1, sway: null, bob: 0, flash: 0 };
    const roll = (walk, from) => { for (let t = 0; t < 8; t += 0.1) tape.roll(walk, from + t, more); };
    const trip = K.tripOf(12);
    const [one, two] = [K.createWalk(woods, C, { trip }), K.createWalk(woods, C, { trip: K.tripOf(13, W, trip) })];
    roll(one, 0);
    expect(tape.cut(1, 7).place.lanterns[1].x).toBe(one.lanterns[1].x);
    tape.clear();
    roll(two, 20);
    expect(tape.cut(21, 27).place.lanterns[1].x).toBe(two.lanterns[1].x);
});

describe('A BREATH, AND NOBODY THERE', () => {
    /** Somebody on a stretch with one on it, who does as `how` says: `turn` is
     *  how fast they turn, `late` how long before they do, `keep` for how long
     *  they look, and `stops` whether they stand still for it. */
    function meet({ seed = 1, from = 2, how = 'feint', turn = 5, late = 0.35, keep = 0.5, stops = true, then = 6, make = () => {} } = {}) {
        const trip = K.tripOf(seed * 31 + from);
        trip.legs[from] = { figures: [{ who: 'her', how }], shows: null };
        const walk = K.createWalk(woods, C, { seed, from, trip, hand: false });
        make(walk);
        const { me, her } = walk;
        const got = { walk, breath: null, there: null, events: [], seenPut: false, moved: false };
        let [yaw, looked, was] = [me.yaw, 0, { mode: her.mode, x: her.x, z: her.z }];
        for (let t = 0; t < 26 && walk.phase === 'walking' && walk.leg === from; t += DT) {
            const since = got.breath ? t - got.breath.t : -1;
            const back = turn > 0 && since > late && looked < keep;
            const want = back ? toward(me, got.breath) : toward(me, walk.goal);
            yaw += Math.max(-turn * DT, Math.min(turn * DT, wrap(want - yaw)));
            if (!turn) yaw = toward(me, walk.goal);
            if (back && Math.abs(wrap(want - yaw)) < 0.3) looked += DT;
            const still = stops && since >= 0 && since < 5;
            for (const event of K.stepWalk(walk, { yaw, pitch: 0 }, { forward: still ? 0 : 1, half: 0.8 }, DT)) {
                got.events.push({ ...event, t });
                if (event.type === 'breath' && event.nobody && !got.breath) got.breath = { t, x: event.x, z: event.z, gap: event.gap, off: K.asideOf(walk, event) };
            }
            if (got.breath && her.mode === 'coming') {
                // She was put there, or moved, and it was in their picture.
                const jumped = was.mode !== 'coming' || flat(was, her) > 0.3;
                if (jumped && K.asideOf(walk, her) < 0.8) got.seenPut = true;
                if (!got.there) got.there = { t, gap: flat(me, her) };
            }
            was = { mode: her.mode, x: her.x, z: her.z };
            if (got.breath && since > then) break;
        }
        return got;
    }
    const many = (options, n = 24) => Array.from({ length: n }, (_, i) => meet({ seed: i + 1, from: 1 + i % 4, ...options })).filter(({ breath }) => breath);
    const typeOf = ({ events, breath }) => { const one = events.find((e) => e.t > breath.t && e.who === 'her' && ['found', 'breath'].includes(e.type)); return one ? one.type : null; };

    test('IT IS BEHIND THEM, AS HERS IS, and there is nobody', () => {
        const all = many();
        expect(all.length).toBeGreaterThan(20);
        // (Every one of these turns round, and turns back.)
        for (const { breath, events } of all.filter((one) => typeOf(one) === 'found')) {
            expect(breath.off).toBeGreaterThan(Math.PI * 0.75);
            expect(breath.gap).toBeGreaterThan(2);
            expect(breath.gap).toBeLessThan(3.6);
            // Nobody is where it was.
            const met = events.find((e) => e.type === 'found' && e.who === 'her');
            expect(flat(met, breath)).toBeGreaterThan(4);
        }
    });

    // (They walk on as they turn, and come back to it a meter to one side. She
    // was put where they had been facing at first, and nearly half of them
    // went by her.)
    test.each([
        ['turns quickly', { turn: 6 }], ['turns slowly', { turn: 2.6, late: 0.6, keep: 1 }],
        ['turns quickly and does not stop', { turn: 6, stops: false }], ['turns slowly and does not stop', { turn: 2.6, late: 0.6, keep: 1, stops: false }],
        ['has only the arrow keys', { turn: 1.9, late: 0.5, stops: false }]
    ])('AND WHEN THEY TURN BACK SHE IS IN FRONT OF THEM, for whoever %s', (_, options) => {
        const all = many({ ...options, then: 5 }, 28);
        const found = all.filter((one) => typeOf(one) === 'found');
        expect(found.length / all.length).toBeGreaterThan(0.85);
        for (const { events, seenPut } of found) {
            expect(seenPut).toBe(false);
            const { gap } = events.find((e) => e.type === 'found' && e.who === 'her');
            expect(gap).toBeGreaterThan(1.4);
            expect(gap).toBeLessThan(5);
        }
    }, 30000);

    test('IT IS NEVER HOW ANYBODY IS CAUGHT: nobody is, for turning or for not, before she has breathed herself', () => {
        for (const turn of [0, 2, 5]) for (const { walk, events } of many({ turn, stops: false, then: 14 }, 12)) {
            if (walk.phase !== 'caught') continue;
            const end = events.findIndex((e) => e.type === 'caught');
            const own = events.findIndex((e) => e.type === 'breath' && !e.nobody);
            expect(own).toBeGreaterThan(-1);
            expect(events[end].t - events[own].t).toBeGreaterThan(1.89);
        }
    }, 30000);

    test('WHOEVER DOES NOT TURN ROUND hears her come up behind them, and that breath is hers', () => {
        const all = many({ turn: 0, stops: false, then: 13 }, 14);
        const hers = all.filter(({ events }) => events.some((e) => e.type === 'breath' && !e.nobody));
        expect(hers.length / all.length).toBeGreaterThan(0.8);
        for (const { events, breath } of hers) {
            const own = events.find((e) => e.type === 'breath' && !e.nobody);
            expect(own.t - breath.t).toBeGreaterThan(W.feint.waits);
        }
    }, 30000);

    test('she is not only visiting: the flashlight fails on her, and she is still there', () => {
        // (The first time it did, she was gone for good.)
        const all = many({ then: 9 }, 16);
        const failed = all.filter(({ events }) => events.some((e) => e.type === 'falter'));
        expect(failed.length).toBeGreaterThan(8);
        for (const { walk, events } of failed) {
            const at = events.findIndex((e) => e.type === 'falter');
            expect(walk.visit).toBe(false);
            expect(events.slice(at).some((e) => e.who === 'her' && ['found', 'breath', 'step', 'caught'].includes(e.type))).toBe(true);
        }
    }, 30000);

    test('AND SOMETIMES THERE IS NOBODY THERE EITHER, which sounds and is written just the same', () => {
        const all = many({ how: 'sham', then: 4 }, 16);
        expect(all.length).toBeGreaterThan(12);
        const like = many()[0].events.find((e) => e.nobody);
        for (const { events, breath, walk } of all) {
            expect(Object.keys(events.find((e) => e.nobody)).sort()).toEqual(Object.keys(like).sort());
            expect(events.some((e) => e.who === 'her' && e.type === 'found' && e.t < breath.t + 4)).toBe(false);
            expect(walk.feint).toBe(null);
        }
    });

    test('there is none with anybody about, with the flashlight off, by a lantern, or twice on a stretch', () => {
        const before = (make) => meet({ make, then: 1 }).breath;
        expect(before(() => {})).not.toBe(null);
        // Told that there has been one here, she comes up behind them instead.
        const again = meet({ make: (walk) => { walk.tricky = false; } });
        expect(again.breath).toBe(null);
        expect(again.events.some((e) => e.type === 'out' && e.who === 'her')).toBe(true);
        // Somebody whose own steps are to be listened for.
        expect(before((walk) => { const way = toward(walk.me, walk.goal); K.stand(walk, walk.figures.smile, { x: walk.me.x + Math.sin(way) * 13, z: walk.me.z - Math.cos(way) * 13 }, 'coming'); })).toBe(null);
        for (const { breath, walk } of many({ then: 0.1 })) {
            expect(breath).not.toBe(null);
            expect(flat(walk.me, walk.goal)).toBeGreaterThan(W.feint.room - 0.5);
        }
    });

    test('nobody else comes while it lasts, nor any lightning, and nothing small is added to it', () => {
        for (const { events, breath } of many({ then: 3 })) {
            const during = events.filter((e) => e.t > breath.t && e.t < breath.t + 0.9).map(({ type }) => type);
            for (const type of ['out', 'stroke', 'snap', 'pace', 'dash', 'echo', 'hand']) expect(during).not.toContain(type);
        }
    });

    test('and a stroke that was due waits for it to be over', () => {
        const { walk } = meet({ from: 3, then: 0.1 });
        expect(walk.feint).not.toBe(null);
        walk.sky.strikeAt = walk.sky.clock - W.sky.strokes.waits - 1;
        const { yaw } = walk.me;
        for (let i = 0; i < 6; i++) expect(K.stepWalk(walk, { yaw, pitch: 0 }, { half: 0.8 }, DT).map(({ type }) => type)).not.toContain('stroke');
        expect(walk.feint).not.toBe(null);
    });

    test('to leave the page in the middle of it is nothing', () => {
        const { walk } = meet({ then: 0.1 });
        expect(walk.feint).not.toBe(null);
        expect(K.lookAway(walk)).toBe(false);
    });
});

describe('a whole one', () => {
    test('SOMEBODY WHO ONLY WALKS TO THE LIGHT DOES NOT GET HOME, whichever is drawn', () => {
        let caught = 0;
        for (let seed = 1; seed <= 6; seed++) {
            const walk = K.createWalk(woods, C, { seed: seed * 101, trip: K.tripOf(seed) });
            let yaw = walk.me.yaw;
            for (let t = 0; t < 240 && walk.phase === 'walking'; t += DT) {
                yaw = toward(walk.me, walk.goal);
                K.stepWalk(walk, { yaw, pitch: 0 }, walk.lantern && walk.lantern.ready ? { act: true } : { forward: 1, half: 0.8 }, DT);
            }
            if (walk.phase === 'caught') caught += 1;
        }
        expect(caught).toBeGreaterThanOrEqual(5);
    }, 30000);
});
