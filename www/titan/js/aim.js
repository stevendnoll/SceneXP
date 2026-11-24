// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * aim.js - a fixed gun's input: where it points and whether it is firing.
 *
 * Three ways in, and any of them alone is enough to play.
 *
 *   MOUSE. The pointer is locked to the canvas and its travel turns the gun.
 *   The left button fires. Losing the lock (Escape, a switch of tabs) is
 *   reported through `onLock`, and the orchestrator pauses on it.
 *
 *   KEYS. Arrows or WASD turn the gun, and Space fires. A held key builds
 *   to its full rate over half a second, so a tap is a nudge and a hold is
 *   a sweep.
 *
 *   TOUCH. A finger dragged on the canvas turns the gun, as on a trackpad,
 *   and a separate fire button is held under the other thumb. Each touch is
 *   followed by its own pointer id, so the two thumbs never borrow each
 *   other's movement, and letting go of one leaves the other working.
 *
 * THE THREE CALLS (ammunition, repair, air support) come in here too, as a
 * key each and, on a touch screen, a button each. A locked pointer cannot
 * click a button, so on a desktop they are keys and the HUD shows which. A
 * call is asked for once per press and handed over once (`takeCalls`).
 *
 * A TAP IS NOT A DRAG. A touch on the canvas that ends quickly, having
 * barely moved, is reported as a tap at that place (`takeTaps`), which is
 * how a finger takes a weapon icon. It still turned the gun by the pixel or
 * two it moved, and nobody can tell.
 *
 * NO THREE. The gun's direction is two plain numbers, `yaw` to the right
 * and `pitch` up, in radians, clamped to the seat's limits. The caller turns
 * a camera with them.
 *
 * A KEY LISTENER MUST ASK WHO HAS FOCUS. Arrow keys and Space mean something
 * to a slider, a radio group and a button, so the start of a hold is left
 * to its target when that target is a form control, is editable, or sits
 * inside an open card. Key-UP is never gated, so a hold begun on the scene
 * always ends.
 *
 * Written to the shared library's rules (settings passed in, nothing
 * imported from the game's other modules), because the next game with a
 * fixed gun will want it. It moves to www/shared/js at release (TASKS T11).
 */

/** Hold an aim inside the seat's limits. */
export function clampAim(yaw, pitch, seat) {
    return {
        yaw: Math.max(-seat.yawLimit, Math.min(seat.yawLimit, yaw)),
        pitch: Math.max(-seat.pitchDown, Math.min(seat.pitchUp, pitch))
    };
}

/** How fast a key held for `held` seconds turns the gun, radians a second. */
export function keyRate(held, aim) {
    const k = Math.max(0, Math.min(1, held / aim.keyRamp));
    return aim.keyRate * (aim.keyFloor + (1 - aim.keyFloor) * k);
}

const KEYS = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    Space: 'fire'
};

/** What a key code means to the gun, or null. */
export function keyOf(code) {
    return KEYS[code] || null;
}

const CALL_KEYS = {
    KeyR: 'ammo', Digit1: 'ammo', Numpad1: 'ammo',
    KeyF: 'repair', Digit2: 'repair', Numpad2: 'repair',
    KeyG: 'air', Digit3: 'air', Numpad3: 'air'
};

/** The three calls. */
export const CALLS = Object.freeze(['ammo', 'repair', 'air']);

/** Which call a key code makes, or null. */
export function callOf(code) {
    return CALL_KEYS[code] || null;
}

/**
 * Whether a touch was a tap: it ended within `tap.seconds` and moved no
 * more than `tap.travel` pixels in all.
 */
export function isTap(milliseconds, travel, tap) {
    return milliseconds >= 0 && milliseconds <= tap.seconds * 1000 && travel <= tap.travel;
}

/**
 * Whether a key press belongs to its target and not to the gun: a form
 * control, something editable, or anything inside an open modal card. A
 * button or a link keeps Space, which presses it, and gives up the arrows,
 * which mean nothing to it.
 */
export function keyBelongsElsewhere(target, key) {
    if (!target) return false;
    const tag = target.tagName ? String(target.tagName).toUpperCase() : '';
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return true;
    if ((tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY') && key === 'fire') return true;
    if (target.isContentEditable) return true;
    for (let el = target; el; el = el.parentElement) {
        if (el.getAttribute && el.getAttribute('aria-modal') === 'true') return true;
    }
    return false;
}

/**
 * Wire a gun's input. `isActive()` says whether the gun is live (false
 * behind a card), and nothing turns or fires while it is not.
 *
 * Returns `{ state, update(delta), lock(), canLock(), reset(), set(yaw,
 * pitch), configure({ speed, invert }), takeCalls(), takeTaps() }`. `state`
 * is `{ yaw, pitch, fire, locked }`, read after `update`.
 *
 * `callButtons` is `{ ammo, repair, air }`, the touch buttons. `tap` is the
 * config's. `onLockError` is told when the browser refuses the mouse.
 * `relock` asks for the mouse again on a click of the canvas while the gun
 * is live without it (a visitor who started on the keys and reaches for the
 * mouse).
 */
export function createAim({
    canvas, fireButton, callButtons = {}, seat, aim, tap = { seconds: 0.3, travel: 14 }, signal,
    isActive = () => true, onLock = () => {}, onLockError = () => {}, relock = false,
    doc = document, win = window
} = {}) {
    const state = { yaw: 0, pitch: 0, fire: false, locked: false };
    // The visitor's settings: every way of turning is scaled by `speed`,
    // and `invert` swaps up and down.
    const feel = { speed: 1, invert: false };
    const calls = { ammo: false, repair: false, air: false };
    let taps = [];
    const held = { left: false, right: false, up: false, down: false, fire: false };
    // Seconds each axis has been held, for the build-up.
    const ramp = { x: 0, y: 0 };
    const press = { mouse: false, touch: false };
    const drag = { id: null, x: 0, y: 0, since: 0, travel: 0 };
    let fireId = null;
    const on = (target, type, fn, extra) => {
        if (target && target.addEventListener) target.addEventListener(type, fn, { signal, ...extra });
    };

    function turn(dYaw, dPitch) {
        const up = feel.invert ? -dPitch : dPitch;
        const next = clampAim(state.yaw + dYaw * feel.speed, state.pitch + up * feel.speed, seat);
        state.yaw = next.yaw;
        state.pitch = next.pitch;
    }

    // ---- Keys ---------------------------------------------------------------

    on(doc, 'keydown', (event) => {
        const call = callOf(event.code);
        if (call) {
            // Once per press: a held key repeats, and a call is not a trigger.
            if (event.defaultPrevented || event.repeat || !isActive()) return;
            if (event.ctrlKey || event.metaKey || event.altKey) return;
            if (keyBelongsElsewhere(event.target, call)) return;
            event.preventDefault();
            calls[call] = true;
            return;
        }
        const key = keyOf(event.code);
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
        // firing when it comes back.
        if (!state.locked) press.mouse = false;
        onLock(state.locked);
    });
    on(doc, 'mousemove', (event) => {
        if (!state.locked || !isActive()) return;
        turn((event.movementX || 0) * aim.mouse, -(event.movementY || 0) * aim.mouse);
    });
    on(doc, 'pointerlockerror', () => onLockError());
    on(canvas, 'mousedown', (event) => {
        if (!isActive() || event.button !== 0) return;
        if (!state.locked) {
            if (relock) lock();
            return;
        }
        press.mouse = true;
    });
    // On the document, since a press can end anywhere.
    on(doc, 'mouseup', (event) => {
        if (event.button === 0) press.mouse = false;
    });

    // ---- Touch --------------------------------------------------------------

    on(canvas, 'pointerdown', (event) => {
        if (event.pointerType === 'mouse' || !isActive() || drag.id !== null) return;
        drag.id = event.pointerId;
        drag.x = event.clientX;
        drag.y = event.clientY;
        drag.since = event.timeStamp || 0;
        drag.travel = 0;
        if (canvas.setPointerCapture) {
            try { canvas.setPointerCapture(event.pointerId); } catch (e) { /* not capturable */ }
        }
    });
    on(canvas, 'pointermove', (event) => {
        if (event.pointerId !== drag.id) return;
        if (isActive()) turn((event.clientX - drag.x) * aim.touch, -(event.clientY - drag.y) * aim.touch);
        drag.travel += Math.hypot(event.clientX - drag.x, event.clientY - drag.y);
        drag.x = event.clientX;
        drag.y = event.clientY;
    });
    on(canvas, 'pointerup', (event) => {
        if (event.pointerId !== drag.id) return;
        drag.id = null;
        if (isActive() && isTap((event.timeStamp || 0) - drag.since, drag.travel, tap)) {
            taps.push({ x: event.clientX, y: event.clientY });
        }
    });
    // A touch the browser took away (a system gesture) was not a tap.
    on(canvas, 'pointercancel', (event) => {
        if (event.pointerId === drag.id) drag.id = null;
    });

    // The three calls, as buttons. A click, so a thumb, a mouse and Enter
    // on a focused button are all the same press.
    for (const call of CALLS) {
        on(callButtons[call], 'click', () => {
            if (isActive()) calls[call] = true;
        });
    }

    on(fireButton, 'pointerdown', (event) => {
        if (!isActive() || fireId !== null) return;
        event.preventDefault();
        fireId = event.pointerId;
        press.touch = true;
        if (fireButton.setPointerCapture) {
            try { fireButton.setPointerCapture(event.pointerId); } catch (e) { /* not capturable */ }
        }
    });
    const endFire = (event) => {
        if (event.pointerId !== fireId) return;
        fireId = null;
        press.touch = false;
    };
    on(fireButton, 'pointerup', endFire);
    on(fireButton, 'pointercancel', endFire);
    // A long press on a button is a context menu on some phones.
    on(fireButton, 'contextmenu', (event) => event.preventDefault());

    // ---- The frame ----------------------------------------------------------

    /** Spend the held keys into this frame's turn, and say whether the gun
     *  is firing. */
    function update(delta) {
        const live = isActive();
        const x = (held.right ? 1 : 0) - (held.left ? 1 : 0);
        const y = (held.up ? 1 : 0) - (held.down ? 1 : 0);
        ramp.x = x && live ? ramp.x + delta : 0;
        ramp.y = y && live ? ramp.y + delta : 0;
        if (live && (x || y)) {
            turn(x * keyRate(ramp.x, aim) * delta, y * keyRate(ramp.y, aim) * delta);
        }
        state.fire = live && (held.fire || press.mouse || press.touch);
        return state;
    }

    /** Ask the browser for the mouse. It may say no, and a refusal is not an
     *  error: the keys still aim. */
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
    function configure({ speed = feel.speed, invert = feel.invert } = {}) {
        feel.speed = Number.isFinite(speed) && speed > 0 ? speed : 1;
        feel.invert = Boolean(invert);
    }

    /** The calls asked for since last time, each handed over once. */
    function takeCalls() {
        const out = { ...calls };
        calls.ammo = calls.repair = calls.air = false;
        return out;
    }

    /** The taps since last time, as `{ x, y }` in the page's pixels. */
    function takeTaps() {
        const out = taps;
        taps = [];
        return out;
    }

    /** Let go of everything held: on a pause, and when the window loses focus. */
    function reset() {
        held.left = held.right = held.up = held.down = held.fire = false;
        press.mouse = press.touch = false;
        drag.id = null;
        fireId = null;
        ramp.x = ramp.y = 0;
        state.fire = false;
        calls.ammo = calls.repair = calls.air = false;
        taps = [];
    }

    /** Point the gun somewhere, inside its limits. */
    function set(yaw, pitch) {
        const next = clampAim(yaw, pitch, seat);
        state.yaw = next.yaw;
        state.pitch = next.pitch;
    }

    return { state, update, lock, canLock, reset, set, configure, takeCalls, takeTaps };
}
