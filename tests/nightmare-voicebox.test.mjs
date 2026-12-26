// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * A throat, made in code (www/nightmare/js/voicebox.js), and what the three
 * on the walk do with it (walkvoices.js).
 *
 * Nobody can hear a test. What can be held is what makes it a voice and not
 * a hiss, which is what Steve called "not quite scary enough": it has a
 * pitch, the one asked for, and it has a scream's roughness where it should.
 */
const VB = await import('../www/nightmare/js/voicebox.js');
const { CRIES, VOICES, OWN } = await import('../www/nightmare/js/walkvoices.js');

/** How like itself a stretch of it is, one turn of the cords later, and the
 *  turn at which it is most: `{ hz, like }`. */
function pitchOf(samples, at, [low, high]) {
    const n = Math.floor(VB.RATE * 0.05);
    const from = Math.floor(at * VB.RATE);
    const piece = samples.slice(from, from + n * 2);
    let best = { hz: 0, like: -1 };
    for (let lag = Math.floor(VB.RATE / high); lag <= Math.ceil(VB.RATE / low); lag++) {
        let [both, a, b] = [0, 0, 0];
        for (let i = 0; i < n; i++) { both += piece[i] * piece[i + lag]; a += piece[i] ** 2; b += piece[i + lag] ** 2; }
        const like = both / (Math.sqrt(a * b) || 1);
        if (like > best.like) best = { hz: VB.RATE / lag, like };
    }
    return best;
}

const steady = { long: 1, pitch: [[0, 220]], mouth: [[0, 'a']], voice: [[0, 1], [1, 1]], ragged: 0, uneven: 0, sway: [0, 0] };

describe('a throat', () => {
    test('it sings the note it is asked for, and breath alone has none', () => {
        const sung = pitchOf(VB.sing(steady, 5), 0.4, [150, 300]);
        // (No two takes are quite as high: five in a hundred either way.)
        expect(sung.hz).toBeGreaterThan(220 * 0.92);
        expect(sung.hz).toBeLessThan(220 * 1.08);
        expect(sung.like).toBeGreaterThan(0.95);
        const breath = pitchOf(VB.sing({ ...steady, voice: [[0, 0]], breath: [[0, 1], [1, 1]] }, 5), 0.4, [150, 300]);
        expect(breath.like).toBeLessThan(0.6);
    });

    test('its loudest eighth of a second is one, however it was made, so a layer\'s gain is its loudness', () => {
        for (const cry of [steady, { ...steady, drive: 3 }, { ...steady, with: [{ ratio: 0.5, late: 0.1 }] }]) {
            const samples = VB.sing(cry, 3);
            expect(VB.loudest(samples)).toBeCloseTo(1, 1);
            // It begins and ends at nothing, or it would click.
            expect(Math.abs(samples[0]) + Math.abs(samples[samples.length - 1])).toBeLessThan(1e-6);
        }
    });

    test('the same every time for the same seed, and another take of it for another', () => {
        expect(VB.sing(steady, 5)).toEqual(VB.sing(steady, 5));
        expect(VB.sing(steady, 6)).not.toEqual(VB.sing(steady, 5));
    });

    test('what is slow about it goes in straight lines, and holds at either end', () => {
        const points = [[0.2, 1], [0.4, 3], [1, 0]];
        expect([0, 0.2, 0.3, 0.7, 1, 9].map((t) => VB.curveAt(points, t))).toEqual([1, 1, expect.closeTo(2, 9), expect.closeTo(1.5, 9), 0, 0]);
    });
});

describe('what they do with it', () => {
    const cries = VB.createCries(CRIES);

    test('EVERY CRY IS MADE, sound all through, no longer than its layer lets it be', () => {
        const used = Object.values(VOICES).flatMap((spec) => spec.layers.filter((layer) => layer.cry));
        expect(used.map((layer) => layer.cry).sort()).toEqual(Object.keys(CRIES).sort());
        for (const { cry, attack, hold } of used) for (let take = 0; take < 2; take++) {
            const samples = cries.next(cry);
            let worst = 0;
            for (const v of samples) worst = Math.max(worst, Number.isFinite(v) ? Math.abs(v) : Infinity);
            expect([cry, worst > 1 && worst < 5]).toEqual([cry, true]);
            expect([cry, samples.length / cries.rate < attack + hold]).toEqual([cry, true]);
            for (const [, shape] of CRIES[cry].mouth) expect(VB.MOUTHS[shape]).toBeDefined();
        }
    });

    test('THEY HAVE VOICES: a note in the moan, the hum and the giggle, high in the child\'s and low in the one with no eyes', () => {
        // (One throat of it. Two of her are out of tune with each other.)
        const at = (name, t, range) => pitchOf(VB.sing({ ...CRIES[name], with: [] }, 4), t, range);
        expect(at('moan', 0.9, [150, 500]).like).toBeGreaterThan(0.75);
        expect(at('hum', 0.25, [450, 800]).like).toBeGreaterThan(0.85);
        expect(at('giggle', 0.5, [400, 900]).like).toBeGreaterThan(0.7);
        const top = (cry) => Math.max(...cry.pitch.map(([, hz]) => hz));
        expect(Math.min(top(CRIES.hum), top(CRIES.giggle))).toBeGreaterThan(top(CRIES.moan));
        expect(Math.max(top(CRIES.croak), top(CRIES.rasp), top(CRIES.grunt))).toBeLessThan(130);
        expect(CRIES.giggle.size).toBeLessThan(1);
        expect(CRIES.croak.size).toBeGreaterThan(1);
    });

    test('A SCREAM IS ROUGH: thirty to a hundred and fifty flutters a second in every loud one, and none in a hum', () => {
        const loud = Object.keys(VOICES).filter((name) => VOICES[name].loud);
        expect(loud).toHaveLength(9);
        for (const name of loud) {
            expect(CRIES[name].rough[0]).toBeGreaterThan(30);
            expect(CRIES[name].rough[0]).toBeLessThan(150);
            expect(CRIES[name].rough[1]).toBeGreaterThan(0.4);
        }
        expect(CRIES.hum.rough).toBeUndefined();
    });

    test('NO TWO LOUD ONES OF ANYBODY\'S ARE THE SAME SCREAM (Steve, 2026-12-25: "the same shriek whenever I shine the light"): each goes up and down its own way', () => {
        // Where the voice is, a tenth of the way at a time, as the ear has it.
        const shape = ({ pitch, long }) => Array.from({ length: 11 }, (_, i) => Math.log2(VB.curveAt(pitch, long * i / 10)));
        for (const { close } of Object.values(OWN)) for (const a of close) for (const b of close) {
            if (a >= b) continue;
            const [one, other] = [shape(CRIES[a]), shape(CRIES[b])];
            const apart = one.reduce((sum, v, i) => sum + Math.abs(v - other[i]), 0) / one.length;
            // Three notes of the scale, all the way along.
            expect([a, b, apart > 0.25]).toEqual([a, b, true]);
        }
    });

    test('each of them is heard in its own voice, and in more than one', () => {
        for (const own of Object.values(OWN)) {
            const sung = own.found.filter((name) => VOICES[name].layers.some((layer) => layer.cry));
            expect(sung.length).toBeGreaterThanOrEqual(2);
        }
    });

    test('THEY ARE MADE AHEAD OF TIME, one a call and the first of every one before the second of any, and never made twice', () => {
        const few = VB.createCries({ a: steady, b: { ...steady, long: 0.5 } }, { takes: 2 });
        const calls = [];
        while (few.warm()) calls.push(1);
        expect(calls).toHaveLength(4);
        expect(few.left()).toBe(0);
        expect(few.warm()).toBe(false);
        const heard = [few.next('a'), few.next('a'), few.next('a')];
        expect(heard[0]).not.toBe(heard[1]);
        expect(heard[2]).toBe(heard[0]);
        // And one that is wanted before it is ready is made there and then.
        expect(VB.createCries({ a: steady }).next('a').length).toBeGreaterThan(VB.RATE * 0.9);
    });
});
