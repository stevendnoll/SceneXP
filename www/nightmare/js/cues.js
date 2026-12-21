// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * cues.js - sound you can see (PRD 8.5, PLANNING 10.5). Pure.
 *
 * EVERY SOUND THAT CARRIES INFORMATION HAS A TWIN. A step behind the seat
 * is also a soft glint down one side of the screen and the words "Leaves
 * crunch, behind you." This is what makes the night playable on a muted
 * phone, and by a visitor who cannot hear. The same words go to a polite
 * status line for a screen reader, the nearest thing first, and never more
 * often than every few seconds, because a figure walking is a step a
 * second and nobody can listen to that read aloud.
 *
 * A SIDE IS A SIDE OF THE VIEW: ahead within thirty degrees of where it
 * points, behind past a hundred and fifty, and left or right between. That
 * is what the WORDS say.
 *
 * THE GLINT IS ONLY EVER ON THE LEFT OR THE RIGHT (Steve, 2026-12-20:
 * "could we only have the left and right sides of the screen flash? Having
 * the top and bottom edges of the screen flash seems a little strange").
 * It was four edges, the bottom for behind and the top for ahead, and
 * neither says anything a visitor can do: nobody turns down to face what
 * is behind them. So a glint is THE WAY TO TURN (`edgeOf`): the side the
 * sound is on, and for one behind, the shorter way round to it, which is
 * the same way the look-behind button goes. One within `front` of the
 * middle of the view lights nothing: it is where the beam already is, and
 * its words say "ahead". So as the visitor turns toward a sound its glint
 * stays on that side until the light is nearly on it and is gone, which
 * is the same thing the headphones say.
 *
 * WHAT IS CUED: a step, a twig going, their knock, breath. Not the tick of
 * a figure caught by the light, which is drawn: it is standing in the beam.
 * (Nor the rattle of one found close, for the same reason: what it says is
 * that the one in the beam is near, and it is, on the screen.)
 * Not the fire's own cracking, which says nothing.
 *
 * AND, FROM 2026-12-13: a small one's quick steps have words of their own,
 * since they ask for a quicker answer. (So have the tallest one's heavy
 * ones, 2026-12-19, since it asks for a longer look.) A caller's knock is a knock. One
 * that has given up is cued ONCE, as it turns to go, and its steps away
 * are not cued at all: they are good news, and a glint for each would
 * point the visitor's light at the one thing that no longer needs it. (Sent
 * back by a flare, all at once, they are not cued one by one either. The
 * status line says it of all of them.)
 *
 * AND, FROM 2026-12-20 (config `scare`): one RUNNING has words of its own,
 * as it gathers itself and for its steps, and so have the three quick
 * knocks before every light goes out, the one knock that ends a silence,
 * and the tent being shaken. One found close and one going to pieces are
 * not cued: each is in the beam, and is drawn.
 *
 * A KNOCK THAT DRAWS THE FIRE DOWN IS THE ONE TO ANSWER (TASKS N7), so its
 * glint is at nearly its full strength from any distance, and its words
 * stay up over the steps that follow it. Otherwise THE NEAREST SOUND HAS THE
 * CAPTION: one farther off waits until the words have been up a moment
 * (`hold`). It was the latest sound's, and with four of them walking the
 * line changed faster than it could be read.
 *
 * ONLY THE NEAREST SOUND LIGHTS AN EDGE OF THE VIEW, AND ONE SIDE AT A
 * TIME (Steve, 2026-12-19: with two or more of them walking "the screen
 * starts flashing on multiple sides" and "it gets a little overwhelming").
 * Every step is still heard, and still has its turn at the words. The light
 * is the nearest one's: a sound farther off than the last one to light a
 * side lights nothing until that one has been quiet for a moment (`keep`,
 * a little longer than the slowest of them takes between two steps, so one
 * that is walking keeps it and one that has been stopped gives it up). A
 * nearer sound takes it at once, and whatever was still fading on another
 * side goes out as it does. A knock to be answered is nearer than anything.
 *
 * A FALSE ALARM SAYS WHAT IT IS, as it does to the ear: an owl, a branch,
 * something small running off. Its glint is a faint one.
 *
 * THE VISITOR'S HEART HAS WORDS AND NO SIDE. It is in the chest. ITS WORDS
 * ARE SAID ONCE, AS IT BEGINS, AND SO THEY ARE NOT TALKED OVER: from
 * 2026-12-19 the nearest one's breath begins at the same five meters, in the
 * same moment, and whichever of the two came second in the list had the
 * caption. The breath comes again in three seconds and the heart's line
 * does not, so the line has the caption for its moment (`hold`), as a knock
 * to be answered has. The breath still lights its side of the view at once.
 *
 * THUNDER HAS WORDS AND NO GLINT (TASKS N5). It is a sound, so a visitor
 * without sound is told of it. It says nothing about them, so nothing is
 * lit at the edge of the view to be turned toward.
 */

/** The sides a cue's words can name. */
export const SIDES = Object.freeze(['ahead', 'right', 'behind', 'left']);

/** The edges of the view a glint can light. */
export const EDGES = Object.freeze(['left', 'right']);

/** Where a point is from the view, in radians: positive to the right, and
 *  PI behind. `listener` is `{ x, z, yaw }`. */
export function bearingFrom(at, listener) {
    const dx = at[0] - listener.x;
    const dz = at[2] - listener.z;
    const right = dx * Math.cos(listener.yaw) + dz * Math.sin(listener.yaw);
    const ahead = dx * Math.sin(listener.yaw) - dz * Math.cos(listener.yaw);
    return Math.atan2(right, ahead);
}

/** The side a bearing is on. `Q` is the config's `cues`. */
export function sideOf(bearing, Q) {
    const off = Math.abs(bearing);
    if (off <= Q.ahead) return 'ahead';
    if (off >= Q.behind) return 'behind';
    return bearing > 0 ? 'right' : 'left';
}

/**
 * The edge of the view a bearing lights: the way to turn to face it, or
 * null for one already within `front` of the middle of the view. One
 * straight behind is to the right, as a look behind turns (main.js).
 */
export function edgeOf(bearing, Q) {
    if (Math.abs(bearing) <= Q.front) return null;
    return bearing < 0 ? 'left' : 'right';
}

/** Which set of words an event has at a distance, or null if it is not
 *  cued. */
export function wordsKey(type, distance, Q, event = null) {
    // ONE RUNNING is its own words, whatever its size, and so is one
    // gathering itself to (2026-12-20): they ask for the quickest answer.
    if (type === 'rush' || (type === 'step' && event && event.run)) return 'run';
    if (type === 'raps' || type === 'slam' || type === 'shake') return type;
    if (type === 'step') {
        if (event && event.away) return null;
        if (event && event.kind === 'small') return distance < Q.near ? 'patterNear' : 'patter';
        if (event && event.kind === 'giant') return distance < Q.near ? 'treadNear' : 'tread';
        return distance < Q.near ? 'stepNear' : 'step';
    }
    if (type === 'knock' || type === 'call') return distance > Q.far ? 'knockFar' : 'knock';
    if (type === 'alarm') return event ? event.kind : null;
    if (type === 'turned' && event && event.driven) return null;
    if (type === 'snap' || type === 'breath' || type === 'turned' || type === 'thunder') return type;
    return null;
}

/**
 * An event's cue from where the view points now: `{ type, side, edge,
 * words, strength, distance }`, or null if the event says nothing.
 * `strength` is 1 at the seat and falls to a fifth at forty meters
 * (`strengthOf`). `side` is null for what has none, and `edge` is the edge
 * of the view its glint lights, or null. `words` is the config's
 * `words.cues`.
 */
export function cueFor(event, listener, Q, words) {
    if (event && event.type === 'heart') {
        return { type: 'heart', side: null, edge: null, words: words.heart, strength: 0, distance: event.distance || 0 };
    }
    if (!event || !event.at) return null;
    const distance = Math.hypot(event.at[0] - listener.x, event.at[2] - listener.z);
    const key = wordsKey(event.type, distance, Q, event);
    if (!key || !words[key]) return null;
    const bearing = bearingFrom(event.at, listener);
    const side = sideOf(bearing, Q);
    return {
        type: event.type,
        side,
        edge: edgeOf(bearing, Q),
        words: words[key][side],
        strength: strengthOf(event.type, distance, Q),
        distance
    };
}

/** How strong a glint is: by its distance, but for a knock to be answered,
 *  a false alarm, and thunder. */
/** The ones to answer at once, from any distance: a knock that draws the
 *  fire down, and (2026-12-20) one running, the three knocks before every
 *  light goes, and the knock that ends a silence. */
const URGENT = Object.freeze(['call', 'rush', 'raps', 'slam']);

function strengthOf(type, distance, Q) {
    if (type === 'thunder') return 0;
    const near = Math.max(0.2, Math.min(1, 1 - 0.8 * distance / 40));
    if (URGENT.includes(type)) return Math.max(Q.call, near);
    return type === 'alarm' ? near * Q.alarm : near;
}

/** What a cue's words, and its glint, give way to: anything nearer. A knock
 *  to be answered gives way to nothing, and nor do the heart's words, which
 *  are said once. (The heart has no side, so no glint is its to keep.) */
const weightOf = (cue) => (URGENT.includes(cue.type) || cue.type === 'heart' ? 0 : cue.distance);

/** The cues' state: each edge's glint, the caption, and what the status
 *  line last said. */
export function createCues() {
    return {
        glints: { left: 0, right: 0 },
        caption: '',
        captionFor: 0,
        // How near the sound it is for was, and how long it has been up.
        weight: Infinity,
        shownFor: 0,
        // How near the sound that has the glint was, and the seconds it
        // still keeps it.
        lit: Infinity,
        litFor: 0,
        // Seconds since the status line spoke, what it said, and what is
        // waiting to be said.
        quiet: Infinity,
        said: '',
        saidAgo: Infinity,
        waiting: null
    };
}

/**
 * One frame. Returns `{ glints, caption, say }`: the glint at the left and
 * at the right of the view, each from 0 to 1, the caption to show (or ''),
 * and words for the status line this frame (or '').
 */
export function stepCues(cues, events, listener, dt, Q, words) {
    for (const edge of EDGES) cues.glints[edge] = Math.max(0, cues.glints[edge] - dt / Q.glint);
    cues.litFor = Math.max(0, cues.litFor - dt);
    if (cues.litFor <= 0) cues.lit = Infinity;
    cues.captionFor = Math.max(0, cues.captionFor - dt);
    cues.shownFor += dt;
    if (cues.captionFor <= 0) {
        cues.caption = '';
        cues.weight = Infinity;
    }
    cues.quiet += dt;
    cues.saidAgo += dt;

    for (const event of events) {
        const cue = cueFor(event, listener, Q, words);
        if (!cue) continue;
        // THE GLINT IS THE NEAREST SOUND'S, on its side and no other. (And
        // when the nearest is dead ahead, where nothing is lit, one farther
        // off still lights nothing: the light would say to turn away.)
        if (cue.side && cue.strength > 0 && weightOf(cue) <= cues.lit) {
            for (const edge of EDGES) if (edge !== cue.edge) cues.glints[edge] = 0;
            if (cue.edge) cues.glints[cue.edge] = Math.max(cues.glints[cue.edge], cue.strength);
            cues.lit = weightOf(cue);
            cues.litFor = Q.keep;
        }
        if (weightOf(cue) <= cues.weight || cues.shownFor >= Q.hold) {
            cues.caption = cue.words;
            cues.captionFor = Q.caption;
            cues.weight = weightOf(cue);
            cues.shownFor = 0;
        }
        // The nearest thing waits to be said.
        if (!cues.waiting || cue.distance < cues.waiting.distance) cues.waiting = cue;
    }

    let say = '';
    if (cues.waiting && cues.quiet >= Q.every) {
        const next = cues.waiting;
        cues.waiting = null;
        // The same words are not read out again and again.
        if (next.words !== cues.said || cues.saidAgo >= Q.again) {
            say = next.words;
            cues.said = say;
            cues.saidAgo = 0;
            cues.quiet = 0;
        }
    }
    return { glints: cues.glints, caption: cues.caption, say };
}
