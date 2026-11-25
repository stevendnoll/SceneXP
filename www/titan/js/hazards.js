// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * hazards.js - the airliners and fuel trucks on the field that a visitor can
 * set off: what each is to a round, how much it takes, where it goes up, and
 * which others it sets off.
 *
 * ENTIRELY PURE. No THREE, no DOM, no clock, and no imports. sim.js keeps
 * them for a run and decides what a blast does to a titan, and
 * hazardview.js draws them burning.
 *
 * WHY (Steve's QA, 2026-11-25): "It's cool how the jets on the runway get
 * destroyed as the titans walk over/through them. What if we made the
 * objects on the runway interactable/explodable if the user shoots them?"
 * A thing a titan walks through becomes a trap for the visitor to spring:
 * wait for the titan to come alongside, and set it off under it.
 *
 * WHICH. Every airliner of the barricade, and every fuel truck out on the
 * field that the gun can turn to. NOT the three trucks parked up on the
 * berm, which stand on the line itself beside the gun, where a blast would
 * be in the visitor's own position, nor the one on the apron past the gun's
 * traverse (`seat.yawLimit`), which nothing could shoot, and not the fuel
 * farm, which no titan passes.
 *
 * EACH GOES UP ONCE. Shot, it catches fire on the first hit (`burning`, so
 * the visitor can see it is live) and goes up when it has taken its
 * `health` (`blown`). One that a titan's foot flattens first is `crushed`
 * and is gone (landmarks.js stepOn decides that, exactly as it always has),
 * which is the race: catch it before the titan treads on it. One that goes
 * up lights the fuse of every other still standing within its `chain`
 * reach, nearest first, so the barricade can go up one airliner after
 * another.
 *
 * THE FUSES TAKE TURNS (PRD 16.1: never more than three blasts in any
 * second). Lit fuses are queued on the hazards' own clock, each running out
 * at least `fuse` seconds after the one queued before it. Left to burn on their own, the middle airliner's two
 * neighbors and the truck beside it went up on the same step, and two more
 * less than half a second later: five in a second.
 *
 * TO A ROUND, each is a few boxes in its own frame, turned as it stands (a
 * turn about y, as landmarkview.js places it, nose toward +x), each a
 * little larger than what is drawn (`forgive`): an airliner is its body,
 * its wings and its fin, and a truck is one box.
 */

/** The kinds that can be set off. */
export const HAZARD_KINDS = Object.freeze(['airliner', 'truck']);

/** Whether a hazard can still be hit, and still go up. */
export function isLive(hazard) {
    return hazard.state === 'standing' || hazard.state === 'burning';
}

/**
 * Which of the things a foot can flatten can be set off, from the world's
 * own spots (landmarks.js flattenSpots): `{ kind, index, x, z, turn }`,
 * where `index` is its place in that list, so the rules and the view name
 * the same airliner or truck. A truck with a `y` is parked up on the berm.
 */
export function hazardSpots(spots) {
    const out = [];
    (spots.airliners || []).forEach((spot, index) => out.push({ kind: 'airliner', index, x: spot.x, z: spot.z, turn: spot.turn || 0 }));
    (spots.trucks || []).forEach((spot, index) => {
        if (spot.y === undefined) out.push({ kind: 'truck', index, x: spot.x, z: spot.z, turn: spot.turn || 0 });
    });
    return out;
}

/**
 * What a round meets, in the thing's own frame: boxes `{ center, half }`,
 * from the world's own sizes (`config.world.airliner`, `.truck`), each half
 * `forgive` times as large and never under `least` meters.
 */
export function boxesOf(kind, config) {
    const H = config.hazards;
    const grow = (half) => half.map((v) => Math.max(H.least, v * H.forgive));
    if (kind === 'airliner') {
        const a = config.world.airliner;
        return [
            { center: [0, a.belly + a.body / 2, 0], half: grow([a.length / 2, a.body / 2, a.body / 2]) },
            { center: [0, a.belly + a.body * 0.3, 0], half: grow([a.chord * 0.75, 0.5, a.wing / 2]) },
            { center: [-a.length * 0.4, a.belly + a.body + a.fin / 2, 0], half: grow([a.finLength / 2, a.fin / 2, 0.4]) }
        ];
    }
    const t = config.world.truck;
    return [{ center: [0, (0.3 + t.height + 0.6) / 2, 0], half: grow([t.length / 2, (t.height + 0.3) / 2, t.width / 2]) }];
}

/** Where a hazard goes up from: its middle, at half its height. */
export function centerOf(hazard, config) {
    const box = boxesOf(hazard.kind, config)[0];
    return [hazard.x, box.center[1], hazard.z];
}

/** Whether the gun can turn to a spot: its bearing from the seat is within
 *  the traverse (`seat.yawLimit`). */
export function withinTraverse(spot, config) {
    return Math.abs(Math.atan2(spot.x, -spot.z)) <= config.seat.yawLimit;
}

/**
 * Every hazard of a run, standing: `{ list, blown, crushed }`. `spots` is
 * landmarks.js flattenSpots(config).
 */
export function createHazards(spots, config) {
    const list = hazardSpots(spots).filter((spot) => withinTraverse(spot, config)).map((spot, i) => {
        const hp = config.hazards[spot.kind].health;
        return { id: i + 1, ...spot, hp, maxHp: hp, state: 'standing', fuse: null };
    });
    // `near` is the rules' own note, each step, of whether a titan is
    // within reach of one that could still go up. `clock` is seconds of
    // fuses run (`stepFuses`), and `nextAt` the soonest the next lit fuse
    // may run out.
    return { list, blown: 0, crushed: 0, near: false, clock: 0, nextAt: 0 };
}

/** A world point or direction into a hazard's own frame (turned by `turn`
 *  about y, as THREE turns it). `w` is 1 for a point and 0 for a direction. */
function intoHazard(hazard, v, w) {
    const dx = v[0] - hazard.x * w;
    const dz = v[2] - hazard.z * w;
    const c = Math.cos(hazard.turn);
    const s = Math.sin(hazard.turn);
    return [dx * c - dz * s, v[1], dx * s + dz * c];
}

/** Where a ray enters a box in the same frame, or null. */
function rayBox(o, d, box) {
    let near = -Infinity;
    let far = Infinity;
    for (let i = 0; i < 3; i++) {
        const lo = box.center[i] - box.half[i];
        const hi = box.center[i] + box.half[i];
        if (Math.abs(d[i]) < 1e-12) {
            if (o[i] < lo || o[i] > hi) return null;
            continue;
        }
        let a = (lo - o[i]) / d[i];
        let b = (hi - o[i]) / d[i];
        if (a > b) [a, b] = [b, a];
        near = Math.max(near, a);
        far = Math.min(far, b);
        if (near > far) return null;
    }
    if (far < 0) return null;
    return Math.max(0, near);
}

/** Where a ray from `origin` along `dir` enters a hazard: the distance, or null. */
export function rayHazard(origin, dir, hazard, config) {
    const o = intoHazard(hazard, origin, 1);
    const d = intoHazard(hazard, dir, 0);
    let best = null;
    for (const box of boxesOf(hazard.kind, config)) {
        const t = rayBox(o, d, box);
        if (t !== null && (best === null || t < best)) best = t;
    }
    return best;
}

/** The first live hazard a ray enters: `{ t, hazard, point }`, or null. */
export function firstHazard(origin, dir, hazards, config) {
    let best = null;
    for (const hazard of hazards.list) {
        if (!isLive(hazard)) continue;
        const t = rayHazard(origin, dir, hazard, config);
        if (t !== null && (!best || t < best.t)) best = { t, hazard };
    }
    if (!best) return null;
    return { ...best, point: [origin[0] + dir[0] * best.t, origin[1] + dir[1] * best.t, origin[2] + dir[2] * best.t] };
}

/** How far a point is from a hazard: from the nearest of its boxes, 0 inside. */
export function distanceToHazard(point, hazard, config) {
    const p = intoHazard(hazard, point, 1);
    let best = Infinity;
    for (const box of boxesOf(hazard.kind, config)) {
        let sum = 0;
        for (let i = 0; i < 3; i++) {
            const d = Math.max(0, Math.abs(p[i] - box.center[i]) - box.half[i]);
            sum += d * d;
        }
        best = Math.min(best, Math.sqrt(sum));
    }
    return best;
}

/**
 * Damage a live hazard. Returns `{ dealt, lit, blown }`: what counted,
 * whether this caught it alight, and whether it is gone up. Going up is
 * marked here (`blown`, counted), and what the blast does is sim.js's.
 */
export function hurtHazard(hazards, hazard, amount) {
    if (!isLive(hazard) || !(amount > 0)) return { dealt: 0, lit: false, blown: false };
    const dealt = Math.min(hazard.hp, amount);
    hazard.hp -= dealt;
    const lit = hazard.state === 'standing';
    if (hazard.hp <= 1e-9) {
        blowUp(hazards, hazard);
        return { dealt, lit, blown: true };
    }
    hazard.state = 'burning';
    return { dealt, lit, blown: false };
}

/** Mark a hazard gone up, whatever was left of it. */
export function blowUp(hazards, hazard) {
    if (!isLive(hazard)) return false;
    hazard.hp = 0;
    hazard.state = 'blown';
    hazard.fuse = null;
    hazards.blown += 1;
    return true;
}

/**
 * Light the fuses of `ones`, in order, the first no sooner than `after`
 * seconds from now: each runs out `fuse` seconds after the one queued
 * before it (THE FUSES TAKE TURNS). Every fuse is lit at least `fuse` after
 * the blast that lit it (`after` is never less), so a queue of the lit
 * ones is enough: a planted break that forgot the last blast's time
 * changed nothing, and the term was taken out.
 */
export function lightFuses(hazards, ones, config, after) {
    const gap = config.hazards.fuse;
    for (const one of ones) {
        if (!isLive(one) || one.fuse !== null) continue;
        const at = Math.max(hazards.clock + after, hazards.nextAt);
        one.fuse = at - hazards.clock;
        hazards.nextAt = at + gap;
    }
}

/**
 * Light the fuse of every other live hazard within `hazard`'s `chain`
 * reach that is not already lit, nearest first. Returns those it lit.
 */
export function lightChain(hazards, hazard, config) {
    const reach = config.hazards[hazard.kind].chain;
    const lit = hazards.list
        .filter((other) => other !== hazard && isLive(other) && other.fuse === null)
        .map((other) => ({ other, far: Math.hypot(other.x - hazard.x, other.z - hazard.z) }))
        .filter((one) => one.far <= reach)
        .sort((a, b) => a.far - b.far || a.other.id - b.other.id)
        .map((one) => one.other);
    lightFuses(hazards, lit, config, config.hazards.fuse);
    return lit;
}

/** One step of the hazards' clock and every lit fuse. Returns the hazards
 *  whose fuse ran out, soonest first. */
export function stepFuses(hazards, dt) {
    hazards.clock += dt;
    const out = [];
    for (const hazard of hazards.list) {
        if (hazard.fuse === null || !isLive(hazard)) continue;
        hazard.fuse -= dt;
        if (hazard.fuse <= 1e-9) out.push(hazard);
    }
    return out.sort((a, b) => a.fuse - b.fuse || a.id - b.id);
}

/**
 * Something a foot flattened (landmarks.js stepOn's `{ kind, index }`): a
 * live hazard there is crushed, and can no longer go up. Returns it, or null.
 */
export function crush(hazards, flattened) {
    const hazard = hazards.list.find((one) => one.kind === flattened.kind && one.index === flattened.index);
    if (!hazard || !isLive(hazard)) return null;
    hazard.state = 'crushed';
    hazard.fuse = null;
    hazards.crushed += 1;
    return hazard;
}

/** Whether a shape of a titan is a leg: a blast on the ground takes a titan
 *  by the legs, and what reaches a leg reaches its knee. */
export function isLeg(shape) {
    return Boolean(shape && shape.side) && /^(foot|shin|knee|thigh)/.test(shape.name);
}
