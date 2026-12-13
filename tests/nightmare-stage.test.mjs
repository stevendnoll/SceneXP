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
const { createWatcherView, facingOf } = await import('../www/nightmare/js/watcherview.js');

const DEG = Math.PI / 180;

let THREE;
let built;
let woods;
let woodsView;
let watchers;
let fireView;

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
        fireView.update(1.7, 0);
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

    test('the glint in a figure\'s eyes is not drawn until it is asked for', () => {
        const eye = watchers.materials[2];
        expect(eye.isMeshBasicMaterial).toBe(true);
        expect(eye.visible).toBe(false);
        watchers.setShine(0.6);
        expect(eye.visible).toBe(true);
        expect(eye.opacity).toBeCloseTo(0.6, 12);
        watchers.setShine(0);
        expect(eye.visible).toBe(false);
    });
});
