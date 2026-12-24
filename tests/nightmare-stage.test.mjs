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
const K = await import('../www/nightmare/js/carving.js');
const S = await import('../www/nightmare/js/stage.js');
const W = await import('../www/nightmare/js/woods.js');
const WV = await import('../www/nightmare/js/woodsview.js');
const FV = await import('../www/nightmare/js/fireview.js');
const { createWatcherView, facingOf, eyeWidth, lurchAt } = await import('../www/nightmare/js/watcherview.js');
const HV = await import('../www/nightmare/js/handview.js');
const FR = await import('../www/nightmare/js/fire.js');
const { createEmberView } = await import('../www/nightmare/js/emberview.js');
const BV = await import('../www/nightmare/js/brandview.js');
const B = await import('../www/nightmare/js/brands.js');
const B2 = await import('../www/nightmare/js/pyre.js');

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

    test('ZOOMED, THE PICTURE IS THAT MANY TIMES AS LARGE (Steve, 2026-12-20): the lens narrows by its tangent, and by nothing for no zoom', () => {
        const Z = C.lens.zoom;
        for (const aspect of [16 / 9, 4 / 3, 9 / 19.5]) {
            const whole = S.fovFor(aspect, C.lens);
            expect(S.zoomedFov(whole, 1)).toBeCloseTo(whole, 12);
            for (const zoom of Z.stops) {
                const fov = S.zoomedFov(whole, zoom);
                expect(Math.tan(whole * DEG / 2) / Math.tan(fov * DEG / 2)).toBeCloseTo(zoom, 9);
                // A thing a little off the middle of the view is that many
                // times as far from the middle of the picture.
                const eye = { x: 0, y: C.seat.eyeHeight, z: 0 };
                const point = { x: 0.6, y: C.seat.eyeHeight + 0.3, z: -20 };
                const view = { yaw: 0, pitch: 0 };
                const plain = S.screenSpot(point, eye, view, whole, aspect);
                const near = S.screenSpot(point, eye, view, fov, aspect);
                expect((near.x - 0.5) / (plain.x - 0.5)).toBeCloseTo(zoom, 6);
                expect((near.y - 0.5) / (plain.y - 0.5)).toBeCloseTo(zoom, 6);
            }
            // As far in as it goes it is still a view and not a keyhole:
            // over twenty degrees from top to bottom, and over a dozen
            // across on the tallest phone (where the whole frame is then
            // inside the beam, which is 26 degrees wide).
            const least = S.zoomedFov(whole, Z.max);
            expect(least).toBeGreaterThan(20);
            expect(S.acrossFor(aspect, least)).toBeGreaterThan(12);
        }
        // Nonsense is the whole view.
        for (const zoom of [0, -2, NaN, undefined, null]) expect(S.zoomedFov(60, zoom)).toBeCloseTo(60, 12);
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
        // (The arm that feeds the fire is no longer among them: it is
        // drawn in the colors cut into it, handview.js, and held below.)
        expect(lit.length).toBeGreaterThan(5);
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

    test('THE PIECES OF A TRUNK MEET, with nothing to be seen between them, and every dead stub comes out of the trunk (Steve, 2026-12-24)', () => {
        const { height, radius } = C.woods.tree.reference;
        // (And one more, where the picture of the bark meets itself.)
        const sides = C.woods.sides[0] + 1;
        for (let variant = 0; variant < C.woods.variants; variant++) {
            const tree = W.treeOf(C.woods.seed + 101 * (variant + 1), C.woods.tree);
            const arrays = WV.treeArrays(tree, C.woods.tree, C.woods.sides);
            const pieces = tree.segments.filter((s) => s.depth === 0 && !s.stub);
            expect(pieces).toHaveLength(C.woods.tree.trunk.pieces);
            // Each piece is a pair of corners a side, its foot and its head.
            const corner = (piece, j, end) => Array.from(arrays.position.slice(((piece * sides + j) * 2 + end) * 3, ((piece * sides + j) * 2 + end) * 3 + 3));
            for (let piece = 1; piece < pieces.length; piece++) for (let j = 0; j < sides; j++) {
                corner(piece - 1, j, 1).forEach((v, k) => expect(v).toBeCloseTo(corner(piece, j, 0)[k], 5));
            }
            for (const stub of tree.segments.filter((s) => s.stub)) {
                const on = pieces.find((s) => stub.from[1] <= s.to[1]);
                const k = (stub.from[1] - on.from[1]) / (on.to[1] - on.from[1]);
                const off = [0, 2].map((i) => stub.from[i] - (on.from[i] + (on.to[i] - on.from[i]) * k));
                expect(Math.hypot(...off) * height).toBeLessThan(radius * 0.05);
            }
        }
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
        // NO CHILD ANY MORE (Steve, 2026-12-20: "the figures look too
        // small"). It was the height of one. Now it is a tall person's,
        // and the others are a meter over that.
        expect(little.boundingBox.max.y).toBeGreaterThan(1.85);
        expect(little.boundingBox.max.y).toBeLessThan(2.2);
        expect(tall.boundingBox.max.y * C.watch.kinds.tall.size).toBeGreaterThan(3);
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

    // Steve, 2026-12-23: "the figures still aren't scary enough". What each
    // of the six LOOKS like is in tests/nightmare-carving. Here it is drawn.
    describe('HOW THEY ARE FOUND, DRAWN (2026-12-23)', () => {
        const eyeAt = (view, index) => {
            const matrix = new THREE.Matrix4();
            view.eyes.getMatrixAt(index, matrix);
            // (Read from the matrix itself: three will not take apart one
            // that has no size, and an eye that is not there has none.)
            const e = matrix.elements;
            return { at: new THREE.Vector3(e[12], e[13], e[14]), wide: Math.hypot(e[0], e[1], e[2]) };
        };
        const LURCH = C.figure.shine.lurch;

        test('A POSE CAN TURN THE WHOLE OF IT: one with its back to the seat is drawn turned that far, on top of facing the seat, and one going is turned again', () => {
            const spot = W.pointAt(0.7, 12);
            const facing = facingOf(spot.x, spot.z);
            const turnOf = (pose, away = false) => {
                watchers.place([{ ...spot, pose, leg: null, seed: 1009, away }]);
                return watchers.group.children[0].rotation.y;
            };
            expect(turnOf('stand')).toBeCloseTo(facing, 12);
            expect(turnOf('back')).toBeCloseTo(facing + K.yawIn('back'), 12);
            expect(turnOf('over')).toBeCloseTo(facing + K.yawIn('over'), 12);
            expect(turnOf('overRight')).toBeCloseTo(facing - K.yawIn('over'), 12);
            expect(turnOf('cling')).toBeCloseTo(facing + Math.PI, 12);
            expect(turnOf('stand', true)).toBeCloseTo(facing + Math.PI, 12);
            // ITS FACE IS WHERE THE RULE OF LIGHT HAS ITS HEAD, whichever
            // way it is turned: the carving and the rule turn together.
            for (const pose of ['back', 'over', 'overRight', 'cling', 'stride']) {
                watchers.place([{ ...spot, pose, leg: null, seed: 1009, size: 1.15 }]);
                const mesh = watchers.group.children[0];
                mesh.updateMatrixWorld(true);
                const eyes = mesh.geometry.userData.eyes.map((eye) => new THREE.Vector3(...eye).applyMatrix4(mesh.matrixWorld));
                const middle = eyes[0].clone().add(eyes[1]).multiplyScalar(0.5);
                const head = L.figurePoints({ ...spot, pose, size: 1.15 }, C)[0];
                expect(Math.hypot(middle.x - head.x, middle.z - head.z)).toBeLessThan(0.3);
                expect(Math.abs(middle.y - head.y)).toBeLessThan(0.45);
            }
            watchers.place([]);
        });

        test('ONE UP A TREE is drawn that far up, and the rule of light has it there', () => {
            const spot = W.pointAt(-1.2, 11);
            const up = C.watch.climb.up;
            watchers.place([{ ...spot, pose: 'cling', leg: null, seed: 1009, size: 1.15, up }, { ...spot, x: spot.x + 2, pose: 'stand', leg: null, seed: 1010 }]);
            const [high, low] = watchers.group.children;
            expect(high.position.toArray()).toEqual([spot.x, up, spot.z]);
            expect(low.position.y).toBe(0);
            high.updateMatrixWorld(true);
            high.geometry.computeBoundingBox();
            const box = high.geometry.boundingBox.clone().applyMatrix4(high.matrixWorld);
            expect(box.min.y).toBeCloseTo(up, 6);
            // Every place the rule measures on it is inside what is drawn.
            for (const point of L.figurePoints({ ...spot, pose: 'cling', size: 1.15, up }, C)) {
                expect(point.y).toBeGreaterThan(box.min.y - 0.05);
                expect(point.y).toBeLessThan(box.max.y + 0.05);
                expect(Math.hypot(point.x - spot.x, point.z - spot.z)).toBeLessThan(0.9);
            }
            // (Nothing is drawn under the ground for a number that is not a height.)
            watchers.place([{ ...spot, pose: 'stand', leg: null, seed: 1009, up: -3 }]);
            expect(watchers.group.children[0].position.y).toBe(0);
            // And a face is still put where it is asked for, under it.
            watchers.place([{ ...spot, pose: 'stand', leg: null, seed: 1009, y: -1.5 }]);
            expect(watchers.group.children[0].position.y).toBe(-1.5);
            watchers.place([]);
        });

        test('NO TWO ALIKE: each carving is a geometry of its own, cut once, and the one with half a head has one eye and one glint', () => {
            const spot = W.pointAt(0.4, 8);
            const geometryOf = (make) => {
                watchers.place([{ ...spot, pose: 'stand', leg: null, seed: 1009, make }]);
                return watchers.group.children[0].geometry;
            };
            const cut = C.figure.makes.map((make) => geometryOf(make));
            expect(new Set(cut).size).toBe(C.figure.makes.length);
            // The same one again is the same geometry, and one that says no
            // make is the whole one's shape.
            C.figure.makes.forEach((make, i) => expect(geometryOf(make)).toBe(cut[i]));
            const whole = cut[C.figure.makes.indexOf('whole')];
            const plain = geometryOf(undefined);
            expect(Array.from(plain.attributes.position.array)).toEqual(Array.from(whole.attributes.position.array));
            // None costs more to draw than the whole one.
            for (const geometry of cut) expect(geometry.attributes.position.count).toBeLessThanOrEqual(whole.attributes.position.count);
            // ONE EYE: the one it has is drawn, and the one it has not is nothing.
            watchers.place([{ ...spot, pose: 'stand', leg: null, seed: 1009, make: 'split' }, { ...W.pointAt(1.4, 8), pose: 'stand', leg: null, seed: 1010, make: 'blank' }]);
            expect(watchers.group.children[0].geometry.userData.eyes).toHaveLength(1);
            watchers.setShine(1);
            expect(eyeAt(watchers, 0).wide).toBeGreaterThan(0);
            expect(eyeAt(watchers, 1).wide).toBe(0);
            expect(watchers.eyesNow()[0][1]).toBeNull();
            expect(watchers.eyesNow()[0][0]).toHaveLength(3);
            // The one with no face has both of its eyes.
            expect(eyeAt(watchers, 2).wide).toBeGreaterThan(0);
            expect(eyeAt(watchers, 3).wide).toBeGreaterThan(0);
            expect(watchers.eyesNow()[1].every((at) => at !== null)).toBe(true);
            // A lone eye is drawn at its own size, not pinched to a pair's gap.
            const lone = eyeAt(watchers, 0);
            const off = lone.at.distanceTo(new THREE.Vector3(0, C.seat.eyeHeight, 0));
            expect(lone.wide).toBeCloseTo(eyeWidth(off + C.figure.shine.ahead, Infinity, C.figure.shine), 6);
            expect(lone.wide / off).toBeGreaterThan(C.figure.shine.least * 0.99);
            // And the next one stood there has two again.
            watchers.place([{ ...spot, pose: 'stand', leg: null, seed: 1009, make: 'whole' }]);
            expect(eyeAt(watchers, 1).wide).toBeGreaterThan(0);
            watchers.setShine(0);
            watchers.place([]);
        });

        test('ONE THAT HAS NOT LOOKED ROUND HAS NO EYES TO SEE, whatever it is told to show, and they are there when its head comes round', () => {
            const spots = [W.pointAt(0.4, 12), W.pointAt(-2.1, 12)];
            watchers.place([{ ...spots[0], pose: 'back', leg: null, seed: 1009 }, { ...spots[1], pose: 'over', leg: null, seed: 1010 }]);
            watchers.setShine(0.8);
            expect(watchers.shining()).toEqual([0, 0.8]);
            watchers.place([{ ...spots[0], pose: 'over', leg: null, seed: 1009 }, { ...spots[1], pose: 'back', leg: null, seed: 1010 }]);
            watchers.glint([0.8, 0.8]);
            expect(watchers.shining()).toEqual([0.8, 0]);
            // Every pose that has its face to the seat has them.
            for (const pose of Object.keys(K.POSES)) {
                watchers.place([{ ...spots[0], pose, leg: null, seed: 1009 }]);
                watchers.glint([0.5]);
                expect(`${pose} ${watchers.shining()[0]}`).toBe(`${pose} ${K.seesIn(pose) ? 0.5 : 0}`);
            }
            watchers.setShine(0);
            watchers.place([]);
        });

        test('HOW A PAIR OF EYES COMES ON (`lurchAt`): slow off the mark, fastest as it arrives, there at the end and no farther, with the weight coming down in the middle', () => {
            const at = (t) => lurchAt(t, LURCH);
            expect(at(0)).toEqual({ along: 0, dip: 0 });
            expect(at(1).along).toBe(1);
            expect(at(1).dip).toBeCloseTo(0, 12);
            expect(at(-3)).toEqual(at(0));
            expect(at(7).along).toBe(1);
            let last = 0;
            for (let t = 0.05; t <= 1.0001; t += 0.05) {
                expect(at(t).along).toBeGreaterThan(last);
                last = at(t).along;
            }
            // Behind a steady walk all the way, and quickest at the end.
            expect(at(0.5).along).toBeLessThan(0.35);
            expect(at(1).along - at(0.9).along).toBeGreaterThan((at(0.2).along - at(0.1).along) * 2);
            expect(at(0.5).dip).toBeCloseTo(LURCH.dip, 12);
            // IT IS QUICK AND IT IS SMALL: under a quarter of a second, and
            // a dip a hand deep. A step is not a walk.
            expect(LURCH.seconds).toBeLessThan(0.25);
            expect(LURCH.dip).toBeLessThan(0.1);
            // The reach is every step a night has, down from a tree
            // included, and not a place across the woods.
            expect(LURCH.reach).toBeGreaterThan(C.watch.climb.up + C.watch.step * 0.5);
            expect(LURCH.reach).toBeLessThan(C.watch.from[0] / 3);
        });

        test('ITS EYES ARE SEEN TO COME: a step puts the body there at once and its eyes go from where they were, by who it is, AND STOP DEAD WHEN A LIGHT HAS IT', () => {
            const scene = new THREE.Scene();
            const view = createWatcherView(scene, C, { lurch: true });
            expect(view.lurches).toBe(true);
            expect(watchers.lurches).toBe(false);
            expect(createWatcherView(new THREE.Scene(), C, { lurch: false }).lurches).toBe(false);
            const pairOf = (list) => list.map((pair) => pair.map((at) => (at ? new THREE.Vector3(...at) : null)));
            const from = W.pointAt(0.4, 8);
            const to = W.pointAt(0.4, 8 - C.watch.step);
            const one = (spot, pose = 'stride', id = 7) => ({ ...spot, id, pose, leg: null, seed: 1009, size: 1.15 });
            view.place([one(from)]);
            const began = pairOf(view.eyesNow())[0];
            // Stood for the first time, its eyes are where its carving has them.
            expect(view.lurch(0.01)).toBe(0);
            view.place([one(to, 'strideRight')]);
            // THE BODY IS THERE AT ONCE.
            expect(view.group.children[0].position.toArray()).toEqual([to.x, 0, to.z]);
            // Its eyes have not left yet.
            const still = pairOf(view.eyesNow())[0];
            still.forEach((at, side) => expect(at.distanceTo(began[side])).toBeLessThan(1e-9));
            // Half way through the time, they are a third of the way and
            // under the line by the dip.
            expect(view.lurch(LURCH.seconds / 2)).toBe(1);
            const mid = pairOf(view.eyesNow())[0];
            view.place([one(to, 'strideRight')]);
            // (Placed again where it is, as it is every frame, it goes on
            // from where its eyes are drawn. Nothing starts over.)
            const kept = pairOf(view.eyesNow())[0];
            kept.forEach((at, side) => expect(at.distanceTo(mid[side])).toBeLessThan(1e-9));
            // To the end of it.
            let going = 1;
            let guard = 0;
            const path = [mid];
            while (going && guard++ < 200) {
                going = view.lurch(1 / 60);
                path.push(pairOf(view.eyesNow())[0]);
            }
            expect(guard).toBeLessThan(LURCH.seconds * 60 + 3);
            // They end where its carving has them, exactly, and stay.
            view.group.children[0].updateMatrixWorld(true);
            const carved = view.group.children[0].geometry.userData.eyes.map((eye) => new THREE.Vector3(...eye).applyMatrix4(view.group.children[0].matrixWorld));
            const ended = path[path.length - 1];
            ended.forEach((at, side) => expect(at.distanceTo(carved[side])).toBeLessThan(1e-9));
            expect(view.lurch(1)).toBe(0);
            // On the way they only ever got nearer to it.
            for (let i = 1; i < path.length; i++) expect(path[i][0].distanceTo(carved[0])).toBeLessThanOrEqual(path[i - 1][0].distanceTo(carved[0]) + 1e-9);
            // And half way, they were under the straight line between.
            const line = began[0].clone().lerp(carved[0], lurchAt(0.5, LURCH).along);
            expect(mid[0].x).toBeCloseTo(line.x, 9);
            expect(mid[0].z).toBeCloseTo(line.z, 9);
            expect(line.y - mid[0].y).toBeCloseTo(LURCH.dip, 9);
            // What is drawn is what `eyesNow` says: a hair toward the seat of it.
            expect(eyeAt(view, 0).at.distanceTo(ended[0])).toBeCloseTo(C.figure.shine.ahead, 6);

            // THE MOMENT A LIGHT HAS IT, THEY ARE WHERE IT IS: nothing of one
            // that is held is seen to move.
            const next = W.pointAt(0.4, 8 - 2 * C.watch.step);
            view.place([one(next)]);
            expect(view.lurch(1 / 60, [false])).toBe(1);
            expect(view.lurch(1 / 60, [true])).toBe(0);
            view.group.children[0].updateMatrixWorld(true);
            const there = view.group.children[0].geometry.userData.eyes.map((eye) => new THREE.Vector3(...eye).applyMatrix4(view.group.children[0].matrixWorld));
            pairOf(view.eyesNow())[0].forEach((at, side) => expect(at.distanceTo(there[side])).toBeLessThan(1e-9));
            expect(view.lurch(1 / 60, [false])).toBe(0);

            // ONE PUT SOMEWHERE ELSE ALTOGETHER is not followed across the woods.
            view.place([one(W.pointAt(2.4, 12))]);
            expect(view.lurch(1 / 60)).toBe(0);
            // DOWN OUT OF A TREE, its eyes are seen to drop.
            const trunk = W.pointAt(1.0, 11);
            view.place([{ ...one(trunk, 'cling'), up: C.watch.climb.up }]);
            expect(view.lurch(1 / 60)).toBe(0);
            const high = pairOf(view.eyesNow())[0];
            view.place([one(W.pointAt(1.0, 11 - C.watch.step))]);
            expect(view.lurch(LURCH.seconds / 2)).toBe(1);
            const falling = pairOf(view.eyesNow())[0];
            expect(falling[0].y).toBeLessThan(high[0].y);
            expect(falling[0].y).toBeGreaterThan(1);
            while (view.lurch(1 / 60)) { /* to the ground */ }
            expect(pairOf(view.eyesNow())[0][0].y).toBeLessThan(high[0].y - 1);

            // BY WHO IT IS, NOT WHERE IT IS IN THE LIST. Two of them, and the
            // first goes: the other's eyes come from where its own were.
            const a = W.pointAt(-1, 8);
            const b = W.pointAt(1, 9);
            view.place([one(a, 'stride', 1), one(b, 'stride', 2)]);
            view.lurch(1);
            const mine = pairOf(view.eyesNow())[1];
            view.place([one(W.pointAt(1, 9 - C.watch.step), 'strideRight', 2)]);
            pairOf(view.eyesNow())[0].forEach((at, side) => expect(at.distanceTo(mine[side])).toBeLessThan(1e-9));
            expect(view.lurch(1 / 60)).toBe(1);
            view.lurch(1);
            // Another one stood a step from where that one's eyes are is
            // not that one, and its eyes are its own at once.
            const settled = pairOf(view.eyesNow())[0];
            view.place([one(W.pointAt(1, 9 - 2 * C.watch.step), 'stride', 3)]);
            expect(view.lurch(1 / 60)).toBe(0);
            expect(pairOf(view.eyesNow())[0][0].distanceTo(settled[0])).toBeGreaterThan(0.3);
            // One that says nothing of who it is has no eyes to follow.
            view.place([{ ...one(W.pointAt(1, 9 - 3 * C.watch.step), 'strideRight'), id: undefined }]);
            expect(view.lurch(1 / 60)).toBe(0);
            // ONE WITH ONE EYE: the one it has comes on, and the other is
            // still nothing.
            view.place([{ ...one(a, 'stride', 5), make: 'split' }]);
            view.lurch(1);
            view.place([{ ...one(W.pointAt(-1, 8 - C.watch.step), 'strideRight', 5), make: 'split' }]);
            expect(view.lurch(LURCH.seconds / 2)).toBe(1);
            expect(view.eyesNow()[0][1]).toBeNull();
            expect(view.eyesNow()[0][0]).toHaveLength(3);
            view.lurch(1);
            // One that has gone takes its eyes with it: nothing is left on its way.
            view.place([one(a, 'stride', 5)]);
            view.place([]);
            expect(view.lurch(1 / 60)).toBe(0);
            expect(view.eyesNow()).toEqual([]);
        });

        test('WITHOUT IT (`?lurch=off`, and under reduced motion) a step puts its eyes there at once, as it always did', () => {
            const from = W.pointAt(0.4, 8);
            const to = W.pointAt(0.4, 8 - C.watch.step);
            watchers.place([{ ...from, id: 7, pose: 'stride', leg: null, seed: 1009 }]);
            watchers.place([{ ...to, id: 7, pose: 'strideRight', leg: null, seed: 1009 }]);
            const mesh = watchers.group.children[0];
            mesh.updateMatrixWorld(true);
            const carved = mesh.geometry.userData.eyes.map((eye) => new THREE.Vector3(...eye).applyMatrix4(mesh.matrixWorld));
            watchers.eyesNow()[0].forEach((at, side) => expect(new THREE.Vector3(...at).distanceTo(carved[side])).toBeLessThan(1e-9));
            expect(watchers.lurch(1 / 60)).toBe(0);
            expect(watchers.lurch(1 / 60, [true])).toBe(0);
            // A view asked for it in a scene whose config has none does nothing either.
            const none = createWatcherView(new THREE.Scene(), { ...C, figure: { ...C.figure, shine: { ...C.figure.shine, lurch: null } } }, { lurch: true });
            none.place([{ ...from, id: 7, pose: 'stride', leg: null, seed: 1009 }]);
            none.place([{ ...to, id: 7, pose: 'strideRight', leg: null, seed: 1009 }]);
            expect(none.lurch(1 / 60)).toBe(0);
            expect(none.lurches).toBe(false);
            watchers.place([]);
        });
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

describe('THE DEEP WOODS (Steve, 2026-12-19: "fill in the distant background with a thick canopy/forest")', () => {
    const D = C.woods.deep;
    const [wide, tall] = D.texels;
    const up = D.height / tall;
    let pixels;
    const painted = (x, y) => pixels[(y * wide + x) * 4 + 3] > 0;
    /** The share of the picture that is painted between two heights, in meters. */
    const cover = (from, to) => {
        let on = 0;
        let all = 0;
        for (let y = Math.floor(from / up); y < Math.min(tall, Math.floor(to / up)); y++) {
            for (let x = 0; x < wide; x++) {
                all += 1;
                if (painted(x, y)) on += 1;
            }
        }
        return on / all;
    };

    beforeAll(() => {
        pixels = WV.deepWoodsPixels(D, C.woods.bark);
    });

    test('IT STANDS PAST THE LAST TRUNK, all the way round, and inside everything that would cut it off', () => {
        const farthest = Math.max(...woods.trunks.map((trunk) => Math.hypot(trunk.x, trunk.z)));
        expect(farthest).toBeLessThanOrEqual(C.woods.far.to);
        expect(D.radius).toBeGreaterThan(C.woods.far.to + 10);
        // On the ground, in front of the sky and the stars, inside what
        // the lens draws, and nearer than where the night has gone black.
        expect(D.radius).toBeLessThan(C.woods.ground.radius - 10);
        expect(D.radius).toBeLessThan(C.weather.stars.radius);
        expect(D.radius).toBeLessThan(C.night.sky.radius);
        expect(D.radius).toBeLessThan(C.lens.far);
        expect(D.radius).toBeLessThan(C.night.fade.far);
        // The wall as it is built: every corner on the ring, on the ground
        // or at its top, and EVERY PIECE FACING THE SEAT.
        const arrays = WV.deepWoodsArrays(D);
        expect(arrays.triangles).toBe(D.sides * 2);
        expect(arrays.index).toHaveLength(D.sides * 6);
        for (let v = 0; v < arrays.position.length / 3; v++) {
            const [x, y, z] = arrays.position.slice(v * 3, v * 3 + 3);
            expect(Math.hypot(x, z)).toBeCloseTo(D.radius, 3);
            expect([0, D.height]).toContain(y);
            const [nx, ny, nz] = arrays.normal.slice(v * 3, v * 3 + 3);
            expect(ny).toBe(0);
            expect((nx * x + nz * z) / D.radius).toBeCloseTo(-1, 5);
        }
        for (let t = 0; t < arrays.index.length; t += 3) {
            const [a, b, c] = [0, 1, 2].map((k) => [...arrays.position.slice(arrays.index[t + k] * 3, arrays.index[t + k] * 3 + 3)]);
            const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
            const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
            const facing = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
            // Toward the middle: against the way out to it.
            expect(facing[0] * a[0] + facing[2] * a[2]).toBeLessThan(0);
        }
        // Round enough that its flat pieces are not seen as flat.
        expect(D.radius * (1 - Math.cos(Math.PI / D.sides))).toBeLessThan(0.25);
        // The picture goes round a whole number of times, by the wall's
        // own coordinates, and from the ground to the top once.
        const us = [];
        for (let v = 0; v < arrays.uv.length / 2; v++) us.push(arrays.uv[v * 2]);
        expect(Math.min(...us)).toBe(0);
        expect(Math.max(...us)).toBe(D.repeat);
        expect(Number.isInteger(D.repeat)).toBe(true);
        expect(arrays.uv[1]).toBe(0);
        expect(arrays.uv[3]).toBe(1);
    });

    test('IT IS A PICTURE OF TREES AND NOT TREES: one draw, two triangles a side, and no part of the rule of light', () => {
        const deep = woodsView.deep;
        expect(deep.name).toBe('deep-woods');
        expect(deep.parent).toBe(woodsView.group);
        expect(deep.geometry.index.count / 3).toBe(D.sides * 2);
        expect(deep.castShadow).toBe(false);
        expect(deep.frustumCulled).toBe(false);
        const material = deep.material;
        expect(material.isMeshLambertMaterial).toBe(true);
        // Where it is not painted, the sky and the stars are seen through
        // it. DRAWN WITH THE TREES and not blended over them, so where it
        // is painted it hides the stars behind it.
        expect(material.alphaTest).toBe(D.cutout);
        expect(material.transparent).toBe(false);
        expect(material.depthWrite).toBe(true);
        expect(material.map.isDataTexture).toBe(true);
        expect(material.map.image.width).toBe(wide);
        expect(material.map.image.height).toBe(tall);
        expect(material.map.image.data).toHaveLength(wide * tall * 4);
        expect(material.map.wrapS).toBe(THREE.RepeatWrapping);
        expect(material.map.colorSpace).toBe(THREE.SRGBColorSpace);
        expect(material.map.generateMipmaps).toBe(true);
        // NOTHING BEGINS OUT THERE AND NO BEAM REACHES IT. The woods the
        // rule knows are the trunks, exactly as many as before.
        expect(woods.trunks).toHaveLength(C.woods.near.count + C.woods.far.count);
        expect(woods.deep).toBeUndefined();
        expect(C.torch.reach).toBeLessThan(D.radius);
        expect(Math.max(...C.watch.from)).toBeLessThan(D.radius - 30);
        expect(C.first.knock.range).toBeLessThan(D.radius);
        // And the trees Steve approved are as they were: the same meshes,
        // the same bark, in front of it.
        expect(woodsView.trees.reduce((sum, mesh) => sum + mesh.count, 0)).toBe(woods.trunks.length);
        // (As bright as they were, too: the bark is painted darker than
        // white, and the color is made up for it. tests/nightmare-bark.)
        const plain = new THREE.Color(C.woods.bark);
        for (const { material: { color } } of woodsView.trees) {
            const by = color.r / plain.r;
            expect(by).toBeGreaterThan(1);
            expect([color.g / plain.g, color.b / plain.b].every((k) => Math.abs(k - by) < 1e-6)).toBe(true);
        }
    });

    test('THICK LOW DOWN AND LACE AT THE TOP: no sky under the trees, most of it painted to the height of a tall tree, and thinning out to nothing', () => {
        expect(pixels).toHaveLength(wide * tall * 4);
        expect(D.trees).toBeGreaterThan(800);
        // Along the ground it is solid: the line where the ground stops is
        // never seen.
        expect(cover(0, 1)).toBe(1);
        expect(cover(0, 2)).toBeGreaterThan(0.97);
        // A WALL OF WOODS: four parts in five of it painted, up to 14 m.
        expect(cover(2, 6)).toBeGreaterThan(0.8);
        expect(cover(6, 10)).toBeGreaterThan(0.8);
        expect(cover(10, 14)).toBeGreaterThan(0.8);
        // Then limbs against the sky, fewer the higher: lace, and no edge.
        const bands = [cover(14, 18), cover(18, 22), cover(22, 26), cover(26, 30), cover(30, D.height)];
        for (let i = 1; i < bands.length; i++) expect(bands[i]).toBeLessThan(bands[i - 1]);
        expect(bands[1]).toBeGreaterThan(0.3);
        expect(bands[1]).toBeLessThan(0.8);
        expect(bands[4]).toBeLessThan(0.06);
        // NOTHING IS CUT OFF BY THE TOP OF THE PICTURE: its last rows are
        // clear all the way along.
        const clear = Math.floor(D.clear / up);
        expect(clear).toBeGreaterThanOrEqual(3);
        for (let y = tall - clear + 1; y < tall; y++) for (let x = 0; x < wide; x += 1) if (painted(x, y)) throw new Error(`painted at the top: ${x}, ${y}`);
        // And few trees reach that high at all.
        let reaching = 0;
        const under = Math.floor((D.height - D.clear - 1.5) / up);
        for (let x = 0; x < wide; x++) {
            for (let y = under; y < tall; y++) {
                if (painted(x, y)) {
                    reaching += 1;
                    break;
                }
            }
        }
        expect(reaching / wide).toBeLessThan(0.12);
    });

    test('A TREE LINE AND NOT A HEDGE: where the woods give way to sky is higher here and lower there, by many meters', () => {
        // Where half of it is still painted, for each stretch of 16
        // texels, which is under two meters of wall.
        const ends = [];
        for (let from = 0; from < wide; from += 16) {
            let end = 0;
            for (let y = 0; y < tall; y++) {
                let on = 0;
                for (let x = from; x < from + 16; x++) if (painted(x, y)) on += 1;
                if (on >= 8) end = y;
            }
            ends.push(end * up);
        }
        ends.sort((a, b) => a - b);
        const at = (share) => ends[Math.floor((ends.length - 1) * share)];
        expect(at(0.9) - at(0.1)).toBeGreaterThan(5);
        // Nowhere is it lower than a tree, and nowhere is it a flat top.
        expect(at(0)).toBeGreaterThan(10);
        expect(at(1)).toBeLessThan(D.height - D.clear);
    });

    test('IT GOES ROUND WITH NO SEAM, in the bark\'s own color, the far ones darker, and the same every time', () => {
        // The first column beside the last is like any column beside its
        // neighbor.
        const differ = (a, b) => {
            let rows = 0;
            for (let y = 0; y < tall; y++) if (painted(a, y) !== painted(b, y)) rows += 1;
            return rows;
        };
        let usual = 0;
        for (let x = 200; x < 1200; x++) usual += differ(x, x + 1) / 1000;
        expect(differ(wide - 1, 0)).toBeLessThan(usual * 2);
        expect(usual).toBeGreaterThan(10);
        // The bark's color, never brighter than a trunk is, and as dark as
        // the farthest of them.
        const bark = [(C.woods.bark >> 16) & 255, (C.woods.bark >> 8) & 255, C.woods.bark & 255];
        let most = 0;
        let least = 255;
        let tones = 0;
        const seen = new Set();
        const [low, high] = [{ red: 0, count: 0 }, { red: 0, count: 0 }];
        const [lowFrom, lowTo, highFrom] = [Math.floor(3 / up), Math.floor(10 / up), Math.floor(27 / up)];
        for (let i = 0; i < pixels.length; i += 4) {
            if (!pixels[i + 3]) {
                if (pixels[i] || pixels[i + 1] || pixels[i + 2]) throw new Error('a color where nothing is painted');
                continue;
            }
            if (pixels[i + 3] !== 255) throw new Error('half painted');
            most = Math.max(most, pixels[i]);
            least = Math.min(least, pixels[i]);
            // Warm gray, as the bark is: red over green over blue.
            if (pixels[i] < pixels[i + 1] || pixels[i + 1] < pixels[i + 2]) throw new Error('not the bark\'s color');
            seen.add(pixels[i]);
            tones += 1;
            const row = Math.floor(i / 4 / wide);
            const band = row >= highFrom ? high : row >= lowFrom && row < lowTo ? low : null;
            if (band) {
                band.red += pixels[i];
                band.count += 1;
            }
        }
        expect(tones).toBeGreaterThan(wide * tall * 0.4);
        expect(most).toBeLessThanOrEqual(Math.ceil(bark[0] * 1.05));
        expect(most).toBeGreaterThan(bark[0] * 0.9);
        expect(least).toBeLessThan(bark[0] * D.tone[0]);
        expect(least).toBeGreaterThan(bark[0] * D.tone[0] * 0.7);
        // Many tones between: it has depth, and is not one flat cutout.
        expect(seen.size).toBeGreaterThan(50);
        // THE NEAR ONES STAND IN FRONT. Low down, where trunk is behind
        // trunk, what is seen is the nearer and the lighter: painted the
        // other way round, the dark far ones were on top and this was 59
        // of the bark's 116.
        expect(low.count).toBeGreaterThan(1000);
        expect(low.red / low.count).toBeGreaterThan(bark[0] * 0.62);
        // AND THE FAR ONES ARE SMALLER AS WELL AS DARKER: what reaches
        // highest is the nearest, so the top of it is lighter than the
        // body of it.
        expect(high.count).toBeGreaterThan(1000);
        expect(high.red / high.count).toBeGreaterThan(low.red / low.count + 10);
        // A TREE THAT LEAVES ONE SIDE COMES IN AT THE OTHER. A strip of
        // the same woods a few meters wide, which no crown fits in, is as
        // thick with limbs as the whole of it. (Cut off at its sides it
        // had half of them.)
        const lace = (deep) => {
            const data = WV.deepWoodsPixels(deep, C.woods.bark);
            const across = deep.texels[0];
            let on = 0;
            let all = 0;
            for (let y = Math.floor(14 / up); y < Math.floor(26 / up); y++) {
                for (let x = 0; x < across; x++) {
                    all += 1;
                    if (data[(y * across + x) * 4 + 3]) on += 1;
                }
            }
            return on / all;
        };
        const strips = [0, 1, 2, 3, 4].map((k) => lace({ ...D, texels: [32, tall], repeat: D.repeat * wide / 32, trees: Math.round(D.trees * 32 / wide), seed: D.seed + k }));
        expect(strips.reduce((sum, share) => sum + share, 0) / strips.length).toBeGreaterThan(lace(D) * 0.8);
        // The same every time, and another wood for another seed.
        expect(Buffer.from(WV.deepWoodsPixels(D, C.woods.bark)).equals(Buffer.from(pixels))).toBe(true);
        expect(Buffer.from(WV.deepWoodsPixels({ ...D, seed: D.seed + 1 }, C.woods.bark)).equals(Buffer.from(pixels))).toBe(false);
    });

    test('AS IT IS SEEN FROM THE SEAT: it fills what was empty, and every near tree still stands above it', () => {
        const eye = C.seat.eyeHeight;
        const rise = (height, range) => Math.atan((height - eye) / range) / DEG;
        // The wall of it: from under the horizon to well up the view.
        expect(rise(0, D.radius)).toBeLessThan(0);
        expect(rise(14, D.radius)).toBeGreaterThan(8);
        // (Past the last trunk the ground ran on to its edge, which was a
        // flat line under the sky. The wall is in front of that line.)
        expect(D.radius).toBeLessThan(C.woods.ground.radius);
        // Its topmost twig is lower in the view than the top of any tree
        // near the camp.
        let top = 0;
        for (let y = tall - 1; y >= 0 && !top; y--) for (let x = 0; x < wide; x++) if (painted(x, y)) top = y;
        const wall = rise((top + 1) * up, D.radius);
        const near = woods.trunks.filter((trunk) => trunk.near);
        expect(near.length).toBe(C.woods.near.count);
        for (const trunk of near) expect(rise(trunk.height, Math.hypot(trunk.x, trunk.z))).toBeGreaterThan(wall);
        expect(wall).toBeGreaterThan(15);
        expect(wall).toBeLessThan(30);
    });
});

describe('THE HAND THAT PUTS THE LOG ON (handview.js)', () => {
    const H = C.hand;
    const P = C.camp.woodpile;
    const fire = C.fire.at;
    const between = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    /** Every corner of a cut shape, `[x, y, z]`. */
    const cornersOf = (shape) => Array.from({ length: shape.position.length / 3 }, (_, i) => [...shape.position.slice(i * 3, i * 3 + 3)]);
    /** Every view a log can go on from: inside the feeding cone. */
    const feedingViews = () => {
        const views = [];
        for (let yaw = -24; yaw <= 24; yaw += 3) {
            for (let pitch = -48; pitch <= 0; pitch += 3) {
                const view = { yaw: yaw * DEG, pitch: pitch * DEG };
                if (FR.onFire(view, C)) views.push(view);
            }
        }
        return views;
    };
    const inView = (ndc) => ndc.z < 1 && ndc.z > -1 && Math.abs(ndc.x) < 1 && Math.abs(ndc.y) < 1;

    test('the wrist goes from the visitor\'s left side out toward the fire, eased, lifted a little on the way, and stops short of it', () => {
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
        expect(Math.hypot(C.fire.at.x - H.over.x, C.fire.at.z - H.over.z)).toBeGreaterThan(0.5);
        // At rest it is under the view: low, and behind where the eye looks.
        expect(H.rest.y).toBeLessThan(C.seat.eyeHeight - 0.5);
    });

    test('AN ARM, AND NOT A POLE (Steve, 2026-12-19: "It\'s a little too long and straight"): two bones of a person\'s own lengths, and an elbow that is always bent', () => {
        // A person's: the upper arm and the forearm, hung from a shoulder
        // that is beside the eye and a hand below it. (It was one tube a
        // meter long, from the visitor's side to the hand.)
        expect(H.upper).toBeGreaterThan(0.26);
        expect(H.upper).toBeLessThan(0.34);
        expect(H.fore).toBeGreaterThan(0.23);
        expect(H.fore).toBeLessThan(H.upper);
        expect(C.seat.eyeHeight - H.shoulder.y).toBeGreaterThan(0.15);
        expect(C.seat.eyeHeight - H.shoulder.y).toBeLessThan(0.3);
        expect(-H.shoulder.x).toBeGreaterThan(0.15);
        expect(-H.shoulder.x).toBeLessThan(0.26);
        for (let out = 0.02; out <= 1.0001; out += 0.02) {
            const arm = HV.armAt(out, H, fire);
            // THE BONES DO NOT STRETCH, wherever the hold has the hand.
            expect(between(arm.shoulder, arm.elbow)).toBeCloseTo(H.upper, 9);
            expect(between(arm.elbow, arm.wrist)).toBeCloseTo(H.fore, 9);
            // And the wrist is where the hold has it: nothing in the
            // config asks the arm for more than it reaches.
            expect(between(arm.wrist, HV.handAt(out, H))).toBeLessThan(1e-9);
            // NEVER STRAIGHT, and never folded shut.
            expect(arm.bend).toBeLessThan(135 * DEG);
            expect(arm.bend).toBeGreaterThan(60 * DEG);
            // The elbow hangs down and out: to the visitor's left of the
            // line from the shoulder to the wrist, and below it.
            const middle = { x: (arm.shoulder.x + arm.wrist.x) / 2, y: (arm.shoulder.y + arm.wrist.y) / 2 };
            expect(arm.elbow.x).toBeLessThan(middle.x - 0.03);
            expect(arm.elbow.y).toBeLessThan(middle.y);
            // The hand points on from the forearm toward the fire, and
            // the log is under it.
            expect(Math.hypot(arm.aim.x, arm.aim.y, arm.aim.z)).toBeCloseTo(1, 9);
            const fore = { x: (arm.wrist.x - arm.elbow.x) / H.fore, y: (arm.wrist.y - arm.elbow.y) / H.fore, z: (arm.wrist.z - arm.elbow.z) / H.fore };
            const toFire = between(fire, arm.wrist);
            const onward = (way) => (way.x * (fire.x - arm.wrist.x) + way.y * (fire.y - arm.wrist.y) + way.z * (fire.z - arm.wrist.z)) / toFire;
            expect(onward(arm.aim)).toBeGreaterThan(onward(fore));
            expect(arm.grip.y).toBeLessThan(arm.wrist.y);
        }
        // All the way out, the bend is plain: nearer a right angle than a
        // straight line.
        const full = HV.armAt(1, H, fire);
        expect(full.bend).toBeGreaterThan(95 * DEG);
        expect(full.bend).toBeLessThan(125 * DEG);
        // The visitor leans in as they reach, and by no more than a lean.
        expect(full.shoulder.z).toBeLessThan(HV.armAt(0, H, fire).shoulder.z);
        expect(Math.hypot(H.lean.x, H.lean.y, H.lean.z)).toBeLessThan(0.15);
        // The whole of it, shoulder to fingertip, is an arm's length.
        expect(H.upper + H.fore + H.palm.length + 0.1).toBeLessThan(0.8);
        // ASKED FOR MORE THAN IT REACHES, it reaches as far as it can and
        // the bones still do not stretch.
        const far = HV.armAt(1, { ...H, over: { x: 0, y: 0.8, z: -1.5 } }, fire);
        expect(between(far.shoulder, far.elbow)).toBeCloseTo(H.upper, 9);
        expect(between(far.elbow, far.wrist)).toBeCloseTo(H.fore, 9);
        expect(between(far.shoulder, far.wrist)).toBeLessThan(H.upper + H.fore);
        expect(far.wrist.z).toBeGreaterThan(-1);
    });

    test('WHAT A VISITOR SEES OF IT: the hand from where they sit, a bend at the elbow, and never the end of the sleeve', () => {
        const full = HV.armAt(1, H, fire);
        const aim = FR.fireAim(C);
        const home = { yaw: C.qa.home.yaw * DEG, pitch: C.qa.home.pitch * DEG };
        expect(FR.onFire(home, C)).toBe(true);
        for (const aspect of [16 / 9, 21 / 9, 4 / 3, 9 / 19.5]) {
            const { camera } = S.buildScene(C, { aspect });
            const see = (p, view) => {
                S.aimCamera(camera, view.yaw, view.pitch);
                camera.updateMatrixWorld(true);
                return new THREE.Vector3(p.x, p.y, p.z).project(camera);
            };
            // THE HAND IS SEEN from home, which is where a visitor who has
            // not looked down is, and looking straight at the fire.
            for (const view of [home, aim]) {
                expect(inView(see(full.wrist, view))).toBe(true);
                expect(inView(see(full.grip, view))).toBe(true);
            }
            if (aspect < 1) continue;
            // THE BEND IS ON THE SCREEN (a line down the line of sight is a
            // point): looking at the fire, the upper arm's line and the
            // forearm's are a plain angle apart as they are drawn.
            const elbow = see(full.elbow, aim);
            const wrist = see(full.wrist, aim);
            const above = see({
                x: full.elbow.x + (full.shoulder.x - full.elbow.x) * 0.3,
                y: full.elbow.y + (full.shoulder.y - full.elbow.y) * 0.3,
                z: full.elbow.z + (full.shoulder.z - full.elbow.z) * 0.3
            }, aim);
            expect(inView(elbow)).toBe(true);
            const forearm = Math.atan2(wrist.y - elbow.y, (wrist.x - elbow.x) * aspect);
            const upper = Math.atan2(elbow.y - above.y, (elbow.x - above.x) * aspect);
            expect(Math.abs(forearm - upper)).toBeGreaterThan(15 * DEG);
        }

        // THE SLEEVE'S END IS NEVER SEEN. It begins behind the shoulder,
        // which is behind the eye. Its own corners, from every view a log
        // can go on from, on a wide screen, a very wide one and a phone.
        const endSeen = (view3d) => {
            const scene = new THREE.Scene();
            const drawn = HV.createHandView(scene, view3d);
            const S3 = view3d.hand.sleeve;
            let seen = 0;
            for (const aspect of [16 / 9, 21 / 9, 32 / 9, 9 / 19.5]) {
                const { camera } = S.buildScene(C, { aspect });
                for (const out of [0.1, 0.25, 0.5, 0.75, 1]) {
                    drawn.reset();
                    drawn.update(0, { feed: out });
                    scene.updateMatrixWorld(true);
                    const at = drawn.upper.geometry.attributes.position;
                    const ends = [];
                    for (let i = 0; i < at.count; i++) {
                        if (at.getZ(i) < -S3.back + 0.005) ends.push(new THREE.Vector3(at.getX(i), at.getY(i), at.getZ(i)).applyMatrix4(drawn.upper.matrixWorld));
                    }
                    if (!ends.length) throw new Error('the sleeve has no end');
                    for (const view of feedingViews()) {
                        S.aimCamera(camera, view.yaw, view.pitch);
                        camera.updateMatrixWorld(true);
                        if (ends.some((corner) => inView(corner.clone().project(camera)))) seen += 1;
                    }
                }
            }
            return seen;
        };
        expect(feedingViews().length).toBeGreaterThan(100);
        expect(endSeen(C)).toBe(0);
        // (An arm that began at its shoulder showed its cut end to a
        // visitor looking down and to the left, which is how this was
        // found.)
        expect(endSeen({ ...C, hand: { ...H, sleeve: { ...H.sleeve, back: 0.04 } } })).toBeGreaterThan(0);
    });

    test('A HAND, WITH FINGERS: palm down on the log, four fingers bent over the far side of it, and the thumb on the visitor\'s right', () => {
        const shapes = HV.armShapes(H, P, fire);
        const A = H.palm;
        const corners = cornersOf(shapes.hand);
        // The palm lies on the bark: the log's middle is its own radius
        // and half the palm under the wrist's line.
        expect(H.under).toBeCloseTo(P.radius + A.thick / 2, 9);
        const zc = A.length * H.grip;
        const fromLog = ([, y, z]) => Math.hypot(z - zc, y + H.under);
        // NOTHING OF IT IS CUT THROUGH THE LOG: no corner is inside the
        // bark by more than a hair.
        expect(Math.min(...corners.map(fromLog))).toBeGreaterThan(P.radius - 0.004);
        // THE FINGERS GO ROUND IT: past the log's far side and down it,
        // below its middle's own height, and still against the bark.
        const round = corners.filter(([, y, z]) => z > zc + P.radius * 0.9 && y < -H.under + P.radius * 0.3);
        expect(round.length).toBeGreaterThan(8);
        for (const corner of round) expect(fromLog(corner)).toBeLessThan(P.radius + 0.03);
        // A PALM, FOUR FINGERS AND A THUMB: six solid pieces, none joined
        // to another at a corner, and four of them go round the log.
        const key = (corner) => corner.map((n) => n.toFixed(5)).join(',');
        const piece = new Map();
        const find = (k) => {
            while (piece.get(k) !== k) k = piece.get(k);
            return k;
        };
        for (let i = 0; i < corners.length; i += 3) {
            const keys = [corners[i], corners[i + 1], corners[i + 2]].map(key);
            for (const k of keys) if (!piece.has(k)) piece.set(k, k);
            piece.set(find(keys[1]), find(keys[0]));
            piece.set(find(keys[2]), find(keys[0]));
        }
        expect(new Set(corners.map((corner) => find(key(corner)))).size).toBe(6);
        const fingers = [...new Set(round.map((corner) => find(key(corner))))];
        expect(fingers).toHaveLength(4);
        expect(H.fingers.reach).toHaveLength(4);
        // Side by side with a gap between, across the palm and no wider.
        const spans = fingers.map((finger) => {
            const xs = corners.filter((corner) => find(key(corner)) === finger).map(([x]) => x);
            return [Math.min(...xs), Math.max(...xs)];
        }).sort((a, b) => a[0] - b[0]);
        for (let i = 1; i < spans.length; i++) expect(spans[i][0] - spans[i - 1][1]).toBeGreaterThan(0.002);
        expect(spans[0][0]).toBeGreaterThan(-A.width / 2 - 1e-9);
        expect(spans[3][1]).toBeLessThan(A.width / 2 + 1e-9);
        // Each is a finger's length: longer than it is wide, and no
        // longer than the palm.
        H.fingers.reach.forEach((reach, i) => {
            const length = (P.radius + H.fingers.thick[i] / 2) * reach;
            expect(length).toBeGreaterThan(H.fingers.width[i] * 3);
            expect(length).toBeLessThan(A.length * 1.25);
        });
        // THE THUMB IS ON -x, the visitor's right: it is a left hand, palm
        // down. Nothing sticks out of the other side.
        expect(Math.min(...corners.map(([x]) => x))).toBeLessThan(-A.width / 2 - 0.015);
        expect(Math.max(...corners.map(([x]) => x))).toBeLessThan(A.width / 2 + 0.002);
        // It is the size of a hand.
        const reach = Math.max(...corners.map(([, , z]) => z));
        expect(reach).toBeGreaterThan(0.12);
        expect(reach).toBeLessThan(0.2);
        // THE SLEEVE narrows from the shoulder to the wrist and ends in a
        // cuff that stands proud of it. It begins behind the shoulder.
        const S3 = H.sleeve;
        expect(S3.radius[0]).toBeGreaterThan(S3.radius[1]);
        expect(S3.radius[1]).toBeGreaterThan(S3.radius[2]);
        expect(S3.cuff.radius).toBeGreaterThan(S3.radius[2]);
        const wide = (shape, from, to) => Math.max(...cornersOf(shape).filter(([, , z]) => z >= from && z <= to).map(([x, y]) => Math.hypot(x, y)));
        expect(wide(shapes.fore, H.fore - S3.cuff.length - 1e-4, H.fore)).toBeCloseTo(S3.cuff.radius, 3);
        expect(wide(shapes.fore, H.fore * 0.5, H.fore - S3.cuff.length - 0.004)).toBeLessThan(S3.cuff.radius - 0.002);
        expect(Math.min(...cornersOf(shapes.upper).map(([, , z]) => z))).toBeCloseTo(-S3.back, 9);
        expect(Math.max(...cornersOf(shapes.fore).map(([, , z]) => z))).toBeLessThan(H.fore + 0.01);
        // The log lies along x, across the hand, and is the pile's own.
        const log = cornersOf(shapes.log);
        expect(Math.max(...log.map(([x]) => x)) - Math.min(...log.map(([x]) => x))).toBeCloseTo(P.length, 2);
        expect(Math.max(...log.map(([, y, z]) => Math.hypot(y, z)))).toBeLessThan(P.radius * 1.1);
        // And all of it is cheap: a few hundred triangles.
        const triangles = shapes.upper.triangles + shapes.fore.triangles + shapes.hand.triangles + shapes.log.triangles;
        expect(triangles).toBeGreaterThan(200);
        expect(triangles).toBeLessThan(800);
        for (const shape of Object.values(shapes)) {
            expect(shape.position).toHaveLength(shape.triangles * 9);
            expect(shape.color).toHaveLength(shape.triangles * 9);
            expect(shape.position.every(Number.isFinite)).toBe(true);
            expect(shape.color.every((share) => share >= 0 && Number.isFinite(share))).toBe(true);
        }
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

    test('IT IS THE HOLD, DRAWN: each part at its own joint and pointing at the next, with the log under the palm', () => {
        hand.reset();
        expect(hand.group.visible).toBe(false);
        expect(hand.log.visible).toBe(false);
        expect(hand.update(1 / 60, { feed: 0 })).toBe(0);
        expect(hand.group.visible).toBe(false);
        const put = (mesh, z) => new THREE.Vector3(0, 0, z).applyMatrix4(mesh.matrixWorld);
        const same = (v, p) => expect(v.distanceTo(new THREE.Vector3(p.x, p.y, p.z))).toBeLessThan(1e-9);
        for (const feed of [0.2, 0.5, 0.85]) {
            expect(hand.update(1 / 60, { feed })).toBe(feed);
            const arm = HV.armAt(feed, H, fire);
            expect(hand.group.visible).toBe(true);
            expect(hand.state.holding).toBe(true);
            built.scene.updateMatrixWorld(true);
            // The upper arm from the shoulder to the elbow, the forearm
            // from the elbow to the wrist, and the hand on from there.
            same(put(hand.upper, 0), arm.shoulder);
            same(put(hand.upper, H.upper), arm.elbow);
            same(put(hand.fore, 0), arm.elbow);
            same(put(hand.fore, H.fore), arm.wrist);
            same(put(hand.palm, 0), arm.wrist);
            same(put(hand.palm, 1), { x: arm.wrist.x + arm.aim.x, y: arm.wrist.y + arm.aim.y, z: arm.wrist.z + arm.aim.z });
            // `frameOf` IS THE SCENE'S OWN TURN: what is cut in a part's
            // measure is drawn where the rule says it is. The back of the
            // hand is up, and its +x is the visitor's left.
            const frame = HV.frameOf(arm.aim);
            for (const [axis, way] of [[new THREE.Vector3(1, 0, 0), frame.x], [new THREE.Vector3(0, 1, 0), frame.y], [new THREE.Vector3(0, 0, 1), frame.z]]) {
                same(axis.transformDirection(hand.palm.matrixWorld), way);
            }
            expect(frame.y.y).toBeGreaterThan(0.9);
            expect(frame.x.x).toBeLessThan(-0.5);
            // The log is in it: under the palm, held nearer one end.
            expect(hand.log.visible).toBe(true);
            same(hand.log.position, arm.grip);
            const own = hand.palm.worldToLocal(hand.log.position.clone());
            expect(own.x).toBeCloseTo(H.hold, 9);
            expect(own.y).toBeCloseTo(-H.under, 9);
            expect(own.z).toBeCloseTo(H.palm.length * H.grip, 9);
            // And it lies across the hand, level: the way the fingers
            // bend round it.
            const along = new THREE.Vector3(1, 0, 0).transformDirection(hand.log.matrixWorld);
            expect(Math.abs(along.y)).toBeLessThan(1e-9);
            expect(Math.abs(along.x * arm.aim.x + along.z * arm.aim.z)).toBeLessThan(1e-9);
        }
        // Held nearer the end that is toward the visitor, and still by
        // the log itself: the hand is on it.
        expect(H.hold).toBeGreaterThan(0);
        expect(H.hold + H.palm.width / 2).toBeLessThan(P.length / 2);
        // It is a picture: it throws no shadow into the beam.
        for (const part of [hand.upper, hand.fore, hand.palm, hand.log]) expect(part.castShadow).toBe(false);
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
        // It leaves from under the palm with the hand all the way out, and
        // is one frame on its way already.
        const left = HV.armAt(1, H, C.fire.at).grip;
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
        // The two halves of the sleeve are one cloth.
        expect(hand.upper.material).toBe(hand.fore.material);
        const parts = [[hand.fore, G.sleeve], [hand.palm, G.palm], [hand.log, G.log]];
        const tint = new THREE.Color(0xffffff).lerp(new THREE.Color(C.fire.color), G.warm);
        const full = parts.map(([mesh, share]) => {
            const material = mesh.material;
            // DRAWN IN THE COLORS CUT INTO IT, and as bright as the fire
            // has it: unlit, its own color being the glow.
            expect(material.isMeshBasicMaterial).toBe(true);
            expect(material.vertexColors).toBe(true);
            expect(material.fog).toBe(true);
            expect(material.color.r).toBeCloseTo(tint.r * share, 9);
            expect(material.color.g).toBeCloseTo(tint.g * share, 9);
            expect(material.color.b).toBeCloseTo(tint.b * share, 9);
            // Warm: it is firelight.
            expect(material.color.r / material.color.b).toBeGreaterThan(1.5);
            // Seen, and never a lamp: its brightest face is under white
            // and its dimmest is still a color.
            const cut = mesh.geometry.attributes.color;
            let most = 0;
            let least = Infinity;
            for (let i = 0; i < cut.count; i++) {
                most = Math.max(most, cut.getX(i) * material.color.r);
                least = Math.min(least, cut.getX(i) * material.color.r);
            }
            expect(most).toBeLessThan(0.9);
            expect(least).toBeGreaterThan(0.02);
            return material.color.r;
        });
        // A low fire shows less of it, and a dead one the least.
        hand.update(1 / 60, { feed: 0.5, fuel: 0.25 });
        parts.forEach(([mesh], i) => expect(mesh.material.color.r).toBeCloseTo(full[i] * HV.glowOf(0.25, H), 2));
        hand.update(1 / 60, { feed: 0.5, fuel: 0 });
        parts.forEach(([mesh], i) => {
            expect(mesh.material.color.r).toBeCloseTo(full[i] * G.least, 9);
            expect(mesh.material.color.r).toBeGreaterThan(0);
        });
        hand.reset();
    });

    test('AND IT HAS A SHAPE BY THAT GLOW: a face turned to the fire or the sky is cut brighter, so the arm is not one flat stripe', () => {
        const M = H.form;
        // Turned away from both, a face still shows most of its color.
        expect(HV.formOf([0, 0, 1], [0, 0, -1], M)).toBe(M.base);
        expect(M.base).toBeGreaterThan(0.5);
        // Square to the fire, and square to the sky.
        expect(HV.formOf([0, 0, -1], [0, 0, -1], M)).toBeCloseTo(M.base + M.fire, 12);
        expect(HV.formOf([0, 1, 0], [0, 0, -1], M)).toBeCloseTo(M.base + M.sky, 12);
        expect(HV.formOf([0, -1, 0], [0, 0, -1], M)).toBe(M.base);
        // The top of the arm, which is what is seen, is about its own
        // color: neither a shade nor a lamp.
        expect(M.base + M.sky).toBeGreaterThan(0.9);
        expect(M.base + M.sky).toBeLessThan(1.15);
        // IN THE SHAPES AS THEY ARE CUT: the sleeve's faces are not one
        // color. The brightest is half as bright again as the dimmest,
        // which is more than the wear in the cloth could do.
        const shapes = HV.armShapes(H, P, fire);
        for (const [shape, worn] of [[shapes.upper, H.sleeve.worn], [shapes.fore, H.sleeve.worn], [shapes.hand, H.palm.worn + H.fingers.shade]]) {
            const faces = [];
            for (let i = 0; i < shape.color.length; i += 9) faces.push(shape.color[i] + shape.color[i + 1] + shape.color[i + 2]);
            const spread = Math.max(...faces) / Math.min(...faces);
            expect(spread).toBeGreaterThan(1.5);
            expect(spread).toBeGreaterThan(((1 + worn) / (1 - worn)) * 1.2);
        }
        // And flat it is flat: with no form, only the wear is left.
        const flat = HV.armShapes({ ...H, form: { base: 1, fire: 0, sky: 0 } }, P, fire).upper;
        const tones = [];
        for (let i = 0; i < flat.color.length; i += 9) tones.push(flat.color[i]);
        expect(Math.max(...tones) / Math.min(...tones)).toBeLessThan((1 + H.sleeve.worn) / (1 - H.sleeve.worn) + 1e-6);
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

describe('A MORNING, DRAWN (2026-12-21, Steve: "the sun comes up and any visible figures burst into flames and then evaporate")', () => {
    const N = C.night;
    const U = C.night.morning.sun;
    const E = C.ending.won.burn;
    let PV;
    let pyres;

    beforeAll(async () => {
        PV = await import('../www/nightmare/js/pyreview.js');
        pyres = PV.createPyreView(built.scene, C);
    });
    afterEach(() => {
        built.setFlash(0);
        built.setMorning(0);
        built.setDusk(0);
        watchers.place([]);
        pyres.clear();
    });

    test('THE SUN COMES UP BEHIND THE TREES: where the config has it, higher as the day rises, past the last painted tree and inside the lens', () => {
        const eye = C.seat.eyeHeight;
        expect(built.sun.visible).toBe(false);
        let last = -Infinity;
        let bright = 0;
        for (const rise of [0.1, 0.4, 0.7, 1]) {
            built.setMorning(rise);
            expect(built.sun.visible).toBe(true);
            const at = built.sun.position;
            expect(Math.atan2(at.x, -at.z)).toBeCloseTo(U.bearing, 9);
            expect(Math.hypot(at.x, at.y - eye, at.z)).toBeCloseTo(U.out, 6);
            expect(Math.asin((at.y - eye) / U.out)).toBeCloseTo(U.from + (U.to - U.from) * rise, 9);
            expect(at.y).toBeGreaterThan(last);
            last = at.y;
            // And more of it.
            const disc = built.sun.children[1].material.color.r;
            expect(disc).toBeGreaterThanOrEqual(bright);
            bright = disc;
        }
        expect(bright).toBe(1);
        // It begins under the horizon and ends a little over it, low
        // enough to be IN the trees and not over them.
        expect(U.from).toBeLessThan(0);
        expect(U.to).toBeGreaterThan(4 * DEG);
        expect(U.to).toBeLessThan(Math.atan2(C.woods.deep.height * 0.6, C.woods.deep.radius));
        // Behind every tree that is drawn, and nearer than the lens ends.
        expect(U.out).toBeGreaterThan(C.woods.deep.radius);
        expect(U.out + Math.tan(U.size / 2) * U.out * U.halo).toBeLessThan(C.lens.far * 1.2);
        expect(U.out).toBeLessThan(C.lens.far);
    });

    test('it is drawn after the sky, adds its light to the picture, hides nothing, and is turned to the seat', () => {
        built.setMorning(1);
        built.scene.updateMatrixWorld(true);
        expect(built.sun.children).toHaveLength(2);
        const [halo, disc] = built.sun.children;
        for (const part of [halo, disc]) {
            expect(part.renderOrder).toBeGreaterThan(built.sky.renderOrder);
            expect(part.material.blending).toBe(THREE.AdditiveBlending);
            expect(part.material.depthWrite).toBe(false);
            // A trunk in front of it is in front of it.
            expect(part.material.depthTest).toBe(true);
            expect(part.material.fog).toBe(false);
        }
        // The glow is wider than the disc, and dies away to nothing at its rim.
        const reach = (part) => {
            part.geometry.computeBoundingSphere();
            return part.geometry.boundingSphere.radius;
        };
        expect(reach(disc)).toBeCloseTo(Math.tan(U.size / 2) * U.out, 6);
        expect(reach(halo)).toBeCloseTo(reach(disc) * U.halo, 6);
        const rim = halo.geometry.attributes.color;
        expect(rim.getX(0)).toBeGreaterThan(0.5);
        for (let i = 1; i < rim.count; i++) expect(rim.getX(i) + rim.getY(i) + rim.getZ(i)).toBe(0);
        // Facing the seat: its own forward axis points back at the eye.
        const forward = new THREE.Vector3(0, 0, 1).transformDirection(built.sun.matrixWorld);
        const toEye = new THREE.Vector3(0, C.seat.eyeHeight, 0).sub(built.sun.position).normalize();
        expect(forward.dot(toEye)).toBeGreaterThan(0.999);
    });

    test('ITS LIGHT IS THE LIGHTNING\'S LAMP, turned to where the sun is: warm, from the sun\'s side, and a stroke still has its lamp', () => {
        const flashHex = new THREE.Color(C.flash.color).getHex();
        const sunHex = new THREE.Color(U.color).getHex();
        expect(built.flash.intensity).toBe(0);
        expect(built.flash.color.getHex()).toBe(flashHex);
        let last = 0;
        for (const rise of [0.2, 0.5, 1]) {
            built.setMorning(rise);
            expect(built.flash.color.getHex()).toBe(sunHex);
            expect(built.flash.intensity).toBeGreaterThanOrEqual(last);
            expect(built.flash.intensity).toBeGreaterThan(0);
            last = built.flash.intensity;
            const from = built.flash.position;
            expect(Math.atan2(from.x, -from.z)).toBeCloseTo(U.bearing, 9);
            // Never from under the ground.
            expect(from.y).toBeGreaterThan(0);
        }
        // All of it by full day, as bright as the visitor's screen is set.
        built.setBrightness(N.brightness.start);
        expect(built.flash.intensity).toBeCloseTo(U.light * N.brightness.start, 9);
        // It holds nobody (the night is over), and no lamp the rule counts moved.
        expect(built.torch.intensity).toBeGreaterThan(0);
        // A STROKE IN THE MORNING IS STILL A STROKE.
        built.setFlash(1, C.flash.bearing);
        expect(built.flash.color.getHex()).toBe(flashHex);
        expect(built.flash.intensity).toBeCloseTo(C.flash.level, 9);
        expect(Math.atan2(built.flash.position.x, -built.flash.position.z)).toBeCloseTo(C.flash.bearing, 9);
        built.setFlash(0);
        expect(built.flash.color.getHex()).toBe(sunHex);
        expect(Math.atan2(built.flash.position.x, -built.flash.position.z)).toBeCloseTo(U.bearing, 9);
        // AND THE NEXT NIGHT HAS NO SUN IN IT, and a dark lamp of the storm's color.
        built.setMorning(0);
        expect(built.sun.visible).toBe(false);
        expect(built.flash.intensity).toBe(0);
        expect(built.flash.color.getHex()).toBe(flashHex);
        // The sun's own color is a warm one: more red in it than blue.
        const sun = new THREE.Color(U.color);
        expect(sun.r).toBeGreaterThan(sun.b * 1.3);
    });

    test('ONE OF THEM BURNING (watcherview.js `burn`): black and then thin in a material of its own, its neighbor untouched, NOTHING OF IT MOVED, and placed again it is whole', () => {
        const list = [
            { x: 0, z: -6, pose: 'stand', leg: null, seed: 5, size: 1 },
            { x: 3, z: -6, pose: 'crook', leg: null, seed: 7, size: 1 }
        ];
        watchers.place(list);
        const [a, b] = watchers.group.children;
        const whole = watchers.material;
        expect(a.material).toBe(whole);
        expect(b.material).toBe(whole);
        const where = a.position.clone();
        const turned = a.rotation.y;
        const shape = a.geometry;
        // Alight, and half way to black: an ember.
        watchers.burn([{ char: 0.5, left: 1 }, null]);
        expect(a.material).not.toBe(whole);
        expect(b.material).toBe(whole);
        expect(a.material.vertexColors).toBe(true);
        expect(a.material.emissive.r).toBeGreaterThan(0.2);
        expect(a.material.emissive.r).toBeGreaterThan(a.material.emissive.b * 2);
        expect(a.material.color.r).toBeLessThan(0.8);
        expect(a.material.opacity).toBe(1);
        expect(a.visible).toBe(true);
        expect(a.castShadow).toBe(false);
        expect(b.castShadow).toBe(true);
        // The one everybody else is drawn in has not been touched.
        expect(whole.color.getHex()).toBe(0xffffff);
        expect(whole.emissive.getHex()).toBe(0);
        expect(whole.opacity).toBe(1);
        expect(whole.transparent).toBe(false);
        // Black, and going.
        watchers.burn([{ char: 1, left: 0.4 }, null]);
        const ash = new THREE.Color(E.ash);
        expect(a.material.color.r).toBeCloseTo(ash.r, 6);
        expect(a.material.emissive.r).toBeCloseTo(0, 6);
        expect(a.material.transparent).toBe(true);
        expect(a.material.opacity).toBeCloseTo(0.4, 9);
        expect(a.visible).toBe(true);
        // Gone.
        watchers.burn([{ char: 1, left: 0 }, null]);
        expect(a.visible).toBe(false);
        expect(b.visible).toBe(true);
        // NOTHING OF IT MOVED, from first to last.
        expect(a.position.equals(where)).toBe(true);
        expect(a.rotation.y).toBe(turned);
        expect(a.geometry).toBe(shape);
        expect(a.scale.x).toBe(1);
        expect(a.scale.y).toBe(1);
        // One that has not caught yet is as it was, and told nothing all are.
        watchers.burn([{ char: 0, left: 1 }, { char: 0, left: 1 }]);
        expect(a.material).toBe(whole);
        watchers.burn([{ char: 1, left: 0.5 }, { char: 0.2, left: 1 }]);
        expect(b.material).not.toBe(a.material);
        watchers.burn(null);
        expect(a.material).toBe(whole);
        expect(b.material).toBe(whole);
        // PLACED AGAIN, IT IS WHOLE (the next night's are the same meshes).
        watchers.burn([{ char: 1, left: 0 }, { char: 1, left: 0 }]);
        watchers.place(list);
        for (const mesh of [a, b]) {
            expect(mesh.material).toBe(whole);
            expect(mesh.visible).toBe(true);
            expect(mesh.castShadow).toBe(true);
        }
    });

    test('THE FIRE ON THEM (pyreview.js): one draw for every tongue on every one of them, each where pyre.js has it, adding its light and hiding nothing', () => {
        const { mesh, room } = pyres;
        expect(mesh.isInstancedMesh).toBe(true);
        expect(mesh.geometry.attributes.position.count / 3).toBe(4);
        expect(mesh.material.blending).toBe(THREE.AdditiveBlending);
        expect(mesh.material.depthWrite).toBe(false);
        expect(mesh.material.transparent).toBe(true);
        expect(mesh.frustumCulled).toBe(false);
        // ROOM FOR EVERY ONE OF THEM THERE CAN BE AT ONCE (2026-12-20,
        // evening): a night's own, and the pack and the pair an hour can
        // bring, which stand in the morning with the rest and may each be
        // burned in the night. It was the longest night's own and no more.
        const own = Math.max(...Object.values(C.levels).map((level) => level.arrivals.length));
        const most = Math.max(...Object.values(C.levels).map((level) => level.arrivals.length + level.pack + 2));
        expect(most).toBeGreaterThan(own);
        expect(room).toBe(most * E.tongues);
        // And every one of them that many can have eyes (watcherview.js).
        expect(C.figure.shine.figures).toBeGreaterThanOrEqual(most);
        // Nothing burning, nothing drawn.
        expect(mesh.visible).toBe(false);
        expect(pyres.update(1, [{ x: 0, z: -6, size: 1, seed: 5, flame: 0 }])).toBe(0);
        expect(mesh.visible).toBe(false);
        // One of them alight.
        const one = { x: 2, z: -6, size: 1, seed: 5, flame: 1 };
        expect(pyres.update(1.3, [one])).toBe(E.tongues);
        expect(mesh.visible).toBe(true);
        expect(mesh.count).toBe(E.tongues);
        const P = PV;
        expect(P.spikeCorners()).toHaveLength(12);
        const m = new THREE.Matrix4();
        const at = new THREE.Vector3();
        const size = new THREE.Vector3();
        const q = new THREE.Quaternion();
        const tint = new THREE.Color();
        const { tongueAt } = B2;
        for (let j = 0; j < E.tongues; j++) {
            mesh.getMatrixAt(j, m);
            m.decompose(at, q, size);
            const want = tongueAt(one, j, E.tongues, 1, 1.3, C.figure.height, E);
            expect(at.x).toBeCloseTo(want.x, 5);
            expect(at.y).toBeCloseTo(want.y, 5);
            expect(at.z).toBeCloseTo(want.z, 5);
            expect(size.y).toBeCloseTo(want.tall, 5);
            expect(size.x).toBeCloseTo(want.wide, 5);
            // Standing straight up.
            expect(new THREE.Vector3(0, 1, 0).applyQuaternion(q).y).toBeCloseTo(1, 6);
            // The color of fire: more red than blue, and not black.
            mesh.getColorAt(j, tint);
            expect(tint.r).toBeGreaterThan(0.3);
            expect(tint.r).toBeGreaterThan(tint.b * 1.5);
        }
        // Two of them, and one of those nearly out.
        expect(pyres.update(1.3, [one, { x: -3, z: -5, size: 1.5, seed: 9, flame: 1 }, { x: 0, z: 7, size: 1, seed: 2, flame: 0 }])).toBe(E.tongues * 2);
        // NEVER MORE THAN THERE IS ROOM FOR, however many are asked.
        const crowd = Array.from({ length: most + 5 }, (_, i) => ({ x: i, z: -6, size: 1, seed: i, flame: 1 }));
        expect(pyres.update(1.3, crowd)).toBe(room);
        // Put out.
        pyres.clear();
        expect(mesh.visible).toBe(false);
        expect(mesh.count).toBe(0);
    });
});

describe('DRAWN AT A SIZE OF ITS OWN (stage.js `frameAs`, for the share\'s picture and video, 2026-12-21)', () => {
    /** A renderer that keeps what it is asked. */
    function fakeRenderer() {
        const asked = [];
        class Renderer {
            constructor(options) {
                this.options = options;
                this.shadowMap = {};
            }
            setPixelRatio(ratio) { asked.push(['ratio', ratio]); }
            setSize(width, height, style) { asked.push(['size', width, height, style]); }
            render(scene, camera) { asked.push(['render', camera.aspect, camera.fov]); }
        }
        return { asked, Renderer };
    }
    const real = () => THREE;
    let asked;
    let stage;

    beforeEach(() => {
        const fake = fakeRenderer();
        asked = fake.asked;
        globalThis.THREE = { ...real(), WebGLRenderer: fake.Renderer };
        globalThis.window = { innerWidth: 1280, innerHeight: 800, devicePixelRatio: 2 };
        stage = S.createStage({}, C, { mobile: false });
    });
    afterEach(() => {
        globalThis.THREE = real();
        delete globalThis.window;
    });

    test('EXACTLY THAT MANY PIXELS, whatever the screen\'s are, through the lens a view of that shape has, and none of the canvas\'s place on the page touched', () => {
        const ceiling = Math.min(2, C.render.maxPixelRatio);
        // As the page has it: the window's size, at the screen's ratio.
        expect(asked).toEqual([['ratio', ceiling], ['size', 1280, 800, false]]);
        expect(stage.camera.aspect).toBeCloseTo(1.6, 12);
        expect(stage.camera.fov).toBeCloseTo(S.fovFor(1.6, C.lens), 12);
        asked.length = 0;
        // An upright video.
        expect(stage.frameAs({ width: 720, height: 1280 })).toEqual({ width: 720, height: 1280 });
        expect(asked).toEqual([['ratio', 1], ['size', 720, 1280, false]]);
        expect(stage.camera.aspect).toBeCloseTo(720 / 1280, 12);
        expect(stage.camera.fov).toBeCloseTo(S.fovFor(720 / 1280, C.lens), 12);
        // The lens of a phone held upright is not the lens of a wide window.
        expect(S.fovFor(720 / 1280, C.lens)).not.toBeCloseTo(S.fovFor(1.6, C.lens), 3);
        stage.draw(1 / 60);
        expect(asked[asked.length - 1]).toEqual(['render', 720 / 1280, S.fovFor(720 / 1280, C.lens)]);
        // A size that is not whole pixels is made so.
        expect(stage.frameAs({ width: 1919.6, height: 1080.2 })).toEqual({ width: 1920, height: 1080 });
    });

    test('WHILE IT HOLDS, NOTHING ELSE SIZES THE PICTURE: not a window that is resized, not a zoom, and NOT A RUN OF SLOW FRAMES', () => {
        stage.frameAs({ width: 1280, height: 720 });
        asked.length = 0;
        // Frames slow enough, for long enough, that the page would draw
        // fewer pixels to keep up. A video is not the place to save them.
        const before = stage.resolution.state();
        for (let i = 0; i < 600; i++) stage.draw(1 / 12);
        expect(asked.filter((one) => one[0] !== 'render')).toEqual([]);
        expect(asked).toHaveLength(600);
        expect(stage.resolution.state()).toEqual(before);
        // The window is resized under it (a phone turned over).
        window.innerWidth = 400;
        window.innerHeight = 900;
        stage.resize();
        expect(asked.slice(-2)).toEqual([['ratio', 1], ['size', 1280, 720, false]]);
        expect(stage.camera.aspect).toBeCloseTo(16 / 9, 12);
        // A zoom narrows the lens of the shape it is drawn in.
        stage.setZoom(2);
        expect(stage.camera.fov).toBeCloseTo(S.zoomedFov(S.fovFor(16 / 9, C.lens), 2), 12);
        stage.setZoom(1);
    });

    test('AND GIVEN BACK, IT IS THE WINDOW\'S AGAIN, as the window is now, and the page saves pixels as it did', () => {
        const ceiling = Math.min(2, C.render.maxPixelRatio);
        stage.frameAs({ width: 720, height: 1280 });
        window.innerWidth = 1000;
        window.innerHeight = 500;
        asked.length = 0;
        expect(stage.frameAs(null)).toBe(null);
        expect(asked).toEqual([['ratio', ceiling], ['size', 1000, 500, false]]);
        expect(stage.camera.aspect).toBe(2);
        expect(stage.camera.fov).toBeCloseTo(S.fovFor(2, C.lens), 12);
        // Slow frames count again.
        const before = stage.resolution.state().frames;
        stage.draw(1 / 30);
        expect(stage.resolution.state().frames).toBe(before + 1);
        // A size that is no size is the window's too.
        for (const none of [undefined, {}, { width: 0, height: 720 }, { width: 1280, height: -1 }]) {
            stage.frameAs({ width: 640, height: 360 });
            expect(stage.frameAs(none)).toBe(null);
            expect(asked.slice(-2)).toEqual([['ratio', ceiling], ['size', 1000, 500, false]]);
        }
    });
});
