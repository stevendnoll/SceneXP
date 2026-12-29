// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * walkplay.js - the walk, played (2026-12-24): what is held,
 * heard and written while walk.js decides what happens and walkview.js draws
 * it. See walk.js for what it is and why.
 *
 * main.js builds the woods and hands it the whole frame. The settings and how to play are the page's own
 * cards, opened from this one's and closed back to it (`side`, `back`).
 *
 * THE FIRST CARD IS NOT ONE (2026-12-25). It is black, with a button that
 * says "Turn on your flashlight", and the first ten seconds are what the
 * button does (opening.js). The name of the game comes after them. The press
 * is also what lets a browser make a sound.
 *
 * TO LEAVE THE PAGE IS TO LOOK AWAY (walk.js `lookAway`). It stops for them,
 * as it always did, and the tab says that she moved. FROM THE PAUSE AS WELL:
 * with the mouse in the game's hands, Escape is how anybody gets to another
 * tab, so that is where most of them will leave from.
 *
 * THREE WAYS IN. The mouse looks, W, A, S and D walk, and
 * the left button lights the lantern. The keys alone will do: the arrows
 * look and Space lights it. On a phone a stick walks and a slider turns, and
 * the lantern lights while it is looked at (thumbs.js).
 *
 * THE EAR GOES WITH THE VISITOR. audio.js has the listener in one place, so
 * every sound is given to it by where it is FROM THE VISITOR, and the fire
 * is moved the same way: it dies away behind whoever walks off from it. IN THE
 * CABIN the rain is on the roof and not on them, and there are boards
 * underfoot (cabinvoices.js).
 *
 * IT IS ALL TAPED (tape.js), where everybody was and what was heard, so that
 * the end of it can be seen again from a tree and handed on (walkshare.js).
 * That is drawn by the same `draw` that draws the walk.
 *
 * THE WEATHER is walkweather.js's, drawn by walkair.js, and heard here. The
 * lightning is the game's own (stormview.js). How bright it is in a frame is
 * asked of it first, and told to the walk, since a flash is a light.
 *
 * EVERYTHING HEARD OF THEM IS WRITTEN TOO, for a visitor without the sound,
 * if their settings ask for it.
 */

import { createWalk, stepWalk, stepAfter, walkRules, gapOf, asideOf, reachesIn, nearestOf, dreadOf, lookAway, isTitle, isRun, tripOf, firstTrip, WALK } from './walk.min.js';
import { pointAt } from './woods.min.js';
import { createVoiceMaker } from './voicemaker.min.js';
import { createWalkView } from './walkview.min.js';
import { createWalkAir } from './walkair.min.js';
import { createTreeCull } from './walktrees.min.js';
import { OWN, MURMURS, createAnswer, createPick } from './walkvoices.min.js';
import { cueOf, earOf, heartOf, nextPop } from './sound.min.js';
import { keyBelongsElsewhere } from './look.min.js';
import { screenSpot, fovFor, zoomedFov, aimCamera } from './stage.min.js';
import { beamOnto } from './light.min.js';
import { isLookedAt } from './thumbs.min.js';
import { createTape } from './tape.min.js';
import { createWalkShare } from './walkshare.min.js';
import { heldAt } from './bodyview.min.js';
import { createFingers } from './fingers.min.js';
import { stepOf, gaitOf, RUNS } from './footfall.min.js';
import { overRain } from './weathervoices.min.js';
import { createEyes, stepEyes } from './fog.min.js';
import { inCabin } from './cabin.min.js';
import { createPromoCard } from '../../shared/js/promo-1.0.0.min.js';

export { walkRules };

const DEG = Math.PI / 180;
const WALK_KEYS = { KeyW: 'ahead', KeyS: 'back', KeyA: 'left', KeyD: 'right' };
const SOUNDS = [['speakers', 'Speakers'], ['headphones', 'Headphones'], ['none', 'Off']];

/** How being caught goes, in seconds: a face, then no light, then a card. IT
 *  IS ALL THERE IS TO SEE (`zoom`, Steve, 2026-12-26: "even larger / more
 *  zoomed-in"), and most of that is at once: it is on them, and then closer.
 *  Less of it on a phone held upright, where the sides would be cut off. */
export const CAUGHT = Object.freeze({ turn: 0.13, dark: 1.15, card: 2.9, from: 0.62, to: 0.42, dim: 0.13, zoom: Object.freeze([2, 2.6]) });
/** How far in that is, in a picture `aspect` wide for its height. */
export const zoomOn = (aspect) => CAUGHT.zoom[0] + (CAUGHT.zoom[1] - CAUGHT.zoom[0]) * Math.max(0, Math.min(1, (aspect - 0.6) / 0.8));
/** A view that has stopped, in seconds: how long it takes to come to rest, and
 *  how often it is drawn after that. */
const STOPPED = { rests: 1, every: 0.5 };
/** SHE MOVED, on the tab: so long after they left that they may see it change,
 *  in milliseconds. And how far down the view is tipped when they are back,
 *  so that her face is above what is written: a little, and the flashlight is
 *  held up to her face besides (`faced`), or it was on her chest and what
 *  there was to see was in the dark. */
const AWAY = { tab: 2000, pitch: -0.05 };
/** What she sounds like in the first ten seconds (opening.js): a good way
 *  off, and then in their face. */
const OPENING = { sob: 0.55, scream: ['howl'] };
/** And how getting home does: when they are told to look round, how long
 *  after the last breath they are told again, how long the black is before
 *  there is a card on it, and how long to wait whatever happens. */
const HOME = { turn: 1.7, again: 2.4, dark: 1.5, most: 24 };

/** How long after her hand is gone they may be told to look behind them. */
const BEHIND = 4;

/** THE WEATHER, HEARD. Thunder is late by how far off it is (`sound`, meters a
 *  second), and is overhead inside `near`. Leaves go by behind them on some
 *  gusts (`chance`), and not `again` for so many seconds. */
const WEATHER = { sound: 343, near: 200, high: 20, chance: 0.5, again: 12 };

export const WORDS = Object.freeze({
    // One line and a button, on black. (Its title is there to be read out.)
    start: {
        title: 'Five Lanterns', premise: 'Meant to frighten. Expect sudden loud sounds, flickering light, and lightning.',
        button: 'Turn on your flashlight', other: 'Begin without sound'
    },
    // What is written over the black, once she has been met.
    name: { title: 'Five Lanterns', goal: 'Light all five. Get back to the cabin.' },
    paused: { title: 'Paused', premise: 'Everything out there has stopped, for as long as you stay on this page.', button: 'Resume', other: 'Start over' },
    away: { tab: 'She moved', title: 'You looked away', premise: 'She moves only in the dark, and it is dark when you leave this page.', button: 'Keep playing' },
    caught: {
        her: { title: 'She reached you', premise: 'She moves only in the dark. If you hear breathing, turn around and keep your light on her.' },
        smile: { title: 'The smile reached you', premise: 'It moves only in the light. Turn your flashlight away from it, and it stops. Then walk around it.' },
        blind: { title: 'It heard you', premise: 'It has no eyes, so your light does nothing. It moves only when you do. Stand still and it stops. Wait a moment longer, and it leaves, for a while.' },
        // (Whichever of them it was. On the last of the way they are all one.)
        run: { title: 'They caught up with you', premise: 'Once your flashlight is dead, only the cabin is safe. Run straight for the light in its doorway. Do not stop, and do not look back.' }
    },
    // (Not "share": this is somewhere to look, and it is shared from there.)
    watch: { caught: 'See what the trail camera saw', home: 'See what the trail camera saw', close: 'See your closest call' },
    again: { button: 'Try again', on: 'Go on from the last lantern', other: 'Start over' },
    home: { eyebrow: 'All five lanterns', title: 'You made it back', button: 'Walk it again' },
    homeIn: (time, tries) => `Two of them stopped at the door. The third was already inside. It took ${time}${tries > 1 ? `, and ${tries} tries` : ''}.`,
    count: (n) => (n ? `${n} of 5 lanterns lit` : 'No lanterns lit'),
    // WHAT TO DO IS THE FIRST LINE, AND SHORT, and why is the second, which
    // is written smaller (hud.js `setPrompt`). Steve, 2026-12-24: "I don't
    // usually read the helper text on the screen because it is too small and
    // I don't always notice it." It was a sentence and then the thing to do.
    walk: 'Walk to the small light.\nW, A, S and D walk. The mouse or the arrow keys look.',
    walkTouch: 'Walk to the small light.\nThe left stick walks. The right slider turns.',
    turn: 'Look behind you.\nMove the mouse, or press B.',
    turnTouch: 'Look behind you.\nUse the right slider, or press Behind.',
    find: (side) => `Walk to the small light.\nIt is ${side}.`,
    next: (n, side) => `Find the next lantern.\n${n} of 5 lit. It is ${side}.`,
    rules: {
        her: 'Keep your light on her.\nShe moves only in the dark.',
        smile: 'Keep your light off it.\nIt moves only in the light.',
        // (Not to stand still: whoever did as they were told the moment it
        // was out there never saw it come. That is said when it is near.)
        blind: 'Listen for it.\nIt has no eyes. It moves only when you do.'
    },
    // Said at the moment somebody is doing the one thing they should not.
    nudge: {
        smile: 'Turn your light away.\nIt moves only in the light.',
        blind: 'Stand still.\nIt moves only when you do.',
        // And said to somebody who is doing it, so that they know it is
        // working, and when it is over.
        stay: 'Stay still.\nIt has stopped, and it will leave.',
        go: 'You can walk on.\nIt is leaving.'
    },
    dark: 'The lanterns are going out.',
    // Said, for whoever cannot see the button change.
    sound: { on: 'Sound on', off: 'Sound off' },
    back: 'Get back to the cabin.\nThat light is its open door.',
    // THE WAY HOME (homeward.js).
    run: 'Run to the cabin.\nNothing holds them back now.',
    behind: 'Look behind you.',
    counting: 'Count them.',
    ring: { idle: 'Hold to light it', filling: 'Keep holding' },
    ringTouch: { idle: 'Look right at it', filling: 'Keep looking at it' },
    captions: {
        step: { her: 'Footsteps', smile: 'It is closer', blind: 'Bare feet' },
        // WHAT IS HEARD, AND NOT WHAT IS SEEN, or what it is about to mean.
        // (Steve, 2026-12-25. They said "She is there" and "Every sound
        // stops" to whoever was about to find that out.)
        voices: {
            gasp: 'A gasp', moan: 'Moaning', sob: 'Sobbing', whisper: 'Whispering', wail: 'Screaming', howl: 'Screaming', drawn: 'Screaming', broken: 'Screaming',
            giggle: 'Giggling', hum: 'Humming', slurp: 'A wet breath', cackle: 'Laughter', squeal: 'Squealing', mimic: 'Screaming',
            croak: 'Croaking', rasp: 'Rasping', sniff: 'Sniffing', bellow: 'A bellow', retch: 'Retching'
        },
        breath: 'Breathing', heard: 'It heard you', shown: 'Something walks by', listen: 'It is listening', throat: 'Clicking',
        falter: 'Your flashlight goes out', gone: 'She is not there', gutter: 'A lantern goes out', fled: 'Something runs', lit: 'The lantern is lit',
        dead: 'Your flashlight dies', run: 'One of them is running behind you, and there is one on each side',
        ran: 'All of them are running', crossing: 'Someone walks past the light',
        watched: 'Two of them stand outside the door', slam: 'The door slams shut', fireout: 'The fire goes out', turned: 'It is in the cabin with you',
        echo: 'A footstep', hand: 'Fingers close over your flashlight',
        rain: 'Rain', pours: 'Heavy rain', thunder: 'Thunder', leaves: 'Blowing leaves',
        snap: 'A twig snaps', pace: 'Footsteps, in time with yours', dash: 'Something runs',
        // (Said, and not shown: they are in the picture.)
        seen: ['Lightning. She is standing in front of you, a long way off', 'Lightning. She is close', 'Lightning. She is not there'],
        blinked: ['Your flashlight stutters. She is standing in front of you', 'She is closer', 'She is right in front of you', 'She is not there'],
        stood: 'Lightning. Someone is standing between the trees',
        shape: { stands: 'Someone is standing in the fog, a long way off', paces: 'Someone is walking beside you, a long way off in the fog', goes: 'Someone is walking away into the fog' },
        prints: 'There are bare footprints on the wet ground, going to the cabin'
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
function createCard(doc, { signal, side, home }) {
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
    // (How many are lit is over the title, and is read out with the rest.)
    card.setAttribute('aria-describedby', 'walk-eyebrow walk-premise');
    const box = make('div', 'nm-card');
    const eyebrow = make('p', 'nm-eyebrow');
    eyebrow.id = 'walk-eyebrow';
    const title = make('h2', 'nm-title');
    title.id = 'walk-title';
    const premise = make('p', 'nm-premise');
    premise.id = 'walk-premise';
    const actions = make('div', 'nm-actions nm-stack');
    const first = make('button', 'nm-primary nm-begin');
    first.type = 'button';
    const other = make('button', 'nm-quiet');
    other.type = 'button';
    const watch = make('button', 'nm-quiet');
    watch.type = 'button';
    actions.appendChild(first);
    actions.appendChild(watch);
    actions.appendChild(other);
    const options = make('div', 'nm-options');
    const option = make('div', 'nm-option');
    option.setAttribute('role', 'radiogroup');
    option.setAttribute('aria-label', 'Sound');
    option.appendChild(make('p', 'nm-label', 'Sound'));
    const row = make('div', 'nm-levels nm-levels-fit');
    let chosen = 'speakers';
    const inputs = {};
    for (const [value, name] of SOUNDS) {
        const label = make('label', 'nm-level');
        const input = make('input', '');
        input.type = 'radio';
        input.name = 'walk-sound';
        input.value = value;
        input.checked = value === chosen;
        input.addEventListener('change', () => { if (input.checked) chosen = value; }, { signal });
        inputs[value] = input;
        label.appendChild(input);
        label.appendChild(make('span', '', name));
        row.appendChild(label);
    }
    option.appendChild(row);
    option.appendChild(make('p', 'nm-help', 'Headphones are best here. You will want to know what is behind you.'));
    options.appendChild(option);
    // SOMEWHERE TO GO NEXT, for whoever made it back: one game by name, the card
    // every game here ends on (shared/js/promo-1.0.0.js, which says why a name
    // beats a directory, and which one). Not when they are caught, where what
    // to do next is to try again. Its picture loads when it is first seen.
    const next = make('div', 'nm-next');
    const onward = createPromoCard('lanterns', { doc });
    if (onward) {
        onward.id = 'walk-next-link';
        next.appendChild(onward);
    }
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
    for (const node of [eyebrow, title, premise, actions, options, next, more]) box.appendChild(node);
    card.appendChild(box);
    doc.body.appendChild(card);
    return {
        node: card, first, other, watch, out, onward, sound: () => chosen,
        /** `look` is `opening` or `away` for the two that are hardly a card.
         *  `watch` is what the button to the trail camera says, if there is
         *  one, and `lead` is whether that is the thing to do next. `sound`
         *  is how they are listening, on the one card it is chosen from, and
         *  `done` is whether that was all of it, and another game is offered. */
        open(words, { look = '', premise: said = null, watch: seen = '', lead = false, sound = null, done = false } = {}) {
            card.classList.toggle('is-opening', look === 'opening');
            card.classList.toggle('is-away', look === 'away');
            title.classList.toggle('sr-only', look === 'opening');
            other.classList.toggle('nm-plain', look === 'opening');
            other.classList.toggle('nm-quiet', look !== 'opening');
            if (sound) {
                chosen = sound;
                for (const [value, input] of Object.entries(inputs)) input.checked = value === sound;
            }
            eyebrow.textContent = words.eyebrow || '';
            eyebrow.classList.toggle('hidden', !words.eyebrow);
            title.textContent = words.title;
            premise.textContent = said || words.premise;
            first.textContent = words.button;
            other.textContent = words.other || '';
            other.classList.toggle('hidden', !words.other);
            watch.textContent = seen;
            watch.classList.toggle('hidden', !seen);
            // Exactly one is filled.
            for (const [button, filled] of [[first, !lead], [watch, lead]]) {
                button.classList.toggle('nm-primary', filled);
                button.classList.toggle('nm-quiet', !filled);
            }
            for (const [node, on] of [[options, Boolean(sound)], [next, done], [more, look !== 'away']]) {
                // (Not a class: only some of these have a rule for one.)
                node.hidden = !on;
                node.style.display = on ? '' : 'none';
            }
            card.classList.remove('hidden');
            const begin = lead ? watch : first;
            if (begin.focus) begin.focus();
        },
        /** Shut, and THE KEYS ARE THE WALK'S AGAIN, whichever button it was.
         *  (Some browsers leave the focus on a button that is hidden, and a
         *  key pressed inside a card is the card's: whoever began without
         *  sound, or started over, could not have walked.) */
        close() {
            card.classList.add('hidden');
            const now = doc.activeElement;
            if (now && now.blur && card.contains(now)) now.blur();
        },
        /** Put away while one of the page's own is up, and back as it was,
         *  with the focus on the button that opened that one. */
        aside() { card.classList.add('hidden'); },
        back(name) {
            card.classList.remove('hidden');
            const button = name === 'watch' ? watch : sides[name] || first;
            if (button.focus) button.focus();
        },
        isOpen: () => !card.classList.contains('hidden')
    };
}

/** The name of it, on black, over everything but a card. For the eye: it is
 *  said on the status line as well. */
function createSlate(doc) {
    const slate = doc.createElement('div');
    slate.className = 'nm-slate hidden';
    slate.id = 'walk-slate';
    slate.setAttribute('aria-hidden', 'true');
    for (const [name, words] of [['nm-slate-title', WORDS.name.title], ['nm-slate-goal', WORDS.name.goal]]) {
        const line = doc.createElement('p');
        line.className = name;
        line.textContent = words;
        slate.appendChild(line);
    }
    doc.body.appendChild(slate);
    let shown = false;
    return (on) => {
        if (on === shown) return;
        shown = on;
        slate.classList.toggle('hidden', !on);
    };
}

/**
 * The walk, with a card up and nothing begun. It is handed what the page has
 * built, `lit` is how many lanterns to begin with, and `opening` whether it
 * begins with her (a local address may skip it). `trip` is 'first' for the walk
 * that was the same every time, which only a local address asks for (trip.js).
 * Returns `{ frame(delta),
 * live(), unlocked(), hide(), returned(), state() }`: `live` is whether the
 * view is the visitor's, and `unlocked`, `hide` and `returned` are the mouse
 * having been let go, the page left, and somebody back on it. `pings` is what the
 * usage log is told (pings.js).
 */
export function installWalk({
    doc, stage, woods, woodsView, fireView, emberView, cabinView, storm, audio, hud, look, thumbs, rules, el, settings,
    mobile = false, still = false, seed = 1, lit = 0, opening = true, trip: asked = null, side = () => {}, home = '/', signal, maker = null, pings, rng = Math.random
}) {
    const W = WALK;
    const view = createWalkView(stage.scene, { mobile, W, maker });
    const weather = createWalkAir(stage.scene, rules, W, { mobile });
    const trees = createTreeCull(woodsView, rules.night.fog);
    const eyes = createEyes();
    const fingers = createFingers(stage.torch, W.hand);
    const voices = createVoiceMaker(rules.sound.cries);
    if (signal) signal.addEventListener('abort', () => {
        view.dispose();
        voices.dispose();
    });
    const slate = createSlate(doc);
    const card = createCard(doc, {
        signal, home,
        side(name) {
            if (phase === 'playing' || phase === 'ending') return;
            card.aside();
            side(name);
        }
    });
    const held = { ahead: false, back: false, left: false, right: false };
    let round = 0;
    // Whether her hand has been over their flashlight. Once is what it is worth,
    // so whoever is caught after it and goes on does not have it again.
    let handed = false;
    // (Nor is the first footstep too many, which is nobody.)
    let echoed = false;
    // (And nor is she in the lightning.)
    let stormed = false;
    let stuttered = false;
    // WHAT WAS DRAWN FOR THIS WALK (trip.js), which is the same one for whoever
    // is caught and goes on, and another for whoever begins again. And the
    // stretches there has been a breath and nobody on (feint.js).
    let trip = null;
    const fooled = new Set();
    const make = (from = 0, first = false, on = false) => {
        if (!from) handed = stormed = stuttered = false;
        if (!trip || (!on && round > 1)) {
            trip = asked === 'first' ? firstTrip(W) : tripOf(seed + round * 7919, W, trip);
            fooled.clear();
        }
        return createWalk(woods, rules, { seed: seed + Math.max(0, round - 1), W, from, trip, opening: first, hand: !handed, storm: !stormed, stutter: !stuttered, feint: !fooled.has(from), echoed, ready: view.ready, close: view.close });
    };
    let walk = make();
    // How long they have been at it, and in how many goes.
    let spent = 0;
    let tries = 0;
    // `card` before it begins, then `playing`, `paused`, `ending` and `over`.
    let phase = 'card';
    let t = 0;
    let ended = 0;
    let mode = 'none';
    // What the tab is called when nobody has left it, and the wait to change
    // it. `away` is whether she came while they were gone.
    const named = doc.title;
    let away = false;
    let renaming = null;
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
    const answer = createAnswer(pick, spoke);
    const said = [];
    // When her hand went, and when leaves may go by again.
    let handAt = -Infinity;
    let leavesAt = 0;
    let nextAt = -Infinity;
    // When the cabin's door shut on them. How near the run came, and whose
    // it was.
    let shutAt = null;
    let ran = Infinity;
    let ranFrom = null;
    let blackAt = Infinity;
    let caption = { words: '', left: 0 };
    let toldAt = -Infinity;
    let larger = 1;
    let stepSaid = -Infinity;
    let sway = { x: 0, y: 0 };
    // (As it is by itself, with nobody to be held up to.)
    let loose = sway;
    let lastYaw = 0;
    let prompt = '';
    let turnedFrom = null;
    // Whether the lantern in reach is being looked at, on a phone.
    let gazing = false;
    // How long the view has stood still under the pause card.
    let stopped = 0;
    // What is kept to be seen again, when it ended, and what is to be made
    // of it (reel.js).
    const tape = createTape();
    let endedAt = 0;
    let result = null;
    let faltered = false;

    const eye = () => rules.seat.eyeHeight;
    /** A place, from the visitor, as the ear is told it. */
    const from = (x, y, z, me = walk.me) => [x - me.x, y, z - me.z];
    const listener = () => ({ x: 0, y: eye(), z: 0, yaw: look.state.yaw });
    const S = rules.sound;

    function say(voice, at, options = {}) {
        const { pitch = 1, pan = null, ...rest } = options;
        const cue = cueOf(voice, at, listener(), S, { rng, ...rest });
        if (!cue) return;
        // (The last few, for the tests to ask about.)
        said.push(voice);
        if (said.length > 300) said.shift();
        cue.rate *= pitch;
        if (pan !== null) cue.pan = pan;
        // (Taped whether or not their sound is on: a video of it has sound,
        // and is made without a word out of their speakers.)
        tape.hear([cue], t);
        if (audio.hears()) audio.play([cue]);
    }
    /** Everything stops sounding, on the tape as well. */
    function hush() {
        audio.cut();
        tape.hush(t);
    }

    /** Write what was heard, and which way it was. */
    function write(words, at = null, seconds = 2.4) {
        const side = at ? `, ${sideOf(earOf(at, listener(), S).bearing)}` : '';
        caption = { words: `${words}${side}`, left: seconds };
        hud.say(caption.words);
    }
    /** WHAT IS THERE TO BE SEEN IS NOT WRITTEN UNDER IT. It is said, for
     *  whoever cannot see it. */
    const tell = (words) => {
        toldAt = t;
        hud.say(words);
    };
    /** Whether there is room for a small thing to be written: ONE LINE IS READ
     *  OUT AT A TIME, and whatever is said after it is said instead of it. */
    const isQuiet = () => caption.left === 0 && t - toldAt > 1.6;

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

    /** How loud one of these is to be, for the rain there is over it. */
    const over = (voice) => overRain(voice, walk.sky.rain);

    /** Dry leaves, going over the ground behind them with the wind. */
    function scurry() {
        if (t < leavesAt || rng() > WEATHER.chance) return;
        leavesAt = t + WEATHER.again;
        const { toward } = rules.weather.wind;
        const { yaw } = look.state;
        // (Whichever side of that way they have their back to.)
        const across = toward + (Math.cos(yaw - toward - Math.PI / 2) > 0 ? -Math.PI / 2 : Math.PI / 2);
        const off = pointAt(across, 2.6 + rng() * 1.4);
        [-6, -2, 2, 6].forEach((along, i) => {
            const on = pointAt(toward, along);
            say('skitter', [on.x + off.x, 0.05, on.z + off.z], { after: i * 0.36, level: i % 3 ? 1 : 0.7 });
        });
        if (isQuiet()) write(WORDS.captions.leaves, [off.x, 0.05, off.z], 1.6);
    }
    /** A stroke of lightning, seen from the next frame, and its thunder. */
    function thunder({ bearing, side: hand, distance }) {
        storm.strike({ bearing, side: hand });
        walk.sky.bearing = storm.bearing();
        const near = distance < WEATHER.near;
        const spot = pointAt(bearing, near ? 24 : distance * rules.weather.thunder.share);
        const at = [spot.x, WEATHER.high, spot.z];
        say(near ? 'clap' : 'thunder', at, { after: distance / WEATHER.sound });
        if (isQuiet()) write(WORDS.captions.thunder, at, 1.6);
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
            case 'mine': say(inCabin(walk.me.x, walk.me.z, woods.cabin) ? 'boards' : 'mine', null, gaitOf(walk.me.steps, walk.me.pace / W.me.pace)); break;
            case 'step':
                // (AND IT LIMPS, walkview.js: every other foot is brought up to
                // the one before it, late, and with less of its weight on it.)
                if (event.who === 'blind' && !event.run && event.n % 2) say('stepBlind', at, { pitch: 0.92, level: 0.7, after: 0.09 });
                else say(stepOf(event.who, event.run), at, { pitch: event.run ? RUNS[event.who] || 1 : 1 });
                if (event.who === 'smile') say('teeth', at, { level: event.run ? 1 : 0.6, after: 0.04 });
                // (NEVER OVER HER BREATH, which is all the warning there is, and
                // for somebody who cannot hear it that is where it is.)
                if (t - stepSaid > 5 && event.gap < 12 && !isRun(walk) && !(caption && caption.words.startsWith(C.breath))) {
                    stepSaid = t;
                    write(C.step[event.who], at);
                }
                break;
            case 'breath':
                // (Hers, or in the cabin the breath of something bigger. AND
                // THAT IS KEPT FOR WHOEVER IS IN THERE: it is not in a video.)
                if (event.who === 'blind') tape.stop();
                // (Louder the harder it rains. In the cabin that is on the roof.)
                say('breath', at, { level: event.who === 'blind' ? 1 : over('breath'), pitch: event.who === 'blind' ? 0.78 : 1 });
                write(C.breath, at, 2);
                if (event.who === 'blind') {
                    say('sniff', at, { after: 1.5, level: 0.9 });
                    break;
                }
                // (A breath and nobody there sounds the same and is written the
                // same, or it would be known for what it is.)
                if (event.nobody) fooled.add(walk.leg);
                // (Everybody has the opening. It is nobody's closest call.)
                else if (!walk.opening) tape.note('breath', 'her', event.gap, t);
                break;
            case 'out':
                // The other two are learned on sight. This one is to be
                // heard, and known about, before it hears.
                if (event.who === 'blind') teach('blind', 1.2);
                break;
            case 'found':
                // A light has come onto one of them, and it is heard to know.
                {
                    const mouth = from(event.x, 1.5, event.z);
                    if (walk.opening) {
                        // FAR OFF SHE IS HARDLY HEARD, and then there is the one
                        // scream. (Loud from its first moment: it is cut short.)
                        const near = event.gap < 4;
                        spoke.her = t;
                        say(near ? pick(OPENING.scream) : 'sob', mouth, { level: near ? 1 : OPENING.sob });
                        break;
                    }
                    const cries = answer(event.who, event.gap, t);
                    for (const { voice, ...how } of cries) say(voice, mouth, how);
                    if (cries.length) write(C.voices[cries[0].voice], at, 1.6);
                }
                if (!event.shown) tape.note('found', event.who, event.gap, t);
                if (!event.shown) teach(event.who, event.who === 'her' ? 2.5 : 0.4);
                break;
            case 'heard':
                say('throat', at, { level: 1.1, pitch: 1.22 });
                if (!event.shown && event.gap < 6) say(pick(OWN.blind.close), at, { level: 0.5 });
                write(event.shown ? C.shown : C.heard, at);
                if (!event.shown) tape.note('heard', 'blind', event.gap, t);
                break;
            case 'listen':
                say('throat', at, { level: 0.9, pitch: 0.88 });
                if (event.gap < 3) say('breath', at, { level: 0.8 * over('breath'), pitch: 0.8, after: 0.9 });
                if (event.gap < 5) write(C.listen, at);
                throatAt = t + 2.4;
                if (!event.shown) reassure('stay', event);
                break;
            case 'leaves': reassure('go', event); break;
            case 'sputter': say('fizz', null, { level: 0.6 }); break;
            case 'falter':
                say('fizz', null);
                say('click', null, { after: 0.05 });
                tell(C.falter);
                faltered = true;
                break;
            // ONE MORE STEP THAN THEY TOOK, whoever it was.
            case 'echo':
                echoed = true;
                say('extra', at, { pitch: 0.94 });
                write(C.echo, at);
                break;
            // THE WEATHER (walkweather.js).
            case 'gust': if (event.alone) scurry(); break;
            // (On the way home there is something else to be said: the footprints.)
            case 'rain': if (!walk.prints) write(event.heavy ? C.pours : C.rain); break;
            // THERE IS NEVER NOTHING (stir.js).
            case 'snap':
                say('snap', nearer(at, 7), { level: 0.9 });
                write(C.snap, at, 1.6);
                break;
            case 'pace':
                say('extra', at, { pitch: 0.96, level: 0.9 });
                if (event.first) write(C.pace, at, 2);
                break;
            case 'dash':
                say('stepRun', at, { level: 0.75 });
                if (event.first) write(C.dash, at, 1.6);
                break;
            // SOMEBODY LAUGHING, WITH NOBODY THERE (walkvoices.js `MURMURS`).
            case 'murmur': {
                const one = MURMURS.find(({ name }) => name === event.name);
                const { voice, pitch, level, again, words } = one;
                say(voice, from(event.x, 1.5, event.z), { pitch, level });
                if (event.second) say(voice, from(event.second.x, 1.5, event.second.z), { pitch: again.pitch, level, after: again.after });
                // (Not over what they have just been told. Over the leaves, yes.)
                if (t - toldAt > 1.6) write(C.voices[words], at, 1.8);
                break;
            }
            case 'stood': tell(C.stood); break;
            // (Said when there is nothing else to be, and NOT COUNTED AS SAID: it is
            // nobody, and whatever is heard next is still to be written.)
            case 'shape': if (isQuiet()) hud.say(C.shape[event.how]); break;
            case 'stroke': thunder(event); break;
            // SHE IS IN THE LIGHTNING (strikes.js): far off, and then close,
            // which is loud, and then not.
            case 'seen':
                stormed = true;
                if (event.there && event.count === 1) {
                    const voice = answer.scream(t);
                    say(voice, from(event.x, 1.5, event.z), { level: 1 });
                    write(C.voices[voice], at, 1.6);
                }
                tell(C.seen[event.there ? event.count : 2]);
                break;
            // THE FLASHLIGHT STUTTERS (stutter.js), and there is only the click
            // of it, and her: seen, and heard, and screaming, and gone.
            case 'blink':
                say('fizz', null, { level: event.count ? 0.5 : 0.8 });
                say('click', null, { level: 0.8 });
                break;
            case 'blinked':
                stuttered = true;
                say('click', null);
                if (event.there && event.count) {
                    const voice = event.count === 1 ? pick(OWN.her.found) : answer.scream(t);
                    say(voice, from(event.x, 1.5, event.z), { level: event.count === 1 ? 0.8 : 1 });
                    if (event.count === 2) tape.note('stutter', 'her', event.gap, t);
                }
                tell(C.blinked[event.there ? event.count : 3]);
                break;
            case 'prints': tell(C.prints); break;
            case 'hand':
                handed = true;
                tell(C.hand);
                break;
            case 'finger': say('nail', null, { pitch: 1.06 - event.count * 0.05, level: (0.8 + event.count * 0.05) * over('nail') }); break;
            case 'covered': tape.note('hand', 'her', W.hand.back, t); break;
            case 'relit':
                // (Nobody pressed anything. It was let go of.)
                if (event.hand) {
                    handAt = t;
                    break;
                }
                say('click', null);
                if (event.gone) tell(C.gone);
                // (In the middle of the lightning there is more to come, and at
                // the end of it is the whole of it to be seen.)
                if (event.storm) {
                    if (event.storm > 1) tape.note('storm', 'her', 1.5, t);
                    faltered = false;
                    break;
                }
                // WHAT SHE DID WHILE IT WAS OUT is the best thing there is to
                // see again. (Gone from in front of them is as close as any.)
                if (faltered && !event.opening) tape.note('relit', 'her', event.gone ? 1.5 : gapOf(walk), t);
                faltered = false;
                break;
            case 'lit':
                pings.ping('lantern-lit', { seconds: walk.time, saved: event.count });
                say('click', null);
                say('hiss', from(event.x, W.lantern.high, event.z));
                write(C.lit);
                break;
            case 'next': nextAt = t; break;
            case 'title':
                // SHE IS CUT OFF, in the middle of a scream, and it says what
                // it is with nothing to be heard but the storm. (The old shriek
                // came after that, over the black: Steve, 2026-12-25, "disjointed".)
                hush();
                hud.say(`${WORDS.name.title}. ${WORDS.name.goal}`);
                break;
            case 'opened': {
                // THEY WAKE. They are in the cabin, at its open door, turned to
                // the way they are going before there is any light to see it by.
                const { lantern } = walk;
                begun('begin-run');
                look.set(event.yaw, 0);
                lastYaw = look.state.yaw;
                tape.clear();
                // AND THERE IT IS, to be seen and to be heard.
                say('creak', from(lantern.x, W.lantern.high, lantern.z), { level: 1, pitch: 1.5 });
                creakAt = t + 3.5;
                break;
            }
            // SOMEBODY HAS GONE BY IN FRONT OF THE LIGHT (crossing.js).
            case 'crossing':
                say('loom', nearer(from(event.x, 1.2, event.z), 9), { level: 1 });
                tell(C.crossing);
                break;
            case 'gutter':
                say('hiss', nearer(from(event.x, W.lantern.high, event.z), 5), { level: 0.8 });
                if (event.count) say('knock', nearer(at, 9), { level: 0.8, pitch: 0.8 });
                write(C.gutter);
                break;
            case 'fled':
                for (let i = 0; i < 6; i++) say('stepRun', at, { after: i * 0.19, level: 0.85 - i * 0.12 });
                write(C.fled, at);
                break;
            // THE LAST OF THE LIGHT, a moment of nothing, and all of them.
            case 'dead':
                say('fizz', null);
                say('click', null, { after: 0.05 });
                for (const [who, voice, after] of [['her', 'wail', 0.3], ['smile', 'cackle', 0.75], ['blind', 'bellow', 1.15]]) {
                    const one = walk.figures[who];
                    if (one.mode === 'running') say(voice, from(one.x, 1.5, one.z), { after, level: 0.9 });
                }
                // (There is not always room for one on each side.)
                hud.say(`${C.dead}. ${event.sides === 2 ? C.run : C.ran}.`);
                break;
            case 'home':
                // (The last of the run is what there is to see again.)
                if (ran < Infinity) tape.note('run', ranFrom, ran, t - 1.5);
                break;
            case 'watched':
                say('teeth', null, { level: 1 });
                hud.say(C.watched);
                break;
            // AND THE DOOR SHUTS ON THEM (homeward.js), by itself.
            case 'slam':
                shutAt = t;
                say('slam', from(0, 1.1, woods.cabin.front), { level: 1 });
                write(C.slam, null, 1.8);
                break;
            // THE FIRE GOES OUT, and nobody is sent that either.
            case 'fireout': {
                const F = rules.fire.at;
                tape.stop();
                for (const [voice, after, pitch] of [['pop', 0.1, 0.8], ['pop', 0.45, 0.7], ['hiss', 0.7, 0.6], ['hiss', 1.05, 0.42]]) say(voice, from(F.x, F.y, F.z), { after, pitch });
                write(C.fireout, null, 2.2);
                break;
            }
            case 'turned':
                say('bellow', at, { level: 1 });
                say('howl', at, { after: 0.03, level: 0.7 });
                hud.say(C.turned);
                break;
            case 'over':
                hush();
                say('click', null);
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
        else if (event.code === 'Escape' && phase === 'playing') pause('key');
    }, { signal });
    doc.addEventListener('keyup', (event) => {
        const way = WALK_KEYS[event.code];
        if (way) held[way] = false;
    }, { signal });
    const letGo = () => {
        held.ahead = held.back = held.left = held.right = false;
        thumbs.reset();
    };
    window.addEventListener('blur', letGo, { signal });
    for (const type of ['pointerup', 'touchend']) doc.addEventListener(type, () => { if (phase === 'playing') audio.rouse(); }, { signal, passive: true });

    const on = (node, go) => { if (node) node.addEventListener('click', go, { signal }); };
    on(el['pause-btn'], () => pause('button'));
    on(el['sound-btn'], () => {
        if (phase !== 'playing') return;
        toggleSound();
        // (It would keep Space, which is what lights a lantern.)
        el['sound-btn'].blur();
    });
    on(card.first, () => {
        if (phase === 'card') {
            mode = card.sound();
            begin('begin-run', lit);
        } else if (phase === 'paused') resume();
        // (Caught, they go on from the last lantern they lit.)
        else if (phase === 'over') {
            const on = walk.phase === 'caught';
            begin(on && walk.leg ? 'continue' : 'play-again', on ? walk.leg : 0, on);
        }
    });
    on(card.watch, () => {
        if (phase !== 'over' && phase !== 'paused') return;
        const wanted = resultNow();
        if (!wanted) return;
        card.aside();
        darken(true);
        side('walk-share');
        share.open(wanted);
    });
    on(card.other, () => {
        if (phase === 'card') begin('begin-run', lit);
        // (Past the opening and straight to the walk is the first there has been
        // of it, and not starting it over.)
        else if (phase === 'paused' || phase === 'over') begin(walk.opening ? 'begin-run' : 'restart');
    });
    on(card.out, () => pings.pingFinal('explore-site', { kind: { card: 'start', paused: 'pause' }[phase] || 'end' }));
    if (card.onward) on(card.onward, () => pings.pingFinal('explore-site', { kind: 'next' }));

    function toggleSound() {
        audio.setMode(audio.isOn() ? 'none' : (mode === 'none' ? 'speakers' : mode));
        hud.setSound(audio.isOn());
        hud.say(audio.isOn() ? WORDS.sound.on : WORDS.sound.off);
        pings.ping('sound', { kind: audio.isOn() ? 'on' : 'off' });
    }

    // ---- Beginning, stopping and ending --------------------------------------------

    function live() {
        return phase === 'playing' || (phase === 'ending' && walk.phase === 'home' && !walk.over);
    }

    /** What has begun, to the usage log, and how it is being listened to. */
    const begun = (called, lanterns = 0) => pings.ping(called, { kind: audio.isOn() ? mode : 'none', saved: lanterns || '' });

    /** Off they go, with so many lit. Going on (`on`) is the same walk, and
     *  its time and its tries are added up. `called` is what the press that did it
     *  is, to the usage log, unless there is the opening to get through first: then
     *  the walk has not begun until that is over (`opened`). */
    function begin(called, lanterns = 0, on = false) {
        const first = phase === 'card';
        round += 1;
        if (!on) {
            spent = 0;
            tries = 0;
        }
        leavesAt = 0;
        storm.reset();
        tries += 1;
        walk = make(lanterns, first && opening && !lanterns, on);
        away = false;
        ended = 0;
        rule = { who: null, at: Infinity };
        nextAt = lanterns ? t + 0.5 : -Infinity;
        shutAt = null;
        ran = Infinity;
        ranFrom = null;
        blackAt = Infinity;
        throatAt = t + 2;
        toldAt = -Infinity;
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
        share.release();
        tape.clear({ keep: on });
        result = null;
        faltered = false;
        if (first) audio.setMode(mode);
        else audio.wake();
        phase = 'playing';
        begun(walk.opening ? 'begin-intro' : called, lanterns);
        audio.silence(false);
        hud.setSound(audio.isOn());
        card.close();
        hud.show(true);
        if (!mobile) look.lock();
    }

    /** `how` is how they asked for it, and nothing if they did not. */
    function pause(how = '') {
        if (phase !== 'playing') return;
        phase = 'paused';
        if (how) pings.ping('pause', { kind: how });
        stopped = 0;
        letGo();
        look.reset();
        hud.show(false);
        prompt = '';
        audio.silence(true);
        freeMouse();
        tape.settle();
        card.open(WORDS.paused, { watch: tape.best() ? WORDS.watch.close : '', sound: audio.isOn() ? mode : 'none' });
    }

    function resume() {
        phase = 'playing';
        pings.ping('resume', { kind: away ? 'away' : '' });
        away = false;
        const chosen = card.sound();
        if (chosen !== (audio.isOn() ? mode : 'none')) {
            audio.setMode(chosen);
            if (chosen !== 'none') mode = chosen;
            hud.setSound(audio.isOn());
        }
        audio.silence(false);
        card.close();
        hud.show(true);
        if (!mobile) look.lock();
    }

    /** THE PAGE HAS BEEN LEFT. Whatever was going on stops, and if she can
     *  come, she has. (Not while they are reading a card of the page's, or
     *  watching a video: they had put it down.) */
    function hide() {
        const open = phase === 'playing' || (phase === 'paused' && card.isOpen());
        pause();
        audio.silence(true);
        share.hide();
        if (!open || !lookAway(walk)) return;
        away = true;
        stopped = 0;
        look.zoomTo(1);
        look.set(walk.me.yaw, AWAY.pitch);
        lastYaw = look.state.yaw;
        walk.me.pitch = look.state.pitch;
        card.open(WORDS.away, { look: 'away' });
        clearTimeout(renaming);
        renaming = setTimeout(() => { doc.title = WORDS.away.tab; }, AWAY.tab);
    }

    /** Whoever is right in front of them and is to be looked in the face: her,
     *  come back to or come round to them. (The last of them, in the cabin, takes
     *  the whole view: `lunge`.) */
    function faced() {
        if (away || (walk.opening && walk.opening.part === 'face')) return walk.her;
        return null;
    }
    /** The flashlight, held up to that face. */
    function heldUp(one, range = gapOf(walk, one)) {
        const on = beamOnto(range, rules);
        return { x: on.x, y: on.y - look.state.pitch };
    }
    /** And as far up as the one with no eyes has bent down to them (stride.js):
     *  its face is so near by then that the beam went by under it. */
    function heldTo(blind, from) {
        const k = blind.mode === 'coming' && asideOf(walk, blind) < 35 * Math.PI / 180 ? blind.stoop : 0;
        if (!(k > 0.01)) return from;
        const up = heldUp(blind, Math.max(0.5, gapOf(walk, blind) - W.blind.leans * k));
        return { x: from.x + (up.x - from.x) * k, y: from.y + (up.y - from.y) * k };
    }

    /** AND THEY ARE BACK. She is there, in the light, and breathing. (Quietly:
     *  nobody knows who is sitting beside them. She is loud when they go on.) */
    function returned() {
        stopped = 0;
        clearTimeout(renaming);
        doc.title = named;
        audio.silence(phase === 'paused' && !away);
        if (away) say('breath', from(walk.her.x, 1.5, walk.her.z), { level: over('breath') });
    }
    if (signal) signal.addEventListener('abort', () => clearTimeout(renaming));

    function freeMouse() {
        if (doc.pointerLockElement && doc.exitPointerLock) doc.exitPointerLock();
    }

    /** What there is to say of being caught: whose rule it was, or that at the
     *  last there was only one. */
    const whose = () => WORDS.caught[isRun(walk) ? 'run' : walk.by];

    function finish() {
        phase = 'over';
        hud.show(false);
        prompt = '';
        look.reset();
        freeMouse();
        if (walk.phase === 'home') {
            card.open(WORDS.home, { premise: WORDS.homeIn(timeWords(spent), tries), watch: WORDS.watch.home, lead: true, done: true });
            return;
        }
        // (Their rule has just been told them.)
        told.add(walk.by);
        const A = WORDS.again;
        card.open({ ...whose(), eyebrow: WORDS.count(walk.leg), button: walk.leg ? A.on : A.button, other: walk.leg ? A.other : '' },
            { watch: WORDS.watch.caught });
    }

    /** What there is to be seen again: how it ended, or the closest call of
     *  it so far. The same one is the same video. */
    function resultNow() {
        const best = tape.best();
        if (phase === 'paused') {
            if (!best) return null;
            if (!result || result.best !== best) result = { kind: 'close', who: best.who, leg: walk.leg, time: spent + walk.time, last: null, best, end: 0 };
            return result;
        }
        if (result && result.kind !== 'close') return result;
        const home = walk.phase === 'home';
        const last = tape.cut(home ? endedAt - 3 : endedAt - 12, home ? t : endedAt + 2);
        result = {
            kind: home ? 'home' : 'caught', who: home ? (best ? best.who : null) : walk.by, leg: walk.leg, time: spent,
            last, best, end: endedAt, shut: shutAt
        };
        return result;
    }

    /** The page's own picture put out while it is being drawn for another. */
    function darken(down) {
        const { veil } = el;
        if (!veil) return;
        if (veil.style && veil.style.setProperty) veil.style.setProperty('--nm-fade', '0s');
        veil.classList.toggle('is-down', down || walk.phase === 'caught' || walk.over);
        if (!down && veil.style && veil.style.removeProperty) veil.style.removeProperty('--nm-fade');
    }

    /** It has just ended, one way or the other. */
    function end() {
        phase = 'ending';
        ended = 0;
        endedAt = t;
        spent += walk.time;
        pings.ended(walk);
        look.zoomTo(1);
        // (Home, they have one more thing to be told.)
        if (walk.phase !== 'caught') return;
        hud.show(false);
        prompt = '';
        hush();
        turnedFrom = { yaw: look.state.yaw, pitch: look.state.pitch };
        look.reset();
        // TWO OF ITS OWN, one over the other. (It was one of them and the
        // game's old shriek, every time, whoever it was.)
        say(pick(OWN[walk.by].face), null);
        say(pick(OWN[walk.by].close), null, { after: 0.4, level: 0.8 });
        hud.say(whose().title);
    }

    // ---- A frame ----------------------------------------------------------------------

    /** The view is taken: round to a face, which comes nearer, and then
     *  every light goes. */
    function face(world, seconds, before, calm) {
        const k = Math.min(1, seconds / CAUGHT.dark);
        const at = view.confront(world, CAUGHT.from + (CAUGHT.to - CAUGHT.from) * (calm ? 1 : k));
        const s = calm ? 1 : Math.min(1, seconds / CAUGHT.turn);
        const turn = Math.atan2(Math.sin(at.yaw - before.yaw), Math.cos(at.yaw - before.yaw));
        const shake = calm ? 0 : 0.008 * (1 - k * 0.6);
        stage.setTorch(seconds < CAUGHT.dark, CAUGHT.dim);
        stage.setSway(beamOnto(at.range, rules));
        return {
            yaw: before.yaw + turn * s + Math.sin(seconds * 71) * shake,
            pitch: before.pitch + (at.pitch - before.pitch) * s + Math.sin(seconds * 83 + 1) * shake,
            closer: 1 + (zoomOn(stage.camera.aspect || 1.6) - 1) * (calm ? 1 : 1 - (1 - k) ** 4)
        };
    }
    /** AND THE LAST OF THEM DOES IT IN THE CABIN, from across the room: `k` is
     *  how far it has come, and the picture closes in on it as it does, until
     *  there is a face and nothing round it. */
    function lunge(world, before, k, calm) {
        const { end: E } = W;
        const part = calm ? 1 : Math.min(1, k);
        const at = view.confront(world, Math.max(E.near, gapOf(world, world.figures.blind)), 'blind', part);
        const turn = Math.atan2(Math.sin(at.yaw - before.yaw), Math.cos(at.yaw - before.yaw));
        const s = Math.min(1, part * 2.5);
        stage.setTorch(true, 1 - (1 - E.dim) * part);
        stage.setSway(beamOnto(at.range, rules));
        return { yaw: before.yaw + turn * s, pitch: before.pitch + (at.pitch - before.pitch) * s, closer: 1 + (E.zoom - 1) * (calm ? 1 : k) };
    }
    const lungeOf = (world) => (world.end ? world.end.k : 0);
    /** The picture, so many times as large. */
    function enlarge(times) {
        larger = times;
        stage.setZoom(times);
    }
    function stageCaught() {
        const at = face(walk, ended, turnedFrom, still);
        look.set(at.yaw, at.pitch);
        enlarge(at.closer);
        const dark = ended >= CAUGHT.dark;
        if (dark && el.veil && !el.veil.classList.contains('is-down')) {
            el.veil.classList.add('is-down');
            hush();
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
            // (By how long there is, and not how far: with both of them
            // walking it is on them twice as soon.)
            blind: blind.mode === 'coming' && blind.mind === 'hunt' && reachesIn(walk) < W.blind.warn && walk.me.pace > 0.3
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
        if (phase === 'ending' && walk.phase === 'home') {
            const { part, time } = walk.end;
            if (part === 'look') return walk.watched ? WORDS.counting : ended > HOME.turn ? WORDS.behind : '';
            return part === 'back' && time > HOME.again ? WORDS.behind : '';
        }
        if (phase !== 'playing') return '';
        if (walk.opening) return walk.opening.part === 'behind' ? (mobile ? WORDS.turnTouch : WORDS.turn) : '';
        if (isRun(walk)) return WORDS.run;
        if (t < nudge.until) return WORDS.nudge[nudge.who];
        if (t - handAt < BEHIND && walk.her.mode === 'coming' && !walk.her.lit && walk.her.breath !== null) return WORDS.behind;
        if (rule.who && t > rule.at && t < rule.at + 6.5) return WORDS.rules[rule.who];
        const { lantern, me, leg } = walk;
        if (walk.dark && walk.dark.out && walk.show) return WORDS.dark;
        if (!lantern) return walk.show || walk.legTime > 24 ? '' : WORDS.back;
        if (lantern.ready || !lantern.glow) return '';
        if (tries === 1 && !leg && walk.time < 7) return mobile ? WORDS.walkTouch : WORDS.walk;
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
            hud.setPrompt(prompt, { urgent: [WORDS.run, WORDS.behind, WORDS.turn, WORDS.turnTouch, WORDS.nudge.smile, WORDS.nudge.blind].includes(next) });
        }
        caption.left = Math.max(0, caption.left - delta);
        hud.setCaption(live() && caption.left > 0 && settings().cues ? caption.words : '');
        const { lantern, me } = walk;
        const shown = phase === 'playing' && Boolean(lantern && lantern.ready);
        const { camera } = stage;
        // (What it says is whether it is being done, on a phone: half lit and
        // looked away from, it is waiting to be looked at.)
        const idle = gazing ? WORDS.ringTouch.filling : WORDS.ringTouch.idle;
        const spot = shown ? screenSpot({ x: lantern.x, y: W.lantern.high, z: lantern.z }, { x: me.x, y: eye(), z: me.z },
            { yaw: look.state.yaw, pitch: look.state.pitch }, zoomedFov(fovFor(camera.aspect || 1.6, rules.lens), look.state.zoomNow), camera.aspect || 1.6) : null;
        hud.setFeed(shown ? lantern.progress : 0, { invite: shown, spot, words: mobile ? { idle, filling: idle } : WORDS.ring });
    }

    /** What there is on the fire, all of it until the very end (homeward.js).
     *  (There is no word of it on a tape: that is for whoever is in there.) */
    const fuelOf = ({ fire = 1 }) => W.fuel * fire;

    const depthOf = () => Math.min(0.85, 0.15 + walk.leg * 0.14 + Math.min(0.1, walk.legTime / 200));

    /** The woods, as they sound to somebody in `world` facing `facing`. THE STORM
     *  GOES ON THROUGH ALL OF IT: under the name of the game, and after they have
     *  been caught, and under the card on that. (`off` is before there is a walk.) */
    function woodsSound(world, facing, off = false) {
        const { sky } = world;
        audio.listen(facing.yaw, facing.pitch);
        const F = rules.fire.at;
        const fire = from(F.x, F.y, F.z, world.me);
        audio.moveFire(fire);
        const far = Math.hypot(...fire);
        // INDOORS the weather is on the roof. With the door shut it is a long
        // way off, and it is quiet: that is what being safe sounds like.
        const door = world.door === undefined ? 1 : world.door;
        const out = inCabin(world.me.x, world.me.z, woods.cabin) ? 0.22 + 0.3 * door : 1;
        const gap = nearestOf(world);
        // THE CRICKETS KNOW. They stop when anything is anywhere near.
        const still = Number.isFinite(gap) ? Math.max(0, Math.min(1, (17 - gap) / 4)) : 0;
        audio.bed({
            fuel: fuelOf(world), wind: sky.wind * out, gust: sky.gust * out, rain: sky.rain * out, hush: world.show || world.phase === 'home' ? 1 : still,
            drawn: 1 - (3 / Math.max(3, far)) ** 0.8, off
        });
        return { gap, far, fire };
    }

    /** What is heard of a tape while a video is made of it (walkshare.js). */
    const heard = {
        start() {
            audio.silence(false);
            const stream = audio.tape(true);
            return stream && stream.getAudioTracks ? stream.getAudioTracks() : [];
        },
        play(strip, after, to) {
            if (!strip) {
                audio.bed({ fuel: W.fuel, wind: 0, gust: 0, rain: 0, hush: 1, drawn: 1, off: true, sudden: true });
                audio.score({ dread: 0, depth: 0, off: true, sudden: true });
                return;
            }
            for (const one of strip.sounds) {
                if (one.at <= after || one.at > to) continue;
                if (one.hush) audio.cut();
                else audio.play([one.cue]);
            }
        },
        cut: () => audio.cut(),
        stop() {
            audio.cut();
            audio.tape(false);
            audio.silence(phase === 'paused');
        }
    };

    function frameSound() {
        const caught = walk.phase === 'caught';
        const black = isTitle(walk);
        // (And where their video is played, that has a storm of its own.)
        const { gap, far, fire } = woodsSound(walk, look.state, phase === 'card' || share.isOpen());
        audio.score({
            dread: phase === 'playing' ? dreadOf(walk) : 0, depth: depthOf(),
            off: phase !== 'playing' || black || !settings().score, sudden: caught || black
        });
        if (phase !== 'playing' || black || !audio.hears()) return;
        if (t >= popAt) {
            if (popAt > 0 && far < 14) say('pop', fire);
            popAt = nextPop(t, fuelOf(walk), rng, S.bed.fire.pops);
        }
        // Its handle, in the wind: there is a way to it with the eyes shut.
        if (t >= creakAt) {
            const { lantern } = walk;
            // (Not over her feet, the first time.)
            if (lantern && lantern.glow && !walk.opening) say('creak', from(lantern.x, W.lantern.high, lantern.z), { level: 0.7, pitch: 1.5 });
            creakAt = t + 4.5 + rng() * 3;
        }
        // One that has a light kept on it does not stand there in silence.
        for (const one of Object.values(walk.figures)) {
            const { held } = OWN[one.who];
            if (!held.length || !one.lit || one.mode === 'away' || one.mode === 'watching' || one.mode === 'running' || t - spoke[one.who] < murmurIn || gapOf(walk, one) > 11) continue;
            spoke[one.who] = t;
            murmurIn = 3.2 + rng() * 3;
            say(pick(held), from(one.x, 1.5, one.z), { level: 0.8 });
        }
        // The one with no eyes is always to be heard, wherever it is.
        const { blind } = walk.figures;
        if (blind.mode === 'coming' && t >= throatAt) {
            const at = from(blind.x, 1.5, blind.z);
            say('throat', at, { level: 0.9, pitch: blind.mind === 'hunt' ? 1.2 : 0.95 });
            if (rng() < 0.3 && isQuiet()) write(WORDS.captions.throat, at, 1.6);
            throatAt = t + (blind.mind === 'hunt' ? 0.9 : 2 + rng() * 1.6);
        }
        if (Object.values(walk.figures).some((one) => (one.mode === 'coming' || one.mode === 'running') && gapOf(walk, one) === gap) && gap < S.heart.from) {
            if (t >= beatAt) {
                const heart = heartOf(gap, S.heart);
                say('heart', null, { level: heart.level });
                beatAt = t + heart.every;
            }
        } else beatAt = 0;
    }

    /**
     * A walk drawn as it stands, `at` seconds in: this one, or a moment of
     * its tape. `facing` is the view, `{ yaw, pitch, zoomNow }`, `cam`
     * somewhere to see it from instead of the visitor's eye (trailcam.js),
     * and `caught` the seconds since one of them had them, or null.
     */
    function draw(world, { at, facing, delta = 0, sway: lean = null, bob = 0, cam = null, caught = null, before = facing, calm = still }) {
        const { me, torch, sky } = world;
        const lamps = view.show(world, at, { still: calm, ...(cam ? { eye: cam } : {}) });
        const fuel = fuelOf(world);
        const shimmer = fireView.update(at, fuel, calm);
        woodsView.blow(delta, sky, calm);
        stage.setFire(fuel, shimmer);
        stage.setLamps(lamps);
        stage.setFlash(sky.flash, sky.bearing);
        // (WHOSE HAND IT IS IN, AND THEN HOW IT LEANS. The other way about, the
        // lean was put straight again every frame, and from 12-24 to 12-25 no
        // light was ever seen to be held up to a face.)
        stage.carry(cam ? { ...heldAt(me), yaw: facing.yaw, pitch: facing.pitch } : null);
        stage.setSway(cam ? null : lean);
        stage.setTorch(torch.on, torch.share * (calm ? 1 : torch.flick) * fingers.show(torch.cover || 0, { misty: !cam }));
        // (The fog goes as the light does: fog.js. Nothing of it is there while
        // the name of the game is on black.)
        const light = torch.on ? torch.share * (calm ? 1 : torch.flick) * (1 - (torch.cover || 0)) : 0;
        const seen = stepEyes(eyes, light, at);
        stage.setFog(isTitle(world) ? 0 : cam ? 0.8 : seen, cam ? 0 : light);
        const near = !cam && lungeOf(world);
        const aim = caught !== null ? face(world, caught, before, calm) : near > 0 ? lunge(world, facing, near, calm) : facing;
        const step = me.gone / W.me.stride * Math.PI;
        const eyeAt = cam || { x: me.x, y: eye() + Math.abs(Math.sin(step)) * 0.022 * bob, z: me.z };
        const way = cam || aim;
        // THE CABIN, and the fire in it only if there is any of it to be seen.
        // (What comes off the fire goes up the chimney.)
        const house = cabinView.update(eyeAt, { open: world.opening ? 0 : world.door === undefined ? 1 : world.door, shimmer, from: me, fire: fuel / W.fuel });
        fireView.group.visible = house;
        if (house) emberView.update(at, { fuel, still: calm });
        else emberView.points.visible = false;
        stage.setNightEye(cam ? { x: cam.x, y: cam.y + 0.15, z: cam.z, reach: cam.reach } : null);
        stage.setLens(cam ? cam.fov : null);
        weather.update(world, { eye: eyeAt, still: calm });
        aimCamera(stage.camera, way.yaw, way.pitch);
        // (THE VISITOR'S ZOOM, ONCE, and `closer` only when something has them.
        // Both were called `zoom`, and in play the view is its own aim, so
        // theirs was put in twice: 1.5 was drawn as 2.25.)
        enlarge(cam ? 1 : facing.zoomNow * (aim.closer || 1));
        stage.camera.position.set(eyeAt.x, eyeAt.y, eyeAt.z);
        trees.update(eyeAt, way, stage.camera, cam ? { x: me.x, z: me.z, yaw: facing.yaw } : null);
        // The sky is no nearer for having walked toward it.
        stage.sky.position.set(eyeAt.x, cam ? eyeAt.y : eye(), eyeAt.z);
        return aim;
    }
    /** How far to each side the picture goes, in radians. */
    function halfAcross() {
        const { camera } = stage;
        const aspect = camera.aspect || 1.6;
        return Math.atan(Math.tan(zoomedFov(fovFor(aspect, rules.lens), look.state.zoomNow) * DEG / 2) * aspect);
    }

    const share = createWalkShare({
        doc, el, stage, signal, mobile, still, title: rules.site.title, sound: heard, ping: pings.ping,
        /** A moment of the tape, or with nothing the walk as it is. */
        paint(ghost, { cam = null, face: caught = null, lead = [] } = {}) {
            if (!ghost) {
                draw(walk, { at: t, facing: look.state, sway });
                stage.draw(0);
                return;
            }
            const facing = { yaw: ghost.me.yaw, pitch: ghost.me.pitch, zoomNow: ghost.zoom };
            view.lead(lead.map((one) => [one, one.at]));
            // (Whoever is sent this has asked for nothing less: `calm` is
            // for the visitor's own screen, and they are not shown it.)
            draw(ghost, { at: ghost.at + (caught || 0), facing, sway: ghost.torch.sway, bob: Math.min(1, ghost.me.pace / W.me.pace), cam, caught, calm: false });
            if (share.isBusy()) {
                woodsSound(ghost, facing);
                audio.score({ dread: ghost.dread, depth: ghost.depth, off: ghost.phase !== 'walking' || !settings().score, sudden: ghost.phase === 'caught' });
            }
            stage.draw(0);
        }
    });
    if (signal) signal.addEventListener('abort', () => share.dispose());

    function frame(delta) {
        // (A video has the stage while it is made, and nothing else moves.)
        if (share.isBusy()) {
            share.frame(delta);
            hud.update(delta);
            return;
        }
        const running = phase !== 'paused';
        // Their voices are made in a worker (voicemaker.js). Where there is
        // none they are made while there is a card to read, one a frame, and
        // the rest of them now and then if nobody read it.
        if (!voices.isBusy() && (phase === 'card' || t >= warmAt)) {
            warmAt = S.cries.warm() ? t + 0.4 : Infinity;
        }
        if (running) t += delta;
        look.update(delta);
        // The hand is a little behind the eye.
        const rate = delta > 0 ? Math.atan2(Math.sin(look.state.yaw - lastYaw), Math.cos(look.state.yaw - lastYaw)) / delta : 0;
        lastYaw = look.state.yaw;
        const lag = still ? 0 : Math.max(-0.07, Math.min(0.07, -rate * 0.03));
        const ease = 1 - Math.exp(-9 * delta);
        const pace = walk.me.gone / W.me.stride * Math.PI;
        const bob = still || phase !== 'playing' ? 0 : Math.min(1, walk.me.pace / W.me.pace);
        loose = { x: loose.x + (lag + Math.sin(pace) * 0.007 * bob - loose.x) * ease, y: loose.y + (Math.sin(pace * 2) * 0.005 * bob - loose.y) * ease };
        sway = heldTo(walk.figures.blind, loose);

        // (The flash first: whoever is in it is held by it.)
        const flash = storm.sync(running ? delta : 0);
        const outside = { flash, half: halfAcross() };
        if (phase === 'playing') {
            const ready = Boolean(walk.lantern && walk.lantern.ready);
            // (On a phone, looking at it is all there is to lighting it.)
            gazing = mobile && ready && isLookedAt(asideOf(walk, walk.lantern), halfAcross(), rules.thumbs, gazing);
            const push = thumbs.walk();
            const events = stepWalk(walk, { yaw: look.state.yaw, pitch: look.state.pitch, sway }, {
                forward: (held.ahead ? 1 : 0) - (held.back ? 1 : 0) + push.forward,
                side: (held.right ? 1 : 0) - (held.left ? 1 : 0) + push.side,
                act: mobile ? gazing : look.state.act && ready, ...outside
            }, delta);
            hear(events);
            tape.roll(walk, t, { zoom: look.state.zoomNow, dread: dreadOf(walk), depth: depthOf() });
            stepNudge();
            if (isRun(walk) && nearestOf(walk) < ran) {
                ran = nearestOf(walk);
                ranFrom = Object.values(walk.figures).find((one) => gapOf(walk, one) === ran).who;
            }
            if (walk.phase !== 'walking') end();
        } else if (phase === 'ending') {
            ended += delta;
            if (walk.phase === 'home' && !walk.over) {
                hear(stepWalk(walk, { yaw: look.state.yaw, pitch: look.state.pitch, sway }, outside, delta));
                if (walk.over) {
                    // NO FADE: it is there, and then nothing is.
                    blackAt = t;
                    look.reset();
                    hud.show(false);
                    darken(true);
                } else tape.roll(walk, t);
            } else stepAfter(walk, delta);
        } else if (phase === 'over') stepAfter(walk, delta);

        walk.sky.flash = flash;

        const one = faced();
        if (one) loose = sway = heldUp(one);
        const shown = draw(walk, { at: t, facing: look.state, delta: running ? delta : 0, sway, bob });
        // (The view is taken, by the last of them.)
        if (phase === 'ending' && lungeOf(walk) > 0) look.set(shown.yaw, shown.pitch);
        if (phase === 'ending' && walk.phase === 'caught') {
            stageCaught();
            aimCamera(stage.camera, look.state.yaw, look.state.pitch);
        } else if (phase === 'ending' && (t - blackAt >= HOME.dark || ended >= HOME.most)) finish();
        slate(phase === 'playing' && isTitle(walk));
        frameHud(delta);
        frameSound();
        hud.update(delta);
        picture(delta);
    }

    /** Whether there is something black over all of the view: the first card,
     *  the name of the game, and what there is once it has ended. */
    const isCovered = () => (phase === 'card' && card.isOpen()) || (phase === 'playing' && isTitle(walk)) || (phase === 'over' && (walk.phase === 'caught' || walk.over));
    /**
     * WHAT NOBODY CAN SEE IS NOT DRAWN, nor is a view that has stopped drawn
     * over and over: a phone was as hot reading a card as it was in the woods,
     * and had that much less to give them. (A view that has stopped is drawn
     * for a moment more, as the eye comes to rest, whenever its brightness or its
     * shape is changed, and now and then all the same: a phone may let go of a
     * picture that it was given.)
     */
    function picture(delta) {
        if (isCovered()) {
            stage.rest(delta);
            stopped = 0;
            return;
        }
        stopped = phase === 'paused' && !stage.hasChanged() ? stopped + delta : 0;
        if (stopped > STOPPED.rests && (stopped - STOPPED.rests) % STOPPED.every >= delta) return;
        stage.draw(delta);
    }

    /** Everything that is ever drawn, drawn once, so that the first sight of
     *  one of them does not wait on a shader. The first of them has to have
     *  been made for that (`met`), and the others are made meanwhile. */
    function warm() {
        Object.assign(walk.her, { mode: 'waiting', x: 0, z: -5, look: 1 });
        for (const one of walk.lanterns) Object.assign(one, { lit: true, level: 1 });
        walk.torch.cover = 0.5;
        Object.assign(walk.sky, { mist: 1, rain: 1, leaves: 1, gust: 1 });
        walk.prints = { list: [{ x: 0, z: -3, yaw: 0, side: 1 }], found: true };
        // (And a stroke of lightning, or the first of them would wait to be
        // made ready, in the middle of a fright.)
        storm.hold(rules.lightning.attackSeconds, { bearing: 0, side: 1 });
        view.early.visible = true;
        frame(0);
        view.early.visible = false;
        storm.reset();
        walk = make();
    }

    look.set(walk.me.yaw, 0);
    lastYaw = look.state.yaw;

    return {
        frame, live, warm, met: () => view.first(),
        open() {
            // (Once the page is up, so that it has the phone to itself until then.)
            voices.begin();
            card.open(WORDS.start, { look: 'opening' });
        },
        back(name) {
            if (name === 'walk-share') {
                share.close();
                darken(false);
            }
            card.back({ 'walk-help': 'help', 'walk-share': 'watch' }[name] || name);
        },
        // (Escape gives the mouse back, and so does going to another window.)
        unlocked: () => pause(doc.hasFocus && !doc.hasFocus() ? '' : 'key'),
        hide, returned,
        state: () => ({
            phase, unmade: S.cries.left(), drawn: stage.drawn(), walk: walk.phase, by: walk.by, leg: walk.leg, time: walk.time, gap: nearestOf(walk), me: { x: walk.me.x, z: walk.me.z },
            figures: Object.fromEntries(Object.values(walk.figures).map((one) => [one.who, one.mode])), tries, spent,
            progress: walk.lantern ? walk.lantern.progress : 1, torch: { on: walk.torch.on, share: walk.torch.share, sway: walk.torch.sway, cover: walk.torch.cover },
            hand: walk.hand ? walk.hand.fingers : null, said: [...said], lightning: walk.storm ? walk.storm.part : null, stutter: walk.stutter ? walk.stutter.count : null,
            sky: Object.fromEntries(['wind', 'gust', 'leaves', 'mist', 'rain', 'falls', 'flash', 'struck'].map((key) => [key, walk.sky[key]])), prints: walk.prints ? walk.prints.list.length : 0, echoes: walk.echo.count,
            opening: walk.opening ? walk.opening.part : null, away, visit: walk.visit, last: walk.last ? walk.last.part : null, end: walk.end ? walk.end.part : null, fire: fuelOf(walk), over: walk.over,
            prompt, caption: caption.left > 0 ? caption.words : '', card: card.isOpen(), triangles: view.triangles(), larger,
            trip: { hand: trip.hand, way: trip.way, due: walk.due.map(({ who, how }) => `${who} ${how}`) }, feint: Boolean(walk.feint), shapes: walk.shapes.count,
            taped: tape.length(), closest: tape.best() ? { type: tape.best().type, who: tape.best().who } : null, share: share.state()
        }),
        walk: () => walk
    };
}
