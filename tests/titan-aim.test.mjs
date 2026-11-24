// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The gun's input (www/titan/js/aim.js): a locked mouse, the keys, and two
 * thumbs, each enough alone.
 *
 * The cases worth their place are the ones a visitor meets as "the gun did
 * something I did not ask for": a key meant for a card turning the gun, one
 * thumb's movement leaking into the other's, a trigger still held after the
 * mouse was handed back. Every guard below is checked against a gun that is
 * first shown to be LIVE, because a guard that passes on a dead control
 * proves nothing.
 */
import { installThree } from './helpers/three-stub.mjs';
import { installDom, fire } from './helpers/dom-stub.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const { clampAim, keyRate, keyOf, keyBelongsElsewhere, createAim } = await import('../www/titan/js/aim.js');

const SEAT = CONFIG.seat;
const AIM = CONFIG.aim;

describe('the pure rules', () => {
    test('an aim is held inside the seat\'s limits', () => {
        expect(clampAim(0.2, 0.3, SEAT)).toEqual({ yaw: 0.2, pitch: 0.3 });
        expect(clampAim(9, 9, SEAT)).toEqual({ yaw: SEAT.yawLimit, pitch: SEAT.pitchUp });
        expect(clampAim(-9, -9, SEAT)).toEqual({ yaw: -SEAT.yawLimit, pitch: -SEAT.pitchDown });
        // It looks much further up than down: the subject is tall.
        expect(SEAT.pitchUp).toBeGreaterThan(SEAT.pitchDown * 5);
    });

    test('a held key builds to its full rate, so a tap is a nudge', () => {
        expect(keyRate(0, AIM)).toBeCloseTo(AIM.keyRate * AIM.keyFloor, 12);
        expect(keyRate(AIM.keyRamp, AIM)).toBeCloseTo(AIM.keyRate, 12);
        expect(keyRate(AIM.keyRamp * 10, AIM)).toBeCloseTo(AIM.keyRate, 12);
        expect(keyRate(AIM.keyRamp / 2, AIM)).toBeGreaterThan(keyRate(0, AIM));
        expect(keyRate(AIM.keyRamp / 2, AIM)).toBeLessThan(keyRate(AIM.keyRamp, AIM));
        expect(keyRate(-1, AIM)).toBeCloseTo(AIM.keyRate * AIM.keyFloor, 12);
    });

    test('arrows and WASD turn, Space fires, and nothing else is the gun\'s', () => {
        expect(['ArrowLeft', 'KeyA'].map(keyOf)).toEqual(['left', 'left']);
        expect(['ArrowRight', 'KeyD'].map(keyOf)).toEqual(['right', 'right']);
        expect(['ArrowUp', 'KeyW'].map(keyOf)).toEqual(['up', 'up']);
        expect(['ArrowDown', 'KeyS'].map(keyOf)).toEqual(['down', 'down']);
        expect(keyOf('Space')).toBe('fire');
        expect(keyOf('Enter')).toBeNull();
        expect(keyOf('KeyR')).toBeNull();
    });

    test('a key belongs to a form control, to an editable thing, and to anything inside an open card', () => {
        const el = (tagName, extra = {}) => ({ tagName, getAttribute: () => null, parentElement: null, ...extra });
        expect(keyBelongsElsewhere(null, 'left')).toBe(false);
        expect(keyBelongsElsewhere(el('BODY'), 'left')).toBe(false);
        expect(keyBelongsElsewhere(el('CANVAS'), 'fire')).toBe(false);
        for (const tag of ['INPUT', 'SELECT', 'TEXTAREA', 'input']) {
            expect(keyBelongsElsewhere(el(tag), 'left')).toBe(true);
            expect(keyBelongsElsewhere(el(tag), 'fire')).toBe(true);
        }
        expect(keyBelongsElsewhere(el('DIV', { isContentEditable: true }), 'up')).toBe(true);
        // A button keeps Space, which presses it, and gives up the arrows.
        for (const tag of ['BUTTON', 'A', 'SUMMARY']) {
            expect(keyBelongsElsewhere(el(tag), 'fire')).toBe(true);
            expect(keyBelongsElsewhere(el(tag), 'left')).toBe(false);
        }
        // Anything inside a modal card, however deep.
        const card = el('DIV', { getAttribute: (k) => (k === 'aria-modal' ? 'true' : null) });
        const inner = el('P', { parentElement: el('DIV', { parentElement: card }) });
        expect(keyBelongsElsewhere(inner, 'left')).toBe(true);
        expect(keyBelongsElsewhere(el('P', { parentElement: el('DIV') }), 'left')).toBe(false);
    });
});

describe('the wiring', () => {
    let dom;
    let canvas;
    let button;
    let body;
    let controller;
    let live;
    let locks;
    let aim;

    beforeEach(() => {
        installThree();
        dom = installDom();
        canvas = dom.el('game-canvas');
        button = dom.el('fire-btn');
        body = dom.documentStub.body;
        controller = new AbortController();
        live = true;
        locks = [];
        aim = createAim({
            canvas, fireButton: button, seat: SEAT, aim: AIM, signal: controller.signal,
            isActive: () => live, onLock: (locked) => locks.push(locked)
        });
    });
    afterEach(() => {
        controller.abort();
        dom.uninstall();
    });

    const key = (type, code, target = body) => fire(dom.documentStub, type, { code, target });
    const lock = (on = true) => {
        dom.documentStub.pointerLockElement = on ? canvas : null;
        fire(dom.documentStub, 'pointerlockchange');
    };
    const touch = (target, type, pointerId, clientX = 0, clientY = 0) =>
        fire(target, type, { pointerId, pointerType: 'touch', clientX, clientY });

    test('a held arrow turns the gun, faster the longer it is held, and stops on key-up', () => {
        const down = key('keydown', 'ArrowRight');
        expect(down.defaultPrevented).toBe(true);
        aim.update(0.1);
        const first = aim.state.yaw;
        expect(first).toBeGreaterThan(0);
        aim.update(0.1);
        const second = aim.state.yaw - first;
        expect(second).toBeGreaterThan(first);
        key('keyup', 'ArrowRight');
        aim.update(0.1);
        expect(aim.state.yaw).toBeCloseTo(first + second, 12);
        // Up looks up, left turns left, and WASD is the same four.
        key('keydown', 'KeyW');
        key('keydown', 'KeyA');
        aim.update(0.1);
        expect(aim.state.pitch).toBeGreaterThan(0);
        expect(aim.state.yaw).toBeLessThan(first + second);
    });

    test('opposite keys cancel, and the build-up starts again after a release', () => {
        key('keydown', 'ArrowLeft');
        key('keydown', 'ArrowRight');
        aim.update(0.5);
        expect(aim.state.yaw).toBe(0);
        key('keyup', 'ArrowLeft');
        aim.update(0.05);
        // From the floor again, not from wherever the cancelled hold had got to.
        expect(aim.state.yaw).toBeLessThan(0.05 * AIM.keyRate * 0.5);
    });

    test('Space fires for as long as it is held', () => {
        expect(aim.update(0.016).fire).toBe(false);
        key('keydown', 'Space');
        expect(aim.update(0.016).fire).toBe(true);
        key('keyup', 'Space');
        expect(aim.update(0.016).fire).toBe(false);
    });

    test('KEYS ARE LEFT ALONE WHILE A CARD HAS THEM, and the gun is live to prove it', () => {
        // Live first: the same key from the page turns the gun.
        key('keydown', 'ArrowRight');
        aim.update(0.1);
        expect(aim.state.yaw).toBeGreaterThan(0);
        key('keyup', 'ArrowRight');
        const before = aim.state.yaw;

        // From inside an open card it does not, and the key is not swallowed.
        const card = dom.el('instructions');
        card.setAttribute('aria-modal', 'true');
        const inCard = dom.documentStub.createElement('p');
        card.appendChild(inCard);
        const down = key('keydown', 'ArrowRight', inCard);
        expect(down.defaultPrevented).toBe(false);
        aim.update(0.1);
        expect(aim.state.yaw).toBe(before);

        // Nor from a slider, nor Space from a focused button.
        key('keydown', 'ArrowRight', dom.documentStub.createElement('input'));
        expect(key('keydown', 'Space', dom.documentStub.createElement('button')).defaultPrevented).toBe(false);
        expect(aim.update(0.1).fire).toBe(false);
        expect(aim.state.yaw).toBe(before);

        // Nor a key somebody else has already handled.
        fire(dom.documentStub, 'keydown', { code: 'ArrowRight', target: body, defaultPrevented: true });
        aim.update(0.1);
        expect(aim.state.yaw).toBe(before);
    });

    test('nothing turns or fires behind the start card, and a key-up always lands', () => {
        key('keydown', 'ArrowRight');
        key('keydown', 'Space');
        aim.update(0.1);
        expect(aim.state.yaw).toBeGreaterThan(0);
        const at = aim.state.yaw;
        live = false;
        expect(aim.update(0.1).fire).toBe(false);
        expect(aim.state.yaw).toBe(at);
        // New presses are refused outright while it is not live.
        key('keyup', 'ArrowRight');
        key('keyup', 'Space');
        key('keydown', 'ArrowLeft');
        live = true;
        aim.update(0.1);
        expect(aim.state.yaw).toBe(at);
    });

    test('the mouse turns the gun only while the pointer is locked', () => {
        fire(dom.documentStub, 'mousemove', { movementX: 100, movementY: 0 });
        expect(aim.state.yaw).toBe(0);
        lock();
        expect(aim.state.locked).toBe(true);
        expect(locks).toEqual([true]);
        fire(dom.documentStub, 'mousemove', { movementX: 100, movementY: -50 });
        expect(aim.state.yaw).toBeCloseTo(100 * AIM.mouse, 12);
        // Moving the mouse away from you looks up.
        expect(aim.state.pitch).toBeCloseTo(50 * AIM.mouse, 12);
        // However far it travels, the gun stops at its limits.
        fire(dom.documentStub, 'mousemove', { movementX: 100000, movementY: -100000 });
        expect(aim.state.yaw).toBe(SEAT.yawLimit);
        expect(aim.state.pitch).toBe(SEAT.pitchUp);
    });

    test('the left button fires while locked, and a lost lock lets go of it', () => {
        fire(canvas, 'mousedown', { button: 0 });
        expect(aim.update(0.016).fire).toBe(false);
        lock();
        fire(canvas, 'mousedown', { button: 2 });
        expect(aim.update(0.016).fire).toBe(false);
        fire(canvas, 'mousedown', { button: 0 });
        expect(aim.update(0.016).fire).toBe(true);
        // Escape hands the mouse back with the button still down, and the
        // mouse-up that follows lands on a card, not here.
        lock(false);
        expect(locks).toEqual([true, false]);
        expect(aim.update(0.016).fire).toBe(false);
        lock();
        expect(aim.update(0.016).fire).toBe(false);
        // And an ordinary release anywhere on the page ends an ordinary press.
        fire(canvas, 'mousedown', { button: 0 });
        fire(dom.documentStub, 'mouseup', { button: 0 });
        expect(aim.update(0.016).fire).toBe(false);
    });

    test('TWO THUMBS ARE TRACKED APART: one drags, one fires, and neither borrows from the other', () => {
        touch(canvas, 'pointerdown', 1, 100, 100);
        touch(canvas, 'pointermove', 1, 150, 80);
        expect(aim.state.yaw).toBeCloseTo(50 * AIM.touch, 12);
        expect(aim.state.pitch).toBeCloseTo(20 * AIM.touch, 12);
        const turned = { ...aim.state };

        // The other thumb takes the trigger.
        const press = touch(button, 'pointerdown', 2, 40, 700);
        expect(press.defaultPrevented).toBe(true);
        expect(aim.update(0.016).fire).toBe(true);
        // Its movement is not a drag, even if it wanders onto the canvas.
        touch(canvas, 'pointermove', 2, 400, 300);
        expect(aim.state.yaw).toBe(turned.yaw);
        expect(aim.state.pitch).toBe(turned.pitch);
        // A second finger on the canvas does not steal the drag either.
        touch(canvas, 'pointerdown', 3, 600, 600);
        touch(canvas, 'pointermove', 3, 700, 700);
        expect(aim.state.yaw).toBe(turned.yaw);

        // Lifting the dragging thumb leaves the trigger held.
        touch(canvas, 'pointerup', 1);
        expect(aim.update(0.016).fire).toBe(true);
        // And the first thumb's drag still works with the trigger held.
        touch(canvas, 'pointerdown', 4, 10, 10);
        touch(canvas, 'pointermove', 4, 0, 10);
        expect(aim.state.yaw).toBeCloseTo(turned.yaw - 10 * AIM.touch, 12);
        // Only the trigger's own thumb lets it go.
        touch(button, 'pointerup', 4);
        expect(aim.update(0.016).fire).toBe(true);
        touch(button, 'pointercancel', 2);
        expect(aim.update(0.016).fire).toBe(false);
    });

    test('a mouse pointer on the canvas is not a drag, and a drag behind the card moves nothing', () => {
        fire(canvas, 'pointerdown', { pointerId: 1, pointerType: 'mouse', clientX: 0, clientY: 0 });
        fire(canvas, 'pointermove', { pointerId: 1, pointerType: 'mouse', clientX: 90, clientY: 0 });
        expect(aim.state.yaw).toBe(0);
        // Live: a finger does drag.
        touch(canvas, 'pointerdown', 5, 0, 0);
        touch(canvas, 'pointermove', 5, 10, 0);
        expect(aim.state.yaw).toBeGreaterThan(0);
        const at = aim.state.yaw;
        live = false;
        touch(canvas, 'pointermove', 5, 300, 0);
        expect(aim.state.yaw).toBe(at);
        // And it does not jump by the whole distance when the card goes.
        live = true;
        touch(canvas, 'pointermove', 5, 310, 0);
        expect(aim.state.yaw).toBeCloseTo(at + 10 * AIM.touch, 12);
        live = false;
        expect(touch(button, 'pointerdown', 6).defaultPrevented).toBe(false);
        live = true;
        expect(aim.update(0.016).fire).toBe(false);
    });

    test('a long press on the trigger is not a context menu', () => {
        expect(fire(button, 'contextmenu').defaultPrevented).toBe(true);
    });

    test('a pause, and a window that loses focus, let go of everything', () => {
        key('keydown', 'ArrowRight');
        key('keydown', 'Space');
        touch(button, 'pointerdown', 2);
        expect(aim.update(0.1).fire).toBe(true);
        const at = aim.state.yaw;
        aim.reset();
        expect(aim.state.fire).toBe(false);
        expect(aim.update(0.1).fire).toBe(false);
        expect(aim.state.yaw).toBe(at);

        key('keydown', 'ArrowLeft');
        fire(dom.windowStub, 'blur');
        aim.update(0.1);
        expect(aim.state.yaw).toBe(at);
    });

    test('the gun can be pointed, inside its limits', () => {
        aim.set(0.4, 0.5);
        expect(aim.state.yaw).toBe(0.4);
        expect(aim.state.pitch).toBe(0.5);
        aim.set(-10, 10);
        expect(aim.state.yaw).toBe(-SEAT.yawLimit);
        expect(aim.state.pitch).toBe(SEAT.pitchUp);
    });

    test('asking for the mouse is safe when the browser says no, or cannot be asked', async () => {
        let asked = 0;
        canvas.requestPointerLock = () => { asked += 1; return Promise.reject(new Error('refused')); };
        expect(() => aim.lock()).not.toThrow();
        canvas.requestPointerLock = () => { asked += 1; throw new Error('refused'); };
        expect(() => aim.lock()).not.toThrow();
        canvas.requestPointerLock = () => { asked += 1; };
        expect(() => aim.lock()).not.toThrow();
        expect(asked).toBe(3);
        delete canvas.requestPointerLock;
        expect(() => aim.lock()).not.toThrow();
        // The rejected promise was caught, so nothing is left unhandled.
        await Promise.resolve();
    });

    test('its listeners go when its signal does', () => {
        controller.abort();
        key('keydown', 'ArrowRight');
        key('keydown', 'Space');
        expect(aim.update(0.1).fire).toBe(false);
        expect(aim.state.yaw).toBe(0);
    });

    test('with nothing to listen to it still builds, and still answers', () => {
        const bare = createAim({ seat: SEAT, aim: AIM, doc: {}, win: {} });
        expect(bare.update(0.1)).toEqual({ yaw: 0, pitch: 0, fire: false, locked: false });
        expect(() => bare.lock()).not.toThrow();
    });
});
