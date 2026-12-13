// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * main.js - the page's orchestrator.
 *
 * THERE IS STILL NOTHING TO PLAY (TASKS N1 and N2), BUT THE VIEW TURNS. This
 * builds the place, the lights, the figures and the air, and lets the
 * visitor look round the camp from the seat: with a locked mouse, the keys,
 * or a finger (look.js). A visitor opens on a card saying the experience is
 * still being built, and may put it away to look. On a local address one of
 * the look proof's frames is staged (`?proof=1` to `6`, qa.js), with no
 * card over it, and the view is free from there.
 *
 * WHAT IS HERE IS WHAT EVERYTHING LATER STANDS ON: one place built from
 * woods.js's records, the stage's lights solved from the rule of light, and
 * the two kept in step by one switch (`coverFor`): where the beam's shadows
 * are not drawn, a trunk gives a figure no cover from it either, so what
 * looks lit is always what is held (PLANNING 4.3). The dust in the air is
 * lit by the same rule, every frame, so it shows where the light is.
 *
 * ONE LINE OF WORDS, WHEN IT IS NEEDED (`hintFor`). Once the card is away a
 * visitor is told how to look round, for as long as they have not, and
 * told again how to get the mouse back if they let it go.
 *
 * THE SOUND IS BUILT AND SILENT (TASKS N2). A visitor has no way to turn it
 * on yet: that is the welcome card's, at N3, and until a way to listen is
 * chosen no audio context exists. On a local address `?board` brings the
 * sound board (board.js, fetched only then), which is the listen proof:
 * each voice from any side of the camp, with the view free to turn toward
 * it. Each frame the listener is turned to the view and the fire's roar
 * follows the fire, so what is heard is where it is seen.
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
import { cueOf, nextPop } from './sound.min.js';

const el = {};
const state = {
    phase: 'loading',
    mobile: false,
    still: false,
    shadows: true,
    proof: null,
    seconds: 0,
    // How far the visitor has turned the view since the card went away,
    // where it pointed a frame ago, and whether the mouse has ever been
    // theirs.
    turned: 0,
    lastView: null,
    wasLocked: false,
    hint: '',
    motes: 0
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
let staged = null;
let stats = null;
let audio = null;
// What the sound board has asked for: the bed's state, and voices waiting
// for their moment, each `{ at, voice, spot }` on the page's own clock.
const board = { off: false, wind: 0, pending: [] };
// When the fire next cracks, on the page's own clock.
let popAt = 0;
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

/** How far a visitor turns the view before they plainly know how: about
 *  twenty degrees, in radians. */
export const KNOWS_HOW = 0.35;

/**
 * The one line that tells a visitor how to look round, or nothing.
 * `looking` is whether the view is theirs, `turned` how far they have
 * turned it, `canLock` whether this browser can hand over the mouse,
 * `locked` whether it has, and `wasLocked` whether it ever did.
 */
export function hintFor({ looking, mobile, canLock, locked, turned, wasLocked }) {
    if (!looking) return '';
    if (mobile) return turned < KNOWS_HOW ? 'Drag to look around.' : '';
    // They had the mouse and let it go: say how to get it back.
    if (canLock && wasLocked && !locked) return 'Click the view to look around again.';
    if (turned >= KNOWS_HOW) return '';
    if (canLock && locked) return 'Move the mouse to look around. Press Escape to let go.';
    if (canLock) return 'Click the view to look around with the mouse, or use the arrow keys.';
    return 'Use the arrow keys to look around.';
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

/** Whether the view is the visitor's to turn: not behind the card. */
function viewIsLive() {
    return state.phase === 'looking';
}

/** Show the one card, or put it away. */
function showNotice(on) {
    const card = el['notice-card'];
    if (!card) return;
    card.classList.toggle('hidden', !on);
    state.phase = on ? 'notice' : 'looking';
    if (on) {
        // Nothing is still held, or half turned, behind a card.
        if (look) look.reset();
        if (el['notice-look-btn'] && el['notice-look-btn'].focus) el['notice-look-btn'].focus();
    }
}

/** Put a staged frame on the stage: the lights and whoever is out there.
 *  The view is the visitor's, and starts where the frame points. */
function applyFrame(frame) {
    look.set(frame.yaw, frame.pitch);
    // Being pointed somewhere is not the visitor turning.
    state.lastView = { yaw: look.state.yaw, pitch: look.state.pitch };
    stage.setTorch(frame.torch, frame.dim);
    stage.setFlare(frame.flare);
    stage.setFlash(frame.flash ? 1 : 0);
    stage.setFill(qa.fill);
    watchers.place(frame.figures);
}

/** What the rule of light needs to know about this frame. */
function lightNow() {
    return {
        yaw: look.state.yaw,
        pitch: look.state.pitch,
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

/**
 * The frame's sound: the listener turned to the view, the bed following
 * the fire, the fire's own cracks, and whatever the sound board has asked
 * for as each comes due. Each cue is made at the moment it sounds, so on
 * speakers it is panned for where the view points then.
 */
function frameSound() {
    audio.listen(look.state.yaw, look.state.pitch);
    audio.bed({ fuel: staged.fuel, wind: board.wind, off: board.off });
    if (!audio.isOn()) {
        // Nothing asked for in silence is kept to sound later, all at once,
        // when the sound comes on.
        if (board.pending.length) board.pending = [];
        return;
    }
    const S = rules.sound;
    // A fire that was out and has been fed cracks again.
    if (!Number.isFinite(popAt) && staged.fuel > 0) popAt = state.seconds;
    if (state.seconds >= popAt) {
        // A crack that was coming when the fire went out never comes.
        if (popAt > 0 && !board.off && staged.fuel > 0) audio.play([cueOf('pop', fireSpot(), listenerNow(), S)]);
        popAt = nextPop(state.seconds, staged.fuel, Math.random, S.bed.fire.pops);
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

/** Say the hint, when it changes. */
function refreshHint() {
    const words = hintFor({
        // A frame staged for a capture has nothing written over it, and
        // neither has the view behind the sound board.
        looking: viewIsLive() && qa.proof === null && !qa.board,
        mobile: state.mobile,
        canLock: look.canLock(),
        locked: look.state.locked,
        turned: state.turned,
        wasLocked: state.wasLocked
    });
    if (words === state.hint) return;
    state.hint = words;
    const node = el['look-hint'];
    if (!node) return;
    node.textContent = words;
    node.classList.toggle('hidden', !words);
}

/** One frame: the view turns, the fire shimmers, the air drifts. */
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
    const shimmer = fireView.update(state.seconds, staged.fuel, { still: state.still });
    stage.setFire(staged.fuel, { shimmer });
    state.motes = air.update(state.seconds, lightNow(), { still: state.still });
    frameSound();
    refreshHint();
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

async function init() {
    for (const id of ['game-canvas', 'notice-card', 'notice-look-btn', 'notice-home-link', 'look-hint']) el[id] = document.getElementById(id);
    el.canvas = el['game-canvas'];
    if (!el.canvas || typeof THREE === 'undefined') return;
    // Nothing to say yet.
    if (el['look-hint']) el['look-hint'].classList.add('hidden');

    state.mobile = detectMobile();
    state.still = wantsStill();
    if (state.mobile) document.body.classList.add('is-touch');
    if (isQaHost()) qa = qaOptions(window.location.search, CONFIG);
    state.proof = qa.proof;
    state.shadows = qa.shadows;
    rules = coverFor(CONFIG, state.shadows);
    if (el['notice-home-link']) el['notice-home-link'].setAttribute('href', CONFIG.site.home.path);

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
        seat: rules.seat,
        aim: rules.aim,
        signal,
        still: state.still,
        isActive: viewIsLive,
        onLock: (locked) => { if (locked) state.wasLocked = true; },
        relock: !state.mobile
    });
    const which = qa.proof === null ? rules.qa.home : rules.qa.proof[qa.proof];
    staged = stageProof(which, woods, rules, qa);
    applyFrame(staged);

    // The sound, silent: nothing is built until a way to listen is chosen.
    // A local address may choose one ahead of the first press, which is
    // still what starts it.
    audio = createAudio(rules.sound, {
        mobile: state.mobile,
        ear: { x: 0, y: rules.seat.eyeHeight, z: 0 },
        fire: fireSpot()
    });
    if (qa.listen) audio.setMode(qa.listen, { chosen: false });
    // A tab nobody is looking at makes no sound.
    document.addEventListener('visibilitychange', () => {
        audio.silence({ held: document.hidden === true || document.visibilityState === 'hidden', over: false });
    }, { signal });

    installCardFocusTrap({ signal });
    installCardScrollReset({ signal });
    window.addEventListener('resize', () => stage.resize(), { signal });
    if (el['notice-look-btn']) {
        el['notice-look-btn'].addEventListener('click', () => {
            showNotice(false);
            // The press is the gesture a browser wants before it hands
            // over the mouse.
            if (!state.mobile) look.lock();
        }, { signal });
    }

    // One frame's worth of everything in place, so the shaders warmed below
    // are the ones the first real frame draws.
    frame(0);
    updateLoadingStatus('Almost there…', 85);
    await warmShaders(stage.renderer, [{ scene: stage.scene, camera: stage.camera }]);

    updateLoadingStatus('Ready', 100);
    const loading = document.getElementById('loading-screen');
    if (loading) loading.classList.add('hidden');

    if (qa.stats) installStats();
    if (qa.board) await installSoundBoard();
    // A frame staged for a capture has nothing over it, and neither has
    // the view behind the sound board.
    showNotice(qa.proof === null && !qa.board);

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
        hint: state.hint,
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
    stats = null;
    if (audio) audio.dispose();
    audio = null;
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
export const __test__ = { hasWebGL, dispose, showNotice, stage: () => stage, woods: () => woods, look: () => look, audio: () => audio };
