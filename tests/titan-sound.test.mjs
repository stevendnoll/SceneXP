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
 * quieter than the gun; and every event that sounds is also drawn.
 *
 * How the cues are PLAYED (the graph, the filters, the loudness of a noise
 * layer, the gun's energy above two kilohertz) is tests/titan-audio's.
 */
import { readFile } from 'node:fs/promises';

const {
    SOUNDING, earOf, muffleOf, levelOf, createHearing, resetHearing, cueOf, hear, bedOf, noiseShare, layerEnd, voiceLength
} = await import('../www/titan/js/sound.js');
const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const { boardSequence, boardCue, AT_GUN, ON_FIELD } = await import('../www/titan/js/board.js');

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

    test('the gun, the reload and the reticle\'s mark are heard at once, at the seat', () => {
        const events = [
            { type: 'fired', weapon: 'mg' },
            { type: 'reload-start' },
            { type: 'hit', weak: true, point: spot(300), weapon: 'mg' }
        ];
        const cues = hear(createHearing(), events, EYE, S, { rng: still });
        const at = (voice) => cues.find((c) => c.voice === voice);
        for (const voice of ['gun', 'reload', 'mark']) {
            expect([voice, at(voice).delay, at(voice).pan, at(voice).muffle]).toEqual([voice, 0, 0, null]);
        }
        // While the stone it struck is out on the field, and late.
        expect(at('stone').delay).toBeGreaterThan(0.8);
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

    test('each pickup weapon has its own shot', () => {
        const cue = (weapon) => hear(createHearing(), [{ type: 'fired', weapon }], EYE, S, { rng: still })[0].voice;
        expect(['mg', 'flak', 'rockets', 'lance'].map(cue)).toEqual(['gun', 'flak', 'rocket', 'lance']);
    });
});

describe('A HELD SEAM IS A RATTLE AND A STEADY PING, NOT A WALL', () => {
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

    test('the reticle\'s ping comes at most about eight times a second, and at least six', () => {
        const pings = hold(5).filter((c) => c.voice === 'mark').length / 5;
        expect(pings).toBeLessThanOrEqual(1 / S.voices.mark.gap + 0.2);
        expect(pings).toBeGreaterThanOrEqual(6);
    });

    test('the stone\'s chips are kept apart too, and one voice\'s gap never silences another', () => {
        const cues = hold(2);
        const chips = cues.filter((c) => c.voice === 'stone').length / 2;
        expect(chips).toBeLessThanOrEqual(1 / S.voices.stone.gap + 0.5);
        expect(chips).toBeGreaterThan(cues.filter((c) => c.voice === 'mark').length / 2);
    });

    test('a spent round on a falling titan chips the stone but rings no mark, and a new run forgets every gap', () => {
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
    test('a rocket\'s blast is the blast and not a chip on stone as well, and a flak shell bursts in the air', () => {
        const rocket = hear(createHearing(), [
            { type: 'burst', weapon: 'rockets', point: spot(300), radius: 25 },
            { type: 'hit', weapon: 'rockets', weak: false, point: spot(300) }
        ], EYE, S, { rng: still }).map((c) => c.voice);
        expect(rocket).toEqual(['blast']);
        const flak = hear(createHearing(), [
            { type: 'burst', weapon: 'flak', point: spot(300), radius: 7 },
            { type: 'hit', weapon: 'flak', weak: true, point: spot(300) }
        ], EYE, S, { rng: still }).map((c) => c.voice);
        expect(flak).toEqual(['airburst', 'mark']);
    });

    test('the lance chips every titan its line passes through', () => {
        const cues = hear(createHearing(), [
            { type: 'hit', weapon: 'lance', point: spot(200, -5), id: 1 },
            { type: 'hit', weapon: 'lance', point: spot(420, 3), id: 2 }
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

describe('THE BED IS ALWAYS QUIETER THAN THE VISITOR (PRD 7.3)', () => {
    const B = S.bed;
    /** The RMS of a list of layers all at their height at once. */
    const rms = (gains) => Math.sqrt(gains.reduce((sum, g) => sum + g * g, 0));
    /** The bed at its loudest: the storm's wind, both gusts at their top, and the rumble. */
    const bedTop = (duck) => {
        const levels = bedOf({ weather: 1, firing: duck }, B);
        const gusts = 1 + B.wind.gusts.reduce((sum, g) => sum + g.depth, 0);
        const wind = B.wind.bands.map((band) => levels.wind * band.gain * gusts);
        return rms([...wind, levels.rumble]) * levels.duck;
    };
    const gun = rms(S.voices.gun.layers.map((l) => l.gain));
    const dB = (a, b) => 20 * Math.log10(a / b);

    test('the storm blows harder than the calm, and the rumble is always there', () => {
        expect(bedOf({ weather: 1 }, B).wind).toBeGreaterThan(bedOf({ weather: 0 }, B).wind * 1.5);
        expect(bedOf({ weather: 0.5 }, B).wind).toBeGreaterThan(bedOf({ weather: 0 }, B).wind);
        expect(bedOf({ weather: 0 }, B).rumble).toBeGreaterThan(0);
        // And the weather is held to its arc.
        expect(bedOf({ weather: 7 }, B)).toEqual(bedOf({ weather: 1 }, B));
    });

    test('at its loudest the bed is more than 9 decibels under one round of the gun', () => {
        expect(dB(gun, bedTop(false))).toBeGreaterThan(9);
    });

    test('and while the visitor fires it steps back by at least another 5', () => {
        expect(bedOf({ firing: true }, B).duck).toBeLessThan(1);
        expect(bedOf({ firing: false }, B).duck).toBe(1);
        expect(dB(gun, bedTop(true)) - dB(gun, bedTop(false))).toBeGreaterThan(5);
    });

    test('the wind is a wind and not a hiss: none of its bands is centered above two kilohertz', () => {
        for (const band of B.wind.bands) expect(band.hz).toBeLessThan(2000);
    });
});

describe('THE RECIPES', () => {
    const voices = Object.entries(S.voices);

    test('every voice the hearing can name is in the config, and every one in the config is reachable', () => {
        const named = new Set();
        const events = [
            ...['mg', 'flak', 'rockets', 'lance'].map((weapon) => ({ type: 'fired', weapon })),
            { type: 'hit', weak: true, point: spot(200), weapon: 'mg' },
            { type: 'ground', point: spot(200), weapon: 'mg' },
            { type: 'burst', weapon: 'rockets', point: spot(200) },
            { type: 'burst', weapon: 'flak', point: spot(200) },
            footfall(300),
            { type: 'reload-start' },
            { type: 'reload-end' }
        ];
        for (const event of events) {
            for (const cue of hear(createHearing(), [event], EYE, S, { rng: still })) named.add(cue.voice);
        }
        expect([...named].sort()).toEqual(Object.keys(S.voices).sort());
        // And every event kind that sounds made at least one of them.
        const kinds = new Set(events.filter((e) => hear(createHearing(), [e], EYE, S).length).map((e) => e.type));
        expect([...kinds].sort()).toEqual([...SOUNDING].sort());
    });

    test('EVERY FILTER\'S Q IS CHOSEN: a browser\'s default rings', () => {
        for (const [name, voice] of voices) {
            for (const layer of voice.layers) {
                if (layer.tone) continue;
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
            for (const layer of voice.layers) if (layer.noise === 'lowpass' || layer.noise === 'highpass') lowpasses.push(layer.q);
        }
        expect(lowpasses.length).toBeGreaterThan(5);
        for (const q of lowpasses) expect(q).toBeLessThanOrEqual(-3);
    });

    test('every layer rises, falls, is heard and ends, and a voice is over in a few seconds at most', () => {
        for (const [name, voice] of voices) {
            expect([name, voice.layers.length > 0, ['gun', 'world', 'hud'].includes(voice.bus)]).toEqual([name, true, true]);
            for (const layer of voice.layers) {
                expect([name, layer.attack > 0, layer.decay > 0, layer.gain > 0, layer.gain <= 1, layer.hz > 0])
                    .toEqual([name, true, true, true, true, true]);
                if (layer.to !== undefined) expect([name, layer.to > 0, layer.glide > 0]).toEqual([name, true, true]);
                expect(layerEnd(layer)).toBeGreaterThan(layer.attack);
            }
            expect([name, voiceLength(voice) < 6]).toEqual([name, true]);
        }
    });

    test('A PHONE HEARS EVERY DEEP VOICE: each with energy under 200 hertz also has a layer above 400', () => {
        for (const [name, voice] of voices) {
            const deep = voice.layers.some((l) => (l.tone && l.hz < 200) || l.noise === 'lowpass');
            if (!deep) continue;
            const reaches = voice.layers.some((l) => !l.tone && l.noise === 'bandpass' && l.hz >= 400);
            expect([name, reaches]).toEqual([name, true]);
        }
    });

    test('the visitor\'s own shots and a titan\'s footfall are never dropped for room', () => {
        for (const name of ['gun', 'flak', 'rocket', 'lance', 'footfall', 'blast']) expect([name, S.voices[name].keep]).toEqual([name, true]);
        expect(S.voices.gun.gap).toBe(0);
        expect(S.mobileCap).toBeLessThan(S.cap);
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
    test('every event kind that makes a sound is also handed to whatever draws it', async () => {
        const main = await readFile(new URL('../www/titan/js/main.js', import.meta.url), 'utf8');
        const start = main.indexOf('function handle(events');
        const body = main.slice(start, main.indexOf('\n}\n', start));
        const drawn = new Set([...body.matchAll(/case '([a-z-]+)':/g)].map((m) => m[1]));
        // The reload is drawn from the gun's state, not from its events:
        // the gun dips and comes back (gunview.js reloadPose), and the HUD
        // counts it down. Named here so nothing else can slip in this way.
        const FROM_STATE = new Set(['reload-start', 'reload-end']);
        expect(main).toMatch(/reload: gun\.reloading > 0/);
        for (const kind of SOUNDING) {
            expect([kind, drawn.has(kind) || FROM_STATE.has(kind)]).toEqual([kind, true]);
        }
        // And the hearing is handed exactly those events, in the same place.
        expect(body).toMatch(/hear\(hearing, events,/);
    });
});

describe('THE SOUND BOARD\'S SEQUENCES (board.js, a QA host only)', () => {
    test('holding the trigger is the gun at its own rate for four seconds, with the bed held back as long', () => {
        const { cues, firing } = boardSequence('burst', EYE, S, still);
        const shots = cues.filter((c) => c.voice === 'gun').map((c) => c.delay);
        expect(shots).toHaveLength(40);
        for (let i = 1; i < shots.length; i++) expect(shots[i] - shots[i - 1]).toBeCloseTo(1 / CONFIG.gun.roundsPerSecond, 9);
        expect(firing).toBe(4);
        // The chips come back off the titan late, by its distance.
        expect(cues.filter((c) => c.voice === 'stone').every((c) => c.delay > 1.4)).toBe(true);
    });

    test('a Walker walking in comes nearer with every step: each footfall louder, brighter and sooner after it lands', () => {
        const { cues } = boardSequence('walk', EYE, S, still);
        expect(cues).toHaveLength(10);
        for (let i = 1; i < cues.length; i++) {
            expect(cues[i].distance).toBeLessThan(cues[i - 1].distance);
            expect(cues[i].gain).toBeGreaterThanOrEqual(cues[i - 1].gain);
            expect(cues[i].muffle).toBeGreaterThan(cues[i - 1].muffle);
            expect(cues[i].delay - i * 2).toBeLessThan(cues[i - 1].delay - (i - 1) * 2);
        }
    });

    test('near and far together are heard about a second and a half apart, on opposite sides', () => {
        const [near, far] = boardSequence('race', EYE, S, still).cues;
        expect(far.delay - near.delay).toBeGreaterThan(1.4);
        expect(Math.sign(near.pan)).toBe(-1);
        expect(Math.sign(far.pan)).toBe(1);
    });

    test('the sweep crosses from left to right, and the Apex follows the Walker deeper', () => {
        const pans = boardSequence('sweep', EYE, S, still).cues.map((c) => c.pan);
        for (let i = 1; i < pans.length; i++) expect(pans[i]).toBeGreaterThan(pans[i - 1]);
        const [walker, apex] = boardSequence('apex', EYE, S, still).cues;
        expect(apex.rate).toBeLessThan(walker.rate);
        expect(boardSequence('nonsense', EYE, S, still).cues).toEqual([]);
    });

    test('every voice on the board is one the game plays, at the gun or out on the field', () => {
        expect([...AT_GUN, ...ON_FIELD].sort()).toEqual(Object.keys(S.voices).sort());
        for (const voice of AT_GUN) expect([voice, boardCue(voice, null, EYE, S, still).delay]).toEqual([voice, 0]);
        for (const voice of ON_FIELD) expect([voice, boardCue(voice, 300, EYE, S, still).delay > 0.8]).toEqual([voice, true]);
    });
});
