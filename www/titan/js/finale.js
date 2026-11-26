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
 *                     past it to a clear golden evening (`clear`), the sun
 *                     out; signal flares go up from the trench
 *   the pull out      the camera follows the fall down to where it lies,
 *                     rests on it, and then runs the opening's push in
 *                     backward: up out of the seat, back over the line,
 *                     the felled titan lying in its lane and the last
 *                     transports climbing into a clear sky; the end card
 *                     comes up over that frame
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
 * SIGNAL FLARES GO UP FROM THE TRENCH (config `finale.won.flares`): each
 * launched at its moment from its spot, a burning light (a hot mote) shot
 * up and drifting down slowly under its parachute, and a trail of smoke
 * left behind it as it climbs, each puff where the light was. As
 * `[{ after, list }]`, `after` seconds after the first launch's moment,
 * for main.js to throw as each comes due. `moteAt` is motes.js's, handed in
 * so this stays free of the motes' module.
 */
export function flaresOf(spec, seed, moteAt) {
    const groups = [];
    spec.launches.forEach(([after, x, z, colorIndex], i) => {
        const r = (k) => {
            const v = Math.sin((seed + i * 17 + k * 131) * 12.9898) * 43758.5453;
            return v - Math.floor(v);
        };
        const lean = (r(1) - 0.5) * spec.lean;
        const turn = r(2) * Math.PI * 2;
        const speed = spec.speed[0] + (spec.speed[1] - spec.speed[0]) * r(3);
        const head = {
            at: [x, spec.y, z],
            v: [Math.cos(turn) * lean * speed, speed, Math.sin(turn) * lean * speed],
            size: spec.size, life: spec.life, grow: 1, gravity: spec.gravity, drag: spec.drag, wind: spec.wind,
            hot: true, color: spec.colors[colorIndex % spec.colors.length]
        };
        groups.push({ after, list: [head] });
        // Its smoke, left where it was, every `trail.every` seconds of its climb.
        for (let a = spec.trail.every; a <= spec.trail.for; a += spec.trail.every) {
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
    });
    return groups.sort((a, b) => a.after - b.after);
}
