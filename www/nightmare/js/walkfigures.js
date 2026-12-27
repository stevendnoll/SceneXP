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
import { bentAt, bentOf, STOOP } from './stoop.min.js';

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
    if (parts[0].bent) out.bent = { position: new Float32Array(sum('position')), normal: new Float32Array(sum('normal')) };
    let corner = 0;
    let at = 0;
    for (const part of parts) {
        for (const name of ['position', 'normal', 'color']) out[name].set(part[name], corner * 3);
        if (out.bent) for (const name of ['position', 'normal']) out.bent[name].set(part.bent[name], corner * 3);
        for (let i = 0; i < part.index.length; i++) out.index[at + i] = part.index[i] + corner;
        corner += part.position.length / 3;
        at += part.index.length;
    }
    return out;
}

/** One leg of a sculpted pair, with nothing kept of the other. */
function legOf(part, side) {
    const index = [];
    for (let t = 0; t < part.index.length; t += 3) {
        const three = [part.index[t], part.index[t + 1], part.index[t + 2]];
        if (three.reduce((all, i) => all + part.position[i * 3], 0) * side > 0) index.push(...three);
    }
    const kept = new Map();
    const pick = { position: [], normal: [], color: [] };
    const renumbered = index.map((i) => {
        if (!kept.has(i)) {
            kept.set(i, kept.size);
            for (const name of ['position', 'normal', 'color']) pick[name].push(part[name][i * 3], part[name][i * 3 + 1], part[name][i * 3 + 2]);
        }
        return kept.get(i);
    });
    return {
        name: part.name, leg: side, position: new Float32Array(pick.position), normal: new Float32Array(pick.normal),
        color: new Float32Array(pick.color), index: new Uint32Array(renumbered)
    };
}

/** Make one of them: `{ who, level, look, face, triangles, parts }`, where a
 *  part with `leg` (1 its left, -1 its right) swings from the hip. The one that
 *  stoops (stoop.js) has every other part of it `bent` as well, and `down`,
 *  which is where its face is then. */
export function makePiece({ who, level, look, mobile }) {
    const cut = CUTS[mobile ? 'phone' : 'desktop'][level];
    const body = look < 0;
    const kind = HEADS[who][Math.max(0, look)];
    // (Its hair is in fewer, thicker locks than it was, and one astray over
    // the smile hid it.)
    const hair = level === 'face' ? kind.hair : { ...kind.hair, stray: kind.hair.stray * (who === 'smile' ? 0 : 0.4) };
    const { parts, face } = strangerOf({ ...kind, hair }, { ...cut, only: body ? 'body' : 'head' });
    const stoops = who === STOOP.who;
    if (stoops) for (const part of parts) if (!part.legs) part.bent = bentOf({ ...part, head: !body });
    const names = [...new Set(parts.filter((part) => !part.legs).map((part) => part.name))];
    const made = names.map((name) => together(parts.filter((part) => part.name === name && !part.legs)));
    // (Its trousers and its feet are one leg.)
    const legs = parts.filter((part) => part.legs);
    if (legs.length) made.push(...[1, -1].map((side) => legOf(together(legs), side)));
    const down = stoops ? bentAt({ name: 'skin', head: true }, face).position : null;
    return { who, level, look, face, down, triangles: made.reduce((all, part) => all + part.index.length / 3, 0), parts: made };
}

/** The buffers of a piece, to be handed over and not copied. */
export const buffersOf = (piece) => piece.parts.flatMap((part) => [
    part.position.buffer, part.normal.buffer, part.color.buffer, part.index.buffer, ...(part.bent ? [part.bent.position.buffer, part.bent.normal.buffer] : [])
]);
