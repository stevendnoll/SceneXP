// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * walkground.js - the walk's numbers, where its lanterns hang, and the light
 * out there. PURE: no three.js and no DOM. walkers.js has what the three
 * figures do about it, and walk.js has the walk itself.
 *
 * THE RULE AND THE PICTURE ARE STILL ONE THING. The light on a figure is
 * light.js's own, moved to where the visitor stands (`beamOn`), and a trunk
 * between the flashlight and a figure shelters it in both.
 *
 * Units are meters and radians, the fire is where the config has it, and a
 * yaw is measured from straight ahead (-z), positive to the right.
 */

import { pointAt, bearingOf, standable, blocked, tentHeightAt, turnBetween } from './woods.min.js';
import { beamAt, torchPlace, circleOf, fireAt, distanceAttenuation } from './light.min.js';
import { VOICES, CRIES } from './walkvoices.min.js';
import { createCries } from './voicebox.min.js';
import { OWN_STEP, THEIR_STEPS, FOOTFALLS, THEIR_FEET, OTHER_STEPS } from './footfall.min.js';
import { WEATHER_VOICES, WEATHER_CRIES, HEAVY } from './weathervoices.min.js';

export const DEG = Math.PI / 180;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * THE NUMBERS OF IT.
 *   woods    whole trees as far as a visitor can walk, and the bushes, which
 *            are flat pictures that face the seat, kept beyond that.
 *   torch    a wider beam with a softer edge than the seat's, and `fill`
 *            the night's own light: enough to walk by, and enough that
 *            something pale out of the beam is almost there.
 *   me       `pace` in meters a second, `back` and `side` the share of it
 *            going backward and sideways, `body` how wide, `stride` from
 *            step to step, `first` the share of one before the first foot
 *            comes down, `most` how far out the woods let anybody go.
 *            (Steve, 2026-12-24: "just a little too slow" at 1.55, and
 *            "still seems a little too slow" at 1.85. THE STRIDE WAS HALF OF
 *            IT: at 0.68 that was a step nearly three times a second, which
 *            is somebody hurrying in small shoes. Now it is a long walker's,
 *            a little over two a second.)
 *   opening  the first ten seconds (opening.js), which happen `off` meters
 *            from the first lantern, up to `slip` round it from the way to
 *            the fire, WHERE IT STAYS IN SIGHT FROM MOST OF THE GROUND ABOUT
 *            (`open` meters round). (Steve, 2026-12-25: "the first lantern is
 *            hidden behind some trees". It was seventeen meters off beside a
 *            trunk, and two steps to one side it was gone.) She stands `gap`
 *            off, and the lantern is `aside` degrees from her, so both are in
 *            the picture. The flashlight comes on after `dark`, and she is
 *            in it for `far` seconds. Out for `run`, and she goes by them,
 *            `past` meters to one side, a footfall every `stride`, and is
 *            `behind`. There is light again and nobody in it, and she is
 *            heard after `quiet`. WHOEVER HAS NOT TURNED IN `turns` HAS HER
 *            ANYWAY (`most`, if they are on their way round): it fails once
 *            more for `out`, and she is `face` in front of them. Either way
 *            it is for `stare`, and then the `title`, and as that clears the
 *            lantern flares for `flare`. `waits` is how long it holds for
 *            somebody looking the wrong way, and `made` for the
 *            finer figure to be ready.
 *   away     THE PAGE LEFT IS THE FLASHLIGHT OFF (walk.js `lookAway`): how
 *            near she is when they come back (the farther ones are for somebody
 *            standing in a lantern's light, which she waits at the edge
 *            of), the ways round from straight ahead there might be room,
 *            how clear she keeps of a lantern, and how near the other two
 *            may be for it to be fair. A light kept on her is no trouble
 *            with the one with no eyes, and is with the smile.
 *   lantern  `places` is where the five of them hang, each a bearing from the
 *            fire in degrees and how far from it: most of the way round the
 *            camp, so the fire is always on the same hand and never near.
 *            `reach` and `view` are how near and how nearly faced one must
 *            be to light, `seconds` how long that takes, `circle` what it
 *            lights, `catch` the moment of dark before the flame takes, and
 *            `next` how long after it the next one shows.
 *   legs     who is out there on the way to each lantern, and home. `how` is
 *            where they are put (walkers.js `PLACES`) and `after` how many
 *            meters into the leg. `shows` is what a lantern shows as it is
 *            lit. NEVER MORE THAN TWO OF THEM, and each met alone first. The
 *            way home has nobody here: it is `last`. (THIS IS THE WALK AS IT
 *            WAS EVERY TIME until 2026-12-26, and what its rules are tested
 *            on. A visitor's is drawn afresh, `trip`.)
 *   trip     EVERY WALK IS ANOTHER ONE (trip.js). `right` and `left` are how
 *            far round the camp from `places` one may begin, in degrees, going
 *            each way: ONLY THOSE WHERE EVERY LANTERN CAN BE SEEN FROM THE
 *            ONE BEFORE, the first of them from most of the ground about, and
 *            A PHONE CAN DRAW ANY TWO OF THEM on every stretch of it.
 *            `first` is who is on the first stretch, and `pairs` which two are
 *            together, each as likely as its number. `nobody` is the chance
 *            of a stretch with nobody on it, and `sham` of a breath there. She
 *            comes by `storm`, `hand` and `feint` with those chances where
 *            there is a stretch of hers for it, and `bare` is the chance of a
 *            second lantern that shows nothing. `after` is how many meters
 *            into a stretch: the `first`, `one` on any other, by her own ways,
 *            and the `next` of two so many after the one before. `how` is
 *            where each is put, as likely as it is often there.
 *            THE FIRST LANTERN IS TEN METERS OFF, which is seven seconds,
 *            and nobody has the time to come. So whoever it is is `there`
 *            already as the light comes on, IN IT, and beside the lantern
 *            they have to go up to: `wide` of the way there and so many
 *            meters farther `out`, `clear` of the lantern itself, and not
 *            beyond `most` from the fire. (Steve, 2026-12-26: "nothing really
 *            happens before the first lantern.") Only in the first moment,
 *            and with no room for it then, by its `or`. The flashlight
 *            does not `fails` on her for so many seconds, which is when they
 *            are at the lantern and holding it. (Five meters farther off she
 *            was behind the mist, and could not be seen at all. And with the
 *            light gone as soon as it ever is, she had four in five of those
 *            who only walked before they were there. She is nearly in line
 *            with it, or the light has slid off her by the time they are.)
 *   feint    A BREATH, AND NOBODY THERE (feint.js). It is `behind`, to
 *            somebody walking (`pace`) and facing within `on` of the way, with
 *            `room` still to go. Looked at for `looks` seconds inside `view`,
 *            she is in `front` of them, `aside` from the way by so little,
 *            if that is no nearer than `away` to where they are looking, and
 *            `stands` so long before she comes. She keeps in front until
 *            that is `margin` from being in the picture. Not looked at in
 *            `waits`, it is over. `give` as with her hand.
 *   last     THE WAY HOME (homeward.js). `hush` after the fifth lantern is
 *            out she is `behind`, at one of these ranges. Met and gone, or
 *            `blocks` meters from the fire, the light is `out`, and the smile
 *            `stands` that far from the fire, in front of it, and no nearer
 *            than `clear` to whoever is coming, as the light comes back. `runs` meters from it the
 *            flashlight dies for good, and each comes `from` its own place,
 *            `[aside, range]`. They mean to be `keep` behind as the visitor
 *            gets there, and come `pace` at one who is not getting nearer by
 *            `headway` of a walk for `slack` seconds (and `grace` more, once).
 *            `stride` is a running one, and `every` how often the smile is
 *            somewhere else. At the fire the light is back in `relights`, two
 *            of them stand `apart`, and once they have been counted (`counts`
 *            seconds, or `waits` for somebody who does not look) the third is
 *            at their `back`. Turned to within `view` of, it has `face`
 *            seconds, and it is over by `most` for whoever never turns.
 *   echo     ONE FOOTSTEP TOO MANY (follow.js), for whoever stops after
 *            walking for `after` seconds: a `beat` later, `behind` them. The
 *            first time always, and then with a `chance`, `most` times a
 *            walk and never twice in `apart` seconds. `real` of them at the
 *            most are hers, and she `stands` there so long before she comes.
 *            Not with either of the others nearer than `clear`.
 *   hand     HER HAND OVER THE FLASHLIGHT (follow.js), which is how she comes
 *            on one leg of a walk. It takes `close` seconds. The fingers land
 *            at `lands` of that, each `reach` of it on the way, and from
 *            `squeeze` they shut. Then dark for `out`. She is `back` meters
 *            behind while she does it, and `behind` after. It wants somebody
 *            walking (`pace`) with `room` in front of them, and shuts at once
 *            on one who has come round by `turn`. `give` is how many meters
 *            more there are for such a moment to come, before she comes as
 *            she would have.
 *   her      wet hair. `pace` as she begins and once she has been coming
 *            for `eager` seconds. Faster than a walk, because walking on is
 *            not what stops her.
 *            `grace` the moment of dark she lets pass. `breath` the pause
 *            that is the warning, inside `near`. `touch` is near enough.
 *   falter   THE LIGHT CANNOT HOLD HER FOR EVER. Held in it for `after`
 *            seconds (a different time each time), it sputters (`warn`
 *            seconds before) and goes out for `out`, and she comes `pace`
 *            in the dark: nearer when it is back, and never nearer than
 *            `stop`. IF SHE WAS INSIDE `face` ALREADY SHE IS NOT THERE AT
 *            ALL, but `behind` meters off at their back, and is about to be
 *            heard. After that (or `times`, which is enough to get there
 *            from anywhere) it holds her for good, until the next lantern.
 *            (Steve, 2026-12-24: "some of the best gameplay moments are when
 *            I hold the flashlight on the one that goes still, but then it
 *            teleports. I haven't seen it in the latest versions". It was
 *            once a leg, and only from inside 8.5 meters, and she is found
 *            at 8 to 12 and does not move while she is lit: whoever stood
 *            and held her saw it one time in five.)
 *   smile    `heed` is how much of the holding light is light enough to come
 *            in. It lets `grace` seconds of it pass, and then it comes
 *            `stride` meters at a time, every `every` seconds: the first
 *            when the light has just found it, the second once it has been
 *            lit for `heat`. It cools in `cool`. Left `lost` meters behind
 *            it is ahead again, `moves` times a leg at the most. AT ITS
 *            FASTEST IT IS SLOWER THAN A WALK, and so is the one with no
 *            eyes (Steve, 2026-12-24: "it's too fast to get away from"):
 *            whoever turns and goes gets away. Whoever backs off with
 *            their light on the smile does not.
 *   blind    no eyes. `hears` is how far off it hears a step, and for how
 *            long after (`fresh`). It stands `turns` seconds with its head
 *            coming round before it sets off: the first time, and for a
 *            step it was listening for. It makes for a place ahead of them,
 *            `lead` of the gap and so many meters at the most. `pace` is
 *            with a step to go to, and
 *            wandering off. IT STOPS WHEN THEY DO, `over` seconds after, and
 *            never nearer than `stop`, and `listens` that long. A step
 *            inside `touch` is the last. It is put
 *            `wide` of the way ahead and `out` meters off: near enough to
 *            the way to be met, since it is slower than whoever it is
 *            after.
 *            WHOEVER STANDS STILL FOR IT IS RID OF IT, FOR A WHILE: having
 *            heard nothing it hurries on to where they were going, `off` so
 *            many meters and `aside` of the way, and for `sure`
 *            seconds hears only what is inside `under`. The first of those is
 *            for one that has got `wakes` away, and the second for one that
 *            has not: IT IS NEVER WOKEN BESIDE THEM, and what comes back has
 *            all that way to be seen coming. (Nine seconds, wherever it was,
 *            and it was gone until the next lantern: Steve, 2026-12-25, "it
 *            just seems to walk in the distance". None, and standing still
 *            only ever let it get nearer.)
 *            They are told to stand still when it is `warn` seconds from
 *            them, which is time to read it and to stop.
 *   sky      THE WEATHER (walkweather.js). `legs` is what each stretch has,
 *            and it comes on slowly (`ease`, a rate). `speed` is how fast a
 *            gust carries the air. It is all `calm` when something not lit
 *            is `near`: a gust gets up at `rises`, and it is gone at a rate of
 *            `dies` for `lasts` seconds at the most, and not `again` for a
 *            while. The rain comes back in `rise`, is as hard as the stretch
 *            has it by `ease` (a rate), and goes up and down with the gusts
 *            (`swell`: with none, and what a whole one adds). Where it `pours`
 *            it stops only for her breath. `strokes` are how
 *            long to the `first` of them and `every` other, how long one
 *            `waits` for somebody within `sees` to be in the picture, and how
 *            far off it is. She `holds` still in a flash as bright as that. A
 *            `wake` in the mist is a mark for `every` so many meters.
 *   storm    SHE IS IN THE LIGHTNING (strikes.js), which is how she comes on
 *            the fifth stretch, once it has poured for `wet` seconds, with
 *            `room` to the lantern and the other one `clear`. She is `far`,
 *            and then `near`, the first of these there is room at. `dark` is
 *            the wait before each flash, `distance` how far off each is,
 *            `shown` how long she stays after it, and `lit` how long the
 *            flashlight is back for in the middle of it.
 *   follows  WHOEVER WALKS ON from the first lantern and does not turn round
 *            (walk.js `SHOWS.her`): at `from` meters off it goes down, and she
 *            is at their back, the first of `off` with room. She waits to be
 *            looked at for `waits` seconds, and no longer.
 *   stir     THERE IS NEVER NOTHING (stir.js). After `wait` seconds of it
 *            something small happens. A snap is `round` so far from the view
 *            and `off` so many meters, or whoever is out there within
 *            `carries`. Somebody walks with them for `steps`, `beside` them
 *            (how far round, how many meters) and `late` by so much. Feet go
 *            `across` behind, so many of them (`feet`, one `every`). She
 *            `stands` in the lightning at these, `margin` outside of the
 *            beam, `often`, when a stroke has had nobody to show for `lets`
 *            seconds. Not with anybody nearer than `clear`.
 *   prints   BARE FEET, on the way home (tracks.js): the last `trail` of the
 *            visitor's own steps, and then to `stops` meters from the fire.
 */
export const WALK = Object.freeze({
    fuel: 0.8,
    woods: { near: { to: 46, count: 235, spacing: 2.8 }, far: { to: 64, count: 60, spacing: 4.8 }, shrubs: 50 },
    eye: 1.6,
    // Beside the seat, clear of the woodpile: where the way to the first
    // lantern is measured from. (They began here until 2026-12-25, and it was
    // half a minute's walk to anything.)
    start: { x: 1.3, z: 1.1 },
    torch: { angle: 17 * DEG, penumbra: 0.6 }, fill: 0.16,
    me: { pace: 2.35, back: 0.58, side: 0.75, ease: 8, body: 0.26, stride: 1.04, first: 0.35, most: 43 },
    opening: {
        off: [10, 13], best: 11, slip: 35, open: 3, aside: [-14, 14, -17, 17, -20, 20, -11, 11], gap: 8.5,
        dark: 0.6, far: 1.9, waits: 1.6, made: 2.5, run: 1.6, past: 0.75, stride: 0.72, behind: 1, quiet: 1.1, out: 0.55,
        view: 24 * DEG, turns: 2.6, most: 4.5, face: 0.95, stare: 1, title: 2.5, flare: 2.2
    },
    away: { gaps: [1.5, 1.65, 2.2, 3, 4, 5, 6, 7, 8], aside: [0, 0.14, -0.14, 0.24, -0.24], lantern: 0.9, smile: 4.5, blind: 2.6 },
    lantern: {
        places: [[36, 35], [80, 37], [122, 31], [166, 37], [213, 33]], search: 26 * DEG, give: 4,
        high: 1.32, reach: 1.9, view: 26 * DEG, seconds: 3.6, circle: 6.5, body: 0.2, catch: 0.4, next: 2.4
    },
    home: 3.3,
    legs: [
        { figures: [{ who: 'her', how: 'aside', after: 1 }], shows: 'her' },
        { figures: [{ who: 'smile', how: 'way', after: 1.5 }], shows: 'smile' },
        { figures: [{ who: 'her', how: 'hand', after: 5 }, { who: 'smile', how: 'way', after: 7 }], shows: null },
        { figures: [{ who: 'blind', how: 'wide', after: 3 }], shows: 'blind' },
        { figures: [{ who: 'blind', how: 'wide', after: 2 }, { who: 'her', how: 'storm', after: 3 }], shows: 'dark' },
        { figures: [], shows: null }
    ],
    trip: {
        right: [-90, -72, -60, -42, -18, 0, 6, 24, 30, 54, 66, 78, 84, 90],
        left: [-90, -84, -78, -72, -54, -42, -30, -12, 0, 30, 36, 48, 54, 60, 72, 84],
        first: { her: 5, smile: 1, blind: 1 }, pairs: { herblind: 5, hersmile: 5, others: 1 },
        nobody: 0.25, sham: 0.8, storm: 0.75, hand: 0.9, feint: 0.9, bare: 0.25,
        after: { first: [0, 0], one: [1.5, 9], next: [1.5, 5], hand: [3.5, 10], feint: [3, 9], sham: [4, 11], storm: [1, 3] },
        how: {
            first: { her: ['there'], smile: ['there'], blind: ['there'] },
            her: ['aside', 'aside', 'behind', 'way'], smile: ['way', 'way', 'way', 'aside'], blind: ['wide', 'wide', 'way']
        },
        there: {
            clear: 1.3, most: 48,
            her: { wide: [1 * DEG, 3 * DEG], out: [1.2, 2.6], fails: [4.4, 5.2], or: 'aside' },
            smile: { wide: [7 * DEG, 10 * DEG], out: [1.5, 3.5], or: 'way' }, blind: { wide: [7 * DEG, 12 * DEG], out: [2.5, 4.5], or: 'wide' }
        }
    },
    feint: {
        behind: [2.5, 2.2, 2.9, 3.3], front: [2.9, 3.2, 2.6, 3.7, 4.3], aside: [0, 0.05, -0.05, 0.1, -0.1], pace: 1, on: 40 * DEG, room: 10.5, view: 32 * DEG, looks: 0.3,
        away: 95 * DEG, margin: 8 * DEG, waits: 3.2, stands: 3.5, give: 6
    },
    last: {
        hush: 0.2, behind: [2.4, 2.1, 2.8, 3.3], blocks: 23, out: 0.8, stands: 14.2, clear: 5.2, runs: 14,
        from: { her: [0.06, 5.6], smile: [0.6, 6.3], blind: [-0.5, 6.8] },
        keep: 1.35, pace: 5.4, headway: 0.65, slack: 0.7, grace: 0.7, stride: 1.05, every: 0.17,
        relights: 0.6, apart: 0.22, counts: 1.8, waits: 7, back: [1.6, 1.8, 1.45, 2.1, 2.5], view: 26 * DEG, face: 0.9, most: 7
    },
    echo: { after: 2.2, beat: [0.46, 0.6], behind: [2.9, 3.3, 2.6, 3.7], chance: 0.7, most: 5, apart: 5, real: 2, stands: 1.1, clear: { smile: 5, blind: 12 } },
    hand: {
        close: 1.9, lands: [0.16, 0.31, 0.42, 0.51, 0.69], reach: 0.16, squeeze: 0.74, out: 0.9, back: 0.68, behind: [2.4, 2.1, 2.8, 3.3],
        pace: 1, room: 0.55, turn: 60 * DEG, give: 8
    },
    her: {
        waits: 5, pace: [2.8, 3.3], eager: 25, grace: 0.4, step: 0.58, body: 0.24, round: 6,
        near: 2.7, breath: 1.9, again: 5.5, touch: 0.85, clear: 0.45, looks: [8.5, 3.3]
    },
    falter: { after: [1.7, 3.1], to: 16, warn: 0.45, out: [0.6, 0.9], pace: 6.5, stop: 1.7, face: 3.2, behind: [3.6, 4.4], times: 6 },
    smile: {
        heed: 0.45, grace: 0.6, stride: 0.52, every: [0.44, 0.29], heat: 3, cool: 2.4, body: 0.24, touch: 0.95, clear: 0.45,
        lost: 17, moves: 3, again: 2.5, keep: 8
    },
    blind: {
        wide: [10 * DEG, 34 * DEG], out: [10.5, 13.5],
        hears: 10, fresh: 0.95, turns: [0.8, 0.35], over: 0.4, lead: [0.6, 5], pace: [1.6, 3.4], step: 0.62, body: 0.24,
        stop: 1.4, touch: 1, listens: [2, 2.8], aside: [15 * DEG, 30 * DEG], off: [15, 18], sure: [3, 9], under: 1, wakes: 7.5, warn: 1.8
    },
    sky: {
        legs: [
            { wind: 0.4, leaves: 0.7, mist: 0.75, cloud: 1, rain: 0.3 },
            { wind: 0.5, leaves: 0.85, mist: 0.85, cloud: 1, rain: 0.4 },
            { wind: 0.5, leaves: 0.85, mist: 1, cloud: 1, rain: 0.5 },
            { wind: 0.55, leaves: 0.9, mist: 1, cloud: 1, rain: 0.6, strokes: true },
            { wind: 0.7, leaves: 1, mist: 0.7, cloud: 1, rain: 1, strokes: true, pours: true },
            { wind: 0.12, leaves: 0, mist: 0.8, cloud: 0.5, rain: 0 }
        ],
        ease: 0.3, speed: 5.5,
        gusts: { lull: [1.5, 5], rise: [0.7, 1.4], hold: [0.8, 2.2], fall: [1.4, 2.6], peak: [0.6, 1] },
        calm: { near: 6.5, rises: 10.5, rise: 0.8, holds: 3, dies: 11, back: 0.7, lasts: 5, least: 1.4, again: 11, sudden: 0.5 },
        rain: { ease: 1, rise: 2.2, swell: [0.8, 0.45], heavy: 0.85 },
        strokes: { first: [4, 6], every: [8, 13], waits: 5, sees: 26, distance: [420, 950], holds: 0.12 },
        wake: { every: 0.45, lasts: 7, within: 16, most: 24 }
    },
    storm: {
        wet: 1.9, room: 13, clear: 5.5, give: 12, aside: [0, 0.07, -0.07, 0.14, -0.14, 0.21, -0.21, 0.28, -0.28],
        far: [9.5, 9, 10.2, 8.5, 11, 8, 12], near: [4.4, 4.9, 4, 5.5, 3.6, 6.2], behind: [3.8, 4.3, 3.4, 4.9],
        dark: [0.6, 0.65, 1.3], distance: [300, 110, 60], shown: 0.5, most: 2.4, back: 0.3, lit: 1.5
    },
    follows: { from: 7, waits: 5.5, off: [4.6, 5.2, 4.1, 5.9], round: [1.1, -1.1, 0.85, -0.85, 1.35, -1.35, 0.5, -0.5, 0] },
    stir: {
        wait: [3.6, 5], carries: 14, clear: 7.5, round: [100 * DEG, 165 * DEG], off: [5, 8.5],
        steps: [4, 7], beside: [128 * DEG, 4.6], late: 0.2, feet: 8, every: 0.15, across: [4.2, 5.5],
        stands: [11, 10, 12.5, 9, 14, 8.3], margin: 4 * DEG, lets: 1.2, often: 0.65
    },
    prints: { trail: 14, stops: 15, stride: 0.6, wide: 0.1, most: 64, sees: 7 },
    // The fifth lantern: how long it burns, and then how long from one
    // lantern going out to the next.
    dark: { after: 1.1, each: 0.5 },
    // What the flashlight is turned down to for what it is on: all of it at
    // `far` meters and beyond, `least` of it at arm's length.
    dim: { far: 6, curve: 0.85, least: 0.13, rate: 5 }
});

/** The config as the walk has it: standing up, and with trees all the way.
 *  `others` are the steps it does not have (footfall.js), for the board. */
export function walkRules(config, W = WALK, { others = false } = {}) {
    const S = config.sound;
    return {
        ...config,
        seat: { ...config.seat, eyeHeight: W.eye },
        torch: { ...config.torch, ...W.torch },
        night: { ...config.night, fill: { ...config.night.fill, intensity: W.fill } },
        woods: {
            ...config.woods, near: W.woods.near, far: W.woods.far,
            shrubs: { ...config.woods.shrubs, from: W.woods.shrubs }
        },
        // THE HIGH NOTE IS TO BE HEARD HERE (Steve could not hear it in the
        // game). Away from the fire there is little over it, and it is at
        // most as loud as a full fire is.
        sound: {
            ...S, bed: { ...S.bed, rain: { ...S.bed.rain, ...HEAVY } },
            voices: { ...S.voices, ...VOICES, ...WEATHER_VOICES, ...OWN_STEP, ...THEIR_STEPS, ...(others ? OTHER_STEPS.voices : {}) },
            cries: createCries({ ...CRIES, ...FOOTFALLS, ...WEATHER_CRIES, ...THEIR_FEET, ...(others ? OTHER_STEPS.cries : {}) }),
            score: { ...S.score, whine: { ...S.score.whine, level: S.score.whine.level * 1.75, swell: 0.7 } }
        }
    };
}

// ---- The place ------------------------------------------------------------------

/**
 * Where the lanterns hang, in the order they are lit: each as near its
 * wanted place (`places`, trip.js) as these woods allow it to be SEEN FROM THE ONE BEFORE IT
 * (the first from where a visitor begins), with room to stand round it. The
 * last has the fire in sight.
 */
export function lanternSpots(woods, C, W = WALK, places = W.lantern.places) {
    const L = W.lantern;
    const spots = [];
    const seen = (from, spot) => {
        // (A hand's width to each side too, or it is seen by a sliver.)
        const run = bearingOf(spot.x - from.x, spot.z - from.z);
        return [-0.25, 0, 0.25].every((aside) => !blocked(
            { x: from.x, y: W.eye, z: from.z },
            { x: spot.x + Math.cos(run) * aside, y: L.high, z: spot.z + Math.sin(run) * aside }, woods
        ));
    };
    places.forEach(([degrees, out], i) => {
        const from = i ? spots[i - 1] : W.start;
        const last = i === places.length - 1;
        const find = () => {
            for (let off = 0; off <= L.search; off += 0.5 * DEG) for (const side of off ? [1, -1] : [1]) {
                for (let give = 0; give <= L.give; give += 0.5) for (const way of give ? [1, -1] : [1]) {
                    const bearing = degrees * DEG + side * off;
                    const range = out + way * give;
                    const spot = pointAt(bearing, range);
                    if (range > W.me.most - 1.5 || !standable(spot.x, spot.z, woods, 1.1) || !seen(from, spot)) continue;
                    if (last && blocked({ ...spot, y: W.eye }, { x: C.fire.at.x, y: 0.5, z: C.fire.at.z }, woods)) continue;
                    return { ...spot, bearing, range };
                }
            }
            return { ...pointAt(degrees * DEG, out), bearing: degrees * DEG, range: out };
        };
        spots.push(find());
    });
    return spots;
}

/** Move a round body out of whatever solid thing it is in. */
export function pushOut(at, body, woods, solids) {
    for (const solid of [...solids, ...woods.trunks]) {
        const dx = at.x - solid.x;
        const dz = at.z - solid.z;
        const least = solid.radius + body;
        const d = Math.hypot(dx, dz);
        if (d >= least) continue;
        const k = d > 1e-6 ? least / d : 0;
        at.x = k ? solid.x + dx * k : solid.x + least;
        at.z = k ? solid.z + dz * k : solid.z;
    }
    return at;
}

/** How far round a step is turned to go along the tent, the least first. (Past
 *  a right angle, for a side of it that is not met square.) */
const ALONG = [20, 40, 60, 80, 95, 110, 125].map((degrees) => degrees * DEG);

/** A step from one place toward another: round the trunks, and along the tent
 *  and not into it. (It stopped whoever touched it, 2026-12-25, and it is
 *  beside the way home, which is walked with no light and no time.) They go
 *  round by whichever end of it is nearer, or somebody walking at the fire
 *  from behind the tent is held there by both. */
export function moved(from, dx, dz, body, woods, solids) {
    const step = (x, z) => {
        const at = pushOut({ x: from.x + x, z: from.z + z }, body, woods, solids);
        return tentHeightAt(at.x, at.z, woods.tent) > 0 ? null : at;
    };
    const on = step(dx, dz);
    if (on) return on;
    const { tent } = woods;
    const nearer = (from.x - tent.x) * -dz + (from.z - tent.z) * dx < 0 ? -1 : 1;
    for (const side of [nearer, -nearer]) for (const turn of ALONG) {
        const [c, s] = [Math.cos(turn), Math.sin(turn) * side];
        // (Only so much of the step as goes that way, and never nothing.)
        const k = Math.max(c, 0.45);
        const at = step((dx * c - dz * s) * k, (dx * s + dz * c) * k);
        if (at) return at;
    }
    return { x: from.x, z: from.z };
}

// ---- The light out there -------------------------------------------------------------

/** A lit lantern's lamp, as three.js's PointLight takes it: what makes its
 *  light at the edge of its circle exactly the holding level. */
export function lanternIntensity(C, W = WALK) {
    return C.light.hold / distanceAttenuation(W.lantern.circle, C.brand.cutoff, C.brand.decay);
}

/** The flashlight's light at a point, from wherever the visitor stands:
 *  light.js's own beam, with the point brought to its seat, and whatever
 *  stands between. HOW FAR IT IS TURNED DOWN IS NOTHING TO THE RULES. That
 *  is an eye getting used to something near (walk.js `stepTorch`), and while
 *  it was in here a tree beside the visitor put her out of the light at
 *  eleven meters, plainly in the beam, and she kept on walking. */
export function beamOn(point, me, torch, C, woods) {
    if (!torch.on || !(torch.share > 0)) return 0;
    const view = { yaw: me.yaw, pitch: me.pitch, sway: torch.sway };
    const light = beamAt({ x: point.x - me.x, y: point.y, z: point.z - me.z }, view, C);
    if (!(light > 0)) return 0;
    const hand = torchPlace(me.yaw, me.pitch, C);
    if (C.torch.cover && blocked({ x: hand.x + me.x, y: hand.y, z: hand.z + me.z }, point, woods)) return 0;
    return light;
}

/** The places on a figure a light is measured at: its head, both shoulders,
 *  its hands and its feet. */
export function pointsOf(figure) {
    const across = { x: Math.cos(figure.yaw) * 0.17, z: Math.sin(figure.yaw) * 0.17 };
    const at = (y, side) => ({ x: figure.x + across.x * side, y, z: figure.z + across.z * side });
    return [at(1.58, 0), at(1.32, 1), at(1.32, -1), at(0.86, 1.2), at(0.86, -1.2), at(0.3, 0)];
}

/** Whether there is light enough on a figure to hold it, from anything. */
export function isLit(walk, figure = walk.her) {
    const { C, W, woods, me, torch } = walk;
    // (At arm's length the beam goes by one side of her or the other, and
    // whoever is looking straight at her has her lit.)
    if (torch.on && flat(figure, me) < 1.7 && asideOf(walk, figure) < 30 * DEG) return true;
    const lamps = walk.lanterns.filter((one) => one.level > 0 && flat(one, figure) < C.brand.cutoff + 1);
    return pointsOf(figure).some((point) => {
        let light = fireAt(point, W.fuel, C);
        for (const one of lamps) {
            const off = Math.hypot(point.x - one.x, point.y - W.lantern.high, point.z - one.z);
            light += lanternIntensity(C, W) * one.level * distanceAttenuation(off, C.brand.cutoff, C.brand.decay);
        }
        return light + beamOn(point, me, torch, C, woods) >= C.light.hold;
    });
}

/** Whether the flashlight is on a figure, to `share` of the holding level. */
export function isBeamed(walk, figure, share = 1) {
    const { C, woods, me, torch } = walk;
    return pointsOf(figure).some((point) => beamOn(point, me, torch, C, woods) >= C.light.hold * share);
}

/** The circles of light, `clear` meters wider than they are: `[{ x, z, radius }]`. */
export function lightsOf(walk, clear) {
    const { C, W } = walk;
    return [
        { x: C.fire.at.x, z: C.fire.at.z, radius: circleOf(W.fuel, C) + clear },
        ...walk.lanterns.filter((one) => one.level > 0).map((one) => ({ x: one.x, z: one.z, radius: W.lantern.circle + clear }))
    ];
}

/** How far to one side of the view a ground point is, in radians. */
export function asideOf(walk, at) {
    return turnBetween(bearingOf(at.x - walk.me.x, at.z - walk.me.z), walk.me.yaw);
}
