// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * walkair.js - the weather on the walk, drawn (2026-12-25): the blown leaves,
 * the rain, the mist on the ground, and the bare feet that have been over it.
 * walkweather.js and tracks.js say how much of each there is, and where.
 *
 * IT IS ALL ROUND THE VISITOR AND NONE OF IT GOES WITH THEM. Every leaf and
 * every drop has its own place in the woods, and one that is left behind is
 * used again ahead, out of sight.
 *
 * WHAT HAS NO LIGHT ON IT IS NOT DRAWN AT ALL (airview.js). The rain and the
 * mist are added to the picture, as bright as the flashlight, a lantern or
 * the lightning makes them where they are. So THERE IS NO GRAY VEIL over the
 * dark, which is what a fog would have been: the black is as black, and what
 * stands in it is as plain, down to its waist. The leaves and the prints are
 * real surfaces under the real lights.
 *
 * SIX DRAWS AT THE MOST, and never all of them together.
 *
 * FOR A VISITOR WHO ASKS FOR LESS MOTION the leaves lie where they are, the
 * mist does not drift, and the rain is heard and not drawn.
 */

import { leafGeometry } from './campview.min.js';
import { discPixels, DISC_SIDE } from './airview.min.js';
import { seeded } from './woods.min.js';
import { aimDirection, torchPlace } from './light.min.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (low, high, v) => { const t = clamp01((v - low) / (high - low)); return t * t * (3 - 2 * t); };
/** The place `v` is used again at, within half of `size` of `middle`. */
const wrap = (v, middle, size) => middle + ((((v - middle) % size) + size * 1.5) % size) - size / 2;

/**
 *   leaves  how many, in a square `box` meters across, how high the wind
 *           lifts one, and none of them nearer the eye than `clear`
 *   rain    the same, `height` meters of it, falling `fall` a second in
 *           streaks `long`. `glow` is one in the middle of the beam, and
 *           `splashes` what lands
 *   mist    banks of it standing in front of whoever is looking, `rows` of
 *           them from `from` to `to` meters off, each a curtain as soft at
 *           its foot as at its top (`heights`: how high, and how much of it is
 *           there), which is as high as a waist, and higher where it is
 *           thick. `glow` is all of them, one behind another. It goes by at `drift` meters
 *           a second. IT IS NOT LAID FLAT. That was tried first, and mist
 *           seen from above with a light on it is snow.
 */
export const AIR = Object.freeze({
    leaves: { count: 300, mobile: 130, box: 12, lift: [0.25, 2.4], size: [0.07, 0.15], clear: 0.5 },
    rain: { count: 1300, mobile: 560, box: 10, height: 5, fall: 9.5, long: 0.42, slant: 0.12, glow: 0.5, near: 0.7, splashes: 170, splashesMobile: 80 },
    mist: { rows: 11, across: 42, mobileRows: 6, mobileAcross: 26, from: 2.3, to: 15, wide: 1.05, heights: [[0, 0], [0.24, 0.85], [0.55, 1], [0.92, 0.5], [1.4, 0]], glow: 0.3, flash: 0.4, drift: 0.32 }
});

/** The flashlight as a cone of light, for whatever is added to the picture:
 *  how much of it is at a point, 0 to 1, whatever its distance. */
function coneOf(world) {
    const { me, torch, C } = world;
    if (!torch.on || !(torch.share > 0)) return null;
    const hand = torchPlace(me.yaw, me.pitch, C);
    const sway = torch.sway || { x: 0, y: 0 };
    const way = aimDirection(me.yaw + (sway.x || 0), me.pitch + (sway.y || 0));
    const from = [me.x + hand.x, hand.y, me.z + hand.z];
    const edge = Math.cos(C.torch.angle);
    const full = Math.cos(C.torch.angle * (1 - C.torch.penumbra));
    const level = torch.share * (torch.flick === undefined ? 1 : torch.flick) * (1 - (torch.cover || 0));
    return (x, y, z) => {
        const [a, b, c] = [x - from[0], y - from[1], z - from[2]];
        const off = Math.hypot(a, b, c) || 1;
        return level * smooth(edge, full, (a * way.x + b * way.y + c * way.z) / off);
    };
}

/** The lit lanterns near enough to matter, two at the most. */
function lampsNear(world, reach) {
    const { me, lanterns } = world;
    return lanterns.filter((one) => one.lit && one.level > 0.05 && Math.hypot(one.x - me.x, one.z - me.z) < reach).slice(0, 2);
}

// ---- The leaves ------------------------------------------------------------------------

function buildLeaves(config, mobile) {
    const L = AIR.leaves;
    const V = config.weather.leaves;
    const { toward } = config.weather.wind;
    const random = seeded(8123);
    const count = mobile ? L.mobile : L.count;
    const spots = Array.from({ length: count }, () => ({
        x: random() * L.box, z: random() * L.box, lift: L.lift[0] + (L.lift[1] - L.lift[0]) * random() ** 1.6, rate: 0.65 + random() * 0.7,
        spin: random() * Math.PI * 2, size: L.size[0] + (L.size[1] - L.size[0]) * random()
    }));
    const shape = leafGeometry();
    shape.rotateX(Math.PI / 2);
    const mesh = new THREE.InstancedMesh(shape, new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide, dithering: true }), count);
    mesh.name = 'walk-leaves';
    mesh.frustumCulled = false;
    const tint = new THREE.Color();
    spots.forEach((leaf, i) => mesh.setColorAt(i, tint.set(V.colors[Math.floor(random() * V.colors.length)])));
    const stand = new THREE.Object3D();
    const [ax, az] = [Math.sin(toward), -Math.cos(toward)];
    function update(sky, eye, still) {
        const some = Math.round(count * clamp01(sky.leaves));
        mesh.visible = some > 0;
        if (!some) return;
        mesh.count = some;
        const blow = still ? 0 : sky.gust;
        const blown = still ? 0 : sky.blown;
        for (let i = 0; i < some; i++) {
            const leaf = spots[i];
            const gone = blown * leaf.rate;
            const x = wrap(leaf.x + ax * gone, eye.x, L.box);
            const z = wrap(leaf.z + az * gone, eye.z, L.box);
            // (Up as the wind gets under it, and it falls out of the air as
            // that stops.)
            const hop = 0.35 + 0.65 * Math.abs(Math.sin(gone * 0.55 + leaf.spin));
            const y = V.lies + leaf.lift * Math.min(1, blow * 1.25) * hop;
            const near = Math.hypot(x - eye.x, y - eye.y, z - eye.z) < L.clear;
            const tumble = Math.min(1, blow * 2.5);
            stand.position.set(x, y, z);
            stand.rotation.set(-Math.PI / 2 + tumble * Math.sin(gone * 3.1 + leaf.spin) * 1.4, tumble * Math.cos(gone * 2.3 + leaf.spin) * 1.1, leaf.spin + gone * 1.9);
            stand.scale.setScalar(near ? 0.0001 : leaf.size);
            stand.updateMatrix();
            mesh.setMatrixAt(i, stand.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
    }
    return { mesh, update };
}

// ---- The rain ----------------------------------------------------------------------------

function buildRain(config, mobile) {
    const R = AIR.rain;
    const { toward } = config.weather.wind;
    const random = seeded(9241);
    const count = mobile ? R.mobile : R.count;
    const drops = mobile ? R.splashesMobile : R.splashes;
    const spots = Array.from({ length: count }, () => [random() * R.box, random() * R.box, random()]);
    const lands = Array.from({ length: drops }, () => [random(), random() * 97]);
    const arrays = (n) => {
        const geometry = new THREE.BufferGeometry();
        const position = new Float32Array(n * 3);
        const color = new Float32Array(n * 3);
        geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
        return { geometry, position, color };
    };
    const added = { vertexColors: true, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending };
    const streaks = arrays(count * 2);
    const lines = new THREE.LineSegments(streaks.geometry, new THREE.LineBasicMaterial(added));
    lines.name = 'walk-rain';
    const splash = arrays(drops);
    const disc = new THREE.DataTexture(discPixels(), DISC_SIDE, DISC_SIDE);
    disc.magFilter = THREE.LinearFilter;
    disc.minFilter = THREE.LinearFilter;
    disc.needsUpdate = true;
    const points = new THREE.Points(splash.geometry, new THREE.PointsMaterial({ ...added, map: disc, size: 0.032 }));
    points.name = 'walk-splashes';
    for (const one of [lines, points]) one.frustumCulled = false;
    const [sx, sz] = [Math.sin(toward) * R.long * R.slant, -Math.cos(toward) * R.long * R.slant];
    /** Pale in the flashlight, and cold in the lightning. */
    const paint = (color, o, beam, flash, k) => {
        color[o] = k * (beam + flash * 0.75);
        color[o + 1] = k * (beam * 0.97 + flash * 0.85);
        color[o + 2] = k * (beam * 0.9 + flash);
    };
    function update(world, eye, still) {
        const { sky } = world;
        const some = still ? 0 : Math.round(count * clamp01(sky.rain) ** 0.75);
        lines.visible = some > 0;
        points.visible = some > 0;
        if (!some) return;
        const cone = coneOf(world);
        for (let i = 0; i < some; i++) {
            const [a, b, phase] = spots[i];
            const x = wrap(a, eye.x, R.box);
            const z = wrap(b, eye.z, R.box);
            const gone = (sky.clock * R.fall / R.height + phase) % 1;
            const top = R.height * (1 - gone);
            const low = Math.max(0, top - R.long);
            streaks.position.set([x, top, z, x + sx, low, z + sz], i * 6);
            const off = Math.hypot(x - eye.x, top - eye.y, z - eye.z);
            // (A streak at the lens would be a bar across the picture.)
            const k = R.glow * smooth(R.near, R.near + 0.8, off) * (1 - smooth(3.5, R.box / 2, off));
            const beam = cone && k > 0 ? cone(x, (top + low) / 2, z) : 0;
            paint(streaks.color, i * 6, beam, sky.flash * 0.5, k * 0.3);
            paint(streaks.color, i * 6 + 3, beam, sky.flash * 0.5, k);
        }
        streaks.geometry.setDrawRange(0, some * 2);
        for (let i = 0; i < drops; i++) {
            const [phase, own] = lands[i];
            // Each is somewhere else every seventh of a second or so.
            const turn = sky.clock * 7 + phase;
            const n = Math.floor(turn);
            const [u, v] = [Math.sin(n * 12.9898 + own) * 43758.5453, Math.sin(n * 78.233 + own * 1.7) * 12543.853];
            const x = wrap((u - Math.floor(u)) * R.box, eye.x, R.box);
            const z = wrap((v - Math.floor(v)) * R.box, eye.z, R.box);
            splash.position.set([x, 0.03 + (turn - n) * 0.05, z], i * 3);
            const k = sky.rain * (1 - (turn - n)) * (1 - smooth(4, R.box / 2, Math.hypot(x - eye.x, z - eye.z)));
            paint(splash.color, i * 3, cone ? cone(x, 0.03, z) : 0, sky.flash * 0.6, k * 0.55);
        }
        for (const { geometry } of [streaks, splash]) for (const name of ['position', 'color']) geometry.attributes[name].needsUpdate = true;
    }
    return { lines, points, update };
}

// ---- The mist ------------------------------------------------------------------------------

/** How thick it is over a place on the ground, 0 to 1: in slow banks, and
 *  thin between them, but never so thin that a way through it is not seen. */
export function mistAt(x, z, t) {
    const a = Math.sin(x * 0.62 + Math.sin(z * 0.47 + t * 0.11) * 1.4 + t * 0.09);
    const b = Math.sin(z * 0.71 - t * 0.07 + Math.sin(x * 0.53 - t * 0.05) * 1.2);
    const c = Math.sin(x * 1.63 + z * 1.27 + t * 0.21) * Math.sin(z * 1.9 - x * 0.7 - t * 0.17);
    const torn = Math.sin(x * 2.9 - z * 1.7 + t * 0.4) * Math.sin(z * 3.3 + x * 1.1 - t * 0.3);
    return 0.14 + 0.86 * smooth(-0.3, 1, a * 0.5 + b * 0.45 + c * 0.36 + torn * 0.3);
}

/** What walking through it has done: 0 where something has just been, and a
 *  little over 1 at the edge of that, where it has been pushed to. */
export function partedAt(x, z, wakes, clock, lasts) {
    let left = 1;
    for (const one of wakes) {
        const off = Math.hypot(one.x - x, one.z - z);
        if (off > 1.7) continue;
        const fresh = 1 - clamp01((clock - one.at) / lasts);
        const hole = 1 - smooth(0.5, 1.2, off);
        const rim = smooth(0.9, 1.25, off) * (1 - smooth(1.25, 1.7, off));
        left = Math.min(left, 1 - hole * fresh ** 0.6) + rim * fresh * 0.12;
    }
    return left;
}

/** WHERE THE BARE FEET WENT IT HAS NOT CLOSED: a way through it to the fire,
 *  with the prints in it to be seen. */
export function troddenAt(x, z, feet) {
    let near = 9;
    for (const one of feet) near = Math.min(near, (one.x - x) ** 2 + (one.z - z) ** 2);
    return smooth(0.45, 1.5, Math.sqrt(near));
}

function buildMist(config, mobile) {
    const M = AIR.mist;
    const { toward } = config.weather.wind;
    const drift = { x: Math.sin(toward) * M.drift, z: -Math.cos(toward) * M.drift };
    const rows = mobile ? M.mobileRows : M.rows;
    const across = mobile ? M.mobileAcross : M.across;
    const tall = M.heights.length;
    const each = across * tall;
    const position = new Float32Array(rows * each * 3);
    const color = new Float32Array(position.length);
    const index = [];
    // MORE OF IT WHERE THE BEAM IS: closer together in the middle, and close
    // up. (The rest is for the lightning.)
    const asides = Array.from({ length: across }, (_, i) => {
        const u = i / (across - 1) * 2 - 1;
        return { aside: M.wide * (0.38 * u + 0.62 * u ** 3), edge: 1 - smooth(0.82, 1, Math.abs(u)) };
    });
    const offs = Array.from({ length: rows }, (_, r) => {
        const v = r / (rows - 1);
        return { off: M.from * (M.to / M.from) ** v, edge: smooth(-0.15, 0.2, v) * (1 - smooth(0.7, 1.02, v)) };
    });
    // (Farthest first, for whatever draws them in order.)
    for (let r = rows - 1; r >= 0; r--) for (let c = 0; c < across - 1; c++) for (let h = 0; h < tall - 1; h++) {
        const o = r * each + c * tall + h;
        index.push(o, o + tall, o + 1, o + 1, o + tall, o + tall + 1);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
    geometry.setIndex(index);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
        vertexColors: true, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending
    }));
    mesh.name = 'walk-mist';
    mesh.frustumCulled = false;
    function update(world, still) {
        const { sky, me, W } = world;
        const some = sky.mist > 0.02;
        mesh.visible = some;
        if (!some) return;
        const cone = coneOf(world);
        const lamps = lampsNear(world, M.to + 5);
        const t = still ? 0 : sky.clock;
        const flash = sky.flash * M.flash;
        // (Whole banks of it go by, the way the wind is going.)
        const feet = world.prints ? world.prints.list : null;
        const wakes = sky.wakes.filter((one) => Math.hypot(one.x - me.x, one.z - me.z) < M.to + 2);
        for (let r = 0; r < rows; r++) for (let c = 0; c < across; c++) {
            const { off, edge } = offs[r];
            const { aside, edge: rim } = asides[c];
            const x = me.x + Math.sin(me.yaw + aside) * off;
            const z = me.z - Math.cos(me.yaw + aside) * off;
            const thick = mistAt(x - drift.x * t, z - drift.z * t, t);
            const k = M.glow / rows * 1.6 * sky.mist * edge * rim * thick * partedAt(x, z, wakes, sky.clock, W.sky.wake.lasts) * (feet ? troddenAt(x, z, feet) : 1);
            // (It stands higher where there is more of it.)
            const high = 0.35 + 1.05 * thick;
            let warm = 0;
            for (const one of lamps) warm += one.level * (1 - smooth(0.4, 6, Math.hypot(one.x - x, one.z - z))) ** 1.5 * 0.55;
            // (A lamp and a flashlight on the same mist are a white wall.)
            const over = 1 - 0.75 * Math.min(1, warm * 2);
            for (let h = 0; h < tall; h++) {
                const [y, share] = M.heights[h];
                const o = ((r * across + c) * tall + h) * 3;
                position[o] = x;
                position[o + 1] = y * high;
                position[o + 2] = z;
                const by = k * share;
                const beam = by > 0.0005 && cone ? cone(x, y * high, z) * (1.1 - 0.6 * smooth(2, 13, off)) * over : 0;
                color[o] = by * (beam * 0.96 + warm + flash * 0.72);
                color[o + 1] = by * (beam + warm * 0.6 + flash * 0.85);
                color[o + 2] = by * (beam * 0.98 + warm * 0.24 + flash);
            }
        }
        geometry.attributes.position.needsUpdate = true;
        geometry.attributes.color.needsUpdate = true;
    }
    return { mesh, update };
}

// ---- The bare feet --------------------------------------------------------------------------

/** One print, a right foot, a meter long and flat on the ground with its toes
 *  toward -z: the heel, the outside edge, the ball, and five toes. */
export function footShape() {
    // Half widths to the inside (-x) and the outside, from heel to ball.
    const sole = [[0.47, 0.03, 0.04], [0.42, 0.11, 0.12], [0.32, 0.135, 0.145], [0.18, 0.09, 0.15], [0.02, 0.03, 0.16], [-0.12, 0.08, 0.18], [-0.23, 0.17, 0.2], [-0.31, 0.18, 0.17], [-0.36, 0.1, 0.08]];
    const position = [];
    for (let i = 1; i < sole.length; i++) {
        const [[z0, a0, b0], [z1, a1, b1]] = [sole[i - 1], sole[i]];
        position.push(-a0, 0, z0, b0, 0, z0, -a1, 0, z1, b0, 0, z0, b1, 0, z1, -a1, 0, z1);
    }
    for (const [x, z, r] of [[-0.135, -0.455, 0.062], [-0.03, -0.475, 0.042], [0.055, -0.45, 0.038], [0.128, -0.41, 0.034], [0.19, -0.355, 0.03]]) {
        for (let i = 0; i < 7; i++) {
            const [a, b] = [i / 7 * Math.PI * 2, (i + 1) / 7 * Math.PI * 2];
            position.push(x, 0, z, x + Math.sin(b) * r, 0, z + Math.cos(b) * r * 1.25, x + Math.sin(a) * r, 0, z + Math.cos(a) * r * 1.25);
        }
    }
    // (AND THE SAME AGAIN THE OTHER WAY ROUND, since a left foot is this one
    // turned over in a glass, and only the side facing up is drawn.)
    const over = [];
    for (let i = 0; i < position.length; i += 9) over.push(...position.slice(i, i + 3), ...position.slice(i + 6, i + 9), ...position.slice(i + 3, i + 6));
    return new Float32Array([...position, ...over]);
}

/** Water standing in them, which is what there is to see: the leaves are as
 *  dark as anything pressed into them would be. It is as bright as this in a
 *  light, and `dark` of that out of one: under the moon alone they were blue,
 *  and shone. */
const FEET = { long: 0.36, high: 0.016, color: [2.1, 2.35, 2.55], opacity: 0.6, dark: 0.07 };

function buildPrints(most) {
    const geometry = new THREE.BufferGeometry();
    const position = footShape();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    const normal = new Float32Array(position.length);
    for (let i = 1; i < normal.length; i += 3) normal[i] = 1;
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshLambertMaterial({
        color: new THREE.Color(...FEET.color), transparent: true, opacity: FEET.opacity, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    }), most);
    mesh.name = 'walk-prints';
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.count = 0;
    mesh.visible = false;
    const stand = new THREE.Object3D();
    const tint = new THREE.Color();
    let drawn = null;
    function light(world, list) {
        const cone = coneOf(world);
        const lamps = lampsNear(world, 20);
        list.slice(0, most).forEach(({ x, z }, i) => {
            const warm = lamps.reduce((sum, one) => sum + one.level * (1 - smooth(1, 6, Math.hypot(one.x - x, one.z - z))), 0);
            const lit = clamp01((cone ? cone(x, 0, z) : 0) + warm + world.sky.flash);
            mesh.setColorAt(i, tint.setScalar(FEET.dark + (1 - FEET.dark) * lit));
        });
        mesh.instanceColor.needsUpdate = true;
    }
    function update(world) {
        const list = world.prints ? world.prints.list : null;
        const some = Boolean(list && list.length);
        mesh.visible = some;
        if (!some) return;
        light(world, list);
        if (list === drawn) return;
        drawn = list;
        mesh.count = Math.min(most, list.length);
        list.slice(0, most).forEach(({ x, z, yaw, side }, i) => {
            stand.position.set(x, FEET.high, z);
            stand.rotation.set(0, -yaw, 0);
            stand.scale.set(FEET.long * side, 1, FEET.long);
            stand.updateMatrix();
            mesh.setMatrixAt(i, stand.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
    }
    return { mesh, update };
}

/** How near the fire the dust, the moths and the leaves round it are drawn, in
 *  meters. (They are within nine of it, and a leaf seen from here is under a
 *  pixel.) */
const CAMP_AIR = 20;
/** How many corners there are to a coal (camp.js `coalShape`). */
const COAL = 168;
/** The campfire's own air (airview.js), only for whoever is near enough to see
 *  any. IT IS THREE DRAWS, which out in the trees are the weather's. Nor from
 *  further than that does a flashlight (at `from`) ask the camp's own things,
 *  `casts`, for a shadow: it would fall behind them, on ground the fire has
 *  lit. The fallen leaves by the seat (`litter`) go as the air does, and the
 *  outer half of the `coals`, a pixel or two each from there. Returns
 *  whether the air is drawn. */
export function nearCamp(air, eye, C, { casts = [], from = eye, litter = null, coals = null } = {}) {
    const within = (at) => Math.hypot(at.x - C.fire.at.x, at.z - C.fire.at.z) < CAMP_AIR;
    const near = within(eye);
    for (const mesh of casts) mesh.castShadow = within(from);
    if (litter) litter.visible = near;
    // (Whole ones. They are in order from the middle out, and the hot ones are
    // in the middle.)
    if (coals) coals.geometry.setDrawRange(0, near ? Infinity : Math.floor(coals.geometry.attributes.position.count / 2 / COAL) * COAL);
    air.group.visible = near;
    air.leaves.mesh.visible = near;
    return near;
}

/**
 * All of it in the scene. `update(world, { eye, still })` draws the weather
 * of a walk, or of a moment of its tape, round `eye`: the visitor's, or
 * wherever it is seen from.
 */
export function createWalkAir(scene, config, W, { mobile = false } = {}) {
    const leaves = buildLeaves(config, mobile);
    const rain = buildRain(config, mobile);
    const mist = buildMist(config, mobile);
    const prints = buildPrints(W.prints.most);
    scene.add(leaves.mesh, rain.lines, rain.points, mist.mesh, prints.mesh);
    return {
        leaves: leaves.mesh, rain: rain.lines, splashes: rain.points, mist: mist.mesh, prints: prints.mesh,
        update(world, { eye, still = false }) {
            leaves.update(world.sky, eye, still);
            // (Rain and mist are round the visitor, whoever is looking on.)
            rain.update(world, { x: world.me.x, y: world.C.seat.eyeHeight, z: world.me.z }, still);
            mist.update(world, still);
            prints.update(world);
        }
    };
}
