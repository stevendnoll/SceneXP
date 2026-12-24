// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The moon and the clouds (www/nightmare/js/horizon.js and horizonview.js,
 * Steve, 2026-12-22: "clouds in the sky").
 *
 * WHAT IS HELD. That they can be seen at all: the first try was black
 * shapes on a black sky, there in the scene and on nobody's screen. That
 * they are past every tree and light nothing, so the rule of light is what
 * it was. That the storm takes the moon. That a visitor who asks for less
 * motion has clouds that stand still. AND THAT THE MOUNTAINS ARE GONE
 * (Steve, 2026-12-23: "Could we please remove the mountains from the
 * background?"): nothing draws them, and no address can ask for them.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { NIGHTMARE_CONFIG: C, NIGHTMARE_LIGHTNING } = await import('../www/nightmare/js/config.js');
const H = await import('../www/nightmare/js/horizon.js');
const HV = await import('../www/nightmare/js/horizonview.js');
const S = await import('../www/nightmare/js/stage.js');
const W = await import('../www/nightmare/js/woods.js');
const WV = await import('../www/nightmare/js/woodsview.js');
const Q = await import('../www/nightmare/js/qa.js');

const DEG = Math.PI / 180;
const { moon: M, clouds: K } = C.horizon;
/** How bright a color in linear light is, to an eye. */
const bright = (rgb, at = 0) => 0.2126 * rgb[at] + 0.7152 * rgb[at + 1] + 0.0722 * rgb[at + 2];
/** The same on the screen, 0 to 255. */
const onScreen = (linear) => 255 * (linear <= 0.0031308 ? linear * 12.92 : 1.055 * linear ** (1 / 2.4) - 0.055);

let THREE;
beforeAll(async () => {
    THREE = await loadRealThree();
    globalThis.THREE = THREE;
});
afterAll(() => {
    delete globalThis.THREE;
});

describe('THE MOUNTAINS ARE GONE', () => {
    test('nothing in the config, the horizon or the address knows of them', () => {
        expect(Object.keys(C.horizon).sort()).toEqual(['clouds', 'moon']);
        expect(Object.keys(C.scenery).sort()).toEqual(['clouds', 'leaves', 'moon', 'shrubs']);
        expect(Object.keys(H).filter((name) => /range|slope|skyline/i.test(name))).toEqual([]);
        expect(Q.SCENERY).not.toContain('range');
        expect(Q.qaOptions('?range=off', C).scenery).toEqual(Q.NO_QA.scenery);
    });
});

describe('THE MOON', () => {
    test('IT IS IN THE FIRST PICTURE OF A NIGHT, whole, on any wide screen', () => {
        const eye = { x: 0, y: C.seat.eyeHeight, z: 0 };
        const way = H.wayOf(M.bearing, M.elevation);
        const at = { x: way[0] * M.out, y: eye.y + way[1] * M.out, z: way[2] * M.out };
        const home = { yaw: C.qa.home.yaw * DEG, pitch: C.qa.home.pitch * DEG };
        for (const aspect of [16 / 9, 16 / 10, 21 / 9]) {
            const fov = S.fovFor(aspect, C.lens);
            const spot = S.screenSpot(at, eye, home, fov, aspect);
            // (0 to 1 across and down. Its own half width in from an edge.)
            const half = M.size / 2 / (fov * DEG);
            expect(spot.x).toBeGreaterThan(half / aspect);
            expect(spot.x).toBeLessThan(1 - half / aspect);
            expect(spot.y).toBeGreaterThan(half);
            expect(spot.y).toBeLessThan(0.3);
        }
    });

    test('a round face with darker seas on it, clear at the corners of its picture, and a glow that is gone before its edge', () => {
        const side = M.texels;
        const face = H.moonPixels(M);
        const at = (x, y) => [...face.slice((y * side + x) * 4, (y * side + x) * 4 + 4)];
        for (const [x, y] of [[0, 0], [side - 1, 0], [0, side - 1], [side - 1, side - 1]]) expect(at(x, y)[3]).toBe(0);
        expect(at(side / 2, side / 2)[3]).toBe(255);
        const reds = [];
        for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) if (at(x, y)[3] === 255) reds.push(at(x, y)[0]);
        reds.sort((a, b) => a - b);
        // Most of its square, as a circle is.
        expect(reds.length / side ** 2).toBeGreaterThan(0.7);
        expect(reds.length / side ** 2).toBeLessThan(Math.PI / 4 + 0.01);
        expect(reds[Math.floor(reds.length * 0.95)] - reds[Math.floor(reds.length * 0.1)]).toBeGreaterThan(40);
        const glow = H.glowPixels(M.glow.texels);
        for (let k = 0; k < M.glow.texels; k++) {
            for (const v of [k, (M.glow.texels - 1) * M.glow.texels + k, k * M.glow.texels, k * M.glow.texels + M.glow.texels - 1]) expect(glow[v * 4]).toBe(0);
        }
        expect(glow[(M.glow.texels / 2 * M.glow.texels + M.glow.texels / 2) * 4]).toBeGreaterThan(230);
    });

    test('THE STORM PUTS IT OUT, a little at a time, and so does the morning', () => {
        expect(H.moonOut(M)).toBe(1);
        expect(H.moonOut(M, 1)).toBe(0);
        expect(H.moonOut(M, 0, 1)).toBe(0);
        let last = 1;
        for (let cloud = 0; cloud <= 1; cloud += 0.02) {
            const out = H.moonOut(M, cloud);
            expect(out).toBeLessThanOrEqual(last);
            expect(last - out).toBeLessThan(0.08);
            last = out;
        }
    });
});

describe('THE CLOUDS', () => {
    const side = K.texels;
    const pixels = H.cloudPixels(K);

    test('the noise they are made of meets itself on every side, and so does their picture', () => {
        const field = H.noiseField(64, 3, 4, 7);
        for (const v of field) if (!(v >= 0 && v <= 1)) throw new Error(`${v}`);
        const step = (a, b) => Math.abs(pixels[a * 4 + 3] - pixels[b * 4 + 3]);
        let usual = 0;
        let seam = 0;
        for (let k = 0; k < side; k++) {
            usual += (step(k * side + 90, k * side + 91) + step(90 * side + k, 91 * side + k)) / 2;
            seam += (step(k * side + side - 1, k * side) + step((side - 1) * side + k, k)) / 2;
        }
        expect(usual).toBeGreaterThan(0);
        expect(seam).toBeLessThan(usual * 2.5);
    });

    test('CLOUDS, AND NOT A LID: more than half the sky is open, and the thickest of them does not hide all that is behind it', () => {
        let covered = 0;
        let most = 0;
        for (let i = 3; i < pixels.length; i += 4) {
            covered += pixels[i] / 255 / side ** 2;
            most = Math.max(most, pixels[i]);
        }
        expect(covered).toBeGreaterThan(0.2);
        expect(covered).toBeLessThan(0.5);
        expect(most).toBeLessThanOrEqual(Math.ceil(K.most * 255));
        expect(most).toBeLessThan(255);
    });

    test('A NIGHT OPENS WITH THE MOON IN A GAP, and lit cloud beside it: the first try had it behind a cloud, a dark hole in a bright one', () => {
        // Where a line from the eye meets the ceiling.
        const over = (bearing, elevation) => {
            const a = (K.high - K.low) / K.rim ** 2;
            const t = Math.tan(elevation);
            const range = (-t + Math.sqrt(t * t + 4 * a * K.high)) / (2 * a);
            return [Math.sin(bearing) * range, -Math.cos(bearing) * range];
        };
        const cloudAt = (at, bearing, elevation) => {
            const [x, z] = over(bearing, elevation);
            const texel = (v) => Math.floor((((v / K.across) % 1) + 1) % 1 * side);
            return pixels[(texel(z - at.z) * side + texel(x - at.x)) * 4 + 3] / 255;
        };
        const mean = (at, rings) => {
            let sum = 0;
            for (const ring of rings) for (let k = 0; k < 12; k++) sum += cloudAt(at, M.bearing + Math.cos(k * 30 * DEG) * ring * DEG, M.elevation + Math.max(-11, Math.sin(k * 30 * DEG) * ring) * DEG);
            return sum / rings.length / 12;
        };
        const at = { x: K.start[0], z: K.start[1] };
        const face = [0.3, M.size / 2 / DEG];
        expect(mean(at, [6, 9, 13])).toBeGreaterThan(0.2);
        // The welcome, and the last of the light, in the air a night has then.
        for (let t = 0; t <= 40; t++) {
            expect(mean(at, face)).toBeLessThan(0.1);
            H.driftClouds(at, K, C.weather.wind.toward, C.weather.wind.calm, 1);
        }
        // And before the night is out, something has gone over it.
        let most = 0;
        for (let t = 0; t <= 120; t++) {
            most = Math.max(most, mean(at, face));
            H.driftClouds(at, K, C.weather.wind.toward, C.weather.wind.act[0], 1);
        }
        expect(most).toBeGreaterThan(0.5);
    });

    test('they go downwind, faster in more of it, by how long it has been and not by how many frames, and stand for less motion', () => {
        const toward = C.weather.wind.toward;
        const gone = (wind, steps, dt, still) => {
            const at = { x: 0, z: 0 };
            for (let i = 0; i < steps; i++) H.driftClouds(at, K, toward, wind, dt, still);
            return at;
        };
        const calm = gone(0, 60, 1 / 60);
        const hard = gone(1, 60, 1 / 60);
        expect(Math.hypot(calm.x, calm.z)).toBeCloseTo(K.speed[0], 6);
        expect(Math.hypot(hard.x, hard.z)).toBeCloseTo(K.speed[1], 6);
        expect(Math.atan2(hard.x, -hard.z)).toBeCloseTo(toward, 6);
        const slow = gone(1, 10, 1 / 10);
        expect(slow.x).toBeCloseTo(hard.x, 6);
        expect(gone(1, 60, 1 / 60, true)).toEqual({ x: 0, z: 0 });
    });
});

describe('IN THE SCENE', () => {
    const colorsOf = (mesh) => mesh.geometry.attributes.color;
    const most = (mesh) => {
        const { array } = colorsOf(mesh);
        let top = 0;
        for (let v = 0; v < array.length; v += 3) top = Math.max(top, bright(array, v));
        return onScreen(top);
    };
    const build = (config = C) => S.buildScene(config, { aspect: 16 / 9 });

    test('THREE DRAWS, and no part of the rule of light: no lamp, no shadow, nothing any lamp in the camp can fall on', () => {
        const built = build();
        const { group } = built.horizon;
        expect(group.children.map((mesh) => mesh.name)).toEqual(['moon', 'moon-glow', 'clouds']);
        let triangles = 0;
        for (const mesh of group.children) {
            expect(mesh.isMesh).toBe(true);
            expect(mesh.castShadow).toBe(false);
            expect(mesh.receiveShadow).toBe(false);
            expect(mesh.material.isMeshBasicMaterial).toBe(true);
            // The night's fade is black by 76 m, and all of this is past it.
            expect(mesh.material.fog).toBe(false);
            triangles += (mesh.geometry.index ? mesh.geometry.index.count : mesh.geometry.attributes.position.count) / 3;
        }
        expect(built.horizon.triangles).toBe(triangles);
        const lamps = (scene) => { let n = 0; scene.traverse((object) => { if (object.isLight) n += 1; }); return n; };
        const bare = build({ ...C, scenery: { moon: false, clouds: false, shrubs: false, leaves: false } });
        expect(lamps(built.scene)).toBe(lamps(bare.scene));
        expect(bare.horizon.group.children).toHaveLength(0);
    });

    test('BEHIND EVERYTHING ELSE THAT IS BLENDED: the stars, the moon, the clouds and the glow, in that order, and then the rain, the sparks and the flames', async () => {
        const built = build();
        const woods = W.buildWoods(C.woods, C.camp);
        WV.createWoodsView(built.scene, C, woods);
        const { createAirView } = await import('../www/nightmare/js/airview.js');
        const { createFireView } = await import('../www/nightmare/js/fireview.js');
        const { createEmberView } = await import('../www/nightmare/js/emberview.js');
        const { createPyreView } = await import('../www/nightmare/js/pyreview.js');
        const { createFlareView } = await import('../www/nightmare/js/flareview.js');
        const { createStormView } = await import('../www/nightmare/js/stormview.js');
        createAirView(built.scene, C, { woods });
        createFireView(built.scene, C);
        createEmberView(built.scene, C, {});
        createPyreView(built.scene, C);
        createFlareView(built.scene, C);
        createStormView(built.scene, built.camera, C, NIGHTMARE_LIGHTNING, { seed: 1 });
        const O = HV.SKY_ORDER;
        expect([O.stars, O.moon, O.clouds, O.glow]).toEqual([O.stars, O.moon, O.clouds, O.glow].sort((a, b) => a - b));
        expect(built.stars.renderOrder).toBe(O.stars);
        expect(built.horizon.moon.renderOrder).toBe(O.moon);
        expect(built.horizon.clouds.renderOrder).toBe(O.clouds);
        expect(built.horizon.glow.renderOrder).toBe(O.glow);
        const mine = new Set([built.stars, built.horizon.moon, built.horizon.clouds, built.horizon.glow]);
        let others = 0;
        built.scene.traverse((object) => {
            if (!object.material || mine.has(object)) return;
            for (const material of [object.material].flat()) {
                if (!material.transparent) continue;
                others += 1;
                expect(`${object.name}: ${object.renderOrder > O.glow}`).toBe(`${object.name}: true`);
            }
        });
        expect(others).toBeGreaterThan(4);
        // Blended, so none of them may hide what is drawn after it.
        for (const mesh of [built.horizon.moon, built.horizon.clouds, built.horizon.glow]) {
            expect(mesh.material.transparent).toBe(true);
            expect(mesh.material.depthWrite).toBe(false);
        }
    });

    test('SEEN AT NIGHT, which is what the moon is for: cloud many times as bright as the sky behind it, and near black without it', () => {
        const built = build();
        built.setDusk(0);
        const { clouds } = built.horizon;
        // (The night sky over the trees is two to six of 255.)
        expect(most(clouds)).toBeGreaterThan(60);
        built.setMoon(false);
        expect(built.horizon.state.moon).toBe(0);
        expect(built.horizon.moon.visible).toBe(false);
        expect(built.horizon.glow.visible).toBe(false);
        const dark = most(clouds);
        expect(dark).toBeLessThan(22);
        // The storm's closed sky is that same dark, and lightning is how
        // the clouds are seen in it.
        built.setMoon(true);
        built.setCloud(1);
        expect(built.horizon.state.moon).toBe(0);
        expect(most(clouds)).toBeCloseTo(dark, 6);
        built.setFlash(1, 0);
        expect(most(clouds)).toBeGreaterThan(dark * 2.5);
        built.setFlash(0);
        expect(most(clouds)).toBeCloseTo(dark, 6);
    });

    test('a morning is day on the clouds, with no moon in it', () => {
        const built = build();
        built.setDusk(0);
        built.setMorning(1);
        expect(built.horizon.moon.visible).toBe(false);
        expect(most(built.horizon.clouds)).toBeGreaterThan(150);
        built.setMorning(0);
        expect(built.horizon.moon.visible).toBe(true);
    });

    test('A CORNER IS PAINTED AGAIN ONLY WHEN THE SKY HAS CHANGED: a frame like the last one costs nothing', () => {
        const built = build();
        built.setDusk(0);
        const before = colorsOf(built.horizon.clouds).version;
        for (let i = 0; i < 10; i++) built.setDusk(0);
        built.setMoon(true);
        expect(colorsOf(built.horizon.clouds).version).toBe(before);
        built.setDusk(0.5);
        expect(colorsOf(built.horizon.clouds).version).toBe(before + 1);
    });

    test('the picture on the ceiling is moved downwind, and is where it was for a visitor who asks for less motion', () => {
        const built = build();
        const { offset } = built.horizon.clouds.material.map;
        const start = offset.clone();
        expect(start.x).toBeCloseTo(-K.start[0] / K.across, 9);
        built.blowClouds(1, 0.5, { still: true });
        expect(offset.equals(start)).toBe(true);
        built.blowClouds(1, 0.5);
        // A lump at a place on the picture is seen where uv + offset has
        // it, so the offset goes back as the lump goes on.
        const toward = C.weather.wind.toward;
        expect(Math.sign(start.x - offset.x)).toBe(Math.sign(Math.sin(toward)));
        expect(Math.sign(start.y - offset.y)).toBe(Math.sign(-Math.cos(toward)));
    });

    test('each part can be left out by the config, and the rest goes on without it', () => {
        for (const name of ['moon', 'clouds']) {
            const built = build({ ...C, scenery: { ...C.scenery, [name]: false } });
            expect(built.horizon[name]).toBe(null);
            for (const other of ['moon', 'clouds']) if (other !== name) expect(built.horizon[other]).not.toBe(null);
            built.setDusk(0.4);
            built.setCloud(0.5);
            built.setMorning(0.3);
            built.setMoon(false);
            built.blowClouds(0.1, 0.4);
        }
        // With no moon there is no moonlight either.
        const built = build({ ...C, scenery: { ...C.scenery, moon: false } });
        built.setDusk(0);
        expect(most(built.horizon.clouds)).toBeLessThan(22);
    });
});
