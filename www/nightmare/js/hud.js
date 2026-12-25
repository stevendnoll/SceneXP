// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * hud.js - the few things written over the night (PLANNING 12). The page's
 * own elements, found by id. Every one of them may be missing and nothing
 * here minds.
 *
 * THE HUD IS SMALL ON PURPOSE. The fire is read in the scene and so is the
 * wood. What is over the view is the hour, one line of words at the foot, a
 * caption and a glint for each sound that says something (cues.js), a ring
 * on the fire, a way to pause, and on a phone two buttons for a thumb.
 *
 * THE RING SITS ON THE FIRE ITSELF, wherever the fire is in the view, and
 * it is there BEFORE anything is held: empty, it says a log can go on from
 * here, and held, it fills. At N3 it was a ring in the middle of the screen
 * that showed only once a hold had begun, so a visitor whose hold did
 * nothing was shown nothing, and could not tell a missed aim from a broken
 * page (Steve, 2026-12-13).
 *
 * NOTHING IS WRITTEN THAT HAS NOT CHANGED. Each setter remembers what it
 * last set, so a frame in which nothing happened touches no element, and a
 * screen reader is never read the same line twice because a frame went by.
 *
 * THE RING AND THE GLINTS ARE CSS PROPERTIES, set through the element's own
 * style object. That is the one way a strict Content Security Policy lets a
 * script style anything: it forbids style attributes in the page, and not
 * this.
 *
 * TWO LINES FOR A SCREEN READER, both polite. The prompt line is the
 * lesson's. The status line is everything else that happens: the night
 * falling, a log going on, and each cue's words. It is cleared a moment
 * after it speaks, so the same words can be spoken again later and be
 * heard as new.
 *
 * A SECOND, SMALLER RING IS DRAWN ON ONE OF THEM (`setStare`, 2026-12-13):
 * the one the flashlight is wearing down, with an arc that closes as its
 * will goes. It is the same mark as the dial on the fire because it says
 * the same thing, how much longer to hold, and a visitor who has fed the
 * fire once already knows how to read it.
 *
 * THE FLARES LEFT ARE COUNTED IN MARKS (`setFlares`, TASKS N5), a short red
 * bar for each, under the hour on a desktop and on the thumb's own button on
 * a phone. Not a number: three is taken in at a glance, and that is all the
 * looking a visitor has to spare.
 *
 * AND ONE LINE FOR THE EYE ALONE, the notice: the fire burning low, the
 * fire out. It sits where the lesson's line does, when the lesson has
 * nothing to say, and is `aria-hidden` because the status line has just
 * said the same words.
 */

const IDS = ['night-hud', 'look-hint', 'notice', 'status-line', 'caption', 'feed-ring', 'feed-arc', 'feed-label', 'act-btn', 'behind-btn', 'pause-btn', 'clock',
    'glint-right', 'glint-left', 'stare-ring', 'stare-arc', 'stare-label', 'throw-btn',
    'flares', 'flare-btn', 'sound-btn', 'shake', 'shake-words', 'shake-fill'];

/** How long the shake meter's bar is when it is full, in the units the
 *  page draws it in (index.html `#shake-fill`). */
export const SHAKE_WIDE = 100;

/** The ring is kept this far inside the frame, as a share of it, so it is
 *  never half off the edge, and is moved only when it has moved this much. */
const RING_EDGE = 0.06;
/** How long the dial's arc is all the way round, in the units the page
 *  draws it in: a circle of radius 36 (index.html `#feed-arc`). */
export const ARC_ROUND = 226.2;
const RING_STEP = 0.002;

/** How long the status line keeps its words, in seconds. */
export const STATUS_FOR = 2.5;

/** A glint is redrawn only when it has moved by this much. */
const GLINT_STEP = 0.02;

/**
 * The HUD on a page. `doc` is the document. Returns `{ el, show, setPrompt,
 * setNotice, setFeed, setStare, setShake, setThrow, setFlares, setSound,
 * setClock, setCues, say, update }`.
 */
export function createHud(doc) {
    const el = {};
    for (const id of IDS) el[id] = doc.getElementById(id);
    const last = {
        shown: null, prompt: null, notice: null, caption: null, ring: null, ringShown: null, idle: null, x: null, y: null,
        label: null, night: null,
        ready: null, clock: null, status: '', glints: {},
        stare: null, stareShown: null, sx: null, sy: null, stareLabel: null, stareIdle: null, burning: null, throwing: null,
        flares: undefined, flareReady: null, sound: null,
        shake: null, shakeShown: null, shakeWords: null
    };
    let statusFor = 0;

    const hide = (node, hidden) => { if (node) node.classList.toggle('hidden', hidden); };

    /** The whole HUD, for a night under way. */
    function show(on) {
        const shown = Boolean(on);
        if (shown === last.shown) return;
        last.shown = shown;
        hide(el['night-hud'], !shown);
        if (!shown) {
            setPrompt('');
            setNotice('');
            setFeed(0);
            setStare(0);
            setThrow(false);
            setFlares(null);
            setClock('');
            setCues({ glints: {}, caption: '' });
        }
    }

    /**
     * What to do, over the view, or nothing. A second line in it (after a
     * line break) is why, and is written smaller under the first. `urgent`
     * is for somebody doing the one thing they should not.
     */
    function setPrompt(words, { urgent = false } = {}) {
        const text = words || '';
        if (text === last.prompt) return;
        last.prompt = text;
        const node = el['look-hint'];
        if (!node) return;
        const [first, why] = text.split('\n');
        node.textContent = first;
        if (why) {
            const more = doc.createElement('span');
            more.className = 'nm-why';
            more.textContent = why;
            node.appendChild(more);
        }
        hide(node, !text);
        node.classList.toggle('is-urgent', Boolean(text) && urgent);
        // (It arrives each time it changes, and a class that is already on
        // an element does not begin its animation again. So there are two.)
        last.turn = !last.turn;
        node.classList.toggle('is-new', last.turn);
        node.classList.toggle('is-newer', !last.turn);
    }

    /**
     * A line about the fire, in the prompt's place, for the eye only: the
     * status line says the same words to a screen reader, so this one is
     * hidden from it and nothing is said twice.
     */
    function setNotice(words) {
        const text = words || '';
        if (text === last.notice) return;
        last.notice = text;
        const node = el.notice;
        if (!node) return;
        node.textContent = text;
        hide(node, !text);
    }

    /**
     * The ring on the fire. `progress` is how far a log has got toward it,
     * 0 to 1. `ready` is whether a hold would put one on from this view
     * (it lights the thumb's button). `invite` shows the ring empty, as an
     * offer, before anything is held. `spot` is where the fire is on the
     * screen, `{ x, y }` as shares of the frame, or null to leave the ring
     * where it is.
     */
    function setFeed(progress, { ready = false, invite = false, spot = null, words = null } = {}) {
        const share = Math.max(0, Math.min(1, progress || 0));
        const shown = share > 0 || Boolean(invite);
        const ring = el['feed-ring'];
        if (ring) {
            if (shown && spot) {
                const x = Math.max(RING_EDGE, Math.min(1 - RING_EDGE, spot.x));
                const y = Math.max(RING_EDGE, Math.min(1 - RING_EDGE, spot.y));
                if (last.x === null || Math.abs(x - last.x) >= RING_STEP || Math.abs(y - last.y) >= RING_STEP) {
                    last.x = x;
                    last.y = y;
                    ring.style.setProperty('--nm-ring-x', `${(x * 100).toFixed(2)}%`);
                    ring.style.setProperty('--nm-ring-y', `${(y * 100).toFixed(2)}%`);
                }
            }
            if (share !== last.ring) {
                last.ring = share;
                ring.style.setProperty('--nm-feed', share.toFixed(3));
                // THE ARC, round once for a whole log: what is left of the
                // circle undrawn, set as an attribute.
                const arc = el['feed-arc'];
                if (arc) arc.setAttribute('stroke-dashoffset', (ARC_ROUND * (1 - share)).toFixed(1));
            }
            // And a word under it: what to do, and then to keep doing it.
            const label = !shown || !words ? '' : (share > 0 ? words.filling : words.idle);
            if (label !== last.label) {
                last.label = label;
                if (el['feed-label']) el['feed-label'].textContent = label;
            }
            if (shown !== last.ringShown) {
                last.ringShown = shown;
                hide(ring, !shown);
            }
            // Empty and waiting, it is fainter than it is once it fills.
            const idle = shown && share <= 0;
            if (idle !== last.idle) {
                last.idle = idle;
                ring.classList.toggle('is-idle', idle);
            }
        }
        const act = el['act-btn'];
        if (act && Boolean(ready) !== last.ready) {
            last.ready = Boolean(ready);
            act.classList.toggle('is-ready', last.ready);
        }
    }

    /**
     * The ring on the one being stared down. `progress` is how much of its
     * will has gone, 0 to 1, and `spot` where it is on the screen,
     * `{ x, y }` as shares of the frame. With no spot there is no ring.
     */
    function setStare(progress, spot = null, { words = null, held = false } = {}) {
        const ring = el['stare-ring'];
        if (!ring) return;
        const share = Math.max(0, Math.min(1, progress || 0));
        const shown = Boolean(spot);
        // A WORD UNDER IT, as the dial on the fire has: what to do, and
        // then to keep doing it (2026-12-20, evening: burning one takes a
        // hold now, and a ring with no word did not say so).
        const label = !shown || !words ? '' : (held ? words.filling : words.idle);
        if (label !== last.stareLabel) {
            last.stareLabel = label;
            if (el['stare-label']) el['stare-label'].textContent = label;
        }
        // Empty and waiting, it is an offer, and fainter for it.
        const idle = shown && !held;
        if (idle !== last.stareIdle) {
            last.stareIdle = idle;
            ring.classList.toggle('is-idle', idle);
        }
        // And the thumb's button is lit while a hold would burn one.
        const act = el['act-btn'];
        if (act && shown !== last.burning) {
            last.burning = shown;
            act.classList.toggle('is-burning', shown);
        }
        if (shown) {
            const x = Math.max(RING_EDGE, Math.min(1 - RING_EDGE, spot.x));
            const y = Math.max(RING_EDGE, Math.min(1 - RING_EDGE, spot.y));
            if (last.sx === null || Math.abs(x - last.sx) >= RING_STEP || Math.abs(y - last.sy) >= RING_STEP) {
                last.sx = x;
                last.sy = y;
                ring.style.setProperty('--nm-ring-x', `${(x * 100).toFixed(2)}%`);
                ring.style.setProperty('--nm-ring-y', `${(y * 100).toFixed(2)}%`);
            }
        }
        if (share !== last.stare) {
            last.stare = share;
            const arc = el['stare-arc'];
            if (arc) arc.setAttribute('stroke-dashoffset', (ARC_ROUND * (1 - share)).toFixed(1));
        }
        if (shown !== last.stareShown) {
            last.stareShown = shown;
            hide(ring, !shown);
        }
    }

    /** Whether a burning stick could be thrown this moment: it lights the
     *  thumb's button, as a log that could go on lights the other. */
    function setThrow(ready) {
        const on = Boolean(ready);
        if (on === last.throwing) return;
        last.throwing = on;
        if (el['throw-btn']) el['throw-btn'].classList.toggle('is-ready', on);
    }

    /**
     * The flares left, as marks, or `null` on a night that has none to
     * count. `ready` is whether one could be lit this moment, which lights
     * the thumb's button.
     */
    function setFlares(left, { ready = false } = {}) {
        const count = left === null ? null : Math.max(0, Math.round(left));
        if (count !== last.flares) {
            last.flares = count;
            for (const id of ['flares', 'flare-btn']) {
                if (el[id]) el[id].style.setProperty('--nm-flares', String(count || 0));
            }
            hide(el.flares, count === null);
            if (el['flare-btn']) {
                el['flare-btn'].classList.toggle('is-spent', count === 0);
                if (count !== null) el['flare-btn'].setAttribute('aria-label', `Light a flare, ${count} left`);
            }
        }
        const on = Boolean(ready);
        if (on === last.flareReady) return;
        last.flareReady = on;
        if (el['flare-btn']) el['flare-btn'].classList.toggle('is-ready', on);
    }

    /**
     * Whether the sound is on. The button is a toggle, so its name stays
     * "Sound" and its pressed state says which. (The picture on it is the
     * stylesheet's, from the same attribute.)
     */
    function setSound(on) {
        const shown = Boolean(on);
        if (shown === last.sound) return;
        last.sound = shown;
        const button = el['sound-btn'];
        if (!button) return;
        button.setAttribute('aria-pressed', shown ? 'true' : 'false');
        button.setAttribute('title', shown ? 'Sound on (M)' : 'Sound off (M)');
    }

    /**
     * The hour (or "Dusk", before there is one), or nothing. `share` is
     * how much of the night has gone, 0 to 1, for the line under it.
     */
    function setClock(words, share = 0) {
        const text = words || '';
        const node = el.clock;
        const night = Math.max(0, Math.min(1, share || 0)).toFixed(3);
        if (node && night !== last.night) {
            last.night = night;
            node.style.setProperty('--nm-night', night);
        }
        if (text === last.clock) return;
        last.clock = text;
        if (!node) return;
        node.textContent = text;
        hide(node, !text);
    }

    /** The glint at the left and at the right of the view, 0 to 1, and the
     *  caption's words. */
    function setCues({ glints = {}, caption = '' }) {
        for (const side of ['left', 'right']) {
            const node = el[`glint-${side}`];
            if (!node) continue;
            const level = Math.max(0, Math.min(1, glints[side] || 0));
            const was = last.glints[side];
            if (was !== undefined && Math.abs(level - was) < GLINT_STEP && !(level === 0 && was !== 0)) continue;
            last.glints[side] = level;
            node.style.setProperty('--nm-glint', level.toFixed(2));
        }
        if (caption !== last.caption) {
            last.caption = caption;
            const node = el.caption;
            if (node) {
                node.textContent = caption;
                hide(node, !caption);
            }
        }
    }

    /**
     * ONE OF THEM HAS HOLD OF THE VISITOR (night.js `grab`): what to do
     * about it, written over the dark, and a bar that fills as it is
     * shaken off. `progress` is 0 to 1, or null for none of it. It is not
     * part of the HUD, which is hidden for as long as this is shown, and it
     * is over the black a lost night fades to. For the eye only: the status
     * line has said the same words.
     */
    function setShake(progress, words = '') {
        const box = el.shake;
        if (!box) return;
        const shown = progress !== null && progress !== undefined;
        if (shown) {
            const share = Math.max(0, Math.min(1, progress || 0));
            if (share !== last.shake) {
                last.shake = share;
                // The bar, as an attribute: nothing here is an inline style.
                if (el['shake-fill']) el['shake-fill'].setAttribute('width', (SHAKE_WIDE * share).toFixed(1));
            }
            if (words !== last.shakeWords) {
                last.shakeWords = words;
                if (el['shake-words']) el['shake-words'].textContent = words;
            }
        }
        if (shown !== last.shakeShown) {
            last.shakeShown = shown;
            hide(box, !shown);
            if (!shown) last.shake = null;
        }
    }

    /** Say something on the status line, for a screen reader. */
    function say(words) {
        if (!words) return;
        last.status = words;
        statusFor = STATUS_FOR;
        if (el['status-line']) el['status-line'].textContent = words;
    }

    /** A frame: the status line is emptied a moment after it has spoken. */
    function update(dt) {
        if (statusFor <= 0) return;
        statusFor -= dt;
        if (statusFor > 0) return;
        last.status = '';
        if (el['status-line']) el['status-line'].textContent = '';
    }

    return { el, show, setPrompt, setNotice, setFeed, setStare, setShake, setThrow, setFlares, setSound, setClock, setCues, say, update, status: () => last.status };
}
