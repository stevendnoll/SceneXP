// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * fingers.js - her hand over the flashlight, drawn (2026-12-25). follow.js
 * says when, and how far it has got (`cover`, 0 to 1). (The visitor's own
 * hand is handview.js.)
 *
 * NOTHING IS PAINTED ON THE TREES. There are five fingers in front of the
 * lamp, and the lamp throws their shadows as it throws everybody's. That is
 * why they climb the trunks and bend over the ground, and why they are the
 * size they are: a finger at the glass is as wide as a tree at ten meters.
 * Nobody sees the fingers themselves, only what they do.
 *
 * AND THERE IS A MIST FOR THEM TO FALL ON, which comes into the beam with her
 * and goes when she does. Bare trees are a few bright strips with nothing in
 * between, and five shadows across them were a barred window (the first
 * still of it). It is a few faint sheets across the beam, lit by the lamp and
 * shaded by the hand like anything else.
 *
 * AS THEY SHUT THE LIGHT COMES THROUGH THEM, which is red, and then none does.
 *
 * `handShape` is the whole of the shape and is PURE. It is in the lamp's own
 * space (it looks along -z), in shares of the beam's radius, so the hand is
 * as big as whatever beam it is put in front of.
 */

const PI2 = Math.PI * 2;
/** How far in front of the lamp it is, in meters: past where the lamp's
 *  shadows begin (config `torch.shadow.near`). Only its angle shows. */
export const OFF = 0.46;
const RINGS = 16;
const SIDES = 7;

/** The fingers in the order they land, each from the wrist to its tip as
 *  they lie once they have: the thumb last, from underneath. */
const FINGERS = Object.freeze([
    { wrist: [1.9, -2.5], bones: [[1.02, -0.8], [0.84, -0.08], [0.6, 0.46], [0.2, 0.9]], wide: 1 },
    { wrist: [1.75, -2.6], bones: [[0.68, -1], [0.33, -0.26], [0, 0.3], [-0.46, 0.82]], wide: 1.05 },
    { wrist: [1.6, -2.65], bones: [[0.34, -1.14], [-0.12, -0.47], [-0.46, -0.02], [-0.9, 0.36]], wide: 1 },
    { wrist: [1.4, -2.7], bones: [[0.02, -1.24], [-0.4, -0.8], [-0.7, -0.52], [-1, -0.3]], wide: 0.85 },
    { wrist: [2.3, -1.9], bones: [[1.5, -0.5], [1.42, 0.12], [0.95, 0.2], [0.3, -0.12]], wide: 1.15 }
]);
/** How thick it is along itself: knuckles, less between them, and a nail. */
const THICK = [[0, 0.17], [0.36, 0.13], [0.48, 0.095], [0.61, 0.118], [0.7, 0.08], [0.8, 0.098], [0.9, 0.07], [0.965, 0.036], [1, 0.005]];

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (v) => { const k = clamp(v, 0, 1); return k * k * (3 - 2 * k); };
function curve(points, at) {
    let i = 1;
    while (i < points.length - 1 && points[i][0] < at) i += 1;
    const [a, b] = [points[i - 1], points[i]];
    return a[1] + (b[1] - a[1]) * clamp((at - a[0]) / (b[0] - a[0]), 0, 1);
}
/** A smooth way through some points, `at` 0 to 1 along them. */
function through(points, at) {
    const all = points.length - 1;
    const i = Math.min(all - 1, Math.floor(at * all));
    const k = at * all - i;
    const p = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(all, i + 2)]];
    return [0, 1].map((n) => 0.5 * (2 * p[1][n] + (p[2][n] - p[0][n]) * k + (2 * p[0][n] - 5 * p[1][n] + 4 * p[2][n] - p[3][n]) * k * k
        + (3 * p[1][n] - p[0][n] - 3 * p[2][n] + p[3][n]) * k * k * k));
}

export const COUNT = FINGERS.length * RINGS * SIDES;

/** What the triangles are, which never changes. */
export function handFaces() {
    const faces = [];
    FINGERS.forEach((_, f) => {
        for (let r = 0; r < RINGS - 1; r++) for (let s = 0; s < SIDES; s++) {
            const at = (ring, side) => (f * RINGS + ring) * SIDES + (side % SIDES);
            faces.push(at(r, s), at(r + 1, s), at(r, s + 1), at(r, s + 1), at(r + 1, s), at(r + 1, s + 1));
        }
    });
    return faces;
}

/**
 * The hand, `cover` of the way over the lamp, written into `out` as x, y, z:
 * x and y in shares of the beam's radius, and z in the same, off the plane it
 * is in. `H` is `WALK.hand`.
 */
export function handShape(cover, H, out = new Float32Array(COUNT * 3)) {
    let n = 0;
    const shut = smooth((cover - H.squeeze) / (1 - H.squeeze));
    FINGERS.forEach(({ wrist, bones, wide }, f) => {
        // It comes in quickly and lands, and does not slide about after.
        const on = 1 - (1 - clamp((cover - H.lands[f] + H.reach) / H.reach, 0, 1)) ** 2;
        const long = Math.hypot(wrist[0] - bones[0][0], wrist[1] - bones[0][1]);
        const away = [(wrist[0] - bones[0][0]) / long, (wrist[1] - bones[0][1]) / long].map((v) => v * (1 - on) * 2.5);
        // ON ITS WAY IT IS BENT, like something's leg, and it flattens as it
        // comes down.
        const bent = 0.42 * (1 - on) + 0.06;
        const path = [wrist, ...bones].map(([x, y], i) => [
            x - 0.14 + away[0], y + away[1] + (i === 2 ? bent : i === 3 ? bent * 0.6 : 0) * (f === 4 ? -0.4 : 1)
        ]);
        // Shut, they are together, and there is no seeing between them.
        const fat = wide * (1 + shut * 0.85);
        for (let r = 0; r < RINGS; r++) {
            const at = r / (RINGS - 1);
            const [x, y] = through(path, at);
            const [bx, by] = through(path, Math.max(0, at - 0.02));
            const [ax, ay] = through(path, Math.min(1, at + 0.02));
            const l = Math.hypot(ax - bx, ay - by) || 1;
            const across = [-(ay - by) / l, (ax - bx) / l];
            const thick = curve(THICK, at) * fat;
            const lift = Math.sin(at * Math.PI) * 0.2 * (1 - on) - 0.05 * f;
            for (let s = 0; s < SIDES; s++) {
                const turn = s / SIDES * PI2;
                out[n++] = x + across[0] * Math.cos(turn) * thick;
                out[n++] = y + across[1] * Math.cos(turn) * thick;
                out[n++] = lift + Math.sin(turn) * thick;
            }
        }
    });
    return out;
}

/** What gets through it, 0 to 1 `cover`: how much of the light, how red, and
 *  how much of it where a finger is in the way. */
export function glowOf(cover, H) {
    const shut = smooth((cover - H.squeeze) / (1 - H.squeeze));
    return { share: 1 - 0.7 * shut, red: smooth((cover - 0.55) / 0.4), through: 0.3 * shut };
}

const RED = [1, 0.075, 0.02];
/** The sheets of mist: how far off, in meters, and how thick. */
const MIST = [[3.4, 0.05], [5.2, 0.07], [7.6, 0.09]];

/** A sheet of it, no wider than the beam: past that the night's own light
 *  finds it, and it is a pale disc in the air. */
function sheet(off, i, wide) {
    const geometry = new THREE.CircleGeometry(off * wide, 28);
    geometry.translate(0, 0, -off);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: 0xc9d4e0, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    mesh.name = `mist-${i}`;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
}

/** It, on a lamp (stage.js `torch`). `show(cover, { misty })` puts it there,
 *  or nothing at 0, and returns the share of its light the lamp has left.
 *  `misty` false is for a picture from somewhere else, where a sheet of mist
 *  is seen to be a sheet. */
export function createFingers(torch, H) {
    const geometry = new THREE.BufferGeometry();
    const position = new Float32Array(COUNT * 3);
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setIndex(handFaces());
    // (It is there for its shadow, and draws nothing.)
    const hand = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }));
    hand.name = 'fingers';
    hand.castShadow = true;
    hand.frustumCulled = false;
    const mist = MIST.map(([off], i) => sheet(off, i, Math.tan(torch.angle) * 1.02));
    const group = new THREE.Group();
    group.name = 'her-hand';
    group.visible = false;
    group.rotation.order = 'YXZ';
    group.add(hand, ...mist);
    torch.add(group);
    const plain = { r: torch.color.r, g: torch.color.g, b: torch.color.b };
    let shown = -1;
    function show(cover, { misty = true } = {}) {
        group.visible = cover > 0;
        for (const one of mist) one.visible = misty;
        const { share, red, through: past } = glowOf(cover, H);
        if (cover !== shown) {
            shown = cover;
            torch.color.setRGB(plain.r + (RED[0] - plain.r) * red, plain.g + (RED[1] - plain.g) * red, plain.b + (RED[2] - plain.b) * red);
            torch.shadow.intensity = 1 - past;
            mist.forEach((one, i) => { one.material.opacity = MIST[i][1] * smooth(cover / 0.22); });
            if (cover > 0) {
                handShape(cover, H, position);
                const wide = OFF * Math.tan(torch.angle);
                for (let i = 0; i < position.length; i += 3) {
                    position[i] *= wide;
                    position[i + 1] *= wide;
                    position[i + 2] = position[i + 2] * wide - OFF;
                }
                geometry.attributes.position.needsUpdate = true;
            }
        }
        if (cover > 0) {
            // (Wherever the lamp is pointing: it leans in the hand.)
            const { x, y, z } = torch.target.position;
            const way = [x - torch.position.x, y - torch.position.y, z - torch.position.z];
            group.rotation.y = Math.atan2(-way[0], -way[2]);
            group.rotation.x = Math.atan2(way[1], Math.hypot(way[0], way[2]));
        }
        return share;
    }
    return { group, hand, mist, show };
}
