// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * watchers.js - how a figure behaves (PRD 5.2 and 6.3, PLANNING 6). Pure:
 * no THREE, no DOM. A figure is a small record, and this file is the whole
 * of what it may do.
 *
 * IT CANNOT MOVE IN LIGHT, AND THAT IS ONE CHECK MADE TWICE. Each moment a
 * figure is asked how much light is on it, by the same rule that draws the
 * picture (light.js, handed in as `lightOn`). Held, it does nothing at all:
 * not a step, not a change of pose. Not held, it waits out its nerve and
 * then its step timer, and tries a step. THE STEP IS ONLY TAKEN IF THE
 * FOOTING IT WOULD LAND ON IS NOT HELD EITHER. A figure never steps into
 * light. That second check is the whole ratchet (PRD 5.2): the fire's
 * circle stops them because it is light, a fire burning down lets them
 * follow its edge in, and a fire fed holds them where they now stand.
 *
 * THE NERVE is what makes a moving light worth more than a parked one. A
 * figure caught by the light, however briefly, must wait a moment in the
 * dark before it dares step again. A quick pass of the beam costs every
 * figure it crosses that wait.
 *
 * THE MANNERS (PRD 6.3) are promises to the visitor and are tests
 * (tests/nightmare-watchers): no movement of any kind while held, every
 * change of place is one step with its sound, no step is longer than a
 * step, nobody begins near or in the light, and inside five meters the
 * nearest of them is heard to breathe. Nobody is caught without warning.
 *
 * THE END IS ALWAYS READABLE (PRD 5.2). Inside three meters only one of
 * them comes on at a time: the nearest that is not held. The others wait
 * where they stand until it is caught by the light, and then the next
 * nearest may come. So a visitor at the end is losing to one figure they
 * can name, and never to a crowd.
 *
 * THE CATCH IS A STEP LIKE ANY OTHER: one that lands within reach of the
 * seat. It is taken in the dark, onto dark ground, as every step is, and
 * it makes its sound. Nothing here knows that the night ends with it.
 *
 * AND THEN STEVE PLAYED WHOLE NIGHTS OF THAT (2026-12-13): "It's a little
 * repetitive. There just isn't much for the user to do." All of the above
 * lets a visitor make one of them WAIT, and nothing else. No light ever
 * won a meter back, every one of them asked for the same answer, and so
 * the only plan a night had was its wood. Three things here answer that,
 * and none of them bends the rule at the top of this file:
 *
 *   STARING ONE DOWN (`watch.stare`). A figure has a WILL. The flashlight
 *   kept on it wears the will away, faster the more light there is on it,
 *   and out of the flashlight it comes back. With none left it has given
 *   up: it still cannot move while it is lit, and the moment it can it
 *   turns and walks back to the trees, a step at a time, each with its
 *   sound, never into light. Past the trees it is gone, and after a rest
 *   it comes again from somewhere else. ONLY THE FLASHLIGHT wears a will.
 *   The fire holds them at its edge all night long, and would otherwise
 *   win the night alone.
 *
 *   KINDS (`watch.kinds`). A SMALL one is half the height and twice as
 *   quick, and gives up to one steady look. THE TALLEST (`giant`,
 *   2026-12-19) is a third taller again, slow and heavy, and takes a longer
 *   look than any of them. A CALLER never comes in: it
 *   stands off and knocks, and each knock takes the wait away from every
 *   other one in the dark and sets it stepping. Light on a caller
 *   silences it, since a knock is a movement.
 *
 *   DRIVEN BACK (`driveBack`, TASKS N5). A flare does in one moment what
 *   staring does slowly, to every one of them that is coming: as it dies
 *   they have all given up, and each goes the moment it is in the dark.
 *   One the flashlight or the fire still has stays where it is until it is
 *   let go, because it is lit, and goes then.
 *
 * NOBODY STANDS OUT THERE BEFORE ITS TIME. For a week the first few of them
 * stood among the trees from dusk, as posts, in plain sight and doing
 * nothing until each one's hour. Steve, 2026-12-19: they were "visible -
 * but non-interactable (shining the flashlight at them doesn't do
 * anything)". A night teaches one thing about them, that light stops them,
 * and a figure the light does nothing to unteaches it. So one of them is
 * in the woods only from the moment it is coming.
 *
 * NOBODY COMES FROM BEHIND THE TENT, AND NOBODY IS STOPPED BY THE CAMP
 * (Steve, 2026-12-19: "figures/monsters that walk from the other side of
 * the tent usually get blocked by the tent"). Two faults, and he had met
 * both. The first of every night was sent from straight behind the seat,
 * which is where the tent is, so the first thing a visitor was told to
 * find was a thing the cloth hid and the beam could not reach. And one
 * that walked up to the tent's back wall had no step: every veer it knew
 * landed it nearer the seat, and so in the tent. It stood there, unseen,
 * for the rest of the night. Now no arrival is on a line the tent is in
 * the way of (`arrivalFor`, woods.js `behindTent`), and one with no step
 * toward the seat because of a thing that never moves (the tent, the
 * fire, the woodpile, the pack, a trunk) goes round it, a step at a time,
 * by the shorter way (`footingRound`). One of THEM in its way it still
 * waits for.
 *
 * THE WOODS ARE NEVER EMPTY FOR LONG (`watch.lull`, Steve, 2026-12-20: "too
 * much of a lull between the first figure and the next group. By 11:00pm on
 * the game clock I had only seen one figure."). The first of a night was
 * stared down in a few seconds, went back to the trees to rest, and the
 * next was not due for most of a minute: measured, thirty to forty seconds
 * with nobody coming inside twenty-four meters, on every level. Now, with
 * NOBODY COMING, whoever is due soonest (one resting after being sent back,
 * or the next of the night's arrivals) comes within `lull.seconds`, and
 * begins as near as the first of the night does, where it is heard and can
 * be found. Nobody is added, and the level's own hours (`arrivals`) are as
 * they were: a visitor who never sends one back meets each of them at its
 * hour. It only cuts short a wait that nobody was watching, which brings
 * the early part of a night on sooner for a visitor who is good with the
 * light. A FLARE'S QUIET IS LEFT ALONE (`now.lull` is false for a while
 * after one): that quiet was paid for.
 *
 * AND THEN STEVE PLAYED WHOLE NIGHTS OF THAT TOO (2026-12-20): "it is just
 * not scary", "the same thing from start to finish". Every one of them came
 * on at a walk and was only ever found standing still, far off. So, from
 * that day (config `scare`), and none of it bending the rule at the top:
 *
 *   A RUN. One of them can be set RUNNING (`run`): the same steps, taken
 *   one close on another. Each is still one step, in the dark, onto dark
 *   ground, with its sound, and light stops it in the middle of a stride,
 *   which is how it is then found. Three things set one running: a
 *   flashlight that fails with the beam on it, every light going out
 *   (night.js has both), and being LEFT IN THE DARK TOO LONG, which is
 *   here (`scare.rush`): one inside eleven meters that no light has
 *   touched for five seconds, with dark ground ahead of it, gathers itself
 *   (that is heard) and comes at a run. A run stops short of the seat
 *   (`rush.stop`), bent over it, and from there it comes on at a walk like
 *   any other.
 *
 *   FOUND CLOSE (`found`). The flashlight landing on one inside a few
 *   meters is an event of its own, which is the loudest sound there is.
 *
 *   BROKEN IN THE FIRELIGHT, IT GOES TO PIECES (`burst`). One that gave up
 *   had to walk away, and one the fire also held could not: it stood in
 *   the camp, done with, and the light did nothing to it. Steve had ruled
 *   that out a week before ("visible - but non-interactable"). Now one
 *   that has given up, with the flashlight on it and held by other light
 *   as well, splits where it stands and is gone. It does not move.
 *
 *   A GRAB (`grabbed`). The step that lands within reach is the same step
 *   it always was. What it is CALLED is the night's to say (`now.grab`):
 *   the first of them is thrown off, and the night goes on (night.js).
 *
 * AND TWO THINGS THAT ARE ONLY SEEN (TASKS N8). One whose step lands it
 * behind a trunk LOOKS ROUND IT (`leanFor`), and the light on it is asked
 * about where it leans, so a head put out into the beam is a step it does
 * not take. And its EYES catch what light there is while that is too
 * little to hold it (`shine`, light.js figureShineWith): never one's that
 * has turned its back.
 *
 * AND HOW IT IS FOUND (2026-12-23, evening). Steve, with the crouch in:
 * "the figures still aren't scary enough". Every one of them was found the
 * same way at any distance: composed, on both feet, facing the seat. So,
 * and none of it bending the rule at the top (each is a pose or a place
 * taken in the dark, by a step, and held while there is light on it):
 *
 *   ITS ATTENTION ARRIVES (`watch.poses`, the bands marked `far`). Far off
 *   it has its back to the seat. Nearer, its head has come round over its
 *   shoulder. Nearer than that it faces the seat, and from then on it does
 *   (`noticed`): one that has looked does not look away.
 *
 *   IT IS CAUGHT IN THE ACT. Once it faces the seat it is found in the
 *   middle of a step, and then half way down to the ground, one way round
 *   and then the other (the nearer bands, `every` step).
 *
 *   IT POINTS (`watch.point`, `pointFor`). One that is being looked at,
 *   while another is coming up free behind whoever is looking, is found
 *   with an arm out: to the side that other is round on. It is true, every
 *   time. There is one behind you.
 *
 *   IT COMES ON ALL FOURS (`watch.crawl`, `crawlFor`). One in a few is a
 *   crawler this time out, and across the middle of the camp it is down on
 *   its hands, where there is room for it, until it rises into the crouch.
 *
 *   IT IS UP A TREE (`watch.climb`, `perchFor`). One in a few is a climber
 *   this time out, and does not arrive on the ground: it is found on the
 *   near side of a trunk at the tree line, two meters up, with its face
 *   turned down to the seat (`up`). It stays a while and then comes down
 *   by its next step, like any other step.
 *
 * WHICH OF THEM CRAWLS OR CLIMBS IS BY WHO IT IS AND HOW MANY TIMES IT HAS
 * COME, and is not drawn from the night's random source: a night with these
 * in it draws exactly what a night without them does.
 */

import { standable, bearingOf, blocked, behindTent, turnBetween } from './woods.min.js';
import { figurePoints } from './light.min.js';
import { seesIn } from './carving.min.js';

/** A figure, not yet in the woods. It arrives at `at` seconds. `kind` is
 *  one of the config's `watch.kinds`. */
export function createWatcher(id, at, seed, kind = 'tall') {
    return {
        id, seed, at, kind,
        // Of the carved figure, and of where its light is measured. The
        // night sets it from the kind.
        size: 1,
        // 'waiting' (not in the woods), 'coming', and 'going' (it has
        // given up).
        state: 'waiting',
        x: 0, z: 0,
        pose: 'stand', leg: null,
        held: false,
        // Seconds it must still wait in the dark, and until its next step.
        nerve: 0,
        timer: 0,
        steps: 0,
        // When it next breathes, on the night's clock.
        breathAt: 0,
        // What is left of its will, 1 to 0, whether the flashlight is
        // wearing it down this moment, and whether it has turned to go.
        will: 1,
        stared: false,
        // The flashlight is on it and it is too far off to be worn down.
        far: false,
        turned: false,
        // Whether it was a flare that sent it.
        driven: false,
        // How many times it has gone back and come again, and when a
        // caller next knocks.
        returns: 0,
        knockAt: 0,
        // Which side it goes round things on its way out, -1 or 1, once
        // it has had to choose.
        lean: 0,
        // How brightly its eyes catch the light, 0 to 1.
        shine: 0,
        // RUNNING (config `scare`): the steps of a run still to take, the
        // seconds between two of them, and how near the seat it ends.
        run: 0,
        runPace: 0,
        runStop: 0,
        // Whether it is one that runs when it is left alone, whether it
        // has, this time out, and how long no light has held it.
        runner: false,
        rushed: false,
        unlit: 0,
        // Whether the flashlight is on it, for how long it has been, and
        // when it may next be "found".
        beamed: false,
        beamedFor: 0,
        foundAt: 0,
        // Whether the flashlight is on it and near enough to burn it, so a
        // press would (`stepWatchers`).
        reached: false,
        // ONE BROUGHT ON BY AN HOUR OF THE NIGHT (night.js, a pack, a pair):
        // it comes once, and when it has gone it is `done` and does not
        // come again.
        guest: false,
        done: false,
        // HOW IT IS FOUND (2026-12-23). Which of the carvings it is
        // (carving.js MAKES: the night says). How far up a trunk it is,
        // in meters, or nothing for one on the ground. Whether it has
        // faced the seat this time out. Whether this time it is one that
        // crawls, or climbs, and how many steps it has been found pointing.
        make: 'whole',
        up: 0,
        noticed: false,
        crawler: false,
        climber: false,
        pointed: 0
    };
}

/** A figure's kind, as the config has it, and the tall one's for anything
 *  it does not know. */
export function kindOf(figure, W) {
    return (W.kinds && W.kinds[figure.kind]) || (W.kinds && W.kinds.tall) || { size: 1, pace: 1, will: 1, nerve: 1 };
}

/** How far a figure is from the seat, in meters. */
export function rangeOf(figure) {
    return Math.hypot(figure.x, figure.z);
}

/** Whether a ground spot is taken up by the place itself: a trunk, the
 *  tent, a thing in the camp, or the fire. None of these ever moves. */
export function inThePlace(x, z, C, woods) {
    const W = C.watch;
    return !standable(x, z, woods, W.margin) || Math.hypot(x - C.fire.at.x, z - C.fire.at.z) < W.firePit;
}

/** Whether a ground spot is free to stand on for `figure`: clear of the
 *  trunks and the tent, the fire, and every other figure in the woods. */
export function clearAt(x, z, figure, others, C, woods) {
    const W = C.watch;
    if (inThePlace(x, z, C, woods)) return false;
    for (const other of others) {
        if (other === figure || other.state === 'waiting') continue;
        if (Math.hypot(x - other.x, z - other.z) < W.apart) return false;
    }
    return true;
}

/** One step toward the seat from `from`, eased round whatever is in the
 *  way by trying each veer in turn: the first that lands nearer the seat
 *  on ground `free(x, z)` allows, or null. */
function stepIn(from, W, free) {
    const range = Math.hypot(from.x, from.z);
    if (range <= 0) return null;
    const ux = -from.x / range;
    const uz = -from.z / range;
    for (const veer of W.veer) {
        const c = Math.cos(veer);
        const s = Math.sin(veer);
        const x = from.x + (ux * c - uz * s) * W.step;
        const z = from.z + (ux * s + uz * c) * W.step;
        // Sideways is for getting round something, never for backing off.
        if (Math.hypot(x, z) >= range) continue;
        if (free(x, z)) return { x, z };
    }
    return null;
}

/** One step straight to the side from `from`, `way` 1 or -1: square to the
 *  line to the seat, so it is along the back of whatever faces the seat. */
function stepAside(from, W, way) {
    const range = Math.hypot(from.x, from.z) || 1;
    return { x: from.x - (from.z / range) * W.step * way, z: from.z + (from.x / range) * W.step * way };
}

/**
 * Where a figure's next step would land: one step toward the seat, eased
 * round whatever is in the way by trying each veer in turn, and failing
 * that a step round a thing in the camp (`footingRound`). `{ x, z }`, or
 * null if it is boxed in, or if the step would bring it inside `stopAt`
 * meters.
 */
export function footingFor(figure, others, C, woods, stopAt) {
    const W = C.watch;
    const range = rangeOf(figure);
    if (range <= 0) return null;
    // AT THE LINE IT STANDS. A step straight in would cross it, so there is
    // no step: sideways is for getting round a thing, and a figure that
    // sidled along the line would be circling the seat.
    if (range - W.step < stopAt) return null;
    return stepIn(figure, W, (x, z) => clearAt(x, z, figure, others, C, woods)) || footingRound(figure, others, C, woods);
}

/**
 * ROUND A THING IN THE CAMP. Where a figure goes that has no step toward
 * the seat because the place itself is in its way: one step straight to
 * the side, `{ x, z }`, toward whichever side it is past the thing in the
 * fewest steps (it looks `watch.round` of them ahead).
 *
 * IT NEEDS NO MEMORY OF THE SIDE IT TOOK, and has none. A step taken to
 * one side leaves that side a step shorter and the other a step longer, so
 * it goes along a wall and never steps to and fro behind it. (It was given
 * a memory at first. No test could tell it from none, 2026-12-19, because
 * it never changed a step, and so it was taken out.)
 *
 * A SIDE LEADS ROUND ONLY IF IT LEADS NEARER: from there, walking in must
 * bring it a whole step closer to the seat than it stands now. A thing
 * with no way past it (a wall right round the seat, which the camp has
 * none of) is not circled. It stands.
 *
 * NULL IF IT IS NOT THE PLACE THAT STOPS IT. One of them standing in its
 * way is waited for, as it always was: they do not walk round each other
 * to queue at the seat. Null too if neither side leads round, or if
 * another of them stands where this step would land.
 */
export function footingRound(figure, others, C, woods) {
    const W = C.watch;
    const open = (x, z) => !inThePlace(x, z, C, woods);
    if (stepIn(figure, W, open)) return null;
    const nearer = rangeOf(figure) - W.step;
    // Whether walking in from there brings it a step nearer than it is.
    const leadsIn = (from) => {
        let at = from;
        for (let i = 0; i < W.round; i++) {
            at = stepIn(at, W, open);
            if (!at) return false;
            if (Math.hypot(at.x, at.z) < nearer) return true;
        }
        return false;
    };
    // How many steps to that side before it is past the thing.
    const stepsRound = (way) => {
        let at = figure;
        for (let k = 1; k <= W.round; k++) {
            at = stepAside(at, W, way);
            if (!open(at.x, at.z)) return Infinity;
            if (leadsIn(at)) return k;
        }
        return Infinity;
    };
    const one = stepsRound(1);
    const other = stepsRound(-1);
    let way = 0;
    if (one < other) way = 1;
    else if (other < one) way = -1;
    // As near by either side: each of them has its own.
    else if (one < Infinity) way = figure.seed % 2 ? 1 : -1;
    if (!way) return null;
    const at = stepAside(figure, W, way);
    return clearAt(at.x, at.z, figure, others, C, woods) ? at : null;
}

/**
 * Where a figure that has given up next steps: one step AWAY from the
 * seat, eased round whatever is in the way, and never nearer than it
 * stands. `{ x, z, lean }`, or null if it is boxed in.
 *
 * IT CAN GO ROUND MORE THAN ONE COMING IN CAN. After the veers
 * (`stare.veer`) comes a step straight along the circle it stands on, no
 * nearer and no farther: one that gave up with the tent at its back would
 * otherwise stand there all night with nowhere to go. AND IT KEEPS TO THE
 * SIDE IT CHOSE (`figure.lean`, and `lean` here is the side this step
 * took), so it goes along a wall until it is past it and does not step to
 * and fro in front of it.
 */
export function footingAway(figure, others, C, woods) {
    const W = C.watch;
    const range = rangeOf(figure);
    if (range <= 0) return null;
    const ux = figure.x / range;
    const uz = figure.z / range;
    const side = figure.lean || 1;
    const turn = W.step / range;
    const spot = (veer) => {
        const c = Math.cos(veer);
        const s = Math.sin(veer);
        return { x: figure.x + (ux * c - uz * s) * W.step, z: figure.z + (ux * s + uz * c) * W.step };
    };
    const free = (at) => clearAt(at.x, at.z, figure, others, C, woods);
    // Straight out, if it can.
    const out = spot(0);
    if (free(out)) return { ...out, lean: figure.lean || 0 };
    // Round it: the whole of its own side first, and only then the other.
    for (const way of [side, -side]) {
        for (const veer of W.stare.veer) {
            const at = spot(veer * way);
            if (Math.hypot(at.x, at.z) > range && free(at)) return { ...at, lean: way };
        }
        // Along the circle, a step's length of it.
        const c = Math.cos(turn * way);
        const s = Math.sin(turn * way);
        const at = { x: (ux * c - uz * s) * range, z: (ux * s + uz * c) * range };
        if (free(at)) return { ...at, lean: way };
    }
    return null;
}

/**
 * How much room a bearing has from the figures already in the woods
 * (`here`): the turn to the nearest of them, a half turn at most, counted
 * for more the farther round toward the rear it is. Straight behind the
 * seat counts `rearBias` more than its room, dead ahead not at all.
 */
export function roomAt(bearing, here, W) {
    let room = Math.PI;
    for (const other of here) room = Math.min(room, turnBetween(bearing, bearingOf(other.x, other.z)));
    return room * (1 + W.rearBias * (1 - Math.cos(bearing)) / 2);
}

/**
 * Where a figure begins: far out, on ground it can stand on, and in the
 * dark. THE FIRST OF THEM COMES IN JUST OUTSIDE THE PICTURE (`beside`, from
 * 2026-12-20's evening: to one side of where the visitor is looking, a
 * short turn away. Until then, and still with no view to go by, from
 * behind, within `rear` of it), AND FROM NEARER, so that turning finds a
 * figure and not a shape among the trunks (`first`). EACH ONE AFTER TAKES THE
 * WIDEST GAP round the circle, counted toward the rear (`roomAt`), so they
 * close in from all sides and never queue up on one. `lightOn(spot)` is
 * the light on a figure standing at `{ x, z }`, and `dark(level)` whether
 * that leaves it free. Null if no such place is found this time (the beam
 * is on the only good one, say), and it is asked again.
 *
 * ONE THAT HAS BEEN SENT BACK AND COMES AGAIN is never "the first": it
 * takes the widest gap like any other, and the full distance too unless
 * the woods are empty. ANY OF THEM THAT COMES WITH NOBODY ELSE COMING
 * BEGINS AS NEAR AS THE FIRST DOES (`watch.first`, 2026-12-20): thirty
 * meters out it is ten steps from being heard, and that was ten more
 * seconds of nothing. A CALLER stands nearer than the rest begin
 * (`caller.from`), since it is not coming any closer and has to be found.
 *
 * NONE OF THEM BEGINS BEHIND THE TENT (2026-12-19): no place is taken on a
 * line from the seat that the tent is in the way of, or within
 * `tentClear` of one.
 */
export function arrivalFor(figure, others, C, woods, rng, lightOn, dark, near = null, yaw = null, toward = null) {
    const W = C.watch;
    const here = others.filter((other) => other !== figure && other.state !== 'waiting');
    const caller = figure.kind === 'caller';
    const first = !here.length && !figure.returns && !caller && !toward;
    // Whether it comes into woods with nobody coming: the first of a night
    // always does, and so does one that the lull has brought on.
    const alone = !caller && !others.some((other) => other !== figure && other.state === 'coming');
    // THE FIRST OF A NIGHT IS JUST OUTSIDE THE PICTURE (2026-12-20), to one
    // side of where the visitor is looking or the other: a short turn finds
    // it. Without a view to go by (`yaw`) it comes from behind the seat.
    const beside = first && typeof yaw === 'number' && W.beside ? W.beside : null;
    const side = beside && rng() < 0.5 ? -1 : 1;
    const tries = [];
    for (let i = 0; i < W.tries; i++) {
        let bearing;
        if (toward) bearing = toward.bearing + (rng() * 2 - 1) * toward.spread;
        else if (beside) bearing = yaw + (i % 2 ? -side : side) * (beside[0] + rng() * (beside[1] - beside[0]));
        else bearing = first ? Math.PI + (rng() * 2 - 1) * W.rear : (rng() * 2 - 1) * Math.PI;
        // One that comes alone begins nearer than the rest (see the config),
        // and one brought on for a piece of the night begins where that
        // says (`near`, night.js).
        const band = near || (caller ? W.caller.from : (alone ? W.first : W.from));
        const range = band[0] + rng() * (band[1] - band[0]);
        // One put on a bearing takes the first place there that will do.
        tries.push({ bearing, range, room: here.length && !toward ? roomAt(bearing, here, W) : 0 });
    }
    // The most room first. (With nobody out there every place is as good.)
    tries.sort((a, b) => b.room - a.room);
    for (const one of tries) {
        if (woods && behindTent(one.bearing, woods.tent, W.tentClear || 0)) continue;
        const x = Math.sin(one.bearing) * one.range;
        const z = -Math.cos(one.bearing) * one.range;
        if (!clearAt(x, z, figure, others, C, woods)) continue;
        if (!dark(lightOn({ x, z, size: figure.size }))) continue;
        // A CALLER CAN ALWAYS BE FOUND: nothing stands between it and the
        // seat, or a visitor could look straight at the knocking and never
        // have the light on it.
        if (caller && !inSight({ x, z, size: figure.size }, C, woods)) continue;
        return { x, z };
    }
    return null;
}

/** Whether the seat can see one standing at `spot`: its head and both its
 *  shoulders, past every trunk. */
export function inSight(spot, C, woods) {
    const eye = { x: 0, y: C.seat.eyeHeight, z: 0 };
    return figurePoints(spot, C).slice(0, 3).every((point) => !blocked(eye, point, woods));
}

/**
 * Whether `figure` may be the one that comes on inside the lead's ground:
 * no other figure there is nearer the seat and free to move. (Two the same
 * distance off: the earlier arrival.) `free(other)` says whether a figure
 * is free this moment. It is asked of the light itself and not of the
 * figure's `held` mark, which for a figure later in the list is still last
 * moment's.
 */
export function mayLead(figure, figures, W, free = (other) => !other.held) {
    const mine = rangeOf(figure);
    for (const other of figures) {
        // One that has given up is on its way out, and is in nobody's way.
        if (other === figure || other.state !== 'coming') continue;
        const theirs = rangeOf(other);
        if (theirs >= W.lead) continue;
        if (theirs > mine || (theirs === mine && other.id > figure.id)) continue;
        if (free(other)) return false;
    }
    return true;
}

/**
 * How a figure standing at `spot` would look round a trunk: 'lean' (to its
 * own left) or 'leanRight', or null with no trunk there to look round. The
 * nearest one counts that is between it and the seat, within `lean.near`
 * meters, and in the way of it or nearly (`lean.beside`). It leans to the
 * side where there is less trunk. Nobody hides where a trunk gives no
 * cover (`torch.cover`).
 */
export function leanFor(spot, C, woods) {
    const L = C.watch.lean;
    if (!L || !C.torch.cover || !woods) return null;
    const range = Math.hypot(spot.x, spot.z);
    if (range <= 0) return null;
    // Toward the seat, and toward its own left.
    const ux = -spot.x / range;
    const uz = -spot.z / range;
    let nearest = L.near;
    let pose = null;
    for (const trunk of woods.trunks) {
        const dx = trunk.x - spot.x;
        const dz = trunk.z - spot.z;
        const ahead = dx * ux + dz * uz;
        if (ahead <= 0 || ahead >= nearest) continue;
        const left = dx * uz - dz * ux;
        if (Math.abs(left) > trunk.radius + L.beside) continue;
        nearest = ahead;
        pose = left > 0 ? 'leanRight' : 'lean';
    }
    return pose;
}

/**
 * The band of the config's `poses` one `range` meters off is in: the first
 * it is `within`, nearest first. ONE THAT HAS FACED THE SEAT (`noticed`) is
 * never in a band where they have not (`far`): it has the farthest of the
 * others, however far off it stands.
 */
export function bandAt(range, W, noticed = false) {
    const near = noticed ? W.poses.filter((band) => !band.far) : W.poses;
    const bands = near.length ? near : W.poses;
    return bands.find((band) => range < band.within) || bands[bands.length - 1];
}

/** The poses one `range` meters off takes in turn. */
export function posesAt(range, W, noticed = false) {
    return bandAt(range, W, noticed).of;
}

/** Whether a pose is one of those taken by one that has not yet faced the
 *  seat (a `far` band's). */
export function farIn(pose, W) {
    return W.poses.some((band) => band.far && band.of.includes(pose));
}

/**
 * How a figure holds itself after its `steps`th step, `range` meters off.
 * THE NEARER IT HAS COME, THE WORSE IT IS TO FIND (`poses`): far off its
 * back is turned, nearer its head has come round, nearer still it is in the
 * middle of a step toward the seat, and by the fire's edge it is half way
 * down to the ground. So a visitor who looks away from one and back does
 * not find the same thing a step closer. A band says how many steps one of
 * its poses lasts (`every`, or `poseEvery`), and ONE THAT HAS COME INTO A
 * BAND takes a pose of that band at once.
 */
export function poseAfter(figure, range, W) {
    // CLOSE, IT IS DOWN AT THE VISITOR'S HEIGHT (`reachAs`, 2026-12-23),
    // one way round and then the other as it steps.
    // (A kind with a way of its own uses that: a small one is not so far
    // down, or its face would be under the beam.)
    if (range < W.reachWithin) {
        const kind = W.kinds && W.kinds[figure.kind];
        const ways = (kind && kind.reachAs) || W.reachAs;
        return ways && ways.length ? ways[figure.steps % ways.length] : 'reach';
    }
    const band = bandAt(range, W, figure.noticed);
    const every = band.every || W.poseEvery;
    // (One that has come out from its trunk, or into this band from
    // another, is not in a pose of this band, and takes one.)
    if (band.of.includes(figure.pose) && figure.steps % every !== 0) return figure.pose;
    return band.of[Math.floor(figure.steps / every) % band.of.length];
}

/**
 * How a figure holds itself where the pose of its band would put its head
 * into light it is not standing in (the band's `else`, one way round and
 * then the other), or null for a band that has none.
 */
export function uprightAfter(figure, range, W) {
    const band = bandAt(range, W, figure.noticed);
    return band.else && band.else.length ? band.else[figure.steps % band.else.length] : null;
}

/** The turn from one bearing to another, the short way round: -pi to pi,
 *  and more than nothing for one that is clockwise of the first. */
function turnTo(from, to) {
    return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

/**
 * WHETHER ONE STEPPING TO `at` IS FOUND POINTING, and with which arm
 * (carving.js `point`, `pointRight`), or null. It points when another of
 * them is coming, free, inside `point.within` meters of the seat, and more
 * than `point.turn` round the seat from it: BEHIND WHOEVER IS LOOKING AT
 * THIS ONE. The arm is the one on the side that other is round on, so it
 * is out to the right of a visitor who would find the other by turning
 * right. Only in its band of distances, and for `point.steps` steps each
 * time it comes: after that it has said so.
 */
export function pointFor(figure, at, figures, W) {
    const P = W.point;
    if (!P || figure.pointed >= P.steps) return null;
    const range = Math.hypot(at.x, at.z);
    if (range < P.band[0] || range >= P.band[1]) return null;
    const mine = bearingOf(at.x, at.z);
    let turn = 0;
    let least = Infinity;
    for (const other of figures) {
        if (other === figure || other.state !== 'coming' || other.held || other.kind === 'caller') continue;
        const theirs = rangeOf(other);
        if (theirs > P.within || theirs >= least) continue;
        const round = turnTo(mine, bearingOf(other.x, other.z));
        if (Math.abs(round) < P.turn) continue;
        least = theirs;
        turn = round;
    }
    if (least === Infinity) return null;
    return turn > 0 ? 'point' : 'pointRight';
}

/**
 * WHETHER ONE STEPPING TO `at` COMES DOWN ON ALL FOURS THERE, and which way
 * round (`crawl.as`, turn about as it steps), or null. Only one that is a
 * crawler this time out, only in the band of distances it crawls in, and
 * ONLY WITH ROOM: on its hands it is half as long again as it is wide
 * standing, so the ground ahead of it and to either side (`crawl.room`,
 * each `[ahead, beside]` in meters at size one) must be clear of the place.
 */
export function crawlFor(figure, at, C, woods) {
    const R = C.watch.crawl;
    if (!R || !figure.crawler) return null;
    const range = Math.hypot(at.x, at.z);
    if (range < R.band[0] || range >= R.band[1]) return null;
    const ux = -at.x / range;
    const uz = -at.z / range;
    const k = figure.size > 0 ? figure.size : 1;
    for (const [ahead, beside] of R.room) {
        for (const way of beside ? [1, -1] : [1]) {
            const x = at.x + (ux * ahead - uz * beside * way) * k;
            const z = at.z + (uz * ahead + ux * beside * way) * k;
            if (inThePlace(x, z, C, woods)) return null;
        }
    }
    return R.as[figure.steps % R.as.length];
}

/**
 * WHERE ONE ARRIVING AT `spot` WOULD GO UP A TREE: `{ x, z, up }`, the
 * ground under it and how high its feet are, or null. It is the trunk
 * nearest the spot, within `climb.near` of it, and the figure is on the
 * side of it that faces the seat, `climb.off` of its own size out from the
 * bark, so the whole of it is in front of the trunk and none of it behind.
 * Only where the seat can see it there, where no light has it, clear of
 * every other one, and never on a line the tent is in the way of.
 * `lightOn` and `dark` are the night's (`stepWatchers`).
 */
export function perchFor(spot, figure, figures, C, woods, lightOn, dark) {
    const W = C.watch;
    const B = W.climb;
    if (!B || !woods || !lightOn || !dark) return null;
    let best = null;
    let least = B.near;
    for (const trunk of woods.trunks) {
        const from = Math.hypot(trunk.x - spot.x, trunk.z - spot.z);
        if (from >= least) continue;
        const far = Math.hypot(trunk.x, trunk.z);
        const range = far - trunk.radius - B.off * figure.size;
        if (!(far > 0) || range < B.band[0] || range >= B.band[1]) continue;
        const at = { x: trunk.x * range / far, z: trunk.z * range / far };
        if (figures.some((other) => other !== figure && other.state !== 'waiting' && Math.hypot(at.x - other.x, at.z - other.z) < W.apart)) continue;
        if (behindTent(bearingOf(at.x, at.z), woods.tent, W.tentClear || 0)) continue;
        const there = { ...at, up: B.up, size: figure.size, pose: B.pose };
        if (!inSight(there, C, woods) || !dark(lightOn(there))) continue;
        least = from;
        best = { ...at, up: B.up };
    }
    return best;
}

/**
 * A figure begins, from where it has just been put. With the woods and the
 * others to go by (the ordinary way in), one that climbs this time is put
 * up its tree before anything is said of it.
 */
function arrive(figure, now, K, C, events, woods = null, figures = null) {
    const W = C.watch;
    figure.state = 'coming';
    figure.timer = now.stepEvery * K.pace;
    figure.will = 1;
    figure.stared = false;
    figure.turned = false;
    figure.run = 0;
    figure.rushed = false;
    figure.unlit = 0;
    figure.beamed = false;
    figure.beamedFor = 0;
    // Whether this is one that runs, this time out. Drawn only on a night
    // that has running in it, so a night without draws nothing more.
    figure.runner = now.runners > 0 && K.runs !== false && figure.kind !== 'caller' && now.rng() < now.runners;
    // WHETHER IT CRAWLS, OR CLIMBS, THIS TIME OUT: by who it is and how
    // many times it has come, so nothing is drawn for it.
    const turn = figure.id + figure.returns;
    const is = (T) => Boolean(T) && (!T.kinds || T.kinds.includes(figure.kind)) && !(T.never && T.never.includes(figure.make))
        && turn % T.every === T.at;
    figure.crawler = Boolean(now.crawl) && is(W.crawl);
    figure.climber = Boolean(now.climb) && is(W.climb);
    figure.up = 0;
    figure.pointed = 0;
    figure.noticed = false;
    const lit = (spot) => Boolean(now.lightOn && now.dark) && !now.dark(now.lightOn({ ...spot, size: figure.size }));
    if (figure.kind === 'caller') {
        figure.pose = W.caller.pose;
        figure.knockAt = now.time + W.caller.first;
        figure.noticed = true;
    } else {
        const perch = figure.climber && woods && figures ? perchFor(figure, figure, figures, C, woods, now.lightOn, now.dark) : null;
        if (perch) {
            // UP A TREE. It stays there longer than a step takes, and it
            // is looking at the seat.
            figure.x = perch.x;
            figure.z = perch.z;
            figure.up = perch.up;
            figure.pose = W.climb.pose;
            figure.timer = Math.max(figure.timer, W.climb.stay);
        } else {
            // As far off as it is, it is found as one that far off is. Never
            // in a pose that would put any of it into light.
            const pose = poseAfter(figure, rangeOf(figure), W);
            figure.pose = lit({ x: figure.x, z: figure.z, pose }) ? 'stand' : pose;
        }
        figure.noticed = !farIn(figure.pose, W);
    }
    events.push({ type: 'arrived', id: figure.id, kind: figure.kind, at: [figure.x, figure.up, figure.z], ...(figure.up ? { up: figure.up } : {}) });
}

/**
 * One that has given up, free to move this moment: it turns, and then it
 * walks back to the trees. EVERY PART OF THAT IS DONE IN THE DARK, as
 * everything a figure does is: it turned only once the light let it, each
 * step away is onto dark ground, and it makes its sound.
 */
function goBack(figure, figures, now, dt, C, woods, events) {
    const W = C.watch;
    const S = W.stare;
    if (!figure.turned) {
        figure.turned = true;
        figure.pose = 'stand';
        // (One that was up a tree is down from it.)
        figure.up = 0;
        figure.timer = S.away;
        events.push({ type: 'turned', id: figure.id, kind: figure.kind, driven: figure.driven, at: [figure.x, 0.05, figure.z] });
        return;
    }
    figure.timer -= dt;
    if (figure.timer > 0) return;
    const footing = footingAway(figure, figures, C, woods);
    if (!footing || !now.dark(now.lightOn({ ...footing, size: figure.size }))) {
        figure.timer = W.retry;
        return;
    }
    figure.x = footing.x;
    figure.z = footing.z;
    figure.lean = footing.lean;
    figure.steps += 1;
    figure.leg = figure.leg === 'left' ? 'right' : 'left';
    figure.timer = S.away;
    events.push({ type: 'step', id: figure.id, kind: figure.kind, away: true, at: [figure.x, 0.05, figure.z] });
    if (rangeOf(figure) < S.back) return;
    // GONE, for a while. It comes again, whole, from somewhere else. (One
    // that walks back was driven back, by a flare or by the visitor
    // shaking one of them off, and that buys longer than burning one does:
    // `stare.driven`.)
    const R = S.driven || S.rest;
    leave(figure, now.time + R[0] + now.rng() * (R[1] - R[0]));
    events.push({ type: 'gone', id: figure.id, kind: figure.kind, at: [figure.x, 0, figure.z] });
}

/**
 * One of them is out of the woods, until `at` on the night's clock, and
 * comes again then, whole: walked back past the trees, gone to pieces in
 * the firelight, or thrown off the visitor (night.js).
 */
export function leave(figure, at) {
    figure.state = 'waiting';
    figure.at = at;
    figure.returns += 1;
    figure.will = 1;
    figure.held = false;
    figure.stared = false;
    figure.far = false;
    figure.turned = false;
    figure.driven = false;
    figure.lean = 0;
    figure.shine = 0;
    figure.pose = 'stand';
    figure.leg = null;
    figure.up = 0;
    figure.noticed = false;
    figure.run = 0;
    figure.beamed = false;
    figure.beamedFor = 0;
    figure.reached = false;
    // One that an hour brought on has had its turn.
    if (figure.guest) figure.done = true;
}

/**
 * THE MOST OF THEM THERE CAN BE IN THE WOODS AT ONCE, on any level: every
 * one of a night's own, the pack an hour brings and the pair another does
 * (config `scare`). What is drawn for each of them has room for this many
 * (pyreview.js).
 */
export function mostOf(C) {
    const S = C.scare || {};
    const pack = S.pack ? S.pack.count : 0;
    return Math.max(...Object.values(C.levels).map((level) => level.arrivals.length + Math.max(pack, level.pack || 0) + (S.twins ? 2 : 0)));
}

/**
 * ONE OF THEM GOES UP (2026-12-20): what is said of it as it does, for the
 * sound, the sparks and the fire that is drawn on it (main.js). It is the
 * figure as it stood, so it can be drawn burning where it was after the
 * night has it gone. `by` is what did it: `'light'` (the flashlight, held
 * on it) or `'stick'` (a burning stick landed at its feet).
 */
export function burstOf(figure, C, by = 'light') {
    return {
        type: 'burst', id: figure.id, kind: figure.kind, by, range: rangeOf(figure),
        at: [figure.x, C.figure.points.shoulder * figure.size + (figure.up || 0), figure.z],
        // What it looked like, for the fire on it, and how far up a tree
        // it was.
        size: figure.size, pose: figure.pose, leg: figure.leg, seed: figure.seed, away: Boolean(figure.turned),
        make: figure.make, up: figure.up || 0
    };
}

/** One of them begins from `spot`, now, as any arrival does (a piece of
 *  the night brings it on: night.js). Returns the events. */
export function comeFrom(figure, spot, now, C) {
    const events = [];
    figure.x = spot.x;
    figure.z = spot.z;
    arrive(figure, now, kindOf(figure, C.watch), C, events);
    return events;
}

/** Set one of them running: `steps` of them (Infinity for as far as it
 *  can), one every `pace` seconds, the first after `after`, and no nearer
 *  the seat than `stop`. Nothing happens here: each step is its own, and
 *  is taken under every rule there is (`stepWatchers`). */
export function setRunning(figure, steps, pace, stop, after = 0) {
    figure.run = steps;
    figure.runPace = pace;
    figure.runStop = stop;
    figure.timer = after;
}

/**
 * THE WOODS ARE NEVER EMPTY FOR LONG (see the header). With nobody coming,
 * the one of them due soonest is due within `lull.seconds` from now. Returns
 * that one if its wait was cut short, or null. Asked every moment, it binds
 * once: as the woods empty.
 */
export function fillLull(figures, time, W) {
    const L = W.lull;
    if (!L || figures.some((figure) => figure.state === 'coming')) return null;
    let next = null;
    for (const figure of figures) {
        if (figure.state === 'waiting' && !figure.done && (!next || figure.at < next.at)) next = figure;
    }
    if (!next || next.at <= time + L.seconds) return null;
    next.at = time + L.seconds;
    return next;
}

/**
 * Every one of them that is coming gives up at once (a flare, as it begins
 * to die). Returns how many did. NOTHING MOVES HERE: each is lit, and goes
 * by `goBack` like any other that has given up, in the dark and a step at a
 * time. With no nerve to wait out, they go together.
 */
export function driveBack(figures) {
    let count = 0;
    for (const figure of figures) {
        if (figure.state !== 'coming') continue;
        figure.state = 'going';
        figure.driven = true;
        figure.turned = false;
        figure.stared = false;
        figure.nerve = 0;
        count += 1;
    }
    return count;
}

/**
 * A knock has been heard: every other one that is coming loses its wait and
 * is set to step within a moment. `draws` is whether the knock also draws
 * the fire down, and then one that only the fire is holding is set to step
 * as well. `from` is whoever knocked, or null for one that came from
 * nobody in particular (the knock that opens an act).
 */
export function stir(figures, from, draws, rng, K) {
    for (const other of figures) {
        if (other === from || other.state !== 'coming' || other.kind === 'caller') continue;
        if (draws ? other.stared : other.held) continue;
        other.nerve = 0;
        other.timer = Math.min(other.timer, K.hurry[0] + rng() * (K.hurry[1] - K.hurry[0]));
    }
}

/**
 * A caller, free to move this moment: when its time comes it knocks, and
 * every other one that is coming and is not held loses its wait and is
 * set to step within a moment. (The step itself is still each one's own,
 * taken under every rule above: a knock moves nobody.)
 *
 * WITH `now.draws` THE KNOCK IS ABOUT TO DRAW THE FIRE DOWN (fire.js
 * `drawnAt`, night.js), so one the fire is holding is set to step too. Not
 * one the flashlight is on, which the fire has nothing to do with.
 */
function call(figure, figures, now, C, events) {
    const K = C.watch.caller;
    if (now.time < figure.knockAt) return;
    figure.knockAt = now.time + K.every[0] + now.rng() * (K.every[1] - K.every[0]);
    events.push({ type: 'call', id: figure.id, kind: figure.kind, at: [figure.x, K.height, figure.z] });
    stir(figures, figure, now.draws, now.rng, K);
}

/**
 * One moment, `dt` seconds, for every figure. `now` is:
 *   time       the night's clock, seconds
 *   lightOn    (spot) => the light on a figure standing at `{ x, z, size }`
 *   beamOn     (spot) => the flashlight's own light on it, or leave it out
 *   drawnOn    (spot) => the flashlight's light on it with the beam drawn
 *              all the way in, as a hold draws it (light.js `focusOf`), or
 *              leave it out: one is burned only where that beam has it
 *   dark       (level) => whether that light leaves it free to move
 *   stare      whether the flashlight wears a will down (config
 *              `play.stare`, and on a first night the lesson's say-so)
 *   draws      whether a caller's knock draws the fire down (config
 *              `play.calls`)
 *   drawnFor   seconds until the fire is back from the last of them
 *   shineOn    (figure, level) => how brightly its eyes catch the light on
 *              it, or leave it out (config `play.shine`)
 *   lean       whether one behind a trunk looks round it (`play.lean`)
 *   point      whether one is found pointing at another behind the seat
 *              (`play.point`), `crawl` whether any of them comes on all
 *              fours (`play.crawl`), and `climb` whether any is found up a
 *              tree (`play.climb`)
 *   hold       whether none of them may make a sound this moment, because
 *              something else has just made one
 *   stepEvery  seconds between steps at this point in the night
 *   stopAt     how near the seat a step may land: the grace's distance, or
 *              as near as a body stands (`watch.touch`)
 *   nerve      the share of its nerve a figure has at this point (1)
 *   rush       the config's `scare.rush` at a moment one of them may
 *              begin a run of its own, or nothing
 *   runners    the chance that one arriving is the kind that does, or 0
 *   find       the config's `scare.find`, or nothing
 *   restOn     (spot) => the light on it that is NOT the flashlight's, on
 *              a night where one broken in the firelight goes to pieces
 *   grab       whether one that reaches the seat is thrown off this time
 *   rng        the night's seeded random source
 * Returns the events: `arrived`, `held`, `released`, `step` (with `away`
 * for one that is going back), `breath`, `broke`, `turned`, `gone`, `call`
 * and `caught`, each with the figure's `id`, its `kind`, and its place
 * `at` as `[x, y, z]`. And, from 2026-12-20: `found` (the flashlight has
 * landed on one close by, with its `range`), `rush` (one has gathered
 * itself to run), `burst`, and `grabbed` in a `caught`'s place. A step of a
 * run says so (`run`). A `held` also says whether the flashlight alone
 * would have caught it (`beam`) and how far off it stands (`range`), which
 * is what one found close is heard by (sound.js). A `caught` is the last
 * event there is: nothing moves after it, and nor does it after a `grabbed`.
 */
export function stepWatchers(figures, now, dt, C, woods) {
    const W = C.watch;
    const S = W.stare;
    const R = now.rush || null;
    // Where a run turns into a lunge is the config's, whoever set it going.
    const lungeAt = C.scare ? C.scare.rush.lunge : 0;
    const events = [];
    const nerve = now.nerve === undefined ? 1 : now.nerve;
    const staring = Boolean(now.stare && now.beamOn && S);
    // Who breathes this moment: the nearest of them, as the moment began.
    const closest = nearestIn(figures);
    // With nobody coming, the next of them is not long.
    if (now.lull) fillLull(figures, now.time, W);
    for (const figure of figures) {
        const K = kindOf(figure, W);
        if (figure.state === 'waiting') {
            if (figure.done || now.time < figure.at) continue;
            const spot = arrivalFor(figure, figures, C, woods, now.rng, now.lightOn, now.dark, null, now.yaw);
            if (!spot) continue;
            figure.x = spot.x;
            figure.z = spot.z;
            arrive(figure, now, K, C, events, woods, figures);
            continue;
        }
        const range = rangeOf(figure);
        const high = C.figure.points.shoulder * figure.size + figure.up;
        // Breath is a sound and not a movement: it is there held or not.
        // IT IS THE NEAREST ONE'S ALONE (2026-12-19): with two of them
        // inside five meters, two breaths from two sides said nothing a
        // visitor could turn to. The one to turn to is the nearer.
        if (figure === closest && range < W.breath.within && now.time >= figure.breathAt) {
            figure.breathAt = now.time + W.breath.every[0] + now.rng() * (W.breath.every[1] - W.breath.every[0]);
            events.push({ type: 'breath', id: figure.id, kind: figure.kind, at: [figure.x, W.breath.height * figure.size, figure.z] });
        }
        const level = now.lightOn(figure);
        const free = now.dark(level);
        // The flashlight's own light on it, asked once.
        const beamed = Boolean(now.beamOn) && !now.dark(now.beamOn(figure));
        // FOUND CLOSE: the flashlight has this moment landed on one inside
        // a few meters. Once, and not again for a while.
        if (beamed && !figure.beamed && now.find && range < now.find.within && now.time >= figure.foundAt) {
            figure.foundAt = now.time + now.find.again;
            events.push({ type: 'found', id: figure.id, kind: figure.kind, range, at: [figure.x, high, figure.z] });
        }
        figure.beamedFor = beamed ? figure.beamedFor + dt : 0;
        figure.beamed = beamed;
        figure.unlit = free ? figure.unlit + dt : 0;
        // ITS EYES, a little behind the light, so they come up and go out
        // and never blink.
        if (now.shineOn) {
            // (Never one's whose face is not to the seat: it has turned to
            // go, or it has not yet looked round.)
            const bright = figure.turned || !seesIn(figure.pose) ? 0 : now.shineOn(figure, level);
            figure.shine += (bright - figure.shine) * Math.min(1, dt / C.figure.shine.ease);
        }
        // BURNING ONE (2026-12-20, it was "the stare"). The flashlight must be
        // on it, IT MUST BE NEAR ENOUGH (`stare.reach`), AND THE VISITOR
        // MUST BE PRESSING (`now.press`). Then all the light on it counts:
        // one at the fire's edge goes quicker. Until this the flashlight
        // kept on one wore it down by itself, and there was nothing for a
        // hand to do: Steve, "It just doesn't feel interactive enough". Now
        // light alone only holds them, at any distance, and what is done
        // about one is done by a press. (One that stands off and knocks
        // never comes in, so it is reached wherever it stands.)
        const coming = figure.state === 'coming';
        const reached = !S || !S.reach || range <= S.reach || figure.kind === 'caller';
        // Whether a press would burn it, which is what the ring on it says.
        // IT MUST BE WHERE THE BEAM WILL STILL HAVE IT ONCE A HOLD HAS DRAWN
        // THE BEAM IN (`now.drawnOn`): one at the edge of the wide beam is
        // held there, and is not offered until the light is put on it.
        const aimed = staring && coming && beamed && reached && (!now.drawnOn || !now.dark(now.drawnOn(figure)));
        figure.reached = aimed;
        const stared = figure.reached && Boolean(now.press);
        // Lit by the flashlight and too far off for it to matter.
        figure.far = staring && coming && beamed && !reached;
        if (stared) {
            const gain = Math.min(S.most, level / C.light.hold);
            figure.will = Math.max(0, figure.will - dt * gain / (S.seconds * K.will));
            if (figure.will <= 0) {
                // IT GOES UP, where it stands, and is gone. Nothing of it
                // moves: it is lit. It comes again later, from the trees.
                events.push(burstOf(figure, C, 'light'));
                leave(figure, now.time + S.rest[0] + now.rng() * (S.rest[1] - S.rest[0]));
                continue;
            }
        } else if (coming && figure.will < 1 && S && !now.gap) {
            // (Not in the moment the flashlight has been taken from it: a
            // dark it is coming on in is not a rest.)
            figure.will = Math.min(1, figure.will + dt / S.recover);
        }
        figure.stared = stared;
        if (!free) {
            // HELD. Nothing below this line happens to it: no timer runs,
            // no pose changes, no step is taken.
            // A run ends where the light finds it.
            figure.run = 0;
            if (!figure.held) {
                figure.held = true;
                // Its nerve goes, once, as the light lands.
                figure.nerve = (W.nerve[0] + now.rng() * (W.nerve[1] - W.nerve[0])) * nerve * K.nerve;
                events.push({
                    type: 'held', id: figure.id, kind: figure.kind, at: [figure.x, high, figure.z],
                    // Whether it was the flashlight that found it, and how
                    // far off it stands.
                    beam: beamed, range
                });
            }
            continue;
        }
        if (figure.held) {
            figure.held = false;
            events.push({ type: 'released', id: figure.id, kind: figure.kind, at: [figure.x, 0, figure.z] });
        }
        // RUNNING. It has been set going (`setRunning`), and nothing but
        // light, the place itself or the end of its run stops it: not its
        // nerve, and not a sound somebody else has just made. EVERY STEP OF
        // A RUN IS A STEP: one step's length, in the dark, onto dark
        // ground, with its sound.
        if (figure.run > 0 && figure.state === 'coming') {
            figure.timer -= dt;
            if (figure.timer > 0) continue;
            const stop = Math.max(now.stopAt, figure.runStop);
            const footing = footingFor(figure, figures, C, woods, stop);
            const darkAt = (pose) => now.dark(now.lightOn({ ...footing, size: figure.size, pose }));
            if (!footing || !darkAt('stand')) {
                // As far as it goes. It stands as it was caught, and comes
                // on from here at a walk.
                figure.run = 0;
                figure.timer = now.stepEvery * K.pace;
                continue;
            }
            figure.x = footing.x;
            figure.z = footing.z;
            figure.up = 0;
            figure.noticed = true;
            figure.steps += 1;
            figure.leg = figure.leg === 'left' ? 'right' : 'left';
            // Close, it is bent over the seat with its arms out. Never into
            // light it is not standing in.
            const pose = rangeOf(figure) < lungeAt ? 'lunge' : 'run';
            figure.pose = darkAt(pose) ? pose : 'stand';
            figure.run -= 1;
            // ONE KNOCK, ONE STEP, FOR ONE THAT IS RUNNING TOO. With the
            // fire drawn down by a knock, ground is dark that the fire was
            // holding, and a run across it would be a run through the
            // light. (It was: the first whole night played by ear had one
            // of them run five steps into the firelight on one knock, and
            // stand two meters behind the seat without a sound.) So that
            // step was the one a knock gives, and its run is over.
            if (now.drawnFor > 0) figure.run = 0;
            figure.timer = figure.run > 0 ? figure.runPace : Math.max(now.stepEvery * K.pace, now.drawnFor || 0);
            events.push({ type: 'step', id: figure.id, kind: figure.kind, run: true, at: [figure.x, 0.05, figure.z] });
            // A RUN THAT ENDS AT THE SEAT HAS HOLD OF THE VISITOR, as a walk
            // that does has. (Until 2026-12-20 no run was let inside two
            // meters, so this could not be asked. One that came on through
            // the dark of its own burning now is: `scare.strain`.)
            if (rangeOf(figure) < C.figure.reach) {
                figure.run = 0;
                events.push({ type: now.grab ? 'grabbed' : 'caught', id: figure.id, kind: figure.kind, at: [figure.x, high, figure.z] });
                break;
            }
            continue;
        }
        if (figure.nerve > 0) {
            figure.nerve -= dt;
            continue;
        }
        // SOMETHING ELSE HAS JUST MADE A SOUND (alarms.js): none of them
        // makes one on top of it.
        if (now.hold) continue;
        if (figure.state === 'going') {
            goBack(figure, figures, now, dt, C, woods, events);
            continue;
        }
        if (figure.kind === 'caller') {
            call(figure, figures, now, C, events);
            continue;
        }
        // LEFT IN THE DARK TOO LONG, IT RUNS (config `scare.rush`). Only one
        // that is that kind, once each time it comes, and only with dark
        // ground to run onto. It gathers itself first, and that is heard.
        if (R && figure.runner && !figure.rushed && range < R.within && figure.unlit >= R.after) {
            const stop = Math.max(now.stopAt, R.stop);
            const footing = footingFor(figure, figures, C, woods, stop);
            if (footing && now.dark(now.lightOn({ ...footing, size: figure.size }))) {
                figure.rushed = true;
                setRunning(figure, Infinity, R.pace, R.stop, R.windup);
                events.push({ type: 'rush', id: figure.id, kind: figure.kind, at: [figure.x, high, figure.z] });
                continue;
            }
            // Nowhere to run to. It is asked again in a moment.
            figure.unlit = R.after - 1;
        }
        figure.timer -= dt;
        if (figure.timer > 0) continue;
        // THE LEAD: a step that would stand it inside three meters waits
        // while a nearer one there is free to come on.
        if (range - W.step < W.lead && !mayLead(figure, figures, W, (other) => now.dark(now.lightOn(other)))) {
            figure.timer = W.retry;
            continue;
        }
        const footing = footingFor(figure, figures, C, woods, now.stopAt);
        // THE CHECK BEFORE A STEP: never into light. And never to lean out
        // into it: behind its trunk it stands straight until it can.
        const dark = (pose) => now.dark(now.lightOn({ ...footing, size: figure.size, pose }));
        if (!footing || !dark('stand')) {
            figure.timer = W.retry;
            continue;
        }
        const round = now.lean ? leanFor(footing, C, woods) : null;
        const leaning = round && dark(round) ? round : null;
        figure.x = footing.x;
        figure.z = footing.z;
        // (One that was up a tree has come down by this step.)
        figure.up = 0;
        figure.steps += 1;
        figure.leg = figure.leg === 'left' ? 'right' : 'left';
        // HOW IT IS FOUND THERE. Looking round its trunk, if it is behind
        // one. Pointing, if there is one to point at. On all fours, if it
        // is one that crawls and there is room. Otherwise as one that far
        // off is (`poseAfter`).
        const usual = poseAfter(figure, rangeOf(figure), W);
        const pointing = !leaning && now.point ? pointFor(figure, footing, figures, W) : null;
        const crawling = !leaning && !pointing && now.crawl ? crawlFor(figure, footing, C, woods) : null;
        const pose = leaning || pointing || crawling || usual;
        // NOR TO BEND INTO IT: a pose that would put its head forward into
        // light it is not standing in is not taken. It has the step stopped
        // short instead, upright (its band's `else`), and failing that it
        // stands.
        // (And one close enough to squat that would put its face into the
        // light by it reaches instead, as it did before it could squat.
        // That is a pose that stands, in the dark it is standing in.)
        const upright = rangeOf(figure) < W.reachWithin ? null : uprightAfter(figure, rangeOf(figure), W);
        if (pose === leaning || dark(pose)) figure.pose = pose;
        else if (pose !== usual && dark(usual)) figure.pose = usual;
        else if (upright && dark(upright)) figure.pose = upright;
        else figure.pose = rangeOf(figure) < W.reachWithin ? 'reach' : 'stand';
        if (pointing && figure.pose === pointing) figure.pointed += 1;
        // Once it has faced the seat it does not turn its back again.
        if (!farIn(figure.pose, W)) figure.noticed = true;
        // ONE KNOCK, ONE STEP: one that has stepped while the fire is drawn
        // down waits until it is back, however quick it is.
        figure.timer = Math.max(now.stepEvery * K.pace, now.drawnFor || 0);
        events.push({ type: 'step', id: figure.id, kind: figure.kind, at: [figure.x, 0.05, figure.z] });
        // WITHIN REACH. That step was the last of the night, or the first
        // of them to get this far is thrown off (`now.grab`, night.js).
        // Nothing moves after either.
        if (rangeOf(figure) < C.figure.reach) {
            events.push({ type: now.grab ? 'grabbed' : 'caught', id: figure.id, kind: figure.kind, at: [figure.x, high, figure.z] });
            break;
        }
    }
    return events;
}

/** The figure in the woods nearest the seat, or null with nobody out
 *  there. Of two as near as each other, the one that came first. */
export function nearestIn(figures) {
    let nearest = null;
    let least = Infinity;
    for (const figure of figures) {
        if (figure.state === 'waiting') continue;
        const range = rangeOf(figure);
        if (range < least) {
            least = range;
            nearest = figure;
        }
    }
    return nearest;
}

/** The nearest figure in the woods to the seat, in meters, or Infinity. */
export function nearestOf(figures) {
    let nearest = Infinity;
    for (const figure of figures) {
        if (figure.state !== 'waiting') nearest = Math.min(nearest, rangeOf(figure));
    }
    return nearest;
}

/** How much the insects have thinned, 0 (all there) to 1 (silent), for the
 *  nearest figure's distance. */
export function hushOf(nearest, W) {
    const H = W.hush;
    return Math.max(0, Math.min(1, (H.from - nearest) / (H.from - H.full)));
}

/**
 * HOW MUCH THERE IS TO DREAD, 0 to 1 (2026-12-23, what the score follows:
 * config `sound.score.dread`, sound.js `scoreOf`). It is the worst of them
 * that are coming: nothing until one is inside `from` meters, all of it by
 * `full`, AND ONLY `held` OF THAT WHILE A LIGHT HAS IT. One that a light
 * holds cannot take a step, so most of the dread of it goes the moment it
 * is found, and comes back the moment the light is taken off it. One going
 * back to the trees, and one still waiting in them, is nothing to dread.
 */
export function dreadOf(figures, D) {
    let most = 0;
    for (const figure of figures) {
        if (figure.state !== 'coming') continue;
        const near = Math.max(0, Math.min(1, (D.from - rangeOf(figure)) / (D.from - D.full)));
        most = Math.max(most, near * (figure.held ? D.held : 1));
    }
    return most;
}
