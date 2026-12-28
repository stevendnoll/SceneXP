// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * voiceworker.js - makes the walk's voices out of the way of the picture
 * (voicebox.js says how, voicemaker.js asks). There are eighty of them, and
 * one of the long ones is a tenth of a second's work and more on a phone.
 *
 * It is this site's own file, which is all the page's security policy lets
 * a worker be. One asked for, one sent back.
 */

import { EVERY_CRY } from './cries.min.js';
import { createCries } from './voicebox.min.js';

const cries = createCries(EVERY_CRY);

self.addEventListener('message', ({ data: { name, take } }) => {
    const samples = cries.one(name, take);
    self.postMessage({ name, take, samples }, [samples.buffer]);
});
