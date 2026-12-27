// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The walk, drawn (walkview.js, walkfigures.js, walkmaker.js, walkworker.js
 * and walktrees.js, 2026-12-24): the three figures made in pieces away from
 * the page, the lanterns, the trees that can be seen, and what a phone is
 * asked to draw. The rules are in tests/nightmare-walk.
 */
import { readFile } from 'node:fs/promises';
import { loadRealThree } from './helpers/real-three.mjs';

const THREE = await loadRealThree();
globalThis.THREE = THREE;
const { NIGHTMARE_CONFIG } = await import('../www/nightmare/js/config.js');
const K = await import('../www/nightmare/js/walk.js');
const { buildWoods } = await import('../www/nightmare/js/woods.js');
const { buildScene, aimCamera } = await import('../www/nightmare/js/stage.js');
const { createWoodsView } = await import('../www/nightmare/js/woodsview.js');
const { createCabinView } = await import('../www/nightmare/js/cabinview.js');
const { createFireView } = await import('../www/nightmare/js/fireview.js');
const { createEmberView } = await import('../www/nightmare/js/emberview.js');
const { createWalkView } = await import('../www/nightmare/js/walkview.js');
const { createTreeCull } = await import('../www/nightmare/js/walktrees.js');
const { createFingers } = await import('../www/nightmare/js/fingers.js');
const { createWalkAir } = await import('../www/nightmare/js/walkair.js');
const { createMaker } = await import('../www/nightmare/js/walkmaker.js');
const F = await import('../www/nightmare/js/walkfigures.js');
const { FACE, SIZE } = await import('../www/nightmare/js/stride.js');
const { BONES, moved } = await import('../www/nightmare/js/bones.js');

const C = K.walkRules(NIGHTMARE_CONFIG);
const W = K.WALK;
const woods = buildWoods(C.woods, C.camp);
const spots = K.lanternSpots(woods, C);
const WHO = ['her', 'smile', 'blind'];
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Every piece there is of a phone's figures, made the once. */
const pieces = new Map();
const pieceOf = (job) => {
    const key = [job.who, job.level, job.look].join();
    if (!pieces.has(key)) pieces.set(key, F.makePiece({ ...job, mobile: true }));
    return pieces.get(key);
};
/** A worker that answers when it is told to. */
class FakeWorker {
    constructor(url, options) {
        Object.assign(this, { url: String(url), options, jobs: [], heard: {}, ended: false });
        FakeWorker.last = this;
    }

    addEventListener(type, go) { this.heard[type] = go; }

    postMessage(job) { this.jobs.push(job); }

    terminate() { this.ended = true; }

    answer(which = () => true) {
        const now = this.jobs.filter(which);
        this.jobs = this.jobs.filter((job) => !now.includes(job));
        for (const job of now) this.heard.message({ data: pieceOf(job) });
    }
}
/** The walk's view, with everything made. */
function viewIn(scene, which) {
    const view = createWalkView(scene, { mobile: true, Kind: FakeWorker });
    FakeWorker.last.answer(which);
    return view;
}
/** A walk with some of them standing about: `[who, gap, off the view]`. */
function staged(list, { from = 1, share = 0.5, at = null, turn = 0, trip = K.firstTrip(W) } = {}) {
    const walk = K.createWalk(woods, C, { from, trip });
    const a = from ? walk.lanterns[from - 1] : W.start;
    const g = walk.goal;
    Object.assign(walk.me, { x: a.x + (g.x - a.x) * share, z: a.z + (g.z - a.z) * share, yaw: Math.atan2(g.x - a.x, a.z - g.z) + turn });
    if (at) Object.assign(walk.me, { x: at.x, z: at.z });
    for (const [who, gap, off = 0] of list) {
        const way = walk.me.yaw + off;
        K.stand(walk, walk.figures[who], { x: walk.me.x + Math.sin(way) * gap, z: walk.me.z - Math.cos(way) * gap }, 'coming');
    }
    return walk;
}
const shownHeads = (figure) => figure.levels[figure.level].heads.map(({ head }) => head.visible);

describe('the figures are made somewhere else', () => {
    test('all of the first of them, then the others from far off, and then what is close', () => {
        createMaker({ mobile: true, onPiece: () => {}, Kind: FakeWorker });
        const { url, options, jobs } = FakeWorker.last;
        expect(url).toMatch(/\/nightmare\/js\/walkworker\.min\.js$/);
        expect(options).toEqual({ type: 'module' });
        expect(jobs).toHaveLength(WHO.reduce((sum, who) => sum + F.jobsFor(who).length, 0));
        const last = (test) => jobs.reduce((at, job, i) => (test(job) ? i : at), -1);
        const first = (test) => jobs.findIndex(test);
        expect(last((job) => job.who === 'her')).toBeLessThan(first((job) => job.who !== 'her'));
        expect(last((job) => job.level === 'far')).toBeLessThan(first((job) => job.who !== 'her' && job.level !== 'far'));
        expect(jobs.every((job) => job.mobile)).toBe(true);
    });

    test('one can be met once it can be drawn from far off, and the page waits for the first of them only', async () => {
        const got = [];
        const maker = createMaker({ mobile: true, onPiece: (piece) => got.push(piece), Kind: FakeWorker });
        let told = false;
        maker.first().then(() => { told = true; });
        await Promise.resolve();
        expect([told, maker.ready('her')]).toEqual([false, false]);
        // (All of her: a body with no head is not somebody to meet.)
        FakeWorker.last.answer((job) => job.who === 'her' && job.level === 'far' && job.look < 2);
        await new Promise((go) => { setImmediate(go); });
        expect([told, maker.ready('her')]).toEqual([false, false]);
        FakeWorker.last.answer((job) => job.who === 'her' && job.level === 'far');
        await maker.first();
        expect(told).toBe(true);
        expect(WHO.map(maker.ready)).toEqual([true, false, false]);
        expect(got.every((piece) => piece.who === 'her')).toBe(true);
        FakeWorker.last.answer((job) => job.who === 'smile' && job.level === 'far');
        expect(WHO.map(maker.ready)).toEqual([true, true, false]);
        maker.dispose();
        expect(FakeWorker.last.ended).toBe(true);
    });

    test('with no worker, or one that will not start, they are made on the page', async () => {
        const got = [];
        const maker = createMaker({ mobile: true, onPiece: (piece) => got.push(piece), Kind: null });
        await maker.first();
        expect(got.map((piece) => [piece.who, piece.level, piece.look].join())).toEqual(F.jobsFor('her').map((job) => [job.who, job.level, job.look].join()));
        // (The others when they are wanted.)
        expect(maker.ready('smile')).toBe(true);
        expect(got.filter((piece) => piece.who === 'smile')).toHaveLength(F.jobsFor('smile').length);
        const failed = createMaker({ mobile: true, onPiece: () => {}, Kind: FakeWorker });
        FakeWorker.last.heard.error();
        await failed.first();
        expect(FakeWorker.last.ended).toBe(true);
        expect(failed.ready('her')).toBe(true);
        const none = createMaker({ mobile: true, onPiece: () => {}, Kind: class { constructor() { throw new Error('refused'); } } });
        await none.first();
    }, 60000);

    test('the worker answers a job with a piece, and hands it over and does not copy it', async () => {
        const sent = [];
        let hear = null;
        globalThis.self = { addEventListener: (type, go) => { hear = go; }, postMessage: (...args) => sent.push(args) };
        try {
            await import('../www/nightmare/js/walkworker.js');
            const [job] = F.jobsFor('blind', { mobile: true });
            hear({ data: job });
        } finally {
            delete globalThis.self;
        }
        const [[piece, buffers]] = sent;
        expect(piece).toMatchObject({ who: 'blind', level: 'far', look: -1 });
        // (With which bones carry each corner of it, bones.js.)
        expect(buffers).toHaveLength(piece.parts.length * 6);
        for (const part of piece.parts) for (const name of ['position', 'normal', 'color', 'index', 'bone', 'share']) expect(buffers).toContain(part[name].buffer);
    });
});

describe('a piece', () => {
    test('is whole: every corner it names is there, and it is one draw for each thing it is made of', () => {
        for (const who of WHO) for (const job of F.jobsFor(who)) {
            const piece = pieceOf(job);
            let wrong = 0;
            for (const part of piece.parts) {
                const corners = part.position.length / 3;
                if (part.normal.length !== corners * 3 || part.color.length !== corners * 3 || part.index.length % 3) wrong += 1;
                for (const i of part.index) if (i >= corners) wrong += 1;
                for (const v of part.position) if (!Number.isFinite(v)) wrong += 1;
            }
            expect(wrong).toBe(0);
            const names = piece.parts.map((part) => part.name);
            expect(new Set(names).size).toBe(names.length);
            if (job.look >= 0) expect(piece.face[1]).toBeGreaterThan({ her: 1.45, smile: 1.55, blind: 1.68 }[job.who]);
        }
    }, 60000);

    test('a phone\'s figure is a light one, and lighter still from far off', () => {
        for (const who of WHO) {
            const jobs = F.jobsFor(who);
            const most = (level) => pieceOf(jobs.find((job) => job.level === level && job.look < 0)).triangles
                + Math.max(...jobs.filter((job) => job.level === level && job.look >= 0).map((job) => pieceOf(job).triangles));
            expect(most('near')).toBeLessThan(25000);
            expect(most('far')).toBeLessThan(11000);
        }
    }, 60000);
});

/** From how low to how high one goes, as its bones have it. */
function reachOf(figure) {
    figure.group.updateMatrixWorld(true);
    const at = new THREE.Vector3();
    let [low, high] = [Infinity, -Infinity];
    figure.levels[figure.level].node.traverse((mesh) => {
        if (!mesh.isMesh || !mesh.parent.visible) return;
        for (let i = 0; i < mesh.geometry.attributes.position.count; i += 3) {
            const { y } = mesh.getVertexPosition(i, at).applyMatrix4(mesh.matrixWorld);
            [low, high] = [Math.min(low, y), Math.max(high, y)];
        }
    });
    return [low, high];
}
/** Its face, wherever its head has it. */
function faceOf(figure, look = 0, level = figure.level) {
    figure.group.updateMatrixWorld(true);
    return new THREE.Vector3(...moved(figure.pose[BONES.indexOf('head')], figure.levels[level].heads[look].face)).applyMatrix4(figure.group.matrixWorld);
}

describe('what is drawn', () => {
    test('one cut and one head at a time, feet on the ground, facing whoever it is coming for', () => {
        const view = viewIn(new THREE.Scene());
        for (const who of WHO) {
            const figure = view.figures[who];
            for (const gap of [12, 3]) {
                const walk = staged([[who, gap]]);
                const heads = F.HEADS[who].length;
                for (let pose = 0; pose < heads; pose++) {
                    walk.figures[who].look = pose;
                    view.show(walk, 1, { still: true });
                    expect(figure.level).toBe(gap > 6 ? 'far' : 'near');
                    expect(Object.values(figure.levels).filter((level) => level.node.visible)).toHaveLength(1);
                    expect(shownHeads(figure)).toEqual(Array.from({ length: heads }, (_, i) => i === pose));
                }
                walk.figures[who].look = 0;
                view.show(walk, 1, { still: true });
                const [low, high] = reachOf(figure);
                expect(Math.abs(low)).toBeLessThan(0.04);
                expect(high).toBeGreaterThan({ her: 1.5, smile: 1.7, blind: 1.9 }[who]);
                expect(flat(faceOf(figure), walk.me)).toBeLessThan(flat(walk.figures[who], walk.me));
            }
        }
        // And those who are nowhere are not drawn.
        view.show(staged([]), 1);
        expect(WHO.map((who) => view.figures[who].group.visible)).toEqual([false, false, false]);
    }, 60000);

    test('one that is only half made is drawn from far off, however near it is', () => {
        const view = viewIn(new THREE.Scene(), (job) => job.level === 'far');
        view.show(staged([['smile', 2]]), 1);
        expect(view.figures.smile.level).toBe('far');
        expect(view.figures.smile.group.visible).toBe(true);
    });

    test('WITH THE LIGHT OFF IT THE SMILE\'S EYES AND TEETH ARE STILL SEEN, and with it on they are lit by it', () => {
        const view = viewIn(new THREE.Scene());
        const walk = staged([['smile', 5]]);
        const { shining } = view.figures.smile;
        const kinds = () => new Set(shining.map(({ mesh }) => mesh.material.type));
        expect(new Set(shining.map(({ mesh }) => mesh.name)).size).toBeGreaterThanOrEqual(1);
        walk.figures.smile.lit = false;
        view.show(walk, 1);
        expect([...kinds()]).toEqual(['MeshBasicMaterial']);
        // Just, and no more than that.
        expect(Math.max(...shining.map(({ mesh }) => mesh.material.color.r))).toBeLessThan(0.4);
        walk.figures.smile.lit = true;
        view.show(walk, 1);
        expect([...kinds()]).not.toContain('MeshBasicMaterial');
        // Nobody else's are.
        expect(view.figures.her.shining).toEqual([]);
        expect(view.figures.blind.shining).toEqual([]);
    });

    test('caught, whoever it is, the face is in the middle of the picture and nobody else is in it', () => {
        const scene = new THREE.Scene();
        const view = viewIn(scene);
        for (const who of WHO) {
            const walk = staged([[who, 1, 2], [who === 'her' ? 'smile' : 'her', 2, 0]]);
            walk.by = who;
            view.show(walk, 1);
            const at = view.confront(walk);
            const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.05, 100);
            camera.rotation.order = 'YXZ';
            camera.position.set(walk.me.x, C.seat.eyeHeight, walk.me.z);
            camera.rotation.set(at.pitch, -at.yaw, 0);
            camera.updateMatrixWorld(true);
            scene.updateMatrixWorld(true);
            const figure = view.figures[who];
            const face = faceOf(figure, figure.levels.face.heads.length - 1, 'face').project(camera);
            expect(Math.abs(face.x)).toBeLessThan(0.05);
            expect(Math.abs(face.y)).toBeLessThan(0.08);
            expect(face.z).toBeLessThan(1);
            expect(WHO.filter((one) => view.figures[one].group.visible)).toEqual([who]);
            // (And as big in it, whoever's face is the bigger.)
            expect(at.range).toBeCloseTo(0.46 * FACE[who], 5);
            // (They are not made to look up at it. It has come down to them.)
            expect(Math.abs(at.pitch)).toBeLessThan(0.03);
        }
    });

    const topOf = (figure) => reachOf(figure)[1];

    test('A WOMAN, A THIN ONE AND A BIG MAN (Steve, 2026-12-26: "why do all of our figures look like women in dresses?"), each taller than the last, and the man bends until its face is level with whoever stands still for it', () => {
        const view = viewIn(new THREE.Scene());
        const tops = WHO.map((who) => {
            view.show(staged([[who, 8]]), 1, { still: true });
            return topOf(view.figures[who]);
        });
        // (One of them was a child for a day: "the small figure doesn't really work
        // as well, maybe we should drop that option.")
        expect(tops[1]).toBeGreaterThan(tops[0] * 1.08);
        expect(tops[2]).toBeGreaterThan(tops[1] * 1.1);
        expect(tops[2]).toBeGreaterThan(2.15);
        expect(tops[2]).toBeLessThan(2.4);
        // (Under the roof of the cabin, where it is at the last.)
        expect(tops[2]).toBeLessThan(C.camp.cabin.high);
        const walk = staged([['blind', W.blind.stop]]);
        const { blind } = walk.figures;
        blind.look = 1;
        let before = Infinity;
        for (const stoop of [0, 0.25, 0.5, 0.75, 1]) {
            blind.stoop = stoop;
            view.show(walk, 1 + stoop, { still: true });
            const face = faceOf(view.figures.blind, 1);
            // Down, and nearer, all the way.
            expect(face.y).toBeLessThan(before);
            before = face.y;
            if (stoop < 1) continue;
            expect(Math.abs(face.y - C.seat.eyeHeight)).toBeLessThan(0.2);
            // As near as the rules think it is, for their flashlight not to be
            // too much for it, and not so near that it is through them.
            expect(Math.abs(flat(face, walk.me) - (W.blind.stop - W.blind.leans))).toBeLessThan(0.12);
            expect(topOf(view.figures.blind)).toBeLessThan(2);
        }
    }, 60000);

    /** Where the bones of one are, as they are drawn. */
    const bonesOf = (figure) => figure.skeleton.bones.map(({ matrixWorld }) => [...matrixWorld.elements]);

    test('IT IS MOVED BY ITS BONES, all of what it has on together, and they are where its walk has them (stride.js)', () => {
        const view = viewIn(new THREE.Scene());
        const walk = staged([['blind', 5]]);
        const { blind } = walk.figures;
        blind.mind = 'hunt';
        const seen = [];
        for (let i = 0; i < 120; i++) {
            const way = Math.atan2(walk.me.x - blind.x, blind.z - walk.me.z);
            blind.x += Math.sin(way) * 0.01;
            blind.z -= Math.cos(way) * 0.01;
            blind.walked += 0.01;
            view.show(walk, i / 60);
            seen.push(bonesOf(view.figures.blind));
        }
        const { group, levels, skeleton, pose } = view.figures.blind;
        // What the graphics card is given is what the walk says.
        const at = new THREE.Vector3(0.1, 0.5, 0.02).applyMatrix4(skeleton.bones[BONES.indexOf('shinL')].matrixWorld);
        expect(at.distanceTo(new THREE.Vector3(...moved(pose[BONES.indexOf('shinL')], [0.1, 0.5, 0.02])))).toBeLessThan(1e-6);
        // Every one of them moves.
        BONES.forEach((name, k) => {
            const y = seen.slice(60).map((all) => all[k][13] + all[k][14]);
            expect(Math.max(...y) - Math.min(...y)).toBeGreaterThan(0.003);
        });
        expect(flat(group.position, blind)).toBeLessThan(1e-9);
        levels.near.node.traverse((mesh) => {
            if (!mesh.isMesh) return;
            expect(mesh.skeleton).toBe(skeleton);
            expect(mesh.bindMode).toBe(THREE.DetachedBindMode);
            // (Or three goes over every corner of it to find out how big it is.)
            expect(mesh.boundingSphere.radius).toBeGreaterThan(1);
        });
    }, 60000);

    test('A PICTURE ON ITS OWN HAS THEM IN THE MIDDLE OF A STEP, for having been told what they did just before it (`lead`)', () => {
        const view = viewIn(new THREE.Scene());
        const at = (i) => {
            const walk = staged([['blind', 5]]);
            Object.assign(walk.figures.blind, { mode: 'running', z: walk.figures.blind.z + i * 0.05, walked: 20 + i * 0.05 });
            return walk;
        };
        const apart = () => {
            const [l, r] = ['L', 'R'].map((side) => moved(view.figures.blind.pose[BONES.indexOf(`foot${side}`)], [0, 0, 0])[2]);
            return Math.abs(l - r);
        };
        view.show(at(40), 9);
        expect(apart()).toBeLessThan(0.1);
        view.lead(Array.from({ length: 36 }, (_, i) => [at(i + 4), 20 + i / 60]));
        view.show(at(40), 20 + 36 / 60);
        expect(apart()).toBeGreaterThan(0.2);
    }, 60000);

    test('NO PART OF ONE IS EVER LEFT OUT FOR BEING OUT OF THE PICTURE WHEN IT IS IN IT: it is all in the room it is said to take up, standing, running or bent', () => {
        const view = viewIn(new THREE.Scene());
        for (const who of WHO) {
            const walk = staged([[who, 5]]);
            const figure = view.figures[who];
            const one = walk.figures[who];
            one.mode = 'running';
            let most = 0;
            let room = null;
            for (let i = 0; i < 150; i++) {
                one.x += 0.07;
                one.walked += 0.07;
                one.stoop = who === 'blind' && i > 130 ? 1 : 0;
                view.show(walk, 20 + i / 60);
                if (i % 24 !== 23 && i !== 149) continue;
                figure.levels[figure.level].node.traverse((mesh) => {
                    if (!mesh.isMesh || !mesh.parent.visible) return;
                    room = mesh.boundingSphere;
                    const at = new THREE.Vector3();
                    for (let c = 0; c < mesh.geometry.attributes.position.count; c += 5) most = Math.max(most, mesh.getVertexPosition(c, at).distanceTo(room.center));
                });
            }
            expect(most).toBeGreaterThan(0.8);
            expect(most).toBeLessThan(room.radius);
        }
    }, 60000);

    test('A LIGHT STOPS HER AS SHE IS, with a foot dragging, and she is not seen to straighten up in it', () => {
        const view = viewIn(new THREE.Scene());
        const walk = staged([['her', 11]]);
        const { her } = walk.figures;
        const go = (t, still = false) => {
            const way = Math.atan2(walk.me.x - her.x, her.z - walk.me.z);
            her.x += Math.sin(way) * 2 / 60;
            her.z -= Math.cos(way) * 2 / 60;
            her.walked += 2 / 60;
            view.show(walk, t, { still });
        };
        view.show(walk, 0);
        for (let i = 1; i <= 200; i++) go(i / 60);
        const found = bonesOf(view.figures.her);
        her.lit = true;
        for (let i = 1; i < 120; i++) {
            view.show(walk, (200 + i) / 60);
            expect(bonesOf(view.figures.her)).toEqual(found);
        }
        // PUT SOMEWHERE ELSE SHE IS THERE AT ONCE, in it or not.
        for (const lit of [true, false]) {
            K.stand(walk, her, { x: walk.me.x + 2 + Number(lit), z: walk.me.z + 1 }, 'shown');
            her.lit = lit;
            view.show(walk, 6.6);
            expect(flat(view.figures.her.group.position, her)).toBeLessThan(1e-9);
            expect(bonesOf(view.figures.her)).not.toEqual(found);
        }
    }, 60000);

    test('NOBODY HAS TO BE TOLD WHICH LANTERN IS NOT LIT (Steve, 2026-12-26): it is dimmer, redder and smaller than any that is, from as far off, and it breathes', () => {
        const view = viewIn(new THREE.Scene(), () => false);
        /** How one looks from `off` meters: its light, how red that is, how wide. */
        const seen = (from, i, off, t, still = false) => {
            const walk = K.createWalk(woods, C, { from });
            const L = walk.lanterns[i];
            view.show(walk, t, { still, eye: { x: L.x + off, y: 1.6, z: L.z } });
            const { r, g } = view.lanterns.list[i].glow.material.color;
            return { light: r, red: r / g, wide: view.lanterns.list[i].glow.scale.x };
        };
        const times = Array.from({ length: 40 }, (_, k) => k * 0.1);
        for (const off of [6, 12, 20, 30]) for (const from of [1, 2, 3, 4]) {
            const lit = times.map((t) => seen(from, from - 1, off, t));
            const next = times.map((t) => seen(from, from, off, t));
            const [least, most] = [Math.min(...next.map((one) => one.light)), Math.max(...next.map((one) => one.light))];
            // At its brightest it has under a third of the light of one that is lit.
            expect(most).toBeLessThan(Math.min(...lit.map((one) => one.light)) / 3);
            expect(next[0].wide).toBeLessThan(lit[0].wide * 0.6);
            expect(next[0].red).toBeGreaterThan(lit[0].red * 1.8);
            // All but out, and back. The lit one only flickers.
            expect(least).toBeLessThan(most / 5);
            expect(Math.max(...lit.map((one) => one.light)) / Math.min(...lit.map((one) => one.light))).toBeLessThan(1.15);
            // (Steady for whoever has asked for less to move, and never out.)
            const still = times.map((t) => seen(from, from, off, t, true).light);
            expect(new Set(still).size).toBe(1);
            expect(still[0]).toBeGreaterThan(least);
        }
        // THE FIRST IS THE ONE THAT HAS TO BE SEEN FROM THE DOOR, and there is
        // none that is lit to take it for.
        const first = times.map((t) => seen(0, 0, 21, t));
        expect(Math.min(...first.map((one) => one.light))).toBeGreaterThan(0.4);
        expect(first[0].wide).toBeGreaterThan(1.9);
    });

    test('A LANTERN HANGS FROM ITS POST, and no part of one is in the air (Steve, 2026-12-27: "the rope/chain doesn\'t reach/touch the lantern ring, so it looks like the lanterns are just floating")', () => {
        const scene = new THREE.Scene();
        // (All of what is iron: it is the one part that throws a shadow.)
        const { geometry } = viewIn(scene).lanterns.list[0].group.children.find((one) => one.castShadow);
        const p = geometry.attributes.position.array;
        const corner = (i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];
        const near = 0.006;
        const cell = (at) => at.map((v) => Math.round(v / near));
        // What is made of triangles that share corners is one part.
        const parent = Array.from({ length: p.length / 9 }, (_, i) => i);
        const top = (i) => { while (parent[i] !== i) i = parent[i]; return i; };
        const corners = new Map();
        for (let i = 0; i < p.length / 3; i++) {
            const key = corner(i).map((v) => v.toFixed(5)).join();
            const one = Math.floor(i / 3);
            if (corners.has(key)) parent[top(one)] = top(corners.get(key));
            else corners.set(key, one);
        }
        expect(new Set(parent.map((_, i) => top(i))).size).toBeGreaterThan(8);
        // And parts that come within a few millimeters of each other touch.
        const space = new Map();
        const all = [];
        for (let t = 0; t < parent.length; t++) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
            const [from, to] = [corner(t * 3 + a), corner(t * 3 + b)];
            const steps = Math.max(1, Math.ceil(Math.hypot(...from.map((v, i) => to[i] - v)) / near));
            for (let k = 0; k <= steps; k++) all.push([t, from.map((v, i) => v + (to[i] - v) * k / steps)]);
        }
        for (const [t, at] of all) {
            const [x, y, z] = cell(at);
            for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
                const other = space.get([x + i, y + j, z + k].join());
                if (other !== undefined) parent[top(t)] = top(other);
            }
            if (!space.has([x, y, z].join())) space.set([x, y, z].join(), t);
        }
        expect(new Set(parent.map((_, i) => top(i))).size).toBe(1);
    });

    test('only the lantern to walk toward glows, and the two nearest lit ones have the light', () => {
        const view = viewIn(new THREE.Scene(), () => false);
        const walk = K.createWalk(woods, C, { from: 3 });
        const lamps = view.show(walk, 1, { still: true });
        expect(view.lanterns.list.map((one) => one.glow.visible)).toEqual([true, true, true, true, false]);
        expect(lamps).toHaveLength(C.lamps.most);
        const near = [...walk.lanterns.slice(0, 3)].sort((a, b) => flat(a, walk.me) - flat(b, walk.me));
        expect(lamps.map(({ x, z }) => ({ x, z }))).toEqual(near.slice(0, C.lamps.most).map(({ x, z }) => ({ x, z })));
        const last = K.createWalk(woods, C, { from: 5 });
        expect(view.show(last, 1)).toEqual([]);
        expect(view.lanterns.list.some((one) => one.glow.visible)).toBe(false);
    });
});

describe('only the trees that can be seen', () => {
    const scene = () => {
        const built = buildScene(C, { aspect: 16 / 9, mobile: false });
        return { built, view: createWoodsView(built.scene, C, woods) };
    };

    test('NOT ONE IS MISSING from the picture, whichever way they look, and those behind are not drawn', () => {
        const { built, view } = scene();
        const all = view.trees.map((mesh) => ({ mesh, trunks: mesh.userData.trunks, was: mesh.instanceMatrix.array.slice() }));
        const cull = createTreeCull(view, C.night.fog);
        const { camera } = built;
        const total = all.reduce((sum, { trunks }) => sum + trunks.length, 0);
        let missing = 0;
        let most = 0;
        for (const at of [W.start, spots[1], spots[3]]) for (let yaw = 0; yaw < 6.2; yaw += 0.7) for (const pitch of [-0.6, 0, 0.5]) {
            aimCamera(camera, yaw, pitch);
            camera.position.set(at.x, W.eye, at.z);
            camera.updateMatrixWorld(true);
            const { drawn } = cull.update(at, { yaw, pitch }, camera);
            if (pitch === 0) most = Math.max(most, drawn);
            for (const { mesh, trunks, was } of all) {
                const has = new Set();
                for (let i = 0; i < mesh.count; i++) has.add(mesh.instanceMatrix.array.slice(i * 16, i * 16 + 16).join());
                trunks.forEach((trunk, i) => {
                    // (AND THOSE THE FOG HAS ALL OF ARE NOT DRAWN AT ALL.)
                    if (flat(trunk, at) > C.night.fog.far) return;
                    const inPicture = [0, 1.5, 4, 8].some((y) => {
                        const p = new THREE.Vector3(trunk.x, y, trunk.z).project(camera);
                        return Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && p.z < 1;
                    });
                    if (inPicture && !has.has(was.slice(i * 16, i * 16 + 16).join())) missing += 1;
                });
            }
        }
        expect(missing).toBe(0);
        expect(most).toBeLessThan(total * 0.12);
    }, 60000);

    test('SEEN FROM A TREE, it is the visitor\'s beam that casts them, wherever that is (`bearer`)', () => {
        const { built, view } = scene();
        const cull = createTreeCull(view, C.night.fog);
        const facing = { yaw: 4, pitch: 0 };
        const own = cull.update(spots[1], facing, built.camera);
        expect(cull.update(spots[1], facing, built.camera, { ...spots[1], yaw: 4 })).toEqual(own);
        // The same picture, with the flashlight pointed the other way, or
        // carried off out of it.
        const away = cull.update(spots[1], facing, built.camera, { ...spots[1], yaw: 4 + Math.PI });
        expect(away.drawn).toBe(own.drawn);
        expect(away.lit).toBeLessThan(own.lit);
        expect(cull.update(spots[1], facing, built.camera, { x: 400, z: 400, yaw: 0 }).lit).toBe(0);
    });

    test('and only those in the beam are asked for a shadow', () => {
        const { built, view } = scene();
        const cull = createTreeCull(view, C.night.fog);
        const { drawn, lit } = cull.update(spots[1], { yaw: 4, pitch: 0 }, built.camera);
        expect(lit).toBeGreaterThan(0);
        // (There are so few in the fog that most of them are in the beam.)
        expect(lit).toBeLessThan(drawn);
        // (Of all the kinds of them together: one kind may be in it altogether.)
        const some = view.trees.filter((one) => one.count > 0);
        const [mesh] = some;
        const { count } = mesh;
        const casts = some.reduce((sum, one) => { one.onBeforeShadow(); const n = one.count; one.onAfterShadow(); return sum + n; }, 0);
        expect(casts).toBe(lit);
        mesh.onBeforeShadow();
        mesh.onAfterShadow();
        expect(mesh.count).toBe(count);
        // Everything drawn in the beam is at the front of the list.
        const turned = cull.update(spots[1], { yaw: 4, pitch: 0 }, built.camera);
        expect(turned).toEqual({ drawn, lit });
    });
});

test('A PHONE CAN DRAW IT, with two of them close, or all three at their heels: 60 draws and 100,000 triangles, OUT IN THE FOG AND IN THE CABIN', () => {
    const built = buildScene(C, { aspect: 9 / 19.5, mobile: true });
    const woodsView = createWoodsView(built.scene, C, woods, { mobile: true });
    const fire = createFireView(built.scene, C);
    const embers = createEmberView(built.scene, C, { mobile: true });
    const cabinView = createCabinView(built.scene, C);
    const view = viewIn(built.scene);
    const cull = createTreeCull(woodsView, C.night.fog);
    const fingers = createFingers(built.torch, W.hand);
    const weather = createWalkAir(built.scene, C, W, { mobile: true });
    const passes = (o) => (Array.isArray(o.material) ? o.geometry.groups.length : 1);
    const triangles = (o) => {
        if (!o.isMesh) return 0;
        const { index, attributes, drawRange } = o.geometry;
        return Math.min(drawRange.count, index ? index.count : attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1);
    };
    const { camera, torch } = built;
    const worst = { draws: 0, triangles: 0 };
    const drawn = new Set();
    let faint = 0;
    // EITHER OF ANY TWO MAY BE THE NEAR ONE (until 2026-12-26 it was only ever
    // the one that is lighter to draw), and on any route there is (trip.js).
    // These are the ones with the most to draw of all those on the list.
    const pair = (one, two) => [[one, 4, 0.12], [two, 9, -0.15]];
    const route = (hand, way) => ({ ...K.firstTrip(W), hand, way, places: (hand > 0 ? W.trip.right : W.trip.left)[way] });
    const [tight, wide, back] = [route(1, 5), route(1, 8), route(-1, 2)];
    const stagings = [
        ...[2, 4].flatMap((from) => [pair('her', 'smile'), pair('smile', 'her'), pair('blind', 'her')].map((list) => ({ from, shares: [0.1, 0.5, 0.9], list, on: true }))),
        { from: 4, shares: [0.3, 0.6], list: pair('smile', 'her'), on: true, sky: { rain: 1, gust: 1, flash: 1 }, trip: tight },
        { from: 4, shares: [0.6, 0.9], list: pair('her', 'smile'), on: true, sky: { rain: 1, gust: 1, flash: 1 }, trip: wide },
        { from: 3, shares: [0.05, 0.3], list: pair('her', 'smile'), on: true, sky: { rain: 1, gust: 1, flash: 1 }, trip: back },
        { from: 3, shares: [0.05, 0.3], list: pair('smile', 'blind'), on: true, trip: back },
        // THE RUN, and somebody looking back at all three with no light, as far
        // as the doorstep of the cabin.
        { from: 5, shares: [0.5, 0.75, 0.9, 0.97], list: [['her', 2.6, 0.05], ['smile', 3.2, 0.3], ['blind', 3, -0.25]], on: false },
        // IN THE CABIN: the two of them outside of the door with the
        // flashlight on them, and the one behind them, with the fire.
        { from: 5, at: W.end.stands, list: [['her', 4.6, 0.16], ['smile', 4.8, -0.16]], on: true, door: 1 },
        { from: 5, at: W.end.stands, list: [['blind', 1.6, 0]], on: true, door: 0 },
        // And as they wake there, and go out of it with her in front of them.
        { from: 0, shares: [0, 0.1, 0.25], list: [['her', 5, 0.1]], on: true, door: 1 },
        // HER HAND OVER THE LIGHT, and the mist it falls on, with her behind.
        { from: 2, shares: [0.2, 0.3, 0.4], list: [['her', W.hand.back, Math.PI]], on: true, cover: 0.5 },
        // THE STORM, with the two of them and all of its rain and leaves.
        { from: 4, shares: [0.3, 0.6], list: pair('blind', 'her'), on: true, sky: { rain: 1, gust: 1, flash: 1 } }
    ];
    for (const { from, shares = [0], at = null, list, on, cover = 0, sky = {}, trip, door = 1 } of stagings) for (const share of shares) for (let turn = 0; turn < 6.2; turn += 0.52) {
        const walk = staged(list, { from, share, at, turn, ...(trip ? { trip } : {}) });
        walk.door = door;
        // (WHOEVER ELSE IS OUT IN THE FOG, shapes.js: all that there may be on
        // that stretch, which is nobody with the outline of one who is there.)
        walk.shapes.list = WHO.filter((who) => !list.some(([one]) => one === who)).slice(0, W.shapes.most[from]).map((who, id) => ({
            id, who, mode: 'walking', x: walk.me.x + Math.sin(walk.me.yaw + id * 0.2) * 9.5, z: walk.me.z - Math.cos(walk.me.yaw + id * 0.2) * 9.5, yaw: 0, walked: 0, part: 1
        }));
        faint = Math.max(faint, walk.shapes.list.length);
        built.setTorch(on);
        fingers.show(cover);
        expect(torch.shadow.autoUpdate).toBe(on);
        view.show(walk, 1);
        // (With the weather there is on that stretch, all of it.)
        Object.assign(walk.sky, sky);
        const eye = { x: walk.me.x, y: W.eye, z: walk.me.z };
        weather.update(walk, { eye });
        // (As walkplay.js has it: the fire is not drawn from where the cabin is
        // not.)
        const near = cabinView.update(eye, { open: door, shimmer: 1 });
        fire.group.visible = near;
        embers.points.visible = near;
        // (A stroke is only the fog gone white: it is a light, and no draw.)
        built.setFlash(sky.flash || 0, walk.me.yaw);
        aimCamera(camera, walk.me.yaw, 0);
        camera.position.set(walk.me.x, W.eye, walk.me.z);
        cull.update(walk.me, walk.me, camera);
        camera.updateProjectionMatrix();
        built.scene.updateMatrixWorld(true);
        camera.updateMatrixWorld(true);
        const seen = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
        torch.shadow.updateMatrices(torch);
        const beam = torch.shadow.getFrustum();
        const now = { draws: 0, triangles: 0 };
        const add = (o) => {
            if (o.isInstancedMesh && !o.count) return;
            now.draws += passes(o);
            now.triangles += triangles(o);
        };
        built.scene.traverseVisible((o) => {
            if (!o.isMesh && !o.isPoints && !o.isLine) return;
            for (const [name, there] of [['walk-mist', walk.sky.mist], ['walk-leaves', walk.sky.leaves], ['walk-rain', walk.sky.rain]]) if (o.name === name && there > 0) drawn.add(name);
            if (!o.frustumCulled || seen.intersectsObject(o)) add(o);
            if (on && o.castShadow && (!o.frustumCulled || beam.intersectsObject(o))) {
                o.onBeforeShadow();
                add(o);
                o.onAfterShadow();
            }
        });
        for (const key of Object.keys(worst)) worst[key] = Math.max(worst[key], now[key]);
    }
    expect(faint).toBeGreaterThan(0);
    // (And the weather and the figures are in what was counted.)
    expect([...drawn].sort()).toEqual(['walk-leaves', 'walk-mist', 'walk-rain']);
    expect(worst.triangles).toBeGreaterThan(50000);
    expect(worst.draws).toBeLessThanOrEqual(60);
    expect(worst.triangles).toBeLessThanOrEqual(100000);
}, 60000);

test('EVERY VIEW THE PAGE MAKES IS COUNTED ABOVE: one that main.js or walkplay.js builds and this does not is a cost nobody sees', async () => {
    const read = (name) => readFile(new URL(name, import.meta.url), 'utf8');
    const made = new Set();
    for (const name of ['main', 'walkplay']) for (const [, one] of (await read(`../www/nightmare/js/${name}.js`)).matchAll(/= (create(?:\w+View|WalkAir|Fingers|TreeCull))\(/g)) made.add(one);
    expect([...made].sort()).toEqual([
        'createCabinView', 'createEmberView', 'createFingers', 'createFireView', 'createStormView', 'createTreeCull', 'createWalkAir', 'createWalkView', 'createWoodsView'
    ]);
    // (The storm is a light and a level, and draws nothing: it is given no
    // scene to put anything in.)
    expect(await read('../www/nightmare/js/main.js')).toContain('createStormView(rules, NIGHTMARE_LIGHTNING,');
    const mine = (await read('./nightmare-walkview.test.mjs')).split("test('A PHONE CAN DRAW IT")[1].split("\ntest('EVERY VIEW")[0];
    for (const one of made) if (!['createStormView', 'createWalkView'].includes(one)) expect(`${one} ${mine.includes(`${one}(`)}`).toBe(`${one} true`);
    expect(mine).toContain('viewIn(built.scene)');
});
