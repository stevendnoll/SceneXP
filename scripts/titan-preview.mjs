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
 *   frames-wide.png   the game camera's own frame at each stage of an
 *   frames-tall.png   arrival and at the line, on a wide screen and on a
 *                     phone held upright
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
const { createTitanView } = await import('../www/titan/js/titanview.js');
const { createGunView } = await import('../www/titan/js/gunview.js');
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
    { label: 'apex 110, up', kind: 'apex', d: 110, up: true }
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

await mkdir(OUT, { recursive: true });
const only = process.argv.slice(2);
const want = (name) => !only.length || only.includes(name);
if (want('builds')) await drawBuilds();
if (want('stride')) await drawStride();
if (want('frames')) {
    await drawFrames('wide', 16 / 9, 300);
    await drawFrames('tall', 9 / 19.5, 520);
}
