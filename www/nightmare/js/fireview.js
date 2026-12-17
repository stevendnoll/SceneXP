// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * fireview.js - the fire, drawn: its stones, its logs and its flames.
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
 * lean with the same shimmer. Embers and sparks are N8's.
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
 * The fire in the scene. `update(t, fuel, { still, gust, drawn })` each frame
 * returns the shimmer to give the stage's light.
 */
export function createFireView(scene, config) {
    const F = config.fire;
    const group = new THREE.Group();
    group.name = 'fire';
    group.position.set(F.at.x, 0, F.at.z);
    const toward = config.weather.wind.toward;

    // The ring of stones.
    const stone = new THREE.MeshLambertMaterial({ color: F.stones.color, dithering: true });
    for (let i = 0; i < F.stones.count; i++) {
        const a = (i / F.stones.count) * Math.PI * 2;
        const size = F.stones.size * (0.8 + ((i * 7) % 5) * 0.09);
        const rock = new THREE.Mesh(new THREE.BoxGeometry(size, size * 0.7, size * 1.2), stone);
        rock.position.set(Math.cos(a) * F.stones.ring, size * 0.3, Math.sin(a) * F.stones.ring);
        rock.rotation.set(0, -a + ((i * 3) % 4) * 0.2, 0);
        rock.receiveShadow = true;
        group.add(rock);
    }

    // The logs, leaning in on each other.
    const wood = new THREE.MeshLambertMaterial({ color: F.logs.color, dithering: true });
    for (let i = 0; i < F.logs.count; i++) {
        const a = (i / F.logs.count) * Math.PI * 2 + 0.4;
        const log = new THREE.Mesh(new THREE.CylinderGeometry(F.logs.radius, F.logs.radius, F.logs.length, 6), wood);
        log.position.set(Math.cos(a) * 0.13, F.logs.length * 0.27, Math.sin(a) * 0.13);
        log.rotation.set(Math.sin(a) * 0.95, 0, -Math.cos(a) * 0.95);
        group.add(log);
    }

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

    function update(t, fuel, { still = false, gust = 0, drawn = 0 } = {}) {
        const shimmer = shimmerAt(t, F, still);
        const blown = blownBy(gust, F.wind);
        const tall = flameShare(fuel) * blown.tall * (1 - F.crouch * Math.max(0, Math.min(1, drawn)));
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
    return { group, flames, update };
}
