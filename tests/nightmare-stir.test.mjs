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
const { MURMURS, SMILES } = await import('../www/nightmare/js/walkvoices.js');

const C = K.walkRules(NIGHTMARE_CONFIG);
const W = K.WALK;
const Q = W.stir;
const woods = buildWoods(C.woods, C.camp);
const DT = 1 / 30;
const KINDS = ['snap', 'pace', 'dash', 'stood', 'murmur'];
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
function alone({ seed = 3, from = 2, voices = false } = {}) {
    const walk = K.createWalk(woods, C, { seed, from, storm: false, hand: false });
    walk.due = [];
    walk.stir.wait = 0;
    if (!voices) walk.stir.hushed = Infinity;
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

describe('SOMEBODY LAUGHS, OR WHISPERS, WITH NOBODY THERE (Steve, 2026-12-26)', () => {
    /** So many of them, for somebody standing alone in the woods. */
    const murmurs = (many, seed = 3, half = 0.8) => {
        const { walk, go } = alone({ seed, voices: true });
        const all = [];
        for (let i = 0; i < many * 40 && all.length < many; i++) {
            walk.stir.hushed = 0;
            for (const event of go(0.4, { half })) if (event.type === 'murmur') all.push({ ...event, aside: K.asideOf(walk, event), me: { ...walk.me } });
        }
        return all;
    };

    /** Somebody who knows the rules, more or less: they turn round to her,
     *  stand still for the one with no eyes, and go round the smile. */
    const rounder = (seed) => {
        const walk = K.createWalk(woods, C, { seed, from: 0, trip: K.tripOf(seed) });
        const { me, figures: { her, smile, blind } } = walk;
        const heard = [];
        let { yaw } = me;
        for (let t = 0; t < 200 && walk.phase === 'walking' && walk.leg < 5; t += DT) {
            const met = her.mode === 'coming';
            yaw += Math.max(-3.2 * DT, Math.min(3.2 * DT, wrap(toward(me, met ? her : walk.goal) - yaw)));
            const ready = walk.lantern && walk.lantern.ready && flat(walk.goal, me) < 1.7;
            const wait = met || (blind.mode === 'coming' && blind.mind === 'hunt');
            const by = K.isThere(smile) && K.gapOf(walk, smile) < 4 ? 1 : 0;
            for (const { type } of K.stepWalk(walk, { yaw, pitch: 0 }, { ...(wait ? {} : ready ? { act: true } : { forward: 1, side: by }), half: 0.8 }, DT)) {
                if (KINDS.includes(type)) heard.push({ type, leg: walk.leg });
            }
        }
        return { heard, leg: walk.leg };
    };

    test('ON EVERY WALK, and on most stretches of it, and it is not all there is', () => {
        // (It is ten to seventeen seconds from one lantern to the next. Made to
        // wait for as long as a twig does, there were none.)
        const walks = [1, 2, 3, 4, 5, 6, 7, 8].map(rounder);
        for (const { heard, leg } of walks) {
            const voices = heard.filter(({ type }) => type === 'murmur');
            expect(voices.length).toBeGreaterThanOrEqual(leg > 2 ? 2 : 1);
            expect(voices.length).toBeLessThan(9);
        }
        const all = walks.flatMap(({ heard }) => heard);
        expect(all.filter(({ type }) => type !== 'murmur').length).toBeGreaterThan(8);
        expect(new Set(all.filter(({ type }) => type === 'murmur').map(({ leg }) => leg)).size).toBe(5);
    }, 60000);

    test('EVERY ONE OF THEM BEFORE ANY IS HEARD AGAIN, never the same twice running, and a while between', () => {
        for (const seed of [3, 4]) {
            const names = murmurs(27, seed).map(({ name }) => name);
            expect(new Set(names.slice(0, 9)).size).toBe(MURMURS.length);
            expect(names.filter((name, i) => i && name === names[i - 1])).toEqual([]);
        }
        const { walk, go } = alone({ voices: true });
        const at = [];
        for (let t = 0; t < 90; t += DT) if (go(DT / 2, {}).some(({ type }) => type === 'murmur')) at.push(t);
        expect(at.length).toBeGreaterThan(4);
        for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1]).toBeGreaterThan(Q.hushes[0]);
        expect(walk.phase).toBe('walking');
    });

    test('IT IS OUT OF THE PICTURE, in a wide one or a narrow one, and what answers it is on the other side of them', () => {
        for (const half of [0.3, 0.8, 1.2]) for (const { aside, second, me, x, z } of murmurs(18, 5, half)) {
            expect(aside).toBeGreaterThan(half);
            if (!second) continue;
            const [one, other] = [{ x, z }, second].map((spot) => wrap(toward(me, spot) - me.yaw));
            expect(Math.abs(other)).toBeGreaterThan(half);
            expect(one * other).toBeLessThan(0);
        }
        expect(murmurs(9).filter(({ second }) => second)).toHaveLength(MURMURS.filter(({ again }) => again).length);
    });

    test('NOBODY IS NEAR, OR IN THE PICTURE. And if the smile is out there in the dark, it is the smile, and where it is', () => {
        let its = 0;
        for (const from of [0, 1, 2, 3, 4]) for (const seed of [5, 6, 7]) stroll({ seed, from, see: (event, walk) => {
            if (event.type !== 'murmur') return;
            const { her, smile, blind } = walk.figures;
            expect([her, blind].some(K.isThere)).toBe(false);
            expect(K.isThere(smile)).toBe(event.who === 'smile');
        } });
        for (let i = 0; i < 12; i++) {
            const { walk, go } = alone({ seed: i + 1, voices: true });
            const { me, figures: { smile } } = walk;
            const way = pointAt(me.yaw + 2, 8);
            K.stand(walk, smile, { x: me.x + way.x, z: me.z + way.z }, 'coming');
            smile.moves = W.smile.moves;
            Object.assign(walk.stir, { hushed: 0, wait: Infinity });
            const one = go(1.5, {}).find(({ type }) => type === 'murmur');
            if (!one) continue;
            its += 1;
            expect(one).toMatchObject({ who: 'smile', x: smile.x, z: smile.z, second: null });
            expect(SMILES.map(({ name }) => name)).toContain(one.name);
            // In the light, or in the picture, it is not heard to at all.
            smile.lit = true;
            Object.assign(walk.stir, { hushed: 0, quiet: 2 });
            walk.events = [];
            stepStir(walk, { half: 0.8 }, DT);
            expect(walk.events.some(({ type }) => type === 'murmur')).toBe(false);
        }
        expect(its).toBeGreaterThan(8);
    }, 60000);

    test('nor with the man about, or while everything has stopped: those are to be listened to', () => {
        /** Whether there is one, with something about the woods seen to first. */
        const isOne = (set) => {
            const { walk } = alone({ voices: true });
            Object.assign(walk.stir, { hushed: 0, quiet: 2, wait: Infinity });
            walk.events = [];
            set(walk);
            stepStir(walk, { half: 0.8 }, DT);
            return walk.events.some(({ type }) => type === 'murmur');
        };
        expect(isOne(() => {})).toBe(true);
        expect(isOne((walk) => { walk.sky.calm = 1; })).toBe(false);
        // (A long way behind them, and not coming.)
        for (const who of ['blind', 'her']) expect(isOne((walk) => {
            const way = pointAt(walk.me.yaw + Math.PI, 13);
            K.stand(walk, walk.figures[who], { x: walk.me.x + way.x, z: walk.me.z + way.z }, who === 'her' ? 'waiting' : 'coming');
        })).toBe(false);
        expect(isOne((walk) => Object.assign(walk.me, { x: walk.goal.x + 1, z: walk.goal.z }))).toBe(false);
    });

    test('HER BREATH IS NOT UNDER ONE: it is all the warning there is, so nobody sets out until it is over', () => {
        const outAt = (until) => {
            const walk = K.createWalk(woods, C, { seed: 1, from: 1, storm: false, hand: false });
            walk.due = [{ who: 'smile', how: 'way', after: 0 }];
            Object.assign(walk.stir, { until, hushed: Infinity });
            for (let t = 0; t < 8; t += DT) if (K.stepWalk(walk, { yaw: walk.me.yaw, pitch: 0 }, {}, DT).some(({ type }) => type === 'out')) return t;
            return null;
        };
        expect(outAt(0)).toBeLessThan(0.5);
        const at = outAt(2.5);
        expect(at).toBeGreaterThan(2.4);
        expect(at).toBeLessThan(3.2);
    });

    test('none of them is a loud one, or a thing to be listened for, and each is made of a voice there is', () => {
        for (const { voice, off, round, level } of MURMURS) {
            expect(C.sound.voices[voice]).toBeDefined();
            expect(Boolean(C.sound.voices[voice].loud)).toBe(false);
            expect(['throat', 'breath', 'croak', 'rasp', 'sniff']).not.toContain(voice);
            expect(off[1]).toBeLessThan(14);
            expect(round[1]).toBeLessThanOrEqual(Math.PI);
            expect(level).toBeLessThan(2);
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
