// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The mountains, the moon and the clouds (www/nightmare/js/horizon.js and
 * horizonview.js, Steve, 2026-12-22: "a mountain range in the far distance,
 * clouds in the sky").
 *
 * WHAT IS HELD. That they can be seen at all: the first try was black
 * mountains on a black sky, there in the scene and on nobody's screen. That
 * they are past every tree and light nothing, so the rule of light is what
 * it was. That the storm takes the moon. And that a visitor who asks for
 * less motion has clouds that stand still.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { NIGHTMARE_CONFIG: C, NIGHTMARE_LIGHTNING } = await import('../www/nightmare/js/config.js');
const H = await import('../www/nightmare/js/horizon.js');
const HV = await import('../www/nightmare/js/horizonview.js');
const S = await import('../www/nightmare/js/stage.js');
const W = await import('../www/nightmare/js/woods.js');
const WV = await import('../www/nightmare/js/woodsview.js');

const DEG = Math.PI / 180;
const { moon: M, clouds: K, range: R } = C.horizon;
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

describe('THE MOUNTAINS', () => {
    const arrays = H.rangeArrays(R, C.night.morning.sun.bearing);

    test('every peak is on the skyline as high as it is written, none is cut flat between two columns, and both ends come down to nothing', () => {
        const columns = H.rangeColumns(R);
        for (let i = 1; i < columns.length; i++) expect(columns[i]).toBeGreaterThan(columns[i - 1]);
        for (const peak of R.peaks) {
            expect(columns).toContain(peak.at);
            expect(H.skylineAt(R, peak.at)).toBeGreaterThanOrEqual(peak.high - 1e-9);
        }
        for (const end of R.span) expect(H.skylineAt(R, end)).toBeLessThan(1 * DEG);
        // From their feet up to their crest, they only rise.
        for (const peak of R.peaks) expect(H.slopeAt(R, peak.at, 0.2)).toBeLessThan(H.slopeAt(R, peak.at, 1));
    });

    test('THEY ARE SEEN OVER THE TREES: the great ones stand degrees clear of the painted woods in front of them', () => {
        const D = C.woods.deep;
        const [wide, tall] = D.texels;
        const pixels = WV.deepWoodsPixels(D, C.woods.bark);
        const wall = WV.deepWoodsArrays(D);
        // Which column of the picture is at a bearing, off the wall itself.
        const [x0, , z0] = wall.position;
        const [x1, , z1] = [...wall.position.slice(6, 9)];
        const [first, next] = [Math.atan2(x0, -z0), Math.atan2(x1, -z1)];
        const perRadian = (wall.uv[4] - wall.uv[0]) / (((next - first + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
        const columnAt = (bearing) => {
            const u = wall.uv[0] + (bearing - first) * perRadian;
            return Math.floor((((u % 1) + 1) % 1) * wide);
        };
        /** Where half of the woods has given way to sky, as an elevation. */
        const laceAt = (bearing) => {
            const middle = columnAt(bearing);
            let end = 0;
            for (let y = 0; y < tall; y++) {
                let on = 0;
                for (let k = -12; k < 12; k++) if (pixels[(y * wide + (middle + k + wide) % wide) * 4 + 3]) on += 1;
                if (on >= 12) end = y;
            }
            return Math.atan((end * D.height / tall - C.seat.eyeHeight) / D.radius);
        };
        const great = R.peaks.filter((peak) => peak.high > 16 * DEG);
        expect(great.length).toBeGreaterThanOrEqual(5);
        const clear = great.map((peak) => (H.skylineAt(R, peak.at) - laceAt(peak.at)) / DEG);
        for (const over of clear) expect(over).toBeGreaterThan(1.5);
        // The highest of them, over the fire, by a good deal more.
        expect(clear[0]).toBeGreaterThan(5);
        // And two of them at least are in the first picture of a night.
        const across = S.acrossFor(16 / 9, S.fovFor(16 / 9, C.lens)) * DEG / 2;
        expect(great.filter((peak) => Math.abs(peak.at) < across).length).toBeGreaterThanOrEqual(2);
    });

    test('past the painted woods and nearer than the stars, all the way: no tree is ever behind them and no star in front', () => {
        for (let v = 0; v < arrays.position.length; v += 3) {
            const [x, y, z] = arrays.position.slice(v, v + 3);
            const range = Math.hypot(x, z);
            if (range < C.woods.deep.radius + 2 || Math.hypot(x, y, z) > C.weather.stars.radius - 5) throw new Error(`${range}, ${y}`);
        }
        expect(R.out[1]).toBeLessThan(C.night.sky.radius);
        // Their feet are at the horizon, behind the thick of the woods.
        expect(R.sunk).toBeLessThan(1 * DEG);
    });

    test('CUT IN FACETS THAT CAN BE TOLD APART: by the moon there is a lit side and a dark side to them, and snow over rock', () => {
        const tones = [];
        for (let v = 0; v < arrays.moon.length; v += 9) {
            // One flat color to a facet.
            for (let k = 3; k < 9; k++) if (arrays.moon[v + k] !== arrays.moon[v + k % 3]) throw new Error('a facet of two colors');
            const top = Math.max(arrays.position[v + 1], arrays.position[v + 4], arrays.position[v + 7]);
            tones.push({ top, moon: bright(arrays.moon, v), night: bright(arrays.night, v), day: bright(arrays.day, v) });
        }
        expect(tones).toHaveLength(arrays.triangles);
        for (const tone of tones) for (const v of Object.values(tone)) if (!Number.isFinite(v)) throw new Error('not a number');
        // High up, the brightest quarter against the darkest quarter.
        const high = tones.filter((tone) => tone.top > 18);
        const spread = (name) => {
            const list = high.map((tone) => tone[name]).sort((a, b) => a - b);
            return list[Math.floor(list.length * 0.8)] / list[Math.floor(list.length * 0.2)];
        };
        expect(high.length).toBeGreaterThan(40);
        expect(spread('moon')).toBeGreaterThan(3);
        // By the sky's own light too, or a stroke of lightning finds one
        // flat blue shape.
        expect(spread('night')).toBeGreaterThan(1.4);
        // AND NOT ONLY BECAUSE SNOW IS PALE AND ROCK IS DARK. What a facet
        // is made of is in both of its lights alike, so one over the other
        // is which way it is turned and nothing else. (All turned alike,
        // they were flat paper triangles, and the two lines above passed.)
        for (const tone of high) tone.turned = tone.moon / tone.night;
        expect(spread('turned')).toBeGreaterThan(2);
        // Their feet are the night's.
        const mean = (list, name) => list.reduce((sum, tone) => sum + tone[name], 0) / list.length;
        const low = tones.filter((tone) => tone.top < 8);
        expect(low.length).toBeGreaterThan(40);
        expect(mean(low, 'moon')).toBeLessThan(mean(high, 'moon') * 0.2);
    });

    test('the same mountains every time, and others for another seed', () => {
        expect(H.rangeArrays(R, 1).position).toEqual(H.rangeArrays(R, 1).position);
        expect(Buffer.from(H.rangeArrays({ ...R, seed: R.seed + 1 }, 1).position.buffer).equals(Buffer.from(H.rangeArrays(R, 1).position.buffer))).toBe(false);
    });
});

describe('THE MOON', () => {
    test('IT IS IN THE FIRST PICTURE OF A NIGHT, whole, on any wide screen, over the mountains and not behind them', () => {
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
        for (const aside of [-M.size / 2, 0, M.size / 2]) {
            expect(M.elevation - M.size / 2).toBeGreaterThan(H.skylineAt(R, M.bearing + aside) + 2 * DEG);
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

    test('FOUR DRAWS, and no part of the rule of light: no lamp, no shadow, nothing any lamp in the camp can fall on', () => {
        const built = build();
        const { group } = built.horizon;
        expect(group.children.map((mesh) => mesh.name)).toEqual(['range', 'moon', 'moon-glow', 'clouds']);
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
        const bare = build({ ...C, scenery: { moon: false, clouds: false, range: false, shrubs: false, leaves: false } });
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
        // Blended, so none of the four may hide what is drawn after it.
        for (const mesh of [built.horizon.moon, built.horizon.clouds, built.horizon.glow]) {
            expect(mesh.material.transparent).toBe(true);
            expect(mesh.material.depthWrite).toBe(false);
        }
        // The mountains are solid.
        expect(built.horizon.range.material.transparent).toBe(false);
    });

    test('SEEN AT NIGHT, which is what the moon is for: snow and cloud many times as bright as the sky behind them, and near black without it', () => {
        const built = build();
        built.setDusk(0);
        const { range, clouds } = built.horizon;
        // (The night sky over the trees is two to six of 255.)
        expect(most(range)).toBeGreaterThan(40);
        expect(most(clouds)).toBeGreaterThan(60);
        // But it is a night: nothing out there is as bright as the ground
        // in the flashlight.
        expect(most(range)).toBeLessThan(110);
        built.setMoon(false);
        expect(built.horizon.state.moon).toBe(0);
        expect(built.horizon.moon.visible).toBe(false);
        expect(built.horizon.glow.visible).toBe(false);
        const dark = [most(range), most(clouds)];
        for (const v of dark) expect(v).toBeLessThan(22);
        // The storm's closed sky is that same dark, and lightning is how
        // the mountains are seen in it.
        built.setMoon(true);
        built.setCloud(1);
        expect(built.horizon.state.moon).toBe(0);
        expect(most(range)).toBeCloseTo(dark[0], 6);
        built.setFlash(1, 0);
        expect(most(range)).toBeGreaterThan(dark[0] * 2.5);
        built.setFlash(0);
        expect(most(range)).toBeCloseTo(dark[0], 6);
    });

    test('a morning is day on the mountains, with no moon in it', () => {
        const built = build();
        built.setDusk(0);
        built.setMorning(1);
        expect(built.horizon.moon.visible).toBe(false);
        expect(most(built.horizon.range)).toBeGreaterThan(150);
        expect(most(built.horizon.clouds)).toBeGreaterThan(150);
        built.setMorning(0);
        expect(built.horizon.moon.visible).toBe(true);
    });

    test('A CORNER IS PAINTED AGAIN ONLY WHEN THE SKY HAS CHANGED: a frame like the last one costs nothing', () => {
        const built = build();
        built.setDusk(0);
        const before = colorsOf(built.horizon.range).version;
        for (let i = 0; i < 10; i++) built.setDusk(0);
        built.setMoon(true);
        expect(colorsOf(built.horizon.range).version).toBe(before);
        built.setDusk(0.5);
        expect(colorsOf(built.horizon.range).version).toBe(before + 1);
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
        for (const name of ['moon', 'clouds', 'range']) {
            const built = build({ ...C, scenery: { ...C.scenery, [name]: false } });
            expect(built.horizon[name]).toBe(null);
            for (const other of ['moon', 'clouds', 'range']) if (other !== name) expect(built.horizon[other]).not.toBe(null);
            built.setDusk(0.4);
            built.setCloud(0.5);
            built.setMorning(0.3);
            built.setMoon(false);
            built.blowClouds(0.1, 0.4);
        }
        // With no moon there is no moonlight either.
        const built = build({ ...C, scenery: { ...C.scenery, moon: false } });
        built.setDusk(0);
        expect(most(built.horizon.range)).toBeLessThan(22);
    });
});
