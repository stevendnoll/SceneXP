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
 * AND THEN IT WAS MADE LOUD, AND LONG, AND CLOSE (2026-12-20, `faceAt`).
 * Steve, of a game that ended like that: "it is just not scary", and of
 * what to do, "I'm all for a jump scare". What a visitor is shown when one
 * of them reaches the seat is now THE FACE:
 *
 *   0.0   the lights go out, all of them, and every sound stops.
 *   0.35  it is there, a few steps off, bent over the seat with its arms
 *         out, and it is shrieking.
 *   0.6   dark.
 *   0.78  nearer.
 *   1.02  dark.
 *   1.2   its face, in the visitor's own, for half a second.
 *   1.72  black, and silence.
 *
 * IT IS NEVER SEEN TO MOVE. Each time the light comes back it is somewhere
 * new, and it got there in the dark, which is the only way anything in
 * these woods has ever been seen to come. Three flashes, never more than
 * three in a second (PRD 12). A visitor who asks for less motion is shown
 * none of it: the lights go, and the picture stays dark.
 *
 * IT IS THE LOSS, AND IT IS ALSO THE GRAB. The first of them to reach the
 * seat does not end the night (config `scare.grab`, night.js): the same
 * face, and then the lights come back on a camp with nobody in it. So a
 * visitor has seen what the end looks like before it is the end.
 *
 * MORNING. They do not leave (PRD 4.6). The light comes up from the gray
 * the night ended in to plain day, and they are standing in the camp where
 * the first light found them, some within arm's reach. The visitor keeps
 * the view and is free to look round at them, and the card comes after a
 * few seconds or sooner on a press. Nothing moves in it: daylight is light.
 */

import { aimDirection, torchPlace, figurePoints } from './light.min.js';
import { faceIn } from './carving.min.js';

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
 * A STRUGGLE (2026-12-20, evening, night.js `grab`): one of them has hold
 * of the visitor, and it has to be shaken off. Until it is, or it is not,
 * everything is dark and IT IS SHOWN IN FLASHES, each a little nearer than
 * the last unless the visitor is winning (`struggleNear`). Between them it
 * is stood where the next will find it, in the dark, so it is never seen
 * to move.
 *
 * `t` is seconds since it took hold, `G` the config's `scare.grab` and `E`
 * its `ending.face`. Returns `{ flash, lit, stage, shriek, veil }`: which
 * flash this is (from 0, or -1 before the first), whether it is lit this
 * moment, which flash to have it stood ready for, whether it is heard, and
 * whether the picture is black. A visitor who asks for less motion is
 * shown none of it: for them it is black until it is over, with what to do
 * written on it (`glimpse`).
 *
 * NEVER THREE FLASHES IN A SECOND (PRD 12): `every` is over a third of one.
 */
export function struggleAt(t, G, E, { glimpse = true } = {}) {
    const S = E.struggle;
    const since = t - G.lead;
    const flash = since < 0 ? -1 : Math.floor(since / S.every);
    const lit = Boolean(glimpse) && flash >= 0 && since - flash * S.every < S.lit;
    return {
        flash,
        lit,
        stage: glimpse ? (lit ? flash : flash + 1) : -1,
        shriek: since >= 0,
        veil: !glimpse
    };
}

/**
 * How near it is in a struggle, 0 (as it took hold) to 1 (its mouth).
 * `grab` is the night's `{ age, shake, window }`. It comes on as the time
 * to shake it off runs out, and it is held back by as much as it has been
 * shaken: at the end of a struggle that is nearly won it is no nearer than
 * `1 - push`.
 */
export function struggleNear(grab, G, E) {
    const gone = Math.max(0, Math.min(1, (grab.age - G.lead) / grab.window));
    const shaken = Math.max(0, Math.min(1, grab.shake));
    return gone * (1 - E.struggle.push * shaken);
}

/** The frame it is shown in at `near` (`struggleNear`): between the first
 *  of the face's frames and the last, in the last one's pose once it is
 *  past `maw`. The shape `faceFrame` takes. */
export function struggleFrame(near, E) {
    const from = E.frames[0];
    const to = E.frames[E.frames.length - 1];
    const k = Math.max(0, Math.min(1, near));
    const mix = (a, b) => a + (b - a) * k;
    return {
        range: mix(from.range, to.range), pose: k >= E.struggle.maw ? to.pose : from.pose,
        dim: mix(from.dim, to.dim), above: mix(from.above, to.above), zoom: mix(from.zoom || 1, to.zoom || 1)
    };
}

/**
 * THE FACE, `t` seconds after one of them reached the seat. `E` is the
 * config's `ending.face`. `glimpse` is whether this visitor is shown it,
 * and `over` whether the night is (the loss) or it is thrown off (a grab).
 * Returns:
 *   quiet   every sound of the night is stopped (always)
 *   frame   which of its frames is lit this moment, or -1 for the dark
 *   stage   which frame the thing should be standing in by now: the next
 *           to be lit, so it is always put there in the dark
 *   torch   the share of its strength the flashlight is at
 *   shriek  it has begun to be heard
 *   veil    the picture is black, or going to it
 *   card    it is time for the card (a night that is over)
 *   back    the lights are back (a night that is not)
 */
export function faceAt(t, E, { glimpse = true, over = true } = {}) {
    const shown = Boolean(glimpse);
    const frame = shown ? E.frames.findIndex((one) => t >= one.at && t < one.till) : -1;
    const coming = E.frames.findIndex((one) => t < one.till);
    const back = !over && t >= E.back;
    return {
        quiet: true,
        frame,
        stage: shown ? (coming < 0 ? E.frames.length - 1 : coming) : -1,
        torch: frame >= 0 ? E.frames[frame].dim : 0,
        shriek: t >= E.frames[0].at && t < E.black,
        veil: !back && (shown ? t >= E.black : true),
        card: Boolean(over) && t >= E.card,
        back
    };
}

/** How far the flashlight leans off the line of sight, `{ x, y }` in
 *  radians to the right and up, to be on a thing `distance` meters straight
 *  ahead of the eye. THE BEAM IS THE HAND'S, and the hand is beside and
 *  below the eye: on anything a meter off, a beam along the line of sight
 *  passes under it. */
export function beamOnto(distance, C) {
    const H = C.torch.hand;
    const out = Math.max(0.05, distance + H.z);
    return { x: Math.atan2(-H.x, out), y: Math.atan2(-H.y, out) };
}

/**
 * ONE FRAME OF THE FACE, for where the view pointed when it reached the
 * seat: `{ yaw, pitch, sway, zoom, dim, figure: { x, y, z, pose } }`. Its
 * FACE is `range` meters out from the seat for each unit of its size (so
 * every size of them is as big in the picture, and `dim`, the share of the
 * flashlight's strength, grows with it), and `above` meters over the
 * visitor's eye, in the frame's pose, and THE VIEW IS AIMED AT IT. `sway`
 * puts the flashlight there too.
 *
 * ITS FACE IS THE MIDDLE OF WHAT IS CUT INTO THE MASK (carving.js
 * `faceIn`): brow to open mouth, hollow to hollow, wherever the pose has
 * tilted its head. Until the first stills were looked at it was the point
 * the rule of light measures a head by, which is its brow: the nearest
 * frame was a picture of its forehead with the mouth off the bottom, and
 * on an upright phone, with its head over on one side, a third of the
 * face was off the side. So it is STOOD A LITTLE TO ONE SIDE of the line
 * of the view, by as much as its head is over, and its face is on it.
 *
 * IT HAS COME DOWN TO SOMEBODY SITTING. One of them is three meters tall,
 * and stood on the ground over the seat its face is in the branches: the
 * first stills of this were of its knees. So it is stood as much LOWER
 * (`figure.y`, under the ground) as puts its face where the frame says,
 * which is what crouching would do. Nothing in the carving bends at the
 * knee, and nothing below its chest is in the light.
 *
 * The view is turned the least it takes for that ground to be somewhere a
 * figure can stand, as `glimpseFrame` turns it, and the same way for every
 * frame: it does not walk round the visitor between one flash and the next.
 *
 * AND THE PICTURE IS FITTED TO THE FACE IT HAS (2026-12-24). The frames'
 * zooms were set for a face that is upright, which is taller than it is
 * wide. One of the carvings has its head hanging over on its shoulder, so
 * its face lies on its side, and at the last frame's zoom on an upright
 * phone its brow was off one side of the picture and the bottom of its
 * mouth off the other. With the shape of the picture to go by (`picture`:
 * `{ across, up }`, the tangents of half its width and half its height
 * with no zoom), the zoom is no more than has its face `most` of the way
 * to the nearer edge. An upright face is inside that at every frame's own
 * zoom, so this changes nothing for one. With no `picture` the zoom is
 * the frame's.
 */
export function faceFrame(view, C, size, frame, make = null, picture = null) {
    const E = C.ending.face;
    const k = size > 0 ? size : 1;
    const eye = C.seat.eyeHeight;
    // WHERE IT STANDS FOR ITS FACE TO BE `range` OUT ON A LINE: how far
    // off its feet are, and how far round from that line (it faces the
    // seat from wherever it stands, and its face is in front of its feet
    // and off to the side its head is over on).
    const standFor = (one) => {
        // (Whichever of the carvings it is, `make`: one whose head hangs on
        // its neck has its face well off to that side.)
        const face = faceIn(one.pose, C.figure.height * k, make);
        const out = one.range * k;
        const side = Math.max(-out, Math.min(out, face.side));
        return { face, out, feet: face.fore + Math.sqrt(out * out - side * side), round: -Math.asin(side / out) };
    };
    const spot = (stand, line) => ({ x: Math.sin(line + stand.round) * stand.feet, z: -Math.cos(line + stand.round) * stand.feet });
    // ONE TURN FOR ALL OF ITS FRAMES: the least that has it on ground it
    // can stand on in every one of them.
    const all = E.frames.map(standFor);
    let yaw = view.yaw;
    for (let i = 0; i <= 72; i++) {
        const turn = Math.ceil(i / 2) * 5 * DEG * (i % 2 ? 1 : -1);
        const line = view.yaw + turn + E.aside;
        if (all.every((stand) => { const at = spot(stand, line); return standsAt(at.x, at.z, C); })) {
            yaw = view.yaw + turn;
            break;
        }
    }
    const stand = standFor(frame);
    // Never raised: one whose face is already lower than the frame says
    // stands as it is, AND THE VIEW IS AIMED WHERE ITS FACE IS. (A small
    // one, in the first frame, is not as tall as the frame is high: aimed
    // by the frame, the view and the light went over its head.)
    const lift = Math.min(0, eye + frame.above - stand.face.y);
    const above = stand.face.y + lift - eye;
    // The most zoom that keeps all of its face in the picture, and never
    // less than no zoom at all.
    const far = Math.hypot(stand.out, above);
    const fits = picture && E.most > 0 && stand.face.wide > 0 && stand.face.tall > 0
        ? Math.max(1, E.most * far * Math.min(picture.across / stand.face.wide, picture.up / stand.face.tall)) : Infinity;
    return {
        yaw: yaw + E.aside,
        pitch: Math.max(-C.seat.pitchDown, Math.min(C.seat.pitchUp, Math.atan2(above, stand.out))),
        sway: beamOnto(Math.hypot(stand.out, above), C),
        zoom: Math.min(frame.zoom || 1, fits),
        dim: frame.dim * k,
        figure: { ...spot(stand, yaw + E.aside), y: lift, pose: frame.pose }
    };
}

/**
 * The morning, `t` seconds after first light held them. `E` is the
 * config's `ending.won`. Returns `{ rise, card }`: how far the day has
 * come up, 0 to 1, eased at both ends, and whether it is time for the
 * card. `pressed` is the visitor asking for the card sooner, which is not
 * heard until `least` seconds in (it was six tenths of a second, for the
 * press that was feeding the fire, until the morning had something in it
 * to watch: pyre.js).
 */
export function morningAt(t, E, { pressed = false } = {}) {
    return {
        rise: smooth(0, E.rise, t),
        card: t >= E.card || (Boolean(pressed) && t > (E.least || 0.6))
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
