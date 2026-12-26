// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * What comes up behind a visitor (follow.js, 2026-12-25): one footstep too
 * many, and her hand over the flashlight. And the hand itself (fingers.js),
 * on the real three.js.
 *
 * What is held is that both happen, that neither happens where it would lie
 * about somebody else's rule, that she is still under her own, and that the
 * right thing to do about her is still enough. Whether it frightens is for
 * somebody walking it.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const THREE = await loadRealThree();
globalThis.THREE = THREE;
const { NIGHTMARE_CONFIG } = await import('../www/nightmare/js/config.js');
const K = await import('../www/nightmare/js/walk.js');
const { buildWoods, standable } = await import('../www/nightmare/js/woods.js');
const { buildScene } = await import('../www/nightmare/js/stage.js');
const F = await import('../www/nightmare/js/fingers.js');

const C = K.walkRules(NIGHTMARE_CONFIG);
const W = K.WALK;
const [E, H] = [W.echo, W.hand];
const woods = buildWoods(C.woods, C.camp);
const DT = 1 / 30;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const toward = (a, b) => Math.atan2(b.x - a.x, -(b.z - a.z));

/** Somebody who walks for a while and stops, with nobody due unless asked. */
function stops(walk, { walks = E.after + 0.4, stands = 1.5, yaw = toward(walk.me, walk.goal) } = {}) {
    const said = [];
    const go = (input, seconds) => {
        for (let t = 0; t < seconds; t += DT) for (const event of K.stepWalk(walk, { yaw, pitch: 0 }, input, DT)) said.push({ ...event, t: walk.time });
    };
    go({ forward: 1 }, walks);
    const stopped = walk.time;
    go({}, stands);
    return { said, stopped, echo: said.find((e) => e.type === 'echo') || null };
}
const alone = (options = {}) => {
    const walk = K.createWalk(woods, C, { seed: 1, from: 1, ...options });
    walk.due = [];
    return walk;
};
/** The hand, come for somebody who does `go(walk, said)`: `{ turn, input }`. */
function handed(go = () => ({}), { seed = 1, seconds = 30, ...options } = {}) {
    const walk = K.createWalk(woods, C, { seed, from: 2, ...options });
    let { yaw } = walk.me;
    const said = [];
    for (let t = 0; t < seconds && walk.phase === 'walking'; t += DT) {
        const { to = toward(walk.me, walk.goal), input = { forward: 1 } } = go(walk, said);
        yaw += Math.max(-3.2 * DT, Math.min(3.2 * DT, wrap(to - yaw)));
        for (const event of K.stepWalk(walk, { yaw, pitch: 0 }, input, DT)) {
            said.push({ ...event, t, gap: K.gapOf(walk), on: walk.torch.on, aside: K.isThere(walk.her) ? K.asideOf(walk, walk.her) : null, mode: walk.her.mode });
        }
    }
    return { walk, said, first: (type) => said.find((e) => e.type === type) || null };
}

describe('one footstep too many', () => {
    test('THEY STOP, AND THERE IS ONE MORE STEP, a beat after and behind them, and the first time there is nobody', () => {
        const walk = alone();
        const { said, stopped, echo } = stops(walk);
        expect(echo.who).toBe(null);
        expect(echo.t - stopped).toBeGreaterThan(E.beat[0] - 0.1);
        expect(echo.t - stopped).toBeLessThan(E.beat[1] + 0.1);
        expect(K.asideOf(walk, echo)).toBeGreaterThan(Math.PI * 0.8);
        expect(flat(echo, walk.me)).toBeGreaterThan(2);
        expect(flat(echo, walk.me)).toBeLessThan(4);
        expect(said.filter((e) => e.type === 'echo')).toHaveLength(1);
        expect(K.nearestOf(walk)).toBe(Infinity);
    });

    test('not for somebody who has hardly set off, nor one who is off again before it comes, nor twice running', () => {
        expect(stops(alone(), { walks: 1 }).echo).toBe(null);
        const quick = alone();
        expect(stops(quick, { stands: 0.2 }).echo).toBe(null);
        expect(stops(quick, { walks: 0.5 }).echo).toBe(null);
        const walk = alone();
        expect(stops(walk).echo).not.toBe(null);
        expect(stops(walk).echo).toBe(null);
    });

    test('NOT WHILE THERE IS SOMEBODY WHOSE OWN STEPS ARE TO BE LISTENED FOR, and with no eyes about a step after theirs means it is coming', () => {
        for (const [who, near] of [['blind', E.clear.blind - 1], ['smile', E.clear.smile - 1], ['her', 9]]) {
            const walk = alone();
            const { x, z } = walk.me;
            const keep = () => { K.stand(walk, walk.figures[who], { x: walk.me.x + near, z: walk.me.z }, 'shown'); };
            keep();
            let heard = 0;
            for (let t = 0; t < 5; t += DT) {
                const events = K.stepWalk(walk, { yaw: 0, pitch: 0 }, t < 3 ? { forward: 1 } : {}, DT);
                heard += events.filter((e) => e.type === 'echo').length;
                keep();
            }
            expect([who, heard]).toEqual([who, 0]);
            expect(Math.hypot(walk.me.x - x, walk.me.z - z)).toBeGreaterThan(2);
        }
    });

    const FAR = 5;
    /** A step that is hers, with the walk it is in. */
    function hers(options = {}) {
        for (let seed = 1; seed < 40; seed++) {
            const walk = alone({ seed, ...options });
            Object.assign(walk.echo, { count: 1 });
            // (Far enough to be out of the last lantern's light, which she
            // does not come into.)
            const { echo } = stops(walk, { walks: FAR, stands: 0.62 });
            if (echo && echo.who) return { walk, echo };
        }
        return null;
    }

    test('AND NOW AND THEN IT IS HERS: she is where the step was, in the dark, long enough to be turned to', () => {
        const { walk, echo } = hers();
        expect(walk.her.mode).toBe('coming');
        expect(flat(walk.her, echo)).toBeLessThan(1e-6);
        expect(K.isLit(walk, walk.her)).toBe(false);
        expect(standable(echo.x, echo.z, woods, 0.2)).toBe(true);
        // Turned to, she is found, as new, and she is only visiting: the
        // light fails, and she is gone.
        let { yaw } = walk.me;
        const said = [];
        for (let t = 0; t < 9; t += DT) {
            if (K.isThere(walk.her)) yaw += Math.max(-3.2 * DT, Math.min(3.2 * DT, wrap(toward(walk.me, walk.her) - yaw)));
            said.push(...K.stepWalk(walk, { yaw, pitch: 0 }, {}, DT).map((e) => e.type));
        }
        expect(said.filter((type) => ['found', 'breath', 'falter', 'caught'].includes(type))).toEqual(['found', 'falter']);
        expect(walk.her.mode).toBe('away');
    });

    test('THE ONE THAT IS NOBODY IS ONLY THE FIRST THEY EVER HEAR: somebody caught, and back from a lantern, can have hers at once', () => {
        const real = (echoed) => Array.from({ length: 16 }, (_, i) => stops(alone({ seed: i + 1, echoed }), { walks: FAR }).echo).filter((echo) => echo && echo.who).length;
        expect(real(false)).toBe(0);
        expect(real(true)).toBeGreaterThan(1);
    });

    test('whoever does not turn hears her breathe, and has the time she always gives', () => {
        const { walk } = hers();
        const said = [];
        for (let t = 0; t < 12 && walk.phase === 'walking'; t += DT) said.push(...K.stepWalk(walk, { yaw: walk.me.yaw, pitch: 0 }, {}, DT).map((e) => ({ type: e.type, t })));
        const at = (type) => said.find((e) => e.type === type).t;
        expect(at('breath')).toBeGreaterThan(0.5);
        expect(at('caught') - at('breath')).toBeGreaterThan(W.her.breath);
    });

    test('it is never hers with somebody still to be met on the way, nor in a lantern\'s light, nor before the first of them, nor when she cannot be drawn', () => {
        const count = (set) => {
            let [n, all] = [0, 0];
            for (let seed = 1; seed <= 16; seed++) {
                const walk = alone({ seed, ...set.options });
                walk.echo.count = 2;
                if (set.due) walk.due = [{ who: 'blind', how: 'wide', after: 99 }];
                const { echo } = stops(walk, { walks: set.walks || FAR });
                all += echo ? 1 : 0;
                n += echo && echo.who ? 1 : 0;
            }
            expect(all).toBeGreaterThan(5);
            return n;
        };
        expect(count({})).toBeGreaterThan(5);
        // (Nor with a lantern's light where she would be standing.)
        expect(count({ walks: E.after + 0.4 })).toBe(0);
        expect(count({ due: true })).toBe(0);
        expect(count({ options: { from: 0 } })).toBe(0);
        expect(count({ options: { ready: () => false } })).toBe(0);
    });
});

describe('her hand over the flashlight', () => {
    test('A FINGER AT A TIME, AND THEN ALL THE LIGHT THERE WAS, once on the way to the third lantern, whoever they are', () => {
        for (let seed = 1; seed <= 6; seed++) {
            const { said, first } = handed(undefined, { seed, seconds: 9 });
            const kinds = said.map((e) => e.type).filter((type) => ['hand', 'finger', 'covered', 'relit', 'breath'].includes(type));
            expect(kinds.slice(0, 9)).toEqual(['hand', 'finger', 'finger', 'finger', 'finger', 'finger', 'covered', 'relit', 'breath']);
            expect(said.filter((e) => e.type === 'hand')).toHaveLength(1);
            expect(first('relit').hand).toBe(true);
            expect(first('covered').t - first('hand').t).toBeCloseTo(H.close, 0);
            expect(first('relit').t - first('covered').t).toBeCloseTo(H.out, 0);
            // THE BREATH IS AS THE LIGHT COMES BACK, for somebody walking on.
            expect(first('breath').t - first('relit').t).toBeLessThan(0.1);
            expect(first('breath').aside).toBeGreaterThan(Math.PI / 2);
        }
    });

    test('she is at their back all the while she does it, and nobody else comes', () => {
        let closing = 0;
        handed((walk) => {
            if (walk.hand) {
                closing += 1;
                expect(walk.her.mode).toBe('reaching');
                expect(K.gapOf(walk)).toBeLessThan(H.back + 0.12);
                expect(K.asideOf(walk, walk.her)).toBeGreaterThan(Math.PI * 0.85);
                expect(walk.figures.smile.mode).toBe('away');
                if (walk.hand.k < 1) expect(walk.torch.cover).toBe(walk.hand.k);
                else expect(walk.torch).toMatchObject({ on: false, cover: 0 });
            }
            return {};
        }, { seconds: 9 });
        expect(closing * DT).toBeGreaterThan(H.close + H.out - 0.3);
    });

    test('TO TURN ROUND AT THE BREATH IS ENOUGH, and to do nothing about it is not', () => {
        for (let seed = 1; seed <= 6; seed++) {
            const turned = handed((walk, said) => (said.some((e) => e.type === 'breath') && K.isThere(walk.her) ? { to: toward(walk.me, walk.her), input: {} } : {}), { seed, seconds: 12 });
            expect(turned.walk.phase).toBe('walking');
            const not = handed((walk, said) => (said.some((e) => e.type === 'breath') ? { input: {} } : {}), { seed, seconds: 20 });
            expect(not.walk).toMatchObject({ phase: 'caught', by: 'her' });
            expect(not.first('caught').t - not.first('breath').t).toBeGreaterThan(W.her.breath);
        }
    });

    test('whoever turns round on her is too late: it shuts at once, and she is behind them still', () => {
        const { said, first } = handed((walk, all) => {
            const hand = all.find((e) => e.type === 'hand');
            return hand ? { to: toward(walk.me, walk.goal) + Math.PI, input: {} } : {};
        }, { seconds: 8 });
        expect(first('covered').t - first('hand').t).toBeLessThan(H.close * 0.5);
        expect(said.filter((e) => e.type === 'finger')).toHaveLength(H.lands.length);
        expect(first('breath').aside).toBeGreaterThan(Math.PI / 2);
        expect(said.some((e) => e.type === 'found' && e.who === 'her' && e.t < first('relit').t)).toBe(false);
    });

    test('ONCE IS ENOUGH: whoever has had it has her as she was before, and so has whoever gives it no moment', () => {
        const again = handed(undefined, { hand: false, seconds: 9 });
        expect(again.first('hand')).toBe(null);
        expect(again.said.some((e) => e.type === 'out' && e.who === 'her')).toBe(true);
        // Something always right in front of them, and no room for a shadow.
        const close = handed((walk) => { walk.torch.share = 0.2; return {}; }, { seconds: 14 });
        expect(close.first('hand')).toBe(null);
        expect(close.said.some((e) => e.type === 'out' && e.who === 'her')).toBe(true);
    });

    test('to leave the page is nothing to it, and if she has come that way the hand is still to come', () => {
        const during = K.createWalk(woods, C, { seed: 1, from: 2 });
        for (let t = 0; t < 9 && !during.hand; t += DT) K.stepWalk(during, { yaw: toward(during.me, during.goal), pitch: 0 }, { forward: 1 }, DT);
        expect(during.hand).not.toBe(null);
        expect(K.lookAway(during)).toBe(false);
        const before = K.createWalk(woods, C, { seed: 1, from: 2 });
        for (let t = 0; t < 1; t += DT) K.stepWalk(before, { yaw: toward(before.me, before.goal), pitch: 0 }, { forward: 1 }, DT);
        const came = K.lookAway(before);
        if (came) expect(before.visit).toBe(true);
        expect(before.due.map((one) => one.how)).toContain('hand');
    });
});

describe('the hand, drawn', () => {
    /** How much of the beam is behind a finger, `cover` of the way. */
    const faces = F.handFaces();
    function shaded(cover) {
        const at = F.handShape(cover, H);
        const N = 40;
        let [dark, all] = [0, 0];
        for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
            const [x, y] = [(i + 0.5) / N * 2 - 1, (j + 0.5) / N * 2 - 1];
            if (Math.hypot(x, y) > 1) continue;
            all += 1;
            for (let f = 0; f < faces.length; f += 3) {
                const [a, b, c] = [0, 1, 2].map((k) => [at[faces[f + k] * 3], at[faces[f + k] * 3 + 1]]);
                const side = (p, q) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]);
                const s = [side(a, b), side(b, c), side(c, a)];
                if (s.every((v) => v >= 0) || s.every((v) => v <= 0)) { dark += 1; break; }
            }
        }
        return dark / all;
    }

    test('NOTHING, AND THEN MORE AND MORE OF THE BEAM as each finger lands, with light between them until they shut', () => {
        expect(shaded(0)).toBe(0);
        const landed = H.lands.map((at) => shaded(at + 0.005));
        for (let i = 1; i < landed.length; i++) expect(landed[i]).toBeGreaterThan(landed[i - 1] + 0.02);
        expect(landed[landed.length - 1]).toBeGreaterThan(0.35);
        expect(landed[landed.length - 1]).toBeLessThan(0.75);
        expect(shaded(1)).toBeGreaterThan(landed[landed.length - 1] + 0.1);
    });

    test('what comes through it is less, and red, and through the fingers only as they shut', () => {
        expect(F.glowOf(0.3, H)).toEqual({ share: 1, red: 0, through: 0 });
        const last = F.glowOf(1, H);
        expect(last.share).toBeLessThan(0.4);
        expect(last.red).toBe(1);
        expect(last.through).toBeGreaterThan(0.2);
    });

    test('IT IS THE LAMP\'S OWN SHADOW: past where that begins, wherever the lamp leans, and the lamp is as it was after', () => {
        const built = buildScene(C, { aspect: 1.6 });
        const { torch } = built;
        const was = torch.color.getHex();
        const { group, hand, mist, show } = F.createFingers(torch, H);
        expect(show(0)).toBe(1);
        expect(group.visible).toBe(false);
        built.setSway({ x: 0.2, y: -0.1 });
        expect(show(0.5)).toBe(1);
        expect(group.visible).toBe(true);
        expect(hand.castShadow).toBe(true);
        expect(hand.material.colorWrite).toBe(false);
        expect(mist.every((one) => one.receiveShadow && one.material.transparent && one.material.opacity < 0.2)).toBe(true);
        built.scene.updateMatrixWorld(true);
        const place = (node) => node.getWorldPosition(new THREE.Vector3());
        const way = place(torch.target).sub(place(torch)).normalize();
        const spots = hand.geometry.attributes.position;
        const middle = new THREE.Vector3();
        for (let i = 0; i < spots.count; i++) {
            const at = new THREE.Vector3().fromBufferAttribute(spots, i);
            expect(-at.z).toBeGreaterThan(C.torch.shadow.near);
            if (i < 1) middle.copy(at);
        }
        // Straight down the beam is straight down the hand's own axis.
        const down = new THREE.Vector3(0, 0, -1).applyQuaternion(group.getWorldQuaternion(new THREE.Quaternion()));
        expect(down.dot(way)).toBeGreaterThan(0.9999);
        expect(show(1)).toBeLessThan(0.4);
        expect(torch.color.getHex()).not.toBe(was);
        expect(torch.shadow.intensity).toBeLessThan(1);
        // (Straight from shut to nothing, as it goes.)
        expect(show(0)).toBe(1);
        expect(torch.color.getHex()).toBe(was);
        expect(torch.shadow.intensity).toBe(1);
        // From somewhere else there is no mist, which is only sheets.
        show(0.5, { misty: false });
        expect(mist.some((one) => one.visible)).toBe(false);
    });
});
