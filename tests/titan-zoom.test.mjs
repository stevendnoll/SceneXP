// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The gun's sight (www/titan/js/aim.js, stage.js zoomedFov, main.js
 * muzzleAt): the wheel, the keys, a pinch and the touch button all move one
 * number, the lens narrows by exactly that, the gun turns more slowly by
 * exactly that, and the gun in the frame is drawn where it always is.
 *
 * What a visitor would meet as a fault: a zoom that changes how far the
 * hand must move to cross the frame, a gun that swells to fill the frame,
 * tracers that leave from under where the muzzle is drawn, a wheel that
 * zooms while a card is up, and a pinch that also swings the gun.
 */
import { installThree } from './helpers/three-stub.mjs';
import { installDom, fire } from './helpers/dom-stub.mjs';
import { loadRealThree } from './helpers/real-three.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const { createAim, clampZoom, nextStop, wheelZoom, easedZoom, zoomKeyOf } = await import('../www/titan/js/aim.js');
const { zoomedFov, fovFor, acrossFor } = await import('../www/titan/js/stage.js');
const { zoomText } = await import('../www/titan/js/hud.js');
const { qaOptions } = await import('../www/titan/js/qa.js');

const SIGHT = CONFIG.lens.zoom;
const DEG = Math.PI / 180;

describe('the lens through the sight', () => {
    test('at no zoom it is the lens, and at three it is a third of the frame, measured as a tangent', () => {
        expect(zoomedFov(60, 1)).toBeCloseTo(60, 12);
        for (const zoom of [1.5, 2, 3]) {
            const fov = zoomedFov(60, zoom);
            expect(Math.tan(fov * DEG / 2) * zoom).toBeCloseTo(Math.tan(30 * DEG), 12);
            expect(fov).toBeLessThan(60 / zoom + 3);
        }
        // Nonsense is no zoom at all, never a lens turned inside out.
        for (const bad of [0, -2, NaN]) expect(zoomedFov(60, bad)).toBeCloseTo(60, 12);
    });

    test('A THING IN THE FRAME IS DRAWN EXACTLY THAT MANY TIMES ITS SIZE, on a wide screen and on a phone', async () => {
        const THREE = await loadRealThree();
        for (const aspect of [16 / 9, 9 / 19.5]) {
            const base = fovFor(aspect, CONFIG.lens);
            const head = new THREE.Vector3(40, 110, -600);
            const seen = (zoom) => {
                const camera = new THREE.PerspectiveCamera(zoomedFov(base, zoom), aspect, 0.4, 3000);
                camera.updateMatrixWorld(true);
                return head.clone().project(camera);
            };
            const plain = seen(1);
            for (const zoom of SIGHT.stops) {
                expect(seen(zoom).x).toBeCloseTo(plain.x * zoom, 9);
                expect(seen(zoom).y).toBeCloseTo(plain.y * zoom, 9);
            }
        }
    });

    test('THE GUN IS NOT MAGNIFIED: brought in toward the line of sight by the zoom, its muzzle is drawn where it always is', async () => {
        const THREE = await loadRealThree();
        const { muzzleAt } = await import('../www/titan/js/main.js');
        const base = fovFor(16 / 9, CONFIG.lens);
        const drawn = (zoom) => {
            const camera = new THREE.PerspectiveCamera(zoomedFov(base, zoom), 16 / 9, 0.4, 3000);
            camera.updateMatrixWorld(true);
            const m = muzzleAt(zoom);
            return new THREE.Vector3(m.x, m.y, m.z).project(camera);
        };
        const rest = drawn(1);
        // Under the middle of the frame, where the gun is.
        expect(rest.y).toBeLessThan(-0.1);
        for (const zoom of [1.4, 2, 3]) {
            expect(drawn(zoom).x).toBeCloseTo(rest.x, 9);
            expect(drawn(zoom).y).toBeCloseTo(rest.y, 9);
        }
        // And at no zoom the muzzle is the config's own, to the digit.
        expect(muzzleAt(1)).toEqual({ x: CONFIG.gun.muzzle.x, y: CONFIG.gun.muzzle.y, z: CONFIG.gun.muzzle.z });
        // Left alone, the same muzzle would be drawn three times as far
        // from the middle, which is what the bringing in is for.
        const camera = new THREE.PerspectiveCamera(zoomedFov(base, 3), 16 / 9, 0.4, 3000);
        camera.updateMatrixWorld(true);
        const left = new THREE.Vector3(CONFIG.gun.muzzle.x, CONFIG.gun.muzzle.y, CONFIG.gun.muzzle.z).project(camera);
        expect(left.y).toBeCloseTo(rest.y * 3, 9);
    });

    test('NOTHING IS WIDER THAN THE LENS, so the world is never seen past where it is dressed', () => {
        expect(SIGHT.min).toBe(1);
        expect(SIGHT.max).toBeGreaterThan(2);
        expect(SIGHT.stops[0]).toBe(SIGHT.min);
        expect(SIGHT.stops[SIGHT.stops.length - 1]).toBe(SIGHT.max);
        expect([...SIGHT.stops].sort((a, b) => a - b)).toEqual(SIGHT.stops);
        // The widest view at either limit of the gun is what world.js and
        // line.js dress to: a little past 110 degrees.
        const across = acrossFor(16 / 9, zoomedFov(fovFor(16 / 9, CONFIG.lens), SIGHT.min));
        expect(CONFIG.seat.yawLimit / DEG + across / 2).toBeLessThan(112);
    });
});

describe('the zoom, as arithmetic', () => {
    test('it is held inside the sight\'s limits, and nonsense is the whole view', () => {
        expect(clampZoom(2, SIGHT)).toBe(2);
        expect(clampZoom(0.2, SIGHT)).toBe(SIGHT.min);
        expect(clampZoom(40, SIGHT)).toBe(SIGHT.max);
        expect(clampZoom(NaN, SIGHT)).toBe(SIGHT.min);
        expect(clampZoom(undefined, SIGHT)).toBe(SIGHT.min);
    });

    test('a step goes to the next stop that way, and stays at the last', () => {
        const sight = { ...SIGHT, stops: [1, 2, 3] };
        expect(nextStop(1, 1, sight)).toBe(2);
        expect(nextStop(2, 1, sight)).toBe(3);
        expect(nextStop(3, 1, sight)).toBe(3);
        expect(nextStop(3, -1, sight)).toBe(2);
        expect(nextStop(1, -1, sight)).toBe(1);
        // From between two stops, wherever the wheel left it.
        expect(nextStop(2.4, 1, sight)).toBe(3);
        expect(nextStop(2.4, -1, sight)).toBe(2);
        expect(nextStop(1.01, -1, sight)).toBe(1);
        // A HAIR SHORT OF A STOP IS ON IT (the view glides, and the wheel
        // leaves it anywhere): a step from 1.99 goes on to 3, not the
        // hundredth to 2, and a step out from 2.01 goes back to 1.
        expect(nextStop(1.99, 1, sight)).toBe(3);
        expect(nextStop(2.01, -1, sight)).toBe(1);
        expect(nextStop(2.01, 1, sight)).toBe(3);
        // The button goes round: after the last, the whole view again.
        expect(nextStop(3, 1, sight, true)).toBe(1);
        expect(nextStop(2, 1, sight, true)).toBe(3);
    });

    test('the wheel turned away zooms in and toward zooms out, by the same share each notch, and never past an end', () => {
        const inn = wheelZoom(1, -100, 0, SIGHT);
        expect(inn).toBeGreaterThan(1.1);
        expect(inn).toBeLessThan(1.5);
        // The same notch from twice the zoom is twice the change.
        expect(wheelZoom(2, -100, 0, SIGHT) / 2).toBeCloseTo(inn, 12);
        // And a notch back undoes it.
        expect(wheelZoom(inn, 100, 0, SIGHT)).toBeCloseTo(1, 12);
        expect(wheelZoom(1, 100, 0, SIGHT)).toBe(SIGHT.min);
        expect(wheelZoom(SIGHT.max, -100, 0, SIGHT)).toBe(SIGHT.max);
        // A wheel that counts in lines is worth as much as one in pixels.
        expect(wheelZoom(1, -3, 1, SIGHT)).toBeCloseTo(wheelZoom(1, -99, 0, SIGHT), 12);
        // One enormous event is one notch and a half, not the whole range.
        expect(wheelZoom(1, -100000, 0, SIGHT)).toBeLessThan(1.5);
        // From the whole view to the closest is a handful of notches.
        let zoom = 1;
        let notches = 0;
        while (zoom < SIGHT.max && notches < 50) { zoom = wheelZoom(zoom, -100, 0, SIGHT); notches += 1; }
        expect(notches).toBeGreaterThan(2);
        expect(notches).toBeLessThan(10);
    });

    test('the view glides to what was asked for and arrives, and with calmer effects it is there at once', () => {
        let now = 1;
        const seen = [];
        for (let i = 0; i < 90; i++) {
            now = easedZoom(now, 3, 1 / 60, SIGHT);
            seen.push(now);
        }
        for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeGreaterThanOrEqual(seen[i - 1]);
        expect(seen[0]).toBeGreaterThan(1);
        expect(seen[0]).toBeLessThan(1.5);
        // Most of the way in a quarter of a second, and all of it in a second and a half.
        expect(seen[14]).toBeGreaterThan(2.5);
        expect(seen[89]).toBe(3);
        // A pause moves nothing.
        expect(easedZoom(1.7, 3, 0, SIGHT)).toBe(1.7);
        expect(easedZoom(1, 3, 1 / 60, SIGHT, true)).toBe(3);
        expect(easedZoom(1, 3, 0, SIGHT, true)).toBe(3);
    });

    test('Z and plus zoom in, X and minus zoom out, and nothing else does', () => {
        expect(['KeyZ', 'Equal', 'NumpadAdd'].map(zoomKeyOf)).toEqual([1, 1, 1]);
        expect(['KeyX', 'Minus', 'NumpadSubtract'].map(zoomKeyOf)).toEqual([-1, -1, -1]);
        for (const code of ['KeyR', 'KeyF', 'KeyG', 'Space', 'ArrowUp', 'KeyW', 'Escape', 'KeyP']) expect(zoomKeyOf(code)).toBe(0);
    });

    test('the HUD says it to a tenth, with a multiplication sign', () => {
        expect(zoomText(1)).toBe('1.0×');
        expect(zoomText(2.449)).toBe('2.4×');
        expect(zoomText(3)).toBe('3.0×');
    });

    test('a local address can hold a zoom and a turn, each inside its own limits', () => {
        const ask = (search) => qaOptions(search, CONFIG);
        expect(ask('').zoom).toBeNull();
        expect(ask('?zoom=2').zoom).toBe(2);
        expect(ask('?zoom=2.5').zoom).toBe(2.5);
        expect(ask('?zoom=9').zoom).toBe(SIGHT.max);
        expect(ask('?zoom=0.2').zoom).toBe(SIGHT.min);
        for (const bad of ['?zoom=', '?zoom=two', '?zoom=-2', '?zoom=22']) expect(ask(bad).zoom).toBeNull();
        expect(ask('?yaw=-65').yaw).toBeCloseTo(-CONFIG.seat.yawLimit, 12);
        expect(ask('?yaw=30').yaw).toBeCloseTo(30 * DEG, 12);
        expect(ask('?yaw=90').yaw).toBeCloseTo(CONFIG.seat.yawLimit, 12);
        for (const bad of ['?yaw=', '?yaw=left', '?yaw=1.5', '?yaw=400']) expect(ask(bad).yaw).toBeNull();
    });
});

describe('the wiring', () => {
    let dom;
    let canvas;
    let button;
    let body;
    let controller;
    let live;
    let aim;

    beforeEach(() => {
        installThree();
        dom = installDom();
        canvas = dom.el('game-canvas');
        button = dom.el('zoom-btn');
        body = dom.documentStub.body;
        controller = new AbortController();
        live = true;
        aim = createAim({
            canvas, fireButton: dom.el('fire-btn'), zoomButton: button, sight: SIGHT, seat: CONFIG.seat, aim: CONFIG.aim,
            tap: CONFIG.tap, signal: controller.signal, isActive: () => live
        });
    });
    afterEach(() => {
        controller.abort();
        dom.uninstall();
    });

    const key = (code, extra = {}) => fire(dom.documentStub, 'keydown', { code, target: body, ...extra });
    const wheel = (deltaY, extra = {}) => fire(dom.documentStub, 'wheel', { deltaY, deltaMode: 0, cancelable: true, ...extra });
    const touch = (type, pointerId, clientX = 0, clientY = 0) => fire(canvas, type, { pointerId, pointerType: 'touch', clientX, clientY, timeStamp: 0 });
    const lock = () => {
        dom.documentStub.pointerLockElement = canvas;
        fire(dom.documentStub, 'pointerlockchange');
    };

    test('a run begins on the whole view, and the wheel zooms the sight and not the page', () => {
        expect(aim.state.zoom).toBe(1);
        expect(aim.state.zoomNow).toBe(1);
        const event = wheel(-100);
        expect(event.defaultPrevented).toBe(true);
        expect(aim.state.zoom).toBeGreaterThan(1);
        // What was asked for is not yet what is drawn: it glides.
        expect(aim.state.zoomNow).toBe(1);
        aim.update(1 / 60);
        expect(aim.state.zoomNow).toBeGreaterThan(1);
        expect(aim.state.zoomNow).toBeLessThan(aim.state.zoom);
        for (let i = 0; i < 120; i++) aim.update(1 / 60);
        expect(aim.state.zoomNow).toBe(aim.state.zoom);
        // A trackpad's pinch is a wheel with Ctrl held, and zooms the same way.
        const before = aim.state.zoom;
        expect(wheel(-20, { ctrlKey: true }).defaultPrevented).toBe(true);
        expect(aim.state.zoom).toBeGreaterThan(before);
    });

    test('BEHIND A CARD NOTHING ZOOMS, and the page keeps its own wheel', () => {
        live = false;
        expect(wheel(-100).defaultPrevented).toBe(false);
        expect(key('KeyZ').defaultPrevented).toBe(false);
        fire(button, 'click');
        expect(aim.state.zoom).toBe(1);
        live = true;
        key('KeyZ');
        expect(aim.state.zoom).toBe(SIGHT.stops[1]);
    });

    test('Z steps in and X steps out, once a press, and never on the browser\'s own shortcut or a form control', () => {
        expect(key('KeyZ').defaultPrevented).toBe(true);
        expect(aim.state.zoom).toBe(SIGHT.stops[1]);
        // A held key repeats, and a step is a step.
        key('KeyZ', { repeat: true });
        expect(aim.state.zoom).toBe(SIGHT.stops[1]);
        key('Equal');
        expect(aim.state.zoom).toBe(SIGHT.stops[2]);
        key('KeyX');
        expect(aim.state.zoom).toBe(SIGHT.stops[1]);
        key('Minus');
        expect(aim.state.zoom).toBe(SIGHT.stops[0]);
        // Ctrl and plus is the browser's zoom, and stays the browser's.
        expect(key('Equal', { ctrlKey: true }).defaultPrevented).toBe(false);
        expect(key('Equal', { metaKey: true }).defaultPrevented).toBe(false);
        expect(aim.state.zoom).toBe(SIGHT.stops[0]);
        // A letter typed into a field is the field's.
        key('KeyZ', { target: { tagName: 'INPUT', getAttribute: () => null, parentElement: null } });
        expect(aim.state.zoom).toBe(SIGHT.stops[0]);
    });

    test('the touch button goes round the stops and back to the whole view', () => {
        const seen = [];
        for (let i = 0; i < SIGHT.stops.length + 1; i++) {
            fire(button, 'click');
            seen.push(aim.state.zoom);
        }
        expect(seen).toEqual([...SIGHT.stops.slice(1), SIGHT.stops[0], SIGHT.stops[1]]);
    });

    test('THE GUN TURNS MORE SLOWLY BY EXACTLY THE ZOOM: the same sweep of the hand crosses the same share of the frame', () => {
        lock();
        fire(dom.documentStub, 'mousemove', { movementX: 100, movementY: 0 });
        const plain = aim.state.yaw;
        expect(plain).toBeCloseTo(100 * CONFIG.aim.mouse, 12);
        aim.set(0, 0);
        aim.zoomTo(2);
        fire(dom.documentStub, 'mousemove', { movementX: 100, movementY: 0 });
        expect(aim.state.yaw).toBeCloseTo(plain / 2, 12);
        // The keys and a thumb are slowed the same way.
        aim.set(0, 0);
        aim.zoomTo(1);
        touch('pointerdown', 1, 100, 100);
        touch('pointermove', 1, 160, 100);
        const thumb = aim.state.yaw;
        touch('pointerup', 1, 160, 100);
        aim.set(0, 0);
        aim.zoomTo(3);
        touch('pointerdown', 1, 100, 100);
        touch('pointermove', 1, 160, 100);
        expect(aim.state.yaw).toBeCloseTo(thumb / 3, 12);
    });

    test('TWO FINGERS PINCH THE SIGHT, and while they do the gun does not swing', () => {
        touch('pointerdown', 1, 100, 300);
        touch('pointermove', 1, 110, 300);
        const turned = aim.state.yaw;
        expect(turned).toBeGreaterThan(0);
        // The second finger comes down 100 pixels from the first, and they spread to 200.
        touch('pointerdown', 2, 210, 300);
        touch('pointermove', 2, 310, 300);
        expect(aim.state.zoom).toBeCloseTo(2, 9);
        expect(aim.state.yaw).toBe(turned);
        // The first finger moving is part of the pinch too, and still no swing.
        touch('pointermove', 1, 60, 300);
        expect(aim.state.zoom).toBeGreaterThan(2);
        expect(aim.state.yaw).toBe(turned);
        // Together again zooms back out, and never past the whole view.
        touch('pointermove', 2, 70, 300);
        expect(aim.state.zoom).toBe(SIGHT.min);
        // The first finger lifts: the one still down carries on aiming, and
        // no part of this was a tap.
        touch('pointerup', 1, 60, 300);
        touch('pointermove', 2, 90, 300);
        expect(aim.state.yaw).toBeGreaterThan(turned);
        touch('pointerup', 2, 90, 300);
        expect(aim.takeTaps()).toEqual([]);
    });

    test('TWO FINGERS DOWN AND UP IS NOT A TAP: a pinch never takes a weapon icon', () => {
        // A tap alone is a tap, so the guard below is not passing on a dead control.
        touch('pointerdown', 1, 100, 300);
        touch('pointerup', 1, 100, 300);
        expect(aim.takeTaps()).toEqual([{ x: 100, y: 300 }]);
        // Two fingers, hardly moved, lifted at once.
        touch('pointerdown', 1, 100, 300);
        touch('pointerdown', 2, 200, 300);
        touch('pointermove', 2, 203, 300);
        touch('pointerup', 2, 203, 300);
        touch('pointerup', 1, 100, 300);
        expect(aim.takeTaps()).toEqual([]);
        // And the next single tap is a tap again.
        touch('pointerdown', 1, 140, 300);
        touch('pointerup', 1, 140, 300);
        expect(aim.takeTaps()).toEqual([{ x: 140, y: 300 }]);
    });

    test('a gun built with no sight has no zoom, and nothing asks it for one', () => {
        const bare = createAim({ canvas, seat: CONFIG.seat, aim: CONFIG.aim, signal: controller.signal });
        fire(dom.documentStub, 'keydown', { code: 'KeyZ', target: body });
        bare.zoomTo(3);
        expect(bare.state.zoom).toBe(1);
        expect(bare.update(0.1).zoomNow).toBe(1);
    });

    test('zoomTo is there at once, inside the limits, and a pause does not undo a zoom', () => {
        aim.zoomTo(2.2);
        expect(aim.state.zoom).toBe(2.2);
        expect(aim.state.zoomNow).toBe(2.2);
        aim.zoomTo(99);
        expect(aim.state.zoomNow).toBe(SIGHT.max);
        aim.reset();
        expect(aim.state.zoom).toBe(SIGHT.max);
    });
});
