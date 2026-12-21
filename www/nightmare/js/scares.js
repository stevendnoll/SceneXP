// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * scares.js - the night's set pieces, and when they fall (2026-12-20). Pure:
 * no THREE, no DOM, and time comes in as an argument.
 *
 * WHY THERE IS A DECK AT ALL. Steve, after whole nights of the game as it
 * was: "It's just the same thing from start to finish", and of the frights
 * he then asked for, "it would be cool if we could randomize the timing of
 * any jump scares so they trigger at different times with each play
 * through". A night had three acts and each added weather. It now has
 * PIECES as well: things that happen to the visitor, a handful a night,
 * each a different way of taking the light away (night.js plays them, and
 * config `scare` says what each is).
 *
 * NO TWO NIGHTS ALIKE. The level says WHICH pieces a night has (`scares`).
 * The night's seed says in what order they come and at what hour: they are
 * shuffled, and then each is put somewhere in its own share of the dark, so
 * the same piece is minutes apart from one night to the next and a visitor
 * who has lost to one cannot count seconds to it. The same seed gives the
 * same night, which is what lets it be tested.
 *
 * WHAT IS PROMISED OF ANY DECK (tests/nightmare-scares):
 *   - every piece the level names is in it, once for each time it is named
 *   - none before `deck.first` seconds of the dark, and none in the gray
 *     before morning or `deck.tail` seconds short of it
 *   - never two within `deck.apart` seconds of each other
 *   - the lights never all go out as a night's first piece: that one is
 *     worse for having been waited for
 *
 * A PIECE IS OFFERED, NOT FORCED. When its time comes the night starts it
 * if it can (a faltering flashlight needs something in its beam to be seen
 * at all). One that cannot start waits, and after its patience it is let
 * go, as a false alarm is (alarms.js).
 */

import { seeded } from './woods.min.js';

/** Every piece there is. */
export const PIECES = Object.freeze(['falter', 'blackout', 'silence', 'lure']);

/** A number from `low` up to `high`, drawn from `rng`. A plain number is
 *  itself. */
export function within(band, rng) {
    return Array.isArray(band) ? band[0] + rng() * (band[1] - band[0]) : band;
}

/** A source of numbers that is the night's own and not the figures': the
 *  pieces are drawn apart, so adding one never moves where anybody stands. */
export function scareRng(seed) {
    return seeded((Math.imul((seed >>> 0) + 977, 2654435761) >>> 0) || 1);
}

/**
 * The pieces of one night, in the order they fall: `[{ kind, at }]`, `at`
 * in seconds of the dark. `L` is the level, `A` the config's `arc`, `S` its
 * `scare`. `from` is where a night begun part way through begins: what
 * would have fallen before it is left out.
 */
export function createDeck(seed, L, A, S, from = 0) {
    const rng = scareRng(seed);
    const bag = (L.scares || []).filter((kind) => PIECES.includes(kind));
    // Shuffled, by the night's seed.
    for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    // The lights do not all go out first.
    const other = bag.findIndex((kind) => kind !== 'blackout');
    if (bag[0] === 'blackout' && other > 0) [bag[0], bag[other]] = [bag[other], bag[0]];
    const D = S.deck;
    const last = L.dark - A.dawn - D.tail;
    if (!bag.length || last <= D.first) return [];
    // Each has its own share of the dark, and falls somewhere in it that
    // leaves the next one its distance.
    const slot = (last - D.first) / bag.length;
    const room = Math.max(0, slot - D.apart);
    return bag.map((kind, i) => ({ kind, at: D.first + i * slot + rng() * room })).filter((piece) => piece.at >= from);
}

/**
 * A FLASHLIGHT FALTERING, as moments from when it begins: `[{ from, till
 * }]`, each a stretch of dark, with light between and after. `F` is the
 * config's `scare.falter`. A visitor who asks for less motion (`still`) is
 * given one long blink and nothing that flickers.
 */
export function falterPlan(rng, F, still = false) {
    const count = still ? F.still.gaps : F.gaps;
    const gaps = [];
    let t = 0;
    for (let i = 0; i < count; i++) {
        const dark = still ? F.still.dark : within(F.dark, rng);
        gaps.push({ from: t, till: t + dark });
        t += dark + within(F.lit, rng);
    }
    return gaps;
}

/** Which of a plan's gaps `age` seconds is in, or -1 for a moment of light. */
export function gapAt(gaps, age) {
    return gaps.findIndex((gap) => age >= gap.from && age < gap.till);
}

/** The most times a plan's light comes back in any one second: what the
 *  comfort rule is held to (PRD 12, never more than three). */
export function flashesIn(gaps, window = 1) {
    const relit = gaps.map((gap) => gap.till);
    let most = 0;
    for (const at of relit) most = Math.max(most, relit.filter((other) => other >= at && other < at + window).length);
    return most;
}
