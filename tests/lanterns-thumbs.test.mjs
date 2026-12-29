// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * A phone's stick and its slider, and the lantern that lights because it is
 * looked at (www/lanterns/js/thumbs.js, Steve 2026-12-27: "the current controls
 * are too difficult", and 2026-12-28, for a right thumb that only turns).
 *
 * What would go wrong unseen: a stick left pushed by a finger that has gone, a
 * walk so slow that the one with no eyes never hears it, a lantern that lights
 * from off the edge of an upright phone or cannot be lit from right beside it, a
 * view left tilted with no way to put it right, and any of this reaching a computer.
 * The last part plays the page itself with nothing but two thumbs.
 */
import { jest } from '@jest/globals';
import { installThree } from './helpers/three-stub.mjs';
import { installDom, flushAsync, fire } from './helpers/dom-stub.mjs';
import { installFakeAudio } from './helpers/fake-audio.mjs';
import { rememberWhatIsMade } from './helpers/lanterns-remember.mjs';

await rememberWhatIsMade(jest);
const { LANTERNS_CONFIG: CONFIG } = await import('../www/lanterns/js/config.js');
const { WALK } = await import('../www/lanterns/js/walkground.js');
const { fovFor, zoomedFov } = await import('../www/lanterns/js/stage.js');
const T = await import('../www/lanterns/js/thumbs.js');
const K = CONFIG.thumbs;
const DEG = Math.PI / 180;

describe('what a thumb asks for', () => {
    test('the stick is where the finger is, and never past its ring', () => {
        expect(T.stickAt(0, 0, 40)).toEqual({ x: 0, y: 0 });
        expect(T.stickAt(20, -10, 40)).toEqual({ x: 0.5, y: -0.25 });
        const far = T.stickAt(300, -400, 40);
        expect(far.x).toBeCloseTo(0.6, 12);
        expect(far.y).toBeCloseTo(-0.8, 12);
    });

    test('THE LEFT ONE WALKS EVERY WAY THERE IS, up the screen being ahead, and a hair of a push is nothing', () => {
        const all = [[[0, -1], [1, 0]], [[0, 1], [-1, 0]], [[1, 0], [0, 1]], [[-1, 0], [0, -1]]];
        for (const [[x, y], [forward, side]] of all) {
            const asked = T.walkOf({ x, y }, K);
            expect(asked.forward).toBeCloseTo(forward, 12);
            expect(asked.side).toBeCloseTo(side, 12);
        }
        expect(T.walkOf({ x: 0, y: -K.dead * 0.9 }, K)).toEqual({ forward: 0, side: 0 });
        // Never more than a walk, on a slant either.
        const slant = T.walkOf({ x: Math.SQRT1_2, y: -Math.SQRT1_2 }, K);
        expect(Math.hypot(slant.forward, slant.side)).toBeCloseTo(1, 12);
    });

    test('A GENTLE PUSH IS A SLOW WALK, AND NOT A WAY PAST THE ONE WITH NO EYES: the slowest there is still puts a foot down as often as it listens for one', () => {
        const least = T.walkOf({ x: 0, y: -K.dead * 1.01 }, K).forward;
        expect(least).toBeGreaterThanOrEqual(K.crawl);
        expect(least).toBeLessThan(0.6);
        let last = 0;
        for (let push = K.dead * 1.01; push <= 1; push += 0.05) {
            const { forward } = T.walkOf({ x: 0, y: -push }, K);
            expect(forward).toBeGreaterThan(last);
            last = forward;
        }
        expect(WALK.me.stride / (least * WALK.me.pace)).toBeLessThan(WALK.blind.fresh);
    });

    test('THE RIGHT ONE TURNS, gently in the middle and quickly at either end, and the same to both sides', () => {
        expect(T.turnOf(1, K)).toBeCloseTo(K.across, 12);
        expect(T.turnOf(-1, K)).toBeCloseTo(-K.across, 12);
        for (const hair of [0, K.dead * 0.9, -K.dead * 0.9]) expect(T.turnOf(hair, K)).toBe(0);
        // Half way out is a good deal less than half as fast.
        for (const side of [1, -1]) {
            expect(T.turnOf(0.5 * side, K) * side).toBeLessThan(K.across * 0.3);
            expect(T.turnOf(0.5 * side, K) * side).toBeGreaterThan(K.across * 0.1);
        }
        // Half way round in under two seconds.
        expect(Math.PI / K.across).toBeLessThan(2);
    });
});

describe('a lantern that is looked at', () => {
    /** How far the picture goes to each side, on a screen of this shape. */
    const halfOf = (wide, high, zoom = 1) => Math.atan(Math.tan(zoomedFov(fovFor(wide / high, CONFIG.lens), zoom) * DEG / 2) * wide / high);
    const looks = (degrees, half, already) => T.isLookedAt(degrees * DEG, half, K, already);

    test('IN THE MIDDLE OF THE PICTURE, WHATEVER SHAPE IT IS AND HOWEVER FAR ZOOMED: never from the outer half of it', () => {
        for (const [wide, high] of [[320, 568], [390, 844], [844, 390], [820, 1180], [1180, 820]]) {
            for (const zoom of [1, 1.5, 2.5]) {
                const half = halfOf(wide, high, zoom);
                expect(looks(0, half)).toBe(true);
                expect(looks(half / DEG * 0.52, half)).toBe(false);
                // Nor, once it is, from anywhere off the picture.
                expect(looks(half / DEG * 0.7, half, true)).toBe(false);
            }
        }
        // (A held key is allowed one that an upright phone does not even show.)
        expect(WALK.lantern.view).toBeGreaterThan(halfOf(390, 844));
        // On a wide picture it is an angle, and the same to both sides.
        const wide = halfOf(844, 390);
        expect([looks(11, wide), looks(-11, wide), looks(13, wide), looks(-13, wide)]).toEqual([true, true, false, false]);
    });

    test('ONCE IT IS IT MAY WANDER A LITTLE', () => {
        const half = halfOf(844, 390);
        expect(looks(14, half)).toBe(false);
        expect(looks(14, half, true)).toBe(true);
        expect(looks(17, half, true)).toBe(false);
    });
});

/** A finger on something, so far from the middle of it in shares of `far` pixels.
 *  (The stub has every element 800 by 600.) */
const thumb = (far) => (zone, type, pointerId, x = 0, y = 0) =>
    fire(zone, type, { pointerId, pointerType: 'touch', clientX: 400 + x * far, clientY: 300 + y * far });
/** The stick, and the slider, which goes as far as the shape of it allows. */
const finger = thumb(K.radius);
const SLIDES = T.travelOf({ width: 800, height: 600 });
const slide = thumb(SLIDES);

describe('a finger on either of them', () => {
    let dom;
    let controller;
    let zone;
    let other;
    let thumbs;
    beforeEach(() => {
        installThree();
        dom = installDom();
        controller = new AbortController();
        zone = dom.el('joystick-zone');
        other = dom.el('turn-zone');
        thumbs = T.createThumbs({ left: zone, right: other }, K, { signal: controller.signal });
    });
    afterEach(() => {
        controller.abort();
        dom.uninstall();
    });
    const knob = () => zone.querySelector('.joystick-thumb-fixed').style.transform;
    const still = { forward: 0, side: 0 };

    test('it is taken where the finger comes down, followed off its ring, and let go when the finger lifts or is taken away', () => {
        expect(thumbs.walk()).toEqual(still);
        for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) {
            finger(zone, 'pointerdown', 1, 0, -1);
            expect(thumbs.walk().forward).toBeCloseTo(1, 9);
            expect(knob()).toBe(`translate(0.0px, -${K.radius.toFixed(1)}px)`);
            expect(zone.classList.contains('is-held')).toBe(true);
            finger(zone, 'pointermove', 1, 6, 0);
            expect(thumbs.walk().side).toBeCloseTo(1, 9);
            // Somebody else's finger, moving or lifting, is not this one.
            finger(zone, 'pointermove', 9, 0, 1);
            finger(zone, end, 9);
            expect(thumbs.walk().side).toBeCloseTo(1, 9);
            finger(zone, end, 1);
            expect([thumbs.walk(), knob(), zone.classList.contains('is-held')]).toEqual([still, 'translate(0.0px, 0.0px)', false]);
            finger(zone, 'pointermove', 1, 0, -1);
            expect(thumbs.walk()).toEqual(still);
        }
    });

    test('THE TWO OF THEM AT ONCE, and neither borrows from the other', () => {
        finger(zone, 'pointerdown', 1, 0, 1);
        slide(other, 'pointerdown', 2, 1, 0);
        expect(thumbs.walk().forward).toBeCloseTo(-1, 9);
        expect(thumbs.turn()).toBeCloseTo(K.across, 9);
        finger(zone, 'pointerup', 1);
        expect(thumbs.walk()).toEqual(still);
        expect(thumbs.turn()).toBeCloseTo(K.across, 9);
        // Behind a card both are let go, whatever is still on the glass.
        finger(zone, 'pointerdown', 3, 0, -1);
        thumbs.reset();
        finger(zone, 'pointermove', 3, 0, -1);
        slide(other, 'pointermove', 2, -1, 0);
        expect([thumbs.walk(), thumbs.turn()]).toEqual([still, 0]);
    });

    test('THE SLIDER GOES WITH THE FINGER FROM SIDE TO SIDE AND NO OTHER WAY, as far as its end, and springs back to the middle', () => {
        const drawn = () => ['.nm-turn-knob', '.nm-turn-fill'].map((name) => other.querySelector(name).style.transform);
        // It is as far as its knob has to go, however long it is drawn.
        expect(T.travelOf({ width: 170, height: 58 })).toBe(56);
        slide(other, 'pointerdown', 2, 0.5, 0);
        const half = thumbs.turn();
        expect(half).toBeCloseTo(T.turnOf(0.5, K), 9);
        expect(drawn()).toEqual([`translateX(${(SLIDES / 2).toFixed(1)}px)`, 'scaleX(0.500)']);
        expect(other.classList.contains('is-held')).toBe(true);
        // A thumb that goes across in an arc, or off the top of it, turns no less.
        for (const y of [-3, -0.4, 0.4, 3]) {
            slide(other, 'pointermove', 2, 0.5, y);
            expect(thumbs.turn()).toBe(half);
        }
        slide(other, 'pointermove', 2, 0, -3);
        expect(thumbs.turn()).toBe(0);
        slide(other, 'pointermove', 2, -4, 0);
        expect(thumbs.turn()).toBeCloseTo(-K.across, 9);
        expect(drawn()).toEqual([`translateX(-${SLIDES.toFixed(1)}px)`, 'scaleX(-1.000)']);
        slide(other, 'pointerup', 2);
        expect([thumbs.turn(), ...drawn(), other.classList.contains('is-held')]).toEqual([0, 'translateX(0.0px)', 'scaleX(0.000)', false]);
    });

    test('A FINGER THAT WENT WITHOUT A WORD DOES NOT KEEP IT: the next one has the stick', () => {
        finger(zone, 'pointerdown', 1, 0, -1);
        finger(zone, 'pointerdown', 2, 0, 1);
        expect(thumbs.walk().forward).toBeCloseTo(-1, 9);
        finger(zone, 'pointerup', 1);
        expect(thumbs.walk().forward).toBeCloseTo(-1, 9);
        finger(zone, 'pointerup', 2);
        expect(thumbs.walk()).toEqual(still);
    });

    test('a finger held there starts nothing of the browser\'s own, and a page with no sticks minds nothing', () => {
        for (const one of [zone, other]) {
            expect(fire(one, 'touchstart', { cancelable: true }).defaultPrevented).toBe(true);
            expect(fire(one, 'contextmenu').defaultPrevented).toBe(true);
        }
        const bare = T.createThumbs({ left: null, right: null }, K);
        expect([bare.walk(), bare.turn()]).toEqual([still, 0]);
        expect(() => bare.reset()).not.toThrow();
    });
});

describe('THE WALK, WITH TWO THUMBS AND NOTHING ELSE', () => {
    let dom;
    let main;
    beforeEach(() => {
        jest.useFakeTimers({ doNotFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'queueMicrotask', 'nextTick', 'setImmediate'] });
    });
    afterEach(() => {
        if (main) main.__test__.dispose();
        main = null;
        if (dom) dom.uninstall();
        jest.clearAllTimers();
        jest.useRealTimers();
    });

    const buttons = (node) => (node.children || []).flatMap((child) => [...(child.tagName === 'BUTTON' ? [child] : []), ...buttons(child)]);
    const press = (words) => buttons(dom.documentStub.body.children.find((node) => node.id === 'walk-card')).find((one) => one.textContent === words).click();

    /** The page on a phone held upright (or a computer), and the walk begun. */
    async function begin(search, { touch = true } = {}) {
        installThree();
        dom = installDom();
        Object.assign(dom.windowStub.location, { hostname: 'localhost', search });
        Object.assign(dom.windowStub, touch ? { innerWidth: 390, innerHeight: 844 } : {});
        if (touch) Object.assign(dom.el('game-canvas'), { clientWidth: 390, clientHeight: 844 });
        dom.audio = installFakeAudio(dom.windowStub);
        dom.windowStub.matchMedia = (media) => ({ media, matches: touch && /coarse/.test(media) });
        jest.resetModules();
        main = await import('../www/lanterns/js/main.js');
        await flushAsync(40);
        for (let i = 0; i < 800 && main.getState().phase === 'loading'; i++) await new Promise((go) => { setImmediate(go); });
        press('Begin without sound');
        // (The stub's camera has no shape of its own.)
        const stage = main.__test__.stage();
        stage.camera = new Proxy(stage.camera, { get: (camera, name) => (name === 'aspect' ? (touch ? 390 / 844 : 1.6) : camera[name]) });
    }
    const S = () => main.getState().walk;
    const inside = () => main.__test__.inside().walk();
    const look = () => main.__test__.look();
    const tick = (frames = 1, delta = 1 / 30) => { for (let i = 0; i < frames; i++) main.frame(delta); };
    const label = () => (dom.el('feed-ring').classList.contains('hidden') ? '' : dom.el('feed-label').textContent);
    /** Stand so far from the next lantern, looking so many degrees to one side of it. */
    const stand = (range, degrees = 0) => {
        const { me, lantern } = inside();
        me.x = lantern.x;
        me.z = lantern.z + range;
        look().set(degrees * DEG, 0);
    };

    test('they set off, BACK AWAY WITH THE LIGHT STILL AHEAD OF THEM, and go sideways, and stop when the thumb lifts', async () => {
        await begin('?seed=2&opening=off&trip=first');
        const feet = dom.el('joystick-zone');
        tick(1);
        expect(S().prompt).toBe('Walk to the small light.\nThe left stick walks. The right slider turns.');
        const { yaw } = main.getState().view;
        /** How far they get, along the way they face and across it, pushed this way. */
        const goes = (x, y) => {
            const was = S().me;
            finger(feet, 'pointerdown', 1, x, y);
            tick(45);
            finger(feet, 'pointerup', 1);
            tick(20);
            const is = S().me;
            const [dx, dz] = [is.x - was.x, is.z - was.z];
            return { ahead: dx * Math.sin(yaw) - dz * Math.cos(yaw), aside: dx * Math.cos(yaw) + dz * Math.sin(yaw) };
        };
        const ahead = goes(0, -1).ahead;
        expect(ahead).toBeGreaterThan(2.5);
        const slow = goes(0, -K.dead * 1.2).ahead;
        expect(slow).toBeGreaterThan(1);
        expect(slow).toBeLessThan(ahead * 0.65);
        expect(goes(0, 1).ahead).toBeLessThan(-1);
        expect(goes(1, 0).aside).toBeGreaterThan(1);
        expect(goes(-1, 0).aside).toBeLessThan(-1);
        expect(main.getState().view.yaw).toBe(yaw);
        const rest = S().me;
        tick(20);
        expect(Math.hypot(S().me.x - rest.x, S().me.z - rest.z)).toBeLessThan(0.02);
    }, 60000);

    test('the right one turns the view, by the visitor\'s own look speed, and not behind a card', async () => {
        await begin('?seed=2&opening=off&trip=first');
        const eyes = dom.el('turn-zone');
        look().set(0, 0);
        slide(eyes, 'pointerdown', 2, 1, 0);
        tick(15);
        expect(look().state.yaw).toBeCloseTo(K.across * 0.5, 6);
        look().configure({ speed: 2 });
        look().set(0, 0);
        slide(eyes, 'pointermove', 2, 1, 0);
        tick(15);
        expect(look().state.yaw).toBeCloseTo(K.across, 6);
        finger(dom.el('joystick-zone'), 'pointerdown', 1, 0, -1);
        tick(5);
        dom.el('pause-btn').click();
        const { yaw } = look().state;
        tick(15);
        expect(look().state.yaw).toBe(yaw);
        // AND GOING ON, NEITHER IS STILL PUSHED, by a thumb that has gone or by
        // one that never left the glass.
        const { me } = S();
        press('Resume');
        slide(eyes, 'pointermove', 2, 1, 0);
        tick(30);
        expect(S().phase).toBe('playing');
        expect(look().state.yaw).toBe(yaw);
        expect(Math.hypot(S().me.x - me.x, S().me.z - me.z)).toBeLessThan(0.3);
    }, 60000);

    test('THE VIEW STAYS LEVEL ON A PHONE: no finger tilts it, on the slider or on the picture, and come back to the page it levels itself', async () => {
        await begin('?seed=2&opening=off&trip=first');
        tick(2);
        const canvas = dom.el('game-canvas');
        const drag = (type, clientX, clientY) => fire(canvas, type, { pointerId: 5, pointerType: 'touch', clientX, clientY });
        const { yaw } = look().state;
        drag('pointerdown', 100, 100);
        drag('pointermove', 130, 300);
        expect(look().state.yaw).toBeCloseTo(yaw + 30 * CONFIG.aim.touch, 9);
        expect(look().state.pitch).toBe(0);
        drag('pointerup', 130, 300);
        slide(dom.el('turn-zone'), 'pointerdown', 2, 0.3, -5);
        tick(10);
        expect(look().state.pitch).toBe(0);
        slide(dom.el('turn-zone'), 'pointerup', 2);
        // THE PAGE IS LEFT, and she is there when they come back to it, seen a
        // little from above. That is hers to do, and it is over when they go on.
        dom.documentStub.hidden = true;
        fire(dom.documentStub, 'visibilitychange');
        dom.documentStub.hidden = false;
        fire(dom.documentStub, 'visibilitychange');
        tick(5);
        const tipped = look().state.pitch;
        expect(tipped).toBeLessThan(-0.02);
        press('Keep playing');
        tick(1);
        expect(look().state.pitch).toBeLessThan(0);
        expect(look().state.pitch).toBeGreaterThan(tipped);
        tick(40);
        expect([S().phase, look().state.pitch]).toEqual(['playing', 0]);
    }, 60000);

    test('RIGHT UP AGAINST A LANTERN AND ZOOMED ALL THE WAY IN, it still lights, though it is below the picture and nobody can look down', async () => {
        await begin('?seed=2&opening=off&trip=first');
        stand(WALK.me.body + WALK.lantern.body);
        look().zoomTo(CONFIG.lens.zoom.max);
        const down = Math.atan2(WALK.eye - WALK.lantern.high, WALK.me.body + WALK.lantern.body) / DEG;
        expect(down).toBeGreaterThan(zoomedFov(fovFor(390 / 844, CONFIG.lens), CONFIG.lens.zoom.max) / 2);
        tick(30);
        expect(label()).toBe('Keep looking at it');
        expect(S().progress).toBeGreaterThan(0.2);
    }, 60000);

    test('A LANTERN IN REACH LIGHTS BY BEING LOOKED AT, with nothing pressed: not from the side of the picture, and looked away from it waits', async () => {
        await begin('?seed=2&opening=off&trip=first');
        const { lantern } = inside();
        const { reach, seconds } = WALK.lantern;
        // In front of them and too far off.
        stand(reach + 0.3);
        tick(10);
        expect([S().progress, label()]).toEqual([0, '']);
        // Near enough, and at the edge of the picture: it is offered, and not lit.
        stand(reach * 0.7, 15);
        tick(15);
        expect([S().progress, label()]).toEqual([0, 'Look right at it']);
        stand(reach * 0.7);
        tick(30);
        const part = S().progress;
        expect(part).toBeGreaterThan(0.8 / seconds);
        expect(part).toBeLessThan(1.1 / seconds);
        expect(label()).toBe('Keep looking at it');
        // A LOOK BEHIND DOES NOT LOSE IT.
        dom.el('behind-btn').click();
        tick(12);
        const left = S().progress;
        tick(20);
        expect([S().progress, label(), S().leg]).toEqual([left, '', 0]);
        // To the side of it again, half lit, it says what it is waiting for.
        look().set(15 * DEG, 0);
        tick(2);
        expect([S().progress, label()]).toEqual([left, 'Look right at it']);
        look().set(0, 0);
        tick(1);
        // AND BEING LIT, a thumb that is not quite still does not stop it.
        const shape = 390 / 844;
        const wide = Math.atan(Math.tan(fovFor(shape, CONFIG.lens) * DEG / 2) * shape) * K.middle;
        look().set(wide * (1 + K.keeps) / 2, 0);
        // (It is a frame before the walk has the view.)
        tick(2);
        const before = S().progress;
        tick(3);
        expect(S().progress).toBeGreaterThan(before);
        look().set(0, 0);
        for (let i = 0; i < seconds * 30 && !lantern.lit; i++) tick(1);
        expect([lantern.lit, S().leg]).toEqual([true, 1]);
    }, 60000);

    test('ALL THE WAY THERE BY THUMB: the light held on her by the one, round her and on to the lantern by the other, and it is lit', async () => {
        await begin('?seed=2&opening=off&trip=first');
        const [feet, eyes] = [dom.el('joystick-zone'), dom.el('turn-zone')];
        const turn = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
        finger(feet, 'pointerdown', 1);
        slide(eyes, 'pointerdown', 2);
        const { lantern } = inside();
        let backed = 0;
        for (let i = 0; i < 60 * 30 && !lantern.lit && S().phase === 'playing'; i++) {
            const { me, figures: { her } } = inside();
            const way = (one) => Math.atan2(one.x - me.x, me.z - one.z);
            const { yaw } = look().state;
            const gap = Math.hypot(her.x - me.x, her.z - me.z);
            const watch = ['coming', 'waiting'].includes(her.mode) && gap < 9 && !(lantern.ready && gap > 4);
            // Eyes on her while she is near, and on the lantern when she is not.
            const off = turn(way(watch ? her : lantern) - yaw);
            slide(eyes, 'pointermove', 2, Math.abs(off) > 0.03 ? Math.max(-1, Math.min(1, Math.sign(off) * (0.25 + Math.abs(off) * 1.5))) : 0, 0);
            // And the feet to the lantern all the same, and not through her.
            const round = watch && gap < 3.5 ? 0.9 * (turn(way(lantern) - way(her)) >= 0 ? 1 : -1) : 0;
            const going = turn(way(lantern) - yaw + round);
            const far = Math.hypot(lantern.x - me.x, lantern.z - me.z) > 1.2;
            finger(feet, 'pointermove', 1, far ? Math.sin(going) : 0, far ? -Math.cos(going) : 0);
            if (far && Math.abs(going) > 0.8) backed += 1;
            tick(1);
        }
        expect([lantern.lit, S().leg, S().phase]).toEqual([true, 1, 'playing']);
        // (A good part of it going one way and looking another, which one button could not.)
        expect(backed).toBeGreaterThan(20);
    }, 60000);

    test('AND A COMPUTER IS AS IT WAS: looking at one is not enough, it is held, and from as wide as it ever was', async () => {
        await begin('?seed=2&opening=off&trip=first', { touch: false });
        stand(WALK.lantern.reach * 0.7);
        tick(20);
        expect([S().progress, label()]).toEqual([0, 'Hold to light it']);
        stand(WALK.lantern.reach * 0.7, 24);
        fire(dom.documentStub, 'keydown', { code: 'Space', target: dom.documentStub.body });
        tick(20);
        expect(S().progress).toBeGreaterThan(0.1);
        expect(label()).toBe('Keep holding');
        // AND IT LOOKS UP AND DOWN, and stays where it is put.
        fire(dom.documentStub, 'keydown', { code: 'ArrowUp', target: dom.documentStub.body });
        tick(10);
        fire(dom.documentStub, 'keyup', { code: 'ArrowUp', target: dom.documentStub.body });
        const { pitch } = look().state;
        expect(pitch).toBeGreaterThan(0.05);
        tick(30);
        expect(look().state.pitch).toBe(pitch);
    }, 60000);
});
