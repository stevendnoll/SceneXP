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
/** Who is out on a stretch. (A breath and nobody is nobody.) */
const namesOn = (leg) => leg.figures.filter(({ how }) => how !== 'sham').map(({ who }) => who);
const share = (test) => trips.filter(test).length / trips.length;
const has = (trip, how) => trip.legs.some(({ figures }) => figures.some((one) => one.how === how));

describe('what is drawn for a walk', () => {
    test('NO TWO ARE THE SAME, or hardly: who is where, how she comes, and which way round', () => {
        const casts = new Set(trips.map(({ legs }) => JSON.stringify(legs)));
        expect(casts.size).toBeGreaterThan(300);
        const second = new Set(trips.map(({ legs }) => namesOn(legs[1]).join()));
        expect([...second].sort()).toEqual(['blind', 'her', 'smile']);
        // Half of them go each way, and from all round the camp.
        expect(share(({ hand }) => hand > 0)).toBeGreaterThan(0.4);
        expect(share(({ hand }) => hand > 0)).toBeLessThan(0.6);
        expect(new Set(trips.map(({ hand, turn }) => `${hand} ${turn}`)).size).toBe(W.trip.right.length + W.trip.left.length);
    });

    test('ONE SEED AND THE NEXT ARE NOTHING ALIKE, and the same seed is the same walk', () => {
        let same = 0;
        for (let i = 1; i < trips.length; i++) if (trips[i].turn === trips[i - 1].turn && trips[i].hand === trips[i - 1].hand) same += 1;
        expect(same / trips.length).toBeLessThan(0.08);
        expect(K.tripOf(47)).toEqual(K.tripOf(47));
    });

    test('BEGIN AGAIN AND IT GOES THE OTHER WAY ROUND', () => {
        let before = K.tripOf(9);
        for (let seed = 10; seed < 30; seed++) {
            const next = K.tripOf(seed, W, before);
            expect(next.hand).toBe(-before.hand);
            expect((next.hand > 0 ? W.trip.right : W.trip.left)).toContain(next.turn);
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
            expect(namesOn(legs[0])).toHaveLength(1);
            expect(namesOn(legs[4])).toHaveLength(2);
            expect(legs[5]).toEqual({ figures: [], shows: null });
        }
    });

    test('SOMETIMES NOBODY COMES: one stretch of one walk in four or five, and never two in a walk', () => {
        const empty = ({ legs }) => legs.slice(0, 5).filter((leg) => !namesOn(leg).length).length;
        expect(Math.max(...trips.map(empty))).toBe(1);
        expect(share((trip) => empty(trip) === 1)).toBeGreaterThan(0.17);
        expect(share((trip) => empty(trip) === 1)).toBeLessThan(0.33);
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

    test('HER HAND, THE LIGHTNING AND THE BREATH ARE EACH ONCE AT THE MOST, where there can be one, and nearly every walk has some of them', () => {
        for (const trip of trips) {
            const all = trip.legs.flatMap(({ figures }, leg) => figures.map((one, i) => ({ ...one, i, leg, of: figures.length })));
            for (const how of ['hand', 'storm', 'feint']) expect(all.filter((one) => one.how === how).length).toBeLessThanOrEqual(1);
            for (const one of all.filter(({ how }) => how)) {
                expect(one.who).toBe('her');
                // (The first stretch is ten meters, straight after the opening.)
                expect(one.leg).toBeGreaterThan(0);
                // It pours on the fifth, and the lightning takes most of it.
                if (one.how === 'storm') expect([one.leg, one.i]).toEqual([4, one.of - 1]);
                // The others want nobody else about.
                else expect(one.i).toBe(0);
            }
        }
        const pieces = (trip) => ['hand', 'storm', 'feint'].filter((how) => has(trip, how)).length;
        expect(share((trip) => pieces(trip) >= 1)).toBeGreaterThan(0.94);
        expect(share((trip) => pieces(trip) >= 2)).toBeGreaterThan(0.6);
        for (const how of ['hand', 'storm', 'feint']) {
            expect(share((trip) => has(trip, how))).toBeGreaterThan(0.45);
            expect(share((trip) => has(trip, how))).toBeLessThan(0.85);
        }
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

// Steve, 2026-12-26: "Now nothing really happens before the first lantern. I
// hear footsteps once, but that's about it." It is ten meters to it, and he was
// right: the smile stood off to one side of it and was never seen at all, and
// she was four footsteps and a breath, a second before it was lit.
describe('BEFORE THE FIRST LANTERN', () => {
    const routes = [...W.trip.right.map((turn) => [1, turn]), ...W.trip.left.map((turn) => [-1, turn])];
    const tripBy = (hand, turn, who) => ({
        ...K.firstTrip(W), hand, turn, places: W.lantern.places.map(([degrees, out]) => [hand * (degrees + turn), out]),
        legs: [{ figures: [{ who, how: 'there' }], shows: null }, ...W.legs.slice(1)]
    });
    const facing = (walk) => ({ yaw: toward(walk.me, walk.goal), pitch: 0 });
    /** Somebody who walks to it and lights it, whatever there is. */
    const walksOn = (trip, seed) => {
        const walk = K.createWalk(woods, C, { seed, trip });
        const all = [];
        let nearest = Infinity;
        for (let t = 0; t < 12 && walk.leg === 0 && walk.phase === 'walking'; t += DT) {
            nearest = Math.min(nearest, K.nearestOf(walk));
            const by = walk.lantern.ready && flat(walk.goal, walk.me) < 1.7;
            for (const event of K.stepWalk(walk, facing(walk), { forward: by ? 0 : 1, act: by, half: 0.8 }, DT)) all.push({ ...event, t, off: flat(walk.goal, walk.me) });
        }
        return { walk, all, nearest };
    };

    test('whoever it is, on any walk, is there already', () => {
        for (const { legs } of trips) {
            expect(legs[0].figures).toHaveLength(1);
            expect(dueOn({ legs }, 0, 9).map(({ how, after }) => [how, after])).toEqual([['there', 0]]);
        }
    });

    test('SOMEBODY IS STANDING BY THE LANTERN AS THE LIGHT COMES ON, whoever it is and whichever way round, and nobody sees them come', () => {
        for (const [hand, turn] of routes) {
            const walk = K.createWalk(woods, C, { seed: 7, trip: tripBy(hand, turn, 'her') });
            const view = facing(walk);
            for (const who of ['her', 'smile', 'blind']) for (let go = 0; go < 4; go++) {
                const figure = walk.figures[who];
                expect(K.putThere(walk, figure, walk.goal)).toBe(true);
                expect(K.isLit({ ...walk, me: { ...walk.me, ...view } }, figure)).toBe(true);
                // Near enough to be seen through the mist (at eighteen meters
                // she was not), and not on top of the lantern.
                expect(K.gapOf(walk, figure)).toBeLessThan(18);
                expect(flat(figure, walk.goal)).toBeGreaterThan(1.2);
                expect(flat(figure, walk.goal)).toBeLessThan(6);
                Object.assign(figure, { mode: 'away' });
            }
        }
        for (const who of ['her', 'smile', 'blind']) {
            const walk = K.createWalk(woods, C, { seed: 7, trip: tripBy(-1, 30, who) });
            const events = K.stepWalk(walk, facing(walk), { half: 0.8 }, DT);
            expect(events.filter(({ type }) => type === 'found').map((one) => one.who)).toEqual([who]);
        }
    });

    test('and after the opening she is there in the same moment that the light is', () => {
        const walk = K.createWalk(woods, C, { seed: 3, opening: true, trip: tripBy(1, 0, 'her') });
        const { yaw } = walk.me;
        let opened = false;
        for (let t = 0; t < 40 && !opened; t += DT) opened = K.stepWalk(walk, { yaw, pitch: 0 }, { half: 0.8 }, DT).some(({ type }) => type === 'opened');
        expect(opened).toBe(true);
        expect(walk.her.mode).toBe('waiting');
        expect(flat(walk.her, walk.goal)).toBeLessThan(6);
    });

    // (One route in two, and the others the next time.)
    const some = (odd) => routes.filter((_, i) => i % 2 === odd);

    test('THE FLASHLIGHT FAILS ON HER AS THEY HOLD THE LANTERN, and she is gone from there or at them, and even so nobody who only walks is caught', () => {
        const ends = some(0).map(([hand, turn], i) => {
            const { walk, all } = walksOn(tripBy(hand, turn, 'her'), 100 + i);
            expect([walk.phase, walk.leg]).toEqual(['walking', 1]);
            const falter = all.find(({ type }) => type === 'falter');
            expect(falter.off).toBeLessThan(2.5);
            const after = all.filter(({ t }) => t > falter.t);
            if (after.some(({ type, gone }) => type === 'relit' && gone)) return 'gone';
            return after.some(({ type, gap }) => type === 'found' && gap < 3) ? 'close' : 'nothing';
        });
        // Always one of them, and not always the same one.
        expect([...new Set(ends)].sort()).toEqual(['close', 'gone']);
    });

    test.each([['smile', 1], ['blind', 0]])('and either of the others comes nearer, and hardly ever has them: %s', (who, odd) => {
        const all = some(odd).map(([hand, turn], i) => walksOn(tripBy(hand, turn, who), 100 + i));
        expect(all.filter(({ walk }) => walk.phase === 'caught').length).toBeLessThanOrEqual(2);
        for (const { nearest } of all) expect(nearest).toBeLessThan(6);
        expect(all.filter(({ all: events }) => events.some((event) => event.type === 'step' && event.who === who)).length).toBeGreaterThan(all.length * 0.9);
    });

    test('one that has not been made yet is her, and once they have had a moment to look there is nobody put there', () => {
        const slow = K.createWalk(woods, C, { seed: 4, trip: tripBy(1, 0, 'smile'), ready: (who) => who === 'her' });
        K.stepWalk(slow, facing(slow), { half: 0.8 }, DT);
        expect([slow.her.lit, slow.figures.smile.mode]).toEqual([true, 'away']);
        const late = K.createWalk(woods, C, { seed: 4, trip: tripBy(1, 0, 'smile'), ready: () => late && late.time > 0.3 });
        for (let i = 0; i < 20; i++) expect(K.stepWalk(late, facing(late), { half: 0.8 }, DT).filter(({ there }) => there)).toEqual([]);
    });
});

describe('the routes', () => {
    const routes = [...W.trip.right.map((turn) => [1, turn]), ...W.trip.left.map((turn) => [-1, turn])];
    test.each(routes)('going round %i from %i degrees, each lantern is seen from the one before, the first from most of the ground about, and the fire from the last', (hand, turn) => {
        const trip = { ...K.firstTrip(W), hand, turn, places: W.lantern.places.map(([degrees, out]) => [hand * (degrees + turn), out]) };
        const walk = K.createWalk(woods, C, { trip });
        const { lanterns: spots, me } = walk;
        const seen = (a, b, high) => !blocked({ x: a.x, y: W.eye, z: a.z }, { x: b.x, y: high, z: b.z }, woods);
        expect(spots).toHaveLength(5);
        spots.forEach((spot, i) => {
            const from = i ? spots[i - 1] : me;
            expect(seen(from, spot, W.lantern.high)).toBe(true);
            expect(standable(spot.x, spot.z, woods, 1)).toBe(true);
            expect(Math.hypot(spot.x, spot.z)).toBeLessThan(W.me.most);
            expect(flat(spot, from)).toBeGreaterThan(i ? 20 : 9.5);
        });
        expect(seen(spots[4], { x: C.fire.at.x, z: C.fire.at.z }, 0.5)).toBe(true);
        // (Steve, 2026-12-25: "the first lantern is hidden behind some trees".)
        let [sees, all] = [0, 0];
        for (const out of [0.7, 1.4, 2.1, 2.8]) for (let round = 0; round < 6.28; round += 0.21) {
            all += 1;
            if (seen({ x: me.x + Math.sin(round) * out, z: me.z - Math.cos(round) * out }, spots[0], W.lantern.high)) sees += 1;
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
        stroll(walk, 11, (event, t) => {
            if (event.type !== 'out') return;
            out[event.who] += 1;
            // (There already, by the first lantern, IN THE FIRST MOMENT OF A
            // WALK AND IN NO OTHER.)
            if (event.there) {
                expect([from, t]).toEqual([0, 0]);
                return;
            }
            expect(from).toBeGreaterThan(0);
            const figure = walk.figures[event.who];
            const seen = K.asideOf(walk, figure) < W.torch.angle
                && !blocked({ x: walk.me.x, y: W.eye, z: walk.me.z }, { x: figure.x, y: W.eye - 0.1, z: figure.z }, woods);
            if (K.isLit(walk, figure) || seen || flat(figure, walk.me) < 7.5) throw new Error(`${event.who} was seen to arrive: seed ${seed}, stretch ${from}`);
        });
    }
    for (const who of Object.keys(out)) expect(out[who]).toBeGreaterThan(8);
});

test('WHOEVER IS CAUGHT GOES ON ON THE SAME WALK: the lanterns are where they were', () => {
    const trip = K.tripOf(12);
    const [one, two] = [K.createWalk(woods, C, { seed: 5, trip }), K.createWalk(woods, C, { seed: 6, from: 2, trip })];
    expect(two.lanterns.map(({ x, z }) => [x, z])).toEqual(one.lanterns.map(({ x, z }) => [x, z]));
    const other = K.createWalk(woods, C, { seed: 5, trip: K.tripOf(13, W, trip) });
    expect(flat(other.lanterns[0], one.lanterns[0])).toBeGreaterThan(5);
});

test('AND THE TRAIL CAMERA HAS THE LANTERNS OF THE WALK IT SAW, and not of the one before', () => {
    const tape = createTape();
    const more = { yaw: 0, pitch: 0, zoom: 1, sway: null, bob: 0, flash: 0 };
    const roll = (walk, from) => { for (let t = 0; t < 8; t += 0.1) tape.roll(walk, from + t, more); };
    const trip = K.tripOf(12);
    const [one, two] = [K.createWalk(woods, C, { trip }), K.createWalk(woods, C, { trip: K.tripOf(13, W, trip) })];
    roll(one, 0);
    expect(tape.cut(1, 7).place.lanterns[0].x).toBe(one.lanterns[0].x);
    tape.clear();
    roll(two, 20);
    expect(tape.cut(21, 27).place.lanterns[0].x).toBe(two.lanterns[0].x);
});

describe('A BREATH, AND NOBODY THERE', () => {
    /** Somebody on a stretch with one on it, who does as `how` says: `turn` is
     *  how fast they turn, `late` how long before they do, `keep` for how long
     *  they look, and `stops` whether they stand still for it. */
    function meet({ seed = 1, from = 2, how = 'feint', turn = 5, late = 0.35, keep = 0.5, stops = true, then = 6, make = () => {} } = {}) {
        const trip = K.tripOf(seed * 31 + from);
        trip.legs[from] = { figures: [{ who: 'her', how }], shows: null };
        const walk = K.createWalk(woods, C, { seed, from, trip });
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
            // The rain and the wind stop for it.
            expect(events.some((e) => e.type === 'calm' && e.breath && Math.abs(e.t - breath.t) < 0.05)).toBe(true);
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
            expect(events[end].t - events[own].t).toBeGreaterThan(1.9);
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

    test('THE RAIN DOES NOT COME BACK UNTIL THEY HAVE LOOKED, which is as long as there is something to be afraid of', () => {
        // (It was back in a second and a half, for a breath that was nobody's,
        // and that was how to tell.)
        for (const how of ['feint', 'sham']) for (const { events, breath } of many({ how, turn: 0, stops: false, then: 4 }, 12)) {
            const back = events.find((e) => e.type === 'rain' && e.t > breath.t);
            expect(back ? back.t - breath.t : Infinity).toBeGreaterThan(W.feint.waits - 0.1);
        }
    });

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
        expect(before((walk) => { K.stand(walk, walk.figures.smile, { x: walk.goal.x, z: walk.goal.z }, 'coming'); })).toBe(null);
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
