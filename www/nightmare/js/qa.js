// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * qa.js - the addresses a look is checked at, and how a frame is staged.
 *
 * PURE, so all of it is tested without a browser. main.js does the wiring,
 * and does none of it unless `isQaHost()` says so: a visitor is not meant
 * to find an address that shows the figures standing in the open.
 *
 * THESE ARE THE LOOK PROOF'S (TASKS N0 and N1, PRD 18):
 *
 *   ?proof=1..8       stage one of the proof's frames (config `qa.proof`).
 *                     From N1 the view is free to turn from there. The last
 *                     two are N8's: eyes where the firelight gives out, and
 *                     one of them looking round a trunk
 *   ?yaw= &pitch=     where the view starts, in degrees
 *   ?fuel=            the fire, 0 to 1
 *   ?torch=off        the flashlight off
 *   ?fill=off         no night fill and no fade: pure black past the lights
 *   ?shadows=off      the beam casts none, and no trunk gives cover
 *   ?brightness=      the visitor's brightness setting, before there is a
 *                     card to set it on
 *   ?stats            a readout of the frame rate and what is drawn, for
 *                     the first reading on a phone
 *
 * AND THREE FIGURES TO CHOOSE BETWEEN (2026-12-24, stranger.js):
 *
 *   ?figure=1..3      a nearly human figure in place of the carved ones,
 *                     with a panel to go between the three of them and to
 *                     see each from far off, close, and face to face
 *
 * THE WALK IS THE GAME (Steve, 2026-12-24: "we're good to replace the
 * preview camp fire game with the new walk game play"), so the page's own
 * address is the walk (walk.js), and these go with it:
 *
 *   ?lanterns=3       going on from that many already lit
 *   ?seed=            where they stand, and what is drawn for the walk
 *   ?trip=first       the walk that was the same every time, until 2026-12-26
 *                     (trip.js), for somebody to compare with
 *   ?board            the sound board, with the walk's own voices first
 *
 *   ?seated           THE GAME BEFORE IT, played from the seat, until it is
 *                     taken out. EVERYTHING ELSE BELOW IS THAT ONE'S, and
 *                     does nothing to the walk but `?yaw=` and the like. The
 *                     proof's frames and the three figures are staged in its
 *                     camp, and need no asking.
 *
 * AND THE LISTEN PROOF'S (TASKS N2):
 *
 *   ?board            the sound board (board.js), fetched only when asked
 *   ?listen=          headphones or speakers, chosen ahead of the first
 *                     press, which is still what starts the sound
 *
 * AND THE WHOLE NIGHT'S (TASKS N4):
 *
 *   ?seed=            the night's seed, so a night can be had again
 *   ?lesson=off       a night without the lesson
 *   ?level=           easy, medium or hard, whatever the card says
 *   ?clock=3:10       begin the dark at that hour, so an ending is a
 *                     minute away and not six. `?clock=5:40` is half a
 *                     minute before first light. (With `?fuel=0.05` and
 *                     the wood left alone, a loss is close too.)
 *
 * AND WHAT A VISITOR CAN DO ABOUT THEM (2026-12-13, config `play`). Each
 * is on unless its address turns it off, so a night can be played with
 * and without it:
 *
 *   ?stare=off        the flashlight only makes them wait, as before
 *   ?kinds=off        every one of them is a tall one
 *   ?brands=off       no burning sticks
 *   ?tremor=off       a steady hand
 *   ?hand=off         a log goes on with no hand seen
 *   ?flares=off       no flares to light
 *   ?storm=off        calm air all night: no wind, rain or lightning
 *   ?calls=off        a knock hurries them and leaves the fire alone
 *   ?alarms=off       no owl, no branch, no small animal
 *   ?heart=off        no heartbeat
 *   ?shine=off        no eyes in light too weak to hold them
 *   ?lean=off         nobody looks round a trunk
 *   ?lull=off         the woods are left empty between one of them and the
 *                     next, as they were (2026-12-20)
 *   ?makes=off        every one of them is the whole carving (2026-12-23)
 *   ?point=off        nobody is found pointing behind the seat
 *   ?crawl=off        nobody comes on all fours
 *   ?climb=off        nobody is found up a tree
 *   ?lurch=off        eyes are where they are, and are not seen to come
 *   ?play=off         all of them off at once: the night as it was
 *
 * AND THE LANDSCAPE'S (2026-12-22, config `scenery`), to see the place with
 * and without each part of it:
 *
 *   ?moon=off         no moon, and nothing lit by it
 *   ?clouds=off       a clear sky
 *   ?shrubs=off       no undergrowth
 *   ?leaves=off       every leaf off the trees
 *   ?scenery=off      all four off at once: the woods as they were
 *
 * AND THE ARM'S (2026-12-23). A visitor with an avatar saved puts the log
 * on with that avatar's arm, on the hand it leads with:
 *
 *   ?arm=own          the scene's own arm, whatever is saved
 *   ?arm=left         the arm there would be, from the left
 *   ?arm=right        and from the right, whichever hand the avatar leads
 *                     with (and with none saved, the scene's own arm there)
 *
 * AND THE STORM'S (TASKS N5), for a look or a capture:
 *
 *   ?act=2            begin at the start of the second act (the wind) or
 *   ?act=3            the third (the rain), on whichever night, with the
 *                     lesson left out
 *   ?flare            a flare over the clearing from the moment it is dark,
 *                     and it does not burn down
 *   ?flash            a stroke of lightning held at its height, the same
 *                     way. Nothing can move under either, which is the rule
 *
 * AND THE ENDINGS (TASKS N6):
 *
 *   ?ending=won       begin at 5:40, half a minute before first light,
 *                     with the fire fed and no lesson, so the morning is
 *                     seen
 *   ?ending=lost      begin at 3:10 with the fire out and no lesson, so
 *                     the loss is seen: sit still, and one of them walks
 *                     in from behind
 *   &hold             with either, the ending stops at its height and
 *                     stays: the morning fully up with no card over it and
 *                     the view free, or the one at the seat in the light
 *
 * (The runner-up figure, a mannequin, was drawn beside the carving in N0's
 * stills, and Steve approved the look with the carving in it. It has no
 * address.)
 *
 * A PHONE IS NOT LOCALHOST. A phone opening Steve's Mac over the house
 * network sees an address like 192.168.1.20, so the private network ranges
 * (and a .local name) count as local here. They are reachable only from
 * inside that network, never from the public site. This is Tornado Alley's
 * rule, by way of Ember Titans.
 *
 * A FRAME FINDS ITS OWN CLEAR LINE (`stageProof`). The woods are seeded, so
 * a trunk may stand on any bearing a frame names, and a still of a figure
 * hidden behind a tree proves nothing. Each figure is moved the least it
 * takes, a half degree at a time, to a spot it can stand on and be seen
 * from, and the view follows it where the frame says so.
 */

import { pointAt, bearingOf, standable, blocked } from './woods.min.js';
import { torchPlace, figurePoints } from './light.min.js';
import { leanFor, inSight, perchFor } from './watchers.min.js';

const DEG = Math.PI / 180;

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

/** Nothing asked for: the page as a visitor gets it. `proof` is an index
 *  into the config's frames, or null. Angles are degrees, or null. */
export const NO_QA = Object.freeze({
    proof: null, figure: null, walk: true, lanterns: 0, opening: true, trip: null, yaw: null, pitch: null, fuel: null, brightness: null,
    torch: true, fill: true, shadows: true, stats: false, board: false, listen: null,
    // The night's seed, and whether the lesson is given (TASKS N3).
    seed: null, lesson: true,
    // The night's difficulty, and the hour its dark begins at, in minutes
    // after the midnight before (TASKS N4).
    level: null, clock: null,
    // What a visitor can do about them, each on unless turned off, and an
    // ending to go straight to: 'won' or 'lost'.
    play: Object.freeze({
        stare: true, kinds: true, brands: true, tremor: true, hand: true, flares: true, storm: true, calls: true,
        alarms: true, heart: true, shine: true, lean: true, lull: true,
        falter: true, rush: true, grabs: true, strain: true, pieces: true,
        makes: true, point: true, crawl: true, climb: true, lurch: true
    }),
    // The landscape round the camp, each part of it there unless turned off.
    scenery: Object.freeze({ moon: true, clouds: true, shrubs: true, leaves: true }),
    // Which arm puts the log on: null for the visitor's own (their avatar's,
    // on its leading hand, or the scene's with none saved), `own` for the
    // scene's whatever is saved, `left` or `right` for that side.
    arm: null,
    ending: null,
    // One piece of the fright, alone and a few seconds in (2026-12-20).
    scare: null,
    // Whether that ending stops at its height and stays there (TASKS N7).
    hold: false,
    // The act to begin in, 1 to 3, and whether a flare or a stroke of
    // lightning is held over the night (TASKS N5).
    act: null, flare: false, flash: false
});

/** The switches of config `play`, by name. */
export const PLAY = Object.freeze(['stare', 'kinds', 'brands', 'tremor', 'hand', 'flares', 'storm', 'calls', 'alarms', 'heart', 'shine', 'lean', 'lull',
    'falter', 'rush', 'grabs', 'strain', 'pieces', 'makes', 'point', 'crawl', 'climb', 'lurch']);

/** The parts of config `scenery`, by name. */
export const SCENERY = Object.freeze(['moon', 'clouds', 'shrubs', 'leaves']);

/** The pieces a local address may ask a night for, alone (`?scare=`,
 *  scares.js), and `grab` for one of them at the seat in a few seconds. */
export const SCARES = Object.freeze(['falter', 'blackout', 'silence', 'lure', 'pack', 'twins', 'gutter', 'grab']);

const LISTEN = ['headphones', 'speakers'];

/** What `?arm=` can ask for. */
export const ARMS = Object.freeze(['own', 'left', 'right']);

/**
 * An hour of the night from a query value like `3:10` or `11`, in minutes
 * after the midnight before the night began, or null. Ten and eleven are
 * the evening's, twelve is midnight and one to five are the morning's,
 * since those are the only hours a night has.
 */
export function clockOf(value, clock) {
    const m = /^(\d{1,2})(?::(\d{2}))?$/.exec(String(value || ''));
    if (!m) return null;
    const hour = Number(m[1]);
    const minute = m[2] === undefined ? 0 : Number(m[2]);
    if (minute > 59) return null;
    let day;
    if (hour === 10 || hour === 11) day = hour + 12;
    else if (hour === 12) day = 24;
    else if (hour >= 1 && hour <= 5) day = hour + 24;
    else return null;
    const minutes = day * 60 + minute;
    return minutes >= clock.from && minutes < clock.to ? minutes : null;
}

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
    const proof = numberOf(params.get('proof'));
    if (proof !== null && Number.isInteger(proof) && proof >= 1 && proof <= config.qa.proof.length) out.proof = proof - 1;
    const figure = numberOf(params.get('figure'));
    if (figure === 1 || figure === 2 || figure === 3) out.figure = figure - 1;
    // (A frame held for a look, and the figures', are of the seat's camp.)
    out.walk = !params.has('seated') && out.proof === null && out.figure === null;
    const lit = Number(params.get('lanterns'));
    if (Number.isInteger(lit) && lit > 0 && lit <= 5) out.lanterns = lit;
    if (params.get('opening') === 'off') out.opening = false;
    if (params.get('trip') === 'first') out.trip = 'first';
    const yaw = numberOf(params.get('yaw'));
    if (yaw !== null) out.yaw = Math.max(-360, Math.min(360, yaw));
    const pitch = numberOf(params.get('pitch'));
    if (pitch !== null) out.pitch = Math.max(-config.seat.pitchDown / DEG, Math.min(config.seat.pitchUp / DEG, pitch));
    const fuel = numberOf(params.get('fuel'));
    if (fuel !== null) out.fuel = Math.max(0, Math.min(1, fuel));
    if (params.get('torch') === 'off') out.torch = false;
    if (params.get('fill') === 'off') out.fill = false;
    if (params.get('shadows') === 'off') out.shadows = false;
    const brightness = numberOf(params.get('brightness'));
    const B = config.night.brightness;
    if (brightness !== null) out.brightness = Math.max(B.least, Math.min(B.most, brightness));
    if (params.has('stats')) out.stats = true;
    if (params.has('board')) out.board = true;
    if (LISTEN.includes(params.get('listen'))) out.listen = params.get('listen');
    const seed = numberOf(params.get('seed'));
    if (seed !== null && Number.isInteger(seed) && seed >= 0) out.seed = seed;
    if (params.get('lesson') === 'off') out.lesson = false;
    if (Object.prototype.hasOwnProperty.call(config.levels, params.get('level'))) out.level = params.get('level');
    out.clock = clockOf(params.get('clock'), config.arc.clock);
    const act = numberOf(params.get('act'));
    if (act === 1 || act === 2 || act === 3) out.act = act;
    // (`?flares=off` is another thing: a night with none.)
    out.flare = params.has('flare');
    out.flash = params.has('flash');
    const all = params.get('play') !== 'off';
    out.play = Object.fromEntries(PLAY.map((name) => [name, all && params.get(name) !== 'off']));
    if (ARMS.includes(params.get('arm'))) out.arm = params.get('arm');
    const whole = params.get('scenery') !== 'off';
    out.scenery = Object.fromEntries(SCENERY.map((name) => [name, whole && params.get(name) !== 'off']));
    // AN ENDING, A MINUTE AWAY. Each is only a clock and a fire: the night
    // that follows is the real one, and ends the way a real one does.
    // ONE PIECE OF THE FRIGHT, A FEW SECONDS IN (2026-12-20): `?scare=` and
    // falter, blackout, silence or lure. `grab` is a night with the fire
    // out, so the first of them walks in and is thrown off.
    if (SCARES.includes(params.get('scare'))) {
        out.scare = params.get('scare');
        out.lesson = false;
        if (out.scare === 'grab') out.fuel = 0;
    }
    const ending = params.get('ending');
    if (ending === 'won' || ending === 'lost') {
        out.ending = ending;
        out.hold = params.has('hold');
        // On the night's clock, where an hour is under a minute: twenty
        // minutes to six is half a minute before first light, and ten
        // past three leaves time for one of them to walk in.
        const K = config.arc.clock;
        if (ending === 'won') {
            out.clock = K.to - 20;
            if (out.fuel === null) out.fuel = 1;
        } else {
            out.clock = K.to - 170;
            out.fuel = 0;
        }
        out.lesson = false;
    }
    return out;
}

/**
 * The config as a local address has it: the same, with each of `play`'s and
 * `scenery`'s switches as the address left it. Anything the config has off
 * stays off.
 */
export function playFor(config, qa) {
    const left = (names, base = {}, asked = {}) => Object.fromEntries(names.map((name) => [name, Boolean(base[name]) && asked[name] !== false]));
    return {
        ...config,
        play: left(PLAY, config.play, (qa && qa.play) || {}),
        scenery: left(SCENERY, config.scenery, (qa && qa.scenery) || {})
    };
}

/** Frames per second over a window of `frames` frames taking `seconds`. */
export function fpsOf(frames, seconds) {
    return seconds > 0 ? frames / seconds : 0;
}

/**
 * The readout's lines, from what main.js measured: the frame rate and the
 * slowest frame in the window, the resolution in use against the most the
 * device allows, what was drawn, and how it was drawn. `readout` is the
 * shared resolution part's.
 */
export function statsLines({ fps, worstMs, readout, calls, triangles, width, height, shadows, mobile, motes }) {
    const px = `${Math.round(width * readout.ratio)} x ${Math.round(height * readout.ratio)}`;
    return [
        `${fps.toFixed(1)} fps · worst ${worstMs.toFixed(1)} ms`,
        `ratio ${readout.ratio.toFixed(2)} of ${readout.ceiling.toFixed(2)} · ${px} px`,
        `${calls} draws · ${Math.round(triangles / 1000)}k tris · ${motes} motes lit`,
        `shadows ${shadows ? 'on' : 'off'} · ${mobile ? 'phone' : 'desktop'}`
    ];
}

/** How far a figure may be moved off the bearing a frame names, and by
 *  what step, in degrees. */
export const SEARCH = Object.freeze({ most: 14, step: 0.5 });

/**
 * Whether a figure at a bearing and a range, in radians and meters, stands
 * in the open and can be seen: on ground free of trunks and the tent, with
 * nothing between the eye and its head, and, when `view` is given, nothing
 * between the flashlight and any of the three places its light is measured.
 */
export function inTheOpen(bearing, range, woods, C, view = null) {
    const spot = pointAt(bearing, range);
    if (!standable(spot.x, spot.z, woods)) return false;
    // Its head and shoulders: what a proof frame is composed on.
    const points = figurePoints(spot, C).slice(0, 3);
    const eye = { x: 0, y: C.seat.eyeHeight, z: 0 };
    if (blocked(eye, points[0], woods)) return false;
    if (view) {
        const from = torchPlace(view.yaw, view.pitch, C);
        for (const point of points) if (blocked(from, point, woods)) return false;
    }
    return true;
}

/**
 * The nearest turn off `bearing`, in radians, at which a figure `range`
 * meters out stands in the open: 0 if it already does, else the smallest
 * step either way that works, or 0 again if none within `SEARCH.most` does.
 * With `view` the view is taken to turn by the same amount.
 */
export function clearTurn(bearing, range, woods, C, view = null) {
    const steps = Math.round(SEARCH.most / SEARCH.step);
    for (let i = 0; i <= steps; i++) {
        for (const side of i === 0 ? [1] : [1, -1]) {
            const turn = side * i * SEARCH.step * DEG;
            const seen = view ? { yaw: view.yaw + turn, pitch: view.pitch } : null;
            if (inTheOpen(bearing + turn, range, woods, C, seen)) return turn;
        }
    }
    return 0;
}

/**
 * One of them behind a trunk and looking round it, as near a bearing as
 * these woods allow (`behind` is a frame's: `{ bearing, from, to }`, degrees
 * and meters). `{ x, z, pose }`, or null if no trunk will do: it must stand
 * on clear ground with its body hidden from the seat and its face in plain
 * sight.
 */
export function behindTrunk(behind, woods, C) {
    const eye = { x: 0, y: C.seat.eyeHeight, z: 0 };
    const off = (trunk) => Math.abs(Math.atan2(Math.sin(bearingOf(trunk.x, trunk.z) - behind.bearing * DEG), Math.cos(bearingOf(trunk.x, trunk.z) - behind.bearing * DEG)));
    const trunks = woods.trunks.filter((trunk) => {
        const range = Math.hypot(trunk.x, trunk.z);
        return range >= behind.from && range <= behind.to;
    }).sort((a, b) => off(a) - off(b));
    for (const trunk of trunks) {
        const range = Math.hypot(trunk.x, trunk.z);
        const back = range + trunk.radius + C.watch.margin + 0.15;
        // Nearly square behind it, a hand to one side or the other.
        for (const aside of [0.14, -0.14]) {
            const x = trunk.x / range * back - trunk.z / range * aside;
            const z = trunk.z / range * back + trunk.x / range * aside;
            const pose = leanFor({ x, z }, C, woods);
            if (!pose || !standable(x, z, woods, C.watch.margin)) continue;
            const points = figurePoints({ x, z, pose }, C);
            const hidden = blocked(eye, { x, y: 1.2, z }, woods);
            if (hidden && !blocked(eye, points[0], woods) && !inSight({ x, z }, C, woods)) return { x, z, pose };
        }
    }
    return null;
}

/**
 * One of them up a tree, as near a bearing as these woods allow (`perch` is
 * a frame's: `{ bearing, size }`, degrees and its size): `{ x, z, up, pose,
 * size }`, where a night would have put it (watchers.js `perchFor`), or
 * null if no trunk will do.
 */
export function upTrunk(perch, woods, C) {
    const B = C.watch.climb;
    if (!B) return null;
    const off = (trunk) => Math.abs(Math.atan2(Math.sin(bearingOf(trunk.x, trunk.z) - perch.bearing * DEG), Math.cos(bearingOf(trunk.x, trunk.z) - perch.bearing * DEG)));
    const size = perch.size > 0 ? perch.size : 1;
    for (const trunk of [...woods.trunks].sort((a, b) => off(a) - off(b))) {
        const found = perchFor({ x: trunk.x, z: trunk.z }, { size }, [], C, woods, () => 0, () => true);
        if (found && Math.hypot(found.x - trunk.x, found.z - trunk.z) < 1) return { ...found, pose: B.pose, size };
    }
    return null;
}

/**
 * A frame of the config's, staged in these woods:
 * `{ name, yaw, pitch, fuel, torch, dim, flare, flash, figures }`, angles
 * in radians now, `dim` the share of its strength the flashlight is at, and
 * each figure `{ x, z, bearing, range, pose, leg, seed }`.
 * `overrides` is `qaOptions`'s: a yaw, a pitch, a fuel or a flashlight
 * asked for by the address win over the frame's own.
 */
export function stageProof(frame, woods, C, overrides = NO_QA) {
    let yaw = frame.yaw * DEG;
    const pitch = frame.pitch * DEG;
    const figures = frame.figures.map((figure, i) => {
        const follows = frame.follow && i === 0;
        const bearing = figure.bearing * DEG;
        const turn = clearTurn(bearing, figure.range, woods, C, follows ? { yaw, pitch } : null);
        if (follows) yaw += turn;
        const spot = pointAt(bearing + turn, figure.range);
        return {
            x: spot.x, z: spot.z, bearing: bearing + turn, range: figure.range,
            pose: figure.pose, leg: figure.leg || null, seed: 1009 + i * 7919,
            // Which of the carvings it is, and its size, if the frame says.
            ...(figure.make ? { make: figure.make } : {}), ...(figure.size ? { size: figure.size } : {})
        };
    });
    // The one behind a trunk is wherever there is a trunk for it, and the
    // view goes to it.
    const found = frame.behind ? behindTrunk(frame.behind, woods, C) : null;
    if (found) {
        yaw = bearingOf(found.x, found.z);
        figures.push({ ...found, bearing: yaw, range: Math.hypot(found.x, found.z), leg: null, seed: 1009 });
    }
    // And the one up a tree is on whichever trunk will have it, with the
    // view raised to it.
    const perched = frame.perch ? upTrunk(frame.perch, woods, C) : null;
    let pitched = pitch;
    if (perched) {
        yaw = bearingOf(perched.x, perched.z);
        pitched = Math.atan2(perched.up + C.figure.height * perched.size * 0.3 - C.seat.eyeHeight, Math.hypot(perched.x, perched.z));
        figures.push({ ...perched, bearing: yaw, range: Math.hypot(perched.x, perched.z), leg: null, seed: 1009 + 2 * 7919, make: frame.perch.make || 'whole' });
    }
    return {
        name: frame.name,
        yaw: overrides.yaw !== null ? overrides.yaw * DEG : yaw,
        pitch: overrides.pitch !== null ? overrides.pitch * DEG : pitched,
        fuel: overrides.fuel !== null ? overrides.fuel : frame.fuel,
        torch: overrides.torch !== false,
        dim: frame.dim === undefined ? 1 : frame.dim,
        flare: Boolean(frame.flare),
        flash: Boolean(frame.flash),
        figures
    };
}
