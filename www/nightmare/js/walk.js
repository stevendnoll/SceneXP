// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * walk.js - THE WALKING PROTOTYPE (2026-12-24): what happens when a visitor
 * leaves the fire. PURE: no three.js and no DOM.
 *
 * Steve, of the game as it stands: "it just isn't scary. And it still feels
 * kind of boring." It is played sitting down, everything comes to the seat,
 * and every one of them is met the same way. So here the visitor gets up.
 * There is one lantern out in the trees to light, and one figure (the wet
 * hair, stranger.js), and then the way back. It is at a local address
 * (`?walk`, qa.js), and the game itself is as it was.
 *
 * THE ONE RULE IS THE GAME'S: SHE MOVES ONLY IN THE DARK. While any light is
 * on her, the flashlight's, the fire's or the lantern's, she does not move
 * at all. Nothing gets rid of her. What makes it hard is that the light is
 * wanted elsewhere: to see the way, and on the lantern, which takes a few
 * seconds to light with one's back to the woods.
 *
 * THE RULE AND THE PICTURE ARE STILL ONE THING. The light on her is light.js's
 * own, moved to where the visitor stands (`beamOn`), and a trunk between the
 * flashlight and her shelters her in both.
 *
 * SHE GOES ROUND BEHIND. In the dark she does not come straight on: she
 * makes for a place at the visitor's back, so whoever looks away from her
 * and looks again finds nobody there.
 *
 * SHE GIVES ONE WARNING. Coming up in the dark she stops a moment, near
 * enough to be heard breathing, and that is the time to turn round.
 *
 * SHE DOES NOT COME INTO THE LIGHT of the fire or a lit lantern. She stands
 * at the edge of it.
 *
 * Units are meters and radians, the fire is where the config has it, and a
 * yaw is measured from straight ahead (-z), positive to the right.
 */

import { seeded, pointAt, bearingOf, standable, blocked, sightAt, tentHeightAt, turnBetween } from './woods.min.js';
import { beamAt, torchPlace, circleOf, fireAt, distanceAttenuation, aimDirection } from './light.min.js';

const DEG = Math.PI / 180;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const mix = (a, b, t) => a + (b - a) * t;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * THE NUMBERS OF IT.
 *   woods    whole trees as far as a visitor can walk, and the bushes, which
 *            are flat pictures that face the seat, kept beyond that.
 *   torch    a wider beam with a softer edge than the seat's, and `fill`
 *            the night's own light: enough to walk by, and enough that
 *            something pale out of the beam is almost there.
 *   me       `pace` in meters a second, `back` and `side` the share of it
 *            going backward and sideways, `body` how wide, `stride` from
 *            step to step, `most` how far out the woods let anybody go.
 *   lantern  how far out it hangs, how near and how nearly faced it must be
 *            to light, how many seconds that takes, and the circle it lights.
 *   her      `from` how far from the fire the visitor is before she is
 *            anywhere at all. `pace` as she begins and once she has been
 *            coming for `eager` seconds. `grace` the moment of dark she
 *            lets pass. `breath` the pause that is the warning, inside
 *            `near`. `touch` is near enough.
 *   falter   the flashlight goes out once each way, for `out` seconds, when
 *            she has been held in it for `after`. She is nearer when it
 *            comes back, and never nearer than `stop`.
 */
export const WALK = Object.freeze({
    fuel: 0.8,
    woods: { near: { to: 46, count: 235, spacing: 2.8 }, far: { to: 64, count: 60, spacing: 4.8 }, shrubs: 50 },
    eye: 1.6,
    // Beside the seat, clear of the woodpile. They begin faced between the
    // fire and the lantern, with both in the picture.
    start: { x: 1.3, z: 1.1 },
    torch: { angle: 17 * DEG, penumbra: 0.6 }, fill: 0.16,
    me: { pace: 1.55, back: 0.66, side: 0.8, ease: 7, body: 0.26, stride: 0.68, most: 43 },
    lantern: { bearing: 36 * DEG, search: 40 * DEG, range: [33, 37], high: 1.32, reach: 1.9, view: 26 * DEG, seconds: 3.6, circle: 6.5, body: 0.2 },
    home: 3.3,
    her: {
        from: 8.5, first: { range: [8, 12], aside: [20 * DEG, 36 * DEG], back: [0.38, 0.62] }, waits: 8,
        pace: [1.35, 2.05], eager: 40, grace: 0.4, step: 0.58, body: 0.24, round: 6,
        near: 2.7, breath: 1.5, again: 5.5, touch: 0.85, clear: 0.45,
        looks: [8.5, 3.3]
    },
    falter: { after: 2.1, from: 2.6, to: 8.5, out: 0.85, pace: 6, stop: 1.7 },
    // What the flashlight is turned down to for what it is on: all of it at
    // `far` meters and beyond, `least` of it at arm's length.
    dim: { far: 6, curve: 0.85, least: 0.13, rate: 5 }
});

/** The config as the walk has it: standing up, and with trees all the way. */
export function walkRules(config, W = WALK) {
    const S = config.sound;
    return {
        ...config,
        seat: { ...config.seat, eyeHeight: W.eye },
        torch: { ...config.torch, ...W.torch },
        night: { ...config.night, fill: { ...config.night.fill, intensity: W.fill } },
        woods: {
            ...config.woods, near: W.woods.near, far: W.woods.far,
            shrubs: { ...config.woods.shrubs, from: W.woods.shrubs }
        },
        // THE HIGH NOTE IS TO BE HEARD HERE (Steve could not hear it in the
        // game). Away from the fire there is little over it, and it is at
        // most as loud as a full fire is.
        sound: { ...S, score: { ...S.score, whine: { ...S.score.whine, level: S.score.whine.level * 1.75, swell: 0.7 } } }
    };
}

// ---- The place ------------------------------------------------------------------

/**
 * Where the lantern hangs: as near the wanted bearing as these woods allow
 * it to be seen from where the visitor begins, with room to stand round it.
 */
export function lanternSpot(woods, W = WALK) {
    const L = W.lantern;
    for (let off = 0; off <= L.search; off += 0.5 * DEG) {
        for (const side of off ? [1, -1] : [1]) {
            const bearing = L.bearing + side * off;
            for (let range = L.range[0]; range <= L.range[1]; range += 0.5) {
                const spot = pointAt(bearing, range);
                if (!standable(spot.x, spot.z, woods, 1.1)) continue;
                // (A hand's width to each side too, or it is seen by a sliver.)
                if ([-0.25, 0, 0.25].every((aside) => !blocked(
                    { ...W.start, y: W.eye },
                    { x: spot.x + Math.cos(bearing) * aside, y: L.high, z: spot.z + Math.sin(bearing) * aside }, woods
                ))) return { ...spot, bearing, range };
            }
        }
    }
    const spot = pointAt(L.bearing, L.range[0]);
    return { ...spot, bearing: L.bearing, range: L.range[0] };
}

/** Move a round body out of whatever solid thing it is in. */
function pushOut(at, body, woods, solids) {
    for (const solid of [...solids, ...woods.trunks]) {
        const dx = at.x - solid.x;
        const dz = at.z - solid.z;
        const least = solid.radius + body;
        const d = Math.hypot(dx, dz);
        if (d >= least) continue;
        const k = d > 1e-6 ? least / d : 0;
        at.x = k ? solid.x + dx * k : solid.x + least;
        at.z = k ? solid.z + dz * k : solid.z;
    }
    return at;
}

/** A step from one place toward another: round the trunks, and not into the
 *  tent. */
function moved(from, dx, dz, body, woods, solids) {
    const at = pushOut({ x: from.x + dx, z: from.z + dz }, body, woods, solids);
    if (tentHeightAt(at.x, at.z, woods.tent) > 0) return { x: from.x, z: from.z };
    return at;
}

// ---- The light on her --------------------------------------------------------------

/** The lit lantern's lamp, as three.js's PointLight takes it: what makes its
 *  light at the edge of its circle exactly the holding level. */
export function lanternIntensity(C, W = WALK) {
    return C.light.hold / distanceAttenuation(W.lantern.circle, C.brand.cutoff, C.brand.decay);
}

/** The flashlight's light at a point, from wherever the visitor stands:
 *  light.js's own beam, with the point brought to its seat, and whatever
 *  stands between. */
export function beamOn(point, me, torch, C, woods) {
    if (!torch.on || !(torch.share > 0)) return 0;
    const view = { yaw: me.yaw, pitch: me.pitch, sway: torch.sway };
    const light = beamAt({ x: point.x - me.x, y: point.y, z: point.z - me.z }, view, C);
    if (!(light > 0)) return 0;
    const hand = torchPlace(me.yaw, me.pitch, C);
    if (C.torch.cover && blocked({ x: hand.x + me.x, y: hand.y, z: hand.z + me.z }, point, woods)) return 0;
    return light * torch.share;
}

/** The places on her a light is measured at: her head, both shoulders, her
 *  hands and her feet. */
export function pointsOf(her) {
    const across = { x: Math.cos(her.yaw) * 0.17, z: Math.sin(her.yaw) * 0.17 };
    const at = (y, side) => ({ x: her.x + across.x * side, y, z: her.z + across.z * side });
    return [at(1.58, 0), at(1.32, 1), at(1.32, -1), at(0.86, 1.2), at(0.86, -1.2), at(0.3, 0)];
}

/** Whether there is light enough on her to hold her where she is. */
export function isLit(walk, her = walk.her) {
    const { C, W, woods, me, torch, lantern } = walk;
    return pointsOf(her).some((point) => {
        let light = fireAt(point, W.fuel, C);
        if (lantern.level > 0) {
            const off = Math.hypot(point.x - lantern.x, point.y - W.lantern.high, point.z - lantern.z);
            light += lanternIntensity(C, W) * lantern.level * distanceAttenuation(off, C.brand.cutoff, C.brand.decay);
        }
        return light + beamOn(point, me, torch, C, woods) >= C.light.hold;
    });
}

/** The circles of light she stays out of: `[{ x, z, radius }]`. */
function lights(walk) {
    const { C, W, lantern } = walk;
    const list = [{ x: C.fire.at.x, z: C.fire.at.z, radius: circleOf(W.fuel, C) + W.her.clear }];
    if (lantern.level > 0) list.push({ x: lantern.x, z: lantern.z, radius: W.lantern.circle + W.her.clear });
    return list;
}

// ---- A walk -----------------------------------------------------------------------

/**
 * A walk, about to begin. `phase` is `walking`, `caught` or `home`, and
 * `leg` is `out` until the lantern is lit and `back` after. `me` is the
 * visitor and `her` is her: `mode` is `away` (nowhere), `waiting` (standing
 * where she will be found), `coming`, `shown` (in the lantern's light) or
 * `gone`. `woods` is woods.js's, built from `walkRules`.
 */
export function createWalk(woods, C, { seed = 1, W = WALK } = {}) {
    const spot = lanternSpot(woods, W);
    const solids = [
        { x: C.fire.at.x, z: C.fire.at.z, radius: 0.62 },
        ...(woods.props || []),
        { x: spot.x, z: spot.z, radius: W.lantern.body }
    ];
    return {
        C, W, woods, solids, random: seeded(seed),
        phase: 'walking', leg: 'out', time: 0, legTime: 0,
        me: { ...W.start, yaw: spot.bearing * 0.22, pitch: 0, vx: 0, vz: 0, gone: 0, steps: 0, pace: 0 },
        torch: { on: true, share: 1, sway: null },
        lantern: { ...spot, lit: false, level: 0, progress: 0, ready: false, dip: 0 },
        her: {
            mode: 'away', x: 0, z: 0, yaw: 0, look: 0, lit: false, litFor: 0, darkFor: 0, seen: 0, wait: 0, coming: 0,
            breath: null, walked: 0, steps: 0, hurry: 0
        },
        falter: { left: 0, used: { out: false, back: false } },
        warned: false, events: []
    };
}

/** How far she is from the visitor, or Infinity if she is nowhere. */
export function gapOf(walk) {
    return walk.her.mode === 'away' || walk.her.mode === 'gone' ? Infinity : flat(walk.her, walk.me);
}

/** How far to one side of the view a ground point is, in radians. */
export function asideOf(walk, at) {
    return turnBetween(bearingOf(at.x - walk.me.x, at.z - walk.me.z), walk.me.yaw);
}

/** Whether somewhere will do for her to be found standing: open ground, in
 *  plain sight, dark, and not in the light as she is put there. */
function willDo(walk, at) {
    const { C, W, woods, me } = walk;
    if (!standable(at.x, at.z, woods, 0.4)) return false;
    if (lights(walk).some((light) => flat(at, light) < light.radius + 0.6)) return false;
    if (flat(at, walk.lantern) < 1.5) return false;
    const there = { ...walk.her, ...at, yaw: bearingOf(at.x - me.x, at.z - me.z) };
    if (isLit(walk, there)) return false;
    const eye = { x: me.x, y: C.seat.eyeHeight, z: me.z };
    const hidden = blocked(eye, { x: at.x, y: W.eye - 0.1, z: at.z }, woods);
    // Coming back, the way is straight ahead and lit. There a tree will do
    // to have been standing behind.
    if (walk.leg === 'back' && hidden) return true;
    return !hidden && asideOf(walk, at) > W.torch.angle + 1.5 * DEG;
}

function stand(walk, at, mode) {
    Object.assign(walk.her, { x: at.x, z: at.z, mode, wait: 0, litFor: 0, darkFor: 0, coming: 0, breath: null, lit: false, look: 0 });
    face(walk);
}

/** She faces whoever she is coming for. */
function face(walk) {
    const { her, me } = walk;
    her.yaw = bearingOf(me.x - her.x, me.z - her.z);
}

/** Put her where she will be found: on the way out a little to one side of
 *  where the visitor is going, and on the way back in the way. */
function place(walk) {
    const { W, me, lantern, random, leg } = walk;
    const fire = walk.C.fire.at;
    const F = W.her.first;
    for (let i = 0; i < 40; i++) {
        let at;
        if (leg === 'out') {
            const toward = bearingOf(lantern.x - me.x, lantern.z - me.z);
            const aside = mix(F.aside[0], F.aside[1], random()) * (random() < 0.5 ? -1 : 1);
            const spot = pointAt(toward + aside, mix(F.range[0], F.range[1], random()));
            at = { x: me.x + spot.x, z: me.z + spot.z };
        } else {
            const k = mix(F.back[0], F.back[1], random());
            const off = (random() - 0.5) * 5;
            const run = bearingOf(fire.x - lantern.x, fire.z - lantern.z);
            at = {
                x: mix(lantern.x, fire.x, k) + Math.cos(run) * off,
                z: mix(lantern.z, fire.z, k) + Math.sin(run) * off
            };
            if (flat(at, me) < 7) continue;
        }
        if (Math.hypot(at.x, at.z) < W.me.most && willDo(walk, at)) {
            stand(walk, at, 'waiting');
            return true;
        }
    }
    return false;
}

// ---- A moment of it ---------------------------------------------------------------

/** The visitor, one step on. `input` is `{ forward, side }`, -1 to 1 each. */
function stepMe(walk, input, dt) {
    const { me, her, W, woods } = walk;
    const M = W.me;
    // (Nobody walks through her.)
    const solids = Number.isFinite(gapOf(walk)) ? [...walk.solids, { x: her.x, z: her.z, radius: 0.36 }] : walk.solids;
    let f = clamp(input.forward || 0, -1, 1);
    let s = clamp(input.side || 0, -1, 1);
    const l = Math.hypot(f, s);
    if (l > 1) { f /= l; s /= l; }
    const ahead = f * M.pace * (f < 0 ? M.back : 1);
    const aside = s * M.pace * M.side;
    const want = {
        x: Math.sin(me.yaw) * ahead + Math.cos(me.yaw) * aside,
        z: -Math.cos(me.yaw) * ahead + Math.sin(me.yaw) * aside
    };
    const k = 1 - Math.exp(-M.ease * dt);
    me.vx += (want.x - me.vx) * k;
    me.vz += (want.z - me.vz) * k;
    const at = moved(me, me.vx * dt, me.vz * dt, M.body, woods, solids);
    const out = Math.hypot(at.x, at.z);
    if (out > M.most) { at.x *= M.most / out; at.z *= M.most / out; }
    const went = flat(at, me);
    me.x = at.x;
    me.z = at.z;
    me.pace = dt > 0 ? went / dt : 0;
    me.gone += went;
    if (me.gone >= (me.steps + 1) * M.stride) {
        me.steps = Math.floor(me.gone / M.stride);
        walk.events.push({ type: 'mine' });
    }
}

/** The flashlight, turned down for whatever is near in front of it (an eye
 *  does the same), and out altogether while it falters. */
function stepTorch(walk, dt) {
    const { torch, falter, me, her, W, woods, lantern } = walk;
    if (falter.left > 0) {
        falter.left = Math.max(0, falter.left - dt);
        torch.on = false;
        if (falter.left > 0) return;
        torch.on = true;
        walk.events.push({ type: 'relit' });
    }
    const D = W.dim;
    const local = { trunks: woods.trunks.filter((t) => flat(t, me) < D.far + 1).map((t) => ({ ...t, x: t.x - me.x, z: t.z - me.z })) };
    let near = Math.min(...[-0.1, 0, 0.1].map((off) => sightAt(me.yaw + off, local, D.far)));
    for (const thing of [lantern, ...(gapOf(walk) < D.far ? [her] : [])]) {
        if (asideOf(walk, thing) < 16 * DEG) near = Math.min(near, Math.max(0, flat(thing, me) - 0.15));
    }
    const share = clamp((near / D.far) ** D.curve, D.least, 1);
    torch.share += (share - torch.share) * (1 - Math.exp(-D.rate * dt));
}

/** The lantern: whether it can be lit from here, and how far that has got. */
function stepLantern(walk, input, dt) {
    const { lantern, me, W } = walk;
    const L = W.lantern;
    lantern.ready = !lantern.lit && flat(lantern, me) < L.reach && asideOf(walk, lantern) < L.view;
    if (lantern.ready && input.act) {
        lantern.progress = Math.min(1, lantern.progress + dt / L.seconds);
        if (lantern.progress >= 1) {
            lantern.lit = true;
            lantern.ready = false;
            walk.leg = 'back';
            walk.legTime = 0;
            walk.events.push({ type: 'lit' });
            reveal(walk);
        }
    }
    if (!lantern.lit) return;
    if (lantern.dip > 0) lantern.dip = Math.max(0, lantern.dip - dt);
    const want = lantern.dip > 0 ? 0 : 1;
    lantern.level += (want - lantern.level) * (1 - Math.exp(-(want ? 5 : 30) * dt));
    if (lantern.level < 0.02 && !want) lantern.level = 0;
}

/** THE LANTERN SHOWS HER: as it comes up she is already standing in its
 *  light, behind whoever lit it. (If she was nowhere, nobody is.) */
function reveal(walk) {
    const { her, me, lantern, woods, W } = walk;
    if (her.mode === 'away') { her.mode = 'gone'; return; }
    for (const range of [3.4, 2.9, 3.9, 2.4]) for (const off of [0, 0.25, -0.25, 0.5, -0.5, 0.8, -0.8]) {
        const spot = pointAt(me.yaw + Math.PI + off, range);
        const at = { x: me.x + spot.x, z: me.z + spot.z };
        if (!standable(at.x, at.z, woods, 0.3) || flat(at, lantern) > W.lantern.circle - 0.3) continue;
        stand(walk, at, 'shown');
        her.look = 1;
        return;
    }
    her.mode = 'gone';
}

/** Her, one step on. */
function stepHer(walk, dt) {
    const { her, me, W, C, woods, solids, falter, lantern } = walk;
    const H = W.her;
    if (her.mode === 'away' || her.mode === 'gone') {
        her.lit = false;
        const home = flat(me, C.fire.at);
        // On the way back she waits until the lantern is left behind.
        const due = walk.leg === 'out' ? home > H.from : walk.legTime > 3;
        if (due && walk.time >= her.wait) {
            // (Not a search every frame.)
            her.wait = walk.time + 0.25;
            place(walk);
        }
        return;
    }
    const was = her.lit;
    her.lit = isLit(walk);
    const gap = flat(her, me);
    if (her.lit) {
        her.litFor += dt;
        her.darkFor = 0;
        if (!was) walk.events.push({ type: 'found', gap, first: her.seen === 0, x: her.x, z: her.z });
        her.seen += dt;
    } else {
        her.darkFor += dt;
        her.litFor = 0;
    }

    if (her.mode === 'shown') {
        // In the lantern's light, until she has been seen and looked away
        // from. Then the flame goes down, and in that moment she goes.
        her.wait += dt;
        if (asideOf(walk, her) < 28 * DEG) her.met = (her.met || 0) + dt;
        const turned = her.met > 0.5 && asideOf(walk, her) > 55 * DEG;
        if (lantern.dip > 0) {
            if (lantern.level === 0) {
                walk.events.push({ type: 'fled', x: her.x, z: her.z });
                her.mode = 'gone';
                her.wait = walk.time + 0.4;
            }
        } else if (turned || her.wait > 14) {
            lantern.dip = 0.55;
            walk.events.push({ type: 'gutter' });
        }
        return;
    }

    // THE FLASHLIGHT FALTERS, once each way, while she is held in it.
    const Q = W.falter;
    if (her.lit && !falter.used[walk.leg] && her.litFor > Q.after && gap > Q.from && gap < Q.to && asideOf(walk, her) < 16 * DEG) {
        falter.used[walk.leg] = true;
        falter.left = Q.out;
        walk.torch.on = false;
        her.mode = 'coming';
        her.hurry = Q.out;
        her.darkFor = H.grace;
        walk.events.push({ type: 'falter' });
        return;
    }

    if (her.mode === 'waiting') {
        her.wait += dt;
        if (!her.lit) face(walk);
        if ((her.seen > 0.2 && !her.lit && her.darkFor > 0.7) || her.wait > H.waits) her.mode = 'coming';
        return;
    }
    if (her.lit) return;

    // IN THE DARK.
    face(walk);
    her.coming += dt;
    const hurried = her.hurry > 0;
    her.hurry = Math.max(0, her.hurry - dt);
    if (!hurried) her.look = gap > H.looks[0] ? 0 : gap > H.looks[1] ? 1 : 2;
    else her.look = gap > H.looks[1] ? 1 : 2;
    if (her.darkFor < H.grace) return;
    if (gap > H.again) her.breath = null;
    if (hurried && gap <= Q.stop) return;
    if (!hurried && gap < H.near) {
        if (her.breath === null) {
            her.breath = H.breath;
            walk.events.push({ type: 'breath', x: her.x, z: her.z, gap });
        }
        if (her.breath > 0) {
            her.breath = Math.max(0, her.breath - dt);
            return;
        }
    }
    let pace = mix(H.pace[0], H.pace[1], clamp(her.coming / H.eager + (walk.leg === 'back' ? 0.45 : 0), 0, 1));
    if (hurried) pace = Q.pace;
    // Round behind, and straight on once she is near.
    const behind = aimDirection(me.yaw, 0);
    const wide = hurried || gap < 4 ? 0 : Math.min(gap * 0.55, H.round);
    const goal = { x: me.x - behind.x * wide, z: me.z - behind.z * wide };
    const way = bearingOf(goal.x - her.x, goal.z - her.z);
    const far = Math.min(pace * dt, hurried ? Math.max(0, gap - Q.stop) : gap);
    const at = moved(her, Math.sin(way) * far, -Math.cos(way) * far, H.body, woods, solids);
    // Not into the light.
    for (const light of lights(walk)) {
        const off = flat(at, light);
        if (off >= light.radius) continue;
        const k = off > 1e-6 ? light.radius / off : 0;
        at.x = k ? light.x + (at.x - light.x) * k : light.x + light.radius;
        at.z = k ? light.z + (at.z - light.z) * k : light.z;
    }
    // (Put out of a light all at once she would be seen to jump.)
    const went = flat(at, her);
    const most = Math.max(far, 0) * 1.6 + 1e-6;
    const k = went > most ? most / went : 1;
    her.x += (at.x - her.x) * k;
    her.z += (at.z - her.z) * k;
    face(walk);
    her.walked += went * k;
    if (her.walked >= (her.steps + 1) * H.step) {
        her.steps = Math.floor(her.walked / H.step);
        walk.events.push({ type: 'step', x: her.x, z: her.z, gap: flat(her, me), run: hurried });
    }
    if (flat(her, me) < H.touch) {
        walk.phase = 'caught';
        her.look = 2;
        walk.events.push({ type: 'caught' });
    }
}

/**
 * One moment of the walk, `dt` seconds on. `view` is where the visitor is
 * looking (`{ yaw, pitch }`) and how the hand has the beam (`sway`), and
 * `input` what is held: `{ forward, side, act }`. Returns what happened, as
 * a list of `{ type, ... }`: `mine` and `step` (a footstep, the visitor's
 * and hers), `found` (a light has come onto her), `breath`, `falter`,
 * `relit`, `lit` (the lantern), `gutter`, `fled`, `caught` and `home`.
 */
export function stepWalk(walk, view, input, dt) {
    walk.events = [];
    walk.me.yaw = view.yaw;
    walk.me.pitch = view.pitch;
    walk.torch.sway = view.sway || null;
    if (walk.phase !== 'walking' || !(dt > 0)) return walk.events;
    // (A slow frame is several short moments, or she would step over the
    // distance at which she is heard.)
    const parts = Math.ceil(dt / 0.034);
    for (let i = 0; i < parts && walk.phase === 'walking'; i++) {
        const part = dt / parts;
        walk.time += part;
        walk.legTime += part;
        stepMe(walk, input, part);
        stepTorch(walk, part);
        stepLantern(walk, input, part);
        stepHer(walk, part);
        if (walk.phase === 'walking' && walk.leg === 'back' && flat(walk.me, walk.C.fire.at) < walk.W.home) {
            walk.phase = 'home';
            walk.events.push({ type: 'home' });
        }
    }
    return walk.events;
}

/** How much there is to dread this moment, 0 to 1, for the high note: how
 *  near she is in the dark, and little of it while a light has her. */
export function dreadOf(walk) {
    const { her } = walk;
    if (walk.phase !== 'walking' || her.mode !== 'coming') return 0;
    const near = clamp((13 - gapOf(walk)) / 11, 0, 1);
    return near * (her.lit ? 0.3 : 1);
}
