// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * hud.js - the few things written over the walk. The page's own elements,
 * found by id. Every one of them may be missing and nothing here minds.
 *
 * THE HUD IS SMALL ON PURPOSE. What is over the view is one line of words, a
 * caption for what is heard, a ring on the lantern to be lit, a way to pause,
 * the sound, and on a phone a stick, a slider and a look behind.
 *
 * THE RING SITS ON THE LANTERN ITSELF, wherever it is in the view, and it is
 * there BEFORE anything is held: empty, it says the lantern can be lit from
 * here, and held (or on a phone looked at, thumbs.js), it fills. (A ring that shows only once a hold has begun
 * tells nobody whether they missed or the page is broken.)
 *
 * NOTHING IS WRITTEN THAT HAS NOT CHANGED. Each setter remembers what it
 * last set, so a frame in which nothing happened touches no element, and a
 * screen reader is never read the same line twice because a frame went by.
 *
 * WHERE THE RING IS, IS TWO CSS PROPERTIES, set through the element's own
 * style object. That is the one way a strict Content Security Policy lets a
 * script style anything: it forbids style attributes in the page, and not
 * this.
 *
 * TWO LINES FOR A SCREEN READER, both polite, and NEITHER IS EVER HIDDEN: one
 * that is hidden until it has something to say comes onto the page with its
 * words already in it, and most screen readers say nothing. So the prompt over
 * the view is for the eye, and the hint line is the same words. The
 * status line is everything else that happens, each caption's words with it.
 * It is cleared a moment after it speaks, so the same words can be spoken
 * again later and be heard as new.
 */

const IDS = ['night-hud', 'look-hint', 'hint-line', 'status-line', 'caption', 'feed-ring', 'feed-arc', 'feed-label', 'sound-btn'];

/** The ring is kept this far inside the frame, as a share of it, so it is
 *  never half off the edge, and is moved only when it has moved this much. */
const RING_EDGE = 0.06;
/** How long the dial's arc is all the way round, in the units the page
 *  draws it in: a circle of radius 36 (index.html `#feed-arc`). */
export const ARC_ROUND = 226.2;
const RING_STEP = 0.002;

/** How long the status line keeps its words, in seconds. */
export const STATUS_FOR = 2.5;

/**
 * The HUD on a page. `doc` is the document. Returns `{ el, show, setPrompt,
 * setFeed, setSound, setCaption, say, update }`.
 */
export function createHud(doc) {
    const el = {};
    for (const id of IDS) el[id] = doc.getElementById(id);
    const last = {
        shown: null, prompt: null, caption: null, ring: null, ringShown: null, idle: null, x: null, y: null,
        label: null, sound: null
    };
    let statusFor = 0;

    const hide = (node, hidden) => { if (node) node.classList.toggle('hidden', hidden); };

    /** The whole HUD, for a walk under way. */
    function show(on) {
        const shown = Boolean(on);
        if (shown === last.shown) return;
        last.shown = shown;
        hide(el['night-hud'], !shown);
        if (!shown) {
            setPrompt('');
            setFeed(0);
            setCaption('');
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
        if (el['hint-line']) el['hint-line'].textContent = text.replace('\n', ' ');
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
     * The ring on a lantern. `progress` is how much of it is lit, 0 to 1.
     * `invite` shows the ring empty, as an offer, before
     * anything is held. `spot` is where the lantern is on the screen,
     * `{ x, y }` as shares of the frame, or null to leave the ring where it
     * is, and `words` is what is written under it, `{ idle, filling }`.
     */
    function setFeed(progress, { invite = false, spot = null, words = null } = {}) {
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
                // THE ARC, round once for a whole lantern: what is left of the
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

    /** What is heard, in words, at the top of the view, or nothing. */
    function setCaption(words) {
        if (words === last.caption) return;
        last.caption = words;
        const node = el.caption;
        if (!node) return;
        node.textContent = words;
        hide(node, !words);
    }

    /** Say something on the status line, for a screen reader. */
    function say(words) {
        if (!words) return;
        statusFor = STATUS_FOR;
        if (el['status-line']) el['status-line'].textContent = words;
    }

    /** A frame: the status line is emptied a moment after it has spoken. */
    function update(dt) {
        if (statusFor <= 0) return;
        statusFor -= dt;
        if (statusFor > 0) return;
        if (el['status-line']) el['status-line'].textContent = '';
    }

    return { el, show, setPrompt, setFeed, setSound, setCaption, say, update };
}
