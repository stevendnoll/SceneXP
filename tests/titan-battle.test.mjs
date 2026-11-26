// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The battle around the fight (the round after T6): the line takes losses,
 * a transport gets away for every titan down, the city keeps dying, the
 * gun is alive when it fires, ash falls through the air, and a titan's
 * armor comes off in pieces.
 *
 * WHAT IS HELD HERE. None of it decides anything: each is told what the
 * rules say and gives nothing back. What is lost stays lost. A transport
 * earned is a transport sent, once, and the hush does not hold it. The
 * towers that fall are ones the seat can watch, and each falls once. And
 * nothing near the eye is ever large, quick or in front of the reticle.
 */
import { readFile } from 'node:fs/promises';
import { loadRealThree } from './helpers/real-three.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const {
    lossesOf, gunLost, lightLost, soldiersLost, createAmbient, stepAmbient, lengthOf, emberSpots, emberPositions
} = await import('../www/titan/js/ambient.js');
const { soldierSpots, standing } = await import('../www/titan/js/soldiers.js');
const { doomed, standsAt, nextToFall, ruined, towerBoxes, fallingBoxes, breakOf, fallToward, tipAt, fallPlan, boxCorners, boxWalls, boxTriangles, BOX_FLOATS, WALL_FLOATS, openingTowers, heightOf } = await import('../www/titan/js/skyline.js');
const { recoilAt, casingAt, createGunView } = await import('../www/titan/js/gunview.js');
const { awayText, awayLine } = await import('../www/titan/js/hud.js');
const { howToPlay } = await import('../www/titan/js/teach.js');
const { createAmbientView } = await import('../www/titan/js/ambientview.js');
const { createSoldierView } = await import('../www/titan/js/soldierview.js');
const { createCityView } = await import('../www/titan/js/cityview.js');
const { createTitanView } = await import('../www/titan/js/titanview.js');
const { buildScene } = await import('../www/titan/js/stage.js');
const { buildOf } = await import('../www/titan/js/rig.js');
const { fovFor } = await import('../www/titan/js/stage.js');

const A = CONFIG.ambient;
const L = A.losses;
const HZ = 60;
const DEG = Math.PI / 180;

describe('THE LINE TAKES LOSSES', () => {
    test('one for each mark the emplacement\'s health has been down to, and none while it is whole', () => {
        expect(lossesOf(100, 100, L)).toBe(0);
        expect(lossesOf(76, 100, L)).toBe(0);
        expect(lossesOf(75, 100, L)).toBe(1);
        expect(lossesOf(51, 100, L)).toBe(1);
        expect(lossesOf(50, 100, L)).toBe(2);
        expect(lossesOf(25, 100, L)).toBe(3);
        expect(lossesOf(0, 100, L)).toBe(3);
        const marks = [...L.at];
        expect(marks).toEqual([...marks].sort((a, b) => b - a));
    });

    test('the far guns go first, one a loss, and the nearest on the left is never lost: the visitor is not left alone on the line', () => {
        const guns = A.guns.spots;
        expect(L.guns).toHaveLength(L.at.length);
        expect(new Set(L.guns).size).toBe(L.guns.length);
        for (const index of L.guns) expect(index).toBeLessThan(guns.length);
        const kept = guns.map((_, index) => index).filter((index) => !L.guns.includes(index));
        expect(kept).toHaveLength(1);
        // The first lost is further from the seat than the last.
        expect(Math.abs(guns[L.guns[0]].x)).toBeGreaterThan(Math.abs(guns[L.guns[L.guns.length - 1]].x));
        for (let count = 0; count <= 3; count++) {
            expect(guns.filter((_, index) => gunLost(index, count, L))).toHaveLength(count);
            expect(gunLost(kept[0], count, L)).toBe(false);
        }
        // Lost at one count is lost at every count after.
        for (const index of L.guns) {
            let was = false;
            for (let count = 0; count <= 3; count++) {
                const now = gunLost(index, count, L);
                expect(was && !now).toBe(false);
                was = now;
            }
        }
    });

    test('a searchlight is dark from the second loss, and more of the line\'s soldiers are gone at each', () => {
        expect(lightLost(L.light, 1, L)).toBe(false);
        expect(lightLost(L.light, 2, L)).toBe(true);
        expect(lightLost(L.light === 0 ? 1 : 0, 3, L)).toBe(false);
        expect(soldiersLost(0, L)).toBe(0);
        let last = 0;
        for (let count = 1; count <= 3; count++) {
            expect(soldiersLost(count, L)).toBeGreaterThan(last);
            last = soldiersLost(count, L);
        }
        // Most of the line is gone by the last, and never all of it.
        expect(last).toBeGreaterThan(0.4);
        expect(last).toBeLessThan(0.7);
    });

    test('THE SOLDIERS LOST ARE SCATTERED ALONG THE LINE, the same ones every time, and those lost first stay lost', () => {
        const spots = soldierSpots(CONFIG);
        for (const spot of spots) {
            expect(spot.rank).toBeGreaterThanOrEqual(0);
            expect(spot.rank).toBeLessThan(1);
        }
        expect(new Set(spots.map((spot) => spot.rank.toFixed(6))).size).toBe(spots.length);
        const trench = spots.filter((spot) => spot.group === 'trench');
        for (let count = 1; count <= 3; count++) {
            const lost = soldiersLost(count, L);
            const gone = trench.filter((spot) => !standing(spot, lost));
            const share = gone.length / trench.length;
            expect(share).toBeGreaterThan(lost - 0.12);
            expect(share).toBeLessThan(lost + 0.12);
            // On both sides of the gun, not one end of the trench.
            expect(gone.some((spot) => spot.x < 0)).toBe(true);
            expect(gone.some((spot) => spot.x > 0)).toBe(true);
            // Whoever was gone a loss ago is gone now.
            for (const spot of trench) if (!standing(spot, soldiersLost(count - 1, L))) expect(standing(spot, lost)).toBe(false);
        }
        expect(spots.every((spot) => standing(spot, 0))).toBe(true);
    });

    describe('as it is drawn, on real three.js', () => {
        let THREE;
        beforeAll(async () => {
            THREE = await loadRealThree();
            globalThis.THREE = THREE;
        });
        afterAll(() => { delete globalThis.THREE; });
        const emerged = { living: true, out: true, stage: 'emerged', range: 300, chest: [40, 62, -300] };

        test('A GUN KNOCKED OUT FIRES NOTHING, HANGS ITS BARRELS AND BURNS, and the others fight on', () => {
            const run = (losses) => {
                const built = buildScene(CONFIG, { aspect: 16 / 9 });
                const view = createAmbientView(built.scene, CONFIG);
                let lights = 0;
                for (let step = 1; step <= 30 * HZ; step++) {
                    view.sync({ time: step / HZ, delta: 1 / HZ, titans: [emerged], strength: 1, losses });
                    lights = Math.max(lights, view.state().lights);
                }
                return { view, state: view.state(), lights };
            };
            const whole = run(0);
            const hurt = run(2);
            expect(whole.state.out).toBe(0);
            expect(hurt.state.out).toBe(2);
            // Fewer rounds from fewer guns, and not none.
            expect(hurt.state.rounds).toBeLessThan(whole.state.rounds * 0.75);
            expect(hurt.state.rounds).toBeGreaterThan(whole.state.rounds * 0.25);
            for (const gun of hurt.view.guns) {
                if (gunLost(gun.index, 2, L)) {
                    expect(gun.pitch).toBeCloseTo(-L.droop, 6);
                    expect(gun.shotAt).toBe(-Infinity);
                } else {
                    expect(gun.pitch).toBeGreaterThan(0);
                    expect(gun.shotAt).toBeGreaterThan(0);
                }
            }
            // It burns: more smoke in the air than a whole line makes.
            expect(hurt.state.smoke).toBeGreaterThan(whole.state.smoke);
            // And a new run stands every gun up again.
            hurt.view.reset();
            hurt.view.sync({ time: 0.1, delta: 1 / HZ, titans: [], strength: 1, losses: 0 });
            expect(hurt.view.state().out).toBe(0);
        });

        test('a dark searchlight throws no beam, and the other still does', () => {
            const built = buildScene(CONFIG, { aspect: 16 / 9 });
            const view = createAmbientView(built.scene, CONFIG);
            view.sync({ time: 1, delta: 1 / HZ, titans: [], strength: 1, dark: 1, losses: 2 });
            view.lights.forEach((one, i) => expect([i, one.beam.visible]).toEqual([i, i !== L.light]));
            view.sync({ time: 2, delta: 1 / HZ, titans: [], strength: 1, dark: 1, losses: 0 });
            for (const one of view.lights) expect(one.beam.visible).toBe(true);
        });

        test('THE TRENCH THINS: those who are lost are taken off the line with their rifles, and a new run musters everybody', () => {
            const built = buildScene(CONFIG, { aspect: 16 / 9 });
            const view = createSoldierView(built.scene, CONFIG);
            const all = view.spots.length;
            const rifles = () => {
                const matrix = new THREE.Matrix4();
                let n = 0;
                for (let i = 0; i < view.rifles.count; i++) {
                    view.rifles.getMatrixAt(i, matrix);
                    if (Math.abs(matrix.elements[0]) + Math.abs(matrix.elements[1]) + Math.abs(matrix.elements[2]) > 1e-9) n += 1;
                }
                return n;
            };
            view.sync({ time: 1, titans: [{ living: true, range: 300 }] });
            expect(view.state().standing).toBe(all);
            expect(rifles()).toBe(all);
            const lost = soldiersLost(2, L);
            view.sync({ time: 2, titans: [{ living: true, range: 300 }], lost });
            const left = view.spots.filter((spot) => standing(spot, lost)).length;
            expect(left).toBeLessThan(all);
            expect(view.state().standing).toBe(left);
            expect(rifles()).toBe(left);
            // Nobody who is gone fires.
            for (let step = 0; step < 4 * HZ; step++) view.sync({ time: 2 + step / HZ, titans: [{ living: true, range: 300 }], lost });
            expect(view.state().firing).toBeLessThanOrEqual(left);
            view.reset();
            view.sync({ time: 0.5, titans: [{ living: true, range: 300 }] });
            expect(view.state().standing).toBe(all);
            expect(rifles()).toBe(all);
        });
    });
});

describe('A TRANSPORT GETS AWAY FOR EVERY TITAN DOWN', () => {
    const P = A.pieces;
    const play = (script, seconds, strength = 1) => {
        const state = createAmbient(A);
        const sent = [];
        for (let step = 0; step <= seconds * HZ; step++) {
            const time = step / HZ;
            const now = script(time);
            for (const piece of stepAmbient(state, { time, hush: false, strength, ...now }, CONFIG)) if (piece.kind === 'transport') sent.push(time);
        }
        return { state, sent };
    };

    test('one as a run begins, and then one for each that has been earned, once each', () => {
        // Titans fall at 40, 70 and 100 seconds.
        const felled = (time) => (time >= 100 ? 3 : time >= 70 ? 2 : time >= 40 ? 1 : 0);
        const { state, sent } = play((time) => ({ away: 1 + felled(time) }), 140);
        expect(sent).toHaveLength(4);
        expect(sent[0]).toBe(0);
        expect(state.sent).toBe(4);
        // Each within a transport's own flight of the fall that earned it:
        // it waits only for the sky to be clear.
        const flight = lengthOf({ kind: 'transport', at: 0 }, P);
        [40, 70, 100].forEach((at, i) => {
            expect(sent[i + 1]).toBeGreaterThanOrEqual(at);
            expect(sent[i + 1]).toBeLessThan(at + flight + P.longest);
        });
    });

    test('THE HUSH DOES NOT HOLD IT, though it holds every other set piece, and a strike landing does', () => {
        const state = createAmbient(A);
        const kinds = [];
        for (let step = 0; step <= 60 * HZ; step++) {
            const time = step / HZ;
            for (const piece of stepAmbient(state, { time, hush: time > 2, strength: 1, away: time >= 20 ? 2 : 1 }, CONFIG)) kinds.push([piece.kind, time]);
        }
        expect(kinds.map(([kind]) => kind)).toEqual(['transport', 'transport']);
        expect(kinds[1][1]).toBeGreaterThanOrEqual(20);
        expect(kinds[1][1]).toBeLessThan(21);
        // Round a strike's landing it waits.
        const { sent } = play((time) => ({ away: time >= 20 ? 2 : 1, strikeAt: 21 }), 40);
        expect(sent[1]).toBeGreaterThan(21 + P.clear - 0.1);
    });

    test('two earned close together leave one after the other, and a run joined part way in is owed none for what fell before', () => {
        const { sent } = play((time) => ({ away: time >= 30 ? 3 : 1 }), 80);
        expect(sent).toHaveLength(3);
        expect(sent[2] - sent[1]).toBeGreaterThan(lengthOf({ kind: 'transport', at: 0 }, P) - 0.1);
        const late = createAmbient(A);
        const begun = [];
        for (let step = 0; step <= 30 * HZ; step++) {
            const time = 75 + step / HZ;
            for (const piece of stepAmbient(late, { time, hush: true, strength: 1, away: 4 }, CONFIG)) begun.push(piece.kind);
        }
        expect(begun).toEqual([]);
        expect(late.sent).toBe(4);
    });

    test('with the background off there are none, and it is said in words either way', () => {
        expect(play(() => ({ away: 5 }), 30, 0).sent).toEqual([]);
        expect(awayText(3, 9)).toBe('Titan down. Transport 3 of 9 is away.');
        expect(awayText(9, 9)).toBe('Titan down. The last transport is away.');
        expect(awayLine(0)).toBe('No transport got away.');
        expect(awayLine(1)).toBe('One transport got away while you held it.');
        expect(awayLine(5)).toBe('5 transports got away while you held it.');
        // The briefing says what to do about the rubble, in a sentence.
        for (const touch of [false, true]) expect(howToPlay(touch)[1]).toMatch(/Shoot down any rubble they throw\.$/);
        // House style: no em-dash and no semicolon in anything a visitor reads.
        for (const words of [awayText(3, 9), awayText(9, 9), awayLine(0), awayLine(1), awayLine(5), ...howToPlay(false), ...howToPlay(true)]) {
            expect(words).not.toMatch(/[—;]/);
        }
    });
});

describe('THE CITY KEEPS DYING', () => {
    const K = CONFIG.city.collapse;
    const towers = doomed(CONFIG);

    test('the towers that fall are ones the seat can watch: tall, still standing, near the runway\'s line, and not on fire', () => {
        expect(towers).toHaveLength(K.count);
        expect(doomed(CONFIG)).toEqual(towers);
        const all = ruined(CONFIG);
        for (const tower of towers) {
            expect(all[tower.index]).toMatchObject({ x: tower.x, z: tower.z, stands: tower.stands });
            expect(tower.stands).toBeGreaterThanOrEqual(K.least);
            expect(tower.state).not.toBe('fallen');
            expect(tower.burning).toBe(false);
            expect(tower.range).toBeLessThanOrEqual(K.within);
            expect(Math.abs(tower.bearing)).toBeLessThanOrEqual(K.bearing);
            // Tall enough in the frame to be seen going: over two degrees.
            expect(Math.atan2(tower.stands, tower.range) / DEG).toBeGreaterThan(2);
        }
        // No tower twice, and on both sides of the runway.
        expect(new Set(towers.map((tower) => tower.index)).size).toBe(K.count);
        expect(towers.some((tower) => tower.bearing < 0)).toBe(true);
        expect(towers.some((tower) => tower.bearing > 0)).toBe(true);
        // Enough for the longest run: one a titan, and the apex's extra.
        // (Chaos's twenty-seven are more than the city has to give.)
        const longest = Math.max(...['easy', 'medium', 'hard'].map((level) => CONFIG.waves[level].length));
        expect(longest).toBe(CONFIG.waves.hard.length);
        expect(K.count).toBeGreaterThanOrEqual(longest - 1 + K.apex);
    });

    test('it holds while it breaks, then comes down faster and faster, to a stump, and never goes back up', () => {
        for (let u = 0; u <= K.hold; u += 0.01) expect(standsAt(u, K)).toBe(1);
        expect(K.power).toBeGreaterThanOrEqual(1.5);
        expect(standsAt(0, K)).toBe(1);
        expect(standsAt(1, K)).toBeCloseTo(K.stump, 12);
        expect(standsAt(2, K)).toBeCloseTo(K.stump, 12);
        expect(1 - standsAt(0.5, K)).toBeLessThan((1 - K.stump) * 0.2);
        let last = 1;
        for (let u = 0; u <= 1; u += 0.01) {
            expect(standsAt(u, K)).toBeLessThanOrEqual(last + 1e-12);
            last = standsAt(u, K);
        }
        // A thing that size takes seconds to fall.
        expect(K.seconds).toBeGreaterThan(4);
    });

    describe('HOW A TOWER FALLS (TASKS T9a, Steve: make the opening\'s first fall "look fantastic")', () => {
        const F = K.fall;
        const [hero] = openingTowers(CONFIG);
        const heroBoxes = towerBoxes(hero);
        const cornersOf = (list) => list.flatMap((box) => (box.h > 0 ? boxCorners(box) : []));

        test('AT FIRST, EXACTLY AS IT STOOD; a tower with setbacks breaks at its first, and one with none at its foot', () => {
            expect(fallingBoxes(hero, heroBoxes, 0, K).every((box, i) => box === heroBoxes[i])).toBe(true);
            expect(hero.tiers.length).toBeGreaterThan(0);
            expect(breakOf(hero, F)).toBe(hero.tiers[0].from);
            const plain = doomed(CONFIG).find((tower) => !(tower.tiers || []).some((tier) => tier.from > 0 && tier.from < tower.stands));
            expect(breakOf(plain, F)).toBe(0);
        });

        test('THE BLOCK ABOVE THE BREAK TIPS AS ONE, about the break, across the seat\'s line of sight; the floors below do not move', () => {
            const u = K.hold * 0.9;
            const tip = tipAt(u, F);
            expect(tip).toBeGreaterThan(0);
            expect(standsAt(u, K)).toBe(1);
            const now = fallingBoxes(hero, heroBoxes, u, K);
            const hinge = hero.base + breakOf(hero, F);
            const upper = (box) => box.y >= hinge - 1e-6 && box.part !== 'podium' && box.part !== 'rubble';
            heroBoxes.forEach((box, i) => {
                if (upper(box)) {
                    expect(now[i].lean).toBeCloseTo(tip, 12);
                } else {
                    expect(now[i]).toBe(box);
                }
            });
            // As one: every distance between the block's corners kept.
            const was = cornersOf(heroBoxes.filter(upper));
            const is = cornersOf(now.filter((box, i) => upper(heroBoxes[i])));
            for (let a = 0; a < was.length; a += 5) {
                for (let b = a + 3; b < was.length; b += 7) {
                    expect(Math.hypot(...is[a].map((v, k) => v - is[b][k]))).toBeCloseTo(Math.hypot(...was[a].map((v, k) => v - was[b][k])), 6);
                }
            }
            // Its middle swings across the line from the seat, not along it.
            const middle = (list) => [0, 1, 2].map((k) => list.reduce((sum, p) => sum + p[k], 0) / list.length);
            const swing = middle(is).map((v, k) => v - middle(was)[k]);
            const toSeat = [-hero.x, -hero.z];
            const along = Math.abs(swing[0] * toSeat[0] + swing[2] * toSeat[1]) / Math.hypot(...toSeat);
            expect(along).toBeLessThan(Math.hypot(swing[0], swing[2]) * 0.05);
            const toward = fallToward(hero, F);
            expect(swing[0] * Math.sin(toward) + swing[2] * Math.cos(toward)).toBeGreaterThan(0);
            // By `leanBy` of the fall, all of it.
            expect(tipAt(F.leanBy, F)).toBeCloseTo(F.lean, 12);
            expect(tipAt(1, F)).toBeCloseTo(F.lean, 12);
        });

        test('CRUSHED FROM THE TOP DOWN: nothing drawn above the front, what is below it whole, and THE WINDOWS NEVER SQUEEZED', () => {
            const full = heightOf(heroBoxes, hero.base);
            expect(full).toBeGreaterThan(hero.stands);
            for (const u of [0.4, 0.6, 0.8, 0.95, 1]) {
                const front = hero.base + full * standsAt(u, K);
                const now = fallingBoxes(hero, heroBoxes, u, K);
                now.forEach((box, i) => {
                    const was = heroBoxes[i];
                    if (was.y >= front) {
                        // Gone, and folded down to the front.
                        expect([box.w, box.h, box.d]).toEqual([0, 0, 0]);
                        expect(box.y).toBeLessThanOrEqual(front + 1e-9);
                        return;
                    }
                    expect(box.h).toBeCloseTo(Math.min(was.h, front - was.y), 9);
                    // A wall's painted height runs exactly as far as the wall
                    // does: floors keep their height as the front comes down.
                    if (box.lean) return;
                    const painted = new Float32Array(WALL_FLOATS);
                    boxWalls(box, CONFIG.city.windows.least, painted, 0);
                    const ups = Array.from(painted).filter((v, k) => k % 2 === 1 && v >= 0);
                    if (!ups.length) return;
                    expect(Math.max(...ups) - Math.min(...ups)).toBeCloseTo(box.h, 3);
                    expect(Math.min(...ups)).toBeCloseTo(was.rise || 0, 3);
                });
            }
            // At the end, a stump: the front where the collapse leaves it.
            const end = fallingBoxes(hero, heroBoxes, 1, K).filter((box) => box.h > 0 && box.part !== 'podium' && box.part !== 'rubble');
            expect(Math.max(...end.map((box) => box.y + box.h))).toBeCloseTo(hero.base + full * K.stump, 6);
        });

        test('WHAT LIES ON THE GROUND STAYS PUT: a podium and a heap of rubble neither tip nor go until the front reaches them', () => {
            const withBase = doomed(CONFIG).concat(openingTowers(CONFIG)).filter((tower) => towerBoxes(tower).some((box) => box.part === 'podium' || box.part === 'rubble'));
            expect(withBase.length).toBeGreaterThan(0);
            for (const tower of withBase) {
                const boxes = towerBoxes(tower);
                for (const u of [0.1, 0.3, 0.6]) {
                    fallingBoxes(tower, boxes, u, K).forEach((box, i) => {
                        if (boxes[i].part === 'podium' || boxes[i].part === 'rubble') expect(box).toBe(boxes[i]);
                    });
                }
            }
        });

        test('A TOWER WITH NO SETBACK TIPS AS A WHOLE about its foot, and ONE ALREADY LEANING LEANS FURTHER ITS OWN WAY', () => {
            const u = 0.5;
            const plain = doomed(CONFIG).find((tower) => !tower.lean && breakOf(tower, F) === 0);
            const now = fallingBoxes(plain, towerBoxes(plain), u, K);
            for (const box of now.filter((b) => b.h > 0 && b.part !== 'podium' && b.part !== 'rubble')) {
                expect(box.lean).toBeCloseTo(tipAt(u, F) * F.whole, 12);
            }
            const leaning = doomed(CONFIG).find((tower) => tower.lean > 0);
            const boxes = towerBoxes(leaning);
            const more = fallingBoxes(leaning, boxes, u, K);
            more.forEach((box, i) => {
                if (!(box.h > 0) || !boxes[i].lean) return;
                expect(box.lean).toBeCloseTo(boxes[i].lean + tipAt(u, F) * F.whole, 12);
                expect(box.toward).toBe(boxes[i].toward);
            });
            expect(fallToward(leaning, F)).toBe(leaning.toward);
        });

        test('ITS PLAN, for its dust: where it breaks, its front over its seconds, and its width at a height', () => {
            const plan = fallPlan(hero, K, K.opening.seconds);
            expect(plan.breakAt).toBe(hero.base + hero.tiers[0].from);
            // From its roof's top, down to the stump.
            const full = heightOf(heroBoxes, hero.base);
            expect(plan.topAt(0)).toBeCloseTo(hero.base + full, 9);
            expect(plan.topAt(plan.seconds)).toBeCloseTo(hero.base + full * K.stump, 9);
            const [body, section] = heroBoxes;
            expect(plan.widthAt(hero.base + 10)).toBe(Math.max(body.w, body.d));
            expect(plan.widthAt(hero.base + hero.tiers[0].from + 10)).toBe(Math.max(section.w, section.d));
            expect(plan.wide).toBe(Math.max(hero.w, hero.d));
            const plain = doomed(CONFIG).find((tower) => breakOf(tower, F) === 0);
            expect(fallPlan(plain, K, K.seconds).breakAt).toBeCloseTo(plain.base + plain.stands * F.burstAt, 9);
            // Its upright line, as the top tips: where it stood at first,
            // below the break always, and above it carried round with the
            // block, as far as the block's own corners are.
            const hinge = hero.base + breakOf(hero, F);
            expect(plan.axisAt(0, hinge + 50)).toEqual([hero.x, hinge + 50, hero.z]);
            const t = plan.seconds * F.leanBy;
            expect(plan.axisAt(t, hinge - 20)).toEqual([hero.x, hinge - 20, hero.z]);
            const [x, y, z] = plan.axisAt(t, hinge + 50);
            expect(y).toBeCloseTo(hinge + 50 * Math.cos(F.lean), 6);
            expect(Math.hypot(x - hero.x, z - hero.z)).toBeCloseTo(50 * Math.sin(F.lean), 6);
            const toward = fallToward(hero, F);
            expect((x - hero.x) * Math.sin(toward) + (z - hero.z) * Math.cos(toward)).toBeGreaterThan(0);
        });

        test('THE MAST GOES FIRST: the front begins at its tip, and the first of the tower it takes is the mast', () => {
            const mast = heroBoxes.find((box) => box.part === 'detail' && box.tint === CONFIG.city.detail.crown.mast.tint);
            expect(mast).toBeDefined();
            expect(heightOf(heroBoxes, hero.base)).toBeCloseTo(mast.y + mast.h - hero.base, 9);
            // Just as the front starts to move, only the mast is cut.
            const u = K.hold + 0.05;
            const front = hero.base + heightOf(heroBoxes, hero.base) * standsAt(u, K);
            expect(front).toBeGreaterThan(mast.y);
            fallingBoxes(hero, heroBoxes, u, K).forEach((box, i) => {
                if (heroBoxes[i] === mast) expect(box.h).toBeLessThan(mast.h);
                else expect(box.h).toBe(heroBoxes[i].h);
            });
        });
    });

    test('the one that falls is the one nearest behind the titan that is rising', () => {
        const left = nextToFall(towers, -30 * DEG);
        const right = nextToFall(towers, 30 * DEG);
        expect(left.bearing).toBeLessThan(0);
        expect(right.bearing).toBeGreaterThan(0);
        for (const tower of towers) expect(Math.abs(tower.bearing + 30 * DEG)).toBeGreaterThanOrEqual(Math.abs(left.bearing + 30 * DEG) - 1e-12);
        expect(nextToFall([], 0)).toBeNull();
    });

    describe('as it is drawn, on real three.js', () => {
        let THREE;
        beforeAll(async () => {
            THREE = await loadRealThree();
            globalThis.THREE = THREE;
        });
        afterAll(() => { delete globalThis.THREE; });

        test('A TOWER COMES DOWN IN THE CITY\'S OWN MESH, AS ITS OWN BOXES RE-CUT: only its own corners and walls move, it ends a stump, each falls once, and a new run stands it up exactly', () => {
            const view = createCityView(new THREE.Scene(), CONFIG);
            const corners = view.city.geometry.getAttribute('position');
            const walls = view.city.geometry.getAttribute('aWall');
            const before = corners.array.slice();
            const wallsBefore = walls.array.slice();
            const span = view.city.userData.spans;
            expect(span).toHaveLength(view.city.userData.towers);
            view.update(10);
            const fell = view.topple(-30 * DEG);
            expect(fell).toBe(nextToFall(view.fated, -30 * DEG));
            expect(view.state()).toMatchObject({ falling: 1, fallen: 0 });
            const { from, to } = span[fell.index];
            const boxes = towerBoxes(fell);
            // What is drawn, at each moment, is exactly fallingBoxes: corners
            // and the heights its windows are painted by.
            const drawnAs = (u) => {
                const want = new Float32Array(to - from);
                const wantWalls = new Float32Array((to - from) / BOX_FLOATS * WALL_FLOATS);
                fallingBoxes(fell, boxes, u, K).forEach((box, k) => {
                    boxTriangles(box, want, k * BOX_FLOATS);
                    boxWalls(box, box.part === 'rubble' ? Infinity : CONFIG.city.windows.least, wantWalls, k * WALL_FLOATS);
                });
                const w0 = from / BOX_FLOATS * WALL_FLOATS;
                expect(Array.from(corners.array.slice(from, to))).toEqual(Array.from(want));
                expect(Array.from(walls.array.slice(w0, w0 + wantWalls.length))).toEqual(Array.from(wantWalls));
            };
            for (const u of [0.1, 0.5, 0.8]) {
                view.update(10 + K.seconds * u);
                drawnAs(u);
            }
            view.update(10 + K.seconds + 0.1);
            drawnAs(1);
            expect(view.state()).toMatchObject({ falling: 0, fallen: 1 });
            // A stump, as tall as the collapse leaves (tipped a little, so a
            // corner may stand a little over the front), and nothing above.
            let top = -Infinity;
            for (let i = from + 1; i < to; i += 3) top = Math.max(top, corners.array[i]);
            const front = fell.base + heightOf(boxes, fell.base) * K.stump;
            const ground = Math.max(fell.base, ...boxes.filter((b) => b.part === 'podium' || b.part === 'rubble').map((b) => b.y + b.h));
            expect(top).toBeLessThan(Math.max(front, ground) + Math.max(fell.w, fell.d) * Math.sin(K.fall.lean));
            expect(top).toBeGreaterThan(Math.min(front, ground) - Math.max(fell.w, fell.d) * Math.sin(K.fall.lean));
            // Nothing else in the city moved, its corners or its walls.
            for (let i = 0; i < before.length; i++) if (i < from || i >= to) expect(corners.array[i]).toBe(before[i]);
            const w0 = from / BOX_FLOATS * WALL_FLOATS;
            const w1 = to / BOX_FLOATS * WALL_FLOATS;
            for (let i = 0; i < wallsBefore.length; i++) if (i < w0 || i >= w1) expect(walls.array[i]).toBe(wallsBefore[i]);
            // The next one down is another tower, and when they are all
            // down there are no more.
            const seen = new Set([fell.index]);
            for (let i = 1; i < K.count; i++) {
                const next = view.topple(0);
                expect(seen.has(next.index)).toBe(false);
                seen.add(next.index);
            }
            expect(view.topple(0)).toBeNull();
            // A new run stands the whole city up again, exactly, windows too.
            view.update(100);
            view.reset();
            expect(Array.from(corners.array)).toEqual(Array.from(before));
            expect(Array.from(walls.array)).toEqual(Array.from(wallsBefore));
            expect(view.state()).toMatchObject({ falling: 0, fallen: 0 });
            expect(view.topple(0)).not.toBeNull();
        });

        test('one asked to fall later waits until then', () => {
            const view = createCityView(new THREE.Scene(), CONFIG);
            view.update(5);
            const fell = view.topple(0, 2);
            const corners = view.city.geometry.getAttribute('position');
            const span = view.city.userData.spans[fell.index];
            const top = () => { let high = -Infinity; for (let i = span.from + 1; i < span.to; i += 3) high = Math.max(high, corners.array[i]); return high; };
            const tall = top();
            view.update(6.9);
            expect(top()).toBe(tall);
            view.update(7 + K.seconds);
            expect(top()).toBeLessThan(tall);
        });
    });
});

describe('THE GUN IS ALIVE WHEN IT FIRES, and nothing near the eye is large or in the way', () => {
    const G = CONFIG.gunView;
    const m = CONFIG.gun.muzzle;

    test('a round kicks it back at once and it is home again in under a tenth of a second, a few centimeters at most', () => {
        expect(recoilAt(-1, G.recoil)).toBe(0);
        expect(recoilAt(0, G.recoil)).toBe(G.recoil.kick);
        expect(recoilAt(G.recoil.settle / 2, G.recoil)).toBeCloseTo(G.recoil.kick / 4, 12);
        expect(recoilAt(G.recoil.settle, G.recoil)).toBe(0);
        expect(G.recoil.kick).toBeLessThan(0.05);
        // Home before the next round at the gun's own cadence.
        expect(G.recoil.settle).toBeLessThan(1 / CONFIG.gun.roundsPerSecond);
    });

    test('a casing is thrown out to the right and up, comes down, is gone in under a second, and no two go the same way', () => {
        const C = G.casing;
        expect(casingAt(0, -0.1, C)).toBeNull();
        expect(casingAt(0, C.life, C)).toBeNull();
        expect(casingAt(0, 0, C).at).toEqual([0, 0, 0]);
        const ways = new Set();
        for (let index = 0; index < 40; index++) {
            const early = casingAt(index, 0.1, C).at;
            const late = casingAt(index, C.life - 0.01, C).at;
            expect(early[0]).toBeGreaterThan(0);
            expect(early[1]).toBeGreaterThan(0);
            expect(late[0]).toBeGreaterThan(early[0]);
            // It has fallen below where it left the gun by the end.
            expect(late[1]).toBeLessThan(0);
            ways.add(early.map((v) => v.toFixed(4)).join(','));
        }
        expect(ways.size).toBe(40);
        expect(C.life).toBeLessThan(1);
        // The pool holds every casing in the air at the gun's cadence.
        expect(C.pool).toBeGreaterThan(C.life * CONFIG.gun.roundsPerSecond);
    });

    test('NEVER IN FRONT OF THE RETICLE: every casing, for the whole of its flight, is below the middle of the frame and to the right of it', () => {
        const C = G.casing;
        const from = [m.x + C.at[0], m.y + C.at[1], m.z + C.at[2]];
        for (const aspect of [16 / 9, 9 / 19.5]) {
            const t = Math.tan(fovFor(aspect, CONFIG.lens) * DEG / 2);
            for (let index = 0; index < 30; index++) {
                for (let age = 0; age < C.life; age += 0.02) {
                    const now = casingAt(index, age, C).at;
                    const p = [from[0] + now[0], from[1] + now[1], from[2] + now[2]];
                    // In the camera's own frame: -z is ahead.
                    expect(p[2]).toBeLessThan(0);
                    const y = p[1] / (-p[2] * t);
                    const x = p[0] / (-p[2] * t * aspect);
                    expect(y).toBeLessThan(-0.2);
                    expect(x).toBeGreaterThan(0);
                }
            }
        }
        // And it is small: under a tenth of a meter long.
        expect(Math.max(...C.size)).toBeLessThan(0.1);
    });

    describe('as it is drawn, on real three.js', () => {
        let THREE;
        beforeAll(async () => {
            THREE = await loadRealThree();
            globalThis.THREE = THREE;
        });
        afterAll(() => { delete globalThis.THREE; });
        const shownIn = (mesh) => {
            const matrix = new THREE.Matrix4();
            let n = 0;
            for (let i = 0; i < mesh.count; i++) {
                mesh.getMatrixAt(i, matrix);
                if (Math.abs(matrix.elements[0]) + Math.abs(matrix.elements[1]) + Math.abs(matrix.elements[2]) > 1e-9) n += 1;
            }
            return n;
        };

        test('a shot kicks the gun and throws a casing, both are gone a moment later, and the muzzle is where it was', () => {
            const built = buildScene(CONFIG, { aspect: 16 / 9 });
            const gun = createGunView(built.camera, CONFIG);
            const rest = gun.body.position.z;
            expect(gun.casings.parent).toBe(gun.group);
            expect(gun.casings.material.fog).toBe(true);
            gun.update(1);
            expect(shownIn(gun.casings)).toBe(0);
            gun.shot(2);
            gun.update(2);
            expect(gun.body.position.z).toBeCloseTo(rest + G.recoil.kick, 9);
            gun.update(2.05);
            expect(shownIn(gun.casings)).toBe(1);
            expect(gun.body.position.z).toBeLessThan(rest + G.recoil.kick);
            gun.update(2 + G.recoil.settle + 0.01);
            expect(gun.body.position.z).toBe(rest);
            gun.update(2 + G.casing.life + 0.01);
            expect(shownIn(gun.casings)).toBe(0);
            // A burst: one casing a round, none lost to the pool.
            for (let i = 0; i < 6; i++) gun.shot(3 + i * 0.1);
            gun.update(3.55);
            expect(shownIn(gun.casings)).toBe(6);
            expect(gun.shots()).toBe(7);
        });

        test('NONE OF IT UNDER CALMER EFFECTS, and a new run puts the gun to rest', () => {
            const built = buildScene(CONFIG, { aspect: 16 / 9 });
            const gun = createGunView(built.camera, CONFIG);
            const rest = gun.body.position.z;
            gun.shot(1);
            gun.update(1.02, true);
            expect(gun.body.position.z).toBe(rest);
            expect(shownIn(gun.casings)).toBe(0);
            gun.shot(2);
            gun.update(2.02, false);
            expect(shownIn(gun.casings)).toBeGreaterThan(0);
            gun.reset();
            expect(gun.body.position.z).toBe(rest);
            expect(shownIn(gun.casings)).toBe(0);
        });
    });
});

describe('ASH, and a titan\'s armor coming off', () => {
    test('ash falls where the embers rise, is carried further by the wind, and is not an ember\'s color', () => {
        expect(A.ash.drift[1]).toBeLessThan(0);
        expect(A.embers.drift[1]).toBeGreaterThan(0);
        expect(A.ash.drift[0]).toBeGreaterThan(A.embers.drift[0]);
        expect(A.ash.color).not.toBe(A.embers.color);
        const spots = emberSpots(A.ash);
        expect(spots).toHaveLength(A.ash.count);
        // In its box of air round the eye at every moment.
        const eye = CONFIG.seat.eyeHeight;
        for (const seconds of [0, 7.3, 61, 500]) {
            const at = emberPositions(spots, seconds, seconds * 1.6, A.ash, eye);
            for (let i = 0; i < spots.length; i++) {
                expect(at[i * 3]).toBeGreaterThanOrEqual(A.ash.box.x[0]);
                expect(at[i * 3]).toBeLessThanOrEqual(A.ash.box.x[1]);
                expect(at[i * 3 + 1]).toBeGreaterThanOrEqual(A.ash.box.y[0] + eye - 1e-6);
                expect(at[i * 3 + 1]).toBeLessThanOrEqual(A.ash.box.y[1] + eye + 1e-6);
            }
        }
        // A phone has fewer.
        expect(A.ash.mobile).toBeLessThan(A.ash.count);
    });

    describe('as it is drawn, on real three.js', () => {
        let THREE;
        beforeAll(async () => {
            THREE = await loadRealThree();
            globalThis.THREE = THREE;
        });
        afterAll(() => { delete globalThis.THREE; });

        test('the ash is solid and lit, not added light: it takes the fog, and it is drawn only while there is a background', () => {
            const built = buildScene(CONFIG, { aspect: 16 / 9 });
            const view = createAmbientView(built.scene, CONFIG);
            expect(view.ash.material.blending).toBe(THREE.NormalBlending);
            expect(view.ash.material.fog).toBe(true);
            expect(view.ash.material.userData.selfFog).toBeUndefined();
            expect(view.embers.material.blending).toBe(THREE.AdditiveBlending);
            view.sync({ time: 1, delta: 1 / HZ, titans: [], strength: 1 });
            expect(view.ash.visible).toBe(true);
            const first = Array.from(view.ash.geometry.attributes.position.array.slice(0, 9));
            view.sync({ time: 3, delta: 1 / HZ, titans: [], strength: 1, wind: 1 });
            expect(Array.from(view.ash.geometry.attributes.position.array.slice(0, 9))).not.toEqual(first);
            view.sync({ time: 4, delta: 1 / HZ, titans: [], strength: 0 });
            expect(view.ash.visible).toBe(false);
        });

        test('A PLATE THAT BREAKS AWAY IS SHED ONCE, WHERE IT WAS: on the frame the health passes it, outward from the body, and not when the view is first shown hurt', () => {
            const build = buildOf('walker', CONFIG.titans);
            const view = createTitanView(build, CONFIG);
            const place = { x: 40, y: build.hipHeight, z: -300, heading: Math.PI };
            view.apply({}, place, { share: 1 });
            expect(view.shed).toEqual([]);
            view.apply({}, place, { share: 0.9 });
            expect(view.shed).toEqual([]);
            // Past two thirds: the first plates go.
            view.apply({}, place, { share: 0.6 });
            const first = view.shed;
            expect(first.length).toBe(CONFIG.titans.look.plates.filter((plate) => plate.until === 2 / 3).length);
            for (const piece of first) {
                // On the titan, above the ground, and as wide as a plate.
                expect(Math.hypot(piece.point[0] - place.x, piece.point[2] - place.z)).toBeLessThan(build.height * 0.3);
                expect(piece.point[1]).toBeGreaterThan(build.height * 0.2);
                expect(piece.size).toBeGreaterThan(5);
                expect(Math.hypot(...piece.out)).toBeCloseTo(1, 9);
                expect(piece.out[1]).toBe(0);
            }
            // The same share again sheds nothing, and the rest go at a third.
            view.apply({}, place, { share: 0.6 });
            expect(view.shed).toEqual([]);
            view.apply({}, place, { share: 0.2 });
            expect(view.shed.length).toBe(CONFIG.titans.look.plates.length - first.length);
            // A view handed a titan that is already hurt sheds nothing for it.
            view.rebuild(build);
            view.apply({}, place, { share: 0.2 });
            expect(view.shed).toEqual([]);
        });
    });
});

describe('the house rules', () => {
    test('what the line shows is told the health and tells nothing back: ambient.js and soldiers.js import no rule', async () => {
        const ambient = await readFile(new URL('../www/titan/js/ambient.js', import.meta.url), 'utf8');
        const imports = [...ambient.matchAll(/from '([^']+)'/g)].map((match) => match[1]);
        expect(imports.sort()).toEqual(['./skyline.min.js', './world.min.js']);
        const soldiers = await readFile(new URL('../www/titan/js/soldiers.js', import.meta.url), 'utf8');
        expect([...soldiers.matchAll(/^import /gm)]).toHaveLength(0);
    });

    test('main.js keeps what is lost: the lowest the health has been, never the health as it is after a repair', async () => {
        const source = await readFile(new URL('../www/titan/js/main.js', import.meta.url), 'utf8');
        expect(source).toContain('lowest = Math.min(lowest, run.health);');
        expect(source).toContain('lossesOf(lowest, run.maxHealth, CONFIG.ambient.losses)');
        expect(source).not.toMatch(/lossesOf\(run\.health/);
    });
});
