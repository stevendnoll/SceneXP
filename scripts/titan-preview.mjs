// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * titan-preview.mjs - the titan and the game camera's key frames, drawn for
 * checking by eye without a browser (the "a preview renderer beats guessing"
 * lesson). Run it after changing the skeleton, the walk, the lens, the seat,
 * or the fog, before anyone sees it in a browser.
 *
 *   npm run build && node --experimental-vm-modules scripts/titan-preview.mjs
 *
 * Writes to specs/titan/previews/ (git-ignored):
 *
 *   builds.png        every kind of titan, standing and mid-stride, beside a
 *                     light mast, an airliner and a person, with no fog
 *   stride.png        one step of the walker in ten frames, from the side
 *   rise-walker.png   a titan climbing out of the ground in twelve moments,
 *   rise-apex.png     from its front left and from its side
 *   poses.png         a walker in every pose the rules hold: closing its
 *                     feet, standing, wound up, struck, down on each knee,
 *                     and each of the three falls part way and at rest
 *   frames-wide.png   the game camera's own frame at each stage of an
 *   frames-tall.png   arrival and at the line, on a wide screen and on a
 *                     phone held upright
 *   reload-wide.png   the gun through a reload, in six moments (TASKS T3)
 *   reload-tall.png
 *   weapons-wide.png  the rockets icon as it hangs (new, half gone, nearly
 *   weapons-tall.png  gone), its emblem close up, and the gun with and
 *                     without the rockets on it (TASKS T4)
 *   setting-wide.png  the place from the seat (TASKS E1): at rest in the
 *   setting-tall.png  opening's light, the gun at each limit, at rest in
 *                     the storm, in a flash of lightning, and with the fog
 *                     off
 *   wheel-wide.png    the wheel at each of its two places, from the seat
 *   map.png           the airfield from above, with every lane on it
 *   ambient-wide.png  the background's own shapes (TASKS E3): a neighboring
 *                     gun in its sandbags, the fighter, the transport, the
 *                     wreckage and its column, a searchlight and the
 *                     windsock, and the line as it is from the seat
 *   t6-wide.png       the dressed world from the seat (TASKS T6): at rest, a
 *   t6-tall.png       titan at the line over the forward posts, and the gun
 *                     at each limit
 *   flanks-wide.png   the sky, the far horizon and the rest of the line:
 *   flanks-tall.png   the gun at each limit, the sky over the city, the
 *                     storm, and the sight zoomed in. The sky's things are
 *                     unlit on the page and lit here, so judge their
 *                     shapes, sizes and places, and not their shading
 *   landmarks.png     what stands on the airfield (TASKS T6): an airliner,
 *                     a mast and a truck, each standing and flattened, the
 *                     tower, a hangar and the fuel farm, and the runway's
 *                     number from the seat. Each part is drawn as a mesh of
 *                     its own, since this rasterizer draws neither an
 *                     instanced mesh nor a vertex color
 *   sky-wide.png      the warship in the bay and the bombers high over
 *   sky-tall.png      (2026-11-25): at rest with a flight going away, the
 *                     warship turned to and zoomed in on, the flight
 *                     overhead, the contrails lingering, and the storm.
 *                     Each contrail is a see-through ribbon here at one
 *                     opacity, where the page fades each point of it
 *   cameo-wide.png    the visitor's own avatar in the trench (TASKS T12),
 *   cameo-tall.png    from the seat with the gun: at ease, aiming with the
 *                     line, turned round to wave, the win's pump, and two
 *                     close views of its rifle in its fists
 *   strike-wide.png   an air strike in seven moments, from the flare going
 *   strike-tall.png   down to the dust standing. The flare, the smoke and
 *                     the blasts are soft additive squares on the page,
 *                     which this rasterizer cannot draw, so each is a plain
 *                     ball of the size it has at that moment: right for
 *                     size, place and framing, and nothing like the look.
 *
 * A small software rasterizer with a depth buffer (scripts/preview-raster.mjs)
 * over the real three.js objects the page builds, so the shapes, the sizes
 * and the framing are exact. THE FOG HERE IS A STAND-IN: each object is
 * tinted toward the fog's color by its own distance, all at once, where the
 * page fogs every pixel. It shows roughly what each stage hides. It is not
 * the look. Light is rough too. Fog, color and motion are judged in a
 * browser.
 *
 * The rasterizer does not clip at the camera, so the frames are built from
 * things in front of the seat only: the plain as strips, and the landmarks
 * as plain boxes at the game's own places.
 */

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadRealThree } from '../tests/helpers/real-three.mjs';
import { render, png, place } from './preview-raster.mjs';

const THREE = await loadRealThree();
globalThis.THREE = THREE;
const { TITAN_CONFIG: C } = await import('../www/titan/js/config.js');
const { visibility, fogAt, buildLanes, laneById, walkedAtRange } = await import('../www/titan/js/field.js');
const { buildOf, jointsOf } = await import('../www/titan/js/rig.js');
const { placeWalker, placeStanding, risePlacement, settlePlacement, walkPlacement } = await import('../www/titan/js/gait.js');
const { fovFor, aimCamera, zoomedFov, skyRise } = await import('../www/titan/js/stage.js');
const BD = await import('../www/titan/js/backdrop.js');
const LN = await import('../www/titan/js/line.js');
const { landHalf, barSpots, stripeSpots, barricadeSpots, mastSpots, runwayMarks, ridgeParts } = await import('../www/titan/js/world.js');
const L = await import('../www/titan/js/landmarks.js');
const { partGeometry, lumpOf } = await import('../www/titan/js/landmarkview.js');
const { shipAt } = await import('../www/titan/js/sea.js');
const { soldierSpots, trenchBags, trenchParts } = await import('../www/titan/js/soldiers.js');
const { createCityView } = await import('../www/titan/js/cityview.js');
const { wheelSite, ruined } = await import('../www/titan/js/skyline.js');
const { lookAt, flashed, weatherAt } = await import('../www/titan/js/weather.js');
const { laneOf } = await import('../www/titan/js/titans.js');
const { createAmbientView } = await import('../www/titan/js/ambientview.js');
const { sandbagSpots, gunPoint } = await import('../www/titan/js/ambient.js');
const { createTitan, stepTitan, hurtTitan, poseOf } = await import('../www/titan/js/titans.js');
const { createTitanView } = await import('../www/titan/js/titanview.js');
const { createGunView } = await import('../www/titan/js/gunview.js');
const { burstAt } = await import('../www/titan/js/effects.js');
const { createStrikeView, cuesOf, timesOf, flareSize } = await import('../www/titan/js/airstrike.js');
const { createWeaponView, PICKUPS } = await import('../www/titan/js/weaponview.js');
const { iconPoint } = await import('../www/titan/js/pickups.js');
const { createPerson } = await import('../www/shared/js/people-1.0.0.js');
const { moteAt, splashOf, breachOf, footfallOf, climbDustOf, fallOf } = await import('../www/titan/js/motes.js');
const NV = await import('../www/titan/js/navy.js');
const FF = await import('../www/titan/js/farfight.js');
const BM = await import('../www/titan/js/bombers.js');
const BR = await import('../www/titan/js/breach.js');
const { cityGround, landPositions } = { ...(await import('../www/titan/js/skyline.js')), ...(await import('../www/titan/js/world.js')) };
const { aimDirection } = await import('../www/titan/js/stage.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'specs', 'titan', 'previews');
const FOG = C.fog.color;
const bgOf = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];

/** The stand-in fog: its color and its two distances. The config's own
 *  unless a look (weather.js) says otherwise. */
let HAZE = { color: FOG, near: C.fog.near, far: C.fog.far };

/** `color` as it shows through the stand-in fog at `distance`. */
function fogged(color, distance) {
    const k = visibility(distance, HAZE);
    let out = 0;
    for (const shift of [16, 8, 0]) {
        const far = (HAZE.color >> shift) & 255;
        const near = (color >> shift) & 255;
        out |= Math.round(far + (near - far) * k) << shift;
    }
    return out;
}

/**
 * `color` as it shows through the stand-in fog at a `distance` and a
 * `height`: the bank below, and only haze above it (field.js fogAt).
 */
function foggedAt(color, distance, height) {
    const k = 1 - fogAt(distance, height, { near: HAZE.near, far: HAZE.far, bank: C.fog.bank });
    let out = 0;
    for (const shift of [16, 8, 0]) {
        const far = (HAZE.color >> shift) & 255;
        const near = (color >> shift) & 255;
        out |= Math.round(far + (near - far) * k) << shift;
    }
    return out;
}

function box(w, h, d, color, x, y, z) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
    mesh.position.set(x, y, z);
    return mesh;
}

const lanes = buildLanes(C);
const lane = laneById(lanes, 3);

// ---- builds.png: every kind, standing and mid-stride ----------------------

async function drawBuilds() {
    const kinds = Object.keys(C.titans.kinds);
    const CELL = { w: 300, h: 380 };
    const sheet = new Uint8Array(CELL.w * 2 * kinds.length * CELL.h * 3).fill(255);
    const sheetW = CELL.w * 2 * kinds.length;
    kinds.forEach((kind, k) => {
        const build = buildOf(kind, C.titans);
        [false, true].forEach((striding, s) => {
            const root = new THREE.Group();
            root.add(box(400, 2, 400, 0xb8a58c, 0, -1, 0));
            const titan = createTitanView(build, C);
            const flat = { heading: 0, from: { x: 0, z: -400 }, dir: { x: 0, z: 1 }, length: 800 };
            const placed = striding
                ? placeWalker(build, flat, 400 + build.step * 0.3, C.gait)
                : placeStanding(build, flat, 400, C.gait);
            // Up close, so the seams are their own color.
            titan.apply(placed.pose, { ...placed.place, x: 0, z: 0 });
            titan.seam.color.setHex(C.titans.look.seam);
            root.add(titan.group);
            // A light mast and an airliner, the airfield's own rulers.
            const p = C.world.masts;
            root.add(box(p.shaft, p.height, p.shaft, p.color, 46, p.height / 2, 0));
            root.add(box(p.head, p.shaft, p.shaft, p.color, 46, p.height - p.shaft / 2, 0));
            const a = C.world.airliner;
            root.add(box(a.body, a.body, a.length, a.color, -48, a.belly + a.body / 2, 6));
            root.add(box(a.wing, 0.9, a.chord, a.color, -48, a.belly + a.body * 0.3, 8));
            root.add(box(0.9, a.fin, a.finLength, a.color, -48, a.belly + a.body + a.fin / 2, 6 - (a.length - a.finLength) / 2));
            root.add(createPerson({ x: -36, z: 22, rotationY: 0 }));
            const cam = new THREE.PerspectiveCamera(30, CELL.w / CELL.h, 1, 2000);
            // Further back for a taller kind, so its head and anything on
            // it are in the cell.
            const back = Math.max(1, build.height / 105);
            cam.position.set(150 * back, 60 * back, 330 * back);
            cam.lookAt(0, build.height * 0.5, 0);
            place(sheet, sheetW, render(root, cam, CELL.w, CELL.h, { bg: [226, 214, 196] }), CELL.w, CELL.h, k * 2 + s, 0);
        });
    });
    const file = path.join(OUT, 'builds.png');
    await writeFile(file, png(sheetW, CELL.h, sheet));
    console.log(`builds: ${kinds.join(', ')}, each standing then striding -> ${file}`);
}

// ---- stride.png: one step from the side ------------------------------------

async function drawStride() {
    const build = buildOf('walker', C.titans);
    const CELL = { w: 200, h: 300 };
    const N = 10;
    const sheet = new Uint8Array(CELL.w * N * CELL.h * 3).fill(255);
    const flat = { heading: 0, from: { x: 0, z: 0 }, dir: { x: 0, z: 1 }, length: 800 };
    for (let i = 0; i < N; i++) {
        const root = new THREE.Group();
        root.add(box(60, 2, 400, 0xb8a58c, 0, -1, 0));
        const titan = createTitanView(build, C);
        const walked = build.step * (2 + i / N);
        const placed = placeWalker(build, flat, walked, C.gait);
        titan.apply(placed.pose, placed.place);
        titan.seam.color.setHex(C.titans.look.seam);
        root.add(titan.group);
        const cam = new THREE.PerspectiveCamera(24, CELL.w / CELL.h, 1, 2000);
        // From the titan's left, following the middle of the step.
        cam.position.set(340, 50, build.step * 2.5);
        cam.lookAt(0, 50, build.step * 2.5);
        place(sheet, CELL.w * N, render(root, cam, CELL.w, CELL.h, { bg: [226, 214, 196] }), CELL.w, CELL.h, i, 0);
    }
    const file = path.join(OUT, 'stride.png');
    await writeFile(file, png(CELL.w * N, CELL.h, sheet));
    console.log(`stride: one walker step in ${N} frames, from its left -> ${file}`);
}

// ---- rise.png: a titan climbing out of the ground ---------------------------

/** One climb in twelve moments, from its front left and from its side. The
 *  ground is drawn, so what is under it is hidden as it is in the game. */
async function drawRise(kind = 'walker') {
    const build = buildOf(kind, C.titans);
    const CELL = { w: 230, h: 260 };
    const SHARES = [0.02, 0.12, 0.22, 0.3, 0.4, 0.5, 0.6, 0.7, 0.78, 0.86, 0.94, 1];
    const sheetW = CELL.w * SHARES.length;
    const sheet = new Uint8Array(sheetW * CELL.h * 2 * 3).fill(255);
    const flat = { heading: 0, from: { x: 0, z: 0 }, dir: { x: 0, z: 1 }, length: 800, steps: 20 };
    const h = build.height;
    SHARES.forEach((share, i) => {
        for (const row of [0, 1]) {
            const root = new THREE.Group();
            // All of the ground is in front of the camera (this rasterizer
            // does not clip at it), and thick, so it hides what is under it.
            if (row === 0) root.add(box(h * 6, h * 3, h * 6, 0xb8a58c, -h * 1.4, -h * 1.5, -h * 1.0));
            else root.add(box(h * 5, h * 3, h * 8, 0xb8a58c, 0, -h * 1.5, 0));
            const titan = createTitanView(build, C);
            const placed = risePlacement(build, flat, share, C.gait);
            titan.apply(placed.pose, placed.place);
            titan.seam.color.setHex(C.titans.look.seam);
            for (const blot of Object.values(titan.blots)) blot.visible = false;
            root.add(titan.group);
            const cam = new THREE.PerspectiveCamera(34, CELL.w / CELL.h, 1, 4000);
            if (row === 0) cam.position.set(h * 1.9, h * 0.6, h * 2.4);
            else cam.position.set(h * 3.2, h * 0.35, 0);
            cam.lookAt(0, h * 0.34, row === 0 ? 0 : h * 0.1);
            place(sheet, sheetW, render(root, cam, CELL.w, CELL.h, { bg: [226, 214, 196] }), CELL.w, CELL.h, i, row);
        }
    });
    const file = path.join(OUT, `rise-${kind}.png`);
    await writeFile(file, png(sheetW, CELL.h * 2, sheet));
    console.log(`rise-${kind}: a climb at ${SHARES.join(', ')} of the way, from its front left and from its left -> ${file}`);
}

// ---- poses.png: every pose the rules hold ----------------------------------

/** A titan put through the rules until it is in the state asked for. */
function posed(kind, make) {
    const titan = createTitan(1, { kind, lane: 3 }, C, C.difficulty.medium, { risen: true });
    make(titan, (seconds) => { for (let i = 0; i < Math.round(seconds * 60); i++) stepTitan(titan, 1 / 60, C, []); });
    return titan;
}

const atLine = (titan) => { titan.walked = titan.lane.length; titan.state = 'waiting'; titan.t = 0; };
const kneel = (down, u) => (titan, run) => {
    titan.walked = (9 + u) * titan.build.step;
    hurtTitan(titan, { amount: titan.need, zone: 'knee', side: down, cause: 'mg' }, C, []);
    run(2);
};
const fall = (zone, cause, share, away = 1) => (titan, run) => {
    titan.walked = 9.3 * titan.build.step;
    hurtTitan(titan, { amount: 1e9, zone, cause, away }, C, []);
    run(titan.fall.seconds * Math.sqrt(share));
};

const POSES = [
    ['closing', (t) => { t.walked = t.lane.length - t.build.step * 0.3; }],
    ['standing', atLine],
    ['wound up', (t, run) => { atLine(t); t.state = 'windup'; run(C.strike.windup * 0.8); }],
    ['striking', (t, run) => { atLine(t); t.state = 'striking'; run(C.strike.swing * 0.97); }],
    ['kneel, good foot', kneel('R', 0.3)],
    ['kneel, struck foot', kneel('L', 0.3)],
    ['kneel at line', (t, run) => { atLine(t); hurtTitan(t, { amount: t.need, zone: 'knee', side: 'L', cause: 'mg' }, C, []); run(2); }],
    ['crumple 40%', fall('knee', 'mg', 0.4)],
    ['crumple 75%', fall('knee', 'mg', 0.75)],
    ['crumple', fall('knee', 'mg', 1)],
    ['topple 60%', fall('head', 'mg', 0.6)],
    ['topple', fall('head', 'mg', 1)],
    ['blast 60%', fall('body', 'air', 0.6)],
    ['blast', fall('body', 'air', 1)]
];

async function drawPoses(kind = 'walker') {
    const CELL = { w: 260, h: 300 };
    const COLS = 7;
    const rows = Math.ceil(POSES.length / COLS);
    const sheetW = CELL.w * COLS;
    const sheet = new Uint8Array(sheetW * CELL.h * rows * 3).fill(255);
    POSES.forEach(([, make], i) => {
        const titan = posed(kind, make);
        const placed = poseOf(titan, C);
        const root = new THREE.Group();
        const at = { x: placed.place.x, z: placed.place.z };
        root.add(box(700, 2, 700, 0xb8a58c, 0, -1, 0));
        const view = createTitanView(titan.build, C);
        // Drawn about its own lane end, so every cell has the same camera.
        const end = titan.lane.to;
        view.apply(placed.pose, { ...placed.place, x: placed.place.x - end.x, z: placed.place.z - end.z });
        view.seam.color.setHex(C.titans.look.seam);
        for (const blot of Object.values(view.blots)) blot.visible = false;
        root.add(view.group);
        const h = titan.build.height;
        const cam = new THREE.PerspectiveCamera(34, CELL.w / CELL.h, 1, 4000);
        // From its front left, a little above the plain. The titan faces +Z
        // here (lane three runs straight at the gun).
        const dx = at.x - end.x;
        const dz = at.z - end.z;
        cam.position.set(dx + h * 2.1, h * 0.55, dz + h * 2.3);
        cam.lookAt(dx, h * 0.36, dz);
        place(sheet, sheetW, render(root, cam, CELL.w, CELL.h, { bg: [226, 214, 196] }), CELL.w, CELL.h, i % COLS, Math.floor(i / COLS));
    });
    const file = path.join(OUT, `poses-${kind}.png`);
    await writeFile(file, png(sheetW, CELL.h * rows, sheet));
    console.log(`poses-${kind}: ${POSES.map(([label]) => label).join(' | ')} -> ${file}`);
}

// ---- frames: the game camera's own view -------------------------------------

/**
 * The battlefield in front of the seat, as plain meshes, fog tinted: the
 * airfield of TASKS E1. `city` adds the fallen city, for a frame the fog is
 * off in or a flash shows it in, and `wheel` names which of its two places
 * the wheel stands at.
 */
function battlefield({ city = false, wheel = null, reach = 700, down = [], heightOf = (tower) => tower.stands, crews = true } = {}) {
    const root = new THREE.Group();
    const W = C.world;
    // The land and the bay, in strips across, each tinted by its distance.
    for (let z = 12; z < reach; z += 24) {
        const mid = z + 12;
        const left = landHalf(mid, -1, C);
        const right = landHalf(mid, 1, C);
        root.add(box(left + right, 0.2, 24, fogged(W.ground.color, mid), (right - left) / 2, -0.1, -mid));
        root.add(box(900, 0.2, 24, fogged(C.sea.color, Math.hypot(mid, left + 200)), -left - 450, C.sea.level, -mid));
        root.add(box(900, 0.2, 24, fogged(C.sea.color, Math.hypot(mid, right + 200)), right + 450, C.sea.level, -mid));
        root.add(box(W.runway.half * 2, 0.1, 24, fogged(W.runway.color, mid), 0, 0.1, -mid));
    }
    // The bay beside and a little behind the gun.
    for (const side of [-1, 1]) {
        const half = landHalf(0, side, C);
        root.add(box(900, 0.2, 60, C.sea.color, side * (half + 450), C.sea.level, 18));
        root.add(box(half, 0.2, 60, W.ground.color, side * half / 2, -0.1, 18));
    }
    // What is poured and painted (T6): the apron and taxiways, the craters,
    // and the runway's paint over them.
    for (const p of L.pavedSpots(W)) {
        const near = Math.max(14, -p.z - p.length / 2);
        const far = Math.min(reach, -p.z + p.length / 2);
        if (far <= near) continue;
        root.add(box(p.width, 0.1, far - near, fogged(p.color, (near + far) / 2), p.x, 0.05, -(near + far) / 2));
    }
    for (const c of L.craterSpots(W, (depth, side) => landHalf(depth, side, C))) {
        if (-c.z > reach) continue;
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 9), new THREE.MeshLambertMaterial({ color: fogged(W.craters.color, -c.z) }));
        disc.position.set(c.x, 0.16, c.z);
        disc.rotation.y = c.turn;
        disc.scale.set(c.width, 0.1, c.length);
        root.add(disc);
    }
    for (const mark of runwayMarks(W)) {
        if (-mark.z > reach) continue;
        root.add(box(mark.width, 0.1, mark.length, fogged(W.runway.paint, -mark.z), mark.x, 0.25, mark.z));
    }
    // The landmarks, as landmarks.js makes them (T6). `down` names what a
    // titan has already flattened, as `airliner3` or `mast0`.
    const fallen = (name) => down.includes(name);
    const a = W.airliner;
    barricadeSpots(W.barricade).forEach((spot, i) => {
        root.add(thing(L.airlinerParts(a, fallen(`airliner${i}`)), fogged(a.color, Math.hypot(spot.x, spot.z)), spot.x, spot.z, spot.turn));
    });
    const m = W.masts;
    mastSpots(m).forEach((spot, i) => {
        root.add(thing(L.mastParts(m, fallen(`mast${i}`)), fogged(m.color, Math.hypot(spot.x, spot.z)), spot.x, spot.z, fallen(`mast${i}`) ? -Math.PI / 2 : 0));
    });
    W.trucks.forEach((truck, i) => {
        const one = thing(L.truckParts(W.truck, fallen(`truck${i}`)), fogged(W.truck.color, Math.hypot(truck.x, truck.z)), truck.x, truck.z, truck.turn);
        one.position.y = truck.y || 0;
        // A truck up on the berm beside the seat is behind the lens at rest.
        if (!truck.y) root.add(one);
    });
    const t = W.tower;
    const towerColor = fogged(t.color, Math.hypot(t.x, t.z));
    root.add(thing(L.towerParts(t), towerColor, t.x, t.z));
    root.add(thing(L.cabParts(t), fogged(t.glass, Math.hypot(t.x, t.z)), t.x, t.z));
    for (const h of W.hangars) {
        root.add(thing(L.hangarParts(W.hangar), fogged(W.hangar.color, Math.hypot(h.x, h.z)), h.x, h.z, 0, [h.width, h.height, h.depth]));
    }
    for (const tank of W.tanks) root.add(thing(L.tankParts(W.tank), fogged(W.tank.color, Math.hypot(tank.x, tank.z)), tank.x, tank.z));
    // The ship, and the soldiers of the forward posts with their sandbags.
    {
        const ship = shipAt(0, C.weather.sea.calm, C);
        const hull = thing(L.shipParts(C.sea.ship), fogged(C.sea.ship.color, Math.hypot(ship.x, ship.z)), ship.x, ship.z, -ship.heading);
        hull.position.y = ship.y;
        hull.rotation.order = 'YXZ';
        hull.rotation.set(ship.pitch, -ship.heading, -ship.roll);
        root.add(hull);
        const S = W.soldiers;
        const T = S.trench;
        // The trench's lining (the berm's cut is drawn with the berm, below).
        for (const part of trenchParts(S, W.ridge.top)) root.add(box(part.width, part.height, part.depth, part.color, part.x, part.y, part.z));
        for (const bag of trenchBags(S, W.ridge.top, soldierSpots(C))) {
            const mesh = box(T.bag[0], T.bag[1], T.bag[2], T.sand, bag.x, bag.y, bag.z);
            mesh.rotation.y = bag.turn;
            root.add(mesh);
        }
        // The soldiers: the shared figure, sunk into the trench. (The page
        // draws them through the crowd part, with rifles.)
        for (const spot of crews ? soldierSpots(C) : []) {
            const who = createPerson({ role: 'soldier', x: spot.x, z: spot.z, rotationY: spot.ry, shirtColor: S.look.shirt, sleeveColor: S.look.shirt, pantsColor: S.look.pants, hairStyle: 'buzz' });
            who.position.y = spot.y;
            root.add(who);
        }
    }
    // The wheel and, when asked for, the city: the page's own meshes, each
    // tinted as a whole by its distance.
    const view = createCityView(new THREE.Group(), C, { wheel });
    const site = wheelSite(C, wheel || C.city.wheel.site);
    const wheelColor = fogged(C.city.wheel.color, site.range);
    view.wheel.traverse((o) => { if (o.isMesh) o.material.color.setHex(wheelColor); });
    view.pier.material.color.setHex(fogged(W.seawall.color, site.range));
    root.add(view.wheel, view.pier);
    // The city, a slab of each tower at a time, since the fog is a bank
    // and what a tower shows depends on how high up it you look. (The
    // rasterizer tints a whole mesh one color, so one mesh will not do.)
    if (city) {
        const SLAB = 30;
        ruined(C).forEach((tower, index) => {
            const far = Math.hypot(tower.x, tower.z);
            const stands = heightOf({ ...tower, index });
            for (let low = 0; low < stands; low += SLAB) {
                const tall = Math.min(SLAB, stands - low);
                const tint = foggedAt(C.city.dark, far, tower.base + low + tall / 2);
                if (tint === HAZE.color) continue;
                root.add(box(tower.w, tall, tower.d, tint, tower.x, tower.base + low + tall / 2, tower.z));
            }
        });
    }
    // The berm with the trench cut into it, and the parapet, ahead of the
    // seat only (the rasterizer does not clip at the camera).
    const r = W.ridge;
    for (const part of ridgeParts(W)) {
        const z0 = part.z - part.depth / 2;
        const z1 = Math.min(part.z + part.depth / 2, -1);
        if (z1 <= z0) continue;
        root.add(box(part.width, part.height, z1 - z0, part.color, part.x, part.y, (z0 + z1) / 2));
    }
    const wall = W.parapet;
    root.add(box(wall.half * 2 + wall.thick, wall.height, wall.thick, wall.color, 0, r.top + wall.height / 2, wall.front));
    return root;
}

// ---- setting: the place, from the seat ---------------------------------------

const hexOf = (c) => (Math.round(c[0] * 255) << 16) | (Math.round(c[1] * 255) << 8) | Math.round(c[2] * 255);

/** The stand-in fog for a look (weather.js lookAt, with or without a flash). */
function hazeOf(look, on = true) {
    return { color: hexOf(look.fog), near: on ? look.near : 1e6, far: on ? look.far : 2e6 };
}

/** A titan of `kind` walked down lane `id` to `distance` meters, tinted. */
/** What the line is told of that titan (main.js `watched`): out of the
 *  ground, how far, and its chest, to turn toward (soldiers.js turnFor). */
function toldOf(kind, id, distance) {
    const build = buildOf(kind, C.titans);
    const own = laneOf(kind, id, C);
    const walked = walkedAtRange(own, distance);
    const steps = Math.floor(walked / build.step);
    const placed = placeWalker(build, own, (steps + C.qa.stride) * build.step, C.gait);
    const j = jointsOf(build, placed.pose, placed.place);
    const chest = [0, 1, 2].map((k) => (j.waist[k] + j.neckBase[k]) / 2);
    return { living: true, out: true, range: distance, chest };
}

function titanAt(kind, id, distance) {
    const build = buildOf(kind, C.titans);
    const own = laneOf(kind, id, C);
    const view = createTitanView(build, C);
    const walked = walkedAtRange(own, distance);
    const steps = Math.floor(walked / build.step);
    const placed = placeWalker(build, own, (steps + C.qa.stride) * build.step, C.gait);
    view.apply(placed.pose, placed.place);
    view.stone.color.setHex(fogged(C.titans.look.stone, distance));
    for (const blot of Object.values(view.blots)) blot.visible = false;
    return view.group;
}

const SETTING = [
    { label: 'at rest, the opening', yaw: 0, look: lookAt(0, C), city: true, titans: [['walker', 3, 375]] },
    { label: 'left limit', yaw: -65, look: lookAt(0, C), city: true, titans: [['strider', 1, 300]] },
    { label: 'right limit', yaw: 65, look: lookAt(0, C), city: true, titans: [['walker', 5, 300]] },
    { label: 'at rest, the storm', yaw: 0, look: lookAt(1, C), city: true, titans: [['walker', 3, 375], ['brute', 4, 520]] },
    { label: 'a flash', yaw: 0, look: flashed(lookAt(1, C), 0.7, C.weather), city: true, titans: [['walker', 3, 375], ['brute', 4, 640], ['walker', 1, 690]] },
    { label: 'the fog as it was', yaw: 0, look: lookAt(0, C), fog: true, city: true, titans: [['walker', 3, 375]] }
];

function seatCamera(aspect, yaw, pitch = 0) {
    const cam = new THREE.PerspectiveCamera(fovFor(aspect, C.lens), aspect, C.lens.near, C.lens.far);
    cam.position.set(0, C.seat.eyeHeight, 0);
    cam.rotation.order = 'YXZ';
    aimCamera(cam, yaw * Math.PI / 180, pitch);
    return cam;
}

async function drawSetting(name, aspect, cellH, frames = SETTING, file = `setting-${name}.png`) {
    const CELL = { w: Math.round(cellH * aspect), h: cellH };
    const COLS = Math.min(frames.length, aspect > 1 ? 3 : 6);
    const rows = Math.ceil(frames.length / COLS);
    const sheetW = CELL.w * COLS;
    const sheet = new Uint8Array(sheetW * CELL.h * rows * 3).fill(255);
    frames.forEach((f, i) => {
        HAZE = hazeOf(f.look, f.fog === undefined ? C.fog.on !== false : f.fog);
        const root = battlefield({ city: f.city !== false, wheel: f.wheel || null, reach: 760, down: f.down || [] });
        for (const [kind, id, distance] of f.titans || []) root.add(titanAt(kind, id, distance));
        const cam = seatCamera(aspect, f.yaw, (f.pitch || 0) * Math.PI / 180);
        root.add(cam);
        place(sheet, sheetW, render(root, cam, CELL.w, CELL.h, { bg: bgOf(HAZE.color), shadows: false }), CELL.w, CELL.h, i % COLS, Math.floor(i / COLS));
    });
    HAZE = { color: FOG, near: C.fog.near, far: C.fog.far };
    const out = path.join(OUT, file);
    await writeFile(out, png(sheetW, CELL.h * rows, sheet));
    console.log(`${file}: ${frames.map((f) => f.label).join(' | ')} -> ${out}`);
}

// The dressed world (TASKS T6): at rest, a titan at the line with what it
// flattened behind it, and the gun at each limit.
const DRESSED = [
    { label: 'at rest, a walker beyond the airliners', yaw: 0, look: lookAt(0, C), city: true, titans: [['walker', 3, 375]] },
    { label: 'a walker at the line, what it walked through flattened', yaw: 0, pitch: -6, look: lookAt(0.5, C), city: true, titans: [['walker', 3, 92]], down: ['airliner3', 'truck0', 'truck1'] },
    { label: 'turned a little left: the trench, a walker at the line in lane 2', yaw: -26, pitch: -4, look: lookAt(0, C), city: true, titans: [['walker', 2, 118]], down: ['airliner1', 'airliner2', 'truck2'] },
    { label: 'left limit: the ship, a strider through the barricade', yaw: -65, look: lookAt(0, C), city: true, titans: [['strider', 1, 200]], down: ['airliner0', 'mast0'] },
    { label: 'right limit: the apron, a walker through the barricade', yaw: 65, look: lookAt(0, C), city: true, titans: [['walker', 5, 230]], down: ['airliner6', 'airliner5', 'mast5', 'truck5'] }
];

const WHEELS = [
    { label: 'near, at rest', yaw: 0, look: lookAt(0, C), wheel: 'near', titans: [['walker', 5, 380]] },
    { label: 'near, turned to it', yaw: 40, pitch: 6, look: lookAt(0, C), wheel: 'near', titans: [['walker', 5, 380]] },
    { label: 'near, the storm', yaw: 40, pitch: 6, look: lookAt(1, C), wheel: 'near', titans: [['walker', 5, 380]] },
    { label: 'far, at rest', yaw: 0, look: lookAt(0, C), wheel: 'far', titans: [['walker', 5, 380]] },
    { label: 'far, turned to it', yaw: 40, pitch: 6, look: lookAt(0, C), wheel: 'far', titans: [['walker', 5, 380]] },
    { label: 'far, the storm', yaw: 40, pitch: 6, look: lookAt(1, C), wheel: 'far', titans: [['walker', 5, 380]] }
];

// ---- ambient: the background's own shapes ------------------------------------

/** The background's solid things, with what the rasterizer cannot draw (its
 *  instanced pools) taken out and the sandbags put back as plain boxes. */
function ambientShapes() {
    const root = new THREE.Group();
    const view = createAmbientView(root, C);
    for (const hidden of [view.sandbags, view.birds, view.glows, view.smoke, view.embers, view.tracers.mesh, view.sparks.mesh]) hidden.visible = false;
    for (const one of view.lights) one.beam.visible = false;
    const G = C.ambient.guns;
    C.ambient.guns.spots.forEach((_, index) => {
        for (const bag of sandbagSpots(index, C)) {
            const mesh = box(G.bag[0], G.bag[1], G.bag[2], G.sand, bag.x, C.world.ridge.top + G.bag[1] / 2, bag.z);
            mesh.rotation.y = bag.turn;
            root.add(mesh);
        }
    });
    return { root, view };
}

async function drawAmbient() {
    const CELL = { w: 420, h: 300 };
    const COLS = 3;
    const cells = [];
    const shot = (root, from, to, fov = 34) => {
        const cam = new THREE.PerspectiveCamera(fov, CELL.w / CELL.h, 0.5, 4000);
        cam.position.set(from[0], from[1], from[2]);
        cam.lookAt(to[0], to[1], to[2]);
        root.add(cam);
        cells.push(render(root, cam, CELL.w, CELL.h, { bg: [226, 214, 196] }));
    };
    // A neighboring gun, from in front of it and a little to one side.
    {
        const { root, view } = ambientShapes();
        root.add(box(60, 0.4, 30, C.world.ridge.color, 0, C.world.ridge.top - 0.2, -4));
        view.guns[1].cradle.rotation.set(0.25, -0.4, 0);
        const at = gunPoint(1, C);
        root.add(createPerson({ x: at[0] + 3.2, z: at[2] + 1.2, rotationY: Math.PI }).translateY(C.world.ridge.top));
        shot(root, [at[0] - 6, at[1] + 3.5, at[2] - 11], [at[0], at[1] - 0.2, at[2]]);
    }
    // The fighter, and the transport, each with a person's height beside it.
    for (const [which, far] of [['fighters', 34], ['transport', 70]]) {
        const { root, view } = ambientShapes();
        const plane = which === 'fighters' ? view.fighters[0] : view.transport;
        plane.visible = true;
        plane.position.set(0, 40, -200);
        plane.rotation.set(0, 0, 0);
        root.add(box(0.6, 1.8, 0.6, 0x5b6348, 0, 40 - 3, -200));
        shot(root, [far * 0.8, 40 + far * 0.45, -200 + far], [0, 40, -200]);
    }
    // The wreckage in the air, and the column where it lands.
    {
        const { root, view } = ambientShapes();
        root.add(box(400, 0.2, 400, C.sea.color, -300, C.sea.level, -250));
        view.chunk.visible = true;
        view.chunk.position.set(-270, 40, -250);
        view.chunk.rotation.set(0.8, 0.5, 0);
        // The splash, two seconds after it went in: every mote as a plain
        // ball of the size it has then (this rasterizer draws no soft
        // square), which is right for shape and size and not for the look.
        const at = [-300, C.sea.level, -250];
        for (const mote of splashOf(at, 1, C.motes.splash)) {
            const now = moteAt(mote, 2.0, 0.4);
            if (!now) continue;
            const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(now.size / 2, 0), new THREE.MeshLambertMaterial({ color: mote.color, flatShading: true }));
            ball.position.set(now.point[0], now.point[1], now.point[2]);
            root.add(ball);
        }
        root.add(box(0.6, 1.8, 0.6, 0x5b6348, -288, C.sea.level + 0.9, -244));
        shot(root, [-240, 30, -170], [-292, 18, -250]);
    }
    // A searchlight and the windsock.
    {
        const { root, view } = ambientShapes();
        root.add(box(300, 0.4, 120, C.world.ground.color, 0, -0.2, -40));
        const S = C.ambient.windsock;
        view.pivot.rotation.set(0, 0.1, -0.25);
        root.add(createPerson({ x: S.x + 2.5, z: S.z + 1, rotationY: Math.PI }));
        shot(root, [S.x - 4, 6, S.z - 22], [S.x + 2, 6, S.z]);
    }
    // The line, from the seat, turned to its right-hand limit.
    {
        const { root } = ambientShapes();
        const field = battlefield({ city: true, reach: 760 });
        root.add(field);
        const cam = seatCamera(CELL.w / CELL.h, 65, -4 * Math.PI / 180);
        root.add(cam);
        cells.push(render(root, cam, CELL.w, CELL.h, { bg: bgOf(FOG), shadows: false }));
    }
    const rows = Math.ceil(cells.length / COLS);
    const sheet = new Uint8Array(CELL.w * COLS * CELL.h * rows * 3).fill(255);
    cells.forEach((cell, i) => place(sheet, CELL.w * COLS, cell, CELL.w, CELL.h, i % COLS, Math.floor(i / COLS)));
    const out = path.join(OUT, 'ambient-wide.png');
    await writeFile(out, png(CELL.w * COLS, CELL.h * rows, sheet));
    console.log(`ambient: a neighboring gun | the fighter | the transport | wreckage and its column | the windsock | the line from the seat -> ${out}`);
}

// ---- landmarks: what stands on the airfield -------------------------------------

/** A thing's parts (landmarks.js), each as a mesh of its own, at a spot. */
function thing(parts, color, x = 0, z = 0, turn = 0, stretch = [1, 1, 1]) {
    const group = new THREE.Group();
    for (const part of parts) {
        const geometry = partGeometry(part);
        if (!geometry.getAttribute('normal')) geometry.computeVertexNormals();
        const tint = new THREE.Color(part.color === null || part.color === undefined ? color : part.color).multiplyScalar(part.tone);
        const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: tint }));
        mesh.position.set(part.at[0], part.at[1], part.at[2]);
        mesh.rotation.set(part.turn[0], part.turn[1], part.turn[2]);
        mesh.scale.set(part.size[0], part.size[1], part.size[2]);
        group.add(mesh);
    }
    group.position.set(x, 0, z);
    group.rotation.y = turn;
    group.scale.set(stretch[0], stretch[1], stretch[2]);
    return group;
}

async function drawLandmarks() {
    const CELL = { w: 460, h: 300 };
    const COLS = 3;
    const cells = [];
    const W = C.world;
    const ground = () => {
        const root = new THREE.Group();
        root.add(box(900, 0.4, 900, W.ground.color, 0, -0.2, 0));
        return root;
    };
    const shot = (root, from, to, fov = 34) => {
        const cam = new THREE.PerspectiveCamera(fov, CELL.w / CELL.h, 0.5, 4000);
        cam.position.set(from[0], from[1], from[2]);
        cam.lookAt(to[0], to[1], to[2]);
        root.add(cam);
        cells.push(render(root, cam, CELL.w, CELL.h, { bg: [226, 214, 196] }));
    };
    const person = (x, z) => box(0.6, 1.8, 0.6, 0x5b6348, x, 0.9, z);
    // An airliner, standing and flattened, a person beside each.
    for (const down of [false, true]) {
        const root = ground();
        root.add(thing(L.airlinerParts(W.airliner, down), W.airliner.color));
        root.add(person(10, 34));
        shot(root, [52, 30, 84], [0, 5, 0]);
    }
    // A mast and a truck, each standing and down.
    {
        const root = ground();
        root.add(thing(L.mastParts(W.masts), W.masts.color, -34, 0));
        root.add(thing(L.mastParts(W.masts, true), W.masts.color, -14, 0, 0.3));
        root.add(thing(L.truckParts(W.truck), W.truck.color, -20, 26, 0.5));
        root.add(thing(L.truckParts(W.truck, true), W.truck.color, 4, 30, 0.2));
        root.add(person(-8, 32));
        shot(root, [30, 34, 96], [0, 16, 0]);
    }
    // The tower, a hangar and the fuel farm.
    {
        const root = ground();
        const t = W.tower;
        root.add(thing(L.towerParts(t), t.color, 40, 0));
        root.add(thing(L.cabParts(t), t.glass, 40, 0));
        const h = W.hangars[0];
        root.add(thing(L.hangarParts(W.hangar), W.hangar.color, -40, 0, 0, [h.width, h.height, h.depth]));
        for (const tank of W.tanks) root.add(thing(L.tankParts(W.tank), W.tank.color, tank.x - 209 - 60, tank.z + 122 + 70));
        root.add(person(-90, 60));
        shot(root, [-190, 70, 190], [-10, 26, 0], 40);
    }
    // The runway's near end from the seat, and from above.
    for (const from of [[0, C.seat.eyeHeight, 0], [0, 150, 30]]) {
        const root = new THREE.Group();
        root.add(box(600, 0.2, 400, W.ground.color, 0, -0.1, -214));
        root.add(box(W.runway.half * 2, 0.1, 400, W.runway.color, 0, 0.05, -214));
        for (const p of L.pavedSpots(W)) {
            if (-p.z - p.length / 2 < 14) continue;
            root.add(box(p.width, 0.1, Math.min(p.length, 300), p.color, p.x, 0.02, p.z));
        }
        for (const c of L.craterSpots(W, (depth, side) => landHalf(depth, side, C))) {
            if (-c.z > 400) continue;
            const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 9), new THREE.MeshLambertMaterial({ color: W.craters.color }));
            disc.position.set(c.x, 0.12, c.z);
            disc.rotation.y = c.turn;
            disc.scale.set(c.width, 0.1, c.length);
            root.add(disc);
        }
        for (const m of runwayMarks(W)) {
            if (-m.z > 400) continue;
            root.add(box(m.width, 0.1, m.length, W.runway.paint, m.x, 0.2, m.z));
        }
        for (const truck of W.trucks) if (!truck.y) root.add(thing(L.truckParts(W.truck), W.truck.color, truck.x, truck.z, truck.turn));
        shot(root, from, [0, 0, from[1] > 50 ? -90 : -70], from[1] > 50 ? 60 : 50);
    }
    const rows = Math.ceil(cells.length / COLS);
    const sheet = new Uint8Array(CELL.w * COLS * CELL.h * rows * 3).fill(255);
    cells.forEach((cell, i) => place(sheet, CELL.w * COLS, cell, CELL.w, CELL.h, i % COLS, Math.floor(i / COLS)));
    const out = path.join(OUT, 'landmarks.png');
    await writeFile(out, png(CELL.w * COLS, CELL.h * rows, sheet));
    console.log(`landmarks: an airliner standing | flattened | a mast and a truck, each standing and down | the tower, a hangar, the fuel farm | the runway's near end from the seat | and from above -> ${out}`);
}

// ---- map: the airfield from above ---------------------------------------------

async function drawMap() {
    HAZE = { color: 0xffffff, near: 1e6, far: 2e6 };
    const root = battlefield({ city: true, reach: 760 });
    // Every lane, as a line on the ground, and the fog's two distances.
    for (const spec of C.lanes) {
        const own = laneOf('walker', spec.id, C);
        const mid = { x: (own.from.x + own.to.x) / 2, z: (own.from.z + own.to.z) / 2 };
        const line = box(3, 0.5, own.length, 0xc0392b, mid.x, 1.5, mid.z);
        line.rotation.y = own.heading;
        root.add(line);
    }
    for (const range of [C.stages.emerged, C.fog.far]) {
        for (let b = -70; b <= 70; b += 2) {
            const rad = b * Math.PI / 180;
            root.add(box(6, 0.5, 6, range === C.fog.far ? 0x2c3e50 : 0x2980b9, range * Math.sin(rad), 1.5, -range * Math.cos(rad)));
        }
    }
    const W = 900;
    const H = 760;
    const cam = new THREE.PerspectiveCamera(40, W / H, 10, 6000);
    cam.position.set(0, 1500, -420);
    cam.up.set(0, 0, -1);
    cam.lookAt(0, 0, -420);
    root.add(cam);
    HAZE = { color: FOG, near: C.fog.near, far: C.fog.far };
    const out = path.join(OUT, 'map.png');
    await writeFile(out, png(W, H, render(root, cam, W, H, { bg: [70, 84, 86], shadows: false })));
    console.log(`map: lanes in red, emerged in blue, the fog's far distance in dark blue -> ${out}`);
}

const FRAMES = [
    { label: `lights ${C.qa.stage.lights}`, kind: 'walker', d: C.qa.stage.lights },
    { label: `silhouette ${C.qa.stage.silhouette}`, kind: 'walker', d: C.qa.stage.silhouette },
    { label: `emerged ${C.qa.stage.emerged}`, kind: 'walker', d: C.qa.stage.emerged },
    { label: 'walker 200', kind: 'walker', d: 200 },
    { label: 'line 90, level', kind: 'walker', d: 90 },
    { label: 'line 90, up', kind: 'walker', d: 90, up: true },
    { label: 'apex 140, up', kind: 'apex', d: 140, up: true }
];

async function drawFrames(name, aspect, cellH) {
    const CELL = { w: Math.round(cellH * aspect), h: cellH };
    const sheetW = CELL.w * FRAMES.length;
    const sheet = new Uint8Array(sheetW * CELL.h * 3).fill(255);
    const fov = fovFor(aspect, C.lens);
    FRAMES.forEach((f, i) => {
        const root = battlefield();
        const build = buildOf(f.kind, C.titans);
        const titan = createTitanView(build, C);
        const walked = walkedAtRange(lane, f.d);
        const steps = Math.floor(walked / build.step);
        const placed = placeWalker(build, lane, (steps + C.qa.stride) * build.step, C.gait);
        const spot = { x: lane.from.x + lane.dir.x * walked, z: lane.from.z + lane.dir.z * walked };
        const where = { ...placed.place, x: spot.x, z: spot.z };
        titan.apply(placed.pose, where);
        titan.stone.color.setHex(fogged(C.titans.look.stone, f.d));
        for (const blot of Object.values(titan.blots)) blot.visible = false;
        root.add(titan.group);

        const cam = new THREE.PerspectiveCamera(fov, aspect, C.lens.near, C.lens.far);
        cam.position.set(0, C.seat.eyeHeight, 0);
        cam.rotation.order = 'YXZ';
        let pitch = 0;
        if (f.up) {
            const head = jointsOf(build, placed.pose, where).headCenter;
            pitch = Math.atan2(head[1] - C.seat.eyeHeight, Math.hypot(head[0], head[2]));
        }
        aimCamera(cam, 0, pitch);
        root.add(cam);
        const gun = createGunView(cam, C);
        gun.group.getObjectByName('receiver').visible = false;
        place(sheet, sheetW, render(root, cam, CELL.w, CELL.h, { bg: bgOf(FOG), shadows: false }), CELL.w, CELL.h, i, 0);
    });
    const file = path.join(OUT, `frames-${name}.png`);
    await writeFile(file, png(sheetW, CELL.h, sheet));
    console.log(`frames-${name}: fov ${fov.toFixed(1)}, ${FRAMES.map((f) => f.label).join(' | ')} -> ${file}`);
}

// ---- reload: the gun through a reload ----------------------------------------

const RELOAD = [null, 0.1, 0.25, 0.45, 0.7, 0.9];

async function drawReload(name, aspect, cellH) {
    const CELL = { w: Math.round(cellH * aspect), h: cellH };
    const COLS = 3;
    const rows = Math.ceil(RELOAD.length / COLS);
    const sheetW = CELL.w * COLS;
    const sheet = new Uint8Array(sheetW * CELL.h * rows * 3).fill(255);
    const fov = fovFor(aspect, C.lens);
    RELOAD.forEach((share, i) => {
        const root = battlefield();
        const cam = new THREE.PerspectiveCamera(fov, aspect, C.lens.near, C.lens.far);
        cam.position.set(0, C.seat.eyeHeight, 0);
        cam.rotation.order = 'YXZ';
        aimCamera(cam, 0, 0);
        root.add(cam);
        const gun = createGunView(cam, C);
        gun.group.getObjectByName('receiver').visible = false;
        gun.apply({ reload: share });
        place(sheet, sheetW, render(root, cam, CELL.w, CELL.h, { bg: bgOf(FOG), shadows: false }), CELL.w, CELL.h, i % COLS, Math.floor(i / COLS));
    });
    const file = path.join(OUT, `reload-${name}.png`);
    await writeFile(file, png(sheetW, CELL.h * rows, sheet));
    console.log(`reload-${name}: ${RELOAD.map((u) => (u === null ? 'at rest' : `${Math.round(u * 100)}%`)).join(' | ')} -> ${file}`);
}

// ---- strike: an air strike in seven moments ------------------------------------

/** Seconds from the landing, and what the cell is called. */
const STRIKE = [[-7, 'marked, 7 s to go'], [-0.9, '0.9 s'], [-0.34, 'second blast'], [0, 'LANDS'], [0.4, '+0.4 s'], [0.9, '+0.9 s'], [1.6, '+1.6 s'], [3, 'dust']];

async function drawStrike(name, aspect, cellH, range = 300) {
    const CELL = { w: Math.round(cellH * aspect), h: cellH };
    const COLS = 4;
    const rows = Math.ceil(STRIKE.length / COLS);
    const sheetW = CELL.w * COLS;
    const sheet = new Uint8Array(sheetW * CELL.h * rows * 3).fill(255);
    const fov = fovFor(aspect, C.lens);
    const build = buildOf('walker', C.titans);
    const strike = { x: 0, z: -range, lands: 20 * C.sim.hz };
    const { lands } = timesOf(strike, C);
    const cues = cuesOf(strike, C);
    const eye = { x: 0, y: C.seat.eyeHeight, z: 0 };
    STRIKE.forEach(([offset], i) => {
        const time = lands + offset;
        const root = battlefield();
        // The walker the strike was called on, walking up to the marker.
        const titan = createTitanView(build, C);
        const walked = walkedAtRange(lane, range + Math.max(0, -offset) * (build.step / build.stepSeconds));
        const placed = placeWalker(build, lane, walked, C.gait);
        titan.apply(placed.pose, placed.place);
        titan.stone.color.setHex(fogged(C.titans.look.stone, Math.hypot(placed.place.x, placed.place.z)));
        for (const blot of Object.values(titan.blots)) blot.visible = false;
        root.add(titan.group);

        const cam = new THREE.PerspectiveCamera(fov, aspect, C.lens.near, C.lens.far);
        cam.position.set(0, C.seat.eyeHeight, 0);
        cam.rotation.order = 'YXZ';
        // On the walker's chest, where a visitor who has made the call is firing.
        const chest = jointsOf(build, placed.pose, placed.place).headCenter;
        aimCamera(cam, 0, Math.atan2(chest[1] * 0.75 - C.seat.eyeHeight, Math.hypot(chest[0], chest[2])));
        root.add(cam);
        const gun = createGunView(cam, C);
        gun.group.getObjectByName('receiver').visible = false;

        const view = createStrikeView(root, C);
        // Seen once while the rules still hold it, as on the page.
        view.sync(strike, lands - C.radio.air.delay, eye);
        view.sync(time < lands ? strike : null, time, eye);
        view.glow.mesh.visible = false;
        view.dark.mesh.visible = false;
        view.flare.visible = false;
        view.ring.material.color.setHex(fogged(C.airstrike.ring.color, range));
        for (const plane of view.aircraft) {
            // Nothing behind the lens: this rasterizer does not clip there.
            if (plane.visible && plane.position.z > -20) plane.visible = false;
        }
        view.aircraft[0].children[0].material.color.setHex(fogged(C.airstrike.aircraft.color, range * 0.8));
        const ball = (point, size, color, opacity) => {
            const mesh = new THREE.Mesh(new THREE.SphereGeometry(size / 2, 12, 8),
                new THREE.MeshLambertMaterial({ color, transparent: true, opacity }));
            mesh.position.set(point[0], point[1], point[2]);
            root.add(mesh);
        };
        if (time < lands) ball([strike.x, C.airstrike.flare.height, strike.z], flareSize(range, C.airstrike.flare), C.airstrike.flare.color, 0.9);
        for (const cue of cues) {
            const takes = C.airstrike.dark[cue.kind];
            const spec = takes || C.airstrike.glow[cue.kind];
            const drawn = cue.at <= time ? burstAt(time - cue.at, spec) : null;
            if (!drawn) continue;
            // What a dark puff leaves of the fog behind it, as a color.
            let color = spec.color;
            if (takes) {
                color = 0;
                for (const shift of [16, 8, 0]) color |= Math.round(((FOG >> shift) & 255) * (1 - ((spec.color >> shift) & 255) / 255)) << shift;
            }
            ball([cue.point[0], cue.point[1] + drawn.lift, cue.point[2]], drawn.size, color, (takes ? 0.1 : 0.15) + 0.6 * drawn.strength);
        }
        place(sheet, sheetW, render(root, cam, CELL.w, CELL.h, { bg: bgOf(FOG), shadows: false }), CELL.w, CELL.h, i % COLS, Math.floor(i / COLS));
    });
    const file = path.join(OUT, `strike-${name}.png`);
    await writeFile(file, png(sheetW, CELL.h * rows, sheet));
    console.log(`strike-${name}: marker at ${range} m, ${STRIKE.map(([, label]) => label).join(' | ')} -> ${file}`);
}

// ---- weapons: the icons, a rocket, and the gun with each weapon on it ----------

async function drawWeapons(name, aspect, cellH) {
    const CELL = { w: Math.round(cellH * aspect), h: cellH };
    const COLS = 4;
    const sheetW = CELL.w * COLS;
    const sheet = new Uint8Array(sheetW * CELL.h * 2 * 3).fill(255);
    const fov = fovFor(aspect, C.lens);
    const eye = { x: 0, y: C.seat.eyeHeight, z: 0 };
    const entry = C.pickups.medium[0];
    const point = iconPoint(entry, C.pickups);
    const toIcon = { yaw: Math.atan2(point[0], -point[2]), pitch: Math.atan2(point[1] - eye.y, Math.hypot(point[0], point[2])) };
    const cells = [
        // The icon, with the gun on it: new, half gone, nearly gone.
        ...[10, 5, 1.2].map((left) => ({ icon: PICKUPS[0], left, gun: 'mg', aim: toIcon })),
        // Its emblem through a long lens, at three turns, to judge the shape.
        { close: true, gun: 'mg', aim: toIcon },
        ...['mg', ...PICKUPS].map((gun) => ({ gun, aim: { yaw: 0, pitch: 0 } }))
    ];
    cells.forEach((cell, i) => {
        const root = battlefield();
        const cam = new THREE.PerspectiveCamera(cell.close ? 22 : fov, aspect, C.lens.near, C.lens.far);
        cam.position.set(0, C.seat.eyeHeight, 0);
        cam.rotation.order = 'YXZ';
        aimCamera(cam, cell.aim.yaw, cell.aim.pitch);
        root.add(cam);
        const gun = createGunView(cam, C);
        gun.group.getObjectByName('receiver').visible = false;
        gun.group.visible = !cell.close;
        gun.apply({ reload: null, weapon: cell.gun }, C.weaponView.gun.swap.seconds);
        if (cell.close) {
            // Side by side, at three turns of the emblem.
            [0, 1, 2].forEach((k) => {
                const weapon = PICKUPS[0];
                const one = createWeaponView(root, C);
                for (const mesh of [one.glow.mesh, one.dark.mesh, one.flares]) mesh.visible = false;
                const side = (k - 1) * 4.6;
                one.sync({
                    icons: [{ id: 1, weapon, point: [point[0] + side * Math.cos(toIcon.yaw), point[1], point[2] + side * Math.sin(toIcon.yaw)], until: 7 }],
                    rockets: [], time: 0
                }, [0, 0.5, 0.25][k], eye);
            });
        }
        const view = createWeaponView(root, C);
        view.flares.visible = false;
        view.glow.mesh.visible = false;
        view.dark.mesh.visible = false;
        const dir = [Math.sin(cell.aim.yaw) * Math.cos(cell.aim.pitch), Math.sin(cell.aim.pitch), -Math.cos(cell.aim.yaw) * Math.cos(cell.aim.pitch)];
        view.sync({
            icons: cell.icon ? [{ id: 1, weapon: cell.icon, point, until: cell.left }] : [],
            rockets: (cell.rockets || []).map((flown) => ({ pos: [dir[0] * flown, eye.y + dir[1] * flown, dir[2] * flown], dir, flown })),
            time: 0
        }, 0.9, eye);
        place(sheet, sheetW, render(root, cam, CELL.w, CELL.h, { bg: bgOf(FOG), shadows: false }), CELL.w, CELL.h, i % COLS, Math.floor(i / COLS));
    });
    const file = path.join(OUT, `weapons-${name}.png`);
    await writeFile(file, png(sheetW, CELL.h * 2, sheet));
    console.log(`weapons-${name}: rockets icon, new | half gone | nearly gone | its emblem at three turns through a long lens | the gun: machine gun | rockets -> ${file}`);
}

// ---- flanks: the sky, the far horizon and the rest of the line -----------------

const hexOf3 = (c) => (Math.round(c[0] * 255) << 16) | (Math.round(c[1] * 255) << 8) | Math.round(c[2] * 255);

/**
 * The backdrop and the rest of the line as plain meshes, one a part (the
 * rasterizer draws neither an instanced mesh nor a vertex color), and only
 * what is in front of a camera looking along `yaw` degrees, since it does
 * not clip at the lens. Colors are the look's own (backdrop.js skyTone).
 */
function farAndFlank(yaw, look, { helis = true, time = 20, all = false } = {}) {
    const root = new THREE.Group();
    const B = C.backdrop;
    const fx = Math.sin(yaw * Math.PI / 180);
    const fz = -Math.cos(yaw * Math.PI / 180);
    // With `all`, everything, for a camera away from the seat (the
    // rasterizer clips at the camera now).
    const ahead = (x, z, margin = 30) => all || x * fx + z * fz > margin;
    // (Unlit, as the page draws the sky's own things.)
    const plain = (geometry, color) => new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    // The sun.
    const sun = BD.sunPlace(C);
    if (ahead(sun.point[0], sun.point[2])) {
        const disc = plain(new THREE.SphereGeometry(sun.radius, 16, 12), 0xffe9c2);
        disc.position.set(sun.point[0], sun.point[1], sun.point[2]);
        root.add(disc);
    }
    // The cloud deck.
    const lump = lumpOf(B.clouds.lump.seed, B.clouds.lump);
    for (const cloud of BD.cloudSpots(B.clouds)) {
        const now = BD.cloudAt(cloud, 0, B.clouds);
        const white = new THREE.Color(C.weather.clear.clouds);
        const tone = new THREE.Color(hexOf3(BD.skyTone(look, B.clouds[cloud.deck].mix, B.clouds[cloud.deck].shade))).lerp(white, look.clear || 0).getHex();
        for (const one of cloud.lumps) {
            const at = BD.lumpAt(cloud, one, now);
            if (!ahead(at.point[0], at.point[2], 400) || now.scale < 0.05) continue;
            const mesh = plain(lump, tone);
            mesh.position.set(at.point[0], at.point[1], at.point[2]);
            mesh.rotation.y = at.turn;
            mesh.scale.set(at.size[0], at.size[1], at.size[2]);
            root.add(mesh);
        }
    }
    // The smoke over the city. On the page each puff is a soft square
    // that takes light away. Here it is a see-through ball of the size its
    // soft middle has: right for place and size, and nothing like the look.
    const smokeTone = hexOf3(BD.skyTone(look, 0, 0.55));
    for (const plume of BD.plumeSpots(C)) {
        for (let i = 0; i < B.plumes.lumps; i++) {
            const now = BD.plumeLump(plume, i, time, 0.3, B.plumes);
            if (!ahead(now.point[0], now.point[2], 150) || now.strength < 0.05) continue;
            const mesh = new THREE.Mesh(new THREE.SphereGeometry(now.size * 0.3, 10, 8),
                new THREE.MeshLambertMaterial({ color: smokeTone, transparent: true, opacity: 0.45 * now.strength * (1 - C.weather.clear.plumes * (look.clear || 0)) }));
            mesh.position.set(now.point[0], now.point[1], now.point[2]);
            root.add(mesh);
        }
    }
    // The hills, a quad of a ridge at a time.
    for (const ridge of B.hills.ridges) {
        const solid = BD.ridgeSolid(ridge, B.hills);
        const tone = hexOf3(BD.skyTone(look, B.hills.mix, ridge.tone));
        const keep = [];
        for (let i = 0; i < solid.positions.length; i += 9) {
            const cx = (solid.positions[i] + solid.positions[i + 3] + solid.positions[i + 6]) / 3;
            const cz = (solid.positions[i + 2] + solid.positions[i + 5] + solid.positions[i + 8]) / 3;
            if (ahead(cx, cz, 400)) for (let k = 0; k < 9; k++) keep.push(solid.positions[i + k]);
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(keep), 3));
        geometry.computeVertexNormals();
        root.add(plain(geometry, tone));
    }
    // The bridge and the port.
    if (ahead(B.bridge.x, B.bridge.z - 300, 0) || ahead(B.bridge.x, B.bridge.z + 300, 0)) {
        const bridge = thing(BD.bridgeParts(B.bridge).filter((part) => {
            // In the world, a part at local x is at z = bridge.z - x.
            return ahead(B.bridge.x, B.bridge.z - part.at[0], Math.abs(part.size[0]) / 2 + 20);
        }), B.bridge.color, B.bridge.x, B.bridge.z, B.bridge.turn);
        bridge.position.y = C.sea.level;
        root.add(bridge);
    }
    if (ahead(B.port.x, B.port.z, 300)) root.add(thing(BD.portParts(B.port), B.port.color, B.port.x, B.port.z, B.port.turn));

    // The rest of the line.
    const Ln = C.line;
    const top = C.world.ridge.top;
    const onTop = (group) => { group.position.y = top; return group; };
    for (const spot of Ln.howitzers) {
        if (!ahead(spot.x, spot.z)) continue;
        root.add(onTop(thing(LN.howitzerParts(Ln.howitzer), Ln.howitzer.color, spot.x, spot.z, -spot.yaw)));
        const dir = LN.boreOf(spot, Ln.howitzer);
        for (const piece of LN.barrelPieces(Ln.howitzer)) {
            const mesh = box(piece.size[0], piece.size[1], piece.size[2], Ln.howitzer.steel,
                spot.x - dir[0] * piece.along, top + Ln.howitzer.trunnion - dir[1] * piece.along, spot.z - dir[2] * piece.along);
            mesh.rotation.order = 'YXZ';
            mesh.rotation.set(Ln.howitzer.lift, -spot.yaw, 0);
            root.add(mesh);
        }
    }
    for (const crate of LN.crateSpots(Ln.crates, top)) {
        if (!ahead(crate.x, crate.z)) continue;
        const mesh = box(crate.width, crate.height, crate.depth, crate.color, crate.x, crate.y, crate.z);
        mesh.rotation.y = crate.turn;
        root.add(mesh);
    }
    for (const tent of Ln.tents) if (ahead(tent.x, tent.z)) root.add(onTop(thing(LN.tentParts(Ln.tent), Ln.tent.color, tent.x, tent.z, tent.turn)));
    for (const spot of Ln.mast.spots) if (ahead(spot.x, spot.z)) root.add(onTop(thing(LN.radioParts(Ln.mast), Ln.mast.color, spot.x, spot.z)));
    for (const strip of Ln.paths.strips) {
        if (!ahead(strip.x, strip.z, 46)) continue;
        const mesh = box(strip.width, 0.06, strip.length, Ln.paths.color, strip.x, top + 0.04, strip.z);
        mesh.rotation.y = strip.turn || 0;
        root.add(mesh);
    }
    // The berm's own top out to its end on this side, which `battlefield`
    // leaves out (it draws only the lip ahead of the seat), with the
    // trucks and the neighbors' guns that were already on it.
    const r = C.world.ridge;
    const side = Math.sign(fx) || 1;
    if (Math.abs(yaw) > 30 || all) {
        if (!all) root.add(box(r.width / 2 - 6, 0.2, r.depth - 14, r.color, side * (r.width / 4 + 3), r.top - 0.1, r.front + 7 + (r.depth - 14) / 2));
        for (const truck of C.world.trucks) {
            if (truck.y && ahead(truck.x, truck.z)) root.add(onTop(thing(L.truckParts(C.world.truck), C.world.truck.color, truck.x, truck.z, truck.turn)));
        }
        C.ambient.guns.spots.forEach((spot, index) => {
            if (!ahead(spot.x, spot.z)) return;
            const at = gunPoint(index, C);
            root.add(box(2.2, 1.6, 4.6, C.ambient.guns.color, at[0], at[1], at[2]));
        });
    }
    if (helis) {
        const H = Ln.helis;
        H.spots.forEach((spot, index) => {
            const now = LN.heliAt(spot, index, time, H);
            if (!ahead(now.point[0], now.point[2])) return;
            const craft = new THREE.Group();
            craft.add(thing(LN.heliParts(H), H.color));
            const rotor = thing(LN.rotorParts(H.rotor), H.glass);
            rotor.position.y = H.rotor.lift;
            rotor.rotation.y = index;
            craft.add(rotor);
            craft.rotation.order = 'YXZ';
            craft.position.set(now.point[0], now.point[1], now.point[2]);
            const facing = Math.atan2(H.watch[0] - now.point[0], -(H.watch[2] - now.point[2]));
            craft.rotation.set(-H.nose, -facing, now.roll);
            craft.scale.setScalar(H.scale);
            root.add(craft);
        });
    }
    return root;
}

const FLANKS = [
    { label: 'left limit: the line, the bridge, the hills', yaw: -65, pitch: 5, look: lookAt(0, C), titans: [['strider', 1, 300]] },
    { label: 'ahead and up: the sun, the smoke and the deck', yaw: 0, pitch: 13, look: lookAt(0, C), titans: [['walker', 3, 375]] },
    { label: 'right limit: the line, the port, the hills', yaw: 65, pitch: 5, look: lookAt(0, C), titans: [['walker', 5, 300]] },
    { label: 'left limit, the storm', yaw: -65, pitch: 5, look: lookAt(1, C), titans: [] },
    { label: 'ahead, the sight at three times', yaw: 4, pitch: 3, zoom: 3, look: lookAt(0, C), titans: [['walker', 3, 520]] },
    { label: 'right limit, the sight at twice', yaw: 65, pitch: 3, zoom: 2, look: lookAt(0, C), titans: [] }
];

async function drawFlanks(name, aspect, cellH) {
    const CELL = { w: Math.round(cellH * aspect), h: cellH };
    const COLS = aspect > 1 ? 3 : 6;
    const rows = Math.ceil(FLANKS.length / COLS);
    const sheetW = CELL.w * COLS;
    const sheet = new Uint8Array(sheetW * CELL.h * rows * 3).fill(255);
    FLANKS.forEach((f, i) => {
        HAZE = hazeOf(f.look, false);
        const root = battlefield({ city: true, reach: 760 });
        for (const [kind, id, distance] of f.titans || []) root.add(titanAt(kind, id, distance));
        root.add(farAndFlank(f.yaw, f.look));
        const cam = seatCamera(aspect, f.yaw, (f.pitch || 0) * Math.PI / 180);
        if (f.zoom) {
            cam.fov = zoomedFov(cam.fov, f.zoom);
            cam.updateProjectionMatrix();
        }
        root.add(cam);
        // The sky's own gradient is not drawn here: the frame's ground is
        // the horizon's color.
        place(sheet, sheetW, render(root, cam, CELL.w, CELL.h, { bg: bgOf(HAZE.color), shadows: false }), CELL.w, CELL.h, i % COLS, Math.floor(i / COLS));
    });
    HAZE = { color: FOG, near: C.fog.near, far: C.fog.far };
    const file = `flanks-${name}.png`;
    const out = path.join(OUT, file);
    await writeFile(out, png(sheetW, CELL.h * rows, sheet));
    console.log(`${file}: ${FLANKS.map((f) => f.label).join(' | ')} -> ${out}`);
}

// ---- sky: the warship and the bombers (2026-11-25) ------------------------------

/**
 * The warship with its turrets trained on salvo 0's mark, and flight 0 of
 * the bombers `after` seconds after it set out with its contrails: plain
 * meshes, and only what is in front of a camera looking along `yaw` and
 * `pitch` (the rasterizer does not clip at the lens).
 */
function skyAndSea(yaw, pitch, look, after) {
    const root = new THREE.Group();
    const N = C.navy;
    const T = N.turret;
    const f = aimDirection(yaw * Math.PI / 180, pitch);
    const eye = [0, C.seat.eyeHeight, 0];
    const ahead = (p, margin = 30) => (p[0] - eye[0]) * f.x + (p[1] - eye[1]) * f.y + (p[2] - eye[2]) * f.z > margin;
    const place = shipAt(0, C.weather.sea.calm, C, N.ship);
    if (ahead([place.x, place.y, place.z], 200)) {
        const hull = thing(NV.warshipParts(N), N.ship.color);
        hull.rotation.order = 'YXZ';
        hull.position.set(place.x, place.y, place.z);
        hull.rotation.set(place.pitch, -place.heading, -place.roll);
        const mark = NV.markOf(0, N);
        for (const turret of N.turrets) {
            const mount = thing(NV.turretParts(T), N.ship.color);
            const local = NV.turretLocal(turret, N);
            mount.position.set(local[0], local[1], local[2]);
            const bearing = NV.bearingTo(NV.turretWorld(place, turret, N), mark);
            mount.rotation.y = -NV.wrap(bearing - place.heading);
            const guns = new THREE.Group();
            guns.position.set(0, T.size[1] * 0.55, -T.size[2] / 2);
            guns.rotation.x = T.elevation;
            for (const x of NV.barrelOffsets(T)) guns.add(box(T.bore, T.bore, T.barrel, N.ship.dark, x, 0, -T.barrel / 2));
            mount.add(guns);
            hull.add(mount);
        }
        root.add(hull);
    }
    const B = C.bombers;
    const flight = BM.flightOf(0, B);
    const time = flight.at + after;
    for (let i = 0; i < B.count; i++) {
        const at = BM.planeAt(flight, i, time, B);
        if (at && at.flying && ahead(at.point)) {
            const plane = thing(BM.bomberParts(B.plane), B.plane.color);
            plane.rotation.order = 'YXZ';
            plane.position.set(at.point[0], at.point[1], at.point[2]);
            plane.rotation.set(-Math.asin(at.dir[1]), Math.atan2(at.dir[0], at.dir[2]), 0);
            root.add(plane);
        }
        for (const side of [-1, 1]) {
            const trail = BM.trailOf(flight, i, side, time, 0.3, B);
            const positions = [];
            for (let k = 1; k < trail.length; k++) {
                const a = trail[k - 1];
                const b = trail[k];
                if (!ahead(a.point) || !ahead(b.point) || a.alpha < 0.05) continue;
                const across = (p) => {
                    const toEye = [p.point[0] - eye[0], p.point[1] - eye[1], p.point[2] - eye[2]];
                    const d = flight.dir;
                    const c = [d[1] * toEye[2] - d[2] * toEye[1], d[2] * toEye[0] - d[0] * toEye[2], d[0] * toEye[1] - d[1] * toEye[0]];
                    const n = Math.hypot(...c) || 1;
                    return c.map((v) => v / n * p.width / 2);
                };
                const sa = across(a);
                const sb = across(b);
                const a0 = a.point.map((v, j) => v - sa[j]);
                const a1 = a.point.map((v, j) => v + sa[j]);
                const b0 = b.point.map((v, j) => v - sb[j]);
                const b1 = b.point.map((v, j) => v + sb[j]);
                positions.push(...a0, ...a1, ...b0, ...a1, ...b1, ...b0);
            }
            if (!positions.length) continue;
            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
            geometry.computeVertexNormals();
            const tone = hexOf3(BD.skyTone(look, B.trail.mix, B.trail.shade));
            root.add(new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: tone, side: THREE.DoubleSide, transparent: true, opacity: 0.6 })));
        }
    }
    return root;
}

const SKY = [
    { label: 'at rest: a flight going away, the warship at the edge', yaw: 0, pitch: 6, after: 30, look: lookAt(0, C), titans: [['walker', 3, 375]] },
    { label: 'turned to the warship', yaw: -65, pitch: 1, after: 30, look: lookAt(0, C), titans: [] },
    { label: 'the warship at three times', yaw: -65, pitch: 0, zoom: 3, after: 30, look: lookAt(0, C), titans: [] },
    { label: 'overhead: the flight going over', yaw: 0, pitch: 60, after: 13, look: lookAt(0, C), titans: [] },
    { label: 'up and ahead: the contrails after', yaw: 0, pitch: 22, after: 50, look: lookAt(0, C), titans: [['walker', 3, 375]] },
    { label: 'at rest, the storm', yaw: 0, pitch: 6, after: 30, look: lookAt(1, C), titans: [['walker', 3, 375]] }
];

async function drawSky(name, aspect, cellH) {
    const CELL = { w: Math.round(cellH * aspect), h: cellH };
    const COLS = aspect > 1 ? 3 : 6;
    const rows = Math.ceil(SKY.length / COLS);
    const sheetW = CELL.w * COLS;
    const sheet = new Uint8Array(sheetW * CELL.h * rows * 3).fill(255);
    SKY.forEach((f, i) => {
        HAZE = hazeOf(f.look, false);
        const root = battlefield({ city: true, reach: 760 });
        for (const [kind, id, distance] of f.titans || []) root.add(titanAt(kind, id, distance));
        root.add(farAndFlank(f.yaw, f.look, { helis: false }));
        root.add(skyAndSea(f.yaw, f.pitch * Math.PI / 180, f.look, f.after));
        const cam = seatCamera(aspect, f.yaw, f.pitch * Math.PI / 180);
        if (f.zoom) {
            cam.fov = zoomedFov(cam.fov, f.zoom);
            cam.updateProjectionMatrix();
        }
        root.add(cam);
        place(sheet, sheetW, render(root, cam, CELL.w, CELL.h, { bg: bgOf(HAZE.color), shadows: false }), CELL.w, CELL.h, i % COLS, Math.floor(i / COLS));
    });
    HAZE = { color: FOG, near: C.fog.near, far: C.fog.far };
    const file = `sky-${name}.png`;
    const out = path.join(OUT, file);
    await writeFile(out, png(sheetW, CELL.h * rows, sheet));
    console.log(`${file}: ${SKY.map((f) => f.label).join(' | ')} -> ${out}`);
}

// ---- far: the other fight, in the city (2026-11-25) --------------------------

const BOUTS = (() => {
    const bouts = FF.createBouts(C);
    const out = [bouts.at(0)];
    out.push(bouts.at(out[0].at + out[0].ends + 0.01));
    return out;
})();
const knelt = (bout) => {
    const move = bout.moves.find((m) => m.kind === 'knee');
    return move.t0 + C.stagger.fall + 0.5;
};
const struck = (bout) => {
    const move = bout.moves.filter((m) => m.kind === 'strike')[2];
    return move.t0 + C.strike.windup * 0.7;
};
const FAR = [
    { label: 'at rest: the other fight, left of the lanes (its arenas swapped for the opening, T9a)', yaw: 0, pitch: 4, bout: 0, at: (b) => b.rise + 40, titans: [['walker', 3, 375]] },
    { label: 'climbing out of broken ground, three times (T9a)', yaw: -22, pitch: 3, zoom: 3, bout: 0, at: (b) => b.rise * 0.7, titans: [] },
    { label: 'a blow wound up', yaw: -22, pitch: 3, zoom: 3, bout: 0, at: struck, titans: [] },
    { label: 'on a knee', yaw: -22, pitch: 3, zoom: 3, bout: 0, at: knelt, titans: [] },
    { label: 'down, crumbling', yaw: -22, pitch: 2, zoom: 3, bout: 0, at: (b) => b.fallAt + b.fallSeconds + b.lie * 0.3, titans: [] },
    { label: 'the next, on the right, climbing out, three times', yaw: 26, pitch: 3, zoom: 3, bout: 1, at: (b) => b.rise * 0.7, titans: [] }
];

/** The other fight's titan and its tracers, `t` seconds into a bout. */
function farFight(bout, t) {
    const root = new THREE.Group();
    // The ground it breaks (breachview.js, on the hill: TASKS T9a), as
    // plain boxes and a dark disc tipped to the slope.
    if (t >= 0) {
        const rising = bout.moves[0].stride;
        const M = C.breach.mound;
        const share = Math.min(1, t / bout.rise);
        const groundAt = (x, z) => cityGround(x, z, C);
        const size = bout.build.height * C.farfight.breach.ground;
        for (const spot of BR.moundSpots(rising.from, size, rising.dir, M.seed + 131, M, 0)) {
            const up = BR.pushedAt(share, spot.at, M);
            if (up <= 0) continue;
            const slab = box(spot.width * up, spot.height * up, spot.depth * up, M.earth, spot.x,
                groundAt(spot.x, spot.z) + spot.y - spot.height * (1 - up), spot.z);
            slab.rotation.order = 'YXZ';
            slab.rotation.set(spot.tilt * up, spot.turn, 0);
            root.add(slab);
        }
        const pit = BR.pitOf(rising.from, size, M);
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(pit.radius, pit.radius, 0.4, 14), new THREE.MeshLambertMaterial({ color: M.scorch }));
        disc.position.set(pit.x, groundAt(pit.x, pit.z) + C.breach.hill, pit.z);
        root.add(disc);
    }
    const titan = FF.titanAt(bout, t, C);
    if (!titan) return root;
    const view = createTitanView(bout.build, C);
    view.apply(titan.pose, titan.place, { share: titan.share, crumble: titan.crumble });
    view.stone.color.setHex(fogged(C.titans.look.stone, Math.hypot(titan.place.x, titan.place.z)));
    for (const blot of Object.values(view.blots)) blot.visible = false;
    root.add(view.group);
    if (!titan.out) return root;
    const joints = FF.jointsAt(bout, titan);
    for (const post of bout.posts) {
        if (!FF.firing(bout, post, t, titan, C.farfight) || post.kind === 'rockets') continue;
        for (const dash of FF.tracersOf(post, bout.ground, FF.aimOf(bout, joints, post), t, C.farfight.tracers)) {
            const d = dash.to.map((v, k) => v - dash.from[k]);
            const length = Math.hypot(...d);
            if (length < 0.5) continue;
            const mesh = box(C.farfight.tracers.width, C.farfight.tracers.width, length, C.farfight.tracers.color, 0, 0, 0);
            mesh.position.set(...dash.from.map((v, k) => v + d[k] / 2));
            mesh.lookAt(...dash.to);
            root.add(mesh);
        }
    }
    return root;
}

/**
 * What the other fight's climb has thrown into the air `t` seconds into its
 * bout (farfightview.js, TASKS T9a), as the page throws it: the dust
 * rolling out of the pit every `every` seconds, and each moment's slabs and
 * dust from `since` on (the page throws no moment it jumped over). Dust is
 * a see-through ball the size of its soft middle, a slab a box.
 */
function farDust(bout, t, since = 0) {
    const root = new THREE.Group();
    const B = C.motes.breach;
    const rising = bout.moves[0].stride;
    const spot = rising.from;
    const size = bout.build.height * C.farfight.breach.dust;
    const floor = cityGround(spot.x, spot.z, C);
    const wind = weatherAt(0, C.weather).wind;
    const lifted = (list) => list.map((one) => ({ ...one, at: [one.at[0], one.at[1] + floor, one.at[2]] }));
    const thrown = [];
    for (let n = 1; n * B.every <= Math.min(t, bout.rise); n++) {
        for (const one of lifted(climbDustOf(spot, size, C.farfight.seed + bout.k * 6151 + n, B))) thrown.push([one, t - n * B.every]);
    }
    C.rise.moments.forEach((moment, i) => {
        const at = moment.at * bout.rise;
        if (at <= since || at > t) return;
        for (const one of lifted(breachOf(spot, size, moment.kind, C.farfight.seed + bout.k * 977 + i, C.motes.breach))) thrown.push([one, t - at]);
    });
    for (const [one, age] of thrown) {
        const now = moteAt(one, age, wind);
        if (!now || now.size <= 0) continue;
        if (one.solid) {
            const shape = one.shape || [1, 1, 1];
            const lump = box(now.size * shape[0], now.size * shape[1], now.size * shape[2], one.color, now.point[0], now.point[1], now.point[2]);
            lump.rotation.set(now.turn, now.turn * 0.7, 0);
            root.add(lump);
        } else {
            const ball = new THREE.Mesh(new THREE.SphereGeometry(now.size * 0.3, 10, 8),
                new THREE.MeshLambertMaterial({ color: one.color, transparent: true, opacity: 0.5 }));
            ball.position.set(now.point[0], now.point[1], now.point[2]);
            root.add(ball);
        }
    }
    return root;
}

async function drawFar(name, aspect, cellH) {
    const CELL = { w: Math.round(cellH * aspect), h: cellH };
    const COLS = aspect > 1 ? 3 : 6;
    const rows = Math.ceil(FAR.length / COLS);
    const sheetW = CELL.w * COLS;
    const sheet = new Uint8Array(sheetW * CELL.h * rows * 3).fill(255);
    FAR.forEach((f, i) => {
        const look = lookAt(0, C);
        HAZE = hazeOf(look, false);
        const root = battlefield({ city: true, reach: 760 });
        for (const [kind, id, distance] of f.titans || []) root.add(titanAt(kind, id, distance));
        root.add(farAndFlank(f.yaw, look, { helis: false }));
        const bout = BOUTS[f.bout];
        root.add(farFight(bout, f.at(bout)));
        root.add(farDust(bout, f.at(bout)));
        const cam = seatCamera(aspect, f.yaw, f.pitch * Math.PI / 180);
        if (f.zoom) {
            cam.fov = zoomedFov(cam.fov, f.zoom);
            cam.updateProjectionMatrix();
        }
        root.add(cam);
        place(sheet, sheetW, render(root, cam, CELL.w, CELL.h, { bg: bgOf(HAZE.color), shadows: false }), CELL.w, CELL.h, i % COLS, Math.floor(i / COLS));
    });
    HAZE = { color: FOG, near: C.fog.near, far: C.fog.far };
    const file = `far-${name}.png`;
    const out = path.join(OUT, file);
    await writeFile(out, png(sheetW, CELL.h * rows, sheet));
    console.log(`${file}: ${FAR.map((f) => f.label).join(' | ')} -> ${out}`);
}

// ---- intro: the opening, frame by frame (TASKS T9a) --------------------------

const { introAt } = await import('../www/titan/js/intro.js');
const { openingTowers, standsAt, fallingBoxes, fallPlan, towerBoxes, boxTriangles, BOX_FLOATS } = await import('../www/titan/js/skyline.js');
const { aircraftOf } = await import('../www/titan/js/ambient.js');

// INTRO_AT=1.5,4.6 in the environment draws just those moments.
const INTRO_AT = process.env.INTRO_AT ? process.env.INTRO_AT.split(',').map(Number) : [0.5, 2.5, 3.8, 4.5, 5.2, 6.2, 7.2, 8.2, 9, 9.8, 10.6, 12.4];
const INTRO_CELL = Number(process.env.INTRO_CELL) || 300;

/** The whole place as the opening sees it `t` seconds in: the city with
 *  its two towers coming down, the other fight, the transport, the berm
 *  whole, the bay under everything, and the far horizon all round. */
function openingScene(t, sky = lookAt(0, C), { crews = true } = {}) {
    const K = C.city.collapse;
    const O = K.opening;
    const falling = new Map(openingTowers(C).map((tower, i) => [tower.index, { tower, began: O.at[i] }]));
    // The opening's towers are drawn as they fall (below), not as slabs.
    const heightOf = (tower) => (falling.has(tower.index) ? 0 : tower.stands);
    const look = sky;
    HAZE = hazeOf(look, false);
    const root = battlefield({ city: true, reach: 760, heightOf, crews });
    // THE OPENING'S TOWERS, FALLING (skyline.js fallingBoxes), and what each
    // throws out (motes.js fallOf): dust a see-through ball the size of its
    // soft middle, a piece a box, an ember a small bright ball.
    for (const { tower, began } of falling.values()) {
        const u = Math.max(0, (t - began) / O.seconds);
        for (const box of fallingBoxes(tower, towerBoxes(tower), Math.min(1, u), K)) {
            if (!(box.h > 0)) continue;
            const positions = new Float32Array(BOX_FLOATS);
            boxTriangles(box, positions, 0);
            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
            geometry.computeVertexNormals();
            root.add(new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: box.tint !== undefined ? box.tint : C.city.color, flatShading: true })));
        }
        if (t < began) continue;
        const wind = weatherAt(0, C.weather).wind;
        for (const group of fallOf(fallPlan(tower, K, O.seconds), 4242 + tower.index, C.motes.fall)) {
            for (const one of group.list) {
                const now = moteAt(one, t - began - group.after, wind);
                if (!now || now.size <= 0) continue;
                if (one.solid) {
                    const lump = box(now.size, now.size * 0.55, now.size * 0.8, one.color, now.point[0], now.point[1], now.point[2]);
                    lump.rotation.set(now.turn, now.turn * 0.7, 0);
                    root.add(lump);
                } else {
                    const ball = new THREE.Mesh(new THREE.SphereGeometry(now.size * (one.hot ? 0.25 : 0.3), 10, 8),
                        new THREE.MeshLambertMaterial({ color: one.color, transparent: !one.hot, opacity: one.hot ? 1 : 0.5, emissive: one.hot ? one.color : 0x000000 }));
                    ball.position.set(now.point[0], now.point[1], now.point[2]);
                    root.add(ball);
                }
            }
        }
    }
    // The bay, bluer as a won run's day comes (sea.js).
    const water = new THREE.Color(C.sea.color).lerp(new THREE.Color(C.weather.clear.sea.water), look.clear || 0).getHex();
    root.add(box(9000, 0.2, 9000, water, 0, C.sea.level - 0.3, -1200));
    // The land as the page draws it, the city's hill and all (world.js).
    const land = new THREE.BufferGeometry();
    land.setAttribute('position', new THREE.BufferAttribute(landPositions(C), 3));
    land.computeVertexNormals();
    root.add(new THREE.Mesh(land, new THREE.MeshLambertMaterial({ color: C.world.ground.color, side: THREE.DoubleSide })));
    const r = C.world.ridge;
    root.add(box(r.width, r.top, r.depth, r.color, 0, r.top / 2, r.front + r.depth / 2));
    root.add(farAndFlank(0, look, { helis: true, time: C.intro.clock + t, all: true }));
    const bout = BOUTS[0];
    root.add(farFight(bout, C.intro.clock + t - bout.at));
    root.add(farDust(bout, C.intro.clock + t - bout.at, C.intro.clock - bout.at));
    // The warship in the bay (and no bombers: the first flight is later).
    root.add(skyAndSea(-55, 0, look, -1e4));
    for (const plane of aircraftOf({ kind: 'transport', at: 0 }, t, C.ambient.pieces)) {
        // Each part a plain box, its fin too (judge its place and size).
        const craft = new THREE.Group();
        for (const part of C.ambient.aircraft.transport) {
            const mesh = box(part.size[0], part.size[1], part.size[2], 0xc9c4ba, part.at[0], part.at[1], part.at[2]);
            mesh.rotation.y = part.turn || 0;
            craft.add(mesh);
        }
        craft.position.set(plane.point[0], plane.point[1], plane.point[2]);
        craft.rotation.order = 'YXZ';
        craft.rotation.set(-plane.climb, plane.heading, 0);
        craft.scale.setScalar(C.ambient.pieces.transport.scale);
        root.add(craft);
    }
    return root;
}

async function drawIntro(name, aspect, cellH) {
    const CELL = { w: Math.round(cellH * aspect), h: cellH };
    const COLS = aspect > 1 ? 3 : 6;
    const rows = Math.ceil(INTRO_AT.length / COLS);
    const sheetW = CELL.w * COLS;
    const sheet = new Uint8Array(sheetW * CELL.h * rows * 3).fill(255);
    INTRO_AT.forEach((t, i) => {
        const at = introAt(t, C);
        // INTRO_EYE=x,y,z,lx,ly,lz,zoom looks from somewhere else, for a
        // close look at one thing at that moment.
        if (process.env.INTRO_EYE) {
            const v = process.env.INTRO_EYE.split(',').map(Number);
            Object.assign(at, { eye: v.slice(0, 3), zoom: v[6] || 1, near: 1, far: 6000 });
            Object.assign(at, { yaw: Math.atan2(v[3] - v[0], -(v[5] - v[2])), pitch: Math.atan2(v[4] - v[1], Math.hypot(v[3] - v[0], v[5] - v[2])) });
        }
        const root = openingScene(t);
        const cam = new THREE.PerspectiveCamera(zoomedFov(fovFor(aspect, C.lens), at.zoom), aspect, at.near, at.far);
        cam.position.set(at.eye[0], at.eye[1], at.eye[2]);
        cam.rotation.order = 'YXZ';
        aimCamera(cam, at.yaw, at.pitch);
        cam.updateProjectionMatrix();
        root.add(cam);
        place(sheet, sheetW, render(root, cam, CELL.w, CELL.h, { bg: bgOf(HAZE.color), shadows: false }), CELL.w, CELL.h, i % COLS, Math.floor(i / COLS));
    });
    HAZE = { color: FOG, near: C.fog.near, far: C.fog.far };
    const file = `intro-${name}.png`;
    const out = path.join(OUT, file);
    await writeFile(out, png(sheetW, CELL.h * rows, sheet));
    console.log(`${file}: ${INTRO_AT.map((t) => `${t}s ${introAt(t, C).beat}`).join(' | ')} -> ${out}`);
}

// ---- won: a won run's ending (TASKS T9b) ----------------------------------------

const { wonAt, shellsOf, lostAt } = await import('../www/titan/js/finale.js');
const { chargeOf, chargeAt } = await import('../www/titan/js/charge.js');

// WON_AT=3,6 in the environment draws just those moments.
const WON_AT = process.env.WON_AT ? process.env.WON_AT.split(',').map(Number) : [0.6, 2.0, 3.6, 4.6, 5.4, 6.2, 7.0, 7.8, 8.6, 9.6];

/** The apex, felled by the ending's blow `range` meters out in lane 3,
 *  `after` seconds into its fall (the rules' own fall), as drawn. */
function felledApex(after) {
    const titan = createTitan(1, { kind: 'apex', lane: 3 }, C, C.difficulty.medium, { risen: true });
    titan.walked = walkedAtRange(titan.lane, C.qa.ending.range);
    hurtTitan(titan, C.qa.ending.blow, C, []);
    for (let t = 0; t < after; t += 1 / 60) stepTitan(titan, 1 / 60, { ...C, fall: { ...C.fall, lie: Infinity } }, []);
    const placed = poseOf(titan, C);
    const view = createTitanView(titan.build, C);
    view.apply(placed.pose, placed.place, { share: 0, crumble: 0 });
    for (const blot of Object.values(view.blots)) blot.visible = false;
    return { group: view.group, titan };
}

const WON_CELL = Number(process.env.WON_CELL) || 300;

/** The dome behind everything (stage.js buildSky), as the rasterizer's
 *  background: each pixel's elevation through `cam`, the storm's gradient
 *  or a clear day's by the look's `clear`, mixed in linear light. */
function domeOf(cam, look) {
    const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const out = (c) => Math.round(255 * Math.max(0, Math.min(1, c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)));
    const low = look.fog.map(lin);
    const high = look.zenith.map(lin);
    const clear = look.clear || 0;
    const ray = new THREE.Vector3();
    cam.updateMatrixWorld(true);
    return (x, y) => {
        ray.set(x * 2 - 1, 1 - y * 2, 0.5).unproject(cam).sub(cam.position).normalize();
        const up = Math.asin(Math.max(-1, Math.min(1, ray.y))) * 180 / Math.PI;
        const k = skyRise(up, C.sky) * (1 - clear) + skyRise(up, C.sky.clear) * clear;
        return low.map((v, i) => out(v + (high[i] - v) * k));
    };
}

async function drawWon(name, aspect, cellH) {
    const CELL = { w: Math.round(cellH * aspect), h: cellH };
    const COLS = aspect > 1 ? 3 : 5;
    const rows = Math.ceil(WON_AT.length / COLS);
    const sheetW = CELL.w * COLS;
    const sheet = new Uint8Array(sheetW * CELL.h * rows * 3).fill(255);
    // The gun on the apex's head as it stood when it was felled.
    const standing = felledApex(0);
    const at0 = poseOf(standing.titan, C);
    const head = jointsOf(standing.titan.build, at0.pose, at0.place).headTop;
    const from = { yaw: Math.atan2(head[0], -head[2]), pitch: Math.atan2(head[1] - C.seat.eyeHeight, Math.hypot(head[0], head[2])), zoom: 1 };
    const storm = 0.85;
    WON_AT.forEach((t, i) => {
        const at = wonAt(t, from, storm, C);
        // The world's seconds by now, at the ending's pace.
        let world = 0;
        for (let u = 0; u < t; u += 1 / 60) world += wonAt(u, from, storm, C).pace / 60;
        const sky = lookAt(at.weather, C, at.clearing);
        const root = openingScene(100, sky);
        HAZE = hazeOf(sky, false);
        root.add(felledApex(world).group);
        for (const group of shellsOf(C.finale.won.shells, 3, moteAt)) {
            if (group.after > t) continue;
            for (const one of group.list) {
                const now = moteAt(one, t - group.after, 0);
                if (!now || now.size <= 0) continue;
                const ball = new THREE.Mesh(new THREE.SphereGeometry(now.size * (one.hot ? 0.5 : 0.3), 10, 8), one.hot
                    ? new THREE.MeshBasicMaterial({ color: one.color })
                    : new THREE.MeshLambertMaterial({ color: one.color, transparent: true, opacity: 0.45 }));
                ball.position.set(now.point[0], now.point[1], now.point[2]);
                root.add(ball);
            }
        }
        for (const plane of aircraftOf({ kind: 'transport', at: 0 }, world, C.ambient.pieces)) {
            const craft = new THREE.Group();
            for (const part of C.ambient.aircraft.transport) {
                const mesh = box(part.size[0], part.size[1], part.size[2], C.ambient.aircraft.color, part.at[0], part.at[1], part.at[2]);
                mesh.rotation.y = part.turn || 0;
                craft.add(mesh);
            }
            craft.position.set(plane.point[0], plane.point[1], plane.point[2]);
            craft.rotation.order = 'YXZ';
            craft.rotation.set(-plane.climb, plane.heading, 0);
            craft.scale.setScalar(C.ambient.pieces.transport.scale);
            root.add(craft);
        }
        const cam = new THREE.PerspectiveCamera(zoomedFov(fovFor(aspect, C.lens), at.zoom), aspect, at.near, at.far);
        cam.position.set(at.eye[0], at.eye[1], at.eye[2]);
        cam.rotation.order = 'YXZ';
        aimCamera(cam, at.yaw, at.pitch);
        cam.updateProjectionMatrix();
        root.add(cam);
        if (at.gun > 0) {
            const gun = createGunView(cam, C);
            gun.group.position.y = -(1 - at.gun) * C.intro.drop;
        }
        place(sheet, sheetW, render(root, cam, CELL.w, CELL.h, { bg: domeOf(cam, sky), shadows: false }), CELL.w, CELL.h, i % COLS, Math.floor(i / COLS));
    });
    HAZE = { color: FOG, near: C.fog.near, far: C.fog.far };
    const file = `won-${name}.png`;
    const out = path.join(OUT, file);
    await writeFile(out, png(sheetW, CELL.h * rows, sheet));
    console.log(`${file}: ${WON_AT.map((t) => `${t}s`).join(' | ')} -> ${out}`);
}

// ---- lost: a lost run's ending (TASKS T9c) --------------------------------------

// LOST_AT=1,4 draws just those moments. LOST_KIND and LOST_LANE are the
// titan that charges (a walker in the middle lane by default), and
// LOST_RANGE how far out it is walking when the line falls (at the line if
// not given).
const LOST_AT = process.env.LOST_AT ? process.env.LOST_AT.split(',').map(Number) : [0.3, 0.9, 1.5, 2.1, 2.7, 3.3, 3.9, 4.4, 4.8, 4.95];
const LOST_CELL = Number(process.env.LOST_CELL) || 300;
const LOST_KIND = process.env.LOST_KIND || 'walker';
const LOST_LANE = Number(process.env.LOST_LANE) || 3;
const LOST_RANGE = process.env.LOST_RANGE ? Number(process.env.LOST_RANGE) : null;

/** A titan of `kind` in `lane`, at the line (or walking `range` meters
 *  out): `{ titan, alive }`, its placement as the line falls. */
function standingAt(kind, lane, range = null) {
    const titan = createTitan(1, { kind, lane }, C, C.difficulty.medium, { risen: true });
    const walked = range === null ? titan.lane.steps * titan.build.step + titan.build.step / 2 : walkedAtRange(titan.lane, range);
    return { titan, alive: walkPlacement(titan.build, titan.lane, walked, C.gait) };
}

/** A titan drawn as posed. */
function titanGroup(build, placed) {
    const view = createTitanView(build, C);
    view.apply(placed.pose, placed.place, { share: 0, crumble: 0 });
    for (const blot of Object.values(view.blots)) blot.visible = false;
    return view.group;
}

/** The page's shade (experience.css .ending-shade) over a rendered frame. */
function shadeOver(rgb, shade) {
    for (let i = 0; i < rgb.length; i++) rgb[i] = Math.round(rgb[i] * (1 - shade));
    return rgb;
}

async function drawLost(name, aspect, cellH) {
    const CELL = { w: Math.round(cellH * aspect), h: cellH };
    const COLS = aspect > 1 ? 3 : 5;
    const rows = Math.ceil(LOST_AT.length / COLS);
    const sheetW = CELL.w * COLS;
    const sheet = new Uint8Array(sheetW * CELL.h * rows * 3).fill(255);
    const storm = 0.6;
    const sky = lookAt(storm, C);
    // The titan that charges, and the rest of the line, eased to standing.
    const charger = standingAt(LOST_KIND, LOST_LANE, LOST_RANGE);
    const others = [['walker', 2], ['apex', 4], ['brute', 1], ['strider', 5]]
        .filter(([, lane]) => lane !== LOST_LANE)
        .map(([kind, lane]) => standingAt(kind, lane));
    const plan = chargeOf(charger.titan.build, charger.alive, C);
    // The gun on its head as the line falls.
    const head = jointsOf(charger.titan.build, charger.alive.pose, charger.alive.place).headTop;
    const from = { yaw: Math.atan2(head[0], -head[2]), pitch: Math.atan2(head[1] - C.seat.eyeHeight, Math.hypot(head[0], head[2])), zoom: 2 };
    LOST_AT.forEach((t, i) => {
        const at = lostAt(t, from, plan, storm, C);
        const root = openingScene(100, sky);
        HAZE = hazeOf(sky, false);
        for (const one of others) root.add(titanGroup(one.titan.build, settlePlacement(one.titan.build, one.alive, 1, C.gait)));
        root.add(titanGroup(charger.titan.build, chargeAt(plan, t, C)));
        const cam = new THREE.PerspectiveCamera(zoomedFov(fovFor(aspect, C.lens), at.zoom), aspect, at.near, at.far);
        cam.position.set(at.eye[0], at.eye[1], at.eye[2]);
        cam.rotation.order = 'YXZ';
        aimCamera(cam, at.yaw, at.pitch);
        cam.rotation.z = at.roll;
        cam.updateProjectionMatrix();
        root.add(cam);
        if (at.gun > 0) {
            const gun = createGunView(cam, C);
            gun.group.position.y = -(1 - at.gun) * C.intro.drop;
        }
        const frame = shadeOver(render(root, cam, CELL.w, CELL.h, { bg: domeOf(cam, sky), shadows: false }), at.shade);
        place(sheet, sheetW, frame, CELL.w, CELL.h, i % COLS, Math.floor(i / COLS));
    });
    HAZE = { color: FOG, near: C.fog.near, far: C.fog.far };
    const file = `lost-${name}.png`;
    const out = path.join(OUT, file);
    await writeFile(out, png(sheetW, CELL.h * rows, sheet));
    console.log(`${file}: ${LOST_AT.map((t) => `${t}s`).join(' | ')} (${LOST_KIND} in lane ${LOST_LANE}${LOST_RANGE ? ` at ${LOST_RANGE} m` : ''}; ${plan.strides} strides of ${plan.pace.toFixed(2)} s, stamp at ${plan.stampAt.toFixed(2)} s, dark at ${plan.dark.toFixed(2)} s, card at ${plan.card.toFixed(2)} s) -> ${out}`);
}

// ---- cameo: the visitor's own avatar in the trench (TASKS T12) ----------------

const K = await import('../www/titan/js/cameo.js');
const SO = await import('../www/titan/js/soldiers.js');
const { ARM_POSES } = await import('../www/shared/js/crowd-1.0.0.js');
const { createCameoView } = await import('../www/titan/js/cameoview.js');
const AV = await import('../www/shared/js/avatar-1.0.0.js');
const { createAvatar } = await import('../www/shared/js/avatar-figure-1.0.0.js');
const { asCameo } = await import('../www/shared/js/cameo-1.0.0.js');

/** A look to see it in: a yellow hoodie stands out in a row of olive drab,
 *  as a visitor's own clothes will. `CAMEO_LOOK` (JSON) overrides. */
const CAMEO_LOOK = { shirt: 'mustard', hat: 'beanie', hatColor: 'red', ...(process.env.CAMEO_LOOK ? JSON.parse(process.env.CAMEO_LOOK) : {}) };

async function drawCameo(name, aspect, cellH) {
    const CELL = { w: Math.round(cellH * aspect), h: cellH };
    const S = C.world.soldiers;
    const spots = soldierSpots(C);
    const own = K.cameoSpot(spots, S);
    const still = (extra = {}) => ({ time: 50, aiming: false, braceAt: -Infinity, cheerAt: -Infinity, won: false, greet: false, calm: false, ...extra });
    const pump = (pose) => {
        const W = S.cameo.won;
        for (let t = W.at + W.turn; t < W.at + W.turn + W.seconds; t += 0.05) {
            const m = still({ time: 100 + t, cheerAt: 100, won: true });
            if (K.cameoStance(own.spot, m, S).pose === pose) return m;
        }
        return still();
    };
    const waving = still({ time: S.cameo.greet.at + S.cameo.greet.turn + 0.55, greet: true });
    const aiming = still({ aiming: true });
    const at = own.spot;
    const close = (from, to, fov) => {
        const cam = new THREE.PerspectiveCamera(fov, aspect, 0.05, 3000);
        cam.position.set(...from);
        cam.lookAt(new THREE.Vector3(...to));
        return cam;
    };
    const frames = [
        { label: 'at ease', moment: still(), titans: [] },
        { label: 'aiming with the line, a titan out', moment: aiming, titans: [['walker', 3, 375]] },
        { label: 'a run begins: turned round, waving', moment: waving, titans: [] },
        { label: 'the line held: the rifle overhead', moment: pump('hold'), titans: [] },
        { label: 'close: aiming, from behind and its right', moment: aiming, camera: () => close([at.x + 1.6, at.y + 2.3, at.z + 2.6], [at.x, at.y + 1.35, at.z - 0.3], 40) },
        { label: 'close: waving, from the seat through the sight', moment: waving, camera: () => close([0, C.seat.eyeHeight, 0], [at.x, at.y + 1.5, at.z], 9) },
        { label: 'the trench through the sight, aiming', moment: aiming, camera: () => close([0, C.seat.eyeHeight, 0], [-6, C.world.ridge.top, -8.2], 22) },
        { label: 'the trench from its end, aiming', moment: aiming, camera: () => close([-24, C.world.ridge.top + 1.6, -6.5], [-12, C.world.ridge.top + 0.3, -8.6], 45) },
        { label: 'ducking from a footfall', moment: still({ aiming: true, braceAt: 50 - 0.15 }), camera: () => close([0, C.seat.eyeHeight, 0], [-6, C.world.ridge.top, -8.2], 22) },
        // THE LINE TURNED (2026-11-27): a titan on the left flank, every
        // soldier as far round as soldiers.js turnFor brings them.
        { label: 'a titan on the left flank: the line turned to it', moment: aiming, titans: [['walker', 1, 200]], flank: true, yaw: -24 },
        { label: 'turned: the trench through the sight', moment: aiming, titans: [['walker', 1, 200]], flank: true, camera: () => close([0, C.seat.eyeHeight, 0], [-6, C.world.ridge.top, -8.2], 22) },
        { label: 'turned: from the trench\'s end', moment: aiming, titans: [['walker', 1, 200]], flank: true, camera: () => close([-24, C.world.ridge.top + 1.6, -6.5], [-12, C.world.ridge.top + 0.3, -8.6], 45) }
    ];
    const COLS = aspect > 1 ? 3 : 6;
    const rows = Math.ceil(frames.length / COLS);
    const sheetW = CELL.w * COLS;
    const sheet = new Uint8Array(sheetW * CELL.h * rows * 3).fill(255);
    HAZE = hazeOf(lookAt(0, C), C.fog.on !== false);
    frames.forEach((f, i) => {
        const root = battlefield({ city: true, reach: 760, crews: false });
        // The line, but for the one place the avatar has, each soldier in
        // the stance the moment gives them, arms posed as the crowd part
        // bakes them, and a rifle where soldiers.js lays it.
        const arms = { aim: S.aim, hold: ARM_POSES.hold, holdLow: ARM_POSES.holdLow };
        const told = f.flank ? (f.titans || []).map(([kind, id, distance]) => toldOf(kind, id, distance)) : [];
        for (const easy of spots) {
            if (K.sameSpot(easy, own.of)) continue;
            const spot = { ...easy, ry: easy.ry + SO.turnFor(easy, told, S) };
            const stance = SO.stanceOf(spot, f.moment, S);
            const who = createPerson({ role: 'soldier', x: spot.x, z: spot.z, rotationY: spot.ry, shirtColor: S.look.shirt, sleeveColor: S.look.shirt, pantsColor: S.look.pants, hairStyle: 'buzz' });
            who.position.y = spot.y + stance.hop * S.brace.sink;
            who.children.filter((c) => c.userData && c.userData.isArm).forEach((arm) => {
                const angles = arms[stance.pose];
                if (!angles) return;
                arm.rotation.x = angles.x;
                arm.rotation.z = (arm.userData.armSide || 1) * angles.z;
                if (arm.userData.forearm) arm.userData.forearm.rotation.x = angles.fore;
            });
            root.add(who);
            const rifle = SO.rifleAt(spot, stance, S);
            const gun = box(S.rifle.size[0], S.rifle.size[1], S.rifle.size[2], S.rifle.color, ...rifle.at);
            gun.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...rifle.axis));
            root.add(gun);
        }
        const line = new THREE.Group();
        const view = createCameoView(line, C, asCameo(createAvatar({ ...AV.DEFAULT_AVATAR, ...CAMEO_LOOK }, { role: 'customer' })), own.spot);
        view.sync(f.moment, { turn: SO.turnFor(own.spot, told, S) });
        view.flash.visible = false;
        root.add(line);
        for (const [kind, id, distance] of f.titans || []) root.add(titanAt(kind, id, distance));
        let cam;
        if (f.camera) cam = f.camera();
        else {
            cam = seatCamera(aspect, (f.yaw || 0) * Math.PI / 180, -4 * Math.PI / 180);
            createGunView(cam, C);
        }
        root.add(cam);
        place(sheet, sheetW, render(root, cam, CELL.w, CELL.h, { bg: bgOf(HAZE.color), shadows: false }), CELL.w, CELL.h, i % COLS, Math.floor(i / COLS));
    });
    HAZE = { color: FOG, near: C.fog.near, far: C.fog.far };
    const file = `cameo-${name}.png`;
    const out = path.join(OUT, file);
    await writeFile(out, png(sheetW, CELL.h * rows, sheet));
    console.log(`${file}: ${frames.map((f) => f.label).join(' | ')} -> ${out}`);
}

await mkdir(OUT, { recursive: true });
const only = process.argv.slice(2);
const want = (name) => !only.length || only.includes(name);
if (want('builds')) await drawBuilds();
if (want('stride')) await drawStride();
if (want('rise')) {
    await drawRise('walker');
    await drawRise('apex');
}
if (want('poses')) {
    await drawPoses('walker');
    await drawPoses('brute');
}
if (want('frames')) {
    await drawFrames('wide', 16 / 9, 300);
    await drawFrames('tall', 9 / 19.5, 520);
}
if (want('setting')) {
    await drawSetting('wide', 16 / 9, 300);
    await drawSetting('tall', 9 / 19.5, 520);
    await drawSetting('wide', 16 / 9, 300, WHEELS, 'wheel-wide.png');
}
if (want('dressed')) {
    await drawSetting('wide', 16 / 9, 380, DRESSED, 't6-wide.png');
    await drawSetting('tall', 9 / 19.5, 620, DRESSED, 't6-tall.png');
}
if (want('flanks')) {
    await drawFlanks('wide', 16 / 9, 420);
    await drawFlanks('tall', 9 / 19.5, 620);
}
if (want('sky')) {
    await drawSky('wide', 16 / 9, 420);
    await drawSky('tall', 9 / 19.5, 620);
}
if (want('far')) {
    await drawFar('wide', 16 / 9, 420);
    await drawFar('tall', 9 / 19.5, 620);
}
if (want('intro')) {
    await drawIntro('wide', 16 / 9, INTRO_CELL);
    await drawIntro('tall', 9 / 19.5, Math.round(INTRO_CELL * 1.75));
}
if (want('won')) {
    await drawWon('wide', 16 / 9, WON_CELL);
    await drawWon('tall', 9 / 19.5, Math.round(WON_CELL * 1.75));
}
if (want('lost')) {
    await drawLost('wide', 16 / 9, LOST_CELL);
    await drawLost('tall', 9 / 19.5, Math.round(LOST_CELL * 1.75));
}
if (want('map')) await drawMap();
if (want('ambient')) await drawAmbient();
if (want('landmarks')) await drawLandmarks();
if (want('reload')) {
    await drawReload('wide', 16 / 9, 420);
    await drawReload('tall', 9 / 19.5, 640);
}
if (want('weapons')) {
    await drawWeapons('wide', 16 / 9, 420);
    await drawWeapons('tall', 9 / 19.5, 640);
}
if (want('cameo')) {
    // `CAMEO_CELL` draws each frame taller (380 by default), to look closer.
    const cell = Number(process.env.CAMEO_CELL) || 380;
    await drawCameo('wide', 16 / 9, cell);
    await drawCameo('tall', 9 / 19.5, Math.round(cell * 1.63));
}
if (want('strike')) {
    await drawStrike('wide', 16 / 9, 400);
    await drawStrike('tall', 9 / 19.5, 640);
}
