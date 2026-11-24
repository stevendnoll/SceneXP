// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The gun's rules (www/titan/js/gun.js): the cadence, the belt and its
 * reload, the reserve, the weapon in hand, what the sight is on, and what a
 * round is worth by how far it flew.
 *
 * What happens when a round ARRIVES needs titans, and is in
 * tests/titan-sim: a round lands on the bone it was fired at though the leg
 * has moved, and a round at a dead titan does nothing.
 */
const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const {
    stepCadence, WEAPONS, createGun, intervalOf, startReload, giveWeapon, stepTrigger, sight, flightSteps, strengthAt
} = await import('../www/titan/js/gun.js');
const { buildOf, framesOf, pointIn } = await import('../www/titan/js/rig.js');
const { shapesOf } = await import('../www/titan/js/zones.js');
const { createPickups, stepPickups } = await import('../www/titan/js/pickups.js');

const INTERVAL = 1 / CONFIG.gun.roundsPerSecond;
const CAP = CONFIG.gun.maxPerFrame;

/** Hold the trigger for `seconds`, in frames of `frame` seconds. */
function hold(seconds, frame, primed = INTERVAL) {
    let acc = primed;
    let rounds = 0;
    for (let t = 0; t < seconds - 1e-9; t += frame) {
        const due = stepCadence(acc, frame, INTERVAL, CAP);
        acc = due.accumulator;
        rounds += due.rounds;
    }
    return rounds;
}

test('a primed gun fires on the first frame the trigger is held', () => {
    expect(stepCadence(INTERVAL, 1 / 60, INTERVAL, CAP).rounds).toBe(1);
    // An unprimed one waits its interval.
    expect(stepCadence(0, 1 / 60, INTERVAL, CAP).rounds).toBe(0);
});

test('THE RATE IS THE RATE AT ANY FRAME RATE: ten rounds a second, whatever the frames are', () => {
    for (const fps of [30, 60, 120, 144]) {
        const fired = hold(5, 1 / fps);
        // One for the priming, then the rate.
        expect(Math.abs(fired - (5 * CONFIG.gun.roundsPerSecond + 1))).toBeLessThanOrEqual(1);
    }
});

test('a long frame fires the rounds it earned, not one', () => {
    const due = stepCadence(0, 0.25, INTERVAL, 10);
    expect(due.rounds).toBe(2);
    expect(due.accumulator).toBeCloseTo(0.05, 12);
});

test('THE CAP THROWS THE BACKLOG AWAY: a tab back from a minute away does not empty the belt', () => {
    const due = stepCadence(0, 60, INTERVAL, CAP);
    expect(due.rounds).toBe(CAP);
    expect(due.accumulator).toBe(0);
    // And the next frame is an ordinary one: nothing was deferred.
    expect(stepCadence(due.accumulator, 1 / 60, INTERVAL, CAP).rounds).toBe(0);
});

test('a frame that earns exactly the cap keeps its remainder', () => {
    const due = stepCadence(0, INTERVAL * CAP + 0.01, INTERVAL, CAP);
    expect(due.rounds).toBe(CAP);
    expect(due.accumulator).toBeCloseTo(0.01, 12);
});

test('nonsense in is no rounds out', () => {
    expect(stepCadence(0, 1, 0, CAP)).toEqual({ rounds: 0, accumulator: 0 });
    expect(stepCadence(0, 1, -1, CAP)).toEqual({ rounds: 0, accumulator: 0 });
    expect(stepCadence(0, -1, INTERVAL, CAP)).toEqual({ rounds: 0, accumulator: 0 });
    expect(stepCadence(0, NaN, INTERVAL, CAP)).toEqual({ rounds: 0, accumulator: 0 });
});

// ---- The belt, the reload, the reserve, the weapon in hand ---------------------

const DT = 1 / CONFIG.sim.hz;

/** Hold (or do not hold) the trigger for `seconds` of rule steps. */
function trigger(gun, seconds, firing = true, events = []) {
    let count = 0;
    let reserve = 0;
    const weapons = new Set();
    for (let i = 0; i < Math.round(seconds / DT); i++) {
        const shot = stepTrigger(gun, DT, firing, CONFIG, events);
        count += shot.count;
        if (shot.count) weapons.add(shot.weapon);
        if (shot.reserve) reserve += shot.count;
    }
    return { count, reserve, weapons: [...weapons], events };
}

describe('the belt', () => {
    test('a full belt, the machine gun in hand, and the first press fires at once', () => {
        const gun = createGun(CONFIG);
        expect(gun).toMatchObject({ weapon: 'mg', belt: CONFIG.gun.belt, beltMax: CONFIG.gun.belt, reloading: 0, shots: 0 });
        expect(stepTrigger(gun, DT, true, CONFIG, [])).toEqual({ count: 1, weapon: 'mg', reserve: false });
        expect(gun.belt).toBe(CONFIG.gun.belt - 1);
        expect(WEAPONS[0]).toBe('mg');
    });

    test('ten rounds a second, one off the belt for each, and none while the trigger is up', () => {
        const gun = createGun(CONFIG);
        expect(trigger(gun, 3).count).toBe(30);
        expect(gun.belt).toBe(CONFIG.gun.belt - 30);
        expect(trigger(gun, 5, false).count).toBe(0);
        expect(gun.belt).toBe(CONFIG.gun.belt - 30);
        // Tapping is no faster than holding: ten presses a second is ten rounds.
        let tapped = 0;
        for (let i = 0; i < 600; i++) tapped += stepTrigger(gun, DT, i % 2 === 0, CONFIG, []).count;
        expect(tapped).toBeLessThanOrEqual(100);
        expect(tapped).toBeGreaterThan(40);
    });

    test('THE GUN IS NEVER QUITE SILENT: an empty belt falls back to slow single shots that do not run out (PRD 9.2.5)', () => {
        const gun = createGun(CONFIG);
        const events = [];
        const whole = trigger(gun, CONFIG.gun.belt / CONFIG.gun.roundsPerSecond, true, events);
        expect(whole.count).toBe(CONFIG.gun.belt);
        expect(whole.reserve).toBe(0);
        expect(gun.belt).toBe(0);
        // It says so once, on the round that emptied it.
        expect(events.filter((e) => e.type === 'belt-empty')).toHaveLength(1);
        const dry = trigger(gun, 60, true, events);
        expect(dry.reserve).toBe(dry.count);
        expect(dry.count).toBeGreaterThanOrEqual(60 * CONFIG.gun.reservePerSecond - 1);
        expect(dry.count).toBeLessThanOrEqual(60 * CONFIG.gun.reservePerSecond + 1);
        expect(gun.belt).toBe(0);
        expect(events.filter((e) => e.type === 'belt-empty')).toHaveLength(1);
        expect(intervalOf(gun, CONFIG)).toBeCloseTo(1 / CONFIG.gun.reservePerSecond, 12);
        // Far slower than the belt, and not nothing.
        expect(CONFIG.gun.reservePerSecond).toBeLessThan(CONFIG.gun.roundsPerSecond / 4);
        expect(CONFIG.gun.reservePerSecond).toBeGreaterThanOrEqual(1);
    });

    test('a reload silences it for its whole length, the reserve included, and then the belt is full', () => {
        const gun = createGun(CONFIG);
        trigger(gun, 4);
        const events = [];
        startReload(gun, CONFIG, events);
        expect(events).toEqual([{ type: 'reload-start', seconds: CONFIG.gun.reload }]);
        const steps = Math.round(CONFIG.gun.reload / DT);
        let fired = 0;
        for (let i = 0; i < steps - 1; i++) fired += stepTrigger(gun, DT, true, CONFIG, events).count;
        expect(fired).toBe(0);
        expect(gun.belt).toBe(CONFIG.gun.belt - 40);
        expect(events).toHaveLength(1);
        // The step that completes it fills the belt and fires from it.
        expect(stepTrigger(gun, DT, true, CONFIG, events)).toEqual({ count: 1, weapon: 'mg', reserve: false });
        expect(events[1]).toEqual({ type: 'reload-end', belt: CONFIG.gun.belt });
        expect(gun.belt).toBe(CONFIG.gun.belt - 1);
        expect(gun.reloading).toBe(0);
    });
});

describe('a pickup weapon', () => {
    test('it comes with its own shots at its own pace, and the first is at once', () => {
        for (const weapon of WEAPONS.filter((w) => w !== 'mg')) {
            const gun = createGun(CONFIG);
            trigger(gun, 2);
            const events = [];
            giveWeapon(gun, weapon, CONFIG, events);
            const spec = CONFIG.weapons[weapon];
            expect(events).toEqual([{ type: 'weapon', weapon, shots: spec.shots }]);
            expect(intervalOf(gun, CONFIG)).toBeCloseTo(1 / spec.perSecond, 12);
            expect(stepTrigger(gun, DT, true, CONFIG, events)).toEqual({ count: 1, weapon, reserve: false });
            // Then one every interval: over three intervals more, three more.
            const more = trigger(gun, 3 / spec.perSecond + 0.02);
            expect([weapon, more.count]).toEqual([weapon, Math.min(3, spec.shots - 1)]);
            expect(more.weapons.every((w) => w === weapon)).toBe(true);
        }
    });

    test('THE BELT COMES BACK EXACTLY AS IT WAS LEFT when the pickup is spent (PRD 11.2.7)', () => {
        for (const weapon of WEAPONS.filter((w) => w !== 'mg')) {
            const gun = createGun(CONFIG);
            trigger(gun, 7.3);
            const left = gun.belt;
            expect(left).toBe(CONFIG.gun.belt - 73);
            const events = [];
            giveWeapon(gun, weapon, CONFIG, events);
            const spec = CONFIG.weapons[weapon];
            const spent = trigger(gun, spec.shots / spec.perSecond + 1, true, events);
            // Every one of its shots, then the machine gun again.
            const own = spent.events.filter((e) => e.type === 'weapon');
            expect(own[own.length - 1]).toEqual({ type: 'weapon', weapon: 'mg', shots: 0 });
            expect(gun.weapon).toBe('mg');
            expect(gun.shots).toBe(0);
            // The belt lost only what the machine gun fired after it came back.
            const after = spent.count - spec.shots;
            expect(after).toBeGreaterThanOrEqual(0);
            expect([weapon, gun.belt]).toEqual([weapon, left - after]);
        }
    });

    test('the belt is not touched while another weapon is in hand, and a reload called meanwhile still fills it', () => {
        const gun = createGun(CONFIG);
        trigger(gun, 5);
        giveWeapon(gun, 'flak', CONFIG, []);
        startReload(gun, CONFIG, []);
        const fired = trigger(gun, 3);
        // The cannon is not silenced by the machine gun's reload.
        expect(fired.weapons).toEqual(['flak']);
        expect(fired.count).toBe(3 * CONFIG.weapons.flak.perSecond);
        expect(gun.belt).toBe(CONFIG.gun.belt);
        expect(gun.weapon).toBe('flak');
    });

    test('a second pickup replaces the first, with a full load of its own (PRD 11.2.8)', () => {
        const gun = createGun(CONFIG);
        giveWeapon(gun, 'rockets', CONFIG, []);
        trigger(gun, 2);
        expect(gun.shots).toBeLessThan(CONFIG.weapons.rockets.shots);
        giveWeapon(gun, 'lance', CONFIG, []);
        expect(gun).toMatchObject({ weapon: 'lance', shots: CONFIG.weapons.lance.shots });
        expect(stepTrigger(gun, DT, true, CONFIG, []).count).toBe(1);
    });

    test('each is worth picking up, and none is the machine gun with a different name', () => {
        const { rockets, flak, lance } = CONFIG.weapons;
        // Rockets are slow enough to have to be led, and a round is not.
        expect(rockets.speed).toBeLessThan(CONFIG.gun.speed / 3);
        // A shell is slower than a round and bursts wide enough to forgive.
        expect(flak.speed).toBeLessThan(CONFIG.gun.speed);
        expect(flak.burst).toBeGreaterThan(CONFIG.titans.frame.thick.thigh[0] / 2);
        expect(flak.damage).toBeGreaterThan(CONFIG.gun.damage);
        // A lance shot is a rare, heavy thing.
        expect(lance.shots).toBeLessThanOrEqual(6);
        expect(lance.damage).toBeGreaterThan(CONFIG.gun.damage * 30);
        // A whole pickup is worth about a standard titan, and not three.
        const walker = CONFIG.titans.kinds.walker.health;
        for (const [name, total] of [['rockets', rockets.shots * rockets.damage], ['flak', flak.shots * flak.damage * 1.5], ['lance', lance.shots * lance.damage * 1.5]]) {
            expect([name, total > walker * 0.6, total < walker * 2]).toEqual([name, true, true]);
        }
    });
});

describe('what the sight is on', () => {
    const EYE = [0, CONFIG.seat.eyeHeight, 0];
    const build = buildOf('walker', CONFIG.titans);
    const frames = framesOf(build, {}, { x: 0, y: build.hipHeight, z: -300, heading: 0 });
    const titan = { id: 7 };
    const targets = { titans: [{ titan, shapes: shapesOf(build), frames }], icons: null };
    const toward = (to) => {
        const d = [to[0] - EYE[0], to[1] - EYE[1], to[2] - EYE[2]];
        const n = Math.hypot(...d);
        return d.map((v) => v / n);
    };
    const chest = pointIn(frames.chest, [0, build.chest / 2, 0]);

    test('a titan, the plain, or the sky, and how far away', () => {
        const onChest = sight(EYE, toward(chest), targets, CONFIG);
        expect(onChest).toMatchObject({ kind: 'titan', titan });
        expect(onChest.shape.name).toBe('chest');
        expect(onChest.t).toBeGreaterThan(290);
        expect(onChest.t).toBeLessThan(300);
        // Down at the plain in front of it.
        const ground = sight(EYE, toward([40, 0, -150]), targets, CONFIG);
        expect(ground.kind).toBe('ground');
        expect(ground.point[1]).toBeCloseTo(0, 9);
        expect(ground.point[0]).toBeCloseTo(40, 6);
        // Up past its shoulder.
        const sky = sight(EYE, toward([80, 90, -300]), targets, CONFIG);
        expect(sky).toMatchObject({ kind: 'sky', t: CONFIG.gun.reach });
        expect(Math.hypot(sky.point[0] - EYE[0], sky.point[1] - EYE[1], sky.point[2] - EYE[2])).toBeCloseTo(CONFIG.gun.reach, 6);
    });

    test('the nearest thing has it: a foot in front of the plain behind it, and an icon in front of a titan', () => {
        // A ray at the foot would go on to meet the plain behind it.
        const foot = pointIn(frames.footL, [0, -build.ankle / 2, build.footFront - 1]);
        expect(sight(EYE, toward(foot), targets, CONFIG).shape.name).toBe('footL');
        // An icon hung on the line to the chest.
        const icons = createPickups([{ at: 0, bearing: 0, height: 0, weapon: 'lance' }]);
        stepPickups(icons, 0, CONFIG.pickups, []);
        const dir = toward(chest);
        icons.live[0].point = [EYE[0] + dir[0] * 35, EYE[1] + dir[1] * 35, EYE[2] + dir[2] * 35];
        const met = sight(EYE, dir, { ...targets, icons }, CONFIG);
        expect(met.kind).toBe('icon');
        expect(met.icon).toBe(icons.live[0]);
        expect(met.t).toBeCloseTo(35 - CONFIG.pickups.size / 2, 6);
    });

    test('nothing past its reach: a rocket looks only as far as it flies this step', () => {
        const dir = toward(chest);
        expect(sight(EYE, dir, targets, CONFIG, 100).kind).toBe('sky');
        expect(sight(EYE, dir, targets, CONFIG, 100).t).toBe(100);
        expect(sight(EYE, dir, targets, CONFIG, 290).kind).toBe('sky');
        expect(sight(EYE, dir, targets, CONFIG, 299).kind).toBe('titan');
        // And the plain is not met past it either.
        expect(sight(EYE, toward([0, 0, -150]), targets, CONFIG, 100).kind).toBe('sky');
    });
});

describe('a round in the air', () => {
    test('it takes as many steps as its distance over its speed, and never none', () => {
        const hz = CONFIG.sim.hz;
        expect(flightSteps(700, 700, hz)).toBe(hz);
        expect(flightSteps(380, CONFIG.gun.speed, hz)).toBe(Math.round(380 / CONFIG.gun.speed * hz));
        expect(flightSteps(0.5, 700, hz)).toBe(1);
        expect(flightSteps(0, 700, hz)).toBe(1);
        // About half a second to a titan that has just emerged, an eighth at the line.
        expect(flightSteps(380, CONFIG.gun.speed, hz) / hz).toBeCloseTo(0.54, 1);
        expect(flightSteps(90, CONFIG.gun.speed, hz) / hz).toBeCloseTo(0.13, 1);
    });

    test('IT LOSES STRENGTH WITH DISTANCE: all of it to where a titan emerges, a floor of it deep in the fog', () => {
        const f = CONFIG.gun.falloff;
        expect(strengthAt(0, f)).toBe(1);
        expect(strengthAt(f.from, f)).toBe(1);
        expect(strengthAt((f.from + f.to) / 2, f)).toBeCloseTo((1 + f.floor) / 2, 12);
        expect(strengthAt(f.to, f)).toBe(f.floor);
        expect(strengthAt(5000, f)).toBe(f.floor);
        // Never more the further it goes.
        for (let d = 0; d < 800; d += 10) expect(strengthAt(d + 10, f)).toBeLessThanOrEqual(strengthAt(d, f));
        // Full strength on everything the visitor can see clearly, and still
        // something on the lights in the fog (PRD 8.3: those shots count).
        expect(f.from).toBeGreaterThanOrEqual(CONFIG.stages.emerged);
        expect(f.floor).toBeGreaterThan(0);
        expect(f.floor).toBeLessThan(0.5);
    });
});
