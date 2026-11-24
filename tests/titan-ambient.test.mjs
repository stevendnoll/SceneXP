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
    gunTarget, aimTo, turnToward, roundsBy, roundTo, gunPoint, emberSpots, emberPositions, blowOf, lightShare
} = await import('../www/titan/js/ambient.js');
const { createAmbientView } = await import('../www/titan/js/ambientview.js');
const { isLand, landHalf } = await import('../www/titan/js/world.js');
const { seeded, wheelSite } = await import('../www/titan/js/skyline.js');
const { buildOf } = await import('../www/titan/js/rig.js');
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
        // longer than that, on every difficulty and for every kind.
        for (const level of ['easy', 'medium', 'hard']) {
            for (const kind of Object.keys(CONFIG.titans.kinds)) {
                const spec = CONFIG.titans.kinds[kind];
                const speed = spec.step / spec.stepSeconds * CONFIG.difficulty[level].titanSpeed;
                expect((CONFIG.stages.release - CONFIG.stages.silhouette) / speed).toBeGreaterThan(P.longest - 0.5);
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

    test('it flies its arc tumbling, and where it lands a white column goes up fast and comes down slower', () => {
        const K = P.wreckage;
        const piece = { kind: 'wreckage', at: 5, from: [100, 30, -680], to: [-300, CONFIG.sea.level, -250], spin: 3 };
        expect(wreckageAt(piece, 4.9, K)).toBeNull();
        const mid = wreckageAt(piece, 5 + K.seconds / 2, K);
        expect(mid.flying).toBe(true);
        arcAt(piece.from, piece.to, K.peak, 0.5).forEach((v, i) => expect(mid.point[i]).toBeCloseTo(v, 6));
        expect(mid.turn).toBeCloseTo(K.seconds / 2 * 3, 9);
        expect(mid.splash).toBe(0);
        const landed = wreckageAt(piece, 5 + K.seconds + 1e-6, K);
        expect(landed).toMatchObject({ point: piece.to, flying: false });
        expect(landed.splash).toBeCloseTo(0, 2);
        const top = wreckageAt(piece, 5 + K.seconds + K.splash.rise, K);
        expect(top.splash).toBeCloseTo(K.splash.height, 9);
        const rising = wreckageAt(piece, 5 + K.seconds + K.splash.rise / 2, K).splash;
        const falling = wreckageAt(piece, 5 + K.seconds + K.splash.rise + K.splash.fall / 2, K).splash;
        expect(rising).toBeGreaterThan(K.splash.height / 2);
        expect(falling).toBeCloseTo(rising, 9);
        expect(K.splash.fall).toBeGreaterThan(K.splash.rise * 2);
        expect(wreckageAt(piece, 5 + K.seconds + K.splash.rise + K.splash.fall + 1e-6, K)).toBeNull();
        // A column a person would call enormous, and a titan would not.
        expect(K.splash.height).toBeGreaterThan(25);
        expect(K.splash.height).toBeLessThan(buildOf('walker', CONFIG.titans).height / 2);
    });
});

describe('the neighboring guns', () => {
    const G = A.guns;
    const titan = (stage, range, living = true) => ({ stage, range, living, chest: [0, 60, -range] });

    test('THEY FIRE AT THE NEAREST TITAN THAT HAS EMERGED, and at nothing the fog still hides', () => {
        const near = titan('emerged', 200);
        expect(gunTarget([titan('emerged', 350), near, titan('emerged', 300)])).toBe(near);
        expect(gunTarget([titan('silhouette', 500), titan('lights', 640), titan('hidden', 690)])).toBeNull();
        // A nearer one that is falling is not a target.
        expect(gunTarget([titan('emerged', 100, false), near])).toBe(near);
        expect(gunTarget([])).toBeNull();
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
        expect(source).toContain('watched.push({ living: isLiving(titan), stage: titan.stage, range: titan.range, chest });');
        expect(source).toMatch(/ambient\.sync\(\{[^}]*titans: playing \? watched : \[\]/);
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
    const emerged = (x = 40, range = 300) => ({ living: true, stage: 'emerged', range, chest: [x, 62, -range] });
    const play = (view, seconds, of, from = 0) => {
        for (let step = 1; step <= seconds * HZ; step++) view.sync({ time: from + step / HZ, delta: 1 / HZ, titans: [], strength: 1, ...of(from + step / HZ) });
    };

    test('everything is made once: four guns, two aircraft and the transport, the wreckage and its column, and four pools', () => {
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
        view.group.traverse((object) => {
            if (object.material) expect([object.name, object.material.fog]).toEqual([object.name, true]);
        });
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

    test('the column stands where the wreckage landed, on the water, as tall as the arithmetic says', () => {
        const { view } = make();
        const state = createAmbient(A);
        let piece = null;
        for (let time = 0; time < 600 && !piece; time += 1 / HZ) piece = stepAmbient(state, { time, hush: false, strength: 1 }, CONFIG).find((p) => p.kind === 'wreckage') || null;
        expect(piece).not.toBeNull();
        const top = piece.at + P.wreckage.seconds + P.wreckage.splash.rise;
        for (let step = 1; step <= top * HZ; step++) view.sync({ time: step / HZ, delta: 1 / HZ, titans: [], strength: 1 });
        expect(view.splash.visible).toBe(true);
        const box = new THREE.Box3().setFromObject(view.splash);
        expect(box.min.y).toBeCloseTo(CONFIG.sea.level, 3);
        expect(box.max.y - box.min.y).toBeGreaterThan(P.wreckage.splash.height * 0.95);
        expect((box.min.x + box.max.x) / 2).toBeCloseTo(piece.to[0], 3);
        expect((box.min.z + box.max.z) / 2).toBeCloseTo(piece.to[2], 3);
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
