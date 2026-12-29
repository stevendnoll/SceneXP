/** @jest-environment ./tests/helpers/plain-environment.mjs */
// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * A visitor at the Ember Titans page, and its cards: every route into a
 * pause, the mouse asked for and waited for, and the controls and settings.
 * tests/titan-main has the run itself, and helpers/titan-page.mjs the page.
 */
import { jest } from '@jest/globals';
import { fire } from './helpers/dom-stub.mjs';
import {
    atThePage, KEYS, HZ, dom, main, boot, body, key, keyUp, cardsUp, shown, text, run, play, start, setLock, CONFIG,
} from './helpers/titan-page.mjs';

describe('a visitor at the page', () => {
    atThePage();

    describe('EVERY ROUTE INTO A PAUSE, and nothing moves while it lasts', () => {
        const routes = {
            'the pause button': () => dom.el('pause-btn').click(),
            Escape: () => key('Escape'),
            P: () => key('KeyP'),
            'a tab hidden': () => { dom.documentStub.visibilityState = 'hidden'; fire(dom.documentStub, 'visibilitychange'); },
            'the page put away': () => fire(dom.windowStub, 'pagehide'),
            'the page brought back from the cache': () => fire(dom.windowStub, 'pageshow', { persisted: true })
        };

        test.each(Object.keys(routes))('%s', async (route) => {
            await boot();
            start();
            key('Space');
            play(3);
            const before = run();
            routes[route]();
            expect(main.getState()).toMatchObject({ phase: 'paused', card: 'pause' });
            expect(cardsUp()).toEqual(['pause']);
            expect(dom.documentStub.activeElement).toBe(dom.el('resume-btn'));
            for (const id of ['game-hud', 'fire-btn', 'pause-btn', 'call-buttons']) expect([id, shown(id)]).toEqual([id, false]);
            expect(text('pause-summary')).toBe('Easy. 5 titans left, and 0:03 on the clock.');
            // Everything stops: the clock, the titans, the gun.
            play(5);
            expect(run()).toEqual(before);
            // Coming back, the trigger that was held is not held.
            dom.el('resume-btn').click();
            expect(main.getState()).toMatchObject({ phase: 'playing', card: null });
            play(1);
            expect(run().step).toBe(before.step + HZ);
            expect(run().fired).toBe(before.fired);
        });

        test('a page that comes back visible is still paused, and a second pause is not a second card', async () => {
            await boot();
            start();
            play(1);
            routes['a tab hidden']();
            dom.documentStub.visibilityState = 'visible';
            fire(dom.documentStub, 'visibilitychange');
            expect(main.getState().phase).toBe('paused');
            routes['the page put away']();
            dom.el('pause-btn').click();
            expect(cardsUp()).toEqual(['pause']);
        });

        test('P typed into a field is a letter, a held key is one press, and nothing pauses the briefing', async () => {
            await boot();
            key('Escape');
            key('KeyP');
            expect(main.getState()).toMatchObject({ phase: 'briefing', card: 'briefing' });
            start();
            fire(dom.documentStub, 'keydown', { code: 'KeyP', target: dom.documentStub.createElement('input') });
            fire(dom.documentStub, 'keydown', { code: 'Escape', target: body(), repeat: true });
            fire(dom.documentStub, 'keydown', { code: 'Escape', target: body(), defaultPrevented: true });
            fire(dom.documentStub, 'keydown', { code: 'Enter', target: body() });
            expect(main.getState().phase).toBe('playing');
        });

        test('Escape on the pause card resumes', async () => {
            await boot();
            start();
            play(1);
            key('Escape');
            expect(main.getState().phase).toBe('paused');
            key('Escape');
            expect(main.getState().phase).toBe('playing');
        });
    });

    describe('THE MOUSE IS ASKED FOR, AND THE ANSWER IS WAITED FOR', () => {
        test('on a desktop the run begins when the browser hands the mouse over, and not before', async () => {
            await boot({ lock: true });
            start();
            expect(dom.asked).toBe(1);
            expect(main.getState()).toMatchObject({ phase: 'briefing', card: 'briefing', waiting: true, run: null });
            setLock(true);
            expect(main.getState()).toMatchObject({ phase: 'playing', card: null, waiting: false });
        });

        test('a phone is never asked', async () => {
            await boot({ touch: true, lock: true });
            start();
            expect(dom.asked).toBeUndefined();
            expect(main.getState().phase).toBe('playing');
        });

        test('A LOCK THAT WAS HELD AND IS LOST IS A PAUSE, and the cursor is not kept behind the card', async () => {
            await boot({ lock: true });
            let released = 0;
            dom.documentStub.exitPointerLock = () => { released += 1; };
            start();
            setLock(true);
            play(1);
            // Escape: the browser takes the lock away and says so.
            setLock(false);
            expect(main.getState()).toMatchObject({ phase: 'paused', card: 'pause' });
            // Paused by the button instead, with the lock still held: it is given back.
            dom.el('resume-btn').click();
            setLock(true);
            expect(main.getState().phase).toBe('playing');
            dom.el('pause-btn').click();
            expect(released).toBe(1);
        });

        test('A REFUSED LOCK LEAVES THE CARD UP, and says why. A second refusal goes ahead on the keys', async () => {
            await boot({ lock: true });
            start();
            setLock(true);
            play(1);
            setLock(false);
            // The browser refuses to lock again so soon after Escape.
            dom.el('resume-btn').click();
            expect(main.getState()).toMatchObject({ phase: 'paused', waiting: true });
            fire(dom.documentStub, 'pointerlockerror');
            expect(main.getState()).toMatchObject({ phase: 'paused', card: 'pause', waiting: false });
            expect(text('pause-note')).toMatch(/kept the mouse just now/);
            expect(text('pause-note')).toMatch(/press the button again/);
            // (And said, on a line that is never hidden.)
            expect(text('pause-said')).toBe(text('pause-note'));
            const step = run().step;
            play(1);
            expect(run().step).toBe(step);
            // Asked again, and granted: the note goes and the run goes on.
            dom.el('resume-btn').click();
            expect([text('pause-note'), text('pause-said')]).toEqual(['', '']);
            setLock(true);
            expect(main.getState().phase).toBe('playing');

            // Refused twice running: the run goes ahead, and the keys aim.
            setLock(false);
            dom.el('resume-btn').click();
            fire(dom.documentStub, 'pointerlockerror');
            expect(main.getState().phase).toBe('paused');
            dom.el('resume-btn').click();
            fire(dom.documentStub, 'pointerlockerror');
            expect(main.getState()).toMatchObject({ phase: 'playing', card: null });
            key('ArrowRight');
            play(0.5);
            expect(main.getState().yaw).toBeGreaterThan(0);
        });

        test('a browser that says nothing at all is taken to have refused, after a moment', async () => {
            await boot({ lock: true });
            start();
            expect(main.getState().waiting).toBe(true);
            jest.advanceTimersByTime(CONFIG.wait.lock * 1000 - 50);
            expect(main.getState().waiting).toBe(true);
            jest.advanceTimersByTime(100);
            expect(main.getState()).toMatchObject({ phase: 'briefing', waiting: false });
            expect(text('briefing-note')).toMatch(/kept the mouse/);
            expect(text('briefing-said')).toBe(text('briefing-note'));
            // A grant that arrives after all, with nothing waiting on it, starts nothing.
            setLock(true);
            expect(main.getState().phase).toBe('briefing');
        });

        test('a browser that throws when asked is a refusal too', async () => {
            await boot({ lock: true });
            dom.el('game-canvas').requestPointerLock = () => { throw new Error('no'); };
            start();
            expect(main.getState()).toMatchObject({ phase: 'briefing', waiting: false });
            expect(text('briefing-note')).toMatch(/kept the mouse/);
        });
    });

    describe('controls and settings', () => {
        test('reached from the briefing and from a pause, and Done goes back to whichever', async () => {
            await boot();
            dom.el('briefing-settings-btn').click();
            expect(cardsUp()).toEqual(['settings']);
            expect(dom.documentStub.activeElement).toBe(dom.el('settings-done-btn'));
            dom.el('settings-done-btn').click();
            expect(cardsUp()).toEqual(['briefing']);
            start();
            play(1);
            dom.el('pause-btn').click();
            dom.el('pause-settings-btn').click();
            expect(cardsUp()).toEqual(['settings']);
            expect(main.getState().phase).toBe('paused');
            // Escape is Done.
            key('Escape');
            expect(cardsUp()).toEqual(['pause']);
            expect(main.getState().phase).toBe('paused');
        });

        test('what is set is kept, used at once, and there next time', async () => {
            await boot();
            expect(main.getState().settings).toEqual({ lookSpeed: 1, invert: false, calm: false, prompts: true, volume: 1 });
            dom.el('briefing-settings-btn').click();
            expect(dom.el('look-speed').value).toBe('1');
            expect(dom.el('show-prompts').checked).toBe(true);
            dom.el('look-speed').value = '1.8';
            fire(dom.el('look-speed'), 'input');
            expect(text('look-speed-value')).toBe('1.8');
            dom.el('invert-look').checked = true;
            fire(dom.el('invert-look'), 'change');
            dom.el('calm-effects').checked = true;
            dom.el('show-prompts').checked = false;
            dom.el('settings-done-btn').click();
            const kept = { lookSpeed: 1.8, invert: true, calm: true, prompts: false, volume: 1 };
            expect(main.getState().settings).toEqual(kept);
            expect(main.getState().calm).toBe(true);
            expect(JSON.parse(globalThis.localStorage.getItem(KEYS.settings))).toEqual(kept);

            // Used: up is down now, and the gun turns faster.
            start();
            key('ArrowUp');
            key('ArrowRight');
            play(0.5);
            keyUp('ArrowUp');
            keyUp('ArrowRight');
            const fast = main.getState();
            expect(fast.pitch).toBeLessThan(0);
            dom.uninstall();

            await boot({ stored: { [KEYS.settings]: JSON.stringify(kept) } });
            expect(main.getState().settings).toEqual(kept);
            dom.el('briefing-settings-btn').click();
            expect(dom.el('look-speed').value).toBe('1.8');
            expect(dom.el('invert-look').checked).toBe(true);
            dom.el('settings-done-btn').click();
            dom.uninstall();

            // And with the defaults, the same half second turns it less far.
            await boot();
            start();
            key('ArrowRight');
            play(0.5);
            expect(main.getState().yaw).toBeGreaterThan(0);
            expect(fast.yaw).toBeCloseTo(main.getState().yaw * 1.8, 6);
        });

        test('WHATEVER IS IN STORAGE, the page opens with real values', async () => {
            await boot({ stored: { [KEYS.settings]: '{"lookSpeed":"fast","invert":"yes","prompts":0', [KEYS.difficulty]: 'nightmare', [KEYS.best]: '[1,2,3]' } });
            expect(main.getState().settings).toEqual({ lookSpeed: 1, invert: false, calm: false, prompts: true, volume: 1 });
            expect(main.getState().difficulty).toBe('easy');
            expect(dom.el('level-easy').checked).toBe(true);
            expect(text('best-easy')).toBe('');
            dom.uninstall();
            await boot({ stored: { [KEYS.settings]: JSON.stringify({ lookSpeed: 99, invert: true }) } });
            expect(main.getState().settings).toEqual({ lookSpeed: CONFIG.settings.lookSpeed.max, invert: true, calm: false, prompts: true, volume: 1 });
        });

        test('a device that asks for reduced motion is calm without being told', async () => {
            await boot({ reduced: true });
            expect(main.getState().settings.calm).toBe(false);
            expect(main.getState().calm).toBe(true);
            dom.uninstall();
            await boot();
            expect(main.getState().calm).toBe(false);
        });

        test('a browser that refuses storage still plays', async () => {
            await boot();
            globalThis.localStorage.setItem = () => { throw new Error('full'); };
            globalThis.localStorage.getItem = () => { throw new Error('denied'); };
            expect(() => start('hard')).not.toThrow();
            expect(main.getState().phase).toBe('playing');
            dom.el('pause-btn').click();
            dom.el('pause-settings-btn').click();
            dom.el('invert-look').checked = true;
            expect(() => dom.el('settings-done-btn').click()).not.toThrow();
        });
    });
});
