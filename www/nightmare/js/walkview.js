// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * walkview.js - the walking prototype, drawn (2026-12-24): the figure, the
 * lantern, and the dust in the flashlight's beam. walk.js says where all of
 * it is, and `show` puts it there.
 *
 * NEVER FETCHED BY A VISITOR: walkplay.js brings it, and main.js brings that
 * only for a local address that asks (`?walk`).
 *
 * SHE IS stranger.js's WET HAIR, CUT MORE LIGHTLY, with one body and THREE
 * HEADS. Far off hers hangs and there is no face to see. Nearer she has
 * raised it, and that is the figure Steve approved. Within arm's reach it is
 * over on her shoulder and her mouth is open. Only one is ever drawn, and
 * they are only ever changed in the dark, so nobody sees it move.
 *
 * SHE IS NEVER SEEN TO WALK, but she may be made out, just, where there is
 * no light on her. So she goes as something with weight does: a leg at a
 * time, her body over whichever is down.
 */

import { strangerOf, KINDS } from './stranger.min.js';
import { meshOf } from './strangerview.min.js';
import { seeded } from './woods.min.js';
import { lanternIntensity, WALK } from './walk.min.js';

const DEG = Math.PI / 180;
const HIP = 0.7;

/** How she holds her head: hanging, raised, and over on her shoulder. */
export const HEADS = Object.freeze([
    { ...KINDS.veiled, head: { roll: 5, pitch: 33 }, hair: { ...KINDS.veiled.hair, clear: [] } },
    KINDS.veiled,
    {
        ...KINDS.veiled, head: { roll: 31, pitch: 2 }, eyes: 0.0082,
        mouth: { wide: 0.031, lift: -0.002, open: 0.0225, low: 0.014, teeth: false },
        hair: { ...KINDS.veiled.hair, clear: [[0.034, 0.008, 0.02], [0.012, -0.072, 0.024], [0.03, -0.045, 0.014]] }
    }
]);

/** One half of a sculpted pair of legs, hung from the hip. */
function legOf(part, side) {
    const index = [];
    for (let t = 0; t < part.index.length; t += 3) {
        const three = [part.index[t], part.index[t + 1], part.index[t + 2]];
        if (three.reduce((sum, i) => sum + part.position[i * 3], 0) * side > 0) index.push(...three);
    }
    const mesh = meshOf({ ...part, index: new Uint32Array(index) });
    mesh.position.y = -HIP;
    const leg = new THREE.Group();
    leg.position.y = HIP;
    leg.add(mesh);
    return leg;
}

function buildHer({ mobile }) {
    const cut = mobile
        ? { fine: 0.0062, hair: { strands: 2, step: 0.034, thick: 2.6 } }
        : { fine: 0.0042, hair: { strands: 4, step: 0.024, thick: 1.4 } };
    const group = new THREE.Group();
    group.name = 'her';
    const body = strangerOf(KINDS.veiled, { ...cut, only: 'body' });
    const legs = [];
    let triangles = body.triangles;
    for (const part of body.parts) {
        if (part.legs) for (const side of [1, -1]) legs.push(legOf(part, side));
        else group.add(meshOf(part));
    }
    for (const leg of legs) group.add(leg);
    const heads = HEADS.map((kind) => {
        const { parts, face, triangles: more } = strangerOf(kind, { ...cut, only: 'head' });
        const head = new THREE.Group();
        for (const part of parts) head.add(meshOf(part));
        group.add(head);
        return { head, face, triangles: more };
    });
    triangles += Math.max(...heads.map((one) => one.triangles));
    group.rotation.order = 'YXZ';
    return { group, legs, heads, triangles };
}

/** The lantern on its iron post, dark but for the ember of its wick, which
 *  is what there is to walk toward. */
function buildLantern(W) {
    const group = new THREE.Group();
    group.name = 'lantern';
    const iron = new THREE.MeshLambertMaterial({ color: 0x5d564b, dithering: true });
    const add = (geometry, x, y, z, material = iron) => {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
        return mesh;
    };
    const high = W.lantern.high;
    // The post stands to one side, and the lantern hangs from its arm.
    add(new THREE.CylinderGeometry(0.016, 0.022, 1.86, 7), 0.2, 0.93, 0);
    add(new THREE.BoxGeometry(0.24, 0.018, 0.018), 0.09, 1.82, 0);
    add(new THREE.CylinderGeometry(0.004, 0.004, 0.2, 5), 0, 1.72, 0);
    add(new THREE.ConeGeometry(0.088, 0.075, 8), 0, high + 0.155, 0);
    add(new THREE.TorusGeometry(0.03, 0.005, 5, 12), 0, high + 0.215, 0);
    add(new THREE.CylinderGeometry(0.075, 0.082, 0.045, 8), 0, high - 0.135, 0);
    for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + i * Math.PI / 2;
        add(new THREE.CylinderGeometry(0.005, 0.005, 0.24, 4), Math.cos(a) * 0.066, high, Math.sin(a) * 0.066);
    }
    const flame = add(new THREE.ConeGeometry(0.02, 0.085, 7), 0, high - 0.06, 0, new THREE.MeshBasicMaterial({ color: 0xffc878, fog: false }));
    flame.castShadow = false;
    // Its glow: a disc that is brightest in the middle, turned to the eye.
    const disc = new THREE.CircleGeometry(1, 24);
    const count = disc.attributes.position.count;
    const colors = new Float32Array(count * 3);
    // (The first corner is the middle, and the rim is nothing at all.)
    [1, 0.62, 0.28].forEach((c, i) => { colors[i] = c; });
    disc.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const glow = add(disc, 0, high - 0.03, 0, new THREE.MeshBasicMaterial({
        color: 0xffffff, vertexColors: true, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending
    }));
    glow.castShadow = false;
    return { group, flame, glow };
}

/** Dust, which is only seen in the beam: a box of it that goes round and
 *  round whoever is walking through, so there is always some ahead. */
function buildDust({ mobile }) {
    const count = mobile ? 90 : 190;
    const BOX = [7, 2.6, 7];
    const random = seeded(4242);
    const spots = Array.from({ length: count }, () => [random() * BOX[0], random() * BOX[1], random() * BOX[2], random() * 6.28]);
    const geometry = new THREE.BufferGeometry();
    const position = new Float32Array(count * 3);
    const color = new Float32Array(count * 3);
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
    // (Round, and soft: a point with no picture on it is a square.)
    const SIDE = 16;
    const pixels = new Uint8Array(SIDE * SIDE * 4);
    for (let i = 0; i < SIDE * SIDE; i++) {
        const off = Math.hypot((i % SIDE) - 7.5, Math.floor(i / SIDE) - 7.5) / 7.5;
        const v = Math.round(255 * Math.max(0, 1 - off) ** 1.4);
        pixels.set([v, v, v, 255], i * 4);
    }
    const disc = new THREE.DataTexture(pixels, SIDE, SIDE);
    disc.magFilter = THREE.LinearFilter;
    disc.minFilter = THREE.LinearFilter;
    disc.needsUpdate = true;
    const points = new THREE.Points(geometry, new THREE.PointsMaterial({
        map: disc, size: 0.014, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    points.name = 'walk-dust';
    points.frustumCulled = false;
    const wrap = (v, middle, size) => middle + ((((v - middle) % size) + size * 1.5) % size) - size / 2;
    function update(walk, t, still) {
        const { me, torch, C } = walk;
        const cos = Math.cos(C.torch.angle);
        const flat = Math.cos(me.pitch);
        const way = [Math.sin(me.yaw) * flat, Math.sin(me.pitch), -Math.cos(me.yaw) * flat];
        const eye = [me.x, C.seat.eyeHeight, me.z];
        for (let i = 0; i < count; i++) {
            const [a, b, c, own] = spots[i];
            const drift = still ? 0 : t;
            const at = [
                wrap(a + Math.sin(drift * 0.21 + own) * 0.3 + drift * 0.05, eye[0], BOX[0]),
                0.15 + b + Math.sin(drift * 0.17 + own * 2) * 0.12,
                wrap(c + Math.cos(drift * 0.19 + own) * 0.3, eye[2], BOX[2])
            ];
            const d = at.map((v, k) => v - eye[k]);
            const l = Math.hypot(...d) || 1;
            const inside = (d[0] * way[0] + d[1] * way[1] + d[2] * way[2]) / l;
            const k = torch.on ? torch.share * Math.min(1, Math.max(0, (inside - cos) / (1 - cos)) * 3) * Math.min(1, Math.max(0, l - 0.7) / 0.9) * Math.max(0, 1 - l / 3.6) * 0.55 : 0;
            position.set(at, i * 3);
            color[i * 3] = k;
            color[i * 3 + 1] = k * 0.9;
            color[i * 3 + 2] = k * 0.74;
        }
        geometry.attributes.position.needsUpdate = true;
        geometry.attributes.color.needsUpdate = true;
    }
    return { points, update };
}

/**
 * All of it in the scene. `show(walk, t, { still })` draws a walk as it
 * stands, `t` seconds in, and returns the lamps to light (stage.js
 * `setBrands`). `confront(walk)` puts her face to face with whoever she has
 * caught and returns the view that is on her, `{ yaw, pitch }`.
 */
export function createWalkView(scene, { mobile = false, W = WALK } = {}) {
    const her = buildHer({ mobile });
    const lantern = buildLantern(W);
    const dust = buildDust({ mobile });
    scene.add(her.group, lantern.group, dust.points);
    let swing = 0;
    let last = 0;

    function headed(look) {
        her.heads.forEach(({ head }, i) => { head.visible = i === look; });
    }

    function show(walk, t, { still = false } = {}) {
        const { her: she, lantern: L, me } = walk;
        const there = she.mode !== 'away' && she.mode !== 'gone';
        her.group.visible = there;
        if (there) {
            headed(she.look);
            // A stride is two steps. She is over the leg that is down, and
            // she stops as she is when a light finds her.
            const stride = she.walked / W.her.step * Math.PI;
            const going = Math.min(1, Math.abs(she.walked - last) * 20);
            swing += ((she.mode === 'coming' && going > 0 ? 1 : 0) - swing) * (she.lit ? 0 : 0.2);
            last = she.walked;
            const k = still ? 0 : swing;
            her.legs[0].rotation.x = Math.sin(stride) * 17 * DEG * k;
            her.legs[1].rotation.x = -Math.sin(stride) * 17 * DEG * k;
            her.group.position.set(she.x, 0, she.z);
            her.group.rotation.set(she.look === 2 ? 5 * DEG : 0, Math.PI - she.yaw, Math.cos(stride) * 2.6 * DEG * k);
        }
        lantern.group.position.set(L.x, 0, L.z);
        // The post is on the side that is not in the way.
        lantern.group.rotation.y = -L.bearing;
        const flicker = still ? 1 : 1 + 0.05 * Math.sin(t * 9.1) * Math.sin(t * 5.3);
        const wick = 0.16 + 0.05 * Math.sin(t * 1.4);
        const burning = L.lit ? L.level * flicker : Math.max(wick, L.progress * 0.6);
        lantern.flame.scale.setScalar(L.lit ? 0.25 + 0.75 * L.level : 0.3 + L.progress * 0.5);
        lantern.flame.material.color.setRGB(burning, burning * 0.6, burning * 0.24);
        const far = Math.hypot(L.x - me.x, L.z - me.z);
        // The wick's glow is as wide in the picture far off as near: it is
        // the one thing to walk toward.
        lantern.glow.scale.setScalar(L.lit ? 0.55 : Math.min(0.42, 0.05 + far * 0.014));
        lantern.glow.material.color.setScalar(L.lit ? 0.8 * burning : 0.5 + 0.12 * Math.sin(t * 1.4) + L.progress * 0.3);
        lantern.glow.rotation.y = Math.atan2(me.x - L.x, me.z - L.z) + L.bearing;
        dust.update(walk, t, still);
        return L.level > 0 ? [{ x: L.x, y: W.lantern.high, z: L.z, intensity: lanternIntensity(walk.C, W) * L.level * flicker }] : [];
    }

    function confront(walk, range = 0.46) {
        const { me, her: she } = walk;
        const yaw = Math.atan2(she.x - me.x, -(she.z - me.z));
        const { face } = her.heads[2];
        headed(2);
        her.group.visible = true;
        const eye = walk.C.seat.eyeHeight;
        const round = yaw - Math.atan2(face[0], range);
        const out = range + face[2];
        her.group.position.set(me.x + Math.sin(round) * out, eye + 0.01 - face[1], me.z - Math.cos(round) * out);
        her.group.rotation.set(0, -round, 0);
        her.legs.forEach((leg) => { leg.rotation.x = 0; });
        return { yaw, pitch: 0.01 / range };
    }

    return { show, confront, her, lantern, dust, triangles: her.triangles };
}
