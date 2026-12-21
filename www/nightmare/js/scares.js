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
 * The night's seed says in what order they come and at what moment: they
 * are shuffled, and then each is put somewhere in an hour of its own, so a
 * visitor who has lost to one cannot count seconds to it. The same seed
 * gives the same night, which is what lets it be tested.
 *
 * ONE TO AN HOUR, AND NO HOUR LIKE THE ONE BEFORE (2026-12-20). Steve, of a
 * night that had one of these a minute: "it still has a lot of boring
 * parts", "too many lulls in the action", and "less boring/repetitive". The
 * night's clock runs from ten to six, and every hour that turns in the dark
 * now has a piece of its own (`deck.hours` of them: eleven o'clock to
 * four), each a different thing from the hour before. And there are three
 * more of them than there were: a PACK of small ones at once, a PAIR on
 * opposite sides at the same moment, and the wind taking the fire down to
 * its embers (`gutter`).
 *
 * WHAT IS PROMISED OF ANY DECK (tests/nightmare-scares):
 *   - one piece to an hour, each inside its own hour, `deck.hours` of them
 *     if the level names that many
 *   - every piece is one the level names, and none is used more often than
 *     the level names it
 *   - never the same piece two hours running
 *   - none in the gray before morning or `deck.tail` seconds short of it,
 *     and never two within `deck.apart` seconds of each other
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
export const PIECES = Object.freeze(['falter', 'blackout', 'silence', 'lure', 'pack', 'twins', 'gutter']);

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

/** When the `hour`th hour of the dark turns, in seconds of it: the clock
 *  runs `A.clock.from` to `A.clock.to` over the level's `dark` seconds, so
 *  the first hour to turn is eleven o'clock. */
export function hourAt(hour, L, A) {
    return hour * 60 * L.dark / (A.clock.to - A.clock.from);
}

/**
 * The pieces of one night, in the order they fall: `[{ kind, at, hour }]`,
 * `at` in seconds of the dark and `hour` which hour of it that is in (1 is
 * the hour that begins at eleven). `L` is the level, `A` the config's
 * `arc`, `S` its `scare`. `from` is where a night begun part way through
 * begins: what would have fallen before it is left out.
 */
export function createDeck(seed, L, A, S, from = 0) {
    const rng = scareRng(seed);
    const bag = (L.scares || []).filter((kind) => PIECES.includes(kind));
    // Shuffled, by the night's seed.
    for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    const D = S.deck;
    // One for each hour that turns well before first light.
    const last = L.dark - A.dawn - D.tail;
    const length = hourAt(1, L, A);
    const hours = [];
    for (let hour = 1; hour <= D.hours && hourAt(hour, L, A) < last; hour++) hours.push(hour);
    // NO HOUR LIKE THE ONE BEFORE: each takes the first piece left in the
    // bag that the hour before did not have.
    const dealt = [];
    for (let i = 0; i < hours.length && bag.length; i++) {
        let pick = bag.findIndex((kind) => kind !== dealt[dealt.length - 1]);
        if (pick < 0) break;
        // The lights do not all go out first.
        if (!dealt.length && bag[pick] === 'blackout') {
            const other = bag.findIndex((kind) => kind !== 'blackout');
            if (other >= 0) pick = other;
        }
        dealt.push(bag.splice(pick, 1)[0]);
    }
    // Each falls somewhere in its own hour that leaves the next its distance.
    const room = Math.max(0, Math.min(length - D.apart, length * D.spread));
    return dealt.map((kind, i) => {
        const begins = hourAt(hours[i], L, A);
        return { kind, hour: hours[i], at: Math.min(last, begins + rng() * room) };
    }).filter((piece) => piece.at >= from);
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
