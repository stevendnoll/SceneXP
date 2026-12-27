// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The walk (walk.js, walkers.js and walkground.js, the page's own
 * address, 2026-12-24): five lanterns, and three figures who each want
 * something different. What is drawn of it is in tests/nightmare-walkview,
 * and the page with it on is in tests/nightmare-init.
 *
 * What is held here is the three rules, that doing the right thing is always
 * enough, and that every part of the way can be walked and can be lost.
 * Whether it frightens is for somebody walking it.
 */
const { NIGHTMARE_CONFIG } = await import('../www/nightmare/js/config.js');
const K = await import('../www/nightmare/js/walk.js');
const { buildWoods, standable, blocked, seeded, pointAt } = await import('../www/nightmare/js/woods.js');
const { beamAt } = await import('../www/nightmare/js/light.js');
const { inCabin, isHome } = await import('../www/nightmare/js/cabin.js');
const { fogBetween } = await import('../www/nightmare/js/fog.js');
const V = await import('../www/nightmare/js/walkvoices.js');

const C = K.walkRules(NIGHTMARE_CONFIG);
const W = K.WALK;
const woods = buildWoods(C.woods, C.camp);
const spots = K.lanternSpots(woods, C);
const DT = 1 / 30;
const DEG = Math.PI / 180;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const toward = (a, b) => Math.atan2(b.x - a.x, -(b.z - a.z));
const placeOf = ({ x, z }) => ({ x, z });

/** A walk with one of them put `gap` meters off, `off` radians from the
 *  view, in open ground a good way from any light but the visitor's. */
function meeting({ who = 'her', gap = 6, off = 0, mode = 'coming', torch = true } = {}) {
    const walk = K.createWalk(woods, C, { seed: 3 });
    // (Nobody else is to come, and they are not on their way anywhere. And it
    // is not the first stretch, where she lets them go.)
    walk.due = [];
    walk.leg = 1;
    for (let bearing = 1.2; bearing < 6; bearing += 0.07) for (const range of [16, 18, 20]) for (let yaw = 0; yaw < 6; yaw += 0.5) {
        const me = { x: Math.sin(bearing) * range, z: -Math.cos(bearing) * range };
        const at = { x: me.x + Math.sin(yaw + off) * gap, z: me.z - Math.cos(yaw + off) * gap };
        const clear = [0.15, 0.35, 0.5, 0.65, 0.85, 1].every((k) => standable(me.x + (at.x - me.x) * k, me.z + (at.z - me.z) * k, woods, 0.7));
        if (!clear || !standable(me.x, me.z, woods, 0.7) || walk.lanterns.some((one) => flat(me, one) < 10 || flat(at, one) < 10)) continue;
        Object.assign(walk.me, me, { yaw });
        if (mode !== 'away') K.stand(walk, walk.figures[who], at, mode);
        walk.torch.on = torch;
        return walk;
    }
    throw new Error('nowhere to stand');
}
const look = (walk) => ({ yaw: walk.me.yaw, pitch: 0 });
const run = (walk, seconds, input = {}, view = null) => {
    const events = [];
    for (let t = 0; t < seconds && walk.phase === 'walking'; t += DT) events.push(...K.stepWalk(walk, view || look(walk), input, DT));
    return events;
};
const typesOf = (events) => events.map((e) => e.type);

/** Standing at the next lantern, with a hand's reach to it. */
function atLantern(from, seed = 1) {
    const walk = K.createWalk(woods, C, { seed, from });
    const { lantern } = walk;
    walk.due = [];
    for (let yaw = 0; yaw < 6.28; yaw += 0.2) {
        const at = { x: lantern.x - Math.sin(yaw) * 1.3, z: lantern.z + Math.cos(yaw) * 1.3 };
        if (!standable(at.x, at.z, woods, 0.3)) continue;
        Object.assign(walk.me, at, { yaw });
        return walk;
    }
    throw new Error('no way to it');
}

describe('the place', () => {
    test('each of five lanterns can be seen from the one before it, with room to stand at it, and the cabin\'s doorway from the last', () => {
        // (It was looked for from the seat, once, and a trunk hid it.)
        expect(spots).toHaveLength(5);
        spots.forEach((spot, i) => {
            const from = i ? spots[i - 1] : W.start;
            expect(blocked({ x: from.x, y: W.eye, z: from.z }, { x: spot.x, y: W.lantern.high, z: spot.z }, woods)).toBe(false);
            expect(standable(spot.x, spot.z, woods, 1)).toBe(true);
            expect(Math.hypot(spot.x, spot.z)).toBeLessThan(W.me.most);
            // Far enough to be a walk, AND FARTHER THAN ANYBODY SEES.
            expect(flat(spot, from)).toBeGreaterThan(W.sees + 6);
        });
        expect(blocked({ x: spots[4].x, y: W.eye, z: spots[4].z }, { x: C.home.x, y: 1.2, z: C.home.z }, woods)).toBe(false);
    });

    test('A VISITOR BEGINS JUST INSIDE THE CABIN\'S OPEN DOOR (Steve, 2026-12-26), facing the first lantern, WITH IT IN SIGHT from there and from the doorstep, and the way to it clear', () => {
        // ("Obviously the first lantern would need to be faintly visible from
        // the cabin's door, so a new user knows how to begin.")
        const walk = K.createWalk(woods, C, { seed: 1 });
        const { me, lantern } = walk;
        expect(inCabin(me.x, me.z, woods.cabin)).toBe(true);
        expect(placeOf(me)).toEqual(W.start);
        expect(K.asideOf(walk, lantern)).toBeLessThan(1 * DEG);
        // Too far for anything but its light, and near enough to be walked to.
        expect(flat(me, lantern)).toBeGreaterThan(W.sees + 5);
        expect(flat(me, lantern)).toBeLessThan(25);
        // From wherever in the doorway they are standing, and a few steps out.
        for (const x of [-0.25, 0, 0.25]) for (const z of [W.start.z, 0.9, 0.2, -1, -2.5]) {
            expect(`${x} ${z} ${blocked({ x, y: W.eye, z }, { x: lantern.x, y: W.lantern.high, z: lantern.z }, woods)}`).toBe(`${x} ${z} false`);
        }
        walk.due = [];
        const from = { ...me };
        run(walk, 4, { forward: 1 }, { yaw: toward(me, lantern), pitch: 0 });
        expect(flat(me, from)).toBeGreaterThan(W.me.pace * 3.6);
        expect(inCabin(me.x, me.z, woods.cabin)).toBe(false);
    });

    test('wherever a visitor can go, every tree near them is a whole one', () => {
        // (The far ones are a trunk and a first fork, made to be seen from
        // the seat.)
        const nearest = Math.min(...woods.trunks.filter((t) => !t.near).map((t) => Math.hypot(t.x, t.z)));
        expect(nearest).toBeGreaterThan(W.me.most + 2);
    });

    test('the game has the numbers it always had', () => {
        expect(NIGHTMARE_CONFIG.seat.eyeHeight).toBe(1.15);
        expect(NIGHTMARE_CONFIG.woods.near.to).toBe(25);
        expect(NIGHTMARE_CONFIG.sound.voices.throat).toBe(undefined);
        expect(C.light).toBe(NIGHTMARE_CONFIG.light);
    });
});

describe('the visitor', () => {
    test('walks the way they face, and as fast as they are meant to', () => {
        const walk = meeting({ mode: 'away' });
        const at = { ...walk.me };
        run(walk, 1.6, { forward: 1 });
        const went = flat(walk.me, at);
        expect(Math.abs(wrap(toward(at, walk.me) - at.yaw))).toBeLessThan(0.02);
        expect(went).toBeGreaterThan(W.me.pace * 1.3);
        expect(went).toBeLessThanOrEqual(W.me.pace * 1.6 + 0.06);
    });

    test('THEY WALK AS A LONG-LEGGED PERSON DOES, a little over two steps a second, and the first is as soon as they set off (Steve, 2026-12-24: "still seems a little too slow")', () => {
        const cadence = W.me.pace / W.me.stride;
        expect(cadence).toBeGreaterThan(1.9);
        expect(cadence).toBeLessThan(2.5);
        const walk = open('blind', 400);
        const first = [];
        for (let t = 0; t < 0.6; t += DT) if (typesOf(K.stepWalk(walk, look(walk), { forward: 1 }, DT)).includes('mine')) first.push(t);
        expect(first[0]).toBeLessThan(0.4);
        run(walk, 1);
        // And again after a stop.
        const again = run(walk, 0.4, { forward: 1 });
        expect(typesOf(again)).toContain('mine');
    });

    test('is never inside a tree, a wall, anything in the cabin, or any of them', () => {
        const walk = K.createWalk(woods, C, { seed: 2 });
        let inside = 0;
        let yaw = 0;
        for (let i = 0; i < 6000 && walk.phase === 'walking'; i++) {
            yaw += Math.sin(i / 47) * 0.05 + 0.004;
            K.stepWalk(walk, { yaw, pitch: 0 }, { forward: 1, side: Math.sin(i / 90) }, DT);
            // (The last tree pushed out of may leave them a hair in another.)
            if (woods.trunks.some((t) => flat(t, walk.me) < t.radius + 0.12)) inside += 1;
            if (woods.cabin.solids.some(([x0, x1, z0, z1]) => walk.me.x > x0 - 0.1 && walk.me.x < x1 + 0.1 && walk.me.z > z0 - 0.1 && walk.me.z < z1 + 0.1)) inside += 1;
            if (Math.hypot(walk.me.x, walk.me.z) > W.me.most + 0.01) inside += 1;
        }
        expect(inside).toBe(0);
        // (All the way, and not only where they end: through her and out the
        // other side is a long way off again.)
        const met = meeting({ gap: 2 });
        let nearest = Infinity;
        for (let i = 0; i < 120; i++) {
            run(met, DT, { forward: 1 });
            nearest = Math.min(nearest, flat(met.me, met.her));
        }
        expect(met.phase).toBe('walking');
        expect(nearest).toBeGreaterThan(0.55);
        expect(nearest).toBeLessThan(0.8);
    });
});

describe('WET HAIR MOVES ONLY IN THE DARK', () => {
    test('with the light on her she does not move at all, near or far', () => {
        for (const gap of [1.2, 1.6, 4, 9]) {
            const walk = meeting({ gap });
            // (Its failings are another test's.)
            walk.falter.next = Infinity;
            const at = { ...walk.her };
            const events = run(walk, 8);
            expect(walk.her.lit).toBe(true);
            expect([walk.her.x, walk.her.z, walk.her.yaw]).toEqual([at.x, at.z, at.yaw]);
            expect(events.filter((e) => e.type === 'step')).toEqual([]);
        }
    });

    test('looked away from, she comes, breathes once, and has them', () => {
        const walk = meeting({ gap: 6, off: Math.PI });
        const types = typesOf(run(walk, 20));
        expect(walk.phase).toBe('caught');
        expect(walk.by).toBe('her');
        expect(types.filter((type) => type === 'breath')).toHaveLength(1);
        expect(types.indexOf('step')).toBeLessThan(types.indexOf('breath'));
        // THE WARNING IS WORTH HAVING: more than a second to turn round in.
        const again = meeting({ gap: 6, off: Math.PI });
        let since = 0;
        while (!K.stepWalk(again, look(again), {}, DT).some((e) => e.type === 'breath'));
        while (again.phase === 'walking') { K.stepWalk(again, look(again), {}, DT); since += DT; }
        expect(since).toBeGreaterThan(1.8);
        expect(since).toBeLessThan(4);
    });

    test('turning round at the breath stops her', () => {
        const walk = meeting({ gap: 6, off: Math.PI });
        walk.falter.next = Infinity;
        while (!K.stepWalk(walk, look(walk), {}, DT).some((e) => e.type === 'breath'));
        const events = run(walk, 3, {}, { yaw: toward(walk.me, walk.her), pitch: 0 });
        expect(typesOf(events)).toContain('found');
        expect(walk.phase).toBe('walking');
        expect(flat(walk.me, walk.her)).toBeGreaterThan(1.5);
    });

    test('a tree between her and the flashlight is as good as the dark', () => {
        const walk = meeting({ gap: 6 });
        expect(K.isLit(walk)).toBe(true);
        const k = 0.5;
        const tree = { x: walk.me.x + (walk.her.x - walk.me.x) * k, z: walk.me.z + (walk.her.z - walk.me.z) * k, radius: 0.9 };
        walk.woods = { ...woods, trunks: [...woods.trunks, tree] };
        expect(blocked({ ...walk.me, y: 1 }, { ...walk.her, y: 1 }, walk.woods)).toBe(true);
        expect(K.isLit(walk)).toBe(false);
    });

    test('the beam is the game\'s own, wherever it is held from', () => {
        const walk = meeting({ gap: 7 });
        for (const [x, y, z] of [[0, 1.2, -5], [1, 1.5, -6], [-1.4, 0.8, -7]]) {
            const cos = Math.cos(walk.me.yaw);
            const sin = Math.sin(walk.me.yaw);
            // The same place from a seat at the origin, faced the same way.
            const seat = { x: x * cos - z * sin, y, z: x * sin + z * cos };
            const here = { x: seat.x + walk.me.x, y, z: seat.z + walk.me.z };
            const bare = { ...woods, trunks: [], tent: null };
            expect(K.beamOn(here, walk.me, { on: true, share: 0.5 }, C, bare)).toBeCloseTo(beamAt(seat, { yaw: walk.me.yaw, pitch: 0 }, C), 9);
        }
    });

    test('A TREE BESIDE THE VISITOR DOES NOT LET HER GO: turning the flashlight down for it is for the eye, and not the rule', () => {
        // (It did, a long way off: plainly in the beam, and walking.)
        const walk = meeting({ gap: 11.8 });
        walk.falter.next = Infinity;
        // (On the left. The flashlight is in the right hand, and a tree on
        // that side is in its way.)
        const way = walk.me.yaw - 0.3;
        walk.woods = { ...woods, trunks: [...woods.trunks, { x: walk.me.x + Math.sin(way) * 1.1, z: walk.me.z - Math.cos(way) * 1.1, radius: 0.24 }] };
        const at = placeOf(walk.her);
        run(walk, 6);
        expect(walk.torch.share).toBeLessThan(0.4);
        expect(walk.her.lit).toBe(true);
        expect(placeOf(walk.her)).toEqual(at);
    });

    test('IN THE FOG NO LIGHT REACHES HER FROM FARTHER THAN SHE CAN BE SEEN, so nothing is ever held that is not there to be looked at', () => {
        const [near, far] = [W.sees - 0.4, W.sees + 0.6].map((gap) => {
            const walk = meeting({ gap });
            return K.isLit(walk, walk.her);
        });
        expect([near, far]).toEqual([true, false]);
        // (And that is where the fog has all but closed.)
        const taken = fogBetween({ x: 0, y: W.eye, z: -40 }, { x: 0, y: W.eye, z: -40 - W.sees }, null);
        expect(taken).toBeGreaterThan(0.95);
        expect(taken).toBeLessThan(1);
    });

    test('she does not come to the cabin while there is anywhere else for them to go', () => {
        const walk = K.createWalk(woods, C, { seed: 5 });
        walk.due = [];
        K.stand(walk, walk.her, { x: 1, z: -12 }, 'coming');
        let nearest = Infinity;
        let failed = 0;
        for (let t = 0; t < 40; t += DT) {
            // (They stand there with their back to her.)
            for (const { type } of K.stepWalk(walk, { yaw: Math.PI, pitch: 0 }, {}, DT)) if (type === 'falter') failed += 1;
            if (K.isThere(walk.her)) nearest = Math.min(nearest, flat(walk.her, woods.cabin.zone));
        }
        expect(walk.phase).toBe('walking');
        // (AND THEIR FLASHLIGHT, which is not on her, does not go out for it.)
        expect(failed).toBe(0);
        expect(K.isThere(walk.her)).toBe(true);
        expect(nearest).toBeGreaterThanOrEqual(woods.cabin.zone.radius - 0.01);
        // (She stands at the edge of what comes out of the door.)
        expect(nearest).toBeLessThan(woods.cabin.zone.radius + 2.6);
        expect(walk.her.lit).toBe(true);
    });

    /** She is held in the light, by a hand that `sways` so many degrees, until
     *  she is not there: what was told, how long it took, and how near she was. */
    const holdOn = ({ gap, seed = 1, sways = 0, rate = 2.1 }) => {
        const walk = meeting({ gap });
        walk.random = seeded(1 + (seed * 2654435761) % 2147483647);
        const events = [];
        const gaps = [flat(walk.me, walk.her)];
        const { yaw } = walk.me;
        let t = 0;
        for (; t < 20 && walk.phase === 'walking' && !events.some((e) => e.type === 'relit' && e.gone); t += DT) {
            const some = K.stepWalk(walk, { yaw: yaw + sways * (Math.PI / 180) * Math.sin(t * rate), pitch: 0 }, {}, DT);
            events.push(...some);
            // HOWEVER LONG THE LIGHT IS OUT, nobody is caught in it.
            if (!walk.torch.on) expect(flat(walk.me, walk.her)).toBeGreaterThan(W.falter.stop - 0.15);
            if (some.some((e) => e.type === 'relit')) gaps.push(flat(walk.me, walk.her));
        }
        return { walk, gaps, t, types: typesOf(events).filter((type) => ['sputter', 'falter', 'relit'].includes(type)), gone: events.some((e) => e.gone) };
    };

    test('THE LIGHT CANNOT HOLD HER FOR LONG (Steve, 2026-12-26: "After the second flashlight flicker, figure 1 should teleport"): out it goes and she is nearer, and out it goes again and she is not there', () => {
        for (const gap of [12, 11, 7, 5]) for (const seed of [1, 2, 3, 4, 5]) {
            const { walk, gaps, t, types, gone } = holdOn({ gap, seed });
            // It is always seen coming.
            const once = ['sputter', 'falter', 'relit'];
            expect(types).toEqual([...once, ...once]);
            expect(gaps[1]).toBeLessThan(gaps[0] - 1);
            // AND THEN SHE IS BEHIND THEM.
            expect(gone).toBe(true);
            expect(Math.abs(wrap(toward(walk.me, walk.her) - walk.me.yaw))).toBeGreaterThan(2.4);
            expect(gaps[2]).toBeGreaterThan(W.her.near + 0.5);
            expect(walk.phase).toBe('walking');
            // (It was ten seconds from across a clearing.)
            expect(t).toBeGreaterThan(2.5);
            expect(t).toBeLessThan(6);
        }
    });

    test('and in their face already, the first is enough', () => {
        const { types, gone } = holdOn({ gap: W.falter.face - 0.3 });
        expect(types).toEqual(['sputter', 'falter', 'relit']);
        expect(gone).toBe(true);
    });

    test('A HAND IS NEVER STILL: the edge of the light slipping off her does not begin it again, nor does the edge of it keep her', () => {
        for (const seed of [1, 2, 3]) for (const [sways, rate] of [[13, 2.1], [22, 7]]) {
            const { t, types, gone } = holdOn({ gap: 9, seed, sways, rate });
            expect(gone).toBe(true);
            expect(types.filter((type) => type === 'falter').length).toBeLessThan(3);
            expect(t).toBeLessThan(9.5);
        }
    });

    /** Somebody who turns at her breath, half a second late, and is otherwise
     *  only standing there with the light on her: until she has gone for good. */
    const turnsRound = (walk, most = 90) => {
        const all = [];
        let { yaw } = walk.me;
        let turnAt = Infinity;
        for (let t = 0; t < most && walk.phase === 'walking' && !all.some((e) => e.lets); t += DT) {
            for (const event of K.stepWalk(walk, { yaw, pitch: 0 }, {}, DT)) {
                all.push({ ...event, t });
                if (event.type === 'breath') turnAt = t + 0.5;
                // (Where she has gone in the dark is not for them to know.)
                if (event.type === 'falter') turnAt = Infinity;
            }
            if (t > turnAt) yaw += Math.max(-Math.PI * DT, Math.min(Math.PI * DT, wrap(toward(walk.me, walk.her) - yaw)));
        }
        return all;
    };

    test('WHOEVER TURNS AT THE BREATH LIVES, however slow they are about it, and SHE IS NOT KEPT: found again she goes again, until she has been round them so many times and has gone', () => {
        for (const leg of [0, 1]) for (let i = 0; i < 8; i++) {
            const walk = meeting({ gap: 6 });
            walk.leg = leg;
            walk.random = seeded(1 + (i * 2654435761) % 2147483647);
            const all = turnsRound(walk);
            expect(walk.phase).toBe('walking');
            const rounds = all.filter((e) => e.type === 'relit' && e.gone);
            // (The last of them is on nobody, and is still to come.)
            expect(rounds).toHaveLength(leg ? W.falter.times : W.falter.first);
            expect(all[all.length - 1]).toMatchObject({ type: 'falter', lets: true });
            expect(K.isThere(walk.her)).toBe(false);
            // There was time each time to see that she had gone, and then a breath.
            for (const { t } of rounds) expect(all.find((e) => e.type === 'breath' && e.t > t).t - t).toBeGreaterThan(0.4);
            // NEVER MORE THAN TWO before she is somewhere else.
            let flickers = 0;
            for (const e of all) {
                if (e.type === 'falter') flickers += 1;
                expect(flickers).toBeLessThan(3);
                if (e.type === 'relit' && e.gone) flickers = 0;
            }
            expect(typesOf(run(walk, 6))).not.toContain('breath');
        }
    });

    test('a lantern lit is another leg, and her flashlight tricks begin again; a light that is on somebody else is steady', () => {
        const walk = meeting({ gap: 5, mode: 'away' });
        expect(typesOf(run(walk, 12))).not.toContain('falter');
        const other = meeting({ who: 'blind', gap: 5, mode: 'coming' });
        expect(typesOf(run(other, 6))).not.toContain('falter');
        const at = atLantern(1);
        at.falter.used = W.falter.times;
        run(at, W.lantern.seconds + 0.2, { act: true });
        expect(at.leg).toBe(2);
        expect(at.falter.used).toBe(0);
    });

    test('and is turned down for what is close, and never so far that it stops holding her', () => {
        const [near, far] = [1.6, 9].map((gap) => {
            const walk = meeting({ gap });
            walk.falter.next = Infinity;
            run(walk, 2);
            return walk;
        });
        expect(near.torch.share).toBeLessThan(0.45);
        expect(far.torch.share).toBeGreaterThan(near.torch.share);
        expect(K.isLit(near)).toBe(true);
    });
});

describe('THE SMILE MOVES ONLY IN THE LIGHT', () => {
    test('with the flashlight off it, it does not move, from however near and for however long', () => {
        for (const [gap, off] of [[1.3, 1.2], [3, 0.7], [8, 0.6], [8, Math.PI]]) {
            const walk = meeting({ who: 'smile', gap, off });
            const { smile } = walk.figures;
            smile.moves = W.smile.moves;
            const at = placeOf(smile);
            const events = run(walk, 20);
            expect(smile.lit).toBe(false);
            expect(placeOf(smile)).toEqual(at);
            // (There is weather, and there are other things in the woods. None
            // of what is heard is this one, or from where it is. But that it may
            // be heard to laugh there, from a way off, stir.js.)
            expect(events.filter((event) => event.type !== 'murmur' || event.gap < W.echo.clear.smile).filter((event) => event.who === 'smile' || (event.x !== undefined && event.type !== 'mine' && flat(event, smile) < 0.5))).toEqual([]);
        }
    });

    test('found, it is nearer and nearer, a step at a time with nothing in between, and faster, and then it has them', () => {
        const walk = meeting({ who: 'smile', gap: 9 });
        const { smile } = walk.figures;
        const jumps = [];
        let was = placeOf(smile);
        let t = 0;
        for (; t < 30 && walk.phase === 'walking'; t += DT) {
            K.stepWalk(walk, look(walk), {}, DT);
            const far = flat(was, smile);
            if (far > 0) jumps.push({ t, far });
            was = placeOf(smile);
        }
        expect(walk.by).toBe('smile');
        // It lets a moment pass first, long enough to take the light away.
        expect(jumps[0].t).toBeGreaterThan(W.smile.grace * 0.7);
        // Each is a whole step (the last is what is left), and between them
        // it does not move at all.
        for (const { far } of jumps.slice(0, -2)) expect(far).toBeGreaterThan(W.smile.stride * 0.7);
        const waits = jumps.slice(1).map((jump, i) => jump.t - jumps[i].t);
        expect(waits[0]).toBeGreaterThan(waits[waits.length - 1] * 1.3);
        expect(Math.min(...waits)).toBeGreaterThan(DT * 2);
        // THERE IS TIME TO LEARN IT IN.
        expect(t).toBeGreaterThan(3.5);
        expect(t).toBeLessThan(12);
    });

    test('and it stops where it is when the light is taken away', () => {
        const walk = meeting({ who: 'smile', gap: 8 });
        const { smile } = walk.figures;
        run(walk, 2.5);
        const at = placeOf(smile);
        expect(flat(smile, walk.me)).toBeLessThan(7.6);
        run(walk, 8, {}, { yaw: walk.me.yaw + 0.8, pitch: 0 });
        expect(placeOf(smile)).toEqual(at);
        expect(walk.phase).toBe('walking');
        expect(smile.heat).toBe(0);
    });

    test('a lantern\'s light and the fire\'s are nothing to it', () => {
        const walk = atLantern(2);
        const { smile } = walk.figures;
        walk.lanterns[1].level = 1;
        K.stand(walk, smile, { x: walk.lanterns[1].x + 2, z: walk.lanterns[1].z }, 'coming');
        expect(K.isLit(walk, smile)).toBe(true);
        expect(K.isBeamed(walk, smile, W.smile.heed)).toBe(false);
    });

    test('left behind, it is ahead again, and nobody sees it arrive', () => {
        const walk = meeting({ who: 'smile', gap: 7, off: Math.PI });
        const { smile } = walk.figures;
        walk.goal = { x: walk.me.x + Math.sin(walk.me.yaw) * 30, z: walk.me.z - Math.cos(walk.me.yaw) * 30 };
        let gone = false;
        let back = null;
        for (let t = 0; t < 30 && !back; t += DT) {
            K.stepWalk(walk, look(walk), {}, DT);
            if (smile.mode === 'away') gone = true;
            else if (gone) back = { ...smile };
        }
        expect(gone).toBe(true);
        expect(back).not.toBe(null);
        expect(Math.abs(wrap(toward(walk.me, back) - walk.me.yaw))).toBeLessThan(20 * DEG);
        expect(K.isBeamed(walk, back, W.smile.heed)).toBe(false);
        expect(flat(back, walk.me)).toBeGreaterThan(9);
    });
});

/** Nothing in the way for a very long way, and one of them `gap` meters
 *  ahead. */
function open(who, gap, seed = 1) {
    const walk = K.createWalk(woods, C, { seed, W: { ...W, me: { ...W.me, most: 1e6 } } });
    Object.assign(walk, { woods: { ...woods, trunks: [], tent: null, props: [] }, solids: [], due: [] });
    for (const one of walk.lanterns) one.x = 9000;
    Object.assign(walk.me, { x: 500, z: 500, yaw: 0 });
    K.stand(walk, walk.figures[who], { x: 500, z: 500 - gap }, 'coming');
    walk.figures[who].moves = W.smile.moves;
    return walk;
}

describe('THE ONE WITH NO EYES MOVES ONLY WHILE THE VISITOR DOES', () => {
    test('standing still is always enough, wherever it is and whatever it was doing', () => {
        for (const gap of [1.2, 2, 5, 9]) for (const mind of ['hunt', 'listen', 'roam']) {
            const walk = meeting({ who: 'blind', gap, off: 1 });
            const { blind } = walk.figures;
            Object.assign(blind, { mind, goal: placeOf(walk.me), left: 1 });
            let nearest = Infinity;
            let farthest = 0;
            for (let t = 0; t < 40; t += DT) {
                K.stepWalk(walk, look(walk), {}, DT);
                nearest = Math.min(nearest, flat(walk.me, blind));
                farthest = Math.max(farthest, flat(walk.me, blind));
            }
            expect(walk.phase).toBe('walking');
            // It comes as near as that, and no nearer.
            expect(nearest).toBeGreaterThan(0.65);
            // And it does go.
            expect([gap, mind, farthest > gap + 2]).toEqual([gap, mind, true]);
        }
    }, 40000);

    test('IT STOPS WHEN THEY DO, a step after, however far off it is (Steve, 2026-12-24: "I don\'t know how to make it stop chasing me")', () => {
        // It used to walk on to where the last step was: eight meters nearer
        // to somebody who was doing the right thing.
        for (const gap of [9, 7, 5, 3.5]) {
            const walk = open('blind', gap + 2);
            const { blind } = walk.figures;
            for (let t = 0; t < 10 && K.gapOf(walk, blind) > gap; t += DT) K.stepWalk(walk, { yaw: 0, pitch: 0 }, { forward: 1 }, DT);
            expect(blind.mind).toBe('hunt');
            const at = placeOf(blind);
            const events = run(walk, 1.5);
            expect(typesOf(events)).toContain('listen');
            expect(flat(at, blind)).toBeLessThan(W.blind.step * 2);
            expect(blind.look).toBe(1);
            // Another step brings it on again, and sooner than the first did.
            const on = run(walk, 1.2, { side: 1 }, { yaw: 0, pitch: 0 });
            expect(typesOf(on)).toContain('heard');
            expect(blind.mind).toBe('hunt');
            // And then it leaves, and is heard to.
            expect(typesOf(run(walk, W.blind.listens[1] + 1))).toContain('leaves');
            expect(blind.mind).toBe('roam');
            expect(walk.phase).toBe('walking');
        }
        expect(W.blind.turns[1]).toBeLessThan(W.blind.turns[0]);
    });

    test('NOBODY IS CAUGHT FOR STOPPING, however soon they lose their nerve, and whoever pays it no mind sometimes is', () => {
        /** To the fourth lantern, stopping when it is heard for `patience`
         *  seconds at the most, or never. */
        const caught = (patience, seeds) => seeds.filter((seed) => {
            const walk = K.createWalk(woods, C, { seed: (seed * 2654435761) % 2147483647, from: 3 });
            const { blind } = walk.figures;
            let [heard, stood] = [false, 0];
            for (let t = 0; t < 60 && walk.phase === 'walking' && walk.leg === 3; t += DT) {
                const ready = walk.lantern && walk.lantern.ready;
                if (blind.mind === 'roam') [heard, stood] = [false, 0];
                const still = heard && stood < patience;
                if (still) stood += DT;
                const events = K.stepWalk(walk, { yaw: toward(walk.me, walk.goal), pitch: 0 }, { forward: still || ready ? 0 : 1, act: ready }, DT);
                heard = heard || typesOf(events).includes('heard');
            }
            return walk.phase === 'caught';
        }).length;
        const seeds = Array.from({ length: 24 }, (_, i) => i + 1);
        expect(caught(Infinity, seeds)).toBe(0);
        expect(caught(4, seeds)).toBe(0);
        const heedless = caught(0, seeds);
        expect(heedless).toBeGreaterThan(3);
        expect(heedless).toBeLessThan(18);
    }, 40000);

    test('WHOEVER STANDS STILL FOR IT IS RID OF IT, and can walk on (Steve, 2026-12-24: "it seems to catch me every time")', () => {
        // Walking straight at one, and stopping late, and later than that,
        // and then going on the very moment it turns away. The first step
        // of that used to bring it back.
        // (Dead ahead of them, and to either side of the way.)
        for (const stops of [6, 4, 2.6]) for (const [seed, off] of [[1, 0], [2, 0], [3, 0], [1, 0.45], [2, 0.45], [3, -0.45], [4, -0.45]]) {
            const walk = open('blind', 9, seed);
            const { blind } = walk.figures;
            Object.assign(blind, { x: 500 + Math.sin(off) * 9, z: 500 - Math.cos(off) * 9 });
            let stopped = false;
            for (let t = 0; t < 25 && !(stopped && blind.mind === 'roam'); t += DT) {
                if (K.gapOf(walk, blind) < stops) stopped = true;
                // (One that has been walked past is behind them for good.)
                if (!stopped && Math.abs(toward(walk.me, blind)) > Math.PI / 2) break;
                K.stepWalk(walk, { yaw: 0, pitch: 0 }, stopped ? {} : { forward: 1 }, DT);
            }
            expect([stops, seed, off, walk.phase]).toEqual([stops, seed, off, 'walking']);
            if (!stopped) continue;
            expect(blind.mind).toBe('roam');
            // (Its back is to them for a moment before they go on.)
            run(walk, 0.8, {}, { yaw: 0, pitch: 0 });
            const after = run(walk, W.blind.sure[0] - 0.9, { forward: 1 }, { yaw: 0, pitch: 0 });
            expect([stops, seed, walk.phase]).toEqual([stops, seed, 'walking']);
            expect(typesOf(after)).not.toContain('heard');
            // AND IT IS NEVER WOKEN BESIDE THEM: if it hears them again, it is
            // from far enough off to be seen coming.
            for (let t = 0; t < W.blind.sure[1] - W.blind.sure[0] - 0.2; t += DT) {
                const heard = K.stepWalk(walk, { yaw: 0, pitch: 0 }, { forward: 1 }, DT).find((e) => e.type === 'heard');
                if (!heard) continue;
                expect(heard.gap).toBeGreaterThan(W.blind.wakes);
                break;
            }
        }
    });

    test('IT DOES NOT WAKE BESIDE THEM: gone off, and still near, it hears nothing for a good while longer', () => {
        const wakes = (gap, since) => {
            const walk = open('blind', gap);
            const { blind } = walk.figures;
            walk.time = 50;
            // (Keeping the same way off, so that only the time is different.)
            Object.assign(blind, { mind: 'roam', sure: walk.time - since, goal: { x: blind.x, z: blind.z - 40 } });
            return typesOf(run(walk, 0.8, { side: 1 }, { yaw: 0, pitch: 0 })).includes('heard');
        };
        const [soon, late] = W.blind.sure;
        const [near, far] = [W.blind.wakes - 4.6, W.blind.wakes + 0.3];
        expect([wakes(far, soon - 1.5), wakes(far, soon + 0.5)]).toEqual([false, true]);
        expect([wakes(near, soon + 0.5), wakes(near, late + 0.5)]).toEqual([false, true]);
    });

    /** On to the next lantern, by somebody who stops `react` seconds after
     *  they are told to (as the page tells them, by `reachesIn`), waits until
     *  it has turned away, and walks on. */
    function toldTo(react, { seed, from }) {
        const walk = K.createWalk(woods, C, { seed, from });
        walk.due = walk.due.filter(({ who }) => who === 'blind');
        const { blind } = walk.figures;
        const { me } = walk;
        let [yaw, told, still, gone, times] = [me.yaw, null, false, 0, 0];
        const gaps = [];
        for (let t = 0; t < 60 && walk.phase === 'walking' && walk.leg === from; t += DT) {
            if (!still && told === null && blind.mode === 'coming' && blind.mind === 'hunt' && K.reachesIn(walk) < W.blind.warn && me.pace > 0.3) {
                told = t;
                times += 1;
                gaps.push(K.gapOf(walk, blind));
            }
            if (told !== null && !still && t - told >= react) [still, gone, told] = [true, 0, null];
            if (still && blind.mind === 'roam') { gone += DT; still = gone < 0.5; }
            const ready = walk.lantern && walk.lantern.ready && flat(walk.goal, me) < 1.7;
            yaw += Math.max(-3.2 * DT, Math.min(3.2 * DT, wrap(toward(me, still ? blind : walk.goal) - yaw)));
            K.stepWalk(walk, { yaw, pitch: 0 }, still ? {} : ready ? { act: true } : { forward: 1 }, DT);
        }
        return { phase: walk.phase, times, gaps };
    }

    test('IT COMES BACK, and whoever stops when they are told to is never caught by it (Steve, 2026-12-25: "it just seems to walk in the distance")', () => {
        // One good stop was the end of it until the next lantern.
        const all = [0.5, 1, 1.5].flatMap((react) => [3, 4].flatMap((from) => Array.from({ length: 12 }, (_, i) => toldTo(react, { seed: i + 1, from }))));
        expect(all.filter(({ phase }) => phase === 'caught')).toEqual([]);
        expect(all.filter(({ times }) => times > 1).length).toBeGreaterThan(all.length * 0.6);
        // (And there is an end to it.)
        expect(Math.max(...all.map(({ times }) => times))).toBeLessThanOrEqual(4);
        // They are told late enough to have seen it come.
        const gaps = all.flatMap((one) => one.gaps).sort((a, b) => a - b);
        expect(gaps[gaps.length - 1]).toBeLessThan(8.2);
        expect(gaps[Math.floor(gaps.length / 2)]).toBeLessThan(7.2);
    }, 40000);

    test('how long there is depends on which way they are walking, and there is no hurry for whoever is walking away', () => {
        const walk = open('blind', 7);
        const said = (vz) => { Object.assign(walk.me, { vx: 0, vz }); return K.reachesIn(walk); };
        // (It is straight ahead, which is down z.)
        const [at, by, off] = [said(-W.me.pace), said(0), said(W.me.pace)];
        expect(at).toBeCloseTo(6 / (W.me.pace + W.blind.pace[0]), 5);
        expect(by).toBeCloseTo(6 / W.blind.pace[0], 5);
        expect(off).toBe(Infinity);
    });

    test('it stops out of reach, so one step too soon is not the last, unless it is into its arms', () => {
        expect(W.blind.stop).toBeGreaterThan(W.blind.touch + 0.3);
        for (const [way, end] of [[Math.PI, 'walking'], [0, 'caught']]) {
            const walk = open('blind', W.blind.stop);
            Object.assign(walk.figures.blind, { mind: 'listen', left: 3 });
            run(walk, 3, { forward: 1 }, { yaw: way, pitch: 0 });
            expect(walk.phase).toBe(end);
        }
    });

    test('ITS HEAD COMES ROUND BEFORE IT SETS OFF', () => {
        const walk = open('blind', 8);
        const { blind } = walk.figures;
        const at = placeOf(blind);
        for (let t = 0; t < 2 && blind.mind !== 'hunt'; t += DT) K.stepWalk(walk, { yaw: 0, pitch: 0 }, { side: 1 }, DT);
        expect(blind.mind).toBe('hunt');
        run(walk, W.blind.turns[0] * 0.8, { side: 1 }, { yaw: 0, pitch: 0 });
        expect(placeOf(blind)).toEqual(at);
        // Then it comes, and slower than anybody walks.
        run(walk, 1.5, { side: 1 }, { yaw: 0, pitch: 0 });
        expect(flat(blind, at)).toBeGreaterThan(1);
        expect(W.blind.pace[0]).toBeLessThan(W.me.pace * 0.9);
    });

    test('A LIGHT ON IT IS ANSWERED, and changes nothing (Steve, 2026-12-24: "doesn\'t stop when the light is shined on it")', () => {
        const walk = meeting({ who: 'blind', gap: 6 });
        const found = run(walk, 1).filter((e) => e.type === 'found');
        expect(found).toEqual([expect.objectContaining({ who: 'blind', first: true })]);
    });

    test('light is nothing to it, on or off', () => {
        const [lit, dark] = [true, false].map((torch) => {
            const walk = meeting({ who: 'blind', gap: 6 });
            const { blind } = walk.figures;
            for (let t = 0; t < 6; t += DT) {
                if (!torch) walk.falter.left = 1;
                K.stepWalk(walk, look(walk), { side: t < 1 ? 1 : 0 }, DT);
            }
            return placeOf(blind);
        });
        expect(lit).toEqual(dark);
    });

    test('and it does not hear one far off', () => {
        const walk = meeting({ who: 'blind', gap: W.blind.hears + 3, off: 2 });
        expect(typesOf(run(walk, 0.7, { side: 1 }))).not.toContain('heard');
    });
});

describe('GETTING AWAY (Steve, 2026-12-24: "it\'s too fast to get away from")', () => {
    test.each(['smile', 'blind'])('whoever turns round and walks gets away from the %s, from however near', (who) => {
        for (const gap of [2, 5, 9]) {
            const walk = open(who, gap);
            run(walk, 25, { forward: 1 }, { yaw: Math.PI, pitch: 0 });
            expect(walk.phase).toBe('walking');
            expect(K.gapOf(walk, walk.figures[who])).toBeGreaterThan(gap);
        }
    });

    test.each(['smile', 'blind'])('and whoever backs off with a light on the %s does not, but has a while to think again', (who) => {
        const walk = open(who, 6);
        let t = 0;
        for (; t < 40 && walk.phase === 'walking'; t += DT) K.stepWalk(walk, { yaw: 0, pitch: 0 }, { forward: -1 }, DT);
        expect(walk.by).toBe(who);
        expect(t).toBeGreaterThan(8);
    });

    test('STOPPING COUNTS AT ONCE: the step before it does not', () => {
        const walk = open('blind', 5);
        for (let t = 0; t < 12 && K.gapOf(walk, walk.figures.blind) > 1.5; t += DT) K.stepWalk(walk, { yaw: 0, pitch: 0 }, { forward: 0.6 }, DT);
        expect(walk.phase).toBe('walking');
        run(walk, 8);
        expect(walk.phase).toBe('walking');
    });

    test('she is the one there is no walking away from: turn round', () => {
        const walk = open('her', 6);
        run(walk, 40, { forward: 1 }, { yaw: Math.PI, pitch: 0 });
        expect(walk.by).toBe('her');
    });
});

describe('who is out there, and when', () => {
    test('EACH IS MET ALONE FIRST, there are never more than two, and the way home is its own', () => {
        const met = new Set();
        const pairs = [];
        for (const { figures } of W.legs.slice(0, -1)) {
            const names = figures.map(({ who }) => who);
            expect(names.length).toBeLessThanOrEqual(2);
            if (names.length === 1) met.add(names[0]);
            else {
                for (const who of names) expect(met.has(who)).toBe(true);
                pairs.push([...names].sort().join());
            }
        }
        expect(pairs.sort()).toEqual(['blind,her', 'her,smile']);
        // (All three, and the rules of it are in homeward.js.)
        expect(W.legs[W.legs.length - 1].figures).toEqual([]);
        expect(W.legs).toHaveLength(W.lantern.places.length + 1);
    });

    test('nobody is seen to arrive, and nobody arrives near', () => {
        let out = 0;
        // (She has ways of coming that are not this: her hand, and the
        // lightning, which is how she is on the fifth of them.)
        for (let from = 0; from < 6; from++) for (const seed of [1, 2, 3]) {
            const walk = K.createWalk(woods, C, { seed, from });
            for (let t = 0; t < 14 && walk.phase === 'walking'; t += DT) {
                const yaw = toward(walk.me, walk.goal);
                for (const event of K.stepWalk(walk, { yaw, pitch: 0 }, { forward: 1 }, DT)) {
                    if (event.type !== 'out') continue;
                    out += 1;
                    const figure = walk.figures[event.who];
                    expect(K.isLit(walk, figure)).toBe(false);
                    expect(flat(figure, walk.me)).toBeGreaterThan(7.5);
                    // Out of the beam, or behind a tree, OR IN THE FOG.
                    const seen = K.asideOf(walk, figure) < W.torch.angle && flat(figure, walk.me) < W.sees
                        && !blocked({ x: walk.me.x, y: W.eye, z: walk.me.z }, { x: figure.x, y: W.eye - 0.1, z: figure.z }, woods);
                    expect(seen).toBe(false);
                }
            }
        }
        expect(out).toBeGreaterThan(8);
    });

    test('nobody comes who cannot be drawn yet', () => {
        const walk = K.createWalk(woods, C, { seed: 1, from: 1, ready: () => false });
        for (let t = 0; t < 12; t += DT) K.stepWalk(walk, { yaw: toward(walk.me, walk.goal), pitch: 0 }, { forward: 1 }, DT);
        expect(K.nearestOf(walk)).toBe(Infinity);
        expect(walk.due).toHaveLength(W.legs[1].figures.length);
    });
});

describe('a lantern', () => {
    test('is lit by a hold, faced and near, and what is done of it is kept', () => {
        const walk = atLantern(0);
        const { yaw } = walk.me;
        const { lantern } = walk;
        run(walk, 1, { act: true });
        const part = lantern.progress;
        expect(part).toBeGreaterThan(0.2);
        run(walk, 0.5);
        expect(lantern.progress).toBe(part);
        // Turned away, a hold does nothing.
        run(walk, 0.5, { act: true }, { yaw: yaw + 2, pitch: 0 });
        expect(lantern.progress).toBe(part);
        expect(typesOf(run(walk, 4, { act: true }, { yaw, pitch: 0 }))).toContain('lit');
        expect(walk.leg).toBe(1);
        expect(walk.lantern).toBe(walk.lanterns[1]);
    });

    test('the next shows only when what this one shows is over, and there is only ever one to walk toward', () => {
        for (let from = 0; from < 4; from++) {
            const walk = atLantern(from);
            run(walk, W.lantern.seconds + 0.2, { act: true });
            expect(walk.leg).toBe(from + 1);
            expect(walk.lanterns.filter((one) => !one.lit && one.glow > 0)).toHaveLength(0);
            let shown = null;
            for (let t = 0; t < 40 && !shown; t += DT) {
                // (Round and round, as anybody would.)
                const events = K.stepWalk(walk, { yaw: walk.me.yaw + 0.05, pitch: 0 }, {}, DT);
                shown = events.find((e) => e.type === 'next') || null;
                if (shown) expect(walk.show).toBe(null);
            }
            expect(shown).not.toBe(null);
            expect(walk.lanterns.filter((one) => !one.lit && one.glow > 0)).toEqual([walk.lantern]);
        }
    });

    test('THE FIRST SHOWS HER, standing in its light behind them, and she goes only when it goes dark', () => {
        const walk = atLantern(0);
        K.stand(walk, walk.her, { x: walk.me.x - 7, z: walk.me.z + 5 }, 'coming');
        run(walk, 4.4, { act: true });
        expect(walk.lanterns[0].lit).toBe(true);
        expect(walk.her.mode).toBe('shown');
        expect(K.asideOf(walk, walk.her)).toBeGreaterThan(Math.PI * 0.6);
        run(walk, 1.5);
        const at = placeOf(walk.her);
        expect(K.isLit(walk)).toBe(true);
        const yaw = toward(walk.me, walk.her);
        run(walk, 2, {}, { yaw, pitch: 0 });
        expect(placeOf(walk.her)).toEqual(at);
        const types = typesOf(run(walk, 1.2, {}, { yaw: yaw + 2.5, pitch: 0 }));
        expect(types.indexOf('gutter')).toBeGreaterThanOrEqual(0);
        expect(types.indexOf('fled')).toBeGreaterThan(types.indexOf('gutter'));
    });

    test('AND WHOEVER WALKS ON FROM IT WITHOUT TURNING ROUND HAS HER AT THEIR BACK, and nobody else until she is gone', () => {
        // (She stood by the lantern for fourteen seconds, until 2026-12-25,
        // with nobody else let come: all the way to the second, and nothing.)
        for (const seed of [1, 2, 3]) {
            const walk = K.createWalk(woods, C, { seed, from: 0, storm: false, hand: false });
            const spot = walk.lanterns[0];
            const away = pointAt(toward(C.fire.at, spot), 1.2);
            Object.assign(walk.me, { x: spot.x - away.x, z: spot.z - away.z });
            walk.due = [];
            run(walk, 4.4, { act: true }, { yaw: toward(walk.me, spot), pitch: 0 });
            expect(walk).toMatchObject({ leg: 1, show: { what: 'her' } });
            const events = [];
            let came = null;
            for (let t = 0; t < 9 && !came; t += DT) {
                const now = K.stepWalk(walk, { yaw: toward(walk.me, walk.goal), pitch: 0 }, { forward: 1 }, DT);
                events.push(...now.map(({ type }) => type));
                if (walk.tail) came = { t, gap: flat(walk.her, walk.me) };
            }
            expect(came).not.toBe(null);
            expect(events).toContain('gutter');
            expect(walk).toMatchObject({ show: null, visit: true, her: { mode: 'coming' } });
            // Behind them, near, out of the lantern's light, and not on top of them.
            expect(K.asideOf(walk, walk.her)).toBeGreaterThan(Math.PI / 4);
            expect(came.gap).toBeGreaterThan(3.8);
            expect(came.gap).toBeLessThan(6.2);
            expect(flat(walk.her, spot)).toBeGreaterThan(W.lantern.circle);
            // THE SMILE WAITS ITS TURN.
            for (let t = 0; t < 4 && walk.phase === 'walking' && walk.tail; t += DT) {
                K.stepWalk(walk, { yaw: toward(walk.me, walk.goal), pitch: 0 }, { forward: 1 }, DT);
                if (K.isThere(walk.her)) expect(K.isThere(walk.figures.smile)).toBe(false);
            }
        }
    });

    test('THE SECOND SHOWS THE SMILE past it, where they are looking, and then nearer, and then not at all', () => {
        const walk = atLantern(1);
        run(walk, 4.4, { act: true });
        const { smile } = walk.figures;
        expect(smile.mode).toBe('shown');
        expect(K.asideOf(walk, smile)).toBeLessThan(45 * DEG);
        const first = flat(smile, walk.me);
        const events = run(walk, 2);
        const second = flat(smile, walk.me);
        expect(second).toBeLessThan(first - 0.8);
        // (And the flame was down when it moved.)
        expect(typesOf(events)).toContain('gutter');
        // It frightens, and nobody is caught by it.
        run(walk, 4);
        expect(smile.mode).toBe('away');
        expect(walk.phase).toBe('walking');
    });

    test('THE FOURTH SHOWS THE ONE WITH NO EYES going by, and a step makes it stop and turn its head', () => {
        const quiet = atLantern(3);
        run(quiet, 4.4, { act: true });
        const { blind } = quiet.figures;
        expect(blind.mode).toBe('shown');
        const at = placeOf(blind);
        expect(typesOf(run(quiet, 2))).not.toContain('listen');
        expect(flat(at, blind)).toBeGreaterThan(1);
        const loud = atLantern(3);
        run(loud, 4.4, { act: true });
        run(loud, 0.8);
        expect(typesOf(run(loud, 1, { side: 1 }))).toContain('listen');
        expect(loud.figures.blind.look).toBe(1);
        const still = placeOf(loud.figures.blind);
        run(loud, 0.2);
        expect(placeOf(loud.figures.blind)).toEqual(still);
        run(loud, 3);
        expect(loud.phase).toBe('walking');
    });

    test('AFTER THE FIFTH THEY ALL GO OUT, one at a time, the first of them first', () => {
        const walk = atLantern(4);
        const events = run(walk, W.lantern.seconds + W.dark.after + 0.5, { act: true });
        expect(walk.leg).toBe(5);
        expect(walk.lantern).toBe(null);
        expect(walk.goal).toBe(C.home);
        const levels = walk.lanterns.map((one) => one.level > 0.5);
        expect(levels).toEqual([false, true, true, true, true]);
        events.push(...run(walk, 5));
        expect(walk.lanterns.every((one) => one.level === 0)).toBe(true);
        expect(events.filter((e) => e.type === 'gutter').map((e) => e.count)).toEqual([1, 2, 3, 4, 5]);
        expect(walk.show).toBe(null);
    });
});

describe('going on from a lantern', () => {
    test('those lit are lit, they stand by the last with the next one showing, and nobody is there yet', () => {
        for (let from = 1; from < 5; from++) {
            const walk = K.createWalk(woods, C, { seed: 1, from });
            expect(walk.lanterns.map((one) => one.lit)).toEqual([0, 1, 2, 3, 4].map((i) => i < from));
            expect(flat(walk.me, walk.lanterns[from - 1])).toBeLessThan(2);
            expect(walk.lantern).toBe(walk.lanterns[from]);
            expect(walk.lantern.glow).toBe(1);
            expect(K.asideOf(walk, walk.lantern)).toBeLessThan(0.1);
            expect(K.nearestOf(walk)).toBe(Infinity);
        }
        // From the fifth it is dark, and there is the light in the doorway.
        const last = K.createWalk(woods, C, { seed: 1, from: 5 });
        expect(last.lantern).toBe(null);
        expect(K.asideOf(last, C.home)).toBeLessThan(0.1);
        // AND STAYS DARK. (They all came on again, once, a moment later.)
        for (let t = 0; t < 1; t += DT) {
            expect(last.lanterns.every((one) => one.level === 0)).toBe(true);
            K.stepWalk(last, look(last), {}, DT);
        }
    });
});

describe('home', () => {
    const home = () => {
        const walk = K.createWalk(woods, C, { seed: 1, from: 5 });
        walk.due = [];
        const yaw = Math.PI;
        Object.assign(walk.me, { x: 0, z: C.home.z - 3, yaw });
        const events = run(walk, 4, { forward: 1 });
        return { walk, events };
    };

    test('is over the cabin\'s doorstep, and only with all five lit', () => {
        const { walk, events } = home();
        expect(walk.phase).toBe('home');
        expect(typesOf(events)).toContain('home');
        const early = K.createWalk(woods, C, { seed: 1 });
        early.due = [];
        run(early, 1);
        expect(isHome(early.me, woods.cabin)).toBe(true);
        expect(early.phase).toBe('walking');
    });
});

describe('a walk', () => {
    /** Somebody who does each thing right: the light kept off the smile, a
     *  stop for the one with no eyes, and a look behind for her. Or, not
     *  `careful`, somebody who walks to the light and nothing else. */
    function walked(seed, { from = 0, careful = true, until = 6 } = {}) {
        const walk = K.createWalk(woods, C, { seed, from });
        const { her, smile, blind } = walk.figures;
        const { me } = walk;
        let { yaw } = me;
        let [since, stuck, side, waiting, round] = [0, 0, 1, false, false];
        const said = [];
        const off = (want, most = Infinity) => {
            const gap = K.gapOf(walk, smile);
            if (smile.mode !== 'coming' || gap > 16) return want;
            const d = wrap(want - toward(me, smile));
            const need = 21 * DEG + Math.atan2(0.34, gap);
            return Math.abs(d) < need ? want + (d >= 0 ? 1 : -1) * Math.min(most, need - Math.abs(d)) : want;
        };
        for (let t = 0; t < 500 && walk.phase === 'walking' && walk.leg < until; t += DT) {
            since += DT;
            const to = toward(me, walk.goal);
            let want = to;
            const input = { forward: walk.show ? 0 : 1, side: 0, act: false };
            if (walk.lantern && walk.lantern.ready && flat(walk.goal, me) < 1.7) Object.assign(input, { forward: 0, act: true });
            if (careful) {
                const [near, gap] = [K.gapOf(walk, blind), K.gapOf(walk, her)];
                waiting = blind.mode === 'coming' && near < (waiting ? 8.5 : 4.2);
                if (waiting) input.forward = 0;
                if (her.mode !== 'coming' && !(her.mode === 'waiting' && her.seen > 0)) round = false;
                else if (!round && (since > 5.5 || walk.events.some((e) => e.type === 'breath') || (waiting && gap < 7))) { round = true; since = 0; }
                if (round) {
                    want = off(toward(me, her), 14 * DEG);
                    Object.assign(input, { forward: !waiting && her.lit && gap < 6 ? -1 : 0, act: false });
                    if ((since > 1.2 && gap >= 6) || since > 7) { round = false; since = 0; }
                } else {
                    const shy = off(want);
                    const turn = wrap(want - shy);
                    input.side = Math.sin(turn) * (input.forward > 0 ? 1 : 0);
                    input.forward *= Math.cos(turn);
                    want = shy;
                    if (input.act && Math.abs(wrap(want - to)) > 26 * DEG) input.side = 0.6;
                }
            }
            yaw += Math.max(-3.2 * DT, Math.min(3.2 * DT, wrap(want - yaw)));
            if (input.forward > 0 && me.pace < 0.5) {
                stuck += DT;
                if (stuck > 0.6) input.side = side;
                if (stuck > 2.5) { side = -side; stuck = 0; }
            } else stuck = Math.max(0, stuck - DT);
            said.push(...K.stepWalk(walk, { yaw, pitch: 0 }, input, DT).map((e) => `${e.who || ''} ${e.type}`.trim()));
        }
        return { walk, said };
    }

    test.each([0, 1, 2, 3, 4, 5])('somebody careful can go on from %i lit', (from) => {
        const done = [1, 2, 3, 4].some((seed) => {
            const { walk } = walked(seed, { from, until: from + 1 });
            return from === 5 ? walk.phase === 'home' : walk.leg === from + 1;
        });
        expect(done).toBe(true);
    }, 60000);

    test('and somebody who only walks to the light does not get home', () => {
        const ended = Array.from({ length: 8 }, (_, i) => walked(((i + 1) * 2654435761) % 2147483647, { careful: false }).walk);
        expect(ended.filter((walk) => walk.phase === 'caught').length).toBeGreaterThanOrEqual(7);
    }, 60000);

    test('the same seed is the same walk', () => {
        const [one, two] = [walked(2, { until: 2 }), walked(2, { until: 2 })];
        expect(one.said).toEqual(two.said);
        expect(one.said.length).toBeGreaterThan(50);
    }, 60000);
});

describe('what is heard', () => {
    test('EACH OF THEM HAS A VOICE OF ITS OWN, three ways, and never the same one twice running (Steve, 2026-12-24)', () => {
        const voices = { ...NIGHTMARE_CONFIG.sound.voices, ...V.VOICES };
        const all = Object.values(V.OWN).flatMap((own) => own.found);
        expect(new Set(all).size).toBe(9);
        for (const [who, own] of Object.entries(V.OWN)) {
            for (const list of Object.values(own)) for (const voice of list) expect(`${who} ${voice} ${typeof voices[voice]}`).toBe(`${who} ${voice} object`);
            // Close, there are loud ones, and they are nobody else's. (The old
            // shriek was every other one, whoever it was: Steve, 2026-12-25.
            // It is in none of it now, nor is the one for being caught.)
            for (const list of Object.values(own)) for (const old of ['sting', 'shriek']) expect(list).not.toContain(old);
            for (const [other, theirs] of Object.entries(V.OWN)) if (other !== who) expect(own.close.filter((one) => theirs.close.includes(one))).toEqual([]);
            for (const voice of [...own.close, ...own.face]) expect(voices[voice].loud).toBe(true);
            for (const voice of [...own.found, ...own.held]) expect(voices[voice].loud).toBeFalsy();
        }
        let n = 0;
        // (Dice that come up the same several times over, which is when it
        // matters.)
        const pick = V.createPick(() => (n++ * 0.07) % 1);
        const heard = Array.from({ length: 60 }, () => pick(V.OWN.her.found));
        expect(new Set(heard)).toEqual(new Set(V.OWN.her.found));
        expect(heard.some((one, i) => one === heard[i - 1])).toBe(false);
        expect(pick(['only'])).toBe('only');
        expect(pick(['only'])).toBe('only');
    });

    test('NOTHING OF HERS IS HEARD AGAIN UNTIL THE REST OF IT HAS BEEN (2026-12-25), and not straight after in another list either', () => {
        // She is nine in ten of what a light finds close.
        expect(V.OWN.her.close.length).toBeGreaterThanOrEqual(4);
        for (const seed of [1, 2, 3, 4, 5]) {
            const pick = V.createPick(seeded(seed * 101));
            const { close, found, held } = V.OWN.her;
            const heard = Array.from({ length: close.length * 6 }, () => pick(close));
            for (let i = 0; i < heard.length; i += close.length) expect([...heard.slice(i, i + close.length)].sort()).toEqual([...close].sort());
            expect(heard.some((one, i) => one === heard[i - 1])).toBe(false);
            const both = Array.from({ length: 60 }, (_, i) => pick(i % 2 ? found : held));
            expect(both.some((one, i) => one === both[i - 1])).toBe(false);
        }
    });

    test('WHAT A LIGHT IS ANSWERED WITH: a loud one close, one at a time however the light is waved about, and only a quiet one far off', () => {
        const never = () => ({ her: -Infinity, smile: -Infinity, blind: -Infinity });
        const voices = { ...NIGHTMARE_CONFIG.sound.voices, ...V.VOICES };
        const loudOf = ({ said }) => said.filter(({ voice }) => voices[voice].loud).map(({ voice }) => voice);
        const make = (seed) => { const rng = seeded(seed * 101); return V.createAnswer(V.createPick(rng), never(), rng); };
        for (let seed = 1; seed <= 20; seed++) for (const who of ['smile', 'blind']) {
            const answer = make(seed);
            const own = V.OWN[who].close;
            // Ten finds of one, four seconds apart.
            const walked = Array.from({ length: 10 }, (_, i) => loudOf(answer(who, 2, i * 4))).flat();
            expect(walked).toHaveLength(10);
            expect(new Set(walked.slice(0, own.length)).size).toBe(own.length);
            // (There is a quiet one between any two of them.)
            expect(walked.some((one, i) => one === walked[i - 1])).toBe(false);
        }
        // Waved over it five times a second for two seconds.
        let answer = make(5);
        const waved = Array.from({ length: 10 }, (_, i) => loudOf(answer('smile', 2, i * 0.2))).flat();
        expect(waved).toHaveLength(1);
        expect(loudOf(answer('smile', 2, 2.1))).toHaveLength(1);
        // Far off, she only says so.
        answer = make(5);
        const far = answer('her', 9, 0);
        expect(far.said).toHaveLength(1);
        expect(loudOf(far)).toEqual([]);
        expect(far.still).toBe(false);
        expect(answer('her', 9, 1)).toEqual({ said: [], still: false });
        expect(answer('her', 9, 2).said).toHaveLength(1);
    });

    test('FOUND CLOSE, SHE SCREAMS (Steve, 2026-12-25: "it doesn\'t feel as scary as a few iterations ago"): all but twice in a walk, and never in the first few', () => {
        // She said nothing three times in four, for one day.
        const never = () => ({ her: -Infinity, smile: -Infinity, blind: -Infinity });
        const { first, apart, most } = V.ANSWER.hushes;
        const begins = new Set();
        for (let seed = 1; seed <= 20; seed++) {
            const rng = seeded(seed * 101);
            const answer = V.createAnswer(V.createPick(rng), never(), rng);
            const walkOf = (may) => Array.from({ length: 50 }, (_, i) => answer('her', 2, i * 4, may));
            const one = walkOf(true);
            const at = one.flatMap(({ still }, i) => (still ? [i] : []));
            expect(at).toHaveLength(most);
            expect(at[0]).toBeGreaterThanOrEqual(first[0]);
            expect(at[0]).toBeLessThanOrEqual(first[1]);
            expect(at[1] - at[0]).toBeGreaterThan(apart[0]);
            begins.add(at[0]);
            // Nothing at all is heard of a silence, and a scream of the rest.
            for (const { said, still } of one) {
                expect(said.length > 0).toBe(!still);
                if (!still) expect(V.OWN.her.close).toContain(said[0].voice);
            }
        }
        expect(begins.size).toBeGreaterThan(2);
        expect(most).toBeLessThanOrEqual(2);
    });

    test('there is no silence unless there can be an end to it, and there are more in another walk', () => {
        const rng = seeded(303);
        const answer = V.createAnswer(V.createPick(rng), { her: -Infinity, smile: -Infinity, blind: -Infinity }, rng);
        const stills = (from, may) => Array.from({ length: 50 }, (_, i) => answer('her', 2, from + i * 4, may)).filter(({ still }) => still).length;
        // (The light is not going to fail: nothing would come of it.)
        expect(stills(0, false)).toBe(0);
        expect(stills(1000, true)).toBe(2);
        expect(stills(2000, true)).toBe(0);
        answer.anew();
        expect(stills(3000, true)).toBe(2);
        // What it is owed is one of hers, and is the loud one for a while.
        expect(V.OWN.her.close).toContain(answer.scream(5000));
        expect(answer('her', 2, 5001, true).said).toEqual([]);
    });

    test('the fire is where it is from the visitor, however they are listening, and is only moved when it has moved', async () => {
        const { installFakeAudio } = await import('./helpers/fake-audio.mjs');
        const { createAudio } = await import('../www/nightmare/js/audio.js');
        const win = {};
        const record = installFakeAudio(win);
        const make = (mode) => {
            const audio = createAudio(C.sound, { ear: { x: 0, y: 1.6, z: 0 }, fire: [0, 0.35, -1.8], win: () => win, nav: () => null });
            audio.setMode(mode);
            audio.listen(0, 0);
            return audio;
        };
        const placed = make('headphones');
        const panner = record.nodes.filter((node) => node.positionX).pop();
        expect(panner.positionZ.value).toBeCloseTo(-1.8, 6);
        expect(placed.moveFire([0, 0.35, 12])).toBe(true);
        expect(panner.positionZ.value).toBeCloseTo(12, 6);
        expect(placed.moveFire([0, 0.35, 12.01])).toBe(false);
        placed.dispose();
        const plain = make('speakers');
        expect(plain.moveFire([9, 0.35, 0])).toBe(true);
        expect(plain.state().fire).toBe('stereo');
        plain.dispose();
    });

    test('the high note is more of it the nearer they are, and little while each is doing nothing', () => {
        const dread = (who, gap, more = {}) => {
            const walk = meeting({ who, gap: 9, off: Math.PI });
            Object.assign(walk.figures[who], { x: walk.me.x + gap, z: walk.me.z }, more);
            return K.dreadOf(walk);
        };
        expect(dread('her', 2)).toBeGreaterThan(dread('her', 9));
        expect(dread('her', 2)).toBeGreaterThan(0.9);
        expect(dread('her', 2, { lit: true })).toBeLessThan(0.4);
        expect(dread('her', 2, { mode: 'waiting' })).toBe(0);
        expect(dread('smile', 3, { lit: true, heat: 1 })).toBeGreaterThan(0.9);
        expect(dread('smile', 3)).toBeLessThan(0.4);
        expect(dread('blind', 1.5, { mind: 'hunt' })).toBeGreaterThan(0.9);
        expect(dread('blind', 1.5, { mind: 'roam' })).toBeLessThan(0.6);
    });
});
