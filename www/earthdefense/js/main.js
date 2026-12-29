// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * main.js - Application entry point for the Earth Defense experience.
 *
 * M7 SCOPE. The world flies (M2), the installations ride Earth and the Moon
 * (M3), the guns work (M4), the fleet is on its way in (M5), it is a game that
 * can be won and lost and started again (M6), and now it makes a noise. What is
 * left is the accessibility and performance pass (M8) and shipping it (M9).
 *
 * SOUND IS REINFORCEMENT AND NOTHING ELSE. Every cue duplicates something that
 * is already on screen and already in the live region, so a muted visitor and a
 * deaf visitor lose nothing at all (PRD 8.5). That is a rule about what may be
 * wired here in future as much as a description of what is wired now.
 *
 * THE STATE MACHINE IS THE SPINE FROM HERE. `gamestate-1.0.0` decides which of
 * briefing, playing, paused, won, and lost the experience is in, and every
 * screen and every part of the frame loop follows from that one answer rather
 * than from a flag of its own. The welcome overlay IS the briefing, which is
 * why the raiders now hold their positions until the visitor takes the helm:
 * before M6 the fleet closed in while the dedication was still being read.
 *
 * This file owns the seam between the shared parts and the scene: flight
 * (flight-1.0.0) deals only in plain numbers, and this is where those numbers
 * become a camera. That split is deliberate. It keeps every line of the flight
 * maths testable with real values, and it means the same module could fly
 * something other than a camera in a later game.
 *
 * The same shape holds for the guns. `targeting` is given a view, a candidate
 * list, and a rules object, and hands back an id: it never sees the scene
 * graph. `weapons` is given that id and two muzzle points, and never learns
 * what an installation is. Everything scenario-specific is in this file and in
 * config.js, which is what makes the six shared modules reusable by the next
 * space game rather than by this one only.
 *
 * The full init order is in the PRD, section 9.6.
 */

import { EARTHDEFENSE_CONFIG, spawnPosition } from './config.min.js';
import { getProofOfWork, bufToHex, installCardFocusTrap, shieldOverlayControl, installCardScrollReset } from '../../shared/js/boot-1.0.0.min.js';
import { warmShaders } from '../../shared/js/warmup-1.0.0.min.js';
import {
    initSpace, renderSpace, renderInset, resizeSpace, setMaxPixelRatio,
    getRenderer, getWorldCamera, getOverlayCamera, isTouchDevice
} from '../../shared/js/space-1.0.0.min.js';
import {
    initFlight, updateFlight, getFlightState, setTargetSpeedFraction,
    setLookSensitivity, setInvertPitch, setPerimeter, onPerimeterChange,
    setConstrainPosition, setPaused, isTriggerHeld
} from '../../shared/js/flight-1.0.0.min.js';
import {
    initWorld, updateWorld, resetWorld, getBody, getOccluders, getStructures, getStructure,
    resetStructures, targetCandidates, damageStructure
} from './world.min.js';
import { altitudeFloorAdjust } from '../../shared/js/bodies-1.0.0.min.js';
import { pickTarget } from '../../shared/js/targeting-1.0.0.min.js';
import {
    initWeapons, updateWeapons, registerDamageable, applyDamage, onHit,
    clearDamageables, spawnDestruction, disposeWeapons, getWeaponsGroup
} from '../../shared/js/weapons-1.0.0.min.js';
import {
    initGameState, resetRun, transition, getState as gamePhase, isPlaying, isOver,
    noteDestroyed, getCounters, loseLife, livesRemaining, endedByLives,
    tick, elapsed, onStateChange, bestTime, recordBestTime, disposeGameState
} from '../../shared/js/gamestate-1.0.0.min.js';
import {
    initCockpit, resizeCockpit, muzzleWorldPositions, setCockpitFiring,
    disposeCockpit
} from './cockpit.min.js';
import {
    initFleet, updateFleet, resetFleet, getShips, fleetCandidates,
    destroyShip, flashShield, getAlert, setFleetVisible, disposeFleet
} from './fleet.min.js';
import {
    initIntro, updateIntro, startIntro, endIntro, introEye,
    isIntroRunning, setIntroReduced, disposeIntro
} from './intro.min.js';
import {
    setMartianReduced, martianCaption, takeMartianAnnouncement
} from './martian.min.js';
import { initHud, updateHud, projectToScreen, getProjection, disposeHud } from './hud.min.js';
import {
    initReplay, updateReplay, startShipReplay, startInsetReplay, shipReplayEye,
    getInsetCamera, isShipReplayRunning, isInsetRunning, isReplayRunning,
    disposeReplay
} from './replay.min.js';
import {
    initFinale, updateFinale, startFinale, endFinale, finaleEye, finaleWash,
    isFinaleRunning, getFinaleKind, setFinaleReduced, onFinaleBurst, disposeFinale
} from './finale.min.js';
import {
    initAudio, setEngineThrottle, setMuted, setSuspended, setEngineSilenced,
    playFire, playHit, playDestruction, playAlert, playLock, disposeAudio
} from './audio.min.js';
import { track, trackFinal, setProofHash, setMobile } from '../../shared/js/telemetry-1.0.0.min.js';
import { installShare } from '../../shared/js/share-1.0.0.min.js';
import { createPromoCard, createDirectoryLink } from '../../shared/js/promo-1.0.0.min.js';

// ---- Application state ----------------------------------------------------

// `isPaused` is deliberately NOT here. Whether the game is running is
// gamestate's answer now, and a second flag beside it would be one more thing
// to keep in step and one more way for the pause panel and the simulation to
// disagree about what is happening.
const state = {
    isRunning: false,
    isLoaded: false,
    lastTime: 0,
    isMobile: false
};

const settings = {
    lookSensitivity: 1.0,
    invertPitch: false,
    reducedFx: false,
    muted: false
};

let canvas, loadingScreen, blocker, touchControls, hud;
let throttleReadout, perimeterNotice, flightStatus;
let speedometer, speedoForward, speedoReverse, speedoDemand, speedoZero;
let speedoGhostForward, speedoGhostReverse;
let pauseModal, pauseBtn, pauseTitle, pauseSubtitle, cardDismiss, cardSettings, briefingMenuBtn;
let skipIntroBtn, introCaption, introCaptionLine, introAnnounce;
let reticle, lockBracket, combatStatus;
let replayInset, replayCaption;
let endModal, endTitle, endSubtitle, endTime, endSaved, endDestroyed, endBest;
let scene = null;
let overlayScene = null;
let cleanupController = null;

let _sessionStart = 0;
let _sessionEnded = false;
let _announcedThrottle = null;
// The whole numbers the speed readout is currently showing, so the string is
// built when they move rather than on every frame.
let _shownSpeed = null;
// The speedometer's geometry, solved once from config.flight at init so the
// bar never disagrees with the ship it is measuring. See `layOutSpeedometer`.
let _speedoZeroPct = 20;
let _speedoUnitPct = 0.02;
// The last percentages written to the meter, rounded to a tenth. Speed moves
// continuously, so without this a ship holding a steady throttle would still
// rewrite four style properties sixty times a second for no visible change.
let _shownFillFwd = null;
let _shownFillRev = null;
let _shownGhostFwdNear = null;
let _shownGhostFwdFar = null;
let _shownGhostRevNear = null;
let _shownGhostRevFar = null;
let _shownDemand = null;
let _shownAtRest = null;
let _announcedLock = null;
let _announcedAlert = null;
let _hullHitTimer = 0;
let _event = null;
let _eventTimer = 0;
// The visitor's own survival. Hull points absorb enemy fire and refill with
// each life; the two timers are the wreck and the grace period after it.
let _hullPoints = 0;
let _respawnTimer = 0;
// Whether the opening shot is still owed the visitor a welcome screen. True
// from the moment the shot starts until the frame after it stops, however it
// stopped. A flag rather than `isIntroRunning()` for the same reason
// `_finaleOffered` is one: from outside, "has not started" and "has finished"
// look identical, and only one of them means put the briefing up.
let _introPending = false;
// An end screen that is waiting for a destruction replay to finish, and the
// rectangle the replay window is drawn into. Both null for almost the whole run.
let _endScreenPending = null;
// Whether the ending shot for the pending outcome has been offered yet. A flag
// rather than a check on the finale itself, because "has not started" and "has
// finished" look identical from outside and one of them means play it.
let _finaleOffered = false;
// Seconds still owed to the destruction that ended the run before any ending
// may take the camera. See `advanceEndScreen` and `config.finale.beat`.
let _endBeat = 0;
// The wash class currently on the body, so the two are never both up and a
// restart cannot leave one behind.
let _finaleWash = '';
// Where the ship was destroyed, kept so the ending shot can pick up the orbit
// the replay was already flying around it.
let _lastWreck = null;
let _insetRect = null;
// Secondary detonations still to go off, soonest first, and the clock they are
// due against. Empty for almost the whole run.
const _aftershocks = [];
let _aftershockClock = 0;
// Where they go off relative to the wreck. Fixed, so a destruction looks the
// same every time it is watched, and unit length so `offset` means units.
const AFTERSHOCK_DIRS = [
    { x: 0.62, y: 0.35, z: -0.70 },
    { x: -0.66, y: -0.29, z: 0.69 }
];
let _invulnerable = 0;
// Seconds of drawing owed while the pause panel is up. See shouldDrawThisFrame.
let _pausedRenderDebt = 0;
const PAUSED_FRAME_SECONDS = 0.1;

// The view handed to pickTarget. Rewritten in place each frame rather than
// rebuilt, because this runs sixty times a second.
const _view = { eye: { x: 0, y: 0, z: 0 }, forward: { x: 0, y: 0, z: -1 } };
const _targetRules = { coneRadians: 0, range: 0, allegiance: null, occluders: null };
// Where a trigger press with nothing locked sends its tracer. Reused per frame
// for the same reason as _view.
const _boresight = { x: 0, y: 0, z: 0 };
// What the raiders are told about the visitor, and the combined candidate list
// the guns choose from. Both reused, for the same reason as _view.
const _player = { position: { x: 0, y: 0, z: 0 }, forward: { x: 0, y: 0, z: -1 } };
const _candidates = [];
const _hudView = {
    camera: null, elapsed: 0, structuresRemaining: 0, shipsRemaining: 0,
    ships: null, bodies: null, alert: null, event: null, lives: 0, hull: 0,
    playerPosition: null
};
// One record per navigable body, rewritten in place. bodies-1.0.0 also offers
// `bodyPositions()`, which builds a fresh object per body per call: fine once,
// wasteful sixty times a second on a phone.
const _bodies = {};

// ---- Initialization -------------------------------------------------------

async function init() {
    state.isMobile = isTouchDevice();
    setMobile(state.isMobile);

    canvas = document.getElementById('game-canvas');
    loadingScreen = document.getElementById('loading-screen');
    blocker = document.getElementById('blocker');
    touchControls = document.getElementById('touch-controls');
    hud = document.getElementById('hud');
    throttleReadout = document.getElementById('throttle-readout');
    speedometer = document.getElementById('speedometer');
    speedoForward = document.getElementById('speedo-fwd');
    speedoReverse = document.getElementById('speedo-rev');
    speedoGhostForward = document.getElementById('speedo-ghost-fwd');
    speedoGhostReverse = document.getElementById('speedo-ghost-rev');
    speedoDemand = document.getElementById('speedo-demand');
    speedoZero = document.getElementById('speedo-zero');
    layOutSpeedometer();
    perimeterNotice = document.getElementById('perimeter-notice');
    flightStatus = document.getElementById('flight-status');
    pauseModal = document.getElementById('pause-modal');
    pauseBtn = document.getElementById('pause-btn');
    pauseTitle = document.getElementById('pause-title');
    pauseSubtitle = document.getElementById('pause-subtitle');
    cardDismiss = document.getElementById('card-dismiss');
    cardSettings = document.getElementById('card-settings');
    briefingMenuBtn = document.getElementById('briefing-menu-btn');
    skipIntroBtn = document.getElementById('skip-intro-btn');
    introCaption = document.getElementById('intro-caption');
    introCaptionLine = document.getElementById('intro-caption-line');
    introAnnounce = document.getElementById('intro-announce');
    reticle = document.getElementById('reticle');
    lockBracket = document.getElementById('lock-bracket');
    combatStatus = document.getElementById('combat-status');
    replayInset = document.getElementById('replay-inset');
    replayCaption = document.getElementById('replay-caption');
    endModal = document.getElementById('end-modal');
    endTitle = document.getElementById('end-title');
    endSubtitle = document.getElementById('end-subtitle');
    endTime = document.getElementById('end-time');
    endSaved = document.getElementById('end-saved');
    endDestroyed = document.getElementById('end-destroyed');
    endBest = document.getElementById('end-best');

    if (!canvas) return;

    // The touch controls EXIST from here but are not revealed yet. See
    // `showPlayChrome`: nothing you fly with belongs on screen during the
    // briefing, and on a phone that is most of the lower half of the frame.
    if (state.isMobile) document.body.classList.add('is-touch-device');
    applyHelpVisibility();
    applySiteLinks();

    updateLoadingStatus('Verifying your browser…', 10);
    const proof = await getProofOfWork(EARTHDEFENSE_CONFIG.proofOfWork);
    setProofHash(proof && proof.hash);

    updateLoadingStatus('Initializing renderer…', 25);
    scene = initSpace(canvas, EARTHDEFENSE_CONFIG);
    // Yaw then pitch, with no third angle, is what keeps roll out of the scene.
    const camera = getWorldCamera();
    if (camera && camera.rotation) camera.rotation.order = 'YXZ';

    updateLoadingStatus('Placing the planets…', 45);
    await buildWorldWithTextures();

    updateLoadingStatus('Warming the engines…', 88);
    loadSettings();
    startFlight();
    // AND SAY OUT LOUD THAT NOBODY IS FLYING IT YET.
    //
    // `initFlight` resets its own paused flag to false, correctly, because it is
    // also what a respawn calls and a respawned ship is immediately live. The
    // one place that would otherwise say otherwise is `handleStateChange`, and
    // that is deliberately NOT fired for the opening briefing: `initGameState`
    // enters it without calling back, because nobody has subscribed yet. So
    // between boot and the helm the flight model believed it was live, and
    // nothing had lied to it, nobody had told it the truth.
    //
    // WHAT THAT COST WAS THE CURSOR. `flight-1.0.0` grabs the pointer lock on a
    // canvas click whenever it is not paused. Through the briefing proper the
    // welcome overlay covers the canvas and swallows those clicks, so it never
    // showed. Through the OPENING SHOT the overlay is hidden, and hidden here
    // means `pointer-events: none`, so a click during the cinematic went
    // straight through to the canvas and took the cursor. The shot then ended,
    // the welcome screen arrived, and every subsequent click was delivered to
    // the locked canvas instead of to the button: "Take the helm" could not be
    // reached with a mouse at all until the visitor guessed at Escape.
    //
    // The lock is taken in exactly one place now, `beginFlight`, which is the
    // moment it is actually wanted.
    setPaused(true);
    startCombat();
    // Again, now that the burst pools exist. `loadSettings` runs before the
    // weapons are built, so its call could only reach the pixel ratio and the
    // starfield.
    applyReducedFx();

    setupEventListeners();

    // Build the shaders now, behind the loading screen, rather than on the
    // first frame where they would freeze the scene the moment it appears
    // (shared warmup part).
    // The world and then the cockpit drawn over it, as renderSpace does.
    updateLoadingStatus('Preparing the view…', 95);
    await warmShaders(getRenderer(), [
        { scene, camera: getWorldCamera() },
        { scene: overlayScene, camera: getOverlayCamera() }
    ]);

    updateLoadingStatus('Ready', 100);
    setTimeout(() => {
        if (loadingScreen) loadingScreen.classList.add('hidden');
        state.isLoaded = true;
        // The opening shot, if it can run, and the briefing straight away if it
        // cannot. `revealBriefing` is what the shot itself ends on, so there is
        // one description of what "the welcome screen is up" means rather than
        // two that could fall out of step.
        if (!startOpening()) revealBriefing();
    }, 400);

    track('session-start', { device: state.isMobile ? 'touch' : 'desktop' });
    _sessionStart = Date.now();

    state.isRunning = true;
    state.lastTime = performance.now();
    getRenderer().setAnimationLoop(animate);
}

function buildWorldWithTextures() {
    return new Promise((resolve) => {
        let settled = false;
        const done = () => {
            if (settled) return;
            settled = true;
            resolve();
        };

        const manager = new THREE.LoadingManager();
        manager.onProgress = (_url, loaded, total) => {
            const pct = total ? Math.round((loaded / total) * 100) : 0;
            updateLoadingStatus('Painting the planets…', 45 + Math.round(pct * 0.35));
        };
        manager.onLoad = done;
        manager.onError = done;

        initWorld(scene, manager);
        setTimeout(done, 8000);
    });
}

/** Hand the flight model its spawn, its settings, and the two boundaries that
 *  keep a visitor inside the playable volume. */
function startFlight() {
    const config = EARTHDEFENSE_CONFIG;
    initFlight({
        // THE TOUCH THROTTLE COMMANDS ACCELERATION, the desktop one picks a
        // speed. A lever needs somewhere to rest and something to rest against,
        // and glass offers neither: a thumb lifted off a touch slider leaves a
        // setting behind that cannot be felt, only read, and reading it means
        // looking away from the fight. A stick that springs home and means
        // "faster" while it is held asks nothing of a sense the device does not
        // have. The keyboard keeps the lever, where a key really is a momentary
        // contact driving a value that persists.
        flight: { ...config.flight, ...settings, thrustThrottle: state.isMobile },
        spawn: {
            position: spawnPosition(config),
            yaw: config.spawn.yaw,
            pitch: config.spawn.pitch
        },
        elements: {
            canvas,
            throttleZone: document.getElementById('throttle-zone'),
            throttleTrack: document.getElementById('throttle-track'),
            throttleFill: document.getElementById('throttle-fill'),
            throttleThumb: document.getElementById('throttle-thumb'),
            lookZone: document.getElementById('look-joystick-zone'),
            lookThumb: document.getElementById('look-thumb')
        }
    });

    // The outer boundary: a polite fade rather than a wall (PRD 5.6).
    setPerimeter({ x: 0, y: 0, z: 0 }, config.perimeter.radius, config.perimeter.fade);
    onPerimeterChange(showPerimeterNotice);

    // The inner boundary. Real collision arrives at M3; this is the minimum
    // needed for the M2 playtest to be about how flying FEELS rather than
    // about the fact that you can fly through the planet.
    setConstrainPosition(keepAbovePlanets);
}

/** Keep the ship above the surface. M2 carried a hand-rolled version of this in
 *  this file; M3 replaced it with the shared one, which reads live body
 *  positions and so keeps working now that the Moon is moving.
 *
 *  THIS IS THE ONLY THING STANDING BETWEEN A VISITOR AND THE INSIDE OF EARTH,
 *  and it is a hard floor rather than a warning: the position is rewritten
 *  every frame, so pointing at a planet and holding the throttle down ends in a
 *  skim rather than in anything at all. Losing a ship to it was tried at M6 and
 *  taken back out, because the planets are the best thing here and the first
 *  thing anyone does is fly at one to see how big it is. */
function keepAbovePlanets(next) {
    return altitudeFloorAdjust(next, EARTHDEFENSE_CONFIG.altitudeFloor);
}

// ---- Combat ---------------------------------------------------------------

/** Build the canopy and the fleet, put everything that can be shot on one
 *  damage ledger, and wire the single callback the scene reacts to. */
function startCombat() {
    const config = EARTHDEFENSE_CONFIG;

    overlayScene = initCockpit(config);
    initWeapons(config.weapons, scene);

    // THE FLEET REACHES THE REST OF THE GAME THROUGH THESE THREE FUNCTIONS and
    // through nothing else, which is what keeps fleet.js free of both
    // structures.js and weapons-1.0.0 and testable with two plain objects.
    initFleet(config, scene, {
        structures: targetCandidates,
        // The planets, so the raiders can fly around them rather than through
        // them. Same list the guns use for occlusion, and read live for the
        // same reason: the Moon travels 838 units a second, so a cached copy is
        // a raider steering around where the Moon used to be.
        bodies: getOccluders,
        damageStructure: resolveDamage,
        onPlayerHit: notePlayerHit
    });

    // ONE LEDGER FOR EVERYTHING THAT CAN DIE. Installations and raiders are the
    // same kind of entry here, so a hit from the visitor's guns and a hit from
    // a raider's go through identical arithmetic. Two counters for the same
    // thing would eventually disagree, and the visible half of that is a
    // structure showing pips it no longer has.
    for (const entry of getStructures()) {
        registerDamageable(entry.site.id, config.structures.hitPoints);
    }
    for (const ship of getShips()) {
        registerDamageable(ship.id, config.fleet.hitPoints);
    }

    // Only `onHit` is wired, deliberately. weapons fires onDestroyed AND onHit
    // for a killing shot, so handling both would run the scene's reaction
    // twice; the result carries the `destroyed` flag anyway.
    onHit((result) => { onDamageResolved(result); });

    _targetRules.coneRadians = config.targeting.coneRadians;
    _targetRules.range = config.targeting.range;
    _targetRules.allegiance = config.targeting.allegiance;

    initHud(config);
    initReplay(config);
    initFinale(scene, config);
    // AFTER `initFleet`, and that is an ordering rule rather than a preference:
    // every hull in the opening squadron is built from the fleet's own shared
    // geometry, so a raider has one definition rather than two that are free to
    // drift apart. See the note in intro.js.
    // It also mounts the Martian commander on the apex ship, which is why
    // there is no second init here: the commander is a child of ship zero's
    // mesh, so intro.js builds them, moves them and frees them.
    initIntro(scene, config);
    // A shell going off is a boom, which is what `playDestruction` already is.
    // Reinforcement and nothing else, like every other cue: it duplicates a
    // bloom that is on screen either way.
    onFinaleBurst(() => { if (getFinaleKind() === 'won') playDestruction(); });
    // Wires a one-time gesture listener and builds nothing. The context waits
    // for the visitor's first click or key, which is both what browsers require
    // and the right manners: a page nobody has touched should make no sound.
    initAudio(config);
    setMuted(settings.muted);
    startGame();
}

// ---- The game -------------------------------------------------------------

/** Hand the state machine the two things it counts and the two rules it counts
 *  them against.
 *
 *  THE RULES ARE PREDICATES, not code inside gamestate. That is what keeps the
 *  module reusable: it never learns what an installation or a raider is, only
 *  that named counters go down and that these two functions have opinions about
 *  the result. */
function startGame() {
    const config = EARTHDEFENSE_CONFIG;

    initGameState({
        objectives: [
            { counter: 'friendlyStructures', ids: getStructures().map(e => e.site.id) },
            { counter: 'hostileShips', ids: getShips().map(s => s.id) }
        ],
        winWhen: (c) => c.hostileShips === 0,
        loseWhen: (c) => c.friendlyStructures === 0,
        lives: config.player.lives,
        storageKey: config.storage.bestTime
    });
    onStateChange(handleStateChange);

    _hullPoints = config.player.hullPoints;
    _respawnTimer = 0;
    _invulnerable = 0;
}

/** Everything that has to happen when the game changes state, in one place.
 *
 *  Wired as a subscriber rather than done at each call site, so a transition
 *  from anywhere (the welcome button, Esc, the last raider dying, a restart)
 *  puts the same screens up. Missing one of these at one call site is how a
 *  pause panel ends up over a win screen. */
function handleStateChange(next) {
    // The simulation is frozen for anything that is not active play, which
    // includes the briefing: raiders should not close in while the dedication
    // is still on screen. A wrecked ship stays frozen through a pause and out
    // the other side, or resuming would hand the controls back to a visitor
    // whose ship is still an expanding cloud.
    setPaused(next !== 'playing' || _respawnTimer > 0);

    if (blocker) blocker.classList.toggle('hidden', next !== 'briefing');
    showPlayChrome(next !== 'briefing');
    showPauseButton(next);
    // LEAVING THE BRIEFING CLEARS THE BRIEFING CARD, whatever put it up. The
    // flag is only meaningful over a welcome screen, and clearing it here rather
    // than in `beginFlight` means every route out is covered by the one line,
    // including a restart landing back on the briefing.
    if (next !== 'briefing') _cardOverBriefing = false;
    // The card's own copy, set on the way in so that every route to a pause
    // gets it: the button, Escape, a lost pointer lock, a backgrounded tab.
    if (next === 'paused') applyCardCopy('paused');
    if (pauseModal) pauseModal.classList.toggle('hidden', next !== 'paused' && !_cardOverBriefing);
    // THE SOUND STOPS WHEN THE GAME DOES. Every cue is fire-and-forget and
    // nothing fires while the game is frozen, but the engine hum is continuous
    // and `updateReadouts` runs on both sides of the `isPlaying` branch, so a
    // paused ship went on sounding exactly as loud as it had been flying. Held
    // apart from the mute checkbox inside audio.js, so resuming cannot un-mute
    // a visitor who muted.
    setSuspended(next === 'paused');
    // AND THE ENGINE GOES WHEN THE RUN DOES, which is a different switch from
    // the one above and deliberately so. `setSuspended` takes the whole mix
    // down, which is right for a pause and wrong here: the win shot fires a
    // boom on every shell, and an ending that celebrated in silence would be a
    // worse bug than the one this fixes. This cuts the engine voice alone.
    //
    // The hum means "you are under power", and it went on meaning that under
    // all three end cards, including the two where the ship has been destroyed.
    // Same argument that drops the canopy and the flight instruments for an
    // ending: the engine is a flight instrument and it goes with them. It is
    // cut here rather than when the card arrives, because the seconds in
    // between are a third-person shot of a wreck or a planet, and a cockpit
    // engine droning over that belongs to the frame we just left.
    setEngineSilenced(next === 'won' || next === 'lost');

    if (next === 'won' || next === 'lost') {
        // The wash from the shot that ended the run would otherwise sit over
        // the end screen forever: the frame clock that clears it only runs
        // while the game is being played.
        _hullHitTimer = 0;
        document.body.classList.remove('hull-hit');
        // THE PANEL COMES LAST, ALWAYS. The last life is lost on the frame the
        // ship is destroyed, so opening the end screen here would drop a
        // blurred backdrop over the one destruction the whole run led up to,
        // and it would do the same to the ending shot that follows it.
        // `advanceEndScreen` owns the order: the last explosion, then the
        // wreck replay, then the finale, then the card.
        //
        // THE BEAT IS SET HERE BECAUSE THIS IS THE FRAME THE RUN ENDED ON, and
        // the burst that ended it was spawned on this same frame. Called once
        // here so an ending that plays nothing at all (reduced motion) is
        // already counting rather than waiting for the next frame to start; the
        // zero delta means it cannot finish on this one, which is the point.
        // Reduced motion gets the beat too, deliberately: it asks for no camera
        // moves, not for the receipt to land over the visitor's last kill.
        _endScreenPending = next;
        _finaleOffered = false;
        _endBeat = EARTHDEFENSE_CONFIG.finale.beat || 0;
        advanceEndScreen(0);
    } else if (endModal) {
        _endScreenPending = null;
        _finaleOffered = false;
        _endBeat = 0;
        endFinale();
        setFinaleWash('');
        endModal.classList.add('hidden');
    }

    if (next !== 'playing' && typeof document.exitPointerLock === 'function') {
        // Holding the cursor captive behind a dialog is a trap, not a feature.
        document.exitPointerLock();
    }
}

/** The HUD and the touch controls, which belong to FLYING and not to reading.
 *
 *  Both used to be revealed the moment loading finished, which meant they sat
 *  behind the welcome overlay through the whole briefing. On a desktop that was
 *  merely busy. On a phone in portrait it was a genuine problem, and the first
 *  portrait capture showed why: the welcome copy stacks straight down the middle
 *  of the frame, which is exactly where the speed readout and the nav markers
 *  already are, so the readout landed BETWEEN the two hint rows and read as part
 *  of the dedication, a nav label sat on its last line, and both thumb controls
 *  waited under the copy looking ready to use before there was anything to fly.
 *
 *  It only became visible once the welcome overlay stopped being opaque, which
 *  is to say the opening-frame fix is what exposed it. What that fix wanted was
 *  the SCENE showing through, never the chrome.
 *
 *  Briefing is the only state that hides them. Pause, the win card and the loss
 *  card all keep the HUD up deliberately: those are read against the run they
 *  belong to, and a card with the numbers gone from behind it reads as a
 *  different screen rather than as the same one with a panel over it.
 *
 *  The round `.ui-float` buttons are NOT part of this. Settings, home and pause
 *  are all reasonable things to want before flying, and they sit in the top
 *  corner where nothing collides with them at any shape. */
/** The pause button, which belongs to a RUN rather than to the page.
 *
 *  IT IS NOT ONE OF THE OTHER ROUND BUTTONS, however much it looks like one.
 *  Settings and the way home are things a visitor may want at any moment, so
 *  they come up with the briefing and stay up. Pausing is only a thing you can
 *  do to something that is happening: on the welcome screen nothing is moving
 *  yet, and on the end card the run is over. `openPause` already refuses in
 *  both, which meant the button was not broken, it was worse than broken. It was
 *  a control that looked available, invited a press, and then did nothing at
 *  all, twice per visit.
 *
 *  Taking it OUT of the `.ui-float` sweep in `revealBriefing` and driving it
 *  from the phase instead means the two can never disagree: there is one
 *  condition, `playing or paused`, and it is the same condition `openPause`
 *  enforces. Paused is in the list because the button is what a touch visitor
 *  pressed to get there, and a control that vanishes under the thumb that used
 *  it reads as a fault. */
/** How much time the world gets on this frame: `null` to skip it entirely, or
 *  the seconds to advance it by.
 *
 *  A FUNCTION RATHER THAN A CONDITION IN `animate` because it is the only thing
 *  in that loop that a test at this level can actually check. Body positions are
 *  held on Three.js meshes, and the suite runs on a chainable stub that records
 *  nothing, so "did the Moon move" is not a question that can be asked there.
 *  Whether the briefing gets a zero is.
 *
 *  Three answers, three reasons:
 *
 *    paused    Skipped outright. The panel says nothing moves, so nothing does.
 *
 *    briefing  ZERO, WHICH IS NOT THE SAME AS SKIPPING. The clock does not
 *              advance, so the composed opening frame keeps for as long as the
 *              visitor reads, but `updateWorld` still runs and still reseats
 *              every installation's aim and up. What is behind the overlay is
 *              correct, not merely unmoving.
 *
 *    anything  The real frame time. A run, and the end screen after it. */
export function worldStep(phase, deltaTime) {
    if (phase === 'paused') return null;
    return phase === 'briefing' ? 0 : deltaTime;
}

function showPauseButton(phase) {
    if (!pauseBtn) return false;
    const on = phase === 'playing' || phase === 'paused';
    pauseBtn.classList.toggle('visible', on);
    return on;
}

function showPlayChrome(on) {
    if (hud) hud.classList.toggle('visible', on);
    // Only ever revealed on a touch device, the same condition that put the
    // `is-touch-device` class on the body at init.
    if (touchControls) touchControls.classList.toggle('visible', on && state.isMobile);
}

/** The end of a run. The same warm card as the pause panel on purpose: a loss
 *  should read as an invitation to go again rather than as a scolding, which is
 *  the whole difficulty stance (PRD 4.5). */
function showEndScreen(outcome) {
    const config = EARTHDEFENSE_CONFIG;
    const counters = getCounters();
    const seconds = elapsed();
    const won = outcome === 'won';

    let best = bestTime();
    let improved = false;
    // Only a WIN sets a best time. A quick loss is not a fast run.
    if (won) ({ best, improved } = recordBestTime(seconds));

    if (endTitle) endTitle.textContent = won ? 'The line held' : 'Run ended';
    if (endSubtitle) endSubtitle.textContent = endMessage(outcome, counters);
    if (endTime) endTime.textContent = formatClock(seconds);
    if (endSaved) endSaved.textContent = String(counters.friendlyStructures);
    if (endDestroyed) {
        endDestroyed.textContent = String(config.fleet.total - counters.hostileShips);
    }
    if (endBest) {
        endBest.textContent = best === null
            ? ''
            : (improved ? `A new best: ${formatClock(best)}` : `Your best: ${formatClock(best)}`);
    }
    fillEndPromo();
    if (endModal) endModal.classList.remove('hidden');
    // The card has no close button on purpose, so the one control on it has to
    // receive focus: a keyboard visitor should not have to go looking for the
    // only way forward. STILL "Fly again" AND NOT "Share", even though Share is
    // now first in the row: flying again is what this card is asking for, and
    // the share is an offer.
    const restartBtn = document.getElementById('restart-btn');
    if (restartBtn && typeof restartBtn.focus === 'function') restartBtn.focus();

    announce(endTitle ? endTitle.textContent : outcome, 8);
    track('run-ended', {
        outcome,
        seconds: Math.round(seconds),
        saved: counters.friendlyStructures,
        destroyed: config.fleet.total - counters.hostileShips
    });
}

/** What a visitor sends, which carries the run and not just the link.
 *
 *  A BARE URL IS A WORSE SHARE THAN A SENTENCE. Whoever receives this has no
 *  idea what Earth Defense is, so the text has to say what the game is as well
 *  as how it went, the same way xo's does. The numbers are read at press time
 *  rather than when the button was wired, because the card is reused between
 *  runs and the counters are not.
 *
 *  Exported for the suite, because the wording is the part that can be wrong
 *  and a share sheet is not needed to check it. */
function endShareText() {
    const config = EARTHDEFENSE_CONFIG;
    const counters = getCounters();
    const destroyed = config.fleet.total - counters.hostileShips;
    const held = counters.friendlyStructures;
    // FOUR ON EARTH AND THREE ON THE MOON, counted rather than written down as
    // seven: `structures` is two lists and the briefing's "Seven installations"
    // is their sum, so a site added to either has to move this too.
    const total = config.structures.earth.length + config.structures.moon.length;
    return `I held ${held} of ${total} installations and cleared `
        + `${destroyed} of ${config.fleet.total} Martian raiders in Earth Defense, `
        + 'a browser space game on SceneXP.';
}

/** The recommendation under the end card, built once and kept.
 *
 *  ONCE, because `showEndScreen` runs again on every restart and a card rebuilt
 *  each time would re-request the image and throw away a node nothing was wrong
 *  with. The recommendation does not depend on how the run went. */
function fillEndPromo() {
    const host = document.getElementById('end-promo');
    // `children.length` and not `childElementCount`, which is the property a
    // real DOM has and the suite's element stub does not: the guard would have
    // been permanently false and the card rebuilt on every restart.
    if (!host || (host.children && host.children.length)) return false;
    const card = createPromoCard('earthdefense');
    if (card) host.appendChild(card);
    const link = createDirectoryLink();
    if (link) host.appendChild(link);
    return true;
}

/** RUNNING OUT OF HULLS IS NOT A LOST OBJECTIVE (PRD 6.4). The run is over
 *  either way, but saying the installations fell when they did not is exactly
 *  the small dishonesty that makes a game feel cheap. */
function endMessage(outcome, counters) {
    if (outcome === 'won') {
        return counters.friendlyStructures === 7
            ? 'Every installation still standing. Not a scratch on the whole line.'
            : 'The fleet is gone. What is left down there is still yours.';
    }
    if (endedByLives()) {
        return 'Your ship did not make it home. The installations are still holding.';
    }
    return 'The last installation is gone. The raiders have the orbit.';
}

/** Seconds as m:ss, matching the HUD clock. Small enough to keep here rather
 *  than reaching into hud.js for one string on one screen. */
function formatClock(seconds) {
    const total = Math.max(0, Math.floor(seconds || 0));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** Put the whole game back to its opening position.
 *
 *  NOTHING IS REBUILT. Every module resets what it owns rather than being
 *  disposed and recreated: the installations stand back up, the fleet returns
 *  to the start line, and the damage ledger is cleared and refilled. Going back
 *  through the builders would re-anchor seven installations onto bodies that
 *  already carry them and leave the previous run's wrecks in the world forever.
 */
function restartRun() {
    const config = EARTHDEFENSE_CONFIG;

    // THE SKY GOES FIRST, and it used to not go at all. The Moon's phase and
    // the Earth rotation the four installations ride are both part of the
    // composed opening frame, and both are driven by a clock in bodies-1.0.0
    // that only `initBodies` had ever reset. A restart put everything else back
    // and left the sky where the last run had carried it: after two minutes the
    // Moon had swung from 10.9 degrees right of the nose to 104, and Earth had
    // turned 13 degrees with the installations on it.
    //
    // BEFORE THE INSTALLATIONS, because they are PARENTED to Earth. Their world
    // positions are Earth's rotation applied to a fixed local point, and
    // `resetWorld` re-seats the cached aim and up vectors that everything
    // downstream steers by. Resetting them first would sample the old sky.
    resetWorld();
    resetStructures(config);
    resetFleet();

    clearDamageables();
    for (const entry of getStructures()) {
        registerDamageable(entry.site.id, config.structures.hitPoints);
    }
    for (const ship of getShips()) {
        registerDamageable(ship.id, config.fleet.hitPoints);
    }

    // Back to the spawn transform with the throttle closed. initFlight disposes
    // its own listeners first, so this re-wires rather than stacking.
    startFlight();

    _hullPoints = config.player.hullPoints;
    _respawnTimer = 0;
    _invulnerable = 0;
    _event = null;
    _eventTimer = 0;
    _announcedLock = null;
    _announcedAlert = null;
    _hullHitTimer = 0;
    document.body.classList.remove('hull-hit');
    // A restart during a replay would otherwise fly the new run from a camera
    // still orbiting the last one's wreck, with the window open beside it.
    clearReplays();

    resetRun();
    transition('playing');
    track('restart');
}

/** A raider's shot, put on the same ledger the visitor's guns use. Returns the
 *  surviving state so the fleet can see what it did. */
function resolveDamage(id, amount) {
    const result = applyDamage(id, amount);
    if (result) onDamageResolved(result);
    return result;
}

/** The scene reacting to a decision `weapons` already made. Which half of the
 *  game the id belongs to is asked rather than parsed out of its prefix.
 *
 *  `noteDestroyed` is the only place the objective counters move, so what the
 *  HUD shows and what decides the win can never drift apart. */
function onDamageResolved(result) {
    const structure = getStructure(result.id);
    if (structure) {
        damageStructure(result.id, result.hitPoints);
        if (result.destroyed) {
            noteDestroyed(result.id);
            playDestruction();
            showStructureLost(result.id);
            track('structure-lost', { id: result.id });
            announce(`${labelFor(result.id)} destroyed.`);
        } else {
            playHit();
        }
        return;
    }
    if (result.destroyed && destroyShip(result.id)) {
        noteDestroyed(result.id);
        playDestruction();
        track('raider-destroyed', { id: result.id });
        announce(`Raider destroyed. ${getCounters().hostileShips} left.`);
    } else if (!result.destroyed) {
        // THE ONLY PER-RAIDER DAMAGE READOUT THERE IS. A raider soaking three
        // shots in silence is indistinguishable from a raider being missed, and
        // the honest reading of that is that the guns are broken. The flash
        // weakens with what is left, so a kill is visibly coming.
        flashShield(result.id, result.hitPoints);
        playHit();
    }
}

/** A raider landing a shot on the visitor.
 *
 *  A single hit never costs a life: PRD 6.4 says SUSTAINED fire, and the fleet
 *  is already limited to about one incoming shot every 1.4 seconds across all
 *  twelve raiders, so four hull points is several seconds of sitting still in
 *  the middle of a group.
 *
 *  THE ANNOUNCEMENT CARRIES THE COUNT. It used to be a bare "Taking fire.",
 *  which said that a shot had landed and nothing about how much trouble the
 *  visitor was in. Neither did the pixels: the edge wash fires at one fixed
 *  intensity whatever is left, so one hit from losing the ship looked and
 *  sounded exactly like three. The severity now reaches everyone the same way,
 *  as the hull row in the panel and as this line. */
function notePlayerHit(amount) {
    if (_invulnerable > 0 || _respawnTimer > 0 || !isPlaying()) return;

    _hullPoints -= (amount || 1);
    _hullHitTimer = 0.45;
    document.body.classList.add('hull-hit');

    if (_hullPoints <= 0) {
        // The only way to lose a ship. Flying into a planet is not one: see the
        // note on `altitudeFloor` in config.js for why that was taken out.
        killPlayer('fire');
        return;
    }
    announce(`Taking fire. Hull at ${_hullPoints} of ${EARTHDEFENSE_CONFIG.player.hullPoints}.`);
}

/** Losing the ship. Costs a life, not the run, unless it was the last one.
 *
 *  The wreck is a real pause of a second or so rather than an instant snap back
 *  to the spawn point, because a death the visitor does not see is a death they
 *  will assume was a bug. */
function killPlayer(cause) {
    if (_respawnTimer > 0 || isOver()) return;
    const config = EARTHDEFENSE_CONFIG;

    const flight = getFlightState();
    spawnDestruction(flight.position, config.replay.shipBurstRadius);
    queueAftershocks(flight.position, config.replay.shipBurstRadius);
    // Copied rather than held: `getFlightState` builds a fresh record each
    // call, but the ending shot reads this after a respawn has moved on.
    _lastWreck = { x: flight.position.x, y: flight.position.y, z: flight.position.z };
    // AND STEP OUTSIDE TO WATCH IT. The burst used to happen at the eye, inside
    // a near plane of 100 units, so most of the one destruction the visitor
    // actually cares about was clipped away and the rest sprayed past the
    // camera. The wreck was already a real pause; it was just a pause with
    // nothing in it.
    startShipReplay(flight.position, flight.forward, config.player.respawnDelay);
    if (document.body) document.body.classList.add('replaying');
    setPaused(true);
    // AND THE ENGINE GOES WITH THE SHIP. It is beside `setPaused` because it is
    // the same fact said to a different module: there is no longer anything
    // under power, and the hum means there is.
    //
    // IT IS HERE RATHER THAN IN `handleStateChange` BECAUSE LOSING A LIFE IS NOT
    // A STATE CHANGE. The phase stays `playing` through a respawn, so the switch
    // that catches the end of a run cannot see this at all: it caught the LAST
    // death, which does end the run, and left the first two humming over the
    // visitor's own explosion. That inconsistency is what sent us looking.
    setEngineSilenced(true);
    _respawnTimer = config.player.respawnDelay;
    _hullHitTimer = 0.45;
    document.body.classList.add('hull-hit');
    track('player-lost', { cause });

    // "lives", matching the HUD pips. `loseLife` returns ships in reserve, which
    // is a different quantity from the four `hullPoints` a single ship carries,
    // and the two used to share the word "hull". See index.html's lives row.
    const left = loseLife();
    announce(left > 0
        ? `Ship lost. ${left} ${left === 1 ? 'life' : 'lives'} left.`
        : 'Ship lost.', 5);
}

/** Put the ship back, with a couple of seconds of grace so nobody is killed
 *  again by whatever they respawned beside before they have their bearings. */
function respawnPlayer() {
    const config = EARTHDEFENSE_CONFIG;
    if (document.body) document.body.classList.remove('replaying');
    startFlight();
    _hullPoints = config.player.hullPoints;
    _invulnerable = config.player.respawnInvulnerable;
    setPaused(false);
    // A NEW SHIP, SO A NEW ENGINE. This only releases the latch: the hum itself
    // comes back on the next frame's `setEngineThrottle`, which reports the
    // fresh ship at rest rather than the wreck at cruise, so the engine returns
    // at idle and climbs with the throttle instead of snapping back to whatever
    // speed the last one died at.
    //
    // SAFE ON THE LAST LIFE BECAUSE THIS NEVER RUNS THERE. `advanceRespawn`
    // returns early once the run is over, so a lost run keeps the silence that
    // `handleStateChange` gave it.
    setEngineSilenced(false);
}

/** Stop both shots and put the window away. Everything that ends a run or
 *  starts a new one comes through here, so a replay can never outlive the thing
 *  it was watching. */
function clearReplays() {
    initReplay(EARTHDEFENSE_CONFIG);
    endFinale();
    setFinaleWash('');
    _aftershocks.length = 0;
    _endScreenPending = null;
    _finaleOffered = false;
    _endBeat = 0;
    _lastWreck = null;
    _insetRect = null;
    if (replayInset) replayInset.classList.add('hidden');
    if (document.body) document.body.classList.remove('replaying');
}

/** Queue the secondary detonations that keep a destruction going for as long as
 *  the shot watching it.
 *
 *  ONE BURST IS OVER BEFORE THE SHOT IS: it lives 0.9 seconds against shots of
 *  2.2 and 2.6, so without these the camera spends more than half its time
 *  pulling back off an empty patch of space. The directions are fixed rather
 *  than random, like the fleet's formation scatter, so a death looks the same
 *  every time it is watched. */
function queueAftershocks(at, radius) {
    const list = EARTHDEFENSE_CONFIG.replay.aftershocks || [];
    for (let i = 0; i < list.length; i++) {
        const shock = list[i];
        const dir = AFTERSHOCK_DIRS[i % AFTERSHOCK_DIRS.length];
        _aftershocks.push({
            at: shock.at,
            radius: radius * shock.scale,
            position: {
                x: at.x + dir.x * shock.offset,
                y: at.y + dir.y * shock.offset,
                z: at.z + dir.z * shock.offset
            }
        });
    }
    _aftershocks.sort((a, b) => a.at - b.at);
    _aftershockClock = 0;
}

/** Fire whichever queued detonations are due. Off the frame clock like every
 *  other timed thing here, so a backgrounded tab cannot leave one pending. */
function advanceAftershocks(deltaTime) {
    if (!_aftershocks.length) return;
    _aftershockClock += deltaTime;
    while (_aftershocks.length && _aftershockClock >= _aftershocks[0].at) {
        const shock = _aftershocks.shift();
        spawnDestruction(shock.position, shock.radius);
    }
}

/** An installation falling, given a burst and a corner window to watch it in.
 *
 *  THE CAMERA IS NOT TAKEN. An installation falls while the visitor is flying,
 *  under fire, and up to 63,000 units away, so cutting to it and back would
 *  take the controls away at a moment they did nothing wrong, and seven of them
 *  can fall in one run. The window costs a second render pass for a couple of
 *  seconds and costs the visitor nothing at all.
 *
 *  `entry.aim` is the beacon rather than the anchor, which is also where the
 *  raiders were shooting, so the burst lands where the fire was going. */
function showStructureLost(id) {
    const entry = getStructure(id);
    if (!entry) return false;
    const config = EARTHDEFENSE_CONFIG;

    spawnDestruction(entry.aim, config.replay.structureBurstRadius);
    queueAftershocks(entry.aim, config.replay.structureBurstRadius);
    startInsetReplay(entry.aim, entry.up, entry.site.label);

    if (replayInset) {
        // Un-hidden BEFORE the rectangle is read. A display:none element has no
        // bounding box, so reading first would put the window at the origin
        // with no size and the render would be scissored out of existence.
        replayInset.classList.remove('hidden');
        _insetRect = readInsetRect();
    }
    if (replayCaption) replayCaption.textContent = `${entry.site.label} lost`;
    return true;
}

/** The replay window's rectangle in CSS pixels, read from the element that
 *  draws its frame. One source of truth for where the window is: the stylesheet
 *  positions it, and the scissor follows. */
function readInsetRect() {
    if (!replayInset || !replayInset.getBoundingClientRect) return null;
    const box = replayInset.getBoundingClientRect();
    if (!box || box.width < 2 || box.height < 2) return null;
    return { x: box.left, y: box.top, width: box.width, height: box.height };
}

function labelFor(id) {
    const entry = getStructures().find(e => e.site.id === id);
    if (entry) return entry.site.label;
    // Raiders are deliberately anonymous. "Raider" is the whole identity a
    // visitor needs, and numbering them would invite counting rather than
    // flying.
    return String(id).startsWith('raider') ? 'a raider' : 'an installation';
}

/** Everything the guns are allowed to consider, in one reused array.
 *
 *  The installations are still in it even though `targeting.allegiance` no
 *  longer admits them. Seven allegiance checks a frame is nothing, and leaving
 *  them in is what keeps that config line a real switch: setting it back to
 *  ['friendly'] turns the world into a firing range again without touching
 *  code, which is occasionally useful while tuning.
 *
 *  The candidate OBJECTS are copied out by reference, so the two source arrays
 *  being reused and rewritten later in the frame does not disturb this one. */
function combatCandidates() {
    _candidates.length = 0;
    const structures = targetCandidates();
    for (let i = 0; i < structures.length; i++) _candidates.push(structures[i]);
    const raiders = fleetCandidates();
    for (let i = 0; i < raiders.length; i++) _candidates.push(raiders[i]);
    return _candidates;
}

/** One frame of gunnery: pick a target, fire at it, and show the result.
 *
 *  Order matters. The bodies have already moved this frame, so the candidate
 *  positions read here are where the installations ARE rather than where they
 *  were, which is the difference between a lock that tracks and one that
 *  lags a frame behind the Moon. */
function updateCombat(deltaTime, s = getFlightState()) {
    const camera = getWorldCamera();
    if (!camera) return;

    _view.eye.x = s.position.x;
    _view.eye.y = s.position.y;
    _view.eye.z = s.position.z;
    _view.forward.x = s.forward.x;
    _view.forward.y = s.forward.y;
    _view.forward.z = s.forward.z;
    // Read live: the Moon is moving, so a cached occluder list would let a
    // visitor shoot through it.
    _targetRules.occluders = getOccluders();

    // A wrecked ship holds its fire but its effects keep running, which is how
    // the destruction burst it just became gets to finish playing.
    const target = _respawnTimer > 0
        ? null
        : pickTarget(_view, combatCandidates(), _targetRules);
    // THE TRIGGER ONLY MATTERS WHEN NOTHING IS LOCKED, and the branch that
    // decides that lives in weapons.js rather than here. A wrecked ship is
    // excluded along with its lock: `_respawnTimer` means the visitor is
    // watching their own destruction replay, and a held trigger should not be
    // shooting out of the wreckage.
    const trigger = _respawnTimer <= 0 && isTriggerHeld();
    const shots = updateWeapons(deltaTime, target, muzzleWorldPositions(camera),
        { trigger, boresight: trigger ? boresightPoint(s) : null });

    setCockpitFiring(shots > 0);
    // One cue per shot, rate limited inside audio.js. The guns fire four times
    // a second, so anything richer than a dry tick becomes unbearable fast.
    if (shots > 0) playFire();
    updateLockUi(target, camera);
}

/** Where a shot at nothing is aimed: straight down the nose, `weapons.boresight`
 *  units out.
 *
 *  Off the FLIGHT STATE rather than off the camera, which are the same aim and
 *  not the same object. The flight model's forward vector is what `pickTarget`
 *  is given two lines above, so a trigger press goes exactly where the reticle
 *  claims the guns are looking. Reading the camera's own matrix instead would
 *  be right on almost every frame and wrong on the ones where something else
 *  has hold of the camera, which is every frame of the opening shot and of
 *  every replay. */
function boresightPoint(s, out = _boresight) {
    const far = EARTHDEFENSE_CONFIG.weapons.boresight || 12000;
    out.x = s.position.x + s.forward.x * far;
    out.y = s.position.y + s.forward.y * far;
    out.z = s.position.z + s.forward.z * far;
    return out;
}

/** What the raiders are told about the visitor: where the ship is, and where
 *  its nose is pointing. That second one is the whole break-off rule, since a
 *  raider decides to weave when the visitor is close and NEARLY lined up. */
function playerState(s = getFlightState()) {
    _player.position.x = s.position.x;
    _player.position.y = s.position.y;
    _player.position.z = s.position.z;
    _player.forward.x = s.forward.x;
    _player.forward.y = s.forward.y;
    _player.forward.z = s.forward.z;
    return _player;
}

/** The reticle changes SHAPE as well as colour the instant a target qualifies,
 *  and a bracket is drawn around the target itself.
 *
 *  Two separate jobs on purpose. The reticle says "the guns have something",
 *  which is the rule the visitor is learning and which must read at the centre
 *  of the frame where they are already looking. The bracket says "it is THAT
 *  one", which only matters once there is more than one candidate, and which
 *  has to sit out where the target actually is. */
function updateLockUi(target, camera) {
    const locked = !!target;

    if (reticle) reticle.classList.toggle('locked', locked);
    if (!lockBracket) return;
    if (!locked) {
        lockBracket.classList.add('hidden');
        announceLock(null);
        return;
    }

    // The projection is the HUD's, not a second copy. A point behind the eye
    // comes back MIRRORED, so a private implementation that forgot the
    // view-space z check would put the bracket on the opposite side of the
    // screen from the target rather than simply being wrong. One place to get
    // that right is one place to get it wrong.
    const projected = projectToScreen(target.position, camera);
    if (!projected.onScreen) {
        lockBracket.classList.add('hidden');
        return;
    }
    lockBracket.classList.remove('hidden');
    lockBracket.style.transform =
        `translate(-50%, -50%) translate(${projected.x.toFixed(1)}px, ${projected.y.toFixed(1)}px)`;
    announceLock(target.id);
}

/** Every combat state the pixels carry is also said in words, because a lock
 *  that only exists as a change of shape is a lock some visitors never see.
 *  Announced on CHANGE, never per frame, or the live region would chatter. */
function announceLock(id) {
    if (id === _announcedLock) return;
    // Acquiring, not losing. A blip every time a target drifts out of the cone
    // would be constant chatter while flying through a group.
    if (id && !_announcedLock) playLock();
    _announcedLock = id;
    if (!combatStatus) return;
    combatStatus.textContent = id
        ? `Locked on ${labelFor(id)}. Guns firing.`
        : 'No target. Guns idle.';
}

/** News, as opposed to state. It goes to the OBJECTIVE live region rather than
 *  the combat one, because the combat region carries the lock and is rewritten
 *  on every change of target: a one-off line put there would be overwritten
 *  within a frame or two and never actually reach anyone. Held for a few
 *  seconds so the region has time to say it. */
function announce(message, seconds = 3) {
    _event = message;
    _eventTimer = seconds;
}

function showPerimeterNotice(outside) {
    if (!perimeterNotice) return;
    if (outside) {
        perimeterNotice.textContent = 'Returning to the defensive perimeter';
        perimeterNotice.classList.remove('hidden');
        announce('Returning to the defensive perimeter.');
        track('perimeter-reached');
    } else {
        perimeterNotice.classList.add('hidden');
    }
}

function updateLoadingStatus(message, progress) {
    const statusEl = document.getElementById('load-status');
    const progressEl = document.getElementById('load-progress');
    if (statusEl) statusEl.textContent = message;
    if (progressEl) progressEl.style.width = `${progress}%`;
}

function applyHelpVisibility() {
    if (!pauseModal) return;
    pauseModal.querySelectorAll('.help-desktop').forEach(el => { el.hidden = state.isMobile; });
    pauseModal.querySelectorAll('.help-mobile').forEach(el => { el.hidden = !state.isMobile; });
}

/** The two ways home, pointed at the same place from one config entry.
 *
 *  THE ROUND BUTTON IN THE CORNER AND THE LINK INSIDE THE CARD, and both are
 *  kept on purpose rather than one being a leftover. The corner button is the
 *  site-wide convention, it is what every experience's skip link targets, and a
 *  keyboard visitor can Tab to it at any moment including mid-flight. What it
 *  cannot be is CLICKED mid-flight, because the pointer is locked and the cursor
 *  is hidden, and that is the case the card link answers. */
function applySiteLinks() {
    const site = EARTHDEFENSE_CONFIG.site;
    // The helm card's quiet text link out, which since the floating Home
    // button was removed is the only route to the directory once the briefing
    // screen is gone. Same tab, deliberately: a visitor opening the helm card
    // mid-run has stopped flying anyway.
    const home = document.getElementById('home-link');
    if (home) {
        home.href = site.home.path;
        home.removeAttribute('target');
        home.removeAttribute('rel');
        home.title = site.home.title;
        home.setAttribute('aria-label', site.home.title);
    }
    // The briefing screen's directory link, which replaced the floating Home
    // button. Only the href is wired: its text names SceneXP.com out loud, so
    // unlike the old icon-only button it needs no title or aria-label from
    // config, and the markup carries an equivalent href for the no-JS path.
    const explore = document.getElementById('explore-link');
    if (explore) explore.href = site.home.path;
}

// ---- Settings -------------------------------------------------------------

function readStored(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        return raw === null ? fallback : raw;
    } catch (e) {
        return fallback;   // storage disabled or full: run with the defaults
    }
}

function writeStored(key, value) {
    try {
        localStorage.setItem(key, String(value));
    } catch (e) { /* not worth interrupting a flight over */ }
}

function loadSettings() {
    const keys = EARTHDEFENSE_CONFIG.storage;
    const sensitivity = parseFloat(readStored(keys.sensitivity, ''));
    if (Number.isFinite(sensitivity) && sensitivity > 0) settings.lookSensitivity = sensitivity;
    settings.invertPitch = readStored(keys.invertPitch, 'false') === 'true';
    // REDUCED EFFECTS STARTS ON WHEN THE VISITOR ARRIVED ON A TOUCH DEVICE.
    // A phone is the primary target (PRD G5) and it is also the hardest frame
    // in the experience: three textured spheres, a canopy, a six thousand point
    // starfield of alpha blended quads, and a DPR of 3 to draw it all at. The
    // default is the setting most phones want, and the checkbox is right there
    // for the ones that do not. An explicit choice writes storage, so a visitor
    // who turns it off keeps it off.
    const reducedDefault = state.isMobile ? 'true' : 'false';
    settings.reducedFx = readStored(keys.reducedFx, reducedDefault) === 'true';
    settings.muted = readStored(keys.muted, 'false') === 'true';
    applyReducedFx();
}

/** Does this visitor's system ask for less motion? Read live rather than
 *  cached, because the setting can change under a running tab. */
function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

/** The quieter frame, from either route: the settings checkbox or the system's
 *  own reduced-motion preference (PRD 12).
 *
 *  All three levers are applied on the spot, so ticking the box changes the
 *  next frame rather than the next reload. The starfield and the burst pools
 *  are built at full size and DRAWN short, which is the only way to do that
 *  without rebuilding geometry mid-run; the vertices past the draw range cost
 *  a little memory and nothing per frame.
 *
 *  Called before the scene exists during `loadSettings`, so every step here
 *  has to survive not finding what it is looking for. Returns what it decided,
 *  which is the half the suite can check: under the test stubs the scene graph
 *  is a chainable proxy that will agree to any draw range without recording
 *  one, so the numbers are assertable and the plumbing is not. */
function applyReducedFx() {
    const config = EARTHDEFENSE_CONFIG;
    const reduced = settings.reducedFx || prefersReducedMotion();
    const applied = {
        reduced,
        maxPixelRatio: reduced ? config.reducedFx.maxPixelRatio : config.space.maxPixelRatio,
        starCount: reduced ? config.reducedFx.starCount : config.space.starCount,
        burstParticles: reduced ? config.reducedFx.burstParticles : config.weapons.burstParticles
    };

    setMaxPixelRatio(applied.maxPixelRatio);
    setDrawCount(scene && scene.getObjectByName('starfield'), applied.starCount);
    // The ending's flares, thinned rather than switched off. See
    // `startEndingShot` for why this checkbox does not skip the shot itself.
    setFinaleReduced(applied.reduced);
    // The opening's squadron, thinned on exactly the same terms: five raiders
    // forming up instead of nine, rather than no opening at all.
    setIntroReduced(applied.reduced);
    // And the commander keeps their face and loses their console light, which
    // is the one genuinely optional thing in that beat. The story is not an
    // effect, so it is not what a "reduced effects" checkbox takes away.
    setMartianReduced(applied.reduced);

    const weapons = getWeaponsGroup();
    const children = (weapons && weapons.children) || [];
    for (const child of children) {
        if (child.name && child.name.indexOf('burst-') === 0) {
            setDrawCount(child, applied.burstParticles);
        }
    }
    return applied;
}

/** Draw the first `count` vertices of a Points object and no more. */
function setDrawCount(points, count) {
    if (points && points.geometry) points.geometry.setDrawRange(0, count);
}

function wireSettings(signal) {
    const keys = EARTHDEFENSE_CONFIG.storage;
    const slider = document.getElementById('look-speed-slider');
    const value = document.getElementById('look-speed-value');
    const invert = document.getElementById('invert-pitch-toggle');
    const reduced = document.getElementById('reduced-fx-toggle');
    const mute = document.getElementById('mute-toggle');
    // NO CLOSE BUTTON OF ITS OWN ANY MORE. These four controls moved out of a
    // floating panel and into the helm card, which already has a cross, a
    // dismiss button, a backdrop and Escape. `<details>` owns the open and shut
    // of the section itself.

    if (slider) {
        slider.value = String(settings.lookSensitivity);
        if (value) value.textContent = settings.lookSensitivity.toFixed(1);
        slider.addEventListener('input', () => {
            settings.lookSensitivity = parseFloat(slider.value);
            if (value) value.textContent = settings.lookSensitivity.toFixed(1);
            setLookSensitivity(settings.lookSensitivity);
            writeStored(keys.sensitivity, settings.lookSensitivity);
        }, { signal });
    }
    if (invert) {
        invert.checked = settings.invertPitch;
        invert.addEventListener('change', () => {
            settings.invertPitch = invert.checked;
            setInvertPitch(settings.invertPitch);
            writeStored(keys.invertPitch, settings.invertPitch);
        }, { signal });
    }
    if (reduced) {
        reduced.checked = settings.reducedFx;
        reduced.addEventListener('change', () => {
            settings.reducedFx = reduced.checked;
            applyReducedFx();
            writeStored(keys.reducedFx, settings.reducedFx);
        }, { signal });
    }

    if (mute) {
        mute.checked = settings.muted;
        mute.addEventListener('change', () => {
            settings.muted = mute.checked;
            setMuted(settings.muted);
            writeStored(keys.muted, settings.muted);
        }, { signal });
    }

}

// ---- The helm card --------------------------------------------------------
//
// ONE CARD, TWO MOMENTS, AND IT IS NOW THE ONLY MENU. Settings used to live in
// a floating panel behind a floating cog, and on a desktop that pair could not
// be operated at all: see the note where the cog used to be in index.html. The
// card is the one surface in this experience where the cursor is guaranteed to
// be free, so everything a visitor might reach for is on it.
//
// The two moments are a PAUSE, over a run that is happening, and a BRIEFING,
// opened from the welcome screen before anything has started. They share every
// pixel except the title, the line under it and the dismiss button, because a
// briefing that promised "nothing moves while this is open" would be describing
// a game that is not running yet.

const CARD_COPY = {
    paused: {
        title: 'Holding station',
        subtitle: 'Take your time. Nothing moves while this is open.',
        dismiss: 'Back to the helm'
    },
    briefing: {
        title: 'Before you fly',
        subtitle: 'The controls, and everything you can adjust. Nothing has started yet.',
        dismiss: 'Back to the briefing'
    }
};

/** Whether the card is up over the BRIEFING rather than over a paused run.
 *
 *  A flag rather than a sixth game state, deliberately. Reading the controls on
 *  a welcome screen is not a phase of a game: nothing is moving either way, the
 *  clock has not started, and giving `gamestate` a state for it would mean every
 *  transition table in the module grew a column for a screen that is only ever
 *  read. What it does need is a way for Escape, the dismiss button and the
 *  backdrop to tell the two apart, which is what this is. */
let _cardOverBriefing = false;

function applyCardCopy(mode) {
    const copy = CARD_COPY[mode];
    if (!copy) return null;
    if (pauseTitle) pauseTitle.textContent = copy.title;
    if (pauseSubtitle) pauseSubtitle.textContent = copy.subtitle;
    if (cardDismiss) cardDismiss.textContent = copy.dismiss;
    return copy;
}

/** Open the card from wherever the visitor happens to be.
 *
 *  Flying pauses, which is the old behaviour and goes through `openPause` so the
 *  freeze, the sound and the pointer lock are still handled in exactly one
 *  place. The briefing opens the card directly, because there is no game state
 *  to change: the world is already frozen at zero (see `worldStep`) and no
 *  pointer lock exists yet. An ended run gets nothing, the same way `openPause`
 *  has always refused there: the end card is already up and is already modal. */
function openHelmCard() {
    if (!state.isLoaded) return false;
    if (isPlaying()) { openPause(); return true; }
    if (_cardOverBriefing || gamePhase() !== 'briefing' || !pauseModal) return false;
    _cardOverBriefing = true;
    applyCardCopy('briefing');
    // OPENED FROM THE BRIEFING, THE SETTINGS ARE EXPANDED. The button that gets
    // a visitor here says "Controls and settings", and handing them a collapsed
    // disclosure is hiding the half they just asked for. Over a run the section
    // is left exactly as they last had it: a pause is usually about getting back
    // to flying, and the help list is what most visitors came to re-read.
    if (cardSettings) cardSettings.open = true;
    pauseModal.classList.remove('hidden');
    // Land the keyboard inside the card rather than leaving it out on the
    // welcome screen behind it, where Enter would take the helm.
    if (cardDismiss && typeof cardDismiss.focus === 'function') cardDismiss.focus();
    return true;
}

/** Close the card whichever moment it was opened in.
 *
 *  Every dismissal routes through here, so the backdrop, the cross, the button
 *  and Escape cannot drift apart. Resuming a run and going back to a briefing
 *  are genuinely different things, and this is the only place that has to know
 *  which one it is. */
function dismissHelmCard() {
    if (_cardOverBriefing) return closeBriefingCard();
    return closePause();
}

function closeBriefingCard() {
    if (!_cardOverBriefing) return false;
    _cardOverBriefing = false;
    if (pauseModal) pauseModal.classList.add('hidden');
    // Back to the one control this screen is really asking for.
    const helm = document.getElementById('take-helm-btn');
    if (helm && typeof helm.focus === 'function') helm.focus();
    return true;
}

// ---- Pause ----------------------------------------------------------------
//
// Both of these are one line of intent each. The screens, the freeze, and the
// pointer lock are all handled by `handleStateChange`, so pausing from a key,
// from a button, and from a backgrounded tab cannot end up doing three
// slightly different things.

function openPause() {
    if (!state.isLoaded || !isPlaying()) return;
    if (transition('paused')) track('pause');
}

function closePause() {
    if (gamePhase() !== 'paused') return false;
    transition('playing');
    // AND TAKE THE MOUSE BACK, or resuming hands the visitor a ship they can
    // throttle but cannot steer. `handleStateChange` drops the lock on the way
    // into every state that is not play, and nothing was picking it up again on
    // the way out: mouse look stayed dead until they happened to click the
    // canvas, which nothing tells them to do.
    takePointer();
    return true;
}

/** ESCAPE IS WHY THIS EXISTS, and the reason it needs a lock listener rather
 *  than a key handler is worth writing down, because the key handler below
 *  looks like it already covers it and does not.
 *
 *  While the pointer is locked, pressing Escape is how a browser gives the
 *  cursor back, and the browser handles it rather than delivering it to the
 *  page. The `keydown` listener for Escape never fires. So the one key a visitor
 *  reaches for released the mouse, left the game running underneath, and looked
 *  like a page that had stopped listening.
 *
 *  LOSING THE LOCK IS THE SIGNAL, NOT THE KEYSTROKE, which also picks up the
 *  cases Escape never covered: switching tabs, a browser gesture, anything else
 *  that takes the cursor back. Every one of them means the visitor's attention
 *  has left a game that is still being played, which is what a pause is for.
 *
 *  IT LANDS ON THE PAUSE PANEL RATHER THAN THE WELCOME SCREEN, which is where
 *  this experience parts company with the other six. They show their blocker
 *  because their blocker IS their pause screen. Here the welcome overlay is the
 *  BRIEFING: its button says "Take the helm", and taking the helm is what starts
 *  the clock and releases the fleet. Putting it back up over a run already
 *  underway would have the page describing a state the game is not in. The pause
 *  panel says "Holding station", carries every control, and resumes.
 *
 *  NOTHING GUARDS AGAINST A LOOP because nothing needs to, by construction
 *  rather than by luck: `handleStateChange` exits the lock for every state that
 *  is not play, so this fires again on the way INTO the pause, and `openPause`
 *  refuses because the game is no longer playing. The two endings are the same. */
function onPointerLockChange() {
    if (typeof document === 'undefined') return false;
    if (document.pointerLockElement === canvas) return false;
    openPause();
    return true;
}

/** Ask for the mouse, quietly.
 *
 *  A REFUSAL IS NORMAL AND IS NOT AN ERROR. Browsers impose a short lock-out
 *  after Escape releases a pointer lock, so a visitor who presses Escape and
 *  closes the panel straight away asks for it back inside that window and is
 *  turned down. Newer browsers report that by rejecting a promise, which would
 *  otherwise surface in the console as an unhandled rejection for something
 *  entirely expected. They are not stranded either way: the canvas click handler
 *  in `flight-1.0.0` asks again on their next click. */
function takePointer() {
    if (state.isMobile || !canvas || typeof canvas.requestPointerLock !== 'function') return false;
    if (typeof document !== 'undefined' && document.pointerLockElement === canvas) return false;
    try {
        const asked = canvas.requestPointerLock();
        if (asked && typeof asked.catch === 'function') asked.catch(() => {});
    } catch (e) { /* older browsers throw where newer ones reject */ }
    return true;
}

// ---- Event wiring ---------------------------------------------------------

function setupEventListeners() {
    cleanupController = new AbortController();
    const signal = cleanupController.signal;

    // Make this page's aria-modal="true" true. Without it Tab walks out of
    // an open card into the floating buttons behind the backdrop, while a
    // screen reader is still announcing a dialog the visitor has left.
    installCardFocusTrap({ signal });
    // Every card back to the top when it opens. Reported from QA on this
    // scene and true of twelve others: a card closed halfway down came back
    // halfway down. See the note in the shared boot part for why this is an
    // observer rather than a line in each open() function.
    installCardScrollReset({ signal });

    window.addEventListener('pagehide', cleanup);
    window.addEventListener('resize', () => {
        resizeSpace();
        // The canopy is rebuilt for the new aspect rather than stretched: a
        // portrait phone and a wide desktop want different shapes, and this is
        // the line whose absence is the classic two-camera bug.
        resizeCockpit(window.innerWidth / window.innerHeight);
        // The replay window is sized in viewport units, so a resize moves it.
        // The rectangle is read once when a shot starts, and this is the only
        // thing that can invalidate it mid-shot.
        if (_insetRect) _insetRect = readInsetRect();
    }, { signal });

    ['gesturestart', 'gesturechange', 'gestureend'].forEach(type =>
        document.addEventListener(type, (e) => e.preventDefault(), { passive: false, signal }));

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
            openPause();       // a backgrounded tab should not keep flying
            endSession();
        } else {
            // Coming back: the frame clock has been standing still behind a
            // hidden tab, so reset it before `animate` reads it. Without this
            // the first visible frame is handed however long the visitor was
            // away, clamped to the 0.1s ceiling but still a jump.
            state.lastTime = performance.now();
        }
    }, { signal });
    window.addEventListener('pagehide', endSession, { signal });

    // A system-level reduced-motion change should take effect where the
    // visitor is, not on their next visit.
    if (window.matchMedia) {
        const query = window.matchMedia('(prefers-reduced-motion: reduce)');
        if (typeof query.addEventListener === 'function') {
            query.addEventListener('change', applyReducedFx, { signal });
        }
    }

    wireSettings(signal);

    // NEITHER CINEMATIC IS SKIPPABLE, and the listeners that used to do it are
    // gone rather than disabled. Both shots are short, both are the plot, and a
    // stray tap was destroying the one at the end of a run: on a touch screen
    // "any tap anywhere" is not a control a visitor chooses to use, it is one
    // they trip over while waiting. Reduced motion still skips both outright,
    // which is the guarantee that actually matters and is a separate mechanism
    // from this one. See `startOpening` and `startEndingShot`.

    // Pause: Esc on a keyboard, the pause button on a touch screen.
    if (pauseBtn) pauseBtn.addEventListener('click', openPause, { signal });
    if (pauseModal) {
        pauseModal.querySelectorAll('[data-close]').forEach(el =>
            el.addEventListener('click', dismissHelmCard, { signal }));
    }
    // The way into the card from the welcome screen.
    //
    // STOPPING PROPAGATION IS NOT DEFENSIVE, IT IS REQUIRED. This button sits
    // inside #blocker, and the blocker turns a click ANYWHERE on itself into
    // "take the helm" so that the whole welcome screen is one big target. Left
    // to bubble, asking for the settings would start the run underneath the
    // card that just opened, on both a mouse and a thumb.
    if (briefingMenuBtn) {
        const openFromBriefing = (e) => {
            if (e) { e.preventDefault(); e.stopPropagation(); }
            openHelmCard();
        };
        briefingMenuBtn.addEventListener('click', openFromBriefing, { signal });
        briefingMenuBtn.addEventListener('touchend', openFromBriefing, { signal });
    }
    // THE ESCAPE HANDLER BELOW CANNOT SEE ESCAPE while the pointer is locked,
    // because the browser takes that keystroke to release the lock and never
    // delivers it. This is what actually answers Escape on a desktop. See
    // `onPointerLockChange`.
    document.addEventListener('pointerlockchange', onPointerLockChange, { signal });

    // THE WAY OUT OF THE OPENING SHOT. A click or a tap on the button, plus
    // Enter and Space for free because the button holds the focus while it is
    // up. Deliberately NOT a listener on the canvas or the document: this scene
    // is where "any key, any tap" was found out, and a tap anywhere is a
    // control a visitor trips over rather than one they choose.
    if (skipIntroBtn) {
        skipIntroBtn.addEventListener('click', (e) => {
            if (e) e.preventDefault();
            skipOpening();
        }, { signal });
    }

    // ONE KEY, ONE CARD, IN EVERY DIRECTION. Escape used to mean three things
    // depending on what happened to be open, and one of them was a settings
    // panel that no longer exists. Now it opens the card wherever a visitor is
    // and closes it wherever they opened it from.
    //
    // THE OPENING SHOT COMES FIRST, because during it the phase is already
    // `briefing` and so Escape used to open the helm card OVER the cinematic.
    // Escape is the one key a focused button does not press by itself, so it is
    // the one the skip needs a line for.
    document.addEventListener('keydown', (event) => {
        if (event.code !== 'Escape') return;
        if (skipOpening()) return;
        if (_cardOverBriefing) closeBriefingCard();
        else if (gamePhase() === 'paused') closePause();
        else openHelmCard();
    }, { signal });

    const restartBtn = document.getElementById('restart-btn');
    if (restartBtn) restartBtn.addEventListener('click', restartRun, { signal });

    // SHARING IS THE POINT OF A RESULT. A run nobody else hears about is a run
    // that stops mattering when the card closes, and this is the one screen
    // where the visitor has something to say. The ladder, the acknowledgement
    // and the not-disabling-the-focused-button are all the shared part's.
    installShare(
        document.getElementById('end-share'),
        () => ({ title: 'Earth Defense', text: endShareText() }),
        {
            status: document.getElementById('end-status'),
            onShare: (how) => track('share', { method: how }),
            signal
        });

    if (blocker) {
        const dismiss = (e) => {
            if (e) e.preventDefault();
            beginFlight();
        };
        blocker.addEventListener('click', dismiss, { signal });
        blocker.addEventListener('touchend', dismiss, { signal });

        // THE DIRECTORY LINK SITS ON TOP OF ALL OF THAT, and `dismiss` calls
        // preventDefault(), which on touch would swallow the synthetic click
        // and leave the link inert. Same job the briefing button above does
        // inline, minus the preventDefault: this is an anchor and still has
        // to follow its own href.
        shieldOverlayControl(document.getElementById('explore-link'), { signal });
        document.addEventListener('keydown', (event) => {
            if (event.code === 'Enter' || event.code === 'Space') {
                // NOT WHILE THE CARD IS OVER THE BRIEFING. The welcome screen is
                // still in the DOM behind it, so without this the Enter or Space
                // that dismisses the card would fall through in the same
                // dispatch and start the run as well. `beginFlight` cannot catch
                // this itself: the phase is still `briefing`, which is exactly
                // the phase it is waiting for.
                if (_cardOverBriefing) return;
                if (!blocker.classList.contains('hidden')) beginFlight();
            }
        }, { signal });
    }
}

/** Taking the helm, which is also the start of the run: the welcome overlay IS
 *  the briefing state, so this is where the clock starts and where the fleet is
 *  released to close in. */
function beginFlight() {
    if (!state.isLoaded || gamePhase() !== 'briefing') return;
    transition('playing');
    // Desktop visitors expect the mouse to take hold straight away. Touch and
    // keyboard-only visitors are unaffected: there is nothing to capture.
    takePointer();
    track('begin-flight');
}

// ---- Render loop ----------------------------------------------------------

function animate() {
    if (!state.isRunning) return;
    // A HIDDEN TAB DOES NO WORK AT ALL (PRD 12). Browsers already suspend
    // requestAnimationFrame for a backgrounded tab, so this is belt and braces
    // rather than the main mechanism, but it is the difference between relying
    // on that and saying it: a tab that is throttled rather than suspended (a
    // background window that is still compositing somewhere, an embedded view)
    // would otherwise keep simulating a game nobody is looking at.
    if (typeof document !== 'undefined' && document.hidden) return;

    const now = performance.now();
    const deltaTime = Math.min((now - state.lastTime) / 1000, 0.1);
    state.lastTime = now;

    // THE WORLD CLOCK ONLY RUNS FOR A RUN.
    //
    // IT USED TO RUN BEHIND THE WELCOME SCREEN TOO, so that the briefing would
    // not sit on a frozen photograph, and that was a mistake measured rather
    // than argued. The Moon laps in eight minutes, which is 0.75 degrees of
    // orbit a second, and the whole reason it is where it is in the opening
    // frame is that its phase and inclination were solved backwards from that
    // frame: 10.8 degrees right of the nose and 7.0 above it, inside the
    // narrowest portrait phone with room to spare. Measured against the spawn
    // camera, it crosses that phone's 16.7 degree edge at about NINE SECONDS
    // and is 54 degrees out by one minute. A visitor who reads the briefing
    // before pressing the button was shown a different composition from the one
    // the config went to that trouble to build, and the longer they read the
    // worse it got.
    //
    // THE BRIEFING IS NOW COHERENTLY A HELD FRAME, which is the better story
    // anyway. The fleet has always been frozen here, because `updateFleet` only
    // runs while playing, so the old arrangement had raiders standing still on
    // their way in while the Moon lapped past them. Nothing moves because the
    // run has not started.
    //
    // ZERO RATHER THAN A SKIP, so every derived position is still refreshed on
    // every frame: `sampleStructureMotion` handles a zero step by reseating each
    // installation's aim and up and declining to divide by it, which is what
    // keeps the nav markers and the targeting candidates correct behind the
    // overlay instead of merely unmoving.
    //
    // The pause panel still skips entirely, and the end screen still turns: one
    // is meant to stop, and the other has no composition left to protect.
    const step = worldStep(gamePhase(), deltaTime);
    if (step !== null) updateWorld(step);

    // OUTSIDE THE isPlaying BRANCH ON PURPOSE. The last life is lost on the
    // same frame the run ends, so a replay that only advanced while playing
    // would freeze on its first frame for the one death with the most riding
    // on it. `advanceEndScreen` is what holds the end panel back until the shot
    // has finished, and it has to run in the same place for the same reason.
    advanceIntro(deltaTime);
    updateReplay(deltaTime);
    advanceFinale(deltaTime);
    advanceAftershocks(deltaTime);
    advanceSpentEffects(deltaTime);
    advanceEndScreen(deltaTime);

    if (isPlaying()) {
        tick(deltaTime);
        // A no-op while the ship is wrecked: the flight model is paused for the
        // length of the wreck, so the camera holds still and watches.
        updateFlight(deltaTime);
        // ONE READ OF THE FLIGHT MODEL PER FRAME, PASSED DOWN. `getFlightState`
        // builds a fresh record with a fresh position and a fresh forward
        // vector on every call, and five different consumers below used to call
        // it: fifteen objects a frame, nine hundred a second, for numbers that
        // cannot change between the first read and the last. Every one of them
        // still defaults to reading for itself when called on its own, which is
        // how the suite drives them.
        const flight = getFlightState();
        // ORDER MATTERS IN ONE PLACE. The bodies have already moved above, so
        // the raiders steer at where their installation IS this frame rather
        // than where it was last one, and the visitor's lock reads the same
        // fresh positions. The Moon carries three of the seven and travels 838
        // units a second, so a frame of lag there is a visible miss.
        applyViewpoint(flight);
        updateFleet(deltaTime, playerState(flight));
        updateCombat(deltaTime, flight);
        advanceRespawn(deltaTime);
        advanceNotices(deltaTime);
        if (_invulnerable > 0) _invulnerable -= deltaTime;
        updateReadouts(flight);
        updateObjectiveHud(flight);
    } else {
        const flight = getFlightState();
        applyViewpoint(flight);
        updateReadouts(flight);
        updateObjectiveHud(flight);
    }

    if (shouldDrawThisFrame(deltaTime)) drawFrame();
}

/** Where the eye is this frame: the ship, the replay watching its wreck, or the
 *  ending. The finale comes first, since it is the one that runs when there is
 *  no longer a ship to be flying. */
function applyViewpoint(flight) {
    // The opening shot outranks everything, and can only be running before a
    // run has started, so it can never be in competition with the other two.
    // All four of its beats are one path, so there is one eye to ask for.
    const opening = introEye();
    if (opening) { applyReplayToCamera(opening); return; }
    const ending = finaleEye();
    if (ending) { applyReplayToCamera(ending); return; }
    const watching = shipReplayEye();
    if (watching) applyReplayToCamera(watching);
    else applyFlightToCamera(flight);
}

/** One frame of picture: the world, the cockpit over it, and the replay window
 *  over that.
 *
 *  THE COCKPIT IS DROPPED WHILE THE SHIP REPLAY RUNS. The canopy is drawn by an
 *  overlay camera a metre from the eye, so leaving it on would paint the inside
 *  of a ship over a shot taken from six hundred units outside it, and that ship
 *  is currently an expanding cloud.
 *
 *  The inset goes LAST, after the depth clear the cockpit pass does, so nothing
 *  can be drawn over the window. */
function drawFrame() {
    // The canopy is dropped for the ending too, and for the same reason: the
    // camera is thousands of units outside a ship that is either a cloud of
    // debris or no longer in the shot at all. The opening shot is the third
    // case and the plainest one: the camera is at Mars, and the visitor has not
    // been given a ship yet.
    const watching = isIntroRunning() || isShipReplayRunning() || isFinaleRunning();
    renderSpace(scene, watching ? null : overlayScene);

    if (!isInsetRunning()) {
        if (replayInset && !replayInset.classList.contains('hidden')) {
            replayInset.classList.add('hidden');
            _insetRect = null;
        }
        return;
    }
    if (_insetRect) renderInset(scene, getInsetCamera(), _insetRect);
}

/** Should this frame actually be drawn?
 *
 *  Behind the pause panel the scene is frozen, so redrawing the same picture
 *  sixty times a second is the most wasteful thing this experience does: a
 *  visitor reading the dedication is holding a phone that is rendering three
 *  planets and a canopy for nothing. PRD 12 asks for the loop to stop there.
 *
 *  It is throttled rather than stopped, at about ten frames a second. The
 *  renderer is built without `preserveDrawingBuffer`, so the contents of the
 *  canvas after compositing are formally undefined, and the pause panel's
 *  backdrop blur samples the page behind it. Never drawing again would be
 *  betting the whole pause screen on a buffer we were told not to rely on. Ten
 *  a second gives back five sixths of the work and keeps the bet off the
 *  table. */
function shouldDrawThisFrame(deltaTime) {
    if (gamePhase() !== 'paused') {
        _pausedRenderDebt = 0;
        return true;
    }
    _pausedRenderDebt += deltaTime;
    if (_pausedRenderDebt < PAUSED_FRAME_SECONDS) return false;
    // Subtract rather than zero, so the leftover carries and the rate stays ten
    // a second. Zeroing rounds every interval up to the next whole frame, which
    // at sixty hertz quietly turns ten into eight and a half.
    _pausedRenderDebt -= PAUSED_FRAME_SECONDS;
    return true;
}

/** Put up an end screen that was held back for a replay.
 *
 *  Off the frame clock rather than a timer, like everything else here, so a
 *  backgrounded tab cannot strand a visitor looking at a wreck with no panel.
 *  The replay is what gates it rather than a duration, so the two can never
 *  disagree about how long the shot was. */
function advanceEndScreen(deltaTime = 0) {
    if (!_endScreenPending) return;
    // THE LAST EXPLOSION FIRST, ALWAYS. A run ends on a destruction, and its
    // burst is still expanding on the frame the state machine flips. The two
    // losses have a replay standing here already and never needed this; the win
    // cut to fireworks 15,000 units away on the same frame as the kill, which
    // is what made the ending feel disjointed. Counted down before the replay
    // gate rather than after it, so it runs ALONGSIDE a replay instead of being
    // added to one: a minimum dwell, not an extra pause.
    if (_endBeat > 0) {
        _endBeat = Math.max(0, _endBeat - (deltaTime || 0));
        if (_endBeat > 0) return;
    }
    // The wreck shot next, when there is one. Only the last life has one, and
    // the ending that follows it is written to open exactly where it closes.
    if (isReplayRunning()) return;
    if (!_finaleOffered) {
        _finaleOffered = true;
        if (startEndingShot(_endScreenPending)) return;
    }
    if (isFinaleRunning()) return;

    const outcome = _endScreenPending;
    _endScreenPending = null;
    if (document.body) document.body.classList.remove('replaying');
    showEndScreen(outcome);
}

// ---- The opening shot -----------------------------------------------------

/** Play the opening shot, or say it could not.
 *
 *  ONCE PER PAGE LOAD, and it is `init` calling this exactly once that says so
 *  rather than a flag. A restart returns to the briefing and does not come back
 *  through here: the story has been told, and telling it again is a toll on the
 *  one visitor who has already decided they like the game.
 *
 *  REDUCED MOTION SKIPS IT, for the same reason it skips the endings. A
 *  full-frame camera move holding the page for several seconds is exactly what
 *  that preference is about, and nothing is lost by going straight to the
 *  welcome overlay: the overlay carries the objective either way, and it
 *  carries the Martian's line as a quote, which is more than the shot does.
 *
 *  EVERYBODY ELSE GETS A SKIP BUTTON, restored 2026-09-17 at Steve's request
 *  after weeks of real play. `skipOpening` is the way out and the note there is
 *  the one to read: it is one focused button rather than any key or any tap,
 *  which is the distinction the August removal was really about.
 *
 *  THE REAL FLEET STANDS DOWN FOR THE DURATION, and this is no longer a
 *  precaution. The shot is staged ON the trailing group's start point: the
 *  squadron finishes exactly where those four raiders are standing, a few
 *  thousand units from the camera. Leaving them up would draw two sets of
 *  Martian ships through each other rather than merely in the same frame. */
function startOpening() {
    if (prefersReducedMotion()) return false;
    // ONE CLOCK FOR THE WHOLE OPENING, the commander's beat included. The form
    // up, the push-in, the monologue and the departure are all `startIntro`'s,
    // which is what stopped the form-up having to be held at its first frame
    // while somebody talked over it.
    if (!startIntro(EARTHDEFENSE_CONFIG)) return false;
    setFleetVisible(false);
    _introPending = true;
    // The briefing is deliberately NOT up yet, and neither are the round
    // buttons. Both belong to a visitor who is being asked to do something, and
    // during the shot there is nothing to do but watch it.
    if (blocker) blocker.classList.add('hidden');
    showSkipIntro(true);
    return true;
}

/** The Martian's caption, this frame.
 *
 *  THE TEXT IS WRITTEN ONLY WHEN IT CHANGES and the opacity every frame, which
 *  is the same split xo's opening title uses and is not a micro-optimisation:
 *  the element is aria-hidden, but assigning `textContent` sixty times a second
 *  also throws away the browser's own text layout on every frame of a shot that
 *  is already moving a camera.
 *
 *  THE LIVE REGION IS WRITTEN ONCE, and martian.js owns that decision rather
 *  than this function guessing at it: `takeMartianAnnouncement` hands over the
 *  whole sentence the first time it is asked and an empty string afterwards. */
function writeCaption() {
    const beat = martianCaption();
    if (introCaption) {
        introCaption.classList.toggle('visible', beat.amount > 0);
    }
    if (introCaptionLine && beat.amount > 0) {
        if (introCaptionLine.textContent !== beat.text) introCaptionLine.textContent = beat.text;
        introCaptionLine.style.opacity = `${beat.amount}`;
    }
    const spoken = takeMartianAnnouncement();
    if (spoken && introAnnounce) introAnnounce.textContent = spoken;
}

/** Take the caption away, whatever state it was in. Called by the skip and by
 *  the reveal, so there is one description of "the opening is over". */
function clearCaption() {
    if (introCaption) introCaption.classList.remove('visible');
    if (introCaptionLine) introCaptionLine.textContent = '';
}

/** Put the Skip button up or take it away, and hand it the focus while it is
 *  the only thing on screen worth pressing.
 *
 *  FOCUSED SO THAT THREE KEYS WORK FOR FREE. Enter and Space press a focused
 *  button in every browser, so binding them here would be writing down what
 *  the platform already does. Escape is the one that needs a handler, and it
 *  has one in `setupEventListeners`.
 *
 *  Note that Space reaching the button at all depends on the flight model
 *  being paused through the briefing, which it is (`handleStateChange` pauses
 *  everything that is not active play): a scene with a trigger swallows Space
 *  while flying, and that is exactly the behaviour that keeps the first shot
 *  of a run from re-pressing whichever button the visitor came through. */
function showSkipIntro(on) {
    if (!skipIntroBtn) return false;
    skipIntroBtn.classList.toggle('visible', !!on);
    if (on && typeof skipIntroBtn.focus === 'function') skipIntroBtn.focus();
    return !!on;
}

/** Leave the opening early.
 *
 *  THIS DOES NOT REVEAL THE BRIEFING, and that is the whole care in this
 *  function rather than an omission. It ends the shot and lets `advanceIntro`
 *  put the welcome screen up on the NEXT frame, which is what keeps the key
 *  that skipped from also starting the run: `setupEventListeners` turns Enter
 *  and Space over the briefing into "take the helm", and the briefing is
 *  recognised by its blocker not being hidden. Revealing it here would
 *  un-hide that blocker inside the same event dispatch, and the one keystroke
 *  a visitor spent to see the welcome screen would hand them a run already
 *  under way instead.
 *
 *  intro.js has carried a note about exactly this collision since the skip was
 *  removed in August. It is live again. */
function skipOpening() {
    if (!_introPending || !isIntroRunning()) return false;
    // ONE CALL ENDS ALL FOUR BEATS, because they are one shot. A visitor who
    // presses Skip during the monologue is asking to be at the welcome screen,
    // not to be moved along to the part of the opening they have not seen yet.
    endIntro();
    clearCaption();
    showSkipIntro(false);
    track('skip-intro');
    return true;
}

/** Put the welcome screen up. The end of the opening shot, and also what
 *  happens instead of it when there is no shot to play. */
function revealBriefing() {
    setFleetVisible(true);
    if (blocker) blocker.classList.remove('hidden');
    // Whether the shot was watched out or skipped, the button that offered to
    // skip it has nothing left to offer, and the Martian has stopped talking.
    // Called unconditionally, so this is also what clears both on the
    // reduced-motion path that never showed either.
    showSkipIntro(false);
    clearCaption();
    // The way home DOES belong to the briefing, and it is now the only round
    // button in this sweep: the settings cog is gone, and its four controls live
    // inside the card behind the "Controls and settings" button on this screen.
    // The HUD and the touch controls are not part of the briefing at all, and
    // `showPlayChrome` owns those.
    //
    // PAUSE IS THE EXCEPTION AND IT IS EXCLUDED BY NAME. There is nothing to
    // pause on a welcome screen, and `showPauseButton` owns it from here on.
    document.querySelectorAll('.ui-float').forEach(el => {
        if (el !== pauseBtn) el.classList.add('visible');
    });
    // Land a keyboard visitor on the one control that matters right now, the
    // same way the end screen lands them on "Fly again". Without this the first
    // Tab goes to the skip link at the top of the page and the way into the
    // game is three stops further on.
    const helm = document.getElementById('take-helm-btn');
    if (helm && typeof helm.focus === 'function') helm.focus();
}

/** Advance the opening shot, and put the briefing up when it is over.
 *
 *  THE REVEAL IS A FRAME LATE, AND IT IS LOAD BEARING AGAIN. `updateIntro`
 *  stops the shot on its last frame and this notices on the next one, so the
 *  frame that lands exactly on the spawn point is drawn before anything is put
 *  over it. That is the nicety. The load bearing part is the skip: the Enter or
 *  Space that presses the Skip button would otherwise fall through, in the same
 *  event dispatch, to the listener that turns Enter over the briefing into
 *  "Take the helm", and hand a visitor who only wanted to READ the briefing a
 *  run already in progress.
 *
 *  It was load bearing for that reason before August, stopped being when the
 *  skip was removed, and is again now that Steve has asked for one back. The
 *  ordering never changed, which is the argument for having kept it: it was
 *  also right on its own terms, since which screen appears when belongs to the
 *  render loop, the same way `advanceEndScreen` owns the order at the other end
 *  of a run. `skipOpening` is deliberately written to rely on it.
 *
 *  ONE SHOT AND ONE CLOCK, the commander's beat included. `updateIntro` moves
 *  the camera, the formation and the Martian's mouth off the same elapsed time,
 *  so the caption only has to be copied out of it. */
function advanceIntro(deltaTime) {
    if (!_introPending) return;
    if (isIntroRunning()) {
        updateIntro(deltaTime);
        writeCaption();
        return;
    }
    _introPending = false;
    revealBriefing();
}

/** Which of the three endings this outcome gets, and whether it starts.
 *
 *  REDUCED MOTION IS THE ONE THING THAT SKIPS IT, and since the shot stopped
 *  being leavable that is meant literally. A full-frame camera move with no way
 *  out is exactly what that preference is about, and the visitor loses nothing
 *  they were not going to be told: the card carries every number, and the live
 *  region carries the same sentence either way.
 *
 *  IT USED TO BE LEAVABLE ON ANY KEY OR ANY TAP, which sounds like courtesy and
 *  on a touch screen is not a control a visitor chooses so much as one they trip
 *  over while waiting. Playtesting had people tapping straight through the shot
 *  at the end of a run without ever deciding to, and losing the one moment the
 *  whole run was built toward. Four seconds is not a toll worth protecting them
 *  from at that price.
 *
 *  The "Reduced effects" checkbox deliberately does NOT skip it. That control
 *  is about frame rate, and everywhere else in this file it THINS rather than
 *  removes: fewer stars, fewer burst particles, a lower pixel ratio. Turning it
 *  into a switch that silently deletes an ending would make it a different kind
 *  of control from the one its label describes. It reaches the finale as a
 *  smaller flare pool, through `applyReducedFx`.
 *
 *  RUNNING OUT OF SHIPS IS NOT THE SAME LOSS as losing the line, which is the
 *  same distinction `endMessage` already makes: the installations are still
 *  standing in one of them, so pointing the camera at a burning Earth would be
 *  telling the visitor something untrue. */
function startEndingShot(outcome) {
    if (prefersReducedMotion()) return false;

    const kind = outcome === 'won'
        ? 'won'
        : (endedByLives() ? 'lost-ship' : 'lost-line');
    const context = kind === 'lost-ship' ? wreckShot() : earthShot();
    if (!context) return false;

    const seconds = startFinale(kind, context);
    if (!seconds) return false;
    setFinaleWash(finaleWash());
    if (document.body) document.body.classList.add('replaying');
    return true;
}

/** The two planet endings: Earth, seen from over the hemisphere its
 *  installations are on, with those four points as the sources.
 *
 *  THE FALLEN ONES ARE STILL IN THE LIST, and for the loss they are the whole
 *  list. What the sources mean is "the places this run was about", not "the
 *  places that survived": a win with three Earth installations lost should
 *  still light all four, because the celebration belongs to the planet rather
 *  than to the hardware.
 *
 *  Held by reference, never copied. Every one of these `aim` and `up` vectors
 *  is rewritten in place by `sampleStructureMotion` each frame, so a shell
 *  launched four seconds in leaves from where that site is by then. */
function earthShot() {
    const earth = getBody('earth');
    if (!earth) return null;
    const sources = [];
    for (const entry of getStructures()) {
        if (entry.body !== 'earth') continue;
        sources.push({ position: entry.aim, up: entry.up });
    }
    if (!sources.length) return null;
    return {
        subject: { x: earth.position.x, y: earth.position.y, z: earth.position.z },
        sources
    };
}

/** The ship ending, continuing the replay that is already orbiting the wreck.
 *
 *  `side` is where the camera is standing RIGHT NOW relative to the wreck, so
 *  angle zero of the new orbit is exactly where the old one finished. With the
 *  preset opening at the distance the replay closes at, there is no cut: one
 *  move that starts as a replay and becomes an ending. */
function wreckShot() {
    const camera = getWorldCamera();
    const at = _lastWreck;
    if (!camera || !at) return null;
    const dx = camera.position.x - at.x;
    const dy = camera.position.y - at.y;
    const dz = camera.position.z - at.z;
    if (Math.hypot(dx, dy, dz) < 1e-6) return null;
    return {
        subject: { x: at.x, y: at.y, z: at.z },
        // Flattened, because the orbit axis is the world's up and a side vector
        // with a rise in it would tilt the whole circle.
        side: { x: dx, y: 0, z: dz },
        sources: [{ position: { x: at.x, y: at.y, z: at.z }, up: { x: 0, y: 1, z: 0 } }]
    };
}

/** One body class at a time, so the two washes can never both be up. */
function setFinaleWash(name) {
    if (document.body) {
        if (_finaleWash && _finaleWash !== name) document.body.classList.remove(_finaleWash);
        if (name) document.body.classList.add(name);
    }
    _finaleWash = name;
    return name;
}

/** Advance the ending and let its wash follow it out.
 *
 *  The wash is tied to the FLARES rather than to the camera move, because the
 *  sparks outlive it by design: the card arrives while the last of a shell is
 *  still fading, and pulling the colour on the exact frame the camera stopped
 *  would leave those embers sitting on a plain black sky. */
function advanceFinale(deltaTime) {
    updateFinale(deltaTime);
    const wash = finaleWash();
    if (wash !== _finaleWash) setFinaleWash(wash);
}

/** Keep the gunnery EFFECTS running after the run has ended, with the guns
 *  themselves switched off.
 *
 *  `updateCombat` is the only caller of `updateWeapons` and it lives inside the
 *  `isPlaying()` branch, which is right for the firing half and was quietly
 *  wrong for the other half. Every run ends on a destruction, and the burst it
 *  spawns is `weapons.burstLife` long: the state machine flips on the same
 *  frame, `updateCombat` stops being called, and the cloud FREEZES mid-flight.
 *  The wreck replay then spent two seconds orbiting a still photograph of an
 *  explosion, and the win never got to show one at all.
 *
 *  The same file already knew this. `updateCombat`'s own comment says "a wrecked
 *  ship holds its fire but its effects keep running, which is how the
 *  destruction burst it just became gets to finish playing" - true for the first
 *  two deaths, which leave the phase at `playing`, and never true for the one
 *  that ends the run.
 *
 *  NULL TARGET IS THE WHOLE MECHANISM, and it is the same trick that comment
 *  describes. `updateWeapons` advances tracers, flashes and bursts before it
 *  considers firing, and with nothing to fire at it advances them and stops. No
 *  muzzles either, since those are read only on the firing path.
 *
 *  ONLY ONCE THE RUN IS OVER, rather than "whenever not playing". The briefing
 *  has no effects to age and a pause is meant to be frozen; `isOver` is the one
 *  window where effects should outlive the simulation that made them. */
function advanceSpentEffects(deltaTime) {
    if (!isOver()) return;
    updateWeapons(deltaTime, null, null);
}

/** Count down the wreck, then put the ship back. Run off the frame clock rather
 *  than a timer, so leaving the page cannot strand a visitor dead. */
function advanceRespawn(deltaTime) {
    if (_respawnTimer <= 0 || isOver()) return;
    _respawnTimer -= deltaTime;
    if (_respawnTimer > 0) return;
    _respawnTimer = 0;
    respawnPlayer();
}

/** Hand the HUD a snapshot of the game. Every field is read live rather than
 *  cached, which for the nav markers is the whole point: the Moon is moving,
 *  and a cached bearing to it makes an interception feel broken (PRD 5.2). */
function updateObjectiveHud(flight = getFlightState()) {
    // The counters come from the state machine rather than from a fresh count
    // of the scene. One ledger: what the HUD shows and what decides the win are
    // the same numbers, so they cannot drift apart.
    const counters = getCounters();
    _hudView.camera = getWorldCamera();
    _hudView.elapsed = elapsed();
    _hudView.structuresRemaining = counters.friendlyStructures;
    _hudView.shipsRemaining = counters.hostileShips;
    _hudView.lives = livesRemaining();
    _hudView.hull = _hullPoints;
    _hudView.ships = getShips();
    _hudView.bodies = liveBodyPositions();
    _hudView.alert = getAlert();
    // Once per installation coming under attack, not once per frame it stays
    // under attack, and not again when the same one is hit a second time.
    const alertId = _hudView.alert ? _hudView.alert.id : null;
    if (alertId && alertId !== _announcedAlert) playAlert();
    _announcedAlert = alertId;
    _hudView.event = _event;
    _hudView.playerPosition = flight.position;
    updateHud(_hudView);
}

/** Where the navigable bodies are RIGHT NOW, read straight off their meshes.
 *  The Moon travels 838 units a second, so a cached position is what makes an
 *  interception feel broken (PRD 5.2). */
function liveBodyPositions() {
    for (const point of EARTHDEFENSE_CONFIG.hud.navPoints) {
        const mesh = getBody(point.id);
        if (!mesh) continue;
        const slot = _bodies[point.id] || (_bodies[point.id] = { x: 0, y: 0, z: 0 });
        slot.x = mesh.position.x;
        slot.y = mesh.position.y;
        slot.z = mesh.position.z;
    }
    return _bodies;
}

/** The wash of colour after a raider lands one, and the spoken news line, both
 *  run off the frame clock rather than off timers, so pausing or leaving the
 *  page cannot strand either of them lit. */
function advanceNotices(deltaTime) {
    if (_hullHitTimer > 0) {
        _hullHitTimer -= deltaTime;
        if (_hullHitTimer <= 0) document.body.classList.remove('hull-hit');
    }
    if (_eventTimer > 0) {
        _eventTimer -= deltaTime;
        if (_eventTimer <= 0) _event = null;
    }
}

function applyFlightToCamera(s = getFlightState()) {
    const camera = getWorldCamera();
    if (!camera) return;
    camera.position.set(s.position.x, s.position.y, s.position.z);
    // Rebuilt from two angles every frame, never accumulated, which is what
    // keeps roll out of a scene that is meant to have none.
    camera.rotation.set(s.pitch, s.yaw, 0);
}

/** THE SAME CAMERA, moved somewhere else. A second camera for the replay would
 *  have meant teaching the HUD, the starfield and the renderer which one is
 *  live this frame, in three places that would each have to be found again by
 *  whoever adds the fourth. One camera means the pips and the nav markers
 *  project from wherever the eye actually is, which is what makes a raider
 *  passing the wreck still carry its diamond.
 *
 *  `lookAt` rather than a yaw and a pitch, because a replay is aimed at a point
 *  rather than steered. It leaves no roll: three's default up is the world's,
 *  and the shot never passes through it. */
function applyReplayToCamera(watching) {
    const camera = getWorldCamera();
    if (!camera) return;
    camera.position.set(watching.x, watching.y, watching.z);
    camera.lookAt(watching.look.x, watching.look.y, watching.look.z);
}

/** Solve the speedometer's geometry from the ship it measures, once.
 *
 *  THE WHOLE SCALE IS ONE NUMBER, and that is the point of the design rather
 *  than a shortcut. Zero sits `maxReverse / (maxReverse + maxForward)` of the
 *  way along, which for the shipped 1,000 and 4,000 is a fifth, and from there
 *  one km/s is worth `100 / (maxReverse + maxForward)` percent of the track
 *  WHICHEVER WAY THE SHIP IS GOING. A single multiply therefore places any
 *  speed, forward or astern, and the reverse arm ends up a quarter the length
 *  of the forward one because reverse really is a quarter as fast.
 *
 *  A meter with zero in the middle would have needed two different scales to
 *  fill the same width, which is the version that quietly claims full astern
 *  and full ahead are the same achievement.
 *
 *  Written to CSS custom properties rather than to individual rules, so the
 *  stylesheet keeps the arms, the detent and the demand marker in step off one
 *  value and none of them has to be positioned from here every frame. */
function layOutSpeedometer(flight = EARTHDEFENSE_CONFIG.flight) {
    const forward = Math.max(1, flight.maxForward);
    const reverse = Math.max(0, flight.maxReverse);
    const span = forward + reverse;

    _speedoZeroPct = (reverse / span) * 100;
    _speedoUnitPct = 100 / span;

    if (!speedometer || !speedometer.style) return;
    speedometer.style.setProperty('--speedo-zero', `${_speedoZeroPct}%`);
    // How wide the reverse arm's gradient is drawn, so the slice of the ramp it
    // shows is exactly the slice its speeds deserve. Full astern has to land on
    // the hue the same number ahead lands on, or the colour is decorative.
    speedometer.style.setProperty(
        '--speedo-rev-scale', `${reverse > 0 ? (forward / reverse) * 100 : 100}%`);
}

/** Where a speed sits on the track, as a percentage from the left edge. */
function speedoPosition(v) {
    return _speedoZeroPct + v * _speedoUnitPct;
}

/** How far along the FORWARD arm a speed sits, as a percentage of that arm.
 *  Anything at or astern of zero is 0, which is what lets the same number
 *  describe a band that starts on the other side of the detent. */
function forwardArmFraction(v) {
    const arm = 100 - _speedoZeroPct;
    if (arm <= 0) return 0;
    return Math.min(100, (Math.max(0, v) * _speedoUnitPct / arm) * 100);
}

/** The same for the REVERSE arm, measured from the detent outward, so a bigger
 *  number is further astern. */
function reverseArmFraction(v) {
    if (_speedoZeroPct <= 0) return 0;
    return Math.min(100, (Math.max(0, -v) * _speedoUnitPct / _speedoZeroPct) * 100);
}

/** Push one frame of flight state onto the bar.
 *
 *  The two arms are revealed with `clip-path` rather than resized, because each
 *  one carries the colour ramp as a background: growing the element would
 *  stretch the gradient with it and the hue at the tip would then depend on how
 *  long the bar happened to be instead of on how fast the ship is going. Fixed
 *  boxes, moving clip, and the colour under any point on the track stays a
 *  direct read of the number it stands for. */
function updateSpeedometer(s) {
    if (!speedoForward) return;

    const tenths = (v) => Math.round(v * 10) / 10;

    // As a fraction of each arm's own width, which is what clip-path wants.
    const fillFwd = tenths(forwardArmFraction(s.speed));
    const fillRev = tenths(reverseArmFraction(s.speed));

    // THE GHOST SPANS THE WHOLE INTERVAL BETWEEN THE TWO, not just the forward
    // part of it. A throttle slammed from ahead to astern has to decelerate
    // through zero before it can accelerate backwards, so the ground still to
    // be covered genuinely crosses the detent and lands on both arms. Taking
    // the min and the max and letting each arm clamp its own share is what
    // makes that case fall out rather than needing its own branch.
    const lo = Math.min(s.speed, s.targetSpeed);
    const hi = Math.max(s.speed, s.targetSpeed);
    const ghostFwdNear = tenths(forwardArmFraction(lo));
    const ghostFwdFar = tenths(forwardArmFraction(hi));
    // Astern, a bigger magnitude is further out, so the ends swap over.
    const ghostRevNear = tenths(reverseArmFraction(hi));
    const ghostRevFar = tenths(reverseArmFraction(lo));

    const demand = tenths(speedoPosition(s.targetSpeed));
    // A tenth of a percent of 5,000 km/s is 5 km/s, which is under the rounding
    // the number beside it already does, so nothing visible is being skipped.
    const atRest = Math.abs(s.speed) < 1 && Math.abs(s.targetSpeed) < 1;

    if (fillFwd !== _shownFillFwd) {
        _shownFillFwd = fillFwd;
        speedoForward.style.clipPath = `inset(0 ${100 - fillFwd}% 0 0)`;
    }
    if (fillRev !== _shownFillRev) {
        _shownFillRev = fillRev;
        speedoReverse.style.clipPath = `inset(0 0 0 ${100 - fillRev}%)`;
    }
    // A band rather than a fill, so both ends move. When the ship has caught up
    // the two ends meet and the ghost vanishes on its own, which is the state
    // the meter spends most of its time in.
    if (ghostFwdNear !== _shownGhostFwdNear || ghostFwdFar !== _shownGhostFwdFar) {
        _shownGhostFwdNear = ghostFwdNear;
        _shownGhostFwdFar = ghostFwdFar;
        speedoGhostForward.style.clipPath =
            `inset(0 ${100 - ghostFwdFar}% 0 ${ghostFwdNear}%)`;
    }
    if (ghostRevNear !== _shownGhostRevNear || ghostRevFar !== _shownGhostRevFar) {
        _shownGhostRevNear = ghostRevNear;
        _shownGhostRevFar = ghostRevFar;
        speedoGhostReverse.style.clipPath =
            `inset(0 ${ghostRevNear}% 0 ${100 - ghostRevFar}%)`;
    }
    if (demand !== _shownDemand) {
        _shownDemand = demand;
        speedoDemand.style.left = `${demand}%`;
    }
    if (atRest !== _shownAtRest) {
        _shownAtRest = atRest;
        // A bar of no length cannot carry a colour, so "still" is the detent
        // lighting rather than a blue fill that is not there.
        speedoZero.classList.toggle('at-rest', atRest);
    }
}

function updateReadouts(s = getFlightState()) {
    // THE LOUDER OF WHAT IS BEING ASKED FOR AND WHAT THE SHIP IS DOING.
    //
    // The throttle alone answers a push immediately, instead of a second later
    // once the ship has caught up, and that gap is what would make the controls
    // feel unresponsive. But a spring-loaded touch throttle sits at zero for
    // most of a crossing, and cutting the engine to nothing every time a thumb
    // lifts would be a ship that goes silent at four thousand km/s. The speed
    // term holds the hum up through the coast, the throttle term still answers
    // the burn, and on the desktop the two are so nearly the same number that
    // nothing changes at all.
    const reach = Math.max(1, EARTHDEFENSE_CONFIG.flight.maxForward);
    setEngineThrottle(Math.max(Math.abs(s.throttle), Math.abs(s.speed) / reach));

    updateSpeedometer(s);

    // One `toLocaleString` call and a DOM write, only when the whole number it
    // formats has actually moved. Holding a steady speed is the common case and
    // it costs nothing at all.
    //
    // THE TARGET LEFT THIS STRING WHEN THE BAR ARRIVED. It used to read
    // "1,851 → 2,088 km/s", which was the only way to show a throttle asking
    // for something the ship had not reached yet. The demand marker now carries
    // that, in the one place where the gap between the two is a distance you
    // can see rather than two numbers you have to subtract, and the readout
    // goes back to answering one question.
    if (throttleReadout) {
        const speed = Math.round(s.speed);
        if (speed !== _shownSpeed) {
            _shownSpeed = speed;
            throttleReadout.textContent = `${speed.toLocaleString()} km/s`;
        }
    }
    // Announce the throttle only when it has actually moved a step, so the
    // live region reports changes rather than chattering every frame.
    if (flightStatus) {
        const notch = Math.round(s.throttle * 10) / 10;
        if (notch !== _announcedThrottle) {
            _announcedThrottle = notch;
            flightStatus.textContent = `Throttle ${Math.round(notch * 100)} percent, speed ${Math.round(s.speed)} kilometres per second.`;
        }
    }
}

// ---- Cleanup / state ------------------------------------------------------

function cleanup() {
    state.isRunning = false;
    const renderer = getRenderer();
    if (renderer) renderer.setAnimationLoop(null);
    if (cleanupController) cleanupController.abort();
    disposeWeapons();
    // BEFORE `disposeFleet`, because the opening squadron is drawing from the
    // fleet's geometry. Nothing is freed on this side, but taking the group out
    // of the scene first means there is never a frame in which meshes built on
    // released buffers are still hanging in it.
    // This also frees the Martian commander, who is a child of the apex ship's
    // mesh and is intro.js's to release.
    disposeIntro(scene);
    disposeFleet();
    disposeCockpit();
    disposeHud();
    disposeReplay();
    disposeFinale(scene);
    disposeAudio();
    disposeGameState();
    overlayScene = null;
    _endScreenPending = null;
    _finaleOffered = false;
    _endBeat = 0;
    _introPending = false;
    _lastWreck = null;
    _insetRect = null;
}

function endSession() {
    if (_sessionEnded || !_sessionStart) return;
    _sessionEnded = true;
    trackFinal('session-end', {
        seconds: Math.round((Date.now() - _sessionStart) / 1000)
    });
}

/** The application's own state, plus the game's, in the shape every other
 *  experience's suite already expects. `isPaused` is derived rather than
 *  stored, so there is still exactly one answer to the question. */
export function getState() {
    return { ...state, phase: gamePhase(), isPaused: gamePhase() === 'paused' };
}

// ---- Boot -----------------------------------------------------------------

/** Best-effort check that the browser can create a WebGL 2 context, which
 *  three.js requires (r163 dropped WebGL 1). */
function hasWebGL() {
    try {
        const c = document.createElement('canvas');
        return !!(window.WebGL2RenderingContext && c.getContext('webgl2'));
    } catch (e) {
        return false;
    }
}

function fallbackTo2D() {
    try {
        const loading = document.getElementById('loading-screen');
        if (loading) loading.classList.remove('hidden');
        const status = document.getElementById('load-status');
        if (status) status.textContent = "This browser can't run the 3D view. Taking you to the standard site…";
    } catch (e) { /* ignore, we are redirecting regardless */ }
    setTimeout(() => { window.location.replace('/'); }, 2500);
}

function boot() {
    if (!hasWebGL()) { fallbackTo2D(); return; }
    init().catch((err) => {
        console.error('[Earth Defense] 3D init failed, falling back to the 2D site:', err);
        fallbackTo2D();
    });
}

if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
}

export const __test__ = {
    bufToHex, hasWebGL, keepAbovePlanets, settings,
    updateCombat, updateLockUi, labelFor, announceLock, boresightPoint,
    combatCandidates, resolveDamage, onDamageResolved, notePlayerHit,
    updateObjectiveHud, advanceNotices, playerState, getProjection,
    startGame, handleStateChange, showEndScreen, endMessage, formatClock,
    restartRun, killPlayer, respawnPlayer, advanceRespawn, advanceEndScreen,
    endShareText, fillEndPromo,
    showStructureLost, clearReplays, readInsetRect, drawFrame, applyViewpoint,
    queueAftershocks, advanceAftershocks, aftershocks: _aftershocks,
    startEndingShot, earthShot, wreckShot, advanceFinale,
    setFinaleWash, finaleWash: () => _finaleWash,
    startOpening, revealBriefing, advanceIntro, skipOpening, showSkipIntro,
    writeCaption, clearCaption,
    introPending: () => _introPending,
    openPause, closePause, beginFlight, onPointerLockChange, takePointer,
    showPauseButton,
    layOutSpeedometer, speedoPosition, updateSpeedometer, updateReadouts,
    forwardArmFraction, reverseArmFraction,
    applyReducedFx, prefersReducedMotion, shouldDrawThisFrame, animate,
    worldStep
};
