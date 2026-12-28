// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * voicemaker.js - has the walk's voices made in a worker (voiceworker.js).
 *
 * They used to be made on the page, one a frame while there was a card to
 * read, and then, for whoever did not stop to read it, one every so often
 * during the walk. On a phone that was a stumble each time, and it is the
 * visitor in a hurry who had them (2026-12-27).
 *
 * WHAT IS WANTED BEFORE IT HAS COME IS MADE ON THE SPOT, as it always was
 * (voicebox.js `next`), and in a browser with no worker, so is the rest.
 */

import { workerFor } from './walkmaker.min.js';

/** What the first half minute has in it, before anything else: her, in the
 *  doorway, and the visitor's own feet. */
const FIRST = ['howl', 'sob', 'footfall', 'boards'];

/**
 * For `cries` (`createCries`). `begin()` starts it, once, and `isBusy()` is
 * whether they are still coming.
 */
export function createVoiceMaker(cries, { Kind = globalThis.Worker } = {}) {
    let worker = null;
    let begun = false;
    let coming = 0;
    function end() {
        if (worker) worker.terminate();
        worker = null;
    }
    return {
        begin() {
            const jobs = begun ? [] : cries.jobs(FIRST);
            begun = true;
            if (!jobs.length) return;
            worker = workerFor(Kind, new URL('./voiceworker.min.js', import.meta.url));
            if (!worker) return;
            coming = jobs.length;
            worker.addEventListener('message', ({ data }) => {
                cries.give(data.name, data.take, data.samples);
                coming -= 1;
                if (!coming) end();
            });
            // (Then the page makes them, as it would with no worker.)
            worker.addEventListener('error', end);
            for (const job of jobs) worker.postMessage(job);
        },
        isBusy: () => Boolean(worker),
        dispose: end
    };
}
