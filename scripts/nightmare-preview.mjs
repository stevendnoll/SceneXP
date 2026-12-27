// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * nightmare-preview.mjs - The Tree Line's walk, drawn for checking by eye
 * without a browser (the "a preview renderer beats guessing" lesson). Run it
 * after changing the figures, the cabin, the lights, the fog or the lens,
 * before anyone sees it in a browser.
 *
 *   npm run build && node --experimental-vm-modules scripts/nightmare-preview.mjs
 *
 * Name a sheet to draw only that one: `... nightmare-preview.mjs trailcam`.
 * Writes to specs/nightmare/previews/ (git-ignored):
 *
 *   walk.png       the walk, a moment at a time: the cabin inside and out,
 *                  each of the three far off, near and caught, what the
 *                  lanterns show, two at once, the weather, and the end of
 *                  it. MOMENT=2,4 draws only those (from 0, in the order of
 *                  `MOMENTS`), SET=caught one of the sets in `ENDS`
 *   trailcam.png   the visitor's last seconds from outside (trailcam.js):
 *                  caught by each of the three. WALKS=her,smile picks
 *
 * SHEET= names the file, TALL= is a cell's height in pixels, COLUMNS_= how many
 * go across, PHONE=1 has the figures a phone is given, and SHAPE=tall is a phone
 * held upright.
 *
 * EVERYTHING IS BUILT AS THE PAGE BUILDS IT: stage.js's own scene and lights and
 * the real views. The rasterizer is then handed the lights it finds in that
 * scene (`lightsOf`), so a still is lit by the numbers the page is lit by. What
 * it cannot show: the fire's shimmer, a turning beam, soft shadow edges, and
 * the dome's own gradient (drawn here as the background).
 */

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadRealThree } from '../tests/helpers/real-three.mjs';
import { render, png, place } from './preview-raster.mjs';

const THREE = await loadRealThree();
globalThis.THREE = THREE;
const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const W = await import('../www/nightmare/js/woods.js');
const K = await import('../www/nightmare/js/walk.js');
const { beamOnto } = await import('../www/nightmare/js/light.js');
const { fogBetween, fogShade, eyesAt } = await import('../www/nightmare/js/fog.js');
const { openSky, throughDoor } = await import('../www/nightmare/js/cabin.js');
const { buildScene, aimCamera, fovFor, zoomedFov } = await import('../www/nightmare/js/stage.js');
const { createWoodsView } = await import('../www/nightmare/js/woodsview.js');
const { createFireView } = await import('../www/nightmare/js/fireview.js');
const { createCabinView } = await import('../www/nightmare/js/cabinview.js');
const { createWalkView } = await import('../www/nightmare/js/walkview.js');

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OUT = path.join(ROOT, 'specs', 'nightmare', 'previews');
const WIDE = 16 / 9;
const TALL = 9 / 19.5;

/** A light, as a picture has it. */
const toSrgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

const asked = process.argv.slice(2);
const want = (name) => !asked.length || asked.includes(name);

/** The lights in the scene, as the rasterizer takes them. */
function lightsOf(built) {
    built.scene.updateMatrixWorld(true);
    const strength = (light) => [light.color.r * light.intensity, light.color.g * light.intensity, light.color.b * light.intensity];
    const lights = [];
    const { torch, fire, nightEye, flash } = built;
    if (torch.intensity > 0) {
        const at = torch.getWorldPosition(new THREE.Vector3());
        const toward = torch.target.getWorldPosition(new THREE.Vector3()).sub(at).normalize();
        lights.push({
            type: 'spot', position: at.toArray(), direction: toward.toArray(), color: strength(torch),
            cutoff: torch.distance, decay: torch.decay, coneCos: Math.cos(torch.angle),
            penumbraCos: Math.cos(torch.angle * (1 - torch.penumbra)), shadow: torch.castShadow, near: C.torch.shadow.near, through: 1 - torch.shadow.intensity
        });
    }
    for (const point of [fire, nightEye, ...built.lamps]) {
        if (point.intensity <= 0) continue;
        lights.push({ type: 'point', position: point.getWorldPosition(new THREE.Vector3()).toArray(), color: strength(point), cutoff: point.distance, decay: point.decay });
    }
    if (flash.intensity > 0) {
        lights.push({ type: 'sun', direction: flash.position.clone().normalize().toArray(), color: strength(flash) });
    }
    return lights;
}

/** The night's fill, as the rasterizer takes it. */
function ambientOf(built) {
    const k = built.fill.intensity;
    return {
        sky: [built.fill.color.r * k, built.fill.color.g * k, built.fill.color.b * k],
        ground: [built.fill.groundColor.r * k, built.fill.groundColor.g * k, built.fill.groundColor.b * k]
    };
}

/** The fog, and what its light does (fog.js, cabin.js), as the
 *  rasterizer takes them: the same arithmetic the page's shaders are given. */
function foggy(built, camera, cabin) {
    const [ex, ey, ez] = camera.position.toArray();
    const eye = { x: ex, y: ey, z: ez };
    const { color } = built.fade;
    const tint = [color.r, color.g, color.b].map((v) => toSrgb(v) * 255);
    const ahead = camera.getWorldDirection(new THREE.Vector3());
    const shade = (x, y, z) => {
        const l = Math.hypot(x, y, z) || 1;
        const k = fogShade(y / l, (x * ahead.x + y * ahead.y + z * ahead.z) / l, built.fade.near);
        return tint.map((c) => c * k);
    };
    const ray = new THREE.Vector3();
    const mask = (rule) => ([x, y, z]) => rule({ x, y, z }, cabin);
    const lights = lightsOf(built);
    const [fx, , fz] = built.fire.position.toArray();
    for (const light of lights) {
        if (light.type === 'sun') light.mask = mask(openSky);
        else if (light.type === 'point' && Math.hypot(light.position[0] - fx, light.position[2] - fz) < 0.01) light.mask = mask(throughDoor);
    }
    return {
        bg: (x, y) => {
            ray.set(x * 2 - 1, 1 - y * 2, 0.5).unproject(camera).sub(camera.position);
            return shade(ray.x, ray.y, ray.z);
        },
        lights, ambient: ambientOf(built), instances: true,
        fade: { at: ([x, y, z]) => [fogBetween(eye, { x, y, z }, cabin), shade(x - ex, y - ey, z - ez)] }
    };
}

/** Lay cells out in a grid and write the sheet. */
async function writeSheet(name, cells, w, h, columns) {
    const rows = Math.ceil(cells.length / columns);
    const sheet = new Uint8Array(w * columns * h * rows * 3);
    cells.forEach((cell, i) => place(sheet, w * columns, cell, w, h, i % columns, Math.floor(i / columns)));
    const file = path.join(OUT, name);
    await writeFile(file, png(w * columns, h * rows, sheet));
    return file;
}

// ---- walk.png ----------------------------------------------------------------------

/** The walk, moment by moment, staged by its own rules. */
async function drawWalk() {
    const { CAUGHT, zoomOn } = await import('../www/nightmare/js/walkplay.js');
    const { createFingers } = await import('../www/nightmare/js/fingers.js');
    const { createWalkAir } = await import('../www/nightmare/js/walkair.js');
    const { createTreeCull } = await import('../www/nightmare/js/walktrees.js');
    const R = K.walkRules(C);
    // (`SHAPE=tall` is a phone held upright.)
    const shape = process.env.SHAPE === 'tall' ? TALL : WIDE;
    const built = buildScene(R, { aspect: shape });
    built.sky.visible = false;
    const woods = W.buildWoods(R.woods, R.camp);
    const woodsView = createWoodsView(built.scene, R, woods);
    const fire = createFireView(built.scene, R);
    const house = createCabinView(built.scene, R);
    const cull = createTreeCull(woodsView, R.night.fog);
    const view = createWalkView(built.scene, { mobile: Boolean(process.env.PHONE) });
    const fingers = createFingers(built.torch, K.WALK.hand);
    const air = createWalkAir(built.scene, R, K.WALK, { mobile: Boolean(process.env.PHONE) });
    const h = Number(process.env.TALL) || 420;
    const w = Math.round(h * shape);
    const spots = K.lanternSpots(woods, R);
    const way = (a, b) => Math.atan2(b.x - a.x, a.z - b.z);
    const step = (a, yaw, far) => ({ x: a.x + Math.sin(yaw) * far, z: a.z - Math.cos(yaw) * far });
    /** `from` lanterns lit, the visitor a `share` of the way on to the next,
     *  turned `turn` from it, and `who` standing: `[name, gap, off the view,
     *  look, more]`. */
    const moment = ({ from = 0, share = null, at = null, yaw = null, turn = 0, pitch = 0, who = [], progress = 0, lit = false, torch = true, caught = null, onto = 0, flare = 0, cover = 0, sky = {}, bolt = 0, tracks = false, trip = K.firstTrip(), door = 1, outside = false, cross = null, lunge = 0, eyes = null, clock = 2, closest = null }) => {
        const walk = K.createWalk(woods, R, { seed: 1, from, trip, ready: view.ready });
        const a = from ? spots[from - 1] : K.WALK.start;
        const b = walk.goal;
        if (at) Object.assign(walk.me, at);
        else if (share !== null) Object.assign(walk.me, { x: a.x + (b.x - a.x) * share, z: a.z + (b.z - a.z) * share });
        Object.assign(walk.me, { yaw: (yaw === null ? way(walk.me, b) : yaw) + turn, pitch });
        if (walk.lantern) Object.assign(walk.lantern, { progress, lit, level: lit ? 1 : 0, flare });
        let nearest = 99;
        walk.door = door;
        if (cross !== null) {
            // (Just as she would be, crossing.js.)
            view.ready('her');
            walk.legTime = 9;
            for (let i = 0; i < 900 && !(walk.cross && walk.cross.k >= cross); i++) K.stepWalk(walk, { yaw: walk.me.yaw, pitch }, { half: 0.8 }, 1 / 60);
            if (!walk.cross) console.log('she never crossed');
        }
        if (outside) for (const [name, [x, z]] of Object.entries(K.WALK.end.out)) {
            view.ready(name);
            K.stand(walk, walk.figures[name], { x, z }, 'watching');
            walk.figures[name].look = name === 'her' ? 1 : 0;
        }
        for (const [name, gap, off, look, more = {}] of who) {
            view.ready(name);
            K.stand(walk, walk.figures[name], step(walk.me, walk.me.yaw + off, gap), 'coming');
            Object.assign(walk.figures[name], { look }, more);
            if (Math.abs(off) < 0.28) nearest = Math.min(nearest, gap - (more.stoop || 0) * K.WALK.blind.leans - 0.15);
        }
        // The flashlight as it settles for what is in front of it.
        if (walk.lantern && share === null && at) nearest = Math.min(nearest, Math.hypot(walk.lantern.x - walk.me.x, walk.lantern.z - walk.me.z) - 0.15);
        walk.torch.on = torch;
        walk.torch.share = Math.max(K.WALK.dim.least, Math.min(1, (nearest / K.WALK.dim.far) ** K.WALK.dim.curve));
        const { smile } = walk.figures;
        smile.lit = lit || (K.isThere(smile) && K.isBeamed(walk, smile, K.WALK.smile.heed));
        // (In the middle of a stride, and not having just been put there.)
        for (const [name, , , , more = {}] of who) if (more.walked) {
            const { x, z } = walk.figures[name];
            Object.assign(view.figures[name], { swing: 1, was: { x, z, walked: more.walked - 0.01 } });
        }
        const lamps = view.show(walk, clock);
        let aim = { yaw: walk.me.yaw, pitch };
        const bowed = walk.figures.blind.stoop ? K.gapOf(walk, walk.figures.blind) - K.WALK.blind.leans * walk.figures.blind.stoop : 0;
        const up = onto || bowed ? beamOnto(onto || Math.max(0.5, bowed), R) : null;
        built.setSway(up && { x: up.x, y: up.y - pitch });
        let closer = 1;
        if (caught) {
            walk.by = caught;
            aim = view.confront(walk, CAUGHT.to);
            walk.torch.share = CAUGHT.dim;
            built.setSway(beamOnto(aim.range, R));
            closer = closest || zoomOn(w / h);
        }
        if (lunge) {
            const { end: E } = K.WALK;
            const range = Math.max(E.near, K.gapOf(walk, walk.figures.blind));
            aim = view.confront(walk, range, 'blind', lunge);
            walk.torch.share = 1 - (1 - E.dim) * lunge;
            built.setSway(beamOnto(aim.range, R));
            closer = 1 + (E.zoom - 1) * lunge;
        }
        Object.assign(walk.sky, sky, { flash: bolt }, typeof sky.wakes === 'function' ? { wakes: sky.wakes(walk) } : {});
        if (!tracks) walk.prints = null;
        // (The mist has to be told of her hand, as it is on the page: until
        // 2026-12-27 it was not, and was white under a hand that had shut.)
        walk.torch.cover = cover;
        air.update(walk, { eye: { x: walk.me.x, y: R.seat.eyeHeight, z: walk.me.z } });
        fire.group.visible = house.update({ x: walk.me.x, y: R.seat.eyeHeight, z: walk.me.z }, { open: walk.door });
        const beam = torch ? walk.torch.share * (1 - cover) : 0;
        built.setFog(eyes === null ? (torch ? Math.max(eyesAt(9), beam ** 0.6) : eyesAt(9)) : eyes, beam);
        built.setFlash(bolt, walk.me.yaw + 0.4 + R.flash.aside);
        built.setFire(K.WALK.fuel);
        fire.update(0, K.WALK.fuel, true);
        built.setTorch(torch, walk.torch.share * fingers.show(cover));
        built.setLamps(lamps);
        const camera = built.camera;
        camera.aspect = w / h;
        camera.fov = zoomedFov(fovFor(w / h, R.lens), closer);
        camera.updateProjectionMatrix();
        aimCamera(camera, aim.yaw, aim.pitch);
        camera.position.set(walk.me.x, R.seat.eyeHeight, walk.me.z);
        cull.update(walk.me, aim, camera);
        built.scene.updateMatrixWorld(true);
        return render(built.scene, camera, w, h, foggy(built, camera, house.cabin));
    };
    const reach = (i) => ({ at: step(spots[i], way(i ? spots[i - 1] : K.WALK.start, spots[i]), -1.4), from: i });
    const S = K.WALK.start;
    const E = K.WALK.end;
    // On the way home, `left` meters from the door.
    const back = way(R.home, spots[4]);
    const onWay = (left) => ({ at: step(R.home, back, left), from: 5, yaw: back + Math.PI });
    const inRoom = (yaw, more = {}) => ({ at: E.stands, from: 5, yaw, ...more });
    const MOMENTS = [
        // THE CABIN: 0 to 11.
        ['where it begins', {}],
        ['on the doorstep', { at: { x: 0, z: 0.4 } }],
        ['a few steps out', { at: { x: 0, z: -3 } }],
        ['looking back at it', { at: { x: 0, z: -4 }, yaw: Math.PI }],
        ['and from farther', { at: { x: 0, z: -9 }, yaw: Math.PI }],
        ['and from where it is only a light', { at: { x: 0.6, z: -16 }, yaw: Math.PI }],
        ['round the side of it', { at: { x: 5.6, z: -2.4 }, yaw: Math.PI + 0.75 }],
        ['the room, from the door', { at: { x: 0, z: 1.35 }, yaw: Math.PI, torch: false }],
        ['the bed', { at: { x: 0.7, z: 2 }, yaw: Math.PI + 0.75, torch: false }],
        ['the table', { at: { x: -0.9, z: 2.3 }, yaw: Math.PI - 1, torch: false }],
        ['the way they came in', { at: { x: 0, z: 3.9 }, yaw: 0, torch: false }],
        ['the coat', { at: { x: 0.9, z: 2.6 }, yaw: -Math.PI / 2 + 0.2 }],
        // THE FOG, and who is in it: 12 to 27.
        ['she goes by in front of the light', { cross: 0 }],
        ['a little before', { cross: -0.45 }],
        ['her, far off', { share: 0.4, turn: -0.3, who: [['her', 11, 0, 0]] }],
        ['her, nearer', { share: 0.4, turn: -0.3, who: [['her', 6.5, 0, 1]] }],
        ['her, near', { share: 0.7, turn: 2.9, who: [['her', 2, -0.08, 2]] }],
        ['the smile, far off', { from: 1, share: 0.3, who: [['smile', 11, 0.03, 0]] }],
        ['the smile, nearer', { from: 1, share: 0.4, who: [['smile', 4.5, 0, 0, { steps: 9, heat: 0.6 }]] }],
        ['the smile, with no light on it', { from: 1, share: 0.4, torch: false, eyes: 0.5, who: [['smile', 6, 0, 0, { steps: 9 }]] }],
        ['no eyes, far off', { from: 3, share: 0.35, turn: 0.5, who: [['blind', 9, 0, 0]] }],
        ['no eyes, listening', { from: 3, share: 0.45, turn: 0.4, who: [['blind', 1.3, 0.05, 1]] }],
        ['two at once', { from: 2, share: 0.5, turn: 0.25, who: [['smile', 6, -0.3, 0], ['her', 5, 0.12, 1]] }],
        ['a lantern, near', { ...reach(1) }],
        ['and lit', { ...reach(1), lit: true, who: [['smile', 3.6, 0.22, 0]] }],
        ['the lanterns behind', { from: 3, share: 0.35, turn: Math.PI }],
        ['no flashlight, at once', { from: 2, share: 0.4, torch: false, eyes: 0.1, who: [['her', 5, 0.1, 1]] }],
        ['no flashlight, a while after', { from: 2, share: 0.4, torch: false, eyes: 0.5, who: [['her', 5, 0.1, 1]] }],
        // THE WEATHER: 28 to 35.
        ['lightning, and nobody', { from: 4, share: 0.3, sky: { rain: 1, clock: 12.3 }, bolt: 1 }],
        ['lightning, and she is far off', { from: 4, share: 0.3, torch: false, who: [['her', K.WALK.storm.far[0], 0.07, 0]], sky: { rain: 1, clock: 12.3 }, bolt: 1 }],
        ['lightning, and she is close', { from: 4, share: 0.42, torch: false, who: [['her', K.WALK.storm.near[0], -0.07, 2]], sky: { rain: 1, clock: 12.3 }, bolt: 1 }],
        ['lightning, from the cabin', { bolt: 1, sky: { rain: 1, clock: 5 } }],
        ['rain', { from: 4, share: 0.3, sky: { rain: 1, clock: 12.3, gust: 0.7, blown: 9, leaves: 1 } }],
        ['mist', { from: 2, share: 0.3, sky: { mist: 1, clock: 40 } }],
        ['wind, and leaves', { from: 1, share: 0.3, sky: { gust: 0.9, blown: 7, leaves: 1 } }],
        ['bare feet, looking down', { from: 5, share: 0.02, pitch: -0.3, tracks: true }],
        // THE WAY HOME: 36 to 47.
        ['the door, from the fifth lantern', { ...onWay(28), torch: true }],
        ['the run', { ...onWay(18), torch: false, eyes: 0.4 }],
        ['nearer', { ...onWay(11), torch: false, eyes: 0.5 }],
        ['nearly', { ...onWay(5), torch: false, eyes: 0.5 }],
        ['the run, looking back', { ...onWay(9), turn: Math.PI, torch: false, eyes: 0.5, who: [['her', 2.6, 0.06, 2], ['smile', 3.2, 0.5, 1, { heat: 1 }], ['blind', 3, -0.45, 2, { mind: 'hunt' }]] }],
        ['in', inRoom(Math.PI, { torch: false, eyes: 0.5 })],
        ['two of them', inRoom(0, { outside: true })],
        ['the door shuts', inRoom(0, { outside: true, door: 0.45 })],
        ['and is shut', inRoom(0, { door: 0 })],
        ['and the third', inRoom(Math.PI, { door: 0, who: [['blind', Math.hypot(E.stands.x - E.back.x, E.stands.z - E.back.z), 0.04, 2]] })],
        ['half way', inRoom(Math.PI, { door: 0, who: [['blind', 1, 0.04, 2]], lunge: 0.55 })],
        ['its face', inRoom(Math.PI, { door: 0, who: [['blind', E.near, 0, 2]], lunge: 1 })],
        ['the fire, close', { at: { x: 0.75, z: 3.6 }, yaw: Math.PI + 0.55, pitch: -0.45, torch: false }]
    ];
    // THE FIRST TEN SECONDS (opening.js), and what is there for somebody who
    // left the page and came back: 48 to 54.
    const { x, z, yaw } = K.openingSpot(woods, R, spots[0]);
    MOMENTS.push(
        ['the light comes on', { at: { x, z }, yaw, who: [['her', K.WALK.opening.gap, 0, 0]] }],
        ['going by, in the dark', { at: { x, z }, yaw, torch: false, eyes: 0.4, who: [['her', 1.6, 0.35, 1]] }],
        ['behind them', { at: { x, z }, yaw, turn: Math.PI, onto: K.WALK.opening.behind, who: [['her', K.WALK.opening.behind, 0, 2]] }],
        ['she came round to them', { at: { x, z }, yaw, onto: K.WALK.opening.face, who: [['her', K.WALK.opening.face, 0, 2]] }],
        ['nobody there', { at: { x, z }, yaw }],
        ['back on the page', { from: 1, share: 0.4, pitch: -0.05, onto: K.WALK.away.gaps[0], who: [['her', K.WALK.away.gaps[0], 0, 2]] }],
        ['caught by the smile', { from: 1, share: 0.5, who: [['smile', 1, 0, 1]], caught: 'smile' }]
    );
    // Caught by each of them, as it ends, and which lantern is the next one,
    // from off to the side of the two: as dim as it goes, and as bright.
    const caughtBy = (name, closest = null) => ({ from: 1, share: 0.5, who: [[name, 1, 0, name === 'smile' ? 1 : 2]], caught: name, closest });
    const beside = (i, off, more) => {
        const [a, b] = [spots[i - 1], spots[i]];
        const [mid, across] = [{ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, way(a, b) + Math.PI / 2];
        const at = step(mid, across, off);
        return { from: i, at, yaw: way(at, mid), ...more };
    };
    const ENDS = { caught: ['her', 'smile', 'blind'].map((name) => [`caught by ${name}`, caughtBy(name)]), zooms: [1, 2, 2.6, 3.2].flatMap((zoom) => ['her', 'smile', 'blind'].map((name) => [`${name} x${zoom}`, caughtBy(name, zoom)])), tall: [...[9, 5.5].map((gap) => [`no eyes, ${gap} m off`, { from: 3, share: 0.35, turn: 0.5, who: [['blind', gap, 0, 0, { mind: 'hunt', known: true }]] }]), ...[[2.4, 0.75], [1.4, 1]].map(([gap, stoop]) => [`listening, ${gap} m off`, { from: 3, share: 0.45, turn: 0.4, who: [['blind', gap, 0.05, 1, { stoop, known: true }]] }]), ['and side on', { from: 3, share: 0.35, turn: 0.5, who: [['blind', 3.4, 0.02, 1, { stoop: 1, yaw: 1.2, known: true }]] }]],
        limp: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [`limping ${i}`, { from: 3, share: 0.35, turn: 0.5, who: [['blind', 3.6, 0.12, 0, { mind: 'hunt', known: true, yaw: -1.2, walked: 8 + i * 0.2 }]] }]),
        herlimp: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [`her, limping ${i}`, { from: 3, share: 0.35, turn: 0.5, who: [['her', 3.2, 0.12, 0, { yaw: -1.2, walked: 8.12 + i * 0.145 }]] }]),
        shuts: [1, 0.45, 0].map((door) => [`the door ${door}`, inRoom(0, { outside: door > 0, door })]),
        across: [-0.4, -0.2, 0, 0.2].map((cross) => [`crossing ${cross}`, { cross, trip: K.tripOf(5) }]),
        stutter: [...[0, 1, 2].map((i) => [`stutter ${i}`, { from: 1, share: 0.12, who: [['her', K.WALK.stutter.stands[i][0], K.WALK.stutter.aside[i][0], i]] }]), ['and nobody', { from: 1, share: 0.12 }]],
        next: [1, 2, 3].flatMap((i) => [2.48, 0.83].map((clock) => [`next after ${i}`, beside(i, Number(process.env.OFF) || 13, { clock })])) };

    // HER HAND OVER THE FLASHLIGHT (follow.js, fingers.js): 55 to 58.
    for (const cover of [0.12, 0.5, 0.84, 0.95]) MOMENTS.push([`her hand, ${cover} of the way`, { from: 2, share: 0.32, cover }]);
    // Where three of the drawn walks go from the first lantern (trip.js): 59 on.
    for (const seed of [2, 3, 8]) {
        const trip = K.tripOf(seed);
        MOMENTS.push([`way ${trip.way}, ${trip.hand > 0 ? 'right' : 'left'}`, { trip, from: 1, sky: { mist: 0.75, clock: 8 } }]);
    }
    if (process.env.SET) MOMENTS.splice(0, MOMENTS.length, ...ENDS[process.env.SET]);
    const only = process.env.MOMENT ? process.env.MOMENT.split(',').map(Number) : MOMENTS.map((_, i) => i);
    const cells = only.map((i) => moment(MOMENTS[i][1]));
    const file = await writeSheet(process.env.SHEET || 'walk.png', cells, w, h, Math.min(Number(process.env.COLUMNS_) || 3, cells.length));
    console.log(`walk: ${only.map((i) => MOMENTS[i][0]).join(', ')} -> ${file}`);
}

// ---- trailcam.png ------------------------------------------------------------------

/** What the trail camera sees (trailcam.js): walks played by somebody who
 *  gets it wrong, taped, and the last seconds of each from outside. The
 *  color and the writing are the page's (reel.js), and are not in these. */
async function drawTrailcam() {
    const { createTape, ghostAt } = await import('../www/nightmare/js/tape.js');
    const { placeCam, chaseCam } = await import('../www/nightmare/js/trailcam.js');
    const { createBody, heldAt } = await import('../www/nightmare/js/bodyview.js');
    const R = K.walkRules(C);
    const built = buildScene(R, { aspect: 9 / 16 });
    built.sky.visible = false;
    const woods = W.buildWoods(R.woods, R.camp);
    createWoodsView(built.scene, R, woods);
    const fire = createFireView(built.scene, R);
    const house = createCabinView(built.scene, R);
    const view = createWalkView(built.scene, {});
    const body = createBody(built.scene);
    await body.ready();
    const h = Number(process.env.TALL) || 640;
    const w = Math.round(h * 9 / 16);
    const way = (a, b) => Math.atan2(b.x - a.x, a.z - b.z);
    /** Straight on to the next lantern from `from` lit, looking where they
     *  are going (or at whoever it is, with `stare`), until it is over. */
    const played = (from, seed, stare) => {
        const walk = K.createWalk(woods, R, { seed, from });
        const tape = createTape();
        let t = 0;
        for (; t < 90 && walk.phase === 'walking' && walk.leg === from; t += 1 / 30) {
            const it = stare && K.isThere(walk.figures[stare]) ? walk.figures[stare] : walk.goal;
            const yaw = way(walk.me, it);
            const goal = way(walk.me, walk.goal) - yaw;
            const near = Math.hypot(walk.goal.x - walk.me.x, walk.goal.z - walk.me.z) < 1.6;
            // (And nobody who is to be caught by her has their mind on the lantern.)
            K.stepWalk(walk, { yaw, pitch: 0 }, near ? { act: from > 0 } : { forward: Math.cos(goal), side: Math.sin(goal) }, 1 / 30);
            tape.roll(walk, t);
        }
        return { walk, tape, end: t };
    };
    const still = (strip, at, cam) => {
        const ghost = ghostAt(strip, at);
        for (const { who } of Object.values(ghost.figures)) view.ready(who);
        const lamps = view.show(ghost, 2, { eye: cam });
        body.show(ghost);
        built.carry({ ...heldAt(ghost.me), yaw: ghost.me.yaw, pitch: ghost.me.pitch });
        fire.group.visible = house.update(cam, { open: ghost.door, from: ghost.me });
        built.setFog(0.8, 0);
        built.setNightEye({ x: cam.x, y: cam.y + 0.15, z: cam.z, reach: Number(process.env.REACH) || cam.reach });
        built.setFire(K.WALK.fuel);
        fire.update(0, K.WALK.fuel, true);
        built.setTorch(ghost.torch.on, ghost.torch.share);
        built.setLamps(lamps);
        const camera = built.camera;
        camera.aspect = w / h;
        camera.fov = cam.fov;
        camera.updateProjectionMatrix();
        aimCamera(camera, cam.yaw, cam.pitch);
        camera.position.set(cam.x, cam.y, cam.z);
        built.scene.updateMatrixWorld(true);
        return render(built.scene, camera, w, h, foggy(built, camera, house.cabin));
    };
    const cells = [];
    const only = (process.env.WALKS || 'her,smile,blind').split(',');
    for (const [from, stare, who] of [[0, null, 'her'], [1, 'smile', 'smile'], [3, null, 'blind']].filter((one) => only.includes(one[2]))) {
        // (The first seed that ends the way it is wanted to.)
        let one = null;
        for (let seed = 1; seed < 40 && (!one || one.walk.by !== who); seed++) one = played(from, seed, stare);
        const { walk, tape, end } = one;
        const strip = tape.cut(end - 4.6, end);
        const cam = placeCam(strip, { from: end - 4.3, to: end - 0.25 });
        console.log(`leg ${from + 1}: ${walk.phase} by ${walk.by} at ${end.toFixed(1)} s`, cam && { worth: cam.worth.toFixed(2), fov: cam.fov.toFixed(0), far: Math.hypot(cam.x - walk.me.x, cam.z - walk.me.z).toFixed(1) });
        for (const back of [3.6, 1.8, 0.3]) cells.push(still(strip, end - back, cam || chaseCam(ghostAt(strip, end - back))));
    }
    const file = await writeSheet(process.env.SHEET || 'trailcam.png', cells, w, h, 3);
    console.log(`trailcam -> ${file}`);
}

// ---- Run -------------------------------------------------------------------------

await mkdir(OUT, { recursive: true });
if (want('walk')) await drawWalk();
if (want('trailcam')) await drawTrailcam();
