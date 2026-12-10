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
            giveWeapon(gun, weapon, CONFIG, events, { now: true });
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
            giveWeapon(gun, weapon, CONFIG, events, { now: true });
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
        giveWeapon(gun, 'rockets', CONFIG, [], { now: true });
        startReload(gun, CONFIG, []);
        const fired = trigger(gun, 3);
        // The launcher is not silenced by the machine gun's reload.
        expect(fired.weapons).toEqual(['rockets']);
        expect(fired.count).toBe(Math.floor(3 * CONFIG.weapons.rockets.perSecond) + 1);
        expect(gun.belt).toBe(CONFIG.gun.belt);
        expect(gun.weapon).toBe('rockets');
    });

    describe('THE SAME WEAPON AGAIN IS MORE OF IT (Steve\'s QA, 2026-11-25: the rocket icons came twice as often)', () => {
        const R = CONFIG.weapons.rockets;

        test('rockets taken with rockets in hand add a load to what is left, and say how many came', () => {
            const gun = createGun(CONFIG);
            giveWeapon(gun, 'rockets', CONFIG, [], { now: true });
            const fired = trigger(gun, 3 / R.perSecond - 0.01);
            expect(fired.count).toBe(3);
            expect(gun.shots).toBe(R.shots - 3);
            const events = [];
            giveWeapon(gun, 'rockets', CONFIG, events);
            expect(gun.shots).toBe(2 * R.shots - 3);
            expect(events).toEqual([{ type: 'weapon', weapon: 'rockets', shots: 2 * R.shots - 3, added: R.shots }]);
        });

        test('never more than `most`: a load taken over a nearly full one is cut to what fits', () => {
            expect(R.most).toBeGreaterThanOrEqual(2 * R.shots);
            const gun = createGun(CONFIG);
            giveWeapon(gun, 'rockets', CONFIG, [], { now: true });
            giveWeapon(gun, 'rockets', CONFIG, [], { now: true });
            expect(gun.shots).toBe(Math.min(R.most, 2 * R.shots));
            const events = [];
            giveWeapon(gun, 'rockets', CONFIG, events);
            expect(gun.shots).toBe(R.most);
            expect(events[0].added).toBe(Math.min(R.shots, R.most - Math.min(R.most, 2 * R.shots)));
        });

        test('nothing waits, since nothing changed hands: held through the taking, the launcher fires on', () => {
            const gun = createGun(CONFIG);
            giveWeapon(gun, 'rockets', CONFIG, [], { now: true });
            expect(trigger(gun, 1).count).toBeGreaterThan(0);
            giveWeapon(gun, 'rockets', CONFIG, []);
            expect(gun).toMatchObject({ ready: 0, waiting: false });
            expect(trigger(gun, 1 / R.perSecond + 0.02).count).toBe(1);
        });

        test('taken over the machine gun it is a load of its own and waits as any weapon taken does', () => {
            const gun = createGun(CONFIG);
            trigger(gun, 1);
            const events = [];
            giveWeapon(gun, 'rockets', CONFIG, events);
            expect(gun).toMatchObject({ weapon: 'rockets', shots: R.shots, waiting: true });
            expect(events).toEqual([{ type: 'weapon', weapon: 'rockets', shots: R.shots }]);
        });
    });

    describe('A WEAPON JUST TAKEN WAITS (Steve\'s QA, 2026-11-25: "the weapon seems to fire a shot immediately after selection")', () => {
        const READY = CONFIG.pickups.ready;
        const steps = (seconds) => Math.round(seconds / DT);

        test('held through the taking, it fires nothing however long the trigger stays down', () => {
            for (const weapon of WEAPONS.filter((w) => w !== 'mg')) {
                const gun = createGun(CONFIG);
                trigger(gun, 1);
                giveWeapon(gun, weapon, CONFIG, []);
                const held = trigger(gun, 5);
                expect([weapon, held.count]).toEqual([weapon, 0]);
                expect(gun).toMatchObject({ weapon, shots: CONFIG.weapons[weapon].shots });
                // Let go for one step, and the next press fires at once.
                expect(stepTrigger(gun, DT, false, CONFIG, []).count).toBe(0);
                expect([weapon, stepTrigger(gun, DT, true, CONFIG, []).count]).toEqual([weapon, 1]);
            }
        });

        test('let go at once, it still waits `ready` seconds, then fires on the first step it may', () => {
            const gun = createGun(CONFIG);
            giveWeapon(gun, 'rockets', CONFIG, []);
            // Up for a step, then a tap every few steps, as a visitor tapping.
            stepTrigger(gun, DT, false, CONFIG, []);
            let fired = 0;
            for (let i = 1; i < steps(READY) - 1; i++) fired += stepTrigger(gun, DT, i % 4 === 0, CONFIG, []).count;
            expect(fired).toBe(0);
            expect(gun.shots).toBe(CONFIG.weapons.rockets.shots);
            // The step the wait runs out, a press fires.
            expect(stepTrigger(gun, DT, true, CONFIG, []).count).toBe(1);
        });

        test('taking one sets both, and a step with the trigger up clears the one and runs down the other', () => {
            const gun = createGun(CONFIG);
            giveWeapon(gun, 'rockets', CONFIG, []);
            expect(gun).toMatchObject({ ready: READY, waiting: true });
            stepTrigger(gun, DT, false, CONFIG, []);
            expect(gun.waiting).toBe(false);
            expect(gun.ready).toBeCloseTo(READY - DT, 9);
        });

        test('the machine gun coming back when a pickup is spent does not wait: held on, it fires on', () => {
            const gun = createGun(CONFIG);
            giveWeapon(gun, 'rockets', CONFIG, [], { now: true });
            const spec = CONFIG.weapons.rockets;
            const events = [];
            trigger(gun, spec.shots / spec.perSecond, true, events);
            expect(gun.weapon).toBe('mg');
            const after = trigger(gun, 0.5);
            expect(after.weapons).toEqual(['mg']);
            expect(after.count).toBeGreaterThanOrEqual(4);
        });

        test('taken with the trigger up (`held: false`), only the wait applies: a press held down from then on fires when it runs out', () => {
            const gun = createGun(CONFIG);
            giveWeapon(gun, 'rockets', CONFIG, [], { held: false });
            expect(gun).toMatchObject({ ready: READY, waiting: false });
            let first = null;
            for (let i = 1; i <= steps(2) && first === null; i++) {
                if (stepTrigger(gun, DT, true, CONFIG, []).count) first = i;
            }
            expect(first).toBe(steps(READY));
            // And unsaid is held: the safe side.
            const other = createGun(CONFIG);
            giveWeapon(other, 'rockets', CONFIG, []);
            expect(other.waiting).toBe(true);
        });

        test('`now` is a weapon already up: it fires on the first press', () => {
            const gun = createGun(CONFIG);
            giveWeapon(gun, 'rockets', CONFIG, [], { now: true });
            expect(gun).toMatchObject({ ready: 0, waiting: false });
            expect(stepTrigger(gun, DT, true, CONFIG, []).count).toBe(1);
        });

        test('the wait is the gun coming up and a little more, and well under the "second or so" asked for', () => {
            // Never a shot from a gun still swinging into view.
            expect(READY).toBeGreaterThanOrEqual(CONFIG.weaponView.gun.swap.seconds);
            expect(READY).toBeLessThanOrEqual(1);
        });
    });

    test('the rockets are worth picking up, and are not the machine gun with a different name', () => {
        const { rockets } = CONFIG.weapons;
        // Slow enough to have to be led, and a round is not.
        expect(rockets.speed).toBeLessThan(CONFIG.gun.speed / 3);
        // A load is worth about a standard titan, and not three.
        const walker = CONFIG.titans.kinds.walker.health;
        expect(rockets.shots * rockets.damage).toBeGreaterThan(walker * 0.6);
        expect(rockets.shots * rockets.damage).toBeLessThan(walker * 2);
        // Two on one knee drop a titan onto it.
        expect(2 * rockets.damage).toBeGreaterThanOrEqual(CONFIG.stagger.need);
    });

    test('THE FLAK CANNON AND THE LANCE ARE RETIRED (Steve\'s QA, 2026-11-25: "the rocket launcher is the most fun weapon"): nothing of either is left to give', () => {
        expect(WEAPONS).toEqual(['mg', 'rockets']);
        expect(Object.keys(CONFIG.weapons)).toEqual(['rockets']);
        expect(Object.keys(CONFIG.weaponView.icon.emblems)).toEqual(['rockets']);
        for (const gone of ['flak', 'lance', 'airburst']) {
            expect([gone, CONFIG.sound.voices[gone]]).toEqual([gone, undefined]);
            expect([gone, CONFIG.weaponView.gun[gone]]).toEqual([gone, undefined]);
        }
        expect(CONFIG.weaponView.beam).toBeUndefined();
        // Every icon on every list is rockets.
        for (const level of ['easy', 'medium', 'hard', 'chaos']) {
            for (const entry of CONFIG.pickups[level]) expect([level, entry.weapon]).toEqual([level, 'rockets']);
        }
    });
});

describe('ON CHAOS, A ROCKET LAUNCHER THAT NEVER RUNS DRY (Steve\'s QA, 2026-11-25)', () => {
    test('a gun whose home is the rockets starts with them up and fires them at their own pace for as long as the trigger is held', () => {
        const gun = createGun(CONFIG, { home: 'rockets' });
        expect(gun).toMatchObject({ weapon: 'rockets', home: 'rockets', shots: Infinity, ready: 0, waiting: false });
        expect(intervalOf(gun, CONFIG)).toBeCloseTo(1 / CONFIG.weapons.rockets.perSecond, 12);
        const fired = trigger(gun, 100);
        expect(fired.weapons).toEqual(['rockets']);
        expect(fired.count).toBeGreaterThanOrEqual(Math.floor(100 * CONFIG.weapons.rockets.perSecond));
        expect(gun.shots).toBe(Infinity);
        // No belt was spent, and none needs reloading.
        expect(gun.belt).toBe(CONFIG.gun.belt);
    });

    test('rockets given to a launcher that never runs dry leave it so: never cut to a load, nothing added, and nothing waits', () => {
        // Chaos has no icons since every icon is rockets, but a QA address
        // can still hand rockets over.
        const gun = createGun(CONFIG, { home: 'rockets' });
        const events = [];
        giveWeapon(gun, 'rockets', CONFIG, events);
        expect(gun).toMatchObject({ weapon: 'rockets', shots: Infinity, ready: 0, waiting: false });
        expect(events).toEqual([{ type: 'weapon', weapon: 'rockets', shots: Infinity, added: 0 }]);
        expect(trigger(gun, 1).count).toBeGreaterThan(0);
        expect(CONFIG.pickups.chaos).toEqual([]);
    });

    test('everywhere else the home is the machine gun, and a name that is no weapon is too', () => {
        expect(createGun(CONFIG)).toMatchObject({ weapon: 'mg', home: 'mg', shots: 0 });
        expect(createGun(CONFIG, { home: 'nonsense' })).toMatchObject({ weapon: 'mg', home: 'mg', shots: 0 });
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
