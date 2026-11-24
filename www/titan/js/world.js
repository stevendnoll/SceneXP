// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * world.js - the plain, the ridge, and the things on them.
 *
 * AT T0 THIS IS A GRAY-BOX. Every landmark is a plain box (or a cylinder
 * for the water tower's tank) at its real size and in its real place, which
 * is all the first question needs: does a titan read as enormous beside
 * things whose size everybody knows? The two figures beside the gun are the
 * exception. They are real people from the shared person part, because a
 * person is the scale cue nothing else replaces. The dressed world is T6.
 *
 * WHERE THINGS STAND is worked out by the pure functions at the top, and the
 * builders below only put a box at each answer, so a test can ask where the
 * pylons are without building any.
 *
 * NOTHING IS BUILT BEHIND THE SEAT. The gun turns 65 degrees to either side
 * and the widest frame sees another 46 beyond that, so the world is dressed
 * to a little past 110 degrees and stops.
 *
 * Every material here takes scene fog, which is what hides the far end of
 * the plain. tests/titan-fog walks the scene and holds that.
 */

import { createPerson } from '../../shared/js/people-1.0.0.min.js';

/** A small seeded source (mulberry32), for the city's skyline. */
export function seeded(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** Evenly spaced numbers from `from` to `to` inclusive, `every` apart. */
function spaced(from, to, every) {
    const out = [];
    for (let v = from; v <= to + 1e-6; v += every) out.push(v);
    return out;
}

/** Where the highway's piers stand: `{ x, z }` along its length. */
export function pierSpots(highway) {
    const half = highway.span / 2;
    return spaced(-half, half, highway.pierEvery).map((x) => ({ x, z: -highway.range }));
}

/** Where the pylons stand. */
export function pylonSpots(pylons) {
    return spaced(pylons.from, pylons.to, pylons.every).map((x) => ({ x, z: -pylons.range }));
}

/** The city's towers: `{ x, z, width, depth, height }`, the same every time. */
export function cityBlocks(city) {
    const random = seeded(city.seed);
    const blocks = [];
    for (let i = 0; i < city.count; i++) {
        const width = 28 + random() * 44;
        const depth = 28 + random() * 44;
        // Squared, so most are modest and a few stand well clear of the rest.
        const tall = random();
        blocks.push({
            x: (random() - 0.5) * city.width,
            z: -(city.range + random() * city.depth),
            width,
            depth,
            height: city.minHeight + tall * tall * (city.maxHeight - city.minHeight)
        });
    }
    return blocks;
}

// ---- Builders ---------------------------------------------------------------

function lit(color) {
    return new THREE.MeshLambertMaterial({ color, flatShading: true });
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
    // The instances are spread across the whole plain, and the bounds three
    // would cull them by are those of one unit box at the origin.
    mesh.frustumCulled = false;
    return mesh;
}

function buildGround(group, world) {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(world.ground.size, world.ground.size), lit(world.ground.color));
    ground.rotation.x = -Math.PI / 2;
    ground.name = 'ground';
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

function buildHighway(group, world) {
    const h = world.highway;
    const material = lit(h.color);
    const deck = box(h.span, h.deck, h.width, material, 0, h.top - h.deck / 2, -h.range);
    deck.name = 'highway';
    group.add(deck);
    const under = h.top - h.deck;
    group.add(boxes(pierSpots(h).map((s) => ({
        x: s.x, y: under / 2, z: s.z, width: h.pier, height: under, depth: h.width * 0.6
    })), material, 'highway-piers'));
}

function buildPylons(group, world) {
    const p = world.pylons;
    const material = lit(p.color);
    const spots = pylonSpots(p);
    group.add(boxes(spots.map((s) => ({
        x: s.x, y: p.height / 2, z: s.z, width: p.shaft, height: p.height, depth: p.shaft
    })), material, 'pylons'));
    group.add(boxes(spots.map((s) => ({
        x: s.x, y: p.height - p.shaft, z: s.z, width: p.arm, height: p.shaft * 0.5, depth: p.shaft * 0.5
    })), material, 'pylon-arms'));
}

function buildWaterTower(group, world) {
    const t = world.waterTower;
    const material = lit(t.color);
    const tower = new THREE.Group();
    tower.name = 'water-tower';
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(t.radius, t.radius, t.tank, 12), material);
    tank.position.y = t.height - t.tank / 2;
    tower.add(tank);
    const reach = t.radius * 0.7;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        tower.add(box(t.leg, t.height - t.tank, t.leg, material, sx * reach, (t.height - t.tank) / 2, sz * reach));
    }
    tower.position.set(t.x, 0, t.z);
    group.add(tower);
}

function buildBuses(group, world) {
    const b = world.bus;
    group.add(boxes(world.buses.map((s) => ({
        x: s.x, y: s.y + b.height / 2, z: s.z, turn: s.turn, width: b.width, height: b.height, depth: b.length
    })), lit(b.color), 'buses'));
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

function buildCity(group, world) {
    const city = boxes(cityBlocks(world.city).map((b) => ({
        x: b.x, y: b.height / 2, z: b.z, width: b.width, height: b.height, depth: b.depth
    })), lit(world.city.color), 'city');
    group.add(city);
    return city;
}

/**
 * Build the gray-box world into `scene`. Returns the group and the city, so
 * the orchestrator can hide the city when the fog covers it (T6).
 */
export function buildWorld(scene, config) {
    const world = config.world;
    const group = new THREE.Group();
    group.name = 'world';
    buildGround(group, world);
    buildRidge(group, world);
    buildHighway(group, world);
    buildPylons(group, world);
    buildWaterTower(group, world);
    buildBuses(group, world);
    buildPeople(group, world);
    const city = buildCity(group, world);
    scene.add(group);
    return { group, city };
}
