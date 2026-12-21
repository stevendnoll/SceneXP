// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * pyre.js - what the sun does to them (2026-12-21). Pure: no three.js, no
 * DOM. The flames are drawn by pyreview.js and the figure goes black and
 * thin in watcherview.js `burn`. main.js steps all of it from here.
 *
 * Steve, of a night that is won: "could we have a better closing
 * animation? Maybe the sun comes up and any visible figures burst into
 * flames and then evaporate?" Until now the day came up over them and they
 * stood there, which was true to the rule (nothing moves in light) and was
 * nothing to watch.
 *
 * IT IS THE SAME RULE, ONE STEP ON. Light holds them, a flashlight kept on
 * one breaks it, one broken in the firelight goes to pieces in sparks
 * (night.js `burst`). The sun is all the light there is, on every one of
 * them at once, and they do not survive it. NOTHING OF ONE MOVES while it
 * burns: it stands where the light found it, it is alight, it is black,
 * it is thin, and it is gone.
 *
 * EVERY ONE OF THEM, not only the ones in the picture, so a visitor who
 * looks round finds the rest burning or gone. They catch one after
 * another, the one nearest the middle of the view first, so the first of
 * it is where the visitor is already looking.
 */

const TURN = Math.PI * 2;

function smooth(low, high, x) {
    const t = Math.max(0, Math.min(1, (x - low) / (high - low)));
    return t * t * (3 - 2 * t);
}

/** The smallest turn from one bearing to another, signed. */
function turnOf(a, b) {
    return Math.atan2(Math.sin(a - b), Math.cos(a - b));
}

/**
 * The order they catch in: for each figure, in the order given, its place
 * in the line (0 is first). `figures` are `{ x, z }` and `yaw` is where
 * the view points. Nearest the middle of the view first, and of two as far
 * round as each other, the nearer one.
 */
export function burnOrder(figures, yaw) {
    const ranked = figures.map((figure, i) => ({
        i,
        off: Math.abs(turnOf(Math.atan2(figure.x, -figure.z), yaw)),
        range: Math.hypot(figure.x, figure.z)
    })).sort((a, b) => (a.off - b.off) || (a.range - b.range) || (a.i - b.i));
    const places = figures.map(() => 0);
    ranked.forEach((one, place) => { places[one.i] = place; });
    return places;
}

/**
 * One of them, `t` seconds into the morning, that is `place` in the line.
 * `B` is the config's `ending.won.burn`. Returns:
 *
 *   since   seconds since it caught (negative before)
 *   lit     whether it has
 *   flame   how much fire is on it, 0 to 1: up within `catch`, and down
 *           again over `fade` once it has burned for `flame`
 *   char    how far it has gone from wood to ember to black, 0 to 1
 *   left    how much of it there is still to see, 1 to 0: all of it for
 *           nearly as long as it burns, and then it goes as the fire does
 *   over    whether there is nothing left of it
 */
export function burnAt(t, place, B) {
    const since = t - (B.from + place * B.gap);
    if (!(since >= 0)) return { since, lit: false, flame: 0, char: 0, left: 1, over: false };
    const end = B.flame + B.fade;
    return {
        since,
        lit: true,
        flame: smooth(0, B.catch, since) * (1 - smooth(B.flame, end, since)),
        char: smooth(B.catch * 0.5, B.flame * 0.8, since),
        // (It thinned from half way through its burning at first, and the
        // last half second of every fire stood on nothing.)
        left: 1 - smooth(B.flame * 0.85, end, since),
        over: since >= end
    };
}

/** When the last of `count` of them is gone, in seconds into the morning. */
export function burnEnd(count, B) {
    return count > 0 ? B.from + (count - 1) * B.gap + B.flame + B.fade : 0;
}

/**
 * One tongue of the fire on a figure: where it stands and how big it is,
 * `{ x, y, z, wide, tall, heat }`. `figure` is `{ x, z, size, seed }`
 * (and `y`, if it is stood under the ground), `index` which of its
 * `count` tongues this is, `flame` how much fire is on it (`burnAt`),
 * `t` the moment, `height` how tall a figure of size one is, and `B` the
 * config's `ending.won.burn`.
 *
 * They stand up its whole length, legs to head, a little off its middle
 * to one side and the other, and each one gutters at its own pace. For a
 * visitor who asks for less motion (`still`) they stand and do not
 * gutter. `heat` is 1 at the hottest and less as the fire dies.
 */
export function tongueAt(figure, index, count, flame, t, height, B, still = false) {
    const k = figure.size > 0 ? figure.size : 1;
    const seed = (figure.seed || 0) * 0.618 + index * 2.399;
    const up = (index + 0.35) / count;
    const round = seed * TURN;
    const off = 0.11 * k * (0.4 + 0.6 * Math.abs(Math.sin(seed * 5.1)));
    const gutter = still ? 0.85 : 0.72 + 0.28 * Math.sin(t * B.lick * TURN * (0.7 + 0.6 * Math.abs(Math.sin(seed * 3.3))) + seed * 9.7);
    const lean = still ? 0 : 0.03 * k * Math.sin(t * B.lick * 4.1 + seed * 4.4);
    return {
        x: figure.x + Math.cos(round) * off + lean,
        y: (figure.y || 0) + up * height * k * 0.9,
        z: figure.z + Math.sin(round) * off,
        wide: B.wide * k * (0.7 + 0.3 * flame),
        tall: B.tall * k * flame * gutter * (0.75 + 0.5 * up),
        heat: flame * (0.6 + 0.4 * gutter)
    };
}

/** How many sparks one of them has thrown `since` it caught: `sparks` at
 *  once, and `more` every `every` seconds while it burns. */
export function sparksBy(since, B) {
    if (!(since >= 0)) return 0;
    return B.sparks + Math.floor(Math.min(since, B.flame) / B.every) * B.more;
}
