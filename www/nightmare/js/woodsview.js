// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * woodsview.js - the place, drawn: the ground, the trees, the tent's cloth
 * and the woodpile. (Everything else in the camp is campview.js's.)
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
 */

import { treeOf, seeded, pointAt } from './woods.min.js';
import { arraysOf, logShape } from './camp.min.js';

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
 */
export function treeArrays(tree, T, sides, limbs = Infinity) {
    const H = T.reference.height;
    const R = T.reference.radius;
    const kept = tree.segments.filter((s) => s.depth <= limbs);
    const sidesOf = (s) => (s.stub ? 3 : sides[Math.min(sides.length - 1, s.depth)]);
    let count = 0;
    for (const s of kept) count += sidesOf(s);
    const position = new Float32Array(count * 2 * 3);
    const normal = new Float32Array(count * 2 * 3);
    const index = [];
    let v = 0;
    for (const s of kept) {
        const n = sidesOf(s);
        const from = [s.from[0] * H, s.from[1] * H, s.from[2] * H];
        const to = [s.to[0] * H, s.to[1] * H, s.to[2] * H];
        const dir = unit([to[0] - from[0], to[1] - from[1], to[2] - from[2]]);
        const side = unit(cross(dir, Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
        const other = cross(dir, side);
        const base = v;
        for (let j = 0; j < n; j++) {
            const a = (j / n) * Math.PI * 2;
            const out = [
                side[0] * Math.cos(a) + other[0] * Math.sin(a),
                side[1] * Math.cos(a) + other[1] * Math.sin(a),
                side[2] * Math.cos(a) + other[2] * Math.sin(a)
            ];
            for (const [end, radius] of [[from, s.r0 * R], [to, s.r1 * R]]) {
                position.set([end[0] + out[0] * radius, end[1] + out[1] * radius, end[2] + out[2] * radius], v * 3);
                normal.set(out, v * 3);
                v += 1;
            }
        }
        for (let j = 0; j < n; j++) {
            const a = base + j * 2;
            const b = a + 1;
            const c = base + ((j + 1) % n) * 2;
            const d = c + 1;
            // Wound to face out: round the tube the way `other` follows
            // `side` about `dir`, which is counter-clockwise seen from
            // outside with the tube's far end up.
            index.push(a, c, b, b, c, d);
        }
    }
    return { position, normal, index, triangles: index.length / 3 };
}

/** A three.js geometry from `{ position, normal, index }`. */
function geometryOf(arrays) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(arrays.position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(arrays.normal, 3));
    if (arrays.color) geometry.setAttribute('color', new THREE.BufferAttribute(arrays.color, 3));
    if (arrays.uv) geometry.setAttribute('uv', new THREE.BufferAttribute(arrays.uv, 2));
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
 * `{ group, ground, trees, tent, woodpile, setLogs, logs, triangles }`:
 * `setLogs(n)` draws that many logs in the pile, `logs()` says how many
 * that is, and `triangles` is how many the trees come to, for the budget.
 */
export function createWoodsView(scene, config, woods) {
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

    // The trees: each variant once in full and once as a far trunk.
    const bark = matte(W.bark);
    const trees = [];
    let triangles = 0;
    const turned = new THREE.Object3D();
    for (let variant = 0; variant < W.variants; variant++) {
        const tree = treeOf(W.seed + 101 * (variant + 1), W.tree);
        for (const near of [true, false]) {
            const mine = woods.trunks.filter((t) => t.variant === variant && t.near === near);
            if (!mine.length) continue;
            const arrays = treeArrays(tree, W.tree, W.sides, near ? Infinity : 1);
            const mesh = new THREE.InstancedMesh(geometryOf(arrays), bark, mine.length);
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

    // The tent.
    const T = config.camp.tent;
    const cloth = tentArrays(woods.tent);
    const tentGeometry = geometryOf(cloth);
    for (const g of cloth.groups) tentGeometry.addGroup(g.start, g.count, g.material);
    const tent = new THREE.Mesh(tentGeometry, [
        matte(T.color, { side: THREE.DoubleSide }), matte(T.inside, { side: THREE.DoubleSide })
    ]);
    tent.name = 'tent';
    tent.castShadow = true;
    tent.receiveShadow = true;
    group.add(tent);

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
    group.add(woodpile);

    /** Draw this many logs in the pile. */
    let drawn = P.logs;
    function setLogs(n) {
        drawn = Math.max(0, Math.min(P.logs, Math.round(n)));
        woodpile.count = drawn;
    }

    scene.add(group);
    return { group, ground, trees, tent, woodpile, setLogs, logs: () => drawn, triangles };
}
