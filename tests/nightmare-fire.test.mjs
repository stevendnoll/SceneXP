// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The fire and its wood (www/nightmare/js/fire.js, PRD 5.3 and 5.4).
 *
 * The fire is the health bar and the clock, so what is held here is its
 * arithmetic: how long a full fire lasts, what a log is worth, that feeding
 * takes two seconds of looking at the fire and nothing if let go early, and
 * that one hold is one log however long the thumb stays down.
 *
 * AND THAT IT CAN BE FED FROM WHERE A VISITOR SITS. At N3 every feeding
 * test here handed the fire `onFire: true`, or aimed a view at the fire's
 * exact bearing, and one test asserted that the opening view was NOT on
 * the fire. So the suite passed while the first thing the night asked for
 * could not be done (Steve, 2026-12-13).
 */
const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const F = await import('../www/nightmare/js/fire.js');

const DT = 1 / 60;
const BURN = C.levels.easy.burn;
const run = (fire, input, seconds, options = { burn: BURN }) => {
    const events = [];
    for (let i = 0; i < Math.round(seconds / DT); i++) events.push(...F.stepFire(fire, input, DT, C.fuel, options));
    return events;
};
const idle = { act: false, onFire: false };
const feeding = { act: true, onFire: true };

describe('where the fire is', () => {
    test('it is ahead of the seat and below the eye', () => {
        const aim = F.fireAim(C);
        expect(aim.yaw).toBeCloseTo(0, 9);
        expect(aim.pitch).toBeLessThan(-0.3);
        // And within what the neck allows.
        expect(-aim.pitch).toBeLessThan(C.seat.pitchDown);
    });

    test('a view is on the fire inside the cone, any way it is off it', () => {
        const aim = F.fireAim(C);
        const cone = C.fuel.feed.cone;
        expect(F.onFire(aim, C)).toBe(true);
        expect(F.onFire({ yaw: aim.yaw, pitch: aim.pitch + cone * 0.9 }, C)).toBe(true);
        expect(F.onFire({ yaw: aim.yaw, pitch: aim.pitch + cone * 1.1 }, C)).toBe(false);
        // A turn of the head is a smaller angle than its yaw says, looking down.
        expect(F.onFire({ yaw: cone * 0.9 / Math.cos(aim.pitch), pitch: aim.pitch }, C)).toBe(true);
        expect(F.onFire({ yaw: cone * 1.2 / Math.cos(aim.pitch), pitch: aim.pitch }, C)).toBe(false);
        expect(F.onFire({ yaw: Math.PI, pitch: 0 }, C)).toBe(false);
    });

    test('THE VIEW THE NIGHT OPENS ON IS ON THE FIRE, with room to spare, and so is a glance up from it', () => {
        const DEG = Math.PI / 180;
        const home = { yaw: C.qa.home.yaw * DEG, pitch: C.qa.home.pitch * DEG };
        const off = F.between(home, F.fireAim(C));
        expect(F.onFire(home, C)).toBe(true);
        // Not by a hair: a visitor who has drifted a few degrees is still on it.
        expect(C.fuel.feed.cone - off).toBeGreaterThan(4 * DEG);
        expect(F.onFire({ yaw: 5 * DEG, pitch: home.pitch }, C)).toBe(true);
        expect(F.onFire({ yaw: -5 * DEG, pitch: home.pitch }, C)).toBe(true);
        // Level with the horizon, the fire is in the bottom of the picture
        // and still "faced".
        expect(F.onFire({ yaw: 0, pitch: 0 }, C)).toBe(false);
        expect(F.onFire({ yaw: 0, pitch: -3 * DEG }, C)).toBe(true);
    });

    test('BUT IT IS NOT FED WITH THE LIGHT ON THE TREES: facing the fire still costs the flashlight', () => {
        const DEG = Math.PI / 180;
        // The cone is narrower than the reach of the beam's edge to the
        // tree line beside the fire, so feeding is still looking away.
        for (const yaw of [35, 60, 90, 135, 180, -35, -90]) {
            expect(`${yaw}: ${F.onFire({ yaw: yaw * DEG, pitch: C.qa.home.pitch * DEG }, C)}`).toBe(`${yaw}: false`);
        }
        expect(C.fuel.feed.cone).toBeLessThan(26 * DEG);
        expect(C.fuel.feed.cone).toBeGreaterThan(18 * DEG);
    });

    test('a log can go on when the view is on the fire, there is wood, and the last hold was let go', () => {
        const aim = F.fireAim(C);
        const fire = F.createFire(C.fuel, 3);
        expect(F.canFeed(fire, aim, C)).toBe(true);
        expect(F.canFeed(fire, { yaw: Math.PI, pitch: 0 }, C)).toBe(false);
        expect(F.canFeed({ ...fire, logs: 0 }, aim, C)).toBe(false);
        expect(F.canFeed({ ...fire, spent: true }, aim, C)).toBe(false);
    });

    test('and the fire has room for it when none of the log would be wasted', () => {
        const fire = F.createFire(C.fuel, 3);
        expect(F.hasRoom({ ...fire, fuel: 1 - C.fuel.log }, C.fuel)).toBe(true);
        expect(F.hasRoom({ ...fire, fuel: 1 - C.fuel.log + 0.01 }, C.fuel)).toBe(false);
        expect(F.hasRoom({ ...fire, fuel: 0 }, C.fuel)).toBe(true);
        // What is owed is on its way in, and counts.
        expect(F.hasRoom({ ...fire, fuel: 0.4, owed: 0.3 }, C.fuel)).toBe(false);
        // The fire a night starts with has room: the ring is offered at once.
        expect(F.hasRoom(fire, C.fuel)).toBe(true);
    });

    test('the angle between two views is the angle between where they point', () => {
        expect(F.between({ yaw: 0, pitch: 0 }, { yaw: 0, pitch: 0 })).toBeCloseTo(0, 9);
        expect(F.between({ yaw: 0, pitch: 0 }, { yaw: Math.PI / 2, pitch: 0 })).toBeCloseTo(Math.PI / 2, 9);
        expect(F.between({ yaw: 0, pitch: 0.3 }, { yaw: 0, pitch: -0.2 })).toBeCloseTo(0.5, 9);
        expect(F.between({ yaw: 3, pitch: Math.PI / 2 }, { yaw: -1, pitch: Math.PI / 2 })).toBeCloseTo(0, 6);
    });
});

describe('burning', () => {
    test('it starts low, with every log on the pile', () => {
        const fire = F.createFire(C.fuel, 11);
        expect(fire).toMatchObject({ fuel: C.fuel.start, logs: 11, feed: 0, owed: 0, low: false, out: false });
        expect(C.fuel.start).toBeLessThan(0.6);
        expect(C.fuel.start).toBeGreaterThan(C.fuel.low);
    });

    test('a full fire lasts the level\'s seconds, and wind burns it faster', () => {
        const fire = { ...F.createFire(C.fuel, 0), fuel: 1 };
        run(fire, idle, BURN / 2);
        expect(fire.fuel).toBeCloseTo(0.5, 3);
        run(fire, idle, BURN / 2 - 1);
        expect(fire.fuel).toBeGreaterThan(0);
        run(fire, idle, 2);
        expect(fire.fuel).toBe(0);
        const windy = { ...F.createFire(C.fuel, 0), fuel: 1 };
        run(windy, idle, 10, { burn: BURN, faster: 1.5 });
        expect(1 - windy.fuel).toBeCloseTo(1.5 * 10 / BURN, 4);
    });

    test('it says it is low once, and that it is out once', () => {
        const fire = F.createFire(C.fuel, 0);
        const events = run(fire, idle, BURN);
        expect(events.map((event) => event.type)).toEqual(['fire-low', 'fire-out']);
        expect(fire.out).toBe(true);
        expect(fire.low).toBe(false);
        // Out stays out, and says nothing more.
        expect(run(fire, idle, 20)).toEqual([]);
    });
});

describe('feeding', () => {
    test('two seconds of looking at the fire with the action held is one log', () => {
        const fire = F.createFire(C.fuel, 11);
        const first = run(fire, feeding, C.fuel.feed.seconds - 0.1);
        expect(first.map((event) => event.type)).toEqual(['feeding']);
        expect(fire.feed).toBeGreaterThan(0.9);
        expect(fire.logs).toBe(11);
        const then = run(fire, feeding, 0.2);
        expect(then).toHaveLength(1);
        expect(then[0]).toMatchObject({ type: 'fed', logs: 10 });
        expect(fire.logs).toBe(10);
        expect(fire.feed).toBe(0);
        // Worth about a third of a full fire, less what burned meanwhile.
        expect(then[0].fuel).toBeCloseTo(C.fuel.start + C.fuel.log - (C.fuel.feed.seconds + 0.1) / BURN, 2);
    });

    test('let go early, or looked away, it costs nothing but the time', () => {
        for (const stop of [{ act: false, onFire: true }, { act: true, onFire: false }]) {
            const fire = F.createFire(C.fuel, 11);
            run(fire, feeding, 1.5);
            expect(fire.feed).toBeGreaterThan(0.7);
            F.stepFire(fire, stop, DT, C.fuel, { burn: BURN });
            expect(fire.feed).toBe(0);
            expect(fire.logs).toBe(11);
            // And it is the whole two seconds again from there.
            const again = run(fire, feeding, 1.9);
            expect(again.map((event) => event.type)).toEqual(['feeding']);
        }
    });

    test('ONE HOLD IS ONE LOG, however long the action stays down', () => {
        const fire = F.createFire(C.fuel, 11);
        const events = run(fire, feeding, 9);
        expect(events.filter((event) => event.type === 'fed')).toHaveLength(1);
        expect(fire.logs).toBe(10);
        expect(fire.feed).toBe(0);
        // Let go and hold again: the next.
        run(fire, { act: false, onFire: true }, 0.1);
        const more = run(fire, feeding, 2.1);
        expect(more.filter((event) => event.type === 'fed')).toHaveLength(1);
        expect(fire.logs).toBe(9);
    });

    test('what a full fire cannot hold is wasted', () => {
        const fire = { ...F.createFire(C.fuel, 5), fuel: 0.9 };
        const events = run(fire, feeding, 2.05);
        expect(events[events.length - 1]).toMatchObject({ type: 'fed', fuel: 1, logs: 4 });
        // (And it has burned a moment since.)
        expect(fire.fuel).toBeGreaterThan(0.999);
        expect(fire.fuel).toBeLessThanOrEqual(1);
    });

    test('with no wood there is nothing to hold for', () => {
        const fire = F.createFire(C.fuel, 0);
        expect(run(fire, feeding, 5).filter((event) => event.type !== 'fire-low')).toEqual([]);
        expect(fire.feed).toBe(0);
    });

    test('A LOG ON A DEAD FIRE LIGHTS IT AGAIN, SLOWLY: it is not back at one press (PRD 5.3)', () => {
        const fire = { ...F.createFire(C.fuel, 3), fuel: 0, out: true };
        const events = run(fire, feeding, 2.05);
        const fed = events.find((event) => event.type === 'fed');
        expect(fed).toMatchObject({ slow: true, logs: 2 });
        expect(fire.out).toBe(false);
        // Lit, and with almost nothing to show for it yet.
        expect(fire.fuel).toBeGreaterThan(0);
        expect(fire.fuel).toBeLessThan(0.02);
        expect(fire.owed).toBeGreaterThan(C.fuel.log * 0.95);
        // Half way through catching it is about half a log.
        run(fire, idle, C.fuel.catch / 2);
        expect(fire.fuel).toBeGreaterThan(C.fuel.log * 0.4);
        expect(fire.fuel).toBeLessThan(C.fuel.log * 0.55);
        // And then the whole log, less what burned while it caught.
        run(fire, idle, C.fuel.catch / 2 + 0.2);
        expect(fire.owed).toBe(0);
        expect(fire.fuel).toBeCloseTo(C.fuel.log - (C.fuel.catch + 0.25) / BURN, 2);
        // It took real seconds: longer than the hold that put it on.
        expect(C.fuel.catch).toBeGreaterThan(C.fuel.feed.seconds * 2);
    });

    test('a fire that is catching has not gone out again, and says so only if it truly dies', () => {
        const fire = { ...F.createFire(C.fuel, 1), fuel: 0, out: true };
        const events = run(fire, feeding, 2.05);
        expect(events.filter((event) => event.type === 'fire-out')).toEqual([]);
        // The log burns through, with no more wood: out, once.
        const after = run(fire, idle, BURN);
        expect(after.filter((event) => event.type === 'fire-out')).toHaveLength(1);
        expect(fire.out).toBe(true);
        expect(fire.fuel).toBe(0);
        expect(fire.owed).toBe(0);
    });

    test('even in a wind that burns faster than a log can catch, it is not called out while one is catching', () => {
        // At the night's own numbers a catching log gives more each tick
        // than any weather burns, so the fire never touches nothing while
        // one is owed, and a planted break in that clause went unseen
        // (N4, 64 of 65). This is the fire a later tuning could make: the
        // words "the fire is out" must still wait for the log to be gone.
        const gale = { burn: 2 };
        const fire = { ...F.createFire(C.fuel, 1), fuel: 0, out: true };
        run(fire, feeding, 2.05, gale);
        expect(fire.owed).toBeGreaterThan(0);
        const during = run(fire, idle, C.fuel.catch * 0.6, gale);
        expect(fire.owed).toBeGreaterThan(0);
        expect(during.filter((event) => event.type === 'fire-out')).toEqual([]);
        expect(fire.out).toBe(false);
        const after = run(fire, idle, C.fuel.catch, gale);
        expect(fire.owed).toBe(0);
        expect(after.filter((event) => event.type === 'fire-out')).toHaveLength(1);
        expect(fire.out).toBe(true);
    });

    test('a second log put on while the first is still catching waits behind it', () => {
        const fire = { ...F.createFire(C.fuel, 3), fuel: 0, out: true };
        run(fire, feeding, 2.05);
        run(fire, idle, 0.1);
        const more = run(fire, feeding, 2.05);
        expect(more.find((event) => event.type === 'fed')).toMatchObject({ slow: true, logs: 1 });
        // Nothing jumped: the fire holds only what has caught so far.
        expect(fire.fuel).toBeLessThan(C.fuel.log * 0.8);
        run(fire, idle, C.fuel.catch * 2 + 0.5);
        expect(fire.owed).toBe(0);
        expect(fire.fuel).toBeGreaterThan(C.fuel.log * 2 - 0.12);
        expect(fire.fuel).toBeLessThanOrEqual(C.fuel.log * 2);
    });

    test('a log on a living fire is the whole log at once', () => {
        const fire = F.createFire(C.fuel, 3);
        const fed = run(fire, feeding, 2.05).find((event) => event.type === 'fed');
        expect(fed.slow).toBe(false);
        expect(fire.owed).toBe(0);
        expect(fire.fuel).toBeGreaterThan(C.fuel.start + C.fuel.log - 0.02);
    });
});
