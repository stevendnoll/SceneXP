// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * emberview.js - the embers, drawn (embers.js says where).
 *
 * ONE DRAW FOR ALL OF THEM: one set of points, each a soft round dot added to
 * the frame (embers.js `discPixels`), hot when it is new and dull red as it
 * goes. One that does not glow is written black, which added to the frame is
 * nothing.
 *
 * NONE OF IT FOR A VISITOR WHO ASKS FOR LESS MOTION. An ember is nothing
 * but its rising. The coals in the fire still glow for them (fireview.js).
 */

import { emberList, emberAt, emberGlow, heatOf, discPixels, DISC_SIDE } from './embers.min.js';
import { addsTo } from './fog.min.js';

/** The embers in the scene: `update(t, { fuel, still })` each frame. */
export function createEmberView(scene, config, { mobile = false } = {}) {
    const E = config.fire.embers;
    const F = config.fire.hearth;
    const embers = emberList(E, mobile ? E.mobile : E.count);
    const position = new Float32Array(embers.length * 3);
    const color = new Float32Array(embers.length * 3);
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

    function update(t, { fuel = 0, still = false } = {}) {
        points.visible = !still && fuel > 0;
        if (!points.visible) return;
        embers.forEach((ember, i) => {
            const at = emberAt(ember, t, E);
            write(i, { x: F.x + at.x, y: F.y + at.y, z: F.z + at.z, age: at.age }, emberGlow(at.age, i, embers.length, fuel));
        });
        geometry.attributes.position.needsUpdate = true;
        geometry.attributes.color.needsUpdate = true;
    }

    return { points, position, color, update, count: embers.length };
}
