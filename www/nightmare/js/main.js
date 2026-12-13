// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * main.js - the page's orchestrator.
 *
 * AT N0 THERE IS NOTHING TO PLAY (TASKS N0). This builds the place, the
 * lights and the figures, and holds one still frame: the camp from the
 * seat, with a card saying the experience is still being built, or, on a
 * local address, one of the look proof's frames (`?proof=1` to `6`, qa.js)
 * with no card over it. The view does not turn yet. Input is N1's.
 *
 * WHAT IS HERE IS WHAT EVERYTHING LATER STANDS ON: one place built from
 * woods.js's records, the stage's lights solved from the rule of light, and
 * the two kept in step by one switch (`coverFor`): where the beam's shadows
 * are not drawn, a trunk gives a figure no cover from it either, so what
 * looks lit is always what is held (PLANNING 4.3).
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
import { isQaHost, qaOptions, stageProof, NO_QA } from './qa.min.js';

const el = {};
const state = {
    phase: 'loading',
    mobile: false,
    still: false,
    shadows: true,
    proof: null,
    seconds: 0
};
let qa = NO_QA;
let rules = CONFIG;
let stage = null;
let woods = null;
let woodsView = null;
let watchers = null;
let fireView = null;
let staged = null;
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

/** Show the one card, or put it away. */
function showNotice(on) {
    const card = el['notice-card'];
    if (!card) return;
    card.classList.toggle('hidden', !on);
    state.phase = on ? 'notice' : 'looking';
    if (on && el['notice-look-btn'] && el['notice-look-btn'].focus) el['notice-look-btn'].focus();
}

/** Put a staged frame on the stage: the view, the fire, the lights and
 *  whoever is out there. */
function applyFrame(frame) {
    aimCamera(stage.camera, frame.yaw, frame.pitch);
    stage.setTorch(frame.torch, frame.dim);
    stage.setFlare(frame.flare);
    stage.setFlash(frame.flash ? 1 : 0);
    stage.setFill(qa.fill);
    watchers.place(frame.figures);
}

/** One frame: the fire shimmers, and everything else stands still. */
export function frame(delta) {
    state.seconds += delta;
    const shimmer = fireView.update(state.seconds, staged.fuel, { still: state.still });
    stage.setFire(staged.fuel, { shimmer });
    stage.draw(delta);
}

function animate() {
    const now = performance.now();
    const delta = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    frame(delta);
}

// ---- Init -------------------------------------------------------------------

async function init() {
    for (const id of ['game-canvas', 'notice-card', 'notice-look-btn', 'notice-home-link']) el[id] = document.getElementById(id);
    el.canvas = el['game-canvas'];
    if (!el.canvas || typeof THREE === 'undefined') return;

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

    updateLoadingStatus('Counting the trees…', 45);
    woods = buildWoods(rules.woods, rules.camp);
    woodsView = createWoodsView(stage.scene, rules, woods);
    watchers = createWatcherView(stage.scene, rules);

    updateLoadingStatus('Lighting the fire…', 65);
    fireView = createFireView(stage.scene, rules);
    const which = qa.proof === null ? rules.qa.home : rules.qa.proof[qa.proof];
    staged = stageProof(which, woods, rules, qa);
    applyFrame(staged);

    cleanupController = new AbortController();
    const signal = cleanupController.signal;
    installCardFocusTrap({ signal });
    installCardScrollReset({ signal });
    window.addEventListener('resize', () => stage.resize(), { signal });
    if (el['notice-look-btn']) el['notice-look-btn'].addEventListener('click', () => showNotice(false), { signal });

    // One frame's worth of everything in place, so the shaders warmed below
    // are the ones the first real frame draws.
    frame(0);
    updateLoadingStatus('Almost there…', 85);
    await warmShaders(stage.renderer, [{ scene: stage.scene, camera: stage.camera }]);

    updateLoadingStatus('Ready', 100);
    const loading = document.getElementById('loading-screen');
    if (loading) loading.classList.add('hidden');

    // A frame held for a capture has nothing over it.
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
export const __test__ = { hasWebGL, dispose, showNotice, stage: () => stage, woods: () => woods };
