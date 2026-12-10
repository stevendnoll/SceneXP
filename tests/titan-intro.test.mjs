// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The opening (www/titan/js/intro.js, TASKS T9a, PRD 14.1): about twelve and
 * a half seconds before the briefing, on every page load.
 *
 * Held here: the timeline itself (its beats, its captions, the gun coming
 * up, and a path that arrives at rest EXACTLY on the first frame of play on
 * any shape of screen); what each beat has in its frame, measured through a
 * real three.js camera on a wide screen and a phone held upright (the other
 * fight's titan climbing out, the towers coming down, the transport, the
 * place the dust lifts); the opening's own towers, which never stand again;
 * and the page: Skip and Escape and nothing else end it, calm never plays
 * it, Play again and Change difficulty never play it, and a screenshot
 * address can hold it.
 */
import { jest } from '@jest/globals';
import { loadRealThree } from './helpers/real-three.mjs';
import { installThree } from './helpers/three-stub.mjs';
import { installDom, flushAsync, fire } from './helpers/dom-stub.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const { introAt, curveAt, captionAmount, beatAt, aimAt, tremorBetween } = await import('../www/titan/js/intro.js');
const { fovFor, zoomedFov, aimCamera } = await import('../www/titan/js/stage.js');
const { openingTowers, doomed, ruined, standsAt, fallPlan, heightOf, towerBoxes } = await import('../www/titan/js/skyline.js');
const { createBouts, titanAt, jointsAt } = await import('../www/titan/js/farfight.js');
const { aircraftOf } = await import('../www/titan/js/ambient.js');
const { fallOf } = await import('../www/titan/js/motes.js');
const { laneOf } = await import('../www/titan/js/titans.js');
const { createCityView } = await import('../www/titan/js/cityview.js');

const I = CONFIG.intro;
const K = CONFIG.city.collapse;
const SEAT = [0, CONFIG.seat.eyeHeight, 0];
const STOP = I.keys.find((key) => key.stop);
const SHAPES = { wide: 16 / 9, tall: 9 / 19.5 };
const DEG = Math.PI / 180;
/** Every sixtieth of a second of the opening. */
const MOMENTS = Array.from({ length: Math.round(I.length * 60) + 1 }, (_, i) => i / 60);

describe('the timeline', () => {
    test('four beats in order, inside its length, and the keys in order of time', () => {
        expect(I.beats.map((beat) => beat.name)).toEqual(['city', 'flight', 'pushin', 'tremor']);
        for (let i = 1; i < I.beats.length; i++) expect(I.beats[i].from).toBeGreaterThan(I.beats[i - 1].from);
        expect(I.beats[0].from).toBe(0);
        expect(I.beats[I.beats.length - 1].from).toBeLessThan(I.length);
        for (const beat of I.beats) expect(beatAt(beat.from, I)).toBe(beat.name);
        expect(beatAt(I.length, I)).toBe('tremor');
        for (let i = 1; i < I.keys.length; i++) expect(I.keys[i].t).toBeGreaterThan(I.keys[i - 1].t);
        expect(I.keys[0].t).toBe(0);
        expect(I.keys[I.keys.length - 1].t).toBe(I.length);
        // About twelve and a half seconds (PRD 14.1).
        expect(I.length).toBeGreaterThanOrEqual(11);
        expect(I.length).toBeLessThanOrEqual(14);
    });

    test('THE CURVE PASSES THROUGH EVERY KEY, and holds the first and last beyond the ends', () => {
        for (const key of I.keys) {
            expect(curveAt(I.keys, key.t, (k) => k.eye)).toEqual(key.eye.map((v) => expect.closeTo(v, 9)));
            expect(curveAt(I.keys, key.t, (k) => k.look)).toEqual(key.look.map((v) => expect.closeTo(v, 9)));
        }
        expect(curveAt(I.keys, -5, (k) => k.eye)).toEqual(I.keys[0].eye);
        expect(curveAt(I.keys, I.length + 5, (k) => k.eye)).toEqual(I.keys[I.keys.length - 1].eye);
        // Held beyond the ends whatever the keys (the opening's own last
        // stretch is a hold anyway, so it cannot show this).
        const moving = [{ t: 0, v: [0] }, { t: 1, v: [4] }, { t: 2, v: [10] }];
        expect(curveAt(moving, 3, (k) => k.v)).toEqual([10]);
        expect(curveAt(moving, -1, (k) => k.v)).toEqual([0]);
        expect(curveAt(moving, 1, (k) => k.v)).toEqual([4]);
        // A curve, not a run of straight lines: between two keys it is not
        // simply their mix.
        const [a, b] = I.keys;
        const mid = curveAt(I.keys, (a.t + b.t) / 2, (k) => k.eye);
        expect(mid).not.toEqual(a.eye.map((v, i) => (v + b.eye[i]) / 2));
    });

    test('IT ENDS EXACTLY ON THE FIRST FRAME OF PLAY: the seat, aimed straight up the runway, through the game\'s own lens', () => {
        for (const t of MOMENTS.filter((m) => m >= STOP.t)) {
            const at = introAt(t, CONFIG);
            expect(at.eye).toEqual(SEAT);
            expect(at.yaw).toBe(0);
            expect(at.pitch).toBe(0);
            expect(at.zoom).toBe(1);
            expect(at.near).toBe(CONFIG.lens.near);
            expect(at.far).toBe(CONFIG.lens.far);
            expect(at.away).toBe(0);
        }
        // The game's own lens on every shape: the stage draws play through
        // zoomedFov(fovFor(aspect), 1) (stage.js resize), and so does this,
        // to the last bit, within a hair of fovFor itself.
        for (const aspect of Object.values(SHAPES)) {
            const lens = fovFor(aspect, CONFIG.lens);
            expect(zoomedFov(lens, introAt(I.length, CONFIG).zoom)).toBe(zoomedFov(lens, 1));
            expect(zoomedFov(lens, 1)).toBeCloseTo(lens, 9);
        }
        expect(introAt(I.length, CONFIG).done).toBe(true);
        expect(introAt(I.length - 0.01, CONFIG).done).toBe(false);
    });

    test('IT ARRIVES AT REST: closing on the seat every frame of the last second, and slowing to nothing', () => {
        let last = Infinity;
        let lastSpeed = Infinity;
        for (let t = STOP.t - 1; t <= STOP.t + 1e-9; t += 1 / 60) {
            const at = introAt(t, CONFIG);
            const gap = Math.hypot(...at.eye.map((v, i) => v - SEAT[i]));
            expect(gap).toBeLessThanOrEqual(last + 1e-9);
            last = gap;
        }
        for (let t = STOP.t - 0.3; t < STOP.t; t += 1 / 60) {
            const a = introAt(t, CONFIG).eye;
            const b = introAt(t + 1 / 60, CONFIG).eye;
            const speed = Math.hypot(...a.map((v, i) => b[i] - v)) * 60;
            expect(speed).toBeLessThanOrEqual(lastSpeed + 1e-6);
            lastSpeed = speed;
        }
        // Its last sixtieth of a second covers a couple of centimeters.
        expect(lastSpeed).toBeLessThan(2);
    });

    test('a path that can be watched: never under the seat\'s own height, never faster than a jet, and never whipping round', () => {
        let before = introAt(0, CONFIG);
        let fastest = 0;
        let turning = 0;
        for (const t of MOMENTS.slice(1)) {
            const at = introAt(t, CONFIG);
            expect(at.eye[1]).toBeGreaterThanOrEqual(CONFIG.seat.eyeHeight - 1e-9);
            fastest = Math.max(fastest, Math.hypot(...at.eye.map((v, i) => v - before.eye[i])) * 60);
            const d = (a) => [Math.sin(a.yaw) * Math.cos(a.pitch), Math.sin(a.pitch), -Math.cos(a.yaw) * Math.cos(a.pitch)];
            const [p, q] = [d(before), d(at)];
            turning = Math.max(turning, Math.acos(Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])) * 60 / DEG);
            // The lens never jumps either.
            expect(Math.abs(at.zoom - before.zoom)).toBeLessThan(0.05);
            before = at;
        }
        expect(fastest).toBeLessThan(250);
        expect(turning).toBeLessThan(30);
    });

    test('the aim is the one the game uses: yaw to the right, pitch up', () => {
        expect(aimAt([0, 0, 0], [0, 0, -10])).toEqual({ yaw: 0, pitch: 0 });
        expect(aimAt([0, 0, 0], [10, 0, 0]).yaw).toBeCloseTo(Math.PI / 2, 12);
        expect(aimAt([0, 0, 0], [0, 10, -10]).pitch).toBeCloseTo(Math.PI / 4, 12);
    });

    test('AWAY FROM THE SEAT its planes are its own: far enough for the ridges from wherever it is, and no nearer than the game\'s', () => {
        const ridges = Math.max(...CONFIG.backdrop.hills.ridges.map((ridge) => ridge.range));
        for (const t of MOMENTS) {
            const at = introAt(t, CONFIG);
            expect(at.near).toBeGreaterThanOrEqual(CONFIG.lens.near);
            expect(at.near).toBeLessThanOrEqual(I.near);
            const off = Math.hypot(at.eye[0], at.eye[2]);
            if (at.away === 1) expect(at.far).toBeGreaterThan(ridges + off);
        }
        // Anything within a near plane of the camera is cut: while the near
        // plane is pushed out, the camera is far from anything that close.
        expect(I.near).toBeLessThan(I.away / 4);
        // The city and the flight are seen from far off, wholly with the
        // opening's own planes.
        const pushin = I.beats.find((beat) => beat.name === 'pushin').from;
        for (const t of MOMENTS.filter((m) => m < pushin)) expect([t, introAt(t, CONFIG).away]).toEqual([t, 1]);
    });

    test('TWO CAPTIONS, never at once, each read in full, and the second up when the seat shudders', () => {
        expect(I.captions).toHaveLength(2);
        const [first, second] = I.captions;
        expect(first.to).toBeLessThanOrEqual(second.from);
        for (const caption of I.captions) {
            expect(captionAmount(caption, (caption.from + caption.to) / 2)).toBe(1);
            // In and out by its fade: never a cut.
            expect(captionAmount(caption, caption.from + caption.fade * 0.1)).toBeLessThan(0.1);
            expect(captionAmount(caption, caption.to - caption.fade * 0.1)).toBeLessThan(0.1);
            expect(captionAmount(caption, caption.from - 0.01)).toBe(0);
            expect(captionAmount(caption, caption.to + 0.01)).toBe(0);
            // Long enough to read: a second for every five words, and more.
            expect(caption.to - caption.from - caption.fade).toBeGreaterThan(caption.text.split(' ').length / 5);
            // The house style: no em dashes, no semicolons.
            expect(caption.text).not.toMatch(/[—;]/);
        }
        expect(captionAmount(second, I.tremor)).toBe(1);
        // The city is said to be empty (PRD 7.2.10), and the line is the job.
        expect(first.text).toMatch(/empty/);
        expect(second.text).toMatch(/Hold the line/);
        for (const t of MOMENTS) {
            const up = introAt(t, CONFIG).captions.filter((caption) => caption.amount > 0);
            expect(up.length).toBeLessThanOrEqual(1);
        }
    });

    test('THE GUN COMES UP ONLY AS THE CAMERA SETTLES: none while it is away, all of it before the tremor', () => {
        for (const t of MOMENTS) {
            const at = introAt(t, CONFIG);
            if (at.away === 1) expect(at.gun).toBe(0);
        }
        expect(introAt(I.gun[0], CONFIG).gun).toBe(0);
        expect(introAt(I.gun[1], CONFIG).gun).toBe(1);
        expect(I.gun[1]).toBeLessThan(I.tremor);
        expect(introAt(I.tremor, CONFIG).away).toBe(0);
        expect(I.drop).toBeGreaterThan(0.3);
    });

    test('the seat shudders once, in the last beat', () => {
        expect(beatAt(I.tremor, I)).toBe('tremor');
        let count = 0;
        for (let i = 1; i < MOMENTS.length; i++) if (tremorBetween(MOMENTS[i - 1], MOMENTS[i], I)) count += 1;
        expect(count).toBe(1);
        expect(tremorBetween(0, I.tremor - 0.01, I)).toBe(false);
        expect(tremorBetween(I.tremor, I.length, I)).toBe(false);
        // Felt, and for long enough to be seen (a jolt drains at `decay`
        // a second), and no more than a footfall at the line.
        expect(I.shake / CONFIG.shake.decay).toBeGreaterThan(0.2);
        expect(I.shake).toBeLessThanOrEqual(CONFIG.shake.footfall.amount);
    });
});

describe('WHAT EACH BEAT HAS IN ITS FRAME, through a real camera, on a wide screen and a phone held upright', () => {
    let THREE;
    beforeAll(async () => {
        THREE = await loadRealThree();
    });

    /** Where a point lands in the frame at `t`: x and y from -1 to 1, and
     *  whether it is in front of the camera. */
    function seen(t, aspect, point) {
        const at = introAt(t, CONFIG);
        const camera = new THREE.PerspectiveCamera(zoomedFov(fovFor(aspect, CONFIG.lens), at.zoom), aspect, at.near, at.far);
        camera.position.set(at.eye[0], at.eye[1], at.eye[2]);
        camera.rotation.order = 'YXZ';
        aimCamera(camera, at.yaw, at.pitch);
        camera.updateMatrixWorld(true);
        camera.updateProjectionMatrix();
        const v = new THREE.Vector3(point[0], point[1], point[2]).project(camera);
        return { x: v.x, y: v.y, front: v.z > -1 && v.z < 1 };
    }
    const inside = (p, margin = 0.9) => p.front && Math.abs(p.x) <= margin && Math.abs(p.y) <= margin;
    const city = I.beats.find((beat) => beat.name === 'city');
    const flight = I.beats.find((beat) => beat.name === 'flight');
    const cityMoments = MOMENTS.filter((t) => t >= city.from && t < flight.from);

    test('A LONG LENS ON THE CITY: the other fight\'s titan, as it comes out of the ground, stands over an eighth of the frame tall on both shapes, and the transport crosses a tenth of it', () => {
        const bouts = createBouts(CONFIG);
        const bout = bouts.at(I.clock);
        // Its top, and the ground it climbs out of, as drawn.
        const extent = (t) => {
            const titan = titanAt(bout, I.clock + t - bout.at, CONFIG);
            const joints = jointsAt(bout, titan);
            const top = Math.max(...Object.values(joints).filter(Array.isArray).map((p) => p[1])) + bout.ground;
            return { foot: [titan.place.x, bout.ground, titan.place.z], top: [titan.place.x, top, titan.place.z] };
        };
        for (const [shape, aspect] of Object.entries(SHAPES)) {
            let most = 0;
            for (let t = 3; t <= 4.5; t += 0.1) {
                const { foot, top } = extent(t);
                const a = seen(t, aspect, foot);
                const b = seen(t, aspect, top);
                // A frame is 2 tall, from -1 to 1.
                if (inside(a, 1)) most = Math.max(most, (b.y - a.y) / 2);
            }
            expect([shape, most > 1 / 8]).toEqual([shape, true]);
        }
        const middle = flight.from + 1;
        const [plane] = aircraftOf({ kind: 'transport', at: 0 }, middle, CONFIG.ambient.pieces);
        const length = CONFIG.ambient.aircraft.transport[0].size[2] * CONFIG.ambient.pieces.transport.scale;
        const nose = [plane.point[0] - Math.sin(plane.heading) * length / 2, plane.point[1], plane.point[2] - Math.cos(plane.heading) * length / 2];
        const tail = [plane.point[0] + Math.sin(plane.heading) * length / 2, plane.point[1], plane.point[2] + Math.cos(plane.heading) * length / 2];
        const a = seen(middle, SHAPES.wide, nose);
        const b = seen(middle, SHAPES.wide, tail);
        expect(Math.abs(a.x - b.x) / 2).toBeGreaterThan(0.1);
    });

    test('THE CITY FALLS: the other fight\'s titan climbs out of the ground in the middle of the frame, on both shapes', () => {
        const bouts = createBouts(CONFIG);
        const bout = bouts.at(I.clock);
        // The first bout, under way, in the first arena.
        expect(bout.k).toBe(0);
        expect(bout.arena).toBe(CONFIG.farfight.arenas[0]);
        const climbing = titanAt(bout, I.clock - bout.at, CONFIG);
        expect(climbing.phase).toBe('rise');
        // Out of the ground and fought over before the beat is done.
        const later = titanAt(bout, I.clock + flight.from - bout.at, CONFIG);
        expect(later.out).toBe(true);
        for (const [shape, aspect] of Object.entries(SHAPES)) {
            for (const t of cityMoments) {
                const titan = titanAt(bout, I.clock + t - bout.at, CONFIG);
                const p = seen(t, aspect, [titan.place.x, titan.place.y, titan.place.z]);
                expect([shape, t, inside(p, 0.6)]).toEqual([shape, t, true]);
            }
        }
    });

    test('TWO TOWERS COME DOWN BEHIND IT, the first breaking after the opening begins: each break, its tipping top and its crushing front in the wide frame, and the first\'s on a phone too', () => {
        const towers = openingTowers(CONFIG);
        const O = K.opening;
        // The first breaks once the opening is under way, so the break is
        // seen, and both are down before the camera leaves the city.
        expect(O.at[0]).toBeGreaterThan(0);
        towers.forEach((tower, i) => expect(O.at[i] + O.seconds).toBeLessThanOrEqual(flight.from + 3.5));
        towers.forEach((tower, i) => {
            const plan = fallPlan(tower, K, O.seconds);
            const shapes = i === 0 ? Object.entries(SHAPES) : [['wide', SHAPES.wide]];
            for (let t = O.at[i]; t <= Math.min(O.at[i] + O.seconds * 0.8, flight.from + 2); t += 0.25) {
                const after = t - O.at[i];
                for (const [shape, aspect] of shapes) {
                    const front = seen(t, aspect, [tower.x, plan.topAt(after), tower.z]);
                    const broken = seen(t, aspect, [tower.x, plan.breakAt, tower.z]);
                    expect([i, shape, t, inside(front), inside(broken)]).toEqual([i, shape, t, true, true]);
                }
            }
        });
    });

    test('THE LAST FLIGHT: the transport every run sends crosses the frame for a second and more on a wide screen, and is seen on a phone', () => {
        const piece = { kind: 'transport', at: 0 };
        const span = { wide: 0, tall: 0 };
        for (const t of MOMENTS) {
            const [plane] = aircraftOf(piece, t, CONFIG.ambient.pieces);
            if (!plane) continue;
            for (const [shape, aspect] of Object.entries(SHAPES)) {
                if (inside(seen(t, aspect, plane.point))) span[shape] += 1 / 60;
            }
        }
        expect(span.wide).toBeGreaterThan(1.5);
        expect(span.tall).toBeGreaterThan(0.4);
        // And it is near enough to be an aircraft, not a speck: under half
        // a kilometer from the camera at the middle of its beat.
        const t = (flight.from + I.beats[2].from) / 2;
        const [plane] = aircraftOf(piece, t, CONFIG.ambient.pieces);
        expect(Math.hypot(...plane.point.map((v, k) => v - introAt(t, CONFIG).eye[k]))).toBeLessThan(500);
    });

    test('THE TREMOR: the dust lifts where the first titan of every difficulty climbs out, in the frame on both shapes', () => {
        const D = I.dust;
        for (const level of ['easy', 'medium', 'hard']) expect(CONFIG.waves[level][0]).toMatchObject({ kind: D.kind, lane: D.lane });
        const lane = laneOf(D.kind, D.lane, CONFIG);
        for (const aspect of Object.values(SHAPES)) {
            expect(inside(seen(I.tremor, aspect, [lane.from.x, 20, lane.from.z]), 0.5)).toBe(true);
        }
        expect(['crack', 'slam', 'heave']).toContain(D.moment);
    });
});

describe('THE OPENING\'S OWN TOWERS', () => {
    const towers = openingTowers(CONFIG);

    test('two of them, tall, able to fall as a run\'s do, near the place asked for, and NONE OF A RUN\'S', () => {
        expect(towers).toHaveLength(K.opening.count);
        expect(K.opening.at).toHaveLength(K.opening.count);
        const runs = new Set(doomed(CONFIG).map((tower) => tower.index));
        const all = ruined(CONFIG);
        for (const tower of towers) {
            expect(runs.has(tower.index)).toBe(false);
            expect(all[tower.index]).toMatchObject({ x: tower.x, z: tower.z, stands: tower.stands });
            expect(tower.stands).toBeGreaterThanOrEqual(K.least);
            expect(tower.burning).toBe(false);
            expect(tower.state).not.toBe('fallen');
            expect(Math.hypot(tower.x - K.opening.near[0], tower.z - K.opening.near[1])).toBeLessThanOrEqual(K.opening.within);
        }
        // Tallest first, and the same every time.
        expect(towers[0].stands).toBeGreaterThanOrEqual(towers[1].stands);
        expect(openingTowers(CONFIG)).toEqual(towers);
        // Taller than the titan they fall behind.
        expect(towers[1].stands).toBeGreaterThan(CONFIG.titans.kinds[CONFIG.farfight.kind].height);
    });

    test('A WIDER NET KEEPS THE SAME RULES: asked for many over the whole city, none is a run\'s, burning, fallen, short or out of reach', () => {
        const wide = { ...CONFIG, city: { ...CONFIG.city, collapse: { ...K, opening: { ...K.opening, count: 60, near: [0, -1200], within: 900 } } } };
        const many = openingTowers(wide);
        expect(many.length).toBeGreaterThan(20);
        const runs = new Set(doomed(CONFIG).map((tower) => tower.index));
        // The net reaches every kind it must refuse.
        const near = ruined(CONFIG).map((tower, index) => ({ ...tower, index })).filter((tower) => Math.hypot(tower.x, tower.z + 1200) <= 900);
        expect(near.some((tower) => runs.has(tower.index))).toBe(true);
        expect(near.some((tower) => tower.burning)).toBe(true);
        expect(near.some((tower) => tower.stands < K.least && !tower.burning && tower.state !== 'fallen')).toBe(true);
        for (const tower of many) {
            expect(runs.has(tower.index)).toBe(false);
            expect(tower.burning).toBe(false);
            expect(tower.state).not.toBe('fallen');
            expect(tower.stands).toBeGreaterThanOrEqual(K.least);
            expect(Math.hypot(tower.x, tower.z + 1200)).toBeLessThanOrEqual(900);
        }
        for (let i = 1; i < many.length; i++) expect(many[i].stands).toBeLessThanOrEqual(many[i - 1].stands);
    });

    describe('as they are drawn, on real three.js', () => {
        let THREE;
        beforeAll(async () => {
            THREE = await loadRealThree();
            globalThis.THREE = THREE;
        });
        afterAll(() => { delete globalThis.THREE; });

        const topOf = (view, tower) => {
            const corners = view.city.geometry.getAttribute('position');
            const { from, to } = view.city.userData.spans[tower.index];
            let high = -Infinity;
            for (let i = from + 1; i < to; i += 3) high = Math.max(high, corners.array[i]);
            return high;
        };

        test('one comes down by the same curve as a run\'s, from a moment that may be before now, and A NEW RUN LEAVES IT DOWN', () => {
            const view = createCityView(new THREE.Scene(), CONFIG);
            expect(view.opening.map((tower) => tower.index)).toEqual(towers.map((tower) => tower.index));
            const [tower] = view.opening;
            const tall = topOf(view, tower);
            view.update(8);
            // Begun two and a half seconds ago.
            expect(view.fallFor(tower, -2.5)).toBe(tower);
            expect(view.fallFor(tower, 0)).toBeNull();
            // On its own seconds, the opening's (quicker than a run's): by
            // now well into its fall, and crushed to below where it stood.
            view.update(8 + K.opening.seconds * 0.8 - 2.5);
            const full = heightOf(towerBoxes(tower), tower.base);
            const front = tower.base + full * standsAt(0.8, K);
            expect(topOf(view, tower)).toBeLessThan(tall - 20);
            expect(topOf(view, tower)).toBeGreaterThan(front - 15);
            expect(view.state().opening).toEqual({ falling: 1, fallen: 0 });
            const stump = tower.base + full * K.stump;
            view.update(8 + K.opening.seconds);
            expect(topOf(view, tower)).toBeCloseTo(stump, 3);
            expect(view.state().opening).toEqual({ falling: 0, fallen: 1 });
            expect(K.opening.seconds).toBeLessThan(K.seconds);
            // A run's tower is not one of them, nor is it touched.
            expect(view.fallFor(view.fated[0], 0)).toBeNull();
            view.reset();
            expect(topOf(view, tower)).toBeCloseTo(stump, 3);
            expect(view.state().opening.fallen).toBe(1);
            // And a run's towers are all still its own to bring down.
            for (let i = 0; i < K.count; i++) expect(view.topple(0)).not.toBeNull();
        });

        test('SETTLED, every one is down at once, and stays down', () => {
            const view = createCityView(new THREE.Scene(), CONFIG);
            view.settle();
            view.opening.forEach((tower) => {
                expect(topOf(view, tower)).toBeCloseTo(tower.base + heightOf(towerBoxes(tower), tower.base) * K.stump, 3);
            });
            expect(view.state().opening).toEqual({ falling: 0, fallen: K.opening.count });
            view.update(100);
            view.reset();
            view.settle();
            expect(view.state().opening.fallen).toBe(K.opening.count);
            expect(view.fallFor(view.opening[0], 0)).toBeNull();
        });
    });
});

describe('the opening on the page', () => {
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

    async function boot({ hostname = 'www.scenexp.com', search = '', reduced = false, stored = {} } = {}) {
        installThree();
        dom = installDom();
        Object.assign(dom.windowStub.location, { hostname, search });
        dom.windowStub.matchMedia = (media) => ({ media, matches: reduced && /reduced-motion/.test(media) });
        for (const [key, value] of Object.entries(stored)) globalThis.localStorage.setItem(key, value);
        jest.resetModules();
        main = await import('../www/titan/js/main.js');
        await flushAsync(40);
        return main;
    }

    const CARDS = ['briefing', 'pause', 'settings', 'end'];
    const cardsUp = () => CARDS.filter((card) => !dom.el(`${card}-card`).classList.contains('hidden'));
    const shown = (id) => dom.el(id).classList.contains('visible');
    const key = (code, target = dom.documentStub.body) => fire(dom.documentStub, 'keydown', { code, target, preventDefault() {} });
    /** Play the opening on to `t` seconds in, a sixtieth at a time (and
     *  never more frames than that many seconds' worth, so an opening
     *  that will not end fails rather than hangs). */
    const playTo = (t) => {
        for (let i = 0; i < Math.ceil(t * 60) + 2; i++) {
            if (!main.getState().intro || main.getState().intro.t >= t - 1e-9) return;
            main.frame(1 / 60);
        }
    };

    test('A VISITOR\'S PAGE OPENS ON IT: no card, nothing of the HUD, and the Skip button up and focused', async () => {
        await boot();
        expect(main.getState()).toMatchObject({ phase: 'intro', card: null, run: null });
        expect(main.getState().intro).toMatchObject({ t: 0, beat: 'city', held: false });
        expect(cardsUp()).toEqual([]);
        for (const id of ['game-hud', 'fire-btn', 'pause-btn', 'sound-btn']) expect([id, shown(id)]).toEqual([id, false]);
        expect(shown('skip-intro-btn')).toBe(true);
        expect(dom.documentStub.activeElement).toBe(dom.el('skip-intro-btn'));
        // The setting's clock is put where the opening wants it.
        expect(main.getState().sceneTime).toBe(I.clock);
    });

    test('THE CITY\'S TITAN IS ALREADY IN BROKEN GROUND AND ITS OWN DUST at the first frame (Steve\'s look at the opening: the ground was "plain and flat")', async () => {
        await boot();
        const before = main.getState().motes.emitted;
        main.frame(1 / 60);
        expect(main.getState().farFight.breaches).toMatchObject({ open: 1 });
        // The dust a climb that far along has rolled out, put back at once.
        const climbed = I.clock - CONFIG.farfight.first;
        expect(main.getState().motes.emitted - before).toBeGreaterThanOrEqual(Math.floor(climbed / CONFIG.motes.breach.every));
    });

    test('each caption is shown at its moment and HANDED TO A SCREEN READER ONCE', async () => {
        await boot();
        expect(shown('intro-caption')).toBe(false);
        playTo(1.5);
        expect(shown('intro-caption')).toBe(true);
        expect(dom.el('intro-caption-line').textContent).toBe(I.captions[0].text);
        expect(dom.el('intro-announce').textContent).toBe(I.captions[0].text);
        dom.el('intro-announce').textContent = '';
        playTo(3);
        expect(dom.el('intro-announce').textContent).toBe('');
        playTo((I.captions[0].to + I.captions[1].from) / 2);
        expect(shown('intro-caption')).toBe(false);
        playTo(I.captions[1].from + 1);
        expect(dom.el('intro-caption-line').textContent).toBe(I.captions[1].text);
        expect(dom.el('intro-announce').textContent).toBe(I.captions[1].text);
    });

    test('ITS TOWERS COME DOWN AT THEIR MOMENTS, while it plays, and not only when it ends', async () => {
        await boot();
        const doneAt = K.opening.at.map((at) => at + K.opening.seconds);
        playTo(Math.min(...doneAt) - 0.3);
        expect(main.getState().city.opening.fallen).toBe(0);
        expect(main.getState().city.opening.falling).toBe(K.opening.count);
        playTo(Math.min(...doneAt) + 0.3);
        expect(main.getState().city.opening.fallen).toBe(1);
        playTo(Math.max(...doneAt) + 0.3);
        expect(main.getState().city.opening.fallen).toBe(K.opening.count);
        expect(main.getState().phase).toBe('intro');
    });

    test('THE FIRST TOWER BREAKS IN FRONT OF THE VISITOR, AND THROWS ALL OF ITS FALL: its dust, its pieces and its embers, laid out over its seconds', async () => {
        await boot();
        const O = K.opening;
        playTo(O.at[0] - 0.05);
        const before = main.getState().motes.emitted;
        playTo(O.at[0] + 0.05);
        const [hero] = openingTowers(CONFIG);
        const thrown = fallOf(fallPlan(hero, K, O.seconds), 1, CONFIG.motes.fall).reduce((sum, group) => sum + group.list.length, 0);
        expect(main.getState().motes.emitted - before).toBeGreaterThanOrEqual(thrown);
        expect(main.getState().city.opening.falling).toBe(1);
    });

    test('THE TREMOR: the seat is shaken, the shake dies away, and dust goes up far out', async () => {
        await boot();
        playTo(I.tremor - 0.05);
        expect(main.getState().shake).toBe(0);
        const before = main.getState().motes.emitted;
        playTo(I.tremor + 0.05);
        const shaken = main.getState().shake;
        expect(shaken).toBeGreaterThan(I.shake * 0.7);
        expect(main.getState().motes.emitted).toBeGreaterThan(before);
        playTo(I.tremor + 0.15);
        expect(main.getState().shake).toBeLessThan(shaken);
        expect(main.getState().shake).toBeGreaterThan(0);
    });

    test('PLAYED THROUGH, the briefing fades in over the seat with its button focused, and the towers are down', async () => {
        await boot();
        playTo(I.length + 0.1);
        expect(main.getState()).toMatchObject({ phase: 'briefing', card: 'briefing', intro: null, skipped: false, stopped: false });
        expect(cardsUp()).toEqual(['briefing']);
        expect(dom.el('briefing-card').classList.contains('arriving')).toBe(true);
        expect(dom.documentStub.activeElement).toBe(dom.el('start-btn'));
        expect(shown('skip-intro-btn')).toBe(false);
        expect(shown('intro-caption')).toBe(false);
        expect(main.getState().city.opening.fallen).toBe(K.opening.count);
        // The briefing only fades in when the opening hands over to it.
        dom.el('briefing-settings-btn').click();
        dom.el('settings-done-btn').click();
        expect(dom.el('briefing-card').classList.contains('arriving')).toBe(false);
    });

    test('SKIP, AT ANY MOMENT, lands on the same briefing, with the towers down', async () => {
        for (const t of [0, 2, 7, 11]) {
            await boot();
            playTo(t);
            dom.el('skip-intro-btn').click();
            expect([t, main.getState().phase, main.getState().card, main.getState().skipped]).toEqual([t, 'briefing', 'briefing', true]);
            expect(main.getState().city.opening.fallen).toBe(K.opening.count);
            expect(dom.documentStub.activeElement).toBe(dom.el('start-btn'));
            expect(shown('skip-intro-btn')).toBe(false);
            dom.uninstall();
            dom = null;
        }
    });

    test('ESCAPE SKIPS IT TOO, and nothing else does: not P, not Space on the page, not a tap on the view', async () => {
        await boot();
        playTo(1);
        key('KeyP');
        key('Space');
        fire(dom.el('game-canvas'), 'pointerdown', { pointerId: 1, pointerType: 'touch', clientX: 100, clientY: 100, button: 0, preventDefault() {} });
        fire(dom.el('game-canvas'), 'pointerup', { pointerId: 1, pointerType: 'touch', clientX: 100, clientY: 100, button: 0, preventDefault() {} });
        expect(main.getState().phase).toBe('intro');
        key('Escape');
        expect(main.getState()).toMatchObject({ phase: 'briefing', card: 'briefing', skipped: true });
        // And Escape on the briefing does nothing it did not do before.
        key('Escape');
        expect(main.getState()).toMatchObject({ phase: 'briefing', card: 'briefing' });
    });

    test('NEVER UNDER REDUCED MOTION, nor with calmer effects: the briefing at once, the towers down, the clock where the opening would have left it', async () => {
        await boot({ reduced: true });
        expect(main.getState()).toMatchObject({ phase: 'briefing', card: 'briefing', intro: null });
        expect(main.getState().city.opening.fallen).toBe(K.opening.count);
        expect(main.getState().sceneTime).toBe(I.clock + I.length);
        expect(shown('skip-intro-btn')).toBe(false);
        dom.uninstall();
        await boot({ stored: { [CONFIG.storage.settings]: JSON.stringify({ calm: true }) } });
        expect(main.getState()).toMatchObject({ phase: 'briefing', card: 'briefing', intro: null, calm: true });
    });

    test('NEVER ON PLAY AGAIN OR CHANGE DIFFICULTY, and a run keeps the opening\'s towers down', async () => {
        await boot();
        dom.el('skip-intro-btn').click();
        dom.el('start-btn').click();
        expect(main.getState().phase).toBe('playing');
        expect(main.getState().city.opening.fallen).toBe(K.opening.count);
        for (let i = 0; i < 30; i++) main.frame(1 / 60);
        dom.el('pause-btn').click();
        dom.el('pause-level-btn').click();
        expect(main.getState()).toMatchObject({ phase: 'briefing', card: 'briefing', intro: null });
        dom.el('start-btn').click();
        dom.el('pause-btn').click();
        dom.el('restart-btn').click();
        expect(main.getState()).toMatchObject({ phase: 'playing', intro: null });
        expect(main.getState().city.opening.fallen).toBe(K.opening.count);
        // A second Skip, long after, does nothing at all.
        main.__test__.endIntro({ skipped: true });
        expect(main.getState().phase).toBe('playing');
    });

    describe('on a local server', () => {
        test('?intro=6 HOLDS IT THERE, with everything stopped, until Skip lets it go', async () => {
            await boot({ hostname: 'localhost', search: '?intro=6' });
            const held = main.getState();
            expect(held).toMatchObject({ phase: 'intro', stopped: true });
            expect(held.intro.t).toBeCloseTo(6, 1);
            expect(held.intro).toMatchObject({ held: true, beat: 'flight' });
            for (let i = 0; i < 60; i++) main.frame(1 / 60);
            expect(main.getState().intro.t).toBe(held.intro.t);
            expect(main.getState().sceneTime).toBe(held.sceneTime);
            dom.el('skip-intro-btn').click();
            expect(main.getState()).toMatchObject({ phase: 'briefing', card: 'briefing', stopped: false });
        });

        test('?intro=off is the briefing at once, and an address that opens on something else skips it and keeps its own clock', async () => {
            await boot({ hostname: 'localhost', search: '?intro=off' });
            expect(main.getState()).toMatchObject({ phase: 'briefing', intro: null, sceneTime: I.clock + I.length });
            dom.uninstall();
            await boot({ hostname: 'localhost', search: '?yaw=-30' });
            expect(main.getState()).toMatchObject({ phase: 'briefing', intro: null });
            expect(main.getState().sceneTime).toBeLessThan(I.clock);
            expect(main.getState().city.opening.fallen).toBe(K.opening.count);
            dom.uninstall();
            // ?intro plays it whatever else is asked, calm included.
            await boot({ hostname: 'localhost', search: '?intro&yaw=-30', reduced: true });
            expect(main.getState()).toMatchObject({ phase: 'intro' });
        });

        test('A RUN OPENED PART WAY IN (?t=30) FINDS THE OPENING\'S TOWERS DOWN, as a visitor\'s does', async () => {
            await boot({ hostname: 'localhost', search: '?t=30' });
            expect(main.getState()).toMatchObject({ phase: 'playing', intro: null });
            expect(main.getState().city.opening.fallen).toBe(K.opening.count);
        });

        test('NOT FROM THE PUBLIC SITE: ?intro=6 there is a visitor\'s opening, played from the start', async () => {
            await boot({ hostname: 'www.scenexp.com', search: '?intro=6' });
            expect(main.getState()).toMatchObject({ phase: 'intro', stopped: false });
            expect(main.getState().intro).toMatchObject({ t: 0, held: false });
        });
    });
});
