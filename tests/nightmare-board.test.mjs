// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The sound board (www/nightmare/js/board.js, `?board` on a local address):
 * the listen proof.
 *
 * What it plays is plain records, and they are what is held here: that a
 * side is a side of the PLACE, so a sound can be turned toward, that each
 * piece is the piece it is named for (a ring is all eight sides in order,
 * an approach comes closer every step), and that the panel's buttons say and
 * do what they should. That a visitor is never sent this file is
 * tests/nightmare-init, and the board on the page is tests/nightmare-page.
 */
import { installThree } from './helpers/three-stub.mjs';
import { installDom } from './helpers/dom-stub.mjs';

const { NIGHTMARE_CONFIG } = await import('../www/nightmare/js/config.js');
const { walkRules } = await import('../www/nightmare/js/walkground.js');
const B = await import('../www/nightmare/js/board.js');
const K = await import('../www/nightmare/js/sound.js');

const C = walkRules(NIGHTMARE_CONFIG);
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

    test('a side is a side of the place: ahead is the way they first look, and behind is behind them', () => {
        const ahead = B.boardSpot('stepHer', 0, 10);
        expect(ahead[0]).toBeCloseTo(0, 9);
        expect(ahead[2]).toBeCloseTo(-10, 9);
        const behind = B.boardSpot('stepHer', 180, 10);
        expect(behind[2]).toBeCloseTo(10, 9);
        expect(B.boardSpot('stepHer', 90, 10)[0]).toBeCloseTo(10, 9);
        expect(B.boardSpot('stepHer', -90, 10)[0]).toBeCloseTo(-10, 9);
    });

    test('so a sound from behind is behind a view at home, and dead ahead of one turned to face it', () => {
        const at = B.boardSpot('stepHer', 180, 12);
        expect(Math.abs(K.cueOf('stepHer', at, EAR, S).bearing)).toBeCloseTo(Math.PI, 2);
        expect(K.cueOf('stepHer', at, { ...EAR, yaw: Math.PI }, S).bearing).toBeCloseTo(0, 2);
        // On speakers that same turn takes it from the middle, through one
        // side, back to the middle.
        expect(K.cueOf('stepHer', at, { ...EAR, yaw: Math.PI / 2 }, S).pan).toBeCloseTo(S.pan.width, 2);
    });
});

describe('the voices on it', () => {
    test('EVERY VOICE THERE IS CAN BE PLAYED, once, nearest last', async () => {
        const { VOICES } = await import('../www/nightmare/js/walkvoices.js');
        const { OWN_STEP, THEIR_STEPS } = await import('../www/nightmare/js/footfall.js');
        const { WEATHER_VOICES } = await import('../www/nightmare/js/weathervoices.js');
        const { CABIN_VOICES } = await import('../www/nightmare/js/cabinvoices.js');
        expect(B.VOICED.map((row) => row.voice).sort()).toEqual(Object.keys(S.voices).sort());
        for (const { ranges } of B.VOICED) for (let i = 1; i < ranges.length; i++) expect(ranges[i]).toBeLessThan(ranges[i - 1]);
        const rowOf = (voice) => B.VOICED.find((row) => row.voice === voice);
        // The visitor's own steps are at their own feet, but for the one too many.
        for (const voice of Object.keys(OWN_STEP)) if (voice !== 'extra') expect(rowOf(voice).ranges).toEqual([0]);
        expect(Math.min(...rowOf('extra').ranges)).toBeGreaterThan(2);
        // Theirs are on the ground where they stand.
        for (const voice of Object.keys(THEIR_STEPS)) expect([rowOf(voice).height < 0.2, Math.min(...rowOf(voice).ranges) > 1.5]).toEqual([true, true]);
        // What is in the hand or the chest has no side, and her fingers are on
        // the flashlight in that same hand.
        for (const voice of ['nail', 'click', 'fizz', 'heart']) {
            expect(rowOf(voice).ranges).toEqual([0]);
            expect(B.boardSpot(voice, 90, 0)).toBe(null);
        }
        // And what one of them says is said at the height of a face.
        const others = Object.keys({ ...WEATHER_VOICES, ...CABIN_VOICES });
        const said = Object.keys(VOICES).filter((voice) => voice !== 'nail' && !others.includes(voice));
        expect(said.length).toBeGreaterThan(15);
        for (const voice of said) expect(`${voice} ${B.boardSpot(voice, 0, rowOf(voice).ranges[0])[1]}`).toBe(`${voice} 1.5`);
    });

    test('each is made at its own height: a step on the ground, a knock at the chest, breath at a tall head', () => {
        expect(B.boardSpot('stepHer', 0, 5)[1]).toBeLessThan(0.2);
        expect(B.boardSpot('knock', 0, 5)[1]).toBeGreaterThan(1);
        expect(B.boardSpot('breath', 0, 2)[1]).toBeGreaterThan(C.seat.eyeHeight);
        expect(B.heightOf('nothing')).toBe(1);
    });
});

describe('the pieces', () => {
    test('there are two, each with words for its button', () => {
        expect(B.SEQUENCES.map((one) => one.name)).toEqual(['ring', 'approach']);
        for (const one of B.SEQUENCES) {
            expect(one.label.length).toBeGreaterThan(8);
            expect(B.boardSequence(one.name).length).toBeGreaterThan(2);
        }
        expect(B.boardSequence('nothing')).toEqual([]);
    });

    test('the ring is two steps from each of the eight sides in turn, with time to point between', () => {
        const ring = B.boardSequence('ring');
        expect(ring).toHaveLength(16);
        B.SIDES.forEach((side, i) => {
            const pair = ring.slice(i * 2, i * 2 + 2);
            for (const one of pair) {
                expect(one.voice).toBe('stepHer');
                expect(((bearingOf(one.at) - side.degrees) % 360 + 540) % 360 - 180).toBeCloseTo(0, 6);
            }
            // A second step, a little nearer, half a second on.
            expect(pair[1].after - pair[0].after).toBeCloseTo(0.5, 9);
            expect(rangeOf(pair[1].at)).toBeLessThan(rangeOf(pair[0].at));
            if (i > 0) expect(pair[0].after - ring[(i - 1) * 2].after).toBeGreaterThan(1.4);
        });
        // All at one distance, so only the side differs.
        const ranges = ring.filter((_, i) => i % 2 === 0).map((one) => rangeOf(one.at));
        for (const range of ranges) expect(range).toBeCloseTo(ranges[0], 9);
    });

    test('the approach comes from straight behind, nearer with every step, from the edge of the fog to an arm\'s length', () => {
        const steps = B.boardSequence('approach');
        expect(steps.length).toBeGreaterThan(8);
        let last = Infinity;
        steps.forEach((one, i) => {
            expect(Math.abs(bearingOf(one.at))).toBeCloseTo(180, 6);
            const range = rangeOf(one.at);
            expect(range).toBeLessThan(last);
            last = range;
            expect(one.voice).toBe('stepHer');
            if (i > 0) expect(one.after - steps[i - 1].after).toBeCloseTo(0.85, 9);
        });
        expect(rangeOf(steps[0].at)).toBe(14);
        expect(last).toBeGreaterThan(1);
        expect(last).toBeLessThan(2.5);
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
        expect(calls).toEqual([['voice', 'gasp', 180, 12]]);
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
        const distances = B.VOICED.flatMap((row) => row.ranges.filter((range) => range > 0).map((range) => `${range} m`));
        // (The visitor's own steps, her fingers on the flashlight, its switch
        // and its failing, and the heart.)
        const held = B.VOICED.filter((row) => row.ranges.length === 1 && row.ranges[0] === 0).map((row) => row.voice);
        expect(held.sort()).toEqual(['boards', 'click', 'fizz', 'heart', 'mine', 'nail']);
        expect(words.filter((word) => word === 'in the hand')).toHaveLength(held.length);
        for (const distance of distances) expect(words).toContain(distance);
        expect(words.filter((word) => / m$/.test(word))).toHaveLength(distances.length);
        for (const b of buttons()) expect(b.type).toBe('button');
        // Several rows share a distance, so each of those buttons also says
        // whose it is, and no two say the same.
        const named = buttons().filter((b) => / m$/.test(b.textContent)).map((b) => b.getAttribute('aria-label'));
        expect(named).toContain('gasp, 12 m');
        expect(named).toContain('knock, 40 m');
        expect(new Set(named).size).toBe(distances.length);
    });

    test('a piece is asked for by its name', () => {
        press('Steps coming, from behind');
        press('A step from each of eight sides');
        expect(calls).toEqual([['sequence', 'approach'], ['sequence', 'ring']]);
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
