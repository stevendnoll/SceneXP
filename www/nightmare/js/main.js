// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * main.js - the page's orchestrator.
 *
 * THE FIRST MINUTE CAN BE PLAYED (TASKS N3). A visitor meets the welcome
 * card over the camp in the last light, sets the brightness, and begins one
 * of three ways: with headphones, with speakers, or without sound. Then
 * dusk, where they learn to look round and to feed the fire, then the dark,
 * the flashlight, a knock from far off, and something walking in the leaves
 * behind them. Nothing ends the night yet (N4).
 *
 * THIS FILE DECIDES NOTHING ABOUT THE NIGHT. night.js steps it and says
 * what happened as a list of events, and that one list is handed to
 * everything: the figure's view, the sound (sound.js hear), the cues and
 * captions (cues.js), the lesson (lesson.js) and the status line. So
 * nothing is heard that is not there, and nothing is there that a visitor
 * without sound is not told of.
 *
 * WHAT IS LIT IS WHAT IS HELD. The stage's lamps and the rule a figure is
 * checked against are set from the same record (night.js lightState), and
 * kept in step by one switch (`coverFor`): where the beam's shadows are
 * not drawn, a trunk gives a figure no cover from it either.
 *
 * FOUR THINGS STOP THE NIGHT, AND ONE CARD SAYS SO: the pause button,
 * Escape, letting the mouse go, and leaving the tab. A paused night makes
 * no sound and does not move.
 *
 * NOTHING MAKES A SOUND UNTIL A BUTTON THAT SAYS IT WILL IS PRESSED (PRD
 * 8.2). No audio context exists before that, and "Begin without sound"
 * never makes one.
 *
 * ON A LOCAL ADDRESS the proofs are still here: `?proof=1` to `6` holds one
 * of the look proof's frames with the view free, `?board` is the sound
 * board (board.js, fetched only then), `?stats` the readout, `?seed=` the
 * night's seed and `?lesson=off` a night without the lesson (qa.js).
 *
 * THE USAGE PINGS AND THEIR PROOF OF WORK COME WITH THE RELEASE (N11), as
 * they did for Ember Titans: an unlisted page that nobody plays has nothing
 * to report.
 */

import { NIGHTMARE_CONFIG as CONFIG } from './config.min.js';
import { warmShaders } from '../../shared/js/warmup-1.0.0.min.js';
import { installCardFocusTrap, installCardScrollReset } from '../../shared/js/boot-1.0.0.min.js';
import { buildWoods } from './woods.min.js';
import { createStage, aimCamera } from './stage.min.js';
import { createWoodsView } from './woodsview.min.js';
import { createWatcherView } from './watcherview.min.js';
import { createFireView } from './fireview.min.js';
import { createAirView } from './airview.min.js';
import { createLook, wrapYaw } from './look.min.js';
import { isQaHost, qaOptions, stageProof, NO_QA, fpsOf, statsLines } from './qa.min.js';
import { createAudio } from './audio.min.js';
import { cueOf, nextPop, hear, createHearing } from './sound.min.js';
import { createNight, advanceNight, lightState, standing, hushNow, anyHeld } from './night.min.js';
import { onFire } from './fire.min.js';
import { createLesson, stepLesson, promptFor } from './lesson.min.js';
import { createCues, stepCues, bearingFrom } from './cues.min.js';
import { createHud } from './hud.min.js';

const DEG = Math.PI / 180;
const el = {};
const state = {
    // 'loading', then 'welcome', 'playing' and 'paused'. On a local address
    // holding a proof frame or the sound board it is 'looking'.
    phase: 'loading',
    mobile: false,
    still: false,
    shadows: true,
    proof: null,
    seconds: 0,
    // How far the visitor has turned the view this night, where it pointed
    // a frame ago, and whether the mouse has ever been theirs.
    turned: 0,
    lastView: null,
    wasLocked: false,
    prompt: '',
    motes: 0,
    // How the visitor chose to listen, whether the brightness check is
    // showing, whether they have had the lesson, and when on the page's
    // clock the night was paused and the status line last spoke.
    mode: 'none',
    checking: false,
    taught: false,
    pausedAt: 0,
    saidAt: -Infinity
};
let qa = NO_QA;
let rules = CONFIG;
let stage = null;
let woods = null;
let woodsView = null;
let watchers = null;
let fireView = null;
let air = null;
let look = null;
let hud = null;
// The frame the stage is holding: the welcome's, the brightness check's,
// or a proof's.
let staged = null;
let stats = null;
let audio = null;
// The night under way, and what follows it.
let night = null;
let lesson = null;
let cues = null;
let hearing = null;
// What the sound board has asked for: the bed's state, and voices waiting
// for their moment, each `{ at, voice, spot }` on the page's own clock.
const board = { off: false, wind: 0, pending: [] };
// When the fire next cracks, on the page's own clock.
let popAt = 0;
let checkTimer = null;
let last = 0;
let cleanupController = null;

/**
 * The config with the beam's cover the same as its shadows: a trunk
 * shelters a figure from the beam exactly where the beam's shadow of that
 * trunk is drawn. One switch moves both.
 */
export function coverFor(config, shadows) {
    return { ...config, torch: { ...config.torch, cover: Boolean(shadows) } };
}

/** A phone or a tablet, asked once. */
function detectMobile() {
    if (typeof window === 'undefined') return false;
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    return Boolean(coarse) || Math.min(window.innerWidth, window.innerHeight) < 600;
}

/** Whether the visitor's device asks for less motion. */
function wantsStill() {
    return Boolean(typeof window !== 'undefined' && window.matchMedia
        && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

function updateLoadingStatus(message, progress) {
    const status = document.getElementById('load-status');
    const bar = document.getElementById('load-progress');
    if (status) status.textContent = message;
    if (bar) bar.style.width = `${progress}%`;
}

/** Whether the view is the visitor's to turn: not behind a card. */
function viewIsLive() {
    return state.phase === 'playing' || state.phase === 'looking';
}

/** Whether the tab is hidden. */
function tabHidden() {
    return document.hidden === true || document.visibilityState === 'hidden';
}

/** A paused night and a hidden tab are one silence (audio.js). */
function syncSilence() {
    if (audio) audio.silence({ held: state.phase === 'paused' || tabHidden(), over: false });
}

/** Show one card, or none: 'welcome', 'pause' or null. */
function showCard(name) {
    for (const [key, id, button] of [['welcome', 'welcome-card', 'begin-headphones-btn'], ['pause', 'pause-card', 'resume-btn']]) {
        const card = el[id];
        if (!card) continue;
        card.classList.toggle('hidden', key !== name);
        if (key === name && el[button] && el[button].focus) el[button].focus();
    }
    // Nothing is still held, or half turned, behind a card.
    if (name && look) look.reset();
}

/** The camp as the welcome card finds it: the last light, a low fire, the
 *  flashlight off. */
function welcomeFrame() {
    const home = rules.qa.home;
    return {
        name: 'welcome', yaw: home.yaw * DEG, pitch: home.pitch * DEG, fuel: rules.fuel.start,
        torch: false, dim: 1, flare: false, flash: false, dusk: 1, figures: []
    };
}

/** The night with nothing lit: what the brightness slider is judged by. */
function checkFrame() {
    return { ...stageProof(rules.qa.calibrate, woods, rules), torch: false, dusk: 0 };
}

/** Put a frame on the stage: the lights, the light left in the sky, and
 *  whoever is out there. The view starts where the frame points. */
function applyFrame(frame) {
    look.set(frame.yaw, frame.pitch);
    // Being pointed somewhere is not the visitor turning.
    state.lastView = { yaw: look.state.yaw, pitch: look.state.pitch };
    stage.setTorch(frame.torch, frame.dim);
    stage.setFlare(frame.flare);
    stage.setFlash(frame.flash ? 1 : 0);
    stage.setFill(qa.fill);
    stage.setDusk(frame.dusk || 0);
    watchers.place(frame.figures);
}

/** Whether a night is under way (playing or paused). */
function inNight() {
    return night !== null && (state.phase === 'playing' || state.phase === 'paused');
}

/** How well the fire is fed, whatever is on the stage. */
function fuelNow() {
    return inNight() ? night.fire.fuel : staged.fuel;
}

/** What the rule of light needs to know about this frame. */
function lightNow() {
    const view = { yaw: look.state.yaw, pitch: look.state.pitch };
    if (inNight()) return lightState(night, view);
    return {
        ...view,
        torch: staged.torch,
        fuel: staged.fuel,
        flare: staged.flare,
        sky: staged.flash ? rules.flash.level : 0
    };
}

/** The ear: where the listener is, and where the view points. */
function listenerNow() {
    return { x: 0, y: rules.seat.eyeHeight, z: 0, yaw: look.state.yaw };
}

/** Where the fire is heard from. */
function fireSpot() {
    return [rules.fire.at.x, rules.fire.at.y, rules.fire.at.z];
}

// ---- The night ----------------------------------------------------------------

/** What is in the visitor's hand, for the lesson's words. */
function deviceNow() {
    return { mobile: state.mobile, canLock: look.canLock(), locked: look.state.locked };
}

/**
 * The words for the status line from this frame's events, or nothing. What
 * the visitor did, and what the night did, is said at once. A figure
 * caught by the light is said no more often than a cue is.
 */
function statusWords(events) {
    const W = rules.words.status;
    const has = (type) => events.some((event) => event.type === type);
    if (has('torch-on')) return W.dark;
    if (has('fed')) return W.fed;
    if (has('fire-out')) return W.out;
    if (has('fire-low')) return W.low;
    if (has('held') && state.seconds - state.saidAt >= rules.cues.every) return W.held;
    return '';
}

/** One frame of a night under way. */
function playNight(delta) {
    const view = { yaw: look.state.yaw, pitch: look.state.pitch };
    // A flare is N5's. Looking behind is look.js's own.
    look.takePresses();
    const events = advanceNight(night, { ...view, act: look.state.act, nightfall: lesson.nightfall }, delta, rules, woods);
    stepLesson(lesson, { turned: state.turned, held: anyHeld(night), events }, delta, rules.lesson);
    if (lesson.step === 'done') state.taught = true;

    stage.setDusk(1 - night.dark);
    stage.setTorch(night.torch, 1);
    if (events.some((event) => event.type === 'step' || event.type === 'arrived')) watchers.place(standing(night));

    const listener = listenerNow();
    if (audio.isOn()) audio.play(hear(hearing, events, listener, rules.sound, { time: night.time, fire: fireSpot() }));

    const seen = stepCues(cues, events, listener, delta, rules.cues, rules.words.cues);
    hud.setCues(seen);
    // A look behind turns toward the side the last sound came from.
    for (const event of events) {
        if (!event.at || (event.type !== 'step' && event.type !== 'knock' && event.type !== 'breath')) continue;
        look.setSide(bearingFrom(event.at, listener) < 0 ? -1 : 1);
    }
    const words = statusWords(events) || seen.say;
    if (words) {
        state.saidAt = state.seconds;
        hud.say(words);
    }

    // The lesson's line, or how to get the mouse back if it was let go and
    // the night went on.
    let prompt = promptFor(lesson, deviceNow(), rules.words);
    if (!prompt && !state.mobile && look.canLock() && state.wasLocked && !look.state.locked) prompt = rules.words.look.again;
    state.prompt = prompt;
    hud.setPrompt(prompt);
    hud.setFeed(night.fire.feed, onFire(view, rules) && night.fire.logs > 0 && !night.fire.spent);
}

/** Begin a night from the top: dusk, and the lesson for a visitor who has
 *  not had it. */
function startNight() {
    const teach = qa.lesson && !state.taught;
    const seed = qa.seed !== null ? qa.seed : Date.now() % 2147483647;
    night = createNight(rules, 'easy', { seed, lesson: teach });
    lesson = createLesson({ skip: !teach });
    cues = createCues();
    hearing = createHearing();
    state.turned = 0;
    state.prompt = '';
    state.checking = false;
    popAt = 0;
    staged = welcomeFrame();
    applyFrame(staged);
    showCard(null);
    state.phase = 'playing';
    hud.show(true);
    syncSilence();
    // The press that began it is the gesture a browser wants before it
    // hands over the mouse.
    if (!state.mobile) look.lock();
    last = performance.now();
}

/** Begin, listening one of the three ways. The press is the gesture a
 *  browser needs before it will make a sound. */
function begin(mode) {
    if (state.phase !== 'welcome') return;
    setChecking(false);
    state.mode = mode;
    audio.setMode(mode);
    startNight();
}

/** Stop the night, or let it go on. */
function setPaused(on) {
    if (on) {
        if (state.phase !== 'playing') return;
        state.phase = 'paused';
        state.pausedAt = state.seconds;
        hud.show(false);
        showCard('pause');
        // The mouse is the visitor's again, for the card.
        if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
    } else {
        if (state.phase !== 'paused') return;
        state.phase = 'playing';
        showCard(null);
        hud.show(true);
        if (!state.mobile) look.lock();
        last = performance.now();
    }
    syncSilence();
}

// ---- The brightness check -------------------------------------------------------

/** Show the night the slider is judged by, or the dusk again. */
function setChecking(on) {
    if (checkTimer !== null) {
        clearTimeout(checkTimer);
        checkTimer = null;
    }
    const checking = Boolean(on) && state.phase === 'welcome';
    if (checking === state.checking) return;
    state.checking = checking;
    if (el['welcome-card']) el['welcome-card'].classList.toggle('is-checking', checking);
    staged = checking ? checkFrame() : welcomeFrame();
    applyFrame(staged);
}

/** Bring the card back a moment after the slider is let go. */
function endCheckingSoon() {
    if (checkTimer !== null) clearTimeout(checkTimer);
    checkTimer = setTimeout(() => {
        checkTimer = null;
        setChecking(false);
    }, 1200);
}

function installBrightness(signal) {
    const slider = el.brightness;
    if (!slider) return;
    const B = rules.night.brightness;
    slider.min = String(B.least);
    slider.max = String(B.most);
    slider.value = String(qa.brightness !== null ? qa.brightness : B.start);
    // HELD, THE NIGHT STAYS FOR AS LONG AS THE THUMB DOES, moving or not:
    // a visitor comparing two settings holds still to look. Moved by the
    // keys, with nothing held, it stays a moment after the last press.
    let down = false;
    const letGo = () => {
        down = false;
        endCheckingSoon();
    };
    slider.addEventListener('input', () => {
        stage.setBrightness(Number(slider.value));
        setChecking(true);
        if (!down) endCheckingSoon();
    }, { signal });
    slider.addEventListener('pointerdown', () => {
        down = true;
        setChecking(true);
    }, { signal });
    slider.addEventListener('pointerup', letGo, { signal });
    slider.addEventListener('pointercancel', letGo, { signal });
    slider.addEventListener('blur', () => {
        down = false;
        setChecking(false);
    }, { signal });
}

// ---- The sound ------------------------------------------------------------------

/**
 * The frame's sound: the listener turned to the view, the bed following
 * the fire and thinning as something comes near, the fire's own cracks,
 * and whatever the sound board has asked for as each comes due. Each cue
 * is made at the moment it sounds, so on speakers it is panned for where
 * the view points then.
 */
function frameSound() {
    audio.listen(look.state.yaw, look.state.pitch);
    const fuel = fuelNow();
    audio.bed({ fuel, wind: board.wind, off: board.off, hush: state.phase === 'playing' ? hushNow(night, rules) : 0 });
    if (!audio.isOn()) {
        // Nothing asked for in silence is kept to sound later, all at once,
        // when the sound comes on.
        if (board.pending.length) board.pending = [];
        return;
    }
    const S = rules.sound;
    // A fire that was out and has been fed cracks again.
    if (!Number.isFinite(popAt) && fuel > 0) popAt = state.seconds;
    if (state.seconds >= popAt) {
        // A crack that was coming when the fire went out never comes.
        if (popAt > 0 && !board.off && fuel > 0) audio.play([cueOf('pop', fireSpot(), listenerNow(), S)]);
        popAt = nextPop(state.seconds, fuel, Math.random, S.bed.fire.pops);
    }
    if (board.pending.length) {
        const due = board.pending.filter((one) => one.at <= state.seconds);
        if (due.length) {
            board.pending = board.pending.filter((one) => one.at > state.seconds);
            audio.play(due.map((one) => cueOf(one.voice, one.spot, listenerNow(), S)));
        }
    }
}

/**
 * The sound board (`?board`, board.js): each voice alone, from any side,
 * and a few pieces to judge with eyes shut. Fetched only when asked for,
 * so no visitor ever downloads it. Every press on it is a gesture, which
 * is what lets a browser start the sound.
 */
async function installSoundBoard() {
    const { installBoard, boardSpot, boardSequence } = await import('./board.min.js');
    installBoard({
        doc: document,
        mode: audio.mode(),
        onMode(mode) {
            audio.setMode(mode);
        },
        onVoice(voice, degrees, range) {
            audio.wake();
            board.pending.push({ at: state.seconds, voice, spot: boardSpot(voice, degrees, range) });
        },
        onSequence(name) {
            audio.wake();
            for (const one of boardSequence(name, rules.sound)) {
                board.pending.push({ at: state.seconds + one.after, voice: one.voice, spot: one.at });
            }
        },
        onBed(bed) {
            audio.wake();
            board.off = bed.off;
            board.wind = bed.wind;
            // The fire that is heard is the fire that is drawn.
            staged.fuel = bed.fuel;
        }
    });
}

// ---- The frame ------------------------------------------------------------------

/** One frame: the view turns, the night goes on, the fire shimmers, the
 *  air drifts. */
export function frame(delta) {
    state.seconds += delta;
    look.update(delta);
    // HOW FAR THE VIEW HAS TURNED SINCE THE LAST FRAME, not just in this
    // one: a mouse and a finger turn it between frames, as their events
    // arrive, and only the keys turn it here.
    const was = state.lastView;
    state.turned += Math.abs(wrapYaw(look.state.yaw - was.yaw)) + Math.abs(look.state.pitch - was.pitch);
    state.lastView = { yaw: look.state.yaw, pitch: look.state.pitch };
    aimCamera(stage.camera, look.state.yaw, look.state.pitch);
    if (state.phase === 'playing') playNight(delta);
    const fuel = fuelNow();
    const shimmer = fireView.update(state.seconds, fuel, { still: state.still });
    stage.setFire(fuel, { shimmer });
    state.motes = air.update(state.seconds, lightNow(), { still: state.still });
    frameSound();
    hud.update(delta);
    stage.draw(delta);
    if (stats) updateStats(delta);
}

function animate() {
    const now = performance.now();
    const delta = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    frame(delta);
}

// ---- The readout (`?stats`, local addresses only) -----------------------------

function installStats() {
    const node = document.createElement('pre');
    node.id = 'qa-stats';
    node.setAttribute('aria-hidden', 'true');
    Object.assign(node.style, {
        position: 'fixed', left: '8px', top: 'max(8px, env(safe-area-inset-top))', zIndex: '120',
        margin: '0', padding: '6px 8px', font: '11px/1.35 ui-monospace, Menlo, monospace',
        color: '#eef1f6', background: 'rgba(0, 0, 0, 0.7)', borderRadius: '3px',
        pointerEvents: 'none', whiteSpace: 'pre'
    });
    document.body.appendChild(node);
    stats = { node, frames: 0, seconds: 0, worst: 0, lines: [] };
}

function updateStats(delta) {
    stats.frames += 1;
    stats.seconds += Math.max(0, delta);
    stats.worst = Math.max(stats.worst, delta);
    if (stats.seconds < 0.5) return;
    stats.lines = statsLines({
        fps: fpsOf(stats.frames, stats.seconds),
        worstMs: stats.worst * 1000,
        readout: stage.resolution.readout(),
        calls: Number(stage.renderer.info.render.calls) || 0,
        triangles: Number(stage.renderer.info.render.triangles) || 0,
        width: window.innerWidth,
        height: window.innerHeight,
        shadows: state.shadows,
        mobile: state.mobile,
        motes: state.motes
    });
    stats.node.textContent = stats.lines.join('\n');
    stats.frames = 0;
    stats.seconds = 0;
    stats.worst = 0;
}

// ---- Init -------------------------------------------------------------------

const IDS = ['game-canvas', 'welcome-card', 'pause-card', 'brightness', 'begin-headphones-btn', 'begin-speakers-btn',
    'begin-silent-btn', 'welcome-home-link', 'pause-home-link', 'resume-btn', 'restart-btn', 'pause-btn', 'act-btn', 'behind-btn'];

async function init() {
    for (const id of IDS) el[id] = document.getElementById(id);
    el.canvas = el['game-canvas'];
    if (!el.canvas || typeof THREE === 'undefined') return;

    state.mobile = detectMobile();
    state.still = wantsStill();
    if (state.mobile) document.body.classList.add('is-touch');
    if (isQaHost()) qa = qaOptions(window.location.search, CONFIG);
    state.proof = qa.proof;
    state.shadows = qa.shadows;
    rules = coverFor(CONFIG, state.shadows);
    for (const id of ['welcome-home-link', 'pause-home-link']) {
        if (el[id]) el[id].setAttribute('href', CONFIG.site.home.path);
    }
    hud = createHud(document);
    hud.show(false);

    updateLoadingStatus('Finding a clearing…', 20);
    stage = createStage(el.canvas, rules, { mobile: state.mobile, shadows: state.shadows });
    if (qa.brightness !== null) stage.setBrightness(qa.brightness);

    updateLoadingStatus('Counting the trees…', 45);
    woods = buildWoods(rules.woods, rules.camp);
    woodsView = createWoodsView(stage.scene, rules, woods);
    watchers = createWatcherView(stage.scene, rules);
    air = createAirView(stage.scene, rules, { mobile: state.mobile, woods });

    updateLoadingStatus('Lighting the fire…', 65);
    fireView = createFireView(stage.scene, rules);

    cleanupController = new AbortController();
    const signal = cleanupController.signal;
    look = createLook({
        canvas: el.canvas,
        actButton: el['act-btn'],
        pressButtons: { behind: el['behind-btn'] },
        seat: rules.seat,
        aim: rules.aim,
        signal,
        still: state.still,
        isActive: viewIsLive,
        onLock: (locked) => {
            if (locked) state.wasLocked = true;
            // Escape let the mouse go: that is a pause.
            else if (state.phase === 'playing') setPaused(true);
        },
        relock: !state.mobile
    });
    // A frame held for a capture, the sound board's camp, or the welcome.
    const held = qa.proof !== null || qa.board;
    if (qa.proof !== null) staged = stageProof(rules.qa.proof[qa.proof], woods, rules, qa);
    else if (qa.board) staged = stageProof(rules.qa.home, woods, rules, qa);
    else staged = welcomeFrame();
    applyFrame(staged);

    // The sound, silent: nothing is built until a way to listen is chosen.
    // A local address may choose one ahead of the first press, which is
    // still what starts it.
    audio = createAudio(rules.sound, {
        mobile: state.mobile,
        ear: { x: 0, y: rules.seat.eyeHeight, z: 0 },
        fire: fireSpot()
    });
    if (qa.listen && held) audio.setMode(qa.listen, { chosen: false });
    // A tab nobody is looking at makes no sound, and its night waits.
    document.addEventListener('visibilitychange', () => {
        if (tabHidden() && state.phase === 'playing') setPaused(true);
        syncSilence();
    }, { signal });

    installCardFocusTrap({ signal });
    installCardScrollReset({ signal });
    window.addEventListener('resize', () => stage.resize(), { signal });
    installBrightness(signal);
    const press = (id, go) => { if (el[id]) el[id].addEventListener('click', go, { signal }); };
    press('begin-headphones-btn', () => begin('headphones'));
    press('begin-speakers-btn', () => begin('speakers'));
    press('begin-silent-btn', () => begin('none'));
    press('pause-btn', () => setPaused(true));
    press('resume-btn', () => setPaused(false));
    press('restart-btn', () => { if (state.phase === 'paused') startNight(); });
    document.addEventListener('keydown', (event) => {
        if (event.code !== 'Escape' || event.repeat) return;
        if (state.phase === 'playing') setPaused(true);
        // Not the same press that paused it, where a browser reports both
        // the mouse let go and the key.
        else if (state.phase === 'paused' && state.seconds - state.pausedAt > 0.3) setPaused(false);
    }, { signal });

    // One frame's worth of everything in place, with a figure standing, so
    // the shaders warmed below are the ones the night draws and the first
    // of them does not arrive with a hitch.
    if (!staged.figures.length) watchers.place([{ x: 0, z: -6, pose: 'stand', leg: null, seed: 1009 }]);
    frame(0);
    updateLoadingStatus('Almost there…', 85);
    await warmShaders(stage.renderer, [{ scene: stage.scene, camera: stage.camera }]);
    watchers.place(staged.figures);

    updateLoadingStatus('Ready', 100);
    const loading = document.getElementById('loading-screen');
    if (loading) loading.classList.add('hidden');

    if (qa.stats) installStats();
    if (qa.board) await installSoundBoard();
    // A frame staged for a capture has nothing over it, and neither has
    // the view behind the sound board.
    if (held) {
        state.phase = 'looking';
        showCard(null);
    } else {
        state.phase = 'welcome';
        showCard('welcome');
    }

    last = performance.now();
    stage.renderer.setAnimationLoop(animate);
}

/** What the page is doing, for tests and for a look from the console. */
export function getState() {
    return {
        phase: state.phase,
        mobile: state.mobile,
        still: state.still,
        shadows: state.shadows,
        cover: rules.torch.cover,
        proof: state.proof,
        seconds: state.seconds,
        view: look ? { yaw: look.state.yaw, pitch: look.state.pitch, locked: look.state.locked } : null,
        turned: state.turned,
        mode: state.mode,
        checking: state.checking,
        taught: state.taught,
        prompt: state.prompt,
        caption: cues ? cues.caption : '',
        status: hud ? hud.status() : '',
        lesson: lesson ? lesson.step : null,
        night: night ? {
            phase: night.phase, dark: night.dark, torch: night.torch, time: night.time, darkTime: night.darkTime,
            seed: night.seed, lesson: night.lesson,
            fuel: night.fire.fuel, logs: night.fire.logs, feed: night.fire.feed,
            figures: night.figures.filter((figure) => figure.state !== 'waiting')
                .map((figure) => ({ x: figure.x, z: figure.z, held: figure.held, steps: figure.steps, pose: figure.pose }))
        } : null,
        motes: state.motes,
        stats: stats ? [...stats.lines] : null,
        sound: audio ? audio.state() : null,
        board: { on: qa.board, off: board.off, wind: board.wind, pending: board.pending.length },
        frame: staged ? { ...staged, figures: staged.figures.map((figure) => ({ ...figure })) } : null,
        trunks: woods ? woods.trunks.length : 0,
        treeTriangles: woodsView ? woodsView.triangles : 0,
        figures: watchers ? watchers.count() : 0
    };
}

/** Stop the loop and let go of every listener, for tests. */
function dispose() {
    if (stage && stage.renderer && stage.renderer.setAnimationLoop) stage.renderer.setAnimationLoop(null);
    if (cleanupController) cleanupController.abort();
    cleanupController = null;
    if (checkTimer !== null) clearTimeout(checkTimer);
    checkTimer = null;
    stats = null;
    if (audio) audio.dispose();
    audio = null;
    night = null;
    lesson = null;
    cues = null;
    hearing = null;
    board.off = false;
    board.wind = 0;
    board.pending = [];
    popAt = 0;
}

// ---- Boot -------------------------------------------------------------------

/** Best-effort check that the browser can create a WebGL 2 context, which
 *  three.js requires. */
function hasWebGL() {
    try {
        const c = document.createElement('canvas');
        return !!(window.WebGL2RenderingContext && c.getContext('webgl2'));
    } catch (e) {
        return false;
    }
}

/** Route visitors whose browser can't run the 3D scene to the 2D site, with a
 *  brief note, instead of leaving them staring at a blank canvas. */
function fallbackTo2D() {
    try {
        const loading = document.getElementById('loading-screen');
        if (loading) loading.classList.remove('hidden');
        const status = document.getElementById('load-status');
        if (status) status.textContent = "This browser can't run the 3D view. Taking you to the standard site…";
    } catch (e) { /* ignore, we're redirecting regardless */ }
    setTimeout(() => { window.location.replace('/'); }, 2500);
}

/** Start the scene, but fall back to the 2D site if WebGL is unavailable or
 *  the scene fails to build, so a hard failure never ends in a blank page. */
function boot() {
    if (!hasWebGL()) { fallbackTo2D(); return; }
    init().catch((err) => {
        console.error('[Nightmare] 3D init failed, falling back to the 2D site:', err);
        fallbackTo2D();
    });
}

// Auto-boot only in a browser. Under test (Node, no `document`) importing this
// module must stay side-effect-free rather than booting the whole scene.
if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot, { once: true });
    } else {
        boot();
    }
}

export { init };
export const __test__ = {
    hasWebGL, dispose, begin, setPaused, stage: () => stage, woods: () => woods, look: () => look, audio: () => audio,
    night: () => night, lesson: () => lesson
};
