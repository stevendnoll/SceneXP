// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The first ten seconds of the walk (opening.js), and what leaving the page
 * does (walk.js `lookAway`), 2026-12-25. Both are for somebody who has come
 * from a post, and gives a page a few seconds. The page with them on is at
 * the end of this file.
 */
const { NIGHTMARE_CONFIG } = await import('../www/nightmare/js/config.js');
const K = await import('../www/nightmare/js/walk.js');
const { buildWoods, standable, blocked } = await import('../www/nightmare/js/woods.js');
const { inCabin } = await import('../www/nightmare/js/cabin.js');

const C = K.walkRules(NIGHTMARE_CONFIG);
const W = K.WALK;
const O = W.opening;
const woods = buildWoods(C.woods, C.camp);
const DT = 1 / 30;
const DEG = Math.PI / 180;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const toward = (a, b) => Math.atan2(b.x - a.x, -(b.z - a.z));

/** The opening, seen through by somebody. `go(walk, t)` is what they do:
 *  `{ yaw, input }`, and nothing is stand still and stare. Returns every
 *  event with its moment, and the most she moved while she was lit. */
function seen(go = () => ({}), { seed = 3, close = () => true, seconds = 30 } = {}) {
    const walk = K.createWalk(woods, C, { seed, opening: true, close });
    const { her } = walk.figures;
    let { yaw } = walk.me;
    let crept = 0;
    const events = [];
    let t = 0;
    for (; t < seconds && walk.opening; t += DT) {
        const { part } = walk.opening;
        const was = { x: her.x, z: her.z, lit: walk.torch.on && K.isThere(her) && K.isLit(walk, her) };
        const does = go(walk, t, yaw);
        if (does.yaw !== undefined) yaw += Math.max(-4 * DT, Math.min(4 * DT, wrap(does.yaw - yaw)));
        for (const event of K.stepWalk(walk, { yaw, pitch: 0 }, does.input || {}, DT)) events.push({ ...event, t });
        if (was.lit && walk.torch.on && walk.opening && walk.opening.part === part) crept = Math.max(crept, flat(was, her));
    }
    const first = (type) => events.find((e) => e.type === type) || {};
    return { walk, events, crept, t, first, types: events.map((e) => e.type) };
}
const turns = (walk, t, yaw) => ({ yaw: walk.opening.part === 'behind' && walk.opening.time > 0.5 ? toward(walk.me, walk.her) : yaw });
const VISITORS = {
    'does nothing': () => ({}),
    'turns round at the breath': turns,
    'runs at her': () => ({ input: { forward: 1 } }),
    'backs away': () => ({ input: { forward: -1 } }),
    'spins about': (walk, t, yaw) => ({ yaw: yaw + 0.1, input: { forward: 1 } }),
    'looks away at once': (walk, t, yaw) => (t < 1 ? { yaw: yaw + 0.3 } : {})
};

describe('the first ten seconds', () => {
    test('THE LIGHT COMES ON AND SHE IS STANDING IN IT, a long way off, with a small light beside her', () => {
        const walk = K.createWalk(woods, C, { opening: true });
        const { me, lantern, figures: { her } } = walk;
        expect(walk.torch.on).toBe(false);
        for (let t = 0; t < 3 && !walk.torch.on; t += DT) K.stepWalk(walk, { yaw: me.yaw, pitch: 0 }, {}, DT);
        expect(flat(me, her)).toBeCloseTo(O.gap, 1);
        // (Not so far that the fog has her.)
        expect(O.gap).toBeGreaterThan(6.5);
        expect(O.gap).toBeLessThan(W.sees * 0.6);
        expect(K.asideOf(walk, her)).toBeLessThan(2 * DEG);
        expect(K.asideOf(walk, lantern)).toBeLessThan(25 * DEG);
        expect(lantern.glow).toBe(1);
        expect(blocked({ x: me.x, y: W.eye, z: me.z }, { x: her.x, y: 1.5, z: her.z }, woods)).toBe(false);
        expect(standable(her.x, her.z, woods, 0.3)).toBe(true);
        const { first } = seen();
        expect(first('relit').t).toBeLessThan(0.8);
        expect(first('found').t - first('relit').t).toBeLessThan(0.1);
        expect(first('found')).toMatchObject({ who: 'her', shown: true });
        // Long enough to be looked at.
        expect(first('falter').t - first('found').t).toBeGreaterThan(1.6);
    });

    test('and it stays dark until she has been made, but not for ever', () => {
        const walk = K.createWalk(woods, C, { opening: true, ready: () => false });
        let t = 0;
        for (; t < 10 && !walk.torch.on; t += DT) K.stepWalk(walk, { yaw: walk.me.yaw, pitch: 0 }, {}, DT);
        expect(t).toBeGreaterThan(O.dark + O.made);
        expect(t).toBeLessThan(O.dark + O.made + 1);
    });

    test('IT DIES, AND BARE FEET COME AT THEM AND GO BY: nearer with every one, past one side, and then nothing', () => {
        for (const seed of [1, 2, 3, 4, 5, 6]) {
            const { events, first } = seen(undefined, { seed });
            const dark = first('falter').t;
            const back = events.filter((e) => e.type === 'relit')[1];
            const feet = events.filter((e) => e.type === 'step');
            expect(feet.length).toBeGreaterThan(8);
            for (const step of feet) {
                expect(step).toMatchObject({ who: 'her', run: true });
                expect(step.t).toBeGreaterThan(dark);
                expect(step.t).toBeLessThan(back.t);
            }
            const gaps = feet.map((step) => step.gap);
            const least = Math.min(...gaps);
            expect(gaps[0]).toBeGreaterThan(O.gap - 1.5);
            expect(least).toBeLessThan(O.past + 0.3);
            expect(least).toBeGreaterThan(0.45);
            const near = gaps.indexOf(least);
            for (let i = 1; i <= near; i++) expect(gaps[i]).toBeLessThan(gaps[i - 1]);
            // A moment to hear that they have stopped.
            expect(back.t - feet[feet.length - 1].t).toBeGreaterThan(0.15);
            expect(back.gone).toBe(true);
        }
    });

    test('SHE IS NOT THERE, and then she is breathing behind them, INSIDE SIX SECONDS', () => {
        const { events, first } = seen();
        const back = events.filter((e) => e.type === 'relit')[1];
        expect(first('breath').t - back.t).toBeCloseTo(O.quiet, 1);
        expect(first('breath').t).toBeLessThan(6);
        expect(first('breath').gap).toBeLessThan(1.8);
    });

    /** What there is of hers to be loud about: her in their face. */
    const close = (events) => events.filter((e) => e.type === 'found' && e.gap < 4);

    test('AND SHE IS IN THEIR FACE, ONCE, whether they turn round or not, and that is what they see last', () => {
        for (const [go, most, fails] of [[turns, 8, 1], [undefined, 10, 2]]) {
            const { events, first } = seen(go);
            const all = close(events);
            expect(all).toHaveLength(1);
            expect(all[0].gap).toBeLessThan(1.8);
            expect(all[0].t).toBeGreaterThan(first('breath').t);
            expect(first('title').t - all[0].t).toBeCloseTo(O.stare, 1);
            expect(first('title').t).toBeLessThan(most);
            // THE LIGHT GOES ONCE, and once more for whoever will not turn.
            expect(events.filter((e) => e.type === 'falter')).toHaveLength(fails);
            const order = events.map((e) => e.type).filter((type) => ['falter', 'breath', 'title', 'opened'].includes(type));
            expect(order).toEqual(['falter', 'breath', ...(fails > 1 ? ['falter'] : []), 'title', 'opened']);
        }
    });

    test('whoever looks round before they have heard anything has her at once', () => {
        const { events, first } = seen((walk, t, yaw) => ({ yaw: ['gone', 'face'].includes(walk.opening.part) ? toward(walk.me, walk.her) : yaw }));
        expect(first('breath').t).toBe(undefined);
        expect(close(events)).toHaveLength(1);
        expect(first('title').t).toBeLessThan(7);
    });

    test('she is not in the face of somebody already on their way round to her', () => {
        const { events, first } = seen((walk, t, yaw) => ({ yaw: walk.opening.part === 'behind' && walk.opening.time > O.turns - 0.5 && K.asideOf(walk, walk.her) > 0.1 ? yaw + 0.055 : yaw }));
        expect(events.filter((e) => e.type === 'falter')).toHaveLength(1);
        expect(close(events)).toHaveLength(1);
        expect(close(events)[0].t - first('breath').t).toBeGreaterThan(O.turns);
    });

    test('nobody walks through her', () => {
        const { events, walk } = seen(() => ({ input: { forward: 1 } }));
        expect(close(events).pop().gap).toBeGreaterThan(0.6);
        expect(walk.phase).toBe('walking');
        let nearest = Infinity;
        seen((now, t, yaw) => {
            if (now.opening.part === 'face' && now.torch.on) nearest = Math.min(nearest, K.gapOf(now, now.her));
            return { ...turns(now, t, yaw), input: { forward: 1 } };
        });
        expect(nearest).toBeGreaterThan(0.6);
    });

    test('THE LANTERN FLARES as there is light to see it by, for a moment, and only the first', () => {
        const { walk } = seen();
        expect(walk.lanterns.map((one) => one.flare > 0.9)).toEqual([true, false, false, false, false]);
        for (let t = 0; t < O.flare + 0.1; t += DT) K.stepWalk(walk, { yaw: walk.me.yaw, pitch: 0 }, {}, DT);
        expect(walk.lantern.flare).toBe(0);
        expect(walk.lantern).toMatchObject({ lit: false, progress: 0, glow: 1 });
        // Whoever begins without the opening has no flare.
        expect(K.createWalk(woods, C, {}).lantern.flare).toBe(0);
    });

    test.each(Object.entries(VISITORS))('NOBODY IS CAUGHT IN IT, and she never moves in the light: somebody who %s', (name, go) => {
        for (const seed of [1, 5]) {
            const { walk, types, crept, t } = seen(go, { seed });
            expect(types).not.toContain('caught');
            expect(walk.phase).toBe('walking');
            expect(crept).toBe(0);
            expect(t).toBeLessThan(20);
            // Every part of it, whatever they did. (Whoever spins about may
            // not need to be told where she is.)
            for (const type of ['found', 'falter', 'step', 'title', 'opened']) expect(types).toContain(type);
            expect(types.filter((type) => type === 'title')).toHaveLength(1);
        }
    });

    test('AND THEN IT IS A WALK LIKE ANY OTHER: nobody out there, every clock at nothing, and she is still to come', () => {
        const { walk, types } = seen();
        // (And the rain comes back.)
        expect(types.slice(-2)).toEqual(['opened', 'rain']);
        expect(walk).toMatchObject({ opening: null, phase: 'walking', leg: 0, show: null, visit: false });
        expect(walk.time).toBeLessThan(DT);
        expect(walk.falter).toMatchObject({ left: 0, used: 0, next: null });
        expect(walk.torch.on).toBe(true);
        expect(Object.values(walk.figures).some(K.isThere)).toBe(false);
        expect(walk.due).toEqual(W.legs[0].figures);
        // Straight on, and she is out there again within a few steps.
        const events = [];
        for (let t = 0; t < 4; t += DT) events.push(...K.stepWalk(walk, { yaw: toward(walk.me, walk.goal), pitch: 0 }, { forward: 1 }, DT));
        expect(events.some((e) => e.type === 'out' && e.who === 'her')).toBe(true);
    });

    test('nobody walks about behind the title, or lights anything before it', () => {
        const { walk } = seen(() => ({ input: { forward: 1, act: true } }));
        expect(walk.lanterns.every((one) => one.progress === 0)).toBe(true);
        // Not even by somebody standing at one.
        const at1 = K.createWalk(woods, C, { seed: 3, opening: true });
        const { lantern } = at1;
        Object.assign(at1.me, { x: lantern.x - Math.sin(at1.me.yaw) * 1.3, z: lantern.z + Math.cos(at1.me.yaw) * 1.3 });
        for (let t = 0; t < 5; t += DT) K.stepWalk(at1, { yaw: at1.me.yaw, pitch: 0 }, { act: true }, DT);
        expect(at1.opening).not.toBe(null);
        expect(lantern).toMatchObject({ lit: false, progress: 0 });
        const again = K.createWalk(woods, C, { seed: 3, opening: true });
        for (let t = 0; t < 20 && !K.isTitle(again); t += DT) K.stepWalk(again, { yaw: again.me.yaw, pitch: 0 }, {}, DT);
        expect(K.isTitle(again)).toBe(true);
        const at = { x: again.me.x, z: again.me.z };
        for (let t = 0; t < 1; t += DT) K.stepWalk(again, { yaw: again.me.yaw, pitch: 0 }, { forward: 1 }, DT);
        expect(K.isTitle(again)).toBe(true);
        expect(flat(at, again.me)).toBeLessThan(0.05);
    });

    test('she waits where she is for the finer figure to be made, and not for ever', () => {
        const slow = seen(undefined, { close: () => false });
        const quick = seen();
        const wait = slow.first('falter').t - quick.first('falter').t;
        expect(wait).toBeGreaterThan(1);
        expect(wait).toBeLessThan(O.made + 0.6);
    });

    test('it is only for the first time, and never for somebody going on', () => {
        expect(K.createWalk(woods, C, {}).opening).toBe(null);
        expect(K.createWalk(woods, C, { from: 2, opening: true }).opening).toBe(null);
    });
});

describe('THE PAGE LEFT IS THE FLASHLIGHT OFF', () => {
    /** So far along a leg, walking to the next lantern. */
    function along(from, seconds, seed = 2, on = 0) {
        const walk = K.createWalk(woods, C, { seed, from });
        // (Whoever goes by in front of the first lantern has been.)
        walk.crossed = true;
        // (`on` so many meters already, out of the light of the last lantern.)
        const way = toward(walk.me, walk.goal);
        Object.assign(walk.me, { x: walk.me.x + Math.sin(way) * on, z: walk.me.z - Math.cos(way) * on });
        for (let t = 0; t < seconds && walk.phase === 'walking'; t += DT) K.stepWalk(walk, { yaw: toward(walk.me, walk.goal), pitch: 0 }, { forward: 1 }, DT);
        return walk;
    }
    /** Somebody back on the page, who keeps their light on her and turns at
     *  the breath. */
    function goesOn(walk, seconds) {
        const events = [];
        let { yaw } = walk.me;
        let turning = false;
        for (let t = 0; t < seconds && walk.phase === 'walking'; t += DT) {
            const { her } = walk.figures;
            if (K.isThere(her) && (her.lit || turning)) yaw += Math.max(-4 * DT, Math.min(4 * DT, wrap(toward(walk.me, her) - yaw)));
            for (const event of K.stepWalk(walk, { yaw, pitch: 0 }, {}, DT)) {
                events.push(event);
                if (event.type === 'breath') turning = true;
            }
        }
        return events;
    }

    test('she is right in front of them when they come back, lit, and has not caught them', () => {
        // (On a stretch she is still to come on, and out of the cabin.)
        const walk = along(0, 0, 2, 11);
        expect(walk.due.map(({ who }) => who)).toContain('her');
        expect(K.isThere(walk.her)).toBe(false);
        expect(K.lookAway(walk)).toBe(true);
        const { her } = walk.figures;
        expect(K.gapOf(walk, her)).toBeGreaterThan(W.her.touch + 0.3);
        expect(K.gapOf(walk, her)).toBeLessThan(2);
        expect(K.asideOf(walk, her)).toBeLessThan(16 * DEG);
        expect(K.isLit(walk, her)).toBe(true);
        expect(her).toMatchObject({ mode: 'coming', look: 2 });
        expect(walk.phase).toBe('walking');
        // NEVER TWICE FOR ONE LEG: she was to come, and she has.
        expect(walk.due).toEqual([]);
        expect(walk.visit).toBe(false);
        // LEFT FROM IN THE CABIN, she is out in the light from the door, and not
        // in the room with them.
        const home = along(0, 0);
        expect(K.lookAway(home)).toBe(true);
        expect(inCabin(home.her.x, home.her.z, woods.cabin, 0.5)).toBe(false);
        expect(K.isLit(home, home.her)).toBe(true);
        expect(K.gapOf(home)).toBeLessThan(5);
    });

    test('AND WHOEVER THEN DOES THE RIGHT THING LIVES: she cries out, the light fails, she is behind them, and they turn', () => {
        for (const seed of [1, 2, 3, 4]) {
            const walk = along(0, 0, seed, 11);
            K.lookAway(walk);
            const types = goesOn(walk, 14).map((e) => e.type);
            expect(types[0]).toBe('found');
            expect(types).toContain('falter');
            expect(types.indexOf('breath')).toBeGreaterThan(types.indexOf('falter'));
            expect(walk.phase).toBe('walking');
        }
    });

    test('on a leg that is not hers she is only visiting: the light fails, and she is gone for good', () => {
        const walk = K.createWalk(woods, C, { seed: 2, from: 3 });
        walk.due = [];
        for (let t = 0; t < 4; t += DT) K.stepWalk(walk, { yaw: toward(walk.me, walk.goal), pitch: 0 }, { forward: 1 }, DT);
        expect(K.lookAway(walk)).toBe(true);
        expect(walk.visit).toBe(true);
        const events = goesOn(walk, 8);
        const back = events.find((e) => e.type === 'relit');
        expect(back.gone).toBe(true);
        expect(events.map((e) => e.type)).not.toContain('breath');
        // (She may be seen in the lightning after that, which is not coming.)
        expect(['away', 'shown']).toContain(walk.her.mode);
        expect(walk.visit).toBe(false);
    });

    test('to leave again and again is the same as once', () => {
        const walk = along(0, 1);
        for (let i = 0; i < 5; i++) expect(K.lookAway(walk)).toBe(true);
        expect(walk.visit).toBe(false);
        const visiting = along(3, 0.2);
        visiting.due = [];
        for (let t = 0; t < 20 && flat(visiting.me, visiting.lanterns[2]) < 9; t += DT) K.stepWalk(visiting, { yaw: toward(visiting.me, visiting.goal), pitch: 0 }, { forward: 1 }, DT);
        for (let i = 0; i < 3; i++) expect(K.lookAway(visiting)).toBe(true);
        expect(visiting.visit).toBe(true);
    });

    test('SHE KEEPS TO HER OWN RULE: never in a lantern\'s light or the fire\'s, never with two others there, and never with the smile too near', () => {
        let came = 0;
        const far = [];
        for (let from = 0; from < 6; from++) for (const seconds of [0.1, 2, 4, 6, 9]) for (const seed of [1, 2]) {
            const walk = along(from, seconds, seed);
            if (walk.phase !== 'walking') continue;
            const others = Object.values(walk.figures).filter((one) => one !== walk.her && K.isThere(one));
            const before = JSON.stringify([walk.figures, walk.due, walk.torch, walk.falter]);
            if (!K.lookAway(walk)) {
                // Nothing at all has changed for whoever is left alone.
                expect(JSON.stringify([walk.figures, walk.due, walk.torch, walk.falter])).toBe(before);
                continue;
            }
            came += 1;
            far.push(K.gapOf(walk, walk.her));
            for (const light of K.lightsOf(walk, W.her.clear)) expect(flat(walk.her, light)).toBeGreaterThanOrEqual(light.radius - 1e-6);
            expect(others.length).toBeLessThan(2);
            for (const one of others) expect(K.gapOf(walk, one)).toBeGreaterThanOrEqual(W.away[one.who]);
            expect(K.isLit(walk, walk.her)).toBe(true);
        }
        // Both happen: right in front of them, and at the edge of a light.
        expect(came).toBeGreaterThan(20);
        expect(Math.min(...far)).toBeLessThan(1.7);
        expect(Math.max(...far)).toBeGreaterThan(3);
    });

    test('there are never three of them, however far off the other two are', () => {
        const walk = along(0, 0.5);
        const off = (yaw) => ({ x: walk.me.x + Math.sin(yaw) * 9, z: walk.me.z - Math.cos(yaw) * 9 });
        K.stand(walk, walk.figures.smile, off(walk.me.yaw + 2), 'coming');
        expect(K.lookAway(walk)).toBe(true);
        K.stand(walk, walk.figures.blind, off(walk.me.yaw - 2), 'coming');
        expect(K.lookAway(walk)).toBe(false);
    });

    test('she cries out as they go on, though they have met her before', () => {
        const walk = along(0, 1);
        K.lookAway(walk);
        const first = () => K.stepWalk(walk, { yaw: walk.me.yaw, pitch: 0 }, {}, DT).map((e) => e.type);
        expect(first()).toContain('found');
        for (let t = 0; t < 0.5; t += DT) first();
        expect(walk.her.seen).toBeGreaterThan(0.2);
        K.lookAway(walk);
        expect(first()).toContain('found');
    });

    test('there is nobody to come to somebody who is caught, or home, or still being shown the opening, or a lantern\'s own', () => {
        const caught = along(0, 1);
        caught.phase = 'caught';
        const home = along(5, 1);
        home.phase = 'home';
        const opening = K.createWalk(woods, C, { opening: true });
        const shown = along(0, 1);
        shown.show = { what: 'her' };
        const unmade = K.createWalk(woods, C, { ready: () => false });
        // (And there are three of them at the heels of somebody running.)
        const running = along(5, 0.1);
        running.last.part = 'run';
        for (const walk of [caught, home, opening, shown, unmade, running]) expect(K.lookAway(walk)).toBe(false);
    });
});
