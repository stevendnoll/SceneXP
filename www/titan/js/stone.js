// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * stone.js - what a titan is made of, as arithmetic: a rock for each bone,
 * the plates that break away, how a seam burns, and how a fallen titan
 * crumbles.
 *
 * ENTIRELY PURE. No THREE, no DOM, no clock. titanview.js makes meshes of
 * the answers.
 *
 * A ROCK IS A BLOCK WITH ITS CORNERS KNOCKED IN. It is made in a cube one
 * unit on a side and stretched to its bone, exactly as the box it replaces
 * was, so one view still serves every kind of titan. AND IT NEVER LEAVES
 * THAT CUBE. The rules score the box (zones.js), so stone that stood
 * outside it would be stone a round passed through. Every vertex is moved
 * INWARD from the box's own surface, a corner most, an edge less and a face
 * hardly at all, which is also what makes it read as rock and not as a
 * crate. tests/titan-stone holds both.
 *
 * FLAT FACES, EACH A SHADE OF ITS OWN. The site's look is plain polygons,
 * and a rock with one color is a silhouette and nothing more. Each
 * triangle carries a shade, the same every time, so the eye finds planes
 * on it.
 */

/** A small seeded source (mulberry32). */
export function seeded(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// How far in a point is pulled along each axis whose face it lies on, as a
// share of `inset`: a corner lies on three faces, an edge on two.
const PULL = [0, 0.1, 0.55, 1];

/**
 * A rock in the unit cube (-0.5 to 0.5 on every axis): `positions`, three
 * numbers a vertex and three vertices a triangle, wound to face out, and
 * `shades`, one number a vertex (the same for all three of a triangle), 1
 * the stone's own color and less for darker. The same rock for the same
 * seed. `grid` is how many faces across, up and deep its block is cut into.
 */
export function rockUnit(seed, rock, grid = [2, 3, 2]) {
    const random = seeded(seed);
    const [nx, ny, nz] = grid;
    const n = [nx, ny, nz];
    // Every point of the block's surface, moved once, so the faces that
    // share it stay joined.
    const moved = new Map();
    const pointAt = (i, j, k) => {
        const key = `${i},${j},${k}`;
        if (moved.has(key)) return moved.get(key);
        const index = [i, j, k];
        const at = index.map((v, axis) => v / n[axis] - 0.5);
        const on = index.map((v, axis) => v === 0 || v === n[axis]);
        const faces = on.filter(Boolean).length;
        for (let axis = 0; axis < 3; axis++) {
            if (on[axis]) {
                // In from the surface, never out.
                at[axis] -= Math.sign(at[axis]) * rock.inset * PULL[faces] * (0.45 + 0.55 * random());
            } else {
                // Along the surface, by less than half a cell either way.
                at[axis] += (random() * 2 - 1) * rock.rough * 0.8;
            }
        }
        moved.set(key, at);
        return at;
    };
    const positions = [];
    const shades = [];
    const triangle = (a, b, c, out) => {
        // Wound so its face looks the way the block's own face does.
        const ux = b[0] - a[0];
        const uy = b[1] - a[1];
        const uz = b[2] - a[2];
        const vx = c[0] - a[0];
        const vy = c[1] - a[1];
        const vz = c[2] - a[2];
        const facing = (uy * vz - uz * vy) * out[0] + (uz * vx - ux * vz) * out[1] + (ux * vy - uy * vx) * out[2];
        const order = facing >= 0 ? [a, b, c] : [a, c, b];
        for (const p of order) positions.push(p[0], p[1], p[2]);
        const shade = 1 - rock.shade * random();
        shades.push(shade, shade, shade);
    };
    // The six faces: `axis` is the one the face is square to, `u` and `v`
    // the two it runs along.
    for (let axis = 0; axis < 3; axis++) {
        const u = (axis + 1) % 3;
        const v = (axis + 2) % 3;
        for (const end of [0, n[axis]]) {
            const out = [0, 0, 0];
            out[axis] = end === 0 ? -1 : 1;
            for (let a = 0; a < n[u]; a++) {
                for (let b = 0; b < n[v]; b++) {
                    const corner = (da, db) => {
                        const index = [0, 0, 0];
                        index[axis] = end;
                        index[u] = a + da;
                        index[v] = b + db;
                        return pointAt(index[0], index[1], index[2]);
                    };
                    const p00 = corner(0, 0);
                    const p10 = corner(1, 0);
                    const p11 = corner(1, 1);
                    const p01 = corner(0, 1);
                    // Cut the other way now and then, so the facets do not
                    // all run one way.
                    if (random() < 0.5) {
                        triangle(p00, p10, p11, out);
                        triangle(p00, p11, p01, out);
                    } else {
                        triangle(p00, p10, p01, out);
                        triangle(p10, p11, p01, out);
                    }
                }
            }
        }
    }
    return { positions: new Float32Array(positions), shades: new Float32Array(shades), triangles: positions.length / 9 };
}

/**
 * Where a piece that lies on a bone's box is: its own box, from the bone's
 * (`{ size, center }`, rig.js boxOf) and the piece's `at` and `size`, each a
 * share of the bone's box.
 */
export function pieceOn(box, piece) {
    return {
        size: [box.size[0] * piece.size[0], box.size[1] * piece.size[1], box.size[2] * piece.size[2]],
        center: [
            box.center[0] + box.size[0] * piece.at[0],
            box.center[1] + box.size[1] * piece.at[1],
            box.center[2] + box.size[2] * piece.at[2]
        ]
    };
}

/** Whether a plate is still on a titan with `share` of its health left. */
export function plateStands(plate, share) {
    return share > plate.until + 1e-9;
}

/** How many plates a titan with `share` of its health has lost. */
export function platesLost(plates, share) {
    return plates.filter((plate) => !plateStands(plate, share)).length;
}

/**
 * A seam's color for a titan with `share` of its health left, as [r, g, b]
 * from two 0xrrggbb numbers: its own when the titan is whole, and all the
 * way to the hotter one when it has nothing left.
 */
export function seamHeat(share, seamColor, hotColor) {
    const k = 1 - Math.max(0, Math.min(1, share));
    return [16, 8, 0].map((shift) => {
        const own = ((seamColor >> shift) & 255) / 255;
        const hot = ((hotColor >> shift) & 255) / 255;
        return own + (hot - own) * k;
    });
}

/**
 * How much of piece `index` of `count` is left when a fallen titan is `u`
 * of the way through crumbling, 1 to 0. The pieces go one after another,
 * each over half of the time, so it falls apart and does not just shrink.
 */
export function crumbleAt(index, count, u) {
    const p = Math.max(0, Math.min(1, u));
    const start = (index / Math.max(1, count)) * 0.5;
    const t = Math.max(0, Math.min(1, (p - start) / 0.5));
    return 1 - t * t * (3 - 2 * t);
}

/** How far through crumbling a fallen titan is, 0 to 1: nothing until it has
 *  come down, and all of it by the time the rules forget it. */
export function crumbleOf(fall, lie) {
    if (!fall) return 0;
    return Math.max(0, Math.min(1, (fall.t - fall.seconds) / lie));
}
