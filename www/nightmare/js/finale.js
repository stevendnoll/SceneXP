// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * finale.js - how a night ends, staged (PRD 4.6 and 4.7, PLANNING 13,
 * TASKS N6). Pure timelines, as the Titans' intro and finale are: each
 * says what is true `t` seconds after the night ended, and main.js makes
 * it so. Nothing here knows about a stage or a sound. (It knows where the
 * flashlight is held, light.js, since the glimpse is aimed by its beam.)
 *
 * CAUGHT. The plain loss (N4) was a fade to black. The staged one is the
 * PRD's, and its whole point is that nothing in it is loud:
 *
 *   0.0   every sound stops at once, the fire's included. The picture
 *         runs on, lit as it was, for just under a second.
 *   0.9   the lights go out: the flashlight and the fire both.
 *   1.1   THE GLIMPSE. The flashlight comes back, at half its strength,
 *         for a third of a second, on the one that reached the seat. It is
 *         in front of the view now, at arm's length, reaching, and the
 *         view is on its face. It got there in the dark, and the view was
 *         turned in the dark, so neither is ever seen to move.
 *   1.5   one knock, close, at ordinary level.
 *   1.55  black.
 *   2.95  the card.
 *
 * (The glimpse was a fifth of a second until 2026-12-19. The face it shows
 * has a mouth in it now, open to its chest, and a fifth was over before the
 * eye had got that far.)
 *
 * THE GLIMPSE IS THE ONE EARNED SHOCK IN THE PIECE, and it is a flash. A
 * visitor who asks for less motion does not get it: the lights go out, the
 * picture fades to black from that moment, and the knock comes in the dark.
 *
 * MORNING. They do not leave (PRD 4.6). The light comes up from the gray
 * the night ended in to plain day, and they are standing in the camp where
 * the first light found them, some within arm's reach. The visitor keeps
 * the view and is free to look round at them, and the card comes after a
 * few seconds or sooner on a press. Nothing moves in it: daylight is light.
 */

import { aimDirection, torchPlace } from './light.min.js';

const DEG = Math.PI / 180;

/** GLSL's smoothstep, as light.js has it. */
function smooth(low, high, x) {
    const t = Math.max(0, Math.min(1, (x - low) / (high - low)));
    return t * t * (3 - 2 * t);
}

/**
 * The loss, `t` seconds after the catch. `E` is the config's
 * `ending.lost`, and `glimpse` whether this visitor is shown it. Returns:
 *   quiet   every sound of the night is stopped (always, from the first
 *           moment)
 *   lights  the fire and the flashlight are as the night left them
 *   torch   the share of its strength the flashlight is at
 *   staged  the one that reached the seat is in front of the view
 *   knock   the one knock has come due
 *   veil    the picture is black, or going to it
 *   card    it is time for the card
 */
export function lossAt(t, E, { glimpse = true } = {}) {
    const lights = t < E.quiet;
    const shown = Boolean(glimpse) && t >= E.glimpse[0] && t < E.glimpse[1];
    return {
        quiet: true,
        lights,
        torch: lights ? 1 : (shown ? E.dim : 0),
        staged: Boolean(glimpse) && !lights,
        knock: t >= E.knock,
        veil: glimpse ? t >= E.black : !lights,
        card: t >= E.card
    };
}

/**
 * The morning, `t` seconds after first light held them. `E` is the
 * config's `ending.won`. Returns `{ rise, card }`: how far the day has
 * come up, 0 to 1, eased at both ends, and whether it is time for the
 * card. `pressed` is the visitor asking for the card sooner, which is not
 * heard in the first moment (the press that was feeding the fire).
 */
export function morningAt(t, E, { pressed = false } = {}) {
    return {
        rise: smooth(0, E.rise, t),
        card: t >= E.card || (Boolean(pressed) && t > 0.6)
    };
}

/** Whether a figure could be stood at a ground spot beside the seat for
 *  the glimpse: off the fire and off the woodpile. */
function standsAt(x, z, C) {
    if (Math.hypot(x - C.fire.at.x, z - C.fire.at.z) < C.watch.firePit + 0.25) return false;
    const P = C.camp.woodpile;
    const px = Math.sin(P.bearing) * P.range;
    const pz = -Math.cos(P.bearing) * P.range;
    return Math.hypot(x - px, z - pz) >= 0.7;
}

/**
 * How high the middle of the flashlight's beam is where it is `range`
 * meters out from the seat, for a view tipped up `pitch`. THE BEAM IS THE
 * HAND'S: it leaves a hand's drop below the eye and runs beside the line of
 * sight, so it meets a thing at arm's length well under the middle of the
 * view.
 */
export function beamHeightAt(range, pitch, C) {
    const from = torchPlace(0, pitch, C);
    const aim = aimDirection(0, pitch);
    // Ahead is -z, and the hand is a little to one side of the eye.
    const out = Math.sqrt(Math.max(0, range * range - from.x * from.x));
    return from.y + aim.y * (out + from.z) / Math.cos(pitch);
}

/**
 * WHERE THE GLIMPSE STANDS ONE OF A `size`, AND HOW FAR THE VIEW TIPS UP TO
 * IT: `{ range, pitch }`. The config's `range` and `pitch` are a tall one's,
 * found by looking (the preview), and they put the middle of the beam on
 * its face. For any other size the view is tipped until the beam is on the
 * SAME PLACE OF A FACE THAT SIZE, and one taller than a tall one stands that
 * much farther back, as its arms are that much longer.
 *
 * WHY: every one of them was shown at a tall one's angle. A small one's face
 * is level with a seated eye, so a visitor caught by a small one was shown
 * the dark over its head, and by the rule of light there was none on it.
 */
export function glimpseAim(size, C) {
    const E = C.ending.lost;
    const k = size > 0 ? size : 1;
    if (k === 1) return { range: E.range, pitch: E.pitch };
    const range = E.range * Math.max(1, k);
    const target = beamHeightAt(E.range, E.pitch, C) * k;
    // The beam climbs as the view tips up, all the way from the seat's
    // lowest look to its highest, so the place is found by halving.
    let low = -C.seat.pitchDown;
    let high = C.seat.pitchUp;
    for (let i = 0; i < 40; i++) {
        const mid = (low + high) / 2;
        if (beamHeightAt(range, mid, C) < target) low = mid;
        else high = mid;
    }
    return { range, pitch: (low + high) / 2 };
}

/**
 * THE GLIMPSE'S FRAME, for where the view pointed when the night was lost:
 * `{ yaw, pitch, figure: { x, z, pose } }`. The one that reached the seat
 * stands `range` meters off and `aside` to the right of the middle of the
 * view, which is where the beam is, since the flashlight is in the right
 * hand, and the view is tipped up to its face, whatever its `size`
 * (`glimpseAim`). THE VIEW IS TURNED THE LEAST IT TAKES for that spot to be
 * ground a figure can stand on: a visitor who lost looking at the fire is
 * not shown one standing in it.
 */
export function glimpseFrame(view, C, size = 1) {
    const E = C.ending.lost;
    const { range, pitch } = glimpseAim(size, C);
    for (let k = 0; k <= 72; k++) {
        const turn = Math.ceil(k / 2) * 5 * DEG * (k % 2 ? 1 : -1);
        const yaw = view.yaw + turn;
        const x = Math.sin(yaw + E.aside) * range;
        const z = -Math.cos(yaw + E.aside) * range;
        if (standsAt(x, z, C)) return { yaw, pitch, figure: { x, z, pose: 'reach' } };
    }
    const x = Math.sin(view.yaw + E.aside) * range;
    const z = -Math.cos(view.yaw + E.aside) * range;
    return { yaw: view.yaw, pitch, figure: { x, z, pose: 'reach' } };
}
