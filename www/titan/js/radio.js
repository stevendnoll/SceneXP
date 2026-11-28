// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * radio.js - the three calls and the pool they share (PRD 10).
 *
 * ENTIRELY PURE. No THREE, no DOM, no clock. Time is the rules' own count of
 * steps, so a pause stops every timer here without anybody telling them.
 *
 * THE POOL IS A LIST OF RETURN TIMES, one for each call the visitor holds. A
 * call may be made when one of them has passed, and making it sets THAT one
 * to now plus the wait. That is exactly "X calls in any Y seconds", with no
 * window to slide and no counter to reset, and tests/titan-radio holds it
 * against thousands of generated patterns of calling.
 *
 * A CALL THAT WOULD DO NOTHING CANNOT BE MADE, and the refusal says why in a
 * word the HUD can turn into a sentence. The useless reasons are checked
 * BEFORE the empty pool, because "your belt is full" is the more useful
 * thing to be told.
 *
 * THE AIR STRIKE LANDS A FIXED COUNT OF STEPS AFTER THE CALL, on the spot
 * the reticle was on when it was made. The marker does not follow a titan.
 * Ten seconds is long enough for one to walk out from under it, and that is
 * the whole of the skill (PRD 10.4.3).
 */

/** Why a call was refused. */
export const REFUSALS = Object.freeze([
    'belt-full', 'reloading', 'whole', 'repairing', 'strike-inbound', 'no-target', 'no-calls', 'unlimited', 'no-repairs'
]);

/** A radio for a difficulty: `calls` held, each back `callSeconds` after use. */
export function createRadio(level) {
    return {
        calls: level.calls,
        wait: level.callSeconds,
        // When each call is back. All held at the start.
        returns: new Array(level.calls).fill(0),
        // Whether this difficulty has repairs at all (Chaos has none).
        repairs: level.repairs !== false,
        // Health still to be handed over by a repair under way.
        repair: 0,
        // The strike on its way: where, and the step it lands on.
        strike: null,
        used: { ammo: 0, repair: 0, air: 0 }
    };
}

/** How many calls are held at `time`. */
export function heldAt(radio, time) {
    let held = 0;
    for (const back of radio.returns) if (back <= time) held += 1;
    return held;
}

/** How long until the next call returns, or 0 if every one is held. */
export function nextReturn(radio, time) {
    let soonest = Infinity;
    for (const back of radio.returns) if (back > time && back < soonest) soonest = back;
    return soonest === Infinity ? 0 : soonest - time;
}

/**
 * How full each call is at `time`, fullest first: 1 for one that is held,
 * and for one that is spent the share of its wait that has passed. This is
 * what the HUD's pips draw, each refilling on its own timer (PRD 10.1.2).
 * A call is spent for no longer than its wait, so a share is never under 0.
 */
export function sharesAt(radio, time) {
    return radio.returns
        .map((back) => (back <= time ? 1 : 1 - (back - time) / radio.wait))
        .sort((a, b) => b - a);
}

/** Spend one held call. False, and nothing spent, if none is held. */
export function spend(radio, time) {
    // The one that has been back longest, so the list never reorders.
    let index = -1;
    for (let i = 0; i < radio.returns.length; i++) {
        if (radio.returns[i] <= time && (index === -1 || radio.returns[i] < radio.returns[index])) index = i;
    }
    if (index === -1) return false;
    radio.returns[index] = time + radio.wait;
    return true;
}

/**
 * Where a strike called now would be marked: the point on the plain under
 * whatever the reticle is on, held between the nearest and farthest the
 * marker may be. `aimed` is what the gun's ray met (gun.js `sight`). Null
 * when the reticle is on the sky.
 */
export function markerFor(aimed, air) {
    if (!aimed || (aimed.kind !== 'titan' && aimed.kind !== 'ground' && aimed.kind !== 'hazard')) return null;
    const x = aimed.point[0];
    const z = aimed.point[2];
    const range = Math.hypot(x, z);
    if (!(range > 0)) return null;
    const held = Math.max(air.nearest, Math.min(air.farthest, range));
    return { x: x * held / range, z: z * held / range };
}

/**
 * Why a call cannot be made now, or null if it can. `now` is what the call
 * would act on: `{ time, belt, beltMax, reloading, health, maxHealth, marker }`.
 */
export function refusal(radio, call, now) {
    if (call === 'ammo') {
        // On Chaos the rockets never run out, and there is no belt to bring.
        if (now.unlimited) return 'unlimited';
        if (now.reloading) return 'reloading';
        if (now.belt >= now.beltMax) return 'belt-full';
    } else if (call === 'repair') {
        // On Chaos there are no repairs, whatever the emplacement's state.
        if (radio.repairs === false) return 'no-repairs';
        if (radio.repair > 0) return 'repairing';
        if (now.health >= now.maxHealth) return 'whole';
    } else if (call === 'air') {
        if (radio.strike) return 'strike-inbound';
        if (!now.marker) return 'no-target';
    } else {
        return 'no-calls';
    }
    if (heldAt(radio, now.time) === 0) return 'no-calls';
    return null;
}

/** How much of a strike's damage reaches a titan `distance` from the marker. */
export function strikeShare(distance, air) {
    if (distance <= air.full) return 1;
    if (distance >= air.reach) return 0;
    return (air.reach - distance) / (air.reach - air.full);
}

/**
 * One step of a repair under way: the health to hand over this step. Damage
 * taken meanwhile still counts, and health past full is simply not given.
 */
export function stepRepair(radio, dt, config) {
    if (!(radio.repair > 0)) return 0;
    const give = Math.min(radio.repair, (config.radio.repair.amount / config.radio.repair.seconds) * dt);
    radio.repair -= give;
    if (radio.repair < 1e-9) radio.repair = 0;
    return give;
}
