// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * fireview.js - the fire, drawn: its flames and its coals. (The stones, the
 * logs and the ash are part of the camp's one mesh, campview.js, and what
 * rises off it is emberview.js's.)
 *
 * THE FIRE'S LIGHT IS THE STAGE'S, AND ITS SIZE IS THE RULE'S (stage.js
 * setFire, light.js fireIntensity). This file draws what burns, and gives
 * the light its SHIMMER: a small fast flicker that is picture only. The
 * rule of light uses the fire's slow level, so a figure at the circle's
 * edge is not let go and caught again thirty times a second.
 *
 * THE SHIMMER IS NEVER A FLASH. It is a sum of a few slow sines whose
 * shares add up to one, scaled by `fire.flicker.most`, so the light never
 * moves by more than that share (six percent), which is under the tenth of
 * full brightness that makes a change a flash for a photosensitive visitor
 * (PRD 12). tests/nightmare-views holds the bound.
 *
 * The flames are a few unlit cones that grow and shrink with the fuel and
 * lean with the same shimmer.
 *
 * THE COALS (TASKS N8) lie under the flames and glow by what is left of the
 * fire, swelling and sinking slowly (`coalsAt`). With the fire out they are
 * black lumps in the ash.
 *
 * A LOG THAT LANDS IS SEEN TO LAND (`leap`): the flames jump and settle. The
 * light does not. How far the fire holds them is the rule's, and a log puts
 * that up by itself.
 *
 * A GUST LAYS THEM OVER (`gust`, TASKS N5): shorter, and leaning the way the
 * wind blows. It is the same gust that draws the fire's circle in and that
 * is heard getting up (weather.js), so the fire is where a visitor sees it
 * coming.
 *
 * A KNOCK DRAWS THEM DOWN (`drawn`, TASKS N7): straight down into the logs,
 * with the light, and up again with it. By `crouch` of their height and not
 * all of it, so it is plainly a fire being pulled at and not one going out.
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
 * How a gust blowing `gust` hard (0 to 1) lays the flames over: `{ tall,
 * lean }`, the share of their height they keep and the radians they tip
 * downwind. `W` is the config's `fire.wind`.
 */
export function blownBy(gust, W) {
    const k = Math.max(0, Math.min(1, gust || 0));
    return { tall: 1 - W.low * k, lean: W.lean * k };
}

/**
 * How brightly the coals glow at `t` seconds, 0 to 1, for a fire with `fuel`
 * in it: more the more there is, and swelling slowly by `share` unless
 * `still`. A knock that has the fire `drawn` down takes most of it. `K` is
 * the config's `fire.coals`.
 */
export function coalsAt(t, fuel, K, { still = false, drawn = 0 } = {}) {
    const f = Math.max(0, Math.min(1, fuel));
    if (f <= 0) return 0;
    const swell = still ? 1 : 1 - K.share / 2 + K.share / 2 * Math.sin(t * K.rate * Math.PI * 2);
    return K.most * (0.35 + 0.65 * Math.sqrt(f)) * swell * (1 - 0.7 * Math.max(0, Math.min(1, drawn)));
}

/** How much taller the flames stand `since` seconds after a log landed, as
 *  a share of their height: all of `by` at once, and gone by `seconds`.
 *  `L` is the config's `fire.leap`. */
export function leapAt(since, L) {
    if (!(since >= 0) || since >= L.seconds) return 0;
    return L.by * (1 - since / L.seconds) ** 2;
}

/**
 * The fire in the scene. `update(t, fuel, { still, gust, drawn })` each frame
 * returns the shimmer to give the stage's light. `land(t)` says a log has
 * just come down in it.
 */
export function createFireView(scene, config) {
    const F = config.fire;
    const group = new THREE.Group();
    group.name = 'fire';
    // (In a hearth it is on two irons, and its light is out in the room.)
    const place = F.hearth || { x: F.at.x, y: 0, z: F.at.z };
    group.position.set(place.x, place.y, place.z);
    const toward = config.weather.wind.toward;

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

    // When a log last landed, on the page's clock.
    let landed = -Infinity;
    function land(t) {
        landed = t;
    }

    function update(t, fuel, { still = false, gust = 0, drawn = 0 } = {}) {
        const shimmer = shimmerAt(t, F, still);
        const blown = blownBy(gust, F.wind);
        const tall = flameShare(fuel) * blown.tall * (1 - F.crouch * Math.max(0, Math.min(1, drawn)))
            * (1 + (still ? 0 : leapAt(t - landed, F.leap)));
        ember.color.setScalar(coalsAt(t, fuel, K, { still, drawn }));
        for (const flame of flames) {
            const U = flame.userData;
            const wave = still ? 1 : 1 + 0.16 * Math.sin(t * 7.3 + U.phase) + 0.08 * Math.sin(t * 12.1 + U.phase * 1.7);
            const h = tall * wave;
            flame.visible = tall > 0;
            flame.scale.set(0.6 + 0.4 * tall, h, 0.6 + 0.4 * tall);
            flame.position.y = 0.12 + M.height * U.share * h / 2;
            // A lean toward a bearing: about the axis square to it, and the
            // tip carried over while the foot stays in the logs.
            const reach = Math.sin(blown.lean) * M.height * U.share * h / 2;
            flame.position.x = U.x + Math.sin(toward) * reach;
            flame.position.z = U.z - Math.cos(toward) * reach;
            flame.rotation.x = -Math.cos(toward) * blown.lean;
            flame.rotation.z = -Math.sin(toward) * blown.lean + (still ? 0 : 0.1 * Math.sin(t * 3.1 + U.phase));
        }
        return shimmer;
    }

    scene.add(group);
    return { group, flames, coals, land, update };
}
