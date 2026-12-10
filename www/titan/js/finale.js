// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * finale.js - the ending shots, as timelines (TASKS T9b, PRD 13.1).
 *
 * ENTIRELY PURE: a function from the ending's seconds to what main.js does
 * with them. Everything seen is the game's own: the last titan's fall (the
 * rules'), the storm (weather.js) run back out, the soldiers' cheer, the
 * transport every felled titan sends, and the camera on the opening's own
 * kind of curve (intro.js `curveAt`), run the other way.
 *
 * A WIN, about nine and a half seconds:
 *
 *   the last fall     the killing blow, then the world in slow motion for
 *                     a second and more (`pace`), easing back, while the
 *                     HUD fades away and the line cheers
 *   the storm breaks  the storm runs back to the opening's dusk, and on
 *                     past it to a clear blue day with white clouds
 *                     (`clear`), the sun out; star shells go up from the
 *                     trench and burst over the airfield
 *   the pull out      the camera follows the fall down to where it lies,
 *                     rests on it, and then runs the opening's push in
 *                     backward: up out of the seat, back over the line,
 *                     the felled titan lying in its lane and the last
 *                     transports climbing into a clear sky; the end card
 *                     comes up over that frame
 *
 * A LOSS, about six seconds (`lostAt`, charge.js), all from the seat: the
 * mount gives way under the last blow, and the nearest titan turns to the
 * gun and charges it, rears up over the berm and brings its foot down on
 * the lens. Dark at once, and the card.
 *
 * IT BEGINS WHERE THE VISITOR WAS LOOKING. The first key is the seat, aimed
 * as the gun was at the kill (`from`: yaw, pitch and the sight's zoom), so
 * the shot starts on the frame they were already watching and nothing cuts.
 *
 * UNDER CALMER EFFECTS, OR REDUCED MOTION, IT IS A STILL: the camera stays
 * where it was, nothing is slowed, nothing is thrown, and the storm clears
 * and the card comes up over the same frame, on the old two and a half
 * seconds (`calm`).
 */

import { curveAt, aimAt } from './intro.min.js';
import { chestAt } from './charge.min.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (u) => {
    const t = clamp01(u);
    return t * t * (3 - 2 * t);
};

/** A point 1,000 meters along an aim from `eye`. */
export function lookFrom(eye, yaw, pitch) {
    const flat = Math.cos(pitch);
    return [eye[0] + Math.sin(yaw) * flat * 1000, eye[1] + Math.sin(pitch) * 1000, eye[2] - Math.cos(yaw) * flat * 1000];
}

/**
 * The world's pace `t` seconds into the ending: a share of real time, from
 * the keys `[seconds, share]`, eased between them. 1 before the first key's
 * share takes over is never: the first key is the kill.
 */
export function paceAt(t, keys) {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
        const [t1, v1] = keys[i];
        if (t < t1) {
            const [t0, v0] = keys[i - 1];
            return v0 + (v1 - v0) * smooth((t - t0) / (t1 - t0));
        }
    }
    return keys[keys.length - 1][1];
}

/**
 * How far the storm has gone `t` seconds in, as the two numbers main.js
 * hands the look: `weather`, the arc, eased from where the run left it
 * (`at`) down to the opening's dusk over the first part of `clear`, and
 * `clearing`, from the dusk on to the clear evening (weather.js lookAt)
 * over the rest. The storm goes first, and then the light comes.
 */
export function clearingAt(t, at, spec) {
    const [from, to] = spec.clear;
    const u = clamp01((t - from) / (to - from));
    return {
        weather: at * (1 - smooth(u / spec.storm)),
        clearing: smooth((u - spec.storm * spec.overlap) / (1 - spec.storm * spec.overlap))
    };
}

/**
 * A win `t` seconds in, the gun having been aimed `from` (`{ yaw, pitch,
 * zoom }`) at the kill:
 *
 *   eye, look, yaw, pitch, zoom, near, far, away   the camera, as intro.js
 *                                                  gives it
 *   pace       the world's share of real time (1 under calm)
 *   hud        how much of the HUD is left, 1 to 0
 *   gun        how far up the gun still is, 1 to 0
 *   weather    where on the storm's arc the look is (from `at`)
 *   clearing   how far past the dusk to the clear evening the look is
 *   card       whether the end card is up
 *   done       whether the shot is over (the card's moment)
 */
export function wonAt(t, from, at, config, { calm = false } = {}) {
    const W = config.finale.won;
    const lens = config.lens;
    const seat = [0, config.seat.eyeHeight, 0];
    const still = { t: 0, eye: seat, look: lookFrom(seat, from.yaw, from.pitch), zoom: from.zoom || 1, stop: true };
    // IT FOLLOWS THE FALL: held on the frame the visitor was watching
    // through the slow motion, then tipped down the way the gun was facing
    // to where a felled titan lies, at the sight's own zoom eased back to
    // the lens's, and from there turned slowly up the runway as it begins
    // to pull out (`follow`, then the config's keys).
    const Fo = W.follow;
    const down = { eye: seat, look: lookFrom(seat, from.yaw, Fo.pitch), zoom: 1, stop: true };
    const keys = calm ? [still] : [
        still,
        { ...still, t: Fo.hold },
        { ...down, t: Fo.until },
        ...W.keys
    ];
    const eye = curveAt(keys, t, (key) => key.eye);
    const look = curveAt(keys, t, (key) => key.look);
    const [zoom] = curveAt(keys, t, (key) => [key.zoom]);
    const distance = Math.hypot(eye[0] - seat[0], eye[1] - seat[1], eye[2] - seat[2]);
    const away = smooth(distance / config.intro.away);
    const aim = aimAt(eye, look);
    const cardAt = calm ? W.calm.card : W.card;
    const sky = clearingAt(t, at, calm ? { ...W, clear: W.calm.clear } : W);
    return {
        t,
        eye,
        look,
        // At the seat, aimed as the gun was, to the last bit.
        yaw: calm || t <= (calm ? 0 : Fo.hold) ? from.yaw : aim.yaw,
        pitch: calm || t <= (calm ? 0 : Fo.hold) ? from.pitch : aim.pitch,
        zoom,
        near: lens.near + (config.intro.near - lens.near) * away,
        far: lens.far + (config.intro.far - lens.far) * away,
        away,
        pace: calm ? 1 : paceAt(t, W.pace),
        hud: calm ? 0 : 1 - smooth((t - W.hud[0]) / (W.hud[1] - W.hud[0])),
        gun: calm ? 1 : 1 - smooth((t - W.gun[0]) / (W.gun[1] - W.gun[0])),
        weather: sky.weather,
        clearing: sky.clearing,
        card: t >= cardAt,
        done: t >= cardAt
    };
}

/**
 * STAR SHELLS GO UP FROM THE TRENCH (config `finale.won.shells`; Steve's look
 * at the first cut, whose flares climbed and drifted down and never burst:
 * "Were the lights that shot up at the end supposed to be fireworks? If so
 * they never exploded"). Fireworks of a military kind: each shot from its
 * spot at its moment out over the airfield, a burning light (a hot mote)
 * that leaves smoke behind it as it climbs, and at `burst` seconds BURSTS:
 * a flash, a shower of stars thrown out every way (most in its own color,
 * some white) that slow in the air, sink and burn out, and a little smoke
 * where it was. As `[{ after, list, heard }]`, `after` seconds from the
 * ending's start, for main.js to throw as each comes due; `heard` is the
 * launch or the burst, for the sound. `moteAt` is motes.js's, handed in so
 * this stays free of the motes' module, and `share` is how much of each
 * shower there is (less on a phone).
 */
export function shellsOf(spec, seed, moteAt, share = 1) {
    const groups = [];
    const stars = Math.max(1, Math.round(spec.stars.count * Math.max(0, Math.min(1, share))));
    spec.launches.forEach(([after, x, z, colorIndex], i) => {
        const r = (k) => {
            const v = Math.sin((seed + i * 17 + k * 131) * 12.9898) * 43758.5453;
            return v - Math.floor(v);
        };
        const pick = ([lo, hi], k) => lo + (hi - lo) * r(k);
        const color = spec.colors[colorIndex % spec.colors.length];
        const age = pick(spec.burst, 1);
        const head = {
            at: [x, spec.y, z],
            v: [(r(2) - 0.5) * spec.spread, pick(spec.up, 3), -pick(spec.out, 4)],
            size: spec.size, life: age, grow: 1, gravity: spec.gravity, drag: spec.drag, wind: spec.wind,
            hot: true, color
        };
        groups.push({ after, list: [head], heard: { kind: 'shell', point: head.at.slice() } });
        // Its smoke, left where it was, every `trail.every` seconds of its climb.
        for (let a = spec.trail.every; a < age; a += spec.trail.every) {
            const now = moteAt(head, a, 0);
            if (!now) break;
            groups.push({
                after: after + a,
                list: [{
                    at: now.point, v: [0, spec.trail.rise, 0], size: spec.trail.size, life: spec.trail.life,
                    grow: spec.trail.grow, gravity: 0, drag: 0.8, wind: spec.wind, color: spec.trail.color
                }]
            });
        }
        // THE BURST, where it is as it goes, carrying a share of its way.
        const at = moteAt(head, age - 1e-3, 0).point;
        const was = moteAt(head, age - 0.05, 0).point;
        const carry = at.map((v, k) => (v - was[k]) / (0.05 - 1e-3) * spec.stars.carry);
        const S = spec.stars;
        const list = [{
            at: at.slice(), v: [0, 0, 0], size: spec.flash.size, life: spec.flash.life, grow: spec.flash.grow,
            gravity: 0, drag: 0, wind: 0, hot: true, color: spec.flash.color
        }];
        for (let n = 0; n < stars; n++) {
            // Every way, evenly over the ball.
            const y = r(10 + n * 3) * 2 - 1;
            const turn = r(11 + n * 3) * Math.PI * 2;
            const flat = Math.sqrt(1 - y * y);
            const speed = pick(S.speed, 12 + n * 3);
            list.push({
                at: at.slice(),
                v: [Math.cos(turn) * flat * speed + carry[0], y * speed + carry[1], Math.sin(turn) * flat * speed + carry[2]],
                size: pick(S.size, 200 + n), life: pick(S.life, 400 + n), grow: S.grow, gravity: S.gravity, drag: S.drag,
                wind: spec.wind, hot: true, color: r(600 + n) < S.white ? S.whiteColor : color
            });
        }
        for (let n = 0; n < spec.smoke.puffs; n++) {
            list.push({
                at: at.map((v, k) => v + (r(800 + n * 3 + k) - 0.5) * spec.smoke.spread), v: [0, 0.5, 0],
                size: spec.smoke.size, life: spec.smoke.life, grow: spec.smoke.grow, gravity: 0, drag: 0.8,
                wind: spec.wind, color: spec.smoke.color
            });
        }
        groups.push({ after: after + age, list, heard: { kind: 'starburst', point: at.slice() } });
    });
    return groups.sort((a, b) => a.after - b.after);
}

// ---- A loss (TASKS T9c, PRD 13.1) ----------------------------------------------

/**
 * THE MOUNT GIVING WAY, 0 to 1 over `u`: fast, past where it comes to rest
 * by a little (`back`), and back to it, as a thing that drops and catches.
 */
export function lurch(u, back) {
    if (u <= 0) return 0;
    if (u >= 1) return 1;
    const v = u - 1;
    return 1 + (back + 1) * v * v * v + back * v * v;
}

/** The unit direction of an aim, and the aim of a direction. */
const directionOf = (yaw, pitch) => [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
const aimOfDirection = (d) => ({ yaw: Math.atan2(d[0], -d[2]), pitch: Math.asin(Math.max(-1, Math.min(1, d[1]))) });

/** `w` of the way round from one unit direction to another, evenly. */
function turnTo(a, b, w) {
    const cos = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
    const angle = Math.acos(cos);
    if (angle < 1e-9) return b.slice();
    const s = Math.sin(angle);
    const p = Math.sin((1 - w) * angle) / s;
    const q = Math.sin(w * angle) / s;
    return [0, 1, 2].map((k) => a[k] * p + b[k] * q);
}

/**
 * A loss `t` seconds in, the gun having been aimed `from` (`{ yaw, pitch,
 * zoom }`) at the last blow, the storm at `at`, and `plan` the charge of
 * the titan that stamps on the gun (charge.js chargeOf), or null when none
 * is left standing to:
 *
 *   eye, look, yaw, pitch, roll, zoom, near, far, away   the camera, which
 *              never leaves the seat
 *   pace       1: a loss is not slowed
 *   hud        how much of the HUD is left, 1 to 0
 *   gun        how far up the gun still is, 1 to 0
 *   weather    the storm, where the run left it; clearing 0
 *   shade      how dark the frame is, 0 to 1 (finaleview.js)
 *   charge     how far into the charge, in its own seconds (charge.js)
 *   card, done whether the end card is up, and the shot over
 *
 * THE LAST BLOW: on the visitor's own frame, the mount gives way (a lurch
 * down, tipped and rolled, the sight's zoom let go), and the gun goes down
 * with it. THE CHARGE: the eye turns from where the gun was aimed to the
 * titan as it turns to the gun, and stays on it as it runs in, rears over
 * the berm and brings its foot down: the frame is open the whole time, and
 * goes dark AT ONCE as the sole comes down over the lens, and stays dark
 * for the card. With none left standing, the frame fades to dark as the
 * calm one does. Under calm, a still: the seat as it was, the frame fading
 * to dark, the card at the old moment.
 */
export function lostAt(t, from, plan, at, config, { calm = false } = {}) {
    const L = config.finale.lost;
    const lens = config.lens;
    const seat = [0, config.seat.eyeHeight, 0];
    const fromZoom = from.zoom || 1;
    const cardAt = calm || !plan ? L.calm.card : plan.card;
    const fade = smooth((t - L.calm.shade[0]) / (L.calm.shade[1] - L.calm.shade[0]));
    const shared = {
        t, pace: 1, weather: at, clearing: 0, near: lens.near, far: lens.far, away: 0,
        charge: calm || !plan ? null : t, card: t >= cardAt, done: t >= cardAt
    };
    if (calm) {
        return {
            ...shared,
            eye: seat, look: lookFrom(seat, from.yaw, from.pitch), yaw: from.yaw, pitch: from.pitch, roll: 0, zoom: fromZoom,
            hud: 0, gun: 1, shade: fade
        };
    }
    const T = L.tip;
    const k = lurch((t - T.at) / T.seconds, T.back);
    const eye = [0, seat[1] - T.drop * k, 0];
    const lurched = (when) => {
        const j = lurch((when - T.at) / T.seconds, T.back);
        return directionOf(from.yaw + T.yaw * j, from.pitch + T.pitch * j);
    };
    let aim = aimOfDirection(lurched(t));
    let roll = T.roll * k;
    if (plan) {
        // On to the titan's chest, from where the gun was, no faster on
        // average than `watch.rate`: how far that is, as the turn begins.
        const W = L.watch;
        const toward = (when) => {
            const chest = chestAt(plan, when, config);
            const d = [chest[0] - eye[0], chest[1] - eye[1], chest[2] - eye[2]];
            const length = Math.hypot(d[0], d[1], d[2]);
            return d.map((v) => v / length);
        };
        const a = lurched(W.at);
        const b = toward(W.at);
        const angle = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180 / Math.PI;
        const w = smooth((t - W.at) / Math.max(W.least, angle / W.rate));
        aim = aimOfDirection(turnTo(lurched(t), toward(t), w));
        roll = roll * (1 - w) + W.roll * w;
    }
    return {
        ...shared,
        eye,
        look: lookFrom(eye, aim.yaw, aim.pitch),
        yaw: aim.yaw,
        pitch: aim.pitch,
        roll,
        zoom: fromZoom + (1 - fromZoom) * smooth((t - T.at) / T.seconds),
        hud: 1 - smooth((t - L.hud[0]) / (L.hud[1] - L.hud[0])),
        gun: 1 - smooth((t - L.gun[0]) / (L.gun[1] - L.gun[0])),
        shade: plan ? (t >= plan.dark ? 1 : 0) : fade
    };
}
