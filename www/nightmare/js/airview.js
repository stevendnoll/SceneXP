// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * airview.js - the dust and the moths, drawn.
 *
 * TWO DRAWS, WHATEVER THE NUMBER OF MOTES. The dust is one set of points
 * and the moths another, a little larger and a little paler, each point a
 * soft round dot (`discPixels`). Each point's place and brightness
 * are worked out here every frame, in plain arithmetic, from air.js, and
 * written into the two arrays the points are drawn from.
 *
 * A POINT'S COLOR IS THE RULE'S LIGHT WHERE IT IS (air.js), so it
 * needs no light of its own and takes none: the points are unlit, added to
 * the frame, and a point in the dark adds nothing. The night's fade takes
 * them like everything else, and since the fade is to black, a glowing
 * thing faded is simply dimmer.
 *
 * The rain is N5's, and will be lit the same way.
 */

import { dustSpots, dustAt, mothList, mothAt, dustGlow, mothGlow } from './air.min.js';

/** The side of a point's picture, in texels. */
export const DISC_SIDE = 16;

/**
 * A point's picture, as `DISC_SIDE` squared RGBA bytes: a soft round dot,
 * white at its middle and black at its rim. three.js draws a point as a
 * square, and added to the frame a black rim adds nothing, so this is what
 * makes a mote round.
 */
export function discPixels() {
    const side = DISC_SIDE;
    const data = new Uint8Array(side * side * 4);
    for (let y = 0; y < side; y++) {
        for (let x = 0; x < side; x++) {
            const out = Math.hypot(x + 0.5 - side / 2, y + 0.5 - side / 2) / (side / 2);
            const v = Math.round(255 * Math.max(0, 1 - out) ** 1.5);
            const o = (y * side + x) * 4;
            data[o] = v;
            data[o + 1] = v;
            data[o + 2] = v;
            data[o + 3] = 255;
        }
    }
    return data;
}

/** A set of points drawn from a place array and a color array. */
function pointsOf(count, size, name, map) {
    const position = new Float32Array(count * 3);
    const color = new Float32Array(count * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
    const material = new THREE.PointsMaterial({
        size, map, sizeAttenuation: true, vertexColors: true, transparent: true,
        depthWrite: false, blending: THREE.AdditiveBlending
    });
    const points = new THREE.Points(geometry, material);
    points.name = name;
    // Its points move every frame, so it is never culled by where they were.
    points.frustumCulled = false;
    return { points, position, color, geometry };
}

/**
 * The air in the scene. `woods` is what may stand between a mote and the
 * flashlight (woods.js buildWoods). `update(t, state, { still })` places
 * and lights every mote for this frame: `state` is light.js lightAt's, the
 * view, the fire and the sky. Returns how many are lit at all.
 */
export function createAirView(scene, config, { mobile = false, woods = null } = {}) {
    const A = config.air;
    // A mote is the color of the light on it.
    const pale = new THREE.Color(config.torch.color);
    const warm = new THREE.Color(config.fire.color);
    const spots = dustSpots(A, mobile ? A.dust.mobile : A.dust.count);
    const moths = mothList(A);
    const disc = new THREE.DataTexture(discPixels(), DISC_SIDE, DISC_SIDE);
    disc.magFilter = THREE.LinearFilter;
    disc.minFilter = THREE.LinearFilter;
    disc.needsUpdate = true;
    const dust = pointsOf(spots.length, A.dust.size, 'dust', disc);
    const flying = pointsOf(moths.length, A.moths.size, 'moths', disc);
    const group = new THREE.Group();
    group.name = 'air';
    group.add(dust.points);
    group.add(flying.points);
    scene.add(group);

    const write = (set, i, at, beam, fire) => {
        set.position[i * 3] = at.x;
        set.position[i * 3 + 1] = at.y;
        set.position[i * 3 + 2] = at.z;
        set.color[i * 3] = pale.r * beam + warm.r * fire;
        set.color[i * 3 + 1] = pale.g * beam + warm.g * fire;
        set.color[i * 3 + 2] = pale.b * beam + warm.b * fire;
    };

    function update(t, state, { still = false } = {}) {
        let lit = 0;
        spots.forEach((spot, i) => {
            const at = dustAt(spot, t, A, still);
            const glow = dustGlow(at, state, config, woods);
            if (glow > 0) lit += 1;
            write(dust, i, at, glow, 0);
        });
        // No moths for a visitor who asks for less motion: a moth is
        // nothing but its darting.
        flying.points.visible = !still;
        if (!still) {
            moths.forEach((moth, i) => {
                const at = mothAt(moth, t, state, config);
                const glow = mothGlow(at, state, config, woods);
                if (glow.beam + glow.fire > 0) lit += 1;
                write(flying, i, at, glow.beam * A.moths.glow, glow.fire * A.moths.glow);
            });
        }
        for (const set of [dust, flying]) {
            set.geometry.attributes.position.needsUpdate = true;
            set.geometry.attributes.color.needsUpdate = true;
        }
        return lit;
    }

    return { group, dust, moths: flying, update, count: spots.length + moths.length };
}
