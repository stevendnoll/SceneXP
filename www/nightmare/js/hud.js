// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * hud.js - the few things written over the night (PLANNING 12). The page's
 * own elements, found by id. Every one of them may be missing and nothing
 * here minds.
 *
 * THE HUD IS SMALL ON PURPOSE. The fire is read in the scene and so is the
 * wood. What is over the view is one line of words at the foot, a caption
 * and a glint for each sound that says something (cues.js), a ring that
 * fills while a log goes on, a way to pause, and on a phone two buttons for
 * a thumb.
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
 */

const IDS = ['hud', 'look-hint', 'status-line', 'caption', 'feed-ring', 'act-btn', 'behind-btn', 'pause-btn',
    'glint-ahead', 'glint-right', 'glint-behind', 'glint-left'];

/** How long the status line keeps its words, in seconds. */
export const STATUS_FOR = 2.5;

/** A glint is redrawn only when it has moved by this much. */
const GLINT_STEP = 0.02;

/**
 * The HUD on a page. `doc` is the document. Returns `{ el, show, setPrompt,
 * setFeed, setCues, say, update }`.
 */
export function createHud(doc) {
    const el = {};
    for (const id of IDS) el[id] = doc.getElementById(id);
    const last = { shown: null, prompt: null, caption: null, ring: null, ready: null, status: '', glints: {} };
    let statusFor = 0;

    const hide = (node, hidden) => { if (node) node.classList.toggle('hidden', hidden); };

    /** The whole HUD, for a night under way. */
    function show(on) {
        const shown = Boolean(on);
        if (shown === last.shown) return;
        last.shown = shown;
        hide(el.hud, !shown);
        if (!shown) {
            setPrompt('');
            setFeed(0, false);
            setCues({ glints: {}, caption: '' });
        }
    }

    /** The one line at the foot of the view, or nothing. */
    function setPrompt(words) {
        const text = words || '';
        if (text === last.prompt) return;
        last.prompt = text;
        const node = el['look-hint'];
        if (!node) return;
        node.textContent = text;
        hide(node, !text);
    }

    /** How far a log has got toward the fire, 0 to 1, and whether the fire
     *  is in view to be fed. */
    function setFeed(progress, ready) {
        const share = Math.max(0, Math.min(1, progress || 0));
        const shown = share > 0;
        const ring = el['feed-ring'];
        if (ring && share !== last.ring) {
            last.ring = share;
            ring.style.setProperty('--nm-feed', share.toFixed(3));
            hide(ring, !shown);
        }
        const act = el['act-btn'];
        if (act && Boolean(ready) !== last.ready) {
            last.ready = Boolean(ready);
            act.classList.toggle('is-ready', last.ready);
        }
    }

    /** Each side's glint, 0 to 1, and the caption's words. */
    function setCues({ glints = {}, caption = '' }) {
        for (const side of ['ahead', 'right', 'behind', 'left']) {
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

    return { el, show, setPrompt, setFeed, setCues, say, update, status: () => last.status };
}
