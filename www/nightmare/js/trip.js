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
 *           lantern shows. ON ONE THERE MAY BE NOBODY, which is a thing to
 *           have braced for
 *   how     whether she comes by her hand, in the lightning, by a breath with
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

/** One of these names, each as likely as its number. */
function weighted(random, weights) {
    const names = Object.keys(weights);
    let left = random() * names.reduce((all, name) => all + weights[name], 0);
    return names.find((name) => (left -= weights[name]) < 0) || names[names.length - 1];
}

const PAIRS = Object.freeze({ hersmile: ['her', 'smile'], herblind: ['her', 'blind'], others: ['smile', 'blind'] });

/** Who is on each of the five stretches, as lists of names. */
function companyOf(random, T) {
    // (SHE IS THE FIRST, always: Steve, 2026-12-26, "I didn't see the first figure
    // until after I lit the first lantern". It was one of the others on two walks
    // in seven.)
    const [second, third] = shuffled(random, ['smile', 'blind']);
    const last = PAIRS[weighted(random, T.pairs)];
    // The two in the middle: the one still to be met, and either two that
    // have been or nobody at all.
    const early = random() < 0.5;
    let middle = [];
    if (random() >= T.nobody) {
        const may = Object.keys(PAIRS).filter((name) => PAIRS[name] !== last && (!early || !PAIRS[name].includes(third)));
        // (The only two that have been met may be the two at the end.)
        middle = may.length ? PAIRS[weighted(random, Object.fromEntries(may.map((name) => [name, T.pairs[name]])))] : last;
    }
    return [['her'], [second], ...(early ? [middle, [third]] : [[third], middle]), last];
}

/** How she comes on each stretch that is hers, by its place in the walk. Her
 *  hand, the lightning and the breath are each once in a walk at the most. */
function entrancesOf(random, company, T) {
    const how = {};
    const hers = shuffled(random, company.map((who, i) => (i && who.includes('her') ? i : 0)).filter(Boolean));
    if (hers.includes(4) && random() < T.storm) how[4] = 'storm';
    const left = hers.filter((i) => !how[i]);
    for (const one of shuffled(random, ['hand', 'feint'])) if (left.length && random() < T[one]) how[left.pop()] = one;
    return how;
}

/** WHERE THE FLASHLIGHT STUTTERS (stutter.js), which is somewhere on every walk:
 *  the second stretch, more often than not, or one of the two after it. On one
 *  of hers it is how she comes, and on anybody else's she is only seen. (Not
 *  where she comes some other way already, and not with two others to come.) */
function stutterOn(random, company, how, T) {
    const may = (i) => !how[i] && (company[i].includes('her') || company[i].length < 2);
    const others = shuffled(random, [2, 3]);
    return (random() < T.stutter ? [1, ...others] : [...others, 1]).find(may);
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
    const how = entrancesOf(random, company, T);
    const shows = showsOf(random, company, T);
    const stutter = stutterOn(random, company, how, T);
    if (stutter !== undefined && company[stutter].includes('her')) how[stutter] = 'stutter';
    const legs = company.map((names, i) => {
        const figures = shuffled(random, names).map((who) => (who === 'her' && how[i] ? { who, how: how[i] } : { who }));
        // Her hand and the breath want nobody else about yet, and the
        // lightning takes so long that whoever else there is comes before it.
        const order = { hand: -1, feint: -1, stutter: -1, storm: 1 };
        figures.sort((a, b) => (order[a.how] || 0) - (order[b.how] || 0));
        if (i === stutter && how[i] !== 'stutter') figures.unshift({ who: 'her', how: 'glimpse' });
        else if (!figures.length && random() < T.sham) figures.push({ who: 'her', how: 'sham' });
        return { figures, shows: shows[i] };
    });
    return {
        hand, way, places: ways[way],
        // (The way home has nobody: it is homeward.js's.)
        legs: [...legs, { figures: [], shows: null }]
    };
}

/** The walk that was the same every time. It is what the rules are tested on,
 *  and `?trip=first` on a local address (qa.js). */
export const firstTrip = (W = WALK) => ({ hand: 1, way: 0, places: W.lantern.places, legs: W.legs });

/** Who is due on a stretch, with where and how far along settled for this go
 *  at it. (Whatever the walk has settled already is left as it is.) */
export function dueOn(trip, leg, seed, W = WALK) {
    const T = W.trip;
    const random = sourceOf(seed, 7013 + leg * 389);
    let from = 0;
    return trip.legs[leg].figures.map((one, i) => {
        const how = one.how || anyOf(random, leg ? T.how[one.who] : T.how.first);
        const range = !leg ? T.after.first : i ? T.after.next : T.after[how] || T.after.one;
        const after = one.after === undefined ? from + between(random, range) : one.after;
        from = after;
        return { who: one.who, how, after };
    });
}
