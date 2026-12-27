// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * stir.js - THERE IS NEVER NOTHING (2026-12-25). PURE: no three.js and no DOM.
 *
 * Steve: "There are still some stretches in the game that seem boring. The
 * goal is for the user to feel tense and anxious the entire game." Timed over
 * twelve walks, somebody who lit the first lantern and walked on met nobody
 * for eighteen seconds, and more than half of the way to the fourth was gaps
 * of five seconds and over with nothing in them.
 *
 * So whenever nothing has happened for a few seconds (`WALK.stir.wait`),
 * something small does:
 *
 *   snap    a twig, off in the dark. IF THERE IS SOMEBODY OUT THERE WHO
 *           MOVES IN IT, IT IS THEM, and it is where they are.
 *   pace    SOMEBODY IS WALKING WHEN THEY WALK, off to one side and behind,
 *           and stops when they stop. (What is heard after that is
 *           follow.js's one footstep too many, and may be her.)
 *   dash    bare feet, across behind them, once a stretch
 *   stood   she is standing in the lightning, off to one side of the
 *           flashlight, and then it is dark, and she is not
 *
 *   murmur  LAUGHING, WHISPERING, SOMETHING BEING SUNG, out in the fog with
 *           nobody there (walkvoices.js `MURMURS`), all of them once before any
 *           is heard again. There is so long at the least between one and the
 *           next (`WALK.stir.hushes`): often enough to be waited for, and not
 *           to be got used to. If the smile is out there in the dark, it is
 *           the smile, and it is where it is.
 *
 * NONE OF THEM IS LOUD, AND NONE OF THEM CAN CATCH ANYBODY. Being frightened
 * is mostly waiting to be. The screams are where they were.
 *
 * AND NONE OF THEM IS IN THE WAY of what has to be listened to: not while
 * there is anybody near, or listening, or in the middle of something. (She
 * may be seen in the lightning then. That has no sound but the thunder.)
 */

import { flat, asideOf, lightsOf } from './walkground.min.js';
import { figureOf, isThere, gapOf, stand } from './walkers.min.js';
import { inCabin } from './cabin.min.js';
import { pointAt, standable, blocked } from './woods.min.js';
import { roomAt, rounds } from './homeward.min.js';
import { strike } from './walkweather.min.js';
import { MURMURS, SMILES, createPick } from './walkvoices.min.js';

const spread = (walk, [low, high]) => low + (high - low) * walk.random();

/** Nothing yet. `quiet` is how long there has been nothing, `wait` how long
 *  there may be, `last` what it was, and `going` one that is not over. */
export const stirOf = () => ({ quiet: 0, wait: 4, last: null, dashed: false, going: null, count: 0, stood: 0, asked: null, hushed: 4, until: 0, pick: null });

/** What there is no need to add to. */
const SOMETHING = new Set(['found', 'breath', 'heard', 'listen', 'stroke', 'calm', 'echo', 'hand', 'falter', 'seen', 'lit', 'gutter', 'fled', 'snap', 'pace', 'dash', 'murmur', 'blinked']);

/** Whether anybody's steps are to be listened for. */
function isAlone(walk) {
    const { figures: { her, smile, blind }, W: { echo: { clear } } } = walk;
    return !isThere(her) && (!isThere(smile) || gapOf(walk, smile) > clear.smile) && (!isThere(blind) || gapOf(walk, blind) > clear.blind);
}

/** Whether something else is being shown them. */
export const isShown = (walk) => Boolean(walk.show || walk.hand || walk.storm || walk.feint || walk.stutter || walk.cross || walk.last || walk.falter.left > 0);

/** Whether something else has the moment. */
function isBusy(walk) {
    const { figures: { her, blind }, W: { stir: Q } } = walk;
    // (Nobody hears anything of the woods from in the cabin, over a fire.)
    if (isShown(walk) || walk.echo.left !== null || inCabin(walk.me.x, walk.me.z, walk.woods.cabin)) return true;
    if (isThere(blind) && (blind.mind === 'hunt' || gapOf(walk, blind) < Q.clear)) return true;
    return her.mode === 'coming' && gapOf(walk, her) < Q.clear;
}

const KINDS = {
    snap: {
        begin(walk) {
            const { me, W: { stir: Q } } = walk;
            // (Whoever is out there and not in the light, the nearest first. Not
            // the smile: that does not move in the dark, and is not to be
            // heard to.)
            const [one] = Object.values(walk.figures).filter((figure) => figure.who !== 'smile' && isThere(figure) && !figure.lit && gapOf(walk, figure) < Q.carries).sort((a, b) => gapOf(walk, a) - gapOf(walk, b));
            const side = walk.random() < 0.5 ? -1 : 1;
            const at = one || roomAt(walk, me.yaw + side * spread(walk, Q.round), [[0, spread(walk, Q.off)], [0.2, Q.off[0]], [-0.2, Q.off[0]]], 0.1);
            // (Nor by accident is it where somebody is who it is not.)
            if (!at || (!one && Object.values(walk.figures).some((figure) => isThere(figure) && flat(figure, at) < 1))) return false;
            walk.events.push({ type: 'snap', who: one ? one.who : null, x: at.x, z: at.z, gap: flat(at, me) });
            return true;
        }
    },
    pace: {
        begin(walk) {
            const { me, stir, W: { stir: Q } } = walk;
            if (me.pace < 1 || !isAlone(walk) || walk.W.sky.legs[walk.leg].pours) return false;
            stir.going = { kind: 'pace', side: walk.random() < 0.5 ? -1 : 1, left: Math.round(spread(walk, Q.steps)), beat: null };
            walk.echo.walked = 0;
            return true;
        },
        step(walk, going, dt) {
            const { me, W: { stir: Q } } = walk;
            // THEY STOP, AND SO DOES IT, a moment late.
            if (me.pace < 0.4 || !isAlone(walk)) {
                if (isAlone(walk) && walk.echo.left === null) walk.echo.left = spread(walk, walk.W.echo.beat);
                return true;
            }
            if (going.beat === null && walk.events.some(({ type }) => type === 'mine')) going.beat = Q.late;
            if (going.beat === null) return false;
            going.beat -= dt;
            if (going.beat > 0) return false;
            going.beat = null;
            const way = pointAt(me.yaw + going.side * Q.beside[0], Q.beside[1]);
            const at = { x: me.x + way.x, z: me.z + way.z };
            // (Turned on, there is nobody there to have been walking.)
            if (asideOf(walk, at) < walk.W.torch.angle) return true;
            walk.events.push({ type: 'pace', who: null, x: at.x, z: at.z, gap: flat(at, me), first: !going.begun });
            going.begun = true;
            going.left -= 1;
            return going.left <= 0;
        }
    },
    dash: {
        begin(walk) {
            const { me, stir } = walk;
            if (stir.dashed || !isAlone(walk) || walk.W.sky.legs[walk.leg].pours) return false;
            stir.dashed = true;
            stir.going = { kind: 'dash', side: walk.random() < 0.5 ? -1 : 1, time: 0, count: 0, from: { x: me.x, z: me.z }, yaw: me.yaw };
            return true;
        },
        step(walk, going, dt) {
            const { me, W: { stir: Q } } = walk;
            going.time += dt;
            if (going.time < going.count * Q.every) return false;
            // Across behind where they were, from one side to the other.
            const k = going.count / (Q.feet - 1) * 2 - 1;
            const [back, over] = [pointAt(going.yaw + Math.PI, Q.across[0]), pointAt(going.yaw + 90 * Math.PI / 180, Q.across[1] * k * going.side)];
            const at = { x: going.from.x + back.x + over.x, z: going.from.z + back.z + over.z };
            walk.events.push({ type: 'dash', who: null, x: at.x, z: at.z, gap: flat(at, me), first: going.count === 0 });
            going.count += 1;
            return going.count >= Q.feet;
        }
    },
    murmur: {
        begin(walk, half) {
            const { me, stir, sky, figures: { smile, blind }, W: { stir: Q } } = walk;
            // (Nobody in the picture, and not the one that has to be listened to.
            // Nor while everything has stopped: that is a quiet to be heard.)
            if (stir.hushed > 0 || sky.calm > 0 || !isAlone(walk) || isThere(blind)) return false;
            const its = isThere(smile);
            if (its && (smile.lit || asideOf(walk, smile) < half)) return false;
            // (Nor over the first breath of whoever is about to come.)
            if (walk.lantern && flat(me, walk.goal) < Q.leaves) return false;
            if (!stir.pick) stir.pick = createPick(walk.random);
            const one = stir.pick(its ? SMILES : MURMURS);
            const side = walk.random() < 0.5 ? -1 : 1;
            const [aside, range] = [Math.max(half + Q.margin, spread(walk, one.round)), spread(walk, one.off)];
            const place = (way) => {
                const { x, z } = pointAt(me.yaw + aside * way, range);
                return { x: me.x + x, z: me.z + z };
            };
            const at = its ? { x: smile.x, z: smile.z } : place(side);
            const second = one.again && !its ? place(-side) : null;
            stir.hushed = spread(walk, Q.hushes);
            stir.until = walk.time + Q.lasts + (second ? one.again.after : 0);
            walk.events.push({ type: 'murmur', name: one.name, who: its ? 'smile' : null, x: at.x, z: at.z, gap: flat(at, me), second });
            return true;
        },
        step: () => true
    },
    stood: {
        begin(walk, half) {
            const { me, her, stir, woods, W } = walk;
            const Q = W.stir;
            if (!W.sky.legs[walk.leg].strokes || isThere(her) || walk.visit || !walk.ready('her') || walk.due.some((one) => one.who === 'her')) return false;
            // Outside of the flashlight, and inside of the picture. (On a
            // phone held upright there may be no such place.)
            const [least, most] = [W.torch.angle + Q.margin, half * 0.85];
            if (most < least) return false;
            const lights = lightsOf(walk, W.her.clear);
            const side = walk.random() < 0.5 ? -1 : 1;
            const wide = [0.2, 0.5, 0.8, 0].map((k) => least + (most - least) * k);
            const at = rounds(wide.flatMap((aside) => [aside * side, -aside * side]), Q.stands).map(([aside, range]) => {
                const way = pointAt(me.yaw + aside, range);
                return { x: me.x + way.x, z: me.z + way.z };
            }).find((spot) => Math.hypot(spot.x, spot.z) < W.me.most && standable(spot.x, spot.z, woods, 0.3)
                && !lights.some((light) => flat(spot, light) < light.radius)
                && [0.25, 0, -0.25].every((x) => !blocked({ x: me.x, y: W.eye, z: me.z }, { x: spot.x + Math.cos(me.yaw) * x, y: 1.4, z: spot.z + Math.sin(me.yaw) * x }, woods)));
            if (!at || !strike(walk, { aside: half * 0.5, distance: spread(walk, W.sky.strokes.distance) })) return false;
            stand(walk, her, at, 'shown');
            her.look = 0;
            stir.going = { kind: 'stood', time: 0 };
            walk.events.push({ type: 'stood', who: 'her', x: at.x, z: at.z, gap: gapOf(walk, her) });
            return true;
        },
        step(walk, going, dt) {
            const { her, sky, W: { storm: Q } } = walk;
            going.time += dt;
            // (SHE IS NOT SEEN TO GO, strikes.js.)
            if (going.time < Q.shown || (sky.flash > 0.03 && going.time < Q.most)) return false;
            if (her.mode === 'shown') Object.assign(her, figureOf('her'));
            return true;
        }
    }
};

/** A moment of it. `half` is how far to each side the picture goes. */
export function stepStir(walk, { half = 0.6 } = {}, dt) {
    const { stir, W: { stir: Q } } = walk;
    stir.hushed -= dt;
    if (stir.going) {
        if (KINDS[stir.going.kind].step(walk, stir.going, dt)) stir.going = null;
        stir.quiet = 0;
        return;
    }
    const some = walk.events.some(({ type, gap }) => SOMETHING.has(type) || (type === 'step' && gap < Q.carries / 2));
    stir.quiet = some ? 0 : stir.quiet + dt;
    // A STROKE OF LIGHTNING THAT HAS NOBODY TO SHOW is given her. (The first
    // is, and then most of them: or it would be known who is in it. SHE MAKES
    // NO SOUND, so it may be while the one with no eyes is beside them, and
    // they are standing still for that.)
    const { strikeAt, clock } = walk.sky;
    if (strikeAt !== null && strikeAt !== stir.asked && clock > strikeAt + Q.lets && !isShown(walk)) {
        stir.asked = strikeAt;
        if ((stir.stood === 0 || walk.random() < Q.often) && KINDS.stood.begin(walk, half)) {
            stir.stood += 1;
            Object.assign(stir, { quiet: 0, last: 'stood', count: stir.count + 1 });
            return;
        }
    }
    // A VOICE DOES NOT WAIT FOR AS LONG AS THE REST. (It is ten to seventeen
    // seconds from one lantern to the next. Taking its turn with the twigs
    // there were none, in forty walks of a stretch.)
    if (stir.quiet > Q.soon && !isBusy(walk) && KINDS.murmur.begin(walk, half)) {
        Object.assign(stir, { quiet: 0, wait: spread(walk, Q.wait), last: 'murmur', count: stir.count + 1 });
        return;
    }
    if (stir.quiet < stir.wait || isBusy(walk)) return;
    // Never the same one twice running, if there is another.
    const names = ['snap', 'pace', 'dash'].filter((name) => name !== stir.last);
    for (let i = names.length - 1; i > 0; i--) {
        const j = Math.floor(walk.random() * (i + 1));
        [names[i], names[j]] = [names[j], names[i]];
    }
    const name = [...names, 'snap'].find((one) => KINDS[one].begin(walk, half));
    // (Nowhere for any of them: and it is not looked for every frame.)
    stir.quiet = name ? 0 : stir.wait - 0.5;
    if (!name) return;
    Object.assign(stir, { last: name, wait: spread(walk, Q.wait), count: stir.count + 1 });
}
