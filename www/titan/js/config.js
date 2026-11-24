// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * config.js - the game's one plain settings object.
 *
 * Working title Titan Defense (specs/titan). The visitor mans a gun on a
 * ridge and titans the size of skyscrapers walk out of the fog toward it.
 * Units are meters. The gun's pivot is the origin, the visitor looks down
 * the negative Z axis, +X is to their right, and the plain is at height zero.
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
        home: { path: '/' }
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
    lens: {
        wideFov: 60,
        tallFov: 66,
        minAcross: 33,
        near: 0.4,
        far: 3000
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
    fog: {
        near: 100,
        far: 600,
        color: 0xc9a074
    },

    // A titan's arrival, by its distance from the gun (PRD 8.3). It is
    // released at `release`, already walking and quite invisible. Its seams
    // begin to show at `seamGone` and count as the "lights" stage inside
    // `lights`. The body's first trace is at the fog's far distance,
    // `silhouette`. It has "emerged" at `emerged`, where its health bar will
    // appear. `seamFull` is where the seams reach full brightness.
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
        ease: 0.35,
        lift: 0.11,
        armSwing: 0.55,
        elbow: 0.28,
        lean: 0.07,
        roll: 0.035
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
        kinds: {
            walker: { height: 100, broad: 1, step: 32, stepSeconds: 4.0 },
            strider: { height: 115, broad: 0.82, step: 38, stepSeconds: 3.6 },
            brute: { height: 105, broad: 1.45, step: 28, stepSeconds: 4.6 },
            apex: { height: 160, broad: 1.1, step: 34, stepSeconds: 5.2 }
        },
        look: {
            stone: 0x4a403c,
            seam: 0xff8a3c,
            // The soft dark blot under each foot: its radius as a share of
            // the foot's length, its darkness on the ground, and the height
            // at which a lifted foot's blot has faded out.
            blot: { radius: 0.7, opacity: 0.42, fadeHeight: 9 }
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

    // Things whose size everybody knows (PRD 7.1). At T0 they are plain
    // boxes at their real sizes and places.
    world: {
        ground: { size: 7000, color: 0xa88560 },
        ridge: { top: 11.4, width: 700, depth: 40, front: -10, color: 0x86785f },
        parapet: { height: 0.85, front: -2.4, half: 2.6, thick: 0.6, color: 0x7a705f },
        highway: {
            range: 300, top: 12, deck: 2, width: 26, span: 1700,
            pierEvery: 42, pier: 3, color: 0x7f776b
        },
        // THE PYLONS STAND WHERE A TITAN EMERGES, not nearer. At 220 meters
        // the preview showed them drawn almost as tall as a titan at 380,
        // which says "a little bigger than a pylon". At 360 a titan walks
        // out of the fog among them and they reach its hip.
        pylons: {
            range: 360, height: 45, shaft: 4, arm: 26, every: 90,
            from: -405, to: 405, color: 0x6a655f
        },
        waterTower: { x: 158, z: -150, height: 40, tank: 10, radius: 9, leg: 2.2, color: 0x8d8478 },
        bus: { length: 12, width: 2.6, height: 3.2, color: 0xb9a05a },
        buses: [
            { x: -62, y: 12, z: -300, turn: 90 * DEG },
            { x: 118, y: 12, z: -300, turn: 90 * DEG },
            { x: 26, y: 0, z: -64, turn: 12 * DEG }
        ],
        // Two figures from the shared person part beside the gun. A person
        // next to a pylon next to a titan is the strongest scale cue there is.
        // The first stands close enough to straight ahead that a phone held
        // upright, which sees 33 degrees across, has a person in its frame.
        people: [
            { x: -1.9, z: -8.5, shirt: 0x5b6348, pants: 0x3f4433 },
            { x: 4.4, z: -9.5, shirt: 0x5b6348, pants: 0x3f4433 }
        ],
        // The far city, which the fog must hide completely during play.
        city: {
            range: 900, depth: 520, width: 2400, count: 110,
            minHeight: 50, maxHeight: 260, seed: 1954, color: 0x5d5650
        }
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
    // higher than the tallest titan's head at the fog line, and only then
    // climbs to `zenith` by `zenithAt`.
    sky: {
        radius: 2500,
        flatTo: 25,
        zenithAt: 75,
        zenith: 0x74605c
    },

    // ---- The gun --------------------------------------------------------------

    // T0 has no rules: the gun fires plain tracers that hit nothing.
    gun: {
        roundsPerSecond: 10,
        maxPerFrame: 3,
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

    // ---- Input ----------------------------------------------------------------

    aim: {
        // Radians per pixel of mouse or finger travel.
        mouse: 0.0016,
        touch: 0.0042,
        // Keys: radians per second at full rate, and the seconds it takes a
        // held key to reach it, so a tap is a nudge and a hold is a sweep.
        keyRate: 1.05,
        keyRamp: 0.5,
        keyFloor: 0.12
    },

    // ---- Rendering --------------------------------------------------------------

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
        stride: 0.3
    }
});
