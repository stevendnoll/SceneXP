// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The stage and the views, built on real three.js as main.js builds them
 * (www/nightmare/js/stage.js, woodsview.js, watcherview.js, fireview.js).
 *
 * THE RULE EQUALS THE PICTURE, HELD HERE. tests/nightmare-light holds the
 * rule's arithmetic to three.js's shader text. This suite builds the actual
 * lights, reads their numbers back off the objects three.js will shade
 * with, and works the light at a point out from THOSE. If it agrees with
 * light.js, a figure that looks lit is a figure that is held.
 *
 * There is no GPU here, so nothing is drawn. What a shader will do is held
 * by its text, and light by arithmetic.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const L = await import('../www/nightmare/js/light.js');
const S = await import('../www/nightmare/js/stage.js');
const W = await import('../www/nightmare/js/woods.js');
const WV = await import('../www/nightmare/js/woodsview.js');
const FV = await import('../www/nightmare/js/fireview.js');
const { createWatcherView, facingOf, eyeWidth } = await import('../www/nightmare/js/watcherview.js');
const HV = await import('../www/nightmare/js/handview.js');
const { createEmberView } = await import('../www/nightmare/js/emberview.js');
const BV = await import('../www/nightmare/js/brandview.js');
const B = await import('../www/nightmare/js/brands.js');

const DEG = Math.PI / 180;

let THREE;
let built;
let woods;
let woodsView;
let watchers;
let fireView;
let hand;
let sticks;

/** three.js's falloff, written out from its shader (tests/nightmare-light
 *  holds the text), for reading a light object back. */
const falloff = (d, cutoff, decay) => {
    let f = 1 / Math.max(d ** decay, 0.01);
    if (cutoff > 0) f *= Math.min(1, Math.max(0, 1 - (d / cutoff) ** 4)) ** 2;
    return f;
};
const smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
};
/** The light a three.js PointLight throws on a point. */
const pointLightAt = (light, p) => {
    const at = light.getWorldPosition(new THREE.Vector3());
    return light.intensity * falloff(at.distanceTo(new THREE.Vector3(p.x, p.y, p.z)), light.distance, light.decay);
};
/** The light a three.js SpotLight throws on a point, with nothing in the way. */
const spotLightAt = (light, p) => {
    const at = light.getWorldPosition(new THREE.Vector3());
    const axis = light.target.getWorldPosition(new THREE.Vector3()).sub(at).normalize();
    const to = new THREE.Vector3(p.x, p.y, p.z).sub(at);
    const d = to.length();
    const cone = smooth(Math.cos(light.angle), Math.cos(light.angle * (1 - light.penumbra)), to.normalize().dot(axis));
    return light.intensity * cone * falloff(d, light.distance, light.decay);
};

beforeAll(async () => {
    THREE = await loadRealThree();
    globalThis.THREE = THREE;
    built = S.buildScene(C, { aspect: 16 / 9 });
    woods = W.buildWoods(C.woods, C.camp);
    woodsView = WV.createWoodsView(built.scene, C, woods);
    watchers = createWatcherView(built.scene, C);
    fireView = FV.createFireView(built.scene, C);
    hand = HV.createHandView(built.scene, C);
    sticks = BV.createBrandView(built.scene, C);
});

afterAll(() => {
    delete globalThis.THREE;
});

describe('the lens', () => {
    test('a wide screen sees the wide view, and a phone held upright still sees enough from side to side', () => {
        expect(S.fovFor(16 / 9, C.lens)).toBe(C.lens.wideFov);
        expect(S.fovFor(4 / 3, C.lens)).toBe(C.lens.wideFov);
        const tall = S.fovFor(9 / 19.5, C.lens);
        expect(tall).toBeLessThanOrEqual(C.lens.tallFov);
        expect(tall).toBeGreaterThan(C.lens.wideFov);
        // The narrowest frame is the tallest phone.
        expect(S.acrossFor(9 / 19.5, tall)).toBeGreaterThan(C.lens.minAcross - 1);
        expect(S.fovFor(0, C.lens)).toBe(C.lens.wideFov);
    });

    test('the eye is a seated one, and the view turns right for a yaw and up for a pitch', () => {
        expect(built.camera.position.toArray()).toEqual([0, C.seat.eyeHeight, 0]);
        expect(C.seat.eyeHeight).toBeLessThan(C.figure.height * 0.6);
        S.aimCamera(built.camera, 30 * DEG, 10 * DEG);
        built.scene.updateMatrixWorld(true);
        const ahead = built.camera.getWorldDirection(new THREE.Vector3());
        const want = L.aimDirection(30 * DEG, 10 * DEG);
        expect(ahead.x).toBeCloseTo(want.x, 9);
        expect(ahead.y).toBeCloseTo(want.y, 9);
        expect(ahead.z).toBeCloseTo(want.z, 9);
        S.aimCamera(built.camera, 0, 0);
    });
});

describe('the flashlight in the scene is the rule\'s', () => {
    test('it is carried by the camera, in the hand, pointing where the view points', () => {
        const { torch, camera } = built;
        expect(torch.isSpotLight).toBe(true);
        expect(torch.parent).toBe(camera);
        expect(torch.target.parent).toBe(camera);
        expect(torch.position.toArray()).toEqual([C.torch.hand.x, C.torch.hand.y, C.torch.hand.z]);
        // One meter ahead of the hand: beside the line of sight, not across it.
        expect(torch.target.position.clone().sub(torch.position).toArray()).toEqual([0, 0, -1]);
        expect(torch.position.length()).toBeGreaterThan(0.25);
        expect(camera.parent).toBe(built.scene);
    });

    test('its cone, reach and falloff are the config\'s', () => {
        const { torch } = built;
        expect(torch.angle).toBe(C.torch.angle);
        expect(torch.penumbra).toBe(C.torch.penumbra);
        expect(torch.distance).toBe(C.torch.reach);
        expect(torch.decay).toBe(C.torch.decay);
        expect(torch.intensity).toBe(C.torch.intensity);
    });

    test('at any point, for any view, the light it throws is the light the rule says', () => {
        for (const [yaw, pitch] of [[0, 0], [35, 4], [-120, -18], [178, 22], [-61, 40]]) {
            S.aimCamera(built.camera, yaw * DEG, pitch * DEG);
            built.scene.updateMatrixWorld(true);
            const view = { yaw: yaw * DEG, pitch: pitch * DEG };
            const from = L.torchPlace(view.yaw, view.pitch, C);
            // The hand is where the rule says it is.
            const at = built.torch.getWorldPosition(new THREE.Vector3());
            expect(at.x).toBeCloseTo(from.x, 9);
            expect(at.y).toBeCloseTo(from.y, 9);
            expect(at.z).toBeCloseTo(from.z, 9);
            for (const [d, off, up] of [[2, 0, 0], [9, 4, 2], [18, 9, -3], [30, 11.5, 1], [36, 0, 0], [50, 3, 0], [20, 14, 0], [70, 0, 0]]) {
                const axis = L.aimDirection(view.yaw + off * DEG, view.pitch + up * DEG);
                const p = { x: from.x + axis.x * d, y: from.y + axis.y * d, z: from.z + axis.z * d };
                expect(spotLightAt(built.torch, p)).toBeCloseTo(L.beamAt(p, view, C), 9);
            }
        }
        S.aimCamera(built.camera, 0, 0);
    });

    test('it can be switched off, and run at a share of its strength', () => {
        built.setTorch(false);
        expect(built.torch.intensity).toBe(0);
        built.setTorch(true, 0.5);
        expect(built.torch.intensity).toBe(C.torch.intensity * 0.5);
        built.setTorch(true);
        expect(built.torch.intensity).toBe(C.torch.intensity);
    });

    test('it casts shadows, into a smaller map on a phone, and none where they are turned off', () => {
        expect(built.torch.castShadow).toBe(true);
        expect(built.torch.shadow.mapSize.x).toBe(C.torch.shadow.size);
        expect(built.torch.shadow.camera.far).toBe(C.torch.reach);
        const phone = S.buildScene(C, { aspect: 9 / 19.5, mobile: true });
        expect(phone.torch.shadow.mapSize.x).toBe(C.torch.shadow.mobile);
        expect(phone.camera.fov).toBe(S.fovFor(9 / 19.5, C.lens));
        expect(S.buildScene(C, { shadows: false }).torch.castShadow).toBe(false);
    });
});

describe('the fire in the scene is the rule\'s', () => {
    test('it is a point of light where the config puts the fire', () => {
        expect(built.fire.isPointLight).toBe(true);
        expect(built.fire.position.toArray()).toEqual([C.fire.at.x, C.fire.at.y, C.fire.at.z]);
        expect(built.fire.distance).toBe(C.fire.cutoff);
        expect(built.fire.decay).toBe(C.fire.decay);
        expect(built.fire.castShadow).toBe(false);
    });

    test('the light it throws at the edge of its circle is the holding level, at any fuel', () => {
        for (const fuel of [1, 0.6, 0.3, 0.08]) {
            built.setFire(fuel);
            const radius = L.circleOf(fuel, C);
            const edge = { x: C.fire.at.x + radius, y: C.fire.at.y, z: C.fire.at.z };
            expect(pointLightAt(built.fire, edge)).toBeCloseTo(C.light.hold, 9);
            // And everywhere else it is what the rule says.
            for (const p of [{ x: 0, y: 0, z: 0 }, { x: 3, y: 1.6, z: 4 }, { x: -7, y: 1.9, z: -8 }]) {
                expect(pointLightAt(built.fire, p)).toBeCloseTo(L.fireAt(p, fuel, C), 9);
            }
        }
        built.setFire(0);
        expect(built.fire.intensity).toBe(0);
    });

    test('a gust\'s dip and the shimmer both reach the light', () => {
        built.setFire(0.7, { dip: 0.12 });
        expect(built.fire.intensity).toBeCloseTo(L.fireIntensity(0.7, C, 0.12), 12);
        built.setFire(0.7, { shimmer: 1.05 });
        expect(built.fire.intensity).toBeCloseTo(L.fireIntensity(0.7, C) * 1.05, 12);
        built.setFire(1);
    });

    test('the shimmer never moves the light by more than its share, which is never a flash', () => {
        const F = C.fire;
        // A change of a tenth of full brightness is where a flash begins.
        expect(F.flicker.most).toBeLessThan(0.1);
        expect(F.flicker.shares.reduce((sum, share) => sum + share, 0)).toBeCloseTo(1, 12);
        let low = Infinity;
        let high = -Infinity;
        for (let t = 0; t < 120; t += 0.013) {
            const s = FV.shimmerAt(t, F);
            low = Math.min(low, s);
            high = Math.max(high, s);
        }
        expect(low).toBeGreaterThanOrEqual(1 - F.flicker.most);
        expect(high).toBeLessThanOrEqual(1 + F.flicker.most);
        // It does move, and it is slow: nothing in it is faster than a
        // few times a second.
        expect(high - low).toBeGreaterThan(F.flicker.most);
        expect(Math.max(...F.flicker.rates)).toBeLessThan(8);
        expect(FV.shimmerAt(3.3, F, true)).toBe(1);
    });

    test('the flames stand taller for more fuel, and are gone with none', () => {
        expect(FV.flameShare(0)).toBe(0);
        expect(FV.flameShare(1)).toBeCloseTo(1, 12);
        let last = 0;
        for (let fuel = 0.02; fuel <= 1; fuel += 0.02) {
            expect(FV.flameShare(fuel)).toBeGreaterThan(last);
            last = FV.flameShare(fuel);
        }
        expect(fireView.flames).toHaveLength(C.fire.flames.count);
        expect(fireView.update(1.7, 0.8)).toBeCloseTo(FV.shimmerAt(1.7, C.fire), 12);
        expect(fireView.flames.every((flame) => flame.visible)).toBe(true);
        // THE COALS GLOW BY WHAT IS LEFT, and are black lumps once it is out.
        const glow = () => fireView.coals.material.color.r;
        const full = glow();
        fireView.update(1.7, 0.2);
        expect(glow()).toBeLessThan(full);
        expect(glow()).toBeGreaterThan(0.1);
        fireView.update(1.7, 0);
        expect(glow()).toBe(0);
        expect(fireView.flames.some((flame) => flame.visible)).toBe(false);
        expect(fireView.update(1.7, 0.8, { still: true })).toBe(1);
        // The fire is drawn where its light is.
        expect(fireView.group.position.x).toBe(C.fire.at.x);
        expect(fireView.group.position.z).toBe(C.fire.at.z);
    });
});

describe('the flare and the flash', () => {
    test('both are dark until asked for', () => {
        expect(built.flare.intensity).toBe(0);
        expect(built.flash.intensity).toBe(0);
    });

    test('a flare holds a figure exactly out to its reach, by the light actually in the scene', () => {
        built.setFlare(true);
        expect(built.flare.position.toArray()).toEqual([0, C.flare.height, 0]);
        const far = { x: C.flare.reach, y: C.figure.points.shoulder, z: 0 };
        expect(pointLightAt(built.flare, far)).toBeCloseTo(C.light.hold, 9);
        expect(pointLightAt(built.flare, { x: 6, y: 1.6, z: -9 })).toBeCloseTo(L.flareAt({ x: 6, y: 1.6, z: -9 }, C), 9);
        built.setFlare(false);
        expect(built.flare.intensity).toBe(0);
    });

    test('a flash lights everything from the sky, brightens the sky, and lets the far woods show', () => {
        const far = built.fade.far;
        const sky = built.sky.material.color.r;
        built.setFlash(1);
        expect(built.flash.isDirectionalLight).toBe(true);
        expect(built.flash.intensity).toBe(C.flash.level);
        expect(L.held(C.flash.level, C)).toBe(true);
        expect(built.flash.position.y).toBeGreaterThan(0);
        expect(built.sky.material.color.r).toBeGreaterThan(sky * 10);
        expect(built.fade.far).toBeGreaterThan(far);
        built.setFlash(0);
        expect(built.flash.intensity).toBe(0);
        expect(built.sky.material.color.r).toBe(sky);
        expect(built.fade.far).toBe(far);
    });
});

describe('the night', () => {
    test('the night fades to black, measured from the eye and not along the camera\'s axis', () => {
        expect(built.scene.fog).toBe(built.fade);
        expect(built.fade.color.getHex()).toBe(0x000000);
        expect(built.scene.background.getHex()).toBe(0x000000);
        expect(built.fade.near).toBe(C.night.fade.near);
        expect(built.fade.far).toBe(C.night.fade.far);
        // This view turns all the way round, so the one line that would
        // make the fade swing with it is gone from three's own shader.
        expect(THREE.ShaderChunk.fog_vertex).toContain(S.FADE_DISTANCE);
        expect(THREE.ShaderChunk.fog_vertex).not.toContain(S.FADE_AXIS);
        // And the fade is still the smoothstep light.js mirrors.
        expect(THREE.ShaderChunk.fog_fragment).toContain('float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );');
    });

    test('the patch says so if three.js has reworded the line, and changes nothing', () => {
        const reworded = { ShaderChunk: { fog_vertex: 'vFogDepth = -mvPosition.z;' } };
        expect(S.patchFade(reworded)).toBe(false);
        expect(reworded.ShaderChunk.fog_vertex).toBe('vFogDepth = -mvPosition.z;');
        const fresh = { ShaderChunk: { fog_vertex: `#ifdef USE_FOG\n\t${S.FADE_AXIS}\n#endif` } };
        expect(S.patchFade(fresh)).toBe(true);
        expect(fresh.ShaderChunk.fog_vertex).toBe(`#ifdef USE_FOG\n\t${S.FADE_DISTANCE}\n#endif`);
        // Patched once is patched.
        expect(S.patchFade(fresh)).toBe(true);
        expect(fresh.ShaderChunk.fog_vertex.split(S.FADE_DISTANCE)).toHaveLength(2);
        expect(S.patchFade(null)).toBe(false);
        expect(S.patchFade({})).toBe(false);
    });

    test('the fill is the config\'s, and the visitor\'s brightness moves it and the sky and nothing else', () => {
        expect(built.fill.isHemisphereLight).toBe(true);
        expect(built.fill.intensity).toBeCloseTo(C.night.fill.intensity, 12);
        const torch = built.torch.intensity;
        const fire = built.fire.intensity;
        built.setBrightness(1.5);
        expect(built.fill.intensity).toBeCloseTo(C.night.fill.intensity * 1.5, 12);
        expect(built.sky.material.color.r).toBeCloseTo(1.5, 12);
        expect(built.torch.intensity).toBe(torch);
        expect(built.fire.intensity).toBe(fire);
        // Held to the config's range.
        built.setBrightness(99);
        expect(built.fill.intensity).toBeCloseTo(C.night.fill.intensity * C.night.brightness.most, 12);
        built.setBrightness(0);
        expect(built.fill.intensity).toBeCloseTo(C.night.fill.intensity * C.night.brightness.least, 12);
        built.setBrightness(1);
        expect(built.fill.intensity).toBeCloseTo(C.night.fill.intensity, 12);
    });

    test('with the fill off there is no fill and no fade: pure black beyond the lights', () => {
        built.setFill(false);
        expect(built.fill.intensity).toBe(0);
        expect(built.fade.near).toBeGreaterThan(C.lens.far);
        expect(built.fade.far).toBeGreaterThan(built.fade.near);
        built.setFill(true);
        expect(built.fill.intensity).toBeCloseTo(C.night.fill.intensity, 12);
        expect(built.fade.near).toBe(C.night.fade.near);
        expect(built.fade.far).toBe(C.night.fade.far);
    });

    test('THE LAST LIGHT is the night\'s own, stronger: the fill, the sky and how far the eye sees, and no lamp at all', () => {
        const N = C.night;
        const torch = built.torch.intensity;
        const fire = built.fire.intensity;
        built.setDusk(1);
        expect(built.fill.intensity).toBeCloseTo(N.fill.intensity * N.dusk.fill, 12);
        expect(built.sky.material.color.r).toBeCloseTo(N.dusk.sky, 12);
        expect(built.fade.near).toBe(N.dusk.near);
        expect(built.fade.far).toBe(N.dusk.far);
        // It holds nobody: the lamps the rule counts are untouched.
        expect(built.torch.intensity).toBe(torch);
        expect(built.fire.intensity).toBe(fire);
        // Half gone is half way, and gone is the night exactly.
        built.setDusk(0.5);
        expect(built.fill.intensity).toBeCloseTo(N.fill.intensity * (1 + (N.dusk.fill - 1) / 2), 12);
        expect(built.fade.near).toBeCloseTo((N.fade.near + N.dusk.near) / 2, 12);
        built.setDusk(0);
        expect(built.fill.intensity).toBeCloseTo(N.fill.intensity, 12);
        expect(built.sky.material.color.r).toBeCloseTo(1, 12);
        expect(built.fade.near).toBe(N.fade.near);
        expect(built.fade.far).toBe(N.fade.far);
        // Held to its range.
        built.setDusk(7);
        expect(built.fill.intensity).toBeCloseTo(N.fill.intensity * N.dusk.fill, 12);
        built.setDusk(-3);
        expect(built.fill.intensity).toBeCloseTo(N.fill.intensity, 12);
    });

    test('dusk is dim and can be seen into: several times the night, and far short of day', () => {
        const N = C.night;
        expect(N.dusk.fill).toBeGreaterThan(4);
        expect(N.dusk.fill * N.fill.intensity).toBeLessThan(1);
        expect(N.dusk.near).toBeGreaterThan(N.fade.near);
        expect(N.dusk.far).toBeLessThanOrEqual(C.lens.far);
        // The visitor's brightness still scales it, and a flash still shows through it.
        built.setDusk(1);
        built.setBrightness(1.5);
        expect(built.fill.intensity).toBeCloseTo(N.fill.intensity * N.dusk.fill * 1.5, 12);
        built.setBrightness(1);
        built.setFlash(1);
        expect(built.fade.far).toBe(C.lens.far);
        built.setFlash(0);
        built.setDusk(0);
        expect(built.fade.far).toBe(N.fade.far);
    });

    test('the sky is behind everything, darker at the horizon than overhead, and takes no fade', () => {
        const { sky } = built;
        expect(sky.material.fog).toBe(false);
        expect(sky.material.depthWrite).toBe(false);
        expect(sky.renderOrder).toBe(1000);
        expect(sky.frustumCulled).toBe(false);
        const position = sky.geometry.attributes.position;
        const color = sky.geometry.attributes.color;
        let top = null;
        let low = null;
        for (let i = 0; i < position.count; i++) {
            if (top === null || position.getY(i) > position.getY(top)) top = i;
            if (Math.abs(position.getY(i)) < 1 && low === null) low = i;
        }
        expect(color.getZ(top)).toBeGreaterThan(color.getZ(low) * 3);
        expect(S.skyRise(-0.5)).toBe(0);
        expect(S.skyRise(0)).toBe(0);
        expect(S.skyRise(1)).toBe(1);
        // Pinned to the far plane by its own line of shader.
        const shader = { vertexShader: 'void main() {\n\t#include <project_vertex>\n}' };
        sky.material.onBeforeCompile(shader);
        expect(shader.vertexShader).toContain('gl_Position.z = gl_Position.w;');
    });
});

describe('what is built into the scene', () => {
    test('every lit material is matte, takes the fade, and does not band', () => {
        const seen = new Set();
        built.scene.traverse((object) => {
            if (!object.isMesh) return;
            for (const material of [].concat(object.material)) seen.add(material);
        });
        const lit = [...seen].filter((material) => !material.isMeshBasicMaterial);
        expect(lit.length).toBeGreaterThan(6);
        for (const material of lit) {
            expect(material.isMeshLambertMaterial).toBe(true);
            expect(material.dithering).toBe(true);
            expect(material.fog).toBe(true);
        }
    });

    test('every trunk in the woods is drawn where it stands, as thick and as tall as its record', () => {
        const T = C.woods.tree;
        const drawn = woodsView.trees.reduce((sum, mesh) => sum + mesh.count, 0);
        expect(drawn).toBe(woods.trunks.length);
        expect(woodsView.trees).toHaveLength(C.woods.variants * 2);
        const matrix = new THREE.Matrix4();
        const at = new THREE.Vector3();
        const turn = new THREE.Quaternion();
        const scale = new THREE.Vector3();
        for (const mesh of woodsView.trees) {
            expect(mesh.isInstancedMesh).toBe(true);
            expect(mesh.castShadow).toBe(true);
            mesh.userData.trunks.forEach((trunk, i) => {
                mesh.getMatrixAt(i, matrix);
                matrix.decompose(at, turn, scale);
                // (An instance's matrix is kept in single precision.)
                expect(at.x).toBeCloseTo(trunk.x, 4);
                expect(at.y).toBe(0);
                expect(at.z).toBeCloseTo(trunk.z, 4);
                // The trunk the rule tests is the trunk that is drawn.
                expect(scale.x * T.reference.radius).toBeCloseTo(trunk.radius, 5);
                expect(scale.z).toBeCloseTo(scale.x, 5);
                expect(scale.y * T.reference.height).toBeCloseTo(trunk.height, 4);
            });
        }
    });

    test('a near tree is a whole bare tree and a far one is its trunk and first fork', () => {
        const tree = W.treeOf(C.woods.seed + 101, C.woods.tree);
        const whole = WV.treeArrays(tree, C.woods.tree, C.woods.sides);
        const far = WV.treeArrays(tree, C.woods.tree, C.woods.sides, 1);
        expect(far.triangles).toBeLessThan(whole.triangles / 3);
        expect(far.triangles).toBeGreaterThan(40);
        // And the woods together are well inside the budget (PLANNING 14).
        expect(woodsView.triangles).toBeLessThan(100000);
        expect(woodsView.triangles).toBeGreaterThan(10000);
    });

    test('every triangle of a tree faces out', () => {
        const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
        const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
        for (let variant = 0; variant < C.woods.variants; variant++) {
            const arrays = WV.treeArrays(W.treeOf(C.woods.seed + 101 * (variant + 1), C.woods.tree), C.woods.tree, C.woods.sides);
            const corner = (i) => [arrays.position[i * 3], arrays.position[i * 3 + 1], arrays.position[i * 3 + 2]];
            const normal = (i) => [arrays.normal[i * 3], arrays.normal[i * 3 + 1], arrays.normal[i * 3 + 2]];
            for (let t = 0; t < arrays.index.length; t += 3) {
                const [a, b, c] = [arrays.index[t], arrays.index[t + 1], arrays.index[t + 2]];
                const face = cross(sub(corner(b), corner(a)), sub(corner(c), corner(a)));
                // The way the triangle is wound agrees with the way its
                // corners say is out.
                for (const i of [a, b, c]) {
                    const n = normal(i);
                    expect(face[0] * n[0] + face[1] * n[1] + face[2] * n[2]).toBeGreaterThan(0);
                }
            }
        }
    });

    test('the tent is the rule\'s tent, its cloth facing out and its doorway facing the seat', () => {
        const arrays = WV.tentArrays(woods.tent);
        const middle = [woods.tent.x, woods.tent.ridge / 3, woods.tent.z];
        const triangles = arrays.position.length / 9;
        let highest = 0;
        for (let t = 0; t < triangles; t++) {
            const center = [0, 1, 2].map((k) => (arrays.position[t * 9 + k] + arrays.position[t * 9 + 3 + k] + arrays.position[t * 9 + 6 + k]) / 3);
            const n = [arrays.normal[t * 9], arrays.normal[t * 9 + 1], arrays.normal[t * 9 + 2]];
            expect(n[0] * (center[0] - middle[0]) + n[1] * (center[1] - middle[1]) + n[2] * (center[2] - middle[2])).toBeGreaterThan(0);
            for (let k = 0; k < 3; k++) {
                const x = arrays.position[t * 9 + k * 3];
                const y = arrays.position[t * 9 + k * 3 + 1];
                const z = arrays.position[t * 9 + k * 3 + 2];
                highest = Math.max(highest, y);
                // Every corner is on the rule's tent: over its floor (the
                // doorway a hand in front of it), and no higher than its
                // cloth is there.
                const along = (x - woods.tent.x) * woods.tent.along.x + (z - woods.tent.z) * woods.tent.along.z;
                const across = (x - woods.tent.x) * woods.tent.across.x + (z - woods.tent.z) * woods.tent.across.z;
                expect(Math.abs(along)).toBeLessThanOrEqual(woods.tent.halfLength + 0.04);
                expect(Math.abs(across)).toBeLessThanOrEqual(woods.tent.halfWidth + 1e-5);
                expect(y).toBeLessThanOrEqual(woods.tent.ridge * (1 - Math.abs(across) / woods.tent.halfWidth) + 1e-5);
            }
        }
        expect(highest).toBeCloseTo(woods.tent.ridge, 5);
        expect(arrays.groups.map((g) => g.material)).toEqual([0, 1]);
        // The doorway is the last face, and it faces the seat.
        const door = arrays.groups[1];
        expect(door.count).toBe(3);
        const n = [arrays.normal[door.start * 3], arrays.normal[door.start * 3 + 1], arrays.normal[door.start * 3 + 2]];
        expect(n[2]).toBeLessThan(-0.9);
        expect(woodsView.tent.castShadow).toBe(true);
    });

    test('the leaf litter is made in code, the same every time, in the config\'s browns', () => {
        const a = WV.litterPixels(C.woods.ground, 5);
        expect(a).toHaveLength(WV.LITTER_SIDE * WV.LITTER_SIDE * 4);
        expect(Array.from(WV.litterPixels(C.woods.ground, 5))).toEqual(Array.from(a));
        expect(Array.from(WV.litterPixels(C.woods.ground, 6))).not.toEqual(Array.from(a));
        for (let i = 3; i < a.length; i += 4) expect(a[i]).toBe(255);
        // Brown: red over green over blue, everywhere.
        for (let i = 0; i < a.length; i += 4) {
            expect(a[i]).toBeGreaterThan(a[i + 1]);
            expect(a[i + 1]).toBeGreaterThan(a[i + 2]);
        }
        expect(woodsView.ground.receiveShadow).toBe(true);
        // Laid across the ground by the ground's own coordinates.
        const uv = woodsView.ground.geometry.attributes.uv;
        let most = 0;
        for (let i = 0; i < uv.count; i++) most = Math.max(most, uv.getX(i));
        expect(most).toBeCloseTo(C.woods.ground.repeat, 9);
    });

    test('the woodpile draws as many logs as are left', () => {
        expect(woodsView.woodpile.count).toBe(C.camp.woodpile.logs);
        woodsView.setLogs(3);
        expect(woodsView.woodpile.count).toBe(3);
        woodsView.setLogs(-2);
        expect(woodsView.woodpile.count).toBe(0);
        woodsView.setLogs(99);
        expect(woodsView.woodpile.count).toBe(C.camp.woodpile.logs);
    });

    test('figures stand where they are put, face the seat, and are put away when not asked for', () => {
        const spots = [W.pointAt(0.4, 12), W.pointAt(-2.1, 6), W.pointAt(3.0, 20)];
        watchers.place(spots.map((spot, i) => ({ ...spot, pose: 'stand', leg: null, seed: 1009 + i })));
        expect(watchers.count()).toBe(3);
        const meshes = watchers.group.children;
        expect(meshes).toHaveLength(3);
        meshes.forEach((mesh, i) => {
            expect(mesh.visible).toBe(true);
            expect(mesh.position.toArray()).toEqual([spots[i].x, 0, spots[i].z]);
            expect(mesh.rotation.y).toBeCloseTo(facingOf(spots[i].x, spots[i].z), 12);
            expect(mesh.castShadow).toBe(true);
        });
        // A change of pose is a change of geometry, and the same pose
        // again is the same geometry.
        const stood = meshes[0].geometry;
        watchers.place([{ ...spots[0], pose: 'tilt', leg: null, seed: 1009 }]);
        expect(meshes[0].geometry).not.toBe(stood);
        expect(meshes[1].visible).toBe(false);
        expect(meshes[2].visible).toBe(false);
        expect(watchers.count()).toBe(1);
        watchers.place([{ ...spots[0], pose: 'stand', leg: null, seed: 1009 }]);
        expect(meshes[0].geometry).toBe(stood);
        watchers.place([]);
        expect(meshes.every((mesh) => !mesh.visible)).toBe(true);
    });

    test('the glint in a figure\'s eyes is not drawn until it is asked for, and is one draw for all of them', () => {
        const { eyes } = watchers;
        expect(eyes.isInstancedMesh).toBe(true);
        expect(eyes.material.isMeshBasicMaterial).toBe(true);
        // Added to the frame, so a level of nothing is nothing.
        expect(eyes.material.blending).toBe(THREE.AdditiveBlending);
        expect(eyes.material.depthWrite).toBe(false);
        expect(eyes.castShadow).toBe(false);
        expect(eyes.visible).toBe(false);
        // Room for a pair each, for as many as any night has.
        const most = Math.max(...Object.values(C.levels).map((level) => level.arrivals.length));
        expect(eyes.count).toBeGreaterThanOrEqual(most * 2);
        watchers.place([{ ...W.pointAt(0.4, 12), pose: 'stand', leg: null, seed: 1009 }]);
        watchers.setShine(0.6);
        expect(eyes.visible).toBe(true);
        expect(watchers.shining()).toEqual([0.6]);
        watchers.setShine(0);
        expect(eyes.visible).toBe(false);
        watchers.place([]);
    });

    test('EYES ARE WHERE THE CARVING HAS THEM, facing the seat, never under a dot across and never one blur', () => {
        const spots = [W.pointAt(0.4, 5), W.pointAt(-2.1, 12), W.pointAt(3.0, 24)];
        const poses = ['stand', 'lean', 'tilt'];
        watchers.place(spots.map((spot, i) => ({ ...spot, pose: poses[i], leg: null, seed: 1009 + i })));
        watchers.setShine(1);
        built.scene.updateMatrixWorld(true);
        const seat = new THREE.Vector3(0, C.seat.eyeHeight, 0);
        const S0 = C.figure.shine;
        spots.forEach((spot, i) => {
            const mesh = watchers.group.children[i];
            const pair = [0, 1].map((side) => {
                const matrix = new THREE.Matrix4();
                watchers.eyes.getMatrixAt(i * 2 + side, matrix);
                const at = new THREE.Vector3();
                const turn = new THREE.Quaternion();
                const size = new THREE.Vector3();
                matrix.decompose(at, turn, size);
                const carved = new THREE.Vector3(...mesh.geometry.userData.eyes[side]).applyMatrix4(mesh.matrixWorld);
                // A hair in front of the face, toward the seat.
                expect(at.distanceTo(carved)).toBeCloseTo(S0.ahead, 6);
                expect(at.distanceTo(seat)).toBeLessThan(carved.distanceTo(seat));
                expect(new THREE.Vector3(0, 0, 1).applyQuaternion(turn).dot(seat.clone().sub(at).normalize())).toBeCloseTo(1, 6);
                return { at, wide: size.x };
            });
            const apart = pair[0].at.distanceTo(pair[1].at);
            for (const eye of pair) {
                expect(eye.wide).toBeLessThan(apart);
                expect(eye.wide / eye.at.distanceTo(seat)).toBeGreaterThan(Math.min(S0.least * 0.99, apart * 0.9 / eye.at.distanceTo(seat)));
            }
        });
        watchers.setShine(0);
        watchers.place([]);
        expect(eyeWidth(2, 0.1, S0)).toBe(S0.size);
        expect(eyeWidth(15, 0.1, S0)).toBeCloseTo(15 * S0.least, 12);
        expect(eyeWidth(60, 0.1, S0)).toBeCloseTo(0.095, 12);
    });
});

describe('WHAT A VISITOR CAN DO ABOUT THEM, IN THE SCENE (2026-12-13)', () => {
    test('AN UNSTEADY HAND LEANS THE BEAM ITSELF: the light thrown is still exactly the rule\'s, so what is lit is what is held', () => {
        const sway = { x: 0.7 * DEG, y: -0.45 * DEG };
        built.setSway(sway);
        const lean = L.swayLocal(sway);
        const aimed = built.torch.target.position.clone().sub(built.torch.position);
        expect(aimed.x).toBeCloseTo(lean.x, 12);
        expect(aimed.y).toBeCloseTo(lean.y, 12);
        expect(aimed.z).toBeCloseTo(lean.z, 12);
        // To the right and down, as asked, and still one meter from the hand.
        expect(aimed.x).toBeGreaterThan(0);
        expect(aimed.y).toBeLessThan(0);
        expect(aimed.length()).toBeCloseTo(1, 12);
        let moved = 0;
        for (const [yaw, pitch] of [[0, 0], [35, 4], [-120, -18], [178, 22]]) {
            S.aimCamera(built.camera, yaw * DEG, pitch * DEG);
            built.scene.updateMatrixWorld(true);
            const view = { yaw: yaw * DEG, pitch: pitch * DEG, sway };
            const from = L.torchPlace(view.yaw, view.pitch, C);
            for (const [d, off, up] of [[2, 0, 0], [9, 4, 2], [18, 9, -3], [30, 11.5, 1], [36, 0, 0], [20, -10, 5], [25, 12.6, 0]]) {
                const axis = L.aimDirection(view.yaw + off * DEG, view.pitch + up * DEG);
                const p = { x: from.x + axis.x * d, y: from.y + axis.y * d, z: from.z + axis.z * d };
                const drawn = spotLightAt(built.torch, p);
                expect(drawn).toBeCloseTo(L.beamAt(p, view, C), 9);
                // And it is NOT the steady beam's: the lean is real.
                if (Math.abs(drawn - L.beamAt(p, { yaw: view.yaw, pitch: view.pitch }, C)) > 1e-4) moved += 1;
            }
        }
        expect(moved).toBeGreaterThan(8);
        // A steady hand again, by no sway or by none given.
        built.setSway({ x: 0, y: 0 });
        expect(built.torch.target.position.clone().sub(built.torch.position).distanceTo(new THREE.Vector3(0, 0, -1))).toBeLessThan(1e-12);
        built.setSway({ x: 0.01, y: 0.01 });
        built.setSway(null);
        expect(built.torch.target.position.clone().sub(built.torch.position).distanceTo(new THREE.Vector3(0, 0, -1))).toBeLessThan(1e-12);
        S.aimCamera(built.camera, 0, 0);
    });

    test('A BURNING STICK IS A LIGHT IN THE SCENE, AND IT IS THE RULE\'S: as many as may burn, dark until one lands', () => {
        const K = C.brand;
        expect(built.brands).toHaveLength(K.most);
        for (const light of built.brands) {
            expect(light.isPointLight).toBe(true);
            expect(light.intensity).toBe(0);
            expect(light.distance).toBe(K.cutoff);
            expect(light.decay).toBe(K.decay);
            expect(light.color.getHex()).toBe(K.color);
            expect(light.castShadow).toBe(false);
        }
        const burning = [{ x: 5, z: -6, left: 0.8 }, { x: -3, z: -7, left: 0.3 }];
        const lit = L.lightFrom({ torch: false, fuel: 0, brands: burning }, C);
        built.setBrands(lit.brands);
        built.scene.updateMatrixWorld(true);
        const sum = (p) => built.brands.reduce((total, light) => total + pointLightAt(light, p), 0);
        for (const p of [{ x: 5, y: 1.9, z: -8 }, { x: 1, y: 0.4, z: -6.5 }, { x: -3, y: 2.3, z: -9 }, { x: -6, y: 1, z: -7 }, { x: 5, y: 0, z: -6 }, { x: 20, y: 1, z: 4 }]) {
            expect(sum(p)).toBeCloseTo(L.lightWith(p, lit, C), 9);
        }
        // At the edge of its own circle a stick's light is the holding level.
        const edge = L.brandCircle(0.8, C);
        expect(pointLightAt(built.brands[0], { x: 5 + edge, y: K.lamp, z: -6 })).toBeCloseTo(C.light.hold, 9);
        // Its light is over the stick, so the ground round it is lit: at the
        // stick's own height the light ran along the ground and lit none of it.
        expect(built.brands[0].position.toArray()).toEqual([5, K.lamp, -6]);
        const down = Math.atan2(K.lamp, 1.5) / DEG;
        expect(down).toBeGreaterThan(15);
        // One burned out: the other keeps its light, and the spare is dark.
        built.setBrands([lit.brands[1]]);
        expect(built.brands[0].intensity).toBe(L.brandIntensity(0.3, C));
        expect(built.brands[0].position.toArray()).toEqual([-3, K.lamp, -7]);
        expect(built.brands[1].intensity).toBe(0);
        built.setBrands([]);
        expect(built.brands.every((light) => light.intensity === 0)).toBe(true);
        built.setBrands(lit.brands);
        built.setBrands(null);
        expect(built.brands.every((light) => light.intensity === 0)).toBe(true);
    });

    test('MORNING IS THE LAST LIGHT TURNED ALL THE WAY UP: the fill, the sky and how far the eye sees, and still no lamp', () => {
        const N = C.night;
        const M = N.morning;
        const torch = built.torch.intensity;
        const fire = built.fire.intensity;
        const colors = built.sky.geometry.attributes.color;
        const night = Array.from(colors.array);
        built.setDusk(1);
        const dusk = { fill: built.fill.intensity, near: built.fade.near, far: built.fade.far };
        // It rises from the last light, so nothing in it steps down on the way.
        let last = { ...dusk };
        for (let rise = 0.1; rise <= 1.0001; rise += 0.1) {
            built.setMorning(rise);
            expect(built.fill.intensity).toBeGreaterThan(last.fill);
            expect(built.fade.near).toBeGreaterThan(last.near);
            expect(built.fade.far).toBeGreaterThan(last.far);
            last = { fill: built.fill.intensity, near: built.fade.near, far: built.fade.far };
        }
        built.setMorning(1);
        expect(built.fill.intensity).toBeCloseTo(N.fill.intensity * M.fill, 12);
        expect(built.fade.near).toBeCloseTo(M.near, 12);
        expect(built.fade.far).toBeCloseTo(M.far, 12);
        // The day's own sky, corner by corner, and nothing multiplying it.
        expect(built.sky.material.color.r).toBe(1);
        const high = new THREE.Color(M.sky.zenith);
        const low = new THREE.Color(M.sky.horizon);
        const position = built.sky.geometry.attributes.position;
        const mixed = new THREE.Color();
        for (let i = 0; i < position.count; i += 7) {
            mixed.copy(low).lerp(high, S.skyRise(position.getY(i) / N.sky.radius));
            expect(colors.getX(i)).toBeCloseTo(mixed.r, 6);
            expect(colors.getY(i)).toBeCloseTo(mixed.g, 6);
            expect(colors.getZ(i)).toBeCloseTo(mixed.b, 6);
        }
        // The fill has gone from the night's cold blue most of the way to gray.
        const cold = new THREE.Color(N.fill.sky);
        const gray = new THREE.Color(M.gray);
        expect(built.fill.color.r).toBeCloseTo(cold.r + (gray.r - cold.r) * M.tint, 9);
        expect(built.fill.color.b).toBeCloseTo(cold.b + (gray.b - cold.b) * M.tint, 9);
        // It holds nobody: the lamps the rule counts are untouched.
        expect(built.torch.intensity).toBe(torch);
        expect(built.fire.intensity).toBe(fire);
        // Each number is at least dusk's, as the config says it must be.
        expect(M.fill).toBeGreaterThan(N.dusk.fill);
        expect(M.near).toBeGreaterThan(N.dusk.near);
        expect(M.far).toBeGreaterThan(N.dusk.far);
        expect(M.far).toBeLessThanOrEqual(C.lens.far);
        // Half way up, the sky is between the two, and brighter than dusk's.
        built.setMorning(0.5);
        let top = 0;
        for (let i = 0; i < position.count; i++) if (position.getY(i) > position.getY(top)) top = i;
        expect(colors.getZ(top)).toBeGreaterThan(night[top * 3 + 2] * N.dusk.sky * 0.5);
        expect(colors.getZ(top)).toBeLessThan(high.b);
        // AND THE NEXT NIGHT IS A NIGHT AGAIN, exactly.
        built.setMorning(0);
        built.setDusk(0);
        expect(Array.from(colors.array)).toEqual(night);
        expect(built.sky.material.color.r).toBeCloseTo(1, 12);
        expect(built.fill.intensity).toBeCloseTo(N.fill.intensity, 12);
        expect(built.fill.color.getHex()).toBe(new THREE.Color(N.fill.sky).getHex());
        expect(built.fade.near).toBe(N.fade.near);
        expect(built.fade.far).toBe(N.fade.far);
        // Held to its range.
        built.setMorning(4);
        expect(built.fill.intensity).toBeCloseTo(N.fill.intensity * M.fill, 12);
        built.setMorning(-1);
        expect(built.fill.intensity).toBeCloseTo(N.fill.intensity, 12);
    });

    test('A SMALL ONE IS THE SAME CUT AT ITS OWN HEIGHT, plainly one of them, and a figure that says no size is full size', () => {
        const small = C.watch.kinds.small.size;
        const a = W.pointAt(0.3, 10);
        const b = W.pointAt(0.5, 10);
        watchers.place([
            { ...a, pose: 'stand', leg: null, seed: 1009 },
            { ...b, pose: 'stand', leg: null, seed: 1009, size: small },
            { ...b, pose: 'stand', leg: null, seed: 1009, size: 1 }
        ]);
        const [tall, little, whole] = watchers.group.children.map((mesh) => mesh.geometry);
        expect(whole).toBe(tall);
        expect(little).not.toBe(tall);
        tall.computeBoundingBox();
        little.computeBoundingBox();
        const spanOf = (box, axis) => box.max[axis] - box.min[axis];
        expect(tall.boundingBox.max.y).toBeCloseTo(C.figure.height, 1);
        expect(little.boundingBox.max.y / tall.boundingBox.max.y).toBeCloseTo(small, 2);
        // The same proportions: as much narrower as it is shorter.
        expect(spanOf(little.boundingBox, 'x') / spanOf(tall.boundingBox, 'x')).toBeCloseTo(small, 1);
        expect(little.attributes.position.count).toBe(tall.attributes.position.count);
        // About the height of a child, where the others are a head over anyone.
        expect(little.boundingBox.max.y).toBeGreaterThan(1.1);
        expect(little.boundingBox.max.y).toBeLessThan(1.6);
        watchers.place([]);
    });

    test('ONE THAT HAS GIVEN UP HAS ITS BACK TO THE SEAT, and one that comes again is facing it', () => {
        const spot = W.pointAt(-1.2, 14);
        const figure = { ...spot, pose: 'lean', leg: 'left', seed: 2027 };
        watchers.place([{ ...figure, away: true }]);
        const mesh = watchers.group.children[0];
        const turn = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
        expect(Math.abs(turn(mesh.rotation.y, facingOf(spot.x, spot.z)))).toBeCloseTo(Math.PI, 12);
        // Its front is turned to the woods: the way it faces, in the world.
        built.scene.updateMatrixWorld(true);
        const front = new THREE.Vector3(0, 0, 1).transformDirection(mesh.matrixWorld);
        const outward = new THREE.Vector3(spot.x, 0, spot.z).normalize();
        expect(front.dot(outward)).toBeCloseTo(1, 9);
        watchers.place([{ ...figure, away: false }]);
        expect(mesh.rotation.y).toBeCloseTo(facingOf(spot.x, spot.z), 12);
        built.scene.updateMatrixWorld(true);
        expect(new THREE.Vector3(0, 0, 1).transformDirection(mesh.matrixWorld).dot(outward)).toBeCloseTo(-1, 9);
        watchers.place([]);
    });

    test('EACH HAS ITS OWN EYES: the one being stared down glints, and the one beside it does not', () => {
        const spots = [W.pointAt(0.4, 12), W.pointAt(-2.1, 6), W.pointAt(3.0, 20)];
        watchers.place(spots.map((spot, i) => ({ ...spot, pose: 'stand', leg: null, seed: 1009 + i })));
        /** What is drawn in each of the first three's two eyes. */
        const drawn = () => {
            const color = new THREE.Color();
            return [0, 1, 2].map((i) => [0, 1].map((side) => {
                watchers.eyes.getColorAt(i * 2 + side, color);
                expect(color.g).toBe(color.r);
                expect(color.b).toBe(color.r);
                return Math.round(color.r * 1000) / 1000;
            }));
        };
        // The wood is one material, shared by them all.
        for (const mesh of watchers.group.children) expect(mesh.material).toBe(watchers.material);
        watchers.glint([0, 0.7, 0]);
        expect(drawn()).toEqual([[0, 0], [0.7, 0.7], [0, 0]]);
        expect(watchers.eyes.visible).toBe(true);
        // Held to what an eye can show, and a missing level is none.
        watchers.glint([3, -1]);
        expect(drawn()).toEqual([[1, 1], [0, 0], [0, 0]]);
        watchers.glint(null);
        expect(drawn()).toEqual([[0, 0], [0, 0], [0, 0]]);
        expect(watchers.eyes.visible).toBe(false);
        // The look proof's one switch still lights every eye, and puts them out.
        watchers.setShine(0.6);
        expect(drawn()).toEqual([[0.6, 0.6], [0.6, 0.6], [0.6, 0.6]]);
        // ONE THAT TURNS ITS BACK TAKES ITS EYES WITH IT, and so does one
        // that has gone.
        watchers.place(spots.map((spot, i) => ({ ...spot, pose: 'stand', leg: null, seed: 1009 + i, away: i === 1 })));
        expect(drawn()).toEqual([[0.6, 0.6], [0, 0], [0.6, 0.6]]);
        watchers.place([{ ...spots[0], pose: 'stand', leg: null, seed: 1009 }]);
        expect(drawn()).toEqual([[0.6, 0.6], [0, 0], [0, 0]]);
        expect(watchers.shining()).toEqual([0.6]);
        watchers.setShine(0);
        expect(watchers.eyes.visible).toBe(false);
        watchers.place([]);
    });
});

describe('THE HAND THAT PUTS THE LOG ON (handview.js)', () => {
    const H = C.hand;
    const P = C.camp.woodpile;
    const under = P.radius + H.palm.thick / 2;

    test('it goes from the visitor\'s left side out toward the fire, eased, lifted a little on the way, and stops short of it', () => {
        expect(HV.handAt(0, H)).toEqual(H.rest);
        const out = HV.handAt(1, H);
        expect(out.x).toBeCloseTo(H.over.x, 12);
        expect(out.y).toBeCloseTo(H.over.y, 12);
        expect(out.z).toBeCloseTo(H.over.z, 12);
        let last = HV.handAt(0, H);
        for (let k = 0.05; k <= 1.0001; k += 0.05) {
            const at = HV.handAt(k, H);
            // Always on the left, the flashlight being in the right.
            expect(at.x).toBeLessThan(0);
            expect(at.z).toBeLessThan(last.z);
            last = at;
        }
        expect(C.torch.hand.x).toBeGreaterThan(0);
        const half = HV.handAt(0.5, H);
        expect(half.y).toBeCloseTo((H.rest.y + H.over.y) / 2 + H.lift, 12);
        // Eased: slow to start and slow to arrive.
        expect(HV.handAt(0.1, H).z - H.rest.z).toBeGreaterThan((H.over.z - H.rest.z) * 0.05);
        expect(H.over.z - HV.handAt(0.9, H).z).toBeGreaterThan((H.over.z - H.rest.z) * 0.05);
        // AN ARM'S LENGTH AND NO MORE: the fire is farther off than that,
        // which is why the hold ends with a toss.
        const reach = Math.hypot(H.over.x - H.anchor.x, H.over.y - H.anchor.y, H.over.z - H.anchor.z);
        expect(reach).toBeLessThan(1.05);
        expect(reach).toBeGreaterThan(0.6);
        expect(Math.hypot(C.fire.at.x - H.over.x, C.fire.at.z - H.over.z)).toBeGreaterThan(0.5);
        // At rest it is under the view: low, and behind where the eye looks.
        expect(H.rest.y).toBeLessThan(C.seat.eyeHeight - 0.5);
    });

    test('the toss is an arc from the hand to the fire, and it ends in the fire', () => {
        const from = { x: -0.1, y: 0.7, z: -0.9 };
        const to = C.fire.at;
        expect(HV.tossAt(0, from, to, H)).toEqual({ ...from, done: false });
        expect(HV.tossAt(H.toss, from, to, H)).toEqual({ x: to.x, y: to.y, z: to.z, done: true });
        expect(HV.tossAt(H.toss * 3, from, to, H)).toEqual({ x: to.x, y: to.y, z: to.z, done: true });
        const mid = HV.tossAt(H.toss / 2, from, to, H);
        expect(mid.y).toBeCloseTo((from.y + to.y) / 2 + H.arc, 12);
        expect(mid.done).toBe(false);
        // Quick: a log does not hang in the air.
        expect(H.toss).toBeLessThanOrEqual(0.6);
    });

    test('IT IS THE HOLD, DRAWN: out as far as the log has got, with the log under it and the sleeve back to the visitor', () => {
        hand.reset();
        expect(hand.group.visible).toBe(false);
        expect(hand.log.visible).toBe(false);
        expect(hand.update(1 / 60, { feed: 0 })).toBe(0);
        expect(hand.group.visible).toBe(false);
        for (const feed of [0.2, 0.5, 0.85]) {
            expect(hand.update(1 / 60, { feed })).toBe(feed);
            const at = HV.handAt(feed, H);
            expect(hand.group.visible).toBe(true);
            expect(hand.group.position.toArray()).toEqual([at.x, at.y, at.z]);
            expect(hand.state.holding).toBe(true);
            // The log is in it: under the palm, across the hand.
            expect(hand.log.visible).toBe(true);
            expect(hand.log.position.x).toBe(at.x);
            expect(hand.log.position.y).toBeCloseTo(at.y - under, 12);
            expect(hand.log.position.z).toBeCloseTo(at.z + H.palm.length / 2, 12);
            // The sleeve runs from the wrist to the visitor's own side.
            built.scene.updateMatrixWorld(true);
            const end = new THREE.Vector3(0, 0, -1).applyMatrix4(hand.sleeve.matrixWorld);
            expect(end.x).toBeCloseTo(H.anchor.x, 9);
            expect(end.y).toBeCloseTo(H.anchor.y, 9);
            expect(end.z).toBeCloseTo(H.anchor.z, 9);
            // And the palm is ahead of the wrist, toward the fire.
            const palm = hand.palm.getWorldPosition(new THREE.Vector3());
            expect(palm.distanceTo(new THREE.Vector3(H.anchor.x, H.anchor.y, H.anchor.z))).toBeGreaterThan(end.distanceTo(hand.group.position));
        }
        // It is a picture: it throws no shadow into the beam.
        for (const part of [hand.sleeve, hand.palm, hand.log]) expect(part.castShadow).toBe(false);
    });

    test('LET GO EARLY AND IT COMES BACK WITH THE LOG STILL IN IT, and a hold begun again does not jerk it', () => {
        hand.reset();
        hand.update(1 / 60, { feed: 0.6 });
        const dt = 1 / 60;
        let out = 0.6;
        let frames = 0;
        while (out > 0.3) {
            const now = hand.update(dt, { feed: 0 });
            expect(now).toBeCloseTo(Math.max(0, out - dt / H.back), 12);
            expect(hand.log.visible).toBe(true);
            out = now;
            frames += 1;
        }
        // A hold begun again while it is on its way back: it goes on from
        // where it is, and is not thrown back to the start.
        expect(hand.update(dt, { feed: 0.02 })).toBe(out);
        expect(hand.update(dt, { feed: 0.5 })).toBe(0.5);
        // All the way back, it is put away, log and all.
        for (let i = 0; i < 120; i++) hand.update(dt, { feed: 0 });
        expect(hand.state.out).toBe(0);
        expect(hand.group.visible).toBe(false);
        expect(hand.log.visible).toBe(false);
        expect(hand.state.holding).toBe(false);
        expect(frames).toBeGreaterThan(3);
        // The whole way back is a third of a second or so.
        expect(H.back).toBeLessThanOrEqual(0.5);
    });

    test('THE HOLD DONE, THE LOG LEAVES THE HAND AND FALLS INTO THE FIRE, and the hand goes back empty', () => {
        hand.reset();
        hand.update(1 / 60, { feed: 0.98 });
        hand.update(1 / 60, { fed: true });
        expect(hand.state.out).toBe(1);
        expect(hand.state.holding).toBe(false);
        expect(hand.log.visible).toBe(true);
        const from = hand.log.position.clone();
        const over = HV.handAt(1, H);
        // It leaves from under the palm with the hand all the way out, and
        // is one frame on its way already.
        const left = { x: over.x, y: over.y - under, z: over.z + H.palm.length / 2 };
        const first = HV.tossAt(1 / 60, left, C.fire.at, H);
        expect(from.distanceTo(new THREE.Vector3(first.x, first.y, first.z))).toBeLessThan(1e-9);
        const dt = 1 / 60;
        const fire = new THREE.Vector3(C.fire.at.x, C.fire.at.y, C.fire.at.z);
        let far = from.distanceTo(fire);
        let frames = 0;
        let lastSeen = null;
        let out = 1;
        while (hand.log.visible && frames < 200) {
            const now = hand.update(dt, { feed: 0 });
            // The hand is already on its way back, and it is empty. (It is
            // home before the log lands: the log is in the air by itself.)
            if (out > 0) expect(now).toBeLessThan(out);
            else expect(now).toBe(0);
            expect(hand.state.holding).toBe(false);
            out = now;
            if (hand.log.visible) {
                const d = hand.log.position.distanceTo(fire);
                expect(d).toBeLessThan(far + 0.03);
                far = Math.min(far, d);
                lastSeen = hand.log.position.clone();
                // It tumbles as it goes.
                expect(hand.log.rotation.x).toBeGreaterThan(0);
            }
            frames += 1;
        }
        // In the air for the toss's own time, to the frame.
        expect(Math.abs((frames + 1) * dt - H.toss)).toBeLessThanOrEqual(dt + 1e-9);
        expect(lastSeen.distanceTo(fire)).toBeLessThan(0.2);
        expect(hand.state.tossed).toBe(null);
        for (let i = 0; i < 60; i++) hand.update(dt, { feed: 0 });
        expect(hand.group.visible).toBe(false);
        expect(hand.log.visible).toBe(false);
    });

    test('IT IS SEEN BY THE FIRE\'S GLOW: warm, by how well the fire burns, and faint but there with the fire out', () => {
        const G = H.glow;
        expect(HV.glowOf(1, H)).toBe(1);
        expect(HV.glowOf(0, H)).toBe(G.least);
        expect(HV.glowOf(undefined, H)).toBe(G.least);
        expect(HV.glowOf(7, H)).toBe(1);
        let last = HV.glowOf(0, H);
        for (let fuel = 0.05; fuel <= 1.0001; fuel += 0.05) {
            expect(HV.glowOf(fuel, H)).toBeGreaterThan(last);
            last = HV.glowOf(fuel, H);
        }
        expect(G.least).toBeGreaterThan(0.05);
        expect(G.least).toBeLessThan(0.3);
        hand.reset();
        hand.update(1 / 60, { feed: 0.5, fuel: 1 });
        const parts = [[hand.sleeve.material, H.sleeve.color, G.sleeve], [hand.palm.material, H.palm.color, G.palm], [hand.log.material, P.color, G.log]];
        const tint = new THREE.Color(0xffffff).lerp(new THREE.Color(C.fire.color), G.warm);
        const full = parts.map(([material, color, share]) => {
            const own = new THREE.Color(color);
            expect(material.isMeshLambertMaterial).toBe(true);
            expect(material.emissive.r).toBeCloseTo(own.r * tint.r * share, 9);
            expect(material.emissive.g).toBeCloseTo(own.g * tint.g * share, 9);
            expect(material.emissive.b).toBeCloseTo(own.b * tint.b * share, 9);
            // Warmer than its own color: it is firelight.
            expect(material.emissive.r / material.emissive.b).toBeGreaterThan((own.r / own.b) * 1.5);
            // Seen, and never a lamp: under the brightness of a lit thing.
            expect(material.emissive.r).toBeGreaterThan(0.02);
            expect(material.emissive.r).toBeLessThan(0.6);
            return material.emissive.r;
        });
        // A low fire shows less of it, and a dead one the least.
        hand.update(1 / 60, { feed: 0.5, fuel: 0.25 });
        parts.forEach(([material], i) => expect(material.emissive.r).toBeCloseTo(full[i] * HV.glowOf(0.25, H), 2));
        hand.update(1 / 60, { feed: 0.5, fuel: 0 });
        parts.forEach(([material], i) => {
            expect(material.emissive.r).toBeCloseTo(full[i] * G.least, 9);
            expect(material.emissive.r).toBeGreaterThan(0);
        });
        hand.reset();
    });
});

describe('THE BURNING STICKS, DRAWN (brandview.js)', () => {
    const K = C.brand;
    const thrown = () => {
        const list = [];
        const fire = { fuel: 1, out: false };
        B.throwBrand(list, fire, { yaw: 0.4, pitch: -0.2 }, C, woods);
        return list;
    };

    test('as many as may burn at once, put away until one is thrown', () => {
        expect(sticks.sticks).toHaveLength(K.most);
        sticks.update([], 0);
        expect(sticks.sticks.every((drawn) => !drawn.one.visible)).toBe(true);
        sticks.update(null, 0);
        expect(sticks.sticks.every((drawn) => !drawn.one.visible)).toBe(true);
        // The flame is unlit, as the fire's flames are, and the stick is not.
        for (const drawn of sticks.sticks) {
            expect(drawn.flame.material.isMeshBasicMaterial).toBe(true);
            expect(drawn.stick.material.isMeshLambertMaterial).toBe(true);
            expect(drawn.flame.material.depthWrite).toBe(false);
        }
    });

    test('IT IS WHERE THE RULE HAS IT: turning end over end on the way out, burning, then lying still where it landed', () => {
        const list = thrown();
        const brand = list[0];
        let turned = 0;
        let lastY = null;
        let peak = 0;
        for (let t = 0; t < K.flight - 1e-9; t += 1 / 60) {
            sticks.update(list, t);
            const drawn = sticks.sticks[0];
            const at = B.brandAt(brand, C);
            expect(drawn.one.visible).toBe(true);
            expect(drawn.one.position.toArray()).toEqual([at.x, at.y, at.z]);
            expect(drawn.one.rotation.z).toBeGreaterThanOrEqual(turned);
            turned = drawn.one.rotation.z;
            // Alight from the moment it leaves the hand.
            expect(drawn.flame.visible).toBe(true);
            expect(drawn.flame.scale.x).toBeGreaterThan(0.8);
            peak = Math.max(peak, at.y);
            lastY = at.y;
            B.stepBrands(list, 1 / 60, C);
        }
        expect(turned).toBeGreaterThan(Math.PI * 2);
        expect(peak).toBeGreaterThan(C.seat.eyeHeight);
        expect(lastY).toBeLessThan(peak);
        B.stepBrands(list, 1 / 30, C);
        expect(brand.landed).toBe(true);
        sticks.update(list, 1);
        const drawn = sticks.sticks[0];
        expect(drawn.one.position.toArray()).toEqual([brand.x, K.height, brand.z]);
        expect(drawn.one.rotation.z).toBe(0);
        // It lies ON the ground: not sunk into it and not floating over it.
        expect(K.height - K.stick.radius).toBeGreaterThanOrEqual(0);
        expect(K.height - K.stick.radius).toBeLessThan(0.05);
        expect(sticks.sticks[1].one.visible).toBe(false);
    });

    test('ITS FLAME SHRINKS AS IT BURNS DOWN, is small and not gone at the last, and wavers only for a visitor who has not asked for less motion', () => {
        expect(BV.flameOf(1)).toBe(1);
        expect(BV.flameOf(0)).toBe(0);
        expect(BV.flameOf(-1)).toBe(0);
        expect(BV.flameOf(4)).toBe(1);
        expect(BV.flameOf(0.01)).toBeGreaterThan(0.3);
        for (let left = 0.1; left < 1; left += 0.1) expect(BV.flameOf(left + 0.05)).toBeGreaterThan(BV.flameOf(left));
        const brand = { id: 1, x: 4, z: -7, from: { x: 0, y: 1, z: 0 }, air: 9, landed: true, left: 0.5 };
        // Still: exactly its size, at any moment.
        for (const t of [0, 0.37, 2.9]) {
            sticks.update([brand], t, { still: true });
            expect(sticks.sticks[0].flame.scale.toArray()).toEqual([BV.flameOf(0.5), BV.flameOf(0.5), BV.flameOf(0.5)]);
        }
        // Wavering: round its size, a little, and never a flash.
        const sizes = [];
        for (let t = 0; t < 2; t += 1 / 60) {
            sticks.update([brand], t);
            sizes.push(sticks.sticks[0].flame.scale.y);
        }
        expect(Math.max(...sizes)).toBeGreaterThan(BV.flameOf(0.5) * 1.1);
        expect(Math.min(...sizes)).toBeLessThan(BV.flameOf(0.5) * 0.9);
        expect(Math.max(...sizes)).toBeLessThanOrEqual(BV.flameOf(0.5) * 1.18 + 1e-12);
        for (let i = 1; i < sizes.length; i++) expect(Math.abs(sizes[i] - sizes[i - 1])).toBeLessThan(0.03);
        // In the air and still: it does not tumble either.
        const flying = { id: 2, x: 4, z: -7, from: { x: 0, y: 1, z: 0 }, air: K.flight / 2, landed: false, left: 0 };
        sticks.update([flying], 0, { still: true });
        expect(sticks.sticks[0].one.rotation.z).toBe(0);
        sticks.update([flying], 0);
        expect(sticks.sticks[0].one.rotation.z).toBeCloseTo(Math.PI * 1.5, 12);
        // Two at once are two sticks, lying at two angles, and a spent one is put away.
        sticks.update([brand, { ...brand, id: 2, x: -3, z: -6 }], 0, { still: true });
        expect(sticks.sticks.map((one) => one.one.visible)).toEqual([true, true]);
        expect(sticks.sticks[0].one.rotation.y).not.toBe(sticks.sticks[1].one.rotation.y);
        sticks.update([{ ...brand, id: 2, x: -3, z: -6 }], 0, { still: true });
        expect(sticks.sticks.map((one) => one.one.visible)).toEqual([true, false]);
        expect(sticks.sticks[0].one.position.x).toBe(-3);
        sticks.update([], 0);
    });
});

describe('A LOG THAT LANDS, AND THE COALS UNDER IT (fireview.js, TASKS N8)', () => {
    const { coals: K, leap } = C.fire;

    test('the flames jump as it lands and settle, and the LIGHT does not: how far the fire holds them is the rule\'s', () => {
        const tall = (t, options) => {
            const shimmer = fireView.update(t, 0.8, options);
            return { tall: fireView.flames.reduce((sum, flame) => sum + flame.scale.y, 0), shimmer };
        };
        // Long after any log, at this same moment of the shimmer.
        fireView.land(-100);
        const at = [10, 10.2, 10.5, 10 + leap.seconds];
        const before = at.map((t) => tall(t));
        fireView.land(10);
        const after = at.map((t) => tall(t));
        expect(after[0].tall / before[0].tall).toBeCloseTo(1 + leap.by, 6);
        expect(after[1].tall).toBeGreaterThan(before[1].tall * 1.1);
        expect(after[2].tall / before[2].tall).toBeLessThan(after[1].tall / before[1].tall);
        expect(after[3].tall).toBeCloseTo(before[3].tall, 9);
        after.forEach((one, i) => expect(one.shimmer).toBe(before[i].shimmer));
        // A visitor who asks for less motion is not shown the jump.
        fireView.land(-100);
        const still = tall(10, { still: true }).tall;
        fireView.land(10);
        expect(tall(10, { still: true }).tall).toBe(still);
        fireView.land(-Infinity);
        expect(FV.leapAt(-1, leap)).toBe(0);
        expect(FV.leapAt(Infinity, leap)).toBe(0);
    });

    test('the coals swell and sink slowly, and NEVER FLASH: no more than a little of their glow in any third of a second', () => {
        let low = Infinity;
        let high = 0;
        for (let t = 0; t < 20; t += 1 / 30) {
            const now = FV.coalsAt(t, 1, K);
            low = Math.min(low, now);
            high = Math.max(high, now);
            expect(Math.abs(FV.coalsAt(t + 1 / 3, 1, K) - now)).toBeLessThan(0.1);
        }
        expect(high).toBeLessThanOrEqual(K.most + 1e-12);
        expect(low).toBeGreaterThan(high * (1 - K.share) - 0.01);
        expect(high - low).toBeGreaterThan(0.05);
        // With less motion asked for they only glow.
        expect(FV.coalsAt(3, 0.5, K, { still: true })).toBe(FV.coalsAt(9.3, 0.5, K, { still: true }));
        // A knock takes most of it, and less fire is less glow.
        expect(FV.coalsAt(3, 1, K, { drawn: 1 })).toBeLessThan(FV.coalsAt(3, 1, K) * 0.4);
        expect(FV.coalsAt(3, 0.2, K, { still: true })).toBeLessThan(FV.coalsAt(3, 0.8, K, { still: true }));
        expect(FV.coalsAt(3, 0, K)).toBe(0);
    });
});

describe('WHAT RISES OFF THE FIRE (emberview.js, TASKS N8)', () => {
    test('one set of dots for all of it, added to the frame, and none shown with less motion asked for or with nothing to rise', () => {
        const scene = new THREE.Scene();
        const view = createEmberView(scene, C);
        expect(scene.children).toEqual([view.points]);
        expect(view.points.material.blending).toBe(THREE.AdditiveBlending);
        expect(view.points.material.depthWrite).toBe(false);
        expect(view.update(4, 1 / 60, { fuel: 1 })).toBeGreaterThan(5);
        expect(view.points.visible).toBe(true);
        expect(view.update(4, 1 / 60, { fuel: 1, still: true })).toBe(0);
        expect(view.points.visible).toBe(false);
        expect(view.update(4, 1 / 60, { fuel: 0 })).toBe(0);
        expect(view.points.visible).toBe(false);
    });

    test('a burst goes up from where it is thrown, dies, and leaves nothing lit behind it; `clear` is at once', () => {
        const view = createEmberView(new THREE.Scene(), C);
        const { log } = C.fire.embers.sparks;
        const first = view.count * 3;
        const sparks = () => Array.from(view.color.slice(first)).reduce((sum, v) => sum + v, 0);
        view.burst({ x: 3, y: 0.1, z: -4 }, log);
        // A fire that is out still throws them, and they alone are lit.
        expect(view.update(4, 0.05, { fuel: 0 })).toBe(log);
        expect(sparks()).toBeGreaterThan(1);
        for (let i = 0; i < log; i++) {
            expect(Math.hypot(view.position[first + i * 3] - 3, view.position[first + i * 3 + 2] + 4)).toBeLessThan(0.2);
            expect(view.position[first + i * 3 + 1]).toBeGreaterThan(0.05);
        }
        view.update(4, C.fire.embers.sparks.life[1], { fuel: 1 });
        expect(sparks()).toBe(0);
        view.burst({ x: 3, y: 0.1, z: -4 }, log);
        view.clear();
        view.update(4, 0.01, { fuel: 1 });
        expect(sparks()).toBe(0);
    });
});
