// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * qa.js - screenshot states, on a local server only.
 *
 * Steve's QA is screenshot-driven, and most of what needs looking at is a
 * moment that is hard to reach by playing: a titan exactly at the fog line,
 * a titan at the standing spot with the gun raised. So the page's address
 * can name the moment, and the orchestrator holds it.
 *
 *   ?pose=walker&d=380          one titan, mid-stride, frozen at 380 meters
 *   ?pose=apex&d=110&look=up    the same, with the gun raised to its head
 *   ?stage=lights               a titan held at a stage of its arrival
 *                               (lights, silhouette, emerged)
 *   ?walk=strider               the loop, with another kind of titan
 *   ?fog=on                     the fog as it was until 2026-11-24, a bank
 *                               on the field with the city over it (the
 *                               game's own lights are not dimmed for it)
 *   ?fog=off                    the fog pushed away, which is the default
 *   ?fog=thin                   the fog thinned and pushed far out instead,
 *                               to set beside the bank it is by default
 *   ?stats                      a readout of what the last frame cost
 *   ?t=75&difficulty=medium     a real run, started that many seconds in
 *                               with nobody having fired (two titans out)
 *   ?card=pause                 a card held open: briefing, pause, settings
 *   ?end=won                    the end card, with sample numbers (won, lost)
 *   ?strike                     a run with an air strike called at once, on
 *                               the spot the nearest titan will have walked
 *                               to when it lands
 *   ?strike=9.5                 the same, HELD that many seconds after the
 *                               call (10 is the landing), with the gun free
 *                               to look round the stopped moment
 *   ?weapon=rockets             a run with the rockets already in hand
 *   ?weapon=rockets&shot=0.1    the same, fired at the nearest titan for
 *                               that many seconds and then HELD, so a shot
 *                               that lasts half a second can be captured
 *   ?death=head                 a titan dying, over and over: by a shot to
 *                               the head (it topples), to a knee (it
 *                               crumples) or by a blast (it is thrown), and
 *                               then crumbling. With ?pose= for another kind
 *   ?rise=apex                  a titan climbing out of the ground, over and
 *                               over: it climbs, walks three steps, and the
 *                               next one climbs (walker, strider, brute, apex)
 *   ?weather=0.8                the storm held at that point of its arc: 0
 *                               is the opening dusk and 1 the storm proper
 *   ?flash                      a stroke of lightning HELD at its brightest,
 *   ?flash=0.15                 or that many seconds in, in the storm's own
 *                               light unless ?weather= says otherwise
 *   ?ambient=high               how much background there is: off, low, mid
 *                               or high, while its strength is being chosen
 *   ?wheel=far                  the wheel at the other of its two places
 *   ?zoom=2.5                   the sight held at a zoom, from 1 to 3
 *   ?yaw=-65                    the gun turned that many degrees as the page
 *                               opens and as a run begins (a minus is left),
 *                               for a look at a flank
 *                               (near, far), while its place is being chosen
 *   ?sound=on                   the sound's boxes ticked as the page opens.
 *                               A browser still plays nothing until a press,
 *                               so it is heard from Take your post on
 *   ?board                      the sound board: every voice alone, at the
 *                               gun or at three distances, and a few short
 *                               sequences to judge by ear (board.js)
 *   ?navy                       the warship firing on its own schedule
 *                               whether or not a titan is out, its first
 *                               salvo a second in (turn left to see it)
 *   ?bombers                    the first flight of bombers setting out a
 *                               second in (look up and behind, then ahead)
 *   ?depot                      that first flight at once, and one that
 *                               sets off a fuel depot beyond the city: its
 *                               bombs land about 28 s in, the depot at 34
 *   ?drop                       the first drop of paratroopers at once,
 *                               over the other fight (look up and left)
 *   ?farfight                   the other fight's first titan climbing out
 *                               of the city at once, and ?farfight=60 that
 *                               many seconds into its bout as the page
 *                               opens (up to 999)
 *   ?intro=6                    the opening HELD that many seconds in (to a
 *                               tenth, up to its end), to be captured. Skip
 *                               or Escape lets it go to the briefing
 *   ?intro                      the opening played whatever else the address
 *                               says, calmer effects included
 *   ?intro=off                  no opening: the briefing at once
 *   ?ending=won                 a run decided at once, on its last titan, and
 *                               its ending shot played (T9b)
 *   ?ending=won&at=6            the same, HELD that many seconds in (to a
 *                               tenth); Skip or Escape goes on to the card
 *   ?ending=lost                a run on its way, a few titans felled and the
 *                               first at the line, and the line falls: the
 *                               loss's shot played (T9c). `&at=` holds it
 *   ?ending=lost&felled=0       the same with that many felled (up to one
 *                               fewer than the difficulty's titans)
 *   ?entrance                   a run of the difficulty's Apex alone, released
 *                               at once, the gun live: its entrance (T9d)
 *   ?ending=lost&range=500      the line falls while the nearest titan is
 *                               still that many meters out, so it has that
 *                               far to charge
 *
 * THE OPENING PLAYS ON EVERY PAGE LOAD (TASKS T9a), and an address that opens
 * on something else, or holds the setting to look at it (every option here
 * but the opening's own, the readout, the sound and the difficulty), skips
 * it, since each of those was written for the page as it opens
 * (`opensElsewhere`).
 *
 * A PHONE IS NOT LOCALHOST. A phone opening Steve's Mac over the house
 * network sees an address like 192.168.1.20, so the private network ranges
 * (and a .local name) count as local here. They are reachable only from
 * inside that network, never from the public site. This is Tornado Alley's
 * rule (www/tornado/js/perf.js), copied.
 *
 * PURE, so all of it is tested without a browser. main.js does the wiring,
 * and does none of it unless `isQaHost()` says so: a visitor is not meant to
 * find an address that skips the game.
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
    pose: null, distance: null, look: null, stage: null, walk: null, fog: true, stats: false, frozen: false,
    start: null, difficulty: null, card: null, end: null, strike: null, weapon: null, shot: null,
    weather: null, flash: null, wheel: null, thin: false, ambient: null, fogOn: false, death: null, rise: null,
    zoom: null, yaw: null, sound: false, board: false, navy: false, bombers: false, depot: false, drop: false, farfight: null, intro: null,
    ending: null, entrance: null
});

const DIFFICULTIES = ['easy', 'medium', 'hard', 'chaos'];
const CARDS = ['briefing', 'pause', 'settings'];
const ENDS = ['won', 'lost'];
const WEAPONS = ['rockets'];
const WHEELS = ['near', 'far'];
const STRENGTHS = ['off', 'low', 'mid', 'high'];
const DEATHS = ['head', 'knee', 'blast'];
const oneOf = (list, value) => (list.includes(value) ? value : null);

/**
 * What the address asks for. Anything it does not understand is ignored, so
 * a mistyped address is the ordinary page and never a broken one.
 */
export function qaOptions(search, config) {
    const params = new URLSearchParams(search || '');
    const kinds = Object.keys(config.titans.kinds);
    const kindOf = (name) => (name !== null && kinds.includes(name) ? name : null);

    const stage = params.get('stage');
    const staged = stage !== null && Object.prototype.hasOwnProperty.call(config.qa.stage, stage) ? stage : null;
    let pose = kindOf(params.get('pose'));
    let distance = null;
    const death = oneOf(DEATHS, params.get('death'));
    if (staged) {
        // A stage is a walker at that stage's distance.
        pose = pose || 'walker';
        distance = config.qa.stage[staged];
    } else if (death && !/^\d+(\.\d+)?$/.test(params.get('d') || '')) {
        // A death is a walker, or the kind asked for, near enough to watch.
        pose = pose || 'walker';
        distance = config.qa.death.range;
    } else if (pose) {
        // Digits only: Number('') is 0, and an empty ?d= is not a request to
        // stand a titan on the gun.
        const raw = params.get('d');
        const asked = raw !== null && /^\d+(\.\d+)?$/.test(raw) ? Number(raw) : config.stages.emerged;
        distance = Math.max(40, Math.min(config.stages.release, asked));
    }

    return {
        pose,
        distance,
        look: params.get('look') === 'up' ? 'up' : null,
        stage: staged,
        walk: kindOf(params.get('walk')),
        fog: params.get('fog') !== 'off',
        stats: params.has('stats'),
        frozen: pose !== null,
        // A run begun this many seconds in. Whole seconds, and not so many
        // that a mistyped address stalls the page stepping through them.
        start: /^\d{1,3}$/.test(params.get('t') || '') ? Math.min(600, Number(params.get('t'))) : null,
        difficulty: oneOf(DIFFICULTIES, params.get('difficulty')),
        card: oneOf(CARDS, params.get('card')),
        end: oneOf(ENDS, params.get('end')),
        strike: strikeOf(params),
        weapon: oneOf(WEAPONS, params.get('weapon')),
        // Seconds of fire before the moment is held: to a tenth, and no
        // more than ten. It means nothing without a weapon.
        shot: oneOf(WEAPONS, params.get('weapon')) && /^\d(\.\d)?$|^10$/.test(params.get('shot') || '')
            ? Number(params.get('shot')) : null,
        weather: weatherOf(params, config),
        flash: flashOf(params, config),
        wheel: oneOf(WHEELS, params.get('wheel')),
        thin: params.get('fog') === 'thin',
        ambient: oneOf(STRENGTHS, params.get('ambient')),
        // The fog asked for by name. `thin` is a fog too.
        fogOn: params.get('fog') === 'on' || params.get('fog') === 'thin',
        death,
        // A climb, watched over and over. Not with a posed titan.
        rise: pose ? null : kindOf(params.get('rise')),
        // The sight held at a zoom, inside the lens's own limits.
        zoom: /^\d(\.\d)?$/.test(params.get('zoom') || '')
            ? Math.max(config.lens.zoom.min, Math.min(config.lens.zoom.max, Number(params.get('zoom')))) : null,
        // The gun turned this many degrees to the right (or, with a minus,
        // to the left) as the page opens and as a run begins, for a look
        // at a flank. Held to the seat's own limit.
        yaw: /^-?\d{1,2}$/.test(params.get('yaw') || '')
            ? Math.max(-config.seat.yawLimit, Math.min(config.seat.yawLimit, Number(params.get('yaw')) * Math.PI / 180)) : null,
        // The sound chosen for the visitor, which a press still has to
        // start, and the board.
        sound: params.get('sound') === 'on',
        board: params.has('board'),
        // The warship and the bombers, at once.
        navy: params.has('navy'),
        bombers: params.has('bombers'),
        // The first flight of bombers at once, and one that sets off a
        // fuel depot (raids.js).
        depot: params.has('depot'),
        // The first drop of paratroopers at once (drops.js).
        drop: params.has('drop'),
        // The other fight: at once, or that many seconds in.
        farfight: params.has('farfight') ? (/^\d{1,3}$/.test(params.get('farfight') || '') ? Number(params.get('farfight')) : 0) : null,
        // The Apex's entrance (TASKS T9d): a run of the difficulty's Apex
        // alone, released at once.
        entrance: params.has('entrance') ? true : null,
        intro: introOf(params, config),
        ending: endingOf(params)
    };
}

/** `?ending=won` or `?ending=lost` plays that ending, `&at=6` holds it that
 *  many seconds in, a loss's `&felled=2` says how many titans it fells
 *  first, and its `&range=500` how far out the nearest is when the line
 *  falls: `{ kind, hold, felled, range }`, or null. */
function endingOf(params) {
    const kind = oneOf(['won', 'lost'], params.get('ending'));
    if (!kind) return null;
    const raw = params.get('at') || '';
    const felled = params.get('felled') || '';
    const range = params.get('range') || '';
    return {
        kind,
        hold: /^\d{1,2}(\.\d)?$/.test(raw) ? Number(raw) : null,
        // (A loss only: how many titans it fells on the way, 0 to 99, and
        // how far out the nearest is, 100 to 699 meters.)
        felled: kind === 'lost' && /^\d{1,2}$/.test(felled) ? Number(felled) : null,
        range: kind === 'lost' && /^[1-6]\d\d$/.test(range) ? Number(range) : null
    };
}

/** `?intro=6` holds the opening at that moment, `?intro` plays it, and
 *  `?intro=off` skips it: `{ hold }` (seconds, or null), false, or null when
 *  the address says nothing. */
function introOf(params, config) {
    if (!params.has('intro')) return null;
    const raw = params.get('intro') || '';
    if (raw === 'off') return false;
    return { hold: /^\d{1,2}(\.\d)?$/.test(raw) ? Math.min(config.intro.length, Number(raw)) : null };
}

/** The options that open the page on something else, or hold the setting
 *  to be looked at: each skips the opening. The opening's own, the
 *  readout, the sound, the board and the difficulty do not. */
const ELSEWHERE = ['pose', 'stage', 'walk', 'start', 'card', 'end', 'strike', 'weapon', 'weather', 'flash', 'wheel',
    'ambient', 'death', 'rise', 'zoom', 'yaw', 'farfight', 'ending', 'entrance'];

/** Whether the address opens the page on something other than the opening. */
export function opensElsewhere(qa) {
    return ELSEWHERE.some((key) => qa[key] !== null && qa[key] !== undefined)
        || qa.navy || qa.bombers || qa.depot || qa.drop || qa.fogOn || qa.thin || qa.fog === false;
}

/** `?flash` holds a stroke at the config's moment, and `?flash=0.15` that
 *  many seconds in: to a hundredth, and under a second. */
function flashOf(params, config) {
    if (!params.has('flash')) return null;
    const raw = params.get('flash') || '';
    return /^0(\.\d{1,2})?$/.test(raw) ? Number(raw) : config.qa.flash;
}

/** Where on the storm's arc the look is held, 0 to 1, or null to let it run.
 *  A held flash with nothing said of the weather is seen in the storm. */
function weatherOf(params, config) {
    const raw = params.get('weather');
    if (raw !== null && /^(0(\.\d{1,2})?|1(\.0{1,2})?)$/.test(raw)) return Number(raw);
    return flashOf(params, config) !== null ? 1 : null;
}

/** `?strike` is `{ hold: null }`, and `?strike=9.5` holds the moment that
 *  many seconds after the call, to a tenth and no more than twenty. */
function strikeOf(params) {
    if (!params.has('strike')) return null;
    const raw = params.get('strike') || '';
    return { hold: /^\d{1,2}(\.\d)?$/.test(raw) ? Math.min(20, Number(raw)) : null };
}

/**
 * Where the screenshot strike is aimed: `{ yaw, pitch, x, z }`, the point on
 * the plain the nearest living titan will have walked to when the strike
 * lands, or a spot straight ahead when the plain is empty. A titan does not
 * walk past its own standing spot, and the gun cannot mark nearer than the
 * radio allows.
 */
export function strikeSpot(titans, config) {
    const air = config.radio.air;
    let range = config.qa.strike.ahead;
    let bearing = 0;
    const nearest = titans.slice().sort((a, b) => a.range - b.range)[0];
    if (nearest) {
        const lane = nearest.lane;
        const pace = nearest.build.step * nearest.speed / nearest.build.stepSeconds;
        const walked = Math.min(lane.length, nearest.walked + pace * air.delay);
        const x = lane.from.x + lane.dir.x * walked;
        const z = lane.from.z + lane.dir.z * walked;
        range = Math.hypot(x, z);
        bearing = Math.atan2(x, -z);
    }
    range = Math.max(air.nearest, Math.min(air.farthest, range));
    return {
        yaw: bearing,
        pitch: -Math.atan2(config.seat.eyeHeight, range),
        x: range * Math.sin(bearing),
        z: -range * Math.cos(bearing)
    };
}

/** Frames per second over a window of `frames` frames taking `seconds`. */
export function fpsOf(frames, seconds) {
    return seconds > 0 ? frames / seconds : 0;
}

/** The readout's lines, from what main.js measured. */
export function statsLines({ fps, readout, calls, triangles, width, height, range, stage }) {
    const px = `${Math.round(width * readout.ratio)} x ${Math.round(height * readout.ratio)}`;
    return [
        `${fps.toFixed(1)} fps · ${readout.frameMs.toFixed(1)} ms`,
        `ratio ${readout.ratio.toFixed(2)} of ${readout.ceiling.toFixed(2)} · ${px} px`,
        `${calls} draws · ${Math.round(triangles / 1000)}k tris`,
        `titan ${Math.round(range)} m · ${stage}`
    ];
}
