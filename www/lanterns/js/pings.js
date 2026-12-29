// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * pings.js - what Five Lanterns tells the site's usage log.
 *
 * THE SHARED PART SENDS THE PING, THIS FILE DECIDES WHAT IS IN IT, as Ember
 * Titans' pings.js does, by the same names. Every ping goes out through
 * www/shared/js/telemetry-1.0.0.js, which adds the scene, the language, whether
 * this is a phone, and the visit's proof-of-work hash.
 *
 * ONLY THE FIELDS THE LOG KEEPS. The production log writes `kind`, `outcome`,
 * `seconds`, `saved` and `destroyed`, and ANY OTHER NAME IS DROPPED WITHOUT A
 * WORD. Here they are:
 *
 *   session-start  kind touch or desktop
 *   begin-intro    the first press, which is the opening (opening.js). Kind how
 *                  they listen (speakers, headphones, none)
 *   begin-run      the opening is over and the walk begins: they wake in the
 *                  cabin. Kind the same. WITH A begin-intro AND NO begin-run,
 *                  THEY LEFT DURING THE OPENING (Steve, 2026-12-28), so to start
 *                  over from a pause in it is one of these and not a restart
 *   play-again, continue, restart
 *                  kind the same, and saved the lanterns lit already, if any.
 *                  There is no opening to any of them
 *   lantern-lit    saved the lanterns lit, this one with them, and seconds how
 *                  far into that try it was. (`run-ended` has the count too, but
 *                  whoever closes the page on the way never sends one of those.
 *                  Steve, 2026-12-28.)
 *   run-ended      outcome won or lost, kind who reached them (her, smile,
 *                  blind), seconds that try took, saved the lanterns lit
 *   pause          kind button or key
 *   resume         kind away, if she had come while the page was left
 *   sound          kind on or off
 *   clip-start     kind what the trail camera shows (caught, home, close)
 *   clip-share, image-share
 *                  kind the same, outcome shared, cancelled or saved
 *   share          kind how the link went, outcome what the camera shows
 *   explore-site   kind the card it was pressed on (start, pause, end), or next
 *                  for the game offered to whoever made it back
 *   make-avatar
 *   session-end    seconds, outcome runs=2&won=1
 *
 * ONE ACTION, ONE PING, AND NOTHING PER STEP, per look or per fright. A pause
 * nobody asked for (a tab that was hidden) is not one.
 *
 * NOTHING OF WHAT THEIR AVATAR IS LIKE, EVER. (That they went to make one is
 * sent, and it is offered only to somebody who has none.)
 *
 * Whatever is added here is public (www/steve shows it), and so is written on
 * privacy.html first (tests/lanterns-pings, tests/privacy).
 */
import { track, trackFinal } from '../../shared/js/telemetry-1.0.0.min.js';

/** The names the log keeps, besides the action and what the shared part adds. */
export const LOGGED = Object.freeze(['kind', 'outcome', 'seconds', 'saved', 'destroyed']);

/** One ping's parameters: the logged names that have something in them, and
 *  nothing else. Nought is an answer. Seconds keep one decimal, and the counts
 *  are whole. */
export function paramsOf(detail = {}) {
    const out = {};
    for (const key of LOGGED) {
        const value = detail[key];
        if (value === undefined || value === null || value === '') continue;
        if (typeof value !== 'number') out[key] = String(value);
        else if (Number.isFinite(value)) out[key] = String(key === 'seconds' ? Math.round(value * 10) / 10 : Math.round(value));
    }
    return out;
}

/** A try's end, from the walk (walk.js) as it is at that moment. */
export function runEnded(walk) {
    const won = walk.phase === 'home';
    return { kind: won ? '' : walk.by, outcome: won ? 'won' : 'lost', seconds: walk.time, saved: walk.leg };
}

/**
 * The game's pings. `send` and `sendFinal` are the shared part's (a test brings
 * its own), `throttle` the milliseconds there are to be between two of an
 * action and kind, and `now` a clock in milliseconds.
 */
export function createPings({ send = track, sendFinal = trackFinal, throttle = {}, now = () => Date.now() } = {}) {
    const last = new Map();
    let began = null;
    let over = false;
    let runs = 0;
    let won = 0;

    /** One thing the visitor did. */
    function ping(action, detail = {}) {
        const gap = throttle[action];
        if (gap) {
            const key = `${action}:${detail.kind}`;
            const at = now();
            if (last.has(key) && at - last.get(key) < gap) return;
            last.set(key, at);
        }
        send(action, paramsOf(detail));
    }

    return {
        ping,
        /** The same, from a page on its way out, which cancels the other kind. */
        pingFinal(action, detail = {}) {
            sendFinal(action, paramsOf(detail));
        },
        /** The visit begins, once. */
        start(kind) {
            if (began !== null) return;
            began = now();
            ping('session-start', { kind });
        },
        /** A try is over, one way or the other. */
        ended(walk) {
            const detail = runEnded(walk);
            runs += 1;
            if (detail.outcome === 'won') won += 1;
            ping('run-ended', detail);
        },
        /** The visit is over: the page hidden or put away. Once. */
        end() {
            if (over || began === null) return;
            over = true;
            sendFinal('session-end', paramsOf({ seconds: (now() - began) / 1000, outcome: `runs=${runs}&won=${won}` }));
        }
    };
}
