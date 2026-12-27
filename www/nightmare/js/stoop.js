// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * stoop.js - THE ONE WITH NO EYES IS TALLER THAN ANYBODY, AND BENDS DOWN
 * (2026-12-26). PURE: no three.js and no DOM.
 *
 * Steve, of the three of them: "should we consider adjusting the figures'
 * height/size, and how they walk? Or maybe we have more of a variety?" They
 * were all of them the one height, with the one walk between two of them. This
 * one is a third taller now (`SIZE`), which is a head and shoulders over
 * whoever it has come for. AND WHOEVER STANDS STILL FOR IT, AS THEY MUST, HAS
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

/** How tall each is, of what they were made. */
export const SIZE = Object.freeze({ her: 1, smile: 1, blind: 1.32 });

/** Where it folds, `[y, z]`, in meters before it is any taller, and how far:
 *  its `back` from upright, and its `neck` as far up again but for a little. */
export const STOOP = Object.freeze({ who: 'blind', hip: [0.93, -0.01], neck: [1.44, -0.02], shoulder: [1.385, -0.012], back: 62 * DEG, up: 56 * DEG, arms: 7 * DEG });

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
    const back = smooth(0.86, 1.2, y);
    if (part.arm) return [[1, K.arms, byArm([y, z], K)]];
    const mine = [[1 - back, 0, [y, z]]];
    if (part.name === 'hair' || part.head) {
        // (The chin is lower than the top of its neck, and goes with the head.)
        const head = smooth(1.42, 1.5, y + 0.8 * Math.max(0, z));
        // HAIR IN FRONT HANGS from where it leaves the head, and what is down
        // its back lies there.
        const loose = part.name === 'hair' && y < 1.5 ? smooth(-0.05, 0.02, z) : 0;
        if (loose > 0) {
            const from = byHead([1.5, z], K);
            mine.push([loose, 0, [from[0] + y - 1.5, from[1]]]);
        }
        mine[0][0] *= 1 - loose;
        mine.push([back * (1 - head) * (1 - loose), K.back, byBack([y, z], K)], [back * head * (1 - loose), K.back - K.up, byHead([y, z], K)]);
        return mine;
    }
    // (And its sleeves go with its arms.)
    const sleeve = part.name === 'cloth' ? smooth(0.12, 0.17, abs(x)) * smooth(1.1, 1.22, y) : 0;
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
