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
const SIGHT = CONFIG.lens.zoom;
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

    describe('the zoom (Steve, 2026-12-20, as the Titans have it)', () => {
        test('the lens: from the whole view to two and a half times, in stops a key press apart', () => {
            expect(SIGHT.min).toBe(1);
            // Not the Titans' three: the far trees are a trunk and a fork,
            // and the deep woods a picture, and neither bears a closer look.
            expect(SIGHT.max).toBe(2.5);
            expect(SIGHT.stops[0]).toBe(SIGHT.min);
            expect(SIGHT.stops[SIGHT.stops.length - 1]).toBe(SIGHT.max);
            for (let i = 1; i < SIGHT.stops.length; i++) expect(SIGHT.stops[i]).toBeGreaterThan(SIGHT.stops[i - 1] + 0.2);
            expect(SIGHT.wheel).toBeGreaterThan(0);
            expect(SIGHT.rate).toBeGreaterThan(0);
        });

        test('plus and minus, on the row and on the number pad, and nothing else of the page\'s', () => {
            expect(['Equal', 'NumpadAdd'].map(K.zoomKeyOf)).toEqual([1, 1]);
            expect(['Minus', 'NumpadSubtract'].map(K.zoomKeyOf)).toEqual([-1, -1]);
            // Z and X as well, where the Titans have them, for a hand
            // that is on the letters.
            expect(['KeyZ', 'KeyX'].map(K.zoomKeyOf)).toEqual([1, -1]);
            for (const code of ['Space', 'KeyF', 'KeyB', 'KeyE', 'KeyM', 'ArrowUp', 'KeyW', 'Escape', 'Digit1', undefined]) {
                expect(K.zoomKeyOf(code)).toBe(0);
            }
            // No key does two things.
            for (const code of ['Equal', 'NumpadAdd', 'Minus', 'NumpadSubtract', 'KeyZ', 'KeyX']) {
                expect(K.keyOf(code)).toBeNull();
                expect(K.pressOf(code)).toBeNull();
            }
        });

        test('a zoom is held inside the lens, and nonsense is the whole view', () => {
            expect(K.clampZoom(1.7, SIGHT)).toBe(1.7);
            expect(K.clampZoom(0.2, SIGHT)).toBe(SIGHT.min);
            expect(K.clampZoom(40, SIGHT)).toBe(SIGHT.max);
            expect(K.clampZoom(NaN, SIGHT)).toBe(SIGHT.min);
            expect(K.clampZoom(undefined, SIGHT)).toBe(SIGHT.min);
            expect(K.clampZoom(Infinity, SIGHT)).toBe(SIGHT.min);
        });

        test('a step goes to the next stop that way, from anywhere between two, and stays at either end', () => {
            expect(K.nextStop(1, 1, SIGHT)).toBe(1.5);
            expect(K.nextStop(1.5, 1, SIGHT)).toBe(2);
            expect(K.nextStop(2.5, 1, SIGHT)).toBe(2.5);
            expect(K.nextStop(2.5, -1, SIGHT)).toBe(2);
            expect(K.nextStop(1, -1, SIGHT)).toBe(1);
            // From where the wheel left it.
            expect(K.nextStop(1.8, 1, SIGHT)).toBe(2);
            expect(K.nextStop(1.8, -1, SIGHT)).toBe(1.5);
            // A hair off a stop is that stop: the step goes a whole one on.
            expect(K.nextStop(1.51, 1, SIGHT)).toBe(2);
            expect(K.nextStop(1.49, -1, SIGHT)).toBe(1);
        });

        test('the wheel multiplies, so a notch feels the same at either end, and one event is never worth more than a notch and a half', () => {
            const once = K.wheelZoom(1, -100, 0, SIGHT);
            expect(once).toBeCloseTo(Math.exp(100 * SIGHT.wheel), 12);
            expect(K.wheelZoom(2, -100, 0, SIGHT) / 2).toBeCloseTo(once, 12);
            // Toward the hand comes out.
            expect(K.wheelZoom(2, 100, 0, SIGHT)).toBeCloseTo(2 / once, 12);
            // Lines and pages are made into pixels.
            expect(K.wheelZoom(1, -3, 1, SIGHT)).toBeCloseTo(Math.exp(99 * SIGHT.wheel), 12);
            expect(K.wheelZoom(1, -1, 2, SIGHT)).toBeCloseTo(Math.exp(150 * SIGHT.wheel), 12);
            // One enormous event is a notch and a half, and no more.
            expect(K.wheelZoom(1, -9000, 0, SIGHT)).toBeCloseTo(Math.exp(150 * SIGHT.wheel), 12);
            expect(K.wheelZoom(1, -9000, 0, SIGHT)).toBeLessThan(SIGHT.stops[1]);
            // And it stops at the ends.
            expect(K.wheelZoom(SIGHT.max, -100, 0, SIGHT)).toBe(SIGHT.max);
            expect(K.wheelZoom(SIGHT.min, 100, 0, SIGHT)).toBe(SIGHT.min);
        });

        test('the lens eases toward what was asked for and arrives, the same over one long frame as over many short ones', () => {
            const one = K.easedZoom(1, 2, 0.1, SIGHT);
            expect(one).toBeGreaterThan(1);
            expect(one).toBeLessThan(2);
            let many = 1;
            for (let i = 0; i < 10; i++) many = K.easedZoom(many, 2, 0.01, SIGHT);
            expect(many).toBeCloseTo(one, 9);
            let now = 1;
            for (let i = 0; i < 90; i++) now = K.easedZoom(now, 2, 1 / 60, SIGHT);
            expect(now).toBe(2);
            // No time, no change. And with `snap` it is there.
            expect(K.easedZoom(1.3, 2, 0, SIGHT)).toBe(1.3);
            expect(K.easedZoom(1.3, 2, 1 / 60, SIGHT, true)).toBe(2);
            expect(K.easedZoom(1.3, 2, 0, SIGHT, true)).toBe(2);
        });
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

    // Steve, 2026-12-23: "The last time I tested on a phone panning left and
    // right got a little tedious. Instead of having to swipe to look left
    // and right, could the user simple tap and hold a side of the screen?"
    describe('A THUMB HELD ON A SIDE OF THE PICTURE TURNS THE VIEW THAT WAY (2026-12-23)', () => {
        const H = AIM.hold;
        // The stub's picture is 800 wide, from 0.
        const WIDE = 800;
        const RIGHT = WIDE * (1 - H.side / 2);
        const LEFT = WIDE * H.side / 2;
        const MIDDLE = WIDE / 2;
        /** Run the frames of `seconds`. */
        const wait = (seconds, step = 1 / 60) => {
            for (let t = 0; t < seconds - 1e-9; t += step) look.update(step);
        };

        test('the rule: the two sides of the picture turn, the middle of it turns nothing, and a picture with no width has no sides', () => {
            expect(H.side).toBeGreaterThan(0.25);
            expect(H.side).toBeLessThan(0.5);
            expect(K.holdSide(0, 0, WIDE, H)).toBe(-1);
            expect(K.holdSide(WIDE * H.side - 1, 0, WIDE, H)).toBe(-1);
            expect(K.holdSide(WIDE * H.side + 1, 0, WIDE, H)).toBe(0);
            expect(K.holdSide(MIDDLE, 0, WIDE, H)).toBe(0);
            expect(K.holdSide(WIDE * (1 - H.side) - 1, 0, WIDE, H)).toBe(0);
            expect(K.holdSide(WIDE * (1 - H.side) + 1, 0, WIDE, H)).toBe(1);
            expect(K.holdSide(WIDE, 0, WIDE, H)).toBe(1);
            // A picture that does not begin at the screen's edge.
            expect(K.holdSide(210, 200, 100, H)).toBe(-1);
            expect(K.holdSide(250, 200, 100, H)).toBe(0);
            expect(K.holdSide(290, 200, 100, H)).toBe(1);
            expect(K.holdSide(10, 0, 0, H)).toBe(0);
            expect(K.holdSide(10, 0, WIDE, null)).toBe(0);
        });

        test('it builds to its rate as a held key does, so a short hold is a nudge, and a held thumb takes the view half way round in about two seconds', () => {
            expect(K.holdRate(0, H)).toBeCloseTo(H.rate * H.floor, 12);
            expect(K.holdRate(H.ramp, H)).toBeCloseTo(H.rate, 12);
            expect(K.holdRate(H.ramp * 9, H)).toBeCloseTo(H.rate, 12);
            expect(K.holdRate(H.ramp / 2, H)).toBeGreaterThan(K.holdRate(0, H));
            expect(K.holdRate(-1, H)).toBeCloseTo(H.rate * H.floor, 12);
            expect(K.holdRate(1, { ...H, ramp: 0 })).toBe(H.rate);
            expect(PI / H.rate).toBeLessThan(2.2);
            expect(PI / H.rate).toBeGreaterThan(1.2);
            // No quicker than the keys, and a hold begins well inside a
            // quarter of a second.
            expect(H.rate).toBeLessThanOrEqual(AIM.keyRate);
            expect(H.after).toBeLessThan(0.25);
            expect(H.after).toBeGreaterThan(0.1);
        });

        test('held on the right it turns right, and on the left left: nothing until it has rested, then faster the longer it is held, and it stops when the thumb lifts', () => {
            touch(canvas, 'pointerdown', 7, RIGHT, 300);
            wait(H.after * 0.8);
            expect(look.state.yaw).toBe(0);
            expect(look.state.panning).toBe(0);
            wait(H.after * 0.4);
            expect(look.state.panning).toBe(1);
            const early = look.state.yaw;
            expect(early).toBeGreaterThan(0);
            wait(0.1);
            const first = look.state.yaw - early;
            wait(H.ramp);
            const before = look.state.yaw;
            wait(0.1);
            const later = look.state.yaw - before;
            expect(later).toBeGreaterThan(first * 1.5);
            // At its rate: a tenth of a second of it.
            expect(later).toBeCloseTo(H.rate * 0.1, 2);
            expect(look.state.pitch).toBe(0);
            touch(canvas, 'pointerup', 7, RIGHT, 300);
            const stopped = look.state.yaw;
            wait(0.5);
            expect(look.state.yaw).toBe(stopped);
            expect(look.state.panning).toBe(0);
            // And the other side, the other way.
            look.set(0, 0);
            touch(canvas, 'pointerdown', 8, LEFT, 300);
            wait(H.after + 0.3);
            expect(look.state.yaw).toBeLessThan(0);
            expect(look.state.panning).toBe(-1);
            touch(canvas, 'pointerup', 8, LEFT, 300);
        });

        test('held in the middle of the picture it turns nothing, however long', () => {
            touch(canvas, 'pointerdown', 7, MIDDLE, 300);
            wait(2);
            expect(look.state.yaw).toBe(0);
            expect(look.state.panning).toBe(0);
        });

        test('A SWIPE IS STILL A SWIPE: a finger that moves before it has rested drags the view exactly as it did, and is never taken for a hold, however long it then stays down', () => {
            touch(canvas, 'pointerdown', 7, RIGHT, 300);
            look.update(1 / 60);
            touch(canvas, 'pointermove', 7, RIGHT - 60, 300);
            expect(look.state.yaw).toBeCloseTo(-60 * AIM.touch, 12);
            wait(3);
            expect(look.state.yaw).toBeCloseTo(-60 * AIM.touch, 12);
            expect(look.state.panning).toBe(0);
            // Even back where it came down.
            touch(canvas, 'pointermove', 7, RIGHT, 300);
            wait(1);
            expect(look.state.yaw).toBeCloseTo(0, 12);
            touch(canvas, 'pointerup', 7, RIGHT, 300);
            // The next touch is a new one, and may hold.
            touch(canvas, 'pointerdown', 8, RIGHT, 300);
            wait(H.after + 0.2);
            expect(look.state.yaw).toBeGreaterThan(0);
        });

        test('a resting thumb may wander a little and still be resting, and what it wanders by still drags', () => {
            touch(canvas, 'pointerdown', 7, RIGHT, 300);
            touch(canvas, 'pointermove', 7, RIGHT + H.slack * 0.5, 300);
            expect(look.state.yaw).toBeCloseTo(H.slack * 0.5 * AIM.touch, 12);
            wait(H.after + 0.2);
            expect(look.state.panning).toBe(1);
            // One hair past the slack is a swipe.
            look.reset();
            look.set(0, 0);
            touch(canvas, 'pointerdown', 8, RIGHT, 300);
            touch(canvas, 'pointermove', 8, RIGHT, 300 + H.slack + 1);
            wait(H.after + 0.5);
            expect(look.state.panning).toBe(0);
            expect(look.state.yaw).toBe(0);
        });

        test('WHILE IT HOLDS, up and down under the thumb still tilt the view, side to side does not drag it, the middle stops the turn, and the other side turns it back', () => {
            touch(canvas, 'pointerdown', 7, RIGHT, 300);
            wait(H.after + 0.1);
            expect(look.state.panning).toBe(1);
            const yaw = look.state.yaw;
            // Straight up: a tilt, and no turn of its own.
            touch(canvas, 'pointermove', 7, RIGHT, 250);
            expect(look.state.pitch).toBeCloseTo(50 * AIM.touch, 12);
            expect(look.state.yaw).toBe(yaw);
            // Slid across to the middle: nothing is dragged, and it stops.
            touch(canvas, 'pointermove', 7, MIDDLE, 250);
            expect(look.state.yaw).toBe(yaw);
            wait(0.5);
            expect(look.state.yaw).toBe(yaw);
            expect(look.state.panning).toBe(0);
            // And on to the left: it turns left, from a nudge again.
            touch(canvas, 'pointermove', 7, LEFT, 250);
            look.update(1 / 60);
            expect(look.state.panning).toBe(-1);
            expect(yaw - look.state.yaw).toBeCloseTo(K.holdRate(1 / 60, H) / 60, 9);
        });

        test('THE OTHER THUMB IS FREE: the action is held under one while the other holds the view in a turn', () => {
            touch(button, 'pointerdown', 1, 700, 560);
            touch(canvas, 'pointerdown', 2, LEFT, 300);
            wait(H.after + 0.2);
            expect(look.state.act).toBe(true);
            expect(look.state.panning).toBe(-1);
            touch(button, 'pointerup', 1);
            expect(look.update(1 / 60).act).toBe(false);
            expect(look.state.panning).toBe(-1);
        });

        test('NOT BEHIND A CARD, NOT WITH ONE OF THEM ON THE VISITOR, AND NOT WITH TWO FINGERS DOWN: each is shown turning first', () => {
            touch(canvas, 'pointerdown', 7, RIGHT, 300);
            wait(H.after + 0.1);
            expect(look.state.panning).toBe(1);
            let yaw = look.state.yaw;
            // A card comes up under the thumb.
            live = false;
            wait(0.5);
            expect(look.state.yaw).toBe(yaw);
            expect(look.state.panning).toBe(0);
            live = true;
            wait(0.1);
            expect(look.state.yaw).toBeGreaterThan(yaw);
            // One of them has hold of the visitor.
            yaw = look.state.yaw;
            look.setStruggle(true);
            wait(0.5);
            expect(look.state.yaw).toBe(yaw);
            look.setStruggle(false);
            wait(0.1);
            expect(look.state.yaw).toBeGreaterThan(yaw);
            touch(canvas, 'pointerup', 7, RIGHT, 300);
            // A second finger makes it a pinch, and the first is no hold
            // even once the second has gone.
            look = make({ sight: SIGHT });
            look.set(0, 0);
            touch(canvas, 'pointerdown', 3, RIGHT, 300);
            wait(H.after + 0.1);
            expect(look.state.panning).toBe(1);
            yaw = look.state.yaw;
            touch(canvas, 'pointerdown', 4, RIGHT - 100, 300);
            wait(0.5);
            expect(look.state.yaw).toBe(yaw);
            touch(canvas, 'pointerup', 4, RIGHT - 100, 300);
            wait(0.5);
            expect(look.state.yaw).toBe(yaw);
            expect(look.state.panning).toBe(0);
        });

        test('it is let go with everything else when the window loses focus, and when the browser takes the touch away', () => {
            touch(canvas, 'pointerdown', 7, RIGHT, 300);
            wait(H.after + 0.1);
            expect(look.state.panning).toBe(1);
            fire(dom.windowStub, 'blur');
            expect(look.state.panning).toBe(0);
            const yaw = look.state.yaw;
            wait(0.5);
            expect(look.state.yaw).toBe(yaw);
            touch(canvas, 'pointerdown', 8, RIGHT, 300);
            wait(H.after + 0.1);
            expect(look.state.yaw).toBeGreaterThan(yaw);
            touch(canvas, 'pointercancel', 8);
            const then = look.state.yaw;
            wait(0.5);
            expect(look.state.yaw).toBe(then);
        });

        test('the look speed scales it and a zoom slows it, as they do every other way of turning', () => {
            const turned = (setup) => {
                look.reset();
                look.set(0, 0);
                setup();
                touch(canvas, 'pointerdown', 7, RIGHT, 300);
                wait(H.after + H.ramp + 0.3);
                touch(canvas, 'pointerup', 7, RIGHT, 300);
                return look.state.yaw;
            };
            const plain = turned(() => look.configure({ speed: 1 }));
            expect(plain).toBeGreaterThan(0.3);
            expect(turned(() => look.configure({ speed: 2 }))).toBeCloseTo(plain * 2, 6);
            look = make({ sight: SIGHT });
            const zoomed = turned(() => { look.configure({ speed: 1 }); look.zoomTo(2); });
            expect(zoomed).toBeCloseTo(plain / 2, 6);
        });

        test('A MOUSE IS NEVER A THUMB, and a seat told of no hold has none: a finger only drags', () => {
            fire(canvas, 'pointerdown', { pointerId: 9, pointerType: 'mouse', clientX: RIGHT, clientY: 300 });
            wait(1);
            expect(look.state.yaw).toBe(0);
            const { hold: dropped, ...plain } = AIM;
            expect(dropped).toBe(H);
            look = make({ aim: plain });
            touch(canvas, 'pointerdown', 7, RIGHT, 300);
            wait(2);
            expect(look.state.yaw).toBe(0);
            expect(look.state.panning).toBe(0);
            touch(canvas, 'pointermove', 7, RIGHT + 5, 300);
            expect(look.state.yaw).toBeCloseTo(5 * AIM.touch, 12);
        });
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

    test('WITH ONE OF THEM IN THE VISITOR\'S FACE, A TOUCH ANYWHERE ON THE PICTURE IS THE ACTION (`setStruggle`, 2026-12-20): each touch one press, and none of them turns the view', () => {
        // As it is on any other moment: a finger on the picture turns the
        // view and is no action at all.
        touch(canvas, 'pointerdown', 1, 100, 100);
        touch(canvas, 'pointermove', 1, 130, 100);
        expect(look.update(0.016).act).toBe(false);
        expect(look.state.yaw).toBeCloseTo(30 * AIM.touch, 12);
        touch(canvas, 'pointerup', 1, 130, 100);
        const yaw = look.state.yaw;

        look.setStruggle(true);
        touch(canvas, 'pointerdown', 2, 200, 200);
        expect(look.update(0.016).act).toBe(true);
        // Dragged, it is still a press and still no turn.
        touch(canvas, 'pointermove', 2, 400, 260);
        expect(look.state.yaw).toBe(yaw);
        expect(look.state.pitch).toBeCloseTo(0, 12);
        // A second finger meanwhile is not a second press, and its lifting
        // does not let the first go.
        touch(canvas, 'pointerdown', 3, 10, 10);
        touch(canvas, 'pointerup', 3, 10, 10);
        expect(look.update(0.016).act).toBe(true);
        touch(canvas, 'pointerup', 2, 400, 260);
        expect(look.update(0.016).act).toBe(false);
        // TAPPED AGAIN AND AGAIN, IT IS A PRESS EACH TIME, which is what
        // shakes one off.
        let presses = 0;
        let was = false;
        for (let i = 0; i < 5; i++) {
            touch(canvas, 'pointerdown', 10 + i, 50 * i, 300);
            const now = look.update(0.016).act;
            if (now && !was) presses += 1;
            touch(canvas, 'pointerup', 10 + i, 50 * i, 300);
            was = look.update(0.016).act;
        }
        expect(presses).toBe(5);
        expect(look.state.yaw).toBe(yaw);
        // A touch the browser takes away is let go.
        touch(canvas, 'pointerdown', 20, 0, 0);
        expect(look.update(0.016).act).toBe(true);
        touch(canvas, 'pointercancel', 20);
        expect(look.update(0.016).act).toBe(false);
        // The thumb's own button is still the action too.
        touch(button, 'pointerdown', 21, 600, 300);
        expect(look.update(0.016).act).toBe(true);
        touch(button, 'pointerup', 21);
        expect(look.update(0.016).act).toBe(false);
        // And nothing is the action while a card has the page.
        live = false;
        touch(canvas, 'pointerdown', 22, 0, 0);
        expect(look.update(0.016).act).toBe(false);
        live = true;

        // IT IS OVER, and a finger on the picture turns the view again.
        look.setStruggle(false);
        touch(canvas, 'pointerdown', 30, 0, 0);
        touch(canvas, 'pointermove', 30, 10, 0);
        expect(look.update(0.016).act).toBe(false);
        expect(look.state.yaw).toBeCloseTo(yaw + 10 * AIM.touch, 12);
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

    describe('THE VIEW ZOOMS (Steve, 2026-12-20): plus and minus, the wheel, and a pinch', () => {
        const wheel = (deltaY, extra = {}) => fire(dom.documentStub, 'wheel', { deltaY, deltaMode: 0, cancelable: true, ...extra });
        /** Let the lens come to rest. */
        const settle = () => { for (let i = 0; i < 120; i++) look.update(1 / 60); };
        beforeEach(() => {
            controller.abort();
            controller = new AbortController();
            look = make({ sight: SIGHT });
        });

        test('a night begins on the whole view, and plus goes in a stop a press, to the last and no farther', () => {
            expect(look.state).toMatchObject({ zoom: 1, zoomNow: 1 });
            const seen = [];
            for (let i = 0; i < SIGHT.stops.length; i++) {
                const down = key('keydown', 'Equal');
                expect(down.defaultPrevented).toBe(true);
                seen.push(look.state.zoom);
            }
            expect(seen).toEqual([...SIGHT.stops.slice(1), SIGHT.max]);
            // And minus comes back out, on the number pad as well.
            key('keydown', 'Minus');
            expect(look.state.zoom).toBe(SIGHT.stops[SIGHT.stops.length - 2]);
            key('keydown', 'NumpadSubtract');
            key('keydown', 'NumpadSubtract');
            key('keydown', 'NumpadSubtract');
            key('keydown', 'NumpadSubtract');
            expect(look.state.zoom).toBe(SIGHT.min);
            key('keydown', 'NumpadAdd');
            expect(look.state.zoom).toBe(SIGHT.stops[1]);
        });

        test('THE LENS GLIDES to what was asked for, and is there at once for a visitor who wants less motion', () => {
            key('keydown', 'Equal');
            expect(look.state.zoomNow).toBe(1);
            look.update(1 / 60);
            expect(look.state.zoomNow).toBeGreaterThan(1);
            expect(look.state.zoomNow).toBeLessThan(SIGHT.stops[1]);
            settle();
            expect(look.state.zoomNow).toBe(SIGHT.stops[1]);
            // Still: no glide at all.
            look.configure({ still: true });
            key('keydown', 'Equal');
            look.update(1 / 60);
            expect(look.state.zoomNow).toBe(SIGHT.stops[2]);
        });

        test('THE BROWSER KEEPS ITS OWN ZOOM: Ctrl or Command with plus is left alone, and so is a key that repeats', () => {
            for (const held of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }, { repeat: true }]) {
                const down = key('keydown', 'Equal', body, held);
                expect(down.defaultPrevented).toBe(false);
                expect(look.state.zoom).toBe(1);
            }
            // Live: the plain key zooms.
            key('keydown', 'Equal');
            expect(look.state.zoom).toBe(SIGHT.stops[1]);
        });

        test('a zoom key is a card\'s while a card has the keys, a text box\'s while one is typed in, and nobody\'s while the night is stopped', () => {
            const card = { tagName: 'DIV', getAttribute: (k) => (k === 'aria-modal' ? 'true' : null) };
            const inside = { tagName: 'BUTTON', parentElement: card, getAttribute: () => null };
            expect(key('keydown', 'Equal', inside).defaultPrevented).toBe(false);
            expect(key('keydown', 'Minus', { tagName: 'INPUT', getAttribute: () => null }).defaultPrevented).toBe(false);
            expect(look.state.zoom).toBe(1);
            live = false;
            expect(key('keydown', 'Equal').defaultPrevented).toBe(false);
            expect(look.state.zoom).toBe(1);
            live = true;
            // But a button on the page is no reason to refuse it: plus is
            // not a key that presses anything.
            key('keydown', 'Equal', { tagName: 'BUTTON', getAttribute: () => null });
            expect(look.state.zoom).toBe(SIGHT.stops[1]);
        });

        test('THE WHEEL zooms smoothly, away from the hand to go in, and the page does not scroll under it', () => {
            const turned = wheel(-100);
            expect(turned.defaultPrevented).toBe(true);
            expect(look.state.zoom).toBeCloseTo(Math.exp(100 * SIGHT.wheel), 9);
            expect(look.state.zoom).toBeGreaterThan(1.1);
            const there = look.state.zoom;
            wheel(100);
            expect(look.state.zoom).toBeCloseTo(1, 9);
            expect(there).toBeLessThan(SIGHT.stops[1]);
            // Never past either end, however far it is turned.
            for (let i = 0; i < 40; i++) wheel(-100);
            expect(look.state.zoom).toBe(SIGHT.max);
            for (let i = 0; i < 80; i++) wheel(100);
            expect(look.state.zoom).toBe(SIGHT.min);
        });

        test('a trackpad\'s pinch is a wheel with Ctrl held, worth four times as much, and never the page\'s own zoom', () => {
            const pinched = wheel(-10, { ctrlKey: true });
            expect(pinched.defaultPrevented).toBe(true);
            expect(look.state.zoom).toBeCloseTo(Math.exp(40 * SIGHT.wheel), 9);
        });

        test('BEHIND A CARD THE WHEEL IS THE CARD\'S, to scroll with: nothing zooms and nothing is canceled', () => {
            live = false;
            const turned = wheel(-100);
            expect(turned.defaultPrevented).toBe(false);
            expect(look.state.zoom).toBe(1);
            live = true;
            wheel(-100);
            expect(look.state.zoom).toBeGreaterThan(1);
        });

        test('TWO FINGERS PINCH: apart to go in, by as much as they spread, and the view does not turn while they do', () => {
            touch(canvas, 'pointerdown', 1, 100, 300);
            touch(canvas, 'pointerdown', 2, 200, 300);
            touch(canvas, 'pointermove', 2, 300, 300);
            expect(look.state.zoom).toBeCloseTo(2, 9);
            expect(look.state.yaw).toBe(0);
            // The first finger moves too, and it is still a pinch.
            touch(canvas, 'pointermove', 1, 140, 300);
            expect(look.state.zoom).toBeCloseTo(2 * 160 / 200, 9);
            expect(look.state.yaw).toBe(0);
            expect(look.state.pitch).toBe(0);
            // Together again, and never under the whole view.
            touch(canvas, 'pointermove', 2, 150, 300);
            expect(look.state.zoom).toBe(SIGHT.min);
            // Apart as far as fingers go, and never past the most.
            touch(canvas, 'pointermove', 2, 150 + 10 * 400, 300);
            expect(look.state.zoom).toBe(SIGHT.max);
        });

        test('the finger left down after a pinch turns the view again, from where it is, with no jump', () => {
            touch(canvas, 'pointerdown', 1, 100, 300);
            touch(canvas, 'pointerdown', 2, 200, 300);
            touch(canvas, 'pointermove', 2, 250, 300);
            // The FIRST lifts: the second is the one that turns it now.
            touch(canvas, 'pointerup', 1, 100, 300);
            expect(look.state.yaw).toBe(0);
            look.zoomTo(1);
            touch(canvas, 'pointermove', 2, 260, 300);
            expect(look.state.yaw).toBeCloseTo(10 * AIM.touch, 12);
            touch(canvas, 'pointerup', 2, 260, 300);
            // The SECOND lifts: the first carries on.
            look.set(0, 0);
            touch(canvas, 'pointerdown', 3, 100, 300);
            touch(canvas, 'pointerdown', 4, 200, 300);
            touch(canvas, 'pointerup', 4, 200, 300);
            touch(canvas, 'pointermove', 3, 120, 300);
            expect(look.state.yaw).toBeCloseTo(20 * AIM.touch, 12);
        });

        test('a third finger is nobody\'s, and a touch the browser takes away ends the pinch', () => {
            touch(canvas, 'pointerdown', 1, 100, 300);
            touch(canvas, 'pointerdown', 2, 200, 300);
            touch(canvas, 'pointerdown', 3, 900, 300);
            touch(canvas, 'pointermove', 3, 100, 900);
            expect(look.state.zoom).toBe(1);
            fire(canvas, 'pointercancel', { pointerId: 1, pointerType: 'touch' });
            touch(canvas, 'pointermove', 2, 400, 300);
            expect(look.state.zoom).toBe(1);
            expect(look.state.yaw).toBe(0);
            // And a new touch begins again as one finger.
            touch(canvas, 'pointerdown', 5, 100, 300);
            touch(canvas, 'pointermove', 5, 110, 300);
            expect(look.state.yaw).toBeCloseTo(10 * AIM.touch, 12);
        });

        test('ZOOMED IN, THE VIEW TURNS MORE SLOWLY, by exactly the zoom: mouse, keys and thumb alike', () => {
            lock();
            fire(dom.documentStub, 'mousemove', { movementX: 100, movementY: 0 });
            const whole = look.state.yaw;
            expect(whole).toBeCloseTo(100 * AIM.mouse, 12);
            look.set(0, 0);
            look.zoomTo(2);
            fire(dom.documentStub, 'mousemove', { movementX: 100, movementY: 0 });
            expect(look.state.yaw).toBeCloseTo(whole / 2, 12);
            // A held key.
            look.set(0, 0);
            look.zoomTo(1);
            key('keydown', 'ArrowRight');
            look.update(0.2);
            const keyed = look.state.yaw;
            key('keyup', 'ArrowRight');
            // (A frame with nothing held, so the next hold builds from the
            // floor as this one did.)
            look.update(1 / 60);
            look.set(0, 0);
            look.zoomTo(2);
            key('keydown', 'ArrowRight');
            look.update(0.2);
            expect(look.state.yaw).toBeCloseTo(keyed / 2, 9);
            key('keyup', 'ArrowRight');
            // And a thumb.
            look.set(0, 0);
            touch(canvas, 'pointerdown', 7, 100, 300);
            touch(canvas, 'pointermove', 7, 140, 300);
            expect(look.state.yaw).toBeCloseTo(40 * AIM.touch / 2, 12);
        });

        test('A LOOK BEHIND STILL LANDS BEHIND, however far in the view is', () => {
            look.zoomTo(SIGHT.max);
            look.lookBehind();
            finishTurn();
            expect(Math.abs(look.state.yaw)).toBeCloseTo(PI, 9);
        });

        test('`zoomTo` puts the lens somewhere: at once, or gliding, and never outside its limits', () => {
            look.zoomTo(2);
            expect(look.state).toMatchObject({ zoom: 2, zoomNow: 2 });
            look.zoomTo(1, true);
            expect(look.state).toMatchObject({ zoom: 1, zoomNow: 2 });
            look.update(1 / 60);
            expect(look.state.zoomNow).toBeLessThan(2);
            expect(look.state.zoomNow).toBeGreaterThan(1);
            settle();
            expect(look.state.zoomNow).toBe(1);
            look.zoomTo(99);
            expect(look.state.zoom).toBe(SIGHT.max);
            look.zoomTo(-4);
            expect(look.state.zoom).toBe(SIGHT.min);
            look.zoomTo(NaN);
            expect(look.state.zoom).toBe(SIGHT.min);
        });

        test('A PAUSE KEEPS THE ZOOM, and lets go of a pinch half made', () => {
            look.zoomTo(2);
            touch(canvas, 'pointerdown', 1, 100, 300);
            touch(canvas, 'pointerdown', 2, 200, 300);
            look.reset();
            expect(look.state).toMatchObject({ zoom: 2, zoomNow: 2 });
            // The fingers are still down, and move: nothing is pinched.
            touch(canvas, 'pointermove', 2, 400, 300);
            expect(look.state.zoom).toBe(2);
        });

        test('what a frame is handed says how far in the view is', () => {
            look.zoomTo(1.5);
            expect(look.update(1 / 60)).toMatchObject({ zoom: 1.5, zoomNow: 1.5 });
        });
    });

    test('A VIEW GIVEN NO LENS HAS NO ZOOM AT ALL: the keys, the wheel and two fingers are left as they were', () => {
        // (`look` here is made without `sight`.)
        expect(key('keydown', 'Equal').defaultPrevented).toBe(false);
        const turned = fire(dom.documentStub, 'wheel', { deltaY: -100, deltaMode: 0, cancelable: true });
        expect(turned.defaultPrevented).toBe(false);
        touch(canvas, 'pointerdown', 1, 100, 300);
        touch(canvas, 'pointerdown', 2, 200, 300);
        touch(canvas, 'pointermove', 2, 300, 300);
        look.zoomTo(2);
        look.update(1 / 60);
        expect(look.state).toMatchObject({ zoom: 1, zoomNow: 1 });
        // And the first finger still turns the view.
        touch(canvas, 'pointermove', 1, 110, 300);
        expect(look.state.yaw).toBeCloseTo(10 * AIM.touch, 12);
    });
});
