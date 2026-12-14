// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * brandview.js - the burning sticks, drawn (brands.js, config `brand`).
 *
 * A STICK AND ITS FLAME, AND NOTHING ELSE. The light a stick gives is the
 * stage's (stage.js `setBrands`), from the rule's own numbers, so this
 * file draws only what burns: a short dark stick turning end over end on
 * its way out, then lying where it landed with a small flame that shrinks
 * as it burns down. As many are built as may burn at once, and each is put
 * away when its stick is spent.
 *
 * THE FLAME IS UNLIT, as the fire's flames are, and wavers as they do.
 * For a visitor who asks for less motion it neither wavers nor tumbles.
 */

import { brandAt, flightOf } from './brands.min.js';

/** How tall a stick's flame stands with `left` of it still to burn, as a
 *  share of its full height: the last of it is small, not gone. */
export function flameOf(left) {
    const k = Math.max(0, Math.min(1, left));
    return k <= 0 ? 0 : 0.35 + 0.65 * k;
}

/**
 * The sticks in the scene. `update(list, t, { still })` each frame, with
 * the night's own list (brands.js) and the page's clock. Returns
 * `{ group, sticks, update }`.
 */
export function createBrandView(scene, config) {
    const B = config.brand;
    const S = B.stick;
    const group = new THREE.Group();
    group.name = 'brands';
    const wood = new THREE.MeshLambertMaterial({ color: S.color, dithering: true });
    const sticks = [];
    for (let i = 0; i < B.most; i++) {
        const one = new THREE.Group();
        one.name = `stick-${i}`;
        one.visible = false;
        const shape = new THREE.CylinderGeometry(S.radius, S.radius * 0.8, S.length, 5);
        shape.rotateZ(Math.PI / 2);
        const stick = new THREE.Mesh(shape, wood);
        one.add(stick);
        const flame = new THREE.Mesh(
            new THREE.ConeGeometry(S.radius * 3.4, S.length * 0.6, 5),
            new THREE.MeshBasicMaterial({ color: S.flame, transparent: true, opacity: 0.9, depthWrite: false })
        );
        flame.name = `stick-flame-${i}`;
        flame.position.set(S.length * 0.32, S.length * 0.3, 0);
        one.add(flame);
        group.add(one);
        sticks.push({ one, stick, flame });
    }

    function update(list, t, { still = false } = {}) {
        sticks.forEach((drawn, i) => {
            const brand = list && list[i];
            drawn.one.visible = Boolean(brand);
            if (!brand) return;
            const at = brandAt(brand, config);
            drawn.one.position.set(at.x, at.y, at.z);
            // End over end in the air, and still once it lies.
            const flown = flightOf(brand, config);
            drawn.one.rotation.set(0, brand.id * 1.3, flown < 1 && !still ? flown * Math.PI * 3 : 0);
            const tall = flameOf(brand.landed ? brand.left : 1) * (still ? 1 : 1 + 0.18 * Math.sin(t * 9.1 + brand.id * 2.3));
            drawn.flame.visible = tall > 0;
            drawn.flame.scale.set(tall, tall, tall);
        });
    }

    scene.add(group);
    return { group, sticks, update };
}
