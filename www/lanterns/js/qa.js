// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * qa.js - the addresses the walk is checked at.
 *
 * PURE, so all of it is tested without a browser. main.js does the wiring,
 * and does none of it unless `isQaHost()` says so: a visitor is not meant to
 * find an address that begins a walk at its last lantern.
 *
 *   ?lanterns=3       going on from that many already lit
 *   ?seed=            where they stand, and what is drawn for the walk
 *   ?trip=first       the walk that was the same every time, until 2026-12-26
 *                     (trip.js), for somebody to compare with
 *   ?opening=off      begun without her in the doorway
 *   ?shadows=off      the beam casts none, and no trunk gives cover
 *   ?brightness=      the visitor's brightness setting, whatever is kept
 *   ?listen=          headphones or speakers, chosen ahead of the first
 *                     press, which is still what starts the sound
 *   ?stats            a readout of the frame rate and what is drawn, for a
 *                     reading on a phone. ITS LAST LINE IS THE WHOLE VISIT, so
 *                     one picture of the screen at the end of a walk says how
 *                     all of it ran
 *   ?board            the sound board in place of the walk (board.js),
 *                     fetched only when asked
 *
 * A PHONE IS NOT LOCALHOST. A phone opening Steve's Mac over the house
 * network sees an address like 192.168.1.20, so the private network ranges
 * (and a .local name) count as local here. They are reachable only from
 * inside that network, never from the public site. This is Tornado Alley's
 * rule, by way of Ember Titans.
 */

/** Whether the page is served from this machine or the house network. */
export function isQaHost(location = (typeof window !== 'undefined' ? window.location : null)) {
    if (!location) return false;
    const host = String(location.hostname || '');
    if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '') return true;
    if (/\.local$/i.test(host)) return true;
    const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
    if (!m) return false;
    const a = Number(m[1]);
    const b = Number(m[2]);
    return a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
}

/** Nothing asked for: the page as a visitor gets it. */
export const NO_QA = Object.freeze({
    lanterns: 0, seed: null, trip: null, opening: true,
    shadows: true, brightness: null, listen: null, stats: false, board: false
});

const LISTEN = ['headphones', 'speakers'];

/** A number from a query value, or null if it is not one. */
function numberOf(value) {
    if (value === null || value === '') return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
}

/**
 * What a local address asks for, from its query string. Anything it does
 * not understand is left as a visitor would have it.
 */
export function qaOptions(search, config) {
    const params = new URLSearchParams(search || '');
    const out = { ...NO_QA };
    const lit = Number(params.get('lanterns'));
    if (Number.isInteger(lit) && lit > 0 && lit <= 5) out.lanterns = lit;
    const seed = numberOf(params.get('seed'));
    if (seed !== null && Number.isInteger(seed) && seed >= 0) out.seed = seed;
    if (params.get('trip') === 'first') out.trip = 'first';
    if (params.get('opening') === 'off') out.opening = false;
    if (params.get('shadows') === 'off') out.shadows = false;
    const brightness = numberOf(params.get('brightness'));
    const B = config.night.brightness;
    if (brightness !== null) out.brightness = Math.max(B.least, Math.min(B.most, brightness));
    if (LISTEN.includes(params.get('listen'))) out.listen = params.get('listen');
    if (params.has('stats')) out.stats = true;
    if (params.has('board')) out.board = true;
    return out;
}

/** Frames per second over a window of `frames` frames taking `seconds`. */
export function fpsOf(frames, seconds) {
    return seconds > 0 ? frames / seconds : 0;
}

/**
 * The readout's lines, from what main.js measured: the frame rate and the
 * slowest frame in the window, the resolution in use against the most the
 * device allows, what was drawn, and how it was drawn. `readout` is the
 * shared resolution part's. `workMs` is the longest the page's own part of a frame
 * took in the window. `all` is the visit so far: `{ frames, seconds, slow, worst,
 * scale, loaded }`, where `slow` is how many frames were longer than a 25th
 * of a second, and `scale` the least of the resolution it came down to.
 */
export function statsLines({ fps, worstMs, readout, calls, triangles, width, height, shadows, mobile, workMs = 0, all = null }) {
    const px = `${Math.round(width * readout.ratio)} x ${Math.round(height * readout.ratio)}`;
    return [
        `${fps.toFixed(1)} fps · worst ${worstMs.toFixed(1)} ms`,
        `ratio ${readout.ratio.toFixed(2)} of ${readout.ceiling.toFixed(2)} · ${px} px`,
        `${calls} draws · ${Math.round(triangles / 1000)}k tris`,
        `shadows ${shadows ? 'on' : 'off'} · ${mobile ? 'phone' : 'desktop'} · page ${workMs.toFixed(1)} ms`,
        ...(all ? [`ALL ${fpsOf(all.frames, all.seconds).toFixed(1)} fps · ${all.slow} slow · worst ${(all.worst * 1000).toFixed(0)} ms · least ${Math.round(all.scale * 100)}% · loaded ${all.loaded.toFixed(1)} s`] : [])
    ];
}
