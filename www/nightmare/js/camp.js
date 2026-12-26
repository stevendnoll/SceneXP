// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * camp.js - the things in the camp, as flat cut shapes (TASKS N8): the ring
 * of stones, the logs in the fire and its ash, the log the visitor sits on,
 * the kettle and the mug, the pack, and what is on the front of the tent.
 *
 * PURE. No three.js: every shape here is three plain lists (`position`,
 * `normal`, `color`, three numbers a corner), so its size, its place and
 * which way it faces are tested without a browser, and the preview script
 * draws the same triangles the page does.
 *
 * ONE MESH FOR ALL OF IT. The color is in the corners, so things of many
 * colors are one set of triangles and one draw (campview.js), where the
 * stones and the logs alone used to be twelve.
 *
 * CUT LIKE THE FIGURES. Every face is flat and has its own normal, every
 * shape is a stack of rings (`stack`), and no two stones are alike. The
 * camp is made by the same hand as everything else here.
 *
 * IT IS ALL LOW. Nothing but the tent is as high as the flashlight is held
 * (tests/nightmare-camp), so nothing in the camp can stand between the beam
 * and a figure, and the rule of light need not ask about any of it.
 *
 * Units are meters, the seat is the origin and the fire is down -z, as
 * everywhere (woods.js).
 */

import { seeded, pointAt } from './woods.min.js';
import { toLinear } from './light.min.js';

/** A color as it is written (0xrrggbb), as the linear shares a vertex
 *  color is given in. */
export function rgbOf(hex) {
    return [toLinear((hex >> 16) & 255), toLinear((hex >> 8) & 255), toLinear(hex & 255)];
}

const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const times = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => {
    const length = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / length, a[1] / length, a[2] / length];
};
const meanOf = (points) => {
    const sum = [0, 0, 0];
    for (const p of points) for (let k = 0; k < 3; k++) sum[k] += p[k] / points.length;
    return sum;
};

/** An empty shape. */
export function shape() {
    return { position: [], normal: [], color: [] };
}

/** How many triangles a shape comes to. */
export const trianglesIn = (out) => out.position.length / 9;

/** One flat triangle. `color` is linear shares, or a function of the
 *  face's middle and its normal. */
function flat(out, a, b, c, normal, color) {
    const shade = typeof color === 'function' ? color(meanOf([a, b, c]), normal) : color;
    for (const corner of [a, b, c]) {
        out.position.push(corner[0], corner[1], corner[2]);
        out.normal.push(normal[0], normal[1], normal[2]);
        out.color.push(shade[0], shade[1], shade[2]);
    }
}

/** One flat triangle, wound so that it faces away from `inside`. One with
 *  no area (a ring drawn to a point) is left out. */
export function face(out, a, b, c, inside, color) {
    const n = cross(minus(b, a), minus(c, a));
    if (Math.hypot(n[0], n[1], n[2]) < 1e-9) return;
    const normal = unit(n);
    if (dot(normal, minus(meanOf([a, b, c]), inside)) >= 0) flat(out, a, b, c, normal, color);
    else flat(out, a, c, b, times(normal, -1), color);
}

/** A thin thing seen from both its sides (a flap of cloth). */
export function sheet(out, a, b, c, color) {
    const normal = unit(cross(minus(b, a), minus(c, a)));
    flat(out, a, b, c, normal, color);
    flat(out, a, c, b, times(normal, -1), color);
}

/** The end of a stack: the ring filled in. With `heart` the middle of it
 *  is that color, as the end of a sawn log is. */
function cap(out, ring, inside, color, heart = null) {
    const middle = meanOf(ring);
    const inner = ring.map((p) => mix(middle, p, 0.5));
    ring.forEach((p, i) => {
        const j = (i + 1) % ring.length;
        if (heart) {
            face(out, p, ring[j], inner[j], inside, color);
            face(out, p, inner[j], inner[i], inside, color);
            face(out, middle, inner[i], inner[j], inside, heart);
        } else {
            face(out, middle, p, ring[j], inside, color);
        }
    });
}

/**
 * A stack of rings, each a list of corners going round the same way, the
 * same number in each: what every solid thing here is. Its ends are filled
 * in unless `open`, in `end` with `heart` at their middle if it is given.
 */
export function stack(out, rings, color, { end = color, heart = null, open = false } = {}) {
    for (let level = 0; level + 1 < rings.length; level++) {
        const low = rings[level];
        const high = rings[level + 1];
        const inside = meanOf([...low, ...high]);
        for (let i = 0; i < low.length; i++) {
            const j = (i + 1) % low.length;
            face(out, low[i], low[j], high[j], inside, color);
            face(out, low[i], high[j], high[i], inside, color);
        }
    }
    if (open) return;
    const last = rings.length - 1;
    cap(out, rings[0], meanOf([...rings[0], ...rings[1]]), end, heart);
    cap(out, rings[last], meanOf([...rings[last], ...rings[last - 1]]), end, heart);
}

/** A level ring: `sides` corners round (x, y, z), `wide` by `deep` across,
 *  each moved about by up to `rough` of itself. */
export function level(x, y, z, wide, deep, sides, { turn = 0, rough = 0, random = null } = {}) {
    const ring = [];
    for (let i = 0; i < sides; i++) {
        const a = turn + (i / sides) * Math.PI * 2;
        const k = random ? 1 + (random() * 2 - 1) * rough : 1;
        ring.push([x + Math.cos(a) * wide / 2 * k, y, z + Math.sin(a) * deep / 2 * k]);
    }
    return ring;
}

/** A pole, a rope or a limb: `path` is its middle line, `[x, y, z]` points,
 *  and `radius` one number or one for each of them. */
export function tube(out, path, radius, sides, color, ends = {}) {
    const rings = [];
    let side = null;
    path.forEach((at, i) => {
        const before = path[Math.max(0, i - 1)];
        const after = path[Math.min(path.length - 1, i + 1)];
        const along = unit(minus(after, before));
        // The same side of the pole all the way along, so it never twists.
        const guess = side || (Math.abs(along[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]);
        side = unit(minus(guess, times(along, dot(guess, along))));
        const other = cross(along, side);
        const r = Array.isArray(radius) ? radius[i] : radius;
        const ring = [];
        for (let j = 0; j < sides; j++) {
            const a = (j / sides) * Math.PI * 2;
            const c = Math.cos(a) * r;
            const s = Math.sin(a) * r;
            ring.push([at[0] + side[0] * c + other[0] * s, at[1] + side[1] * c + other[1] * s, at[2] + side[2] * c + other[2] * s]);
        }
        rings.push(ring);
    });
    stack(out, rings, color, ends);
}

/** Put a shape made at the origin where it stands: leaned back by `lean`,
 *  turned by `turn` about the upright (so what faced +z faces that way),
 *  and moved. Added to `out`. */
export function stand(out, made, { x = 0, y = 0, z = 0, turn = 0, lean = 0 }) {
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const cl = Math.cos(lean);
    const sl = Math.sin(lean);
    const put = (p) => {
        const py = p[1] * cl + p[2] * sl;
        const pz = -p[1] * sl + p[2] * cl;
        return [p[0] * c + pz * s, py, -p[0] * s + pz * c];
    };
    for (let i = 0; i < made.position.length; i += 3) {
        const p = put(made.position.slice(i, i + 3));
        const n = put(made.normal.slice(i, i + 3));
        out.position.push(p[0] + x, p[1] + y, p[2] + z);
        out.normal.push(n[0], n[1], n[2]);
    }
    for (const value of made.color) out.color.push(value);
    return out;
}

/** Faces that are each a little lighter or darker than the last, as bark,
 *  stone and old cloth are. */
export function worn(color, share, random) {
    return () => times(color, 1 + (random() * 2 - 1) * share);
}

// ---- The fire ---------------------------------------------------------------------

/**
 * A stone: four rings, widest low down, every corner its own. `wide`,
 * `tall` and `deep` are about how big it is. It stands on the ground at
 * the origin.
 */
function stone(out, { wide, tall, deep }, color, random) {
    const ring = (y, k) => level(0, y * tall, 0, wide * k, deep * k, 7, { rough: 0.16, random })
        .map((p) => [p[0], p[1] <= 0 ? 0 : p[1] * (1 + (random() * 2 - 1) * 0.1), p[2]]);
    stack(out, [ring(0, 0.94), ring(0.32, 1.06), ring(0.74, 0.86), ring(1, 0.42)], color);
}

/**
 * The fire without its flames, about the fire's own middle on the ground:
 * the ring of stones, black with soot on the side that faces the flames,
 * the bed of ash inside them, and the logs, charred where they meet.
 * `F` is the config's `fire`.
 */
export function hearthShape(F) {
    const out = shape();
    const R = F.stones;
    const random = seeded(R.seed);
    const soot = rgbOf(R.soot);
    for (let i = 0; i < R.count; i++) {
        const a = (i / R.count) * Math.PI * 2;
        const size = R.size * (0.8 + ((i * 7) % 5) * 0.09);
        const gray = times(rgbOf(R.color), 0.82 + random() * 0.42);
        const made = shape();
        stone(made, { wide: size * 1.15, tall: size * 0.82, deep: size * 1.35 }, gray, random);
        const at = { x: Math.cos(a) * R.ring, z: Math.sin(a) * R.ring };
        const from = out.position.length;
        stand(out, made, { ...at, turn: -a + ((i * 3) % 4) * 0.2 });
        // The soot: how squarely each face looks at the fire.
        for (let k = from; k < out.position.length; k += 3) {
            const inward = -(out.normal[k] * Math.cos(a) + out.normal[k + 2] * Math.sin(a));
            const black = mix([out.color[k], out.color[k + 1], out.color[k + 2]], soot, Math.max(0, Math.min(0.85, inward)));
            out.color.splice(k, 3, ...black);
        }
    }

    // The ash: pale at its middle and dark at its rim, which the stones
    // stand on.
    const rim = level(0, R.ash.height * 0.5, 0, R.ring * 2, R.ring * 2, 14, { rough: 0.05, random });
    const pale = rgbOf(R.ash.pale);
    const dark = rgbOf(R.ash.dark);
    rim.forEach((p, i) => {
        const next = rim[(i + 1) % rim.length];
        const a = [p[0] * 0.55, R.ash.height, p[2] * 0.55];
        const b = [next[0] * 0.55, R.ash.height, next[2] * 0.55];
        face(out, [0, R.ash.height, 0], a, b, [0, -1, 0], times(pale, 0.85 + random() * 0.3));
        face(out, a, p, next, [0, -1, 0], times(dark, 0.85 + random() * 0.3));
        face(out, a, next, b, [0, -1, 0], times(dark, 0.85 + random() * 0.3));
    });

    // The logs, leaning in on each other, where they have always been.
    const W = F.logs;
    const char = rgbOf(W.char);
    const bark = rgbOf(W.color);
    const ends = { end: rgbOf(W.cut), heart: times(rgbOf(W.cut), 0.7) };
    for (let i = 0; i < W.count; i++) {
        const a = (i / W.count) * Math.PI * 2 + 0.4;
        const lean = 0.95;
        const middle = [Math.cos(a) * 0.13, W.length * 0.27, Math.sin(a) * 0.13];
        // Out and up from where they meet.
        const way = [Math.cos(a) * Math.sin(lean), Math.cos(lean), Math.sin(a) * Math.sin(lean)];
        const path = [-0.5, -0.1, 0.2, 0.5].map((k) => [middle[0] + way[0] * W.length * k, middle[1] + way[1] * W.length * k, middle[2] + way[2] * W.length * k]);
        tube(out, path, [0.8, 0.92, 1, 0.98].map((k) => W.radius * k), 7, (at) => {
            const far = dot(minus(at, middle), way) / W.length + 0.5;
            return times(mix(char, bark, Math.max(0, Math.min(1, far * 1.5 - 0.35))), 0.85 + random() * 0.3);
        }, ends);
    }
    return out;
}

/** The coals under the flames, about the fire's own middle: small lumps
 *  lying in the ash, the hottest in the middle and each a little hotter or
 *  colder than that has it. They are their own mesh, since they glow. */
export function coalShape(F) {
    const out = shape();
    const K = F.coals;
    const random = seeded(K.seed);
    const heat = [rgbOf(K.hot), rgbOf(K.warm), rgbOf(K.dull)];
    for (let i = 0; i < K.count; i++) {
        // Crowded at the middle of the bed, and turned by the golden angle
        // so no two line up.
        const a = i * 2.39996 + random() * 0.6;
        const far = ((i + 0.5) / K.count) ** 0.75;
        const r = K.spread * far;
        const size = K.size[0] + random() * (K.size[1] - K.size[0]);
        const cold = Math.max(0, Math.min(2, far * 2 + (random() - 0.5) * 0.9));
        const color = cold < 1 ? mix(heat[0], heat[1], cold) : mix(heat[1], heat[2], cold - 1);
        const made = shape();
        stone(made, { wide: size, tall: size * 0.7, deep: size * (0.8 + random() * 0.5) }, worn(color, 0.25, random), random);
        stand(out, made, { x: Math.cos(a) * r, y: F.stones.ash.height * 0.8, z: Math.sin(a) * r, turn: random() * 6 });
    }
    return out;
}

// ---- The wood ---------------------------------------------------------------------

/**
 * A split log lying along the y axis about its own middle, its ends sawn
 * and pale: one of the pile's, and the one in the hand. `P` is the
 * config's `camp.woodpile`.
 */
export function logShape(P) {
    const out = shape();
    const random = seeded(P.seed);
    const ring = (y, k) => level(0, y * P.length, 0, P.radius * 2 * k, P.radius * 2 * k, 7, { rough: 0.05, random });
    stack(out, [ring(-0.5, 0.98), ring(0.06, 1), ring(0.5, 0.95)], worn(rgbOf(P.color), 0.16, random), {
        end: rgbOf(P.cut), heart: times(rgbOf(P.cut), 0.72)
    });
    return out;
}

/** The log the visitor sits on, lying across the line to the fire, just
 *  behind the eye: bark, sawn ends, and the stub of a limb. */
export function seatShape(S) {
    const out = shape();
    const random = seeded(S.seed);
    const path = [];
    const radii = [];
    for (let i = 0; i <= 5; i++) {
        const k = i / 5;
        path.push([(k - 0.5) * S.length, S.radius + (i % 5 === 0 ? 0 : (random() - 0.5) * 0.012), S.back + (random() - 0.5) * 0.02]);
        radii.push(S.radius * (0.95 + random() * 0.07));
    }
    tube(out, path, radii, 9, worn(rgbOf(S.color), 0.22, random), { end: rgbOf(S.cut), heart: times(rgbOf(S.cut), 0.7) });
    const at = S.length * 0.31;
    tube(out, [[at, S.radius * 1.5, S.back + 0.06], [at + 0.05, S.radius * 2.15, S.back + 0.17]], [0.034, 0.024], 5,
        worn(rgbOf(S.color), 0.2, random), { end: rgbOf(S.cut) });
    return out;
}

// ---- What was brought -------------------------------------------------------------

/** The kettle, on a flat stone of its own at the edge of the fire. */
export function kettleShape(K) {
    const out = shape();
    const random = seeded(K.seed);
    const H = K.hearth;
    const slab = (y, k) => level(0, y * H.height, 0, H.width * k, H.width * 0.86 * k, 8, { rough: 0.08, random });
    stack(out, [slab(0, 1), slab(0.6, 1.04), slab(1, 0.9)], worn(rgbOf(H.color), 0.14, random));

    const tin = worn(rgbOf(K.color), 0.07, random);
    const y = H.height;
    const r = K.width / 2;
    const h = K.height;
    const ring = (up, k) => level(0, y + up * h, 0, K.width * k, K.width * k, 10);
    // The body, its shoulder, the lid and the knob on it.
    stack(out, [ring(0, 0.84), ring(0.08, 1), ring(0.56, 0.98), ring(0.8, 0.72), ring(0.88, 0.46)], tin);
    stack(out, [ring(0.88, 0.5), ring(0.96, 0.3), ring(0.98, 0.1)], times(rgbOf(K.color), 1.25));
    stack(out, [ring(0.98, 0.13), ring(1.06, 0.15)], rgbOf(K.trim));
    // The spout, forward and up.
    tube(out, [[0, y + 0.34 * h, r * 0.86], [0, y + 0.56 * h, r * 1.34], [0, y + 0.82 * h, r * 1.6]], [0.026, 0.018, 0.013], 6, tin, { end: rgbOf(K.trim) });
    // The handle, over the top from side to side.
    const arc = [];
    for (let i = 0; i <= 8; i++) {
        const a = (i / 8) * Math.PI;
        arc.push([0, y + 0.72 * h + Math.sin(a) * 0.72 * h, -Math.cos(a) * r * 0.82]);
    }
    tube(out, arc, 0.0065, 4, rgbOf(K.trim));
    return out;
}

/** A tin mug, with a dark rim and something left in it. */
export function mugShape(M) {
    const out = shape();
    const tin = rgbOf(M.color);
    const rim = rgbOf(M.trim);
    const ring = (up, k) => level(0, up * M.height, 0, M.width * k, M.width * k, 9);
    stack(out, [ring(0, 0.92), ring(0.9, 1)], tin, { open: true });
    stack(out, [ring(0.9, 1.03), ring(1, 1.03)], rim, { open: true });
    cap(out, ring(0.9, 0.96), [0, 0, 0], rgbOf(M.inside));
    const arc = [];
    for (let i = 0; i <= 5; i++) {
        const a = (i / 5) * Math.PI;
        arc.push([M.width * 0.48 + Math.sin(a) * M.width * 0.36, M.height * (0.5 - Math.cos(a) * 0.3), 0]);
    }
    tube(out, arc, 0.0045, 4, rim);
    return out;
}

/** A ring with its corners cut off: cloth over a full pack. */
export function soft(x, y, z, wide, deep) {
    const cut = Math.min(wide, deep) * 0.28;
    const w = wide / 2;
    const d = deep / 2;
    return [
        [x - w + cut, y, z - d], [x + w - cut, y, z - d], [x + w, y, z - d + cut], [x + w, y, z + d - cut],
        [x + w - cut, y, z + d], [x - w + cut, y, z + d], [x - w, y, z + d - cut], [x - w, y, z - d + cut]
    ];
}

/**
 * The visitor's pack, standing on the ground with its front to +z: the
 * body, a flap over the top of it, a pocket on the front and one at each
 * side, two straps, and a bedroll buckled on.
 */
export function packShape(P) {
    const out = shape();
    const random = seeded(P.seed);
    const cloth = rgbOf(P.color);
    const H = P.height;
    const W = P.width;
    const D = P.depth;
    const body = [[0, 0.88, 0.86], [0.1, 1, 1], [0.5, 1.02, 1.04], [0.82, 0.9, 0.9], [1, 0.62, 0.62]];
    stack(out, body.map(([y, w, d]) => soft((random() - 0.5) * 0.012, y * H, 0, W * w, D * d)), worn(cloth, 0.1, random));
    // The flap: over the top and a third of the way down the front.
    const over = times(cloth, 0.78);
    stack(out, [[0.62, 0.96, 0.5, 0.3], [0.84, 0.97, 0.62, 0.2], [1.0, 0.76, 0.8, 0], [1.03, 0.5, 0.5, 0]]
        .map(([y, w, d, z]) => soft(0, y * H, z * D, W * w, D * d)), worn(over, 0.08, random));
    // The pockets.
    const pocket = times(cloth, 0.9);
    stack(out, [[0.1, 0.5, 0.2], [0.18, 0.56, 0.3], [0.42, 0.54, 0.3], [0.48, 0.48, 0.16]]
        .map(([y, w, d]) => soft(0, y * H, D * 0.56, W * w, D * d)), worn(pocket, 0.08, random));
    for (const side of [-1, 1]) {
        stack(out, [[0.08, 0.16, 0.5], [0.16, 0.22, 0.58], [0.38, 0.2, 0.56], [0.44, 0.1, 0.46]]
            .map(([y, w, d]) => soft(side * W * 0.53, y * H, 0, W * w, D * d)), worn(pocket, 0.08, random));
    }
    // Two straps down the flap, each with its buckle.
    const leather = rgbOf(P.strap);
    const metal = rgbOf(P.buckle);
    for (const side of [-1, 1]) {
        const x = side * W * 0.22;
        const strap = (y0, y1, z0, z1, wide, thick, color) => stack(out, [soft(x, y0 * H, z0 * D, wide, thick), soft(x, y1 * H, z1 * D, wide, thick)], color);
        strap(0.5, 0.86, 0.6, 0.53, 0.026, 0.02, leather);
        strap(0.555, 0.6, 0.6, 0.6, 0.04, 0.03, metal);
    }
    // The bedroll across the top, two turns of it seen at each end.
    const B = P.roll;
    const roll = rgbOf(B.color);
    const y = H * 1.0 + B.radius * 0.86;
    tube(out, [[-B.length / 2, y, 0], [0, y + 0.004, 0], [B.length / 2, y, 0]], [B.radius * 0.97, B.radius, B.radius * 0.97], 9,
        worn(roll, 0.09, random), { end: times(roll, 0.8), heart: times(roll, 0.45) });
    for (const side of [-1, 1]) {
        const x = side * B.length * 0.27;
        tube(out, [[x - 0.012, y, 0], [x + 0.012, y, 0]], B.radius * 1.07, 9, leather);
    }
    return out;
}

// ---- The tent ---------------------------------------------------------------------

/**
 * What is on the front of the tent, where the tent stands (`tent` is
 * woods.js `tentOf`'s): the two poles, crossed at the peak, the doorway's
 * flaps, one tied back and one hanging half across, the mud along the hem,
 * a patch, and two ropes to two pegs. The cloth is woodsview.js's, as it
 * was, and all of this is on it or in front of it.
 */
export function tentShape(tent, T) {
    const out = shape();
    const random = seeded(T.seed);
    /** A place on the front, `proud` meters ahead of the cloth: `across` in
     *  half widths, `y` in heights of the ridge. */
    const at = (across, y, proud) => [
        tent.x - tent.along.x * (tent.halfLength + proud) + tent.across.x * across * tent.halfWidth,
        y * tent.ridge,
        tent.z - tent.along.z * (tent.halfLength + proud) + tent.across.z * across * tent.halfWidth
    ];
    const pole = rgbOf(T.pole);
    for (const side of [-1, 1]) {
        // Up the edge of the cloth and on past the other.
        tube(out, [at(side * 1.0, 0, 0.035), at(0, 1, 0.035 + (side > 0 ? 0.03 : 0)), at(-side * 0.1, 1.1, 0.035 + (side > 0 ? 0.03 : 0))], 0.017, 5, pole);
    }
    // The doorway is 0.42 of the half width each side at the ground, and
    // 0.72 of the ridge high (woodsview.js tentArrays).
    const inner = times(rgbOf(T.color), 0.72);
    // One flap folded out flat on the cloth, as the door's own half turned
    // over its edge, and tied there.
    sheet(out, at(0.42, 0, 0.05), at(0, 0.72, 0.05), at(0.62, 0.25, 0.06), inner);
    tube(out, [at(0.44, 0.27, 0.07), at(0.36, 0.23, 0.07)], 0.008, 4, rgbOf(T.rope));
    // And one hanging where it fell.
    sheet(out, at(-0.42, 0, 0.05), at(0, 0.72, 0.05), at(-0.13, 0.02, 0.1), times(rgbOf(T.color), 0.86));
    // Mud along the hem, to either side of the door.
    const mud = rgbOf(T.mud);
    for (const side of [-1, 1]) {
        const a = at(side * 0.46, 0, 0.012);
        const b = at(side * 1.0, 0, 0.012);
        const c = at(side * 0.93, 0.065, 0.012);
        const d = at(side * 0.46, 0.04 + random() * 0.02, 0.012);
        sheet(out, a, b, c, mud);
        sheet(out, a, c, d, mud);
    }
    // A patch, sewn on by hand.
    const patch = times(rgbOf(T.patch), 1);
    const p = [at(-0.62, 0.15, 0.014), at(-0.5, 0.14, 0.014), at(-0.49, 0.27, 0.014), at(-0.61, 0.28, 0.014)];
    sheet(out, p[0], p[1], p[2], patch);
    sheet(out, p[0], p[2], p[3], patch);
    // The ropes, from the peak out to either side, and their pegs.
    for (const side of [-1, 1]) {
        const foot = at(side * T.guy.across, 0, T.guy.ahead);
        tube(out, [at(0, 1.03, 0.05), foot], 0.0055, 3, rgbOf(T.rope), { open: true });
        tube(out, [[foot[0], 0, foot[2]], [foot[0] + (foot[0] - tent.x) * 0.03, 0.11, foot[2]]], [0.013, 0.016], 4, pole);
    }
    return out;
}

// ---- All of it --------------------------------------------------------------------

/** The kettle's, the mug's and the pack's places: `{ x, z, turn }` each. A
 *  thing's front is turned to look `turn` radians round from +z. */
export function placesOf(camp) {
    const pack = pointAt(camp.pack.bearing, camp.pack.range);
    return {
        kettle: { x: camp.kettle.at.x, z: camp.kettle.at.z, turn: camp.kettle.turn },
        mug: { x: camp.mug.at.x, z: camp.mug.at.z, turn: camp.mug.turn },
        // The pack looks between the seat and the fire.
        pack: { x: pack.x, z: pack.z, turn: Math.atan2(-pack.x, -pack.z) + camp.pack.turn, lean: camp.pack.lean }
    };
}

/**
 * Everything in the camp that never moves and never glows, where it
 * stands, as typed arrays ready for one mesh: `{ position, normal, color,
 * triangles }`. `woods` is woods.js `buildWoods`'s.
 */
export function campArrays(C, woods) {
    const K = C.camp;
    const at = placesOf(K);
    const out = shape();
    stand(out, hearthShape(C.fire), { x: C.fire.at.x, z: C.fire.at.z });
    stand(out, seatShape(K.seat), {});
    stand(out, kettleShape(K.kettle), at.kettle);
    stand(out, mugShape(K.mug), at.mug);
    stand(out, packShape(K.pack), at.pack);
    if (woods && woods.tent) stand(out, tentShape(woods.tent, K.tent), {});
    return arraysOf(out);
}

/** A shape as typed arrays. */
export function arraysOf(out) {
    return {
        position: Float32Array.from(out.position), normal: Float32Array.from(out.normal),
        color: Float32Array.from(out.color), triangles: trianglesIn(out)
    };
}

// ---- The leaves underfoot ---------------------------------------------------------

/**
 * One fallen leaf, a meter long and lying along z: two halves that meet
 * along its rib, each lifted a little at its edge. `{ position, normal }`,
 * seen from both sides.
 *
 * IT TAKES THE LIGHT NEARLY AS THE GROUND DOES: each half's normal is most
 * of the way to straight up. The fire is a forearm off the ground, so its
 * light goes along it, and a face tipped a few degrees away from the fire
 * gets none at all. With their own true normals half the leaves in the
 * camp were black chips (the first still).
 */
export function leafArrays() {
    const rib = [[0, 0, -0.5], [0, 0, 0.5]];
    const edge = (side) => [[side * 0.3, 0.07, -0.16], [side * 0.2, 0.055, 0.22]];
    const position = [];
    const normal = [];
    const add = (a, b, c) => {
        const n = unit(cross(minus(b, a), minus(c, a)));
        const up = n[1] >= 0;
        const shade = unit(mix(up ? n : times(n, -1), [0, 1, 0], 0.7));
        for (const p of up ? [a, b, c] : [a, c, b]) {
            position.push(...p);
            normal.push(...shade);
        }
    };
    for (const side of [-1, 1]) {
        const [low, high] = edge(side);
        add(rib[0], low, high);
        add(rib[0], high, rib[1]);
    }
    return { position: Float32Array.from(position), normal: Float32Array.from(normal), triangles: position.length / 9 };
}

/**
 * Where the leaves near the seat lie: `[{ x, y, z, size, turn, tip, roll,
 * tint }]`, thick by the visitor's feet and thinning out, and none of them
 * in the fire, under the tent or on anything in the camp. `L` is the
 * config's `camp.litter`.
 */
export function litterSpots(C, woods, count) {
    const L = C.camp.litter;
    const random = seeded(L.seed);
    const spots = [];
    for (let attempt = 0; attempt < count * 6 && spots.length < count; attempt++) {
        // Every draw is made before the place is judged (woods.js plant).
        const range = L.from + (L.to - L.from) * random() ** L.inward;
        const at = pointAt((random() * 2 - 1) * Math.PI, range);
        const one = {
            x: at.x, z: at.z, y: 0.006 + random() * 0.016,
            size: L.size[0] + random() * (L.size[1] - L.size[0]),
            turn: random() * Math.PI * 2, tip: (random() - 0.5) * L.tilt, roll: (random() - 0.5) * L.tilt,
            tint: Math.floor(random() * C.weather.leaves.colors.length)
        };
        if (litterClear(one, C, woods)) spots.push(one);
    }
    return spots;
}

/** Whether a leaf may lie here: off the fire, the things in the camp, the
 *  log the visitor sits on and the tent's floor. */
export function litterClear(spot, C, woods) {
    const K = C.camp;
    const off = (x, z, r) => Math.hypot(spot.x - x, spot.z - z) >= r;
    if (!off(C.fire.at.x, C.fire.at.z, C.fire.stones.ring + C.fire.stones.size)) return false;
    if (!off(K.kettle.at.x, K.kettle.at.z, K.kettle.hearth.width * 0.6) || !off(K.mug.at.x, K.mug.at.z, K.mug.width)) return false;
    for (const prop of woods.props || []) if (!off(prop.x, prop.z, prop.radius)) return false;
    if (Math.abs(spot.x) < K.seat.length / 2 + 0.08 && Math.abs(spot.z - K.seat.back) < K.seat.radius + 0.06) return false;
    const tent = woods.tent;
    if (!tent) return true;
    const dx = spot.x - tent.x;
    const dz = spot.z - tent.z;
    const along = dx * tent.along.x + dz * tent.along.z;
    const across = dx * tent.across.x + dz * tent.across.z;
    return Math.abs(along) > tent.halfLength + 0.1 || Math.abs(across) > tent.halfWidth + 0.1;
}
