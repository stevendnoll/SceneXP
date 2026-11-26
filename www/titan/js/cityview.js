// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * cityview.js - the fallen city, the wheel, and the fires that show through
 * the fog.
 *
 * AT E1 THIS IS THE CITY IN BOXES (TASKS E1): each of Corner Office's towers
 * as what is left of it, the wheel as two rings, and the fires as soft
 * glows. Where everything stands and what became of it is skyline.js. This
 * file only draws the answers.
 *
 * THE RUIN IS IN THE OUTLINE. The city is seen three ways: far off in the
 * cinematic, black against a flash of lightning, and through thinning fog
 * when the visitor wins. All three are silhouettes. A broken top, a lean,
 * and a gap where a tower was do the work.
 *
 * THE CITY IS NOT DRAWN IN PLAY, except in a flash. What the fog hides is
 * not drawn (PRD 19.2), so its mesh is switched off, and `show` switches it
 * on for the third of a second a stroke lasts, for the cinematic and for the
 * win. THE WHEEL AND THE GLOWS ARE ALWAYS ON: the wheel stands inside the
 * fog's reach, and the glows are the fog's own light.
 *
 * THE GLOWS HANG AT THE FOG'S FAR EDGE, NOT AT THE CITY (PLANNING 7.1). They
 * are added light that looks after its own fading, as a titan's seams and
 * the strike's flare do. A titan is released behind them and cannot be a
 * hole in them, and its shape first shows in front of them, which is the
 * silhouette stage as it should look. tests/titan-fog holds the distance.
 */

import {
    ruined, towerBoxes, boxTriangles, BOX_FLOATS, boxWalls, WALL_FLOATS, faceOf, boxLook, LOOK_FLOATS, rubbleSpots, gondolaSpots,
    wheelSite, wheelParts, lampSpots, wheelTurn, lampShare, glowSpots, fireSpots, glowLevel,
    doomed, nextToFall, openingTowers, fallingBoxes, cityTowers
} from './skyline.min.js';
import { lumpOf, stood } from './landmarkview.min.js';
import { visibility } from './field.min.js';
import { glowTexture } from './effects.min.js';
import { landHalf } from './world.min.js';

const rgbOf = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];

/** A number as GLSL wants a float written. */
const glsl = (value) => (Number.isInteger(value) ? `${value}.0` : String(value));

/**
 * THE TOWERS' WINDOWS, as the lines a built-in material's shader is given
 * (TASKS T6, and Steve's QA of 2026-11-25). Each corner carries where on
 * its wall it is, in meters (skyline.js boxWalls), and its tower's facade,
 * wear and far darkening (skyline.js faceOf and boxLook). A wall is
 * darkened inside each pane, by the pane's own amount; in the patches of
 * ruin every pane is a hole and the wall between is sooted, with a streak
 * above; and a broken tower's top floors are open. Each window's dice are
 * a hash of which window it is and its wall's seed, which is kept small
 * for the GPU's single precision (skyline.js faceSeed).
 *
 * THREE DISTANCES, SO NOTHING SHIMMERS. Up close, all of it. Where a window
 * is smaller than a pixel, each patch of the wall is darkened evenly by what
 * its windows come to. And where a patch is smaller than a pixel too, the
 * whole wall is darkened evenly by the tower's own far darkening, which
 * skyline.js works out (farDarkening), so the tone the city comes to is a
 * number a test can hold.
 */
export function windowChunk(W) {
    const glints = Number((1 + W.bright.share * (W.bright.dark - 1)).toFixed(4));
    return {
        head: [
            'attribute vec2 aWall;', 'attribute vec4 aFacade;', 'attribute vec4 aWear;', 'attribute float aFar;',
            'varying vec2 vWall;', 'varying vec4 vFacade;', 'varying vec4 vWear;', 'varying float vFar;'
        ].join('\n'),
        move: 'vWall = aWall;\n\tvFacade = aFacade;\n\tvWear = aWear;\n\tvFar = aFar;',
        tail: [
            'varying vec2 vWall;', 'varying vec4 vFacade;', 'varying vec4 vWear;', 'varying float vFar;',
            'float titanWallHash( vec2 p ) {',
            '    vec3 p3 = fract( vec3( p.xyx ) * 0.1031 );',
            '    p3 += dot( p3, p3.yzx + 33.33 );',
            '    return fract( ( p3.x + p3.y ) * p3.z );',
            '}'
        ].join('\n'),
        paint: [
            'if ( vWall.y >= 0.0 ) {',
            '    vec2 wallCell = vWall / vFacade.xy;',
            '    vec2 wallAt = fract( wallCell );',
            '    vec2 wallBlur = fwidth( wallCell );',
            '    vec2 wallId = floor( wallCell ) + vec2( vWear.y, 0.0 );',
            '    float paneLeft = 0.5 - vFacade.z * 0.5;',
            '    float paneRight = 0.5 + vFacade.z * 0.5;',
            '    float paneLow = ( 1.0 - vFacade.w ) * 0.6;',
            '    float paneHigh = paneLow + vFacade.w;',
            '    float paneAcross = smoothstep( paneLeft - wallBlur.x, paneLeft + wallBlur.x, wallAt.x ) - smoothstep( paneRight - wallBlur.x, paneRight + wallBlur.x, wallAt.x );',
            '    float paneUp = smoothstep( paneLow - wallBlur.y, paneLow + wallBlur.y, wallAt.y ) - smoothstep( paneHigh - wallBlur.y, paneHigh + wallBlur.y, wallAt.y );',
            `    float wallPlantEvery = floor( ${glsl(W.plant[0])} + titanWallHash( vec2( vWear.y, 7.0 ) ) * ${glsl(W.plant[1] - W.plant[0] + 1)} );`,
            '    float wallPlant = step( wallPlantEvery - 1.5, mod( floor( wallCell.y ), wallPlantEvery ) );',
            '    float wallPane = clamp( paneAcross, 0.0, 1.0 ) * clamp( paneUp, 0.0, 1.0 ) * ( 1.0 - wallPlant );',
            '    float wallRoll = titanWallHash( wallId );',
            `    float wallShade = 1.0 + ( titanWallHash( wallId + vec2( 31.7, 11.3 ) ) - 0.5 ) * ${glsl(W.jitter)};`,
            `    wallShade = mix( wallShade, ${glsl(W.bright.dark)}, step( ${glsl(Number((1 - W.bright.share).toFixed(4)))}, wallRoll ) );`,
            `    vec2 ruinCell = vWall / ( vFacade.xy * vec2( ${glsl(W.ruin.across)}, ${glsl(W.ruin.up)} ) );`,
            '    vec2 ruinBlur = fwidth( ruinCell );',
            '    vec2 ruinId = floor( ruinCell ) + vec2( vWear.y * 1.7, 3.0 );',
            '    float ruinHere = step( titanWallHash( ruinId ), vWear.z );',
            '    float ruinBelow = step( titanWallHash( ruinId - vec2( 0.0, 1.0 ) ), vWear.z );',
            `    float gutFloors = ${glsl(W.gutted[0])} + titanWallHash( vec2( floor( ruinCell.x ) + vWear.y, 5.0 ) ) * ${glsl(W.gutted[1] - W.gutted[0])};`,
            '    float wallGutted = step( 0.0, vWear.w ) * step( vWear.w - vWall.y, vFacade.y * gutFloors );',
            `    float gutFar = step( 0.0, vWear.w ) * step( vWear.w - vWall.y, vFacade.y * ${glsl((W.gutted[0] + W.gutted[1]) / 2)} );`,
            '    float wallRuined = max( ruinHere, wallGutted );',
            `    float wallStray = step( wallRoll, vWear.z * ${glsl(W.stray)} );`,
            `    float wallSoot = wallRuined * ${glsl(W.ruin.soot)} + ( 1.0 - wallRuined ) * ruinBelow * ( 1.0 - fract( ruinCell.y ) ) * ${glsl(Number((W.ruin.soot * W.ruin.streak).toFixed(4)))};`,
            `    float windowDark = mix( vWear.x * wallShade, ${glsl(W.blown)}, max( wallRuined, wallStray ) );`,
            '    float wallNear = mix( wallSoot, max( windowDark, wallSoot ), wallPane );',
            '    float paneShare = vFacade.z * vFacade.w;',
            `    float windowMid = mix( vWear.x * ${glsl(glints)}, ${glsl(W.blown)}, wallRuined + ( 1.0 - wallRuined ) * vWear.z * ${glsl(W.stray)} );`,
            `    float sootMid = wallRuined * ${glsl(W.ruin.soot)} + ( 1.0 - wallRuined ) * ruinBelow * ${glsl(Number((W.ruin.soot * W.ruin.streak * 0.5).toFixed(4)))};`,
            '    float wallMid = mix( sootMid, max( windowMid, sootMid ), paneShare );',
            `    float wallFar = mix( vFar, mix( ${glsl(W.ruin.soot)}, ${glsl(W.blown)}, paneShare ), gutFar );`,
            '    float fineFade = clamp( max( wallBlur.x, wallBlur.y ) * 1.6, 0.0, 1.0 );',
            '    float ruinFade = clamp( max( ruinBlur.x, ruinBlur.y ) * 1.6, 0.0, 1.0 );',
            '    diffuseColor.rgb *= 1.0 - mix( mix( wallNear, wallMid, fineFade ), wallFar, ruinFade );',
            '}'
        ].join('\n')
    };
}

const ANCHORS = {
    vertexHead: '#include <common>',
    vertexMove: '#include <begin_vertex>',
    fragmentHead: '#include <common>',
    fragmentPaint: '#include <color_fragment>'
};

/**
 * Splice the windows into a built-in material's shader. Returns false, and
 * leaves the shader alone, if any line it hangs on is missing, which is what
 * a three.js upgrade that reworded one would look like: the towers are then
 * plain walls, as they were.
 */
export function spliceWindows(shader, windows) {
    const has = shader.vertexShader.includes(ANCHORS.vertexHead) && shader.vertexShader.includes(ANCHORS.vertexMove)
        && shader.fragmentShader.includes(ANCHORS.fragmentHead) && shader.fragmentShader.includes(ANCHORS.fragmentPaint);
    if (!has) return false;
    const chunk = windowChunk(windows);
    shader.vertexShader = shader.vertexShader
        .replace(ANCHORS.vertexHead, `${ANCHORS.vertexHead}\n${chunk.head}`)
        .replace(ANCHORS.vertexMove, `${ANCHORS.vertexMove}\n\t${chunk.move}`);
    shader.fragmentShader = shader.fragmentShader
        .replace(ANCHORS.fragmentHead, `${ANCHORS.fragmentHead}\n${chunk.tail}`)
        .replace(ANCHORS.fragmentPaint, `${ANCHORS.fragmentPaint}\n${chunk.paint}`);
    return true;
}

/** Every tower's boxes as one mesh, shaded tower by tower. */
function buildTowers(config) {
    const towers = cityTowers(config);
    const each = towers.map(towerBoxes);
    const boxes = each.flat();
    // Where in the mesh each tower's own corners are, so one tower can be
    // brought down without touching the rest.
    const spans = [];
    let begins = 0;
    for (const list of each) {
        spans.push({ from: begins, to: begins + list.length * BOX_FLOATS });
        begins += list.length * BOX_FLOATS;
    }
    const positions = new Float32Array(boxes.length * BOX_FLOATS);
    const colors = new Float32Array(boxes.length * BOX_FLOATS);
    const walls = new Float32Array(boxes.length * WALL_FLOATS);
    // Each corner's tower's facade and wear, and its far darkening.
    const facades = new Float32Array(boxes.length * LOOK_FLOATS);
    const wears = new Float32Array(boxes.length * LOOK_FLOATS);
    const fars = new Float32Array(boxes.length * LOOK_FLOATS / 4);
    const W = config.city.windows;
    const owners = towers.flatMap((tower, i) => each[i].map(() => tower));
    let wallAt = 0;
    let lookAt = 0;
    const light = rgbOf(config.city.color);
    const dark = rgbOf(config.city.dark);
    const linear = new THREE.Color();
    let at = 0;
    boxes.forEach((box, b) => {
        const next = boxTriangles(box, positions, at);
        // A slab of rubble has no floors, whatever its height.
        wallAt = boxWalls(box, box.part === 'rubble' ? Infinity : W.least, walls, wallAt);
        lookAt = boxLook(faceOf(owners[b], box.part, W), facades, wears, fars, lookAt);
        const k = Math.max(0, Math.min(1, box.shade));
        // Vertex colors are read as linear, so the screen color is converted.
        // A box of a facade of its own has its own tint.
        if (box.tint !== undefined) {
            const own = rgbOf(box.tint);
            linear.setRGB(own[0], own[1], own[2], THREE.SRGBColorSpace);
        } else {
            linear.setRGB(dark[0] + (light[0] - dark[0]) * k, dark[1] + (light[1] - dark[1]) * k, dark[2] + (light[2] - dark[2]) * k, THREE.SRGBColorSpace);
        }
        for (let i = at; i < next; i += 3) {
            colors[i] = linear.r;
            colors[i + 1] = linear.g;
            colors[i + 2] = linear.b;
        }
        at = next;
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('aWall', new THREE.BufferAttribute(walls, 2));
    geometry.setAttribute('aFacade', new THREE.BufferAttribute(facades, 4));
    geometry.setAttribute('aWear', new THREE.BufferAttribute(wears, 4));
    geometry.setAttribute('aFar', new THREE.BufferAttribute(fars, 1));
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    material.onBeforeCompile = (shader) => { spliceWindows(shader, config.city.windows); };
    // One program for this city and no other material's.
    material.customProgramCacheKey = () => 'titan-city';
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'city';
    mesh.frustumCulled = false;
    mesh.userData.towers = towers.length;
    mesh.userData.boxes = boxes.length;
    mesh.userData.spans = spans;
    return mesh;
}

function partBox(part, material) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(part.w, part.h, part.d), material);
    mesh.position.set(part.x, part.y, part.z);
    mesh.rotation.z = part.roll;
    return mesh;
}

/** The wheel: its legs and pier, which stand, and the ring, which turns. */
function buildWheel(config, which) {
    const W = config.city.wheel;
    const site = wheelSite(config, which);
    const material = new THREE.MeshLambertMaterial({ color: W.color, flatShading: true });
    const group = new THREE.Group();
    group.name = 'wheel';
    group.position.set(site.x, 0, site.z);
    group.rotation.y = site.yaw;

    const parts = wheelParts(W);
    for (const leg of parts.legs) {
        const mesh = partBox(leg, material);
        mesh.name = 'wheel-leg';
        group.add(mesh);
    }

    const ring = new THREE.Group();
    ring.name = 'wheel-ring';
    ring.position.y = W.hub;
    for (const end of [-1, 1]) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(W.radius, W.tube / 2, 6, 48), material);
        rim.position.z = end * W.apart / 2;
        rim.name = 'wheel-rim';
        ring.add(rim);
    }
    for (const spoke of parts.spokes) {
        const mesh = partBox(spoke, material);
        mesh.name = 'wheel-spoke';
        ring.add(mesh);
    }

    // The gondolas, one instanced mesh that turns with the ring.
    const pod = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
    pod.rotateX(Math.PI / 2);
    const gondolas = stood(pod, new THREE.MeshLambertMaterial({ color: W.podColor, flatShading: true }),
        gondolaSpots(W).map((p) => ({ x: p[0], y: p[1], z: p[2], width: W.pod[0], height: W.pod[2], depth: W.pod[1] })), 'wheel-gondolas');
    ring.add(gondolas);

    const spots = lampSpots(W);
    const positions = new Float32Array(spots.length * 3);
    spots.forEach((p, i) => positions.set(p, i * 3));
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    // A LAMP IS SEEN THROUGH FOG THAT HIDES THE RIM. Added light, with scene
    // fog off, dimmed here by the fog's own share of it and never below a
    // floor.
    const share = lampShare(visibility(site.range, config.fog), W.lamp.floor);
    const lamp = rgbOf(W.lamp.color);
    const lampMaterial = new THREE.PointsMaterial({
        size: W.lamp.size, sizeAttenuation: true, transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, fog: false
    });
    lampMaterial.color.setRGB(lamp[0] * share, lamp[1] * share, lamp[2] * share, THREE.SRGBColorSpace);
    lampMaterial.userData.selfFog = true;
    const lamps = new THREE.Points(geometry, lampMaterial);
    lamps.name = 'wheel-lamps';
    lamps.frustumCulled = false;
    lamps.userData.count = spots.length;
    ring.add(lamps);
    group.add(ring);

    return { group, ring, lamps, site };
}

/** The pier the wheel stands on, from the land's edge out past it. */
function buildPier(config, site) {
    const W = config.city.wheel;
    const edge = landHalf(-site.z, 1, config);
    const out = site.x + W.radius * 0.6;
    const length = Math.max(20, out - edge + 10);
    // Down past the lowest trough, so it stands in the water in any sea.
    const foot = config.sea.level - config.sea.waves.reduce((sum, wave) => sum + wave.height / 2, 0) - 1;
    const tall = W.deck - foot;
    const pier = new THREE.Mesh(
        new THREE.BoxGeometry(length, tall, 46),
        new THREE.MeshLambertMaterial({ color: config.world.seawall.color, flatShading: true })
    );
    pier.position.set(out - length / 2, W.deck - tall / 2, site.z);
    pier.name = 'wheel-pier';
    return pier;
}

/** The far glows, one soft square each, turned to face the gun. */
function buildGlows(config) {
    const G = config.city.glow;
    // On the burning towers themselves when there is no fog, and at the
    // fog's far edge when there is.
    const spots = config.fog.on === false ? fireSpots(config) : glowSpots(G);
    const material = new THREE.MeshBasicMaterial({
        color: 0xffffff, map: glowTexture(), transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, fog: false
    });
    material.userData.selfFog = true;
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, spots.length);
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const turn = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    spots.forEach((spot, i) => {
        const y = spot.y === undefined ? G.lift + spot.height / 2 : spot.y;
        position.set(spot.range * Math.sin(spot.bearing), y, -spot.range * Math.cos(spot.bearing));
        turn.setFromAxisAngle(up, -spot.bearing);
        scale.set(spot.width, spot.height, 1);
        matrix.compose(position, turn, scale);
        mesh.setMatrixAt(i, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.name = 'city-glows';
    mesh.frustumCulled = false;
    // After everything solid, so it adds to what is already there.
    mesh.renderOrder = 5;
    return { mesh, spots };
}

/**
 * The city, the wheel and the glows in the scene. `wheel` names which of the
 * wheel's two places to stand it at (the config's own if not given).
 * `update(seconds)` turns the wheel, breathes the fires and brings down any
 * tower that is falling. `show(on)` is the city's mesh. `topple(bearing)`
 * begins the fall of the next tower that comes down during a run, and
 * `reset()` stands them all up again.
 *
 * THE OPENING'S TOWERS (skyline.js openingTowers, TASKS T9a) are apart
 * from a run's: `fallFor(tower, delay)` brings one down by the same
 * curve, `settle()` puts every one of them down at once (a skipped
 * opening, or none played), and `reset()` LEAVES THEM DOWN, so a run's
 * city is the same however the opening ended.
 */
export function createCityView(scene, config, { wheel: which = null } = {}) {
    const group = new THREE.Group();
    group.name = 'far-city';
    const city = buildTowers(config);
    city.visible = false;
    const wheel = buildWheel(config, which || config.city.wheel.site);
    const pier = buildPier(config, wheel.site);
    const glows = buildGlows(config);
    // What came down, at the towers' feet: part of the city, and shown and
    // hidden with it.
    const R = config.city.rubble;
    const rubble = stood(lumpOf(31, R.lump), new THREE.MeshLambertMaterial({ color: config.city.dark, flatShading: true, vertexColors: true }), rubbleSpots(config), 'city-rubble');
    city.add(rubble);
    group.add(city, wheel.group, pier, glows.mesh);
    scene.add(group);

    const tint = new THREE.Color();
    const base = rgbOf(config.city.glow.color);
    // Whether the city is drawn, kept here as well as on the mesh, so it can
    // be asked without reading a three.js object back.
    let shown = false;

    // THE CITY KEEPS DYING. The towers that fall during a run, each with
    // its boxes, its corners and its walls as they stand, and the ones
    // coming down now. A falling tower is drawn AS ITS OWN BOXES RE-CUT
    // (skyline.js fallingBoxes): crushed from the top, its upper block
    // tipping, and its walls' heights written with its corners, so the
    // floors it still has keep their windows (TASKS T9a).
    const K = config.city.collapse;
    const W = config.city.windows;
    const corners = city.geometry.getAttribute('position');
    const wallsOf = city.geometry.getAttribute('aWall');
    const array = corners && ArrayBuffer.isView(corners.array) ? corners.array : null;
    const walls = wallsOf && ArrayBuffer.isView(wallsOf.array) ? wallsOf.array : null;
    const spans = city.userData.spans || [];
    const fate = (tower, seconds) => {
        const span = spans[tower.index];
        const wall = span ? { from: span.from / BOX_FLOATS * WALL_FLOATS, to: span.to / BOX_FLOATS * WALL_FLOATS } : null;
        return {
            tower, span, wall, boxes: towerBoxes(tower), seconds,
            rest: array && span ? array.slice(span.from, span.to) : null,
            restWalls: walls && wall ? walls.slice(wall.from, wall.to) : null,
            at: null, down: false
        };
    };
    const fated = doomed(config).map((tower) => fate(tower, K.seconds));
    const opening = openingTowers(config).map((tower) => fate(tower, K.opening.seconds));
    let clock = 0;

    /** Send one tower's stretch of the mesh, and of its walls, again. */
    function send(one) {
        if (typeof corners.addUpdateRange === 'function') corners.addUpdateRange(one.span.from, one.span.to - one.span.from);
        corners.needsUpdate = true;
        if (!walls) return;
        if (typeof wallsOf.addUpdateRange === 'function') wallsOf.addUpdateRange(one.wall.from, one.wall.to - one.wall.from);
        wallsOf.needsUpdate = true;
    }

    /** Draw one tower `u` of the way through its fall. */
    function pose(one, u) {
        if (!one.rest) return;
        fallingBoxes(one.tower, one.boxes, Math.max(0, Math.min(1, u)), K).forEach((box, k) => {
            boxTriangles(box, array, one.span.from + k * BOX_FLOATS);
            if (walls) boxWalls(box, box.part === 'rubble' ? Infinity : W.least, walls, one.wall.from + k * WALL_FLOATS);
        });
        send(one);
    }

    /** One tower as it stood, exactly. */
    function restore(one) {
        if (!one.rest) return;
        array.set(one.rest, one.span.from);
        if (walls && one.restWalls) walls.set(one.restWalls, one.wall.from);
        send(one);
    }

    /**
     * A tower comes down, `delay` seconds from now: of those still to fall,
     * the one nearest `bearing`. Returns it (for whoever raises its dust),
     * or null when the last has already gone.
     */
    function topple(bearing = 0, delay = 0) {
        const left = fated.filter((one) => one.at === null);
        const tower = nextToFall(left.map((one) => one.tower), bearing);
        if (!tower) return null;
        fated.find((one) => one.tower === tower).at = clock + delay;
        return tower;
    }

    /**
     * One of the opening's towers comes down, `delay` seconds from now.
     * Returns it (for whoever raises its dust), or null if it is not one of
     * them or has already begun.
     */
    function fallFor(tower, delay = 0) {
        const one = opening.find((each) => each.tower.index === tower.index);
        if (!one || one.at !== null) return null;
        one.at = clock + delay;
        return one.tower;
    }

    /** Every one of the opening's towers down, at once. */
    function settle() {
        for (const one of opening) {
            if (one.down) continue;
            pose(one, 1);
            one.at = -Infinity;
            one.down = true;
        }
    }

    /** Every tower standing again, for a new run. */
    function reset() {
        for (const one of fated) {
            if (one.at !== null) restore(one);
            one.at = null;
            one.down = false;
        }
    }

    function update(seconds) {
        clock = seconds;
        for (const one of [...fated, ...opening]) {
            if (one.at === null || one.down || seconds < one.at) continue;
            const u = (seconds - one.at) / one.seconds;
            pose(one, u);
            if (u >= 1) one.down = true;
        }
        wheel.ring.rotation.z = wheelTurn(seconds, config.city.wheel);
        glows.spots.forEach((spot, i) => {
            const level = glowLevel(spot, seconds, config.city.glow);
            tint.setRGB(base[0] * level, base[1] * level, base[2] * level, THREE.SRGBColorSpace);
            glows.mesh.setColorAt(i, tint);
        });
        if (glows.mesh.instanceColor) glows.mesh.instanceColor.needsUpdate = true;
    }
    update(0);

    return {
        group,
        city,
        rubble,
        wheel: wheel.group,
        ring: wheel.ring,
        lamps: wheel.lamps,
        pier,
        glows: glows.mesh,
        site: wheel.site,
        update,
        show(on) {
            shown = Boolean(on);
            city.visible = shown;
        },
        topple,
        reset,
        fallFor,
        settle,
        fated: fated.map((one) => one.tower),
        opening: opening.map((one) => one.tower),
        state: () => ({
            shown, wheel: { x: wheel.site.x, z: wheel.site.z },
            falling: fated.filter((one) => one.at !== null && !one.down).length,
            fallen: fated.filter((one) => one.down).length,
            opening: {
                falling: opening.filter((one) => one.at !== null && !one.down).length,
                fallen: opening.filter((one) => one.down).length
            }
        })
    };
}
