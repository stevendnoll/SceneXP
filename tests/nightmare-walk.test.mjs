// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The walking prototype (walk.js and walkview.js, `?walk` on a local
 * address, 2026-12-24). The page with it on is in tests/nightmare-init.
 *
 * What is held here is its one rule, that she moves only in the dark, and
 * that a walk can be finished and can be lost. Whether it frightens is for
 * somebody walking it.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const THREE = await loadRealThree();
globalThis.THREE = THREE;
const { NIGHTMARE_CONFIG } = await import('../www/nightmare/js/config.js');
const K = await import('../www/nightmare/js/walk.js');
const { buildWoods, standable, blocked } = await import('../www/nightmare/js/woods.js');
const { beamAt, circleOf } = await import('../www/nightmare/js/light.js');
const { createWalkView } = await import('../www/nightmare/js/walkview.js');

const C = K.walkRules(NIGHTMARE_CONFIG);
const W = K.WALK;
const woods = buildWoods(C.woods, C.camp);
const DT = 1 / 30;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const toward = (a, b) => Math.atan2(b.x - a.x, -(b.z - a.z));

/** A walk with her put `gap` meters off, `off` radians from the view, in
 *  open ground a good way from any light but the visitor's. */
function meeting({ gap = 6, off = 0, mode = 'coming', torch = true } = {}) {
    const walk = K.createWalk(woods, C, { seed: 3 });
    for (let bearing = 1.2; bearing < 6; bearing += 0.07) for (const range of [16, 18, 20]) for (let yaw = 0; yaw < 6; yaw += 0.5) {
        const me = { x: Math.sin(bearing) * range, z: -Math.cos(bearing) * range };
        const her = { x: me.x + Math.sin(yaw + off) * gap, z: me.z - Math.cos(yaw + off) * gap };
        const clear = [0.15, 0.35, 0.5, 0.65, 0.85, 1].every((k) => standable(me.x + (her.x - me.x) * k, me.z + (her.z - me.z) * k, woods, 0.7));
        if (!clear || !standable(me.x, me.z, woods, 0.7) || flat(me, walk.lantern) < 12 || flat(her, walk.lantern) < 12) continue;
        Object.assign(walk.me, me, { yaw });
        Object.assign(walk.her, her, { mode, yaw: toward(her, me) });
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

describe('the place', () => {
    test('the lantern can be seen from where a visitor begins, and there is room to stand at it', () => {
        // (It was looked for from the seat, and a trunk hid it from here.)
        const spot = K.lanternSpot(woods);
        expect(blocked({ ...W.start, y: W.eye }, { x: spot.x, y: W.lantern.high, z: spot.z }, woods)).toBe(false);
        expect(standable(spot.x, spot.z, woods, 1)).toBe(true);
        expect(spot.range).toBeGreaterThanOrEqual(W.lantern.range[0]);
        expect(spot.range).toBeLessThan(W.me.most);
    });

    test('from where a visitor begins, the way to the lantern is clear of the camp, and both lights are in the picture', () => {
        // (They began boxed in, between the fire and the woodpile.)
        const walk = K.createWalk(woods, C, { seed: 1 });
        const fire = toward(walk.me, C.fire.at);
        expect(Math.abs(wrap(fire - walk.me.yaw))).toBeLessThan(0.7);
        expect(Math.abs(wrap(toward(walk.me, walk.lantern) - walk.me.yaw))).toBeLessThan(0.7);
        const from = { ...walk.me };
        run(walk, 5, { forward: 1 }, { yaw: toward(walk.me, walk.lantern), pitch: 0 });
        expect(flat(walk.me, from)).toBeGreaterThan(W.me.pace * 4.6);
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
        expect(C.light).toBe(NIGHTMARE_CONFIG.light);
    });
});

describe('the visitor', () => {
    test('walks the way they face, and as fast as they are meant to', () => {
        const walk = meeting({ mode: 'away' });
        walk.her.wait = Infinity;
        const at = { ...walk.me };
        run(walk, 1.6, { forward: 1 });
        const went = flat(walk.me, at);
        expect(Math.abs(wrap(toward(at, walk.me) - at.yaw))).toBeLessThan(0.02);
        expect(went).toBeGreaterThan(W.me.pace * 1.3);
        expect(went).toBeLessThanOrEqual(W.me.pace * 1.6 + 0.06);
    });

    test('is never inside a tree, the fire, the tent, or her', () => {
        const walk = K.createWalk(woods, C, { seed: 2 });
        let inside = 0;
        let yaw = 0;
        for (let i = 0; i < 6000 && walk.phase === 'walking'; i++) {
            yaw += Math.sin(i / 47) * 0.05 + 0.004;
            K.stepWalk(walk, { yaw, pitch: 0 }, { forward: 1, side: Math.sin(i / 90) }, DT);
            // (The last tree pushed out of may leave them a hair in another.)
            if (woods.trunks.some((t) => flat(t, walk.me) < t.radius + 0.12)) inside += 1;
            if (flat(walk.me, C.fire.at) < 0.8) inside += 1;
            if (Math.hypot(walk.me.x, walk.me.z) > W.me.most + 0.01) inside += 1;
        }
        expect(inside).toBe(0);
        const met = meeting({ gap: 2 });
        // (All the way, and not only where they end: through her and out the
        // other side is a long way off again.)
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

describe('SHE MOVES ONLY IN THE DARK', () => {
    test('with the light on her she does not move at all, near or far', () => {
        for (const gap of [1.6, 4, 9]) {
            const walk = meeting({ gap });
            // (Its one failing is another test's.)
            walk.falter.used.out = true;
            const at = { ...walk.her };
            const events = run(walk, 8);
            expect(walk.her.lit).toBe(true);
            expect([walk.her.x, walk.her.z, walk.her.yaw]).toEqual([at.x, at.z, at.yaw]);
            expect(events.filter((e) => e.type === 'step')).toEqual([]);
        }
    });

    test('looked away from, she comes, breathes once, and has them', () => {
        const walk = meeting({ gap: 6, off: Math.PI });
        const events = run(walk, 20);
        const types = events.map((e) => e.type);
        expect(walk.phase).toBe('caught');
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
        walk.falter.used.out = true;
        while (!K.stepWalk(walk, look(walk), {}, DT).some((e) => e.type === 'breath'));
        const yaw = toward(walk.me, walk.her);
        const events = run(walk, 3, {}, { yaw, pitch: 0 });
        expect(events.some((e) => e.type === 'found')).toBe(true);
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
            expect(K.beamOn(here, walk.me, { on: true, share: 0.5 }, C, bare)).toBeCloseTo(beamAt(seat, { yaw: walk.me.yaw, pitch: 0 }, C) * 0.5, 9);
        }
    });

    test('she does not come into the light of the fire', () => {
        const walk = K.createWalk(woods, C, { seed: 5 });
        const yaw = 0;
        Object.assign(walk.her, { mode: 'coming', x: 9.5, z: 9.5 });
        walk.leg = 'out';
        let nearest = Infinity;
        for (let t = 0; t < 40; t += DT) {
            K.stepWalk(walk, { yaw, pitch: 0 }, {}, DT);
            nearest = Math.min(nearest, flat(walk.her, C.fire.at));
        }
        expect(walk.phase).toBe('walking');
        expect(nearest).toBeGreaterThan(circleOf(W.fuel, C));
        expect(nearest).toBeLessThan(circleOf(W.fuel, C) + 1.5);
    });
});

describe('the flashlight', () => {
    test('goes out once each way while she is held in it, and she is nearer when it is back, and not on them', () => {
        const walk = meeting({ gap: 7 });
        const events = run(walk, 12);
        const types = events.map((e) => e.type);
        expect(types.filter((type) => type === 'falter')).toHaveLength(1);
        expect(types.filter((type) => type === 'relit')).toHaveLength(1);
        const gap = flat(walk.me, walk.her);
        expect(gap).toBeGreaterThan(W.falter.stop - 0.15);
        expect(gap).toBeLessThan(4);
        expect(walk.phase).toBe('walking');
        expect(walk.torch.on).toBe(true);
    });

    test('is turned down for what is close, and never so far that it stops holding her', () => {
        const near = meeting({ gap: 1.6 });
        near.falter.used.out = true;
        run(near, 2);
        const far = meeting({ gap: 9 });
        far.falter.used.out = true;
        run(far, 2);
        expect(near.torch.share).toBeLessThan(0.45);
        expect(far.torch.share).toBeGreaterThan(near.torch.share);
        expect(K.isLit(near)).toBe(true);
    });
});

describe('a walk, from the fire and back to it', () => {
    /** Somebody who walks to the lantern and back. With `wary` they look
     *  round every few seconds and when they hear her, and hold her until
     *  they have backed off. */
    function walked(seed, wary) {
        const walk = K.createWalk(woods, C, { seed });
        let { yaw } = walk.me;
        let since = 0;
        let back = false;
        let stuck = 0;
        const said = [];
        for (let t = 0; t < 400 && walk.phase === 'walking'; t += DT) {
            since += DT;
            const goal = walk.leg === 'out' ? walk.lantern : C.fire.at;
            const gap = K.gapOf(walk);
            const input = { forward: 1, side: stuck > 0.6 ? 1 : 0, act: false };
            let want = toward(walk.me, goal);
            if (walk.lantern.ready) Object.assign(input, { forward: 0, side: 0, act: true });
            if (wary && Number.isFinite(gap)) {
                if (!back && (since > 5 || walk.events.some((e) => e.type === 'breath'))) { back = true; since = 0; }
                if (back) {
                    want = toward(walk.me, walk.her);
                    Object.assign(input, { forward: walk.her.lit && gap < 6 ? -1 : 0, side: 0, act: false });
                    if ((since > 3 && gap >= 6) || since > 8) { back = false; since = 0; }
                }
            }
            yaw += Math.max(-3.2 * DT, Math.min(3.2 * DT, wrap(want - yaw)));
            stuck = input.forward > 0 && walk.me.pace < 0.5 ? stuck + DT : Math.max(0, stuck - DT);
            said.push(...K.stepWalk(walk, { yaw, pitch: 0 }, input, DT).map((e) => e.type));
        }
        return { walk, said };
    }

    test('somebody who looks behind them can get home, with the lantern lit and all of it met on the way', () => {
        const all = [1, 2, 3, 4].map((seed) => walked(seed, true));
        const home = all.filter(({ walk }) => walk.phase === 'home');
        expect(home.length).toBeGreaterThan(0);
        for (const { walk, said } of home) {
            expect(walk.lantern.lit).toBe(true);
            for (const type of ['found', 'step', 'breath', 'lit', 'gutter', 'fled']) expect(said).toContain(type);
        }
    });

    test('and somebody who never does will be caught', () => {
        const all = [1, 2, 3, 4].map((seed) => walked(seed, false).walk.phase);
        expect(all).toContain('caught');
    });

    test('the same seed is the same walk', () => {
        expect(walked(2, true).said).toEqual(walked(2, true).said);
    });
});

describe('the lantern', () => {
    const atLantern = () => {
        const walk = K.createWalk(woods, C, { seed: 1 });
        const { lantern } = walk;
        const yaw = lantern.bearing;
        Object.assign(walk.me, { x: lantern.x - Math.sin(yaw) * 1.3, z: lantern.z + Math.cos(yaw) * 1.3, yaw });
        return walk;
    };

    test('is lit by a hold, faced and near, and what is done of it is kept', () => {
        const walk = atLantern();
        run(walk, 1, { act: true });
        const part = walk.lantern.progress;
        expect(part).toBeGreaterThan(0.2);
        run(walk, 0.5);
        expect(walk.lantern.progress).toBe(part);
        // Turned away, a hold does nothing.
        run(walk, 0.5, { act: true }, { yaw: walk.me.yaw + 2, pitch: 0 });
        expect(walk.lantern.progress).toBe(part);
        expect(run(walk, 4, { act: true }, { yaw: walk.lantern.bearing, pitch: 0 }).map((e) => e.type)).toContain('lit');
        expect(walk.leg).toBe('back');
    });

    test('SHOWS HER, standing in its light behind them, and she goes only when it goes dark', () => {
        const walk = atLantern();
        Object.assign(walk.her, { mode: 'coming', x: walk.me.x - 7, z: walk.me.z + 5 });
        run(walk, 4.2, { act: true });
        expect(walk.lantern.lit).toBe(true);
        expect(walk.her.mode).toBe('shown');
        expect(K.asideOf(walk, walk.her)).toBeGreaterThan(Math.PI * 0.6);
        run(walk, 1.5);
        const at = { x: walk.her.x, z: walk.her.z };
        expect(K.isLit(walk)).toBe(true);
        const yaw = toward(walk.me, walk.her);
        run(walk, 2, {}, { yaw, pitch: 0 });
        expect({ x: walk.her.x, z: walk.her.z }).toEqual(at);
        const events = run(walk, 1.2, {}, { yaw: yaw + 2.5, pitch: 0 }).map((e) => e.type);
        expect(events.indexOf('gutter')).toBeGreaterThanOrEqual(0);
        expect(events.indexOf('fled')).toBeGreaterThan(events.indexOf('gutter'));
    });
});

describe('what is heard', () => {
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

    test('the high note is nothing until she is coming, more of it the nearer she is, and little while she is lit', () => {
        const walk = meeting({ gap: 9, off: Math.PI, mode: 'waiting' });
        expect(K.dreadOf(walk)).toBe(0);
        walk.her.mode = 'coming';
        const far = K.dreadOf(walk);
        Object.assign(walk.her, { x: walk.me.x + 2, z: walk.me.z });
        const near = K.dreadOf(walk);
        expect(near).toBeGreaterThan(far);
        expect(near).toBeGreaterThan(0.9);
        walk.her.lit = true;
        expect(K.dreadOf(walk)).toBeLessThan(near * 0.4);
    });
});

describe('what is drawn', () => {
    test('one head at a time, her feet on the ground, facing whoever she is coming for', () => {
        const view = createWalkView(new THREE.Scene(), { mobile: true });
        const walk = meeting({ gap: 5 });
        for (const pose of [0, 1, 2]) {
            walk.her.look = pose;
            view.show(walk, 1);
            expect(view.her.heads.map(({ head }) => head.visible)).toEqual([0, 1, 2].map((i) => i === pose));
        }
        walk.her.look = 1;
        view.show(walk, 1);
        view.her.group.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(view.her.group);
        expect(Math.abs(box.min.y)).toBeLessThan(0.02);
        expect(box.max.y).toBeGreaterThan(1.6);
        const face = new THREE.Vector3(...view.her.heads[1].face).applyMatrix4(view.her.group.matrixWorld);
        expect(flat(face, walk.me)).toBeLessThan(flat(walk.her, walk.me));
        walk.her.mode = 'gone';
        view.show(walk, 1);
        expect(view.her.group.visible).toBe(false);
    });

    test('caught, her face is in the middle of the picture', () => {
        const scene = new THREE.Scene();
        const view = createWalkView(scene, { mobile: true });
        const walk = meeting({ gap: 1, off: 2 });
        const at = view.confront(walk);
        const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.05, 100);
        camera.rotation.order = 'YXZ';
        camera.position.set(walk.me.x, C.seat.eyeHeight, walk.me.z);
        camera.rotation.set(at.pitch, -at.yaw, 0);
        camera.updateMatrixWorld(true);
        scene.updateMatrixWorld(true);
        const face = new THREE.Vector3(...view.her.heads[2].face).applyMatrix4(view.her.group.matrixWorld).project(camera);
        expect(Math.abs(face.x)).toBeLessThan(0.05);
        expect(Math.abs(face.y)).toBeLessThan(0.08);
        expect(face.z).toBeLessThan(1);
    });
});
