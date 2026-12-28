// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * board.js - the sound board (`?board` on a local address). THE LISTEN
 * PROOF: every voice of the walk on its own, from any side and at a few
 * distances, two short pieces to judge with eyes shut, the bed, and the
 * score played by hand.
 *
 * NEVER FETCHED BY A VISITOR. main.js loads this with import(), and only on
 * a local address that asks for it, so the build leaves it out of the
 * page's preload list and nobody downloads it by visiting.
 *
 * IT IS THERE IN PLACE OF THE WALK, with the view free to turn where a walk
 * begins, and it has the whole frame as the walk would (`installSoundBoard`).
 *
 * A SIDE IS A SIDE OF THE PLACE, NOT OF THE VIEW. "Behind" is behind the view
 * as the page opens. So a sound played from behind can be turned toward, and
 * with headphones it should come round to the front as the view does. That
 * is the thing being proved.
 *
 * What is played is decided here as plain records (`boardSpot`,
 * `boardSequence`), which are tested, and turned into cues at the moment
 * each is due, so on speakers each is panned for where the view points when
 * it sounds and not for where it pointed when the piece began.
 */

import { pointAt } from './woods.min.js';
import { cueOf, nextPop } from './sound.min.js';
import { aimCamera } from './stage.min.js';

const DEG = Math.PI / 180;

/** The eight sides, as bearings from ahead in degrees, to the right. */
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

/** EVERY VOICE THERE IS, each with the distances it is tried at, in meters,
 *  and the height it is made at. One whose only distance is 0 is in the
 *  visitor's own hand or chest, and has no side. */
export const VOICED = Object.freeze([
    // Each of theirs where a light finds one of them, the loud ones last
    // (walkvoices.js).
    ...['gasp', 'moan', 'sob', 'whisper', 'giggle', 'hum', 'slurp', 'croak', 'rasp', 'sniff', 'throat', 'teeth'].map((voice) => ({ voice, ranges: [12, 7, 4], height: 1.5 })),
    ...['wail', 'howl', 'drawn', 'broken', 'cackle', 'squeal', 'mimic', 'bellow', 'retch'].map((voice) => ({ voice, ranges: [4.5, 3, 1.5], height: 1.5 })),
    { voice: 'breath', ranges: [4.5, 3, 1.5], height: 1.7 },
    // And the visitor's own step (footfall.js), a different one each press.
    { voice: 'mine', ranges: [0], height: 0 },
    { voice: 'extra', ranges: [3.3, 2.6], height: 0.1 },
    { voice: 'nail', ranges: [0], height: 1 },
    { voice: 'boards', ranges: [0], height: 0 },
    // And theirs, each its own.
    ...['stepHer', 'stepSmile', 'stepBlind', 'stepRun'].map((voice) => ({ voice, ranges: [9, 4.5, 2.2], height: 0.1 })),
    // The woods, the lanterns and the cabin.
    { voice: 'snap', ranges: [25, 12, 5], height: 0.1 },
    { voice: 'knock', ranges: [40, 20, 8], height: 1.4 },
    { voice: 'creak', ranges: [25, 12, 5], height: 1.7 },
    { voice: 'hiss', ranges: [11, 8, 4], height: 0.2 },
    { voice: 'pop', ranges: [1.8], height: 0.35 },
    { voice: 'slam', ranges: [0.9], height: 0.5 },
    { voice: 'loom', ranges: [9, 4.5, 2.2], height: 1.2 },
    // What is in the hand, and in the chest.
    { voice: 'click', ranges: [0], height: 1 },
    { voice: 'fizz', ranges: [0], height: 1 },
    { voice: 'heart', ranges: [0], height: 1 },
    // And the weather (weathervoices.js).
    { voice: 'skitter', ranges: [4, 2.6], height: 0.05 },
    { voice: 'thunder', ranges: [75, 45, 30], height: 20 },
    { voice: 'clap', ranges: [24], height: 20 }
]);

/** The pieces to listen to. */
export const SEQUENCES = Object.freeze([
    { name: 'ring', label: 'A step from each of eight sides' },
    { name: 'approach', label: 'Steps coming, from behind' }
]);

/** How high a voice is made, in meters. */
export function heightOf(voice) {
    const row = VOICED.find((one) => one.voice === voice);
    return row ? row.height : 1;
}

/** Where a voice is made: `degrees` round from ahead and `range` meters
 *  out, as [x, y, z], or null for one that is in the hand. */
export function boardSpot(voice, degrees, range) {
    if (!(range > 0)) return null;
    const ground = pointAt(degrees * DEG, range);
    return [ground.x, heightOf(voice), ground.z];
}

/**
 * A piece, as what is made and when: `[{ after, voice, at }]`, `after` in
 * seconds from its start and `at` a place in the world.
 */
export function boardSequence(name) {
    const out = [];
    const add = (after, voice, degrees, range) => out.push({ after, voice, at: boardSpot(voice, degrees, range) });
    if (name === 'ring') {
        // Two steps from each side in turn, clockwise from ahead, with a
        // pause between sides long enough to point.
        SIDES.forEach((side, i) => {
            add(i * 1.6, 'stepHer', side.degrees, 6);
            add(i * 1.6 + 0.5, 'stepHer', side.degrees, 5.4);
        });
    } else if (name === 'approach') {
        // From as far as the fog lets anything be seen to an arm's length,
        // straight behind, a step a beat.
        for (let i = 0, range = 14; range >= 1.2; i++, range -= 0.9) add(i * 0.85, 'stepHer', 180, range);
    }
    return out;
}

/**
 * THE SCORE BY HAND (config `sound.score`): how much there is to dread, as
 * what a walk would make it. Off, then one of them coming with no light on
 * it from where the high note is first heard to where it is all there.
 * `dread` is 0 to 1.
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
 * Put the board's panel on the page. Every press is a gesture, so the first
 * one may start the sound.
 *   onMode(mode)                   how to listen: headphones, speakers, none
 *   onVoice(voice, degrees, range) one voice, from the chosen side
 *   onSequence(name)               a piece
 *   onBed({ off, fuel, wind, rain })   the bed's state
 *   onScore({ off, dread, depth })     the score, played by hand
 * `mode` is how the visitor is listening as the board opens. Returns the
 * panel.
 */
export function installBoard({ doc, mode = 'none', onMode, onVoice, onSequence, onBed, onScore = () => {} }) {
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

    for (const one of VOICED) {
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

/**
 * The board, in place of the walk, with everything it is played through.
 * Returns `{ frame(delta), state() }`: the view turns, the fire burns and is
 * heard as high as the board has it, and whatever has been asked for sounds
 * as it comes due.
 */
export function installSoundBoard({ doc, stage, woodsView, fireView, emberView, audio, look, rules, still = false }) {
    const S = rules.sound;
    const fire = [rules.fire.at.x, rules.fire.at.y, rules.fire.at.z];
    const bed = { off: false, fuel: 1, wind: 0, rain: 0 };
    let score = { off: true, dread: 0, depth: 0 };
    // Voices waiting for their moment, each `{ at, voice, spot }` on the
    // board's own clock, and when the fire next cracks.
    let pending = [];
    let popAt = 0;
    let t = 0;
    const listener = () => ({ x: 0, y: rules.seat.eyeHeight, z: 0, yaw: look.state.yaw });

    installBoard({
        doc,
        mode: audio.mode(),
        onMode(mode) {
            audio.setMode(mode);
        },
        onVoice(voice, degrees, range) {
            audio.wake();
            pending.push({ at: t, voice, spot: boardSpot(voice, degrees, range) });
        },
        onSequence(name) {
            audio.wake();
            for (const one of boardSequence(name)) pending.push({ at: t + one.after, voice: one.voice, spot: one.at });
        },
        onScore(next) {
            audio.wake();
            score = next;
        },
        onBed(next) {
            audio.wake();
            Object.assign(bed, next);
        }
    });

    function sound(gust) {
        audio.listen(look.state.yaw, look.state.pitch);
        audio.bed({ ...bed, gust });
        audio.score(score);
        if (!audio.hears()) {
            // Nothing asked for in silence is kept to sound later, all at
            // once, when the sound comes on.
            pending = [];
            return;
        }
        // A fire that was out and has been fed cracks again.
        if (!Number.isFinite(popAt) && bed.fuel > 0) popAt = t;
        if (t >= popAt) {
            if (popAt > 0 && !bed.off && bed.fuel > 0) audio.play([cueOf('pop', fire, listener(), S)]);
            popAt = nextPop(t, bed.fuel, Math.random, S.bed.fire.pops);
        }
        const due = pending.filter((one) => one.at <= t);
        if (!due.length) return;
        pending = pending.filter((one) => one.at > t);
        audio.play(due.map((one) => cueOf(one.voice, one.spot, listener(), S)));
    }

    function frame(delta) {
        t += delta;
        look.update(delta);
        // A wind that gets up and drops, slowly, for as long as it is asked for.
        const gust = bed.wind ? 0.5 - 0.5 * Math.cos(t * 0.7) : 0;
        aimCamera(stage.camera, look.state.yaw, look.state.pitch);
        stage.setZoom(look.state.zoomNow);
        stage.setFire(bed.fuel, fireView.update(t, bed.fuel, still));
        emberView.update(t, { fuel: bed.fuel, still });
        woodsView.blow(delta, { wind: bed.wind, gust }, still);
        sound(gust);
        stage.draw(delta);
    }

    return { frame, state: () => ({ ...bed, pending: pending.length }) };
}
