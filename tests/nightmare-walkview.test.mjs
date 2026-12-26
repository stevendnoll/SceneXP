// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The walk, drawn (walkview.js, walkfigures.js, walkmaker.js, walkworker.js
 * and walktrees.js, 2026-12-24): the three figures made in pieces away from
 * the page, the lanterns, the trees that can be seen, and what a phone is
 * asked to draw. The rules are in tests/nightmare-walk.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const THREE = await loadRealThree();
globalThis.THREE = THREE;
const { NIGHTMARE_CONFIG } = await import('../www/nightmare/js/config.js');
const K = await import('../www/nightmare/js/walk.js');
const { buildWoods } = await import('../www/nightmare/js/woods.js');
const { buildScene, aimCamera } = await import('../www/nightmare/js/stage.js');
const { createWoodsView } = await import('../www/nightmare/js/woodsview.js');
const { createCampView } = await import('../www/nightmare/js/campview.js');
const { createFireView } = await import('../www/nightmare/js/fireview.js');
const { createEmberView } = await import('../www/nightmare/js/emberview.js');
const { createAirView } = await import('../www/nightmare/js/airview.js');
const { createWalkView } = await import('../www/nightmare/js/walkview.js');
const { createTreeCull } = await import('../www/nightmare/js/walktrees.js');
const { createFingers } = await import('../www/nightmare/js/fingers.js');
const { createWalkAir, nearCamp } = await import('../www/nightmare/js/walkair.js');
const { createStormView } = await import('../www/nightmare/js/stormview.js');
const { NIGHTMARE_LIGHTNING } = await import('../www/nightmare/js/config.js');
const { createMaker } = await import('../www/nightmare/js/walkmaker.js');
const F = await import('../www/nightmare/js/walkfigures.js');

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
function staged(list, { from = 1, share = 0.5, turn = 0, trip = K.firstTrip(W) } = {}) {
    const walk = K.createWalk(woods, C, { from, trip });
    const a = from ? walk.lanterns[from - 1] : W.start;
    const g = walk.goal;
    Object.assign(walk.me, { x: a.x + (g.x - a.x) * share, z: a.z + (g.z - a.z) * share, yaw: Math.atan2(g.x - a.x, a.z - g.z) + turn });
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
        expect(buffers).toHaveLength(piece.parts.length * 4);
        for (const part of piece.parts) expect(buffers).toContain(part.position.buffer);
    });
});

describe('a piece', () => {
    test('is whole: every corner it names is there, and its legs are one each side', () => {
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
            const legs = piece.parts.filter((part) => part.leg).map((part) => part.leg).sort();
            expect(legs).toEqual(job.look < 0 ? [-1, 1] : []);
            if (job.look >= 0) expect(piece.face[1]).toBeGreaterThan(1.3);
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
                figure.group.updateMatrixWorld(true);
                const box = new THREE.Box3().setFromObject(figure.levels[figure.level].node);
                expect(Math.abs(box.min.y)).toBeLessThan(0.04);
                expect(box.max.y).toBeGreaterThan(1.5);
                const face = new THREE.Vector3(...figure.levels[figure.level].heads[0].face).applyMatrix4(figure.group.matrixWorld);
                expect(flat(face, walk.me)).toBeLessThan(flat(walk.figures[who], walk.me));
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
            const { heads } = figure.levels.face;
            const face = new THREE.Vector3(...heads[heads.length - 1].face).applyMatrix4(figure.group.matrixWorld).project(camera);
            expect(Math.abs(face.x)).toBeLessThan(0.05);
            expect(Math.abs(face.y)).toBeLessThan(0.08);
            expect(face.z).toBeLessThan(1);
            expect(WHO.filter((one) => view.figures[one].group.visible)).toEqual([who]);
        }
    });

    test('only the lantern to walk toward glows, and the two nearest lit ones have the light', () => {
        const view = viewIn(new THREE.Scene(), () => false);
        const walk = K.createWalk(woods, C, { from: 3 });
        const lamps = view.show(walk, 1, { still: true });
        expect(view.lanterns.list.map((one) => one.glow.visible)).toEqual([true, true, true, true, false]);
        expect(lamps).toHaveLength(C.brand.most);
        const near = [...walk.lanterns.slice(0, 3)].sort((a, b) => flat(a, walk.me) - flat(b, walk.me));
        expect(lamps.map(({ x, z }) => ({ x, z }))).toEqual(near.slice(0, C.brand.most).map(({ x, z }) => ({ x, z })));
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
        const cull = createTreeCull(view);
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
                    if (flat(trunk, at) > 60) return;
                    const inPicture = [0, 1.5, 4, 8].some((y) => {
                        const p = new THREE.Vector3(trunk.x, y, trunk.z).project(camera);
                        return Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && p.z < 1;
                    });
                    if (inPicture && !has.has(was.slice(i * 16, i * 16 + 16).join())) missing += 1;
                });
            }
        }
        expect(missing).toBe(0);
        expect(most).toBeLessThan(total * 0.6);
    }, 60000);

    test('SEEN FROM A TREE, it is the visitor\'s beam that casts them, wherever that is (`bearer`)', () => {
        const { built, view } = scene();
        const cull = createTreeCull(view);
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
        const cull = createTreeCull(view);
        const { drawn, lit } = cull.update(spots[1], { yaw: 4, pitch: 0 }, built.camera);
        expect(lit).toBeGreaterThan(0);
        expect(lit).toBeLessThan(drawn / 2);
        const mesh = view.trees.find((one) => one.count > 0);
        const count = mesh.count;
        mesh.onBeforeShadow();
        expect(mesh.count).toBeLessThan(count);
        mesh.onAfterShadow();
        expect(mesh.count).toBe(count);
        // Everything drawn in the beam is at the front of the list.
        const turned = cull.update(spots[1], { yaw: 4, pitch: 0 }, built.camera);
        expect(turned).toEqual({ drawn, lit });
    });
});

test('FROM A LONG WAY OFF THE CAMP THROWS NO SHADOW IN A FLASHLIGHT, and there is less of it (2026-12-26), which is what pays for the smile up close: near it, it does', () => {
    const [things, pile] = [{ castShadow: true }, { castShadow: true }];
    const air = { group: { visible: true }, leaves: { mesh: { visible: true } } };
    const at = (off) => ({ x: C.fire.at.x + off, z: C.fire.at.z });
    const casts = [things, pile];
    expect(nearCamp(air, at(26), C, { casts })).toBe(false);
    expect([things.castShadow, pile.castShadow, air.group.visible]).toEqual([false, false, false]);
    expect(nearCamp(air, at(12), C, { casts })).toBe(true);
    expect([things.castShadow, pile.castShadow, air.group.visible]).toEqual([true, true, true]);
    // SEEN FROM A TREE it is still the visitor's flashlight that throws it.
    expect(nearCamp(air, at(26), C, { casts, from: at(12) })).toBe(false);
    expect([things.castShadow, air.group.visible]).toEqual([true, false]);
    // The leaves by the seat go too, and of the coals the hot ones stay.
    const fire = createFireView(new THREE.Scene(), C);
    const litter = { visible: true };
    const drawn = () => Math.min(fire.coals.geometry.drawRange.count, fire.coals.geometry.attributes.position.count);
    const all = fire.coals.geometry.attributes.position.count;
    nearCamp(air, at(26), C, { litter, coals: fire.coals });
    expect(litter.visible).toBe(false);
    expect(drawn()).toBe(all / 2);
    // (A coal is a whole number of these, and so none is cut in two.)
    expect((all / 2) % (all / C.fire.coals.count)).toBe(0);
    nearCamp(air, at(12), C, { litter, coals: fire.coals });
    expect([litter.visible, drawn()]).toEqual([true, all]);
});

test('A PHONE CAN DRAW IT, with two of them close, or all three at their heels: 60 draws and 100,000 triangles, as the game has', () => {
    const built = buildScene(C, { aspect: 9 / 19.5, mobile: true });
    const woodsView = createWoodsView(built.scene, C, woods, { mobile: true });
    const air = createAirView(built.scene, C, { mobile: true, woods });
    const fire = createFireView(built.scene, C);
    createEmberView(built.scene, C, { mobile: true });
    const campView = createCampView(built.scene, C, woods, { mobile: true });
    const view = viewIn(built.scene);
    const cull = createTreeCull(woodsView, { mobile: true });
    const fingers = createFingers(built.torch, W.hand);
    const weather = createWalkAir(built.scene, C, W, { mobile: true });
    const storm = createStormView(built.scene, built.camera, C, NIGHTMARE_LIGHTNING);
    const passes = (o) => (Array.isArray(o.material) ? o.geometry.groups.length : 1);
    const triangles = (o) => {
        if (!o.isMesh) return 0;
        const { index, attributes, drawRange } = o.geometry;
        return Math.min(drawRange.count, index ? index.count : attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1);
    };
    const { camera, torch } = built;
    const worst = { draws: 0, triangles: 0 };
    const drawn = new Set();
    // EITHER OF ANY TWO MAY BE THE NEAR ONE (until 2026-12-26 it was only ever
    // the one that is lighter to draw), and on any route there is (trip.js).
    // These are the ones with the most to draw of all those on the list.
    const pair = (one, two) => [[one, 4, 0.12], [two, 9, -0.15]];
    const route = (hand, turn) => {
        expect(hand > 0 ? W.trip.right : W.trip.left).toContain(turn);
        return { ...K.firstTrip(W), places: W.lantern.places.map(([degrees, out]) => [hand * (degrees + turn), out]) };
    };
    const [tight, wide, back] = [route(1, 24), route(1, 30), route(-1, -84)];
    const stagings = [
        ...[2, 4].flatMap((from) => [pair('her', 'smile'), pair('smile', 'her'), pair('blind', 'her')].map((list) => ({ from, shares: [0.1, 0.5, 0.9], list, on: true }))),
        { from: 4, shares: [0.3, 0.6], list: pair('smile', 'her'), on: true, sky: { rain: 1, gust: 1, flash: 1 }, trip: tight },
        { from: 4, shares: [0.6, 0.9], list: pair('her', 'smile'), on: true, sky: { rain: 1, gust: 1, flash: 1 }, trip: wide },
        { from: 3, shares: [0.05, 0.3], list: pair('her', 'smile'), on: true, sky: { rain: 1, gust: 1, flash: 1 }, trip: back },
        { from: 3, shares: [0.05, 0.3], list: pair('smile', 'blind'), on: true, trip: back },
        // THE RUN, and somebody looking back at all three with no light. And
        // the two of them at the edge of the firelight, with one.
        { from: 5, shares: [0.65, 0.75, 0.85], list: [['her', 2.6, 0.05], ['smile', 3.2, 0.3], ['blind', 3, -0.25]], on: false },
        { from: 5, shares: [0.9], list: [['her', 2.9, -0.4], ['smile', 2.9, 0.4]], on: true },
        // HER HAND OVER THE LIGHT, and the mist it falls on, with her behind.
        { from: 2, shares: [0.2, 0.3, 0.4], list: [['her', W.hand.back, Math.PI]], on: true, cover: 0.5 },
        // THE STORM, with the two of them and all of its rain and leaves.
        { from: 4, shares: [0.3, 0.6], list: pair('blind', 'her'), on: true, sky: { rain: 1, gust: 1, flash: 1 } }
    ];
    for (const { from, shares, list, on, cover = 0, sky = {}, trip } of stagings) for (const share of shares) for (let turn = 0; turn < 6.2; turn += 0.52) {
        const walk = staged(list, { from, share, turn, ...(trip ? { trip } : {}) });
        built.setTorch(on);
        fingers.show(cover);
        expect(torch.shadow.autoUpdate).toBe(on);
        view.show(walk, 1);
        // (With the weather there is on that stretch, all of it.)
        Object.assign(walk.sky, sky);
        const eye = { x: walk.me.x, y: W.eye, z: walk.me.z };
        weather.update(walk, { eye });
        // (It is raining, so there is no moon and no stars, and that is what
        // the rain is drawn with.)
        built.setCloud(walk.sky.cloud);
        nearCamp(air, eye, C, { casts: [campView.camp, woodsView.woodpile], litter: campView.litter, coals: fire.coals });
        // (A stroke, where there is one, in the middle of the picture.)
        storm.reset();
        if (sky.flash) storm.hold(C.lightning.attackSeconds, { bearing: walk.me.yaw, side: 1 });
        storm.sync(0);
        if (storm.bolt) storm.bolt.position.set(eye.x, 0, eye.z);
        if (sky.flash) expect(storm.bolt.visible).toBe(true);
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
    // (And the weather and the figures are in what was counted.)
    expect([...drawn].sort()).toEqual(['walk-leaves', 'walk-mist', 'walk-rain']);
    expect(worst.triangles).toBeGreaterThan(50000);
    expect(worst.draws).toBeLessThanOrEqual(60);
    expect(worst.triangles).toBeLessThanOrEqual(100000);
}, 60000);
