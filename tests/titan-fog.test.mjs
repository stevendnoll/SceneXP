// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The fog, the sky and the things in the scene, held together on real
 * three.js (www/titan/js/stage.js and what is built into its scene).
 *
 * A titan dissolves into the fog only if the fog, the sky behind it and the
 * far ground are the same color on the screen, and only if nothing in the
 * scene is quietly exempt. So this suite builds the whole gray-box scene
 * and walks it: every material either takes scene fog or is on the short
 * list of things that fade themselves, and the sky is the fog's own color
 * as high as a titan can reach.
 *
 * There is no GPU here, so nothing is drawn. What a shader will do is held
 * by its text ("GLSL is a string under test"), and color by arithmetic.
 */
import { readFile } from 'node:fs/promises';
import { loadRealThree } from './helpers/real-three.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const { buildScene, rgbOf } = await import('../www/titan/js/stage.js');
const { buildWorld, pierSpots, pylonSpots, cityBlocks, seeded } = await import('../www/titan/js/world.js');
const { buildOf } = await import('../www/titan/js/rig.js');
const { createTitanView } = await import('../www/titan/js/titanview.js');
const { createGunView } = await import('../www/titan/js/gunview.js');
const { createTracers, createBursts } = await import('../www/titan/js/effects.js');
const { createWeaponView } = await import('../www/titan/js/weaponview.js');
const { createStrikeView } = await import('../www/titan/js/airstrike.js');

const DEG = Math.PI / 180;

let THREE;
let built;
let world;

beforeAll(async () => {
    THREE = await loadRealThree();
    globalThis.THREE = THREE;
    built = buildScene(CONFIG, { aspect: 16 / 9 });
    world = buildWorld(built.scene, CONFIG);
    for (const kind of Object.keys(CONFIG.titans.kinds)) {
        built.scene.add(createTitanView(buildOf(kind, CONFIG.titans), CONFIG).group);
    }
    createGunView(built.camera, CONFIG);
    createTracers(built.scene, CONFIG);
    createBursts(built.scene, CONFIG);
    createWeaponView(built.scene, CONFIG);
    createStrikeView(built.scene, CONFIG);
    built.scene.updateMatrixWorld(true);
});
afterAll(() => { delete globalThis.THREE; });

/** Every drawn thing in the scene, with its material. */
function drawn() {
    const out = [];
    built.scene.traverse((object) => {
        if (object.material) out.push(object);
    });
    return out;
}

describe('the fog itself', () => {
    test('linear fog, at the config\'s distances, in the config\'s color', () => {
        expect(built.scene.fog.isFog).toBe(true);
        expect(built.scene.fog.near).toBe(CONFIG.fog.near);
        expect(built.scene.fog.far).toBe(CONFIG.fog.far);
        expect(built.scene.fog.color.getHex(THREE.SRGBColorSpace)).toBe(CONFIG.fog.color);
    });

    test('what the sky does not cover is the fog\'s color too', () => {
        expect(built.scene.background.getHex(THREE.SRGBColorSpace)).toBe(CONFIG.fog.color);
    });

    test('building the scene measures fog from the eye', () => {
        expect(THREE.ShaderChunk.fog_vertex).toContain('vFogDepth = length( mvPosition.xyz );');
    });

    test('NO TONE MAPPING, or the fog and the lit world would disagree along the horizon', async () => {
        const source = await readFile(new URL('../www/titan/js/stage.js', import.meta.url), 'utf8');
        expect(source).toContain('renderer.toneMapping = THREE.NoToneMapping;');
        expect(source).toContain('renderer.outputColorSpace = THREE.SRGBColorSpace;');
    });
});

describe('everything in the scene', () => {
    test('the scene is the whole gray-box: the world, four titans, the gun, the tracers, the sky', () => {
        const names = new Set(drawn().map((o) => o.name));
        for (const name of ['ground', 'ridge', 'parapet', 'highway', 'highway-piers', 'pylons', 'pylon-arms', 'buses', 'city', 'sky', 'tracers', 'bursts', 'strike-marker', 'strike-flare', 'strike-glow', 'strike-smoke', 'fuselage', 'wing', 'emblem-rockets-part', 'emblem-flak-part', 'emblem-lance-part', 'icon-tick', 'rocket-body', 'rocket-flame', 'rocket-glow', 'lance-beam', 'weapon-glow', 'weapon-smoke', 'barrel', 'ammo-can', 'feed', 'rockets-tube', 'flak-brake', 'lance-rail', 'pelvis-box', 'kneeL-box', 'seam-head', 'blot-L']) {
            expect([name, names.has(name)]).toEqual([name, true]);
        }
        expect(drawn().length).toBeGreaterThan(100);
    });

    test('EVERY MATERIAL TAKES SCENE FOG, or says it looks after its own fading', () => {
        const exempt = new Set();
        const offenders = [];
        for (const object of drawn()) {
            const material = object.material;
            if (material.fog === true) {
                // Nothing claims both.
                if (material.userData.selfFog) offenders.push(`${object.name} claims both`);
                continue;
            }
            if (material.userData.selfFog === true) exempt.add(object.name.replace(/-(head|neck|chest|knee)$/, ''));
            else offenders.push(object.name || object.type);
        }
        expect(offenders).toEqual([]);
        // THE SHORT LIST. A new name here is a new thing that must dim
        // itself by `visibility`, and is added on purpose or not at all.
        expect([...exempt].sort()).toEqual(['bursts', 'lance-beam', 'rocket-glow', 'seam', 'sky', 'strike-flare', 'strike-glow', 'strike-smoke', 'tracers', 'weapon-glow', 'weapon-smoke']);
    });

    test('the people beside the gun are real figures, and they take the fog like everything else', () => {
        const people = built.scene.getObjectByName('people');
        expect(people.children).toHaveLength(CONFIG.world.people.length);
        let meshes = 0;
        people.traverse((o) => { if (o.material) { meshes += 1; expect(o.material.fog).toBe(true); } });
        expect(meshes).toBeGreaterThan(20);
        // Standing on the ridge, about as tall as a person.
        const box = new THREE.Box3().setFromObject(people.children[0]);
        expect(box.min.y).toBeGreaterThan(CONFIG.world.ridge.top - 0.2);
        expect(box.max.y - box.min.y).toBeGreaterThan(1.5);
        expect(box.max.y - box.min.y).toBeLessThan(2.1);
    });

    test('a foot\'s blot is see-through, writes no depth, and fades with the fog', () => {
        const blot = built.scene.getObjectByName('blot-L');
        expect(blot.material.transparent).toBe(true);
        expect(blot.material.depthWrite).toBe(false);
        expect(blot.material.fog).toBe(true);
        // Flat on the plain.
        const up = new THREE.Vector3(0, 0, 1).applyQuaternion(blot.getWorldQuaternion(new THREE.Quaternion()));
        expect(up.y).toBeCloseTo(1, 9);
    });
});

describe('the sky', () => {
    test('it is drawn last, writes no depth, and is pinned to the far plane', () => {
        const sky = built.sky;
        const orders = drawn().filter((o) => !o.material.transparent).map((o) => o.renderOrder);
        expect(sky.renderOrder).toBe(Math.max(...orders));
        expect(sky.material.depthWrite).toBe(false);
        expect(sky.material.depthTest).toBe(true);
        expect(sky.material.side).toBe(THREE.BackSide);
        // Inside the far plane, and centered on the eye.
        expect(CONFIG.sky.radius).toBeLessThan(CONFIG.lens.far);
        expect(sky.position.y).toBe(CONFIG.seat.eyeHeight);

        // The pin is one line added to three's own shader, and the place it
        // is added must still be there.
        expect(THREE.ShaderLib.basic.vertexShader).toContain('#include <project_vertex>');
        const shader = { vertexShader: THREE.ShaderLib.basic.vertexShader };
        sky.material.onBeforeCompile(shader);
        expect(shader.vertexShader).toContain('#include <project_vertex>\n\tgl_Position.z = gl_Position.w;');
    });

    test('IT IS THE FOG\'S COLOR UP TO THE FLAT BAND, vertex by vertex, and darker above', () => {
        const position = built.sky.geometry.getAttribute('position');
        const color = built.sky.geometry.getAttribute('color');
        const fog = new THREE.Color().setRGB(...rgbOf(CONFIG.fog.color), THREE.SRGBColorSpace);
        const zenith = new THREE.Color().setRGB(...rgbOf(CONFIG.sky.zenith), THREE.SRGBColorSpace);
        let low = 0;
        let high = 0;
        for (let i = 0; i < position.count; i++) {
            const elevation = Math.asin(Math.max(-1, Math.min(1, position.getY(i) / CONFIG.sky.radius))) / DEG;
            if (elevation <= CONFIG.sky.flatTo) {
                low += 1;
                expect(color.getX(i)).toBeCloseTo(fog.r, 6);
                expect(color.getY(i)).toBeCloseTo(fog.g, 6);
                expect(color.getZ(i)).toBeCloseTo(fog.b, 6);
            } else if (elevation >= CONFIG.sky.zenithAt) {
                high += 1;
                expect(color.getX(i)).toBeCloseTo(zenith.r, 6);
            }
        }
        expect(low).toBeGreaterThan(position.count / 2);
        expect(high).toBeGreaterThan(0);
        expect(built.sky.material.vertexColors).toBe(true);
    });
});

describe('the light', () => {
    test('a low sun behind the city, so a titan arrives as a dark shape with a lit edge', () => {
        // The sun is ahead of the seat (toward -Z) and low.
        expect(built.sun.position.z).toBeLessThan(0);
        expect(built.sun.position.y).toBeGreaterThan(0);
        expect(Math.atan2(built.sun.position.y, Math.hypot(built.sun.position.x, built.sun.position.z)) / DEG).toBeCloseTo(CONFIG.light.sun.elevation / DEG, 6);
        expect(built.fill.isHemisphereLight).toBe(true);
        // The camera is in the scene, so the gun parented to it is drawn.
        expect(built.camera.parent).toBe(built.scene);
        expect(built.camera.rotation.order).toBe('YXZ');
    });
});

describe('where the gray-box things stand', () => {
    const W = CONFIG.world;

    test('the highway crosses the whole plain on its piers', () => {
        const piers = pierSpots(W.highway);
        expect(piers[0].x).toBe(-W.highway.span / 2);
        expect(piers[piers.length - 1].x).toBeGreaterThan(W.highway.span / 2 - W.highway.pierEvery);
        for (const p of piers) expect(p.z).toBe(-W.highway.range);
        expect(built.scene.getObjectByName('highway-piers').count).toBe(piers.length);
        // A titan emerges beyond it and has to step over it.
        expect(W.highway.range).toBeLessThan(CONFIG.stages.emerged);
    });

    test('THE PYLONS STAND WHERE A TITAN EMERGES, and the middle lane runs between two of them', () => {
        const spots = pylonSpots(W.pylons);
        expect(built.scene.getObjectByName('pylons').count).toBe(spots.length);
        expect(Math.abs(W.pylons.range - CONFIG.stages.emerged)).toBeLessThan(40);
        // Under half a walker's height: they come to about its hip.
        expect(W.pylons.height).toBeLessThan(buildOf('walker', CONFIG.titans).hipHeight);
        const nearest = Math.min(...spots.map((s) => Math.abs(s.x)));
        expect(nearest).toBeGreaterThan(buildOf('walker', CONFIG.titans).shoulderHalf + 10);
    });

    test('the city is beyond the fog, every time the same', () => {
        const blocks = cityBlocks(W.city);
        expect(blocks).toHaveLength(W.city.count);
        expect(blocks).toEqual(cityBlocks(W.city));
        for (const b of blocks) {
            expect(-b.z - b.depth).toBeGreaterThan(CONFIG.fog.far);
            expect(b.height).toBeGreaterThanOrEqual(W.city.minHeight);
            expect(b.height).toBeLessThanOrEqual(W.city.maxHeight);
        }
        expect(world.city.count).toBe(W.city.count);
        // The seeded source is a source: the same seed, the same numbers.
        const a = seeded(7);
        const b = seeded(7);
        const c = seeded(8);
        const first = [a(), a(), a()];
        expect([b(), b(), b()]).toEqual(first);
        expect([c(), c(), c()]).not.toEqual(first);
        for (const v of first) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1); }
    });

    test('the ridge is under the seat and the parapet is below the eye', () => {
        const ridge = new THREE.Box3().setFromObject(built.scene.getObjectByName('ridge'));
        // A box's corners are 32-bit floats, so to a hundredth of a millimeter.
        expect(ridge.max.y).toBeCloseTo(W.ridge.top, 5);
        expect(ridge.min.z).toBeCloseTo(W.ridge.front, 5);
        expect(ridge.max.z).toBeGreaterThan(0);
        const parapet = new THREE.Box3().setFromObject(built.scene.getObjectByName('parapet'));
        expect(parapet.max.y).toBeLessThan(CONFIG.seat.eyeHeight);
        expect(parapet.max.y).toBeGreaterThan(W.ridge.top);
        // The eye sits a person's seated height above the ridge.
        expect(CONFIG.seat.eyeHeight - W.ridge.top).toBeGreaterThan(1.2);
        expect(CONFIG.seat.eyeHeight - W.ridge.top).toBeLessThan(2);
    });

    test('nothing lies exactly on the plain to fight it', () => {
        // Every box stands ON the ground, its underside hidden, and the
        // blots ride just clear of it.
        const ground = built.scene.getObjectByName('ground');
        expect(ground.position.y).toBe(0);
        const blot = built.scene.getObjectByName('blot-R');
        expect(blot.position.y === 0 || blot.position.y > 0.1).toBe(true);
    });
});
