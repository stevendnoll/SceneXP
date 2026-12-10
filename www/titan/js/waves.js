// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * waves.js - who comes next, and when.
 *
 * ENTIRELY PURE. No THREE, no DOM, no clock, and no random numbers: the
 * titans of a run are an authored list (config `waves`), the same every
 * time, so a visitor can learn a difficulty the way they learn a level.
 *
 * WHAT IS AUTHORED IS THE ORDER. WHEN each one is released bends to the
 * visitor (PRD 12.5 and 12.6):
 *
 *   - the next titan is released once its `gap` has passed since the one
 *     before AND the plain holds fewer than the difficulty's limit;
 *   - or, when the plain is EMPTY, after a short breath, however much of
 *     its gap is left. A strong player is never left staring at fog, and
 *     finishes sooner, which is what makes time a fair score.
 *
 * The first entry's gap is measured from the start of the run, so the first
 * titan is alone, and the second entry's gap is long, so the visitor has the
 * first one to learn the gun on unless they fell it early.
 *
 * TWO THINGS HOLD A TITAN BACK however ready it is. A lane holds one
 * living titan (on Chaos two, `level.perLane`). And none is released beside
 * a neighbor it would stand shoulder into shoulder with at the line
 * (titans.js `crowds`): the lanes fan out, but a brute beside a brute wants
 * more room than they leave. A titan held back keeps its place in the
 * order, and those behind it wait.
 *
 * TWO TO A LANE (Chaos, Steve's QA of 2026-11-25: "we need more
 * simultaneous titans"). Five lanes held five titans at most, and more lanes
 * would stand them shoulder into shoulder at the line. So on Chaos a second
 * titan follows the first down its lane: it is released only once the first
 * has walked `queue.clear` meters from where it climbed out, so the two
 * never stand in one pit, and it walks no nearer than `queue.behind` meters
 * behind it (sim.js `hold`, titans.js walk), until the first falls.
 */

import { buildOf } from './rig.min.js';
import { laneOf, crowds } from './titans.min.js';

/** The waves of one run: the list, and how far through it the run is. */
export function createWaves(list) {
    return {
        list,
        next: 0,
        // The run clock at the last release, and when the plain last emptied.
        last: 0,
        emptySince: null
    };
}

/** How many titans a run sends in all. */
export function totalOf(waves) {
    return waves.list.length;
}

/** Whether every titan of the run has been released. */
export function allReleased(waves) {
    return waves.next >= waves.list.length;
}

/**
 * Whether `entry` has room on the plain: its lane is free, and it would not
 * crowd a living titan in a lane beside its own. `living` is the titans
 * still in the fight.
 */
export function hasRoom(entry, living, config, level = {}) {
    const build = buildOf(entry.kind, config.titans);
    const mine = { build, lane: laneOf(build.kind, entry.lane, config) };
    const perLane = Math.max(1, level.perLane || 1);
    let sharing = 0;
    for (const titan of living) {
        if (titan.laneId === entry.lane) {
            // A second only once the one already in it is well on its way.
            sharing += 1;
            if (sharing >= perLane || !(titan.walked >= config.waves.queue.clear)) return false;
        }
        if (Math.abs(titan.laneId - entry.lane) === 1 && crowds(mine, titan)) return false;
    }
    return true;
}

/**
 * The entry to release now, or null. `time` is the run clock in seconds and
 * `living` the titans still in the fight. Call once a step: it notes when
 * the plain empties, and a release moves the list on.
 */
export function stepWaves(waves, time, living, config, level) {
    if (allReleased(waves)) return null;
    if (living.length === 0) {
        if (waves.emptySince === null) waves.emptySince = time;
    } else {
        waves.emptySince = null;
    }

    const entry = waves.list[waves.next];
    const due = time - waves.last >= entry.gap && living.length < level.limit;
    // The breath only hurries a titan AFTER the first. The first has its gap.
    const early = waves.next > 0 && waves.emptySince !== null && time - waves.emptySince >= config.waves.breath;
    if (!due && !early) return null;
    if (!hasRoom(entry, living, config, level)) return null;

    waves.next += 1;
    waves.last = time;
    waves.emptySince = null;
    return entry;
}
