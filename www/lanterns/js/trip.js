// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * trip.js - EVERY WALK IS ANOTHER ONE (2026-12-26). PURE: no three.js and no
 * DOM.
 *
 * Steve: "nothing about it seems scary anymore". It was the same walk every
 * time. The same lanterns, the same one of them on each stretch in the same
 * order, the smile dead ahead seven seconds into the second and her hand at
 * the fifth meter of the third. Whoever had walked it twice knew what was
 * coming, and that is all it takes.
 *
 * So all of this is drawn afresh for each walk (`WALK.trip`):
 *
 *   where   which of the ways through the woods the five lanterns go, and
 *           which way round. THE FIRST IS ALWAYS OUT OF THE CABIN'S DOOR
 *   who     which of the three is on each stretch, and which of them each
 *           lantern shows. SHE IS ON THE FIRST AND THE LAST TWO, always
 *   how     whether she comes by her hand (which is on every walk, and not
 *           where it was on the one before), in the lightning, by a breath with
 *           nobody there (feint.js), by a flashlight that stutters
 *           (stutter.js), or is only standing somewhere
 *   when    how far along, and it is drawn again for whoever is caught there
 *           and goes on: WHO IT WAS IS THE SAME, so that what they were just
 *           told about it is of use, and where and when are not
 *
 * WHAT IS NOT LEFT TO CHANCE IS WHAT MAKES IT FAIR. Each of the three is met
 * alone before it is met with another. There are never more than two. And a
 * lantern shows nobody who has not been met.
 */

import { WALK } from './walkground.min.js';
import { seeded } from './woods.min.js';

/** (One seed and the next are strangers to each other.) */
const sourceOf = (seed, salt) => seeded((Math.imul(seed, 2654435761) >>> 0) % 2147483647 + salt);

const between = (random, [low, high]) => low + (high - low) * random();
const anyOf = (random, list) => list[Math.min(list.length - 1, Math.floor(random() * list.length))];

/** The same things in some other order. */
function shuffled(random, list) {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
}

/**
 * Who is on each of the five stretches, as lists of names.
 *
 * SHE IS ON THE FIRST, AND ON BOTH OF THE LAST TWO, always. (Steve, 2026-12-26:
 * "I didn't see the first figure until after I lit the first lantern", and
 * 2026-12-27: "Not much happened between lanterns 3, 4, and 5. For the record,
 * figure one - the one that you need to shine a light at - is the most
 * interactive and scary." She was between the third and the fourth on one walk
 * in three, and one in thirteen had nobody there at all.) The other two are met in
 * between, each alone, and then one of them is out there with her, or she is
 * `alone`. WHAT IS DRAWN IS HOW SHE COMES, and never whether.
 */
function companyOf(random, T) {
    const [second, third] = shuffled(random, ['smile', 'blind']);
    const [with4, with5] = shuffled(random, ['smile', 'blind']);
    return [['her'], [second], [third], random() < T.alone ? ['her'] : ['her', with4], ['her', with5]];
}

/** How she comes on the last two, by their place in the walk. HER HAND IS ON
 *  EVERY WALK (Steve, 2026-12-27: it "seems to have been removed for some reason.
 *  Let's put it back"; it was on half of them), on one of `hands`, and not the
 *  one it was on the walk `before`. The lightning and the breath are each once in
 *  a walk at the most. */
function entrancesOf(random, T, before) {
    const how = { [anyOf(random, T.hands.filter((leg) => !before || leg !== before.reaches))]: 'hand' };
    if (!how[4] && random() < T.storm) how[4] = 'storm';
    const left = [3, 4].filter((leg) => !how[leg]);
    if (left.length && random() < T.feint) how[anyOf(random, left)] = 'feint';
    return how;
}

/** WHERE THE FLASHLIGHT STUTTERS (stutter.js), which is somewhere on every walk:
 *  the second stretch, more often than not, or one of the two after it. On one
 *  of hers it is how she comes, and on anybody else's she is only seen. (Not
 *  where she comes some other way already.) */
function stutterOn(random, how, T) {
    const others = shuffled(random, [2, 3]);
    return (random() < T.stutter ? [1, ...others] : [...others, 1]).find((leg) => !how[leg]);
}

/** What each of the first four lanterns shows: somebody met already, nobody
 *  twice, and one or two of them nothing. (She has been met before there is a
 *  walk at all, opening.js.) */
function showsOf(random, company, T) {
    const dark = shuffled(random, [0, 1, 2, 3]).slice(0, random() < T.bare ? 2 : 1);
    const met = new Set(['her']);
    const shown = new Set();
    return company.map((names, i) => {
        for (const who of names) met.add(who);
        // (The fifth puts all of them out, whatever else.)
        if (i === company.length - 1) return 'dark';
        const may = [...met].filter((who) => !shown.has(who));
        if (dark.includes(i) || !may.length) return null;
        const what = anyOf(random, may);
        shown.add(what);
        return what;
    });
}

/**
 * A walk, before it is walked: `{ hand, way, places, legs }`. `hand` is 1 or
 * -1, whether it goes round to the right or to the left, and `way` which of
 * those there are (`WALK.trip.right` and `left`) it is.
 * `places` are the lanterns' (walkground.js `lanternSpots`), and
 * `legs` as `WALK.legs` has them, but that `how` and `after` may be left for
 * the stretch itself (`dueOn`). `before` is the walk before this one, if there
 * was one: THE NEXT GOES THE OTHER WAY ROUND.
 */
export function tripOf(seed, W = WALK, before = null) {
    const T = W.trip;
    const random = sourceOf(seed, 4099);
    const hand = before ? -before.hand : random() < 0.5 ? 1 : -1;
    const ways = hand > 0 ? T.right : T.left;
    const way = Math.min(ways.length - 1, Math.floor(random() * ways.length));
    const company = companyOf(random, T);
    const how = entrancesOf(random, T, before);
    const shows = showsOf(random, company, T);
    const stutter = stutterOn(random, how, T);
    if (company[stutter].includes('her')) how[stutter] = 'stutter';
    const legs = company.map((names, i) => {
        const figures = shuffled(random, names).map((who) => (who === 'her' && how[i] ? { who, how: how[i] } : { who }));
        // Her hand and the breath want nobody else about yet, and the
        // lightning takes so long that whoever else there is comes before it.
        const order = { hand: -1, feint: -1, stutter: -1, storm: 1 };
        figures.sort((a, b) => (order[a.how] || 0) - (order[b.how] || 0));
        // (And on a stretch that is not hers she is only visiting, if she is
        // there at all, and whoever it belongs to comes after.)
        const visit = names.includes('her') ? null : how[i] === 'hand' ? 'reach' : i === stutter ? 'glimpse' : i === 2 && random() < T.sham ? 'sham' : null;
        if (visit) figures.unshift({ who: 'her', how: visit });
        return { figures, shows: shows[i] };
    });
    return {
        hand, way, places: ways[way], reaches: Number(Object.keys(how).find((leg) => how[leg] === 'hand')),
        // (The way home has nobody: it is homeward.js's.)
        legs: [...legs, { figures: [], shows: null }]
    };
}

/** The walk that was the same every time. It is what the rules are tested on,
 *  and `?trip=first` on a local address (qa.js). */
export const firstTrip = (W = WALK) => ({ hand: 1, way: 0, places: W.lantern.places, legs: W.legs });

/** Who is due on a stretch, with where and how far along settled for this go
 *  at it. (Whatever the walk has settled already is left as it is.) HER HAND
 *  WANTS A MOMENT OF ITS OWN and does not always get one, so if it is still to
 *  come (`handy`) after the stretch it was to be on, it is how she comes on the
 *  next one that is hers. */
export function dueOn(trip, leg, seed, W = WALK, handy = false) {
    const T = W.trip;
    const random = sourceOf(seed, 7013 + leg * 389);
    let from = 0;
    const { figures } = trip.legs[leg];
    const owed = handy && trip.reaches < leg && figures.some(({ who }) => who === 'her');
    const those = owed ? [{ who: 'her', how: 'hand' }, ...figures.filter(({ who }) => who !== 'her')] : figures;
    // (Whoever comes before the lightning is not long about it.)
    const soon = those.some(({ how }) => how === 'storm');
    return those.map((one, i) => {
        const how = one.how || anyOf(random, leg ? T.how[one.who] : T.how.first);
        const range = !leg ? T.after.first : i ? T.after.next : T.after[how] || (soon ? T.after.soon : T.after.one);
        const after = one.after === undefined ? from + between(random, range) : one.after;
        from = after;
        return { who: one.who, how, after };
    });
}
