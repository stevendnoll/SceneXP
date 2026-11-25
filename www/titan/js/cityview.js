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
    ruined, towerBoxes, boxTriangles, BOX_FLOATS, boxWalls, WALL_FLOATS, rubbleSpots, gondolaSpots,
    wheelSite, wheelParts, lampSpots, wheelTurn, lampShare, glowSpots, fireSpots, glowLevel,
    doomed, standsAt, nextToFall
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
 * (TASKS T6). `aWall` is where on its wall a corner is, in meters (skyline.js
 * boxWalls), and a wall is darkened wherever that falls inside a window. A
 * window smaller than a pixel would shimmer, so the wall fades there to the
 * even darkening the windows come to on average.
 */
export function windowChunk(windows) {
    const [x0, x1, y0, y1] = windows.pane;
    const average = (x1 - x0) * (y1 - y0);
    return {
        head: 'attribute vec2 aWall;\nvarying vec2 vWall;',
        move: 'vWall = aWall;',
        tail: 'varying vec2 vWall;',
        paint: [
            'if ( vWall.y >= 0.0 ) {',
            `    vec2 wallCell = vWall / vec2( ${glsl(windows.across)}, ${glsl(windows.floor)} );`,
            '    vec2 wallAt = fract( wallCell );',
            '    vec2 wallBlur = fwidth( wallCell );',
            `    float paneAcross = smoothstep( ${glsl(x0)} - wallBlur.x, ${glsl(x0)} + wallBlur.x, wallAt.x ) - smoothstep( ${glsl(x1)} - wallBlur.x, ${glsl(x1)} + wallBlur.x, wallAt.x );`,
            `    float paneUp = smoothstep( ${glsl(y0)} - wallBlur.y, ${glsl(y0)} + wallBlur.y, wallAt.y ) - smoothstep( ${glsl(y1)} - wallBlur.y, ${glsl(y1)} + wallBlur.y, wallAt.y );`,
            '    float pane = clamp( paneAcross, 0.0, 1.0 ) * clamp( paneUp, 0.0, 1.0 );',
            '    float tooFine = clamp( max( wallBlur.x, wallBlur.y ) * 1.6, 0.0, 1.0 );',
            `    diffuseColor.rgb *= 1.0 - ${glsl(windows.dark)} * mix( pane, ${glsl(Number(average.toFixed(4)))}, tooFine );`,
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
    const towers = ruined(config);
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
    let wallAt = 0;
    const light = rgbOf(config.city.color);
    const dark = rgbOf(config.city.dark);
    const linear = new THREE.Color();
    let at = 0;
    for (const box of boxes) {
        const next = boxTriangles(box, positions, at);
        // A slab of rubble has no floors, whatever its height.
        wallAt = boxWalls(box, box.part === 'rubble' ? Infinity : config.city.windows.least, walls, wallAt);
        const k = Math.max(0, Math.min(1, box.shade));
        // Vertex colors are read as linear, so the screen color is converted.
        linear.setRGB(dark[0] + (light[0] - dark[0]) * k, dark[1] + (light[1] - dark[1]) * k, dark[2] + (light[2] - dark[2]) * k, THREE.SRGBColorSpace);
        for (let i = at; i < next; i += 3) {
            colors[i] = linear.r;
            colors[i + 1] = linear.g;
            colors[i + 2] = linear.b;
        }
        at = next;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('aWall', new THREE.BufferAttribute(walls, 2));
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
    // its corners as they stand, and the ones coming down now.
    const K = config.city.collapse;
    const corners = city.geometry.getAttribute('position');
    const array = corners && ArrayBuffer.isView(corners.array) ? corners.array : null;
    const spans = city.userData.spans || [];
    const fated = doomed(config).map((tower) => {
        const span = spans[tower.index];
        return { tower, span, rest: array && span ? array.slice(span.from, span.to) : null, at: null, down: false };
    });
    let clock = 0;

    /** Write one tower's corners with `share` of its height left. */
    function stand(one, share) {
        if (!one.rest) return;
        for (let i = 0; i < one.rest.length; i += 3) {
            array[one.span.from + i + 1] = one.tower.base + (one.rest[i + 1] - one.tower.base) * share;
        }
        // Only that tower's stretch of the mesh is sent again.
        if (typeof corners.addUpdateRange === 'function') corners.addUpdateRange(one.span.from, one.span.to - one.span.from);
        corners.needsUpdate = true;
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

    /** Every tower standing again, for a new run. */
    function reset() {
        for (const one of fated) {
            if (one.at !== null) stand(one, 1);
            one.at = null;
            one.down = false;
        }
    }

    function update(seconds) {
        clock = seconds;
        for (const one of fated) {
            if (one.at === null || one.down || seconds < one.at) continue;
            const u = (seconds - one.at) / K.seconds;
            stand(one, standsAt(u, K));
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
        fated: fated.map((one) => one.tower),
        state: () => ({
            shown, wheel: { x: wheel.site.x, z: wheel.site.z },
            falling: fated.filter((one) => one.at !== null && !one.down).length,
            fallen: fated.filter((one) => one.down).length
        })
    };
}
