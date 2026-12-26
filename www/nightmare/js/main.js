// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * main.js - the page's orchestrator.
 *
 * THE WALK IS WHAT A VISITOR GETS (2026-12-24, walk.js, walkplay.js): this
 * file builds the camp, hands the walk the whole frame, and keeps the
 * settings and how to play. ALL THE REST OF WHAT IS WRITTEN HERE IS THE GAME
 * BEFORE IT, played from the seat. It is at `?seated` on a local address and
 * nowhere else, and is waiting to be taken out.
 *
 * A WHOLE NIGHT CAN BE PLAYED, WON AND LOST (TASKS N4). A visitor meets the
 * welcome card over the camp in the last light and presses Begin. Then dusk, where they learn to look round and
 * to feed the fire, then the dark, a knock from far off, and something
 * walking in the leaves behind them. From ten in the evening to six in the
 * morning more of them come. If one reaches the seat the picture goes to
 * black, and if the sky grays first they are left standing where the light
 * found them. Either way a card says how the night went, and the longest
 * night is kept for the next visit (store.js).
 *
 * THE FLASHLIGHT IS ON FROM THE FIRST FRAME, behind the welcome card too
 * (Steve, 2026-12-13). The night does not take it away.
 *
 * A HOLD THAT DOES NOTHING IS ANSWERED. A ring sits on the fire whenever a
 * log can go on from where the visitor is looking, before anything is
 * held, and while feeding is being taught a hold made anywhere else is told
 * to face the fire. When a card goes, the keys go back to the view: the
 * button that was pressed is let go of (`showCard`), or in a browser that
 * leaves focus on a hidden button, Space and the arrows would be that
 * button's for the rest of the night.
 *
 * THERE IS MORE TO DO THAN WAIT (2026-12-13, config `play`). Steve, after
 * whole nights: "There just isn't much for the user to do." So the
 * flashlight kept on one of them wears it down, with a ring on it that
 * says how much longer (hud.js `setStare`). A burning stick can be thrown
 * where the view points (E, the right button, a thumb's button), and is
 * drawn (brandview.js) and lit (stage.js `setBrands`) from the night's own
 * list. A hand puts the log on (handview.js). The beam shakes when one is
 * close (stage.js `setSway`). And a night ends as the plan always had it
 * (finale.js): the staged loss, and a morning that comes up over them.
 * (For a week the first few of them also stood out there from dusk, behind
 * the welcome card too. They did nothing when lit, and are gone:
 * watchers.js.)
 *
 * EACH ACT ADDS ONE PRESSURE, AND THERE IS ONE RESCUE (TASKS N5). The wind
 * gets up in the second act and the rain comes in the third, with lightning
 * in it (weather.js). Both are the night's, and everything here is handed
 * the same moment of them: the flames, the leaves, the rain, the stars, the
 * bed. A flare (F, or a thumb's button) puts a red light over everything
 * for eight seconds and sends them back (flares.js, flareview.js).
 *
 * THE VIEW ZOOMS, AND THE WIND IS IN THE BRANCHES (2026-12-20). The wheel,
 * plus and minus, and a pinch narrow the lens (look.js, stage.js
 * `setZoom`), and everything that puts a mark on the picture asks for the
 * lens as it is this frame (`fovNow`). A night begins on the whole view,
 * putting a log on eases back to it, since the arm that does it is drawn
 * for that lens, and the loss is staged on it. The trees swing in the
 * night's own wind (woodsview.js `blow`), behind the cards too.
 *
 * THE LIGHTNING GOES ROUND ONCE EACH FRAME: the storm says how bright the
 * sky is (stormview.js), the night is stepped under that, and the stage is
 * lit by it. A stroke the night calls is seen from the next frame.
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
 * no sound and does not move. The card says what hour it is, and leads to
 * the settings and to how to play.
 *
 * ONE BUTTON BEGINS A NIGHT, AND NOTHING HAS TO BE CHOSEN FIRST (Steve,
 * 2026-12-20: "we need to assume that any user that shows up to play has a
 * very short attention span and we need to make things as easy as
 * possible"). It was three buttons, one for each way to listen. Now what
 * can be chosen is under the button and already chosen: the night
 * (`setLevel`) and the sound (`setSound`: speakers, headphones, or off).
 * How to play is a card of its own and so are the settings, each opened
 * from the welcome or from the pause and closed back to it (`openSide`).
 *
 * NOTHING MAKES A SOUND UNTIL BEGIN IS PRESSED (PRD 8.2). No audio context
 * exists before that, the card says above the button that there will be
 * sound, and a night begun with the sound off never makes one.
 *
 * ON A LOCAL ADDRESS the proofs are still here: `?proof=1` to `6` holds one
 * of the look proof's frames with the view free, `?board` is the sound
 * board (board.js, fetched only then), `?stats` the readout, `?seed=` the
 * night's seed, `?lesson=off` a night without the lesson, `?level=` its
 * difficulty and `?clock=5:40` the hour its dark begins at, `?stare=off`
 * and its ten fellows a night without one of the things above, `?act=2`
 * or `3` a night begun in that act, `?flare` and `?flash` a night held
 * under one, and `?ending=won` or `lost` a night that is nearly over, with
 * `&hold` to stop at its height (qa.js).
 *
 * THE SOUND CAN BE TURNED OFF AND ON AGAIN MID-NIGHT (TASKS N7): the button
 * by the pause, or M. A night begun without sound can be given it that way
 * too, and is then played for speakers, which is right for either.
 *
 * THE USAGE PINGS AND THEIR PROOF OF WORK COME WITH THE RELEASE (N11), as
 * they did for Ember Titans: an unlisted page that nobody plays has nothing
 * to report.
 */

import { NIGHTMARE_CONFIG as CONFIG, NIGHTMARE_LIGHTNING } from './config.min.js';
import { warmShaders } from '../../shared/js/warmup-1.0.0.min.js';
import { installCardFocusTrap, installCardScrollReset } from '../../shared/js/boot-1.0.0.min.js';
import { buildWoods } from './woods.min.js';
import { createStage, aimCamera, screenSpot, fovFor, zoomedFov } from './stage.min.js';
import { createWoodsView } from './woodsview.min.js';
import { createWatcherView } from './watcherview.min.js';
import { createFireView } from './fireview.min.js';
import { createCampView } from './campview.min.js';
import { createCabinView } from './cabinview.min.js';
import { createEmberView } from './emberview.min.js';
import { createAirView } from './airview.min.js';
import { createLook, wrapYaw } from './look.min.js';
import { installWalk, walkRules } from './walkplay.min.js';
import { isQaHost, qaOptions, stageProof, clearTurn, playFor, NO_QA, fpsOf, statsLines } from './qa.min.js';
import { lightFrom, figureLightWith, figureShineWith, figurePlace } from './light.min.js';
import { standOf } from './carving.min.js';
import { createBrandView } from './brandview.min.js';
import { createHandView } from './handview.min.js';
import { loadSaved } from '../../shared/js/cameo-1.0.0.min.js';
import { createFlareView } from './flareview.min.js';
import { createStormView } from './stormview.min.js';
import { flareRefusal } from './flares.min.js';
import { partsOf, createGusts, stepGusts } from './weather.min.js';
import { refusal } from './brands.min.js';
import { lossAt, morningAt, faceAt, faceFrame, struggleAt, struggleNear, struggleFrame } from './finale.min.js';
import { burnAt, burnOrder, sparksBy } from './pyre.min.js';
import { createPyreView } from './pyreview.min.js';
import { createAudio } from './audio.min.js';
import { cueOf, nextPop, hear, createHearing, heartOf } from './sound.min.js';
import {
    createNight, advanceNight, lightState, standing, glints, heldNow, ringed, farNow, throwStick, lightFlare, settleNight, hushNow,
    anyHeld, clockAt, levelOf, dreadNow, depthNow
} from './night.min.js';
import { onFire, canFeed, hasRoom, drawnAt } from './fire.min.js';
import { createLesson, stepLesson, promptFor } from './lesson.min.js';
import { createCues, stepCues, bearingFrom } from './cues.min.js';
import { nearestOf } from './watchers.min.js';
import { createHud } from './hud.min.js';
import { createStore, LEVELS } from './store.min.js';
import { clockWords, hourWords, resultOf, endWords, pauseWords, welcomeWords, outThere, fill } from './ending.min.js';
import { installShare, shareUrl } from '../../shared/js/share-1.0.0.min.js';
import { canRecord, pickMime, extensionOf, startRecording } from '../../shared/js/recorder-1.0.0.min.js';
import { shareFile, canShareFiles, saveFile } from '../../shared/js/sharefile-1.0.0.min.js';
import {
    sizeFor, cardWords, seenWords, secondsWords, fileName, clipPlan, clipAt, secondsLeft, drawCard, clearOf, frameClear
} from './postcard.min.js';

const DEG = Math.PI / 180;
const el = {};
const state = {
    // 'loading', then 'welcome', 'playing' and 'paused', then 'ending' (the
    // moments between a night's last event and its card) and 'over' (the
    // card). On a local address holding a proof frame or the sound board it
    // is 'looking'.
    phase: 'loading',
    // The card that is up ('welcome', 'pause', 'settings', 'help', 'end',
    // 'share')
    // or null, and the card that the settings or the help go back to.
    card: null,
    back: null,
    // The night chosen, and what is kept between visits (store.js).
    level: 'easy',
    settings: null,
    // A night that has ended: its record (ending.js resultOf), what the
    // store said of it, the words to share, and seconds since it ended.
    result: null,
    record: null,
    share: '',
    endedFor: 0,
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
    // The line about the fire, low or out, and the seconds it has left.
    notice: '',
    noticeFor: 0,
    motes: 0,
    embers: 0,
    // How this night is being listened to, whether the brightness check is
    // showing, and when on the page's clock the night was paused and the
    // status line last spoke.
    mode: 'none',
    // What the welcome's sound row says the next night begins with: one of
    // `SOUNDS`. Speakers on every visit, and never kept (store.js).
    sound: 'speakers',
    // The way to listen that the sound button comes back to.
    listen: 'speakers',
    checking: false,
    pausedAt: 0,
    saidAt: -Infinity,
    // The seed of the night that comes next.
    nextSeed: 1,
    // A log went on this frame (the hand lets go of it).
    fed: false,
    // A first-meeting tip not yet said to a screen reader.
    tipOwed: '',
    // Whether this night's wind has been told of.
    windTold: false,
    // THE LOSS, as it is staged (finale.js): whether this visitor is shown
    // the glimpse, and what of it has been done. While `lightsOut` the
    // fire and every stick are dark, and the flashlight is at `torchShare`.
    loss: null,
    lightsOut: false,
    torchShare: 1,
    // THE FACE (finale.js `faceAt`, `struggleAt`): one of them at the
    // seat, as it is staged, for the loss and for one that has to be
    // shaken off. `{ over, glimpse, id, size, view, staged, aim, sway,
    // shrieked, cut, skip }`.
    face: null,
    // When the tent was last shaken, on the page's clock, and how long the
    // flashlight has been on one of them too far off to be worn down.
    shakeAt: -Infinity,
    shake: 0,
    // A morning's fires (pyre.js): who is burning, and how far along.
    pyre: null,
    // THE ONES GOING UP IN THE NIGHT (`stepBurning`): each `{ figure, at,
    // thrown }`, the figure as it stood, when it caught on the page's
    // clock, and the sparks it has thrown. And how many tongues of fire
    // are drawn on them this frame.
    burning: [],
    flames: 0,
    // How many of the bats are asked out, 0 to 1 (air.js `batsOut`).
    bats: 0,
    // THE NIGHT, HANDED ON (the share card, postcard.js). `shared` is what
    // has been made of this night to hand on: `{ words, size, canvas, blob,
    // wait, name, url, mime, video, clip }`, the picture and then the video
    // (`clip`: `{ blob, url, name, seconds, sound }`). `clip` here is a
    // video being made this moment: its plan, its clock, its canvas, the
    // recorder, and the stage as the night left it, to be put back.
    shared: null,
    clip: null,
    staredFor: 0
};
let qa = NO_QA;
let rules = CONFIG;
let stage = null;
let woods = null;
let woodsView = null;
let watchers = null;
let fireView = null;
// What rises off it, and is thrown up by a log or a stick (emberview.js),
// and everything else in the camp (campview.js).
let emberView = null;
let pyreView = null;
let campView = null;
let cabinView = null;
let brandView = null;
let handView = null;
let flareView = null;
let storm = null;
let air = null;
let look = null;
let hud = null;
let store = null;
// The frame the stage is holding: the welcome's, the brightness check's,
// or a proof's.
let staged = null;
let stats = null;
// The walk (walkplay.js), which has the whole frame. Null for the seated
// game, and behind the sound board.
let walk = null;
let audio = null;
// The night under way, and what follows it.
let night = null;
let lesson = null;
let cues = null;
let hearing = null;
// What the sound board has asked for: the bed's state, and voices waiting
// for their moment, each `{ at, voice, spot, draws }` on the page's own clock.
// (`score` is the board's own say over the score, or null for the night's.)
const board = { off: false, wind: 0, rain: 0, drawn: 0, drawAt: -Infinity, gusts: null, pending: [], score: null };
// When the fire next cracks, and the visitor's heart next beats, on the
// page's own clock.
let popAt = 0;
let beatAt = 0;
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

/** Whether the view is the visitor's to turn: not behind a card. In the
 *  morning it still is, so they can look at what is standing in the camp. */
function viewIsLive() {
    if (walk) return walk.live();
    return state.phase === 'playing' || state.phase === 'looking' || (state.phase === 'ending' && Boolean(state.result) && state.result.won);
}

/** Whether the tab is hidden. */
function tabHidden() {
    return document.hidden === true || document.visibilityState === 'hidden';
}

/**
 * The three silences (audio.js). A paused night, a hidden tab and the
 * welcome a visitor has come back to are one: nothing is playing. A night
 * that has ended is another, WITH ITS CARD: until then a morning still has
 * its fire, and a lost night, whose every sound was stopped another way
 * (`lostQuiet`, `frameSound`), still has its one knock to come.
 */
function syncSilence() {
    if (!audio) return;
    audio.silence({
        held: state.phase === 'paused' || state.phase === 'welcome' || tabHidden(),
        over: state.phase === 'over'
    });
}

/** Whether anything asked for will be heard by somebody: the visitor, or
 *  the tape of a video being made of the night (audio.js `tape`). */
function hears() {
    return Boolean(audio) && audio.hears();
}

/** Whether this is the silence of a night just lost: the bed stopped at
 *  once, and nothing of the night's left to sound. */
function lostQuiet() {
    return state.phase === 'ending' && Boolean(state.result) && !state.result.won;
}

/** Each card, the element it is, and the button a visitor is put on. */
const CARDS = [
    ['welcome', 'welcome-card', 'begin-btn'],
    ['pause', 'pause-card', 'resume-btn'],
    ['settings', 'settings-card', 'settings-done-btn'],
    ['help', 'help-card', 'help-done-btn'],
    ['end', 'end-card', 'again-btn'],
    ['share', 'share-card', 'share-picture-btn'],
    ['walk-help', 'walk-help-card', 'walk-help-done-btn'],
    ['walk-share', 'walk-share-card', 'walk-share-done-btn']
];

/** The two cards opened from another and closed back to it. */
const SIDE_CARDS = ['settings', 'help', 'walk-help', 'walk-share'];

/** The ways to listen that the welcome offers: the two with sound, and
 *  none at all. */
const SOUNDS = ['speakers', 'headphones', 'none'];

/** Show one card, or none: 'welcome', 'pause', 'settings', 'help', 'end',
 *  'share' or null.
 *  `focus` is the id of the control to be put on, when it is not the card's
 *  own first. */
function showCard(name, focus = null) {
    state.card = name;
    for (const [key, id, button] of CARDS) {
        const card = el[id];
        if (!card) continue;
        card.classList.toggle('hidden', key !== name);
        if (key !== name) continue;
        const first = el[focus] || el[button];
        if (first && first.focus) first.focus();
    }
    if (name) {
        // Nothing is still held, or half turned, behind a card.
        if (look) look.reset();
    } else if (document.activeElement && document.activeElement.blur) {
        // THE KEYS ARE THE VIEW'S AGAIN. A button that was pressed keeps
        // the focus after its card is hidden in some browsers, and a key
        // pressed on a button is the button's: Space would do nothing at
        // the fire, and inside a card the arrows would not turn the view.
        document.activeElement.blur();
    }
}

/** The cursor is not held captive behind a card. */
function releaseMouse() {
    if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
}

/** Put words in an element. A line that is `optional` is put away
 *  altogether when there are none. */
function setText(id, words, optional = false) {
    const node = el[id];
    if (!node) return;
    node.textContent = words || '';
    if (optional) node.classList.toggle('hidden', !words);
}

/** The picture gone to black, or back. */
function setVeil(down) {
    if (el.veil) el.veil.classList.toggle('is-down', Boolean(down));
}

/** A seed for a night nobody has asked for by number. */
function freshSeed() {
    return qa.seed !== null ? qa.seed : Math.floor(Math.random() * 2147483646) + 1;
}

/** The camp as the welcome card finds it: the last light, a low fire, the
 *  flashlight on, and nobody out among the trees. */
function welcomeFrame() {
    const home = rules.qa.home;
    return {
        name: 'welcome', yaw: home.yaw * DEG, pitch: home.pitch * DEG, fuel: rules.fuel.start,
        torch: true, dim: 1, flare: false, flash: false, dusk: 1, figures: []
    };
}

/** The night with nothing lit: what the brightness slider is judged by. AND
 *  NO MOON: it is the last of a night that a screen loses, when the cloud has
 *  closed, and trees against a moonlit cloud can be seen on any screen. */
function checkFrame() {
    return { ...stageProof(rules.qa.calibrate, woods, rules), torch: false, dusk: 0, moon: false };
}

/** Put a frame on the stage: the lights, the light left in the sky, and
 *  whoever is out there. The view starts where the frame points. */
function applyFrame(frame) {
    look.set(frame.yaw, frame.pitch);
    // On the whole view: a frame is composed for it.
    look.zoomTo(1);
    // Being pointed somewhere is not the visitor turning.
    state.lastView = { yaw: look.state.yaw, pitch: look.state.pitch };
    stage.setTorch(frame.torch, frame.dim);
    stage.setFlare(frame.flare);
    flareView.update(frame.flare ? { age: rules.flare.light + 1 } : null);
    stage.setFlash(frame.flash ? 1 : 0, rules.flash.bearing);
    storm.reset();
    stage.setCloud(0);
    stage.setMoon(frame.moon !== false);
    stage.setFill(qa.fill);
    stage.setDusk(frame.dusk || 0);
    stage.setMorning(0);
    // Nobody is burning in a frame that is put up (pyre.js).
    state.pyre = null;
    if (pyreView) pyreView.clear();
    watchers.place(frame.figures);
    watchers.glint(null);
}

/** The eyes of whoever is standing in a frame held for a look, by the same
 *  rule as a night's: what light too weak to hold them is on them now. */
function shineStaged(lit) {
    if (!rules.play.shine || !staged || !staged.figures.length) return;
    const L = lightFrom(lit, rules);
    watchers.glint(staged.figures.map((figure) => figureShineWith(figure, figureLightWith(figure, L, rules, woods), L, rules, woods)));
}

/** Throw sparks up off the fire, or from where a stick has come down. */
function spark(count, at = null) {
    const F = rules.fire.at;
    emberView.burst(at ? { x: at[0], y: at[1] + 0.04, z: at[2] } : { x: F.x, y: F.y, z: F.z }, count);
}

/** Whether there is a night on the stage: under way, paused, or ended and
 *  still to be looked at. */
function inNight() {
    return night !== null && ['playing', 'paused', 'ending', 'over'].includes(state.phase);
}

/** How well the fire is fed, whatever is on the stage. Nothing at all once
 *  a lost night's lights have gone out. */
function fuelNow() {
    if (!inNight()) return staged.fuel;
    return state.lightsOut ? 0 : night.fire.fuel;
}

/** What the rule of light needs to know about this frame. */
function lightNow() {
    const view = { yaw: look.state.yaw, pitch: look.state.pitch };
    if (inNight()) {
        const lit = lightState(night, view, rules);
        // A lost night's last second: every light out but the glimpse.
        return state.lightsOut
            ? { ...lit, torch: state.torchShare > 0, fuel: 0, brands: [], sway: state.face ? state.face.sway : null, flare: 0, sky: 0 } : lit;
    }
    return {
        ...view,
        torch: staged.torch,
        fuel: staged.fuel,
        dip: board.drawn,
        flare: staged.flare,
        sky: staged.flash ? rules.flash.level : 0,
        // A frame of its face has the beam leaned onto it (the share's
        // picture, finale.js `faceFrame`).
        ...(staged.sway ? { sway: staged.sway } : {})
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
    const find = (type) => events.find((event) => event.type === type);
    if (find('won')) return W.won;
    if (find('dark')) return W.dark;
    // The fright, first: each of these is the thing to know this moment.
    // One that has hold of the visitor is said with what to do about it.
    if (find('grabbed')) return state.mobile ? W.grabbed.touch : W.grabbed.desktop;
    const up = find('burst');
    for (const type of ['freed', 'blackout', 'raps', 'relit', 'pack', 'twins', 'gutter', 'found', 'rush', 'burst', 'falter', 'steady', 'hush', 'rekindled']) {
        if (!find(type)) continue;
        // (Set alight by a stick, it may be behind the visitor: said so.)
        return type === 'burst' && up.by === 'stick' ? W.lit : W[type];
    }
    const lit = find('flare-lit');
    if (lit) return `${W.flare.lit} ${outThere(lit.seen, W)}`;
    const refused = find('refused');
    if (refused && refused.of === 'flare') return W.flare[refused.why] || '';
    if (find('driven')) return W.flare.driven;
    if (find('flare-out')) return W.flare.out;
    const fed = find('fed');
    if (fed && fed.slow) return W.slow;
    if (fed) return fed.logs <= 0 ? W.last : W.fed;
    if (find('fire-out')) return W.out;
    if (find('fire-low')) return W.low;
    if (find('first-light')) return W.dawn;
    if (find('landed')) return W.thrown;
    if (refused && refused.why === 'low') return W.tooLow;
    if (refused && refused.why === 'many') return W.tooMany;
    if (find('spent')) return W.spent;
    const stroke = find('stroke');
    if (stroke) return `${W.stroke} ${outThere(stroke.seen, W)}`;
    const told = weatherWords(events);
    if (told) return told;
    const hour = find('hour');
    if (hour) return hourWords(hour.hour, W);
    if (find('held') && state.seconds - state.saidAt >= rules.cues.every) return W.held;
    return '';
}

/** What to say of the weather from this frame's events, or nothing: the
 *  first gust of the night, the rain coming on, and the rain stopping. */
function weatherWords(events) {
    const W = rules.words.status;
    const rain = events.find((event) => event.type === 'rain');
    if (rain) return rain.on ? W.rain : W.dry;
    return !state.windTold && events.some((event) => event.type === 'gust') ? W.wind : '';
}

/**
 * Whether the first flare is worth telling of now: the lesson had, one to
 * light, and one of them near enough to want it.
 */
function flareWanted() {
    return rules.play.flares && lesson.step === 'done' && !flareRefusal(night)
        && nearestOf(night.figures) <= rules.lesson.flareWithin;
}

/**
 * A kind met for the first time is explained, once, on whatever night that
 * is: the words, or nothing. What has been met is kept (store.js), so a
 * visitor is told each thing one time and not every night.
 */
function tipWords(events) {
    const T = rules.words.tips;
    const S = state.settings;
    let words = '';
    if (!S.metSmall && events.some((event) => event.type === 'arrived' && event.kind === 'small')) {
        S.metSmall = true;
        words = T.small;
    } else if (!S.metGiant && events.some((event) => event.type === 'arrived' && event.kind === 'giant')) {
        S.metGiant = true;
        words = T.giant;
    } else if (!S.metKnock && events.some((event) => event.type === 'call')) {
        S.metKnock = true;
        words = T.knock;
    } else if (!S.metFlare && flareWanted()) {
        S.metFlare = true;
        words = state.mobile ? T.flare.touch : T.flare.desktop;
    } else if (!S.metFalter && events.some((event) => event.type === 'falter')) {
        // (A visitor being taught has the lesson's own line for it.)
        S.metFalter = true;
        words = lesson.step === 'done' ? T.falter : '';
        if (!words) saveSettings();
    } else if (!S.metRun && events.some((event) => event.type === 'rush')) {
        S.metRun = true;
        words = T.run;
    } else if (!S.metBlackout && events.some((event) => event.type === 'raps')) {
        S.metBlackout = true;
        words = T.blackout;
    } else if (!S.metFight && night.strain && lesson.step === 'done' && events.some((event) => event.type === 'flicker' && event.off)) {
        // THEY FIGHT THE LIGHT, the first time it is seen (night.js
        // `strain`): what the flicker is, and that it is not the
        // flashlight failing.
        S.metFight = true;
        words = T.fight;
    } else if (!S.metFar && state.staredFor >= rules.lesson.farAfter && lesson.step === 'done') {
        S.metFar = true;
        words = T.far;
    }
    if (words) saveSettings();
    return words;
}

/** The lens as it is this frame: the frame's own, narrowed by the zoom. In
 *  degrees, top to bottom. */
function fovNow(aspect) {
    return zoomedFov(fovFor(aspect, rules.lens), look ? look.state.zoomNow : 1);
}

/** Where one of them is on the screen, as shares of the frame: its chest,
 *  so a ring drawn there leaves its face to be seen. (Its chest WHERE ITS
 *  POSE HAS IT: one squatting by the seat has it under a meter up.) */
function figureOnScreen(figure, view) {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const eye = { x: 0, y: rules.seat.eyeHeight, z: 0 };
    const chest = figurePlace(figure, 0, rules.figure.points.shoulder * 0.8, rules);
    return screenSpot(chest, eye, view, fovNow(aspect), aspect);
}

/**
 * THE VISITOR'S OWN ARM (Steve, 2026-12-23: "For user's with a custom
 * avatar, could we use their avatar as the player?"). Whoever has saved an
 * avatar on /avatar/ puts the log on with its arm: its skin, its sleeve,
 * whatever it wears on its arms, and the hand it leads with. Whoever has
 * not sees the arm this scene always had, and downloads nothing for this:
 * the avatar's module is fetched only when one is saved (shared cameo-1.0.0
 * `loadSaved`), after the scene is up, and anything going wrong on the way
 * is the same as nothing saved. NOTHING IS KEPT OR SENT: it is read from
 * this browser's own storage, where the avatar page put it.
 *
 * (A local address can ask for the scene's own arm, or for either side:
 * qa.js `?arm=`.)
 */
function dressHand() {
    if (!handView || qa.arm === 'own') return;
    const side = qa.arm === 'left' || qa.arm === 'right' ? qa.arm : null;
    if (side) handView.dress(null, side);
    loadSaved().then((saved) => {
        if (!saved || !handView) return;
        handView.dress(saved.kit.armOf(saved.avatar), side);
    }).catch(() => {});
}

/** The events at which the figures' view has something to redraw. */
const REDRAWN = Object.freeze(['step', 'arrived', 'turned', 'gone', 'burst']);

/** The sounds a look behind turns toward. */
const SIDED = Object.freeze(['step', 'knock', 'breath', 'call', 'rush', 'raps', 'slam']);

/** The line about the fire, for its seconds, or none. */
function setNotice(words) {
    state.notice = words || '';
    state.noticeFor = words ? rules.lesson.noticeFor : 0;
}

/** Where the dial is on the screen, as shares of the frame: on the fire. */
function fireOnScreen(view) {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const eye = { x: 0, y: rules.seat.eyeHeight, z: 0 };
    const F = rules.fire.at;
    const over = { x: F.x, y: F.y + rules.fuel.feed.ring, z: F.z };
    return screenSpot(over, eye, view, fovNow(aspect), aspect);
}

/** How much of the night has gone, 0 to 1: nothing until the dark. */
function nightShare() {
    return Math.max(0, Math.min(1, night.darkTime / levelOf(rules, night.level).dark));
}

/** The hour over the view: none at dusk, and to the ten minutes after, so
 *  it is a clock and not a stopwatch. */
function clockNow() {
    return night.phase === 'dusk' || night.phase === 'falling' ? null : clockAt(night, rules);
}

const NO_CUES = Object.freeze({ glints: Object.freeze({}), caption: '' });

/** One frame of a night under way. */
function playNight(delta) {
    const view = { yaw: look.state.yaw, pitch: look.state.pitch };
    // Looking behind is look.js's own. A burning stick is thrown, and a
    // flare lit, the moment it is asked for.
    const presses = look.takePresses();
    const events = presses.brand ? throwStick(night, view, rules, woods) : [];
    if (presses.flare) for (const event of lightFlare(night, rules)) events.push(event);
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const input = {
        ...view, act: look.state.act, still: state.still,
        // How bright the sky is this frame, and how wide the picture is.
        flash: storm.sync(delta),
        half: Math.atan(Math.tan(fovNow(aspect) * DEG / 2) * aspect)
    };
    for (const event of advanceNight(night, input, delta, rules, woods)) events.push(event);
    // ONE OF THEM HAS HOLD OF THE VISITOR, and it is not the end (night.js
    // `grab`). The night has stopped for it, and what is seen is the face.
    const taken = events.find((event) => event.type === 'grabbed');
    if (taken) beginFace(false, taken.id);
    if (events.some((event) => event.type === 'freed')) endFace();
    // It is shaken off, or it is not (finale.js `struggleAt`).
    if (state.face && night.grab) stepStruggle();
    const stroke = events.find((event) => event.type === 'stroke');
    if (stroke) storm.strike(stroke);
    if (qa.flare || qa.flash) holdLights(view);
    // WITH ONE OF THEM IN THE VISITOR'S FACE THERE IS ONE THING TO READ, and
    // it is what to do about it (hud.js `setShake`). The lesson waits, and
    // so does whatever the fire had to say: neither is drawn over the
    // struggle, and neither's seconds are spent while it cannot be read.
    const struggling = Boolean(state.face);
    if (!struggling) {
        stepLesson(lesson, {
            turned: state.turned, held: anyHeld(night), events, stare: rules.play.stare, brands: rules.play.brands
        }, delta, rules.lesson);
    }
    // The lesson is had once, and that is kept (store.js).
    if (lesson.step === 'done' && night.lesson && !state.settings.taught) {
        state.settings.taught = true;
        saveSettings();
    }

    // The last light going, and at the other end of the night the first
    // light coming: the same gray.
    stage.setDusk(Math.max(1 - night.dark, night.dawn));
    if (!state.face) {
        // The beam, drawn in onto one that is burning (light.js `focusOf`).
        stage.setTorch(night.torch, 1, night.focus);
        stepBurning(events, delta);
    }
    // The pile is the count: a log on the fire is a log off it.
    if (events.some((event) => event.type === 'fed')) {
        woodsView.setLogs(night.fire.logs);
        state.fed = true;
    }
    // A stick pulled out of the fire, and one coming down.
    for (const event of events) {
        if (event.type === 'thrown') spark(rules.fire.embers.sparks.stick);
        if (event.type === 'landed') spark(rules.fire.embers.sparks.stick, event.at);
        // The tent, shaken, is seen to shake.
        if (event.type === 'shake') state.shakeAt = state.seconds;
    }
    // How long the flashlight has been on one too far off to wear down.
    state.staredFor = farNow(night) ? state.staredFor + delta : 0;

    const listener = listenerNow();
    if (audio.isOn()) audio.play(hear(hearing, events, listener, rules.sound, { time: night.time, fire: fireSpot() }));

    const seen = stepCues(cues, events, listener, delta, rules.cues, rules.words.cues);
    hud.setCues(state.settings.cues ? seen : NO_CUES);
    // A look behind turns toward the side the last sound came from. (Not
    // a step going away: that one is no longer the thing to find.)
    for (const event of events) {
        if (!event.at || !SIDED.includes(event.type) || event.away) continue;
        look.setSide(bearingFrom(event.at, listener) < 0 ? -1 : 1);
    }
    // A kind met for the first time is explained once, to the eye (the
    // notice, below) and to a screen reader (the status line).
    const tip = tipWords(events);
    // The status line is a screen reader's, whatever is shown to the eye.
    // A tip is said once ever, so it is owed until it has been said: what
    // happened this frame goes first, and the tip follows it.
    if (tip) state.tipOwed = tip;
    const first = statusWords(events);
    const words = first || state.tipOwed || seen.say;
    if (!first) state.tipOwed = '';
    if (words) {
        state.saidAt = state.seconds;
        hud.say(words);
    }
    const clock = clockNow();
    // "Dusk" until there is an hour, so the chip is there from the start.
    // (The night's clock is stopped while one of them has hold, and the
    // HUD is put away: nothing is written to it.)
    if (!struggling) hud.setClock(clock === null ? rules.words.clock.dusk : clockWords(clock, 10), nightShare());

    // The lesson's line, or how to get the mouse back if it was let go and
    // the night went on.
    const missed = look.state.act && !onFire(view, rules);
    let prompt = struggling ? '' : promptFor(lesson, deviceNow(), rules.words, { missed });
    if (!prompt && !struggling && !state.mobile && look.canLock() && state.wasLocked && !look.state.locked) prompt = rules.words.look.again;
    state.prompt = prompt;
    hud.setPrompt(prompt);

    // WHAT THE FIRE IS DOING, SAID WHERE IT CAN BE READ. The status line
    // has these words for a screen reader. The eye had nothing but the
    // fire itself, and a visitor who does not yet know what the fire is
    // for cannot read that. A log going on answers it, and it waits its
    // turn behind the lesson's own line.
    const S = rules.words.status;
    if (events.some((event) => event.type === 'fire-out')) setNotice(S.out);
    else if (events.some((event) => event.type === 'fire-low')) setNotice(S.low);
    if (events.some((event) => event.type === 'fed')) setNotice('');
    // A stick that could not be thrown is answered where it can be read.
    // What a grab cost, said where it can be read. And what an hour has
    // brought, each time: a pack, a pair, the wind at the fire.
    if (events.some((event) => event.type === 'freed')) setNotice(rules.words.tips.freed);
    for (const type of ['pack', 'twins', 'gutter']) {
        if (events.some((event) => event.type === type)) setNotice(S[type]);
    }
    const refused = events.find((event) => event.type === 'refused');
    if (refused && refused.of === 'flare') setNotice(S.flare[refused.why]);
    else if (refused && refused.why === 'low') setNotice(S.tooLow);
    else if (refused && refused.why === 'many') setNotice(S.tooMany);
    // A stick may go out behind the visitor, so that is written too,
    // unless something that matters more is being read.
    if (!state.notice && events.some((event) => event.type === 'spent')) setNotice(S.spent);
    // Each act's weather is told of as it comes: what it is, and what it
    // does. (And then the wind is not told of again.)
    // THE WIND IS TOLD OF ONCE, AND IT IS TOLD (2026-12-23). The first gust
    // used to be the telling of it whether or not there was room for the
    // words, so a pack that came in with that gust had its line read and
    // the wind was never explained at all. A gust that comes while
    // something else is being read is not the telling: the next one is.
    const told = weatherWords(events);
    if (told && !state.notice) setNotice(told);
    if (tip) setNotice(tip);
    if (state.notice === S.wind) state.windTold = true;
    if (state.notice && !prompt && !struggling) {
        state.noticeFor -= delta;
        if (state.noticeFor <= 0) setNotice('');
    }
    hud.setNotice(prompt || struggling ? '' : state.notice);

    // THE RING ON THE FIRE: there, empty, whenever a log can go on from
    // this view and none of it would be wasted, and filling while it does.
    // Not while looking is still being taught, one thing at a time.
    const fire = night.fire;
    // PUTTING A LOG ON IS DONE ON THE WHOLE VIEW. The arm is drawn for
    // that lens: zoomed in, the hand and the log are off the picture.
    if (fire.feed > 0) look.zoomTo(1, true);
    const ready = canFeed(fire, view, rules);
    const invite = ready && lesson.step !== 'look' && hasRoom(fire, rules.fuel);
    hud.setFeed(fire.feed, {
        ready, invite, words: rules.words.feed.ring,
        spot: fire.feed > 0 || invite ? fireOnScreen(view) : null
    });
    // THE RING ON ONE OF THEM: on the one a hold would burn, with the word
    // for it, and closing as it burns. It stays through the moment's dark
    // of one fighting the light (night.js `ringed`).
    const ring = ringed(night);
    hud.setStare(ring ? 1 - ring.figure.will : 0, ring ? figureOnScreen(ring.figure, view) : null, {
        words: rules.words.press.ring, held: Boolean(ring && ring.held)
    });
    hud.setThrow(rules.play.brands && !refusal(night.brands, night.fire, rules));
    hud.setFlares(rules.play.flares ? night.flares : null, { ready: !flareRefusal(night) });

    if (night.phase === 'won' || night.phase === 'lost') endNight();
}

/**
 * THE FIGURES IN THE WOODS, AND THE ONES GOING UP (2026-12-20, evening).
 * One that is burned in the night (`burst`: by the flashlight, or by a
 * stick) is gone from the night that moment. It is drawn for a second and
 * a quarter more, where it stood and as it stood, with the morning's fire
 * on it (pyre.js, config `scare.pyre`): flames up its length, sparks off
 * it, black, thin, and gone. NOTHING OF IT MOVES, and it lights nothing:
 * a lamp the rule does not count would show the others stepping in it.
 */
function stepBurning(events, delta = 0) {
    const B = { ...rules.ending.won.burn, ...rules.scare.pyre };
    let changed = events.some((event) => REDRAWN.includes(event.type));
    for (const event of events) {
        if (event.type !== 'burst') continue;
        state.burning.push({
            figure: {
                x: event.at[0], z: event.at[2], pose: event.pose, leg: event.leg, seed: event.seed, size: event.size, away: event.away,
                make: event.make, up: event.up || 0
            },
            at: state.seconds, thrown: 0
        });
    }
    const burns = state.burning.map((one) => burnAt(state.seconds - one.at, 0, B));
    if (burns.some((burn) => burn.over)) {
        state.burning = state.burning.filter((one, i) => !burns[i].over);
        changed = true;
    }
    const going = state.burning.map((one) => ({ one, burn: burnAt(state.seconds - one.at, 0, B) }));
    const here = standing(night);
    if (changed) watchers.place([...here, ...going.map(({ one }) => one.figure)]);
    if (going.length) watchers.burn([...here.map(() => null), ...going.map(({ burn }) => burn)]);
    // The eyes of one that is burning dim as it goes, and one in flames
    // has none.
    watchers.glint([...glints(night), ...going.map(() => 0)]);
    // And they come on with a step, in the dark (watcherview.js `lurch`).
    watchers.lurch(delta, [...heldNow(night), ...going.map(() => true)]);
    state.flames = pyreView.update(state.seconds, going.map(({ one, burn }) => ({ ...one.figure, flame: burn.flame })), { still: state.still });
    for (const { one, burn } of going) {
        const high = rules.figure.height * (one.figure.size > 0 ? one.figure.size : 1) * standOf(one.figure.pose);
        const due = sparksBy(burn.since, B);
        if (due <= one.thrown) continue;
        // Sparks off the length of it, a different height each time.
        emberView.burst({ x: one.figure.x, y: high * (0.25 + 0.5 * ((due * 0.381) % 1)), z: one.figure.z }, due - one.thrown);
        one.thrown = due;
    }
}

/**
 * ONE OF THEM HAS HOLD OF THE VISITOR, one frame (night.js `grab`, finale.js
 * `struggleAt`). In the dark it is stood where the next flash will find
 * it: nearer as the time runs out, and held back by as much as it has been
 * shaken. What to do is written over it, with a bar that fills.
 */
function stepStruggle() {
    const F = state.face;
    const G = rules.scare.grab;
    const E = rules.ending.face;
    const g = night.grab;
    const A = struggleAt(g.age, G, E, { glimpse: F.glimpse });
    if (A.stage >= 0 && A.stage !== F.staged && !A.lit) stageFace(A.stage, struggleFrame(struggleNear(g, G, E), E));
    const share = A.lit && F.staged === A.flash ? F.dim : 0;
    state.torchShare = share;
    stage.setTorch(share > 0, share);
    if (A.shriek && !F.shrieked) {
        F.shrieked = true;
        if (hears()) audio.play([cueOf('shriek', null, listenerNow(), rules.sound)]);
    }
    setVeil(A.veil);
    hud.setShake(Math.min(1, g.shake), state.mobile ? rules.words.shake.touch : rules.words.shake.desktop);
}

/** A night held under a flare, or under a stroke of lightning at its
 *  height, from the moment it is dark (`?flare`, `?flash`, qa.js). The
 *  flare is one over and above the night's own. */
function holdLights(view) {
    if (night.phase !== 'dark') return;
    if (qa.flare && rules.play.flares && !night.flare) {
        night.flares += 1;
        for (const event of lightFlare(night, rules)) hud.say(statusWords([event]));
    }
    if (qa.flash && storm.state().held === null) {
        storm.hold(rules.lightning.attackSeconds, { bearing: view.yaw - 0.25, side: -1 });
    }
}

/** Begin a night from the top: dusk, and the lesson for a visitor who has
 *  not had it. */
function startNight() {
    // Whatever was made of the last night to hand on goes with it.
    releaseShare();
    // This night's seed, and a new one for the night after it.
    const seed = state.nextSeed;
    state.nextSeed = freshSeed();
    const L = levelOf(rules, state.level);
    const K = rules.arc.clock;
    // A local address may begin the dark part way through, to reach an
    // ending in a minute. That is not a night to be taught on.
    const parts = partsOf(L, rules.arc, rules.weather);
    let from = qa.clock !== null ? (qa.clock - K.from) / (K.to - K.from) * L.dark : 0;
    if (qa.act !== null) from = [0, parts.wind, parts.storm][qa.act - 1];
    const teach = qa.lesson && qa.clock === null && qa.act === null && !state.settings.taught;
    night = createNight(rules, state.level, { seed, lesson: teach, from, fuel: qa.fuel, scare: qa.scare });
    lesson = createLesson({ skip: !teach });
    cues = createCues();
    hearing = createHearing();
    state.turned = 0;
    state.prompt = '';
    setNotice('');
    hud.setNotice('');
    state.checking = false;
    state.result = null;
    state.record = null;
    state.share = '';
    state.endedFor = 0;
    state.tipOwed = '';
    state.windTold = false;
    state.fed = false;
    state.loss = null;
    state.lightsOut = false;
    state.torchShare = 1;
    state.face = null;
    state.burning = [];
    state.flames = 0;
    if (pyreView) pyreView.clear();
    hud.setShake(null);
    look.setStruggle(false);
    state.shakeAt = -Infinity;
    state.staredFor = 0;
    popAt = 0;
    beatAt = 0;
    staged = welcomeFrame();
    applyFrame(staged);
    // Nobody is out there yet.
    watchers.place(standing(night));
    if (handView) handView.reset();
    emberView.clear();
    woodsView.setLogs(night.fire.logs);
    setVeil(false);
    state.phase = 'playing';
    showCard(null);
    hud.show(true);
    hud.setSound(audio.isOn());
    syncSilence();
    // The press that began it is the gesture a browser wants before it
    // hands over the mouse.
    if (!state.mobile) look.lock();
    last = performance.now();
}

/** Begin, listening the way the sound row says. The press is the gesture a
 *  browser needs before it will make a sound. */
function begin() {
    if (state.phase !== 'welcome' || state.card !== 'welcome') return;
    const mode = state.sound;
    if (mode !== 'none') state.listen = mode;
    state.mode = mode;
    audio.setMode(mode);
    startNight();
}

/** The sound, off or on again: the button, or M. The press is the gesture a
 *  browser wants, so a night begun in silence can be given its sound. */
function toggleSound() {
    if (!inNight()) return;
    const on = !audio.isOn();
    state.mode = on ? state.listen : 'none';
    audio.setMode(state.mode);
    hud.setSound(on);
    hud.say(on ? rules.words.status.soundOn : rules.words.status.soundOff);
}

/** Stop the night, or let it go on. */
function setPaused(on) {
    if (on) {
        if (state.phase !== 'playing') return;
        state.phase = 'paused';
        state.pausedAt = state.seconds;
        hud.show(false);
        setText('pause-words', pauseWords(clockNow(), rules.words.pause));
        showCard('pause');
        // The mouse is the visitor's again, for the card.
        releaseMouse();
    } else {
        if (state.phase !== 'paused') return;
        state.phase = 'playing';
        state.back = null;
        showCard(null);
        hud.show(true);
        if (!state.mobile) look.lock();
        last = performance.now();
    }
    syncSilence();
}

// ---- The end of a night ---------------------------------------------------------

/**
 * The night has just ended, and from here it is staged (finale.js). WON:
 * nothing changes but that they are held, the day comes up over them, and
 * the visitor keeps the view to look. LOST: every sound stops at once and
 * the picture runs on, for just under a second. The card follows either
 * (`stepEnding`).
 */
function endNight() {
    state.phase = 'ending';
    state.endedFor = 0;
    state.result = resultOf(night, { yaw: look.state.yaw }, clockAt(night, rules));
    // The longest night is kept, and the card is told whether this was it.
    state.record = store.recordNight(night.level, state.result.minutes);
    // Nothing is written over the last of it: not the hour, not a button
    // that would no longer do anything. (The status line has just said how
    // it ended, and that is a screen reader's whether the rest shows or not.)
    state.prompt = '';
    hud.setPrompt('');
    setNotice('');
    hud.setNotice('');
    hud.setCues(NO_CUES);
    hud.show(false);
    // Whatever was burning in the night is done with: a morning's fires
    // are the morning's own (`stepPyre`), and a lost night has none.
    state.burning = [];
    pyreView.clear();
    watchers.burn(null);
    // One that had hold of the visitor and was not shaken off. They have
    // just watched it come, so what is left to show is the last of it.
    const held = state.face;
    hud.setShake(null);
    look.setStruggle(false);
    if (!state.result.won) {
        // The view is no longer the visitor's. The glimpse is a flash, and
        // is not shown to one who asks for less motion: for them the
        // picture fades instead, from the moment the lights go.
        look.reset();
        state.loss = {
            glimpse: !state.still, knocked: false, at: night.caught ? night.caught.at : [0, 0, 0],
            // Whether it had hold of them first, and was not shaken off.
            // (Every light went out when it took hold, and the switch was
            // heard then: neither happens a second time.)
            held: Boolean(held), out: Boolean(held),
            // Where the visitor was looking, for a video of it (the share).
            // (One that had hold has had the view since: it is where they
            // were looking when it took hold.)
            view: held ? { yaw: held.view.yaw, pitch: held.view.pitch } : { yaw: look.state.yaw, pitch: look.state.pitch }
        };
        if (el.veil) el.veil.style.setProperty('--nm-fade', `${state.loss.glimpse ? 0.05 : rules.ending.lost.fade}s`);
        if (audio) audio.cut();
        // THE FACE, for a visitor who is shown it (finale.js `faceAt`). One
        // who asks for less motion has the old quiet ending: the lights
        // go, the picture fades, and there is one knock in the dark.
        const E = rules.ending.face;
        const skip = held ? E.frames[E.frames.length - 1].at - E.struggle.last : 0;
        if (state.loss.glimpse) beginFace(true, night.caught ? night.caught.id : null, { skip, from: held });
        else state.face = null;
    }
    syncSilence();
}

/**
 * ONE OF THEM HAS REACHED THE SEAT, and from here it is staged (finale.js
 * `faceAt`): every light out and every sound stopped, and then it is shown
 * three times, nearer each time. `over` is whether the night is (the loss)
 * or it will be thrown off (a grab). A visitor who asks for less motion is
 * shown none of it, and for them a grab is a moment of dark.
 */
function beginFace(over, id, { skip = 0, from = null } = {}) {
    const one = night.figures.find((figure) => figure.id === id) || null;
    state.face = {
        over, glimpse: !state.still, id, size: from ? from.size : (one ? one.size : 1),
        // Which of the carvings it is: one whose head hangs has its face
        // somewhere else (finale.js `faceFrame`).
        make: one ? one.make : null,
        // (One that had hold of the visitor and is now the end of the
        // night is shown from where the struggle had the view, `from`,
        // and from the last of its frames, `skip` seconds in.)
        view: from ? from.view : { yaw: look.state.yaw, pitch: look.state.pitch },
        staged: -1, aim: from ? from.aim : null, sway: from ? from.sway : null, dim: 0, shrieked: false, cut: false, skip
    };
    // Whatever was burning out there is not seen again.
    state.burning = [];
    pyreView.clear();
    // Until it is over, a touch anywhere is a press (look.js).
    look.setStruggle(!over);
    state.lightsOut = true;
    state.torchShare = 0;
    stage.setTorch(false, 0);
    storm.reset();
    // Nothing is left to see by: not a spark, and nobody's eyes.
    emberView.clear();
    watchers.glint(null);
    // The view is not the visitor's until it is over.
    look.reset();
    hud.setCues(NO_CUES);
    hud.show(false);
    if (el.veil) el.veil.style.setProperty('--nm-fade', `${state.face.glimpse ? 0.05 : rules.ending.lost.fade}s`);
    if (audio) audio.cut();
    if (hears()) audio.play([cueOf('click', null, listenerNow(), rules.sound)]);
}

/** The shape of a picture `aspect` wide for its height, as a face is
 *  fitted to it (finale.js `faceFrame`): the tangents of half its width
 *  and half its height, with no zoom. */
function pictureOf(aspect) {
    const up = Math.tan(fovFor(aspect, rules.lens) * Math.PI / 360);
    return { across: up * aspect, up };
}

/** Stand it where the next flash will find it, and turn the view and the
 *  flashlight to its face. ALWAYS IN THE DARK, so neither is seen to move. */
function stageFace(index, frame = rules.ending.face.frames[index]) {
    const F = state.face;
    const G = faceFrame(F.view, rules, F.size, frame, F.make, pictureOf(window.innerWidth / Math.max(1, window.innerHeight)));
    F.staged = index;
    F.aim = { yaw: G.yaw, pitch: G.pitch };
    F.sway = G.sway;
    F.dim = G.dim;
    look.set(G.yaw, G.pitch);
    // On the lens each frame is aimed for.
    look.zoomTo(G.zoom);
    stage.setZoom(G.zoom);
    state.lastView = { yaw: look.state.yaw, pitch: look.state.pitch };
    // Everyone where they stood, but the one at the seat.
    const here = night.figures.filter((figure) => figure.state !== 'waiting');
    watchers.place(standing(night).map((figure, i) => (
        here[i].id === F.id ? { ...figure, ...G.figure, leg: null, away: false } : figure
    )));
}

/** The face, `t` seconds after it reached the seat. Returns what is true
 *  of that moment (finale.js `faceAt`). */
function stepFace(t) {
    const F = state.face;
    const E = rules.ending.face;
    const A = faceAt(t + (F.skip || 0), E, { glimpse: F.glimpse, over: F.over });
    if (A.stage >= 0 && A.stage !== F.staged && A.frame < 0) stageFace(A.stage);
    // As bright as its size is far (finale.js `faceFrame`).
    const share = A.frame >= 0 ? F.dim : 0;
    state.torchShare = share;
    stage.setTorch(share > 0, share);
    // IT IS HEARD FROM THE FIRST OF IT TO THE BLACK, and cut dead there.
    if (A.shriek && !F.shrieked) {
        F.shrieked = true;
        if (hears()) audio.play([cueOf('shriek', null, listenerNow(), rules.sound)]);
    }
    if (F.shrieked && !A.shriek && !F.cut) {
        F.cut = true;
        if (audio) audio.cut();
    }
    // (In a video of it the black is the video's own, and the page's is
    // down over the whole of its making.)
    if (!state.clip) setVeil(A.veil);
    return A;
}

/** It has been thrown off, in the dark, and the night goes on: the lights
 *  are back, the view is the visitor's, and whoever is left is where the
 *  night has them. */
function endFace() {
    state.face = null;
    state.lightsOut = false;
    state.torchShare = 1;
    stage.setTorch(night.torch, 1);
    setVeil(false);
    hud.setShake(null);
    look.setStruggle(false);
    look.zoomTo(1);
    stage.setZoom(1);
    watchers.place(standing(night));
    watchers.glint(glints(night));
    hud.show(true);
    state.lastView = { yaw: look.state.yaw, pitch: look.state.pitch };
    if (audio && audio.isOn()) audio.play([cueOf('click', null, listenerNow(), rules.sound)]);
}

/** The lights of a lost night go out and the flashlight's switch is heard,
 *  for a visitor who asks for less motion: nothing is shown after it. (One
 *  who does not is shown the face, `beginFace`.) */
function lightsOut() {
    state.loss.out = true;
    state.lightsOut = true;
    storm.reset();
    // Nothing is left to see by: not a spark, and nobody's eyes.
    emberView.clear();
    watchers.glint(null);
    if (audio && audio.isOn()) audio.play([cueOf('click', null, listenerNow(), rules.sound)]);
    state.loss.at = night.caught ? [night.caught.at[0], rules.seat.eyeHeight, night.caught.at[2]] : [0, rules.seat.eyeHeight, 0];
}

/** The most of a lost night's last seconds that one frame may play: a
 *  thirtieth of a second. THE GLIMPSE IS A THIRD OF A SECOND LONG, and a
 *  slow frame that stepped over it would leave a visitor with a click, a
 *  knock and nothing seen. So the loss plays out frame by frame, a little
 *  slower on a page that is struggling, and whole on every one. */
const LOSS_FRAME = 1 / 30;

/** The moments after a night ends, until its card. A morning can be left
 *  sooner, by pressing the action. */
function stepEnding(delta) {
    const E = rules.ending;
    state.endedFor += state.result.won ? delta : Math.min(delta, LOSS_FRAME);
    // A local address may stop it at its height, to be looked at (`&hold`).
    if (qa.hold) state.endedFor = Math.min(state.endedFor, heldAt());
    // A stroke that was fading goes on fading, however the night ended.
    night.flash = storm.sync(delta);
    if (state.result.won) {
        // Whatever was still in the air dies away under the morning.
        settleNight(night, delta, rules);
        const M = morningAt(state.endedFor, E.won, { pressed: look.state.act && !qa.hold });
        stage.setMorning(M.rise);
        stepPyre(state.endedFor);
        // It is light enough to hold them, so their eyes go out with the
        // first of it.
        watchers.glint(glints(night).map((level) => level * Math.max(0, 1 - M.rise * 4)));
        if (M.card) showEnd();
        return;
    }
    // THE FACE, and then the card.
    if (state.face) {
        if (stepFace(state.endedFor).card) showEnd();
        return;
    }
    const L = lossAt(state.endedFor, E.lost, { glimpse: false });
    if (!L.lights && !state.loss.out) lightsOut();
    const torch = state.loss.held ? 0 : L.torch;
    state.torchShare = torch;
    stage.setTorch(torch > 0, torch);
    if (L.knock && !state.loss.knocked) {
        state.loss.knocked = true;
        if (audio && audio.isOn()) audio.play([cueOf('rap', state.loss.at, listenerNow(), rules.sound)]);
    }
    // (One that had hold of a visitor who is shown no flash has had the
    // picture black since it took hold, and it stays black: it is not
    // brought back for a moment to be faded out again.)
    setVeil(L.veil || state.loss.held);
    if (L.card) showEnd();
}

/**
 * THE SUN ON THEM (pyre.js), `t` seconds into a morning. Every one of them
 * that was standing at first light burns where it stands, one after
 * another from the middle of the view outward: fire on it, sparks off it,
 * the crack of one going to pieces, a lamp where the nearest two burn, and
 * then it is black, thin, and gone. Nothing of one moves.
 */
function stepPyre(t) {
    const B = rules.ending.won.burn;
    if (!state.pyre) {
        const here = standing(night);
        state.pyre = { here, places: burnOrder(here, look.state.yaw), thrown: here.map(() => 0), flames: 0, lamps: [], lit: 0, over: false };
    }
    const P = state.pyre;
    const burns = P.here.map((figure, i) => burnAt(t, P.places[i], B));
    watchers.burn(burns);
    P.flames = pyreView.update(state.seconds, P.here.map((figure, i) => ({ ...figure, flame: burns[i].flame })), { still: state.still });
    const lamps = [];
    burns.forEach((burn, i) => {
        const figure = P.here[i];
        const high = rules.figure.height * (figure.size > 0 ? figure.size : 1) * standOf(figure.pose);
        const due = sparksBy(burn.since, B);
        if (due > P.thrown[i]) {
            // As it catches it is heard, as one broken in the firelight is.
            if (P.thrown[i] === 0 && hears()) {
                audio.play([cueOf('split', [figure.x, high * 0.6, figure.z], listenerNow(), rules.sound)]);
            }
            // Sparks off the length of it, a different height each time.
            emberView.burst({ x: figure.x, y: high * (0.25 + 0.5 * ((due * 0.381) % 1)), z: figure.z }, due - P.thrown[i]);
            P.thrown[i] = due;
        }
        if (burn.flame > 0) {
            lamps.push({ x: figure.x, y: high * 0.5, z: figure.z, intensity: B.light * burn.flame, range: Math.hypot(figure.x, figure.z) });
        }
    });
    P.lamps = lamps.sort((a, b) => a.range - b.range);
    P.lit = burns.filter((burn) => burn.lit).length;
    P.over = burns.every((burn) => burn.over);
}

/** The moment an ending is held at: the morning with its fires at their
 *  height (the second of them alight and the first still burning), or the
 *  middle of the glimpse (and for a visitor who is shown none, the last of
 *  the light). */
function heldAt() {
    const E = rules.ending;
    if (state.result.won) return E.won.burn.from + E.won.burn.gap + E.won.burn.flame * 0.55;
    const last = E.face.frames[E.face.frames.length - 1];
    // (One that was not shaken off is shown from the last of its frames.)
    const skip = state.face ? state.face.skip || 0 : 0;
    return state.loss.glimpse ? (last.at + last.till) / 2 - skip : E.lost.quiet - 0.01;
}

/** The end card, with this night's words. */
function showEnd() {
    state.phase = 'over';
    const L = levelOf(rules, night.level);
    const told = endWords(state.result, state.record, L.name, rules.words.end, rules.arc.clock.to);
    state.share = told.share;
    setText('end-eyebrow', L.name);
    setText('end-title', told.title);
    setText('end-words', told.words);
    setText('end-best', told.best, true);
    showCard('end');
    releaseMouse();
    syncSilence();
}

/** From the end card back to the welcome, to choose another night. */
function toWelcome() {
    if (state.phase !== 'over') return;
    releaseShare();
    night = null;
    lesson = null;
    cues = null;
    hearing = null;
    state.result = null;
    state.record = null;
    state.loss = null;
    state.lightsOut = false;
    state.torchShare = 1;
    state.face = null;
    state.shakeAt = -Infinity;
    if (handView) handView.reset();
    emberView.clear();
    setVeil(false);
    staged = welcomeFrame();
    applyFrame(staged);
    state.phase = 'welcome';
    refreshWelcome();
    hud.show(false);
    showCard('welcome');
    syncSilence();
}


// ---- The night, handed on (the share card, postcard.js) ------------------------

/** The one a picture or a video is of: the one that reached the seat, or
 *  on a morning the nearest of them left standing. `{ id, size, seed }`,
 *  and one of the ordinary kind when nobody was left at all. */
function faceOf() {
    const here = night.figures.filter((figure) => figure.state !== 'waiting');
    let one = night.caught ? here.find((figure) => figure.id === night.caught.id) || null : null;
    if (!one) {
        for (const figure of here) {
            if (!one || Math.hypot(figure.x, figure.z) < Math.hypot(one.x, one.z)) one = figure;
        }
    }
    return { id: one ? one.id : null, size: one && one.size > 0 ? one.size : 1, seed: one ? one.seed : 1009, make: one ? one.make : null };
}

/** How wide the visitor's view is for its height: what a picture and a
 *  video of it are turned to match. */
function viewAspect() {
    const aspect = window.innerWidth / window.innerHeight;
    return aspect > 0 && Number.isFinite(aspect) ? aspect : 1;
}

/** Where the visitor was looking as the night ended. */
function lastView() {
    if (state.face) return state.face.view;
    if (state.loss && state.loss.view) return state.loss.view;
    return { yaw: look.state.yaw, pitch: look.state.pitch };
}

/**
 * The frame a picture is of (finale.js `faceFrame`, the config's
 * `share.picture.frame`): one of the frames its face is shown in, lit as
 * that frame is and aimed as it is. A lost night's is the last and nearest
 * of them. A morning's is the first, one of them lunging two meters off:
 * A VISITOR WHO WON HAS NEVER HAD IT IN THEIR FACE, and their own picture
 * is not where they find out what that looks like.
 */
function pictureFrame(size) {
    const who = faceOf();
    const index = rules.share.picture.frame[state.result.won ? 'won' : 'lost'];
    const aspect = size.width / size.height;
    // Up out of the words that go across the picture's foot.
    const G = frameClear(
        faceFrame(lastView(), rules, who.size, rules.ending.face.frames[index], who.make, pictureOf(aspect)),
        clearOf(size.width, size.height),
        (zoom) => zoomedFov(fovFor(aspect, rules.lens), zoom)
    );
    return {
        name: 'share', yaw: G.yaw, pitch: G.pitch, fuel: 0, torch: true, dim: G.dim, sway: G.sway, zoom: G.zoom,
        flare: false, flash: false, dusk: 0,
        figures: [{ ...G.figure, leg: null, seed: who.seed, size: who.size, make: who.make, away: false }]
    };
}

/** What the end of this night left on the stage, to be put back when a
 *  picture or a video has borrowed it (`restoreEnd`). */
function keepEnd() {
    return {
        staged, phase: state.phase, view: { yaw: look.state.yaw, pitch: look.state.pitch }, zoom: look.state.zoom,
        face: state.face, pyre: state.pyre, lightsOut: state.lightsOut, torchShare: state.torchShare, endedFor: state.endedFor
    };
}

/** The stage as the end of this night left it: the view, the lights, the
 *  day if there was one, whoever was standing or had burned, and the black
 *  of a night that was lost. */
function restoreEnd(kept) {
    stage.frameAs(null);
    staged = kept.staged;
    state.phase = kept.phase;
    state.face = kept.face;
    state.lightsOut = kept.lightsOut;
    state.torchShare = kept.torchShare;
    state.endedFor = kept.endedFor;
    look.set(kept.view.yaw, kept.view.pitch);
    look.zoomTo(kept.zoom);
    stage.setZoom(look.state.zoomNow);
    state.lastView = { yaw: look.state.yaw, pitch: look.state.pitch };
    stage.setDusk(Math.max(1 - night.dark, night.dawn));
    emberView.clear();
    pyreView.clear();
    watchers.place(standing(night));
    watchers.glint(null);
    state.pyre = kept.pyre;
    if (state.result.won) {
        stage.setTorch(night.torch, 1);
        stage.setMorning(morningAt(state.endedFor, rules.ending.won).rise);
        // Whoever had burned is still gone.
        if (state.pyre) stepPyre(state.endedFor);
    } else {
        stage.setTorch(false, 0);
        stage.setMorning(0);
    }
    if (el.veil) el.veil.style.setProperty('--nm-fade', '0s');
    setVeil(!state.result.won);
}

/** Draw `shot` (a frame, as `applyFrame` takes one) at `size`, and copy it
 *  onto `g`. THE NIGHT'S OWN STAGE IS BORROWED FOR IT, in one go with
 *  nothing shown in between, and the caller puts it back (`restoreEnd`). */
function shoot(shot, size, g) {
    staged = shot;
    // A frame held for a look: nothing of the night is read while it is up.
    state.phase = 'looking';
    state.face = null;
    state.lightsOut = false;
    emberView.clear();
    applyFrame(shot);
    look.zoomTo(shot.zoom || 1);
    stage.frameAs(size);
    frame(0);
    g.drawImage(el.canvas, 0, 0, size.width, size.height);
}

/** Put the share card's words where they are read, and say the ones a
 *  screen reader should hear. */
function shareSays(words, aloud = false) {
    setText('share-progress', words);
    if (aloud) setText('share-status', words);
}

/** Which of the picture's and the video's buttons is the filled one, and
 *  what each says: `video` is 'none' (this browser makes none), 'make',
 *  or 'made'. Exactly one is filled, so the thing to do next is the first
 *  thing read: the video once there is one, and before that the video for
 *  a night that was lost (which is the one worth sending) and the picture
 *  for a morning. */
function shareButtons() {
    const S = state.shared;
    const W = rules.words.share;
    const picture = el['share-picture-btn'];
    const video = el['share-video-btn'];
    if (!S || !picture || !video) return;
    const busy = Boolean(state.clip);
    const made = Boolean(S.clip);
    const can = S.video !== 'none';
    const first = made || (can && !state.result.won) || !S.canvas ? 'video' : 'picture';
    picture.textContent = canShareFiles('image/jpeg') ? W.picture.share : W.picture.save;
    picture.classList.toggle('hidden', !S.canvas);
    video.textContent = made ? (canShareFiles(S.clip.blob.type) ? W.video.share : W.video.save) : W.video.make;
    video.classList.toggle('hidden', !can);
    for (const [button, filled] of [[picture, first === 'picture'], [video, first === 'video']]) {
        button.classList.toggle('nm-primary', filled);
        button.classList.toggle('nm-quiet', !filled);
        button.disabled = busy;
    }
    if (el['share-link-btn']) el['share-link-btn'].disabled = busy;
}

/** The button a visitor is put on when the share card opens, or when a
 *  video is done: the filled one. */
function shareFocus() {
    for (const id of ['share-video-btn', 'share-picture-btn', 'share-link-btn']) {
        const button = el[id];
        if (button && button.classList.contains('nm-primary') && !button.classList.contains('hidden')) return id;
    }
    return 'share-link-btn';
}

/** Show the picture in the share card. */
function showPicture() {
    const S = state.shared;
    const node = el['share-stage'];
    if (!S || !node) return;
    node.textContent = '';
    if (S.canvas) node.appendChild(S.canvas);
}

/**
 * THE END CARD'S SHARE: open the share card, with a picture of this night
 * made there and then (config `share`). The scene is put up as the picture
 * has it, drawn once at the picture's size, copied, written on, and put
 * back, all before the browser next shows anything. The JPEG is pressed at
 * once, AHEAD OF THE PRESS THAT SHARES IT: a phone opens its share sheet
 * only straight from a press, and pressing a JPEG takes a moment.
 */
function openShare() {
    if (state.phase !== 'over' || !state.result || !night) return;
    if (state.shared) {
        // The same night's card again, with whatever was made for it.
        shareButtons();
        showCard('share', shareFocus());
        return;
    }
    const W = rules.words.share;
    const words = cardWords(state.result, levelOf(rules, night.level).name, W, rules.site.title, rules.share.url);
    const size = sizeFor(viewAspect(), rules.share.picture);
    const mime = canRecord(window) ? pickMime((type) => window.MediaRecorder.isTypeSupported(type)) : '';
    const S = {
        words, size, canvas: null, blob: null, url: '', wait: null, clip: null, mime, video: mime ? 'make' : 'none',
        name: fileName(rules.share.file, state.result, 'jpg')
    };
    state.shared = S;
    const canvas = document.createElement('canvas');
    canvas.width = size.width;
    canvas.height = size.height;
    const g = canvas.getContext ? canvas.getContext('2d') : null;
    if (g) {
        const kept = keepEnd();
        try {
            shoot(pictureFrame(size), size, g);
            drawCard(g, size.width, size.height, words);
            canvas.setAttribute('role', 'img');
            canvas.setAttribute('aria-label', seenWords(state.result, words, W));
            S.canvas = canvas;
        } catch (e) {
            S.canvas = null;
        }
        restoreEnd(kept);
        // The page's own picture again, before anything is shown.
        frame(0);
    }
    if (S.canvas) {
        S.wait = new Promise((resolve) => {
            try {
                if (canvas.toBlob) canvas.toBlob((blob) => resolve(blob || null), 'image/jpeg', rules.share.picture.quality);
                else resolve(null);
            } catch (e) {
                resolve(null);
            }
        }).then((blob) => {
            S.blob = blob;
            return blob;
        });
    }
    showPicture();
    setText('share-status', '');
    shareSays(S.canvas ? W.ready : W.noPicture);
    shareButtons();
    showCard('share', shareFocus());
}

/** Hand a file on: the share sheet, or the downloads where there is none.
 *  `kept` holds the file's address once it has one, so it is made once.
 *  THE MESSAGE IT GOES IN CARRIES THE PAGE'S ADDRESS after the night's
 *  sentence: the address written on a picture cannot be pressed, and
 *  whoever is sent one wants somewhere to go. */
async function handOn(blob, name, kept) {
    const W = rules.words.share;
    const how = await shareFile(blob, name, { title: rules.site.title, text: `${state.share} ${shareUrl()}` });
    if (how === 'unavailable') {
        if (!kept.url) kept.url = URL.createObjectURL(blob);
        saveFile(kept.url, name);
        setText('share-status', W.saved);
    } else if (how === 'shared') {
        setText('share-status', W.shared);
    }
    return how;
}

/** Share the picture, or save it. */
async function sharePicture() {
    const S = state.shared;
    if (!S || !S.canvas || state.clip) return;
    const blob = S.blob || await S.wait;
    if (state.shared !== S) return;
    if (!blob) {
        setText('share-status', rules.words.share.noPicture);
        return;
    }
    await handOn(blob, S.name, S);
}

/** The video's button: make one, or hand on the one that is made. */
function pressVideo() {
    const S = state.shared;
    if (!S || state.clip) return;
    if (S.clip) handOn(S.clip.blob, S.clip.name, S.clip);
    else makeClip();
}

/**
 * MAKE A VIDEO OF THE NIGHT (postcard.js `clipPlan`): the stage is
 * borrowed and the night's last moments are played on it again, at the
 * video's size and on the video's own clock, while every frame drawn is
 * copied to a canvas of the video's own with its words over it, and that
 * canvas and the night's sound are recorded (the shared recorder part).
 *
 * The page's own picture is black for as long as it takes: what is seen of
 * it is the video's canvas in the card. A visitor who asks for less motion
 * is shown none of it being made, only told how long is left.
 */
function makeClip() {
    const S = state.shared;
    const W = rules.words.share;
    if (!S || state.clip || state.phase !== 'over' || !S.mime) return;
    const K = rules.share.clip;
    const size = sizeFor(viewAspect(), K);
    const out = document.createElement('canvas');
    out.width = size.width;
    out.height = size.height;
    out.setAttribute('aria-hidden', 'true');
    const g = out.getContext ? out.getContext('2d') : null;
    if (!g) {
        S.video = 'none';
        shareButtons();
        shareSays(W.noVideo, true);
        return;
    }
    const kept = keepEnd();
    const count = state.result.won ? standing(night).length : 0;
    // THE SOUND IS TAPED WHATEVER THE SPEAKERS ARE DOING (audio.js `tape`).
    const sound = audio ? audio.tape(true) : null;
    const tracks = sound && sound.getAudioTracks ? sound.getAudioTracks() : [];
    state.clip = {
        owner: S, plan: clipPlan(state.result, count, rules.ending, K), t: 0, g, out, size, kept, who: faceOf(),
        view: lastView(), part: '', black: false, share: 0, done: false, shown: -1, rec: null, sound: tracks.length > 0
    };
    if (el.veil) el.veil.style.setProperty('--nm-fade', '0s');
    setVeil(true);
    stage.frameAs(size);
    const node = el['share-stage'];
    if (node) {
        // Less motion: recorded over the picture, unseen.
        out.classList.toggle('is-unseen', state.still);
        if (!state.still) node.textContent = '';
        node.appendChild(out);
    }
    setText('share-status', '');
    shareButtons();
    // Nothing is left to press but Done, which stops it.
    if (el['share-done-btn'] && el['share-done-btn'].focus) el['share-done-btn'].focus();
    // THE FIRST FRAME IS PAINTED BEFORE THE CANVAS IS CAPTURED (the shared
    // recorder part's note): a message makes a video's picture from its
    // first frame, and a canvas nothing has drawn on records as black.
    frame(0);
    let rec;
    try {
        const stream = out.captureStream(K.fps);
        for (const track of tracks) stream.addTrack(track);
        rec = startRecording(stream, S.mime, { bitrate: state.mobile ? K.mobileBitrate : K.bitrate, win: window });
    } catch (e) {
        S.video = 'none';
        stopClip(W.noVideo);
        return;
    }
    const clip = state.clip;
    clip.rec = rec;
    setText('share-status', fill(W.making, { seconds: secondsWords(clip.plan.total) }));
    rec.done.then((blob) => clipMade(clip, blob)).catch(() => {
        if (state.shared !== S || clip.cancelled) return;
        S.video = 'none';
        if (state.clip === clip) stopClip(W.noVideo);
        else {
            showPicture();
            shareButtons();
            shareSays(W.noVideo, true);
        }
    });
}

/** The camp as it was before it ended, for a lost night's video: the
 *  visitor's last view, the flashlight on, and everyone where they stood
 *  but the one that was at the seat. */
function stageLead(c) {
    state.face = null;
    state.lightsOut = false;
    state.torchShare = 1;
    look.set(c.view.yaw, c.view.pitch);
    look.zoomTo(1);
    state.lastView = { yaw: look.state.yaw, pitch: look.state.pitch };
    stage.setTorch(true, 1);
    stage.setMorning(0);
    stage.setDusk(Math.max(1 - night.dark, night.dawn));
    const here = night.figures.filter((figure) => figure.state !== 'waiting');
    watchers.place(standing(night).filter((figure, i) => here[i].id !== c.who.id));
    watchers.glint(null);
}

/** The camp at first light, for a morning's video, looking at the first of
 *  them the sun will reach: the one nearest where it comes up. */
function stageDawn(c) {
    state.face = null;
    state.lightsOut = false;
    state.torchShare = 1;
    state.pyre = null;
    pyreView.clear();
    emberView.clear();
    const here = standing(night);
    const sun = rules.night.morning.sun.bearing;
    const first = here[burnOrder(here, sun).indexOf(0)];
    look.set(first ? Math.atan2(first.x, -first.z) : sun, rules.share.clip.up);
    look.zoomTo(1);
    state.lastView = { yaw: look.state.yaw, pitch: look.state.pitch };
    stage.setTorch(night.torch, 1);
    watchers.place(here);
    watchers.glint(null);
    c.view = { yaw: look.state.yaw, pitch: look.state.pitch };
}

/** One frame of a video being made: the stage as its moment has it
 *  (postcard.js `clipAt`). What happened is played by the same code that
 *  played it for the visitor: `stepFace`, and `stepPyre`. */
function stepClip(delta) {
    const c = state.clip;
    c.t += delta;
    const M = clipAt(c.t, c.plan);
    const entered = M.part !== c.part;
    c.part = M.part;
    c.share = M.words;
    c.done = M.done;
    if (c.plan.kind === 'won') {
        if (entered && M.part === 'burn') stageDawn(c);
        // The day comes up and they burn, and the words come over a camp
        // with nobody in it.
        state.endedFor = c.t;
        stage.setMorning(morningAt(c.t, rules.ending.won).rise);
        stepPyre(c.t);
        return;
    }
    if (M.part === 'lead') {
        if (entered) stageLead(c);
        return;
    }
    if (M.part === 'face') {
        if (entered) {
            beginFace(true, c.who.id);
            // It is in the video whether or not this visitor was shown it:
            // whoever is sent this has asked for nothing less.
            state.face.glimpse = true;
        }
        c.black = stepFace(M.at).veil;
        return;
    }
    c.black = true;
}

/** The frame just drawn, copied onto the video's canvas with its words:
 *  the scene's name while something is happening, nothing at all over its
 *  face, and the two sentences at the end. */
function paintClip() {
    const c = state.clip;
    const W = rules.words.share;
    const { width, height } = c.size;
    c.g.drawImage(el.canvas, 0, 0, width, height);
    if (c.part === 'slate') drawCard(c.g, width, height, c.owner.words, { alpha: c.share, black: c.black });
    else if (c.part === 'face') drawCard(c.g, width, height, c.owner.words, { alpha: 0, black: c.black });
    else drawCard(c.g, width, height, c.owner.words, { only: 'title' });
    const left = secondsLeft(c.t, c.plan);
    if (left !== c.shown) {
        c.shown = left;
        setText('share-progress', left > 0 ? fill(W.making, { seconds: secondsWords(left) }) : W.finishing);
    }
    if (c.done) endClip();
}

/** The last frame is in: stop the tape and the recorder, and give the
 *  stage back. The file arrives a moment later (`clipMade`). */
function endClip() {
    const c = state.clip;
    state.clip = null;
    if (audio) audio.tape(false);
    restoreEnd(c.kept);
    syncSilence();
    try { c.rec.recorder.stop(); } catch (e) { /* already stopped */ }
}

/** Stop a video that is being made, and say why: Done was pressed, the
 *  page was put away, or this browser could not make one after all. */
function stopClip(words = '') {
    const c = state.clip;
    if (!c) return;
    c.cancelled = true;
    state.clip = null;
    if (audio) audio.tape(false);
    restoreEnd(c.kept);
    syncSilence();
    if (c.rec) {
        try { c.rec.recorder.stop(); } catch (e) { /* already stopped */ }
    }
    showPicture();
    shareButtons();
    shareSays(words || (c.owner.canvas ? rules.words.share.ready : ''), Boolean(words));
}

/** The video is made: play it in the card, ready to share or save. */
function clipMade(c, blob) {
    const S = c.owner;
    if (state.shared !== S || c.cancelled) return;
    const W = rules.words.share;
    if (!blob || !blob.size) {
        S.video = 'none';
        showPicture();
        shareButtons();
        shareSays(W.noVideo, true);
        return;
    }
    const video = document.createElement('video');
    S.clip = {
        blob, url: URL.createObjectURL(blob), name: fileName(rules.share.file, state.result, extensionOf(blob.type || S.mime)),
        seconds: Math.round(c.plan.total), sound: c.sound, player: video
    };
    S.video = 'made';
    video.src = S.clip.url;
    video.muted = true;
    video.loop = true;
    video.controls = true;
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.setAttribute('aria-label', W.clipSeen);
    // Less motion: the video waits for its own play button.
    video.autoplay = !state.still;
    const node = el['share-stage'];
    if (node) {
        node.textContent = '';
        node.appendChild(video);
    }
    if (!state.still && typeof video.play === 'function') {
        const playing = video.play();
        if (playing && typeof playing.catch === 'function') playing.catch(() => {});
    }
    shareButtons();
    shareSays(fill(S.clip.sound ? W.made : W.madeSilent, { seconds: secondsWords(S.clip.seconds) }), true);
    if (state.card === 'share') {
        const button = el[shareFocus()];
        if (button && button.focus) button.focus();
    }
}

/** Done: back to the end card, with whatever was made kept for this
 *  night. A video still being made is stopped. */
function closeShare() {
    if (state.card !== 'share') return;
    stopClip();
    // A video left playing is not left playing behind the end card.
    const player = state.shared && state.shared.clip ? state.shared.clip.player : null;
    if (player && typeof player.pause === 'function') player.pause();
    showCard('end', 'end-share-btn');
}

/** Let go of everything made for a night that is being left: the picture,
 *  the video and the addresses the browser gave them. */
function releaseShare() {
    stopClip();
    const S = state.shared;
    if (!S) return;
    for (const one of [S, S.clip]) {
        if (one && one.url) URL.revokeObjectURL(one.url);
    }
    if (el['share-stage']) el['share-stage'].textContent = '';
    state.shared = null;
}

// ---- What is kept: the night chosen, and the settings ---------------------------

function saveSettings() {
    if (store) store.setSettings(state.settings);
}

/** Give the settings to everything that reads them. */
function applySettings() {
    look.configure({ speed: state.settings.speed, invert: state.settings.invert });
    if (audio) audio.setVolume(state.settings.volume);
    stage.setBrightness(qa.brightness !== null ? qa.brightness : state.settings.brightness);
}

/** The welcome card as this visitor finds it: the night they chose last,
 *  what that night is like, their longest one so far, and how they have
 *  said they will listen. */
function refreshWelcome() {
    const L = levelOf(rules, state.level);
    for (const level of LEVELS) {
        if (el[`level-${level}`]) el[`level-${level}`].checked = level === state.level;
    }
    for (const sound of SOUNDS) {
        if (el[`sound-${sound}`]) el[`sound-${sound}`].checked = sound === state.sound;
    }
    setText('level-help', L.note);
    setText('welcome-best', welcomeWords(store.bests()[state.level], L.name, rules.words.welcome, rules.arc.clock.to), true);
    // The pile behind the card is that night's.
    if (state.phase === 'welcome' || state.phase === 'loading') woodsView.setLogs(L.logs);
}

/** Choose a night, and remember the choice. */
function setLevel(level) {
    if (!LEVELS.includes(level) || state.phase !== 'welcome') return;
    state.level = level;
    store.setLevel(level);
    refreshWelcome();
}

/** Choose how the next night is listened to: with speakers, with
 *  headphones, or not at all. For this visit only. */
function setSound(sound) {
    if (!SOUNDS.includes(sound) || state.phase !== 'welcome') return;
    state.sound = sound;
    refreshWelcome();
}

/** The volume as the card shows it and as the slider says it: "55%", and
 *  not "0.55". */
function showVolume() {
    const words = `${Math.round(state.settings.volume * 100)}%`;
    setText('volume-value', words);
    if (el.volume) el.volume.setAttribute('aria-valuetext', words);
}

/** The settings card's controls, as the settings stand. */
function syncSettingsCard() {
    const S = state.settings;
    if (el.brightness) el.brightness.value = String(qa.brightness !== null ? qa.brightness : S.brightness);
    if (el.volume) el.volume.value = String(S.volume);
    showVolume();
    if (el['look-speed']) el['look-speed'].value = String(S.speed);
    if (el['invert-look']) el['invert-look'].checked = S.invert;
    if (el['show-cues']) el['show-cues'].checked = S.cues;
    if (el['play-score']) el['play-score'].checked = S.score;
    if (el['teach-again']) el['teach-again'].checked = !S.taught;
    setText('forget-status', '');
}

/** The settings, or how to play ('settings', 'help'): from the welcome or
 *  from the pause, and back again. */
function openSide(name) {
    if (!SIDE_CARDS.includes(name)) return;
    // (The walk has one card of its own, and says when this may be opened.)
    if (!walk && state.card !== 'welcome' && state.card !== 'pause') return;
    state.back = state.card;
    if (name === 'settings') syncSettingsCard();
    showCard(name);
}

/** Back to the card it was opened from, with the focus on the button that
 *  opened it. */
function closeSide() {
    if (!SIDE_CARDS.includes(state.card)) return;
    // The night the slider was judged by does not outlast its card.
    setChecking(false);
    const side = state.card;
    if (walk) {
        showCard(null);
        walk.back(side);
        return;
    }
    const back = state.back || 'welcome';
    state.back = null;
    showCard(back, `${back}-${side}-btn`);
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
    });
    on('look-speed', 'change', saveSettings);
    on('invert-look', 'change', () => {
        state.settings.invert = Boolean(el['invert-look'].checked);
        applySettings();
        saveSettings();
    });
    on('show-cues', 'change', () => {
        state.settings.cues = Boolean(el['show-cues'].checked);
        saveSettings();
    });
    // The score is read each frame (`frameSound`), so there is nothing to
    // apply: it is gone, or back, as the box is changed.
    on('play-score', 'change', () => {
        state.settings.score = Boolean(el['play-score'].checked);
        saveSettings();
    });
    on('teach-again', 'change', () => {
        state.settings.taught = !el['teach-again'].checked;
        // The whole of it again: the kinds are explained as they are met.
        if (!state.settings.taught) {
            state.settings.metSmall = false;
            state.settings.metGiant = false;
            state.settings.metKnock = false;
            state.settings.metFlare = false;
        }
        saveSettings();
    });
    on('forget-btn', 'click', () => {
        store.forgetBests();
        setText('forget-status', rules.words.settings.forgot);
        refreshWelcome();
    });
    for (const side of SIDE_CARDS) {
        on(`${side}-done-btn`, 'click', closeSide);
        on(`welcome-${side}-btn`, 'click', () => openSide(side));
        on(`pause-${side}-btn`, 'click', () => openSide(side));
    }
    for (const level of LEVELS) {
        on(`level-${level}`, 'change', () => { if (el[`level-${level}`].checked) setLevel(level); });
    }
    for (const sound of SOUNDS) {
        on(`sound-${sound}`, 'change', () => { if (el[`sound-${sound}`].checked) setSound(sound); });
    }
}

// ---- The brightness check -------------------------------------------------------

/**
 * Show the night the slider is judged by, or put the card back.
 *
 * THE SLIDER IS IN THE SETTINGS (2026-12-20), which open from two places.
 * From the welcome there is no night yet, so one with nothing lit is staged
 * behind the card, and the dusk comes back after. From the pause the night
 * the visitor stopped is already there, and it is the best thing to judge
 * by: it is the one they could not see. Nothing is staged over it, and
 * nothing of it moves.
 */
function setChecking(on) {
    if (checkTimer !== null) {
        clearTimeout(checkTimer);
        checkTimer = null;
    }
    const checking = Boolean(on) && state.card === 'settings' && (Boolean(walk) || state.phase === 'welcome' || state.phase === 'paused');
    if (checking === state.checking) return;
    state.checking = checking;
    if (el['settings-card']) el['settings-card'].classList.toggle('is-checking', checking);
    if (state.phase !== 'welcome') return;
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
    slider.step = String(B.step);
    slider.value = String(qa.brightness !== null ? qa.brightness : state.settings.brightness);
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

// ---- The sound ------------------------------------------------------------------

/** The weather this frame, for the flames, the leaves, the rain, the stars
 *  and the bed: the night's, or on the sound board whatever it has asked
 *  for. `{ wind, gust, rain, cloud }`. */
function skyNow() {
    if (inNight()) return { ...night.weather, gust: night.gust };
    return { wind: board.wind, gust: board.gusts ? board.gusts.share : 0, rain: board.rain, cloud: 0 };
}

/** How far a knock has the fire down this moment, 0 to 1 of its circle. */
function drawnNow() {
    // A knock, or every light having been put out (night.js `snuff`).
    return inNight() && !state.lightsOut ? 1 - (1 - night.drawn) * (1 - night.snuff) : board.drawn;
}

/** How much of the woods' own sound is withheld, 0 to 1: a silence that
 *  one of the night's pieces has made (night.js `stillness`). */
function stillNow() {
    return state.phase === 'playing' && night ? night.stillness : 0;
}

/** The sound board's own wind: gusts on the page's clock, as the night's
 *  are on the dark's. And its own knock, drawing the fire down. */
function blowBoard(delta) {
    const G = rules.weather.gusts;
    if (!board.gusts) board.gusts = { ...createGusts(1, G, state.seconds), share: 0 };
    board.gusts.share = board.wind > 0 ? stepGusts(board.gusts, state.seconds, delta, G).share : 0;
    board.drawn = drawnAt(state.seconds - board.drawAt, rules.watch.caller.draw);
}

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
    // With one of them in the visitor's face there is nothing but it.
    const quiet = lostQuiet() || Boolean(state.face);
    const air = skyNow();
    // A SILENCE takes the wind, the rain and the insects, and leaves the
    // fire, which is the visitor's own.
    const heard = 1 - stillNow();
    audio.bed({
        fuel, wind: air.wind * heard, gust: air.gust, rain: air.rain * heard, drawn: drawnNow(), off: board.off || quiet, sudden: quiet,
        hush: state.phase === 'playing' ? Math.max(hushNow(night, rules), stillNow()) : 0
    });
    // THE SCORE (2026-12-23): a high note for how much there is to dread
    // and a low one for how deep the night is. It is a played night's and
    // nothing else's, a silence takes it as it takes the wind, and a
    // visitor who has turned it off hears none of it. (The sound board
    // plays it by hand, to be judged alone.)
    const playing = state.phase === 'playing';
    audio.score(board.score ? { ...board.score, off: board.score.off || quiet, sudden: quiet } : {
        dread: playing ? dreadNow(night, rules) : 0,
        depth: playing ? depthNow(night, rules) : 0,
        heard,
        off: !playing || quiet || !state.settings.score,
        sudden: quiet
    });
    if (!audio.hears()) {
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
        if (popAt > 0 && !board.off && !quiet && fuel > 0) audio.play([cueOf('pop', fireSpot(), listenerNow(), S)]);
        popAt = nextPop(state.seconds, fuel, Math.random, S.bed.fire.pops);
    }
    // THE VISITOR'S HEART, with one of them close (night.js says when).
    if (state.phase === 'playing' && night.heart && !state.face) {
        if (state.seconds >= beatAt) {
            const heart = heartOf(nearestOf(night.figures), S.heart);
            audio.play([cueOf('heart', null, listenerNow(), S, { level: heart.level })]);
            beatAt = state.seconds + heart.every;
        }
    } else {
        beatAt = 0;
    }
    if (board.pending.length) {
        const due = board.pending.filter((one) => one.at <= state.seconds);
        if (due.length) {
            board.pending = board.pending.filter((one) => one.at > state.seconds);
            audio.play(due.map((one) => cueOf(one.voice, one.spot, listenerNow(), S)));
            if (due.some((one) => one.draws)) board.drawAt = state.seconds;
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
    const { installBoard, boardSpot, boardSequence, PLACED, WALKED } = await import('./board.min.js');
    installBoard({
        doc: document,
        mode: audio.mode(),
        // (The walk's own first, for whoever has asked for those.)
        placed: qa.walk ? [...WALKED, ...PLACED] : PLACED,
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
                board.pending.push({ at: state.seconds + one.after, voice: one.voice, spot: one.at, draws: Boolean(one.draws) });
            }
        },
        onScore(score) {
            audio.wake();
            board.score = score;
        },
        onBed(bed) {
            audio.wake();
            board.off = bed.off;
            board.wind = bed.wind;
            board.rain = bed.rain;
            // The fire that is heard is the fire that is drawn.
            staged.fuel = bed.fuel;
        }
    });
}

/**
 * Three figures to choose between (`?figure=1`, `2` or `3`, stranger.js),
 * each far off, close, and face to face, in the camp as it is lit in a
 * night. Fetched only when asked for, so no visitor ever downloads it.
 */
async function installFigures() {
    const { createStrangerView, installStrangerPanel, NAMES, LOOKS } = await import('./strangerview.min.js');
    const { bearing, fuel } = rules.qa.figure;
    const clear = bearing * DEG + clearTurn(bearing * DEG, LOOKS[0].range, woods, rules, { yaw: bearing * DEG, pitch: 0 });
    const strangers = createStrangerView(stage.scene, rules, { bearing: clear });
    const show = (kind, name) => {
        staged = { ...stageProof(rules.qa.home, woods, rules, qa), fuel: qa.fuel === null ? fuel : qa.fuel, ...strangers.show(kind, name) };
        applyFrame(staged);
    };
    const kind = NAMES[qa.figure];
    show(kind, LOOKS[0].name);
    installStrangerPanel({ doc: document, kind, look: LOOKS[0].name, onPick: show });
}

// ---- The frame ------------------------------------------------------------------

/** One frame: the view turns, the night goes on, the fire shimmers, the
 *  air drifts. */
export function frame(delta) {
    state.seconds += delta;
    if (walk) {
        walk.frame(delta);
        if (stats) updateStats(delta);
        return;
    }
    look.update(delta);
    // With one of them in the visitor's face the view is on it, and stays.
    if (state.face && state.face.aim) look.set(state.face.aim.yaw, state.face.aim.pitch);
    // HOW FAR THE VIEW HAS TURNED SINCE THE LAST FRAME, not just in this
    // one: a mouse and a finger turn it between frames, as their events
    // arrive, and only the keys turn it here.
    const was = state.lastView;
    state.turned += Math.abs(wrapYaw(look.state.yaw - was.yaw)) + Math.abs(look.state.pitch - was.pitch);
    state.lastView = { yaw: look.state.yaw, pitch: look.state.pitch };
    aimCamera(stage.camera, look.state.yaw, look.state.pitch);
    stage.setZoom(look.state.zoomNow);
    if (state.phase === 'playing') playNight(delta);
    else if (state.phase === 'ending') stepEnding(delta);
    // A video being made of a night that is over (the share card).
    else if (state.clip) stepClip(delta);
    if (qa.board) blowBoard(delta);
    const fuel = fuelNow();
    const weather = skyNow();
    // THE LIGHT, from the one record the rule reads: the fire and any gust
    // drawing it in, the lean of an unsteady hand, each burning stick where
    // it lies, a flare, and the lightning at this frame's own level.
    const lit = lightNow();
    const shimmer = fireView.update(state.seconds, fuel, { still: state.still, gust: weather.gust, drawn: drawnNow() });
    // The same wind is in the branches, and has the clouds before it.
    woodsView.blow(delta, weather, { still: state.still });
    stage.blowClouds(delta, weather.wind, { still: state.still });
    shakeTent();
    stage.setFire(fuel, { shimmer, dip: lit.dip || 0 });
    stage.setSway(lit.sway);
    if (inNight()) {
        stage.setFlare(lit.flare);
        flareView.update(state.lightsOut ? null : night.flare);
        stage.setFlash(state.lightsOut ? 0 : storm.state().level, storm.bearing());
        stage.setCloud(weather.cloud);
    }
    if (!inNight()) shineStaged(lit);
    // Each burning stick's lamp, and on a morning the nearest of them that
    // are burning in whatever lamps are left over (pyre.js).
    const lamps = lightFrom(lit, rules).brands;
    stage.setBrands(state.pyre && state.pyre.lamps.length ? [...lamps, ...state.pyre.lamps].slice(0, rules.brand.most) : lamps);
    brandView.update(inNight() && !state.lightsOut ? night.brands : [], state.seconds, { still: state.still });
    if (handView) handView.update(delta, { feed: state.phase === 'playing' ? night.fire.feed : 0, fed: state.fed, fuel: fuel * (1 - drawnNow()) });
    // THE LOG COMES DOWN, and the fire is seen to take it. (With no hand
    // to throw it, it is there as soon as it is on.)
    if (handView ? handView.state.landed : state.fed) {
        fireView.land(state.seconds);
        spark(rules.fire.embers.sparks.log);
    }
    state.fed = false;
    state.embers = emberView.update(state.seconds, delta, { fuel, gust: weather.gust, drawn: drawnNow(), still: state.still });
    state.bats = batsNow();
    state.motes = air.update(state.seconds, lit, { still: state.still, rain: weather.rain, gust: weather.gust, delta, bats: state.bats });
    frameSound();
    hud.update(delta);
    stage.draw(delta);
    // The frame just drawn is the video's next, with its words over it.
    if (state.clip) paintClip();
    if (stats) updateStats(delta);
}

/** How many of the bats are out, 0 to 1 (config `air.bats`): all of them
 *  from dusk to first light, on the welcome too, and none once the day is
 *  coming up. (The rain, and a visitor who asks for less motion, are
 *  air.js `batsOut`'s.) */
function batsNow() {
    if (state.phase === 'looking') return 0;
    if (inNight() && state.result && state.result.won) {
        return Math.max(0, 1 - morningAt(state.endedFor, rules.ending.won).rise * 3);
    }
    return 1;
}

/** The tent, shaken (config `scare.lure`): a shudder across it that dies
 *  away. Not for a visitor who asks for less motion, who has the sound and
 *  its words. */
function shakeTent() {
    const tent = woodsView.tent;
    if (!tent || !woods.tent) return;
    const U = rules.scare.lure;
    const since = state.seconds - state.shakeAt;
    const k = !state.still && since >= 0 && since < U.shake ? Math.sin(since * 46) * (1 - since / U.shake) * U.throw : 0;
    // How far it is thrown this frame, in meters, for the page's record.
    state.shake = k;
    tent.position.set(woods.tent.across.x * k, 0, woods.tent.across.z * k);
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

const IDS = ['game-canvas', 'veil', 'welcome-card', 'pause-card', 'settings-card', 'help-card', 'end-card', 'brightness',
    'begin-btn', 'welcome-best', 'welcome-help-btn', 'welcome-settings-btn',
    'walk-help-card', 'walk-help-done-btn', 'walk-share-card', 'walk-share-title', 'walk-share-stage', 'walk-share-status',
    'walk-share-video-btn', 'walk-share-picture-btn', 'walk-share-link-btn', 'walk-share-avatar', 'walk-share-done-btn',
    'level-easy', 'level-medium', 'level-hard', 'level-help', 'welcome-home-link',
    'sound-speakers', 'sound-headphones', 'sound-none', 'help-done-btn',
    'pause-words', 'resume-btn', 'restart-btn', 'pause-help-btn', 'pause-settings-btn', 'pause-home-link',
    'volume', 'volume-value', 'sound-btn', 'look-speed', 'invert-look', 'show-cues', 'play-score', 'teach-again', 'forget-btn', 'forget-status', 'settings-done-btn',
    'end-eyebrow', 'end-title', 'end-words', 'end-best', 'again-btn', 'end-share-btn',
    'share-card', 'share-stage', 'share-progress', 'share-picture-btn', 'share-video-btn', 'share-link-btn', 'share-done-btn', 'share-status',
    'end-level-btn', 'end-home-link', 'pause-btn', 'act-btn', 'behind-btn', 'throw-btn', 'flare-btn'];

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
    rules = playFor(coverFor(CONFIG, state.shadows), qa);
    // A flare held for a look does not burn down.
    if (qa.flare) rules = { ...rules, flare: { ...rules.flare, burn: Infinity } };
    // THE WALK: standing up, in more trees.
    const walking = qa.walk;
    if (walking) rules = walkRules(rules, undefined, { others: qa.board });
    document.body.classList.toggle('is-walk', walking);
    state.nextSeed = freshSeed();
    for (const id of ['welcome-home-link', 'pause-home-link', 'end-home-link']) {
        if (el[id]) el[id].setAttribute('href', CONFIG.site.home.path);
    }
    hud = createHud(document);
    hud.show(false);
    // What this browser kept from the last visit: the night chosen, the
    // settings, the longest nights. A local address may name the night.
    const B = CONFIG.night.brightness;
    store = createStore(CONFIG.storage, {
        speed: CONFIG.settings.speed,
        brightness: { min: B.least, max: B.most, step: B.step, start: B.start },
        volume: CONFIG.settings.volume
    }, CONFIG.arc.clock);
    state.settings = store.settings();
    state.level = qa.level || store.level() || 'easy';
    // How long the picture takes to go to black is the config's.
    if (el.veil) el.veil.style.setProperty('--nm-fade', `${CONFIG.ending.lost.fade}s`);

    updateLoadingStatus('Finding a clearing…', 20);
    stage = createStage(el.canvas, rules, { mobile: state.mobile, shadows: state.shadows });

    updateLoadingStatus('Counting the trees…', 45);
    woods = buildWoods(rules.woods, rules.camp);
    woodsView = createWoodsView(stage.scene, rules, woods, { mobile: state.mobile });
    // (Their eyes are seen to come on a step, in the dark, for a visitor
    // who has not asked for less motion: watcherview.js `lurch`.)
    watchers = createWatcherView(stage.scene, rules, { lurch: Boolean(rules.play.lurch) && !state.still });
    air = createAirView(stage.scene, rules, { mobile: state.mobile, woods });

    updateLoadingStatus('Lighting the fire…', 65);
    fireView = createFireView(stage.scene, rules);
    emberView = createEmberView(stage.scene, rules, { mobile: state.mobile });
    pyreView = createPyreView(stage.scene, rules);
    // (The walk has a cabin where the night has a camp.)
    if (rules.camp.cabin) cabinView = createCabinView(stage.scene, rules);
    else campView = createCampView(stage.scene, rules, woods, { mobile: state.mobile });
    brandView = createBrandView(stage.scene, rules);
    handView = rules.play.hand ? createHandView(stage.scene, rules) : null;
    dressHand();
    flareView = createFlareView(stage.scene, rules, { still: state.still });
    storm = createStormView(stage.scene, stage.camera, rules, NIGHTMARE_LIGHTNING, {
        still: state.still, seed: state.nextSeed
    });
    // A night with no sticks to throw (a local address may ask for one)
    // has no button for throwing them.
    if (el['throw-btn']) el['throw-btn'].classList.toggle('hidden', !rules.play.brands);
    if (el['flare-btn']) el['flare-btn'].classList.toggle('hidden', !rules.play.flares);

    cleanupController = new AbortController();
    const signal = cleanupController.signal;
    look = createLook({
        canvas: el.canvas,
        actButton: el['act-btn'],
        pressButtons: { behind: el['behind-btn'], brand: el['throw-btn'], flare: el['flare-btn'] },
        sight: rules.lens.zoom,
        seat: rules.seat,
        aim: rules.aim,
        signal,
        still: state.still,
        isActive: viewIsLive,
        onLock: (locked) => {
            if (locked) state.wasLocked = true;
            // Escape let the mouse go: that is a pause.
            else if (walk) walk.unlocked();
            else if (state.phase === 'playing') setPaused(true);
        },
        relock: !state.mobile,
        letters: !walking
    });
    applySettings();
    refreshWelcome();
    // A frame held for a capture, the sound board's camp, or the welcome.
    const held = qa.proof !== null || qa.board || qa.figure !== null || qa.walk;
    if (qa.proof !== null) staged = stageProof(rules.qa.proof[qa.proof], woods, rules, qa);
    else if (qa.board || qa.figure !== null || qa.walk) staged = stageProof(rules.qa.home, woods, rules, qa);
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
    audio.setVolume(state.settings.volume);
    if (qa.listen && held) audio.setMode(qa.listen, { chosen: false });
    // A tab nobody is looking at makes no sound, and its night waits.
    document.addEventListener('visibilitychange', () => {
        // (The walk sees to its own: she comes while nobody is looking.)
        if (walk) {
            if (tabHidden()) walk.hide();
            else walk.returned();
            return;
        }
        if (tabHidden() && state.phase === 'playing') setPaused(true);
        // A video cannot be made of a page nobody is drawing.
        if (tabHidden() && state.clip) stopClip(rules.words.share.stopped);
        syncSilence();
    }, { signal });

    installCardFocusTrap({ signal });
    installCardScrollReset({ signal });
    window.addEventListener('resize', () => stage.resize(), { signal });
    installBrightness(signal);
    installSettings(signal);
    const press = (id, go) => { if (el[id]) el[id].addEventListener('click', go, { signal }); };
    press('begin-btn', begin);
    press('pause-btn', () => setPaused(true));
    press('sound-btn', toggleSound);
    document.addEventListener('keydown', (event) => {
        // (Not Command and M, which is the browser's.)
        if (event.code !== 'KeyM' || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
        toggleSound();
    }, { signal });
    press('resume-btn', () => setPaused(false));
    press('restart-btn', () => { if (state.phase === 'paused' && state.card === 'pause') startNight(); });
    press('again-btn', () => { if (state.phase === 'over') startNight(); });
    press('end-level-btn', toWelcome);
    // THE NIGHT, HANDED ON (the share card): a picture made as it opens, a
    // video for whoever asks, and the link as it always was (the device's
    // share sheet, else a copied link, else an email, all the shared
    // part's).
    press('end-share-btn', openShare);
    press('share-picture-btn', sharePicture);
    press('share-video-btn', pressVideo);
    press('share-done-btn', closeShare);
    installShare(el['share-link-btn'], () => ({ title: CONFIG.site.title, text: state.share }), {
        status: el['share-status'], signal
    });
    document.addEventListener('keydown', (event) => {
        if (event.code !== 'Escape' || event.repeat) return;
        if (state.card === 'share') {
            closeShare();
            return;
        }
        // Out of the settings or the help, back to the card it was opened
        // from.
        if (SIDE_CARDS.includes(state.card)) {
            closeSide();
            return;
        }
        if (state.phase === 'playing') setPaused(true);
        // Not the same press that paused it, where a browser reports both
        // the mouse let go and the key.
        else if (state.phase === 'paused' && state.card === 'pause' && state.seconds - state.pausedAt > 0.3) setPaused(false);
    }, { signal });

    if (qa.figure !== null) await installFigures();
    if (walking && !qa.board) {
        walk = installWalk({
            doc: document, stage, woods, woodsView, fireView, emberView, cabinView, air, storm, audio, hud, look, rules, el,
            settings: () => state.settings, mobile: state.mobile, still: state.still, seed: qa.seed === null ? state.nextSeed : qa.seed, lit: qa.lanterns, opening: qa.opening, trip: qa.trip, signal,
            side: (name) => openSide(name === 'help' ? 'walk-help' : name), home: CONFIG.site.home.path
        });
        await walk.warm();
    }
    // One frame's worth of everything in place, with a figure standing, so
    // the shaders warmed below are the ones the night draws and the first
    // of them does not arrive with a hitch.
    if (!staged.figures.length) watchers.place([{ x: 0, z: -6, pose: 'stand', leg: null, seed: 1009 }]);
    frame(0);
    // Their eyes too, which are not in the scene until they shine.
    watchers.setShine(1);
    updateLoadingStatus('Almost there…', 85);
    await warmShaders(stage.renderer, [{ scene: stage.scene, camera: stage.camera }]);
    watchers.place(staged.figures);
    watchers.glint(null);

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
        if (walk) walk.open();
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
        card: state.card,
        level: state.level,
        pile: woodsView ? woodsView.logs() : 0,
        settings: state.settings ? { ...state.settings } : null,
        result: state.result ? { ...state.result } : null,
        endedFor: state.endedFor,
        record: state.record ? { ...state.record } : null,
        share: state.share,
        mobile: state.mobile,
        still: state.still,
        shadows: state.shadows,
        cover: rules.torch.cover,
        proof: state.proof,
        seconds: state.seconds,
        view: look ? { yaw: look.state.yaw, pitch: look.state.pitch, locked: look.state.locked, zoom: look.state.zoom, zoomNow: look.state.zoomNow } : null,
        turned: state.turned,
        mode: state.mode,
        // What the welcome's sound row says (the `sound` below is the mix).
        soundChosen: state.sound,
        checking: state.checking,
        taught: Boolean(state.settings && state.settings.taught),
        prompt: state.prompt,
        notice: state.notice,
        caption: cues ? cues.caption : '',
        status: hud ? hud.status() : '',
        lesson: lesson ? lesson.step : null,
        night: night ? {
            phase: night.phase, dark: night.dark, dawn: night.dawn, torch: night.torch, time: night.time, darkTime: night.darkTime,
            seed: night.seed, lesson: night.lesson, level: night.level, act: night.act, clock: clockAt(night, rules),
            fuel: night.fire.fuel, logs: night.fire.logs, feed: night.fire.feed, owed: night.fire.owed,
            sway: { ...night.sway },
            weather: { ...night.weather }, gust: night.gust, dip: night.dip, drawn: night.drawn, heart: night.heart, flash: night.flash,
            strokes: night.strokes.length, thunder: night.thunder.length,
            flares: night.flares, flare: night.flare ? { ...night.flare } : null,
            brands: night.brands.map((brand) => ({ x: brand.x, z: brand.z, landed: brand.landed, left: brand.left })),
            // THE FRIGHT: which piece of it is under way, how far the fire
            // has been put out by one, how still the woods have gone, how
            // many of them have had hold of the visitor, and whether the
            // flashlight has been damaged by that. Then the one that has
            // hold now, what the action is held on, how far the beam is
            // drawn in, and whether the lights are giving out as one burns.
            piece: night.falter ? 'falter' : (night.blackout ? 'blackout' : (night.hushed ? 'silence' : (night.lure ? 'lure' : (night.gutter ? 'gutter' : null)))),
            snuff: night.snuff, stillness: night.stillness, grabs: night.grabs, cracked: night.cracked,
            grab: night.grab ? { id: night.grab.id, age: night.grab.age, shake: night.grab.shake, need: night.grab.need, window: night.grab.window } : null,
            hold: night.hold, focus: night.focus, strain: Boolean(night.strain), gutted: night.gutted,
            // Those who are walking the woods, coming or going.
            figures: night.figures.filter((figure) => figure.state === 'coming' || figure.state === 'going')
                .map((figure) => ({
                    id: figure.id, x: figure.x, z: figure.z, held: figure.held, steps: figure.steps, pose: figure.pose,
                    kind: figure.kind, state: figure.state, will: figure.will, driven: figure.driven
                }))
        } : null,
        play: { ...rules.play },
        loss: state.loss ? { ...state.loss } : null,
        // One of them at the seat, as it is staged: whether the night is
        // over, whether it is shown, and which of its frames it stands in.
        face: state.face ? { over: state.face.over, glimpse: state.face.glimpse, staged: state.face.staged, dim: state.face.dim, shrieked: state.face.shrieked, skip: state.face.skip || 0 } : null,
        // The ones going up in the night, and the fire drawn on them.
        burning: state.burning.length, flames: state.flames,
        lightsOut: state.lightsOut,
        torchShare: state.torchShare,
        // How far the tent is thrown to one side this frame, in meters.
        shake: state.shake,
        // The bats that are out, and a morning's fires (pyre.js): how many
        // of them have caught, how many tongues of flame are drawn, how
        // many lamps they are, and whether the last of them is gone.
        bats: air ? air.bats.out() : 0,
        pyre: state.pyre ? { count: state.pyre.here.length, lit: state.pyre.lit, flames: state.pyre.flames, lamps: Math.min(rules.brand.most, state.pyre.lamps.length), over: state.pyre.over } : null,
        // What has been made of this night to hand on, and a video being
        // made this moment (the share card).
        shared: state.shared ? {
            words: state.shared.words, size: state.shared.size, picture: Boolean(state.shared.canvas), ready: Boolean(state.shared.blob),
            name: state.shared.name, video: state.shared.video,
            clip: state.shared.clip ? {
                name: state.shared.clip.name, seconds: state.shared.clip.seconds, sound: state.shared.clip.sound, type: state.shared.clip.blob.type
            } : null
        } : null,
        clip: state.clip ? {
            kind: state.clip.plan.kind, total: state.clip.plan.total, t: state.clip.t, part: state.clip.part, black: state.clip.black,
            words: state.clip.share, size: state.clip.size, sound: state.clip.sound
        } : null,
        hand: handView ? handView.state.out : 0,
        // How many embers and sparks are lit, the sparks alone, and how
        // brightly the eyes of each figure shine (TASKS N8).
        embers: state.embers,
        sparks: emberView ? emberView.sparks.list.length : 0,
        eyes: watchers ? watchers.shining() : [],
        storm: storm ? storm.state() : null,
        motes: state.motes,
        stats: stats ? [...stats.lines] : null,
        sound: audio ? audio.state() : null,
        board: { on: qa.board, off: board.off, wind: board.wind, rain: board.rain, pending: board.pending.length },
        frame: staged ? { ...staged, figures: staged.figures.map((figure) => ({ ...figure })) } : null,
        // The wind in the branches: how far a treetop swings and leans.
        sway: woodsView ? { swing: woodsView.sway.swing, lean: woodsView.sway.lean } : null,
        trunks: woods ? woods.trunks.length : 0,
        treeTriangles: woodsView ? woodsView.triangles : 0,
        figures: watchers ? watchers.count() : 0,
        walk: walk ? walk.state() : null
    };
}

/** Stop the loop and let go of every listener, for tests. */
function dispose() {
    if (stage && stage.renderer && stage.renderer.setAnimationLoop) stage.renderer.setAnimationLoop(null);
    if (cleanupController) cleanupController.abort();
    cleanupController = null;
    walk = null;
    if (checkTimer !== null) clearTimeout(checkTimer);
    checkTimer = null;
    stats = null;
    // A video half made, and whatever was made to hand on.
    if (state.clip) {
        state.clip.cancelled = true;
        if (state.clip.rec) {
            try { state.clip.rec.recorder.stop(); } catch (e) { /* already stopped */ }
        }
    }
    state.clip = null;
    if (state.shared) {
        for (const one of [state.shared, state.shared.clip]) {
            if (one && one.url) URL.revokeObjectURL(one.url);
        }
    }
    state.shared = null;
    if (audio) audio.dispose();
    audio = null;
    store = null;
    state.card = null;
    state.back = null;
    state.result = null;
    state.record = null;
    state.loss = null;
    state.lightsOut = false;
    state.torchShare = 1;
    state.fed = false;
    night = null;
    lesson = null;
    cues = null;
    hearing = null;
    board.off = false;
    board.wind = 0;
    board.rain = 0;
    board.drawn = 0;
    board.drawAt = -Infinity;
    board.gusts = null;
    board.pending = [];
    popAt = 0;
    beatAt = 0;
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
    night: () => night, lesson: () => lesson, store: () => store, woodsView: () => woodsView,
    watchers: () => watchers, brandView: () => brandView, handView: () => handView, rules: () => rules,
    fireView: () => fireView, emberView: () => emberView, campView: () => campView, cabinView: () => cabinView, stormView: () => storm, flareView: () => flareView, air: () => air
};
