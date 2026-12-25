// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The visitor's own steps on the walk (www/nightmare/js/footfall.js; Steve,
 * 2026-12-24: "The user's footsteps don't sound quite right"). Nobody can
 * hear a test. What is held is what makes it a boot on earth: a heel and
 * then a toe, some weight, no two the same, and NOTHING IN IT THAT RINGS,
 * which is what made the one before sound "like the user is walking in water".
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

/** How much like a hiss or a click a sound is, and how little like a cloud of
 *  notes: the flatness of its spectrum over 1 kHz, 10 ms at a time, the loud
 *  parts counting for most. Plain noise is about 0.56 on it. */
const N = 256;
// (Worked out once: this is a great many cosines.)
const BINS = Array.from({ length: 99 }, (_, i) => ['cos', 'sin'].map((name) => Float64Array.from({ length: N }, (__, n) => Math[name](2 * Math.PI * (i + 11) * n / N) * (0.5 - 0.5 * Math.cos(2 * Math.PI * n / N)))));
function flatness(samples) {
    let [sum, all] = [0, 0];
    for (let at = 0; at + N < samples.length; at += N) {
        let power = 0;
        for (let n = 0; n < N; n++) power += samples[at + n] ** 2;
        const bins = [];
        for (const [cos, sin] of BINS) {
            let re = 0;
            let im = 0;
            for (let n = 0; n < N; n++) {
                re += samples[at + n] * cos[n];
                im += samples[at + n] * sin[n];
            }
            bins.push(re * re + im * im + 1e-12);
        }
        const mean = bins.reduce((a, v) => a + v, 0) / bins.length;
        sum += power * Math.exp(bins.reduce((a, v) => a + Math.log(v), 0) / bins.length) / mean;
        all += power;
    }
    return sum / all;
}

test('NOTHING IN IT RINGS (Steve, 2026-12-24: "It sounds like the user is walking in water"), whatever is underfoot', () => {
    for (const [name, M] of Object.entries(F.MATERIALS)) {
        const mean = [0, 1, 2, 3].reduce((sum, take) => sum + flatness(F.footfall(5, take, M)), 0) / 4;
        expect([name, mean > 0.45]).toEqual([name, true]);
    }
    // And the measure can tell: a few small notes at once, as each of the old
    // step's crackles was, is nothing like it.
    const notes = new Float32Array(4096);
    for (let i = 0; i < 24; i++) for (let n = 0; n < 500; n++) notes[(i * 163 + n) % 4096] += Math.sin(n * (0.4 + (i % 7) * 0.13)) * Math.exp(-n / 90);
    expect(flatness(notes)).toBeLessThan(0.3);
});

test('A HEEL AND THEN A TOE: loud, then less as the foot rolls, and it is over before the next', () => {
    const mean = (a, b) => TAKES.reduce((sum, step) => sum + level(step, a, b), 0) / TAKES.length;
    const heel = mean(0, 0.04);
    const lull = mean(0.085, 0.11);
    const toe = mean(0.13, 0.17);
    expect(lull).toBeLessThan(heel * 0.45);
    expect(toe).toBeGreaterThan(lull * 1.2);
    expect(toe).toBeLessThan(heel * 0.8);
    expect(mean(0.26, 0.31)).toBeLessThan(heel * 0.12);
});

test('it has weight, and grit over it', () => {
    for (const step of TAKES) {
        expect(under(step, 300)).toBeGreaterThan(0.3);
        expect(under(step, 800)).toBeLessThan(0.95);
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
