// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The weapon icons (www/titan/js/pickups.js, and their wiring in sim.js).
 *
 * The brief asks for one thing above all (item 3): the icons appear at the
 * same time and in the same place every run. So the first test plays runs
 * that could not be more different and compares the icons event for event.
 *
 * Then where they are allowed to be. An icon must be somewhere the gun can
 * point, in front of everything, and never behind a titan from the seat
 * (PRD 11.2.5). That last one is checked the honest way: a ray from the eye
 * to every icon of every schedule, against every kind of titan standing in
 * every lane, in every pose it holds there.
 */
import { anglesTo, aimAtBox, marksman } from './helpers/titan-bot.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const { rangeOf, aimRay } = await import('../www/titan/js/field.js');
const { framesOf } = await import('../www/titan/js/rig.js');
const { shapesOf, firstHit } = await import('../www/titan/js/zones.js');
const { createPickups, stepPickups, iconPoint, rayBall, iconHit, takeIcon } = await import('../www/titan/js/pickups.js');
const { createTitan, stepTitan, hurtTitan, poseOf, reelBy } = await import('../www/titan/js/titans.js');
const { createSim } = await import('../www/titan/js/sim.js');
const { WEAPONS, giveWeapon } = await import('../www/titan/js/gun.js');
const { fovFor, acrossFor } = await import('../www/titan/js/stage.js');
const { projectToFrame, aimOfFrame } = await import('../www/titan/js/hud.js');

const DIFFICULTIES = ['easy', 'medium', 'hard', 'chaos'];
const KINDS = Object.keys(CONFIG.titans.kinds);
const P = CONFIG.pickups;
const HZ = CONFIG.sim.hz;
const DEG = Math.PI / 180;
const EYE = [0, CONFIG.seat.eyeHeight, 0];
const toward = (to) => {
    const d = [to[0] - EYE[0], to[1] - EYE[1], to[2] - EYE[2]];
    const n = Math.hypot(...d);
    return d.map((v) => v / n);
};
const stepFor = (sim, steps, input = {}) => {
    const all = [];
    for (let i = 0; i < steps; i++) {
        sim.step(typeof input === 'function' ? input(sim) : input);
        all.push(...sim.drain());
    }
    return all;
};

describe('THE SAME TIME AND THE SAME PLACE, EVERY RUN (brief, item 3)', () => {
    const shown = (events) => events.filter((e) => e.type === 'icon-shown').map((e) => ({ ...e, step: undefined }));

    test('two runs that could not be more different show the same icons, to the step and the millimeter', () => {
        // Chaos has none: its rockets never run out (Steve's QA, 2026-11-25,
        // when every icon became rockets).
        expect(P.chaos).toEqual([]);
        for (const difficulty of DIFFICULTIES.filter((d) => d !== 'chaos')) {
            const last = P[difficulty][P[difficulty].length - 1].at;
            const steps = Math.round((last + 1) * HZ);
            // One visitor does nothing at all (and so may lose before the
            // end: the schedule is checked for as long as both runs last).
            const idle = createSim(CONFIG, difficulty);
            const idleShown = [];
            for (let i = 0; i < steps && idle.state.phase === 'running'; i++) {
                idle.step({});
                for (const e of idle.drain()) if (e.type === 'icon-shown') idleShown.push({ ...e, at: idle.state.step });
            }
            // The other sweeps the gun about with the trigger down and calls
            // for everything, at a different frame rate's worth of inputs.
            const busy = createSim(CONFIG, difficulty);
            const busyShown = [];
            for (let i = 0; i < steps && busy.state.phase === 'running'; i++) {
                const target = busy.state.titans.find((t) => !t.fall);
                const aim = target ? aimAtBox(busy, target, 'chest', CONFIG) : { yaw: Math.sin(i / 40), pitch: 0.2 };
                busy.step({ ...aim, fire: true, callAmmo: i % 90 === 0, callRepair: i % 131 === 0, callAir: i % 577 === 0 });
                for (const e of busy.drain()) if (e.type === 'icon-shown') busyShown.push({ ...e, at: busy.state.step });
            }
            expect(busyShown.length).toBeGreaterThan(0);
            const both = Math.min(idleShown.length, busyShown.length);
            expect(both).toBeGreaterThan(0);
            expect(busyShown.slice(0, both)).toEqual(idleShown.slice(0, both));
            // And they are the config's table, line for line.
            busyShown.forEach((event, i) => {
                const entry = P[difficulty][i];
                expect(event.at).toBe(Math.round(entry.at * HZ));
                expect(event.weapon).toBe(entry.weapon);
                expect(event.point).toEqual(iconPoint(entry, P));
                expect(event.id).toBe(i + 1);
            });
            void shown;
        }
    });

    test('the schedule is in time order, far enough apart that no two icons are ever up at once', () => {
        for (const difficulty of DIFFICULTIES.filter((d) => P[d].length)) {
            const list = P[difficulty];
            for (let i = 1; i < list.length; i++) {
                expect(list[i].at - list[i - 1].at).toBeGreaterThan(P.live + 20);
            }
            for (const entry of list) {
                expect(WEAPONS).toContain(entry.weapon);
                expect(entry.weapon).not.toBe('mg');
                expect(Object.keys(CONFIG.weapons)).toContain(entry.weapon);
            }
            // The first is not until the visitor has had the first titan to
            // learn the gun on.
            expect(list[0].at).toBeGreaterThanOrEqual(45);
        }
        // A harder run is longer and is given more of them.
        expect(P.easy.length).toBeLessThan(P.medium.length);
        expect(P.medium.length).toBeLessThan(P.hard.length);
    });

    test('ROCKETS EVERY THIRTY-FIVE SECONDS on Medium and Hard (Steve\'s QA, 2026-11-25: "spawn the rocket option more often"), and Easy\'s two where they were', () => {
        for (const level of ['medium', 'hard']) {
            const list = P[level];
            for (let i = 1; i < list.length; i++) expect([level, i, list[i].at - list[i - 1].at]).toEqual([level, i, 35]);
            // Each takes the next of the four places between the lanes, so no
            // two in a row hang in the same place.
            for (let i = 1; i < list.length; i++) expect(list[i].bearing).not.toBe(list[i - 1].bearing);
            // Enough to fell more than half of the list's titans, if every
            // rocket of every load found one.
            const health = CONFIG.waves[level].reduce((sum, entry) => sum + CONFIG.titans.kinds[entry.kind].health, 0) * CONFIG.difficulty[level].titanHealth;
            const rockets = list.length * CONFIG.weapons.rockets.shots * CONFIG.weapons.rockets.damage;
            expect([level, rockets / health > 0.5]).toEqual([level, true]);
        }
        // Easy keeps its two moments and places; the lance there is rockets now.
        expect(P.easy.map((entry) => [entry.at, Math.round(entry.bearing / DEG), entry.height])).toEqual([[77, 13, 28], [132, -13, 32]]);
    });
});

describe('where an icon may hang', () => {
    const every = DIFFICULTIES.flatMap((d) => P[d].map((entry) => [d, entry]));

    test('where the gun can point, with room to spare on every side', () => {
        for (const [difficulty, entry] of every) {
            const point = iconPoint(entry, P);
            const aim = anglesTo(point, CONFIG);
            const half = Math.atan2(P.size / 2, P.range);
            expect([difficulty, entry.at, Math.abs(aim.yaw) + half < CONFIG.seat.yawLimit - 5 * DEG]).toEqual([difficulty, entry.at, true]);
            expect(aim.pitch - half).toBeGreaterThan(-CONFIG.seat.pitchDown + 5 * DEG);
            expect(aim.pitch + half).toBeLessThan(CONFIG.seat.pitchUp - 5 * DEG);
            expect(rangeOf({ x: point[0], z: point[2] })).toBeCloseTo(P.range, 9);
        }
    });

    test('on a phone held upright, an icon is in the frame while the gun is on the lane beside it', () => {
        // A visitor shooting at a titan sees the icon appear without having
        // to go looking: every icon is within half a phone's frame of the
        // nearest lane's standing bearing.
        const aspect = 9 / 19.5;
        const across = acrossFor(fovFor(aspect, CONFIG.lens), aspect) * DEG;
        for (const [difficulty, entry] of every) {
            const nearest = Math.min(...CONFIG.lanes.map((lane) => Math.abs(lane.to - entry.bearing)));
            expect([difficulty, entry.at, nearest < across / 2]).toEqual([difficulty, entry.at, true]);
        }
    });

    test('between the lanes, never hung in line with where a titan stands', () => {
        // A titan at the line is the thing most shot at. An icon hung dead
        // in front of its chest would take the rounds meant for it.
        for (const [difficulty, entry] of every) {
            const nearest = Math.min(...CONFIG.lanes.map((lane) => Math.abs(lane.to - entry.bearing)));
            expect([difficulty, entry.at, nearest >= 10 * DEG]).toEqual([difficulty, entry.at, true]);
        }
    });

    test('nearer than every standing spot, and big enough to hit', () => {
        const nearestStand = Math.min(...CONFIG.lanes.map((lane) => lane.stand));
        expect(P.range + P.size).toBeLessThan(nearestStand - 20);
        // An icon is wider, from the seat, than a walker's chest is when it
        // has just walked out of the fog: nobody needs to be a marksman to
        // take one.
        const icon = P.size / P.range;
        const chest = CONFIG.titans.frame.thick.chest[0] / CONFIG.stages.emerged;
        expect(icon).toBeGreaterThan(chest);
    });

    test('NEVER BEHIND A TITAN FROM THE SEAT: every icon, against every titan its list sends, in every pose it holds (PRD 11.2.5)', () => {
        const S = CONFIG.strike;
        const dt = 1 / HZ;
        let checked = 0;
        let poses = 0;
        for (const difficulty of DIFFICULTIES) {
            const icons = P[difficulty].map((entry) => [entry, iconPoint(entry, P)]);
            // Each kind in each lane this difficulty's list puts it in.
            const pairs = [...new Set(CONFIG.waves[difficulty].map((entry) => `${entry.kind} ${entry.lane}`))];
            for (const pair of pairs) {
                const [kind, lane] = pair.split(' ');
                const make = () => createTitan(1, { kind, lane: Number(lane) }, CONFIG, CONFIG.difficulty[difficulty], { risen: true });
                const shapes = shapesOf(make().build);
                const held = [];
                // Walking the last of the way in, a whole blow from wait to
                // recovery, and down on each knee.
                const walking = make();
                for (let w = walking.lane.length - 160; w < walking.lane.length; w += 3) held.push({ ...walking, walked: w });
                const striking = make();
                striking.walked = striking.lane.length - 1e-6;
                stepTitan(striking, dt, CONFIG, []);
                for (let i = 0; i < Math.round(S.every * HZ); i++) {
                    stepTitan(striking, dt, CONFIG, []);
                    if (i % 3 === 0) held.push({ ...striking });
                }
                for (const down of ['L', 'R']) {
                    const kneeling = make();
                    kneeling.walked = kneeling.lane.length - 1e-6;
                    stepTitan(kneeling, dt, CONFIG, []);
                    hurtTitan(kneeling, { amount: kneeling.need, zone: 'knee', side: down, cause: 'mg' }, CONFIG, []);
                    for (let i = 0; i < 2 * HZ; i++) {
                        stepTitan(kneeling, dt, CONFIG, []);
                        if (i % 6 === 0) held.push({ ...kneeling, stagger: { ...kneeling.stagger } });
                    }
                }
                // Rocked by a blast, at the top of the rock either way, all
                // through a blow (titans.js `reel`, Steve's QA of 2026-11-25):
                // the tip swings the fists sideways.
                for (const away of [-1, 1]) {
                    const rocking = make();
                    rocking.walked = rocking.lane.length - 1e-6;
                    stepTitan(rocking, dt, CONFIG, []);
                    for (let i = 0; i < Math.round(S.every * HZ); i++) {
                        stepTitan(rocking, dt, CONFIG, []);
                        if (i % 6 !== 0) continue;
                        const one = { ...rocking };
                        reelBy(one, CONFIG.reel.full, away, CONFIG);
                        one.reel.t = CONFIG.reel.up;
                        held.push(one);
                    }
                }
                for (const titan of held) {
                    const placed = poseOf(titan, CONFIG);
                    const frames = framesOf(titan.build, placed.pose, placed.place);
                    poses += 1;
                    for (const [entry, point] of icons) {
                        // The middle of the icon and its four edges.
                        const r = P.size / 2;
                        for (const [dx, dy] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) {
                            const hit = firstHit(EYE, toward([point[0] + dx, point[1] + dy, point[2]]), shapes, frames, CONFIG.zones);
                            if (hit && hit.t <= P.range + P.size) {
                                throw new Error(`${difficulty} icon at ${entry.at}s is behind a ${kind} in lane ${lane} (${titan.state} ${titan.t.toFixed(2)}), at ${hit.t.toFixed(1)} m`);
                            }
                            checked += 1;
                        }
                    }
                }
            }
        }
        expect(poses).toBeGreaterThan(2000);
        expect(checked).toBeGreaterThan(30000);
    });

    test('and a fist does come nearer than the plan allowed for, which is why they hang where they do', () => {
        // A walker in the middle lane, at the bottom of its swing: its fists
        // are nearer the gun than sixty meters, where the icons first hung.
        const titan = createTitan(1, { kind: 'walker', lane: 3 }, CONFIG, CONFIG.difficulty.medium, { risen: true });
        titan.walked = titan.lane.length - 1e-6;
        stepTitan(titan, 1 / HZ, CONFIG, []);
        let nearest = Infinity;
        for (let i = 0; i < Math.round(CONFIG.strike.every * HZ); i++) {
            stepTitan(titan, 1 / HZ, CONFIG, []);
            const placed = poseOf(titan, CONFIG);
            const frames = framesOf(titan.build, placed.pose, placed.place);
            nearest = Math.min(nearest, rangeOf({ x: frames.forearmL.o[0], z: frames.forearmL.o[2] }));
        }
        expect(nearest).toBeLessThan(60);
        expect(nearest).toBeGreaterThan(P.range);
    });
});

describe('an icon\'s ten seconds', () => {
    test('it is shown at its moment, hangs for as long as the config says, and leaves', () => {
        const state = createPickups(P.medium);
        const events = [];
        const first = P.medium[0];
        stepPickups(state, first.at - 0.01, P, events);
        expect(state.live).toHaveLength(0);
        stepPickups(state, first.at, P, events);
        expect(state.live).toHaveLength(1);
        expect(events).toEqual([{ type: 'icon-shown', id: 1, weapon: first.weapon, point: iconPoint(first, P), seconds: P.live }]);
        // Shown once, however many steps it hangs for.
        for (let t = first.at; t < first.at + P.live - 0.01; t += 0.05) stepPickups(state, t, P, events);
        expect(events).toHaveLength(1);
        expect(state.live[0]).toMatchObject({ id: 1, shown: first.at, until: first.at + P.live });
        stepPickups(state, first.at + P.live, P, events);
        expect(state.live).toHaveLength(0);
        expect(events[1]).toEqual({ type: 'icon-expired', id: 1, weapon: first.weapon });
        // Gone is gone: it cannot be taken now.
        expect(takeIcon(state, 1, 'round', events)).toBeNull();
        expect(events).toHaveLength(2);
    });

    test('a ray and a ball: through the middle, grazing the edge, starting inside, and pointing away', () => {
        const c = [0, 0, -60];
        expect(rayBall([0, 0, 0], [0, 0, -1], c, 2.5)).toBeCloseTo(57.5, 12);
        expect(rayBall([2.49, 0, 0], [0, 0, -1], c, 2.5)).not.toBeNull();
        expect(rayBall([2.51, 0, 0], [0, 0, -1], c, 2.5)).toBeNull();
        expect(rayBall([0, 0, -60], [1, 0, 0], c, 2.5)).toBe(0);
        expect(rayBall([0, 0, 0], [0, 0, 1], c, 2.5)).toBeNull();
    });

    test('a round takes it, and a finger is forgiven more than a round is', () => {
        const state = createPickups(P.medium);
        stepPickups(state, P.medium[0].at, P, []);
        const icon = state.live[0];
        const at = icon.point;
        const r = P.size / 2;
        expect(iconHit(EYE, toward(at), state, P).icon).toBe(icon);
        // One and a half radii off the middle: a miss for a round, a hit for a tap.
        const off = toward([at[0] + r * 1.5, at[1], at[2]]);
        expect(iconHit(EYE, off, state, P)).toBeNull();
        expect(iconHit(EYE, off, state, P, P.tap).icon).toBe(icon);
        expect(P.tap).toBeGreaterThan(1.5);
        // But not anywhere on the screen.
        expect(iconHit(EYE, toward([at[0] + r * (P.tap + 0.5), at[1], at[2]]), state, P, P.tap)).toBeNull();
        // Taken, it is out of the air, said once, and cannot be taken twice.
        const events = [];
        expect(takeIcon(state, icon.id, 'round', events)).toBe(icon);
        expect(events).toEqual([{ type: 'icon-taken', id: icon.id, weapon: icon.weapon, by: 'round' }]);
        expect(state.live).toHaveLength(0);
        expect(takeIcon(state, icon.id, 'round', events)).toBeNull();
        expect(iconHit(EYE, toward(at), state, P)).toBeNull();
    });
});

describe('taking one, through the rules', () => {
    /** A Medium run stepped, doing nothing, until its first icon is up. */
    function untilIcon() {
        const sim = createSim(CONFIG, 'medium');
        stepFor(sim, Math.round(P.medium[0].at * HZ), {});
        expect(sim.state.icons).toHaveLength(1);
        return sim;
    }

    test('a round at the icon takes it when it gets there, and the weapon is in hand with its own shots', () => {
        const sim = untilIcon();
        const icon = sim.state.icons[0];
        const aim = anglesTo(icon.point, CONFIG);
        const fired = stepFor(sim, 1, { ...aim, fire: true });
        expect(fired.find((e) => e.type === 'fired')).toMatchObject({ weapon: 'mg', meets: 'icon' });
        // Not yet: the round is in the air.
        expect(sim.state.icons).toHaveLength(1);
        const events = stepFor(sim, 8, aim);
        expect(events.find((e) => e.type === 'icon-taken')).toMatchObject({ id: icon.id, weapon: icon.weapon, by: 'round' });
        expect(events.find((e) => e.type === 'weapon')).toMatchObject({ weapon: icon.weapon, shots: CONFIG.weapons[icon.weapon].shots });
        expect(sim.state.icons).toHaveLength(0);
        expect(sim.state.gun.weapon).toBe(icon.weapon);
        expect(sim.state.stats.icons).toBe(1);
        // Taken is not expired.
        const later = stepFor(sim, P.live * HZ, {});
        expect(later.some((e) => e.type === 'icon-expired')).toBe(false);
    });

    test('THE PRESS THAT TOOK IT FIRES NOTHING MORE (Steve\'s QA, 2026-11-25): the trigger held on, the new weapon waits until it is let go', () => {
        const sim = untilIcon();
        const icon = sim.state.icons[0];
        expect(icon.weapon).not.toBe('mg');
        const aim = anglesTo(icon.point, CONFIG);
        // The machine gun held on the icon, as a visitor does, and held on
        // for three seconds after it is taken.
        const held = stepFor(sim, 3 * HZ, { ...aim, fire: true });
        expect(held.some((e) => e.type === 'icon-taken')).toBe(true);
        expect(held.filter((e) => e.type === 'fired').map((e) => e.weapon)).not.toContain(icon.weapon);
        expect(sim.state.gun).toMatchObject({ weapon: icon.weapon, shots: CONFIG.weapons[icon.weapon].shots });
        // Let go for one step, and the next press fires it at once.
        stepFor(sim, 1, aim);
        const pressed = stepFor(sim, 1, { ...aim, fire: true });
        expect(pressed.filter((e) => e.type === 'fired').map((e) => e.weapon)).toEqual([icon.weapon]);
    });

    test('and a quick second press is not enough: nothing for `ready` seconds after it is taken, then the first press that is still down fires', () => {
        const sim = untilIcon();
        const icon = sim.state.icons[0];
        const aim = anglesTo(icon.point, CONFIG);
        // One round, the trigger let go at once, as a tap on the button,
        // and nothing more until the round gets there.
        stepFor(sim, 1, { ...aim, fire: true });
        let waited = 0;
        while (!sim.drain().some((e) => e.type === 'icon-taken')) {
            sim.step(aim);
            waited += 1;
            expect(waited).toBeLessThan(HZ);
        }
        // Then pressed and held from the very next step: a visitor tapping
        // at the icon again. It fires on the step `ready` runs out.
        let first = null;
        for (let i = 1; i <= 2 * HZ && first === null; i++) {
            sim.step({ ...aim, fire: true });
            if (sim.drain().some((e) => e.type === 'fired' && e.weapon === icon.weapon)) first = i;
        }
        expect(first).toBe(Math.round(CONFIG.pickups.ready * HZ));
    });

    test('a tap takes it at once, wherever the gun is pointing', () => {
        const sim = untilIcon();
        const icon = sim.state.icons[0];
        const tap = anglesTo(icon.point, CONFIG);
        const events = stepFor(sim, 1, { yaw: 0.9, pitch: 0, taps: [tap] });
        expect(events.find((e) => e.type === 'icon-taken')).toMatchObject({ id: icon.id, by: 'tap' });
        expect(sim.state.gun.weapon).toBe(icon.weapon);
        // A tap on empty air does nothing.
        expect(stepFor(sim, 1, { taps: [{ yaw: -0.9, pitch: 0.5 }] }).some((e) => e.type === 'icon-taken')).toBe(false);
    });

    test('a finger is forgiven by the rules too: a tap a radius and a half off the middle still takes it', () => {
        const sim = untilIcon();
        const icon = sim.state.icons[0];
        const off = [icon.point[0] + P.size * 0.75, icon.point[1], icon.point[2]];
        // A round there would miss.
        const round = stepFor(sim, 1, { ...anglesTo(off, CONFIG), fire: true }).find((e) => e.type === 'fired');
        expect(round.meets).not.toBe('icon');
        const events = stepFor(sim, 1, { taps: [anglesTo(off, CONFIG)] });
        expect(events.find((e) => e.type === 'icon-taken')).toMatchObject({ id: icon.id, by: 'tap' });
    });

    test('A TAP INSIDE THE RING ON THE SCREEN TAKES IT, anywhere in it, on a wide screen and a tall one, wherever the gun points', () => {
        // The ring that is drawn is as wide as the ball a round must meet
        // (tests/titan-weaponview). So a finger put anywhere inside the
        // ring it sees must take the icon, and that is a question about
        // pixels: the icon to the frame, a point in its circle there, and
        // back to a direction, as the page does it.
        for (const aspect of [16 / 9, 9 / 19.5]) {
            for (const gun of [{ yaw: 0, pitch: 0.3 }, { yaw: -0.2, pitch: 0.55 }]) {
                const sim = untilIcon();
                const icon = sim.state.icons[0];
                const view = { eye: EYE, yaw: gun.yaw, pitch: gun.pitch, fov: fovFor(aspect, CONFIG.lens), aspect };
                const middle = projectToFrame(icon.point, view);
                const edge = projectToFrame([icon.point[0], icon.point[1] + P.size / 2, icon.point[2]], view);
                expect(middle.ahead).toBe(true);
                // The ring's radius on the screen, in the frame's own units (y runs -1 to 1).
                const radius = Math.abs(edge.y - middle.y);
                expect(radius).toBeGreaterThan(0.02);
                for (const [dx, dy] of [[0, 0], [0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9], [0.63, 0.63], [-0.63, -0.63]]) {
                    const fresh = untilIcon();
                    // The same distance across as up: x is in units of the frame's half width.
                    const tap = aimOfFrame(middle.x + dx * radius / aspect, middle.y + dy * radius, view);
                    const events = stepFor(fresh, 1, { ...gun, taps: [tap] });
                    expect([aspect, dx, dy, events.some((e) => e.type === 'icon-taken' && e.by === 'tap')]).toEqual([aspect, dx, dy, true]);
                }
                // And a tap two ring-widths away is not a tap on it.
                const far = aimOfFrame(middle.x + 4 * radius / aspect, middle.y, view);
                expect(stepFor(sim, 1, { ...gun, taps: [far] }).some((e) => e.type === 'icon-taken')).toBe(false);
            }
        }
    });

    test('a visitor holding rockets can still take the next icon: a rocket that reaches one takes it, and bursts on nothing', () => {
        const sim = untilIcon();
        const icon = sim.state.icons[0];
        giveWeapon(sim.state.gun, 'rockets', CONFIG, [], { now: true });
        const aim = anglesTo(icon.point, CONFIG);
        stepFor(sim, 1, { ...aim, fire: true });
        expect(sim.flying().rockets).toHaveLength(1);
        // Thirty-five meters at a hundred and forty a second: a quarter of a second.
        const events = stepFor(sim, 20, aim);
        expect(events.find((e) => e.type === 'icon-taken')).toMatchObject({ id: icon.id, by: 'round' });
        expect(events.some((e) => e.type === 'burst')).toBe(false);
        expect(sim.flying().rockets).toHaveLength(0);
        // Its load is added to what was left of the one in hand: the one
        // rocket that took it is spent (gun.js giveWeapon).
        const R = CONFIG.weapons[icon.weapon];
        expect(sim.state.gun).toMatchObject({ weapon: icon.weapon, shots: Math.min(R.most, 2 * R.shots - 1) });
        expect(events.find((e) => e.type === 'weapon')).toMatchObject({ weapon: 'rockets', added: R.shots });
    });

    test('left alone, it leaves, and the machine gun stays in hand', () => {
        const sim = untilIcon();
        const events = stepFor(sim, P.live * HZ + 1, {});
        expect(events.filter((e) => e.type === 'icon-expired')).toHaveLength(1);
        expect(sim.state.gun.weapon).toBe('mg');
        expect(sim.state.stats.icons).toBe(0);
    });

    test('an icon shields nothing: a round at a titan past it is still a round at the icon, which is nearer', () => {
        // The icons hang between the lanes, so in play a titan is never
        // straight behind one. Here one is put there to show which wins.
        const sim = createSim(CONFIG, 'medium');
        marksman(sim, CONFIG, (s) => s.state.titans.some((t) => t.range < 300), { fire: false, seconds: 200 });
        const titan = sim.state.titans[0];
        const chest = aimAtBox(sim, titan, 'chest', CONFIG);
        const dir = aimRay(chest.yaw, chest.pitch);
        sim.state.icons.push({ id: 77, weapon: 'lance', point: [EYE[0] + dir[0] * P.range, EYE[1] + dir[1] * P.range, EYE[2] + dir[2] * P.range], until: 1e9 });
        const sight = stepFor(sim, 1, { ...chest, fire: true }).find((e) => e.type === 'fired');
        expect(sight.meets).toBe('icon');
        expect(sim.sight().kind).toBe('icon');
    });
});
