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
    ruined, towerBoxes, boxTriangles, BOX_FLOATS, wheelSite, wheelParts, lampSpots, wheelTurn,
    lampShare, glowSpots, fireSpots, glowLevel
} from './skyline.min.js';
import { visibility } from './field.min.js';
import { glowTexture } from './effects.min.js';
import { landHalf } from './world.min.js';

const rgbOf = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];

/** Every tower's boxes as one mesh, shaded tower by tower. */
function buildTowers(config) {
    const towers = ruined(config);
    const boxes = towers.flatMap(towerBoxes);
    const positions = new Float32Array(boxes.length * BOX_FLOATS);
    const colors = new Float32Array(boxes.length * BOX_FLOATS);
    const light = rgbOf(config.city.color);
    const dark = rgbOf(config.city.dark);
    const linear = new THREE.Color();
    let at = 0;
    for (const box of boxes) {
        const next = boxTriangles(box, positions, at);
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
    const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    mesh.name = 'city';
    mesh.frustumCulled = false;
    mesh.userData.towers = towers.length;
    mesh.userData.boxes = boxes.length;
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
    const pier = new THREE.Mesh(
        new THREE.BoxGeometry(length, W.deck + 4, 46),
        new THREE.MeshLambertMaterial({ color: config.world.seawall.color, flatShading: true })
    );
    pier.position.set(out - length / 2, W.deck - (W.deck + 4) / 2, site.z);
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
 * `update(seconds)` turns the wheel and breathes the fires. `show(on)` is
 * the city's mesh, which play keeps off.
 */
export function createCityView(scene, config, { wheel: which = null } = {}) {
    const group = new THREE.Group();
    group.name = 'far-city';
    const city = buildTowers(config);
    city.visible = false;
    const wheel = buildWheel(config, which || config.city.wheel.site);
    const pier = buildPier(config, wheel.site);
    const glows = buildGlows(config);
    group.add(city, wheel.group, pier, glows.mesh);
    scene.add(group);

    const tint = new THREE.Color();
    const base = rgbOf(config.city.glow.color);
    // Whether the city is drawn, kept here as well as on the mesh, so it can
    // be asked without reading a three.js object back.
    let shown = false;

    function update(seconds) {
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
        state: () => ({ shown, wheel: { x: wheel.site.x, z: wheel.site.z } })
    };
}
