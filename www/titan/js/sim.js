// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * sim.js - one run of the game, as rules and nothing else.
 *
 *     const sim = createSim(config, 'medium', { helis: 'all' });
 *     sim.step({ yaw, pitch, fire, callAmmo, callRepair, callAir, taps, clock });
 *     sim.state;      // numbers the view reads
 *     sim.drain();    // what happened since the last drain
 *
 * ENTIRELY PURE. No THREE, no DOM, no clock, and NO RANDOM NUMBERS: the
 * titans and the icons are authored, so the same inputs are the same run,
 * event for event. tests/titan-sim replays a log of inputs and compares the
 * two logs whole, and the scripted players (tests/helpers/titan-bot.mjs)
 * play through this same `step`, which is why their balance table means
 * something.
 *
 * A STEP IS A SIXTIETH OF A SECOND, WHATEVER THE SCREEN DOES. The page keeps
 * an accumulator and calls `step` as many times as a frame earned
 * (`takeSteps`), to a cap, and past the cap the backlog is thrown away and
 * never deferred. Every timer here is a count of these steps, so a pause is
 * simply not calling `step`, and a slow phone plays the same game as a fast
 * desktop.
 *
 * THE ORDER INSIDE A STEP is fixed, and is the order things can cause each
 * other: who is released, which icons are up, what the titans do (and so
 * what they do to the emplacement, and what they throw), what the boulders
 * in the air do, what the radio delivers, what the gun fires, what lands,
 * what the visitor calls for, and only then whether the run is over. A WIN IS DECIDED BEFORE
 * A LOSS, so the last titan falling in the same step as the last blow is a
 * win (PRD 13.3).
 *
 * WHAT IS ON OUR SIDE CAN BE STRUCK (friends.js, Steve, 2026-11-27): the
 * wheel, the control tower, the warship and the helicopters stop a round
 * or a rocket that meets them, wear for it, and a helicopter breaks off.
 * None of it decides anything of the fight. The helicopters hang by the
 * setting's clock, which never starts again, so the page hands it in
 * (`clock`, like the aim), and `helis` says which of them the page draws.
 *
 * A ROUND IS DECIDED WHEN IT IS FIRED AND LANDS WHEN IT ARRIVES. Firing
 * remembers which bone the reticle was on and where on it. The round lands
 * that many steps later at wherever that spot on that bone has got to, so
 * the tracer, the spark and the health bar agree, and a round fired at a
 * knee lands on the knee though the leg has swung on. If the titan died in
 * between, the round lands on the fall and does nothing.
 *
 * A BOULDER IS A TARGET LIKE ANY OTHER (rubble.js). A titan's throw becomes
 * a boulder on the step it leaves the hand. A round that was on it when
 * fired hurts it when it arrives, if it is still in the air, and enough of
 * that breaks it, harmlessly. One that is let land costs the emplacement
 * its damage, on the step it lands.
 *
 * `state.stats` counts what the end card shows. A shot is `fired` once, and
 * is a `hit` once if it hurt at least one living titan, a boulder or a
 * hazard.
 *
 * THE AIRLINERS AND FUEL TRUCKS ON THE FIELD ARE IN THE RULES (hazards.js,
 * Steve's QA of 2026-11-25). Until then what a titan's foot came down on
 * was flattened by the page and decided nothing. Now a shot one goes up and
 * hurts the titans near it, so the rules keep the field (`state.marks`,
 * landmarks.js) and flatten it on each footfall, exactly as the page did,
 * and say so (`flattened`): one a foot reaches first is crushed and cannot
 * go up. A blast is a rocket's, on the ground: what it reaches of a titan
 * first is a leg, and a hit on a leg is a hit on its knee.
 */

import { aimRay, lanePoint, walkedAtRange } from './field.min.js';
import { framesOf } from './rig.min.js';
import { shapesOf, worldOf, multiplierOf, isWeak, burstOn, localOf, onBox } from './zones.min.js';
import { createTitan, stepTitan, hurtTitan, poseOf, isLiving, settleTitan } from './titans.min.js';
import { fallsBetween } from './charge.min.js';
import { createWaves, stepWaves, allReleased, totalOf } from './waves.min.js';
import { stepCadence, createGun, stepTrigger, startReload, giveWeapon, sight, flightSteps, strengthAt } from './gun.min.js';
import { createRadio, heldAt, nextReturn, spend, refusal, markerFor, strikeShare, stepRepair } from './radio.min.js';
import { createPickups, stepPickups, iconHit, takeIcon } from './pickups.min.js';
import { jointsOf } from './rig.min.js';
import { createRock, rockAt, velocityOf, volleyOf } from './rubble.min.js';
import { createLandmarks, flattenSpots, stepOn } from './landmarks.min.js';
import {
    createHazards, isLive, hurtHazard, blowUp, scorchNear, lightFuses, stepFuses, crush, centerOf, distanceToHazard, isLeg
} from './hazards.min.js';
import { createFriends, strikeFriend, heliPoint } from './friends.min.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** The difficulties, easiest first, and Chaos, which is a game of its own:
 *  three times the titans, and rockets that never run out. */
export const DIFFICULTIES = Object.freeze(['easy', 'medium', 'hard', 'chaos']);

/**
 * How many rule steps a frame of `delta` seconds earned, with what was left
 * over from the last one. Capped, and past the cap the backlog is discarded.
 */
export function takeSteps(accumulator, delta, config) {
    const earned = stepCadence(accumulator, delta, 1 / config.sim.hz, config.sim.maxSteps);
    return { steps: earned.rounds, accumulator: earned.accumulator };
}

/** A run of the game on `difficulty` ('easy', 'medium', 'hard' or 'chaos').
 *  `helis` is which helicopters the page draws (friends.js createFriends). */
export function createSim(config, difficulty = 'medium', { helis = 'all' } = {}) {
    const name = DIFFICULTIES.includes(difficulty) ? difficulty : 'medium';
    const level = config.difficulty[name];
    const hz = config.sim.hz;
    const dt = 1 / hz;
    const eye = [0, config.seat.eyeHeight, 0];
    const waves = createWaves(config.waves[name]);
    const pickups = createPickups(config.pickups[name]);

    const state = {
        difficulty: name,
        step: 0,
        // The run clock, in seconds. It is the step count and nothing else.
        time: 0,
        // 'running', then 'won' or 'lost'.
        phase: 'running',
        health: config.emplacement.health,
        maxHealth: config.emplacement.health,
        // Every titan on the plain, the falling ones included (`fall` set).
        titans: [],
        gun: createGun(config, { home: level.home }),
        radio: createRadio(level),
        icons: pickups.live,
        // The boulders in the air (rubble.js), oldest first.
        rocks: [],
        // What stands on the field and what a foot has flattened
        // (landmarks.js), and which of it can still be set off (hazards.js).
        marks: null,
        hazards: null,
        released: 0,
        felled: 0,
        total: totalOf(waves),
        aim: { yaw: 0, pitch: 0 },
        // `rocks` is boulders shot down, and `landed` those let land.
        // `blown` is hazards set off, by any means.
        stats: { fired: 0, hits: 0, weak: 0, damage: 0, taken: 0, icons: 0, rocks: 0, landed: 0, thrown: 0, blown: 0 },
        // What is on our side and in reach (friends.js), and the setting's
        // clock, handed in each step, which the helicopters hang by.
        friends: createFriends(config, { helis }),
        clock: 0
    };
    state.marks = createLandmarks(flattenSpots(config));
    const hazards = createHazards(flattenSpots(config), config);
    state.hazards = hazards;

    // The rules a won run's fallen titans keep: they lie, and are not gone.
    const lying = { ...config, fall: { ...config.fall, lie: Infinity } };
    let events = [];
    let nextId = 1;
    let nextRock = 1;
    // Every call of `step`, counted, the ones after the run is decided
    // included. Only for knowing how fresh a remembered pose is.
    let tick = 0;
    // Rounds in the air, and rockets, which are real objects.
    const pending = [];
    const rockets = [];
    const shapes = {};
    const frames = new Map();
    const held = { ammo: false, repair: false, air: false };
    // Whether the trigger is down this step. An icon taken while it is
    // waits for it to be let go (gun.js giveWeapon).
    let pressed = false;

    const shapesFor = (titan) => shapes[titan.kind] || (shapes[titan.kind] = shapesOf(titan.build));

    /** A titan's bones in the world, this step. Worked out once a step. */
    function framesFor(titan) {
        const kept = frames.get(titan.id);
        if (kept && kept.tick === tick) return kept.frames;
        const placed = poseOf(titan, config);
        const made = framesOf(titan.build, placed.pose, placed.place);
        frames.set(titan.id, { tick, frames: made, placed });
        return made;
    }

    const living = () => state.titans.filter(isLiving);
    const byId = (id) => state.titans.find((titan) => titan.id === id) || null;
    const targets = () => ({
        titans: living().map((titan) => ({ titan, shapes: shapesFor(titan), frames: framesFor(titan) })),
        icons: pickups,
        rocks: state.rocks,
        hazards,
        friends: state.friends,
        when: { clock: state.clock, time: state.time }
    });

    /** TWO TO A LANE (Chaos, waves.js): a titan with another living one
     *  ahead of it in its lane comes no nearer the gun than `queue.behind`
     *  meters beyond it. BY RANGE, NOT BY WALKED: each kind has a lane of
     *  its own length (a bigger one stops further out), so the same walked
     *  distance on two of them is not the same place, and holding by it put
     *  one 92 meters behind another and one 188. Every other titan's `hold`
     *  is null. */
    function holdBehind() {
        const lanes = new Map();
        for (const titan of state.titans) {
            titan.hold = null;
            if (!isLiving(titan)) continue;
            if (!lanes.has(titan.laneId)) lanes.set(titan.laneId, []);
            lanes.get(titan.laneId).push(titan);
        }
        for (const group of lanes.values()) {
            if (group.length < 2) continue;
            group.sort((a, b) => a.range - b.range || a.id - b.id);
            for (let i = 1; i < group.length; i++) {
                group[i].hold = walkedAtRange(group[i].lane, group[i - 1].range + config.waves.queue.behind);
            }
        }
    }

    // ---- The field: what a foot flattens, and what goes up ---------------------

    /** A foot came down: whatever it reaches is flattened, as the page
     *  always did it, and a hazard there is crushed. */
    function footDown(titan, footfall) {
        for (const hit of stepOn(state.marks, { x: footfall.x, z: footfall.z, foot: titan.build.footFront }, config.world.reach)) {
            events.push({ type: 'flattened', ...hit, by: titan.id });
            const crushed = crush(hazards, hit);
            if (crushed) events.push({ type: 'hazard-crushed', id: crushed.id, kind: crushed.kind, index: crushed.index, by: titan.id });
        }
    }

    /**
     * Hurt a hazard. Returns the damage that counted. The first hit sets
     * it burning, and enough of it sets it off.
     */
    function hitHazard(hazard, amount, point, weapon) {
        const result = hurtHazard(hazards, hazard, amount);
        if (!(result.dealt > 0)) return 0;
        events.push({
            type: 'hazard-hit', id: hazard.id, kind: hazard.kind, index: hazard.index, point,
            damage: result.dealt, hp: hazard.hp, maxHp: hazard.maxHp, lit: result.lit, weapon
        });
        if (result.blown) goUp(hazard, weapon);
        return result.dealt;
    }

    /**
     * A hazard that has gone up (hazards.js has marked it): what is left of
     * it lies where it stood, its blast hurts every titan it reaches, and
     * the others near it catch fire, one round from going up.
     */
    function goUp(hazard, cause) {
        const spec = config.hazards[hazard.kind];
        const mark = state.marks[`${hazard.kind}s`][hazard.index];
        if (mark) mark.down = true;
        state.stats.blown += 1;
        const point = centerOf(hazard, config);
        const hurtIds = [];
        for (const titan of living()) {
            const reached = burstOn(point, spec.radius, shapesFor(titan), framesFor(titan));
            if (!reached) continue;
            const leg = isLeg(reached.shape);
            const amount = spec.damage * (1 - reached.distance / spec.radius);
            const dealt = hurt(titan, {
                amount, zone: leg ? 'knee' : 'body', side: leg ? reached.shape.side : null, cause: 'fuel', away: awayFrom(titan, point)
            });
            if (dealt > 0) hurtIds.push(titan.id);
        }
        const scorched = scorchNear(hazards, hazard, config);
        events.push({
            type: 'hazard-blown', id: hazard.id, kind: hazard.kind, index: hazard.index, x: hazard.x, z: hazard.z,
            point, radius: spec.radius, hurt: hurtIds, scorched: scorched.map((one) => one.hazard.id), cause
        });
        for (const one of scorched) {
            events.push({
                type: 'hazard-scorched', id: one.hazard.id, kind: one.hazard.kind, index: one.hazard.index,
                by: hazard.id, damage: one.dealt, hp: one.hazard.hp, lit: one.lit
            });
        }
    }

    /** Every live hazard within `radius` of a blast at `point` takes
     *  `damage`, less with distance. Returns whether any took some. */
    function burstOnHazards(point, radius, damage, weapon) {
        let any = false;
        for (const hazard of hazards.list) {
            if (!isLive(hazard)) continue;
            const far = distanceToHazard(point, hazard, config);
            if (far > radius) continue;
            if (hitHazard(hazard, damage * (1 - far / radius), point, weapon) > 0) any = true;
        }
        return any;
    }

    // ---- Rubble -----------------------------------------------------------------

    /** A titan's throw becomes boulders, as many as the difficulty's volley:
     *  from its hand, as that is now. */
    function throwRock(titan, side) {
        framesFor(titan);
        const placed = frames.get(titan.id).placed;
        const hand = jointsOf(titan.build, placed.pose, placed.place)[`hand${side}`];
        const of = volleyOf(level);
        for (let nth = 0; nth < of; nth++) {
            const rock = createRock(nextRock++, titan, hand, state.stats.thrown, config, level, { of, nth });
            state.stats.thrown += 1;
            state.rocks.push(rock);
            events.push({ type: 'rock', id: rock.id, by: titan.id, kind: titan.kind, from: rock.from, to: rock.to, seconds: rock.seconds, size: rock.size });
        }
    }

    /**
     * Hurt a boulder. Returns the damage that counted. Enough of it breaks
     * the boulder in the air, where it does nothing.
     */
    function hurtRock(rock, amount, point, weapon) {
        if (!state.rocks.includes(rock) || !(amount > 0)) return 0;
        const dealt = Math.min(rock.hp, amount);
        rock.hp -= dealt;
        events.push({ type: 'hit', rock: rock.id, zone: 'rock', weak: false, damage: dealt, point, weapon });
        if (rock.hp <= 0) {
            state.rocks.splice(state.rocks.indexOf(rock), 1);
            state.stats.rocks += 1;
            events.push({ type: 'rock-shattered', id: rock.id, by: rock.by, point: rockAt(rock), velocity: velocityOf(rock), size: rock.size, weapon });
        }
        return dealt;
    }

    /** One step of every boulder in the air. One that arrives lands on the
     *  line, and costs it. `harmless` is a run already decided. */
    function flyRocks(harmless = false) {
        for (let i = 0; i < state.rocks.length;) {
            const rock = state.rocks[i];
            rock.t += dt;
            if (rock.t < rock.seconds) {
                i += 1;
                continue;
            }
            state.rocks.splice(i, 1);
            const cost = harmless ? 0 : rock.damage;
            if (cost > 0) {
                state.health = Math.max(0, state.health - cost);
                state.stats.taken += cost;
                state.stats.landed += 1;
            }
            events.push({ type: 'rock-landed', id: rock.id, by: rock.by, point: rock.to, size: rock.size, damage: cost, health: state.health });
            if (cost > 0) events.push({ type: 'damaged', id: rock.by, amount: cost, health: state.health, cause: 'rubble' });
        }
    }

    function hurt(titan, hit) {
        const dealt = hurtTitan(titan, hit, config, events);
        state.stats.damage += dealt;
        if (dealt > 0 && titan.fall) state.felled += 1;
        return dealt;
    }

    /** Which way a blast at `point` throws a titan: away from it. */
    function awayFrom(titan, point) {
        return localOf(framesFor(titan).pelvis, point)[0] >= 0 ? 1 : -1;
    }

    function take(icon, by) {
        if (!takeIcon(pickups, icon.id, by, events)) return;
        state.stats.icons += 1;
        giveWeapon(state.gun, icon.weapon, config, events, { held: pressed });
    }

    // ---- The radio ------------------------------------------------------------

    /** What the reticle is on, this step. */
    const sightNow = () => sight(eye, aimRay(state.aim.yaw, state.aim.pitch), targets(), config);

    /**
     * Whether a call could be made now: `{ why, marker }`, `why` the reason
     * it would be refused or null. `aimed` is what the reticle is on, if the
     * caller has already worked that out. The ONE place this is decided, so
     * what a call's chip shows on the HUD is what pressing it would do.
     */
    function ask(kind, aimed) {
        const gun = state.gun;
        const marker = kind === 'air' ? markerFor(aimed || sightNow(), config.radio.air) : null;
        const why = refusal(state.radio, kind, {
            time: state.time,
            belt: gun.belt,
            beltMax: gun.beltMax,
            reloading: gun.reloading > 0,
            unlimited: gun.home !== 'mg',
            health: state.health,
            maxHealth: state.maxHealth,
            marker
        });
        return { why, marker };
    }

    function call(kind) {
        const radio = state.radio;
        const gun = state.gun;
        const { why, marker } = ask(kind);
        if (why) {
            events.push({ type: 'call', call: kind, ok: false, reason: why });
            return;
        }
        spend(radio, state.time);
        radio.used[kind] += 1;
        events.push({ type: 'call', call: kind, ok: true, held: heldAt(radio, state.time), next: nextReturn(radio, state.time) });
        if (kind === 'ammo') {
            startReload(gun, config, events);
        } else if (kind === 'repair') {
            radio.repair = config.radio.repair.amount;
            events.push({ type: 'repair-start', amount: radio.repair, seconds: config.radio.repair.seconds });
        } else {
            radio.strike = { x: marker.x, z: marker.z, lands: state.step + Math.round(config.radio.air.delay * hz) };
            events.push({ type: 'strike-marked', x: marker.x, z: marker.z, seconds: config.radio.air.delay });
        }
    }

    function landStrike() {
        const air = config.radio.air;
        const strike = state.radio.strike;
        state.radio.strike = null;
        const hurtIds = [];
        for (const titan of living()) {
            framesFor(titan);
            const place = frames.get(titan.id).placed.place;
            const share = strikeShare(Math.hypot(place.x - strike.x, place.z - strike.z), air);
            if (!(share > 0)) continue;
            const away = awayFrom(titan, [strike.x, 0, strike.z]);
            if (hurt(titan, { amount: air.damage * share, zone: 'body', side: null, cause: 'air', away }) > 0) hurtIds.push(titan.id);
        }
        // And the jets and trucks it reaches go up, one after another, once
        // its own blasts are done (`hazards.afterStrike`).
        const reached = hazards.list
            .filter((hazard) => isLive(hazard) && hazard.fuse === null)
            .map((hazard) => ({ hazard, far: Math.hypot(hazard.x - strike.x, hazard.z - strike.z) }))
            .filter((one) => strikeShare(one.far, air) > 0)
            .sort((a, b) => a.far - b.far || a.hazard.id - b.hazard.id)
            .map((one) => one.hazard);
        lightFuses(hazards, reached, config, config.hazards.afterStrike);
        events.push({ type: 'strike-landed', x: strike.x, z: strike.z, hurt: hurtIds });
    }

    // ---- The gun ----------------------------------------------------------------

    /** One shot's place in the count: a hit if it hurt anything, once. */
    function tally(any, anyWeak) {
        if (any) state.stats.hits += 1;
        if (anyWeak) state.stats.weak += 1;
    }

    /**
     * A rocket's blast at `point`: every titan within `radius` of it. A
     * rocket is a blast and is worth no zone: all of its damage on a direct
     * hit, wherever, fading with distance beside one. The zone it struck
     * still counts (two rockets fold a knee).
     *
     * EACH HIT SAYS WHERE ON THE TITAN: the box it struck (`shape`,
     * zones.js) and the point on that box, in the bone's own frame
     * (`local`). For a blast beside a titan that is the nearest point of the
     * nearest box. (The view knocks off the armor nearest the blast's own
     * `point`, titanview.js `knock`; a wound it once burned in there is gone.)
     */
    function burst(point, radius, damage, weapon, direct) {
        events.push({ type: 'burst', weapon, point, radius });
        let any = false;
        for (const titan of living()) {
            const reached = burstOn(point, radius, shapesFor(titan), framesFor(titan));
            if (!reached) continue;
            const struck = direct && direct.titan === titan;
            const shape = struck ? direct.shape : reached.shape;
            const share = struck ? 1 : 1 - reached.distance / radius;
            const dealt = hurt(titan, { amount: damage * share, zone: shape.zone, side: shape.side, cause: weapon, away: awayFrom(titan, point) });
            const local = struck ? direct.local : onBox(localOf(framesFor(titan)[shape.bone], point), shape);
            any = true;
            events.push({ type: 'hit', id: titan.id, zone: shape.zone, weak: false, damage: dealt, point, weapon, shape: shape.name, local });
        }
        if (burstOnHazards(point, radius, damage, weapon)) any = true;
        tally(any, false);
    }

    function fire(shot, dir) {
        state.stats.fired += 1;
        const weapon = shot.weapon;
        if (weapon === 'rockets') {
            rockets.push({ pos: eye.slice(), dir, flown: 0 });
            events.push({ type: 'fired', weapon, dir, meets: 'flight', distance: 0, seconds: 0 });
            return;
        }
        const meets = sight(eye, dir, targets(), config);
        const round = { lands: state.step + flightSteps(meets.t, config.gun.speed, hz), weapon, kind: meets.kind, point: meets.point };
        if (meets.kind === 'titan') {
            round.id = meets.titan.id;
            round.bone = meets.shape.bone;
            round.local = meets.local;
            round.zone = meets.shape.zone;
            round.side = meets.shape.side;
        } else if (meets.kind === 'icon') {
            round.icon = meets.icon.id;
        } else if (meets.kind === 'rock') {
            round.rock = meets.rock.id;
        } else if (meets.kind === 'hazard') {
            round.hazard = meets.hazard.id;
        } else if (meets.kind === 'friend') {
            round.friend = meets.friend.id;
            round.part = meets.part;
            round.dir = dir;
            // A helicopter moves: where on it the round was, from its middle.
            if (meets.friend.kind === 'heli') {
                const at = heliPoint(state.friends, meets.friend, { clock: state.clock, time: state.time }, config);
                round.off = [meets.point[0] - at[0], meets.point[1] - at[1], meets.point[2] - at[2]];
            }
        } else if (meets.kind === 'ground') {
            round.water = Boolean(meets.water);
        }
        pending.push(round);
        events.push({
            type: 'fired', weapon, dir, meets: meets.kind, distance: meets.t,
            seconds: (round.lands - state.step) * dt, reserve: Boolean(shot.reserve),
            ...(meets.kind === 'titan' ? { id: round.id, zone: round.zone } : {})
        });
    }

    function land(round) {
        if (round.kind === 'icon') {
            const icon = pickups.live.find((one) => one.id === round.icon);
            if (icon) take(icon, 'round');
            return;
        }
        if (round.kind === 'sky') return;
        if (round.kind === 'rock') {
            // It was on the boulder when it was fired. If the boulder is
            // still in the air it is hit, where it has got to.
            const rock = state.rocks.find((one) => one.id === round.rock);
            if (!rock) return;
            const dealt = hurtRock(rock, config.gun.damage, rockAt(rock), round.weapon);
            if (dealt > 0) tally(true, false);
            return;
        }
        if (round.kind === 'hazard') {
            // A jet or a truck does not move, so the round meets it where
            // the reticle was, if it is still there to meet.
            const hazard = hazards.list.find((one) => one.id === round.hazard);
            if (hazard && isLive(hazard)) {
                if (hitHazard(hazard, config.gun.damage, round.point, round.weapon) > 0) tally(true, false);
            } else {
                events.push({ type: 'ground', point: round.point, weapon: round.weapon });
            }
            return;
        }
        if (round.kind === 'ground') {
            events.push({ type: 'ground', point: round.point, weapon: round.weapon, ...(round.water ? { water: true } : {}) });
            return;
        }
        if (round.kind === 'friend') {
            const friend = state.friends.list.find((one) => one.id === round.friend);
            // A helicopter is met where that spot on it is now.
            const point = round.off
                ? heliPoint(state.friends, friend, { clock: state.clock, time: state.time }, config).map((v, k) => v + round.off[k])
                : round.point;
            befriend(friend, round.part, point, round.dir, round.weapon, config.gun.damage);
            return;
        }
        const titan = byId(round.id);
        if (!titan) return;
        // Where that spot on that bone is NOW.
        const point = worldOf(framesFor(titan), round.bone, round.local);
        if (!isLiving(titan)) {
            // It died while the round was in the air. The round lands on the
            // fall and does nothing.
            events.push({ type: 'hit', id: titan.id, zone: round.zone, weak: false, damage: 0, point, weapon: round.weapon, spent: true });
            return;
        }
        const weak = isWeak(round.zone);
        const amount = config.gun.damage * multiplierOf(round.zone, config.zones)
            * strengthAt(Math.hypot(point[0], point[2]), config.gun.falloff);
        const dealt = hurt(titan, { amount, zone: round.zone, side: round.side, cause: 'mg' });
        tally(true, weak);
        events.push({ type: 'hit', id: titan.id, zone: round.zone, weak, damage: dealt, point, weapon: round.weapon });
    }

    /** A friend struck (friends.js strikeFriend), and told. Nothing of the
     *  fight is changed by it, and it is no hit in the count. */
    function befriend(friend, part, point, dir, weapon, damage) {
        const struck = strikeFriend(state.friends, friend, damage, state.time, config);
        events.push({
            type: 'friendly', id: friend.id, kind: friend.kind, part, point, dir, weapon,
            wear: struck.wear, stages: struck.stages, evade: struck.evade,
            ...(friend.kind === 'heli' ? { index: friend.index } : {})
        });
    }

    function flyRockets() {
        const spec = config.weapons.rockets;
        const stride = spec.speed * dt;
        for (let i = rockets.length - 1; i >= 0; i--) {
            const rocket = rockets[i];
            // Tested along the stretch it covers this step, so it cannot
            // pass through a leg between two steps.
            const meets = sight(rocket.pos, rocket.dir, targets(), config, stride);
            if (meets.kind === 'sky') {
                rocket.pos = meets.point;
                rocket.flown += stride;
                if (rocket.flown >= spec.reach) rockets.splice(i, 1);
                continue;
            }
            rockets.splice(i, 1);
            if (meets.kind === 'icon') {
                take(meets.icon, 'round');
                continue;
            }
            burst(meets.point, spec.blast, spec.damage, 'rockets', meets.kind === 'titan' ? meets : null);
            if (meets.kind === 'rock') hurtRock(meets.rock, spec.damage, meets.point, 'rockets');
            if (meets.kind === 'friend') befriend(meets.friend, meets.part, meets.point, rocket.dir, 'rockets', spec.damage);
        }
    }

    // ---- One step ---------------------------------------------------------------

    function finish(result) {
        state.phase = result;
        events.push({
            type: 'result', result, time: state.time, felled: state.felled, total: state.total,
            fired: state.stats.fired, hits: state.stats.hits, weak: state.stats.weak
        });
    }

    function step(input = {}) {
        tick += 1;
        if (state.phase !== 'running') {
            // The run is decided, and its clock has stopped where it ended.
            // Only what is already falling goes on falling, so the ending
            // has something to watch, and WHAT FELL STAYS WHERE IT FELL
            // (TASKS T9b, T9c): the last titan lies in its lane for a win's
            // last frame, and none is taken away under a loss's. ON A LOSS
            // every titan still up eases to standing where it is, and one
            // climbing out of the ground goes on climbing (titans.js
            // settleTitan). AND THE ONE A LOST RUN'S ENDING HAS CHOSEN
            // CHARGES THE GUN (`input.charge`, `{ id, plan, t }`: charge.js,
            // on the ending's own clock), and each foot it puts down is told
            // and comes down on what is there, as in a run.
            const charge = input.charge || null;
            for (const titan of state.titans) {
                if (titan.fall) stepTitan(titan, dt, lying, events);
                else if (state.phase === 'lost') {
                    settleTitan(titan, dt);
                    if (!charge || charge.id !== titan.id || titan.state === 'rising') continue;
                    const was = titan.charge ? titan.charge.t : 0;
                    titan.charge = { plan: charge.plan, t: Math.max(was, Number(charge.t) || 0) };
                    for (const footfall of fallsBetween(charge.plan, was, titan.charge.t, titan.id)) {
                        events.push(footfall);
                        footDown(titan, footfall);
                    }
                }
            }
            state.titans = state.titans.filter((titan) => !titan.gone);
            // And what was in the air comes down, and costs nothing now.
            flyRocks(true);
            return;
        }
        state.step += 1;
        state.time = state.step * dt;

        const entry = stepWaves(waves, state.time, living(), config, level);
        if (entry) {
            const titan = createTitan(nextId++, entry, config, level);
            state.titans.push(titan);
            state.released += 1;
            events.push({ type: 'released', id: titan.id, kind: titan.kind, lane: titan.laneId, health: titan.maxHp });
        }

        stepPickups(pickups, state.time, config.pickups, events);

        holdBehind();
        for (const titan of state.titans) {
            const told = events.length;
            const blow = stepTitan(titan, dt, config, events);
            if (blow > 0) {
                state.health = Math.max(0, state.health - blow);
                state.stats.taken += blow;
                events.push({ type: 'damaged', id: titan.id, amount: blow, health: state.health });
            }
            // What it let go of this step is a boulder now, and what its
            // foot came down on is flattened.
            const said = events.slice(told);
            for (const event of said) {
                if (event.id !== titan.id) continue;
                if (event.type === 'throw') throwRock(titan, event.side);
                else if (event.type === 'footfall') footDown(titan, event);
            }
        }
        flyRocks();
        if (state.titans.some((titan) => titan.gone)) {
            for (const titan of state.titans) if (titan.gone) frames.delete(titan.id);
            state.titans = state.titans.filter((titan) => !titan.gone);
        }

        // The setting's clock, if the page handed it in.
        if (Number.isFinite(input.clock)) state.clock = input.clock;
        state.aim.yaw = clamp(Number(input.yaw) || 0, -config.seat.yawLimit, config.seat.yawLimit);
        state.aim.pitch = clamp(Number(input.pitch) || 0, -config.seat.pitchDown, config.seat.pitchUp);
        const dir = aimRay(state.aim.yaw, state.aim.pitch);
        pressed = Boolean(input.fire);

        const given = stepRepair(state.radio, dt, config);
        if (given > 0) state.health = Math.min(state.maxHealth, state.health + given);
        if (state.radio.strike && state.step >= state.radio.strike.lands) landStrike();
        // A tap takes an icon as a round would, and forgives a finger more.
        for (const tap of input.taps || []) {
            const hit = iconHit(eye, aimRay(Number(tap.yaw) || 0, Number(tap.pitch) || 0), pickups, config.pickups, config.pickups.tap);
            if (hit) take(hit.icon, 'tap');
        }

        const shot = stepTrigger(state.gun, dt, pressed, config, events);
        for (let i = 0; i < shot.count; i++) fire(shot, dir);

        // What arrives this step. Kept in the order it was fired.
        for (let i = 0; i < pending.length;) {
            if (pending[i].lands <= state.step) land(pending.splice(i, 1)[0]);
            else i += 1;
        }
        flyRockets();
        // A fuse an air strike lit runs down, and that one goes up.
        for (const hazard of stepFuses(hazards, dt)) {
            if (blowUp(hazards, hazard)) goUp(hazard, 'strike');
        }
        // Whether a titan out of the ground is within the blast of one that
        // could still go up (teach.js tells the visitor so, once).
        hazards.near = living().some((titan) => {
            if (titan.state === 'rising') return false;
            const at = lanePoint(titan.lane, titan.walked);
            return hazards.list.some((hazard) => isLive(hazard) && Math.hypot(hazard.x - at.x, hazard.z - at.z) <= config.hazards[hazard.kind].radius);
        });

        // A call is made on the step its button goes down, not for as long
        // as it is held. LAST in the step, so every timer a call starts
        // (the reload, the repair, the strike) begins counting on the next
        // one and runs its whole length, to the step.
        for (const [kind, key] of [['ammo', 'callAmmo'], ['repair', 'callRepair'], ['air', 'callAir']]) {
            const down = Boolean(input[key]);
            if (down && !held[kind]) call(kind);
            held[kind] = down;
        }

        if (allReleased(waves) && living().length === 0) finish('won');
        else if (state.health <= 0) finish('lost');
    }

    return {
        state,
        step,
        /** What happened since the last drain, oldest first. */
        drain() {
            const out = events;
            events = [];
            return out;
        },
        /** A titan's pose and place, this step. */
        placed(titan) {
            framesFor(titan);
            return frames.get(titan.id).placed;
        },
        /** A titan's bones in the world, this step. */
        frames: framesFor,
        /** What the reticle is on, this step (gun.js `sight`). */
        sight: sightNow,
        /**
         * Why each call would be refused if it were made now, or null where
         * it would go through: `{ ammo, repair, air }`. `aimed` is what the
         * reticle is on, if that is already known. Changes nothing.
         */
        refusals(aimed = null) {
            return { ammo: ask('ammo').why, repair: ask('repair').why, air: ask('air', aimed || sightNow()).why };
        },
        /** Rounds, rockets and boulders in the air, for the view to draw. */
        flying() {
            return { pending, rockets, rocks: state.rocks };
        },
        /**
         * A SCREENSHOT ADDRESS'S WAY TO FELL A TITAN ON THE SPOT (`?ending=`,
         * qa.js), as a blow of the rules' own (`hit`, titans.js hurtTitan)
         * and counted as one. No visitor's input reaches it. Returns the
         * damage dealt (none to a titan already down, or one not here).
         */
        fell(id, hit) {
            const titan = state.titans.find((one) => one.id === id);
            if (!titan || !isLiving(titan) || state.phase !== 'running') return 0;
            return hurt(titan, hit);
        },
        /**
         * A SCREENSHOT ADDRESS'S WAY TO END THE LINE (`?ending=lost`, TASKS
         * T9c): the blow of titan `id` lands on the emplacement and takes
         * all the health it has left, as a titan's own strike lands one, so
         * the next step decides the run as a loss. No visitor's input
         * reaches it. Returns what it took (nothing from a run decided).
         */
        ruin(id) {
            if (state.phase !== 'running' || !(state.health > 0)) return 0;
            const amount = state.health;
            state.health = 0;
            state.stats.taken += amount;
            events.push({ type: 'strike', id, damage: amount });
            events.push({ type: 'damaged', id, amount, health: 0 });
            return amount;
        },
        level,
        eye
    };
}
