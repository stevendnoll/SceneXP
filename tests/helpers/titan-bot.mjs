// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * Scripted players for Titan Defense (specs/titan PLANNING 15.3).
 *
 * A player here is a few stated numbers, and it plays through the real
 * `sim.step`, one step at a time, seeing only what a visitor could see. It
 * is used by tests/titan-balance and by scripts/titan-balance.mjs, which
 * prints the table the numbers in the config are tuned against.
 *
 * WHAT A PLAYER IS:
 *
 *   wobble   how unsteady the aim is, in degrees. NOT a chance to hit. A
 *            hand is unsteady by an ANGLE, so the same hand misses a head at
 *            four hundred meters and cannot miss a chest at the line. A
 *            player with a fixed chance to hit would be as good in the fog
 *            as up close, and the fog is where that matters most. The share
 *            of rounds that land is an OUTCOME, reported in the table.
 *   weak     how often it chooses a seam to aim at: the head, the neck, a
 *            knee or the chest, each of which takes more damage. (The
 *            rules call only the first three "weak points" since
 *            2026-11-24, and mark only those. A player still aims for all
 *            four, so a run reports both: `seamRate` and `weakRate`.)
 *   react    seconds before it fires on a new target.
 *   slew     how fast it can swing the gun, degrees a second.
 *   from     the stage of a titan's arrival at which it starts to shoot.
 *   icons    the chance it notices a weapon icon and goes for it. Knowing
 *            the schedule is what the skilled player has learned.
 *   lead     whether it aims an air strike ahead of a walking titan.
 *   rubble   the chance it notices a boulder a titan has thrown and turns
 *            the gun on it. Shooting one down is a matter of the same
 *            unsteady hand, on a target the size of a house.
 *
 * NO TWO RUNS BY ONE PLAYER ARE ALIKE, as no two attempts by one person
 * are. Each run draws a `form` (a good day or a bad one) that scales how
 * steady and how quick the player is, and now and then the player lapses and
 * stops firing for a moment. Without these the first table was a cliff:
 * three runs of the same player ended within five seconds of each other on
 * ten health, so a win rate was either all or nothing and "about half"
 * could not be tuned toward.
 *
 * THE MISSES ARE SEEDED PER RUN and the source is never shared between
 * runs, so changing one setting cannot appear to move a result it never
 * touched (the "seed per trial" lesson).
 *
 * THESE SET A STARTING POINT. They are not evidence about a real player:
 * no bot gets flustered when a second titan appears, and none learns the
 * icon schedule. Steve's hands overrule them at T2.
 */

import { createSim } from '../../www/titan/js/sim.js';
import { shapesOf } from '../../www/titan/js/zones.js';
import { pointIn } from '../../www/titan/js/rig.js';
import { lanePoint, STAGES } from '../../www/titan/js/field.js';
import { isLiving } from '../../www/titan/js/titans.js';
import { heldAt } from '../../www/titan/js/radio.js';
import { rockAt, timeLeft } from '../../www/titan/js/rubble.js';

const DEG = Math.PI / 180;

export const PLAYERS = Object.freeze({
    modest: { wobble: 3, weak: 0.25, react: 0.9, slew: 45, from: 'emerged', icons: 0, lead: false, rubble: 0.6 },
    competent: { wobble: 1.5, weak: 0.45, react: 0.6, slew: 100, from: 'silhouette', icons: 0.6, lead: false, rubble: 0.9 },
    skilled: { wobble: 0.6, weak: 0.7, react: 0.3, slew: 170, from: 'lights', icons: 1, lead: true, rubble: 1 }
});

/** mulberry32: a small seeded source. */
export function seeded(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const SHAPES = {};
const shapesFor = (titan) => SHAPES[titan.kind] || (SHAPES[titan.kind] = shapesOf(titan.build));

/** The middle of one of a titan's boxes, in the world, this step. */
function boxPoint(sim, titan, name) {
    const shape = shapesFor(titan).find((one) => one.name === name);
    return pointIn(sim.frames(titan)[shape.bone], shape.center);
}

/**
 * The yaw and pitch that put the reticle on a world point, from the seat.
 * For tests that need a perfect shot.
 */
export function anglesTo(point, config) {
    return {
        yaw: Math.atan2(point[0], -point[2]),
        pitch: Math.atan2(point[1] - config.seat.eyeHeight, Math.hypot(point[0], point[2]))
    };
}

/** The yaw and pitch that put the reticle on the middle of one of a titan's
 *  boxes ('chest', 'head', 'kneeL', 'thighR', ...), this step. */
export function aimAtBox(sim, titan, name, config) {
    return anglesTo(boxPoint(sim, titan, name), config);
}

/**
 * Step a run with a perfect shot who holds the trigger on `box` of the
 * nearest living titan, until `until(sim, events)` says stop or `seconds`
 * pass. Returns every event. A blunt instrument for getting a run to a
 * moment worth testing.
 */
export function marksman(sim, config, until, { box = 'chest', seconds = 900, fire = true } = {}) {
    const all = [];
    const limit = sim.state.step + seconds * config.sim.hz;
    while (sim.state.phase === 'running' && sim.state.step < limit) {
        const target = sim.state.titans.filter(isLiving).sort((a, b) => a.range - b.range)[0];
        const aim = target ? aimAtBox(sim, target, box, config) : { yaw: 0, pitch: 0 };
        sim.step({ ...aim, fire: fire && Boolean(target), callAmmo: sim.state.gun.belt === 0 });
        const events = sim.drain();
        all.push(...events);
        if (until && until(sim, events)) break;
    }
    return all;
}

/** How soon a titan will be striking: seconds of walking it has left. */
function urgency(titan) {
    const pace = titan.build.step * titan.speed / titan.build.stepSeconds;
    // Still climbing out of the ground: what is left of the climb, and then
    // the whole walk.
    if (titan.state === 'rising') return (titan.rise - titan.t) + titan.lane.length / pace;
    if (titan.state !== 'walking' && !(titan.stagger && titan.stagger.from === 'walk')) return 0;
    return (titan.lane.length - titan.walked) / (titan.build.step * titan.speed / titan.build.stepSeconds);
}

/** A scripted player. `input(sim)` is what it does this step. */
export function createBot(player, seed, config) {
    const random = seeded(seed);
    const gauss = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
    const dt = 1 / config.sim.hz;
    const eye = config.seat.eyeHeight;
    const seesFrom = STAGES.indexOf(player.from);

    // A good day or a bad one: about two runs in three are within a
    // quarter of the player's stated numbers.
    const form = Math.exp(gauss() * 0.25);
    const wobble = player.wobble * form;
    const react = player.react * form;
    // Which icons this run's player notices, decided as each appears.
    const noticed = new Map();
    const wants = (icon) => {
        if (!noticed.has(icon.id)) noticed.set(icon.id, random() < player.icons);
        return noticed.get(icon.id);
    };
    // Which boulders this run's player notices, decided as each is thrown.
    const spotted = new Map();
    const spots = (rock) => {
        if (!spotted.has(rock.id)) spotted.set(rock.id, random() < player.rubble);
        return spotted.get(rock.id);
    };
    let rockTarget = null;
    let rockSince = 0;
    let lapseAt = 4 + random() * 8;
    let lapseUntil = 0;

    const aim = { yaw: 0, pitch: 0 };
    const error = { yaw: 0, pitch: 0, toYaw: 0, toPitch: 0, until: 0 };
    let target = null;
    let since = 0;
    let zone = 'chest';
    let zoneUntil = 0;
    let quiet = 0;
    // A strike being aimed: where, and the step to call on.
    let marking = null;

    const anglesTo = (point) => ({
        yaw: Math.atan2(point[0], -point[2]),
        pitch: Math.atan2(point[1] - eye, Math.hypot(point[0], point[2]))
    });

    function chooseZone(titan) {
        // A titan at the line is the one thing a player who knows the game
        // plays differently: fold a knee to stop the blows, then go for the
        // head while it is down in reach.
        if (titan.state !== 'walking' && random() < player.weak) {
            if (titan.stagger) return 'head';
            return titan.knee.R > titan.knee.L ? 'kneeR' : 'kneeL';
        }
        if (random() >= player.weak) return random() < 0.5 ? 'pelvis' : 'thighL';
        // Past the fog line only the chest is a fair target for anyone.
        if (titan.range > config.stages.emerged) return 'chest';
        const roll = random();
        if (roll < 0.45) return 'chest';
        if (roll < 0.75) return titan.knee.R > titan.knee.L ? 'kneeR' : 'kneeL';
        return roll < 0.95 ? 'head' : 'neck';
    }

    function strikePoint(sim, time) {
        const state = sim.state;
        if (state.radio.strike || marking) return null;
        // Keep a call back for ammunition unless only two are ever held.
        const spare = state.radio.calls >= 3 ? 2 : 1;
        if (heldAt(state.radio, time) < spare) return null;
        const air = config.radio.air;
        for (const titan of state.titans) {
            if (!isLiving(titan) || titan.stage !== 'emerged' || titan.hp < air.damage * 0.5) continue;
            if (titan.state !== 'walking' && !titan.stagger) {
                return [titan.lane.to.x, 0, titan.lane.to.z];
            }
            if (player.lead && titan.state === 'walking' && titan.range > air.nearest + 60) {
                const ahead = titan.walked + (titan.build.step * titan.speed / titan.build.stepSeconds) * air.delay;
                const spot = lanePoint(titan.lane, Math.min(titan.lane.length, ahead));
                if (Math.hypot(spot.x, spot.z) >= air.nearest) return [spot.x, 0, spot.z];
            }
        }
        return null;
    }

    function input(sim) {
        const state = sim.state;
        const time = state.time;
        const out = { yaw: aim.yaw, pitch: aim.pitch, fire: false, callAmmo: false, callRepair: false, callAir: false };

        // The calls, each asked once and then left alone for a second.
        if (time >= quiet) {
            const gun = state.gun;
            if (gun.belt / gun.beltMax < 0.25 && !(gun.reloading > 0)) {
                out.callAmmo = true;
                quiet = time + 1;
            } else if (state.health < state.maxHealth * 0.6 && !(state.radio.repair > 0)) {
                out.callRepair = true;
                quiet = time + 1;
            }
        }
        if (!marking && time >= quiet) {
            const point = strikePoint(sim, time);
            if (point) marking = { point, at: time + 0.6 };
        }

        // What to point at.
        let want = null;
        let mayFire = false;
        if (marking) {
            want = marking.point;
            if (time >= marking.at) {
                out.callAir = true;
                marking = null;
                quiet = time + 1;
            }
        } else if (state.rocks.some(spots)) {
            // A boulder in the air comes before anything else: the one
            // that will land soonest. It takes a moment to turn to.
            const rock = state.rocks.filter(spots).sort((a, b) => timeLeft(a) - timeLeft(b))[0];
            if (rock.id !== rockTarget) {
                rockTarget = rock.id;
                rockSince = time;
            }
            want = rockAt(rock);
            mayFire = time - rockSince >= react;
            // Its titan is looked back at afresh afterward.
            target = null;
        } else if (state.icons.some(wants)) {
            want = state.icons.find(wants).point;
            mayFire = true;
        } else {
            const seen = state.titans
                .filter((titan) => isLiving(titan) && STAGES.indexOf(titan.stage) >= seesFrom)
                .sort((a, b) => urgency(a) - urgency(b) || a.hp - b.hp || a.id - b.id)[0] || null;
            if (seen !== target) {
                target = seen;
                since = time;
                zoneUntil = 0;
            }
            if (target) {
                if (time >= zoneUntil) {
                    zone = chooseZone(target);
                    zoneUntil = time + 1.5;
                }
                want = boxPoint(sim, target, zone);
                // A rocket is slow enough to need leading.
                if (state.gun.weapon === 'rockets' && target.state === 'walking') {
                    const flight = Math.hypot(want[0], want[2]) / config.weapons.rockets.speed;
                    const speed = target.build.step * target.speed / target.build.stepSeconds;
                    want = [want[0] + target.lane.dir.x * speed * flight, want[1], want[2] + target.lane.dir.z * speed * flight];
                }
                mayFire = time - since >= react;
            }
        }

        // An unsteady hand: a new offset a few times a second, eased into.
        if (time >= error.until) {
            error.toYaw = gauss() * wobble * DEG;
            error.toPitch = gauss() * wobble * DEG;
            error.until = time + 0.3;
        }
        error.yaw += (error.toYaw - error.yaw) * Math.min(1, dt * 8);
        error.pitch += (error.toPitch - error.pitch) * Math.min(1, dt * 8);

        // A lapse: the trigger let go for a moment, every so often.
        if (time >= lapseAt) {
            lapseUntil = time + (0.6 + random() * 1.4) * form;
            lapseAt = time + 5 + random() * 10;
        }
        if (time < lapseUntil) mayFire = false;

        if (want) {
            const to = anglesTo(want);
            const most = player.slew * DEG * dt;
            const dy = to.yaw - aim.yaw;
            const dp = to.pitch - aim.pitch;
            const far = Math.hypot(dy, dp);
            const share = far > most ? most / far : 1;
            aim.yaw += dy * share;
            aim.pitch += dp * share;
            out.fire = mayFire && far <= 2 * DEG + most;
        }
        // A weapon just taken does not fire with the press that took it
        // (gun.js giveWeapon), and a visitor who sees it come up lets go.
        if (state.gun.waiting) out.fire = false;
        out.yaw = aim.yaw + error.yaw;
        out.pitch = aim.pitch + error.pitch;
        return out;
    }

    return { input };
}

/**
 * One whole run by a scripted player. Returns what the balance table needs:
 * the result, how long it took, what was fired and landed, the calls made,
 * how far out each titan fell, and how many blows the emplacement took.
 */
export function playRun(config, difficulty, playerName, seed, { maxSeconds = 1200 } = {}) {
    const sim = createSim(config, difficulty);
    const bot = createBot(PLAYERS[playerName], seed, config);
    const fellAt = [];
    let blows = 0;
    let arrived = 0;
    // Rounds that hurt a titan, and how many of those were on a seam.
    let landed = 0;
    let seams = 0;
    const limit = maxSeconds * config.sim.hz;
    while (sim.state.phase === 'running' && sim.state.step < limit) {
        sim.step(bot.input(sim));
        for (const event of sim.drain()) {
            if (event.type === 'death') {
                const titan = sim.state.titans.find((one) => one.id === event.id);
                if (titan) fellAt.push(titan.range);
            } else if (event.type === 'strike') {
                blows += 1;
            } else if (event.type === 'arrived') {
                arrived += 1;
            } else if (event.type === 'hit' && !event.spent && event.rock === undefined) {
                landed += 1;
                if (event.zone !== 'body') seams += 1;
            }
        }
    }
    const { stats, radio } = sim.state;
    return {
        result: sim.state.phase === 'running' ? 'timeout' : sim.state.phase,
        time: sim.state.time,
        felled: sim.state.felled,
        total: sim.state.total,
        health: sim.state.health,
        fired: stats.fired,
        hitRate: stats.fired ? stats.hits / stats.fired : 0,
        weakRate: stats.hits ? stats.weak / stats.hits : 0,
        seamRate: landed ? seams / landed : 0,
        calls: { ...radio.used },
        icons: stats.icons,
        fellAt,
        blows,
        arrived,
        // Boulders thrown at the line, and how many were shot down.
        thrown: stats.thrown,
        shotDown: stats.rocks,
        taken: stats.taken
    };
}

/**
 * Whether each of a schedule's first `count` icons had something to be used
 * on: one true or false for each, in order, true if at any moment of its ten
 * seconds a living titan was a silhouette or nearer. Played by a scripted
 * player, since it is the good players who clear the plain. The run stops
 * when the last of those icons has gone.
 */
export function iconsWithTargets(config, difficulty, playerName, seed, count = 1) {
    const sim = createSim(config, difficulty);
    const bot = createBot(PLAYERS[playerName], seed, config);
    const seen = [];
    const until = config.pickups[difficulty][Math.min(count, config.pickups[difficulty].length) - 1].at + config.pickups.live + 1;
    while (sim.state.phase === 'running' && sim.state.time < until) {
        sim.step(bot.input(sim));
        sim.drain();
        for (const icon of sim.state.icons) {
            if (icon.id > count) continue;
            const out = sim.state.titans.some((titan) => isLiving(titan) && (titan.stage === 'silhouette' || titan.stage === 'emerged'));
            seen[icon.id - 1] = Boolean(seen[icon.id - 1]) || out;
        }
    }
    return seen;
}

/** `runs` runs of one player on one difficulty, summed up. Seeds are
 *  `seed`, `seed + 7919`, and so on: far apart, not neighbors. */
export function playMany(config, difficulty, playerName, runs, seed = 1) {
    const all = [];
    for (let i = 0; i < runs; i++) all.push(playRun(config, difficulty, playerName, (seed + i * 7919) >>> 0));
    const won = all.filter((run) => run.result === 'won');
    const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);
    return {
        runs,
        wins: won.length,
        winRate: won.length / runs,
        timeouts: all.filter((run) => run.result === 'timeout').length,
        wonSeconds: mean(won.map((run) => run.time)),
        lostAt: mean(all.filter((run) => run.result === 'lost').map((run) => run.felled)),
        hitRate: mean(all.map((run) => run.hitRate)),
        weakRate: mean(all.map((run) => run.weakRate)),
        seamRate: mean(all.map((run) => run.seamRate)),
        ammo: mean(all.map((run) => run.calls.ammo)),
        repair: mean(all.map((run) => run.calls.repair)),
        air: mean(all.map((run) => run.calls.air)),
        icons: mean(all.map((run) => run.icons)),
        fellAt: mean(all.flatMap((run) => run.fellAt)),
        arrived: mean(all.map((run) => run.arrived)),
        blows: mean(all.map((run) => run.blows)),
        thrown: mean(all.map((run) => run.thrown)),
        shotDown: mean(all.map((run) => run.shotDown)),
        health: mean(won.map((run) => run.health)),
        all
    };
}
