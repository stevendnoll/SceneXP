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
 * every gun is on it for its climb and `hold` after, both searchlights for
 * the first `lights` seconds, their beams ending on it and never in the
 * field, and then back to sweeping), none of it under a new run until its
 * Apex comes, and the dust: one puff every `every` seconds of each climb,
 * each once, for every titan.
 */
import { jest } from '@jest/globals';
import { installThree } from './helpers/three-stub.mjs';
import { installDom, flushAsync } from './helpers/dom-stub.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const { entranceText, sideOf } = await import('../www/titan/js/hud.js');
const { breachJolt } = await import('../www/titan/js/shake.js');
const { isLiving } = await import('../www/titan/js/titans.js');
const { jointsOf } = await import('../www/titan/js/rig.js');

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

    test('EVERY GUN IS ON IT while it climbs and `hold` seconds after, each moment of its climb landing harder; THE SEARCHLIGHTS FOR `lights` SECONDS ONLY (Steve\'s QA, 2026-11-27: "too long"), and then back to sweeping while the guns stay on it', async () => {
        await boot();
        play(1 / 60);
        const apex = apexOf();
        const R = CONFIG.rise;
        const sim = main.__test__.sim();
        let s = main.getState();
        const { at, lights, until } = s.entrance;
        expect(lights - at).toBeCloseTo(E.lights, 9);
        // Shorter than the climb itself, and far shorter than the climb and
        // its hold, which the lamps were on.
        expect(E.lights).toBeLessThan(apex.rise);
        expect(E.lights).toBeLessThan((apex.rise + E.hold) * 0.6);
        const heave = R.moments.find((m) => m.kind === 'heave').at * apex.rise;
        const back = lights + CONFIG.ambient.searchlights.turn + 0.1;
        const seen = { heave: false, lit: false, back: false };
        // Frame by frame to the end of its entrance, each thing checked as
        // its moment comes, whatever their order.
        while (sim.state.time < until + 0.1) {
            main.frame(1 / 60);
            s = main.getState();
            const t = sim.state.time;
            if (!seen.heave && apex.t >= heave) {
                // The heave: its tremor `heavier` times a plain one, at the least.
                seen.heave = true;
                expect(s.shake).toBeGreaterThanOrEqual(breachJolt(apex.range, apex.build.height, CONFIG.shake) * E.heavier * 0.95);
                expect(s.entrance.harder).toBe(R.moments.filter((m) => m.at * apex.rise <= apex.t + 1e-9).length);
            }
            // The lamps are full on it from a swing in, to `lights`...
            if (t > at + CONFIG.ambient.searchlights.turn + 0.1 && t < lights - 0.05) {
                seen.lit = true;
                expect(s.ambient.lean).toBe(1);
                expect(s.entrance).toMatchObject({ on: true, lit: true });
            }
            // ...and back on their sweep a swing later, the guns still on it.
            if (t > back && t < until - 0.05) {
                seen.back = true;
                expect(s.ambient.lean).toBe(0);
                expect(s.entrance).toMatchObject({ on: true, lit: false });
                expect(s.ambient.aimedAt).toBe(apex.id);
            }
        }
        expect(seen).toEqual({ heave: true, lit: true, back: true });
        expect(s.entrance.on).toBe(false);
        expect(s.ambient.lean).toBe(0);
        expect(s.entrance.harder).toBe(R.moments.length);
    });

    test('THE LAMPS LIGHT IT AND LOOK RIGHT (Steve\'s QA, 2026-11-27), every frame of its entrance: each beam ends ON the point it lights, no part of a beam goes into the field, and the point and the aim on it never jump', async () => {
        await boot();
        const L = CONFIG.ambient.searchlights;
        const ridge = CONFIG.world.ridge.top;
        const sim = main.__test__.sim();
        let last = null;
        let lastAims = null;
        let rose = 0;
        let before = [];
        let on = 0;
        let worst = 0;
        let lowest = Infinity;
        for (let frame = 0; frame < (E.lights + L.turn + 1) * 60; frame++) {
            main.frame(1 / 60);
            const s = main.getState();
            const point = s.ambient.lit;
            if (!point) continue;
            // The point it lights: its face, never under the floor, moving
            // as it rises and never jumping (the aim the guns use dropped 40
            // meters in a frame as it went from the head to the chest).
            expect(point[1]).toBeGreaterThanOrEqual(L.floor);
            // ...and on the face once that is over the floor. The point is the
            // face as last drawn (part way between two rule steps, its joints
            // turned part way), and the line is told it the frame after (as
            // the guns' aim always was): so near the face of one of the last
            // few rule steps, whichever way the head is heaving. A meter on a
            // face twenty across.
            const apex = apexOf();
            const placed = sim.placed(apex);
            const top = jointsOf(apex.build, placed.pose, placed.place).headTop;
            before = [...before, top].slice(-3);
            // (Only while the lamps are on it: after, the point they swing
            // back from is kept, and the face goes on rising.)
            if (s.entrance.lit && Math.min(...before.map((one) => one[1])) - L.face > L.floor + 1) {
                const off = Math.min(...before.map((one) => Math.hypot(point[0] - one[0], point[1] - (one[1] - L.face), point[2] - one[2])));
                expect(off).toBeLessThan(1);
                rose = Math.max(rose, point[1]);
            }
            if (last) worst = Math.max(worst, Math.hypot(point[0] - last[0], point[1] - last[1], point[2] - last[2]));
            last = point;
            const aims = s.ambient.beams.map((beam, i) => {
                const spot = L.spots[i];
                const lamp = [spot.x, ridge + L.lift, spot.z];
                const dir = [Math.sin(beam.yaw) * Math.cos(beam.pitch), Math.sin(beam.pitch), -Math.cos(beam.yaw) * Math.cos(beam.pitch)];
                // No part of the cone under the plain, along its whole length:
                // its lower edge, from the lamp to its far end.
                const near = L.radius[0] * beam.far / L.radius[1];
                for (let a = 0; a <= beam.length; a += 5) {
                    const r = near + (beam.far - near) * (a / beam.length);
                    lowest = Math.min(lowest, lamp[1] + dir[1] * a - r * Math.cos(beam.pitch));
                }
                if (s.ambient.lean === 1) {
                    // ON IT: the beam ends at the point it lights, tightened.
                    const end = lamp.map((v, k) => v + dir[k] * beam.length);
                    expect(Math.hypot(end[0] - point[0], end[1] - point[1], end[2] - point[2])).toBeLessThan(0.05);
                    expect(beam.far).toBeCloseTo(L.focus, 9);
                }
                return dir;
            });
            // On it, each lamp follows it smoothly: well under half a degree
            // a frame (the jump was over three).
            if (s.ambient.lean === 1 && lastAims) {
                aims.forEach((dir, i) => {
                    const turn = Math.acos(Math.min(1, dir[0] * lastAims[i][0] + dir[1] * lastAims[i][1] + dir[2] * lastAims[i][2]));
                    expect(turn).toBeLessThan(0.5 * DEG);
                });
                on += 1;
            }
            lastAims = s.ambient.lean === 1 ? aims : null;
        }
        // It was a real look: most of `lights` with the lamps full on it.
        expect(on).toBeGreaterThan((E.lights - L.turn - 0.5) * 60);
        expect(worst).toBeLessThan(1.5);
        expect(lowest).toBeGreaterThan(0);
        // And it followed the face up through its surge before the lamps
        // went back: most of the way to its full height.
        expect(rose).toBeGreaterThan(L.floor + 80);
        expect(sim.state.titans[0].kind).toBe('apex');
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
