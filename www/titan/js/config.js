// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * config.js - the game's one plain settings object.
 *
 * Ember Titans (specs/titan). The visitor mans a gun on a
 * berm across the end of a runway, and titans the size of skyscrapers walk
 * out of the fog and down it. Units are meters. The gun's pivot is the
 * origin, the visitor looks down the negative Z axis, +X is to their right,
 * and the airfield is at height zero.
 * A bearing is measured from straight ahead, positive to the right.
 *
 * MILESTONE T0 IS A GRAY-BOX: one box titan, box landmarks, a box gun. It
 * exists to answer two questions by eye, on a phone and on a desktop, before
 * anything is built on the answers. Does a titan read as enormous, and does
 * the fog work? The numbers those two answers hang on are gathered first,
 * under THE T0 NUMBERS, so a QA note ("it feels small at the line") names
 * one line to change.
 */

const DEG = Math.PI / 180;

export const TITAN_CONFIG = Object.freeze({
    proofOfWork: { prefix: '11', storageKey: 'titan-pow' },

    site: {
        home: { path: '/' },
        // Where the briefing's invitation sends a visitor with no avatar,
        // and the way back (the avatar page offers it for a scene it lists).
        avatar: { path: '/avatar/?return=/titan/' }
    },

    // THE USAGE PINGS (pings.js, TASKS T12). `proofOfWork` is the puzzle,
    // prefix and sessionStorage key every other scene uses, so one visit's
    // hash is one hash across the site. `throttle` is milliseconds between
    // two pings of an action and kind: the two things somebody can press
    // faster than the log's limit of two a second.
    telemetry: {
        proofOfWork: { prefix: '11', storageKey: 'gallery-pow' },
        throttle: { sound: 1000, call: 1000 }
    },

    // ---- THE T0 NUMBERS ---------------------------------------------------

    // Where the visitor sits. A lower eye makes a titan loom more and
    // separates the landmarks in depth less.
    seat: {
        eyeHeight: 13,
        yawLimit: 65 * DEG,
        pitchDown: 8 * DEG,
        pitchUp: 70 * DEG
    },

    // The lens. `wideFov` is the vertical field of view, in degrees, on any
    // screen wide enough. A phone held upright would be left with a sliver
    // across, so the vertical field opens up, to at most `tallFov`, to keep
    // `minAcross` degrees from side to side (stage.js fovFor).
    //
    // BOTH TALL-SCREEN NUMBERS ARE HELD DOWN BY THE SCALE REQUIREMENT (PRD
    // 8.1.2): a standard titan fills a fifth of the frame's height when it
    // has emerged. The plan began at 37 across and a cap of 72, which gave
    // 18 percent on a phone held upright. `minAcross` is what decides the
    // lens on an ordinary phone (9 by 19.5 opens to 65.4 degrees), and
    // `tallFov` takes over on a narrower one (9 by 21 would want 69). These
    // are the widest that keep the fifth with `stages.emerged` at 380, and
    // tests/titan-drawn holds both. Opening the lens means emerging nearer.
    //
    // THE SIGHT ZOOMS (aim.js, stage.js zoomedFov). `zoom.min` is the lens
    // as it is above, where every run begins, and NOTHING IS WIDER: the
    // world is dressed for that view and no further, and a wider one would
    // make a titan smaller, which is the one thing this game must not do.
    // `max` is three times that. The wheel multiplies by `wheel` for each
    // pixel it is turned (a notch of a mouse is about a fifth), Z and X
    // step through `stops`, and the view glides to what was asked for at
    // `rate` a second. ZOOMED IN, A HEAD AT SIX HUNDRED METERS IS A TARGET,
    // and the cost is the rest of the field: the boulder coming in from the
    // side and the icon overhead are out of the frame.
    lens: {
        wideFov: 60,
        tallFov: 66,
        minAcross: 33,
        near: 0.4,
        far: 3000,
        zoom: { min: 1, max: 3, stops: [1, 2, 3], wheel: 0.002, rate: 10 }
    },

    // THE FOG. three's "linear" fog is not a straight line: it is a
    // smoothstep from `near` to `far` (field.js visibility is the same
    // curve, and tests/titan-field holds the two together). It is also
    // measured, here, as true distance from the eye, which three does not do
    // by itself (stage.js patchFog says why that matters).
    //
    // `color` is the color ON THE SCREEN. Fog is applied after the output
    // encode, the sky's lower band is this same color, and the far ground
    // fades to it, which is what lets a titan dissolve into it.
    //
    // THE FOG IS A BANK, NOT A WALL (Steve's QA of E1: "the fog is either
    // too dense or too close to the camera, completely hiding the city
    // landscape"). It lies on the bay and the airfield, as thick as ever up
    // to `bank.top[0]` meters, and thins to nothing by `bank.top[1]`. Above
    // it there is only haze, which is far thinner and reaches far further:
    // it begins at `haze.near` times the fog's near distance, is at its
    // most (`haze.most` of the fog's color) by `haze.far` times its far
    // one, and is never thicker than the bank at the same distance. So the
    // city's towers stand up out of the fog, hazy with distance, and
    // everything a walker's height or less is hidden exactly as it was:
    // the bank's top is just over a walker's head, the titan every number
    // in this game is tuned on. The taller kinds show their heads over it.
    //
    // AND THE FOG IS OFF (Steve, 2026-11-24, having looked at the wall, the
    // bank and the open view: "The fog doesn't look any better. Let's just
    // go with the ?fog=off look as the default"). `on: false` is that one
    // decision in one place. The scene's fog is pushed out past everything
    // (stage.js), nothing that dims itself by the fog is dimmed (field.js
    // `visibility` and `fogAt` answer "all of it shows"), and the city is
    // always drawn. Everything above is kept, and `?fog=on` on a local
    // server shows it, because the distances still name the stages of a
    // titan's arrival, which the rules and the HUD go by.
    fog: {
        on: false,
        near: 100,
        far: 600,
        color: 0xc9a074,
        bank: { top: [105, 180], haze: { near: 2, far: 5.5, most: 0.82 } }
    },

    // A titan's arrival, by its distance from the gun (PRD 8.3). It is
    // released at `release`, already walking and quite invisible. Its seams
    // begin to show at `seamGone` and count as the "lights" stage inside
    // `lights`. The body's first trace is at the fog's far distance,
    // `silhouette`. It has "emerged" at `emerged`, where the HUD will mark
    // its bearing if it is off to a side. (Its health bar appears earlier,
    // with its silhouette: `hud.barFrom`.) `seamFull` is where the seams
    // reach full brightness.
    stages: {
        release: 700,
        seamGone: 680,
        lights: 660,
        silhouette: 600,
        emerged: 380,
        seamFull: 300
    },

    // The walk (gait.js). `ease` is how much the body slows over each
    // footfall and hurries between them: 0 is a glide, and past about 0.5 it
    // lurches. `lift` is how high the swinging foot clears the ground at
    // mid-step, as a share of the leg's length.
    gait: {
        // (Seconds a titan takes to ease to standing when the line falls,
        // gait.js settlePlacement, TASKS T9c.)
        settle: 1.6,
        // THE STAMP THAT ENDS A LOST RUN (gait.js stompPose, TASKS T9c):
        // from standing square, the other foot raised `lift` of the leg,
        // carried `reach` of the leg ahead, and brought down there, the hips
        // following it `shift` of the way and sinking `drop` of the leg. The
        // chest and the head bow by `chest` and `head` radians to look down
        // at what it is about to step on, and the arms swing `arm` against
        // the legs. When, as shares of the stamp: the look down over `look`,
        // the foot rising over `up` and coming forward over `over`, hanging
        // there, and from `down` coming down, faster and faster, to land at
        // the end. (When the stamp begins, and how long it takes, are the
        // ending's: config `finale.lost.stomp`.)
        stomp: {
            reach: 0.72, lift: 0.46, shift: 0.5, drop: 0.07,
            chest: 0.3, head: 0.55, arm: 0.4,
            look: [0, 0.35], up: [0.1, 0.55], over: [0.14, 0.64], down: 0.72
        },
        ease: 0.35,
        lift: 0.11,
        armSwing: 0.55,
        elbow: 0.28,
        lean: 0.07,
        roll: 0.035,
        // The poses a titan holds on two planted feet (gait.js stancePose).
        // `drop` lowers the hips by that share of the leg and `shift` moves
        // them forward by one, and the legs are solved to keep both feet
        // where they are. The rest are angles: positive leans the chest and
        // the head forward, and NEGATIVE swings an arm forward and up.
        stances: {
            // Both fists overhead, leaning back: the telegraph.
            windup: { drop: 0.03, shift: -0.05, chest: -0.3, head: 0.2, arm: -2.75, elbow: -0.45, spread: 0.14 },
            // Folded forward, fists down on the plain in front of it.
            strike: { drop: 0.34, shift: 0.1, chest: 1.35, head: -0.5, arm: -1.7, elbow: -0.05, spread: 0.1 }
        },
        // Down on one knee (gait.js kneelPose): how far that thigh leans
        // back from upright, and how the body bows over it.
        kneel: { thigh: 0.12, chest: 0.5, head: 0.3, arm: -0.6, elbow: -0.45, lunge: 0.35 },
        // THE CLIMB OUT OF THE GROUND (gait.js risePlacement; Steve's look
        // at T6: "Instead of having the titans just appear on screen,
        // could we have a short animation where it looks like they're
        // climbing out of the ground?"). Each list is `[share of the
        // climb, value]`, and the body eases to rest at every one, so the
        // climb is a series of efforts. The last value of each is the
        // walk's own first pose, which is not written here.
        //
        // `climb` is how far up the hips have come, as a share of the
        // whole way from under the ground to standing: a third of it as
        // the fists and the head come through, a pause while the arms are
        // laid on the ground, then the heave, then the step out. `chest`
        // and `head` are leans (positive is forward), `arm` and `elbow`
        // swing an arm (NEGATIVE is forward and up, and about -2.3 with
        // the chest bowed lays it level along the ground ahead), and
        // `spread` opens the arms. `lag` is how far behind the left the
        // right arm runs at the middle of the climb.
        //
        // The legs are folded to between the two `fold` shares of their
        // length until `step` of the way through. Then the leading foot
        // is lifted out and is down by `lands` of what is left, and the
        // trailing one starts after `trails` of it and is down at the end.
        // `cover` is how far under the ground its highest point starts, as
        // a share of its height.
        rise: {
            climb: [[0, 0], [0.3, 0.33], [0.5, 0.42], [0.82, 0.86], [1, 1]],
            chest: [[0, 0.55], [0.3, 0.5], [0.5, 0.72], [0.82, 0.32]],
            head: [[0, 0.3], [0.3, -0.2], [0.5, -0.5], [0.82, -0.28]],
            // (The key at 0.66 is the push: as the chest comes up, each arm
            // swings down under its shoulder, which is what keeps the hands
            // on the ground while it heaves.)
            arm: [[0, -2.75], [0.3, -2.6], [0.5, -2.29], [0.66, -1.45], [0.82, -0.75]],
            elbow: [[0, -0.25], [0.3, -0.35], [0.5, 0], [0.82, -0.5]],
            spread: [[0, 0.12], [0.3, 0.34], [0.5, 0.5], [0.82, 0.2]],
            lag: 0.03,
            fold: [0.5, 0.94],
            step: 0.74, lands: 0.6, trails: 0.25,
            cover: 0.03
        },
        // The three falls (gait.js fallPlacement). `rest` is how high the
        // hips lie when it is down, as a share of the chest's depth. A
        // crumpling titan ends `pitch` of its height further on, and a
        // blast throws one `thrown` of its height aside and turns it by
        // `spin` radians.
        fall: { rest: 0.55, pitch: 0.3, thrown: 0.35, spin: 0.9 }
    },

    // ---- The titans ---------------------------------------------------------

    // One skeleton, four builds (rig.js buildOf). `frame` is the standard
    // titan, 100 meters tall: bone lengths, joint offsets, and each bone's
    // width and depth. A kind scales all of it by `height / 100`, scales the
    // widths and depths again by `broad`, and walks with its own step.
    titans: {
        frame: {
            ankle: 4,
            shin: 21,
            thigh: 23,
            pelvis: 6,
            chest: 26,
            neck: 6,
            head: 14,
            hipHalf: 8,
            shoulderHalf: 19,
            shoulderDrop: 3,
            upperArm: 22,
            forearm: 22,
            footFront: 10,
            footBack: 4,
            // The knee is a block of its own around the joint, drawn and
            // scored: `wide` times the thigh's thickness, so a round meets it
            // before the leg, and `tall` of the leg's length.
            knee: { wide: 1.15, tall: 0.2 },
            // [width, depth] of each bone's box.
            thick: {
                pelvis: [22, 13],
                chest: [30, 16],
                neck: [8, 8],
                head: [13, 14],
                upperArm: [8, 8],
                forearm: [9, 9],
                thigh: [11, 11],
                shin: [9, 9],
                foot: [10, 14]
            }
        },
        // THE WALKER IS THE SMALLEST. Steve's look at T0: a hundred meters
        // reads as large, keep it as one size, and let the others be larger.
        // So the walker is the standard every number is tuned against and
        // the other three stand over it, the apex at twice its height.
        //
        // `back` is how much further out than its lane's standing distance a
        // kind stops. A taller titan stands further off, so the gun still
        // finds its head (the apex's is 53 degrees up, where a walker's is
        // 44) and it has room beside its neighbors. `health` is before the
        // difficulty's multiplier and `strike` is what one blow costs the
        // emplacement.
        kinds: {
            walker: { height: 100, broad: 1, step: 32, stepSeconds: 4.0, back: 0, health: 3450, strike: 10 },
            strider: { height: 125, broad: 0.8, step: 44, stepSeconds: 4.0, back: 15, health: 2500, strike: 8 },
            brute: { height: 140, broad: 1.25, step: 38, stepSeconds: 5.2, back: 25, health: 6300, strike: 16 },
            apex: { height: 200, broad: 1.1, step: 50, stepSeconds: 6.4, back: 50, health: 9200, strike: 22 }
        },
        look: {
            stone: 0x4a403c,
            seam: 0xff8a3c,
            // THE STONE IS HARD-EDGED SLABS (Steve's look at T6: "The
            // titans looked better before the stone updates"). T5 made each
            // bone a rock: its block with the corners knocked in by 17
            // percent, its faces roughened, each facet a shade of its own.
            // That rounded every slab into a pillow and opened gaps between
            // them, and a thing made of pillows reads as a toy. A titan is a
            // walking building, so each bone is its box again, exactly: no
            // inset, no roughness, one color, and the light does the rest.
            // What T5 added that is not shape is kept: the plates, the
            // seams that burn hotter, the crumble. (stone.js still makes
            // rocks, for the sandbags and the rubble, which are rocks.)
            rock: { inset: 0, rough: 0, shade: 0 },
            // A seam burns hotter as the titan is hurt: from its own color
            // toward this, by the share of its health that is gone.
            seamHot: 0xffe6b0,
            // THE PLATES THAT BREAK AWAY, so damage shows on the creature
            // and not only on its bar. Each lies on a bone's box (`at` and
            // `size` are shares of that box, `at` from its middle) and is
            // gone once the titan's health is at or under `until`.
            plates: [
                { name: 'chest-L', bone: 'chest', at: [0.25, 0.1, 0.5], size: [0.42, 0.56, 0.16], until: 2 / 3 },
                { name: 'chest-R', bone: 'chest', at: [-0.25, 0.1, 0.5], size: [0.42, 0.56, 0.16], until: 2 / 3 },
                { name: 'thigh-L', bone: 'thighL', at: [0, 0.14, 0.5], size: [0.92, 0.5, 0.2], until: 2 / 3 },
                { name: 'thigh-R', bone: 'thighR', at: [0, 0.14, 0.5], size: [0.92, 0.5, 0.2], until: 2 / 3 },
                { name: 'back', bone: 'chest', at: [0, 0.04, -0.5], size: [0.72, 0.7, 0.16], until: 1 / 3 },
                { name: 'shoulder-L', bone: 'upperArmL', at: [0.5, 0.3, 0], size: [0.32, 0.44, 1.12], until: 1 / 3 },
                { name: 'shoulder-R', bone: 'upperArmR', at: [-0.5, 0.3, 0], size: [0.32, 0.44, 1.12], until: 1 / 3 },
                { name: 'brow', bone: 'head', at: [0, 0.37, 0.28], size: [1.08, 0.2, 0.72], until: 1 / 3 }
            ],
            // THE APEX HAS A SILHOUETTE OF ITS OWN: a ridge down its back
            // and a slab on each shoulder. A kind with no entry here is
            // told apart by its build alone. `lean` tips a piece sideways.
            // (It had horns until Steve's look at T6. Two blocks leaning
            // apart on a head are a rabbit's ears at any size.)
            crests: {
                apex: [
                    { name: 'ridge-high', bone: 'chest', at: [0, 0.34, -0.62], size: [0.16, 0.3, 0.42], lean: 0 },
                    { name: 'ridge-low', bone: 'chest', at: [0, 0.02, -0.62], size: [0.16, 0.28, 0.38], lean: 0 },
                    { name: 'boulder-L', bone: 'upperArmL', at: [0.25, 0.56, 0], size: [1.0, 0.36, 1.0], lean: -0.2 },
                    { name: 'boulder-R', bone: 'upperArmR', at: [-0.25, 0.56, 0], size: [1.0, 0.36, 1.0], lean: 0.2 }
                ]
            },
            // The soft dark blot under each foot: its radius as a share of
            // the foot's length, its darkness on the ground, and the height
            // at which a lifted foot's blot has faded out.
            blot: { radius: 0.7, opacity: 0.42, fadeHeight: 9 },
            // A ROCKET KNOCKS ITS ARMOR OFF (titanview.js `knock`; Steve's QA,
            // 2026-11-27: a rocket left "dark red squares/cubes - instead of
            // just knocking away the titan's armor"). The plate still on it
            // nearest the blast comes away, if one is within `knock` of the
            // titan's height of it: measured on a standing walker, a blast on
            // the face takes the brow (6 hundredths of its height off), the
            // chest a chest plate (8), an arm a shoulder plate (9), the pelvis
            // or a knee a thigh plate (13, 15), and a shin (25) or a foot
            // nothing. (Until then a rocket laid a WOUND on the box it struck:
            // a slab 7 meters across, half of it proud of the stone, cooling
            // from white to a dark red block that stayed. Those were the
            // squares.)
            knock: 0.17
        }
    },

    // ---- The plain ------------------------------------------------------------

    // Five lanes, each a straight line from its release point to its own
    // standing spot. They start close to straight ahead, so a narrow phone
    // frame can hold two neighboring arrivals, and fan out as they close.
    // The alternating standing distances keep neighbors from standing
    // shoulder to shoulder.
    lanes: [
        { id: 1, from: -30 * DEG, to: -52 * DEG, stand: 95 },
        { id: 2, from: -15 * DEG, to: -26 * DEG, stand: 115 },
        { id: 3, from: 0, to: 0, stand: 90 },
        { id: 4, from: 15 * DEG, to: 26 * DEG, stand: 115 },
        { id: 5, from: 30 * DEG, to: 52 * DEG, stand: 95 }
    ],

    // ---- The place (TASKS E1) ------------------------------------------------

    // THE AIRFIELD, IN BOXES. The gun is dug in on a berm across the seaward
    // end of a runway that runs straight back to the city (PRD 7.1). The
    // titans walk down it, the bay is on both flanks, and no lane, standing
    // spot or distance above has moved to make room for any of it: the land
    // is whatever the lanes need, and a margin.
    world: {
        ground: { color: 0xa88560 },
        // THE SPIT. Its edge on each flank is a straight line `margin` meters
        // outside the outer lane's centerline (world.js landHalf works that
        // out from the lanes themselves), so the water comes as near as the
        // titans allow. `back` is how far the land runs behind the gun, and
        // `shore` is where the spit meets the city's waterfront, beyond the
        // distance a titan is released at. The right flank carries the
        // apron: `width` more land out to `from` meters, gone by `to`.
        spit: {
            margin: 60,
            back: 60,
            shore: 760,
            step: 20,
            apron: { width: 160, from: 180, to: 260 },
            // The city's own ground, either side and beyond.
            cityHalf: 2600,
            cityDeep: 2600
        },
        // THE BERM, which every draft before the fourth called the ridge. Its
        // top is where the seat is, and it reaches the land's edge and stops.
        ridge: { top: 11.4, width: 268, depth: 40, front: -10, color: 0x86785f },
        parapet: { height: 0.85, front: -2.4, half: 2.6, thick: 0.6, color: 0x7a705f },
        // THE RUNWAY IS THE RULER. Its stripes are `length` long and `gap`
        // apart, and a pair of broad bars lies across it every `every`
        // meters: the fog is complete at the fourth pair, and a titan has
        // emerged between the second and the third. `lift` keeps the paint
        // clear of the ground it lies on.
        runway: {
            half: 30, from: -14, to: -760, lift: 0.04, color: 0x55514c, paint: 0xd9d2c2,
            stripe: { length: 30, gap: 20, width: 1.2, from: 40 },
            bars: { every: 150, length: 42, width: 8, aside: 13 },
            lights: { every: 60, size: 1.7, height: 0.6, color: 0xfff1cf, buried: 400 }
        },
        // The barricade: airliners nose to tail across the field, where the
        // highway was and for the same reason. Each is three boxes at E1.
        //
        // THEIR TAILS AND WINGS ARE SWEPT AND TAPERED (Steve's look at the
        // round after T6: "The tails of the sideways jets on the runway are
        // too rectangular"). Each was a box leaned back, and a box is a
        // rectangle from the side however far it leans. `sweep` is the cut
        // of each: `taper` is how long its tip is as a share of its root,
        // and `sweep` how far back the tip is carried, as a share of the
        // root's length. `finLength` is the fin's root, where it meets the
        // body. Each tip is carried back by more than it is shorter, so the
        // trailing edge rakes back as well as the leading one, and neither
        // stands upright.
        airliner: {
            length: 64, body: 6, belly: 3.4, wing: 58, chord: 9, fin: 12, finLength: 13, color: 0xd9d4c9,
            sweep: {
                fin: { taper: 0.34, sweep: 0.78 },
                tail: { taper: 0.42, sweep: 0.62 },
                wing: { taper: 0.3, sweep: 0.86 }
            }
        },
        barricade: { range: 300, every: 72, from: -216, to: 216 },
        // THE MASTS STAND WHERE A TITAN EMERGES, as the pylons did, and for
        // the reason the pylons were moved there: at 220 meters they were
        // drawn almost as tall as a titan at 380. They come to its hip, and
        // the middle lane runs between two of them.
        masts: {
            range: 360, height: 45, shaft: 2.6, head: 11, every: 90,
            from: -225, to: 225, color: 0x6a655f, lamp: 0xffe6b8
        },
        tower: { x: 300, z: -150, height: 80, shaft: 11, cab: 19, cabHeight: 9, color: 0x8d8478, glass: 0x2f3a40 },
        hangars: [
            { x: 250, z: -62, width: 70, depth: 84, height: 23 },
            { x: 258, z: -176, width: 62, depth: 70, height: 21 }
        ],
        hangar: { color: 0x7f776b, door: 0x3a3632, wall: 0.62 },
        seawall: { height: 1.8, thick: 3, color: 0x6f6a62 },

        // ---- THE WORLD, DRESSED (TASKS T6, landmarks.js) ---------------------
        //
        // A TITAN KNOCKS DOWN WHAT IT WALKS THROUGH. Each airliner, mast and
        // truck has a standing shape and a flattened one, and a footfall
        // that lands near enough switches it, once, for the rest of the
        // run. `reach` is how near: an airliner is long and its wings are
        // wide, so it has a reach along its length and one across it, and
        // the rest are a plain distance. A runway light goes out the same
        // way. EACH IS FOR A FOOT OF NO SIZE: the foot's own length is added
        // (landmarks.js reachOf), so a foot ten meters long reaches a truck
        // eighteen meters from its ankle and an apex's reaches twenty-eight.
        // Measured over every titan of every run: no foot is ever planted
        // on something still standing (tests/titan-landmarks).
        reach: { airliner: { along: 36, across: 30 }, mast: 8, truck: 8, tank: 10, light: 12 },
        // Fuel trucks and buses, 11 meters long. The first six stand where
        // a lane runs, so each is stepped on. The next two are on the apron
        // and the three after are parked on the berm, on the line (`y`).
        //
        // THE LAST SIX ARE NEW (Steve's QA, 2026-11-25: "add more fuel
        // trucks"), and each stands BESIDE a lane, thirty meters or so off
        // its middle, between 150 and 260 meters out: a titan walks past
        // it, and treads on it only now and then, so it is a trap to spring
        // more often than not. None past the jets: from the seat the
        // barricade hides everything a truck's height behind it, from 36
        // degrees left to 36 right and past 750 meters (hazards.js), and
        // every lane runs inside that. The tanks below stand past them.
        truck: { length: 11, width: 3.2, height: 3.4, color: 0xb9a36a, dark: 0x35322e },
        trucks: [
            { x: -9, z: -182, turn: 0.2 }, { x: 13, z: -236, turn: -1.3 },
            { x: -70, z: -206, turn: 1.1 }, { x: 76, z: -214, turn: 0.5 },
            { x: -166, z: -252, turn: -0.4 }, { x: 150, z: -206, turn: 1.5 },
            { x: 182, z: -148, turn: 0.1 }, { x: 196, z: -66, turn: 1.57 },
            { x: -88, z: 2, turn: 0.15, y: 11.4 }, { x: 90, z: 2.5, turn: -0.2, y: 11.4 }, { x: 128, z: 1, turn: 1.4, y: 11.4 },
            { x: -34, z: -150, turn: 0.9 }, { x: -88, z: -131, turn: -0.5 }, { x: -142, z: -125, turn: 0.3 },
            { x: 97, z: -170, turn: -1.1 }, { x: -50, z: -243, turn: 1.4 }, { x: 36, z: -262, turn: -0.2 }
        ],
        // Fuel tanks, thirteen meters to the top of the cap. The first four
        // are the fuel farm, on the apron between the hangars.
        //
        // THE LAST FIVE STAND PAST THE JETS (Steve's QA, 2026-11-25: fuel
        // "a little further out past the jets"), each beside a lane between
        // 420 and 560 meters out. A tank is tall enough to be seen over the
        // barricade from the seat when a truck would not be: the jets' roofs
        // are nine and a half meters up, so past them only what stands over
        // about eight shows. EACH IS CLEAR OF THE JETS' TAIL FINS, which
        // stand twenty-one meters high and hide anything behind them (one
        // first put five degrees right of the runway was behind the middle
        // jet's fin): tests/titan-hazards holds every tank's top seen across
        // its width. All of them can be set off (hazards.js), the farm's too.
        tank: { across: 14, height: 11, cap: 2.2, color: 0xcfc9bc, band: 0x8f5a3c },
        tanks: [
            { x: 200, z: -114 }, { x: 218, z: -114 }, { x: 200, z: -131 }, { x: 218, z: -131 },
            { x: -35, z: -470 }, { x: -117, z: -507 }, { x: 100, z: -430 }, { x: -194, z: -381 }, { x: 253, z: -498 }
        ],
        // WHAT IS PAINTED AND POURED ON THE GROUND. A field this size in one
        // color is a floor and not a place. The taxiways run beside the
        // runway and join it, the apron is poured concrete under the
        // hangars, and the craters are where the fighting has already been.
        // Each strip is `{ x, z, width, length }` by its middle.
        taxiway: {
            color: 0x6b655d,
            strips: [
                { x: 110, z: -140, width: 18, length: 220 }, { x: -100, z: -165, width: 18, length: 270 },
                { x: 70, z: -60, width: 80, length: 16 }, { x: 70, z: -150, width: 80, length: 16 }, { x: 70, z: -240, width: 80, length: 16 },
                { x: -65, z: -90, width: 70, length: 16 }, { x: -65, z: -210, width: 70, length: 16 }
            ]
        },
        apron: { color: 0x8f887c, x: 220, z: -118, width: 140, length: 196 },
        craters: { count: 46, seed: 4117, from: 70, to: 690, radius: [5, 15], inside: 24, color: 0x6e5a44 },
        // The runway's own marks beyond its stripes and bars: the bars of
        // its threshold, and its number, which reads the right way up from
        // the seat. A digit is `tall` by `wide`, drawn in strokes `stroke`
        // thick.
        // THEY ARE WHERE THE SEAT CAN SEE THEM. The berm's own lip hides
        // the ground out to 81 meters (the eye is 1.6 meters above a top
        // that runs ten meters forward), so the threshold begins past that
        // and the number is beyond it. A real runway has them at its very
        // end, which here nobody would ever see. The number is taller than
        // a real one, since it is seen at six degrees.
        threshold: { from: 84, length: 14, width: 1.9, gap: 1.7, each: 6, aside: 4 },
        number: { text: '09', near: 100, tall: 26, wide: 8, stroke: 2, apart: 13 },
        // The parapet is capped with sandbags, set into its top so the view
        // over it is what it was.
        cap: { bag: [1.15, 0.36, 0.72], rise: 0.08, color: 0x8a7b62, lump: { inset: 0.3, rough: 0.04, shade: 0.16 } },

        // ---- THE SOLDIERS (TASKS T6, soldiers.js) ----------------------------
        //
        // The line is held by people. They stand in a firing trench cut
        // into the berm's forward edge, hip deep, with a row of sandbags in
        // front of them, and two crew each of the neighbors' guns. THEIR
        // ROUNDS DO NOTHING TO A TITAN: like the rest of the background
        // they are told what the rules say and decide none of it.
        //
        // WHY A TRENCH, AND WHY THERE. The berm's own lip hides every bit
        // of ground nearer than 81 meters, so soldiers out on the field in
        // front of it (the first plan) could not be seen at all. And a
        // soldier standing on the berm, arms and rifle up in a cheer, comes
        // up in front of a titan's knee at the line. In the trench, the top
        // of a cheer is under every knee from anywhere along it
        // (tests/titan-soldiers measures it).
        soldiers: {
            seed: 61,
            // A soldier is about 1,700 triangles as the crowd part bakes
            // one. A phone draws only those of the trench within this many
            // meters of the gun to either side, which is about half.
            phoneWithin: 50,
            // The trench: how far ahead of the seat, how deep the soldiers
            // stand in it, and each stretch of it as [from, to, soldiers]
            // along the berm. It leaves each neighboring gun's own sandbags
            // alone.
            //
            // IT RUNS STRAIGHT ACROSS THE FRONT OF THE GUN (Steve's look at
            // T6: the two figures who stood there "aren't doing anything.
            // Could we remove them?"). The first stretch was two, with a gap
            // for those figures. They are gone, the gap is closed, and the
            // people a visitor sees straight ahead are soldiers who aim,
            // fire, duck and cheer. A phone held upright sees 33 degrees
            // across, which at the trench is under five meters, so this is
            // also what keeps a person in its frame.
            //
            // IT IS CUT INTO THE BERM (Steve's QA, 2026-11-27: "basically a
            // dark rectangle that cuts off the bottom half the soldiers'
            // bodies", and "some of the soldiers' guns are going through the
            // sandbags"). It was a dark strip painted on the berm's top with
            // the soldiers sunk a meter through it, and every aimed rifle ran
            // through the bags, which began where it did and stood higher
            // than its barrel. Now the berm is cut (world.js ridgeParts):
            // the near edge is what the seat looks over, the far wall is
            // lined with planks and posts (soldiers.js trenchParts), and the
            // floor is `depth` down. HIP DEEP, so an aimed rifle clears the
            // bags (and the seat sees a soldier from the thigh up), `width`
            // wide, so a rifle at ease clears the walls, and the bags laid
            // `gap` beyond its far edge, so one held across the chest clears
            // them too. A second bag is laid on the first only where no
            // soldier's rifle can reach, `clear` past it to either side,
            // TURNED AS FAR AS THEY TURN (`turn`, 2026-11-27: at 0.55 an
            // aimed rifle swung 20 degrees or more went through one; five
            // second bags were two).
            // tests/titan-soldiers lays every rifle of every soldier, in every
            // stance and ducking, against the bags, the walls and the lining.
            trench: {
                z: -8.2, depth: 0.7, width: 1.8, color: 0x4a4034,
                runs: [
                    [-20.5, 20.5, 16], [-48.5, -34.5, 5], [34.5, 48.5, 5],
                    [-81.5, -68.5, 4], [68.5, 81.5, 4], [-100.5, -93.5, 2], [93.5, 100.5, 2]
                ],
                bag: [1.3, 0.5, 0.7], sand: 0x8a7b62, gap: 0.1, clear: 0.85,
                // The lining: boards `board` thick laid against the far wall
                // in `boards` courses, a post every `post.every` meters
                // standing `post.over` above the ground, planks laid along
                // the near edge, and boards on the floor, in these colors.
                board: 0.06, boards: 3, wood: [0x5c4a35, 0x4e3e2c, 0x66533b],
                post: { every: 2.4, size: 0.12, over: 0.08, color: 0x3e3226 },
                edge: { width: 0.22, thick: 0.05 },
                floor: 0x3a3128
            },
            // Beside each neighboring gun, from the gun's own place.
            crew: [[-2.6, 2.2], [2.5, 2.6]],
            look: {
                shirt: 0x5b6348, pants: 0x3f4433, helmet: 0x464c36,
                skins: [0xe8b796, 0xc68a5e, 0x8d5a3b, 0xf0c8a8, 0x6b4428]
            },
            // The arms of a soldier with a rifle at the shoulder.
            // (Searched against the real figure: the hands come together
            // twenty centimeters apart, at the chest and half a meter out.)
            aim: { x: -1.42, z: -0.2, fore: -0.42 },
            // WHERE THE HANDS ARE in each stance: [right, left], meters from
            // the soles of a figure facing +z. MEASURED OFF THE REAL FIGURE
            // (the crowd part's `parts.hands`), and tests/titan-soldiers
            // holds them to it to a centimeter, so a rifle placed from them
            // is in the hands. (`hold` and `holdLow` are the crowd part's
            // two-handed grips: overhead, and at the chest held out.)
            grips: {
                down: [[-0.298, 0.739, -0.056], [0.298, 0.739, -0.056]],
                aim: [[-0.104, 1.339, 0.546], [0.104, 1.339, 0.546]],
                hold: [[-0.286, 1.832, 0.088], [0.286, 1.832, 0.088]],
                holdLow: [[-0.281, 1.199, 0.499], [0.281, 1.199, 0.499]]
            },
            // The rifle: its size, and how each stance holds it (soldiers.js
            // rifleAt): in both hands along the line of sight, its middle
            // `along` meters ahead of them and tipped up `pitch`; in the
            // right hand alone at ease, muzzle low; or across the body from
            // hand to hand, overhead or at the chest.
            rifle: {
                size: [0.07, 0.1, 1.05], color: 0x2b2a27,
                aim: { by: 'both', along: 0.08, pitch: 0.16 },
                down: { by: 'right', along: 0.1, pitch: -0.35 },
                hold: { by: 'across' },
                holdLow: { by: 'across' }
            },
            // They aim and fire at a titan that is out of the ground (config
            // `line.outAbove`) and nearer than this: as far as any titan
            // climbs out (the release is 700 meters).
            aimFrom: 760,
            // THEY TURN TO WHAT THEY FIGHT (Steve, 2026-11-27: titans only
            // on the flanks, and the line still faced straight ahead). Each
            // turns toward the titan nearest them (soldiers.js turnFor),
            // never more than `most` either way from where they stand easy
            // (an outer lane's titan at the line is 66 degrees round from a
            // soldier at the far end of the trench: they come round most of
            // the way), keeping `keep` of their own little difference of
            // stance, easing in at a share of the way a second of their own
            // within `ease`, and no faster than a pace of their own within
            // `rate` radians a second, so the line ripples round and does
            // not swing as one. (Standing easy the line fans out a little,
            // so a titan far down the middle brings its ends in by about
            // twenty degrees, and one on a flank turns the middle most: the
            // ends already face it.)
            turn: { most: 55 * DEG, keep: 0.35, ease: [1.4, 3.6], rate: [0.55, 1.15] },
            // A shot every so many seconds, each soldier at a pace of their
            // own, with a flash at the muzzle this long and this wide.
            fire: { every: [0.55, 1.7], flash: 0.06, size: 1.0, color: 0xffd9a0 },
            // A foot coming down within `range` of the gun makes them duck
            // by `sink` meters for this long.
            brace: { range: 240, seconds: 0.6, sink: 0.3 },
            // ---- THE VISITOR'S OWN AVATAR IN THE LINE (TASKS T12, cameo.js) ----
            //
            // Steve, 2026-11-27: "just putting the avatar in the center of the
            // line of NPC soldiers would be good enough for now". A visitor who
            // has saved one on /avatar/ finds it in the trench, in place of the
            // soldier nearest `near` meters across: one of the two either side
            // of the barrel (dead ahead is under the crosshair), 8 meters out,
            // where every screen shape sees it. It is shown exactly as made,
            // as every cameo on the site is, and it is a soldier of the line
            // like the rest: it aims and fires, ducks and reacts with them, and
            // the line's losses never take it.
            //
            // From the seat it is the back of a head, so it TURNS TO THE GUN
            // TWICE. `greet`: `at` seconds into every run it turns over `turn`,
            // waves for `wave` (the avatar's own wave, `waveArm`), and turns
            // back, all before the first titan is out of the ground (3.1 seconds
            // on every difficulty: tests/titan-cameo). Not under calmer effects,
            // as the avatar's own wave is not. And `won`: `at` seconds after the
            // last titan falls it turns round over `turn` and pumps the rifle
            // overhead `pump` times a second for `seconds`, then stands easy,
            // still facing the gun, as the win's camera pulls out behind it.
            cameo: {
                near: -1.3,
                // Aiming, its two fists this far apart, the arms' inward swing
                // searched between these two for its own build (cameoview.js).
                aimApart: 0.2,
                aimSearch: [-0.55, 0.25],
                greet: { at: 0.25, turn: 0.45, wave: 1.6 },
                won: { at: 2.6, turn: 0.8, seconds: 6, pump: 1.1 },
                // avatar-figure's REST, its arms at its sides (a contract test
                // holds the two equal), which is how it stands at ease.
                rest: { z: 0.15, x: 0.1, fore: 0, twist: 0 },
                // avatar-figure's wave (poseFor 'wave'), its numbers copied
                // so the line can play it from its own clock: the leading arm
                // raised `z`, swinging `swing` either side `rate` times a
                // second, forward `x`, the elbow `fore`, the hand turned
                // `twist` (its palm to whoever is waved at), up over `up`
                // seconds and down over the last `down`.
                waveArm: { z: 2.55, swing: 0.22, rate: 1.6, x: -0.12, fore: -0.12, twist: Math.PI, up: 0.35, down: 0.45 }
            },
            // A TITAN FALLING (Steve's QA, 2026-11-25: the cheer was "too
            // uniform... kind of ridiculous", every soldier jumping with arms
            // flung up together). Now each reacts on their own, after a
            // `delay` and for a `length` of their own (seconds, drawn
            // between the two), and in one of these ways, by these shares:
            // keep watching the field, ease the rifle across the chest,
            // raise it overhead in both hands, or pump it overhead `pump`
            // times a second. Nobody leaves the ground. With another titan
            // near enough to aim at, `busy.watch` of them stay on their
            // rifles and the rest react for `busy.length` as long.
            // `seconds` is the longest any reaction can run.
            cheer: {
                seconds: 3.4,
                delay: [0.15, 1.1],
                length: [1.0, 2.2],
                kinds: [['watch', 0.45], ['ease', 0.2], ['raise', 0.2], ['pump', 0.15]],
                pump: 1.2,
                busy: { watch: 0.75, length: 0.5 },
                // WHEN THE LINE HAS HELD (TASKS T9b): the last titan's fall,
                // celebrated by more of them, for longer, and later or
                // sooner each, so it is never one movement. Still a few
                // only watch.
                won: {
                    seconds: 9,
                    delay: [0.3, 2.4],
                    length: [2.6, 5.5],
                    kinds: [['watch', 0.1], ['ease', 0.2], ['raise', 0.32], ['pump', 0.38]]
                }
            }
        }
    },

    // THE CITY IS CORNER OFFICE'S, FROM THE OTHER SIDE (skyline.js). Its
    // towers stand where www/office/js/city.js puts them, from the same seed.
    // This block holds only what this game does with them: where the seat is
    // in Corner Office's frame, which slice is kept, and how it is ruined.
    city: {
        // Corner Office's shore is 640 meters west of the office. The seat
        // is `world.spit.shore` further west again, so the office's own tower
        // stands dead ahead at their sum.
        officeShore: 640,
        // Kept: towers within `half` meters either side of the runway's
        // line. (Corner Office builds no further east than 400 meters past
        // the office, so nothing kept is more than 2,350 meters from the
        // gun, inside the lens's reach.)
        cut: { half: 1500 },
        // The office never looks south, so Corner Office builds nothing
        // there. Seen from the bay, that would be an empty right-hand side.
        // The same rules fill it in from a second seed.
        southSeed: 20261124,
        // The ruin, by a seeded roll for each tower: `whole` of them stand
        // untouched, `leaning` lean on a neighbor by between the two angles,
        // `fallen` are rubble, and the rest are broken off between the two
        // `kept` shares of their height. `burning` is the share with a fire.
        ruin: {
            seed: 1954, whole: 0.14, leaning: 0.13, fallen: 0.2,
            kept: [0.32, 0.88], lean: [5 * DEG, 13 * DEG], stump: [0.04, 0.16], burning: 0.3
        },
        // PALER THAN THE STONE (2026-11-24, PRD 25 item 36). With the fog
        // off the city is behind a titan for most of its walk, and at the
        // darker gray it began with (0x5d5650 and 0x45403c) a dark titan
        // was lost against it. Distance pales things, fog or no fog.
        color: 0x8a7f73,
        dark: 0x74695f,
        // THE TOWERS HAVE FLOORS (TASKS T6). Every wall of a tower taller
        // than `least` meters is drawn with rows of dark windows. Far off,
        // where a window is smaller than a pixel, the wall is darkened
        // evenly by what its windows come to, so the city does not shimmer
        // (skyline.js farDarkening).
        //
        // NOT ALL ONE WINDOW (Steve's QA, 2026-11-25: "all of their windows
        // are identical square boxes"). Each tower wears one of Corner
        // Office's facades (skyline.js towerStyle), a window every `across`
        // meters and a floor every `floor`, its `pane` that share of its
        // cell across and up, taking `dark` of the wall's light: glass on a
        // GRID, glass behind FINS, ribbon windows in BANDS, and rows of
        // PUNCHED windows on the low blocks. A podium is in `podium`'s.
        // Every pane is a little lighter or darker than the next (`jitter`),
        // `bright.share` of them catch the sky and take only `bright.dark`
        // of their darkening, and a floor every `plant[0]` to `plant[1]`
        // floors is plant, with no windows.
        //
        // AND THEY ARE RUINS. A tower's walls are `wear` worn, by what
        // became of it, and more if it burns. That share of its walls is
        // blown out in patches of `ruin.across` bays by `ruin.up` floors:
        // every pane there is a hole (`blown` dark) and the wall between is
        // sooted (`ruin.soot`), with a streak of soot above it (`streak` of
        // that); and outside them, `stray` of the share again of the
        // windows are blown out one by one. A broken tower is open to the
        // sky under its break, as many floors down as between the two of
        // `gutted`, ragged from one patch's width to the next (a band of
        // the same depth on every broken tower was a dark cap on each, and
        // as uniform as the windows had been). Every share is chosen so
        // the city's whole tone is what it was with one window everywhere
        // (0x8a7f73 and 0x74695f darkened by 0.128), since a dark titan is
        // seen against it (tests/titan-skyline).
        windows: {
            least: 14,
            styles: {
                punched: { across: 4.6, floor: 3.7, pane: [0.6, 0.56], dark: 0.3 },
                bands: { across: 3.4, floor: 3.8, pane: [0.94, 0.42], dark: 0.2 },
                grid: { across: 1.5, floor: 3.8, pane: [0.86, 0.8], dark: 0.12 },
                fins: { across: 1.5, floor: 3.8, pane: [0.58, 0.96], dark: 0.15 }
            },
            podium: 'bands',
            jitter: 0.35,
            bright: { share: 0.1, dark: 0.3 },
            plant: [9, 16],
            blown: 0.5,
            stray: 0.4,
            ruin: { across: 4, up: 3, soot: 0.1, streak: 0.7 },
            gutted: [0.5, 3.5],
            wear: { whole: 0.03, leaning: 0.12, broken: 0.16, fallen: 0.3, burning: 0.1, most: 0.5 }
        },
        // WHAT LIES AT THEIR FEET. Pieces of what came down, round the foot
        // of every ruined tower within `within` meters of the gun: `each`
        // for a tower that lost everything, each between the two sizes, and
        // no more than `most` in all.
        rubble: { seed: 8804, within: 1700, each: 7, most: 320, size: [5, 17], lump: { inset: 0.26, rough: 0.06, shade: 0.3 } },
        // THE CITY KEEPS DYING (skyline.js `doomed`). `count` of its towers
        // come down during a run: one as each titan heaves itself out of
        // the ground, the one nearest behind it, and `apex` of them, each
        // `apart` seconds after the last, for the apex. Only a tower at
        // least `least` meters tall, within `within` meters of the gun and
        // `bearing` of the runway's line, which is to say one the seat can
        // watch fall. It takes `seconds` to come down, slowly and then all
        // at once, to `stump` of its height. TWENTY-ONE since Medium and
        // Hard were given more titans (2026-11-25): enough for Hard's
        // nineteen, where twelve ran out before Hard's fourteen did. They
        // are drawn in the same order as before, so the first twelve are
        // the twelve there were, and all of them are in the one city mesh.
        // HOW ONE COMES DOWN (skyline.js standsAt and fallingBoxes; TASKS
        // T9a, Steve: make the opening's first fall "look fantastic"). It
        // holds for `hold` of its fall while it breaks and its top tips,
        // then is crushed from the top down, faster and faster (`power`).
        // `fall`: the block above its first setback tips `lean` radians by
        // `leanBy` of the fall, across the seat's line of sight to the side
        // its `seed` says; a tower with no setback, or one already leaning,
        // tips as a whole by `whole` of that; and one with no setback
        // breaks, for its dust, at `burstAt` of its height.
        collapse: { count: 21, seconds: 6.5, stump: 0.07, least: 70, within: 1500, bearing: 40 * DEG, seed: 311, apex: 3, apart: 1.4,
            hold: 0.22, power: 2,
            fall: { seed: 977, lean: 11 * DEG, leanBy: 0.5, whole: 0.45, burstAt: 0.6 },
            // THE OPENING'S OWN TOWERS (TASKS T9a): `count` more, the
            // tallest of those that could fall within `within` meters of
            // `near` and are not one of a run's, each beginning to fall
            // `at` seconds into the opening. They never stand again, so a
            // run's city is the same however the opening ended
            // (skyline.js openingTowers, cityview.js fallFor and settle).
            // Each comes down in `seconds`, quicker than a run's, so its
            // break, its tip and its fall are all seen before the camera
            // leaves the city (the first breaks a third of a second in).
            opening: { count: 2, near: [-540, -1240], within: 160, at: [0.3, 1], seconds: 5.5 } },
        // THE OPENING'S TOWERS WEAR A FACADE OF THEIR OWN (skyline.js
        // detailBoxes; TASKS T9a, Steve: "could we add more detail to the
        // sides of the building?"), in boxes that stand proud of their
        // walls, each `tint`ed: a pier up each corner (`corner` square) and
        // every `every` meters up each face, `width` wide and `out` deep; a
        // band round each section every `every` meters (four floors); a
        // ledge round each section's top; and on the roof, plant (each
        // [x, z, width, depth] as shares of the roof, and a height) and a
        // mast. Chunky on purpose: they are seen from 1.5 km.
        detail: {
            pier: { every: 11, width: 1.6, out: 1.1, corner: 3.4, tint: 0x5f5850 },
            band: { every: 15.2, height: 1.7, out: 0.9, tint: 0x9d9284 },
            ledge: { height: 2.6, out: 1.6, tint: 0x5a534c },
            crown: {
                tint: 0x6a625a,
                plant: [[-0.22, 0.16, 0.3, 0.28, 5], [0.24, -0.2, 0.22, 0.26, 7], [0.26, 0.26, 0.16, 0.16, 3.5]],
                mast: { at: [-0.1, -0.08], width: 2.2, height: 38, tint: 0x45413d }
            }
        },
        // THE FAR GLOWS HANG AT THE FOG'S FAR EDGE, not at the city (PLANNING
        // 7.1). A titan is released behind them and its shape first shows in
        // front of them. `gap` is the bearing either side of the runway's
        // line that is kept dark, so a titan's first lights are not lost in
        // a fire (PLANNING 18, risk 11).
        glow: {
            count: 12, range: [612, 648], gap: 9 * DEG, spread: 62 * DEG, seed: 77,
            width: [120, 230], height: [50, 95], lift: 22,
            color: 0xa8381a, strength: 0.42, flicker: 0.3, rate: [0.6, 1.9]
        },
        // THE WHEEL, AS CORNER OFFICE DRAWS IT (wheel.js, two and a half
        // times life above its deck): 135 meters to its top. It has two
        // places to be tried (PLANNING 5.8), each on a pier outside lane 5:
        // `near` is 446 meters off at 48 degrees, a clear ghost of a shape,
        // and `far` is 530 at 44, little more than its lamps. NOTHING NEARER
        // THE MIDDLE CLEARS A TITAN. Measured: at 42 degrees or less, a wheel
        // inside the fog's reach is walked through by whatever comes down
        // lane 5. tests/titan-world holds both places clear.
        wheel: {
            radius: 59.5, hub: 75.5, deck: 4, tube: 2, apart: 12, spokes: 12, lamps: 96,
            legs: 32, color: 0x8a8580,
            // Its gondolas: pods that lie along the axle, so they look the
            // same wherever the wheel has turned to.
            gondolas: 24, pod: [5.2, 7, 5.2], podColor: 0xcfc4ae,
            sites: { near: { x: 330, z: -300 }, far: { x: 368, z: -381 } },
            site: 'near',
            // One turn in this many seconds, and which lamps are dead.
            turn: 150, dead: 0.3, deadSeed: 5,
            // A lamp is seen through fog that hides the rim: never dimmer
            // than `floor` of itself, and `size` meters across.
            lamp: { color: 0xffd9a0, size: 3.2, floor: 0.4 }
        }
    },

    // THE BAY (sea.js). Gerstner waves, not sines: a sine has crests and
    // troughs of one shape and reads as corrugated iron (High Water's first
    // lesson). `level` is the still water's height, below the airfield, and
    // the waves at their largest never reach the airfield's own height. Each
    // wave is its length and height (trough to crest) in meters, the bearing
    // it travels on, how sharp its crests are (how far the water is carried
    // forward at a crest, as a share of half its height), and `reach`, the
    // distance from the gun by which it has been faded out, because the
    // mesh out there is too coarse to carry it.
    //
    // A HEAVY SWELL, WITH A WIND SEA ON IT (Steve's look at T6: "The water
    // doesn't really read as water - could we have higher waves?"). The
    // first sea was a wind sea alone, its tallest wave two meters, which
    // at three hundred meters is a pixel or two. The two long swells here
    // are six and four meters, a hundred and fifty and ninety-six meters
    // from crest to crest, and they come in slowly, as large water does
    // (the longest takes ten seconds to pass). So the water is set LOWER,
    // eight and a half meters under the airfield, and its highest crest is
    // still under the ground the titans walk on. What else was changed to
    // make it read as water is `color`, `shine` and `breakers`.
    sea: {
        // A SHIP RIDES IT (TASKS T6): a freighter adrift in the bay off the
        // left flank, listing, lifted and tipped by the same waves the
        // water is drawn with (sea.js shipAt). Its bow is toward `heading`.
        // FAR OUT, BEYOND THE WARSHIP'S STERN (Steve, 2026-11-25: "should
        // we swap the positions of the container ship and the new
        // warship?"): 900 meters out at 67 degrees, where the warship's
        // was, and a little further left, so the warship is not in front
        // of it. It was 420 meters out at 55 degrees, where most of its
        // hull was behind the trench's sandbags (config `navy`).
        ship: {
            x: -832, z: -345, heading: 0.45, length: 112, beam: 17, hull: 9.5, draft: 3.2, list: 0.11,
            color: 0x5a3f38, deck: 0x8b8478, house: 0xd8d2c4, cargo: [0x9a5a3c, 0x4f6b78, 0x8a8a52, 0x7a4a4a]
        },
        level: -8.6,
        // A deep blue-green. (It was 0x4f5a58, a gray a shade off the
        // runway's own, and from the seat the bay was one more strip of
        // ground.)
        color: 0x2a5866,
        foam: 0xe2e4de,
        // Where on a wave, as a share of the greatest height, foam begins
        // and is complete. Seven waves seldom all stand up in one place,
        // so a crest in the opening's sea is about a third of the greatest
        // height and one in the storm about two thirds: a few white tops
        // at dusk, and plenty by the storm.
        cap: [0.3, 0.52],
        // IT SHINES (sea.js seaChunk). `tint` is the sky's light as the
        // water gives it back, a pale steel blue and not the sky's own
        // amber, which on water would be the color of the ground beside
        // it. `sky` is how much of it is added where the view is as
        // glancing as it gets, and `power` how quickly that falls away on
        // a facet turned toward the eye (so the face of a swell is deep
        // and its back and the flats are light). `sun` and `glint` are the
        // sun's glitter and how bright, on a facet turned to throw it at
        // the eye, as tightly as `sharp` says. In the storm the sky's
        // light on the water is `storm` of itself and the glitter is gone.
        shine: { tint: 0x9fb4c0, sky: 0.5, power: 3, sun: 0xffe2b4, glint: 1.5, sharp: 60, storm: 0.3 },
        // IT BREAKS ON THE LAND. A station every `every` meters along each
        // edge of the spit, from `from` to `to` meters ahead of the gun.
        // When a crest `off` meters out from one tops out higher than `at`
        // of the sea's greatest height, spray goes up over the edge there
        // (motes.js breakerOf), all of it for a crest that reaches `full`,
        // and that station then rests `rest` seconds. Measured: in the
        // opening's sea that is a breaker somewhere about every two
        // seconds, and in the storm more than one a second.
        breakers: { from: 70, to: 430, every: 60, off: 7, at: 0.3, full: 0.65, rest: 6, seed: 9127 },
        // The mesh on each flank: rays turning from the land's edge round to
        // `behind` degrees, `columns` of them, each with `rings` stretches
        // from the land's edge out to `far` meters.
        // WITH NO FOG THE MESH'S FAR EDGE IS IN PLAIN VIEW, so it reaches
        // well past the city's waterfront and every wave has faded to
        // nothing by the time it ends (`reach`, below): moving water gives
        // way to still water with no edge to see.
        mesh: { far: 1300, behind: 122 * DEG, rings: 60, columns: 60, mobile: { rings: 38, columns: 36 } },
        waves: [
            { length: 150, height: 6.0, bearing: 62 * DEG, sharp: 0.7, reach: 1300 },
            { length: 96, height: 4.0, bearing: 100 * DEG, sharp: 0.7, reach: 1250 },
            { length: 58, height: 2.6, bearing: 38 * DEG, sharp: 0.8, reach: 1000 },
            { length: 37, height: 1.7, bearing: 121 * DEG, sharp: 0.8, reach: 800 },
            { length: 24, height: 1.0, bearing: 71 * DEG, sharp: 0.8, reach: 520 },
            { length: 15, height: 0.6, bearing: 96 * DEG, sharp: 0.8, reach: 420 },
            { length: 9.5, height: 0.35, bearing: 50 * DEG, sharp: 0.7, reach: 250 }
        ],
        gravity: 9.81
    },

    // ---- Light and sky ------------------------------------------------------

    // NO TONE MAPPING (PLANNING 7.1): every color here is the color seen. The
    // sun is low behind the city, so a titan arrives as a dark shape with a
    // lit edge. Lambert shading divides by pi, so the two intensities
    // together sit near pi for a surface to show about its own color.
    light: {
        sun: { color: 0xffc890, intensity: 2.4, bearing: 18 * DEG, elevation: 14 * DEG },
        sky: { color: 0xffe8cc, ground: 0x8a6a48, intensity: 2.5 }
    },

    // The sky is the fog's color up to `flatTo` degrees above the horizon,
    // higher than the tallest titan's head while any fog is left on it (the
    // apex's is 26 degrees up at 380 meters), and only then climbs to
    // `zenith` by `zenithAt`.
    // (`clear`: a won run's clear day, TASKS T9b, blue from just over the
    // horizon, stage.js buildSky.)
    sky: {
        radius: 2500,
        flatTo: 28,
        zenithAt: 75,
        zenith: 0x74605c,
        clear: { flatTo: 5, zenithAt: 62 }
    },

    // ---- The sky and the far horizon (backdrop.js) ---------------------------

    // WHAT IS IN THE SKY, AND WHAT STANDS BEYOND THE CITY AND ACROSS THE BAY
    // (Steve's look at the round after T6: the distant sky "could use more
    // detail", and so could the view fully left and fully right). All of it
    // is far, none of it is ever in front of a titan, and its colors are
    // taken from the sky's own (backdrop.js skyTone: `mix` of the way from
    // the horizon's color to the zenith's, and `shade` of that), so it
    // darkens with the storm and is never as dark as the stone.
    backdrop: {
        // THE SUN, going down behind the city on the bearing the light
        // comes from (`light.sun`): a disc `across` wide, pale, with two
        // faint rings of glare round it (each its size as a multiple of the
        // disc's, and how much of it shows). It is gone by `fade[1]` of the
        // storm's darkness. Titans walk in front of it.
        sun: {
            range: 2400, across: 4.6 * DEG, color: 0xffe9c2, mix: 0.82, opacity: 0.95,
            halo: [[2.1, 0.2], [3.6, 0.1]], fade: [0.15, 0.7], sides: 30
        },
        // THE CLOUD DECK: long flat streaks, `count` of them (a phone
        // draws `mobile`), each a few lumps laid along the wind, between
        // the two `height`s. The lowest is more than twice as high as the
        // apex stands. THEY ARE ALL FAR OFF: one field beyond the airfield
        // over the city, and one out over the bay on either hand, none
        // within a kilometer of the gun. (Overhead, a flat cloud is a slab
        // of rock hanging in the air, which is what the first cut looked
        // like in the preview. Far off and edge on, it is a streak.) So no
        // cloud is ever more than forty degrees up, and a titan's head at
        // the line has clear sky behind it. They ride the wind (which
        // blows toward +X) at between the two `drift` speeds, go round
        // their own field, and are drawn smaller within `edge` meters of
        // its sides. Each lies across the line from the gun to wherever it
        // is, since a streak seen end on is a lump (backdrop.js cloudAt).
        // No corner of a field is further from the gun than the
        // lens reaches (`lens.far`), or a cloud there would be cut off.
        clouds: {
            seed: 9173, count: 46, mobile: 24, lumps: [2, 5],
            fields: [
                { x: [-2100, 2100], z: [-1650, -1000] },
                { x: [-2100, -1000], z: [-1000, 260] },
                { x: [1000, 2100], z: [-1000, 260] }
            ],
            height: [430, 820],
            size: { long: [300, 760], deep: [90, 220], thick: [16, 40] },
            drift: [5, 22], edge: 420,
            low: { mix: 0.2, shade: 0.9 }, high: { mix: 0.55, shade: 0.86 },
            lump: { seed: 71, inset: 0.36, rough: 0.1, shade: 0.12 }
        },
        // THE SMOKE OVER THE CITY: a column from each of `count` of its
        // burning towers, `lumps` puffs climbing each, to between the two
        // heights, swelling from the first `width` to the second, leaning
        // downwind by `lean` of its height at the top in a full wind. A
        // puff takes `1 / rate` seconds to climb it. SOFT, AND TAKEN AWAY
        // FROM THE FRAME, like every other smoke here: `color` is the share
        // of red, green and blue one puff removes at its thickest. Where
        // several lie over each other the sky behind is left about as dark
        // as the city, and no darker. (The first cut was solid lumps, and
        // in the preview a column of them was a stack of boulders.)
        plumes: {
            count: 6, mobile: 4, lumps: 14, seed: 431, height: [380, 640], width: [70, 210], lean: 0.6,
            rate: 1 / 46, color: 0x242a30
        },
        // THE HILLS: two ridges on circles round the gun, the further one
        // taller and paler, from one side of the widest view to the other.
        // Beyond the city they show between its towers, and across the bay
        // on either hand they are the horizon. `foot` is under the water,
        // so no ridge has a bottom edge to see.
        hills: {
            from: -128 * DEG, to: 128 * DEG, step: 1.6 * DEG, foot: -90, shade: 0.1, mix: 0.3,
            ridges: [
                { seed: 51, range: 2880, height: [150, 430], rough: 0.22, tone: 0.97 },
                { seed: 87, range: 2620, height: [50, 250], rough: 0.3, tone: 0.86 }
            ]
        },
        // THE BRIDGE over the mouth of the bay, far off on the left and
        // seen side on: `length` long, its deck `deck` meters over the
        // water, two towers (where along it, from its middle), stays in a
        // fan from each, and a `gap` where the deck has gone, with a
        // length hanging into it from either side. `turn` lays its length
        // along the line from the city toward the sea.
        bridge: {
            x: -1380, z: -150, turn: 90 * DEG, length: 1500, width: 26, deck: 50, thick: 5,
            tower: 165, leg: 10, foot: 40, towers: [370, -210], stays: 6, stayGap: 52, cable: 2.4,
            gap: [-20, 180], hang: { length: 110, tilt: 0.5 }, color: 0x8a8279
        },
        // THE CONTAINER PORT across the water on the right: a quay (wide,
        // deep, long), gantry cranes along it at `cranes`, their booms out
        // over the water, the last of them fallen, and stacks of
        // containers behind them.
        // IT STANDS CORNER ON TO THE GUN (`turn`), so the cranes are
        // spread across the view and their booms, which reach out over
        // the water, are seen from the side and not end on.
        port: {
            x: 640, z: -10, turn: 45 * DEG, top: 3, quay: [150, 14, 400], seed: 77, mast: 26, color: 0x8d8478,
            cranes: [-150, -50, 50, 150],
            crane: { tall: 46, leg: 4, gauge: 24, base: 18, back: 8, house: [12, 8, 14], frame: 20, boom: 74, fallen: 0.7, cable: 1.6 },
            stack: { rows: 3, from: 10, size: [12.2, 2.6, 12], gap: 4, high: 5, empty: 0.25, colors: [0x9a5a3c, 0x4f6b78, 0x8a8a52, 0x7a4a4a] }
        }
    },

    // ---- The storm (TASKS E1) -------------------------------------------------

    // ONE STORM, AUTHORED, THE SAME EVERY RUN (PRD 7.4). It follows the
    // fight and not the clock: the weather aims at a point on its arc given
    // by how many of the run's titans have been released (none of it before
    // `from` of them, all of it at the last, which is the apex), and eases
    // there at no more than `rate` of the arc a second, so no release makes
    // the light jump. 0 is the opening, the dusk above. 1 is the storm.
    //
    // `storm` is the look at 1, in the same terms as `fog`, `sky` and
    // `light` above, which are the look at 0. THE FOG'S DISTANCES ARE NOT IN
    // IT. The weather changes what color the fog is and never how far it
    // reaches.
    weather: {
        from: 0.2,
        rate: 1 / 50,
        // Where on the arc each thing begins and is complete.
        dark: [0.08, 0.9],
        rain: [0.5, 0.95],
        wind: [0, 0.7],
        // The sea's size, as a share of its largest: the opening's, and where
        // on the arc it has grown to all of it.
        sea: { calm: 0.5, full: 0.8 },
        // Lightning begins here.
        lightning: 0.72,
        storm: {
            fog: 0x4f4944,
            zenith: 0x1b1a1f,
            sun: { color: 0xc9a48a, intensity: 0.35 },
            sky: { color: 0xb7bfc8, ground: 0x4a4138, intensity: 1.15 }
        },
        // THE CLEAR DAY A WON RUN ENDS IN (TASKS T9b, weather.js lookAt's
        // `clearing`; Steve: "what if we had the sky turn blue and the
        // clouds turn white and really make it look like a beautiful day at
        // the end?"): past the opening's dusk to a pale blue at the horizon
        // and a deep one overhead, the sun out and white, the light cooler,
        // the clouds white (`clouds`, backdropview.js), the bay bluer, the
        // sky in it (`sea`: the tint its shine takes, and its water), and
        // the smoke over the city thinner (`plumes`).
        clear: {
            fog: 0xbcd5ee,
            zenith: 0x2f6cc8,
            sun: { color: 0xfff1d6, intensity: 2.9 },
            sky: { color: 0xdde9fb, ground: 0x8c7a5c, intensity: 2.4 },
            clouds: 0xf7f8fa,
            sea: { tint: 0xb4d4f2, water: 0x2d6e98 },
            // (The share of the city's smoke gone by then: its fires dying.)
            plumes: 0.6
        },
        // A FLASH SHOWS WHAT IS STANDING IN THE FOG, for as long as it lasts
        // (stage.js setLook). The fog and the sky go `strength` of the way
        // to `color` at a flash of 1, and the fog's far distance eases out
        // to `reveal`. At a flash of 0 nothing is changed at all.
        flash: { color: 0xdfe4ee, strength: 0.72, reveal: 1600 },
        // A stroke `after` seconds behind each titan's release, which is
        // what shows the newcomer, and others between `every[0]` and
        // `every[1]` seconds apart. None within `clear` seconds of an air
        // strike's landing.
        strokes: { after: 2.6, every: [8, 19], clear: 2.5, seed: 4071 },
        rainfall: {
            count: 1300, mobile: 500, fall: 26, length: 2.6, slant: 0.22, seed: 20260930,
            // A box of air round the eye, and a little ahead of it.
            box: { x: [-34, 34], y: [-6, 30], z: [-70, 8] },
            color: 0xd4d8dc, opacity: 0.34
        }
    },

    // ---- The background (TASKS E2) ---------------------------------------------

    // EVERYTHING HERE MOVES AND DECIDES NOTHING (PRD 7.3). The neighboring
    // guns, the rockets, the aircraft and the wreckage are a view of the run:
    // ambient.js reads the rules' state and has no way to write to it.
    //
    // ONE STRENGTH, 0 TO 1, SCALES ALL OF IT (`strengths`): how often a set
    // piece comes, how fast the neighbors fire, how many embers drift. A
    // desktop starts at `desktop`, a phone at `mobile`, and with calmer
    // effects whatever that is is multiplied by `calm`. On a local server
    // the address can ask for any of them (`?ambient=`), which is how Steve
    // chooses (PRD 25, item 33).
    ambient: {
        strengths: { off: 0, low: 0.35, mid: 0.65, high: 1 },
        desktop: 'mid',
        mobile: 'low',
        calm: 0.3,
        seed: 6021,

        // THE NEIGHBORING GUNS: where each stands on the berm, how fast it
        // turns (radians a second), and how it fires: `burst` seconds on and
        // `rest` off, `rate` rounds a second at full strength, each round
        // `scatter` radians off true. They turn to the nearest titan that
        // has EMERGED and to nothing the fog still hides.
        guns: {
            spots: [{ x: -27, z: -5 }, { x: 29, z: -6 }, { x: -60, z: -4 }, { x: 63, z: -4 }],
            height: 1.5, turn: 0.7, burst: 1.3, rest: 2.3, rate: 7, scatter: 0.014,
            base: [2.2, 1.1, 2.2], barrel: [0.32, 0.32, 4.6], apart: 0.9, color: 0x4f4b45,
            // DRESSED (TASKS E3). A barrel kicks back `kick` meters at each
            // round and is home again in `settle` seconds. The shield turns
            // with the barrels. A low ring of sandbags stands in front:
            // `bags` of them round an arc of `arc` radians, `ring` meters
            // out, each `bag` in size.
            kick: 0.55, settle: 0.14,
            shield: [2.9, 1.5, 0.16], breech: [1.5, 0.9, 1.5],
            bags: 7, arc: 2.5, ring: 3.1, bag: [1.3, 0.55, 0.7], sand: 0x8a7b62,
            // The flash at the muzzle: small, and only as long as this.
            // Under calmer effects there is none.
            flash: 0.06
        },
        // THE LINE TAKES LOSSES (ambient.js lossesOf). The emplacement's
        // health is the visitor's own, and the line around it shows the
        // same story: each time the health has been as low as one of `at`
        // (shares of the whole), a neighboring gun is knocked out, in the
        // order of `guns` (the far ones first, and the nearest on the left
        // never), its barrels fall by `droop` radians and it burns. By the
        // second loss the searchlight at `light` is dark. And `soldiers` of
        // the line are gone at each. WHAT IS LOST STAYS LOST for the rest
        // of the run: a repair mends the emplacement, not the line.
        losses: { at: [0.75, 0.5, 0.25], guns: [3, 2, 1], droop: 0.42, light: 1, soldiers: [0.15, 0.35, 0.55], smoke: 0.5 },
        // The neighbors' tracers: thinner and dimmer than the visitor's, and
        // cold where the visitor's are warm, so the two streams are never
        // mistaken for each other (PRD 7.3, third manner).
        tracers: {
            pool: 48, speed: 620, length: 22, width: 0.045, minAngle: 0.0008, halo: 3.5, dot: 3.5,
            reach: 640, core: 0x9fbfe0, glow: 0x24476f
        },
        // Where a neighbor's round ends on a titan: a small cold spark, and
        // nothing else. It scores nothing.
        sparks: { pool: 24, ping: { size: 2.4, life: 0.18, color: 0x9fc2e8 } },

        // THE SET PIECES. One begins every `every[0]` to `every[1]` seconds
        // at full strength, and that long divided by the strength at less.
        // NONE BEGINS WHILE A TITAN IS BETWEEN ITS RELEASE AND ITS
        // SILHOUETTE (the hush), nor within `clear` seconds of an air
        // strike's landing, and the next waits `settle` seconds after
        // either. Every one is over inside `longest` seconds, so one that
        // began just before a release has gone by the time the shape shows.
        pieces: {
            every: [7, 13], first: 9, settle: 3, clear: 4, longest: 8,
            weights: { salvo: 3, pair: 2, flyover: 2, wreckage: 3 },
            // A ripple of rockets from behind the line, over the gun, into
            // the fog: how many, how far apart, where from and to, how high
            // the arc, how long the flight, and the bloom where each lands.
            salvo: {
                count: [5, 10], gap: 0.16, seconds: 4.2, peak: 150, bloom: 1.3,
                from: { x: [-110, 110], y: 16, z: 60 },
                to: { range: [625, 690], bearing: 26 * DEG }
            },
            // Two aircraft crossing high, above the fog bank, well out.
            pair: { range: [500, 590], height: 262, speed: 215, span: 800, apart: 42 },
            // Two from behind the line, over the gun and away, climbing.
            flyover: { x: [-80, 80], from: [172, 280], to: [340, -1000], speed: 190, apart: 38 },
            // A transport out: low and slow, away over the bay to the
            // left. One as a run begins, which is how the picture says the
            // city is empty, and one more for every titan that falls,
            // which is what the visitor is holding the line FOR.
            transport: { from: [-90, 60, 150], to: [-780, 280, -540], speed: 92, scale: 0.55 },
            // Burning wreckage thrown high out of the city. It falls in
            // the bay on the left flank, never on the land, and throws up
            // a splash where it lands (`motes.splash`: what the splash is
            // made of). `splash` here is the ring of foam it leaves on the
            // water: how wide it spreads, and for how long.
            wreckage: {
                seconds: 5.4, peak: 250, size: 7,
                from: { range: 690, bearing: 24 * DEG, y: 30 },
                // Near enough to be seen well from the seat.
                land: { aside: [45, 130], depth: [110, 300] },
                splash: { radius: 30, life: 2.5, thick: 0.34 }
            }
        },
        // The lights of the background: a rocket, the burst where it
        // lands, the wreckage, a muzzle, an afterburner, a fire on the
        // field. Added light, each a soft square.
        glow: {
            pool: 40, floor: 0.3,
            rocket: { size: 5, color: 0xffc27a },
            bloom: { size: 46, color: 0xd9682a },
            wreckage: { size: 16, color: 0xff7a2a },
            muzzle: { size: 1.9, color: 0xcfe0f2 },
            burner: { size: 3.4, color: 0x9fc4ff },
            flame: { size: 15, color: 0xff7a26 }
        },
        // SMOKE TAKES LIGHT AWAY (T3's lesson: the sky here is pale, and
        // light added to a pale ground hardly shows). Each kind's color is
        // the share of red, green and blue a puff REMOVES. A puff lasts
        // `life` seconds, swells from `size`, rises `rise` meters a second
        // and leans with the wind `lean` meters a second at full wind.
        smoke: {
            pool: 128,
            trail: { size: 5, life: 1.5, rise: 1, lean: 3, color: 0x2a2f33 },
            column: { size: 20, life: 7, rise: 8, lean: 9, color: 0x5a5f64 }
        },
        // A rocket lays a puff of trail every this many meters it has flown,
        // by distance and not by time, so a pause lays none and every screen
        // sees the same trail. The wreckage does the same.
        trail: { rocket: 46, wreckage: 30 },

        // THE AIRCRAFT, DRESSED (TASKS E3). A fighter of its own, so the
        // background's aircraft are never taken for the air strike's, and
        // the transport as an airliner. Each part is a box: its size, where
        // its middle is with the nose toward +Z, and a turn about the
        // upright for a swept wing. A part with a `fin` is a swept, tapered
        // slab and not a box (landmarkview.js finGeometry), cut as the
        // airliners on the runway are.
        aircraft: {
            color: 0x55585c,
            fighter: [
                { name: 'fuselage', size: [2.2, 2.1, 15], at: [0, 0, 0] },
                { name: 'nose', size: [1.3, 1.2, 5], at: [0, -0.1, 9.6] },
                { name: 'canopy', size: [1.1, 0.9, 3.2], at: [0, 1.2, 4.6] },
                { name: 'wing', size: [7.4, 0.35, 6.2], at: [4.3, -0.1, -2.2], turn: -0.5 },
                { name: 'wing', size: [7.4, 0.35, 6.2], at: [-4.3, -0.1, -2.2], turn: 0.5 },
                { name: 'tailplane', size: [8.4, 0.3, 2.8], at: [0, 0, -7] },
                { name: 'fin', size: [0.3, 3.3, 4.4], at: [1.5, 1.9, -6.2], fin: { taper: 0.4, sweep: 0.55 } },
                { name: 'fin', size: [0.3, 3.3, 4.4], at: [-1.5, 1.9, -6.2], fin: { taper: 0.4, sweep: 0.55 } }
            ],
            // Where its two engines burn, behind it.
            burners: [[0.75, 0, -8], [-0.75, 0, -8]],
            // An airliner, 64 meters long (config `world.airliner`).
            transport: [
                { name: 'fuselage', size: [6, 6, 62], at: [0, 0, 0] },
                { name: 'nose', size: [4.2, 4.4, 5], at: [0, -0.5, 32.5] },
                { name: 'wing', size: [29, 0.9, 9], at: [14.5, -1.6, 0], turn: -0.42 },
                { name: 'wing', size: [29, 0.9, 9], at: [-14.5, -1.6, 0], turn: 0.42 },
                { name: 'engine', size: [2.7, 2.9, 6.5], at: [10, -3.6, 3.5] },
                { name: 'engine', size: [2.7, 2.9, 6.5], at: [-10, -3.6, 3.5] },
                { name: 'tailplane', size: [21, 0.7, 5.5], at: [0, 0.6, -27.5] },
                { name: 'fin', size: [0.8, 11.5, 11], at: [0, 8.2, -24], fin: { taper: 0.34, sweep: 0.78 } }
            ]
        },

        // FIRE ON THE FIELD. Each burns for the whole of a run: a flame that
        // flickers at `at` and a column of smoke from it, a puff every
        // `every` seconds. One is an airliner of the barricade and the
        // other the roof of the further hangar.
        fires: {
            every: 0.42,
            spots: [{ at: [-144, 9, -300] }, { at: [258, 21, -176] }]
        },

        // SEARCHLIGHTS at either end of the line, sweeping the sky: each
        // beam is `length` long, turns `swing` radians either side of its
        // own bearing and tips between the two `pitch`es. A BEAM SPREADS
        // (Steve's look at E3: drawn with straight sides, it was wide at
        // the lamp and came to a point in the sky, which is what distance
        // does to anything). It is `radius[0]` meters across at the lamp
        // and `radius[1]` at its far end, wide enough that it still opens
        // out after the distance has shrunk it, and it thins to `fade` of
        // its light out there, as a beam does when it is spread. They show more as the storm darkens (`dim` in clear
        // dusk, `bright` in the storm).
        searchlights: {
            spots: [{ x: -112, z: -3, bearing: -0.35 }, { x: 116, z: -3, bearing: 0.4 }],
            length: 560, radius: [0.7, 30], fade: 0.12, sides: 14, swing: 0.55, pitch: [0.3, 0.75], rate: [0.19, 0.13],
            color: 0xcfe0ff, dim: 0.06, bright: 0.42,
            // Each lamp stands `lift` meters over the berm.
            //
            // THEY NEVER LEAVE THE SKY. Through T9d both lamps swung down on
            // to the Apex as it broke ground, and on Steve's QA (2026-11-27:
            // "too long", "they don't look quite right") they were shortened,
            // drawn out to end on its face and tightened. That looked "almost
            // worse", and the reason is where they stand: a lamp on the berm
            // is at the seat's own height, so any beam on a titan 700 meters
            // off is all but level from the seat, a bar across the picture
            // and not a cone. Steve: "Maybe we just skip having the
            // spotlights lock in". They sweep, whatever the line is doing.
            lift: 1.4
        },
        // The radar on the control tower: one turn in this many seconds.
        radar: { size: [10, 3, 1.1], lift: 2.4, turn: 5, color: 0x9a968d },
        // A windsock beside the runway. It stands out as the wind rises
        // (`droop` radians below level in still air) and never hangs still.
        windsock: { x: -46, z: -46, pole: 9, length: 5.5, girth: 1, droop: 1.15, flutter: 0.1, color: 0xd9582a },

        // GULLS ON THE FIELD. A flock rests at each spot until a titan's
        // foot comes down within `scare` meters, then goes up and out and
        // comes back down when it is safe: `up` meters high, `out` meters
        // wide, in `seconds`. Drawn `size` meters across, larger than
        // life, since a gull at 300 meters is otherwise four pixels.
        gulls: {
            spots: [{ x: -58, z: -150 }, { x: 92, z: -236 }, { x: -24, z: -338 }, { x: 150, z: -128 }, { x: -150, z: -250 }],
            each: 9, spread: 13, scare: 75, up: 46, out: 58, seconds: 10, size: 3.2, flap: 3.4,
            seed: 337, color: 0xf0efe9
        },
        // Embers drifting past the lens: the cheapest depth cue there is.
        embers: {
            count: 110, mobile: 45, seed: 1871, size: 0.2, color: 0xff9648,
            box: { x: [-32, 32], y: [-5, 24], z: [-64, 6] },
            drift: [2.4, 0.7, 0.9], sway: 1.3
        },
        // AND ASH, which is what a burning city sends downwind: gray
        // flakes in the same air, that FALL where the embers rise, and are
        // carried further by the wind. They are solid and lit, not added
        // light, so they show against the pale sky where an ember does
        // not, and darken with the storm.
        ash: {
            count: 90, mobile: 36, seed: 2903, size: 0.16, color: 0x5c564f, opacity: 0.85,
            box: { x: [-30, 30], y: [-4, 26], z: [-58, 5] },
            drift: [3.4, -0.9, 1.2], sway: 1.8
        }
    },

    // ---- The rest of the line (line.js) ----------------------------------------

    // WHAT STANDS ON THE BERM OUT TOWARD EITHER END, AND WHAT HOLDS THE AIR
    // OVER ITS FLANKS (Steve's look at the round after T6: more to see
    // "when the user looks fully left or right"). At either limit of the
    // gun the frame looks along the berm and a little behind it, from a
    // meter and a half above its top.
    //
    // EVERYTHING IS PLACED BY ITS BEARING FROM THE SEAT, past ninety
    // degrees on either hand, each at a bearing and a distance of its own
    // so no two are one clump. `x` and `z` are those, worked out.
    line: {
        // WHEN THE LINE OPENS UP (Steve's QA, 2026-11-25: they waited for a
        // titan to come near). A titan is OUT, and the whole line (the
        // trench, the crews, the neighbors' guns, the helicopters and the
        // howitzers) fires on it, once its head is `outAbove` meters over
        // the ground. They aim at its chest once that is `chestAbove`
        // meters up, and until then `belowHead` under the top of its head.
        outAbove: 1,
        chestAbove: 6,
        belowHead: 3,
        // THE HOWITZERS: three to a flank, firing over the visitor's
        // shoulder into the city. `yaw` is where each points, to the right
        // of straight ahead. A barrel `barrel` long and `bore` thick,
        // tipped up `lift`, on a carriage whose trunnion is `trunnion` off
        // the ground. Each fires every `every[0]` to `every[1]` seconds,
        // while a titan is on the field, kicks back `kick` meters and runs
        // out again over `settle` seconds, with a flash at the muzzle (not
        // under calmer effects) and smoke that the wind takes.
        howitzer: {
            color: 0x565b40, dark: 0x2e2f2a, steel: 0x45483b,
            wheel: 1.35, track: 2.3, trunnion: 1.45, trail: 4.4, splay: 0.3, shield: [0.95, 1.3, 0.1],
            barrel: 6.2, bore: 0.3, lift: 0.6, kick: 1.0, settle: 1.3, every: [7, 11], seed: 2207,
            // (No two muzzles flash within `gap` seconds of each other,
            // whatever the guns do: line.js flashDue.)
            flash: { size: 5.5, life: 0.16, swell: 0.25, color: 0xffd9a0, gap: 0.5 },
            smoke: { puffs: 5, speed: [5, 12], size: [1.4, 2.6], life: [2.2, 3.6], grow: 3.2, drag: 1.1, wind: 4, color: 0xb9b2a6 }
        },
        howitzers: [
            { x: 43.8, z: 4.6, yaw: -0.16 }, { x: 60.9, z: 11.8, yaw: -0.06 }, { x: 80.7, z: 23.2, yaw: 0.05 },
            { x: -43.8, z: 4.6, yaw: 0.16 }, { x: -60.9, z: 11.8, yaw: 0.06 }, { x: -80.7, z: 23.2, yaw: -0.05 }
        ],
        // THE STACKS of ammunition and stores: each `wide` by `deep`
        // crates on the ground and `high` tall, a crate `size` across, up
        // and deep, and `missing` of every top course gone.
        crates: {
            seed: 5519, size: [1.5, 0.72, 0.95], missing: 0.4, colors: [0x5a5a3c, 0x7a6748, 0x4b5139, 0x6b5a3e],
            stacks: [
                { x: 73.9, z: 3.2, turn: 0.2, wide: 3, deep: 2, high: 3 }, { x: 99, z: 13.9, turn: -0.5, wide: 4, deep: 2, high: 2 },
                { x: 52, z: 8, turn: 1.2, wide: 2, deep: 1, high: 2 },
                { x: -70.5, z: 5.8, turn: -0.3, wide: 3, deep: 2, high: 2 }, { x: -96, z: 17.5, turn: 0.6, wide: 3, deep: 3, high: 3 },
                { x: -50, z: 9.5, turn: -1.1, wide: 2, deep: 1, high: 2 }
            ]
        },
        // THE TENTS, each `size` wide, tall and long, its ridge turned by
        // `turn`, and THE RADIO MASTS, each with a lamp that winks slowly.
        tent: { size: [5.6, 3.1, 8], color: 0x6f6c50, door: 0x2c2a22 },
        tents: [
            { x: 105, z: 25.2, turn: 0.35 }, { x: 55.2, z: 17.9, turn: -0.4 }, { x: 118, z: 24, turn: 0.2 },
            { x: -108, z: 24.6, turn: -0.25 }, { x: -57, z: 18.6, turn: 0.5 }, { x: -121, z: 15, turn: 1.3 }
        ],
        mast: {
            height: 17, color: 0x5d5a52, spots: [{ x: 123.7, z: 8.6 }, { x: -126, z: 11.5 }],
            lamp: { size: 0.55, color: 0xff5a3c, every: 2.4, on: 0.9 }
        },
        // The trodden ground between them: strips a little darker than the
        // berm's top, each by its middle, its size and its turn.
        paths: {
            color: 0x74674f, lift: 0.03,
            strips: [
                { x: 62, z: 1.5, width: 84, length: 2.2, turn: 0.02 }, { x: 70, z: 14, width: 3, length: 26, turn: 0.9 },
                { x: 104, z: 18, width: 2.6, length: 22, turn: -0.5 },
                { x: -62, z: 1.8, width: 84, length: 2.2, turn: -0.02 }, { x: -72, z: 13, width: 3, length: 26, turn: -0.8 },
                { x: -104, z: 17, width: 2.6, length: 20, turn: 0.4 }
            ]
        },
        // THE HELICOPTERS, holding station over the water at either end of
        // the line: where each hangs (a phone draws only those marked),
        // drawn `scale` times life so one reads at three hundred meters.
        // Each wanders `drift` meters about its station on three slow
        // swings (`rate`, radians a second), banks `bank` radians into its
        // slide, rides `nose` radians nose down, and turns to face the
        // nearest titan at `turn` radians a second. Its gun fires bursts
        // at that titan as the neighbors' guns do (ambient.js roundsBy),
        // cold tracers that score nothing. EVERY STATION IS FURTHER OUT TO
        // THE SIDE THAN ANY LANE RUNS, so none is ever between the gun and
        // a titan (tests/titan-line).
        //
        // TWO ARE IN THE GUN'S REACH, one a flank (friendly fire, Steve,
        // 2026-11-27): the far left at 55 degrees, and the far right,
        // moved from 74 degrees (past the gun's 65) to 58, clear of the
        // control tower's bearing and over the wheel's rim. A phone draws
        // those two: the near pair stand at 92 and 94 degrees, outside a
        // phone's frame even at the gun's limit, so a phone never saw them.
        // Struck, one breaks off (`evade`, line.js evadeOf): it banks hard
        // (`bank` radians), runs `out` meters further out from the gun and
        // `up` higher over `go` seconds, holds there `hold`, and comes back
        // to its station over `home`. A round that finds it breaking off
        // sends it no further.
        helis: {
            color: 0x50553f, glass: 0x1f2a30, scale: 1.45,
            spots: [
                { x: -300, y: 62, z: 10 }, { x: -470, y: 96, z: -330, phone: true },
                { x: 310, y: 76, z: 24 }, { x: 424, y: 118, z: -265, phone: true }
            ],
            evade: { out: 150, up: 40, go: 3.2, hold: 3, home: 7, bank: 0.55 },
            drift: [24, 5, 16], rate: [0.11, 0.37, 0.083], bank: 0.1, nose: 0.07, turn: 0.5,
            rotor: { span: 14.5, chord: 0.55, lift: 2.75, spin: 17 },
            tail: { span: 2.7, chord: 0.3, at: [0.45, 1.9, 9.3], spin: 29 },
            gun: { at: [0, -1.1, -5.2], burst: 0.8, rest: 3.4, rate: 10, scatter: 0.012 },
            tracers: { pool: 16, speed: 620, length: 22, width: 0.045, minAngle: 0.0008, halo: 3.5, dot: 3.5, reach: 640, core: 0x9fbfe0, glow: 0x24476f },
            // Where each looks when there is nothing to shoot at: the city.
            watch: [0, 120, -700]
        }
    },

    // THE WEIGHT OF THINGS, FELT AT THE SEAT (shake.js). Everything that
    // jolts the seat adds to one number, 0 to 1, which drains at `decay` a
    // second, and the view is moved by that number to the power `curve`: at
    // most `pitch`, `yaw` and `roll` radians and `lift` meters, wobbling
    // `rate` times a second. About a degree at the very worst, for a
    // moment. A foot `foot` meters long (a walker's) coming down within
    // `near` meters is worth `amount`, less beyond by `power`, and more
    // for a longer foot. A titan's blow on the emplacement is `blow`, a
    // boulder that lands on the line `rubble`, an air strike by how near
    // it lands, and a titan breaking the ground a faint tremor, since it
    // does that seven hundred meters off. NONE OF IT UNDER CALMER EFFECTS
    // or reduced motion.
    shake: {
        decay: 1.5, curve: 1.5, rate: 23,
        pitch: 0.02, yaw: 0.014, roll: 0.016, lift: 0.3,
        footfall: { amount: 0.5, near: 90, power: 1.25, foot: 14 },
        breach: { amount: 0.9, near: 110, power: 1.25 },
        strike: { amount: 0.85, near: 130, power: 1.4 },
        // A rocket bursting on a titan (Steve's QA, 2026-11-25): a knock,
        // felt from one at the line, hardly from one far out.
        rocket: { amount: 0.3, near: 120, power: 1.4 },
        blow: 0.95,
        rubble: 0.75
    },

    // THE FLASH GOVERNOR (comfort.js). No more than `most` large flashes in
    // any `window` seconds, over the whole frame and not for each effect.
    // `keep` is how many of those a kind of effect must leave free for the
    // kinds above it, so the visitor's own are never crowded out.
    comfort: {
        window: 1,
        most: 3,
        keep: { visitor: 0, strike: 0, storm: 1, background: 2 }
    },

    // The lightning, in the shape the shared part reads (the block below the
    // config hands it over). THE GAME DECIDES WHEN (weather.js): `rate` is
    // zero for the whole of a run, so the part's own schedule never fires,
    // and every stroke is asked for. A stroke is one swell, never two
    // (`strokeChance` 0), and `minGapSeconds` is the part's own floor under
    // the governor's.
    lightning: {
        rate: [{ at: 0, value: 0 }],
        minGapSeconds: 0.5,
        strokeChance: 0,
        strokeGapSeconds: 0.4,
        secondStrokePower: 0.78,
        attackSeconds: 0.05,
        decaySeconds: 0.3,
        // Over the city, and so always behind the fog.
        azimuthDegrees: 34,
        boltAzimuthDegrees: 26,
        boltFrameMarginDegrees: 3.5,
        boltFrameMinFraction: 0.4,
        boltChance: [{ at: 0, value: 0.6 }],
        farMetres: 2400,
        nearMetres: 1100,
        approach: [{ at: 0, value: 0.5 }],
        approachSpread: 0.5,
        referenceMetres: 1100,
        skyGain: 1,
        lightIntensity: 1.6,
        lightColor: 0xcfe0ff,
        reduced: { gain: 0.26, strokeChance: 0, attackSeconds: 0.2, decaySeconds: 0.6 },
        bolt: {
            baseHeightMetres: 700,
            iterations: 6,
            jitterMetres: 52,
            jitterDecay: 0.52,
            branchFrom: 1,
            branchTo: 3,
            branchChance: 0.3,
            branchGenerations: 2,
            branchLength: 0.55,
            branchSpreadDegrees: 42,
            branchThin: 0.55,
            branchDim: 0.52,
            branchJitterDecay: 0.7,
            maxSegments: 512,
            widthRadians: 0.0045,
            intensity: 1.6,
            coreColor: 0xffffff,
            glowColor: 0x8fa2e8
        }
    },

    // ---- The gun --------------------------------------------------------------

    // The machine gun (gun.js). A round does `damage` before its zone's
    // multiplier, the belt is only ever refilled over the radio, and an
    // empty belt falls back to slow single shots so the gun is never silent.
    gun: {
        roundsPerSecond: 10,
        maxPerFrame: 3,
        damage: 10,
        belt: 250,
        reload: 2,
        reservePerSecond: 1.5,
        // Meters a second, and how far a round that meets nothing is
        // followed before it is forgotten.
        speed: 700,
        reach: 760,
        // A ROUND LOSES STRENGTH WITH DISTANCE: all of it out to `from`
        // meters, falling in a straight line to `floor` of it at `to` and
        // beyond. So a round into the fog counts (PRD 8.3), and is worth a
        // fraction. A walker's chest is thirty meters wide, an easy target
        // even at six hundred. Measured, with a perfect shot holding the
        // trigger on it from the moment its lights show: with this the
        // first walker falls at 344 meters, having emerged at 380, and
        // without it at 471, inside the fog, where nobody saw it arrive.
        // tests/titan-sim holds that a walker emerges before it can fall.
        falloff: { from: 380, to: 600, floor: 0.25 },
        // Where the muzzle is, in the camera's own frame.
        muzzle: { x: 0, y: -0.42, z: -2.1 },
        // The point the rounds converge on, straight down the sight.
        convergeAt: 600,
        color: 0x4f4b45
    },

    tracers: {
        pool: 28,
        speed: 700,
        length: 30,
        // A tracer's core is at least this wide in meters, and at least this
        // wide as an angle (radians), so it is still a mark and not a hair at
        // 400 meters. The halo and the round glow at the head are so many
        // times the core's width.
        width: 0.07,
        minAngle: 0.0012,
        halo: 4.5,
        dot: 6,
        reach: 640,
        core: 0xffd9a0,
        glow: 0xb3501c
    },

    // ---- The warship and the bombers (Steve, 2026-11-25) ---------------------

    // THE WARSHIP (navy.js, navyview.js): "a warship in the bay firing its
    // main guns". A cruiser lying broadside off the LEFT flank, 660 meters
    // out at 55 degrees, its starboard side to the seat and its bow toward
    // the city, riding the same swell as the freighter (sea.js shipAt).
    // NOT THE RIGHT FLANK: from the seat, a ship's whole height is a thin
    // band just under the horizon, and on the right the hangars, the fuel
    // farm and the airliners at the barricade fill that band (the preview,
    // 2026-11-25). It began 850 meters out, behind the freighter, and
    // TRADED PLACES WITH IT (Steve, 2026-11-25), the one that does
    // something being the one nearer. NOT ALL THE WAY IN: the freighter's
    // spot, 420 meters out, is under the top of the trench's sandbags
    // (stacked two high at its end, sixteen meters to the left of the
    // seat), and a warship there showed its funnels and bridge over them
    // and little else (the preview). From 650 meters its deck clears them
    // at every bearing it spans, and nearly all of its waterline. So it is
    // a third larger than it was. All of it and a margin is open water,
    // the freighter is beyond its stern, and only a titan at the very end
    // of the leftmost lane, at the line, stands in front of it
    // (tests/titan-navy). It is out of the frame at rest and in full view
    // turned to the left, as the line's flanks are. Its bow is built
    // toward -z, as the freighter's is.
    navy: {
        ship: {
            x: -544, z: -374, heading: 34.5 * DEG, length: 170, beam: 19, hull: 11, draft: 5, list: 0,
            color: 0x5d6266, deck: 0x4b5053, house: 0x6c7175, dark: 0x3c4043
        },
        // The three turrets, `along` meters from midships toward the bow,
        // `lift` above the deck (the second stands over the first). Each is
        // a housing `size` wide, tall and long, with `barrels` barrels
        // `barrel` long, `apart` apart, raised `elevation`. A turret turns
        // `turn` radians a second toward where the next salvo is aimed.
        // Each stands on a barbette that is part of the hull (navy.js
        // warshipParts), from `sink` meters under the hull's top to `into`
        // meters up inside the turret, however high the turret is raised.
        turrets: [{ along: 52, lift: 0 }, { along: 36, lift: 3.4 }, { along: -56, lift: 0 }],
        turret: { size: [9, 3.6, 11], barrels: 3, barrel: 15, bore: 0.8, apart: 2.2, elevation: 0.14, turn: 0.35, sink: 0.9, into: 0.2 },
        // A SALVO every `every[0]` to `every[1]` seconds while a titan is
        // out (line.js busy), the first `first` seconds in: the turrets
        // one after another, `ripple` apart, each firing all its barrels
        // at once. The barrels kick back `kick` meters and run out over
        // `settle`. A flash at each turret's muzzles (never under calmer
        // effects, and none within `gap` of the last), and smoke the wind
        // takes. The same every run.
        fire: {
            every: [13, 19], first: 6, ripple: 0.45, seed: 4421, kick: 1.6, settle: 1.9,
            flash: { size: 26, life: 0.24, swell: 0.2, color: 0xffd9a0, gap: 0.3 },
            smoke: { puffs: 7, speed: [10, 22], size: [6, 12], life: [4, 7], grow: 3.4, drag: 0.8, wind: 5, color: 0xb2ada4 }
        },
        // WHERE THE SHELLS COME DOWN: in the city where the titans come
        // from, `range` meters from the gun on a bearing between the two
        // of `bearing`, each turret's `spread` meters from the salvo's
        // mark, `flight` seconds after it fires: a bloom over the rooftops
        // (`height` up) and dust. Never near a lane's own ground, so it is
        // never taken for the visitor's air strike.
        shells: {
            flight: 4.8, range: [1300, 1800], bearing: [-24 * DEG, 12 * DEG], spread: 45, height: 30,
            blast: { size: 70, life: 1.4, swell: 0.12, rise: 8, color: 0xffb468 },
            dust: { puffs: 6, speed: [6, 14], size: [14, 26], life: [5, 8], grow: 2.6, drag: 0.7, wind: 6, color: 0x9d9284 }
        }
    },

    // ---- THE APEX'S ENTRANCE (TASKS T9d, PRD 14.2) ------------------------------
    //
    // The first Apex of a run, as it breaks ground, is the line's to answer,
    // and THE VISITOR KEEPS THE GUN THROUGHOUT: a moment in play, not a
    // cutscene. The radio says it (hud.js entranceText), the line's siren
    // wails from where it stands on the line (`siren`), the seat takes a
    // tremor of `tremor` as it breaks the ground and each moment of its climb
    // lands `heavier` times as hard, and every gun on the line is on it
    // while it climbs and for `hold` seconds after. The searchlights keep
    // their sweep (Steve, 2026-11-27: their lock on to it is gone, config
    // `searchlights`).
    entrance: { hold: 4, tremor: 0.4, heavier: 2, siren: [116, 14, -3] },

    // THE OTHER FIGHT (farfight.js, farfightview.js; Steve, 2026-11-25:
    // "another titan fighting another group of soldiers in the
    // background ... as long as it stays back in the city skyline area,
    // and never gets a health bar or turns fully toward the user"). A
    // titan of `kind` climbs out of the ground in one of the `arenas`,
    // fights for `fight` seconds and is brought down; it lies `lie` times
    // as long as one on the field before it has crumbled away, and `rest`
    // seconds later the next climbs out in the next arena. The first
    // begins `first` seconds into the setting's clock, which a new run
    // does not start again: the other fight goes on.
    //
    // THE ARENAS are open ground among the towers (a fallen tower's
    // stump, knee high to a titan, is all that stands there), well to one
    // side of where the lanes' titans walk, where the seat sees most of a
    // titan over the nearer towers. Its hips keep within `radius` meters
    // of the middle, and every tower over 25 meters is at least 35 more
    // beyond that, further than its arms reach (tests/titan-farfight). It
    // is a walker, two thirds of the size of one just released, among the
    // towers, and the visitor's gun cannot touch it.
    //
    // IT NEVER FACES THE SEAT: no heading within `away` of the way to it.
    // It turns `turn` radians a second, strides one or two steps at a time
    // (`steps`), and strikes at its soldiers one to `blows` times between
    // strides, standing `pause` seconds after each; once in each bout a
    // heavy hit puts it on a knee. It is hurt as it fights, from whole to
    // `last` of its health as it falls, which its seams and plates show.
    farfight: {
        kind: 'walker',
        // THE LEFT ONE FIRST (TASKS T9a): the opening watches the first bout's
        // titan climb out from over the left bay, where the transport every
        // run sends crosses in front of it.
        arenas: [{ x: -431, z: -1066, radius: 45 }, { x: 504, z: -1034, radius: 50 }],
        seed: 5531,
        first: 6,
        fight: [150, 230],
        rest: [25, 45],
        lie: 3,
        away: 75 * DEG,
        turn: 0.3,
        steps: 2,
        blows: 3,
        pause: [1.5, 4],
        blend: 1.2,
        last: 0.17,
        // THE GROUND IT BREAKS is the field's breach (breachview.js, the
        // same slabs, pit, dust and light), `ground` times the size a titan
        // of its height leaves on the field: a breach is made to be read
        // from the seat at 700 m, and this one is seen from 1,150 m, and in
        // the opening from 128 m up, where slabs the field's size were
        // specks at its feet. Its dust, `dust` times: at the ground's size
        // a billow swelled past a hundred meters and buried the titan.
        breach: { ground: 2.2, dust: 1.4 },
        // Its soldiers fire once `outAt` of its climb is done.
        outAt: 0.45,
        // `count` posts round the far side of the arena, `ring` meters
        // from its middle, kept `margin` inside the arc it may face. Each
        // fires in bursts, `duty` of a `period` of its own; a post a blow
        // lands on is quiet for `silence` seconds.
        posts: { count: 6, ring: [70, 150], margin: 10 * DEG, kinds: ['rifles', 'gun', 'rifles', 'rockets', 'rifles', 'gun'] },
        fire: { period: [3.5, 7], duty: 0.55 },
        silence: 18,
        // THE TRACERS: `dashes` streaks a firing post, `length` meters
        // long and `width` wide, climbing at `speed` from `muzzle` meters
        // up. A rifle post's rounds spark on it `sparks` times a second; a
        // gun post's burst opens with a flash and a hit; a rocket post's
        // with a rocket, `flight` seconds to its mark, smoking as it goes.
        tracers: { muzzle: 3, dashes: 3, length: 16, width: 2.6, speed: 520, color: 0xffc27a, alpha: 0.9 },
        sparks: 3,
        rockets: { flight: 1.3, puffs: 9, smoke: { size: [5, 8], life: [3, 5], grow: 2, drag: 0.8, wind: 4, color: 0xb9b2a6 } },
        bursts: {
            spark: { size: 8, life: 0.18, swell: 0.3, color: 0xffd08a },
            muzzle: { size: 12, life: 0.16, swell: 0.3, color: 0xffd9a0 },
            hit: { size: 26, life: 0.5, swell: 0.25, rise: 3, color: 0xffb468 },
            blow: { size: 44, life: 0.9, swell: 0.2, rise: 5, color: 0xffa860 }
        },
        // Where a blow lands, and where it falls: dust over the rooftops.
        dust: { puffs: 6, speed: [6, 14], size: [12, 22], life: [5, 8], grow: 2.6, drag: 0.7, wind: 6, color: 0x9d9284 },
        fallDust: { puffs: 10, speed: [8, 18], size: [18, 30], life: [6, 9], grow: 2.8, drag: 0.7, wind: 6, color: 0x9d9284 }
    },

    // THE BOMBERS (bombers.js, bomberview.js): "bombers fly high overhead
    // leaving contrails". A V of `count` heavy bombers now and then, from
    // behind the seat and to one side out over the field and away over the
    // city, `height` up: over the cloud deck (whose tops are under 860),
    // and every point of the way inside the lens's far plane. Far ahead
    // they are about 20 degrees up, inside a wide frame at rest, and
    // overhead they are over the visitor.
    bombers: {
        first: 35, every: [100, 150], seed: 6113,
        count: 3, height: 1000, climb: 40, speed: 125,
        // Where a flight comes from and goes to: `from` behind the seat
        // (z) and to one side (x, a range of distances from the middle),
        // `to` far ahead and to the other side.
        from: { x: [500, 1100], z: 1400 },
        to: { x: [100, 800], z: -2450 },
        // The V: each wingman `back` meters behind the one ahead and
        // `aside` to its side.
        formation: { back: 70, aside: 55 },
        // A heavy bomber, its nose toward +z: in parts as the landmarks
        // are (landmarks.js). Four engines on a long straight wing.
        plane: { span: 44, length: 30, body: 3.4, chord: 6, tail: 15, fin: 6, color: 0x3d3f40 },
        // ITS CONTRAILS: one behind each of its outer engines (`engines`
        // meters either side), forming `gap` meters behind it, drawn
        // every `step` seconds of the way, `width` meters wide when fresh
        // and when old, and gone after `life` seconds: fading in over
        // `form` and out over the last `fade` of their life. They drift
        // with the wind (`drift` meters a second at its strongest), and
        // are the sky's own color (backdrop.js skyTone: `mix` of the way
        // to the zenith's, and `shade` of that), so the storm greys them.
        //
        // SHORTER-LIVED SINCE STEVE'S QA (2026-11-25: they "look good at
        // first but persist a bit too long"). They lived 55 s, longer than
        // a flight takes to cross (about 31 s), so each hung in the sky for
        // well over a minute. Now 24 s, fading over the last half, and as
        // wide at any age as they were (they spread about 1.2 m a second),
        // so the first seconds look as they did.
        trail: {
            engines: 13, gap: 40, step: 1.2, width: [5, 34], life: 24, form: 2.5, fade: 0.5,
            alpha: 0.85, drift: 4, mix: 0.75, shade: 1.12
        }
    },

    // ---- THE BOMBERS' RAIDS ON THE FAR CITY (raids.js, raidview.js) -------------
    //
    // Steve, 2026-11-27: "Some occasional large mushroom clouds in the
    // distant background behind the city". Taken as CONVENTIONAL, and tied
    // to the bombers, which crossed the city and simply left: a real one
    // that near would flatten the airfield, and its white flash is the
    // large flash the comfort rules forbid. So each flight lays a STICK of
    // bombs across the far city, and every `depot.every`th (the `depot.on`th
    // of each so many) sets off a FUEL DEPOT at the end of its leader's run:
    // a fireball that swells (never flashes) and climbs into a mushroom of
    // black smoke, which hangs and drifts and thins away.
    //
    // THE STICK: each plane's `bombs`, `spacing` meters apart along the
    // ground under its way, the first where its way crosses `start` (z), each
    // landing `fall` seconds after the plane is over it, a bloom `lift`
    // meters over the ground there (over the rooftops) and a column of smoke
    // (`smoke`: `puffs` puffs, each climbing `rise` meters and swelling from
    // `size[0]` to `size[1]` over `life` seconds, thinning out over its last
    // `fade` of that). None under calmer effects is a bloom: they still
    // smoke and are heard.
    //
    // THE DEPOT: `after` seconds after the leader's last bomb, `beyond`
    // meters further along its way. Its cloud (`cloud`): the column shoots
    // up to `height` over `rise` seconds, a cap `cap` meters across at its
    // top (`ring` puffs round it, `crown` over it, `inner` inside), a stem of
    // `stem` puffs, a skirt of `skirt` puffs spreading over the ground; all
    // of it `strength` dark, holding for `hold` seconds and thinning to
    // nothing over `fade`, leaning downwind (`lean` meters a second at the
    // top in a full wind). Its fireball (`glow`): `size` across inside the
    // cap, swelling in over `swell` seconds and cooling away by `cool`, and
    // a fire at its foot (`fire`) that burns down over `burn`; half as
    // strong under calmer effects. `thin` is the share of puffs a phone
    // draws.
    raids: {
        seed: 7027,
        bombs: 6, spacing: 95, start: -1650, fall: 2.2, lift: 26,
        bloom: { size: 64, life: 1.5, swell: 0.16, rise: 10, color: 0xffb060 },
        smoke: { puffs: 3, rise: 120, size: [40, 110], life: 26, fade: 0.55, strength: 0.7, color: 0x262b30 },
        depot: { every: 3, on: 1, after: 1.8, beyond: 120 },
        cloud: {
            height: 540, rise: 13, cap: 300, ring: 14, crown: 5, inner: 6, stem: 10, skirt: 6,
            strength: 0.95, hold: 45, fade: 55, lean: 3.2, color: 0x20252a,
            glow: { size: 170, swell: 1.6, cool: 11, color: 0xff9440, fire: 90, burn: 34 },
            thin: 0.6
        }
    },

    // ---- PARATROOPERS OVER THE OTHER FIGHT (drops.js, dropview.js) ---------------
    //
    // Steve, 2026-11-27: "Paratroopers that parachute down into the city".
    // Dropped where they have a job: over the other fight (farfight.js), on
    // the far side of whichever arena has a bout on as they come down, to
    // reinforce the soldiers there. (Into the city at large they would land
    // among the titans, and at two kilometers a person is under a pixel.)
    //
    // A DROP: on the setting's clock, the first at `first`, then every
    // `every[0]` to `every[1]` seconds. `planes` transports, each `trail`
    // meters behind the one ahead and `aside` to one side, fly a straight
    // pass `across` meters long at `height`, at `speed`, across the line of
    // sight (the side they come from taken by turns), over a ZONE `zone.out`
    // meters beyond the arena's middle. Each puts out `jumpers`, `gap`
    // seconds apart give or take `late`, the middle of the stick where it
    // will land in the zone. A phone puts out `thin` of them (at least 3).
    //
    // FEWER, AND NO TWO ALIKE (Steve's QA, 2026-11-29: "There are too many
    // paratroopers", and "Their descents seem too uniform"): 9 a stick, 18
    // a drop, became 4 and 8, and each man draws his own from every range
    // here (drops.js traitsOf), so a stick spreads out top to bottom and
    // lands over twenty seconds or so instead of in one rigid line.
    //
    // A JUMPER: falls free for his `freefall` seconds, carried on by the
    // plane's speed and slowed by the air (`carry`, per second); his canopy
    // fills over his `open` seconds and brakes him to his `sink` (meters a
    // second, a heavier man faster), and he comes down drifting downwind
    // `drift` meters a second at full wind, gliding off the line at up to
    // `glide`, his canopy turning at up to `spin` radians a second, and
    // swinging under it as far as his `sway` (radians) at `swing` radians a
    // second round an ellipse `cone` as wide as it is long, still by the
    // last `settle` seconds. On the ground his canopy collapses over `land`
    // seconds and he is gone `linger` after.
    //
    // HOW FAR APART: a man's place in the stick is `gap` x `speed` meters
    // from the next (85), and `late`, `glide` and `aside` are kept small
    // enough that no two canopies, drawn at `scale`, ever pass through each
    // other (tests/titan-drops holds it over many drops).
    //
    // DRAWN LARGER THAN LIFE, `scale` times (2.2, then 2.5 at Steve's word
    // on 2026-11-29: "let's go ahead and make the paratroopers a little
    // larger than life"), as the helicopters are, or a canopy a kilometer
    // off is a speck; the man `jumper.big` times more again, as at the zone
    // even at full zoom he is only a dozen pixels tall. His CANOPY is
    // `radius` meters at its widest, `height` from skirt to crown (rounder
    // than the flattened half ball it was), its skirt `lift` meters over his
    // feet, in `gores` panels; each man's is his own `size` of it. His LINES
    // (`lines.count`) run from his hands to the skirt, drawn a pixel wide at
    // any distance, so man and canopy always read as one thing.
    drops: {
        first: 70, every: [150, 230], seed: 8831,
        planes: 2, trail: 140, aside: 45, across: 1500, height: 380, speed: 85,
        zone: { out: 70 },
        jumpers: 4, gap: 1.0, late: 0.15, thin: 0.75,
        freefall: [1.7, 2.8], carry: 1.2, open: [1.0, 1.8], sink: [4.6, 6.4],
        drift: 1.2, glide: 0.1, spin: 0.12,
        sway: [0.06, 0.18], swing: [0.8, 1.2], cone: [0.15, 0.6], settle: 3,
        land: 2.5, linger: 4,
        scale: 2.5,
        plane: { length: 30, span: 40, body: 4.4, chord: 4.6, tail: 15, fin: 7, scale: 1.3, color: 0x4f5446 },
        canopy: { radius: 3.9, height: 3.2, lift: 8.5, gores: 16, size: [0.95, 1.05], color: 0xd9d2bd },
        lines: { count: 8, color: 0x8f8a7a, opacity: 0.6 },
        jumper: { big: 1.2, color: 0x5f6648, boot: 0x2b2a27, face: 0xa8846a, hand: 0x3a3a32 }
    },

    // ---- TANKS ON THE FLANKS (armor.js, armorview.js) ------------------------------
    //
    // Claude's own, taken with the two above (Steve, 2026-11-27: "Yes please
    // build all three"): everything that fired on the titans was on the
    // berm or far off, so tanks roll up along the edges of the field and
    // fire on them from the middle distance, in the frame with them.
    //
    // WHERE: the airfield's edge is only 60 meters past the outermost lane
    // at any depth, so a tank cannot stand clear of a titan's arms. It
    // stands at least `clear` meters outside every lane's way (a titan's
    // feet land close to its way, so none is ever stepped on), on the land,
    // clear of the airliners, masts, trucks, fuel tanks, the tower and the
    // hangars; and from the seat it is always under the horizon, where no
    // titan's knee ever is, so it never covers one. Each rolls a short
    // straight way `from` -> `to` along a stretch of the edge that is clear
    // (round three hundred meters out the parked airliners fill it), at no
    // more than `speed`, starting `delay` seconds after the setting's clock
    // reaches `start` (after the opening), and stays: it keeps the setting's
    // clock, so a new run does not send it back.
    //
    // FIRING: on the run's clock, each at a pace of its own within `every`
    // (line.js firePlan), only while a titan is out and within `reach` of
    // it and its gun is on it (within `settle` radians). Its turret turns to
    // the titan nearest it (one the line is told to watch first) at `turn`
    // radians a second, its gun elevated to its chest within `elevation`. A
    // shot: a muzzle flash (`flash`, never within `flash.gap` of another,
    // none under calmer effects), a shell's tracer (`tracer`), a spark where
    // it strikes (`hit`) and dust kicked up at the muzzle (`dust`); the gun
    // kicks back `kick` meters and runs out over `settle`, the hull rocks
    // back `rock` radians. IT DECIDES NOTHING: no titan is hurt by one.
    //
    // DRAWN `scale` times life, as the helicopters are: a tank is seven
    // meters long and three hundred off.
    armor: {
        tanks: [
            { from: [-166, -150], to: [-192, -222], delay: 6 },
            { from: [162, -165], to: [200, -226], delay: 10 },
            { from: [-262, -350], to: [-290, -425], delay: 2 },
            { from: [262, -350], to: [290, -425], delay: 13 }
        ],
        start: 21, speed: 5, clear: 30, reach: 900,
        turn: 0.45, elevation: [0, 0.42],
        every: [3.6, 6.4], seed: 9411, settle: 0.04,
        gun: { kick: 0.8, settle: 1.2 }, rock: 0.035,
        hull: [3.6, 1.2, 7], track: [0.95, 1.15, 7.6], turret: [2.7, 0.95, 3.4], barrel: [0.28, 5.4],
        scale: 1.3, color: 0x55593f, dark: 0x34372a,
        flash: { size: 11, life: 0.12, swell: 0.1, color: 0xffd9a0, gap: 0.25 },
        hit: { size: 12, life: 0.35, swell: 0.1, color: 0xffb468 },
        dust: { size: 16, life: 1.3, swell: 0.2, rise: 2, color: 0x8a7b62 },
        tracer: { pool: 8, speed: 900, length: 30, width: 0.12, minAngle: 0.0012, halo: 3, dot: 3, reach: 900, core: 0xffe2a8, glow: 0x7a4a1a }
    },

    // ---- The rules (TASKS T1) -------------------------------------------------

    // One step of the rules is a sixtieth of a second, whatever the screen
    // does (sim.js). A long frame earns several, to `maxSteps`, and past
    // that the backlog is thrown away.
    sim: { hz: 60, maxSteps: 5 },

    emplacement: { health: 100 },

    // What a round is worth by where it lands (PRD 8.5). Every bone is one
    // zone (zones.js), and the knee is a block of its own around the joint
    // (`titans.frame.knee`).
    zones: {
        head: 3.0,
        neck: 2.5,
        knee: 2.0,
        chest: 1.5,
        body: 1.0
    },

    // Enough damage to one knee drops a titan onto it. `need` is that
    // damage, after the multiplier, and each later stagger of the same
    // titan needs `grow` times as much. It goes down over `fall` seconds,
    // stays `down` in all, and takes `rise` to get up.
    stagger: { need: 600, grow: 1.5, fall: 0.7, down: 5, rise: 1.3 },

    // A BLAST ROCKS A TITAN (titans.js `reelOf`; Steve's QA, 2026-11-25: "It
    // would be cool to see some flashier damage when a rocket strikes a
    // titan"). A rocket, a jet or truck going up, or an air strike leans
    // its chest back by `lean` radians and over, away from the blast, by
    // `tip`, over `up` seconds, and it comes back upright over `back`. The
    // head goes `head` as far again. `full` damage is the whole of it, and
    // a blast worth under `least` of that (the edge of one) does not rock
    // it at all. A second blast while it is still rocking starts from where
    // the first has it, never from upright, so nothing jumps.
    //
    // IT IS IN THE RULES, NOT ONLY THE VIEW. The pose is what a round is
    // scored against, and a titan drawn leaning while its boxes stood
    // upright would have its head drawn a few meters from where it is hit.
    // THE SIDEWAYS TIP IS THE LARGER: leaning back is leaning away down the
    // line of sight, which from the seat hardly moves anything. Small, and
    // quick, as a blow to something that size is: the top of a walker's head
    // moves about four and a half meters, which from three hundred is about
    // ten pixels on a desktop, and its feet not at all.
    reel: { up: 0.18, back: 1.1, lean: 0.035, tip: 0.075, head: 0.6, full: 450, least: 0.25 },

    // A titan at the line strikes once every `every` seconds: it waits,
    // winds up for `windup` (the telegraph), swings for `swing`, and the
    // blow lands as the swing ends. `recover` brings it upright again. The
    // swing is not quick: fists that come ninety meters down in a third of
    // a second are moving faster than sound, and it reads as a glitch.
    strike: { every: 5, windup: 1.8, swing: 0.7, recover: 0.9 },

    // A dead titan takes `seconds` to come down (for a walker, and longer
    // for a taller one, by the square root of its height) and lies for
    // `lie` more before the rules forget it.
    fall: { seconds: 2.6, lie: 3.4 },

    // A TITAN CLIMBS OUT OF THE GROUND where its lane begins, and only then
    // walks (titans.js, gait.js risePlacement). It takes `seconds` for a
    // walker and longer for a taller one, by the square root of its height,
    // so an apex takes half as long again. THAT IS NOT SHORT, AND CANNOT
    // BE: a thing a hundred meters tall that stood up in two seconds would
    // be moving faster than it could fall, and would read as a toy (the
    // same arithmetic as `strike.swing`).
    //
    // IT IS IN THE FIGHT FROM THE MOMENT IT BREAKS THE GROUND. What is
    // above the surface can be hit, at a round's strength for that
    // distance, and what is under it cannot, since a round meets the
    // ground first. A knee that takes damage while it climbs does not
    // fold: there is nothing to fall onto yet. Killed in the pit, it sinks
    // back into it (`sink` seconds, for a walker).
    //
    // `moments` are the shares of the climb at which the ground is broken
    // again (motes.js breachOf draws each): the fists come through, each
    // hand comes down, the body heaves up, and it steps out.
    rise: {
        seconds: 7.5,
        sink: 2.4,
        moments: [
            { at: 0.02, kind: 'crack' },
            { at: 0.44, kind: 'slam' },
            { at: 0.52, kind: 'slam' },
            { at: 0.6, kind: 'heave' },
            { at: 0.9, kind: 'step' }
        ]
    },

    // A TITAN THROWS RUBBLE AT THE LINE AS IT COMES (rubble.js, titans.js).
    // It is the visitor's to shoot out of the air. Nothing here hurts the
    // emplacement unless a boulder is let land.
    //
    // `throws` is the distance from the gun at which each kind winds up:
    // ONE THROW A TITAN, from far out. (The first cut had the larger kinds
    // throw again from three hundred meters. Measured with the scripted
    // players: a boulder with three seconds of flight, thrown while its
    // titan is nearly at the line, took the skilled player's wins on Hard
    // from two in three to one in twenty. From far out there is time to
    // deal with it.) A difficulty may cut the list shorter still
    // (`difficulty.*.throws`), and none does.
    //
    // It winds up for `windup` seconds with the boulder growing out of its
    // fist, brings the arm over in `fling`, and the arm is back at its
    // side `follow` later. (A whole second to bring the arm over: the fist
    // is on the end of forty-four meters of arm, and any quicker it would
    // be moving faster than the fists of a strike, which are the fastest
    // thing a titan does.) A KNEE FOLDED DURING THE WIND-UP STOPS THE
    // THROW, and it winds up again when it is back on its feet.
    //
    // A boulder flies at `speed` meters a second over the ground, on an arc
    // `peak` of its distance high, so one thrown from four hundred and
    // seventy meters is seven seconds in the air. It is `size` of its
    // thrower's height across (nine meters, from a walker), takes `health`
    // of damage to break (two rounds for a walker's, four for an apex's),
    // and is scored as a ball `forgive` times its width. One that lands
    // costs the emplacement `damage` for its thrower's kind, times the
    // difficulty's own: forty on Medium if every one were let land, so
    // they cannot be ignored, and a visitor who shoots most of them down
    // loses a few points to the rest.
    //
    // WHAT IT COST THE BALANCE, AND WHAT WAS GIVEN BACK. Shooting them
    // down takes time off the titans. With the climb and the rubble in,
    // and nothing else changed, the competent player's wins on Medium fell
    // from about 55 percent to about 42, and the skilled player's on Hard
    // from about 74 to under 20. So titans have 3 percent less health on
    // Medium and 6 points less on Hard (`difficulty`), which puts the two
    // back at about 58 and 71 (forty runs on each of three seeds).
    //
    // IT LANDS ON THE BERM'S FACE, NEVER AT THE EYE: `land` is that spot,
    // under the lip, between the two distances to one side of the gun and
    // then the other.
    //
    // ON MEDIUM A THROW IS A VOLLEY (Steve's QA, 2026-11-25:
    // "Medium difficulty seems too easy... had the titans throw multiple
    // stones"). `difficulty.*.volley` is how many leave the hand at once.
    // NOT A SECOND THROW: one thrown again from three hundred meters took the
    // skilled player's wins on Hard from two in three to one in twenty (see
    // above), so the extra stone comes from the same far-out throw, with as
    // long to deal with it. Each stone of a volley is `volley.size` the size
    // and `volley.health` the strength of one thrown alone (a walker's still
    // takes two rounds), and costs as much if it lands, so a volley is twice
    // the work and twice the threat. They part in the air: each after the
    // first flies `slower` and arcs `higher`, and lands on the gun's other
    // side, so a pair arrives about a second apart. NOT MEASURED with the
    // scripted players, on Steve's word: his play sets the balance.
    rubble: {
        throws: { walker: [470], strider: [500], brute: [480], apex: [540] },
        windup: 1.8, fling: 1.0, follow: 1.0,
        speed: 62, peak: 0.16,
        size: 0.09, health: 20, forgive: 1.2,
        damage: { walker: 4, strider: 4, brute: 6, apex: 8 },
        land: { y: 6.5, z: -17, aside: [7, 13] },
        volley: { size: 0.8, health: 0.8, slower: 0.12, higher: 0.5 },
        // The throwing arm (gait.js throwPose): drawn back and up, then
        // brought over and down. Angles as everywhere: negative swings an
        // arm forward and up.
        arm: { back: -2.85, bent: -0.7, out: 0.3, over: -1.45, straight: -0.1 }
    },

    // THE THINGS ON THE FIELD THAT GO UP WHEN SHOT (hazards.js; Steve's QA,
    // 2026-11-25: "If the user shoots unexploded jets/fuel trucks a few
    // times, they should explode and cause damage to any nearby titans").
    // The airliners of the barricade and the fuel trucks out on the field
    // the gun can turn to: not the three parked on the berm beside the gun,
    // nor the one on the apron past the gun's traverse.
    //
    // To a round each is a few boxes a little larger than what is drawn:
    // `forgive` times each half, and never under `least` meters. `health` is
    // what it takes to go up: eight rounds for an airliner and five for a
    // truck, and one rocket for either. A truck is hit by a rocket, an air
    // strike or another's blast as a titan is: by what reaches it.
    //
    // ITS BLAST is as a rocket's: all of `damage` at its middle, less with
    // distance, nothing past `radius`, measured to the nearest part of each
    // titan. It is on the ground, so what it reaches first is a leg, and
    // what reaches a leg is a knee hit (`stagger.need` is 600): an airliner
    // that goes up with a titan's leg within about twenty-five meters of it
    // drops it onto that knee, and a truck within about thirteen. THE
    // REACH IS WIDE ON PURPOSE: a titan walking straight at an airliner
    // treads it flat a few seconds after the first of it is in reach, so
    // the visitor needs that much time to see the moment. A run
    // has seven airliners and seven trucks, and most are trodden flat
    // before they are used, so they are a bonus and not a weapon.
    //
    // ONE THAT GOES UP SETS ITS NEIGHBORS BURNING (Steve's QA, 2026-11-25:
    // one jet shot set off the whole row). Every other within `spread` of
    // its middle catches fire and is left with `scorch`: one round from
    // going up. The barricade's airliners stand seventy-two meters apart,
    // so one scorches the next, and the visitor sets each off when a titan
    // is beside it. An air strike still sets off what it reaches, by
    // FUSES THAT TAKE TURNS (hazards.js): `fuse` seconds apart, never three
    // in one second (PRD 16.1). NOT MEASURED with the scripted players, on
    // Steve's word.
    //
    // AN AIR STRIKE SETS OFF what it reaches, one after another, starting
    // `afterStrike` seconds after it lands, once its own blasts are done.
    //
    // A FUEL TANK holds more than a truck, and goes up harder and wider:
    // twelve rounds, or one rocket, and a titan's leg within
    // about twenty-five meters of it goes down onto its knee.
    hazards: {
        forgive: 1.15, least: 0.9,
        fuse: 0.45, afterStrike: 0.9, scorch: 10,
        airliner: { health: 80, radius: 60, damage: 1100, spread: 80 },
        truck: { health: 50, radius: 40, damage: 900, spread: 45 },
        tank: { health: 120, radius: 55, damage: 1400, spread: 50 }
    },

    // ---- FRIENDLY FIRE (friends.js, friendview.js) ---------------------------
    //
    // Steve, 2026-11-27: "It would be cool if the user could shoot down the
    // helicopters and do damage to things like the warship, ferris wheel,
    // control tower ... Even though it represents friendly fire it would
    // make the scene seem more realistic and interactive." He took the
    // recommendation that EVERYTHING REACTS AND NOTHING DIES: what is in
    // reach of the gun (65 degrees either way, 760 meters for a round and
    // 800 for a rocket) takes the visitor's fire, and none of it is ever
    // brought down. The freighter is not in reach (900 meters, 68 degrees).
    //
    // WHAT A ROUND MEETS (the rules' shapes, near enough what is drawn: the
    // view finds the exact surface for its marks). The wheel: its ring of
    // rims and gondolas, `band` meters either side of its radius, its hub
    // (`hub` meters round) and its four legs (`leg`). The tower: its shaft
    // (`shaft` meters round) and its glass cab (`cab`). The warship: its
    // parts and turrets, `pad` meters larger every way (it rides the swell
    // a meter or two the rules do not follow). A helicopter: a ball
    // `radius` meters round its middle.
    //
    // WEAR: each takes `tough` of damage (a round is `gun.damage`, a
    // rocket `weapons.rockets.damage`) to be as worn as it gets. A fire
    // starts where it was hit as its wear passes each of `stages` (and
    // wherever a rocket lands on it), up to `fires` on each. Nothing of it
    // ever falls.
    //
    // THE RADIO SAYS SO, once in `tell` seconds for each kind of thing.
    friendly: {
        wheel: { tough: 2600, band: 2.6, hub: 3.2, leg: 1.6 },
        tower: { tough: 2600, shaft: 6.2, cab: 9.6 },
        warship: { tough: 6000, pad: 0.8 },
        heli: { radius: 4.6 },
        // A tank on the flanks (armor.js): its boxes `pad` larger.
        tank: { tough: 1600, pad: 0.4 },
        stages: [0.25, 0.6],
        fires: 3,
        tell: 10
    },

    // FRIENDLY FIRE AS IT IS SEEN (friendview.js). None of this decides
    // anything. Every round that strikes leaves a SCORCH (a dark mark laid
    // on the very surface it struck: the view casts the round's own line
    // at what is drawn), `round` meters across, a rocket's `rocket`, up to
    // `pool` of them, the oldest going first, each taking `take` of the
    // light at its heart, laid `lift` off the surface. A FIRE burns where the rules
    // say one starts, flames and smoke as a burning jet's (hazardView's
    // look), for as long as the run lasts. THE WHEEL'S LAMPS go dark within
    // `lamps.reach` meters of a strike on its ring. THE TOWER'S GLASS
    // falls when its cab is struck (`glass`, motes). A HELICOPTER that is
    // struck breaks off (config `line.helis.evade`) and puts out FLARES
    // (`motes.flares`).
    friendView: {
        scorch: { pool: 160, round: 1.4, rocket: 6.5, take: 0.7, lift: 0.12 },
        fire: { flicker: 0.16, smoke: 0.55, spread: 3 },
        lamps: { reach: 7 },
        glass: { pieces: 7, push: [3, 9], lift: [1, 5], size: [0.5, 1.1], life: 5, color: 0x9fb4bf }
    },

    // A HAZARD AS IT IS SEEN (hazardview.js). None of this decides anything.
    //
    // ONCE HIT, IT BURNS until it goes up: a flame that flickers (`flame`,
    // one every `burning.flicker` seconds) and a thin smoke (`smoke`, one
    // every `burning.smoke`), so a visitor sees which are live. GONE UP, it
    // is a fireball (`fireball`, an airliner's `big` times a truck's), a
    // flash at its heart (`core`, none under calmer effects), a pall of
    // dark smoke (`pall`), wreckage thrown up (motes.js, `motes.explosion`),
    // (a blast the flash governor refused is a swell instead, `...Swell`,
    // and has no flash at its heart),
    // and then the wreck burns for `wreck.seconds`, its fire dying down
    // over the last `wreck.fade` of that. A phone shows about half
    // (`mobile`): every interval is that much longer.
    //
    // Flames are scattered along the thing's length (`spread`, a share of
    // it), each from a hash of the hazard and its count, so the same run
    // burns the same way.
    hazardView: {
        burning: { flicker: 0.14, smoke: 0.5 },
        wreck: { seconds: 40, fade: 0.5, flicker: 0.12, smoke: 0.32 },
        big: 1.6, spread: 0.7, mobile: 0.5,
        glow: {
            pool: 64,
            fireball: { size: 70, life: 1.7, swell: 0.1, rise: 10, color: 0xffa050 },
            fireballBig: { size: 112, life: 2.0, swell: 0.1, rise: 12, color: 0xffa050 },
            // Refused by the flash governor: a swell, with no flash at its heart.
            fireballSwell: { size: 70, life: 1.7, swell: 0.45, rise: 10, color: 0xffa050 },
            fireballBigSwell: { size: 112, life: 2.0, swell: 0.45, rise: 12, color: 0xffa050 },
            core: { size: 36, life: 0.4, swell: 0.2, rise: 3, color: 0xfff0c8 },
            flame: { size: 7, life: 0.4, swell: 0.3, rise: 6, color: 0xff7a30 },
            flameBig: { size: 13, life: 0.5, swell: 0.3, rise: 8, color: 0xff7a30 }
        },
        dark: {
            pool: 220,
            pall: { size: 90, life: 7, swell: 0.15, rise: 9, color: 0x3a4250 },
            pallBig: { size: 140, life: 8, swell: 0.15, rise: 11, color: 0x3a4250 },
            smoke: { size: 14, life: 4.5, swell: 0.12, rise: 7, color: 0x4a525c },
            smokeBig: { size: 26, life: 6, swell: 0.12, rise: 9, color: 0x4a525c }
        }
    },

    // A BOULDER AS IT IS SEEN (rubbleview.js). It burns, so it can be found
    // against the city: its stone gives a little light of its own
    // (`ember`), and a light the color of a titan's seams hangs on it,
    // `glow.size` times its width and never under `glow.minAngle` radians
    // across. It tumbles `spin` radians a second, and lays a puff of dust
    // every `trail.every` meters it has flown. `pool` is how many can be
    // drawn at once, in the air and in fists together: Chaos's eight titans
    // out at once, each with one in its fist and one in the air, is
    // sixteen, and Medium's three with volleys of two is nine.
    rubbleView: {
        pool: 16, spin: 2.3, color: 0x6a5a52, ember: 0x4a1c06,
        glow: { size: 2.3, minAngle: 0.014, color: 0xff8a3c, strength: 0.6 },
        trail: { every: 16, size: 0.9, life: 2.4, color: 0x6c5a4c },
        lump: { seed: 211, inset: 0.24, rough: 0.07, shade: 0.3 }
    },

    // WHAT A CLIMB LEAVES (breach.js, breachview.js): slabs of ground
    // heaved up round a scorched pit, which stay for the rest of the run.
    // Every length is a share of the titan's height. `count` slabs stand
    // between the two `ring` distances from where it came up, each between
    // the two `size`s wide and `tall` times that high, leaning outward by
    // between the two `tilt`s, and none within `gap` radians of the way
    // it walks out. Each is pushed up at a moment of its own between `from`
    // and `by` of the climb, over `push` of it. `most` is how many titans a
    // run can send (Chaos sends twenty-seven).
    breach: {
        most: 27,
        // THE LIGHT THAT COMES UP OUT OF THE GROUND WITH IT: the color of
        // its seams, swelling in and rising, as its fists come through and
        // again as it heaves itself up. A pool of its own (effects.js
        // createBursts), so it never takes a spark from the gun. Sized for
        // a titan a hundred meters tall. Not under calmer effects.
        glow: { pool: 6, light: { size: 95, life: 2.6, swell: 0.25, rise: 9, color: 0x9a4a1c } },
        // How far over a hill's ground a pit on it lies, meters (the other
        // fight's, breachview.js): clear of the coarse mesh the hill is.
        hill: 0.3,
        mound: {
            count: 11, ring: [0.2, 0.33], size: [0.07, 0.15], tall: [0.5, 1.0], tilt: [0.25, 0.8], gap: 0.6,
            from: 0.02, by: 0.62, push: 0.14, pit: 0.2,
            seed: 733, lump: { inset: 0.22, rough: 0.05, shade: 0.28 },
            paved: 0x5f5a54, earth: 0x8a7352, scorch: 0x2c231d
        }
    },

    // The weapons an icon gives (PRD 11.3). Each replaces the machine gun
    // until its own shots are spent.
    // THE ONE PICKUP WEAPON IS THE ROCKET LAUNCHER (Steve's QA, 2026-11-25:
    // "the rocket launcher is the most fun weapon... What if we replaced the
    // lance and flack options with more rocket launcher options?"). The
    // flak cannon and the lance are gone from the game, rules, view and
    // sound alike, and every icon on every list is rockets.
    //
    // Real objects in the air, slow enough to have to be led. A load is
    // `shots`, and AN ICON TAKEN WITH ROCKETS STILL IN HAND ADDS A LOAD to
    // what is left, up to `most` (gun.js giveWeapon). Until the icons came
    // twice as often, taking one set the count back to a load, so a visitor
    // who took the next icon early threw away what they had not fired.
    weapons: {
        rockets: { shots: 8, most: 16, perSecond: 1.2, speed: 140, damage: 450, blast: 25, reach: 800 }
    },

    // The radio (PRD 10). How many calls and how soon each returns is the
    // difficulty's.
    radio: {
        repair: { amount: 35, seconds: 5 },
        air: {
            delay: 10,
            full: 70,
            reach: 110,
            damage: 1500,
            // The marker is never nearer the gun than this, or further.
            nearest: 120,
            farthest: 650
        }
    },

    // ---- The radio as it is seen (TASKS T3) -----------------------------------

    // THE AIR STRIKE'S OWN SEQUENCE (airstrike.js, PRD 10.4.4). None of this
    // decides anything: the rules hurt what is inside the radius on the step
    // the strike lands, and these numbers are only what that looks like.
    //
    // THE MARKER IS BUILT TO BE SEEN FROM A LOW SEAT. The eye is thirteen
    // meters up, so a ring lying on the plain three hundred meters out is a
    // line a pixel or two thick. What reads at that angle stands up: a flare
    // that never dims below `floor` however deep in the fog it is (it is the
    // visitor's own mark, so it gives nothing away), never smaller than
    // `minAngle` radians across, with a column of red smoke climbing off it.
    //
    // THE AIRCRAFT CROSS THE VIEW, THEY DO NOT FLY DOWN IT. A line of blasts
    // laid along the line of sight is seen end on, as one blast that goes
    // off five times. So the aircraft come over the line from behind and to
    // one side and cross the marker `crossing` radians off the line from the
    // gun, toward the middle of the plain, and their blasts walk across the
    // frame. They fly `height` meters up, over every titan's head (the apex
    // is two hundred), which also means they pass no titan through the
    // chest.
    //
    // THE BLASTS ARE NEVER MORE THAN THREE IN ANY SECOND (PRD 16.1). Five of
    // them walk along the aircraft's path `every` seconds apart, the middle
    // one on the marker on the step the strike lands, and each swells in and
    // fades instead of switching on. tests/titan-airstrike counts them.
    airstrike: {
        ring: { width: 6, color: 0xff5a2a },
        flare: { height: 6, size: 12, minAngle: 0.022, floor: 0.4, color: 0xff7a48 },
        smoke: { every: 0.3 },
        // Two aircraft, the second `trail` meters behind the first and
        // `apart` to its side. The leader is over the marker `early`
        // seconds before the strike lands, since what it dropped is still
        // falling. Each is drawn for `span` meters either side of the
        // marker, which begins and ends deep enough in the fog that neither
        // end is seen.
        aircraft: {
            count: 2, speed: 200, height: 230, crossing: 50 * DEG, early: 1,
            apart: 44, trail: 50, span: 760,
            color: 0x3a3835,
            // Each part is a box: its size, and where its middle is, with
            // the nose toward +Z.
            parts: [
                { name: 'fuselage', size: [3, 3, 22], at: [0, 0, 0] },
                { name: 'wing', size: [19, 0.8, 5.5], at: [0, 0.2, -1.5] },
                { name: 'tailplane', size: [8, 0.6, 3], at: [0, 0.4, -9.5] },
                { name: 'fin', size: [0.8, 4.6, 4], at: [0, 3.2, -9] }
            ]
        },
        // `spacing` meters and `every` seconds from one blast to the next.
        // Five at thirty-five meters reach from one edge of the strike's
        // full effect to the other.
        //
        // BIGGER (Steve's QA, 2026-11-25: "a little bigger and more
        // noticeable"). Each blast's fire is centered higher (`height`, 14
        // -> 20) since it is wider; a fireball climbs off it `fireAfter`
        // seconds on, from `fireHeight`; dust stands up after `dustAfter`
        // from `dustHeight`; and a column of smoke after `columnAfter` from
        // `columnHeight`. As each goes off the page throws its wreckage and
        // a ring of dust (config `motes.strike`) and jolts the seat by
        // `jolt` of a strike's whole jolt (`shake.strike`). WHAT IS HURT IS
        // UNCHANGED (`radio.air`): only what it looks like grew.
        blasts: {
            count: 5, spacing: 35, every: 0.34, height: 20,
            fireAfter: 0.15, fireHeight: 30, dustAfter: 0.25, dustHeight: 30, columnAfter: 0.6, columnHeight: 48,
            jolt: 0.5
        },
        // THE STRIKE'S OWN TWO POOLS of soft squares (effects.js
        // createBursts), so a strike never borrows a spark from the gun.
        // `rise` is meters a second upward, and `swell` the share of its
        // life a burst takes to come up to full strength.
        //
        // What glows is ADDED to the frame, as the gun's sparks are.
        //
        // Each blast's fire 64 -> 100 meters and its heart 30 -> 48, both
        // longer lived, and a `fire` of its own that climbs off it and
        // swells in over a third of its life, so it is never a flash. (Not
        // wider: at 110 the five ran together into one wall of fire from
        // the nearest a marker can be, and the line no longer read as a
        // line, tests/titan-airstrike.)
        glow: {
            pool: 20,
            blast: { size: 100, life: 2.0, swell: 0.12, rise: 8, color: 0xffb468 },
            core: { size: 48, life: 0.8, swell: 0.25, rise: 5, color: 0xfff0c8 },
            fire: { size: 72, life: 3.0, swell: 0.32, rise: 16, color: 0xff8a3c }
        },
        // SMOKE AND DUST ARE TAKEN AWAY FROM THE FRAME, NOT ADDED TO IT. The
        // fog here is pale amber, and light added to a pale ground is a
        // faint paler patch: a marker nobody finds. So these darken what is
        // behind them, and a `color` here is NOT the color seen. It is the
        // share of red, green and blue a puff REMOVES at its thickest. The
        // smoke takes most of the green and blue and leaves signal red. The
        // dust takes a little of everything, and more of the blue.
        //
        // The dust 92 -> 140 meters and longer standing, and a `column` of
        // smoke that climbs after each blast, darker and quicker to rise.
        dark: {
            pool: 48,
            smoke: { size: 17, life: 5, swell: 0.1, rise: 14, color: 0x38a8c0 },
            dust: { size: 140, life: 8.5, swell: 0.2, rise: 5, color: 0x3c4c66 },
            column: { size: 80, life: 10, swell: 0.25, rise: 15, color: 0x3a4658 }
        }
    },

    // THE REPAIR AS IT IS SEEN (effects.js createWelder, PRD 10.3.1): small
    // sparks of welding along the top of the parapet, within `half` meters
    // of the gun and `above` the wall, for as long as the repair runs. FEWER
    // THAN THREE A SECOND, and small, on purpose: they are two and a half
    // meters from the eye, where anything larger or quicker would be a
    // flicker across the bottom of the frame (PRD 16.1).
    repairView: { perSecond: 2.5, half: 1.6, above: 0.12 },

    // THE RELOAD AS IT IS SEEN (gunview.js reloadPose, PRD 10.2.1). The gun
    // tips forward on its mount by `dip` radians and leans by `roll`, the
    // ammunition can on its left side drops `drop` meters out of the frame
    // and a full one comes up in its place, and the gun is level again as
    // the reload ends.
    //
    // THE CAN IS SMALL, AND HARD AGAINST THE BARREL (Steve's captures,
    // 2026-11-24). At its first size, a hand's width clear of the gun, it
    // was the largest dark thing in the lower frame and sat over a knee of
    // any titan at the line, which is a weak point the visitor is told to
    // aim for. It is about half that now in each direction and touches the
    // barrel's side, and tests/titan-drawn holds that most of each knee of
    // a titan at the line is clear of it, for every kind on every screen.
    //
    // THE GUN IS ALIVE WHEN IT FIRES. Each round kicks it back `recoil.kick`
    // meters and it is home again in `recoil.settle` seconds. A spent
    // `casing` is thrown out of its right side, from `at` (placed from the
    // muzzle, as the can is), at about `velocity` meters a second in the
    // camera's own frame, each a little its own way (`spread`), tumbling,
    // and is gone in `life` seconds. And when the trigger is let go after
    // `smoke.after` seconds of fire, a few thin wisps rise from the muzzle.
    // SMALL, LOW AND TO THE RIGHT, on purpose: the reticle and whatever it
    // is on are never behind any of it. None of it under calmer effects.
    gunView: {
        can: { size: [0.08, 0.07, 0.16], at: [-0.09, -0.06, 0.7], color: 0x4d5238 },
        feed: { size: [0.06, 0.02, 0.06], at: [-0.06, -0.015, 0.7], color: 0xb08a3c },
        reload: { dip: 0.2, roll: 0.14, drop: 0.6 },
        recoil: { kick: 0.032, settle: 0.075 },
        casing: {
            pool: 14, size: [0.026, 0.026, 0.08], color: 0xb08a3c, at: [0.09, -0.01, 0.78],
            velocity: [1.5, 1.25, 0.3], spread: 0.35, life: 0.75, spin: 16
        },
        smoke: { after: 2.2, wisps: 4, size: [0.1, 0.18], rise: [0.5, 1.1], life: [1.0, 1.5], color: 0xb8b2a8 }
    },

    difficulty: {
        // (Medium's titans had all of their health and Hard's a tenth more,
        // until they began to throw rubble: see `rubble` for what that cost
        // and why these two were eased.)
        // `volley` is how many stones a titan's one throw lets go of
        // (`rubble`): two on Medium since Steve's QA of 2026-11-25 ("Medium
        // difficulty seems too easy"). NOT ON HARD, which he did not find
        // easy: its fourteen titans, each stone a quarter dearer, already
        // put as much rubble at the line (78 points if every stone landed)
        // as Medium's volleys do (80). With two there as well, the skilled
        // scripted player's wins on Hard went from seven in ten to two.
        // (With the longer lists of the same day, 110 on Hard and 124 on
        // Medium: more than the line, if none were shot down and no repair
        // was called.)
        //
        // FASTER ON MEDIUM AND HARD (Steve's QA, 2026-11-25: "make the titans
        // walk faster"), Medium 1 -> 1.1 and Hard 1.15 -> 1.25, and Easy as
        // it was. Modest on purpose: `titanSpeed` brings each step sooner
        // (titans.js), it does not lengthen the stride, and the slow
        // four-second step is much of why a walker reads as a hundred
        // meters tall. A walker down the middle took seventy-eight seconds
        // from where it climbs out to the line, and now takes seventy-one on
        // Medium and sixty-two on Hard.
        easy: { titanHealth: 0.8, titanSpeed: 0.85, limit: 2, titanDamage: 0.75, calls: 3, callSeconds: 30, volley: 1 },
        medium: { titanHealth: 0.97, titanSpeed: 1.1, limit: 3, titanDamage: 1, calls: 3, callSeconds: 45, volley: 2 },
        hard: { titanHealth: 1.04, titanSpeed: 1.25, limit: 4, titanDamage: 1.25, calls: 2, callSeconds: 42, volley: 1 },
        // CHAOS (Steve's QA, 2026-11-25: "3x the number of titans but the
        // user gets the rocket launcher with unlimited ammo"). Three times
        // Medium's nine, five out at once (one a lane, the most the lanes
        // hold), and rockets in hand from the start that never run out
        // (`home`, gun.js). A rocket is a blast and is worth no zone, so a
        // titan here has three fifths of its health: a walker is five
        // rockets that land, a brute nine, the apex thirteen. One stone a
        // throw, since five titans throw at once. The ammunition call has
        // nothing to bring (radio.js `unlimited`). NOT MEASURED with the
        // scripted players, on Steve's word: his play sets it.
        //
        // MORE AT ONCE, AND FASTER (Steve's QA, 2026-11-25: "way too easy,
        // we need more simultaneous titans and the titans could be a little
        // faster"). TWO TO A LANE (`perLane`, waves.js), so eight out at
        // once where five were all five lanes could hold; faster than
        // Medium and a little faster than Hard; and released six seconds
        // apart, not ten (`waves.chaos`), since a visitor who fells them
        // quickly was waiting on the clock. Health is as it was: the next
        // thing to raise if it is still easy. (1.2 until Medium and Hard
        // were made faster, the same day: 1.3 keeps it the fastest.)
        //
        // NO REPAIRS (Steve, 2026-11-27: "Could we try disabling the
        // F/Repair option in chaos mode?"). Every hit the emplacement takes
        // is kept, so the radio's calls are all air strikes (the ammunition
        // call has nothing to bring here either). Pressing F still answers,
        // in words (radio.js `no-repairs`); the REPAIR chip and the AMMO
        // chip are not shown at all, since neither can do anything all run
        // (hud.js `FOR_THE_RUN`); and the repair tip never comes (teach.js).
        chaos: {
            titanHealth: 0.6, titanSpeed: 1.3, limit: 8, perLane: 2, titanDamage: 1, calls: 3, callSeconds: 40,
            volley: 1, home: 'rockets', repairs: false
        }
    },

    // WHO COMES, AND WHEN (waves.js). Each entry is a kind, a lane, and the
    // shortest time since the one before. The next is released when its gap
    // has passed and the plain is under the difficulty's limit, or, when the
    // plain is empty, after `breath` seconds. So a strong player is not left
    // waiting, and a struggling one is not buried. The first is always a
    // walker down the middle and the last is always the apex.
    waves: {
        breath: 3,
        // TWO TO A LANE, on Chaos (`difficulty.chaos.perLane`, waves.js): a
        // second is released into a lane once the first has walked `clear`
        // meters, and comes no nearer the gun than `behind` meters beyond it
        // (stopping on the last whole step short of that), so with the first
        // at the line the second waits 112 to 172 meters behind it and never
        // further out than 282, in front of the jets, where it can be seen
        // and shot. (At 150 behind, a strider behind a brute in lane two or
        // four stood at 303 meters, among them: tests/titan-waves holds every
        // pair the Chaos list can make.)
        queue: { clear: 120, behind: 110 },
        // WHICH LANE is not free choice. Lanes two and four stand twenty
        // meters further out than their neighbors, which is the only place
        // a brute has room: beside a walker or a strider in one, three or
        // five, it fits, and anywhere else it stands shoulder into shoulder
        // (titans.js `crowds`, and waves.js holds a titan back while it
        // would). The apex comes down the middle and needs lanes two and
        // four clear, so the two titans before it take lanes one and five.
        // tests/titan-waves plays each list and counts the waiting.
        easy: [
            { kind: 'walker', lane: 3, gap: 2 },
            { kind: 'walker', lane: 4, gap: 45 },
            { kind: 'strider', lane: 1, gap: 30 },
            { kind: 'walker', lane: 5, gap: 30 },
            { kind: 'apex', lane: 3, gap: 30 }
        ],
        //
        // MORE OF THEM ON MEDIUM AND HARD (Steve's QA, 2026-11-25: "The
        // rocket launcher kills the titans pretty fast... we need more
        // titans. Let's keep easy mode unchanged"). Medium nine -> thirteen
        // and Hard fourteen -> nineteen, each new one put in before the last
        // two, which still take lanes one and five for the apex. Nothing
        // that was there moved, so a visitor who knew the first nine minutes
        // of a list still knows them.
        medium: [
            { kind: 'walker', lane: 3, gap: 2 },
            { kind: 'walker', lane: 5, gap: 45 },
            { kind: 'strider', lane: 1, gap: 26 },
            { kind: 'brute', lane: 4, gap: 26 },
            { kind: 'walker', lane: 3, gap: 24 },
            { kind: 'brute', lane: 2, gap: 26 },
            { kind: 'strider', lane: 5, gap: 24 },
            { kind: 'walker', lane: 1, gap: 22 },
            { kind: 'strider', lane: 3, gap: 22 },
            { kind: 'brute', lane: 4, gap: 24 },
            { kind: 'strider', lane: 5, gap: 22 },
            { kind: 'walker', lane: 1, gap: 24 },
            { kind: 'apex', lane: 3, gap: 28 }
        ],
        hard: [
            { kind: 'walker', lane: 3, gap: 2 },
            { kind: 'walker', lane: 5, gap: 45 },
            { kind: 'strider', lane: 1, gap: 24 },
            { kind: 'brute', lane: 4, gap: 24 },
            { kind: 'walker', lane: 2, gap: 22 },
            { kind: 'strider', lane: 3, gap: 22 },
            { kind: 'walker', lane: 5, gap: 22 },
            { kind: 'brute', lane: 4, gap: 24 },
            { kind: 'strider', lane: 1, gap: 22 },
            { kind: 'walker', lane: 3, gap: 22 },
            { kind: 'brute', lane: 2, gap: 24 },
            { kind: 'walker', lane: 5, gap: 22 },
            { kind: 'strider', lane: 1, gap: 22 },
            { kind: 'brute', lane: 4, gap: 24 },
            { kind: 'walker', lane: 3, gap: 22 },
            { kind: 'strider', lane: 2, gap: 22 },
            { kind: 'walker', lane: 5, gap: 22 },
            { kind: 'strider', lane: 1, gap: 22 },
            { kind: 'apex', lane: 3, gap: 26 }
        ],
        // CHAOS: twenty-seven, and one apex at the end as on every list.
        // THE LANES TAKE TURNS, three, one, five, two, four and round again,
        // so each titan takes the lane of the one five before it. Six
        // seconds apart (ten until Steve's QA of 2026-11-25 found Chaos too
        // easy), a lane is given a titan every thirty, and holds two
        // (`difficulty.chaos.perLane`): the one five before is still in it
        // unless it fell fast, and the new one follows it down. Brutes only
        // in two and four, where they have room. The last two before the
        // apex are spaced wider, so the middle is clear for it.
        chaos: [
            { kind: 'walker', lane: 3, gap: 2 },
            { kind: 'walker', lane: 1, gap: 8 },
            { kind: 'walker', lane: 5, gap: 6 },
            { kind: 'brute', lane: 2, gap: 6 },
            { kind: 'strider', lane: 4, gap: 6 },
            { kind: 'strider', lane: 3, gap: 6 },
            { kind: 'walker', lane: 1, gap: 6 },
            { kind: 'strider', lane: 5, gap: 6 },
            { kind: 'walker', lane: 2, gap: 6 },
            { kind: 'brute', lane: 4, gap: 6 },
            { kind: 'walker', lane: 3, gap: 6 },
            { kind: 'strider', lane: 1, gap: 6 },
            { kind: 'walker', lane: 5, gap: 6 },
            { kind: 'brute', lane: 2, gap: 6 },
            { kind: 'brute', lane: 4, gap: 6 },
            { kind: 'strider', lane: 3, gap: 6 },
            { kind: 'walker', lane: 1, gap: 6 },
            { kind: 'walker', lane: 5, gap: 6 },
            { kind: 'strider', lane: 2, gap: 6 },
            { kind: 'brute', lane: 4, gap: 6 },
            { kind: 'walker', lane: 3, gap: 6 },
            { kind: 'strider', lane: 1, gap: 6 },
            { kind: 'strider', lane: 5, gap: 6 },
            { kind: 'brute', lane: 2, gap: 6 },
            { kind: 'brute', lane: 4, gap: 6 },
            { kind: 'walker', lane: 1, gap: 10 },
            { kind: 'apex', lane: 3, gap: 20 }
        ]
    },

    // THE ICONS (pickups.js, PRD 11). Each is a time on the run clock, a
    // bearing, a height over the plain, and a weapon, and nothing else
    // decides it: not the titans, not the frame rate, not a random number.
    //
    // THEY HANG THIRTY-FIVE METERS OUT, AND THAT IS NOT FAR ENOUGH TO BE
    // CHOSEN FREELY. The plan put them at sixty, "nearer than any titan
    // stands". But a titan at the line does not only stand: it folds forward
    // and brings its fists down forty meters in front of its own feet, and
    // on the way they pass within thirty of the gun. At sixty meters, there
    // was no bearing and no height where an icon was never behind a fist
    // (PRD 11.2.5). At thirty-five, on bearings between the lanes and at
    // these heights, there is. tests/titan-pickups casts the rays, against
    // every titan each list sends, in every pose it holds.
    //
    // EACH ARRIVES WHEN IT HAS SOMETHING TO DO (TASKS T4). Measured over
    // twenty runs of the two scripted players who take icons: a titan that
    // can be seen is out at some moment of every icon's ten seconds. The
    // first rockets on Medium and Hard were ten seconds sooner, and hung
    // over an empty plain for the skilled player in most runs.
    //
    // AND EVERY ONE IS SEVEN SECONDS LATER THAN IT WAS, since a titan now
    // spends its first seven and a half climbing out of the ground
    // (`rise`), and every arrival of a run is that much later.
    //
    // `tap` is how much more generous a finger's touch is than a round.
    //
    // A WEAPON JUST TAKEN WAITS (gun.js giveWeapon, Steve's QA 2026-11-25):
    // it does not fire until the trigger has been let go, nor for `ready`
    // seconds whatever the trigger does. That is the gun coming up (the
    // swap the view draws, `weaponView.gun.swap.seconds`) and a little more,
    // so the press that took the icon, or the next tap after it, never
    // spends one of its few shots on the empty sky where the icon was.
    pickups: {
        range: 35,
        size: 3.5,
        live: 10,
        tap: 1.8,
        ready: 0.6,
        //
        // EVERY ICON IS ROCKETS, AND ON MEDIUM AND HARD ONE COMES EVERY
        // THIRTY-FIVE SECONDS (Steve's QA, 2026-11-25: "a lot of time is just
        // spent shooting at a titan with the default machine gun... spawn
        // the rocket option more often"). Medium's two loads were 7,200
        // damage against about 39,000 of titan health, so most of a run was
        // the machine gun whatever the visitor did. Ten loads on Medium are
        // 36,000 against its longer list's 54,000, two thirds of it, and
        // twelve on Hard are 43,200 against 80,000, over half. Each takes the next of the four places in turn, so a
        // visitor learns to look between the lanes. EASY IS AS IT WAS, but
        // for its lance, which is rockets in the same place at the same
        // moment. CHAOS HAS NONE: its rockets never run out, and an icon
        // would have nothing to give.
        easy: [
            { at: 77, bearing: 13 * DEG, height: 28, weapon: 'rockets' },
            { at: 132, bearing: -13 * DEG, height: 32, weapon: 'rockets' }
        ],
        medium: [
            { at: 77, bearing: -13 * DEG, height: 28, weapon: 'rockets' },
            { at: 112, bearing: 39 * DEG, height: 30, weapon: 'rockets' },
            { at: 147, bearing: 13 * DEG, height: 32, weapon: 'rockets' },
            { at: 182, bearing: -39 * DEG, height: 30, weapon: 'rockets' },
            { at: 217, bearing: -13 * DEG, height: 28, weapon: 'rockets' },
            { at: 252, bearing: 39 * DEG, height: 30, weapon: 'rockets' },
            { at: 287, bearing: 13 * DEG, height: 32, weapon: 'rockets' },
            { at: 322, bearing: -39 * DEG, height: 30, weapon: 'rockets' },
            { at: 357, bearing: -13 * DEG, height: 28, weapon: 'rockets' },
            { at: 392, bearing: 39 * DEG, height: 30, weapon: 'rockets' }
        ],
        hard: [
            { at: 72, bearing: 13 * DEG, height: 28, weapon: 'rockets' },
            { at: 107, bearing: -39 * DEG, height: 30, weapon: 'rockets' },
            { at: 142, bearing: -13 * DEG, height: 32, weapon: 'rockets' },
            { at: 177, bearing: 39 * DEG, height: 30, weapon: 'rockets' },
            { at: 212, bearing: 13 * DEG, height: 34, weapon: 'rockets' },
            { at: 247, bearing: -39 * DEG, height: 30, weapon: 'rockets' },
            { at: 282, bearing: -13 * DEG, height: 28, weapon: 'rockets' },
            { at: 317, bearing: 39 * DEG, height: 30, weapon: 'rockets' },
            { at: 352, bearing: 13 * DEG, height: 32, weapon: 'rockets' },
            { at: 387, bearing: -39 * DEG, height: 30, weapon: 'rockets' },
            { at: 422, bearing: -13 * DEG, height: 34, weapon: 'rockets' },
            { at: 457, bearing: 39 * DEG, height: 30, weapon: 'rockets' }
        ],
        chaos: []
    },

    // ---- Input ----------------------------------------------------------------

    aim: {
        // Radians per pixel of mouse or finger travel. A FINGER IS FOUR
        // FIFTHS OF WHAT IT WAS (Steve's phone pass, 2026-11-29: "The
        // default look sensitivity is a little too sensitive", on an iPhone
        // and an Android phone). It was 0.0042, which swung the gun about 96
        // degrees for a thumb across half a phone held sideways, and is now
        // about 77. Only the finger: the mouse was not too fast, and the
        // settings card's look speed still reads 1.0 on every device.
        mouse: 0.0016,
        touch: 0.00336,
        // Keys: radians per second at full rate, and the seconds it takes a
        // held key to reach it, so a tap is a nudge and a hold is a sweep.
        keyRate: 1.05,
        keyRamp: 0.5,
        keyFloor: 0.12
    },

    // ---- The page around the run (TASKS T2) -----------------------------------

    // What is kept in this browser between visits (store.js), and nothing
    // else is. The privacy policy names all three.
    storage: {
        best: 'scenexp.titan.best',
        difficulty: 'scenexp.titan.difficulty',
        settings: 'scenexp.titan.settings'
    },

    // The settings on the Controls and settings card, and what each starts
    // at. `lookSpeed` multiplies every way of turning the gun.
    settings: {
        lookSpeed: { min: 0.4, max: 2.5, step: 0.1, start: 1 },
        // How loud the sound is when it is on, a share of the mix's own
        // level (Steve, 2026-11-25). It starts at the whole of it, which is
        // the mix he approved. Kept with the other settings; whether the
        // sound is ON is never kept (PRD 17.2).
        volume: { min: 0, max: 1, step: 0.05, start: 1 }
    },

    // The HUD (hud.js). Sizes are CSS pixels and times are seconds.
    hud: {
        // WHEN A TITAN GETS ITS BAR, AND WHEN ITS MARKER, each the name of a
        // stage of its arrival (field.js STAGES). The bar came with
        // "emerged", at 380 meters, until Steve's QA of 2026-11-24: a
        // titan, an Apex above all, is plainly in view and being hit long
        // before that. It comes with the silhouette now, at 600 meters,
        // which is as soon as there is a shape to hang it on. The marker at
        // the frame's edge still waits for "emerged": a bar is drawn on a
        // titan the visitor is looking at, and a marker points at one they
        // are not, which is the fog's to give away (PRD 15.1.4).
        //
        // THESE TWO ARE FOR A SCENE WITH FOG. With the fog off, as it ships
        // (`fog.on`), a titan is in plain view from the moment it sets out
        // and there is nothing for either to wait for, so the HUD gives
        // both to every titan on the field (hud.js). A bar is still only
        // for the titan under the reticle.
        barFrom: 'silhouette',
        // ONLY THE TITAN UNDER THE RETICLE HAS A BAR (Steve's QA of E1: a
        // bar hung over a titan that was not yet out of the fog, and "maybe
        // we only show the health bar while the user is aiming at the
        // titan"). It stays up this many seconds after the reticle leaves,
        // so a burst walked across a titan does not flicker it.
        barLinger: 1.2,
        markerFrom: 'emerged',
        // A titan's bar sits this far above its head, and never nearer the
        // frame's edge than `edge`. The corners are kept clear of it by
        // `top` and `bottom`, where the chips and the gauges live.
        headroom: 16,
        edge: 14,
        top: 64,
        bottom: 132,
        // A live icon's name sits this far to its right, and is held this
        // far inside the frame's right edge (about the widest name).
        iconGap: 34,
        iconWide: 110,
        // How long a mark on the reticle shows, and a line of notice.
        hitMark: 0.16,
        notice: 2.8,
        // The live region says one thing at a time, this far apart.
        announceGap: 2.5,
        // Under this share of a belt, the count is flagged as low.
        lowBelt: 0.25
    },

    // The prompts (teach.js). One shows at a time, and one that is never
    // acted on steps aside after `giveUp` seconds so the next can be seen.
    teach: {
        giveUp: 22,
        lowBelt: 0.25
    },

    // A touch that ends this soon and has moved this little is a tap, and a
    // tap on an icon takes it.
    tap: { seconds: 0.3, travel: 14 },

    // How long the browser is given to hand over the mouse before the card
    // says it did not, and how long after a run ends its card comes up.
    wait: { lock: 1.2, end: 2.6 },

    // ---- The endings (finale.js, TASKS T9b and T9c, PRD 13.1) ----------------
    //
    // A WIN, about nine and a half seconds, each moment in real seconds from
    // the blow that fells the last titan. The world runs at `pace` of real
    // time ([seconds, share], eased between): slowed for its fall and back
    // by the time it lands. The HUD fades out between the two `hud`
    // moments. The storm goes out between the two `clear` moments, run back
    // to the opening's dusk over the first `storm` of that and on to the
    // clear evening (weather.clear) from `overlap` of the way through the
    // storm's going. Star shells go up from the trench and burst over the
    // airfield (`shells`, below). The camera holds the seat as the gun was aimed until the first
    // key's moment, and then pulls out through the rest (intro.js keys,
    // the same curve), the gun dropping out of the frame between the two
    // `gun` moments. The end card comes up at `card`, over the last key.
    // (Its first moves are `follow`'s, below.)
    // UNDER CALMER EFFECTS OR REDUCED MOTION it is a still (`calm`): the
    // camera stays, the storm clears over `calm.clear`, and the card comes
    // up at `calm.card`, as it always did.
    finale: {
        won: {
            card: 9.6,
            pace: [[0, 0.3], [1.3, 0.3], [2.4, 1]],
            hud: [0.2, 1.2],
            gun: [4.0, 4.9],
            // (Late and long: the shells burst against the sky as it turns,
            // since they are light added to it and a bright sky washes
            // light out, and the day is whole as the camera comes to rest.)
            clear: [2.0, 9.2],
            storm: 0.45,
            overlap: 0.9,
            calm: { card: 2.6, clear: [0, 2.4] },
            // The camera holds the visitor's own frame until `hold`, then
            // tips down the way the gun faced to `pitch` above the horizon,
            // where the felled titan lies, by `until`; from there it turns
            // up the runway (slowly: a kill at the gun's limit is 65 degrees
            // round) and pulls out through `keys`.
            follow: { hold: 1.4, until: 3.9, pitch: 0.035 },
            // THE OTHER FIGHT IS WON TOO (Steve's look at the win: "could we
            // make the titan in the background also fall to the ground?"):
            // the titan in the city falls `city` seconds in, as the camera
            // turns up the runway and before it pulls out, so its fall is in
            // the frame, and lies there under the card. Under calm, as the
            // card comes up, if that is sooner.
            city: 5,
            keys: [
                // (Far enough out that the curve leaving the seat at rest
                // does not first dip and drift forward: a first stretch much
                // shorter than the next makes it overshoot backward.)
                // (Tipped up a little to watch the shells burst over the
                // airfield, and down again to rest.)
                { t: 6.3, eye: [-2, 22, 18], look: [-10, 170, -1000], zoom: 1 },
                { t: 7.6, eye: [-10, 34, 48], look: [-30, 150, -900], zoom: 1 },
                { t: 8.7, eye: [-50, 82, 150], look: [-90, 70, -800], zoom: 1 },
                { t: 9.6, eye: [-80, 118, 225], look: [-110, 50, -800], zoom: 1, stop: true }
            ],
            // STAR SHELLS (finale.js shellsOf): each fired at its moment from
            // its spot in the trench out over the airfield (`up` and `out`
            // meters a second, `spread` across), trailing smoke, and at
            // `burst` seconds bursting ~220 m out and ~95 m up (fired out at
            // 30 to 40 degrees, which from behind is straight up: the way out
            // is foreshortened, and a burst at 20 degrees over the seat is
            // in the frame where one overhead is not): a `flash`, a
            // shower of `stars` thrown out every way at `speed` that slow in
            // the air (`drag`), sink (`gravity`) and burn out over `life`,
            // `white` of them white, the rest in the shell's color, carrying
            // `carry` of its way; and a little `smoke`.
            shells: {
                // (Close in, so a phone held upright sees them all: the first,
                // bursting while the camera still turns from a kill at the
                // right end of the gun's swing, nearest the middle.)
                launches: [[2.8, -22, -8.6, 0], [3.15, 25, -8.6, 1], [3.5, -10, -8.6, 2], [3.85, 48, -8.6, 0], [4.2, -58, -8.6, 1], [4.55, 8, -8.6, 2]],
                y: 11, up: [46, 52], out: [78, 92], spread: 10, gravity: 9.81, drag: 0.1, size: 3.5, wind: 3,
                burst: [2.9, 3.2],
                colors: [0xff4a2a, 0x5cff7a, 0xfff0c0],
                flash: { size: 30, life: 0.25, grow: 1.5, color: 0xfff6e0 },
                stars: { count: 32, speed: [30, 42], size: [3, 4.6], life: [1.7, 2.7], gravity: 5, drag: 1, grow: 0.35, carry: 0.4, white: 0.2, whiteColor: 0xfffbe8 },
                trail: { every: 0.12, size: 2.4, life: 3.5, grow: 2.2, rise: 0.4, color: 0xd8d0c4 },
                smoke: { puffs: 3, spread: 6, size: 16, life: 6, grow: 2, color: 0xcfc8bc }
            }
        },

        // A LOSS (TASKS T9c, PRD 13.1, finale.js lostAt, charge.js): about
        // six seconds from the blow that ends the line, eight from a titan
        // far out, not slowed, and ALL OF IT FROM THE SEAT. (Steve's look at
        // the first cuts: a dust wash, a climb, a convoy flying out, and then
        // a camera put on the ground under a fade: "What if the losing
        // animation starts with the first-person view from the live
        // gameplay, and then we have the closest titan step over the
        // embankment and then stomp down on the user?")
        lost: {
            // Under calmer effects or reduced motion: the seat as it was, the
            // frame fading to dark over `shade`, the card at `card`. (And,
            // with the mount's lurch, a loss with no titan left standing.)
            calm: { card: 2.6, shade: [0.2, 2.0] },
            hud: [0.1, 0.8],
            // THE MOUNT GIVES WAY `at` seconds in, over `seconds`: the eye
            // drops `drop` meters, tips `pitch` and turns `yaw` radians and
            // rolls `roll`, past where it comes to rest by `back` (finale.js
            // lurch). The gun goes down with it.
            tip: { at: 0.12, seconds: 0.75, back: 1.2, drop: 0.9, pitch: -0.16, yaw: 0.05, roll: 0.2 },
            gun: [0.15, 0.75],
            // THE EYE GOES TO THE TITAN THAT CHARGES: from `at` seconds, turned
            // from where the gun was aimed onto the middle of its chest at no
            // more than `rate` degrees a second on average (and in no less
            // than `least` seconds), the lurch's roll let go to `roll`; and
            // on it from then on, up to the foot coming down.
            watch: { at: 0.3, rate: 60, least: 0.9, roll: 0.05 },
            // THE CHARGE (charge.js): `gather` seconds to turn to the gun and
            // stand square; then strides of at most `stride` of its leg, each
            // `pace` seconds for a walker, quicker to keep the run inside
            // `most` seconds but never quicker than `quickest` (a far titan
            // runs, but does not stop dead and whip the eye round); then,
            // squared up to the gun to within `square` degrees of straight
            // down the runway, the stamp, `stamp` seconds for a walker, from
            // standing a stamp's reach out (config `gait.stomp`), its sole
            // coming down with its middle `toward` meters past the seat. DARK
            // AT ONCE once the sole is `dark` meters over the eye; the card
            // `hold` seconds after.
            // Its own gait while it runs (`gait`, over the game's): leaning
            // in, the knees higher, the arms pumping, each against the other
            // (gait.js armAgainst), and each foot leaving and landing softly
            // (gait.js liftAt).
            charge: {
                gather: 0.7, stride: 1.1, pace: 1.0, most: 5, quickest: 0.45, square: 20, stamp: 2.4, toward: 1.5, dark: 2.2,
                gait: { lean: 0.2, lift: 0.2, armSwing: 0.85, ease: 0.2, roll: 0.05, counter: true, soft: true }
            },
            hold: 0.9
        }
    },

    // ---- The opening (intro.js, TASKS T9a, PRD 14.1) -------------------------
    //
    // About twelve and a half seconds, in four beats, each beginning at its
    // `from`. THE CAMERA FOLLOWS ONE CURVE THROUGH `keys`, each a moment
    // (`t`), where the eye is, the point it looks at, and the lens as a
    // ZOOM ON THE GAME'S OWN (1 is the game's lens on any shape of screen,
    // 2 a lens twice as long). `stop` arrives at a key at rest. THE LAST
    // KEY IS THE SEAT, looking straight up the runway at zoom 1: the first
    // frame of play, which the briefing card comes up over.
    //
    // Away from the seat (`away` meters or more) the camera's planes are
    // `near` and `far`: the far ridges stand nearly 2,900 m from the seat,
    // and a near plane pushed out keeps the depth buffer fine enough for
    // the runway's paint. The gun comes up into the frame between the two
    // `gun` moments, the seat shudders at `tremor`, and dust lifts at the
    // far end of the lane `dust` names, where the first titan of every
    // difficulty climbs out.
    //
    // THE SETTING'S CLOCK IS SET TO `clock` AS THE OPENING BEGINS, so the
    // other fight's first titan (farfight.first, 6 s, climbing for 7.5) is
    // already a quarter of the way out of the ground among the towers.
    // The background's own clock starts at nothing, as a run's does, so
    // the transport every run sends sets out at the first frame and is
    // over the left bay in the second beat.
    intro: {
        length: 12.5,
        clock: 8,
        near: 3,
        far: 5200,
        away: 40,
        beats: [
            { name: 'city', from: 0 },
            { name: 'flight', from: 3.5 },
            { name: 'pushin', from: 6.5 },
            { name: 'tremor', from: 10.6 }
        ],
        keys: [
            { t: 0, eye: [-385, 128, 125], look: [-435, 64, -1066], zoom: 2.9 },
            { t: 3.4, eye: [-392, 127, 118], look: [-438, 74, -1066], zoom: 2.8 },
            { t: 5.6, eye: [-400, 122, 100], look: [-560, 120, -900], zoom: 1.9 },
            { t: 7.6, eye: [-250, 70, 92], look: [-80, 40, -600], zoom: 1.15 },
            { t: 9.3, eye: [-30, 30, 55], look: [0, 16, -700], zoom: 1 },
            { t: 10.6, eye: [0, 13, 0], look: [0, 13, -1000], zoom: 1, stop: true },
            { t: 12.5, eye: [0, 13, 0], look: [0, 13, -1000], zoom: 1 }
        ],
        // The two lines that carry the premise in silence. Each comes in
        // over `fade` seconds from `from` and is gone by `to`.
        captions: [
            { text: 'The city is empty. Its people made it to the airfield.', from: 0.5, to: 5.2, fade: 0.6 },
            { text: 'The last flights need time. Hold the line.', from: 8.2, to: 12.4, fade: 0.5 }
        ],
        gun: [9.7, 10.7],
        tremor: 11.1,
        dust: { kind: 'walker', lane: 3, moment: 'crack' },
        // How hard the tremor shakes the seat: a jolt of its own, 0 to 1,
        // and about a footfall at the line's. (A breach 730 m off, scaled,
        // was 0.07, drained in 45 ms and could not be seen: the opening's
        // tests found it.)
        shake: 0.5,
        // How far below its place the gun waits before it comes up, meters.
        drop: 0.7
    },

    // Plain marks for what the rules do (effects.js): a spark where a round
    // lands, a brighter one on a weak point, dust where one meets the plain
    // or a foot comes down. Sizes are meters, grown over a life in seconds.
    bursts: {
        sparks: 40,
        dust: 32,
        spark: { size: 5, life: 0.22, color: 0xffb060 },
        weak: { size: 11, life: 0.34, color: 0xfff0c8 },
        spent: { size: 3, life: 0.16, color: 0x8a6a4a },
        puff: { size: 9, life: 0.9, color: 0xb8956a },
        // A round into the bay (friends.js groundOrSea): pale spray.
        spray: { size: 8, life: 0.8, color: 0x8fa3a8 },
        footfall: { size: 34, life: 1.6, color: 0xb8956a },
        // The dust of something flattened under a foot (TASKS T6).
        collapse: { size: 58, life: 2.3, color: 0xa88a66 },
        blast: { size: 46, life: 1.3, color: 0xffc078 },
        // A spark of welding on the parapet, while a repair runs.
        weld: { size: 0.2, life: 0.4, swell: 0.25, color: 0xcfe4ff }
    },

    // ---- What is thrown into the air (motes.js, moteview.js) --------------------

    // SPRAY, DUST, CLODS AND PIECES OF STONE. None of it decides anything.
    // Each recipe below is what one happening is made of, and every number
    // in it is meters, meters a second or seconds. GRAVITY IS THE REAL ONE
    // (motes.js), so a thing thrown forty meters up takes three seconds to
    // get there: at this scale, slow is what large looks like.
    //
    // `pool` is how many can be in the air at once, soft ones and solid
    // ones. A phone has about half, and is handed half of every recipe
    // (`share`). A pair of numbers is a least and a most.
    motes: {
        // `hot` is the embers' pool (added light), and the solid pool grew
        // from 150 (64 on a phone) with the rockets' slabs and the strike's
        // wreckage (Steve's QA, 2026-11-25).
        // (`hot` grew from 180, and 72 on a phone, with the star shells of a
        // won run's ending: six showers of up to 32 stars, TASKS T9b.)
        pool: { soft: 520, solid: 240, hot: 240, mobile: { soft: 240, solid: 100, hot: 110, share: 0.5 } },
        // A solid mote is one of stone.js's rocks.
        lump: { seed: 57, inset: 0.26, rough: 0.06, shade: 0.3 },

        // A SPLASH IN THE BAY (Steve's look at T6: the column was three
        // white boxes, and "looks pretty bad and super low-res"). A `core`
        // that jets straight up to between the two heights, a `crown`
        // thrown outward from a ring round it, and `mist` that hangs and
        // leans with the wind after the water has come down.
        splash: {
            color: 0xe4e6e2, mistColor: 0xb9c2c4,
            core: { count: 26, height: [20, 46], spread: 3.2, size: [3, 6.5], life: 6.2 },
            crown: { count: 22, ring: 5, out: [5, 13], height: [7, 20], size: [2.2, 4.6], life: 4.4 },
            mist: { count: 8, spread: 13, lift: [2, 10], rise: [1.5, 4], size: [6, 11], life: [4, 6.5], wind: 7 }
        },

        // THE SEA BREAKS ON THE LAND (config `sea.breakers`): a sheet of
        // spray thrown up over the spit's edge where a crest comes in,
        // spread `along` meters either way along it, to between the two
        // heights for the biggest crest, some of it carried `inland`.
        breaker: {
            color: 0xe4e6e2, mistColor: 0xb9c2c4,
            count: 12, along: 11, height: [7, 20], inland: [0.5, 5], size: [2.4, 5.2], life: 4.6,
            mist: 4, mistSize: [8, 13], mistLife: [3, 5], wind: 7
        },

        // A FOOT COMES DOWN. Everything is for a foot `foot` meters long (a
        // walker's) and grows with the foot. A `ring` of dust is driven out
        // along the ground and slowed by the air, and `clods` of earth are
        // kicked up. Three shades of dust, since one the color of the
        // ground is not seen against it.
        footfall: {
            foot: 14,
            // A footfall further off than `far` meters is drawn with this
            // share of its dust, and none of its clods are seen anyway.
            far: 420, farShare: 0.5,
            ring: { count: 14, out: [12, 22], lift: [1, 4], rise: [0.8, 2.6], size: [9, 15], life: [2.2, 3.4], drag: 0.9, wind: 5 },
            colors: [0xcdb48e, 0x9c8462, 0x7a6850],
            clods: { count: 6, out: [5, 12], height: [6, 16], size: [1.6, 3.4], life: 4.2, spin: [1.5, 4] },
            clod: 0x6a5a48
        },

        // THE GROUND BREAKS (titans.js: a titan climbing out of it). Sized
        // for a titan a hundred meters tall, and larger with a larger one.
        // Each moment of the climb throws `slabs` of runway and earth up to
        // between the two heights from a patch `wide` meters across, and
        // raises `dust`.
        breach: {
            crack: { wide: 16, slabs: 12, dust: 10, height: [18, 48] },
            slam: { wide: 12, slabs: 5, dust: 8, height: [8, 24] },
            heave: { wide: 24, slabs: 16, dust: 16, height: [24, 62] },
            step: { wide: 14, slabs: 6, dust: 8, height: [6, 20] },
            // And while it climbs, a puff of `puff` billows of dust every
            // this many seconds (motes.js climbDustOf). The other fight's
            // titan has them (TASKS T9a). THE FIELD'S DO NOT YET: this
            // number was here, unused, before the other fight took it up.
            every: 0.35,
            puff: 2,
            // A rolling puff hugs the ground: its billows this share of a
            // burst's size, rising this share as fast, and swelling to
            // `grow` times their size.
            roll: { size: 1.3, rise: 0.4, grow: 2 },
            slab: { out: [4, 14], size: [3.2, 7.5], life: 7.6, spin: [0.8, 2.6], colors: [0x55514c, 0x6e5a44, 0x8a7458] },
            dust: { out: [3, 9], lift: [2, 16], rise: [3, 8], size: [16, 30], life: [4, 7], drag: 0.55, wind: 6, colors: [0xc4aa80, 0x93795a, 0x6c5a47] }
        },

        // A BOULDER SHOT DOWN (config `rubble`). Its pieces keep `carry` of
        // the way it was going and are thrown apart, each a share of its
        // size, in a puff of its own dust.
        shatter: {
            pieces: 10, burst: [6, 16], carry: 0.55, size: [0.2, 0.42], life: 5.5, floor: 0, spin: [2, 6], color: 0x4a403c,
            dust: 8, puff: 7, dustSize: [0.9, 1.6], dustLife: [1.6, 2.8], dustColor: 0x8a7868
        },

        // A BOULDER LANDS ON THE LINE. It strikes the berm's face, under
        // its lip, so what the visitor sees is what comes up over the lip:
        // earth, and dust that clears quickly, since it is twenty meters
        // from the eye and must not be a brown screen.
        impact: {
            clods: 14, out: [3, 10], height: [6, 17], size: [0.5, 1.3], life: 4.6, spin: [2, 6], color: 0x6a5a48,
            dust: 8, dustOut: [2, 6], dustRise: [3, 7], dustSize: [2, 4], dustLife: [1.8, 3], dustColors: [0xbfa57c, 0x8f7758]
        },

        // A JET OR A FUEL TRUCK GOES UP (hazards.js): wreckage thrown high
        // and wide, and a dark cloud of dust (impactOf's recipe, its own
        // numbers). An airliner throws more (`hazardView.big`).
        explosion: {
            clods: 16, out: [6, 22], height: [14, 40], size: [0.7, 2.2], life: 6, spin: [2, 7], color: 0x3a3631,
            dust: 8, dustOut: [4, 12], dustRise: [4, 10], dustSize: [5, 10], dustLife: [2.4, 4], dustColors: [0x6a5e52, 0x4a4440]
        },

        // A PLATE BREAKS AWAY from a titan as it is hurt (config
        // `titans.look.plates`): slabs, each a share of the plate's width,
        // pushed off it and left to fall the long way down.
        plate: {
            slabs: 5, push: [3, 9], scatter: 4, lift: [-2, 4], size: [0.22, 0.4], life: 6.5, spin: [1, 3.5], color: 0x4a403c,
            dust: 5, dustSize: [0.5, 0.9], dustLife: [1.8, 3], dustColor: 0x8a7868
        },

        // A ROCKET ON A TITAN (motes.js chunksOf; Steve's QA, 2026-11-25:
        // "flashier damage when a rocket strikes a titan"). Slabs of its
        // stone blown back toward the gun at `push` meters a second and up
        // at `lift`, `scatter` to either side, each `size` meters on a
        // walker and twice that on an apex. They are seen from two to three
        // hundred meters, where a slab a hand's width is nothing, so these
        // are the size of a car: three meters is about nine pixels on a
        // desktop at three hundred. EMBERS from the seams behind the stone,
        // leaning `lean` toward the gun, and stone dust pushed `puff`.
        // A HELICOPTER'S FLARES (friendly fire, 2026-11-27): hot points
        // thrown out to either side and down as it breaks off, falling
        // slowly, each `life` seconds.
        flares: { count: 8, speed: [12, 24], size: [2.4, 3.6], life: [1.8, 2.8], drag: 1.1, gravity: 7, colors: [0xfff3cf, 0xffd88a, 0xffb25a] },
        chunks: {
            pieces: 9, push: [8, 20], lift: [3, 13], scatter: 14, size: [1.6, 3.8], life: 6.5, spin: [1.2, 4.5], color: 0x4a403c,
            embers: 16, lean: 0.7, burst: [9, 24], emberSize: [1.6, 3.2], emberLife: [0.9, 1.9], drag: 0.7,
            emberColors: [0xffe0a0, 0xffa24a, 0xff6a24],
            dust: 5, puff: 5, dustSize: [6, 11], dustLife: [1.8, 3.2], dustColor: 0x7c6c60
        },

        // ONE BLAST OF AN AIR STRIKE (motes.js blastOf; Steve's QA,
        // 2026-11-25: the strike's explosions "a little bigger and more
        // noticeable"). Earth and wreckage thrown to between the two
        // heights, a RING of dust driven out along the ground as the shock
        // goes out (the footfall's ring, harder and wider), and embers.
        strike: {
            clods: 14, out: [8, 26], height: [22, 60], size: [1.2, 3.2], life: 7, spin: [1.5, 5], color: 0x3a3631,
            ring: { count: 16, out: [20, 38], lift: [1, 4], rise: [1, 3.5], size: [14, 26], life: [3.2, 5.2], drag: 0.6, wind: 5 },
            colors: [0x8a7a66, 0x6a5e52, 0x4f4740],
            embers: 10, burst: [14, 32], emberSize: [2.2, 4.4], emberLife: [1.0, 2.2], drag: 0.6,
            emberColors: [0xffe0a0, 0xffa24a, 0xff6a24]
        },

        // A TOWER COMES DOWN in the city (motes.js fallOf; TASKS T9a):
        // floors blowing out where it breaks (`break`: dust, pieces and
        // embers), dust bursting out of its faces at the crushing front and
        // pieces raining down, every `every` seconds while the front moves
        // (`front`), and a cloud rolling out low from its foot from
        // `ground.from` of the fall, with one last heave as it ends. Each
        // billow's size is a share of the tower's width where it is thrown;
        // the front's leave going down with it (`carry` of its speed) and
        // settle by their `gravity` against the air's drag.
        fall: {
            every: 0.3,
            dust: { drag: 0.4, wind: 8, colors: [0xa89880, 0x8a7c6a, 0x6f6458, 0xb8a68a] },
            break: {
                jets: 14, out: [14, 30], rise: [-1, 3], gravity: 3, size: [0.45, 0.8], life: [6, 10], grow: 2.6, chunks: 10,
                embers: 14, burst: [8, 22], emberSize: [2.5, 5], emberLife: [1.2, 2.4], drag: 0.6,
                emberColors: [0xffe0a0, 0xffa24a, 0xff6a24]
            },
            front: { least: 0.5, jets: 4, out: [10, 22], rise: [-2, 4], carry: 0.7, gravity: 4, size: [0.55, 0.95], life: [7, 11], grow: 2.6, chunks: 2 },
            ground: { from: 0.55, puffs: 3, last: 10, ring: 0.6, lift: [2, 8], out: [6, 16], rise: [1, 3], size: [0.9, 1.5], life: [11, 16], grow: 2.4 },
            // A piece leaves the front with `carry` of its speed, never up
            // (`lift`), and falls by the front's own pull times `ahead`, or
            // by gravity if that is more: ahead of the front, never over it.
            chunk: { out: [3, 9], lift: [-4, 0], carry: 1, ahead: 1.2, size: [3, 7], life: 7, spin: [0.8, 2.4], colors: [0x5a524c, 0x6e6458, 0x4a433e] }
        }
    },

    // ---- The weapons as they are seen (weaponview.js, TASKS T4) -----------------

    // None of this decides anything. The rules say when an icon is up, what
    // took it, where a rocket is and what a shot hurt. These numbers are
    // only what that looks like.
    weaponView: {
        // AN ICON IS AN EMBLEM INSIDE A RING, hanging in the world where the
        // rules score it (PRD 11.2). The ring is as wide as the ball a round
        // must meet (`pickups.size`), so what is seen is what can be hit,
        // and it is made of `ticks` marks that go out one by one as the
        // icon's ten seconds run. The emblem turns `turn` radians a second.
        //
        // THE EMBLEM IS A ROCKET STANDING ON ITS FINS. There were three,
        // told apart by shape and never by color (PRD 11.2.6), until the
        // flak cannon and the lance were retired (Steve's QA, 2026-11-25).
        // Each part is a box: its size, and where its middle is from the
        // icon's own. `lean` tips the whole emblem, in radians.
        icon: {
            color: 0xffe9a8,
            turn: 1.6,
            ring: { ticks: 20, tick: [0.2, 0.42, 0.08] },
            // Stout on purpose. An icon is three and a half meters across
            // and nearly forty meters away, so a part a hand's width thick
            // is a hairline on a phone.
            emblems: {
                rockets: {
                    lean: 0,
                    parts: [
                        { size: [0.7, 1.45, 0.7], at: [0, 0.05, 0] },
                        { size: [0.4, 0.5, 0.4], at: [0, 1.02, 0] },
                        { size: [1.7, 0.5, 0.22], at: [0, -0.72, 0] },
                        { size: [0.22, 0.5, 1.7], at: [0, -0.72, 0] }
                    ]
                }
            }
        },
        // A ROCKET IS A THING IN THE AIR: a body with a flame behind it, and
        // a trail of smoke that is a puff every `trailEvery` meters it has
        // flown. FROM BEHIND THE GUN IT IS SEEN END ON, half a meter across,
        // which at two hundred meters is a single pixel. So what a visitor
        // follows is its `glow`: a soft light at its tail, never smaller
        // than `minAngle` radians, never dimmed below `floor` by the fog,
        // and steady (a flame that flickered would be a flicker). It leaves the muzzle, not the eye: the rules fly it from
        // the eye so that what the reticle is on is what it hits, and it is
        // drawn `drop` meters under that line at first, joining it over its
        // first `join` meters. It is not drawn, and leaves no smoke, until
        // it has flown `from` meters, so nothing large is ever drawn in the
        // visitor's face.
        // ITS FLAME IS SUNK `sink` meters into its body (Steve's QA,
        // 2026-11-27: "the backs of the rockets ... seem to have some
        // z-fighting"): the flame's front face lay on the body's back face,
        // two faces in one plane at the end the visitor sees.
        //
        // AND ITS GLOW HANGS `glow.behind` METERS BEHIND ITS TAIL, in its
        // exhaust (Steve's QA, the same day: "still some rocket Z-fighting
        // when the rockets are flying toward a titan"). The glow is a square
        // that faces the eye, and it hung on the flame's very end: a rocket
        // flying away shows the eye that end, which faces the eye too, so the
        // two lay in one plane at one place. A meter is ten steps of the
        // depth buffer at a rocket's farthest reach.
        rocket: {
            body: [0.5, 0.5, 3.4], color: 0xffe2b0,
            flame: [0.34, 0.34, 1.5], flameColor: 0xff7a30, sink: 0.12,
            glow: { size: 2.6, minAngle: 0.009, floor: 0.35, color: 0xff9a4a, behind: 1.2 },
            drop: 0.42, join: 30, from: 6, trailFrom: 24, trailEvery: 16
        },
        // What glows, added to the frame.
        //
        // A BLAST THE FLASH GOVERNOR REFUSED (comfort.js) is drawn as a
        // swell (`rocketSwell`): the same fire, coming up over half its life
        // instead of at once, so it is not a flash.
        glow: {
            pool: 18,
            rocketBlast: { size: 50, life: 1.0, swell: 0.12, rise: 4, color: 0xffc078 },
            rocketSwell: { size: 50, life: 1.0, swell: 0.5, rise: 4, color: 0xffc078 },
            // A ROCKET ON A TITAN burns on after its blast (Steve's QA,
            // 2026-11-25): fire climbing off the face it struck. It swells
            // in over a quarter of its life, so it is never a flash.
            rocketFire: { size: 30, life: 1.9, swell: 0.25, rise: 11, color: 0xff8a3c }
        },
        // What is taken away from the frame: smoke (effects.js createBursts,
        // a `dark` pool). A `color` is the share of red, green and blue a
        // puff removes at its thickest.
        dark: {
            pool: 128,
            trail: { size: 4.5, life: 1.3, swell: 0.1, rise: 1.5, color: 0x4a5258 },
            rocketSmoke: { size: 44, life: 2.6, swell: 0.15, rise: 6, color: 0x444c58 },
            // And the smoke that climbs off where it struck, after it.
            rocketPlume: { size: 24, life: 3.8, swell: 0.2, rise: 9, color: 0x3c444e }
        },
        // THE WEAPON IN HAND IS SEEN AT THE GUN (gunview.js). The rockets
        // put their own boxes on the gun, placed from the muzzle as the can
        // is: a launch tube either side of the barrel's end.
        // Changing weapon dips the gun by `swap.dip` radians over
        // `swap.seconds`, and the boxes change at the bottom of the dip.
        //
        // NONE STANDS HIGHER THAN THE BARREL, AND ALL ARE OUT AT ITS FAR END.
        // The first cut put a tube on top of the barrel and rails along its
        // whole length. The near end of anything on this gun is under a
        // meter from the eye, and both stood in the middle of the frame,
        // over whatever the reticle was on. What a weapon adds now is width
        // at the muzzle, where it is small, and the gun's top line is the
        // barrel's own whatever is in hand. tests/titan-drawn holds both.
        gun: {
            rockets: [
                { name: 'tube', size: [0.09, 0.09, 0.7], at: [-0.1, 0, 0.35] },
                { name: 'tube', size: [0.09, 0.09, 0.7], at: [0.1, 0, 0.35] }
            ],
            color: 0x5a5148,
            swap: { seconds: 0.5, dip: 0.22 }
        }
    },

    // ---- Rendering --------------------------------------------------------------

    // ---- Sound (TASKS T8, PRD 17) -------------------------------------------
    //
    // Every sound is made here, from oscillators and one buffer of noise.
    // sound.js decides what is heard, when and from where. audio.js plays it.
    //
    // A VOICE IS A LIST OF LAYERS, and each layer is either a sine `tone` at
    // `hz` or `noise` through a filter of that type at `hz` with Q `q`.
    // Either may glide to `to` hertz over `glide` seconds. Each rises over
    // `attack` seconds, from `at` seconds into the voice, and falls away
    // with the time constant `decay` (about seven of them to silence).
    //
    // A LAYER'S `gain` IS ITS LOUDNESS, as an RMS level, whatever its
    // filter's width: audio.js divides a noise layer by how much of the
    // spectrum its filter passes (sound.js noiseShare). High Water found the
    // hard way that otherwise a filter's width decides loudness and the gain
    // number decides nearly nothing.
    //
    // EVERY FILTER'S Q IS SET HERE, never left to the browser's default,
    // which rings. A LOWPASS'S Q IS IN DECIBELS in Web Audio: -3 is flat, no
    // peak at all (Butterworth), and 0 already peaks. A bandpass's is a
    // plain ratio, and under 1 is broad.
    //
    // A PHONE PLAYS ALMOST NOTHING UNDER ABOUT 500 HERTZ, so every deep voice
    // carries a layer in the middle (marked "phone") that a handset can play.
    sound: {
        // How loud it all is, and the moment ahead of the audio clock a cue
        // is scheduled at (a change at currentTime is already in the past).
        master: 0.5,
        ahead: 0.02,
        // How fast the master follows a silence (seconds, a time constant),
        // and how long after it has gone quiet the audio is put to sleep, so
        // a paused game or a muted one costs no battery.
        fade: 0.04,
        overFade: 0.5,
        sleepAfter: 0.6,
        // At most this many voices sound at once. A voice marked `keep`
        // (the visitor's own shots, a titan's footfall, a blast) always
        // plays. Past the cap, the rest wait for room.
        cap: 40,
        mobileCap: 24,
        // Meters a second.
        speed: 343,
        // The distance a voice is at its full level unless it says, and how
        // its level falls past that (1 is the inverse distance law).
        ref: 120,
        rolloff: 1,
        // Never all the way to one ear.
        pan: { width: 0.75 },
        // The air's lowpass: `near` hertz at `at` meters, falling with the
        // distance to the power `power`, and never under `floor`.
        air: { near: 9000, at: 60, power: 0.9, floor: 650, q: -3 },
        // The share sent to the echo grows from a voice's own `wet` toward
        // `far`, reached at `at` meters.
        wet: { far: 0.7, at: 700 },
        // The echo off the city: a made-up room, decaying noise darkening
        // as it falls (audio.js reverbOf). Shorter on a phone.
        reverb: { seconds: 2.4, mobileSeconds: 1.6, predelay: 0.03, bright: 0.55, dark: 0.06, level: 0.55 },
        // A limiter on the way out, so the moments when everything lands at
        // once cannot clip.
        limiter: { threshold: -10, knee: 6, ratio: 12, attack: 0.003, release: 0.25 },
        // THE SETTING'S OWN BUS (round 2): the neighbors, the howitzers,
        // the salvos and flyovers, the city falling, the thunder. It is
        // quieter than the visitor's own sounds by `setting`, and it steps
        // back with the bed while the visitor fires: the background's
        // manners (PRD 7.3).
        setting: 0.6,
        // UNDER CALMER EFFECTS the loudest bangs (each voice marked `loud`)
        // are softened by this much, as the flashes and the shake are.
        calm: 0.6,
        // A moving sound (an aircraft, a thrown boulder) is placed every
        // `step` seconds along its way, and its pitch rises coming and falls
        // going by `doppler` of what the speed of sound would really do,
        // and never past `most` either way.
        path: { step: 0.15, most: 1.8 },
        // The low-health alarm sounds as the emplacement falls through this
        // share of its health, the moment the HUD turns red (hud.js
        // low-health), and not again until it has been repaired above.
        alarm: { below: 0.25 },
        // The thunder's bearing, drawn either side of straight out, in
        // radians. Its distance is the lightning's own range.
        thunder: { bearing: 1.1 },
        // An air strike's aircraft are followed from the call until this many
        // seconds after it lands, by which time they are long gone.
        strike: { after: 4 },

        // THE BED: wind and a far rumble, under everything. The wind rises
        // with the storm, and the whole bed steps back while the visitor
        // fires (`duck`, released over `release` seconds), so the
        // background is always quieter than the visitor (PRD 7.3).
        //
        // STEVE'S QA OF ROUND 1 (2026-11-25): "a loud wooshing sound... a
        // little too loud and constant." Measured as the ear hears it
        // (A-weighted), the storm's wind at the top of a gust was only 5
        // decibels under one round of the gun, because the gun's weight is
        // a thump far below what a laptop's speakers or an ear make much
        // of, and the wind sat right where both are keenest. And two slow
        // swells never let it rest. So the wind is about 10 decibels
        // quieter at a gust's top, and it GUSTS: one at a time, from a
        // random schedule, with lulls between where it falls to `floor` of
        // that (sound.js nextGust). tests/titan-sound measures it A-weighted.
        bed: {
            wind: {
                // The wind's level at the top of a gust, calm and storm.
                calm: 0.018,
                storm: 0.045,
                // Two broad bands, the second fainter: a wind, not a hiss.
                // Nothing over two kilohertz (High Water's hiss).
                bands: [{ hz: 420, q: 0.6, gain: 1 }, { hz: 950, q: 0.8, gain: 0.45 }],
                // Each gust waits a lull, rises, holds and falls, all in
                // seconds drawn between the two numbers, to a peak share of
                // the level. `ahead` is how far ahead they are scheduled.
                gusts: { floor: 0.3, peak: [0.7, 1], lull: [4, 12], rise: [1.5, 3], hold: [0.5, 2.5], fall: [3, 6], ahead: 30 }
            },
            rumble: { level: 0.04, hz: 110, q: -3 },
            duck: 0.5,
            release: 0.6,
            attack: 0.06,
            // How slowly the wind and the rumble follow the storm (seconds,
            // a time constant).
            swell: 0.8,
            // The visitor counts as firing for this long after a round.
            firing: 0.15,
            // A TITAN FALLING (Steve, 2026-11-25): the bed and the setting
            // step back to `duck` of themselves for `hold` seconds from the
            // moment it dies, long enough for its cry and its body landing
            // to be heard over nothing else, even from the field's far end.
            fall: { duck: 0.35, hold: 5 },
            // A change in the bed's levels smaller than this is not sent,
            // so a steady storm does not hand the audio thread a new event
            // every frame.
            still: 0.002
        },

        voices: {
            // THE MACHINE GUN: a low chug, not a hiss (PRD 17.5), because ten
            // of it a second is the sound most at risk of tiring the ear. A
            // thump that drops in pitch, the blast's chest, a body in the
            // middle (phone), and the faintest crack. tests/titan-audio
            // measures its energy over two kilohertz from the filters.
            gun: {
                bus: 'gun', keep: true, gap: 0, wet: 0.12,
                vary: { pitch: 0.04, level: 0.12 },
                layers: [
                    { tone: true, hz: 150, to: 55, glide: 0.045, gain: 0.5, attack: 0.002, decay: 0.05 },
                    { noise: 'lowpass', hz: 420, q: -3, gain: 0.3, attack: 0.001, decay: 0.045 },
                    { noise: 'bandpass', hz: 900, q: 0.9, gain: 0.2, attack: 0.001, decay: 0.03 },
                    { noise: 'bandpass', hz: 1600, q: 1, gain: 0.07, attack: 0.0005, decay: 0.012 }
                ]
            },
            // A rocket leaving the rail: a thump and a rising rush.
            rocket: {
                bus: 'gun', keep: true, gap: 0, wet: 0.2,
                vary: { pitch: 0.05, level: 0.08 },
                layers: [
                    { tone: true, hz: 90, to: 60, glide: 0.08, gain: 0.4, attack: 0.002, decay: 0.07 },
                    { noise: 'bandpass', hz: 500, to: 1500, glide: 0.45, q: 1.1, gain: 0.3, attack: 0.04, decay: 0.22 },
                    { noise: 'lowpass', hz: 300, q: -3, gain: 0.24, attack: 0.01, decay: 0.25 }
                ]
            },
            // A round on stone, out on the field: a chip and a knock. Small,
            // late and dull from far off.
            stone: {
                bus: 'world', gap: 0.05, ref: 120, wet: 0.25,
                vary: { pitch: 0.08, level: 0.2 },
                layers: [
                    { noise: 'bandpass', hz: 1250, q: 1.1, gain: 0.26, attack: 0.0005, decay: 0.018 },
                    { noise: 'bandpass', hz: 520, q: 0.9, gain: 0.26, attack: 0.001, decay: 0.035 }
                ]
            },
            // A weak point hit: THE STONE CRACKING, heard from the titan with
            // its chip and as late (Steve's QA, 2026-11-27: "the sound of
            // bullets hitting a titan sounds like a high-pitched ding or beep
            // - could we either change or remove that sound?"). It was the
            // reticle's mark, two tones a fifth apart at the seat, a ding at
            // eight a second along a held seam. Now no tone at all: a knock
            // under the chip, a split in the middle, a little grit over it,
            // deeper and heavier than a round on plain stone, no more than
            // about eight a second. The reticle still shows the mark.
            crack: {
                bus: 'world', gap: 0.12, ref: 140, wet: 0.3,
                vary: { pitch: 0.1, level: 0.15 },
                layers: [
                    { noise: 'lowpass', hz: 240, q: -3, gain: 0.3, attack: 0.001, decay: 0.06 },
                    { noise: 'bandpass', hz: 560, q: 0.8, gain: 0.3, attack: 0.0008, decay: 0.045 },
                    { noise: 'bandpass', hz: 950, q: 0.9, gain: 0.1, attack: 0.0005, decay: 0.02 }
                ]
            },
            // A round into the ground.
            dirt: {
                bus: 'world', gap: 0.07, ref: 120, wet: 0.2,
                vary: { pitch: 0.08, level: 0.2 },
                layers: [
                    { noise: 'bandpass', hz: 340, q: 0.8, gain: 0.26, attack: 0.001, decay: 0.05 },
                    { noise: 'bandpass', hz: 700, q: 0.9, gain: 0.12, attack: 0.001, decay: 0.03 }
                ]
            },
            // A rocket's blast: a drop into the depths, a roar that darkens,
            // a crack, and debris in the middle (phone).
            blast: {
                bus: 'world', keep: true, gap: 0, ref: 220, wet: 0.45,
                vary: { pitch: 0.06, level: 0.08 },
                layers: [
                    { tone: true, hz: 75, to: 32, glide: 0.3, gain: 0.7, attack: 0.004, decay: 0.35 },
                    { noise: 'lowpass', hz: 1600, to: 220, glide: 0.5, q: -3, gain: 0.5, attack: 0.002, decay: 0.4 },
                    { noise: 'bandpass', hz: 1000, q: 0.8, gain: 0.22, attack: 0.001, decay: 0.05 },
                    { noise: 'bandpass', hz: 520, q: 0.7, gain: 0.28, at: 0.06, attack: 0.02, decay: 0.5 }
                ]
            },
            // A TITAN'S FOOT COMING DOWN, the sound that sells the scale: a
            // sub-bass drop, the ground's rumble, a crunch (phone), and
            // debris settling after. A Walker (`size.of` meters tall) is the
            // reference. Taller is louder and deeper.
            footfall: {
                bus: 'world', keep: true, gap: 0, ref: 260, wet: 0.5,
                vary: { pitch: 0.05, level: 0.1 },
                size: { of: 100, louder: 0.6, deeper: 0.3 },
                layers: [
                    { tone: true, hz: 44, to: 27, glide: 0.5, gain: 0.8, attack: 0.02, decay: 0.55 },
                    { noise: 'lowpass', hz: 150, q: -3, gain: 0.55, attack: 0.03, decay: 0.7 },
                    { noise: 'bandpass', hz: 480, q: 0.8, gain: 0.3, attack: 0.008, decay: 0.16 },
                    { noise: 'bandpass', hz: 900, q: 0.9, gain: 0.11, at: 0.09, attack: 0.03, decay: 0.35 }
                ]
            },
            // A belt going in: three clacks.
            reload: {
                bus: 'gun', gap: 0, wet: 0.05,
                vary: { pitch: 0.03, level: 0.05 },
                layers: [
                    { noise: 'bandpass', hz: 1500, q: 1.4, gain: 0.2, attack: 0.0005, decay: 0.015 },
                    { noise: 'bandpass', hz: 1100, q: 1.2, gain: 0.17, at: 0.11, attack: 0.0005, decay: 0.02 },
                    { noise: 'bandpass', hz: 700, q: 1, gain: 0.17, at: 0.24, attack: 0.001, decay: 0.03 }
                ]
            },
            // And the bolt run home.
            reloaded: {
                bus: 'gun', gap: 0, wet: 0.08,
                vary: { pitch: 0.03, level: 0.05 },
                layers: [
                    { noise: 'bandpass', hz: 850, q: 1.1, gain: 0.28, attack: 0.001, decay: 0.035 },
                    { tone: true, hz: 180, to: 120, glide: 0.04, gain: 0.28, attack: 0.002, decay: 0.05 }
                ]
            },

            // ---- Round 2: the titans ----------------------------------------
            //
            // A TITAN'S VOICE is made of a buzz shaped by its throat: two
            // sawtooth tones each through a resonant band (a formant), a
            // rasp of noise, all trembling at about 27 times a second (the
            // growl), over a sub-bass body. Taller is deeper and louder.
            // THE RISKIEST SOUNDS IN THE GAME: a made-up roar can easily come
            // out comic, and only an ear can say.

            // Its call, as it stands up out of the ground (`risen`).
            roar: {
                bus: 'world', keep: true, gap: 0, ref: 420, wet: 0.55, loud: true,
                vary: { pitch: 0.06, level: 0.08 },
                size: { of: 100, louder: 0.5, deeper: 0.35 },
                layers: [
                    { tone: true, wave: 'sawtooth', hz: 62, to: 48, glide: 1.6, through: { type: 'bandpass', hz: 380, q: 1.6 }, gain: 0.32, attack: 0.35, hold: 0.9, decay: 0.6, vibrato: { hz: 5.5, cents: 25 }, tremolo: { hz: 27, depth: 0.35 } },
                    { tone: true, wave: 'sawtooth', hz: 63, to: 49, glide: 1.6, through: { type: 'bandpass', hz: 820, q: 2.2 }, gain: 0.16, attack: 0.35, hold: 0.9, decay: 0.6, tremolo: { hz: 27, depth: 0.3 } },
                    { noise: 'bandpass', hz: 650, q: 1.2, gain: 0.18, attack: 0.3, hold: 0.9, decay: 0.6, tremolo: { hz: 31, depth: 0.5 } },
                    { tone: true, hz: 48, to: 36, glide: 1.5, gain: 0.4, attack: 0.4, hold: 0.8, decay: 0.7 }
                ]
            },
            // Its fist going up for a blow (`windup`): a grunt, and the rush
            // of the arm rising. Every few seconds at the line, so short.
            heave: {
                bus: 'world', gap: 0, ref: 300, wet: 0.45,
                vary: { pitch: 0.06, level: 0.1 },
                size: { of: 100, louder: 0.5, deeper: 0.35 },
                layers: [
                    { tone: true, wave: 'sawtooth', hz: 55, to: 70, glide: 0.5, through: { type: 'bandpass', hz: 420, q: 1.4 }, gain: 0.16, attack: 0.2, hold: 0.2, decay: 0.3, tremolo: { hz: 24, depth: 0.3 } },
                    { noise: 'bandpass', hz: 300, to: 900, glide: 1, q: 0.9, gain: 0.16, attack: 0.5, decay: 0.35 }
                ]
            },
            // The blow landing on the emplacement (`strike`), at the seat:
            // the hardest sound there is, and the gun's shield ringing.
            blow: {
                bus: 'world', keep: true, gap: 0, wet: 0.4, loud: true,
                vary: { pitch: 0.05, level: 0.05 },
                layers: [
                    { tone: true, hz: 58, to: 26, glide: 0.5, gain: 0.85, attack: 0.004, decay: 0.5 },
                    { noise: 'lowpass', hz: 1400, to: 180, glide: 0.7, q: -3, gain: 0.6, attack: 0.002, decay: 0.55 },
                    { noise: 'bandpass', hz: 1050, q: 0.9, gain: 0.3, attack: 0.001, decay: 0.06 },
                    { noise: 'bandpass', hz: 600, q: 0.8, gain: 0.3, at: 0.12, attack: 0.05, decay: 0.8 },
                    { tone: true, wave: 'triangle', hz: 233, to: 210, glide: 0.6, gain: 0.07, attack: 0.002, decay: 0.9 }
                ]
            },
            // A LOSS'S MOUNT GIVING WAY under the gun (TASKS T9c): steel
            // shearing (a grinding band that falls), the gun's weight coming
            // down on it a beat later (a low thud), and the earth settling.
            mount: {
                bus: 'world', keep: true, gap: 0, wet: 0.45, loud: true,
                vary: { pitch: 0.04, level: 0.05 },
                layers: [
                    { noise: 'bandpass', hz: 900, to: 320, glide: 0.5, q: 2.5, gain: 0.32, attack: 0.01, decay: 0.55, tremolo: { hz: 23, depth: 0.7 } },
                    { tone: true, wave: 'triangle', hz: 140, to: 90, glide: 0.4, gain: 0.12, attack: 0.02, decay: 0.5 },
                    { tone: true, hz: 52, to: 30, glide: 0.35, gain: 0.8, at: 0.22, attack: 0.004, decay: 0.45 },
                    { noise: 'lowpass', hz: 900, to: 160, glide: 0.8, q: -3, gain: 0.5, at: 0.22, attack: 0.003, decay: 0.9 }
                ]
            },
            // A LOST RUN'S LAST SOUND (TASKS T9c): a titan's foot coming down
            // on the camera, heard from under it. The weight, very low and
            // long; the ground giving under it; and a short crack, the lens.
            stomp: {
                bus: 'world', keep: true, gap: 0, wet: 0.35, loud: true,
                vary: { pitch: 0.03, level: 0.04 },
                layers: [
                    { tone: true, hz: 40, to: 22, glide: 0.7, gain: 0.95, attack: 0.003, decay: 1.1 },
                    { noise: 'lowpass', hz: 700, to: 110, glide: 0.6, q: -3, gain: 0.65, attack: 0.002, decay: 1.2 },
                    { noise: 'bandpass', hz: 520, q: 0.9, gain: 0.32, attack: 0.004, decay: 0.45 },
                    { noise: 'bandpass', hz: 2400, q: 1.6, gain: 0.22, attack: 0.0005, decay: 0.07 }
                ]
            },
            // THE LINE'S SIREN as the Apex breaks ground (config `entrance`):
            // two long wails, rising and falling, from along the line.
            siren: {
                bus: 'world', keep: true, gap: 0, ref: 200, wet: 0.6, loud: true,
                vary: { pitch: 0, level: 0 },
                layers: [
                    { tone: true, wave: 'triangle', hz: 300, to: 720, glide: 1.6, gain: 0.16, attack: 0.4, hold: 1.4, decay: 1.4 },
                    { tone: true, wave: 'sawtooth', hz: 300, to: 720, glide: 1.6, through: { type: 'bandpass', hz: 900, q: 1.2 }, gain: 0.05, attack: 0.4, hold: 1.4, decay: 1.4 },
                    { tone: true, wave: 'triangle', hz: 300, to: 720, glide: 1.6, gain: 0.15, at: 3.2, attack: 0.4, hold: 1.4, decay: 1.8 }
                ]
            },
            // Brought to a knee (`stagger`): a groan, and stone grinding.
            groan: {
                bus: 'world', gap: 0, ref: 350, wet: 0.5,
                vary: { pitch: 0.06, level: 0.08 },
                size: { of: 100, louder: 0.5, deeper: 0.35 },
                layers: [
                    { tone: true, wave: 'sawtooth', hz: 55, to: 38, glide: 1.2, through: { type: 'bandpass', hz: 320, q: 1.5 }, gain: 0.26, attack: 0.25, hold: 0.4, decay: 0.7, tremolo: { hz: 22, depth: 0.4 } },
                    { noise: 'bandpass', hz: 420, q: 1, gain: 0.2, attack: 0.2, hold: 0.5, decay: 0.6, tremolo: { hz: 13, depth: 0.6 } }
                ]
            },
            // Its death cry (`death`): a long call that falls away.
            death: {
                bus: 'world', keep: true, gap: 0, ref: 420, wet: 0.6, loud: true,
                vary: { pitch: 0.05, level: 0.05 },
                size: { of: 100, louder: 0.5, deeper: 0.35 },
                layers: [
                    { tone: true, wave: 'sawtooth', hz: 70, to: 30, glide: 2.2, through: { type: 'bandpass', hz: 400, to: 250, q: 1.6 }, gain: 0.3, attack: 0.2, hold: 1, decay: 1, vibrato: { hz: 4, cents: 40 }, tremolo: { hz: 25, depth: 0.35 } },
                    { tone: true, wave: 'sawtooth', hz: 71, to: 31, glide: 2.2, through: { type: 'bandpass', hz: 900, to: 500, q: 2 }, gain: 0.12, attack: 0.2, hold: 1, decay: 1 },
                    { noise: 'bandpass', hz: 600, q: 1.1, gain: 0.16, attack: 0.2, hold: 1, decay: 0.9, tremolo: { hz: 29, depth: 0.5 } }
                ]
            },
            // And the body coming down, as long after the cry as the fall
            // takes (config `fall.seconds`): a bigger footfall, and stone
            // crumbling for a while after (phone).
            fall: {
                bus: 'world', keep: true, gap: 0, ref: 300, wet: 0.55, loud: true,
                vary: { pitch: 0.05, level: 0.05 },
                size: { of: 100, louder: 0.6, deeper: 0.3 },
                layers: [
                    { tone: true, hz: 40, to: 22, glide: 0.8, gain: 0.9, attack: 0.03, decay: 0.8 },
                    { noise: 'lowpass', hz: 180, q: -3, gain: 0.65, attack: 0.05, decay: 1.1 },
                    { noise: 'bandpass', hz: 480, q: 0.8, gain: 0.34, attack: 0.01, decay: 0.25 },
                    { noise: 'bandpass', hz: 750, q: 0.9, gain: 0.2, at: 0.15, attack: 0.1, hold: 0.6, decay: 0.8, tremolo: { hz: 11, depth: 0.6 } }
                ]
            },
            // The ground shaking as one climbs out (`rise`), for as long as
            // the climb takes (`sustain`), with gravel (phone).
            rumble: {
                bus: 'world', keep: true, gap: 0, ref: 320, wet: 0.5, sustain: true,
                vary: { pitch: 0.05, level: 0.05 },
                size: { of: 100, louder: 0.5, deeper: 0.2 },
                layers: [
                    { noise: 'lowpass', hz: 120, q: -3, gain: 0.45, attack: 1.2, decay: 1, tremolo: { hz: 7, depth: 0.35 } },
                    { noise: 'bandpass', hz: 420, q: 0.9, gain: 0.13, attack: 1.5, decay: 1, tremolo: { hz: 9, depth: 0.5 } },
                    { tone: true, hz: 34, gain: 0.3, attack: 1.5, decay: 1 }
                ]
            },
            // The ground breaking as it climbs (`breach`, each moment): a
            // crack, a thump, and rubble falling back (phone).
            breach: {
                bus: 'world', gap: 0, ref: 320, wet: 0.5,
                vary: { pitch: 0.07, level: 0.1 },
                size: { of: 100, louder: 0.5, deeper: 0.2 },
                layers: [
                    { noise: 'bandpass', hz: 900, q: 0.9, gain: 0.28, attack: 0.001, decay: 0.05 },
                    { noise: 'bandpass', hz: 450, q: 0.8, gain: 0.3, attack: 0.01, decay: 0.3 },
                    { tone: true, hz: 50, to: 30, glide: 0.4, gain: 0.5, attack: 0.01, decay: 0.4 },
                    { noise: 'bandpass', hz: 700, q: 1, gain: 0.12, at: 0.2, attack: 0.1, decay: 0.6, tremolo: { hz: 14, depth: 0.6 } }
                ]
            },

            // ---- Round 2: rubble ---------------------------------------------

            // A boulder thrown (`throw`): the titan's grunt and the rush of it.
            hurl: {
                bus: 'world', gap: 0, ref: 300, wet: 0.45,
                vary: { pitch: 0.06, level: 0.1 },
                size: { of: 100, louder: 0.5, deeper: 0.3 },
                layers: [
                    { noise: 'bandpass', hz: 350, to: 700, glide: 0.6, q: 1, gain: 0.25, attack: 0.15, decay: 0.3 },
                    { tone: true, wave: 'sawtooth', hz: 60, through: { type: 'bandpass', hz: 400, q: 1.5 }, gain: 0.12, attack: 0.1, decay: 0.3, tremolo: { hz: 24, depth: 0.3 } }
                ]
            },
            // THE BOULDER COMING IN (`rock`): it follows the boulder along
            // its arc from the hand to the berm, louder and brighter as it
            // comes, tumbling, and higher in pitch while it closes.
            incoming: {
                bus: 'world', keep: true, gap: 0, ref: 120, wet: 0.3, sustain: true, doppler: 0.5,
                vary: { pitch: 0.05, level: 0.05 },
                layers: [
                    { noise: 'bandpass', hz: 480, q: 1.1, gain: 0.28, attack: 0.3, decay: 0.15, tremolo: { hz: 3.5, depth: 0.4 } },
                    { noise: 'lowpass', hz: 200, q: -3, gain: 0.25, attack: 0.3, decay: 0.15 }
                ]
            },
            // Shot down in the air (`rock-shattered`), or pieces blown off a
            // titan by a rocket (sound.js): a crack, and pieces raining down.
            // `gap` makes one blast that reaches two titans one crack.
            shatter: {
                bus: 'world', keep: true, gap: 0.1, ref: 200, wet: 0.4,
                vary: { pitch: 0.06, level: 0.08 },
                layers: [
                    { noise: 'bandpass', hz: 1100, q: 0.9, gain: 0.3, attack: 0.001, decay: 0.04 },
                    { noise: 'bandpass', hz: 520, q: 0.8, gain: 0.26, attack: 0.005, decay: 0.25 },
                    { noise: 'bandpass', hz: 800, q: 1, gain: 0.12, at: 0.1, attack: 0.1, decay: 0.5, tremolo: { hz: 16, depth: 0.6 } }
                ]
            },
            // Landed on the line (`rock-landed`, when it did damage).
            impact: {
                bus: 'world', keep: true, gap: 0, ref: 200, wet: 0.45, loud: true,
                vary: { pitch: 0.06, level: 0.06 },
                layers: [
                    { tone: true, hz: 55, to: 28, glide: 0.4, gain: 0.75, attack: 0.004, decay: 0.45 },
                    { noise: 'lowpass', hz: 1000, to: 200, glide: 0.5, q: -3, gain: 0.55, attack: 0.002, decay: 0.5 },
                    { noise: 'bandpass', hz: 560, q: 0.8, gain: 0.3, at: 0.05, attack: 0.02, decay: 0.5 }
                ]
            },

            // ---- Round 2: the radio, the pickups, the alarm ----------------------

            // A call answered (`call`): the squelch, two rising beeps, and
            // the squelch again.
            radio: {
                bus: 'hud', gap: 0.2, wet: 0,
                vary: { pitch: 0, level: 0 },
                layers: [
                    { noise: 'bandpass', hz: 1500, q: 1.2, gain: 0.05, attack: 0.002, decay: 0.03 },
                    { tone: true, wave: 'triangle', hz: 880, gain: 0.06, at: 0.05, attack: 0.003, hold: 0.06, decay: 0.02 },
                    { tone: true, wave: 'triangle', hz: 1175, gain: 0.06, at: 0.14, attack: 0.003, hold: 0.07, decay: 0.02 },
                    { noise: 'bandpass', hz: 1500, q: 1.2, gain: 0.05, at: 0.24, attack: 0.002, decay: 0.04 }
                ]
            },
            // A call refused (`call`, not ok): two low beeps, falling.
            refused: {
                bus: 'hud', gap: 0.2, wet: 0,
                vary: { pitch: 0, level: 0 },
                layers: [
                    { tone: true, wave: 'triangle', hz: 440, gain: 0.06, attack: 0.003, hold: 0.07, decay: 0.02 },
                    { tone: true, wave: 'triangle', hz: 330, gain: 0.06, at: 0.13, attack: 0.003, hold: 0.1, decay: 0.03 }
                ]
            },
            // The repair (`repair-start`): a welder's crackle beside the gun
            // for as long as the repair takes.
            weld: {
                bus: 'gun', gap: 0, wet: 0.1, sustain: true, pan: 0.35,
                vary: { pitch: 0.04, level: 0.05 },
                layers: [
                    { noise: 'bandpass', hz: 1300, q: 1.5, gain: 0.07, attack: 0.05, decay: 0.1, tremolo: { hz: 17, depth: 0.8 } },
                    { noise: 'bandpass', hz: 650, q: 1, gain: 0.05, attack: 0.05, decay: 0.1, tremolo: { hz: 23, depth: 0.7 } }
                ]
            },
            // A weapon's icon out on the field (`icon-shown`).
            icon: {
                bus: 'hud', gap: 0.3, wet: 0,
                vary: { pitch: 0, level: 0 },
                layers: [
                    { tone: true, wave: 'triangle', hz: 784, gain: 0.06, attack: 0.003, decay: 0.15 },
                    { tone: true, wave: 'triangle', hz: 1175, gain: 0.05, at: 0.09, attack: 0.003, decay: 0.25 }
                ]
            },
            // Taken (`icon-taken`): three notes up, and the weapon going on.
            taken: {
                bus: 'hud', gap: 0.3, wet: 0,
                vary: { pitch: 0, level: 0 },
                layers: [
                    { tone: true, wave: 'triangle', hz: 659, gain: 0.06, attack: 0.003, decay: 0.1 },
                    { tone: true, wave: 'triangle', hz: 880, gain: 0.06, at: 0.07, attack: 0.003, decay: 0.1 },
                    { tone: true, wave: 'triangle', hz: 1319, gain: 0.05, at: 0.14, attack: 0.003, decay: 0.3 },
                    { noise: 'bandpass', hz: 900, q: 1, gain: 0.15, at: 0.25, attack: 0.001, decay: 0.03 }
                ]
            },
            // Back to the machine gun (`weapon`, mg).
            swap: {
                bus: 'gun', gap: 0.3, wet: 0.05,
                vary: { pitch: 0.03, level: 0.05 },
                layers: [
                    { noise: 'bandpass', hz: 800, q: 1, gain: 0.2, attack: 0.001, decay: 0.03 },
                    { tone: true, hz: 150, to: 110, glide: 0.05, gain: 0.2, attack: 0.002, decay: 0.05 },
                    { noise: 'bandpass', hz: 1200, q: 1.2, gain: 0.12, at: 0.12, attack: 0.001, decay: 0.02 }
                ]
            },
            // The belt run dry (`belt-empty`): a dry click.
            empty: {
                bus: 'gun', gap: 0.5, wet: 0,
                vary: { pitch: 0.03, level: 0.05 },
                layers: [
                    { noise: 'bandpass', hz: 1400, q: 1.6, gain: 0.15, attack: 0.0005, decay: 0.012 },
                    { noise: 'bandpass', hz: 900, q: 1.2, gain: 0.1, at: 0.03, attack: 0.0005, decay: 0.015 }
                ]
            },
            // The emplacement badly hurt (`damaged`, through `alarm.below`):
            // a two-tone alarm, three times, and then quiet. It never loops.
            alarm: {
                bus: 'hud', gap: 1, wet: 0,
                vary: { pitch: 0, level: 0 },
                layers: [
                    { tone: true, wave: 'triangle', hz: 660, gain: 0.07, attack: 0.005, hold: 0.22, decay: 0.03 },
                    { tone: true, wave: 'triangle', hz: 520, gain: 0.07, at: 0.3, attack: 0.005, hold: 0.22, decay: 0.03 },
                    { tone: true, wave: 'triangle', hz: 660, gain: 0.07, at: 0.6, attack: 0.005, hold: 0.22, decay: 0.03 },
                    { tone: true, wave: 'triangle', hz: 520, gain: 0.07, at: 0.9, attack: 0.005, hold: 0.22, decay: 0.03 },
                    { tone: true, wave: 'triangle', hz: 660, gain: 0.07, at: 1.2, attack: 0.005, hold: 0.22, decay: 0.03 },
                    { tone: true, wave: 'triangle', hz: 520, gain: 0.07, at: 1.5, attack: 0.005, hold: 0.22, decay: 0.03 }
                ]
            },

            // ---- Round 2: the air strike -------------------------------------

            // An aircraft going over: a roar that follows it, rising in
            // pitch coming and falling going. The strike's two, and the
            // background's pairs and flyovers on the setting's bus.
            jet: {
                bus: 'world', keep: true, gap: 0, ref: 300, wet: 0.4, sustain: true, doppler: 0.45,
                vary: { pitch: 0.05, level: 0.05 },
                layers: [
                    { noise: 'bandpass', hz: 700, q: 0.7, gain: 0.3, attack: 0.5, decay: 0.6 },
                    { noise: 'lowpass', hz: 300, q: -3, gain: 0.3, attack: 0.5, decay: 0.6 },
                    { noise: 'bandpass', hz: 1600, q: 1.4, gain: 0.06, attack: 0.5, decay: 0.6 }
                ]
            },
            // What they drop, each where the strike's blasts are drawn.
            bomb: {
                bus: 'world', keep: true, gap: 0, ref: 300, wet: 0.55, loud: true,
                vary: { pitch: 0.06, level: 0.06 },
                layers: [
                    { tone: true, hz: 60, to: 26, glide: 0.5, gain: 0.85, attack: 0.004, decay: 0.5 },
                    { noise: 'lowpass', hz: 1800, to: 200, glide: 0.8, q: -3, gain: 0.6, attack: 0.002, decay: 0.6 },
                    { noise: 'bandpass', hz: 950, q: 0.8, gain: 0.25, attack: 0.001, decay: 0.06 },
                    { noise: 'bandpass', hz: 500, q: 0.7, gain: 0.32, at: 0.08, attack: 0.03, decay: 0.7 }
                ]
            },

            // ---- Round 2: the setting (on its own, quieter bus) ----------------

            // A neighbor's gun on the line, or a helicopter's: a lighter
            // chug than the visitor's own.
            neighbor: {
                bus: 'setting', gap: 0.08, ref: 40, wet: 0.25,
                vary: { pitch: 0.06, level: 0.15 },
                layers: [
                    { tone: true, hz: 140, to: 60, glide: 0.04, gain: 0.35, attack: 0.002, decay: 0.04 },
                    { noise: 'lowpass', hz: 400, q: -3, gain: 0.2, attack: 0.001, decay: 0.04 },
                    { noise: 'bandpass', hz: 850, q: 0.9, gain: 0.2, attack: 0.001, decay: 0.03 }
                ]
            },
            // A howitzer on the flank, over the visitor's shoulder.
            //
            // STEVE'S QA OF ROUND 2 (2026-11-25): "a little high-pitched and
            // hollow. I'd expect a big cannon to have a deeper sounding
            // blast." As the ear hears it, it was centered near 1 kHz, about
            // where the machine gun is: its depth was a 50 Hz sine no
            // laptop or phone can play, and what was left was a band of
            // noise at 750 Hz, a hollow knock. Now its depth is HEARD: a
            // sawtooth whose harmonics at about 90 to 280 Hz make the ear
            // hear the deep note even where the speaker cannot play it, a
            // darker blast, the crack only a bite, and a low roll after.
            // About as loud as before. tests/titan-sound holds it deeper
            // than the machine gun as the ear hears it.
            howitzer: {
                bus: 'setting', keep: true, gap: 0.2, ref: 150, wet: 0.5, loud: true,
                vary: { pitch: 0.06, level: 0.08 },
                layers: [
                    { tone: true, hz: 55, to: 32, glide: 0.4, gain: 0.8, attack: 0.003, decay: 0.5 },
                    { tone: true, wave: 'sawtooth', hz: 46, to: 30, glide: 0.6, through: { type: 'lowpass', hz: 280, q: -3 }, gain: 0.5, attack: 0.003, decay: 0.35 },
                    { noise: 'lowpass', hz: 480, to: 120, glide: 0.8, q: -3, gain: 0.6, attack: 0.002, decay: 0.55 },
                    { noise: 'bandpass', hz: 1200, q: 0.5, gain: 0.1, attack: 0.0005, decay: 0.015 },
                    { noise: 'lowpass', hz: 200, q: -3, gain: 0.35, at: 0.12, attack: 0.15, decay: 0.9, tremolo: { hz: 5, depth: 0.4 } }
                ]
            },
            // A rocket of a salvo leaving the rails behind the line. Its
            // landing is the rocket's blast, on this bus.
            // A STAR SHELL BURSTING over the airfield (TASKS T9b): a crack,
            // a boom under it, and the stars' crackle as they burn.
            starburst: {
                bus: 'setting', keep: true, gap: 0, ref: 200, wet: 0.5,
                vary: { pitch: 0.08, level: 0.1 },
                layers: [
                    { noise: 'bandpass', hz: 2200, q: 0.9, gain: 0.35, attack: 0.001, decay: 0.06 },
                    { tone: true, hz: 70, to: 40, glide: 0.25, gain: 0.45, attack: 0.003, decay: 0.3 },
                    { noise: 'bandpass', hz: 3400, q: 1.2, gain: 0.12, at: 0.12, attack: 0.05, hold: 0.6, decay: 0.9, tremolo: { hz: 28, depth: 0.9 } }
                ]
            },
            launch: {
                bus: 'setting', gap: 0.1, ref: 150, wet: 0.35,
                vary: { pitch: 0.08, level: 0.1 },
                layers: [
                    { noise: 'bandpass', hz: 500, to: 1200, glide: 0.6, q: 1, gain: 0.25, attack: 0.05, decay: 0.35 },
                    { tone: true, hz: 90, to: 60, glide: 0.1, gain: 0.25, attack: 0.002, decay: 0.08 }
                ]
            },
            // A transport getting people out: low and slow.
            airliner: {
                bus: 'setting', keep: true, gap: 0, ref: 300, wet: 0.4, sustain: true, doppler: 0.4,
                vary: { pitch: 0.04, level: 0.05 },
                layers: [
                    { noise: 'bandpass', hz: 420, q: 0.8, gain: 0.25, attack: 0.8, decay: 0.8 },
                    { noise: 'lowpass', hz: 200, q: -3, gain: 0.25, attack: 0.8, decay: 0.8 },
                    { tone: true, hz: 900, gain: 0.015, attack: 0.8, decay: 0.8 }
                ]
            },
            // A tower in the city coming down, a kilometer and more away:
            // seconds late, and a long rolling fall.
            collapse: {
                bus: 'setting', keep: true, gap: 0, ref: 1000, wet: 0.7,
                vary: { pitch: 0.06, level: 0.08 },
                layers: [
                    { noise: 'lowpass', hz: 300, q: -3, gain: 0.5, attack: 0.8, hold: 2.5, decay: 2, tremolo: { hz: 4, depth: 0.4 } },
                    { noise: 'bandpass', hz: 500, q: 0.8, gain: 0.2, attack: 0.6, hold: 2, decay: 1.5, tremolo: { hz: 9, depth: 0.6 } }
                ]
            },
            // THE WARSHIP'S MAIN GUNS (Steve, 2026-11-25): deeper and longer
            // than a howitzer, its depth carried by harmonics a small
            // speaker can play (as the howitzer's is), heard two and a half
            // seconds after the flash, and rolling off the water.
            naval: {
                bus: 'setting', keep: true, gap: 0.25, ref: 600, wet: 0.6, loud: true,
                vary: { pitch: 0.06, level: 0.08 },
                layers: [
                    { tone: true, hz: 45, to: 26, glide: 0.5, gain: 0.85, attack: 0.004, decay: 0.6 },
                    { tone: true, wave: 'sawtooth', hz: 38, to: 24, glide: 0.8, through: { type: 'lowpass', hz: 240, q: -3 }, gain: 0.55, attack: 0.004, decay: 0.45 },
                    { noise: 'lowpass', hz: 420, to: 100, glide: 1, q: -3, gain: 0.6, attack: 0.003, decay: 0.8 },
                    { noise: 'bandpass', hz: 1000, q: 0.5, gain: 0.1, attack: 0.0005, decay: 0.02 },
                    { noise: 'lowpass', hz: 180, q: -3, gain: 0.4, at: 0.2, attack: 0.3, decay: 1.4, tremolo: { hz: 4, depth: 0.4 } }
                ]
            },
            // Its shells coming down in the city, more than a kilometer and
            // a half off: a crump, late and dull.
            shellfall: {
                bus: 'setting', gap: 0.15, ref: 1200, wet: 0.65, loud: true,
                vary: { pitch: 0.08, level: 0.1 },
                layers: [
                    { tone: true, hz: 40, to: 25, glide: 0.5, gain: 0.4, attack: 0.01, decay: 0.7 },
                    { noise: 'lowpass', hz: 300, q: -3, gain: 0.5, attack: 0.05, decay: 0.9, tremolo: { hz: 6, depth: 0.4 } },
                    { noise: 'bandpass', hz: 500, q: 0.8, gain: 0.18, attack: 0.01, decay: 0.5 }
                ]
            },
            // THE BOMBERS' DRONE, a kilometer up: many engines, two notes a
            // little apart beating slowly, followed across the sky as they
            // go (a share of the Doppler shift), and soft.
            drone: {
                bus: 'setting', keep: true, gap: 0, ref: 1200, wet: 0.5, sustain: true, doppler: 0.3,
                vary: { pitch: 0.04, level: 0.05 },
                layers: [
                    { tone: true, wave: 'sawtooth', hz: 58, through: { type: 'lowpass', hz: 260, q: -3 }, gain: 0.14, attack: 3, decay: 2, tremolo: { hz: 3.1, depth: 0.25 } },
                    { tone: true, wave: 'sawtooth', hz: 61, through: { type: 'lowpass', hz: 260, q: -3 }, gain: 0.1, attack: 3, decay: 2 },
                    { noise: 'bandpass', hz: 420, q: 0.7, gain: 0.05, attack: 3, decay: 2 }
                ]
            },
            // Thunder, from the lightning's own range: three to seven
            // seconds after the flash, rolling.
            thunder: {
                bus: 'setting', keep: true, gap: 0.5, ref: 1200, wet: 0.6, loud: true,
                vary: { pitch: 0.08, level: 0.15 },
                layers: [
                    { noise: 'lowpass', hz: 400, to: 120, glide: 3, q: -3, gain: 0.5, attack: 0.15, hold: 0.4, decay: 1.5, tremolo: { hz: 6, depth: 0.5 } },
                    { noise: 'bandpass', hz: 520, q: 0.8, gain: 0.18, attack: 0.05, decay: 0.8, tremolo: { hz: 9, depth: 0.6 } },
                    { tone: true, hz: 40, to: 28, glide: 1.5, gain: 0.35, attack: 0.3, decay: 1.5 }
                ]
            }
        }
    },

    render: {
        maxPixelRatio: 2,
        mobilePixelRatio: 1.5
    },
    // Overrides for the shared adaptive resolution part. None yet.
    quality: {},

    // ---- The gray-box loop and its QA states (qa.js) --------------------------

    loop: {
        kind: 'walker',
        lane: 3,
        // Seconds a titan stands at the line before the loop starts again.
        hold: 5
    },
    qa: {
        // Where `?stage=` holds a titan, by stage name. Each is inside its
        // stage and not on its edge, where a hair of rounding would name
        // the stage before.
        stage: { lights: 635, silhouette: 480, emerged: 375 },
        // The point in a stride a posed titan is frozen at.
        stride: 0.3,
        // `?strike`: how many seconds into a run it is called, unless the
        // address says, and how far out it is marked on an empty plain.
        strike: { start: 52, ahead: 300 },
        // `?weapon=`: how many seconds into a run it is put in hand, unless
        // the address says. Two titans are out by then on Medium.
        weapon: { start: 82 },
        // `?death=`: how far out the titan stands to die, and which blow
        // each death is (titans.js fallFor).
        death: {
            range: 200,
            blows: { head: { zone: 'head', cause: 'gun' }, knee: { zone: 'knee', cause: 'gun' }, blast: { zone: 'chest', cause: 'air' } }
        },
        // `?ending=`: how far out the titan a run is decided on stands, and
        // the blow that fells it (titans.js hurtTitan).
        // (`felled`: how many titans `?ending=lost` fells on its way to the
        // line falling, unless `&felled=` says, so it has a convoy.)
        ending: { range: 420, blow: { amount: Infinity, zone: 'head', cause: 'gun', side: 'L', away: 1 }, felled: 4 },
        // `?flash` with no number: how many seconds into a stroke of
        // lightning the moment is held. The flash is at its brightest.
        flash: 0.06,
        // `?fog=thin`: the fog pushed out to these two distances, for
        // setting beside the bank. It shows the whole city, and a titan
        // from the moment it sets out, which is what it costs.
        thin: { near: 250, far: 1900 }
    }
});

/**
 * The lightning's settings in the shape the shared part reads (High Water's):
 * a story's length under `storm.seconds`, the lightning under
 * `storm.lightning`, and the lens under `camera.fov`. A run has no fixed
 * length, and the part only uses it to clamp curves that here are flat.
 */
export const TITAN_LIGHTNING = Object.freeze({
    storm: Object.freeze({ seconds: 86400, lightning: TITAN_CONFIG.lightning }),
    camera: Object.freeze({ fov: TITAN_CONFIG.lens.wideFov })
});
