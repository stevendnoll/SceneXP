// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * board.js - the sound board, on a local server only (`?board`, qa.js).
 *
 * Steve's QA is screenshots, and a screenshot cannot carry a sound. So the
 * board plays each voice alone, at the gun or out on the field at three
 * distances, and a few short sequences that answer the round's questions
 * by ear: is a long burst tiring, does a titan walking in sound enormous,
 * does a footfall come from where it lands. Every cue is made by sound.js,
 * exactly as a run makes it, and played by the same audio.js.
 *
 * The sequences are PURE (`boardSequence`), so what each one plays is
 * tested. The panel is plain buttons, built here only on a QA host, and
 * styled through the CSSOM, which the page's policy allows (style-src
 * 'self') where a style attribute it would not.
 */

import { cueOf } from './sound.min.js';

/** Voices heard at the gun, and voices heard out on the field. */
export const AT_GUN = Object.freeze(['gun', 'flak', 'rocket', 'lance', 'reload', 'reloaded', 'mark']);
export const ON_FIELD = Object.freeze(['stone', 'dirt', 'airburst', 'blast', 'footfall']);
/** The three distances a field voice is played at, in meters. */
export const DISTANCES = Object.freeze([80, 300, 650]);

/** The sequences, each with the words on its button. */
export const SEQUENCES = Object.freeze([
    { name: 'burst', label: 'Hold the trigger, 4 s' },
    { name: 'walk', label: 'A Walker walks in' },
    { name: 'apex', label: 'Walker, then Apex, at 400 m' },
    { name: 'sweep', label: 'Footfalls, left to right' },
    { name: 'race', label: 'Near and far together' }
]);

/** A point on the plain `range` meters out, `degrees` right of ahead. */
function spot(range, degrees) {
    const b = degrees * Math.PI / 180;
    return [range * Math.sin(b), 0, -range * Math.cos(b)];
}

/** One cue, put `after` seconds later than it would be. */
function later(cue, after) {
    return cue ? { ...cue, delay: cue.delay + after } : null;
}

/**
 * What a sequence plays: `{ cues, firing }`, every cue already carrying its
 * own delay, and `firing` the seconds the bed should hold back for, as it
 * does while the visitor fires.
 */
export function boardSequence(name, listener, S, rng = Math.random) {
    const cues = [];
    let firing = 0;
    const add = (voice, at, after, extra = {}) => {
        const cue = later(cueOf(voice, at, listener, S, { ...extra, rng }), after);
        if (cue) cues.push(cue);
    };
    if (name === 'burst') {
        // Four seconds of the machine gun at its own rate, with the chips
        // coming back off a titan 350 meters out.
        firing = 4;
        for (let i = 0; i < 40; i++) {
            add('gun', null, i * 0.1);
            add('stone', spot(350, 4), i * 0.1 + 0.5);
        }
    } else if (name === 'walk') {
        // A Walker's footfalls from the city's edge to the berm: one every
        // two seconds, each foot a few meters to its own side.
        for (let i = 0; i < 10; i++) {
            add('footfall', spot(700 - i * 60, i % 2 ? 2 : -2), i * 2, { size: 100 });
        }
    } else if (name === 'apex') {
        add('footfall', spot(400, 0), 0, { size: 100 });
        add('footfall', spot(400, 0), 3, { size: 200 });
    } else if (name === 'sweep') {
        for (let i = 0; i < 7; i++) add('footfall', spot(300, -60 + i * 20), i * 1.6, { size: 125 });
    } else if (name === 'race') {
        // Both land at the same instant, and are heard about a second and a
        // half apart.
        add('footfall', spot(150, -20), 0, { size: 100 });
        add('footfall', spot(650, 20), 0, { size: 100 });
    }
    return { cues, firing };
}

/** A field voice, `range` meters straight ahead. */
export function boardCue(voice, range, listener, S, rng = Math.random) {
    return cueOf(voice, range ? spot(range, 0) : null, listener, S, { rng, size: voice === 'footfall' ? 100 : 0 });
}

/**
 * Put the board on the page. `onVoice(voice, range)` plays one voice
 * (`range` null at the gun), `onSequence(name)` a sequence, and
 * `onStorm(on)` holds the bed at the storm's height or lets it go.
 * Returns the panel.
 */
export function installBoard({ doc, onVoice, onSequence, onStorm }) {
    const panel = doc.createElement('div');
    panel.id = 'qa-board';
    panel.setAttribute('role', 'region');
    panel.setAttribute('aria-label', 'Sound board');
    Object.assign(panel.style, {
        position: 'fixed', left: '8px', bottom: '8px', zIndex: '130', maxHeight: '70vh', overflowY: 'auto',
        width: 'min(360px, calc(100vw - 16px))', padding: '8px', font: '12px/1.3 ui-monospace, Menlo, monospace',
        color: '#f3ece2', background: 'rgba(0, 0, 0, 0.78)', borderRadius: '8px'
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
    const button = (line, words, go) => {
        const b = doc.createElement('button');
        b.type = 'button';
        b.textContent = words;
        Object.assign(b.style, {
            font: 'inherit', color: 'inherit', background: 'rgba(255, 255, 255, 0.12)',
            border: '1px solid rgba(255, 255, 255, 0.3)', borderRadius: '5px', padding: '4px 7px', cursor: 'pointer'
        });
        b.addEventListener('click', go);
        line.appendChild(b);
        return b;
    };
    const head = doc.createElement('div');
    head.textContent = 'Sound board (turns the sound on)';
    panel.appendChild(head);
    const gun = row('At the gun');
    for (const voice of AT_GUN) button(gun, voice, () => onVoice(voice, null));
    for (const voice of ON_FIELD) {
        const line = row(voice);
        for (const range of DISTANCES) button(line, `${range} m`, () => onVoice(voice, range));
    }
    const seq = row('Listen');
    for (const one of SEQUENCES) button(seq, one.label, () => onSequence(one.name));
    const bed = row('The bed');
    let storm = false;
    const stormButton = button(bed, 'Hold the storm', () => {
        storm = !storm;
        stormButton.textContent = storm ? 'Let the storm go' : 'Hold the storm';
        onStorm(storm);
    });
    doc.body.appendChild(panel);
    return panel;
}
