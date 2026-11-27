// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * board.js - the sound board, on a local server only (`?board`, qa.js).
 *
 * Steve's QA is screenshots, and a screenshot cannot carry a sound. So the
 * board plays each voice alone, at the gun or out on the field at three
 * distances, and short sequences that answer each round's questions by
 * ear: is a long burst tiring, does a titan sound enormous from its climb
 * to its fall, does a boulder coming in sound like one, does an air strike
 * go over, and is the wind there without being a woosh (`Bed off` takes it
 * away, to tell it from everything else). Every cue is made by sound.js,
 * exactly as a run makes it, and played by the same audio.js.
 *
 * The sequences are PURE (`boardSequence`), so what each one plays is
 * tested. The panel is plain buttons, built here only on a QA host, and
 * styled through the CSSOM, which the page's policy allows (style-src
 * 'self') where a style attribute it would not. main.js fetches this
 * module only when `?board` asks for it, so no visitor downloads it.
 */

import { cueOf, pathCue, hear, hearSetting } from './sound.min.js';
import { blastsOf, aircraftAt } from './airstrike.min.js';
import { arcOf } from './rubble.min.js';

/** Voices heard at the gun, voices heard out on the field, and the ones
 *  that move (heard only in the sequences, along their way). */
export const AT_GUN = Object.freeze([
    'gun', 'rocket', 'reload', 'reloaded', 'empty', 'swap',
    'radio', 'refused', 'weld', 'icon', 'taken', 'alarm', 'blow', 'mount', 'stomp'
]);
export const ON_FIELD = Object.freeze([
    'stone', 'crack', 'dirt', 'blast', 'bomb', 'footfall', 'rumble', 'breach', 'roar', 'heave', 'groan',
    'death', 'fall', 'hurl', 'shatter', 'impact', 'neighbor', 'howitzer', 'naval', 'launch', 'shellfall', 'collapse', 'thunder',
    'starburst', 'siren'
]);
export const MOVING = Object.freeze(['jet', 'incoming', 'airliner', 'drone']);
/** The three distances a field voice is played at, in meters, and the
 *  further ones for what is only ever far off. */
export const DISTANCES = Object.freeze([80, 300, 650]);
export const FAR = Object.freeze([1100, 1700, 2400]);
const FAR_VOICES = new Set(['collapse', 'thunder', 'shellfall']);
/** How far a field voice is played at. */
export const distancesOf = (voice) => (FAR_VOICES.has(voice) ? FAR : DISTANCES);

/** The sequences, each with the words on its button. */
export const SEQUENCES = Object.freeze([
    { name: 'burst', label: 'Hold the trigger, 4 s' },
    { name: 'walk', label: 'A Walker walks in' },
    { name: 'apex', label: 'Walker, then Apex, at 400 m' },
    { name: 'sweep', label: 'Footfalls, left to right' },
    { name: 'race', label: 'Near and far together' },
    { name: 'titan', label: 'A titan, climb to fall' },
    { name: 'rubble', label: 'A boulder thrown at you' },
    { name: 'strike', label: 'An air strike' },
    { name: 'flyover', label: 'Jets, then a transport' },
    { name: 'line', label: 'The line firing' },
    { name: 'storm', label: 'Thunder, far then near' },
    { name: 'navy', label: 'The warship fires' },
    { name: 'bombers', label: 'Bombers over' },
    { name: 'farfight', label: 'The other fight' }
]);

/** A titan of a sequence: a Walker 300 meters out, straight ahead. */
const TITAN = Object.freeze({ x: 0, z: -300, height: 100, rise: 7.5 });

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
 * does while the visitor fires. `config` is the whole config.
 */
export function boardSequence(name, listener, config, rng = Math.random) {
    const S = config.sound;
    const cues = [];
    let firing = 0;
    const add = (voice, at, after, extra = {}) => {
        const cue = later(cueOf(voice, at, listener, S, { ...extra, rng }), after);
        if (cue) cues.push(cue);
    };
    const take = (list, after = 0) => {
        for (const cue of list) if (cue) cues.push(later(cue, after));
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
    } else if (name === 'titan') {
        // Through the hearing itself, as a run hears it, 300 meters out: the
        // climb with its three breaks, the call, two steps, a blow, a knee,
        // and the death and the fall.
        const whereOf = () => TITAN;
        const at = (events, after) => take(hear({ last: new Map() }, events, listener, S, {
            whereOf, sizeOf: () => TITAN.height, fallSeconds: config.fall.seconds, rng
        }), after);
        at([{ type: 'released', id: 1 }], 0);
        [1.5, 4, 6.5].forEach((t) => at([{ type: 'breach', id: 1, x: TITAN.x, z: TITAN.z, height: TITAN.height }], t));
        at([{ type: 'risen', id: 1 }], 7.5);
        at([{ type: 'footfall', id: 1, x: -6, z: TITAN.z }], 10);
        at([{ type: 'footfall', id: 1, x: 6, z: TITAN.z + 32 }], 12);
        at([{ type: 'windup', id: 1 }], 14);
        at([{ type: 'strike', id: 1 }], 16.5);
        at([{ type: 'stagger', id: 1 }], 19);
        at([{ type: 'death', id: 1 }], 22);
    } else if (name === 'rubble') {
        // A boulder from a titan 400 meters out, followed all the way in,
        // and landing on the berm.
        const rock = { from: [12, 70, -400], to: [4, 11, -12], peak: 60, seconds: 4.5 };
        add('hurl', [12, 60, -400], 0, { size: 100 });
        cues.push(pathCue('incoming', (t) => arcOf(rock, Math.min(1, Math.max(0, t / rock.seconds))), 0, rock.seconds, 0, listener, S, { rng }));
        add('impact', rock.to, rock.seconds - 0.05);
    } else if (name === 'strike') {
        // An air strike called on a spot 420 meters out, a little right:
        // the two aircraft over, and the five blasts, as a run hears it.
        const lands = config.radio.air.delay;
        const strike = { x: 120, z: -400, lands: lands * config.sim.hz };
        const plan = {
            lands,
            aircraft: [0, 1].map((i) => (t) => {
                const one = aircraftAt(strike, t, config).find((plane) => plane.index === i);
                return one ? one.pos : null;
            }),
            blasts: blastsOf(strike, config).map((b) => ({ at: b.at, point: [b.x, config.airstrike.blasts.height, b.z] }))
        };
        add('radio', null, 0);
        take(hear({ last: new Map() }, [{ type: 'strike-marked', x: strike.x, z: strike.z }], listener, S, {
            time: 0, strikePlan: () => plan, rng
        }));
    } else if (name === 'flyover') {
        const P = config.ambient.pieces;
        const sky = (piece) => hearSetting({ last: new Map() }, [{ kind: 'piece', piece }], listener, S, { time: piece.at, pieces: P, rng });
        take(sky({ kind: 'pair', at: 0, side: 1, range: 540 }));
        take(sky({ kind: 'transport', at: 0 }), 9);
    } else if (name === 'line') {
        // The neighbors' bursts either side, and a howitzer over each
        // shoulder.
        const spots = config.ambient.guns.spots;
        const top = config.world.ridge.top + config.ambient.guns.height;
        for (let i = 0; i < 16; i++) {
            const gun = spots[i % spots.length];
            add('neighbor', [gun.x, top, gun.z], i * 0.15);
        }
        add('howitzer', [-70, 14, 25], 3);
        add('howitzer', [75, 14, 20], 4.5);
    } else if (name === 'storm') {
        add('thunder', spot(2300, -30), 0);
        add('thunder', spot(1150, 25), 8);
    } else if (name === 'navy') {
        // A salvo from where the warship lies, its turrets a moment apart,
        // and its shells coming down in the city.
        const ship = config.navy.ship;
        for (let i = 0; i < config.navy.turrets.length; i++) {
            add('naval', [ship.x, 14, ship.z], i * config.navy.fire.ripple);
            add('shellfall', spot(1500, -8 + i * 4), i * config.navy.fire.ripple + config.navy.shells.flight);
        }
    } else if (name === 'farfight') {
        // The other fight, from its first arena: its soldiers' guns, a blow
        // of its, and its fall.
        const arena = config.farfight.arenas[0];
        const at = [arena.x, 20, arena.z];
        add('howitzer', at, 0);
        add('howitzer', at, 1.6);
        add('shellfall', at, 3.2);
        add('howitzer', at, 4.4);
        add('collapse', at, 7);
    } else if (name === 'bombers') {
        // A flight's way, as the first one goes: from behind the seat and
        // out over the city.
        const B = config.bombers;
        const from = [-800, B.height, B.from.z];
        const to = [450, B.height + B.climb, B.to.z];
        const d = to.map((v, i) => v - from[i]);
        const seconds = Math.hypot(...d) / B.speed;
        cues.push(pathCue('drone', (t) => (t >= 0 && t <= seconds ? from.map((v, i) => v + d[i] * t / seconds) : null), 0, seconds, 0, listener, S, { rng }));
    }
    return { cues, firing };
}

/** A field voice, `range` meters straight ahead, or a voice at the gun. */
export function boardCue(voice, range, listener, S, rng = Math.random) {
    const spec = S.voices[voice];
    const size = spec && spec.size ? spec.size.of : 0;
    const length = spec && spec.sustain ? 3 : 0;
    return cueOf(voice, range ? spot(range, 0) : null, listener, S, { rng, size, length });
}

/**
 * Put the board on the page. `onVoice(voice, range)` plays one voice
 * (`range` null at the gun), `onSequence(name)` a sequence, `onStorm(on)`
 * holds the bed at the storm's height or lets it go, and `onBed(off)`
 * takes the bed away or brings it back. Returns the panel.
 */
export function installBoard({ doc, onVoice, onSequence, onStorm, onBed }) {
    const panel = doc.createElement('div');
    panel.id = 'qa-board';
    panel.setAttribute('role', 'region');
    panel.setAttribute('aria-label', 'Sound board');
    Object.assign(panel.style, {
        position: 'fixed', left: '8px', bottom: '8px', zIndex: '130', maxHeight: '70vh', overflowY: 'auto',
        width: 'min(380px, calc(100vw - 16px))', padding: '8px', font: '12px/1.3 ui-monospace, Menlo, monospace',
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
    const bed = row('The bed');
    let off = false;
    const offButton = button(bed, 'Bed off', () => {
        off = !off;
        offButton.textContent = off ? 'Bed on' : 'Bed off';
        onBed(off);
    });
    let storm = false;
    const stormButton = button(bed, 'Hold the storm', () => {
        storm = !storm;
        stormButton.textContent = storm ? 'Let the storm go' : 'Hold the storm';
        onStorm(storm);
    });
    const seq = row('Listen');
    for (const one of SEQUENCES) button(seq, one.label, () => onSequence(one.name));
    const gun = row('At the gun');
    for (const voice of AT_GUN) button(gun, voice, () => onVoice(voice, null));
    for (const voice of ON_FIELD) {
        const line = row(voice);
        for (const range of distancesOf(voice)) button(line, `${range} m`, () => onVoice(voice, range));
    }
    doc.body.appendChild(panel);
    return panel;
}
