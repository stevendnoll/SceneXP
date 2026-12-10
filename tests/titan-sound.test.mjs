// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * What is heard, when, and from where (www/titan/js/sound.js, TASKS T8).
 *
 * Pure, so this is the place for everything that is a rule rather than a
 * sound: a far footfall is heard late, by the speed of sound; far things
 * are quieter, duller and wetter, but never muffled below what a phone's
 * speaker can play; a titan to the right is heard on the right; any one of
 * the three silences is silence; every round fired is heard and no two
 * alike; a held seam pings at a bounded rate; the background is always
 * quieter than the gun AS THE EAR HEARS IT, and the wind gusts rather than
 * blowing on; a thing that moves is followed, late at each place, higher
 * coming than going; a titan's voice comes from its head and its fall
 * after its cry; the alarm sounds once; the setting is heard on its own
 * quieter bus; and every event that sounds is also drawn.
 *
 * How the cues are PLAYED (the graph, the filters, the loudness of a noise
 * layer, the gun's energy above two kilohertz) is tests/titan-audio's.
 */
import { readFile } from 'node:fs/promises';

const {
    SOUNDING, earOf, muffleOf, levelOf, createHearing, resetHearing, cueOf, pathCue, hear, hearSetting, bedOf,
    nextGust, gustEvents, gustLevel, noiseShare, toneShare, layerEnd, voiceLength
} = await import('../www/titan/js/sound.js');
const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const { boardSequence, boardCue, AT_GUN, ON_FIELD, MOVING, distancesOf } = await import('../www/titan/js/board.js');
const { shellsOf } = await import('../www/titan/js/finale.js');
const { moteAt } = await import('../www/titan/js/motes.js');

const S = CONFIG.sound;
const EYE = { x: 0, y: CONFIG.seat.eyeHeight, z: 0, yaw: 0 };
/** A point on the plain `range` meters from the seat, `degrees` right of ahead. */
const spot = (range, degrees = 0) => {
    const b = degrees * Math.PI / 180;
    return [range * Math.sin(b), 0, -range * Math.cos(b)];
};
/** Dice that always land in the middle: no variation at all. */
const still = () => 0.5;
/** A small seeded generator, so a test of variation is repeatable. */
function seeded(seed) {
    let s = seed >>> 0;
    return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
    };
}
const footfall = (range, degrees = 0, id = 1) => {
    const [x, , z] = spot(range, degrees);
    return { type: 'footfall', id, foot: 'left', x, z, range };
};

describe('SOUND ARRIVES LATE, BY ITS DISTANCE (PLANNING 10)', () => {
    test('a footfall 400 meters out is heard about 1.2 seconds after it lands, and a near one sooner by the difference', () => {
        const far = hear(createHearing(), [footfall(400)], EYE, S, { rng: still })[0];
        const near = hear(createHearing(), [footfall(100)], EYE, S, { rng: still })[0];
        expect(far.voice).toBe('footfall');
        expect(far.delay).toBeGreaterThan(1.15);
        expect(far.delay).toBeLessThan(1.2);
        expect(near.delay).toBeLessThan(far.delay);
        // The gap is the extra distance over the speed of sound, to a millisecond.
        expect(far.delay - near.delay).toBeCloseTo((far.distance - near.distance) / 343, 3);
    });

    test('the speed is the speed of sound in air, and the distance is from the eye, not the ground under the gun', () => {
        expect(S.speed).toBeGreaterThan(330);
        expect(S.speed).toBeLessThan(350);
        const at = earOf([0, 0, 0], EYE, S);
        expect(at.distance).toBeCloseTo(CONFIG.seat.eyeHeight, 6);
    });

    test('in one batch, a far footfall and a near one that landed together are heard in the order of their distance', () => {
        const cues = hear(createHearing(), [footfall(650, 20, 1), footfall(150, -20, 2)], EYE, S, { rng: still });
        const [far, near] = cues;
        expect(far.delay - near.delay).toBeGreaterThan(1.4);
    });

    test('the gun and the reload are heard at once, at the seat, and a weak point cracks out on the field with the chip, as late', () => {
        const events = [
            { type: 'fired', weapon: 'mg' },
            { type: 'reload-start' },
            { type: 'hit', weak: true, point: spot(300), weapon: 'mg' }
        ];
        const cues = hear(createHearing(), events, EYE, S, { rng: still });
        const at = (voice) => cues.find((c) => c.voice === voice);
        for (const voice of ['gun', 'reload']) {
            expect([voice, at(voice).delay, at(voice).pan, at(voice).muffle]).toEqual([voice, 0, 0, null]);
        }
        // While the stone it struck is out on the field, and late, and the
        // weak point's crack with it (Steve's QA, 2026-11-27: the reticle's
        // ding at the seat is gone).
        expect(at('stone').delay).toBeGreaterThan(0.8);
        expect(at('crack').delay).toBeCloseTo(at('stone').delay, 9);
        expect(cues.map((c) => c.voice)).not.toContain('mark');
    });

    test('NO DING, NO BEEP: nothing heard when a round strikes a titan or the field has a tone in it, only noise (Steve\'s QA, 2026-11-27)', () => {
        const struck = new Set();
        for (const event of [
            { type: 'hit', weak: true, point: spot(300), weapon: 'mg' },
            { type: 'hit', weak: false, point: spot(300), weapon: 'mg' },
            { type: 'hazard-hit', point: spot(300), weapon: 'mg' },
            { type: 'friendly', kind: 'warship', point: spot(300), weapon: 'mg' }
        ]) {
            for (const cue of hear(createHearing(), [event], EYE, S, { rng: still })) struck.add(cue.voice);
        }
        expect([...struck].sort()).toEqual(['crack', 'stone']);
        for (const voice of struck) {
            for (const layer of S.voices[voice].layers) expect([voice, Boolean(layer.tone)]).toEqual([voice, false]);
        }
        expect(S.voices.mark).toBeUndefined();
    });
});

describe('FAR IS QUIETER, DULLER AND WETTER, AND A PHONE CAN STILL PLAY IT', () => {
    const distances = [20, 60, 100, 200, 300, 400, 550, 700, 900, 1200, 1600];
    const ears = distances.map((d) => earOf(spot(d), EYE, S, { ref: 120, wet: 0.2 }));

    test('every step further out is no louder, no brighter, and no drier', () => {
        for (let i = 1; i < ears.length; i++) {
            expect(ears[i].gain).toBeLessThanOrEqual(ears[i - 1].gain);
            expect(ears[i].muffle).toBeLessThanOrEqual(ears[i - 1].muffle);
            expect(ears[i].wet).toBeGreaterThanOrEqual(ears[i - 1].wet);
        }
        // And each really changes over the field.
        expect(ears[ears.length - 1].gain).toBeLessThan(ears[2].gain / 4);
        expect(ears[ears.length - 1].muffle).toBeLessThan(ears[0].muffle / 4);
        expect(ears[ears.length - 1].wet).toBeGreaterThan(ears[0].wet + 0.3);
    });

    test('near the gun a sound is bright, and never louder than its own full level', () => {
        expect(ears[0].muffle).toBeGreaterThan(8000);
        for (const ear of ears) expect(ear.gain).toBeLessThanOrEqual(1);
        expect(ears[0].gain).toBe(1);
    });

    test('NO DISTANCE IS MUFFLED UNDER 500 HERTZ, below which a phone speaker plays almost nothing', () => {
        for (const d of [700, 1500, 5000, 1e6]) expect([d, muffleOf(d, S.air) >= 500]).toEqual([d, true]);
    });

    test('a footfall at the release line, as far out as any titan begins, is still well above a whisper', () => {
        const cue = cueOf('footfall', spot(CONFIG.stages.release), EYE, S, { size: 100, rng: still });
        // Within 10 decibels of its full level.
        expect(cue.gain).toBeGreaterThan(10 ** (-10 / 20));
        // While a round's chip on stone that far out has fallen well away.
        const chip = cueOf('stone', spot(CONFIG.stages.release), EYE, S, { rng: still });
        expect(chip.gain).toBeLessThan(cue.gain / 2);
    });
});

describe('A TITAN TO THE RIGHT IS HEARD ON THE RIGHT', () => {
    test('right of where the gun points is right, left is left, and straight ahead or behind is the middle', () => {
        expect(earOf(spot(300, 40), EYE, S).pan).toBeGreaterThan(0.3);
        expect(earOf(spot(300, -40), EYE, S).pan).toBeLessThan(-0.3);
        expect(earOf(spot(300, 0), EYE, S).pan).toBeCloseTo(0, 9);
        expect(earOf(spot(300, 180), EYE, S).pan).toBeCloseTo(0, 9);
    });

    test('turning the gun to face it brings it to the middle, and turning past puts it on the other side', () => {
        const at = spot(300, 40);
        const facing = { ...EYE, yaw: 40 * Math.PI / 180 };
        const past = { ...EYE, yaw: 70 * Math.PI / 180 };
        expect(earOf(at, facing, S).pan).toBeCloseTo(0, 9);
        expect(earOf(at, past, S).pan).toBeLessThan(-0.2);
    });

    test('never all the way into one ear', () => {
        for (let deg = -180; deg <= 180; deg += 5) {
            const pan = earOf(spot(250, deg), EYE, S).pan;
            expect(Math.abs(pan)).toBeLessThanOrEqual(S.pan.width + 1e-12);
        }
        expect(S.pan.width).toBeLessThan(1);
        expect(S.pan.width).toBeGreaterThan(0.4);
    });
});

describe('THE THREE SILENCES MEET IN ONE PLACE', () => {
    test('only on, not held and not over is heard, and any one silence alone is silence', () => {
        for (const on of [false, true]) {
            for (const held of [false, true]) {
                for (const over of [false, true]) {
                    const expected = on && !held && !over ? S.master : 0;
                    expect([on, held, over, levelOf({ on, held, over }, S.master)]).toEqual([on, held, over, expected]);
                }
            }
        }
        expect(S.master).toBeGreaterThan(0);
    });
});

describe('THE GUN: EVERY ROUND HEARD, NO TWO ALIKE', () => {
    test('thirty rounds in one batch are thirty shots, none dropped', () => {
        const events = Array.from({ length: 30 }, () => ({ type: 'fired', weapon: 'mg' }));
        const cues = hear(createHearing(), events, EYE, S, { time: 5, rng: seeded(7) });
        expect(cues.filter((c) => c.voice === 'gun')).toHaveLength(30);
    });

    test('each round moves a little in pitch and level, and only a little', () => {
        const events = Array.from({ length: 60 }, () => ({ type: 'fired', weapon: 'mg' }));
        const cues = hear(createHearing(), events, EYE, S, { rng: seeded(11) });
        const rates = cues.map((c) => c.rate);
        const gains = cues.map((c) => c.gain);
        const { pitch, level } = S.voices.gun.vary;
        expect(new Set(rates.map((r) => r.toFixed(5))).size).toBeGreaterThan(50);
        expect(Math.max(...rates) - Math.min(...rates)).toBeGreaterThan(pitch);
        for (const r of rates) expect(Math.abs(r - 1)).toBeLessThanOrEqual(pitch + 1e-12);
        for (const g of gains) expect(Math.abs(g - 1)).toBeLessThanOrEqual(level + 1e-12);
        // Small: under a semitone (6 per cent) and under 2 decibels.
        expect(pitch).toBeLessThan(0.06);
        expect(20 * Math.log10(1 + level)).toBeLessThan(2);
    });

    test('the rockets have their own shot, and the flak cannon and the lance have none left (retired, Steve\'s QA of 2026-11-25)', () => {
        const cue = (weapon) => hear(createHearing(), [{ type: 'fired', weapon }], EYE, S, { rng: still })[0].voice;
        expect(['mg', 'rockets'].map(cue)).toEqual(['gun', 'rocket']);
        for (const gone of ['flak', 'lance', 'airburst']) expect([gone, S.voices[gone]]).toEqual([gone, undefined]);
    });
});

describe('A HELD SEAM IS A RATTLE AND A STEADY CRACK, NOT A WALL', () => {
    /** One weak hit a rule step for `seconds`, as a perfect hold on a seam. */
    function hold(seconds) {
        const hearing = createHearing();
        const cues = [];
        for (let i = 0; i < Math.round(seconds * 60); i++) {
            const hit = { type: 'hit', weak: true, point: spot(300), weapon: 'mg' };
            cues.push(...hear(hearing, [hit], EYE, S, { time: i / 60, rng: still }));
        }
        return cues;
    }

    test('a weak point\'s crack comes at most about eight times a second, and at least six', () => {
        const cracks = hold(5).filter((c) => c.voice === 'crack').length / 5;
        expect(cracks).toBeLessThanOrEqual(1 / S.voices.crack.gap + 0.2);
        expect(cracks).toBeGreaterThanOrEqual(6);
    });

    test('the stone\'s chips are kept apart too, and one voice\'s gap never silences another', () => {
        const cues = hold(2);
        const chips = cues.filter((c) => c.voice === 'stone').length / 2;
        expect(chips).toBeLessThanOrEqual(1 / S.voices.stone.gap + 0.5);
        expect(chips).toBeGreaterThan(cues.filter((c) => c.voice === 'crack').length / 2);
    });

    test('a spent round on a falling titan chips the stone but cracks nothing, and a new run forgets every gap', () => {
        const hearing = createHearing();
        const spent = hear(hearing, [{ type: 'hit', weak: true, spent: true, point: spot(300), weapon: 'mg' }], EYE, S, { time: 3 });
        expect(spent.map((c) => c.voice)).toEqual(['stone']);
        // A new run starts its clock at zero again.
        expect(hear(hearing, [{ type: 'hit', point: spot(300), weapon: 'mg' }], EYE, S, { time: 0 })).toHaveLength(0);
        resetHearing(hearing);
        expect(hear(hearing, [{ type: 'hit', point: spot(300), weapon: 'mg' }], EYE, S, { time: 0 })).toHaveLength(1);
    });
});

describe('BURSTS AND BLASTS', () => {
    test('a rocket\'s blast is the blast and not a chip on stone as well', () => {
        const rocket = hear(createHearing(), [
            { type: 'burst', weapon: 'rockets', point: spot(300), radius: 25 },
            { type: 'hit', weapon: 'rockets', weak: false, point: spot(300) }
        ], EYE, S, { rng: still }).map((c) => c.voice);
        expect(rocket).toEqual(['blast']);
    });

    test('A ROCKET ON A TITAN BREAKS STONE OFF IT, and is heard doing it (Steve\'s QA, 2026-11-25), once however many titans one blast reaches', () => {
        const on = hear(createHearing(), [
            { type: 'burst', weapon: 'rockets', point: spot(300), radius: 25 },
            { type: 'hit', weapon: 'rockets', id: 1, damage: 450, weak: false, point: spot(300) },
            { type: 'hit', weapon: 'rockets', id: 2, damage: 120, weak: false, point: spot(300) }
        ], EYE, S, { rng: still }).map((c) => c.voice);
        expect(on).toEqual(['blast', 'shatter']);
        // Nothing broken off one it did not hurt.
        const none = hear(createHearing(), [
            { type: 'hit', weapon: 'rockets', id: 1, damage: 0, weak: false, point: spot(300) }
        ], EYE, S, { rng: still }).map((c) => c.voice);
        expect(none).toEqual([]);
    });

    test('two rounds on two titans in the same instant are one chip', () => {
        const cues = hear(createHearing(), [
            { type: 'hit', weapon: 'mg', point: spot(200, -5), id: 1 },
            { type: 'hit', weapon: 'mg', point: spot(420, 3), id: 2 }
        ], EYE, S, { rng: still });
        expect(cues.map((c) => c.voice)).toEqual(['stone']);
        // The second is inside the first's gap at the same instant. A gap
        // is about a wall of sound, and two titans struck at once are one
        // crack, so this is right, and is held so a change to it is seen.
    });
});

describe('A BIGGER TITAN IS A BIGGER FOOTFALL', () => {
    test('an Apex is louder and deeper than a Walker on the same spot, a Brute between', () => {
        const at = (height) => cueOf('footfall', spot(400), EYE, S, { size: height, rng: still });
        const walker = at(100);
        const brute = at(140);
        const apex = at(200);
        expect(apex.gain).toBeGreaterThan(brute.gain);
        expect(brute.gain).toBeGreaterThan(walker.gain);
        expect(apex.rate).toBeLessThan(brute.rate);
        expect(brute.rate).toBeLessThan(walker.rate);
        // Audibly: over 3 decibels louder, and under nine tenths the pitch.
        expect(20 * Math.log10(apex.gain / walker.gain)).toBeGreaterThan(3);
        expect(apex.rate / walker.rate).toBeLessThan(0.9);
    });

    test('the hearing asks the page how tall the titan is that stepped', () => {
        const asked = [];
        hear(createHearing(), [footfall(300, 0, 42)], EYE, S, { sizeOf: (id) => { asked.push(id); return 200; }, rng: still });
        expect(asked).toEqual([42]);
    });
});

// ---- This file's own ear: the A-weighting of IEC 61672 and the spec's filters --

/** The A-weighting as a power factor at `f` hertz: how much of a sound at
 *  that pitch the ear (and a laptop's speaker, near enough) makes of it. */
function aWeight(f) {
    const f2 = f * f;
    const r = (12194 ** 2 * f2 * f2) / ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2));
    return (r * 10 ** (2 / 20)) ** 2;
}

/** |H|^2 of a Web Audio biquad (the spec: a lowpass's Q in decibels). */
function H2(type, hz, q, f, rate = 48000) {
    const w0 = 2 * Math.PI * hz / rate;
    const a = type === 'bandpass' ? Math.sin(w0) / (2 * q) : Math.sin(w0) / (2 * 10 ** (q / 20));
    const c = Math.cos(w0);
    const b = type === 'bandpass' ? [a, 0, -a] : type === 'highpass' ? [(1 + c) / 2, -(1 + c), (1 + c) / 2] : [(1 - c) / 2, 1 - c, (1 - c) / 2];
    const A = [1 + a, -2 * c, 1 - a];
    const w = 2 * Math.PI * f / rate;
    const re = (k) => k[0] + k[1] * Math.cos(w) + k[2] * Math.cos(2 * w);
    const im = (k) => -(k[1] * Math.sin(w) + k[2] * Math.sin(2 * w));
    return (re(b) ** 2 + im(b) ** 2) / (re(A) ** 2 + im(A) ** 2);
}

/** Heard power of noise through a filter at RMS `g` (a config gain). */
function heardNoise(type, hz, q, g) {
    let num = 0;
    let den = 0;
    for (let i = 0; i < 4000; i++) {
        const f = (i + 0.5) / 4000 * 24000;
        const h = H2(type, hz, q, f);
        num += h * aWeight(f);
        den += h;
    }
    return g * g * num / den;
}

/** Heard power of one round of the gun at its height: each sine counted at
 *  the bottom of its glide (the least the ear makes of it, so the gun is
 *  never flattered), each noise layer through its filter. */
const heardGun = () => S.voices.gun.layers.reduce((sum, l) => sum + (l.tone
    ? l.gain ** 2 * aWeight(l.to || l.hz)
    : heardNoise(l.noise, l.hz, l.q, l.gain)), 0);

describe('THE BED IS ALWAYS QUIETER THAN THE VISITOR, AS THE EAR HEARS IT (PRD 7.3)', () => {
    const B = S.bed;
    const G = B.wind.gusts;
    /** The bed's heard power with the wind at `level` and its gust at `gust`. */
    const heardBed = (level, gust, duck = 1) => {
        const wind = B.wind.bands.reduce((sum, band) => sum + heardNoise('bandpass', band.hz, band.q, level * band.gain * gust), 0);
        return (wind + heardNoise('lowpass', B.rumble.hz, B.rumble.q, B.rumble.level)) * duck * duck;
    };
    const dB = (a, b) => 10 * Math.log10(a / b);

    test('STEVE\'S QA OF ROUND 1, "too loud": the storm\'s wind at the top of its biggest gust is more than 15 decibels under one round', () => {
        // It was 5 when he heard it, which a measure of raw RMS had called 12,
        // because the gun's weight is a thump the ear makes little of.
        const top = Math.max(...G.peak);
        expect(dB(heardGun(), heardBed(bedOf({ weather: 1 }, B).wind, top))).toBeGreaterThan(15);
    });

    test('the calm\'s wind at a gust\'s top is more than 22 under, and between gusts more than 30', () => {
        const calm = bedOf({ weather: 0 }, B).wind;
        expect(dB(heardGun(), heardBed(calm, Math.max(...G.peak)))).toBeGreaterThan(22);
        expect(dB(heardGun(), heardBed(calm, G.floor))).toBeGreaterThan(30);
    });

    test('and while the visitor fires the bed steps back by at least another 5', () => {
        const duck = bedOf({ firing: true }, B).duck;
        expect(bedOf({ firing: false }, B).duck).toBe(1);
        expect(-dB(duck * duck, 1)).toBeGreaterThan(5);
    });

    test('A TITAN\'S FALL LANDS ALONE: the bed steps back by more than 8 decibels from its death until its body is heard landing, even from the far end, and firing besides steps it back further', () => {
        const fall = bedOf({ fallen: true }, B).duck;
        expect(20 * Math.log10(fall)).toBeLessThan(-8);
        expect(bedOf({ fallen: true, firing: true }, B).duck).toBeCloseTo(fall * B.duck, 12);
        // The body lands `fall.seconds` after the cry, and is heard as late
        // again as its distance from the farthest a titan stands.
        expect(B.fall.hold).toBeGreaterThan(CONFIG.fall.seconds + CONFIG.stages.release / S.speed);
        expect(B.fall.hold).toBeLessThan(8);
    });

    test('the storm blows harder than the calm, the rumble is always there, and the board can take it all away', () => {
        expect(bedOf({ weather: 1 }, B).wind).toBeGreaterThan(bedOf({ weather: 0 }, B).wind * 1.5);
        expect(bedOf({ weather: 0.5 }, B).wind).toBeGreaterThan(bedOf({ weather: 0 }, B).wind);
        expect(bedOf({ weather: 0 }, B).rumble).toBeGreaterThan(0);
        expect(bedOf({ weather: 7 }, B)).toEqual(bedOf({ weather: 1 }, B));
        expect(bedOf({ weather: 1, off: true }, B)).toMatchObject({ wind: 0, rumble: 0 });
    });

    test('the wind is a wind and not a hiss: none of its bands is centered above two kilohertz', () => {
        for (const band of B.wind.bands) expect(band.hz).toBeLessThan(2000);
    });
});

/**
 * What the ear hears of a voice the moment it begins (every glide at its
 * start, its highest, so depth is never flattered): `[hertz, energy]`
 * lines, A-weighted. A tone is its wave's harmonics through its own filter;
 * a noise layer is its filter's shape. Each layer's share is its gain
 * squared over its time.
 */
function heardLines(layers, { onset = false } = {}) {
    const lines = [];
    for (const l of layers) {
        // Over its whole time, or (`onset`) at its height, every layer at
        // its peak together: the moment of the shot, as the ear meets it.
        const time = onset ? 1 : l.attack / 3 + (l.hold || 0) + l.decay / 2;
        if (l.tone) {
            const parts = [];
            for (let n = 1; n * l.hz < 24000 && n <= 400; n++) {
                const a = l.wave === 'sawtooth' ? 2 / (Math.PI * n)
                    : l.wave === 'triangle' ? (n % 2 ? 8 / (Math.PI * Math.PI * n * n) : 0)
                        : l.wave === 'square' ? (n % 2 ? 4 / (Math.PI * n) : 0) : (n === 1 ? 1 : 0);
                if (!a) continue;
                const h = l.through ? H2(l.through.type, l.through.hz, l.through.q, n * l.hz) : 1;
                parts.push([n * l.hz, a * a / 2 * h]);
            }
            const all = parts.reduce((sum, [, p]) => sum + p, 0);
            for (const [f, p] of parts) lines.push([f, l.gain ** 2 * time * (p / all) * aWeight(f)]);
        } else {
            const parts = [];
            for (let i = 0; i < 4000; i++) {
                const f = (i + 0.5) / 4000 * 24000;
                parts.push([f, H2(l.noise, l.hz, l.q, f)]);
            }
            const all = parts.reduce((sum, [, p]) => sum + p, 0);
            for (const [f, p] of parts) lines.push([f, l.gain ** 2 * time * (p / all) * aWeight(f)]);
        }
    }
    return lines;
}
const heardCenter = (lines) => lines.reduce((s, [f, e]) => s + f * e, 0) / lines.reduce((s, [, e]) => s + e, 0);
const heardShare = (lines, lo, hi) => lines.filter(([f]) => f >= lo && f < hi).reduce((s, [, e]) => s + e, 0)
    / lines.reduce((s, [, e]) => s + e, 0);

describe('THE BIGGEST GUN ON THE FIELD SOUNDS DEEPER THAN THE SMALLEST (Steve\'s QA of round 2)', () => {
    // "Their shots sound a little high-pitched and hollow. I'd expect a big
    // cannon/artillery gun to have a deeper sounding blast." As the ear
    // heard it, the howitzer was centered near 1 kHz, about where the
    // machine gun is: its depth was a sine no small speaker plays.
    const howitzer = heardLines(S.voices.howitzer.layers);
    const gun = heardLines(S.voices.gun.layers);

    test('as the ear hears it, from the moment it fires, a howitzer is centered at under 60 per cent of the machine gun\'s pitch', () => {
        // It was 86 per cent when Steve heard it.
        expect(heardCenter(howitzer)).toBeLessThan(heardCenter(gun) * 0.6);
    });

    test('more than twice as much of what is heard of it is under 400 hertz as over a kilohertz: a boom', () => {
        // It was a fifth as much.
        expect(heardShare(howitzer, 0, 400)).toBeGreaterThan(heardShare(howitzer, 1000, 24000) * 2);
    });

    test('THE WARSHIP\'S MAIN GUNS ARE DEEPER STILL: as the ear hears them, under the howitzer\'s pitch, a boom and not a knock, and not hollow', () => {
        const naval = heardLines(S.voices.naval.layers);
        expect(heardCenter(naval)).toBeLessThan(heardCenter(howitzer));
        expect(heardShare(naval, 0, 400)).toBeGreaterThan(heardShare(naval, 1000, 24000) * 2);
        const onset = (voice) => heardShare(heardLines(S.voices[voice].layers, { onset: true }), 600, 2000);
        expect(onset('naval')).toBeLessThan(onset('gun'));
    });

    test('NOT HOLLOW: at the instant it fires, less of it is in the knock\'s range (600 hertz to 2 kilohertz) than the machine gun\'s own round has', () => {
        // The hollow was a band of noise at 750 hertz, two thirds of what
        // was heard as the shot went off.
        const onset = (voice) => heardShare(heardLines(S.voices[voice].layers, { onset: true }), 600, 2000);
        expect(onset('howitzer')).toBeLessThan(onset('gun'));
    });

    test('ITS DEPTH IS HEARD, NOT ONLY PLAYED: a layer with harmonics between 80 and 300 hertz carries the low note to a speaker that cannot play it', () => {
        const harmonic = S.voices.howitzer.layers.filter((l) => l.tone && l.wave && l.wave !== 'sine' && l.hz < 80);
        expect(harmonic.length).toBeGreaterThan(0);
        for (const l of harmonic) {
            const lines = heardLines([l]);
            expect(heardShare(lines, 80, 300)).toBeGreaterThan(0.5);
        }
        // And a phone, which plays almost nothing under 400, still has a
        // real share of it to play.
        expect(heardShare(howitzer, 400, 24000)).toBeGreaterThan(0.2);
    });
});

describe('THE WIND GUSTS, AND THEN IT LULLS (Steve\'s QA of round 1, "constant")', () => {
    const G = S.bed.wind.gusts;
    /** Ten minutes of gusts from a seeded schedule. */
    const tenMinutes = (seed) => {
        const rng = seeded(seed);
        const gusts = [];
        let until = 0;
        while (until < 600) {
            const gust = nextGust(until, rng, G);
            gusts.push(gust);
            until = gust.ends;
        }
        return gusts;
    };

    test('most of the time the wind is under half of a gust, and a real share of it is well up', () => {
        for (const seed of [1, 2, 3]) {
            const gusts = tenMinutes(seed);
            let low = 0;
            let up = 0;
            for (let t = 0; t < 600; t += 0.25) {
                const v = gustLevel(gusts, t, G);
                if (v < 0.5) low += 1;
                if (v > 0.6) up += 1;
            }
            expect([seed, low / 2400 > 0.5]).toEqual([seed, true]);
            expect([seed, up / 2400 > 0.1]).toEqual([seed, true]);
        }
    });

    test('one gust at a time: each begins after a lull that follows the last one\'s end, and every length is in its range', () => {
        const gusts = tenMinutes(4);
        expect(gusts.length).toBeGreaterThan(20);
        let ends = 0;
        for (const g of gusts) {
            expect(g.at - ends).toBeGreaterThanOrEqual(G.lull[0] - 1e-9);
            expect(g.at - ends).toBeLessThanOrEqual(G.lull[1] + 1e-9);
            for (const key of ['peak', 'rise', 'hold', 'fall']) {
                expect([key, g[key] >= G[key][0] && g[key] <= G[key][1]]).toEqual([key, true]);
            }
            ends = g.ends;
        }
    });

    test('THE LEVEL IS WEB AUDIO\'S OWN CURVE: a gust\'s rise has reached exactly so far when its fall begins', () => {
        // One gust, rising from the floor toward 0.9 with a time constant of
        // a third of its rise, held for a second, and then falling.
        const g = { at: 2, peak: 0.9, rise: 1.5, hold: 1, fall: 4, ends: 8.5 };
        const top = G.floor + (g.peak - G.floor) * (1 - Math.exp(-(g.rise + g.hold) / (g.rise / 3)));
        expect(gustLevel([g], 2, G)).toBeCloseTo(G.floor, 12);
        expect(gustLevel([g], g.at + g.rise + g.hold, G)).toBeCloseTo(top, 12);
        // And a second into the fall, from there toward the floor.
        const fell = G.floor + (top - G.floor) * Math.exp(-1 / (g.fall / 3));
        expect(gustLevel([g], g.at + g.rise + g.hold + 1, G)).toBeCloseTo(fell, 12);
    });

    test('the level never leaves the floor-to-peak band, and lulls fall back to the floor', () => {
        const gusts = tenMinutes(5);
        let least = Infinity;
        let most = 0;
        for (let t = 0; t < 600; t += 0.1) {
            const v = gustLevel(gusts, t, G);
            least = Math.min(least, v);
            most = Math.max(most, v);
        }
        expect(least).toBeGreaterThanOrEqual(G.floor - 1e-9);
        expect(least).toBeLessThan(G.floor + 0.02);
        expect(most).toBeLessThanOrEqual(Math.max(...G.peak) + 1e-9);
        // The events are exactly two a gust: up from its start, down from its hold's end.
        const events = gustEvents(gusts.slice(0, 3), G);
        expect(events).toHaveLength(6);
        expect(events[1]).toEqual({ at: gusts[0].at + gusts[0].rise + gusts[0].hold, target: G.floor, tau: gusts[0].fall / 3 });
    });
});

describe('A THING THAT MOVES IS FOLLOWED (pathCue)', () => {
    /** A jet crossing ahead from left to right, 300 meters out and 200 up,
     *  at 200 meters a second, over 8 seconds. */
    const across = (t) => [-800 + 200 * t, 200, -300];
    const jet = () => pathCue('jet', across, 0, 8, 0, EYE, S, { rng: still });

    test('each place is heard as late as its own distance: the path starts late, and the nearest place is the loudest', () => {
        const cue = jet();
        expect(cue.delay).toBeCloseTo(Math.hypot(800, 187, 300) / 343, 2);
        const loudest = cue.path.reduce((best, p) => (p.gain > best.gain ? p : best));
        // Overhead at t = 4, heard about a second later.
        const overhead = 4 + Math.hypot(0, 187, 300) / 343 - cue.delay;
        expect(Math.abs(loudest.at - overhead)).toBeLessThan(0.3);
        expect(cue.length).toBeGreaterThan(6.5);
        expect(cue.length).toBeLessThan(9);
    });

    test('it crosses from the left ear to the right', () => {
        const pans = jet().path.map((p) => p.pan);
        expect(pans[0]).toBeLessThan(-0.5);
        expect(pans[pans.length - 1]).toBeGreaterThan(0.5);
        for (let i = 1; i < pans.length; i++) expect(pans[i]).toBeGreaterThanOrEqual(pans[i - 1] - 1e-9);
    });

    test('HIGHER COMING THAN GOING, as the sound of it is squeezed and stretched, and never past the limit', () => {
        const path = jet().path;
        expect(path[1].rate).toBeGreaterThan(1.05);
        expect(path[path.length - 2].rate).toBeLessThan(0.95);
        for (const p of path) {
            expect(p.rate).toBeLessThanOrEqual(S.path.most + 1e-9);
            expect(p.rate).toBeGreaterThanOrEqual(1 / S.path.most - 1e-9);
        }
        // A thing coming at nearly the speed of sound would be heard many
        // times too high: the pitch is held to the limit however fast it
        // comes. (One faster than sound outruns its own noise and is heard
        // backward, and is held level: nothing here flies that fast.)
        const fast = pathCue('jet', (t) => [0, 50, -2000 + 330 * t], 0, 6, 0, EYE, S, { rng: still }).path;
        expect(Math.max(...fast.map((p) => p.rate))).toBeCloseTo(S.path.most, 9);
        // A voice that has no Doppler share keeps its pitch.
        const level = pathCue('impact', across, 0, 8, 0, EYE, S, { rng: still }).path;
        for (const p of level) expect(p.rate).toBeCloseTo(1, 9);
    });

    test('nothing to follow is nothing heard, and a moment after `now` is heard that much later', () => {
        expect(pathCue('jet', () => null, 0, 8, 0, EYE, S)).toBeNull();
        expect(pathCue('jet', across, 5, 5, 0, EYE, S)).toBeNull();
        const later = pathCue('jet', across, 2, 8, 0, EYE, S, { rng: still });
        expect(later.delay).toBeCloseTo(2 + Math.hypot(400, 187, 300) / 343, 2);
    });
});

describe('THE TITANS (round 2)', () => {
    const titan = { x: 120, z: -400, height: 100, rise: 7.5 };
    const whereOf = (id) => (id === 7 ? titan : null);
    const heard = (events, extra = {}) => hear(createHearing(), events, EYE, S, { whereOf, rng: still, fallSeconds: CONFIG.fall.seconds, ...extra });

    test('climbing out, the ground shakes for the whole climb, and each break in it is heard from where it breaks', () => {
        const [rumble] = heard([{ type: 'released', id: 7 }]);
        expect(rumble.voice).toBe('rumble');
        expect(rumble.length).toBe(7.5);
        expect(voiceLength(S.voices.rumble, rumble.length)).toBeGreaterThan(7.5);
        const [crack] = heard([{ type: 'breach', id: 7, x: 120, z: -400, height: 100 }]);
        expect(crack.voice).toBe('breach');
        expect(crack.delay).toBeCloseTo(Math.hypot(120, 13, 400) / 343, 3);
    });

    test('its call comes from its head, late by the distance to it, and an Apex\'s is deeper and louder', () => {
        const [roar] = heard([{ type: 'risen', id: 7 }]);
        expect(roar.voice).toBe('roar');
        expect(roar.delay).toBeCloseTo(Math.hypot(120, 85 - 13, 400) / 343, 3);
        expect(roar.pan).toBeGreaterThan(0);
        const apex = hear(createHearing(), [{ type: 'risen', id: 7 }], EYE, S, { whereOf: () => ({ ...titan, height: 200 }), rng: still })[0];
        expect(apex.rate).toBeLessThan(roar.rate * 0.85);
        // Its head is twice as high, so it is a little further off: louder still.
        expect(apex.gain).toBeGreaterThan(roar.gain * 1.2);
    });

    test('ITS CRY, AND THEN ITS FALL: the body lands as long after the cry as the fall takes, plus the way to the seat', () => {
        const cues = heard([{ type: 'death', id: 7 }]);
        expect(cues.map((c) => c.voice)).toEqual(['death', 'fall']);
        const [, fall] = cues;
        expect(fall.delay).toBeCloseTo(CONFIG.fall.seconds + Math.hypot(120, 13, 400) / 343, 3);
    });

    test('a blow lands on the emplacement itself, at once; a windup and a stagger come from the titan', () => {
        const cues = heard([{ type: 'strike', id: 7 }, { type: 'windup', id: 7 }, { type: 'stagger', id: 7 }, { type: 'throw', id: 7 }]);
        expect(cues.map((c) => c.voice)).toEqual(['blow', 'heave', 'groan', 'hurl']);
        expect(cues[0]).toMatchObject({ delay: 0, muffle: null });
        for (const cue of cues.slice(1)) expect(cue.delay).toBeGreaterThan(1);
    });

    test('a titan that is gone has no voice', () => {
        expect(heard([{ type: 'risen', id: 8 }, { type: 'windup', id: 8 }, { type: 'death', id: 8 }])).toEqual([]);
    });
});

describe('RUBBLE (round 2)', () => {
    const rock = { from: [12, 70, -400], to: [4, 11, -12], peak: 60, seconds: 4.5 };
    const rockOf = (id) => (id === 3 ? rock : null);

    test('A BOULDER COMING IN IS FOLLOWED ALL THE WAY, and its sound ends as it lands, where the impact begins', () => {
        const [incoming] = hear(createHearing(), [{ type: 'rock', id: 3 }], EYE, S, { time: 20, rockOf, rng: still });
        expect(incoming.voice).toBe('incoming');
        const ends = incoming.delay + incoming.length;
        const [impact] = hear(createHearing(), [{ type: 'rock-landed', id: 3, point: rock.to, damage: 4 }], EYE, S, { rng: still });
        // The impact is heard `seconds` later than the throw's first moment.
        expect(Math.abs(ends - (rock.seconds + impact.delay))).toBeLessThan(0.1);
        // Louder as it comes, and higher in pitch while it closes.
        const path = incoming.path;
        expect(path[path.length - 1].gain).toBeGreaterThan(path[0].gain * 3);
        expect(path[Math.floor(path.length / 2)].rate).toBeGreaterThan(1.05);
    });

    test('landing short of the line is not heard, as it is not drawn; shot down in the air it shatters', () => {
        expect(hear(createHearing(), [{ type: 'rock-landed', id: 3, point: [0, 0, -200], damage: 0 }], EYE, S)).toEqual([]);
        expect(hear(createHearing(), [{ type: 'rock-shattered', id: 3, point: [0, 60, -150] }], EYE, S, { rng: still })[0].voice).toBe('shatter');
    });
});

describe('THE RADIO, THE PICKUPS AND THE ALARM (round 2)', () => {
    test('a call is a chirp when answered and two low beeps when refused, and a repair crackles as long as it takes', () => {
        const cues = (events) => hear(createHearing(), events, EYE, S, { rng: still }).map((c) => c.voice);
        expect(cues([{ type: 'call', ok: true }])).toEqual(['radio']);
        expect(cues([{ type: 'call', ok: false }])).toEqual(['refused']);
        const [weld] = hear(createHearing(), [{ type: 'repair-start', seconds: 5 }], EYE, S, { rng: still });
        expect(weld).toMatchObject({ voice: 'weld', length: 5, delay: 0 });
        expect(voiceLength(S.voices.weld, 5)).toBeGreaterThan(5);
    });

    test('an icon appearing and taken each chime, a return to the machine gun clunks, and taking a weapon is not heard twice', () => {
        const cues = (events) => hear(createHearing(), events, EYE, S, { rng: still }).map((c) => c.voice);
        expect(cues([{ type: 'icon-shown' }])).toEqual(['icon']);
        expect(cues([{ type: 'icon-taken' }, { type: 'weapon', weapon: 'lance' }])).toEqual(['taken']);
        expect(cues([{ type: 'weapon', weapon: 'mg' }])).toEqual(['swap']);
        expect(cues([{ type: 'belt-empty' }])).toEqual(['empty']);
    });

    test('THE ALARM SOUNDS ONCE, as the health falls through a quarter, and again only after a repair above it', () => {
        const hearing = createHearing();
        const hit = (health, amount, time) => hear(hearing, [{ type: 'damaged', health, amount }], EYE, S, { maxHealth: 100, time, rng: still })
            .map((c) => c.voice);
        expect(hit(60, 20, 1)).toEqual([]);
        expect(hit(20, 40, 2)).toEqual(['alarm']);
        expect(hit(10, 10, 5)).toEqual([]);
        // Repaired to 45, then knocked back under.
        expect(hit(40, 5, 9)).toEqual([]);
        expect(hit(15, 25, 12)).toEqual(['alarm']);
        // REPAIRED WITH NO BLOW BETWEEN (a repair is not an event), from 15
        // to 50, and knocked straight back under: it sounds again.
        expect(hit(20, 30, 20)).toEqual(['alarm']);
        // Straight from full to under a quarter in one blow sounds too, and
        // landing exactly on the line is under it.
        expect(hear(createHearing(), [{ type: 'damaged', health: 10, amount: 90 }], EYE, S, { maxHealth: 100 }).map((c) => c.voice)).toEqual(['alarm']);
        expect(hear(createHearing(), [{ type: 'damaged', health: 25, amount: 5 }], EYE, S, { maxHealth: 100 }).map((c) => c.voice)).toEqual(['alarm']);
    });
});

describe('THE AIR STRIKE (round 2)', () => {
    test('two aircraft followed over and five bombs, each where and when its blast is drawn, late by its distance', () => {
        const planes = [0, 1].map((i) => (t) => (t > 3 && t < 12 ? [-700 + 150 * (t - 3) + i * 40, 230, -400] : null));
        const blasts = [8.6, 8.9, 9.3, 9.6, 9.9].map((at, i) => ({ at, point: [-60 + i * 30, 14, -400] }));
        const cues = hear(createHearing(), [{ type: 'strike-marked', x: 0, z: -400 }], EYE, S, {
            time: 2, strikePlan: () => ({ lands: 10, aircraft: planes, blasts }), rng: still
        });
        expect(cues.map((c) => c.voice)).toEqual(['jet', 'jet', 'bomb', 'bomb', 'bomb', 'bomb', 'bomb']);
        cues.slice(2).forEach((bomb, i) => {
            const b = blasts[i];
            expect(bomb.delay).toBeCloseTo(b.at - 2 + Math.hypot(b.point[0], b.point[1] - 13, b.point[2]) / 343, 3);
        });
        // The aircraft are first heard when they first appear, and late.
        expect(cues[0].delay).toBeGreaterThan(1 + 1.5);
    });

    test('no strike, no sound', () => {
        expect(hear(createHearing(), [{ type: 'strike-marked' }], EYE, S, { strikePlan: () => null })).toEqual([]);
    });
});

describe('THE SETTING, ON ITS OWN QUIETER BUS (round 2)', () => {
    const P = CONFIG.ambient.pieces;
    const storm = { near: CONFIG.lightning.nearMetres, far: CONFIG.lightning.farMetres, closing: 0 };
    const heard = (happenings, extra = {}) => hearSetting(createHearing(), happenings, EYE, S, { pieces: P, storm, rng: still, ...extra });

    test('a neighbor\'s round, a howitzer, and a tower in the city coming down seconds later', () => {
        const cues = heard([
            { kind: 'round', point: [-27, 13, -5] },
            { kind: 'howitzer', point: [-80, 14, 30] },
            { kind: 'topple', point: [200, 0, -1400], after: 2.9 }
        ]);
        expect(cues.map((c) => c.voice)).toEqual(['neighbor', 'howitzer', 'collapse']);
        expect(cues[2].delay).toBeCloseTo(2.9 + Math.hypot(200, 13, 1400) / 343, 3);
        for (const voice of ['neighbor', 'howitzer', 'collapse', 'launch', 'airliner', 'thunder', 'naval', 'shellfall', 'drone']) {
            expect([voice, S.voices[voice].bus]).toEqual([voice, 'setting']);
        }
    });

    test('THE OTHER FIGHT, A KILOMETER OFF (2026-11-25): its blows a far crump, its soldiers\' guns a far boom, its fall a rumble, each as late as the distance makes it', () => {
        const arena = [CONFIG.farfight.arenas[0].x, 20, CONFIG.farfight.arenas[0].z];
        const cues = heard([{ kind: 'farblow', point: arena }, { kind: 'farshot', point: arena }, { kind: 'farfall', point: arena }]);
        expect(cues.map((c) => c.voice)).toEqual(['shellfall', 'howitzer', 'collapse']);
        for (const cue of cues) expect(cue.delay).toBeCloseTo(Math.hypot(arena[0], arena[1] - EYE.y, arena[2]) / 343, 2);
        // Off to the side of the seat it is on (the left, since the opening
        // watches the first bout from over the left bay: TASKS T9a).
        expect(Math.sign(cues[0].pan)).toBe(Math.sign(CONFIG.farfight.arenas[0].x));
        expect(Math.abs(cues[0].pan)).toBeGreaterThan(0.1);
        // Far quieter than the line's own howitzers beside the seat.
        const [near] = heard([{ kind: 'howitzer', point: [80, 14, 20] }]);
        expect(cues[1].gain).toBeLessThan(near.gain * 0.3);
    });

    test('A WON RUN\'S STAR SHELLS (TASKS T9b): each heard going up from the trench, and each burst a crack and a boom from over the airfield, as late as it is far', () => {
        const shells = shellsOf(CONFIG.finale.won.shells, 3, moteAt).filter((g) => g.heard);
        const up = shells.find((g) => g.heard.kind === 'shell').heard;
        const burst = shells.find((g) => g.heard.kind === 'starburst').heard;
        const cues = heard([up, burst]);
        expect(cues.map((c) => c.voice)).toEqual(['launch', 'starburst']);
        expect(cues[1].delay).toBeCloseTo(Math.hypot(burst.point[0], burst.point[1] - EYE.y, burst.point[2]) / 343, 2);
        expect(cues[1].delay).toBeGreaterThan(cues[0].delay);
        // Set apart from the battle's own: a crack, a boom under it, and the
        // stars' crackle.
        const layers = S.voices.starburst.layers;
        expect(layers.some((l) => l.noise && l.hz >= 2000 && l.decay < 0.1)).toBe(true);
        expect(layers.some((l) => l.tone && l.hz < 100)).toBe(true);
        expect(layers.some((l) => l.tremolo && l.hz >= 3000)).toBe(true);
    });

    test('THE NEIGHBORS ARE A RATTLE, NOT A WALL: four guns\' rounds in one frame are one sound, and a second of them is at most one a gap', () => {
        const hearing = createHearing();
        const guns = CONFIG.ambient.guns.spots.map((spot) => ({ kind: 'round', point: [spot.x, 13, spot.z] }));
        expect(hearSetting(hearing, guns, EYE, S, { time: 1, rng: still })).toHaveLength(1);
        let count = 0;
        for (let i = 0; i < 60; i++) count += hearSetting(hearing, guns, EYE, S, { time: 2 + i / 60, rng: still }).length;
        expect(count).toBeLessThanOrEqual(Math.ceil(1 / S.voices.neighbor.gap) + 1);
        expect(count).toBeGreaterThanOrEqual(Math.floor(1 / S.voices.neighbor.gap) - 1);
        // One voice's gap never holds back another.
        const both = hearSetting(createHearing(), [...guns, { kind: 'howitzer', point: [-80, 14, 30] }], EYE, S, { time: 1, rng: still });
        expect(both.map((c) => c.voice)).toEqual(['neighbor', 'howitzer']);
    });

    test('THUNDER COMES FROM THE LIGHTNING\'S OWN RANGE: three to seven seconds late, and sooner as the storm closes in', () => {
        const delays = (closing) => {
            const rng = seeded(9);
            return Array.from({ length: 40 }, () => hearSetting(createHearing(), [{ kind: 'stroke' }], EYE, S, {
                storm: { ...storm, closing }, rng
            })[0].delay);
        };
        const far = delays(0);
        const near = delays(1);
        for (const d of [...far, ...near]) {
            expect(d).toBeGreaterThan(CONFIG.lightning.nearMetres / 343 - 0.01);
            expect(d).toBeLessThan(CONFIG.lightning.farMetres / 343 + 0.01);
        }
        const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
        expect(mean(near)).toBeLessThan(mean(far) - 1.5);
    });

    test('a salvo is each rocket leaving and each landing, the landings on the setting\'s bus', () => {
        const piece = { kind: 'salvo', at: 10, rockets: [
            { at: 10, from: [-50, 16, 60], to: [100, 0, -650] },
            { at: 10.16, from: [30, 16, 60], to: [120, 0, -660] }
        ] };
        const cues = heard([{ kind: 'piece', piece }], { time: 10 });
        expect(cues.map((c) => c.voice)).toEqual(['launch', 'blast', 'launch', 'blast']);
        expect(cues[1].bus).toBe('setting');
        expect(cues[1].delay).toBeCloseTo(P.salvo.seconds + Math.hypot(100, 13, 650) / 343, 3);
    });

    test('a pair of jets is two followed across, a transport is one airliner, and wreckage is silent', () => {
        const pair = heard([{ kind: 'piece', piece: { kind: 'pair', at: 0, side: 1, range: 540 } }]);
        expect(pair.map((c) => [c.voice, c.bus])).toEqual([['jet', 'setting'], ['jet', 'setting']]);
        expect(pair[0].path[0].pan).toBeLessThan(0);
        const transport = heard([{ kind: 'piece', piece: { kind: 'transport', at: 0 } }]);
        expect(transport.map((c) => c.voice)).toEqual(['airliner']);
        expect(heard([{ kind: 'piece', piece: { kind: 'wreckage', at: 0, from: [0, 30, -690], to: [-300, -8, -300] } }])).toEqual([]);
    });

    test('A FLIGHT OF BOMBERS IS FOLLOWED OVER: the drone starts late by its first place, lasts as long as the flight, and crosses from one ear to the other', () => {
        // From behind the seat on the left to far ahead on the right.
        const positionAt = (t) => (t >= 100 && t <= 130 ? [-700 + 40 * (t - 100), 1000, 1400 - 128 * (t - 100)] : null);
        const [cue] = hearSetting(createHearing(), [{ kind: 'flight', now: 100, from: 100, to: 130, positionAt }], EYE, S, { time: 7, rng: still });
        expect(cue.voice).toBe('drone');
        expect(cue.delay).toBeCloseTo(Math.hypot(-700, 1000 - 13, 1400) / 343, 2);
        expect(cue.length).toBeGreaterThan(25);
        expect(cue.path[0].pan).toBeLessThan(0);
        expect(cue.path[cue.path.length - 1].pan).toBeGreaterThan(0);
    });

    test('UNDER CALMER EFFECTS the loudest bangs are softened, and nothing else is', () => {
        for (const [voice, spec] of Object.entries(S.voices)) {
            const plain = cueOf(voice, null, EYE, S, { rng: still });
            const calm = cueOf(voice, null, EYE, S, { rng: still, calm: true });
            expect([voice, calm.gain / plain.gain]).toEqual([voice, spec.loud ? S.calm : 1]);
        }
        expect(S.calm).toBeLessThan(0.8);
        for (const voice of ['blow', 'bomb', 'fall', 'thunder', 'howitzer', 'death', 'roar']) expect([voice, S.voices[voice].loud]).toEqual([voice, true]);
    });
});

describe('THE RECIPES', () => {
    const voices = Object.entries(S.voices);

    test('every voice in the config is reachable from an event or a happening, and every event kind that sounds makes one', () => {
        const named = new Set();
        const titan = { x: 0, z: -300, height: 100, rise: 7.5 };
        const extra = {
            whereOf: () => titan, sizeOf: () => 100, maxHealth: 100, fallSeconds: 2,
            rockOf: () => ({ from: [0, 70, -300], to: [0, 11, -12], peak: 50, seconds: 3 }),
            strikePlan: () => ({ lands: 10, aircraft: [(t) => [-500 + 100 * t, 230, -300]], blasts: [{ at: 10, point: [0, 14, -300] }] }),
            rng: still
        };
        const events = [
            ...['mg', 'flak', 'rockets', 'lance'].map((weapon) => ({ type: 'fired', weapon })),
            { type: 'hit', weak: true, point: spot(200), weapon: 'mg' },
            { type: 'ground', point: spot(200), weapon: 'mg' },
            { type: 'burst', weapon: 'rockets', point: spot(200) },
            { type: 'burst', weapon: 'flak', point: spot(200) },
            footfall(300),
            { type: 'reload-start' }, { type: 'reload-end' },
            { type: 'released', id: 1 }, { type: 'breach', id: 1, x: 0, z: -300, height: 100 }, { type: 'risen', id: 1 },
            { type: 'windup', id: 1 }, { type: 'strike', id: 1 }, { type: 'stagger', id: 1 }, { type: 'death', id: 1 },
            { type: 'throw', id: 1 }, { type: 'rock', id: 1 }, { type: 'rock-shattered', point: spot(150) },
            { type: 'rock-landed', point: spot(12), damage: 5 },
            { type: 'call', ok: true }, { type: 'call', ok: false }, { type: 'repair-start', seconds: 5 },
            { type: 'strike-marked', x: 0, z: -300 }, { type: 'icon-shown' }, { type: 'icon-taken' },
            { type: 'weapon', weapon: 'mg' }, { type: 'belt-empty' }, { type: 'damaged', health: 10, amount: 30 },
            { type: 'hazard-hit', point: spot(250), weapon: 'mg' }, { type: 'hazard-blown', point: spot(300) },
            { type: 'friendly', kind: 'wheel', point: spot(440), weapon: 'mg' }
        ];
        for (const event of events) {
            for (const cue of hear(createHearing(), [event], EYE, S, extra)) named.add(cue.voice);
        }
        const kinds = new Set(events.filter((e) => hear(createHearing(), [e], EYE, S, extra).length).map((e) => e.type));
        expect([...kinds].sort()).toEqual([...SOUNDING].sort());
        const happenings = [
            { kind: 'round', point: [-27, 13, -5] }, { kind: 'howitzer', point: [-80, 14, 30] },
            { kind: 'topple', point: [0, 0, -1300] }, { kind: 'stroke' },
            { kind: 'piece', piece: { kind: 'salvo', at: 0, rockets: [{ at: 0, from: [0, 16, 60], to: [0, 0, -650] }] } },
            { kind: 'piece', piece: { kind: 'transport', at: 0 } },
            { kind: 'naval', point: [580, 0, -622] }, { kind: 'shellfall', point: [0, 30, -1500] },
            { kind: 'shell', point: [0, 11, -8.6] }, { kind: 'starburst', point: [0, 100, -230] },
            { kind: 'mount', point: [0, 10, 0] }, { kind: 'stomp', point: [0, 13, 0] }, { kind: 'siren', point: [116, 14, -3] },
            { kind: 'flight', now: 0, from: 0, to: 30, positionAt: (t) => [-700 + 40 * t, 1000, 1400 - 120 * t] }
        ];
        for (const cue of hearSetting(createHearing(), happenings, EYE, S, {
            pieces: CONFIG.ambient.pieces, storm: { near: 1100, far: 2400, closing: 0.5 }, rng: still
        })) named.add(cue.voice);
        expect([...named].sort()).toEqual(Object.keys(S.voices).sort());
    });

    test('EVERY FILTER\'S Q IS CHOSEN: a browser\'s default rings', () => {
        for (const [name, voice] of voices) {
            for (const layer of voice.layers) {
                if (layer.tone) {
                    if (layer.through) expect([name, typeof layer.through.q]).toEqual([name, 'number']);
                    continue;
                }
                expect([name, ['bandpass', 'lowpass', 'highpass'].includes(layer.noise)]).toEqual([name, true]);
                expect([name, typeof layer.q]).toEqual([name, 'number']);
            }
        }
        expect(typeof S.air.q).toBe('number');
        expect(typeof S.bed.rumble.q).toBe('number');
        for (const band of S.bed.wind.bands) expect(typeof band.q).toBe('number');
    });

    test('A LOWPASS NEVER PEAKS: its Q is in decibels in Web Audio, and nothing over -3 is flat', () => {
        const lowpasses = [S.air.q, S.bed.rumble.q];
        for (const [, voice] of voices) {
            for (const layer of voice.layers) {
                if (layer.noise === 'lowpass' || layer.noise === 'highpass') lowpasses.push(layer.q);
                if (layer.through && layer.through.type !== 'bandpass') lowpasses.push(layer.through.q);
            }
        }
        expect(lowpasses.length).toBeGreaterThan(10);
        for (const q of lowpasses) expect(q).toBeLessThanOrEqual(-3);
    });

    test('every layer rises, falls, is heard and ends, and a tremble never goes deeper than all the way', () => {
        for (const [name, voice] of voices) {
            expect([name, voice.layers.length > 0, ['gun', 'world', 'hud', 'setting'].includes(voice.bus)]).toEqual([name, true, true]);
            for (const layer of voice.layers) {
                expect([name, layer.attack > 0, layer.decay > 0, layer.gain > 0, layer.gain <= 1, layer.hz > 0])
                    .toEqual([name, true, true, true, true, true]);
                if (layer.to !== undefined) expect([name, layer.to > 0, layer.glide > 0]).toEqual([name, true, true]);
                if (layer.tremolo) expect([name, layer.tremolo.depth > 0 && layer.tremolo.depth <= 1]).toEqual([name, true]);
                if (layer.wave) expect([name, ['sine', 'sawtooth', 'triangle', 'square'].includes(layer.wave)]).toEqual([name, true]);
                expect(layerEnd(layer, voice)).toBeGreaterThan(layer.attack);
            }
            expect([name, voiceLength(voice, 3) < 20]).toEqual([name, true]);
        }
    });

    test('THE VOICES THAT COME OFTEN NEVER PILE UP: at its fastest, none keeps more than a quarter of the cap sounding', () => {
        // How many a second each can come at most: its weapon's rate, or
        // one a gap.
        const fastest = {
            gun: CONFIG.gun.roundsPerSecond,
            rocket: CONFIG.weapons.rockets.perSecond,
            blast: CONFIG.weapons.rockets.perSecond,
            // One a rocket on a titan, however many it reaches (its gap).
            shatter: CONFIG.weapons.rockets.perSecond,
            stone: 1 / S.voices.stone.gap,
            dirt: 1 / S.voices.dirt.gap,
            crack: 1 / S.voices.crack.gap,
            neighbor: 1 / S.voices.neighbor.gap
        };
        for (const [name, rate] of Object.entries(fastest)) {
            expect([name, rate * voiceLength(S.voices[name]) <= S.mobileCap / 4]).toEqual([name, true]);
        }
    });

    test('A PHONE HEARS EVERY DEEP VOICE: each with energy under 200 hertz also has a layer centered at 400 or above', () => {
        const middle = (l) => (l.tone ? (l.through ? l.through.hz : l.hz) : (l.noise === 'bandpass' ? l.hz : 0));
        for (const [name, voice] of voices) {
            const deep = voice.layers.some((l) => (l.tone && !l.through && l.hz < 200) || l.noise === 'lowpass');
            if (!deep) continue;
            expect([name, voice.layers.some((l) => middle(l) >= 400)]).toEqual([name, true]);
        }
    });

    test('the visitor\'s own shots, a titan\'s footfall and call, and everything coming at the seat are never dropped for room', () => {
        for (const name of ['gun', 'rocket', 'footfall', 'blast', 'shatter', 'roar', 'death', 'fall', 'blow', 'incoming', 'impact', 'jet', 'bomb']) {
            expect([name, S.voices[name].keep]).toEqual([name, true]);
        }
        expect(S.voices.gun.gap).toBe(0);
        expect(S.mobileCap).toBeLessThan(S.cap);
    });

    test('a tone\'s loudness counts every harmonic it has: a sine\'s power is a half, a sawtooth\'s and a triangle\'s a third, a square\'s one', () => {
        const rate = 48000;
        expect(toneShare('sine', 100, null, rate)).toBeCloseTo(0.5, 9);
        // A sawtooth from -1 to 1 has a power of a third, a square of one,
        // and a triangle of a third (their harmonics add up to that).
        expect(toneShare('sawtooth', 50, null, rate)).toBeCloseTo(1 / 3, 2);
        expect(toneShare('square', 50, null, rate)).toBeCloseTo(1, 1);
        expect(toneShare('triangle', 50, null, rate)).toBeCloseTo(1 / 3, 2);
        // Through a narrow band, far less.
        expect(toneShare('sawtooth', 60, { type: 'bandpass', hz: 400, q: 1.6 }, rate)).toBeLessThan(0.05);
    });
});

describe('HOW MUCH OF THE SPECTRUM A FILTER PASSES (noiseShare)', () => {
    const RATE = 48000;

    test('a flat lowpass at a quarter of the sample rate passes exactly half', () => {
        // A Butterworth's response is symmetric about a quarter of the rate
        // after the bilinear transform, so its share is a half.
        expect(noiseShare('lowpass', RATE / 4, -3.0103, RATE)).toBeCloseTo(0.5, 2);
    });

    test('a bandpass passes about pi over two of its bandwidth, and a broader one passes more', () => {
        const share = noiseShare('bandpass', 1000, 1, RATE);
        const analog = (Math.PI / 2) * (1000 / 1) / (RATE / 2);
        expect(share / analog).toBeGreaterThan(0.9);
        expect(share / analog).toBeLessThan(1.1);
        expect(noiseShare('bandpass', 1000, 0.5, RATE)).toBeGreaterThan(share * 1.8);
    });

    test('below a frequency and above it add up to the whole', () => {
        const all = noiseShare('bandpass', 900, 0.9, RATE);
        const low = noiseShare('bandpass', 900, 0.9, RATE, 2000);
        // A second-order bandpass has broad skirts: nearly a third of this
        // one's power is above two kilohertz.
        expect(low).toBeLessThan(all * 0.8);
        expect(low).toBeGreaterThan(all * 0.6);
        // A lowpass at 420 hertz leaves under one per cent above two kilohertz.
        expect(noiseShare('lowpass', 420, -3, RATE, 2000) / noiseShare('lowpass', 420, -3, RATE)).toBeGreaterThan(0.99);
    });
});

describe('EVERY SOUND HAS A VISIBLE TWIN (PRD 17.4)', () => {
    test('every event kind that makes a sound is also handed to whatever draws it, or drawn from the state it changes', async () => {
        const main = await readFile(new URL('../www/titan/js/main.js', import.meta.url), 'utf8');
        const start = main.indexOf('function handle(events');
        const body = main.slice(start, main.indexOf('\n}\n', start));
        const drawn = new Set([...body.matchAll(/case '([a-z-]+)':/g)].map((m) => m[1]));
        // Drawn from the rules' state rather than from the event, each named
        // here with what draws it, so nothing else can slip in this way.
        const FROM_STATE = {
            'reload-start': /reload: gun\.reloading > 0/, // the gun dips (gunview reloadPose)
            'reload-end': /reload: gun\.reloading > 0/,
            released: /frameRise|riseShare/, // the climb is posed from the titan's own state
            risen: /frameRise|riseShare/,
            windup: /drawTitans/, // the arm going up is the titan's pose
            stagger: /drawTitans/,
            throw: /rubbleView\.sync/, // the boulder in its hand, then in the air
            'repair-start': /welder\.sync\(sim\.state\.radio\.repair > 0/, // the welder's sparks
            'strike-marked': /strikeView\.sync\(sim\.state\.radio\.strike/, // the marker and the aircraft
            damaged: /health: sim\.state\.health/ // the HUD's bar, red under a quarter
        };
        for (const kind of SOUNDING) {
            if (drawn.has(kind)) continue;
            expect([kind, kind in FROM_STATE]).toEqual([kind, true]);
            expect([kind, FROM_STATE[kind].test(main)]).toEqual([kind, true]);
        }
        // And the hearing is handed exactly those events, in the same place.
        expect(body).toMatch(/hear\(hearing, events,/);
    });

    test('the setting is heard from what each view says it began, taken every frame, sound or none', async () => {
        const main = await readFile(new URL('../www/titan/js/main.js', import.meta.url), 'utf8');
        const start = main.indexOf('function hearTheSetting(');
        const body = main.slice(start, main.indexOf('\n}\n', start));
        for (const view of ['ambient', 'line', 'storm', 'navy', 'bombers', 'farFight']) expect(body).toMatch(new RegExp(`${view}\\.takeHeard\\(\\)`));
        // Taken before the sound is asked about, so nothing waits to be heard late.
        expect(body.indexOf('takeHeard')).toBeLessThan(body.indexOf('audio.isOn()'));
    });
});

describe('THE SOUND BOARD\'S SEQUENCES (board.js, a QA host only)', () => {
    test('holding the trigger is the gun at its own rate for four seconds, with the bed held back as long', () => {
        const { cues, firing } = boardSequence('burst', EYE, CONFIG, still);
        const shots = cues.filter((c) => c.voice === 'gun').map((c) => c.delay);
        expect(shots).toHaveLength(40);
        for (let i = 1; i < shots.length; i++) expect(shots[i] - shots[i - 1]).toBeCloseTo(1 / CONFIG.gun.roundsPerSecond, 9);
        expect(firing).toBe(4);
        expect(cues.filter((c) => c.voice === 'stone').every((c) => c.delay > 1.4)).toBe(true);
    });

    test('a Walker walking in comes nearer with every step: each footfall louder, brighter and sooner after it lands', () => {
        const { cues } = boardSequence('walk', EYE, CONFIG, still);
        expect(cues).toHaveLength(10);
        for (let i = 1; i < cues.length; i++) {
            expect(cues[i].distance).toBeLessThan(cues[i - 1].distance);
            expect(cues[i].gain).toBeGreaterThanOrEqual(cues[i - 1].gain);
            expect(cues[i].muffle).toBeGreaterThan(cues[i - 1].muffle);
            expect(cues[i].delay - i * 2).toBeLessThan(cues[i - 1].delay - (i - 1) * 2);
        }
    });

    test('near and far together are heard about a second and a half apart, on opposite sides', () => {
        const [near, far] = boardSequence('race', EYE, CONFIG, still).cues;
        expect(far.delay - near.delay).toBeGreaterThan(1.4);
        expect(Math.sign(near.pan)).toBe(-1);
        expect(Math.sign(far.pan)).toBe(1);
    });

    test('the sweep crosses from left to right, and the Apex follows the Walker deeper', () => {
        const pans = boardSequence('sweep', EYE, CONFIG, still).cues.map((c) => c.pan);
        for (let i = 1; i < pans.length; i++) expect(pans[i]).toBeGreaterThan(pans[i - 1]);
        const [walker, apex] = boardSequence('apex', EYE, CONFIG, still).cues;
        expect(apex.rate).toBeLessThan(walker.rate);
        expect(boardSequence('nonsense', EYE, CONFIG, still).cues).toEqual([]);
    });

    test('A TITAN, CLIMB TO FALL, in the order it happens, through the hearing a run uses', () => {
        const { cues } = boardSequence('titan', EYE, CONFIG, still);
        const order = cues.slice().sort((a, b) => a.delay - b.delay).map((c) => c.voice);
        expect(order[0]).toBe('rumble');
        for (const voice of ['breach', 'roar', 'footfall', 'heave', 'blow', 'groan', 'death', 'fall']) expect(order).toContain(voice);
        expect(order.indexOf('roar')).toBeLessThan(order.indexOf('death'));
        expect(order[order.length - 1]).toBe('fall');
    });

    test('THE OTHER FIGHT on the board: its guns, a blow and its fall, from its first arena, in that order', () => {
        const cues = boardSequence('farfight', EYE, CONFIG, still).cues;
        expect(cues.slice().sort((a, b) => a.delay - b.delay).map((c) => c.voice)).toEqual(['howitzer', 'howitzer', 'shellfall', 'howitzer', 'collapse']);
        const arena = CONFIG.farfight.arenas[0];
        expect(cues[0].distance).toBeCloseTo(Math.hypot(arena.x, 20 - EYE.y, arena.z), 0);
    });

    test('a boulder, an air strike, the jets and the transport, the line and the storm each play what they say', () => {
        const voicesOf = (name) => boardSequence(name, EYE, CONFIG, still).cues.map((c) => c.voice);
        expect(voicesOf('rubble')).toEqual(['hurl', 'incoming', 'impact']);
        expect(voicesOf('strike')).toEqual(['radio', 'jet', 'jet', 'bomb', 'bomb', 'bomb', 'bomb', 'bomb']);
        expect(voicesOf('flyover')).toEqual(['jet', 'jet', 'airliner']);
        expect(new Set(voicesOf('line'))).toEqual(new Set(['neighbor', 'howitzer']));
        const [far, near] = boardSequence('storm', EYE, CONFIG, still).cues;
        expect(far.delay).toBeGreaterThan(6);
        expect(near.delay - 8).toBeLessThan(far.delay - 2);
    });

    test('every voice the game plays is on the board: at the gun, on the field at three distances, or in a sequence', () => {
        expect([...AT_GUN, ...ON_FIELD, ...MOVING].sort()).toEqual(Object.keys(S.voices).sort());
        for (const voice of AT_GUN) expect([voice, boardCue(voice, null, EYE, S, still).delay]).toEqual([voice, 0]);
        for (const voice of ON_FIELD) {
            const [near] = distancesOf(voice);
            expect([voice, boardCue(voice, near, EYE, S, still).delay > 0.2]).toEqual([voice, true]);
        }
        // Each moving voice is in a sequence.
        const moved = new Set(['rubble', 'strike', 'flyover', 'bombers'].flatMap((name) => boardSequence(name, EYE, CONFIG, still).cues.map((c) => c.voice)));
        for (const voice of MOVING) expect([voice, moved.has(voice)]).toEqual([voice, true]);
    });
});
