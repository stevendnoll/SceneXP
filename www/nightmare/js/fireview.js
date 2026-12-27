// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * fireview.js - the fire, drawn: its flames and its coals. (The stones, the
 * logs and the ash are part of the cabin's one mesh, cabinshape.js, and what
 * rises off it is emberview.js's.)
 *
 * THE FIRE'S LIGHT IS THE STAGE'S, AND ITS SIZE IS THE RULE'S (stage.js
 * setFire, light.js fireIntensity). This file draws what burns, and gives
 * the light its SHIMMER: a small fast flicker that is picture only. The
 * rule of light uses the fire's slow level, so somebody at the circle's
 * edge is not lit and unlit thirty times a second.
 *
 * THE SHIMMER IS NEVER A FLASH. It is a sum of a few slow sines whose
 * shares add up to one, scaled by `fire.flicker.most`, so the light never
 * moves by more than that share (six percent), which is under the tenth of
 * full brightness that makes a change a flash for a photosensitive visitor
 * (PRD 12). tests/nightmare-views holds the bound.
 *
 * The flames are a few unlit cones that grow and shrink with the fuel and
 * lean with the same shimmer. THE COALS lie under them and glow by what is
 * left of the fire, swelling and sinking slowly (`coalsAt`).
 */

import { arraysOf, coalShape } from './camp.min.js';

/**
 * The fire's shimmer at `t` seconds: a number near 1 that the light's
 * intensity is multiplied by, never further from 1 than `flicker.most`.
 * `still` (reduced motion) holds it at 1.
 */
export function shimmerAt(t, F, still = false) {
    if (still) return 1;
    const K = F.flicker;
    let sum = 0;
    for (let i = 0; i < K.rates.length; i++) sum += K.shares[i] * Math.sin(t * K.rates[i] * Math.PI * 2 + i * 1.7);
    return 1 + K.most * sum;
}

/** How tall the flames stand for a fuel level, as a share of their full
 *  height: embers still glow a little with almost nothing left. */
export function flameShare(fuel) {
    const f = Math.max(0, Math.min(1, fuel));
    return f <= 0 ? 0 : 0.22 + 0.78 * f ** 0.7;
}

/**
 * How brightly the coals glow at `t` seconds, 0 to 1, for a fire with `fuel`
 * in it: more the more there is, and swelling slowly by `share` unless
 * `still`. `K` is the config's `fire.coals`.
 */
export function coalsAt(t, fuel, K, still = false) {
    const f = Math.max(0, Math.min(1, fuel));
    if (f <= 0) return 0;
    const swell = still ? 1 : 1 - K.share / 2 + K.share / 2 * Math.sin(t * K.rate * Math.PI * 2);
    return K.most * (0.35 + 0.65 * Math.sqrt(f)) * swell;
}

/**
 * The fire in the scene, in its hearth, where it is on two irons and its light
 * is out in the room. `update(t, fuel, still)` each frame returns the shimmer
 * to give the stage's light.
 */
export function createFireView(scene, config) {
    const F = config.fire;
    const group = new THREE.Group();
    group.name = 'fire';
    group.position.set(F.hearth.x, F.hearth.y, F.hearth.z);

    // The coals. Their own mesh, since they glow.
    const K = F.coals;
    const lumps = arraysOf(coalShape(F));
    const lump = new THREE.BufferGeometry();
    lump.setAttribute('position', new THREE.BufferAttribute(lumps.position, 3));
    lump.setAttribute('normal', new THREE.BufferAttribute(lumps.normal, 3));
    lump.setAttribute('color', new THREE.BufferAttribute(lumps.color, 3));
    const ember = new THREE.MeshBasicMaterial({ color: 0x000000, vertexColors: true });
    const coals = new THREE.Mesh(lump, ember);
    coals.name = 'coals';
    group.add(coals);

    // The flames.
    const flames = [];
    const M = F.flames;
    for (let i = 0; i < M.count; i++) {
        const material = new THREE.MeshBasicMaterial({
            color: M.colors[i % M.colors.length], transparent: true, opacity: 0.86, depthWrite: false
        });
        const share = 1 - (i % 3) * 0.22;
        const flame = new THREE.Mesh(new THREE.ConeGeometry(M.radius * share, M.height * share, 5), material);
        const a = (i / M.count) * Math.PI * 2;
        const out = i === 0 ? 0 : M.spread;
        flame.userData = { a, out, share, phase: i * 2.1, x: Math.cos(a) * out, z: Math.sin(a) * out };
        flame.position.set(Math.cos(a) * out, 0.12 + M.height * share / 2, Math.sin(a) * out);
        flame.name = `flame-${i}`;
        flames.push(flame);
        group.add(flame);
    }

    function update(t, fuel, still = false) {
        const tall = flameShare(fuel);
        ember.color.setScalar(coalsAt(t, fuel, K, still));
        for (const flame of flames) {
            const U = flame.userData;
            const wave = still ? 1 : 1 + 0.16 * Math.sin(t * 7.3 + U.phase) + 0.08 * Math.sin(t * 12.1 + U.phase * 1.7);
            const h = tall * wave;
            flame.visible = tall > 0;
            flame.scale.set(0.6 + 0.4 * tall, h, 0.6 + 0.4 * tall);
            flame.position.y = 0.12 + M.height * U.share * h / 2;
            flame.rotation.z = still ? 0 : 0.1 * Math.sin(t * 3.1 + U.phase);
        }
        return shimmerAt(t, F, still);
    }

    scene.add(group);
    return { group, flames, coals, update };
}
