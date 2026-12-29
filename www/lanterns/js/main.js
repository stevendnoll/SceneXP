// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * main.js - the page's orchestrator.
 *
 * IT BUILDS THE PLACE AND HANDS THE WALK THE WHOLE FRAME. What is made here is
 * what a walk is played in (the stage, the woods, the cabin, the storm, the
 * sound), and from then on every frame is walkplay.js's. What stays this
 * file's is the page round it: the loading screen, the settings, how to play,
 * and the way out for a browser that cannot run any of it.
 *
 * THE FIRST CARD, THE PAUSE AND THE END ARE THE WALK'S OWN (walkplay.js). The
 * three cards here are opened from those and closed back to them (`openSide`,
 * `closeSide`): the settings, how to play, and what the trail camera saw.
 *
 * NOTHING MAKES A SOUND UNTIL A BUTTON IS PRESSED. No audio context exists
 * before that, and a walk begun with the sound off never makes one.
 *
 * WHAT IS LIT IS WHAT IS HELD. The stage's lamps and the rule a figure is
 * checked against are set from the same numbers (light.js), and kept in step
 * by one switch (`coverFor`): where the beam's shadows are not drawn, a trunk
 * gives a figure no cover from it either.
 *
 * ON A LOCAL ADDRESS (qa.js) `?board` puts up the sound board in place of the
 * walk (board.js, fetched only then), and `?stats` a readout over it.
 *
 * THE USAGE PINGS AND THEIR PROOF OF WORK COME WITH THE RELEASE (N11), as
 * they did for Ember Titans: an unlisted page that nobody plays has nothing
 * to report.
 */

import { LANTERNS_CONFIG as CONFIG, LANTERNS_LIGHTNING } from './config.min.js';
import { warmShaders } from '../../shared/js/warmup-1.0.0.min.js';
import { installCardFocusTrap, installCardScrollReset, getProofOfWork } from '../../shared/js/boot-1.0.0.min.js';
import { buildWoods } from './woods.min.js';
import { createStage } from './stage.min.js';
import { createWoodsView } from './woodsview.min.js';
import { createFireView } from './fireview.min.js';
import { createCabinView } from './cabinview.min.js';
import { createEmberView } from './emberview.min.js';
import { createLook } from './look.min.js';
import { installWalk, walkRules } from './walkplay.min.js';
import { createMaker } from './walkmaker.min.js';
import { setProofHash, setMobile } from '../../shared/js/telemetry-1.0.0.min.js';
import { createPings } from './pings.min.js';
import { createThumbs } from './thumbs.min.js';
import { isQaHost, qaOptions, NO_QA, fpsOf, statsLines } from './qa.min.js';
import { createStormView } from './stormview.min.js';
import { createAudio } from './audio.min.js';
import { createHud } from './hud.min.js';
import { createStore } from './store.min.js';

const el = {};
const state = {
    // 'loading', and then 'looking': the view is somebody's.
    phase: 'loading',
    // The card of this file's that is up ('settings', 'walk-help',
    // 'walk-share'), or null.
    card: null,
    // What is kept between visits (store.js).
    settings: null,
    mobile: false,
    // How long the page took to be ready, in seconds, for `?stats`.
    loaded: 0,
    still: false,
    shadows: true,
    seconds: 0,
    // Whether the brightness is being judged (`setChecking`).
    checking: false
};
let qa = NO_QA;
let rules = CONFIG;
let stage = null;
let woods = null;
let woodsView = null;
let look = null;
let store = null;
let stats = null;
// The walk (walkplay.js), which has the whole frame, or the sound board
// (board.js) where a local address has asked for that instead.
let walk = null;
let board = null;
let audio = null;
let checkTimer = null;
let last = 0;
// Whether the canvas is another shape on the page than it was.
let reshaped = false;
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
    return walk ? walk.live() : state.phase === 'looking';
}

/** Whether the tab is hidden. */
function tabHidden() {
    return document.hidden === true || document.visibilityState === 'hidden';
}

// ---- The cards ------------------------------------------------------------------

/** Each card, the element it is, and the button a visitor is put on, which is
 *  the one that closes it. */
const CARDS = [
    ['settings', 'settings-card', 'settings-done-btn'],
    ['walk-help', 'walk-help-card', 'walk-help-done-btn'],
    ['walk-share', 'walk-share-card', 'walk-share-done-btn']
];

/** Show one card, or none. */
function showCard(name) {
    state.card = name;
    for (const [key, id, button] of CARDS) {
        const card = el[id];
        if (!card) continue;
        card.classList.toggle('hidden', key !== name);
        if (key === name && el[button] && el[button].focus) el[button].focus();
    }
    if (name) {
        // Nothing is still held, or half turned, behind a card.
        if (look) look.reset();
    } else if (document.activeElement && document.activeElement.blur) {
        // THE KEYS ARE THE VIEW'S AGAIN. A button that was pressed keeps
        // the focus after its card is hidden in some browsers, and a key
        // pressed on a button is the button's: Space would do nothing at a
        // lantern, and inside a card the arrows would not turn the view.
        document.activeElement.blur();
    }
}

/** Open one of them, from the walk's own card. */
function openSide(name) {
    if (!walk || !CARDS.some(([key]) => key === name)) return;
    if (name === 'settings') syncSettingsCard();
    showCard(name);
}

/** And back to the walk's own card, which puts the focus on the button that
 *  opened it. */
function closeSide() {
    if (!state.card) return;
    // The night the slider was judged by does not outlast its card.
    setChecking(false);
    const side = state.card;
    showCard(null);
    walk.back(side);
}

// ---- The settings ---------------------------------------------------------------

function saveSettings() {
    if (store) store.setSettings(state.settings);
}

/** Give the settings to everything that reads them. */
function applySettings() {
    look.configure({ speed: state.settings.speed, invert: state.settings.invert });
    if (audio) audio.setVolume(state.settings.volume);
    stage.setBrightness(brightnessNow());
}

/** The visitor's brightness, or the one a local address has asked for. */
function brightnessNow() {
    return qa.brightness !== null ? qa.brightness : state.settings.brightness;
}

/** What a slider is at, as it is read out: "55%", and not "0.55". */
function sayPercent(slider, value) {
    const words = `${Math.round(value * 100)}%`;
    if (slider) slider.setAttribute('aria-valuetext', words);
    return words;
}

/** The volume, as the card shows it as well. */
function showVolume() {
    const words = sayPercent(el.volume, state.settings.volume);
    if (el['volume-value']) el['volume-value'].textContent = words;
}

/** The settings card's controls, as the settings stand. */
function syncSettingsCard() {
    const S = state.settings;
    if (el.brightness) el.brightness.value = String(brightnessNow());
    sayPercent(el.brightness, brightnessNow());
    if (el.volume) el.volume.value = String(S.volume);
    showVolume();
    if (el['look-speed']) el['look-speed'].value = String(S.speed);
    sayPercent(el['look-speed'], S.speed);
    if (el['invert-look']) el['invert-look'].checked = S.invert;
    if (el['show-cues']) el['show-cues'].checked = S.cues;
    if (el['play-score']) el['play-score'].checked = S.score;
}

function installSettings(signal) {
    const on = (id, type, go) => { if (el[id]) el[id].addEventListener(type, go, { signal }); };
    for (const [id, K] of [['look-speed', rules.settings.speed], ['volume', rules.settings.volume]]) {
        if (!el[id]) continue;
        el[id].min = String(K.min);
        el[id].max = String(K.max);
        el[id].step = String(K.step);
    }
    on('volume', 'input', () => {
        // (Nothing at all is a volume, so an empty value is not read as one.)
        state.settings.volume = Math.max(0, Math.min(1, Number(el.volume.value)));
        applySettings();
        showVolume();
    });
    on('volume', 'change', saveSettings);
    on('look-speed', 'input', () => {
        state.settings.speed = Number(el['look-speed'].value) || rules.settings.speed.start;
        applySettings();
        sayPercent(el['look-speed'], state.settings.speed);
    });
    on('look-speed', 'change', saveSettings);
    on('invert-look', 'change', () => {
        state.settings.invert = Boolean(el['invert-look'].checked);
        applySettings();
        saveSettings();
    });
    // (The walk reads these two each frame, so there is nothing to apply.)
    on('show-cues', 'change', () => {
        state.settings.cues = Boolean(el['show-cues'].checked);
        saveSettings();
    });
    on('play-score', 'change', () => {
        state.settings.score = Boolean(el['play-score'].checked);
        saveSettings();
    });
    for (const [, , done] of CARDS) on(done, 'click', closeSide);
}

// ---- The brightness check -------------------------------------------------------

/**
 * Get the settings card out of the way of the night the slider is judged by,
 * or put it back (css/experience.css `is-checking`). What is behind it is the
 * walk as it was stopped, which is the best thing there is to judge by: it is
 * what they could not see.
 */
function setChecking(on) {
    if (checkTimer !== null) {
        clearTimeout(checkTimer);
        checkTimer = null;
    }
    const checking = Boolean(on) && state.card === 'settings';
    if (checking === state.checking) return;
    state.checking = checking;
    if (el['settings-card']) el['settings-card'].classList.toggle('is-checking', checking);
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
    slider.step = String(B.step);
    slider.value = String(brightnessNow());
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
        sayPercent(slider, Number(slider.value));
        setChecking(true);
        if (!down) endCheckingSoon();
    }, { signal });
    // Kept for the next visit, once it is let go (PRD 12).
    slider.addEventListener('change', () => {
        state.settings.brightness = Number(slider.value) || B.start;
        saveSettings();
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

// ---- The frame ------------------------------------------------------------------

/** One frame, `delta` seconds on. */
export function frame(delta) {
    state.seconds += delta;
    const began = stats ? performance.now() : 0;
    if (walk) walk.frame(delta);
    else if (board) board.frame(delta);
    if (stats) updateStats(delta, performance.now() - began);
}

function animate() {
    const now = performance.now();
    const delta = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    if (reshaped) {
        reshaped = false;
        stage.refit();
    }
    frame(delta);
}

// ---- The readout (`?stats`, local addresses only) -----------------------------

/** A frame longer than this is one that somebody would notice, in seconds. */
const SLOW = 1 / 25;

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
    stats = { node, frames: 0, seconds: 0, worst: 0, work: 0, lines: [], drawn: stage.drawn(), all: { frames: 0, seconds: 0, slow: 0, worst: 0, scale: 1 } };
}

/** `work` is how long the page's own part of the frame took, in milliseconds. */
function updateStats(delta, work) {
    // (A frame that was not drawn is no reading: there was a card over it.)
    const drawn = stage.drawn();
    if (drawn === stats.drawn) return;
    stats.drawn = drawn;
    const { all } = stats;
    stats.work = Math.max(stats.work, work);
    for (const one of [stats, all]) {
        one.frames += 1;
        one.seconds += Math.max(0, delta);
        one.worst = Math.max(one.worst, delta);
    }
    if (delta > SLOW) all.slow += 1;
    all.scale = Math.min(all.scale, stage.resolution.readout().scale);
    if (stats.seconds < 0.5) return;
    const [width, height] = stage.size();
    stats.lines = statsLines({
        fps: fpsOf(stats.frames, stats.seconds),
        worstMs: stats.worst * 1000,
        readout: stage.resolution.readout(),
        calls: Number(stage.renderer.info.render.calls) || 0,
        triangles: Number(stage.renderer.info.render.triangles) || 0,
        width,
        height,
        shadows: state.shadows,
        mobile: state.mobile,
        workMs: stats.work,
        all: { ...all, loaded: state.loaded }
    });
    stats.node.textContent = stats.lines.join('\n');
    stats.frames = 0;
    stats.seconds = 0;
    stats.worst = 0;
    stats.work = 0;
}

// ---- Init -------------------------------------------------------------------

const IDS = ['game-canvas', 'veil', 'pause-btn', 'sound-btn', 'joystick-zone', 'turn-zone', 'behind-btn',
    'settings-card', 'brightness', 'volume', 'volume-value', 'look-speed', 'invert-look', 'show-cues', 'play-score', 'settings-done-btn',
    'walk-help-card', 'walk-help-done-btn', 'walk-share-card', 'walk-share-title', 'walk-share-stage', 'walk-share-status',
    'walk-share-video-btn', 'walk-share-picture-btn', 'walk-share-link-btn', 'walk-share-avatar', 'make-avatar-link', 'walk-share-done-btn'];

async function init() {
    for (const id of IDS) el[id] = document.getElementById(id);
    el.canvas = el['game-canvas'];
    if (!el.canvas || typeof THREE === 'undefined') return;

    state.mobile = detectMobile();
    state.still = wantsStill();
    if (state.mobile) document.body.classList.add('is-touch');
    // THE USAGE PINGS (pings.js). The visit begins once its hash is in hand, which
    // is solved alongside everything else and holds nothing up. A browser that
    // cannot solve it sends them without.
    setMobile(state.mobile);
    const pings = createPings({ throttle: CONFIG.telemetry.throttle });
    const proven = getProofOfWork(CONFIG.telemetry.proofOfWork);
    if (isQaHost()) qa = qaOptions(window.location.search, CONFIG);
    state.shadows = qa.shadows;
    rules = walkRules(coverFor(CONFIG, state.shadows));
    // A seed for a walk nobody has asked for by number.
    const seed = qa.seed !== null ? qa.seed : Math.floor(Math.random() * 2147483646) + 1;
    const hud = createHud(document);
    hud.show(false);
    // The settings this browser kept from the last visit.
    const B = CONFIG.night.brightness;
    store = createStore(CONFIG.storage, {
        speed: CONFIG.settings.speed,
        brightness: { min: B.least, max: B.most, step: B.step, start: B.start },
        volume: CONFIG.settings.volume
    });
    state.settings = store.settings();

    // BEGUN FIRST OF ALL, in a worker: she is what the page will be waiting
    // for, and the woods can be planted meanwhile.
    const maker = qa.board ? null : createMaker({ mobile: state.mobile });

    updateLoadingStatus('Finding a clearing…', 20);
    stage = createStage(el.canvas, rules, { mobile: state.mobile, shadows: state.shadows });

    updateLoadingStatus('Counting the trees…', 45);
    woods = buildWoods(rules.woods, rules.camp);
    woodsView = createWoodsView(stage.scene, rules, woods, { mobile: state.mobile });

    updateLoadingStatus('Lighting the fire…', 65);
    const fireView = createFireView(stage.scene, rules);
    const emberView = createEmberView(stage.scene, rules, { mobile: state.mobile });
    const cabinView = createCabinView(stage.scene, rules);
    const storm = createStormView(rules, LANTERNS_LIGHTNING, { still: state.still, seed });

    cleanupController = new AbortController();
    const signal = cleanupController.signal;
    const thumbs = createThumbs({ left: el['joystick-zone'], right: el['turn-zone'] }, rules.thumbs, { signal });
    look = createLook({
        canvas: el.canvas,
        behindButton: el['behind-btn'],
        turns: thumbs.turn,
        sight: rules.lens.zoom,
        seat: rules.seat,
        aim: rules.aim,
        signal,
        still: state.still,
        level: state.mobile,
        isActive: viewIsLive,
        // Escape let the mouse go: that is a pause.
        onLock: (locked) => { if (!locked && walk) walk.unlocked(); },
        relock: !state.mobile
    });
    applySettings();

    // The sound, silent: nothing is built until a way to listen is chosen.
    // A local address may choose one ahead of the first press, which is
    // still what starts it.
    audio = createAudio(rules.sound, {
        mobile: state.mobile,
        ear: { x: 0, y: rules.seat.eyeHeight, z: 0 },
        fire: [rules.fire.at.x, rules.fire.at.y, rules.fire.at.z]
    });
    audio.setVolume(state.settings.volume);
    if (qa.listen) audio.setMode(qa.listen, { chosen: false });
    // (She comes while nobody is looking.)
    // THE VISIT ENDS when the page is hidden, which is the one thing a phone is
    // sure to say, or put away. (`end` is once, whichever of them it is.)
    document.addEventListener('visibilitychange', () => {
        if (tabHidden()) pings.end();
        if (!walk) return;
        if (tabHidden()) walk.hide();
        else walk.returned();
    }, { signal });
    window.addEventListener('pagehide', () => pings.end(), { signal });
    if (el['make-avatar-link']) el['make-avatar-link'].addEventListener('click', () => pings.pingFinal('make-avatar'), { signal });

    installCardFocusTrap({ signal });
    installCardScrollReset({ signal });
    window.addEventListener('resize', () => stage.resize(), { signal });
    // (A PHONE THAT IS TURNED OVER SAYS SO BEFORE IT HAS DONE IT, in some
    // browsers, and an address bar comes and goes without a word. So the canvas
    // is watched too. It is fitted on the next frame: to be sized is to be wiped,
    // and by now this one has been drawn.)
    if (typeof ResizeObserver === 'function') {
        const watcher = new ResizeObserver(() => { reshaped = true; });
        watcher.observe(el.canvas);
        signal.addEventListener('abort', () => watcher.disconnect());
    }
    installBrightness(signal);
    installSettings(signal);
    document.addEventListener('keydown', (event) => {
        if (event.code === 'Escape' && !event.repeat) closeSide();
    }, { signal });

    if (qa.board) {
        // Fetched only when asked for, so no visitor ever downloads it.
        const { installSoundBoard } = await import('./board.min.js');
        board = installSoundBoard({ doc: document, stage, woodsView, fireView, emberView, audio, look, rules, still: state.still });
    } else {
        walk = installWalk({
            doc: document, stage, woods, woodsView, fireView, emberView, cabinView, storm, audio, hud, look, thumbs, rules, el,
            settings: () => state.settings, mobile: state.mobile, still: state.still, seed, lit: qa.lanterns, opening: qa.opening, trip: qa.trip, signal, maker, pings,
            side: (name) => openSide(name === 'help' ? 'walk-help' : name), home: CONFIG.site.home.path
        });
    }
    updateLoadingStatus('Almost there…', 85);
    // THE SHADERS BEFORE ANYTHING IS DRAWN WITH THEM, and while she is still being
    // made. They were asked for after a first frame had been drawn, which had
    // made every one of them already, one at a time, with the page stopped.
    const all = [{ scene: stage.scene, camera: stage.camera }];
    await warmShaders(stage.renderer, all);
    if (walk) {
        await walk.met();
        // (What she is made of is in the woods only now that she is.)
        await warmShaders(stage.renderer, all);
        walk.warm();
    }
    // And one frame of it as it begins.
    frame(0);

    updateLoadingStatus('Ready', 100);
    state.loaded = performance.now() / 1000;
    const loading = document.getElementById('loading-screen');
    if (loading) loading.classList.add('hidden');

    if (qa.stats) installStats();
    state.phase = 'looking';
    showCard(null);
    if (walk) walk.open();

    last = performance.now();
    stage.renderer.setAnimationLoop(animate);

    Promise.resolve(proven)
        .then((proof) => setProofHash(proof && proof.hash), () => {})
        .then(() => pings.start(state.mobile ? 'touch' : 'desktop'));
}

/** What the page is doing, for tests and for a look from the console. */
export function getState() {
    return {
        phase: state.phase,
        card: state.card,
        settings: state.settings ? { ...state.settings } : null,
        mobile: state.mobile,
        still: state.still,
        shadows: state.shadows,
        cover: rules.torch.cover,
        seconds: state.seconds,
        checking: state.checking,
        view: look ? { yaw: look.state.yaw, pitch: look.state.pitch, locked: look.state.locked, zoom: look.state.zoom, zoomNow: look.state.zoomNow } : null,
        stats: stats ? [...stats.lines] : null,
        sound: audio ? audio.state() : null,
        board: board ? board.state() : null,
        trunks: woods ? woods.trunks.length : 0,
        treeTriangles: woodsView ? woodsView.triangles : 0,
        walk: walk ? walk.state() : null
    };
}

/** Stop the loop and let go of every listener, for tests. */
function dispose() {
    if (stage && stage.renderer && stage.renderer.setAnimationLoop) stage.renderer.setAnimationLoop(null);
    if (cleanupController) cleanupController.abort();
    cleanupController = null;
    walk = null;
    board = null;
    if (checkTimer !== null) clearTimeout(checkTimer);
    checkTimer = null;
    stats = null;
    if (audio) audio.dispose();
    audio = null;
    store = null;
    state.card = null;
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
        console.error('[Lanterns] 3D init failed, falling back to the 2D site:', err);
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
export const __test__ = { hasWebGL, dispose, stage: () => stage, look: () => look, inside: () => walk };
