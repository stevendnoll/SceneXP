// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * look.js - where the view points, what is held, and a look behind. (The feet
 * are walkplay.js's, and so are W, A, S and D.)
 *
 * ADAPTED FROM EMBER TITANS' aim.js (www/titan/js/aim.js), which was written
 * to be taken. What is the same: three ways in, each enough alone, a key
 * that asks who has focus before it acts, and a touch that starts nothing
 * of the browser's own. What is different is what a walk in the dark needs:
 *
 *   THE VIEW TURNS ALL THE WAY ROUND. The Titans' gun is held inside a
 *   quarter turn. Here the yaw wraps, since what matters is very often
 *   behind the visitor.
 *
 *   ONE THING IS HELD (`state.act`): the left button or Space. What it does is
 *   decided elsewhere. This file only says that it is down.
 *
 *   LOOK BEHIND (B, a button for a thumb) TURNS THE VIEW ITSELF, half way
 *   round, eased over a third of a second. A phone needs it: a full turn is
 *   several swipes. With `still`, for a visitor who asks for less motion, it is
 *   a cut.
 *
 *   THE VIEW ZOOMS (Steve, 2026-12-20: "Could we please enable a zooming
 *   (with the +/- keys, mouse scroll wheel, and pinch gestures)? Maybe we
 *   could borrow the zoom logic from the www/titan scene"). It is the
 *   Titans' sight, as written there: the wheel zooms smoothly, a
 *   trackpad's pinch is a wheel to the browser and does the same, plus and
 *   minus (or Z and X) step in and out through the lens's `stops`, and two
 *   fingers on the canvas pinch. What comes of it is one number,
 *   `state.zoom`, from the lens's `min` (the whole view) to its `max`, and
 *   `state.zoomNow`, which eases toward it so the view glides (and does not,
 *   for a visitor who asks for less motion). THE VIEW TURNS MORE SLOWLY ZOOMED
 *   IN, by exactly the zoom, so the same sweep of the hand crosses the same
 *   share of the frame. A look behind is still half a turn. NOTHING OF THE RULE
 *   ZOOMS: the flashlight is as wide as it was and points where the view
 *   points, so what a closer look costs is the edges of the picture, and
 *   nothing else.
 *
 *   No taps.
 *
 * Three ways in, and any of them alone is enough.
 *
 *   MOUSE. The pointer is locked to the canvas and its travel turns the
 *   view. Losing the lock (Escape, a switch of tabs) is reported through
 *   `onLock`.
 *
 *   KEYS. The arrows turn. A held key builds to its full rate over half a
 *   second, so a tap is a nudge and a hold is a sweep.
 *
 *   TOUCH. A finger dragged on the canvas turns the view, as on a
 *   trackpad, and whatever else a phone has for it (thumbs.js, a slider) is
 *   asked every frame, `turns`. (A finger held on a side of the picture kept it
 *   turning, from 2026-12-23 until 2026-12-27.)
 *
 *   AND ON A PHONE IT STAYS LEVEL (`level`, Steve 2026-12-28: "There's really no
 *   reason for a user to look up at the sky or down at the ground. The full
 *   range of motion is fine with a mouse, but it's much harder to control on
 *   mobile"). No finger tilts the view, and since none could put it right again
 *   it comes back to level by itself, wherever it was left: she is looked at a
 *   little from above when they come back to the page (walkplay.js `AWAY`). A
 *   keyboard on a tablet tilts it for as long as the key is held.
 *
 * NO THREE. The view's direction is two plain numbers, `yaw` to the right
 * and `pitch` up, in radians. The caller turns a camera with them.
 *
 * A KEY LISTENER MUST ASK WHO HAS FOCUS. Arrow keys and Space mean
 * something to a slider, a radio group and a button, so the start of a hold
 * is left to its target when that target is a form control, is editable, or
 * sits inside an open card. Key-UP is never gated, so a hold begun on the
 * scene always ends.
 *
 * Written to the shared library's rules (settings passed in, nothing
 * imported from the scene's other modules). When it and aim.js move to
 * www/shared, they are one part with these differences as options
 * (PLANNING 1).
 */

/** A yaw folded into the half turn either side of straight ahead: from
 *  -PI up to PI. */
export function wrapYaw(yaw) {
    const turn = Math.PI * 2;
    const folded = ((yaw + Math.PI) % turn + turn) % turn - Math.PI;
    // (A sum that lands a hair under a whole turn folds to PI itself.)
    return folded >= Math.PI ? folded - turn : folded;
}

/** A pitch held inside its limits. */
export function clampPitch(pitch, seat) {
    return Math.max(-seat.pitchDown, Math.min(seat.pitchUp, pitch));
}

/** How fast a key held for `held` seconds turns the view, radians a second. */
export function keyRate(held, aim) {
    const k = Math.max(0, Math.min(1, held / aim.keyRamp));
    return aim.keyRate * (aim.keyFloor + (1 - aim.keyFloor) * k);
}

const KEYS = {
    ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Space: 'act'
};

/** What a key code means to the view, or null. */
export function keyOf(code) {
    return KEYS[code] || null;
}

const ZOOM_KEYS = {
    Equal: 1, NumpadAdd: 1, KeyZ: 1,
    Minus: -1, NumpadSubtract: -1, KeyX: -1
};

/** Which way a key code zooms: 1 in, -1 out, or 0. */
export function zoomKeyOf(code) {
    return ZOOM_KEYS[code] || 0;
}

/** A zoom held inside the lens's limits. Anything that is not a number is
 *  the whole view. */
export function clampZoom(value, sight) {
    if (!Number.isFinite(value)) return sight.min;
    return Math.max(sight.min, Math.min(sight.max, value));
}

/**
 * The stop a step `way` (1 in, -1 out) from `zoom` reaches: the next of the
 * lens's `stops` that way, and the last one at either end.
 */
export function nextStop(zoom, way, sight) {
    const stops = sight.stops;
    const slack = 0.02;
    if (way > 0) {
        const next = stops.find((stop) => stop > zoom + slack);
        return next !== undefined ? next : stops[stops.length - 1];
    }
    const before = [...stops].reverse().find((stop) => stop < zoom - slack);
    return before !== undefined ? before : stops[0];
}

/**
 * The zoom after a turn of the wheel: `deltaY` in pixels (lines and pages
 * are made into pixels), away from the hand zooms in. Each notch multiplies,
 * so a notch feels the same at either end of the range.
 */
export function wheelZoom(zoom, deltaY, deltaMode, sight) {
    const pixels = deltaY * (deltaMode === 1 ? 33 : deltaMode === 2 ? 400 : 1);
    // One event is never worth more than a notch and a half: some mice send
    // a single enormous one.
    const held = Math.max(-150, Math.min(150, pixels));
    return clampZoom(zoom * Math.exp(-held * sight.wheel), sight);
}

/** `now` eased toward `want` over `delta` seconds, at the lens's `rate`.
 *  With `snap` it is there at once, which is what less motion asks for. */
export function easedZoom(now, want, delta, sight, snap = false) {
    if (snap || !(delta > 0)) return snap ? want : now;
    const next = now + (want - now) * (1 - Math.exp(-sight.rate * delta));
    return Math.abs(want - next) < 0.002 ? want : next;
}

/** Whether Space presses `target`: a button, a link, or a box to tick. */
export function pressable(target) {
    const tag = target && target.tagName ? String(target.tagName).toUpperCase() : '';
    if (tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY') return true;
    return tag === 'INPUT' && ['button', 'submit', 'reset', 'checkbox', 'radio'].includes(String(target.type || '').toLowerCase());
}

/**
 * Whether a key press belongs to its target and not to the view: a form
 * control, something editable, or anything inside an open modal card. A
 * button or a link keeps Space, which presses it, and gives up the arrows,
 * which mean nothing to it.
 */
export function keyBelongsElsewhere(target, key) {
    if (!target) return false;
    const tag = target.tagName ? String(target.tagName).toUpperCase() : '';
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return true;
    if ((tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY') && key === 'act') return true;
    if (target.isContentEditable) return true;
    for (let el = target; el; el = el.parentElement) {
        if (el.getAttribute && el.getAttribute('aria-modal') === 'true') return true;
    }
    return false;
}

/** How fast a view that is kept level comes back to it: all but a twentieth of
 *  the way in half a second. */
const LEVELS = 6;

/** A pitch on its way back to level, `delta` seconds on. */
export function leveled(pitch, delta) {
    const next = pitch * Math.exp(-LEVELS * Math.max(0, delta));
    return Math.abs(next) < 0.0005 ? 0 : next;
}

/**
 * How much of a look behind is done `t` seconds in, 0 to 1: eased at both
 * ends, so the view neither jerks away nor slams to a stop. Done at once if
 * it takes no time.
 */
export function turnShare(t, seconds) {
    if (!(seconds > 0)) return 1;
    const k = Math.max(0, Math.min(1, t / seconds));
    return k * k * (3 - 2 * k);
}

/**
 * Wire the input. `isActive()` says whether the view is live (false behind a
 * card), and nothing turns or holds while it is not.
 *
 * Returns `{ state, update(delta), lock(), reset(), set(yaw, pitch),
 * zoomTo(zoom), configure({ speed, invert }) }`. `state` is `{ yaw, pitch, act,
 * locked, zoom, zoomNow }`, read after `update`.
 *
 * `behindButton` is the one that looks behind, and `turns` answers with what is
 * asked of the view now, in radians a second to the right. `level` is for a
 * phone, where no finger tilts the view and it is never left tilted. `seat` is the
 * config's (`pitchUp`, `pitchDown`), `aim` its `aim`, and `sight` the zoom's
 * settings (`{ min, max, stops, wheel, rate }`, its `lens.zoom`).
 * `still` makes a look behind a cut, and a zoom one too. `relock` asks for the
 * mouse again on a click of the canvas while the view is live without it.
 */
export function createLook({
    canvas, behindButton = null, turns = null, sight, seat, aim, signal, still = false, level = false,
    isActive = () => true, onLock = () => {}, relock = false, doc = document, win = window
} = {}) {
    const state = { yaw: 0, pitch: 0, act: false, locked: false, zoom: 1, zoomNow: 1 };
    // The second finger of a pinch, and how far apart the two were.
    const pinch = { id: null, x: 0, y: 0, gap: 0 };
    // The visitor's settings: every way of turning is scaled by `speed`, and
    // `invert` swaps up and down.
    const feel = { speed: 1, invert: false };
    const held = { left: false, right: false, up: false, down: false, act: false };
    // Seconds each axis has been held, for the build-up.
    const ramp = { x: 0, y: 0 };
    let pressed = false;
    // The finger on the picture.
    const drag = { id: null, x: 0, y: 0 };
    // A look behind under way: how far through it is.
    let turn = null;
    const on = (target, type, fn, extra) => {
        if (target && target.addEventListener) target.addEventListener(type, fn, { signal, ...extra });
    };

    function turnBy(dYaw, dPitch) {
        const up = feel.invert ? -dPitch : dPitch;
        // Slower by the zoom, so a sweep crosses the same share of the frame.
        const rate = feel.speed / state.zoomNow;
        state.yaw = wrapYaw(state.yaw + dYaw * rate);
        state.pitch = clampPitch(state.pitch + up * rate, seat);
    }

    /** Begin a look behind, unless one is under way. */
    function lookBehind() {
        if (!turn) turn = { t: 0, done: 0 };
    }

    // ---- Keys ---------------------------------------------------------------

    on(doc, 'keydown', (event) => {
        if (event.code === 'KeyB') {
            // Once per press: a held key repeats, and a press is not a hold.
            if (event.defaultPrevented || event.repeat || !isActive()) return;
            if (event.ctrlKey || event.metaKey || event.altKey) return;
            if (keyBelongsElsewhere(event.target, 'behind')) return;
            event.preventDefault();
            lookBehind();
            return;
        }
        const way = zoomKeyOf(event.code);
        if (way) {
            // A step a press. Not with a modifier: Ctrl and plus is the
            // browser's own zoom, and stays the browser's.
            if (event.defaultPrevented || event.repeat || !isActive()) return;
            if (event.ctrlKey || event.metaKey || event.altKey) return;
            if (keyBelongsElsewhere(event.target, 'zoom')) return;
            event.preventDefault();
            state.zoom = nextStop(state.zoom, way, sight);
            return;
        }
        const key = keyOf(event.code);
        // A HELD KEY NEVER PRESSES A BUTTON (Ember Titans' accessibility
        // sweep). Holding Space, a visitor may still be holding it when a
        // card comes up and its button takes the focus. A browser presses a
        // focused button on the key's release if its repeats reached it. A
        // repeat is never a press begun on the button itself.
        if (key === 'act' && event.repeat && pressable(event.target)) {
            event.preventDefault();
            return;
        }
        if (!key || event.defaultPrevented || !isActive()) return;
        if (keyBelongsElsewhere(event.target, key)) return;
        // Space would otherwise scroll, or press whatever had focus last.
        event.preventDefault();
        held[key] = true;
    });
    on(doc, 'keyup', (event) => {
        const key = keyOf(event.code);
        if (key) held[key] = false;
    });
    // A key released while the window was elsewhere never sends its keyup.
    on(win, 'blur', () => reset());

    // ---- Mouse --------------------------------------------------------------

    on(doc, 'pointerlockchange', () => {
        state.locked = Boolean(canvas) && doc.pointerLockElement === canvas;
        // The press that was down when the lock went must not still be
        // held when it comes back.
        if (!state.locked) pressed = false;
        onLock(state.locked);
    });
    on(doc, 'mousemove', (event) => {
        if (!state.locked || !isActive()) return;
        turnBy((event.movementX || 0) * aim.mouse, -(event.movementY || 0) * aim.mouse);
    });
    on(canvas, 'mousedown', (event) => {
        if (!isActive()) return;
        if (!state.locked) {
            if (relock && event.button === 0) lock();
            return;
        }
        if (event.button === 0) pressed = true;
    });
    // On the document, since a press can end anywhere.
    on(doc, 'mouseup', (event) => {
        if (event.button === 0) pressed = false;
    });
    // A menu over the picture would take the mouse away.
    on(canvas, 'contextmenu', (event) => event.preventDefault());

    // The wheel, and a trackpad's pinch, which a browser sends as a wheel
    // with Ctrl held. Not passive: left alone, that pinch zooms the page.
    // Behind a card it is the card's, to scroll with.
    on(doc, 'wheel', (event) => {
        if (!isActive()) return;
        if (event.cancelable) event.preventDefault();
        // A pinch's wheel is small numbers for a large gesture.
        const scale = event.ctrlKey ? 4 : 1;
        state.zoom = wheelZoom(state.zoom, (event.deltaY || 0) * scale, event.deltaMode || 0, sight);
    }, { passive: false });

    // ---- Touch --------------------------------------------------------------

    // A FINGER HELD ON THE VIEW STARTS NOTHING OF THE BROWSER'S
    // OWN (Steve's phone pass on Ember Titans: a touch held on an iPhone
    // sometimes brought up a magnifier). The start is canceled outright.
    // Pointer events come before the touch events they spawn, so the drag
    // below is untouched. What is lost is the click a touch would make, and
    // nothing on the canvas listens for one. Not passive, or the cancel is
    // ignored.
    const keepTouch = (event) => {
        if (event.cancelable !== false) event.preventDefault();
    };
    on(canvas, 'touchstart', keepTouch, { passive: false });

    on(canvas, 'pointerdown', (event) => {
        if (event.pointerType === 'mouse' || !isActive()) return;
        if (drag.id !== null) {
            // A second finger: the two of them pinch the lens, and for as
            // long as they do the first one does not turn the view.
            if (pinch.id !== null || event.pointerId === drag.id) return;
            pinch.id = event.pointerId;
            pinch.x = event.clientX;
            pinch.y = event.clientY;
            pinch.gap = Math.hypot(pinch.x - drag.x, pinch.y - drag.y);
            if (canvas.setPointerCapture) {
                try { canvas.setPointerCapture(event.pointerId); } catch (e) { /* not capturable */ }
            }
            return;
        }
        drag.id = event.pointerId;
        drag.x = event.clientX;
        drag.y = event.clientY;
        if (canvas.setPointerCapture) {
            try { canvas.setPointerCapture(event.pointerId); } catch (e) { /* not capturable */ }
        }
    });
    on(canvas, 'pointermove', (event) => {
        if (pinch.id !== null && (event.pointerId === pinch.id || event.pointerId === drag.id)) {
            const mine = event.pointerId === pinch.id ? pinch : drag;
            mine.x = event.clientX;
            mine.y = event.clientY;
            const gap = Math.hypot(pinch.x - drag.x, pinch.y - drag.y);
            // Fingers apart zooms in, by as much as they have spread.
            if (isActive() && pinch.gap > 8 && gap > 8) state.zoom = clampZoom(state.zoom * (gap / pinch.gap), sight);
            pinch.gap = gap;
            return;
        }
        if (event.pointerId !== drag.id) return;
        if (isActive()) turnBy((event.clientX - drag.x) * aim.touch, level ? 0 : -(event.clientY - drag.y) * aim.touch);
        drag.x = event.clientX;
        drag.y = event.clientY;
    });
    on(canvas, 'pointerup', (event) => {
        if (event.pointerId === pinch.id) {
            pinch.id = null;
            return;
        }
        if (event.pointerId !== drag.id) return;
        if (pinch.id !== null) {
            // The first finger of a pinch has lifted: the one still down
            // carries on as the finger that turns the view.
            drag.id = pinch.id;
            drag.x = pinch.x;
            drag.y = pinch.y;
            pinch.id = null;
            return;
        }
        drag.id = null;
    });
    // A touch the browser took away (a system gesture) ends the drag too,
    // and a pinch with it.
    on(canvas, 'pointercancel', (event) => {
        if (event.pointerId === pinch.id) pinch.id = null;
        if (event.pointerId === drag.id) {
            drag.id = null;
            pinch.id = null;
        }
    });

    // A click, so a thumb, a mouse and Enter on it focused are all the same press.
    on(behindButton, 'click', () => {
        if (isActive()) lookBehind();
    });

    // ---- The frame ----------------------------------------------------------

    /** Spend the held keys, a slider and any look behind into this
     *  frame's turn, move the lens toward the zoom asked for, and say
     *  whether the action is held. */
    function update(delta) {
        const live = isActive();
        state.zoomNow = easedZoom(state.zoomNow, state.zoom, delta, sight, still);
        const x = (held.right ? 1 : 0) - (held.left ? 1 : 0);
        const y = (held.up ? 1 : 0) - (held.down ? 1 : 0);
        ramp.x = x && live ? ramp.x + delta : 0;
        ramp.y = y && live ? ramp.y + delta : 0;
        if (live && (x || y)) {
            turnBy(x * keyRate(ramp.x, aim) * delta, y * keyRate(ramp.y, aim) * delta);
        }
        const asked = live && turns ? turns() : 0;
        if (asked) turnBy(asked * Math.max(0, delta), 0);
        if (level && live && !y) state.pitch = still ? 0 : leveled(state.pitch, delta);
        if (turn) {
            // The turn is the view's own, so the visitor's speed setting
            // does not stretch it: behind is always half way round.
            turn.t += Math.max(0, delta);
            const share = still ? 1 : turnShare(turn.t, aim.behind.seconds);
            state.yaw = wrapYaw(state.yaw + Math.PI * (share - turn.done));
            turn.done = share;
            if (share >= 1) turn = null;
        }
        state.act = live && (held.act || pressed);
        return state;
    }

    /** Ask the browser for the mouse. It may say no, and a refusal is not an
     *  error: the keys still turn the view. */
    function lock() {
        if (!canvas || !canvas.requestPointerLock) return;
        try {
            const asked = canvas.requestPointerLock();
            // (Newer browsers answer with a promise.)
            if (asked && asked.catch) asked.catch(() => {});
        } catch (e) { /* the keys, then */ }
    }

    /** The visitor's look settings. */
    function configure({ speed, invert }) {
        feel.speed = Number.isFinite(speed) && speed > 0 ? speed : 1;
        feel.invert = Boolean(invert);
    }

    /** Let go of everything held: behind a card, and when the window loses
     *  focus. A look behind already under way is finished, not left half
     *  done. THE ZOOM IS KEPT: a pause is not a reason to lose one's place. */
    function reset() {
        held.left = held.right = held.up = held.down = held.act = false;
        pressed = false;
        drag.id = null;
        pinch.id = null;
        ramp.x = ramp.y = 0;
        state.act = false;
        if (turn) {
            state.yaw = wrapYaw(state.yaw + Math.PI * (1 - turn.done));
            turn = null;
        }
    }

    /** Point the view somewhere, inside its limits. */
    function set(yaw, pitch) {
        state.yaw = wrapYaw(yaw);
        state.pitch = clampPitch(pitch, seat);
    }

    /** Set the zoom, inside the lens's limits, at once. */
    function zoomTo(zoom) {
        state.zoom = state.zoomNow = clampZoom(zoom, sight);
    }

    return { state, update, lock, reset, set, zoomTo, configure };
}
