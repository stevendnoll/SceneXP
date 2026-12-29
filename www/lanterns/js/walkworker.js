// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * walkworker.js - makes the walk's figures out of the way of the picture
 * (walkfigures.js says how, walkmaker.js asks). A figure is a second's work
 * and more on a phone, and the page would stop for it.
 *
 * It is this site's own file, which is all the page's security policy lets
 * a worker be. One job in, one piece out.
 */

import { makePiece, buffersOf } from './walkfigures.min.js';

self.addEventListener('message', ({ data }) => {
    const piece = makePiece(data);
    self.postMessage(piece, buffersOf(piece));
});
