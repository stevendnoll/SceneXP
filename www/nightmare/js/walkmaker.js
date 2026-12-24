// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * walkmaker.js - asks for the walk's figures and says when they have come.
 * They are made in a worker (walkworker.js) in the order a visitor will meet
 * them. A browser with no such thing makes each on the page, the first time
 * it is wanted.
 */

import { jobsFor, makePiece } from './walkfigures.min.js';

const ORDER = ['her', 'smile', 'blind'];

/** A worker for it, or null where there cannot be one. */
function workerFor(Kind) {
    if (typeof Kind !== 'function') return null;
    try {
        return new Kind(new URL('./walkworker.min.js', import.meta.url), { type: 'module' });
    } catch {
        return null;
    }
}

/**
 * Begin. `onPiece` is given each piece as it is made. Returns
 * `{ ready(who), first(), dispose() }`: `ready` is whether one can be drawn
 * at all (from far off), and `first` is a promise that the first of them can.
 */
export function createMaker({ mobile = false, onPiece, Kind = globalThis.Worker }) {
    const left = new Map(ORDER.map((who) => [who, jobsFor(who, { mobile })]));
    const isFar = (job) => job.level === 'far';
    let worker = workerFor(Kind);
    let tell = null;
    const told = new Promise((resolve) => { tell = resolve; });

    function done(piece) {
        const jobs = left.get(piece.who);
        const i = jobs.findIndex((job) => job.level === piece.level && job.look === piece.look);
        if (i < 0) return;
        jobs.splice(i, 1);
        onPiece(piece);
        if (!left.get(ORDER[0]).some(isFar)) tell();
    }
    /** Make what is left of one of them here and now. */
    function here(who) {
        for (const job of [...left.get(who)]) done(makePiece(job));
    }
    function giveUp() {
        if (worker) worker.terminate();
        worker = null;
        here(ORDER[0]);
    }
    if (worker) {
        worker.addEventListener('message', ({ data }) => done(data));
        worker.addEventListener('error', giveUp);
        // Far first of each, so whoever is late is only late to be close.
        const all = ORDER.flatMap((who) => left.get(who));
        for (const job of [...all.filter((one) => one.who === ORDER[0]), ...all.filter((one) => one.who !== ORDER[0] && isFar(one)), ...all.filter((one) => one.who !== ORDER[0] && !isFar(one))]) worker.postMessage(job);
    } else here(ORDER[0]);

    return {
        ready(who) {
            if (!worker && left.get(who).length) here(who);
            return !left.get(who).some(isFar);
        },
        first: () => told,
        dispose() {
            if (worker) worker.terminate();
            worker = null;
        }
    };
}
