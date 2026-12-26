// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * There is never nothing (stir.js, 2026-12-25): what happens on the walk when
 * nothing else has for a few seconds. Steve: "There are still some stretches in
 * the game that seem boring. The goal is for the user to feel tense and
 * anxious the entire game."
 *
 * What is held here is that there is no long gap left on any stretch, and that
 * what fills them is fair: it is not loud, it catches nobody, it is not there
 * when there is something to be listened to, and it does not lie about where
 * anybody is.
 */
const { NIGHTMARE_CONFIG } = await import('../www/nightmare/js/config.js');
const K = await import('../www/nightmare/js/walk.js');
const { stepStir, stirOf } = await import('../www/nightmare/js/stir.js');
const { buildWoods, pointAt } = await import('../www/nightmare/js/woods.js');

const C = K.walkRules(NIGHTMARE_CONFIG);
const W = K.WALK;
const Q = W.stir;
const woods = buildWoods(C.woods, C.camp);
const DT = 1 / 30;
const KINDS = ['snap', 'pace', 'dash', 'stood'];
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const toward = (a, b) => Math.atan2(b.x - a.x, -(b.z - a.z));
const flashAt = (age) => (age < 0.05 ? age / 0.05 : age < 0.7 ? Math.exp(-(age - 0.05) / 0.12) : 0);

/** Somebody who walks on to one lantern after another and never turns round.
 *  `see(event, walk, t)` has everything that happens, `each(walk, t)` every
 *  moment. */
function stroll({ seed = 1, from = 0, until = from + 1, most = 70, half = 0.8, see = () => {}, each = () => {}, make = null } = {}) {
    const walk = K.createWalk(woods, C, { seed, from, storm: false, hand: false });
    if (make) make(walk);
    const { me, figures: { blind } } = walk;
    let [yaw, age] = [me.yaw, 9];
    for (let t = 0; t < most && walk.phase === 'walking' && walk.leg < until; t += DT) {
        age += DT;
        yaw += Math.max(-3.2 * DT, Math.min(3.2 * DT, wrap(toward(me, walk.goal) - yaw)));
        const ready = walk.lantern && walk.lantern.ready && flat(walk.goal, me) < 1.7;
        const wait = blind.mode === 'coming' && blind.mind === 'hunt';
        const events = K.stepWalk(walk, { yaw, pitch: 0 }, { ...(wait ? {} : ready ? { act: true } : { forward: 1 }), flash: flashAt(age), half }, DT);
        for (const event of events) {
            if (event.type === 'stroke') age = 0;
            see(event, walk, t);
        }
        each(walk, t);
    }
    return walk;
}

/** Somebody alone in the woods, with nobody due and the wind as it is. */
function alone({ seed = 3, from = 2 } = {}) {
    const walk = K.createWalk(woods, C, { seed, from, storm: false, hand: false });
    walk.due = [];
    walk.stir.wait = 0;
    const { yaw } = walk.me;
    const go = (seconds, input = { forward: 1 }) => {
        const all = [];
        for (let t = 0; t < seconds; t += DT) all.push(...K.stepWalk(walk, { yaw, pitch: 0 }, { half: 0.8, ...input }, DT));
        return all;
    };
    return { walk, go };
}

describe('THERE IS NEVER NOTHING', () => {
    test.each([0, 1, 2, 3, 4])('from lantern %i to the next, somebody who only walks on is never left alone for long', (from) => {
        const SOMETHING = new Set([...KINDS, 'found', 'breath', 'heard', 'listen', 'stroke', 'calm', 'echo', 'hand', 'falter', 'lit', 'gutter', 'fled', 'relit', 'title']);
        for (const seed of [1, 2, 3, 4]) {
            let [last, longest] = [0, 0];
            stroll({ seed, from, see: (event, walk, t) => {
                if (!SOMETHING.has(event.type) && !(event.type === 'step' && event.gap < 7)) return;
                longest = Math.max(longest, t - last);
                last = t;
            } });
            // (It was eighteen seconds after the first lantern, and twelve
            // after the third.)
            expect(longest).toBeLessThan(7);
        }
    }, 60000);

    test('one kind and then another, and never twice running if there is another to be had', () => {
        const { walk, go } = alone();
        const kinds = [];
        for (let i = 0; i < 400; i++) {
            const { count } = walk.stir;
            go(0.2);
            if (walk.stir.count > count) kinds.push(walk.stir.last);
        }
        expect(kinds.length).toBeGreaterThan(8);
        expect(new Set(kinds).size).toBeGreaterThanOrEqual(3);
        const twice = kinds.filter((kind, i) => i && kind === kinds[i - 1] && kind !== 'snap');
        expect(twice).toEqual([]);
    });

    test('NONE OF IT IS LOUD: the screams are where they were', () => {
        for (const voice of ['snap', 'extra', 'stepRun']) {
            expect(C.sound.voices[voice]).toBeDefined();
            expect(Boolean(C.sound.voices[voice].loud)).toBe(false);
        }
    });
});

describe('IT IS NOT IN THE WAY, and it does not lie', () => {
    test('nothing of it while there is anybody near, or a lantern has something to show', () => {
        for (const from of [0, 1, 2, 3]) for (const seed of [5, 6]) stroll({ seed, from, see: (event, walk) => {
            // (She is silent, and has a test of her own.)
            if (!['snap', 'pace', 'dash'].includes(event.type) || (event.type !== 'snap' && !event.first)) return;
            expect(walk.show).toBe(null);
            const { her, blind } = walk.figures;
            if (her.mode === 'coming') expect(flat(her, walk.me)).toBeGreaterThan(Q.clear - 0.5);
            if (blind.mode === 'coming') expect(flat(blind, walk.me)).toBeGreaterThan(Q.clear - 0.5);
        } });
    }, 60000);

    test('A TWIG IS WHERE SOMEBODY IS, if somebody is out there, and it is never the smile', () => {
        const { walk, go } = alone();
        const { her, smile } = walk.figures;
        // (The smile the nearer of the two, and both of them in the dark.)
        const from = (aside, range) => { const way = pointAt(walk.me.yaw + aside, range); return { x: walk.me.x + way.x, z: walk.me.z + way.z }; };
        K.stand(walk, smile, from(2.2, 5), 'coming');
        smile.moves = W.smile.moves;
        K.stand(walk, her, from(-2.4, 9), 'waiting');
        walk.stir.last = 'pace';
        walk.stir.dashed = true;
        const snap = go(0.1).find(({ type }) => type === 'snap');
        expect(smile).toMatchObject({ mode: 'coming', lit: false });
        expect(snap).toMatchObject({ who: 'her', x: her.x, z: her.z });
        // With nobody but the smile it is off in the dark, behind the light.
        Object.assign(her, { mode: 'away' });
        let snaps = 0;
        for (let i = 0; i < 12; i++) {
            const { stir } = walk;
            Object.assign(stir, { wait: 0, quiet: 1, last: 'pace', dashed: true });
            const one = go(0.05, {}).find(({ type }) => type === 'snap');
            if (!one) continue;
            snaps += 1;
            expect(one.who).toBe(null);
            expect(K.asideOf(walk, one)).toBeGreaterThan(W.torch.angle);
            expect(flat(one, smile)).toBeGreaterThan(0.5);
        }
        expect(snaps).toBeGreaterThan(3);
    });

    test('THE ONE WALKING WITH THEM STOPS WHEN THEY DO, a moment late, and is not there', () => {
        const { walk, go } = alone();
        walk.stir.last = 'snap';
        walk.stir.dashed = true;
        // (A figure of its own would be one more to run from.)
        const begun = [];
        for (let i = 0; i < 60 && !begun.some(({ type }) => type === 'pace'); i++) begun.push(...go(0.1));
        const paces = begun.filter(({ type }) => type === 'pace');
        expect(paces).toHaveLength(1);
        expect(paces[0].first).toBe(true);
        expect(K.asideOf(walk, paces[0])).toBeGreaterThan(W.torch.angle);
        expect(Object.values(walk.figures).some(K.isThere)).toBe(false);
        // One for one with their own, for as long as they walk.
        const more = go(1.2);
        const [mine, theirs] = ['mine', 'pace'].map((kind) => more.filter(({ type }) => type === kind).length);
        expect(theirs).toBeGreaterThan(0);
        expect(Math.abs(mine - theirs)).toBeLessThanOrEqual(1);
        const after = go(1.5, {}).filter(({ type }) => type === 'pace');
        expect(after.length).toBeLessThanOrEqual(1);
        expect(walk.stir.going).toBe(null);
    });

    test('BARE FEET GO BY BEHIND, from one side to the other, once a stretch', () => {
        const { walk, go } = alone();
        walk.stir.last = 'snap';
        walk.me.pace = 0;
        const all = [];
        // (Standing still, so nobody can be walking in time with them.)
        for (let i = 0; i < 40 && all.length < Q.feet; i++) all.push(...go(0.1, {}).filter(({ type }) => type === 'dash'));
        expect(all).toHaveLength(Q.feet);
        expect(all.filter(({ first }) => first)).toHaveLength(1);
        const sides = all.map((at) => wrap(toward(walk.me, at) - walk.me.yaw));
        for (const side of sides) expect(Math.abs(side)).toBeGreaterThan(Math.PI / 2);
        expect(Math.sign(sides[0])).toBe(-Math.sign(sides[sides.length - 1]));
        expect(walk.stir.dashed).toBe(true);
        const again = [];
        for (let i = 0; i < 100; i++) again.push(...go(0.1, {}).filter(({ type }) => type === 'dash'));
        expect(again).toEqual([]);
    });

    test('SHE IS IN THE LIGHTNING, off to one side of the flashlight, and is not there when it is over', () => {
        let [stood, frames] = [0, 0];
        for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
            let at = null;
            stroll({
                seed, from: 3, half: 0.9,
                see: (event, walk) => {
                    if (event.type !== 'stood') return;
                    stood += 1;
                    at = { x: event.x, z: event.z };
                    const aside = K.asideOf(walk, event);
                    expect(aside).toBeGreaterThan(W.torch.angle);
                    expect(aside).toBeLessThan(0.9);
                    expect(event.gap).toBeGreaterThan(Math.min(...Q.stands) - 0.1);
                },
                each: (walk) => {
                    if (walk.her.mode !== 'shown' || !at) return;
                    frames += 1;
                    // She has not moved, and she is not coming.
                    expect(flat(walk.her, at)).toBeLessThan(1e-6);
                    expect(walk.sky.flash > 0 || walk.stir.going).toBeTruthy();
                }
            });
        }
        expect(stood).toBeGreaterThanOrEqual(3);
        expect(frames).toBeGreaterThan(0);
        // AND ON NO STRETCH WITHOUT IT.
        const { walk, go } = alone({ from: 1 });
        const kinds = new Set();
        for (let i = 0; i < 200; i++) { go(0.1); kinds.add(walk.stir.last); }
        expect(kinds).not.toContain('stood');
    }, 60000);

    test('on a phone held upright there may be no room for her in the picture, and then she is not put there', () => {
        const { walk } = alone({ from: 3 });
        const before = { ...walk.her };
        walk.sky.strikeAt = walk.sky.clock - Q.lets - 0.1;
        walk.events = [];
        stepStir(walk, { half: W.torch.angle }, DT);
        expect(walk.stir).toMatchObject({ asked: walk.sky.strikeAt, stood: 0 });
        expect(walk.her).toEqual(before);
    });
});

test('a stretch begins with none of it', () => {
    expect(stirOf()).toMatchObject({ quiet: 0, last: null, dashed: false, going: null, count: 0, stood: 0 });
});
