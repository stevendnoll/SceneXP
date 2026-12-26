// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * emberview.js - the embers and the sparks, drawn (embers.js says where).
 *
 * ONE DRAW FOR ALL OF THEM: one set of points, the embers first and then
 * the sparks, each a soft round dot added to the frame (airview.js
 * `discPixels`), hot when it is new and dull red as it goes. One that does
 * not glow is written black, which added to the frame is nothing.
 *
 * NONE OF IT FOR A VISITOR WHO ASKS FOR LESS MOTION. An ember is nothing
 * but its rising. The coals in the fire still glow for them (fireview.js).
 */

import { emberList, emberAt, emberGlow, heatOf, createSparks, throwSparks, stepSparks, sparkAt } from './embers.min.js';
import { discPixels, DISC_SIDE } from './airview.min.js';
import { addsTo } from './fog.min.js';

/**
 * The embers in the scene. `burst(at, count)` throws sparks up from a place
 * in the world. `update(t, delta, { fuel, gust, drawn, still })` each frame
 * returns how many dots are lit. `clear()` puts every spark out, for a new
 * night.
 */
export function createEmberView(scene, config, { mobile = false } = {}) {
    const E = config.fire.embers;
    const F = config.fire.hearth || { x: config.fire.at.x, y: 0, z: config.fire.at.z };
    const { toward } = config.weather.wind;
    const embers = emberList(E, mobile ? E.mobile : E.count);
    const sparks = createSparks(E, mobile ? E.sparks.mobile : E.sparks.most);
    const room = embers.length + sparks.most;
    const position = new Float32Array(room * 3);
    const color = new Float32Array(room * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
    const disc = new THREE.DataTexture(discPixels(), DISC_SIDE, DISC_SIDE);
    disc.magFilter = THREE.LinearFilter;
    disc.minFilter = THREE.LinearFilter;
    disc.needsUpdate = true;
    const points = new THREE.Points(geometry, addsTo(new THREE.PointsMaterial({
        size: E.size, map: disc, sizeAttenuation: true, vertexColors: true, transparent: true,
        depthWrite: false, blending: THREE.AdditiveBlending
    })));
    points.name = 'embers';
    points.frustumCulled = false;
    scene.add(points);
    const heat = E.colors.map((hex) => new THREE.Color(hex));

    function write(i, at, glow) {
        const shares = heatOf(at.age);
        position[i * 3] = at.x;
        position[i * 3 + 1] = at.y;
        position[i * 3 + 2] = at.z;
        color[i * 3] = glow * (heat[0].r * shares[0] + heat[1].r * shares[1] + heat[2].r * shares[2]);
        color[i * 3 + 1] = glow * (heat[0].g * shares[0] + heat[1].g * shares[1] + heat[2].g * shares[2]);
        color[i * 3 + 2] = glow * (heat[0].b * shares[0] + heat[1].b * shares[1] + heat[2].b * shares[2]);
    }

    function burst(at, count) {
        return throwSparks(sparks, at, count, E);
    }

    function clear() {
        sparks.list = [];
    }

    function update(t, delta, { fuel = 0, gust = 0, drawn = 0, still = false } = {}) {
        stepSparks(sparks, delta);
        const shown = !still && (fuel > 0 || sparks.list.length > 0);
        points.visible = shown;
        if (!shown) return 0;
        let lit = 0;
        embers.forEach((ember, i) => {
            const at = emberAt(ember, t, E, toward, gust);
            const glow = emberGlow(at.age, i, embers.length, fuel, drawn);
            if (glow > 0) lit += 1;
            write(i, { x: F.x + at.x, y: F.y + at.y, z: F.z + at.z, age: at.age }, glow);
        });
        for (let i = 0; i < sparks.most; i++) {
            const spark = sparks.list[i];
            if (spark) {
                const at = sparkAt(spark, E, toward, gust);
                write(embers.length + i, at, 1 - at.age ** 2);
                lit += 1;
            } else {
                color.fill(0, (embers.length + i) * 3, (embers.length + i) * 3 + 3);
            }
        }
        geometry.attributes.position.needsUpdate = true;
        geometry.attributes.color.needsUpdate = true;
        return lit;
    }

    return { points, position, color, sparks, burst, clear, update, count: embers.length };
}
