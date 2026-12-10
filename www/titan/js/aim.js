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
 * THE GUN'S SIGHT ZOOMS (Steve's look at the round after T6: "It would be
 * cool if the user could zoom in and out"). The wheel zooms smoothly, a
 * trackpad's pinch is a wheel to the browser and does the same, Z and X (or
 * plus and minus) step in and out through the sight's `stops`, two fingers
 * on the canvas pinch, and a touch screen has a button that goes round the
 * stops. What comes of it is one number, `state.zoom`, from the sight's
 * `min` (the whole view, which is where every run begins) to its `max`,
 * and `state.zoomNow`, which eases toward it so the view glides. THE GUN
 * TURNS MORE SLOWLY ZOOMED IN, by exactly the zoom, so the same sweep of
 * the hand crosses the same share of the frame at any zoom.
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
 * fixed gun will want it. It moves to www/shared/js in a pull request of
 * its own, after the release (TASKS T11, left out of it on 2026-11-29 so
 * the release changed nothing a visitor could not see).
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

const ZOOM_KEYS = {
    KeyZ: 1, Equal: 1, NumpadAdd: 1,
    KeyX: -1, Minus: -1, NumpadSubtract: -1
};

/** Which way a key code zooms: 1 in, -1 out, or 0. */
export function zoomKeyOf(code) {
    return ZOOM_KEYS[code] || 0;
}

/** A zoom held inside the sight's limits. Anything that is not a number is
 *  the whole view. */
export function clampZoom(value, sight) {
    if (!Number.isFinite(value)) return sight.min;
    return Math.max(sight.min, Math.min(sight.max, value));
}

/**
 * The stop a step `way` (1 in, -1 out) from `zoom` reaches: the next of the
 * sight's `stops` that way, and the last one at either end. With `round`, a
 * step in from the last stop goes back to the first, which is how one
 * button reaches all of them.
 */
export function nextStop(zoom, way, sight, round = false) {
    const stops = sight.stops;
    const slack = 0.02;
    if (way > 0) {
        const next = stops.find((stop) => stop > zoom + slack);
        if (next !== undefined) return next;
        return round ? stops[0] : stops[stops.length - 1];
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

/** `now` eased toward `want` over `delta` seconds, at the sight's `rate`.
 *  With `snap` it is there at once, which is what calmer effects ask for. */
export function easedZoom(now, want, delta, sight, snap = false) {
    if (snap || !(delta > 0)) return snap ? want : now;
    const next = now + (want - now) * (1 - Math.exp(-sight.rate * delta));
    return Math.abs(want - next) < 0.002 ? want : next;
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

/** Whether Space presses `target`: a button, a link, or a box to tick. */
export function pressable(target) {
    const tag = target && target.tagName ? String(target.tagName).toUpperCase() : '';
    if (tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY') return true;
    return tag === 'INPUT' && ['button', 'submit', 'reset', 'checkbox', 'radio'].includes(String(target.type || '').toLowerCase());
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
 * Returns `{ state, update(delta, { snap }), lock(), canLock(), reset(),
 * set(yaw, pitch), zoomTo(zoom), configure({ speed, invert }), takeCalls(),
 * takeTaps() }`. `state` is `{ yaw, pitch, fire, locked, zoom, zoomNow }`,
 * read after `update`.
 *
 * `callButtons` is `{ ammo, repair, air }`, the touch buttons. `zoomButton`
 * is the touch button that goes round the sight's stops, and `sight` the
 * zoom's settings (`{ min, max, stops, wheel, rate }`), without which the
 * gun has no zoom at all. `tap` is the config's. `onLockError` is told when the browser refuses the mouse.
 * `relock` asks for the mouse again on a click of the canvas while the gun
 * is live without it (a visitor who started on the keys and reaches for the
 * mouse).
 */
export function createAim({
    canvas, fireButton, callButtons = {}, zoomButton = null, sight = null, seat, aim,
    tap = { seconds: 0.3, travel: 14 }, signal,
    isActive = () => true, onLock = () => {}, onLockError = () => {}, relock = false,
    doc = document, win = window
} = {}) {
    const state = { yaw: 0, pitch: 0, fire: false, locked: false, zoom: 1, zoomNow: 1 };
    // The second finger of a pinch, and how far apart the two were.
    const pinch = { id: null, x: 0, y: 0, gap: 0 };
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
        // Slower by the zoom, so a sweep crosses the same share of the frame.
        const rate = feel.speed / state.zoomNow;
        const next = clampAim(state.yaw + dYaw * rate, state.pitch + up * rate, seat);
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
        const way = sight ? zoomKeyOf(event.code) : 0;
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
        // A HELD TRIGGER NEVER PRESSES A BUTTON (the accessibility sweep,
        // 2026-11-29). Firing with Space, a visitor is often holding it as
        // the last titan falls, and the ending's Skip takes the focus. A
        // browser presses a focused button on the key's release if its
        // repeats reached it, so letting go of the trigger skipped the
        // ending. A repeat is never a press begun on the button itself.
        if (key === 'fire' && event.repeat && pressable(event.target)) {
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

    // The wheel, and a trackpad's pinch, which a browser sends as a wheel
    // with Ctrl held. Not passive: left alone, that pinch zooms the page.
    on(doc, 'wheel', (event) => {
        if (!sight || !isActive()) return;
        if (event.cancelable) event.preventDefault();
        // A pinch's wheel is small numbers for a large gesture.
        const scale = event.ctrlKey ? 4 : 1;
        state.zoom = wheelZoom(state.zoom, (event.deltaY || 0) * scale, event.deltaMode || 0, sight);
    }, { passive: false });

    // ---- Touch --------------------------------------------------------------

    // A FINGER HELD ON THE VIEW OR THE TRIGGER STARTS NOTHING OF THE
    // BROWSER'S OWN (Steve's phone pass, 2026-11-29: a touch held on an
    // iPhone sometimes brought up a magnifier). The page turns selection off
    // and the canvas takes every touch (touch-action: none), but not every
    // iOS version honors those at the start of a long press, so the start is
    // canceled outright, as the site's other touch views do (the shared pan
    // part). Pointer events come before the touch events they spawn, so the
    // drag, the pinch and the tap below are untouched. What is lost is the
    // click a touch would make, and nothing here listens for one: the
    // trigger is held by its pointer, and the calls and the sight's button,
    // which are clicked, are left alone. Not passive, or the cancel is
    // ignored. Canceled whether or not the gun is live, since a long press
    // during the opening is as unwanted as one during a run.
    const keepTouch = (event) => {
        if (event.cancelable !== false) event.preventDefault();
    };
    on(canvas, 'touchstart', keepTouch, { passive: false });
    on(fireButton, 'touchstart', keepTouch, { passive: false });

    on(canvas, 'pointerdown', (event) => {
        if (event.pointerType === 'mouse' || !isActive()) return;
        if (drag.id !== null) {
            // A second finger: the two of them pinch the sight, and for as
            // long as they do the first one does not turn the gun.
            if (!sight || pinch.id !== null || event.pointerId === drag.id) return;
            pinch.id = event.pointerId;
            pinch.x = event.clientX;
            pinch.y = event.clientY;
            pinch.gap = Math.hypot(pinch.x - drag.x, pinch.y - drag.y);
            // Whatever the first finger was doing, it was not a tap.
            drag.travel = Infinity;
            if (canvas.setPointerCapture) {
                try { canvas.setPointerCapture(event.pointerId); } catch (e) { /* not capturable */ }
            }
            return;
        }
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
        if (isActive()) turn((event.clientX - drag.x) * aim.touch, -(event.clientY - drag.y) * aim.touch);
        drag.travel += Math.hypot(event.clientX - drag.x, event.clientY - drag.y);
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
            // carries on as the finger that aims.
            drag.id = pinch.id;
            drag.x = pinch.x;
            drag.y = pinch.y;
            pinch.id = null;
            return;
        }
        drag.id = null;
        if (isActive() && isTap((event.timeStamp || 0) - drag.since, drag.travel, tap)) {
            taps.push({ x: event.clientX, y: event.clientY });
        }
    });
    // A touch the browser took away (a system gesture) was not a tap.
    on(canvas, 'pointercancel', (event) => {
        if (event.pointerId === pinch.id) pinch.id = null;
        if (event.pointerId === drag.id) {
            drag.id = null;
            pinch.id = null;
        }
    });

    // The sight's button, for a thumb: round the stops, and back to the
    // whole view after the last.
    on(zoomButton, 'click', () => {
        if (sight && isActive()) state.zoom = nextStop(state.zoom, 1, sight, true);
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

    /** Spend the held keys into this frame's turn, move the sight toward
     *  the zoom asked for (at once, with `snap`), and say whether the gun
     *  is firing. */
    function update(delta, { snap = false } = {}) {
        const live = isActive();
        if (sight) state.zoomNow = easedZoom(state.zoomNow, state.zoom, delta, sight, snap);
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
        pinch.id = null;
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

    /** Set the sight's zoom, inside its limits, with no glide: a run begins
     *  on the whole view. */
    function zoomTo(zoom) {
        state.zoom = sight ? clampZoom(zoom, sight) : 1;
        state.zoomNow = state.zoom;
    }

    return { state, update, lock, canLock, reset, set, zoomTo, configure, takeCalls, takeTaps };
}
