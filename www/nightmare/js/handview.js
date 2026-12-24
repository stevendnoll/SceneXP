// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * handview.js - the hand that puts the log on (config `hand`, 2026-12-13).
 *
 * UNTIL NOW NOBODY WAS SEEN TO DO ANYTHING AT THIS FIRE. A ring filled, the
 * pile was a log shorter and the flames were taller. Steve, after playing
 * whole nights: "it just isn't very fun or immersive." A visitor who never
 * sees a hand is watching a camp, not sitting in one.
 *
 * IT IS THE HOLD, DRAWN. The hand is as far out as the log has got toward
 * going on (fire.js `feed`), so it and the dial on the fire are one thing
 * said twice: hold, and the hand goes out with the log, and let go early
 * and it comes back with it. Nothing here decides anything. When the hold
 * is done (`fed`) the log leaves the hand and falls to the flames, and the
 * hand goes back empty.
 *
 * THE LEFT HAND, since the flashlight is in the right. UNLESS THE VISITOR
 * HAS AN AVATAR AND IT IS RIGHT-HANDED (Steve, 2026-12-23: "For user's with
 * a custom avatar, could we use their avatar as the player? The only thing
 * we'd see is the arm that gets extended to place a log on the camp fire,
 * but I was hoping we could a. style the arm/hand/clothes to match the
 * avatar; b. use the appropriate arm based on the avatar's handedness").
 * So an arm can be DRESSED (`dressed`): its skin is the avatar's, its
 * sleeve is the avatar's shirt and comes as far down the arm as that shirt
 * does (to the wrist, to above the elbow, or not at all), gloves, arm
 * warmers and thermal or fishnet sleeves go on over that, the hand is a
 * little bigger or smaller as the avatar's is, and the arm a little
 * thicker for one with muscles. AND IT IS THE AVATAR'S OWN LEADING HAND:
 * a right-handed one reaches from the right, which is the same arm in a
 * mirror (`sided`), thumb and all. A visitor with no avatar has the arm
 * this scene always had, on the left, to the last corner
 * (tests/nightmare-stage).
 *
 * (THE FLASHLIGHT DOES NOT CHANGE HANDS. Its beam comes from the right of
 * the eye whoever is holding it (config `torch.hand`), because the rule of
 * light and every shadow in these woods are measured from there, and
 * nothing a visitor can see says which hand it is in.)
 *
 * AN ARM, AND NOT A POLE (Steve, 2026-12-19: "It's a little too long and
 * straight"). Until then it was one tube, stretched from the visitor's side
 * to a hand a meter off, which no arm is. Now it is an upper arm and a
 * forearm of a person's own lengths (`upper`, `fore`), hung from a shoulder
 * beside the eye and bent at an elbow that hangs down and out (`armAt`).
 * The elbow is found from where the wrist is, and the wrist is never so far
 * off that the arm is straight (tests/nightmare-stage). The visitor leans
 * in as they reach, as anybody does (`lean`), and the fire is still farther
 * off than that, so the log is thrown the rest of the way.
 *
 * A HAND, WITH FINGERS. Palm down on the log, four fingers bent over the
 * far side of it and the thumb along the top: cut flat, as everything here
 * is (camp.js), and seen for two seconds.
 *
 * IT IS SEEN BY THE FIRE'S GLOW (`hand.glow`), AND IT HAS A SHAPE BY IT
 * (`hand.form`). The arm is over the fire and looked at from above, so the
 * side that is seen faces away from the only light there is: lit by the
 * scene alone it was a black shape (the first preview), and given one flat
 * glow it was a flat one, a dark stripe with no top or side to it. So the
 * shape is cut into its colors: each face is as bright as it is turned to
 * the fire and to the sky (`formOf`), worked out once for the arm at the
 * end of its reach, and the whole is shown by how well the fire burns, and
 * next to none with the fire out. It is drawn unlit for that reason, and
 * takes the night's fade as everything does.
 *
 * PICTURE ONLY. It casts no shadow into the beam and is no part of the
 * rule of light.
 */

import { logShape, shape, stack, tube, arraysOf, rgbOf } from './camp.min.js';

/** The two sides an arm can reach from. */
export const SIDES = Object.freeze(['left', 'right']);

/** The sleeves an avatar's shirt can have, as shared avatar-1.0.0's `armOf`
 *  says them, and how far down the UPPER arm each one comes, 0 to 1. A
 *  short sleeve ends above the elbow. */
export const SLEEVE_TO = Object.freeze({ long: 1, short: 0.5, none: 0 });

/** What can be worn on an arm under or over that (avatar-1.0.0's ARMWEAR). */
export const ARMWEAR = Object.freeze(['none', 'fishnetSleeves', 'longGloves', 'armWarmers', 'thermalSleeves']);

/** How much thicker an arm with muscles is (avatar-1.0.0's MUSCLES). */
const MUSCLE = Object.freeze({ standard: 1, athletic: 1.08, buff: 1.18 });

/** How bright a color is, 0 to 1, from its linear shares. */
const brightOf = (rgb) => 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];

/**
 * THE SAME ARM ON THE OTHER SIDE: a hand's config in a mirror, so its
 * shoulder, its rest, its reach and the way its elbow hangs are as far to
 * the right as they were to the left, and the log is held by the end that
 * is nearer the visitor on that side. `H.side` says which it is ('left'
 * unless it says). Twice is the arm it began as.
 */
export function sided(H) {
    const over = (p) => ({ ...p, x: -p.x });
    return {
        ...H, side: H.side === 'right' ? 'left' : 'right',
        shoulder: over(H.shoulder), lean: over(H.lean), rest: over(H.rest), over: over(H.over), elbow: over(H.elbow), hold: -H.hold
    };
}

/**
 * HOW MUCH OF ITS OWN COLOR A PIECE OF CLOTH SHOWS BY THE FIRE (`hand.glow`).
 * The scene's own sleeve is nearly black and is shown at `sleeve` times its
 * color, or it would be a hole in the picture. A white shirt shown at that
 * would be a lamp. So cloth is shown at `sleeve` when it is black, at
 * `palm` (which is skin's) when it is as bright as the scene's own skin or
 * brighter, and in between by how bright it is. `rgb` is linear shares.
 */
export function clothGlow(rgb, H) {
    const skin = brightOf(rgbOf(H.palm.color)) || 1;
    const dark = Math.max(0, Math.min(1, 1 - brightOf(rgb) / skin));
    return H.glow.palm + (H.glow.sleeve - H.glow.palm) * dark;
}

/**
 * A hand's config DRESSED AS AN AVATAR'S ARM. `look` is shared
 * avatar-1.0.0's `armOf(avatar)`: `{ handed, skin, shirt, sleeve, armwear,
 * armwearColor, hand, muscles }`. With no look it is the config's own arm,
 * untouched. What comes back is a config like the one it was given, on the
 * avatar's leading side (`sided`), with:
 *
 *   wear   what each stretch of the arm is cut in: `upper` and `fore`, each
 *          a list of `{ to, color, glow, bare }` from the shoulder (or the
 *          elbow) down, `to` being how far along that part the stretch
 *          runs, 0 to 1. `cuff` is the band at the wrist, or null for an
 *          arm that ends in skin. `glow` is how much of its color it shows
 *          by the fire (skin as the palm does, cloth by `clothGlow`).
 *   palm, fingers, thumb   the avatar's skin (or its glove), and sized as
 *          its hand is: HALF as far from standard as the avatar's own, since
 *          an avatar's XL is a cartoon's, and this hand is seen from a
 *          forearm away.
 *   sleeve the arm's own radii: thicker with muscles, and thinner wherever
 *          it is bare (`bare`), since a sleeve stands off an arm.
 *
 * Anything a look does not say, or says wrongly, is the config's own.
 */
export function dressed(H, look = null) {
    if (!look || typeof look !== 'object') return H;
    const S = H.sleeve;
    const number = (value, fallback) => (Number.isFinite(value) ? value : fallback);
    const skin = number(look.skin, H.palm.color);
    const shirt = number(look.shirt, S.color);
    const layer = number(look.armwearColor, S.color);
    const armwear = ARMWEAR.includes(look.armwear) ? look.armwear : 'none';
    const down = SLEEVE_TO[look.sleeve] ?? SLEEVE_TO.long;
    const SKIN = { color: skin, glow: H.glow.palm, bare: true };
    const cloth = (color, extra = {}) => ({ color, glow: clothGlow(rgbOf(color), H), bare: false, ...extra });
    // What is on the skin where the shirt is not: a thermal sleeve is
    // cloth, and a fishnet one is the skin seen through it, darker.
    const net = rgbOf(skin).map((share, i) => share * 0.45 + rgbOf(layer)[i] * 0.25);
    const under = armwear === 'thermalSleeves' ? cloth(layer, { bare: true })
        : armwear === 'fishnetSleeves' ? { rgb: net, glow: H.glow.palm, bare: true }
            : SKIN;
    const upper = [];
    if (down > 0) upper.push({ to: down, ...cloth(shirt) });
    if (down < 1) upper.push({ to: 1, ...under });
    let fore;
    let cuff = null;
    if (down >= 1) {
        // The shirt, to the wrist, with a cuff a shade off it. (Only a
        // glove's hand shows under a long sleeve: avatar-layers.)
        fore = [{ to: 1, ...cloth(shirt) }];
        const band = rgbOf(shirt).map((share) => (brightOf(rgbOf(shirt)) > 0.25 ? share * 0.78 : share * 1.35 + 0.01));
        cuff = { rgb: band, glow: clothGlow(band, H), radius: S.cuff.radius };
    } else if (armwear === 'longGloves') {
        fore = [{ to: 1, ...cloth(layer, { bare: true }) }];
    } else if (armwear === 'armWarmers') {
        // Baggy over the forearm, from a little below the elbow to the wrist.
        fore = [{ to: 0.22, ...under }, { to: 1, ...cloth(layer) }];
        cuff = { rgb: rgbOf(layer).map((share) => share * 0.85), glow: clothGlow(rgbOf(layer), H), radius: S.cuff.radius * 0.95 };
    } else {
        fore = [{ to: 1, ...under }];
    }
    const gloved = armwear === 'longGloves';
    const hand = 1 + (Math.max(0.6, Math.min(1.6, number(look.hand, 1))) - 1) * 0.5;
    const thick = MUSCLE[look.muscles] || 1;
    // A glove is cloth, and is shown as cloth is, by the palm's own glow.
    const handColor = gloved ? rgbOf(layer).map((share) => share * clothGlow(rgbOf(layer), H) / H.glow.palm) : rgbOf(skin);
    const out = {
        ...H, side: 'left',
        wear: { upper, fore, cuff, bare: 0.86 },
        sleeve: { ...S, radius: S.radius.map((radius) => radius * thick) },
        palm: { ...H.palm, rgb: handColor, width: H.palm.width * hand, thick: H.palm.thick * hand, length: H.palm.length * hand },
        fingers: { ...H.fingers, width: H.fingers.width.map((w) => w * hand), thick: H.fingers.thick.map((t) => t * hand) },
        thumb: { ...H.thumb, radius: H.thumb.radius.map((radius) => radius * hand) }
    };
    return look.handed === 'right' ? sided(out) : out;
}

/** A cut shape's arrays in a mirror, left for right: every corner's x the
 *  other way, and each triangle wound the other way so it still faces out. */
export function mirroredArrays(arrays) {
    const flip = (from, sign) => {
        const out = new Float32Array(from.length);
        for (let i = 0; i < from.length; i += 9) {
            // The first corner, then the third, then the second.
            [0, 6, 3].forEach((source, k) => {
                out[i + k * 3] = from[i + source] * sign;
                out[i + k * 3 + 1] = from[i + source + 1];
                out[i + k * 3 + 2] = from[i + source + 2];
            });
        }
        return out;
    };
    return { position: flip(arrays.position, -1), normal: flip(arrays.normal, -1), color: flip(arrays.color, 1), triangles: arrays.triangles };
}

/** GLSL's smoothstep, from 0 to 1. */
function ease(t) {
    const k = Math.max(0, Math.min(1, t));
    return k * k * (3 - 2 * k);
}

/**
 * Where the hand is with the log `out` of the way to the fire, 0 to 1:
 * `{ x, y, z }`, eased at both ends and lifted a little in the middle. `H`
 * is the config's `hand`.
 */
export function handAt(out, H) {
    const k = ease(out);
    return {
        x: H.rest.x + (H.over.x - H.rest.x) * k,
        y: H.rest.y + (H.over.y - H.rest.y) * k + H.lift * Math.sin(Math.PI * k),
        z: H.rest.z + (H.over.z - H.rest.z) * k
    };
}

const minus = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const plus = (a, b, k = 1) => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
const dotOf = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const lengthOf = (a) => Math.hypot(a.x, a.y, a.z);
const unitOf = (a) => {
    const length = lengthOf(a) || 1;
    return { x: a.x / length, y: a.y / length, z: a.z / length };
};

/**
 * The three ways of a part that points down `z`: `{ x, y, z }`, each one
 * unit long, `y` as near straight up as it can be. It is three.js's own
 * `lookAt` for a thing that is not a camera, so what is cut here in a
 * part's own measure is drawn where the scene turns it.
 */
export function frameOf(z) {
    const x = unitOf({ x: z.z, y: 0, z: -z.x });
    return { x, y: { x: z.y * x.z - z.z * x.y, y: z.z * x.x - z.x * x.z, z: z.x * x.y - z.y * x.x }, z };
}

/**
 * The whole arm with the log `out` of the way to the fire, 0 to 1:
 * `{ shoulder, elbow, wrist, aim, grip, bend }`. The wrist is where
 * `handAt` has it and the shoulder comes forward by `lean` as it reaches.
 * THE ELBOW IS FOUND, NOT PLACED: it is the one spot that is the upper
 * arm's length from the shoulder and the forearm's from the wrist, on the
 * side `elbow` says it hangs. `aim` is the way the hand points, one unit
 * long: between the forearm's own line and the line to the fire. `grip` is
 * the middle of the log, which is under the palm and `hold` to the
 * visitor's left of it, and `bend` the angle at the elbow in radians,
 * which is PI for an arm held straight. `H` is the config's
 * `hand` and `fire` where the fire is.
 */
export function armAt(out, H, fire) {
    const k = ease(out);
    const shoulder = plus(H.shoulder, H.lean, k);
    const reach = minus(handAt(out, H), shoulder);
    // No farther than the arm is long, and no nearer than it folds.
    const most = (H.upper + H.fore) * 0.999;
    const least = Math.abs(H.upper - H.fore) + 0.01;
    const d = Math.max(least, Math.min(most, lengthOf(reach)));
    const axis = unitOf(reach);
    const wrist = plus(shoulder, axis, d);
    // Along the line to the wrist, and then out to the side of it.
    const along = (d * d + H.upper * H.upper - H.fore * H.fore) / (2 * d);
    const off = Math.sqrt(Math.max(0, H.upper * H.upper - along * along));
    const hang = unitOf(plus(H.elbow, axis, -dotOf(H.elbow, axis)));
    const elbow = plus(plus(shoulder, axis, along), hang, off);
    const cos = (H.upper * H.upper + H.fore * H.fore - d * d) / (2 * H.upper * H.fore);
    const fore = unitOf(minus(wrist, elbow));
    const toFire = unitOf(minus(fire, wrist));
    const aim = unitOf(plus({ x: fore.x * (1 - H.wrist), y: fore.y * (1 - H.wrist), z: fore.z * (1 - H.wrist) }, toFire, H.wrist));
    const frame = frameOf(aim);
    const grip = plus(plus(plus(wrist, aim, H.palm.length * H.grip), frame.y, -H.under), frame.x, H.hold);
    return { shoulder, elbow, wrist, aim, grip, bend: Math.acos(Math.max(-1, Math.min(1, cos))) };
}

/**
 * How bright a face is cut, about 1: by how squarely it is turned to the
 * fire and to the sky. `normal` and `toFire` are `[x, y, z]`, one unit
 * long, in the same measure, and `M` is the config's `hand.form`.
 */
export function formOf(normal, toFire, M) {
    const fire = Math.max(0, normal[0] * toFire[0] + normal[1] * toFire[1] + normal[2] * toFire[2]);
    return M.base + M.fire * fire + M.sky * Math.max(0, normal[1]);
}

/** A shape's colors, each face made as bright as `formOf` says. */
function formed(out, toFire, M) {
    for (let i = 0; i < out.color.length; i += 3) {
        const k = formOf([out.normal[i], out.normal[i + 1], out.normal[i + 2]], toFire, M);
        for (let c = 0; c < 3; c++) out.color[i + c] *= k;
    }
    return out;
}

/** A way in the world (`{ x, y, z }`) as a part turned to `frame` has it,
 *  `[x, y, z]`. */
const within = (way, frame) => [dotOf(way, frame.x), dotOf(way, frame.y), dotOf(way, frame.z)];

/** Faces each a little lighter or darker than the last, as cloth and skin
 *  are: by where the face is, so it is the same every time. */
function worn(color, share) {
    return (middle) => {
        const k = Math.sin(middle[0] * 913.7 + middle[1] * 517.3 + middle[2] * 271.9) * share;
        return [color[0] * (1 + k), color[1] * (1 + k), color[2] * (1 + k)];
    };
}

/** A ring across a part that runs down z: `wide` by `thick`, its corners
 *  cut off, at `z` and lifted by `y`. */
function slab(z, wide, thick, y = 0) {
    const w = wide / 2;
    const t = thick / 2;
    return [[-w, y - t * 0.45, z], [-w, y + t * 0.45, z], [-w * 0.7, y + t, z], [w * 0.7, y + t, z],
        [w, y + t * 0.45, z], [w, y - t * 0.45, z], [w * 0.7, y - t, z], [-w * 0.7, y - t, z]];
}

/**
 * The arm as three cut shapes, each in its own part's measure, which is
 * its joint at the origin and the next joint down +z (`frameOf`):
 * `{ upper, fore, hand, log }`, each `{ position, normal, color,
 * triangles }` as camp.js cuts them.
 *
 *   upper  the sleeve from behind the shoulder (`sleeve.back`, so its end
 *          is never in the view) to the elbow, rounded off past it
 *   fore   the sleeve from the elbow to its cuff at the wrist
 *   hand   the palm, four fingers bent round the log and the thumb, all
 *          one shape. The thumb is on -x, which is the visitor's right:
 *          it is a left hand, palm down.
 *   log    one of the pile's own, lying along x about its own middle
 *
 * `H` is the config's `hand`, `P` its `camp.woodpile` and `fire` where the
 * fire is: each face is as bright as `formOf` has it with the arm at the
 * end of its reach.
 *
 * AN ARM THAT IS DRESSED (`dressed`, `H.wear`) is cut in what it wears,
 * stretch by stretch, and is as thick as a bare arm where it is bare. AN
 * ARM ON THE RIGHT (`H.side`) is cut as the left one and then turned over
 * in a mirror (`mirroredArrays`), so its thumb is on the other side and
 * every face still has the fire on the side the fire is.
 */
export function armShapes(H, P, fire) {
    if (H.side === 'right') {
        const cut = armShapes(sided(H), P, { ...fire, x: -fire.x });
        return { upper: mirroredArrays(cut.upper), fore: mirroredArrays(cut.fore), hand: mirroredArrays(cut.hand), log: mirroredArrays(cut.log) };
    }
    const full = armAt(1, H, fire);
    const lit = (from, to) => within(unitOf(minus(fire, plus(from, minus(to, from), 0.5))), frameOf(unitOf(minus(to, from))));
    const S = H.sleeve;
    const W = H.wear || null;
    const cloth = worn(rgbOf(S.color), S.worn);
    // What a stretch of a dressed arm is cut in. Each is cut at its own
    // glow over the sleeve's, since both halves of the arm are drawn in the
    // one material and that material is as bright as the sleeve's glow.
    const wornIn = (stretch) => worn((stretch.rgb || rgbOf(stretch.color)).map((share) => share * stretch.glow / H.glow.sleeve), S.worn);
    const stretchAt = (list, share) => list.find((stretch) => share <= stretch.to) || list[list.length - 1];
    const paint = (list, length) => {
        const made = list.map(wornIn);
        return (middle, normal) => made[list.indexOf(stretchAt(list, middle[2] / length))](middle, normal);
    };
    // How thick the arm is at a place: a sleeve's own, or a bare arm's.
    const thin = (list, share) => (W && stretchAt(list, share).bare ? W.bare : 1);

    const upper = shape();
    tube(upper, [[0, 0, -S.back], [0, 0, H.upper * 0.4], [0, 0, H.upper], [0, 0, H.upper + S.radius[1] * 0.55], [0, 0, H.upper + S.radius[1]]],
        W ? [S.radius[0] * thin(W.upper, 0), S.radius[0] * thin(W.upper, 0.4), S.radius[1] * thin(W.upper, 1), S.radius[1] * 0.8 * thin(W.upper, 1), S.radius[1] * 0.4 * thin(W.upper, 1)]
            : [S.radius[0], S.radius[0], S.radius[1], S.radius[1] * 0.8, S.radius[1] * 0.4], S.sides,
        W ? paint(W.upper, H.upper) : cloth);
    formed(upper, lit(full.shoulder, full.elbow), H.form);

    // The forearm: rounded off behind the elbow, so the two meet as one
    // sleeve however the arm is bent, and ending in a cuff.
    const fore = shape();
    const cuff = H.fore - S.cuff.length;
    if (W) {
        const band = W.cuff ? wornIn(W.cuff) : null;
        const wrist = S.radius[2] * thin(W.fore, 1);
        const end = W.cuff ? W.cuff.radius : wrist;
        const over = paint(W.fore, H.fore);
        tube(fore, [[0, 0, -S.radius[1]], [0, 0, -S.radius[1] * 0.55], [0, 0, 0], [0, 0, H.fore * 0.35], [0, 0, cuff - 0.006], [0, 0, cuff], [0, 0, H.fore + 0.004]],
            [S.radius[1] * 0.4 * thin(W.fore, 0), S.radius[1] * 0.8 * thin(W.fore, 0), S.radius[1] * thin(W.fore, 0), S.radius[1] * 0.96 * thin(W.fore, 0.35), wrist, end, end * 0.97], S.sides,
            (middle, normal) => (band && middle[2] > cuff - 0.003 ? band(middle, normal) : over(middle, normal)));
    } else {
        const band = rgbOf(S.cuff.color);
        tube(fore, [[0, 0, -S.radius[1]], [0, 0, -S.radius[1] * 0.55], [0, 0, 0], [0, 0, H.fore * 0.35], [0, 0, cuff - 0.006], [0, 0, cuff], [0, 0, H.fore + 0.004]],
            [S.radius[1] * 0.4, S.radius[1] * 0.8, S.radius[1], S.radius[1] * 0.96, S.radius[2], S.cuff.radius, S.cuff.radius * 0.97], S.sides,
            (middle, normal) => (middle[2] > cuff - 0.003 ? band : cloth(middle, normal)));
    }
    formed(fore, lit(full.elbow, full.wrist), H.form);

    // The hand, down its own +z from the wrist.
    const hand = shape();
    const A = H.palm;
    const tone = A.rgb || rgbOf(A.color);
    const skin = worn(tone, A.worn);
    stack(hand, [slab(-0.025, A.width * 0.62, A.thick * 0.95), slab(A.length * 0.25, A.width * 0.84, A.thick),
        slab(A.length * 0.68, A.width, A.thick), slab(A.length, A.width * 0.97, A.thick * 0.86)], skin);
    // The fingers go round the log: its middle is `under` the palm, and a
    // finger's own middle is its half thickness clear of the bark.
    const G = H.fingers;
    const zc = A.length * H.grip;
    G.reach.forEach((reach, i) => {
        const thick = G.thick[i];
        const round = P.radius + thick / 2;
        const at = (turn) => [zc + round * Math.sin(turn), -H.under + round * Math.cos(turn)];
        const first = Math.asin(Math.min(1, (A.length - zc) / round));
        const path = [[A.length - 0.012, -A.thick * 0.12], at(first + 0.12), at((first + reach) / 2 + 0.06), at(reach)];
        const x = (i - (G.reach.length - 1) / 2) * (A.width * 0.97 / G.reach.length);
        const rings = path.map(([z, y], j) => {
            const before = path[Math.max(0, j - 1)];
            const after = path[Math.min(path.length - 1, j + 1)];
            const length = Math.hypot(after[0] - before[0], after[1] - before[1]) || 1;
            // Square to the finger's own line, in the plane it bends in.
            const up = [(after[0] - before[0]) / length, -(after[1] - before[1]) / length];
            const w = G.width[i] / 2 * (j === path.length - 1 ? 0.82 : 1);
            const t = thick / 2 * (j === path.length - 1 ? 0.8 : 1);
            return [[x - w, y + up[0] * t, z + up[1] * t], [x + w, y + up[0] * t, z + up[1] * t],
                [x + w, y - up[0] * t, z - up[1] * t], [x - w, y - up[0] * t, z - up[1] * t]];
        });
        stack(hand, rings, worn(tone.map((share) => share * (1 - G.shade * (i % 2))), A.worn));
    });
    // The thumb: off the side of the palm that is toward the visitor's
    // middle, and along the top of the log.
    const T = H.thumb;
    tube(hand, T.path.map(([x, y, z]) => [x * A.width, y * A.thick, z * A.length]), T.radius, 5, skin);
    formed(hand, within(unitOf(minus(fire, full.wrist)), frameOf(full.aim)), H.form);

    // The log, lying along x: across the hand.
    const made = logShape(P);
    const log = shape();
    for (let i = 0; i < made.position.length; i += 3) {
        log.position.push(-made.position[i + 1], made.position[i], made.position[i + 2]);
        log.normal.push(-made.normal[i + 1], made.normal[i], made.normal[i + 2]);
    }
    for (const value of made.color) log.color.push(value);
    formed(log, within(unitOf(minus(fire, full.grip)), frameOf(full.aim)), H.form);

    return { upper: arraysOf(upper), fore: arraysOf(fore), hand: arraysOf(hand), log: arraysOf(log) };
}

/** How much of its own color the hand shows, 0 to 1, for a fire with
 *  `fuel` in it: never quite nothing, so a log put on a dead fire is still
 *  put on by somebody. `H` is the config's `hand`. */
export function glowOf(fuel, H) {
    const k = Math.sqrt(Math.max(0, Math.min(1, fuel || 0)));
    return H.glow.least + (1 - H.glow.least) * k;
}

/**
 * Where a tossed log is `t` seconds after it left the hand, from `from` to
 * the fire at `to`: `{ x, y, z, done }`. `H` is the config's `hand`.
 */
export function tossAt(t, from, to, H) {
    const k = Math.max(0, Math.min(1, t / H.toss));
    return {
        x: from.x + (to.x - from.x) * k,
        y: from.y + (to.y - from.y) * k + 4 * H.arc * k * (1 - k),
        z: from.z + (to.z - from.z) * k,
        done: k >= 1
    };
}

/** A cut shape as a mesh, drawn in its own colors. */
function meshOf(arrays, material, name) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(arrays.position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(arrays.normal, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(arrays.color, 3));
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    return mesh;
}

/**
 * The arm in the scene. `update(dt, { feed, fed, fuel })` each frame:
 * `feed` is how far the hold has got, 0 to 1 (fire.js), `fed` whether a
 * log has just gone on, and `fuel` how well the fire is burning, which is
 * what the arm is seen by. Returns `{ group, upper, fore, palm, log, state,
 * update, reset, dress, hand }`: `upper` and `fore` are the sleeve's two
 * halves, and `palm` is the whole hand.
 *
 * `dress(look, side)` makes it an avatar's arm (`dressed`), or the scene's
 * own again with no look, at any time: the avatar is read after the scene
 * is up, and never while a log is in the hand. `hand()` is the config the
 * arm is cut from now, with its `side`.
 */
export function createHandView(scene, config, look = null) {
    let H = dressed(config.hand, look);
    const P = config.camp.woodpile;
    const F = { x: config.fire.at.x, y: config.fire.at.y, z: config.fire.at.z };
    const group = new THREE.Group();
    group.name = 'hand';
    group.visible = false;

    // Each is drawn in the colors cut into it, and is as bright as the
    // fire has it: its material's own color is the glow.
    const unlit = () => new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, dithering: true });
    const cloth = unlit();
    const skin = unlit();
    const wood = unlit();
    let shapes = armShapes(H, P, F);
    const upper = meshOf(shapes.upper, cloth, 'upper-arm');
    const fore = meshOf(shapes.fore, cloth, 'forearm');
    const palm = meshOf(shapes.hand, skin, 'palm');
    group.add(upper, fore, palm);

    // The log: one of the pile's own, held across the hand, and its own
    // thing in the scene once it has left it.
    const log = meshOf(shapes.log, wood, 'log-in-hand');
    log.visible = false;
    scene.add(log);

    // How far out the hand is, whether it holds a log, and a log in the
    // air: seconds since it left the hand, and where from.
    // `landed` is whether it came down in the fire on this very frame.
    const state = { out: 0, holding: false, tossed: null, landed: false };
    const lit = [[cloth, H.glow.sleeve], [skin, H.glow.palm], [wood, H.glow.log]];
    // The glow's color: white, taken `warm` of the way to the fire's own.
    const tint = new THREE.Color(0xffffff).lerp(new THREE.Color(config.fire.color), H.glow.warm);
    let glowing = null;

    /** Which way the log lies for a hand pointing down `aim`: across it. */
    const acrossOf = (aim) => Math.atan2(-aim.x, -aim.z);

    function update(dt, { feed = 0, fed = false, fuel = 1 } = {}) {
        // By the fire's glow, redone only when the fire has changed.
        const glow = Math.round(glowOf(fuel, H) * 50) / 50;
        if (glow !== glowing) {
            glowing = glow;
            for (const [material, share] of lit) material.color.copy(tint).multiplyScalar(share * glow);
        }
        state.landed = false;
        if (fed) {
            // IT GOES ON: from where the hand is, to the fire.
            const from = armAt(1, H, F);
            state.tossed = { t: 0, from: from.grip, turn: acrossOf(from.aim) };
            state.holding = false;
            state.out = 1;
        } else if (feed > 0) {
            state.out = Math.max(state.out, feed);
            state.holding = true;
        } else if (state.out > 0) {
            state.out = Math.max(0, state.out - dt / H.back);
            if (state.out <= 0) state.holding = false;
        }

        group.visible = state.out > 0;
        const arm = group.visible ? armAt(state.out, H, F) : null;
        if (arm) {
            // Each part at its joint, pointing at the next one.
            upper.position.set(arm.shoulder.x, arm.shoulder.y, arm.shoulder.z);
            upper.lookAt(arm.elbow.x, arm.elbow.y, arm.elbow.z);
            fore.position.set(arm.elbow.x, arm.elbow.y, arm.elbow.z);
            fore.lookAt(arm.wrist.x, arm.wrist.y, arm.wrist.z);
            palm.position.set(arm.wrist.x, arm.wrist.y, arm.wrist.z);
            palm.lookAt(arm.wrist.x + arm.aim.x, arm.wrist.y + arm.aim.y, arm.wrist.z + arm.aim.z);
        }

        if (state.tossed) {
            state.tossed.t += dt;
            const at = tossAt(state.tossed.t, state.tossed.from, F, H);
            log.position.set(at.x, at.y, at.z);
            log.rotation.set(state.tossed.t * 5, state.tossed.turn, 0);
            log.visible = !at.done;
            state.landed = at.done;
            if (at.done) state.tossed = null;
        } else if (state.holding && arm) {
            log.position.set(arm.grip.x, arm.grip.y, arm.grip.z);
            log.rotation.set(0, acrossOf(arm.aim), 0);
            log.visible = true;
        } else {
            log.visible = false;
        }
        return state.out;
    }

    /** Put the hand away at once, for a new night. */
    function reset() {
        state.out = 0;
        state.holding = false;
        state.tossed = null;
        state.landed = false;
        group.visible = false;
        log.visible = false;
    }

    /** Cut the arm again as an avatar's (`dressed`), or as the scene's own
     *  with no look, and on `side` if one is named, whatever hand the look
     *  leads with. The hand is put away first: an arm does not change its
     *  sleeve, or its side, half way to the fire. Returns the side. */
    function dress(next = null, side = null) {
        reset();
        H = dressed(config.hand, next);
        if (SIDES.includes(side) && (H.side || 'left') !== side) H = sided(H);
        shapes = armShapes(H, P, F);
        for (const [mesh, arrays] of [[upper, shapes.upper], [fore, shapes.fore], [palm, shapes.hand], [log, shapes.log]]) {
            for (const name of ['position', 'normal', 'color']) mesh.geometry.setAttribute(name, new THREE.BufferAttribute(arrays[name], 3));
            if (mesh.geometry.computeBoundingSphere) mesh.geometry.computeBoundingSphere();
        }
        return H.side || 'left';
    }

    scene.add(group);
    return { group, upper, fore, palm, log, state, update, reset, dress, hand: () => H };
}
