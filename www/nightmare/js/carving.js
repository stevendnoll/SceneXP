// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * carving.js - a carved figure, as a list of cut blocks (PLANNING 5.1).
 *
 * PURE. No three.js: a figure here is nothing but corners, so its shape and
 * its poses are tested and drawn to a still without a browser.
 * watcherview.js turns the corners into triangles.
 *
 * THE POLYGONS ARE THE FICTION (PRD principle 8). These are figures somebody
 * cut out of wood with an axe: a head taller than it is wide under a heavy
 * brow, a narrow body, arms hung from the shoulders that reach too far
 * down, two legs. Every face of every block is a flat cut, and no two
 * figures are cut quite alike, because each corner is pulled about a
 * little by the figure's own seed.
 *
 * A BLOCK IS A COLUMN: a stack of rectangles, each with its own width and
 * depth, so it tapers, thickens and bends on its way up (`BLOCKS`). What
 * comes out is one PIECE for each stretch between two of them: its foot's
 * corners and then its top's, each going round the same way (back left,
 * back right, front right, front left, with the ridge between the two
 * fronts where a block has one). A figure stands on y = 0 facing +z, with
 * +x to its own left.
 *
 * A POSE IS A FEW ANGLES AND NOTHING ELSE. The figures are never animated:
 * a figure is only ever seen standing still, in one pose or another, and it
 * changes pose only in the dark. So a pose turns whole blocks about a joint
 * (the neck, each shoulder, each hip, the hips again for a lean), and there
 * is nothing in between two poses to draw.
 *
 * BUILT TO BE SEEN FROM THREE METERS (PLANNING 5.3). The fire's ebb brings
 * figures into the camp, so the planes are large and the edges hard, and
 * every block of the body is at least `LEAST` across.
 *
 * WHAT THE FIRST STILLS TAUGHT (2026-12-12, scripts/nightmare-preview.mjs).
 * Plain boxes with square black eyes were a toy robot. A wide chest over a
 * thin waist was a cartoon strongman. Arms held out level were a
 * sleepwalker. What reads as carved, and as wrong in the right way, is
 * narrow, long in the head, close in the arms, ridged down its front, and
 * hollow under the brow without being black there.
 *
 * WHAT STEVE'S FIRST NIGHTS TAUGHT (2026-12-13: "a good start, but they
 * could be a little scarier. Maybe taller, thinner, and a little darker").
 * At 2.1 m and a person's proportions it was a person made of wood, and a
 * person is not frightening to be watched by. It is cut again at 2.7 m and
 * NOTHING ABOUT IT IS A PERSON'S SIZE: the legs are half of it, the body
 * is short and narrow over them, the neck is long and carries the head
 * forward, the head is no bigger than it was and so is small up there, and
 * the arms hang past the knee to a long tapered end. Among bare trunks,
 * in the dark, it is one more trunk until the light finds its face.
 *
 * AND WHAT HIS NEXT ONES DID (2026-12-13: "a little too square/boxy", and
 * "more realistic hands, but with long thin claw-like fingers"). Every
 * limb was a square stick and the shoulders were the corners of a plank.
 * So the limbs, the body, the neck and the feet are cut ROUND: eight sides
 * and not four, still flat cuts every one, which is a thing whittled and
 * not a thing sawn. The shoulders slope up into the neck and each arm is
 * capped over its top. And the arms no longer end in a point: each ends in
 * a narrow hand, the back of it to the front, with four fingers longer
 * than the hand itself, hooked at the last joint, and a thumb. A figure
 * always faces the seat, so the fingers are spread across what the visitor
 * sees. The face is as it was.
 *
 * AND A WEEK ON IT WAS STILL NOT FRIGHTENING (Steve, 2026-12-19: "The
 * figures still don't look scary"). Tall, thin, dark and clawed, it was a
 * shop mannequin: a small calm face with two neat hollows and no mouth, held
 * level on a straight back, and the same whether it stood at thirty meters
 * or at four. Three things, and each is only ever seen changed, never
 * changing, because a pose is still taken in the dark:
 *
 *   A FACE WITH THREE HOLES IN IT. The hollows are long, black and unalike,
 *   one of them dragged down the cheek. Under them is a MOUTH, a hole cut
 *   straight down the mask, and it is the one part of a figure that is
 *   not the same from pose to pose: `gape` drops the chin and the bottom of
 *   the mouth with it, so the face grows longer as it opens (`GAPE`).
 *
 *   A BACK THAT BENDS. `stoop` puts everything above the hips forward, over
 *   whoever is sitting, and the arms come away from the sides.
 *
 *   FINGERS THAT OPEN. `splay` fans each finger from its knuckle.
 *
 * So the nearer one has come, the worse it is to find (config
 * `watch.poses`, watchers.js `poseAfter`): far off it stands as it always
 * did, and by the fire's edge it is bent over the camp with its hands open
 * and its mouth down to its chest.
 *
 * AND CLOSE, IT COMES DOWN TO THE VISITOR (Steve, 2026-12-23: "When the
 * figures are really close to the user, the user's flashlight usually ends up
 * at waist level - so I'm basically looking at the figures' stomachs, which
 * isn't very scary. Would it make sense to have the figures bend over and
 * looking at the user with their hands up in a scary pose"). It did make
 * sense, and a still made the case: a flashlight held level from a seat is
 * under a meter off the ground, and three meters away its whole circle is
 * below the hips of a thing three meters tall. A back that bends from the
 * hips cannot bring a face down that far, so the carving was given TWO MORE
 * JOINTS, A KNEE AND AN ELBOW (`KNEE`, `ELBOW`, `foldOf`). With them it
 * squats on its heels, its knees up and out to either side, leans in between
 * them, and holds a face at the height the flashlight is held at, with a
 * hand open on either side of it (`crouch`, `squat`). Still never seen to move: a
 * pose is taken in the dark, as every pose is.
 */

import { seeded } from './woods.min.js';

/** The height the blocks below are measured for. A figure of another
 *  height is this one scaled. */
export const DRAWN_HEIGHT = 2.7;

/** The least any block of the body measures, across, at the drawn height.
 *  The face's own cuts (the brow, the nose, the hollows) are finer. */
export const LEAST = 0.05;

/**
 * The blocks of a figure standing straight, at the drawn height. Each is
 * `{ name, part, tone, x, sections, round, ridge, face, fine }`. A block
 * is a COLUMN: a stack of rings, `sections`, each `[y, width, depth, z,
 * dx]`, the height it is at, how wide and deep the block is there, how far
 * forward its middle sits, and (seldom) how far to the side of `x`, which
 * is where the block's middle is otherwise. Two sections make a plain
 * tapered block. More make one that thickens, thins and bends on its way
 * up, as a limb does.
 *
 * `round` IS HOW MANY SIDES A RING HAS. A block without it is a rectangle,
 * four corners, and that is the head and the face. A block with it is cut
 * round, its corners on an oval `width` across and `depth` deep, the first
 * at the middle of its back and the middle one at the middle of its front.
 *
 * A RIDGE IS WHAT MAKES IT A CARVING AND NOT A BOX. A block with `ridge`
 * has the middle of its front that much proud of the rest (on a rectangle,
 * a fifth corner there), so its front is two planes that meet along a
 * line: the keel down a chest, the line of a nose down a mask, a shin. Lit
 * from one side the two planes take the light differently, and the figure
 * has a shape even in a light that comes from straight ahead.
 *
 * `part` is the joint a block turns with, and `tone` what it is cut from:
 * the wood of the body, the paler wood of the mask (the face is what the
 * light is looking for, so it is the last of it to go dark), the pale of a
 * hand and its fingers (`claw`, 2026-12-23: with the body as dark as the
 * bark behind it, a face and two hands are what a light finds), the dark of
 * a hollow, or the glint of an eye. `face` and `fine` mark the only cuts
 * finer than `LEAST`: the face's own, and the fingers.
 *
 * THE WHOLE FIGURE FITS INSIDE THE LOG IT WAS CUT FROM. It is narrow, its
 * arms lie against its sides, its legs are parted by a slot, and its head
 * is a long mask under a heavy brow, pushed a little forward. Standing as
 * a post it is a carving. With an arm away from its side it is something
 * else.
 */

/** How round a limb is cut, the flat of a hand, and a finger (a diamond:
 *  a ridge down its back, which is the bone of it). */
const ROUND = 8;
const BONE = 4;

/**
 * THE FINGERS, on each hand from the thumb's side outward: where the
 * knuckle is (`at`, meters out from the middle of the hand, and `y`), how
 * long the finger is, and how far it has splayed by its tip (`fan`). They
 * are two or three times as long as the hand they hang from.
 */
const FINGERS = Object.freeze([
    { name: 'index', at: -0.024, y: 0.872, long: 0.27, fan: -0.004, open: -1 },
    { name: 'middle', at: -0.008, y: 0.866, long: 0.305, fan: 0.003, open: -0.3 },
    { name: 'ring', at: 0.008, y: 0.868, long: 0.28, fan: 0.009, open: 0.4 },
    { name: 'little', at: 0.022, y: 0.876, long: 0.215, fan: 0.014, open: 1.1 }
]);

/** How far the outermost finger turns from its knuckle in a hand fully
 *  open (a pose's `splay` of 1), in radians. `open` above is each finger's
 *  share of it: outward for the little finger, inward for the first. */
const SPLAY = 0.34;

/**
 * THE MOUTH OPENING, at the drawn height: with a pose's `gape` at 1 the chin
 * and the bottom of the mouth are this much lower (`drop`) and a little
 * farther forward (`forward`, so a head that is looking down does not put
 * its chin through its own neck).
 */
export const GAPE = Object.freeze({ drop: 0.115, forward: 0.022 });

/** How far out from the arm's own line the hand hangs: the forearm drifts
 *  away from the thigh on its way down, so the hand clears it. */
const CARRY = 0.008;

/**
 * A finger, from its tip up to its knuckle: a point, the last joint, the
 * middle joint, and the root. THE HOOK IS IN THE LAST JOINT. The finger
 * bows forward to its middle joint and then comes back past where it
 * began, toward the palm, which faces behind: so it is a claw from the
 * side and a long thin finger from in front.
 */
function fingerSections({ at, y, long, fan }) {
    const z = 0.01;
    const x = CARRY + at;
    return [
        [y - long, 0.005, 0.005, z - 0.055, x + fan],
        [y - long * 0.7, 0.013, 0.014, z - 0.012, x + fan * 0.62],
        [y - long * 0.37, 0.017, 0.019, z + 0.012, x + fan * 0.3],
        [y + 0.012, 0.019, 0.02, z, x]
    ];
}

/** The blocks there are two of, for one side: 1 is its own left (+x). */
function sideBlocks(side) {
    const which = side > 0 ? 'left' : 'right';
    const leg = side > 0 ? 'legLeft' : 'legRight';
    const arm = side > 0 ? 'armLeft' : 'armRight';
    // A section's drift to the side is outward, whichever side it is on.
    const out = (sections) => sections.map(([y, w, d, z, dx = 0]) => [y, w, d, z, dx * side]);
    return {
        legs: [
            // A foot: a long low mound, round at the toe and the heel.
            {
                name: `foot-${which}`, part: leg, tone: 'wood', round: ROUND, x: 0.072 * side,
                sections: [[0, 0.1, 0.29, 0.06], [0.05, 0.106, 0.27, 0.055], [0.115, 0.082, 0.15, 0.018]]
            },
            // A leg: thin at the shin, a knee that stands forward, a thigh.
            {
                name: `leg-${which}`, part: leg, tone: 'wood', round: ROUND, ridge: 0.012, x: 0.072 * side,
                sections: [[0.05, 0.086, 0.104, 0], [0.38, 0.076, 0.094, 0.004], [0.7, 0.102, 0.126, 0.03], [0.84, 0.09, 0.116, 0.02], [1.42, 0.126, 0.15, 0]]
            }
        ],
        arms: [
            // An arm, from the wrist up: a forearm, the knob of an elbow, an
            // upper arm, the round of the shoulder, and over the top of it,
            // leaning in to where the body's own slope comes down to it.
            {
                name: `arm-${which}`, part: arm, tone: 'wood', round: ROUND, x: 0.17 * side,
                sections: out([
                    [1, 0.05, 0.052, 0.014, CARRY], [1.46, 0.05, 0.062, 0.008, 0.004], [1.54, 0.062, 0.078, 0.004, 0.003],
                    [1.62, 0.054, 0.07, 0.01, 0.002], [2, 0.07, 0.096, 0.034], [2.08, 0.08, 0.104, 0.04],
                    [2.13, 0.066, 0.086, 0.04, -0.006], [2.155, 0.05, 0.052, 0.04, -0.012]
                ])
            },
            // A hand: narrow and flat, the back of it to the front.
            {
                name: `hand-${which}`, part: arm, tone: 'claw', round: ROUND, x: 0.17 * side,
                sections: out([[0.865, 0.066, 0.03, 0.01, CARRY], [0.93, 0.072, 0.036, 0.012, CARRY], [1.005, 0.05, 0.046, 0.014, CARRY]])
            },
            // Each finger opens from its own knuckle (`open`, `knuckle`).
            ...FINGERS.map((finger) => ({
                name: `${finger.name}-${which}`, part: arm, tone: 'claw', round: BONE, fine: true, x: 0.17 * side,
                open: finger.open * side, knuckle: { x: (0.17 + CARRY + finger.at) * side, y: finger.y },
                sections: out(fingerSections(finger))
            })),
            // The thumb, from the inner edge of the hand, forward and in
            // and then down: it lies in front of the thigh's corner and
            // not through it.
            {
                name: `thumb-${which}`, part: arm, tone: 'claw', round: BONE, fine: true, x: 0.17 * side,
                open: -1.5 * side, knuckle: { x: (0.17 - 0.022) * side, y: 0.985 },
                sections: out([[0.85, 0.005, 0.005, 0.052, -0.048], [0.912, 0.016, 0.017, 0.05, -0.042], [0.985, 0.022, 0.022, 0.018, -0.022]])
            }
        ]
    };
}

const LEFT = sideBlocks(1);
const RIGHT = sideBlocks(-1);

export const BLOCKS = Object.freeze([
    // Legs: half the figure, thin, on narrow feet, with a slot between.
    ...LEFT.legs, ...RIGHT.legs,
    // The body: short and narrow over those legs, hardly waisted, hunched
    // forward at the top, with a keel down its front. ITS SHOULDERS SLOPE:
    // it is widest where the arms hang from it, reaching into each of
    // them, and from there it comes up and in to the neck. (The first cut
    // of it stopped short of the arms, and they stood beside it like two
    // more posts.) Below the hips it is cut back flush with the thighs,
    // so it has no hem and nothing of it hangs between the legs.
    {
        name: 'body', part: 'body', tone: 'wood', round: ROUND, x: 0, ridge: 0.03,
        sections: [
            [1.3, 0.2, 0.112, 0], [1.41, 0.256, 0.166, 0], [1.62, 0.21, 0.152, 0.004], [1.94, 0.26, 0.182, 0.022],
            [2.09, 0.3, 0.172, 0.04], [2.15, 0.21, 0.145, 0.05], [2.2, 0.115, 0.12, 0.058]
        ]
    },
    // A long neck, carrying the head forward of the shoulders.
    { name: 'neck', part: 'body', tone: 'wood', round: ROUND, x: 0, sections: [[2.18, 0.105, 0.11, 0.062], [2.3, 0.092, 0.1, 0.085]] },
    // The head: a long mask, narrow at the chin and widest at the brow,
    // its two halves meeting along the line of the nose. No bigger than a
    // person's, which at this height is small. ITS CHIN DROPS (`jaw`: the
    // lowest ring of it goes down with a pose's `gape`), so the mask is
    // longer the wider the mouth in it is open.
    // AND ONLY THE FRONT OF IT IS A MASK (2026-12-23): the two planes of its
    // face are the pale wood (`front`, which sides of its ring those are),
    // and its back, its sides and its crown are the dark of the body
    // (`shell`). So one with its back turned has no face to find, and what
    // a light picks out of the trees is a face and not a pale head.
    {
        name: 'head', part: 'head', tone: 'mask', shell: 'wood', front: [2, 3], x: 0, ridge: 0.028, jaw: 1,
        sections: [[2.26, 0.1, 0.125, 0.09], [2.39, 0.165, 0.185, 0.095], [2.525, 0.192, 0.205, 0.1], [2.635, 0.17, 0.185, 0.088], [2.7, 0.1, 0.115, 0.076]]
    },
    { name: 'brow', part: 'head', tone: 'mask', x: 0, face: true, ridge: 0.026, sections: [[2.515, 0.2, 0.07, 0.188], [2.562, 0.19, 0.056, 0.182]] },
    // A short nose, ending well above the mouth.
    { name: 'nose', part: 'head', tone: 'mask', x: 0, face: true, ridge: 0.018, sections: [[2.412, 0.026, 0.026, 0.215], [2.52, 0.046, 0.054, 0.226]] },
    // TWO LONG HOLLOWS UNDER THE BROW, AND THEY ARE NOT A PAIR: its own left
    // one is wider and runs down onto the cheek. Two alike were a pair of
    // goggles. And what is in them.
    { name: 'hollow-left', part: 'head', tone: 'dark', x: 0.057, face: true, sections: [[2.398, 0.036, 0.02, 0.2], [2.515, 0.076, 0.02, 0.209]] },
    { name: 'hollow-right', part: 'head', tone: 'dark', x: -0.058, face: true, sections: [[2.432, 0.04, 0.02, 0.202], [2.515, 0.066, 0.02, 0.209]] },
    { name: 'eye-left', part: 'head', tone: 'eye', x: 0.058, face: true, sections: [[2.468, 0.015, 0.01, 0.2155], [2.483, 0.015, 0.01, 0.2155]] },
    { name: 'eye-right', part: 'head', tone: 'eye', x: -0.058, face: true, sections: [[2.468, 0.015, 0.01, 0.2155], [2.483, 0.015, 0.01, 0.2155]] },
    // Arms that lie against the body and hang past the knee, and at the
    // end of each a hand.
    ...LEFT.arms, ...RIGHT.arms,
    // THE MOUTH: a hole cut straight down the mask under the nose, narrower
    // at the bottom, and its bottom goes down with the chin. Shut, it is a
    // notch. Open, it is longer than either eye. (Last in the list, so
    // every block cut before 2026-12-19 is still cut by the same numbers
    // of its figure's seed, and is the block it was.)
    { name: 'mouth', part: 'head', tone: 'dark', x: 0, face: true, jaw: 1, sections: [[2.318, 0.034, 0.02, 0.197], [2.372, 0.06, 0.02, 0.209]] }
]);

/**
 * NO TWO ALIKE (Steve, 2026-12-23: "the figures still aren't scary enough").
 * Every one of them was the same carving, pulled about a little by its seed,
 * which is a difference nobody sees at ten meters: so a night was one thing
 * met a dozen times. A MAKE is what is wrong with one of them, and it is
 * wrong in its outline, which is what is seen from across a camp:
 *
 *   whole    as it was cut.
 *   blank    NO FACE. The mask is there, long and pale, and nothing is cut
 *            into it: no brow, no nose, no hollows and no mouth.
 *   split    HALF ITS HEAD IS GONE. The mask was split from the crown to
 *            the chin and its own left half is not there: what is left is
 *            half a face, one hollow and half a mouth, leaning a little
 *            the way it fell (`cleft`, radians), with the raw cut dark
 *            down its inner side. IT HAS ONE EYE. (The first cut of it
 *            kept both halves, fallen apart. From across a camp that was a
 *            pair of ears, and a still stopped it.)
 *   longarm  ONE ARM IS TOO LONG, AND THE OTHER TOO SHORT: everything below
 *            each elbow is `forearm` times the size (its own left, and its
 *            right), so one hand trails at its ankle, half as big again,
 *            and the other is a child's at its hip.
 *   hang     ITS NECK IS BROKEN: whatever its pose says of its head, the
 *            head lies over on a shoulder (`hang` radians, to the side the
 *            pose leans it) and has dropped forward by `sag`.
 *
 * A make changes nothing a figure does and nothing the rule of light asks
 * (light.js measures a body, and a body is the same in all of them). It is
 * the same from pose to pose, so one found twice is known again.
 */
export const MAKES = Object.freeze({
    whole: Object.freeze({}),
    blank: Object.freeze({ faceless: true }),
    split: Object.freeze({ cleft: 0.1 }),
    longarm: Object.freeze({ forearm: Object.freeze([1.55, 0.68]) }),
    hang: Object.freeze({ hang: 1.35, sag: 0.3 })
});

/** Where a split head opens from: just over its chin, at the drawn height. */
const CLEFT = Object.freeze({ x: 0, y: 2.3 });

/** The blocks of one with half its head gone: its own right half of the
 *  mask is a block that leans outward (`half`), with a thin dark slab down
 *  the side that was cut, and the hollow, the eye and what is left of the
 *  mouth go with it. Everything of its own left is gone, and so are the
 *  brow and the nose, which were across both. */
const CLEFT_BLOCKS = Object.freeze(BLOCKS.flatMap((block) => {
    if (block.name === 'head') {
        return [
            { ...block, ridge: 0, front: [2], half: -1, sections: block.sections.map(([y, w, d, z]) => [y, w / 2, d, z, -w / 4]) },
            { name: 'cut', part: 'head', tone: 'dark', x: 0, face: true, half: -1, jaw: 1, sections: block.sections.map(([y, , d, z]) => [y, 0.008, d * 0.94, z, 0.003]) }
        ];
    }
    if (block.name === 'brow' || block.name === 'nose' || /-left$/.test(block.name) && block.part === 'head') return [{ ...block, gone: true }];
    if (/^(hollow|eye)-right$/.test(block.name)) return [{ ...block, half: -1 }];
    if (block.name === 'mouth') return [{ ...block, half: -1, x: -0.02, sections: block.sections.map(([y, w, d, z]) => [y, w * 0.6, d, z]) }];
    return [block];
}));

/** A make by name, and nothing done to it for a name nobody knows. */
export function makeOf(name) {
    return MAKES[name] || MAKES.whole;
}

/** The corners of a block's ring, each `[x, z, proud]`: where it is on a
 *  ring one unit across and one deep, and how far its ridge stands out. */
function ringOf(block) {
    if (!block.round) {
        // Back left, back right, front right, the ridge if it has one,
        // front left.
        return block.ridge
            ? [[-1, -1, 0], [1, -1, 0], [1, 1, 0], [0, 1, block.ridge], [-1, 1, 0]]
            : [[-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0]];
    }
    // Round the same way, from the middle of the back: the middle corner
    // is the middle of the front, and carries the ridge.
    const n = block.round;
    const ring = [];
    for (let k = 0; k < n; k++) {
        const turn = k * Math.PI * 2 / n;
        ring.push([Math.sin(turn), -Math.cos(turn), block.ridge && k === n / 2 ? block.ridge : 0]);
    }
    return ring;
}

/** Where each part turns, at the drawn height. `hips` is where a lean
 *  bends: everything above it goes over, and the legs stay planted. */
export const JOINTS = Object.freeze({
    head: { x: 0, y: 2.29, z: 0.085 },
    armLeft: { x: 0.17, y: 2.07, z: 0.038 },
    armRight: { x: -0.17, y: 2.07, z: 0.038 },
    legLeft: { x: 0.072, y: 1.42, z: 0 },
    legRight: { x: -0.072, y: 1.42, z: 0 },
    hips: { x: 0, y: 1.4, z: 0 }
});

/** WHERE A LEG AND AN ARM FOLD (2026-12-23), at the drawn height: the ankle
 *  a leg stands on, its knee, and an arm's elbow, which is the knob the arm
 *  is already cut with. A ring cut at a joint's own height is the joint,
 *  and turns half as far as what is past it. */
export const ANKLE = Object.freeze({ y: 0.05, z: 0 });
export const KNEE = Object.freeze({ y: 0.7, z: 0 });
export const ELBOW = Object.freeze({ y: 1.54, z: 0.004 });

/**
 * The poses, in radians.
 *   tilt   the head toward its own left shoulder.
 *   turn   the head to its own left.
 *   nod    the head down. Every pose but the post's looks down a little:
 *          the visitor is seated, and it is taller than they are.
 *   left, right   each arm as [forward, out from the body].
 *   lean   everything above the hips toward its own left: how it looks
 *          round a trunk. `leanRight` is the same pose, the other way.
 *   apart  each leg out from the other.
 *   gape   how far the mouth is open, 0 (a notch) to 1 (`GAPE`).
 *   stoop  everything above the hips forward, over the seat.
 *   splay  how far the fingers are open, 0 to 1 (`SPLAY`).
 *   yaw    how far round the whole of it is turned from facing the seat
 *          (2026-12-23). Nothing here turns it: whatever stands a figure in
 *          the world does (watcherview.js, light.js `figurePlace`).
 *
 * And three a pose has only if it folds (2026-12-23, `foldOf`):
 *   squat  `[drop, back]`: how far the hips come down and how far back
 *          they go behind the heels, in meters at the drawn height. The
 *          knees go wherever that puts them, which is up and forward.
 *   knees  how far each knee is turned out from straight ahead.
 *   feet   `{ left, right }`, each `[lift, ahead, toe]`: how far that foot
 *          is off the ground, how far ahead of where it stands (or behind,
 *          below nothing), and how far its toes hang down. A pose with
 *          `feet` is caught in the middle of a step.
 *   bendLeft, bendRight   each elbow as `[bend, twist, turn]`: how far
 *          the forearm comes up toward the front of the arm, how far the
 *          whole arm is turned outward about its own length first (which
 *          says which way "the front of the arm" is), and how far the
 *          forearm is turned about its own length before either, which
 *          is what faces a palm toward somebody.
 */
// CLOSE, IT IS DOWN WHERE THE VISITOR IS (2026-12-23, the note at the top).
// Squatting on its heels with its knees up and out to either side, leant in
// between them as far as a back goes, its head thrown back to look along
// the ground at somebody sitting, and a hand open on either side of that
// face: one up beside it and one lower and nearer. THE NUMBERS WERE SOLVED
// AND NOT GUESSED: a flashlight held level from the seat is 0.87 m off the
// ground (a forearm under the eye, in the hand), so the squat is what puts
// the middle of a tall one's face at 0.9 m, and each arm is the five angles
// that put its elbow, wrist and fingertips nearest to where they were
// wanted, with the palm turned toward the seat. (The first squat drawn had
// the face at the visitor's EYE, 1.05 m, which is where it seems it should
// be. The beam had only its chin, two and a half meters off, so the hips
// came down another twelve centimeters. tests/nightmare-carving holds it.)
const CROUCHING = Object.freeze({
    tilt: 0.35, turn: 0, nod: -0.86, left: [0.88, 1.37], right: [0.94, 1.28], lean: 0, apart: 0, gape: 1, stoop: 1, splay: 1,
    squat: [1.1, 0.3], knees: 0.75, bendLeft: [2.29, 2.04, 0.94], bendRight: [2.23, 1.63, 0.8]
});

// A SMALL ONE DOES NOT COME DOWN SO FAR (2026-12-23, the same day). It is
// two thirds of a tall one, so the squat that puts a tall one's face at the
// flashlight put a small one's at 0.59 m, UNDER a beam held level: a visitor
// who turned and found it close found nothing, and the light did not hold
// it (a whole night in tests/nightmare-watchers said so before anyone
// played one). The same body on higher hips: this much of a squat is what
// puts a small one's face at 0.87 m. (The tallest keeps the deep one. Its
// face is at 1.2 m, in a level beam from two meters, and the squat that
// would bring it to 0.87 has its knees over its head.)
const HUNCHING = Object.freeze({ ...CROUCHING, squat: [0.73, 0.3] });

// ---- CAUGHT IN THE ACT, AND WHERE ITS ATTENTION IS (2026-12-23) ----
//
// Steve, the same day the crouch went in: "the figures still aren't scary
// enough", of how they look and how they move. Every pose above is COMPOSED:
// a thing standing with its weight on both feet, arranged, and facing the
// seat from the moment it is first seen. A statue is found like that. What
// is frightening to find is a thing that was DOING something the moment
// before the light arrived, and that has only now noticed.
//
// So a foot can be off the ground (`feet`, `foldOf`), a body can be turned
// away (`yaw`), and these are what one of them is found as, on its way in
// (config `watch.poses`, watchers.js `poseAfter`):
//
//   back     FAR OFF, ITS BACK IS TO THE SEAT. Its head is bowed, away. A
//            head is a mask in front and dark behind, so what the light
//            finds is a thing with no face and two pale hands.
//   over     NEARER, IT HAS TURNED ITS HEAD: the body is still going the
//            other way, three quarters round, and the face is over its
//            shoulder and down at the seat, farther than a neck turns.
//   stride   NEARER STILL IT FACES THE SEAT, IN THE MIDDLE OF A STEP: a knee
//            up and out, the foot under it off the ground, the weight
//            thrown past the other foot, one hand up by its head and the
//            other flung out. Nobody could stand like it. (THE FIRST CUT OF
//            IT WAS A STEP TAKEN STRAIGHT AT THE SEAT, and from the seat a
//            step straight at the seat is nothing: a line down the line of
//            sight is a point. So everything it does it does ACROSS the
//            view: the knee out to the side, the lean to the side, a hand
//            up and a hand out.)
//   prowl    AND BY THE FIRE'S EDGE IT IS HALF WAY DOWN: on bent legs, bent
//            over, its head up, one hand to the ground and one coming.
//   halt     THE SAME STEP, STOPPED SHORT. A stride throws its head most of
//            a meter ahead of its feet, and at the edge of the firelight
//            that is into the light, which nothing of them does. There it
//            is found upright with the knee still up and a hand by its
//            head: what a stride is with nothing thrown forward
//            (watchers.js, a band's `else`).
//   point    ONE THAT IS NOT LOOKING AT THE SEAT. It stands straight, an arm
//            out level to its side with the hand flat, and its head turned
//            to where the hand is: at another of them, behind whoever is
//            looking at this one (watchers.js).
//   crawl    ON ALL FOURS, belly down, elbows and knees out to either side
//            like a spider's, its hands flat on the ground ahead of it and
//            its head thrown back to look along the ground.
//   cling    UP A TRUNK, its belly to the bark, knees wide, one hand over
//            its head, and its face turned right round and down at the
//            seat (watchers.js stands it there: `perch`).
//
// Each arm below is solved, as the crouch's were, and each is still a pose
// taken in the dark and found.
const STRIDING = Object.freeze({
    tilt: -0.32, turn: 0, nod: -0.1, left: [-0.1, 0.38], right: [1.5, 0.5], lean: -0.13, apart: 0, gape: 0.75, stoop: 0.34, splay: 1,
    squat: [0.14, -0.4], knees: 0.38, feet: { left: [0.42, 0.8, 0.7], right: [0, 0] }, bendLeft: [0.5, 0.2, 0], bendRight: [1.25, 0.9, 0.3]
});
const HALTED = Object.freeze({
    tilt: -0.36, turn: 0, nod: 0.12, left: [-0.1, 0.38], right: [0.5, 1.15], lean: -0.13, apart: 0, gape: 0.75, stoop: 0.06, splay: 1,
    squat: [0.1, 0], knees: 0.38, feet: { left: [0.42, 0.25, 0.7], right: [0, 0] }, bendLeft: [0.5, 0.2, 0], bendRight: [1.5, 0.9, 0.3]
});
const PROWLING = Object.freeze({
    tilt: 0.34, turn: 0, nod: -0.8, left: [1.5, 0.75], right: [1.2, 0.5], lean: 0.1, apart: 0, gape: 0.95, stoop: 0.95, splay: 1,
    squat: [0.6, 0.05], knees: 0.5, feet: { left: [0, -0.3], right: [0.18, 0.5, 0.5] }, bendLeft: [1.5, 1.1, 0.4], bendRight: [0.9, 0.7, 0.2]
});
const OVER = Object.freeze({ tilt: 0.3, turn: -2.25, nod: 0.35, left: [0.03, 0.02], right: [0.05, 0.03], lean: 0, apart: 0.012, gape: 0.7, stoop: 0.05, splay: 0.3, yaw: 2.3 });
const POINTING = Object.freeze({ tilt: -0.25, turn: 0.6, nod: 0.05, left: [0.75, 1.45], right: [0.03, 0.02], lean: 0.05, apart: 0.012, gape: 0.35, stoop: 0, splay: 0.1 });
const CRAWLING = Object.freeze({
    tilt: 0.25, turn: 0, nod: -1.2, left: [0.17, 1.88], right: [0.07, 1.13], lean: 0, apart: 0, gape: 1, stoop: 1.35, splay: 1,
    // (Each elbow is bent until its lowest fingertip is on the ground and
    // not under it: a corner under the ground is cut off flat there.)
    squat: [0.92, 0.1], knees: 1.05, feet: { left: [0, 0.35], right: [0, -0.2] }, bendLeft: [1.9, 0.64, -1.65], bendRight: [2.18, 0.42, 4.08]
});

const LEANING = Object.freeze({ tilt: -0.24, turn: -0.1, nod: 0.1, left: [0.04, 0.16], right: [0.02, 0.01], lean: 0.27, apart: 0.012, gape: 0.35, stoop: 0, splay: 0.3 });

/** A pose as it is in a mirror. */
function mirrored(pose) {
    const bends = pose.bendLeft || pose.bendRight ? { bendLeft: pose.bendRight, bendRight: pose.bendLeft } : {};
    const feet = pose.feet ? { feet: { left: pose.feet.right, right: pose.feet.left } } : {};
    const yaw = pose.yaw ? { yaw: -pose.yaw } : {};
    return { ...pose, tilt: -pose.tilt, turn: -pose.turn, left: pose.right, right: pose.left, lean: -pose.lean, ...bends, ...feet, ...yaw };
}

export const POSES = Object.freeze({
    // As a post: everything straight and close, and the mouth shut.
    post: { tilt: 0, turn: 0, nod: 0, left: [0, 0], right: [0, 0], lean: 0, apart: 0, gape: 0, stoop: 0, splay: 0 },
    // FAR OFF, as it always stood.
    stand: { tilt: 0, turn: 0, nod: 0.1, left: [0.02, 0.015], right: [0.03, 0.015], lean: 0, apart: 0.012, gape: 0.12, stoop: 0, splay: 0 },
    tilt: { tilt: 0.4, turn: 0.08, nod: 0.1, left: [0.02, 0.015], right: [0.04, 0.02], lean: 0, apart: 0.012, gape: 0.3, stoop: 0, splay: 0 },
    lift: { tilt: -0.13, turn: 0, nod: 0.14, left: [0.03, 0.015], right: [0.9, 0.1], lean: 0, apart: 0.012, gape: 0.4, stoop: 0, splay: 0.7 },
    // NEARER. Its head right over on one shoulder, as no neck goes, one
    // arm coming away from its side.
    crook: { tilt: 0.7, turn: 0.2, nod: 0.14, left: [0.13, 0.02], right: [0.26, 0.09], lean: 0, apart: 0.012, gape: 0.65, stoop: 0.1, splay: 0.5 },
    // AND NEARER. Bent forward over the camp from the hips, looking up from
    // under its brow, both arms out from its sides and coming forward, with
    // the hands open. (AN ARM TURNS WITH THE BACK IT HANGS FROM: bent
    // forward by `stoop`, an arm left at nothing points behind it by as
    // much. So each arm's own swing here is the stoop and then what is
    // wanted past plumb, a third of a radian and a half.)
    loom: { tilt: -0.22, turn: 0, nod: -0.04, left: [0.62, 0.3], right: [0.78, 0.22], lean: 0, apart: 0.02, gape: 0.85, stoop: 0.3, splay: 1 },
    // Down toward somebody sitting, one hand ahead of the other. The arms
    // are a meter and a half long, so they are let down and not held out:
    // at the nearest it can be seen (1.25 m) the nearer hand stops a
    // forearm short of the seat (0.3 m), below the eye and out of a level
    // view, and it is there to be found by looking down.
    reach: { tilt: 0.1, turn: 0, nod: 0.36, left: [0.66, 0.05], right: [0.46, 0.09], lean: 0, apart: 0.02, gape: 1, stoop: 0, splay: 1 },
    // ---- THE FRIGHT (2026-12-20). Three it only ever takes in the dark and
    // is then found in. ----
    // RUNNING, caught in the middle of a stride: thrown forward from the
    // hips, the head back to look at the seat, one arm out ahead of it.
    run: { tilt: -0.3, turn: 0, nod: -0.25, left: [1.6, 0.55], right: [0.35, 0.2], lean: 0, apart: 0.04, gape: 0.95, stoop: 0.5, splay: 1 },
    // AT THE END OF ITS RUN, a few steps from the seat: bent over it, both
    // arms up and out in front, the hands open, the mouth open to its chest.
    lunge: { tilt: 0.32, turn: 0, nod: -0.3, left: [1.45, 0.52], right: [1.62, 0.44], lean: 0, apart: 0.04, gape: 1, stoop: 0.55, splay: 1 },
    // IN THE VISITOR'S FACE (finale.js `faceAt`, the last of its three
    // frames): its head over on one side and its mouth open to its chest,
    // the arms wide to either side of somebody sitting. (It is three
    // meters tall, and it has come down to them: finale.js stands it
    // lower, since nothing in the carving bends at the knee.)
    maw: { tilt: 0.3, turn: 0, nod: 0.02, left: [1.2, 0.95], right: [1.3, 0.9], lean: 0, apart: 0.03, gape: 1, stoop: 0.2, splay: 1 },
    lean: LEANING,
    leanRight: mirrored(LEANING),
    // AND CLOSE (2026-12-23): down at the visitor's own height, and the
    // same again in a mirror, so one found twice is not found the same.
    crouch: CROUCHING,
    crouchRight: mirrored(CROUCHING),
    hunch: HUNCHING,
    hunchRight: mirrored(HUNCHING),
    // CAUGHT IN THE ACT (2026-12-23, the note above `STRIDING`).
    back: { tilt: 0.16, turn: 0, nod: 0.3, left: [0.02, 0.015], right: [0.03, 0.015], lean: 0, apart: 0.012, gape: 0, stoop: 0.07, splay: 0, yaw: 2.95 },
    over: OVER,
    overRight: mirrored(OVER),
    stride: STRIDING,
    strideRight: mirrored(STRIDING),
    halt: HALTED,
    haltRight: mirrored(HALTED),
    prowl: PROWLING,
    prowlRight: mirrored(PROWLING),
    // (`point` is with its own left arm, which is to the right of whoever
    // it is facing.)
    point: POINTING,
    pointRight: mirrored(POINTING),
    crawl: CRAWLING,
    crawlRight: mirrored(CRAWLING),
    cling: {
        tilt: 0.3, turn: 2.85, nod: 0.6, left: [0.07, 1.94], right: [-0.23, 0.57], lean: 0, apart: 0, gape: 1, stoop: 0, splay: 1,
        squat: [0.75, 0], knees: 1.3, feet: { left: [0.45, 0], right: [0, 0] }, bendLeft: [1.84, -5.04, -0.53], bendRight: [2.66, 0.2, -2.95], yaw: Math.PI
    }
});

/**
 * How far round a pose has its BODY turned from facing the seat, in radians
 * (`yaw`): nothing for all but the few that have their backs to it.
 */
export function yawIn(name) {
    const pose = POSES[name];
    return (pose && pose.yaw) || 0;
}

/**
 * Whether one in a pose HAS ITS FACE TO THE SEAT: its body's turn and its
 * head's together are within `SEES` of straight at it. One with its back
 * turned and its head with it does not, and has no eyes to be seen. One
 * with its back turned and its head right round does.
 */
export const SEES = 1.2;
export function seesIn(name) {
    const pose = POSES[name] || POSES.stand;
    const turned = (pose.yaw || 0) + pose.turn;
    return Math.abs(Math.atan2(Math.sin(turned), Math.cos(turned))) < SEES;
}

/**
 * How tall a pose stands, as a share of the same figure standing straight:
 * 1 for one on straight legs with a straight back, and well under a half
 * for one that squats. (What is asked how high a figure is, to put
 * something on the length of it, asks this.)
 */
export function standOf(name) {
    const top = DRAWN_HEIGHT - 0.2;
    return leaned(0, top, name, DRAWN_HEIGHT).y / top;
}

/**
 * Where a point of a standing figure is once it leans or stoops, for a pose
 * by name: `{ side, y, fore }`, meters to its own left, up, and toward its
 * front (which is toward the seat), of a figure `height` tall. Everything
 * above the hips goes over and the legs stay put, exactly as `piecesOf`
 * cuts it. What the rule of light measures a figure by (light.js
 * figurePoints), so the light it asks about is the light on the figure
 * that is drawn.
 */
export function leaned(side, y, name, height = DRAWN_HEIGHT, depth = 0) {
    const pose = POSES[name];
    const k = height / DRAWN_HEIGHT;
    const hips = { x: 0, y: JOINTS.hips.y * k, z: 0 };
    const fold = foldOf(pose);
    if (fold && y <= hips.y) {
        // ONE THAT SQUATS HAS ITS LEGS WHERE THEY ARE FOLDED TO: a place on
        // a leg is as far along the shin or the thigh as it was, and to the
        // side by as far as the knees are turned out. (A place between the
        // legs goes as far forward and no way to the side.) AND EACH LEG IS
        // WHERE ITS OWN FOOT IS (`feet`): a place on its left is on its left
        // leg, and one between them is half way from one to the other.
        const on = (leg, way) => {
            const at = alongLeg(y / k, leg, fold.hip);
            const ahead = at.z + fold.back;
            return { side: way * ahead * Math.sin(fold.out), y: at.y, fore: ahead * Math.cos(fold.out) - fold.back };
        };
        const way = Math.sign(side);
        const at = way > 0 ? on(fold.left, 1) : (way < 0 ? on(fold.right, -1) : null);
        if (at) return { side: side + at.side * k, y: at.y * k, fore: at.fore * k };
        const one = on(fold.left, 0);
        const other = on(fold.right, 0);
        return { side, y: (one.y + other.y) / 2 * k, fore: (one.fore + other.fore) / 2 * k };
    }
    if (!pose || !(pose.lean || pose.stoop || fold) || y <= hips.y) return { side, y, fore: 0 };
    // `depth` is how far in front of the hips the point began: a few
    // centimeters for a shoulder, which a back bent a long way over (one
    // running, 2026-12-20) turns into as many up or down.
    const [x, up, fore] = bent([side, y, depth], hips, pose);
    // And the hips of one that squats have come down and gone back.
    const low = fold ? fold.drop * k : 0;
    const behind = fold ? fold.back * k : 0;
    return { side: x, y: up - low, fore: fore - depth - behind };
}

/** A point above the hips, bent as a pose bends the back: forward by its
 *  `stoop`, and then over to the side by its `lean`. */
function bent(p, hips, pose) {
    const q = pose.stoop ? swing(p, hips, -pose.stoop) : p;
    return pose.lean ? roll(q, hips, pose.lean) : q;
}

/** How long a shin and a thigh are, at the drawn height. */
const SHIN = KNEE.y - ANKLE.y;
const THIGH = JOINTS.legLeft.y - KNEE.y;

/** Each pose's fold, worked out once. */
const FOLDS = new WeakMap();

/**
 * HOW A POSE FOLDS ITS LEGS (2026-12-23), at the drawn height, or null for
 * one that stands on straight ones: `{ drop, back, shin, thigh, knee, hip,
 * out, left, right }`. A pose says where its hips are (`squat`: so far
 * down, so far back behind the heels) and THE KNEE IS FOUND, NOT PLACED: it
 * is the one spot a shin's length from the ankle and a thigh's from the hip,
 * in front of both. `shin` and `thigh` are how far each leans from upright
 * toward the front, in radians (a thigh that runs back and down from the
 * knee leans more than a right angle backward), `knee` and `hip` are where
 * those joints are, up and forward of where the leg stands, and `out` is
 * how far the knees are turned outward. Hips asked for where no leg reaches
 * are held to where one does, and `drop` and `back` are where they came to.
 *
 * AND EACH FOOT MAY BE SOMEWHERE OF ITS OWN (`feet`, the same day): a pose
 * that is caught in the middle of a step has one foot off the ground and
 * ahead of it, and the other planted behind. `left` and `right` are each
 * leg's own `{ ankle, shin, thigh, knee, toe }`, found the same way from
 * the same hips, and with no `feet` they are the same leg twice. A foot
 * asked for where its leg does not reach is brought in to where it does:
 * the hips of such a pose are where the pose says.
 */
export function foldOf(pose) {
    if (!pose || !(pose.squat || pose.feet)) return null;
    if (FOLDS.has(pose)) return FOLDS.get(pose);
    const [drop, back] = pose.squat || [0, 0];
    const up = JOINTS.legLeft.y - drop - ANKLE.y;
    const along = -back - ANKLE.z;
    const asked = Math.hypot(up, along) || 1;
    const d = pose.feet ? asked : heldTo(asked);
    const hip = { y: ANKLE.y + up * d / asked, z: ANKLE.z + along * d / asked };
    const own = legOf(hip, 0, 0, 0);
    const foot = (which) => (pose.feet && pose.feet[which] ? legOf(hip, ...pose.feet[which]) : own);
    const fold = {
        drop: JOINTS.legLeft.y - hip.y, back: -hip.z, shin: own.shin, thigh: own.thigh, knee: own.knee, hip,
        out: pose.knees || 0, left: foot('left'), right: foot('right')
    };
    FOLDS.set(pose, fold);
    return fold;
}

/** How far a hip may be from an ankle: no nearer than a folded leg puts
 *  it, and not quite as far as a straight one. */
function heldTo(far) {
    return Math.max(Math.abs(THIGH - SHIN) + 0.01, Math.min((SHIN + THIGH) * 0.999, far));
}

/**
 * One leg, from hips at `hip` to a foot `lift` meters off the ground and
 * `ahead` of where it stands, its toes turned down by `toe` radians:
 * `{ ankle, shin, thigh, knee, toe }`. The ankle is where the foot came to,
 * which is where it was asked for unless the leg does not reach.
 */
function legOf(hip, lift = 0, ahead = 0, toe = 0) {
    let ankle = { y: ANKLE.y + lift, z: ANKLE.z + ahead };
    const asked = Math.hypot(hip.y - ankle.y, hip.z - ankle.z) || 1;
    const d = heldTo(asked);
    if (d !== asked) ankle = { y: hip.y - (hip.y - ankle.y) * d / asked, z: hip.z - (hip.z - ankle.z) * d / asked };
    const toward = Math.atan2(hip.z - ankle.z, hip.y - ankle.y);
    const open = Math.acos(Math.max(-1, Math.min(1, (SHIN * SHIN + d * d - THIGH * THIGH) / (2 * SHIN * d))));
    const shin = toward + open;
    const knee = { y: ankle.y + SHIN * Math.cos(shin), z: ankle.z + SHIN * Math.sin(shin) };
    return { ankle, shin, thigh: Math.atan2(hip.z - knee.z, hip.y - knee.y), knee, toe };
}

/** Where the middle of a folded leg is that was `y` up it standing
 *  straight: `{ y, z }`, at the drawn height, before the knees turn out.
 *  `leg` is one of a fold's two, and `hip` the fold's. */
function alongLeg(y, leg, hip) {
    if (y <= ANKLE.y) return { y: y + leg.ankle.y - ANKLE.y, z: leg.ankle.z };
    if (y <= KNEE.y) {
        const t = (y - ANKLE.y) / SHIN;
        return { y: leg.ankle.y + (leg.knee.y - leg.ankle.y) * t, z: leg.ankle.z + (leg.knee.z - leg.ankle.z) * t };
    }
    const t = Math.min(1, (y - KNEE.y) / THIGH);
    return { y: leg.knee.y + (hip.y - leg.knee.y) * t, z: leg.knee.z + (hip.z - leg.knee.z) * t };
}

/** How far a leg swings forward and the other back, in a step. */
/**
 * THE MIDDLE OF ITS FACE in a pose, by name: `{ side, y, fore, wide, tall }`.
 * The first three are as `leaned` gives a point (meters to its own left,
 * up, and toward its front, from where it stands), for a figure `height`
 * tall. `wide` and `tall` are HOW FAR IT GOES FROM THAT MIDDLE, to either
 * side and up and down (2026-12-24): a face that hangs over on a broken
 * neck lies on its side, and is wider than it is tall. It is the middle of what
 * is cut INTO the mask (every block marked `face`): from the top of its
 * brow to the bottom of its mouth, as far as the pose has that open, and
 * from one hollow to the other, wherever the pose has tilted its head to.
 * `fore` is the front of the mask, the nearest of it to whoever it faces.
 *
 * What a picture of its face is aimed at (finale.js `faceFrame`). The
 * point the rule of light measures its head by (light.js) is its brow, on
 * the line of its back: a picture with that in the middle was a picture of
 * its forehead, with the open mouth off the bottom, and with its head over
 * on one side (`tilt`) half of the face was off the side of a phone.
 */
export function faceIn(name, height = DRAWN_HEIGHT, make = null) {
    const pose = POSES[name] || POSES.stand;
    const made = makeOf(make);
    const low = [Infinity, Infinity, Infinity];
    const high = [-Infinity, -Infinity, -Infinity];
    for (const block of made.cleft ? CLEFT_BLOCKS : BLOCKS) {
        // (What a half head has lost is not where its face is.)
        if (!block.face || block.gone) continue;
        block.sections.forEach(([y, w, d, z, dx = 0], level) => {
            // The bottom of the mouth goes down as it opens (`piecesOf`).
            const open = block.jaw && level < block.jaw ? (pose.gape || 0) : 0;
            for (const sx of [-1, 1]) {
                const q = posed([block.x + dx + sx * w / 2, y - open * GAPE.drop, z + d / 2 + open * GAPE.forward], block, pose, y, made);
                for (let i = 0; i < 3; i++) {
                    low[i] = Math.min(low[i], q[i]);
                    high[i] = Math.max(high[i], q[i]);
                }
            }
        });
    }
    const k = height / DRAWN_HEIGHT;
    return {
        side: (low[0] + high[0]) / 2 * k, y: (low[1] + high[1]) / 2 * k, fore: high[2] * k,
        wide: (high[0] - low[0]) / 2 * k, tall: (high[1] - low[1]) / 2 * k
    };
}

export const STRIDE = Object.freeze({ forward: 0.2, back: 0.13 });

/**
 * A pose by name, with a leg forward or neither: `{ ...angles, legLeft,
 * legRight }`, each leg's swing forward. An unknown name stands.
 */
export function poseOf(name, leg = null) {
    const pose = POSES[name] || POSES.stand;
    return {
        ...pose,
        legLeft: leg === 'left' ? STRIDE.forward : (leg === 'right' ? -STRIDE.back : 0),
        legRight: leg === 'right' ? STRIDE.forward : (leg === 'left' ? -STRIDE.back : 0)
    };
}

/** Turn a point about the X axis through `pivot` by `angle`: positive
 *  swings what hangs below the pivot toward +z, the figure's front. */
function swing(p, pivot, angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const y = p[1] - pivot.y;
    const z = p[2] - pivot.z;
    return [p[0], pivot.y + y * c + z * s, pivot.z - y * s + z * c];
}

/** Turn a point about the Z axis through `pivot` by `angle`: positive
 *  leans what stands above the pivot toward +x. */
function roll(p, pivot, angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const x = p[0] - pivot.x;
    const y = p[1] - pivot.y;
    return [pivot.x + x * c + y * s, pivot.y - x * s + y * c, p[2]];
}

/** Turn a point about the Y axis through `pivot` by `angle`: positive
 *  turns the front toward +x. */
function spin(p, pivot, angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const x = p[0] - pivot.x;
    const z = p[2] - pivot.z;
    return [pivot.x + x * c + z * s, p[1], pivot.z - x * s + z * c];
}

/**
 * A point of one block, put where the pose has it. `y` is the height its
 * ring is cut at, standing straight (and not the point's own, which its
 * figure's seed has pulled about): it says which side of a knee or an
 * elbow the point is on.
 */
function posed(p, block, pose, y = p[1], make = null) {
    const part = block.part;
    const fold = foldOf(pose);
    let q = p;
    // A finger opens from its knuckle, in the flat of the hand, before the
    // arm it is on goes anywhere.
    if (block.open && pose.splay) q = roll(q, block.knuckle, -block.open * SPLAY * pose.splay);
    if (part === 'head') {
        const J = JOINTS.head;
        // A head in two: each half falls outward from over the chin.
        if (make && make.cleft && block.half) q = roll(q, CLEFT, block.half * make.cleft);
        // (On a broken neck it has dropped forward, and lies over on the
        // side its pose leans it, however far the pose meant.)
        q = swing(q, J, -(pose.nod + ((make && make.sag) || 0)));
        q = spin(q, J, pose.turn);
        q = roll(q, J, make && make.hang ? (pose.tilt < 0 ? -make.hang : make.hang) : pose.tilt);
    } else if (part === 'armLeft' || part === 'armRight') {
        const J = JOINTS[part];
        const left = part === 'armLeft';
        const [forward, out] = left ? pose.left : pose.right;
        // ONE ARM TOO LONG: all of an arm below the elbow is that much
        // bigger, from the elbow, before the elbow bends any of it.
        if (make && make.forearm && y < ELBOW.y) {
            const k = make.forearm[left ? 0 : 1];
            q = [J.x + (q[0] - J.x) * k, ELBOW.y + (q[1] - ELBOW.y) * k, ELBOW.z + (q[2] - ELBOW.z) * k];
        }
        // AN ELBOW: the forearm, the hand and the fingers come up toward
        // the front of the arm, and the arm is turned about its own length
        // to say which way that is, before the shoulder swings any of it.
        const bend = left ? pose.bendLeft : pose.bendRight;
        if (bend) {
            // (And the forearm about ITS own length before that, which is
            // what turns a palm to face somebody.)
            if (bend[2] && y < ELBOW.y) q = spin(q, { x: J.x, z: ELBOW.z }, left ? bend[2] : -bend[2]);
            if (y <= ELBOW.y) q = swing(q, { y: ELBOW.y, z: ELBOW.z }, y < ELBOW.y ? bend[0] : bend[0] / 2);
            if (bend[1]) q = spin(q, J, left ? bend[1] : -bend[1]);
        }
        q = swing(q, J, forward);
        // Out from the body is toward +x for the left arm, -x for the right.
        q = roll(q, J, left ? -out : out);
    } else if (part === 'legLeft' || part === 'legRight') {
        const J = JOINTS[part];
        const side = part === 'legLeft' ? 1 : -1;
        // FOLDED, a leg takes no stride: its foot is where it stands, the
        // shin leans forward off the ankle, the thigh runs from the knee
        // back to the hip, and all of it is turned outward under that hip.
        // (And each leg is its own: a foot may be off the ground and
        // ahead, `feet`, and then the foot goes with its ankle, toes down.)
        if (fold) {
            const leg = side > 0 ? fold.left : fold.right;
            const moved = (at) => [at[0], at[1] + leg.ankle.y - ANKLE.y, at[2] + leg.ankle.z - ANKLE.z];
            if (/^foot-/.test(block.name)) {
                q = moved(leg.toe ? swing(q, ANKLE, -leg.toe) : q);
            } else if (y < KNEE.y) {
                q = moved(swing(q, ANKLE, -leg.shin));
            } else {
                q = [q[0], q[1] + leg.knee.y - KNEE.y, q[2] + leg.knee.z - KNEE.z];
                q = swing(q, leg.knee, y > KNEE.y ? -leg.thigh : -(leg.shin + leg.thigh) / 2);
            }
            return spin(q, { x: J.x, z: fold.hip.z }, side * fold.out);
        }
        q = swing(q, J, pose[part]);
        q = roll(q, J, part === 'legLeft' ? -pose.apart : pose.apart);
        return q;
    }
    // A back bends at the hips: the legs stay where they are planted. And
    // the hips of one that squats have come down and gone back.
    q = bent(q, JOINTS.hips, pose);
    return fold ? [q[0], q[1] - fold.drop, q[2] - fold.back] : q;
}

/**
 * A figure's blocks, cut and posed: `[{ name, part, tone, corners }]`, each
 * `corners` the piece's foot and then its top, going round the same way
 * (twice as many `[x, y, z]` points as its ring has corners), in meters,
 * for a figure `height` meters tall standing on y = 0 and facing +z. A column of several sections
 * comes out as one piece for each stretch between two of them, sharing the
 * corners where they meet, so it has no gaps.
 *
 * `seed` cuts this figure its own way: each corner is pulled by up to `cut`
 * of its block's own size, the same way every time for the same seed, and
 * in the same way whatever the pose, so a figure is recognizably itself
 * from one pose to the next. Corners on the ground stay on the ground.
 */
export function piecesOf(seed, pose, { height = DRAWN_HEIGHT, cut = 0.07, make = null } = {}) {
    const random = seeded(seed);
    const scale = height / DRAWN_HEIGHT;
    const pieces = [];
    // What is wrong with this one (`MAKES`), by name.
    const made = makeOf(make);
    for (const block of made.cleft ? CLEFT_BLOCKS : BLOCKS) {
        // What glints is not cut about at all, and a hollow only a little.
        const loose = block.tone === 'eye' ? 0 : (block.tone === 'dark' ? 0.4 : 1);
        const round = ringOf(block);
        const rings = block.sections.map(([y, w, d, z, dx = 0], level) => {
            const next = block.sections[Math.min(block.sections.length - 1, level + 1)];
            const before = block.sections[Math.max(0, level - 1)];
            const tall = Math.max(next[0] - y, y - before[0]);
            // The chin, and the bottom of the mouth, go down as it opens.
            const open = block.jaw && level < block.jaw ? (pose.gape || 0) : 0;
            return round.map(([sx, sz, proud]) => {
                // Three draws a corner, always, so every figure spends the
                // same numbers and one block's cut never moves another's.
                const jx = (random() * 2 - 1) * cut * w * loose;
                const jy = (random() * 2 - 1) * cut * Math.min(tall, 0.25) * loose;
                const jz = (random() * 2 - 1) * cut * d * loose;
                const p = [block.x + dx + sx * w / 2 + jx, (y <= 0 ? 0 : y + jy) - open * GAPE.drop, z + sz * d / 2 + proud + jz + open * GAPE.forward];
                const q = posed(p, block, pose, y, made);
                return [q[0] * scale, Math.max(0, q[1]) * scale, q[2] * scale];
            });
        });
        // What a make has taken off: cut all the same, so every other block
        // is cut by the numbers it always was, and then left out. (Its
        // eyes are places and not wood, and one with no face has them.)
        if (block.gone || (made.faceless && block.face && block.tone !== 'eye')) continue;
        for (let level = 0; level + 1 < rings.length; level++) {
            pieces.push({
                name: rings.length > 2 ? `${block.name}-${level}` : block.name,
                block: block.name, part: block.part, tone: block.tone,
                // A block that is one tone in front and another round the
                // rest of it says which sides are its front.
                ...(block.shell ? { shell: block.shell, front: block.front } : {}),
                corners: [...rings[level], ...rings[level + 1]]
            });
        }
    }
    return pieces;
}

/**
 * A piece's triangles, every one facing out: `[[a, b, c], ...]`, each a
 * corner as `[x, y, z]`. `corners` is its foot and then its top, the same
 * number of points in each, going round the same way. A side of a cut
 * block is not quite flat, so it is two triangles with a crease between
 * them, and `flip` says which way each side's crease runs.
 */
export function trianglesOf(corners, flip = 0) {
    const n = corners.length / 2;
    const middle = [0, 0, 0];
    for (const c of corners) for (let k = 0; k < 3; k++) middle[k] += c[k] / corners.length;
    const out = [];
    const add = (p, q, r) => {
        const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
        const v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
        const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const away = [(p[0] + q[0] + r[0]) / 3 - middle[0], (p[1] + q[1] + r[1]) / 3 - middle[1], (p[2] + q[2] + r[2]) / 3 - middle[2]];
        // Wound so its own normal points away from the piece's middle.
        out.push(normal[0] * away[0] + normal[1] * away[1] + normal[2] * away[2] >= 0 ? [p, q, r] : [p, r, q]);
    };
    // The foot and the top, each as a fan.
    for (const base of [0, n]) for (let i = 1; i + 1 < n; i++) add(corners[base], corners[base + i], corners[base + i + 1]);
    // The sides.
    for (let j = 0; j < n; j++) {
        const a = corners[j];
        const b = corners[(j + 1) % n];
        const c = corners[n + (j + 1) % n];
        const d = corners[n + j];
        if ((flip >> j) & 1) {
            add(a, b, d);
            add(b, c, d);
        } else {
            add(a, b, c);
            add(a, c, d);
        }
    }
    return out;
}
