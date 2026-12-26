// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * board.js - the sound board (`?board` on a local address, TASKS N2). THE
 * LISTEN PROOF: every voice on its own, from any side and at three
 * distances, and a few short pieces to judge with eyes shut.
 *
 * NEVER FETCHED BY A VISITOR. main.js loads this with import(), and only on
 * a local address that asks for it, so the build leaves it out of the
 * page's preload list and nobody downloads it by visiting.
 *
 * A SIDE IS A SIDE OF THE CAMP, NOT OF THE VIEW. "Behind" is behind the
 * seat as it faces the fire. So with the view free (look.js), a sound
 * played from behind can be turned toward, and with headphones it should
 * come round to the front as the view does. That is the thing being proved.
 *
 * What is played is decided here as plain records (`boardSpot`,
 * `boardSequence`), which are tested, and turned into cues by main.js at
 * the moment each is due, so on speakers each is panned for where the view
 * points when it sounds and not for where it pointed when the piece began.
 */

import { pointAt } from './woods.min.js';

const DEG = Math.PI / 180;

/** The eight sides, as bearings from home in degrees, to the right. */
export const SIDES = Object.freeze([
    { name: 'ahead', degrees: 0 },
    { name: 'ahead right', degrees: 45 },
    { name: 'right', degrees: 90 },
    { name: 'behind right', degrees: 135 },
    { name: 'behind', degrees: 180 },
    { name: 'behind left', degrees: -135 },
    { name: 'left', degrees: -90 },
    { name: 'ahead left', degrees: -45 }
]);

/** EVERY VOICE THERE IS (TASKS N7), each with the distances it is tried at,
 *  in meters, and the height it is made at. One whose only distance is 0 is
 *  in the visitor's own hand or chest, and has no side. */
export const PLACED = Object.freeze([
    { voice: 'step', ranges: [25, 12, 5], height: 0.05 },
    { voice: 'stepNear', ranges: [3.5, 2.5, 1.5], height: 0.05 },
    { voice: 'snap', ranges: [25, 12, 5], height: 0.1 },
    { voice: 'stepAway', ranges: [25, 12, 5], height: 0.05 },
    { voice: 'patter', ranges: [25, 12, 5], height: 0.05 },
    { voice: 'tread', ranges: [25, 12, 5], height: 0.05 },
    { voice: 'knock', ranges: [40, 20, 8], height: 1.4 },
    { voice: 'creak', ranges: [25, 12, 5], height: 1.7 },
    { voice: 'tick', ranges: [25, 12, 5], height: 1.6 },
    // One found close is only ever inside nine meters (`sound.close`), and
    // breath only inside the line for close (`watch.breath`).
    { voice: 'rattle', ranges: [8.5, 6, 3], height: 1.6 },
    { voice: 'breath', ranges: [4.5, 3, 1.5], height: 1.7 },
    { voice: 'thunder', ranges: [75, 45, 30], height: 20 },
    { voice: 'flare', ranges: [25, 5, 1], height: 1.1 },
    { voice: 'owl', ranges: [40, 33, 26], height: 8 },
    { voice: 'branch', ranges: [30, 22, 14], height: 2 },
    { voice: 'animal', ranges: [16, 13, 10], height: 0.1 },
    { voice: 'land', ranges: [11, 8, 4], height: 0.2 },
    { voice: 'hiss', ranges: [11, 8, 4], height: 0.2 },
    { voice: 'log', ranges: [1.8], height: 0.35 },
    { voice: 'pop', ranges: [1.8], height: 0.35 },
    { voice: 'rap', ranges: [1.3], height: 1.5 },
    { voice: 'toss', ranges: [0], height: 1 },
    { voice: 'click', ranges: [0], height: 1 },
    { voice: 'heart', ranges: [0], height: 1 },
    // THE FRIGHT (2026-12-20). One running, three quick knocks, one going
    // to pieces in the firelight and the tent being shaken, each where a
    // night makes it. THREE OF THESE ARE LOUD ON PURPOSE (config
    // `sound.shock`): one found close, the knock that ends a silence, and
    // one of them in the visitor's face, which is heard at the seat.
    { voice: 'run', ranges: [10, 6, 3], height: 0.05 },
    { voice: 'raps', ranges: [11, 9, 6], height: 1.4 },
    { voice: 'split', ranges: [6, 4, 2.5], height: 1.6 },
    // One of them going up in the night (2026-12-20, evening): from as
    // far off as the flashlight burns one, to where a burn usually ends.
    { voice: 'scream', ranges: [10, 6, 3], height: 1.6 },
    { voice: 'rustle', ranges: [6, 4.7, 3.5], height: 0.8 },
    { voice: 'sting', ranges: [4.5, 3, 1.5], height: 1.6 },
    { voice: 'slam', ranges: [0.9], height: 0.5 },
    { voice: 'fizz', ranges: [0], height: 1 },
    { voice: 'shriek', ranges: [0], height: 1 }
]);

/** The walk's own (walkvoices.js, 2026-12-24), on the board at
 *  `?board`: each where a light finds one of them, the loud ones last. */
export const WALKED = Object.freeze([
    ...['gasp', 'moan', 'sob', 'whisper', 'giggle', 'hum', 'slurp', 'croak', 'rasp', 'sniff', 'throat', 'teeth'].map((voice) => ({ voice, ranges: [12, 7, 4], height: 1.5 })),
    ...['wail', 'howl', 'drawn', 'broken', 'cackle', 'squeal', 'mimic', 'bellow', 'retch'].map((voice) => ({ voice, ranges: [4.5, 3, 1.5], height: 1.5 })),
    // And the visitor's own step (footfall.js), a different one each press:
    // the one the walk has, and the two it could have.
    { voice: 'mine', ranges: [0], height: 0 },
    { voice: 'extra', ranges: [3.3, 2.6], height: 0.1 },
    { voice: 'nail', ranges: [0], height: 1 },
    { voice: 'mineLeaves', ranges: [0], height: 0 },
    { voice: 'mineSoft', ranges: [0], height: 0 },
    // And theirs, each its own.
    ...['stepHer', 'stepSmile', 'stepBlind', 'stepRun'].map((voice) => ({ voice, ranges: [9, 4.5, 2.2], height: 0.1 })),
    // And the weather (weathervoices.js).
    { voice: 'skitter', ranges: [4, 2.6], height: 0.05 },
    { voice: 'clap', ranges: [24], height: 20 },
    { voice: 'drip', ranges: [4, 1.5], height: 0.1 }
]);

/** The pieces to listen to. */
export const SEQUENCES = Object.freeze([
    { name: 'ring', label: 'A step from each of eight sides' },
    { name: 'approach', label: 'Steps coming, from behind' },
    { name: 'stop', label: 'Steps, then the light lands' },
    { name: 'knocks', label: 'A knock, and two answers' },
    { name: 'drawn', label: 'A knock that draws the fire down' },
    { name: 'tell', label: 'An owl, an animal, a branch, then one of them' },
    // 2026-12-19: the two new sounds where a night makes them.
    { name: 'found', label: 'Steps close, then the light finds it' },
    { name: 'tallest', label: 'The tallest one coming, and its breath' }
]);

/** How high a voice is made, in meters. */
export function heightOf(voice) {
    const row = [...PLACED, ...WALKED].find((one) => one.voice === voice);
    return row ? row.height : 1;
}

/** Where a voice is made: `degrees` round from home and `range` meters
 *  out, as [x, y, z], or null for one that is in the hand. */
export function boardSpot(voice, degrees, range) {
    if (!(range > 0)) return null;
    const ground = pointAt(degrees * DEG, range);
    return [ground.x, heightOf(voice), ground.z];
}

/** The voice a step is at a distance: the heavier one inside `near`. */
function stepAt(range, S) {
    return range < S.near ? 'stepNear' : 'step';
}

/**
 * A piece, as what is made and when: `[{ after, voice, at }]`, `after` in
 * seconds from its start and `at` a place in the world. One marked `draws`
 * draws the fire down as it sounds. `S` is the config's `sound`.
 */
export function boardSequence(name, S) {
    const out = [];
    const add = (after, voice, degrees, range) => out.push({ after, voice, at: boardSpot(voice, degrees, range) });
    if (name === 'ring') {
        // Two steps from each side in turn, clockwise from ahead, with a
        // pause between sides long enough to point.
        SIDES.forEach((side, i) => {
            add(i * 1.6, 'step', side.degrees, 12);
            add(i * 1.6 + 0.5, 'step', side.degrees, 11.3);
        });
    } else if (name === 'approach') {
        // From the tree line to the seat, straight behind, a step a beat.
        for (let i = 0, range = 25; range >= 2; i++, range -= 2.1) {
            add(i * 0.85, stepAt(range, S), 180, range);
        }
    } else if (name === 'stop') {
        // Behind and to the left, coming. Then the light finds it: a tick,
        // and nothing.
        const steps = 6;
        for (let i = 0; i < steps; i++) add(i * 0.75, 'step', -135, 14 - i * 0.75);
        add((steps - 1) * 0.75 + 0.5, 'tick', -135, 14 - (steps - 1) * 0.75);
    } else if (name === 'knocks') {
        add(0, 'knock', -45, 40);
        add(2.6, 'knock', 135, 30);
        add(5.6, 'knock', 180, 8);
    } else if (name === 'drawn') {
        // From the trees to the right. The fire goes down, four of them
        // take the one step it lets them, and the light comes back on them.
        add(0, 'knock', 90, 23);
        out[0].draws = true;
        [[0.45, 160], [0.62, -120], [0.8, 75], [0.97, -30]].forEach(([after, degrees]) => add(after, 'step', degrees, 6));
        add(1.6, 'tick', 160, 6);
    } else if (name === 'tell') {
        add(0, 'owl', -70, 32);
        add(4, 'animal', 60, 13);
        add(7, 'branch', 130, 20);
        for (let i = 0; i < 4; i++) add(10.5 + i * 0.9, 'step', -150, 12 - i * 0.75);
    } else if (name === 'found') {
        // Behind and to the right, coming, already inside the distance at
        // which one is bent over the camp. Then the flashlight finds it:
        // not a tick, the whole of it stopping.
        const steps = 4;
        for (let i = 0; i < steps; i++) add(i * 0.9, stepAt(8.5 - i * 0.75, S), 135, 8.5 - i * 0.75);
        add((steps - 1) * 0.9 + 0.6, 'rattle', 135, 8.5 - (steps - 1) * 0.75);
    } else if (name === 'tallest') {
        // Behind and to the left: six slow heavy steps in from the dark,
        // and then, inside five meters, its breath.
        const steps = 6;
        for (let i = 0; i < steps; i++) add(i * 1.2, 'tread', -135, 12 - i * 1.5);
        add((steps - 1) * 1.2 + 1.4, 'breath', -135, 12 - (steps - 1) * 1.5);
    }
    return out;
}

/** How long a piece lasts, to its last sound's start. */
export function sequenceLength(name, S) {
    return boardSequence(name, S).reduce((most, one) => Math.max(most, one.after), 0);
}

/**
 * THE SCORE BY HAND (2026-12-23, config `sound.score`): how much there is to
 * dread, as what a night would make it. Off, then one of them coming with
 * no light on it from where the high note is first heard to where it is
 * all there, and the same one with a light on it, which is what is heard
 * as it is FOUND. `dread` is 0 to 1.
 */
export const DREADS = Object.freeze([
    { name: 'off', off: true, dread: 0 },
    { name: 'nothing near', dread: 0 },
    { name: 'far', dread: 0.25 },
    { name: 'nearer', dread: 0.5 },
    { name: 'close', dread: 0.75 },
    { name: 'on you', dread: 1 }
]);

/** The fire's three states on the board, as fuel. */
export const FIRES = Object.freeze([{ name: 'full', fuel: 1 }, { name: 'low', fuel: 0.2 }, { name: 'out', fuel: 0 }]);

/**
 * Put the board on the page. Every press is a gesture, so the first one may
 * start the sound.
 *   onMode(mode)                   how to listen: headphones, speakers, none
 *   onVoice(voice, degrees, range) one voice, from the chosen side
 *   onSequence(name)               a piece
 *   onBed({ off, fuel, wind, rain })   the bed's state
 *   onScore({ off, dread, depth })     the score, played by hand
 * `mode` is how the visitor is listening as the board opens, and `placed`
 * the voices on it (every one of the game's, unless it says). Returns the
 * panel.
 */
export function installBoard({ doc, mode = 'none', placed = PLACED, onMode, onVoice, onSequence, onBed, onScore = () => {} }) {
    const panel = doc.createElement('div');
    panel.id = 'qa-board';
    panel.setAttribute('role', 'region');
    panel.setAttribute('aria-label', 'Sound board');
    Object.assign(panel.style, {
        position: 'fixed', left: '8px', bottom: '8px', zIndex: '130', maxHeight: '62vh', overflowY: 'auto',
        width: 'min(400px, calc(100vw - 16px))', padding: '8px', font: '12px/1.3 ui-monospace, Menlo, monospace',
        color: '#eef1f6', background: 'rgba(0, 0, 0, 0.82)', borderRadius: '3px'
    });
    const row = (title) => {
        const line = doc.createElement('div');
        Object.assign(line.style, { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px', margin: '4px 0' });
        const name = doc.createElement('span');
        name.textContent = title;
        Object.assign(name.style, { minWidth: '76px' });
        line.appendChild(name);
        panel.appendChild(line);
        return line;
    };
    const paint = (b, chosen) => {
        b.setAttribute('aria-pressed', chosen ? 'true' : 'false');
        b.style.background = chosen ? 'rgba(232, 163, 92, 0.85)' : 'rgba(255, 255, 255, 0.12)';
        b.style.color = chosen ? '#1b1006' : 'inherit';
    };
    const button = (line, words, go) => {
        const b = doc.createElement('button');
        b.type = 'button';
        b.textContent = words;
        Object.assign(b.style, {
            font: 'inherit', color: 'inherit', background: 'rgba(255, 255, 255, 0.12)',
            border: '1px solid rgba(255, 255, 255, 0.3)', borderRadius: '3px', padding: '5px 7px', cursor: 'pointer'
        });
        b.addEventListener('click', go);
        line.appendChild(b);
        return b;
    };
    /** A row where one button of several is the chosen one. */
    const choice = (line, options, first, go) => {
        const made = options.map((option) => button(line, option.label, () => {
            made.forEach((b, i) => paint(b, options[i] === option));
            go(option.value);
        }));
        made.forEach((b, i) => paint(b, options[i].value === first));
        return made;
    };

    const head = doc.createElement('div');
    head.textContent = 'Sound board. Choose how to listen, then press anything. The arrow keys turn the view, and B looks behind.';
    panel.appendChild(head);

    choice(row('Listen with'), [
        { label: 'Headphones', value: 'headphones' }, { label: 'Speakers', value: 'speakers' }, { label: 'Off', value: 'none' }
    ], mode, (value) => onMode(value));

    const bed = { off: false, fuel: 1, wind: 0, rain: 0 };
    const bedRow = row('The bed');
    const offButton = button(bedRow, 'Bed off', () => {
        bed.off = !bed.off;
        offButton.textContent = bed.off ? 'Bed on' : 'Bed off';
        onBed({ ...bed });
    });
    choice(bedRow, FIRES.map((fire) => ({ label: `Fire ${fire.name}`, value: fire.fuel })), 1, (value) => {
        bed.fuel = value;
        onBed({ ...bed });
    });
    const windButton = button(bedRow, 'Wind up', () => {
        bed.wind = bed.wind ? 0 : 1;
        windButton.textContent = bed.wind ? 'Wind down' : 'Wind up';
        onBed({ ...bed });
    });
    const rainButton = button(bedRow, 'Rain on', () => {
        bed.rain = bed.rain ? 0 : 1;
        rainButton.textContent = bed.rain ? 'Rain off' : 'Rain on';
        onBed({ ...bed });
    });

    // The score: how much there is to dread, how late it is, and one press
    // for what is heard as a light finds the one that is close.
    const score = { off: true, dread: 0, depth: 0 };
    const scoreRow = row('The score');
    choice(scoreRow, DREADS.map((one) => ({ label: one.name, value: one })), DREADS[0], (value) => {
        score.off = Boolean(value.off);
        score.dread = value.dread;
        onScore({ ...score });
    });
    const lateButton = button(scoreRow, 'Late in the night', () => {
        score.depth = score.depth ? 0 : 1;
        lateButton.textContent = score.depth ? 'Early in the night' : 'Late in the night';
        onScore({ ...score });
    });

    const pieces = row('Pieces');
    for (const one of SEQUENCES) button(pieces, one.label, () => onSequence(one.name));

    let side = 180;
    choice(row('From'), SIDES.map((one) => ({ label: one.name, value: one.degrees })), side, (value) => { side = value; });

    for (const one of placed) {
        const line = row(one.voice);
        for (const range of one.ranges) {
            // Three rows have a "12 m": each button also says whose it is.
            const words = range > 0 ? `${range} m` : 'in the hand';
            button(line, words, () => onVoice(one.voice, side, range)).setAttribute('aria-label', `${one.voice}, ${words}`);
        }
    }
    doc.body.appendChild(panel);
    return panel;
}
