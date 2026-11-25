// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * sea.js - the bay on both flanks: the waves' arithmetic, and their mesh.
 *
 * ROUGH IN ITS OUTLINE, because that is all a low seat can see (PLANNING
 * 5.8). From thirteen meters up, water 150 meters away is five degrees below
 * the horizon and water at the fog is one, so the whole bay is a band under
 * four degrees tall. Shading on its surface will hardly show. What shows is
 * what stands up out of it: crests against the fog, and lines of white. So
 * the vertices really move, and the tops of the waves are white.
 *
 * GERSTNER WAVES, NOT SINES. A sine has crests and troughs of one shape and
 * reads as corrugated iron (High Water's first lesson, www/highwater/js/
 * water.js). A Gerstner wave carries the water forward at a crest and back in
 * a trough, which narrows the crests and broadens the troughs. This is that
 * technique and not that module: High Water's is a shorebreak seen from the
 * sand, with a beach, a tide and a sky of its own compiled into it.
 *
 * ARITHMETIC FIRST. `waveAt` is the surface as plain numbers, and the vertex
 * shader's text is WRITTEN FROM THE SAME TABLE (`seaChunk`), so a ship that
 * rides `waveAt` rides the water that is drawn. A shader is a string, and
 * tests/titan-sea holds the string to the table.
 *
 * A BUILT-IN MATERIAL, WITH THE MOVE SPLICED IN. So the sea takes the
 * stage's fog and its lights like everything else, and tests/titan-fog needs
 * no exception for it. It is flat shaded, which the site's look asks for and
 * which also means the shader works its own normals out of the moved
 * surface: none are computed here.
 *
 * TWO WEDGES OF MESH, one on each flank, laid out from the gun (High
 * Water's "the mesh is measured from the camera"): rays that turn from the
 * land's edge round to behind the frame, each with its vertices close
 * together near the gun and wider apart further out, to the fog's far
 * distance and no further. A wave shorter than the mesh can carry at a
 * distance is faded out before it gets there (`reach`).
 */

import { onSpit } from './world.min.js';
import { shipParts } from './landmarks.min.js';
import { solidOf, partMaterial } from './landmarkview.min.js';

const TAU = Math.PI * 2;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

function smoothstep(edge0, edge1, x) {
    const t = clamp01((x - edge0) / (edge1 - edge0));
    return t * t * (3 - 2 * t);
}

/** Where a wave has begun to fade, as a share of its reach. */
export const FADE_FROM = 0.6;

/**
 * Each wave as the numbers the surface is made of: `k` its wave number, `w`
 * how fast its phase turns, `dx` and `dz` the way it travels, `up` half its
 * height, and `along` how far the water is carried forward at a crest.
 */
export function waveNumbers(sea) {
    return sea.waves.map((wave) => {
        const k = TAU / wave.length;
        const up = wave.height / 2;
        return {
            k,
            w: Math.sqrt(sea.gravity * k),
            dx: Math.sin(wave.bearing),
            dz: -Math.cos(wave.bearing),
            up,
            along: up * wave.sharp,
            reach: wave.reach
        };
    });
}

/** The greatest height the surface can stand above still water. */
export function greatest(sea) {
    return sea.waves.reduce((sum, wave) => sum + wave.height / 2, 0);
}

/**
 * How steep the sea is at its sharpest: the sum of each wave's forward carry
 * times its wave number. At 1 a crest folds over on itself, which a
 * heightfield cannot draw.
 */
export function steepness(sea) {
    return waveNumbers(sea).reduce((sum, wave) => sum + wave.k * wave.along, 0);
}

/**
 * Where the water that rests at (x, z) is at `seconds`, as an offset
 * `{ x, y, z }` from there, with the sea at `size` of its largest.
 */
export function waveAt(x, z, seconds, size, sea) {
    const far = Math.hypot(x, z);
    const out = { x: 0, y: 0, z: 0 };
    for (const wave of waveNumbers(sea)) {
        const fade = 1 - smoothstep(wave.reach * FADE_FROM, wave.reach, far);
        const turn = wave.k * (wave.dx * x + wave.dz * z) - wave.w * seconds;
        const c = Math.cos(turn);
        out.x += fade * wave.along * wave.dx * c;
        out.z += fade * wave.along * wave.dz * c;
        out.y += fade * wave.up * Math.sin(turn);
    }
    out.x *= size;
    out.y *= size;
    out.z *= size;
    return out;
}

/** A number as GLSL will read it: always with a decimal point. */
export function glsl(value) {
    const text = Number(value).toFixed(5);
    return text.includes('.') ? text : `${text}.0`;
}

/**
 * The shader text for this sea: `head` declares the uniforms and the
 * function, `move` is the line that moves a vertex, and `foam` the line that
 * whitens a crest. Written from `waveNumbers`, one block a wave.
 */
export function seaChunk(sea) {
    const lines = waveNumbers(sea).map((wave) => [
        '    {',
        `        float fade = 1.0 - smoothstep( ${glsl(wave.reach * FADE_FROM)}, ${glsl(wave.reach)}, far );`,
        `        float turn = ${glsl(wave.k)} * ( ${glsl(wave.dx)} * p.x + ${glsl(wave.dz)} * p.z ) - ${glsl(wave.w)} * uSeaTime;`,
        '        float c = cos( turn );',
        `        o.x += fade * ${glsl(wave.along * wave.dx)} * c;`,
        `        o.z += fade * ${glsl(wave.along * wave.dz)} * c;`,
        `        o.y += fade * ${glsl(wave.up)} * sin( turn );`,
        '    }'
    ].join('\n'));
    return {
        head: [
            'uniform float uSeaTime;',
            'uniform float uSeaSize;',
            'varying float vSeaCrest;',
            'vec3 seaWave( vec3 p ) {',
            '    float far = length( p.xz );',
            '    vec3 o = vec3( 0.0 );',
            ...lines,
            '    return o * uSeaSize;',
            '}'
        ].join('\n'),
        move: `vec3 seaMove = seaWave( transformed );\n\ttransformed += seaMove;\n\tvSeaCrest = seaMove.y / ${glsl(greatest(sea))};`,
        tail: 'uniform vec3 uSeaFoam;\nvarying float vSeaCrest;',
        foam: `diffuseColor.rgb = mix( diffuseColor.rgb, uSeaFoam, smoothstep( ${glsl(sea.cap[0])}, ${glsl(sea.cap[1])}, vSeaCrest ) );`
    };
}

const ANCHORS = {
    vertexHead: '#include <common>',
    vertexMove: '#include <begin_vertex>',
    fragmentHead: '#include <common>',
    fragmentFoam: '#include <color_fragment>'
};

/**
 * Splice the sea into a built-in material's shader. Returns false, and
 * leaves the shader alone, if any of the four lines it hangs on is missing,
 * which is what a three.js upgrade that reworded one would look like.
 */
export function spliceSea(shader, sea) {
    const has = shader.vertexShader.includes(ANCHORS.vertexHead) && shader.vertexShader.includes(ANCHORS.vertexMove)
        && shader.fragmentShader.includes(ANCHORS.fragmentHead) && shader.fragmentShader.includes(ANCHORS.fragmentFoam);
    if (!has) return false;
    const chunk = seaChunk(sea);
    shader.vertexShader = shader.vertexShader
        .replace(ANCHORS.vertexHead, `${ANCHORS.vertexHead}\n${chunk.head}`)
        .replace(ANCHORS.vertexMove, `${ANCHORS.vertexMove}\n\t${chunk.move}`);
    shader.fragmentShader = shader.fragmentShader
        .replace(ANCHORS.fragmentHead, `${ANCHORS.fragmentHead}\n${chunk.tail}`)
        .replace(ANCHORS.fragmentFoam, `${ANCHORS.fragmentFoam}\n\t${chunk.foam}`);
    return true;
}

/**
 * How far along a ray from the gun the land ends and the water begins, on
 * one `side` (-1 left, +1 right) at a `bearing` out from straight ahead.
 * THE MESH IS LAID ALONG RAYS AND NOT IN RINGS BECAUSE OF THIS: a ray from
 * the gun leaves the land once, wherever it points, but a ring round the gun
 * can cross the apron's edge from land to water and back again, and a mesh
 * of rings had flipped triangles there (tests/titan-sea found them). A ray
 * that points up the runway leaves the spit at the city's waterfront, where
 * there is no water (`reachesWater`).
 */
export function coastRange(bearing, side, config, most = config.world.spit.shore * 2) {
    const dry = (range) => onSpit(side * range * Math.sin(bearing), -range * Math.cos(bearing), config);
    let lo = 0;
    let hi = most;
    for (let i = 0; i < 40; i++) {
        const mid = (lo + hi) / 2;
        if (dry(mid)) lo = mid;
        else hi = mid;
    }
    return hi;
}

/**
 * Whether a ray from the gun comes to water: it leaves the spit by its side
 * and not by its far end, which is the city's waterfront.
 */
export function reachesWater(bearing, side, config) {
    return coastRange(bearing, side, config) * Math.cos(bearing) < config.world.spit.shore - 1;
}

/**
 * The first bearing, turning out from straight ahead, whose ray reaches
 * water. Nearer the middle than this, a ray is on the airfield all the way
 * to the city.
 */
export function firstWetBearing(side, config) {
    let lo = 0;
    let hi = Math.PI / 2;
    for (let i = 0; i < 40; i++) {
        const mid = (lo + hi) / 2;
        if (reachesWater(mid, side, config)) hi = mid;
        else lo = mid;
    }
    return hi;
}

/** The ranges of the vertices along one ray, from `from` out to `to`: close
 *  together near the gun and wider apart further out. */
export function rayRanges(from, to, rings) {
    return Array.from({ length: rings + 1 }, (_, j) => from * (to / from) ** (j / rings));
}

/** How far under the land's edge each ray's first vertex is tucked, meters. */
export const TUCK = 5;

/**
 * The mesh's vertices and triangles for both flanks: `positions` at still
 * water, and `index`. One column of vertices a ray, from just under the
 * land's edge out to the mesh's far distance, and the rays turn from the
 * first that reaches water round to `behind`.
 */
export function seaGrid(config, { mobile = false } = {}) {
    const sea = config.sea;
    const mesh = sea.mesh;
    const rings = mobile ? mesh.mobile.rings : mesh.rings;
    const columns = mobile ? mesh.mobile.columns : mesh.columns;
    const positions = [];
    const index = [];
    for (const side of [-1, 1]) {
        const base = positions.length / 3;
        const first = firstWetBearing(side, config);
        for (let i = 0; i <= columns; i++) {
            const bearing = first + (mesh.behind - first) * (i / columns);
            const coast = Math.max(1, coastRange(bearing, side, config) - TUCK);
            for (const range of rayRanges(Math.min(coast, mesh.far - 1), mesh.far, rings)) {
                positions.push(side * range * Math.sin(bearing), sea.level, -range * Math.cos(bearing));
            }
        }
        for (let i = 0; i < columns; i++) {
            for (let j = 0; j < rings; j++) {
                // a and b are one ray, c and d the next one round.
                const a = base + i * (rings + 1) + j;
                const b = a + 1;
                const c = a + rings + 1;
                const d = c + 1;
                // Wound to face up on either flank.
                if (side > 0) index.push(a, c, b, b, c, d);
                else index.push(a, b, c, b, d, c);
            }
        }
    }
    return { positions: new Float32Array(positions), index, rings, columns };
}

/**
 * WHERE THE SHIP IS (TASKS T6): riding the same waves the water is drawn
 * with. The water's height is read at its bow, its stern and either beam,
 * and the ship is lifted to their middle and tipped by their differences:
 * `{ x, y, z, pitch, roll, heading }`, with `pitch` bow-up and `roll` to
 * starboard, and its list always on it.
 */
export function shipAt(seconds, size, config) {
    const ship = config.sea.ship;
    const sea = config.sea;
    // Its bow is toward `heading`, a bearing from -z round to +x.
    const fx = Math.sin(ship.heading);
    const fz = -Math.cos(ship.heading);
    const reach = ship.length * 0.36;
    const half = ship.beam / 2;
    const at = (along, across) => waveAt(ship.x + fx * along - fz * across, ship.z + fz * along + fx * across, seconds, size, sea).y;
    const bow = at(reach, 0);
    const stern = at(-reach, 0);
    const starboard = at(0, half);
    const port = at(0, -half);
    return {
        x: ship.x,
        y: sea.level + (bow + stern + starboard + port) / 4,
        z: ship.z,
        pitch: Math.atan2(bow - stern, reach * 2),
        roll: ship.list + Math.atan2(port - starboard, ship.beam),
        heading: ship.heading
    };
}

/**
 * The sea in the scene. `update(seconds, size)` moves it: the clock the
 * waves run on, and the sea's size as a share of its largest (weather.js).
 */
export function createSea(scene, config, { mobile = false } = {}) {
    const sea = config.sea;
    const grid = seaGrid(config, { mobile });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(grid.positions, 3));
    geometry.setIndex(grid.index);

    const uniforms = {
        uSeaTime: { value: 0 },
        uSeaSize: { value: config.weather.sea.calm },
        uSeaFoam: { value: new THREE.Color(sea.foam) }
    };
    const material = new THREE.MeshLambertMaterial({ color: sea.color, flatShading: true });
    material.onBeforeCompile = (shader) => {
        if (!spliceSea(shader, sea)) return;
        Object.assign(shader.uniforms, uniforms);
    };
    // One program for this sea and no other material's.
    material.customProgramCacheKey = () => 'titan-sea';

    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'sea';
    // Its vertices move in the shader, so the bounds it would be culled by
    // are not where it is.
    mesh.frustumCulled = false;

    // Still water under and beyond the mesh, lower than any trough, so there
    // is water wherever the mesh is not: past the fog when it lifts, and in
    // the sliver behind the land's tip.
    const span = (config.world.spit.shore + config.world.spit.cityDeep) * 2;
    const still = new THREE.Mesh(new THREE.PlaneGeometry(span, span), new THREE.MeshLambertMaterial({ color: sea.color }));
    still.rotation.x = -Math.PI / 2;
    still.position.y = sea.level - greatest(sea) - 0.3;
    still.name = 'sea-far';

    // The ship, which rides it (shipAt).
    const hull = new THREE.Mesh(solidOf(shipParts(sea.ship), sea.ship.color), partMaterial());
    hull.name = 'ship';
    hull.rotation.order = 'YXZ';
    const ride = (seconds, size) => {
        const at = shipAt(seconds, size, config);
        hull.position.set(at.x, at.y, at.z);
        // Its bow is built toward -z: turned to its heading, then tipped.
        hull.rotation.set(at.pitch, -at.heading, -at.roll);
    };
    ride(0, config.weather.sea.calm);

    const group = new THREE.Group();
    group.name = 'bay';
    group.add(still, mesh, hull);
    scene.add(group);

    return {
        group,
        mesh,
        still,
        uniforms,
        grid,
        ship: hull,
        update(seconds, size) {
            uniforms.uSeaTime.value = seconds;
            uniforms.uSeaSize.value = size;
            ride(seconds, size);
        }
    };
}
