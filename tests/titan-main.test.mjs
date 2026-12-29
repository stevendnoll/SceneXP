/** @jest-environment ./tests/helpers/plain-environment.mjs */
// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * A visitor at the page (www/titan/js/main.js, TASKS T2): the first build
 * that can be won and lost.
 *
 * main.js boots under the DOM and THREE stubs, and is walked through what a
 * visitor does to it: choose a difficulty and start, fire, call the radio,
 * pause by every route there is, resume (with a browser that hands over the
 * mouse and with one that does not), restart, change the settings, lose a
 * run, win one, and come back to a best time.
 *
 * The rules themselves are tests/titan-sim's. What is held here is that the
 * page RUNS them: at their own pace whatever the frame rate, not at all
 * while anything is being read, and with every counter put back by a new
 * run.
 *
 * The rest of the visit is in titan-cards (pauses, the mouse, the settings),
 * titan-arsenal (the radio and the weapons, seen), titan-setting (the storm,
 * the sea and the other fight) and titan-page-sound. helpers/titan-page.mjs
 * says why it is not all one file.
 */
import { fire } from './helpers/dom-stub.mjs';
import { aimAtBox } from './helpers/titan-bot.mjs';
import {
    atThePage, LOST_CARD, KEYS, HZ, STEP, dom, main, boot, key, keyUp, cardsUp, shown, text, run, play, start, CONFIG,
} from './helpers/titan-page.mjs';

describe('a visitor at the page', () => {
    atThePage();

    describe('starting a run', () => {
        test('Take your post begins the chosen difficulty, takes the card down, and puts the HUD up', async () => {
            await boot();
            start('medium');
            expect(main.getState()).toMatchObject({ phase: 'playing', card: null, difficulty: 'medium' });
            expect(cardsUp()).toEqual([]);
            for (const id of ['game-hud', 'fire-btn', 'pause-btn', 'call-buttons']) expect([id, shown(id)]).toEqual([id, true]);
            expect(run()).toMatchObject({ time: 0, health: 100, felled: 0, total: CONFIG.waves.medium.length, belt: CONFIG.gun.belt, weapon: 'mg', fired: 0 });
            // The HUD says the same.
            main.frame(STEP);
            expect(text('run-level')).toBe('Medium');
            expect(text('titans-left')).toBe(String(CONFIG.waves.medium.length));
            expect(text('health-number')).toBe('100');
            expect(text('belt-count')).toBe(String(CONFIG.gun.belt));
            expect(text('radio-count')).toBe('3 of 3');
            expect(text('weapon-name')).toBe('Machine gun');
        });

        test('the difficulty chosen is kept, and offered next time', async () => {
            await boot();
            expect(main.getState().difficulty).toBe('easy');
            start('hard');
            expect(globalThis.localStorage.getItem(KEYS.difficulty)).toBe('hard');
            dom.uninstall();
            await boot({ stored: { [KEYS.difficulty]: 'hard' } });
            expect(['easy', 'medium', 'hard'].map((l) => dom.el(`level-${l}`).checked)).toEqual([false, false, true]);
            start();
            expect(run().total).toBe(CONFIG.waves.hard.length);
        });

        test('focus is taken off the button, so Space is the trigger and not a second press of it', async () => {
            await boot();
            let blurred = 0;
            dom.el('start-btn').blur = () => { blurred += 1; };
            start();
            expect(blurred).toBe(1);
        });
    });

    describe('THE RULES RUN AT THEIR OWN PACE, WHATEVER THE FRAMES DO', () => {
        test('a rule step for every sixtieth of a second, and the run clock is theirs', async () => {
            await boot();
            start();
            play(2);
            expect(run().step).toBe(2 * HZ);
            expect(run().time).toBeCloseTo(2, 9);
            // A 120 hertz screen: two frames to a step.
            for (let i = 0; i < 120; i++) main.frame(1 / 120);
            expect(Math.abs(run().step - 3 * HZ)).toBeLessThanOrEqual(1);
            // A slow phone at twenty frames a second: three steps a frame.
            for (let i = 0; i < 20; i++) main.frame(1 / 20);
            expect(Math.abs(run().step - 4 * HZ)).toBeLessThanOrEqual(1);
            expect(text('run-clock')).toBe('0:04');
        });

        test('a frame that took a second is not a second of play: the backlog is thrown away', async () => {
            await boot();
            start();
            main.frame(1);
            expect(run().step).toBe(CONFIG.sim.maxSteps);
            // And it is not paid back afterwards.
            main.frame(STEP);
            expect(run().step).toBe(CONFIG.sim.maxSteps + 1);
        });

        test('the first titan is released two seconds in, and is drawn by one of the six views', async () => {
            await boot();
            start();
            play(1.9);
            expect(run().titans).toBe(0);
            play(0.2);
            expect(run()).toMatchObject({ titans: 1, released: 1 });
        });
    });

    describe('the gun and the radio', () => {
        test('holding the trigger fires the belt down at the gun\'s rate, with a tracer for each round', async () => {
            await boot();
            start();
            key('Space');
            play(1);
            expect(run().fired).toBe(CONFIG.gun.roundsPerSecond);
            expect(run().belt).toBe(CONFIG.gun.belt - CONFIG.gun.roundsPerSecond);
            expect(main.getState().rounds).toBe(CONFIG.gun.roundsPerSecond);
            expect(text('belt-count')).toBe(String(CONFIG.gun.belt - CONFIG.gun.roundsPerSecond));
            keyUp('Space');
            play(1);
            expect(run().fired).toBe(CONFIG.gun.roundsPerSecond);
        });

        test('R, F and G are the three calls, each made once a press, and the HUD says what came of it', async () => {
            await boot();
            start();
            // Nothing to ask for yet: the belt is full and nothing is damaged.
            key('KeyR');
            main.frame(STEP);
            expect(run().used).toEqual({ ammo: 0, repair: 0, air: 0 });
            expect(text('hud-notice')).toBe('Your belt is already full.');
            expect(dom.el('hud-notice').classList.contains('hidden')).toBe(false);
            key('KeyF');
            main.frame(STEP);
            expect(text('hud-notice')).toBe('The emplacement is not damaged.');
            // G with the gun level is aimed at the sky.
            key('KeyG');
            main.frame(STEP);
            expect(text('hud-notice')).toBe('Aim at the plain or at a titan to mark an air strike.');
            // Fire some, and ask again.
            key('Space');
            play(2);
            keyUp('Space');
            key('KeyR');
            main.frame(STEP);
            expect(run().used.ammo).toBe(1);
            expect(text('hud-notice')).toBe('Ammunition is on its way.');
            expect(text('radio-count')).toBe('2 of 3');
            expect(text('belt-note')).toBe('Reloading');
            // The live region said why the first call was refused, at once.
            // The other two reasons were never read: they gave way to this.
            expect(text('announcer')).toBe('Your belt is already full.');
            play(0.6);
            expect(text('announcer')).toBe('Ammunition is on its way.');
            // The other key for the same call, with the belt full again.
            play(CONFIG.gun.reload + 0.1);
            expect(run().belt).toBe(CONFIG.gun.belt);
            key('Digit1');
            main.frame(STEP);
            expect(run().used.ammo).toBe(1);
            // The notice goes after a few seconds.
            play(CONFIG.hud.notice + 0.2);
            expect(dom.el('hud-notice').classList.contains('hidden')).toBe(true);
        });

        test('a call asked for in a frame that earned no rule step is not lost', async () => {
            await boot();
            start();
            key('Space');
            play(1);
            keyUp('Space');
            // A frame too short to earn a step, with the key pressed in it.
            key('KeyR');
            main.frame(STEP / 4);
            expect(run().used.ammo).toBe(0);
            main.frame(STEP);
            expect(run().used.ammo).toBe(1);
        });

        test('on a touch screen the three calls are the buttons', async () => {
            await boot({ touch: true });
            start();
            fire(dom.el('fire-btn'), 'pointerdown', { pointerId: 4, preventDefault() {} });
            play(1.5);
            fire(dom.el('fire-btn'), 'pointerup', { pointerId: 4 });
            expect(run().fired).toBeGreaterThan(10);
            dom.el('call-ammo').click();
            main.frame(STEP);
            expect(run().used.ammo).toBe(1);
        });

        test('the first prompt comes when the first titan can be seen, in words for the device, and goes once acted on', async () => {
            await boot();
            start();
            play(2);
            expect(dom.el('prompt').classList.contains('hidden')).toBe(true);
            // Its lights show a few seconds after it is released.
            play(8);
            expect(dom.el('prompt').classList.contains('hidden')).toBe(false);
            expect(text('prompt')).toMatch(/Hold the left mouse button, or Space, to fire/);
            key('Space');
            play(0.2);
            keyUp('Space');
            // Done: it steps aside. (Nothing landed, so the next lesson is not due.)
            expect(dom.el('prompt').classList.contains('hidden')).toBe(true);
        });

        test('with tips turned off, nothing is prompted', async () => {
            await boot({ stored: { [KEYS.settings]: JSON.stringify({ lookSpeed: 1, invert: false, calm: false, prompts: false }) } });
            start();
            play(12);
            expect(dom.el('prompt').classList.contains('hidden')).toBe(true);
        });
    });

    describe('what the rules do is shown, and said', () => {
        const aimDown = () => {
            key('ArrowDown');
            play(0.6);
            keyUp('ArrowDown');
            expect(main.getState().pitch).toBeLessThan(-0.05);
        };

        test('a round into the plain kicks up a puff where it lands', async () => {
            await boot();
            start();
            aimDown();
            expect(main.getState().bursts).toBe(0);
            key('Space');
            play(0.6);
            keyUp('Space');
            expect(main.getState().bursts).toBeGreaterThan(0);
            // And each is gone again in its own time.
            play(CONFIG.bursts.puff.life + 0.5);
            expect(main.getState().bursts).toBe(0);
        });

        test('FRIENDLY FIRE (2026-11-27): the rules are told the setting\'s clock and which helicopters are drawn, and a round into the control tower strikes metal, is handed to its view, and the radio says so', async () => {
            await boot();
            start('easy');
            // Desktop draws all four helicopters, and the rules know of all four.
            expect(main.getState().friends.helis).toEqual(CONFIG.line.helis.spots);
            play(0.5);
            const clock = main.getState().friends.clock;
            expect(clock).toBeGreaterThan(0);
            play(0.5);
            expect(main.getState().friends.clock).toBeGreaterThan(clock);
            // Round and up onto the tower's cab, with the arrow keys: 63
            // degrees round, about 10.6 up. The cab is 1.6 degrees either
            // side of its middle from here.
            const T = CONFIG.world.tower;
            const bearing = Math.atan2(T.x, -T.z);
            const want = Math.atan2(T.height - T.cabHeight / 2 - CONFIG.seat.eyeHeight, Math.hypot(T.x, T.z));
            key('ArrowRight');
            for (let i = 0; i < 1200 && main.getState().yaw < bearing; i++) main.frame(STEP);
            keyUp('ArrowRight');
            key('ArrowUp');
            for (let i = 0; i < 1200 && main.getState().pitch < want; i++) main.frame(STEP);
            keyUp('ArrowUp');
            play(0.3);
            const across = Math.atan2(CONFIG.friendly.tower.cab, Math.hypot(T.x, T.z));
            expect(Math.abs(main.getState().yaw - bearing)).toBeLessThan(across);
            expect(Math.abs(main.getState().pitch - want)).toBeLessThan(across);
            key('Space');
            play(1);
            keyUp('Space');
            play(0.5);
            expect(run().wear.tower).toBeGreaterThan(0);
            expect(run().struck).toBeGreaterThan(5);
            // Handed to the view (under the stand-in three there is nothing
            // drawn to lay a mark on, so each is counted as gone by).
            const seen = main.getState().friendly;
            expect(seen.marks + seen.missed).toBe(run().struck);
            expect(text('hud-notice')).toBe('Check your fire! That is the control tower.');
            // ONCE IN A WHILE, NOT EVERY ROUND: something else said, and more
            // rounds into the tower inside the config's `tell` say nothing
            // over it; after it, they say it again.
            key('KeyF');
            keyUp('KeyF');
            play(0.1);
            const other = text('hud-notice');
            expect(other).toBe('The emplacement is not damaged.');
            expect(other).not.toBe('Check your fire! That is the control tower.');
            const struck = run().struck;
            key('Space');
            play(0.5);
            keyUp('Space');
            play(0.5);
            expect(run().struck).toBeGreaterThan(struck);
            expect(text('hud-notice')).toBe(other);
            play(CONFIG.friendly.tell);
            key('Space');
            play(0.5);
            keyUp('Space');
            play(0.5);
            expect(text('hud-notice')).toBe('Check your fire! That is the control tower.');
            // A new run forgets it.
            start('easy');
            expect(main.getState().friendly).toMatchObject({ scorches: 0, fires: 0, missed: 0, marks: 0 });
        });

        test('A PHONE\'S RULES KNOW THE TWO HELICOPTERS A PHONE DRAWS, and none else', async () => {
            await boot({ touch: true });
            start('easy');
            expect(main.getState().friends.helis).toEqual(CONFIG.line.helis.spots.filter((spot) => spot.phone));
            expect(main.getState().breaking).toEqual([false, false]);
        });

        test('an air strike is counted down on the HUD, and lands', async () => {
            await boot();
            start();
            aimDown();
            key('KeyG');
            play(0.1);
            expect(run().used.air).toBe(1);
            expect(text('hud-notice')).toBe('Air support is inbound. Ten seconds.');
            expect(dom.el('strike-count').classList.contains('hidden')).toBe(false);
            expect(text('strike-count')).toBe('Air strike in 10');
            play(5);
            expect(text('strike-count')).toBe('Air strike in 5');
            // A second while one is on its way is refused, and says why.
            key('Digit3');
            main.frame(STEP);
            expect(text('hud-notice')).toBe('An air strike is already on its way.');
            play(5.2);
            expect(dom.el('strike-count').classList.contains('hidden')).toBe(true);
            // Nothing was under it, and the line says so.
            expect(text('hud-notice')).toBe('The air strike landed wide.');
        });

        test('the belt running out is said, and the gun goes on from its reserve', async () => {
            await boot();
            start();
            key('Space');
            play(CONFIG.gun.belt / CONFIG.gun.roundsPerSecond + 0.1);
            expect(run().belt).toBe(0);
            expect(text('hud-notice')).toBe('Belt empty. Firing from the reserve.');
            expect(text('belt-note')).toBe('Empty. Firing reserve');
            const fired = run().fired;
            play(4);
            expect(run().fired).toBeGreaterThan(fired);
            expect(run().fired).toBeLessThan(fired + 10);
        });

        test('A WEAPON ICON IS TAKEN BY A TAP, its shots are counted on the HUD, and the machine gun comes back', async () => {
            const { projectToFrame, toPixels } = await import('../www/titan/js/hud.js');
            const { fovFor } = await import('../www/titan/js/stage.js');
            await boot({ touch: true });
            start('easy');
            const first = CONFIG.pickups.easy[0];
            play(first.at + 0.1);
            const sim = main.__test__.sim();
            expect(sim.state.icons).toHaveLength(1);
            expect(text('hud-notice')).toBe('Rockets are up. Shoot the icon to take them.');
            // Where the icon is on the glass, with the gun where it is.
            const frame = { width: dom.windowStub.innerWidth, height: dom.windowStub.innerHeight };
            const aspect = frame.width / frame.height;
            const view = { eye: [0, CONFIG.seat.eyeHeight, 0], yaw: main.getState().yaw, pitch: main.getState().pitch, fov: fovFor(aspect, CONFIG.lens), aspect };
            const at = toPixels(projectToFrame(sim.state.icons[0].point, view), frame);
            const canvas = dom.el('game-canvas');
            // A tap somewhere else takes nothing.
            fire(canvas, 'pointerdown', { pointerId: 1, pointerType: 'touch', clientX: 20, clientY: frame.height - 20, timeStamp: 0 });
            fire(canvas, 'pointerup', { pointerId: 1, pointerType: 'touch', clientX: 20, clientY: frame.height - 20, timeStamp: 90 });
            main.frame(STEP);
            expect(run().weapon).toBe('mg');
            // A tap on it does.
            fire(canvas, 'pointerdown', { pointerId: 2, pointerType: 'touch', clientX: at.x, clientY: at.y, timeStamp: 200 });
            fire(canvas, 'pointerup', { pointerId: 2, pointerType: 'touch', clientX: at.x, clientY: at.y, timeStamp: 290 });
            main.frame(STEP);
            expect(run().weapon).toBe('rockets');
            expect(text('hud-notice')).toBe('Rockets in hand.');
            main.frame(STEP);
            expect([text('weapon-name'), text('belt-count'), text('belt-note')]).toEqual(['Rockets', String(CONFIG.weapons.rockets.shots), 'shots']);
            // Fired off, the machine gun is back with the belt it had.
            fire(dom.el('fire-btn'), 'pointerdown', { pointerId: 5, preventDefault() {} });
            play(CONFIG.weapons.rockets.shots / CONFIG.weapons.rockets.perSecond + 0.2);
            fire(dom.el('fire-btn'), 'pointerup', { pointerId: 5 });
            expect(text('hud-notice')).toBe('Back to the machine gun.');
            expect(run().weapon).toBe('mg');
            main.frame(STEP);
            expect(text('weapon-name')).toBe('Machine gun');
        });
    });

    describe('restarting, and choosing again', () => {
        test('A RESTART PUTS EVERY COUNTER BACK', async () => {
            await boot();
            start('medium');
            key('Space');
            play(30);
            key('KeyR');
            play(1);
            keyUp('Space');
            // The gun is left pointing somewhere, too.
            key('ArrowRight');
            key('ArrowUp');
            play(0.6);
            keyUp('ArrowRight');
            keyUp('ArrowUp');
            expect(main.getState().yaw).toBeGreaterThan(0.2);
            expect(main.getState().pitch).toBeGreaterThan(0.2);
            const dirty = run();
            expect(dirty.fired).toBeGreaterThan(200);
            expect(dirty.used.ammo).toBe(1);
            expect(dirty.titans).toBe(1);
            dom.el('pause-btn').click();
            dom.el('restart-btn').click();
            expect(main.getState()).toMatchObject({ phase: 'playing', card: null, difficulty: 'medium', result: null });
            expect(run()).toEqual({
                time: 0, step: 0, health: 100, felled: 0, total: CONFIG.waves.medium.length, released: 0, belt: CONFIG.gun.belt,
                weapon: 'mg', fired: 0, titans: 0, rocks: 0, shotDown: 0, landed: 0, used: { ammo: 0, repair: 0, air: 0 },
                struck: 0, wear: { wheel: 0, tower: 0, warship: 0, ...Object.fromEntries(CONFIG.armor.tanks.map((_, i) => [`tank-${i}`, 0])) }
            });
            expect(main.getState().yaw).toBe(0);
            expect(main.getState().pitch).toBe(0);
            // The trigger held before the restart is not held after it.
            play(1);
            expect(run().fired).toBe(0);
            main.frame(STEP);
            expect(text('radio-count')).toBe('3 of 3');
            expect(text('titans-left')).toBe(String(CONFIG.waves.medium.length));
        });

        test('Change difficulty leaves the run for the briefing, and the next run is the one chosen', async () => {
            await boot();
            start('easy');
            play(5);
            dom.el('pause-btn').click();
            dom.el('pause-level-btn').click();
            expect(main.getState()).toMatchObject({ phase: 'briefing', card: 'briefing', run: null });
            expect(cardsUp()).toEqual(['briefing']);
            expect(dom.el('level-easy').checked).toBe(true);
            // Nothing runs behind the briefing.
            play(3);
            expect(run()).toBeNull();
            start('hard');
            expect(run()).toMatchObject({ total: CONFIG.waves.hard.length, time: 0 });
            expect(main.getState().difficulty).toBe('hard');
        });
    });

    describe('how a run ends', () => {
        /** Step the page until its run is decided. Five rule steps a frame. */
        const untilDecided = (limit = 600) => {
            for (let i = 0; i < limit * 12 && main.getState().phase === 'playing'; i++) main.frame(5 * STEP);
        };

        test('LOST: nobody fires, the line falls, and after its shot the card says so, with the numbers', async () => {
            await boot();
            start('easy');
            untilDecided();
            expect(main.getState().phase).toBe('lost');
            // Not at once: the card waits for the shot (TASKS T9c).
            expect(cardsUp()).toEqual([]);
            expect(main.getState().result).toMatchObject({ result: 'lost', felled: 0, total: 5, difficulty: 'easy', isBest: false });
            play(LOST_CARD(main.getState().ending) - 0.5);
            expect(cardsUp()).toEqual([]);
            play(0.5);
            expect(cardsUp()).toEqual(['end']);
            expect(main.getState().card).toBe('end');
            expect(dom.documentStub.activeElement).toBe(dom.el('again-btn'));
            for (const id of ['game-hud', 'fire-btn', 'pause-btn', 'call-buttons']) expect([id, shown(id)]).toEqual([id, false]);
            expect(text('end-title')).toBe('The line fell');
            expect(text('end-summary')).toBe('It fell at titan 1 of 5. No transport got away. You are welcome to try again.');
            expect(text('end-felled')).toBe('0 of 5');
            expect(text('end-accuracy')).toBe('0%');
            expect(text('end-calls')).toBe('None');
            expect(text('end-best-label')).toBe('Best time on Easy');
            expect(text('end-best')).toBe('None yet');
            expect(text('end-time')).toMatch(/^\d:\d\d$/);
            // A lost run sets no best time.
            expect(globalThis.localStorage.getItem(KEYS.best)).toBeNull();
            // And nothing pauses a run that is over.
            key('Escape');
            expect(main.getState().phase).toBe('lost');
        });

        test('Play again is a new run on the same difficulty, with everything put back', async () => {
            await boot();
            start('easy');
            untilDecided();
            play(CONFIG.wait.end + 0.2);
            dom.el('again-btn').click();
            expect(main.getState()).toMatchObject({ phase: 'playing', card: null, difficulty: 'easy', result: null });
            expect(run()).toMatchObject({ time: 0, health: 100, felled: 0, fired: 0, titans: 0 });
            // And the end card's Change difficulty goes to the briefing.
            untilDecided();
            play(CONFIG.wait.end + 0.2);
            dom.el('end-level-btn').click();
            expect(cardsUp()).toEqual(['briefing']);
            expect(run()).toBeNull();
        });

        /** Win an Easy run: every titan is one round from falling, and the gun is on its chest. */
        // A won run's card comes up at the end of its shot (TASKS T9b).
        const WON_CARD = CONFIG.finale.won.card + 0.2;

        function winEasy() {
            start('easy');
            key('Space');
            const sim = main.__test__.sim();
            for (let i = 0; i < 60 * HZ && main.getState().phase === 'playing'; i++) {
                const target = sim.state.titans.find((titan) => !titan.fall);
                if (target) {
                    target.hp = 1;
                    const at = aimAtBox(sim, target, 'chest', CONFIG);
                    main.__test__.aim().set(at.yaw, at.pitch);
                }
                main.frame(STEP);
            }
            keyUp('Space');
        }

        test('WON: every titan felled, the card says so, and the time is kept as the best', async () => {
            await boot();
            winEasy();
            expect(main.getState().phase).toBe('won');
            const result = main.getState().result;
            expect(result).toMatchObject({ result: 'won', felled: 5, total: 5, isBest: true });
            expect(result.best).toBe(result.time);
            // The last titan is still coming down behind where the card will be.
            expect(cardsUp()).toEqual([]);
            expect(run().titans).toBeGreaterThanOrEqual(1);
            // Not at the old moment: the win has its shot.
            play(CONFIG.wait.end + 0.2);
            expect(cardsUp()).toEqual([]);
            play(WON_CARD - CONFIG.wait.end - 0.2);
            expect(cardsUp()).toEqual(['end']);
            expect(text('end-title')).toBe('The line held');
            // The title has said the line held. The line under it does not say it again.
            expect(text('end-summary')).toBe('All 5 titans are down. Every transport got away. That is your best time on Easy.');
            expect(text('end-felled')).toBe('5 of 5');
            expect(text('end-accuracy')).toMatch(/^\d+%$/);
            // (The trigger was held between titans too, so most rounds met the sky.)
            expect(Number(text('end-accuracy').slice(0, -1))).toBeGreaterThan(0);
            // Every round was on the chest, which takes more damage and is
            // not called a weak point: those are the head, the neck, a knee.
            expect(text('end-weak')).toBe('0%');
            expect(text('end-best')).toBe(text('end-time'));
            expect(JSON.parse(globalThis.localStorage.getItem(KEYS.best))).toEqual({ easy: result.time, medium: null, hard: null, chaos: null });
            // Behind the card the run is over: its clock does not run on.
            const time = run().time;
            play(2);
            expect(run().time).toBe(time);
        });

        test('a slower win does not replace the best, a faster one does, and the briefing shows it', async () => {
            await boot({ stored: { [KEYS.best]: JSON.stringify({ easy: 5, medium: 412.5, hard: null }) } });
            expect(text('best-easy')).toBe('Your best: 0:05');
            expect(text('best-medium')).toBe('Your best: 6:52');
            expect(text('best-hard')).toBe('');
            winEasy();
            expect(main.getState().result).toMatchObject({ isBest: false, best: 5 });
            play(WON_CARD);
            expect(text('end-summary')).toBe('All 5 titans are down. Every transport got away. Thank you for holding it.');
            expect(text('end-best')).toBe('0:05');
            expect(JSON.parse(globalThis.localStorage.getItem(KEYS.best)).easy).toBe(5);
            dom.uninstall();

            await boot({ stored: { [KEYS.best]: JSON.stringify({ easy: 5000, medium: null, hard: null }) } });
            winEasy();
            expect(main.getState().result.isBest).toBe(true);
            expect(JSON.parse(globalThis.localStorage.getItem(KEYS.best)).easy).toBeLessThan(120);
            play(WON_CARD);
            dom.el('end-level-btn').click();
            expect(text('best-easy')).toMatch(/^Your best: 0:\d\d$/);
        });

        test('Forget my best times clears them, and only them', async () => {
            await boot({ stored: { [KEYS.best]: JSON.stringify({ easy: 5000, medium: 300, hard: null }), [KEYS.difficulty]: 'easy' } });
            winEasy();
            play(WON_CARD);
            dom.el('forget-best-btn').click();
            expect(globalThis.localStorage.getItem(KEYS.best)).toBeNull();
            expect(text('end-best')).toBe('None yet');
            expect([text('end-note'), text('end-said')]).toEqual(Array(2).fill('Your best times are forgotten.'));
            expect(globalThis.localStorage.getItem(KEYS.difficulty)).toBe('easy');
            dom.el('end-level-btn').click();
            expect(text('best-medium')).toBe('');
        });
    });
});
