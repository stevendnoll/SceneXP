// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * HOW THE ONE WITH NO EYES GETS ROUND WHAT IS IN ITS WAY (`wayRound`,
 * walkground.js, and `stepBlind`, walkers.js, 2026-12-27).
 *
 * Steve: it "tends to get stuck next to trees and sometimes seems to be walking
 * in place - its legs move but it stands in one spot". It went straight at
 * whatever it was after and was put back out of the trees it walked into. And
 * going off with a visitor in its way it was turned back every other frame, so
 * that with a tree behind it, that was all it did, at a run, for as long as
 * eleven seconds.
 *
 * AND THEN, OF ALL OF THEM: "Now the figures seem to run through some of the
 * trees." They did, and had from the first. Each was moved as a post 24 cm from
 * its middle to its edge, and drawn with shoulders and with arms that swing, as
 * much as 70 cm out. So everybody who walks goes round by `girth` now, and it
 * is held here against the bodies that are drawn.
 *
 * Its rules, when it comes and when it stops, are in tests/nightmare-walk.
 */
const { NIGHTMARE_CONFIG } = await import('../www/nightmare/js/config.js');
const K = await import('../www/nightmare/js/walk.js');
const { wayRound, pushOut } = await import('../www/nightmare/js/walkground.js');
const { buildWoods, seeded } = await import('../www/nightmare/js/woods.js');
const { HEADS, JOINTS, makePiece } = await import('../www/nightmare/js/walkfigures.js');
const { SIZE, createStride } = await import('../www/nightmare/js/stride.js');
const { carried } = await import('../www/nightmare/js/bones.js');

const C = K.walkRules(NIGHTMARE_CONFIG);
const W = K.WALK;
const B = W.blind;
const woods = buildWoods(C.woods, C.camp);
const DT = 1 / 60;
const DEG = Math.PI / 180;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const toward = (a, b) => Math.atan2(b.x - a.x, a.z - b.z);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** A long way from the cabin, so that only the trees given are there. */
const HERE = { x: 0, z: -30 };
const from = (x, z) => ({ x: HERE.x + x, z: HERE.z + z });
const tree = (x, z, radius = 0.35) => ({ ...from(x, z), radius, height: 12, variant: 0, turn: 0, near: true });
const only = (...trunks) => ({ ...woods, trunks });

/** Go from `at` to `goal` as anybody would who used it: where they were at each
 *  step, and how far that was altogether. */
function goes(at, goal, trees, { pace = 1.6, most = 20, ...more } = {}) {
    const place = { ...at };
    const path = [{ ...place }];
    let side = 0;
    let long = 0;
    for (let t = 0; t < most && flat(place, goal) > 0.1; t += DT) {
        const off = flat(place, goal);
        const round = wayRound(place, toward(place, goal), { off, body: B.body, woods: trees, solids: [], side, ...more });
        side = round.side;
        const far = Math.min(off, pace * DT);
        const next = pushOut({ x: place.x + Math.sin(round.way) * far, z: place.z - Math.cos(round.way) * far }, B.body, trees, []);
        long += flat(next, place);
        Object.assign(place, next);
        path.push({ ...place });
    }
    return { place, path, long };
}

describe('the way round', () => {
    const plain = { body: B.body, solids: [] };

    test('WITH NOTHING IN THE WAY it is the way that was asked for, to the last figure', () => {
        const trees = only(tree(3, -2), tree(-1.2, 1));
        for (const way of [0, 0.4, -2.9]) expect(wayRound(from(0, 0), way, { ...plain, woods: trees })).toEqual({ way, side: 0 });
        // And a tree beyond where they are going is not in the way.
        expect(wayRound(from(0, 0), 0, { ...plain, woods: only(tree(0, -1.2)), off: 0.5 })).toEqual({ way: 0, side: 0 });
        expect(wayRound(from(0, 0), 0, { ...plain, woods: only(tree(0, -1.2)) }).side).not.toBe(0);
    });

    test('A TREE IS GONE ROUND BY AS MUCH AS A BODY IS WIDE, and closer only where there is no other way', () => {
        for (const girth of Object.values(W.girth)) {
            const nearest = (trees, start = from(0, 0)) => {
                const { place, path } = goes(start, from(0, -8), trees, { girth });
                expect(flat(place, from(0, -8))).toBeLessThan(0.11);
                return Math.min(...trees.trunks.flatMap((one) => path.map((at) => flat(at, one) - one.radius)));
            };
            expect(nearest(only(tree(0.05, -4)))).toBeGreaterThan(girth[0] - 0.08);
            // A gap that is too small for that, with whoever it is in front of it.
            const wall = (gap) => only(...[1, -1].flatMap((side) => [0, 1, 2].map((i) => tree(side * (gap / 2 + 0.35 + i * 0.7), -4))));
            const [squeezed, sideways] = [girth[1] * 2 + 0.12, 0.62].map((gap) => nearest(wall(gap), from(0, -3.2)));
            expect(squeezed).toBeGreaterThan(girth[1] - 0.05);
            expect(squeezed).toBeLessThan(girth[0]);
            expect(sideways).toBeGreaterThan(B.body - 0.03);
            expect(sideways).toBeLessThan(girth[1]);
        }
    });

    test('and whoever stands nearer to a tree than that can be got to', () => {
        const [there, girth] = [from(0.62, -4), W.girth.blind];
        const { place, path } = goes(from(0, 0), there, only(tree(0, -4)), { girth });
        expect(flat(place, there)).toBeLessThan(0.11);
        expect(path.length * DT * 1.6).toBeLessThan(5);
    });

    test('A TREE DEAD AHEAD IS WALKED ROUND, and hardly slower than if it were not there', () => {
        for (const radius of [0.15, 0.35, 0.6]) {
            const [start, goal] = [from(0, 0), from(0, -7)];
            const { place, long, path } = goes(start, goal, only(tree(0, -3.5, radius)));
            expect(flat(place, goal)).toBeLessThan(0.11);
            expect(long).toBeLessThan(7.6);
            // It was never up against it.
            expect(Math.min(...path.map((at) => flat(at, tree(0, -3.5))))).toBeGreaterThan(radius + B.body - 0.01);
        }
    });

    test('two trees too near to go between, and a row of them, are gone round and not into', () => {
        for (const trees of [only(tree(-0.4, -3), tree(0.4, -3)), only(...[-1.2, -0.4, 0.4, 1.2].map((x) => tree(x, -3)))]) {
            const goal = from(0, -6.5);
            const { place, long } = goes(from(0, 0), goal, trees);
            expect(flat(place, goal)).toBeLessThan(0.11);
            expect(long).toBeLessThan(9);
        }
    });

    test('it goes on round the side it has begun on', () => {
        // (A shade nearer on the left, and it is going round the right.)
        const trees = only(tree(0.03, -1));
        const free = wayRound(from(0, 0), 0, { ...plain, woods: trees });
        expect(free.side).not.toBe(0);
        for (const side of [1, -1]) {
            const kept = wayRound(from(0, 0), 0, { ...plain, woods: trees, side });
            expect(kept.side).toBe(side);
            expect(Math.sign(wrap(kept.way))).toBe(side);
        }
    });

    test('somebody is kept clear of by as much as there is room for, and nobody is walked through', () => {
        const [shy, goal] = [from(0, -3), from(0, -6)];
        const nearest = (trees) => {
            const { place, path } = goes(from(0, 0), goal, trees, { shy, room: B.room });
            expect(flat(place, goal)).toBeLessThan(0.11);
            return Math.min(...path.map((at) => flat(at, shy)));
        };
        expect(nearest(only())).toBeGreaterThan(B.room[0] - 0.1);
        // With trees to either side it goes nearer, and no nearer than the last.
        const tight = nearest(only(...[-3, -2.4, -1.8, -1.45, 1.45, 1.8, 2.4, 3].map((x) => tree(x, -3, 0.2))));
        expect(tight).toBeLessThan(B.room[0] - 0.1);
        expect(tight).toBeGreaterThan(B.room[2] - 0.05);
    });
});

describe('THE ONE WITH NO EYES DOES NOT WALK ON THE SPOT', () => {
    /** A walk with nobody in it but the two of them, and only these trees. */
    function meeting(trees, me, blind, more = {}) {
        const walk = K.createWalk(woods, C, { seed: 5, from: 1 });
        walk.due.length = 0;
        if (trees) walk.woods = only(...trees);
        Object.assign(walk.me, me, { yaw: toward(me, blind) });
        Object.assign(walk.figures.blind, {
            mode: 'coming', known: true, mind: 'listen', left: 0.01, goal: { ...blind }, yaw: toward(blind, me), look: 1, turning: 0, sure: 0, ...blind, ...more
        });
        return walk;
    }
    /** `seconds` of it: how fast its legs went, and how fast it did, over each half
     *  second that it had somewhere to go, and how often it turned right round. */
    function watch(walk, seconds, forward = 0) {
        const { me, figures: { blind } } = walk;
        const trail = [];
        const told = { slowest: Infinity, wasted: 0, turned: 0, nearest: Infinity, listened: null };
        let last = null;
        for (let t = 0; t < seconds && walk.phase === 'walking'; t += DT) {
            const was = { x: blind.x, z: blind.z };
            walk.due.length = 0;
            for (const other of ['her', 'smile']) walk.figures[other].mode = 'away';
            const events = K.stepWalk(walk, { yaw: me.yaw, pitch: 0 }, { forward, half: 0.8, flash: 0 }, DT);
            if (told.listened === null && blind.mind === 'listen' && events.some((e) => e.type === 'listen')) [told.listened, told.at] = [t, { x: blind.x, z: blind.z }];
            told.nearest = Math.min(told.nearest, flat(blind, me));
            if (flat(blind, was) > 0.005) {
                const way = toward(was, blind);
                if (last !== null && Math.cos(way - last) < -0.5) told.turned += 1;
                last = way;
            }
            const going = (blind.mind === 'roam' || (blind.mind === 'hunt' && flat(blind, me) > 1.5)) && !(blind.turning > 0) && flat(blind, blind.goal) > 1;
            if (!going) { trail.length = 0; continue; }
            trail.push({ x: blind.x, z: blind.z, walked: blind.walked, pace: B.pace[blind.mind === 'hunt' ? 0 : 1] });
            if (trail.length < 31) continue;
            const then = trail.shift();
            const net = flat(then, blind) / 0.5;
            told.slowest = Math.min(told.slowest, net / then.pace);
            told.wasted = Math.max(told.wasted, (blind.walked - then.walked) / 0.5 - net);
        }
        return told;
    }

    test('GOING OFF WITH A VISITOR ON ONE SIDE OF IT AND A TREE ON THE OTHER, which it could not do', () => {
        let tried = 0;
        for (let turn = 0; turn < 360; turn += 30) for (const gap of [1.3, 1.5, 1.9]) {
            const [me, way] = [from(0, 0), turn * DEG];
            const blind = { x: me.x + Math.sin(way) * gap, z: me.z - Math.cos(way) * gap };
            const behind = { ...tree(0, 0), x: me.x + Math.sin(way) * (gap + 0.62), z: me.z - Math.cos(way) * (gap + 0.62) };
            const walk = meeting([behind], me, blind);
            const told = watch(walk, 2.5);
            tried += 1;
            expect([turn, gap, told.turned]).toEqual([turn, gap, 0]);
            expect(told.slowest).toBeGreaterThan(0.35);
            expect(told.wasted).toBeLessThan(2.4);
            expect(flat(walk.figures.blind, blind)).toBeGreaterThan(5);
            // And not through them, to do it.
            expect(told.nearest).toBeGreaterThan(B.room[2] - 0.05);
        }
        expect(tried).toBe(36);
    });

    test('AMONG THE REAL TREES, leaving somebody who stands still and coming to somebody who walks', () => {
        const random = seeded(12);
        let [left, came] = [0, 0];
        for (let n = 0; n < 160; n++) {
            const leaves = n % 2 === 0;
            const k = woods.trunks[Math.floor(random() * woods.trunks.length)];
            // It starts beside a tree, and they are any way from it at all.
            const [a, b] = [random() * 2 * Math.PI, random() * 2 * Math.PI];
            const blind = { x: k.x + Math.sin(a) * (k.radius + B.body + 0.01), z: k.z - Math.cos(a) * (k.radius + B.body + 0.01) };
            const gap = leaves ? 1.4 + random() * 1.5 : 4 + random() * 4;
            const me = { x: blind.x + Math.sin(b) * gap, z: blind.z - Math.cos(b) * gap };
            const isFree = (at, body) => flat(pushOut({ ...at }, body, woods, []), at) < 1e-6 && Math.hypot(at.x, at.z) > 9 && Math.hypot(at.x, at.z) < W.me.most - 2;
            if (!isFree(blind, B.body) || !isFree(me, 0.3)) continue;
            const walk = meeting(null, me, blind);
            walk.me.yaw = random() * 6;
            const told = watch(walk, leaves ? 3 : 4, leaves ? 0 : 1);
            if (told.slowest === Infinity) continue;
            if (leaves) left += 1; else came += 1;
            // (Whoever walks past it is turned round for, once.)
            expect([n, told.slowest > 0.3, told.turned <= (leaves ? 0 : 1)]).toEqual([n, true, true]);
        }
        expect(left).toBeGreaterThan(30);
        expect(came).toBeGreaterThan(20);
    });

    test('and with no tree about, it goes round them by as much as it was given', () => {
        for (let turn = 0; turn < 360; turn += 20) {
            const [me, way] = [from(0, 0), turn * DEG];
            const walk = meeting([], me, { x: me.x + Math.sin(way) * 1.6, z: me.z - Math.cos(way) * 1.6 });
            const told = watch(walk, 2);
            expect([turn, told.nearest > B.room[0] - 0.1, told.turned]).toEqual([turn, true, 0]);
        }
    });

    test('AND WITH SOMEBODY STANDING RIGHT WHERE IT WAS GOING it stops short of them, and listens', () => {
        for (const off of [0, 0.5, 1.1]) {
            const me = from(off, -6);
            const walk = meeting([], me, from(0, 0), { mind: 'roam', goal: from(0, -6), sure: 0.001 });
            // (And not for so long that it has listened, and gone.)
            const told = watch(walk, 2.4);
            expect(told.nearest).toBeGreaterThan(1);
            expect(told.listened).toBeLessThan(2.4);
            expect(told.listened).not.toBe(null);
            expect(told.turned).toBe(0);
        }
    });

    test('BESIDE A PLACE IT CANNOT STAND IN, inside of a tree or between two of them, it is there, and it listens', () => {
        for (const trees of [[tree(0, -6, 0.6)], [tree(-0.42, -6), tree(0.42, -6)], [tree(-0.4, -6), tree(0.4, -6), tree(0, -6.6)]]) {
            const walk = meeting(trees, from(0, 9), from(0, 0), { mind: 'roam', goal: from(0, -6), sure: 0.001 });
            const told = watch(walk, 3);
            expect(told.listened).toBeLessThan(2.2);
            expect(told.turned).toBe(0);
            expect(flat(told.at, from(0, -6))).toBeLessThan(1.2);
        }
    });

    test('GOING BY AT A LANTERN with a tree in its way, it goes round that as well', () => {
        const seen = [true, false].map((blocked) => {
            // (The first trip there is that shows it here.)
            const trip = Array.from({ length: 60 }, (_, i) => K.tripOf(i + 1, W, null)).find(({ legs }) => legs[2].shows === 'blind');
            const walk = K.createWalk(woods, C, { seed: 5, from: 2, trip });
            const { me, lantern, figures: { blind } } = walk;
            const way = toward(lantern, me);
            Object.assign(me, { x: lantern.x + Math.sin(way) * 1.3, z: lantern.z - Math.cos(way) * 1.3 });
            me.yaw = toward(me, lantern);
            let start = null;
            let slowest = Infinity;
            const trail = [];
            for (let t = 0; t < 12 && walk.phase === 'walking'; t += DT) {
                walk.due.length = 0;
                K.stepWalk(walk, { yaw: me.yaw, pitch: 0 }, { act: walk.leg === 2, half: 0.8, flash: 0 }, DT);
                if (blind.mode !== 'shown') { if (start) break; continue; }
                if (!start) {
                    start = { x: blind.x, z: blind.z };
                    const ahead = { x: blind.x + Math.sin(blind.yaw) * 1.6, z: blind.z - Math.cos(blind.yaw) * 1.6 };
                    walk.woods = only(...(blocked ? [{ ...tree(0, 0), ...ahead }] : []));
                }
                trail.push({ x: blind.x, z: blind.z });
                if (trail.length > 30) slowest = Math.min(slowest, flat(trail.shift(), blind) / 0.5);
            }
            expect(start).not.toBe(null);
            return { slowest, across: flat(start, trail[trail.length - 1]) };
        });
        for (const { slowest, across } of seen) {
            expect(slowest).toBeGreaterThan(0.6);
            expect(across).toBeGreaterThan(3);
        }
    });
});

describe('NOBODY WALKS THROUGH A TREE, as they are drawn', () => {
    /** Some of the corners of one of them, and what carries each. */
    const cloudOf = (who) => [-1, ...HEADS[who].map((_, i) => i)].flatMap((look) => makePiece({ who, level: 'far', look, mobile: true }).parts).flatMap((part) => {
        const count = part.position.length / 3;
        const every = Math.max(1, Math.round(count / 60));
        return Array.from({ length: Math.floor(count / every) }, (_, n) => {
            const i = n * every;
            return { at: [...part.position.slice(i * 3, i * 3 + 3)], by: [0, 1, 2, 3].map((k) => [part.bone[i * 4 + k], part.share[i * 4 + k]]).filter(([, k]) => k > 0) };
        });
    });
    /** How far into a tree the deepest of them is, below the height of a head. */
    const into = (who, cloud, { x, z, yaw, pose }, trees) => {
        let deep = -Infinity;
        for (const { at, by } of cloud) {
            const [px, py, pz] = carried(pose, by, at).map((v) => v * SIZE[who]);
            if (py > 2.3) continue;
            const [wx, wz] = [x - Math.cos(yaw) * px + Math.sin(yaw) * pz, z - Math.sin(yaw) * px - Math.cos(yaw) * pz];
            for (const one of trees) deep = Math.max(deep, one.radius - Math.hypot(wx - one.x, wz - one.z));
        }
        return deep;
    };

    // (How fast each is at its fastest, and how far apart its steps are then.)
    test.each([['blind', 4.4, B.step, 'coming'], ['blind', 1.6, B.step, 'coming'], ['her', 3.3, W.her.step, 'coming'], ['her', 5, W.last.stride, 'running'], ['smile', 5, W.last.stride, 'running']])('%s at %s m/s, past one tree dead ahead and between two', (who, speed, long, mode) => {
        const cloud = cloudOf(who);
        for (const trees of [[tree(0.02, -5)], [tree(-1.1, -5), tree(1.05, -5)]]) {
            const walk = K.createWalk(woods, C, { seed: 5, from: 1 });
            walk.woods = only(...trees);
            const one = walk.figures[who];
            Object.assign(one, { mode, ...from(0, 0) });
            Object.assign(walk.me, from(20, 20));
            const stride = createStride(who, JOINTS[who]);
            let deepest = -Infinity;
            for (let i = 0; i < 9 / speed / DT; i++) {
                K.go(walk, one, from(0, -10), speed * DT, { body: W[who].body, stride: long });
                const at = stride.step(one, { t: i * DT, long });
                if (i % 3 === 0 && flat(at, from(0, -5)) < 2.6) deepest = Math.max(deepest, into(who, cloud, at, trees));
            }
            expect(flat(one, from(0, -10))).toBeLessThan(1.6);
            // (It is near enough to have been worth looking.)
            expect(deepest).toBeGreaterThan(-0.6);
            expect(deepest).toBeLessThan(0.05);
        }
    });

    test('and standing where they may be put, none of them is in one', () => {
        for (const who of ['her', 'smile', 'blind']) {
            const [cloud, one] = [cloudOf(who), tree(0, 0)];
            for (let turn = 0; turn < 360; turn += 45) {
                const gap = one.radius + W.girth[who][1];
                const at = { x: one.x + Math.sin(turn * DEG) * gap, z: one.z - Math.cos(turn * DEG) * gap };
                const { pose, x, z, yaw } = createStride(who, JOINTS[who]).step({ who, ...at, yaw: 0.4, walked: 0, mode: 'coming', lit: false, stoop: 0 }, { t: 0, long: 0.6 });
                expect([who, turn, into(who, cloud, { pose, x, z, yaw }, [one]) < 0.02]).toEqual([who, turn, true]);
            }
        }
    });

    test('THE ONES IN THE FOG GO ROUND THEM AS WELL', () => {
        let [walked, nearest] = [0, Infinity];
        for (let seed = 1; seed <= 6; seed++) {
            const walk = K.createWalk(woods, C, { seed, from: 2 });
            const { me } = walk;
            for (let t = 0; t < 14 && walk.phase === 'walking' && walk.leg === 2; t += 1 / 30) {
                walk.due.length = 0;
                me.yaw = toward(me, walk.goal);
                const were = new Map(walk.shapes.list.map((one) => [one.id, { x: one.x, z: one.z }]));
                K.stepWalk(walk, { yaw: me.yaw, pitch: 0 }, { forward: flat(me, walk.goal) > 3 ? 1 : 0, half: 0.8, flash: 0 }, 1 / 30);
                for (const one of walk.shapes.list) {
                    if (!were.has(one.id) || flat(were.get(one.id), one) < 0.005) continue;
                    walked += 1;
                    nearest = Math.min(nearest, ...woods.trunks.map((k) => flat(k, one) - k.radius - W.girth[one.who][1]));
                }
            }
        }
        expect(walked).toBeGreaterThan(300);
        expect(nearest).toBeGreaterThan(-0.06);
    });
});
