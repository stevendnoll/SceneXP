// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * woodsview.js - the place, drawn: the ground, the trees, and the leaves that
 * have not come down off them. (The cabin is cabinview.js's.)
 *
 * EVERYTHING HERE IS DRAWN FROM woods.js's RECORDS, the same ones the rule
 * of light tests its sightlines against, so a trunk that is seen is a trunk
 * that shelters and the two can never part.
 *
 * A near trunk is a whole bare tree and a far one is its trunk and first fork,
 * decided once (woods.js marks each), with no level of detail to switch while
 * playing.
 *
 * A FEW SHAPES, DRAWN MANY TIMES. There are `woods.variants` bare trees,
 * each built once at one reference size, and every trunk in the woods is
 * one of them turned and scaled: taller by its own height, thicker by its
 * own girth. Two draws a variant, whatever the number of trees.
 *
 * WHAT IS BUILT AS PLAIN ARRAYS IS EXPORTED AS PLAIN ARRAYS (`treeArrays`), so
 * the preview script and the tests measure the same triangles the page draws,
 * without reading anything back out of three.js.
 *
 * Every lit material is matte, takes the fog, and sets three's `dithering`, so
 * the dark gradients do not band (PLANNING 4.6).
 *
 * THE WIND IS IN THE BRANCHES (Steve, 2026-12-20: "Would it be possible to
 * have some of the tree branches and background forest canopy sway in the
 * wind?"). Every tree swings above its first fork, a little in still air and a
 * good deal in a gust, and it is THE STORM'S OWN WIND that does it
 * (`stepSway`).
 *
 * THE TRUNK DOES NOT MOVE, AND THAT IS THE RULE'S. A trunk is what shelters
 * one of them from the beam (woods.js, light.js), and the trunk that is
 * tested is the trunk that is drawn. So the bend is nothing at the first
 * fork and below it (`bendAt`), and grows to the top. It is a number at
 * each corner of the tree (`nmBend`) and a few lines in the vertex shader,
 * so it costs no triangle and no draw: a phone is at its budget. Both ends
 * of a limb take the bend of their own height, and a limb begins where its
 * parent ends, so no joint opens in the wind.
 *
 * THE SHADOWS SWING WITH THEM. The beam's shadow pass is given the same
 * few lines (`customDepthMaterial`), or a limb would swing and its shadow
 * on the next trunk would stand still.
 *
 * A VISITOR WHO ASKS FOR LESS MOTION HAS STILL WOODS, as they have a
 * steady hand and no leaves in the air.
 *
 * AND WHAT HAS NOT FALLEN OFF THEM (understory.js): the dead leaves on the
 * near trees, in one draw. They are not instances, so each corner says where
 * its tree stands (`nmRoot`) and takes the very same push as the limb it is on
 * (`SWAY_PUSH`). A leaf turns about its stalk as well (`stepFlutter`).
 */

import { treeOf, seeded } from './woods.min.js';
import { barkPixels, meanOf, layOf, acrossOf } from './bark.min.js';
import { leafArrays } from './understory.min.js';

const unit = (v) => {
    const length = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / length, v[1] / length, v[2] / length];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/**
 * A bare tree's tubes, as `{ position, normal, index, triangles }`: built
 * at the config's reference height and trunk radius, standing on the
 * origin. `tree` is woods.js `treeOf`'s, `T` the config's `woods.tree`,
 * `sides` how many sides a tube has at each depth, and `limbs` the deepest
 * limbs to draw (a far tree stops at its first fork).
 *
 * THE PIECES OF A TRUNK SHARE THE RING BETWEEN THEM (Steve, 2026-12-24:
 * "visible empty lines in the trees/trunks where two sections meet"). Each
 * was cut square to its own way up, and where the trunk bends the two cuts
 * stood open at the outside of it, by as much as four centimeters. Now
 * both are cut half way between, and the light goes round the bend too.
 *
 * `tile` is the meters of bark one picture of it is (bark.js), for `uv`. A
 * ring of the trunk or of a first limb has its first corner twice, since
 * the picture ends there as well as beginning.
 */
export function treeArrays(tree, T, sides, limbs = Infinity, curve = 1, tile = [0.8, 1.6]) {
    const H = T.reference.height;
    const R = T.reference.radius;
    const kept = tree.segments.filter((s) => s.depth <= limbs);
    const sidesOf = (s) => (s.stub ? 3 : sides[Math.min(sides.length - 1, s.depth)]);
    const lays = kept.map((s, i) => layOf(s, i, T.reference, tile));
    let count = 0;
    kept.forEach((s, i) => { count += sidesOf(s) + (lays[i].open ? 0 : 1); });
    const position = new Float32Array(count * 2 * 3);
    const normal = new Float32Array(count * 2 * 3);
    // How much of the wind each corner takes (`bendAt`): one number for
    // the whole ring at each end of a limb, so a ring moves as one.
    const bend = new Float32Array(count * 2);
    const uv = new Float32Array(count * 2 * 2);
    const index = [];
    const wayOf = (s) => unit([(s.to[0] - s.from[0]) * H, (s.to[1] - s.from[1]) * H, (s.to[2] - s.from[2]) * H]);
    const isTrunk = (s) => s !== undefined && s.depth === 0 && !s.stub;
    /** The way a cut faces, at the joint of a piece with the next to it. */
    const cutOf = (s, next) => {
        const own = wayOf(s);
        if (!isTrunk(s) || !isTrunk(next)) return own;
        const other = wayOf(next);
        return unit([own[0] + other[0], own[1] + other[1], own[2] + other[2]]);
    };
    /** Which way is out, at a corner of a ring that faces `dir`. */
    const outOf = (dir, a) => {
        const side = unit(cross(dir, Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
        const other = cross(dir, side);
        return [
            side[0] * Math.cos(a) + other[0] * Math.sin(a),
            side[1] * Math.cos(a) + other[1] * Math.sin(a),
            side[2] * Math.cos(a) + other[2] * Math.sin(a)
        ];
    };
    let v = 0;
    for (const [i, s] of kept.entries()) {
        const n = sidesOf(s);
        const bends = [bendAt(s.from[1], tree.fork, curve), bendAt(s.to[1], tree.fork, curve)];
        const from = [s.from[0] * H, s.from[1] * H, s.from[2] * H];
        const to = [s.to[0] * H, s.to[1] * H, s.to[2] * H];
        const cuts = [cutOf(s, kept[i - 1]), cutOf(s, kept[i + 1])];
        const base = v;
        const lay = lays[i];
        const ring = lay.open ? n : n + 1;
        for (let j = 0; j < ring; j++) {
            const a = ((j % n) / n) * Math.PI * 2;
            for (const [end, radius, taken, cut, up] of [[from, s.r0 * R, bends[0], cuts[0], lay.foot], [to, s.r1 * R, bends[1], cuts[1], lay.head]]) {
                const out = outOf(cut, a);
                position.set([end[0] + out[0] * radius, end[1] + out[1] * radius, end[2] + out[2] * radius], v * 3);
                normal.set(out, v * 3);
                bend[v] = taken;
                uv.set([acrossOf(j, n, lay), up], v * 2);
                v += 1;
            }
        }
        for (let j = 0; j < n; j++) {
            const a = base + j * 2;
            const b = a + 1;
            const c = base + ((j + 1) % ring) * 2;
            const d = c + 1;
            // Wound to face out: round the tube the way `other` follows
            // `side` (`outOf`), which is counter-clockwise seen from
            // outside with the tube's far end up.
            index.push(a, c, b, b, c, d);
        }
    }
    return { position, normal, uv, bend, index, triangles: index.length / 3 };
}

// ---- The wind in the branches -------------------------------------------------

const TURN = Math.PI * 2;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/**
 * How much of the wind a point of a tree takes, 0 to 1. `y` is its height
 * and `fork` the first fork's, both as shares of the tree's own height.
 * NOTHING AT THE FORK OR UNDER IT: the trunk is the rule's, and stands.
 * All of it at the top, and `curve` (over 1) keeps the heavy limbs near
 * the fork stiffer than the twigs.
 */
export function bendAt(y, fork, curve) {
    if (!(fork < 1)) return 0;
    return clamp01((y - fork) / (1 - fork)) ** curve;
}

/** The wind in the branches, about to blow: two slow turns, in radians,
 *  how far a treetop swings and how far it leans downwind, in meters. */
export function createSway() {
    return { a: 0, b: 0, swing: 0, lean: 0 };
}

/**
 * The wind in the branches, `dt` seconds on. `air` is the night's weather
 * this frame (`{ wind, gust }`, each 0 to 1) and `S` the config's
 * `woods.sway`. A gust counts for `gust` of itself on top of the wind.
 * The swing is `swing[0]` meters in no wind at all and `swing[1]` in the
 * hardest, the lean is `lean` meters in the hardest and next to nothing in
 * light air, and the trees swing faster as it blows harder (`rate`, in
 * turns a second). THE TURNS ARE ADDED UP, not worked out from the clock,
 * so a change of wind changes how fast they go and never where they are.
 * With `still` nothing moves, and nothing is leaning.
 */
export function stepSway(sway, air, dt, S, still = false) {
    const blow = still ? 0 : clamp01((air.wind || 0) + S.gust * (air.gust || 0));
    const rate = S.rate[0] + (S.rate[1] - S.rate[0]) * blow;
    const step = still ? 0 : Math.max(0, dt) * rate * TURN;
    sway.a = (sway.a + step) % TURN;
    sway.b = (sway.b + step * S.second) % TURN;
    sway.swing = still ? 0 : S.swing[0] + (S.swing[1] - S.swing[0]) * blow;
    sway.lean = still ? 0 : S.lean * blow * blow;
    return sway;
}

/** The dead leaves, about to turn: where they are in it, in radians, and how
 *  far they go, as a share of a leaf's own length. */
export function createFlutter() {
    return { turn: 0, most: 0 };
}

/**
 * The dead leaves, `dt` seconds on, in the same air as `stepSway` and by the
 * same `gust`. `F` is the config's `woods.foliage`. They go from `flutter[0]`
 * in no wind to `flutter[1]` in the hardest, and from `rate[0]` turns a
 * second to `rate[1]`. The turn is added up, as the trees' are.
 */
export function stepFlutter(flutter, air, dt, F, gust, still = false) {
    const blow = still ? 0 : clamp01((air.wind || 0) + gust * (air.gust || 0));
    const rate = F.rate[0] + (F.rate[1] - F.rate[0]) * blow;
    flutter.turn = (flutter.turn + (still ? 0 : Math.max(0, dt) * rate * TURN)) % TURN;
    flutter.most = still ? 0 : F.flutter[0] + (F.flutter[1] - F.flutter[0]) * blow;
    return flutter;
}

/** What the vertex shader is told: every tree's, and the shadow pass's. */
export const TREE_SWAY_PARS = [
    'attribute float nmBend;',
    'uniform vec2 nmSwayTurn;',
    'uniform vec2 nmSwayWind;',
    'uniform float nmSwaySwing;',
    'uniform float nmSwayLean;'
].join('\n');

/** The push the wind gives a corner that takes `nmBend` of it, in the world,
 *  for anything standing at `nmPlace`: one sum for the trees and the dead
 *  leaves, so a leaf is never parted from its twig. */
export const SWAY_PUSH = [
    '\tfloat nmA = nmSwayTurn.x + nmPlace;',
    '\tfloat nmB = nmSwayTurn.y + nmPlace * 1.7;',
    '\tvec2 nmAcross = vec2( - nmSwayWind.y, nmSwayWind.x );',
    '\tvec2 nmPush = nmSwayWind * ( nmSwayLean + nmSwaySwing * sin( nmA ) ) + nmAcross * ( nmSwaySwing * 0.45 * sin( nmB ) );',
    '\tnmPush += nmSwaySwing * 0.16 * nmBend * vec2( sin( 3.0 * nmA + 9.0 * nmBend ), cos( 4.0 * nmB + 7.0 * nmBend ) );',
    '\tnmPush *= nmBend;'
].join('\n');

/**
 * A TREE'S SWING, in the vertex shader, on its own corners before anything
 * is made of them, so the picture, the light and the shadow all have the
 * limb in the same place. The push is worked out in the world, where the
 * wind blows one way for every tree, and turned back into the tree's own
 * frame: each is one shape turned and scaled (`instanceMatrix`), upright,
 * so its x and z axes are square to each other and the turn back is two
 * dot products. WHERE IT STANDS IS ITS PHASE, so no two swing together.
 * Whole multiples of each turn only: a turn is kept under one whole turn,
 * and comes round without a jump.
 */
export const TREE_SWAY = [
    '#ifdef USE_INSTANCING',
    '\tfloat nmPlace = dot( instanceMatrix[ 3 ].xz, vec2( 0.31, 0.17 ) );',
    SWAY_PUSH,
    '\tvec3 nmAxisX = instanceMatrix[ 0 ].xyz;',
    '\tvec3 nmAxisZ = instanceMatrix[ 2 ].xyz;',
    '\ttransformed.x += ( nmPush.x * nmAxisX.x + nmPush.y * nmAxisX.z ) / dot( nmAxisX, nmAxisX );',
    '\ttransformed.z += ( nmPush.x * nmAxisZ.x + nmPush.y * nmAxisZ.z ) / dot( nmAxisZ, nmAxisZ );',
    '#endif'
].join('\n');

/** A dead leaf's: the same wind, each corner saying for itself where the tree
 *  it belongs to stands. */
export const LEAF_SWAY_PARS = [
    TREE_SWAY_PARS,
    'attribute vec2 nmRoot;',
    'attribute vec3 nmFlap;',
    'attribute float nmPhase;',
    'uniform vec2 nmFlutter;'
].join('\n');

/** A DEAD LEAF'S SWING: its limb's own push, with no turning back into a frame
 *  of its own, since these corners are already where they are in the woods, and
 *  then its own turning about the stalk (`nmFlap`, nothing at the stalk). Whole
 *  multiples of the turn, as ever. */
export const LEAF_SWAY = [
    '\tfloat nmPlace = dot( nmRoot, vec2( 0.31, 0.17 ) );',
    SWAY_PUSH,
    '\ttransformed.xz += nmPush;',
    '\ttransformed += nmFlap * nmFlutter.y * ( sin( nmFlutter.x + nmPhase ) + 0.5 * sin( 3.0 * nmFlutter.x + 2.0 * nmPhase + nmA ) );'
].join('\n');

/** The two lines of three's own shaders the swing is written after. */
export const SWAY_AFTER = Object.freeze({ pars: '#include <common>', corners: '#include <begin_vertex>' });

/**
 * Give a tree's shader its swing. `wind` is the uniforms, shared by every
 * tree's material and the shadow pass's, so one frame's wind is one wind.
 * Returns false, having changed nothing, if either line it is written
 * after is not there, which is what a three.js that reworded them would
 * look like, and a test holds that both are.
 */
export function swayTrees(shader, wind, pars = TREE_SWAY_PARS, sway = TREE_SWAY) {
    const text = shader && shader.vertexShader;
    if (typeof text !== 'string' || !text.includes(SWAY_AFTER.pars) || !text.includes(SWAY_AFTER.corners)) return false;
    shader.vertexShader = text
        .replace(SWAY_AFTER.pars, `${SWAY_AFTER.pars}\n${pars}`)
        .replace(SWAY_AFTER.corners, `${SWAY_AFTER.corners}\n${sway}`);
    Object.assign(shader.uniforms, {
        nmSwayTurn: wind.turn, nmSwayWind: wind.toward, nmSwaySwing: wind.swing, nmSwayLean: wind.lean
    });
    return true;
}

/** Give the dead leaves' shader theirs, and their turning. */
export function swayLeaves(shader, wind) {
    if (!swayTrees(shader, wind, LEAF_SWAY_PARS, LEAF_SWAY)) return false;
    shader.uniforms.nmFlutter = wind.flutter;
    return true;
}

/** A three.js geometry from `{ position, normal, index }`. */
function geometryOf(arrays) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(arrays.position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(arrays.normal, 3));
    if (arrays.color) geometry.setAttribute('color', new THREE.BufferAttribute(arrays.color, 3));
    if (arrays.uv) geometry.setAttribute('uv', new THREE.BufferAttribute(arrays.uv, 2));
    if (arrays.bend) geometry.setAttribute('nmBend', new THREE.BufferAttribute(arrays.bend, 1));
    if (arrays.root) geometry.setAttribute('nmRoot', new THREE.BufferAttribute(arrays.root, 2));
    if (arrays.flap) geometry.setAttribute('nmFlap', new THREE.BufferAttribute(arrays.flap, 3));
    if (arrays.phase) geometry.setAttribute('nmPhase', new THREE.BufferAttribute(arrays.phase, 1));
    if (arrays.index) geometry.setIndex(arrays.index);
    return geometry;
}

/** The side of the leaf litter's picture, in texels. */
export const LITTER_SIDE = 64;

/**
 * The leaf litter, as `LITTER_SIDE` squared RGBA bytes: fallen leaves in
 * the config's few browns, in small clumps. Made in code, so nothing is
 * downloaded, and the same every time for the same seed.
 */
export function litterPixels(G, seed) {
    const random = seeded(seed);
    const side = LITTER_SIDE;
    const data = new Uint8Array(side * side * 4);
    const tones = G.litter.map((hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255]);
    // A coarse grid of tones, each texel taking its own cell's or a
    // neighbor's, so leaves lie in clumps and not in a checkerboard.
    const cell = 4;
    const cells = side / cell;
    const grid = [];
    for (let i = 0; i < cells * cells; i++) grid.push(Math.floor(random() * tones.length));
    for (let y = 0; y < side; y++) {
        for (let x = 0; x < side; x++) {
            const cx = (Math.floor(x / cell) + (random() < 0.3 ? 1 : 0)) % cells;
            const cy = (Math.floor(y / cell) + (random() < 0.3 ? 1 : 0)) % cells;
            const tone = tones[grid[cy * cells + cx]];
            const shade = 0.82 + random() * 0.3;
            const o = (y * side + x) * 4;
            data[o] = Math.min(255, tone[0] * shade);
            data[o + 1] = Math.min(255, tone[1] * shade);
            data[o + 2] = Math.min(255, tone[2] * shade);
            data[o + 3] = 255;
        }
    }
    return data;
}

/** A matte material that takes the fog and does not band. */
function matte(color, extra = {}) {
    return new THREE.MeshLambertMaterial({ color, dithering: true, ...extra });
}

/**
 * The place in the scene. `woods` is woods.js `buildWoods`'s. Returns
 * `{ group, ground, trees, foliage, blow, sway, wind, triangles }`:
 * `blow(delta, air, still)` is the wind in the branches for one frame, `sway`
 * what came of it and `wind` what the shaders are told, `foliage` is the dead
 * leaves, fewer of them on a phone, and `triangles` is how many the trees come
 * to, for the budget.
 */
export function createWoodsView(scene, config, woods, { mobile = false } = {}) {
    const W = config.woods;
    const group = new THREE.Group();
    group.name = 'woods';

    // The ground.
    const G = W.ground;
    const litter = new THREE.DataTexture(litterPixels(G, W.seed + 7), LITTER_SIDE, LITTER_SIDE);
    litter.wrapS = THREE.RepeatWrapping;
    litter.wrapT = THREE.RepeatWrapping;
    litter.colorSpace = THREE.SRGBColorSpace;
    litter.magFilter = THREE.LinearFilter;
    litter.minFilter = THREE.LinearMipmapLinearFilter;
    litter.generateMipmaps = true;
    litter.needsUpdate = true;
    const floor = new THREE.CircleGeometry(G.radius, 48);
    floor.rotateX(-Math.PI / 2);
    // The picture is laid `repeat` times across the ground by the ground's
    // own coordinates, not by the texture's repeat, so anything that reads
    // the geometry (the preview) lays it the same way the page does.
    const laid = floor.attributes.uv;
    if (laid && laid.array) for (let i = 0; i < laid.array.length; i++) laid.array[i] *= G.repeat;
    const ground = new THREE.Mesh(floor, matte(0xffffff, { map: litter }));
    ground.name = 'ground';
    ground.receiveShadow = true;
    group.add(ground);

    // THE WIND, as the shaders are told it: plain numbers in plain
    // records, so what a frame set can be read back without three.js.
    const Y = W.sway;
    const toward = config.weather.wind.toward;
    const sway = createSway();
    const flutter = createFlutter();
    const wind = {
        turn: { value: [0, 0] },
        toward: { value: [Math.sin(toward), -Math.cos(toward)] },
        swing: { value: 0 },
        lean: { value: 0 },
        flutter: { value: [0, 0] }
    };

    // The trees: each variant once in full and once as a far trunk.
    const grain = barkPixels(W.grain, mobile ? W.grain.mobile : W.grain.texels);
    const rind = new THREE.DataTexture(grain, ...(mobile ? W.grain.mobile : W.grain.texels));
    rind.wrapS = THREE.RepeatWrapping;
    rind.wrapT = THREE.RepeatWrapping;
    rind.colorSpace = THREE.SRGBColorSpace;
    rind.magFilter = THREE.LinearFilter;
    rind.minFilter = THREE.LinearMipmapLinearFilter;
    rind.generateMipmaps = true;
    // (A trunk is mostly seen from its foot, looking up it.)
    rind.anisotropy = 4;
    rind.needsUpdate = true;
    const bark = matte(W.bark, { map: rind });
    bark.color.multiplyScalar(1 / meanOf(grain));
    bark.onBeforeCompile = (shader) => { swayTrees(shader, wind); };
    bark.customProgramCacheKey = () => 'nightmare-tree-sway';
    // THE SHADOW PASS SWINGS TOO: three's own depth material (as
    // WebGLShadowMap makes it), with the same lines.
    const shade = new THREE.MeshDepthMaterial();
    shade.onBeforeCompile = (shader) => { swayTrees(shader, wind); };
    shade.customProgramCacheKey = () => 'nightmare-tree-sway-shade';
    const trees = [];
    let triangles = 0;
    const turned = new THREE.Object3D();
    const bare = Array.from({ length: W.variants }, (_, variant) => treeOf(W.seed + 101 * (variant + 1), W.tree));
    for (let variant = 0; variant < W.variants; variant++) {
        const tree = bare[variant];
        for (const near of [true, false]) {
            const mine = woods.trunks.filter((t) => t.variant === variant && t.near === near);
            if (!mine.length) continue;
            const arrays = treeArrays(tree, W.tree, W.sides, near ? Infinity : 1, Y.curve, W.grain.tile);
            const mesh = new THREE.InstancedMesh(geometryOf(arrays), bark, mine.length);
            mesh.customDepthMaterial = shade;
            mesh.name = `trees-${variant}-${near ? 'near' : 'far'}`;
            mine.forEach((trunk, i) => {
                turned.position.set(trunk.x, 0, trunk.z);
                turned.rotation.set(0, trunk.turn, 0);
                const girth = trunk.radius / W.tree.reference.radius;
                turned.scale.set(girth, trunk.height / W.tree.reference.height, girth);
                turned.updateMatrix();
                mesh.setMatrixAt(i, turned.matrix);
            });
            mesh.instanceMatrix.needsUpdate = true;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            // A tree far from the origin is still this mesh, so it is
            // never culled as one thing.
            mesh.frustumCulled = false;
            mesh.userData.trunks = mine;
            trees.push(mesh);
            triangles += arrays.triangles * mine.length;
            group.add(mesh);
        }
    }

    // The leaves that have not come down (understory.js). They cast no shadow:
    // the only shadows in these woods are of what the rule says is in the way.
    const L = W.foliage;
    const dead = matte(0xffffff, { vertexColors: true, side: THREE.DoubleSide });
    dead.onBeforeCompile = (shader) => { swayLeaves(shader, wind); };
    dead.customProgramCacheKey = () => 'nightmare-foliage-sway';
    const foliage = new THREE.Mesh(geometryOf(leafArrays(config, woods, bare, (y, fork) => bendAt(y, fork, Y.curve), mobile ? L.mobile : L.count)), dead);
    foliage.name = 'foliage';
    foliage.receiveShadow = true;
    foliage.frustumCulled = false;
    group.add(foliage);

    /** The wind in the branches, one frame on (`stepSway`). */
    function blow(delta, air, still = false) {
        stepSway(sway, air, delta, Y, still);
        wind.turn.value[0] = sway.a;
        wind.turn.value[1] = sway.b;
        wind.swing.value = sway.swing;
        wind.lean.value = sway.lean;
        stepFlutter(flutter, air, delta, L, Y.gust, still);
        wind.flutter.value[0] = flutter.turn;
        wind.flutter.value[1] = flutter.most;
    }

    scene.add(group);
    return { group, ground, trees, foliage, blow, sway, wind, triangles };
}
