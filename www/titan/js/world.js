// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * world.js - the airfield, the berm, and the things on them.
 *
 * AT E1 THIS IS THE PLACE IN BOXES (TASKS E1). The gun is dug in on a berm
 * across the seaward end of a runway that runs straight back to the city,
 * the bay is on both flanks, and everything that stands on the airfield is a
 * plain box at its real size and in its real place. It answers the question
 * T0 asked of scale and fog, for the setting: is this the place? The two
 * figures beside the gun are still real people from the shared person part.
 * The dressed world is T6.
 *
 * THE LAND IS WHATEVER THE LANES NEED, AND A MARGIN. `landHalf` reads the
 * lanes the titans walk and puts the water's edge a margin outside the
 * outermost on each flank, so the bay comes as near as the titans allow and
 * no lane had to move for it. tests/titan-world walks every kind of titan
 * down every lane and holds that no living foot is ever over water.
 *
 * WHERE THINGS STAND is worked out by the pure functions at the top, and the
 * builders below only put a box at each answer, so a test can ask where the
 * masts are without building any.
 *
 * NOTHING IS BUILT BEHIND THE SEAT. The gun turns 65 degrees to either side
 * and the widest frame sees another 46 beyond that, so the world is dressed
 * to a little past 110 degrees and stops.
 *
 * Every material here takes scene fog, which is what hides the far end of
 * the runway. tests/titan-fog walks the scene and holds that.
 */

import { createPerson } from '../../shared/js/people-1.0.0.min.js';
import { cityShore, cityGround } from './skyline.min.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => { const x = clamp01(t); return x * x * (3 - 2 * x); };

/** Evenly spaced numbers from `from` to `to` inclusive, `every` apart. */
function spaced(from, to, every) {
    const out = [];
    for (let v = from; v <= to + 1e-6; v += every) out.push(v);
    return out;
}

/**
 * How far to the side a lane is, `depth` meters ahead of the gun: along its
 * straight line from where a titan is released to where it stands, and no
 * nearer the middle than its standing spot once it is past that.
 */
export function laneAside(spec, depth, release) {
    const fx = release * Math.sin(spec.from);
    const fd = release * Math.cos(spec.from);
    const tx = spec.stand * Math.sin(spec.to);
    const td = spec.stand * Math.cos(spec.to);
    if (depth <= td) return tx;
    return tx + (fx - tx) * (depth - td) / (fd - td);
}

/**
 * How far the land reaches to one `side` (-1 left, +1 right) of the runway's
 * line, `depth` meters ahead of the gun: the outermost lane on that side,
 * the margin, and on the right the apron.
 */
export function landHalf(depth, side, config) {
    const spit = config.world.spit;
    let far = 0;
    for (const spec of config.lanes) {
        far = Math.max(far, side * laneAside(spec, depth, config.stages.release));
    }
    const apron = side > 0 ? spit.apron.width * (1 - smooth((depth - spit.apron.from) / (spit.apron.to - spit.apron.from))) : 0;
    return far + spit.margin + apron;
}

/** Whether a point on the plain is on the spit, between its two edges. */
export function onSpit(x, z, config) {
    const spit = config.world.spit;
    const depth = -z;
    if (depth < -spit.back || depth > spit.shore) return false;
    return x >= -landHalf(depth, -1, config) && x <= landHalf(depth, 1, config);
}

/** Whether a point is on land at all: the spit, or the city's ground. */
export function isLand(x, z, config) {
    return onSpit(x, z, config) || z <= cityShore(x, config);
}

/** The spit's two edges as rows `{ z, left, right }` from behind the gun to
 *  the city's waterfront. */
export function spitRows(config) {
    const spit = config.world.spit;
    return spaced(-spit.back, spit.shore, spit.step).map((depth) => ({
        z: -depth, left: -landHalf(depth, -1, config), right: landHalf(depth, 1, config)
    }));
}

/** The runway's centerline stripes: `{ x, z, width, length }` each. */
export function stripeSpots(runway) {
    const s = runway.stripe;
    return spaced(s.from, -runway.to - s.length, s.length + s.gap).map((near) => ({
        x: 0, z: -(near + s.length / 2), width: s.width, length: s.length
    }));
}

/** The pairs of broad bars across the runway, every `every` meters. */
export function barSpots(runway) {
    const b = runway.bars;
    const out = [];
    for (const range of spaced(b.every, -runway.to, b.every)) {
        for (const side of [-1, 1]) out.push({ x: side * b.aside, z: -range, width: b.width, length: b.length, range });
    }
    return out;
}

/** The runway's edge lights, both edges. */
export function lightSpots(runway) {
    const out = [];
    for (const range of spaced(runway.lights.every, -runway.to, runway.lights.every)) {
        for (const side of [-1, 1]) out.push({ x: side * runway.half, z: -range });
    }
    return out;
}

/** Where each airliner of the barricade stands: its middle, and which way
 *  its nose points along the line (`nose`, -1 or 1). */
export function barricadeSpots(barricade) {
    return spaced(barricade.from, barricade.to, barricade.every).map((x, i) => ({
        x, z: -barricade.range, nose: i % 2 === 0 ? 1 : -1
    }));
}

/** Where the light masts stand. */
export function mastSpots(masts) {
    return spaced(masts.from, masts.to, masts.every).map((x) => ({ x, z: -masts.range }));
}

// ---- Builders ---------------------------------------------------------------

function lit(color) {
    return new THREE.MeshLambertMaterial({ color, flatShading: true });
}

/** Paint laid on the ground: drawn a hair nearer than what it lies on. */
function laid(color) {
    const material = lit(color);
    material.polygonOffset = true;
    material.polygonOffsetFactor = -2;
    material.polygonOffsetUnits = -2;
    return material;
}

function box(width, height, depth, material, x, y, z) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    mesh.position.set(x, y, z);
    return mesh;
}

/** One instanced mesh of unit boxes, each stretched and stood at a spot. */
function boxes(spots, material, name) {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, spots.length);
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const turn = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    spots.forEach((spot, i) => {
        position.set(spot.x, spot.y, spot.z);
        turn.setFromAxisAngle(up, spot.turn || 0);
        scale.set(spot.width, spot.height, spot.depth);
        matrix.compose(position, turn, scale);
        mesh.setMatrixAt(i, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.name = name;
    // The instances are spread across the whole field, and the bounds three
    // would cull them by are those of one unit box at the origin.
    mesh.frustumCulled = false;
    return mesh;
}

/** How far behind its shore each row of the city's ground is, meters: close
 *  together where the hill climbs, and then the flat top out to the back. */
const HILL_ROWS = [0, 70, 140, 210, 280, 350, 420, 490, 560];

/**
 * The land as one mesh: the spit at height zero, row by row between its two
 * edges, and the city's ground beyond its own bending shore, climbing
 * Corner Office's hill (skyline.js cityGround).
 */
export function landPositions(config) {
    const spit = config.world.spit;
    const out = [];
    // a-b is the near edge (left to right), d-c the far one.
    const quad = (a, b, c, d) => out.push(...a, ...b, ...d, ...b, ...c, ...d);
    const rows = spitRows(config);
    for (let i = 0; i < rows.length - 1; i++) {
        const a = rows[i];
        const b = rows[i + 1];
        quad([a.left, 0, a.z], [a.right, 0, a.z], [b.right, 0, b.z], [b.left, 0, b.z]);
    }
    const step = 100;
    const behind = [...HILL_ROWS, spit.cityDeep];
    const at = (x, back) => {
        const z = cityShore(x, config) - back;
        return [x, cityGround(x, z, config), z];
    };
    for (let x = -spit.cityHalf; x < spit.cityHalf; x += step) {
        for (let i = 0; i < behind.length - 1; i++) {
            quad(at(x, behind[i]), at(x + step, behind[i]), at(x + step, behind[i + 1]), at(x, behind[i + 1]));
        }
    }
    return new Float32Array(out);
}

function buildGround(group, config) {
    const geometry = new THREE.BufferGeometry();
    const positions = landPositions(config);
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const normals = new Float32Array(positions.length);
    for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
    geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    const ground = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: config.world.ground.color, side: THREE.DoubleSide }));
    ground.name = 'ground';
    ground.frustumCulled = false;
    group.add(ground);
}

function buildRidge(group, world) {
    const r = world.ridge;
    // The slab's far face is at `front`, a little ahead of the gun, and it
    // runs back out of sight behind the seat.
    const ridge = box(r.width, r.top, r.depth, lit(r.color), 0, r.top / 2, r.front + r.depth / 2);
    ridge.name = 'ridge';
    group.add(ridge);

    const p = world.parapet;
    const wall = lit(p.color);
    const y = r.top + p.height / 2;
    const front = box(p.half * 2 + p.thick, p.height, p.thick, wall, 0, y, p.front);
    front.name = 'parapet';
    group.add(front);
    for (const sign of [-1, 1]) {
        group.add(box(p.thick, p.height, -p.front + 1.5, wall, sign * p.half, y, p.front / 2 + 0.75));
    }
}

function buildRunway(group, world) {
    const r = world.runway;
    const length = r.from - r.to;
    const strip = box(r.half * 2, r.lift, length, laid(r.color), 0, r.lift / 2, (r.from + r.to) / 2);
    strip.name = 'runway';
    group.add(strip);
    const marks = [...stripeSpots(r), ...barSpots(r)].map((m) => ({
        x: m.x, y: r.lift * 1.5, z: m.z, width: m.width, height: r.lift, depth: m.length
    }));
    const paint = laid(r.paint);
    paint.polygonOffsetFactor = -4;
    paint.polygonOffsetUnits = -4;
    group.add(boxes(marks, paint, 'runway-paint'));

    const spots = lightSpots(r);
    const positions = new Float32Array(spots.length * 3);
    spots.forEach((s, i) => { positions[i * 3] = s.x; positions[i * 3 + 1] = r.lights.height; positions[i * 3 + 2] = s.z; });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    // Lit, and dimmed by the fog like everything else: no exception is made
    // for them, so they cannot give away what the fog hides.
    const lights = new THREE.Points(geometry, new THREE.PointsMaterial({
        color: r.lights.color, size: r.lights.size, sizeAttenuation: true, fog: true
    }));
    lights.name = 'runway-lights';
    lights.frustumCulled = false;
    group.add(lights);
}

function buildBarricade(group, world) {
    const a = world.airliner;
    const spots = barricadeSpots(world.barricade);
    const material = lit(a.color);
    group.add(boxes(spots.map((s) => ({
        x: s.x, y: a.belly + a.body / 2, z: s.z, width: a.length, height: a.body, depth: a.body
    })), material, 'airliners'));
    group.add(boxes(spots.map((s) => ({
        x: s.x - s.nose * a.length * 0.04, y: a.belly + a.body * 0.3, z: s.z, width: a.chord, height: 0.9, depth: a.wing
    })), material, 'airliner-wings'));
    group.add(boxes(spots.map((s) => ({
        x: s.x - s.nose * (a.length - a.finLength) / 2, y: a.belly + a.body + a.fin / 2, z: s.z,
        width: a.finLength, height: a.fin, depth: 0.9
    })), material, 'airliner-fins'));
}

function buildMasts(group, world) {
    const m = world.masts;
    const material = lit(m.color);
    const spots = mastSpots(m);
    group.add(boxes(spots.map((s) => ({
        x: s.x, y: m.height / 2, z: s.z, width: m.shaft, height: m.height, depth: m.shaft
    })), material, 'masts'));
    group.add(boxes(spots.map((s) => ({
        x: s.x, y: m.height - m.shaft / 2, z: s.z, width: m.head, height: m.shaft, depth: m.shaft
    })), material, 'mast-heads'));
    // The lamps are lit, and take the fog like the mast they hang on.
    const lamp = new THREE.MeshBasicMaterial({ color: m.lamp, fog: true });
    group.add(boxes(spots.map((s) => ({
        x: s.x, y: m.height - m.shaft * 1.3, z: s.z + m.shaft * 0.6, width: m.head * 0.9, height: m.shaft * 0.5, depth: 0.4
    })), lamp, 'mast-lamps'));
}

function buildTower(group, world) {
    const t = world.tower;
    const material = lit(t.color);
    const tower = new THREE.Group();
    tower.name = 'control-tower';
    const shaft = t.height - t.cabHeight;
    tower.add(box(t.shaft, shaft, t.shaft, material, 0, shaft / 2, 0));
    const cab = box(t.cab, t.cabHeight, t.cab, material, 0, shaft + t.cabHeight / 2, 0);
    cab.name = 'control-cab';
    tower.add(cab);
    tower.position.set(t.x, 0, t.z);
    group.add(tower);
}

function buildHangars(group, world) {
    group.add(boxes(world.hangars.map((h) => ({
        x: h.x, y: h.height / 2, z: h.z, width: h.width, height: h.height, depth: h.depth
    })), lit(world.hangar.color), 'hangars'));
}

/** The seawall along the left edge of the land: one box a stretch. */
export function seawallSpots(config) {
    const wall = config.world.seawall;
    const rows = spitRows(config);
    const out = [];
    for (let i = 0; i < rows.length - 1; i++) {
        const a = rows[i];
        const b = rows[i + 1];
        const dx = b.left - a.left;
        const dz = b.z - a.z;
        out.push({
            x: (a.left + b.left) / 2, y: wall.height / 2, z: (a.z + b.z) / 2,
            width: wall.thick, height: wall.height, depth: Math.hypot(dx, dz) + 0.5,
            // Along the edge, whichever way the rows happen to run.
            turn: Math.atan(dx / dz)
        });
    }
    return out;
}

function buildSeawall(group, config) {
    group.add(boxes(seawallSpots(config), lit(config.world.seawall.color), 'seawall'));
}

function buildPeople(group, world) {
    const people = new THREE.Group();
    people.name = 'people';
    people.position.y = world.ridge.top;
    for (const p of world.people) {
        // Facing the city, so the visitor sees their backs.
        people.add(createPerson({
            role: 'soldier', x: p.x, z: p.z, rotationY: Math.PI,
            shirtColor: p.shirt, sleeveColor: p.shirt, pantsColor: p.pants, hairStyle: 'buzz'
        }));
    }
    group.add(people);
}

/** Build the airfield into `scene`, in boxes. Returns its group. */
export function buildWorld(scene, config) {
    const world = config.world;
    const group = new THREE.Group();
    group.name = 'world';
    buildGround(group, config);
    buildRidge(group, world);
    buildRunway(group, world);
    buildBarricade(group, world);
    buildMasts(group, world);
    buildTower(group, world);
    buildHangars(group, world);
    buildSeawall(group, config);
    buildPeople(group, world);
    scene.add(group);
    return { group };
}
