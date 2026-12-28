// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * config.js - the lights, the woods, the sound and the page, in one plain
 * settings object. (How the walk goes is walkground.js `WALK`, and `walkRules`
 * there puts the two together with the cabin, the fog and the figures' voices.)
 *
 * Units are meters, and the ground is at height zero. A bearing is measured from
 * the negative Z axis, positive to the right, in radians. A color is the color
 * seen: this scene uses no tone mapping (PLANNING 4.6).
 */

const DEG = Math.PI / 180;

export const LANTERNS_CONFIG = Object.freeze({
    site: {
        home: { path: '/' },
        // The title, as a share names it.
        title: 'Five Lanterns'
    },

    // ---- The lights ---------------------------------------------------------

    // THE RULE'S ONE THRESHOLD (PLANNING 4.1): the light, as three.js
    // measures it arriving at a point, at or above which somebody there is lit.
    // Chosen so that they plainly are, on a phone as well as on a monitor in a
    // dark room: weathered wood at exactly this level draws at about 40 of 255.
    // EVERY LIGHT IS SOLVED FROM THIS NUMBER, so raising it brightens the whole
    // picture together.
    light: { hold: 0.185 },

    // THE FLASHLIGHT. A spotlight that goes where the view goes. (How wide it is
    // and how soft its edge are the walk's, `WALK.torch`.)
    //   hand      where it is held, from the eye, in the view's own frame
    //             (x right, y up, -z ahead). NOT AT THE EYE: every shadow a
    //             light at the eye casts is hidden behind the thing that
    //             casts it, so a flashlight there shows none (PLANNING 4.3).
    //   reach     where the beam ends (three's cutoff distance). Well past
    //             where there is anything to see, so the cutoff's own curve is
    //             gentle over the distances that matter.
    //   decay     1, not the physical 2: at 2 something 30 m off is two
    //             hundred times dimmer than something 2 m off, and no screen
    //             shows both without a tone curve.
    //   cover     whether a trunk or a wall between the flashlight and somebody
    //             shelters them. ON EXACTLY WHEN THE BEAM'S SHADOWS ARE DRAWN,
    //             so what looks lit is always what is lit (main.js).
    torch: {
        hand: { x: 0.22, y: -0.28, z: -0.1 },
        reach: 60,
        decay: 1,
        intensity: 9.4,
        color: 0xfff0d6,
        cover: true,
        shadow: { size: 1024, mobile: 512, near: 0.35, bias: -0.0012, normalBias: 0.03 }
    },

    // THE FIRE, in the cabin's hearth (cabin.js says where). Its CIRCLE is
    // designed and its intensity is solved from it (light.js fireIntensity): the
    // radius, from the fire, inside which the fire alone would light somebody.
    //   circle.most   the radius with the fire full.
    //   circle.curve  how it falls with the fuel.
    //   gain          how many times brighter it is than that, for being in a
    //                 room.
    //   decay, cutoff a physical decay suits a fire, bright at the feet and
    //                 dim at the edge.
    //   flicker       the fast shimmer, picture only. Its `most` is the
    //                 largest share the light ever moves by, kept under the
    //                 tenth that would make it a flash (PRD 12).
    fire: {
        circle: { most: 6.5, curve: 0.4 },
        gain: 2.4,
        decay: 2,
        cutoff: 14,
        color: 0xffa866,
        flicker: { most: 0.06, rates: [2.3, 3.7, 6.1], shares: [0.5, 0.3, 0.2] },
        // The flames, as they are drawn (fireview.js).
        flames: { count: 5, height: 0.52, radius: 0.14, spread: 0.12, colors: [0xffc45a, 0xff8a2a, 0xff5a1a] },
        // The coals under them (camp.js, fireview.js), `y` over the hearth, from
        // `hot` at the middle of the bed to `dull` at its rim, where they are
        // fewer. They glow by what is left of the fire, `most` at its fullest,
        // and swell and sink by `share` of that, `rate` times a second: slow,
        // and never a flash.
        coals: { seed: 377, count: 46, spread: 0.34, y: 0.0112, size: [0.022, 0.06], hot: 0xffb347, warm: 0xe8480f, dull: 0x3a0d05, most: 1, rate: 0.3, share: 0.14 },
        // WHAT COMES UP OFF THE FIRE (embers.js), picture only: `count` embers
        // when it is full, fewer as it burns down. Each lives `life` seconds,
        // climbs `rise` meters and strays `stray` on the way, and its `colors`
        // are new, older, and nearly gone.
        embers: {
            seed: 5081, count: 24, mobile: 12, life: [1.4, 2.8], rise: [0.3, 0.75], from: 0.2, out: 0.16, stray: 0.09,
            size: 0.014, colors: [0xffd68a, 0xff8424, 0x9c2406]
        }
    },

    // THE LANTERNS' LIGHTS, as many as may burn at once (`most`, stage.js). How
    // far each one lights is `WALK.lantern.circle`, and its intensity is solved
    // from that (walkground.js `lanternIntensity`).
    lamps: { most: 2, decay: 2, cutoff: 9, color: 0xff9844 },

    // THE NIGHT ROUND THE LIGHTS (PLANNING 4.5): a fill so low that anything
    // unlit is barely there (how much of it is `WALK.fill`), and `sky`, which is
    // the dome behind the branches, a little paler than they are. What is far
    // off is the fog's (fog.js).
    night: {
        fill: { sky: 0x5a74b8, ground: 0x1c2233 },
        sky: { zenith: 0x070b14, horizon: 0x010203, radius: 120 },
        // The visitor's brightness scales the fill and the sky, nothing else.
        brightness: { least: 0.5, most: 2.2, start: 1, step: 0.05 }
    },

    // THE NECK AND THE LENS. A wide screen sees `wideFov` degrees top to bottom,
    // and a tall one opens to at most `tallFov` so it still sees `minAcross` side
    // to side (stage.js fovFor, the Titans').
    seat: { pitchUp: 60 * DEG, pitchDown: 50 * DEG },
    // THE VIEW ZOOMS (look.js, stage.js zoomedFov, Steve 2026-12-20). `min`
    // is the whole view, where every walk begins. The wheel and a pinch
    // move it smoothly (`wheel` is how much one pixel of wheel multiplies
    // it by), plus and minus step through `stops`, and it glides to where
    // it was sent at `rate` a second.
    lens: {
        wideFov: 60, tallFov: 70, minAcross: 36, near: 0.05, far: 160,
        zoom: { min: 1, max: 2.5, stops: [1, 1.5, 2, 2.5], wheel: 0.002, rate: 10 }
    },

    // LOOKING ROUND (look.js, TASKS N1). The view turns all the way round.
    //   mouse, touch  radians per pixel of travel. The finger's is what
    //                 Ember Titans came to after Steve's phone pass.
    //   keyRate       radians a second with a key held, reached over
    //                 `keyRamp` seconds from `keyFloor` of it, so a tap is
    //                 a nudge and a hold is a sweep.
    //   behind        looking behind: half a turn, eased over this long.
    //   hold          A THUMB HELD ON A SIDE OF THE PICTURE TURNS THE VIEW
    //                 THAT WAY (Steve, 2026-12-23: "panning left and right
    //                 got a little tedious. Instead of having to swipe ...
    //                 could the user simple tap and hold a side of the
    //                 screen?"). `side` is the share of the picture's width
    //                 at each edge that turns: the middle quarter of it
    //                 turns nothing. `after` is how long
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

    // ---- The place ----------------------------------------------------------

    // THE WOODS (woods.js). Bare trees in late autumn, so the leaves are on
    // the ground, where a step can be heard. (How many there are and how near
    // the cabin they come is `WALK.woods`.)
    woods: {
        seed: 20261212,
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
        //   rate     turns a second, in no wind and in the hardest
        //   second   the second turn's rate as a multiple of the first:
        //            not a whole one, so the swing never repeats itself
        sway: {
            curve: 1.6, swing: [0.05, 0.4], lean: 0.5, gust: 0.6, rate: [0.14, 0.3], second: 1.37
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
        ground: { radius: 90, litter: [0x7a6442, 0x5d4a30, 0x8a7048, 0x4f3f2a], repeat: 46 }
    },

    // WHAT WAS CARRIED INTO THE CABIN (camp.js, cabinshape.js): the split wood by
    // the fire, and the visitor's own pack by the door.
    camp: {
        woodpile: { length: 0.44, radius: 0.066, color: 0x5a4632, seed: 61, cut: 0xa98a5c },
        pack: {
            width: 0.34, depth: 0.22, height: 0.48, color: 0x6d4a3a, strap: 0xa07a4c, buckle: 0xb9b4a6, seed: 47,
            roll: { radius: 0.075, length: 0.44, color: 0x66705a }
        }
    },

    // ---- The weather ----------------------------------------------------------

    // Its times and its strengths are the walk's (`WALK.sky`). `toward` is the
    // bearing the wind blows to: the rain slants and the leaves go the same way.
    // `thunder.share` is how much of its true distance it is heard from, and
    // `leaves` the colors of those a gust picks up and how far over the ground
    // they lie.
    weather: {
        wind: { toward: 115 * DEG },
        thunder: { share: 0.05 },
        leaves: { lies: 0.02, colors: [0x7a5a34, 0x5d4126, 0x8a6a3c, 0x4f3520] }
    },

    // THE LIGHT OF A STROKE OF LIGHTNING, one light in the scene, dark until it
    // is wanted.
    //   level     the light a full flash throws on everything.
    //   skyGain   how many times brighter the sky is in one.
    //   aside     how far round from where the stroke fell its light comes from,
    //             which is over the visitor's shoulder on that side. Lit from the
    //             stroke itself the figures would be black shapes, and a stroke
    //             is for seeing them by.
    flash: { color: 0xc8d4ff, elevation: 55 * DEG, aside: 125 * DEG, level: 1.6, skyGain: 22 },
    // AND WHAT THE TRAIL CAMERA SEES BY (stage.js `setNightEye`).
    nightEye: { cutoff: 80, decay: 2 },

    // HOW MUCH MAY FLASH (PRD 12, comfort.js). At most `most` large flashes
    // of the whole picture in any `window` seconds. Three a second is the most
    // that is ever safe, and this is one under it.
    comfort: { window: 1, most: 2 },

    // THE LIGHTNING'S FLASH (www/shared/js/lightning-1.0.0.js: stormview.js
    // drives it). THE WALK DECIDES WHEN (walkweather.js): `rate` is nothing, so
    // the part's own schedule never fires and every stroke is asked for. A
    // stroke is one swell and never two (`strokeChance` 0), since a real one's
    // flicker is the most hazardous rate there is. `reduced` is the slow glow
    // for a visitor who asks for less motion.
    //
    // THERE IS NO BOLT (`boltChance` 0): in a fog there is none to be seen. What
    // is left of its settings is only what the part must have to begin. Nor is
    // the light the part's own (`lightIntensity` 0): it is the stage's.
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
        boltChance: [{ at: 0, value: 0 }],
        farMetres: 104,
        nearMetres: 96,
        approach: [{ at: 0, value: 0.5 }],
        approachSpread: 0.5,
        referenceMetres: 110,
        skyGain: 1,
        lightIntensity: 0,
        lightColor: 0xc8d4ff,
        reduced: { gain: 0.3, strokeChance: 0, attackSeconds: 0.45, decaySeconds: 1.3 },
        bolt: { baseHeightMetres: 112, maxSegments: 1, glowColor: 0x8fa8ff, coreColor: 0xffffff, intensity: 0 }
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
    // (tests/lanterns-sound measures every voice A-weighted through a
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
        // cabin's door, and what a visitor hears with one in their face. NOT
        // WITHOUT LIMIT: none is heard more than `shock`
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
        //            ARE THE WEATHER'S (`WALK.sky.gusts`). `floor` is the
        //            share of its level the wind keeps in a lull.
        //   rain     ITS HISS HIDES THE FAR STEPS (PRD 5.6). How loud it is, and
        //            so how far off that is, is weathervoices.js `HEAVY`. The
        //            insects stop for it.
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
                bands: [{ hz: 2600, q: 0.5, gain: 1 }, { hz: 5200, q: 0.6, gain: 0.5 }, { hz: 800, q: 0.6, gain: 0.35 }]
            },
            // How slowly the bed follows the fire and the weather, and a
            // change smaller than `still` is not sent at all.
            swell: 0.6,
            still: 0.0009,
            // The gusts are followed more closely, in steps of this much.
            gustFollow: 0.12,
            gustStep: 0.02,
            // And the fire, being walked away from, more closely still.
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
        //          a tritone over. It follows DREAD (walkers.js `dreadOf`):
        //          silent until one of them that is coming is near, and only a
        //          part of itself while a light has it. So it climbs as one
        //          comes up behind a visitor, FALLS AWAY WHEN THEY TURN AND
        //          FIND IT, and climbs again when they look away. With more dread it is louder (`level` at all
        //          of it, along `curve`), higher (`rise` cents) and it
        //          shakes faster and deeper (`tremolo`). It comes up over
        //          `swell` seconds and goes in `ease`, and its pitch takes
        //          `bend` to follow, so a step nearer is a slide upward.
        //   drone  THE LOW ONE, AND IT IS THE WALK'S. Two saws a fraction
        //          apart and a third a tritone over, through a lowpass. At
        //          `floor` of its level as they set out, and more the farther
        //          out they are, and never less than there is to dread.
        //
        // NOTHING IS LOUD, AND THIS IS NOT EITHER: as an ear takes it the whine
        // at its very height is under a full fire, and the drone further under
        // (tests/lanterns-sound holds both). IT IS HEARD ALL THE SAME, being a
        // note where everything else out here is a roar. A visitor can turn it
        // off (Settings), since a high note held is hard on some ears: it tells
        // nothing the steps and the heart do not.
        score: {
            whine: {
                level: 0.01925,
                curve: 1.3,
                tones: [
                    { hz: 2093, gain: 1, pan: -0.5 }, { hz: 2096.4, gain: 0.8, pan: 0.5 },
                    { hz: 2217.5, gain: 0.7, pan: 0.3 }, { hz: 2960, gain: 0.45, pan: -0.3 }
                ],
                rise: 200,
                tremolo: { rate: [4, 11], depth: [0.1, 0.45] },
                swell: 0.7,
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
        // when one of them that is coming is inside `from` meters, louder and
        // quicker down to `full`. `every` is seconds from beat to beat, and
        // `level` the share of its loudness.
        heart: { from: 4.6, full: 1.8, every: [0.95, 0.5], level: [0.4, 1] },

        // THE VOICES that belong to nobody in particular (TASKS N2). The rest are
        // with whatever makes them (walkvoices.js, footfall.js, cabinvoices.js,
        // weathervoices.js). `bus` is which part of the mix, `ref` the distance
        // a voice is at its full level, `wet` its own share of echo, and `vary`
        // how much each one differs from the last, so no two are the same.
        // NONE OF THEM HAS A TONE IN IT: a pitch that rings is a ding, and
        // nothing in these woods dings.
        voices: {
            // A TWIG GOING: one dry crack and its body.
            snap: {
                bus: 'figures', ref: 5, wet: 0.12,
                vary: { pitch: 0.1, level: 0.15 },
                layers: [
                    { noise: 'bandpass', hz: 3200, q: 2.5, gain: 0.06, attack: 0.0005, decay: 0.008 },
                    { noise: 'bandpass', hz: 1400, q: 1.4, gain: 0.044, attack: 0.001, decay: 0.022 }
                ]
            },
            // WOOD ON WOOD, twice, a little over half a second apart. A knock
            // and not a note: narrow bands that are over in
            // a thirtieth of a second.
            knock: {
                bus: 'figures', ref: 6, wet: 0.3,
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
            // BREATH, heard only when one is very near: in, and out.
            //
            // IT WAS THERE AND NOBODY HEARD IT (2026-12-19), so it is voiced to
            // be heard: fuller, and with THE AIR OF IT, the thin top a breath
            // only has beside the ear. With headphones it is placed where that
            // one stands, so it is in the ear on its side.
            breath: {
                bus: 'figures', ref: 1.5, wet: 0,
                vary: { pitch: 0.06, level: 0.12 },
                layers: [
                    { noise: 'bandpass', hz: 880, q: 0.7, gain: 0.02, attack: 0.45, hold: 0.15, decay: 0.2 },
                    { noise: 'bandpass', hz: 2600, q: 0.6, gain: 0.006, attack: 0.45, hold: 0.15, decay: 0.16 },
                    { noise: 'bandpass', hz: 620, q: 0.7, gain: 0.018, at: 1.2, attack: 0.3, hold: 0.1, decay: 0.3 },
                    { noise: 'bandpass', hz: 1900, q: 0.6, gain: 0.0045, at: 1.2, attack: 0.3, hold: 0.1, decay: 0.24 }
                ]
            },
            // SOMETHING OLD TURNING ON A NAIL, a lantern in the wind: not a
            // note held (nothing here rings) but a run of small ticks, closer
            // together and lower as it goes, and then one dry crack.
            creak: {
                bus: 'figures', ref: 5, wet: 0.15,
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
            hiss: {
                bus: 'world', ref: 4, wet: 0.05,
                vary: { pitch: 0.1, level: 0.12 },
                layers: [
                    { noise: 'bandpass', hz: 4800, q: 0.7, gain: 0.02, attack: 0.02, hold: 0.1, decay: 0.3 }
                ]
            },
            // THUNDER: FAR, AND LOW (PRD 8.4). Three rolls, each slow to
            // come up and slower to go, with nothing sharp at the front of
            // it, so it is never the thing that makes a visitor jump. A
            // little of it is up where a phone can play it.
            thunder: {
                bus: 'world', ref: 32, wet: 0.3,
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
            // THE VISITOR'S HEART: two soft thumps, the second lighter. All
            // of it is under the steps, so it never covers one, with just
            // enough in the middle for a phone to play.
            heart: {
                bus: 'visitor', ref: 1, wet: 0,
                vary: { pitch: 0.03, level: 0.06 },
                layers: [
                    { noise: 'lowpass', hz: 105, q: -3, gain: 0.085, attack: 0.014, decay: 0.045 },
                    { noise: 'bandpass', hz: 330, q: 0.9, gain: 0.018, attack: 0.01, decay: 0.03 },
                    { noise: 'lowpass', hz: 120, q: -3, gain: 0.06, at: 0.21, attack: 0.012, decay: 0.035 },
                    { noise: 'bandpass', hz: 390, q: 0.9, gain: 0.012, at: 0.21, attack: 0.008, decay: 0.025 }
                ]
            },
            // THE FLASHLIGHT'S SWITCH, in the hand.
            click: {
                bus: 'world', ref: 1, wet: 0,
                vary: { pitch: 0.03, level: 0.05 },
                layers: [
                    { noise: 'bandpass', hz: 2800, q: 2, gain: 0.03, attack: 0.0004, decay: 0.004 },
                    { noise: 'bandpass', hz: 900, q: 1.5, gain: 0.02, attack: 0.0006, decay: 0.008 }
                ]
            },
            // THE FLASHLIGHT FAILING, in the hand: its switch chattering.
            fizz: {
                bus: 'world', ref: 1, wet: 0,
                vary: { pitch: 0.1, level: 0.15 },
                layers: [
                    { noise: 'bandpass', hz: 4200, q: 2, gain: 0.034, attack: 0.0004, decay: 0.004 },
                    { noise: 'bandpass', hz: 3100, q: 2, gain: 0.028, at: 0.045, attack: 0.0004, decay: 0.004 },
                    { noise: 'bandpass', hz: 900, q: 1.5, gain: 0.022, attack: 0.0006, decay: 0.008 }
                ]
            },
            // THE FIRE CRACKING, from where the fire is.
            pop: {
                bus: 'world', ref: 2, wet: 0.03,
                vary: { pitch: 0.3, level: 0.35 },
                layers: [
                    { noise: 'bandpass', hz: 2600, q: 1.2, gain: 0.028, attack: 0.0005, decay: 0.01 },
                    { noise: 'bandpass', hz: 900, q: 0.9, gain: 0.017, attack: 0.001, decay: 0.03 }
                ]
            }
        }
    },

    // WHAT IS KEPT IN THIS BROWSER (PRD 16, store.js), and the limits of
    // the settings a visitor can move.
    storage: {
        settings: 'scenexp.lanterns.settings'
    },
    settings: {
        speed: { min: 0.5, max: 2, step: 0.1, start: 1 },
        // The sound's volume, a share of the mix's own level.
        volume: { min: 0, max: 1, step: 0.05, start: 1 }
    },

    // THE USAGE PINGS (pings.js). `proofOfWork` is the puzzle, the prefix and the
    // sessionStorage key of every other scene, so one visit is one hash across
    // the site. `throttle` is the milliseconds between two of an action and
    // kind, for the one thing that can be pressed faster than the log's limit of
    // two a second.
    telemetry: {
        proofOfWork: { prefix: '11', storageKey: 'gallery-pow' },
        throttle: { sound: 1000 }
    },

    // ---- The page -------------------------------------------------------------

    render: { maxPixelRatio: 2, mobilePixelRatio: 2 },
    // The shared adaptive resolution part's own defaults, and on a phone the
    // same but for this: 60 frames a second is fast enough. Many phones could
    // show 120, and were given a softer picture for not managing it.
    quality: {},
    mobileQuality: { enough: 1 / 60 }
});

/** The shared lightning part's settings, in the shape it reads them: its
 *  storm's length, which nothing here is scheduled from, and its strikes. */
export const LANTERNS_LIGHTNING = Object.freeze({
    storm: Object.freeze({ seconds: 86400, lightning: LANTERNS_CONFIG.lightning })
});
