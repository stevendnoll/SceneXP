// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * nightmare-preview.mjs - the campfire's look, drawn for checking by eye
 * without a browser (the "a preview renderer beats guessing" lesson). Run it
 * after changing the figure, the lights, the woods or the lens, before
 * anyone sees it in a browser.
 *
 *   npm run build && node --experimental-vm-modules scripts/nightmare-preview.mjs
 *
 * Name sheets to draw only those: `... nightmare-preview.mjs figure proof`.
 * Writes to specs/nightmare/previews/ (git-ignored):
 *
 *   figure.png       the carved figure alone in every pose, from in front
 *                    and from three quarters, then beside a person and the
 *                    runner-up (a pale mannequin from the shared rig), all
 *                    in plain daylight so the cut can be judged
 *   proof-wide.png   the look proof's frames (PRD 18) from the seat, on a
 *   proof-tall.png   wide screen and on a phone held upright: at 30 m in
 *                    the beam, at the fire's edge, at 3 m with the
 *                    flashlight on it and with it off, at arm's length,
 *                    the ring under a flare, a flash of lightning, and the
 *                    camp with nobody in it
 *   camp.png         the seat's view at home with the fire full and low,
 *                    looking down at the fire, and looking behind
 *   night.png        three frames with the night's fill and fade, and the
 *                    same three with pure black beyond the lights
 *   air.png          the dust and the moths (TASKS N1): down the beam at
 *                    home, the beam swung a quarter turn, across the fire,
 *                    and up into the branches
 *   play.png         what a visitor can do about them, and the endings
 *                    (2026-12-13): dusk with nobody out there, ahead
 *                    and behind, a small one beside a tall one, one that
 *                    has given up seen from behind, a burning stick's
 *                    pool with one of them stopped at its edge, the hand
 *                    with the log half way out and over the fire, the
 *                    glimpse at the loss, and the morning
 *   knock.png        a knock drawing the fire down (TASKS N7)
 *   dress.png        the camp dressed (TASKS N8): home, the fire and the
 *                    kettle close, the pack, the woodpile by flashlight,
 *                    the tent, the seat, a log landing, and the fire out
 *   eyes.png         eyes where the firelight gives out, the same with none,
 *                    a lower fire, eyes just outside the circle of the beam,
 *                    and one of them looking round a trunk, lit and not
 *   nearer.png       the nearer it has come, the worse it is to find
 *                    (2026-12-19): one of them under the flashlight from
 *                    24 m in to 3.4 m, in a pose it takes at each
 *   hand.png         the arm that puts the log on (2026-12-19), as far out
 *   hand-tall.png    as the hold has it, from the view a visitor feeding
 *                    the fire has, looking lower, and by a low and a full
 *                    fire; and on a phone held upright
 *   arm.png          the visitor's own arm (2026-12-23): the same reach
 *                    dressed as eight avatars would have it, each on the
 *                    hand it leads with, beside the scene's own
 *   close.png        close, it comes down to the visitor (2026-12-23): the
 *   found.png        how one is found on its way in (2026-12-23): its back,
 *                    its head come round, a stride, half way down,
 *                    pointing, on all fours, and one up a tree
 *   makes.png        every carving there is, at 6.6 m and at 3 m
 *   close-tall.png   view LEVEL and one of them at 6 m in to 2.4 m, as it
 *                    is at each, every kind of them; and upright
 *   woods.png        how deep the woods look (2026-12-19): the tree line at
 *   woods-tall.png   dusk ahead, to the left, behind and looking up, with
 *                    dusk half gone, at night, in lightning and in the
 *                    morning; and on a phone held upright
 *   horizon.png      the landscape round the camp (2026-12-22): the first
 *   horizon-tall.png picture of a night at dusk and once it is dark, the
 *                    moon, the sky to the left, the clouds overhead,
 *                    the same view with the storm's cloud closed, in
 *                    lightning and in the morning, the undergrowth in the
 *                    flashlight and by day, and the dead leaves in the
 *                    flashlight, zoomed; and on a phone held upright
 *   tallest.png      the tallest one (2026-12-19): beside a tall one and a
 *                    small one, coming nearer, and the glimpse at the loss
 *                    as a small one, a tall one and the tallest get it
 *   storm.png        the weather and the flare (TASKS N5): the stars at
 *                    home, the cloud half over them, a gust (the flames
 *                    laid over, the circle drawn in, the leaves up), the
 *                    rain in the beam and round the fire, the rain with
 *                    the flashlight off, a flare over a ring of them, the
 *                    flare itself overhead, and a stroke of lightning as
 *                    it is drawn and as a visitor who asks for less motion
 *                    has it
 *   fright.png       the fright (2026-12-20): how big one is at the fire's
 *                    edge now, one caught running, one at the end of its
 *                    run from the view a visitor turns round with, the
 *                    three frames of the face for a tall one, and the last
 *                    of them for the tallest and for a small one
 *   faces.png        the last of the face's frames for each of the carvings
 *   faces-tall.png   (2026-12-24), as the page fits the picture to the face
 *                    it has; and on a phone held upright, where the top row
 *                    is the frame's own zoom and the bottom row the fitted
 *                    one (the one whose head hangs was off both sides)
 *   stranger-1.png   three nearly human figures to choose between
 *   stranger-2.png   (2026-12-24, stranger.js, `?figure=`): each far off,
 *   stranger-3.png   close, and face to face. `KIND=2` draws only that one
 *   trailcam.png     the visitor's last seconds from outside (2026-12-24,
 *                    trailcam.js): caught by each of the three
 *   walk.png         the walk (2026-12-24, walk.js), a moment at a
 *                    time: each of the three far off, near and caught, what
 *                    the lanterns show, two at once, and the end of it.
 *                    MOMENT=2,4 draws only those (from 0; 20 to 33 are the
 *                    opening and the page come back to, 53 to 58 a breath
 *                    with nobody there and what is in front of them when
 *                    they turn back, 59 to 61 where three of the drawn
 *                    walks begin, 62 to 67 who is there already as one
 *                    does, and a while after), SHEET= names the
 *                    file, PHONE=1 has the figures a phone is given,
 *                    and SHAPE=tall is a phone held upright
 *   burn.png         what a visitor does about them now (2026-12-20,
 *                    evening): one of them inside the flashlight's reach
 *                    in the beam as it is and as a hold draws it in, on
 *                    fire where it stands and nearly gone, two of them
 *                    side by side in the wide beam and with it drawn in
 *                    onto one, a pack of small ones, and one that has
 *                    hold of the visitor as a struggle shows it: as it
 *                    takes hold, half way with nothing done, the nearest
 *                    a winning visitor sees it, and the last of a losing
 *   share-wide.png   the night handed on (2026-12-21): the share's picture
 *   share-tall.png   as it is framed for a night that was lost and for a
 *                    morning, for each size of them, with the shade its
 *                    words sit on and a bar where each line goes; the
 *                    bats at dusk and in the flashlight; and a morning
 *                    with the sun up and them burning. And the pictures
 *                    again as a phone held upright makes them
 *   map.png          the place from above: every trunk, the tent, the
 *                    fire's full circle, the clearing, how far the beam
 *                    holds, and the band the figures start in
 *   full/            (only when asked: `full`) each proof frame on its own
 *                    at full size, wide and tall. `FULL=thirty,flash` draws
 *                    only those, and `FULL_SHAPE=wide` only that shape
 *
 * EVERYTHING IS BUILT AS THE PAGE BUILDS IT: stage.js's own scene and
 * lights, the real views, the frames staged by qa.js. The rasterizer is
 * then handed the lights it finds in that scene (`lightsOf`), so a still is
 * lit by the numbers the page is lit by. What it cannot show: the fire's
 * shimmer, a turning beam, soft shadow edges, and the dome's own gradient
 * (drawn here as the background).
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
const LT = await import('../www/nightmare/js/light.js');
const { fogBetween, fogShade } = await import('../www/nightmare/js/fog.js');
const { openSky, throughDoor } = await import('../www/nightmare/js/cabin.js');
const { buildScene, aimCamera, fovFor, skyRise, zoomedFov } = await import('../www/nightmare/js/stage.js');
const { createWoodsView } = await import('../www/nightmare/js/woodsview.js');
const { createWatcherView, figureGeometry, figureMaterial } = await import('../www/nightmare/js/watcherview.js');
const { createFireView } = await import('../www/nightmare/js/fireview.js');
const { createCampView } = await import('../www/nightmare/js/campview.js');
const { createEmberView } = await import('../www/nightmare/js/emberview.js');
const { createAirView } = await import('../www/nightmare/js/airview.js');
const { poseOf, POSES } = await import('../www/nightmare/js/carving.js');
const { stageProof, clearTurn, NO_QA } = await import('../www/nightmare/js/qa.js');
const { createPerson } = await import('../www/shared/js/people-1.0.0.js');
const WX = await import('../www/nightmare/js/weather.js');
const { glimpseFrame, faceFrame, struggleFrame } = await import('../www/nightmare/js/finale.js');
const { burnAt } = await import('../www/nightmare/js/pyre.js');
const { createHandView } = await import('../www/nightmare/js/handview.js');
const { createBrandView } = await import('../www/nightmare/js/brandview.js');
const { createPyreView } = await import('../www/nightmare/js/pyreview.js');
const { layoutCard, cardWords, clearOf, frameClear, CARD_SHADE, CARD_INK } = await import('../www/nightmare/js/postcard.js');
const { batList, batAt } = await import('../www/nightmare/js/air.js');
const { createFlareView } = await import('../www/nightmare/js/flareview.js');
const { createStormView } = await import('../www/nightmare/js/stormview.js');
const { NIGHTMARE_LIGHTNING } = await import('../www/nightmare/js/config.js');

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OUT = path.join(ROOT, 'specs', 'nightmare', 'previews');
const DEG = Math.PI / 180;
const WIDE = 16 / 9;
const TALL = 9 / 19.5;

const asked = process.argv.slice(2);
const want = (name) => (asked.length ? asked.includes(name) : name !== 'full');

// ---- The world, as the page builds it ------------------------------------------

function buildWorld() {
    const built = buildScene(C, { aspect: WIDE });
    // The dome is colored by its vertices, which this rasterizer does not
    // read, so the sky is drawn as the background instead.
    built.sky.visible = false;
    const woods = W.buildWoods(C.woods, C.camp);
    const woodsView = createWoodsView(built.scene, C, woods);
    const watchers = createWatcherView(built.scene, C);
    const fire = createFireView(built.scene, C);
    const camp = createCampView(built.scene, C, woods);
    const embers = createEmberView(built.scene, C);
    const air = createAirView(built.scene, C, { woods });
    const hand = createHandView(built.scene, C);
    const sticks = createBrandView(built.scene, C);
    const pyre = createPyreView(built.scene, C);
    const flare = createFlareView(built.scene, C);
    const storm = createStormView(built.scene, built.camera, C, NIGHTMARE_LIGHTNING, { seed: 47 });
    // The channel's own material is a shader this rasterizer does not run,
    // so a plain pale one stands in for it.
    storm.bolt.material = new THREE.MeshBasicMaterial({ color: 0xe6ecff, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false, fog: false });
    return { built, woods, woodsView, watchers, fire, camp, embers, air, hand, sticks, pyre, flare, storm };
}

/** The lights in the scene, as the rasterizer takes them. */
function lightsOf(built) {
    built.scene.updateMatrixWorld(true);
    const strength = (light) => [light.color.r * light.intensity, light.color.g * light.intensity, light.color.b * light.intensity];
    const lights = [];
    const { torch, fire, flare, flash } = built;
    if (torch.intensity > 0) {
        const at = torch.getWorldPosition(new THREE.Vector3());
        const toward = torch.target.getWorldPosition(new THREE.Vector3()).sub(at).normalize();
        lights.push({
            type: 'spot', position: at.toArray(), direction: toward.toArray(), color: strength(torch),
            cutoff: torch.distance, decay: torch.decay, coneCos: Math.cos(torch.angle),
            penumbraCos: Math.cos(torch.angle * (1 - torch.penumbra)), shadow: torch.castShadow, near: C.torch.shadow.near, through: 1 - torch.shadow.intensity
        });
    }
    for (const point of [fire, flare, ...built.brands]) {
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

/** The walk's fog, and what its light does (fog.js, cabin.js), as the
 *  rasterizer takes them: the same arithmetic the page's shaders are given. */
function foggy(built, camera, cabin) {
    const [ex, ey, ez] = camera.position.toArray();
    const eye = { x: ex, y: ey, z: ez };
    const { color } = built.fade;
    const tint = [color.r, color.g, color.b].map((v) => LT.toSrgb(v) * 255);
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

/** The sky behind everything, for a camera: the dome's own gradient, and
 *  with `morning` of the day in it (stage.js `setMorning`). */
function skyOf(built, camera, morning = 0, gained = null) {
    const gain = gained === null ? built.sky.material.color.r : gained;
    const day = C.night.morning.sky;
    const mixTo = (night, to) => new THREE.Color(night).multiplyScalar(morning > 0 ? gain * (1 - morning) : 1)
        .add(new THREE.Color(to).multiplyScalar(morning));
    const low = mixTo(C.night.sky.horizon, day.horizon);
    const high = mixTo(C.night.sky.zenith, day.zenith);
    if (morning > 0) {
        const ray = new THREE.Vector3();
        const mixed = new THREE.Color();
        const srgb = (v) => Math.round(Math.min(1, LT.toSrgb(v)) * 255);
        return (x, y) => {
            ray.set(x * 2 - 1, 1 - y * 2, 0.5).unproject(camera).sub(camera.position).normalize();
            mixed.copy(low).lerp(high, skyRise(ray.y));
            return [srgb(mixed.r), srgb(mixed.g), srgb(mixed.b)];
        };
    }
    const ray = new THREE.Vector3();
    const mixed = new THREE.Color();
    const srgb = (v) => Math.round(LT.toSrgb(v) * 255);
    return (x, y) => {
        ray.set(x * 2 - 1, 1 - y * 2, 0.5).unproject(camera).sub(camera.position).normalize();
        mixed.copy(low).lerp(high, skyRise(ray.y)).multiplyScalar(gain);
        return [srgb(mixed.r), srgb(mixed.g), srgb(mixed.b)];
    };
}

/**
 * One frame from the seat, `w` by `h`: `staged` is qa.js stageProof's.
 * `fill` false is pure black beyond the lights.
 */
function shoot(world, staged, w, h, { fill = true } = {}) {
    const { built } = world;
    const camera = built.camera;
    camera.aspect = w / h;
    camera.fov = zoomedFov(fovFor(w / h, C.lens), staged.zoom || 1);
    camera.updateProjectionMatrix();
    aimCamera(camera, staged.yaw, staged.pitch);
    // The weather, if this frame has any: `gust` (0 to 1, in a full wind),
    // `cloud` and `rain`.
    const gust = staged.gust || 0;
    // And how far a knock has the fire down, `drawn`.
    const drawn = staged.drawn || 0;
    const dip = 1 - (1 - WX.dipOf(gust, 1, C.weather.gusts)) * (1 - drawn);
    built.setFire(staged.fuel, { dip });
    built.setCloud(staged.cloud || 0);
    // (`focus`: how far a hold has the beam drawn in, 0 to 1.)
    built.setTorch(staged.torch, staged.dim === undefined ? 1 : staged.dim, staged.focus || 0);
    // Where the hand has the beam, off the line of sight (the face).
    built.setSway(staged.sway || null);
    built.setFlare(staged.flare);
    built.setFill(fill);
    built.setDusk(staged.dusk || 0);
    built.setBrightness(staged.brightness === undefined ? C.night.brightness.start : staged.brightness);
    world.flare.update(staged.flare ? { age: C.flare.light + 1 } : null);
    // A stroke of the night's at its height, or a proof's plain flash.
    world.storm.reset();
    let level = staged.flash ? 1 : 0;
    if (staged.stroke) {
        world.storm.hold(C.lightning.attackSeconds, staged.stroke);
        level = world.storm.sync(0) * (staged.stroke.share || 1);
    }
    built.setFlash(level, staged.stroke ? world.storm.bearing() : C.flash.bearing);
    // What a visitor can do (2026-12-13): burning sticks, lit by the rule
    // and drawn where they lie, the hand as far out as `hand` says, and
    // the morning as far up as `morning` says.
    const sticks = staged.sticks || [];
    built.setBrands(LT.lightFrom({ brands: sticks.filter((stick) => stick.landed) }, C).brands);
    world.sticks.update(sticks, 0, { still: true });
    world.hand.reset();
    if (staged.hand) world.hand.update(0, { feed: staged.hand, fuel: staged.fuel });
    const dawnGain = C.night.brightness.start * C.night.dusk.sky;
    built.setMorning(staged.morning || 0);
    world.watchers.place(staged.figures);
    // Their eyes, by the rule's own light on them, as main.js has it.
    const lit = LT.lightFrom({
        yaw: staged.yaw, pitch: staged.pitch, torch: staged.torch, fuel: staged.fuel, dip, focus: staged.focus || 0,
        flare: staged.flare, sky: level * C.flash.level, brands: sticks.filter((stick) => stick.landed)
    }, C);
    world.watchers.glint(staged.shine === false || staged.dusk || staged.morning ? null : staged.figures.map((figure) => (
        LT.figureShineWith(figure, LT.figureLightWith(figure, lit, C, world.woods), lit, C, world.woods)
    )));
    // A log that came down `landed` seconds ago: the flames up, and sparks.
    world.embers.clear();
    const leapt = staged.landed !== undefined;
    if (leapt) {
        world.fire.land(0);
        world.embers.burst({ x: C.fire.at.x, y: C.fire.at.y, z: C.fire.at.z }, C.fire.embers.sparks.log);
    }
    world.fire.update(leapt ? staged.landed : 0, staged.fuel, { still: !leapt, gust, drawn });
    world.embers.update(5.2, leapt ? staged.landed : 0, { fuel: staged.fuel, gust, drawn });
    // The dust and the moths, a few seconds into their drift, lit by the
    // rule as the page lights them.
    world.air.update(3.7, {
        yaw: staged.yaw, pitch: staged.pitch, torch: staged.torch, fuel: staged.fuel, dip,
        flare: staged.flare, sky: level * C.flash.level
    }, { rain: staged.rain || 0, gust, delta: gust ? 1.3 : 0, bats: staged.bats || 0 });
    // A morning's fires (pyre.js): `burning` is `[{ flame, char, left }]`,
    // one for each figure, or nothing.
    world.watchers.burn(staged.burning || null);
    world.pyre.update(2.1, (staged.burning || []).map((burn, i) => ({ ...staged.figures[i], flame: burn ? burn.flame : 0 })));
    built.scene.updateMatrixWorld(true);
    return render(built.scene, camera, w, h, {
        bg: skyOf(built, camera, staged.morning || 0, staged.morning ? dawnGain : null),
        lights: lightsOf(built),
        ambient: ambientOf(built),
        fade: { near: built.fade.near, far: built.fade.far, eye: camera.position.toArray() },
        instances: true
    });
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

const frameOf = (world, name, overrides = NO_QA) => stageProof(
    name === 'home' ? C.qa.home : C.qa.proof.find((frame) => frame.name === name), world.woods, C, overrides
);

// ---- figure.png -----------------------------------------------------------------

async function drawFigure() {
    const F = C.figure;
    const CELL = { w: 250, h: 380 };
    const names = Object.keys(POSES);
    const cut = figureMaterial();
    const day = {
        bg: [62, 64, 70],
        lights: [{ type: 'sun', direction: [0.45, 0.72, 0.53], color: [2.3, 2.2, 2.1] }],
        ambient: { sky: [0.55, 0.58, 0.66], ground: [0.2, 0.19, 0.18] }
    };
    const ground = () => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(8, 0.1, 8), new THREE.MeshLambertMaterial({ color: 0x4a4a4a }));
        mesh.position.y = -0.05;
        return mesh;
    };
    const cells = [];
    for (const turn of [0, 0.7]) {
        for (const name of names) {
            const root = new THREE.Group();
            root.add(ground());
            const mesh = new THREE.Mesh(figureGeometry(1009, poseOf(name), F), cut);
            mesh.rotation.y = turn;
            root.add(mesh);
            const cam = new THREE.PerspectiveCamera(30, CELL.w / CELL.h, 0.1, 100);
            cam.position.set(0, 1.5, 6.6);
            cam.lookAt(0, 1.38, 0);
            cells.push(render(root, cam, CELL.w, CELL.h, day));
        }
    }
    // The last row: a walking leg, three other cuts, and the two for scale.
    const extras = [
        () => new THREE.Mesh(figureGeometry(1009, poseOf('stand', 'left'), F), cut),
        () => new THREE.Mesh(figureGeometry(8928, poseOf('stand'), F), cut),
        () => new THREE.Mesh(figureGeometry(16847, poseOf('tilt'), F), cut),
        () => new THREE.Mesh(figureGeometry(24766, poseOf('lift'), F), cut)
    ];
    for (const make of extras) {
        const root = new THREE.Group();
        root.add(ground());
        const mesh = make();
        mesh.rotation.y = 0.35;
        root.add(mesh);
        const cam = new THREE.PerspectiveCamera(30, CELL.w / CELL.h, 0.1, 100);
        cam.position.set(0, 1.5, 6.6);
        cam.lookAt(0, 1.38, 0);
        cells.push(render(root, cam, CELL.w, CELL.h, day));
    }
    const pale = F.wood;
    const beside = [
        () => createPerson({ x: 0.55, z: 0, rotationY: 0 }),
        () => createPerson({
            x: 0.55, z: 0, rotationY: 0, shirtColor: pale, pantsColor: pale, skinTone: pale, hairColor: pale,
            eyeColor: F.dark, bald: true, hasBelt: false, shoeColor: pale, sleeveColor: pale
        })
    ];
    for (const make of beside) {
        const root = new THREE.Group();
        root.add(ground());
        const mesh = new THREE.Mesh(figureGeometry(1009, poseOf('stand'), F), cut);
        mesh.position.x = -0.55;
        root.add(mesh);
        root.add(make());
        const cam = new THREE.PerspectiveCamera(30, CELL.w / CELL.h, 0.1, 100);
        cam.position.set(0, 1.5, 7);
        cam.lookAt(0, 1.38, 0);
        cells.push(render(root, cam, CELL.w, CELL.h, day));
    }
    const file = await writeSheet('figure.png', cells, CELL.w, CELL.h, names.length);
    console.log(`figure: rows 1 and 2 are ${names.join(', ')} from in front and from three quarters. Row 3: a step, three more cuts, then beside a person and beside the mannequin -> ${file}`);
}

// ---- stranger-1.png, stranger-2.png, stranger-3.png -------------------------------

/** The three to choose between, as `?figure=` shows them. */
async function drawStrangers(world) {
    const { createStrangerView, LOOKS } = await import('../www/nightmare/js/strangerview.js');
    const { NAMES } = await import('../www/nightmare/js/stranger.js');
    const Q = C.qa.figure;
    const bearing = Q.bearing * DEG + clearTurn(Q.bearing * DEG, LOOKS[0].range, world.woods, C, { yaw: Q.bearing * DEG, pitch: 0 });
    const strangers = createStrangerView(world.built.scene, C, { bearing });
    const height = Number(process.env.TALL) || 450;
    const w = Math.round(height * WIDE);
    for (const [i, kind] of NAMES.entries()) {
        if (process.env.KIND && Number(process.env.KIND) !== i + 1) continue;
        const cells = LOOKS.map((look) => shoot(world, { ...frameOf(world, 'home'), fuel: Q.fuel, ...strangers.show(kind, look.name) }, w, height));
        const file = await writeSheet(`stranger-${i + 1}.png`, cells, w, height, LOOKS.length);
        console.log(`stranger ${i + 1}, ${kind}: ${LOOKS.map((look) => look.name).join(', ')}, ${strangers.triangles(kind)} triangles -> ${file}`);
    }
    world.built.scene.remove(strangers.group);
}

// ---- walk.png ----------------------------------------------------------------------

/** The walk, moment by moment, staged by its own rules. */
async function drawWalk() {
    const K = await import('../www/nightmare/js/walk.js');
    const { createWalkView } = await import('../www/nightmare/js/walkview.js');
    const { CAUGHT, zoomOn } = await import('../www/nightmare/js/walkplay.js');
    const { beamOnto } = await import('../www/nightmare/js/finale.js');
    const { createFingers } = await import('../www/nightmare/js/fingers.js');
    const { createWalkAir } = await import('../www/nightmare/js/walkair.js');
    const { createCabinView } = await import('../www/nightmare/js/cabinview.js');
    const { createTreeCull } = await import('../www/nightmare/js/walktrees.js');
    const { eyesAt } = await import('../www/nightmare/js/fog.js');
    const R = K.walkRules(C);
    // (`SHAPE=tall` is a phone held upright.)
    const shape = process.env.SHAPE === 'tall' ? TALL : WIDE;
    const built = buildScene(R, { aspect: shape });
    built.sky.visible = false;
    const woods = W.buildWoods(R.woods, R.camp);
    const woodsView = createWoodsView(built.scene, R, woods);
    const fire = createFireView(built.scene, R);
    const house = createCabinView(built.scene, R);
    const cull = createTreeCull(woodsView, { fog: R.night.fog });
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
        built.setCloud(walk.sky.cloud);
        built.setFlash(bolt, walk.me.yaw + 0.4 + R.flash.aside);
        built.setFire(K.WALK.fuel, { dip: 0 });
        fire.update(0, K.WALK.fuel, { still: true, gust: 0, drawn: 0 });
        built.setTorch(torch, walk.torch.share * fingers.show(cover));
        built.setBrands(lamps);
        const camera = built.camera;
        camera.aspect = w / h;
        camera.fov = zoomedFov(fovFor(w / h, R.lens), closer);
        camera.updateProjectionMatrix();
        aimCamera(camera, aim.yaw, aim.pitch);
        camera.position.set(walk.me.x, R.seat.eyeHeight, walk.me.z);
        cull.update(walk.me, aim, camera);
        for (const far of [built.stars, built.horizon.group]) far.position.set(walk.me.x, R.seat.eyeHeight, walk.me.z);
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
    const K = await import('../www/nightmare/js/walk.js');
    const { createWalkView } = await import('../www/nightmare/js/walkview.js');
    const { createTape, ghostAt } = await import('../www/nightmare/js/tape.js');
    const { placeCam, chaseCam } = await import('../www/nightmare/js/trailcam.js');
    const { createBody, heldAt } = await import('../www/nightmare/js/bodyview.js');
    const { createCabinView } = await import('../www/nightmare/js/cabinview.js');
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
        built.setFire(K.WALK.fuel, { dip: 0 });
        fire.update(0, K.WALK.fuel, { still: true, gust: 0, drawn: 0 });
        built.setTorch(ghost.torch.on, ghost.torch.share);
        built.setBrands(lamps);
        const camera = built.camera;
        camera.aspect = w / h;
        camera.fov = cam.fov;
        camera.updateProjectionMatrix();
        aimCamera(camera, cam.yaw, cam.pitch);
        camera.position.set(cam.x, cam.y, cam.z);
        for (const far of [built.stars, built.horizon.group]) far.position.set(cam.x, cam.y, cam.z);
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

// ---- proof-wide.png, proof-tall.png -----------------------------------------------

const PROOF_ORDER = ['thirty', 'edge', 'near', 'near-dark', 'glimpse', 'ring', 'flash', 'home'];

function proofFrame(world, name) {
    if (name === 'near-dark') return frameOf(world, 'near', { ...NO_QA, torch: false });
    return frameOf(world, name);
}

async function drawProof(world, label, aspect, height, columns) {
    const w = Math.round(height * aspect);
    const cells = PROOF_ORDER.map((name) => shoot(world, proofFrame(world, name), w, height));
    const file = await writeSheet(`proof-${label}.png`, cells, w, height, columns);
    console.log(`proof ${label}: ${PROOF_ORDER.join(', ')} -> ${file}`);
}

async function drawFull(world) {
    await mkdir(path.join(OUT, 'full'), { recursive: true });
    // `FULL=thirty,flash` draws only those frames, and `FULL_SHAPE=wide`
    // only that shape.
    const only = process.env.FULL ? process.env.FULL.split(',') : PROOF_ORDER;
    const shapes = [['wide', WIDE, 720], ['tall', TALL, 1040]].filter(([label]) => !process.env.FULL_SHAPE || process.env.FULL_SHAPE === label);
    for (const [label, aspect, height] of shapes) {
        const w = Math.round(height * aspect);
        for (const name of [...PROOF_ORDER, 'eyes', 'lean', 'spill'].filter((frame) => only.includes(frame))) {
            const cell = shoot(world, name === 'spill' ? spillFrame(world) : proofFrame(world, name), w, height);
            const file = path.join(OUT, 'full', `${name}-${label}.png`);
            await writeFile(file, png(w, height, cell));
            console.log(`full: ${name} ${label} -> ${file}`);
        }
    }
}

// ---- dusk.png --------------------------------------------------------------------

/** The opening (TASKS N3): the camp in the last light, the light going, and
 *  the brightness check's figure at twelve meters by the night alone. */
async function drawDusk(world) {
    const H = 420;
    const w = Math.round(H * WIDE);
    // THE FLASHLIGHT IS ON FROM THE FIRST FRAME (Steve, 2026-12-13), behind
    // the welcome card too, so every dusk cell is drawn with it.
    const home = { ...frameOf(world, 'home'), fuel: C.fuel.start, torch: true };
    const check = { ...stageProof(C.qa.calibrate, world.woods, C), torch: false };
    const DEG = Math.PI / 180;
    const B = C.night.brightness;
    const cells = [
        { ...home, dusk: 1 },
        { ...home, dusk: 1, yaw: 150 * DEG, pitch: 2 * DEG },
        { ...home, dusk: 0.5 },
        { ...home, dusk: 0 },
        { ...check, brightness: B.least },
        { ...check, brightness: B.start },
        { ...check, brightness: (B.start + B.most) / 2 },
        { ...check, brightness: B.most }
    ].map((frame) => shoot(world, frame, w, H));
    const file = await writeSheet('dusk.png', cells, w, H, 2);
    console.log(`dusk: home at dusk, behind at dusk, half gone, night (the flashlight on in all four), then the brightness check at its least, its start, half way up and its most -> ${file}`);
}

// ---- woods.png -------------------------------------------------------------------

/** How deep the woods look (2026-12-19): the tree line, all the way round
 *  and at every hour it is seen by. */
async function drawWoods(world) {
    const H = 420;
    const w = Math.round(H * WIDE);
    const home = { ...frameOf(world, 'home'), fuel: C.fuel.start, torch: true, figures: [] };
    const level = { ...home, pitch: 6 * DEG };
    const cells = [
        { ...level, dusk: 1 },
        { ...level, dusk: 1, yaw: -90 * DEG },
        { ...level, dusk: 1, yaw: 150 * DEG },
        { ...level, dusk: 1, yaw: 60 * DEG, pitch: 24 * DEG },
        { ...level, dusk: 0.5 },
        { ...level, dusk: 0 },
        { ...level, dusk: 0, flash: true },
        { ...level, dusk: 0, morning: 1, torch: false }
    ].map((frame) => shoot(world, frame, w, H));
    const file = await writeSheet('woods.png', cells, w, H, 2);
    const tw = Math.round(640 * TALL);
    const tall = [{ ...level, dusk: 1 }, { ...level, dusk: 0, flash: true }].map((frame) => shoot(world, frame, tw, 640));
    const other = await writeSheet('woods-tall.png', tall, tw, 640, 2);
    console.log(`woods: dusk ahead, to the left / behind, up to the right / dusk half gone, night / lightning, morning -> ${file}, and upright at dusk and in lightning -> ${other}`);
}

// ---- horizon.png, horizon-tall.png --------------------------------------------------

/** The landscape round the camp (2026-12-22). */
async function drawHorizon(world) {
    const H = 420;
    const w = Math.round(H * WIDE);
    const home = { ...frameOf(world, 'home'), fuel: C.fuel.start, torch: true, figures: [] };
    const level = { ...home, pitch: 6 * DEG, dusk: 0 };
    const cells = [
        { ...home, dusk: 1 }, { ...home, dusk: 0 },
        { ...level, yaw: 14 * DEG }, { ...level, yaw: -62 * DEG },
        { ...level, yaw: 20 * DEG, pitch: 40 * DEG }, { ...level, cloud: 1 },
        { ...level, flash: true, cloud: 1 }, { ...level, morning: 1, cloud: 1, torch: false },
        { ...level, yaw: 118 * DEG, pitch: -1 * DEG, zoom: 2.5 }, { ...level, yaw: 118 * DEG, morning: 1, cloud: 1, torch: false },
        { ...level, yaw: -30 * DEG, pitch: 22 * DEG, zoom: 2 }, { ...level, yaw: 60 * DEG, morning: 1, cloud: 1, torch: false, pitch: 14 * DEG }
    ].map((frame) => shoot(world, frame, w, H));
    const file = await writeSheet('horizon.png', cells, w, H, 2);
    const tw = Math.round(640 * TALL);
    const tall = [{ ...home, dusk: 1 }, { ...home, dusk: 0 }, { ...level, yaw: 14 * DEG }, { ...level, flash: true, cloud: 1 }].map((frame) => shoot(world, frame, tw, 640));
    const other = await writeSheet('horizon-tall.png', tall, tw, 640, 4);
    console.log(`horizon: the first picture at dusk, at night / the moon, the sky to the left / overhead, the cloud closed / lightning, morning / undergrowth by flashlight zoomed, by day / leaves by flashlight zoomed, sunrise -> ${file}, and upright -> ${other}`);
}

// ---- play.png --------------------------------------------------------------------

/** What a visitor can do about them, and the two endings (2026-12-13). */
async function drawPlay(world) {
    const H = 420;
    const w = Math.round(H * WIDE);
    const home = { ...frameOf(world, 'home'), fuel: C.fuel.start, torch: true };
    // Dusk, as the welcome card has it: nobody out there (2026-12-19).
    const dusk = { ...home, dusk: 1, figures: [] };
    const at = (range, degrees, extra = {}) => ({
        x: Math.sin(degrees * DEG) * range, z: -Math.cos(degrees * DEG) * range, pose: 'stand', leg: null, seed: 1009, size: 1, away: false, ...extra
    });
    const dark = { ...home, dusk: 0, fuel: 0.35, figures: [] };
    // A stick lying eight meters out to the left of the fire, and one of
    // them stopped at the edge of its light.
    const stick = { id: 1, x: Math.sin(-40 * DEG) * 8, z: -Math.cos(-40 * DEG) * 8, landed: true, left: 0.9, from: { x: 0, y: 1, z: 0 }, air: 9 };
    const edge = LT.brandCircle(stick.left, C) + 0.5;
    const stopped = { ...at(8 + edge, -40), pose: 'lean', seed: 2027 };
    // The loss: the view as the glimpse puts it.
    const G = glimpseFrame({ yaw: -100 * DEG, pitch: 0 }, C);
    const E = C.ending.lost;
    // The morning: three of them in the camp, where first light found them.
    const camp = [at(3.2, -28, { pose: 'reach', seed: 1009 }), at(5.5, 22, { pose: 'lean', seed: 2027 }), at(8, -4, { pose: 'tilt', seed: 3041, size: C.watch.kinds.small.size })];
    const cells = [
        dusk,
        { ...dusk, yaw: -21 * DEG, pitch: 2 * DEG },
        { ...dusk, yaw: 170 * DEG, pitch: 2 * DEG },
        { ...dark, yaw: 60 * DEG, pitch: 0, figures: [at(9, 56), at(9, 65, { size: C.watch.kinds.small.size, seed: 3041 })] },
        { ...dark, yaw: 60 * DEG, pitch: 0, figures: [at(9, 56, { away: true }), at(13, 66, { away: true, pose: 'lean', seed: 2027 })] },
        { ...dark, yaw: -40 * DEG, pitch: -6 * DEG, torch: false, sticks: [stick], figures: [stopped] },
        { ...dark, yaw: -40 * DEG, pitch: -6 * DEG, sticks: [stick], figures: [stopped] },
        { ...dark, pitch: -24 * DEG, hand: 0.5 },
        { ...dark, pitch: -24 * DEG, hand: 1 },
        { ...dark, yaw: G.yaw, pitch: G.pitch, fuel: 0, dim: E.dim, figures: [{ ...G.figure, leg: null, seed: 1009, size: 1, away: false }] },
        { ...home, dusk: 1, morning: 1, fuel: 0.3, figures: camp },
        { ...home, dusk: 1, morning: 0.5, fuel: 0.3, figures: camp }
    ].map((frame) => shoot(world, frame, w, H));
    const file = await writeSheet('play.png', cells, w, H, 3);
    console.log(`play: dusk from home with nobody out there, a little to the left, behind / a small one beside a tall one, two that have given up (from behind), a stick's pool by its own light / the same under the flashlight, the hand half way, the hand over the fire / the glimpse, the morning, the morning half risen -> ${file}`);
}

// ---- storm.png -------------------------------------------------------------------

/** The weather and the flare (TASKS N5). */
async function drawStorm(world) {
    const H = 420;
    const w = Math.round(H * WIDE);
    const home = { ...frameOf(world, 'home'), torch: true, fuel: 0.6 };
    const ring = frameOf(world, 'ring');
    const at = (range, degrees, extra = {}) => ({
        x: Math.sin(degrees * DEG) * range, z: -Math.cos(degrees * DEG) * range, pose: 'stand', leg: null, seed: 1009, size: 1, away: false, ...extra
    });
    const three = [at(9, -16, { seed: 2027 }), at(14, 12, { pose: 'lean', seed: 3041 }), at(6.5, 24, { pose: 'tilt' })];
    const stroke = { bearing: 0.32, side: 1 };
    const cells = [
        { ...home, pitch: 26 * DEG },
        { ...home, pitch: 26 * DEG, cloud: 0.5 },
        { ...home, pitch: -8 * DEG },
        { ...home, pitch: -8 * DEG, gust: 1, cloud: 1 },
        { ...home, rain: 1, cloud: 1, fuel: 0.4 },
        { ...home, rain: 1, cloud: 1, fuel: 0.4, torch: false },
        { ...ring, rain: 0 },
        { ...ring, pitch: 62 * DEG },
        { ...home, rain: 1, cloud: 1, fuel: 0.3, yaw: 0, figures: three },
        { ...home, rain: 1, cloud: 1, fuel: 0.3, yaw: 0, figures: three, stroke },
        { ...home, rain: 1, cloud: 1, fuel: 0.3, yaw: 0, figures: three, stroke: { ...stroke, share: C.lightning.reduced.gain } },
        { ...home, rain: 1, cloud: 1, fuel: 0.3, yaw: 0, pitch: 16 * DEG, figures: three, stroke }
    ].map((frame) => shoot(world, frame, w, H));
    const file = await writeSheet('storm.png', cells, w, H, 2);
    console.log(`storm: the stars, half clouded over / the fire in still air, in the hardest gust / the rain, the rain with the flashlight off / a flare over a ring of them, the flare overhead / three of them in the dark, the same in a stroke / the same for less motion, the stroke looking up -> ${file}`);
}

// ---- knock.png -------------------------------------------------------------------

/** A knock drawing the fire down (TASKS N7): before, at its lowest, and
 *  after, with each of them the one step nearer it lets them take. */
async function drawKnock(world) {
    const H = 420;
    const w = Math.round(H * WIDE);
    const most = C.watch.caller.draw.most;
    const step = C.watch.step;
    const ring = [[7.4, -24, 'stand'], [6.6, 33, 'lift'], [6.1, -50, 'tilt'], [7.9, 8, 'tilt']];
    const stand = (nearer) => ring.map(([range, degrees, pose], i) => ({
        x: Math.sin(degrees * DEG) * (range - nearer), z: -Math.cos(degrees * DEG) * (range - nearer), pose, leg: nearer ? 'left' : null,
        seed: 1009 + i * 1013, size: 1, away: false
    }));
    const home = { ...frameOf(world, 'home'), torch: true, fuel: 0.95, pitch: -6 * DEG };
    const cells = [
        { ...home, figures: stand(0) },
        { ...home, figures: stand(0), drawn: most / 2 },
        { ...home, figures: stand(step), drawn: most },
        { ...home, figures: stand(step) }
    ].map((frame) => shoot(world, frame, w, H));
    const file = await writeSheet('knock.png', cells, w, H, 2);
    console.log(`knock: a fed fire and four of them at its edge, the fire going down / at its lowest with each a step in, the fire back -> ${file}`);
}

// ---- dress.png -------------------------------------------------------------------

/** The camp, dressed (TASKS N8). */
async function drawDress(world) {
    const H = 420;
    const w = Math.round(H * WIDE);
    const home = { ...frameOf(world, 'home'), torch: true, fuel: 0.85 };
    const pack = C.camp.pack.bearing;
    const cells = [
        home,
        { ...home, yaw: -12 * DEG, pitch: -34 * DEG },
        { ...home, yaw: pack, pitch: -26 * DEG },
        { ...home, yaw: 34 * DEG, pitch: -36 * DEG },
        { ...home, yaw: 180 * DEG, pitch: -6 * DEG },
        { ...home, yaw: 120 * DEG, pitch: -48 * DEG },
        { ...home, pitch: -20 * DEG, landed: 0.22 },
        { ...home, yaw: -12 * DEG, pitch: -34 * DEG, fuel: 0 }
    ].map((frame) => shoot(world, frame, w, H));
    const file = await writeSheet('dress.png', cells, w, H, 2);
    console.log(`dress: home, the fire and the kettle / the pack, the woodpile / the tent, down and behind at the seat / a log just landed, the fire out -> ${file}`);
}

// ---- eyes.png --------------------------------------------------------------------

/** The beam in the dark with four of them just outside its circle. */
function spillFrame(world) {
    const at = (range, degrees, extra = {}) => ({
        x: Math.sin((degrees - 62) * DEG) * range, z: -Math.cos((degrees - 62) * DEG) * range, pose: 'stand', leg: null, seed: 1009, size: 1, away: false, ...extra
    });
    return {
        ...frameOf(world, 'home'), torch: true, fuel: 0.2, yaw: -62 * DEG, pitch: 4 * DEG,
        figures: [at(15, -16), at(13, 17, { seed: 2027, pose: 'tilt' }), at(9, -15, { seed: 3041, size: C.watch.kinds.small.size }), at(20, 15, { seed: 5077 })]
    };
}

/** Eyes in light too weak to hold them, and one looking round a trunk. */
async function drawEyes(world) {
    const H = 420;
    const w = Math.round(H * WIDE);
    const eyes = frameOf(world, 'eyes');
    const lean = frameOf(world, 'lean');
    const cells = [
        eyes,
        { ...eyes, shine: false },
        { ...eyes, fuel: 0.25 },
        spillFrame(world),
        lean,
        { ...lean, yaw: lean.yaw + 13 * DEG }
    ].map((frame) => shoot(world, frame, w, H));
    const file = await writeSheet('eyes.png', cells, w, H, 2);
    console.log(`eyes: where the firelight gives out, the same with no eyes / a lower fire, four of them just outside the beam / one looking round a trunk with the beam on it, and with the beam off to one side -> ${file}`);
}

// ---- nearer.png ------------------------------------------------------------------

/** THE NEARER IT HAS COME, THE WORSE IT IS TO FIND (2026-12-19): one of them
 *  under the flashlight at each distance, in a pose it takes there. */
async function drawNearer(world) {
    const H = 420;
    const w = Math.round(H * WIDE);
    // (Each as a night has it at that distance, `watch.poses`: its back,
    // its head come round, a stride, half way down, and the crouch.)
    const { poseAfter } = await import('../www/nightmare/js/watchers.js');
    const shots = [24, 18, 13, 11, 9.5, 7.5, 5, 3.4].map((range) => [range, poseAfter({ steps: 0, pose: 'stand', kind: 'tall' }, range, C.watch)]);
    const cells = shots.map(([range, pose]) => {
        // Aimed at its chest, so the whole of it is in the picture.
        const pitch = Math.atan2(1.75 - C.seat.eyeHeight, range) / DEG;
        const frame = stageProof({ name: 'nearer', follow: true, yaw: 18, pitch, fuel: 0.3, figures: [{ bearing: 18, range, pose }] }, world.woods, C);
        return shoot(world, frame, w, H);
    });
    const file = await writeSheet('nearer.png', cells, w, H, 4);
    console.log(`nearer: ${shots.map(([range, pose]) => `${pose} at ${range} m`).join(', ')} -> ${file}`);
}

// ---- close.png --------------------------------------------------------------------

/** ONE OF THEM CLOSE, WITH THE VIEW LEVEL (Steve, 2026-12-23: "the user's
 *  flashlight usually ends up at waist level - so I'm basically looking at
 *  the figures' stomachs"). Each is in the pose a night gives it at that
 *  distance, and nothing is aimed at it: the view is as a flashlight swept
 *  round the camp has it. */
async function drawClose(world) {
    const H = 420;
    const w = Math.round(H * WIDE);
    const K = C.watch.kinds;
    const { poseAfter } = await import('../www/nightmare/js/watchers.js');
    // (By its kind as well as its distance: a small one is not so far down
    // as the rest, `kinds.small.reachAs`.)
    const shots = [
        [6, 'tall'], [4.6, 'tall'], [3.4, 'tall'], [2.4, 'tall'],
        [3.4, 'small'], [2.4, 'small'], [4.6, 'giant'], [2.8, 'giant']
    ];
    const cells = shots.map(([range, kind]) => {
        const pose = poseAfter({ steps: 0, pose: 'stand', kind }, range, C.watch);
        const frame = stageProof({ name: 'close', follow: true, yaw: 150, pitch: 0, fuel: 0.12, figures: [{ bearing: 150, range, pose }] }, world.woods, C);
        frame.figures[0].size = K[kind].size;
        return shoot(world, frame, w, H);
    });
    const file = await writeSheet('close.png', cells, w, H, 4);
    const tw = Math.round(640 * TALL);
    const tall = [[3.4, 'tall'], [2.4, 'tall'], [2.4, 'small'], [2.8, 'giant']].map(([range, kind]) => {
        const pose = poseAfter({ steps: 0, pose: 'stand', kind }, range, C.watch);
        const frame = stageProof({ name: 'close', follow: true, yaw: 150, pitch: 0, fuel: 0.12, figures: [{ bearing: 150, range, pose }] }, world.woods, C);
        frame.figures[0].size = K[kind].size;
        return shoot(world, frame, tw, 640);
    });
    const other = await writeSheet('close-tall.png', tall, tw, 640, 4);
    console.log(`close: the view level, a tall one at 6, 4.6, 3.4 and 2.4 m / a small one at 3.4 and 2.4 m, the tallest at 4.6 and 2.8 m -> ${file}, and upright (a tall one at 3.4 and 2.4 m, a small one at 2.4 m, the tallest at 2.8 m) -> ${other}`);
}

// ---- found.png, makes.png --------------------------------------------------------

/** HOW ONE IS FOUND (Steve, 2026-12-23: "the figures still aren't scary
 *  enough"): each of the new ways, in the beam, at the distance a night has
 *  it there, with the view aimed at it. And every carving there is, in one
 *  pose at one distance, to be told apart. */
async function drawFound(world) {
    const H = 420;
    const w = Math.round(H * WIDE);
    const K = C.watch.kinds;
    const alone = (range, pose, { kind = 'tall', make = 'whole', level = false, bearing = 18 } = {}) => {
        const size = K[kind].size;
        const high = C.figure.height * size * 0.62 * (level ? 0 : 1);
        const pitch = level ? 0 : Math.atan2(Math.min(high, 1.75) - C.seat.eyeHeight, range) / DEG;
        const frame = stageProof({ name: 'found', follow: true, yaw: bearing, pitch, fuel: 0.2, figures: [{ bearing, range, pose, make, size }] }, world.woods, C);
        return shoot(world, frame, w, H);
    };
    const cells = [
        alone(12.4, 'back'), alone(9.6, 'over', { make: 'hang' }), alone(7.6, 'stride', { make: 'longarm' }), alone(6.9, 'strideRight', { make: 'split' }),
        alone(5.4, 'prowl', { make: 'blank' }), alone(8.4, 'point'), alone(6.2, 'crawl', { level: true }), alone(4.6, 'crawlRight', { kind: 'small', level: true }),
        shoot(world, proofFrame(world, 'caught'), w, H), shoot(world, proofFrame(world, 'tree'), w, H),
        shoot(world, { ...proofFrame(world, 'tree'), pitch: 0 }, w, H), shoot(world, { ...proofFrame(world, 'tree'), yaw: proofFrame(world, 'tree').yaw + 17 * DEG, pitch: 4 * DEG }, w, H)
    ];
    const file = await writeSheet('found.png', cells, w, H, 4);
    const makes = C.figure.makes.map((make) => alone(6.6, 'stride', { make }));
    const near = C.figure.makes.map((make) => alone(3, 'crouch', { make, level: true, bearing: 150 }));
    const other = await writeSheet('makes.png', [...makes, ...near], w, H, 5);
    console.log(`found: its back at 12.4 m, its head round at 9.6, a stride at 7.6 and 6.9, half way down at 5.4, pointing at 8.4, on all fours at 6.2 and a small one at 4.6 / all four in one beam, one up a tree with the view on it, the same with the view level, and with the beam beside it -> ${file}, and every carving at 6.6 m and at 3 m -> ${other}`);
}

// ---- tallest.png -----------------------------------------------------------------

/** The tallest one (2026-12-19), beside the others and coming nearer, and
 *  the glimpse at the loss as each size of them gets it. */
async function drawTallest(world) {
    const H = 420;
    const w = Math.round(H * WIDE);
    const K = C.watch.kinds;
    const E = C.ending.lost;
    // A proof frame finds each of them a gap in the trunks. Their sizes
    // are put on afterward, by their order.
    const staged = (figures, sizes, pitch, fuel = 0.3) => {
        const frame = stageProof({ name: 'tallest', follow: true, yaw: figures[0].bearing, pitch, fuel, figures }, world.woods, C);
        frame.figures.forEach((figure, i) => { figure.size = sizes[i]; });
        return frame;
    };
    const up = (height, range) => Math.atan2(height - C.seat.eyeHeight, range) / DEG;
    const coming = [[16, 'tilt'], [9, 'crook'], [5.5, 'loom']];
    const glimpse = (size) => {
        const G = glimpseFrame({ yaw: -100 * DEG, pitch: 0 }, C, size);
        return { ...frameOf(world, 'home'), dusk: 0, torch: true, yaw: G.yaw, pitch: G.pitch, fuel: 0, dim: E.dim, figures: [{ ...G.figure, leg: null, seed: 1009, size, away: false }] };
    };
    const cells = [
        // The three sizes of them in one beam, nine meters off.
        staged([{ bearing: 18, range: 9, pose: 'stand' }, { bearing: 9, range: 9, pose: 'stand' }, { bearing: 27, range: 9, pose: 'stand' }], [1, K.small.size, K.giant.size], up(2.2, 9)),
        ...coming.map(([range, pose]) => staged([{ bearing: 18, range, pose }], [K.giant.size], up(1.75 * K.giant.size, range))),
        // The same three, as the view a visitor is likely to have: level.
        staged([{ bearing: 18, range: 5.5, pose: 'loom' }], [K.giant.size], 4),
        glimpse(K.small.size),
        glimpse(1),
        glimpse(K.giant.size)
    ].map((frame) => shoot(world, frame, w, H));
    const file = await writeSheet('tallest.png', cells, w, H, 2);
    console.log(`tallest: a tall one with a small one and the tallest either side of it at 9 m, the tallest at ${coming.map(([range, pose]) => `${range} m (${pose})`).join(', ')} / the tallest at 5.5 m with the view level, then the glimpse of a small one, of a tall one, of the tallest -> ${file}`);
}

// ---- fright.png -------------------------------------------------------------------

/** THE FRIGHT (2026-12-20): what a visitor is now shown, close. */
async function drawFright(world) {
    const H = 420;
    const w = Math.round(H * WIDE);
    const K = C.watch.kinds;
    const E = C.ending.face;
    const staged = (figures, sizes, pitch, fuel = 0.9) => {
        const frame = stageProof({ name: 'fright', follow: true, yaw: figures[0].bearing, pitch, fuel, figures }, world.woods, C);
        frame.figures.forEach((figure, i) => { figure.size = sizes[i]; });
        return frame;
    };
    const face = (size, index) => {
        const G = faceFrame({ yaw: -100 * DEG, pitch: 0 }, C, size, E.frames[index]);
        return {
            ...frameOf(world, 'home'), dusk: 0, torch: true, yaw: G.yaw, pitch: G.pitch, fuel: 0, dim: G.dim, sway: G.sway,
            zoom: G.zoom, shine: false, figures: [{ ...G.figure, leg: null, seed: 1009, size, away: false }]
        };
    };
    const cells = [
        // At the fire's edge, ahead and behind, with the view level.
        staged([{ bearing: 20, range: 8, pose: 'crook' }], [K.tall.size], 6),
        staged([{ bearing: 150, range: 5, pose: 'loom' }], [K.tall.size], 10),
        // Caught running, and at the end of its run.
        staged([{ bearing: 150, range: 6, pose: 'run', leg: 'left' }], [K.tall.size], 10),
        staged([{ bearing: 150, range: 3, pose: 'lunge' }], [K.tall.size], 14, 0.3),
        staged([{ bearing: 150, range: 2.4, pose: 'lunge' }], [K.tall.size], 20, 0.3),
        staged([{ bearing: 150, range: 5, pose: 'loom' }], [K.giant.size], 16),
        face(K.tall.size, 0),
        face(K.tall.size, 1),
        face(K.tall.size, 2),
        face(K.giant.size, 2),
        face(K.small.size, 2),
        face(K.giant.size, 1)
    ].map((frame) => shoot(world, frame, w, H));
    const file = await writeSheet('fright.png', cells, w, H, 3);
    console.log(`fright: a tall one at the fire's edge ahead (8 m) and behind (5 m), one caught running at 6 m / at the end of its run at 3 m and 2.4 m, the tallest at 5 m / the face's three frames for a tall one / its last for the tallest and a small one, and its second for the tallest -> ${file}`);
}

// ---- faces.png -------------------------------------------------------------------

/** THE FACE OF EACH CARVING (2026-12-24): the last of the face's frames, on
 *  a wide screen and on a phone held upright, as finale.js `faceFrame` fits
 *  the picture to the face it has. */
async function drawFaces(world) {
    const E = C.ending.face;
    const last = E.frames[E.frames.length - 1];
    const size = C.watch.kinds.tall.size;
    const pictureOf = (aspect) => {
        const up = Math.tan(fovFor(aspect, C.lens) * DEG / 2);
        return { across: up * aspect, up };
    };
    const face = (make, aspect, fitted) => {
        const G = faceFrame({ yaw: -100 * DEG, pitch: 0 }, C, size, last, make, fitted ? pictureOf(aspect) : null);
        return {
            ...frameOf(world, 'home'), dusk: 0, torch: true, yaw: G.yaw, pitch: G.pitch, fuel: 0, dim: G.dim, sway: G.sway,
            zoom: G.zoom, shine: false, figures: [{ ...G.figure, leg: null, seed: 1009, size, away: false, make }]
        };
    };
    const H = 420;
    const w = Math.round(H * WIDE);
    const wide = C.figure.makes.map((make) => shoot(world, face(make, WIDE, true), w, H));
    const file = await writeSheet('faces.png', wide, w, H, 5);
    const h = 560;
    const narrow = Math.round(h * TALL);
    const tall = [false, true].flatMap((fitted) => C.figure.makes.map((make) => shoot(world, face(make, narrow / h, fitted), narrow, h)));
    const other = await writeSheet('faces-tall.png', tall, narrow, h, 5);
    console.log(`faces: ${C.figure.makes.join(', ')}, the last of the face's frames, fitted / upright: the frame's own zoom, then fitted -> ${file}, ${other}`);
}

// ---- burn.png ---------------------------------------------------------------------

/** WHAT A VISITOR DOES ABOUT THEM NOW (2026-12-20, evening): the beam drawn
 *  in by a hold, one of them on fire in the night, a pack, and one that
 *  has hold of the visitor as a struggle shows it. */
async function drawBurn(world) {
    const H = 420;
    const w = Math.round(H * WIDE);
    const K = C.watch.kinds;
    const E = C.ending.face;
    const B = { ...C.ending.won.burn, ...C.scare.pyre };
    const staged = (figures, sizes, pitch, extra = {}) => {
        const frame = stageProof({ name: 'burn', follow: true, yaw: figures[0].bearing, pitch, fuel: 0.6, figures }, world.woods, C);
        frame.figures.forEach((figure, i) => { figure.size = sizes[i]; });
        return { ...frame, ...extra };
    };
    const up = (height, range) => Math.atan2(height - C.seat.eyeHeight, range) / DEG;
    // A burn, `since` seconds after it caught, as main.js draws it.
    const burn = (since) => {
        const now = burnAt(since, 0, B);
        return { flame: now.flame, char: now.char, left: now.left };
    };
    const one = [{ bearing: 24, range: 7, pose: 'crook' }];
    const pair = [{ bearing: 20, range: 9, pose: 'tilt' }, { bearing: 20 + 0.8 * C.torch.angle / DEG, range: 9, pose: 'stand' }];
    const pack = [{ bearing: 16, range: 8, pose: 'crook' }, { bearing: 30, range: 9, pose: 'tilt' }, { bearing: 4, range: 9.5, pose: 'stand' }];
    const struggle = (near) => {
        const G = faceFrame({ yaw: -100 * DEG, pitch: 0 }, C, K.tall.size, struggleFrame(near, E));
        return {
            ...frameOf(world, 'home'), dusk: 0, torch: true, yaw: G.yaw, pitch: G.pitch, fuel: 0, dim: G.dim, sway: G.sway,
            zoom: G.zoom, shine: false, figures: [{ ...G.figure, leg: null, seed: 1009, size: K.tall.size, away: false }]
        };
    };
    const tall = [K.tall.size];
    const cells = [
        // The offer, the hold, and it going up.
        staged(one, tall, up(1.9, 7)),
        staged(one, tall, up(1.9, 7), { focus: 1 }),
        staged(one, tall, up(1.9, 7), { focus: 1, burning: [burn(B.flame * 0.35)] }),
        staged(one, tall, up(1.9, 7), { focus: 0.4, burning: [burn(B.flame + B.fade * 0.35)] }),
        // Two side by side: the wide beam has both, and drawn in it has one.
        staged(pair, [K.tall.size, K.tall.size], up(1.9, 9)),
        staged(pair, [K.tall.size, K.tall.size], up(1.9, 9), { focus: 1 }),
        // A pack of small ones.
        staged(pack, [K.small.size, K.small.size, K.small.size], up(1.2, 8.5)),
        staged(pack, [K.small.size, K.small.size, K.small.size], up(1.2, 8.5), { focus: 1, burning: [burn(B.flame * 0.4), null, null] }),
        // One that has hold of the visitor.
        struggle(0),
        struggle(0.5),
        struggle(1 - E.struggle.push),
        struggle(1)
    ].map((frame) => shoot(world, frame, w, H));
    const file = await writeSheet('burn.png', cells, w, H, 4);
    console.log(`burn: a tall one at 7 m in the beam, the beam drawn in, on fire, nearly gone / two at 9 m in the wide beam and drawn in onto one, a pack of small ones, one of them on fire / a struggle as it takes hold, half way with nothing done, the nearest a winning visitor sees it (${(1 - E.struggle.push).toFixed(2)}), and the last of a losing one -> ${file}`);
}

// ---- share-wide.png, share-tall.png -----------------------------------------------

/**
 * The night, handed on (2026-12-21). The share's picture as main.js frames
 * it (finale.js `faceFrame`, the frame the config names for each ending),
 * with what postcard.js `drawCard` lays over it: the two shades, and a bar
 * where each line of the words goes, as wide as the words are in letters
 * half as wide as they are tall. No letters are drawn here. What this is
 * for is seeing WHETHER THE WORDS ARE ON ITS FACE.
 */
async function drawShare(world) {
    const K = C.watch.kinds;
    const E = C.ending.face;
    const P = C.share.picture;
    // As main.js `pictureFrame` has it: the face's frame, moved up out of
    // the words for a picture of this shape.
    const face = (size, index, w, h) => {
        const G = frameClear(
            faceFrame({ yaw: -100 * DEG, pitch: 0 }, C, size, E.frames[index]), clearOf(w, h),
            (zoom) => zoomedFov(fovFor(w / h, C.lens), zoom)
        );
        return {
            ...frameOf(world, 'home'), dusk: 0, torch: true, yaw: G.yaw, pitch: G.pitch, fuel: 0, dim: G.dim, sway: G.sway,
            zoom: G.zoom, shine: false, figures: [{ ...G.figure, leg: null, seed: 1009, size, away: false }]
        };
    };
    const inkOf = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
    /** The shades and the bars over a cell `w` by `h`, for a result. */
    const lettered = (cell, w, h, won) => {
        const L = layoutCard(w, h);
        const words = cardWords({ won, minutes: 27 * 60 + 47 }, 'Medium', C.words.share, C.site.title, C.share.url);
        const shade = (y) => {
            let dark = 0;
            if (y < L.top) {
                const at = y / L.top;
                dark = at < L.shade.top
                    ? CARD_SHADE.edge + (CARD_SHADE.words - CARD_SHADE.edge) * (at / L.shade.top)
                    : CARD_SHADE.words * (1 - (at - L.shade.top) / (1 - L.shade.top));
            }
            if (y >= L.foot) {
                const at = (y - L.foot) / (h - L.foot);
                const foot = at < L.shade.foot
                    ? CARD_SHADE.words * (at / L.shade.foot)
                    : CARD_SHADE.words + (CARD_SHADE.edge - CARD_SHADE.words) * ((at - L.shade.foot) / (1 - L.shade.foot));
                dark = Math.max(dark, foot);
            }
            return dark;
        };
        for (let y = 0; y < h; y++) {
            const keep = 1 - shade(y);
            if (keep === 1) continue;
            for (let i = y * w * 3; i < (y + 1) * w * 3; i++) cell[i] = Math.round(cell[i] * keep);
        }
        const lines = [
            [L.title, `${words.title}  ·  ${words.level}`, CARD_INK.ember], [L.line, words.line, CARD_INK.line],
            [L.ask, words.ask, CARD_INK.ask], [L.url, words.url, CARD_INK.ember]
        ];
        for (const [at, text, ink] of lines) {
            const wide = Math.min(L.most, text.length * at.size * 0.5);
            const [r, g, b] = inkOf(ink);
            for (let y = Math.round(at.y - at.size * 0.7); y < Math.round(at.y); y++) {
                for (let x = Math.round(at.x); x < Math.round(at.x + wide); x++) {
                    const i = (y * w + x) * 3;
                    cell[i] = r;
                    cell[i + 1] = g;
                    cell[i + 2] = b;
                }
            }
        }
        return cell;
    };
    const sizes = [K.tall.size, K.giant.size, K.small.size];
    const pictures = (w, h) => [
        ...sizes.map((size) => lettered(shoot(world, face(size, P.frame.lost, w, h), w, h), w, h, false)),
        ...sizes.map((size) => lettered(shoot(world, face(size, P.frame.won, w, h), w, h), w, h, true))
    ];

    // The bats: at dusk against the sky, and at night in the flashlight.
    const home = { ...frameOf(world, 'home'), fuel: C.fuel.start, torch: true };
    // The view is turned to where the lowest of them is at the moment a
    // still is taken (3.7 s, as `shoot` has the air).
    const flock = batList(C.air).map((bat) => batAt(bat, 3.7, C.air.bats));
    const lowest = flock.reduce((a, b) => (b.y < a.y ? b : a));
    const toward = { yaw: Math.atan2(lowest.x, -lowest.z), pitch: Math.atan2(lowest.y - C.seat.eyeHeight, Math.hypot(lowest.x, lowest.z)) };
    const up = { ...home, yaw: toward.yaw, pitch: 16 * DEG, figures: [], bats: 1 };
    // A morning: two of them toward where the sun comes up, the nearer
    // alight and half way to black, and then nearly gone with the other alight.
    const sun = C.night.morning.sun.bearing;
    const at = (range, degrees, extra = {}) => ({
        x: Math.sin(degrees) * range, z: -Math.cos(degrees) * range, pose: 'reach', leg: null, seed: 1009, size: 1, away: false, ...extra
    });
    const camp = [at(5, sun - 9 * DEG), at(7.5, sun + 12 * DEG, { pose: 'lean', seed: 2027, size: K.giant.size })];
    const dawn = { ...home, yaw: sun, pitch: 5 * DEG, dusk: 1, fuel: 0.3, figures: camp };
    const H = 360;
    const w = Math.round(H * 16 / 9);
    const wide = [
        ...pictures(w, H),
        shoot(world, { ...up, dusk: 1 }, w, H),
        // AN ORDINARY VIEW, LEVEL, AT NIGHT: what flies in the beam and by
        // the fire here is a moth, and no bat is in the light (Steve's QA,
        // 2026-12-20: "the bats would stay higher in the air").
        shoot(world, { ...up, dusk: 0, fuel: 0.6, pitch: 0 }, w, H),
        shoot(world, { ...up, dusk: 0, fuel: 0.6, pitch: 22 * DEG }, w, H),
        shoot(world, { ...dawn, morning: 0.2, burning: [{ flame: 1, char: 0.3, left: 1 }, null] }, w, H),
        shoot(world, { ...dawn, morning: 0.45, burning: [{ flame: 1, char: 1, left: 0.7 }, { flame: 1, char: 0.4, left: 1 }] }, w, H),
        shoot(world, { ...dawn, morning: 1, burning: [{ flame: 0, char: 1, left: 0 }, { flame: 0.4, char: 1, left: 0.25 }] }, w, H)
    ];
    const fileWide = await writeSheet('share-wide.png', wide, w, H, 3);
    // Two of those close enough to judge: the bats at dusk, and one of
    // them alight four meters off.
    const near = [at(4, sun), at(9, sun + 16 * DEG, { pose: 'lean', seed: 2027 })];
    const close = [
        shoot(world, { ...up, dusk: 1, zoom: 1.5 }, 960, 540),
        // At night, with the flashlight on the lowest of them.
        shoot(world, { ...up, dusk: 0, fuel: 0.6, zoom: 1.5, pitch: toward.pitch }, 960, 540),
        shoot(world, { ...dawn, figures: near, pitch: 6 * DEG, zoom: 1.6, morning: 0.3, burning: [{ flame: 1, char: 0.5, left: 1 }, null] }, 960, 540),
        shoot(world, { ...dawn, figures: near, pitch: 6 * DEG, zoom: 1.6, morning: 0.5, burning: [{ flame: 0.7, char: 1, left: 0.45 }, { flame: 1, char: 0.2, left: 1 }] }, 960, 540)
    ];
    await writeSheet('share-close.png', close, 960, 540, 2);
    console.log(`share (close): the lowest bat is ${Math.hypot(lowest.x, lowest.z).toFixed(1)} m out and ${lowest.y.toFixed(1)} m up, its wings at ${(lowest.flap * C.air.bats.beat / DEG).toFixed(0)} degrees`);
    const tw = 270;
    const th = 480;
    const fileTall = await writeSheet('share-tall.png', pictures(tw, th), tw, th, 6);
    console.log(`share: a lost night's picture for a tall one, the tallest and a small one, with the shade and a bar for each line / a morning's picture for the same three / the bats at dusk, at night in a level view (none in the light), and with the view up 22 degrees / a morning a fifth risen with the nearer one alight, at 0.45 with it going and the other alight, and full with the last of them going -> ${fileWide}`);
    console.log(`share (upright): the same six pictures as a phone held upright makes them -> ${fileTall}`);
}

// ---- hand.png --------------------------------------------------------------------

/** The arm that puts the log on, as far out as the hold has it, from the
 *  view a visitor feeding the fire has, and from a little off it. */
async function drawHand(world) {
    const H = 420;
    const w = Math.round(H * WIDE);
    const home = { ...frameOf(world, 'home'), fuel: 0.35, torch: true, dusk: 0, figures: [] };
    const aim = { ...home, yaw: 0, pitch: -24 * DEG };
    const cells = [
        // From home, which is where a visitor who has not looked down is.
        { ...home, hand: 1 },
        { ...aim, hand: 0.6 },
        { ...aim, hand: 0.85 },
        { ...aim, hand: 1 },
        // Looking lower, and a little to the left, which is where most of
        // the arm is.
        { ...aim, pitch: -40 * DEG, hand: 1 },
        { ...aim, yaw: -14 * DEG, pitch: -34 * DEG, hand: 1 },
        // By a fire that is nearly out, and one that is full.
        { ...aim, fuel: 0.04, hand: 1 },
        { ...aim, fuel: 1, hand: 1 }
    ].map((frame) => shoot(world, frame, w, H));
    const file = await writeSheet('hand.png', cells, w, H, 2);
    // And on a phone held upright.
    const tw = Math.round(640 * TALL);
    const tall = [{ ...home, hand: 1 }, { ...aim, hand: 1 }].map((frame) => shoot(world, frame, tw, 640));
    const other = await writeSheet('hand-tall.png', tall, tw, 640, 2);
    console.log(`hand: all the way out from home, the hold at 0.6 / 0.85, 1 / looking lower, lower and left / a fire nearly out, a full one -> ${file}, and upright from home and at the fire -> ${other}`);
}

// ---- arm.png ---------------------------------------------------------------------

/**
 * THE VISITOR'S OWN ARM (2026-12-23): the arm that puts the log on, dressed
 * as six avatars would have it and on the hand each leads with, beside the
 * scene's own. Each look is what shared avatar-1.0.0's `armOf` makes of a
 * saved avatar, through the real module, so a field this misreads is seen
 * here. The top row is all the way out over the fire, the bottom the same
 * arms from a little to their own side, where more of the sleeve is.
 */
async function drawArm(world) {
    const A = await import('../www/shared/js/avatar-1.0.0.js');
    const H = 400;
    const w = Math.round(H * 1.25);
    const home = { ...frameOf(world, 'home'), fuel: 0.6, torch: true, dusk: 0, figures: [] };
    const aim = { ...home, yaw: 0, pitch: -26 * DEG, hand: 1 };
    const looks = [
        ['the scene\'s own, with nothing saved', null],
        ['the default avatar: right-handed, a rust red shirt with long sleeves', A.armOf(A.DEFAULT_AVATAR)],
        ['left-handed, short sleeves', A.armOf({ ...A.DEFAULT_AVATAR, handedness: 'left', sleeves: 'short', shirt: A.SHIRTS[3].id, skin: A.SKINS[A.SKINS.length - 1].id })],
        ['a tank top and XL hands, buff', A.armOf({ ...A.DEFAULT_AVATAR, sleeves: 'tank', handSize: 'xl', muscles: 'buff', skin: A.SKINS[Math.floor(A.SKINS.length / 2)].id })],
        ['long gloves under a tank top, left-handed', A.armOf({ ...A.DEFAULT_AVATAR, handedness: 'left', sleeves: 'tank', armwear: 'longGloves', armwearColor: 'red' })],
        ['arm warmers and short sleeves, small hands', A.armOf({ ...A.DEFAULT_AVATAR, sleeves: 'short', armwear: 'armWarmers', armwearColor: 'purple', handSize: 'small', shirt: 'xf2f2f2' })],
        ['a white long sleeve', A.armOf({ ...A.DEFAULT_AVATAR, shirt: 'xffffff' })],
        ['a black hoodie, left-handed', A.armOf({ ...A.DEFAULT_AVATAR, handedness: 'left', sleeves: 'hoodie', shirt: 'x101012' })]
    ];
    const cells = [];
    for (const off of [0, 1]) {
        for (const [, look] of looks) {
            const side = world.hand.dress(look);
            const turn = off ? (side === 'right' ? 16 : -16) * DEG : 0;
            cells.push(shoot(world, { ...aim, yaw: turn, pitch: off ? -38 * DEG : aim.pitch }, w, H));
        }
    }
    world.hand.dress(null);
    const file = await writeSheet('arm.png', cells, w, H, looks.length);
    console.log(`arm: ${looks.map(([name]) => name).join(' / ')}; over the fire, and from each arm's own side -> ${file}`);
}

// ---- camp.png --------------------------------------------------------------------

async function drawCamp(world) {
    const h = 300;
    const w = Math.round(h * WIDE);
    const home = frameOf(world, 'home');
    const views = [
        home,
        { ...home, fuel: 0.2 },
        { ...home, pitch: -34 * DEG },
        { ...home, yaw: 180 * DEG, pitch: -6 * DEG },
        { ...home, yaw: 40 * DEG, pitch: -30 * DEG },
        { ...home, yaw: -90 * DEG, pitch: 4 * DEG }
    ];
    const cells = views.map((view) => shoot(world, view, w, h));
    const file = await writeSheet('camp.png', cells, w, h, 3);
    console.log(`camp: home with the fire full, home with it low, down at the fire, behind at the tent, the woodpile, to the left -> ${file}`);
}

// ---- night.png -------------------------------------------------------------------

async function drawNight(world) {
    const h = 300;
    const w = Math.round(h * WIDE);
    const frames = ['thirty', 'edge', 'home'].map((name) => frameOf(world, name));
    const cells = [
        ...frames.map((frame) => shoot(world, frame, w, h, { fill: true })),
        ...frames.map((frame) => shoot(world, frame, w, h, { fill: false }))
    ];
    const file = await writeSheet('night.png', cells, w, h, 3);
    console.log(`night: 30 m, the fire's edge and home, with the fill and fade (top) and with pure black (bottom) -> ${file}`);
}

// ---- air.png --------------------------------------------------------------------

async function drawAir(world) {
    const h = 400;
    const w = Math.round(h * WIDE);
    const home = frameOf(world, 'home');
    const views = [
        { ...home, pitch: 2 * DEG },
        { ...home, yaw: 90 * DEG, pitch: 4 * DEG },
        { ...home, yaw: 0, pitch: -14 * DEG, fuel: 1 },
        { ...home, yaw: -60 * DEG, pitch: 28 * DEG }
    ];
    const cells = views.map((one) => shoot(world, one, w, h));
    const file = await writeSheet('air.png', cells, w, h, 2);
    console.log(`air: down the beam at home, the beam swung to the right, across the fire with it full, and up into the branches -> ${file}`);
}

// ---- map.png ---------------------------------------------------------------------

async function drawMap(world) {
    const SIDE = 900;
    const SPAN = 66;                         // meters from the seat to an edge
    const scale = SIDE / (SPAN * 2);
    const rgb = new Uint8Array(SIDE * SIDE * 3).fill(18);
    const dot = (px, py, color) => {
        const x = Math.round(px);
        const y = Math.round(py);
        if (x < 0 || y < 0 || x >= SIDE || y >= SIDE) return;
        rgb.set(color, (y * SIDE + x) * 3);
    };
    // The seat is the middle, and ahead (the fire) is up.
    const sx = (x) => SIDE / 2 + x * scale;
    const sy = (z) => SIDE / 2 + z * scale;
    const disc = (x, z, r, color) => {
        const pr = Math.max(1.5, r * scale);
        for (let dy = -Math.ceil(pr); dy <= Math.ceil(pr); dy++) {
            for (let dx = -Math.ceil(pr); dx <= Math.ceil(pr); dx++) if (dx * dx + dy * dy <= pr * pr) dot(sx(x) + dx, sy(z) + dy, color);
        }
    };
    const ring = (x, z, r, color) => {
        const steps = Math.ceil(r * scale * 7);
        for (let i = 0; i < steps; i++) {
            const a = (i / steps) * Math.PI * 2;
            dot(sx(x + Math.cos(a) * r), sy(z + Math.sin(a) * r), color);
        }
    };
    const line = (a, b, color) => {
        const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) * scale * 1.5);
        for (let i = 0; i <= steps; i++) dot(sx(a.x + (b.x - a.x) * i / steps), sy(a.z + (b.z - a.z) * i / steps), color);
    };
    // Where the fire holds a figure, at full and at a quarter: every ground
    // spot where the most-lit of a figure's three points is held.
    for (const [fuel, color] of [[1, [70, 44, 20]], [0.25, [110, 66, 26]]]) {
        for (let py = 0; py < SIDE; py += 2) {
            for (let px = 0; px < SIDE; px += 2) {
                const spot = { x: (px - SIDE / 2) / scale, z: (py - SIDE / 2) / scale };
                if (LT.held(LT.figureLight(spot, { yaw: 0, pitch: 0, torch: false, fuel }, C), C)) dot(px, py, color);
            }
        }
    }
    // Where the beam holds a figure, pointing ahead-right, with the cover
    // of the trunks.
    const view = { yaw: 50 * DEG, pitch: 2 * DEG, fuel: 0 };
    for (let py = 0; py < SIDE; py += 2) {
        for (let px = 0; px < SIDE; px += 2) {
            const spot = { x: (px - SIDE / 2) / scale, z: (py - SIDE / 2) / scale };
            if (LT.held(LT.figureLight(spot, view, C, world.woods), C)) dot(px, py, [74, 92, 132]);
        }
    }
    ring(0, 0, C.woods.clearing, [70, 70, 70]);
    ring(0, 0, 28, [60, 40, 40]);
    ring(0, 0, 36, [60, 40, 40]);
    for (const trunk of world.woods.trunks) disc(trunk.x, trunk.z, trunk.radius, trunk.near ? [196, 176, 140] : [112, 100, 82]);
    const tent = world.woods.tent;
    const corner = (along, across) => ({
        x: tent.x + tent.along.x * along * tent.halfLength + tent.across.x * across * tent.halfWidth,
        z: tent.z + tent.along.z * along * tent.halfLength + tent.across.z * across * tent.halfWidth
    });
    const corners = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
    corners.forEach((c, i) => line(c, corners[(i + 1) % 4], [120, 150, 110]));
    disc(C.fire.at.x, C.fire.at.z, 0.35, [255, 150, 60]);
    disc(0, 0, 0.3, [240, 240, 240]);
    const file = path.join(OUT, 'map.png');
    await writeFile(file, png(SIDE, SIDE, rgb));
    console.log(`map: ${world.woods.trunks.length} trunks (${world.woods.trunks.filter((t) => t.near).length} near, pale). The seat is the white dot and the fire is up. Brown is where the fire holds a figure (full, and at a quarter), blue where the beam does when it points up and right, and the two red rings are where figures begin -> ${file}`);
}

// ---- Run --------------------------------------------------------------------------

await mkdir(OUT, { recursive: true });
const started = Date.now();
if (want('figure')) await drawFigure();
const world = buildWorld();
console.log(`world: ${world.woods.trunks.length} trunks, ${world.woodsView.triangles} tree triangles, the beam holds to ${LT.holdRange(C).toFixed(1)} m`);
if (want('map')) await drawMap(world);
if (want('proof')) {
    await drawProof(world, 'wide', WIDE, 300, 4);
    await drawProof(world, 'tall', TALL, 520, 8);
}
if (want('camp')) await drawCamp(world);
if (want('stranger')) await drawStrangers(world);
if (want('walk')) await drawWalk();
if (want('trailcam')) await drawTrailcam();
if (want('nearer')) await drawNearer(world);
if (want('close')) await drawClose(world);
if (want('found')) await drawFound(world);
if (want('tallest')) await drawTallest(world);
if (want('hand')) await drawHand(world);
if (want('arm')) await drawArm(world);
if (want('woods')) await drawWoods(world);
if (want('horizon')) await drawHorizon(world);
if (want('night')) await drawNight(world);
if (want('air')) await drawAir(world);
if (want('dusk')) await drawDusk(world);
if (want('play')) await drawPlay(world);
if (want('storm')) await drawStorm(world);
if (want('knock')) await drawKnock(world);
if (want('dress')) await drawDress(world);
if (want('eyes')) await drawEyes(world);
if (want('fright')) await drawFright(world);
if (want('faces')) await drawFaces(world);
if (want('burn')) await drawBurn(world);
if (want('share')) await drawShare(world);
if (want('full')) await drawFull(world);
console.log(`done in ${((Date.now() - started) / 1000).toFixed(1)} s`);
