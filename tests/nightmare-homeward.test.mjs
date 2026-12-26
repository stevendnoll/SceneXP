// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The way home (homeward.js, 2026-12-25), from the fifth lantern to the last
 * of the game. Steve: "getting back to the camp fire after lighting the fifth
 * lantern seemed way too easy and wasn't really scary at all".
 *
 * NOBODY EVER CAME, for whoever walked straight to the fire, and no test said
 * so: they all began at the fifth lantern already lit, where it did work. So
 * EVERY WALK HERE LIGHTS THE FIFTH LANTERN FIRST, as a visitor does.
 *
 * What is held is that every part of it happens to everybody, that doing the
 * right thing is always enough, and that doing the wrong one is not. Whether
 * it frightens is for somebody walking it.
 */
const { NIGHTMARE_CONFIG } = await import('../www/nightmare/js/config.js');
const K = await import('../www/nightmare/js/walk.js');
const { buildWoods, standable, blocked } = await import('../www/nightmare/js/woods.js');
const { circleOf } = await import('../www/nightmare/js/light.js');

const C = K.walkRules(NIGHTMARE_CONFIG);
const W = K.WALK;
const L = W.last;
const woods = buildWoods(C.woods, C.camp);
const fire = C.fire.at;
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

/** To the fire, and round the smile with the light off it. */
function round(walk) {
    const to = toward(walk.me, fire);
    const { smile } = walk.figures;
    if (smile.mode !== 'coming') return { yaw: to, input: { forward: 1 } };
    const off = wrap(to - toward(walk.me, smile));
    const need = 21 * DEG + Math.atan2(0.4, K.gapOf(walk, smile));
    const yaw = Math.abs(off) < need ? to + (off >= 0 ? 1 : -1) * (need - Math.abs(off)) : to;
    return { yaw, input: { forward: Math.cos(to - yaw), side: Math.sin(to - yaw) } };
}
const running = (walk, after = 0) => partOf(walk) === 'run' && walk.last.time > after;

/** The way home, by somebody. `go(walk)` is what they do, as in the tests of
 *  the opening. Returns every event with its moment, what each step was like
 *  in `look`, and how it ended. */
function goHome(go = round, { seed = 1, walk = fifth(seed), seconds = 60, look = () => {} } = {}) {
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

describe('the way home', () => {
    test('EVERY PART OF IT HAPPENS TO SOMEBODY WHO WALKS STRAIGHT TO THE FIRE, whoever they are', () => {
        for (let seed = 1; seed <= 6; seed++) {
            const { walk, first, types } = goHome(round, { seed });
            expect(walk.phase).toBe('home');
            // The lanterns, her breath, the light, the fire, and the run.
            expect(types.filter((type) => type === 'gutter')).toHaveLength(5);
            const order = [first('gutter').t, first('breath').t, first('falter').t, first('dead').t, first('home').t];
            expect(order).toEqual([...order].sort((a, b) => a - b));
            expect(first('breath')).toMatchObject({ who: 'her' });
            expect(first('breath').gap).toBeLessThan(W.her.near);
            // And it is most of it: there is no stretch of nothing.
            expect(first('breath').t).toBeLessThan(5);
            expect(first('dead').t - first('falter').t).toBeLessThan(7);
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

    test('whoever turns at the breath has her in their light, and it fails, and she is gone', () => {
        for (const seed of [1, 2, 3]) {
            let heard = false;
            const { walk, first, events } = goHome((now, said) => {
                heard = heard || said.some((e) => e.type === 'breath');
                return heard && partOf(now) === 'behind' && K.isThere(now.her) ? { yaw: toward(now.me, now.her) } : round(now);
            }, { seed });
            expect(walk.phase).toBe('home');
            expect(first('found')).toMatchObject({ who: 'her' });
            const back = events.find((e) => e.type === 'relit' && e.t > first('found').t);
            expect(back.gone).toBe(true);
            // And when they turn round again, the fire has something before it.
            expect(partOf(walk)).toBe('run');
        }
    });

    test('WHOEVER WALKS ON FROM HER, AND NOT FAST ENOUGH, IS WARNED AGAIN before she has them, with time to turn', () => {
        let warned = 0;
        for (const share of [0.62, 0.66, 0.7, 0.74]) {
            const slow = (now) => { const { yaw, input } = round(now); return { yaw, input: { forward: (input.forward || 0) * share, side: (input.side || 0) * share } }; };
            const { walk, events, first } = goHome(slow);
            // (Slower than this and it is the first breath that was hers.)
            if (walk.phase !== 'caught' || partOf(walk) !== 'blocked') continue;
            warned += 1;
            expect(walk.by).toBe('her');
            const breaths = events.filter((e) => e.type === 'breath');
            expect(breaths.length).toBeGreaterThan(1);
            expect(first('caught').t - breaths[breaths.length - 1].t).toBeGreaterThan(1.2);
            // And to turn at that one is enough.
            const turned = goHome((now, said) => {
                if (said.filter((e) => e.type === 'breath').length < 2) return slow(now);
                return K.isThere(now.her) && !K.isRun(now) ? { yaw: toward(now.me, now.her) } : round(now);
            });
            expect(turned.walk.phase).toBe('home');
        }
        expect(warned).toBeGreaterThan(0);
    });

    test('and whoever only stands there is hers', () => {
        const { walk } = goHome(() => ({}));
        expect(walk).toMatchObject({ phase: 'caught', by: 'her' });
        expect(K.isRun(walk)).toBe(false);
    });

    test('SOMETHING IS STANDING IN FRONT OF THE FIRE: on the line to it, come in the dark, with nothing else between', () => {
        const straight = (now) => ({ yaw: toward(now.me, fire), input: { forward: 1 } });
        const turnsBack = (now, said) => (said.some((e) => e.type === 'breath') && partOf(now) === 'behind' && K.isThere(now.her) ? { yaw: toward(now.me, now.her) } : straight(now));
        for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) for (const go of [straight, turnsBack]) {
            let dark = null;
            let put = null;
            goHome(go, {
                seed,
                look: (now, events, before) => {
                    const { smile } = now.figures;
                    if (dark === null && before.smile.mode === 'away' && smile.mode === 'coming') dark = !now.torch.on;
                    // As the light comes back.
                    if (dark !== null && !put && now.torch.on) put = { gap: K.gapOf(now, smile), me: { ...now.me }, at: { x: smile.x, z: smile.z } };
                }
            });
            expect(dark).toBe(true);
            expect(put.gap).toBeGreaterThan(L.clear - 0.2);
            // It hides the fire: nearer than its own width to the line. (Up to
            // 0.4 off, for somebody still coming round from her: 24 seeds.)
            const off = wrap(toward(put.me, put.at) - toward(put.me, fire));
            expect(Math.abs(Math.sin(off)) * put.gap).toBeLessThan(0.45);
            expect(flat(put.at, fire)).toBeLessThan(flat(put.me, fire));
            expect(standable(put.at.x, put.at.z, woods, 0.25)).toBe(true);
            expect(blocked({ x: put.me.x, y: W.eye, z: put.me.z }, { ...put.at, y: 1 }, woods)).toBe(false);
            expect(blocked({ ...put.at, y: 1 }, { x: fire.x, y: 0.5, z: fire.z }, woods)).toBe(false);
        }
    });

    test('and to go on looking at the fire is to have a light on it, which is the end of them', () => {
        for (const seed of [1, 2, 3]) {
            const { walk, first } = goHome((now) => ({ yaw: toward(now.me, fire), input: { forward: 1 } }), { seed });
            expect(walk).toMatchObject({ phase: 'caught', by: 'smile' });
            expect(first('blocked').gap).toBeGreaterThan(5);
            // With time to do something about it.
            expect(first('caught').t - first('blocked').t).toBeGreaterThan(1.3);
        }
    });

    test('THEN THE FLASHLIGHT DIES FOR GOOD, and all three of them are at their back, and nobody is seen to arrive', () => {
        const { walk, first } = goHome(undefined, {
            look: (now, events) => {
                if (events.some((e) => e.type === 'dead')) {
                    const back = toward(fire, now.me);
                    for (const one of Object.values(now.figures)) {
                        expect(one.mode).toBe('running');
                        expect(K.gapOf(now, one)).toBeGreaterThan(4.5);
                        // On the far side of them from the fire.
                        expect(Math.cos(toward(now.me, one) - back)).toBeGreaterThan(0.3);
                    }
                }
                if (partOf(now) === 'run' && now.phase === 'walking') expect(now.torch.on).toBe(false);
            }
        });
        expect(first('dead').t - first('falter').t).toBeGreaterThan(2);
        // Ten meters of it, or so.
        expect(first('home').t - first('dead').t).toBeGreaterThan(3.5);
        expect(walk.phase).toBe('home');
    });
});

describe('THE RUN IS THE OTHER RULE: everything until now has taught them to stop, or to turn round', () => {
    test('whoever keeps walking gets there, WITH SOMETHING A STEP BEHIND THEM', () => {
        for (let seed = 1; seed <= 6; seed++) {
            const gaps = [];
            const { walk } = goHome(undefined, { seed, look: (now) => { if (running(now) && now.phase === 'walking') gaps.push(K.nearestOf(now)); } });
            expect(walk.phase).toBe('home');
            expect(gaps[0]).toBeGreaterThan(4.5);
            const last = gaps[gaps.length - 1];
            expect(last).toBeLessThan(1.8);
            expect(last).toBeGreaterThan(W.her.touch + 0.2);
        }
    });

    test.each([
        ['stops', () => ({ input: {} })],
        ['turns round to face them', (walk) => ({ yaw: toward(fire, walk.me), input: {} })],
        ['backs away from them, toward the fire', (walk) => ({ yaw: toward(fire, walk.me), input: { forward: -1 } })],
        ['runs back at them', (walk) => ({ yaw: toward(fire, walk.me), input: { forward: 1 } })]
    ])('whoever %s does not', (name, then) => {
        for (const seed of [1, 2, 3]) {
            const { walk, first } = goHome((now) => (running(now, 0.9) ? then(now) : round(now)), { seed });
            expect(walk.phase).toBe('caught');
            expect(K.isRun(walk)).toBe(true);
            expect(first('caught').t - first('dead').t).toBeLessThan(4);
        }
    });

    test('A MOMENT\'S FRIGHT IS NOT THE END OF THEM, and nor is a step round a tree', () => {
        for (const seed of [1, 2, 3]) {
            expect(goHome((now) => (partOf(now) === 'run' && now.last.time < 1.1 ? { input: {} } : round(now)), { seed }).walk.phase).toBe('home');
            expect(goHome((now) => (running(now, 2) && now.last.time < 2.5 ? { yaw: toward(now.me, fire), input: { side: 1 } } : round(now)), { seed }).walk.phase).toBe('home');
        }
    });

    test('NOBODY IS CAUGHT FOR WHAT IS IN THEIR WAY: with a tree or the tent before them, whoever goes on walking is as good as there', () => {
        const { lanterns } = K.createWalk(woods, C, { from: 5 });
        const out = toward(fire, lanterns[4]);
        for (let slip = -0.45; slip <= 0.46; slip += 0.09) {
            const walk = K.createWalk(woods, C, { seed: 1, from: 5 });
            Object.assign(walk.me, { x: fire.x + Math.sin(out + slip) * 13.9, z: fire.z - Math.cos(out + slip) * 13.9 });
            if (!standable(walk.me.x, walk.me.z, woods, 0.3)) continue;
            walk.last.part = 'blocked';
            for (let t = 0; t < 14 && walk.phase === 'walking'; t += DT) K.stepWalk(walk, { yaw: toward(walk.me, fire), pitch: 0 }, { forward: 1 }, DT);
            // (The tent stopped whoever touched it dead, and they stood there.)
            expect(walk.phase).toBe('home');
        }
    });

    test('and nor for being held up by it: it is where they are trying to go that counts', () => {
        const held = (forward) => {
            const walk = K.createWalk(woods, C, { seed: 1, from: 5 });
            Object.assign(walk.me, { x: fire.x, z: fire.z - 9 });
            walk.last.part = 'run';
            walk.last.left = 9;
            // Something as wide as a car, square in the way.
            walk.solids.push({ x: fire.x, z: walk.me.z + 1.4, radius: 1 });
            K.stand(walk, walk.figures.blind, { x: fire.x, z: walk.me.z - 4 }, 'running');
            for (let t = 0; t < 4 && walk.phase === 'walking'; t += DT) K.stepWalk(walk, { yaw: Math.PI, pitch: 0 }, { forward }, DT);
            expect(flat(walk.me, fire)).toBeGreaterThan(8);
            return walk.phase;
        };
        expect(held(1)).toBe('walking');
        expect(held(0)).toBe('caught');
    });

    test('ONLY THE ONE WITH NO EYES COMES INTO THE FIRELIGHT: light has never been anything to it', () => {
        const inside = new Set();
        const edge = circleOf(W.fuel, C);
        for (const seed of [1, 2, 3, 4]) goHome(undefined, { seed, look: (now) => {
            if (now.phase !== 'walking') return;
            for (const one of Object.values(now.figures)) if (K.isThere(one) && flat(one, fire) < edge) inside.add(one.who);
        } });
        expect([...inside]).toEqual(['blind']);
        // So the last two meters are no place to stop, even in the light.
        const { walk } = goHome((now) => (flat(now.me, fire) < 4.6 && partOf(now) === 'run' ? {} : round(now)));
        expect(walk).toMatchObject({ phase: 'caught', by: 'blind' });
    });

    test('nobody runs who cannot be drawn yet, and it is still the way home', () => {
        const { walk, first } = goHome(undefined, { walk: fifth(1, { ready: (who) => who === 'smile' }) });
        expect(first('breath').t).toBe(undefined);
        expect(first('dead').t).toBeGreaterThan(0);
        expect(walk.phase).toBe('home');
    });

    test('there is nothing to dread like it', () => {
        goHome(undefined, { look: (now) => { if (running(now) && now.phase === 'walking') expect(K.dreadOf(now)).toBe(1); } });
    });

    test('CAUGHT IN IT, THEY GO ON FROM THE FIFTH LANTERN, and all of it happens again', () => {
        const walk = K.createWalk(woods, C, { seed: 7, from: 5 });
        expect(partOf(walk)).toBe('dark');
        const { first, types } = goHome(undefined, { walk });
        expect(walk.phase).toBe('home');
        for (const type of ['breath', 'falter', 'dead']) expect(types).toContain(type);
        // With a moment to find their feet.
        expect(first('breath').t).toBeGreaterThan(0.8);
    });
});

describe('at the fire', () => {
    /** Somebody home, and the rest of it. `turn(walk)` is where they look. */
    function atFire(turn, { seconds = 30, seed = 1, options } = {}) {
        const { walk, yaw: from } = goHome(undefined, options ? { walk: fifth(seed, options) } : { seed });
        expect(walk.phase).toBe('home');
        let yaw = from;
        const events = [];
        for (let t = 0; t < seconds && !walk.over; t += DT) {
            const want = turn(walk, yaw);
            if (want !== undefined) yaw += Math.max(-3.5 * DT, Math.min(3.5 * DT, wrap(want - yaw)));
            const before = { x: walk.figures.blind.x, z: walk.figures.blind.z, there: K.isThere(walk.figures.blind) };
            for (const event of K.stepWalk(walk, { yaw, pitch: 0 }, { forward: 1 }, DT)) events.push({ ...event, t });
            // NOBODY IS CAUGHT HERE, whatever they do.
            expect(walk.phase).toBe('home');
            const { blind } = walk.figures;
            if (before.there) expect(flat(before, blind)).toBe(0);
        }
        const first = (type) => events.find((e) => e.type === type) || {};
        return { walk, events, first };
    }
    const looksBack = (walk) => (K.isThere(walk.figures.blind) ? toward(walk.me, walk.figures.blind) : toward(fire, walk.me));

    test('THERE ARE TWO OF THEM WHERE THE LIGHT ENDS, with room for another between, and the flashlight is back to count them by', () => {
        const { walk } = goHome();
        const { her, smile, blind } = walk.figures;
        expect([her.mode, smile.mode, blind.mode]).toEqual(['watching', 'watching', 'away']);
        for (const one of [her, smile]) {
            expect(flat(one, fire)).toBeGreaterThan(circleOf(W.fuel, C));
            expect(flat(one, fire)).toBeLessThan(circleOf(W.fuel, C) + 1.6);
        }
        expect(flat(her, smile)).toBeGreaterThan(2);
        for (let t = 0; t < 1; t += DT) K.stepWalk(walk, { yaw: walk.me.yaw, pitch: 0 }, {}, DT);
        expect(walk.torch.on).toBe(true);
        expect(walk.watched).toBe(0);
    });

    test('THEY COUNT THEM, IT BREATHES AT THEIR BACK, THEY TURN, and that is the last thing they see', () => {
        for (const seed of [1, 2, 3]) {
            let placed = null;
            const { walk, first } = atFire((now, yaw) => {
                if (!placed && K.isThere(now.figures.blind)) placed = { aside: K.asideOf(now, now.figures.blind), gap: K.gapOf(now, now.figures.blind), yaw };
                return looksBack(now);
            }, { seed });
            expect(first('watched').t).toBeLessThan(first('breath').t);
            expect(first('breath')).toMatchObject({ who: 'blind' });
            expect(first('breath').t - first('watched').t).toBeGreaterThan(1.4);
            expect(first('breath').t - first('watched').t).toBeLessThan(2.4);
            expect(placed.aside).toBeGreaterThan(120 * DEG);
            expect(placed.gap).toBeLessThan(2.6);
            expect(first('turned').gap).toBeLessThan(2.6);
            // Long enough to have been seen, and not to be looked at.
            expect(first('over').t - first('turned').t).toBeGreaterThan(0.7);
            expect(first('over').t - first('turned').t).toBeLessThan(1.2);
            expect(walk.over).toBe(true);
            expect(walk.torch.on).toBe(false);
            expect(K.stepWalk(walk, { yaw: 0, pitch: 0 }, {}, DT)).toEqual([]);
        }
    });

    test('and whoever never looks round is not kept there: it breathes, and it is over', () => {
        const { first, events } = atFire(() => undefined);
        expect(events.map((e) => e.type)).not.toContain('turned');
        expect(first('breath').t).toBeGreaterThan(4);
        expect(first('over').t).toBeLessThan(L.waits + L.most + 1);
    });

    test('with nobody made yet to be there, it is over all the same', () => {
        const { first } = atFire(looksBack, { options: { ready: () => false } });
        expect(first('breath').t).toBe(undefined);
        expect(first('over').t).toBeLessThan(L.waits + 1);
    });
});
