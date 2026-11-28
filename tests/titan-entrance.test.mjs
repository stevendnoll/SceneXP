// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The Apex's entrance (TASKS T9d, PRD 14.2), and the dust every titan rolls
 * out of its pit as it climbs (motes.js climbDustOf, on the field as the
 * other fight has had it since T9a).
 *
 * Held here: the radio's words, and on the page (`?entrance`, a run of the
 * difficulty's Apex alone): the line answers the first Apex as it is
 * released while the visitor keeps the gun (the radio says where, the siren
 * is heard once, the seat shakes, each moment of its climb lands harder,
 * every gun is on it for its climb and `hold` after, and the searchlights
 * keep their sweep: their lock on to it is gone), none of it under a new
 * run until its Apex comes, and the dust: one puff every `every` seconds of
 * each climb,
 * each once, for every titan.
 */
import { jest } from '@jest/globals';
import { installThree } from './helpers/three-stub.mjs';
import { installDom, flushAsync } from './helpers/dom-stub.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const { entranceText, sideOf } = await import('../www/titan/js/hud.js');
const { breachJolt } = await import('../www/titan/js/shake.js');
const { isLiving } = await import('../www/titan/js/titans.js');

const E = CONFIG.entrance;
const DEG = Math.PI / 180;

describe('the radio\'s words', () => {
    test('where it is coming up, in the notices\' own words for a side, and plainly: no dash, no semicolon', () => {
        expect(entranceText(sideOf(0))).toBe('The Apex is coming up straight ahead. Every gun on it.');
        expect(entranceText(sideOf(-30 * DEG))).toBe('The Apex is coming up on the left. Every gun on it.');
        expect(entranceText(sideOf(30 * DEG))).toBe('The Apex is coming up on the right. Every gun on it.');
        for (const side of ['on the left', 'straight ahead', 'on the right']) expect(entranceText(side)).not.toMatch(/[;—–]/);
    });
});

describe('on the page', () => {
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

    async function boot({ search = '?entrance', reduced = false } = {}) {
        installThree();
        dom = installDom();
        Object.assign(dom.windowStub.location, { hostname: 'localhost', search });
        dom.windowStub.matchMedia = (media) => ({ media, matches: reduced && /reduced-motion/.test(media) });
        jest.resetModules();
        main = await import('../www/titan/js/main.js');
        await flushAsync(40);
        return main;
    }

    const play = (seconds) => { for (let i = 0; i < Math.round(seconds * 60); i++) main.frame(1 / 60); };
    const apexOf = () => main.__test__.sim().state.titans.find((t) => t.kind === 'apex');

    test('`?entrance` IS A RUN OF THE APEX ALONE, released at once, the gun live: and THE LINE ANSWERS IT, the radio saying where, the siren heard once, and the seat shaken', async () => {
        await boot();
        expect(main.getState()).toMatchObject({ phase: 'playing', intro: null });
        play(1 / 60);
        const s = main.getState();
        const apex = apexOf();
        expect(apex).toBeDefined();
        expect(main.__test__.sim().state.total).toBe(1);
        expect(s.entrance).toMatchObject({ id: apex.id, on: true, heard: 1 });
        expect(s.entrance.until - s.entrance.at).toBeCloseTo(apex.rise + E.hold, 9);
        expect(dom.el('hud-notice').textContent).toBe('The Apex is coming up straight ahead. Every gun on it.');
        expect(s.shake).toBeGreaterThanOrEqual(E.tremor * 0.9);
        play(1);
        expect(main.getState().entrance.heard).toBe(1);
    });

    test('EVERY GUN IS ON IT while it climbs and `hold` seconds after, each moment of its climb landing harder; and THE SEARCHLIGHTS NEVER LEAVE THE SKY (Steve, 2026-11-27: their lock on to it is gone), every frame of it', async () => {
        await boot();
        play(1 / 60);
        const apex = apexOf();
        const R = CONFIG.rise;
        const L = CONFIG.ambient.searchlights;
        const sim = main.__test__.sim();
        let s = main.getState();
        const { until } = s.entrance;
        expect(until - s.entrance.at).toBeCloseTo(apex.rise + E.hold, 9);
        const heave = R.moments.find((m) => m.kind === 'heave').at * apex.rise;
        let heaved = false;
        let gunsOn = false;
        let frames = 0;
        while (sim.state.time < until - 0.05) {
            main.frame(1 / 60);
            s = main.getState();
            if (!heaved && apex.t >= heave) {
                // The heave: its tremor `heavier` times a plain one, at the least.
                heaved = true;
                expect(s.shake).toBeGreaterThanOrEqual(breachJolt(apex.range, apex.build.height, CONFIG.shake) * E.heavier * 0.95);
                expect(s.entrance.harder).toBe(R.moments.filter((m) => m.at * apex.rise <= apex.t + 1e-9).length);
            }
            // The guns on it the whole time, from the moment any of it is
            // out of the ground (ambient.js gunTarget)...
            expect(s.entrance.on).toBe(true);
            if (s.ambient.aimedAt !== null) gunsOn = true;
            if (gunsOn) expect(s.ambient.aimedAt).toBe(apex.id);
            // ...and both lamps on their sweep: up in the sky, inside their
            // swing, never down on it (it is a few degrees over level).
            s.ambient.beams.forEach((beam, i) => {
                expect(beam.pitch).toBeGreaterThanOrEqual(L.pitch[0] - 1e-9);
                expect(Math.abs(beam.yaw - L.spots[i].bearing)).toBeLessThanOrEqual(L.swing + 1e-9);
            });
            frames += 1;
        }
        expect(heaved).toBe(true);
        expect(gunsOn).toBe(true);
        expect(frames).toBeGreaterThan((apex.rise + E.hold - 0.2) * 60);
        play(0.2);
        s = main.getState();
        expect(s.entrance.on).toBe(false);
        expect(s.entrance.harder).toBe(R.moments.length);
    });

    test('A RUN THAT HAS NOT REACHED ITS APEX HAS NO ENTRANCE, and a new run starts without one', async () => {
        await boot({ search: '?t=5' });
        play(1);
        const s = main.getState();
        expect(s.phase).toBe('playing');
        expect(main.__test__.sim().state.titans.some((t) => t.kind === 'apex')).toBe(false);
        expect(s.entrance).toBe(null);
        dom.uninstall();
        await boot();
        play(1 / 60);
        expect(main.getState().entrance).not.toBe(null);
        main.__test__.startRun('easy');
        play(1 / 60);
        expect(main.getState().entrance).toBe(null);
    });

    test('EVERY TITAN ROLLS DUST OUT OF ITS PIT AS IT CLIMBS: one puff every `every` seconds of its climb, each once, and none once it is out', async () => {
        await boot();
        play(1 / 60);
        const apex = apexOf();
        const B = CONFIG.motes.breach;
        expect(main.getState().climbPuffs).toBe(Math.floor(apex.t / B.every));
        const thrown = main.getState().motes.emitted;
        play(apex.rise * 0.5);
        const half = main.getState().climbPuffs;
        expect(half).toBe(Math.floor(apex.t / B.every));
        expect(main.getState().motes.emitted - thrown).toBeGreaterThanOrEqual((half - 1) * B.puff);
        while (apex.state === 'rising') main.frame(1 / 60);
        const all = Math.floor(apex.rise / B.every);
        expect(main.getState().climbPuffs).toBe(all);
        play(2);
        expect(main.getState().climbPuffs).toBe(all);
        // A plain run's first titans too, from release.
        dom.uninstall();
        await boot({ search: '?t=0' });
        play(1 / 60);
        const sim = main.__test__.sim();
        for (let i = 0; i < 60 * 30 && !sim.state.titans.some((t) => isLiving(t) && t.state === 'walking'); i++) main.frame(1 / 60);
        const first = sim.state.titans.find(isLiving);
        expect(main.getState().climbPuffs).toBeGreaterThanOrEqual(Math.floor(first.rise / B.every));
    });
});
