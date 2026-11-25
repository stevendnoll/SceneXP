// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * gun.js - the gun's rules: the cadence, the belt and its reload, the
 * reserve, the weapon in hand, and what the sight is on.
 *
 * ENTIRELY PURE. No THREE, no DOM, no clock.
 *
 * CADENCE IS A COUNT, NOT A YES OR NO. `stepCadence` says how many rounds a
 * stretch of time earned, so a long frame fires the right number instead of
 * silently dropping the rest. It is also CAPPED, because the other failure
 * is a tab that sat in the background for a minute coming back and emptying
 * four hundred rounds into whatever is in front of the gun. The cap throws
 * the backlog away. It does not defer it, since a delayed burst is the same
 * bug arriving late. (The shared weapons part learned both halves first.)
 *
 * THE BELT IS ONLY EVER REFILLED OVER THE RADIO (PRD 10.2), and the gun is
 * never quite silent (PRD 9.2.5): on an empty belt it falls back to slow
 * single shots from a reserve that does not run out. During the two seconds
 * of a reload it does not fire at all.
 *
 * A PICKUP WEAPON SETS THE BELT ASIDE and hands it back exactly as it was
 * when its own shots are spent (PRD 11.2.7). The belt is simply not touched
 * while another weapon is in hand, so there is nothing to restore.
 *
 * A ROUND IS DECIDED WHEN IT IS FIRED (`sight`): the ray from the visitor's
 * eye along the aim, against every titan's boxes, the live icons, and the
 * plain. From the EYE and not the muzzle, so what the reticle is on is what
 * the round hits, with no parallax to explain. What happens when it arrives
 * is sim.js, which is where the titans are.
 */

import { firstHit } from './zones.min.js';
import { iconHit } from './pickups.min.js';
import { groundAt } from './field.min.js';
import { firstRock } from './rubble.min.js';

/**
 * `interval` seconds a round, `delta` seconds gone by, and what was left
 * over from last time. Returns the rounds earned and the new remainder.
 */
export function stepCadence(accumulator, delta, interval, maxRounds) {
    if (!(interval > 0) || !(delta >= 0)) return { rounds: 0, accumulator: 0 };
    let left = accumulator + delta;
    let rounds = Math.floor(left / interval);
    if (rounds > maxRounds) {
        // Capped: the backlog is discarded, and the next round is a full
        // interval away.
        return { rounds: maxRounds, accumulator: 0 };
    }
    left -= rounds * interval;
    return { rounds, accumulator: left };
}

/** The weapons, the machine gun first. */
export const WEAPONS = Object.freeze(['mg', 'rockets', 'flak', 'lance']);

/** A gun at the start of a run: a full belt, and the machine gun in hand. */
export function createGun(config) {
    return {
        weapon: 'mg',
        belt: config.gun.belt,
        beltMax: config.gun.belt,
        // Seconds of reload left. The belt is full when it reaches zero.
        reloading: 0,
        // Shots left in a pickup weapon.
        shots: 0,
        // Time toward the next shot. Primed, so the first press fires at once.
        acc: Infinity
    };
}

/** Seconds between shots of whatever is in hand now. */
export function intervalOf(gun, config) {
    if (gun.weapon !== 'mg') return 1 / config.weapons[gun.weapon].perSecond;
    return 1 / (gun.belt > 0 ? config.gun.roundsPerSecond : config.gun.reservePerSecond);
}

/** Begin a reload. The belt is full when it ends. */
export function startReload(gun, config, events) {
    gun.reloading = config.gun.reload;
    events.push({ type: 'reload-start', seconds: config.gun.reload });
}

/** Put a pickup weapon in hand, in place of whatever was. */
export function giveWeapon(gun, weapon, config, events) {
    gun.weapon = weapon;
    gun.shots = config.weapons[weapon].shots;
    gun.acc = Infinity;
    events.push({ type: 'weapon', weapon, shots: gun.shots });
}

/**
 * One step of the trigger. Returns `{ count, weapon, reserve }`: how many
 * shots this step fired, of which weapon, and whether they came from the
 * reserve. The belt and the pickup's shots are counted down here.
 */
export function stepTrigger(gun, dt, firing, config, events) {
    if (gun.reloading > 0) {
        gun.reloading -= dt;
        if (gun.reloading <= 1e-9) {
            gun.reloading = 0;
            gun.belt = gun.beltMax;
            events.push({ type: 'reload-end', belt: gun.belt });
        }
    }
    const weapon = gun.weapon;
    const interval = intervalOf(gun, config);
    gun.acc = Math.min(gun.acc, interval);
    const blocked = weapon === 'mg' && gun.reloading > 0;
    if (!firing || blocked) {
        gun.acc = Math.min(gun.acc + dt, interval);
        return { count: 0, weapon, reserve: false };
    }

    const earned = stepCadence(gun.acc, dt, interval, config.gun.maxPerFrame);
    gun.acc = earned.accumulator;
    let count = earned.rounds;
    if (weapon !== 'mg') {
        count = Math.min(count, gun.shots);
        gun.shots -= count;
        if (gun.shots === 0) {
            // Spent. The machine gun comes back with its belt as it was left.
            gun.weapon = 'mg';
            gun.acc = 0;
            events.push({ type: 'weapon', weapon: 'mg', shots: 0 });
        }
        return { count, weapon, reserve: false };
    }
    if (gun.belt > 0) {
        count = Math.min(count, gun.belt);
        gun.belt -= count;
        if (gun.belt === 0 && count > 0) events.push({ type: 'belt-empty' });
        return { count, weapon, reserve: false };
    }
    return { count, weapon, reserve: true };
}

/**
 * What a ray from `origin` along `dir` meets first. `targets` is
 * `{ titans: [{ titan, shapes, frames }], icons, rocks }`, the living
 * titans, the live icons, and the boulders in the air (rubble.js), if any.
 *
 *   { kind: 'titan', t, point, titan, shape, local }
 *   { kind: 'rock', t, point, rock }
 *   { kind: 'icon', t, point, icon }
 *   { kind: 'ground', t, point }
 *   { kind: 'sky', t, point }      nothing within `reach`
 */
export function sight(origin, dir, targets, config, reach = config.gun.reach) {
    let best = null;
    for (const target of targets.titans) {
        const hit = firstHit(origin, dir, target.shapes, target.frames, config.zones);
        if (hit && hit.t <= reach && (!best || hit.t < best.t)) {
            best = { kind: 'titan', t: hit.t, point: hit.point, titan: target.titan, shape: hit.shape, local: hit.local };
        }
    }
    const rock = targets.rocks && targets.rocks.length ? firstRock(origin, dir, targets.rocks, config.rubble) : null;
    if (rock && rock.t <= reach && (!best || rock.t < best.t)) {
        best = { kind: 'rock', t: rock.t, point: rock.point, rock: rock.rock };
    }
    const at = (t) => [origin[0] + dir[0] * t, origin[1] + dir[1] * t, origin[2] + dir[2] * t];
    const icon = targets.icons ? iconHit(origin, dir, targets.icons, config.pickups) : null;
    if (icon && icon.t <= reach && (!best || icon.t < best.t)) {
        best = { kind: 'icon', t: icon.t, point: at(icon.t), icon: icon.icon };
    }
    const ground = groundAt(origin, dir);
    if (ground && ground.t <= reach && (!best || ground.t < best.t)) {
        best = { kind: 'ground', t: ground.t, point: ground.point };
    }
    return best || { kind: 'sky', t: reach, point: at(reach) };
}

/** How many steps a shot takes to cover `distance` at `speed`. At least one. */
export function flightSteps(distance, speed, hz) {
    return Math.max(1, Math.round((distance / speed) * hz));
}

/**
 * How much of a round's damage is left at `distance` meters (config
 * `gun.falloff`): all of it up close, a floor of it deep in the fog.
 */
export function strengthAt(distance, falloff) {
    if (distance <= falloff.from) return 1;
    if (distance >= falloff.to) return falloff.floor;
    return 1 - (1 - falloff.floor) * (distance - falloff.from) / (falloff.to - falloff.from);
}
