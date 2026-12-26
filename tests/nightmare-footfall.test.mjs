// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * Everybody's steps on the walk (www/nightmare/js/footfall.js; Steve,
 * 2026-12-24: "The user's footsteps don't sound quite right", and 2026-12-26:
 * "The user's footsteps and the figures' footsteps still don't sound quite
 * right"). Nobody can hear a test. What is held is each thing that was wrong:
 * one that rang ("like the user is walking in water"), one that was a tick in
 * the rain's own part of the sound, one that landed twice, and one step that
 * all three figures shared.
 */
const F = await import('../www/nightmare/js/footfall.js');
const VB = await import('../www/nightmare/js/voicebox.js');
const { NIGHTMARE_CONFIG } = await import('../www/nightmare/js/config.js');
const { walkRules, WALK } = await import('../www/nightmare/js/walkground.js');
const { cueOf } = await import('../www/nightmare/js/sound.js');
const { seeded } = await import('../www/nightmare/js/woods.js');

const takesOf = (M) => Array.from({ length: M.takes }, (_, take) => F.footfall(5, take, M));
const EVERY = { ...F.FEET, leaves: F.MATERIALS.leaves, soft: F.MATERIALS.soft };
const STEPS = Object.fromEntries(Object.entries(EVERY).map(([name, M]) => [name, takesOf(M)]));
const TAKES = STEPS.mine;
const mean = (list) => list.reduce((sum, v) => sum + v, 0) / list.length;
/** How loud a stretch of it is, from `a` to `b` seconds. */
const level = (samples, a, b) => {
    const [from, to] = [Math.floor(a * VB.RATE), Math.min(samples.length, Math.floor(b * VB.RATE))];
    let sum = 0;
    for (let n = from; n < to; n++) sum += samples[n] ** 2;
    return Math.sqrt(sum / (to - from));
};
/** The share of its power under `hz`, by a plain one-pole filter. */
const under = (samples, hz) => {
    const k = 1 - Math.exp(-2 * Math.PI * hz / VB.RATE);
    let [low, some, all] = [0, 0, 0];
    for (const v of samples) { low += (v - low) * k; some += low * low; all += v * v; }
    return some / all;
};
/** What is left of it over `hz`. */
const above = (samples, hz) => {
    const k = 1 - Math.exp(-2 * Math.PI * hz / VB.RATE);
    let low = 0;
    return samples.map((v) => { low += (v - low) * k; return v - low; });
};
/** Its loudness in windows of `wide` seconds, in decibels. */
const course = (samples, wide) => {
    const out = [];
    for (let at = 0; at + wide <= samples.length / VB.RATE; at += wide / 5) out.push(20 * Math.log10(level(samples, at, at + wide) + 1e-6));
    return out;
};

/** How much a sound repeats itself from one cycle to the next, five thousandths
 *  of a second at a time, the loud parts counting for most. A note does, and a
 *  leaf breaking does not. What is merely dull is taken off first (each sample
 *  less what the last one says of it), or a heavy step is taken for a note.
 *  Plain noise is 0.19 on it, and the step that was "walking in water" 0.42. */
function repeats(samples) {
    const W = 128;
    let [sum, all] = [0, 0];
    for (let at = 1; at + W <= samples.length; at += W / 2) {
        let [a, b] = [0, 0];
        for (let n = at; n < at + W; n++) { a += samples[n] * samples[n - 1]; b += samples[n - 1] ** 2; }
        const left = Array.from({ length: W }, (_, n) => samples[at + n] - (b ? a / b : 0) * samples[at + n - 1]);
        const power = left.reduce((most, v) => most + v * v, 0);
        let best = 0;
        for (let lag = 5; lag <= 32; lag++) {
            let [both, one, other] = [0, 0, 0];
            for (let n = lag; n < W; n++) { both += left[n] * left[n - lag]; one += left[n] ** 2; other += left[n - lag] ** 2; }
            best = Math.max(best, both / Math.sqrt(one * other + 1e-12));
        }
        sum += power * best;
        all += power;
    }
    return sum / all;
}

test('NOTHING IN IT RINGS (Steve, 2026-12-24: "It sounds like the user is walking in water"), whoever it is and whatever is underfoot', () => {
    for (const [name, steps] of Object.entries(STEPS)) {
        expect([name, mean(steps.map(repeats)) < 0.25]).toEqual([name, true]);
    }
    // And the measure can tell: the same step with small notes in it, as each of
    // the first one's crackles was, is not under it.
    const random = seeded(3);
    const wet = TAKES.map((step) => {
        const out = step.slice();
        for (let i = 0; i < 200; i++) {
            const [from, turn, loud] = [Math.floor(random() * 5000), 0.4 + random() * 1.1, 6 * random() ** 2];
            for (let n = 0; n < 400 && from + n < out.length; n++) out[from + n] += loud * Math.sin(n * turn) * Math.exp(-n / 60);
        }
        return out;
    });
    expect(mean(wet.map(repeats))).toBeGreaterThan(0.3);
});

test('IT IS NOT A RAINDROP (2026-12-26): it lasts, and enough of it is under where the rain is', () => {
    for (const [name, steps] of Object.entries(STEPS)) {
        // How long it is within ten decibels of its height. The one before was
        // a tick, about a twentieth of a second of it.
        const long = steps.map((step) => {
            const all = course(above(step, 300), 0.01);
            const top = Math.max(...all);
            return all.filter((v) => v > top - 14).length * 0.002;
        });
        expect([name, mean(long) > 0.05]).toEqual([name, true]);
        // And of what a small speaker plays, a good part is in the middle.
        const middle = mean(steps.map((step) => under(above(step, 250), 1000)));
        expect([name, middle > ({ mine: 0.34, blind: 0.4, run: 0.34 }[name] || 0.22)]).toEqual([name, true]);
    }
    const visitor = mean(TAKES.map((step) => course(above(step, 300), 0.01)).map((all) => all.filter((v) => v > Math.max(...all) - 14).length * 0.002));
    expect(visitor).toBeGreaterThan(0.09);
});

test('ONE STEP IS ONE STEP: the foot comes down once and rolls, and it never lands again', () => {
    // The most it climbs back out of any lull once it has begun to go, of what
    // is loud enough to be another blow.
    const again = (step) => {
        const all = course(step, 0.025);
        const top = all.indexOf(Math.max(...all));
        let [low, most] = [all[top], 0];
        for (const v of all.slice(top)) {
            low = Math.min(low, v);
            if (v > all[top] - 12) most = Math.max(most, v - low);
        }
        return most;
    };
    for (const name of ['mine', 'her', 'blind', 'run', 'soft']) expect([name, mean(STEPS[name].map(again)) < 4]).toEqual([name, true]);
    // (The measure can tell: the same step again a sixth of a second after.)
    const twice = TAKES.map((step) => step.map((v, n) => v + (step[n - Math.round(VB.RATE * 0.16)] || 0) * 0.7));
    expect(mean(twice.map(again))).toBeGreaterThan(6);
    // It is over, all but its last leaves, before the next comes down.
    for (const step of TAKES) expect(level(step, 0.33, 0.42)).toBeLessThan(level(step, 0, 0.1) * 0.1);
    expect(F.STEP.long * 0.8).toBeLessThan(WALK.me.stride / WALK.me.pace);
});

test('THE ROLL IS THINGS BREAKING, AND NOT A HUSH, which under a crackle is how a splash is made', () => {
    /** How uneven it is, two thousandths of a second at a time. */
    const uneven = (samples, a, b) => {
        const some = [];
        for (let at = a; at < b; at += 0.002) some.push(level(samples, at, at + 0.002) ** 2);
        return Math.sqrt(mean(some.map((v) => (v - mean(some)) ** 2))) / mean(some);
    };
    for (const [name, M] of Object.entries(EVERY)) {
        if (!M.roll) continue;
        expect([name, mean(STEPS[name].map((step) => uneven(above(step, 500), M.roll[0] + 0.03, M.roll[1] - 0.02))) > 0.95]).toEqual([name, true]);
    }
});

test('THEY CAN BE TOLD APART WITH THE LIGHT OFF: hers is light and quick, the one with no eyes is heavy, and the smile leans in', () => {
    const low = Object.fromEntries(Object.entries(STEPS).map(([name, steps]) => [name, mean(steps.map((step) => under(step, 300)))]));
    expect(low.blind).toBeGreaterThan(low.mine * 1.1);
    expect(low.mine).toBeGreaterThan(low.her * 1.3);
    expect(F.FEET.her.long).toBeLessThan(F.FEET.mine.long * 0.75);
    // How much of a step is left, a tenth of a second and more after it is down.
    const after = (name) => mean(STEPS[name].map((step) => level(step, 0.11, 0.25) / level(step, 0.01, 0.06)));
    expect(after('smile')).toBeGreaterThan(after('mine') * 1.4);
    expect(after('run')).toBeLessThan(after('mine') * 0.5);
});

test('NO TWO ARE ALIKE, each is as loud as it says, and it begins and ends at nothing', () => {
    expect(TAKES.length).toBeGreaterThanOrEqual(8);
    for (const steps of Object.values(STEPS)) {
        expect(steps.length).toBeGreaterThanOrEqual(6);
        steps.forEach((step, i) => {
            expect(step.every(Number.isFinite)).toBe(true);
            expect(Math.abs(VB.loudest(step) - 1)).toBeLessThan(0.05);
            // Nothing in it is far over the rest, or all that is heard is that.
            expect(step.reduce((most, v) => Math.max(most, Math.abs(v)), 0)).toBeLessThan(7);
            expect(Math.abs(step[step.length - 1])).toBeLessThan(1e-3);
            for (const other of steps.slice(i + 1)) expect(step.slice(0, 2000)).not.toEqual(other.slice(0, 2000));
        });
    }
    expect(F.footfall(5, 2)).toEqual(TAKES[2]);
});

test('ON THE WALK they are made ahead of time with the cries, played one after another, and at the visitor\'s own feet', () => {
    const { sound } = walkRules(NIGHTMARE_CONFIG);
    const cue = cueOf('mine', null, { x: 0, y: 1.6, z: 0, yaw: 0 }, sound, { rng: () => 0.5 });
    expect(cue).toMatchObject({ at: null, pan: 0 });
    const takes = { mine: F.FEET.mine, extra: F.FEET.mine, stepHer: F.FEET.her, stepSmile: F.FEET.smile, stepBlind: F.FEET.blind, stepRun: F.FEET.run };
    for (const [voice, M] of Object.entries(takes)) {
        const [layer] = sound.voices[voice].layers;
        const heard = Array.from({ length: M.takes + 1 }, () => sound.cries.next(layer.cry));
        expect(new Set(heard).size).toBe(M.takes);
        expect(heard[M.takes]).toBe(heard[0]);
        // (All of it is played, at the slowest it is ever played.)
        const slowest = (1 - sound.voices[voice].vary.pitch) * (voice === 'stepRun' ? Math.min(...Object.values(F.RUNS)) : 1);
        expect([voice, heard[0].length / sound.cries.rate / slowest < layer.attack + layer.hold + layer.decay * 7]).toEqual([voice, true]);
        expect(heard[0].length).toBe(Math.ceil(M.long * VB.RATE));
    }
});

test('EVERYBODY HAS THEIR OWN: whose step it is, and nobody on the walk has the seated game\'s', () => {
    expect(['her', 'smile', 'blind'].map((who) => F.stepOf(who, false))).toEqual(['stepHer', 'stepSmile', 'stepBlind']);
    // Anybody running is running, but the smile, which never does.
    expect(['her', 'smile', 'blind', null].map((who) => F.stepOf(who, true))).toEqual(['stepRun', 'stepSmile', 'stepRun', 'stepRun']);
    const { voices } = walkRules(NIGHTMARE_CONFIG).sound;
    for (const who of ['her', 'smile', 'blind', null]) for (const run of [true, false]) expect(voices[F.stepOf(who, run)].layers[0].cry).toMatch(/^feet/);
    for (const name of Object.keys(F.THEIR_STEPS)) expect(Boolean(voices[name].loud)).toBe(false);
});

test('ONE FOOT AND THEN THE OTHER, a little to each side, and softer the slower they go', () => {
    const [left, right] = [F.gaitOf(1, 1), F.gaitOf(2, 1)];
    expect(left.pan).toBeLessThan(-0.05);
    expect(right.pan).toBe(-left.pan);
    // (They are at their feet, and not out to either side of them.)
    expect(right.pan).toBeLessThan(0.3);
    expect(left.level).toBe(1);
    const back = F.gaitOf(3, WALK.me.back).level;
    expect(back).toBeLessThan(0.95);
    expect(F.gaitOf(3, 0).level).toBeLessThan(back);
    expect(F.gaitOf(3, 0).level).toBeGreaterThan(0.4);
    expect(F.gaitOf(3, 4).level).toBe(1);
});
