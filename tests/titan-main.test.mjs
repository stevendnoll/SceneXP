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
 */
import { jest } from '@jest/globals';
import { installThree } from './helpers/three-stub.mjs';
import { installDom, flushAsync, fire } from './helpers/dom-stub.mjs';
import { aimAtBox, anglesTo } from './helpers/titan-bot.mjs';
import { installFakeAudio } from './helpers/fake-audio.mjs';

const { ON_FIELD, distancesOf } = await import('../www/titan/js/board.js');

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
// A lost run's card comes up when its shot ends (TASKS T9c): with a convoy
// for the transports that got away, or sooner with none.
// A loss's card comes once the charging titan's foot has come down on the
// gun (charge.js), which depends on how far it had to come and how tall it
// is; with none left standing, at the old moment. A little after either.
const LOST_CARD = (shot) => (shot.plan ? shot.plan.card : CONFIG.finale.lost.calm.card) + 0.2;
const { giveWeapon } = await import('../www/titan/js/gun.js');
const { jointsOf } = await import('../www/titan/js/rig.js');

const KEYS = CONFIG.storage;
const HZ = CONFIG.sim.hz;
const STEP = 1 / HZ;
const CARDS = ['briefing', 'pause', 'settings', 'end'];

describe('a visitor at the page', () => {
    let dom;
    let main;

    beforeEach(() => {
        jest.useFakeTimers({ doNotFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'queueMicrotask', 'nextTick', 'setImmediate'] });
    });
    afterEach(() => {
        jest.clearAllTimers();
        jest.useRealTimers();
        if (dom) dom.uninstall();
        dom = null;
    });

    /** Boot the page. `stored` is what this browser already keeps. The
     *  opening (TASKS T9a) is skipped as a visitor would skip it, unless the
     *  test is about it (`watch`). */
    async function boot({ touch = false, stored = {}, lock = false, reduced = false, location = {}, watch = false } = {}) {
        installThree();
        dom = installDom();
        Object.assign(dom.windowStub.location, { hostname: 'www.scenexp.com', search: '', ...location });
        // A browser with Web Audio, recorded (tests/helpers/fake-audio.mjs).
        dom.audio = installFakeAudio(dom.windowStub);
        dom.windowStub.matchMedia = (media) => ({ media, matches: (touch && /coarse/.test(media)) || (reduced && /reduced-motion/.test(media)) });
        for (const [key, value] of Object.entries(stored)) globalThis.localStorage.setItem(key, value);
        // A browser that can hand over the mouse, when a test wants one.
        if (lock) dom.el('game-canvas').requestPointerLock = () => { dom.asked = (dom.asked || 0) + 1; };
        jest.resetModules();
        main = await import('../www/titan/js/main.js');
        await flushAsync(40);
        if (!watch && main.getState().phase === 'intro') dom.el('skip-intro-btn').click();
        return main;
    }

    const body = () => dom.documentStub.body;
    const key = (code, target = body()) => fire(dom.documentStub, 'keydown', { code, target, preventDefault() {} });
    const keyUp = (code) => fire(dom.documentStub, 'keyup', { code });
    const cardsUp = () => CARDS.filter((card) => !dom.el(`${card}-card`).classList.contains('hidden'));
    const shown = (id) => dom.el(id).classList.contains('visible');
    const text = (id) => dom.el(id).textContent;
    const run = () => main.getState().run;
    /** `seconds` of play, a rule step a frame. */
    const play = (seconds) => { for (let i = 0; i < Math.round(seconds * HZ); i++) main.frame(STEP); };
    const start = (level) => {
        if (level) for (const l of ['easy', 'medium', 'hard', 'chaos']) dom.el(`level-${l}`).checked = l === level;
        dom.el('start-btn').click();
    };
    const setLock = (on) => {
        dom.documentStub.pointerLockElement = on ? dom.el('game-canvas') : null;
        fire(dom.documentStub, 'pointerlockchange');
    };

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

    describe('THE RADIO CAN BE SEEN (TASKS T3)', () => {
        const aimDown = () => {
            key('ArrowDown');
            play(0.6);
            keyUp('ArrowDown');
        };
        const strike = () => main.getState().strike;
        const chipOff = (call) => dom.el(`call-${call}`).classList.contains('unavailable');
        const fills = () => dom.el('radio-pips').children.map((pip) => pip.children[0].style.height);
        const sim = () => main.__test__.sim();

        test('THE RELOAD IS AT THE GUN: it tips for the two seconds the belt takes, and is level again as the belt is ready', async () => {
            await boot();
            start();
            main.frame(STEP);
            expect(main.getState().gunPose).toEqual({ dip: 0, roll: 0, can: 0, weapon: 'mg' });
            key('Space');
            play(2);
            keyUp('Space');
            key('KeyR');
            // A quarter of the way in the gun is down and the can is on its
            // way out, which is the START of the motion and not its end.
            play(CONFIG.gun.reload / 4);
            const early = main.getState().gunPose;
            expect(early.dip).toBeCloseTo(CONFIG.gunView.reload.dip, 2);
            expect(early.can).toBeGreaterThan(CONFIG.gunView.reload.drop * 0.3);
            expect(early.can).toBeLessThan(CONFIG.gunView.reload.drop * 0.7);
            play(CONFIG.gun.reload / 4);
            const mid = main.getState().gunPose;
            expect(mid.dip).toBeCloseTo(CONFIG.gunView.reload.dip, 6);
            expect(mid.can).toBeGreaterThan(CONFIG.gunView.reload.drop * 0.9);
            expect(text('belt-note')).toBe('Reloading');
            play(CONFIG.gun.reload / 2 + 0.05);
            expect(run().belt).toBe(CONFIG.gun.belt);
            expect(main.getState().gunPose).toEqual({ dip: 0, roll: 0, can: 0, weapon: 'mg' });
        });

        test('a restart in the middle of a reload puts the gun level', async () => {
            await boot();
            start();
            key('Space');
            play(2);
            keyUp('Space');
            key('KeyR');
            play(1);
            expect(main.getState().gunPose.dip).toBeGreaterThan(0.1);
            dom.el('pause-btn').click();
            dom.el('restart-btn').click();
            expect(main.getState().gunPose).toEqual({ dip: 0, roll: 0, can: 0, weapon: 'mg' });
            main.frame(STEP);
            expect(main.getState().gunPose).toEqual({ dip: 0, roll: 0, can: 0, weapon: 'mg' });
        });

        test('EACH CALL\'S CHIP SHOWS WHETHER IT WOULD DO ANYTHING, as the run changes under it', async () => {
            await boot();
            start();
            main.frame(STEP);
            // A full belt, a whole emplacement, and the gun on the sky.
            expect(['ammo', 'repair', 'air'].map(chipOff)).toEqual([true, true, true]);
            expect(dom.el('call-ammo').getAttribute('aria-disabled')).toBe('true');
            key('Space');
            play(1);
            keyUp('Space');
            expect(chipOff('ammo')).toBe(false);
            expect(dom.el('call-ammo').getAttribute('aria-disabled')).toBe('false');
            aimDown();
            expect(chipOff('air')).toBe(false);
            // Marked: another strike cannot be, until this one has landed.
            key('KeyG');
            play(0.1);
            expect(chipOff('air')).toBe(true);
            play(CONFIG.radio.air.delay + 0.1);
            expect(chipOff('air')).toBe(false);
            // Damaged: the repair opens, and closes while one is under way.
            sim().state.health = 50;
            main.frame(STEP);
            expect(chipOff('repair')).toBe(false);
            key('KeyF');
            play(0.1);
            expect(chipOff('repair')).toBe(true);
        });

        test('a chip that shows as unavailable still answers when pressed, with the reason', async () => {
            await boot({ touch: true });
            start();
            main.frame(STEP);
            expect(chipOff('repair')).toBe(true);
            dom.el('call-repair').click();
            main.frame(STEP);
            expect(text('hud-notice')).toBe('The emplacement is not damaged.');
            expect(run().used.repair).toBe(0);
        });

        test('THE PIPS REFILL ON THEIR OWN TIMERS: a spent one climbs through its wait and is solid again when its call is back', async () => {
            await boot();
            start('easy');
            key('Space');
            play(1);
            keyUp('Space');
            expect(fills()).toEqual(['100%', '100%', '100%']);
            key('KeyR');
            play(0.1);
            expect(fills().slice(0, 2)).toEqual(['100%', '100%']);
            expect(fills()[2]).toBe('0%');
            const wait = CONFIG.difficulty.easy.callSeconds;
            play(wait / 2);
            expect(Number.parseInt(fills()[2], 10)).toBeGreaterThanOrEqual(49);
            expect(Number.parseInt(fills()[2], 10)).toBeLessThanOrEqual(51);
            expect(dom.el('radio-pips').children[2].classList.contains('spent')).toBe(true);
            play(wait / 2 + 0.1);
            expect(fills()[2]).toBe('100%');
            expect(dom.el('radio-pips').children[2].classList.contains('spent')).toBe(false);
            expect(text('radio-count')).toBe('3 of 3');
        });

        test('A REPAIR IS SHOWN IN THE BAR AND ON THE PARAPET for the five seconds it takes, and not after', async () => {
            await boot();
            start();
            play(0.5);
            sim().state.health = 40;
            main.frame(STEP);
            expect(text('health-note')).toBe('');
            expect(main.getState().bursts).toBe(0);
            key('KeyF');
            play(0.1);
            expect(run().used.repair).toBe(1);
            expect(text('health-note')).toBe('Repairing');
            expect(dom.el('health-promise').style.width).toBe('75%');
            expect(dom.el('game-hud').classList.contains('repairing')).toBe(true);
            // Sparks along the parapet, a few at a time.
            expect(main.getState().bursts).toBeGreaterThan(0);
            play(1);
            expect(main.getState().bursts).toBeGreaterThan(0);
            expect(main.getState().bursts).toBeLessThanOrEqual(3);
            play(CONFIG.radio.repair.seconds);
            expect(run().health).toBeCloseTo(75, 6);
            expect(text('health-note')).toBe('');
            expect(dom.el('health-promise').style.width).toBe('0%');
            expect(dom.el('game-hud').classList.contains('repairing')).toBe(false);
            expect(main.getState().bursts).toBe(0);
        });

        test('a repair in a new run sparks at once, though the run before was restarted in the middle of one', async () => {
            await boot();
            start();
            play(8);
            sim().state.health = 40;
            key('KeyF');
            play(1);
            expect(text('health-note')).toBe('Repairing');
            dom.el('pause-btn').click();
            dom.el('restart-btn').click();
            main.frame(STEP);
            expect(text('health-note')).toBe('');
            expect(main.getState().bursts).toBe(0);
            // Early in the new run, well before the clock the old repair began on.
            play(0.5);
            sim().state.health = 40;
            key('KeyF');
            play(0.1);
            expect(text('health-note')).toBe('Repairing');
            expect(main.getState().bursts).toBeGreaterThan(0);
        });

        test('AN AIR STRIKE PLAYS ITS WHOLE SEQUENCE: the marker, the smoke, the aircraft, the blasts, and then nothing', async () => {
            await boot();
            start();
            aimDown();
            expect(strike()).toEqual({ marked: false, aircraft: 0, runs: 0, cues: 0, bursts: 0 });
            key('KeyG');
            play(0.1);
            expect(strike()).toMatchObject({ marked: true, aircraft: 0, runs: 1 });
            expect(strike().bursts).toBeGreaterThan(0);
            const all = strike().cues;
            // Smoke climbs off the marker while the ten seconds run.
            play(4);
            expect(strike().marked).toBe(true);
            expect(strike().cues).toBeLessThan(all);
            expect(strike().bursts).toBeGreaterThan(8);
            // The aircraft are in the air for the last of it.
            play(CONFIG.radio.air.delay - 4.1 - 1);
            expect(strike().aircraft).toBe(2);
            // Nothing on the field glows of itself before it lands: embers
            // come only from rockets and the strike's own blasts.
            expect(main.getState().motes.hot).toBe(0);
            // It lands: the marker goes, and the blasts are still walking,
            // each throwing wreckage, dust and embers (Steve's QA, 2026-11-25).
            play(1.1);
            expect(main.getState().motes.hot).toBeGreaterThan(0);
            expect(strike().marked).toBe(false);
            expect(strike().cues).toBeGreaterThan(0);
            expect(dom.el('strike-count').classList.contains('hidden')).toBe(true);
            play(1.5);
            expect(strike().cues).toBe(0);
            // And at last the sky and the plain are clear.
            play(10);
            expect(strike()).toEqual({ marked: false, aircraft: 0, runs: 0, cues: 0, bursts: 0 });
        });

        test('A PAUSE HOLDS THE STRIKE WHERE IT IS: the countdown, the smoke, and the aircraft in the air', async () => {
            await boot();
            start();
            aimDown();
            key('KeyG');
            play(CONFIG.radio.air.delay - 1.5);
            expect(strike().aircraft).toBe(2);
            const before = { strike: strike(), time: main.getState().viewTime, count: text('strike-count'), step: run().step };
            dom.el('pause-btn').click();
            expect(main.getState().phase).toBe('paused');
            play(30);
            expect(strike()).toEqual(before.strike);
            expect(main.getState().viewTime).toBe(before.time);
            expect(run().step).toBe(before.step);
            expect(text('strike-count')).toBe(before.count);
            // And it goes on from exactly there.
            dom.el('resume-btn').click();
            play(0.5);
            expect(main.getState().viewTime).toBeCloseTo(before.time + 0.5, 6);
            expect(strike().aircraft).toBe(2);
            play(1.2);
            expect(strike().marked).toBe(false);
        });

        test('A RESTART CLEARS A STRIKE ON ITS WAY, and so does leaving for the briefing', async () => {
            await boot();
            start();
            aimDown();
            key('KeyG');
            play(3);
            expect(strike().marked).toBe(true);
            dom.el('pause-btn').click();
            dom.el('restart-btn').click();
            expect(strike()).toEqual({ marked: false, aircraft: 0, runs: 0, cues: 0, bursts: 0 });
            expect(main.getState().viewTime).toBe(0);
            main.frame(STEP);
            expect(dom.el('strike-count').classList.contains('hidden')).toBe(true);
            // Nothing of the old strike arrives in the new run.
            play(CONFIG.radio.air.delay);
            expect(strike()).toEqual({ marked: false, aircraft: 0, runs: 0, cues: 0, bursts: 0 });
            expect(run().used.air).toBe(0);

            aimDown();
            key('KeyG');
            play(1);
            expect(strike().marked).toBe(true);
            dom.el('pause-btn').click();
            dom.el('pause-level-btn').click();
            expect(strike()).toEqual({ marked: false, aircraft: 0, runs: 0, cues: 0, bursts: 0 });
        });

        test('A STRIKE ON ITS WAY WHEN THE LINE FALLS STILL ARRIVES: its clock runs on once the rules have stopped', async () => {
            await boot();
            start();
            aimDown();
            key('KeyG');
            play(CONFIG.radio.air.delay - 2);
            const at = main.getState().viewTime;
            const left = strike().cues;
            // The line falls with two seconds to go.
            sim().state.health = 0;
            main.frame(STEP);
            expect(main.getState().phase).toBe('lost');
            const stopped = run().step;
            play(2.3);
            // The rules have stopped counting, and the strike has not.
            expect(run().step).toBe(stopped);
            expect(main.getState().viewTime).toBeCloseTo(at + 2.3 + STEP, 3);
            expect(strike().marked).toBe(false);
            expect(strike().cues).toBeLessThan(left - 3);
            // It hurt nothing: the rules never landed it.
            expect(run().used.air).toBe(1);
            expect(cardsUp()).toEqual([]);
            play(LOST_CARD(main.getState().ending) - 2.3);
            expect(cardsUp()).toEqual(['end']);
        });

        test('the page opens with the strike put away, though it was shown for the frame the shaders are compiled on', async () => {
            await boot();
            expect(strike()).toEqual({ marked: false, aircraft: 0, runs: 0, cues: 0, bursts: 0 });
        });
    });

    describe('THE WEAPONS CAN BE SEEN (TASKS T4)', () => {
        const weapons = () => main.getState().weapons;
        const sim = () => main.__test__.sim();
        const marks = () => dom.el('icon-marks').children;
        const up = (node) => !node.classList.contains('hidden');
        const NONE = { icons: 0, ticks: 0, turn: 0, rockets: 0, bursts: 0, lit: 0 };
        const FIRST = CONFIG.pickups.easy[0];
        /** Play to just after the first icon of an Easy run appears, with nobody firing. */
        const untilIcon = () => {
            start('easy');
            play(FIRST.at + 0.1);
            expect(sim().state.icons).toHaveLength(1);
        };
        /** Put the gun on something, and hold it there. */
        const aimAt = (point) => {
            const at = anglesTo(point, CONFIG);
            main.__test__.aim().set(at.yaw, at.pitch);
        };
        /** A weapon in hand, as if its icon had just been taken. */
        const hand = (weapon) => {
            giveWeapon(sim().state.gun, weapon, CONFIG, []);
            // Up on the gun, and past the wait before it may fire.
            play(Math.max(CONFIG.weaponView.gun.swap.seconds, CONFIG.pickups.ready) + 0.05);
        };

        test('AN ICON APPEARS AT ITS MOMENT, is drawn, is named beside itself, and is said', async () => {
            await boot();
            start('easy');
            play(FIRST.at - 0.5);
            expect(weapons()).toEqual(NONE);
            expect(marks().map(up)).toEqual([false, false]);
            play(0.6);
            expect(weapons().icons).toBe(1);
            // Its ring is whole, and half gone five seconds on. Its emblem has turned.
            expect(weapons().ticks).toBe(CONFIG.weaponView.icon.ring.ticks);
            expect(weapons().turn).toBeGreaterThan(0);
            // The gun is level and the icon is up and to the right of it: in the frame.
            expect(marks().map(up)).toEqual([true, false]);
            expect(marks()[0].children[0].className).toBe('icon-glyph rockets');
            expect(marks()[0].children[1].textContent).toBe('Rockets');
            expect(text('hud-notice')).toBe('Rockets are up. Shoot the icon to take them.');
            play(CONFIG.pickups.live / 2);
            expect(weapons().ticks).toBe(CONFIG.weaponView.icon.ring.ticks / 2);
        });

        test('a pause holds an icon as it is: its ring does not run down and its emblem does not turn', async () => {
            await boot();
            untilIcon();
            play(2);
            const before = weapons();
            expect(before.ticks).toBeLessThan(CONFIG.weaponView.icon.ring.ticks);
            dom.el('pause-btn').click();
            play(15);
            expect(weapons()).toEqual(before);
            dom.el('resume-btn').click();
            play(1);
            expect(weapons().turn).toBeGreaterThan(before.turn);
            expect(weapons().ticks).toBeLessThan(before.ticks);
        });

        test('turned away from it, the visitor is pointed at it, with the seconds it has left', async () => {
            await boot();
            untilIcon();
            // The icon is thirteen degrees to the right. The gun goes hard left.
            main.__test__.aim().set(-CONFIG.seat.yawLimit, 0);
            play(1);
            expect(marks().map(up)).toEqual([false, true]);
            expect(marks()[1].classList.contains('right')).toBe(true);
            expect(marks()[1].children[1].className).toBe('icon-glyph rockets');
            expect(marks()[1].children[2].textContent).toBe(`Rockets ${Math.ceil(CONFIG.pickups.live - 1.1)} s`);
        });

        test('left alone it leaves after its ten seconds, and takes its name with it', async () => {
            await boot();
            untilIcon();
            play(CONFIG.pickups.live);
            expect(weapons().icons).toBe(0);
            expect(marks().map(up)).toEqual([false, false]);
            expect(run().weapon).toBe('mg');
        });

        test('SHOT, IT IS TAKEN: the weapon is on the HUD at once, and on the gun after the dip of the change', async () => {
            await boot();
            untilIcon();
            aimAt(sim().state.icons[0].point);
            key('Space');
            play(0.2);
            keyUp('Space');
            expect(run().weapon).toBe('rockets');
            expect(weapons().icons).toBe(0);
            expect(text('weapon-name')).toBe('Rockets');
            expect(text('hud-notice')).toBe('Rockets in hand.');
            // The gun is still coming down: the machine gun is on it yet.
            expect(main.getState().gunPose.dip).toBeGreaterThan(0);
            play(CONFIG.weaponView.gun.swap.seconds);
            expect(main.getState().gunPose).toEqual({ dip: 0, roll: 0, can: 0, weapon: 'rockets' });
        });

        test('ROCKETS: each is drawn once it is clear of the gun, lays its smoke as it flies, and bursts where it lands', async () => {
            await boot();
            start('easy');
            play(1);
            hand('rockets');
            // Into the plain, three hundred meters out: two seconds of flight.
            aimAt([0, 0, -300]);
            key('Space');
            main.frame(STEP);
            keyUp('Space');
            expect(run().fired).toBe(1);
            // Not drawn yet: it is still in the visitor's face.
            expect(weapons()).toMatchObject({ rockets: 0, bursts: 0 });
            play(0.5);
            expect(weapons().rockets).toBe(1);
            const early = weapons().bursts;
            expect(early).toBeGreaterThan(0);
            play(0.5);
            expect(weapons().bursts).toBeGreaterThan(early);
            // It lands: the rocket is gone, and its blast and smoke are there.
            play(1.3);
            expect(weapons().rockets).toBe(0);
            expect(weapons().bursts).toBeGreaterThan(0);
            // And in the end the air is clear.
            play(4);
            expect(weapons()).toEqual(NONE);
            // No tracer was fired for it: a rocket is a thing in the air.
            expect(main.getState().rounds).toBe(0);
        });

        test('A ROCKET ON A TITAN (Steve\'s QA, 2026-11-25: "flashier damage"; 2026-11-27: no wound left on it): its view told of the blast to knock its armor off, stone and embers thrown off it, fire on it, and a knock at the seat', async () => {
            await boot();
            start('easy');
            // The first walker, well out on the plain.
            play(40);
            const titan = sim().state.titans[0];
            expect(titan.state).toBe('walking');
            hand('rockets');
            const before = { motes: { ...main.getState().motes }, blasts: main.getState().blasts, glow: weapons().bursts };
            expect(before.blasts).toBe(0);
            expect(main.getState().wounds).toBeUndefined();
            main.__test__.aim().set(aimAtBox(sim(), titan, 'chest', CONFIG).yaw, aimAtBox(sim(), titan, 'chest', CONFIG).pitch);
            key('Space');
            main.frame(STEP);
            keyUp('Space');
            // A walker some three hundred meters out: a couple of seconds.
            let shaken = 0;
            for (let i = 0; i < 4 * HZ && main.getState().blasts === 0; i++) {
                main.frame(STEP);
                shaken = Math.max(shaken, main.getState().shake);
            }
            const after = main.getState();
            // Told once (the plate itself is chosen from where the drawn
            // plates are, which the stand-in three has not got: titan-drawn
            // holds that on real three).
            expect(after.blasts).toBe(1);
            expect(titan.hp).toBeLessThan(titan.maxHp);
            // Stone and embers in the air, and the blast and what burns on.
            expect(after.motes.solid - before.motes.solid).toBeGreaterThan(0);
            expect(after.motes.hot - before.motes.hot).toBeGreaterThan(0);
            expect(after.motes.emitted - before.motes.emitted).toBeGreaterThanOrEqual(
                Math.round(CONFIG.motes.chunks.pieces + CONFIG.motes.chunks.embers + CONFIG.motes.chunks.dust) * 0.4
            );
            // The rules rock it.
            expect(titan.reel).not.toBeNull();
            // Its blast's fire is gone in a second, and the fire on the face
            // it struck still burns.
            play(CONFIG.weaponView.glow.rocketBlast.life + 0.1);
            expect(weapons().lit).toBeGreaterThan(0);
            play(CONFIG.weaponView.glow.rocketFire.life);
            expect(weapons().lit).toBe(0);
            // A rocket into the plain tells no titan of it, and nothing burns
            // on after its blast.
            const plain = main.getState();
            aimAt([-150, 0, -250]);
            key('Space');
            main.frame(STEP);
            keyUp('Space');
            let landed = false;
            for (let i = 0; i < 4 * HZ && !landed; i++) {
                main.frame(STEP);
                landed = weapons().lit > 0;
            }
            expect(landed).toBe(true);
            play(CONFIG.weaponView.glow.rocketBlast.life + 0.1);
            expect(weapons().lit).toBe(0);
            expect(main.getState().blasts).toBe(plain.blasts);
        });

        test('MORE ROCKETS: an icon taken with rockets in hand adds a load, says how many, and the gun does not dip', async () => {
            await boot();
            untilIcon();
            hand('rockets');
            aimAt([0, 0, -300]);
            key('Space');
            main.frame(STEP);
            keyUp('Space');
            const left = sim().state.gun.shots;
            expect(left).toBe(CONFIG.weapons.rockets.shots - 1);
            play(0.1);
            const icon = sim().state.icons[0];
            aimAt(icon.point);
            key('Space');
            for (let i = 0; i < HZ && sim().state.icons.length; i++) main.frame(STEP);
            keyUp('Space');
            expect(sim().state.icons).toHaveLength(0);
            const shots = sim().state.gun.shots;
            // The one that took it was fired from the load in hand.
            expect(shots).toBe(left - 1 + CONFIG.weapons.rockets.shots);
            expect(text('hud-notice')).toBe(`${CONFIG.weapons.rockets.shots} more rockets. ${shots} in hand.`);
            expect(text('belt-count')).toBe(String(shots));
            expect(main.getState().gunPose).toMatchObject({ weapon: 'rockets', dip: 0 });
        });

        test('A PAUSE HOLDS EVERYTHING IN THE AIR: the rocket, its smoke, and the gun half way through its dip', async () => {
            await boot();
            start('easy');
            play(1);
            hand('rockets');
            // The last rocket of the load: fired, the machine gun comes back,
            // and the gun dips for it while the rocket is in the air.
            sim().state.gun.shots = 1;
            aimAt([0, 0, -400]);
            key('Space');
            main.frame(STEP);
            keyUp('Space');
            play(0.4);
            const before = { weapons: weapons(), pose: main.getState().gunPose };
            expect(before.weapons).toMatchObject({ rockets: 1 });
            expect(before.weapons.bursts).toBeGreaterThan(0);
            expect(before.pose.dip).toBeGreaterThan(0);
            dom.el('pause-btn').click();
            play(20);
            expect(weapons()).toEqual(before.weapons);
            expect(main.getState().gunPose).toEqual(before.pose);
        });

        test('A RESTART CLEARS THEM ALL, and puts the machine gun back on the gun', async () => {
            await boot();
            untilIcon();
            hand('rockets');
            aimAt([0, 0, -400]);
            key('Space');
            play(1.2);
            keyUp('Space');
            expect(weapons().rockets).toBeGreaterThan(0);
            expect(weapons().icons).toBe(1);
            dom.el('pause-btn').click();
            dom.el('restart-btn').click();
            expect(weapons()).toEqual(NONE);
            expect(main.getState().gunPose).toEqual({ dip: 0, roll: 0, can: 0, weapon: 'mg' });
            main.frame(STEP);
            expect(marks().map(up)).toEqual([false, false]);
            expect(text('weapon-name')).toBe('Machine gun');
            // And leaving for the briefing does the same, with a rocket in the air.
            hand('rockets');
            aimAt([0, 0, -400]);
            key('Space');
            play(1);
            keyUp('Space');
            expect(weapons().rockets).toBeGreaterThan(0);
            expect(weapons().bursts).toBeGreaterThan(0);
            dom.el('pause-btn').click();
            dom.el('pause-level-btn').click();
            expect(weapons()).toEqual(NONE);
            expect(main.getState().gunPose.weapon).toBe('mg');
        });

        test('spent, the machine gun comes back: on the HUD at once, and on the gun after the dip', async () => {
            await boot();
            start('easy');
            play(1);
            hand('rockets');
            aimAt([0, 0, -300]);
            key('Space');
            play(CONFIG.weapons.rockets.shots / CONFIG.weapons.rockets.perSecond + 0.2);
            expect(run().weapon).toBe('mg');
            keyUp('Space');
            play(CONFIG.weaponView.gun.swap.seconds + 0.1);
            expect(main.getState().gunPose).toMatchObject({ weapon: 'mg', dip: 0 });
        });
    });

    describe('THE JETS AND TRUCKS GO UP (Steve\'s QA, 2026-11-25)', () => {
        const sim = () => main.__test__.sim();

        test('shot, a truck catches fire and the page says so once, then goes up: its fireball and pall, the line said, and a wreck that burns on', async () => {
            await boot();
            start('easy');
            play(1);
            const truck = sim().state.hazards.list.find((h) => h.kind === 'truck');
            const middle = [truck.x, 2, truck.z];
            const at = anglesTo(middle, CONFIG);
            main.__test__.aim().set(at.yaw, at.pitch);
            key('Space');
            // A couple of rounds, and the time for them to get there:
            // alight, and said.
            play(0.15);
            keyUp('Space');
            play(0.4);
            expect(truck.state).toBe('burning');
            expect(text('hud-notice')).toBe('Fuel truck on fire. A few more hits will set it off.');
            expect(main.getState().hazards).toMatchObject({ burning: 1, wrecks: 0, blasts: 0 });
            play(1);
            expect(main.getState().hazards.flames).toBeGreaterThan(2);
            // Then the rest, and it goes up.
            key('Space');
            play(1);
            keyUp('Space');
            expect(truck.state).toBe('blown');
            // Burning now: whatever stood near enough to catch from it.
            const caught = sim().state.hazards.list.filter((h) => h.state === 'burning').length;
            expect(main.getState().hazards).toMatchObject({ burning: caught, wrecks: 1, blasts: 1 });
            expect(text('hud-notice')).toBe('Fuel truck destroyed.');
            // A second one alight is not news: it is said once a run.
            const another = sim().state.hazards.list.find((h) => h.kind === 'truck' && h.state === 'standing');
            const there = anglesTo([another.x, 2, another.z], CONFIG);
            main.__test__.aim().set(there.yaw, there.pitch);
            key('Space');
            play(0.15);
            keyUp('Space');
            play(0.4);
            expect(another.state).toBe('burning');
            expect(text('hud-notice')).toBe('Fuel truck destroyed.');
            expect(run().fired).toBeGreaterThanOrEqual(5);
            // A new run stands it up again, unburnt.
            dom.el('pause-btn').click();
            dom.el('restart-btn').click();
            expect(main.getState().hazards).toMatchObject({ burning: 0, wrecks: 0, blasts: 0, flames: 0 });
            expect(sim().state.hazards.list.every((h) => h.state === 'standing')).toBe(true);
        });

        test('THE VISITOR\'S OWN BLASTS ASK THE FLASH GOVERNOR (PRD 16.1): a rocket into a jet and the next into its burning neighbor, and the fourth in a second is a swell', async () => {
            await boot();
            start('easy');
            play(1);
            const middle = sim().state.hazards.list.find((h) => h.kind === 'airliner' && h.x === 0);
            const next = sim().state.hazards.list.find((h) => h.kind === 'airliner' && h.x === -72);
            giveWeapon(sim().state.gun, 'rockets', CONFIG, [], { now: true });
            const aimAt = (h) => {
                const at = anglesTo([h.x, 6, h.z], CONFIG);
                main.__test__.aim().set(at.yaw, at.pitch);
            };
            // One rocket at the middle jet, and the next, a rocket's
            // interval later, at the jet beside it: each lands as a rocket's
            // blast and a jet going up on the same step, under a second
            // apart. The fourth flash in that second is refused.
            aimAt(middle);
            key('Space');
            play(0.05);
            aimAt(next);
            play(1 / CONFIG.weapons.rockets.perSecond);
            keyUp('Space');
            play(4);
            expect(middle.state).toBe('blown');
            expect(next.state).toBe('blown');
            const seen = main.getState().hazards;
            expect(seen.blasts).toBe(2);
            expect(seen.swells).toBe(1);
            // A new run starts the count again.
            dom.el('pause-btn').click();
            dom.el('restart-btn').click();
            expect(main.getState().hazards.swells).toBe(0);
        });
    });

    describe('CHAOS (Steve\'s QA, 2026-11-25)', () => {
        const sim = () => main.__test__.sim();
        test('chosen on the briefing: rockets up on the gun from the first frame, shots without end on the HUD, and the ammunition call says why not', async () => {
            await boot();
            start('chaos');
            expect(main.getState().difficulty).toBe('chaos');
            expect(run()).toMatchObject({ weapon: 'rockets', total: 27 });
            expect(main.getState().gunPose).toMatchObject({ dip: 0, weapon: 'rockets' });
            play(0.5);
            expect([text('weapon-name'), text('belt-count'), text('belt-note')]).toEqual(['Rockets', '\u221e', 'Unlimited']);
            expect(text('run-level')).toBe('Chaos');
            key('KeyR');
            play(0.1);
            expect(text('hud-notice')).toBe('Your rockets never run out. No ammunition is needed.');
            // Held, they go and keep going, with the rockets still in hand.
            key('Space');
            play(5);
            keyUp('Space');
            expect(run().fired).toBeGreaterThanOrEqual(Math.floor(5 * CONFIG.weapons.rockets.perSecond));
            expect(run().weapon).toBe('rockets');
            // And it is remembered as the difficulty chosen last.
            expect(globalThis.localStorage.getItem(CONFIG.storage.difficulty)).toBe('chaos');
        });

        test('EIGHT OUT AT ONCE, EVERY ONE DRAWN (Steve\'s QA, 2026-11-25: "more simultaneous titans"): two to a lane, and a view for each', async () => {
            await boot();
            start('chaos');
            // Nobody at the gun: by fifty seconds every titan of the first
            // eight is out, and two lanes hold two.
            let most = 0;
            for (let i = 0; i < 52; i++) {
                play(1);
                const living = sim().state.titans.filter((t) => !t.fall);
                most = Math.max(most, living.length);
                expect(main.getState().views.assigned).toBe(sim().state.titans.length);
            }
            expect(most).toBe(CONFIG.difficulty.chaos.limit);
            const lanes = new Map();
            for (const t of sim().state.titans) lanes.set(t.laneId, (lanes.get(t.laneId) || 0) + 1);
            expect(Math.max(...lanes.values())).toBe(2);
            expect(main.getState().views.pool).toBeGreaterThanOrEqual(CONFIG.difficulty.chaos.limit + 2);
        });
    });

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

    describe('THE LINE OPENS UP AS A TITAN CLIMBS OUT (Steve\'s QA, 2026-11-25)', () => {
        test('the trench, the neighbors\' guns and the howitzers all fire on the first titan while it is still climbing out at the release line, and not before any of it shows', async () => {
            await boot();
            start();
            const sim = main.__test__.sim();
            let before = null;
            let opened = null;
            for (let i = 0; i < 20 * HZ && !opened; i++) {
                main.frame(STEP);
                const titan = sim.state.titans[0];
                const state = main.getState();
                if (!titan) {
                    expect(state.soldiers.aiming).toBe(false);
                    continue;
                }
                if (!before) before = { rounds: state.ambient.rounds, shells: state.line.shells };
                if (state.soldiers.aiming) opened = { titan, state: titan.state, range: titan.range, at: sim.state.time };
            }
            expect(opened).not.toBeNull();
            // Still climbing out, far beyond where any of the line used to wait.
            expect(opened.state).toBe('rising');
            expect(opened.range).toBeGreaterThan(CONFIG.stages.release - 40);
            // The moment it was out, and not with it still under the ground:
            // its head was over the ground on the frame they opened up.
            const placed = sim.placed(opened.titan);
            const joints = jointsOf(opened.titan.build, placed.pose, placed.place);
            expect(joints.headTop[1]).toBeGreaterThan(CONFIG.line.outAbove);
            // AS SOON AS IT STARTS: its chest is still under the ground.
            expect((joints.waist[1] + joints.neckBase[1]) / 2).toBeLessThan(0);
            // And the rest of the line with them, within a few seconds, while
            // it is still climbing.
            for (let i = 0; i < 4 * HZ && opened.titan.state === 'rising'; i++) main.frame(STEP);
            const now = main.getState();
            expect(now.ambient.rounds).toBeGreaterThan(before.rounds);
            expect(now.line.shells + now.line.rounds).toBeGreaterThan(before.shells);
        });
    });

    describe('THE WARSHIP AND THE BOMBERS (2026-11-25)', () => {
        test('in a run the warship fires once a titan is out, its shells come down, a flight goes over on the setting\'s clock, and a restart quiets the warship', async () => {
            await boot();
            start();
            const N = CONFIG.navy;
            play(N.fire.first + N.fire.ripple * N.turrets.length + N.shells.flight + 1);
            const navy = main.getState().navy;
            expect(navy.salvos).toBeGreaterThanOrEqual(1);
            expect(navy.shots).toBeGreaterThanOrEqual(N.turrets.length);
            expect(navy.landed).toBeGreaterThanOrEqual(N.turrets.length);
            play(Math.max(0, CONFIG.bombers.first + 5 - main.getState().sceneTime));
            expect(main.getState().bombers).toMatchObject({ flights: 1, flying: CONFIG.bombers.count, shown: true });
            dom.el('pause-btn').click();
            dom.el('restart-btn').click();
            expect(main.getState().navy).toMatchObject({ salvos: 0, shots: 0, landed: 0, inAir: 0 });
            // The bombers keep the setting's clock: still going over.
            main.frame(STEP);
            expect(main.getState().bombers.flights).toBe(1);
        });
    });

    describe('THE OTHER FIGHT (2026-11-25)', () => {
        const F = CONFIG.farfight;
        const barsShown = () => dom.el('titan-bars').children.filter((node) => !node.classList.contains('hidden')).length;

        test('a titan climbs out in the city as the page opens and fights its own soldiers, with no bar on the HUD; a run neither starts it again nor is touched by it', async () => {
            // THE OPENING PUTS THE SETTING'S CLOCK PART WAY INTO THE FIRST
            // CLIMB (TASKS T9a), so even an opening skipped at once finds the
            // titan climbing out.
            await boot();
            play(0.5);
            expect(main.getState().farFight).toMatchObject({ bout: 0, phase: 'rise', shown: true });
            play(20);
            expect(main.getState().farFight.phase).toBe('fight');
            let firing = 0;
            for (let i = 0; i < 10 * HZ; i++) {
                main.frame(STEP);
                firing = Math.max(firing, main.getState().farFight.firing);
            }
            expect(firing).toBeGreaterThan(0);
            // NEVER A HEALTH BAR: none before a run, while it fights.
            expect(barsShown()).toBe(0);
            const before = main.getState().farFight;
            start();
            play(4);
            // The run has not begun it again, and the only bars are for the
            // run's own titans.
            const during = main.getState().farFight;
            expect(during.bout).toBe(before.bout);
            expect(during.phase).toBe('fight');
            expect(run().titans).toBeGreaterThanOrEqual(1);
            expect(barsShown()).toBeLessThanOrEqual(run().titans);
        });

        test('NOT FROM THE PUBLIC SITE: ?farfight=60 on a local server opens the page a minute into its bout, already fighting', async () => {
            await boot({ location: { hostname: 'localhost', search: '?farfight=60' } });
            play(0.5);
            expect(main.getState().farFight).toMatchObject({ bout: 0, phase: 'fight' });
            // On the public site the address is nothing: a visitor's page,
            // its opening putting the first titan part way into its climb.
            await boot({ location: { search: '?farfight=60' } });
            play(0.5);
            expect(main.getState().farFight).toMatchObject({ bout: 0, phase: 'rise' });
        });
    });

    describe('THE SETTING DECIDES NOTHING, AND FOLLOWS THE FIGHT (TASKS E1)', () => {
        const W = CONFIG.weather;

        test('before a run it is the opening\'s weather: no rain, no lightning, the city in plain view, and the setting already moving', async () => {
            await boot();
            play(2);
            const s = main.getState();
            expect(s.weather).toBe(0);
            expect(s.flash).toBe(0);
            expect(s.storm).toMatchObject({ asked: 0, struck: 0, raining: false, held: null });
            // The game ships with its fog off, so nothing hides the city.
            expect(s.foggy).toBe(false);
            expect(s.city.shown).toBe(true);
            // Moving on from where the opening (skipped here at once) put
            // the setting's clock.
            expect(s.sceneTime).toBeCloseTo(CONFIG.intro.clock + 2, 6);
        });

        test('THE WEATHER WAITS FOR THE TITANS: nothing until enough have set out, and then it creeps', async () => {
            await boot();
            start('easy');
            // Easy sends five. The first is out at two seconds, which is
            // not yet more than a fifth of them.
            play(40);
            expect(run().released).toBe(1);
            expect(main.getState().weather).toBe(0);
            // The second is out at forty-seven, and the weather begins to
            // move, at its own rate and no faster.
            play(8);
            expect(run().released).toBe(2);
            const early = main.getState().weather;
            expect(early).toBeGreaterThan(0);
            expect(early).toBeLessThanOrEqual((run().time - 46.9) * W.rate);
            expect(early).toBeGreaterThan((run().time - 47.1) * W.rate - 2 * STEP * W.rate);
            const before = main.getState().weather;
            play(1);
            expect(main.getState().weather - before).toBeCloseTo(W.rate, 6);
            // And it stops where two of five aim it, with the third titan
            // held back by a full plain.
            play(20);
            expect(run().released).toBe(2);
            expect(main.getState().weather).toBeCloseTo((2 / 5 - W.from) / (1 - W.from), 9);
        });

        test('it is moved by the RULES\' seconds: the same weather at twenty frames a second as at sixty', async () => {
            await boot();
            start('easy');
            play(55);
            const smooth = main.getState().weather;
            const at = run().time;
            dom.uninstall();
            await boot();
            start('easy');
            while (run().time < at - 1e-9) main.frame(1 / 20);
            expect(run().time).toBeCloseTo(at, 1);
            expect(main.getState().weather).toBeCloseTo(smooth, 2);
            expect(smooth).toBeGreaterThan(0.1);
        });

        test('a frame that took too long is not weather either: it moves by what the rules were stepped, and no more', async () => {
            await boot();
            start('easy');
            play(50);
            const before = main.getState().weather;
            const at = run().time;
            // Thirty frames of a tenth of a second each. The rules take
            // five steps of any frame and throw the rest away.
            for (let i = 0; i < 30; i++) main.frame(0.1);
            const stepped = run().time - at;
            expect(stepped).toBeCloseTo(30 * CONFIG.sim.maxSteps / HZ, 6);
            expect(main.getState().weather - before).toBeCloseTo(stepped * W.rate, 9);
            expect(stepped).toBeLessThan(2.9);
        });

        test('A PAUSE HOLDS THE SETTING: the weather, the sea\'s clock and the storm stop with everything else', async () => {
            await boot();
            start('easy');
            play(52);
            dom.el('pause-btn').click();
            expect(main.getState().phase).toBe('paused');
            main.frame(STEP);
            const held = main.getState();
            play(5);
            const after = main.getState();
            expect(after.weather).toBe(held.weather);
            expect(after.sceneTime).toBe(held.sceneTime);
            expect(after.storm).toEqual(held.storm);
            dom.el('resume-btn').click();
            play(1);
            expect(main.getState().sceneTime).toBeGreaterThan(held.sceneTime + 0.9);
            expect(main.getState().weather).toBeGreaterThan(held.weather);
        });

        test('a new run starts in the opening\'s weather again', async () => {
            await boot();
            start('easy');
            play(60);
            expect(main.getState().weather).toBeGreaterThan(0.1);
            dom.el('pause-btn').click();
            dom.el('restart-btn').click();
            expect(main.getState().weather).toBe(0);
            play(10);
            expect(main.getState().weather).toBe(0);
            expect(main.getState().storm).toMatchObject({ asked: 0, struck: 0 });
            // And it comes on again when this run's titans bring it, not
            // when the last run's clock says.
            play(42);
            expect(run().released).toBe(2);
            expect(main.getState().weather).toBeGreaterThan(0.05);
            expect(main.getState().weather).toBeLessThanOrEqual((run().time - 46.9) * W.rate);
        });

        test('THE CITY IS DRAWN FOR THE WHOLE OF A RUN: there is no fog to hide it (Steve, 2026-11-24)', async () => {
            await boot();
            start('easy');
            play(5);
            expect(main.getState()).toMatchObject({ foggy: false, flash: 0 });
            expect(main.getState().city.shown).toBe(true);
            dom.el('pause-btn').click();
            main.frame(STEP);
            expect(main.getState().city.shown).toBe(true);
        });

        test('THE BACKGROUND\'S SET PIECES GO QUIET WHILE A TITAN COMES THROUGH THE FOG\'S OLD STAGES, and the neighbors fire on it all the while, from the moment it climbs out (Steve\'s QA, 2026-11-25)', async () => {
            await boot();
            start('easy');
            // The transport is leaving as the run begins.
            play(1);
            expect(main.getState().ambient.flying).toEqual(['transport']);
            expect(main.getState().ambient.hush).toBe(false);
            // The first titan sets out at two seconds, and for as long as it
            // is in the fog no set piece begins.
            play(4);
            expect(main.getState().ambient.hush).toBe(true);
            const before = main.getState().ambient.begun;
            play(9);
            expect(run().released).toBe(1);
            expect(main.getState().ambient.hush).toBe(true);
            expect(main.getState().ambient.begun).toBe(before);
            // Out of the ground, it is already being fired on, far off.
            const early = main.getState().ambient.rounds;
            expect(early).toBeGreaterThan(0);
            // Its shape shows, and the set pieces begin again.
            play(20);
            expect(main.getState().ambient.hush).toBe(false);
            expect(main.getState().ambient.begun).toBeGreaterThan(before);
            expect(main.getState().ambient.rounds).toBeGreaterThan(early);
            // It walks out of the fog's old reach, and the neighbors still fire.
            // On its way down the runway its feet send the gulls up.
            // (It spent its first seven and a half seconds climbing out of
            // the ground, so it is out of the fog's old reach that much later.)
            let gulls = 0;
            for (let i = 0; i < 34 * HZ; i++) {
                main.frame(STEP);
                gulls = Math.max(gulls, main.getState().ambient.gulls);
            }
            expect(gulls).toBeGreaterThanOrEqual(1);
            expect(main.getState().stage).toBe('emerged');
            expect(main.getState().ambient.rounds).toBeGreaterThan(10);
            expect(main.getState().ambient.yaw.some((yaw) => yaw !== 0)).toBe(true);
            // None of which did anything to it, or to the line. (What the
            // line has lost is the titan's own boulder, which nobody shot.)
            expect(run()).toMatchObject({ felled: 0, fired: 0, landed: 1, shotDown: 0 });
            expect(run().health).toBeCloseTo(100 - CONFIG.rubble.damage.walker * CONFIG.difficulty.easy.titanDamage, 9);
        });

        test('a pause holds the background too, and a new run starts it again', async () => {
            await boot();
            start('easy');
            play(62);
            dom.el('pause-btn').click();
            main.frame(STEP);
            const held = JSON.stringify(main.getState().ambient);
            play(4);
            expect(JSON.stringify(main.getState().ambient)).toBe(held);
            dom.el('restart-btn').click();
            expect(main.getState().ambient).toMatchObject({ begun: 0, rounds: 0, flying: [] });
            play(1);
            expect(main.getState().ambient.flying).toEqual(['transport']);
        });

        test('a phone starts with less of it, and with calmer effects there is less again', async () => {
            const { strengthOf } = await import('../www/titan/js/ambient.js');
            await boot();
            start('easy');
            play(70);
            const desk = main.getState().ambient.rounds;
            dom.uninstall();
            await boot({ touch: true });
            start('easy');
            play(70);
            const phone = main.getState().ambient.rounds;
            dom.uninstall();
            await boot({ reduced: true });
            start('easy');
            play(70);
            const calm = main.getState().ambient.rounds;
            expect(desk).toBeGreaterThan(phone);
            expect(phone).toBeGreaterThan(calm);
            expect(strengthOf(null, { calm: true }, CONFIG.ambient)).toBeLessThan(CONFIG.ambient.strengths.low);
        });

        test('THE RUN IS THE SAME RUN WITH THE SETTING IN IT: the rules are stepped exactly as before', async () => {
            await boot();
            start('medium');
            play(30);
            // The numbers the rules give thirty seconds into Medium with
            // nobody firing, which no storm, sea or city may move.
            expect(run()).toMatchObject({ step: 30 * HZ, health: 100, felled: 0, released: 1, belt: CONFIG.gun.belt, fired: 0 });
            expect(run().time).toBeCloseTo(30, 9);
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
