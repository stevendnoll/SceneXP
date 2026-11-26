// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * A won run's ending (www/titan/js/finale.js, TASKS T9b, PRD 13.1): about
 * nine and a half seconds from the blow that fells the last titan.
 *
 * Held here: the timeline (the slow motion and its easing back, the HUD
 * going, a camera that starts on the visitor's own frame, follows the fall
 * down, turns no faster than can be watched and pulls out to rest, the gun
 * gone before the camera leaves the seat, the storm run back out and the
 * clear evening coming in, and the card at its moment), the calm still,
 * the flares, the clear evening's look, the rules' part (a won run's fallen
 * lie and stay, and a screenshot address can fell a titan as a blow of the
 * rules' own), the trench's cheer when the line has held, and the page:
 * Skip and Escape go to the card, the card fades in over the last frame,
 * and Play again and Change difficulty leave the ending behind.
 */
import { jest } from '@jest/globals';
import { installThree } from './helpers/three-stub.mjs';
import { installDom, flushAsync, fire } from './helpers/dom-stub.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const { wonAt, paceAt, clearingAt, flaresOf, lookFrom } = await import('../www/titan/js/finale.js');
const { lookAt, rgb } = await import('../www/titan/js/weather.js');
const { moteAt } = await import('../www/titan/js/motes.js');
const { createSim } = await import('../www/titan/js/sim.js');
const { isLiving } = await import('../www/titan/js/titans.js');
const S = await import('../www/titan/js/soldiers.js');
const { aimDirection } = await import('../www/titan/js/stage.js');

const W = CONFIG.finale.won;
const SEAT = [0, CONFIG.seat.eyeHeight, 0];
const DEG = Math.PI / 180;
const MOMENTS = Array.from({ length: Math.round(W.card * 60) + 1 }, (_, i) => i / 60);
const FROMS = [
    { yaw: 0, pitch: 0.42, zoom: 1 },
    { yaw: CONFIG.seat.yawLimit, pitch: 0.3, zoom: 3 },
    { yaw: -CONFIG.seat.yawLimit, pitch: 0.02, zoom: 2 }
];

describe('the timeline', () => {
    test('THE WORLD SLOWS FOR THE FALL, a second and more, and is back to itself well before the camera moves', () => {
        expect(paceAt(0, W.pace)).toBeLessThan(0.5);
        expect(paceAt(0, W.pace)).toBeGreaterThan(0);
        let slow = 0;
        let last = 0;
        for (const t of MOMENTS) {
            const pace = paceAt(t, W.pace);
            expect(pace).toBeGreaterThan(0);
            expect(pace).toBeLessThanOrEqual(1);
            if (pace < 0.5) slow += 1 / 60;
            if (t > W.pace[0][0]) expect(pace).toBeGreaterThanOrEqual(last - 1e-12);
            last = pace;
        }
        expect(slow).toBeGreaterThan(1);
        expect(paceAt(W.follow.hold + 1.5, W.pace)).toBe(1);
        // Eased, never a jump from one frame to the next.
        for (const t of MOMENTS.slice(1)) expect(Math.abs(paceAt(t, W.pace) - paceAt(t - 1 / 60, W.pace))).toBeLessThan(0.03);
        // The flares go up in real time.
        expect(W.pace[W.pace.length - 1][0]).toBeLessThanOrEqual(W.flares.launches[0][0]);
    });

    test('IT BEGINS ON THE VISITOR\'S OWN FRAME, exactly, and holds it through the slow motion', () => {
        const many = [];
        for (let i = 0; i < 200; i++) many.push({ yaw: Math.sin(i * 12.9898) * CONFIG.seat.yawLimit, pitch: (Math.cos(i * 78.233) * 0.5 + 0.5) * 1.1 - 0.12, zoom: 1 + (i % 3) });
        for (const from of [...FROMS, ...many]) {
            for (const t of MOMENTS.filter((m) => m <= W.follow.hold)) {
                const at = wonAt(t, from, 0.9, CONFIG);
                expect(at.eye).toEqual(SEAT);
                expect([at.yaw, at.pitch, at.zoom]).toEqual([from.yaw, from.pitch, from.zoom]);
                expect(at.away).toBe(0);
                expect(at.gun).toBe(1);
            }
        }
    });

    test('IT FOLLOWS THE FALL DOWN: tipped the way the gun faced, to just over the horizon, at the lens\'s own zoom, still in the seat', () => {
        for (const from of FROMS) {
            const at = wonAt(W.follow.until, from, 0.9, CONFIG);
            expect(at.eye).toEqual(SEAT);
            expect(at.yaw).toBeCloseTo(from.yaw, 9);
            expect(at.pitch).toBeCloseTo(W.follow.pitch, 9);
            expect(at.zoom).toBeCloseTo(1, 9);
            // And down, never up, as it tips.
            let pitch = from.pitch;
            for (const t of MOMENTS.filter((m) => m > W.follow.hold && m <= W.follow.until)) {
                const now = wonAt(t, from, 0.9, CONFIG).pitch;
                if (from.pitch > W.follow.pitch) expect(now).toBeLessThanOrEqual(pitch + 1e-9);
                pitch = now;
            }
        }
    });

    test('A PULL OUT THAT CAN BE WATCHED, from any kill: never under the seat, never faster than a jet, never whipping round, and at rest on its last frame', () => {
        for (const from of FROMS) {
            let before = wonAt(0, from, 0.9, CONFIG);
            let fastest = 0;
            let turning = 0;
            for (const t of MOMENTS.slice(1)) {
                const at = wonAt(t, from, 0.9, CONFIG);
                expect(at.eye[1]).toBeGreaterThanOrEqual(CONFIG.seat.eyeHeight - 1e-9);
                // And it leaves the seat back and up, never first forward
                // over the parapet.
                expect(at.eye[2]).toBeGreaterThanOrEqual(-1e-9);
                fastest = Math.max(fastest, Math.hypot(...at.eye.map((v, i) => v - before.eye[i])) * 60);
                const p = aimDirection(before.yaw, before.pitch);
                const q = aimDirection(at.yaw, at.pitch);
                turning = Math.max(turning, Math.acos(Math.min(1, p.x * q.x + p.y * q.y + p.z * q.z)) * 60 / DEG);
                before = at;
            }
            expect(fastest).toBeLessThan(200);
            expect(turning).toBeLessThan(50);
            const last = W.keys[W.keys.length - 1];
            expect(wonAt(W.card, from, 0.9, CONFIG).eye).toEqual(last.eye);
            expect(wonAt(W.card + 5, from, 0.9, CONFIG).eye).toEqual(last.eye);
            // Away from the seat with the opening's own planes.
            expect(wonAt(W.card, from, 0.9, CONFIG).away).toBe(1);
            expect(wonAt(W.card, from, 0.9, CONFIG).far).toBe(CONFIG.intro.far);
        }
        expect(W.keys[W.keys.length - 1].stop).toBe(true);
        expect(W.keys[0].t).toBeGreaterThan(W.follow.until);
    });

    test('THE GUN GOES BEFORE THE CAMERA LEAVES THE SEAT, and the HUD fades in the first second', () => {
        for (const t of MOMENTS) {
            const at = wonAt(t, FROMS[0], 0.9, CONFIG);
            if (at.away > 0.2) expect([t, at.gun]).toEqual([t, 0]);
        }
        expect(wonAt(0, FROMS[0], 0.9, CONFIG).hud).toBe(1);
        expect(wonAt(W.hud[1], FROMS[0], 0.9, CONFIG).hud).toBe(0);
        expect(W.hud[1]).toBeLessThanOrEqual(1.5);
    });

    test('THE STORM GOES OUT AND THE EVENING COMES IN: the storm first, never back, and all of it by the card', () => {
        let weather = Infinity;
        let clearing = -Infinity;
        let goneAt = null;
        let fullAt = null;
        for (const t of MOMENTS) {
            const at = wonAt(t, FROMS[0], 0.9, CONFIG);
            expect(at.weather).toBeLessThanOrEqual(weather + 1e-12);
            expect(at.clearing).toBeGreaterThanOrEqual(clearing - 1e-12);
            weather = at.weather;
            clearing = at.clearing;
            if (goneAt === null && at.weather === 0) goneAt = t;
            if (fullAt === null && at.clearing === 1) fullAt = t;
        }
        expect(wonAt(0, FROMS[0], 0.9, CONFIG)).toMatchObject({ weather: 0.9, clearing: 0 });
        expect(goneAt).toBeLessThan(fullAt);
        expect(fullAt).toBeLessThanOrEqual(W.card);
        // The rain is gone with the storm, the lightning long before.
        expect(clearingAt(W.clear[0] + 0.01, 0.9, W).weather).toBeGreaterThan(0.85);
        expect(clearingAt(W.clear[1], 0.9, W)).toEqual({ weather: 0, clearing: 1 });
    });

    test('THE CARD at its moment, and the shot is done then', () => {
        expect(wonAt(W.card - 0.01, FROMS[0], 0.9, CONFIG)).toMatchObject({ card: false, done: false });
        expect(wonAt(W.card, FROMS[0], 0.9, CONFIG)).toMatchObject({ card: true, done: true });
        // About nine and a half seconds.
        expect(W.card).toBeGreaterThan(8);
        expect(W.card).toBeLessThan(11);
    });

    test('UNDER CALMER EFFECTS, A STILL: the visitor\'s own frame throughout, nothing slowed or faded, the storm cleared, and the card at the old moment', () => {
        for (const t of MOMENTS) {
            const at = wonAt(t, FROMS[1], 0.9, CONFIG, { calm: true });
            expect(at.eye).toEqual(SEAT);
            expect([at.yaw, at.pitch, at.zoom, at.pace, at.gun, at.hud]).toEqual([FROMS[1].yaw, FROMS[1].pitch, FROMS[1].zoom, 1, 1, 0]);
        }
        expect(W.calm.card).toBe(CONFIG.wait.end);
        expect(wonAt(W.calm.card, FROMS[1], 0.9, CONFIG, { calm: true })).toMatchObject({ card: true, weather: 0, clearing: 1 });
    });
});

describe('SIGNAL FLARES FROM THE TRENCH', () => {
    const F = W.flares;
    const groups = flaresOf(F, 3, moteAt);
    const heads = groups.flatMap((g) => g.list.filter((m) => m.hot).map((m) => ({ ...m, after: g.after })));

    test('one burning light a launch, at its moment and spot, in the palette, and in order', () => {
        expect(heads).toHaveLength(F.launches.length);
        F.launches.forEach(([after, x, z, color], i) => {
            expect(heads[i].after).toBe(after);
            expect(heads[i].at).toEqual([x, F.y, z]);
            expect(heads[i].color).toBe(F.colors[color % F.colors.length]);
            expect(heads[i].v[1]).toBeGreaterThanOrEqual(F.speed[0] - 1e-9);
            expect(heads[i].v[1]).toBeLessThanOrEqual(F.speed[1] + 1e-9);
            expect(Math.hypot(heads[i].v[0], heads[i].v[2])).toBeLessThanOrEqual(F.lean / 2 * F.speed[1] + 1e-9);
        });
        for (let i = 1; i < groups.length; i++) expect(groups[i].after).toBeGreaterThanOrEqual(groups[i - 1].after);
        expect(flaresOf(F, 3, moteAt)).toEqual(groups);
        // From the trench, in front of the seat.
        for (const [, x, z] of F.launches) {
            expect(Math.abs(x)).toBeLessThan(CONFIG.world.ridge.width / 2);
            expect(z).toBeLessThan(0);
        }
    });

    test('EACH GOES UP WELL OVER THE LINE, then drifts down slowly under its parachute, while it burns', () => {
        for (const head of heads) {
            let top = -Infinity;
            let topAt = 0;
            for (let age = 0; age < head.life; age += 0.05) {
                const now = moteAt(head, age, 0);
                if (now.point[1] > top) {
                    top = now.point[1];
                    topAt = age;
                }
            }
            expect(top - F.y).toBeGreaterThan(50);
            expect(top - F.y).toBeLessThan(150);
            expect(topAt).toBeLessThan(head.life * 0.6);
            // Coming down slower than a thing let go of: a parachute.
            const a = moteAt(head, head.life - 0.6, 0).point[1];
            const b = moteAt(head, head.life - 0.1, 0).point[1];
            expect((a - b) / 0.5).toBeLessThan(F.gravity / F.drag + 0.5);
            expect(a).toBeGreaterThan(b);
        }
    });

    test('AND LEAVES SMOKE WHERE IT WAS as it climbs', () => {
        F.launches.forEach(([after], i) => {
            const head = heads[i];
            const trail = groups.filter((g) => g.after > after && g.after <= after + F.trail.for + 1e-9 && g.list.some((m) => !m.hot)
                && g.list.some((m) => Math.abs(m.at[0] - moteAt(head, g.after - after, 0).point[0]) < 1e-9));
            expect(trail.length).toBeGreaterThanOrEqual(Math.floor(F.trail.for / F.trail.every) - 1);
            for (const g of trail) {
                const where = moteAt(head, g.after - after, 0).point;
                expect(g.list[0].at).toEqual(where.map((v) => expect.closeTo(v, 9)));
                expect(g.list[0].color).toBe(F.trail.color);
            }
        });
    });
});

describe('THE CLEAR EVENING (weather.js lookAt `clearing`)', () => {
    const luminance = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

    test('none of it: the arc\'s own look, exactly; all of it: the config\'s clear evening', () => {
        for (const at of [0, 0.5, 1]) expect(lookAt(at, CONFIG, 0)).toEqual(lookAt(at, CONFIG));
        const clear = lookAt(0.7, CONFIG, 1);
        const C = CONFIG.weather.clear;
        expect(clear.fog).toEqual(rgb(C.fog).map((v) => expect.closeTo(v, 12)));
        expect(clear.zenith).toEqual(rgb(C.zenith).map((v) => expect.closeTo(v, 12)));
        expect(clear.sun.intensity).toBeCloseTo(C.sun.intensity, 12);
        // The fog's distances are never weather.
        expect([clear.near, clear.far]).toEqual([CONFIG.fog.near, CONFIG.fog.far]);
    });

    test('brighter than the dusk the run opened on, its sun stronger, and its zenith gone blue', () => {
        const dusk = lookAt(0, CONFIG);
        const clear = lookAt(0, CONFIG, 1);
        expect(luminance(clear.fog)).toBeGreaterThan(luminance(dusk.fog));
        expect(clear.sun.intensity).toBeGreaterThan(dusk.sun.intensity);
        expect(clear.zenith[2]).toBeGreaterThan(clear.zenith[0]);
        // But never a white flash of a sky: the haze is still amber.
        expect(clear.fog[0]).toBeGreaterThan(clear.fog[2]);
        expect(luminance(clear.fog)).toBeLessThan(0.8);
    });
});

describe('THE RULES, when the line has held', () => {
    test('a screenshot address can fell a titan as a blow of the rules\' own, counted as one, and nothing else', () => {
        const sim = createSim(CONFIG, 'easy');
        for (let i = 0; i < 20 * CONFIG.sim.hz; i++) sim.step({});
        const titan = sim.state.titans.find(isLiving);
        expect(titan).toBeDefined();
        expect(sim.fell(9999, CONFIG.qa.ending.blow)).toBe(0);
        expect(sim.fell(titan.id, CONFIG.qa.ending.blow)).toBeGreaterThan(0);
        expect(titan.fall).toBeTruthy();
        expect(sim.state.felled).toBe(1);
        // Down already: nothing more.
        expect(sim.fell(titan.id, CONFIG.qa.ending.blow)).toBe(0);
        expect(sim.state.felled).toBe(1);
        expect(sim.drain().some((e) => e.type === 'death' && e.id === titan.id)).toBe(true);
        // Nor once the run is decided, on any titan.
        for (let i = 0; i < 60 * CONFIG.sim.hz && !sim.state.titans.some(isLiving); i++) sim.step({});
        const other = sim.state.titans.find(isLiving);
        expect(other).toBeDefined();
        sim.state.health = 0;
        sim.step({});
        expect(sim.state.phase).toBe('lost');
        expect(sim.fell(other.id, CONFIG.qa.ending.blow)).toBe(0);
        expect(other.fall).toBeFalsy();
        expect(sim.state.felled).toBe(1);
    });

    test('a LOST run\'s fallen still go as they always did', () => {
        const sim = createSim(CONFIG, 'easy');
        for (let i = 0; i < 20 * CONFIG.sim.hz; i++) sim.step({});
        const titan = sim.state.titans.find(isLiving);
        sim.fell(titan.id, CONFIG.qa.ending.blow);
        sim.state.health = 0;
        sim.step({});
        expect(sim.state.phase).toBe('lost');
        for (let i = 0; i < 20 * CONFIG.sim.hz; i++) sim.step({});
        expect(sim.state.titans.some((t) => t.id === titan.id)).toBe(false);
    });
});

describe('THE TRENCH CHEERS WHEN THE LINE HAS HELD', () => {
    const SOLDIERS = CONFIG.world.soldiers;
    const C = SOLDIERS.cheer;
    const members = Array.from({ length: 60 }, (_, i) => ({ phase: (i * 0.618) % 1, rank: i % 3, pace: 1 }));

    test('more of them join in, for longer, each still in their own way', () => {
        const won = S.momentOf({ time: 0, cheerAt: 0, won: true }, SOLDIERS);
        const fell = S.momentOf({ time: 0, cheerAt: 0 }, SOLDIERS);
        const kinds = (moment) => members.map((m) => S.reactionOf(m, moment, SOLDIERS).kind);
        const joined = (list) => list.filter((k) => k !== 'watch').length / list.length;
        expect(joined(kinds(won))).toBeGreaterThan(0.8);
        expect(joined(kinds(won))).toBeLessThan(1);
        expect(joined(kinds(won))).toBeGreaterThan(joined(kinds(fell)) + 0.2);
        // Not one movement: several kinds, delays spread over a second and more.
        expect(new Set(kinds(won)).size).toBeGreaterThanOrEqual(3);
        const delays = members.map((m) => S.reactionOf(m, won, SOLDIERS).delay);
        expect(Math.max(...delays) - Math.min(...delays)).toBeGreaterThan(1);
        for (const m of members) {
            const r = S.reactionOf(m, won, SOLDIERS);
            expect(r.length).toBeGreaterThanOrEqual(C.won.length[0] - 1e-9);
            expect(r.length).toBeLessThanOrEqual(C.won.length[1] + 1e-9);
        }
        // Even with a titan near enough to aim at (there is none, but the
        // rule says so), a won line is not busy.
        const busy = S.momentOf({ time: 0, cheerAt: 0, won: true, titans: [{ living: true, out: true, range: 100 }] }, SOLDIERS);
        expect(joined(kinds(busy))).toBeGreaterThan(0.8);
        // And it goes on longer than a fall's cheer, every reaction inside
        // its own seconds.
        const late = S.momentOf({ time: C.seconds + 1, cheerAt: 0, won: true }, SOLDIERS);
        expect(members.some((m) => S.stanceOf(m, late, SOLDIERS).pose !== 'down')).toBe(true);
        expect(C.won.seconds).toBeGreaterThan(C.seconds);
        expect(C.won.delay[1] + C.won.length[1]).toBeLessThanOrEqual(C.won.seconds);
    });
});

describe('the ending on the page', () => {
    let dom;
    let main;
    const HZ = CONFIG.sim.hz;

    beforeEach(() => {
        jest.useFakeTimers({ doNotFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'queueMicrotask', 'nextTick', 'setImmediate'] });
    });
    afterEach(() => {
        jest.clearAllTimers();
        jest.useRealTimers();
        if (dom) dom.uninstall();
        dom = null;
    });

    async function boot({ search = '?ending=won', reduced = false } = {}) {
        installThree();
        dom = installDom();
        Object.assign(dom.windowStub.location, { hostname: 'localhost', search });
        dom.windowStub.matchMedia = (media) => ({ media, matches: reduced && /reduced-motion/.test(media) });
        jest.resetModules();
        main = await import('../www/titan/js/main.js');
        await flushAsync(40);
        return main;
    }

    const CARDS = ['briefing', 'pause', 'settings', 'end'];
    const cardsUp = () => CARDS.filter((card) => !dom.el(`${card}-card`).classList.contains('hidden'));
    const shown = (id) => dom.el(id).classList.contains('visible');
    const key = (code) => fire(dom.documentStub, 'keydown', { code, target: dom.documentStub.body, preventDefault() {} });
    const play = (seconds) => { for (let i = 0; i < Math.round(seconds * 60); i++) main.frame(1 / 60); };

    test('THE BLOW THAT FELLS THE LAST TITAN BEGINS THE SHOT: the buttons gone, the HUD fading, the mouse handed back, and Skip up and focused', async () => {
        await boot();
        play(1 / 60);
        const s = main.getState();
        expect(s).toMatchObject({ phase: 'won', card: null });
        expect(s.ending).toMatchObject({ kind: 'won', over: false, held: false, calm: false });
        for (const id of ['fire-btn', 'zoom-btn', 'pause-btn', 'sound-btn']) expect([id, shown(id)]).toEqual([id, false]);
        expect(dom.el('game-hud').classList.contains('ending')).toBe(true);
        expect(shown('skip-ending-btn')).toBe(true);
        expect(dom.documentStub.activeElement).toBe(dom.el('skip-ending-btn'));
        expect(cardsUp()).toEqual([]);
    });

    test('THE WORLD RUNS SLOW FOR THE FALL, the storm goes out, the flares go up, and THE CARD FADES IN OVER THE LAST FRAME', async () => {
        await boot();
        play(1 / 60);
        const before = main.getState().viewTime;
        play(1);
        expect(main.getState().viewTime - before).toBeLessThan(0.5);
        const thrown = main.getState().motes.emitted;
        play(W.flares.launches[W.flares.launches.length - 1][0]);
        expect(main.getState().ending.launched).toBeGreaterThanOrEqual(W.flares.launches.length);
        // Every burning light thrown, and its smoke so far: the flares are
        // the only burning lights in the air by now.
        expect(main.getState().motes.emitted - thrown).toBeGreaterThanOrEqual(W.flares.launches.length * 2);
        expect(main.getState().motes.hot).toBeGreaterThanOrEqual(W.flares.launches.length);
        play(W.card);
        const s = main.getState();
        expect(cardsUp()).toEqual(['end']);
        expect(dom.el('end-card').classList.contains('arriving')).toBe(true);
        expect(dom.el('end-title').textContent).toBe('The line held');
        expect(s.ending).toMatchObject({ over: true });
        expect([s.weather, s.clearing]).toEqual([0, 1]);
        expect(shown('skip-ending-btn')).toBe(false);
        // The titan it was decided on lies where it fell.
        expect(s.run.titans).toBe(1);
        // The card stays over the last frame, and the shot does not run on.
        const t = s.ending.t;
        play(2);
        expect(main.getState().ending.t).toBe(t);
    });

    test('THE STORM THE RUN ENDED IN GOES OUT: from where it stood to the clear evening', async () => {
        await boot({ search: '?ending=won&weather=0.8' });
        play(1 / 60);
        expect(main.getState().weather).toBeCloseTo(0.8, 2);
        expect(main.getState().clearing).toBe(0);
        play(W.card);
        expect([main.getState().weather, main.getState().clearing]).toEqual([0, 1]);
    });

    test('SKIP, or ESCAPE, goes straight to the card', async () => {
        for (const how of ['button', 'escape']) {
            await boot();
            play(1);
            if (how === 'button') dom.el('skip-ending-btn').click();
            else key('Escape');
            expect([how, cardsUp()]).toEqual([how, ['end']]);
            expect(main.getState().ending.over).toBe(true);
            expect([main.getState().weather, main.getState().clearing]).toEqual([0, 1]);
            dom.uninstall();
            dom = null;
        }
    });

    test('PLAY AGAIN AND CHANGE DIFFICULTY LEAVE IT BEHIND: no ending, the storm\'s own look, and the HUD whole', async () => {
        await boot();
        play(1);
        dom.el('skip-ending-btn').click();
        dom.el('again-btn').click();
        expect(main.getState()).toMatchObject({ phase: 'playing', ending: null, clearing: 0, weather: 0 });
        expect(dom.el('game-hud').classList.contains('ending')).toBe(false);
        expect(shown('skip-ending-btn')).toBe(false);
        dom.uninstall();
        await boot();
        play(1);
        dom.el('skip-ending-btn').click();
        dom.el('end-level-btn').click();
        expect(main.getState()).toMatchObject({ phase: 'briefing', ending: null, clearing: 0 });
    });

    test('UNDER REDUCED MOTION, A STILL: nothing slowed, no flares, the HUD simply gone, and the card at the old moment', async () => {
        await boot({ reduced: true });
        play(1 / 60);
        const before = main.getState().viewTime;
        expect(main.getState().ending).toMatchObject({ calm: true, flares: 0 });
        expect(dom.el('game-hud').classList.contains('ended')).toBe(true);
        play(1);
        expect(main.getState().viewTime - before).toBeCloseTo(1, 1);
        play(W.calm.card - 1 + 0.1);
        expect(cardsUp()).toEqual(['end']);
        expect([main.getState().weather, main.getState().clearing]).toEqual([0, 1]);
    });

    test('?ending=won&at=6 HOLDS IT THERE, the world stopped, until Skip goes on to the card', async () => {
        await boot({ search: '?ending=won&at=6' });
        const held = main.getState();
        expect(held.ending.t).toBeCloseTo(6, 1);
        expect(held.ending).toMatchObject({ held: true, over: false });
        const view = held.viewTime;
        play(1);
        expect(main.getState().ending.t).toBe(held.ending.t);
        expect(main.getState().viewTime).toBe(view);
        dom.el('skip-ending-btn').click();
        expect(cardsUp()).toEqual(['end']);
        expect(main.getState().stopped).toBe(false);
    });

    test('NOT FROM THE PUBLIC SITE: ?ending=won there is the ordinary page', async () => {
        installThree();
        dom = installDom();
        Object.assign(dom.windowStub.location, { hostname: 'www.scenexp.com', search: '?ending=won' });
        jest.resetModules();
        main = await import('../www/titan/js/main.js');
        await flushAsync(40);
        expect(main.getState()).toMatchObject({ phase: 'intro', ending: null, run: null });
        expect(HZ).toBe(60);
    });
});
