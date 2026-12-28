// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The stage and the views, built on real three.js as main.js builds them
 * (www/nightmare/js/stage.js, woodsview.js, fireview.js, emberview.js).
 *
 * THE RULE EQUALS THE PICTURE, HELD HERE. tests/nightmare-light holds the
 * rule's arithmetic to three.js's shader text. This suite builds the actual
 * lights, reads their numbers back off the objects three.js will shade
 * with, and works the light at a point out from THOSE. If it agrees with
 * light.js, a figure that looks lit is a figure that is lit.
 *
 * There is no GPU here, so nothing is drawn. What a shader will do is held
 * by its text, and light by arithmetic.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { NIGHTMARE_CONFIG } = await import('../www/nightmare/js/config.js');
const { walkRules } = await import('../www/nightmare/js/walkground.js');
const L = await import('../www/nightmare/js/light.js');
const S = await import('../www/nightmare/js/stage.js');
const W = await import('../www/nightmare/js/woods.js');
const WV = await import('../www/nightmare/js/woodsview.js');
const FV = await import('../www/nightmare/js/fireview.js');
const { createEmberView } = await import('../www/nightmare/js/emberview.js');

const C = walkRules(NIGHTMARE_CONFIG);
const DEG = Math.PI / 180;

let THREE;
let built;
let woods;
let woodsView;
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
    fireView = FV.createFireView(built.scene, C);
});

afterAll(() => {
    delete globalThis.THREE;
});

describe('the lens', () => {
    /** How much of the world a lens takes in from side to side, in degrees. */
    const acrossFor = (aspect, fov) => 2 * Math.atan(Math.tan(fov * DEG / 2) * aspect) / DEG;

    test('a wide screen sees the wide view, and a phone held upright still sees enough from side to side', () => {
        expect(S.fovFor(16 / 9, C.lens)).toBe(C.lens.wideFov);
        expect(S.fovFor(4 / 3, C.lens)).toBe(C.lens.wideFov);
        const tall = S.fovFor(9 / 19.5, C.lens);
        expect(tall).toBeLessThanOrEqual(C.lens.tallFov);
        expect(tall).toBeGreaterThan(C.lens.wideFov);
        // The narrowest frame is the tallest phone.
        expect(acrossFor(9 / 19.5, tall)).toBeGreaterThan(C.lens.minAcross - 1);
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
            // inside the beam, which is 34 degrees wide).
            const least = S.zoomedFov(whole, Z.max);
            expect(least).toBeGreaterThan(20);
            expect(acrossFor(aspect, least)).toBeGreaterThan(12);
        }
        // Nonsense is the whole view.
        for (const zoom of [0, -2, NaN, undefined, null]) expect(S.zoomedFov(60, zoom)).toBeCloseTo(60, 12);
    });

    test('the eye is where the config has it, and the view turns right for a yaw and up for a pitch', () => {
        expect(built.camera.position.toArray()).toEqual([0, C.seat.eyeHeight, 0]);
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

    test('the light it throws is the light the rule says, at any fuel, by as much as it shimmers', () => {
        for (const fuel of [1, 0.6, 0.3, 0.08]) {
            built.setFire(fuel);
            for (const p of [{ x: 0, y: 0, z: 0 }, { x: 1.4, y: 1.6, z: 4 }, { x: C.fire.at.x + 2, y: C.fire.at.y, z: C.fire.at.z }]) {
                expect(L.fireAt(p, fuel, C)).toBeGreaterThan(0);
                expect(pointLightAt(built.fire, p)).toBeCloseTo(L.fireAt(p, fuel, C), 9);
            }
        }
        built.setFire(0.7, 1.05);
        expect(built.fire.intensity).toBeCloseTo(L.fireIntensity(0.7, C) * 1.05, 12);
        built.setFire(0);
        expect(built.fire.intensity).toBe(0);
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
});

describe('the flash, the lanterns and what a camera sees by', () => {
    test('all of them are dark until asked for, and throw no shadow', () => {
        for (const light of [built.flash, built.nightEye, ...built.lamps]) {
            expect(`${light.name} ${light.intensity} ${light.castShadow}`).toBe(`${light.name} 0 false`);
        }
    });

    test('a flash is a light over everything, and the fog and the sky go pale with it', () => {
        const fog = built.fade.color.r;
        const sky = built.sky.material.color.r;
        built.setFlash(1);
        expect(built.flash.isDirectionalLight).toBe(true);
        expect(built.flash.intensity).toBe(C.flash.level);
        // It holds anything it falls on.
        expect(C.flash.level).toBeGreaterThan(C.light.hold);
        expect(built.flash.position.y).toBeGreaterThan(0);
        expect(built.sky.material.color.r).toBeGreaterThan(sky * 10);
        expect(built.fade.color.r).toBeGreaterThan(fog * 4);
        built.setFlash(0);
        expect(built.flash.intensity).toBe(0);
        expect(built.sky.material.color.r).toBe(sky);
        expect(built.fade.color.r).toBe(fog);
    });

    test('A LANTERN IS A LIGHT IN THE SCENE: as many as the config says, where it is put, and out again when it is not asked for', () => {
        const K = C.lamps;
        expect(built.lamps).toHaveLength(K.most);
        for (const light of built.lamps) {
            expect(light.isPointLight).toBe(true);
            expect(light.distance).toBe(K.cutoff);
            expect(light.decay).toBe(K.decay);
            expect(light.color.getHex()).toBe(K.color);
        }
        const [one, two] = [{ x: 5, y: 1.3, z: -6, intensity: 3 }, { x: -3, y: 1.4, z: -7, intensity: 0.5 }];
        built.setLamps([one, two]);
        expect(built.lamps.map((light) => light.intensity)).toEqual([3, 0.5]);
        expect(built.lamps[0].position.toArray()).toEqual([5, 1.3, -6]);
        // One gone: the other keeps its light, and the spare is dark.
        built.setLamps([two]);
        expect(built.lamps.map((light) => light.intensity)).toEqual([0.5, 0]);
        expect(built.lamps[0].position.toArray()).toEqual([-3, 1.4, -7]);
        built.setLamps([]);
        expect(built.lamps.map((light) => light.intensity)).toEqual([0, 0]);
        built.setLamps([one, two]);
        built.setLamps(null);
        expect(built.lamps.map((light) => light.intensity)).toEqual([0, 0]);
    });
});

describe('the night', () => {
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

    test('the sky is behind everything, darker at the horizon than overhead, and in the fog as everything is', () => {
        const { sky } = built;
        expect(sky.material.fog).toBe(true);
        expect(sky.material.depthWrite).toBe(false);
        expect(sky.renderOrder).toBe(1000);
        expect(sky.frustumCulled).toBe(false);
        const { position, color } = sky.geometry.attributes;
        let top = 0;
        let low = null;
        for (let i = 0; i < position.count; i++) {
            if (position.getY(i) > position.getY(top)) top = i;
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
        // (The ground, the bark and the leaves.)
        expect(lit).toHaveLength(3);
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
});

describe('A HAND THAT SHAKES, IN THE SCENE (2026-12-13)', () => {
    test('AN UNSTEADY HAND LEANS THE BEAM ITSELF: the light thrown is still exactly the rule\'s, so what looks lit is lit', () => {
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
});

describe('THE FIRE, DRAWN (fireview.js)', () => {
    const { coals: K } = C.fire;

    test('the flames stand taller for more fuel, and are gone with none, and the coals under them are black', () => {
        expect(FV.flameShare(0)).toBe(0);
        expect(FV.flameShare(1)).toBeCloseTo(1, 12);
        let last = 0;
        for (let fuel = 0.02; fuel <= 1; fuel += 0.02) {
            expect(FV.flameShare(fuel)).toBeGreaterThan(last);
            last = FV.flameShare(fuel);
        }
        expect(fireView.flames).toHaveLength(C.fire.flames.count);
        const glow = () => fireView.coals.material.color.r;
        const tall = () => fireView.flames.reduce((sum, flame) => sum + flame.scale.y, 0);
        fireView.update(1.7, 0.8);
        expect(fireView.flames.every((flame) => flame.visible)).toBe(true);
        const [bright, high] = [glow(), tall()];
        fireView.update(1.7, 0.2);
        expect(glow()).toBeLessThan(bright);
        expect(glow()).toBeGreaterThan(0.1);
        expect(tall()).toBeLessThan(high);
        fireView.update(1.7, 0);
        expect(glow()).toBe(0);
        expect(fireView.flames.some((flame) => flame.visible)).toBe(false);
        // It is drawn where its hearth is.
        expect(fireView.group.position.x).toBe(C.fire.hearth.x);
        expect(fireView.group.position.z).toBe(C.fire.hearth.z);
    });

    test('WITH LESS MOTION ASKED FOR, no flame moves', () => {
        const pose = () => fireView.flames.map((flame) => [...flame.position.toArray(), ...flame.rotation.toArray().slice(0, 3), ...flame.scale.toArray()]);
        fireView.update(1.7, 0.8, true);
        const at = pose();
        fireView.update(5.3, 0.8, true);
        expect(pose()).toEqual(at);
        fireView.update(5.3, 0.8);
        expect(pose()).not.toEqual(at);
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
        expect(FV.coalsAt(3, 0.5, K, true)).toBe(FV.coalsAt(9.3, 0.5, K, true));
        // Less fire is less glow.
        expect(FV.coalsAt(3, 0.2, K, true)).toBeLessThan(FV.coalsAt(3, 0.8, K, true));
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
        /** How many of them are alight. */
        const alight = () => Array.from({ length: view.count }, (_, i) => view.color[i * 3]).filter((red) => red > 0).length;
        view.update(4, { fuel: 1 });
        expect(view.points.visible).toBe(true);
        expect(alight()).toBeGreaterThan(5);
        view.update(4, { fuel: 1, still: true });
        expect(view.points.visible).toBe(false);
        view.update(4, { fuel: 1 });
        expect(view.points.visible).toBe(true);
        view.update(4, { fuel: 0 });
        expect(view.points.visible).toBe(false);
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

    test('THE PICTURE IS THE SHAPE OF THE CANVAS, which on a phone with its address bar showing is not the window\'s, and it is not wiped for nothing', () => {
        const canvas = { clientWidth: 390, clientHeight: 664 };
        window.innerWidth = 390;
        window.innerHeight = 745;
        const phone = S.createStage(canvas, C, { mobile: true });
        expect(asked.at(-1)).toEqual(['size', 390, 664, false]);
        expect(phone.size()).toEqual([390, 664]);
        expect(phone.camera.aspect).toBeCloseTo(390 / 664, 12);
        expect(phone.camera.fov).toBeCloseTo(S.fovFor(390 / 664, C.lens), 12);
        // Drawn, there is nothing new to draw until it is sized or made brighter.
        expect(phone.hasChanged()).toBe(true);
        phone.draw(1 / 60);
        expect([phone.hasChanged(), phone.drawn()]).toEqual([false, 1]);
        phone.setBrightness(1);
        expect(phone.hasChanged()).toBe(true);
        phone.draw(1 / 60);
        asked.length = 0;
        phone.refit();
        expect([asked, phone.hasChanged()]).toEqual([[], false]);
        Object.assign(canvas, { clientWidth: 750, clientHeight: 342 });
        phone.refit();
        expect(asked.at(-1)).toEqual(['size', 750, 342, false]);
        expect(phone.camera.aspect).toBeCloseTo(750 / 342, 12);
        expect(phone.hasChanged()).toBe(true);
    });

    test('A PHONE WHOSE SCREEN COULD SHOW 120 IS NOT MADE BLURRED FOR DRAWING 80, a desktop is as it was, and a frame that is not drawn is only counted', () => {
        const scaleOf = (mobile) => {
            const one = S.createStage({}, C, { mobile });
            for (let i = 0; i < 200; i++) one.draw(1 / 120);
            for (let i = 0; i < 1200; i++) one.draw(1 / 80);
            return one.resolution.readout().scale;
        };
        expect(scaleOf(true)).toBe(1);
        expect(scaleOf(false)).toBeLessThan(0.7);
        const phone = S.createStage({}, C, { mobile: true });
        asked.length = 0;
        for (let i = 0; i < 100; i++) phone.rest(1 / 60);
        expect(asked).toEqual([]);
        expect([phone.drawn(), phone.resolution.readout().bestMs]).toEqual([0, 16.67]);
        // (Nor is it counted while a video is made.)
        phone.frameAs({ width: 720, height: 1280 });
        const before = phone.resolution.state();
        phone.rest(1 / 60);
        expect(phone.resolution.state()).toEqual(before);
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
