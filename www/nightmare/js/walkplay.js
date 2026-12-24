// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * walkplay.js - the walk, played (2026-12-24): what is held,
 * heard and written while walk.js decides what happens and walkview.js draws
 * it. See walk.js for what it is and why.
 *
 * THIS IS THE GAME (Steve, 2026-12-24: "we're good to replace the preview
 * camp fire game with the new walk game play"). main.js builds the camp and
 * hands it the whole frame. The settings and how to play are the page's own
 * cards, opened from this one's and closed back to it (`side`, `back`).
 *
 * THREE WAYS IN, as the game has. The mouse looks, W, A, S and D walk, and
 * the left button lights the lantern. The keys alone will do: the arrows
 * look and Space lights it. On a phone a drag looks round, or a thumb held on a side of the
 * picture, and one button walks, which at the lantern is the one that
 * lights it.
 *
 * THE EAR GOES WITH THE VISITOR. audio.js has the listener in one place, so
 * every sound is given to it by where it is FROM THE VISITOR, and the fire
 * is moved the same way: it dies away behind whoever walks off from it.
 *
 * EVERYTHING HEARD OF THEM IS WRITTEN TOO, for a visitor without the sound,
 * if their settings ask for it.
 */

import { createWalk, stepWalk, walkRules, gapOf, nearestOf, dreadOf, WALK } from './walk.min.js';
import { createWalkView } from './walkview.min.js';
import { createTreeCull } from './walktrees.min.js';
import { OWN, createPick } from './walkvoices.min.js';
import { cueOf, earOf, heartOf, nextPop } from './sound.min.js';
import { keyBelongsElsewhere } from './look.min.js';
import { screenSpot, fovFor, zoomedFov, aimCamera } from './stage.min.js';
import { beamOnto } from './finale.min.js';

export { walkRules };

const DEG = Math.PI / 180;
const WALK_KEYS = { KeyW: 'ahead', KeyS: 'back', KeyA: 'left', KeyD: 'right' };
const SOUNDS = [['speakers', 'Speakers'], ['headphones', 'Headphones'], ['none', 'Off']];

/** How being caught goes, in seconds: a face, then no light, then a card. */
const CAUGHT = { turn: 0.13, dark: 1.15, card: 2.9, from: 0.62, to: 0.42, dim: 0.13 };
/** And how getting home does: when they are told to look round, how long
 *  they have to look, and how long to wait for somebody who does not. */
const HOME = { turn: 1.7, look: 3, most: 12 };

export const WORDS = Object.freeze({
    start: {
        eyebrow: 'Five lanterns', title: 'The Tree Line',
        premise: 'Five lanterns hang in the trees around your camp. Light them one at a time, and come back to the fire. Three things are out there, and each has its own rule.',
        note: 'This one is meant to frighten. Expect darkness, sudden loud sounds, and a flashlight that fails.',
        keys: 'W, A, S and D walk. The mouse or the arrow keys look around. Hold the left button or Space to light a lantern. B looks behind you.',
        touch: 'Hold Walk to go forward. Drag, or hold a side of the picture, to look around. At a lantern the same button lights it.',
        button: 'Begin'
    },
    paused: { eyebrow: '', title: 'Paused', premise: 'Everything out there has stopped.', button: 'Resume', other: 'Start over' },
    caught: {
        her: { title: 'She reached you', premise: 'She moves only in the dark. If you hear breathing, turn around and keep your light on her.' },
        smile: { title: 'The smile reached you', premise: 'It moves only in the light. Turn your flashlight away from it, and it stops. Then walk around it.' },
        blind: { title: 'It heard you', premise: 'It has no eyes, so your light does nothing. It moves only when you do. Stand still and it stops. Wait a moment longer, and it leaves.' }
    },
    again: { button: 'Try again', on: 'Go on from the last lantern', other: 'Start over' },
    home: { eyebrow: 'All five lanterns', title: 'You made it back', button: 'Walk it again' },
    homeIn: (time, tries) => `They will not come any closer to the fire. It took ${time}${tries > 1 ? `, and ${tries} tries` : ''}.`,
    count: (n) => (n ? `${n} of 5 lanterns lit` : 'No lanterns lit'),
    walk: 'Walk with W, A, S and D. Look with the mouse or the arrow keys.',
    walkTouch: 'Hold Walk to go forward. Drag to look around.',
    find: (side) => `A small light hangs in the trees, ${side}. Go and light it.`,
    next: (n, side) => `${n} of 5 lit. Another light shows, ${side}.`,
    rules: {
        her: 'She moves only in the dark. Keep your light on her.',
        smile: 'That one moves only in the light. Keep your light off it.',
        blind: 'Something out here has no eyes. It moves only when you do. Stand still, and it stops.'
    },
    // Said at the moment somebody is doing the one thing they should not.
    nudge: {
        smile: 'Turn your light away from it.',
        blind: 'Stand still. It moves only when you do.',
        // And said to somebody who is doing it, so that they know it is
        // working, and when it is over.
        stay: 'It has stopped. Stay still until it leaves.',
        go: 'It is leaving. You can walk on.'
    },
    dark: 'The lanterns are going out.',
    back: 'Get back to the fire.',
    behind: 'Look behind you.',
    ring: { idle: 'Hold to light it', filling: 'Keep holding' },
    captions: {
        step: { her: 'Footsteps', smile: 'It is closer', blind: 'Bare feet' },
        found: { her: 'She is there', smile: 'Somebody is smiling', blind: 'It has no eyes' },
        breath: 'Breathing', heard: 'It heard you', shown: 'Something walks by', listen: 'It is listening', throat: 'Clicking',
        falter: 'Your flashlight goes out', relit: 'It comes back on', gutter: 'A lantern goes out', fled: 'Something runs', lit: 'The lantern is lit',
        watched: 'All three stand where the light ends'
    }
});

/** Which way a sound is from the view, in words. */
export function sideOf(bearing) {
    const b = Math.abs(bearing);
    if (b > 125 * DEG) return 'behind you';
    if (b < 25 * DEG) return 'ahead of you';
    return bearing > 0 ? 'to your right' : 'to your left';
}

/** A time in words: "1 minute and 5 seconds". */
export function timeWords(seconds) {
    const all = Math.max(0, Math.round(seconds));
    const m = Math.floor(all / 60);
    const s = all % 60;
    const some = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
    if (!m) return some(s, 'second');
    return s ? `${some(m, 'minute')} and ${some(s, 'second')}` : some(m, 'minute');
}

/** The card, made the way the page's own are (css/experience.css). */
function createCard(doc, { mobile, signal, side, home }) {
    const make = (tag, className, text = '') => {
        const node = doc.createElement(tag);
        node.className = className;
        if (text) node.textContent = text;
        return node;
    };
    const card = make('div', 'nm-dialog hidden');
    card.id = 'walk-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-labelledby', 'walk-title');
    card.setAttribute('aria-describedby', 'walk-premise');
    const box = make('div', 'nm-card');
    const eyebrow = make('p', 'nm-eyebrow');
    const title = make('h2', 'nm-title');
    title.id = 'walk-title';
    const premise = make('p', 'nm-premise');
    premise.id = 'walk-premise';
    const note = make('p', 'nm-note', WORDS.start.note);
    const actions = make('div', 'nm-actions nm-stack');
    const first = make('button', 'nm-primary nm-begin');
    first.type = 'button';
    const other = make('button', 'nm-quiet');
    other.type = 'button';
    actions.appendChild(first);
    actions.appendChild(other);
    const keys = make('p', 'nm-help', mobile ? WORDS.start.touch : WORDS.start.keys);
    const options = make('div', 'nm-options');
    const option = make('div', 'nm-option');
    option.setAttribute('role', 'radiogroup');
    option.setAttribute('aria-label', 'Sound');
    option.appendChild(make('p', 'nm-label', 'Sound'));
    const row = make('div', 'nm-levels nm-levels-fit');
    let chosen = 'speakers';
    for (const [value, name] of SOUNDS) {
        const label = make('label', 'nm-level');
        const input = make('input', '');
        input.type = 'radio';
        input.name = 'walk-sound';
        input.value = value;
        input.checked = value === chosen;
        input.addEventListener('change', () => { if (input.checked) chosen = value; }, { signal });
        label.appendChild(input);
        label.appendChild(make('span', '', name));
        row.appendChild(label);
    }
    option.appendChild(row);
    option.appendChild(make('p', 'nm-help', 'Headphones are best here. You will want to know what is behind you.'));
    options.appendChild(option);
    // THE THREE QUIET WAYS OUT: how to play, the settings, and home.
    const more = make('div', 'nm-more');
    const sides = Object.fromEntries([['help', 'How to play'], ['settings', 'Settings']].map(([name, words]) => {
        const button = make('button', 'nm-plain', words);
        button.type = 'button';
        button.addEventListener('click', () => side(name), { signal });
        more.appendChild(button);
        return [name, button];
    }));
    const out = make('a', 'nm-link', 'Back to SceneXP');
    out.setAttribute('href', home);
    more.appendChild(out);
    for (const node of [eyebrow, title, premise, note, actions, keys, options, more]) box.appendChild(node);
    card.appendChild(box);
    doc.body.appendChild(card);
    return {
        node: card, first, other, sound: () => chosen,
        open(words, { start = false, premise: said = null } = {}) {
            eyebrow.textContent = words.eyebrow || '';
            eyebrow.classList.toggle('hidden', !words.eyebrow);
            title.textContent = words.title;
            premise.textContent = said || words.premise;
            first.textContent = words.button;
            other.textContent = words.other || '';
            other.classList.toggle('hidden', !words.other);
            for (const node of [note, keys, options]) {
                // (Not a class: only some of these have a rule for one.)
                node.hidden = !start;
                node.style.display = start ? '' : 'none';
            }
            card.classList.remove('hidden');
            if (first.focus) first.focus();
        },
        close() {
            card.classList.add('hidden');
            if (first.blur) first.blur();
        },
        /** Put away while one of the page's own is up, and back as it was,
         *  with the focus on the button that opened that one. */
        aside() { card.classList.add('hidden'); },
        back(name) {
            card.classList.remove('hidden');
            const button = sides[name] || first;
            if (button.focus) button.focus();
        },
        isOpen: () => !card.classList.contains('hidden')
    };
}

/**
 * The walk, with a card up and nothing begun. It is handed what the page has
 * built, and `lit` is how many lanterns to begin with. Returns `{ frame(delta), live(), unlocked(),
 * hide(), state() }`: `live` is whether the view is the visitor's, and
 * `unlocked` and `hide` are the mouse having been let go and the tab left.
 */
export function installWalk({
    doc, stage, woods, woodsView, fireView, emberView, air, audio, hud, look, rules, el, settings,
    mobile = false, still = false, seed = 1, lit = 0, side = () => {}, home = '/', signal, rng = Math.random
}) {
    const W = WALK;
    const view = createWalkView(stage.scene, { mobile, W });
    const trees = createTreeCull(woodsView, { mobile });
    if (signal) signal.addEventListener('abort', () => view.dispose());
    const card = createCard(doc, {
        mobile, signal, home,
        side(name) {
            if (phase === 'playing' || phase === 'ending') return;
            card.aside();
            side(name);
        }
    });
    const held = { ahead: false, back: false, left: false, right: false };
    let round = 0;
    const make = (from = 0) => createWalk(woods, rules, { seed: seed + Math.max(0, round - 1), W, from, ready: view.ready });
    let walk = make();
    // How long they have been at it, and in how many goes.
    let spent = 0;
    let tries = 0;
    // `card` before it begins, then `playing`, `paused`, `ending` and `over`.
    let phase = 'card';
    let t = 0;
    let ended = 0;
    let mode = 'none';
    let popAt = 0;
    let beatAt = 0;
    let creakAt = 4;
    let throatAt = 0;
    let murmurIn = 3.5;
    let warmAt = 0;
    // The rule being told, and whose have been.
    let rule = { who: null, at: Infinity };
    const told = new Set();
    // A word in the ear of somebody getting it wrong, a few times each.
    const NUDGES = { most: 3, stays: 1.4, again: 5 };
    const nudged = { smile: 0, blind: 0, stay: 0, go: 0 };
    let nudge = { who: null, from: -Infinity, until: -Infinity };
    // What the light on each of them is answered with.
    const pick = createPick(rng);
    const spoke = { her: -Infinity, smile: -Infinity, blind: -Infinity };
    let nextAt = -Infinity;
    let watchedAt = Infinity;
    let caption = { words: '', left: 0 };
    let stepSaid = -Infinity;
    let sway = { x: 0, y: 0 };
    let lastYaw = 0;
    let prompt = '';
    let turnedFrom = null;
    let label = '';

    const eye = () => rules.seat.eyeHeight;
    /** A place, from the visitor, as the ear is told it. */
    const from = (x, y, z) => [x - walk.me.x, y, z - walk.me.z];
    const listener = () => ({ x: 0, y: eye(), z: 0, yaw: look.state.yaw });
    const S = rules.sound;

    function say(voice, at, options = {}) {
        if (!audio.hears()) return;
        const { pitch = 1, ...rest } = options;
        const cue = cueOf(voice, at, listener(), S, { rng, ...rest });
        if (!cue) return;
        cue.rate *= pitch;
        audio.play([cue]);
    }

    /** Write what was heard, and which way it was. */
    function write(words, at = null, seconds = 2.4) {
        const side = at ? `, ${sideOf(earOf(at, listener(), S).bearing)}` : '';
        caption = { words: `${words}${side}`, left: seconds };
        hud.say(caption.words);
    }

    function teach(who, wait) {
        if (told.has(who)) return;
        told.add(who);
        rule = { who, at: t + wait };
    }
    /** Somebody standing still for the one with no eyes is told that it is
     *  working, the first few times. */
    function reassure(words, { gap }) {
        if (gap > 11 || !walk.figures.blind.known || walk.me.pace > 0.4 || nudged[words] >= NUDGES.most) return;
        nudged[words] += 1;
        nudge = { who: words, from: t, until: t + 2.6 };
    }
    /** A place no farther off than `most` meters, the same way. */
    function nearer([x, y, z], most) {
        const k = Math.min(1, most / (Math.hypot(x, z) || 1));
        return [x * k, y, z * k];
    }

    /** A light has come onto one of them, and it is heard to know. */
    function answer({ who, gap }, at) {
        const own = OWN[who];
        const close = gap < 5;
        if (close) say(pick(own.close), at, { level: gap < 3 ? 1 : 0.6 });
        if (!close && t - spoke[who] < 1.5) return;
        spoke[who] = t;
        // (A loud one is most of two seconds, and is let finish.)
        say(pick(own.found), at, { after: close ? 1.6 : 0.12 });
    }

    /** What the moment just gone sounded like. */
    function hear(events) {
        const C = WORDS.captions;
        for (const event of events) {
            const high = event.type === 'breath' || event.type === 'listen' || event.type === 'heard' ? 1.5 : 0.1;
            const at = event.x === undefined ? null : from(event.x, high, event.z);
            switch (event.type) {
            // THE VISITOR'S OWN STEPS ARE IN THE WAY OF THEIRS. Standing
            // still is how to hear them.
            case 'mine': say('mine', null); break;
            case 'step':
                if (event.who === 'smile') {
                    say('stepNear', at, { level: 0.9, pitch: 1.05 });
                    say('teeth', at, { level: event.run ? 1 : 0.6, after: 0.04 });
                } else {
                    say(event.run ? 'run' : event.gap < 4.5 ? 'stepNear' : 'step', at, { level: event.run ? 1 : 0.9, pitch: event.who === 'blind' ? 0.74 : 0.86 });
                }
                if (t - stepSaid > 5 && event.gap < 12) {
                    stepSaid = t;
                    write(C.step[event.who], at);
                }
                break;
            case 'breath': say('breath', at, { level: 1 }); write(C.breath, at, 2); break;
            case 'out':
                // The other two are learned on sight. This one is to be
                // heard, and known about, before it hears.
                if (event.who === 'blind') teach('blind', 1.2);
                break;
            case 'found':
                answer(event, from(event.x, 1.5, event.z));
                if (!event.shown) teach(event.who, event.who === 'her' ? 2.5 : 0.4);
                write(C.found[event.who], at, 1.6);
                break;
            case 'heard':
                say('throat', at, { level: 1.1, pitch: 1.22 });
                if (!event.shown && event.gap < 6) say('sting', at, { level: 0.5 });
                write(event.shown ? C.shown : C.heard, at);
                break;
            case 'listen':
                say('throat', at, { level: 0.9, pitch: 0.88 });
                if (event.gap < 3) say('breath', at, { level: 0.8, pitch: 0.8, after: 0.9 });
                if (event.gap < 5) write(C.listen, at);
                throatAt = t + 2.4;
                if (!event.shown) reassure('stay', event);
                break;
            case 'leaves': reassure('go', event); break;
            case 'falter': say('fizz', null); say('click', null, { after: 0.05 }); write(C.falter); break;
            case 'relit': say('click', null); break;
            case 'lit':
                say('click', null);
                say('hiss', from(event.x, W.lantern.high, event.z));
                write(C.lit);
                break;
            case 'next': nextAt = t; break;
            case 'gutter':
                say('hiss', nearer(from(event.x, W.lantern.high, event.z), 5), { level: 0.8 });
                if (event.count) say('knock', nearer(at, 9), { level: 0.8, pitch: 0.8 });
                write(C.gutter);
                break;
            case 'fled':
                for (let i = 0; i < 6; i++) say('run', at, { after: i * 0.19, level: 0.85 - i * 0.12 });
                write(C.fled, at);
                break;
            case 'watched':
                watchedAt = t;
                say('sting', null, { level: 0.9 });
                say('throat', null, { after: 0.7, level: 0.9 });
                say('teeth', null, { after: 1.5, level: 0.9 });
                hud.say(C.watched);
                break;
            default:
            }
        }
    }

    // ---- What is held -----------------------------------------------------------

    doc.addEventListener('keydown', (event) => {
        if (event.metaKey || event.ctrlKey || event.altKey) return;
        const way = WALK_KEYS[event.code];
        if (way) {
            if (!live() || keyBelongsElsewhere(event.target, 'walk')) return;
            event.preventDefault();
            held[way] = true;
            return;
        }
        if (event.repeat) return;
        if (event.code === 'KeyM' && phase === 'playing') toggleSound();
        else if (event.code === 'Escape' && phase === 'playing') pause();
    }, { signal });
    doc.addEventListener('keyup', (event) => {
        const way = WALK_KEYS[event.code];
        if (way) held[way] = false;
    }, { signal });
    const letGo = () => { held.ahead = held.back = held.left = held.right = false; };
    window.addEventListener('blur', letGo, { signal });

    const on = (node, go) => { if (node) node.addEventListener('click', go, { signal }); };
    on(el['pause-btn'], () => pause());
    on(el['sound-btn'], () => { if (phase === 'playing') toggleSound(); });
    on(card.first, () => {
        if (phase === 'card') {
            mode = card.sound();
            begin(lit);
        } else if (phase === 'paused') resume();
        // (Caught, they go on from the last lantern they lit.)
        else if (phase === 'over') begin(walk.phase === 'caught' ? walk.leg : 0, walk.phase === 'caught');
    });
    on(card.other, () => { if (phase === 'paused' || phase === 'over') begin(); });
    for (const id of ['throw-btn', 'flare-btn']) if (el[id]) el[id].classList.add('hidden');

    function toggleSound() {
        audio.setMode(audio.isOn() ? 'none' : (mode === 'none' ? 'speakers' : mode));
        hud.setSound(audio.isOn());
    }

    // ---- Beginning, stopping and ending --------------------------------------------

    function live() {
        return phase === 'playing' || (phase === 'ending' && walk.phase === 'home');
    }

    /** Off they go, with so many lit. Going on (`on`) is the same walk, and
     *  its time and its tries are added up. */
    function begin(lanterns = 0, on = false) {
        const first = phase === 'card';
        round += 1;
        if (!on) {
            spent = 0;
            tries = 0;
        }
        tries += 1;
        walk = make(lanterns);
        ended = 0;
        rule = { who: null, at: Infinity };
        nextAt = lanterns ? t + 0.5 : -Infinity;
        watchedAt = Infinity;
        throatAt = t + 2;
        nudge = { who: null, from: -Infinity, until: -Infinity };
        stepSaid = -Infinity;
        creakAt = t + 3;
        caption = { words: '', left: 0 };
        turnedFrom = null;
        if (el.veil) el.veil.classList.remove('is-down');
        look.reset();
        look.zoomTo(1);
        look.set(walk.me.yaw, 0);
        lastYaw = look.state.yaw;
        letGo();
        if (first) audio.setMode(mode);
        else audio.wake();
        phase = 'playing';
        audio.silence({ held: false, over: false });
        hud.setSound(audio.isOn());
        card.close();
        hud.show(true);
        if (!mobile) look.lock();
    }

    function pause() {
        if (phase !== 'playing') return;
        phase = 'paused';
        letGo();
        look.reset();
        hud.show(false);
        prompt = '';
        audio.silence({ held: true, over: false });
        freeMouse();
        card.open(WORDS.paused);
    }

    function resume() {
        phase = 'playing';
        audio.silence({ held: false, over: false });
        card.close();
        hud.show(true);
        if (!mobile) look.lock();
    }

    function freeMouse() {
        if (doc.pointerLockElement && doc.exitPointerLock) doc.exitPointerLock();
    }

    function finish() {
        phase = 'over';
        hud.show(false);
        prompt = '';
        look.reset();
        freeMouse();
        if (walk.phase === 'home') {
            card.open(WORDS.home, { premise: WORDS.homeIn(timeWords(spent), tries) });
            return;
        }
        // (Their rule has just been told them.)
        told.add(walk.by);
        const A = WORDS.again;
        card.open({ ...WORDS.caught[walk.by], eyebrow: WORDS.count(walk.leg), button: walk.leg ? A.on : A.button, other: walk.leg ? A.other : '' });
    }

    /** It has just ended, one way or the other. */
    function end() {
        phase = 'ending';
        ended = 0;
        spent += walk.time;
        look.zoomTo(1);
        // (Home, they have one more thing to be told.)
        if (walk.phase !== 'caught') return;
        hud.show(false);
        prompt = '';
        audio.cut();
        turnedFrom = { yaw: look.state.yaw, pitch: look.state.pitch };
        look.reset();
        // (Its own cry is over before the dark is, and the old one is not.)
        const cry = pick(OWN[walk.by].face);
        say(cry, null);
        if (cry !== 'shriek') say('shriek', null, { after: 0.45, level: 0.75 });
        hud.say(WORDS.caught[walk.by].title);
    }

    // ---- A frame ----------------------------------------------------------------------

    /** The view is taken: round to a face, which comes nearer, and then
     *  every light goes. */
    function stageCaught() {
        const k = Math.min(1, ended / CAUGHT.dark);
        const at = view.confront(walk, CAUGHT.from + (CAUGHT.to - CAUGHT.from) * (still ? 1 : k));
        const s = still ? 1 : Math.min(1, ended / CAUGHT.turn);
        const turn = Math.atan2(Math.sin(at.yaw - turnedFrom.yaw), Math.cos(at.yaw - turnedFrom.yaw));
        const shake = still ? 0 : 0.008 * (1 - k * 0.6);
        look.set(
            turnedFrom.yaw + turn * s + Math.sin(ended * 71) * shake,
            turnedFrom.pitch + (at.pitch - turnedFrom.pitch) * s + Math.sin(ended * 83 + 1) * shake
        );
        const dark = ended >= CAUGHT.dark;
        stage.setTorch(!dark, CAUGHT.dim);
        stage.setSway(beamOnto(CAUGHT.to, rules));
        if (dark && el.veil && !el.veil.classList.contains('is-down')) {
            el.veil.classList.add('is-down');
            audio.cut();
            say('click', null);
        }
        if (ended >= CAUGHT.card) finish();
    }

    /** Whoever is keeping a light on the smile, or walking about with the
     *  one with no eyes coming, is told so while they are doing it: a rule
     *  read once, before there was anybody to use it on, is not a rule
     *  anybody has. After a few times they are left to it. */
    function stepNudge() {
        if (phase !== 'playing') return;
        const { smile, blind } = walk.figures;
        const wrong = {
            smile: smile.mode === 'coming' && smile.lit && smile.heat > 0.15 && gapOf(walk, smile) < 12,
            blind: blind.mode === 'coming' && blind.mind === 'hunt' && gapOf(walk, blind) < 8 && walk.me.pace > 0.3
        };
        if (nudge.who && wrong[nudge.who] && t < nudge.until) nudge.until = t + NUDGES.stays;
        // (Told to stay still, and off they go: the next thing said is why not.)
        if (t < nudge.until && !(nudge.who === 'stay' && wrong.blind)) return;
        for (const who of ['blind', 'smile']) {
            if (!wrong[who] || nudged[who] >= NUDGES.most || (nudge.who === who && t - nudge.from < NUDGES.again)) continue;
            nudged[who] += 1;
            told.add(who);
            nudge = { who, from: t, until: t + NUDGES.stays };
            return;
        }
    }

    /** What to do next, in one line. */
    function promptNow() {
        if (phase === 'ending' && walk.phase === 'home') return ended > HOME.turn && !walk.watched ? WORDS.behind : '';
        if (phase !== 'playing') return '';
        if (t < nudge.until) return WORDS.nudge[nudge.who];
        if (rule.who && t > rule.at && t < rule.at + 6.5) return WORDS.rules[rule.who];
        const { lantern, me, leg } = walk;
        if (walk.dark && walk.dark.out && walk.show) return WORDS.dark;
        if (!lantern) return walk.show || walk.legTime > 24 ? '' : WORDS.back;
        if (lantern.ready || !lantern.glow) return '';
        if (tries === 1 && !leg && walk.time < 6) return mobile ? WORDS.walkTouch : WORDS.walk;
        const side = sideOf(earOf(from(lantern.x, 1, lantern.z), listener(), S).bearing);
        if (t - nextAt < 6 && t >= nextAt && leg) return WORDS.next(leg, side);
        if (!leg && walk.time < 13) return WORDS.find(side);
        // And again now and then, for somebody who has lost it, when there is
        // nothing nearer to think about.
        const far = Math.hypot(lantern.x - me.x, lantern.z - me.z) > 6;
        return walk.legTime > 25 && Math.floor(walk.legTime / 8) % 3 === 0 && far && nearestOf(walk) > 8 ? WORDS.find(side) : '';
    }

    function frameHud(delta) {
        const next = promptNow();
        if (next !== prompt) {
            prompt = next;
            hud.setPrompt(prompt);
        }
        caption.left = Math.max(0, caption.left - delta);
        hud.setCues({ glints: {}, caption: phase === 'playing' && caption.left > 0 && settings().cues ? caption.words : '' });
        const { lantern, me } = walk;
        const shown = phase === 'playing' && Boolean(lantern && lantern.ready);
        const { camera } = stage;
        const spot = shown ? screenSpot({ x: lantern.x, y: W.lantern.high, z: lantern.z }, { x: me.x, y: eye(), z: me.z },
            { yaw: look.state.yaw, pitch: look.state.pitch }, zoomedFov(fovFor(camera.aspect || 1.6, rules.lens), look.state.zoomNow), camera.aspect || 1.6) : null;
        hud.setFeed(shown ? lantern.progress : 0, { ready: shown, invite: shown, spot, words: WORDS.ring });
        const act = el['act-btn'];
        const wanted = shown ? 'Light' : 'Walk';
        if (act && wanted !== label) {
            label = wanted;
            act.textContent = wanted;
            act.setAttribute('aria-label', shown ? 'Hold to light the lantern' : 'Hold to walk forward');
        }
    }

    function frameSound(gust) {
        audio.listen(look.state.yaw, look.state.pitch);
        const F = rules.fire.at;
        const fire = from(F.x, F.y, F.z);
        audio.moveFire(fire);
        const off = Math.hypot(...fire);
        const gap = nearestOf(walk);
        const caught = walk.phase === 'caught';
        const waiting = phase === 'card' || phase === 'over';
        // THE CRICKETS KNOW. They stop when anything is anywhere near.
        const hush = Number.isFinite(gap) ? Math.max(0, Math.min(1, (17 - gap) / 4)) : 0;
        audio.bed({
            fuel: W.fuel, wind: 0.32, gust, rain: 0, hush: walk.show || walk.phase === 'home' ? 1 : hush,
            drawn: 1 - (3 / Math.max(3, off)) ** 0.8, off: caught || waiting, sudden: caught
        });
        const dread = phase === 'playing' ? dreadOf(walk) : 0;
        audio.score({
            dread, depth: Math.min(0.85, 0.15 + walk.leg * 0.14 + Math.min(0.1, walk.legTime / 200)), heard: 1,
            off: phase !== 'playing' || !settings().score, sudden: caught
        });
        if (phase !== 'playing' || !audio.hears()) return;
        if (t >= popAt) {
            if (popAt > 0 && off < 14) say('pop', fire);
            popAt = nextPop(t, W.fuel, rng, S.bed.fire.pops);
        }
        // Its handle, in the wind: there is a way to it with the eyes shut.
        if (t >= creakAt) {
            const { lantern } = walk;
            if (lantern && lantern.glow) say('creak', from(lantern.x, W.lantern.high, lantern.z), { level: 0.7, pitch: 1.5 });
            creakAt = t + 4.5 + rng() * 3;
        }
        // One that has a light kept on it does not stand there in silence.
        for (const one of Object.values(walk.figures)) {
            const { held } = OWN[one.who];
            if (!held.length || !one.lit || one.mode === 'away' || one.mode === 'watching' || t - spoke[one.who] < murmurIn || gapOf(walk, one) > 11) continue;
            spoke[one.who] = t;
            murmurIn = 3.2 + rng() * 3;
            say(pick(held), from(one.x, 1.5, one.z), { level: 0.8 });
        }
        // The one with no eyes is always to be heard, wherever it is.
        const { blind } = walk.figures;
        if (blind.mode === 'coming' && t >= throatAt) {
            const at = from(blind.x, 1.5, blind.z);
            say('throat', at, { level: 0.9, pitch: blind.mind === 'hunt' ? 1.2 : 0.95 });
            if (rng() < 0.3) write(WORDS.captions.throat, at, 1.6);
            throatAt = t + (blind.mind === 'hunt' ? 0.9 : 2 + rng() * 1.6);
        }
        if (Object.values(walk.figures).some((one) => one.mode === 'coming' && gapOf(walk, one) === gap) && gap < S.heart.from) {
            if (t >= beatAt) {
                const heart = heartOf(gap, S.heart);
                say('heart', null, { level: heart.level });
                beatAt = t + heart.every;
            }
        } else beatAt = 0;
    }

    function frame(delta) {
        const running = phase !== 'paused';
        // Their voices are made while there is a card to read, one a frame,
        // and the rest of them now and then if nobody read it.
        if (phase === 'card' || t >= warmAt) {
            warmAt = S.cries.warm() ? t + 0.4 : Infinity;
        }
        if (running) t += delta;
        look.update(delta);
        look.takePresses();
        // The hand is a little behind the eye.
        const rate = delta > 0 ? Math.atan2(Math.sin(look.state.yaw - lastYaw), Math.cos(look.state.yaw - lastYaw)) / delta : 0;
        lastYaw = look.state.yaw;
        const lag = still ? 0 : Math.max(-0.07, Math.min(0.07, -rate * 0.03));
        const ease = 1 - Math.exp(-9 * delta);
        const pace = walk.me.gone / W.me.stride * Math.PI;
        const bob = still || phase !== 'playing' ? 0 : Math.min(1, walk.me.pace / W.me.pace);
        sway = { x: sway.x + (lag + Math.sin(pace) * 0.007 * bob - sway.x) * ease, y: sway.y + (Math.sin(pace * 2) * 0.005 * bob - sway.y) * ease };

        if (phase === 'playing') {
            const act = look.state.act;
            // One button on a phone: it walks, and at the lantern it lights.
            const ready = Boolean(walk.lantern && walk.lantern.ready);
            const walks = mobile && act && !ready;
            const events = stepWalk(walk, { yaw: look.state.yaw, pitch: look.state.pitch, sway }, {
                forward: (held.ahead || walks ? 1 : 0) - (held.back ? 1 : 0),
                side: (held.right ? 1 : 0) - (held.left ? 1 : 0),
                act: act && ready
            }, delta);
            hear(events);
            stepNudge();
            if (walk.phase !== 'walking') end();
        } else if (phase === 'ending') {
            ended += delta;
            if (walk.phase === 'home') hear(stepWalk(walk, { yaw: look.state.yaw, pitch: look.state.pitch, sway }, {}, delta));
        }

        const { me } = walk;
        const gust = Math.max(0, Math.sin(t * 0.23) + Math.sin(t * 0.37 + 1) - 0.9) / 1.1;
        const wind = { wind: 0.32, gust, rain: 0, cloud: 0.1 };
        const lamps = view.show(walk, t, { still });
        const shimmer = fireView.update(t, W.fuel, { still, gust, drawn: 0 });
        woodsView.blow(running ? delta : 0, wind, { still });
        stage.blowClouds(running ? delta : 0, wind.wind, { still });
        stage.setFire(W.fuel, { shimmer, dip: 0 });
        stage.setBrands(lamps);
        stage.setTorch(walk.torch.on, walk.torch.share);
        stage.setSway(sway);
        emberView.update(t, running ? delta : 0, { fuel: W.fuel, gust, drawn: 0, still });
        // (The game's dust is round the seat. The walk has its own.)
        air.update(t, { yaw: 0, pitch: 0, torch: false, fuel: W.fuel }, { still, rain: 0, gust, delta: running ? delta : 0, bats: 0 });
        if (phase === 'ending' && walk.phase === 'caught') stageCaught();
        else if (phase === 'ending' && (walk.watched >= HOME.look || ended >= HOME.most)) finish();

        aimCamera(stage.camera, look.state.yaw, look.state.pitch);
        stage.setZoom(look.state.zoomNow);
        stage.camera.position.set(me.x, eye() + Math.abs(Math.sin(pace)) * 0.022 * bob, me.z);
        trees.update(me, look.state, stage.camera);
        // The sky is no nearer for having walked toward it.
        for (const far of [stage.sky, stage.stars, stage.horizon && stage.horizon.group]) {
            if (far) far.position.set(me.x, eye(), me.z);
        }
        frameHud(delta);
        frameSound(gust);
        hud.update(delta);
        stage.draw(delta);
    }

    /** Everything that is ever drawn, drawn once, so that the first sight of
     *  one of them does not wait on a shader. The first of them has to have
     *  been made for that, and the others are made meanwhile. */
    async function warm() {
        await view.first();
        Object.assign(walk.her, { mode: 'waiting', x: 0, z: -5, look: 1 });
        for (const one of walk.lanterns) Object.assign(one, { lit: true, level: 1 });
        view.early.visible = true;
        frame(0);
        view.early.visible = false;
        walk = make();
    }

    look.set(walk.me.yaw, 0);
    lastYaw = look.state.yaw;

    return {
        frame, live, warm,
        open: () => card.open(WORDS.start, { start: true }),
        back: (name) => card.back(name === 'walk-help' ? 'help' : name),
        unlocked: () => pause(),
        hide: () => pause(),
        state: () => ({
            phase, unmade: S.cries.left(), walk: walk.phase, by: walk.by, leg: walk.leg, time: walk.time, gap: nearestOf(walk), me: { x: walk.me.x, z: walk.me.z },
            figures: Object.fromEntries(Object.values(walk.figures).map((one) => [one.who, one.mode])), tries, spent,
            progress: walk.lantern ? walk.lantern.progress : 1, torch: { on: walk.torch.on, share: walk.torch.share },
            prompt, caption: caption.left > 0 ? caption.words : '', card: card.isOpen(), triangles: view.triangles()
        }),
        walk: () => walk
    };
}
