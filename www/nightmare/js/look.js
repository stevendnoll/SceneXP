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
 *   THE VIEW ZOOMS (Steve, 2026-12-20: "Could we please enable a zooming
 *   (with the +/- keys, mouse scroll wheel, and pinch gestures)? Maybe we
 *   could borrow the zoom logic from the www/titan scene"). It is the
 *   Titans' sight, as written there: the wheel zooms smoothly, a
 *   trackpad's pinch is a wheel to the browser and does the same, plus and
 *   minus (or Z and X) step in and out through the lens's `stops`, and two
 *   fingers on the canvas pinch. What comes of it is one number,
 *   `state.zoom`, from the lens's `min` (the whole view, where every night
 *   begins) to its `max`, and `state.zoomNow`, which eases toward it so
 *   the view glides (and does not, for a visitor who asks for less
 *   motion). THE VIEW TURNS MORE SLOWLY ZOOMED IN, by exactly the zoom, so
 *   the same sweep of the hand crosses the same share of the frame. A look
 *   behind is still half a turn. NOTHING OF THE RULE ZOOMS: the flashlight
 *   is as wide as it was and points where the view points, so what a
 *   closer look costs is the edges of the picture, and nothing else.
 *
 *   A THUMB HELD ON A SIDE OF THE PICTURE TURNS THE VIEW THAT WAY (Steve,
 *   2026-12-23: "The last time I tested on a phone panning left and right
 *   got a little tedious. Instead of having to swipe to look left and
 *   right, could the user simple tap and hold a side of the screen?"). A
 *   whole turn was five or six swipes, and a night is spent turning. Now a
 *   finger that RESTS on the left or right of the picture (`aim.hold`:
 *   `after` seconds without wandering `slack` pixels) turns the view that
 *   way for as long as it stays down, building to its rate as a held key
 *   does, so a short hold is a nudge and a long one is a sweep. A SWIPE IS
 *   STILL A SWIPE: a finger that moves before it has rested is dragging,
 *   as it always did, and is never taken for a hold. While it holds, up
 *   and down under the thumb still tilt the view, sliding to the other
 *   side turns the other way, and the middle of the picture turns nothing.
 *   The other thumb is free for the action button all the while.
 *
 *   No taps.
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
 *   trackpad, and one held still on a side of it keeps the view turning
 *   that way. The action button is held under the other thumb, each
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

/**
 * Which side of the picture a finger is on, for a hold: -1 for the left,
 * 1 for the right, and 0 in the middle, which turns nothing. `x` is where
 * the finger is, `left` and `width` the picture's own edge and width, in
 * the same pixels, and `hold` the config's `aim.hold`, whose `side` is the
 * share of the width at each edge that turns. A picture with no width has
 * no sides.
 */
export function holdSide(x, left, width, hold) {
    if (!hold || !(width > 0)) return 0;
    const share = (x - left) / width;
    if (share < hold.side) return -1;
    if (share > 1 - hold.side) return 1;
    return 0;
}

/** How fast a thumb held for `held` seconds turns the view, radians a
 *  second: from `floor` of its rate to all of it over `ramp` seconds. */
export function holdRate(held, hold) {
    const k = hold.ramp > 0 ? Math.max(0, Math.min(1, held / hold.ramp)) : 1;
    return hold.rate * (hold.floor + (1 - hold.floor) * k);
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
 * set(yaw, pitch), zoomTo(zoom, glide), configure({ speed, invert, still }),
 * setSide(side), lookBehind(), takePresses(), setStruggle(on) }`. `state` is
 * `{ yaw, pitch, act, locked, turning, zoom, zoomNow, panning }`, read after
 * `update`. (`panning` is which way a held thumb is turning the view, -1,
 * 0 or 1.)
 *
 * `actButton` is the touch button that is held, and `pressButtons` is
 * `{ flare, behind, brand }`, the touch buttons that are pressed. `seat` is the
 * config's (`pitchUp`, `pitchDown`) and `aim` its `aim`, whose `hold` is
 * the thumb held on a side of the picture (without it there is no such
 * thing, and a finger only drags). `sight` is the
 * zoom's settings (`{ min, max, stops, wheel, rate }`, the config's
 * `lens.zoom`), without which the view has no zoom at all. `still` makes a
 * look behind a cut, and a zoom one too. `onLockError` is told when the browser refuses the
 * mouse. `relock` asks for the mouse again on a click of the canvas while
 * the view is live without it. `letters` off leaves W, A, S and D to
 * somebody else (the walk, walkplay.js), and the arrows still turn the view.
 */
export function createLook({
    canvas, actButton = null, pressButtons = {}, sight = null, seat, aim, signal, still = false,
    isActive = () => true, onLock = () => {}, onLockError = () => {}, relock = false, letters = true,
    doc = document, win = window
} = {}) {
    const state = { yaw: 0, pitch: 0, act: false, locked: false, turning: false, zoom: 1, zoomNow: 1, panning: 0 };
    // The second finger of a pinch, and how far apart the two were.
    const pinch = { id: null, x: 0, y: 0, gap: 0 };
    // The visitor's settings: every way of turning is scaled by `speed`,
    // `invert` swaps up and down, and `still` cuts where it would ease.
    const feel = { speed: 1, invert: false, still: Boolean(still) };
    const presses = { flare: false, behind: false, brand: false };
    const held = { left: false, right: false, up: false, down: false, act: false };
    // Seconds each axis has been held, for the build-up.
    const ramp = { x: 0, y: 0 };
    const press = { mouse: false, touch: false };
    // The finger on the picture: where it is, where it came down, how long
    // it has rested there (`rest`), whether it has wandered off (`moved`,
    // which makes it a swipe for good), whether it is holding the view in
    // a turn (`holding`), and for how long it has turned it (`ramp`).
    const drag = { id: null, x: 0, y: 0, fromX: 0, fromY: 0, rest: 0, moved: false, holding: false, ramp: 0 };
    const hold = aim && aim.hold ? aim.hold : null;
    let actId = null;
    // Whether one of them has hold of the visitor (`setStruggle`).
    let struggle = false;
    // A look behind under way: which way, and how far through it is.
    let side = 1;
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
        const key = letters || !/^Key/.test(event.code) ? keyOf(event.code) : null;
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

    // The wheel, and a trackpad's pinch, which a browser sends as a wheel
    // with Ctrl held. Not passive: left alone, that pinch zooms the page.
    // Behind a card it is the card's, to scroll with.
    on(doc, 'wheel', (event) => {
        if (!sight || !isActive()) return;
        if (event.cancelable) event.preventDefault();
        // A pinch's wheel is small numbers for a large gesture.
        const scale = event.ctrlKey ? 4 : 1;
        state.zoom = wheelZoom(state.zoom, (event.deltaY || 0) * scale, event.deltaMode || 0, sight);
    }, { passive: false });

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
        if (event.pointerType === 'mouse' || !isActive()) return;
        // WITH ONE OF THEM IN THE VISITOR'S FACE, A TOUCH ANYWHERE IS THE
        // ACTION (`setStruggle`): the view is not theirs to turn, the
        // thumb's button is under the dark, and nobody looks for a button
        // with a thing on them. Each touch is one press, until it lifts.
        if (struggle) {
            if (actId !== null) return;
            actId = event.pointerId;
            press.touch = true;
            return;
        }
        if (drag.id !== null) {
            // A second finger: the two of them pinch the lens, and for as
            // long as they do the first one does not turn the view.
            if (!sight || pinch.id !== null || event.pointerId === drag.id) return;
            pinch.id = event.pointerId;
            pinch.x = event.clientX;
            pinch.y = event.clientY;
            pinch.gap = Math.hypot(pinch.x - drag.x, pinch.y - drag.y);
            // Two fingers are a pinch, and the first is no longer a hold.
            drag.moved = true;
            drag.holding = false;
            if (canvas.setPointerCapture) {
                try { canvas.setPointerCapture(event.pointerId); } catch (e) { /* not capturable */ }
            }
            return;
        }
        drag.id = event.pointerId;
        drag.x = drag.fromX = event.clientX;
        drag.y = drag.fromY = event.clientY;
        drag.rest = drag.ramp = 0;
        drag.moved = drag.holding = false;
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
        // A finger that wanders before it has rested is a swipe, for as
        // long as it is down.
        if (!drag.holding && Math.hypot(event.clientX - drag.fromX, event.clientY - drag.fromY) > (hold ? hold.slack : 0)) drag.moved = true;
        // HOLDING, the turn is the hold's (`update`): what the thumb does
        // from side to side says which way, and only up and down drags.
        const across = drag.holding ? 0 : event.clientX - drag.x;
        if (isActive()) turnBy(across * aim.touch, -(event.clientY - drag.y) * aim.touch);
        drag.x = event.clientX;
        drag.y = event.clientY;
    });
    on(canvas, 'pointerup', (event) => {
        if (event.pointerId === actId) {
            actId = null;
            press.touch = false;
            return;
        }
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
        drag.holding = false;
    });
    // A touch the browser took away (a system gesture) ends the drag too,
    // and a pinch with it.
    on(canvas, 'pointercancel', (event) => {
        if (event.pointerId === actId) {
            actId = null;
            press.touch = false;
        }
        if (event.pointerId === pinch.id) pinch.id = null;
        if (event.pointerId === drag.id) {
            drag.id = null;
            drag.holding = false;
            pinch.id = null;
        }
    });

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

    /** Where the picture is on the screen: its left edge and its width. */
    function pictureBox() {
        const box = canvas && canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : null;
        if (box && box.width > 0) return { left: box.left, width: box.width };
        return { left: 0, width: (win && win.innerWidth) || 0 };
    }

    /** A THUMB HELD ON A SIDE OF THE PICTURE (`aim.hold`): once it has
     *  rested long enough it holds, and holding it turns the view toward
     *  the side it is on. Returns which way it turned, -1, 0 or 1. */
    function spendHold(delta, live) {
        if (!hold || drag.id === null || pinch.id !== null || struggle || !live) {
            drag.holding = false;
            drag.ramp = 0;
            return 0;
        }
        if (!drag.holding) {
            if (drag.moved) return 0;
            drag.rest += Math.max(0, delta);
            if (drag.rest < hold.after) return 0;
            drag.holding = true;
        }
        const box = pictureBox();
        const way = holdSide(drag.x, box.left, box.width, hold);
        // In the middle it turns nothing, and begins again from a nudge.
        if (!way) {
            drag.ramp = 0;
            return 0;
        }
        drag.ramp += Math.max(0, delta);
        turnBy(way * holdRate(drag.ramp, hold) * Math.max(0, delta), 0);
        return way;
    }

    /** Spend the held keys, a held thumb and any look behind into this
     *  frame's turn, move the lens toward the zoom asked for, and say
     *  whether the action is held. */
    function update(delta) {
        const live = isActive();
        if (sight) state.zoomNow = easedZoom(state.zoomNow, state.zoom, delta, sight, feel.still);
        const x = (held.right ? 1 : 0) - (held.left ? 1 : 0);
        const y = (held.up ? 1 : 0) - (held.down ? 1 : 0);
        ramp.x = x && live ? ramp.x + delta : 0;
        ramp.y = y && live ? ramp.y + delta : 0;
        if (live && (x || y)) {
            turnBy(x * keyRate(ramp.x, aim) * delta, y * keyRate(ramp.y, aim) * delta);
        }
        state.panning = spendHold(delta, live);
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
     *  done. THE ZOOM IS KEPT: a pause is not a reason to lose one's place. */
    function reset() {
        held.left = held.right = held.up = held.down = held.act = false;
        press.mouse = press.touch = false;
        drag.id = null;
        drag.holding = false;
        drag.ramp = 0;
        pinch.id = null;
        actId = null;
        ramp.x = ramp.y = 0;
        state.act = false;
        state.panning = 0;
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

    /** Set the zoom, inside the lens's limits. At once, unless `glide`:
     *  a night begins on the whole view, and comes back to it gently. */
    function zoomTo(zoom, glide = false) {
        state.zoom = sight ? clampZoom(zoom, sight) : 1;
        if (!glide) state.zoomNow = state.zoom;
    }

    /** Whether one of them has hold of the visitor (main.js): while it
     *  has, a touch anywhere on the picture is a press of the action. */
    function setStruggle(on) {
        struggle = Boolean(on);
    }

    return { state, update, lock, canLock, reset, set, zoomTo, configure, setSide, lookBehind, takePresses, setStruggle };
}
