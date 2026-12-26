// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * light.js - the rule of light (PLANNING 4): how much light reaches a
 * point, and whether a figure standing there can move.
 *
 * PURE. No three.js here, so the rule is tested without a browser.
 *
 * THE RULE AND THE PICTURE ARE ONE THING (PRD 5.1). A figure cannot move
 * while there is light on it, and a visitor has to be able to see, at a
 * glance, which figures those are. So this file computes the light at a
 * point with the SAME arithmetic the vendored three.js r186 uses to shade
 * it. Two functions are copied out of its shader (`lights_pars_begin` in
 * www/lib/three/r186/three.module.js):
 *
 *   getDistanceAttenuation( d, cutoff, decay ) =
 *       1 / max( d^decay, 0.01 ) * saturate( 1 - ( d / cutoff )^4 )^2
 *   getSpotAttenuation( coneCos, penumbraCos, angleCos ) =
 *       smoothstep( coneCos, penumbraCos, angleCos )
 *
 * and tests/nightmare-light holds these copies against that text, so an
 * upgrade of three.js that reworded either would fail the suite rather than
 * quietly part the rule from the picture.
 *
 * ONE THRESHOLD FOR EVERY SOURCE (`light.hold`). The fire, the flashlight,
 * a flare, lightning and the dawn all add into one number, and a figure is
 * held when that number is at or above the threshold. Nothing is held by
 * being looked at: a figure in plain view and in the dark is free.
 *
 * THE FIRE'S CIRCLE IS WHAT IS DESIGNED, and the fire's intensity is solved
 * from it (`fireIntensity`), since "how far does the fire hold them" is the
 * number a night is tuned by. The circle is centered ON THE FIRE, which is
 * in front of the seat, so the ground behind the visitor is always the
 * darker side. Nothing else makes "behind you" dangerous. No rule says so.
 *
 * THE BEAM COMES FROM THE HAND (`torchPlace`), not the eye, as it is drawn,
 * and where its shadows are drawn a trunk or the tent between the hand and
 * a figure shelters it (`torch.cover`). The fire casts no shadows on the
 * page, so nothing shelters a figure from the fire here either.
 *
 * WHAT A NUMBER DRAWS (`drawnLevel`). The page uses no tone mapping, so a
 * matte surface of a given color under a given light draws at exactly
 * `sRGB( albedo * light / PI )`. Looks are stated, tested and previewed as
 * those levels, out of 255.
 */

import { blocked } from './woods.min.js';
import { leaned, yawIn } from './carving.min.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** GLSL's smoothstep. */
export function smoothstep(low, high, x) {
    const t = clamp01((x - low) / (high - low));
    return t * t * (3 - 2 * t);
}

/** three.js's `getDistanceAttenuation`: how a point light or a spotlight
 *  falls off `distance` meters away. A `cutoff` of zero is no cutoff. */
export function distanceAttenuation(distance, cutoff, decay) {
    let falloff = 1 / Math.max(distance ** decay, 0.01);
    if (cutoff > 0) falloff *= clamp01(1 - (distance / cutoff) ** 4) ** 2;
    return falloff;
}

/** three.js's `getSpotAttenuation`: full inside the soft edge, nothing
 *  outside the cone, each given as the cosine of its angle from the axis. */
export function spotAttenuation(coneCos, penumbraCos, angleCos) {
    return smoothstep(coneCos, penumbraCos, angleCos);
}

/**
 * The unit direction the view points for a yaw (to the right) and a pitch
 * (up), both radians: ahead is down the negative Z axis.
 */
export function aimDirection(yaw, pitch) {
    const flat = Math.cos(pitch);
    return { x: Math.sin(yaw) * flat, y: Math.sin(pitch), z: -Math.cos(yaw) * flat };
}

/**
 * A vector given in the view's own frame (x right, y up, -z ahead), in the
 * world's, for a yaw and a pitch: the same turn the camera makes.
 */
export function turnByAim(local, yaw, pitch) {
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const y = local.y * cp - local.z * sp;
    const z = local.y * sp + local.z * cp;
    return { x: cy * local.x - sy * z, y, z: sy * local.x + cy * z };
}

/** Where the flashlight is in the world, held in the hand, for a view. */
export function torchPlace(yaw, pitch, C) {
    const hand = turnByAim(C.torch.hand, yaw, pitch);
    return { x: hand.x, y: hand.y + C.seat.eyeHeight, z: hand.z };
}

const distance3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

// ---- The fire -----------------------------------------------------------------

/**
 * The fire's circle for a fuel level from 0 to 1: the distance from the
 * fire inside which the fire alone holds a figure. A gust's `dip` (a share,
 * 0 to 1) draws it in for as long as the gust blows.
 */
export function circleOf(fuel, C, dip = 0) {
    const F = C.fire;
    return F.circle.most * clamp01(fuel) ** F.circle.curve * (1 - clamp01(dip));
}

/**
 * The fire's intensity, as three.js's PointLight takes it, for a fuel
 * level: whatever makes the light at the circle's edge exactly the holding
 * level. Nothing at all with no fuel.
 */
export function fireIntensity(fuel, C, dip = 0) {
    const radius = circleOf(fuel, C, dip);
    if (radius <= 0) return 0;
    // (`gain` is a hearth's, walkground.js: the same fire in a room.)
    return (C.fire.gain || 1) * C.light.hold / distanceAttenuation(radius, C.fire.cutoff, C.fire.decay);
}

/** The fire's light arriving at a point ({ x, y, z }). */
export function fireAt(point, fuel, C, dip = 0) {
    const intensity = fireIntensity(fuel, C, dip);
    if (intensity <= 0) return 0;
    return intensity * distanceAttenuation(distance3(point, C.fire.at), C.fire.cutoff, C.fire.decay);
}

// ---- The flashlight -------------------------------------------------------------

/**
 * The beam's light arriving at a point, for a view `{ yaw, pitch }`.
 * `woods` (woods.js buildWoods) is what may stand in the way. Leave it out,
 * or turn `torch.cover` off, and nothing does.
 */
export function beamAt(point, view, C, woods = null) {
    return beamFrom(point, beamOf(view, C), C, woods);
}

/**
 * A sway as a direction in the view's own frame (x right, y up, -z ahead),
 * one unit long: `sway` is `{ x, y }`, radians the beam leans to the right
 * and up off the line of sight. It is where the stage puts the
 * flashlight's target from the hand (stage.js setSway), so the beam that
 * is drawn and the beam the rule measures lean together.
 */
export function swayLocal(sway) {
    const x = Math.tan((sway && sway.x) || 0);
    const y = Math.tan((sway && sway.y) || 0);
    const length = Math.hypot(x, y, 1);
    return { x: x / length, y: y / length, z: -1 / length };
}

/** Which way the beam points for a view `{ yaw, pitch, sway }`: down the
 *  line of sight, leaned by an unsteady hand's `sway` if there is one. */
export function beamAxis(view) {
    const sway = view.sway;
    if (!sway || (!sway.x && !sway.y)) return aimDirection(view.yaw, view.pitch);
    return turnByAim(swayLocal(sway), view.yaw, view.pitch);
}

/**
 * THE BEAM DRAWN IN (2026-12-20, config `torch.focus`): `{ angle, gain }`
 * for a `focus` of 0 (as it always is) to 1 (as tight as it goes). A
 * visitor pressing on one of them draws the beam in onto it: a narrower
 * cone, and stronger, which is what burns it. THE STAGE'S LAMP IS SET FROM
 * THIS TOO (stage.js `setTorch`), so what is drawn in on the screen is what
 * the rule measures, and whoever the narrower beam has left is free.
 */
export function focusOf(focus, T) {
    const F = T.focus;
    const k = clamp01(Number(focus) || 0);
    if (!F || !(k > 0)) return { angle: T.angle, gain: 1 };
    return { angle: T.angle * (1 + (F.angle - 1) * k), gain: 1 + (F.gain - 1) * k };
}

/** What of the beam is the same at every point, for a view: where it
 *  comes from, where it points, the cosines of its cone, and how much
 *  stronger it is for being drawn in (`view.focus`). */
function beamOf(view, C) {
    const T = C.torch;
    const drawn = focusOf(view.focus, T);
    return {
        from: torchPlace(view.yaw, view.pitch, C),
        axis: beamAxis(view),
        coneCos: Math.cos(drawn.angle),
        penumbraCos: Math.cos(drawn.angle * (1 - T.penumbra)),
        gain: drawn.gain
    };
}

/** The beam's light arriving at a point, from a beam worked out once. */
function beamFrom(point, beam, C, woods) {
    const T = C.torch;
    const { from, axis } = beam;
    const dx = point.x - from.x;
    const dy = point.y - from.y;
    const dz = point.z - from.z;
    const distance = Math.hypot(dx, dy, dz);
    if (distance <= 0 || distance >= T.reach) return 0;
    const angleCos = (dx * axis.x + dy * axis.y + dz * axis.z) / distance;
    const spot = spotAttenuation(beam.coneCos, beam.penumbraCos, angleCos);
    if (spot <= 0) return 0;
    if (T.cover && woods && blocked(from, point, woods)) return 0;
    return T.intensity * (beam.gain || 1) * spot * distanceAttenuation(distance, T.reach, T.decay);
}

/**
 * How far along its own axis the beam holds a figure: where its light
 * falls to the holding level. Found by halving, since the falloff only
 * ever goes down.
 */
export function holdRange(C) {
    const T = C.torch;
    const at = (d) => T.intensity * distanceAttenuation(d, T.reach, T.decay);
    if (at(T.reach * 0.999) >= C.light.hold) return T.reach;
    let near = 0.2;
    let far = T.reach;
    for (let i = 0; i < 40; i++) {
        const middle = (near + far) / 2;
        if (at(middle) >= C.light.hold) near = middle; else far = middle;
    }
    return near;
}

// ---- A flare -----------------------------------------------------------------------

/** Where a flare hangs: over the seat. */
export function flarePlace(C) {
    return { x: 0, y: C.flare.height, z: 0 };
}

/**
 * A flare's intensity, as three.js's PointLight takes it: whatever makes
 * its light on a figure's shoulder exactly the holding level `flare.reach`
 * meters from under it. Solved from its reach, as the fire's is from its
 * circle, so "a flare holds everything inside 45 meters" is one number.
 */
export function flareIntensity(C) {
    const L = C.flare;
    const far = Math.hypot(L.reach, L.height - C.figure.points.shoulder);
    return C.light.hold / distanceAttenuation(far, L.cutoff, L.decay);
}

/** A burning flare's light arriving at a point. */
export function flareAt(point, C) {
    return flareIntensity(C) * distanceAttenuation(distance3(point, flarePlace(C)), C.flare.cutoff, C.flare.decay);
}

// ---- A burning stick ---------------------------------------------------------------

/**
 * The radius a burning stick alone holds a figure at, with `left` of it
 * still to burn: 1 as it lands, 0 as it goes out. Designed, as the fire's
 * circle is, and its intensity solved from it.
 */
export function brandCircle(left, C) {
    return C.brand.circle * clamp01(left) ** C.brand.curve;
}

/** A burning stick's intensity, as three.js's PointLight takes it:
 *  whatever makes its light at the edge of its circle exactly the holding
 *  level. Nothing with nothing left. */
export function brandIntensity(left, C) {
    const radius = brandCircle(left, C);
    if (radius <= 0) return 0;
    return C.light.hold / distanceAttenuation(radius, C.brand.cutoff, C.brand.decay);
}

/** Where a burning stick's light is: over where it lies (`lamp`). */
export function brandPlace(brand, C) {
    return { x: brand.x, y: C.brand.lamp, z: brand.z };
}

// ---- All of it -------------------------------------------------------------------

/**
 * The light arriving at a point. `state` is
 * `{ yaw, pitch, sway, torch, fuel, dip, flare, brands, sky }`: where the
 * view points and how far an unsteady hand leans the beam off it, whether
 * the flashlight is on (it is unless `torch` is false), the fire's fuel
 * and any gust's dip, the share of its light a flare is giving (0 to 1, or
 * plain yes or no), the burning sticks that have landed
 * (`[{ x, z, left }]`), and `sky`, the light that falls everywhere alike
 * (lightning, the dawn).
 */
export function lightAt(point, state, C, woods = null) {
    return lightWith(point, lightFrom(state, C), C, woods);
}

/**
 * What of a light state is the same at every point: the fire's intensity,
 * the beam, a flare's intensity and the sky. A figure's light is measured
 * at many places, many times a second, so this much is worked out once
 * (`figureLight`), and the night works it out once a moment (`lightWith`).
 */
export function lightFrom(state, C) {
    return {
        fire: fireIntensity(state.fuel || 0, C, state.dip || 0),
        beam: state.torch === false ? null : beamOf(state, C),
        flare: flareIntensity(C) * clamp01(Number(state.flare) || 0),
        brands: (state.brands || []).filter((brand) => brand.left > 0)
            .map((brand) => ({ ...brandPlace(brand, C), intensity: brandIntensity(brand.left, C) })),
        sky: state.sky || 0
    };
}

/** The light arriving at a point, from a state worked out once
 *  (`lightFrom`). The same sum as `lightAt`, in the same order. */
export function lightWith(point, lit, C, woods = null) {
    const fire = lit.fire > 0 ? lit.fire * distanceAttenuation(distance3(point, C.fire.at), C.fire.cutoff, C.fire.decay) : 0;
    const beam = lit.beam ? beamFrom(point, lit.beam, C, woods) : 0;
    const flare = lit.flare > 0 ? lit.flare * distanceAttenuation(distance3(point, flarePlace(C)), C.flare.cutoff, C.flare.decay) : 0;
    let brands = 0;
    if (lit.brands) {
        for (const brand of lit.brands) brands += brand.intensity * distanceAttenuation(distance3(point, brand), C.brand.cutoff, C.brand.decay);
    }
    return fire + beam + flare + brands + lit.sky;
}

/**
 * The same light, KEPT APART BY WHERE IT COMES FROM: `{ beam, fire, flare,
 * sky }`, written into `out`. What a raindrop is drawn by (airview.js): it
 * is the color of whatever is lighting it. The fire's share has the
 * burning sticks' in it, since they are the same flame. The four add up to
 * `lightWith`, and a test holds that they do.
 */
export function sharesWith(point, lit, C, woods = null, out = {}) {
    out.beam = lit.beam ? beamFrom(point, lit.beam, C, woods) : 0;
    out.fire = lit.fire > 0 ? lit.fire * distanceAttenuation(distance3(point, C.fire.at), C.fire.cutoff, C.fire.decay) : 0;
    if (lit.brands) {
        for (const brand of lit.brands) out.fire += brand.intensity * distanceAttenuation(distance3(point, brand), C.brand.cutoff, C.brand.decay);
    }
    out.flare = lit.flare > 0 ? lit.flare * distanceAttenuation(distance3(point, flarePlace(C)), C.flare.cutoff, C.flare.decay) : 0;
    out.sky = lit.sky;
    return out;
}

/** Whether this much light holds a figure. */
export function held(level, C) {
    return level >= C.light.hold;
}

/**
 * How much of the flashlight's SPILL reaches a point, 0 to 1 (config
 * `figure.shine.spill`): all of it at the edge of the beam, none by the
 * spill's own angle or its reach, and none past a trunk. `lit` is
 * `lightFrom`'s. IT IS NOT LIGHT BY THE RULE: it holds nobody and is in no
 * sum above. It is only what eyes catch just outside the circle.
 */
export function spillAt(point, lit, C, woods = null) {
    const S = C.figure.shine.spill;
    if (!lit.beam) return 0;
    const { from, axis, coneCos } = lit.beam;
    const dx = point.x - from.x;
    const dy = point.y - from.y;
    const dz = point.z - from.z;
    const distance = Math.hypot(dx, dy, dz);
    if (distance <= 0 || distance >= S.reach) return 0;
    const near = smoothstep(Math.cos(S.angle), coneCos, (dx * axis.x + dy * axis.y + dz * axis.z) / distance);
    if (near <= 0) return 0;
    if (C.torch.cover && woods && blocked(from, point, woods)) return 0;
    return near * (1 - smoothstep(S.reach * 0.6, S.reach, distance));
}

/**
 * How brightly a figure's eyes catch this much light, 0 to 1 (config
 * `figure.shine`): nothing in the dark, most of it where the light is just
 * short of holding the figure, and NOTHING AT ALL ONCE IT HOLDS. Eyes in the
 * dark mean it can still step. `spill` is the flashlight's spill on its
 * head (`spillAt`).
 */
export function shineOf(level, C, spill = 0) {
    const S = C.figure.shine;
    if (held(level, C)) return 0;
    return S.most * Math.max(smoothstep(S.from, S.full, level / C.light.hold), S.spill.most * spill);
}

/** The same for a figure where it stands, from the light on it (`level`)
 *  and a state worked out once. */
export function figureShineWith(figure, level, lit, C, woods = null) {
    if (held(level, C)) return 0;
    return shineOf(level, C, spillAt(figurePoints(figure, C)[0], lit, C, woods));
}

/**
 * The places the light on a figure is measured ({ x, y, z } each): its
 * head, each shoulder, and then rows down the body (`points.body`), each
 * measured in the middle and at both sides. `figure` is `{ x, z }`, where
 * it stands. The shoulders, and every row, lie across the line from the
 * seat, since a figure faces the seat. A figure is held if any one place
 * is lit: half hidden behind a trunk, it is still caught by its other
 * shoulder.
 *
 * DOWN THE WHOLE OF IT, AND NOT ONLY AT THE TOP. Head and shoulders were
 * all of it until a figure could come close (N4). Twenty meters off the
 * beam is wider than a figure is tall, so the top of it stood for all of
 * it. Two meters off the beam is a spot the size of a plate, and a view
 * level with the seat puts that spot on the figure's middle: lit, plainly,
 * on the screen, with its head and shoulders in the dark above. The rule
 * called that figure free, and it would have walked up to a visitor who
 * had the light square on it. So the rule looks where the picture does.
 * (The sides matter as much as the middle: the flashlight is in the right
 * hand, so close in its spot falls to the right of where the eye looks.)
 *
 * A FIGURE'S OWN SIZE (`figure.size`, 1 unless it says) scales every one
 * of them, as it scales the carving: a small one is measured where a
 * small one is drawn, and a beam passing over its head has not caught it.
 *
 * AND WHICH WAY IT LEANS (`figure.pose`, TASKS N8). One looking round a
 * trunk has its head a forearm out past the bark, in plain sight of the
 * flashlight, while its feet are behind it. Measured as if it stood
 * straight it would be dark to the rule and lit on the screen, so each
 * place above its hips is measured where the lean has put it. AND ONE BENT
 * OVER THE CAMP (2026-12-19) has its head a forearm nearer the fire than
 * its feet are, so that is where its head is measured too.
 */
export function figurePoints(figure, C) {
    const P = C.figure.points;
    const place = (side, y) => figurePlace(figure, side, y, C);
    const points = [place(0, P.head), place(P.half, P.shoulder), place(-P.half, P.shoulder)];
    for (const [y, half] of P.body) points.push(place(0, y), place(half, y), place(-half, y));
    return points;
}

/**
 * Where in the world one place on a figure is: `side` meters to its own
 * left of its middle and `y` up it, AS IT WOULD BE STANDING STRAIGHT AT
 * SIZE ONE, put where its pose and its size have it. One that squats
 * (carving.js `crouch`, 2026-12-23) has every one of them under half as
 * high and well forward, so whatever is drawn on a figure asks here too.
 *
 * AND WHICH WAY ROUND IT IS, AND HOW FAR UP (2026-12-23, evening). One
 * found with its back to the seat (carving.js `yawIn`) has its front, and
 * whatever it holds out in front of it, on the far side of it. One up a
 * tree (`figure.up`, watchers.js `perchFor`) has all of it that much
 * higher. Both are where it is drawn (watcherview.js `place`).
 */
export function figurePlace(figure, side, y, C) {
    const k = figure.size > 0 ? figure.size : 1;
    const range = Math.hypot(figure.x, figure.z) || 1;
    // Across the line from the seat to the figure, toward its own left,
    // and along it toward the seat, which is its front unless it is turned.
    const ax = -figure.z / range;
    const az = figure.x / range;
    const fx = -figure.x / range;
    const fz = -figure.z / range;
    const at = leaned(side, y, figure.pose, C.figure.height);
    const yaw = yawIn(figure.pose);
    const across = at.side * Math.cos(yaw) + at.fore * Math.sin(yaw);
    const along = at.fore * Math.cos(yaw) - at.side * Math.sin(yaw);
    return {
        x: figure.x + (ax * across + fx * along) * k,
        y: at.y * k + (figure.up > 0 ? figure.up : 0),
        z: figure.z + (az * across + fz * along) * k
    };
}

/** The most light on any of the places a figure's light is measured. */
export function figureLight(figure, state, C, woods = null) {
    return figureLightWith(figure, lightFrom(state, C), C, woods);
}

/** The same, from a state worked out once (`lightFrom`). */
export function figureLightWith(figure, lit, C, woods = null) {
    let most = 0;
    for (const point of figurePoints(figure, C)) most = Math.max(most, lightWith(point, lit, C, woods));
    return most;
}

/**
 * The most of the FLASHLIGHT'S OWN light on any of the places a figure's
 * light is measured, from a state worked out once. What staring one down
 * is counted by (watchers.js): the fire and a burning stick hold a figure
 * and do not wear it down.
 */
export function figureBeamWith(figure, lit, C, woods = null) {
    if (!lit.beam) return 0;
    let most = 0;
    for (const point of figurePoints(figure, C)) most = Math.max(most, beamFrom(point, lit.beam, C, woods));
    return most;
}

// ---- What a number draws ---------------------------------------------------------

/** A linear level, 0 to 1, as the screen's sRGB, 0 to 1. */
export function toSrgb(linear) {
    const v = clamp01(linear);
    return v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;
}

/** One sRGB channel, 0 to 255, as a linear level, 0 to 1. */
export function toLinear(channel) {
    const v = clamp01(channel / 255);
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

/**
 * The level, 0 to 255, a matte surface facing the light draws at: `albedo`
 * is its color as a linear share (0 to 1), `light` what arrives. With no
 * tone mapping this is three.js's Lambert sum and its output encode, and
 * nothing else.
 */
export function drawnLevel(albedo, light) {
    return toSrgb(albedo * light / Math.PI) * 255;
}

/** The share of a thing's drawn color the night leaves at `distance`
 *  meters from the eye: three.js's fog, which is a smoothstep, set to
 *  black. `fade` is the config's `night.fade`. */
export function fadeAt(distance, fade) {
    return 1 - smoothstep(fade.near, fade.far, distance);
}
