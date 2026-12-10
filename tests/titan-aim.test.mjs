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
const { clampAim, keyRate, keyOf, keyBelongsElsewhere, createAim, CALLS, callOf, isTap } = await import('../www/titan/js/aim.js');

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
    let calls;
    let refused;

    beforeEach(() => {
        installThree();
        dom = installDom();
        canvas = dom.el('game-canvas');
        button = dom.el('fire-btn');
        body = dom.documentStub.body;
        controller = new AbortController();
        live = true;
        locks = [];
        calls = { ammo: dom.el('call-ammo'), repair: dom.el('call-repair'), air: dom.el('call-air') };
        refused = 0;
        aim = createAim({
            canvas, fireButton: button, callButtons: calls, seat: SEAT, aim: AIM, tap: CONFIG.tap,
            signal: controller.signal, isActive: () => live, onLock: (locked) => locks.push(locked),
            onLockError: () => { refused += 1; }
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

    test('A FINGER HELD ON THE VIEW OR THE TRIGGER STARTS NOTHING OF THE BROWSER\'S OWN (the iPhone\'s magnifier, Steve\'s phone pass 2026-11-29): the touch\'s start is canceled, live or not, and the drag still turns the gun', () => {
        for (const isLive of [true, false]) {
            live = isLive;
            expect(['view', isLive, fire(canvas, 'touchstart', { cancelable: true }).defaultPrevented]).toEqual(['view', isLive, true]);
            expect(['trigger', isLive, fire(button, 'touchstart', { cancelable: true }).defaultPrevented]).toEqual(['trigger', isLive, true]);
        }
        // The calls are clicked, and a canceled start would lose the click.
        for (const call of CALLS) expect([call, fire(calls[call], 'touchstart', { cancelable: true }).defaultPrevented]).toEqual([call, false]);
        // A start the browser will not let go of is left alone.
        expect(fire(canvas, 'touchstart', { cancelable: false }).defaultPrevented).toBe(false);
        // The canceled start takes nothing from the finger that follows it.
        live = true;
        fire(canvas, 'touchstart', { cancelable: true });
        touch(canvas, 'pointerdown', 3, 0, 0);
        touch(canvas, 'pointermove', 3, 25, -10);
        expect(aim.state.yaw).toBeCloseTo(25 * AIM.touch, 12);
        expect(aim.state.pitch).toBeCloseTo(10 * AIM.touch, 12);
        fire(button, 'touchstart', { cancelable: true });
        touch(button, 'pointerdown', 4);
        expect(aim.update(0.016).fire).toBe(true);
    });

    test('THE CANCEL IS NOT PASSIVE, which a browser would ignore without a word (the stub does not care, so the options are read here)', () => {
        const seen = [];
        const probe = (name) => ({
            addEventListener: (type, fn, opts) => { if (type === 'touchstart') seen.push([name, opts && opts.passive]); }
        });
        createAim({
            canvas: probe('view'), fireButton: probe('trigger'), zoomButton: probe('sight'),
            callButtons: { ammo: probe('ammo'), repair: probe('repair'), air: probe('air') },
            sight: CONFIG.lens.zoom, seat: SEAT, aim: AIM, signal: controller.signal
        });
        expect(seen).toEqual([['view', false], ['trigger', false]]);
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

    test('a browser that refuses the mouse is reported, however it says so', async () => {
        canvas.requestPointerLock = () => Promise.reject(new Error('refused'));
        aim.lock();
        await Promise.resolve();
        await Promise.resolve();
        expect(refused).toBe(1);
        canvas.requestPointerLock = () => { throw new Error('refused'); };
        aim.lock();
        expect(refused).toBe(2);
        fire(dom.documentStub, 'pointerlockerror');
        expect(refused).toBe(3);
        // And one that grants it says nothing here.
        canvas.requestPointerLock = () => {};
        aim.lock();
        expect(refused).toBe(3);
        expect(aim.canLock()).toBe(true);
        delete canvas.requestPointerLock;
        expect(aim.canLock()).toBe(false);
    });

    test('a click on the view asks for the mouse again, when the gun is live without it and was told to', () => {
        let asked = 0;
        canvas.requestPointerLock = () => { asked += 1; };
        // Not told to: a click is nothing.
        fire(canvas, 'mousedown', { button: 0 });
        expect(asked).toBe(0);
        const again = createAim({ canvas, seat: SEAT, aim: AIM, signal: controller.signal, isActive: () => live, relock: true });
        fire(canvas, 'mousedown', { button: 0 });
        expect(asked).toBe(1);
        // That click is not a shot.
        expect(again.update(0.016).fire).toBe(false);
        // Behind a card it asks for nothing, and nor does the other button.
        live = false;
        fire(canvas, 'mousedown', { button: 0 });
        live = true;
        fire(canvas, 'mousedown', { button: 2 });
        expect(asked).toBe(1);
    });

    describe('the three calls', () => {
        test('R, F and G, or 1, 2 and 3, and nothing else', () => {
            expect(CALLS).toEqual(['ammo', 'repair', 'air']);
            expect(['KeyR', 'Digit1', 'Numpad1'].map(callOf)).toEqual(['ammo', 'ammo', 'ammo']);
            expect(['KeyF', 'Digit2', 'Numpad2'].map(callOf)).toEqual(['repair', 'repair', 'repair']);
            expect(['KeyG', 'Digit3', 'Numpad3'].map(callOf)).toEqual(['air', 'air', 'air']);
            for (const code of ['KeyT', 'Digit4', 'Space', 'Enter', 'KeyA']) expect(callOf(code)).toBeNull();
            // None of them is also a key that turns or fires the gun.
            for (const code of ['KeyR', 'KeyF', 'KeyG', 'Digit1', 'Digit2', 'Digit3']) expect(keyOf(code)).toBeNull();
        });

        test('a press is one call, handed over once', () => {
            key('keydown', 'KeyR');
            expect(aim.takeCalls()).toEqual({ ammo: true, repair: false, air: false });
            expect(aim.takeCalls()).toEqual({ ammo: false, repair: false, air: false });
            key('keydown', 'KeyF');
            key('keydown', 'Digit3');
            expect(aim.takeCalls()).toEqual({ ammo: false, repair: true, air: true });
        });

        test('A HELD KEY IS ONE CALL, NOT A STREAM OF THEM', () => {
            key('keydown', 'KeyG');
            expect(aim.takeCalls().air).toBe(true);
            for (let i = 0; i < 20; i++) fire(dom.documentStub, 'keydown', { code: 'KeyG', target: body, repeat: true });
            expect(aim.takeCalls().air).toBe(false);
        });

        test('not behind a card, not from a field, not with a modifier, and not a key something else took', () => {
            live = false;
            key('keydown', 'KeyR');
            expect(aim.takeCalls().ammo).toBe(false);
            live = true;
            // The gun is live, and to prove it:
            key('keydown', 'KeyR');
            expect(aim.takeCalls().ammo).toBe(true);
            key('keydown', 'KeyR', dom.documentStub.createElement('input'));
            fire(dom.documentStub, 'keydown', { code: 'KeyR', target: body, ctrlKey: true });
            fire(dom.documentStub, 'keydown', { code: 'KeyR', target: body, metaKey: true });
            fire(dom.documentStub, 'keydown', { code: 'KeyR', target: body, defaultPrevented: true });
            expect(aim.takeCalls().ammo).toBe(false);
            // A focused button does not swallow a letter, as it would Space.
            key('keydown', 'KeyF', dom.documentStub.createElement('button'));
            expect(aim.takeCalls().repair).toBe(true);
        });

        test('on a touch screen each call is its button, and a button behind a card is nothing', () => {
            calls.repair.click();
            expect(aim.takeCalls()).toEqual({ ammo: false, repair: true, air: false });
            calls.ammo.click();
            calls.air.click();
            expect(aim.takeCalls()).toEqual({ ammo: true, repair: false, air: true });
            live = false;
            calls.ammo.click();
            expect(aim.takeCalls().ammo).toBe(false);
        });

        test('a pause forgets a call that was asked for and not yet taken', () => {
            key('keydown', 'KeyG');
            aim.reset();
            expect(aim.takeCalls().air).toBe(false);
        });

        test('A TOUCH THAT STARTS ON A CONTROL DOES NOT TURN THE GUN', () => {
            // A thumb goes down on a call button, and slides before it lifts.
            for (const control of [calls.ammo, calls.repair, calls.air, button]) {
                touch(control, 'pointerdown', 9, 300, 600);
                touch(control, 'pointermove', 9, 380, 520);
                touch(control, 'pointerup', 9, 380, 520);
            }
            expect(aim.update(0.016)).toMatchObject({ yaw: 0, pitch: 0 });
            // And the gun is live: the same slide on the view does turn it.
            touch(canvas, 'pointerdown', 9, 300, 600);
            touch(canvas, 'pointermove', 9, 380, 520);
            expect(aim.state.yaw).toBeGreaterThan(0);
            expect(aim.state.pitch).toBeGreaterThan(0);
        });
    });

    describe('a tap is not a drag', () => {
        const tap = (id, x, y, ms, dx = 0, dy = 0) => {
            fire(canvas, 'pointerdown', { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, timeStamp: 1000 });
            if (dx || dy) fire(canvas, 'pointermove', { pointerId: id, pointerType: 'touch', clientX: x + dx, clientY: y + dy, timeStamp: 1000 + ms / 2 });
            fire(canvas, 'pointerup', { pointerId: id, pointerType: 'touch', clientX: x + dx, clientY: y + dy, timeStamp: 1000 + ms });
        };

        test('quick and still is a tap, slow or far is not', () => {
            const rule = CONFIG.tap;
            expect(isTap(120, 3, rule)).toBe(true);
            expect(isTap(rule.seconds * 1000, rule.travel, rule)).toBe(true);
            expect(isTap(rule.seconds * 1000 + 1, 0, rule)).toBe(false);
            expect(isTap(50, rule.travel + 1, rule)).toBe(false);
            expect(isTap(-5, 0, rule)).toBe(false);
        });

        test('a quick touch on the view is reported where it landed, once', () => {
            tap(3, 210, 340, 120, 2, -3);
            expect(aim.takeTaps()).toEqual([{ x: 212, y: 337 }]);
            expect(aim.takeTaps()).toEqual([]);
        });

        test('a drag to aim is not a tap, however quick, and nor is a long press', () => {
            tap(3, 100, 100, 150, 60, 0);
            tap(4, 100, 100, 900);
            expect(aim.takeTaps()).toEqual([]);
            // A wiggle that comes back to where it began has still travelled.
            fire(canvas, 'pointerdown', { pointerId: 5, pointerType: 'touch', clientX: 50, clientY: 50, timeStamp: 0 });
            fire(canvas, 'pointermove', { pointerId: 5, pointerType: 'touch', clientX: 70, clientY: 50, timeStamp: 40 });
            fire(canvas, 'pointermove', { pointerId: 5, pointerType: 'touch', clientX: 50, clientY: 50, timeStamp: 80 });
            fire(canvas, 'pointerup', { pointerId: 5, pointerType: 'touch', clientX: 50, clientY: 50, timeStamp: 120 });
            expect(aim.takeTaps()).toEqual([]);
        });

        test('not behind a card, not a touch the system took away, and a pause forgets one', () => {
            live = false;
            tap(3, 10, 10, 100);
            live = true;
            fire(canvas, 'pointerdown', { pointerId: 6, pointerType: 'touch', clientX: 10, clientY: 10, timeStamp: 0 });
            fire(canvas, 'pointercancel', { pointerId: 6, pointerType: 'touch', clientX: 10, clientY: 10, timeStamp: 50 });
            expect(aim.takeTaps()).toEqual([]);
            tap(3, 10, 10, 100);
            aim.reset();
            expect(aim.takeTaps()).toEqual([]);
            // The thumb on the trigger is not a tap on the view.
            fire(button, 'pointerdown', { pointerId: 8, pointerType: 'touch', preventDefault() {} });
            fire(button, 'pointerup', { pointerId: 8, pointerType: 'touch' });
            expect(aim.takeTaps()).toEqual([]);
        });
    });

    describe('the visitor\'s look settings', () => {
        test('look speed scales every way of turning: the mouse, a thumb, and the keys', () => {
            const turnBy = (speed) => {
                aim.set(0, 0);
                aim.configure({ speed });
                lock(true);
                fire(dom.documentStub, 'mousemove', { movementX: 100, movementY: 0 });
                const mouse = aim.state.yaw;
                aim.set(0, 0);
                touch(canvas, 'pointerdown', 2, 0, 0);
                touch(canvas, 'pointermove', 2, 50, 0);
                touch(canvas, 'pointerup', 2, 50, 0);
                const thumb = aim.state.yaw;
                aim.set(0, 0);
                key('keydown', 'ArrowRight');
                aim.update(0.25);
                key('keyup', 'ArrowRight');
                aim.update(0.01);
                return { mouse, thumb, keys: aim.state.yaw };
            };
            const one = turnBy(1);
            const two = turnBy(2);
            for (const way of ['mouse', 'thumb', 'keys']) {
                expect(one[way]).toBeGreaterThan(0);
                expect([way, two[way] / one[way]]).toEqual([way, expect.closeTo(2, 9)]);
            }
        });

        test('invert swaps up and down, and leaves left and right alone', () => {
            lock(true);
            fire(dom.documentStub, 'mousemove', { movementX: 40, movementY: -40 });
            const plain = { ...aim.state };
            expect(plain.pitch).toBeGreaterThan(0);
            aim.set(0, 0);
            aim.configure({ invert: true });
            fire(dom.documentStub, 'mousemove', { movementX: 40, movementY: -40 });
            // Down is as far as the seat allows, which is not as far as up.
            expect(aim.state.pitch).toBeLessThan(0);
            expect(aim.state.yaw).toBeCloseTo(plain.yaw, 12);
            aim.set(0, 0);
            key('keydown', 'ArrowUp');
            aim.update(0.1);
            expect(aim.state.pitch).toBeLessThan(0);
        });

        test('a setting that is not a real speed is the ordinary one', () => {
            for (const bad of [0, -2, NaN, Infinity]) {
                aim.set(0, 0);
                aim.configure({ speed: bad });
                lock(true);
                fire(dom.documentStub, 'mousemove', { movementX: 100, movementY: 0 });
                expect([bad, aim.state.yaw]).toEqual([bad, expect.closeTo(100 * AIM.mouse, 12)]);
            }
        });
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
        expect(bare.update(0.1)).toEqual({ yaw: 0, pitch: 0, fire: false, locked: false, zoom: 1, zoomNow: 1 });
        expect(() => bare.lock()).not.toThrow();
        expect(bare.canLock()).toBe(false);
        expect(bare.takeCalls()).toEqual({ ammo: false, repair: false, air: false });
        expect(bare.takeTaps()).toEqual([]);
    });
});
