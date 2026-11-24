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
 *                     power pylon, a bus and a person, with no fog
 *   stride.png        one step of the walker in ten frames, from the side
 *   poses.png         a walker in every pose the rules hold: closing its
 *                     feet, standing, wound up, struck, down on each knee,
 *                     and each of the three falls part way and at rest
 *   frames-wide.png   the game camera's own frame at each stage of an
 *   frames-tall.png   arrival and at the line, on a wide screen and on a
 *                     phone held upright
 *   reload-wide.png   the gun through a reload, in six moments (TASKS T3)
 *   reload-tall.png
 *   weapons-wide.png  the three weapon icons as they hang (new, half gone,
 *   weapons-tall.png  nearly gone), a rocket in the air, and the gun with
 *                     each weapon on it (TASKS T4)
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
const { visibility, buildLanes, laneById, walkedAtRange } = await import('../www/titan/js/field.js');
const { buildOf, jointsOf } = await import('../www/titan/js/rig.js');
const { placeWalker, placeStanding } = await import('../www/titan/js/gait.js');
const { fovFor, aimCamera } = await import('../www/titan/js/stage.js');
const { pylonSpots } = await import('../www/titan/js/world.js');
const { createTitan, stepTitan, hurtTitan, poseOf } = await import('../www/titan/js/titans.js');
const { createTitanView } = await import('../www/titan/js/titanview.js');
const { createGunView } = await import('../www/titan/js/gunview.js');
const { burstAt } = await import('../www/titan/js/effects.js');
const { createStrikeView, cuesOf, timesOf, flareSize } = await import('../www/titan/js/airstrike.js');
const { createWeaponView, PICKUPS } = await import('../www/titan/js/weaponview.js');
const { iconPoint } = await import('../www/titan/js/pickups.js');
const { createPerson } = await import('../www/shared/js/people-1.0.0.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'specs', 'titan', 'previews');
const FOG = C.fog.color;
const bgOf = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];

/** `color` as it shows through the stand-in fog at `distance`. */
function fogged(color, distance) {
    const k = visibility(distance, C.fog);
    let out = 0;
    for (const shift of [16, 8, 0]) {
        const far = (FOG >> shift) & 255;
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
            const p = C.world.pylons;
            root.add(box(p.shaft, p.height, p.shaft, p.color, 46, p.height / 2, 0));
            root.add(box(p.arm, p.shaft / 2, p.shaft / 2, p.color, 46, p.height - p.shaft, 0));
            const b = C.world.bus;
            root.add(box(b.width, b.height, b.length, b.color, -42, b.height / 2, 6));
            root.add(createPerson({ x: -36, z: 22, rotationY: 0 }));
            const cam = new THREE.PerspectiveCamera(30, CELL.w / CELL.h, 1, 2000);
            cam.position.set(150, 60, 330);
            cam.lookAt(0, build.height * 0.48, 0);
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

// ---- poses.png: every pose the rules hold ----------------------------------

/** A titan put through the rules until it is in the state asked for. */
function posed(kind, make) {
    const titan = createTitan(1, { kind, lane: 3 }, C, C.difficulty.medium);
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

/** The battlefield in front of the seat, as plain meshes, fog tinted. */
function battlefield() {
    const root = new THREE.Group();
    const W = C.world;
    for (let z = 12; z < 700; z += 24) {
        root.add(box(1500, 0.2, 24, fogged(W.ground.color, z + 12), 0, -0.1, -(z + 12)));
    }
    const h = W.highway;
    root.add(box(h.span, h.deck, h.width, fogged(h.color, h.range), 0, h.top - h.deck / 2, -h.range));
    const p = W.pylons;
    for (const spot of pylonSpots(p)) {
        const far = Math.hypot(spot.x, spot.z);
        root.add(box(p.shaft, p.height, p.shaft, fogged(p.color, far), spot.x, p.height / 2, spot.z));
        root.add(box(p.arm, p.shaft / 2, p.shaft / 2, fogged(p.color, far), spot.x, p.height - p.shaft, spot.z));
    }
    const t = W.waterTower;
    root.add(box(t.radius * 2, t.tank, t.radius * 2, fogged(t.color, Math.hypot(t.x, t.z)), t.x, t.height - t.tank / 2, t.z));
    root.add(box(t.leg * 2, t.height - t.tank, t.leg * 2, fogged(t.color, Math.hypot(t.x, t.z)), t.x, (t.height - t.tank) / 2, t.z));
    const bus = W.bus;
    for (const s of W.buses) {
        const turned = Math.abs(Math.sin(s.turn)) > 0.5;
        root.add(box(turned ? bus.length : bus.width, bus.height, turned ? bus.width : bus.length,
            fogged(bus.color, Math.hypot(s.x, s.z)), s.x, s.y + bus.height / 2, s.z));
    }
    // The ridge's lip and the parapet, ahead of the seat only.
    const r = W.ridge;
    root.add(box(200, r.top, 6, r.color, 0, r.top / 2, r.front + 3));
    const wall = W.parapet;
    root.add(box(wall.half * 2 + wall.thick, wall.height, wall.thick, wall.color, 0, r.top + wall.height / 2, wall.front));
    const people = new THREE.Group();
    people.position.y = r.top;
    for (const who of W.people) {
        people.add(createPerson({ x: who.x, z: who.z, rotationY: Math.PI, shirtColor: who.shirt, pantsColor: who.pants }));
    }
    root.add(people);
    return root;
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
        // The three icons, with the gun on each: new, half gone, nearly gone.
        ...PICKUPS.map((weapon, i) => ({ icon: weapon, left: [10, 5, 1.2][i], gun: 'mg', aim: toIcon })),
        // All three again through a long lens, to judge the shapes.
        { close: true, gun: 'mg', aim: toIcon },
        ...['mg', 'rockets', 'flak', 'lance'].map((gun) => ({ gun, aim: { yaw: 0, pitch: 0 } }))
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
            // One of each, side by side, at three turns of the emblem.
            PICKUPS.forEach((weapon, k) => {
                const one = createWeaponView(root, C);
                for (const mesh of [one.beamMesh, one.glow.mesh, one.dark.mesh, one.flares]) mesh.visible = false;
                const side = (k - 1) * 4.6;
                one.sync({
                    icons: [{ id: 1, weapon, point: [point[0] + side * Math.cos(toIcon.yaw), point[1], point[2] + side * Math.sin(toIcon.yaw)], until: 7 }],
                    rockets: [], time: 0
                }, [0, 0.5, 0.25][k], eye);
            });
        }
        const view = createWeaponView(root, C);
        view.flares.visible = false;
        view.beamMesh.visible = false;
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
    console.log(`weapons-${name}: rockets icon, new | flak icon, half gone | lance icon, nearly gone | all three through a long lens | the gun: machine gun | rockets | flak | lance -> ${file}`);
}

await mkdir(OUT, { recursive: true });
const only = process.argv.slice(2);
const want = (name) => !only.length || only.includes(name);
if (want('builds')) await drawBuilds();
if (want('stride')) await drawStride();
if (want('poses')) {
    await drawPoses('walker');
    await drawPoses('brute');
}
if (want('frames')) {
    await drawFrames('wide', 16 / 9, 300);
    await drawFrames('tall', 9 / 19.5, 520);
}
if (want('reload')) {
    await drawReload('wide', 16 / 9, 420);
    await drawReload('tall', 9 / 19.5, 640);
}
if (want('weapons')) {
    await drawWeapons('wide', 16 / 9, 420);
    await drawWeapons('tall', 9 / 19.5, 640);
}
if (want('strike')) {
    await drawStrike('wide', 16 / 9, 400);
    await drawStrike('tall', 9 / 19.5, 640);
}
