// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * walkplay.js - the walking prototype, played (2026-12-24): what is held,
 * heard and written while walk.js decides what happens and walkview.js draws
 * it. See walk.js for what it is and why.
 *
 * NEVER FETCHED BY A VISITOR. main.js loads this with import(), and only on
 * a local address that asks (`?walk`, qa.js), so the build leaves it out of
 * the page's preload list. While it is on, main.js hands it the whole frame.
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
 * EVERYTHING HEARD OF HER IS WRITTEN TOO, for a visitor without the sound,
 * if their settings ask for it.
 */

import { createWalk, stepWalk, walkRules, gapOf, dreadOf, WALK } from './walk.min.js';
import { createWalkView } from './walkview.min.js';
import { cueOf, earOf, heartOf, nextPop } from './sound.min.js';
import { keyBelongsElsewhere } from './look.min.js';
import { screenSpot, fovFor, zoomedFov, aimCamera } from './stage.min.js';
import { beamOnto } from './finale.min.js';

export { walkRules };

const DEG = Math.PI / 180;
const WALK_KEYS = { KeyW: 'ahead', KeyS: 'back', KeyA: 'left', KeyD: 'right' };
const SOUNDS = [['speakers', 'Speakers'], ['headphones', 'Headphones'], ['none', 'Off']];

/** How being caught goes, in seconds: her face, then no light, then a card. */
const CAUGHT = { turn: 0.13, dark: 1.15, card: 2.9, from: 0.62, to: 0.42, dim: 0.13 };
const HOME = { card: 3.2 };

export const WORDS = Object.freeze({
    start: {
        eyebrow: 'A walking prototype', title: 'Leave the fire',
        premise: 'There is a lantern out in the trees. Walk to it, light it, and come back to the fire. Something is out there with you, and it moves only in the dark.',
        note: 'This one is meant to frighten. Expect darkness, sudden loud sounds, and a flashlight that fails.',
        keys: 'W, A, S and D walk. The mouse or the arrow keys look around. Hold the left button or Space to light the lantern. B looks behind you.',
        touch: 'Hold Walk to go forward. Drag, or hold a side of the picture, to look around. At the lantern the same button lights it.',
        button: 'Begin'
    },
    paused: { eyebrow: '', title: 'Paused', premise: 'Everything out there has stopped.', button: 'Resume', other: 'Start over' },
    caught: { eyebrow: 'One lantern', title: 'She reached you', premise: 'She cannot move while your light is on her. If you hear breathing, turn around.', button: 'Try again' },
    home: { eyebrow: 'One lantern', title: 'You made it back', button: 'Walk it again' },
    homeIn: (time) => `The lantern is lit, and you are home. It took ${time}.`,
    walk: 'Walk with W, A, S and D. Look with the mouse or the arrow keys.',
    walkTouch: 'Hold Walk to go forward. Drag to look around.',
    find: (side) => `A small light hangs in the trees, ${side}. Go and light it.`,
    rule: 'She moves only in the dark. Keep your light on her.',
    back: 'Now get back to the fire.',
    ring: { idle: 'Hold to light it', filling: 'Keep holding' },
    captions: {
        step: 'Footsteps', breath: 'Breathing', found: 'She is there', falter: 'Your flashlight goes out', relit: 'It comes back on',
        gutter: 'The lantern gutters', fled: 'Something runs', lit: 'The lantern is lit'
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
function createCard(doc, { mobile, signal }) {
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
    for (const node of [eyebrow, title, premise, note, actions, keys, options]) box.appendChild(node);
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
        isOpen: () => !card.classList.contains('hidden')
    };
}

/**
 * The walk, with a card up and nothing begun. It is handed what the page has
 * built, and `W` its numbers. Returns `{ frame(delta), live(), unlocked(),
 * hide(), state() }`: `live` is whether the view is the visitor's, and
 * `unlocked` and `hide` are the mouse having been let go and the tab left.
 */
export function installWalk({
    doc, stage, woods, woodsView, fireView, emberView, air, audio, hud, look, rules, el, settings,
    mobile = false, still = false, seed = 1, signal, rng = Math.random
}) {
    const W = WALK;
    const view = createWalkView(stage.scene, { mobile, W });
    const card = createCard(doc, { mobile, signal });
    const held = { ahead: false, back: false, left: false, right: false };
    let round = 0;
    let walk = createWalk(woods, rules, { seed, W });
    // `card` before it begins, then `playing`, `paused`, `ending` and `over`.
    let phase = 'card';
    let t = 0;
    let ended = 0;
    let mode = 'none';
    let popAt = 0;
    let beatAt = 0;
    let creakAt = 4;
    let ruleAt = Infinity;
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

    /** What the moment just gone sounded like. */
    function hear(events) {
        const C = WORDS.captions;
        for (const event of events) {
            const at = event.x === undefined ? null : from(event.x, event.type === 'breath' ? 1.5 : 0.1, event.z);
            switch (event.type) {
            // THE VISITOR'S OWN STEPS ARE IN THE WAY OF HERS. Standing still
            // is how to hear her.
            case 'mine': say('step', null, { level: 0.42, pitch: 1.12 }); break;
            case 'step':
                say(event.run ? 'run' : event.gap < 4.5 ? 'stepNear' : 'step', at, { level: event.run ? 1 : 0.9, pitch: 0.86 });
                if (t - stepSaid > 5 && event.gap < 12) {
                    stepSaid = t;
                    write(C.step, at);
                }
                break;
            case 'breath': say('breath', at, { level: 1 }); write(C.breath, at, 2); break;
            case 'found':
                // Nothing at all, far off. It is worse.
                if (event.gap < 5) say('sting', at, { level: event.gap < 3 ? 1 : 0.6 });
                if (event.first) ruleAt = t + 2.5;
                write(C.found, at, 1.6);
                break;
            case 'falter': say('fizz', null); say('click', null, { after: 0.05 }); write(C.falter); break;
            case 'relit': say('click', null); write(C.relit); break;
            case 'lit': say('hiss', from(walk.lantern.x, W.lantern.high, walk.lantern.z)); write(C.lit); break;
            case 'gutter': say('hiss', from(walk.lantern.x, W.lantern.high, walk.lantern.z), { level: 0.8 }); write(C.gutter); break;
            case 'fled':
                for (let i = 0; i < 6; i++) say('run', at, { after: i * 0.19, level: 0.85 - i * 0.12 });
                write(C.fled, at);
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
            begin();
        } else if (phase === 'paused') resume();
        else if (phase === 'over') begin();
    });
    on(card.other, () => { if (phase === 'paused') begin(); });
    for (const id of ['throw-btn', 'flare-btn']) if (el[id]) el[id].classList.add('hidden');

    function toggleSound() {
        audio.setMode(audio.isOn() ? 'none' : (mode === 'none' ? 'speakers' : mode));
        hud.setSound(audio.isOn());
    }

    // ---- Beginning, stopping and ending --------------------------------------------

    function live() {
        return phase === 'playing' || (phase === 'ending' && walk.phase === 'home');
    }

    function begin() {
        const first = phase === 'card';
        round += 1;
        walk = createWalk(woods, rules, { seed: seed + round - 1, W });
        ended = 0;
        ruleAt = Infinity;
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
        if (walk.phase === 'home') card.open(WORDS.home, { premise: WORDS.homeIn(timeWords(walk.time)) });
        else card.open(WORDS.caught);
    }

    /** It has just ended, one way or the other. */
    function end() {
        phase = 'ending';
        ended = 0;
        hud.show(false);
        prompt = '';
        look.zoomTo(1);
        if (walk.phase !== 'caught') return;
        audio.cut();
        turnedFrom = { yaw: look.state.yaw, pitch: look.state.pitch };
        look.reset();
        say('shriek', null);
        hud.say(WORDS.caught.title);
    }

    // ---- A frame ----------------------------------------------------------------------

    /** The view is taken: round to her face, which comes nearer, and then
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

    /** What to do next, in one line. */
    function promptNow() {
        if (phase !== 'playing') return '';
        if (t > ruleAt && t < ruleAt + 6) return WORDS.rule;
        if (walk.leg === 'back') return walk.legTime < 7 ? WORDS.back : '';
        if (walk.lantern.ready) return '';
        if (walk.time < 6) return mobile ? WORDS.walkTouch : WORDS.walk;
        const { lantern, me } = walk;
        if (walk.time < 13 || Math.floor(walk.time / 20) % 2 === 1) {
            const side = sideOf(earOf(from(lantern.x, 1, lantern.z), listener(), S).bearing);
            return Math.hypot(lantern.x - me.x, lantern.z - me.z) > 6 ? WORDS.find(side) : '';
        }
        return '';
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
        const shown = phase === 'playing' && lantern.ready;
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
        const her = walk.her;
        const gap = gapOf(walk);
        const caught = walk.phase === 'caught';
        const waiting = phase === 'card' || phase === 'over';
        // THE CRICKETS KNOW. They stop when she is anywhere near.
        const hush = Number.isFinite(gap) ? Math.max(0, Math.min(1, (17 - gap) / 4)) : 0;
        audio.bed({
            fuel: W.fuel, wind: 0.32, gust, rain: 0, hush: her.mode === 'shown' ? 1 : hush,
            drawn: 1 - (3 / Math.max(3, off)) ** 0.8, off: caught || waiting, sudden: caught
        });
        const dread = phase === 'playing' ? dreadOf(walk) : 0;
        audio.score({
            dread, depth: walk.leg === 'back' ? 0.8 : Math.min(0.6, walk.time / 60), heard: 1,
            off: phase !== 'playing' || !settings().score, sudden: caught
        });
        if (phase !== 'playing' || !audio.hears()) return;
        if (t >= popAt) {
            if (popAt > 0 && off < 14) say('pop', fire);
            popAt = nextPop(t, W.fuel, rng, S.bed.fire.pops);
        }
        // Its handle, in the wind: there is a way to it with the eyes shut.
        if (t >= creakAt) {
            if (!walk.lantern.lit) say('creak', from(walk.lantern.x, W.lantern.high, walk.lantern.z), { level: 0.7, pitch: 1.5 });
            creakAt = t + 4.5 + rng() * 3;
        }
        if (her.mode === 'coming' && gap < S.heart.from) {
            if (t >= beatAt) {
                const heart = heartOf(gap, S.heart);
                say('heart', null, { level: heart.level });
                beatAt = t + heart.every;
            }
        } else beatAt = 0;
    }

    function frame(delta) {
        const running = phase !== 'paused';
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
            const walks = mobile && act && !walk.lantern.ready;
            const events = stepWalk(walk, { yaw: look.state.yaw, pitch: look.state.pitch, sway }, {
                forward: (held.ahead || walks ? 1 : 0) - (held.back ? 1 : 0),
                side: (held.right ? 1 : 0) - (held.left ? 1 : 0),
                act: act && walk.lantern.ready
            }, delta);
            hear(events);
            if (walk.phase !== 'walking') end();
        } else if (phase === 'ending') ended += delta;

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
        else if (phase === 'ending' && ended >= HOME.card) finish();

        aimCamera(stage.camera, look.state.yaw, look.state.pitch);
        stage.setZoom(look.state.zoomNow);
        stage.camera.position.set(me.x, eye() + Math.abs(Math.sin(pace)) * 0.022 * bob, me.z);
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
     *  her does not wait on a shader. */
    function warm() {
        Object.assign(walk.her, { mode: 'waiting', x: 0, z: -5, look: 1 });
        walk.lantern.level = 1;
        frame(0);
        walk.lantern.level = 0;
        walk.her.mode = 'away';
    }

    look.set(walk.me.yaw, 0);
    lastYaw = look.state.yaw;

    return {
        frame, live, warm,
        open: () => card.open(WORDS.start, { start: true }),
        unlocked: () => pause(),
        hide: () => pause(),
        state: () => ({
            phase, walk: walk.phase, leg: walk.leg, time: walk.time, gap: gapOf(walk), her: walk.her.mode, me: { x: walk.me.x, z: walk.me.z },
            lit: walk.lantern.lit, progress: walk.lantern.progress, torch: { on: walk.torch.on, share: walk.torch.share },
            prompt, caption: caption.left > 0 ? caption.words : '', card: card.isOpen(), triangles: view.triangles
        }),
        walk: () => walk
    };
}
