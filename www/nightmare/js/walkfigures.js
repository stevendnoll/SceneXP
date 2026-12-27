// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * walkfigures.js - the three figures of the walk, made (2026-12-24). They
 * are stranger.js's, the ones Steve approved, cut to be carried about in.
 * PURE: no three.js and no DOM, because it is done somewhere else
 * (walkworker.js), while the visitor is reading a card or walking.
 *
 * EACH IS CUT TWICE, for near and for far, and only one is ever drawn. A
 * phone has a lighter pair of both. A third cut is of one head, for the
 * moment it is a hand's width away.
 *
 * MORE THAN ONE HEAD EACH, and only ever changed where nobody can see it
 * done: hers hangs, is raised, and is over on her shoulder with her mouth
 * open. The smile's is as it is, and then it is not a smile. The one with no
 * eyes has its own, one laid over to listen, and one for when it has heard.
 */

import { strangerOf, KINDS } from './stranger.min.js';
import { skeletonOf, weightsOf } from './bones.min.js';

/** The heads, by whose and which (walkers.js `look`). The last is how a
 *  visitor meets it. */
export const HEADS = Object.freeze({
    her: [
        { ...KINDS.veiled, head: { roll: 5, pitch: 33 }, hair: { ...KINDS.veiled.hair, clear: [] } },
        KINDS.veiled,
        {
            ...KINDS.veiled, head: { roll: 31, pitch: 2 }, eyes: 0.0082,
            mouth: { wide: 0.031, lift: -0.002, open: 0.0225, low: 0.014, teeth: false },
            hair: { ...KINDS.veiled.hair, clear: [[0.034, 0.008, 0.02], [0.012, -0.072, 0.024], [0.03, -0.045, 0.014]] }
        }
    ],
    smile: [
        KINDS.smiling,
        {
            ...KINDS.smiling, head: { roll: -33, pitch: 0 }, eyes: 0.0092,
            mouth: { wide: 0.0435, lift: 0.013, open: 0.0265, low: 0.017, teeth: true, bite: true },
            hair: { ...KINDS.smiling.hair, clear: [...KINDS.smiling.hair.clear, [0, -0.085, 0.034]] }
        }
    ],
    blind: [
        KINDS.sealed,
        { ...KINDS.sealed, head: { roll: -29, pitch: 7 } },
        {
            ...KINDS.sealed, head: { roll: 16, pitch: -3 }, mouth: { wide: 0.0245, lift: -0.004, open: 0.036, low: 0.025, teeth: false },
            hair: { ...KINDS.sealed.hair, clear: [...KINDS.sealed.hair.clear, [0, -0.1, 0.034]] }
        }
    ]
});

export const CUTS = Object.freeze({
    desktop: {
        far: { fine: 0.011, hair: { strands: 1, step: 0.05, thick: 4.4 }, small: 2.6 },
        near: { fine: 0.0056, hair: { strands: 2, step: 0.03, thick: 2.4 }, small: 1.7 },
        face: { fine: 0.0036, hair: { strands: 4, step: 0.024, thick: 1.4 }, small: 1 }
    },
    phone: {
        far: { fine: 0.0145, hair: { strands: 1, step: 0.07, thick: 5.5 }, small: 3.2 },
        near: { fine: 0.0085, hair: { strands: 1, step: 0.042, thick: 4 }, small: 2.4 },
        face: { fine: 0.0055, hair: { strands: 3, step: 0.03, thick: 1.8 }, small: 1.6 }
    }
});

/** Everything to be made of one of them, in the order it is wanted: all of
 *  it for far off, and then near, and then its face. */
export function jobsFor(who, { mobile = false } = {}) {
    const last = HEADS[who].length - 1;
    const jobs = [];
    for (const level of ['far', 'near']) {
        jobs.push({ who, level, look: -1 });
        HEADS[who].forEach((_, look) => jobs.push({ who, level, look }));
    }
    jobs.push({ who, level: 'face', look: last });
    return jobs.map((job) => ({ ...job, mobile }));
}

/** Pieces of one thing made one piece, so each is one draw. */
function together(parts) {
    const sum = (name) => parts.reduce((all, part) => all + part[name].length, 0);
    const out = {
        name: parts[0].name, position: new Float32Array(sum('position')), normal: new Float32Array(sum('normal')),
        color: new Float32Array(sum('color')), index: new Uint32Array(sum('index'))
    };
    // (Four bones to a corner, and the share of each.)
    Object.assign(out, { bone: new Uint8Array(sum('bone')), share: new Float32Array(sum('share')) });
    let corner = 0;
    let at = 0;
    for (const part of parts) {
        for (const name of ['position', 'normal', 'color']) out[name].set(part[name], corner * 3);
        for (const name of ['bone', 'share']) out[name].set(part[name], corner * 4);
        for (let i = 0; i < part.index.length; i++) out.index[at + i] = part.index[i] + corner;
        corner += part.position.length / 3;
        at += part.index.length;
    }
    return out;
}

/** How near together two corners of an outline have to be to be one, in meters,
 *  across, up and through. */
const OUTLINE = [0.035, 0.07, 0.035];

/**
 * ONLY THE OUTLINE OF ONE, from the parts of it that have one, for somebody ten
 * meters off in the fog (shapes.js): whatever corners are close together are
 * made the same corner, and it is a third of what it was. (Sculpted as coarsely
 * as that it had no shins.) `{ position, index, bone, share }`.
 */
export function outlineOf(parts, cell = OUTLINE) {
    const corners = new Map();
    const position = [];
    const count = [];
    const [bone, share, index] = [[], [], []];
    const faces = new Set();
    for (const part of parts) {
        const now = Array.from({ length: part.position.length / 3 }, (_, i) => {
            const at = part.position.subarray(i * 3, i * 3 + 3);
            const key = at.reduce((all, v, a) => `${all},${Math.round(v / cell[a])}`, '');
            let one = corners.get(key);
            if (one === undefined) {
                one = count.length;
                corners.set(key, one);
                position.push(0, 0, 0);
                count.push(0);
                bone.push(...part.bone.subarray(i * 4, i * 4 + 4));
                share.push(...part.share.subarray(i * 4, i * 4 + 4));
            }
            at.forEach((v, a) => { position[one * 3 + a] += v; });
            count[one] += 1;
            return one;
        });
        for (let i = 0; i < part.index.length; i += 3) {
            const [a, b, c] = [now[part.index[i]], now[part.index[i + 1]], now[part.index[i + 2]]];
            const key = [a, b, c].sort((p, q) => p - q).join();
            if (a === b || b === c || a === c || faces.has(key)) continue;
            faces.add(key);
            index.push(a, b, c);
        }
    }
    return { position: Float32Array.from(position, (v, i) => v / count[Math.floor(i / 3)]), index: Uint32Array.from(index), bone: Uint8Array.from(bone), share: Float32Array.from(share) };
}

/** The bones of each of them (bones.js), as it is sculpted. */
export const JOINTS = Object.freeze(Object.fromEntries(Object.entries(HEADS).map(([who, heads]) => [who, skeletonOf(heads[0])])));

/** Make one of them: `{ who, level, look, face, triangles, parts }`, each part
 *  with the bones that carry it, whichever of its limbs it was sculpted with. */
export function makePiece({ who, level, look, mobile }) {
    const cut = CUTS[mobile ? 'phone' : 'desktop'][level];
    const body = look < 0;
    const kind = HEADS[who][Math.max(0, look)];
    // (Its hair is in fewer, thicker locks than it was, and one astray over
    // the smile hid it.)
    const hair = level === 'face' ? kind.hair : { ...kind.hair, stray: kind.hair.stray * (who === 'smile' ? 0 : 0.4) };
    const { parts, face } = strangerOf({ ...kind, hair }, { ...cut, only: body ? 'body' : 'head' });
    const carried = parts.map((part) => ({ ...part, ...weightsOf(JOINTS[who], { ...part, head: !body }) }));
    const made = [...new Set(parts.map((part) => part.name))].map((name) => together(carried.filter((part) => part.name === name)));
    return { who, level, look, face, triangles: made.reduce((all, part) => all + part.index.length / 3, 0), parts: made };
}

/** The buffers of a piece, to be handed over and not copied. */
export const buffersOf = (piece) => piece.parts.flatMap((part) => [
    part.position.buffer, part.normal.buffer, part.color.buffer, part.index.buffer, part.bone.buffer, part.share.buffer
]);
