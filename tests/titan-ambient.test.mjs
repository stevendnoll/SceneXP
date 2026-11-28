// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The background (www/titan/js/ambient.js, and ambientview.js which draws
 * it): the neighboring guns, the rockets, the aircraft, the wreckage and
 * the embers.
 *
 * "THE GAME SHOULD NEVER FEEL STILL" IS HALF OF IT. The other half is the
 * manners (PRD 7.3), and those are what this suite is for, because a
 * background that breaks one of them makes a worse game and nothing on the
 * screen would say so:
 *
 *   - it decides nothing, and is not even handed anything it could change;
 *   - no set piece begins while a titan is coming through the fog, or round
 *     an air strike's landing, and each is over inside eight seconds;
 *   - it keeps to the sky and the bay, clear of every titan's head;
 *   - its tracers are not the visitor's;
 *   - one strength scales all of it, down to nothing.
 */
import { readFile } from 'node:fs/promises';
import { loadRealThree } from './helpers/real-three.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const {
    strengthOf, hushed, createAmbient, lengthOf, drawPiece, stepAmbient, arcAt, rocketAt, aircraftOf, wreckageAt,
    gunTarget, aimTo, turnToward, roundsBy, roundTo, gunPoint, emberSpots, emberPositions, blowOf, lightShare,
    recoilAt, sandbagSpots, puffsBy, arcLength, puffAt, puffsOf, flameAt, beamAim, beamShare, radarTurn, windsockAt,
    createGulls, stepGulls, gullAt, beamWidth, beamOn, beamReach, lightPoint
} = await import('../www/titan/js/ambient.js');
const { onSpit, laneAside } = await import('../www/titan/js/world.js');
const { createAmbientView } = await import('../www/titan/js/ambientview.js');
const { createMoteView } = await import('../www/titan/js/moteview.js');
const { isLand, landHalf } = await import('../www/titan/js/world.js');
const { seeded, wheelSite } = await import('../www/titan/js/skyline.js');
const { buildOf } = await import('../www/titan/js/rig.js');
const { createTitan } = await import('../www/titan/js/titans.js');
const { buildScene, fovFor, aimCamera } = await import('../www/titan/js/stage.js');

const DEG = Math.PI / 180;
const A = CONFIG.ambient;
const P = A.pieces;
const HZ = 60;

/** Every set piece a run of `seconds` begins, with `at(time)` saying what
 *  the run is doing: `{ hush, strikeAt, strength }`. */
function schedule(seconds, at = () => ({ hush: false, strength: 1 }), step = 1 / HZ) {
    const state = createAmbient(A);
    const begun = [];
    for (let time = 0; time <= seconds; time += step) {
        for (const piece of stepAmbient(state, { time, ...at(time) }, CONFIG)) begun.push(piece);
    }
    return begun;
}

describe('how much of it there is', () => {
    test('one strength, by name: off is nothing and high is all of it', () => {
        expect(strengthOf('off', {}, A)).toBe(0);
        expect(strengthOf('high', {}, A)).toBe(1);
        expect(strengthOf('low', {}, A)).toBeLessThan(strengthOf('mid', {}, A));
        expect(strengthOf('mid', {}, A)).toBeLessThan(strengthOf('high', {}, A));
        expect(strengthOf('low', {}, A)).toBeGreaterThan(0);
    });

    test('nobody asked: a desktop starts in the middle and a phone starts low', () => {
        expect(strengthOf(null, {}, A)).toBe(A.strengths.mid);
        expect(strengthOf(null, { mobile: true }, A)).toBe(A.strengths.low);
        expect(strengthOf(undefined, { mobile: true }, A)).toBe(A.strengths.low);
        // A name nobody defined is nobody asking.
        expect(strengthOf('loudest', {}, A)).toBe(A.strengths.mid);
        expect(strengthOf('constructor', {}, A)).toBe(A.strengths.mid);
        // Asked for by name, a phone gets what was asked for.
        expect(strengthOf('high', { mobile: true }, A)).toBe(1);
    });

    test('WITH CALMER EFFECTS IT THINS TO A FRACTION, whatever it would have been', () => {
        expect(strengthOf(null, { calm: true }, A)).toBeCloseTo(A.strengths.mid * A.calm, 12);
        expect(strengthOf('high', { calm: true }, A)).toBeCloseTo(A.calm, 12);
        expect(strengthOf('off', { calm: true }, A)).toBe(0);
        expect(A.calm).toBeLessThan(0.5);
        expect(A.calm).toBeGreaterThan(0);
    });
});

describe('the hush', () => {
    const titan = (stage, living = true) => ({ stage, living, range: 0, chest: [0, 0, 0] });

    test('A TITAN COMING THROUGH THE FOG HUSHES THE BACKGROUND: hidden or only lights, and still alive', () => {
        expect(hushed([titan('hidden')])).toBe(true);
        expect(hushed([titan('lights')])).toBe(true);
        expect(hushed([titan('emerged'), titan('lights')])).toBe(true);
    });

    test('once its shape shows, the hush is over, and nobody at all is no hush', () => {
        expect(hushed([titan('silhouette')])).toBe(false);
        expect(hushed([titan('emerged'), titan('silhouette')])).toBe(false);
        expect(hushed([])).toBe(false);
        // One that fell in the fog is not coming.
        expect(hushed([titan('hidden', false), titan('lights', false)])).toBe(false);
    });
});

describe('the set pieces: when', () => {
    test('AT NO STRENGTH NOTHING EVER BEGINS, the transport included', () => {
        expect(schedule(300, () => ({ hush: false, strength: 0 }))).toEqual([]);
    });

    test('a run begins with the last transport out, once, and a run joined part way in has none', () => {
        const run = schedule(120);
        expect(run[0]).toEqual({ kind: 'transport', at: 0 });
        expect(run.filter((piece) => piece.kind === 'transport')).toHaveLength(1);
        const state = createAmbient(A);
        const late = [];
        for (let time = 75; time < 200; time += 1 / HZ) late.push(...stepAmbient(state, { time, hush: false, strength: 1 }, CONFIG));
        expect(late.some((piece) => piece.kind === 'transport')).toBe(false);
        expect(late.length).toBeGreaterThan(5);
    });

    test('then one after another, no sooner than the config\'s first and no nearer together than its least gap', () => {
        const run = schedule(900).filter((piece) => piece.kind !== 'transport');
        expect(run[0].at).toBeGreaterThanOrEqual(P.first - 1e-9);
        expect(run[0].at).toBeLessThan(P.first + 1);
        for (let i = 1; i < run.length; i++) {
            const gap = run[i].at - run[i - 1].at;
            expect(gap).toBeGreaterThanOrEqual(P.every[0] - 1e-9);
            // Longer only when what the next one needed was still in use.
            expect(gap).toBeLessThan(P.every[1] + P.longest);
        }
        // All four kinds come, and none more than half the time.
        const count = (kind) => run.filter((piece) => piece.kind === kind).length;
        for (const kind of Object.keys(P.weights)) {
            expect([kind, count(kind) > 8]).toEqual([kind, true]);
            expect(count(kind)).toBeLessThan(run.length / 2);
        }
    });

    test('THE SAME RUN HAS THE SAME BACKGROUND, at any frame rate', () => {
        const a = schedule(400);
        expect(schedule(400)).toEqual(a);
        const coarse = schedule(400, undefined, 1 / 20);
        expect(coarse.map((piece) => piece.kind)).toEqual(a.map((piece) => piece.kind));
        coarse.forEach((piece, i) => expect(Math.abs(piece.at - a[i].at)).toBeLessThan(i * (1 / 20) + 0.1));
    });

    test('LESS STRENGTH IS FEWER SET PIECES, and the gap between them is the full one divided by the strength', () => {
        const count = (strength) => schedule(1200, () => ({ hush: false, strength })).length;
        const high = count(1);
        const mid = count(A.strengths.mid);
        const low = count(A.strengths.low);
        expect(low).toBeLessThan(mid);
        expect(mid).toBeLessThan(high);
        expect(low).toBeGreaterThan(high * A.strengths.low * 0.8);
        expect(low).toBeLessThan(high * A.strengths.low * 1.25);
    });

    test('NONE BEGINS IN A HUSH, however long it lasts, and the next waits a little after it lifts', () => {
        // A titan comes through the fog for twelve seconds of every forty.
        const hush = (time) => time % 40 >= 10 && time % 40 < 22;
        const run = schedule(1200, (time) => ({ hush: hush(time), strength: 1 }));
        expect(run.length).toBeGreaterThan(40);
        for (const piece of run) {
            expect(hush(piece.at)).toBe(false);
            // Not in the settling time after one either.
            const since = ((piece.at % 40) - 22 + 40) % 40;
            if (piece.kind !== 'transport') expect(since >= P.settle - 2 / HZ || since > 28 - 1e-9).toBe(true);
        }
        // A hush that never lifts is a background of the base layer only.
        const never = schedule(300, () => ({ hush: true, strength: 1 }));
        expect(never.map((piece) => piece.kind)).toEqual(['transport']);
    });

    test('EVERY ONE IS OVER INSIDE EIGHT SECONDS, so one that began just before a release has gone before the shape shows', () => {
        const run = schedule(1500).filter((piece) => piece.kind !== 'transport');
        let longest = 0;
        for (const piece of run) longest = Math.max(longest, lengthOf(piece, P));
        expect(longest).toBeLessThanOrEqual(P.longest);
        expect(longest).toBeGreaterThan(P.longest - 2);
        // The shortest a titan takes from its release to its silhouette is
        // longer than that, on every difficulty and for every kind. SINCE
        // TITANS CLIMB OUT OF THE GROUND that is the climb and then the walk
        // (the stage stays "hidden" through the climb: titans.js walk is
        // what moves it on). It was the walk alone until Medium and Hard
        // were made faster (2026-11-25), when a Hard strider's walk alone
        // came to 7.3 seconds; with its climb it is 15.6.
        for (const level of ['easy', 'medium', 'hard', 'chaos']) {
            for (const kind of Object.keys(CONFIG.titans.kinds)) {
                const titan = createTitan(1, { kind, lane: 3 }, CONFIG, CONFIG.difficulty[level]);
                const speed = titan.build.step / titan.build.stepSeconds * titan.speed;
                const walk = (CONFIG.stages.release - CONFIG.stages.silhouette) / speed;
                expect(titan.rise + walk).toBeGreaterThan(P.longest + 2);
            }
        }
    });

    test('the transport is slower, and has gone before the first titan of any run shows its shape', () => {
        const transport = lengthOf({ kind: 'transport', at: 0 }, P);
        for (const level of ['easy', 'medium', 'hard']) {
            const first = CONFIG.waves[level][0];
            const spec = CONFIG.titans.kinds[first.kind];
            const speed = spec.step / spec.stepSeconds * CONFIG.difficulty[level].titanSpeed;
            expect(first.gap + (CONFIG.stages.release - CONFIG.stages.silhouette) / speed).toBeGreaterThan(transport);
        }
    });

    test('NONE BEGINS ROUND AN AIR STRIKE\'S LANDING: the strike is the visitor\'s set piece, and has the sky to itself', () => {
        const landings = [60, 135, 220, 300];
        const near = (time) => landings.find((at) => Math.abs(at - time) < P.clear + P.settle) ?? null;
        const run = schedule(360, (time) => ({ hush: false, strength: 1, strikeAt: near(time) }));
        for (const piece of run) for (const at of landings) expect(Math.abs(piece.at - at)).toBeGreaterThanOrEqual(P.clear - 2 / HZ);
        // And it did hold some back: fewer than with no strikes.
        expect(run.length).toBeLessThan(schedule(360).length);
        expect(P.clear).toBeGreaterThanOrEqual(3);
    });

    test('two of a kind that share a thing never overlap: one flight of aircraft in the sky at a time', () => {
        const run = schedule(2400);
        const last = {};
        const uses = { salvo: 'rockets', pair: 'aircraft', flyover: 'aircraft', transport: 'aircraft', wreckage: 'wreckage' };
        for (const piece of run) {
            const thing = uses[piece.kind];
            if (last[thing] !== undefined) expect([piece.kind, piece.at >= last[thing] - 1e-9]).toEqual([piece.kind, true]);
            last[thing] = piece.at + lengthOf(piece, P);
        }
        expect(Object.keys(last).sort()).toEqual(['aircraft', 'rockets', 'wreckage']);
    });
});

describe('the set pieces: where', () => {
    const random = () => seeded(4242);

    test('an arc begins and ends where it is told, and stands its peak above the straight line at its middle', () => {
        const from = [10, 20, 30];
        const to = [110, 0, -570];
        expect(arcAt(from, to, 150, 0)).toEqual(from);
        expect(arcAt(from, to, 150, 1)).toEqual(to);
        expect(arcAt(from, to, 150, 0.5)).toEqual([60, 10 + 150, -270]);
        expect(arcAt(from, to, 150, 0.25)[1]).toBeCloseTo(15 + 150 * 0.75, 9);
    });

    test('A SALVO GOES FROM BEHIND THE LINE, OVER THE GUN, INTO THE FOG: every rocket of every salvo', () => {
        const source = random();
        for (let n = 0; n < 60; n++) {
            const piece = drawPiece('salvo', 100, source, CONFIG);
            expect(piece.rockets.length).toBeGreaterThanOrEqual(P.salvo.count[0]);
            expect(piece.rockets.length).toBeLessThanOrEqual(P.salvo.count[1]);
            piece.rockets.forEach((rocket, i) => {
                expect(rocket.at).toBeCloseTo(100 + i * P.salvo.gap, 9);
                // Behind the seat, which the view never turns to.
                expect(rocket.from[2]).toBeGreaterThan(30);
                const range = Math.hypot(rocket.to[0], rocket.to[2]);
                expect(range).toBeGreaterThan(CONFIG.fog.far);
                expect(range).toBeLessThan(CONFIG.stages.release);
                expect(Math.abs(Math.atan2(rocket.to[0], -rocket.to[2]))).toBeLessThan(P.salvo.to.bearing + 0.13);
                expect(rocket.to[1]).toBe(0);
                // Where it passes over the line it is high over the gun: in
                // the sky, not through the frame's middle.
                const over = rocket.from[2] / (rocket.from[2] - rocket.to[2]);
                expect(arcAt(rocket.from, rocket.to, P.salvo.peak, over)[1]).toBeGreaterThan(40);
            });
        }
    });

    test('a rocket is nowhere before it is launched, flies its arc, blooms where it lands, and is gone', () => {
        const S = P.salvo;
        const rocket = { at: 10, from: [0, 16, 60], to: [100, 0, -640] };
        expect(rocketAt(rocket, 9.99, S)).toBeNull();
        expect(rocketAt(rocket, 10, S)).toMatchObject({ point: rocket.from, flying: true });
        const mid = rocketAt(rocket, 10 + S.seconds / 2, S);
        arcAt(rocket.from, rocket.to, S.peak, 0.5).forEach((v, i) => expect(mid.point[i]).toBeCloseTo(v, 6));
        expect(mid.point[1]).toBeGreaterThan(S.peak);
        // (A hair past each moment, since the sums are not exact.)
        const landed = rocketAt(rocket, 10 + S.seconds + 1e-6, S);
        expect(landed).toMatchObject({ point: rocket.to, flying: false });
        expect(landed.bloom).toBeCloseTo(1, 4);
        const fading = rocketAt(rocket, 10 + S.seconds + S.bloom / 2, S);
        expect(fading.bloom).toBeCloseTo(0.25, 6);
        expect(rocketAt(rocket, 10 + S.seconds + S.bloom + 1e-6, S)).toBeNull();
    });

    test('A PAIR CROSSES HIGH, ABOVE THE FOG BANK AND ABOVE THE AIR STRIKE\'S OWN HEIGHT, well out from the line', () => {
        const source = random();
        const sides = new Set();
        for (let n = 0; n < 30; n++) {
            const piece = drawPiece('pair', 50, source, CONFIG);
            sides.add(piece.side);
            expect(piece.range).toBeGreaterThanOrEqual(P.pair.range[0]);
            expect(piece.range).toBeLessThanOrEqual(P.pair.range[1]);
            const start = aircraftOf(piece, 50, P);
            expect(start).toHaveLength(2);
            const [lead, wing] = start;
            expect(lead.point).toEqual([-piece.side * P.pair.span, P.pair.height, -piece.range]);
            expect(lead.climb).toBeCloseTo(0, 12);
            // Its nose (which points down +Z at rest) is turned the way it flies.
            expect(Math.sin(lead.heading)).toBeCloseTo(piece.side, 12);
            // The wingman is beside it and a little behind.
            expect(Math.hypot(wing.point[0] - lead.point[0], wing.point[2] - lead.point[2])).toBeGreaterThan(P.pair.apart);
            expect((wing.point[0] - lead.point[0]) * piece.side).toBeLessThan(0);
            // Half way, it is dead ahead.
            const half = aircraftOf(piece, 50 + P.pair.span / P.pair.speed, P)[0];
            expect(half.point[0]).toBeCloseTo(0, 6);
            expect(half.point[2]).toBe(-piece.range);
            expect(aircraftOf(piece, 50 + lengthOf(piece, P) + 0.01, P)).toEqual([]);
            expect(aircraftOf(piece, 49, P)).toEqual([]);
        }
        expect([...sides].sort()).toEqual([-1, 1]);
        expect(P.pair.height).toBeGreaterThan(CONFIG.fog.bank.top[1]);
        expect(P.pair.height).toBeGreaterThan(CONFIG.airstrike.aircraft.height + 25);
        expect(P.pair.height).toBeGreaterThan(buildOf('apex', CONFIG.titans).height + 40);
        // And inside the top of a level frame at that range.
        expect(Math.atan2(P.pair.height - CONFIG.seat.eyeHeight, P.pair.range[0]) / DEG).toBeLessThan(CONFIG.lens.wideFov / 2);
    });

    test('A FLYOVER COMES FROM BEHIND THE LINE AND CLIMBS AWAY OVER EVERY TITAN\'S HEAD', () => {
        const source = random();
        const apex = buildOf('apex', CONFIG.titans);
        for (let n = 0; n < 30; n++) {
            const piece = drawPiece('flyover', 0, source, CONFIG);
            const length = lengthOf(piece, P);
            let last = null;
            for (let time = 0; time < length; time += 0.1) {
                const craft = aircraftOf(piece, time, P);
                expect(craft).toHaveLength(2);
                for (const one of craft) {
                    // Over where the apex stands, and anywhere beyond it, it
                    // is above the tallest titan there is.
                    if (one.point[2] < -130) expect(one.point[1]).toBeGreaterThan(apex.height + 10);
                    // And over where anything else stands, above a brute.
                    if (one.point[2] < -80) expect(one.point[1]).toBeGreaterThan(buildOf('brute', CONFIG.titans).height + 40);
                    expect(one.point[1]).toBeGreaterThan(buildOf('walker', CONFIG.titans).height);
                    expect(one.climb).toBeGreaterThan(0);
                }
                if (last) {
                    expect(craft[0].point[2]).toBeLessThan(last[2]);
                    expect(craft[0].point[1]).toBeGreaterThan(last[1]);
                }
                last = craft[0].point;
            }
            expect(aircraftOf(piece, 0, P)[0].point[2]).toBeGreaterThan(100);
            expect(last[2]).toBeLessThan(-CONFIG.fog.far);
            expect(aircraftOf(piece, length + 0.01, P)).toEqual([]);
        }
    });

    test('THE LAST TRANSPORT OUT: one aircraft, low and slow, away over the bay to the left and climbing', () => {
        const piece = { kind: 'transport', at: 0 };
        const start = aircraftOf(piece, 0, P);
        expect(start).toHaveLength(1);
        expect(start[0].point).toEqual(P.transport.from);
        const length = lengthOf(piece, P);
        const end = aircraftOf(piece, length - 0.01, P)[0];
        expect(end.point[0]).toBeLessThan(start[0].point[0] - 500);
        expect(end.point[1]).toBeGreaterThan(start[0].point[1] + 150);
        // Its whole way ahead of the line is over the water.
        for (let time = 0; time < length; time += 0.25) {
            const at = aircraftOf(piece, time, P)[0].point;
            if (at[2] < 0) expect([time, isLand(at[0], at[2], CONFIG)]).toEqual([time, false]);
            expect(at[1]).toBeGreaterThan(50);
        }
        expect(P.transport.speed).toBeLessThan(P.pair.speed / 2);
        expect(aircraftOf(piece, length + 0.01, P)).toEqual([]);
    });

    test('WRECKAGE IS THROWN OUT OF THE FOG AND FALLS IN THE BAY: never on the land, never near the line, never on the wheel', () => {
        const source = random();
        const wheel = wheelSite(CONFIG);
        for (let n = 0; n < 200; n++) {
            const piece = drawPiece('wreckage', 30, source, CONFIG);
            // Out of the fog: from beyond where a shape shows.
            expect(Math.hypot(piece.from[0], piece.from[2])).toBeGreaterThan(CONFIG.fog.far);
            expect(isLand(piece.to[0], piece.to[2], CONFIG)).toBe(false);
            expect(piece.to[1]).toBe(CONFIG.sea.level);
            expect(Math.hypot(piece.to[0], piece.to[2])).toBeGreaterThan(150);
            // On the left flank, with the land's edge between it and the lanes.
            expect(piece.to[0]).toBeLessThan(-landHalf(-piece.to[2], -1, CONFIG) - 40);
            expect(Math.hypot(piece.to[0] - wheel.x, piece.to[2] - wheel.z)).toBeGreaterThan(300);
            // And near enough that the fog leaves the column it raises to
            // be seen.
            expect(Math.hypot(piece.to[0], piece.to[2])).toBeLessThan(500);
        }
    });

    test('it flies its arc tumbling, and where it lands it is on the water for as long as its ring of foam lasts', () => {
        const K = P.wreckage;
        const piece = { kind: 'wreckage', at: 5, from: [100, 30, -680], to: [-300, CONFIG.sea.level, -250], spin: 3 };
        expect(wreckageAt(piece, 4.9, K)).toBeNull();
        const mid = wreckageAt(piece, 5 + K.seconds / 2, K);
        expect(mid.flying).toBe(true);
        arcAt(piece.from, piece.to, K.peak, 0.5).forEach((v, i) => expect(mid.point[i]).toBeCloseTo(v, 6));
        expect(mid.turn).toBeCloseTo(K.seconds / 2 * 3, 9);
        expect(mid.landed).toBeNull();
        const landed = wreckageAt(piece, 5 + K.seconds + 1e-6, K);
        expect(landed).toMatchObject({ point: piece.to, flying: false });
        expect(landed.landed).toBeCloseTo(0, 4);
        expect(wreckageAt(piece, 5 + K.seconds + 1, K).landed).toBeCloseTo(1, 9);
        expect(wreckageAt(piece, 5 + K.seconds + K.splash.life + 1e-6, K)).toBeNull();
        expect(lengthOf(piece, P)).toBeCloseTo(K.seconds + K.splash.life, 9);
    });
});

describe('the neighboring guns', () => {
    const G = A.guns;
    const titan = (stage, range, living = true, out = true) => ({ stage, range, living, out, chest: [0, 60, -range] });

    test('THEY FIRE AT THE NEAREST TITAN THAT IS OUT OF THE GROUND, from the moment it is, whatever its old fog stage (Steve\'s QA, 2026-11-25)', () => {
        const near = titan('emerged', 200);
        expect(gunTarget([titan('emerged', 350), near, titan('emerged', 300)])).toBe(near);
        // Climbing out at the release line, in plain sight: a target now.
        const climbing = titan('hidden', 690);
        expect(gunTarget([climbing])).toBe(climbing);
        expect(gunTarget([titan('silhouette', 500), titan('lights', 640)])).toEqual(titan('silhouette', 500));
        // Still in the ground (or, with the fog on, not yet out of it): not one.
        expect(gunTarget([titan('hidden', 690, true, false), titan('lights', 640, true, false)])).toBeNull();
        expect(gunTarget([titan('emerged', 100, true, false), near])).toBe(near);
        // A nearer one that is falling is not a target.
        expect(gunTarget([titan('emerged', 100, false), near])).toBe(near);
        expect(gunTarget([])).toBeNull();
    });

    test('ONE THE LINE IS TOLD TO WATCH COMES FIRST (the Apex breaking ground, TASKS T9d), however near the rest, once it is out, and the nearest of two such', () => {
        const near = titan('emerged', 120);
        const apex = { ...titan('hidden', 690), focus: true };
        expect(gunTarget([near, apex, titan('emerged', 300)])).toBe(apex);
        expect(gunTarget([apex, near])).toBe(apex);
        // Not while it is still in the ground, nor once it is down.
        expect(gunTarget([near, { ...apex, out: false }])).toBe(near);
        expect(gunTarget([near, { ...apex, living: false }])).toBe(near);
        const nearer = { ...titan('emerged', 400), focus: true };
        expect(gunTarget([apex, near, nearer])).toBe(nearer);
    });

    test('where each stands: on the berm, to either side of the visitor, clear of the visitor\'s own gun', () => {
        expect(G.spots.length).toBeGreaterThanOrEqual(2);
        G.spots.forEach((spot, index) => {
            expect(gunPoint(index, CONFIG)).toEqual([spot.x, CONFIG.world.ridge.top + G.height, spot.z]);
            expect(Math.abs(spot.x)).toBeGreaterThan(15);
            expect(Math.abs(spot.x)).toBeLessThan(CONFIG.world.ridge.width / 2);
            expect(spot.z).toBeGreaterThan(CONFIG.world.ridge.front);
            expect(spot.z).toBeLessThan(0);
        });
        expect(G.spots.some((spot) => spot.x < 0)).toBe(true);
        expect(G.spots.some((spot) => spot.x > 0)).toBe(true);
        // Its muzzles are below the visitor's eye, so its fire leaves from
        // beside the frame and not across it.
        expect(CONFIG.world.ridge.top + G.height).toBeLessThan(CONFIG.seat.eyeHeight + 0.5);
    });

    test('aiming is the same yaw and pitch the visitor\'s gun uses: to the right is positive, and up is', () => {
        expect(aimTo([0, 0, 0], [0, 0, -100])).toEqual({ yaw: 0, pitch: 0 });
        expect(aimTo([0, 0, 0], [100, 0, -100]).yaw).toBeCloseTo(45 * DEG, 12);
        expect(aimTo([0, 0, 0], [-100, 0, 0]).yaw).toBeCloseTo(-90 * DEG, 12);
        expect(aimTo([0, 10, 0], [0, 110, -100]).pitch).toBeCloseTo(45 * DEG, 12);
        expect(aimTo([5, 2, 3], [5, 2, -7])).toEqual({ yaw: 0, pitch: 0 });
    });

    test('a gun turns toward what it wants by no more than it can turn, and stops on it', () => {
        expect(turnToward(0, 1, 0.3)).toBeCloseTo(0.3, 12);
        expect(turnToward(0, -1, 0.3)).toBeCloseTo(-0.3, 12);
        expect(turnToward(0.9, 1, 0.3)).toBe(1);
        expect(turnToward(1, 1, 0.3)).toBe(1);
        expect(turnToward(0.4, 0.2, 0)).toBe(0.4);
    });

    test('IT FIRES IN BURSTS, at a rate the strength scales, and at no strength not at all', () => {
        const cycle = G.burst + G.rest;
        // Over many cycles: the rate, for the share of the time it fires.
        const long = roundsBy(0, cycle * 100, 1, G);
        expect(long).toBeCloseTo(100 * G.burst * G.rate, -1);
        expect(roundsBy(0, cycle * 100, 0.5, G)).toBeCloseTo(long / 2, -1);
        expect(roundsBy(0, cycle * 100, 0, G)).toBe(0);
        // It only ever counts up.
        let last = 0;
        let resting = 0;
        for (let time = 0; time < cycle * 6; time += 1 / HZ) {
            const now = roundsBy(0, time, 1, G);
            expect(now).toBeGreaterThanOrEqual(last);
            if (now === last) resting += 1;
            last = now;
        }
        // And for the rest of each cycle it is silent.
        expect(resting / (cycle * 6 * HZ)).toBeGreaterThan(G.rest / cycle * 0.9);
        expect(roundsBy(0, -5, 1, G)).toBe(roundsBy(0, 0, 1, G));
    });

    test('the guns are out of step with each other, so the line never fires as one', () => {
        const starts = G.spots.map((_, index) => {
            for (let time = 0; time < 20; time += 1 / HZ) {
                if (roundsBy(index, time + 1 / HZ, 1, G) > roundsBy(index, time, 1, G) && roundsBy(index, time, 1, G) === roundsBy(index, Math.max(0, time - 0.3), 1, G)) return time.toFixed(1);
            }
            return 'never';
        });
        expect(starts).not.toContain('never');
        expect(new Set(starts).size).toBe(G.spots.length);
    });

    test('a round goes a little off true, the same way every time for the same round, and as far as the titan\'s chest', () => {
        const from = gunPoint(0, CONFIG);
        const to = [40, 62, -300];
        const want = aimTo(from, to);
        const seen = new Set();
        for (let shot = 0; shot < 200; shot++) {
            const round = roundTo(from, to, 0, shot, G);
            expect(Math.hypot(...round.dir)).toBeCloseTo(1, 12);
            expect(round.far).toBeCloseTo(Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]), 12);
            const yaw = Math.atan2(round.dir[0], -round.dir[2]);
            const pitch = Math.asin(round.dir[1]);
            expect(Math.abs(yaw - want.yaw)).toBeLessThanOrEqual(G.scatter + 1e-12);
            expect(Math.abs(pitch - want.pitch)).toBeLessThanOrEqual(G.scatter + 1e-12);
            seen.add(yaw.toFixed(6));
            expect(roundTo(from, to, 0, shot, G)).toEqual(round);
        }
        expect(seen.size).toBeGreaterThan(150);
        expect(roundTo(from, to, 1, 7, G)).not.toEqual(roundTo(from, to, 0, 7, G));
        // Where it ends is on the titan: within a chest's half width of the
        // point it was fired at, at the range a titan has emerged at.
        const miss = Math.tan(G.scatter) * CONFIG.stages.emerged * Math.SQRT2;
        expect(miss).toBeLessThan(buildOf('walker', CONFIG.titans).thick.chest[0] / 2);
    });
});

describe('the embers, and a light in the fog', () => {
    const E = A.embers;
    const spots = emberSpots(E);

    test('so many embers in a box of air round the eye, the same every time, and fewer on a phone', () => {
        expect(spots).toHaveLength(E.count);
        expect(emberSpots(E)).toEqual(spots);
        expect(emberSpots(E, E.mobile)).toHaveLength(E.mobile);
        expect(E.mobile).toBeLessThan(E.count / 2);
        for (const [x, y, z, phase] of spots) {
            expect(x).toBeGreaterThanOrEqual(E.box.x[0]);
            expect(x).toBeLessThanOrEqual(E.box.x[1]);
            expect(y).toBeGreaterThanOrEqual(E.box.y[0]);
            expect(y).toBeLessThanOrEqual(E.box.y[1]);
            expect(z).toBeGreaterThanOrEqual(E.box.z[0]);
            expect(z).toBeLessThanOrEqual(E.box.z[1]);
            expect(phase).toBeLessThan(1);
        }
        // Near the lens, and nowhere near a titan.
        expect(Math.hypot(Math.max(...E.box.x.map(Math.abs)), Math.max(...E.box.z.map(Math.abs)))).toBeLessThan(CONFIG.fog.near);
    });

    test('THEY NEVER STOP AND NEVER LEAVE: every one moves, stays in the box, and the wind carries it faster', () => {
        const lift = CONFIG.seat.eyeHeight;
        // Half a second on, in still air and in the storm's wind: the wind
        // adds to how far each has been carried, from then on.
        expect(blowOf(0)).toBe(1);
        expect(blowOf(1)).toBeGreaterThan(2);
        const a = emberPositions(spots, 10, 10, E, lift);
        const b = emberPositions(spots, 10.5, 10 + 0.5 * blowOf(0), E, lift);
        const windy = emberPositions(spots, 10.5, 10 + 0.5 * blowOf(1), E, lift);
        expect(a).toHaveLength(spots.length * 3);
        let further = 0;
        for (let i = 0; i < spots.length; i++) {
            const moved = Math.hypot(b[i * 3] - a[i * 3], b[i * 3 + 1] - a[i * 3 + 1], b[i * 3 + 2] - a[i * 3 + 2]);
            expect(moved).toBeGreaterThan(0.05);
            for (const out of [a, b, windy]) {
                expect(out[i * 3]).toBeGreaterThanOrEqual(E.box.x[0]);
                expect(out[i * 3]).toBeLessThan(E.box.x[1] + 1e-4);
                expect(out[i * 3 + 1]).toBeGreaterThanOrEqual(E.box.y[0] + lift - 1e-4);
                expect(out[i * 3 + 1]).toBeLessThan(E.box.y[1] + lift + 1e-4);
                expect(out[i * 3 + 2]).toBeGreaterThanOrEqual(E.box.z[0]);
                expect(out[i * 3 + 2]).toBeLessThan(E.box.z[1] + 1e-4);
            }
            // Unless one of them wrapped, the wind took it further along.
            const calmX = b[i * 3] - a[i * 3];
            const windX = windy[i * 3] - a[i * 3];
            if (Math.abs(calmX) < 5 && Math.abs(windX) < 5 && windX > calmX) further += 1;
        }
        expect(further).toBeGreaterThan(spots.length * 0.8);
        const out = new Float32Array(spots.length * 3);
        expect(emberPositions(spots, 3, 3, E, lift, out)).toBe(out);
        expect(emberPositions(spots, 10, 10, E, lift)).toEqual(a);
    });

    test('a light is seen through fog that hides what carries it: what the fog leaves of it, and never under its floor', () => {
        expect(lightShare(1, 0.3)).toBe(1);
        expect(lightShare(0.6, 0.3)).toBe(0.6);
        expect(lightShare(0, 0.3)).toBe(0.3);
        expect(lightShare(-2, 0.3)).toBe(0.3);
        expect(lightShare(4, 0.3)).toBe(1);
    });
});

describe('IT DECIDES NOTHING, BY CONSTRUCTION', () => {
    test('neither file imports anything of the rules: not the run, the titans, the gun, the radio, the waves or the icons', async () => {
        for (const file of ['ambient.js', 'ambientview.js']) {
            const source = await readFile(new URL(`../www/titan/js/${file}`, import.meta.url), 'utf8');
            const imports = [...source.matchAll(/from '\.\/([a-z]+)\.min\.js'/g)].map((m) => m[1]);
            expect(imports.length).toBeGreaterThan(0);
            for (const rules of ['sim', 'titans', 'gun', 'radio', 'waves', 'pickups', 'zones', 'gait', 'rig']) {
                expect([file, rules, imports.includes(rules)]).toEqual([file, rules, false]);
            }
        }
    });

    test('what it is told of a titan is a copy: it is handed no titan it could hurt', async () => {
        const source = await readFile(new URL('../www/titan/js/main.js', import.meta.url), 'utf8');
        // Plain values and fresh arrays (`light` is lightPoint's own).
        expect(source).toContain(`watched.push({
            id: titan.id, living: isLiving(titan), out, stage: titan.stage, range, chest: aimed, focus: inFocus(titan.id),
            lit: inLight(titan.id), light: lightPoint(head, CONFIG.ambient.searchlights)
        });`);
        // In a run, every titan; while a lost run's titan charges, that one
        // alone (TASKS T9c); otherwise none.
        expect(source).toContain("const fought = playing ? watched : (charging ? watched.filter((one) => one.id === ending.plan.id) : []);");
        expect(source).toMatch(/ambient\.sync\(\{[^}]*titans: fought,/);
    });
});

describe('as it is drawn, on real three.js', () => {
    let THREE;
    beforeAll(async () => {
        THREE = await loadRealThree();
        globalThis.THREE = THREE;
    });
    afterAll(() => { delete globalThis.THREE; });

    const make = (options = {}) => {
        const built = buildScene(CONFIG, { aspect: 16 / 9 });
        const view = createAmbientView(built.scene, CONFIG, options);
        return { built, view };
    };
    const emerged = (x = 40, range = 300) => ({ living: true, out: true, stage: 'emerged', range, chest: [x, 62, -range] });
    const play = (view, seconds, of, from = 0) => {
        for (let step = 1; step <= seconds * HZ; step++) view.sync({ time: from + step / HZ, delta: 1 / HZ, titans: [], strength: 1, ...of(from + step / HZ) });
    };

    test('everything is made once: four guns, two aircraft and the transport, the wreckage and its ring of foam, and four pools', () => {
        const { built, view } = make();
        const named = (name) => { const out = []; built.scene.traverse((o) => { if (o.name === name) out.push(o); }); return out; };
        expect(named('neighbor-gun')).toHaveLength(A.guns.spots.length);
        expect(named('neighbor-barrel')).toHaveLength(A.guns.spots.length * 2);
        expect(named('ambient-aircraft')).toHaveLength(2);
        expect(named('ambient-transport')).toHaveLength(1);
        for (const name of ['wreckage', 'splash', 'ambient-tracers', 'ambient-sparks', 'ambient-glows', 'ambient-embers']) expect([name, named(name).length]).toEqual([name, 1]);
        expect(view.glows.count).toBe(A.glow.pool);
        expect(view.tracers.size).toBe(A.tracers.pool);
        expect(view.sparks.size).toBe(A.sparks.pool);
        // A phone gets fewer embers.
        expect(make({ mobile: true }).view.embers.geometry.getAttribute('position').count).toBe(A.embers.mobile);
        expect(view.embers.geometry.getAttribute('position').count).toBe(A.embers.count);
    });

    test('what is light looks after its own fading, and what is solid takes the fog', () => {
        const { view } = make();
        for (const light of [view.tracers.mesh, view.sparks.mesh, view.glows, view.embers]) {
            expect(light.material.fog).toBe(false);
            expect(light.material.userData.selfFog).toBe(true);
            expect(light.material.blending).toBe(THREE.AdditiveBlending);
            expect(light.material.depthWrite).toBe(false);
        }
        // Smoke takes light away, and fades itself the same way.
        expect(view.smoke.material.fog).toBe(false);
        expect(view.smoke.material.userData.selfFog).toBe(true);
        expect(view.smoke.material.blending).toBe(THREE.SubtractiveBlending);
        // three r186 draws a subtractive material only when it is premultiplied.
        expect(view.smoke.material.premultipliedAlpha).toBe(true);
        for (const one of view.lights) {
            expect(one.beam.material.fog).toBe(false);
            expect(one.beam.material.userData.selfFog).toBe(true);
            expect(one.beam.material.blending).toBe(THREE.AdditiveBlending);
        }
        let solid = 0;
        view.group.traverse((object) => {
            if (!object.material || object.name === 'searchlight-beam') return;
            solid += 1;
            expect([object.name, object.material.fog]).toEqual([object.name, true]);
        });
        expect(solid).toBeGreaterThan(40);
    });

    test('THE NEIGHBORS\' TRACERS ARE NOT THE VISITOR\'S: thinner, dimmer, and cold where the visitor\'s are warm', () => {
        const mine = CONFIG.tracers;
        const theirs = A.tracers;
        const rgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
        expect(theirs.width).toBeLessThan(mine.width);
        expect(theirs.minAngle).toBeLessThan(mine.minAngle);
        expect(theirs.halo).toBeLessThan(mine.halo);
        const [r, g, b] = rgb(theirs.core);
        const [mr, , mb] = rgb(mine.core);
        expect(b).toBeGreaterThan(r);
        expect(mr).toBeGreaterThan(mb);
        // Dimmer: less light in the core and in the halo.
        expect(r + g + b).toBeLessThan(rgb(mine.core).reduce((n, v) => n + v, 0));
        expect(rgb(theirs.glow).reduce((n, v) => n + v, 0)).toBeLessThan(rgb(mine.glow).reduce((n, v) => n + v, 0));
        // And the spark where a round ends is none of the visitor's sparks.
        expect(A.sparks.ping.size).toBeLessThan(CONFIG.bursts.spark.size);
        expect(A.sparks.ping.color).not.toBe(CONFIG.bursts.spark.color);
        expect(A.sparks.ping.color).not.toBe(CONFIG.bursts.weak.color);
    });

    test('a gun turns to an emerged titan no faster than it can, comes to rest on it, and then fires', () => {
        const { view } = make();
        const target = emerged(120, 300);
        const want = view.guns.map((gun) => aimTo(gun.at, target.chest));
        view.sync({ time: 1 / HZ, delta: 1 / HZ, titans: [target], strength: 1 });
        view.guns.forEach((gun, i) => {
            expect(Math.abs(gun.yaw)).toBeLessThanOrEqual(A.guns.turn / HZ + 1e-9);
            expect(Math.sign(gun.yaw)).toBe(Math.sign(want[i].yaw));
        });
        expect(view.state().rounds).toBe(0);
        play(view, 6, () => ({ titans: [target] }), 1 / HZ);
        view.guns.forEach((gun, i) => {
            expect(gun.yaw).toBeCloseTo(want[i].yaw, 9);
            expect(gun.pitch).toBeCloseTo(want[i].pitch, 9);
            // The barrels are turned the way three turns a camera.
            expect(gun.cradle.rotation.y).toBeCloseTo(-want[i].yaw, 9);
            expect(gun.cradle.rotation.x).toBeCloseTo(want[i].pitch, 9);
        });
        expect(view.state().rounds).toBeGreaterThan(20);
        expect(view.state().tracers).toBeGreaterThan(0);
        expect(view.sparks.active()).toBeGreaterThan(0);
    });

    test('WITH NOTHING EMERGED THEY HOLD THEIR FIRE AND GIVE NOTHING AWAY: a titan in the fog does not turn a single barrel', () => {
        const { view } = make();
        const hidden = [{ living: true, stage: 'lights', range: 650, chest: [300, 60, -577] }, { living: true, stage: 'silhouette', range: 500, chest: [-250, 60, -430] }];
        play(view, 8, () => ({ titans: hidden }));
        expect(view.state().rounds).toBe(0);
        expect(view.state().tracers).toBe(0);
        for (const gun of view.guns) expect(gun.yaw).toBe(0);
    });

    test('AT NO STRENGTH THERE IS NOTHING: no round, no set piece, no ember', () => {
        const { view } = make();
        play(view, 30, () => ({ titans: [emerged()], strength: 0 }));
        expect(view.state()).toMatchObject({ begun: 0, rounds: 0, tracers: 0, lights: 0, flying: [] });
        expect(view.embers.visible).toBe(false);
        for (const gun of view.guns) expect(gun.yaw).toBe(0);
    });

    test('a run begins with the transport in the air, and it is put where the arithmetic says, nose the way it flies', () => {
        const { view } = make();
        play(view, 2, () => ({}));
        expect(view.state().flying).toEqual(['transport']);
        expect(view.transport.visible).toBe(true);
        const want = aircraftOf({ kind: 'transport', at: 1 / HZ }, 2, P)[0];
        expect(view.transport.position.x).toBeCloseTo(want.point[0], 6);
        expect(view.transport.position.y).toBeCloseTo(want.point[1], 6);
        expect(view.transport.rotation.y).toBeCloseTo(want.heading, 9);
        expect(view.transport.rotation.x).toBeCloseTo(-want.climb, 9);
        // Its nose, which is down +Z in its own frame, points along its way.
        const nose = new THREE.Vector3(0, 0, 1).applyEuler(view.transport.rotation);
        const to = new THREE.Vector3(...P.transport.to).sub(new THREE.Vector3(...P.transport.from)).normalize();
        expect(nose.dot(to)).toBeCloseTo(1, 9);
        // About the size of an airliner, scaled down for how near it passes.
        const box = new THREE.Box3().setFromObject(view.transport);
        expect(box.getSize(new THREE.Vector3()).length()).toBeGreaterThan(30);
        for (const fighter of view.fighters) expect(fighter.visible).toBe(false);
    });

    test('the set pieces come and go: lights while a salvo flies, aircraft while they cross, and the pools are never outgrown', () => {
        const { view } = make();
        const seen = { lights: 0, aircraft: 0, wreckage: 0, splash: 0, most: 0 };
        for (let step = 1; step <= 240 * HZ; step++) {
            view.sync({ time: step / HZ, delta: 1 / HZ, titans: [], strength: 1 });
            const s = view.state();
            seen.most = Math.max(seen.most, s.lights);
            if (s.lights) seen.lights += 1;
            if (view.fighters[0].visible) { seen.aircraft += 1; expect(view.fighters[1].visible).toBe(true); }
            if (view.chunk.visible) seen.wreckage += 1;
            if (view.splash.visible) { seen.splash += 1; expect(view.chunk.visible).toBe(false); }
        }
        for (const key of ['lights', 'aircraft', 'wreckage', 'splash']) expect([key, seen[key] > 60]).toEqual([key, true]);
        expect(seen.most).toBeLessThanOrEqual(A.glow.pool);
        expect(view.state().begun).toBeGreaterThan(15);
        // A salvo's most lights at once fits the pool with room to spare.
        expect(P.salvo.count[1]).toBeLessThan(A.glow.pool);
    });

    test('A SPLASH IS THROWN INTO THE AIR ONCE, WHERE THE WRECKAGE LANDED, and a ring of foam spreads there on the water', () => {
        const built = buildScene(CONFIG, { aspect: 16 / 9 });
        const motes = createMoteView(built.scene, CONFIG);
        const view = createAmbientView(built.scene, CONFIG, { motes });
        const state = createAmbient(A);
        let piece = null;
        for (let time = 0; time < 600 && !piece; time += 1 / HZ) piece = stepAmbient(state, { time, hush: false, strength: 1 }, CONFIG).find((p) => p.kind === 'wreckage') || null;
        expect(piece).not.toBeNull();
        const lands = piece.at + P.wreckage.seconds;
        const before = Math.floor((lands - 0.2) * HZ);
        for (let step = 1; step <= before; step++) view.sync({ time: step / HZ, delta: 1 / HZ, titans: [], strength: 1 });
        // Still in the air: nothing thrown up yet.
        expect(view.state().splashes).toBe(0);
        expect(view.splash.visible).toBe(false);
        const none = motes.state().emitted;
        const after = Math.ceil((lands + 1) * HZ);
        for (let step = before + 1; step <= after; step++) view.sync({ time: step / HZ, delta: 1 / HZ, titans: [], strength: 1 });
        // Once, and all of the recipe.
        expect(view.state().splashes).toBe(1);
        const S = CONFIG.motes.splash;
        expect(motes.state().emitted - none).toBe(S.core.count + S.crown.count + S.mist.count);
        // The foam: a flat ring on the water where it went in, spreading.
        expect(view.splash.visible).toBe(true);
        const ring = view.splash.getObjectByName('splash-ring');
        view.splash.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(view.splash);
        expect((box.min.x + box.max.x) / 2).toBeCloseTo(piece.to[0], 3);
        expect((box.min.z + box.max.z) / 2).toBeCloseTo(piece.to[2], 3);
        expect(box.max.y - box.min.y).toBeLessThan(0.01);
        expect(box.min.y).toBeGreaterThan(CONFIG.sea.level);
        expect(box.min.y).toBeLessThan(CONFIG.sea.level + 3);
        const wide = ring.scale.x;
        expect(wide).toBeGreaterThan(P.wreckage.splash.radius * 0.5);
        for (let step = after + 1; step <= after + HZ; step++) view.sync({ time: step / HZ, delta: 1 / HZ, titans: [], strength: 1 });
        expect(ring.scale.x).toBeGreaterThan(wide);
        expect(ring.material.opacity).toBeLessThan(0.3);
        // And gone when its time is up.
        for (let step = after + HZ + 1; step <= (lands + P.wreckage.splash.life + 0.5) * HZ; step++) view.sync({ time: step / HZ, delta: 1 / HZ, titans: [], strength: 1 });
        expect(view.splash.visible).toBe(false);
        expect(view.state().splashes).toBe(1);
    });

    test('the ring of foam is foam, lit and fogged like the sea it lies on, and writes no depth', () => {
        const { view } = make();
        const ring = view.splash.getObjectByName('splash-ring');
        expect(ring.material.color.getHex(THREE.SRGBColorSpace)).toBe(CONFIG.sea.foam);
        expect(ring.material.fog).toBe(true);
        expect(ring.material.transparent).toBe(true);
        expect(ring.material.depthWrite).toBe(false);
        expect(ring.material.blending).toBe(THREE.NormalBlending);
    });

    test('IN A HUSH NO SET PIECE BEGINS, and the base layer goes on: the embers still drift', () => {
        const { view } = make();
        const coming = [{ living: true, stage: 'hidden', range: 690, chest: [0, 60, -690] }];
        play(view, 60, () => ({ titans: coming }));
        expect(view.state().hush).toBe(true);
        expect(view.state().begun).toBe(1);
        expect(view.embers.visible).toBe(true);
        const position = view.embers.geometry.getAttribute('position');
        const before = position.getX(0);
        view.sync({ time: 60.5, delta: 0.5, titans: coming, strength: 1 });
        expect(position.getX(0)).not.toBe(before);
        // The shape shows, and they begin again.
        play(view, 30, () => ({ titans: [emerged()] }), 60.5);
        expect(view.state().hush).toBe(false);
        expect(view.state().begun).toBeGreaterThan(1);
    });

    test('less strength draws fewer embers and fires fewer rounds', () => {
        const rounds = (strength) => { const { view } = make(); play(view, 40, () => ({ titans: [emerged()], strength })); return { rounds: view.state().rounds, embers: view.embers.geometry.drawRange.count }; };
        const low = rounds(A.strengths.low);
        const high = rounds(1);
        expect(low.rounds).toBeLessThan(high.rounds * 0.5);
        expect(low.rounds).toBeGreaterThan(0);
        expect(low.embers).toBe(Math.round(A.embers.count * A.strengths.low));
        expect(high.embers).toBe(A.embers.count);
    });

    test('a pause holds it: frames that bring no time move no gun and fire no round', () => {
        const { view } = make();
        const target = emerged(120, 300);
        play(view, 5, () => ({ titans: [target] }));
        const held = JSON.stringify(view.state());
        for (let i = 0; i < 120; i++) view.sync({ time: 5, delta: 0, titans: [target], strength: 1 });
        expect(JSON.stringify(view.state())).toBe(held);
    });

    test('a new run starts it again: nothing in the air, and the same schedule from its start', () => {
        const { view } = make();
        play(view, 30, () => ({ titans: [emerged()] }));
        expect(view.state().begun).toBeGreaterThan(1);
        view.reset();
        expect(view.state()).toMatchObject({ begun: 0, rounds: 0, flying: [] });
        play(view, 2, () => ({}));
        expect(view.state().flying).toEqual(['transport']);
    });

    test('ALIVE: at rest, at any sampled second, something is moving in each third of a desktop frame and of a phone\'s', () => {
        for (const aspect of [16 / 9, 9 / 19.5]) {
            const { view } = make();
            const camera = new THREE.PerspectiveCamera(fovFor(aspect, CONFIG.lens), aspect, CONFIG.lens.near, CONFIG.lens.far);
            camera.position.set(0, CONFIG.seat.eyeHeight, 0);
            camera.rotation.order = 'YXZ';
            aimCamera(camera, 0, 0);
            camera.updateMatrixWorld(true);
            const position = view.embers.geometry.getAttribute('position');
            const point = new THREE.Vector3();
            for (const time of [3, 17.5, 41, 96.25, 200]) {
                view.sync({ time, delta: 1 / HZ, titans: [], strength: A.strengths.low });
                const thirds = [0, 0, 0];
                const shown = view.embers.geometry.drawRange.count;
                for (let i = 0; i < shown; i++) {
                    point.fromBufferAttribute(position, i).project(camera);
                    if (point.z > 1 || Math.abs(point.x) > 1 || Math.abs(point.y) > 1) continue;
                    thirds[Math.min(2, Math.floor((point.x + 1) / 2 * 3))] += 1;
                }
                expect([aspect.toFixed(2), time, thirds.every((n) => n > 0)]).toEqual([aspect.toFixed(2), time, true]);
            }
        }
    });
});

describe('DRESSED (TASKS E3): the arithmetic of the new pieces', () => {
    const G = A.guns;

    test('a barrel kicks all the way back at its round, is home again by the time it settles, and only ever comes forward', () => {
        expect(recoilAt(0, G)).toBe(G.kick);
        expect(recoilAt(G.settle, G)).toBe(0);
        expect(recoilAt(G.settle * 5, G)).toBe(0);
        expect(recoilAt(-0.1, G)).toBe(0);
        expect(recoilAt(Infinity, G)).toBe(0);
        let last = G.kick;
        for (let since = 0; since <= G.settle; since += G.settle / 20) {
            expect(recoilAt(since, G)).toBeLessThanOrEqual(last + 1e-12);
            last = recoilAt(since, G);
        }
        // Home before the next round of a burst is due.
        expect(G.settle).toBeLessThan(1 / G.rate);
        expect(G.kick).toBeLessThan(G.barrel[2] / 4);
    });

    test('each gun has a low ring of sandbags across its front, and none behind it', () => {
        G.spots.forEach((spot, index) => {
            const bags = sandbagSpots(index, CONFIG);
            const at = gunPoint(index, CONFIG);
            expect(bags).toHaveLength(G.bags);
            for (const bag of bags) {
                expect(Math.hypot(bag.x - at[0], bag.z - at[2])).toBeCloseTo(G.ring, 9);
                // Toward the field, which is where the titans are.
                expect(bag.z).toBeLessThan(at[2] + G.ring * Math.cos(G.arc / 2) + 1e-9);
                expect(bag.z).toBeLessThan(at[2] + 1);
            }
            // The middle one is dead ahead of the gun, square to it.
            const middle = bags[(G.bags - 1) / 2];
            expect(middle.x).toBeCloseTo(at[0], 9);
            expect(middle.z).toBeCloseTo(at[2] - G.ring, 9);
            expect(middle.turn).toBeCloseTo(0, 12);
            expect(bags[0].x).toBeLessThan(at[0]);
            expect(bags[G.bags - 1].x).toBeGreaterThan(at[0]);
        });
        // Lower than the barrels, so nothing is fired through them.
        expect(G.bag[1]).toBeLessThan(G.height);
        expect(G.ring).toBeLessThan(G.barrel[2]);
    });

    test('a trail is laid by distance flown, a puff every so many meters, so a pause lays none', () => {
        expect(puffsBy(0, 46)).toBe(0);
        expect(puffsBy(45.9, 46)).toBe(0);
        expect(puffsBy(46, 46)).toBe(1);
        expect(puffsBy(460.5, 46)).toBe(10);
        expect(puffsBy(-20, 46)).toBe(0);
        // An arc with no peak is a straight line, and its length is the line's.
        expect(arcLength([0, 0, 0], [300, 0, -400], 0, 1)).toBeCloseTo(500, 6);
        expect(arcLength([0, 0, 0], [300, 0, -400], 0, 0.5)).toBeCloseTo(250, 6);
        // With a peak it is longer, and it only ever grows along the way.
        const from = [0, 16, 60];
        const to = [100, 0, -640];
        expect(arcLength(from, to, P.salvo.peak, 1)).toBeGreaterThan(Math.hypot(100, 16, 700));
        let last = 0;
        for (let u = 0.05; u <= 1; u += 0.05) {
            const now = arcLength(from, to, P.salvo.peak, u);
            expect(now).toBeGreaterThan(last);
            last = now;
        }
        // A rocket lays a dozen or two on its way, not hundreds.
        expect(puffsBy(last, A.trail.rocket)).toBeGreaterThan(10);
        expect(puffsBy(last, A.trail.rocket)).toBeLessThan(30);
    });

    test('A PUFF OF SMOKE RISES, SWELLS, LEANS WITH THE WIND AND IS GONE: and in still air it stands straight up', () => {
        const K = A.smoke.column;
        const from = [10, 20, -300];
        expect(puffAt(from, -0.1, 1, K)).toBeNull();
        expect(puffAt(from, K.life, 1, K)).toBeNull();
        const young = puffAt(from, K.life * 0.1, 1, K);
        const old = puffAt(from, K.life * 0.9, 1, K);
        expect(old.point[1]).toBeGreaterThan(young.point[1]);
        expect(old.point[1]).toBeCloseTo(20 + K.rise * K.life * 0.9, 9);
        expect(old.size).toBeGreaterThan(young.size * 1.5);
        // Downwind, which is toward +X, and further the older it is.
        expect(young.point[0]).toBeGreaterThan(10);
        expect(old.point[0] - 10).toBeGreaterThan((young.point[0] - 10) * 9);
        expect(old.point[2]).toBe(-300);
        const still = puffAt(from, K.life * 0.9, 0, K);
        expect(still.point[0]).toBe(10);
        expect(still.point[1]).toBe(old.point[1]);
        // It comes in from nothing and goes out to nothing.
        expect(puffAt(from, 0, 1, K).strength).toBe(0);
        expect(puffAt(from, K.life * 0.3, 1, K).strength).toBeGreaterThan(0.5);
        expect(puffAt(from, K.life * 0.999, 1, K).strength).toBeLessThan(0.01);
        // A trail is small and brief beside a column.
        expect(A.smoke.trail.life).toBeLessThan(K.life / 3);
        expect(A.smoke.trail.size).toBeLessThan(K.size / 2);
    });

    test('a fire sends up a puff every so often, and its flame never holds still or goes out', () => {
        expect(puffsOf(0, 0.42)).toBe(0);
        expect(puffsOf(0.41, 0.42)).toBe(0);
        expect(puffsOf(4.3, 0.42)).toBe(10);
        expect(puffsOf(-3, 0.42)).toBe(0);
        const seen = new Set();
        for (let time = 0; time < 20; time += 0.05) {
            const level = flameAt(0, time);
            expect(level).toBeGreaterThanOrEqual(0.55 - 1e-12);
            expect(level).toBeLessThanOrEqual(1 + 1e-12);
            seen.add(level.toFixed(2));
        }
        expect(seen.size).toBeGreaterThan(20);
        expect(flameAt(1, 3)).not.toBe(flameAt(0, 3));
        // The two fires are on the land, clear of the gun, one to each side.
        const [left, right] = A.fires.spots;
        expect(left.at[0]).toBeLessThan(0);
        expect(right.at[0]).toBeGreaterThan(0);
        for (const fire of A.fires.spots) {
            expect(onSpit(fire.at[0], fire.at[2], CONFIG)).toBe(true);
            expect(Math.hypot(fire.at[0], fire.at[2])).toBeGreaterThan(150);
        }
        // One is an airliner of the barricade, and the other a hangar's roof.
        expect(left.at[2]).toBe(-CONFIG.world.barricade.range);
        expect(CONFIG.world.hangars.some((h) => h.x === right.at[0] && h.z === right.at[2] && h.height === right.at[1])).toBe(true);
        // A column's smoke for a whole life fits the pool beside a salvo's trails.
        const columns = A.fires.spots.length * Math.ceil(A.smoke.column.life / A.fires.every);
        expect(columns).toBeLessThan(A.smoke.pool * 0.4);
    });

    test('ON A POINT IT LIGHTS, A BEAM ENDS THERE AND TIGHTENS (Steve\'s QA, 2026-11-27: they stopped short in the air, and ran wide into the field): eased as its aim is, and sweeping, its own', () => {
        const L = A.searchlights;
        const top = CONFIG.world.ridge.top;
        const point = [0, 60, -715];
        L.spots.forEach((spot, index) => {
            const own = { length: L.length, far: L.radius[1] };
            expect(beamReach(index, null, 1, L, top)).toEqual(own);
            expect(beamReach(index, point, 0, L, top)).toEqual(own);
            const to = Math.hypot(point[0] - spot.x, point[1] - (top + L.lift), point[2] - spot.z);
            expect(to).toBeGreaterThan(L.length + 100);
            expect(beamReach(index, point, 1, L, top)).toEqual({ length: to, far: L.focus });
            const half = beamReach(index, point, 0.5, L, top);
            expect(half.length).toBeCloseTo((L.length + to) / 2, 9);
            expect(half.far).toBeCloseTo((L.radius[1] + L.focus) / 2, 9);
            // Eased: hardly changed at first.
            expect(beamReach(index, point, 0.1, L, top).length - L.length).toBeLessThan((to - L.length) * 0.05);
        });
        expect(L.focus).toBeLessThan(L.radius[1] / 2);
        expect(L.glare).toBeGreaterThan(1);
        // The point a lamp lights: the face, and never under the floor.
        expect(lightPoint([3, -40, -700], L)).toEqual([3, L.floor, -700]);
        expect(lightPoint([3, L.floor + L.face - 1, -700], L)).toEqual([3, L.floor, -700]);
        expect(lightPoint([3, 196, -700], L)).toEqual([3, 196 - L.face, -700]);
        // The floor keeps a tightened beam's whole cone out of the field.
        expect(L.floor - L.focus).toBeGreaterThan(10);
    });

    test('THE SEARCHLIGHTS SWEEP THE SKY AND NEVER THE FIELD: always well above level, inside their swing, and never together', () => {
        const L = A.searchlights;
        const seen = L.spots.map(() => ({ yaw: new Set(), low: Infinity, high: -Infinity }));
        for (let time = 0; time < 240; time += 0.25) {
            const aims = L.spots.map((_, index) => beamAim(index, time, L));
            // With nothing to light, or not yet leaning, the sweep exactly;
            // and half way through its swing, half way round (eased, never
            // snapped on at the first moment).
            L.spots.forEach((_, index) => {
                const top = CONFIG.world.ridge.top;
                expect(beamOn(index, time, L, null, 1, top)).toEqual(aims[index]);
                expect(beamOn(index, time, L, [0, 80, -700], 0, top)).toEqual(aims[index]);
                const on = beamOn(index, time, L, [0, 80, -700], 1, top);
                const half = beamOn(index, time, L, [0, 80, -700], 0.5, top);
                const early = beamOn(index, time, L, [0, 80, -700], 0.1, top);
                expect(half.pitch - aims[index].pitch).toBeCloseTo((on.pitch - aims[index].pitch) / 2, 9);
                expect(Math.abs(early.pitch - aims[index].pitch)).toBeLessThan(Math.abs(on.pitch - aims[index].pitch) * 0.05);
            });
            aims.forEach((aim, index) => {
                expect(Math.abs(aim.yaw - L.spots[index].bearing)).toBeLessThanOrEqual(L.swing + 1e-12);
                expect(aim.pitch).toBeGreaterThanOrEqual(L.pitch[0] - 1e-12);
                expect(aim.pitch).toBeLessThanOrEqual(L.pitch[1] + 1e-12);
                seen[index].yaw.add(aim.yaw.toFixed(2));
                seen[index].low = Math.min(seen[index].low, aim.pitch);
                seen[index].high = Math.max(seen[index].high, aim.pitch);
            });
            expect(aims[0].yaw).not.toBe(aims[1].yaw);
        }
        for (const one of seen) {
            expect(one.yaw.size).toBeGreaterThan(60);
            expect(one.high - one.low).toBeGreaterThan((L.pitch[1] - L.pitch[0]) * 0.9);
        }
        // Above the tallest titan's head where it stands, so a beam never
        // lies across the thing being aimed at.
        expect(L.pitch[0] / DEG).toBeGreaterThan(15);
        // Faint at dusk, and brighter as the storm darkens.
        expect(beamShare(0, L)).toBe(L.dim);
        expect(beamShare(1, L)).toBe(L.bright);
        expect(beamShare(0.5, L)).toBeCloseTo((L.dim + L.bright) / 2, 12);
        expect(beamShare(7, L)).toBe(L.bright);
        expect(L.dim).toBeLessThan(0.1);
        // At either end of the line, outside the neighboring guns.
        expect(L.spots[0].x).toBeLessThan(Math.min(...A.guns.spots.map((s) => s.x)));
        expect(L.spots[1].x).toBeGreaterThan(Math.max(...A.guns.spots.map((s) => s.x)));
    });

    test('the radar turns once in its seconds, and the windsock stands out as the wind rises and never hangs still', () => {
        expect(radarTurn(0, A.radar)).toBe(0);
        expect(radarTurn(A.radar.turn, A.radar)).toBeCloseTo(Math.PI * 2, 12);
        const S = A.windsock;
        const calm = [];
        const windy = [];
        for (let time = 0; time < 30; time += 0.1) {
            calm.push(windsockAt(time, 0, S));
            windy.push(windsockAt(time, 1, S));
        }
        const mean = (list, key) => list.reduce((n, v) => n + v[key], 0) / list.length;
        expect(mean(calm, 'droop')).toBeCloseTo(S.droop, 1);
        expect(mean(windy, 'droop')).toBeCloseTo(0, 1);
        for (const list of [calm, windy]) {
            expect(new Set(list.map((v) => v.droop.toFixed(3))).size).toBeGreaterThan(20);
            expect(new Set(list.map((v) => v.sway.toFixed(3))).size).toBeGreaterThan(20);
        }
        // It whips harder in a wind.
        const reach = (list) => Math.max(...list.map((v) => Math.abs(v.sway)));
        expect(reach(windy)).toBeGreaterThan(reach(calm) * 2);
        expect(windsockAt(3, 5, S)).toEqual(windsockAt(3, 1, S));
        // Beside the runway and not on it, on the land, near the gun.
        expect(Math.abs(S.x)).toBeGreaterThan(CONFIG.world.runway.half);
        expect(onSpit(S.x, S.z, CONFIG)).toBe(true);
    });
});

describe('the gulls', () => {
    const Q = A.gulls;

    test('a flock at each spot, every bird near it, the same every time, on the land where a titan will walk', () => {
        const state = createGulls(Q);
        expect(state.flocks).toHaveLength(Q.spots.length);
        expect(createGulls(Q)).toEqual(state);
        state.flocks.forEach((flock, i) => {
            expect(flock.spot).toBe(Q.spots[i]);
            expect(flock.upAt).toBeNull();
            expect(flock.birds).toHaveLength(Q.each);
            for (const bird of flock.birds) {
                expect(Math.abs(bird.dx)).toBeLessThanOrEqual(Q.spread);
                expect(Math.abs(bird.dz)).toBeLessThanOrEqual(Q.spread);
            }
            expect(onSpit(flock.spot.x, flock.spot.z, CONFIG)).toBe(true);
            // Within a foot's scare of some lane, or it would never go up.
            const nearest = Math.min(...CONFIG.lanes.map((spec) => Math.abs(laneAside(spec, -flock.spot.z, CONFIG.stages.release) - flock.spot.x)));
            expect([i, nearest < Q.scare]).toEqual([i, true]);
        });
    });

    test('A FOOT COMING DOWN NEAR A FLOCK SENDS IT UP, and only that flock', () => {
        const state = createGulls(Q);
        const spot = Q.spots[1];
        expect(stepGulls(state, [], 5, Q)).toBe(0);
        // Just outside its scare: nothing.
        expect(stepGulls(state, [{ x: spot.x + Q.scare + 1, z: spot.z }], 5, Q)).toBe(0);
        const others = Q.spots.filter((s, i) => i !== 1 && Math.hypot(s.x - spot.x - 20, s.z - spot.z) < Q.scare).length;
        expect(stepGulls(state, [{ x: spot.x + 20, z: spot.z }], 6, Q)).toBe(1 + others);
        expect(state.flocks[1].upAt).toBe(6);
        expect(state.flocks.filter((flock) => flock.upAt !== null)).toHaveLength(1 + others);
    });

    test('a flock in the air is not sent up again, and it comes down when its time is up, ready for the next foot', () => {
        const state = createGulls(Q);
        const step = [{ x: Q.spots[0].x, z: Q.spots[0].z }];
        stepGulls(state, step, 10, Q);
        expect(stepGulls(state, step, 12, Q)).toBe(0);
        expect(state.flocks[0].upAt).toBe(10);
        stepGulls(state, [], 10 + Q.seconds - 0.01, Q);
        expect(state.flocks[0].upAt).toBe(10);
        stepGulls(state, [], 10 + Q.seconds, Q);
        expect(state.flocks[0].upAt).toBeNull();
        expect(stepGulls(state, step, 10 + Q.seconds + 1, Q)).toBe(1);
        expect(state.flocks[0].upAt).toBe(10 + Q.seconds + 1);
    });

    test('at rest a gull stands where it was with its wings folded, and in the air it goes up and out, beats its wings, and comes back', () => {
        const state = createGulls(Q);
        const flock = state.flocks[0];
        const bird = flock.birds[0];
        const rest = gullAt(flock, bird, 3, Q);
        expect(rest.point).toEqual([flock.spot.x + bird.dx, 0.4, flock.spot.z + bird.dz]);
        expect(rest.wings).toBe(0);
        expect(gullAt(flock, bird, 9, Q)).toEqual(rest);
        flock.upAt = 20;
        // The moment it goes up and the moment it lands, it is where it rests.
        for (const time of [20, 20 + Q.seconds]) {
            const at = gullAt(flock, bird, time, Q).point;
            at.forEach((v, i) => expect(v).toBeCloseTo(rest.point[i], 6));
        }
        let highest = 0;
        let furthest = 0;
        const wings = new Set();
        for (let time = 20; time <= 20 + Q.seconds; time += 0.05) {
            const now = gullAt(flock, bird, time, Q);
            highest = Math.max(highest, now.point[1]);
            furthest = Math.max(furthest, Math.hypot(now.point[0] - rest.point[0], now.point[2] - rest.point[2]));
            expect(Math.abs(now.wings)).toBeLessThanOrEqual(1);
            expect(now.point[1]).toBeGreaterThanOrEqual(0.4 - 1e-9);
            wings.add(Math.sign(now.wings));
        }
        expect(highest).toBeGreaterThan(Q.up * 0.65);
        expect(highest).toBeLessThanOrEqual(Q.up + 0.5);
        expect(furthest).toBeGreaterThan(Q.out * 0.5);
        expect(furthest).toBeLessThanOrEqual(Q.out + 1e-9);
        expect(wings.has(1) && wings.has(-1)).toBe(true);
        // Half way up it is at its highest.
        expect(gullAt(flock, bird, 20 + Q.seconds / 2, Q).point[1]).toBeCloseTo(highest, 1);
        // Under a walker's waist, so a flock never hides a weak point.
        expect(Q.up).toBeLessThan(buildOf('walker', CONFIG.titans).height / 2);
    });
});

describe('DRESSED (TASKS E3): as it is drawn, on real three.js', () => {
    let THREE;
    beforeAll(async () => {
        THREE = await loadRealThree();
        globalThis.THREE = THREE;
    });
    afterAll(() => { delete globalThis.THREE; });

    const make = (options = {}) => {
        const built = buildScene(CONFIG, { aspect: 16 / 9 });
        return { built, view: createAmbientView(built.scene, CONFIG, options) };
    };
    const emerged = (x = 40, range = 300) => ({ living: true, out: true, stage: 'emerged', range, chest: [x, 62, -range] });
    const frames = (view, seconds, of, from = 0, each = () => {}) => {
        for (let step = 1; step <= seconds * HZ; step++) {
            const time = from + step / HZ;
            view.sync({ time, delta: 1 / HZ, titans: [], strength: 1, ...of(time) });
            each(time);
        }
    };
    const sizeOf = (object) => new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3());

    test('a neighboring gun is a base in a ring of sandbags, with a shield, a breech and two barrels that turn together', () => {
        const { view } = make();
        expect(view.sandbags.count).toBe(A.guns.spots.length * A.guns.bags);
        for (const gun of view.guns) {
            const names = gun.cradle.children.map((child) => child.name).sort();
            expect(names).toEqual(['neighbor-barrel', 'neighbor-barrel', 'neighbor-breech', 'neighbor-shield']);
            expect(gun.barrels).toHaveLength(2);
            // The barrels reach out past the shield, toward the field.
            const shield = gun.cradle.children.find((child) => child.name === 'neighbor-shield');
            expect(gun.barrels[0].position.z - A.guns.barrel[2] / 2).toBeLessThan(shield.position.z - 1);
        }
        // A bag sits on the berm, in front of its gun.
        const matrix = new THREE.Matrix4();
        const at = new THREE.Vector3();
        view.sandbags.getMatrixAt(0, matrix);
        at.setFromMatrixPosition(matrix);
        expect(at.y).toBeCloseTo(CONFIG.world.ridge.top + A.guns.bag[1] / 2, 6);
    });

    test('ITS BARRELS KICK BACK WHEN IT FIRES AND COME HOME, and a small flash stands at the muzzle, unless effects are calmer', () => {
        const run = (calm) => {
            const { view } = make();
            const target = emerged(120, 300);
            let most = 0;
            let kicked = 0;
            const home = -A.guns.barrel[2] / 2;
            // Before the first set piece, so the only lights are the two
            // fires' and the muzzles'.
            frames(view, 8, () => ({ titans: [target], calm }), 0, () => {
                most = Math.max(most, view.state().lights);
                for (const gun of view.guns) kicked = Math.max(kicked, gun.barrels[0].position.z - home);
            });
            return { most, kicked, rounds: view.state().rounds, view, home };
        };
        const plain = run(false);
        const calm = run(true);
        expect(plain.rounds).toBeGreaterThan(20);
        expect(calm.rounds).toBe(plain.rounds);
        // Both barrels of a gun together, back by no more than the kick.
        expect(plain.kicked).toBeGreaterThan(A.guns.kick * 0.5);
        expect(plain.kicked).toBeLessThanOrEqual(A.guns.kick + 1e-9);
        expect(calm.kicked).toBeCloseTo(plain.kicked, 9);
        // The fires are two lights each. A muzzle's flash is one more.
        const fires = A.fires.spots.length * 2;
        expect(calm.most).toBe(fires);
        expect(plain.most).toBeGreaterThan(fires);
        expect(plain.most).toBeLessThanOrEqual(fires + A.guns.spots.length);
        // And once the firing stops, every barrel is home.
        frames(plain.view, 2, () => ({ titans: [] }), 8);
        for (const gun of plain.view.guns) for (const barrel of gun.barrels) expect(barrel.position.z).toBeCloseTo(plain.home, 9);
        expect(A.guns.flash).toBeLessThan(0.1);
    });

    test('THE BACKGROUND\'S AIRCRAFT ARE NOT THE AIR STRIKE\'S: a fighter of its own shape, with two fins, and a transport as long as an airliner', () => {
        const { view } = make();
        const names = (plane) => plane.children.map((child) => child.name.replace(/^ambient-(aircraft|transport)-/, '')).sort();
        const strike = CONFIG.airstrike.aircraft.parts.map((p) => p.name).sort();
        expect(names(view.fighters[0])).not.toEqual(strike);
        expect(names(view.fighters[0]).filter((name) => name === 'fin')).toHaveLength(2);
        expect(names(view.fighters[0]).filter((name) => name === 'wing')).toHaveLength(2);
        expect(names(view.fighters[1])).toEqual(names(view.fighters[0]));
        // Smaller than the strike's aircraft is long, and swept.
        for (const plane of [...view.fighters, view.transport]) plane.visible = true;
        const fighter = sizeOf(view.fighters[0]);
        expect(fighter.z).toBeGreaterThan(18);
        expect(fighter.z).toBeLessThan(26);
        expect(fighter.x).toBeGreaterThan(12);
        const wing = view.fighters[0].children.find((child) => child.name.endsWith('wing'));
        expect(Math.abs(wing.rotation.y)).toBeGreaterThan(0.3);
        // The transport is an airliner, at the scale it is flown at.
        const transport = sizeOf(view.transport);
        expect(transport.z).toBeCloseTo((62 / 2 + 32.5 + 2.5) * P.transport.scale, 0);
        expect(transport.z / P.transport.scale).toBeGreaterThan(CONFIG.world.airliner.length - 2);
        expect(names(view.transport).filter((name) => name === 'engine')).toHaveLength(2);
        expect(transport.x).toBeGreaterThan(transport.z * 0.7);
    });

    test('a fighter\'s engines burn behind it for as long as it flies, and the transport\'s do not', () => {
        const { view } = make();
        const none = { strength: 0 };
        // Find a pair or a flyover, and count its lights.
        let burning = 0;
        let transportLights = null;
        for (let step = 1; step <= 200 * HZ && burning < 30; step++) {
            view.sync({ time: step / HZ, delta: 1 / HZ, titans: [], strength: 1 });
            const s = view.state();
            const fires = A.fires.spots.length * 2;
            if (s.flying.length === 1 && s.flying[0] === 'transport') transportLights = s.lights - fires;
            if (s.flying.length === 1 && (s.flying[0] === 'pair' || s.flying[0] === 'flyover')) {
                expect(s.lights - fires).toBe(2);
                burning += 1;
            }
        }
        expect(burning).toBe(30);
        expect(transportLights).toBe(0);
        expect(none.strength).toBe(0);
    });

    test('THE FIRES SMOKE, AND THE SMOKE LEANS WITH THE WIND: more puffs as it burns, further downwind in a storm than at dusk', () => {
        const lean = (wind) => {
            const { view } = make();
            // Held in a hush, so nothing else in the scene smokes.
            const coming = [{ living: true, stage: 'hidden', range: 690, chest: [0, 60, -690] }];
            let early = 0;
            frames(view, 12, () => ({ titans: coming, wind }), 0, (time) => { if (Math.abs(time - 2) < 1e-9) early = view.state().smoke; });
            const matrix = new THREE.Matrix4();
            const at = new THREE.Vector3();
            let furthest = -Infinity;
            let highest = -Infinity;
            let drawn = 0;
            for (let i = 0; i < view.smoke.count; i++) {
                view.smoke.getMatrixAt(i, matrix);
                if (matrix.elements[0] === 0 && matrix.elements[5] === 0) continue;
                at.setFromMatrixPosition(matrix);
                drawn += 1;
                if (at.x < 0) furthest = Math.max(furthest, at.x - A.fires.spots[0].at[0]);
                highest = Math.max(highest, at.y);
            }
            return { early, late: view.state().smoke, furthest, highest, drawn };
        };
        const still = lean(0);
        const storm = lean(1);
        expect(still.early).toBeGreaterThan(2);
        expect(still.late).toBeGreaterThan(still.early * 2);
        expect(still.drawn).toBe(still.late);
        // Standing straight up in still air, and well over to the side in a wind.
        expect(still.furthest).toBeCloseTo(0, 6);
        expect(storm.furthest).toBeGreaterThan(30);
        // As high as the hangars and the towers, and under the pool.
        expect(still.highest).toBeGreaterThan(40);
        expect(storm.late).toBeLessThan(A.smoke.pool);
    });

    test('rockets and wreckage leave trails, the pool is never outgrown, and none of it is left when the background is switched off', () => {
        const { view } = make();
        let most = 0;
        let withSalvo = 0;
        let withoutAnything = Infinity;
        for (let step = 1; step <= 240 * HZ; step++) {
            view.sync({ time: step / HZ, delta: 1 / HZ, titans: [], strength: 1, wind: 0.5 });
            const s = view.state();
            most = Math.max(most, s.smoke);
            if (s.flying.includes('salvo')) withSalvo = Math.max(withSalvo, s.smoke);
            if (s.flying.length === 0 && step > 30 * HZ) withoutAnything = Math.min(withoutAnything, s.smoke);
        }
        // A salvo in the air smokes a good deal more than the fires alone.
        expect(withSalvo).toBeGreaterThan(withoutAnything + 15);
        expect(most).toBeLessThanOrEqual(A.smoke.pool);
        expect(most).toBeLessThan(A.smoke.pool * 0.95);
        // Switched off: the fires go out and the last of the smoke drifts away.
        for (let step = 1; step <= 10 * HZ; step++) view.sync({ time: 240 + step / HZ, delta: 1 / HZ, titans: [], strength: 0 });
        expect(view.state()).toMatchObject({ smoke: 0, lights: 0 });
    });

    test('with calmer effects a splash is thinner, and with no pool to throw into nothing breaks', () => {
        const run = (options, calm) => {
            const built = buildScene(CONFIG, { aspect: 16 / 9 });
            const motes = options.pool ? createMoteView(built.scene, CONFIG) : null;
            const view = createAmbientView(built.scene, CONFIG, { motes });
            // Strength stays whole here, so the same pieces come: only the
            // splash is thinned.
            for (let step = 1; step <= 120 * HZ; step++) view.sync({ time: step / HZ, delta: 1 / HZ, titans: [], strength: 1, calm });
            return { splashes: view.state().splashes, emitted: motes ? motes.state().emitted : 0 };
        };
        const full = run({ pool: true }, false);
        const calm = run({ pool: true }, true);
        expect(full.splashes).toBeGreaterThan(0);
        expect(calm.splashes).toBe(full.splashes);
        expect(calm.emitted).toBeLessThan(full.emitted * 0.6);
        expect(calm.emitted).toBeGreaterThan(0);
        expect(run({ pool: false }, false)).toEqual({ splashes: full.splashes, emitted: 0 });
    });

    test('the searchlights\' beams are in the sky, turn with the arithmetic, and show more as it darkens', () => {
        const { view } = make();
        const L = A.searchlights;
        const lit = (dark) => { view.sync({ time: 12, delta: 1 / HZ, titans: [], strength: 1, dark }); return view.lights.map((one) => one.beam.material.color.r); };
        const dusk = lit(0);
        const storm = lit(1);
        const full = new THREE.Color(L.color).r;
        dusk.forEach((r, i) => {
            expect(r).toBeCloseTo(full * L.dim, 9);
            expect(storm[i]).toBeCloseTo(full * L.bright, 9);
        });
        view.lights.forEach((one, i) => {
            const aim = beamAim(i, 12, L);
            expect(one.lamp.rotation.x).toBeCloseTo(aim.pitch, 9);
            expect(one.lamp.rotation.y).toBeCloseTo(-aim.yaw, 9);
            // The beam's far end is high in the air, ahead of the line.
            one.lamp.updateMatrixWorld(true);
            const far = new THREE.Vector3(0, 0, -L.length).applyMatrix4(one.beam.matrixWorld);
            expect(far.y).toBeGreaterThan(150);
            expect(far.z).toBeLessThan(-200);
            expect(new THREE.Box3().setFromObject(one.beam).getSize(new THREE.Vector3()).length()).toBeGreaterThan(L.length * 0.9);
        });
        // Switched off, there is no beam.
        view.sync({ time: 13, delta: 1 / HZ, titans: [], strength: 0, dark: 1 });
        for (const one of view.lights) expect(one.beam.visible).toBe(false);
    });

    test('THE LAMPS SWING ON TO A TITAN THE LINE LIGHTS (the Apex breaking ground, TASKS T9d) over `turn` seconds, the guns turn to it, and both go back after', () => {
        const { view } = make();
        const L = CONFIG.ambient.searchlights;
        const near = { ...emerged(40, 150), id: 1 };
        const apex = { living: true, out: true, stage: 'hidden', range: 690, chest: [0, 20, -690], id: 7, focus: true, lit: true, light: [0, 40, -690] };
        let time = 20;
        const sync = (titans, seconds) => {
            for (let i = 0; i < seconds * HZ; i++) {
                time += 1 / HZ;
                view.sync({ time, delta: 1 / HZ, titans, strength: 1, dark: 1 });
            }
        };
        sync([near], 1);
        expect(view.state()).toMatchObject({ lean: 0, aimedAt: 1 });
        sync([near, apex], L.turn / 2);
        expect(view.state().lean).toBeCloseTo(0.5, 1);
        sync([near, apex], L.turn);
        expect(view.state()).toMatchObject({ lean: 1, aimedAt: 7 });
        // Every lamp's beam runs straight at the point it lights, AND ENDS
        // THERE (Steve's QA, 2026-11-27: they stopped short in the air),
        // tightened to `focus` across its far end.
        view.lights.forEach((one) => {
            one.lamp.updateMatrixWorld(true);
            const lamp = new THREE.Vector3().setFromMatrixPosition(one.lamp.matrixWorld);
            const along = new THREE.Vector3(0, 0, -1).applyMatrix4(one.beam.matrixWorld).sub(lamp).normalize();
            const toward = new THREE.Vector3(...apex.light).sub(lamp).normalize();
            expect(along.dot(toward)).toBeGreaterThan(0.9999);
            const end = new THREE.Vector3(0, 0, -L.length).applyMatrix4(one.beam.matrixWorld);
            expect(end.distanceTo(new THREE.Vector3(...apex.light))).toBeLessThan(0.01);
            const rim = new THREE.Vector3(L.radius[1], 0, -L.length).applyMatrix4(one.beam.matrixWorld);
            expect(rim.distanceTo(end)).toBeCloseTo(L.focus, 6);
        });
        expect(view.state().lit).toEqual(apex.light);
        // Focused, a beam is `glare` times as bright as sweeping (dark: 1).
        const swept = new THREE.Color(L.color).multiplyScalar(A.searchlights.bright);
        view.lights.forEach((one) => expect(one.beam.material.color.r).toBeCloseTo(swept.r * L.glare, 6));
        // A titan the guns are on but the lamps are not (the rest of the
        // Apex's climb) has the lamps back on their sweep.
        sync([near, { ...apex, lit: false }], L.turn + 0.2);
        expect(view.state()).toMatchObject({ lean: 0, aimedAt: 7 });
        view.state().beams.forEach((beam) => expect(beam).toMatchObject({ length: L.length, far: L.radius[1] }));
        view.lights.forEach((one) => expect(one.beam.material.color.r).toBeCloseTo(swept.r, 6));
        // Back to sweeping, and the guns back on the nearest, once it is not watched.
        sync([near, { ...apex, focus: false, lit: false }], L.turn + 0.2);
        expect(view.state()).toMatchObject({ lean: 0, aimedAt: 1 });
        view.lights.forEach((one, i) => {
            const aim = beamAim(i, time, L);
            expect(one.lamp.rotation.x).toBeCloseTo(aim.pitch, 9);
        });
    });

    test('A BEAM OPENS AWAY FROM ITS LAMP (Steve\'s look at E3): narrow at the housing, wide in the sky, and still wider there as the eye sees it', () => {
        const { view } = make();
        const L = A.searchlights;
        expect(beamWidth(0, L)).toBeCloseTo(L.radius[0] * 2, 12);
        expect(beamWidth(L.length, L)).toBeCloseTo(L.radius[1] * 2, 12);
        expect(beamWidth(L.length / 2, L)).toBeCloseTo(L.radius[0] + L.radius[1], 12);
        expect(beamWidth(L.length * 3, L)).toBe(beamWidth(L.length, L));
        view.sync({ time: 12, delta: 1 / HZ, titans: [], strength: 1, dark: 1 });
        for (const one of view.lights) {
            const position = one.beam.geometry.getAttribute('position');
            const color = one.beam.geometry.getAttribute('color');
            let near = 0;
            let far = 0;
            let nearLight = 0;
            let farLight = 1;
            for (let i = 0; i < position.count; i++) {
                const radius = Math.hypot(position.getX(i), position.getY(i));
                const along = -position.getZ(i);
                // Every vertex is on the cone the arithmetic describes.
                expect(radius * 2).toBeCloseTo(beamWidth(along, L), 3);
                if (along < 1) { near = Math.max(near, radius); nearLight = Math.max(nearLight, color.getX(i)); }
                if (along > L.length - 1) { far = Math.max(far, radius); farLight = Math.min(farLight, color.getX(i)); }
            }
            expect(near).toBeCloseTo(L.radius[0], 4);
            expect(far).toBeCloseTo(L.radius[1], 3);
            // Its light thins as it spreads.
            expect(nearLight).toBeCloseTo(1, 6);
            expect(farLight).toBeCloseTo(L.fade, 6);
            // THROUGH THE LENS: the far end is drawn wider than the near
            // end, from the seat, wherever the beam happens to point.
            one.lamp.updateMatrixWorld(true);
            const eye = new THREE.Vector3(0, CONFIG.seat.eyeHeight, 0);
            const lamp = new THREE.Vector3().setFromMatrixPosition(one.beam.matrixWorld);
            const tip = new THREE.Vector3(0, 0, -L.length).applyMatrix4(one.beam.matrixWorld);
            const nearAngle = beamWidth(0, L) / lamp.distanceTo(eye);
            const farAngle = beamWidth(L.length, L) / tip.distanceTo(eye);
            expect(farAngle).toBeGreaterThan(nearAngle * 4);
        }
        // A lamp's own width at the housing, and a real spread beyond it.
        expect(L.radius[0]).toBeLessThan(1);
        expect(L.radius[1]).toBeGreaterThan(L.radius[0] * 20);
    });

    test('the radar stands on the control tower and turns, and the windsock stands out in a wind', () => {
        const { view } = make();
        const tower = CONFIG.world.tower;
        expect(view.radar.position.x).toBe(tower.x);
        expect(view.radar.position.z).toBe(tower.z);
        expect(view.radar.position.y).toBeGreaterThan(tower.height);
        view.sync({ time: A.radar.turn / 4, delta: 1 / HZ, titans: [], strength: 1 });
        expect(view.radar.rotation.y).toBeCloseTo(Math.PI / 2, 9);
        const tip = (wind) => {
            view.sync({ time: 7, delta: 1 / HZ, titans: [], strength: 1, wind });
            view.sock.updateMatrixWorld(true);
            const sock = view.pivot.children[0];
            return new THREE.Vector3(0.5, 0, 0).applyMatrix4(sock.matrixWorld);
        };
        const limp = tip(0);
        const out = tip(1);
        // Downwind is +X. In a wind its tip is out to that side and up level
        // with the pole's top, and in still air it hangs.
        expect(out.x - A.windsock.x).toBeGreaterThan(A.windsock.length * 0.9);
        expect(out.y).toBeGreaterThan(limp.y + 2);
        expect(limp.y).toBeLessThan(A.windsock.pole - 3);
    });

    test('THE GULLS GO UP FROM UNDER A FOOT: every bird of that flock, off the ground and beating, and they settle again', () => {
        const { view } = make();
        const Q = A.gulls;
        expect(view.birds.count).toBe(Q.spots.length * Q.each);
        const matrix = new THREE.Matrix4();
        const at = new THREE.Vector3();
        const turn = new THREE.Quaternion();
        const size = new THREE.Vector3();
        const read = (i) => { view.birds.getMatrixAt(i, matrix); matrix.decompose(at, turn, size); return { y: at.y, span: size.x, x: at.x, z: at.z }; };
        view.sync({ time: 1, delta: 1 / HZ, titans: [], strength: 1 });
        expect(view.state().gulls).toBe(0);
        // At rest: on the ground, wings folded.
        for (let i = 0; i < Q.each; i++) {
            expect(read(i).y).toBeCloseTo(0.4, 6);
            expect(read(i).span).toBeCloseTo(Q.size * 0.3, 6);
        }
        // A foot comes down beside the first flock.
        view.sync({ time: 2, delta: 1 / HZ, titans: [], strength: 1, steps: [{ x: Q.spots[0].x + 10, z: Q.spots[0].z }] });
        expect(view.state().gulls).toBeGreaterThanOrEqual(1);
        const spans = new Set();
        frames(view, 3, () => ({}), 2, () => spans.add(read(0).span.toFixed(1)));
        for (let i = 0; i < Q.each; i++) expect(read(i).y).toBeGreaterThan(8);
        // The wings beat: wide and narrow by turns.
        expect(spans.size).toBeGreaterThan(3);
        // They come back down where they were.
        frames(view, Q.seconds, () => ({}), 5);
        expect(view.state().gulls).toBe(0);
        expect(read(0).y).toBeCloseTo(0.4, 6);
        // With the background off there are no gulls to see.
        view.sync({ time: 40, delta: 1 / HZ, titans: [], strength: 0 });
        for (let i = 0; i < view.birds.count; i++) {
            view.birds.getMatrixAt(i, matrix);
            // Shrunk to nothing: no width, no height, no depth.
            expect(Math.abs(matrix.elements[0]) + Math.abs(matrix.elements[5]) + Math.abs(matrix.elements[10])).toBe(0);
        }
    });

    test('a new run puts the smoke out, lands the gulls and brings every barrel home', () => {
        const { view } = make();
        const Q = A.gulls;
        frames(view, 12, (time) => ({ titans: [emerged(120, 300)], steps: time < 0.1 ? [{ x: Q.spots[0].x, z: Q.spots[0].z }] : [] }));
        expect(view.state().smoke).toBeGreaterThan(5);
        expect(view.state().rounds).toBeGreaterThan(0);
        view.reset();
        view.sync({ time: 0, delta: 0, titans: [], strength: 1 });
        expect(view.state()).toMatchObject({ rounds: 0, gulls: 0, begun: 1 });
        // Only the puffs this very frame sent up.
        expect(view.state().smoke).toBe(0);
        for (const gun of view.guns) for (const barrel of gun.barrels) expect(barrel.position.z).toBeCloseTo(-A.guns.barrel[2] / 2, 9);
    });
});

describe('WHAT THE BACKGROUND BEGINS IS TOLD TO THE SOUND, ONCE (T8 round 2)', () => {
    let THREE;
    beforeAll(async () => {
        THREE = await loadRealThree();
        globalThis.THREE = THREE;
    });
    afterAll(() => { delete globalThis.THREE; });

    test('every set piece as it begins, and every neighbor\'s round from its own gun, and the reports empty when taken', () => {
        const built = buildScene(CONFIG, { aspect: 16 / 9 });
        const view = createAmbientView(built.scene, CONFIG, {});
        const target = { living: true, out: true, stage: 'emerged', range: 300, chest: [40, 62, -300] };
        const heard = [];
        for (let step = 1; step <= 120 * 60; step++) {
            view.sync({ time: step / 60, delta: 1 / 60, titans: [target], strength: 1 });
            if (step % 600 === 0) heard.push(...view.takeHeard());
        }
        heard.push(...view.takeHeard());
        const state = view.state();
        const pieces = heard.filter((one) => one.kind === 'piece');
        const rounds = heard.filter((one) => one.kind === 'round');
        expect(pieces).toHaveLength(state.begun);
        expect(state.begun).toBeGreaterThan(3);
        expect(rounds).toHaveLength(state.rounds);
        expect(state.rounds).toBeGreaterThan(20);
        const spots = view.guns.map((gun) => gun.at);
        for (const round of rounds) expect(spots).toContain(round.point);
        expect(view.takeHeard()).toEqual([]);
        // A new run starts with nothing still to tell.
        view.sync({ time: 121, delta: 1 / 60, titans: [target], strength: 1 });
        view.reset();
        expect(view.takeHeard()).toEqual([]);
    });
});
