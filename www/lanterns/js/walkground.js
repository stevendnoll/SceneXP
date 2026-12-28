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
 * AND NOTHING IS SEEN PAST THE FOG (fog.js), so nothing is lit past it
 * either: `beamOn` ends where a visitor stops being able to see what it is on.
 *
 * Units are meters and radians, the cabin (cabin.js) is where the walk begins
 * and ends, and a yaw is measured from straight ahead (-z), positive to the
 * right.
 */

import { pointAt, bearingOf, standable, blocked, turnBetween } from './woods.min.js';
import { beamAt, torchPlace, fireAt, distanceAttenuation } from './light.min.js';
import { CABIN, outOfCabin, throughDoor } from './cabin.min.js';
import { FOG } from './fog.min.js';
import { VOICES } from './walkvoices.min.js';
import { EVERY_CRY } from './cries.min.js';
import { createCries } from './voicebox.min.js';
import { OWN_STEP, THEIR_STEPS } from './footfall.min.js';
import { WEATHER_VOICES, HEAVY } from './weathervoices.min.js';
import { CABIN_VOICES } from './cabinvoices.min.js';

export const DEG = Math.PI / 180;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * THE NUMBERS OF IT.
 *   woods    whole trees as far as a visitor can walk. `clearing` is where
 *            they begin.
 *   sees     how far off anything can be made out in the fog. NOTHING IS LIT
 *            BEYOND IT, or somebody would be held by a light on what they
 *            cannot see, and anybody may be put there, even straight ahead:
 *            THEY COME OUT OF THE FOG.
 *   torch    a wide beam with a soft edge, and `fill`
 *            the night's own light: enough to walk by, and enough that
 *            something pale out of the beam is almost there.
 *   me       `pace` in meters a second, `back` and `side` the share of it
 *            going backward and sideways, `body` how wide, `stride` from
 *            step to step, `first` the share of one before the first foot
 *            comes down, `most` how far out the woods let anybody go. On the
 *            way home, with the light gone, they `run`: so many times as
 *            fast, and so much farther to a step.
 *            (Steve, 2026-12-24: "just a little too slow" at 1.55, and
 *            "still seems a little too slow" at 1.85. THE STRIDE WAS HALF OF
 *            IT: at 0.68 that was a step nearly three times a second, which
 *            is somebody hurrying in small shoes. Now it is a long walker's,
 *            a little over two a second.)
 *   opening  the first ten seconds (opening.js), WHICH ARE A BAD DREAM. They
 *            happen `off` meters from the first lantern, on the far side of it
 *            from the cabin and up to `slip` round, where it stays in sight
 *            from most of the ground about (`open` meters round). Then the
 *            `title`, and they wake in the cabin. She stands `gap`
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
 *   cross    SOMEBODY GOES BY IN FRONT OF THE FIRST LANTERN (crossing.js), once
 *            they have been awake for `after` seconds, or have gone `sets`
 *            meters, and are looking within `view` of it. (After `give`
 *            seconds of looking anywhere else it is let go.) She is `before`
 *            it, so many meters nearer to them, goes `wide` to each side of it
 *            at `pace`, and it is only while she is no nearer than `least`: a
 *            shape on the light and nothing else, since past the fog there is
 *            nothing to see of her.
 *   lantern  `places` is where the five of them hang, each a bearing from the
 *            doorstep in degrees and how far from it: the first straight out of
 *            the door, and the rest of them round through the woods in front of
 *            it, and back.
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
 *   trip     EVERY WALK IS ANOTHER ONE (trip.js). `right` and `left` are the ways
 *            round there are, going each way first, each as `places` has them:
 *            ONLY THOSE WHERE EVERY LANTERN CAN BE SEEN FROM THE ONE BEFORE, the
 *            first of them from inside the cabin, and with nothing in the way of
 *            whoever runs home from the last. (They were found by a search.)
 *            SHE IS ON THE FIRST STRETCH, always, and put where she will be
 *            seen (`how.first`). SHE IS ON BOTH OF THE LAST TWO as well, and
 *            `alone` is the chance of nobody else on the first of those. HER
 *            HAND IS ON EVERY WALK, on one of the stretches in `hands`. She
 *            comes by `storm` and `feint` with those chances where there is a
 *            stretch of hers left for it, and `sham` is the chance of a breath
 *            and nobody on the third. The flashlight will `stutter`
 *            on the second stretch with that one, and on one of the two after it
 *            otherwise. `bare` is the chance of a
 *            second lantern that shows nothing. `after` is how many meters
 *            into a stretch: the `first`, `one` on any other (`soon`, if the
 *            lightning is to come after), by her own ways, and the `next` of two
 *            so many after the one before. `how` is
 *            where each is put, as likely as it is often there.
 *   feint    A BREATH, AND NOBODY THERE (feint.js). It is `behind`, to
 *            somebody walking (`pace`) and facing within `on` of the way, with
 *            `room` still to go. Looked at for `looks` seconds inside `view`,
 *            she is in `front` of them, `aside` from the way by so little,
 *            if that is no nearer than `away` to where they are looking, and
 *            `stands` so long before she comes. She keeps in front until
 *            that is `margin` from being in the picture. Not looked at in
 *            `waits`, it is over. `give` as with her hand.
 *   stutter  THE FLASHLIGHT STUTTERS (stutter.js), and she is in it each time it
 *            is back: she `stands` at the first of these there is room at, so
 *            far to each side (`aside`), nearer each time. It is `out` for so
 *            long before each of them, and before there is nobody, and she
 *            `stays` that long. It wants somebody whose flashlight is held
 *            within `level` of level, with `room` still to go. WHERE SHE IS ONLY
 *            SEEN there is somebody else to come, who has to be met, and it wants
 *            `spare`. (A stretch is 20 to 27 meters, and this is nine of them for
 *            whoever does not stop.) `give` as with her hand.
 *   last     THE WAY HOME (homeward.js). `hush` after the fifth lantern is
 *            out she is `behind`, at one of these ranges. `dies` meters from
 *            the door, or `waits` seconds after for somebody not going there,
 *            THE FLASHLIGHT DIES FOR GOOD, and each comes `from` its own place,
 *            `[aside, range]`. (Steve, 2026-12-26: "the user's flashlight could
 *            probably go out a little earlier during the run back. The idea
 *            being that only users who sprint as directly as possible to the
 *            cabin's door survive.") They mean to be `keep` behind as the
 *            visitor gets there. EVERY MOMENT NOT SPENT GOING STRAIGHT FOR THE
 *            DOOR, at `headway` of a run or better, IS LOST AND STAYS LOST, and
 *            once that comes to `slack` seconds they come `pace`. (`grace` of it
 *            is free, for whoever was facing the other way.) `stride` is a
 *            running one.
 *            `flank` is THE TWO WHO ARE BESIDE THEM: so far `ahead` and so far
 *            `aside` as they set out, and never more than `within` of the way
 *            from the middle of the picture to its edge, nor nearer to the way
 *            they are going than it `passes` them (from in front, and beside).
 *            (And `sooner` meters on, they still have it in the picture.) Each `stands` for so long after
 *            it has been lit up (or so long in all), and runs on ahead to be
 *            `short` of the door by when they have `turns` to go, or are as `near`
 *            as that to it. Then it comes at them, at its `pace`, and leaves them
 *            `room`. It `gathers` so much speed in a second, keeps `clear` of the
 *            wall, and is beside the way they are going for as far as that
 *            `swerves` from the way there. Each `flash` is `after` so long, with no
 *            more than so much `left` to go, and that far off, and `waits` for a
 *            tree to be out of the way of them. (`from` is where they are for
 *            somebody with no room beside them.)
 *   end      IN THE CABIN. They are carried `in` to `stands`, in so many
 *            seconds, and the flashlight is back in `relights`. Two of them are
 *            outside at `out`, and once they have been counted (`counts` seconds,
 *            or `waits` for somebody who does not look) the door is `shut`, in so
 *            many seconds, and it is `quiet`. Then THE FIRE GOES OUT, and is so
 *            long about it (`dies`), and there is only the flashlight for as long
 *            as `black`. Then the third is inside, at their
 *            `back`, between them and the fire (or between them and the `door`,
 *            for whoever is still looking at the fire). Turned to within `view` of, IT
 *            COMES AT THEM: from there to `near` in `lunge` seconds, with the
 *            picture `zoom` times as large, and `stare` is all of it. It is over
 *            by `most` for whoever never turns.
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
 *            she would have, and so she does with no more than `spare` to go.
 *            (`visits`, on somebody else's stretch, who has to be met after.)
 *            Then it is on the next stretch that is hers (trip.js `dueOn`).
 *   her      wet hair. `pace` as she begins and once she has been coming
 *            for `eager` seconds. Faster than a walk, because walking on is
 *            not what stops her.
 *            `grace` the moment of dark she lets pass. `breath` the pause
 *            that is the warning, inside `near`. `touch` is near enough.
 *   falter   THE LIGHT CANNOT HOLD HER FOR EVER. When it has been on her for
 *            `after` seconds, all told (a different time each time, and off her
 *            for under `slips` is not off her), it sputters (`warn` seconds
 *            before) and goes out for `out`, and she comes `pace` in the dark:
 *            nearer when it is back, and never nearer than `stop`. THE SECOND
 *            TIME SHE IS NOT THERE, or the first if she was inside `face`: she is
 *            `behind` meters off at their back, and is about to be heard. Found
 *            again it is all to do again, until she has been round them `times`
 *            (`first` on the first stretch), and then the light goes and she has
 *            gone with it.
 *            (Steve, 2026-12-26: "Figure 1 stays in the flashlight for too long
 *            before it teleports ... After the second flashlight flicker, figure
 *            1 should teleport". MEASURED: it was ten seconds from across a
 *            clearing, with up to four flickers, and one time in eight it was
 *            never. It is four and a half now. With `times` at 2 the walk was
 *            as good as over once she had gone: 4 loud moments a minute, from 6.)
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
 *   girth    how far from the middle of each of them a tree is to be, walking,
 *            and at the least, or its arms are in it.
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
 *            many meters and `aside` of the way, round them by `room` (less
 *            of it where a tree leaves it less). As near as `beside` to a
 *            place it cannot stand in, it is there. And for `sure`
 *            seconds hears only what is inside `under`. The first of those is
 *            for one that has got `wakes` away, and the second for one that
 *            has not: IT IS NEVER WOKEN BESIDE THEM, and what comes back has
 *            all that way to be seen coming. (Nine seconds, wherever it was,
 *            and it was gone until the next lantern: Steve, 2026-12-25, "it
 *            just seems to walk in the distance". None, and standing still
 *            only ever let it get nearer.)
 *            Listening, it bends down to them: from the first of `stoops`
 *            meters off, and all the way at the second, at a rate of `bends`,
 *            which puts its face `leans` meters nearer than its feet. (`step`
 *            was 0.62, until it was a third taller.)
 *            They are told to stand still when it is `warn` seconds from
 *            them, which is time to read it and to stop.
 *   sky      THE WEATHER (walkweather.js). `legs` is what each stretch has,
 *            and it comes on slowly (`ease`, a rate). `speed` is how fast a
 *            gust carries the air. IT NEVER STOPS. A gust gets up when something
 *            with no light on it `comes`, `from` so far off and as far in as
 *            `to`, and not `again` for so many seconds. The rain is as hard as
 *            the stretch has it by `ease` (a rate), and goes up and down with
 *            the gusts (`swell`: with none, and what a whole one adds). It is a
 *            downpour where it `pours`. `strokes` are how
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
 *            seconds. Not with anybody nearer than `clear`. A voice out of the
 *            fog wants nothing for as long as `soon`, and `hushes` for so long
 *            after the one before. There is none within `leaves` of the
 *            lantern, which has its own to show. It `lasts` for so long, and
 *            nobody sets out over it.
 *   shapes   SOMEBODY OUT IN THE FOG (shapes.js), and nobody who matters. There
 *            are so many at the `most` on each stretch, none for the first
 *            `after` seconds of it, and another `every` so often. Each is `off`
 *            by so much for its way of going about it, between the edge of the
 *            flashlight (and a `margin`, or `narrow` of the picture where there
 *            is not the room) and `wide` of the way to the edge of the picture,
 *            `apart` from anybody else, and `clear` of any light. It `comes` and
 *            `fades` in so many seconds, and `stays` for so long if it is let.
 *            It is never nearer than `gone`, and less of it is there from `keep`
 *            on. Within `beam` of the flashlight's own width for longer than
 *            `looks` and it goes. `pace` is the fastest any of them walks,
 *            `strolls` how fast one is that is going, or by how much it `leads`
 *            whoever is walking after it, off to one side by `turned`, and
 *            `ease` how soon it is. No more come with somebody
 *            who does matter within `near`.
 *   fog      how far off the fog is all there is (fog.js).
 *   prints   BARE FEET, on the way home (tracks.js): the last `trail` of the
 *            visitor's own steps, and then all the way to the cabin's door.
 */
export const WALK = Object.freeze({
    fuel: 0.8,
    woods: { clearing: 8.6, near: { to: 46, count: 245, spacing: 2.8 }, far: { to: 52, count: 12, spacing: 4.8 } },
    eye: 1.6,
    sees: 12.5,
    // Just inside the cabin's open door.
    start: CABIN.start,
    torch: { angle: 17 * DEG, penumbra: 0.6 }, fill: 0.16,
    me: { pace: 2.35, back: 0.58, side: 0.75, ease: 8, body: 0.26, stride: 1.04, first: 0.35, most: 43, run: { pace: 1.5, stride: 1.3 } },
    opening: {
        off: [10, 13], best: 11, slip: 35, open: 3, aside: [-14, 14, -17, 17, -20, 20, -11, 11], gap: 7,
        dark: 0.6, far: 1.9, waits: 1.6, made: 2.5, run: 1.6, past: 0.75, stride: 0.72, behind: 1, quiet: 1.1, out: 0.55,
        view: 24 * DEG, turns: 2.6, most: 4.5, face: 0.95, stare: 1, title: 2.5, flare: 2.2
    },
    cross: { after: 1.4, sets: 0.5, give: 12, view: 26 * DEG, before: 1.2, wide: 2.1, pace: 1.85, least: 14.2 },
    away: { gaps: [1.5, 1.65, 2.2, 3, 4, 5, 6, 7, 8], aside: [0, 0.14, -0.14, 0.24, -0.24], lantern: 0.9, smile: 4.5, blind: 2.6 },
    lantern: {
        places: [[0, 21], [40, 37], [4, 41.4], [-24, 41.4], [-52, 33.5]], search: 8 * DEG, give: 4,
        high: 1.32, reach: 1.9, view: 26 * DEG, seconds: 3.6, circle: 6.5, body: 0.2, catch: 0.4, next: 2.4
    },
    legs: [
        { figures: [{ who: 'her', how: 'aside', after: 1 }], shows: 'her' },
        { figures: [{ who: 'smile', how: 'way', after: 1.5 }], shows: 'smile' },
        { figures: [{ who: 'her', how: 'hand', after: 5 }, { who: 'smile', how: 'way', after: 7 }], shows: null },
        { figures: [{ who: 'blind', how: 'wide', after: 3 }], shows: 'blind' },
        { figures: [{ who: 'blind', how: 'wide', after: 2 }, { who: 'her', how: 'storm', after: 3 }], shows: 'dark' },
        { figures: [], shows: null }
    ],
    trip: {
        right: [
            [[0, 21], [40, 37], [4, 41.4], [-24, 41.4], [-52, 33.5]],
            [[1, 21], [52, 28], [80, 41.4], [48, 41.4], [10, 32.5]],
            [[-4, 21], [28, 40], [60, 41.4], [88, 28], [46, 33.5]],
            [[-1, 21], [64, 28], [36, 40], [4, 40], [-26, 34.5]],
            [[10, 21], [40, 41.4], [12, 41.4], [40, 28], [-4, 31.5]],
            [[0, 21], [36, 40], [64, 28], [16, 34], [-26, 31.5]],
            [[-4, 21], [28, 40], [-4, 40], [-36, 28], [10, 31.5]],
            [[-1, 21], [64, 28], [24, 31], [-16, 41.4], [-52, 31.5]],
            [[10, 21], [48, 40], [80, 31], [32, 31], [-4, 31.5]],
            [[10, 21], [56, 28], [28, 40], [-8, 34], [-52, 34.5]],
            [[10, 21], [52, 37], [16, 37], [-20, 40], [-52, 30.5]],
            [[-6, 21], [44, 28], [88, 28], [52, 41.4], [12, 32.5]]
        ],
        left: [
            [[-2, 21], [-60, 28], [-32, 40], [8, 34], [46, 31.5]],
            [[-5, 21], [-28, 41.4], [-64, 40], [-36, 28], [10, 33.5]],
            [[-6, 21], [-40, 40], [-4, 41.4], [24, 31], [-26, 31.5]],
            [[9, 21], [-56, 28], [-84, 41.4], [-56, 41.4], [-26, 34.5]],
            [[10, 21], [-32, 31], [8, 41.4], [36, 41.4], [-4, 31.5]],
            [[10, 21], [-36, 28], [-72, 37], [-40, 41.4], [-4, 31.5]],
            [[10, 21], [-44, 28], [-16, 41.4], [20, 41.4], [46, 31.5]],
            [[-6, 21], [-60, 28], [-16, 37], [16, 40], [46, 33.5]],
            [[1, 21], [-52, 31], [-20, 40], [12, 37], [46, 30.5]],
            [[9, 21], [-56, 28], [-28, 40], [4, 40], [46, 31.5]],
            [[-6, 21], [-64, 31], [-36, 41.4], [0, 34], [46, 33.5]],
            [[1, 21], [-60, 28], [-20, 31], [12, 40], [46, 30.5]]
        ],
        hands: [2, 3, 4], alone: 0.2, sham: 0.25, storm: 0.9, feint: 0.75, stutter: 0.8, bare: 0.25,
        after: { first: [6.2, 7.8], one: [1.5, 9], soon: [1.5, 4], next: [1.5, 5], hand: [3.5, 10], reach: [1.5, 4], feint: [2.5, 6], sham: [2, 6], storm: [1, 3], stutter: [0.8, 3.5], glimpse: [0.3, 1.5] },
        how: { first: ['ahead'], her: ['aside', 'aside', 'behind', 'way'], smile: ['way', 'way', 'way', 'aside'], blind: ['wide', 'wide', 'way'] }
    },
    feint: {
        behind: [2.5, 2.2, 2.9, 3.3], front: [2.9, 3.2, 2.6, 3.7, 4.3], aside: [0, 0.05, -0.05, 0.1, -0.1], pace: 1, on: 40 * DEG, room: 10.5, view: 32 * DEG, looks: 0.3,
        away: 95 * DEG, margin: 8 * DEG, waits: 3.2, stands: 3.5, give: 6
    },
    stutter: {
        stands: [[8.4, 8.9, 7.9, 9.5, 7.3], [5.3, 5.7, 4.9, 6.2], [3, 3.3, 2.8, 3.6]], aside: [[0.11, 0.06, 0.15, 0], [-0.12, -0.07, -0.16, 0], [0.03, -0.03, 0.08, -0.08, 0.13]],
        out: [0.16, 0.18, 0.2, 0.6], stays: [1, 0.7, 0.55], level: 20 * DEG, room: 13, spare: 17.5, give: 7
    },
    last: {
        hush: 0.2, behind: [2.4, 2.1, 2.8, 3.3], dies: 20, waits: 9,
        from: { her: [0.06, 5.6], smile: [0.6, 6.3], blind: [-0.5, 6.8] },
        keep: 1.35, pace: 6.4, headway: 0.87, slack: 0.8, grace: 0.9, stride: 1.05,
        flank: {
            ahead: 8.8, aside: 3.4, within: 0.8, sooner: 2.8, passes: [0.95, 1.35], clear: 0.42, room: 1.15, swerves: 0.5,
            stands: [0.3, 1.3], short: 2.4, turns: 8.9, near: 2.4, pace: 2.4, gathers: 18,
            flash: [{ after: 0.4, waits: 0.6, left: Infinity, distance: 520 }, { after: 1.8, waits: 0.3, left: 7.7, distance: 110 }]
        }
    },
    end: {
        in: 0.75, stands: { x: 0, z: 2.4 }, relights: 0.6, out: { her: [-0.72, -2.1], smile: [0.78, -2.35] }, counts: 1.8, waits: 7,
        shut: 0.32, quiet: 1.25, dies: 1.4, black: 0.8, back: { x: 0.1, z: 4.0 }, door: { x: 0, z: 1.42 }, view: 30 * DEG, lunge: 0.26, near: 0.44, zoom: 2.1, creeps: 0.22, dim: 0.14, stare: 1.2, most: 6
    },
    echo: { after: 2.2, beat: [0.46, 0.6], behind: [2.9, 3.3, 2.6, 3.7], chance: 0.7, most: 5, apart: 5, real: 2, stands: 1.1, clear: { smile: 5, blind: 12 } },
    hand: {
        close: 1.9, lands: [0.16, 0.31, 0.42, 0.51, 0.69], reach: 0.16, squeeze: 0.74, out: 0.9, back: 0.68, behind: [2.4, 2.1, 2.8, 3.3],
        pace: 1, room: 0.55, turn: 60 * DEG, give: 11, spare: 9, visits: 12
    },
    girth: { her: [0.46, 0.34], smile: [0.52, 0.38], blind: [0.68, 0.52] },
    her: {
        waits: 5, pace: [2.8, 3.3], eager: 25, grace: 0.4, step: 0.58, body: 0.24, round: 6,
        near: 2.7, breath: 1.9, again: 5.5, keep: 3.5, touch: 0.85, clear: 0.45, looks: [8.5, 3.3]
    },
    falter: { after: [[1.2, 2.1], [0.8, 1.5]], to: 16, warn: 0.45, slips: 0.5, out: [0.6, 0.9], pace: 6.5, stop: 1.7, face: 3.2, behind: [3.6, 4.4], times: 6, first: 2 },
    smile: {
        heed: 0.45, grace: 0.6, stride: 0.52, every: [0.44, 0.29], heat: 3, cool: 2.4, body: 0.24, touch: 0.95, clear: 0.45,
        lost: 17, moves: 3, again: 2.5, keep: 8
    },
    blind: {
        wide: [9 * DEG, 30 * DEG], out: [12.6, 14.5],
        hears: 10, fresh: 0.95, turns: [0.8, 0.35], over: 0.4, lead: [0.6, 5], pace: [1.6, 4.4], step: 0.8, body: 0.24, stoops: [4.4, 2], bends: 1.9, leans: 0.82,
        stop: 1.4, touch: 1, listens: [2, 2.8], aside: [15 * DEG, 30 * DEG], off: [15, 18], room: [1.25, 0.95, 0.72], beside: 1.1, sure: [1.8, 9], under: 1, wakes: 6, warn: 1.8
    },
    sky: {
        legs: [
            { wind: 0.4, leaves: 0.7, mist: 0.75, rain: 0.3 },
            { wind: 0.5, leaves: 0.85, mist: 0.85, rain: 0.4 },
            { wind: 0.5, leaves: 0.85, mist: 1, rain: 0.5 },
            { wind: 0.55, leaves: 0.9, mist: 1, rain: 0.6, strokes: true },
            { wind: 0.7, leaves: 1, mist: 0.7, rain: 1, strokes: true, pours: true },
            { wind: 0.7, leaves: 1, mist: 0.7, rain: 1, strokes: true, pours: true }
        ],
        ease: 0.3, speed: 5.5,
        gusts: { lull: [1.5, 5], rise: [0.7, 1.4], hold: [0.8, 2.2], fall: [1.4, 2.6], peak: [0.6, 1] },
        comes: { from: 10.5, to: 6.5, rise: 0.8, holds: 3, falls: 1.5, again: 14 },
        rain: { ease: 1, swell: [0.8, 0.45], heavy: 0.85 },
        strokes: { first: [4, 6], every: [8, 13], waits: 5, sees: 12, distance: [420, 950], holds: 0.12 },
        wake: { every: 0.45, lasts: 7, within: 16, most: 24 }
    },
    storm: {
        wet: 1.9, room: 13, clear: 5.5, give: 12, aside: [0, 0.07, -0.07, 0.14, -0.14, 0.21, -0.21, 0.28, -0.28],
        far: [9.5, 9, 10.2, 8.5, 11, 8], near: [4.4, 4.9, 4, 5.5, 3.6, 6.2], behind: [3.8, 4.3, 3.4, 4.9],
        dark: [0.6, 0.65, 1.3], distance: [300, 110, 60], shown: 0.5, most: 2.4, back: 0.3, lit: 1.5
    },
    follows: { from: 7, waits: 5.5, off: [4.6, 5.2, 4.1, 5.9], round: [1.1, -1.1, 0.85, -0.85, 1.35, -1.35, 0.5, -0.5, 0] },
    stir: {
        wait: [3.6, 5], carries: 14, clear: 7.5, round: [100 * DEG, 165 * DEG], off: [5, 8.5],
        steps: [4, 7], beside: [128 * DEG, 4.6], late: 0.2, feet: 8, every: 0.15, across: [4.2, 5.5],
        stands: [10, 9.3, 11, 8.6, 11.8, 8], margin: 4 * DEG, lets: 1.2, often: 0.65,
        soon: 1, hushes: [5, 9], leaves: 2.4, lasts: 2.5
    },
    shapes: {
        most: [0, 1, 2, 2, 3, 0], after: 2.5, every: [1, 3], off: { stands: [10, 11.6], paces: [9.2, 10.2], goes: [8.9, 9.5] },
        wide: 0.88, narrow: 0.6, margin: 4 * DEG, apart: 2.6, clear: 1.5, comes: 1.3, fades: 0.9, stays: [5, 9], keep: 8.4, gone: 7, beam: 0.75, looks: 0.7,
        pace: 2.9, strolls: 0.75, leads: 0.35, turned: [0, 0.3], ease: 5, near: 6.5, tries: 12
    },
    fog: FOG.far,
    prints: { trail: 14, stops: 0.5, stride: 0.6, wide: 0.1, most: 64, sees: 7 },
    // The fifth lantern: how long it burns, and then how long from one
    // lantern going out to the next.
    dark: { after: 0.9, each: 0.38 },
    // What the flashlight is turned down to for what it is on: all of it at
    // `far` meters and beyond, `least` of it at arm's length.
    dim: { far: 6, curve: 0.85, least: 0.13, rate: 5 }
});

/** The config as the walk has it: at the height of somebody standing, in these
 *  woods and this fog, with the cabin and every voice there is. */
export function walkRules(config, W = WALK) {
    const S = config.sound;
    return {
        ...config,
        seat: { ...config.seat, eyeHeight: W.eye },
        torch: { ...config.torch, ...W.torch },
        // (Its light is out in the room, and it burns on two irons.)
        fire: { ...config.fire, at: CABIN.lamp, hearth: { ...CABIN.hearth, y: 0.14 } },
        home: CABIN.home,
        camp: { ...config.camp, cabin: CABIN },
        night: { ...config.night, fill: { ...config.night.fill, intensity: W.fill }, fog: FOG },
        woods: { ...config.woods, clearing: W.woods.clearing, near: W.woods.near, far: W.woods.far },
        sound: {
            ...S, bed: { ...S.bed, rain: { ...S.bed.rain, ...HEAVY } },
            voices: { ...S.voices, ...VOICES, ...WEATHER_VOICES, ...CABIN_VOICES, ...OWN_STEP, ...THEIR_STEPS },
            cries: createCries(EVERY_CRY)
        }
    };
}

// ---- The place ------------------------------------------------------------------

/**
 * Where the lanterns hang, in the order they are lit: each as near its
 * wanted place (`places`, trip.js) as these woods allow it to be SEEN FROM THE
 * ONE BEFORE IT (the first from inside the cabin, where a visitor begins), with
 * room to stand round it. The last has the cabin's doorway in sight.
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
                    if (last && blocked({ ...spot, y: W.eye }, { x: C.home.x, y: 1.2, z: C.home.z - 0.3 }, woods)) continue;
                    return { ...spot, bearing, range };
                }
            }
            return { ...pointAt(degrees * DEG, out), bearing: degrees * DEG, range: out };
        };
        spots.push(find());
    });
    return spots;
}

/** Move a round body out of whatever solid thing it is in, the cabin's walls
 *  and what is in it as well. */
export function pushOut(at, body, woods, solids) {
    outOf(at, body, solids);
    outOf(at, body, woods.trunks);
    return outOfCabin(at, body, woods.cabin);
}
function outOf(at, body, list) {
    for (const solid of list) {
        const dx = at.x - solid.x;
        const dz = at.z - solid.z;
        const least = solid.radius + body;
        // (Nearly all of them are nowhere near, which is seen at a glance. This
        // is asked of every tree there is, many times a frame.)
        if (dx > least || dx < -least || dz > least || dz < -least) continue;
        const d = Math.hypot(dx, dz);
        if (d >= least) continue;
        const k = d > 1e-6 ? least / d : 0;
        at.x = k ? solid.x + dx * k : solid.x + least;
        at.z = k ? solid.z + dz * k : solid.z;
    }
}

/** A step from one place toward another: round the trunks and along the
 *  walls, and not into them. */
export const moved = (from, dx, dz, body, woods, solids) => pushOut({ x: from.x + dx, z: from.z + dz }, body, woods, solids);

/** How far ahead somebody looks for what is in the way, in meters, and how
 *  finely to either side. How much farther round they would go than turn back
 *  for the other side of it (`loyal`), than go by it closer than they like
 *  (`squeeze`), and than go back the way they came, which is past `back`. */
const LOOKS = Object.freeze({ ahead: 2, every: 0.25, turn: 7.5 * DEG, most: 165 * DEG, loyal: 100 * DEG, squeeze: 60 * DEG, back: 97.5 * DEG, goesBack: 90 * DEG });

/**
 * THE WAY ROUND: which way to go, to get along in the direction `way`, for a
 * body at `from` with a tree in front of it. `{ way, side }`: the nearest clear
 * way there is to the one wanted, and which side of it that is (0 when nothing
 * is in the way, and then `way` is what was asked for).
 *
 * A BODY IS WIDER THAN THE POST THAT IT IS MOVED AS (`body`): it has shoulders,
 * and arms that swing. `girth` is how far from its middle a trunk is to be, the
 * first of them for choice, and then the next, and `body` when there is no
 * other way through. (Steve, 2026-12-27: "the figures seem to run through some
 * of the trees.") Going somewhere that is nearer to a tree than that, they may.
 * `shy` is somebody to be kept clear of in the same way, `{ x, z }`, by each of
 * `room`, wherever it is that they are going. Whoever is nearer than that
 * already goes no nearer.
 *
 * `side` is the side it was going round before, and `off` how far there is to go.
 */
export function wayRound(from, way, { off = Infinity, body, girth = [], woods, solids, side = 0, shy = null, room = [0] }) {
    const ahead = Math.min(LOOKS.ahead, off);
    const wide = [...girth, body];
    const to = off < Infinity ? { x: from.x + Math.sin(way) * off, z: from.z - Math.cos(way) * off } : null;
    const trunks = woods.trunks.filter((one) => Math.hypot(one.x - from.x, one.z - from.z) < one.radius + wide[0] + ahead);
    const rest = { trunks: [], cabin: woods.cabin };
    const levels = Math.max(wide.length, shy ? room.length : 1);
    const isClear = (by, level) => {
        const [sx, sz] = [Math.sin(way + by), -Math.cos(way + by)];
        /** Whether they would go by `one` with `least` between it and them, or
         *  with as much as there is now, or (`end`) will be when they are there. */
        const goesBy = (one, least, atLeast = 0, end = null) => {
            const [dx, dz] = [one.x - from.x, one.z - from.z];
            const along = clamp(dx * sx + dz * sz, 0, ahead);
            const wants = Math.min(least, Math.hypot(dx, dz), end ? Math.hypot(one.x - end.x, one.z - end.z) : Infinity);
            return Math.hypot(dx - sx * along, dz - sz * along) >= Math.max(atLeast, wants - 1e-4);
        };
        const between = wide[Math.min(level, wide.length - 1)];
        if (shy && !goesBy(shy, room[Math.min(level, room.length - 1)])) return false;
        if (!trunks.every((one) => goesBy(one, one.radius + between, one.radius + body - 0.02, to))) return false;
        for (let k = 1; k <= Math.ceil(ahead / LOOKS.every); k++) {
            const far = Math.min(ahead, k * LOOKS.every);
            const at = { x: from.x + sx * far, z: from.z + sz * far };
            const out = pushOut({ ...at }, body, rest, solids);
            if (Math.hypot(out.x - at.x, out.z - at.z) > 0.02) return false;
        }
        return true;
    };
    if (isClear(0, 0)) return { way, side: 0 };
    const turns = [{ by: 0, cost: 0 }];
    for (let by = LOOKS.turn; by <= LOOKS.most; by += LOOKS.turn) for (const hand of [1, -1]) {
        turns.push({ by: by * hand, cost: by + (side !== 0 && hand !== side ? LOOKS.loyal : 0) + (by > LOOKS.back ? LOOKS.goesBack : 0) });
    }
    turns.sort((a, b) => a.cost - b.cost);
    let best = null;
    for (let level = 0; level < levels && !(best && best.cost <= level * LOOKS.squeeze); level++) {
        const found = turns.find(({ by }) => isClear(by, level));
        const cost = found ? found.cost + level * LOOKS.squeeze : Infinity;
        if (found && (!best || cost < best.cost)) best = { by: found.by, cost };
    }
    return best ? { way: way + best.by, side: Math.sign(best.by) } : { way, side };
}

/** Whether there is a way to stand at a place at all: not inside of a tree, or
 *  between two. */
export const isBarred = (at, body, woods, solids) => flat(pushOut({ ...at }, body, woods, solids), at) > 0.02;

// ---- The light out there -------------------------------------------------------------

/** A lit lantern's lamp, as three.js's PointLight takes it: what makes its
 *  light at the edge of its circle exactly the holding level. */
export function lanternIntensity(C, W = WALK) {
    return C.light.hold / distanceAttenuation(W.lantern.circle, C.lamps.cutoff, C.lamps.decay);
}

/** The flashlight's light at a point, from wherever the visitor stands:
 *  light.js's own beam, with the point brought to them, and whatever stands
 *  between. HOW FAR IT IS TURNED DOWN IS NOTHING TO THE RULES. That
 *  is an eye getting used to something near (walk.js `stepTorch`), and while
 *  it was in here a tree beside the visitor put her out of the light at
 *  eleven meters, plainly in the beam, and she kept on walking. BUT THE FOG IS:
 *  there is no light on what is past it (`sees`). */
export function beamOn(point, me, torch, C, woods, W = WALK) {
    if (!torch.on || !(torch.share > 0) || flat(point, me) > W.sees) return 0;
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
    const lamps = walk.lanterns.filter((one) => one.level > 0 && flat(one, figure) < C.lamps.cutoff + 1);
    return pointsOf(figure).some((point) => {
        let light = fireAt(point, W.fuel, C) * throughDoor(point, woods.cabin);
        for (const one of lamps) {
            const off = Math.hypot(point.x - one.x, point.y - W.lantern.high, point.z - one.z);
            light += lanternIntensity(C, W) * one.level * distanceAttenuation(off, C.lamps.cutoff, C.lamps.decay);
        }
        return light + beamOn(point, me, torch, C, woods) >= C.light.hold;
    });
}

/** Whether the flashlight is on a figure, to `share` of the holding level. */
export function isBeamed(walk, figure, share = 1) {
    const { C, woods, me, torch } = walk;
    return pointsOf(figure).some((point) => beamOn(point, me, torch, C, woods) >= C.light.hold * share);
}

/** The ground none of them comes onto, `clear` meters wider than it is: the
 *  cabin and its doorstep, and the circle of every lantern that is lit.
 *  `[{ x, z, radius }]`. */
export function lightsOf(walk, clear) {
    const { W, C: { camp: { cabin: { zone } } } } = walk;
    return [
        { x: zone.x, z: zone.z, radius: zone.radius + clear },
        ...walk.lanterns.filter((one) => one.level > 0).map((one) => ({ x: one.x, z: one.z, radius: W.lantern.circle + clear }))
    ];
}

/** How far to one side of the view a ground point is, in radians. */
export function asideOf(walk, at) {
    return turnBetween(bearingOf(at.x - walk.me.x, at.z - walk.me.z), walk.me.yaw);
}
