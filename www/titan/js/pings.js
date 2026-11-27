// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * pings.js - what Titan Defense tells the site's usage log (TASKS T12,
 * PLANNING 14.4).
 *
 * THE SHARED PART SENDS THE PING, THIS FILE DECIDES WHAT IS IN IT, the way
 * www/xo's telemetry.js does. Every ping goes out through
 * www/shared/js/telemetry-1.0.0.js, which adds the scene, the language,
 * whether this is a phone, and the visit's proof-of-work hash.
 *
 * ONLY THE FIELDS THE LOG KEEPS. The production log (specs/nginx-config.txt,
 * `log_format scenexp_api`) writes `kind`, `outcome`, `seconds`, `saved` and
 * `destroyed` and nothing else, and ANY OTHER NAME IS DROPPED WITHOUT A WORD
 * (Earth Defense's `device`, `id`, `method` and `cause` all are). So
 * `paramsOf` passes those five and no others, and tests/titan-pings holds it.
 * `kind` is one short word worth counting (a difficulty, a radio call, how a
 * share went), `outcome` a result (or a few counts as one query string, the
 * way X's and O's sends its plays), `seconds` a duration.
 *
 * ONE ACTION, ONE PING, AND NOTHING PER SHOT. A run is a begin and an end,
 * and what happened in between (titans felled, the gun's health left) rides
 * on the end. The radio's calls are each pinged, because each is a choice
 * the visitor made and there are few of them. The two things somebody can
 * press faster than nginx's limit allows (two a second, a burst of twenty),
 * the sound and the radio, are held to one ping a second per kind.
 *
 * NOTHING ABOUT THE AVATAR, EVER (the cameo part's rule): no ping says
 * whether one is in the trench.
 *
 * AND IT MUST NEVER COST THE GAME ANYTHING. The shared part is fire and
 * forget and swallows its own errors.
 */
import { track, trackFinal } from '../../shared/js/telemetry-1.0.0.min.js';

/** The names the log keeps (besides the action and what the shared part
 *  adds), in its order. */
export const LOGGED = Object.freeze(['kind', 'outcome', 'seconds', 'saved', 'destroyed']);

/** A set of fields as one query string, in the order given, skipping any
 *  with nothing to say. `0` and `false` are answers, not blanks. */
export function queryOf(fields = {}) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(fields)) {
        if (value === undefined || value === null || value === '') continue;
        query.append(key, String(value));
    }
    return query.toString();
}

/**
 * The query parameters for one ping: the logged names that have something
 * in them and nothing else. `outcome` may be a word or an object (sent as
 * one query string); `seconds` keeps one decimal; `saved` and `destroyed`
 * are whole numbers.
 */
export function paramsOf(detail = {}) {
    const out = {};
    for (const key of LOGGED) {
        const value = detail[key];
        if (value === undefined || value === null || value === '') continue;
        if (key === 'outcome' && typeof value === 'object') {
            const query = queryOf(value);
            if (query) out.outcome = query;
        } else if (typeof value === 'number') {
            if (!Number.isFinite(value)) continue;
            out[key] = String(key === 'seconds' ? Math.round(value * 10) / 10 : Math.round(value));
        } else {
            out[key] = String(value);
        }
    }
    return out;
}

/**
 * A RUN'S END, as one ping's detail: the difficulty, won or lost, how long
 * it ran, how many titans were felled (`destroyed`), and the gun's health
 * left as a share in hundredths (`saved`), from the rules' result.
 */
export function runEnded(result) {
    return {
        kind: result.difficulty,
        outcome: result.result,
        seconds: Math.round(result.time),
        destroyed: result.felled,
        saved: Math.round(Math.max(0, Math.min(1, result.left === undefined ? 0 : result.left)) * 100)
    };
}

/**
 * The game's pings. `send` and `sendFinal` are the shared part's (a test
 * brings its own), `throttle` milliseconds by action, `now` a clock in
 * milliseconds. The visit is counted here: when it started, the runs
 * finished in it, and how many of them were won.
 */
export function createPings({ send = track, sendFinal = trackFinal, throttle = {}, now = () => Date.now() } = {}) {
    const last = new Map();
    const visit = { start: null, ended: false, runs: 0, won: 0 };

    /** Whether `action` of `kind` may go now: once per gap, per kind, for
     *  the actions with a gap. */
    function may(action, kind, at) {
        const gap = throttle[action];
        if (!gap) return true;
        const key = `${action}:${kind === undefined ? '' : kind}`;
        const was = last.get(key);
        if (was !== undefined && at - was < gap) return false;
        last.set(key, at);
        return true;
    }

    /** One thing the visitor did. Returns whether it was sent. */
    function ping(action, detail = {}) {
        if (!may(action, detail.kind, now())) return false;
        send(action, paramsOf(detail));
        return true;
    }

    return {
        ping,
        /** The same, for a page on its way out (sendBeacon). */
        pingFinal(action, detail = {}) {
            sendFinal(action, paramsOf(detail));
        },
        /** The visit begins: once, whatever calls it twice. */
        start(kind) {
            if (visit.start !== null) return;
            visit.start = now();
            ping('session-start', { kind });
        },
        /** A run is over (the rules' result, with `left` its health). */
        ended(result) {
            visit.runs += 1;
            if (result.result === 'won') visit.won += 1;
            ping('run-ended', runEnded(result));
        },
        /** The visit is over: the page hidden or put away. Once. */
        end() {
            if (visit.ended || visit.start === null) return;
            visit.ended = true;
            sendFinal('session-end', paramsOf({
                seconds: (now() - visit.start) / 1000,
                outcome: { runs: visit.runs, won: visit.won }
            }));
        },
        visit
    };
}
