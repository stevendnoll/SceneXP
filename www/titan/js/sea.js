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
 * AND IT HAS TO READ AS WATER (Steve's look at T6: "The water doesn't really
 * read as water - could we have higher waves?"). Higher waves, yes: a long
 * swell three times the height of the first sea's tallest wave, with the
 * water set lower so that no crest reaches the airfield. But height alone
 * would not do it in a band four degrees tall, so three more things say
 * water. ITS COLOR is a deep blue-green, where it was a gray near the
 * runway's own. IT SHINES: seen at a glancing angle water is a mirror of the
 * sky, and the face of a wave turned toward the eye is dark, so the swells
 * are light and dark where they were one tone, and the sun, low behind the
 * city, glitters off whatever facet is turned to it. AND IT BREAKS: where a
 * crest comes in against the land's edge, spray goes up over it, which is
 * the one part of a wave a seat this low sees whole (`breakerStations`).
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

import { onSpit, landHalf } from './world.min.js';
import { shipParts } from './landmarks.min.js';
import { solidOf, partMaterial } from './landmarkview.min.js';
import { breakerOf } from './motes.min.js';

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
 * function, `move` is the line that moves a vertex, `foam` the line that
 * whitens a crest, and `shine` the lines that make it a mirror. Written
 * from `waveNumbers`, one block a wave.
 *
 * THE SHINE IS TWO THINGS, both worked out from the facet's own normal
 * (which flat shading takes from the moved surface, so it is the wave's).
 * `seaGraze` is how glancing the view of this facet is: all of it on flat
 * water far off, and little on the face of a wave turned toward the eye, so
 * the sky's light is on the flats and the backs of the swells and their
 * faces stay deep. `seaSpark` is the sun: bright only where a facet is
 * turned to throw it at the eye. Both are added light, on top of what the
 * scene's own lights give the water's color.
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
        tail: 'uniform vec3 uSeaFoam;\nuniform vec3 uSeaSky;\nuniform vec3 uSeaGlint;\nuniform vec3 uSeaSun;\nvarying float vSeaCrest;',
        foam: `diffuseColor.rgb = mix( diffuseColor.rgb, uSeaFoam, smoothstep( ${glsl(sea.cap[0])}, ${glsl(sea.cap[1])}, vSeaCrest ) );`,
        shine: [
            'vec3 seaView = normalize( vViewPosition );',
            `float seaGraze = pow( 1.0 - clamp( dot( normal, seaView ), 0.0, 1.0 ), ${glsl(sea.shine.power)} );`,
            'vec3 seaSunView = normalize( ( viewMatrix * vec4( uSeaSun, 0.0 ) ).xyz );',
            `float seaSpark = pow( max( dot( normal, normalize( seaSunView + seaView ) ), 0.0 ), ${glsl(sea.shine.sharp)} );`,
            'totalEmissiveRadiance += uSeaSky * seaGraze + uSeaGlint * seaSpark;'
        ].join('\n\t')
    };
}

const ANCHORS = {
    vertexHead: '#include <common>',
    vertexMove: '#include <begin_vertex>',
    fragmentHead: '#include <common>',
    fragmentFoam: '#include <color_fragment>',
    // After three has worked the facet's normal out, and before its lights.
    fragmentShine: '#include <emissivemap_fragment>'
};

/**
 * How glancing a view of a facet is, 0 to 1: the shader's `seaGraze` as
 * plain numbers. `normal` and `toEye` are unit vectors.
 */
export function grazeOf(normal, toEye, shine) {
    const facing = Math.max(0, Math.min(1, normal[0] * toEye[0] + normal[1] * toEye[1] + normal[2] * toEye[2]));
    return (1 - facing) ** shine.power;
}

/**
 * How brightly a facet throws the sun at the eye, 0 to 1: the shader's
 * `seaSpark` as plain numbers. All three are unit vectors, `toSun` and
 * `toEye` from the facet.
 */
export function sparkOf(normal, toSun, toEye, shine) {
    const half = [toSun[0] + toEye[0], toSun[1] + toEye[1], toSun[2] + toEye[2]];
    const length = Math.hypot(half[0], half[1], half[2]) || 1;
    return Math.max(0, (normal[0] * half[0] + normal[1] * half[1] + normal[2] * half[2]) / length) ** shine.sharp;
}

/** The way to the sun, as a unit vector, from the config's light. */
export function sunWay(light) {
    const flat = Math.cos(light.sun.elevation);
    return [Math.sin(light.sun.bearing) * flat, Math.sin(light.sun.elevation), -Math.cos(light.sun.bearing) * flat];
}

/**
 * How much of its shine the sea has when the weather is `dark` of the way
 * to the storm (0 to 1): `{ sky, glint }`, each a share. The sky's light on
 * the water thins to `shine.storm` of itself, and the sun's glitter goes
 * out altogether, since the storm has covered the sun.
 */
export function shineAt(dark, shine) {
    const d = clamp01(dark);
    return { sky: shine.sky * (1 - (1 - shine.storm) * d), glint: shine.glint * (1 - d) };
}

/**
 * Splice the sea into a built-in material's shader. Returns false, and
 * leaves the shader alone, if any of the five lines it hangs on is missing,
 * which is what a three.js upgrade that reworded one would look like.
 */
export function spliceSea(shader, sea) {
    const has = shader.vertexShader.includes(ANCHORS.vertexHead) && shader.vertexShader.includes(ANCHORS.vertexMove)
        && shader.fragmentShader.includes(ANCHORS.fragmentHead) && shader.fragmentShader.includes(ANCHORS.fragmentFoam)
        && shader.fragmentShader.includes(ANCHORS.fragmentShine);
    if (!has) return false;
    const chunk = seaChunk(sea);
    shader.vertexShader = shader.vertexShader
        .replace(ANCHORS.vertexHead, `${ANCHORS.vertexHead}\n${chunk.head}`)
        .replace(ANCHORS.vertexMove, `${ANCHORS.vertexMove}\n\t${chunk.move}`);
    shader.fragmentShader = shader.fragmentShader
        .replace(ANCHORS.fragmentHead, `${ANCHORS.fragmentHead}\n${chunk.tail}`)
        .replace(ANCHORS.fragmentFoam, `${ANCHORS.fragmentFoam}\n\t${chunk.foam}`)
        .replace(ANCHORS.fragmentShine, `${ANCHORS.fragmentShine}\n\t${chunk.shine}`);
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
 * starboard, and its list always on it. `ship` is the freighter unless
 * another is named (the warship, navy.js).
 */
export function shipAt(seconds, size, config, ship = config.sea.ship) {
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
 * WHERE THE SEA BREAKS ON THE LAND (config `sea.breakers`): a station every
 * so many meters along each edge of the spit, `{ x, z, side, out }` each.
 * `x` and `z` are on the land's own edge, where the spray goes up, and
 * `out` is the point just off it where the water's height is read. The
 * same every time.
 */
export function breakerStations(config) {
    const B = config.sea.breakers;
    const out = [];
    for (const side of [-1, 1]) {
        for (let depth = B.from; depth <= B.to + 1e-9; depth += B.every) {
            const edge = side * landHalf(depth, side, config);
            out.push({ x: edge, z: -depth, side, out: [edge + side * B.off, -depth] });
        }
    }
    return out;
}

/**
 * How high the water stands off a station at `seconds`, as a share of the
 * sea's greatest height (the same measure the foam goes by).
 */
export function crestAt(station, seconds, size, sea) {
    return waveAt(station.out[0], station.out[1], seconds, size, sea).y / greatest(sea);
}

/**
 * Whether a crest breaks on a station now, from the water's height there at
 * three moments in a row (each a share of the sea's greatest): it was
 * rising, it has just stopped, and where it stopped is over `breakers.at`.
 * So a crest breaks at its top, once, and is judged by how high that top
 * was. Returns how hard, 0 to 1 (0 is no break): a crest that only just
 * clears the mark is a little spray, and one that reaches `breakers.full`
 * is all of it. `sinceLast` is how long since this station last broke, and
 * it rests `breakers.rest` seconds between.
 */
export function breakOf(earlier, before, after, sinceLast, breakers) {
    if (!(before >= breakers.at) || !(before > earlier) || after > before || sinceLast < breakers.rest) return 0;
    return 0.3 + 0.7 * clamp01((before - breakers.at) / (breakers.full - breakers.at));
}

/**
 * The sea in the scene. `update(seconds, size, dark, now)` moves it: the
 * clock the waves run on, the sea's size as a share of its largest, how
 * dark the weather has made it (both weather.js), and what time it is on
 * the clock the spray is drawn by, if that is another. `motes` is the pool
 * its spray is thrown into (moteview.js), the page's one.
 */
export function createSea(scene, config, { mobile = false, motes = null } = {}) {
    const sea = config.sea;
    const grid = seaGrid(config, { mobile });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(grid.positions, 3));
    geometry.setIndex(grid.index);

    const shine = sea.shine;
    const skyTint = new THREE.Color(shine.tint);
    const sunTint = new THREE.Color(shine.sun);
    const water = new THREE.Color(sea.color);
    const dayTint = new THREE.Color(config.weather.clear.sea.tint);
    const dayWater = new THREE.Color(config.weather.clear.sea.water);
    let day = 0;
    const way = sunWay(config.light);
    const uniforms = {
        uSeaTime: { value: 0 },
        uSeaSize: { value: config.weather.sea.calm },
        uSeaFoam: { value: new THREE.Color(sea.foam) },
        // The sky's light on the water and the sun's glitter, each as a
        // color already scaled by how much of it there is now.
        uSeaSky: { value: skyTint.clone().multiplyScalar(shineAt(0, shine).sky) },
        uSeaGlint: { value: sunTint.clone().multiplyScalar(shineAt(0, shine).glint) },
        uSeaSun: { value: new THREE.Vector3(way[0], way[1], way[2]) }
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
    // is water wherever the mesh is not: past the mesh's far edge, and in
    // the sliver behind the land's tip. THE SAME MATERIAL, so it shines as
    // the moving water does and there is no line where one gives way to the
    // other. (Its four corners are far past every wave's reach, so the
    // shader moves none of them.)
    const span = (config.world.spit.shore + config.world.spit.cityDeep) * 2;
    const still = new THREE.Mesh(new THREE.PlaneGeometry(span, span), material);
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

    // Where the sea breaks on the land: how high the water stood off each
    // station a frame ago, and when each last broke.
    const stations = breakerStations(config).map((station) => ({ station, earlier: null, before: null, last: -Infinity }));
    let broke = 0;

    /** Throw spray up wherever a crest has just come in against the land. */
    function breakers(seconds, size, now) {
        const B = sea.breakers;
        for (const one of stations) {
            const after = crestAt(one.station, seconds, size, sea);
            // The first two looks only note where the water is.
            const hard = one.earlier === null ? 0 : breakOf(one.earlier, one.before, after, seconds - one.last, B);
            one.earlier = one.before;
            one.before = after;
            if (!(hard > 0)) continue;
            one.last = seconds;
            broke += 1;
            if (motes) motes.emit(breakerOf(one.station, hard, B.seed + broke * 7919, config.motes.breaker, motes.share), now);
        }
    }

    return {
        group,
        mesh,
        still,
        uniforms,
        grid,
        ship: hull,
        stations: stations.map((one) => one.station),
        /** How many times the sea has broken on the land so far. */
        broke: () => broke,
        /** How far a won run's clear day has come on the bay, 0 to 1. */
        day: () => day,
        update(seconds, size, dark = 0, now = seconds, clear = 0) {
            // A clock that has gone backward is a new run: nothing is owed.
            if (seconds < uniforms.uSeaTime.value) for (const one of stations) { one.earlier = null; one.before = null; one.last = -Infinity; }
            uniforms.uSeaTime.value = seconds;
            uniforms.uSeaSize.value = size;
            const lit = shineAt(dark, shine);
            // As the day comes, when the line has held (TASKS T9b), the bay
            // takes the blue sky into its shine and its water (`clear`).
            uniforms.uSeaSky.value.copy(skyTint).lerp(dayTint, clear).multiplyScalar(lit.sky);
            material.color.copy(water).lerp(dayWater, clear);
            day = clear;
            uniforms.uSeaGlint.value.copy(sunTint).multiplyScalar(lit.glint);
            ride(seconds, size);
            breakers(seconds, size, now);
        }
    };
}
