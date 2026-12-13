// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * config.js - the night's one plain settings object.
 *
 * The campfire (specs/nightmare, a working folder name). The visitor sits at
 * a fire in deep woods with a flashlight and never leaves the seat. Carved
 * figures stand among the trees, and they cannot move while there is light
 * on them.
 *
 * Units are meters. The seat is the origin, the visitor faces the fire down
 * the negative Z axis, +X is to their right, and the ground is at height
 * zero. A bearing is measured from straight ahead, positive to the right, in
 * radians (the same frame as Ember Titans). A color is the color seen: this
 * scene uses no tone mapping (PLANNING 4.6).
 *
 * MILESTONE N0 IS THE LOOK PROOF'S STILLS (TASKS N0). Nothing here is played
 * yet. What is here answers one question by eye before anything is built on
 * the answer: does a carved figure, standing still in this light, raise a
 * hair? The numbers that answer hangs on are gathered first, under THE N0
 * NUMBERS, so a note on a still ("it is too dim at the edge") names one line.
 */

const DEG = Math.PI / 180;

export const NIGHTMARE_CONFIG = Object.freeze({
    site: {
        home: { path: '/' }
    },

    // ---- THE N0 NUMBERS ---------------------------------------------------

    // THE RULE'S ONE THRESHOLD (PLANNING 4.1): the light, as three.js
    // measures it arriving at a point, at or above which a figure there
    // cannot move. Chosen so a held figure is plainly lit, on a phone as
    // well as on a monitor in a dark room: weathered wood at exactly this
    // level draws at about 40 of 255 (light.js drawnLevel). The first
    // stills were made at 0.073, where the same figure drew at 24 and the
    // beam lit nothing a visitor would notice. EVERY LIGHT IS SOLVED FROM
    // THIS NUMBER, so raising it brightens the whole picture together.
    light: { hold: 0.185 },

    // THE FLASHLIGHT. A spotlight that goes where the view goes.
    //   hand      where it is held, from the eye, in the view's own frame
    //             (x right, y up, -z ahead). NOT AT THE EYE: every shadow a
    //             light at the eye casts is hidden behind the thing that
    //             casts it, so a flashlight there shows none (PLANNING 4.3).
    //   angle     the cone's half angle. penumbra is the share of it that is
    //             the soft edge, as three.js has it.
    //   reach     where the beam ends (three's cutoff distance). Well past
    //             where it holds, so the cutoff's own curve is gentle over
    //             the distances that matter. With the cutoff at 45 the beam
    //             needed twice the intensity to hold at 37 m, and a figure
    //             3 m away drew as a flat white shape (the first stills).
    //   decay     1, not the physical 2: at 2 a figure 30 m off is two
    //             hundred times dimmer than one 2 m off, and no screen shows
    //             both without a tone curve.
    //   intensity chosen with the threshold so the beam holds a figure out
    //             to about 37 m and lights one, more faintly, beyond.
    torch: {
        hand: { x: 0.22, y: -0.28, z: -0.1 },
        angle: 13 * DEG,
        penumbra: 0.35,
        reach: 60,
        decay: 1,
        intensity: 9.4,
        color: 0xfff0d6,
        // Whether a trunk or the tent between the flashlight and a figure
        // shelters it. ON EXACTLY WHEN THE BEAM'S SHADOWS ARE DRAWN, so what
        // looks lit is always what is held. One switch moves both.
        cover: true,
        shadow: { size: 1024, mobile: 512, near: 0.35, bias: -0.0012, normalBias: 0.03 }
    },

    // THE FIRE. A point of light a little above the stones, 1.8 m in front
    // of the seat. Its CIRCLE is designed and its intensity is solved from
    // it (light.js fireIntensity): the radius, from the fire, inside which
    // the fire alone holds a figure.
    //   circle.most   the radius with the fire full.
    //   circle.curve  how it falls with the fuel: under 1, so a half-fed
    //                 fire still holds most of its ground and the last of
    //                 it goes quickly.
    //   decay, cutoff a physical decay suits a fire, bright at the feet and
    //                 dim at the edge.
    //   flicker       the fast shimmer, picture only. Its `most` is the
    //                 largest share the light ever moves by, kept under the
    //                 tenth that would make it a flash (PRD 12).
    fire: {
        at: { x: 0, y: 0.35, z: -1.8 },
        circle: { most: 10, curve: 0.6 },
        decay: 2,
        cutoff: 14,
        color: 0xff9844,
        flicker: { most: 0.06, rates: [2.3, 3.7, 6.1], shares: [0.5, 0.3, 0.2] },
        // The flames, as they are drawn (fireview.js).
        flames: { count: 5, height: 0.62, radius: 0.16, spread: 0.13, colors: [0xffc45a, 0xff8a2a, 0xff5a1a] },
        stones: { count: 9, ring: 0.46, size: 0.17, color: 0x4b4a47 },
        logs: { count: 3, length: 0.62, radius: 0.055, color: 0x2e241c }
    },

    // THE NIGHT ROUND THE LIGHTS (PLANNING 4.5). A fill so low an unlit
    // figure is barely there, and a fade to black with distance, which is
    // three's fog set to pure black and measured from the eye. `sky` is the
    // dome behind the branches, a little paler than they are.
    night: {
        fill: { sky: 0x5a74b8, ground: 0x1c2233, intensity: 0.075 },
        fade: { near: 20, far: 90, color: 0x000000 },
        sky: { zenith: 0x070b14, horizon: 0x010203, radius: 120 },
        // The visitor's brightness scales the fill and the sky, nothing else.
        brightness: { least: 0.5, most: 2.2, start: 1 }
    },

    // THE SEAT AND THE LENS. The eye is a seated one, so a figure is looked
    // up at. A wide screen sees `wideFov` degrees top to bottom, and a tall
    // one opens to at most `tallFov` so it still sees `minAcross` side to
    // side (stage.js fovFor, the Titans').
    seat: {
        eyeHeight: 1.15,
        pitchUp: 60 * DEG,
        pitchDown: 50 * DEG
    },
    lens: { wideFov: 60, tallFov: 70, minAcross: 36, near: 0.05, far: 160 },

    // LOOKING ROUND (look.js, TASKS N1). The view turns all the way round
    // and never moves.
    //   mouse, touch  radians per pixel of travel. The finger's is what
    //                 Ember Titans came to after Steve's phone pass.
    //   keyRate       radians a second with a key held, reached over
    //                 `keyRamp` seconds from `keyFloor` of it, so a tap is
    //                 a nudge and a hold is a sweep. Nearly twice the
    //                 Titans': their gun covers a quarter turn, and this
    //                 view has the whole circle to cover.
    //   behind        looking behind: half a turn, eased over this long.
    aim: {
        mouse: 0.0016,
        touch: 0.00336,
        keyRate: 1.9,
        keyRamp: 0.45,
        keyFloor: 0.12,
        behind: { seconds: 0.33 }
    },

    // WHAT HANGS IN THE AIR (air.js, airview.js): dust that is only seen
    // in the beam, and a few moths that come to the light. Each is a point
    // whose brightness is the rule's own light at the place it is, and
    // whose color is that light's.
    //   dust     how many, on a desktop and on a phone, in a shell round the
    //            seat from `from` to `to` meters out and up to `height`,
    //            each drifting `drift` meters about its own spot.
    //   moths    how many keep to the beam, between `near` and `far` meters
    //            down it, and how many circle the fire. `flutter` is how
    //            far one darts, `rate` how fast, in turns a second, and
    //            `glow` the most of its light one shows: a moth is paler
    //            than the dust, or it is a white blot (the first sheet).
    //   glow     the light a point first shows at, and the light at which
    //            it is as bright as it gets. DUST ONLY SHOWS IN STRONG
    //            LIGHT, as it does: the first few meters of the beam and
    //            the air close round the fire. From zero, nearly every
    //            mote in the camp glowed faintly in the firelight, which
    //            is snow, not dust.
    air: {
        seed: 8128,
        dust: { count: 600, mobile: 300, from: 1.2, to: 9.5, height: 3.2, drift: 0.16, rate: 0.08, size: 0.008 },
        moths: { beam: 6, fire: 3, near: 1.4, far: 5, flutter: 0.2, rate: 2.6, size: 0.013, glow: 0.7, orbit: [0.5, 1.1], lift: [0.6, 1.5] },
        glow: { from: 1, full: 4 }
    },

    // ---- The place ----------------------------------------------------------

    // THE WOODS (woods.js). Bare trees in late autumn, so the leaves are on
    // the ground, where a step can be heard. No trunk stands inside
    // `clearing` meters of the seat. The near ring is drawn in full, the far
    // one as plain trunks, and since the seat never moves that is decided
    // once. `spacing` is the least distance between two trunks.
    woods: {
        seed: 20261212,
        clearing: 11,
        near: { to: 25, count: 64, spacing: 2.8 },
        far: { to: 60, count: 130, spacing: 4.8 },
        trunk: { radius: [0.17, 0.36], height: [13, 20] },
        variants: 4,
        // A BARE TREE (woods.js treeOf): a long trunk with nothing on it
        // but a few dead stubs, then limbs that fork `depth` times. Lengths
        // are shares of the tree's height and radii shares of the trunk's.
        //   trunk.share   how far up the first fork is, least and most.
        //   trunk.wander  how far the trunk strays, never in its first piece,
        //                 so the trunk the rule tests is the trunk drawn.
        //   spread        a limb's angle off its parent, in degrees.
        //   lift          how much every limb is bent back toward the sky.
        //   reference     the height and trunk radius the drawn tree is
        //                 built at. A trunk's own are a scale of it.
        tree: {
            trunk: { share: [0.36, 0.5], pieces: 3, taper: 0.3, wander: 0.012 },
            limbs: [2, 3],
            depth: 4,
            third: 0.25,
            length: 0.3,
            lengthRatio: 0.66,
            radiusRatio: 0.6,
            taper: 0.78,
            spread: [24, 46],
            lift: 0.22,
            stubs: { count: [2, 4], from: 0.1, length: [0.035, 0.08], radius: [0.16, 0.3], rise: [10, 40] },
            reference: { height: 16, radius: 0.26 }
        },
        sides: [7, 5, 4, 3, 3],
        bark: 0x74695c,
        ground: { radius: 90, color: 0x6e5a3c, litter: [0x7a6442, 0x5d4a30, 0x8a7048, 0x4f3f2a], repeat: 46 }
    },

    // THE CAMP. The tent stands behind the seat with its ridge running away
    // from the fire. It blocks the beam and not the fire (PRD decision 11).
    camp: {
        tent: {
            bearing: 180 * DEG, front: 3.5, length: 2.3, width: 2.2, ridge: 1.4,
            color: 0x8d916f, inside: 0x1b1f18
        },
        seat: { length: 1.5, radius: 0.2, color: 0x3b3027 },
        woodpile: { bearing: 38 * DEG, range: 1.75, logs: 10, length: 0.5, radius: 0.06, color: 0x5a4632 }
    },

    // ---- The figures ----------------------------------------------------------

    // A CARVED FIGURE (carving.js). Cut in flat facets, as if with an axe,
    // from weathered wood. `points` are where the light on it is measured
    // (heights, and the shoulders' half width). `cut` is how far, at most,
    // each corner of a block is pulled about, as a share of the block.
    figure: {
        height: 2.1,
        wood: 0xaaa293,
        dark: 0x5c5548,
        eye: 0xdfe6f2,
        cut: 0.11,
        points: { head: 1.93, shoulder: 1.64, half: 0.2 },
        // Nothing nearer than this while it is lit (PRD 4.7): the last
        // steps are always taken in the dark.
        reach: 1.2
    },

    // STAND-INS FOR THE PROOF. The flare and the lightning are N5's. Here
    // each is one light, so the stills can show a ring of figures and a
    // lightning frame (PRD 18).
    //   flare.reach   how far from under it the flare alone holds a figure.
    //                 Its intensity is solved from that, as the fire's is.
    //   flash.level   the light a full flash throws on everything.
    //   flash.skyGain how many times brighter the sky is in one.
    flare: { height: 25, color: 0xff4630, cutoff: 80, decay: 2, reach: 45 },
    flash: { color: 0xc8d4ff, bearing: -40 * DEG, elevation: 55 * DEG, level: 1.6, skyGain: 22 },

    // ---- The page -------------------------------------------------------------

    render: { maxPixelRatio: 2, mobilePixelRatio: 2 },
    // The shared adaptive resolution part's own defaults.
    quality: {},

    // THE LOOK PROOF'S FRAMES (TASKS N0, `?proof=1` to `6` on a local host,
    // qa.js). Each is where the view points, how the fire stands, and who is
    // out there. A figure is a bearing and a range from the seat, in degrees
    // and meters, and a pose. THE WOODS ARE SEEDED, so a trunk may stand on
    // any bearing: each figure is moved the least it takes to stand in the
    // open and be seen (qa.js stageProof), and with `follow` the view turns
    // by as much as its first figure was moved.
    qa: {
        home: { yaw: 0, pitch: -8, fuel: 0.85, figures: [] },
        proof: [
            // 1. At 30 m, in the beam.
            { name: 'thirty', follow: true, yaw: 18, pitch: 1, fuel: 0.7, figures: [{ bearing: 18, range: 30, pose: 'tilt' }] },
            // 2. At the fire's edge, by firelight: the beam is on the
            //    ground in front of it.
            { name: 'edge', follow: true, yaw: -140, pitch: -22, fuel: 1, figures: [{ bearing: -140, range: 9.1, pose: 'stand' }] },
            // 3. At 3 m, in the camp, as it is when the view is on it.
            { name: 'near', follow: true, yaw: 158, pitch: 13, fuel: 1, figures: [{ bearing: 158, range: 3, pose: 'lift' }] },
            // 4. At arm's length, in the beam alone: the glimpse (PRD 4.7).
            //    The view is turned and raised so that the BEAM, which comes
            //    from the hand, is on its face, and the flashlight is at half
            //    its strength (`dim`), as it is when it comes back.
            { name: 'glimpse', follow: true, yaw: 50.5, pitch: 38, fuel: 0, dim: 0.5, figures: [{ bearing: 60, range: 1.3, pose: 'reach' }] },
            // 5. The ring, under a flare.
            {
                name: 'ring', yaw: 0, pitch: -2, fuel: 0.35, flare: true,
                figures: [
                    { bearing: -24, range: 7.4, pose: 'stand' }, { bearing: 9, range: 9.2, pose: 'tilt' },
                    { bearing: 33, range: 6.6, pose: 'lift' }, { bearing: -52, range: 5.2, pose: 'tilt' },
                    { bearing: 78, range: 4.4, pose: 'stand' }, { bearing: 126, range: 3.6, pose: 'reach' },
                    { bearing: -110, range: 4.1, pose: 'lift' }, { bearing: -164, range: 3.2, pose: 'stand' },
                    { bearing: 172, range: 6.4, pose: 'tilt' }
                ]
            },
            // 6. Among the trees, in a flash of lightning.
            {
                name: 'flash', yaw: 62, pitch: 3, fuel: 0.5, flash: true,
                figures: [
                    { bearing: 44, range: 13.5, pose: 'stand' }, { bearing: 58, range: 19, pose: 'tilt' },
                    { bearing: 71, range: 12.2, pose: 'lean' }, { bearing: 83, range: 24, pose: 'stand' },
                    { bearing: 96, range: 15.5, pose: 'lift' }
                ]
            }
        ]
    }
});
