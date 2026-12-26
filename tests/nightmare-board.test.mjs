// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The sound board (www/nightmare/js/board.js, `?board` on a local address):
 * the listen proof.
 *
 * What it plays is plain records, and they are what is held here: that a
 * side is a side of the CAMP, so a sound can be turned toward, that each
 * piece is the piece it is named for (a ring is all eight sides in order,
 * an approach comes closer every step, a stop ends on the tick of the light
 * landing and nothing after), and that the panel's buttons say and do what
 * they should. That a visitor is never sent this file is
 * tests/nightmare-init.
 */
import { installThree } from './helpers/three-stub.mjs';
import { installDom } from './helpers/dom-stub.mjs';

const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const B = await import('../www/nightmare/js/board.js');
const K = await import('../www/nightmare/js/sound.js');

const S = C.sound;
const DEG = Math.PI / 180;
const EAR = { x: 0, y: C.seat.eyeHeight, z: 0, yaw: 0 };
const bearingOf = (at) => Math.atan2(at[0], -at[2]) / DEG;
const rangeOf = (at) => Math.hypot(at[0], at[2]);

describe('the sides', () => {
    test('eight of them, an eighth of a turn apart, all the way round, starting ahead', () => {
        expect(B.SIDES).toHaveLength(8);
        expect(B.SIDES[0]).toEqual({ name: 'ahead', degrees: 0 });
        const turns = B.SIDES.map((side) => ((side.degrees % 360) + 360) % 360);
        expect(turns).toEqual([0, 45, 90, 135, 180, 225, 270, 315]);
        expect(new Set(B.SIDES.map((side) => side.name)).size).toBe(8);
    });

    test('a side is a side of the camp: ahead is the fire\'s side, and behind is the tent\'s', () => {
        const ahead = B.boardSpot('step', 0, 10);
        expect(ahead[0]).toBeCloseTo(0, 9);
        expect(ahead[2]).toBeCloseTo(-10, 9);
        expect(Math.sign(ahead[2])).toBe(Math.sign(C.fire.at.z));
        const behind = B.boardSpot('step', 180, 10);
        expect(behind[2]).toBeCloseTo(10, 9);
        expect(B.boardSpot('step', 90, 10)[0]).toBeCloseTo(10, 9);
        expect(B.boardSpot('step', -90, 10)[0]).toBeCloseTo(-10, 9);
    });

    test('so a sound from behind is behind a view at home, and dead ahead of one turned to face it', () => {
        const at = B.boardSpot('step', 180, 12);
        expect(Math.abs(K.cueOf('step', at, EAR, S).bearing)).toBeCloseTo(Math.PI, 2);
        expect(K.cueOf('step', at, { ...EAR, yaw: Math.PI }, S).bearing).toBeCloseTo(0, 2);
        // On speakers that same turn takes it from the middle, through one
        // side, back to the middle.
        expect(K.cueOf('step', at, { ...EAR, yaw: Math.PI / 2 }, S).pan).toBeCloseTo(S.pan.width, 2);
    });
});

describe('the voices on it', () => {
    test('EVERY VOICE THERE IS CAN BE PLAYED, once, nearest last', () => {
        expect(B.PLACED.map((row) => row.voice).sort()).toEqual(Object.keys(S.voices).sort());
        for (const row of B.PLACED) {
            expect(row.ranges.length === 3 || row.ranges.length === 1).toBe(true);
            for (let i = 1; i < row.ranges.length; i++) expect(row.ranges[i]).toBeLessThan(row.ranges[i - 1]);
        }
        // The false alarms are tried where the night makes them.
        for (const [kind, K] of Object.entries(C.alarms.kinds)) {
            const row = B.PLACED.find((one) => one.voice === kind);
            expect([row.ranges[2], row.ranges[0], row.height]).toEqual([...K.range, K.height]);
        }
    });

    test('AND EVERY ONE OF THE WALK\'S, on a board that asks for them (`?board`, 2026-12-24)', async () => {
        const { VOICES } = await import('../www/nightmare/js/walkvoices.js');
        const { OWN_STEP, OTHER_STEPS, THEIR_STEPS } = await import('../www/nightmare/js/footfall.js');
        const { WEATHER_VOICES } = await import('../www/nightmare/js/weathervoices.js');
        // (The visitor's own step, and the two it could be instead. And the
        // weather, which is over their heads or at their feet.)
        const own = Object.keys({ ...OWN_STEP, ...OTHER_STEPS.voices });
        const sky = Object.keys(WEATHER_VOICES);
        // (And theirs, on the ground where they stand.)
        const feet = Object.keys(THEIR_STEPS);
        expect(B.WALKED.map((row) => row.voice).sort()).toEqual([...Object.keys(VOICES), ...own, ...sky, ...feet].sort());
        for (const row of B.WALKED.filter(({ voice }) => own.includes(voice) && voice !== 'extra')) expect(row.ranges).toEqual([0]);
        for (const row of B.WALKED.filter(({ voice }) => feet.includes(voice))) expect([row.height < 0.2, Math.min(...row.ranges) > 1.5]).toEqual([true, true]);
        // (The one too many is not at their feet.)
        expect(Math.min(...B.WALKED.find(({ voice }) => voice === 'extra').ranges)).toBeGreaterThan(2);
        // (Each at the height of a face, whichever list it is on.)
        // (But her fingers are on the flashlight, in the visitor's own hand.)
        expect(B.WALKED.find(({ voice }) => voice === 'nail').ranges).toEqual([0]);
        for (const row of B.WALKED.filter(({ voice }) => ![...own, ...sky, ...feet, 'nail'].includes(voice))) expect(B.boardSpot(row.voice, 0, row.ranges[0])[1]).toBe(1.5);
    });

    test('what is in the visitor\'s own hand, or chest, has no side', () => {
        for (const voice of ['toss', 'click', 'heart']) {
            expect(B.PLACED.find((row) => row.voice === voice).ranges).toEqual([0]);
            expect(B.boardSpot(voice, 90, 0)).toBe(null);
        }
    });

    test('a step is tried where a step is that voice: the plain one outside the near distance, the heavy one inside', () => {
        const step = B.PLACED.find((row) => row.voice === 'step');
        const near = B.PLACED.find((row) => row.voice === 'stepNear');
        for (const range of step.ranges) expect(range).toBeGreaterThan(S.near);
        for (const range of near.ranges) expect(range).toBeLessThan(S.near);
    });

    test('each is made at its own height: a step on the ground, a knock at the chest, breath at a tall head', () => {
        expect(B.boardSpot('step', 0, 5)[1]).toBeLessThan(0.2);
        expect(B.boardSpot('knock', 0, 5)[1]).toBeGreaterThan(1);
        expect(B.boardSpot('breath', 0, 2)[1]).toBeGreaterThan(C.seat.eyeHeight);
        expect(B.heightOf('nothing')).toBe(1);
    });
});

describe('the pieces', () => {
    test('A KNOCK THAT DRAWS THE FIRE DOWN: the knock first and alone, and then one step from each', () => {
        const D = C.watch.caller.draw;
        const drawn = B.boardSequence('drawn', S);
        expect(drawn[0]).toMatchObject({ after: 0, voice: 'knock', draws: true });
        expect(drawn.filter((one) => one.draws)).toHaveLength(1);
        const steps = drawn.filter((one) => one.voice === 'step');
        expect(steps).toHaveLength(4);
        for (const one of steps) {
            expect(one.after).toBeGreaterThan(D.fall);
            expect(one.after).toBeLessThan(D.fall + D.hold + D.rise);
        }
    });

    test('WHICH ONE IS THEM: each of the false alarms, well apart, and then steps that come on', () => {
        const tell = B.boardSequence('tell', S);
        expect(tell.slice(0, 3).map((one) => one.voice).sort()).toEqual(Object.keys(C.alarms.kinds).sort());
        for (let i = 1; i < 4; i++) expect(tell[i].after - tell[i - 1].after).toBeGreaterThan(2.5);
        const steps = tell.slice(3);
        expect(steps.every((one) => one.voice === 'step')).toBe(true);
        const ranges = steps.map((one) => Math.hypot(one.at[0], one.at[2]));
        for (let i = 1; i < ranges.length; i++) expect(ranges[i]).toBeLessThan(ranges[i - 1]);
    });

    test('ONE FOUND CLOSE, AND THE TALLEST ONE COMING (2026-12-19): each new sound where a night makes it', () => {
        // Steps that come on inside the distance one is bent over the camp
        // at, and then the flashlight finds it: the rattle, from where the
        // last step was.
        const found = B.boardSequence('found', S);
        const steps = found.slice(0, -1);
        const last = found[found.length - 1];
        expect(steps.length).toBeGreaterThanOrEqual(3);
        for (const one of steps) {
            expect(['step', 'stepNear']).toContain(one.voice);
            expect(rangeOf(one.at)).toBeLessThan(S.close);
        }
        for (let i = 1; i < steps.length; i++) expect(rangeOf(steps[i].at)).toBeCloseTo(rangeOf(steps[i - 1].at) - C.watch.step, 9);
        expect(last.voice).toBe('rattle');
        expect(rangeOf(last.at)).toBeCloseTo(rangeOf(steps[steps.length - 1].at), 9);
        expect(bearingOf(last.at)).toBeCloseTo(bearingOf(steps[0].at), 6);
        expect(last.after).toBeGreaterThan(steps[steps.length - 1].after + 0.3);
        // Its buttons are where it is ever made, and breath's where breath is.
        for (const range of B.PLACED.find((row) => row.voice === 'rattle').ranges) expect(range).toBeLessThan(S.close);
        for (const range of B.PLACED.find((row) => row.voice === 'breath').ranges) expect(range).toBeLessThanOrEqual(C.watch.breath.within);

        // The tallest one: slow heavy steps in from the dark, slower than
        // any tall one walks, and then its breath from inside five meters.
        const tallest = B.boardSequence('tallest', S);
        const treads = tallest.filter((one) => one.voice === 'tread');
        expect(treads.length).toBeGreaterThanOrEqual(5);
        for (let i = 1; i < treads.length; i++) {
            expect(rangeOf(treads[i].at)).toBeLessThan(rangeOf(treads[i - 1].at));
            expect(treads[i].after - treads[i - 1].after).toBeGreaterThan(1);
        }
        const breath = tallest[tallest.length - 1];
        expect(breath.voice).toBe('breath');
        expect(rangeOf(breath.at)).toBeLessThan(C.watch.breath.within);
        expect(bearingOf(breath.at)).toBeCloseTo(bearingOf(treads[0].at), 6);
    });

    test('there are eight, each with words for its button', () => {
        expect(B.SEQUENCES.map((one) => one.name)).toEqual(['ring', 'approach', 'stop', 'knocks', 'drawn', 'tell', 'found', 'tallest']);
        for (const one of B.SEQUENCES) {
            expect(one.label.length).toBeGreaterThan(8);
            expect(B.boardSequence(one.name, S).length).toBeGreaterThan(2);
            expect(B.sequenceLength(one.name, S)).toBeGreaterThan(1.5);
        }
        expect(B.boardSequence('nothing', S)).toEqual([]);
    });

    test('the ring is two steps from each of the eight sides in turn, with time to point between', () => {
        const ring = B.boardSequence('ring', S);
        expect(ring).toHaveLength(16);
        B.SIDES.forEach((side, i) => {
            const pair = ring.slice(i * 2, i * 2 + 2);
            for (const one of pair) {
                expect(one.voice).toBe('step');
                expect(((bearingOf(one.at) - side.degrees) % 360 + 540) % 360 - 180).toBeCloseTo(0, 6);
            }
            // A second step, a little nearer, half a second on.
            expect(pair[1].after - pair[0].after).toBeCloseTo(0.5, 9);
            expect(rangeOf(pair[1].at)).toBeLessThan(rangeOf(pair[0].at));
            if (i > 0) expect(pair[0].after - ring[(i - 1) * 2].after).toBeGreaterThan(1.4);
        });
        // All at one distance from the seat, so only the side differs.
        const ranges = ring.filter((_, i) => i % 2 === 0).map((one) => rangeOf(one.at));
        for (const range of ranges) expect(range).toBeCloseTo(ranges[0], 9);
    });

    test('the approach comes from straight behind, nearer with every step, and ends as the heavy step', () => {
        const steps = B.boardSequence('approach', S);
        expect(steps.length).toBeGreaterThan(8);
        let last = Infinity;
        steps.forEach((one, i) => {
            expect(Math.abs(bearingOf(one.at))).toBeCloseTo(180, 6);
            const range = rangeOf(one.at);
            expect(range).toBeLessThan(last);
            last = range;
            expect(one.voice).toBe(range < S.near ? 'stepNear' : 'step');
            if (i > 0) expect(one.after - steps[i - 1].after).toBeCloseTo(0.85, 9);
        });
        expect(rangeOf(steps[0].at)).toBe(25);
        expect(last).toBeLessThan(S.near);
        expect(last).toBeGreaterThan(C.figure.reach);
        expect(steps[steps.length - 1].voice).toBe('stepNear');
    });

    test('the stop is steps coming, then the tick of the light landing where the last one was, and nothing after', () => {
        const piece = B.boardSequence('stop', S);
        const steps = piece.filter((one) => one.voice === 'step');
        const ticks = piece.filter((one) => one.voice === 'tick');
        expect(steps.length).toBeGreaterThanOrEqual(5);
        expect(ticks).toHaveLength(1);
        expect(piece[piece.length - 1]).toBe(ticks[0]);
        for (let i = 1; i < steps.length; i++) expect(rangeOf(steps[i].at)).toBeLessThan(rangeOf(steps[i - 1].at));
        const lastStep = steps[steps.length - 1];
        expect(ticks[0].after).toBeGreaterThan(lastStep.after);
        expect(rangeOf(ticks[0].at)).toBeCloseTo(rangeOf(lastStep.at), 9);
        expect(bearingOf(ticks[0].at)).toBeCloseTo(bearingOf(lastStep.at), 6);
        // Behind and to the left.
        expect(bearingOf(lastStep.at)).toBeCloseTo(-135, 6);
    });

    test('the knocks are one far off and two answers, each from another side and the last one near', () => {
        const knocks = B.boardSequence('knocks', S);
        expect(knocks.map((one) => one.voice)).toEqual(['knock', 'knock', 'knock']);
        expect(new Set(knocks.map((one) => Math.round(bearingOf(one.at)))).size).toBe(3);
        expect(rangeOf(knocks[0].at)).toBeGreaterThan(rangeOf(knocks[1].at));
        expect(rangeOf(knocks[2].at)).toBeLessThan(10);
        // Each is over before the next begins.
        for (let i = 1; i < knocks.length; i++) {
            expect(knocks[i].after - knocks[i - 1].after).toBeGreaterThan(K.voiceLength(S.voices.knock) + 1);
        }
    });

    test('the fire has three states on the board: full, low and out', () => {
        expect(B.FIRES.map((fire) => fire.fuel)).toEqual([1, 0.2, 0]);
    });
});

describe('the panel', () => {
    let dom;
    let calls;
    let panel;

    /** Every button in the panel, in order. */
    const buttons = () => {
        const out = [];
        const walk = (node) => {
            for (const child of node.children || []) {
                if (child.tagName === 'BUTTON') out.push(child);
                walk(child);
            }
        };
        walk(panel);
        return out;
    };
    const press = (words) => {
        const found = buttons().find((b) => b.textContent === words);
        expect(`a button says "${words}": ${Boolean(found)}`).toBe(`a button says "${words}": true`);
        found.click();
        return found;
    };

    beforeEach(() => {
        installThree();
        dom = installDom();
        calls = [];
        panel = B.installBoard({
            doc: dom.documentStub,
            mode: 'none',
            onMode: (mode) => calls.push(['mode', mode]),
            onVoice: (voice, degrees, range) => calls.push(['voice', voice, degrees, range]),
            onSequence: (name) => calls.push(['sequence', name]),
            onBed: (bed) => calls.push(['bed', bed])
        });
    });
    afterEach(() => {
        dom.uninstall();
    });

    test('it is one named region on the page, saying how to use it', () => {
        expect(dom.documentStub.body.children).toContain(panel);
        expect(panel.id).toBe('qa-board');
        expect(panel.getAttribute('role')).toBe('region');
        expect(panel.getAttribute('aria-label')).toBe('Sound board');
        expect(panel.children[0].textContent).toMatch(/Choose how to listen/);
        expect(panel.children[0].textContent).toMatch(/arrow keys turn the view/);
    });

    test('how to listen is chosen with one of three buttons, and the chosen one says so', () => {
        const off = buttons().find((b) => b.textContent === 'Off');
        expect(off.getAttribute('aria-pressed')).toBe('true');
        const headphones = press('Headphones');
        expect(calls).toEqual([['mode', 'headphones']]);
        expect(headphones.getAttribute('aria-pressed')).toBe('true');
        expect(off.getAttribute('aria-pressed')).toBe('false');
        press('Speakers');
        press('Off');
        expect(calls.map((call) => call[1])).toEqual(['headphones', 'speakers', 'none']);
        expect(off.getAttribute('aria-pressed')).toBe('true');
        expect(headphones.getAttribute('aria-pressed')).toBe('false');
    });

    test('it opens showing the way of listening the page already has', () => {
        dom.uninstall();
        installThree();
        dom = installDom();
        panel = B.installBoard({ doc: dom.documentStub, mode: 'speakers', onMode() {}, onVoice() {}, onSequence() {}, onBed() {} });
        expect(buttons().find((b) => b.textContent === 'Speakers').getAttribute('aria-pressed')).toBe('true');
        expect(buttons().find((b) => b.textContent === 'Off').getAttribute('aria-pressed')).toBe('false');
    });

    test('a voice is played from the side that is chosen, which is behind to begin with', () => {
        press('12 m');
        expect(calls).toEqual([['voice', 'step', 180, 12]]);
        const left = press('left');
        expect(left.getAttribute('aria-pressed')).toBe('true');
        expect(buttons().find((b) => b.textContent === 'behind').getAttribute('aria-pressed')).toBe('false');
        // Choosing a side plays nothing by itself.
        expect(calls).toHaveLength(1);
        press('40 m');
        expect(calls[1]).toEqual(['voice', 'knock', -90, 40]);
    });

    test('there is a button for every voice at every distance, and for every side and piece', () => {
        const words = buttons().map((b) => b.textContent);
        for (const side of B.SIDES) expect(words).toContain(side.name);
        for (const one of B.SEQUENCES) expect(words).toContain(one.label);
        const distances = B.PLACED.flatMap((row) => row.ranges.filter((range) => range > 0).map((range) => `${range} m`));
        // (A stick thrown, the switch, the heart, and, 2026-12-20, the
        // flashlight failing and one of them in the visitor's face.)
        expect(words.filter((word) => word === 'in the hand')).toHaveLength(5);
        expect(B.PLACED.filter((row) => row.ranges.length === 1 && row.ranges[0] === 0).map((row) => row.voice)).toEqual(['toss', 'click', 'heart', 'fizz', 'shriek']);
        for (const distance of distances) expect(words).toContain(distance);
        expect(words.filter((word) => / m$/.test(word))).toHaveLength(distances.length);
        for (const b of buttons()) expect(b.type).toBe('button');
        // Several rows share a distance, so each of those buttons also says
        // whose it is, and no two say the same.
        const named = buttons().filter((b) => / m$/.test(b.textContent)).map((b) => b.getAttribute('aria-label'));
        expect(named).toContain('step, 12 m');
        expect(named).toContain('knock, 40 m');
        expect(new Set(named).size).toBe(distances.length);
    });

    test('a piece is asked for by its name', () => {
        press('Steps, then the light lands');
        press('A step from each of eight sides');
        expect(calls).toEqual([['sequence', 'stop'], ['sequence', 'ring']]);
    });

    test('the bed\'s buttons hand over its whole state each time', () => {
        press('Fire low');
        expect(calls[0]).toEqual(['bed', { off: false, fuel: 0.2, wind: 0, rain: 0 }]);
        const wind = press('Wind up');
        expect(calls[1]).toEqual(['bed', { off: false, fuel: 0.2, wind: 1, rain: 0 }]);
        expect(wind.textContent).toBe('Wind down');
        const off = press('Bed off');
        expect(calls[2]).toEqual(['bed', { off: true, fuel: 0.2, wind: 1, rain: 0 }]);
        expect(off.textContent).toBe('Bed on');
        press('Bed on');
        press('Wind down');
        press('Fire out');
        expect(calls[5]).toEqual(['bed', { off: false, fuel: 0, wind: 0, rain: 0 }]);
        const rain = press('Rain on');
        expect(calls[6]).toEqual(['bed', { off: false, fuel: 0, wind: 0, rain: 1 }]);
        expect(rain.textContent).toBe('Rain off');
        expect(buttons().find((b) => b.textContent === 'Fire out').getAttribute('aria-pressed')).toBe('true');
        expect(buttons().find((b) => b.textContent === 'Fire full').getAttribute('aria-pressed')).toBe('false');
    });
});

// 2026-12-23: the score, played by hand, to be judged alone.
describe('THE SCORE ON THE BOARD (`DREADS`, `onScore`, 2026-12-23)', () => {
    let dom;
    let calls;
    let panel;
    const buttons = () => {
        const out = [];
        const walk = (node) => {
            for (const child of node.children || []) {
                if (child.tagName === 'BUTTON') out.push(child);
                walk(child);
            }
        };
        walk(panel);
        return out;
    };
    const press = (words) => {
        const found = buttons().find((b) => b.textContent === words);
        expect(`a button says "${words}": ${Boolean(found)}`).toBe(`a button says "${words}": true`);
        found.click();
        return found;
    };
    beforeEach(() => {
        installThree();
        dom = installDom();
        calls = [];
        panel = B.installBoard({
            doc: dom.documentStub, mode: 'none', onMode: () => {}, onVoice: () => {}, onSequence: () => {}, onBed: () => {},
            onScore: (score) => calls.push(score)
        });
    });
    afterEach(() => {
        dom.uninstall();
    });

    test('what can be asked for: off, nothing near, and one of them coming from far to on a visitor, each more to dread than the last', () => {
        expect(B.DREADS[0]).toMatchObject({ name: 'off', off: true });
        expect(B.DREADS[1]).toMatchObject({ dread: 0 });
        expect(B.DREADS[B.DREADS.length - 1].dread).toBe(1);
        const rest = B.DREADS.slice(1);
        for (let i = 1; i < rest.length; i++) expect(rest[i].dread).toBeGreaterThan(rest[i - 1].dread);
        for (const one of rest) expect(Boolean(one.off)).toBe(false);
        expect(new Set(B.DREADS.map((one) => one.name)).size).toBe(B.DREADS.length);
        // What a light on it leaves is one of the steps down, near enough
        // to be pressed for: close, then what is heard as it is found.
        const found = 0.75 * C.sound.score.dread.held;
        expect(Math.min(...rest.map((one) => Math.abs(one.dread - found)))).toBeLessThan(0.06);
    });

    test('IT IS OFF AS THE BOARD OPENS, each press says all of it, and how late it is can be turned over and back', () => {
        const off = buttons().find((b) => b.textContent === 'off');
        expect(off.getAttribute('aria-pressed')).toBe('true');
        expect(calls).toEqual([]);
        const close = press('close');
        expect(calls.pop()).toEqual({ off: false, dread: 0.75, depth: 0 });
        expect(close.getAttribute('aria-pressed')).toBe('true');
        expect(off.getAttribute('aria-pressed')).toBe('false');
        const late = press('Late in the night');
        expect(calls.pop()).toEqual({ off: false, dread: 0.75, depth: 1 });
        expect(late.textContent).toBe('Early in the night');
        press('nothing near');
        expect(calls.pop()).toEqual({ off: false, dread: 0, depth: 1 });
        press('Early in the night');
        expect(calls.pop()).toEqual({ off: false, dread: 0, depth: 0 });
        press('on you');
        expect(calls.pop()).toEqual({ off: false, dread: 1, depth: 0 });
        press('off');
        expect(calls.pop()).toEqual({ off: true, dread: 0, depth: 0 });
    });

    test('a board made by a page that has no score to play is still a board', () => {
        panel = B.installBoard({ doc: dom.documentStub, mode: 'none', onMode: () => {}, onVoice: () => {}, onSequence: () => {}, onBed: () => {} });
        expect(() => press('close')).not.toThrow();
        expect(calls).toEqual([]);
    });
});
