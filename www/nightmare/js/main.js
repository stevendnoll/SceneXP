// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * main.js - the page's orchestrator.
 *
 * AT N1 THERE IS STILL NOTHING TO PLAY (TASKS N1), BUT THE VIEW TURNS. This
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

/** Say the hint, when it changes. */
function refreshHint() {
    const words = hintFor({
        // A frame staged for a capture has nothing written over it.
        looking: viewIsLive() && qa.proof === null,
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
    // A frame staged for a capture has nothing over it.
    showNotice(qa.proof === null);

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
export const __test__ = { hasWebGL, dispose, showNotice, stage: () => stage, woods: () => woods, look: () => look };
