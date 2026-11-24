// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * main.js - the orchestrator. Working title Titan Defense (specs/titan).
 *
 * MILESTONE T0, THE GRAY-BOX. One box titan walks out of the fog down the
 * middle lane, past landmarks that are boxes, stands at the line for a few
 * seconds, and starts again. A box gun aims with a mouse, the keys or a
 * thumb, and fires plain tracers that hit nothing. There are no rules, no
 * HUD and no score. It exists so that two things can be judged by eye on a
 * phone and on a desktop before anything is built on them: whether a titan
 * reads as enormous, and whether the fog works.
 *
 * THE PAGE IS UNLISTED: `noindex`, no directory card, no sitemap line. See
 * tests/directory.test.mjs UNRELEASED.
 *
 * What is NOT here yet, on purpose. The proof-of-work gate and the usage
 * pings arrive together at T11: the proof exists to vouch for the pings, so
 * solving it now would be work for nothing. The rules exist (sim.js, T1) and
 * this page does not run them yet: T2 puts them behind the gun. Until then
 * the loop borrows two things from them, the lane each kind walks and the
 * half step that closes its feet at the line. Sound is T8.
 *
 * ON A LOCAL SERVER the address can name a moment to hold for a screenshot
 * (qa.js). A posed titan is frozen, the start card is skipped, and the gun
 * still turns, so a capture is one address and one keypress.
 */

import { TITAN_CONFIG as CONFIG } from './config.min.js';
import { warmShaders } from '../../shared/js/warmup-1.0.0.min.js';
import { lanePoint, walkedAtRange, stageAt, rangeOf } from './field.min.js';
import { buildOf, jointsOf } from './rig.min.js';
import { placeWalker, walkPlacement, speedOf } from './gait.min.js';
import { laneOf } from './titans.min.js';
import { createStage, aimCamera, aimDirection, gunPoint } from './stage.min.js';
import { buildWorld } from './world.min.js';
import { createTitanView } from './titanview.min.js';
import { createGunView } from './gunview.min.js';
import { createTracers } from './effects.min.js';
import { stepCadence } from './gun.min.js';
import { createAim } from './aim.min.js';
import { isQaHost, qaOptions, NO_QA, fpsOf, statsLines } from './qa.min.js';

const state = {
    // 'loading', then 'card' (the start card is up), then 'playing'.
    phase: 'loading',
    mobile: false,
    // How far down its lane the looping titan has walked, and how long it
    // has stood at the line.
    walked: 0,
    held: 0,
    range: CONFIG.stages.release,
    stage: 'hidden',
    rounds: 0
};

let qa = NO_QA;
let stage = null;
let titan = null;
let build = null;
let lane = null;
let frozen = null;
let tracers = null;
let aim = null;
let stats = null;
let cleanupController = null;
let last = 0;
// Primed, so the first frame with the trigger held fires at once.
let cadence = 1 / CONFIG.gun.roundsPerSecond;
let hadLock = false;

const el = {};
const EYE = { x: 0, y: CONFIG.seat.eyeHeight, z: 0 };

// ---- Pure pieces, exported for the suite ----------------------------------

/**
 * One stretch of the gray-box loop: walk the whole lane (its whole steps and
 * the half step that closes the feet, field.js laneFor), stand square on the
 * spot for `hold` seconds, and start again.
 */
export function loopWalk(walked, held, delta, titanBuild, titanLane, hold) {
    const end = titanLane.length;
    if (walked < end) {
        return { walked: Math.min(end, walked + speedOf(titanBuild) * delta), held: 0 };
    }
    if (held + delta >= hold) return { walked: 0, held: 0 };
    return { walked: end, held: held + delta };
}

/**
 * A titan frozen mid-stride with its hips exactly `distance` meters from the
 * gun, for a screenshot. The stride is real (a planted foot, a swinging
 * one), and the whole figure is then slid along its lane so the distance
 * asked for is the distance shown.
 */
export function frozenPlacement(titanBuild, titanLane, distance, stride, gait) {
    const walked = walkedAtRange(titanLane, distance);
    const steps = Math.floor(walked / titanBuild.step);
    const placed = placeWalker(titanBuild, titanLane, (steps + stride) * titanBuild.step, gait);
    const want = lanePoint(titanLane, walked);
    const place = { ...placed.place, x: want.x, z: want.z };
    return { ...placed, place, range: rangeOf(place) };
}

/** The yaw and pitch that put the gun on a titan's head. */
export function lookAtHead(titanBuild, pose, place, eyeHeight) {
    const head = jointsOf(titanBuild, pose, place).headCenter;
    return {
        yaw: Math.atan2(head[0], -head[2]),
        pitch: Math.atan2(head[1] - eyeHeight, Math.hypot(head[0], head[2]))
    };
}

/** A phone or a tablet, asked once. */
function detectMobile() {
    if (typeof window === 'undefined') return false;
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    return Boolean(coarse) || Math.min(window.innerWidth, window.innerHeight) < 600;
}

// ---- Init -------------------------------------------------------------------

async function init() {
    el.canvas = document.getElementById('game-canvas');
    el.blocker = document.getElementById('blocker');
    el.start = document.getElementById('start-btn');
    el.pause = document.getElementById('pause-btn');
    el.reticle = document.getElementById('reticle');
    el.fire = document.getElementById('fire-btn');
    if (!el.canvas || typeof THREE === 'undefined') return;

    state.mobile = detectMobile();
    if (state.mobile) document.body.classList.add('is-touch');
    if (isQaHost()) qa = qaOptions(window.location.search, CONFIG);
    applySiteLinks();

    updateLoadingStatus('Raising the dust…', 20);
    stage = createStage(el.canvas, CONFIG, { mobile: state.mobile });
    if (!qa.fog) stage.setFog(false);

    updateLoadingStatus('Laying out the plain…', 45);
    buildWorld(stage.scene, CONFIG);

    updateLoadingStatus('Waking a titan…', 65);
    build = buildOf(qa.pose || qa.walk || CONFIG.loop.kind, CONFIG.titans);
    // The lane this kind walks: a taller titan stops further out.
    lane = laneOf(build.kind, CONFIG.loop.lane, CONFIG);
    titan = createTitanView(build, CONFIG);
    stage.scene.add(titan.group);

    createGunView(stage.camera, CONFIG);
    tracers = createTracers(stage.scene, CONFIG);

    cleanupController = new AbortController();
    const signal = cleanupController.signal;
    aim = createAim({
        canvas: el.canvas,
        fireButton: el.fire,
        seat: CONFIG.seat,
        aim: CONFIG.aim,
        signal,
        isActive: () => state.phase === 'playing',
        onLock: onLockChange
    });

    if (qa.frozen) {
        frozen = frozenPlacement(build, lane, qa.distance, CONFIG.qa.stride, CONFIG.gait);
        if (qa.look === 'up') {
            const at = lookAtHead(build, frozen.pose, frozen.place, CONFIG.seat.eyeHeight);
            aim.set(at.yaw, at.pitch);
        }
    }

    setupEventListeners(signal);
    // One frame's worth of everything in place, so the shaders warmed below
    // are the ones the first real frame draws.
    frame(0);

    updateLoadingStatus('Almost there…', 85);
    await warmShaders(stage.renderer, [{ scene: stage.scene, camera: stage.camera }]);

    updateLoadingStatus('Ready', 100);
    const loading = document.getElementById('loading-screen');
    if (loading) loading.classList.add('hidden');

    if (isQaHost()) installQaHooks();
    if (qa.stats) installStats();

    state.phase = 'card';
    // A posed titan needs no start card: the address already said what to show.
    if (qa.frozen) begin({ lock: false });
    else if (el.start) el.start.focus();

    last = performance.now();
    stage.renderer.setAnimationLoop(animate);
}

function updateLoadingStatus(message, progress) {
    const statusEl = document.getElementById('load-status');
    const progressEl = document.getElementById('load-progress');
    if (statusEl) statusEl.textContent = message;
    if (progressEl) progressEl.style.width = `${progress}%`;
}

function applySiteLinks() {
    const explore = document.getElementById('explore-link');
    if (explore) explore.href = CONFIG.site.home.path;
}

// ---- The start card and the pause -----------------------------------------

function setChromeVisible(on) {
    for (const node of [el.pause, el.reticle, el.fire]) {
        if (node) node.classList.toggle('visible', on);
    }
}

/** Step in from the start card: the gun goes live and, on a desktop, the
 *  mouse is asked for. This runs from the button's own click, which is the
 *  gesture a browser needs before it will lock the pointer. */
function begin({ lock = true } = {}) {
    if (state.phase !== 'card') return;
    state.phase = 'playing';
    if (el.blocker) el.blocker.classList.add('hidden');
    setChromeVisible(true);
    if (el.start && el.start.blur) el.start.blur();
    if (lock && !state.mobile) aim.lock();
}

/** Back to the start card. Everything held is let go. */
function pause() {
    if (state.phase !== 'playing') return;
    state.phase = 'card';
    aim.reset();
    hadLock = false;
    if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
    if (el.blocker) el.blocker.classList.remove('hidden');
    setChromeVisible(false);
    if (el.start) el.start.focus();
}

/** Escape is how a browser hands the mouse back, so a lock that was held and
 *  is now gone is a pause. A lock that was never granted is not: the keys
 *  still aim. */
function onLockChange(locked) {
    if (locked) {
        hadLock = true;
        return;
    }
    if (hadLock) pause();
}

function setupEventListeners(signal) {
    window.addEventListener('resize', () => stage.resize(), { signal });

    // Keep the view from being pinch-zoomed by iOS Safari, which ignores
    // user-scalable=no. Safari-only gesture events, this page only.
    ['gesturestart', 'gesturechange', 'gestureend'].forEach((type) =>
        document.addEventListener(type, (e) => e.preventDefault(), { passive: false, signal }));

    if (el.start) el.start.addEventListener('click', () => begin(), { signal });
    if (el.pause) el.pause.addEventListener('click', () => pause(), { signal });

    document.addEventListener('keydown', (event) => {
        if (event.defaultPrevented || event.repeat) return;
        if (event.code !== 'Escape' && event.code !== 'KeyP') return;
        const tag = event.target && event.target.tagName ? String(event.target.tagName).toUpperCase() : '';
        if (event.code === 'KeyP' && (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT')) return;
        if (state.phase === 'playing' && !qa.frozen) pause();
    }, { signal });

    // A hidden tab, and a page put away in the back and forward cache, both
    // come back to the start card and never to a gun that is already live.
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden' && !qa.frozen) pause();
    }, { signal });
    window.addEventListener('pagehide', () => { if (!qa.frozen) pause(); }, { signal });
}

// ---- The frame --------------------------------------------------------------

function animate() {
    const now = performance.now();
    // A frame longer than a tenth of a second is a tab coming back, not time
    // the titan should be made to catch up on.
    const delta = Math.min(Math.max((now - last) / 1000, 0), 0.1);
    last = now;
    frame(delta);
}

/** Fire one round: from the muzzle, at the point straight down the sight. */
function fireRound(yaw, pitch) {
    const muzzle = gunPoint(CONFIG.gun.muzzle, yaw, pitch, EYE.y);
    const sight = aimDirection(yaw, pitch);
    const dx = EYE.x + sight.x * CONFIG.gun.convergeAt - muzzle.x;
    const dy = EYE.y + sight.y * CONFIG.gun.convergeAt - muzzle.y;
    const dz = EYE.z + sight.z * CONFIG.gun.convergeAt - muzzle.z;
    const length = Math.hypot(dx, dy, dz) || 1;
    tracers.fire(muzzle, { x: dx / length, y: dy / length, z: dz / length });
    state.rounds += 1;
}

/** One frame: the gun, the titan, the tracers, and the draw. */
export function frame(delta) {
    const playing = state.phase === 'playing';
    const pointed = aim.update(delta);
    aimCamera(stage.camera, pointed.yaw, pointed.pitch);

    let placed = frozen;
    if (!placed) {
        if (playing) {
            const next = loopWalk(state.walked, state.held, delta, build, lane, CONFIG.loop.hold);
            state.walked = next.walked;
            state.held = next.held;
        }
        placed = walkPlacement(build, lane, state.walked, CONFIG.gait);
    }
    titan.apply(placed.pose, placed.place);
    state.range = placed.range;
    state.stage = stageAt(placed.range, CONFIG.stages);

    if (pointed.fire) {
        const due = stepCadence(cadence, delta, 1 / CONFIG.gun.roundsPerSecond, CONFIG.gun.maxPerFrame);
        cadence = due.accumulator;
        for (let i = 0; i < due.rounds; i++) fireRound(pointed.yaw, pointed.pitch);
    } else {
        cadence = 1 / CONFIG.gun.roundsPerSecond;
    }
    if (playing) tracers.update(delta, EYE);

    stage.draw(delta);
    if (stats) updateStats(delta);
}

// ---- QA aids, on a local server only --------------------------------------

/** Put the readout on the page. Built here rather than in the markup, since
 *  no visitor ever sees it, and styled through the CSSOM, which the page's
 *  policy (style-src 'self') allows where a style attribute it would not. */
function installStats() {
    const node = document.createElement('pre');
    node.id = 'qa-stats';
    node.setAttribute('aria-hidden', 'true');
    Object.assign(node.style, {
        position: 'fixed', left: '8px', top: 'max(8px, env(safe-area-inset-top))', zIndex: '120',
        margin: '0', padding: '6px 8px', font: '11px/1.35 ui-monospace, Menlo, monospace',
        color: '#f3ece2', background: 'rgba(0, 0, 0, 0.6)', borderRadius: '6px',
        pointerEvents: 'none', whiteSpace: 'pre'
    });
    document.body.appendChild(node);
    stats = { node, frames: 0, seconds: 0 };
}

function updateStats(delta) {
    stats.frames += 1;
    stats.seconds += Math.max(0, delta);
    if (stats.seconds < 0.5) return;
    stats.node.textContent = statsLines({
        fps: fpsOf(stats.frames, stats.seconds),
        readout: stage.resolution.readout(),
        calls: stage.renderer.info.render.calls,
        triangles: stage.renderer.info.render.triangles,
        width: window.innerWidth,
        height: window.innerHeight,
        range: state.range,
        stage: state.stage
    }).join('\n');
    stats.frames = 0;
    stats.seconds = 0;
}

/** Console hooks for the screenshot pass. */
function installQaHooks() {
    // Where the titan is and what the gun is doing, right now.
    window.titanState = () => getState();
    // Full resolution, held, for a capture.
    window.titanCapture = (on = true) => stage.resolution.pin(on);
}

export function getState() {
    return {
        ...state,
        qa,
        kind: build ? build.kind : null,
        yaw: aim ? aim.state.yaw : 0,
        pitch: aim ? aim.state.pitch : 0,
        tracers: tracers ? tracers.active() : 0
    };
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
        console.error('[Titan] 3D init failed, falling back to the 2D site:', err);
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
export const __test__ = { begin, pause, onLockChange, fireRound, hasWebGL };
