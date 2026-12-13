// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The fire and its wood (www/nightmare/js/fire.js, PRD 5.3 and 5.4).
 *
 * The fire is the health bar and the clock, so what is held here is its
 * arithmetic: how long a full fire lasts, what a log is worth, that feeding
 * takes two seconds of looking at the fire and nothing if let go early, and
 * that one hold is one log however long the thumb stays down.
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
        // Home is not on the fire: nobody feeds it by sitting still.
        expect(F.onFire({ yaw: 0, pitch: C.qa.home.pitch * Math.PI / 180 }, C)).toBe(false);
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
        expect(fire).toMatchObject({ fuel: C.fuel.start, logs: 11, feed: 0, low: false, out: false });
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

    test('a log on a dead fire lights it again', () => {
        const fire = { ...F.createFire(C.fuel, 3), fuel: 0, out: true };
        run(fire, feeding, 2.05);
        expect(fire.out).toBe(false);
        expect(fire.fuel).toBeGreaterThan(0.3);
    });

    test('the wood is more than the night burns on Easy', () => {
        const L = C.levels.easy;
        // PLANNING 7.1: 0.55 to start and 0.35 a log, against six minutes.
        const supply = C.fuel.start + L.logs * C.fuel.log;
        expect(supply / (360 / L.burn)).toBeGreaterThan(1.7);
        expect(supply / (360 / L.burn)).toBeLessThan(2.2);
    });
});
