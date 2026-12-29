/** @jest-environment ./tests/helpers/plain-environment.mjs */
// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * A visitor at the Ember Titans page, and its sound: off on arrival, chosen
 * four ways, and the run's own silences.
 * tests/titan-main has the run itself, and helpers/titan-page.mjs the page.
 */
import { jest } from '@jest/globals';
import { fire } from './helpers/dom-stub.mjs';
import { aimAtBox } from './helpers/titan-bot.mjs';
import {
    atThePage, LOST_CARD, KEYS, HZ, STEP, dom, main, boot, body, key, keyUp, cardsUp, shown, text, run, play, start, ON_FIELD, distancesOf, CONFIG,
} from './helpers/titan-page.mjs';

describe('a visitor at the page', () => {
    atThePage();

    describe('THE SOUND (TASKS T8): off on arrival, four ways to choose it, and the run\'s own silences', () => {
        const sound = () => main.getState().sound;
        const contexts = () => dom.audio.contexts.length;
        const tick = (id, on) => {
            dom.el(id).checked = on;
            fire(dom.el(id), 'change');
        };
        const pressed = () => dom.el('sound-btn').getAttribute('aria-pressed');
        const settle = async () => { for (let i = 0; i < 4; i++) await Promise.resolve(); };

        test('OFF ON ARRIVAL: the boxes are clear, the button says off, and a whole run of fire makes no AudioContext', async () => {
            await boot();
            expect(dom.el('sound-briefing').checked).toBe(false);
            expect(dom.el('sound-pause').checked).toBe(false);
            expect(pressed()).toBe('false');
            expect(dom.el('sound-btn').getAttribute('title')).toBe('Sound off (M)');
            start();
            key('Space');
            play(3);
            keyUp('Space');
            expect(run().fired).toBeGreaterThan(20);
            expect(contexts()).toBe(0);
            expect(sound()).toMatchObject({ on: false, built: false });
        });

        test('the briefing\'s box turns it on, and the pause card\'s box, the speaker button and the page all agree', async () => {
            await boot();
            tick('sound-briefing', true);
            expect(contexts()).toBe(1);
            expect(sound()).toMatchObject({ on: true, built: true });
            expect(dom.el('sound-pause').checked).toBe(true);
            expect(pressed()).toBe('true');
            expect(dom.el('sound-btn').getAttribute('title')).toBe('Sound on (M)');
            start();
            dom.el('pause-btn').click();
            tick('sound-pause', false);
            expect(dom.el('sound-briefing').checked).toBe(false);
            expect(pressed()).toBe('false');
            expect(sound().on).toBe(false);
            // Still only the one.
            tick('sound-pause', true);
            expect(contexts()).toBe(1);
        });

        test('the speaker button is up with the gun, beside pause, and down behind every card', async () => {
            await boot();
            expect(shown('sound-btn')).toBe(false);
            start();
            expect(shown('sound-btn')).toBe(true);
            dom.el('sound-btn').click();
            expect(sound().on).toBe(true);
            expect(text('hud-notice')).toBe('Sound on.');
            dom.el('pause-btn').click();
            expect(shown('sound-btn')).toBe(false);
        });

        test('M turns it on and off, mid-run and on a card, and says so on the HUD when the gun is live', async () => {
            await boot();
            key('KeyM');
            expect(sound().on).toBe(true);
            expect(dom.el('sound-briefing').checked).toBe(true);
            start();
            key('KeyM');
            expect(sound().on).toBe(false);
            expect(text('hud-notice')).toBe('Sound off.');
            // A held key does not flicker it, and Ctrl-M is the browser's.
            fire(dom.documentStub, 'keydown', { code: 'KeyM', repeat: true, target: body(), preventDefault() {} });
            fire(dom.documentStub, 'keydown', { code: 'KeyM', ctrlKey: true, target: body(), preventDefault() {} });
            expect(sound().on).toBe(false);
        });

        test('a key typed into a box that takes text is that box\'s, and a tick box or a slider takes no letters', async () => {
            await boot();
            const { typesText } = main;
            expect(typesText({ tagName: 'INPUT', type: 'text' })).toBe(true);
            expect(typesText({ tagName: 'INPUT', type: 'search' })).toBe(true);
            expect(typesText({ tagName: 'INPUT' })).toBe(true);
            expect(typesText({ tagName: 'TEXTAREA' })).toBe(true);
            expect(typesText({ tagName: 'SELECT' })).toBe(true);
            expect(typesText({ tagName: 'DIV', isContentEditable: true })).toBe(true);
            for (const type of ['checkbox', 'radio', 'range']) expect([type, typesText({ tagName: 'INPUT', type })]).toEqual([type, false]);
            expect(typesText({ tagName: 'BUTTON' })).toBe(false);
            expect(typesText(null)).toBe(false);
            // And M from such a box is left to it.
            key('KeyM', { tagName: 'INPUT', type: 'text' });
            expect(sound().on).toBe(false);
        });

        test('WHAT IS DRAWN IS HEARD: a second of the gun is ten shots, and a muted gun plays none', async () => {
            await boot();
            tick('sound-briefing', true);
            start();
            await settle();
            const before = sound().played;
            key('Space');
            play(1);
            keyUp('Space');
            expect(sound().played - before).toBeGreaterThanOrEqual(CONFIG.gun.roundsPerSecond - 1);
            key('KeyM');
            const muted = sound().played;
            key('Space');
            play(1);
            keyUp('Space');
            expect(sound().played).toBe(muted);
        });

        test('A NEW RUN IS HEARD FROM ITS FIRST ROUND: the last run\'s gaps are forgotten with it', async () => {
            await boot();
            tick('sound-briefing', true);
            // The audio clock runs on with the frames, as a browser's does, so
            // what has sounded makes room (the recording context's stands still).
            const heardPlay = (seconds) => {
                play(seconds);
                dom.audio.contexts[0].currentTime += seconds;
            };
            const fireDown = (seconds) => {
                key('ArrowDown');
                heardPlay(0.6);
                keyUp('ArrowDown');
                const shots = run().fired;
                const heard = sound().played;
                key('Space');
                for (let t = 0; t < seconds; t += 0.1) heardPlay(0.1);
                keyUp('Space');
                heardPlay(0.5);
                return { shots: run().fired - shots, heard: sound().played - heard };
            };
            start();
            fireDown(6);
            dom.el('pause-btn').click();
            dom.el('restart-btn').click();
            // Every round is a shot, and the rounds into the plain each
            // throw up dirt that is heard too, from this run's first second.
            const second = fireDown(1);
            expect(second.shots).toBeGreaterThan(5);
            expect(second.heard).toBeGreaterThan(second.shots + 2);
        });

        test('a page put away in the back and forward cache comes back paused, and not silent forever', async () => {
            await boot();
            tick('sound-briefing', true);
            start();
            fire(dom.windowStub, 'pagehide', {});
            expect(sound()).toMatchObject({ held: true });
            fire(dom.windowStub, 'pageshow', { persisted: true });
            expect(cardsUp()).toEqual(['pause']);
            dom.el('resume-btn').click();
            expect(sound()).toMatchObject({ held: false, level: CONFIG.sound.master });
        });

        test('a pause holds it and sleeps, Resume lets it go, and the end card is over', async () => {
            await boot();
            tick('sound-briefing', true);
            start();
            expect(sound()).toMatchObject({ held: false, over: false, level: CONFIG.sound.master });
            dom.el('pause-btn').click();
            expect(sound()).toMatchObject({ held: true, level: 0 });
            jest.advanceTimersByTime(CONFIG.sound.sleepAfter * 1000 + 50);
            expect(dom.audio.suspended).toBeGreaterThan(0);
            dom.el('resume-btn').click();
            expect(sound()).toMatchObject({ held: false, level: CONFIG.sound.master });
            main.__test__.sim().state.health = 0;
            main.frame(STEP);
            // The last fall is still heard, until the card comes up.
            expect(sound().over).toBe(false);
            play(LOST_CARD(main.getState().ending));
            expect(cardsUp()).toEqual(['end']);
            expect(sound()).toMatchObject({ over: true, level: 0 });
            dom.el('again-btn').click();
            expect(sound()).toMatchObject({ over: false, held: false, level: CONFIG.sound.master });
        });

        test('a hidden tab is silent on any card, the briefing\'s bed included, and a run left for the briefing is not held', async () => {
            await boot();
            tick('sound-briefing', true);
            dom.documentStub.visibilityState = 'hidden';
            fire(dom.documentStub, 'visibilitychange');
            expect(sound()).toMatchObject({ held: true, level: 0 });
            dom.documentStub.visibilityState = 'visible';
            fire(dom.documentStub, 'visibilitychange');
            expect(sound()).toMatchObject({ held: false, level: CONFIG.sound.master });
            start();
            dom.el('pause-btn').click();
            expect(sound().held).toBe(true);
            dom.el('pause-level-btn').click();
            expect(cardsUp()).toEqual(['briefing']);
            expect(sound()).toMatchObject({ held: false, level: CONFIG.sound.master });
        });

        test('SOUND ON IS NEVER KEPT: every write to storage is read, the volume is the only sound in it, and on again after a reload it is off', async () => {
            await boot();
            const writes = [];
            const setItem = globalThis.localStorage.setItem;
            globalThis.localStorage.setItem = (k, v) => {
                writes.push(`${k}=${v}`);
                return setItem(k, v);
            };
            tick('sound-briefing', true);
            start();
            key('KeyM');
            dom.el('pause-btn').click();
            tick('sound-pause', true);
            dom.el('pause-settings-btn').click();
            dom.el('settings-done-btn').click();
            // The settings and the difficulty were written, the volume among
            // the settings, and whether the sound was on nowhere.
            expect(writes.length).toBeGreaterThan(0);
            expect(writes.join(' ')).not.toMatch(/sound|audio|mute|"on"/i);
            const kept = JSON.parse(globalThis.localStorage.getItem(KEYS.settings));
            expect(Object.keys(kept).sort()).toEqual(['calm', 'invert', 'lookSpeed', 'prompts', 'volume']);
            dom.uninstall();
            await boot();
            expect(dom.el('sound-briefing').checked).toBe(false);
            expect(sound().on).toBe(false);
        });

        test('?sound=on on a QA host ticks the boxes, and still nothing is made until Take your post is pressed', async () => {
            await boot({ location: { hostname: 'localhost', search: '?sound=on' } });
            expect(dom.el('sound-briefing').checked).toBe(true);
            expect(pressed()).toBe('true');
            expect(contexts()).toBe(0);
            start();
            expect(contexts()).toBe(1);
            expect(sound()).toMatchObject({ on: true, built: true, level: CONFIG.sound.master });
        });

        const board = () => dom.documentStub.body.children.find((child) => child.id === 'qa-board') || null;
        /** Every button on the board, by its words. */
        const boardButtons = () => {
            const found = [];
            const walk = (n) => {
                if (n.tagName && String(n.tagName).toUpperCase() === 'BUTTON') found.push(n);
                for (const c of n.children || []) walk(c);
            };
            walk(board());
            return found;
        };

        test('?board on a QA host puts the board up, and a press on it turns the sound on and is heard', async () => {
            await boot({ location: { hostname: 'localhost', search: '?board' } });
            expect(board()).not.toBeNull();
            expect(contexts()).toBe(0);
            const gun = boardButtons().find((b) => b.textContent === 'gun');
            gun.click();
            expect(sound()).toMatchObject({ on: true, built: true, played: 1 });
            expect(dom.el('sound-briefing').checked).toBe(true);
            // A footfall at 650 meters, and a sequence of many.
            const far = boardButtons().filter((b) => b.textContent === '650 m');
            expect(far).toHaveLength(ON_FIELD.filter((voice) => distancesOf(voice).includes(650)).length);
            // And the bed can be taken away, to tell it from everything else.
            expect(boardButtons().some((b) => b.textContent === 'Bed off')).toBe(true);
            far[far.length - 1].click();
            boardButtons().find((b) => b.textContent === 'A Walker walks in').click();
            expect(sound().played).toBe(12);
        });

        test('THE VOLUME SLIDER sets how loud the sound is, is kept with the settings, and never turns the sound on by itself', async () => {
            await boot();
            dom.el('briefing-settings-btn').click();
            const slider = dom.el('sound-volume');
            expect(slider.value).toBe('1');
            expect(text('sound-volume-value')).toBe('100%');
            slider.value = '0.4';
            fire(slider, 'input');
            expect(text('sound-volume-value')).toBe('40%');
            expect(sound()).toMatchObject({ on: false, built: false, volume: 0.4 });
            expect(contexts()).toBe(0);
            dom.el('settings-done-btn').click();
            tick('sound-briefing', true);
            expect(sound().level).toBeCloseTo(CONFIG.sound.master * 0.4, 9);
            // Nothing at all is silence, though the sound is still on.
            dom.el('briefing-settings-btn').click();
            slider.value = '0';
            fire(slider, 'input');
            expect(sound()).toMatchObject({ on: true, level: 0 });
            slider.value = '0.65';
            fire(slider, 'change');
            dom.el('settings-done-btn').click();
            // Kept, and back on the next visit, with the sound off again.
            const stored = globalThis.localStorage.getItem(KEYS.settings);
            dom.uninstall();
            await boot({ stored: { [KEYS.settings]: stored } });
            expect(dom.el('sound-volume').value).toBe('0.65');
            expect(text('sound-volume-value')).toBe('65%');
            expect(sound()).toMatchObject({ on: false, volume: 0.65 });
            tick('sound-briefing', true);
            expect(sound().level).toBeCloseTo(CONFIG.sound.master * 0.65, 9);
        });

        test('A TITAN\'S FALL LANDS ALONE: the background steps back from the moment it dies until its body is heard landing, then comes back', async () => {
            await boot();
            tick('sound-briefing', true);
            start();
            play(1);
            expect(sound().bed.duck).toBe(1);
            // The first titan, out and walking, struck down.
            play(14);
            const titan = main.__test__.sim().state.titans.find((one) => !one.fall);
            titan.hp = 1;
            const at = aimAtBox(main.__test__.sim(), titan, 'chest', CONFIG);
            main.__test__.aim().set(at.yaw, at.pitch);
            key('Space');
            for (let i = 0; i < 4 * HZ && !main.__test__.sim().state.titans.some((one) => one.fall); i++) main.frame(STEP);
            keyUp('Space');
            expect(main.__test__.sim().state.titans.some((one) => one.fall)).toBe(true);
            play(0.3);
            expect(sound().bed.duck).toBeCloseTo(CONFIG.sound.bed.fall.duck, 9);
            play(CONFIG.sound.bed.fall.hold - 1);
            expect(sound().bed.duck).toBeCloseTo(CONFIG.sound.bed.fall.duck, 9);
            play(1.5);
            expect(sound().bed.duck).toBe(1);
        });

        /** Every voice main hands the sound from now on, in order. */
        const listen = () => {
            const voices = [];
            const audio = main.__test__.audio();
            const play = audio.play;
            audio.play = (cues) => {
                voices.push(...cues.map((cue) => cue.voice));
                return play(cues);
            };
            return voices;
        };

        test('ROUND 2, WHAT IS DRAWN IS HEARD: the first transport leaves, the first titan climbs out breaking the ground and calls, and a call on the radio is answered', async () => {
            await boot();
            tick('sound-briefing', true);
            const voices = listen();
            start();
            play(16);
            // And as it heaves itself out, a tower in the city behind it gives way.
            for (const voice of ['airliner', 'rumble', 'breach', 'roar', 'footfall', 'collapse']) expect([voice, voices.includes(voice)]).toEqual([voice, true]);
            // The rumble before the first break, the break before the call.
            expect(voices.indexOf('rumble')).toBeLessThan(voices.indexOf('breach'));
            expect(voices.indexOf('breach')).toBeLessThan(voices.indexOf('roar'));
            key('Digit2');
            play(0.2);
            expect(voices.includes('radio') || voices.includes('refused')).toBe(true);
        });

        test('THE SETTING\'S NEWS IS TAKEN EVERY FRAME, SOUND OR NONE: turning the sound on late plays no backlog', async () => {
            await boot();
            start();
            play(40);
            tick('sound-pause', true);
            const voices = listen();
            main.frame(STEP);
            // Nothing the setting began while the sound was off is heard
            // now: not the transport that left as the run began, not a
            // salvo or a neighbor's burst of half a minute ago.
            const setting = ['airliner', 'jet', 'launch', 'blast', 'neighbor', 'howitzer', 'collapse', 'thunder'];
            expect(voices.filter((voice) => setting.includes(voice))).toEqual([]);
        });

        test('A RESTART CUTS WHAT THE LAST RUN SCHEDULED: an air strike on its way is not heard in the next run', async () => {
            await boot();
            tick('sound-briefing', true);
            const voices = listen();
            start();
            key('ArrowDown');
            play(0.6);
            keyUp('ArrowDown');
            key('KeyG');
            play(0.5);
            expect(voices.filter((v) => v === 'jet').length).toBeGreaterThanOrEqual(1);
            expect(voices.filter((v) => v === 'bomb')).toHaveLength(CONFIG.airstrike.blasts.count);
            expect(sound().live).toBeGreaterThan(CONFIG.airstrike.blasts.count);
            dom.el('pause-btn').click();
            dom.el('restart-btn').click();
            expect(sound().live).toBe(0);
        });

        test('the addresses mean nothing on the public site', async () => {
            await boot({ location: { search: '?sound=on&board' } });
            expect(dom.el('sound-briefing').checked).toBe(false);
            expect(board()).toBeNull();
        });
    });
});
