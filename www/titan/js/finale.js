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
 * A LOSS, about six seconds (`lostAt`): the mount gives way under the last
 * blow and the dark closes over it; it opens on the camera lying on the
 * ground under the nearest titan, which looks down at it, raises a foot,
 * and brings it down on the lens. Dark, and the card.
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
import { stompFoot, stompSpot } from './gait.min.js';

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

/**
 * THE CAMERA ON THE GROUND, for the titan that stamps (`build`, standing
 * square as `square`, gait.js settlePlacement's end): lying where its foot
 * will come down (gait.js stompSpot), `ground.height` meters up and
 * `ground.toward` meters back toward it from the middle of the sole, aimed
 * up at it (`ground.look` of its height over its hips), rolled as a thing
 * dropped lies, through a lens of `ground.zoom`. Its stamp takes `seconds`
 * (a walker's `stomp.seconds`, longer for a taller one by the square root
 * of its height, as a pendulum's swing is), and `dark` is when, in the
 * ending's seconds, its sole is `stomp.dark` meters over the lens.
 */
export function groundOf(build, square, config) {
    const L = config.finale.lost;
    const G = L.ground;
    const S = config.gait.stomp;
    const spot = stompSpot(build, square, config.gait);
    const eye = [spot.point[0] - spot.ahead[0] * G.toward, G.height, spot.point[2] - spot.ahead[2] * G.toward];
    const seconds = L.stomp.seconds * Math.sqrt(build.height / 100);
    // The last moment the sole is still that high, as it comes down.
    const over = G.height + L.stomp.dark;
    let lo = S.down;
    let hi = 1;
    for (let i = 0; i < 40; i++) {
        const mid = (lo + hi) / 2;
        if (stompFoot(mid, S).lift * build.leg > over) lo = mid;
        else hi = mid;
    }
    return {
        eye,
        look: [square.place.x, G.look * build.height, square.place.z],
        roll: G.roll,
        zoom: G.zoom,
        spot: spot.point,
        seconds,
        dark: L.stomp.at + lo * seconds
    };
}

/**
 * Whether a fallen titan's body (its `joints`, rig.js jointsOf) comes within
 * `ground.clear` meters of a lost run's camera lying at `eye`. Such a body
 * is not drawn while the camera is down: it would be seen from inside.
 */
export function liesOver(joints, eye, config) {
    const clear = config.finale.lost.ground.clear;
    return Object.values(joints).some((p) => Math.hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]) < clear);
}

/**
 * A loss `t` seconds in, the gun having been aimed `from` (`{ yaw, pitch,
 * zoom }`) at the last blow, the storm at `at`, and `ground` the camera on
 * the ground under the titan that stamps (`groundOf`), or null when none
 * is left standing to:
 *
 *   eye, look, yaw, pitch, roll, zoom, near, far, away   the camera
 *   grounded   whether it is on the ground yet
 *   pace       1: a loss is not slowed
 *   hud        how much of the HUD is left, 1 to 0
 *   gun        how far up the gun still is, 1 to 0
 *   weather    the storm, where the run left it; clearing 0
 *   shade      how dark the frame is, 0 to 1 (finaleview.js)
 *   stomp      how far through its stamp the titan is, 0 to 1
 *   card, done whether the end card is up, and the shot over
 *
 * THE LAST BLOW: on the visitor's own frame, the mount gives way (a lurch
 * down, tipped and rolled, the sight's zoom let go), and then over it goes,
 * faster and faster, as THE DARK CLOSES. KNOCKED DOWN: under the dark the
 * camera is on the ground, and the dark opens on the titan standing over
 * it, looking up. THE STAMP: it looks down, raises a foot, and brings it
 * down on the lens, and as the sole comes down over it the frame goes
 * dark at once, and stays dark for the card. NOTHING ELSE MOVES THE CAMERA
 * once it is down: it lies where it fell. Under calm, a still: the seat as
 * it was, the frame fading to dark, the card at the old moment.
 */
export function lostAt(t, from, ground, at, config, { calm = false } = {}) {
    const L = config.finale.lost;
    const lens = config.lens;
    const seat = [0, config.seat.eyeHeight, 0];
    const fromZoom = from.zoom || 1;
    const cardAt = calm || !ground ? L.calm.card : ground.dark + L.hold;
    const shared = { t, pace: 1, weather: at, clearing: 0, card: t >= cardAt, done: t >= cardAt };
    if (calm) {
        return {
            ...shared,
            eye: seat, look: lookFrom(seat, from.yaw, from.pitch), yaw: from.yaw, pitch: from.pitch, roll: 0, zoom: fromZoom,
            near: lens.near, far: lens.far, away: 0, grounded: false, hud: 0, gun: 1,
            shade: smooth((t - L.calm.shade[0]) / (L.calm.shade[1] - L.calm.shade[0])),
            stomp: 0
        };
    }
    const D = L.shade;
    const grounded = Boolean(ground) && t >= D.close[1];
    const closed = smooth((t - D.close[0]) / (D.close[1] - D.close[0]));
    const opened = ground ? smooth((t - D.open[0]) / (D.open[1] - D.open[0])) : 0;
    const shade = ground && t >= ground.dark ? 1 : closed * (1 - opened);
    const hud = 1 - smooth((t - L.hud[0]) / (L.hud[1] - L.hud[0]));
    const gun = 1 - smooth((t - L.gun[0]) / (L.gun[1] - L.gun[0]));
    if (grounded) {
        const aim = aimAt(ground.eye, ground.look);
        return {
            ...shared,
            eye: ground.eye.slice(),
            look: lookFrom(ground.eye, aim.yaw, aim.pitch),
            yaw: aim.yaw,
            pitch: aim.pitch,
            roll: ground.roll,
            zoom: ground.zoom,
            near: L.ground.near,
            far: config.intro.far,
            away: 1,
            grounded,
            hud,
            gun,
            shade,
            stomp: clamp01((t - L.stomp.at) / ground.seconds)
        };
    }
    // Still in the emplacement as it gives way, and then going over.
    const T = L.tip;
    const F = L.fall;
    const k = lurch((t - T.at) / T.seconds, T.back);
    const v = clamp01((t - F.at[0]) / (F.at[1] - F.at[0]));
    const over = v * v;
    const eye = [0, seat[1] - T.drop * k, 0];
    const yaw = from.yaw + T.yaw * k;
    const pitch = from.pitch + T.pitch * k + F.pitch * over;
    return {
        ...shared,
        eye,
        look: lookFrom(eye, yaw, pitch),
        yaw,
        pitch,
        roll: T.roll * k + F.roll * over,
        zoom: fromZoom + (1 - fromZoom) * smooth((t - T.at) / T.seconds),
        near: lens.near,
        far: lens.far,
        away: 0,
        grounded,
        hud,
        gun,
        shade,
        stomp: 0
    };
}

/**
 * THE DUST OVER THE LINE when it falls (`finale.lost.bank`): billows thrown
 * up along the trench over its first moments, rolling out from the gun,
 * that hang there and drift, so the mount gives way into dust before the
 * dark closes. As `[{ after, list }]`, `after` seconds from the ending's
 * start. `share` is how much of it there is (less on a phone).
 */
export function bankOf(spec, seed, share = 1) {
    const r = (k) => {
        const v = Math.sin((seed + k * 131) * 12.9898) * 43758.5453;
        return v - Math.floor(v);
    };
    const pick = ([lo, hi], k) => lo + (hi - lo) * r(k);
    const count = Math.max(1, Math.round(spec.count * clamp01(share)));
    const groups = [];
    const reach = Math.max(Math.abs(spec.x[0]), Math.abs(spec.x[1]));
    for (let i = 0; i < count; i++) {
        const x = pick(spec.x, 10 + i * 7);
        // From the gun outward: a billow further along the line is later.
        const after = spec.at[0] + (spec.at[1] - spec.at[0]) * (Math.abs(x) / reach) + r(11 + i * 7) * spec.jitter;
        groups.push({
            after,
            list: [{
                at: [x, pick(spec.y, 12 + i * 7), pick(spec.z, 13 + i * 7)],
                v: [(r(14 + i * 7) - 0.5) * spec.drift, pick(spec.rise, 15 + i * 7), (r(16 + i * 7) - 0.5) * spec.drift],
                size: pick(spec.size, 17 + i * 7), life: pick(spec.life, 18 + i * 7), grow: spec.grow,
                gravity: 0, drag: spec.drag, wind: spec.wind, color: spec.colors[i % spec.colors.length]
            }]
        });
    }
    return groups.sort((a, b) => a.after - b.after);
}
