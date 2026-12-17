// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * flareview.js - the flare itself, drawn (flares.js, config `flare.spark`).
 *
 * THE RED LIGHT ON EVERYTHING IS THE STAGE'S (stage.js `setFlare`). This is
 * only what is giving it: a pale spark in a red glow that climbs from the
 * visitor's hand while the light comes up, hangs high over the clearing,
 * and dies with it. Most of the time nobody is looking at it, and it is
 * there for the visitor who looks up.
 *
 * UNLIT AND ADDED TO THE FRAME, as every glowing thing here is, and drawn
 * only while one is burning. Its glow follows the light's own share, so it
 * never flickers either.
 */

import { flareShare } from './flares.min.js';
import { discPixels, DISC_SIDE } from './airview.min.js';

/**
 * Where the flare is `age` seconds after it was lit: from the hand to
 * `height` over the seat by the time its light is up, fast at first and
 * slowing, and then still.
 */
export function sparkAt(age, F) {
    const t = Math.max(0, Math.min(1, age / F.light));
    const up = 1 - (1 - t) ** 2;
    const S = F.spark.from;
    return { x: S.x * (1 - up), y: S.y + (F.height - S.y) * up, z: S.z * (1 - up) };
}

/** One soft dot's worth of points, `size` meters across. */
function dots(count, size, map, name) {
    const position = new Float32Array(count * 3);
    const color = new Float32Array(count * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
    const points = new THREE.Points(geometry, new THREE.PointsMaterial({
        size, map, sizeAttenuation: true, vertexColors: true, transparent: true,
        depthWrite: false, fog: false, blending: THREE.AdditiveBlending
    }));
    points.name = name;
    points.frustumCulled = false;
    return { points, position, color, geometry };
}

/**
 * The flare in the scene. `update(flare)` each frame with the night's own
 * (`{ age }`, or null when none is burning). `trail` is left out for a
 * visitor who asks for less motion.
 */
export function createFlareView(scene, config, { still = false } = {}) {
    const F = config.flare;
    const S = F.spark;
    const disc = new THREE.DataTexture(discPixels(), DISC_SIDE, DISC_SIDE);
    disc.magFilter = THREE.LinearFilter;
    disc.minFilter = THREE.LinearFilter;
    disc.needsUpdate = true;
    const red = new THREE.Color(F.color);
    const pale = new THREE.Color(S.pale);
    const halo = dots(1, S.halo, disc, 'flare-halo');
    const core = dots(1, S.core, disc, 'flare-core');
    const trail = dots(S.trail, S.core * 0.35, disc, 'flare-trail');
    const group = new THREE.Group();
    group.name = 'flare';
    group.visible = false;
    for (const part of [halo, core, trail]) group.add(part.points);
    scene.add(group);

    const write = (part, i, at, color, level) => {
        part.position[i * 3] = at.x;
        part.position[i * 3 + 1] = at.y;
        part.position[i * 3 + 2] = at.z;
        part.color[i * 3] = color.r * level;
        part.color[i * 3 + 1] = color.g * level;
        part.color[i * 3 + 2] = color.b * level;
    };

    function update(flare) {
        group.visible = Boolean(flare);
        if (!flare) return;
        const share = flareShare(flare.age, F);
        // On its way up it is already lit, or there would be nothing to see
        // leave the hand.
        const glow = flare.age < F.light ? Math.max(0.5, share) : share;
        const at = sparkAt(flare.age, F);
        write(halo, 0, at, red, 0.55 * glow);
        write(core, 0, at, pale, glow);
        // The sparks it leaves behind it, out by the time it is up.
        const rising = Math.max(0, 1 - flare.age / (F.light * 1.6));
        trail.points.visible = !still && rising > 0;
        if (trail.points.visible) {
            for (let i = 0; i < S.trail; i++) {
                const behind = sparkAt(Math.max(0, flare.age - (i + 1) * F.light / S.trail * 0.6), F);
                write(trail, i, behind, red, rising * (1 - i / S.trail));
            }
        }
        for (const part of [halo, core, trail]) {
            part.geometry.attributes.position.needsUpdate = true;
            part.geometry.attributes.color.needsUpdate = true;
        }
    }

    return { group, halo, core, trail, update };
}
