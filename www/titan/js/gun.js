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
 * ON CHAOS THE GUN IS A ROCKET LAUNCHER THAT NEVER RUNS DRY (Steve's QA,
 * 2026-11-25: "the user gets the rocket launcher with unlimited ammo"). The
 * weapon a run starts with and comes back to is the difficulty's `home`,
 * the machine gun everywhere else. A home weapon other than the machine gun
 * has shots without end (`Infinity`), and no belt to reload.
 *
 * AND IT NEVER FIRES WITH THE PRESS THAT TOOK IT (Steve's QA, 2026-11-25:
 * "the weapon seems to fire a shot immediately after selection"). An icon is
 * taken by shooting it, so the trigger is nearly always down when the new
 * weapon arrives, and a gun ready at once spent its first rocket on the sky
 * where the icon had been. A weapon given is held until the trigger has been
 * let go (`waiting`), and for `pickups.ready` seconds whatever the trigger
 * does (`ready`), which covers a visitor tapping the button rather than
 * holding it. A press after both fires at once. The machine gun coming back
 * when a pickup is spent waits for neither: it is not a choice anyone made.
 *
 * A ROUND IS DECIDED WHEN IT IS FIRED (`sight`): the ray from the visitor's
 * eye along the aim, against every titan's boxes, the live icons, and the
 * plain. From the EYE and not the muzzle, so what the reticle is on is what
 * the round hits, with no parallax to explain. What happens when it arrives
 * is sim.js, which is where the titans are.
 */

import { firstHit } from './zones.min.js';
import { iconHit } from './pickups.min.js';
import { firstFriend, groundOrSea } from './friends.min.js';
import { firstRock } from './rubble.min.js';
import { firstHazard } from './hazards.min.js';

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

/** The weapons, the machine gun first. (The flak cannon and the lance were
 *  retired on Steve's QA of 2026-11-25: the rockets were the fun.) */
export const WEAPONS = Object.freeze(['mg', 'rockets']);

/** A gun at the start of a run: a full belt, and the `home` weapon in hand
 *  (the machine gun, unless the difficulty says otherwise). */
export function createGun(config, { home = 'mg' } = {}) {
    const own = WEAPONS.includes(home) ? home : 'mg';
    return {
        weapon: own,
        home: own,
        belt: config.gun.belt,
        beltMax: config.gun.belt,
        // Seconds of reload left. The belt is full when it reaches zero.
        reloading: 0,
        // Shots left in a pickup weapon, or in a home one: without end.
        shots: own === 'mg' ? 0 : Infinity,
        // Time toward the next shot. Primed, so the first press fires at once.
        acc: Infinity,
        // Seconds before a weapon just given may fire, and whether it is
        // still waiting for the trigger to be let go (`giveWeapon`).
        ready: 0,
        waiting: false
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

/**
 * Put a pickup weapon in hand, in place of whatever was. It fires once
 * `pickups.ready` seconds have passed, and, if the trigger was `held` as it
 * was taken (the rules say; unknown is taken as held), not until that press
 * has been let go. `now` skips both, for a weapon that is already up (a QA
 * address, or a test about what the weapon does rather than how it comes).
 *
 * THE SAME WEAPON AGAIN IS MORE OF IT (Steve's QA, 2026-11-25, when the
 * rocket icons came twice as often). Rockets taken with rockets still in
 * hand add a load to what is left, up to the weapon's `most`, and the event
 * says how many came (`added`). Nothing is swapped, so nothing waits: the
 * launcher is already up and the visitor is already firing it. A home
 * weapon that never runs out (Chaos) is not added to.
 */
export function giveWeapon(gun, weapon, config, events, { now = false, held = true } = {}) {
    const spec = config.weapons[weapon];
    if (gun.weapon === weapon && weapon !== 'mg') {
        const before = gun.shots;
        if (Number.isFinite(before)) gun.shots = Math.min(Math.max(spec.most || 0, spec.shots), before + spec.shots);
        events.push({ type: 'weapon', weapon, shots: gun.shots, added: Number.isFinite(before) ? gun.shots - before : 0 });
        return;
    }
    gun.weapon = weapon;
    gun.shots = spec.shots;
    gun.acc = Infinity;
    gun.ready = now ? 0 : config.pickups.ready;
    gun.waiting = !now && Boolean(held);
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
    // A weapon just given: its time runs down, and a trigger seen up
    // releases it (`giveWeapon`).
    if (gun.ready > 0) gun.ready = Math.max(0, gun.ready - dt);
    if (!firing) gun.waiting = false;
    const weapon = gun.weapon;
    const interval = intervalOf(gun, config);
    gun.acc = Math.min(gun.acc, interval);
    const blocked = (weapon === 'mg' && gun.reloading > 0) || gun.ready > 1e-9 || gun.waiting;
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
            // Spent. The home weapon comes back: the machine gun with its
            // belt as it was left, or on Chaos the rockets without end.
            const home = gun.home || 'mg';
            gun.weapon = home;
            gun.shots = home === 'mg' ? 0 : Infinity;
            gun.acc = 0;
            gun.ready = 0;
            gun.waiting = false;
            events.push({ type: 'weapon', weapon: home, shots: gun.shots });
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
 * `{ titans: [{ titan, shapes, frames }], icons, rocks, hazards, friends,
 * when }`, the living titans, the live icons, the boulders in the air
 * (rubble.js), the jets and trucks that can still go up (hazards.js), and
 * what is on our side and in reach (friends.js, with `when`, `{ clock,
 * time }`, to place what moves), if any.
 *
 *   { kind: 'titan', t, point, titan, shape, local }
 *   { kind: 'rock', t, point, rock }
 *   { kind: 'hazard', t, point, hazard }
 *   { kind: 'friend', t, point, friend, part }
 *   { kind: 'icon', t, point, icon }
 *   { kind: 'ground', t, point, water }   the plain, or the bay's surface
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
    const hazard = targets.hazards ? firstHazard(origin, dir, targets.hazards, config) : null;
    if (hazard && hazard.t <= reach && (!best || hazard.t < best.t)) {
        best = { kind: 'hazard', t: hazard.t, point: hazard.point, hazard: hazard.hazard };
    }
    const friend = targets.friends ? firstFriend(origin, dir, targets.friends, targets.when || {}, config, reach) : null;
    if (friend && (!best || friend.t < best.t)) {
        best = { kind: 'friend', t: friend.t, point: friend.point, friend: friend.friend, part: friend.part };
    }
    const at = (t) => [origin[0] + dir[0] * t, origin[1] + dir[1] * t, origin[2] + dir[2] * t];
    const icon = targets.icons ? iconHit(origin, dir, targets.icons, config.pickups) : null;
    if (icon && icon.t <= reach && (!best || icon.t < best.t)) {
        best = { kind: 'icon', t: icon.t, point: at(icon.t), icon: icon.icon };
    }
    // The plain, or over the water the bay's surface, 8.6 meters under it
    // (friends.js groundOrSea): a round coming down over the bay is not
    // stopped in the air over it.
    const ground = groundOrSea(origin, dir, config);
    if (ground && ground.t <= reach && (!best || ground.t < best.t)) {
        best = { kind: 'ground', t: ground.t, point: ground.point, water: ground.water };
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
