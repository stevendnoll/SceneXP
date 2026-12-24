// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The visitor's own steps on the walk (www/nightmare/js/footfall.js; Steve,
 * 2026-12-24: "The user's footsteps don't sound quite right"). Nobody can
 * hear a test. What is held is what makes it a boot in leaves and not three
 * short hisses: a heel and then a toe, a body under the crackle, and no two
 * the same.
 */
const F = await import('../www/nightmare/js/footfall.js');
const VB = await import('../www/nightmare/js/voicebox.js');
const { NIGHTMARE_CONFIG } = await import('../www/nightmare/js/config.js');
const { walkRules, WALK } = await import('../www/nightmare/js/walkground.js');
const { cueOf } = await import('../www/nightmare/js/sound.js');

const TAKES = Array.from({ length: F.STEP.takes }, (_, take) => F.footfall(5, take));
/** How loud a stretch of it is, from `a` to `b` seconds. */
const level = (samples, a, b) => {
    let sum = 0;
    for (let n = Math.floor(a * VB.RATE); n < b * VB.RATE; n++) sum += samples[n] ** 2;
    return Math.sqrt(sum / ((b - a) * VB.RATE));
};
/** The share of its power under `hz`, by a plain one-pole filter. */
const under = (samples, hz) => {
    const k = 1 - Math.exp(-2 * Math.PI * hz / VB.RATE);
    let [low, some, all] = [0, 0, 0];
    for (const v of samples) { low += (v - low) * k; some += low * low; all += v * v; }
    return some / all;
};

test('A HEEL AND THEN A TOE: loud, then a lull, then loud again and less, and it has died away by the end', () => {
    for (const step of TAKES) {
        const heel = level(step, 0, 0.05);
        const lull = level(step, 0.095, 0.14);
        const toe = level(step, 0.17, 0.27);
        expect(lull).toBeLessThan(heel * 0.6);
        expect(toe).toBeLessThan(heel);
        expect(level(step, 0.44, 0.54)).toBeLessThan(heel * 0.35);
    }
    const mean = (a, b) => TAKES.reduce((sum, step) => sum + level(step, a, b), 0) / TAKES.length;
    expect(mean(0.17, 0.27)).toBeGreaterThan(mean(0.1, 0.14) * 1.3);
});

test('it has weight under the crackle, and is mostly crackle', () => {
    for (const step of TAKES) {
        expect(under(step, 150)).toBeGreaterThan(0.06);
        expect(under(step, 400)).toBeLessThan(0.6);
    }
});

test('NO TWO ARE ALIKE, each is as loud as it says, and it begins and ends at nothing', () => {
    expect(TAKES.length).toBeGreaterThanOrEqual(6);
    TAKES.forEach((step, i) => {
        expect(step.every(Number.isFinite)).toBe(true);
        expect(VB.loudest(step)).toBeCloseTo(1, 1);
        expect(Math.abs(step[step.length - 1])).toBeLessThan(1e-3);
        for (const other of TAKES.slice(i + 1)) expect(step.slice(0, 2000)).not.toEqual(other.slice(0, 2000));
    });
    expect(F.footfall(5, 2)).toEqual(TAKES[2]);
});

test('ON THE WALK they are made ahead of time with the cries, played one after another, and at the visitor\'s own feet', () => {
    const { sound } = walkRules(NIGHTMARE_CONFIG);
    const cue = cueOf('mine', null, { x: 0, y: 1.6, z: 0, yaw: 0 }, sound, { rng: () => 0.5 });
    expect(cue).toMatchObject({ at: null, pan: 0 });
    const [layer] = sound.voices.mine.layers;
    const heard = Array.from({ length: F.STEP.takes + 1 }, () => sound.cries.next(layer.cry));
    expect(new Set(heard).size).toBe(F.STEP.takes);
    expect(heard[F.STEP.takes]).toBe(heard[0]);
    for (const step of heard) expect(step.length / sound.cries.rate).toBeLessThan(layer.attack + layer.hold);
    // One is over, all but its last leaves, before the next comes down.
    expect(F.STEP.long * 0.8).toBeLessThan(WALK.me.stride / WALK.me.pace + 0.05);
});
