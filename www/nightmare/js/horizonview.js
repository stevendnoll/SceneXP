// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * horizonview.js - the mountains, the moon and the clouds, drawn (horizon.js
 * has their shapes and why there is a moon at all).
 *
 * FOUR DRAWS: the mountains, the moon's face, the clouds, and the glow over
 * them both. All of it is unlit, because none of it is lit by anything in the
 * camp. Each corner's color is made here out of what is in the sky this
 * moment (`light`), and written only when that has changed.
 *
 * WHAT IS IN FRONT OF WHAT. The mountains are solid, past the painted woods
 * and nearer than the stars, so every tree is in front of them and no star
 * is. The moon and the clouds are blended, and are drawn before anything
 * else that is blended (`renderOrder` under zero: the stars, the moon, the
 * clouds, the glow), so rain, sparks and flames are never behind a cloud.
 */

import { rangeArrays, moonPixels, glowPixels, cloudPixels, cloudArrays, wayOf, moonOut, driftClouds } from './horizon.min.js';

/** Where each comes among the blended things, the stars first. */
export const SKY_ORDER = Object.freeze({ stars: -4, moon: -3, clouds: -2, glow: -1 });

/** A picture made in code, `side` texels square. */
function picture(data, side, wrap) {
    const map = new THREE.DataTexture(data, side, side);
    if (wrap) {
        map.wrapS = THREE.RepeatWrapping;
        map.wrapT = THREE.RepeatWrapping;
    }
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.needsUpdate = true;
    return map;
}

/**
 * The horizon in the scene, round an eye `eyeHeight` over the ground.
 * `config.scenery` says which of it there is. Returns `{ group, range, moon,
 * glow, clouds, light, drift, setMoon, state, triangles }`:
 *
 *   light(sky)     what is in the sky this moment: `gain` (the night sky's
 *                  own brightness as stage.js has it, the last light and any
 *                  lightning in it), `brightness` (the visitor's), `cloud`
 *                  and `morning`, each 0 to 1
 *   drift(...)     the clouds, one frame on
 *   setMoon(on)    whether there is a moon at all: there is none in the
 *                  night the brightness slider is judged by (main.js)
 */
export function createHorizon(scene, config) {
    const { moon: M, clouds: K, range: R } = config.horizon;
    const has = config.scenery;
    const toMoon = wayOf(M.bearing, M.elevation);
    const sun = config.night.morning.sun;
    const toSun = wayOf(sun.bearing, sun.to);
    const group = new THREE.Group();
    group.name = 'horizon';
    group.position.set(0, config.seat.eyeHeight, 0);
    let triangles = 0;

    /** A mesh whose colors are made of three kinds of light. */
    const painted = (arrays, material, name) => {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(arrays.position, 3));
        if (arrays.uv) geometry.setAttribute('uv', new THREE.BufferAttribute(arrays.uv, 2));
        const colors = new Float32Array(arrays.position.length);
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        if (arrays.index) geometry.setIndex(arrays.index);
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = name;
        // It is all round the eye, or most of the way.
        mesh.frustumCulled = false;
        triangles += arrays.triangles;
        group.add(mesh);
        return {
            mesh, colors,
            paint(night, moon, day) {
                for (let i = 0; i < colors.length; i++) {
                    colors[i] = arrays.night[i] * night + arrays.moon[i] * moon + arrays.day[i] * day;
                }
                geometry.attributes.color.needsUpdate = true;
            }
        };
    };

    const range = has.range ? painted(rangeArrays(R, sun.bearing), new THREE.MeshBasicMaterial({
        color: 0xffffff, vertexColors: true, fog: false, side: THREE.DoubleSide
    }), 'range') : null;

    // The moon, and its glow: two flat pictures square to the eye.
    const facing = (across, map, order, blending, name) => {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(across, across), new THREE.MeshBasicMaterial({
            color: 0xffffff, map, transparent: true, depthWrite: false, fog: false, blending
        }));
        mesh.name = name;
        mesh.renderOrder = order;
        mesh.position.set(toMoon[0] * M.out, toMoon[1] * M.out, toMoon[2] * M.out);
        // Turned to the eye, which is the middle of the group.
        mesh.rotation.set(M.elevation, -M.bearing, 0, 'YXZ');
        triangles += 2;
        group.add(mesh);
        return mesh;
    };
    const width = 2 * Math.tan(M.size / 2) * M.out;
    let moon = null;
    let glow = null;
    if (has.moon) {
        const face = picture(moonPixels(M), M.texels, false);
        face.colorSpace = THREE.SRGBColorSpace;
        moon = facing(width, face, SKY_ORDER.moon, THREE.NormalBlending, 'moon');
        glow = facing(width * M.glow.wide, picture(glowPixels(M.glow.texels), M.glow.texels, false), SKY_ORDER.glow, THREE.AdditiveBlending, 'moon-glow');
    }
    const glowColor = new THREE.Color(M.glow.color);

    const clouds = has.clouds ? painted(cloudArrays(K, toMoon, toSun), new THREE.MeshBasicMaterial({
        color: 0xffffff, vertexColors: true, map: picture(cloudPixels(K), K.texels, true),
        transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide
    }), 'clouds') : null;
    if (clouds) clouds.mesh.renderOrder = SKY_ORDER.clouds;

    const state = { moon: 0, x: K.start[0], z: K.start[1] };
    let wanted = true;
    let drawn = '';
    let last = { gain: 1, brightness: 1, cloud: 0, morning: 0 };

    function light(sky) {
        last = { ...last, ...sky };
        const { gain, brightness, cloud, morning } = last;
        const out = has.moon && wanted ? moonOut(M, cloud, morning) : 0;
        const key = [gain, brightness, out, morning].map((v) => v.toFixed(4)).join('|');
        if (key === drawn) return;
        drawn = key;
        state.moon = out;
        const night = gain * (1 - morning);
        const day = brightness * morning;
        if (range) range.paint(night, out * brightness, day);
        if (clouds) clouds.paint(night, out * brightness, day);
        if (moon) {
            moon.visible = out > 0;
            moon.material.opacity = out;
            moon.material.color.setScalar(Math.min(1, M.level * brightness));
            glow.visible = out > 0;
            glow.material.color.copy(glowColor).multiplyScalar(M.glow.level * brightness * out);
        }
    }

    function drift(delta, wind, { still = false } = {}) {
        if (!clouds) return;
        driftClouds(state, K, config.weather.wind.toward, wind, delta, still);
        // (Read from upwind, the picture is seen to have gone down it.)
        clouds.mesh.material.map.offset.set(-state.x / K.across, -state.z / K.across);
    }

    function setMoon(on) {
        wanted = Boolean(on);
        light({});
    }

    drift(0, 0);
    scene.add(group);
    return {
        group, range: range && range.mesh, moon, glow, clouds: clouds && clouds.mesh,
        light, drift, setMoon, state, triangles
    };
}
