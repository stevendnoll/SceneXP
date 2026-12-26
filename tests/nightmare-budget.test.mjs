// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * What a frame of the campfire costs, counted (specs/nightmare PLANNING 14).
 *
 * THE WORST FRAME THERE IS. Everything the page ever puts in the scene is
 * built here on real three.js, as main.js builds it, with the most of them
 * any night has standing in a ring round the seat, every eye alight, sticks
 * on the ground, a flare up, rain, leaves and sparks. Then the view is
 * turned all the way round, and what three.js would draw is counted: each
 * mesh in the view, and each that casts into the beam's shadow map again.
 *
 * There is no GPU here. How long a frame takes is read on a real phone
 * (TASKS N10). What is held is the number of things asked of one.
 */
import { readFile } from 'node:fs/promises';
import { loadRealThree } from './helpers/real-three.mjs';

const { NIGHTMARE_CONFIG: C, NIGHTMARE_LIGHTNING } = await import('../www/nightmare/js/config.js');
const W = await import('../www/nightmare/js/woods.js');
const S = await import('../www/nightmare/js/stage.js');
const { createWoodsView } = await import('../www/nightmare/js/woodsview.js');
const { createWatcherView } = await import('../www/nightmare/js/watcherview.js');
const { createAirView } = await import('../www/nightmare/js/airview.js');
const { createFireView } = await import('../www/nightmare/js/fireview.js');
const { createEmberView } = await import('../www/nightmare/js/emberview.js');
const { createPyreView } = await import('../www/nightmare/js/pyreview.js');
const { createCampView } = await import('../www/nightmare/js/campview.js');
const { createBrandView } = await import('../www/nightmare/js/brandview.js');
const { createHandView } = await import('../www/nightmare/js/handview.js');
const { createFlareView } = await import('../www/nightmare/js/flareview.js');
const { createStormView } = await import('../www/nightmare/js/stormview.js');

const DEG = Math.PI / 180;
const BUDGET = { desktop: { draws: 80, triangles: 200000 }, phone: { draws: 60, triangles: 100000 } };
const MOST = Math.max(...Object.values(C.levels).map((level) => level.arrivals.length));

let THREE;

beforeAll(async () => {
    THREE = await loadRealThree();
    globalThis.THREE = THREE;
});
afterAll(() => {
    delete globalThis.THREE;
});

/** Everything in the scene at once. Each view is made as main.js makes it,
 *  in its order: the first test holds the two lists to each other. */
const VIEWS = {
    createWoodsView: (b, woods, mobile) => createWoodsView(b.scene, C, woods, { mobile }),
    // (With their eyes coming on with a step, as the page has them:
    // it is the same two draws.)
    createWatcherView: (b) => createWatcherView(b.scene, C, { lurch: true }),
    createAirView: (b, woods, mobile) => createAirView(b.scene, C, { mobile, woods }),
    createFireView: (b) => createFireView(b.scene, C),
    createEmberView: (b, woods, mobile) => createEmberView(b.scene, C, { mobile }),
    createPyreView: (b) => createPyreView(b.scene, C),
    createCampView: (b, woods, mobile) => createCampView(b.scene, C, woods, { mobile }),
    createBrandView: (b) => createBrandView(b.scene, C),
    createHandView: (b) => createHandView(b.scene, C),
    createFlareView: (b) => createFlareView(b.scene, C),
    createStormView: (b, woods, mobile) => createStormView(b.scene, b.camera, C, NIGHTMARE_LIGHTNING, { seed: 1, mobile })
};

function worst({ mobile, aspect }) {
    const built = S.buildScene(C, { aspect, mobile });
    const woods = W.buildWoods(C.woods, C.camp);
    const views = Object.fromEntries(Object.entries(VIEWS).map(([name, make]) => [name, make(built, woods, mobile)]));
    const watchers = views.createWatcherView;
    watchers.place(Array.from({ length: MOST }, (_, i) => ({ ...W.pointAt(i / MOST * Math.PI * 2, 6), pose: 'reach', leg: null, seed: 1009 + i })));
    watchers.setShine(1);
    // Every bat out, and (though no night has both) every one of them
    // alight as a morning has them.
    views.createAirView.bats.update(0, { yaw: 0, pitch: 0, torch: true, fuel: 1 }, 99);
    views.createPyreView.update(0, Array.from({ length: MOST }, (_, i) => ({ ...W.pointAt(i / MOST * Math.PI * 2, 6), size: 1, seed: 1009 + i, flame: 1 })));
    // Nothing is out of sight for want of its moment: everything that is
    // ever shown is shown.
    built.scene.traverse((object) => { object.visible = true; });
    return { ...built, views };
}

const passesOf = (object) => (Array.isArray(object.material) ? object.geometry.groups.length : 1);
const trianglesOf = (object) => {
    if (!object.isMesh) return 0;
    const { index, attributes } = object.geometry;
    return (index ? index.count : attributes.position.count) / 3 * (object.isInstancedMesh ? object.count : 1);
};

/** What is drawn with the view at `yaw`: `{ draws, shadows, triangles }`. */
function frameAt({ scene, camera, torch }, yaw, pitch = 0) {
    S.aimCamera(camera, yaw, pitch);
    camera.updateProjectionMatrix();
    scene.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    const frustumOf = (eye) => new THREE.Frustum().setFromProjectionMatrix(
        new THREE.Matrix4().multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse)
    );
    const seen = frustumOf(camera);
    torch.shadow.updateMatrices(torch);
    const beam = torch.shadow.getFrustum();
    const count = { draws: 0, shadows: 0, triangles: 0 };
    scene.traverse((object) => {
        if (!object.isMesh && !object.isPoints && !object.isLine) return;
        const within = (frustum) => !object.frustumCulled || frustum.intersectsObject(object);
        if (within(seen)) {
            count.draws += passesOf(object);
            count.triangles += trianglesOf(object);
        }
        if (object.castShadow && within(beam)) {
            count.draws += passesOf(object);
            count.shadows += passesOf(object);
            count.triangles += trianglesOf(object);
        }
    });
    return count;
}

/** The costliest frame, the view turned all the way round. */
function costliest(world) {
    const most = { draws: 0, shadows: 0, triangles: 0 };
    for (let yaw = 0; yaw < 360; yaw += 10) {
        for (const pitch of [-20, 4]) {
            const frame = frameAt(world, yaw * DEG, pitch * DEG);
            for (const name of Object.keys(most)) most[name] = Math.max(most[name], frame[name]);
        }
    }
    return most;
}

describe('what a frame costs', () => {
    test('EVERY VIEW THE PAGE MAKES IS COUNTED HERE: one that main.js builds and this does not is a cost nobody sees', async () => {
        const source = await readFile(new URL('../www/nightmare/js/main.js', import.meta.url), 'utf8');
        const made = [...new Set([...source.matchAll(/= (?:[^;\n]*\? )?(create\w+View)\(/g)].map((match) => match[1]))];
        // (The three figures to choose between are fetched and built only for
        // a local address that asks, `?figure=`: no visitor pays for them. AND
        // THE CABIN IS THE WALK'S, in place of the camp: it is counted there,
        // tests/nightmare-walkview.)
        expect(made.filter((name) => !['createStrangerView', 'createCabinView'].includes(name)).sort()).toEqual(Object.keys(VIEWS).sort());
    });

    test('a desktop, at its worst, is inside the budget', () => {
        const most = costliest(worst({ mobile: false, aspect: 16 / 9 }));
        expect(most.draws).toBeLessThan(BUDGET.desktop.draws);
        expect(most.triangles).toBeLessThan(BUDGET.desktop.triangles);
        // It was a worst case: they were in it, and in the shadows.
        expect(most.shadows).toBeGreaterThan(1);
        expect(most.triangles).toBeGreaterThan(40000);
    });

    test('and a phone, held either way', () => {
        for (const aspect of [9 / 19.5, 19.5 / 9]) {
            const most = costliest(worst({ mobile: true, aspect }));
            expect(most.draws).toBeLessThan(BUDGET.phone.draws);
            expect(most.triangles).toBeLessThan(BUDGET.phone.triangles);
        }
    });

    test('ONE MORE OF THEM IS ONE MORE DRAW AND ONE MORE SHADOW, however many tones it is cut in', () => {
        const { views } = worst({ mobile: false, aspect: 16 / 9 });
        const meshes = views.createWatcherView.group.children;
        expect(meshes).toHaveLength(MOST);
        for (const mesh of meshes) expect(passesOf(mesh)).toBe(1);
        // And the whole camp is one, with its leaves as one more.
        expect(views.createCampView.group.children.map(passesOf)).toEqual([1, 1]);
    });
});
