// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The way home (homeward.js, 2026-12-25), from the fifth lantern to the last
 * of the game. Steve: "getting back to the camp fire after lighting the fifth
 * lantern seemed way too easy and wasn't really scary at all", and then
 * (2026-12-26) "the camp fire itself doesn't really feel like a safe space at
 * the end". It is a run for the door of a cabin.
 *
 * NOBODY EVER CAME, for whoever walked straight home, and no test said so:
 * they all began at the fifth lantern already lit, where it did work. So
 * EVERY WALK HERE LIGHTS THE FIFTH LANTERN FIRST, as a visitor does.
 *
 * What is held is that every part of it happens to everybody, that doing the
 * right thing is always enough, and that doing the wrong one is not. Whether
 * it frightens is for somebody walking it.
 */
const { NIGHTMARE_CONFIG } = await import('../www/nightmare/js/config.js');
const K = await import('../www/nightmare/js/walk.js');
const { buildWoods, standable, blocked } = await import('../www/nightmare/js/woods.js');
const { cabinBlocks, inCabin, isHome, isRoomIn } = await import('../www/nightmare/js/cabin.js');

const C = K.walkRules(NIGHTMARE_CONFIG);
const W = K.WALK;
const L = W.last;
const E = W.end;
const woods = buildWoods(C.woods, C.camp);
const { cabin } = woods;
const door = C.home;
const DT = 1 / 30;
const DEG = Math.PI / 180;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const toward = (a, b) => Math.atan2(b.x - a.x, -(b.z - a.z));
const partOf = (walk) => walk.last.part;

/** Somebody with the fifth lantern just lit, by a hold like any other. */
function fifth(seed = 1, options = {}) {
    const walk = K.createWalk(woods, C, { seed, from: 4, ...options });
    walk.due = [];
    for (let t = 0; t < 40 && walk.leg < 5; t += DT) {
        K.stepWalk(walk, { yaw: toward(walk.me, walk.goal), pitch: 0 }, flat(walk.me, walk.goal) < 1.6 ? { act: true } : { forward: 1 }, DT);
    }
    expect(walk.leg).toBe(5);
    return walk;
}

/** Where to look, to go straight in at the door. */
const line = (walk) => toward(walk.me, walk.me.z > 0.3 ? { x: 0, z: 4 } : door);
const straight = (walk) => ({ yaw: line(walk), input: { forward: 1 } });
const running = (walk, after = 0) => partOf(walk) === 'run' && walk.last.time > after;

/** The way home, by somebody. `go(walk)` is what they do, as in the tests of
 *  the opening. Returns every event with its moment, what each step was like
 *  in `look`, and how it ended. */
function goHome(go = straight, { seed = 1, walk = fifth(seed), seconds = 60, look = () => {} } = {}) {
    let { yaw } = walk.me;
    const events = [];
    let t = 0;
    for (; t < seconds && walk.phase === 'walking'; t += DT) {
        const does = go(walk, events);
        if (does.yaw !== undefined) yaw += Math.max(-3.5 * DT, Math.min(3.5 * DT, wrap(does.yaw - yaw)));
        const before = Object.fromEntries(Object.values(walk.figures).map((one) => [one.who, { mode: one.mode, x: one.x, z: one.z }]));
        const now = K.stepWalk(walk, { yaw, pitch: 0 }, does.input || {}, DT);
        for (const event of now) events.push({ ...event, t });
        look(walk, now, before);
    }
    const first = (type) => events.find((e) => e.type === type) || {};
    return { walk, events, first, t, yaw, types: events.map((e) => e.type) };
}

/** Who gets home, of so many, doing as `go` does. */
const homes = (go, seeds = [1, 2, 3, 4, 5, 6]) => seeds.filter((seed) => goHome(go, { seed }).walk.phase === 'home').length;

describe('the way home', () => {
    test('EVERY PART OF IT HAPPENS TO SOMEBODY WHO GOES STRAIGHT FOR THE DOOR, whoever they are', () => {
        for (let seed = 1; seed <= 6; seed++) {
            const { walk, first, types } = goHome(straight, { seed });
            expect(walk.phase).toBe('home');
            // The lanterns, her breath, the light, and the run.
            expect(types.filter((type) => type === 'gutter')).toHaveLength(5);
            const order = [first('gutter').t, first('breath').t, first('dead').t, first('home').t];
            expect(order).toEqual([...order].sort((a, b) => a - b));
            expect(first('breath')).toMatchObject({ who: 'her' });
            expect(first('breath').gap).toBeLessThan(W.her.near);
            // There is no stretch of nothing in it.
            expect(first('breath').t).toBeLessThan(5);
            expect(first('dead').t - first('breath').t).toBeLessThan(7);
        }
    });

    test('SHE IS THERE AS THE FIFTH GOES OUT, at their back whichever way they face, and never seen to arrive', () => {
        for (const turn of [0, Math.PI, 1.5]) {
            const walk = fifth(2);
            const face = walk.me.yaw + turn;
            let came = null;
            goHome(() => ({ yaw: face }), {
                walk, seconds: 8,
                look: (now, events, before) => {
                    if (came || !K.isThere(now.her)) return;
                    came = { from: before.her.mode, aside: K.asideOf(now, now.her), dark: now.lanterns.every((one) => one.level < 0.05), gap: K.gapOf(now) };
                }
            });
            expect(came).toMatchObject({ from: 'away', dark: true });
            expect(came.aside).toBeGreaterThan(110 * DEG);
            expect(came.gap).toBeLessThan(3.4);
        }
    });

    test('whoever turns at the breath has her in their light, and it fails, and she is gone, and there is still time', () => {
        for (const seed of [1, 2, 3]) {
            let heard = false;
            const { walk, first, events } = goHome((now, said) => {
                heard = heard || said.some((e) => e.type === 'breath');
                return heard && partOf(now) === 'behind' && K.isThere(now.her) ? { yaw: toward(now.me, now.her) } : straight(now);
            }, { seed });
            expect(walk.phase).toBe('home');
            expect(first('found')).toMatchObject({ who: 'her' });
            expect(events.find((e) => e.type === 'relit' && e.t > first('found').t).gone).toBe(true);
            expect(partOf(walk)).toBe('run');
        }
    });

    test('and whoever only stands there is hers, before there is any running', () => {
        const { walk } = goHome(() => ({}));
        expect(walk).toMatchObject({ phase: 'caught', by: 'her' });
        expect(K.isRun(walk)).toBe(false);
    });

    test('THEN THE FLASHLIGHT DIES FOR GOOD, A LONG WAY FROM THE DOOR (Steve: "a little earlier during the run back"), WITH HER AT THEIR BACK AND ONE ON EACH SIDE OF THE WAY', () => {
        for (const seed of [1, 2, 3]) {
            let left = null;
            const { walk, first } = goHome(straight, {
                seed,
                look: (now, events) => {
                    if (events.some((e) => e.type === 'dead')) {
                        left = flat(now.me, door);
                        const back = toward(door, now.me);
                        const { her, smile, blind } = now.figures;
                        for (const one of [her, smile, blind]) {
                            expect(one.mode).toBe('running');
                            expect(K.gapOf(now, one)).toBeGreaterThan(4.5);
                        }
                        // On the far side of them from the cabin.
                        expect(Math.cos(toward(now.me, her) - back)).toBeGreaterThan(0.3);
                        // And between them and the cabin, to one side and the other.
                        const sides = [smile, blind].map((one) => wrap(toward(now.me, one) - back - Math.PI));
                        for (const side of sides) {
                            expect(Math.abs(side)).toBeGreaterThan(0.15);
                            expect(Math.abs(side)).toBeLessThan(0.8);
                        }
                        expect(sides[0] * sides[1]).toBeLessThan(0);
                    }
                    if (partOf(now) === 'run' && now.phase === 'walking') expect(now.torch.on).toBe(false);
                }
            });
            // (It was twelve meters, to the fire.)
            expect(left).toBeGreaterThan(16);
            expect(left).toBeLessThan(L.dies + 0.5);
            expect(first('home').t - first('dead').t).toBeGreaterThan(4.5);
            expect(first('home').t - first('dead').t).toBeLessThan(7);
            expect(walk.phase).toBe('home');
        }
    });
});

describe('THEY SEE IT COMING (Steve, 2026-12-26: "the user sees the 2 side figures closing in as they race for the cabin door")', () => {
    /** The run as it is seen: where the two of them were at each moment of it,
     *  and at each stroke of lightning. */
    const seenBy = (seed, half) => {
        const [path, strokes] = [[], []];
        const walk = K.createWalk(woods, C, { seed, from: 5, trip: K.tripOf(seed) });
        let { yaw } = walk.me;
        for (let t = 0; t < 40 && walk.phase === 'walking'; t += DT) {
            yaw += Math.max(-3.5 * DT, Math.min(3.5 * DT, wrap(line(walk) - yaw)));
            const events = K.stepWalk(walk, { yaw, pitch: 0 }, { forward: 1, half }, DT);
            if (partOf(walk) !== 'run' || walk.phase !== 'walking') continue;
            const { me, figures: { smile, blind } } = walk;
            const two = [smile, blind].map((one) => ({
                gap: K.gapOf(walk, one), side: wrap(toward(me, one) - me.yaw), left: flat(me, door),
                clear: !blocked({ x: me.x, y: W.eye, z: me.z }, { x: one.x, y: 1, z: one.z }, woods), x: one.x, z: one.z
            }));
            path.push(two);
            if (events.some(({ type }) => type === 'stroke')) strokes.push(two);
        }
        return { walk, path, strokes };
    };

    test.each([['a wide picture', 0.8, 0.5], ['a phone held upright', 0.3, 0.21]])('in %s both are in it, one to the left and one to the right, until they go by', (name, half, share) => {
        const hands = new Set();
        for (let seed = 1; seed <= 6; seed++) {
            const { walk, path } = seenBy(seed, half);
            expect(walk.phase).toBe('home');
            const both = path.filter((two) => two.every(({ side }) => Math.abs(side) < half) && two[0].side * two[1].side < 0);
            expect(both.length / path.length).toBeGreaterThan(share);
            // At a distance, and then at their shoulders.
            expect(Math.min(...path[0].map(({ gap }) => gap))).toBeGreaterThan(6);
            expect(Math.max(...path.at(-1).map(({ gap }) => gap))).toBeLessThan(2);
            hands.add(Math.sign(path[0][0].side));
        }
        // (Not always the same one on the same side.)
        expect(hands.size).toBe(2);
    });

    test('THEY STAND, AND RUN ON AHEAD, AND COME BACK AT THEM, and are behind them with her as they get to the door', () => {
        for (let seed = 1; seed <= 6; seed++) {
            const parts = { smile: [], blind: [] };
            const walk = K.createWalk(woods, C, { seed, from: 5, trip: K.tripOf(seed) });
            let { yaw } = walk.me;
            let last = null;
            for (let t = 0; t < 40 && walk.phase === 'walking'; t += DT) {
                const was = { smile: { ...walk.figures.smile }, blind: { ...walk.figures.blind } };
                yaw += Math.max(-3.5 * DT, Math.min(3.5 * DT, wrap(line(walk) - yaw)));
                K.stepWalk(walk, { yaw, pitch: 0 }, { forward: 1, half: 0.8 }, DT);
                if (partOf(walk) !== 'run' || walk.phase !== 'walking') continue;
                for (const who of ['smile', 'blind']) {
                    const one = walk.figures[who];
                    const part = (walk.last.sides[who] || { part: 'follows' }).part;
                    if (parts[who].at(-1)?.part !== part) parts[who].push({ part, far: 0, nearer: 0, steps: 0, left: walk.last.left });
                    const now = parts[who].at(-1);
                    // How far it went, and how much of that was toward the visitor.
                    now.steps += 1;
                    if (was[who].mode !== 'running') continue;
                    now.far += flat(one, was[who]);
                    now.nearer += flat(was[who], walk.me) - flat(one, walk.me);
                }
                last = { gap: K.gapOf(walk), her: K.asideOf(walk, walk.her), two: ['smile', 'blind'].map((who) => K.asideOf(walk, walk.figures[who])) };
            }
            for (const who of ['smile', 'blind']) {
                expect(parts[who].map(({ part }) => part)).toEqual(['stands', 'leads', 'comes', 'follows']);
                const [stands, leads, comes] = parts[who];
                expect(stands.far).toBe(0);
                expect(stands.steps * DT).toBeGreaterThan(0.6);
                // Away from them, and then at them: a good way, both times.
                expect(leads.far).toBeGreaterThan(5);
                expect(leads.nearer).toBeLessThan(-3.5);
                expect(comes.nearer).toBeGreaterThan(1);
                expect(comes.nearer / comes.far).toBeGreaterThan(0.6);
                // (There is all of it still to run past them.)
                expect(comes.left).toBeGreaterThan(7);
            }
            for (const aside of [last.her, ...last.two]) expect(aside).toBeGreaterThan(100 * DEG);
        }
    });

    test('SHE IS HEARD RUNNING FROM THE FIRST OF IT, and every step that she takes', () => {
        for (let seed = 1; seed <= 4; seed++) {
            const { events, first, walk } = goHome(straight, { seed });
            const hers = events.filter((e) => e.type === 'step' && e.who === 'her' && e.t >= first('dead').t);
            expect(hers[0].t - first('dead').t).toBeLessThan(0.6);
            for (let i = 1; i < hers.length; i++) expect(hers[i].n).toBe(hers[i - 1].n + 1);
            expect(walk.phase).toBe('home');
        }
    });

    test('AND NOBODY IS CAUGHT BY ONE THAT HAS GONE BY THEM, who has done nothing but run', () => {
        for (const half of [0.8, 0.3]) for (let seed = 1; seed <= 6; seed++) {
            const { walk, path } = seenBy(seed, half);
            expect(walk.phase).toBe('home');
            expect(Math.min(...path.flat().map(({ gap }) => gap))).toBeGreaterThan(L.flank.room - 0.12);
        }
    });

    test.each([['a wide picture', 0.8], ['a phone held upright', 0.3]])('THE LIGHTNING IS NOT LEFT TO CHANCE: in %s it shows both of them twice, and the second time they are nearer', (name, half) => {
        for (let seed = 1; seed <= 6; seed++) {
            const { strokes } = seenBy(seed, half);
            expect(strokes).toHaveLength(2);
            for (const two of strokes) for (const one of two) {
                expect(Math.abs(one.side)).toBeLessThan(half);
                expect(one.clear).toBe(true);
            }
            expect(Math.max(...strokes[1].map(({ gap }) => gap))).toBeLessThan(Math.min(...strokes[0].map(({ gap }) => gap)) - 0.4);
            // (There is some of the way still to go.)
            expect(strokes[1][0].left).toBeGreaterThan(4);
        }
    });

    test('THEY ARE NEVER IN THE WAY, nor in the wall of the cabin: whoever goes straight for the door goes in between them', () => {
        const { half, front } = cabin;
        for (const wide of [0.8, 0.3]) for (let seed = 1; seed <= 6; seed++) {
            const { path } = seenBy(seed, wide);
            for (const two of path) for (const one of two) {
                expect(one.gap).toBeGreaterThan(W.her.touch + 0.1);
                if (Math.abs(one.x) < half) expect(one.z).toBeLessThan(front);
            }
        }
    });

    test('with no room to one side of them, that one is behind them with her, and the visitor is told so', () => {
        const walk = K.createWalk(woods, C, { seed: 1, from: 5, ready: (who) => who !== 'blind' });
        const { first } = goHome(straight, { walk });
        expect(first('dead').sides).toBe(1);
        expect(goHome(straight, { seed: 1 }).first('dead').sides).toBe(2);
    });
});

describe('THE RUN IS THE OTHER RULE: everything until now has taught them to stop, or to turn round', () => {
    test('whoever keeps running gets there, WITH SOMETHING A STEP BEHIND THEM', () => {
        for (let seed = 1; seed <= 6; seed++) {
            const gaps = [];
            const { walk } = goHome(straight, { seed, look: (now) => { if (running(now) && now.phase === 'walking') gaps.push(K.nearestOf(now)); } });
            expect(walk.phase).toBe('home');
            expect(gaps[0]).toBeGreaterThan(4.5);
            const last = gaps[gaps.length - 1];
            expect(last).toBeLessThan(1.8);
            expect(last).toBeGreaterThan(W.her.touch + 0.1);
        }
    });

    test.each([
        ['stops', () => ({ input: {} })],
        ['turns round to face them', (walk) => ({ yaw: toward(door, walk.me), input: {} })],
        ['backs away from them, toward the door', (walk) => ({ yaw: toward(door, walk.me), input: { forward: -1 } })],
        ['runs back at them', (walk) => ({ yaw: toward(door, walk.me), input: { forward: 1 } })]
    ])('whoever %s does not', (name, then) => {
        for (const seed of [1, 2, 3]) {
            const { walk, first } = goHome((now) => (running(now, 0.9) ? then(now) : straight(now)), { seed });
            expect(walk.phase).toBe('caught');
            expect(K.isRun(walk)).toBe(true);
            expect(first('caught').t - first('dead').t).toBeLessThan(4);
        }
    });

    test('ONLY WHOEVER GOES STRAIGHT FOR THE DOOR (Steve): not at a walk, not half round the woods, and not looking back for long', () => {
        const between = (now, from, to) => partOf(now) === 'run' && now.last.time > from && now.last.time < to;
        const off = (degrees) => (now) => ({ yaw: line(now) + (partOf(now) === 'run' && flat(now.me, door) > 5 ? degrees * DEG : 0), input: { forward: 1 } });
        const back = (seconds) => (now) => (between(now, 2, 2 + seconds) ? { yaw: line(now) + Math.PI, input: { forward: 1 } } : straight(now));
        expect(homes((now) => ({ yaw: line(now), input: { forward: 0.79 } }))).toBe(0);
        expect(homes(back(1.2))).toBe(0);
        expect(homes(off(45))).toBeLessThan(3);
        // (AND THIS IS ALL IT ASKS. A glance is not the end of anybody.)
        expect(homes(straight)).toBe(6);
        expect(homes(off(20))).toBe(6);
        expect(homes(back(0.5))).toBe(6);
    });

    test('A MOMENT\'S FRIGHT IS NOT THE END OF THEM, and nor is a step round a tree', () => {
        expect(homes((now) => (partOf(now) === 'run' && now.last.time < 1.1 ? { input: {} } : straight(now)))).toBe(6);
        expect(homes((now) => (running(now, 2) && now.last.time < 2.5 ? { yaw: line(now), input: { side: 1 } } : straight(now)))).toBe(6);
    });

    test('NOBODY IS CAUGHT FOR WHAT IS IN THEIR WAY: with a tree or the wall of the cabin before them, whoever goes on running for the door is as good as there', () => {
        const { lanterns } = K.createWalk(woods, C, { from: 5 });
        const out = toward(door, lanterns[4]);
        let tried = 0;
        for (let slip = -0.45; slip <= 0.46; slip += 0.09) {
            const walk = K.createWalk(woods, C, { seed: 1, from: 5 });
            Object.assign(walk.me, { x: door.x + Math.sin(out + slip) * 19, z: door.z - Math.cos(out + slip) * 19 });
            if (!standable(walk.me.x, walk.me.z, woods, 0.3)) continue;
            tried += 1;
            walk.last.part = 'behind';
            for (let t = 0; t < 14 && walk.phase === 'walking'; t += DT) K.stepWalk(walk, { yaw: line(walk), pitch: 0 }, { forward: 1 }, DT);
            expect(`${slip.toFixed(2)} ${walk.phase}`).toBe(`${slip.toFixed(2)} home`);
        }
        expect(tried).toBeGreaterThan(5);
    });

    test('and nor for being held up by it: it is where they are trying to go that counts', () => {
        const held = (forward) => {
            const walk = K.createWalk(woods, C, { seed: 1, from: 5 });
            Object.assign(walk.me, { x: door.x, z: door.z - 9 });
            walk.last.part = 'run';
            walk.last.left = 9;
            // Something as wide as a car, square in the way.
            walk.solids.push({ x: door.x, z: walk.me.z + 1.4, radius: 1 });
            K.stand(walk, walk.figures.blind, { x: door.x, z: walk.me.z - 4 }, 'running');
            for (let t = 0; t < 4 && walk.phase === 'walking'; t += DT) K.stepWalk(walk, { yaw: Math.PI, pitch: 0 }, { forward }, DT);
            expect(flat(walk.me, door)).toBeGreaterThan(8);
            return walk.phase;
        };
        expect(held(1)).toBe('walking');
        expect(held(0)).toBe('caught');
    });

    test('THE LIGHT FROM THE DOOR HOLDS NONE OF THEM BACK, and there is nowhere to stop short of it', () => {
        const near = new Set();
        for (const seed of [1, 2, 3, 4]) goHome(straight, { seed, look: (now) => {
            if (now.phase !== 'walking') return;
            for (const one of Object.values(now.figures)) if (one.mode === 'running' && flat(one, cabin.zone) < cabin.zone.radius) near.add(one.who);
        } });
        expect([...near].sort()).toEqual(['blind', 'her', 'smile']);
        for (const seed of [1, 2, 3]) expect(goHome((now) => (partOf(now) === 'run' && flat(now.me, door) < 2.5 ? {} : straight(now)), { seed }).walk.phase).toBe('caught');
    });

    test('nobody runs who cannot be drawn yet, and it is still the way home', () => {
        const { walk, first } = goHome(straight, { walk: fifth(1, { ready: (who) => who === 'smile' }) });
        expect(first('breath').t).toBe(undefined);
        expect(first('dead').t).toBeGreaterThan(0);
        expect(walk.phase).toBe('home');
    });

    test('there is nothing to dread like it', () => {
        goHome(straight, { look: (now) => { if (running(now) && now.phase === 'walking') expect(K.dreadOf(now)).toBe(1); } });
    });

    test('CAUGHT IN IT, THEY GO ON FROM THE FIFTH LANTERN, and all of it happens again', () => {
        const walk = K.createWalk(woods, C, { seed: 7, from: 5 });
        expect(partOf(walk)).toBe('dark');
        const { first, types } = goHome(straight, { walk });
        expect(walk.phase).toBe('home');
        for (const type of ['breath', 'dead']) expect(types).toContain(type);
        // With a moment to find their feet.
        expect(first('breath').t).toBeGreaterThan(0.8);
    });
});

describe('in the cabin', () => {
    /** Somebody home, and the rest of it. `turn(walk)` is where they look. */
    function inside(turn, { seconds = 30, seed = 1, options, each = () => {} } = {}) {
        const { walk, yaw: from } = goHome(straight, options ? { walk: fifth(seed, options) } : { seed });
        expect(walk.phase).toBe('home');
        let yaw = from;
        const events = [];
        for (let t = 0; t < seconds && !walk.over; t += DT) {
            const want = turn(walk, yaw);
            if (want !== undefined) yaw += Math.max(-3.5 * DT, Math.min(3.5 * DT, wrap(want - yaw)));
            // (Held down or not, there is nowhere for them to go.)
            for (const event of K.stepWalk(walk, { yaw, pitch: 0 }, { forward: 1 }, DT)) events.push({ ...event, t });
            // NOBODY IS CAUGHT HERE, whatever they do.
            expect(walk.phase).toBe('home');
            expect(isHome(walk.me, cabin)).toBe(true);
            each(walk, t, yaw);
        }
        const first = (type) => events.find((e) => e.type === type) || {};
        return { walk, events, first };
    }
    const looksBack = (walk) => (K.isThere(walk.figures.blind) ? toward(walk.me, walk.figures.blind) : toward(walk.me, { x: 0, z: -3 }));

    test('THERE ARE TWO OF THEM OUTSIDE OF THE DOOR, with room for another between, both to be seen through it, and the flashlight is back to count them by', () => {
        const { walk } = goHome(straight);
        const { her, smile, blind } = walk.figures;
        expect([her.mode, smile.mode, blind.mode]).toEqual(['watching', 'watching', 'away']);
        for (const one of [her, smile]) {
            expect(inCabin(one.x, one.z, cabin, 0.5)).toBe(false);
            expect(flat(one, door)).toBeLessThan(4);
            for (const side of [-0.15, 0, 0.15]) expect(cabinBlocks(E.stands, { x: one.x + side, z: one.z }, cabin)).toBe(false);
        }
        expect(flat(her, smile)).toBeGreaterThan(1.3);
        for (let t = 0; t < E.in + 0.2; t += DT) K.stepWalk(walk, { yaw: Math.PI, pitch: 0 }, {}, DT);
        // They are carried on into the room, and no further than the middle.
        expect(flat(walk.me, E.stands)).toBeLessThan(0.05);
        expect(walk.torch.on).toBe(true);
        expect(walk.watched).toBe(0);
        expect(walk.door).toBe(1);
    });

    test('THEY COUNT THEM, THE DOOR SHUTS BY ITSELF, IT IS QUIET, THE FIRE GOES OUT, AND IT BREATHES IN THE ROOM BEHIND THEM', () => {
        for (const seed of [1, 2, 3]) {
            let placed = null;
            let alone = 0;
            const fire = [];
            const { walk, first } = inside(looksBack, { seed, each: (now, t, yaw) => {
                const { her, smile, blind } = now.figures;
                fire.push({ t, left: now.fire, part: now.end.part, there: K.isThere(blind) });
                if (!K.isThere(blind) && !placed) {
                    // (Nobody in the room until then, and nobody left to be seen
                    // once it is shut.)
                    if (now.door === 0) { alone += DT; expect([her.mode, smile.mode]).toEqual(['away', 'away']); }
                    return;
                }
                if (!placed) placed = { aside: K.asideOf(now, blind), gap: K.gapOf(now, blind), at: { x: blind.x, z: blind.z }, yaw, door: now.door };
            } });
            const [watched, slam, fireout, breath, turned, over] = ['watched', 'slam', 'fireout', 'breath', 'turned', 'over'].map((type) => first(type).t);
            expect([watched, slam, fireout, breath, turned, over]).toEqual([watched, slam, fireout, breath, turned, over].sort((a, b) => a - b));
            // THE FIRE burns as it did until the door has been shut for a while
            // (they are safe), and is out before there is anybody to see by it.
            expect(fireout - slam).toBeGreaterThan(1);
            expect(fire.filter(({ part }) => part !== 'dark' && part !== 'back' && part !== 'face').every(({ left }) => left === 1)).toBe(true);
            expect(fire.filter(({ there }) => there).every(({ left }) => left === 0)).toBe(true);
            const dying = fire.filter(({ part, left }) => part === 'dark' && left > 0).map(({ left }) => left);
            expect(dying.length * DT).toBeGreaterThan(1);
            // (Down, and once or twice up a little, and never in a flash.)
            for (let i = 1; i < dying.length; i++) expect(dying[i] - dying[i - 1]).toBeLessThan(0.1);
            expect(breath - fireout).toBeGreaterThan(E.dies + 0.5);
            expect(slam - watched).toBeGreaterThan(E.counts);
            expect(alone).toBeGreaterThan(2.5);
            expect(alone).toBeLessThan(4.2);
            expect(first('breath')).toMatchObject({ who: 'blind' });
            // IN THE ROOM, with room to stand there, at their back and near.
            expect(placed.door).toBe(0);
            expect(isRoomIn(placed.at.x, placed.at.z, cabin, 0.25)).toBe(true);
            expect(placed.aside).toBeGreaterThan(120 * DEG);
            expect(placed.gap).toBeLessThan(2.6);
            expect(walk.over).toBe(true);
            expect(walk.torch.on).toBe(false);
            expect(K.stepWalk(walk, { yaw: 0, pitch: 0 }, {}, DT)).toEqual([]);
        }
    });

    test('THEY TURN AND IT COMES AT THEM, until its face is all there is (Steve: "could we zoom-in more on the figure\'s face at the end?")', () => {
        const went = [];
        const { walk, first } = inside(looksBack, { each: (now) => { if (now.end.part === 'face') went.push({ gap: K.gapOf(now, now.figures.blind), k: now.end.k }); } });
        for (let i = 1; i < went.length; i++) {
            expect(went[i].gap).toBeLessThanOrEqual(went[i - 1].gap + 1e-9);
            expect(went[i].k).toBeGreaterThanOrEqual(went[i - 1].k);
        }
        expect(went[went.length - 1].gap).toBeCloseTo(E.near, 2);
        // In less than half a second, and then it goes on coming, a very little.
        const there = went.findIndex(({ k }) => k >= 1);
        expect(there * DT).toBeLessThan(0.4);
        expect(went[went.length - 1].k).toBeGreaterThan(1.1);
        // Long enough to have been seen, and not to be looked at.
        expect(first('over').t - first('turned').t).toBeGreaterThan(0.8);
        expect(first('over').t - first('turned').t).toBeLessThan(1.5);
        expect(walk.figures.blind).toMatchObject({ mode: 'watching', look: 2, lit: true });
    });

    test('and whoever never looks round is not kept there: it shuts, it breathes, at their back whichever way that is, and it is over', () => {
        let aside = 0;
        const { first, events } = inside(() => undefined, { each: (now) => { if (K.isThere(now.figures.blind)) aside = Math.max(aside, K.asideOf(now, now.figures.blind)); } });
        expect(events.map((e) => e.type)).not.toContain('turned');
        expect(aside).toBeGreaterThan(120 * DEG);
        expect(first('slam').t).toBeGreaterThan(4);
        expect(first('breath').t).toBeGreaterThan(first('slam').t);
        expect(first('over').t).toBeLessThan(E.in + E.waits + E.shut + E.quiet + E.dies + E.black + E.most + 1);
    });

    test('with nobody made yet to be there, it is over all the same', () => {
        const { first } = inside(looksBack, { options: { ready: () => false } });
        expect(first('breath').t).toBe(undefined);
        expect(first('slam').t).toBeGreaterThan(0);
        expect(first('over').t).toBeLessThan(E.in + E.waits + E.shut + E.quiet + E.dies + E.black + 1);
    });
});
