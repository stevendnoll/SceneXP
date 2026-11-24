// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The gun's rules (www/titan/js/gun.js). At T0 that is the cadence alone.
 * The belt, the reload, the reserve and a round's flight join this suite
 * with the rules (TASKS T1).
 */
const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const { stepCadence } = await import('../www/titan/js/gun.js');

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
