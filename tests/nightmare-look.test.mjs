// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The seat's input (www/nightmare/js/look.js): a locked mouse, the keys, and
 * a thumb or two, each enough alone.
 *
 * The cases worth their place are the ones a visitor meets as "the view did
 * something I did not ask for": a key meant for a card turning the view,
 * one thumb's movement leaking into the other's, an action still held after
 * the mouse was handed back, a look behind that lands somewhere other than
 * behind. Every guard below is checked against a view that is first shown
 * to be LIVE, because a guard that passes on a dead control proves nothing.
 */
import { installThree } from './helpers/three-stub.mjs';
import { installDom, fire } from './helpers/dom-stub.mjs';

const { NIGHTMARE_CONFIG: CONFIG } = await import('../www/nightmare/js/config.js');
const K = await import('../www/nightmare/js/look.js');

const SEAT = CONFIG.seat;
const AIM = CONFIG.aim;
const PI = Math.PI;

describe('the pure rules', () => {
    test('the yaw wraps: it is folded into the half turn either side of ahead', () => {
        expect(K.wrapYaw(0)).toBe(0);
        expect(K.wrapYaw(1)).toBeCloseTo(1, 12);
        expect(K.wrapYaw(PI + 0.2)).toBeCloseTo(-PI + 0.2, 12);
        expect(K.wrapYaw(-PI - 0.2)).toBeCloseTo(PI - 0.2, 12);
        expect(K.wrapYaw(PI * 7 + 0.5)).toBeCloseTo(-PI + 0.5, 9);
        // Straight behind is one bearing, not two.
        expect(K.wrapYaw(PI)).toBe(-PI);
        expect(K.wrapYaw(-PI)).toBe(-PI);
        for (let yaw = -40; yaw <= 40; yaw += 0.37) {
            const folded = K.wrapYaw(yaw);
            expect(folded).toBeGreaterThanOrEqual(-PI);
            expect(folded).toBeLessThan(PI);
            // The same direction: a whole number of turns apart.
            expect(Math.abs(Math.sin(folded) - Math.sin(yaw))).toBeLessThan(1e-9);
            expect(Math.abs(Math.cos(folded) - Math.cos(yaw))).toBeLessThan(1e-9);
        }
    });

    test('the pitch is held inside the seat\'s limits', () => {
        expect(K.clampPitch(0.2, SEAT)).toBe(0.2);
        expect(K.clampPitch(9, SEAT)).toBe(SEAT.pitchUp);
        expect(K.clampPitch(-9, SEAT)).toBe(-SEAT.pitchDown);
        // Down far enough to see the fire at its feet, up far enough for
        // the branches.
        expect(SEAT.pitchDown).toBeGreaterThan(Math.atan2(SEAT.eyeHeight, Math.abs(CONFIG.fire.at.z)));
        expect(SEAT.pitchUp).toBeGreaterThan(PI / 4);
    });

    test('a held key builds to its full rate, so a tap is a nudge', () => {
        expect(K.keyRate(0, AIM)).toBeCloseTo(AIM.keyRate * AIM.keyFloor, 12);
        expect(K.keyRate(AIM.keyRamp, AIM)).toBeCloseTo(AIM.keyRate, 12);
        expect(K.keyRate(AIM.keyRamp * 10, AIM)).toBeCloseTo(AIM.keyRate, 12);
        expect(K.keyRate(AIM.keyRamp / 2, AIM)).toBeGreaterThan(K.keyRate(0, AIM));
        expect(K.keyRate(-1, AIM)).toBeCloseTo(AIM.keyRate * AIM.keyFloor, 12);
        // A held key takes the view half way round in under two seconds.
        expect(PI / AIM.keyRate).toBeLessThan(2);
    });

    test('arrows and WASD turn, Space is the action, F and B are the presses', () => {
        expect(['ArrowLeft', 'KeyA'].map(K.keyOf)).toEqual(['left', 'left']);
        expect(['ArrowRight', 'KeyD'].map(K.keyOf)).toEqual(['right', 'right']);
        expect(['ArrowUp', 'KeyW'].map(K.keyOf)).toEqual(['up', 'up']);
        expect(['ArrowDown', 'KeyS'].map(K.keyOf)).toEqual(['down', 'down']);
        expect(K.keyOf('Space')).toBe('act');
        expect(K.keyOf('Enter')).toBeNull();
        expect(K.keyOf('KeyF')).toBeNull();
        expect(K.pressOf('KeyF')).toBe('flare');
        expect(K.pressOf('KeyB')).toBe('behind');
        // E throws a burning stick, and is not a key that turns or holds.
        expect(K.pressOf('KeyE')).toBe('brand');
        expect(K.keyOf('KeyE')).toBeNull();
        expect(K.pressOf('Space')).toBeNull();
        expect(K.PRESSES).toEqual(['flare', 'behind', 'brand']);
    });

    test('a key belongs to a form control, to an editable thing, and to anything inside an open card', () => {
        const el = (tagName, extra = {}) => ({ tagName, getAttribute: () => null, parentElement: null, ...extra });
        expect(K.keyBelongsElsewhere(null, 'left')).toBe(false);
        expect(K.keyBelongsElsewhere(el('BODY'), 'left')).toBe(false);
        expect(K.keyBelongsElsewhere(el('CANVAS'), 'act')).toBe(false);
        for (const tag of ['INPUT', 'SELECT', 'TEXTAREA', 'input']) {
            expect(K.keyBelongsElsewhere(el(tag), 'left')).toBe(true);
            expect(K.keyBelongsElsewhere(el(tag), 'act')).toBe(true);
            expect(K.keyBelongsElsewhere(el(tag), 'behind')).toBe(true);
        }
        expect(K.keyBelongsElsewhere(el('DIV', { isContentEditable: true }), 'up')).toBe(true);
        // A button keeps Space, which presses it, and gives up the arrows.
        for (const tag of ['BUTTON', 'A', 'SUMMARY']) {
            expect(K.keyBelongsElsewhere(el(tag), 'act')).toBe(true);
            expect(K.keyBelongsElsewhere(el(tag), 'left')).toBe(false);
        }
        // Anything inside a modal card, however deep.
        const card = el('DIV', { getAttribute: (k) => (k === 'aria-modal' ? 'true' : null) });
        const inner = el('P', { parentElement: el('DIV', { parentElement: card }) });
        expect(K.keyBelongsElsewhere(inner, 'left')).toBe(true);
        expect(K.keyBelongsElsewhere(el('P', { parentElement: el('DIV') }), 'left')).toBe(false);
    });

    test('Space presses a button, a link and a box to tick, and nothing else', () => {
        expect(K.pressable({ tagName: 'BUTTON' })).toBe(true);
        expect(K.pressable({ tagName: 'a' })).toBe(true);
        expect(K.pressable({ tagName: 'INPUT', type: 'checkbox' })).toBe(true);
        expect(K.pressable({ tagName: 'INPUT', type: 'range' })).toBe(false);
        expect(K.pressable({ tagName: 'CANVAS' })).toBe(false);
        expect(K.pressable(null)).toBe(false);
    });

    test('a look behind eases at both ends, and takes no time when it is given none', () => {
        const T = AIM.behind.seconds;
        expect(K.turnShare(0, T)).toBe(0);
        expect(K.turnShare(T, T)).toBe(1);
        expect(K.turnShare(T * 5, T)).toBe(1);
        expect(K.turnShare(T / 2, T)).toBeCloseTo(0.5, 12);
        // Slow to leave and slow to arrive.
        expect(K.turnShare(T * 0.1, T)).toBeLessThan(0.1);
        expect(K.turnShare(T * 0.9, T)).toBeGreaterThan(0.9);
        let last = 0;
        for (let t = 0; t <= T; t += T / 50) {
            expect(K.turnShare(t, T)).toBeGreaterThanOrEqual(last);
            last = K.turnShare(t, T);
        }
        expect(K.turnShare(0, 0)).toBe(1);
        // Quick, since the sound will often say "behind you".
        expect(T).toBeLessThan(0.5);
    });
});

describe('the wiring', () => {
    let dom;
    let canvas;
    let button;
    let flare;
    let behind;
    let thrower;
    let body;
    let controller;
    let live;
    let locks;
    let look;
    let refused;

    const make = (extra = {}) => K.createLook({
        canvas, actButton: button, pressButtons: { flare, behind, brand: thrower }, seat: SEAT, aim: AIM,
        signal: controller.signal, isActive: () => live, onLock: (locked) => locks.push(locked),
        onLockError: () => { refused += 1; }, ...extra
    });

    beforeEach(() => {
        installThree();
        dom = installDom();
        canvas = dom.el('game-canvas');
        button = dom.el('act-btn');
        flare = dom.el('flare-btn');
        behind = dom.el('behind-btn');
        thrower = dom.el('throw-btn');
        body = dom.documentStub.body;
        controller = new AbortController();
        live = true;
        locks = [];
        refused = 0;
        look = make();
    });
    afterEach(() => {
        controller.abort();
        dom.uninstall();
    });

    const key = (type, code, target = body, extra = {}) => fire(dom.documentStub, type, { code, target, ...extra });
    const lock = (on = true) => {
        dom.documentStub.pointerLockElement = on ? canvas : null;
        fire(dom.documentStub, 'pointerlockchange');
    };
    const touch = (target, type, pointerId, clientX = 0, clientY = 0) =>
        fire(target, type, { pointerId, pointerType: 'touch', clientX, clientY });
    /** Run a look behind to its end. */
    const finishTurn = () => {
        for (let i = 0; i < 60 && (i === 0 || look.state.turning); i++) look.update(1 / 60);
    };

    test('a held arrow turns the view, faster the longer it is held, and stops on key-up', () => {
        const down = key('keydown', 'ArrowRight');
        expect(down.defaultPrevented).toBe(true);
        look.update(0.1);
        const first = look.state.yaw;
        expect(first).toBeGreaterThan(0);
        look.update(0.1);
        const second = look.state.yaw - first;
        expect(second).toBeGreaterThan(first);
        key('keyup', 'ArrowRight');
        look.update(0.1);
        expect(look.state.yaw).toBeCloseTo(first + second, 12);
        // Up looks up, left turns left, and WASD is the same four.
        key('keydown', 'KeyW');
        key('keydown', 'KeyA');
        look.update(0.1);
        expect(look.state.pitch).toBeGreaterThan(0);
        expect(look.state.yaw).toBeLessThan(first + second);
    });

    test('THE VIEW GOES ALL THE WAY ROUND: a key held past behind comes out the other side', () => {
        key('keydown', 'ArrowRight');
        let passed = false;
        let last = look.state.yaw;
        for (let i = 0; i < 300; i++) {
            look.update(1 / 60);
            // Never outside the fold, and never stopped by a wall.
            expect(look.state.yaw).toBeGreaterThanOrEqual(-PI);
            expect(look.state.yaw).toBeLessThan(PI);
            if (look.state.yaw < last) passed = true;
            else expect(look.state.yaw).toBeGreaterThan(last);
            last = look.state.yaw;
        }
        // Five seconds at this rate is more than a whole turn.
        expect(passed).toBe(true);
        expect(AIM.keyRate * 5).toBeGreaterThan(PI * 2);
    });

    test('but the pitch stops at the seat\'s limits', () => {
        key('keydown', 'ArrowUp');
        for (let i = 0; i < 200; i++) look.update(1 / 60);
        expect(look.state.pitch).toBe(SEAT.pitchUp);
        key('keyup', 'ArrowUp');
        key('keydown', 'ArrowDown');
        for (let i = 0; i < 400; i++) look.update(1 / 60);
        expect(look.state.pitch).toBe(-SEAT.pitchDown);
    });

    test('opposite keys cancel, and the build-up starts again after a release', () => {
        key('keydown', 'ArrowLeft');
        key('keydown', 'ArrowRight');
        look.update(0.4);
        expect(look.state.yaw).toBe(0);
        key('keyup', 'ArrowLeft');
        look.update(0.05);
        // From the floor again, not from wherever the cancelled hold had got to.
        expect(look.state.yaw).toBeLessThan(0.05 * AIM.keyRate * 0.5);
        expect(look.state.yaw).toBeGreaterThan(0);
    });

    test('Space is the action for as long as it is held', () => {
        expect(look.update(0.016).act).toBe(false);
        key('keydown', 'Space');
        expect(look.update(0.016).act).toBe(true);
        key('keyup', 'Space');
        expect(look.update(0.016).act).toBe(false);
    });

    test('KEYS ARE LEFT ALONE WHILE A CARD HAS THEM, and the view is live to prove it', () => {
        // Live first: the same key from the page turns the view.
        key('keydown', 'ArrowRight');
        look.update(0.1);
        expect(look.state.yaw).toBeGreaterThan(0);
        key('keyup', 'ArrowRight');
        const before = look.state.yaw;

        // From inside an open card it does not, and the key is not swallowed.
        const card = dom.el('notice-card');
        card.setAttribute('aria-modal', 'true');
        const inCard = dom.documentStub.createElement('p');
        card.appendChild(inCard);
        const down = key('keydown', 'ArrowRight', inCard);
        expect(down.defaultPrevented).toBe(false);
        look.update(0.1);
        expect(look.state.yaw).toBe(before);

        // Nor from a slider, nor Space from a focused button, nor B from
        // either.
        key('keydown', 'ArrowRight', dom.documentStub.createElement('input'));
        expect(key('keydown', 'Space', dom.documentStub.createElement('button')).defaultPrevented).toBe(false);
        expect(look.update(0.1).act).toBe(false);
        expect(key('keydown', 'KeyB', inCard).defaultPrevented).toBe(false);
        expect(look.takePresses()).toEqual({ flare: false, behind: false, brand: false });
        expect(look.state.yaw).toBe(before);
    });

    test('a held action never presses a button that takes the focus under it', () => {
        // Held on the page, it is the action.
        key('keydown', 'Space');
        expect(look.update(0.016).act).toBe(true);
        // A card comes up and its button has the focus: the key's repeats
        // reach the button, and each is stopped there.
        const again = dom.documentStub.createElement('button');
        const repeat = key('keydown', 'Space', again, { repeat: true });
        expect(repeat.defaultPrevented).toBe(true);
        // A press begun on the button itself is the button's.
        expect(key('keydown', 'Space', again).defaultPrevented).toBe(false);
    });

    test('nothing turns, holds or presses while the view is not live', () => {
        live = false;
        key('keydown', 'ArrowRight');
        key('keydown', 'Space');
        key('keydown', 'KeyF');
        key('keydown', 'KeyB');
        lock();
        fire(dom.documentStub, 'mousemove', { movementX: 200, movementY: 0 });
        touch(canvas, 'pointerdown', 1, 10, 10);
        touch(canvas, 'pointermove', 1, 200, 10);
        fire(flare, 'click');
        fire(behind, 'click');
        const state = look.update(0.2);
        expect(state.yaw).toBe(0);
        expect(state.pitch).toBe(0);
        expect(state.act).toBe(false);
        expect(state.turning).toBe(false);
        expect(look.takePresses()).toEqual({ flare: false, behind: false, brand: false });
    });

    test('a locked mouse turns the view by its travel, and an unlocked one does not', () => {
        fire(dom.documentStub, 'mousemove', { movementX: 100, movementY: 0 });
        expect(look.state.yaw).toBe(0);
        lock();
        expect(locks).toEqual([true]);
        expect(look.state.locked).toBe(true);
        fire(dom.documentStub, 'mousemove', { movementX: 100, movementY: -50 });
        expect(look.state.yaw).toBeCloseTo(100 * AIM.mouse, 12);
        // The mouse moved up, so the view looks up.
        expect(look.state.pitch).toBeCloseTo(50 * AIM.mouse, 12);
        lock(false);
        expect(locks).toEqual([true, false]);
        fire(dom.documentStub, 'mousemove', { movementX: 100, movementY: 0 });
        expect(look.state.yaw).toBeCloseTo(100 * AIM.mouse, 12);
    });

    test('the left button is the action while the mouse is locked, and is let go with the lock', () => {
        fire(canvas, 'mousedown', { button: 0 });
        expect(look.update(0.016).act).toBe(false);
        lock();
        fire(canvas, 'mousedown', { button: 0 });
        expect(look.update(0.016).act).toBe(true);
        // The lock goes with the button still down: not held when it is back.
        lock(false);
        expect(look.update(0.016).act).toBe(false);
        lock();
        expect(look.update(0.016).act).toBe(false);
        fire(canvas, 'mousedown', { button: 0 });
        fire(dom.documentStub, 'mouseup', { button: 0 });
        expect(look.update(0.016).act).toBe(false);
    });

    test('THE RIGHT BUTTON THROWS A BURNING STICK, once, and is never a menu', () => {
        lock();
        fire(canvas, 'mousedown', { button: 2 });
        expect(look.update(0.016).act).toBe(false);
        // (It was the flare's until 2026-12-13. A stick is thrown several
        // times a night, so it has the better button.)
        expect(look.takePresses()).toEqual({ flare: false, behind: false, brand: true });
        expect(look.takePresses()).toEqual({ flare: false, behind: false, brand: false });
        expect(fire(canvas, 'contextmenu').defaultPrevented).toBe(true);
    });

    test('E and the thumb\'s button each throw one, a held E is one throw, and none is thrown from a card', () => {
        expect(key('keydown', 'KeyE').defaultPrevented).toBe(true);
        expect(look.takePresses()).toEqual({ flare: false, behind: false, brand: true });
        key('keydown', 'KeyE', body, { repeat: true });
        key('keydown', 'KeyE', body, { repeat: true });
        expect(look.takePresses().brand).toBe(false);
        fire(thrower, 'click');
        expect(look.takePresses()).toEqual({ flare: false, behind: false, brand: true });
        // With a modifier it is the browser's own shortcut.
        key('keydown', 'KeyE', body, { ctrlKey: true });
        key('keydown', 'KeyE', body, { metaKey: true });
        expect(look.takePresses().brand).toBe(false);
        // And nothing is thrown while the view is not live: a press made
        // then is not kept for later.
        live = false;
        key('keydown', 'KeyE');
        fire(thrower, 'click');
        live = true;
        expect(look.takePresses().brand).toBe(false);
        // Letting everything go lets a press go too.
        key('keydown', 'KeyE');
        look.reset();
        expect(look.takePresses().brand).toBe(false);
    });

    test('a click on the view asks for the mouse back, only where it is told to', () => {
        let asked = 0;
        canvas.requestPointerLock = () => { asked += 1; };
        fire(canvas, 'mousedown', { button: 0 });
        expect(asked).toBe(0);
        controller.abort();
        controller = new AbortController();
        look = make({ relock: true });
        fire(canvas, 'mousedown', { button: 0 });
        expect(asked).toBe(1);
        // Not with the right button, and not once it has it.
        fire(canvas, 'mousedown', { button: 2 });
        expect(asked).toBe(1);
        lock();
        fire(canvas, 'mousedown', { button: 0 });
        expect(asked).toBe(1);
    });

    test('a browser that refuses the mouse is reported, and one that cannot lock is not asked', () => {
        expect(look.canLock()).toBe(false);
        expect(() => look.lock()).not.toThrow();
        canvas.requestPointerLock = () => { throw new Error('no'); };
        expect(look.canLock()).toBe(true);
        look.lock();
        expect(refused).toBe(1);
        fire(dom.documentStub, 'pointerlockerror');
        expect(refused).toBe(2);
    });

    test('a finger dragged on the view turns it, and a second finger does not take over', () => {
        touch(canvas, 'pointerdown', 7, 100, 100);
        touch(canvas, 'pointermove', 7, 160, 80);
        expect(look.state.yaw).toBeCloseTo(60 * AIM.touch, 12);
        expect(look.state.pitch).toBeCloseTo(20 * AIM.touch, 12);
        // Another finger lands and moves: the view follows the first only.
        touch(canvas, 'pointerdown', 8, 300, 300);
        touch(canvas, 'pointermove', 8, 500, 300);
        expect(look.state.yaw).toBeCloseTo(60 * AIM.touch, 12);
        touch(canvas, 'pointerup', 7, 160, 80);
        touch(canvas, 'pointermove', 7, 400, 80);
        expect(look.state.yaw).toBeCloseTo(60 * AIM.touch, 12);
        // A mouse pressed on the canvas does not drag it.
        fire(canvas, 'pointerdown', { pointerId: 9, pointerType: 'mouse', clientX: 0, clientY: 0 });
        fire(canvas, 'pointermove', { pointerId: 9, pointerType: 'mouse', clientX: 90, clientY: 0 });
        expect(look.state.yaw).toBeCloseTo(60 * AIM.touch, 12);
    });

    test('a touch the browser takes away ends the drag', () => {
        touch(canvas, 'pointerdown', 3, 0, 0);
        touch(canvas, 'pointercancel', 3);
        touch(canvas, 'pointermove', 3, 300, 0);
        expect(look.state.yaw).toBe(0);
        // And the next finger starts a drag of its own.
        touch(canvas, 'pointerdown', 4, 0, 0);
        touch(canvas, 'pointermove', 4, 10, 0);
        expect(look.state.yaw).toBeCloseTo(10 * AIM.touch, 12);
    });

    test('the two thumbs never borrow each other\'s movement', () => {
        // One thumb holds the action button, the other drags the view.
        touch(button, 'pointerdown', 1, 600, 300);
        touch(canvas, 'pointerdown', 2, 100, 100);
        touch(canvas, 'pointermove', 2, 130, 100);
        expect(look.update(0.016).act).toBe(true);
        expect(look.state.yaw).toBeCloseTo(30 * AIM.touch, 12);
        // The dragging thumb lifts: still held.
        touch(canvas, 'pointerup', 2, 130, 100);
        expect(look.update(0.016).act).toBe(true);
        // Another finger lifting off the button is not the one holding it.
        touch(button, 'pointerup', 5);
        expect(look.update(0.016).act).toBe(true);
        touch(button, 'pointerup', 1);
        expect(look.update(0.016).act).toBe(false);
    });

    test('a touch held on the view or the button starts nothing of the browser\'s own', () => {
        expect(fire(canvas, 'touchstart', { cancelable: true }).defaultPrevented).toBe(true);
        expect(fire(button, 'touchstart', { cancelable: true }).defaultPrevented).toBe(true);
        expect(fire(button, 'contextmenu').defaultPrevented).toBe(true);
        // The buttons that are clicked keep their click.
        expect(fire(flare, 'touchstart', { cancelable: true }).defaultPrevented).toBe(false);
    });

    test('F and the flare button each ask for a flare once, and a held F is one press', () => {
        expect(key('keydown', 'KeyF').defaultPrevented).toBe(true);
        expect(look.takePresses()).toEqual({ flare: true, behind: false, brand: false });
        expect(look.takePresses()).toEqual({ flare: false, behind: false, brand: false });
        // Still held: the key's repeats are not more flares.
        key('keydown', 'KeyF', body, { repeat: true });
        key('keydown', 'KeyF', body, { repeat: true });
        expect(look.takePresses()).toEqual({ flare: false, behind: false, brand: false });
        // Nor is a held B a second look behind once the first is done.
        key('keydown', 'KeyB');
        finishTurn();
        key('keydown', 'KeyB', body, { repeat: true });
        look.update(1 / 60);
        expect(look.state.turning).toBe(false);
        expect(look.state.yaw).toBeCloseTo(-PI, 9);
        look.set(0, 0);
        look.takePresses();
        fire(flare, 'click');
        expect(look.takePresses().flare).toBe(true);
        // With a modifier it is the browser's own shortcut.
        key('keydown', 'KeyF', body, { metaKey: true });
        key('keydown', 'KeyF', body, { ctrlKey: true });
        expect(look.takePresses().flare).toBe(false);
    });

    test('LOOK BEHIND lands exactly half way round, to the right, and is handed over once', () => {
        look.set(0.3, 0.1);
        key('keydown', 'KeyB');
        expect(look.takePresses()).toEqual({ flare: false, behind: true, brand: false });
        look.update(1 / 60);
        expect(look.state.turning).toBe(true);
        // It turns to the right: the yaw grows.
        expect(look.state.yaw).toBeGreaterThan(0.3);
        finishTurn();
        expect(look.state.turning).toBe(false);
        expect(look.state.yaw).toBeCloseTo(K.wrapYaw(0.3 + PI), 9);
        // And leaves the pitch alone.
        expect(look.state.pitch).toBe(0.1);
        // It took about the time it is given, not a frame and not a second.
        look.set(0, 0);
        fire(behind, 'click');
        let frames = 0;
        do { look.update(1 / 60); frames += 1; } while (look.state.turning && frames < 200);
        expect(frames / 60).toBeGreaterThan(AIM.behind.seconds * 0.9);
        expect(frames / 60).toBeLessThan(AIM.behind.seconds + 0.06);
        expect(look.state.yaw).toBeCloseTo(-PI, 9);
    });

    test('it turns toward the side it is told, and a second press while turning is not a second turn', () => {
        look.setSide(-1);
        look.lookBehind();
        look.update(1 / 60);
        expect(look.state.yaw).toBeLessThan(0);
        // Asked again half way: still one half turn in all.
        key('keydown', 'KeyB');
        finishTurn();
        expect(look.state.yaw).toBeCloseTo(-PI, 9);
        look.setSide(1);
        look.lookBehind();
        finishTurn();
        expect(look.state.yaw).toBeCloseTo(0, 9);
    });

    test('for a visitor who asks for less motion it is a cut', () => {
        look.configure({ still: true });
        look.lookBehind();
        look.update(1 / 60);
        expect(look.state.turning).toBe(false);
        expect(look.state.yaw).toBeCloseTo(-PI, 9);
        // And from the start, when the page says so.
        controller.abort();
        controller = new AbortController();
        look = make({ still: true });
        look.lookBehind();
        look.update(1 / 60);
        expect(look.state.yaw).toBeCloseTo(-PI, 9);
    });

    test('the visitor can still turn the view while it looks behind', () => {
        lock();
        look.lookBehind();
        look.update(AIM.behind.seconds / 2);
        fire(dom.documentStub, 'mousemove', { movementX: 50, movementY: 0 });
        finishTurn();
        expect(look.state.yaw).toBeCloseTo(K.wrapYaw(PI + 50 * AIM.mouse), 9);
    });

    test('the look speed scales the mouse, the finger and the keys, and not the look behind', () => {
        look.configure({ speed: 2 });
        lock();
        fire(dom.documentStub, 'mousemove', { movementX: 100, movementY: 0 });
        expect(look.state.yaw).toBeCloseTo(200 * AIM.mouse, 12);
        look.set(0, 0);
        look.lookBehind();
        finishTurn();
        expect(look.state.yaw).toBeCloseTo(-PI, 9);
        // Nonsense is the plain speed.
        look.configure({ speed: -3 });
        look.set(0, 0);
        fire(dom.documentStub, 'mousemove', { movementX: 100, movementY: 0 });
        expect(look.state.yaw).toBeCloseTo(100 * AIM.mouse, 12);
    });

    test('inverted, up is down, for the mouse and the keys alike', () => {
        look.configure({ invert: true });
        lock();
        fire(dom.documentStub, 'mousemove', { movementX: 0, movementY: -50 });
        expect(look.state.pitch).toBeCloseTo(-50 * AIM.mouse, 12);
        look.set(0, 0);
        key('keydown', 'ArrowUp');
        look.update(0.1);
        expect(look.state.pitch).toBeLessThan(0);
    });

    test('everything held is let go when the window loses focus, and a turn half done is finished', () => {
        key('keydown', 'ArrowRight');
        key('keydown', 'Space');
        touch(button, 'pointerdown', 1);
        key('keydown', 'KeyF');
        look.update(0.1);
        const before = look.state.yaw;
        expect(look.state.act).toBe(true);
        fire(dom.windowStub, 'blur');
        look.update(0.1);
        expect(look.state.yaw).toBe(before);
        expect(look.state.act).toBe(false);
        expect(look.takePresses()).toEqual({ flare: false, behind: false, brand: false });
        // A look behind caught half way is not left pointing sideways.
        look.set(0, 0);
        look.lookBehind();
        look.update(AIM.behind.seconds / 2);
        expect(Math.abs(look.state.yaw)).toBeLessThan(PI - 0.2);
        look.reset();
        expect(look.state.turning).toBe(false);
        expect(look.state.yaw).toBeCloseTo(-PI, 9);
    });

    test('the view can be pointed somewhere, inside its limits', () => {
        look.set(PI + 1, 9);
        expect(look.state.yaw).toBeCloseTo(-PI + 1, 12);
        expect(look.state.pitch).toBe(SEAT.pitchUp);
    });

    test('once its signal is aborted it listens to nothing', () => {
        controller.abort();
        key('keydown', 'ArrowRight');
        lock();
        fire(dom.documentStub, 'mousemove', { movementX: 100, movementY: 0 });
        look.update(0.2);
        expect(look.state.yaw).toBe(0);
        expect(locks).toEqual([]);
    });
});
