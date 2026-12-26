// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * woodsview.js - the place, drawn: the ground, the trees, the deep woods
 * behind them, the tent's cloth and the woodpile. (Everything else in the
 * camp is campview.js's.)
 *
 * EVERYTHING HERE IS DRAWN FROM woods.js's RECORDS, the same ones the rule
 * of light tests its sightlines against, so a trunk that is seen is a trunk
 * that shelters and the two can never part.
 *
 * THE SEAT NEVER MOVES, so what is near is always near. A near trunk is a
 * whole bare tree and a far one is its trunk and first fork, decided once
 * (woods.js marks each), with no level of detail to switch while playing.
 *
 * A FEW SHAPES, DRAWN MANY TIMES. There are `woods.variants` bare trees,
 * each built once at one reference size, and every trunk in the woods is
 * one of them turned and scaled: taller by its own height, thicker by its
 * own girth. Two draws a variant, whatever the number of trees.
 *
 * WHAT IS BUILT AS PLAIN ARRAYS IS EXPORTED AS PLAIN ARRAYS (`treeArrays`,
 * `tentArrays`), so the preview script and the tests measure the same
 * triangles the page draws, without reading anything back out of three.js.
 *
 * Every lit material is matte, takes the night's fade, and sets three's
 * `dithering`, so the dark gradients do not band (PLANNING 4.6).
 *
 * THE WIND IS IN THE BRANCHES (Steve, 2026-12-20: "Would it be possible to
 * have some of the tree branches and background forest canopy sway in the
 * wind?"). Nothing in these woods moved but the fire, the leaves on the
 * ground and whatever was coming. Now every tree swings above its first
 * fork, a little in still air and a good deal in a gust, and it is THE
 * NIGHT'S OWN WIND that does it (`stepSway`): the same number that lays
 * the flames over and lifts the leaves, blowing the same way.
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
 * THE DEEP WOODS SWAY IN THE PICTURE. They are a painting on a wall, so
 * there is nothing to bend: the picture is read a little to one side,
 * more the higher up it is, and not the same all the way round
 * (`DEEP_SWAY`). It goes round a whole number of times, so the wall still
 * has no seam.
 *
 * A VISITOR WHO ASKS FOR LESS MOTION HAS STILL WOODS, as they have a
 * steady hand and no leaves in the air.
 *
 * AND WHAT GROWS UNDER THE TREES, AND WHAT HAS NOT FALLEN OFF THEM
 * (understory.js, 2026-12-22): the bushes out by the deep woods and the dead
 * leaves on the near trees, one draw each. They are not instances, so each
 * corner says where its bush or its tree stands (`nmRoot`) and takes the very
 * same push as the limb it is on (`SWAY_PUSH`). A leaf turns about its stalk
 * as well (`stepFlutter`).
 */

import { treeOf, seeded, pointAt } from './woods.min.js';
import { arraysOf, logShape } from './camp.min.js';
import { barkPixels, meanOf, layOf, acrossOf } from './bark.min.js';
import { shrubSpots, shrubPixels, shrubArrays, leafArrays, KINDS } from './understory.min.js';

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
 *  for anything standing at `nmPlace`: one sum for the trees, the bushes and
 *  the dead leaves, so a leaf is never parted from its twig. */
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

/** A bush's, and a dead leaf's: the same wind, each corner saying for itself
 *  where the thing it belongs to stands. */
export const SHRUB_SWAY_PARS = [TREE_SWAY_PARS, 'attribute vec2 nmRoot;'].join('\n');
export const LEAF_SWAY_PARS = [
    SHRUB_SWAY_PARS,
    'attribute vec3 nmFlap;',
    'attribute float nmPhase;',
    'uniform vec2 nmFlutter;'
].join('\n');

/** A BUSH'S SWING: a tree's own push, and no turning back into a frame of
 *  its own, since these corners are already where they are in the woods. */
export const SHRUB_SWAY = [
    '\tfloat nmPlace = dot( nmRoot, vec2( 0.31, 0.17 ) );',
    SWAY_PUSH,
    '\ttransformed.xz += nmPush;'
].join('\n');

/** A DEAD LEAF'S: its limb's push, and then its own turning about the stalk
 *  (`nmFlap`, nothing at the stalk). Whole multiples of the turn, as ever. */
export const LEAF_SWAY = [
    SHRUB_SWAY,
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

/** Give the bushes' shader theirs. */
export function swayShrubs(shader, wind) {
    return swayTrees(shader, wind, SHRUB_SWAY_PARS, SHRUB_SWAY);
}

/** Give the dead leaves' shader theirs, and their turning. */
export function swayLeaves(shader, wind) {
    if (!swayTrees(shader, wind, LEAF_SWAY_PARS, LEAF_SWAY)) return false;
    shader.uniforms.nmFlutter = wind.flutter;
    return true;
}

/** three's own lines that read the picture off a painted thing, which the
 *  deep woods' swaying ones are put in place of. */
export const DEEP_MAP = '#include <map_fragment>';
export const DEEP_READS = 'vec4 sampledDiffuseColor = texture2D( map, vMapUv );';

export const DEEP_SWAY_PARS = [
    'uniform vec2 nmSwayTurn;',
    'uniform vec4 nmDeep;',
    'uniform vec2 nmDeepPush;'
].join('\n');

/**
 * THE DEEP WOODS' SWAY, in the fragment shader: the picture read a little
 * to one side. `nmDeep` is where up the wall it begins, how many times the
 * wall goes round the picture in radians (so a place on it is a bearing),
 * and the bearing the wind blows toward. `nmDeepPush` is the swing and the
 * lean, as shares of the picture's width. (Read to the LEFT of a place, the
 * picture there is seen to have moved to the right.) THE LEAN IS BY WHERE ON THE WALL
 * IT IS: downwind the trees lean away and are seen to lean neither way,
 * and across the wind they lean all of it. The swing's two waves go round
 * the picture 7 and 17 whole times, so there is no seam.
 */
export const DEEP_SWAY = [
    '#ifdef USE_MAP',
    '\tfloat nmHigh = smoothstep( nmDeep.x, 1.0, vMapUv.y );',
    '\tfloat nmSide = nmDeepPush.y * sin( nmDeep.z - vMapUv.x * nmDeep.y );',
    '\tnmSide += nmDeepPush.x * ( sin( nmSwayTurn.x + vMapUv.x * 43.9822972 ) + 0.45 * sin( nmSwayTurn.y + vMapUv.x * 106.8141502 ) );',
    '\tvec4 sampledDiffuseColor = texture2D( map, vec2( vMapUv.x - nmSide * nmHigh * nmHigh, vMapUv.y ) );',
    '\tdiffuseColor *= sampledDiffuseColor;',
    '#endif'
].join('\n');

/** Give the deep woods' shader its sway. Returns false, having changed
 *  nothing, if three's line is not there to be replaced. */
export function swayDeep(shader, wind) {
    const text = shader && shader.fragmentShader;
    if (typeof text !== 'string' || !text.includes(SWAY_AFTER.pars) || !text.includes(DEEP_MAP)) return false;
    shader.fragmentShader = text
        .replace(SWAY_AFTER.pars, `${SWAY_AFTER.pars}\n${DEEP_SWAY_PARS}`)
        .replace(DEEP_MAP, DEEP_SWAY);
    Object.assign(shader.uniforms, { nmSwayTurn: wind.turn, nmDeep: wind.deep, nmDeepPush: wind.deepPush });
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

/**
 * The tent's cloth and its dark doorway, as `{ position, normal, groups }`
 * with no index: every face flat. `tent` is woods.js `tentOf`'s. The
 * doorway faces the seat. `groups` is `[{ start, count, material }]`, the
 * cloth first and the doorway second.
 */
export function tentArrays(tent) {
    const at = (along, across, y) => [
        tent.x + tent.along.x * along + tent.across.x * across, y,
        tent.z + tent.along.z * along + tent.across.z * across
    ];
    const L = tent.halfLength;
    const W = tent.halfWidth;
    const frontLeft = at(-L, W, 0);
    const frontRight = at(-L, -W, 0);
    const backLeft = at(L, W, 0);
    const backRight = at(L, -W, 0);
    const frontTop = at(-L, 0, tent.ridge);
    const backTop = at(L, 0, tent.ridge);
    const middle = [tent.x, tent.ridge / 3, tent.z];
    const triangles = [];
    const face = (a, b, c) => {
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        const n = unit(cross(u, w));
        const away = [(a[0] + b[0] + c[0]) / 3 - middle[0], (a[1] + b[1] + c[1]) / 3 - middle[1], (a[2] + b[2] + c[2]) / 3 - middle[2]];
        const out = n[0] * away[0] + n[1] * away[1] + n[2] * away[2] >= 0;
        triangles.push({ corners: out ? [a, b, c] : [a, c, b], normal: out ? n : [-n[0], -n[1], -n[2]] });
    };
    // The cloth: two slopes, the back and the front.
    face(frontLeft, backLeft, backTop);
    face(frontLeft, backTop, frontTop);
    face(frontRight, frontTop, backTop);
    face(frontRight, backTop, backRight);
    face(backLeft, backRight, backTop);
    face(frontLeft, frontRight, frontTop);
    const cloth = triangles.length;
    // The doorway: a smaller opening in the front, a hand proud of it so
    // the two never fight for the same depth.
    const door = (across, y) => at(-L - 0.03, across * W, y * tent.ridge);
    face(door(0.42, 0), door(-0.42, 0), door(0, 0.72));
    const position = new Float32Array(triangles.length * 9);
    const normal = new Float32Array(triangles.length * 9);
    triangles.forEach((triangle, t) => {
        triangle.corners.forEach((corner, k) => {
            position.set(corner, t * 9 + k * 3);
            normal.set(triangle.normal, t * 9 + k * 3);
        });
    });
    return {
        position, normal,
        groups: [{ start: 0, count: cloth * 3, material: 0 }, { start: cloth * 3, count: (triangles.length - cloth) * 3, material: 1 }]
    };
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

/**
 * THE DEEP WOODS, PAINTED (config `woods.deep`, Steve 2026-12-19: "fill in
 * the distant background with a thick canopy/forest"): `texels[0]` by
 * `texels[1]` RGBA bytes, its first row the ground. Bare trees in the bark's
 * own color, hundreds of them one behind another: the far ones smaller and
 * darker and painted first, so the near ones stand in front of them. Solid
 * low down, where trunk is behind trunk, and lace at the top, where it is
 * limbs against the sky. Where nothing is painted the alpha is 0.
 *
 * IT GOES ROUND: a tree that leaves one side comes in at the other, so the
 * picture has no seam where it meets itself. Made in code, so nothing is
 * downloaded, and the same every time for the same seed.
 */
export function deepWoodsPixels(D, bark) {
    const [wide, tall] = D.texels;
    const data = new Uint8Array(wide * tall * 4);
    // A texel in meters, side to side and bottom to top.
    const across = (2 * Math.PI * D.radius / D.repeat) / wide;
    const up = D.height / tall;
    const rgb = [(bark >> 16) & 255, (bark >> 8) & 255, bark & 255];
    const put = (x, y, tone) => {
        if (y < 0 || y >= tall) return;
        const o = (y * wide + (((x % wide) + wide) % wide)) * 4;
        data[o] = rgb[0] * tone;
        data[o + 1] = rgb[1] * tone;
        data[o + 2] = rgb[2] * tone;
        data[o + 3] = 255;
    };
    const between = ([least, most], k) => least + (most - least) * k;

    // The undergrowth: a ragged band along the ground, darkest of all, so
    // no sky is seen under the trees.
    const random = seeded(D.seed);
    let brush = between(D.brush, random());
    for (let x = 0; x < wide; x++) {
        brush = Math.max(D.brush[0], Math.min(D.brush[1], brush + (random() - 0.5) * 0.5));
        // (Coming back to where it began, so the band has no step in it.)
        const home = x > wide - 64 ? (x - (wide - 64)) / 64 : 0;
        const top = (brush * (1 - home) + D.brush[0] * home + (x < 64 ? (D.brush[0] - brush) * (1 - x / 64) : 0)) / up;
        // Ragged: a bush here and there stands above the rest.
        const bush = top + (random() < 0.3 ? random() * random() * 1.8 / up : 0);
        for (let y = 0; y <= bush; y++) put(x, y, D.tone[0] * (0.85 + random() * 0.3));
    }

    // The trees, the farthest first.
    const trees = [];
    for (let i = 0; i < D.trees; i++) {
        // More of them far than near: a wood is deeper than it is wide.
        const depth = random() ** D.far;
        trees.push({ x: random() * wide * across, depth, tall: between(D.tall, random()), girth: between(D.girth, random()), seed: Math.floor(random() * 1e9) });
    }
    trees.sort((a, b) => a.depth - b.depth);
    for (const tree of trees) {
        const own = seeded(tree.seed);
        const size = between(D.scale, tree.depth);
        const tone = between(D.tone, tree.depth);
        /** A limb from (x, y), in meters, leaning `lean` off straight up. */
        const limb = (x, y, lean, reach, girth, forks) => {
            // No limb is cut off by the top of the picture: it stops short
            // of it, so the wall has no edge to it.
            const length = Math.min(reach, (D.height - D.clear - y) / Math.max(0.2, Math.cos(lean)));
            if (length <= 0) return;
            const dx = Math.sin(lean) * length;
            const dy = Math.cos(lean) * length;
            const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx) / across, Math.abs(dy) / up)));
            for (let i = 0; i <= steps; i++) {
                const k = i / steps;
                const half = Math.max(0.5, girth * (1 - (1 - D.taper) * k) / across / 2);
                const middle = (x + dx * k) / across;
                const from = Math.round(middle - half);
                const to = Math.max(from, Math.round(middle + half) - 1);
                const shade = tone * (0.9 + own() * 0.14);
                for (let c = from; c <= to; c++) put(c, Math.round((y + dy * k) / up), shade);
            }
            const thinner = girth * D.taper;
            if (forks <= 0 || thinner < D.twig) return;
            const count = 2 + (own() < D.third ? 1 : 0);
            for (let j = 0; j < count; j++) {
                // To one side and the other, and a third up the middle.
                const side = j === 0 ? -1 : j === 1 ? 1 : (own() - 0.5);
                limb(x + dx, y + dy, lean * 0.5 + side * between(D.spread, own()), length * between(D.length, own()), thinner * (0.8 + own() * 0.2), forks - 1);
            }
        };
        const height = tree.tall * size;
        limb(tree.x, 0, (own() * 2 - 1) * D.lean, height * between(D.trunk, own()), tree.girth * size, D.forks);
    }
    return data;
}

/**
 * The wall the deep woods are painted on, as `{ position, normal, uv,
 * index, triangles }`: `sides` flat pieces round the seat, `radius` out,
 * from the ground to `height`, EVERY ONE FACING IN. The picture goes round
 * `repeat` times, by the wall's own coordinates and not by the texture's
 * repeat, so anything that reads the geometry (the preview) lays it the
 * way the page does.
 */
export function deepWoodsArrays(D) {
    const position = new Float32Array((D.sides + 1) * 2 * 3);
    const normal = new Float32Array((D.sides + 1) * 2 * 3);
    const uv = new Float32Array((D.sides + 1) * 2 * 2);
    const index = [];
    for (let i = 0; i <= D.sides; i++) {
        const a = (i / D.sides) * Math.PI * 2;
        const x = Math.sin(a);
        const z = -Math.cos(a);
        for (const [k, y] of [[0, 0], [1, D.height]]) {
            const v = i * 2 + k;
            position.set([x * D.radius, y, z * D.radius], v * 3);
            normal.set([-x, 0, -z], v * 3);
            uv.set([(i / D.sides) * D.repeat, k], v * 2);
        }
        if (i < D.sides) {
            const low = i * 2;
            // Wound to face the seat.
            index.push(low, low + 2, low + 1, low + 1, low + 2, low + 3);
        }
    }
    return { position, normal, uv, index, triangles: index.length / 3 };
}

/** One log, lying along its own y axis, as a geometry: the pile's, and the
 *  one in the hand (handview.js). Its bark and its sawn ends are colors in
 *  its corners (camp.js), so whatever draws it draws it white. */
export function logGeometry(config) {
    return geometryOf(arraysOf(logShape(config.camp.woodpile)));
}

/** A matte material that takes the night's fade and does not band. */
function matte(color, extra = {}) {
    return new THREE.MeshLambertMaterial({ color, dithering: true, ...extra });
}

/**
 * The place in the scene. `woods` is woods.js `buildWoods`'s. Returns
 * `{ group, ground, trees, deep, tent, woodpile, setLogs, logs, blow, sway,
 * wind, triangles }`: `deep` is the wall of woods past the last trunk,
 * `setLogs(n)` draws that many logs in the pile, `logs()` says how many
 * that is, `blow(delta, air, { still })` is the wind in the branches for
 * one frame, `sway` what came of it and `wind` what the shaders are told,
 * and `triangles` is how many the trees come to, for the budget. `shrubs`
 * and `foliage` are the bushes and the dead leaves, fewer of each on a
 * phone, or null where the config's `scenery` leaves them out.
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
    const round = TURN * W.deep.radius / W.deep.repeat;
    const sway = createSway();
    const flutter = createFlutter();
    const wind = {
        turn: { value: [0, 0] },
        toward: { value: [Math.sin(toward), -Math.cos(toward)] },
        swing: { value: 0 },
        lean: { value: 0 },
        flutter: { value: [0, 0] },
        deep: { value: [Y.deep.from, TURN / W.deep.repeat, toward, 0] },
        deepPush: { value: [0, 0] }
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

    // The deep woods: a wall of them past the last trunk, all the way
    // round. Drawn with the trees, so where it is painted it hides the
    // stars and the sky, and where it is not they are seen through it.
    const D = W.deep;
    const painted = new THREE.DataTexture(deepWoodsPixels(D, W.bark), D.texels[0], D.texels[1]);
    painted.wrapS = THREE.RepeatWrapping;
    painted.colorSpace = THREE.SRGBColorSpace;
    painted.magFilter = THREE.LinearFilter;
    painted.minFilter = THREE.LinearMipmapLinearFilter;
    painted.generateMipmaps = true;
    painted.needsUpdate = true;
    const wall = matte(0xffffff, { map: painted, alphaTest: D.cutout });
    wall.onBeforeCompile = (shader) => { swayDeep(shader, wind); };
    wall.customProgramCacheKey = () => 'nightmare-deep-sway';
    const deep = new THREE.Mesh(geometryOf(deepWoodsArrays(D)), wall);
    deep.name = 'deep-woods';
    deep.frustumCulled = false;
    // (In the walk's fog there is nothing out there to see.)
    if (config.scenery.deep !== false) group.add(deep);

    // The bushes in front of it, and the leaves that have not come down
    // (understory.js). Neither casts a shadow: the only shadows in these
    // woods are of what the rule says is in the way.
    const loose = (arrays, material, name, swayed) => {
        material.onBeforeCompile = (shader) => { swayed(shader, wind); };
        material.customProgramCacheKey = () => `nightmare-${name}-sway`;
        const mesh = new THREE.Mesh(geometryOf(arrays), material);
        mesh.name = name;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        group.add(mesh);
        return mesh;
    };
    let shrubs = null;
    if (config.scenery.shrubs) {
        const U = W.shrubs;
        const drawn = new THREE.DataTexture(shrubPixels(U), U.texels * KINDS.length, U.texels);
        drawn.colorSpace = THREE.SRGBColorSpace;
        drawn.magFilter = THREE.LinearFilter;
        drawn.minFilter = THREE.LinearMipmapLinearFilter;
        drawn.generateMipmaps = true;
        drawn.needsUpdate = true;
        shrubs = loose(shrubArrays(shrubSpots(U, woods, mobile ? U.mobile : U.count), U),
            matte(0xffffff, { map: drawn, alphaTest: U.cutout, vertexColors: true }), 'shrubs', swayShrubs);
    }
    let foliage = null;
    if (config.scenery.leaves) {
        const L = W.foliage;
        foliage = loose(leafArrays(config, woods, bare, (y, fork) => bendAt(y, fork, Y.curve), mobile ? L.mobile : L.count),
            matte(0xffffff, { vertexColors: true, side: THREE.DoubleSide }), 'foliage', swayLeaves);
    }

    // The tent, where there is one.
    let tent = null;
    if (woods.tent) {
        const T = config.camp.tent;
        const cloth = tentArrays(woods.tent);
        const tentGeometry = geometryOf(cloth);
        for (const g of cloth.groups) tentGeometry.addGroup(g.start, g.count, g.material);
        tent = new THREE.Mesh(tentGeometry, [
            matte(T.color, { side: THREE.DoubleSide }), matte(T.inside, { side: THREE.DoubleSide })
        ]);
        tent.name = 'tent';
        tent.castShadow = true;
        tent.receiveShadow = true;
        group.add(tent);
    }

    // The woodpile: the logs left, each one drawn, lying in rows.
    const P = config.camp.woodpile;
    const pileAt = pointAt(P.bearing, P.range);
    const woodpile = new THREE.InstancedMesh(logGeometry(config), matte(0xffffff, { vertexColors: true }), P.logs);
    // Stacked by hand: no log quite straight, and none turned the same way.
    const stacked = seeded(P.seed + 1);
    woodpile.name = 'woodpile';
    let row = 0;
    let inRow = 0;
    let rowLength = P.row;
    for (let i = 0; i < P.logs; i++) {
        turned.position.set(
            pileAt.x + (inRow - (rowLength - 1) / 2) * P.radius * 2.05,
            P.radius + row * P.radius * 1.78,
            pileAt.z
        );
        // Lying along the line of sight from the seat, ends toward it.
        // Each rolled its own way about its own length, and a little askew.
        turned.rotation.set(Math.PI / 2, (stacked() - 0.5) * 0.07, stacked() * Math.PI * 2, 'YZX');
        turned.scale.set(1, 0.93 + stacked() * 0.12, 1);
        turned.updateMatrix();
        woodpile.setMatrixAt(i, turned.matrix);
        inRow += 1;
        if (inRow >= rowLength) {
            row += 1;
            inRow = 0;
            rowLength = Math.max(1, rowLength - 1);
        }
    }
    woodpile.instanceMatrix.needsUpdate = true;
    woodpile.castShadow = true;
    woodpile.receiveShadow = true;
    woodpile.frustumCulled = false;
    // (In the cabin the wood is by the fire, cabinshape.js.)
    if (!config.camp.cabin) group.add(woodpile);

    /** Draw this many logs in the pile. */
    let drawn = P.logs;
    function setLogs(n) {
        drawn = Math.max(0, Math.min(P.logs, Math.round(n)));
        woodpile.count = drawn;
    }

    /** The wind in the branches, one frame on (`stepSway`). */
    function blow(delta, air, { still = false } = {}) {
        stepSway(sway, air || {}, delta, Y, still);
        wind.turn.value[0] = sway.a;
        wind.turn.value[1] = sway.b;
        wind.swing.value = sway.swing;
        wind.lean.value = sway.lean;
        stepFlutter(flutter, air || {}, delta, W.foliage, Y.gust, still);
        wind.flutter.value[0] = flutter.turn;
        wind.flutter.value[1] = flutter.most;
        // The picture's are shares of its width, and a little more of
        // each: the deep woods are far off, and it is all tops out there.
        wind.deepPush.value[0] = sway.swing * Y.deep.gain / round;
        wind.deepPush.value[1] = sway.lean * Y.deep.gain / round;
        return sway;
    }

    scene.add(group);
    return { group, ground, trees, deep, shrubs, foliage, tent, woodpile, setLogs, logs: () => drawn, blow, sway, wind, triangles };
}
