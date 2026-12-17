// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The storm and the flare as they are drawn, on real three.js
 * (www/nightmare/js/stormview.js, flareview.js, the rain and the leaves of
 * airview.js, and the stars and the blown flames of stage.js and
 * fireview.js).
 *
 * The first promise is the governor's other half: the night decides when a
 * stroke falls, and the part that draws it never draws one nobody asked
 * for, never two for one, and never quickly for a visitor who asks for less
 * motion. The second is that the rain shows the light there is and nothing
 * else, and the third that a light in the scene is the rule's own.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { NIGHTMARE_CONFIG: C, NIGHTMARE_LIGHTNING: STORM } = await import('../www/nightmare/js/config.js');
const V = await import('../www/nightmare/js/stormview.js');
const FL = await import('../www/nightmare/js/flareview.js');
const AV = await import('../www/nightmare/js/airview.js');
const S = await import('../www/nightmare/js/stage.js');
const FV = await import('../www/nightmare/js/fireview.js');
const L = await import('../www/nightmare/js/light.js');
const { buildWoods, tentHeightAt } = await import('../www/nightmare/js/woods.js');

const K = C.weather;
const DT = 1 / 60;
const DEG = Math.PI / 180;
let THREE;
let scene;
let camera;
beforeAll(async () => {
    THREE = await loadRealThree();
    globalThis.THREE = THREE;
});
beforeEach(() => {
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(60, 16 / 9, C.lens.near, C.lens.far);
    camera.position.set(0, C.seat.eyeHeight, 0);
});

/** Play a stroke out: the level each frame until it has gone. */
function playOut(storm, stroke = { bearing: 0.2, side: 1 }, seconds = 4) {
    storm.strike(stroke);
    const levels = [];
    for (let t = 0; t < seconds; t += DT) levels.push(storm.sync(DT));
    return levels;
}

/** How many separate swells there are in a run of levels. */
const swells = (levels) => levels.filter((v, i) => v > 0 && (i === 0 || levels[i - 1] === 0)).length;

describe('the lightning', () => {
    test('NOTHING FALLS THAT WAS NOT ASKED FOR, all night, and one asked for is one swell', () => {
        const storm = V.createStormView(scene, camera, C, STORM, { seed: 3 });
        for (let i = 0; i < 60 * 400; i++) expect(storm.sync(DT) > 0 ? 'a stroke' : 'none').toBe('none');
        const levels = playOut(storm);
        expect(swells(levels)).toBe(1);
        expect(Math.max(...levels)).toBeGreaterThan(0.9);
        expect(levels[levels.length - 1]).toBe(0);
        // It comes up, and then it only goes down: nothing in it flickers.
        const top = levels.indexOf(Math.max(...levels));
        for (let i = 1; i <= top; i++) expect(levels[i]).toBeGreaterThanOrEqual(levels[i - 1]);
        for (let i = top + 1; i < levels.length; i++) expect(levels[i]).toBeLessThanOrEqual(levels[i - 1]);
        expect(storm.state().struck).toBe(1);
    });

    test('LESS MOTION IS A SLOW GLOW: under a third as bright, and half a second coming up', () => {
        const storm = V.createStormView(scene, camera, C, STORM, { seed: 3, still: true });
        const levels = playOut(storm);
        expect(swells(levels)).toBe(1);
        expect(Math.max(...levels)).toBeLessThan(0.34);
        expect(levels.indexOf(Math.max(...levels)) * DT).toBeGreaterThan(0.35);
        for (let i = 1; i < levels.length; i++) expect(Math.abs(levels[i] - levels[i - 1])).toBeLessThan(0.02);
        // And it still shows them, and so it still holds them.
        expect(Math.max(...levels) * C.flash.level).toBeGreaterThan(C.light.hold);
    });

    test('the channel stands where the stroke fell, all the way round the seat, inside what the page can see', () => {
        const storm = V.createStormView(scene, camera, C, STORM, { seed: 5 });
        for (const bearing of [0, 1.2, -2.6, Math.PI]) {
            storm.reset();
            storm.strike({ bearing, side: 1 });
            storm.sync(DT);
            storm.sync(0.05);
            expect(storm.bolt.visible).toBe(true);
            storm.bolt.updateMatrixWorld(true);
            const { position } = storm.bolt.geometry.attributes;
            const used = storm.bolt.geometry.index.array.slice(0, storm.bolt.geometry.drawRange.count);
            expect(used.length).toBeGreaterThan(50);
            const p = new THREE.Vector3();
            let x = 0;
            let z = 0;
            for (const i of used) {
                p.fromBufferAttribute(position, i).applyMatrix4(storm.bolt.matrixWorld);
                x += p.x;
                z += p.z;
                // Nothing of it is past the far end of the lens, or near.
                expect(p.distanceTo(camera.position)).toBeLessThan(C.lens.far);
                expect(Math.hypot(p.x, p.z)).toBeGreaterThan(50);
            }
            const off = Math.atan2(x, -z) - bearing;
            expect(Math.abs(Math.atan2(Math.sin(off), Math.cos(off)))).toBeLessThan(8 * DEG);
        }
    });

    test('what it shows is lit from over the shoulder, on the side the stroke fell', () => {
        const storm = V.createStormView(scene, camera, C, STORM, { seed: 5 });
        for (const side of [1, -1]) {
            storm.strike({ bearing: 0.3 * side, side });
            const from = storm.bearing();
            expect(Math.sign(from)).toBe(side);
            // Behind the visitor, so faces turned to them are lit.
            expect(Math.cos(from)).toBeLessThan(0);
        }
    });

    test('ONE LIGHT, NOT TWO: the part\'s own is left out of the scene, and everything else of it is in', () => {
        V.createStormView(scene, camera, C, STORM, { seed: 5 });
        let lights = 0;
        scene.traverse((thing) => { if (thing.isLight) lights += 1; });
        expect(lights).toBe(0);
        expect(scene.getObjectByName('lightning')).toBeDefined();
        expect(STORM.storm.lightning.lightIntensity).toBe(0);
    });

    test('a new night begins with nothing struck, and a capture can hold one at its height', () => {
        const storm = V.createStormView(scene, camera, C, STORM, { seed: 5 });
        storm.strike({ bearing: 0, side: 1 });
        storm.sync(DT);
        storm.sync(0.03);
        expect(storm.state().level).toBeGreaterThan(0);
        storm.reset();
        expect(storm.state()).toMatchObject({ level: 0, struck: 0, held: null });
        expect(storm.bolt.visible).toBe(false);
        for (let i = 0; i < 120; i++) expect(storm.sync(DT)).toBe(0);
        storm.hold(C.lightning.attackSeconds, { bearing: 0.4, side: 1 });
        for (let i = 0; i < 120; i++) expect(storm.sync(DT)).toBeGreaterThan(0.95);
        expect(storm.bolt.visible).toBe(true);
    });
});

describe('the flare', () => {
    test('it climbs from the hand while its light comes up, and hangs over the seat', () => {
        const F = C.flare;
        const from = FL.sparkAt(0, F);
        expect(from).toEqual({ x: F.spark.from.x, y: F.spark.from.y, z: F.spark.from.z });
        let last = from.y;
        for (let t = 0.02; t <= F.light; t += 0.02) {
            expect(FL.sparkAt(t, F).y).toBeGreaterThan(last);
            last = FL.sparkAt(t, F).y;
        }
        // It is where the rule's light comes from.
        expect(FL.sparkAt(F.light, F).y).toBeCloseTo(L.flarePlace(C).y, 6);
        expect(FL.sparkAt(5, F)).toEqual(FL.sparkAt(F.light, F));
    });

    test('drawn only while one burns, steady while it is level, and without its sparks for less motion', () => {
        const view = FL.createFlareView(scene, C);
        expect(view.group.visible).toBe(false);
        view.update({ age: 0.2 });
        expect(view.group.visible).toBe(true);
        expect(view.trail.points.visible).toBe(true);
        view.update({ age: 2 });
        const glow = [...view.core.color];
        expect(view.trail.points.visible).toBe(false);
        view.update({ age: 6.7 });
        expect([...view.core.color]).toEqual(glow);
        view.update({ age: C.flare.light + C.flare.burn + C.flare.fade * 0.7 });
        expect(view.core.color[0]).toBeLessThan(glow[0] * 0.5);
        view.update(null);
        expect(view.group.visible).toBe(false);
        const calm = FL.createFlareView(scene, C, { still: true });
        calm.update({ age: 0.2 });
        expect(calm.group.visible).toBe(true);
        expect(calm.trail.points.visible).toBe(false);
    });
});

describe('the rain', () => {
    const state = (extra = {}) => ({ yaw: 0, pitch: 0, torch: false, fuel: 0, ...extra });
    /** What a streak's foot is drawn with, linear. */
    const footOf = (rain, i) => [rain.color[i * 6 + 3], rain.color[i * 6 + 4], rain.color[i * 6 + 5]];

    test('WHERE THERE IS NO LIGHT THERE IS NO RAIN TO BE SEEN', () => {
        const rain = AV.createRain(scene, C);
        expect(rain.update(1, state(), 1)).toBe(0);
        expect(rain.color.every((v) => v === 0)).toBe(true);
        // And none falling is none drawn at all.
        expect(rain.update(1, state({ fuel: 1 }), 0)).toBe(0);
        expect(rain.lines.visible).toBe(false);
        // As much of it is drawn as is falling.
        rain.update(1, state({ fuel: 1 }), 0.5);
        expect(rain.lines.geometry.drawRange.count).toBe(rain.spots.length);
        rain.update(1, state({ fuel: 1 }), 1);
        expect(rain.lines.geometry.drawRange.count).toBe(rain.spots.length * 2);
    });

    test('it is the color of whatever is lighting it, and never brighter than it may be', () => {
        const rain = AV.createRain(scene, C);
        const tint = (name) => new THREE.Color(C[name].color);
        const cases = [['fire', { fuel: 1 }], ['flare', { flare: true }], ['flash', { sky: C.flash.level }]];
        for (const [name, extra] of cases) {
            expect(rain.update(2.2, state(extra), 1)).toBeGreaterThan(rain.spots.length * 0.5);
            const want = tint(name);
            let i = 0;
            while (footOf(rain, i)[0] === 0) i += 1;
            const foot = footOf(rain, i);
            expect(foot[1] / foot[0]).toBeCloseTo(want.g / want.r, 4);
            expect(foot[2] / foot[0]).toBeCloseTo(want.b / want.r, 4);
            for (const v of rain.color) expect(v).toBeLessThanOrEqual(K.rainfall.most + 1e-6);
        }
        // Every streak is lit by a stroke, and only those in it by the beam.
        expect(rain.update(2.2, state({ sky: C.flash.level }), 1)).toBeGreaterThan(rain.spots.length * 0.95);
        const inBeam = rain.update(2.2, state({ torch: true }), 1);
        expect(inBeam).toBeGreaterThan(0);
        expect(inBeam).toBeLessThan(rain.spots.length * 0.3);
    });

    test('a light\'s four shares add up to the rule\'s own light, wherever it is asked', () => {
        const lit = L.lightFrom({ yaw: 0.4, pitch: 0.05, torch: true, fuel: 0.7, dip: 0.1, flare: 0.6, brands: [{ x: 3, z: -5, left: 0.7 }], sky: 0.2 }, C);
        for (const point of [{ x: 1, y: 1, z: -3 }, { x: 3, y: 0.5, z: -5.5 }, { x: -6, y: 2, z: 4 }]) {
            const out = L.sharesWith(point, lit, C);
            expect(out.beam + out.fire + out.flare + out.sky).toBeCloseTo(L.lightWith(point, lit, C), 9);
        }
    });

    test('the tent keeps it off what is inside, and it stops at the ground', () => {
        const woods = buildWoods(C.woods, C.camp);
        const dry = AV.createRain(scene, { ...C, weather: { ...K, rainfall: { ...K.rainfall, count: 4000 } } }, { woods });
        dry.update(0.7, state({ sky: 1 }), 1);
        let under = 0;
        for (let i = 0; i < dry.spots.length; i++) {
            expect(dry.position[i * 6 + 4]).toBeGreaterThanOrEqual(0);
            const roof = tentHeightAt(dry.spots[i].x, dry.spots[i].z, woods.tent);
            if (roof <= 0) continue;
            under += 1;
            expect(dry.position[i * 6 + 4]).toBeGreaterThanOrEqual(roof - 1e-5);
        }
        expect(under).toBeGreaterThan(5);
    });

    test('a phone draws half as much', () => {
        expect(AV.createRain(scene, C, { mobile: true }).spots.length).toBeLessThanOrEqual(AV.createRain(scene, C).spots.length / 2);
    });
});

describe('the leaves, and the air as a whole', () => {
    const light = { yaw: 0, pitch: 0, torch: true, fuel: 0.6 };
    const spotsOf = (leaves) => Array.from(leaves.mesh.instanceMatrix.array);

    test('they lie still in a lull, blow in a gust, and lie where it left them', () => {
        const air = AV.createAirView(scene, C);
        const lying = spotsOf(air.leaves);
        for (let i = 0; i < 30; i++) air.update(i * DT, light, { gust: 0, delta: DT });
        expect(spotsOf(air.leaves)).toEqual(lying);
        for (let i = 0; i < 60; i++) air.update(1 + i * DT, light, { gust: 1, delta: DT });
        expect(air.blown()).toBeCloseTo(K.leaves.speed, 1);
        expect(spotsOf(air.leaves)).not.toEqual(lying);
        air.update(3, light, { gust: 0, delta: DT });
        const left = spotsOf(air.leaves);
        air.update(4, light, { gust: 0, delta: DT });
        expect(spotsOf(air.leaves)).toEqual(left);
        expect(left).not.toEqual(lying);
    });

    test('LESS MOTION: no leaf moves and no rain is drawn, however hard it blows', () => {
        const air = AV.createAirView(scene, C);
        const lying = spotsOf(air.leaves);
        for (let i = 0; i < 30; i++) air.update(i * DT, light, { still: true, gust: 1, rain: 1, delta: DT });
        expect(spotsOf(air.leaves)).toEqual(lying);
        expect(air.rain.lines.visible).toBe(false);
        air.update(1, light, { rain: 1, delta: DT });
        expect(air.rain.lines.visible).toBe(true);
    });
});

describe('the stage\'s part of it', () => {
    let built;
    beforeEach(() => { built = S.buildScene(C, { aspect: 16 / 9 }); });
    /** How bright the stars are all told, or nothing when not drawn. */
    const starlight = () => (built.stars.visible ? built.stars.geometry.attributes.color.array.reduce((sum, v) => sum + v, 0) : 0);

    test('THE STARS COME OUT AS THE LIGHT GOES, go out as the cloud closes, and are gone by morning', () => {
        built.setDusk(1);
        const dusk = starlight();
        built.setDusk(0);
        const night = starlight();
        expect(night).toBeGreaterThan(dusk * 2);
        let last = night;
        for (const cloud of [0.2, 0.4, 0.6, 0.8]) {
            built.setCloud(cloud);
            expect(starlight()).toBeLessThan(last);
            last = starlight();
        }
        built.setCloud(1);
        expect(starlight()).toBe(0);
        expect(built.stars.visible).toBe(false);
        built.setCloud(0);
        expect(starlight()).toBeCloseTo(night, 6);
        built.setMorning(1);
        expect(starlight()).toBe(0);
        // Behind every branch, inside the dome, and one draw.
        expect(built.stars.material.fog).toBe(false);
        expect(built.stars.material.depthWrite).toBe(false);
        expect(K.stars.radius).toBeLessThan(C.night.sky.radius);
        expect(K.stars.radius).toBeGreaterThan(C.woods.outer || 60);
    });

    test('a flare is as bright as its share, and yes and no still mean all and none', () => {
        built.setFlare(true);
        expect(built.flare.intensity).toBeCloseTo(L.flareIntensity(C), 9);
        built.setFlare(0.25);
        expect(built.flare.intensity).toBeCloseTo(L.flareIntensity(C) / 4, 9);
        expect(L.lightFrom({ flare: 0.25 }, C).flare).toBeCloseTo(built.flare.intensity, 9);
        built.setFlare(false);
        expect(built.flare.intensity).toBe(0);
        expect(L.lightFrom({ flare: false }, C).flare).toBe(0);
    });

    test('THE FLASH COMES FROM WHERE IT IS TOLD, and goes out', () => {
        built.setFlash(1, 1.3);
        const at = built.flash.position;
        expect(Math.atan2(at.x, -at.z)).toBeCloseTo(1.3, 6);
        expect(built.flash.intensity).toBeCloseTo(C.flash.level, 9);
        built.setFlash(0.5, 1.3);
        expect(built.flash.intensity).toBeCloseTo(C.flash.level / 2, 9);
        built.setFlash(0, -0.4);
        expect(built.flash.intensity).toBe(0);
    });

    test('A GUST LAYS THE FLAMES OVER, downwind and lower, with their feet still in the logs', () => {
        const still = FV.blownBy(0, C.fire.wind);
        expect(still).toEqual({ tall: 1, lean: 0 });
        expect(FV.blownBy(1, C.fire.wind).tall).toBeLessThan(0.85);
        expect(FV.blownBy(9, C.fire.wind)).toEqual(FV.blownBy(1, C.fire.wind));
        const fire = FV.createFireView(scene, C);
        const toward = K.wind.toward;
        /** Each flame's tip and foot, from the fire's middle. */
        const ends = () => fire.flames.map((flame) => {
            flame.updateMatrixWorld(true);
            const half = flame.geometry.parameters.height / 2;
            const tip = flame.localToWorld(new THREE.Vector3(0, half, 0));
            return { tip, foot: flame.localToWorld(new THREE.Vector3(0, -half, 0)) };
        });
        fire.update(0, 0.8, { still: true });
        const calm = ends();
        fire.update(0, 0.8, { still: true, gust: 1 });
        ends().forEach(({ tip, foot }, i) => {
            const over = { x: tip.x - foot.x, z: tip.z - foot.z };
            // (Two small turns made one after the other: a few degrees off.)
            expect(Math.abs(Math.atan2(over.x, -over.z) - toward)).toBeLessThan(5 * DEG);
            expect(Math.hypot(over.x, over.z)).toBeGreaterThan(0.05);
            expect(tip.y).toBeLessThan(calm[i].tip.y);
            expect(Math.hypot(foot.x - calm[i].foot.x, foot.z - calm[i].foot.z)).toBeLessThan(0.04);
        });
        // A wind with a flame in it never lays it on the ground.
        expect(C.fire.wind.lean).toBeLessThan(55 * DEG);
    });
});
