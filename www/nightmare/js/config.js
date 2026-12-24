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
        home: { path: '/' },
        // The working title, as a share names it.
        title: 'The Tree Line'
    },

    // WHAT A VISITOR CAN DO ABOUT THEM, AND WHAT MAKES THE CAMP A PLACE
    // (2026-12-13). Steve, after playing whole nights: "It's a little
    // repetitive. There just isn't much for the user to do, and the only
    // strategy that I can think of is making sure the wood lasts until
    // dawn. It has a creepy feel, but it just isn't very fun or
    // immersive." The light could only make one of them wait, so nothing a
    // visitor did ever made the night better, only less bad. Each of these
    // is one answer, and each can be switched off on a local address
    // (qa.js, `?stare=off` and so on) to play a night with and without it.
    //   stare   light KEPT on one wears it down until it goes back to the
    //           trees (`watch.stare`)
    //   kinds   they are not all alike (`watch.kinds`, each level's `cast`)
    //   brands  a burning stick thrown from the fire (`brand`)
    //   tremor  the flashlight is unsteady when one is close (`tremor`)
    //   hand    a hand puts the log on (`hand`)
    // And two of N5's, so a night can be had without either:
    //   flares  a red light over everything, a few times a night (`flare`)
    //   storm   the wind, the rain and the lightning (`weather`)
    // And two of N8's, in what is seen of them:
    //   shine   their eyes catch light too weak to hold them (`figure.shine`)
    //   lean    one behind a trunk looks round it (`watch.lean`)
    // And one of 2026-12-20's, in when they come:
    //   lull    with nobody coming, the next of them is not long (`watch.lull`)
    play: {
        stare: true, kinds: true, brands: true, tremor: true, hand: true, flares: true, storm: true, calls: true, alarms: true, heart: true,
        shine: true, lean: true, lull: true,
        // THE FRIGHT (2026-12-20, `scare`): a flashlight that falters, one
        // that runs, a grab that has to be shaken off, the lights giving
        // out while one of them burns (`strain`), and the night's own set
        // pieces, one to an hour.
        falter: true, rush: true, grabs: true, strain: true, pieces: true,
        // HOW THEY ARE FOUND (2026-12-23, evening: carving.js MAKES,
        // `watch.point`, `watch.crawl`, `watch.climb`, and the eyes that are
        // seen to come on a step, `figure.shine.lurch`). Each can be left
        // out on a local address (qa.js).
        makes: true, point: true, crawl: true, climb: true, lurch: true
    },

    // THE LANDSCAPE ROUND THE CAMP (2026-12-22), each part of which can be
    // left out on a local address to see the place without it (qa.js,
    // `?moon=off` and so on). None of it is any part of the rule of light.
    //   moon, clouds   what is over the trees (`horizon`)
    //   shrubs                the undergrowth out by the deep woods
    //                         (`woods.shrubs`)
    //   leaves                the dead leaves still on the near trees
    //                         (`woods.foliage`)
    scenery: { moon: true, clouds: true, shrubs: true, leaves: true },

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
        shadow: { size: 1024, mobile: 512, near: 0.35, bias: -0.0012, normalBias: 0.03 },
        // THE BEAM DRAWN IN (2026-12-20, light.js `focusOf`). While the
        // visitor is burning one of them the cone narrows to `angle` of
        // itself and is `gain` times as strong, over `ease` seconds, and
        // lets go as quickly. What it costs is everything the wider beam
        // was holding beside the one it is on.
        focus: { angle: 0.6, gain: 1.5, ease: 0.14 }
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
        // NEARER (Steve, 2026-12-20: "the figures look too small"). It was
        // ten meters, and a well fed fire kept every one of them a quarter
        // of the picture tall. At six and a half the ones it holds stand
        // five to eight meters from the seat and are half the picture. THE
        // CURVE IS FLATTER (it was 0.6), so a fire burning down gives its
        // ground up as late as it did: at a third of its wood the edge is
        // where it used to be.
        circle: { most: 6.5, curve: 0.4 },
        decay: 2,
        cutoff: 14,
        color: 0xff9844,
        flicker: { most: 0.06, rates: [2.3, 3.7, 6.1], shares: [0.5, 0.3, 0.2] },
        // What the hardest gust does to the flames: the share of their
        // height it takes, and how far it tips them.
        wind: { low: 0.22, lean: 40 * DEG },
        // And what a knock does (`watch.caller.draw`): the share of their
        // height that goes when the whole of the circle does.
        crouch: 0.75,
        // The flames, as they are drawn (fireview.js).
        flames: { count: 5, height: 0.62, radius: 0.16, spread: 0.13, colors: [0xffc45a, 0xff8a2a, 0xff5a1a] },
        // What they burn in (camp.js): the stones, with `soot` on the side
        // that faces the flames, the bed inside them, and the logs, black
        // where they meet and sawn at their far ends. THE BED IS NEARLY
        // BLACK: a hand under the light of a full fire, anything paler is
        // burned out to flat yellow (the first still).
        stones: { seed: 911, count: 9, ring: 0.46, size: 0.17, color: 0x5b5954, soot: 0x191715, ash: { height: 0.014, pale: 0x171412, dark: 0x0d0b0a } },
        logs: { count: 3, length: 0.62, radius: 0.055, color: 0x3a2d22, char: 0x120e0b, cut: 0x7d6544 },
        // The coals under the flames (fireview.js), from `hot` at the
        // middle of the bed to `dull` at its rim, where they are fewer. They
        // glow by what is left of the fire, `most` at its fullest, and
        // swell and sink by `share` of that, `rate` times a second: slow,
        // and never a flash.
        coals: { seed: 377, count: 46, spread: 0.34, size: [0.022, 0.06], hot: 0xffb347, warm: 0xe8480f, dull: 0x3a0d05, most: 1, rate: 0.3, share: 0.14 },
        // A LOG THAT LANDS IS SEEN TO LAND (TASKS N8): the flames jump by
        // `by` of their height and settle over `seconds`.
        leap: { by: 0.42, seconds: 0.9 },
        // WHAT COMES UP OFF THE FIRE (embers.js), picture only.
        //   count    embers rising when it is full, fewer as it burns down.
        //            Each lives `life` seconds, climbs `rise` meters and
        //            strays `stray` on the way. A gust carries them `drift`.
        //   sparks   thrown up all at once: `log` of them when a log lands,
        //            `stick` when a burning stick is pulled out or comes
        //            down. Each leaves at up to `up` and `aside` meters a
        //            second, and falls.
        //   colors   new, older, and nearly gone.
        embers: {
            seed: 5081, count: 24, mobile: 12, life: [1.4, 2.8], rise: [0.8, 2], from: 0.2, out: 0.16, stray: 0.15, drift: 1.1,
            size: 0.014, colors: [0xffd68a, 0xff8424, 0x9c2406],
            sparks: { most: 72, mobile: 40, log: 34, stick: 10, life: [0.45, 1.3], up: [0.7, 2.5], aside: 0.75, fall: 1.9, drag: 1.5 }
        }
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
        brightness: { least: 0.5, most: 2.2, start: 1, step: 0.05 },
        // THE LAST LIGHT (PRD 4.2). At dusk the same cold fill is this many
        // times stronger, the sky that many times brighter, and the fade to
        // black begins that much farther out, so the woods are dim and blue
        // and can be seen into. Night is all of it taken away (stage.js
        // setDusk). It holds nobody: the sky never counts (PRD 5.1).
        //
        // IT IS THE VERY LAST OF THE LIGHT (Steve, 2026-12-13: "I think we
        // can start the game off a little darker"). It was nine and
        // fourteen, a clear blue evening with a long way to go, and it
        // promised a wait. Now the night is plainly minutes off from the
        // first frame.
        dusk: { fill: 5, sky: 8, near: 34, far: 115 },
        // MORNING (PRD 4.6), once the night is won: the same fill and sky
        // fill again, far stronger, and nothing fades. It rises FROM the
        // last light, so each number here is at least dusk's. `tint` is
        // how far the fill's cold blue is taken toward `gray`.
        morning: {
            fill: 22, near: 70, far: 150, tint: 0.8, gray: 0xb9bfc7,
            // The sky itself, as it is drawn by full day: pale overhead
            // and paler behind the trunks.
            sky: { zenith: 0x9aa6b6, horizon: 0xcfc9bf },
            // THE SUN (2026-12-21, Steve: "the sun comes up"). It rises
            // behind the trees at `bearing`, from `from` under the horizon
            // to `to` over it as the day comes up, `out` meters off, and
            // is seen through the bare trees: a disc `size` across with a
            // glow `halo` times as wide. ITS LIGHT is the lightning's own
            // lamp, which the morning has no other use for, in the sun's
            // color and from where the sun is, at up to `light`.
            sun: {
                bearing: 62 * DEG, from: -5 * DEG, to: 10 * DEG, out: 150, size: 3.4 * DEG, halo: 5,
                color: 0xffe2b0, glow: 0xff9a4a, light: 1.25
            }
        }
    },

    // THE SKY OVER THE TREES (horizon.js, horizonview.js; Steve, 2026-12-22:
    // "clouds in the sky"). Everything here is past the last tree, and none
    // of it lights anything in the camp. (The mountains asked for with it
    // were taken out again on 2026-12-23: "Could we please remove the
    // mountains from the background?")
    horizon: {
        // THE MOON, WHICH IS WHAT THE CLOUDS ARE SEEN BY. The night's own
        // sky is under ten of 255 behind the treetops, and clouds put up
        // there without it were black on black.
        //   bearing, elevation  where it is: to the right of the fire, low
        //                  enough to be in the first picture of a night
        //                  (whose top is 22 degrees up) and among the
        //                  branches
        //   size           how wide its face is. A real one is half a
        //                  degree. This is a storybook's.
        //   seas, wane     how dark its seas are, and how far past full
        //   level          how bright its face is of its color, at a
        //                  brightness of one
        //   closes         how closed the sky is (`weather.cloud`) when it
        //                  begins to go and when it has gone
        //   glow           round it, over the clouds: `wide` times its face
        moon: {
            bearing: 25 * DEG, elevation: 17 * DEG, out: 140, size: 3.2 * DEG,
            color: 0xe6e2d2, seas: 0.34, wane: 0.5, level: 0.95, seed: 517, texels: 128, closes: [0.15, 0.75],
            glow: { wide: 9, color: 0x8fa3c8, level: 0.09, texels: 64 }
        },
        // THE CLOUDS: one picture on a ceiling over the whole of it, `high`
        // meters up overhead and down to `low` at its rim, going over
        // downwind.
        //   across         how many meters of ceiling the picture covers
        //                  before it begins again
        //   cells, octaves how many lumps across it are, and how fine it goes
        //   open, soft     how much sky is left between them, and how soft
        //                  their edges are
        //   most           how much of what is behind the thickest one hides
        //   dark, relief   how dark their middles are, and how much lighter
        //                  one side of a lump is than the other
        //   night          their color by the sky's own light, which the
        //                  last light and the lightning multiply
        //   moon           by the moon's: close to it, round it, and as far
        //                  from it as may be
        //   day            in a morning, warm toward the sun
        //   speed          meters a second, in still air and in the hardest
        //   start          how far over they have come when the page opens,
        //                  in meters. FOUND BY A SEARCH: the moon is in a
        //                  gap for the first picture of a night, with lit
        //                  cloud all round it, and it is most of a minute
        //                  before one goes over it.
        clouds: {
            seed: 90210, texels: 256, cells: 3, octaves: 5, across: 170, high: 92, low: 2, rim: 150, sides: 36,
            rings: [0.16, 0.34, 0.52, 0.68, 0.82, 0.92, 1],
            open: 0.47, soft: 0.14, most: 0.82, dark: 0.6, relief: 2.6,
            night: 0x0c1018,
            moon: { color: 0x9fb0d0, close: 0.14, within: 7 * DEG, round: 0.045, reach: 34 * DEG, far: 0.009 },
            day: { color: 0xa3a9b3, sun: 0xffcf9c, reach: 42 * DEG },
            speed: [1.2, 5], start: [160, 80]
        }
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
    //
    // THE VIEW ZOOMS (look.js, stage.js zoomedFov, Steve 2026-12-20). `min`
    // is the whole view, where every night begins. The wheel and a pinch
    // move it smoothly (`wheel` is how much one pixel of wheel multiplies
    // it by), plus and minus step through `stops`, and it glides to where
    // it was sent at `rate` a second. NOT AS FAR AS THE TITANS' THREE: the
    // far trees are a trunk and a first fork and the deep woods are a
    // picture, both made for this lens, and past two and a half the picture
    // is seen to be one.
    lens: {
        wideFov: 60, tallFov: 70, minAcross: 36, near: 0.05, far: 160,
        zoom: { min: 1, max: 2.5, stops: [1, 1.5, 2, 2.5], wheel: 0.002, rate: 10 }
    },

    // AN UNSTEADY HAND (2026-12-13). With one of them inside `from` meters
    // the flashlight begins to shake, and by `full` it shakes by `most`:
    // a few slow sines, as the fire's shimmer is, and never a jump. IT IS
    // THE BEAM ITSELF THAT MOVES, in the rule as on the stage (light.js
    // `beamOf`, stage.js `setSway`), so what is lit is still exactly what
    // is held. Not at all for a visitor who asks for less motion.
    tremor: { from: 8, full: 3, most: 0.8 * DEG, rates: [2.3, 3.7, 5.3], shares: [0.5, 0.3, 0.2] },

    // THE HAND THAT PUTS THE LOG ON (handview.js, 2026-12-13). Until now a
    // ring filled and the fire grew: nobody was seen to do anything. The
    // flashlight is in the right hand, so it is the LEFT that feeds the
    // fire: an arm in a sleeve and a hand holding a log, the wrist going
    // from `rest` (low on the visitor's left, and hidden there) to `over`
    // as the hold goes on, both in the world's own meters. The fire is
    // farther off than an arm is long, so the hold ends with a toss: the
    // log leaves the hand and falls to the flames over `toss` seconds,
    // rising `arc` on the way. Let go early and the hand goes back, over
    // `back` seconds, with the log still in it.
    //
    // AN ARM, AND NOT A POLE (Steve, 2026-12-19: "It's a little too long
    // and straight"). It was one tube a meter long from the visitor's side.
    // Now it hangs from `shoulder`, which is beside the eye and a hand
    // below it, and is an `upper` arm and a `fore` arm of a person's own
    // lengths, bent at an elbow that hangs the way `elbow` points: down and
    // out. `lean` is how far the shoulder comes forward as the arm goes
    // out, since anybody leans in to reach a fire. `over` is inside what
    // that arm reaches with the elbow still bent (tests/nightmare-stage).
    // `wrist` is how far the hand turns from the forearm's line toward the
    // fire, 0 to 1, `under` how far below the wrist's own line the log's
    // middle is held, and `grip` how far along the palm. `hold` is how far
    // from the log's own middle it is held, in meters toward the end that
    // is nearer the visitor: held by its middle, half of it lay across the
    // fire it was going on.
    hand: {
        shoulder: { x: -0.2, y: 0.93, z: 0.05 },
        lean: { x: 0, y: -0.03, z: -0.1 },
        rest: { x: -0.3, y: 0.62, z: -0.18 },
        over: { x: -0.05, y: 0.9, z: -0.5 },
        lift: 0.03,
        upper: 0.3,
        fore: 0.27,
        elbow: { x: -0.9, y: -0.4, z: 0.1 },
        wrist: 0.5,
        under: 0.075,
        grip: 0.75,
        hold: 0.11,
        // The sleeve: its radius at the shoulder, the elbow and the wrist,
        // and the cuff it ends in. It begins `back` meters behind the
        // shoulder, which is behind the eye: an arm that ended at its
        // shoulder showed its cut end to a visitor looking down and left.
        sleeve: { radius: [0.055, 0.047, 0.035], sides: 7, back: 0.25, color: 0x2a2f38, worn: 0.07, cuff: { length: 0.03, radius: 0.04, color: 0x3d444f } },
        palm: { width: 0.085, thick: 0.03, length: 0.095, color: 0xb98d6e, worn: 0.05 },
        // Four fingers, from the one beside the thumb: how far round the
        // log each goes, in radians from straight over it, and how wide
        // and thick each is. Every other one is cut `shade` darker, so
        // four fingers are told apart at the size they are seen.
        fingers: { reach: [1.5, 1.62, 1.55, 1.36], width: [0.018, 0.018, 0.017, 0.015], thick: [0.019, 0.019, 0.018, 0.016], shade: 0.14 },
        // The thumb's middle line, in the palm's own width, thickness and
        // length, and its radius along it.
        thumb: { path: [[-0.34, -0.05, 0.16], [-0.63, -0.12, 0.48], [-0.73, -0.2, 0.82], [-0.69, -0.52, 1.1]], radius: [0.0125, 0.012, 0.011, 0.009] },
        back: 0.35,
        toss: 0.5,
        arc: 0.3,
        // How much of its own color each part shows by the fire's glow,
        // and how little with the fire out. The hand is over the fire and
        // seen from above, so no light of the scene's reaches the side
        // that is looked at: the first preview was a black shape. `warm`
        // is how far that glow is the fire's own color, as the woodpile
        // beside it is lit: untinted, the log was a gray plank.
        glow: { sleeve: 2.4, palm: 1, log: 1.5, least: 0.12, warm: 0.7 },
        // And the shape it has by that glow (handview.js `formOf`): every
        // face shows `base` of its color, and up to `fire` more as it is
        // turned to the fire and `sky` more as it is turned up. With one
        // flat glow the whole arm was one flat stripe.
        form: { base: 0.72, fire: 0.6, sky: 0.3 }
    },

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
    //   hold          A THUMB HELD ON A SIDE OF THE PICTURE TURNS THE VIEW
    //                 THAT WAY (Steve, 2026-12-23: "panning left and right
    //                 got a little tedious. Instead of having to swipe ...
    //                 could the user simple tap and hold a side of the
    //                 screen?"). `side` is the share of the picture's width
    //                 at each edge that turns: the middle quarter of it,
    //                 where the fire is, turns nothing. `after` is how long
    //                 a finger must rest before it is a hold, and `slack`
    //                 how many pixels it may wander and still be resting: a
    //                 swipe is past that in its first frames, so a swipe is
    //                 never a hold. `rate` is radians a second, reached
    //                 over `ramp` seconds from `floor` of it, as a held key
    //                 is: a little under the keys', since a thumb cannot
    //                 feel for the moment to let go the way a key can.
    aim: {
        mouse: 0.0016,
        touch: 0.00336,
        keyRate: 1.9,
        keyRamp: 0.45,
        keyFloor: 0.12,
        behind: { seconds: 0.33 },
        hold: { side: 0.38, after: 0.18, slack: 14, rate: 1.6, ramp: 0.6, floor: 0.2 }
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
        // BATS (2026-12-20, Steve: "Could we add some bats flying around
        // the sky at night?"). A few of them in the treetops from dusk to
        // first light, each on its own ring round the camp that wanders in
        // and out and up and down, so none of them goes the same way twice.
        // They make no sound and mean nothing: nobody is ever where a bat
        // is.
        //
        // THEY KEEP TO THE TREETOPS, AND THEY ARE DARK (Steve's QA, the
        // same day: "The close flying objects used to look like moths, now
        // they look like white/light-colored bats. Ideally the bats would
        // stay higher in the air and anything closer to the ground/fire
        // should look more like a moth."). The first of them flew as low
        // as a standing head and within four meters of the seat, through
        // the flashlight and the firelight, and gave back most of the
        // light on them: so what crossed the beam close to was a pale
        // thing most of a meter wide, where a moth had been. Now none
        // comes under `floor`, which is over the top of a level flashlight
        // for twenty meters round, and the nearest of them is out past the
        // fire's circle. THE AIR NEAR THE GROUND IS THE MOTHS' AGAIN. A bat
        // is found by looking up, as a shape crossing the sky between the
        // limbs, and with the flashlight turned up to one it is a dark
        // brown thing and nothing like a moth.
        //
        // EACH TAKES THE COLOR OF THE LIGHT WHERE IT FLIES, as much of it
        // as a dark thing gives back: brown in the flashlight, red under a
        // flare, and every one of them shown at once, cold, for the length
        // of a stroke of lightning. With no light on it, it is `night`.
        //
        // TWO THINGS A STILL OF THE NIGHT FOUND, neither of which a test
        // had. They were first black where no light was, on a sky that is
        // very nearly black: none of them was there. Then they were given
        // to the scene's own lamps, as a trunk is: a flat wing catches a
        // flashlight at a grazing angle and is lit a sixth as brightly as
        // the trunk behind it, and seen from the seat it is edge on. So a
        // bat is lit by how much light is where it is, whichever way its
        // wings are, and it has a body.
        //   count, mobile   how many
        //   range, height   how far out and how high each one's ring is:
        //                   from over the edge of the clearing to well in
        //                   among the near trees, and from above their
        //                   first forks to under their tops
        //   wander, swoop   how far in and out of it one goes, as a share
        //                   of its range, and up and down, of its height
        //   floor           and never lower than this
        //   speed           meters a second
        //   flap, beat      wingbeats a second, and how far a wing goes up
        //                   and down, in radians
        //   span, chord     one wing, tip to body, and front to back. THEY
        //                   ARE BIG ONES, most of a meter across: a bat of
        //                   an ordinary size up there is a speck and not a
        //                   bat.
        //   body            how deep its body is, top to bottom: what is
        //                   seen of one from the side with its wings level
        //   night           what one is with no light on it: a little paler
        //                   than the night's sky, as an unlit trunk is, so
        //                   it can just be made out crossing the stars, and
        //                   darker than dusk's sky, so on the welcome it is
        //                   a shape against the last of the light
        //   color           what one is made of: the share of a lamp's
        //                   light it gives back. A DARK brown thing. It was
        //                   a tan, 0xb09a88, which in the flashlight was
        //                   the palest thing in the picture.
        //   lit             the light one is fully lit by, in times the
        //                   light that holds a figure
        //   rain            the rain they will not fly in, 0 to 1
        bats: {
            count: 11, mobile: 7, range: [12, 26], height: [7.5, 10.5], wander: 0.25, swoop: 0.15, floor: 6,
            speed: [6.5, 9.5], flap: 7, beat: 0.95, span: 0.44, chord: 0.27, body: 0.14,
            color: 0x5f4b3c, night: 0x12141b, lit: 1.5, rain: 0.25
        },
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
        // THE BARK ITSELF (bark.js; Steve, 2026-12-24): a picture painted
        // in code, `texels` across and up (`mobile` on a phone), that is
        // `tile` meters of trunk. `ridges` are how many of them there are
        // across and up (few up, so they are long), `wide` how much of one
        // its furrow takes, `bend` how far a ridge strays and `fray` how
        // torn its edges are, `crack` how much of the light is left in the
        // bottom of a furrow, `relief` how much brighter one side of a
        // ridge is than the other, and `lichen` how much of that there is.
        grain: {
            seed: 9173, texels: [512, 1024], mobile: [256, 512], tile: [0.8, 1.6], ridges: [16, 6], wide: 0.5,
            bend: 0.04, fray: 0.02, crack: 0.05, relief: 1.3, lichen: 0.6
        },
        // THE WIND IN THE BRANCHES (woodsview.js `stepSway`, Steve
        // 2026-12-20: "have some of the tree branches and background
        // forest canopy sway in the wind"). Every tree swings above its
        // first fork, and never at it or under it: the trunk is the rule's.
        //   curve    how the bend grows from the fork to the top. Over 1,
        //            so the heavy limbs are stiffer than the twigs.
        //   swing    meters a treetop swings to either side, in no wind
        //            at all and in the hardest
        //   lean     meters it leans downwind in the hardest, and next to
        //            nothing in light air
        //   gust     how much of a gust counts on top of the wind
        //            (`weather.wind`, `weather.gusts`): the first act's
        //            air is light, and its gusts still lay the flames over
        //   rate     turns a second, in no wind and in the hardest
        //   second   the second turn's rate as a multiple of the first:
        //            not a whole one, so the swing never repeats itself
        //   deep     the deep woods' picture: `from` is how far up the
        //            wall its sway begins (the trunks out there stand
        //            too), and `gain` how much more it sways than a near
        //            tree, being far off and all tops
        sway: {
            curve: 1.6, swing: [0.05, 0.4], lean: 0.5, gust: 0.6, rate: [0.14, 0.3], second: 1.37,
            deep: { from: 0.3, gain: 1.6 }
        },
        // THE DEEP WOODS (woodsview.js, Steve 2026-12-19: "fill in the
        // distant background with a thick canopy/forest"). Past the last
        // trunk the sky came down between a few bare poles to a flat line
        // where the ground stops. Now the woods go on: a wall of them, all
        // the way round, standing `radius` meters out and `height` tall.
        //
        // IT IS A PICTURE OF TREES AND NOT TREES. The seat never moves, so
        // nothing out there is ever seen from another side, and a phone is
        // at its budget with the trees it has (tests/nightmare-budget).
        // It is painted once, in code, `texels` across and up, and goes
        // round `repeat` times: `trees` of them, the far ones smaller and
        // darker (`scale`, `tone`) and more of them far than near (`far`),
        // over `brush` meters of undergrowth.
        // Each is a trunk of `girth` meters to `trunk` of its `tall`
        // meters, then limbs that fork `forks` times, `spread` radians
        // apart, each `length` and `taper` of the one it left, and none
        // nearer the top of the picture than `clear` meters, so the wall
        // has no edge. Where it is not painted the sky and the stars are
        // seen through it (`cutout`).
        //
        // IT IS NO PART OF THE RULE OF LIGHT. Nothing begins out there,
        // nothing hides behind it and no beam reaches it.
        deep: {
            radius: 74, height: 34, clear: 0.6, sides: 48, repeat: 2, texels: [2048, 256], seed: 7411, cutout: 0.4,
            trees: 1300, far: 1.7, tall: [15, 28], girth: [0.3, 0.8], scale: [0.55, 1], tone: [0.4, 1],
            trunk: [0.3, 0.5], lean: 0.05, forks: 5, third: 0.4, spread: [0.2, 0.62], length: [0.52, 0.8], taper: 0.64, twig: 0.07,
            brush: [1.2, 3]
        },
        // THE UNDERGROWTH (understory.js; Steve, 2026-12-22: "bushes/shrubs
        // in the tree line - probably further away closer to the back
        // forest canopy"). `count` of them, `from` to `to` meters out, most
        // of them (`gathered`) at the foot of a trunk, within `beside`
        // meters of it.
        //
        // NONE IS WHERE ANY OF THEM EVER WALKS. The farthest a figure goes
        // is `watch.stare.back`, and these begin past it, so nothing here
        // is ever between one of them and the light. If a bush could hide
        // one from the flashlight and the rule did not know it, what is
        // seen lit would not be what is held.
        //
        // EACH IS A PICTURE ON ONE FLAT PIECE that faces the seat, which
        // never moves: two triangles. There are `kinds` of them, painted in
        // code, `texels` square: a bare thicket, a young beech that has kept
        // its dead leaves, dead bracken, and a mound of bramble. `often` is
        // how many of each in all, and `bend` how much of a treetop's swing
        // the top of one takes.
        shrubs: {
            seed: 6607, count: 190, mobile: 110, from: 21, to: 66, gathered: 0.55, beside: [0.6, 2.4], apart: 1.3,
            tall: [1.4, 3], wide: 1.2, texels: 128, cutout: 0.4, bend: 0.22,
            often: [3, 3, 2, 3],
            twig: 0x6a5a48, leaf: [0xa9794a, 0x8d5f37, 0xbd8c58], bracken: [0x8a5a30, 0x6f4526], bramble: [0x54503c, 0x3f3b2d]
        },
        // THE LEAVES THAT HAVE NOT COME DOWN (understory.js; Steve,
        // 2026-12-22: "some dead leaves on the tree branches that blow in
        // the wind"). `count` of them over all the near trees, most on a few
        // (`held` is how uneven: some trees have kept half their leaves and
        // some have none), hanging from the twigs and from the dead stubs
        // on the trunks. Each is two triangles, `size` meters long, and
        // turns about its stalk: a little in still air and wildly in a gust
        // (`flutter`, as shares of its own length, `rate` turns a second).
        // They go with the limb they are on, and cast no shadow.
        foliage: {
            seed: 4409, count: 5200, mobile: 1200, held: 1.8, stubs: 0.12, size: [0.14, 0.28], wide: 0.58,
            colors: [0x9a6a3c, 0x7d5130, 0xb07c48, 0x6b4a30], flutter: [0.1, 0.85], rate: [0.7, 2.6]
        },
        ground: { radius: 90, color: 0x6e5a3c, litter: [0x7a6442, 0x5d4a30, 0x8a7048, 0x4f3f2a], repeat: 46 }
    },

    // THE CAMP. The tent stands behind the seat with its ridge running away
    // from the fire. It blocks the beam and not the fire (PRD decision 11).
    camp: {
        // (On its front, camp.js `tentShape`: poles crossed at the peak, a
        // flap tied back, a patch, and ropes to pegs `guy.ahead` meters out
        // in front and `guy.across` half widths to either side.)
        tent: {
            bearing: 180 * DEG, front: 3.5, length: 2.3, width: 2.2, ridge: 1.4,
            color: 0x8d916f, inside: 0x1b1f18,
            seed: 73, pole: 0x6f5a40, rope: 0xb3a98f, mud: 0x56503c, patch: 0x7f6a52, guy: { across: 1.28, ahead: 0.85 }
        },
        // The log the visitor sits on, `back` behind the eye.
        seat: { length: 1.5, radius: 0.2, color: 0x4a3c30, back: 0.3, seed: 29, cut: 0x8d7650 },
        // The pile holds as many logs as the most generous night starts
        // with, `row` of them in its bottom row and one fewer in each row
        // above, so the top of the pile is what goes first. Nobody stands
        // within `clear` meters of the middle of it.
        woodpile: { bearing: 38 * DEG, range: 1.75, logs: 12, row: 5, length: 0.5, radius: 0.06, color: 0x5a4632, seed: 61, cut: 0xa98a5c, clear: 0.36 },
        // WHAT THE VISITOR BROUGHT (TASKS N8, camp.js). A kettle on a flat
        // stone past the far side of the fire, where the light falls on the
        // side of it that is seen, a mug by it, and a pack across the fire
        // from the woodpile. All of it is lower than the flashlight is held,
        // so nothing in the camp ever shelters one of them.
        kettle: {
            at: { x: -0.64, z: -2.2 }, turn: -1.25, width: 0.2, height: 0.19, color: 0x22303a, trim: 0x8a8d8c, seed: 83,
            hearth: { width: 0.36, height: 0.06, color: 0x3d3b37 }
        },
        mug: { at: { x: -0.82, z: -1.86 }, turn: 2.6, width: 0.08, height: 0.085, color: 0xcfc7b4, trim: 0x2d4560, inside: 0x1c120c },
        pack: {
            bearing: -46 * DEG, range: 2, turn: 0.35, lean: 0.12, width: 0.34, depth: 0.22, height: 0.48, clear: 0.34,
            color: 0x6d4a3a, strap: 0xa07a4c, buckle: 0xb9b4a6, seed: 47, roll: { radius: 0.075, length: 0.44, color: 0x66705a }
        },
        // THE LEAVES UNDERFOOT (campview.js), one draw: real leaves where
        // the ground is near enough for its picture to blur, thickest by
        // the visitor's feet (`inward`) and lying every way (`tilt`). They
        // are the blown leaves' colors (`weather.leaves`).
        litter: { seed: 1733, count: 420, mobile: 200, from: 0.55, to: 8, inward: 1.5, size: [0.05, 0.11], tilt: 0.16 }
    },

    // ---- The figures ----------------------------------------------------------

    // A CARVED FIGURE (carving.js). Cut in flat facets, as if with an axe,
    // from weathered wood. TALL, THIN AND DARK (Steve, 2026-12-13: "they
    // could be a little scarier. Maybe taller, thinner, and a little
    // darker"): 2.7 m where it was 2.1, and its `wood` the gray-brown of
    // the bark round it where it was pale. Its face, `mask`, is left a
    // little paler than the rest, so a beam crossing the trees finds a
    // face before it finds a body. `dark` is the hollows under the brow.
    // `points` are where the light on it is measured:
    // its head, each shoulder (`half` is the shoulders' half width), and
    // then rows down the body, each `[height, half width]` and measured in
    // the middle and at both sides. The rows are a beam's width apart at
    // the nearest a figure stands, and their sides are where the arms hang
    // and, at the lowest, where the legs are (light.js figurePoints).
    // `cut` is how far, at most, each corner of a block is pulled about,
    // as a share of the block.
    figure: {
        height: 2.7,
        // SHOW LESS (Steve, 2026-12-23: "the figures still aren't scary
        // enough"). The whole of one was weathered wood, 0x857e70, and in
        // the beam it was all there to be looked over: a wooden mannequin,
        // and a mannequin is not frightening. Now its body is the dark of
        // wet bark, which a flashlight lifts only a little off the dark
        // behind it, and what the light finds is a face and two hands
        // (`mask`, `claw`) coming out of the trees. A head is a mask in
        // front and this dark behind (carving.js `shell`), so one with its
        // back turned has no face at all.
        wood: 0x3b362f,
        claw: 0xc4bca8,
        // NO TWO ALIKE (carving.js MAKES): which carving each of a night's
        // is, in turn (night.js `makeFor`). The first of a night is the
        // first of these.
        makes: ['whole', 'hang', 'blank', 'longarm', 'split'],
        // PALER (2026-12-20, it was 0xaea696): a face is what is looked for,
        // and at twenty meters it is ten dots of the screen.
        mask: 0xd6cfbd,
        // The hollows of its eyes and its mouth. It was a brown, 0x453f36,
        // and with a flashlight on it a hollow was a patch of darker wood.
        // Nearly black, it is a hole.
        dark: 0x120f0c,
        eye: 0xdfe6f2,
        cut: 0.11,
        points: {
            head: 2.5, shoulder: 2.1, half: 0.17,
            body: [[1.8, 0.17], [1.5, 0.17], [1.2, 0.17], [0.9, 0.17], [0.62, 0.17], [0.35, 0.1]]
        },
        // Nothing nearer than this while it is lit (PRD 4.7): the last
        // steps are always taken in the dark.
        reach: 1.2,
        // THEIR EYES, IN LIGHT TOO WEAK TO HOLD THEM (PRD 6.2, TASKS N8).
        // Where the fire's light gives out, and just outside the circle of
        // the beam, there is too little of it to see one by and enough for
        // its eyes to catch. SO EYES SHINING IN THE DARK MEAN ONE THING: it can
        // still step. With light enough to hold it they go out, and what
        // is seen is the whole of it.
        //   from, full  where they begin to show and where they are at
        //               `most`, as shares of the holding level
        //   ease        seconds a change takes
        //   size        how wide an eye is, and never less than `least`
        //               radians of the view, or at twenty meters it would
        //               be smaller than a dot on the screen
        //   ahead       how far in front of its face they are drawn
        //   figures     how many may have them at once, in a frame held for
        //               a look (a night has as many as its arrivals)
        //   spill       THE LIGHT A FLASHLIGHT THROWS OUTSIDE ITS CIRCLE.
        //               The beam's own soft edge is a degree wide where it
        //               is too weak to hold one, and a sweep goes over that
        //               in a hundredth of a second. So eyes catch the spill
        //               as well, out to `angle` from the middle of the beam
        //               and `reach` meters off, at `most` of their
        //               brightest. It holds nobody and lights nothing else.
        shine: {
            from: 0.22, full: 0.62, most: 0.85, ease: 0.12, size: 0.032, least: 0.0052, ahead: 0.02, figures: 16,
            spill: { angle: 21 * DEG, reach: 26, most: 0.7 },
            // EYES THAT ARE SEEN TO COME (2026-12-23, evening). A figure is
            // never seen to move, and its eyes were two dots that were in
            // one place and then in another. Now, WHILE NO LIGHT HAS IT, a
            // pair of eyes that is showing goes from where it was to where
            // the step has put it over `seconds`: slow off the mark and
            // fastest as it arrives, where it stops dead, with a `dip`
            // (meters) in the middle as the weight comes down. Nothing but
            // the two dots: the body is where the step put it, at once, in
            // the dark. THE MOMENT A LIGHT HAS IT THEY ARE WHERE IT IS
            // (night.js `heldNow`). A pair that would have farther than
            // `reach` to go (it has been put somewhere else altogether) is
            // not followed. THE REACH IS EVERY STEP A NIGHT HAS: the plain
            // ones are under a meter, one that goes from standing with its
            // head over its shoulder into the middle of a stride is two
            // (its head goes a meter forward as its feet go one step), and
            // ONE COMING DOWN OUT OF A TREE is a little over two, so its
            // eyes are seen to drop. (At 1.4, where this began, exactly
            // those were the ones that were not followed.) None of it under
            // reduced motion.
            lurch: { seconds: 0.22, dip: 0.07, reach: 2.6, power: 1.7 }
        }
    },

    // ---- THE FRIGHT (2026-12-20) -----------------------------------------------
    //
    // Steve, having played whole nights: "To be frank, it is just not
    // scary", "the same thing from start to finish", "the figures look too
    // small". He was right, and the fault was the design's: playing well
    // kept every frightening thing small, far off, still and quiet, and the
    // plan had ruled a fright out in so many words (nothing louder than the
    // fire, no shock but one at the loss). All of that is reversed here,
    // with his leave. WHAT IS NOT REVERSED IS THE RULE: NOTHING BELOW MOVES
    // IN LIGHT. Every one of these is a way of taking the light away.
    //
    //   find      ONE FOUND CLOSE IS A SHOCK. The flashlight landing on one
    //             inside `within` meters is heard, loudly (sound.js
    //             `sting`), and not again for the same one for `again`
    //             seconds.
    //   falter    THE FLASHLIGHT FALTERS, AND THEY ARE SEEN TO COME. It goes
    //             dark `gaps` times, for `dark` seconds each with `lit`
    //             between, and in each gap whoever it was on runs `steps`
    //             steps, one every `pace` seconds. It happens only with the
    //             beam on one of them (for `heldFor`, and `far` or more
    //             away), so it is always seen, and a piece that finds
    //             nobody in the beam waits `patience` and is dropped. THE
    //             FIRST OF A NIGHT IS THE FIRST TIME ONE IS FOUND: that is
    //             the whole lesson, shown. A visitor who asks for less
    //             motion is given one long blink (`still`). Never three
    //             flashes in a second (PRD 12).
    //   rush      ONE LEFT IN THE DARK RUNS. Inside `within` meters, free
    //             for `after` seconds, with dark ground ahead of it, it
    //             gathers for `windup` (which is heard) and then runs, a
    //             step every `pace`, until light stops it or it is `stop`
    //             from the seat. Not every one does (`chance`), and the
    //             tallest never (`watch.kinds`). One running inside `lunge`
    //             meters is bent over the seat with its arms out.
    //   blackout  THREE QUICK KNOCKS, AND EVERY LIGHT GOES OUT. `warn`
    //             seconds after them the fire and the flashlight are both
    //             dark for `dark` seconds, and one of them runs (a step
    //             every `pace`) to between `stop` meters of the seat. If
    //             nobody is near enough one comes, from `from`. The fire
    //             is back over `rise`. Not in the first `after` seconds.
    //   grab      THE FIRST TO REACH THE SEAT DOES NOT END THE NIGHT. It is
    //             thrown off, and that costs `fuel` of the fire (never
    //             below `least`) and the flashlight, which falters from
    //             then on every `cracked` seconds. The rest are driven back
    //             and stay away `calm` seconds. `most` is how many times.
    //   silence   THE WOODS GO QUIET, over `fall` seconds, for `quiet`, and
    //             nothing steps. Then one knock, `behind` meters behind
    //             wherever the visitor is looking, and every one of them
    //             moves (it is a knock).
    //   lure      SOMETHING SHAKES THE TENT, `shakes` times, `every` seconds
    //             apart. A visitor who turns the light to it (within
    //             `looked`) has taken it off the others, and each of them
    //             that is free runs `steps` steps. Each shake is `shake`
    //             seconds of the cloth moving `throw` meters.
    //   deck      when the night's pieces fall (scares.js): none before
    //             `first` seconds of the dark, none in the last `tail`
    //             before first light, and at least `apart` between two.
    //             `only` is when a piece asked for by a local address
    //             falls (`?scare=`, qa.js).
    //
    // AND THEN A HAND WAS GIVEN SOMETHING TO DO (2026-12-20, evening). Steve:
    // "it still has a lot of boring parts. It just doesn't feel interactive
    // enough and there are too many lulls in the action. We need to
    // optimize the game for people with no attention span."
    //   strain    THEY FIGHT THE LIGHT. While the visitor is burning one
    //             (`watch.stare`, the action held with the flashlight on
    //             it), `first` seconds in every light gives out for `dark`
    //             seconds: the flashlight, and the fire down by `dip`. In
    //             that dark the one burning runs `steps` steps (`heavy` for
    //             the tallest), one every `pace`, as near the seat as
    //             `stop`, which is within reach: a burn begun too late is a
    //             grab. Then `lit` seconds of light, and again. Let go for
    //             `rest` seconds and it is over. Never three flashes in a
    //             second (PRD 12), and not at all for a visitor who asks
    //             for less motion.
    //   grab      ONE THAT REACHES THE SEAT HAS TO BE SHAKEN OFF. From
    //             `lead` seconds after it has hold, each press of the
    //             action is one of the `need` it takes, and holding it is
    //             worth `hold` presses a second, so the first of a night
    //             can be got off, with a second to spare, by a visitor who
    //             cannot press quickly (and no later one by that alone:
    //             tests/nightmare-scares). There are `window` seconds to
    //             do it in. Each
    //             one after takes `more` presses more and has `less`
    //             seconds less, never under `shortest`. Shaken off, it
    //             costs `fuel` of the fire (never below `least`) and the
    //             flashlight, which falters from then on every `cracked`
    //             seconds, and the rest are driven back and stay away
    //             `calm` seconds. NOT shaken off in time, it is the end of
    //             the night.
    //   pyre      (below, at `pack`)
    //   pack      SMALL ONES, SEVERAL AT ONCE: as many as the level says
    //             (`count` if it does not), `apart` seconds one after
    //             another, each from where there is most room. They do not
    //             come again.
    //   twins     TWO AT THE SAME MOMENT, ON OPPOSITE SIDES, `from` meters
    //             out: the first `beside` round from where the visitor is
    //             looking, give or take `spread`, and the second straight
    //             across the camp from it. They do not come again either.
    //   gutter    THE WIND TAKES THE FIRE DOWN TO ITS EMBERS: `most` of its
    //             circle gone over `fall` seconds, for `low`, and back over
    //             `rise`. Nothing is burned by it.
    //   deck      ONE PIECE TO AN HOUR OF THE NIGHT'S CLOCK (scares.js), the
    //             first `hours` that turn in the dark, each somewhere in
    //             the first `spread` of its hour, at least `apart` seconds
    //             from the next, and none in the last `tail` before first
    //             light. One that cannot begin waits `patience`.
    scare: {
        find: { within: 4.6, again: 6 },
        falter: {
            gaps: 3, dark: [0.3, 0.4], lit: [0.36, 0.5], steps: 4, pace: 0.085, heldFor: 0.35, far: 7,
            still: { gaps: 1, dark: 0.6 }
        },
        rush: { within: 11, after: 5, chance: 0.7, windup: 0.45, pace: 0.14, stop: 2.3, lunge: 4.6 },
        strain: { first: [0.5, 0.7], dark: [0.2, 0.26], lit: [0.55, 0.8], steps: 2, heavy: 2, pace: 0.085, stop: 0.45, dip: 0.85, rest: 0.4 },
        blackout: { warn: 1, dark: 1.6, rise: 0.8, pace: 0.11, stop: [2.4, 3.2], from: [9, 11], after: 20 },
        grab: {
            lead: 0.35, need: 6, more: 3, window: 3.4, less: 0.3, shortest: 2.4, hold: 2.4,
            fuel: 0.3, least: 0.15, calm: 6, rest: [8, 12], cracked: [14, 24]
        },
        silence: { fall: 1.2, quiet: [4.5, 7], behind: 0.9, height: 0.5, lift: 1.5 },
        lure: { shakes: 3, every: [1.6, 2.4], looked: 35 * DEG, steps: 6, height: 0.8, shake: 0.5, throw: 0.045 },
        pack: { count: 3, apart: 0.35 },
        // ONE GOING UP IN THE NIGHT (main.js, pyre.js): the morning's fire
        // (`ending.won.burn`), which these numbers are laid over, but over
        // in a second and a quarter: it catches at once, burns for `flame`
        // seconds and is gone in `fade` more. NO LAMP IS LIT BY IT. A
        // light in the picture that the rule does not count would show
        // the others stepping in it, and nothing moves in light.
        pyre: { from: 0, gap: 0, catch: 0.1, flame: 0.75, fade: 0.5, sparks: 16, more: 5, every: 0.16, light: 0 },
        twins: { from: [9, 11], beside: 80 * DEG, spread: 25 * DEG },
        gutter: { most: 0.85, fall: 0.7, low: [5, 7], rise: 1.4 },
        deck: { hours: 6, tail: 8, apart: 8, spread: 0.55, patience: 10, only: 6 }
    },

    // A FLARE (PRD 5.5, TASKS N5, flares.js), and the light of a stroke of
    // lightning. Each is one light in the scene, dark until it is wanted.
    //   flare.reach   how far from under it the flare alone holds a figure.
    //                 Its intensity is solved from that, as the fire's is.
    //   flare.light, burn, fade   seconds to come up, at its full light,
    //                 and to go. Steady all the way through: it is not a
    //                 flash, and never flickers.
    //   flare.spark   the flare itself, as it is drawn (flareview.js): it
    //                 leaves the hand at `from`, climbs while the light
    //                 comes up, and hangs there. Two soft dots, a pale one
    //                 in a red one, their widths in meters, and the sparks
    //                 it trails on its way up.
    //   flash.level   the light a full flash throws on everything.
    //   flash.skyGain how many times brighter the sky is in one.
    //   flash.bearing where it comes from in a proof frame. A real stroke
    //                 comes from `aside` round from where it fell, which is
    //                 over the visitor's shoulder on that side. Lit from the
    //                 channel itself they would be black shapes, and a
    //                 stroke is for counting them.
    flare: {
        height: 25, color: 0xff4630, cutoff: 80, decay: 2, reach: 45,
        light: 0.6, burn: 8, fade: 0.9,
        spark: { from: { x: -0.25, y: 1.1, z: -0.6 }, core: 1.1, halo: 5, pale: 0xffd9c4, trail: 14 }
    },
    flash: { color: 0xc8d4ff, bearing: -40 * DEG, elevation: 55 * DEG, aside: 125 * DEG, level: 1.6, skyGain: 22 },

    // THE WEATHER (PRD 5.6, PLANNING 8, weather.js). Each act adds one
    // pressure: the second is the wind's and the third the storm's.
    //   ease      seconds a change of wind takes
    //   wind      how hard it blows, 0 to 1: in the first act, from and to
    //             across the second, in the storm, and at first light.
    //             `toward` is the bearing it blows to. The rain slants and
    //             the leaves go the same way.
    //   cloud     seconds the cloud takes to close over the stars
    //   rain      seconds to come on and to stop, and how long before first
    //             light it has stopped
    //   gusts     seconds of `lull` before one, then its `rise`, `hold` and
    //             `fall`, and how hard, `peak`, at its height. WITH LULLS,
    //             which is Steve's own note on Ember Titans' wind ("too
    //             loud and constant"). `dip` is what one does to the fire:
    //             the circle drawn in by up to `most` of itself, nothing in
    //             a wind under `from`, all of it at `full`. A gust is said
    //             to have begun from `told` up.
    //   strokes   when each falls, as shares of the rain, moved by up to
    //             `jitter` seconds. The first waits up to `wait` seconds
    //             for `seen` of them to be in the picture. `distance` is
    //             meters off, and the thunder is late by it: the storm
    //             comes over, is nearest at the third, and goes. (Four of
    //             them, from 2026-12-20's evening: a night's rain is under
    //             a minute long now, and five strokes in it were one every
    //             nine seconds.)
    //   thunder   heard from the stroke's side, `share` of its distance
    //             off and `height` up: far, and low.
    //   settle    seconds a gust takes to blow out once the night is won
    weather: {
        ease: 8,
        settle: 2,
        wind: { calm: 0.1, act: [0.3, 0.7], storm: 0.6, dawn: 0.2, toward: 115 * DEG },
        cloud: 45,
        rain: { rise: 6, fall: 8, ends: 10 },
        gusts: {
            lull: [4, 12], rise: [1.5, 3], hold: [0.5, 2.5], fall: [3, 6], peak: [0.55, 1],
            dip: { most: 0.15, from: 0.15, full: 0.6 }, told: 0.25
        },
        strokes: {
            at: [0.14, 0.42, 0.63, 0.84], jitter: 1.5, wait: 6, seen: 2,
            distance: [1300, 900, 620, 1100]
        },
        thunder: { share: 0.05, height: 20 },

        // THE RAIN, DRAWN (airview.js): `count` streaks in a shell round the
        // seat, each falling `height` meters and beginning again. Each is
        // as bright as the light that reaches it: `glow` of it, and at most
        // `most`. Where there is no light there is no rain to be seen, only
        // heard.
        rainfall: {
            seed: 6151, count: 1100, mobile: 500, from: 1.1, to: 9, height: 4.6,
            fall: 9, length: 0.34, slant: 0.16, glow: 0.055, most: 0.42
        },
        // THE LEAVES A GUST PICKS UP (airview.js): one draw, lit by the
        // scene's own lights like the ground they lie on.
        leaves: {
            seed: 3307, count: 70, mobile: 40, reach: 9, clear: 0.9, lift: [0.15, 1.1], lies: 0.02,
            size: [0.05, 0.1], speed: 5.5, colors: [0x7a5a34, 0x5d4126, 0x8a6a3c, 0x4f3520]
        },
        // THE STARS (stage.js), over `low` degrees up, until the cloud
        // closes over them. `glow` is the dimmest and the brightest, as
        // linear levels, and most are near the dimmest. `dusk` is how much
        // of each is out in the last light.
        stars: { seed: 4217, count: 420, low: 12, radius: 110, size: 1.7, glow: [0.05, 0.75], color: 0xcdd8f2, dusk: 0.35 }
    },

    // HOW MUCH MAY FLASH (PRD 12, comfort.js). At most `most` large flashes
    // of the whole picture in any `window` seconds, and each kind must leave
    // `keep` of them free for the kinds above it.
    comfort: { window: 1, most: 3, keep: { visitor: 0, storm: 1, background: 2 } },

    // THE LIGHTNING, in the shape the shared part reads (the block under
    // this config hands it over, stormview.js draws it). THE NIGHT DECIDES
    // WHEN (weather.js): `rate` is nothing, so the part's own schedule never
    // fires and every stroke is asked for. A stroke is one swell and never
    // two (`strokeChance` 0), since a real one's flicker is the most
    // hazardous rate there is. `reduced` is the slow glow for a visitor who
    // asks for less motion.
    //
    // THE CHANNEL IS DRAWN NEAR AND IS MEANT TO BE FAR. The page sees 160
    // meters and nothing moves the eye, so a channel a hundred meters off
    // and one a thousand off are the same picture, and the trees are in
    // front of it either way. How far off it IS is the night's to say
    // (`weather.strokes.distance`), and the thunder says it.
    lightning: {
        rate: [{ at: 0, value: 0 }],
        minGapSeconds: 0.5,
        strokeChance: 0,
        strokeGapSeconds: 0.5,
        secondStrokePower: 0.7,
        attackSeconds: 0.05,
        decaySeconds: 0.42,
        azimuthDegrees: 26,
        boltAzimuthDegrees: 26,
        boltFrameMarginDegrees: 3.5,
        boltFrameMinFraction: 0.4,
        boltChance: [{ at: 0, value: 1 }],
        farMetres: 104,
        nearMetres: 96,
        approach: [{ at: 0, value: 0.5 }],
        approachSpread: 0.5,
        referenceMetres: 110,
        skyGain: 1,
        // The flash's light is the stage's, which is the rule's. None of
        // the part's own.
        lightIntensity: 0,
        lightColor: 0xc8d4ff,
        reduced: { gain: 0.3, strokeChance: 0, attackSeconds: 0.45, decaySeconds: 1.3 },
        bolt: {
            baseHeightMetres: 112,
            iterations: 6,
            jitterMetres: 9,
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
            widthRadians: 0.0034,
            intensity: 1.5,
            coreColor: 0xffffff,
            glowColor: 0x8fa2e8
        }
    },

    // A BURNING STICK, THROWN FROM THE FIRE (brands.js, 2026-12-13). The
    // one thing a visitor does AHEAD of them and not in answer: a pool of
    // light put where they choose, that holds whatever stands in it and
    // lets nothing step into it, by the one rule of light. It is paid for
    // out of the fire.
    //   cost     the share of a full fire a stick takes with it
    //   least    the fire must be at least this to spare one
    //   most     how many may burn at once (each is a real light, drawn)
    //   near, far  how near the seat it can land and how far it can be
    //            thrown. It lands where the view meets the ground, held
    //            inside those, on the nearest clear ground.
    //   flight   seconds in the air, rising `arc` meters on the way
    //   burn     seconds it burns once it has landed
    //   circle   the radius it alone holds a figure at as it lands, which
    //            falls with what is left of it, by `curve`, as the fire's
    //            does. Its intensity is solved from that (light.js).
    //   height   where the stick lies: on the ground
    //   lamp     where its light is: over the flame, and high enough that
    //            the ground round it is seen to be lit. At the stick's own
    //            height its light went along the ground and lit none of it
    //            (the first preview: a flame, and no pool).
    brand: {
        // (2026-12-20, evening: A STICK SETS ALIGHT WHATEVER IT LANDS WITHIN
        // `catch` METERS OF, so the wood is something to spend as well as
        // something to keep. It costs half as much again as it did, a
        // little under half a log, or Easy's spare wood would burn every
        // one of them that came.)
        // THROWN AT ONE OF THEM IT COMES DOWN AT ITS FEET, `short` of them
        // (night.js `thrownAt`): with the middle of the view within `aim`
        // meters of it, side to side and top to bottom. And a throw is no
        // longer than the flashlight burns (`watch.stare.reach`).
        cost: 0.15, least: 0.25, most: 2, catch: 1.6, aim: 0.45, short: 0.4,
        near: 4, far: 10,
        flight: 0.75, arc: 1.5,
        burn: 24,
        circle: 4.4, curve: 0.5,
        height: 0.04, lamp: 0.55, decay: 2, cutoff: 9, color: 0xff9844,
        stick: { length: 0.42, radius: 0.022, color: 0x2e241c, flame: 0xffb14a }
    },

    // ---- The sound (TASKS N2) ---------------------------------------------------

    // EVERYTHING HEARD IS MADE IN CODE (sound.js decides, audio.js plays):
    // oscillators and one buffer of noise, shaped by the layer lists under
    // `voices`. No audio files, so nothing is downloaded and the page's
    // security policy needs no media-src.
    //
    // A layer is noise through a filter (`noise` is the filter's kind) or a
    // tone. Its `gain` IS ITS LOUDNESS: audio.js divides each layer by how
    // much its filter passes, so a narrow band at 0.05 is as loud as a wide
    // one at 0.05. Every lowpass and highpass `q` is in DECIBELS, as the
    // browser has it (-3 is flat), and a bandpass's is a plain ratio.
    //
    // NOTHING IS LOUD (PRD 8.4). A visitor listening for a step thirty
    // meters off will turn the volume up, and may be wearing headphones. So
    // the fire is the measure of everything, and no voice is more than
    // `ceiling` decibels over it AS THE EAR TAKES A SHORT SOUND
    // (tests/nightmare-sound measures every voice A-weighted through a
    // sound-level meter's fast time weighting, an eighth of a second), nor
    // more than `peak` over it at any instant. The scare is never the
    // volume.
    //
    // THE FIRST MEASURE WAS THE INSTANT ALONE, AND IT WAS WRONG BY NINE
    // DECIBELS. A crunch is over in a twentieth of a second, and the ear
    // hears so short a sound far quieter than its peak. Held to ten over
    // the fire at its peak, a step at twelve meters sat fourteen under it,
    // and Steve's first listen found the steps faint. THE BED IS KEPT LOW
    // AND THE MASTER HIGH, so the voices have room under the limiter.
    sound: {
        // How loud it all is, and the moment ahead of the audio clock a cue
        // is scheduled at (a change at currentTime is already in the past).
        master: 1.25,
        ahead: 0.02,
        // How fast the master follows a silence (seconds, a time constant),
        // and how long after it has gone quiet the audio is put to sleep.
        fade: 0.04,
        overFade: 0.9,
        sleepAfter: 0.6,
        // At most this many voices sound at once, and at most `placed` of
        // them are placed in three dimensions for headphones (each is a
        // convolution). Past that a voice is placed left and right only,
        // which is still heard.
        cap: 32,
        mobileCap: 20,
        placed: 12,
        mobilePlaced: 6,
        // No voice more than `ceiling` decibels over the fire at full burn
        // as a short sound is heard, nor more than `peak` at any instant.
        ceiling: 6,
        peak: 15,
        // THE SHOCKS ARE LOUD ON PURPOSE (2026-12-20, a voice with `loud`).
        // Everything above was written to a rule that nothing startles, and
        // Steve's verdict on a game built to it was "it is just not scary".
        // So a few voices are let over the ceiling: one found close, the
        // knock that ends a silence, and what a visitor hears with one in
        // their face. NOT WITHOUT LIMIT: none is heard more than `shock`
        // decibels over a full fire, which is a jolt and is not an injury
        // to somebody who has turned the sound up to hear the leaves, and
        // the limiter is under all of it. Nor may one be so loud going
        // into the limiter that its peaks are over full scale (`brim`,
        // decibels, on the measure the limiter's own test uses).
        shock: 19,
        brim: 0,
        // Meters a second.
        speed: 343,
        // The distance a voice is at its full level unless it says, and how
        // its level falls past that. Under 1, so a step at the tree line is
        // faint and still there: at the inverse distance law's 1 it was
        // twenty decibels down at thirty meters, under the fire.
        ref: 3,
        rolloff: 0.65,
        // On speakers a sound is to the left or the right of the view and
        // never all the way to one ear.
        pan: { width: 0.85 },
        // The air's lowpass: `near` hertz at `at` meters, falling with the
        // distance to the power `power`, and never under `floor`. A crunch
        // of leaves is all top, so the floor is high: muffled under it, a
        // far step would be silence.
        air: { near: 9000, at: 5, power: 0.5, floor: 1500, q: -3 },
        // The share sent to the echo grows from a voice's own `wet` toward
        // `far`, reached at `at` meters. A forest scatters sound and does
        // not ring, so the echo is short and thin.
        wet: { far: 0.45, at: 40 },
        reverb: { seconds: 0.9, mobileSeconds: 0.6, predelay: 0.012, bright: 0.5, dark: 0.08, level: 0.4 },
        // A limiter on the way out. Nothing here should ever reach it.
        limiter: { threshold: -8, knee: 6, ratio: 12, attack: 0.003, release: 0.25 },
        // How far the view must turn before the listener is turned to it
        // again, in radians: the audio thread is not told every frame.
        listen: { turn: 0.004 },
        // Inside this many meters a figure's step is the heavier voice.
        near: 4,
        // And inside this many, one the FLASHLIGHT finds is heard to stop
        // (`rattle`, below). It is the distance inside which one of them is
        // bent over the camp with its hands open (`watch.poses`, held equal
        // by tests/nightmare-sound), so the sound and the sight are one
        // thing: what is found that close is the worst of them to find.
        close: 9,

        // THE BED, under everything.
        //   fire     where the fire is heard is where it is: it is placed,
        //            like any voice, so with headphones it is behind the
        //            visitor when they look behind. Its level follows the
        //            fuel from `low` to `full`. `pops` are single cracks on
        //            a random schedule, `every` seconds apart.
        //   insects  two pulsed tones, one to each ear, thinner as the fire
        //            is louder or a figure is nearer (`hush`).
        //   wind     two bands that gust and lull, as the Titans' wind was
        //            taught to (Steve: "too loud and constant"). THE GUSTS
        //            ARE THE NIGHT'S (`weather.gusts`), so what is heard
        //            getting up is what draws the fire in. `floor` is the
        //            share of its level the wind keeps in a lull.
        //   rain     ITS HISS HIDES THE FAR STEPS (PRD 5.6), and how far is
        //            a number: in the band a step is heard in, the rain is
        //            level with a step `hides` meters off
        //            (tests/nightmare-sound). Nearer ones are over it.
        //            The insects stop for it.
        bed: {
            fire: {
                low: 0.0067,
                full: 0.0253,
                bands: [{ type: 'lowpass', hz: 520, q: -3, gain: 1 }, { type: 'bandpass', hz: 1400, q: 0.7, gain: 0.45 }],
                pops: { every: [0.35, 2.4], least: 0.15 }
            },
            insects: {
                level: 0.0034,
                voices: [{ hz: 4150, pulse: 27, group: 0.61, pan: -0.7 }, { hz: 3820, pulse: 31, group: 0.47, pan: 0.7 }]
            },
            wind: {
                calm: 0.0045,
                storm: 0.0169,
                bands: [{ hz: 420, q: 0.6, gain: 1 }, { hz: 950, q: 0.8, gain: 0.45 }],
                floor: 0.3
            },
            rain: {
                full: 0.0094,
                hides: 8,
                bands: [{ hz: 2600, q: 0.5, gain: 1 }, { hz: 5200, q: 0.6, gain: 0.5 }, { hz: 800, q: 0.6, gain: 0.35 }]
            },
            // How slowly the bed follows the fire and the weather, and a
            // change smaller than `still` is not sent at all.
            swell: 0.6,
            still: 0.0009,
            // The gusts are followed more closely, in steps of this much.
            gustFollow: 0.12,
            gustStep: 0.02,
            // And a knock drawing the fire down more closely still.
            drawFollow: 0.08
        },

        // THE SCORE (2026-12-23, sound.js `scoreOf`, audio.js `score`).
        // Steve: "Could we add a creepy sound track, or work on using audio
        // to our advantage a little more? For example, most horror movies
        // use a high-pitched sound to get the hairs on the backs of
        // people's necks to stand up. Something about the high pitch really
        // puts people on high alert."
        //
        // EVERYTHING ELSE HERE IS IN THE WOODS, AND THIS IS NOT. It is the
        // one thing a visitor hears that nothing out there is making, so it
        // is never placed, and it never begins: it has no attack to be a
        // ding. Two parts, both made here from oscillators (no file, so the
        // security policy still needs no media-src).
        //
        //   whine  THE HIGH NOTE, AND IT MEANS SOMETHING. Four tones round
        //          two thousand hertz, which is where an ear is keenest and
        //          where a scream is: two a hair apart, so they beat (to
        //          each ear its own in headphones, which is felt inside the
        //          head), one a semitone over them, which grates, and one
        //          a tritone over. It follows DREAD (`dread`, watchers.js
        //          `dreadOf`): silent until one of them that is coming is
        //          inside `from` meters, all of it by `full`, and only
        //          `held` of that while a light has it. So it climbs as one
        //          comes up behind a visitor, FALLS AWAY WHEN THEY TURN AND
        //          FIND IT, and climbs again when they look away to feed
        //          the fire. With more dread it is louder (`level` at all
        //          of it, along `curve`), higher (`rise` cents) and it
        //          shakes faster and deeper (`tremolo`). It comes up over
        //          `swell` seconds and goes in `ease`, and its pitch takes
        //          `bend` to follow, so a step nearer is a slide upward.
        //   drone  THE LOW ONE, AND IT IS THE NIGHT'S. Two saws a fraction
        //          apart and a third a tritone over, through a lowpass. At
        //          `floor` of its level as the dark falls, and all of it by
        //          morning, and never less than there is to dread.
        //
        // NOTHING IS LOUD, AND THIS IS NOT EITHER. As an ear takes it the
        // whine at its very height is five decibels under a full fire, and
        // the drone further under (tests/nightmare-sound holds both). IT IS
        // HEARD ALL THE SAME, being a note where the fire is a roar: in
        // the band it sounds in it is five over the fire. A fire let down
        // is a quieter fire, so the whine is plainer over it, which is when
        // it is wanted. And found by a light it is thirteen decibels down.
        //
        // IT IS SILENT MOST OF A NIGHT, WHICH IS WHY IT MEANS SOMETHING.
        // The first `dread` began at twelve meters, and measured over whole
        // nights it was at half its level or more most of the time: they
        // stand in the dark six and eight meters off for a long while, and
        // a note that never stops is a tap left running. From seven and a
        // half, with a fed fire it is under a third of its level nine
        // tenths of the time, and all of it for the last few seconds. A SILENCE TAKES IT, as it takes the wind, and with
        // one of them in a visitor's face there is nothing but that. A
        // visitor can turn it off (Settings), since a high note held is
        // hard on some ears: it tells nothing the steps and the heart do
        // not.
        score: {
            dread: { from: 7.5, full: 2.2, held: 0.28 },
            whine: {
                level: 0.011,
                curve: 1.3,
                tones: [
                    { hz: 2093, gain: 1, pan: -0.5 }, { hz: 2096.4, gain: 0.8, pan: 0.5 },
                    { hz: 2217.5, gain: 0.7, pan: 0.3 }, { hz: 2960, gain: 0.45, pan: -0.3 }
                ],
                rise: 200,
                tremolo: { rate: [4, 11], depth: [0.1, 0.45] },
                swell: 1.2,
                ease: 0.3,
                bend: 1.6
            },
            drone: {
                level: 0.016,
                floor: 0.3,
                tones: [{ wave: 'sawtooth', hz: 98, gain: 1 }, { wave: 'sawtooth', hz: 98.7, gain: 0.9 }, { wave: 'sawtooth', hz: 138.6, gain: 0.6 }],
                through: { type: 'lowpass', hz: 420, q: -3 },
                swell: 3
            },
            // A change smaller than these is not sent: a level, a pitch in
            // cents, a rate in hertz and a share.
            still: { level: 0.0002, cents: 3, rate: 0.2, shake: 0.02 }
        },

        // THE VISITOR'S OWN HEART (TASKS N7, sound.js `heartOf`): heard from
        // when one of them is inside `from` meters until none is inside
        // `till`, louder and quicker down to `full`. A fed fire holds them
        // outside five meters, so to hear it at all is to know that
        // something has got closer than the fire should let it. `every` is
        // seconds from beat to beat, and `level` the share of its loudness.
        // It is told of in words as it starts, at most once in `again`.
        heart: { from: 4.6, till: 5.1, full: 1.8, every: [0.95, 0.5], level: [0.4, 1], again: 25 },

        // THE VOICES, round one (TASKS N2). `bus` is which part of the mix,
        // `ref` the distance a voice is at its full level, `wet` its own
        // share of echo, `gap` the least time between two of it, and `vary`
        // how much each one differs from the last, so no two steps are the
        // same step. NONE OF THEM HAS A TONE IN IT: a pitch that rings is a
        // ding, and nothing in these woods dings.
        voices: {
            // A STEP IN DRY LEAVES, the sound the whole night is listened
            // for: three grains of crunch, a body in the middle a phone can
            // play, and a soft weight under them.
            step: {
                bus: 'figures', ref: 3, wet: 0.08, gap: 0.12,
                vary: { pitch: 0.14, level: 0.22 },
                layers: [
                    { noise: 'bandpass', hz: 2600, q: 0.9, gain: 0.046, attack: 0.004, decay: 0.032 },
                    { noise: 'bandpass', hz: 3500, q: 1.1, gain: 0.032, at: 0.055, attack: 0.003, decay: 0.028 },
                    { noise: 'bandpass', hz: 2000, q: 0.8, gain: 0.027, at: 0.12, attack: 0.005, decay: 0.05 },
                    { noise: 'bandpass', hz: 720, q: 0.8, gain: 0.027, attack: 0.006, decay: 0.04 },
                    { noise: 'lowpass', hz: 240, q: -3, gain: 0.04, attack: 0.008, decay: 0.05 }
                ]
            },
            // THE SAME STEP, CLOSE: heavier in the middle, a longer rustle
            // after it, and the weight of something as tall as a doorway.
            stepNear: {
                bus: 'figures', ref: 2, wet: 0.04, gap: 0.12,
                vary: { pitch: 0.12, level: 0.18 },
                layers: [
                    { noise: 'bandpass', hz: 2400, q: 0.8, gain: 0.053, attack: 0.004, decay: 0.04 },
                    { noise: 'bandpass', hz: 3300, q: 1.0, gain: 0.036, at: 0.06, attack: 0.003, decay: 0.035 },
                    { noise: 'bandpass', hz: 1800, q: 0.7, gain: 0.036, at: 0.13, attack: 0.006, decay: 0.08 },
                    { noise: 'bandpass', hz: 620, q: 0.8, gain: 0.049, attack: 0.006, decay: 0.06 },
                    { noise: 'lowpass', hz: 200, q: -3, gain: 0.071, attack: 0.008, decay: 0.07 }
                ]
            },
            // A TWIG GOING: one dry crack and its body.
            snap: {
                bus: 'figures', ref: 5, wet: 0.12, gap: 0.4,
                vary: { pitch: 0.1, level: 0.15 },
                layers: [
                    { noise: 'bandpass', hz: 3200, q: 2.5, gain: 0.06, attack: 0.0005, decay: 0.008 },
                    { noise: 'bandpass', hz: 1400, q: 1.4, gain: 0.044, attack: 0.001, decay: 0.022 }
                ]
            },
            // THEIR VOICE: wood on wood, twice, a little over half a second
            // apart. A knock and not a note: narrow bands that are over in
            // a thirtieth of a second.
            knock: {
                bus: 'figures', ref: 6, wet: 0.3, gap: 1.5,
                vary: { pitch: 0.05, level: 0.1 },
                layers: [
                    { noise: 'bandpass', hz: 540, q: 5, gain: 0.07, attack: 0.001, decay: 0.03 },
                    { noise: 'bandpass', hz: 1150, q: 4, gain: 0.04, attack: 0.0008, decay: 0.018 },
                    { noise: 'bandpass', hz: 2500, q: 1, gain: 0.025, attack: 0.0005, decay: 0.005 },
                    { noise: 'bandpass', hz: 520, q: 5, gain: 0.062, at: 0.58, attack: 0.001, decay: 0.03 },
                    { noise: 'bandpass', hz: 1100, q: 4, gain: 0.036, at: 0.58, attack: 0.0008, decay: 0.018 },
                    { noise: 'bandpass', hz: 2400, q: 1, gain: 0.022, at: 0.58, attack: 0.0005, decay: 0.005 }
                ]
            },
            // A FIGURE CAUGHT BY THE LIGHT: one small tick of wood settling.
            tick: {
                bus: 'figures', ref: 4, wet: 0.06, gap: 0.2,
                vary: { pitch: 0.12, level: 0.2 },
                layers: [
                    { noise: 'bandpass', hz: 1800, q: 3.5, gain: 0.031, attack: 0.0005, decay: 0.007 }
                ]
            },
            // ONE FOUND CLOSE (2026-12-19, `close` above). The tick is one
            // the light has caught, anywhere. Inside nine meters, caught by
            // the FLASHLIGHT, it is the whole of it stopping at once: one
            // knock of wood, and its open fingers after it, a handful of dry
            // ticks on no beat. The same family as the tick, so it means the
            // same thing, and more of it, so it means close. HIGH AND BONY:
            // the creak of one giving up is low and runs down, and is good
            // news, and this must never be taken for it. Not again within
            // `gap`, so a beam shaking at the edge of one does not chatter.
            rattle: {
                bus: 'figures', ref: 5, wet: 0.06, gap: 2.5,
                vary: { pitch: 0.1, level: 0.12 },
                layers: [
                    { noise: 'bandpass', hz: 460, q: 3, gain: 0.06, attack: 0.001, decay: 0.022 },
                    { noise: 'bandpass', hz: 1900, q: 3.5, gain: 0.04, attack: 0.0005, decay: 0.007 },
                    { noise: 'bandpass', hz: 2500, q: 4, gain: 0.058, at: 0.06, attack: 0.0005, decay: 0.006 },
                    { noise: 'bandpass', hz: 2900, q: 4, gain: 0.053, at: 0.1, attack: 0.0005, decay: 0.006 },
                    { noise: 'bandpass', hz: 2300, q: 4, gain: 0.048, at: 0.155, attack: 0.0005, decay: 0.006 },
                    { noise: 'bandpass', hz: 3100, q: 4, gain: 0.042, at: 0.18, attack: 0.0005, decay: 0.006 },
                    { noise: 'bandpass', hz: 2600, q: 4, gain: 0.034, at: 0.228, attack: 0.0005, decay: 0.006 },
                    { noise: 'bandpass', hz: 2800, q: 4, gain: 0.024, at: 0.262, attack: 0.0005, decay: 0.006 }
                ]
            },
            // BREATH, heard only when one is very near: in, and out.
            //
            // IT WAS THERE AND NOBODY HEARD IT (2026-12-19). It began at
            // three meters, nearly ten decibels under a fed fire, and was
            // level with the fire only at arm's length, which is a moment
            // before the night ends. Now it begins at five (`watch.breath`),
            // where the visitor's own heart does, it is the nearest one's
            // alone, and it is voiced to be heard: fuller, and with THE AIR
            // OF IT, the thin top a breath only has beside the ear. With
            // headphones it is placed where that one stands, so it is in the
            // ear on its side. Still nothing near the ceiling, and still
            // faint where it begins.
            breath: {
                bus: 'figures', ref: 1.5, wet: 0, gap: 2.4,
                vary: { pitch: 0.06, level: 0.12 },
                layers: [
                    { noise: 'bandpass', hz: 880, q: 0.7, gain: 0.02, attack: 0.45, hold: 0.15, decay: 0.2 },
                    { noise: 'bandpass', hz: 2600, q: 0.6, gain: 0.006, attack: 0.45, hold: 0.15, decay: 0.16 },
                    { noise: 'bandpass', hz: 620, q: 0.7, gain: 0.018, at: 1.2, attack: 0.3, hold: 0.1, decay: 0.3 },
                    { noise: 'bandpass', hz: 1900, q: 0.6, gain: 0.0045, at: 1.2, attack: 0.3, hold: 0.1, decay: 0.24 }
                ]
            },
            // (THE FLASHLIGHT'S SWITCH had a voice here until the flashlight
            // stayed on all night, 2026-12-13. No voice is kept that nothing
            // asks for. It is back, as `click` below, for the one moment
            // the light fails: the loss.)
            // A LOG PUT ON THE FIRE: its weight, its knock, and the sparks
            // going up after it.
            log: {
                bus: 'world', ref: 2, wet: 0.05, gap: 0.5,
                vary: { pitch: 0.1, level: 0.1 },
                layers: [
                    { noise: 'lowpass', hz: 260, q: -3, gain: 0.04, attack: 0.004, decay: 0.06 },
                    { noise: 'bandpass', hz: 700, q: 1, gain: 0.026, attack: 0.002, decay: 0.03 },
                    { noise: 'bandpass', hz: 3200, q: 0.8, gain: 0.012, at: 0.09, attack: 0.03, hold: 0.2, decay: 0.3 }
                ]
            },
            // ---- What a visitor can do about them (2026-12-13) ----------
            // A STEP GOING AWAY: one that has given up, walking back to the
            // trees. The same leaves, softer, with the crisp top taken
            // off, so by ear it is plainly not one coming.
            stepAway: {
                bus: 'figures', ref: 3, wet: 0.1, gap: 0.12,
                vary: { pitch: 0.14, level: 0.22 },
                layers: [
                    { noise: 'bandpass', hz: 2300, q: 0.9, gain: 0.03, attack: 0.005, decay: 0.035 },
                    { noise: 'bandpass', hz: 1700, q: 0.8, gain: 0.018, at: 0.07, attack: 0.006, decay: 0.05 },
                    { noise: 'lowpass', hz: 240, q: -3, gain: 0.026, attack: 0.008, decay: 0.05 }
                ]
            },
            // A SMALL ONE'S STEP: light, high and quick, two grains and
            // almost no weight under them.
            patter: {
                bus: 'figures', ref: 3, wet: 0.08, gap: 0.08,
                vary: { pitch: 0.16, level: 0.22 },
                layers: [
                    { noise: 'bandpass', hz: 3400, q: 1.0, gain: 0.044, attack: 0.003, decay: 0.022 },
                    { noise: 'bandpass', hz: 4300, q: 1.2, gain: 0.03, at: 0.04, attack: 0.002, decay: 0.02 },
                    { noise: 'bandpass', hz: 1100, q: 0.8, gain: 0.02, attack: 0.004, decay: 0.03 }
                ]
            },
            // THE TALLEST ONE'S STEP (2026-12-19, `watch.kinds.giant`): slow
            // and heavy. The same leaves, lower, with a long drag after
            // them and far more weight under them than anything else that
            // walks here, so it is known by ear before it is found.
            tread: {
                bus: 'figures', ref: 4, wet: 0.08, gap: 0.2,
                vary: { pitch: 0.1, level: 0.16 },
                layers: [
                    { noise: 'bandpass', hz: 2000, q: 0.8, gain: 0.039, attack: 0.005, decay: 0.045 },
                    { noise: 'bandpass', hz: 2900, q: 1.0, gain: 0.024, at: 0.07, attack: 0.004, decay: 0.04 },
                    { noise: 'bandpass', hz: 1500, q: 0.7, gain: 0.028, at: 0.15, attack: 0.008, decay: 0.1 },
                    { noise: 'bandpass', hz: 480, q: 0.8, gain: 0.047, attack: 0.008, decay: 0.08 },
                    { noise: 'lowpass', hz: 160, q: -3, gain: 0.072, attack: 0.012, decay: 0.1 }
                ]
            },
            // WOOD UNDER STRAIN, GIVING: each shake of a struggle (night.js
            // `grab`), at the seat. (It was one of them giving up, until
            // none did: 2026-12-20.) A creak is not a note held (nothing
            // here rings): it is a run of small ticks, closer together
            // and lower as the wood goes, and then one dry crack.
            creak: {
                bus: 'figures', ref: 5, wet: 0.15, gap: 0.12,
                vary: { pitch: 0.1, level: 0.12 },
                layers: [
                    { noise: 'bandpass', hz: 640, q: 4, gain: 0.036, attack: 0.002, decay: 0.014 },
                    { noise: 'bandpass', hz: 580, q: 4, gain: 0.036, at: 0.07, attack: 0.002, decay: 0.014 },
                    { noise: 'bandpass', hz: 520, q: 4, gain: 0.036, at: 0.125, attack: 0.002, decay: 0.014 },
                    { noise: 'bandpass', hz: 470, q: 4, gain: 0.036, at: 0.165, attack: 0.002, decay: 0.014 },
                    { noise: 'bandpass', hz: 420, q: 4, gain: 0.036, at: 0.195, attack: 0.002, decay: 0.014 },
                    { noise: 'bandpass', hz: 2700, q: 1.5, gain: 0.03, at: 0.25, attack: 0.0006, decay: 0.012 }
                ]
            },
            // A BURNING STICK: the air as it leaves the hand, the knock of
            // it landing with a crack or two, and its hiss as it goes out.
            toss: {
                bus: 'world', ref: 1, wet: 0, gap: 0.3,
                vary: { pitch: 0.1, level: 0.1 },
                layers: [
                    { noise: 'bandpass', hz: 950, q: 0.8, gain: 0.02, attack: 0.1, hold: 0.05, decay: 0.16 },
                    { noise: 'bandpass', hz: 2400, q: 0.9, gain: 0.012, attack: 0.08, decay: 0.12 }
                ]
            },
            land: {
                bus: 'world', ref: 4, wet: 0.08, gap: 0.3,
                vary: { pitch: 0.12, level: 0.15 },
                layers: [
                    { noise: 'lowpass', hz: 300, q: -3, gain: 0.04, attack: 0.004, decay: 0.05 },
                    { noise: 'bandpass', hz: 2600, q: 1.2, gain: 0.022, at: 0.04, attack: 0.0005, decay: 0.012 },
                    { noise: 'bandpass', hz: 3400, q: 1, gain: 0.014, at: 0.12, attack: 0.0005, decay: 0.01 }
                ]
            },
            hiss: {
                bus: 'world', ref: 4, wet: 0.05, gap: 0.5,
                vary: { pitch: 0.1, level: 0.12 },
                layers: [
                    { noise: 'bandpass', hz: 4800, q: 0.7, gain: 0.02, attack: 0.02, hold: 0.1, decay: 0.3 }
                ]
            },
            // ---- The flare and the storm (TASKS N5) ---------------------
            // A FLARE GOING UP: the thump of it leaving the hand, the rush
            // of it climbing, and the small crack and sizzle of it
            // catching, high over the seat.
            flare: {
                bus: 'world', ref: 1, wet: 0.15, gap: 0.5,
                vary: { pitch: 0.05, level: 0.06 },
                layers: [
                    { noise: 'lowpass', hz: 220, q: -3, gain: 0.05, attack: 0.003, decay: 0.06 },
                    { noise: 'bandpass', hz: 900, to: 2100, glide: 0.55, q: 0.8, gain: 0.034, attack: 0.05, hold: 0.22, decay: 0.12 },
                    { noise: 'bandpass', hz: 2300, q: 1.1, gain: 0.032, at: 0.56, attack: 0.001, decay: 0.03 },
                    { noise: 'bandpass', hz: 3600, q: 0.7, gain: 0.011, at: 0.58, attack: 0.05, hold: 0.7, decay: 0.3 }
                ]
            },
            // THUNDER: FAR, AND LOW (PRD 8.4). Three rolls, each slow to
            // come up and slower to go, with nothing sharp at the front of
            // it, so it is never the thing that makes a visitor jump. A
            // little of it is up where a phone can play it.
            thunder: {
                bus: 'world', ref: 32, wet: 0.3, gap: 2,
                vary: { pitch: 0.12, level: 0.1 },
                layers: [
                    { noise: 'lowpass', hz: 130, q: -3, gain: 0.07, attack: 0.18, hold: 0.35, decay: 0.5 },
                    { noise: 'bandpass', hz: 260, q: 0.7, gain: 0.034, attack: 0.14, hold: 0.25, decay: 0.45 },
                    { noise: 'bandpass', hz: 620, q: 0.7, gain: 0.011, attack: 0.1, hold: 0.15, decay: 0.3 },
                    { noise: 'lowpass', hz: 110, q: -3, gain: 0.055, at: 1.05, attack: 0.35, hold: 0.45, decay: 0.55 },
                    { noise: 'bandpass', hz: 480, q: 0.7, gain: 0.008, at: 1.2, attack: 0.3, hold: 0.2, decay: 0.35 },
                    { noise: 'lowpass', hz: 90, q: -3, gain: 0.04, at: 2.3, attack: 0.5, hold: 0.3, decay: 0.6 }
                ]
            },
            // ---- The night by ear (TASKS N7) ----------------------------
            // AN OWL, far off and high up. IT IS THE ONE VOICE HERE WITH A
            // PITCH (`pitched`), because a hoot with none is a cough. It
            // is still noise, in a band narrow enough to be a note, and
            // every note of it comes up softly and stops: nothing is
            // struck and nothing rings on. One, then two, then one.
            owl: {
                bus: 'world', ref: 14, wet: 0.3, gap: 4, pitched: true,
                vary: { pitch: 0.06, level: 0.12 },
                layers: [
                    { noise: 'bandpass', hz: 440, to: 425, glide: 0.2, q: 16, gain: 0.037, attack: 0.06, hold: 0.1, decay: 0.045 },
                    { noise: 'bandpass', hz: 880, q: 12, gain: 0.009, attack: 0.06, hold: 0.1, decay: 0.035 },
                    { noise: 'bandpass', hz: 450, q: 16, gain: 0.034, at: 0.62, attack: 0.04, hold: 0.04, decay: 0.035 },
                    { noise: 'bandpass', hz: 470, to: 420, glide: 0.34, q: 16, gain: 0.044, at: 0.86, attack: 0.07, hold: 0.2, decay: 0.06 },
                    { noise: 'bandpass', hz: 920, q: 12, gain: 0.011, at: 0.86, attack: 0.07, hold: 0.2, decay: 0.045 },
                    { noise: 'bandpass', hz: 435, to: 410, glide: 0.24, q: 16, gain: 0.034, at: 1.62, attack: 0.07, hold: 0.14, decay: 0.06 }
                ]
            },
            // A BRANCH COMING DOWN: it goes, it crashes through what is
            // under it, and it lands. A long untidy sound, and a step is a
            // short neat one.
            branch: {
                bus: 'world', ref: 7, wet: 0.2, gap: 3,
                vary: { pitch: 0.12, level: 0.15 },
                layers: [
                    { noise: 'bandpass', hz: 1500, q: 1.6, gain: 0.05, attack: 0.0008, decay: 0.026 },
                    { noise: 'bandpass', hz: 3000, q: 1, gain: 0.026, at: 0.26, attack: 0.002, decay: 0.02 },
                    { noise: 'bandpass', hz: 2300, q: 1, gain: 0.03, at: 0.36, attack: 0.002, decay: 0.028 },
                    { noise: 'bandpass', hz: 3400, q: 1, gain: 0.024, at: 0.49, attack: 0.002, decay: 0.02 },
                    { noise: 'lowpass', hz: 210, q: -3, gain: 0.06, at: 0.7, attack: 0.005, decay: 0.07 },
                    { noise: 'bandpass', hz: 1900, q: 0.8, gain: 0.034, at: 0.71, attack: 0.006, decay: 0.12 }
                ]
            },
            // A SMALL ANIMAL RUNNING OFF: seven feet down in under a second,
            // each softer than the last, with no weight in any of them. (A
            // small one of THEM is two grains and then a wait.)
            animal: {
                bus: 'world', ref: 4, wet: 0.08, gap: 3,
                vary: { pitch: 0.14, level: 0.18 },
                layers: [
                    { noise: 'bandpass', hz: 4300, q: 1.2, gain: 0.04, attack: 0.002, decay: 0.014 },
                    { noise: 'bandpass', hz: 4700, q: 1.2, gain: 0.036, at: 0.1, attack: 0.002, decay: 0.013 },
                    { noise: 'bandpass', hz: 4200, q: 1.2, gain: 0.035, at: 0.19, attack: 0.002, decay: 0.014 },
                    { noise: 'bandpass', hz: 4800, q: 1.2, gain: 0.03, at: 0.3, attack: 0.002, decay: 0.013 },
                    { noise: 'bandpass', hz: 4400, q: 1.2, gain: 0.026, at: 0.39, attack: 0.002, decay: 0.014 },
                    { noise: 'bandpass', hz: 4600, q: 1.2, gain: 0.02, at: 0.5, attack: 0.002, decay: 0.013 },
                    { noise: 'bandpass', hz: 4200, q: 1.2, gain: 0.014, at: 0.6, attack: 0.002, decay: 0.014 }
                ]
            },
            // THE VISITOR'S HEART: two soft thumps, the second lighter. All
            // of it is under the steps, so it never covers one, with just
            // enough in the middle for a phone to play.
            heart: {
                bus: 'visitor', ref: 1, wet: 0, gap: 0.2,
                vary: { pitch: 0.03, level: 0.06 },
                layers: [
                    { noise: 'lowpass', hz: 105, q: -3, gain: 0.085, attack: 0.014, decay: 0.045 },
                    { noise: 'bandpass', hz: 330, q: 0.9, gain: 0.018, attack: 0.01, decay: 0.03 },
                    { noise: 'lowpass', hz: 120, q: -3, gain: 0.06, at: 0.21, attack: 0.012, decay: 0.035 },
                    { noise: 'bandpass', hz: 390, q: 0.9, gain: 0.012, at: 0.21, attack: 0.008, decay: 0.025 }
                ]
            },
            // ---- The loss (finale.js, PRD 4.7) ---------------------------
            // THE FLASHLIGHT FAILING: its switch, in the hand. And ONE
            // knock, close, at the level of any other: their voice is two
            // (`knock`), and this is the half of it that is beside the ear.
            click: {
                bus: 'world', ref: 1, wet: 0, gap: 0.1,
                vary: { pitch: 0.03, level: 0.05 },
                layers: [
                    { noise: 'bandpass', hz: 2800, q: 2, gain: 0.03, attack: 0.0004, decay: 0.004 },
                    { noise: 'bandpass', hz: 900, q: 1.5, gain: 0.02, attack: 0.0006, decay: 0.008 }
                ]
            },
            rap: {
                bus: 'figures', ref: 1.2, wet: 0.05, gap: 1,
                vary: { pitch: 0.03, level: 0.05 },
                layers: [
                    { noise: 'bandpass', hz: 540, q: 5, gain: 0.07, attack: 0.001, decay: 0.03 },
                    { noise: 'bandpass', hz: 1150, q: 4, gain: 0.04, attack: 0.0008, decay: 0.018 },
                    { noise: 'bandpass', hz: 2500, q: 1, gain: 0.025, attack: 0.0005, decay: 0.005 }
                ]
            },
            // ---- THE FRIGHT'S VOICES (2026-12-20) ----
            // A RUNNING STEP: a step, harder, and close on the one before.
            run: {
                bus: 'figures', ref: 4, wet: 0.05, gap: 0.06,
                vary: { pitch: 0.16, level: 0.2 },
                layers: [
                    { noise: 'bandpass', hz: 2500, q: 0.8, gain: 0.052, attack: 0.003, decay: 0.03 },
                    { noise: 'bandpass', hz: 640, q: 0.8, gain: 0.049, attack: 0.004, decay: 0.045 },
                    { noise: 'lowpass', hz: 210, q: -3, gain: 0.069, attack: 0.005, decay: 0.05 }
                ]
            },
            // THE FLASHLIGHT FAILING, in the hand: its switch chattering.
            fizz: {
                bus: 'world', ref: 1, wet: 0, gap: 0.05,
                vary: { pitch: 0.1, level: 0.15 },
                layers: [
                    { noise: 'bandpass', hz: 4200, q: 2, gain: 0.034, attack: 0.0004, decay: 0.004 },
                    { noise: 'bandpass', hz: 3100, q: 2, gain: 0.028, at: 0.045, attack: 0.0004, decay: 0.004 },
                    { noise: 'bandpass', hz: 900, q: 1.5, gain: 0.022, attack: 0.0006, decay: 0.008 }
                ]
            },
            // THREE QUICK KNOCKS: every light is about to go.
            raps: {
                bus: 'figures', ref: 9, wet: 0.2, gap: 2,
                vary: { pitch: 0.03, level: 0.05 },
                layers: [
                    { noise: 'bandpass', hz: 560, q: 5, gain: 0.082, attack: 0.001, decay: 0.03 },
                    { noise: 'bandpass', hz: 1200, q: 4, gain: 0.046, attack: 0.0008, decay: 0.018 },
                    { noise: 'bandpass', hz: 540, q: 5, gain: 0.082, at: 0.17, attack: 0.001, decay: 0.03 },
                    { noise: 'bandpass', hz: 1150, q: 4, gain: 0.046, at: 0.17, attack: 0.0008, decay: 0.018 },
                    { noise: 'bandpass', hz: 520, q: 5, gain: 0.082, at: 0.34, attack: 0.001, decay: 0.03 },
                    { noise: 'bandpass', hz: 1100, q: 4, gain: 0.046, at: 0.34, attack: 0.0008, decay: 0.018 }
                ]
            },
            // ONE FOUND CLOSE. A crack, a weight under it, and two bands
            // torn upward a wrong interval apart, as wood shrieks when it
            // is split green.
            sting: {
                bus: 'figures', ref: 6, wet: 0.1, gap: 1.5, loud: true, pitched: true,
                vary: { pitch: 0.06, level: 0.05 },
                layers: [
                    { noise: 'lowpass', hz: 190, q: -3, gain: 0.172, attack: 0.002, hold: 0.03, decay: 0.09 },
                    { noise: 'bandpass', hz: 1300, q: 0.7, gain: 0.146, attack: 0.001, hold: 0.02, decay: 0.05 },
                    { noise: 'bandpass', hz: 900, to: 2500, glide: 0.2, q: 9, gain: 0.129, attack: 0.012, hold: 0.24, decay: 0.1 },
                    { noise: 'bandpass', hz: 1270, to: 3300, glide: 0.22, q: 9, gain: 0.095, attack: 0.014, hold: 0.22, decay: 0.1 }
                ]
            },
            // THE KNOCK THAT ENDS A SILENCE: on the log the visitor is
            // sitting on.
            slam: {
                bus: 'figures', ref: 4, wet: 0.12, gap: 1.5, loud: true,
                vary: { pitch: 0.03, level: 0.04 },
                layers: [
                    { noise: 'lowpass', hz: 160, q: -3, gain: 0.202, attack: 0.002, hold: 0.02, decay: 0.08 },
                    { noise: 'bandpass', hz: 520, q: 5, gain: 0.168, attack: 0.001, decay: 0.03 },
                    { noise: 'bandpass', hz: 1150, q: 4, gain: 0.101, attack: 0.0008, decay: 0.018 },
                    { noise: 'bandpass', hz: 2500, q: 1, gain: 0.059, attack: 0.0005, decay: 0.006 }
                ]
            },
            // ONE OF THEM IN THE VISITOR'S FACE (the grab, and the loss): a
            // second and a half of wood shrieking, with its teeth going.
            // Heard at the seat, and cut dead as the picture goes black.
            shriek: {
                bus: 'figures', ref: 1, wet: 0.06, gap: 1, loud: true, pitched: true,
                vary: { pitch: 0.03, level: 0.03 },
                layers: [
                    { noise: 'lowpass', hz: 150, q: -3, gain: 0.146, attack: 0.004, hold: 1.15, decay: 0.08 },
                    { noise: 'bandpass', hz: 720, to: 1950, glide: 0.75, q: 10, gain: 0.112, attack: 0.02, hold: 1.1, decay: 0.07 },
                    { noise: 'bandpass', hz: 1020, to: 2760, glide: 0.8, q: 10, gain: 0.086, attack: 0.03, hold: 1.1, decay: 0.07 },
                    { noise: 'bandpass', hz: 3100, q: 0.6, gain: 0.073, attack: 0.01, hold: 1.12, decay: 0.05 },
                    { noise: 'bandpass', hz: 2400, q: 4, gain: 0.103, at: 0.43, attack: 0.0005, decay: 0.008 },
                    { noise: 'bandpass', hz: 2900, q: 4, gain: 0.103, at: 0.85, attack: 0.0005, decay: 0.008 },
                    { noise: 'bandpass', hz: 2600, q: 4, gain: 0.103, at: 0.9, attack: 0.0005, decay: 0.008 }
                ]
            },
            // ONE OF THEM GOING UP (2026-12-20, evening): the air it catches
            // with, and then what it is made of shrieks as it goes, two
            // bands torn upward a wrong interval apart, and it cracks. IT IS
            // UNDER THE CEILING, as the loud three are not: this is heard
            // thirty times a night, and a jolt heard that often is a noise.
            scream: {
                bus: 'figures', ref: 6, wet: 0.14, gap: 0.3, pitched: true,
                vary: { pitch: 0.14, level: 0.08 },
                layers: [
                    { noise: 'lowpass', hz: 280, q: -3, gain: 0.033, attack: 0.012, hold: 0.08, decay: 0.22 },
                    { noise: 'bandpass', hz: 840, to: 2350, glide: 0.42, q: 9, gain: 0.026, attack: 0.02, hold: 0.3, decay: 0.16 },
                    { noise: 'bandpass', hz: 1180, to: 3150, glide: 0.46, q: 9, gain: 0.02, attack: 0.03, hold: 0.28, decay: 0.16 },
                    { noise: 'bandpass', hz: 2900, q: 2.5, gain: 0.04, at: 0.44, attack: 0.0005, decay: 0.009 },
                    { noise: 'bandpass', hz: 1500, q: 3.5, gain: 0.03, at: 0.58, attack: 0.0005, decay: 0.008 }
                ]
            },
            // ONE BURNING IN THE MORNING: it splits, and falls.
            split: {
                bus: 'figures', ref: 5, wet: 0.1, gap: 0.6,
                vary: { pitch: 0.08, level: 0.08 },
                layers: [
                    { noise: 'bandpass', hz: 2900, q: 2.5, gain: 0.063, attack: 0.0005, decay: 0.009 },
                    { noise: 'bandpass', hz: 620, q: 3, gain: 0.059, attack: 0.001, decay: 0.028 },
                    { noise: 'lowpass', hz: 230, q: -3, gain: 0.056, attack: 0.004, decay: 0.07 },
                    { noise: 'bandpass', hz: 1500, q: 3.5, gain: 0.037, at: 0.12, attack: 0.0005, decay: 0.008 },
                    { noise: 'bandpass', hz: 1100, q: 3.5, gain: 0.033, at: 0.21, attack: 0.0005, decay: 0.009 },
                    { noise: 'bandpass', hz: 1800, q: 3.5, gain: 0.026, at: 0.3, attack: 0.0005, decay: 0.008 }
                ]
            },
            // THE TENT, SHAKEN: cloth, twice.
            rustle: {
                bus: 'world', ref: 5, wet: 0.08, gap: 0.8,
                vary: { pitch: 0.1, level: 0.12 },
                layers: [
                    { noise: 'bandpass', hz: 1700, q: 0.6, gain: 0.03, attack: 0.04, hold: 0.12, decay: 0.07 },
                    { noise: 'bandpass', hz: 2600, q: 0.7, gain: 0.018, attack: 0.03, hold: 0.1, decay: 0.06 },
                    { noise: 'bandpass', hz: 1500, q: 0.6, gain: 0.026, at: 0.3, attack: 0.04, hold: 0.14, decay: 0.09 },
                    { noise: 'lowpass', hz: 260, q: -3, gain: 0.024, at: 0.02, attack: 0.02, hold: 0.1, decay: 0.08 }
                ]
            },
            // THE FIRE CRACKING, from where the fire is.
            pop: {
                bus: 'world', ref: 2, wet: 0.03, gap: 0.1,
                vary: { pitch: 0.3, level: 0.35 },
                layers: [
                    { noise: 'bandpass', hz: 2600, q: 1.2, gain: 0.028, attack: 0.0005, decay: 0.01 },
                    { noise: 'bandpass', hz: 900, q: 0.9, gain: 0.017, attack: 0.001, decay: 0.03 }
                ]
            }
        }
    },

    // THE FALSE ALARMS (PRD 8.3, alarms.js): the `first` of them this many
    // seconds into the dark, and then one `every` so often, if the woods have
    // been quiet for `clear` seconds and will be for as long after. One that
    // finds no such moment within `wait` is let go. `acts` is what each act
    // may have, and for each kind its `range` and the height it is made at.
    // It comes from the one of `tries` directions with the most room.
    alarms: {
        first: [10, 16], every: [16, 28], clear: 1, wait: 12, tries: 16,
        acts: [['owl', 'animal'], ['owl', 'branch', 'animal'], ['branch']],
        kinds: {
            owl: { range: [26, 40], height: 8 },
            branch: { range: [14, 30], height: 2 },
            animal: { range: [10, 16], height: 0.1 }
        }
    },

    // ---- The night's rules (TASKS N3) -------------------------------------------

    // THE WOOD (PRD 5.3 and 5.4, fire.js). The fire starts low, which is
    // what makes the lesson's second line honest. A log is worth `log` of a
    // full fire, and is put on by looking within `cone` of the fire and
    // holding the action for `seconds`.
    //
    // THE CONE IS WIDE ENOUGH THAT THE VIEW THE NIGHT OPENS ON IS ON THE
    // FIRE. It was 14 degrees, and the opening view has the fire 16 degrees
    // under the middle of the screen: plainly in the picture, and not
    // "looked at". Steve's first play, 2026-12-13: "nothing happens when I
    // hold or click." A visitor has no mark for the middle of the screen,
    // so "look at it" has to mean what it means to a person, which is that
    // the fire is in front of them. The cost of feeding is still the turn
    // toward the fire, away from whatever is behind.
    fuel: {
        start: 0.55,
        log: 0.35,
        // `ring` is how far above the fire's own point the dial is drawn,
        // in meters: on the flames, and the word under it on the stones.
        // (Clear above the flames is the middle of the view at home, and
        // the middle of the view is where a visitor is looking for them.)
        feed: { seconds: 2, cone: 22 * DEG, ring: 0.12 },
        // Under this the fire is low, and is said to be, once.
        low: 0.25,
        // A log on a dead fire catches over this many seconds (PRD 5.3):
        // a fire let go out is not back at one press.
        catch: 6
    },

    // HOW A FIGURE BEHAVES (PRD 5.2, PLANNING 6, watchers.js). A step is
    // `step` meters. It begins `from` meters out, within `rear` of straight
    // behind the seat. Caught by the light, its `nerve` is a wait in the
    // dark, in seconds, before it steps again. A step into light is never
    // taken, and is tried again every `retry` seconds. Its footing is
    // `margin` clear of every trunk, `apart` from any other figure and
    // `firePit` from the fire, and is found by trying each `veer` (radians
    // off the straight line to the seat) in turn.
    watch: {
        step: 0.75,
        // (They began twenty to twenty-six meters out until 2026-12-20's
        // evening. Nothing can be done about one past ten, and lighting it
        // only stops it, so the walk in was a quarter of a minute of a
        // visitor waiting for it: see `stare`. Now each begins a step or
        // four outside that, still well out in the dark: the fire's own
        // circle is six and a half.)
        from: [10.5, 13.5],
        rear: 70 * DEG,
        // THE FIRST OF A NIGHT COMES IN BESIDE THE PICTURE (2026-12-20): this
        // far round from where the visitor is looking, to one side or the
        // other, so that a short turn finds it. It came from behind the
        // seat, half a turn away, on a visitor's first ten seconds.
        beside: [38 * DEG, 72 * DEG],
        nerve: [0.5, 2],
        retry: 0.25,
        margin: 0.4,
        apart: 0.9,
        firePit: 0.9,
        veer: [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05],
        // THE TENT AND THE CAMP ARE GONE ROUND, AND NOT COME THROUGH (Steve,
        // 2026-12-19: figures "from the other side of the tent usually get
        // blocked by the tent"). Nobody begins on a line from the seat the
        // tent is in the way of, or within `tentClear` of one: out there
        // the cloth hides all of it and stops the beam. And one that has no
        // step toward the seat because of a thing in the camp steps to the
        // side, looking `round` steps ahead for the shorter way past it
        // (watchers.js `footingRound`).
        tentClear: 8 * DEG,
        round: 8,
        // THE FIRST OF THEM BEGINS NEARER, `first` meters out and not
        // `from`, and so does any that comes with nobody else coming (see
        // `lull`) (Steve, 2026-12-13: "it currently takes too long for the
        // first figure to show up, I'm worried people will quit the game
        // before they even see a figure"). At thirty meters it is a thin
        // dark shape among the trunks and a long walk from mattering. At
        // twenty it is plainly a figure the moment the beam crosses it,
        // and still well outside any light the fire can throw.
        first: [10.5, 12.5],
        // THE WOODS ARE NEVER EMPTY FOR LONG (Steve, 2026-12-20: "there's
        // too much of a lull between the first figure and the next group.
        // By 11:00pm on the game clock I had only seen one figure", and a
        // new visitor "is likely to get bored and quit the game after a few
        // seconds of inactivity"). The first one is stared down in a few
        // seconds and goes back to rest, and the next was due at 50
        // seconds, which is 11:04 on the clock. Measured over six seeds
        // with a visitor who answers what can be heard: 30 to 41 seconds
        // at a stretch with nobody coming inside 24 meters, on every level.
        // Moving the hours alone left 12 to 31.
        //   seconds   with NOBODY COMING, whoever is due soonest (one
        //             resting after being sent back, or the next arrival)
        //             comes within this long, and begins `first` meters
        //             out like the first of the night (watchers.js
        //             `fillLull`, `arrivalFor`). Nobody is added, and one
        //             alone is the gentlest thing a night asks.
        //   flare     and not for this long after a flare has driven them
        //             back: the longest rest there is (`stare.rest`), so a
        //             flare still buys all the quiet it did.
        lull: { seconds: 4, flare: 12 },
        // WHERE A NEW ONE COMES FROM (PLANNING 6): of `tries` places round
        // the circle, the one with the most room from every figure already
        // out there, with a place straight behind the seat counting
        // `rearBias` more than its room and a place dead ahead not at all.
        tries: 24,
        rearBias: 2,
        // THE LEAD (PRD 5.2): inside `lead` meters only one of them comes
        // on at a time, the nearest that is not held. The rest wait. And
        // `touch` is as near the seat as a step can land.
        lead: 3,
        touch: 0.45,
        // Its nerve is this share of itself in each act: caught by the
        // light late in the night, it waits less before it dares again.
        nerveByAct: [1, 0.8, 0.6],
        // One step in this many also changes how it holds itself, and
        // inside `reachWithin` meters it is down at the visitor's height
        // with its hands up (`reachAs`, below).
        //
        // THE NEARER IT HAS COME, THE WORSE IT IS TO FIND (Steve,
        // 2026-12-19: "The figures still don't look scary"). It was the
        // same four poses at any distance, so the one at the fire's edge
        // was the one from thirty meters, larger. `poses` is which of them
        // it takes in turn `within` each distance, nearest first
        // (carving.js POSES): bent over the camp with its hands open,
        // then its head over on its shoulder, and far off as it always
        // stood. Its mouth is wider open in each.
        //
        // AND THEN (Steve, 2026-12-23: "the figures still aren't scary
        // enough") WHAT IS FOUND IS NOT A THING THAT HAS BEEN STANDING
        // THERE. Every pose above was composed, on both feet, facing the
        // seat from the first. Now, farthest first:
        //   past 10.4 m   its BACK is to the seat (`back`). That is past
        //                 where one can be burned (`stare.reach`), so by
        //                 the time anything can be done about it, it is
        //                 looking.
        //   to 9          its head has come round OVER its shoulder, the
        //                 body still turned away (`over`)
        //   to 6.4        it faces the seat in the middle of a STRIDE, a
        //                 foot off the ground, the other way round at each
        //                 step (`every: 1`)
        //   to 4          half way down, a hand to the ground (`prowl`)
        // and inside `reachWithin` it is the crouch, as it was. A band
        // marked `far` is one where it has not yet faced the seat, and one
        // that has faced it (watchers.js `noticed`) is never in one again.
        // WHERE A POSE WOULD PUT ITS HEAD INTO LIGHT IT IS NOT STANDING IN,
        // which at the edge of the firelight a stride always would, it has
        // the band's `else`: the same step stopped short, upright.
        // (`loom`, `crook`, `tilt` and `lift` are still carved, and a
        // caller still stands with its head lifted.) INSIDE NINE METERS IT
        // HAS FACED THE SEAT, which is the same nine inside which one
        // caught by the flashlight is heard to stop (`sound.close`).
        poseEvery: 3,
        poses: [
            { within: 6.4, of: ['prowl', 'prowlRight'], every: 1, else: ['halt', 'haltRight'] },
            { within: 9, of: ['stride', 'strideRight'], every: 1, else: ['halt', 'haltRight'] },
            { within: 10.4, of: ['over', 'overRight'], far: true },
            { within: Infinity, of: ['back'], far: true }
        ],
        // IT POINTS (watchers.js `pointFor`). One that steps to between
        // `band` meters, while another of them is coming, free, inside
        // `within` meters and more than `turn` round the seat from it, is
        // found with an arm out to the side that other is round on. For
        // `steps` steps each time it comes.
        point: { band: [6, 10.4], turn: 130 * DEG, within: 9, steps: 2 },
        // IT COMES ON ALL FOURS (watchers.js `crawlFor`). One in `every`,
        // by who it is and how many times it has come (`at` is which of
        // them), crawls this time out: between `band` meters it is down on
        // its hands, one way round and then the other (`as`), wherever the
        // ground ahead of it and beside it is clear (`room`, each
        // `[ahead, beside]` in meters at size one). Not the giant: on its
        // hands it is as long as the tent. AND NOT THE ONE WITH THE LONG
        // ARM (`never`, by carving): an arm half as long again does not
        // reach the ground, it goes a forearm under it.
        crawl: {
            every: 3, at: 1, band: [4, 9], as: ['crawl', 'crawlRight'], kinds: ['tall', 'small'], never: ['longarm'],
            room: [[0.8, 0], [1.5, 0], [0.5, 0.7]]
        },
        // IT IS UP A TREE (watchers.js `perchFor`). One in `every` climbs
        // this time out: it is not found on the ground where it arrives but
        // on the nearest trunk within `near` meters of there, on the side
        // facing the seat, `off` of its own size out from the bark, with
        // its feet `up` meters off the ground and its face turned down to
        // the seat (`pose`). The trunk must stand in `band` meters. It
        // stays `stay` seconds at the least before the step that brings
        // it down. A trunk is bare to four and a half meters at the least
        // (`woods.tree.trunk.share`), and the top of one up it is under
        // that.
        climb: { every: 4, at: 2, band: [9.5, 13.5], near: 2.6, off: 0.3, up: 2, stay: 8, pose: 'cling', kinds: ['tall', 'small'] },
        reachWithin: 4,
        // CLOSE, IT COMES DOWN TO THE VISITOR (Steve, 2026-12-23: "the
        // user's flashlight usually ends up at waist level - so I'm
        // basically looking at the figures' stomachs"). It reached, which
        // is a pose that stands: three meters of it, with its face well
        // over two meters up, and a flashlight held level from a seat is
        // under one. So what a visitor turned and found was a pair of legs.
        // Now it squats, with its face at the height of theirs and a hand
        // open either side of it (carving.js `crouch`), and `reachAs` is
        // the two ways round it does that, taken turn about as it steps:
        // found twice, it is not found the same. One that could not squat
        // without putting its face into light reaches as it used to, which
        // stands where it stands (watchers.js).
        //
        // HOW FAR DOWN IS BY HOW TALL IT IS. The face is wanted where the
        // flashlight is, 0.87 m up, and the same squat does not put a
        // small one's there: a kind that has a `reachAs` of its own
        // (`kinds.small`) uses that.
        reachAs: ['crouch', 'crouchRight'],
        // ONE BEHIND A TRUNK LOOKS ROUND IT (PRD 6.2, TASKS N8): a step
        // that lands it within `near` meters of a trunk that is between it
        // and the seat, and no more than `beside` past that trunk's edge,
        // leaves it leaning out to the clearer side. Only where a trunk
        // gives cover (`torch.cover`), and its light is measured where it
        // leans (light.js figurePoints), so a head that is out is lit.
        lean: { near: 1.9, beside: 0.2 },
        // Inside `within` meters the nearest of them is heard to breathe
        // (PRD 6.3). It was three meters, which is a step or two before the
        // night ends. It is where a fire let fall under half stops holding
        // them (the circle is 6.5 meters now, 2026-12-20, and was ten),
        // where the visitor's own heart begins (`sound.heart.from`), and
        // where one found in the beam is a shock (`scare.find.within`): ONE
        // LINE FOR "CLOSE". To hear either is to know one has got closer
        // than the fire should let it.
        breath: { within: 4.6, every: [2.6, 4.2], height: 1.7 },
        // The insects thin as one comes near: from `from` meters, gone at
        // `full`.
        hush: { from: 14, full: 5 },

        // STARING ONE DOWN (2026-12-13, config `play.stare`). A pass of
        // the flashlight makes one wait. THE FLASHLIGHT KEPT ON ONE wears
        // its will away, and with none left it goes back to the trees as
        // soon as the light lets it move, and comes again later from
        // somewhere else. So every second of light is a choice between
        // stopping many and beating one.
        //   seconds  how long it takes with the light on it at exactly
        //            the holding level (the far end of the beam)
        //   most     more light is quicker, up to this many times the
        //            holding level: one let come close is beaten fast,
        //            which is the brave way and the risky one
        //   recover  seconds out of the flashlight for a will to come all
        //            the way back, so a sweep that only passes over them
        //            beats nobody
        //   away     seconds a step as it goes, `back` the distance at
        //            which it is gone, and `rest` how long before it
        //            comes again
        // ONLY THE FLASHLIGHT DOES THIS. The fire holds them at its edge
        // all night, and if that wore them down the fire would win the
        // night by itself.
        stare: {
            // A FAR ONE TAKES A LONG LOOK, AND A NEAR ONE A SHORT ONE
            // (2026-12-20). It was 5 seconds at the holding level and
            // never quicker than a third of that, which the beam reaches
            // at seventeen meters: so every one of them, wherever it
            // stood, was sent back by the same two seconds, and a night
            // was that, forty times. Now the light on it counts all the
            // way: about five seconds at thirteen meters, three at seven,
            // under two at the fire's edge. Letting one come close is the
            // quick way to be rid of it, and it is the frightening way.
            //
            // AND PAST `reach` METERS IT IS NOT WORN DOWN AT ALL
            // (2026-12-20). The light holds it there, as light does, and
            // that is all. Steve, of a night where every one of them was
            // sent back from the trees: "the figures look too small", and
            // "it's just the same thing from start to finish". So each of
            // them has to be let in to where it fills a third of the
            // picture before anything can be done about it, and a night
            // has half as many of them in it, each one nearer. Ten meters
            // takes in the edge of a full fire's light on every side. (One
            // that stands off and knocks is reached wherever it stands.)
            //
            // AND IT TAKES A PRESS (2026-12-20, evening). Light kept on one
            // wore it down by itself, which is a thing to wait for. Now the
            // flashlight only holds, and the action held with the
            // flashlight on one BURNS it (watchers.js). `seconds`, `most`
            // and `reach` are as above and are now the burn's. AND ONE THAT
            // DRIVEN BACK IS ANOTHER MATTER (`driven`): a flare, or shaking
            // one of them off, sends every one of them walking back to the
            // trees, and those stay away as long as any of them used to. A
            // flare is spent to buy that quiet. AND ONE THAT
            // HAS GONE IS NOT GONE LONG: `rest` was fourteen to twenty-four
            // seconds, which with the walk in after it was half of a night
            // spent with nothing to act on (measured: 52 to 57 percent of
            // Easy, 43 to 50 of Medium).
            seconds: 19, most: 16, reach: 10, recover: 3, away: 0.32, back: 19, rest: [5, 9], driven: [14, 24],
            // How far round a thing one that is going back may turn, to
            // either side, before it goes along the circle it stands on.
            veer: [0.35, 0.7, 1.05, 1.4]
        },

        // THEY ARE NOT ALL ALIKE (config `play.kinds`, each level's
        // `cast`). Each kind is a scale of the one carving and a few
        // multipliers on the one behavior:
        //   size   of the carved figure, and of where its light is measured
        //   pace   of the seconds between its steps (under 1 is quicker)
        //   will   of the seconds it takes to stare down
        //   nerve  of the wait after the light has caught it
        //   tall    the ones the night began with
        //   small   HALF THE HEIGHT AND TWICE AS QUICK. It has to be
        //           answered at once, and one steady look sends it back
        //   caller  IT DOES NOT COME IN. It stands off among the trees and
        //           knocks (their voice, PRD 6.4), and at each knock every
        //           other one out there loses its wait and steps. Light on
        //           it silences it, and staring it down sends it away.
        //           (And it draws the fire down as it does: `draw`.)
        //   giant   THE TALLEST, AND THERE IS ONE, LATE (2026-12-19, so the
        //           last stretch of a night has something in it the rest
        //           had not). A third taller again, three and a half
        //           meters, so close in its face is found by looking UP.
        //           Slow and heavy, heard before it is found (`tread`), and
        //           it takes half as long again to stare down. Its pace is
        //           kept under what `cues.keep` allows the slowest walker
        //           (tests/nightmare-cues), or its glint would be lost
        //           between two of its own steps.
        kinds: {
            // EVERY ONE OF THEM IS BIGGER (Steve, 2026-12-20: "the figures
            // look too small and not scary enough"). A tall one was 2.7 m
            // and is 3.1, the tallest was 3.5 and is over 4, and the small
            // one, which was a child's height, is a grown man's. `runs` is
            // whether it ever breaks into a run (`scare.rush`): the tallest
            // is too heavy to.
            tall: { size: 1.15, pace: 1, will: 1, nerve: 1 },
            // (`reachAs` is how a small one is found close: not so far down
            // as the rest, or its face is under a level beam. `watch.reachAs`.)
            small: { size: 0.75, pace: 0.5, will: 0.3, nerve: 0.5, reachAs: ['hunch', 'hunchRight'] },
            caller: { size: 1.15, pace: 1, will: 0.8, nerve: 1 },
            giant: { size: 1.5, pace: 1.2, will: 1.5, nerve: 1, runs: false }
        },
        // The caller stands `from` meters out and knocks every `every`
        // seconds, the first time `first` seconds after it has come. A
        // knock sets each of the others stepping within `hurry` seconds.
        //
        // EACH KNOCK DRAWS THE FIRE DOWN (config `play.calls`, TASKS N7),
        // and that is what makes it have to be answered. The circle falls to
        // what is left after `most` of it over `fall` seconds, stays there
        // for `hold` and comes back over `rise`, and in that dark every one
        // of them the flashlight is not on takes a step. Then the light is
        // back, and they are all nearer.
        // WHY: until this, NOTHING THE FIRE HELD EVER GOT IN, so a visitor
        // who looked at the fire all night, fed it, and heard nothing saw
        // the morning on Easy and on Medium (measured, 2026-12-16). Steve,
        // three days before: "the only strategy that I can think of is
        // making sure the wood lasts until dawn." A knock unanswered now
        // brings them in through a full fire, and it is answered by finding
        // it, which is done by ear.
        caller: {
            from: [12, 15], every: [9, 13], first: 4, hurry: [0.15, 0.75], pose: 'lift', height: 1.9,
            draw: { most: 0.8, fall: 0.25, hold: 0.8, rise: 0.6 }
        }
    },

    // THE THREE NIGHTS (PRD 5.7, TASKS N4). For each:
    //   dark       seconds from the fall of night to morning
    //   arrivals   when each figure starts in from the trees, in seconds of
    //              the dark (PLANNING 6): two, three or four to an act.
    //              THE FIRST IS THERE AS THE DARK COMES, on every night: it
    //              was eight to fifteen seconds in, which with dusk before
    //              it was most of a minute of nothing.
    //   stepEvery  seconds a step in the first act and in the last
    //   burn       seconds from a full fire to a dead one in calm air
    //   weather    how much faster it burns in the second act, for the
    //              wind, and in the third, for the rain (`weather`)
    //   logs, flares   how many of each the night begins with
    //   cast       which kind each arrival is (`watch.kinds`), in the order
    //              of `arrivals`. The first act is the tall ones alone, the
    //              second brings a small one, and the last a caller, so
    //              each act asks something the one before did not. AND THE
    //              LAST TALL ONE OF EVERY NIGHT IS THE TALLEST (`giant`): it
    //              takes a tall one's place and adds nobody.
    //
    //   scares     the night's set pieces (`scare`, scares.js), which are
    //              shuffled and spread over the dark by the night's seed,
    //              so no two nights have them in the same order or at the
    //              same hour.
    //
    // FEWER OF THEM, AND NEARER (2026-12-20). A night had six, nine or
    // twelve, standing ten meters off. It has four, five or seven, and the
    // woods are still never empty for long (`watch.lull`): one sent back
    // rests and comes again. Each one is now somebody.
    //
    // THE BURN TIMES ARE SOLVED FROM THE ECONOMY, NOT THE OTHER WAY ROUND.
    // What is designed is wood on hand against wood burned over the whole
    // night (night.js woodOf, held in bands by tests/nightmare-night): 1.9
    // on Easy, 1.12 on Medium, which is about one log to spare, and 0.93 on
    // Hard, which is short on purpose. PRD Draft 3 gave 170, 140 and 130
    // seconds, and worked through, those come to 1.74, 1.05 and 0.86.
    //
    // A NIGHT IS THREE OR FOUR MINUTES (2026-12-20, evening, Steve: "We need
    // to optimize the game for people with no attention span"). It was five
    // and a quarter and six and a quarter. Every hour on its clock now has a
    // piece of its own (`scares`, one to an hour: scares.js), and the wood
    // is solved again to the same economy: fewer logs, each worth as much,
    // burning as fast as keeps the ratios above. THE SECOND OF THEM COMES
    // IN THE FIRST QUARTER OF A MINUTE: with one of them in the woods, every
    // time it was burned there was nothing to do until it came back.
    //   pack       how many small ones come together, in the hour that has
    //              them (`scare.pack`)
    levels: {
        easy: {
            name: 'Easy', note: 'A long fire and plenty of wood.',
            dark: 180, arrivals: [1.5, 16, 60, 110],
            stepEvery: [1.3, 0.9], burn: 144, weather: [1.2, 1.5], logs: 7, flares: 3,
            cast: ['tall', 'tall', 'caller', 'giant'],
            scares: ['silence', 'lure', 'blackout', 'twins', 'gutter', 'pack'], pack: 2
        },
        medium: {
            name: 'Medium', note: 'About one log to spare.',
            // (2026-12-20, Steve's QA: "Medium difficulty still plays a
            // little too easy." It had five of them at Easy's pace and a
            // half. Now six, the sixth a tall one late on, and each steps
            // about a tenth sooner.)
            dark: 210, arrivals: [1.5, 14, 40, 70, 100, 134],
            stepEvery: [1.0, 0.62], burn: 122, weather: [1.3, 1.7], logs: 6, flares: 2,
            cast: ['tall', 'tall', 'small', 'caller', 'tall', 'giant'],
            scares: ['silence', 'lure', 'blackout', 'twins', 'gutter', 'pack'], pack: 3
        },
        hard: {
            name: 'Hard', note: 'Not quite enough wood.',
            dark: 240, arrivals: [1.5, 12, 36, 66, 100, 146, 173],
            stepEvery: [0.9, 0.55], burn: 118, weather: [1.35, 1.8], logs: 6, flares: 1,
            cast: ['tall', 'tall', 'small', 'caller', 'tall', 'giant', 'small'],
            scares: ['silence', 'lure', 'blackout', 'twins', 'gutter', 'pack'], pack: 4
        }
    },

    // THE NIGHT'S ARC (PRD 4, PLANNING 8), on the dark's own clock.
    //   dusk    how long dusk is taken to be in the wood arithmetic. In
    //           play it is as long as the lesson needs: about this on a
    //           first night, and nine seconds on any night after.
    //   acts    where the first act ends, and the second, as shares of the
    //           dark before first light
    //   dawn    FIRST LIGHT: the last seconds of the dark, in which the sky
    //           grays and they can still step. The night is won when it is
    //           light enough to hold them (PLANNING 4.4).
    //   clock   the hour shown: the dark runs from 10:00 p.m. to 6:00 a.m.,
    //           in minutes after the midnight before
    //   knock   their knock opens the second act and the third (PRD 6.4),
    //           `after` seconds in, from `range` meters: nearer in the last
    arc: {
        dusk: 8,
        acts: [0.3, 0.65],
        dawn: 20,
        clock: { from: 22 * 60, to: 30 * 60 },
        knock: { after: 1.5, range: [30, 16], height: 1.4 }
    },

    // HOW A NIGHT ENDS, STAGED (finale.js, PLANNING 13, TASKS N6).
    //   won   MORNING. The light comes up over `rise` seconds, from the
    //         gray the night ended in to plain day, with every one of them
    //         standing where it found them. The visitor keeps the view,
    //         free to look round at them, and the card comes after `card`
    //         seconds or sooner on a press.
    //   lost  CAUGHT. Every sound stops at once and the picture runs on.
    //         After `quiet` seconds the lights go out. Between the two
    //         `glimpse` times the flashlight comes back, at `dim` of its
    //         strength, on the one that reached the seat: `range` meters
    //         in front of the view and reaching, with the view tipped up
    //         `pitch` to its face and turned `aside` so the beam, which
    //         is in the hand, is on it. It got there in the dark. One
    //         knock at `knock`, black at `black`, and the card at `card`.
    //         (THE PITCH IS THE BEAM'S, NOT THE EYE'S. At arm's length the
    //         beam is a disc 0.6 m across, a hand's drop below the middle
    //         of the view, so the view is tipped past the face to put the
    //         disc on it. Tipped only to the face, at 36 degrees, the
    //         preview lit its chest and left the face black.)
    //         WITHOUT THE GLIMPSE (a visitor who asks for less motion)
    //         the picture goes to black over `fade` seconds instead, from
    //         the moment the lights go.
    //         THE GLIMPSE IS A THIRD OF A SECOND (2026-12-19). It was a
    //         fifth, which was right for a face with nothing in it: two
    //         neat hollows were read at once and there was no more to see.
    //         The face it shows now has a mouth open to its chest and
    //         hands open beside it, and a fifth of a second was over before
    //         the eye had reached them. Still one flash, still far too
    //         short to study, and the whole of the loss is still under
    //         three seconds.
    //         AND IT IS AIMED AT THE ONE THAT CAME, WHATEVER ITS SIZE
    //         (finale.js glimpseFrame). `range` and `pitch` are a tall
    //         one's. A small one's face is level with the eye, and the view
    //         tipped up for a tall one looked clean over its head: a
    //         visitor caught by a small one was shown a moment of dark.
    ending: {
        // (2026-12-21, Steve: "any visible figures burst into flames and
        // then evaporate". `burn`, pyre.js: the first catches `from`
        // seconds into the morning and the rest `gap` apart, nearest the
        // middle of the view first. Each is alight within `catch`, burns
        // for `flame`, and is gone `fade` after: black, then thin, then
        // nothing. NOTHING OF IT MOVES. `tongues` flames stand on each, up
        // to `tall` meters high and `wide` across for a figure of size
        // one, `sparks` are thrown as it catches and `more` every
        // `every` seconds it burns, and the nearest two are lamps of
        // `light`. A press is not heard until `least`, when the last of
        // the biggest night's is gone, so a visitor who was feeding the
        // fire at first light does not miss it.)
        won: {
            rise: 6, card: 10.5, least: 7.5,
            burn: {
                from: 0.9, gap: 0.5, catch: 0.35, flame: 2.4, fade: 1.1,
                tongues: 9, tall: 0.95, wide: 0.38, lick: 3.1, sparks: 26, more: 7, every: 0.22, light: 9,
                ember: 0xff7a2a, ash: 0x120b08, hot: 0xffb45a, cool: 0xe0420c
            }
        },
        lost: {
            quiet: 0.9, glimpse: [1.1, 1.45], knock: 1.5, black: 1.55, card: 2.95,
            dim: 0.5, range: 1.3, pitch: 52 * DEG, aside: 9.5 * DEG, fade: 1.1
        },
        // THE FACE (2026-12-20, finale.js `faceAt`). What one that reaches
        // the seat is now: the lights go, and it is shown three times,
        // nearer each time, as a failing flashlight shows anything. It
        // never moves in light. The loss used to be a third of a second of
        // one at arm's length, at half the flashlight's strength, with a
        // knock (`lost`, kept for a visitor who asks for less motion, who
        // is shown no flash at all).
        //   hush     seconds of dark and silence before the first of it
        //   frames   each: when it is lit and until when, how far off it
        //            stands, how it holds itself, the share of the
        //            flashlight's strength it is lit at (it is very close,
        //            and at full strength would be a white shape), how far
        //            ABOVE THE VISITOR'S EYE ITS FACE IS (`above`), and how
        //            far the lens is zoomed. Its face is the middle of what
        //            is cut into the mask, brow to open mouth, and `range`
        //            is to the front of it (carving.js `faceIn`): the
        //            picture is of its eyes and its mouth, not its
        //            forehead. IT HAS COME DOWN TO SOMEBODY
        //            SITTING: a thing three meters tall standing over the
        //            seat has its face in the branches, and the first
        //            stills of this were of its knees. So in each frame it
        //            is stood as much lower as puts its face there
        //            (finale.js `faceFrame`), which is what crouching
        //            would do, and only its head and arms are in the light.
        //            `range` AND `dim` ARE A FIGURE OF SIZE ONE'S: a bigger
        //            one is that much farther back and lit that much more,
        //            so every size of them fills the same share of the
        //            picture (at one distance for all, the tallest one's
        //            face was a patch of brow and the small one's was the
        //            only one that read as a face)
        //   black    when the last of it goes
        //   card     when the card comes, on a night that is lost
        //   back     when the lights come back, on a night that is not
        //   aside    where it stands from the middle of the view
        //   most     how far toward the edge of the picture its face may
        //            go, as a share of the way (finale.js `faceFrame`): a
        //            face that lies on its side is zoomed on less
        // THREE FLASHES IN A LITTLE OVER A SECOND, never more than three in
        // any one second (PRD 12, held by a test).
        face: {
            hush: 0.35,
            frames: [
                { at: 0.35, till: 0.6, range: 2, pose: 'lunge', dim: 0.5, above: 0.75, zoom: 1.25 },
                { at: 0.78, till: 1.02, range: 1.4, pose: 'lunge', dim: 0.3, above: 0.35, zoom: 1.4 },
                { at: 1.2, till: 1.72, range: 0.96, pose: 'maw', dim: 0.19, above: 0.05, zoom: 2 }
            ],
            black: 1.72, card: 3.2, back: 2.5, aside: 0, most: 0.86,
            // A STRUGGLE (2026-12-20, evening, finale.js `struggleAt`): one
            // of them has hold of the visitor and is being shaken off
            // (`scare.grab`). It is shown in a flash every `every` seconds,
            // lit for `lit` of them, between the first frame above and the
            // last: nearer as the time runs out, held back by `push` of
            // that when it is all but shaken off, and with its mouth open
            // once it is past `maw` of the way. One that is NOT shaken off
            // is then shown the last frame above, alone, from `last`
            // seconds before it: the visitor has just watched it come.
            struggle: { every: 0.52, lit: 0.22, push: 0.65, maw: 0.72, last: 0.1 }
        }
    },

    // THE NIGHT, HANDED ON (js/postcard.js, 2026-12-21). Steve: "The current
    // Share button seems to just copy a link... Would it be possible to
    // generate shareable images, and maybe even shareable videos? The most
    // shareable video would be if the user dies/loses. Otherwise a shareable
    // image of a figure close to the user might make for a good share
    // preview image in iMessage."
    //
    // The end card's Share opens a card of its own with A PICTURE, made
    // there and then, and A VIDEO for whoever asks for one. Both are made
    // on the device from the scene itself, and nothing is uploaded: they go
    // to the visitor's own share sheet, or to their downloads where a
    // browser has no sheet for a file.
    //
    // A LINK'S PREVIEW IS NOT ONE OF THESE, AND CANNOT BE. What a message
    // shows under a pasted link is the page's one og:image, fetched from the
    // server by the phone that receives it. Only a FILE that is sent can be
    // this visitor's own night, so the picture and the video are files.
    //
    //   url       the address written on both, as a person would type it
    //   file      what a saved one is called, before its ending
    //   picture   its long and short sides in pixels (it is turned the way
    //             the visitor's own view is), how hard the JPEG is pressed,
    //             and WHICH OF THE FACE'S FRAMES IT IS (`ending.face.frames`):
    //             the last and nearest for a night that was lost, the face
    //             itself, and the first and farthest for a morning, which is
    //             one of them lunging two meters off and no more. A VISITOR
    //             WHO WON HAS NEVER HAD IT IN THEIR FACE, and their own
    //             picture is not where they find out what that looks like.
    //             Either is moved up out of the words that go across the
    //             picture's foot (postcard.js `frameClear`).
    //   clip      the video. Its sides, its frames a second and its bits a
    //             second (fewer on a phone). A LOST NIGHT'S is the camp as it
    //             was for `lead` seconds, then exactly what the visitor was
    //             shown (the lights out, its face three times, the shriek),
    //             `dark` seconds of black, and the words for `slate`. A
    //             MORNING'S is the sun coming up on them and every one of
    //             them burning, `after` seconds of the day with nobody in
    //             it, and the same words over that. `empty` is how long the
    //             day is watched come up when nobody was left to burn, and
    //             `fade` how long the words take to come.
    //   up        how far over level a morning's video looks, in radians
    share: {
        url: 'scenexp.com/nightmare',
        file: 'the-tree-line',
        picture: { long: 1920, short: 1080, quality: 0.9, frame: { lost: 2, won: 0 } },
        clip: {
            long: 1280, short: 720, fps: 30, bitrate: 6000000, mobileBitrate: 4000000,
            lead: 2.4, dark: 0.7, after: 0.9, empty: 5, slate: 2.8, fade: 0.45, up: 5 * DEG
        }
    },

    // WHAT IS KEPT IN THIS BROWSER (PRD 16, store.js), and the limits of
    // the settings a visitor can move.
    storage: {
        best: 'scenexp.nightmare.best',
        difficulty: 'scenexp.nightmare.difficulty',
        settings: 'scenexp.nightmare.settings'
    },
    settings: {
        speed: { min: 0.5, max: 2, step: 0.1, start: 1 },
        // The sound's volume, a share of the mix's own level.
        volume: { min: 0, max: 1, step: 0.05, start: 1 }
    },

    // DUSK (PRD 4.2, night.js). Night begins to fall after `short` seconds,
    // on a first night as on any other (until 2026-12-20's evening a first
    // night's dusk waited on its lesson, as long as twenty-four seconds:
    // the lesson is given in the dark now, lesson.js). It takes `fall`
    // seconds. THE FLASHLIGHT IS ON THROUGH ALL OF IT (Steve, 2026-12-13):
    // it was off until the dark at N3, and the first minute lost the look
    // the scene is known by.
    //
    // DUSK IS SHORT, because nothing happens in it. It was a fall of
    // twelve seconds after a wait of five, or after a lesson that could
    // take fifty-five, and the first figure came eight to fifteen seconds
    // after that: Steve, who knew what he was waiting for, thought
    // visitors would leave before they saw one. A night after the first
    // is dark nine seconds in.
    //
    // AND NOBODY IS OUT THERE IN IT. From 2026-12-13 the first four tall
    // ones stood among the trees from dusk, as posts, two of them in the
    // view the night opens on, each doing nothing until its hour. Steve,
    // 2026-12-19: "figures/monsters visible - but non-interactable (shining
    // the flashlight at them doesn't do anything) - as soon as the game
    // starts", and "ideally the figures wouldn't be visible until the
    // first walking/creeping one shows up and can be stopped with the
    // flashlight". The first of them a visitor sees is one the light stops.
    dusk: { fall: 4, short: 2 },

    // Nobody is caught in the first `seconds` of a first night: a figure
    // stops `distance` meters off until it passes (PRD 4.2).
    grace: { seconds: 40, distance: 2 },

    // THE FIRST OF THE DARK, in seconds after night has fallen: their
    // knock from far off. The first of them follows it (each night's own
    // `arrivals`), and its first step in the leaves follows that.
    first: { knock: { after: 1, bearing: -50 * DEG, range: 40, height: 1.4 } },

    // THE LESSON (PRD 4.2 and 4.3, lesson.js). Looking is learned after
    // `turn` radians of turning (half way round), or `lookFor` seconds.
    // Feeding after a log, or `feedFor` seconds. (They were three quarters
    // of the way round, twenty-five seconds and thirty: see `dusk`.) The rule's line stays `ruleFor` seconds of
    // holding the figure, "look back" comes after `steps` steps unwatched,
    // and the last line stays `lastFor` seconds.
    // A line about the fire going low or out stays up `noticeFor` seconds,
    // on any night, or until a log goes on.
    // (All of that is as it was. From 2026-12-20's evening the lesson is
    // given in the dark, lesson.js: how to look stays until the view has
    // turned `turn` radians or `lookFor` seconds, to listen until one is
    // found or `listenFor`, the rule `ruleFor`
    // seconds of holding one or `lastFor` in all, how to burn one until one
    // has gone up or `pressFor` seconds, each of the three lines after it
    // `lineFor` seconds, and how to feed the fire until a log is on or
    // `feedFor`.) The line about a burning stick goes when one is thrown,
    // or after `throwFor`. The flashlight on one too far off to burn is
    // answered after `farAfter` seconds of it, once ever.
    // THE FIRST FLARE (PRD 10.2) is told of once ever, the first time one
    // of them is inside `flareWithin` meters with the lesson done and a
    // flare to light.
    lesson: { turn: 1.2, lookFor: 6, listenFor: 25, feedFor: 14, farAfter: 1.5, ruleFor: 2.5, lastFor: 7, lineFor: 5, noticeFor: 8, pressFor: 20, throwFor: 12, flareWithin: 6 },

    // SOUND YOU CAN SEE (PRD 8.5, cues.js). A sound is ahead within `ahead`
    // of the view and behind past `behind`, in its words. ITS GLINT IS AT
    // THE LEFT OR THE RIGHT OF THE VIEW AND NOWHERE ELSE (Steve,
    // 2026-12-20): the way to turn to it, and nothing at all for one within
    // `front` of the middle of the view, which is inside the bright middle
    // of the beam (`torch.angle` is 13 degrees). A glint lasts `glint` seconds
    // and a caption `caption`. The status line speaks at most once every
    // `every` seconds, and the same words not again within `again`. A step
    // inside `near` meters is said to be close, and a knock past `far` far.
    // A caption gives way to a nearer sound's at once and to any other's
    // after `hold` seconds. The glint of a knock that is drawing the fire
    // down is at least `call`, and a false alarm's is `alarm` of itself.
    // ONLY THE NEAREST SOUND HAS A GLINT (Steve, 2026-12-19): one farther
    // off lights nothing until the nearer has been quiet for `keep` seconds.
    // That is longer than the slowest of them takes between two steps (1.3 s,
    // `levels.easy.stepEvery`), or one walking farther off would have the
    // light between each of a nearer one's steps, and longer than a glint
    // lasts, so the light is on one side at a time.
    cues: {
        ahead: 30 * DEG, behind: 150 * DEG, front: 8 * DEG, glint: 1.4, caption: 2.6, every: 3, again: 8, near: 4, far: 25,
        hold: 1.2, keep: 1.6, call: 0.9, alarm: 0.5
    },

    // EVERY WORD A VISITOR READS OR IS READ ONCE THE NIGHT HAS BEGUN, in one
    // place, so a copy edit touches one block and one test holds the house
    // style (tests/nightmare-cues). The cards' own words are in the page.
    words: {
        look: {
            touch: 'Drag to look around, or hold a side of the screen to turn. Look all the way around.',
            locked: 'Move the mouse to look around. Turn all the way around.',
            lockable: 'Click the view to look around with the mouse, or use the arrow keys.',
            keys: 'Use the arrow keys to look around. Turn all the way around.',
            again: 'Click the view to look around again.'
        },
        feed: {
            touch: 'Face your fire and hold the fire button to add a log.',
            desktop: 'Face your fire and hold Space or the mouse button to add a log.',
            // The action is held and the view is somewhere else.
            aim: 'Turn to face your fire first. A ring shows on it when you can add a log.',
            // Under the dial on the fire (hud.js): what to do, and then
            // to keep doing it until the arc has gone round.
            ring: { idle: 'Hold to add a log', filling: 'Keep holding' }
        },
        // The hour's chip before there is an hour.
        clock: { dusk: 'Dusk' },
        listen: 'Listen. Something is out there. Find it with your light.',
        rule: 'It cannot move while your light is on it.',
        leaves: 'It will come back. Listen for the leaves. That is how you will find them.',
        // WHAT THE FIRE IS FOR, which nothing said until Steve asked
        // (2026-12-13: "the figures can't advance if I shine a flashlight
        // on them, but what does the fire do? What happens if the fire
        // goes out?"). The lesson's last two lines, and the welcome and
        // pause cards say the same in the page's own markup.
        glow: 'Your fire stops them too. They cannot step into its light, on any side.',
        burn: 'It burns down, and its light shrinks. Keep it fed, or they come in with the dark.',
        // WHAT CAN BE DONE ABOUT THEM (2026-12-13): the lesson's two lines
        // on staring one down, between "Look back." and the leaves, and
        // its last, on the burning stick. A line is said for the device
        // in the visitor's hand.
        // WHAT TO DO ABOUT ONE (2026-12-20, evening): the action, held with
        // the flashlight on it. And the ring that is drawn on one that can
        // be burned (hud.js `setStare`), as the ring on the fire is.
        press: {
            desktop: 'Now burn it. Keep your light on it and hold Space or the mouse button.',
            touch: 'Now burn it. Keep your light on it and hold the fire button.',
            ring: { idle: 'Hold to burn', filling: 'Keep holding' }
        },
        // ONE OF THEM HAS HOLD OF THE VISITOR, and what is written over it
        // until it is shaken off (hud.js `setShake`).
        shake: {
            desktop: 'Press Space or click, fast, to shake it off.',
            touch: 'Tap, fast, to shake it off.'
        },
        throw: {
            desktop: 'Press E or right-click to throw a burning stick. Thrown at one, it burns it.',
            touch: 'Tap Throw to toss a burning stick. Thrown at one of them, it burns it.'
        },
        // Said once, the first time each kind is met, on whatever night
        // that is (store.js keeps which have been).
        tips: {
            small: 'Quick steps. That one is small and fast, and it burns quickly.',
            giant: 'Heavy steps. That one is the tallest, and it takes the longest to burn.',
            knock: 'A knock draws down your fire, and they step in. Find the one knocking and burn it.',
            falter: 'Your flashlight is failing. They move whenever it goes dark.',
            run: 'Running. One left in the dark too long will run at you. Find it with your light.',
            blackout: 'Three quick knocks put out every light. Listen for the running, and be ready.',
            fight: 'It fights your light. Each time the light flickers, it runs at you. Keep holding.',
            far: 'That one is too far off to burn. Your light holds it. Let it come closer.',
            freed: 'You shook it off. Your flashlight is damaged, and the next one holds on harder.',
            // The first time one of them is near and a flare is left.
            flare: {
                desktop: 'Too close? Press F to light a flare. It stops all of them, and sends them back.',
                touch: 'Too close? Tap Flare to light one. It stops all of them, and sends them back.'
            }
        },
        cues: {
            step: {
                ahead: 'Leaves crunch, ahead.', left: 'Leaves crunch, to your left.',
                right: 'Leaves crunch, to your right.', behind: 'Leaves crunch, behind you.'
            },
            stepNear: {
                ahead: 'Leaves crunch, close ahead.', left: 'Leaves crunch, close on your left.',
                right: 'Leaves crunch, close on your right.', behind: 'Leaves crunch, close behind you.'
            },
            knock: {
                ahead: 'A knock on wood, ahead.', left: 'A knock on wood, to your left.',
                right: 'A knock on wood, to your right.', behind: 'A knock on wood, behind you.'
            },
            knockFar: {
                ahead: 'A knock on wood, far ahead.', left: 'A knock on wood, far to your left.',
                right: 'A knock on wood, far to your right.', behind: 'A knock on wood, far behind you.'
            },
            snap: {
                ahead: 'A twig snaps, ahead.', left: 'A twig snaps, to your left.',
                right: 'A twig snaps, to your right.', behind: 'A twig snaps, behind you.'
            },
            breath: {
                ahead: 'Breathing, ahead.', left: 'Breathing, on your left.',
                right: 'Breathing, on your right.', behind: 'Breathing, behind you.'
            },
            // A small one's steps, which are quick and light.
            patter: {
                ahead: 'Quick steps, ahead.', left: 'Quick steps, to your left.',
                right: 'Quick steps, to your right.', behind: 'Quick steps, behind you.'
            },
            patterNear: {
                ahead: 'Quick steps, close ahead.', left: 'Quick steps, close on your left.',
                right: 'Quick steps, close on your right.', behind: 'Quick steps, close behind you.'
            },
            // The tallest one's steps, which are slow and heavy.
            tread: {
                ahead: 'Heavy steps, ahead.', left: 'Heavy steps, to your left.',
                right: 'Heavy steps, to your right.', behind: 'Heavy steps, behind you.'
            },
            treadNear: {
                ahead: 'Heavy steps, close ahead.', left: 'Heavy steps, close on your left.',
                right: 'Heavy steps, close on your right.', behind: 'Heavy steps, close behind you.'
            },
            // One that has given up, as it turns to go.
            turned: {
                ahead: 'It turns back to the trees, ahead.', left: 'It turns back to the trees, on your left.',
                right: 'It turns back to the trees, on your right.', behind: 'It turns back to the trees, behind you.'
            },
            // The false alarms, each said to be what it is.
            owl: {
                ahead: 'An owl calls, ahead.', left: 'An owl calls, to your left.',
                right: 'An owl calls, to your right.', behind: 'An owl calls, behind you.'
            },
            branch: {
                ahead: 'A branch falls, ahead.', left: 'A branch falls, to your left.',
                right: 'A branch falls, to your right.', behind: 'A branch falls, behind you.'
            },
            animal: {
                ahead: 'A small animal runs off, ahead.', left: 'A small animal runs off, to your left.',
                right: 'A small animal runs off, to your right.', behind: 'A small animal runs off, behind you.'
            },
            // It has no side.
            heart: 'Your heart is beating faster. One of them is close.',
            run: {
                ahead: 'Running, ahead.', left: 'Running, on your left.',
                right: 'Running, on your right.', behind: 'Running, behind you.'
            },
            raps: {
                ahead: 'Three quick knocks, ahead.', left: 'Three quick knocks, on your left.',
                right: 'Three quick knocks, on your right.', behind: 'Three quick knocks, behind you.'
            },
            slam: {
                ahead: 'A knock, right in front of you.', left: 'A knock, right beside you, on your left.',
                right: 'A knock, right beside you, on your right.', behind: 'A knock, right behind you.'
            },
            shake: {
                ahead: 'Something shakes the tent, ahead.', left: 'Something shakes the tent, on your left.',
                right: 'Something shakes the tent, on your right.', behind: 'Something shakes the tent, behind you.'
            },
            thunder: {
                ahead: 'Thunder, ahead.', left: 'Thunder, to your left.',
                right: 'Thunder, to your right.', behind: 'Thunder, behind you.'
            }
        },
        status: {
            dark: 'Night has fallen.',
            fed: 'A log is on the fire.',
            last: 'A log is on the fire. That was the last of your wood.',
            slow: 'A log is on. The fire was out, so it is catching slowly.',
            // These two are shown to the eye as well (hud.js setNotice):
            // they are the fire's whole meaning at the moment it matters.
            low: 'Your fire is low. Its light is shrinking, and they can come closer.',
            out: 'Your fire is out. Only your flashlight can stop them now.',
            held: 'Your light is on it. It has stopped.',
            found: 'It is right in front of you.',
            falter: 'Your flashlight is failing.',
            steady: 'Your flashlight is steady again.',
            raps: 'Three quick knocks.',
            blackout: 'Your fire and your flashlight have gone out.',
            relit: 'The light is back.',
            hush: 'The woods have gone quiet.',
            rush: 'One of them is running at you.',
            burst: 'It has gone up in flames.',
            lit: 'Your burning stick has set one of them on fire.',
            grabbed: {
                desktop: 'It has you. Press Space or the mouse button, again and again, to shake it off.',
                touch: 'It has you. Tap the screen, again and again, to shake it off.'
            },
            pack: 'A pack of small ones is coming in, all at once.',
            twins: 'Two of them have come at once, one on each side of you.',
            gutter: 'The wind has your fire down to its embers. Hold them off until it comes back.',
            rekindled: 'Your fire is back.',
            freed: 'You shook it off. Your fire is scattered and your flashlight is damaged.',
            thrown: 'A burning stick is out there. Nothing can step into its light.',
            spent: 'A burning stick has gone out.',
            tooLow: 'Your fire is too low to spare a stick.',
            tooMany: 'Two sticks are burning already.',
            // HOW MANY OF THEM THE LIGHT SHOWS is said to a screen reader
            // and is not written: an eye can count, and counting is what a
            // flare and a stroke of lightning are for (ending.js `outThere`).
            nobodyOut: 'There is nobody out there.',
            oneOut: 'One of them is out there.',
            manyOut: '{count} of them are out there.',
            numbers: ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'],
            // A flare (N5).
            flare: {
                lit: 'A red flare is burning, and nothing can move.',
                driven: 'They are running back to the trees.',
                out: 'The flare has gone out.',
                none: 'You have no flares left.',
                dusk: 'Save your flares. You will want them after dark.'
            },
            // The weather, as each part of it comes: what it is, and what
            // it does to a visitor.
            wind: 'The wind is getting up. Each gust draws your fire in, and it burns faster.',
            rain: 'It has started to rain. It hides their steps, and your fire burns faster.',
            dry: 'The rain has stopped.',
            stroke: 'Lightning.',
            // The sound button, and M.
            soundOn: 'The sound is on.',
            soundOff: 'The sound is off.',
            dawn: 'The sky is turning gray. It is not light enough yet.',
            won: 'Morning. The sun is on them, and they burn where they stand.',
            // The hour, said as it turns. `{hour}` is "11 p.m.", "1 a.m.".
            hour: 'It is {hour}.',
            midnight: 'It is midnight.'
        },
        // THE END CARD (PRD 4.8). `{clock}` is an hour and its minutes,
        // "3:12 a.m.", and `{level}` the night's name.
        end: {
            won: 'You made it to morning.',
            lost: 'You lasted until {clock}.',
            wonNote: 'The first light burned every one of them where it stood.',
            from: {
                ahead: 'It reached you from just outside your light.',
                left: 'It reached you from your left.',
                right: 'It reached you from your right.',
                behindLeft: 'It reached you from behind, on your left.',
                behindRight: 'It reached you from behind, on your right.',
                behind: 'It reached you from right behind you.'
            },
            best: {
                first: 'That is your first night on {level}.',
                longest: 'That is your longest night on {level} so far.',
                short: 'Your longest night on {level} so far ended at {clock}.',
                morning: 'You have made it to morning on {level} before.',
                firstMorning: 'That is your first morning on {level}.'
            },
            share: {
                won: 'I made it to morning by the fire. Can you?',
                lost: 'I lasted until {clock} by the fire. Can you make it to morning?'
            }
        },
        // THE SHARE CARD, and what is written on a picture and a video
        // (js/postcard.js). `line` and `ask` are the two sentences written
        // on both, and `seen` is what a screen reader is told the picture
        // shows, before it is read those two. `picture` and `video` are
        // what the two buttons say, which are labels and not lines.
        share: {
            line: { won: 'I made it to morning.', lost: 'It got me at {clock}.' },
            ask: { won: 'Can you?', lost: 'Can you make it to morning?' },
            seen: {
                won: 'A picture of your night. It shows one of them in your flashlight, two meters off.',
                lost: 'A picture of your night. It shows the face of the one that reached you.'
            },
            clipSeen: 'A video of your night.',
            picture: { share: 'Share picture', save: 'Save picture' },
            video: { make: 'Make a video', share: 'Share video', save: 'Save video' },
            ready: 'Your picture is ready.',
            noPicture: 'This browser could not make the picture. You are welcome to share the link.',
            making: 'Making your video. About {seconds} to go.',
            finishing: 'Finishing your video.',
            made: 'Your video is ready. It is {seconds} long.',
            madeSilent: 'Your video is ready. It is {seconds} long. This browser recorded it without sound.',
            noVideo: 'This browser could not make the video. Your picture is still ready.',
            stopped: 'The video stopped when the page was put away. Please make it again.',
            shared: 'Shared. Thank you for passing it on.',
            saved: 'Saved to your downloads.'
        },
        pause: {
            dusk: 'Paused at dusk. The night will wait for you.',
            at: 'Paused at {clock}. The night will wait for you.'
        },
        // The welcome's line for a visitor who has been here before.
        welcome: {
            best: 'Welcome back. Your longest night on {level} so far ended at {clock}.',
            morning: 'Welcome back. You have made it to morning on {level}.'
        },
        settings: {
            forgot: 'Your longest nights are forgotten.'
        }
    },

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
        // Where the three figures to choose between stand (`?figure=`), in
        // degrees round from the fire, and how high the fire is.
        figure: { bearing: 34, fuel: 0.45 },
        // THE BRIGHTNESS CHECK (PRD 10.1): night, no fire, no flashlight,
        // looking up into the bare trees against the sky. THE TREES, AND NOT
        // A FIGURE, which is what the plan said: measured in a still, a
        // figure by the night's own light is two gray levels of 255 at any
        // distance, so "raise this until you can see it" would have had
        // every visitor at the top of the slider and the night Steve
        // approved brighter than he approved it. What the night's light
        // does show is the trees against the sky, and that is what a screen
        // that crushes its blacks loses.
        calibrate: { name: 'calibrate', yaw: 24, pitch: 16, fuel: 0, figures: [] },
        proof: [
            // 1. At 30 m, in the beam.
            { name: 'thirty', follow: true, yaw: 18, pitch: 1, fuel: 0.7, figures: [{ bearing: 18, range: 30, pose: 'back' }] },
            // 2. At the fire's edge, by firelight: the beam is on the
            //    ground in front of it.
            //    (HALF WAY DOWN, as one is found there, its head is nearer the
            //    fire than its feet are: it stands a step farther out than
            //    the one that stood straight did, at 5.3.)
            { name: 'edge', follow: true, yaw: -140, pitch: -20, fuel: 1, figures: [{ bearing: -140, range: 6.1, pose: 'prowl' }] },
            // 3. At 3 m, in the camp, as it is when the view is on it: down
            //    at the visitor's height, with the view LEVEL (2026-12-23).
            { name: 'near', follow: true, yaw: 158, pitch: 0, fuel: 1, figures: [{ bearing: 158, range: 3, pose: 'crouch' }] },
            // 4. At arm's length, in the beam alone: the glimpse (PRD 4.7).
            //    The view is turned and raised so that the BEAM, which comes
            //    from the hand, is on its face, and the flashlight is at half
            //    its strength (`dim`), as it is when it comes back.
            { name: 'glimpse', follow: true, yaw: 50.5, pitch: 52, fuel: 0, dim: 0.5, figures: [{ bearing: 60, range: 1.3, pose: 'reach' }] },
            // 5. The ring, under a flare. EACH AS A NIGHT WOULD HAVE IT AT
            //    THAT DISTANCE (`watch.poses`, 2026-12-19): the frame was
            //    staged when a pose had nothing to do with how near it was.
            {
                name: 'ring', yaw: 0, pitch: -2, fuel: 0.35, flare: true,
                figures: [
                    { bearing: -24, range: 7.4, pose: 'stride', make: 'hang' }, { bearing: 9, range: 9.2, pose: 'over', make: 'blank' },
                    { bearing: 33, range: 6.6, pose: 'strideRight', make: 'longarm' }, { bearing: -52, range: 5.2, pose: 'prowl', make: 'split' },
                    { bearing: 78, range: 4.4, pose: 'prowlRight' }, { bearing: 126, range: 3.6, pose: 'crouch', make: 'hang' },
                    { bearing: -110, range: 4.1, pose: 'crawl', make: 'blank' }, { bearing: -164, range: 3.2, pose: 'crouchRight', make: 'longarm' },
                    { bearing: 172, range: 6.4, pose: 'stride', make: 'split' }
                ]
            },
            // 6. Among the trees, in a flash of lightning.
            {
                name: 'flash', yaw: 62, pitch: 3, fuel: 0.5, flash: true,
                figures: [
                    { bearing: 44, range: 13.5, pose: 'back' }, { bearing: 58, range: 19, pose: 'back', make: 'longarm' },
                    { bearing: 71, range: 12.2, pose: 'lean', make: 'hang' }, { bearing: 83, range: 24, pose: 'back' },
                    { bearing: 96, range: 15.5, pose: 'strideRight', make: 'split' }
                ]
            },
            // 7. Eyes where the fire's light gives out (TASKS N8), with the
            //    flashlight on none of them.
            {
                name: 'eyes', yaw: 14, pitch: 3, fuel: 0.42,
                figures: [
                    { bearing: -30, range: 7.4, pose: 'stride' }, { bearing: -13, range: 8.3, pose: 'strideRight', make: 'hang' },
                    { bearing: 34, range: 7.9, pose: 'stride', make: 'split' }, { bearing: 46, range: 6.6, pose: 'strideRight', make: 'blank' }
                ]
            },
            // 8. One of them looking round a trunk (TASKS N8): the trunk is
            //    found in the woods there are, as near `bearing` as may be.
            { name: 'lean', yaw: 0, pitch: 3, fuel: 0.5, behind: { bearing: 20, from: 11, to: 16 }, figures: [] },
            // 9. HOW ONE IS FOUND ON ITS WAY IN (2026-12-23, `watch.poses`),
            //    all four in one beam, a low fire: its back, its head come
            //    round, a stride, and half way down. Each a different carving.
            {
                name: 'caught', yaw: 0, pitch: 2, fuel: 0.25,
                figures: [
                    { bearing: -9, range: 11.6, pose: 'back' }, { bearing: -3.5, range: 9.5, pose: 'over', make: 'hang' },
                    { bearing: 2.5, range: 7.5, pose: 'stride', make: 'longarm' }, { bearing: 10, range: 5.4, pose: 'prowl', make: 'split' }
                ]
            },
            // 10. One of them up a tree (`watch.climb`), on whichever trunk
            //     will have it, with the view raised to it.
            { name: 'tree', yaw: -20, pitch: 12, fuel: 0.35, perch: { bearing: -20, size: 1.15 }, figures: [] },
            // 11. And one on all fours, at five meters, in the beam.
            { name: 'crawl', follow: true, yaw: 150, pitch: -6, fuel: 0.3, figures: [{ bearing: 150, range: 5.2, pose: 'crawl', size: 1.15 }] }
        ]
    }
});

/**
 * The lightning's settings in the shape the shared part reads (High
 * Water's, www/shared/js/lightning): a story's length under
 * `storm.seconds`, the lightning under `storm.lightning`, and the lens under
 * `camera.fov`. A night has no fixed length there, so its "story" is a day:
 * nothing is scheduled from it.
 */
export const NIGHTMARE_LIGHTNING = Object.freeze({
    storm: Object.freeze({ seconds: 86400, lightning: NIGHTMARE_CONFIG.lightning }),
    camera: Object.freeze({ fov: NIGHTMARE_CONFIG.lens.wideFov })
});
