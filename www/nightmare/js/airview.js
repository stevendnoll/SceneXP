// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * airview.js - the dust, the moths, the rain and the blown leaves, drawn.
 *
 * TWO DRAWS FOR THE DUST AND THE MOTHS, WHATEVER THEIR NUMBER. The dust is one set of points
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
 * THE RAIN IS LIT THE SAME WAY (TASKS N5), one draw of short lines. Each
 * streak is as bright as the rule's light where it is, and the color of
 * whatever is lighting it: pale in the beam, the fire's own color round the
 * fire, red under a flare, and all of it white at once in a stroke of
 * lightning. WHERE THERE IS NO LIGHT THERE IS NO RAIN TO BE SEEN, only
 * heard, so it never hangs a gray veil over the dark.
 *
 * THE LEAVES ARE THE WIND, SEEN. One draw of small flat shapes that lie on
 * the ground in a lull and go tumbling across the clearing in a gust. They
 * are real surfaces under the real lights, like the ground they lie on.
 *
 * Neither moves for a visitor who asks for less motion: the leaves lie
 * still, and the rain is heard and said.
 */

import { dustSpots, dustAt, mothList, mothAt, dustGlow, mothGlow, batList, batAt, batGlow, batsOut } from './air.min.js';
import { rainSpots, rainAt, leafSpots, leafAt } from './weather.min.js';
import { lightFrom, sharesWith } from './light.min.js';
import { tentHeightAt } from './woods.min.js';
import { leafGeometry } from './campview.min.js';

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
 * The rain in the scene. `update(t, state, rain)` each frame: how much of it
 * is falling, 0 to 1, is how many of the streaks are drawn. Returns how
 * many of those have any light on them.
 */
export function createRain(scene, config, { mobile = false, woods = null } = {}) {
    const R = config.weather.rainfall;
    const { toward } = config.weather.wind;
    const spots = rainSpots(R, mobile ? R.mobile : R.count);
    // The tent keeps the rain off what is in it.
    const roofs = spots.map((spot) => (woods && woods.tent ? tentHeightAt(spot.x, spot.z, woods.tent) : 0));
    const position = new Float32Array(spots.length * 6);
    const color = new Float32Array(spots.length * 6);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
    const lines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
        vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    lines.name = 'rain';
    lines.frustumCulled = false;
    lines.visible = false;
    scene.add(lines);
    const tints = ['torch', 'fire', 'flare', 'flash'].map((name) => new THREE.Color(config[name].color));
    const shares = {};

    function update(t, state, rain) {
        const count = Math.round(spots.length * Math.max(0, Math.min(1, rain || 0)));
        lines.visible = count > 0;
        if (!count) return 0;
        const lit = lightFrom(state, config);
        let seen = 0;
        for (let i = 0; i < count; i++) {
            const at = rainAt(spots[i], t, R, toward);
            const low = Math.max(at.low, roofs[i]);
            const o = i * 6;
            position[o] = at.x;
            position[o + 1] = Math.max(low, at.top);
            position[o + 2] = at.z;
            position[o + 3] = at.x + at.dx;
            position[o + 4] = low;
            position[o + 5] = at.z + at.dz;
            let k = 0;
            if (at.top > low) {
                sharesWith({ x: at.x + at.dx / 2, y: (at.top + low) / 2, z: at.z + at.dz / 2 }, lit, config, null, shares);
                const all = shares.beam + shares.fire + shares.flare + shares.sky;
                if (all > 0) k = Math.min(R.most, all * R.glow) / all;
            }
            if (k > 0) seen += 1;
            const r = k * (tints[0].r * shares.beam + tints[1].r * shares.fire + tints[2].r * shares.flare + tints[3].r * shares.sky);
            const g = k * (tints[0].g * shares.beam + tints[1].g * shares.fire + tints[2].g * shares.flare + tints[3].g * shares.sky);
            const b = k * (tints[0].b * shares.beam + tints[1].b * shares.fire + tints[2].b * shares.flare + tints[3].b * shares.sky);
            // Brighter at the foot, where it is going.
            color[o] = r * 0.35;
            color[o + 1] = g * 0.35;
            color[o + 2] = b * 0.35;
            color[o + 3] = r;
            color[o + 4] = g;
            color[o + 5] = b;
        }
        geometry.setDrawRange(0, count * 2);
        geometry.attributes.position.needsUpdate = true;
        geometry.attributes.color.needsUpdate = true;
        return seen;
    }

    return { lines, position, color, spots, update };
}

/**
 * The blown leaves. `update(blown, share)` each frame: how far the wind has
 * carried the air all told, in meters, and how hard it blows this moment.
 * Nothing is written in a lull.
 */
export function createLeaves(scene, config, { mobile = false } = {}) {
    const V = config.weather.leaves;
    const { toward } = config.weather.wind;
    const spots = leafSpots(V, mobile ? V.mobile : V.count);
    // The litter's own leaf (campview.js), stood on edge to be laid flat.
    const shape = leafGeometry();
    shape.rotateX(Math.PI / 2);
    const mesh = new THREE.InstancedMesh(
        shape,
        new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide, dithering: true }),
        spots.length
    );
    mesh.name = 'leaves';
    mesh.frustumCulled = false;
    const tint = new THREE.Color();
    spots.forEach((leaf, i) => mesh.setColorAt(i, tint.set(V.colors[leaf.tint % V.colors.length])));
    const stand = new THREE.Object3D();
    let drawn = null;

    function update(blown, share) {
        const key = `${blown.toFixed(4)}|${share.toFixed(3)}`;
        if (key === drawn) return;
        drawn = key;
        spots.forEach((leaf, i) => {
            const at = leafAt(leaf, blown, share, V, toward);
            stand.position.set(at.x, at.y, at.z);
            // Flat on the ground, and tumbling as far as the gust lifts it.
            const tumble = Math.min(1, share * 2.5);
            stand.rotation.set(-Math.PI / 2 + tumble * Math.sin(at.turn * 2.1) * 1.3, tumble * Math.cos(at.turn * 1.7) * 0.8, at.turn);
            stand.scale.set(leaf.size, leaf.size, leaf.size);
            stand.updateMatrix();
            mesh.setMatrixAt(i, stand.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
    }

    update(0, 0);
    scene.add(mesh);
    return { mesh, spots, update };
}

/**
 * One wing of a bat, as corners in threes: from the body along +x, with a
 * wrist, a tip and a notched trailing edge, and HALF OF ITS BODY, a keel
 * standing in the plane the two wings meet in. With its wings level a bat
 * seen from the side is edge on, and the keel is what there is to see.
 */
export function wingCorners(span, chord, body = 0) {
    const root = [[0, 0, -chord * 0.5], [0, 0, chord * 0.5]];
    const wrist = [span * 0.45, 0, -chord * 0.62];
    const tip = [span, 0, -chord * 0.1];
    const notch = [span * 0.55, 0, chord * 0.12];
    const tail = [span * 0.22, 0, chord * 0.56];
    const wing = [
        root[0], wrist, notch,
        root[0], notch, root[1],
        wrist, tip, notch,
        root[1], notch, tail
    ];
    if (!(body > 0)) return wing;
    return [...wing, [0, body * 0.5, -chord * 0.1], [0, -body * 0.5, -chord * 0.5], [0, -body * 0.5, chord * 0.5]];
}

/**
 * THE BATS (config `air.bats`, air.js `batAt`): two wings each, every
 * wing one instance of the same few triangles, in one draw. A wing is
 * turned to the way the bat flies and then up or down about its body by
 * where it is in its beat.
 *
 * EACH IS THE COLOR OF THE LIGHT WHERE IT FLIES (air.js `batGlow`), as a
 * moth is, whichever way its wings are: the flashlight's, the fire's, a
 * flare's, a stroke of lightning's, and with none of those the config's
 * `night`, which is a little paler than the sky.
 *
 * `update(t, state, shown)`: `state` is light.js lightAt's, and `shown`
 * how many of them are out (air.js `batsOut`). `out()` is that number as
 * it was last drawn.
 */
export function createBats(scene, config, { mobile = false, woods = null } = {}) {
    const B = config.air.bats;
    const bats = batList(config.air, mobile ? B.mobile : B.count);
    const corners = wingCorners(B.span, B.chord, B.body);
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.BufferAttribute(new Float32Array(corners.flat()), 3));
    const mesh = new THREE.InstancedMesh(
        shape,
        new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }),
        bats.length * 2
    );
    mesh.name = 'bats';
    mesh.frustumCulled = false;
    const dark = new THREE.Color(B.night);
    // Each lamp's color as a bat gives it back.
    const made = new THREE.Color(B.color);
    const lamps = {
        beam: new THREE.Color(config.torch.color).multiply(made), fire: new THREE.Color(config.fire.color).multiply(made),
        flare: new THREE.Color(config.flare.color).multiply(made), sky: new THREE.Color(config.flash.color).multiply(made)
    };
    const tint = new THREE.Color();
    for (let i = 0; i < bats.length * 2; i++) mesh.setColorAt(i, dark);
    const wing = new THREE.Object3D();
    mesh.count = 0;
    mesh.visible = false;
    // How many of them are out, kept here for the page's record.
    let flying = 0;

    function update(t, state, shown) {
        const out = Math.max(0, Math.min(bats.length, shown || 0));
        flying = out;
        mesh.visible = out > 0;
        mesh.count = out * 2;
        if (!out) return 0;
        let lit = 0;
        for (let i = 0; i < out; i++) {
            const at = batAt(bats[i], t, B);
            const glow = batGlow(at, state, config, woods);
            tint.copy(dark);
            let any = 0;
            for (const name of Object.keys(lamps)) {
                const share = glow[name];
                any += share;
                tint.r += lamps[name].r * share;
                tint.g += lamps[name].g * share;
                tint.b += lamps[name].b * share;
            }
            if (any > 0) lit += 1;
            // No brighter than the brightest lamp is.
            tint.setRGB(Math.min(1, tint.r), Math.min(1, tint.g), Math.min(1, tint.b));
            for (const side of [0, 1]) {
                wing.position.set(at.x, at.y, at.z);
                // Its front toward the way it flies, and then the wing
                // up or down about the body: the left one a mirror.
                wing.rotation.set(0, -at.heading, (side ? -1 : 1) * at.flap * B.beat);
                wing.scale.set(side ? -1 : 1, 1, 1);
                wing.updateMatrix();
                mesh.setMatrixAt(i * 2 + side, wing.matrix);
                mesh.setColorAt(i * 2 + side, tint);
            }
        }
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        return lit;
    }

    scene.add(mesh);
    return { mesh, bats, update, out: () => flying, triangles: bats.length * 2 * (corners.length / 3) };
}

/**
 * The air in the scene. `woods` is what may stand between a mote and the
 * flashlight (woods.js buildWoods). `update(t, state, { still, rain, gust,
 * delta })` places and lights every mote for this frame: `state` is
 * light.js lightAt's, the view, the fire and the sky, `rain` is how much of
 * it is falling, and `gust` how hard the wind blows over `delta` seconds.
 * Returns how many motes are lit at all.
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
    const rainfall = createRain(scene, config, { mobile, woods });
    const leaves = createLeaves(scene, config, { mobile });
    const bats = createBats(scene, config, { mobile, woods });
    // How far the wind has carried the air, all told.
    let blown = 0;

    const write = (set, i, at, beam, fire) => {
        set.position[i * 3] = at.x;
        set.position[i * 3 + 1] = at.y;
        set.position[i * 3 + 2] = at.z;
        set.color[i * 3] = pale.r * beam + warm.r * fire;
        set.color[i * 3 + 1] = pale.g * beam + warm.g * fire;
        set.color[i * 3 + 2] = pale.b * beam + warm.b * fire;
    };

    function update(t, state, { still = false, rain = 0, gust = 0, delta = 0, bats: hour = 0 } = {}) {
        rainfall.update(t, state, still ? 0 : rain);
        // The bats, as many as the hour has out (`bats`, 0 to 1).
        bats.update(t, state, batsOut(bats.bats.length, hour, rain, A.bats, still));
        if (!still && gust > 0) blown += gust * delta * config.weather.leaves.speed;
        leaves.update(blown, still ? 0 : gust);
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

    return { group, dust, moths: flying, rain: rainfall, leaves, bats, update, count: spots.length + moths.length, blown: () => blown };
}
