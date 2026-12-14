// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * look.js - a fixed seat's input: where the view points, what is held, and
 * what was pressed.
 *
 * ADAPTED FROM EMBER TITANS' aim.js (www/titan/js/aim.js), which was written
 * to be taken. What is the same: three ways in, each enough alone, a key
 * that asks who has focus before it acts, and a touch that starts nothing
 * of the browser's own. What is different is what a night at a fire needs:
 *
 *   THE VIEW TURNS ALL THE WAY ROUND. The Titans' gun is held inside a
 *   quarter turn. Here the yaw wraps, since what matters is very often
 *   behind the visitor.
 *
 *   ONE THING IS HELD, NOT FIRED (`state.act`): the left button, Space, or
 *   a thumb on the action button. What it does is decided elsewhere (it
 *   feeds the fire when the view is on the fire, TASKS N3). This file only
 *   says that it is down.
 *
 *   THREE THINGS ARE PRESSED, each handed over once (`takePresses`): a
 *   BURNING STICK thrown where the view points (`brand`: E, the right
 *   button, a button for a thumb), a flare (F, which is N5's and does
 *   nothing yet), and LOOK BEHIND (B, a button for a thumb). The right
 *   button was the flare's until 2026-12-13: a stick is thrown several
 *   times a night and a flare twice, so the stick has the better button.
 *
 *   LOOK BEHIND TURNS THE VIEW ITSELF, half way round, eased over a third
 *   of a second, toward the side last set with `setSide` (the side a sound
 *   came from, once there are sounds). A phone needs it: a full turn is
 *   several swipes, and the sound will often say "behind you" (PRD 9). With
 *   `still`, for a visitor who asks for less motion, it is a cut.
 *
 *   NO ZOOM, and no taps.
 *
 * Three ways in, and any of them alone is enough.
 *
 *   MOUSE. The pointer is locked to the canvas and its travel turns the
 *   view. Losing the lock (Escape, a switch of tabs) is reported through
 *   `onLock`.
 *
 *   KEYS. Arrows or WASD turn. A held key builds to its full rate over
 *   half a second, so a tap is a nudge and a hold is a sweep.
 *
 *   TOUCH. A finger dragged on the canvas turns the view, as on a
 *   trackpad. The action button is held under the other thumb, each
 *   followed by its own pointer id, so the two thumbs never borrow each
 *   other's movement.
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

/** A pitch held inside the seat's limits. */
export function clampPitch(pitch, seat) {
    return Math.max(-seat.pitchDown, Math.min(seat.pitchUp, pitch));
}

/** How fast a key held for `held` seconds turns the view, radians a second. */
export function keyRate(held, aim) {
    const k = Math.max(0, Math.min(1, held / aim.keyRamp));
    return aim.keyRate * (aim.keyFloor + (1 - aim.keyFloor) * k);
}

const KEYS = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    Space: 'act'
};

/** What a key code means to the view, or null. */
export function keyOf(code) {
    return KEYS[code] || null;
}

const PRESS_KEYS = { KeyF: 'flare', KeyB: 'behind', KeyE: 'brand' };

/** The three presses. */
export const PRESSES = Object.freeze(['flare', 'behind', 'brand']);

/** Which press a key code makes, or null. */
export function pressOf(code) {
    return PRESS_KEYS[code] || null;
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
 * Wire a seat's input. `isActive()` says whether the view is live (false
 * behind a card), and nothing turns, holds or presses while it is not.
 *
 * Returns `{ state, update(delta), lock(), canLock(), reset(),
 * set(yaw, pitch), configure({ speed, invert, still }), setSide(side),
 * lookBehind(), takePresses() }`. `state` is
 * `{ yaw, pitch, act, locked, turning }`, read after `update`.
 *
 * `actButton` is the touch button that is held, and `pressButtons` is
 * `{ flare, behind, brand }`, the touch buttons that are pressed. `seat` is the
 * config's (`pitchUp`, `pitchDown`) and `aim` its `aim`. `still` makes a
 * look behind a cut. `onLockError` is told when the browser refuses the
 * mouse. `relock` asks for the mouse again on a click of the canvas while
 * the view is live without it.
 */
export function createLook({
    canvas, actButton = null, pressButtons = {}, seat, aim, signal, still = false,
    isActive = () => true, onLock = () => {}, onLockError = () => {}, relock = false,
    doc = document, win = window
} = {}) {
    const state = { yaw: 0, pitch: 0, act: false, locked: false, turning: false };
    // The visitor's settings: every way of turning is scaled by `speed`,
    // `invert` swaps up and down, and `still` cuts where it would ease.
    const feel = { speed: 1, invert: false, still: Boolean(still) };
    const presses = { flare: false, behind: false, brand: false };
    const held = { left: false, right: false, up: false, down: false, act: false };
    // Seconds each axis has been held, for the build-up.
    const ramp = { x: 0, y: 0 };
    const press = { mouse: false, touch: false };
    const drag = { id: null, x: 0, y: 0 };
    let actId = null;
    // A look behind under way: which way, and how far through it is.
    let side = 1;
    let turn = null;
    const on = (target, type, fn, extra) => {
        if (target && target.addEventListener) target.addEventListener(type, fn, { signal, ...extra });
    };

    function turnBy(dYaw, dPitch) {
        const up = feel.invert ? -dPitch : dPitch;
        state.yaw = wrapYaw(state.yaw + dYaw * feel.speed);
        state.pitch = clampPitch(state.pitch + up * feel.speed, seat);
    }

    /** Begin a look behind, unless one is under way. */
    function lookBehind() {
        if (turn) return;
        turn = { side, t: 0, done: 0 };
    }

    function ask(name) {
        presses[name] = true;
        if (name === 'behind') lookBehind();
    }

    // ---- Keys ---------------------------------------------------------------

    on(doc, 'keydown', (event) => {
        const pressed = pressOf(event.code);
        if (pressed) {
            // Once per press: a held key repeats, and a press is not a hold.
            if (event.defaultPrevented || event.repeat || !isActive()) return;
            if (event.ctrlKey || event.metaKey || event.altKey) return;
            if (keyBelongsElsewhere(event.target, pressed)) return;
            event.preventDefault();
            ask(pressed);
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
        if (!state.locked) press.mouse = false;
        onLock(state.locked);
    });
    on(doc, 'mousemove', (event) => {
        if (!state.locked || !isActive()) return;
        turnBy((event.movementX || 0) * aim.mouse, -(event.movementY || 0) * aim.mouse);
    });
    on(doc, 'pointerlockerror', () => onLockError());
    on(canvas, 'mousedown', (event) => {
        if (!isActive()) return;
        if (!state.locked) {
            if (relock && event.button === 0) lock();
            return;
        }
        if (event.button === 0) press.mouse = true;
        if (event.button === 2) ask('brand');
    });
    // On the document, since a press can end anywhere.
    on(doc, 'mouseup', (event) => {
        if (event.button === 0) press.mouse = false;
    });
    // The right button throws a burning stick, and is not a menu.
    on(canvas, 'contextmenu', (event) => event.preventDefault());

    // ---- Touch --------------------------------------------------------------

    // A FINGER HELD ON THE VIEW OR A BUTTON STARTS NOTHING OF THE BROWSER'S
    // OWN (Steve's phone pass on Ember Titans: a touch held on an iPhone
    // sometimes brought up a magnifier). The start is canceled outright.
    // Pointer events come before the touch events they spawn, so the drag
    // below is untouched. What is lost is the click a touch would make, and
    // nothing on the canvas or the held button listens for one. Not passive,
    // or the cancel is ignored.
    const keepTouch = (event) => {
        if (event.cancelable !== false) event.preventDefault();
    };
    on(canvas, 'touchstart', keepTouch, { passive: false });
    on(actButton, 'touchstart', keepTouch, { passive: false });

    on(canvas, 'pointerdown', (event) => {
        if (event.pointerType === 'mouse' || !isActive() || drag.id !== null) return;
        drag.id = event.pointerId;
        drag.x = event.clientX;
        drag.y = event.clientY;
        if (canvas.setPointerCapture) {
            try { canvas.setPointerCapture(event.pointerId); } catch (e) { /* not capturable */ }
        }
    });
    on(canvas, 'pointermove', (event) => {
        if (event.pointerId !== drag.id) return;
        if (isActive()) turnBy((event.clientX - drag.x) * aim.touch, -(event.clientY - drag.y) * aim.touch);
        drag.x = event.clientX;
        drag.y = event.clientY;
    });
    const endDrag = (event) => {
        if (event.pointerId === drag.id) drag.id = null;
    };
    on(canvas, 'pointerup', endDrag);
    // A touch the browser took away (a system gesture) ends the drag too.
    on(canvas, 'pointercancel', endDrag);

    // The presses, as buttons. A click, so a thumb, a mouse and Enter on a
    // focused button are all the same press.
    for (const name of PRESSES) {
        on(pressButtons[name], 'click', () => {
            if (isActive()) ask(name);
        });
    }

    on(actButton, 'pointerdown', (event) => {
        if (!isActive() || actId !== null) return;
        event.preventDefault();
        actId = event.pointerId;
        press.touch = true;
        if (actButton.setPointerCapture) {
            try { actButton.setPointerCapture(event.pointerId); } catch (e) { /* not capturable */ }
        }
    });
    const endAct = (event) => {
        if (event.pointerId !== actId) return;
        actId = null;
        press.touch = false;
    };
    on(actButton, 'pointerup', endAct);
    on(actButton, 'pointercancel', endAct);
    // A long press on a button is a context menu on some phones.
    on(actButton, 'contextmenu', (event) => event.preventDefault());

    // ---- The frame ----------------------------------------------------------

    /** Spend the held keys and any look behind into this frame's turn, and
     *  say whether the action is held. */
    function update(delta) {
        const live = isActive();
        const x = (held.right ? 1 : 0) - (held.left ? 1 : 0);
        const y = (held.up ? 1 : 0) - (held.down ? 1 : 0);
        ramp.x = x && live ? ramp.x + delta : 0;
        ramp.y = y && live ? ramp.y + delta : 0;
        if (live && (x || y)) {
            turnBy(x * keyRate(ramp.x, aim) * delta, y * keyRate(ramp.y, aim) * delta);
        }
        if (turn) {
            // The turn is the view's own, so the visitor's speed setting
            // does not stretch it: behind is always half way round.
            turn.t += Math.max(0, delta);
            const share = feel.still ? 1 : turnShare(turn.t, aim.behind.seconds);
            state.yaw = wrapYaw(state.yaw + turn.side * Math.PI * (share - turn.done));
            turn.done = share;
            if (share >= 1) turn = null;
        }
        state.turning = Boolean(turn);
        state.act = live && (held.act || press.mouse || press.touch);
        return state;
    }

    /** Ask the browser for the mouse. It may say no, and a refusal is not an
     *  error: the keys still turn the view. */
    function lock() {
        if (!canLock()) return;
        try {
            const asked = canvas.requestPointerLock();
            // Newer browsers answer with a promise, older ones with an event.
            if (asked && asked.catch) asked.catch(() => onLockError());
        } catch (e) {
            onLockError();
        }
    }

    /** Whether this browser can hand over the mouse at all. */
    function canLock() {
        return Boolean(canvas && canvas.requestPointerLock);
    }

    /** The visitor's look settings. */
    function configure({ speed = feel.speed, invert = feel.invert, still: quiet = feel.still } = {}) {
        feel.speed = Number.isFinite(speed) && speed > 0 ? speed : 1;
        feel.invert = Boolean(invert);
        feel.still = Boolean(quiet);
    }

    /** Which way the next look behind turns: 1 to the right, -1 to the left. */
    function setSide(next) {
        side = next < 0 ? -1 : 1;
    }

    /** The presses asked for since last time, each handed over once. */
    function takePresses() {
        const out = { ...presses };
        presses.flare = presses.behind = presses.brand = false;
        return out;
    }

    /** Let go of everything held: behind a card, and when the window loses
     *  focus. A look behind already under way is finished, not left half
     *  done. */
    function reset() {
        held.left = held.right = held.up = held.down = held.act = false;
        press.mouse = press.touch = false;
        drag.id = null;
        actId = null;
        ramp.x = ramp.y = 0;
        state.act = false;
        presses.flare = presses.behind = presses.brand = false;
        if (turn) {
            state.yaw = wrapYaw(state.yaw + turn.side * Math.PI * (1 - turn.done));
            turn = null;
            state.turning = false;
        }
    }

    /** Point the view somewhere, inside its limits. */
    function set(yaw, pitch) {
        state.yaw = wrapYaw(yaw);
        state.pitch = clampPitch(pitch, seat);
    }

    return { state, update, lock, canLock, reset, set, configure, setSide, lookBehind, takePresses };
}
