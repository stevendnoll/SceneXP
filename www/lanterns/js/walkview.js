// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * walkview.js - the walk, drawn (2026-12-24): the three figures, the five
 * lanterns, and the dust in the flashlight's beam. walk.js says where all of
 * it is, and `show` puts it there.
 *
 * THE FIGURES COME IN PIECES, as they are made (walkmaker.js): each once for
 * far off and once for near, and only one of those is ever drawn, with one
 * of its heads (walkfigures.js). They are changed over a little way inside
 * the beam's edge of sight, and a head only in the dark.
 *
 * HOW THEY GET ABOUT is stride.js, and each has a skeleton to do it with
 * (bones.js), which the graphics card moves its corners by. (They had two stiff
 * legs that swung, and arms that did nothing. Steve, 2026-12-26: "the figures'
 * movements still don't look right.") A light stops her in the middle of a step,
 * and the smile stops in the middle of every one. AND WITH THE LIGHT OFF IT, ITS
 * EYES AND ITS TEETH CAN STILL BE SEEN, just: it has to be walked round, and it
 * is dark.
 *
 * AND THERE IS WHOEVER IS ONLY OUT IN THE FOG: shapeview.js.
 */

import { meshOf } from './strangerview.min.js';
import { seeded } from './woods.min.js';
import { lanternIntensity, isThere, gapOf, WALK } from './walk.min.js';
import { createMaker } from './walkmaker.min.js';
import { addsTo } from './fog.min.js';
import { BONES } from './bones.min.js';
import { JOINTS } from './walkfigures.min.js';
import { SIZE, FACE, createStride, facingOf } from './stride.min.js';
import { createShapesView } from './shapeview.min.js';

/** Where near begins, in meters, and how much farther it goes on for. */
const NEAR = { from: 6, slack: 0.8 };
/** What of a figure is worth a shadow, and what of it a phone can afford,
 *  which is nothing of one that is far off. */
const CASTS = {
    desktop: { far: ['skin', 'cloth', 'hair'], near: ['skin', 'cloth', 'hair'], face: ['skin', 'cloth', 'hair'] },
    phone: { far: [], near: ['skin', 'cloth'], face: ['skin'] }
};

/** How brightly the smile is seen in the dark, of what it is in the light. */
const GLIMMER = { eyes: 0.3, teeth: 0.24 };
/** How far up from its flame a lantern's glow ever goes, in meters. */
const GLOW_TALL = 2.3;
/** What a lantern hangs by, in meters: the arm its chain comes down `from`, the
 *  radius of the `hook` at the end of that, and of the lantern's `ring`, which
 *  is so far `over` the middle of it. */
const HANGS = { from: 1.815, hook: 0.017, ring: 0.03, over: 0.215 };

/** One of them, with nothing made of it yet. */
function createFigure(who) {
    const group = new THREE.Group();
    group.name = who;
    group.scale.setScalar(SIZE[who]);
    group.visible = false;
    const levels = {};
    for (const name of ['far', 'near', 'face']) {
        const node = new THREE.Group();
        node.visible = false;
        group.add(node);
        levels[name] = { node, heads: [], pieces: 0, triangles: 0 };
    }
    // ONE SKELETON for whatever of it is worn. (Its bones are not in the scene:
    // `put` says where each is.)
    const bones = BONES.map(() => new THREE.Bone());
    const skeleton = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4()));
    return { who, group, levels, skeleton, stride: createStride(who, JOINTS[who]), pose: null, level: 'far', triangles: 0, shining: [], lit: true };
}

function addPiece(figure, piece, { casts, glimmer }) {
    const level = figure.levels[piece.level];
    const holder = new THREE.Group();
    for (const part of piece.parts) {
        const mesh = meshOf(part, figure.skeleton);
        mesh.castShadow = casts[piece.level].includes(part.name);
        if (figure.who === 'smile' && glimmer[part.name]) {
            const dark = glimmer[part.name];
            figure.shining.push({ mesh, bright: mesh.material, dark });
            if (!figure.lit) mesh.material = dark;
        }
        holder.add(mesh);
    }
    level.node.add(holder);
    level.pieces += 1;
    if (piece.look >= 0) {
        holder.visible = false;
        level.heads[piece.look] = { head: holder, face: piece.face, triangles: piece.triangles };
    } else level.triangles = piece.triangles;
}

/** Several shapes made one, so five lanterns' iron is one draw. */
function welded(list) {
    const parts = list.map((geometry) => (geometry.index ? geometry.toNonIndexed() : geometry));
    const geometry = new THREE.BufferGeometry();
    for (const name of ['position', 'normal']) {
        const arrays = parts.map((part) => part.attributes[name].array);
        const all = new Float32Array(arrays.reduce((sum, array) => sum + array.length, 0));
        let at = 0;
        for (const array of arrays) {
            all.set(array, at);
            at += array.length;
        }
        geometry.setAttribute(name, new THREE.BufferAttribute(all, 3));
    }
    return geometry;
}

/** The lanterns on their iron posts, dark but for the ember of whichever is
 *  the next to light, which is what there is to walk toward. */
function buildLanterns(W, count) {
    const group = new THREE.Group();
    group.name = 'lanterns';
    const high = W.lantern.high;
    const at = (geometry, x, y, z) => geometry.translate(x, y, z);
    // (The bottom of the hook is on the inside of the top of the ring.)
    const hook = high + HANGS.over + HANGS.ring - 0.009 + HANGS.hook * 2;
    // The post stands to one side, and the lantern hangs from its arm.
    const iron = [
        at(new THREE.CylinderGeometry(0.016, 0.022, 1.86, 7), 0.2, 0.93, 0),
        at(new THREE.BoxGeometry(0.24, 0.018, 0.018), 0.09, 1.82, 0),
        // THE CHAIN COMES ALL THE WAY DOWN, and the hook on the end of it is
        // through the lantern's own ring. (Steve, 2026-12-27: it "doesn't
        // reach/touch the lantern ring, so it looks like the lanterns are just
        // floating in the air". It ended five centimeters over it.)
        at(new THREE.CylinderGeometry(0.004, 0.004, HANGS.from - hook, 5), 0, (HANGS.from + hook) / 2, 0),
        at(new THREE.TorusGeometry(HANGS.hook, 0.004, 4, 9).rotateY(Math.PI / 2), 0, hook - HANGS.hook, 0),
        at(new THREE.ConeGeometry(0.088, 0.075, 8), 0, high + 0.155, 0),
        at(new THREE.TorusGeometry(HANGS.ring, 0.005, 5, 12), 0, high + HANGS.over, 0),
        at(new THREE.CylinderGeometry(0.075, 0.082, 0.045, 8), 0, high - 0.135, 0)
    ];
    for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + i * Math.PI / 2;
        iron.push(at(new THREE.CylinderGeometry(0.005, 0.005, 0.24, 4), Math.cos(a) * 0.066, high, Math.sin(a) * 0.066));
    }
    const frame = welded(iron);
    const metal = new THREE.MeshLambertMaterial({ color: 0x5d564b, dithering: true });
    // Its glow: a disc that is brightest in the middle, turned to the eye.
    // (In rings, and it falls away as an eye sees it: a light that fell
    // evenly to its rim was a ball of glass with an edge to it. THE LOWER HALF
    // IS SHALLOWER, and ends at the ground, or the ground cut it off in a line.)
    const disc = new THREE.RingGeometry(0.0001, 1, 28, 9);
    const spots = disc.attributes.position;
    const colors = new Float32Array(spots.count * 3);
    for (let i = 0; i < spots.count; i++) {
        const k = Math.max(0, 1 - Math.hypot(spots.array[i * 3], spots.array[i * 3 + 1])) ** 4;
        colors.set([k, k * 0.62, k * 0.28], i * 3);
        if (spots.array[i * 3 + 1] < 0) spots.array[i * 3 + 1] *= (high - 0.03) / GLOW_TALL;
    }
    disc.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const wick = new THREE.ConeGeometry(0.02, 0.085, 7);
    const list = Array.from({ length: count }, () => {
        const one = new THREE.Group();
        const post = new THREE.Mesh(frame, metal);
        post.castShadow = true;
        post.receiveShadow = true;
        const flame = new THREE.Mesh(wick, new THREE.MeshBasicMaterial({ color: 0xffc878, fog: false }));
        flame.position.y = high - 0.06;
        const glow = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({
            color: 0xffffff, vertexColors: true, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending
        }));
        glow.position.y = high - 0.03;
        one.add(post, flame, glow);
        group.add(one);
        return { group: one, flame, glow };
    });
    return { group, list };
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
    const points = new THREE.Points(geometry, addsTo(new THREE.PointsMaterial({
        map: disc, size: 0.014, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    })));
    points.name = 'walk-dust';
    points.frustumCulled = false;
    const wrap = (v, middle, size) => middle + ((((v - middle) % size) + size * 1.5) % size) - size / 2;
    function update(walk, t, still) {
        const { me, torch, C } = walk;
        const cos = Math.cos(C.torch.angle);
        const flat = Math.cos(me.pitch);
        const wayX = Math.sin(me.yaw) * flat;
        const wayY = Math.sin(me.pitch);
        const wayZ = -Math.cos(me.yaw) * flat;
        const high = C.seat.eyeHeight;
        const drift = still ? 0 : t;
        // (With nothing made for each of them to be thrown away: walkair.js.)
        for (let i = 0; i < count; i++) {
            const spot = spots[i];
            const own = spot[3];
            const x = wrap(spot[0] + Math.sin(drift * 0.21 + own) * 0.3 + drift * 0.05, me.x, BOX[0]);
            const y = 0.15 + spot[1] + Math.sin(drift * 0.17 + own * 2) * 0.12;
            const z = wrap(spot[2] + Math.cos(drift * 0.19 + own) * 0.3, me.z, BOX[2]);
            const dx = x - me.x;
            const dy = y - high;
            const dz = z - me.z;
            const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
            const inside = (dx * wayX + dy * wayY + dz * wayZ) / l;
            const k = torch.on ? torch.share * Math.min(1, Math.max(0, (inside - cos) / (1 - cos)) * 3) * Math.min(1, Math.max(0, l - 0.7) / 0.9) * Math.max(0, 1 - l / 3.6) * 0.55 : 0;
            position[i * 3] = x;
            position[i * 3 + 1] = y;
            position[i * 3 + 2] = z;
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
 * `setLamps`). `lead(moments)` is what they did just before, for a picture on its
 * own. `confront(walk, range, who)` puts whoever has caught them (or
 * `who`) face to face and returns the view that is on it, `{ yaw, pitch }`. `ready(who)` is
 * whether one can be drawn yet, `close(who)` whether as fine as it is from
 * near, and `first()` a promise of the first. (`maker` is whoever is making
 * them already, walkmaker.js.)
 */
export function createWalkView(scene, { mobile = false, W = WALK, Kind, maker: begun = null } = {}) {
    const figures = Object.fromEntries(['her', 'smile', 'blind'].map((who) => [who, createFigure(who)]));
    const lanterns = buildLanterns(W, W.lantern.places.length);
    const dust = buildDust({ mobile });
    const shapes = createShapesView(scene, { W });
    scene.add(...Object.values(figures).map(({ group }) => group), lanterns.group, dust.points);
    const glimmer = Object.fromEntries(Object.entries(GLIMMER).map(([name, share]) => {
        const dark = new THREE.MeshBasicMaterial({ vertexColors: true });
        dark.color.setScalar(share);
        return [name, dark];
    }));
    // Drawn once, too small to see, while the page is still loading: the
    // first sight of those eyes is no moment to be waiting for a shader.
    const early = new THREE.Mesh(new THREE.RingGeometry(0.0001, 0.0002, 3), glimmer.eyes);
    early.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(early.geometry.attributes.position.count * 3), 3));
    // (And what has bones in it is another shader for each thing it is made of,
    // and for the eyes and teeth that are seen in the dark.)
    const speck = {
        position: new Float32Array(9), normal: new Float32Array(9).fill(1), color: new Float32Array(9), index: new Uint32Array([0, 1, 2]),
        bone: new Uint8Array(12), share: new Float32Array(12).fill(0.25)
    };
    for (const name of ['skin', 'cloth', 'hair', 'dark', 'eyes', 'teeth']) early.add(meshOf({ ...speck, name }, figures.her.skeleton));
    const shines = meshOf({ ...speck, name: 'eyes' }, figures.her.skeleton);
    shines.material = glimmer.eyes;
    early.add(shines, shapes.speck);
    early.traverse((one) => { one.frustumCulled = false; });
    early.visible = false;
    scene.add(early);
    const worn = { casts: CASTS[mobile ? 'phone' : 'desktop'], glimmer };
    const maker = begun || createMaker({ mobile, ...(Kind === undefined ? {} : { Kind }) });
    maker.listen((piece) => {
        addPiece(figures[piece.who], piece, worn);
        shapes.add(piece);
    });

    /** Show one cut of a figure, with one head. */
    function wear(figure, name, look) {
        figure.level = name;
        for (const [key, level] of Object.entries(figure.levels)) {
            level.node.visible = key === name || (name === 'face' && key === 'near' && level.pieces > 0);
        }
        // (The one for face to face is a head alone, on the near one's body.)
        const heads = figure.levels[name].heads;
        for (const level of Object.values(figure.levels)) level.heads.forEach((one) => { one.head.visible = false; });
        const worn = heads[look] || heads.find(Boolean);
        if (worn) worn.head.visible = true;
        figure.triangles = figure.levels[name === 'face' ? 'near' : name].triangles + (worn ? worn.triangles : 0);
        return worn;
    }
    /** Whether the smile is drawn by the light on it or by its own. */
    function light(figure, lit) {
        if (figure.lit === lit) return;
        figure.lit = lit;
        for (const { mesh, bright, dark } of figure.shining) mesh.material = lit ? bright : dark;
    }
    /** Its bones, where a pose has them. */
    function put(figure, pose) {
        figure.pose = pose;
        pose.forEach(({ r, t }, i) => figure.skeleton.bones[i].matrixWorld.set(r[0], r[1], r[2], t[0], r[3], r[4], r[5], t[1], r[6], r[7], r[8], t[2], 0, 0, 0, 1));
    }
    const whole = (figure, name) => figure.levels[name].pieces > figure.levels.far.heads.length;

    /** How it is, as it walks. (Running, theirs are the steps that are heard,
     *  homeward.js.) */
    const strides = (figure, she, still, t) => figure.stride.step(she, { t, still, long: she.mode === 'running' ? W.last.stride : W[she.who].step || W[she.who].stride });

    function showFigure(figure, walk, she, still, eye, t) {
        figure.group.visible = isThere(she) && figure.levels.far.pieces > 0;
        if (!figure.group.visible) return;
        if (figure.shining.length) light(figure, she.lit);
        const gap = gapOf(walk, she);
        const near = whole(figure, 'near') && Math.min(gap, Math.hypot(she.x - eye.x, she.z - eye.z)) < NEAR.from + (figure.level === 'near' ? NEAR.slack : 0);
        wear(figure, near ? 'near' : 'far', she.look);
        const at = strides(figure, she, still, t);
        put(figure, at.pose);
        figure.group.position.set(at.x, 0, at.z);
        figure.group.rotation.set(0, Math.PI - at.yaw, 0);
    }

    function showLantern(one, L, me, t, still, alone) {
        one.group.position.set(L.x, 0, L.z);
        // The post is on the side that is not in the way.
        one.group.rotation.y = -L.bearing;
        const far = Math.hypot(L.x - me.x, L.z - me.z);
        const flicker = still ? 1 : 1 + 0.05 * Math.sin(t * 9.1 + L.bearing) * Math.sin(t * 5.3);
        const awake = L.lit ? L.level > 0 : L.glow > 0;
        one.flame.visible = awake;
        one.glow.visible = awake;
        if (!awake) return 0;
        // THE FIRST OF THEM FLARES as the walk begins (opening.js), and for
        // that long it lights the ground it stands on. (For the eye only:
        // nobody is out there yet for it to hold.)
        const flare = L.lit ? 0 : (L.flare || 0) ** 1.5;
        const wick = 0.16 + 0.05 * Math.sin(t * 1.4) + 0.84 * flare;
        const burning = L.lit ? L.level * flicker : Math.max(wick, L.progress * 0.6);
        one.flame.scale.setScalar(L.lit ? 0.25 + 0.75 * L.level : 0.3 + Math.max(L.progress * 0.5, flare * 0.7));
        one.flame.material.color.setRGB(burning, burning * 0.6, burning * 0.24);
        // THE WICK'S GLOW IS WHAT COMES THROUGH THE FOG, and the one thing to
        // walk toward. Near, it is a wick. From where there is nothing else to
        // be seen it is a soft light as big as somebody, so that whoever goes
        // by in front of it is seen to (crossing.js). One that is lit is more.
        //
        // AND NOBODY SHOULD HAVE TO BE TOLD WHICH OF THEM IS NOT LIT (Steve,
        // 2026-12-26: "Unlit lanterns look too similar to lit lanterns"). Once
        // any is, the next is an EMBER beside them: red, half as wide, and
        // breathing, all but out and back, where they are gold and steady. (Not
        // only smaller, for a lit one a long way off is small too. The first
        // is `alone`, and has to be seen from the door.)
        const deep = Math.min(1, Math.max(0, (far - 2.5) / 13));
        const breath = still ? 0.6 : 0.5 + 0.5 * Math.sin(t * 1.9);
        const wide = L.lit ? 0.9 + 1.4 * deep : (0.16 + (alone ? 1.94 : 0.94) * deep) * (1 + 0.15 * flare);
        one.glow.scale.set(wide, Math.min(wide, GLOW_TALL), 1);
        if (L.lit) one.glow.material.color.setScalar(0.9 * burning);
        else {
            const ember = (alone ? 0.5 + 0.06 * Math.sin(t * 1.4) : 0.025 + 0.2 * breath * breath) + L.progress * 0.3 + 0.3 * flare;
            one.glow.material.color.setRGB(ember, ember * (alone ? 0.86 : 0.5), ember * (alone ? 0.7 : 0.25));
        }
        one.glow.rotation.y = Math.atan2(me.x - L.x, me.z - L.z) + L.bearing;
        return L.lit ? L.level * flicker : 0.7 * flare * flicker;
    }

    /** (`eye` is where it is seen from, when that is not the visitor.) */
    function show(walk, t, { still = false, eye = walk.me } = {}) {
        for (const figure of Object.values(figures)) showFigure(figure, walk, walk.figures[figure.who], still, eye, t);
        shapes.group.visible = true;
        shapes.show(walk, t, { still, eye });
        const lamps = [];
        const alone = !walk.lanterns.some((L) => L.lit);
        walk.lanterns.forEach((L, i) => {
            const level = showLantern(lanterns.list[i], L, eye, t, still, alone);
            if (level > 0) lamps.push({ x: L.x, y: W.lantern.high, z: L.z, intensity: lanternIntensity(walk.C, W) * level, off: Math.hypot(L.x - eye.x, L.z - eye.z) });
        });
        dust.update(walk, t, still);
        // (There are two lamps to go round, and the nearest want them.)
        return lamps.sort((a, b) => a.off - b.off).slice(0, walk.C.lamps.most);
    }

    /** The moments before one that is to be drawn, `[walk, t]` of each: for them to
     *  be in the middle of a step in it, and not only standing there. */
    function lead(moments) {
        for (const [walk, t] of moments) {
            for (const figure of Object.values(figures)) {
                const she = walk.figures[figure.who];
                if (isThere(she)) strides(figure, she, false, t);
            }
            shapes.lead(walk, t);
        }
    }

    /** (`k` is how far into it they are. ONE THAT IS TALLER COMES DOWN TO THEM as
     *  it gets there, and until then they are looking up at it. It is as much
     *  farther off besides, for a face to be as big in the picture whoever's it
     *  is, and `range` is how far that was. The others are stood as much lower as
     *  puts theirs there. Nobody can see that.) */
    function confront(walk, range = 0.46, who = walk.by || 'her', k = 1) {
        const { me } = walk;
        const she = walk.figures[who];
        const figure = figures[she.who];
        for (const other of Object.values(figures)) other.group.visible = other === figure;
        shapes.group.visible = false;
        const name = figure.levels.face.pieces ? 'face' : whole(figure, 'near') ? 'near' : 'far';
        const look = figure.levels.far.heads.length - 1;
        light(figure, true);
        const worn = wear(figure, name, look);
        const size = SIZE[she.who];
        range *= 1 + (FACE[she.who] - 1) * k;
        const { pose, face: at } = facingOf(JOINTS[she.who], she.who === 'blind' ? k : 0, worn ? worn.face : [0, 1.55, 0.08]);
        const face = at.map((v) => v * size);
        put(figure, pose);
        const yaw = Math.atan2(she.x - me.x, -(she.z - me.z));
        const round = yaw - Math.atan2(face[0], range);
        const out = range + face[2];
        const eye = walk.C.seat.eyeHeight;
        const up = (eye + 0.01 - face[1]) * k;
        figure.group.position.set(me.x + Math.sin(round) * out, up, me.z - Math.cos(round) * out);
        figure.group.rotation.set(0, -round, 0);
        return { yaw, pitch: Math.atan2(up + face[1] - eye, range), range };
    }

    return {
        show, lead, confront, early, figures, shapes, lanterns, dust, ready: maker.ready, close: (who) => whole(figures[who], 'near'), first: maker.first, dispose: maker.dispose,
        triangles: () => Object.fromEntries(Object.values(figures).map((figure) => [figure.who, figure.group.visible ? figure.triangles : 0]))
    };
}
