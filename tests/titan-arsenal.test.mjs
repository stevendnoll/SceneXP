/** @jest-environment ./tests/helpers/plain-environment.mjs */
// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * A visitor at the Ember Titans page, and what they fight with: the radio's
 * strikes, the weapons, and the jets and trucks, all as they are SEEN.
 * tests/titan-main has the run itself, and helpers/titan-page.mjs the page.
 */
import { fire } from './helpers/dom-stub.mjs';
import { aimAtBox, anglesTo } from './helpers/titan-bot.mjs';
import {
    atThePage, LOST_CARD, HZ, STEP, dom, main, boot, key, keyUp, cardsUp, shown, text, run, play, start, CONFIG, giveWeapon,
} from './helpers/titan-page.mjs';

describe('a visitor at the page', () => {
    atThePage();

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
});
