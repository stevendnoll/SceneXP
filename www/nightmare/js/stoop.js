// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * stoop.js - THE ONE WITH NO EYES IS TALLER THAN ANYBODY, AND BENDS DOWN
 * (2026-12-26). PURE: no three.js and no DOM.
 *
 * Steve, of the three of them: "should we consider adjusting the figures'
 * height/size, and how they walk? Or maybe we have more of a variety?" They
 * were all of them the one height, with the one walk between two of them. This
 * one is a head and shoulders over whoever it has come for now (`SIZE`), and
 * since that evening it is a man, made that big (stranger.js `BUILDS`). AND WHOEVER STANDS STILL FOR IT, AS THEY MUST, HAS
 * IT FOLD AT THE WAIST UNTIL ITS FACE IS LEVEL WITH THEIRS, to listen.
 *
 * It is not tipped over, or it was a plank. Every corner of it is carried by
 * its back, its neck, or neither (`bentAt`): the back goes down, THE NECK COMES
 * UP so that its face is still to the front, and its arms, and the hair in
 * front of its face, hang straight down as they would. walkfigures.js works
 * that out once for each piece as it is made, and walkview.js has it as far
 * between the two as it is.
 */

const { sin, cos, abs, sqrt, PI } = Math;
const DEG = PI / 180;
const smooth = (low, high, v) => {
    const t = Math.max(0, Math.min(1, (v - low) / (high - low)));
    return t * t * (3 - 2 * t);
};

/** How tall each is, of what they were made. And, of hers, how big the FACE of
 *  each is then, and how far up its legs swing from before it is any taller. */
export const SIZE = Object.freeze({ her: 1, smile: 1, blind: 1.18 });
export const FACE = Object.freeze({ her: 1, smile: 0.86, blind: 1.3 });
export const HIP = Object.freeze({ her: 0.7, smile: 0.52, blind: 0.9 });

/** Where it folds, `[y, z]`, in meters before it is any taller, and how far:
 *  its `back` from upright, and its `neck` as far up again but for a little.
 *  From where to where its `waist` gives, its throat turns into its `head`, and
 *  (to each side) its shirt into its `sleeve`, which is no lower than `cuff`. */
export const STOOP = Object.freeze({
    who: 'blind', hip: [0.95, -0.01], neck: [1.6, -0.022], shoulder: [1.478, -0.02], back: 62 * DEG, up: 56 * DEG, arms: 7 * DEG,
    waist: [0.88, 1.24], head: [1.58, 1.67], hair: 1.68, sleeve: [0.19, 0.25], cuff: [1.14, 1.27]
});

/** Turned forward by an angle about a place. */
function turned([y, z], [atY, atZ], angle) {
    const [c, s] = [cos(angle), sin(angle)];
    return [atY + (y - atY) * c - (z - atZ) * s, atZ + (y - atY) * s + (z - atZ) * c];
}
const byBack = (p, K) => turned(p, K.hip, K.back);
const byHead = (p, K) => byBack(turned(p, K.neck, -K.up), K);
/** Hung from the shoulder, wherever that has gone. */
function byArm([y, z], K) {
    const [atY, atZ] = byBack(K.shoulder, K);
    const p = turned([y - K.shoulder[0], z - K.shoulder[1]], [0, 0], K.arms);
    return [atY + p[0], atZ + p[1]];
}

/** What carries a corner of `part`, as `[share, angle, place]`. */
function carriedBy(part, x, y, z, K) {
    const back = smooth(K.waist[0], K.waist[1], y);
    if (part.arm) return [[1, K.arms, byArm([y, z], K)]];
    const mine = [[1 - back, 0, [y, z]]];
    if (part.name === 'hair' || part.head) {
        // (The chin is lower than the top of its neck, and goes with the head.)
        const head = smooth(K.head[0], K.head[1], y + 0.8 * Math.max(0, z));
        // HAIR IN FRONT HANGS from where it leaves the head, and what is down
        // its back lies there.
        const loose = part.name === 'hair' && y < K.hair ? smooth(-0.05, 0.02, z) : 0;
        if (loose > 0) {
            const from = byHead([K.hair, z], K);
            mine.push([loose, 0, [from[0] + y - K.hair, from[1]]]);
        }
        mine[0][0] *= 1 - loose;
        mine.push([back * (1 - head) * (1 - loose), K.back, byBack([y, z], K)], [back * head * (1 - loose), K.back - K.up, byHead([y, z], K)]);
        return mine;
    }
    // (And its sleeves go with its arms.)
    const sleeve = part.name === 'cloth' ? smooth(K.sleeve[0], K.sleeve[1], abs(x)) * smooth(K.cuff[0], K.cuff[1], y) : 0;
    mine.push([back * (1 - sleeve), K.back, byBack([y, z], K)], [back * sleeve, K.arms, byArm([y, z], K)]);
    return mine;
}

/** Where one corner of a part is, bent all the way down, and which way is
 *  out of it there: `{ position, normal }`. */
export function bentAt(part, [x, y, z], [nx, ny, nz] = [0, 0, 1], K = STOOP) {
    const position = [x, 0, 0];
    const normal = [nx, 0, 0];
    for (const [share, angle, [py, pz]] of carriedBy(part, x, y, z, K)) {
        position[1] += share * py;
        position[2] += share * pz;
        normal[1] += share * (ny * cos(angle) - nz * sin(angle));
        normal[2] += share * (ny * sin(angle) + nz * cos(angle));
    }
    const l = sqrt(normal[0] ** 2 + normal[1] ** 2 + normal[2] ** 2) || 1;
    return { position, normal: normal.map((v) => v / l) };
}

/** All of a part, bent: `{ position, normal }`, as long as its own. */
export function bentOf(part, K = STOOP) {
    const out = { position: new Float32Array(part.position.length), normal: new Float32Array(part.normal.length) };
    for (let i = 0; i < part.position.length; i += 3) {
        const at = bentAt(part, part.position.subarray(i, i + 3), part.normal.subarray(i, i + 3), K);
        out.position.set(at.position, i);
        out.normal.set(at.normal, i);
    }
    return out;
}
