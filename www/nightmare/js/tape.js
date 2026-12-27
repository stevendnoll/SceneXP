// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * tape.js - the last few seconds of a walk, kept (2026-12-24). PURE.
 *
 * Steve: "Anything that helps the user generate cool content for social media
 * would be awesome", and of the visitor's own avatar, "maybe we just include
 * the avatar view in the share content?" The walk is played through the
 * visitor's own eyes, and most of what frightens them is behind them. So
 * nothing here records a picture. IT RECORDS WHERE EVERYBODY WAS, and what
 * was heard, and the same moments can then be drawn again FROM ANYWHERE
 * (trailcam.js), with the visitor in them.
 *
 * `long` seconds are kept, one look every `every`, and the closest call of
 * the walk besides (`note`), for somebody who gets home or only stops to
 * look: `before` seconds of it and `after`.
 *
 * NOTHING OF THE LAST OF IT IS EVER ON IT (`stop`). Steve, 2026-12-26: "the share
 * video spoils the last jump scare at the end". Whoever is sent one has not been
 * in that cabin yet.
 *
 * NOTHING LEAVES THE PAGE. It is a few hundred small lists in memory, gone
 * with the tab.
 */
import { clamp, flat } from './walkground.min.js';

export const TAPE = Object.freeze({ every: 0.05, long: 15, before: 7, after: 1.6, reach: 7, jump: 1.1 });

/** How good each thing is to see again, against the others. What she does
 *  while the light is out is the best of it: nobody has ever seen that. But
 *  for all three of them running (homeward.js), a step behind. (`hand` is
 *  hers over their flashlight: from the camera, she is there to be seen. So
 *  is she in the lightning, `storm`, and in a flashlight that will not stay
 *  on, `stutter`.) */
const WORTH = Object.freeze({ run: 1.6, relit: 1.35, hand: 1.36, storm: 1.5, stutter: 1.45, breath: 1.15, heard: 1, found: 0.95 });

const FIGURE = ['who', 'mode', 'x', 'z', 'yaw', 'look', 'lit', 'heat', 'walked', 'steps', 'mind', 'stoop'];
const LANTERN = ['lit', 'level', 'glow', 'progress'];
/** The weather (walkweather.js), and which of it runs on between two looks. */
const SKY = ['wind', 'gust', 'leaves', 'mist', 'cloud', 'rain', 'blown', 'clock', 'flash', 'bearing', 'wakes', 'sudden'];
const RUNS = ['wind', 'gust', 'leaves', 'mist', 'rain', 'blown', 'clock', 'flash'];
/** Whoever is out in the fog (shapes.js). */
const SHAPE = ['id', 'who', 'mode', 'x', 'z', 'yaw', 'walked', 'part'];
const some = (from, keys) => Object.fromEntries(keys.map((key) => [key, from[key]]));

/** How everything stands, `at` seconds. `more` is whatever else is wanted
 *  with it (the view's zoom, the score). */
export function snapOf(walk, at, more = {}) {
    const { me, torch } = walk;
    return {
        at, phase: walk.phase, by: walk.by, leg: walk.leg, time: walk.time, shows: Boolean(walk.show), door: walk.door === undefined ? 1 : walk.door,
        me: some(me, ['x', 'z', 'yaw', 'pitch', 'gone', 'pace']),
        torch: { on: torch.on, share: torch.share, flick: torch.flick, cover: torch.cover || 0, sway: torch.sway ? { ...torch.sway } : null },
        figures: Object.fromEntries(Object.entries(walk.figures).map(([who, figure]) => [who, some(figure, FIGURE)])),
        lanterns: walk.lanterns.map((one) => some(one, LANTERN)),
        shapes: { list: walk.shapes.list.map((one) => some(one, SHAPE)) },
        sky: some(walk.sky, SKY), prints: walk.prints,
        zoom: 1, dread: 0, depth: 0, held: 0, ...more
    };
}

const between = (a, b, k) => a + (b - a) * k;
const turned = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

/** A figure part way from one look to the next. ONE THAT IS SUDDENLY
 *  SOMEWHERE ELSE WAS NEVER IN BETWEEN: the smile goes a step at a time until
 *  the run home, and
 *  she has been put behind them in the dark. */
function figureBetween(a, b, k) {
    if (a.mode === 'away' || b.mode === 'away' || (a.who === 'smile' && a.mode !== 'running') || flat(a, b) > TAPE.jump) return a;
    return { ...a, x: between(a.x, b.x, k), z: between(a.z, b.z, k), yaw: turned(a.yaw, b.yaw, k), walked: between(a.walked, b.walked, k), stoop: between(a.stoop || 0, b.stoop || 0, k) };
}

/**
 * The walk as it stood `at` seconds, from a strip of tape: enough of one for
 * walkview.js to draw. Before it began it is as it began, and after, as it
 * ended.
 */
export function ghostAt(strip, at) {
    const { snaps, place } = strip;
    let i = snaps.length - 1;
    while (i > 0 && snaps[i].at > at) i -= 1;
    const a = snaps[i];
    const b = snaps[Math.min(i + 1, snaps.length - 1)];
    const k = b.at > a.at ? clamp((at - a.at) / (b.at - a.at), 0, 1) : 0;
    const figures = Object.fromEntries(Object.keys(a.figures).map((who) => [who, figureBetween(a.figures[who], b.figures[who], k)]));
    return {
        ...a, ...place, at, figures, her: figures.her,
        sky: { ...a.sky, ...Object.fromEntries(RUNS.map((key) => [key, between(a.sky[key], b.sky[key], k)])) },
        me: {
            x: between(a.me.x, b.me.x, k), z: between(a.me.z, b.me.z, k), yaw: turned(a.me.yaw, b.me.yaw, k),
            pitch: between(a.me.pitch, b.me.pitch, k), gone: between(a.me.gone, b.me.gone, k), pace: between(a.me.pace, b.me.pace, k)
        },
        lanterns: place.lanterns.map((one, n) => ({ ...one, ...a.lanterns[n], level: between(a.lanterns[n].level, b.lanterns[n].level, k) })),
        shapes: {
            list: a.shapes.list.map((one) => {
                const next = b.shapes.list.find(({ id }) => id === one.id);
                return next ? { ...one, x: between(one.x, next.x, k), z: between(one.z, next.z, k), yaw: turned(one.yaw, next.yaw, k), walked: between(one.walked, next.walked, k), part: between(one.part, next.part, k) } : one;
            })
        },
        show: a.shows, door: between(a.door, b.door, k)
    };
}

/**
 * The tape. `roll` a look at the walk as it goes, `hear` the cues as they are
 * played (audio.js's own, so they are the same sounds again), `hush` where
 * every sound was stopped, and `note` what happened, for the closest call.
 * `stop`, and it hears and sees nothing more until it is cleared.
 * `cut(from, to)` is a strip of it, `{ from, to, snaps, sounds, place }`, or
 * null, and `best()` the closest call: a strip with `mark`, `who` and `type`.
 */
export function createTape(T = TAPE) {
    let snaps = [];
    let sounds = [];
    let place = null;
    let pending = null;
    let best = null;
    let stopped = false;

    function cut(from, to) {
        const first = snaps.findIndex((one) => one.at >= from - T.every);
        if (first < 0 || !place) return null;
        const some = snaps.slice(first).filter((one) => one.at <= to + T.every);
        if (some.length < 2) return null;
        return { from: Math.max(from, some[0].at), to: Math.min(to, some[some.length - 1].at), snaps: some, sounds: sounds.filter((one) => one.at >= from && one.at <= to), place };
    }
    /** The one waiting for its last moments has had them. */
    function settle() {
        if (!pending) return;
        const strip = cut(pending.at - T.before, pending.at + T.after);
        if (strip && strip.to - strip.from > 2.5) best = { ...strip, mark: pending.at, who: pending.who, type: pending.type, score: pending.score };
        pending = null;
    }

    return {
        cut, settle,
        stop() { stopped = true; },
        roll(walk, at, more) {
            if (stopped) return;
            if (!place) place = { C: walk.C, W: walk.W, woods: walk.woods, lanterns: walk.lanterns.map(({ x, z, bearing }) => ({ x, z, bearing })) };
            const last = snaps[snaps.length - 1];
            // (The end of it is kept whenever it comes.)
            if (last && at - last.at < T.every - 1e-6 && walk.phase === last.phase) return;
            snaps.push(snapOf(walk, at, more));
            while (snaps[0].at < at - T.long) snaps.shift();
            while (sounds.length && sounds[0].at < at - T.long) sounds.shift();
            if (pending && at >= pending.at + T.after) settle();
        },
        hear(cues, at) { if (!stopped) for (const cue of cues) sounds.push({ at, cue }); },
        hush(at) { if (!stopped) sounds.push({ at, hush: true }); },
        /** Something happened, `gap` meters off. */
        note(type, who, gap, at) {
            const score = (WORTH[type] || 0) * (1 - gap / T.reach);
            if (stopped || !(score > 0.3) || (best && score <= best.score) || (pending && score <= pending.score)) return;
            pending = { type, who, at, score };
        },
        best: () => best,
        /** Begin again: the closest call as well, unless they are going on. */
        clear({ keep = false } = {}) {
            snaps = [];
            sounds = [];
            pending = null;
            stopped = false;
            // (AND THE LANTERNS ARE NOT WHERE THEY WERE, trip.js.)
            if (!keep) best = place = null;
        },
        length: () => snaps.length
    };
}
