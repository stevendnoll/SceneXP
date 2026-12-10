// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * world.js - the airfield, the berm, and the things on them.
 *
 * The gun is dug in on a berm across the seaward end of a runway that runs
 * straight back to the city, and the bay is on both flanks. E1 laid that out
 * in plain boxes, each at its real size and in its real place. T6 DRESSED
 * IT, and moved nothing: the airliners, the masts, the tower, the hangars
 * and the rest are shapes now (landmarks.js says what each is made of), the
 * ground has taxiways, an apron and craters on it, and the runway has its
 * number. The people on it are the soldiers of the line, and they are
 * soldierview.js's.
 *
 * A TITAN KNOCKS DOWN WHAT IT WALKS THROUGH. `flatten` is told what a
 * footfall reached (landmarks.js stepOn) and swaps that airliner, mast or
 * truck for what is left of it, or puts that runway light out. `reset`
 * stands everything up again for the next run.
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

import { cityShore, cityGround } from './skyline.min.js';
import {
    airlinerParts, mastParts, truckParts, towerParts, cabParts, hangarParts, tankParts,
    thresholdMarks, pavedSpots, craterSpots, capSpots, lightSpots, barricadeSpots, mastSpots, flattenSpots
} from './landmarks.min.js';

// Where the things a foot can knock down stand. They live in landmarks.js
// since the rules began to read them (hazards.js), and are still to be had
// from here.
export { lightSpots, barricadeSpots, mastSpots, flattenSpots };
import { solidOf, lumpOf, partMaterial, stood, flattenable } from './landmarkview.min.js';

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

/** Every mark of paint on the runway: its stripes, its bars, the bars of
 *  its threshold and its number. */
export function runwayMarks(world) {
    return [...stripeSpots(world.runway), ...barSpots(world.runway), ...thresholdMarks(world)];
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

/**
 * THE BERM, WITH THE TRENCH CUT INTO IT, as boxes `{ x, y, z, width,
 * height, depth, color }` (pure). The slab's far face is at `front`, a
 * little ahead of the gun, and it runs back out of sight behind the seat.
 * Across the trench's width (config `soldiers.trench`) it is solid between
 * the stretches and cut down to the trench's floor along each, so the near
 * edge is a real edge the seat looks over, and the far wall stands behind
 * the soldiers (Steve's QA, 2026-11-27: the trench was "basically a dark
 * rectangle", painted on a solid top with the soldiers sunk through it).
 */
export function ridgeParts(world) {
    const r = world.ridge;
    const T = world.soldiers.trench;
    const far = T.z - T.width / 2;
    const near = T.z + T.width / 2;
    const floor = r.top - T.depth;
    const part = (x0, x1, y0, y1, z0, z1, color) => ({
        x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, width: x1 - x0, height: y1 - y0, depth: z1 - z0, color
    });
    const left = -r.width / 2;
    const right = r.width / 2;
    const out = [
        part(left, right, 0, r.top, r.front, far, r.color),
        part(left, right, 0, r.top, near, r.front + r.depth, r.color)
    ];
    let x = left;
    for (const [from, to] of [...T.runs].sort((a, b) => a[0] - b[0])) {
        if (from > x) out.push(part(x, from, 0, r.top, far, near, r.color));
        out.push(part(from, to, 0, floor, far, near, T.color));
        x = to;
    }
    if (x < right) out.push(part(x, right, 0, r.top, far, near, r.color));
    return out;
}

function buildRidge(group, world) {
    const r = world.ridge;
    const parts = ridgeParts(world).map((one) => ({
        shape: 'box', size: [one.width, one.height, one.depth], at: [one.x, one.y, one.z], turn: [0, 0, 0], tone: 1, color: one.color
    }));
    const ridge = new THREE.Mesh(solidOf(parts, r.color), partMaterial());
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
    const marks = runwayMarks(world).map((m) => ({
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
    const attribute = new THREE.BufferAttribute(positions, 3);
    geometry.setAttribute('position', attribute);
    // Lit, and dimmed by the fog like everything else: no exception is made
    // for them, so they cannot give away what the fog hides.
    const lights = new THREE.Points(geometry, new THREE.PointsMaterial({
        color: r.lights.color, size: r.lights.size, sizeAttenuation: true, fog: true
    }));
    lights.name = 'runway-lights';
    lights.frustumCulled = false;
    group.add(lights);
    // A LIGHT THAT IS OUT IS A LIGHT THAT IS NOT THERE: it is put far under
    // the ground, since a point has no size to shrink.
    const set = (index, lit) => {
        positions[index * 3 + 1] = lit ? r.lights.height : -r.lights.buried;
        attribute.needsUpdate = true;
    };
    return {
        out: (index) => { if (index >= 0 && index < spots.length) set(index, false); },
        reset: () => spots.forEach((_, i) => set(i, true))
    };
}

/** The taxiways, the apron and the craters: what makes the field a place. */
function buildPaved(group, config) {
    const world = config.world;
    const paved = pavedSpots(world);
    const material = laid(0xffffff);
    material.polygonOffsetFactor = -1;
    material.polygonOffsetUnits = -1;
    const lift = world.runway.lift;
    const mesh = boxes(paved.map((p) => ({ x: p.x, y: lift / 2, z: p.z, width: p.width, height: lift, depth: p.length })), material, 'paved');
    const tint = new THREE.Color();
    paved.forEach((p, i) => mesh.setColorAt(i, tint.set(p.color)));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);

    // A crater is a dark round patch, over the ground, the taxiways and the
    // runway, and under the runway's paint.
    const craters = craterSpots(world, (depth, side) => landHalf(depth, side, config));
    const scorch = laid(world.craters.color);
    scorch.polygonOffsetFactor = -3;
    scorch.polygonOffsetUnits = -3;
    const disc = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 9), scorch, craters.length);
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const turn = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    craters.forEach((c, i) => {
        position.set(c.x, lift, c.z);
        turn.setFromAxisAngle(up, c.turn);
        scale.set(c.width, lift, c.length);
        disc.setMatrixAt(i, matrix.compose(position, turn, scale));
    });
    disc.instanceMatrix.needsUpdate = true;
    disc.name = 'craters';
    disc.frustumCulled = false;
    group.add(disc);
}

function buildBarricade(group, world, material) {
    const a = world.airliner;
    const planes = flattenable(solidOf(airlinerParts(a), a.color), solidOf(airlinerParts(a, true), a.color), material, barricadeSpots(world.barricade), 'airliners');
    group.add(planes.up, planes.down);
    return planes;
}

function buildMasts(group, world, material) {
    const m = world.masts;
    const spots = mastSpots(m);
    const masts = flattenable(solidOf(mastParts(m), m.color), solidOf(mastParts(m, true), m.color), material, spots, 'masts', { falls: true });
    group.add(masts.up, masts.down);
    // The lamps are lit, and take the fog like the mast they hang on.
    const lamp = new THREE.MeshBasicMaterial({ color: m.lamp, fog: true });
    const lampSpots = spots.map((s) => ({
        x: s.x, y: m.height - m.shaft * 1.3, z: s.z + m.shaft * 0.6, width: m.head * 0.9, height: m.shaft * 0.5, depth: 0.4
    }));
    const lamps = boxes(lampSpots, lamp, 'mast-lamps');
    group.add(lamps);
    const gone = new THREE.Matrix4().makeScale(0, 0, 0);
    const lit = spots.map((_, i) => { const at = new THREE.Matrix4(); lamps.getMatrixAt(i, at); return at; });
    return {
        ...masts,
        // A fallen mast's lamps are out.
        flatten(index, toward) {
            masts.flatten(index, toward);
            if (!lit[index]) return;
            lamps.setMatrixAt(index, gone);
            lamps.instanceMatrix.needsUpdate = true;
        },
        reset() {
            masts.reset();
            lit.forEach((at, i) => lamps.setMatrixAt(i, at));
            lamps.instanceMatrix.needsUpdate = true;
        }
    };
}

function buildTrucks(group, world, material) {
    const t = world.truck;
    const trucks = flattenable(solidOf(truckParts(t), t.color), solidOf(truckParts(t, true), t.color), material, world.trucks, 'trucks');
    group.add(trucks.up, trucks.down);
    return trucks;
}

function buildTower(group, world, material) {
    const t = world.tower;
    const tower = new THREE.Group();
    tower.name = 'control-tower';
    const shaft = new THREE.Mesh(solidOf(towerParts(t), t.color), material);
    shaft.name = 'control-shaft';
    const cab = new THREE.Mesh(solidOf(cabParts(t), t.glass), material);
    cab.name = 'control-cab';
    tower.add(shaft, cab);
    tower.position.set(t.x, 0, t.z);
    group.add(tower);
}

function buildHangars(group, world, material) {
    // One hangar a unit on a side, stretched to each one's own size.
    group.add(stood(solidOf(hangarParts(world.hangar), world.hangar.color), material, world.hangars, 'hangars'));
}

/** The fuel tanks, standing and burst, as a truck is: a tank can be set off
 *  (hazards.js) and trodden on. */
function buildTanks(group, world, material) {
    const tanks = flattenable(solidOf(tankParts(world.tank), world.tank.color), solidOf(tankParts(world.tank, true), world.tank.color), material, world.tanks, 'fuel-tanks');
    group.add(tanks.up, tanks.down);
    return tanks;
}

/** The sandbags that cap the parapet, each a lump of its own shade. */
function buildCap(group, world) {
    const cap = world.cap;
    const material = new THREE.MeshLambertMaterial({ color: cap.color, flatShading: true, vertexColors: true });
    const spots = capSpots(world).map((s) => ({ ...s, width: cap.bag[0], height: cap.bag[1], depth: cap.bag[2] }));
    group.add(stood(lumpOf(7, cap.lump), material, spots, 'parapet-cap'));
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

/**
 * Build the airfield into `scene`. Returns its group, `flatten(hit)` for
 * what a footfall reached (one of landmarks.js stepOn's answers) and
 * `reset()` to stand everything up again.
 */
export function buildWorld(scene, config) {
    const world = config.world;
    const group = new THREE.Group();
    group.name = 'world';
    const material = partMaterial();
    buildGround(group, config);
    buildRidge(group, world);
    buildCap(group, world);
    const lights = buildRunway(group, world);
    buildPaved(group, config);
    const kinds = {
        airliner: buildBarricade(group, world, material),
        mast: buildMasts(group, world, material),
        truck: buildTrucks(group, world, material),
        tank: buildTanks(group, world, material)
    };
    buildTower(group, world, material);
    buildHangars(group, world, material);
    buildSeawall(group, config);
    scene.add(group);
    return {
        group,
        flatten(hit) {
            if (hit.kind === 'light') lights.out(hit.index);
            else if (kinds[hit.kind]) kinds[hit.kind].flatten(hit.index, hit.toward);
        },
        reset() {
            lights.reset();
            for (const kind of Object.values(kinds)) kind.reset();
        }
    };
}
