/** @jest-environment ./tests/helpers/plain-environment.mjs */
// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * A visitor at the Ember Titans page, and everything round the fight: the
 * line, the warship and the bombers, the other fight, and the storm, the sea
 * and the city, which decide nothing.
 * tests/titan-main has the run itself, and helpers/titan-page.mjs the page.
 */
import { fire } from './helpers/dom-stub.mjs';
import {
    atThePage, HZ, STEP, dom, main, boot, shown, run, play, start, CONFIG, jointsOf,
} from './helpers/titan-page.mjs';

describe('a visitor at the page', () => {
    atThePage();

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
});
