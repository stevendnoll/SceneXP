// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The fog, the sky and the things in the scene, held together on real
 * three.js (www/titan/js/stage.js and what is built into its scene).
 *
 * A titan dissolves into the fog only if the fog, the sky behind it and the
 * far ground are the same color on the screen, and only if nothing in the
 * scene is quietly exempt. So this suite builds the whole scene, the
 * airfield, the bay, the city and the storm with it, and walks it: every
 * material either takes scene fog or is on the short list of things that
 * fade themselves, and the sky is the fog's own color as high as a titan
 * can reach.
 *
 * THE LOOK CHANGES THROUGH A RUN NOW (TASKS E1), so "the same color" has to
 * hold at every point of the storm and in the middle of a flash, not once.
 * And two things stayed fixed that the rest of the game is measured on: the
 * fog's distances, and the stage as T0 built it when there is no storm.
 *
 * There is no GPU here, so nothing is drawn. What a shader will do is held
 * by its text ("GLSL is a string under test"), and color by arithmetic.
 */
import { readFile } from 'node:fs/promises';
import { loadRealThree } from './helpers/real-three.mjs';

const { TITAN_CONFIG: SHIPPED, TITAN_LIGHTNING } = await import('../www/titan/js/config.js');
// THE GAME SHIPS WITH ITS FOG OFF (Steve, 2026-11-24), and the fog is kept:
// `?fog=on` shows it, and the stages of a titan's arrival are still named by
// its distances. So this suite, which is about what the fog does, turns it
// on. What ships is held at the foot of the file.
const CONFIG = { ...SHIPPED, fog: { ...SHIPPED.fog, on: true } };
const { buildScene, skyRise } = await import('../www/titan/js/stage.js');
const { buildWorld } = await import('../www/titan/js/world.js');
const { createCityView } = await import('../www/titan/js/cityview.js');
const { createSea } = await import('../www/titan/js/sea.js');
const { createStormView } = await import('../www/titan/js/stormview.js');
const { createAmbientView } = await import('../www/titan/js/ambientview.js');
const { createSoldierView } = await import('../www/titan/js/soldierview.js');
const { lookAt, flashed } = await import('../www/titan/js/weather.js');
const { glowSpots, fireSpots, ruined, wheelSite } = await import('../www/titan/js/skyline.js');
const { buildOf } = await import('../www/titan/js/rig.js');
const { createTitanView } = await import('../www/titan/js/titanview.js');
const { createGunView } = await import('../www/titan/js/gunview.js');
const { createTracers, createBursts } = await import('../www/titan/js/effects.js');
const { createWeaponView } = await import('../www/titan/js/weaponview.js');
const { createStrikeView } = await import('../www/titan/js/airstrike.js');
const { createMoteView } = await import('../www/titan/js/moteview.js');
const { createBreachView } = await import('../www/titan/js/breachview.js');
const { createRubbleView } = await import('../www/titan/js/rubbleview.js');
const { createBackdropView } = await import('../www/titan/js/backdropview.js');
const { createLineView } = await import('../www/titan/js/lineview.js');
const { createNavyView } = await import('../www/titan/js/navyview.js');
const { createBomberView } = await import('../www/titan/js/bomberview.js');
const { createFarFightView } = await import('../www/titan/js/farfightview.js');
const { createRaidView } = await import('../www/titan/js/raidview.js');
const { createDropView } = await import('../www/titan/js/dropview.js');
const { createArmorView } = await import('../www/titan/js/armorview.js');
const { createFriendView } = await import('../www/titan/js/friendview.js');

const DEG = Math.PI / 180;

let THREE;
let built;
let city;

beforeAll(async () => {
    THREE = await loadRealThree();
    globalThis.THREE = THREE;
    built = buildScene(CONFIG, { aspect: 16 / 9 });
    buildWorld(built.scene, CONFIG);
    city = createCityView(built.scene, CONFIG);
    createSea(built.scene, CONFIG);
    createStormView(built.scene, built.camera, CONFIG, TITAN_LIGHTNING);
    createAmbientView(built.scene, CONFIG, { motes: createMoteView(built.scene, CONFIG) });
    createSoldierView(built.scene, CONFIG);
    for (const kind of Object.keys(CONFIG.titans.kinds)) {
        built.scene.add(createTitanView(buildOf(kind, CONFIG.titans), CONFIG).group);
    }
    createGunView(built.camera, CONFIG);
    createTracers(built.scene, CONFIG);
    createBursts(built.scene, CONFIG);
    createWeaponView(built.scene, CONFIG);
    createStrikeView(built.scene, CONFIG);
    createBreachView(built.scene, CONFIG);
    createRubbleView(built.scene, CONFIG);
    createBackdropView(built.scene, CONFIG);
    createLineView(built.scene, CONFIG);
    createNavyView(built.scene, CONFIG);
    createBomberView(built.scene, CONFIG);
    createFarFightView(built.scene, CONFIG);
    createRaidView(built.scene, CONFIG);
    createDropView(built.scene, CONFIG);
    createArmorView(built.scene, CONFIG);
    createFriendView(built.scene, CONFIG);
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
    test('the scene is the whole of it: the airfield, the bay, the city and the storm, four titans, the gun, the tracers, the sky', () => {
        const names = new Set(drawn().map((o) => o.name));
        for (const name of ['ground', 'ridge', 'parapet', 'runway', 'runway-paint', 'runway-lights', 'paved', 'craters', 'parapet-cap', 'airliners', 'airliners-down', 'masts', 'masts-down', 'mast-lamps', 'trucks', 'trucks-down', 'control-shaft', 'control-cab', 'hangars', 'fuel-tanks', 'seawall', 'ship', 'city-rubble', 'wheel-gondolas', 'soldier-rifles', 'soldier-flashes', 'trench', 'trench-sandbags', 'sea', 'sea-far', 'city', 'wheel-rim', 'wheel-spoke', 'wheel-leg', 'wheel-lamps', 'wheel-pier', 'city-glows', 'rain', 'lightning', 'neighbor-base', 'neighbor-barrel', 'neighbor-shield', 'neighbor-sandbags', 'ambient-aircraft-fuselage', 'ambient-transport-wing', 'wreckage-slab', 'splash-ring', 'motes', 'mote-lumps', 'breach-slabs', 'breach-pits', 'breach-glow', 'boulders', 'boulder-glow', 'ambient-ash', 'casings', 'searchlight-housing', 'searchlight-beam', 'radar', 'windsock-sock', 'gulls', 'ambient-tracers', 'ambient-sparks', 'ambient-glows', 'ambient-smoke', 'ambient-embers', 'sky', 'tracers', 'bursts', 'strike-marker', 'strike-flare', 'strike-glow', 'strike-smoke', 'fuselage', 'wing', 'emblem-rockets-part', 'icon-tick', 'rocket-body', 'rocket-flame', 'rocket-glow', 'weapon-glow', 'weapon-smoke', 'barrel', 'ammo-can', 'feed', 'rockets-tube', 'pelvis-box', 'kneeL-box', 'seam-head', 'blot-L', 'mote-embers', 'sun-disc', 'sun-halo', 'clouds-low', 'clouds-high', 'city-plumes', 'far-hills', 'far-bridge', 'far-port', 'howitzers', 'howitzer-barrels', 'line-crates', 'line-tents', 'line-masts', 'line-lamp', 'line-paths', 'helicopter-body', 'helicopter-rotor', 'helicopter-tail-rotor', 'line-flashes', 'line-tracers', 'warship', 'warship-turret', 'warship-barrel', 'navy-flashes', 'bomber', 'contrails', 'far-tracers', 'far-flashes']) {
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
        // E1 added three: the city's far glows, the wheel's lamps, and the
        // lightning's channel. Each is added light. THE SEA, THE RAIN, THE
        // RUNWAY'S LIGHTS AND THE MASTS' LAMPS ARE NOT ON IT: they take the
        // fog, so none of them can give away what it hides.
        // E2 added four more, all of them light: the neighbors' tracers and
        // the sparks where their rounds end, the set pieces' lights, and
        // the embers. E3 added the smoke, which takes light away and fades
        // itself the same way, and the searchlights' beams. THE NEIGHBORS'
        // GUNS, THE AIRCRAFT, THE WRECKAGE, ITS COLUMN AND THE GULLS ARE
        // NOT ON IT. T6 added one: the flash at a soldier's muzzle, which
        // is light. THE SOLDIERS, THEIR RIFLES, EVERY LANDMARK STANDING OR
        // FLATTENED, THE SHIP, THE RUBBLE AND THE GONDOLAS ARE NOT ON IT.
        // The round after T6 added two, both light: the glow that comes up
        // out of the ground with a titan, and the one that hangs on a
        // boulder. THE SPRAY, THE DUST, EVERY LUMP THROWN INTO THE AIR, THE
        // BROKEN GROUND, THE BOULDERS, THE ASH AND THE CASINGS ARE NOT ON
        // IT: they are lit, solid things, and take the fog.
        // The round after that added eight. Five are the sky's own, far
        // beyond any fog and each already the sky's color (the sun and its
        // glare, the two layers of cloud, the hills), and are put away
        // whole while the fog is on (backdropview.js `show`). One is smoke
        // (the columns over the city), and two are light (the flash at a
        // howitzer's muzzle, and the helicopters' tracers). THE BRIDGE, THE
        // PORT, THE HOWITZERS, THE CRATES, THE TENTS, THE MASTS AND THEIR
        // LAMPS, AND THE HELICOPTERS ARE NOT ON IT.
        // The warship and the bombers (2026-11-25) added two: the flashes at
        // the warship's muzzles and the blooms where its shells come down
        // (light), and the contrails (the sky's own color, as the clouds
        // are). THE WARSHIP, ITS TURRETS AND BARRELS, AND THE BOMBERS ARE
        // NOT ON IT.
        // The other fight (2026-11-25) added two, both light: its soldiers'
        // tracers and the flashes of their guns and of its blows. ITS TITAN
        // IS NOT ON IT, but for its seams, as every titan's are.
        // The rockets made the most of (Steve's QA, 2026-11-25) took the
        // lance's line off and put two on, both light: the embers a rocket
        // or a strike throws, and the wounds a rocket burned into a titan.
        // (The wounds went on Steve's QA of 2026-11-27: a rocket knocks the
        // titan's armor off and leaves nothing on it.)
        // Friendly fire's marks and fires (2026-11-27, friendview.js), the
        // bombers' raids on the far city (its blooms and fireball added
        // light, and its smoke the city's own smoke: raidview.js), and the
        // tanks' flashes, tracers and dust (armorview.js).
        expect([...exempt].sort()).toEqual(['ambient-embers', 'ambient-glows', 'ambient-smoke', 'ambient-sparks', 'ambient-tracers', 'armor-dust', 'armor-flashes', 'armor-tracers', 'boulder-glow', 'breach-glow', 'bursts', 'city-glows', 'city-plumes', 'clouds-high', 'clouds-low', 'contrails', 'far-flashes', 'far-hills', 'far-tracers', 'friend-glow', 'friend-scorches', 'friend-smoke', 'lightning', 'line-flashes', 'line-tracers', 'mote-embers', 'navy-flashes', 'raid-glow', 'raid-smoke', 'rocket-glow', 'seam', 'searchlight-beam', 'sky', 'soldier-flashes', 'strike-flare', 'strike-glow', 'strike-smoke', 'sun-disc', 'sun-halo', 'tracers', 'weapon-glow', 'weapon-smoke', 'wheel-lamps']);
    });

    test('nobody stands idle beside the gun: the two gray-box figures are gone from the airfield', () => {
        expect(built.scene.getObjectByName('people')).toBeUndefined();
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

    test('EVERY VERTEX OF THE FLAT BAND CARRIES NOTHING BUT "THE FOG\'S COLOR": no rise at all, as high as a titan can reach', () => {
        const position = built.sky.geometry.getAttribute('position');
        const color = built.sky.geometry.getAttribute('color');
        let low = 0;
        let high = 0;
        let between = 0;
        for (let i = 0; i < position.count; i++) {
            const elevation = Math.asin(Math.max(-1, Math.min(1, position.getY(i) / CONFIG.sky.radius))) / DEG;
            const rise = color.getX(i);
            expect(color.getZ(i)).toBe(rise);
            expect(rise).toBeCloseTo(skyRise(elevation, CONFIG.sky), 5);
            // Green is a clear day's (a won run's ending): blue from lower.
            expect(color.getY(i)).toBeCloseTo(skyRise(elevation, CONFIG.sky.clear), 5);
            expect(color.getY(i)).toBeGreaterThanOrEqual(rise);
            if (elevation <= CONFIG.sky.flatTo) {
                low += 1;
                expect(rise).toBe(0);
            } else if (elevation >= CONFIG.sky.zenithAt) {
                high += 1;
                expect(rise).toBe(1);
            } else {
                between += 1;
                // (Kept as 32-bit floats, so the very top of the gradient
                // may round to the whole of it.)
                expect(rise).toBeGreaterThan(0);
                expect(rise).toBeLessThanOrEqual(1);
            }
        }
        expect(low).toBeGreaterThan(position.count / 2);
        expect(high).toBeGreaterThan(0);
        expect(between).toBeGreaterThan(0);
        expect(built.sky.material.vertexColors).toBe(true);
        // The apex's head at the moment it has emerged is under the band's top.
        const apex = buildOf('apex', CONFIG.titans);
        expect(Math.atan2(apex.height - CONFIG.seat.eyeHeight, CONFIG.stages.emerged) / DEG).toBeLessThan(CONFIG.sky.flatTo);
    });

    test('THE SHADER MIXES FROM THE FOG\'S COLOR TO THE ZENITH\'S BY THAT RISE, and the line of three\'s it replaces is still there', () => {
        expect(THREE.ShaderLib.basic.fragmentShader).toContain('#include <color_fragment>');
        expect(THREE.ShaderLib.basic.fragmentShader).toContain('#include <common>');
        const shader = {
            vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader, uniforms: {}
        };
        built.sky.material.onBeforeCompile(shader);
        expect(shader.fragmentShader).toContain('diffuseColor.rgb = mix( uSkyLow, uSkyHigh, mix( vColor.r, vColor.g, uSkyClear ) );');
        expect(shader.fragmentShader).not.toContain('#include <color_fragment>');
        expect(shader.fragmentShader).toContain('uniform vec3 uSkyLow;\nuniform vec3 uSkyHigh;\nuniform float uSkyClear;');
        // The very uniforms the stage writes the look into.
        expect(shader.uniforms.uSkyLow).toBe(built.skyLook.uSkyLow);
        expect(shader.uniforms.uSkyHigh).toBe(built.skyLook.uSkyHigh);
        expect(shader.uniforms.uSkyClear).toBe(built.skyLook.uSkyClear);
        // The storm's gradient, but at a won run's clear day.
        expect(built.skyLook.uSkyClear.value).toBe(0);
        // The fog's color goes through the output encode once and three's
        // own fog color goes through none, so the two are held as what is
        // seen on the screen.
        expect(built.skyLook.uSkyLow.value.getHex(THREE.SRGBColorSpace)).toBe(CONFIG.fog.color);
        expect(built.skyLook.uSkyHigh.value.getHex(THREE.SRGBColorSpace)).toBe(CONFIG.sky.zenith);
    });
});

describe('THE LOOK CHANGES, AND THE FOG, THE SKY AND THE BACKGROUND CHANGE TOGETHER', () => {
    const seen = (color) => color.getHex(THREE.SRGBColorSpace);
    const hexOf = (c) => (Math.round(c[0] * 255) << 16) | (Math.round(c[1] * 255) << 8) | Math.round(c[2] * 255);
    afterAll(() => { built.setFog(true); built.setLook(lookAt(0, CONFIG)); });

    test('WITH NO STORM THE STAGE IS AS T0 BUILT IT: the config\'s fog, sky, sun and fill, to the last digit', () => {
        built.setLook(lookAt(0, CONFIG));
        expect(seen(built.fog.color)).toBe(CONFIG.fog.color);
        expect(seen(built.scene.background)).toBe(CONFIG.fog.color);
        expect(built.fog.near).toBe(CONFIG.fog.near);
        expect(built.fog.far).toBe(CONFIG.fog.far);
        expect(seen(built.sun.color)).toBe(CONFIG.light.sun.color);
        expect(built.sun.intensity).toBe(CONFIG.light.sun.intensity);
        expect(seen(built.fill.color)).toBe(CONFIG.light.sky.color);
        expect(seen(built.fill.groundColor)).toBe(CONFIG.light.sky.ground);
        expect(built.fill.intensity).toBe(CONFIG.light.sky.intensity);
        // Exactly the colors three makes of the config's own numbers.
        const fog = new THREE.Color(CONFIG.fog.color);
        expect(built.fog.color.r).toBe(fog.r);
        expect(built.fog.color.g).toBe(fog.g);
        expect(built.fog.color.b).toBe(fog.b);
        const sun = new THREE.Color(CONFIG.light.sun.color);
        expect(built.sun.color.b).toBe(sun.b);
    });

    test('A WON RUN\'S CLEAR DAY TURNS THE DOME TO ITS OWN GRADIENT by as much as the day has come, and the storm\'s look turns it back (TASKS T9b)', () => {
        built.setLook(lookAt(0, CONFIG, 0.6));
        expect(built.skyLook.uSkyClear.value).toBe(0.6);
        expect(seen(built.skyLook.uSkyHigh.value)).toBe(hexOf(lookAt(0, CONFIG, 0.6).zenith));
        built.setLook(lookAt(0, CONFIG, 1));
        expect(built.skyLook.uSkyClear.value).toBe(1);
        built.setLook(lookAt(0.5, CONFIG));
        expect(built.skyLook.uSkyClear.value).toBe(0);
    });

    test('AT FIVE POINTS OF THE STORM the fog, the background and the dome\'s flat band are one color, and the fog reaches no further', () => {
        const colors = [];
        for (const at of [0, 0.25, 0.5, 0.75, 1]) {
            const look = lookAt(at, CONFIG);
            built.setLook(look);
            const fog = seen(built.fog.color);
            expect(fog).toBe(hexOf(look.fog));
            expect(seen(built.scene.background)).toBe(fog);
            expect(seen(built.skyLook.uSkyLow.value)).toBe(fog);
            // Not three numbers that happen to agree: the same three.
            for (const channel of ['r', 'g', 'b']) {
                expect(built.scene.background[channel]).toBe(built.fog.color[channel]);
                expect(built.skyLook.uSkyLow.value[channel]).toBe(built.fog.color[channel]);
            }
            expect(seen(built.skyLook.uSkyHigh.value)).toBe(hexOf(look.zenith));
            expect(built.fog.near).toBe(CONFIG.fog.near);
            expect(built.fog.far).toBe(CONFIG.fog.far);
            expect(built.sun.intensity).toBeCloseTo(look.sun.intensity, 12);
            expect(built.fill.intensity).toBeCloseTo(look.fill.intensity, 12);
            expect(seen(built.sun.color)).toBe(hexOf(look.sun.color));
            expect(seen(built.fill.color)).toBe(hexOf(look.fill.color));
            expect(seen(built.fill.groundColor)).toBe(hexOf(look.fill.ground));
            colors.push(fog);
        }
        // It really does change: five different fogs, ending on the storm's.
        expect(new Set(colors).size).toBe(5);
        expect(colors[0]).toBe(CONFIG.fog.color);
        expect(colors[4]).toBe(CONFIG.weather.storm.fog);
    });

    test('IN A FLASH they are still one color, brighter, and the fog reaches out to show what stands in it', () => {
        const storm = lookAt(1, CONFIG);
        for (const level of [0.2, 0.6, 1]) {
            const look = flashed(storm, level, CONFIG.weather);
            built.setLook(look);
            const fog = seen(built.fog.color);
            expect(seen(built.scene.background)).toBe(fog);
            expect(seen(built.skyLook.uSkyLow.value)).toBe(fog);
            expect(built.fog.color.r).toBeGreaterThan(new THREE.Color(CONFIG.weather.storm.fog).r);
            expect(built.fog.far).toBe(look.far);
            expect(built.fog.far).toBeGreaterThan(CONFIG.fog.far);
            expect(built.fog.near).toBe(CONFIG.fog.near);
        }
        expect(built.fog.far).toBe(CONFIG.weather.flash.reveal);
        // The flash dies, and the fog is back where every measurement has it.
        built.setLook(flashed(storm, 0, CONFIG.weather));
        expect(built.fog.far).toBe(CONFIG.fog.far);
        expect(seen(built.fog.color)).toBe(CONFIG.weather.storm.fog);
    });

    test('the fog can still be pushed away for the layout capture, whatever the look, and comes back to the look\'s own distances', () => {
        built.setLook(lookAt(0.5, CONFIG));
        built.setFog(false);
        expect(built.fog.near).toBeGreaterThan(CONFIG.lens.far);
        expect(built.fog.far).toBeGreaterThan(built.fog.near);
        // A look set while it is off does not bring it back.
        built.setLook(flashed(lookAt(1, CONFIG), 1, CONFIG.weather));
        expect(built.fog.near).toBeGreaterThan(CONFIG.lens.far);
        built.setFog(true);
        expect(built.fog.near).toBe(CONFIG.fog.near);
        expect(built.fog.far).toBe(CONFIG.weather.flash.reveal);
    });
});

describe('light that shows through the fog', () => {
    test('NO GLOW STANDS NEARER THAN THE FOG\'S FAR DISTANCE, so a titan is never a dark shape against the fires before the fog would have shown it', () => {
        const matrix = new THREE.Matrix4();
        const at = new THREE.Vector3();
        const glows = built.scene.getObjectByName('city-glows');
        expect(glows.count).toBe(glowSpots(CONFIG.city.glow).length);
        for (let i = 0; i < glows.count; i++) {
            glows.getMatrixAt(i, matrix);
            at.setFromMatrixPosition(matrix);
            const range = Math.hypot(at.x, at.z);
            expect(range).toBeGreaterThan(CONFIG.fog.far);
            expect(range).toBeGreaterThan(CONFIG.stages.silhouette);
            // And in front of where a titan is released, so one setting
            // out is behind them and cannot be a hole in them.
            expect(range).toBeLessThan(CONFIG.stages.release);
        }
        // They read the depth, so a titan that HAS walked out covers them.
        expect(glows.material.depthTest).toBe(true);
    });

    test('the wheel is inside the fog\'s reach, where its rim takes the fog and its lamps do not', () => {
        expect(wheelSite(CONFIG).range).toBeLessThan(CONFIG.fog.far);
        expect(built.scene.getObjectByName('wheel-rim').material.fog).toBe(true);
        expect(built.scene.getObjectByName('wheel-lamps').material.fog).toBe(false);
    });

    test('the city takes the fog, and is not drawn until something shows it', () => {
        expect(city.city.material.fog).toBe(true);
        expect(city.city.visible).toBe(false);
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

describe('where the seat is', () => {
    const W = CONFIG.world;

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

describe('AS IT SHIPS, THE FOG IS OFF (Steve, 2026-11-24)', () => {
    let open;
    let view;
    beforeAll(() => {
        open = buildScene(SHIPPED, { aspect: 16 / 9 });
        view = createCityView(open.scene, SHIPPED);
        open.scene.updateMatrixWorld(true);
    });
    const seen = (color) => color.getHex(THREE.SRGBColorSpace);

    test('the scene\'s fog is pushed out past everything the lens can reach, from the first frame', () => {
        expect(SHIPPED.fog.on).toBe(false);
        expect(open.fog.near).toBeGreaterThan(SHIPPED.lens.far);
        expect(open.fog.far).toBeGreaterThan(open.fog.near);
    });

    test('A LOOK DOES NOT BRING IT BACK: the storm changes the sky and the light, and a flash too, and there is still no fog', () => {
        for (const look of [lookAt(0, SHIPPED), lookAt(1, SHIPPED), flashed(lookAt(1, SHIPPED), 1, SHIPPED.weather)]) {
            open.setLook(look);
            expect(open.fog.near).toBeGreaterThan(SHIPPED.lens.far);
            // The sky's low band and what is behind it are still one color.
            expect(seen(open.scene.background)).toBe(seen(open.skyLook.uSkyLow.value));
        }
        open.setLook(lookAt(1, SHIPPED));
        expect(seen(open.scene.background)).toBe(SHIPPED.weather.storm.fog);
        expect(open.sun.intensity).toBeCloseTo(SHIPPED.weather.storm.sun.intensity, 12);
        // It can still be asked for, as `?fog=on` does.
        open.setFog(true);
        expect(open.fog.near).toBe(SHIPPED.fog.near);
        expect(open.fog.far).toBe(SHIPPED.fog.far);
        open.setFog(false);
        open.setLook(lookAt(0, SHIPPED));
    });

    test('THE FIRES ARE ON THE BURNING TOWERS, not hung in the air where a fog\'s edge would have been', () => {
        const spots = fireSpots(SHIPPED);
        const burning = ruined(SHIPPED).filter((t) => t.burning);
        expect(view.glows.count).toBe(spots.length);
        expect(spots.length).toBe(SHIPPED.city.glow.count);
        expect(spots).toEqual(fireSpots(SHIPPED));
        const matrix = new THREE.Matrix4();
        const at = new THREE.Vector3();
        spots.forEach((spot, i) => {
            view.glows.getMatrixAt(i, matrix);
            at.setFromMatrixPosition(matrix);
            // At the top of a tower that burns.
            const tower = burning.find((t) => Math.abs(t.x - at.x) < 0.5 && Math.abs(t.z - at.z) < 0.5);
            expect(tower).toBeDefined();
            expect(at.y).toBeCloseTo(tower.base + tower.stands, 3);
            expect(Math.hypot(at.x, at.z)).toBeGreaterThan(SHIPPED.world.spit.shore);
            expect(spot.width).toBeGreaterThan(Math.max(tower.w, tower.d));
        });
        // Spread across the skyline, left and right.
        const bearings = spots.map((s) => s.bearing);
        expect(Math.min(...bearings)).toBeLessThan(-0.3);
        expect(Math.max(...bearings)).toBeGreaterThan(0.3);
        for (let i = 1; i < bearings.length; i++) expect(bearings[i]).toBeGreaterThanOrEqual(bearings[i - 1]);
        // No two on one tower.
        expect(new Set(spots.map((s) => `${s.range.toFixed(2)}:${s.bearing.toFixed(5)}`)).size).toBe(spots.length);
    });

    test('the wheel\'s lamps are as bright as they are, with no fog to dim them to their floor', () => {
        const lamp = new THREE.Color(SHIPPED.city.wheel.lamp.color);
        expect(view.lamps.material.color.r).toBeCloseTo(lamp.r, 9);
        expect(view.lamps.material.color.b).toBeCloseTo(lamp.b, 9);
    });
});
