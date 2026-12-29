// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * main.js - the orchestrator. Ember Titans (specs/titan).
 *
 * MILESTONE T4: THE GAME IS COMPLETE IN BOXES. T2 made a complete run: a
 * briefing card, a difficulty, a run that can be won and lost, a pause, an
 * end card, and a HUD that says what is going on. T3 drew what the three
 * radio calls do (gunview.js, airstrike.js). T4 draws the weapon icons and
 * each weapon's own fire (weaponview.js): an emblem in a ring that counts
 * down, a rocket with its trail, and the weapon in hand on the gun. (The
 * flak cannon and the lance came with it, and were retired on Steve's QA of
 * 2026-11-25.) Everything is still the gray-box: box titans, box
 * landmarks, plain sparks.
 *
 * E1 IS THE PLACE, IN BOXES (TASKS E1): the airfield (world.js), Corner
 * Office's city in ruins and the wheel (cityview.js), the bay (sea.js), and
 * a storm that follows the fight (weather.js, stormview.js). `frameSetting`
 * moves all of it. It reads the run and has no way to write to it.
 *
 * THE PAGE IS A THIN LOOP ROUND THE RULES. Each frame it reads the gun,
 * earns the rule steps the frame is worth (sim.js `takeSteps`), steps the
 * rules that many times, hands what happened to whoever draws or says it,
 * and draws. Nothing here decides anything about the game. A pause is
 * simply not stepping, which is why every timer in the game stops with it.
 *
 * WHAT IS DRAWN IS A LITTLE BEHIND THE RULES, ON PURPOSE. The rules move in
 * sixtieths of a second and a screen may draw twice as often, so each titan
 * is drawn part way between where the rules last had it and where they have
 * it now. On a 120 hertz screen that is the difference between a fist that
 * comes down smoothly and one that comes down in steps.
 *
 * THE PHASES are the shared game state part's: briefing, playing, paused,
 * won, lost. Which CARD is up is kept beside it, since two of them (the
 * briefing and the settings) share a phase.
 *
 * THE MOUSE IS ASKED FOR, AND THE ANSWER IS WAITED FOR. On a desktop the
 * run begins, and resumes, when the browser hands over the pointer. A
 * browser may refuse for a second after Escape, and a game that had started
 * anyway would be running with a free cursor that does nothing. So a
 * refusal leaves the card up and says so, and a second refusal goes ahead
 * on the keys, which aim on their own.
 *
 * THE PAGE IS UNLISTED: `noindex`, no directory card, no sitemap line. See
 * tests/directory.test.mjs UNRELEASED.
 *
 * THE AIR STRIKE KEEPS THE RULES' CLOCK, AND THEN ITS OWN. While a run is on,
 * the time handed to airstrike.js is the rules' (`viewTime`), so a pause
 * holds its aircraft in the air. Once the run is decided the rules stop
 * counting, and that clock runs on with the frames, so a strike on its way
 * when the line falls still arrives while the last titan comes down.
 *
 * THE SOUND (T8) IS OFF ON EVERY ARRIVAL. It is chosen from a box on the
 * briefing card or the pause card, the speaker button on the HUD, or M,
 * and each of those presses is the gesture a browser needs. The events
 * that are drawn are the events that are heard (`handle`, sound.js), and
 * the run's own silences, a pause, a hidden tab and the end card, are
 * passed on wherever a card changes (`syncSound`).
 *
 * THE OPENING (T9a, intro.js) PLAYS ON EVERY PAGE LOAD, in front of the
 * briefing: phase 'intro', the camera wherever intro.js says, the setting on
 * its own clocks as always, and the briefing fading in over the first frame
 * of play when it ends. One focused Skip button and Escape end it early, and
 * calmer effects or the device's reduced motion never play it. While the
 * camera is away from the seat the sky goes with it, the gun waits below
 * the frame, and what turns to face the eye turns to the camera (`viewer`).
 *
 * THE VISITOR'S OWN AVATAR STANDS IN THE TRENCH (TASKS T12) when one is
 * saved on /avatar/: built by the shared cameo part and drawn by
 * cameoview.js, both loaded only then (`loadLineCameo`), and the briefing
 * says where it is, or invites a visitor with none to make one.
 *
 * THE USAGE PINGS (TASKS T12, pings.js): one an action, only the field
 * names the server's log keeps, nothing per shot, and the visit's
 * proof-of-work hash on each once it is solved. The end card's Share hands
 * on the result (the shared share part).
 *
 * ON A LOCAL SERVER the address can name a moment to hold for a screenshot
 * (qa.js): a posed titan, a run started part way in, a card held open.
 */

import { TITAN_CONFIG as CONFIG, TITAN_LIGHTNING } from './config.min.js';
import { warmShaders } from '../../shared/js/warmup-1.0.0.min.js';
import { installCardFocusTrap, installCardScrollReset, getProofOfWork } from '../../shared/js/boot-1.0.0.min.js';
import { setProofHash, setMobile } from '../../shared/js/telemetry-1.0.0.min.js';
import { installShare } from '../../shared/js/share-1.0.0.min.js';
import { createPromoCard } from '../../shared/js/promo-1.0.0.min.js';
import { loadCameo, hasSavedAvatar } from '../../shared/js/cameo-1.0.0.min.js';
import {
    initGameState, transition, onStateChange, resetRun, disposeGameState
} from '../../shared/js/gamestate-1.0.0.min.js';
import { lanePoint, walkedAtRange, stageAt, rangeOf, aimRay } from './field.min.js';
import { buildOf, jointsOf } from './rig.min.js';
import { placeWalker, walkPlacement, speedOf, blendPose } from './gait.min.js';
import { laneOf, isLiving, createTitan, stepTitan, hurtTitan, poseOf, riseShare } from './titans.min.js';
import { createSim, takeSteps } from './sim.min.js';
import { giveWeapon } from './gun.min.js';
import { heldAt, nextReturn, sharesAt } from './radio.min.js';
import { createStage, aimCamera, gunPoint, fovFor, zoomedFov } from './stage.min.js';
import { buildWorld } from './world.min.js';
import { createSoldierView } from './soldierview.min.js';
import { createCityView } from './cityview.min.js';
import { createSea } from './sea.min.js';
import { createStormView } from './stormview.min.js';
import { aimOf, stepWeather, weatherAt, lookAt, flashed } from './weather.min.js';
import { createAmbientView } from './ambientview.min.js';
import { createBackdropView } from './backdropview.min.js';
import { createLineView } from './lineview.min.js';
import { createNavyView } from './navyview.min.js';
import { createBomberView } from './bomberview.min.js';
import { createRaidView } from './raidview.min.js';
import { createDropView } from './dropview.min.js';
import { createArmorView } from './armorview.min.js';
import { createFarFightView } from './farfightview.min.js';
import { createMoteView } from './moteview.min.js';
import { footfallOf, breachOf, climbDustOf, shatterOf, impactOf, fallOf, plateOf, chunksOf, blastOf, moteAt } from './motes.min.js';
import { fallPlan } from './skyline.min.js';
import { createBreachView } from './breachview.min.js';
import { createShake, kick, stepShake, offsetOf, footJolt, breachJolt, joltAt } from './shake.min.js';
import { createRubbleView } from './rubbleview.min.js';
import { rockAt, timeLeft } from './rubble.min.js';
import { strengthOf, lossesOf, soldiersLost } from './ambient.min.js';
import { createTitanView } from './titanview.min.js';
import { crumbleOf } from './stone.min.js';
import { createGunView } from './gunview.min.js';
import { createTracers, createBursts, createWelder } from './effects.min.js';
import { createStrikeView, blastsOf, aircraftAt } from './airstrike.min.js';
import { createWeaponView } from './weaponview.min.js';
import { createHazardView } from './hazardview.min.js';
import { createFriendView } from './friendview.min.js';
import { brokeOff } from './friends.min.js';
import { createGovernor, askFlash, resetGovernor } from './comfort.min.js';
import { createAim } from './aim.min.js';
import {
    createHud, projectToFrame, aimOfFrame, clockText, levelName, weaponName, callText, refusalText,
    strikeText, sentencesFor, resultDetail, accuracyOf, awayText, awayLine, blastText, blastTold, hazardName, moreText, shownText,
    entranceText, sideOf, friendlyText
} from './hud.min.js';
import { createTeach, stepTeach, factsOf, promptText, howToPlay } from './teach.min.js';
import { createStore } from './store.min.js';
import { isQaHost, qaOptions, strikeSpot, NO_QA, fpsOf, statsLines, opensElsewhere } from './qa.min.js';
import { createHearing, resetHearing, hear, hearSetting } from './sound.min.js';
import { createAudio } from './audio.min.js';
import { introAt, tremorBetween } from './intro.min.js';
import { wonAt, shellsOf, lostAt } from './finale.min.js';
import { chargeOf, chestAt } from './charge.min.js';
import { createFinaleView } from './finaleview.min.js';
import { createPings } from './pings.min.js';

const LEVELS = ['easy', 'medium', 'hard', 'chaos'];
const CARDS = ['briefing', 'pause', 'settings', 'end'];
// The control a card puts focus on when it opens: its primary action.
const FIRST = { briefing: 'start-btn', pause: 'resume-btn', settings: 'settings-done-btn', end: 'again-btn' };
// How many titans can be on the plain at once: eight alive on Chaos (two to
// a lane), and two still falling.
const VIEWS = 10;

const state = {
    // 'loading', 'intro' (the opening, TASKS T9a), then the shared game
    // state part's phase: 'briefing', 'playing', 'paused', 'won', 'lost'.
    phase: 'loading',
    // 'game', or one of the two screenshot modes: 'pose' and 'loop'.
    mode: 'game',
    // The card that is up, or null.
    card: null,
    mobile: false,
    difficulty: 'easy',
    // Seconds until the end card comes up, once a run is decided.
    endIn: 0,
    // A screenshot state: the run is stopped where it is, with the gun free.
    stopped: false,
    // The gray-box loop and the posed titan (the screenshot modes).
    walked: 0,
    held: 0,
    range: CONFIG.stages.release,
    stage: 'hidden',
    rounds: 0,
    // Where on the storm's arc the look is, 0 to 1 (weather.js), and the
    // lightning's flash as last drawn.
    weather: 0,
    flash: 0,
    // Whether the scene has its fog (config `fog.on`, or `?fog=on`).
    foggy: false,
    // Whether the tab is hidden, which holds the sound as a pause does.
    hidden: false,
    // Whether the visitor skipped the opening (for the suite, and for
    // nothing else).
    skipped: false,
    // How far past the dusk to the clear evening the look is (weather.js
    // lookAt): only a won run's ending moves it.
    clearing: 0,
    // Whether the run on now was begun by the visitor (and so is told to
    // the usage log as it ends), not by a screenshot address.
    counted: false
};

// What a press that begins a run is called in the usage log (pings.js).
const BEGUN = { briefing: 'begin-run', again: 'play-again', restart: 'restart' };

let qa = NO_QA;
let stage = null;
// The opening while it plays (intro.js): its clock, whether a screenshot
// address is holding it, and the last caption handed to a screen reader.
let opening = null;
// The ending shot of a decided run (finale.js, TASKS T9b): its kind and
// clock, where the gun was aimed and the storm stood when it began, the
// star shells still to go up or burst, each fallen titan's crumble as it
// was at the decision (held there), and whether it is over (the card is up
// and the camera stays on its last frame) or held for a screenshot.
let ending = null;
// What the ending's shells did this frame, for the sound.
let shellsHeard = [];
// THE APEX'S ENTRANCE (TASKS T9d): the first Apex of the run, from the
// moment it is released until `until` on the rules' clock, while the line
// is on it; null until one comes. And what the line sounds for it.
let entrance = null;
let sounded = [];
// How many puffs of dust each titan climbing out of the ground has rolled
// out of its pit so far (motes.js climbDustOf), by its id, and in all.
const puffed = new Map();
let climbPuffs = 0;
let views = [];
let build = null;
let lane = null;
let frozen = null;
let gunView = null;
let tracers = null;
let bursts = null;
let weaponView = null;
let strikeView = null;
let welder = null;
// The setting: the city and the wheel, the bay, and the storm.
// The airfield and the soldiers of the line (TASKS T6). What on the field is
// still standing is the rules' (sim.js `state.marks`) since the jets and
// trucks could be set off.
let world = null;
// The jets and trucks alight, going up, and burning out (hazardview.js).
let hazardView = null;
// Friendly fire, as it is seen (friendview.js), and when the radio last
// said so of each kind of thing.
let friendView = null;
const toldFriendly = {};
// Whether this run has said yet that something on the field is alight.
let toldAlight = false;
// THE FLASH GOVERNOR FOR THE VISITOR'S OWN BLASTS (comfort.js, PRD 16.1):
// rockets, and the jets and trucks they set off. Each asks before it is
// drawn bright, on the run's clock, and one refused is drawn as a swell. (A
// rocket a second and a barricade going up could otherwise be four or five
// flashes in a second, and on Chaos the rockets never stop. The air strike
// and the storm still keep their own counts: one governor for the whole
// frame is T7's.)
const flashes = createGovernor();
let soldiers = null;
// Whether a titan fell this frame, for the soldiers to cheer.
let fell = false;
let cityView = null;
let sea = null;
let storm = null;
// The background: the neighboring guns, the rockets, the aircraft, the
// wreckage and the embers (ambientview.js).
let ambient = null;
// What only the endings draw: a loss's dark (finaleview.js).
let finaleView = null;
// The sky and the far horizon (backdropview.js), and the rest of the line:
// the howitzers, the stores and the helicopters at its flanks (lineview.js).
let backdrop = null;
let line = null;
// The warship in the bay, and the bombers high over (Steve, 2026-11-25).
let navy = null;
let bombers = null;
// Their raids on the far city (Steve, 2026-11-27: "occasional large
// mushroom clouds"): each flight's stick of bombs, and now and then a depot.
let raids = null;
// Paratroopers over the other fight (Steve, 2026-11-27).
let drops = null;
// The tanks on the flanks (2026-11-27).
let armor = null;
// The other fight, in the city (Steve, 2026-11-25): a titan of its own and
// its own soldiers, on the setting's clock (farfightview.js).
let farFight = null;
// Everything thrown into the air: spray, dust, clods and pieces of stone
// (moteview.js). One pool, on the storm's clock.
let motes = null;
// The broken ground each titan leaves where it climbed out (breachview.js).
let breaches = null;
// How many things have been thrown into the air this run, which is what
// makes each its own (a seed).
let thrown = 0;
// The weight of things, felt at the seat (shake.js).
const shake = createShake();
// When the gun last fired, and since when it has been firing without a
// break (null when it is not), for the smoke off its barrel.
let firedAt = -Infinity;
let firingSince = null;
// When a titan last died, on the run's clock, for the background's dip.
let fellAt = -Infinity;
// The lowest the emplacement's health has been this run, and how many
// losses the line around it has taken for that (ambient.js lossesOf).
let lowest = CONFIG.emplacement.health;
let losses = 0;
// The boulders the titans throw (rubbleview.js), and the ones still in a
// fist this frame.
let rubbleView = null;
let heldRocks = [];
// The clock the setting moves by, in seconds. It holds while a run is
// paused, so the sea and the wheel stop with everything else.
let sceneTime = 0;
// The clock the storm runs on: the rules' own while a run is on, so the same
// run has the same storm, and running on with the frames once it is decided.
// And the run's clock when the weather was last moved along its arc.
let stormTime = 0;
let weatherTime = 0;
// When this run's last air strike lands, or landed, on the run's clock. Kept
// after the landing, since the rules forget a strike the step it lands and
// the lightning keeps clear of it for a while longer.
let strikeLands = null;
// The clock the air strike is drawn by, in seconds: the rules' own while a
// run is on, and running on with the frames once it is decided.
let viewTime = 0;
// The gun's pose as last drawn (gunview.js reloadPose).
let gunPose = null;
let aim = null;
let hud = null;
let store = null;
let settings = null;
let sim = null;
let teach = null;
let result = null;
let stats = null;
let cleanupController = null;
// The sound (audio.js), and what each voice last said (sound.js).
let audio = null;
const hearing = createHearing();
// The usage pings (pings.js, TASKS T12).
let pings = createPings();
// The sound board holding the bed back as if firing, until this clock,
// holding the storm's wind up, and the bed off altogether.
let boardFiring = 0;
let boardStorm = false;
let boardBedOff = false;
// The towers the city lost this frame, for the sound (`breakGround`).
let toppled = [];
let last = 0;
let clock = 0;
let accumulator = 0;
let hadLock = false;
// A start or a resume that is waiting on the mouse: `{ go, card }`.
let pending = null;
let lockTimer = null;
let refusedOnce = false;
// Where the settings card goes back to.
let settingsFrom = 'briefing';
// Calls and taps asked for and not yet handed to the rules.
const wanted = { ammo: false, repair: false, air: false };
let taps = [];
// Each titan as the rules had it a step ago and have it now, by id.
const was = new Map();
const now = new Map();
// Which view is drawing which titan.
const assigned = new Map();
// What the background is told of the titans this frame (ambientview.js), and
// where their feet have come down since it was last told.
let watched = [];
let footfalls = [];

const el = {};
const EYE = { x: 0, y: CONFIG.seat.eyeHeight, z: 0 };
const HZ = CONFIG.sim.hz;

// ---- Pure pieces, exported for the suite ----------------------------------

/**
 * One stretch of the gray-box loop: walk the whole lane (its whole steps and
 * the half step that closes the feet, field.js laneFor), stand square on the
 * spot for `hold` seconds, and start again. A screenshot mode now (`?walk=`).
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

/**
 * A titan part way between where the rules had it and where they have it:
 * `share` of the way from `before` to `after`, each a `{ pose, place }`. A
 * titan the rules have only just released has no `before`, and is `after`.
 */
export function between(before, after, share) {
    if (!before || share >= 1) return after;
    const a = before.place;
    const b = after.place;
    const mix = (key) => (a[key] || 0) + ((b[key] || 0) - (a[key] || 0)) * share;
    return {
        pose: blendPose(before.pose, after.pose, share),
        place: { x: mix('x'), y: mix('y'), z: mix('z'), heading: mix('heading') }
    };
}

/** The calls a run made, as the end card says them. */
export function callsLine(used) {
    const total = used.ammo + used.repair + used.air;
    if (!total) return 'None';
    const parts = [];
    if (used.ammo) parts.push(`${used.ammo} ammunition`);
    if (used.repair) parts.push(`${used.repair} ${used.repair === 1 ? 'repair' : 'repairs'}`);
    if (used.air) parts.push(`${used.air} air ${used.air === 1 ? 'strike' : 'strikes'}`);
    return `${total} (${parts.join(', ')})`;
}

/**
 * What the end card says under its title (PRD 13.5 and 13.9). The title
 * has said which way it went, so this starts with what it has not. AND IT
 * SAYS WHAT THE RUN WAS FOR: a transport got away for every titan that
 * fell, so a lost run is counted in what it saved.
 */
export function endSummary(outcome) {
    const line = resultDetail(outcome);
    if (outcome.result === 'won') {
        return outcome.isBest
            ? `${line} Every transport got away. That is your best time on ${levelName(outcome.difficulty)}.`
            : `${line} Every transport got away. Thank you for holding it.`;
    }
    return `${line} ${awayLine(outcome.felled)} You are welcome to try again.`;
}

/**
 * WHAT A SHARE SAYS (TASKS T12): the run, and what the game is, since
 * whoever receives it has never heard of it. The link rides beside it (the
 * shared share part). Null for no run at all, which shares the page alone.
 */
export function shareText(outcome) {
    if (!outcome) return 'Ember Titans, a browser game on SceneXP: hold the line against titans as tall as skyscrapers.';
    const level = levelName(outcome.difficulty);
    const titans = (count) => `${count} ${count === 1 ? 'titan' : 'titans'}`;
    if (outcome.result === 'won') {
        return `The line held! I felled all ${titans(outcome.total)} on ${level} in ${clockText(outcome.time)}. Ember Titans is a browser game on SceneXP. Can you hold it?`;
    }
    return `I felled ${outcome.felled} of ${titans(outcome.total)} on ${level} before the line fell. Ember Titans is a browser game on SceneXP. Can you hold it longer?`;
}

/**
 * NEXT ON SCENEXP (TASKS T11): one named recommendation on the end card,
 * over its link to the whole directory, the shared card every finished game
 * on the site shows (shared/js/promo-1.0.0.js says why a name beats a
 * directory). Which one is the promo part's to say. Built ONCE, at boot: it
 * does not depend on how the run went, and its picture is lazy inside a card
 * that is not laid out, so nothing is fetched before the end card is up.
 * Returns the card's link, for its ping, or null when there is no host or
 * nothing to recommend, and then the end card simply has no card.
 */
export function fillEndPromo(host) {
    if (!host || (host.children && host.children.length)) return null;
    const card = createPromoCard('titan');
    if (!card) return null;
    card.id = 'end-next-link';
    host.appendChild(card);
    return card;
}

/** A phone or a tablet, asked once. */
function detectMobile() {
    if (typeof window === 'undefined') return false;
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    return Boolean(coarse) || Math.min(window.innerWidth, window.innerHeight) < 600;
}

/** The camera, as the HUD's arithmetic wants it: through the sight, at
 *  whatever zoom it is drawn at now. */
function viewNow() {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    return {
        eye: [EYE.x, EYE.y, EYE.z],
        yaw: aim.state.yaw,
        pitch: aim.state.pitch,
        fov: zoomedFov(fovFor(aspect, CONFIG.lens), aim.state.zoomNow),
        aspect
    };
}

/**
 * Where the muzzle is in the camera's own frame, at a zoom. THE GUN IS
 * DRAWN THE SAME SIZE AT EVERY ZOOM (`sight`, below), which is done by
 * bringing it in toward the line of sight by the zoom, so the muzzle a
 * tracer leaves is brought in with it.
 */
export function muzzleAt(zoom, muzzle = CONFIG.gun.muzzle) {
    const k = zoom > 0 ? zoom : 1;
    return { x: muzzle.x / k, y: muzzle.y / k, z: muzzle.z };
}

/** The muzzle in the world now, for a yaw and a pitch. */
function muzzleNow(yaw, pitch) {
    return gunPoint(muzzleAt(aim ? aim.state.zoomNow : 1), yaw, pitch, EYE.y);
}

// ---- Init -------------------------------------------------------------------

async function init() {
    const ids = [
        'game-canvas', 'game-hud', 'fire-btn', 'pause-btn', 'call-ammo', 'call-repair', 'call-air',
        'briefing-card', 'pause-card', 'settings-card', 'end-card', 'start-btn', 'briefing-note', 'briefing-said',
        'briefing-settings-btn', 'explore-link', 'level-easy', 'level-medium', 'level-hard', 'level-chaos',
        'best-easy', 'best-medium', 'best-hard', 'best-chaos', 'how-1', 'how-2', 'how-3',
        'resume-btn', 'pause-note', 'pause-said', 'pause-summary', 'restart-btn', 'pause-level-btn', 'pause-settings-btn',
        'pause-home-link', 'settings-done-btn', 'look-speed', 'look-speed-value', 'invert-look',
        'calm-effects', 'show-prompts', 'end-title', 'end-summary', 'end-time', 'end-felled', 'end-accuracy',
        'end-weak', 'end-calls', 'end-best', 'end-best-label', 'again-btn', 'end-note', 'end-said', 'end-level-btn',
        'forget-best-btn', 'end-home-link', 'zoom-btn', 'sound-briefing', 'sound-pause', 'sound-btn',
        'sound-volume', 'sound-volume-value', 'skip-intro-btn', 'intro-caption', 'intro-caption-line', 'intro-announce',
        'skip-ending-btn', 'ending-shade', 'briefing-avatar-here', 'briefing-avatar-invite', 'make-avatar-link',
        'end-share', 'end-share-status', 'end-promo'
    ];
    for (const id of ids) el[id] = document.getElementById(id);
    el.canvas = el['game-canvas'];
    if (!el.canvas || typeof THREE === 'undefined') return;
    fillEndPromo(el['end-promo']);

    // THE VISITOR'S AVATAR, if one is saved (TASKS T12): fetched now, while
    // the rest is built, and waited for where the line is.
    const lineCameo = loadLineCameo();

    state.mobile = detectMobile();
    reducedMotion = null;
    if (state.mobile) document.body.classList.add('is-touch');
    // THE USAGE PINGS (TASKS T12): tagged now, and the visit begins once
    // the proof-of-work hash is in hand. It is solved alongside the build
    // (in milliseconds, or reused from earlier in the visit) and never
    // holds the page up: a browser that cannot solve it sends untagged.
    setMobile(state.mobile);
    pings = createPings({ throttle: CONFIG.telemetry.throttle });
    const proven = getProofOfWork(CONFIG.telemetry.proofOfWork);
    if (isQaHost()) qa = qaOptions(window.location.search, CONFIG);
    state.mode = qa.frozen ? 'pose' : (qa.walk || qa.rise ? 'loop' : 'game');

    store = createStore(CONFIG.storage, CONFIG.settings);
    settings = store.settings();
    state.difficulty = qa.difficulty || store.difficulty() || 'easy';
    applySiteLinks();

    updateLoadingStatus('Raising the dust…', 20);
    stage = createStage(el.canvas, CONFIG, { mobile: state.mobile });
    // The fog is off unless the config has it on, or a local address asks
    // for it (`?fog=on`), and `?fog=off` always takes it away.
    state.foggy = CONFIG.fog.on ? qa.fog : qa.fogOn;
    stage.setFog(state.foggy);

    updateLoadingStatus('Laying out the airfield…', 45);
    world = buildWorld(stage.scene, CONFIG);
    soldiers = createSoldierView(stage.scene, CONFIG, { mobile: state.mobile, cameo: await lineCameo });
    showAvatarLine(Boolean(soldiers.cameo));
    cityView = createCityView(stage.scene, CONFIG, { wheel: qa.wheel });
    motes = createMoteView(stage.scene, CONFIG, { mobile: state.mobile });
    sea = createSea(stage.scene, CONFIG, { mobile: state.mobile, motes });
    storm = createStormView(stage.scene, stage.camera, CONFIG, TITAN_LIGHTNING, {
        mobile: state.mobile, calm: isCalm()
    });
    ambient = createAmbientView(stage.scene, CONFIG, { mobile: state.mobile, motes });
    finaleView = createFinaleView({ shade: el['ending-shade'] });
    backdrop = createBackdropView(stage.scene, CONFIG, { mobile: state.mobile });
    line = createLineView(stage.scene, CONFIG, { mobile: state.mobile, motes });
    armor = createArmorView(stage.scene, CONFIG);
    // `?navy` has the warship fire on its own schedule whether or not a
    // titan is out, its first salvo at once, and `?bombers` sends the first
    // flight over at once: both to be looked at.
    navy = createNavyView(stage.scene, qa.navy ? { ...CONFIG, navy: { ...CONFIG.navy, fire: { ...CONFIG.navy.fire, first: 1 } } } : CONFIG,
        { motes, always: qa.navy });
    // `?depot` sends that first flight at once too, and makes it one that
    // sets off a depot, to be looked at: the raids and the bombers keep one
    // config between them, or the bombs would fall from a flight not drawn.
    const skies = qa.bombers || qa.depot ? { ...CONFIG, bombers: { ...CONFIG.bombers, first: 1 } } : CONFIG;
    bombers = createBomberView(stage.scene, skies);
    raids = createRaidView(stage.scene, qa.depot ? { ...skies, raids: { ...CONFIG.raids, depot: { ...CONFIG.raids.depot, on: 0 } } } : skies, { mobile: state.mobile });
    // `?farfight` has the other fight's first titan climb out at once, and
    // `?farfight=60` opens the page that many seconds into its bout.
    const fights = qa.farfight === null ? CONFIG : { ...CONFIG, farfight: { ...CONFIG.farfight, first: -qa.farfight } };
    farFight = createFarFightView(stage.scene, fights, { motes });
    // The paratroopers come down to its bouts, so they keep its config, and
    // `?drop` sends the first in at once.
    drops = createDropView(stage.scene, qa.drop ? { ...fights, drops: { ...CONFIG.drops, first: 1 } } : fights, { mobile: state.mobile });
    breaches = createBreachView(stage.scene, CONFIG);
    rubbleView = createRubbleView(stage.scene, CONFIG, { motes });
    if (qa.weather !== null) state.weather = qa.weather;
    if (qa.flash !== null) storm.hold(qa.flash);

    updateLoadingStatus('Waking the titans…', 65);
    build = buildOf(qa.pose || qa.walk || qa.rise || CONFIG.loop.kind, CONFIG.titans);
    // The lane this kind walks: a taller titan stops further out.
    lane = laneOf(build.kind, CONFIG.loop.lane, CONFIG);
    // Every view the game will ever need, made before the first frame.
    for (let i = 0; i < VIEWS; i++) {
        const view = createTitanView(build, CONFIG);
        view.group.visible = false;
        stage.scene.add(view.group);
        views.push(view);
    }

    gunView = createGunView(stage.camera, CONFIG);
    tracers = createTracers(stage.scene, CONFIG);
    bursts = createBursts(stage.scene, CONFIG);
    weaponView = createWeaponView(stage.scene, CONFIG);
    hazardView = createHazardView(stage.scene, CONFIG, { mobile: state.mobile });
    friendView = createFriendView(stage.scene, CONFIG, {
        targets: {
            wheel: cityView.wheel, ring: cityView.ring, lamps: cityView.lamps,
            tower: world.group.getObjectByName('control-tower'), warship: navy.ship,
            tanks: armor.tanks.map((one) => one.body)
        },
        throwUp, eye: EYE, mobile: state.mobile
    });
    strikeView = createStrikeView(stage.scene, CONFIG, { onBlast: strikeBlast });
    welder = createWelder(bursts, CONFIG);
    hud = createHud({ doc: document, config: CONFIG, touch: state.mobile, foggy: state.foggy });
    // Off on every arrival, and nothing built until the visitor asks. A QA
    // address may tick the boxes, and a press still has to start it.
    audio = createAudio(CONFIG.sound, { mobile: state.mobile });
    if (qa.sound) audio.setOn(true, { chosen: false });

    cleanupController = new AbortController();
    const signal = cleanupController.signal;
    aim = createAim({
        canvas: el.canvas,
        fireButton: el['fire-btn'],
        callButtons: { ammo: el['call-ammo'], repair: el['call-repair'], air: el['call-air'] },
        zoomButton: el['zoom-btn'],
        sight: CONFIG.lens.zoom,
        seat: CONFIG.seat,
        aim: CONFIG.aim,
        tap: CONFIG.tap,
        signal,
        isActive: gunIsLive,
        onLock: onLockChange,
        onLockError: lockRefused,
        relock: !state.mobile
    });
    applySettings();
    if (qa.zoom !== null) aim.zoomTo(qa.zoom);
    if (qa.yaw !== null) aim.set(qa.yaw, 0);

    if (qa.frozen) {
        frozen = frozenPlacement(build, lane, qa.distance, CONFIG.qa.stride, CONFIG.gait);
        if (qa.look === 'up') {
            const at = lookAtHead(build, frozen.pose, frozen.place, CONFIG.seat.eyeHeight);
            aim.set(at.yaw, at.pitch);
        }
    }

    setupEventListeners(signal);
    fillBriefing();
    fillSettings();
    reflectSound();
    // One frame's worth of everything in place, so the shaders warmed below
    // are the ones the first real frame draws.
    const first = frozen || walkPlacement(build, lane, state.walked, CONFIG.gait);
    views[0].group.visible = true;
    views[0].apply(first.pose, first.place);
    // The strike's marker and its aircraft, an icon and a rocket are shown
    // for this one frame too. A hidden thing is compiled when it is first
    // drawn, and that would be the moment of the first call for air
    // support, or of the first icon.
    strikeView.warm(true);
    weaponView.warm(true);
    frame(0);
    // And what play keeps hidden, so it compiles now.
    cityView.show(true);
    ambient.warm(true);

    updateLoadingStatus('Almost there…', 85);
    await warmShaders(stage.renderer, [{ scene: stage.scene, camera: stage.camera }]);
    strikeView.warm(false);
    weaponView.warm(false);
    ambient.warm(false);
    cityView.show(!state.foggy);
    if (state.mode === 'game') views[0].group.visible = false;

    updateLoadingStatus('Ready', 100);
    const loading = document.getElementById('loading-screen');
    if (loading) loading.classList.add('hidden');

    if (isQaHost()) installQaHooks();
    if (qa.stats) installStats();
    if (qa.board) await installSoundBoard();

    initGameState({});
    onStateChange((next) => { state.phase = next; });
    state.phase = 'briefing';
    openFirst();

    last = performance.now();
    stage.renderer.setAnimationLoop(animate);

    Promise.resolve(proven)
        .then((proof) => setProofHash(proof && proof.hash), () => {})
        .then(() => pings.start(state.mobile ? 'touch' : 'desktop'));
}

/**
 * THE VISITOR'S OWN AVATAR FOR THE LINE (TASKS T12): the figure the shared
 * cameo part builds and the view that draws it in the trench, both loaded
 * only when one is saved (import(), so no visitor without one fetches
 * either). Null otherwise, or when either will not load, and the line is
 * as it always was.
 */
async function loadLineCameo() {
    const figure = await loadCameo();
    if (!figure) return null;
    try {
        const { createCameoView } = await import('./cameoview.min.js');
        return { figure, createCameoView };
    } catch (e) {
        return null;
    }
}

/**
 * The briefing's line about the visitor's avatar (TASKS T12): where it is
 * when it is in the trench, an invitation to make one when none is saved,
 * and nothing when one is saved and could not be built.
 */
function showAvatarLine(here) {
    if (el['briefing-avatar-here']) el['briefing-avatar-here'].hidden = !here;
    if (el['briefing-avatar-invite']) el['briefing-avatar-invite'].hidden = here || hasSavedAvatar();
}

/** What the page opens on: the briefing, or what the address asked for. */
function openFirst() {
    // An address that opens on something else finds the opening's towers
    // already down, as a visitor's run does.
    if (opensElsewhere(qa)) cityView.settle();
    if (state.mode !== 'game') {
        // A posed titan, or the loop: nothing to read, and the gun is live.
        showCard(null);
        if (el['game-hud']) el['game-hud'].classList.add('bare');
        setChromeVisible(true);
        return;
    }
    if (qa.ending) {
        stageEnding(qa.ending);
        return;
    }
    if (qa.entrance) {
        // A run of the difficulty's Apex alone, released at once, to see
        // the line answer it (TASKS T9d). Never reached by a visitor.
        const list = CONFIG.waves[state.difficulty];
        const apex = { ...list[list.length - 1], gap: 0 };
        startRun(state.difficulty, { rules: { ...CONFIG, waves: { ...CONFIG.waves, [state.difficulty]: [apex] } } });
        return;
    }
    if (qa.end) {
        result = sampleResult(qa.end);
        state.phase = qa.end;
        showEnd();
        return;
    }
    if (qa.start !== null || qa.card === 'pause' || qa.strike || qa.weapon) {
        const fallback = qa.strike ? CONFIG.qa.strike.start : (qa.weapon ? CONFIG.qa.weapon.start : 0);
        startRun(state.difficulty, { skip: qa.start !== null ? qa.start : fallback });
        if (qa.weapon) demoWeapon(qa.weapon, qa.shot);
        if (qa.strike) demoStrike(qa.strike.hold);
        if (qa.card === 'pause') pause();
        return;
    }
    // THE OPENING, on every page load (TASKS T9a): unless the visitor wants
    // calmer effects or the device asks for less motion, or a screenshot
    // address opens on something else. `?intro` always plays it (held at a
    // moment with `?intro=6`), and `?intro=off` never does.
    const play = qa.intro ? true : (qa.intro === false ? false : !opensElsewhere(qa) && !isCalm());
    if (play) {
        startIntro(qa.intro ? qa.intro.hold : null);
        return;
    }
    // Not played. The city is as the opening would have left it, and for a
    // visitor so is the setting's clock (a screenshot address keeps its
    // own, which it may be counting on).
    passIntro({ clock: !opensElsewhere(qa) });
    showCard('briefing');
    if (qa.card === 'settings') openSettings('briefing');
}

// ---- The opening (intro.js, TASKS T9a) ---------------------------------------

/**
 * Begin the opening. The setting's clock is put where the opening wants it
 * (the other fight's titan part way out of the ground), and the
 * background's starts at nothing, so its first step sends the transport
 * every run sends. With `hold` a number of seconds, the opening is played
 * on to that moment and HELD there for a screenshot (`?intro=`).
 */
function startIntro(hold = null) {
    state.phase = 'intro';
    opening = { t: 0, held: false, told: -1, dropped: [] };
    sceneTime = CONFIG.intro.clock;
    stormTime = 0;
    ambient.reset();
    // The city's own clock is the setting's: told now, so a tower set to
    // fall is timed from it and not from where the clock was.
    cityView.update(sceneTime);
    showCard(null);
    showIntroChrome(true);
    if (hold === null) return;
    // Up to the moment, a thirtieth of a second at a time, drawing nothing,
    // and never quite to the end, which would close it.
    const until = Math.min(hold, CONFIG.intro.length - 1 / 60);
    while (opening && opening.t < until) step(Math.min(1 / 30, until - opening.t));
    if (!opening) return;
    opening.held = true;
    state.stopped = true;
}

/** The Skip button and the caption: up for the opening, and gone with it.
 *  The button takes the focus, so Enter and Space press it at once. */
function showIntroChrome(on) {
    const skip = el['skip-intro-btn'];
    if (skip) {
        skip.classList.toggle('visible', on);
        if (on && skip.focus) skip.focus();
    }
    if (!on) showCaptions([]);
}

/** The caption that is up (they never overlap), at its own fade, and each
 *  line handed to a screen reader once, as it first appears. */
function showCaptions(captions) {
    const shown = captions.find((caption) => caption.amount > 0) || null;
    if (el['intro-caption']) el['intro-caption'].classList.toggle('visible', Boolean(shown));
    const line = el['intro-caption-line'];
    if (!shown || !line) return;
    if (line.textContent !== shown.text) line.textContent = shown.text;
    line.style.opacity = String(shown.amount);
    const index = captions.indexOf(shown);
    if (opening && index > opening.told) {
        opening.told = index;
        if (el['intro-announce']) el['intro-announce'].textContent = shown.text;
    }
}

/**
 * One frame of the opening: its clock, its two towers coming down, the
 * tremor, and the camera where intro.js says. The setting moves on its own
 * clocks as it always does (`frameSetting`).
 */
function stepIntro(delta) {
    const I = CONFIG.intro;
    const before = opening.t;
    if (!opening.held) opening.t = Math.min(I.length, opening.t + delta);
    const now = opening.t;
    // Each of its towers comes down at its moment. One whose moment is
    // before the opening began is already that far into its fall.
    CONFIG.city.collapse.opening.at.forEach((when, i) => {
        const tower = cityView.opening[i];
        if (!tower || opening.dropped[i] || now < when) return;
        opening.dropped[i] = true;
        dropTower(tower, when - now);
    });
    if (tremorBetween(before, now, I)) tremor();
    const at = introAt(now, CONFIG);
    placeCamera(at, delta);
    showCaptions(at.captions);
    if (at.done && !opening.held) endIntro();
}

/** One of the opening's towers comes down, `delay` seconds from now (less
 *  than none: it began that long ago). */
function dropTower(tower, delay) {
    if (!cityView.fallFor(tower, delay)) return;
    throwFall(tower, CONFIG.city.collapse.opening.seconds, stormTime + delay);
}

/**
 * What a tower throws out as it comes down (motes.js fallOf, TASKS T9a):
 * floors blowing out where it breaks, dust bursting from the crushing
 * front with pieces raining down, and the cloud rolling out from its
 * foot, each laid out over its `seconds` from `from` on the motes' clock.
 */
function throwFall(tower, seconds, from) {
    const plan = fallPlan(tower, CONFIG.city.collapse, seconds);
    for (const group of fallOf(plan, seedOf(), CONFIG.motes.fall, shareNow())) motes.emit(group.list, from + group.after);
}

/** The seat shudders, and dust lifts far out where the first titan of
 *  every difficulty will climb out. */
function tremor() {
    const D = CONFIG.intro.dust;
    const lane = laneOf(D.kind, D.lane, CONFIG);
    const build = buildOf(D.kind, CONFIG.titans);
    const spot = { x: lane.from.x, z: lane.from.z };
    throwUp(breachOf(spot, build.height, D.moment, seedOf(), CONFIG.motes.breach, shareNow()));
    if (!isCalm()) kick(shake, CONFIG.intro.shake);
}

/**
 * The camera where the opening, or an ending, has it: its place, its aim,
 * its lens (a zoom on the game's own), and its planes. THE SKY GOES WITH
 * IT, since the dome is a sphere round the seat and a camera hundreds of
 * meters away would be outside it. The gun is below the frame while the
 * camera is away from the seat (`at.gun`, 1 up, 0 gone), drawn at the size
 * it always is through the sight, and the seat's shake is felt only while
 * the camera is in it.
 */
function placeCamera(at, delta) {
    const camera = stage.camera;
    camera.position.set(at.eye[0], at.eye[1], at.eye[2]);
    aimCamera(camera, at.yaw, at.pitch);
    // A loss's mount tips the view as it gives way (TASKS T9c).
    camera.rotation.z = at.roll || 0;
    stage.setZoom(at.zoom);
    camera.near = at.near;
    camera.far = at.far;
    camera.updateProjectionMatrix();
    if (at.away === 0) jolt(delta, at.zoom, { y: at.eye[1], roll: at.roll || 0 });
    stage.sky.position.copy(camera.position);
    gunView.group.visible = at.gun > 0;
    gunView.group.position.y = -(1 - at.gun) * CONFIG.intro.drop;
    gunView.group.scale.set(1 / at.zoom, 1 / at.zoom, 1);
}

// ---- The endings (finale.js, TASKS T9b) ----------------------------------------

/**
 * A WON RUN'S ENDING BEGINS, at the blow that fells the last titan: the shot
 * starts on the frame the visitor was watching (the gun's aim and zoom), the
 * trigger and the buttons go at once and the HUD fades, the mouse is handed
 * back so the Skip button can be pressed (and it takes the focus, so Enter
 * and Space press it), and the flares are made ready to go up. Each fallen
 * titan's crumble is held where it is: the last lies whole in its lane.
 */
function startEnding(kind) {
    const calm = isCalm();
    const F = CONFIG.finale[kind];
    // A loss's nearest titan charges the gun and stamps on it (none under
    // calm: that is a still).
    const plan = kind === 'lost' && !calm ? chargeFor() : null;
    ending = {
        kind,
        t: 0,
        calm,
        from: { yaw: aim.state.yaw, pitch: aim.state.pitch, zoom: aim.state.zoomNow },
        at: state.weather,
        held: false,
        over: false,
        // The titan that charges, and its plan (charge.js): the rules are
        // handed it with the ending's clock on every step.
        plan,
        // What it throws and is heard doing, each at its moment: a win's
        // star shells, a loss's mount giving way, the titan's roar as it
        // sets off, and the stamp.
        groups: kind === 'won' ? (calm ? [] : shellsOf(F.shells, seedOf(), moteAt, motes.share)) : lossGroups(F, plan),
        launched: 0,
        // How many of its shells' launches and bursts were handed to the
        // hearing so far.
        heard: 0,
        frozen: new Map()
    };
    for (const titan of sim.state.titans) if (titan.fall) ending.frozen.set(titan.id, crumbleOf(titan.fall, CONFIG.fall.lie));
    state.endIn = 0;
    for (const id of ['fire-btn', 'zoom-btn', 'pause-btn', 'sound-btn']) {
        if (el[id]) el[id].classList.remove('visible');
    }
    if (el['game-hud']) el['game-hud'].classList.add(calm ? 'ended' : 'ending');
    releaseMouse();
    showSkipEnding(true);
}

/** A loss's mount, heard giving way; the charging titan's roar as it sets
 *  off, from its head; and the stamp, heard as the dark comes down, at the
 *  eye, under it. */
function lossGroups(F, plan) {
    const groups = [{ after: F.tip.at, list: [], heard: { kind: 'mount', point: [EYE.x, EYE.y - 3, EYE.z] } }];
    if (plan) {
        const head = chestAt(plan, plan.gather, CONFIG);
        groups.push({ after: plan.gather, list: [], heard: { kind: 'charge', point: [head[0], head[1] + plan.build.neck + plan.build.head, head[2]] } });
        groups.push({ after: plan.dark, list: [], heard: { kind: 'stomp', point: [EYE.x, EYE.y, EYE.z] } });
    }
    return groups;
}

/**
 * THE TITAN THAT CHARGES THE GUN (TASKS T9c): the nearest one standing (not
 * climbing out of the ground), from where it was as the line fell, and its
 * plan (charge.js chargeOf) with its id. None when nothing is left
 * standing: the frame fades to dark.
 */
function chargeFor() {
    const near = sim.state.titans.filter((titan) => isLiving(titan) && titan.state !== 'rising').sort((a, b) => a.range - b.range)[0];
    if (!near) return null;
    const start = poseOf({ ...near, settle: undefined, charge: undefined }, CONFIG);
    return { id: near.id, ...chargeOf(near.build, start, CONFIG) };
}

/** The charge the ending has come to, for the rules (sim.js), or none. */
function chargeInput() {
    return ending && ending.plan && !ending.calm ? { id: ending.plan.id, plan: ending.plan, t: ending.t } : null;
}

/** Where an ending is now, by its kind (finale.js). */
function shotAt(shot) {
    return shot.kind === 'won'
        ? wonAt(shot.t, shot.from, shot.at, CONFIG, { calm: shot.calm })
        : lostAt(shot.t, shot.from, shot.plan, shot.at, CONFIG, { calm: shot.calm });
}

/** The moment an ending's card comes up. */
function cardOf(shot) {
    const F = CONFIG.finale[shot.kind];
    if (shot.calm) return F.calm.card;
    if (shot.kind === 'lost') return shot.plan ? shot.plan.card : F.calm.card;
    return F.card;
}

/** The ending's Skip button: up for the shot and focused, and gone with it. */
function showSkipEnding(on) {
    const skip = el['skip-ending-btn'];
    if (!skip) return;
    skip.classList.toggle('visible', on);
    if (on && skip.focus) skip.focus();
}

/**
 * One frame of the ending: its clock, the camera, the storm going out, the
 * flares that are due, and the card at its moment. Returns the world's
 * seconds for this frame: the ending's pace of these real ones (its slow
 * motion), and none while a screenshot holds it. Once the card is up the
 * camera stays on the last frame, and the world goes on at its own pace.
 */
function stepEnding(delta) {
    if (!ending.held && !ending.over) ending.t += delta;
    const at = shotAt(ending);
    placeCamera(at, delta);
    state.weather = at.weather;
    state.clearing = at.clearing;
    if (ending.kind === 'lost') finaleView.shadeTo(at.shade);
    // A win brings the other fight's titan down too (config `finale.won.city`),
    // or as the card comes up under calm, if that is sooner.
    if (ending.kind === 'won' && !ending.city && ending.t >= Math.min(CONFIG.finale.won.city, cardOf(ending))) {
        farFight.fell(sceneTime);
        ending.city = true;
    }
    // Each thrown as of its own moment, so one a skip passed over is as old
    // as it would have been.
    while (ending.launched < ending.groups.length && ending.groups[ending.launched].after <= ending.t) {
        const group = ending.groups[ending.launched];
        if (group.list.length) motes.emit(group.list, stormTime - (ending.t - group.after));
        if (group.heard) shellsHeard.push(group.heard);
        ending.launched += 1;
    }
    if (at.done && !ending.over && !ending.held) finishEnding();
    if (ending.held) return 0;
    return delta * at.pace;
}

/** The shot is over: the end card fades in over its last frame. */
function finishEnding() {
    ending.over = true;
    showSkipEnding(false);
    showEnd();
    if (el['end-card']) el['end-card'].classList.add('arriving');
}

/** Skip, or Escape: straight to the shot's last frame and the card. */
function skipEnding() {
    if (!ending || ending.over) return;
    pings.ping('skip-ending', { kind: ending.kind, seconds: ending.t });
    ending.held = false;
    ending.t = cardOf(ending);
    state.stopped = false;
    stepEnding(0);
}

/** Leave any ending behind: the camera back in the seat, the sky as the
 *  storm's arc has it, the HUD whole, for a new run or the briefing. */
function leaveEnding() {
    if (ending) seatTheCamera();
    if (finaleView) finaleView.reset();
    // The other fight goes on, once the titan it lost is gone.
    if (farFight) farFight.release();
    ending = null;
    state.clearing = 0;
    showSkipEnding(false);
    if (el['game-hud']) el['game-hud'].classList.remove('ending', 'ended');
}

/** The camera back in the seat, through the game's own lens, the sky round
 *  it and the gun in place: where every run is looked at from. */
function seatTheCamera() {
    const camera = stage.camera;
    camera.position.set(EYE.x, EYE.y, EYE.z);
    camera.near = CONFIG.lens.near;
    camera.far = CONFIG.lens.far;
    stage.setZoom(1);
    camera.updateProjectionMatrix();
    stage.sky.position.set(EYE.x, EYE.y, EYE.z);
    gunView.group.visible = true;
    gunView.group.position.y = 0;
}

/**
 * The opening is over: run to its end, skipped, or let go by a screenshot.
 * Its towers are down whichever, so the city at the first frame of play
 * is the same however it ended, and the briefing fades in over the seat.
 */
function endIntro({ skipped = false } = {}) {
    if (state.phase !== 'intro') return;
    if (skipped) pings.ping('skip-intro', { seconds: opening ? opening.t : 0 });
    opening = null;
    state.stopped = false;
    cityView.settle();
    seatTheCamera();
    showIntroChrome(false);
    state.phase = 'briefing';
    showCard('briefing');
    if (el['briefing-card']) el['briefing-card'].classList.add('arriving');
    state.skipped = skipped;
}

/** The opening not played at all: its towers down, and with `clock`, the
 *  setting's clock where the opening would have left it. */
function passIntro({ clock = true } = {}) {
    cityView.settle();
    if (clock) sceneTime = CONFIG.intro.clock + CONFIG.intro.length;
}

/**
 * A screenshot state: an air strike called at once, on the spot the nearest
 * titan will have walked to when it lands. With `hold` a number, the run is
 * played on that many seconds with nobody at the gun and then HELD, so the
 * moment can be looked round and captured. Never reached by a visitor.
 */
function demoStrike(hold) {
    if (state.phase !== 'playing') return;
    const spot = strikeSpot(sim.state.titans.filter(isLiving), CONFIG);
    aim.set(spot.yaw, spot.pitch);
    wanted.air = true;
    if (hold === null) return;
    // The first frame makes the call. The rest are the seconds after it.
    const frames = 1 + Math.round(hold * HZ);
    for (let i = 0; i < frames && state.phase === 'playing'; i++) frameGame(1 / HZ, aim.state);
    state.stopped = true;
}

/**
 * A screenshot state: a pickup weapon in hand, as if its icon had just been
 * taken. With `shot` a number, the gun is put on the nearest titan's head
 * and fired for that many seconds, and then the run is HELD, so a shot that
 * is gone in half a second can be looked at. Never reached by a visitor.
 */
function demoWeapon(weapon, shot) {
    if (state.phase !== 'playing') return;
    // Up and ready at once: the dip of a change, and the wait before a
    // weapon just taken may fire, are not what is being looked at.
    giveWeapon(sim.state.gun, weapon, CONFIG, [], { now: true });
    gunPose = gunView.apply({ reload: null, weapon }, CONFIG.weaponView.gun.swap.seconds);
    if (shot === null) return;
    const target = sim.state.titans.filter(isLiving).sort((a, b) => a.range - b.range)[0];
    if (target) {
        const placed = sim.placed(target);
        const at = lookAtHead(target.build, placed.pose, placed.place, CONFIG.seat.eyeHeight);
        aim.set(at.yaw, at.pitch);
    }
    const frames = 1 + Math.round(shot * HZ);
    for (let i = 0; i < frames && state.phase === 'playing'; i++) {
        frameGame(1 / HZ, { yaw: aim.state.yaw, pitch: aim.state.pitch, fire: true });
    }
    state.stopped = true;
}

/**
 * A SCREENSHOT STATE: an ending, played from the blow that decides the run
 * (`?ending=won`). The run is one titan, the last of the difficulty's list
 * (the apex), released at once and played on, nobody at the gun, until it
 * stands `qa.ending.range` meters out; the gun is put on its head and it is
 * felled there by a blow of the rules' own (sim.js `fell`), and the next
 * frame decides the run and begins the shot. With `hold`, the shot is
 * played on to that many seconds and HELD. Never reached by a visitor.
 */
function stageEnding({ kind, hold, felled = null, range = null }) {
    if (kind === 'lost') {
        stageLoss(felled, range);
        holdEnding(hold);
        return;
    }
    const list = CONFIG.waves[state.difficulty];
    const last = { ...list[list.length - 1], lane: 3, gap: 0 };
    startRun(state.difficulty, { rules: { ...CONFIG, waves: { ...CONFIG.waves, [state.difficulty]: [last] } } });
    const titan = () => sim.state.titans[0];
    for (let i = 0; i < 180 * HZ && sim.state.phase === 'running'; i++) {
        sim.step({});
        if (titan() && titan().state !== 'rising' && titan().range <= CONFIG.qa.ending.range) break;
    }
    sim.drain();
    if (!titan()) return;
    const placed = sim.placed(titan());
    const at = lookAtHead(titan().build, placed.pose, placed.place, CONFIG.seat.eyeHeight);
    aim.set(at.yaw, at.pitch);
    if (kind === 'won') sim.fell(titan().id, CONFIG.qa.ending.blow);
    holdEnding(hold);
}

/**
 * A screenshot state for a loss (`?ending=lost`, TASKS T9c): the difficulty's
 * own run, played with nobody at the gun, `felled` titans felled as each
 * walks out (`qa.ending.felled` unless the address says), and kept standing
 * until the first of the rest reaches the line, or with `range`, until one
 * walking in is that many meters out. Then that titan's blow takes the last
 * of the line (sim.js ruin), with the gun on its head, and the next frame
 * decides it. Never reached by a visitor.
 */
function stageLoss(felled, range = null) {
    const list = CONFIG.waves[state.difficulty];
    const want = Math.min(felled === null ? CONFIG.qa.ending.felled : felled, list.length - 1);
    startRun(state.difficulty);
    const ready = range === null
        ? (titan) => isLiving(titan) && titan.state !== 'rising' && titan.state !== 'walking'
        : (titan) => isLiving(titan) && titan.state === 'walking' && titan.range <= range;
    for (let i = 0; i < 600 * HZ && sim.state.phase === 'running'; i++) {
        sim.step({});
        for (const titan of sim.state.titans) {
            if (sim.state.felled < want && isLiving(titan) && titan.state === 'walking') sim.fell(titan.id, CONFIG.qa.ending.blow);
        }
        if (sim.state.felled >= want && sim.state.titans.some(ready)) break;
        sim.state.health = sim.state.maxHealth;
    }
    sim.drain();
    const last = sim.state.titans.find(ready);
    if (!last || sim.state.phase !== 'running') return;
    const placed = sim.placed(last);
    const at = lookAtHead(last.build, placed.pose, placed.place, CONFIG.seat.eyeHeight);
    aim.set(at.yaw, at.pitch);
    sim.ruin(last.id);
}

/** With `hold` a number, the deciding frame and then the shot up to that
 *  moment, drawing nothing, and HELD there. */
function holdEnding(hold) {
    if (hold === null || hold === undefined) return;
    step(1 / 60);
    while (ending && ending.t < hold && !ending.over) step(Math.min(1 / 30, hold - ending.t));
    if (!ending || ending.over) return;
    ending.held = true;
    state.stopped = true;
}

/** Numbers for a screenshot of the end card. Never shown to a visitor. */
function sampleResult(which) {
    const won = which === 'won';
    const total = CONFIG.waves[state.difficulty].length;
    return {
        result: which, difficulty: state.difficulty, time: won ? 263 : 148, felled: won ? total : total - 2,
        total, fired: 1840, hits: 1612, weak: 742, used: { ammo: 6, repair: 2, air: 1 },
        best: won ? 263 : null, isBest: won
    };
}

function updateLoadingStatus(message, progress) {
    const statusEl = document.getElementById('load-status');
    const progressEl = document.getElementById('load-progress');
    if (statusEl) statusEl.textContent = message;
    if (progressEl) progressEl.style.width = `${progress}%`;
}

function applySiteLinks() {
    for (const id of ['explore-link', 'pause-home-link', 'end-home-link']) {
        if (el[id]) el[id].href = CONFIG.site.home.path;
    }
    if (el['make-avatar-link']) el['make-avatar-link'].href = CONFIG.site.avatar.path;
}

// ---- The cards ----------------------------------------------------------------

function setText(id, words) {
    if (el[id]) el[id].textContent = words;
}

/** A card's note, `card` being 'briefing', 'pause' or 'end': shown, and said. */
function setNote(card, words) {
    setText(`${card}-note`, words);
    setText(`${card}-said`, words);
}

/** The gun is live when nothing is being read: no card, and a run on. */
function gunIsLive() {
    if (state.mode !== 'game') return true;
    return state.phase === 'playing' && state.card === null;
}

/** The HUD, the trigger and the pause button: up while the gun is live. */
function setChromeVisible(on) {
    const run = state.mode === 'game';
    hud.show(on, on && run);
    if (el['fire-btn']) el['fire-btn'].classList.toggle('visible', on);
    if (el['zoom-btn']) el['zoom-btn'].classList.toggle('visible', on);
    if (el['pause-btn']) el['pause-btn'].classList.toggle('visible', on && run);
    if (el['sound-btn']) el['sound-btn'].classList.toggle('visible', on && run);
}

/** Put one card up (or none), and focus its primary action, or `focus` (an
 *  id) when a card is come back to from another. */
function showCard(name, { focus = null } = {}) {
    state.card = name;
    // The briefing fades in only as the opening hands over to it, and the
    // end card only as an ending does.
    if (el['briefing-card']) el['briefing-card'].classList.remove('arriving');
    if (el['end-card']) el['end-card'].classList.remove('arriving');
    for (const card of CARDS) {
        if (el[`${card}-card`]) el[`${card}-card`].classList.toggle('hidden', card !== name);
    }
    setChromeVisible(name === null && sim !== null);
    if (name) {
        // The cursor is not held captive behind a card.
        releaseMouse();
        const first = el[focus || FIRST[name]] || el[FIRST[name]];
        if (first && first.focus) first.focus();
    } else if (document.activeElement && document.activeElement.blur) {
        // Space is the trigger. It must not press whatever was focused last.
        document.activeElement.blur();
    }
    // Every pause, resume, start and end passes through here.
    syncSound();
}

function releaseMouse() {
    hadLock = false;
    clearPending();
    if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
}

/** The briefing's three lines, its chosen difficulty and the best times. */
function fillBriefing() {
    howToPlay(state.mobile).forEach((line, i) => setText(`how-${i + 1}`, line));
    const bests = store.bests();
    for (const level of LEVELS) {
        if (el[`level-${level}`]) el[`level-${level}`].checked = level === state.difficulty;
        setText(`best-${level}`, bests[level] === null ? '' : `Your best: ${clockText(bests[level])}`);
    }
}

/** The difficulty the briefing's radios say. */
function chosenLevel() {
    return LEVELS.find((level) => el[`level-${level}`] && el[`level-${level}`].checked) || state.difficulty;
}

/** The volume as the settings card says it. */
const volumeText = (volume) => `${Math.round(volume * 100)}%`;

/** The volume slider says its value as the card shows it ("55%"), not as
 *  the fraction it holds ("0.55"). */
function sayVolume() {
    if (el['sound-volume'] && el['sound-volume'].setAttribute) el['sound-volume'].setAttribute('aria-valuetext', volumeText(settings.volume));
}

function fillSettings() {
    if (el['look-speed']) el['look-speed'].value = String(settings.lookSpeed);
    setText('look-speed-value', settings.lookSpeed.toFixed(1));
    if (el['sound-volume']) el['sound-volume'].value = String(settings.volume);
    setText('sound-volume-value', volumeText(settings.volume));
    sayVolume();
    if (el['invert-look']) el['invert-look'].checked = settings.invert;
    if (el['calm-effects']) el['calm-effects'].checked = settings.calm;
    if (el['show-prompts']) el['show-prompts'].checked = settings.prompts;
}

/** Read the settings card, keep what it says, and act on it. */
function readSettings() {
    store.setSettings({
        lookSpeed: Number(el['look-speed'] ? el['look-speed'].value : settings.lookSpeed),
        invert: Boolean(el['invert-look'] && el['invert-look'].checked),
        calm: Boolean(el['calm-effects'] && el['calm-effects'].checked),
        prompts: Boolean(el['show-prompts'] && el['show-prompts'].checked),
        volume: Number(el['sound-volume'] ? el['sound-volume'].value : settings.volume)
    });
    // What was kept is what is used: the store holds a look speed and a
    // volume to their limits.
    settings = store.settings();
    setText('look-speed-value', settings.lookSpeed.toFixed(1));
    setText('sound-volume-value', volumeText(settings.volume));
    sayVolume();
    applySettings();
}

function applySettings() {
    aim.configure({ speed: settings.lookSpeed, invert: settings.invert });
    if (audio) audio.setVolume(settings.volume);
    if (!settings.prompts && hud) hud.prompt(null);
}

// The device's own wish for less motion, asked for once and then read.
let reducedMotion = null;

/** Which helicopters this page draws (lineview.js), so the rules can strike
 *  only those: a phone's two, every one, or none with the background off. */
function helisDrawn() {
    if (qa.ambient === 'off') return 'none';
    return state.mobile ? 'phone' : 'all';
}

/**
 * Whether effects are to be calm: the visitor's setting, or the device's.
 * WHAT IT CALMS: the seat does not shake, the light that comes up out of a
 * breach is not shown, every splash and cloud of dust is thinned, a muzzle
 * does not flash, and the background as a whole is a fraction of itself.
 */
function isCalm() {
    if (reducedMotion === null && typeof window !== 'undefined' && window.matchMedia) {
        reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    }
    return Boolean(settings && settings.calm) || Boolean(reducedMotion && reducedMotion.matches);
}

function openSettings(from) {
    settingsFrom = from;
    fillSettings();
    showCard('settings');
}

// ---- The sound ------------------------------------------------------------------

/** Whether `target` is on one of the cards (`.td-dialog`). */
export function onCard(target) {
    for (let node = target; node; node = node.parentElement) {
        if (node.classList && node.classList.contains && node.classList.contains('td-dialog')) return true;
    }
    return false;
}

/**
 * Whether a key pressed here belongs to a box being typed into, and not to
 * the page. A tick box, a radio or a slider takes no letters, so M still
 * reaches the page from those: every card here is buttons and boxes.
 */
export function typesText(target) {
    if (!target) return false;
    if (target.isContentEditable) return true;
    const tag = target.tagName ? String(target.tagName).toUpperCase() : '';
    if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (tag !== 'INPUT') return false;
    const type = String(target.type || 'text').toLowerCase();
    return !['checkbox', 'radio', 'range', 'button', 'submit', 'reset', 'color', 'file'].includes(type);
}

/** Every control that shows the sound agrees with it: the two boxes and
 *  the speaker button. */
function reflectSound() {
    const on = Boolean(audio && audio.isOn());
    for (const id of ['sound-briefing', 'sound-pause']) {
        if (el[id]) el[id].checked = on;
    }
    const button = el['sound-btn'];
    if (button) {
        button.setAttribute('aria-pressed', on ? 'true' : 'false');
        button.setAttribute('title', on ? 'Sound on (M)' : 'Sound off (M)');
    }
}

/**
 * The visitor turned the sound on or off, from a box, the speaker button or
 * M. Each is a gesture, which is what lets a browser start the sound.
 * During a run a line on the HUD says so too, beside the button's own
 * change, so a muted visitor sees it as plainly as one who can hear.
 */
function chooseSound(on) {
    syncSound();
    audio.setOn(on);
    pings.ping('sound', { kind: on ? 'on' : 'off' });
    reflectSound();
    if (state.mode === 'game' && gunIsLive()) hud.notice(on ? 'Sound on.' : 'Sound off.', clock);
}

/** The game's own two silences: held while a run is paused or while the
 *  tab is hidden, and over once the end card is up (PRD 17.6). A run left
 *  for the briefing is no longer paused (the game state part's `resetRun`
 *  puts the phase back to the briefing), and the briefing has the bed. */
function syncSound() {
    if (!audio) return;
    audio.silence({ held: state.phase === 'paused' || state.hidden, over: state.card === 'end' });
}

/** Where the sound is heard from: the eye, turned with the gun. */
function listener() {
    return { x: EYE.x, y: EYE.y, z: EYE.z, yaw: aim ? aim.state.yaw : 0 };
}

/** A titan's height in meters, for its footfall, or nothing if it is gone. */
function heightOf(id) {
    const titan = sim ? sim.state.titans.find((one) => one.id === id) : null;
    return titan ? titan.build.height : 0;
}

/** Where a titan stands now, for its voice: `{ x, z, height, rise }`, or
 *  null if it is gone. */
function whereOf(id) {
    const titan = sim ? sim.state.titans.find((one) => one.id === id) : null;
    if (!titan) return null;
    const place = sim.placed(titan).place;
    return { x: place.x, z: place.z, height: titan.build.height, rise: titan.rise };
}

/** A boulder in the air, for the sound that follows it in. */
function rockOf(id) {
    return sim ? sim.state.rocks.find((one) => one.id === id) || null : null;
}

/**
 * The air strike just called, as its sound needs it: when it lands, where
 * each aircraft is at any moment, and each blast's moment and place. All
 * from airstrike.js's own pure timeline, so what is heard is what is drawn.
 */
function strikePlan() {
    const strike = sim ? sim.state.radio.strike : null;
    if (!strike) return null;
    const look = CONFIG.airstrike;
    const count = look.aircraft.count;
    const aircraft = [];
    for (let i = 0; i < count; i++) {
        aircraft.push((t) => {
            const one = aircraftAt(strike, t, CONFIG).find((plane) => plane.index === i);
            return one ? one.pos : null;
        });
    }
    return {
        lands: strike.lands / HZ,
        aircraft,
        blasts: blastsOf(strike, CONFIG).map((blast) => ({ at: blast.at, point: [blast.x, look.blasts.height, blast.z] }))
    };
}

// ---- The mouse ----------------------------------------------------------------

function clearPending() {
    pending = null;
    if (lockTimer !== null) {
        clearTimeout(lockTimer);
        lockTimer = null;
    }
}

/**
 * Do `go` once the mouse question is settled. On a touch screen, or where
 * the browser cannot hand the mouse over at all, that is at once.
 */
function withMouse(go, card) {
    setNote(card, '');
    if (state.mobile || !aim.canLock() || aim.state.locked) {
        go();
        return;
    }
    clearPending();
    pending = { go, card };
    lockTimer = setTimeout(lockRefused, CONFIG.wait.lock * 1000);
    aim.lock();
}

/** Escape is how a browser hands the mouse back, so a lock that was held and
 *  is now gone is a pause. */
function onLockChange(locked) {
    if (locked) {
        hadLock = true;
        refusedOnce = false;
        if (pending) {
            const { go } = pending;
            clearPending();
            go();
        }
        return;
    }
    if (hadLock) {
        hadLock = false;
        pause('mouse');
    }
}

/** The browser did not hand the mouse over. Once: say so, and wait to be
 *  asked again. Twice: go ahead, and the keys aim. */
function lockRefused() {
    if (!pending) return;
    const { go, card } = pending;
    clearPending();
    if (refusedOnce) {
        refusedOnce = false;
        go();
        return;
    }
    refusedOnce = true;
    setNote(card, 'Your browser kept the mouse just now, which it does for a moment after Escape. Please press the button again. If it happens twice, the run goes ahead and the arrow keys will aim.');
}

// ---- A run ----------------------------------------------------------------------

/** Begin a run on `difficulty`. `skip` seconds of it are played out first
 *  with nobody at the gun (a screenshot state). */
function startRun(difficulty, { skip = 0, rules = CONFIG, by = null } = {}) {
    state.difficulty = LEVELS.includes(difficulty) ? difficulty : 'easy';
    store.setDifficulty(state.difficulty);
    // The usage log hears of a run the visitor began, by the press that
    // began it, and later of how it ended. A screenshot address's runs are
    // nobody's.
    state.counted = Boolean(BEGUN[by]);
    if (state.counted) pings.ping(BEGUN[by], { kind: state.difficulty });
    // Out of any ending, and back in the seat.
    leaveEnding();
    sim = createSim(rules, state.difficulty, { helis: helisDrawn() });
    teach = createTeach();
    result = null;
    accumulator = 0;
    state.endIn = 0;
    was.clear();
    now.clear();
    assigned.clear();
    entrance = null;
    puffed.clear();
    for (const view of views) view.group.visible = false;
    bursts.clear();
    strikeView.clear();
    weaponView.clear();
    hazardView.clear();
    toldAlight = false;
    friendView.clear();
    for (const kind of Object.keys(toldFriendly)) delete toldFriendly[kind];
    resetGovernor(flashes);
    // Up on the gun at once: on Chaos, the rockets.
    gunPose = gunView.reset(sim.state.gun.weapon);
    viewTime = 0;
    // The storm starts again with the run, unless the address is holding it.
    state.weather = qa.weather !== null ? qa.weather : 0;
    // (`weatherTime` needs no putting back: it is set to the run's clock on
    // every frame of play, and time gone backward moves no weather.)
    stormTime = 0;
    strikeLands = null;
    storm.reset();
    ambient.reset();
    line.reset();
    armor.reset();
    navy.reset();
    motes.clear();
    breaches.clear();
    cityView.reset();
    rubbleView.clear();
    heldRocks = [];
    thrown = 0;
    shake.trauma = 0;
    lowest = CONFIG.emplacement.health;
    losses = 0;
    firedAt = -Infinity;
    firingSince = null;
    fellAt = -Infinity;
    // Nothing the last run scheduled is heard in this one.
    resetHearing(hearing);
    audio.cut();
    toppled = [];
    // Everything a foot flattened or a blast took is standing again (the
    // next run's rules start with all of it up).
    world.reset();
    soldiers.reset();
    fell = false;
    footfalls = [];
    state.stopped = false;
    taps = [];
    wanted.ammo = wanted.repair = wanted.air = false;
    aim.reset();
    aim.set(qa.yaw !== null ? qa.yaw : 0, 0);
    // Every run begins on the whole view, unless an address is holding a zoom.
    aim.zoomTo(qa.zoom !== null ? qa.zoom : CONFIG.lens.zoom.min);
    hud.reset({ difficulty: state.difficulty, calls: sim.state.radio.calls });

    for (let i = 0; i < skip * HZ && sim.state.phase === 'running'; i++) sim.step({});
    const skipped = skip ? sim.drain().filter((event) => event.type === 'result') : [];

    resetRun();
    transition('playing');
    showCard(null);
    for (const event of skipped) onResult(event);
}

/** Stop everything, and say where things stand. `how` is the visitor's
 *  own reason ('button', 'key', or 'mouse' for a mouse let go with
 *  Escape), told to the usage log; a hidden tab has none. */
function pause(how = null) {
    if (state.mode !== 'game' || state.phase !== 'playing') return;
    transition('paused');
    if (how) pings.ping('pause', { kind: how });
    aim.reset();
    const left = sim.state.total - sim.state.felled;
    setText('pause-summary', `${levelName(state.difficulty)}. ${left} ${left === 1 ? 'titan' : 'titans'} left, and ${clockText(sim.state.time)} on the clock.`);
    setNote('pause', '');
    showCard('pause');
}

function resume() {
    if (state.phase !== 'paused') return;
    withMouse(() => {
        transition('playing');
        showCard(null);
        last = performance.now();
        pings.ping('resume');
    }, 'pause');
}

/** Leave the run for the briefing, to choose again, from the card `from`. */
function toBriefing(from = null) {
    if (from) pings.ping('change-level', { kind: from });
    state.counted = false;
    leaveEnding();
    sim = null;
    result = null;
    audio.cut();
    for (const view of views) view.group.visible = false;
    assigned.clear();
    strikeView.clear();
    weaponView.clear();
    hazardView.clear();
    friendView.clear();
    gunPose = gunView.reset();
    resetRun();
    fillBriefing();
    setNote('briefing', '');
    showCard('briefing');
}

/** The run is decided. The card waits a moment, for the last fall. */
function onResult(event) {
    if (result) return;
    const best = event.result === 'won' ? store.recordBest(state.difficulty, event.time) : null;
    result = {
        ...event,
        difficulty: state.difficulty,
        used: { ...sim.state.radio.used },
        best: best ? best.best : store.bests()[state.difficulty],
        isBest: Boolean(best && best.isNew),
        // The gun's health left, as a share, for the usage log.
        left: sim.state.maxHealth > 0 ? sim.state.health / sim.state.maxHealth : 0
    };
    if (state.counted) pings.ended(result);
    state.counted = false;
    transition(event.result);
    aim.reset();
    hud.prompt(null);
    // EACH HAS ITS SHOT (TASKS T9b, T9c), and the card comes up over its
    // last frame. A screenshot of the card alone waits a moment for it.
    if (state.mode === 'game') startEnding(event.result);
    else state.endIn = CONFIG.wait.end;
}

function showEnd() {
    state.endIn = 0;
    const { accuracy, weak } = accuracyOf(result);
    setText('end-title', result.result === 'won' ? 'The line held' : 'The line fell');
    setText('end-summary', endSummary(result));
    setText('end-time', clockText(result.time));
    setText('end-felled', `${result.felled} of ${result.total}`);
    setText('end-accuracy', `${accuracy}%`);
    setText('end-weak', `${weak}%`);
    setText('end-calls', callsLine(result.used));
    setText('end-best-label', `Best time on ${levelName(result.difficulty)}`);
    setText('end-best', result.best === null ? 'None yet' : clockText(result.best));
    setNote('end', '');
    showCard('end');
}

// ---- Wiring ------------------------------------------------------------------

function setupEventListeners(signal) {
    const on = (id, type, fn) => {
        if (el[id]) el[id].addEventListener(type, fn, { signal });
    };
    window.addEventListener('resize', () => stage.resize(), { signal });

    // Make each card's aria-modal true, and bring a reopened card back to
    // its top.
    installCardFocusTrap({ signal });
    installCardScrollReset({ signal });

    // Keep the view from being pinch-zoomed by iOS Safari, which ignores
    // user-scalable=no (Safari-only gesture events). NOT ON A CARD (the
    // accessibility sweep, 2026-11-29): its words are for reading, and a
    // visitor who needs them larger pinches them larger (WCAG 1.4.4). The
    // game's own pinch, the sight's zoom, is on the view (aim.js).
    ['gesturestart', 'gesturechange', 'gestureend'].forEach((type) =>
        document.addEventListener(type, (e) => {
            if (!onCard(e.target)) e.preventDefault();
        }, { passive: false, signal }));

    // A press that begins or resumes a run is also the moment a browser
    // will let the sound start or wake (audio.js `wake`), so each of them
    // wakes it first.
    on('start-btn', 'click', () => {
        const level = chosenLevel();
        audio.wake();
        withMouse(() => startRun(level, { by: 'briefing' }), 'briefing');
    });
    on('briefing-settings-btn', 'click', () => openSettings('briefing'));
    on('skip-intro-btn', 'click', () => endIntro({ skipped: true }));
    on('skip-ending-btn', 'click', () => skipEnding());
    on('pause-btn', 'click', () => pause('button'));
    on('resume-btn', 'click', () => {
        audio.wake();
        resume();
    });
    on('restart-btn', 'click', () => {
        audio.wake();
        withMouse(() => startRun(state.difficulty, { by: 'restart' }), 'pause');
    });
    on('pause-level-btn', 'click', () => toBriefing('pause'));
    on('pause-settings-btn', 'click', () => openSettings('pause'));
    on('settings-done-btn', 'click', () => {
        readSettings();
        // Back to the card it came from, and to the button that opened it.
        const back = settingsFrom === 'pause' ? 'pause' : 'briefing';
        showCard(back, { focus: `${back}-settings-btn` });
    });
    for (const id of ['look-speed', 'invert-look', 'calm-effects', 'show-prompts', 'sound-volume']) {
        on(id, 'input', () => readSettings());
        on(id, 'change', () => readSettings());
    }
    on('again-btn', 'click', () => {
        audio.wake();
        withMouse(() => startRun(state.difficulty, { by: 'again' }), 'end');
    });
    // The sound, from its four places: a box on the briefing card and one
    // on the pause card, the speaker button on the HUD, and M.
    for (const id of ['sound-briefing', 'sound-pause']) {
        on(id, 'change', () => chooseSound(Boolean(el[id].checked)));
    }
    on('sound-btn', 'click', () => chooseSound(!audio.isOn()));
    document.addEventListener('keydown', (event) => {
        if (event.defaultPrevented || event.repeat || event.code !== 'KeyM') return;
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        if (typesText(event.target)) return;
        chooseSound(!audio.isOn());
    }, { signal });
    on('end-level-btn', 'click', () => toBriefing('end'));
    on('forget-best-btn', 'click', () => {
        store.forgetBests();
        setText('end-best', 'None yet');
        setNote('end', 'Your best times are forgotten.');
        pings.ping('forget-bests');
    });
    // THE RESULT, HANDED ON (TASKS T12): the device's share sheet, else a
    // copied link, else an email, all the shared part's. The words are
    // asked for at the press, so they are this run's.
    installShare(el['end-share'], () => ({ title: 'Ember Titans', text: shareText(result) }), {
        status: el['end-share-status'],
        onShare: (how) => pings.ping('share', { kind: how, outcome: result ? result.result : '' }),
        signal
    });
    // Leaving for the rest of the site, from each card, from the end card's
    // recommendation, and for the avatar page. sendBeacon, because a page on
    // its way out cancels an image ping.
    for (const [id, kind] of [['explore-link', 'briefing'], ['pause-home-link', 'pause'], ['end-home-link', 'end']]) {
        on(id, 'click', () => pings.pingFinal('explore-site', { kind }));
    }
    // The recommendation is built at boot (fillEndPromo), not found by id.
    const next = el['end-promo'] && el['end-promo'].children ? el['end-promo'].children[0] : null;
    if (next) next.addEventListener('click', () => pings.pingFinal('explore-site', { kind: 'next' }), { signal });
    on('make-avatar-link', 'click', () => pings.pingFinal('make-avatar'));

    document.addEventListener('keydown', (event) => {
        if (event.defaultPrevented || event.repeat) return;
        if (event.code !== 'Escape' && event.code !== 'KeyP') return;
        // Escape skips the opening, as its button does. P does not.
        if (state.phase === 'intro') {
            if (event.code === 'Escape') endIntro({ skipped: true });
            return;
        }
        // And an ending's shot, to the card.
        if (ending && !ending.over) {
            if (event.code === 'Escape') skipEnding();
            return;
        }
        const tag = event.target && event.target.tagName ? String(event.target.tagName).toUpperCase() : '';
        if (event.code === 'KeyP' && (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT')) return;
        if (state.phase === 'playing' && state.card === null) pause('key');
        else if (event.code === 'Escape' && state.card === 'pause') resume();
        else if (event.code === 'Escape' && state.card === 'settings') el['settings-done-btn'].click();
    }, { signal });

    // A hidden tab, and a page put away in the back and forward cache, both
    // come back paused and never to a gun that is already live.
    // And a hidden tab is silent whatever card is up, the briefing's bed
    // included.
    // THE VISIT ENDS when the page is hidden, the one signal a phone
    // reliably sends, or on pagehide as the backup (`end` runs once).
    document.addEventListener('visibilitychange', () => {
        state.hidden = document.visibilityState === 'hidden';
        if (state.hidden) {
            pause();
            pings.end();
        }
        syncSound();
    }, { signal });
    window.addEventListener('pagehide', () => {
        state.hidden = true;
        pause();
        syncSound();
        pings.end();
    }, { signal });
    // A page brought back from that cache runs nothing by itself. Another
    // tab may have set a best time or a setting since.
    window.addEventListener('pageshow', (event) => {
        if (!event || !event.persisted) return;
        state.hidden = document.visibilityState === 'hidden';
        pause();
        syncSound();
        settings = store.settings();
        applySettings();
        if (state.card === 'briefing') fillBriefing();
    }, { signal });
}

// ---- The frame --------------------------------------------------------------

function animate() {
    const stamp = performance.now();
    // A frame longer than a tenth of a second is a tab coming back, not time
    // the run should be made to catch up on.
    const delta = Math.min(Math.max((stamp - last) / 1000, 0), 0.1);
    last = stamp;
    frame(delta);
}

/**
 * A tracer from the muzzle to where its round will land: `sight` is the
 * unit direction the round was fired along from the eye, and `distance` how
 * far along it the round lands.
 */
function fireTracer(sight, distance, yaw, pitch) {
    const muzzle = muzzleNow(yaw, pitch);
    const dx = EYE.x + sight[0] * distance - muzzle.x;
    const dy = EYE.y + sight[1] * distance - muzzle.y;
    const dz = EYE.z + sight[2] * distance - muzzle.z;
    const length = Math.hypot(dx, dy, dz) || 1;
    tracers.fire(muzzle, { x: dx / length, y: dy / length, z: dz / length }, length);
    state.rounds += 1;
}

/**
 * A ROCKET BURST ON A TITAN (Steve's QA, 2026-11-25: "It would be cool to
 * see some flashier damage when a rocket strikes a titan"). Over and above
 * the blast every rocket makes: the armor plate nearest it knocked off
 * (titanview.js `knock`; the wound it used to burn in, a block that stayed,
 * is gone: Steve's QA, 2026-11-27), slabs of its stone blown back off that face with embers
 * and dust (motes.js chunksOf), fire and smoke climbing off it
 * (weaponview.js `struck`), and a knock at the seat from one near the line.
 * The titan rocking with it is the rules' (titans.js `reel`). None of it is
 * a flash: the blast is still the one bright thing, and the governor's.
 */
function struck(event) {
    const titan = sim.state.titans.find((one) => one.id === event.id);
    const view = assigned.get(event.id);
    // A rocket knocks off the armor nearest it (titanview.js `knock`), which
    // the next frame sheds in pieces.
    if (view) view.knock(event.point);
    const far = Math.hypot(event.point[0], event.point[2]) || 1;
    // Back toward the gun, along the ground: the face a rocket struck is
    // the one facing it.
    const out = [-event.point[0] / far, 0, -event.point[2] / far];
    throwUp(chunksOf(event.point, out, titan ? titan.build.height / 100 : 1, seedOf(), CONFIG.motes.chunks, shareNow()));
    weaponView.struck(event.point);
    if (!isCalm()) kick(shake, joltAt(far, CONFIG.shake.rocket));
}

/**
 * ONE BLAST OF AN AIR STRIKE goes off (airstrike.js calls this as it draws
 * each, at `point`): wreckage and a ring of dust out along the ground, and
 * the seat jolted by how near (Steve's QA, 2026-11-25: the strike's
 * explosions "a little bigger and more noticeable").
 */
function strikeBlast(point) {
    throwUp(blastOf([point[0], 0, point[2]], seedOf(), CONFIG.motes.strike, shareNow()));
    if (!isCalm()) kick(shake, joltAt(Math.hypot(point[0], point[2]), CONFIG.shake.strike, CONFIG.airstrike.blasts.jolt));
}

/** Hand what the rules did to whoever draws it or says it. */
function handle(events, healthBefore) {
    for (const event of events) {
        switch (event.type) {
            case 'fired':
                // A rocket is a thing in the air, drawn as one
                // (weaponview.js). A round is a tracer.
                if (event.weapon !== 'rockets') fireTracer(event.dir, event.distance, sim.state.aim.yaw, sim.state.aim.pitch);
                // The gun kicks, and the machine gun throws out a casing.
                if (event.weapon === 'mg') gunView.shot(sim.state.time);
                firedAt = sim.state.time;
                if (firingSince === null) firingSince = sim.state.time;
                break;
            case 'hit':
                bursts.burst(event.point, event.spent ? 'spent' : (event.weak ? 'weak' : 'spark'));
                if (!event.spent) hud.mark(event.weak ? 'weak' : 'hit', clock);
                if (event.weapon === 'rockets' && event.id !== undefined && !event.spent && event.damage > 0) struck(event);
                break;
            case 'ground':
                // Over the bay a round comes down in the water (friends.js
                // groundOrSea), and throws up spray, not dust.
                bursts.burst(event.point, event.water ? 'spray' : 'puff');
                break;
            case 'friendly':
                // FRIENDLY FIRE (Steve, 2026-11-27): a round strikes metal,
                // its mark is laid where it struck, and the radio says so.
                if (event.weapon !== 'rockets') bursts.burst(event.point, 'spark');
                friendView.struck(event, { time: sim.state.time, share: shareNow(), seed: seedOf() });
                if (!(sim.state.time - (toldFriendly[event.kind] ?? -Infinity) < CONFIG.friendly.tell)) {
                    toldFriendly[event.kind] = sim.state.time;
                    hud.notice(friendlyText(event.kind), clock);
                }
                break;
            case 'burst':
                // A rocket's blast.
                weaponView.blast(event.point, askFlash(flashes, sim.state.time, 'visitor', CONFIG.comfort));
                break;
            case 'released':
                if (!entrance && event.kind === 'apex' && state.phase === 'playing') beginEntrance(event);
                break;
            case 'breach':
                breakGround(event);
                break;
            case 'footfall':
                footfalls.push({ x: event.x, z: event.z });
                // Dust where a foot comes down, once the titan can be seen at all.
                if (event.range < CONFIG.fog.far) bursts.burst([event.x, 3, event.z], 'footfall');
                // And driven out along the ground from under it, with the
                // earth it kicks up (motes.js): less of it far off.
                throwUp(footfallOf({ x: event.x, z: event.z }, footLength(event.id), seedOf(), CONFIG.motes.footfall,
                    shareNow() * (event.range > CONFIG.motes.footfall.far ? CONFIG.motes.footfall.farShare : 1)));
                // And it is felt at the seat, by how long the foot and how near.
                kick(shake, footJolt(event.range, footLength(event.id), CONFIG.shake));
                break;
            case 'flattened':
                // Whatever a foot came down on (the rules decide it, sim.js),
                // flattened in its own dust.
                world.flatten(event);
                if (event.kind !== 'light') bursts.burst([event.x, 6, event.z], 'collapse');
                break;
            case 'hazard-hit':
                bursts.burst(event.point, 'spark');
                hud.mark('hit', clock);
                if (event.lit) {
                    const hazard = hazardOf(event.id);
                    if (hazard) hazardView.lit(hazard, sim.state.time);
                    // Said once a run: the first thing alight is news.
                    if (!toldAlight) {
                        toldAlight = true;
                        hud.notice(`${hazardName(event.kind)} on fire. A few more hits will set it off.`, clock);
                    }
                }
                break;
            case 'hazard-blown': {
                // What is left of it where it stood, its blast, wreckage
                // thrown up, the seat jolted by how near, and a line said.
                const hazard = hazardOf(event.id);
                const big = event.kind !== 'truck';
                world.flatten({ kind: event.kind, index: event.index, toward: 0 });
                if (hazard) {
                    hazardView.blow(hazard, event.point, sim.state.time, {
                        calm: isCalm(), bright: askFlash(flashes, sim.state.time, 'visitor', CONFIG.comfort)
                    });
                }
                throwUp(impactOf(event.point, seedOf(), CONFIG.motes.explosion, shareNow() * (big ? CONFIG.hazardView.big : 1)));
                if (!isCalm()) kick(shake, joltAt(Math.hypot(event.x, event.z), CONFIG.shake.strike, big ? 0.8 : 0.5));
                if (blastTold(event)) hud.notice(blastText(event.kind, event.hurt.length), clock);
                break;
            }
            case 'hazard-crushed':
                hazardView.out(event.id);
                break;
            case 'hazard-scorched': {
                // Caught alight by a neighbor going up: it burns, one round
                // from going up itself.
                const hazard = hazardOf(event.id);
                if (event.lit && hazard) hazardView.lit(hazard, sim.state.time);
                break;
            }
            case 'death':
                fell = true;
                fellAt = sim.state.time;
                // And a transport gets away for it (ambientview.js sends one).
                hud.notice(awayText(sim.state.felled, sim.state.total), clock);
                break;
            case 'rock':
                hud.notice('Rubble incoming. Shoot it out of the air.', clock);
                break;
            case 'rock-shattered':
                // Broken in the air: its pieces go on a little way and fall.
                throwUp(shatterOf(event.point, event.velocity, event.size, seedOf(), CONFIG.motes.shatter, shareNow()));
                bursts.burst(event.point, 'weak');
                hud.notice('Rubble shot down.', clock);
                break;
            case 'rock-landed':
                if (!(event.damage > 0)) break;
                // On the berm's face: earth comes up over the lip, the seat
                // is jolted, and the soldiers go down.
                throwUp(impactOf(event.point, seedOf(), CONFIG.motes.impact, shareNow()));
                bursts.burst([event.point[0], CONFIG.world.ridge.top + 2, event.point[2]], 'collapse');
                kick(shake, CONFIG.shake.rubble);
                footfalls.push({ x: event.point[0], z: event.point[2] });
                hud.notice('Rubble hit the line.', clock);
                break;
            case 'strike-landed':
                // The blasts are airstrike.js's. This is the line that says
                // whether it found anything, which is how leading is learned.
                hud.notice(strikeText(event.hurt.length), clock);
                kick(shake, joltAt(Math.hypot(event.x, event.z), CONFIG.shake.strike));
                break;
            case 'strike':
                // A titan's blow on the emplacement: the hardest jolt there is.
                kick(shake, CONFIG.shake.blow);
                break;
            case 'call':
                hud.notice(event.ok ? callText(event.call) : refusalText(event.reason), clock);
                if (state.counted) pings.ping('call', { kind: event.call, outcome: event.ok ? 'sent' : event.reason });
                break;
            case 'icon-shown':
                hud.notice(shownText(event.weapon), clock);
                break;
            case 'icon-taken':
                hud.notice(`${weaponName(event.weapon)} in hand.`, clock);
                break;
            case 'weapon':
                if (event.weapon === 'mg') hud.notice('Back to the machine gun.', clock);
                // More of what was already in hand (gun.js giveWeapon).
                else if (event.added > 0) hud.notice(moreText(event.added, event.shots), clock);
                break;
            case 'belt-empty':
                hud.notice('Belt empty. Firing from the reserve.', clock);
                break;
            case 'result':
                onResult(event);
                break;
            default:
        }
    }
    // And heard: the same events, late and dull from far off (sound.js).
    // Nothing is worked out for a visitor who has the sound off.
    if (audio.isOn()) {
        audio.play(hear(hearing, events, listener(), CONFIG.sound, {
            time: sim.state.time, sizeOf: heightOf, whereOf, rockOf, strikePlan,
            maxHealth: sim.state.maxHealth, fallSeconds: CONFIG.fall.seconds, calm: isCalm()
        }));
    }
    hud.speak(sentencesFor(events, {
        titans: sim.state.titans, maxHealth: sim.state.maxHealth, healthBefore, total: sim.state.total, felled: sim.state.felled
    }));
}

/**
 * The trigger let go after a long burst: a few thin wisps rise from the
 * muzzle. Small, and below the reticle. Not under calmer effects.
 */
function barrelSmoke(pointed) {
    if (firingSince === null || !sim) return;
    const S = CONFIG.gunView.smoke;
    // Still firing: a round within the last fifth of a second.
    if (sim.state.time - firedAt < 0.2) return;
    const held = firedAt - firingSince;
    firingSince = null;
    if (held < S.after || isCalm()) return;
    const muzzle = muzzleNow(pointed.yaw, pointed.pitch);
    const seed = seedOf();
    const wisps = [];
    for (let i = 0; i < S.wisps; i++) {
        const a = ((seed + i) * 0.6180339887498949) % 1;
        wisps.push({
            at: [muzzle.x, muzzle.y, muzzle.z], v: [(a - 0.5) * 0.3, S.rise[0] + (S.rise[1] - S.rise[0]) * a, 0],
            size: S.size[0] + (S.size[1] - S.size[0]) * a, life: S.life[0] + (S.life[1] - S.life[0]) * a,
            grow: 2.4, gravity: 0, drag: 0.6, wind: 1.5, color: S.color, born: i * 0.12
        });
    }
    wisps.forEach((wisp, i) => motes.emit([wisp], sim.state.time + i * 0.12));
}

/** A seed for the next thing thrown into the air: its own, and the same in
 *  the same run. */
function seedOf() {
    thrown += 1;
    return 9001 + thrown * 7919;
}

/** How much of a recipe is thrown now: less on a phone, and less again
 *  under calmer effects. */
function shareNow() {
    return motes.share * (isCalm() ? CONFIG.ambient.calm : 1);
}

/** Throw a list of motes into the air, at the moment the rules have reached
 *  on the clock the motes are drawn by. */
function throwUp(list) {
    motes.emit(list, sim && state.phase === 'playing' ? sim.state.time : stormTime);
}

/**
 * THE APEX'S ENTRANCE (TASKS T9d, PRD 14.2): the first Apex of the run is
 * released, and the line answers it while the visitor keeps the gun. The
 * radio says where it is coming up, the siren wails, the seat shakes, and
 * every gun on the line is on it (`focus`, below) until it has climbed out
 * and `entrance.hold` seconds more. (The searchlights keep their sweep:
 * their lock on to it is gone, Steve, 2026-11-27.)
 */
function beginEntrance(event) {
    const titan = sim.state.titans.find((one) => one.id === event.id);
    if (!titan) return;
    const E = CONFIG.entrance;
    // (`heard`, the sirens handed to the hearing, and `harder`, the moments
    // of its climb that landed harder, are counted for the suite.)
    entrance = { id: titan.id, at: sim.state.time, until: sim.state.time + titan.rise + E.hold, heard: 0, harder: 0 };
    const from = titan.lane.from;
    hud.notice(entranceText(sideOf(Math.atan2(from.x, -from.z))), clock);
    sounded.push({ kind: 'siren', point: E.siren.slice() });
    if (!isCalm()) kick(shake, E.tremor);
}

/** Whether the line is on titan `id` now: the Apex's entrance. */
function inFocus(id) {
    return Boolean(entrance && entrance.id === id && sim && sim.state.time < entrance.until);
}

/**
 * DUST ROLLING OUT OF THE PIT while each titan climbs out of the ground: a
 * puff every `motes.breach.every` seconds of its climb (motes.js
 * climbDustOf), as the other fight's titan has had since T9a. Each puff
 * once, counted by the titan, so a frame that brings several due throws
 * each of them and a titan never throws one twice.
 */
function climbDust() {
    const B = CONFIG.motes.breach;
    for (const titan of sim.state.titans) {
        if (titan.state !== 'rising' || titan.fall) continue;
        const due = Math.floor(Math.min(titan.t, titan.rise) / B.every);
        let done = puffed.has(titan.id) ? puffed.get(titan.id) : 0;
        for (; done < due; done++) {
            throwUp(climbDustOf(titan.lane.from, titan.build.height, titan.id * 6151 + done + 1, B, shareNow()));
            climbPuffs += 1;
        }
        puffed.set(titan.id, done);
    }
}

/**
 * A moment of a titan's climb out of the ground (titans.js `breach`): the
 * ground is broken there, slabs and dust go up, and a light the color of
 * its seams comes up out of the pit.
 */
function breakGround(event, climber = null) {
    const titan = climber || (sim ? sim.state.titans.find((one) => one.id === event.id) : null);
    const spot = { x: event.x, z: event.z };
    if (titan) breaches.breakGround(event.id, spot, event.height, titan.lane.dir);
    throwUp(breachOf(spot, event.height, event.moment, seedOf(), CONFIG.motes.breach, shareNow()));
    if (!isCalm() && (event.moment === 'crack' || event.moment === 'heave')) breaches.light(spot, event.height);
    // A tremor, even from that far: the heave most of all.
    // (The Apex's entrance lands each moment harder: config `entrance`.)
    const heavier = entrance && entrance.id === event.id ? CONFIG.entrance.heavier : 1;
    if (heavier !== 1) entrance.harder += 1;
    kick(shake, breachJolt(event.range, event.height, CONFIG.shake) * (event.moment === 'heave' ? 1 : 0.5) * heavier);
    // And as it heaves itself out, the city behind it gives way: a tower
    // comes down, and for the apex several, one after another.
    if (event.moment === 'heave') {
        const K = CONFIG.city.collapse;
        const bearing = Math.atan2(event.x, -event.z);
        for (let i = 0; i < (event.kind === 'apex' ? K.apex : 1); i++) {
            const tower = cityView.topple(bearing, i * K.apart);
            if (!tower) break;
            // And heard, a kilometer and more away, from the moment it
            // gives way.
            toppled.push({ kind: 'topple', point: [tower.x, 0, tower.z], after: i * K.apart + K.seconds * K.hold });
            // What it throws out as it breaks and comes down.
            throwFall(tower, K.seconds, (sim && state.phase === 'playing' ? sim.state.time : stormTime) + i * K.apart);
        }
    }
}

/** A view for a titan: its own if it has one, or one nobody is using. */
function viewFor(titan) {
    let view = assigned.get(titan.id);
    if (view) return view;
    const used = new Set(assigned.values());
    view = views.find((one) => !used.has(one));
    if (!view) return null;
    assigned.set(titan.id, view);
    view.rebuild(titan.build);
    return view;
}

/** Draw every titan the rules hold, part way between two rule steps.
 *  Returns what the HUD needs to know of each. */
function drawTitans(share, view) {
    const drawn = [];
    watched = [];
    heldRocks = [];
    for (const titan of sim.state.titans) {
        const target = viewFor(titan);
        const after = now.get(titan.id);
        if (!target || !after) continue;
        const placed = between(was.get(titan.id), after, share);
        // The stone shows its damage, and a fallen titan crumbles for as
        // long as the rules let it lie.
        // (After a win, each is held as it was at the decision: the last
        // lies whole.)
        const crumble = ending && ending.frozen.has(titan.id) ? ending.frozen.get(titan.id) : crumbleOf(titan.fall, CONFIG.fall.lie);
        target.apply(placed.pose, placed.place, {
            share: titan.hp / titan.maxHp, crumble, time: sim.state.time
        });
        // The ground it is climbing out of heaves up with it.
        breaches.grow(titan.id, riseShare(titan));
        // A plate that has just broken away comes off in pieces, and falls.
        for (const piece of target.shed) throwUp(plateOf(piece.point, piece.out, piece.size, seedOf(), CONFIG.motes.plate, shareNow()));
        const joints = jointsOf(titan.build, placed.pose, placed.place);
        target.group.visible = true;
        const head = joints.headTop;
        drawn.push({
            id: titan.id, kind: titan.kind, stage: titan.stage, living: isLiving(titan),
            share: titan.hp / titan.maxHp, head: projectToFrame(head, view)
        });
        // The boulder growing out of its fist, while it winds up to throw.
        if (titan.throwing && !titan.throwing.flung && isLiving(titan)) {
            heldRocks.push({ point: joints[`hand${titan.throwing.side}`], size: CONFIG.rubble.size * titan.build.height, t: titan.throwing.t });
        }
        // What the background is told of it: where it is, whether it is OUT
        // (any of it above the ground, so the line opens up on it the
        // moment it starts to climb out: Steve's QA, 2026-11-25; with the
        // fog on, only once it has emerged from it), and where to aim: its
        // chest, or while that is still in the ground, the highest of it
        // that is out.
        const chest = [(joints.waist[0] + joints.neckBase[0]) / 2, (joints.waist[1] + joints.neckBase[1]) / 2, (joints.waist[2] + joints.neckBase[2]) / 2];
        const out = isLiving(titan) && (state.foggy ? titan.stage === 'emerged' : head[1] > CONFIG.line.outAbove);
        const aimed = chest[1] > CONFIG.line.chestAbove ? chest : [head[0], Math.max(1, head[1] - CONFIG.line.belowHead), head[2]];
        // (A lost run's charging titan is no longer walking its lane, so
        // how far out it is comes from where it is: charge.js.)
        const range = titan.charge ? Math.hypot(joints.pelvis[0], joints.pelvis[2]) : titan.range;
        watched.push({ id: titan.id, living: isLiving(titan), out, stage: titan.stage, range, chest: aimed, focus: inFocus(titan.id) });
    }
    // A view whose titan the rules have forgotten is free again.
    for (const [id, target] of assigned) {
        if (sim.state.titans.some((titan) => titan.id === id)) continue;
        target.group.visible = false;
        assigned.delete(id);
        was.delete(id);
        now.delete(id);
    }
    return drawn;
}

/** One frame of a run. */
function frameGame(delta, pointed) {
    if (!sim) return;
    const running = state.phase === 'playing' && state.card === null && !state.stopped;
    const ending = (state.phase === 'won' || state.phase === 'lost') && state.card === null;
    const view = viewNow();

    if (running || ending) {
        const earned = takeSteps(accumulator, delta, CONFIG);
        accumulator = earned.accumulator;
        if (running) {
            const calls = aim.takeCalls();
            for (const call of Object.keys(wanted)) wanted[call] = wanted[call] || calls[call];
            for (const tap of aim.takeTaps()) {
                taps.push(aimOfFrame(tap.x / window.innerWidth * 2 - 1, 1 - tap.y / window.innerHeight * 2, view));
            }
        }
        const healthBefore = sim.state.health;
        for (let i = 0; i < earned.steps; i++) {
            if (i === earned.steps - 1) {
                for (const titan of sim.state.titans) was.set(titan.id, sim.placed(titan));
            }
            // The setting's clock goes in too: the helicopters hang by it,
            // and the rules must know where one is to meet it (friends.js).
            const input = { yaw: pointed.yaw, pitch: pointed.pitch, fire: running && pointed.fire, charge: chargeInput(), clock: sceneTime };
            // A call and a tap are handed over once, on the first step that
            // can take them, and are not lost by a frame that earned none.
            if (i === 0 && running) {
                Object.assign(input, { callAmmo: wanted.ammo, callRepair: wanted.repair, callAir: wanted.air, taps });
                wanted.ammo = wanted.repair = wanted.air = false;
                taps = [];
            }
            sim.step(input);
        }
        if (earned.steps) {
            for (const titan of sim.state.titans) now.set(titan.id, sim.placed(titan));
            const events = sim.drain();
            if (events.length) handle(events, healthBefore);
            climbDust();
        }
        // The strike's clock: the rules' while they are counting, and the
        // frames' once the run is decided (see the head of this file).
        if (state.phase === 'playing') viewTime = sim.state.time + accumulator;
        else viewTime += delta;
        strikeView.sync(sim.state.radio.strike, viewTime, EYE);
        if (state.phase === 'playing') welder.sync(sim.state.radio.repair > 0, sim.state.time);
        tracers.update(delta, EYE);
        bursts.update(delta, EYE);
        breaches.update(delta, EYE);
        strikeView.update(delta, EYE);
        weaponView.update(delta, EYE);
        hazardView.sync(sim.state.time);
        hazardView.update(delta, EYE);
        friendView.sync(sim.state.time, { calm: isCalm() });
        friendView.update(delta, EYE);

        if (state.phase === 'playing') {
            const prompt = stepTeach(teach, factsOf(sim.state), CONFIG.teach, settings.prompts);
            hud.prompt(prompt ? promptText(prompt, state.mobile) : null);
        }
        if (state.endIn > 0) {
            state.endIn -= delta;
            if (state.endIn <= 0) showEnd();
        }
    }

    gunView.update(state.phase === 'playing' ? sim.state.time + accumulator : viewTime, isCalm());
    barrelSmoke(pointed);
    const titans = drawTitans(Math.min(1, accumulator * HZ), view);
    rubbleView.sync({
        rocks: sim.state.rocks, held: heldRocks, lead: running ? accumulator : 0,
        time: state.phase === 'playing' ? sim.state.time : stormTime
    }, EYE);
    weaponView.sync({
        icons: sim.state.icons, rockets: sim.flying().rockets, time: sim.state.time
    }, running || ending ? delta : 0, EYE);

    const nearest = sim.state.titans.filter(isLiving).sort((a, b) => a.range - b.range)[0];
    state.range = nearest ? nearest.range : CONFIG.stages.release;
    state.stage = nearest ? nearest.stage : 'hidden';

    const radio = sim.state.radio;
    const gun = sim.state.gun;
    const aimed = running ? sim.sight() : null;
    // The reload, at the gun: how much of it is done, or none.
    gunPose = gunView.apply({
        reload: gun.reloading > 0 ? 1 - gun.reloading / CONFIG.gun.reload : null, weapon: gun.weapon
    }, running || ending ? delta : 0);
    hud.update({
        time: sim.state.time,
        left: sim.state.total - sim.state.felled,
        health: sim.state.health,
        maxHealth: sim.state.maxHealth,
        weapon: gun.weapon,
        belt: gun.belt,
        beltMax: gun.beltMax,
        shots: gun.shots,
        reloading: gun.reloading,
        held: heldAt(radio, sim.state.time),
        nextCall: nextReturn(radio, sim.state.time),
        pips: sharesAt(radio, sim.state.time),
        // Why each call would be refused now, for its chip. Asked of the
        // rules themselves, so the chip and the press agree.
        calls: running ? sim.refusals(aimed) : null,
        repair: radio.repair,
        // The live icon, and where it is in the frame, for its name.
        icons: sim.state.icons.map((icon) => ({
            id: icon.id, weapon: icon.weapon, left: icon.until - sim.state.time, at: projectToFrame(icon.point, view)
        })),
        strikeIn: radio.strike ? Math.max(0, (radio.strike.lands - sim.state.step) / HZ) : null,
        // The boulders in the air: where each is in the frame, and how long
        // it has left, for a marker when one is off to a side.
        rocks: sim.state.rocks.map((rock) => ({ id: rock.id, left: timeLeft(rock), at: projectToFrame(rockAt(rock), view) })),
        titans,
        focus: aimed && aimed.kind === 'titan' ? aimed.titan.id : null
    }, { width: window.innerWidth, height: window.innerHeight }, clock);
}

/** The jet or truck of the rules with this id, or null. */
function hazardOf(id) {
    return sim ? sim.state.hazards.list.find((one) => one.id === id) || null : null;
}

/** The whole length of that titan's foot, heel to toe: what its dust is
 *  sized by. A walker's, if the titan is gone. */
function footLength(id) {
    const titan = sim ? sim.state.titans.find((one) => one.id === id) : null;
    return titan ? titan.build.footFront + titan.build.footBack : CONFIG.motes.footfall.foot;
}

// The titan `?death=` is watching die, by the rules themselves.
let dying = null;

/** One frame of `?death=`: a titan struck down, falling, crumbling, again. */
function frameDeath(delta) {
    if (!dying || dying.gone) {
        dying = createTitan(1, { kind: build.kind, lane: CONFIG.loop.lane }, CONFIG, CONFIG.difficulty.medium, { risen: true });
        dying.walked = walkedAtRange(dying.lane, qa.distance);
        views[0].rebuild(build);
        hurtTitan(dying, { amount: Infinity, side: 'L', away: 1, ...CONFIG.qa.death.blows[qa.death] }, CONFIG, []);
    }
    stepTitan(dying, delta, CONFIG, []);
    const placed = poseOf(dying, CONFIG);
    views[0].group.visible = true;
    views[0].apply(placed.pose, placed.place, { share: 0, crumble: crumbleOf(dying.fall, CONFIG.fall.lie) });
    state.range = qa.distance;
    state.stage = stageAt(qa.distance, CONFIG.stages);
    tracers.update(delta, EYE);
}

// The titan `?rise=` is watching climb out of the ground, by the rules
// themselves.
let climbing = null;

/** One frame of `?rise=`: a titan climbs out, walks three steps, and the
 *  next one climbs out of the same ground. */
function frameRise(delta) {
    if (!climbing || climbing.walked > climbing.build.step * 3) {
        climbing = createTitan(climbing ? climbing.id + 1 : 1, { kind: build.kind, lane: CONFIG.loop.lane }, CONFIG, CONFIG.difficulty.medium);
        views[0].rebuild(build);
        breaches.clear();
    }
    const events = [];
    stepTitan(climbing, delta, CONFIG, events);
    for (const event of events) {
        if (event.type === 'breach') breakGround(event, climbing);
        else if (event.type === 'footfall') throwUp(footfallOf({ x: event.x, z: event.z }, build.footFront + build.footBack, seedOf(), CONFIG.motes.footfall, shareNow()));
    }
    const placed = poseOf(climbing, CONFIG);
    views[0].group.visible = true;
    views[0].apply(placed.pose, placed.place);
    breaches.grow(climbing.id, riseShare(climbing));
    breaches.update(delta, EYE);
    state.range = climbing.range;
    state.stage = climbing.stage;
    tracers.update(delta, EYE);
}

/** One frame of a screenshot mode: the posed titan, or the loop. */
function frameQa(delta, pointed) {
    if (qa.death) {
        frameDeath(delta);
        return;
    }
    if (qa.rise) {
        frameRise(delta);
        return;
    }
    let placed = frozen;
    if (!placed) {
        const next = loopWalk(state.walked, state.held, delta, build, lane, CONFIG.loop.hold);
        state.walked = next.walked;
        state.held = next.held;
        placed = walkPlacement(build, lane, state.walked, CONFIG.gait);
    }
    views[0].group.visible = true;
    views[0].apply(placed.pose, placed.place);
    state.range = placed.range;
    state.stage = stageAt(placed.range, CONFIG.stages);
    // The gun fires plain tracers that hit nothing, as it did at T0.
    const interval = 1 / CONFIG.gun.roundsPerSecond;
    if (pointed.fire) {
        accumulator += delta;
        while (accumulator >= interval) {
            accumulator -= interval;
            fireTracer(aimRay(pointed.yaw, pointed.pitch), CONFIG.gun.convergeAt, pointed.yaw, pointed.pitch);
        }
    } else {
        accumulator = interval;
    }
    tracers.update(delta, EYE);
}

/**
 * One frame of the setting: where the storm is on its arc, the look that
 * goes with it, the lightning, the sea, the wheel and the fires. It reads
 * the run and writes nothing to it (PRD 7.3: the background decides
 * nothing). It holds while a run is paused or stopped for a capture.
 */
function frameSetting(delta) {
    const held = state.phase === 'paused' || state.stopped || (state.card !== null && state.phase === 'playing');
    const moved = held ? 0 : delta;
    sceneTime += moved;
    const run = state.mode === 'game' && sim ? sim.state : null;
    const playing = Boolean(run) && state.phase === 'playing';
    if (playing) {
        // Moved along its arc by the RULES' seconds, not the frames', so a
        // run started part way in (`?t=`) arrives in the weather it would
        // have had. (All of the skipped seconds are spent at once against
        // where the weather is aiming now, which is near enough for a
        // screenshot and is not a path a visitor takes.)
        if (qa.weather === null) {
            const aim = aimOf(run.released, run.total, CONFIG.weather);
            state.weather = stepWeather(state.weather, aim, run.time - weatherTime, CONFIG.weather);
        }
        weatherTime = run.time;
        stormTime = run.time;
    } else {
        stormTime += moved;
    }
    const weather = weatherAt(state.weather, CONFIG.weather);
    if (playing && run.radio.strike) strikeLands = run.radio.strike.lands / HZ;
    // THE LINE FIGHTS TO THE LAST (TASKS T9c): while a lost run's titan
    // charges the gun, the neighboring guns, the howitzers, the warship and
    // the soldiers are told of it alone, and fire on it until its foot
    // comes down.
    const charging = Boolean(ending && ending.kind === 'lost' && ending.plan && ending.t < ending.plan.dark);
    const fought = playing ? watched : (charging ? watched.filter((one) => one.id === ending.plan.id) : []);
    const felt = playing || charging ? footfalls : [];
    state.flash = storm.sync({
        time: stormTime,
        weather,
        released: playing ? run.released : 0,
        strikeAt: playing ? strikeLands : null
    });
    // THE LINE TAKES LOSSES as the emplacement does, and keeps them.
    if (run) {
        lowest = Math.min(lowest, run.health);
        const now_ = lossesOf(lowest, run.maxHealth, CONFIG.ambient.losses);
        if (now_ > losses && playing) hud.notice(now_ >= CONFIG.ambient.losses.at.length ? 'The line is breaking. Hold it.' : 'A gun on the line is down.', clock);
        losses = now_;
    }
    const look = lookAt(state.weather, CONFIG, state.clearing);
    // `?fog=thin`: the same look with the fog pushed out, for comparison.
    if (qa.thin) Object.assign(look, CONFIG.qa.thin);
    const seen = flashed(look, state.flash, CONFIG.weather);
    stage.setLook(seen);
    // The sky's own things take their colors from the same look, on the
    // setting's clock, which never starts again.
    backdrop.sync({ time: sceneTime, delta: moved, look: seen, wind: weather.wind, dark: weather.dark });
    backdrop.show(!state.foggy);
    // The background, on the storm's clock: the run's own while one is on.
    // It is told what the rules say of each titan, and nothing it could
    // change.
    ambient.sync({
        time: stormTime,
        delta: moved,
        titans: fought,
        steps: felt,
        strength: strengthOf(qa.ambient, { mobile: state.mobile, calm: isCalm() }, CONFIG.ambient),
        wind: weather.wind,
        dark: weather.dark,
        calm: isCalm(),
        strikeAt: playing ? strikeLands : null,
        losses,
        // A transport for the start of the run, and one for every titan
        // down, the last of them as the run is decided (the ending's).
        away: run && (playing || state.phase === 'won' || state.phase === 'lost') ? 1 + run.felled : 0
    });
    // The rest of the line: its howitzers fire by the run's clock, and its
    // helicopters hang by the setting's.
    line.sync({
        time: stormTime,
        clock: sceneTime,
        delta: moved,
        titans: fought,
        strength: strengthOf(qa.ambient, { mobile: state.mobile, calm: isCalm() }, CONFIG.ambient),
        calm: isCalm(),
        // A helicopter the visitor's gun struck breaks off (friends.js).
        broke: run ? brokeOff(run.friends, run.time) : []
    });
    // The tanks fire by the run's clock as the howitzers do, and are where
    // they are by the setting's (they roll up once, and stay).
    armor.sync({
        time: stormTime,
        clock: sceneTime,
        delta: moved,
        titans: fought,
        strength: strengthOf(qa.ambient, { mobile: state.mobile, calm: isCalm() }, CONFIG.ambient),
        calm: isCalm()
    });
    // The warship fires by the run's clock, as the howitzers do, and rides
    // the swell by the setting's, as the freighter does.
    navy.sync({
        time: stormTime,
        clock: sceneTime,
        delta: moved,
        titans: fought,
        strength: strengthOf(qa.ambient, { mobile: state.mobile, calm: isCalm() }, CONFIG.ambient),
        calm: isCalm(),
        sea: weather.sea
    });
    // The bombers keep the setting's clock, which never starts again, and
    // are the sky's, put away with it while the fog is on.
    bombers.sync({ time: sceneTime, look: seen, wind: weather.wind });
    bombers.show(!state.foggy);
    // Their raids keep it too, and are the sky's as they are.
    raids.sync({ time: sceneTime, wind: weather.wind, calm: isCalm() });
    raids.show(!state.foggy);
    // The paratroopers keep it too, and are the sky's.
    drops.sync({ time: sceneTime, wind: weather.wind });
    drops.show(!state.foggy);
    // The other fight keeps the setting's clock too, and goes on whatever
    // the visitor's run is doing. It is the background's, so it goes with
    // it, and the fog's far side, so it is put away with the sky's things.
    farFight.show(!state.foggy);
    farFight.sync({
        clock: sceneTime,
        time: stormTime,
        delta: moved,
        strength: strengthOf(qa.ambient, { mobile: state.mobile, calm: isCalm() }, CONFIG.ambient),
        calm: isCalm()
    });
    // The soldiers are told the same, and outside a run they aim at whatever
    // a screenshot address has put in front of them.
    soldiers.sync({
        time: stormTime,
        titans: playing || charging ? fought : (state.mode === 'game' ? [] : [{ living: true, out: true, range: state.range }]),
        steps: felt,
        fell,
        calm: isCalm(),
        lost: soldiersLost(losses, CONFIG.ambient.losses),
        won: Boolean(ending && ending.kind === 'won'),
        // The visitor's avatar greets the gun as a run begins (TASKS T12).
        greet: playing
    });
    fell = false;
    footfalls = [];
    motes.update(stormTime, viewer(), weather.wind);
    // The sea keeps the setting's clock, which never starts again, so its
    // waves do not jump when a run begins. Its spray is thrown into the
    // motes' pool, which is on the storm's.
    sea.update(sceneTime, weather.sea, weather.dark, stormTime, state.clearing);
    cityView.update(sceneTime);
    // The city is drawn only while there is something to see it by.
    cityView.show(!state.foggy || state.flash > 0.02);
    hearTheSetting();
}

/**
 * What the setting began this frame, heard (sound.js hearSetting): each
 * view's own report, taken every frame whether or not the sound is on, so
 * nothing waits to be heard late.
 */
function hearTheSetting() {
    const happenings = [
        ...ambient.takeHeard(), ...line.takeHeard(), ...storm.takeHeard(), ...navy.takeHeard(), ...bombers.takeHeard(), ...raids.takeHeard(), ...drops.takeHeard(), ...armor.takeHeard(),
        ...farFight.takeHeard(), ...toppled, ...shellsHeard, ...sounded
    ];
    toppled = [];
    shellsHeard = [];
    sounded = [];
    if (entrance) entrance.heard += happenings.filter((one) => one.kind === 'siren').length;
    if (ending) ending.heard += happenings.filter((one) => ['shell', 'starburst', 'mount', 'charge', 'stomp'].includes(one.kind)).length;
    if (!happenings.length || !audio.isOn()) return;
    audio.play(hearSetting(hearing, happenings, listener(), CONFIG.sound, {
        time: stormTime,
        pieces: CONFIG.ambient.pieces,
        storm: { near: CONFIG.lightning.nearMetres, far: CONFIG.lightning.farMetres, closing: state.weather },
        calm: isCalm()
    }));
}

/**
 * Add the seat's shake to the camera, which has just been aimed. Only the
 * camera: the gun's aim, and so where a round goes, is the rules' and is
 * not touched. It holds in a pause, and there is none under calmer effects.
 */
function jolt(delta, zoom = 1, base = { y: EYE.y, roll: 0 }) {
    const held = state.phase === 'paused' || state.stopped || state.card !== null;
    if (!held) stepShake(shake, delta, CONFIG.shake);
    const off = offsetOf(shake, CONFIG.shake, isCalm());
    // A sight magnifies a tremor as it magnifies everything else, so the
    // turn is less by the zoom and the frame shakes as far as it ever did.
    // `base` is where a shot has put the eye and its roll (a loss's mount,
    // giving way), which the shake is about.
    stage.camera.rotation.x += off.pitch / zoom;
    stage.camera.rotation.y += off.yaw / zoom;
    stage.camera.rotation.z = base.roll + off.roll;
    stage.camera.position.y = base.y + off.lift;
}

/**
 * Look through the gun's sight at `zoom`. The lens narrows (stage.js
 * setZoom). THE GUN ITSELF IS NOT MAGNIFIED: it is a meter from the eye,
 * and at three times its size it would be most of the lower frame. So it is
 * brought in toward the line of sight by the zoom, which on the screen
 * undoes the zoom exactly, and it is drawn where and as large as it always
 * is (tests/titan-zoom holds that to the pixel). The HUD says the zoom.
 */
function sight(zoom) {
    stage.setZoom(zoom);
    if (gunView) gunView.group.scale.set(1 / zoom, 1 / zoom, 1);
    hud.zoom(zoom, CONFIG.lens.zoom);
}

/** One frame: the gun, the rules, the setting, and the draw. */
export function frame(delta) {
    step(delta);
    stage.draw(delta);
    if (stats) updateStats(delta);
}

/** Everything a frame does but draw: the camera (the gun's, or the
 *  opening's), the rules, the setting and the sound. */
function step(delta) {
    clock += delta;
    const pointed = aim.update(delta, { snap: isCalm() });
    // The world's seconds: the frame's, or an ending's pace of them.
    let world = delta;
    if (state.phase === 'intro') {
        stepIntro(delta);
    } else if (ending) {
        world = stepEnding(delta);
    } else {
        aimCamera(stage.camera, pointed.yaw, pointed.pitch);
        sight(pointed.zoomNow);
        jolt(delta, pointed.zoomNow);
    }
    if (state.mode === 'game') frameGame(world, pointed);
    else frameQa(world, pointed);
    frameSetting(world);
    frameBed();
    hud.tick(clock);
}

/** Where the scene is seen from: the seat, or while the opening plays, the
 *  camera wherever it has gone (motes turn to face it). */
function viewer() {
    if (state.phase !== 'intro' && !ending) return EYE;
    const p = stage.camera.position;
    return { x: p.x, y: p.y, z: p.z };
}

/** The bed, a frame at a time: as far into the storm as the look is,
 *  stepping back while the visitor fires (or the sound board says so), and
 *  for a while after a titan dies, so its cry and its fall land alone. A
 *  run that has just been won or lost keeps its last fall's dip until the
 *  end card takes the sound away. */
function frameBed() {
    if (!audio.isOn()) return;
    const B = CONFIG.sound.bed;
    const firing = (sim !== null && state.phase === 'playing' && sim.state.time - firedAt < B.firing)
        || clock < boardFiring;
    const fallen = sim !== null && sim.state.time - fellAt < B.fall.hold;
    audio.bed({ weather: boardStorm ? 1 : state.weather, firing, off: boardBedOff, fallen });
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

/**
 * The sound board (`?board`, board.js): each voice alone, and the
 * sequences. Pressing anything on it turns the sound on, since a press is
 * the gesture that lets it start. Fetched only when asked for, so no
 * visitor ever downloads it.
 */
async function installSoundBoard() {
    const { installBoard, boardSequence, boardCue } = await import('./board.min.js');
    const heard = () => {
        if (!audio.isOn()) chooseSound(true);
        audio.wake();
    };
    installBoard({
        doc: document,
        onVoice(voice, range) {
            heard();
            const cue = boardCue(voice, range, listener(), CONFIG.sound);
            if (cue) audio.play([cue]);
        },
        onSequence(name) {
            heard();
            const { cues, firing } = boardSequence(name, listener(), CONFIG);
            boardFiring = clock + firing;
            audio.play(cues);
        },
        onStorm(on) {
            heard();
            boardStorm = on;
        },
        onBed(off) {
            heard();
            boardBedOff = off;
        }
    });
}

/** Console hooks for the screenshot pass. */
function installQaHooks() {
    // Where the run is and what the gun is doing, right now.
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
        zoom: aim ? aim.state.zoom : 1,
        zoomNow: aim ? aim.state.zoomNow : 1,
        tracers: tracers ? tracers.active() : 0,
        bursts: bursts ? bursts.active() : 0,
        settings: settings ? { ...settings } : null,
        calm: settings ? isCalm() : false,
        waiting: pending !== null,
        viewTime,
        strike: strikeView ? strikeView.state() : null,
        weapons: weaponView ? weaponView.state() : null,
        friendly: friendView ? friendView.state() : null,
        breaking: line ? line.state().breaking : [],
        sceneTime,
        intro: opening ? { ...introAt(opening.t, CONFIG), held: opening.held } : null,
        ending: ending ? {
            ...shotAt(ending),
            kind: ending.kind, held: ending.held, over: ending.over, calm: ending.calm,
            city: Boolean(ending.city),
            plan: ending.plan ? {
                id: ending.plan.id, strides: ending.plan.strides, step: ending.plan.step, pace: ending.plan.pace,
                run: ending.plan.run, stampAt: ending.plan.stampAt, dark: ending.plan.dark, card: ending.plan.card
            } : null,
            launched: ending.launched, groups: ending.groups.length,
            bursts: ending.groups.slice(0, ending.launched).filter((group) => group.heard && group.heard.kind === 'starburst').length,
            heard: ending.heard,
            // Every burning light its shells throw: a phone's showers are smaller.
            stars: ending.groups.reduce((sum, group) => sum + group.list.filter((one) => one.hot).length, 0),
            // Every billow of a loss's dust.
            dust: ending.groups.reduce((sum, group) => sum + group.list.filter((one) => !one.hot).length, 0)
        } : null,
        finale: finaleView ? finaleView.state() : null,
        entrance: entrance ? { ...entrance, on: inFocus(entrance.id) } : null,
        climbPuffs,
        // How far a won run's clear day has come on the bay (sea.js).
        bay: sea ? sea.day() : 0,
        death: dying ? { fall: dying.fall.kind, crumble: crumbleOf(dying.fall, CONFIG.fall.lie), gone: dying.gone } : null,
        rise: climbing ? { id: climbing.id, state: climbing.state, share: riseShare(climbing), walked: climbing.walked } : null,
        storm: storm ? storm.state() : null,
        ambient: ambient ? ambient.state() : null,
        backdrop: backdrop ? backdrop.state() : null,
        line: line ? line.state() : null,
        navy: navy ? navy.state() : null,
        bombers: bombers ? bombers.state() : null,
        raids: raids ? raids.state() : null,
        drops: drops ? drops.state() : null,
        armor: armor ? armor.state() : null,
        farFight: farFight ? farFight.state() : null,
        motes: motes ? motes.state() : null,
        breaches: breaches ? breaches.state() : null,
        shake: shake.trauma,
        sound: audio ? audio.state() : null,
        losses,
        city: cityView ? cityView.state() : null,
        flattened: sim ? sim.state.marks.flattened : 0,
        hazards: hazardView ? hazardView.state() : null,
        views: { pool: views.length, assigned: assigned.size },
        // The plates rockets have knocked off the titans on the field.
        knocked: [...assigned.values()].reduce((sum, view) => sum + view.knocked().length, 0),
        // And the rockets' blasts they have been told of.
        blasts: [...assigned.values()].reduce((sum, view) => sum + view.blasts, 0),
        soldiers: soldiers ? soldiers.state() : null,
        gunPose: gunPose ? { ...gunPose } : null,
        run: sim ? {
            time: sim.state.time, step: sim.state.step, health: sim.state.health, felled: sim.state.felled,
            total: sim.state.total, released: sim.state.released, belt: sim.state.gun.belt,
            weapon: sim.state.gun.weapon, fired: sim.state.stats.fired, titans: sim.state.titans.length,
            rocks: sim.state.rocks.length, shotDown: sim.state.stats.rocks, landed: sim.state.stats.landed,
            used: { ...sim.state.radio.used },
            // Friendly fire (friends.js): how often a friend was struck and
            // how worn each is.
            struck: sim.state.friends.struck, wear: { ...sim.state.friends.wear }
        } : null,
        // What the rules hold of the friends, and the setting's clock they
        // were last handed (which helicopters are there is the page's).
        friends: sim ? { helis: sim.state.friends.list.filter((one) => one.kind === 'heli').map((one) => one.spot), clock: sim.state.clock } : null,
        result: result ? { ...result } : null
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
export const __test__ = {
    pause, resume, startRun, toBriefing, onLockChange, lockRefused, showEnd, hasWebGL, disposeGameState, endIntro, skipEnding,
    sim: () => sim, aim: () => aim, audio: () => audio, soldiers: () => soldiers, pings: () => pings
};
