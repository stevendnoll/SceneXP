// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * How a figure behaves (www/nightmare/js/watchers.js and night.js, PRD 5.2
 * and 6.3, PLANNING 6).
 *
 * THE MANNERS ARE PROMISES, AND EACH IS HELD OVER MANY NIGHTS. A figure is
 * followed through whole seeded nights with a scripted visitor sweeping the
 * light about at random, and every moment of every night is checked: not a
 * single example that happens to pass. The light a figure is checked
 * against here is worked out by this file from the rule of light, at the
 * moment after each step, and not taken from the code's own say-so.
 */
const { NIGHTMARE_CONFIG: BASE } = await import('../www/nightmare/js/config.js');
const N = await import('../www/nightmare/js/night.js');
const W = await import('../www/nightmare/js/watchers.js');
const L = await import('../www/nightmare/js/light.js');
const { buildWoods, seeded, tentSpan, tentBlocks, tentHeightAt, turnBetween, behindTent, pointAt, bearingOf, blocked } = await import('../www/nightmare/js/woods.js');
const { POSES, standOf, seesIn, yawIn } = await import('../www/nightmare/js/carving.js');

// Dusk is another file's business: here the night is dark at once. ONE of
// them comes, at once, so a manner can be followed on one figure. `CAST`
// is the same night with everybody in it, for what they do together.
// THE FRIGHT HAS ITS OWN FILE (tests/nightmare-scares, 2026-12-20). These are
// their manners, which the fright is laid over and never breaks, so here a
// night is played without the flashlight failing, without anybody running,
// without their fighting the light and without the set pieces. (The rule
// the manners keep is asked of the fright there, in nights with all of it
// on.)
const quick = {
    ...BASE, dusk: { ...BASE.dusk, fall: 0.05, short: 0.02 },
    play: { ...BASE.play, falter: false, rush: false, pieces: false, strain: false }
};
const C = { ...quick, levels: { ...BASE.levels, easy: { ...BASE.levels.easy, arrivals: [0.1] } } };
const CAST = quick;
// In still air the fire's circle is only ever drawn in by the fire. (What
// a gust does to it is in tests/nightmare-night.)
// And a knock's doing is in tests/nightmare-knock.
const CALM = { ...C, play: { ...C.play, storm: false, calls: false } };
// And with everybody arriving in the first half minute, where only WHERE
// they come from is in question: each is still far out when the next comes.
const SOON = { ...quick, levels: { ...BASE.levels, easy: { ...BASE.levels.easy, arrivals: [0.1, 4, 8, 12, 16, 20] } } };
const woods = buildWoods(C.woods, C.camp);
const DEG = Math.PI / 180;
const HOLD = C.light.hold;

/** A visitor who sweeps the light about: a new place to point every second
 *  or three, turned toward at a human speed. */
function sweeper(seed) {
    const rng = seeded(seed);
    const view = { yaw: 0, pitch: -0.1 };
    let target = { yaw: 0, pitch: 0 };
    let until = 0;
    return (time) => {
        if (time >= until) {
            target = { yaw: (rng() * 2 - 1) * Math.PI, pitch: (rng() - 0.6) * 0.5 };
            until = time + 0.6 + rng() * 2.4;
        }
        const turn = Math.atan2(Math.sin(target.yaw - view.yaw), Math.cos(target.yaw - view.yaw));
        view.yaw += Math.max(-0.05, Math.min(0.05, turn));
        view.pitch += Math.max(-0.03, Math.min(0.03, target.pitch - view.pitch));
        return { yaw: view.yaw, pitch: view.pitch, act: false };
    };
}

/** The light on a figure standing at a spot, by the rule, as the night is. */
const lightOn = (night, input, spot) => L.figureLight(spot, N.lightState(night, input), C, woods);

/**
 * Run a night for `seconds`, calling `each(night, input, events, before)`
 * after every fixed step. `before` is each figure as it was before the
 * step. `lesson` gives the grace. ONE THAT HAS HOLD OF THE VISITOR IS
 * SHAKEN OFF (`shake`, 2026-12-20's evening), as a visitor would, so a night
 * goes on past it: the manners are asked of whole nights.
 */
function runNight(seed, seconds, each, { lesson = false, visitor = sweeper(seed * 7 + 1), config = C, fuel = null, level = 'easy', shake = true } = {}) {
    const night = N.createNight(config, level, { seed, lesson });
    for (let i = 0; i < Math.round(seconds * 60); i++) {
        const input = visitor(night.time);
        if (night.grab && shake) input.act = i % 10 < 5;
        if (fuel !== null) night.fire.fuel = typeof fuel === 'function' ? fuel(night) : fuel;
        const before = night.figures.map((figure) => ({ ...figure }));
        const events = N.stepNight(night, input, config, woods);
        each(night, input, events, before);
        // A night that has ended has nothing more in it.
        if (night.phase === 'lost' || night.phase === 'won') break;
    }
    return night;
}

const SEEDS = [3, 11, 29, 47, 101, 233];

describe('THE MANNERS, over whole nights with a visitor sweeping the light about', () => {
    test('NO STEP IS EVER TAKEN FROM LIGHT OR INTO LIGHT', () => {
        let steps = 0;
        for (const seed of SEEDS) {
            runNight(seed, 70, (night, input, events, before) => {
                for (const event of events) {
                    if (event.type !== 'step') continue;
                    steps += 1;
                    const was = before.find((figure) => figure.id === event.id);
                    const now = night.figures.find((figure) => figure.id === event.id);
                    expect(lightOn(night, input, was)).toBeLessThan(HOLD);
                    expect(lightOn(night, input, now)).toBeLessThan(HOLD);
                }
            });
        }
        // The nights were nights: it walked. (Seventy steps and more, from
        // where it begins now: it was twenty meters out, and is eleven.)
        expect(steps).toBeGreaterThan(50);
    });

    test('NOT A TWITCH WHILE HELD: nothing about a figure in the light changes', () => {
        let heldMoments = 0;
        for (const seed of SEEDS) {
            runNight(seed, 70, (night, input, events, before) => {
                for (const figure of night.figures) {
                    const was = before.find((one) => one.id === figure.id);
                    if (!was || was.state === 'waiting') continue;
                    if (lightOn(night, input, was) < HOLD) continue;
                    heldMoments += 1;
                    expect([figure.x, figure.z, figure.pose, figure.leg, figure.steps]).toEqual([was.x, was.z, was.pose, was.leg, was.steps]);
                }
            });
        }
        expect(heldMoments).toBeGreaterThan(200);
    });

    test('EVERY CHANGE OF PLACE IS ONE STEP, WITH ITS SOUND, AND NO LONGER THAN A STEP', () => {
        let toward = 0;
        let away = 0;
        let farther = 0;
        for (const seed of SEEDS) {
            // (A flare, a quarter of a minute in: what drives one back.)
            let lit = false;
            runNight(seed, 70, (night, input, events, before) => {
                if (!lit && night.darkTime > 15) lit = N.lightFlare(night, C).length > 0;
                for (const figure of night.figures) {
                    const was = before.find((one) => one.id === figure.id);
                    if (!was || was.state === 'waiting') continue;
                    const moved = Math.hypot(figure.x - was.x, figure.z - was.z);
                    const stepped = events.filter((event) => event.type === 'step' && event.id === figure.id);
                    if (moved === 0) {
                        expect(stepped).toHaveLength(0);
                        continue;
                    }
                    expect(stepped).toHaveLength(1);
                    expect(moved).toBeLessThanOrEqual(C.watch.step + 1e-9);
                    expect(stepped[0].at[0]).toBe(figure.x);
                    expect(stepped[0].at[2]).toBe(figure.z);
                    // And it is nearer for it: nobody circles. ONLY ONE
                    // THAT HAS BEEN DRIVEN BACK BACKS OFF, and its
                    // step says so, and is never nearer: farther off,
                    // or, going round something, along where it stands.
                    if (was.state === 'going') {
                        away += 1;
                        expect(stepped[0].away).toBe(true);
                        expect(W.rangeOf(figure)).toBeGreaterThan(W.rangeOf(was) - 1e-9);
                        if (W.rangeOf(figure) > W.rangeOf(was) + 1e-9) farther += 1;
                    } else {
                        toward += 1;
                        expect(stepped[0].away).toBeUndefined();
                        expect(W.rangeOf(figure)).toBeLessThan(W.rangeOf(was));
                    }
                }
            });
        }
        // Both were seen, so both were checked. And going back is going
        // back: all but a few of those steps were farther off.
        expect(toward).toBeGreaterThan(50);
        expect(away).toBeGreaterThan(5);
        expect(farther).toBeGreaterThan(away * 0.9);
    });

    test('NOBODY APPEARS FROM NOTHING: each begins far out, outside the picture, in the dark, on ground it can stand on', () => {
        let arrivals = 0;
        for (const seed of [...SEEDS, 5, 7, 13, 17, 19, 23]) {
            runNight(seed, 3, (night, input, events) => {
                for (const event of events) {
                    if (event.type !== 'arrived') continue;
                    arrivals += 1;
                    const figure = night.figures.find((one) => one.id === event.id);
                    const range = W.rangeOf(figure);
                    // The first of a night begins nearer than the rest,
                    // and still far outside any light the fire throws.
                    const alone = night.figures.filter((one) => one.state !== 'waiting').length === 1;
                    const band = alone ? C.watch.first : C.watch.from;
                    expect(range).toBeGreaterThanOrEqual(band[0]);
                    expect(range).toBeLessThanOrEqual(band[1]);
                    // Outside what the flashlight can burn, and so well
                    // outside any light the fire throws.
                    expect(range).toBeGreaterThan(C.watch.stare.reach);
                    expect(C.watch.stare.reach).toBeGreaterThan(C.fire.circle.most + 2);
                    expect(lightOn(night, input, figure)).toBeLessThan(HOLD);
                    // JUST OUTSIDE THE PICTURE, to one side of the view or
                    // the other (it was behind the seat until 2026-12-20's
                    // evening: tests/nightmare-night).
                    const off = Math.abs(Math.atan2(Math.sin(Math.atan2(figure.x, -figure.z) - input.yaw), Math.cos(Math.atan2(figure.x, -figure.z) - input.yaw)));
                    expect(off).toBeGreaterThanOrEqual(C.watch.beside[0] - 1e-9);
                    expect(off).toBeLessThanOrEqual(C.watch.beside[1] + 1e-9);
                    expect(W.clearAt(figure.x, figure.z, figure, [], C, woods)).toBe(true);
                }
            });
        }
        expect(arrivals).toBe(12);
    });

    test('AND NEVER IN THE BEAM, even with the visitor already looking straight at where it would have begun', () => {
        // Looking behind from the moment the light comes on, level, into
        // the half of the woods they begin in.
        let arrivals = 0;
        for (let seed = 1; seed <= 40; seed++) {
            const yaw = Math.PI + ((seed % 9) - 4) * 0.2;
            runNight(seed, 2, (night, input, events) => {
                for (const event of events) {
                    if (event.type !== 'arrived') continue;
                    arrivals += 1;
                    const figure = night.figures.find((one) => one.id === event.id);
                    expect(lightOn(night, input, figure)).toBeLessThan(HOLD);
                }
            }, { visitor: () => ({ yaw, pitch: 0.02, act: false }) });
        }
        expect(arrivals).toBe(40);
    });

    test('it never stands in a trunk, under the tent, or on the fire', () => {
        for (const seed of SEEDS) {
            runNight(seed, 90, (night) => {
                for (const figure of night.figures) {
                    if (figure.state === 'waiting') continue;
                    // (ONE UP A TREE IS ON ITS TRUNK, which is the one place
                    // nobody stands: an arm's length out from the bark, on
                    // the seat's side of it. 2026-12-23.)
                    if (figure.up > 0) {
                        const gaps = woods.trunks.map((trunk) => Math.hypot(trunk.x - figure.x, trunk.z - figure.z) - trunk.radius);
                        expect(Math.min(...gaps)).toBeCloseTo(C.watch.climb.off * figure.size, 6);
                        continue;
                    }
                    expect(W.clearAt(figure.x, figure.z, figure, [], C, woods)).toBe(true);
                }
            }, { visitor: () => ({ yaw: 0, pitch: 1, act: false }), fuel: 0 });
        }
    });

    test('the same seed and the same visitor are the same night, step for step', () => {
        const record = (seed) => {
            const out = [];
            runNight(seed, 40, (night, input, events) => {
                for (const event of events) out.push(`${night.time.toFixed(3)} ${event.type} ${event.at ? event.at.map((v) => v.toFixed(4)).join(',') : ''}`);
            });
            return out;
        };
        const first = record(29);
        expect(first.length).toBeGreaterThan(10);
        expect(record(29)).toEqual(first);
        expect(record(30)).not.toEqual(first);
    });
});

describe('THE RATCHET (PRD 5.2): the fire\'s circle is light, and that is all it takes', () => {
    // A visitor looking up at the sky, so the beam is on nothing.
    const away = () => ({ yaw: 0, pitch: 1, act: false });

    test('a full fire stops it at the edge of the light, and it never sets foot inside', () => {
        const night = runNight(11, 150, (now, input) => {
            for (const figure of now.figures) {
                if (figure.state !== 'waiting') expect(lightOn(now, input, figure)).toBeLessThan(HOLD * 1.0001);
            }
        }, { visitor: away, fuel: 1, config: CALM });
        const figure = night.figures[0];
        // It came all the way in to the edge, and is standing there.
        // A FULL FIRE HOLDS IT JUST OUTSIDE WHAT IS CLOSE (2026-12-20, the
        // circle was half as wide again): near enough to be somebody, and
        // not near enough to be breathing on the visitor.
        // (Measured from the fire, which is what the edge is the edge of.
        // It comes in beside the view now, on the fire's side of the seat,
        // where that edge is farther from the seat than it is behind.)
        const range = W.rangeOf(figure);
        const fromFire = Math.hypot(figure.x - C.fire.at.x, figure.z - C.fire.at.z);
        expect(fromFire).toBeLessThan(L.circleOf(1, C) + C.watch.step + 0.6);
        expect(fromFire).toBeGreaterThan(L.circleOf(1, C) - 0.6);
        expect(range).toBeGreaterThan(C.watch.breath.within + 0.3);
        // (It is the first of the night, and begins ten meters out and
        // more: three steps at the least to the edge.)
        expect(figure.steps).toBeGreaterThanOrEqual(3);
        // One more step would be into light, which is why it stands.
        const footing = W.footingFor(figure, night.figures, C, woods, C.figure.reach);
        expect(lightOn(night, away(), footing)).toBeGreaterThanOrEqual(HOLD);
    });

    test('as the fire burns down it follows the edge in, and a fed fire holds it where it now stands', () => {
        let fuel = 1;
        const ranges = {};
        let fed = null;
        // (Inside a night, which is three minutes now.)
        runNight(11, 170, (night) => {
            const figure = night.figures[0];
            if (!figure || figure.state === 'waiting') return;
            const t = Math.round(night.time);
            if (t === 60) ranges.full = W.rangeOf(figure);
            if (t === 61) fuel = 0.35;
            if (t === 120) {
                ranges.low = W.rangeOf(figure);
                fed = { x: figure.x, z: figure.z, steps: figure.steps };
            }
            if (t === 121) fuel = 1;
            if (t === 169) ranges.after = W.rangeOf(figure);
        }, { visitor: away, fuel: () => fuel });
        // It gained ground as the light drew in.
        expect(ranges.low).toBeLessThan(ranges.full - 2);
        // And kept every meter of it: the light came back out over it and
        // held it there.
        expect(ranges.after).toBe(ranges.low);
        expect(fed.steps).toBeGreaterThan(0);
    });

    test('WITH NO FIRE AND NO LIGHT ON IT, IT COMES ALL THE WAY: the step that lands within reach is the last of the night', () => {
        const all = [];
        // (The rule itself, with nobody thrown off. In a night the first
        // of them to get there is, once: tests/nightmare-scares.)
        const BARE = { ...C, play: { ...C.play, grabs: false } };
        const night = runNight(47, 120, (now, input, events) => all.push(...events), { visitor: away, fuel: 0, config: BARE });
        expect(night.phase).toBe('lost');
        const range = W.rangeOf(night.figures[0]);
        expect(range).toBeLessThan(C.figure.reach);
        // Not on top of the seat: a body's width off, at the nearest.
        expect(range).toBeGreaterThanOrEqual(C.watch.touch);
        expect(C.figure.reach - range).toBeLessThan(C.watch.step);
        // Said once, as the last thing said, by the one that took the step.
        const caught = all.filter((event) => event.type === 'caught');
        expect(caught).toHaveLength(1);
        expect(all[all.length - 1]).toBe(caught[0]);
        expect(all[all.length - 2]).toMatchObject({ type: 'step', id: caught[0].id });
        expect(night.caught).toEqual({ id: caught[0].id, at: caught[0].at });
        expect(Math.hypot(caught[0].at[0], caught[0].at[2])).toBeCloseTo(range, 9);
    });

    test('NOBODY IS CAUGHT WITHOUT WARNING: at least three of its steps were inside four meters, each with its sound', () => {
        for (const seed of SEEDS) {
            const near = new Map();
            let caught = null;
            const night = runNight(seed, 150, (now, input, events) => {
                for (const event of events) {
                    if (event.type === 'step' && Math.hypot(event.at[0], event.at[2]) < 4) near.set(event.id, (near.get(event.id) || 0) + 1);
                    if (event.type === 'caught') caught = event;
                }
            }, { visitor: away, fuel: 0, config: CAST, shake: false });
            expect(night.phase).toBe('lost');
            expect(near.get(caught.id)).toBeGreaterThanOrEqual(3);
        }
        // Which is the arithmetic of a step: from four meters to reach.
        expect((4 - C.figure.reach) / C.watch.step).toBeGreaterThan(3);
    });
});

describe('MANY OF THEM (PRD 5.2 and 6.3): where each comes from, and who comes on', () => {
    const away = () => ({ yaw: 0, pitch: 1, act: false });
    const bearing = (figure) => Math.atan2(figure.x, -figure.z);
    const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

    test('the room at a place is the turn to the nearest of them, and counts for more toward the rear', () => {
        const K = C.watch;
        // Nobody out there: all the room there is, weighted by where it is.
        expect(W.roomAt(0, [], K)).toBeCloseTo(Math.PI, 9);
        expect(W.roomAt(Math.PI, [], K)).toBeCloseTo(Math.PI * (1 + K.rearBias), 9);
        // One dead behind: a place beside it has little room, one opposite a lot.
        const behind = [{ x: 0, z: 20 }];
        expect(W.roomAt(Math.PI, behind, K)).toBeCloseTo(0, 9);
        expect(W.roomAt(Math.PI / 2, behind, K)).toBeCloseTo((Math.PI / 2) * (1 + K.rearBias / 2), 9);
        expect(W.roomAt(-Math.PI / 2, behind, K)).toBeCloseTo(W.roomAt(Math.PI / 2, behind, K), 9);
        // The nearest counts, not the average.
        const two = [{ x: 0, z: 20 }, { x: 20, z: 0 }];
        expect(W.roomAt(Math.PI * 0.75, two, K)).toBeLessThan(W.roomAt(-Math.PI / 2, two, K));
        expect(K.rearBias).toBeGreaterThan(0);
    });

    test('THE FIRST COMES IN BESIDE THE VIEW, AND EACH ONE AFTER FROM WHERE THE OTHERS ARE NOT', () => {
        let later = 0;
        let callers = 0;
        let nearestGap = Infinity;
        const sides = new Set();
        for (const seed of [...SEEDS, 5, 7, 13, 17]) {
            const here = [];
            runNight(seed, 23, (night, input, events) => {
                for (const event of events) {
                    if (event.type !== 'arrived') continue;
                    const figure = night.figures.find((one) => one.id === event.id);
                    const at = bearing(figure);
                    const range = W.rangeOf(figure);
                    if (here.length === 0) {
                        // (This visitor looks at the sky, dead ahead.)
                        expect(turn(at, 0)).toBeGreaterThanOrEqual(C.watch.beside[0] - 1e-9);
                        expect(turn(at, 0)).toBeLessThanOrEqual(C.watch.beside[1] + 1e-9);
                        // And from as near as any of them begins.
                        expect(range).toBeGreaterThanOrEqual(C.watch.first[0]);
                        expect(range).toBeLessThanOrEqual(C.watch.first[1]);
                    } else {
                        later += 1;
                        // FROM FAR OUT, every one of them: only the first
                        // of a night begins near. (A planted break that
                        // began them all near got past the manners above,
                        // which follow one figure.) But for one that
                        // stands off and knocks, which is not coming any
                        // closer and has to be found.
                        const band = event.kind === 'caller' ? C.watch.caller.from : C.watch.from;
                        if (event.kind === 'caller') callers += 1;
                        expect(range).toBeGreaterThanOrEqual(band[0]);
                        expect(range).toBeLessThanOrEqual(band[1]);
                        // Its nearest neighbor, as they stand at this moment.
                        const gap = Math.min(...night.figures.filter((one) => one !== figure && one.state !== 'waiting').map((one) => turn(at, bearing(one))));
                        nearestGap = Math.min(nearestGap, gap);
                        // The second is never beside the first.
                        if (here.length === 1) expect(gap).toBeGreaterThan(60 * DEG);
                    }
                    here.push(at);
                    sides.add(Math.round(at / (Math.PI / 2)));
                }
            }, { visitor: away, fuel: 1, config: SOON });
            expect(here).toHaveLength(SOON.levels.easy.arrivals.length);
        }
        expect(later).toBe(10 * (SOON.levels.easy.arrivals.length - 1));
        expect(callers).toBe(10 * BASE.levels.easy.cast.filter((kind) => kind === 'caller').length);
        // Nobody ever arrives on top of another's line.
        expect(nearestGap).toBeGreaterThan(15 * DEG);
        // And over the nights they have come from every side, ahead too.
        expect([...sides].sort((a, b) => a - b)).toEqual([-2, -1, 0, 1, 2]);
    });

    test('NOBODY COMES FROM BEHIND THE TENT (Steve, 2026-12-19: they "usually get blocked by the tent"): the cloth is between the seat and none of any arrival, wherever the view puts the first', () => {
        const span = tentSpan(woods.tent);
        const eye = { x: 0, y: C.seat.eyeHeight, z: 0 };
        // The same nights with the rule taken away, to show these nights
        // are ones that would have sent somebody there.
        const before = { ...SOON, watch: { ...SOON.watch, tentClear: -Math.PI } };
        const count = (config, each, visitor = away) => {
            let behind = 0;
            for (let seed = 1; seed <= 40; seed++) {
                let first = true;
                runNight(seed, 21, (night, input, events) => {
                    for (const event of events) {
                        if (event.type !== 'arrived') continue;
                        const figure = night.figures.find((one) => one.id === event.id);
                        if (turnBetween(bearing(figure), span.bearing) < span.half) behind += 1;
                        each(figure, first);
                        first = false;
                    }
                }, { visitor, fuel: 1, config });
            }
            return behind;
        };
        let arrivals = 0;
        const firsts = { left: 0, right: 0 };
        const none = count(SOON, (figure, first) => {
            arrivals += 1;
            const off = turnBetween(bearing(figure), span.bearing);
            // Outside the tent's own span, by the room the config asks for.
            expect(off).toBeGreaterThanOrEqual(span.half + C.watch.tentClear - 1e-9);
            // WHAT THAT IS FOR, asked of the cloth itself: from its feet to
            // the top of its head, nothing of it has the tent in front of it.
            for (const point of L.figurePoints(figure, C)) expect(tentBlocks(eye, point, woods.tent)).toBe(false);
            expect(tentBlocks(eye, { x: figure.x, y: 0.05, z: figure.z }, woods.tent)).toBe(false);
            if (!first) return;
            // The first is a short turn away, to one side or the other.
            expect(turn(bearing(figure), 0)).toBeLessThanOrEqual(C.watch.beside[1] + 1e-9);
            firsts[figure.x < 0 ? 'right' : 'left'] += 1;
        });
        expect(none).toBe(0);
        expect(arrivals).toBe(40 * SOON.levels.easy.arrivals.length);
        expect(firsts.left).toBeGreaterThan(8);
        expect(firsts.right).toBeGreaterThan(8);
        // And as it was: a good many arrivals were there.
        const some = count(before, () => {});
        expect(some).toBeGreaterThan(8);
        // THE FIRST IS PUT BY THE VIEW NOW, so the view is turned to where
        // that would put it behind the tent: fifty-five degrees to one
        // side of it. Without the rule a good share of firsts are there,
        // and with it none.
        const aside = () => ({ yaw: span.bearing - 55 * DEG, pitch: 1, act: false });
        let firstBehind = 0;
        count(before, (figure, first) => {
            if (first && behindTent(bearing(figure), woods.tent)) firstBehind += 1;
        }, aside);
        expect(firstBehind).toBeGreaterThan(4);
        let firstNow = 0;
        count(SOON, (figure, first) => {
            if (first && behindTent(bearing(figure), woods.tent, C.watch.tentClear)) firstNow += 1;
        }, aside);
        expect(firstNow).toBe(0);
        // The room asked for is real room: a body's width past the corner.
        expect(C.watch.tentClear).toBeGreaterThanOrEqual(5 * DEG);
        expect(span.half + C.watch.tentClear).toBeLessThan(C.watch.rear / 2);
    });

    test('they arrive when the level says, in its order, and a busy night has more of them', () => {
        const times = [];
        // (With no knock to bring the fire down. With one, and nobody
        // looking, one of them is at the seat in three minutes, and those
        // sent off with it come again: more arrivals than the level has.)
        runNight(11, 240, (night, input, events) => {
            for (const event of events) if (event.type === 'arrived') times.push(night.darkTime);
        }, { visitor: away, fuel: 1, config: { ...CAST, play: { ...CAST.play, calls: false } } });
        const due = BASE.levels.easy.arrivals;
        expect(times).toHaveLength(due.length);
        for (let i = 0; i < due.length; i++) {
            // On time, or a moment late while a dark place was found.
            expect(times[i]).toBeGreaterThanOrEqual(due[i]);
            expect(times[i]).toBeLessThan(due[i] + 2);
        }
        // FEWER OF THEM, AND EACH ONE NEARER (2026-12-20): they were six,
        // nine and twelve, sent back from the trees as pale marks. Steve:
        // "the figures look too small", "the same thing from start to
        // finish".
        expect(BASE.levels.easy.arrivals).toHaveLength(4);
        // (Medium has six since 2026-12-21: "still plays a little too easy".)
        expect(BASE.levels.medium.arrivals).toHaveLength(6);
        expect(BASE.levels.hard.arrivals).toHaveLength(7);
        for (const L of Object.values(BASE.levels)) {
            // In order, and the last of them with time left to walk in.
            expect([...L.arrivals].sort((a, b) => a - b)).toEqual(L.arrivals);
            expect(L.arrivals[L.arrivals.length - 1]).toBeLessThan(L.dark - BASE.arc.dawn - 30);
        }
    });

    /** Two of them in the open inside the lead's ground, with their steps due. */
    const pair = (near, far) => [
        { ...W.createWatcher(0, 0, 1), state: 'coming', x: 0, z: near, timer: 0 },
        { ...W.createWatcher(1, 0, 2), state: 'coming', x: far, z: 0, timer: 0 }
    ];
    const open = { trunks: [], tent: null };
    const dark = (lit = () => false) => ({
        time: 0, lightOn: (spot) => (lit(spot) ? 1 : 0), dark: (level) => level < HOLD, stepEvery: 0.2, stopAt: C.figure.reach, rng: seeded(4)
    });

    test('THE LEAD: inside three meters only the nearest that is free comes on, and the other stands', () => {
        const [near, far] = pair(2.6, 2.9);
        for (let i = 0; i < 300; i++) W.stepWatchers([near, far], dark(), 1 / 60, C, open);
        // The nearer has come on as far as it may here. The other has not
        // moved, for five seconds, in the dark.
        expect(W.rangeOf(near)).toBeLessThan(2.6);
        expect(near.steps).toBe(1);
        expect([far.x, far.z, far.steps]).toEqual([2.9, 0, 0]);
        // Whichever is nearer leads, whatever order they came in.
        const [a, b] = pair(2.9, 2.6);
        for (let i = 0; i < 300; i++) W.stepWatchers([a, b], dark(), 1 / 60, C, open);
        expect([a.x, a.z, a.steps]).toEqual([0, 2.9, 0]);
        expect(b.steps).toBeGreaterThan(0);
    });

    test('BUT A LIGHT PARKED ON THE NEAREST DOES NOT STOP THE REST: the next nearest comes on', () => {
        const [near, far] = pair(2.6, 2.9);
        // The light is on the nearer one and nothing else.
        const now = dark((spot) => spot.z > 1);
        for (let i = 0; i < 120; i++) W.stepWatchers([near, far], now, 1 / 60, C, open);
        expect(near.steps).toBe(0);
        expect(near.held).toBe(true);
        expect(far.steps).toBeGreaterThan(0);
    });

    test('and one that is still outside three meters waits to cross it while a nearer one is free inside', () => {
        const [near, far] = pair(2.6, 3.4);
        for (let i = 0; i < 300; i++) W.stepWatchers([near, far], dark(), 1 / 60, C, open);
        expect(far.steps).toBe(0);
        // Out past the line, it walks as it likes.
        const [a, b] = pair(2.6, 6);
        for (let i = 0; i < 120; i++) W.stepWatchers([a, b], dark(), 1 / 60, C, open);
        expect(b.steps).toBeGreaterThan(2);
        expect(W.rangeOf(b)).toBeGreaterThanOrEqual(C.watch.lead);
    });

    test('who may lead is asked of the light itself', () => {
        const [near, far] = pair(2.6, 2.9);
        const K = C.watch;
        expect(W.mayLead(near, [near, far], K)).toBe(true);
        expect(W.mayLead(far, [near, far], K)).toBe(false);
        expect(W.mayLead(far, [near, far], K, () => false)).toBe(true);
        // One marked held from a moment ago, and free now, is free.
        near.held = true;
        expect(W.mayLead(far, [near, far], K)).toBe(true);
        expect(W.mayLead(far, [near, far], K, () => true)).toBe(false);
        // The same distance off: the one that arrived first.
        const [a, b] = pair(2.6, 2.6);
        expect(W.mayLead(a, [a, b], K)).toBe(true);
        expect(W.mayLead(b, [a, b], K)).toBe(false);
        // One still in the trees, or out past the line, is nobody's lead.
        expect(W.mayLead(far, [{ ...near, state: 'waiting' }, far], K, () => true)).toBe(true);
        expect(W.mayLead(far, [{ ...near, z: 3.1, x: 0 }, { ...far, x: 3.3 }], K, () => true)).toBe(true);
    });

    /** A visitor who lets one of them come inside three meters, then keeps
     *  the light on the nearest there, and so lets the next come on past it. */
    function holder() {
        const view = { yaw: 0, pitch: 0.02 };
        let nearest = null;
        const visitor = () => {
            if (nearest) {
                const turnTo = Math.atan2(Math.sin(bearing(nearest) - view.yaw), Math.cos(bearing(nearest) - view.yaw));
                view.yaw += Math.max(-0.08, Math.min(0.08, turnTo));
            }
            return { yaw: view.yaw, pitch: view.pitch, act: false, nightfall: false };
        };
        visitor.watch = (night) => {
            nearest = null;
            for (const figure of night.figures) {
                if (figure.state === 'waiting' || W.rangeOf(figure) >= C.watch.lead) continue;
                if (!nearest || W.rangeOf(figure) < W.rangeOf(nearest)) nearest = figure;
            }
        };
        return visitor;
    }

    test('OVER WHOLE NIGHTS, with everybody in them: no step lands inside three meters past a nearer one that is free', () => {
        let inside = 0;
        let pastAHeldOne = 0;
        // Some nights with the light swept about, some with it kept on the
        // nearest of them once it is close.
        // (Two more of the second kind since 2026-12-20: with the woods
        // never left empty, one that is held gives up and the next is not
        // long behind it, and three nights tried the promise three times.)
        for (const seed of [3, 11, 29, 47, -3, -11, -29, -47, -13]) {
            const visitor = seed < 0 ? holder() : sweeper(seed * 7 + 1);
            runNight(Math.abs(seed), 300, (night, input, events, before) => {
                if (visitor.watch) visitor.watch(night);
                // (A step AWAY is not one that comes on: one that has given
                // up goes back out past whoever is there, and the lead is
                // not asked of it. This counted those until 2026-12-23,
                // when a small one walking out from two meters, with a
                // tall one nearer and the light on a third, read as a
                // promise broken. Nothing had been.)
                const landed = events.filter((event) => event.type === 'step' && !event.away && Math.hypot(event.at[0], event.at[2]) < C.watch.lead);
                if (!landed.length) return;
                // Never two of them in the same moment.
                expect(landed).toHaveLength(1);
                inside += 1;
                const mover = before.find((one) => one.id === landed[0].id);
                for (const other of night.figures) {
                    // (One that has given up is on its way out, and is in
                    // nobody's way.)
                    if (other.id === mover.id || other.state === 'waiting' || other.state === 'going') continue;
                    const range = W.rangeOf(other);
                    if (range >= C.watch.lead || range >= W.rangeOf(mover)) continue;
                    // It is nearer, and inside: so the light is on it.
                    expect(lightOn(night, input, other)).toBeGreaterThanOrEqual(HOLD);
                    pastAHeldOne += 1;
                }
            }, { config: CAST, level: 'hard', fuel: 0.02, visitor });
        }
        // The promise was tried: steps were taken inside the line, some of
        // them past one the light was holding.
        expect(inside).toBeGreaterThan(25);
        expect(pastAHeldOne).toBeGreaterThan(3);
    });
});

describe('the grace, the nerve and the breath', () => {
    const away = () => ({ yaw: 0, pitch: 1, act: false });

    test('ON A FIRST NIGHT NOBODY COMES WITHIN TWO METERS IN THE FIRST NINETY SECONDS', () => {
        let nearest = Infinity;
        let atGraceEnd = null;
        runNight(47, C.grace.seconds + 30, (night) => {
            const figure = night.figures[0];
            if (!figure || figure.state === 'waiting') return;
            if (night.darkTime < C.grace.seconds) {
                nearest = Math.min(nearest, W.rangeOf(figure));
                atGraceEnd = W.rangeOf(figure);
            }
        }, { visitor: away, fuel: 0, lesson: true });
        expect(nearest).toBeGreaterThanOrEqual(C.grace.distance);
        // It was waiting at the line, not far off.
        expect(atGraceEnd).toBeLessThan(C.grace.distance + C.watch.step + 0.01);
        expect(N.stopAtFor({ lesson: true, darkTime: C.grace.seconds - 1 }, C)).toBe(C.grace.distance);
        // After it, and on any later night, a step may land as near as a
        // body stands, which is inside reach: that is how a night is lost.
        expect(N.stopAtFor({ lesson: true, darkTime: C.grace.seconds + 1 }, C)).toBe(C.watch.touch);
        expect(N.stopAtFor({ lesson: false, darkTime: 1 }, C)).toBe(C.watch.touch);
        expect(C.grace.distance).toBeGreaterThan(C.figure.reach);
        expect(C.watch.touch).toBeLessThan(C.figure.reach);
    });

    test('NOBODY IS CAUGHT IN THE GRACE, however badly the first of a first night goes', () => {
        for (const seed of SEEDS) {
            let lostAt = null;
            let grabbedAt = null;
            const night = runNight(seed, C.grace.seconds + 60, (now, input, events) => {
                if (now.phase === 'lost' && lostAt === null) lostAt = now.darkTime;
                if (grabbedAt === null && events.some((event) => event.type === 'grabbed')) grabbedAt = now.darkTime;
            }, { visitor: away, fuel: 0, lesson: true, config: CAST, shake: false });
            // NOR HAS ONE OF THEM GOT A HAND ON ANYBODY IN IT (2026-12-20:
            // one that reaches the seat has hold, and is shaken off or is
            // not). It does, and not a moment before the grace was up.
            // (The night's clock stops while it has hold, so a night lost
            // to it is lost at that same second of the dark.)
            expect(grabbedAt).toBeGreaterThan(C.grace.seconds);
            if (lostAt !== null) expect(lostAt).toBeGreaterThanOrEqual(grabbedAt);
            expect(['dark', 'lost']).toContain(night.phase);
        }
        // AND WHERE NOBODY IS THROWN OFF, the night is lost, in the end,
        // and not a moment before the grace was up.
        let lostAt = null;
        const bare = runNight(SEEDS[0], C.grace.seconds + 60, (now) => {
            if (now.phase === 'lost' && lostAt === null) lostAt = now.darkTime;
        }, { visitor: away, fuel: 0, lesson: true, config: { ...CAST, play: { ...CAST.play, grabs: false } } });
        expect(bare.phase).toBe('lost');
        expect(lostAt).toBeGreaterThan(C.grace.seconds);
    });

    test('later in the night a pass of the light buys less: its nerve comes back sooner', () => {
        const K = C.watch;
        expect(K.nerveByAct).toEqual([1, 0.8, 0.6]);
        const nerveAt = (share) => {
            const figure = { ...W.createWatcher(0, 0, 1), state: 'coming', x: 0, z: 20, timer: 9 };
            W.stepWatchers([figure], { time: 0, lightOn: () => 1, dark: (level) => level < HOLD, stepEvery: 1, stopAt: 1.2, nerve: share, rng: seeded(4) }, 1 / 60, C, woods);
            return figure.nerve;
        };
        const whole = nerveAt(1);
        expect(whole).toBeGreaterThanOrEqual(K.nerve[0]);
        expect(whole).toBeLessThanOrEqual(K.nerve[1]);
        expect(nerveAt(0.6)).toBeCloseTo(whole * 0.6, 9);
        // With no share said, it is the whole of it.
        const plain = { ...W.createWatcher(0, 0, 1), state: 'coming', x: 0, z: 20, timer: 9 };
        W.stepWatchers([plain], { time: 0, lightOn: () => 1, dark: (level) => level < HOLD, stepEvery: 1, stopAt: 1.2, rng: seeded(4) }, 1 / 60, C, woods);
        expect(plain.nerve).toBeCloseTo(whole, 9);
    });

    test('a pass of the light costs it its nerve: no step for at least half a second after', () => {
        // Followed by hand: one figure, in the open, lit for one moment.
        const figure = { ...W.createWatcher(0, 0, 1), state: 'coming', x: 0, z: 20, timer: 0.01 };
        let lit = false;
        const now = () => ({
            time: 0, lightOn: () => (lit ? 1 : 0), dark: (level) => level < HOLD,
            stepEvery: 1, stopAt: 1.2, rng: seeded(4)
        });
        const dt = 1 / 60;
        lit = true;
        expect(W.stepWatchers([figure], now(), dt, C, woods).map((event) => event.type)).toEqual(['held']);
        expect(figure.nerve).toBeGreaterThanOrEqual(C.watch.nerve[0]);
        expect(figure.nerve).toBeLessThanOrEqual(C.watch.nerve[1]);
        lit = false;
        const nerve = figure.nerve;
        let waited = 0;
        let events = W.stepWatchers([figure], now(), dt, C, woods);
        expect(events.map((event) => event.type)).toEqual(['released']);
        while (!events.some((event) => event.type === 'step')) {
            waited += dt;
            events = W.stepWatchers([figure], now(), dt, C, woods);
            expect(waited).toBeLessThan(5);
        }
        expect(waited).toBeGreaterThanOrEqual(nerve - dt * 2);
        // Without the light it would have stepped at once.
        const bold = { ...W.createWatcher(1, 0, 1), state: 'coming', x: 0, z: 20, timer: 0.01 };
        expect(W.stepWatchers([bold], now(), dt, C, woods).map((event) => event.type)).toEqual(['step']);
    });

    test('caught and released are each said once, however long the light stays', () => {
        const figure = { ...W.createWatcher(0, 0, 1), state: 'coming', x: 0, z: 20, timer: 9 };
        const now = (lit) => ({ time: 0, lightOn: () => (lit ? 1 : 0), dark: (level) => level < HOLD, stepEvery: 1, stopAt: 1.2, rng: seeded(4) });
        const types = [];
        for (let i = 0; i < 120; i++) types.push(...W.stepWatchers([figure], now(i >= 10 && i < 70), 1 / 60, C, woods).map((event) => event.type));
        expect(types).toEqual(['held', 'released']);
    });

    test('CLOSE, THERE IS BREATH, held or not, and none farther off', () => {
        const breaths = (z, lit) => {
            const figure = { ...W.createWatcher(0, 0, 1), state: 'coming', x: 0, z, timer: 99 };
            const rng = seeded(8);
            let count = 0;
            for (let i = 0; i < 60 * 20; i++) {
                const events = W.stepWatchers([figure], {
                    time: i / 60, lightOn: () => (lit ? 1 : 0), dark: (level) => level < HOLD, stepEvery: 99, stopAt: 1.2, rng
                }, 1 / 60, C, woods);
                count += events.filter((event) => event.type === 'breath').length;
            }
            return count;
        };
        expect(breaths(2.5, false)).toBeGreaterThanOrEqual(4);
        expect(breaths(2.5, false)).toBeLessThanOrEqual(8);
        expect(breaths(2.5, true)).toBeGreaterThanOrEqual(4);
        // It was three meters until 2026-12-19: from four and a half it is
        // heard now, and from five and a half it is not.
        expect(breaths(4.5, false)).toBeGreaterThanOrEqual(4);
        expect(breaths(4.5, true)).toBeGreaterThanOrEqual(4);
        expect(breaths(5.5, false)).toBe(0);
        // ONE LINE FOR "CLOSE" (2026-12-20): where its breath is heard is
        // where the visitor's own heart begins, and where finding one with
        // the flashlight is a fright. A full fire holds them just outside
        // it, so all three mean the fire has been let go down.
        expect(C.watch.breath.within).toBe(4.6);
        expect(C.watch.breath.within).toBe(C.sound.heart.from);
        expect(C.watch.breath.within).toBe(C.scare.find.within);
    });

    test('IT IS THE NEAREST ONE\'S ALONE (2026-12-19): of two that close only the nearer is heard, from where it stands', () => {
        const at = (id, x, z, extra = {}) => ({ ...W.createWatcher(id, 0, 1 + id), state: 'coming', x, z, timer: 99, ...extra });
        const heard = (figures, seconds = 20) => {
            const rng = seeded(8);
            const out = [];
            for (let i = 0; i < 60 * seconds; i++) {
                out.push(...W.stepWatchers(figures, {
                    time: i / 60, lightOn: () => 0, dark: (level) => level < HOLD, stepEvery: 99, stopAt: 1.2, rng
                }, 1 / 60, C, woods).filter((event) => event.type === 'breath'));
            }
            return out;
        };
        // One behind at four meters, one to the right at two and a half.
        const far = at(0, 0, 4);
        const near = at(1, 2.5, 0);
        const both = heard([far, near]);
        expect(both.length).toBeGreaterThanOrEqual(4);
        expect(new Set(both.map((event) => event.id))).toEqual(new Set([1]));
        // From its head, where it stands.
        for (const event of both) expect(event.at).toEqual([2.5, C.watch.breath.height, 0]);
        // In whichever order they came.
        expect(new Set(heard([at(0, 2.5, 0), at(1, 0, 4)]).map((event) => event.id))).toEqual(new Set([0]));
        // THE OTHER IS HEARD WHEN IT IS THE NEAREST: the near one gone back
        // to the trees, the one behind is the one breathing.
        const left = heard([at(0, 0, 4), at(1, 2.5, 0, { state: 'waiting', at: 1e9 })]);
        expect(left.length).toBeGreaterThanOrEqual(4);
        expect(new Set(left.map((event) => event.id))).toEqual(new Set([0]));
        // And the nearest of them farther off than that is nobody breathing,
        // however many there are.
        expect(heard([at(0, 0, 6), at(1, 7, 0), at(2, -8, 0)])).toHaveLength(0);

        // WHO THE NEAREST IS: the one closest to the seat that is in the
        // woods, the earlier of two as near, and nobody when nobody is out.
        expect(W.nearestIn([far, near])).toBe(near);
        expect(W.nearestIn([at(0, 3, 0), at(1, 0, -3)]).id).toBe(0);
        expect(W.nearestIn([at(0, 1, 0, { state: 'waiting' }), far])).toBe(far);
        expect(W.nearestIn([at(0, 1, 0, { state: 'waiting' })])).toBe(null);
        expect(W.nearestIn([])).toBe(null);
        expect(W.nearestOf([far, near])).toBeCloseTo(W.rangeOf(W.nearestIn([far, near])), 12);
    });

    test('ONE CAUGHT BY THE LIGHT SAYS WHOSE LIGHT, AND HOW FAR OFF IT STANDS (2026-12-19): the flashlight\'s is told from the fire\'s', () => {
        const figure = (z) => ({ ...W.createWatcher(0, 0, 1), state: 'coming', x: 0, z, timer: 99 });
        const caught = (z, now) => W.stepWatchers([figure(z)], {
            time: 0, dark: (level) => level < HOLD, stepEvery: 99, stopAt: 1.2, rng: seeded(4), ...now
        }, 1 / 60, C, woods).find((event) => event.type === 'held');
        // The flashlight on it: its own light would hold it.
        expect(caught(-7, { lightOn: () => 1, beamOn: () => 1 })).toMatchObject({ beam: true, range: 7 });
        // The fire on it and the flashlight elsewhere: lit, held, and not found.
        expect(caught(-7, { lightOn: () => 1, beamOn: () => 0 })).toMatchObject({ beam: false, range: 7 });
        // The flashlight's edge on one the fire is holding: too little of
        // the beam to hold it by itself is not the beam finding it.
        expect(caught(-7, { lightOn: () => 1, beamOn: () => HOLD * 0.9 })).toMatchObject({ beam: false });
        expect(caught(-7, { lightOn: () => 1, beamOn: () => HOLD })).toMatchObject({ beam: true });
        // A night that does not say what the flashlight is doing finds nobody.
        expect(caught(-7, { lightOn: () => 1 })).toMatchObject({ beam: false, range: 7 });
        // How far off is along the ground, from the seat, wherever it stands.
        const aside = { ...figure(0), x: 6, z: -8 };
        const [event] = W.stepWatchers([aside], {
            time: 0, lightOn: () => 1, beamOn: () => 1, dark: (level) => level < HOLD, stepEvery: 99, stopAt: 1.2, rng: seeded(4)
        }, 1 / 60, C, woods).filter((one) => one.type === 'held');
        expect(event.range).toBeCloseTo(10, 12);
        expect(event.at).toEqual([6, C.figure.points.shoulder, -8]);
    });

    test('a step swaps the leg, a pose changes as it comes on, and close in it is down at the visitor\'s height', () => {
        const far = { ...W.createWatcher(0, 0, 1), state: 'coming', x: 0, z: 20, timer: 0 };
        const now = { time: 0, lightOn: () => 0, dark: () => true, stepEvery: 0.001, stopAt: 1.2, rng: seeded(4) };
        const legs = [];
        const poses = [];
        for (let i = 0; i < 20; i++) {
            far.timer = 0;
            W.stepWatchers([far], now, 1 / 60, C, { trunks: [], tent: null });
            legs.push(far.leg);
            poses.push(far.pose);
        }
        expect(legs.slice(0, 4)).toEqual(['left', 'right', 'left', 'right']);
        expect(new Set(poses).size).toBeGreaterThan(4);
        const every = C.watch.poses.flatMap((band) => band.of);
        for (const pose of poses) expect(every).toContain(pose);
        // Far off, a pose is kept from one step to the next.
        expect(poses[0]).toBe(poses[1]);
        // AND ONCE IT HAS FACED THE SEAT IT IS NEVER FOUND THE SAME WAY TWICE
        // RUNNING (a band's `every`, 2026-12-23).
        const facing = poses.filter((pose) => !W.farIn(pose, C.watch));
        expect(facing.length).toBeGreaterThan(5);
        for (let i = 1; i < facing.length; i++) expect(facing[i]).not.toBe(facing[i - 1]);
        expect(W.poseAfter({ steps: 5, pose: 'tilt' }, C.watch.reachWithin - 0.1, C.watch)).toBe(C.watch.reachAs[5 % C.watch.reachAs.length]);
        // (A night that says no way to squat reaches, as every night did.)
        expect(W.poseAfter({ steps: 5, pose: 'tilt' }, C.watch.reachWithin - 0.1, { ...C.watch, reachAs: null })).toBe('reach');
        // A POSE OF ITS BAND IS KEPT FOR AS MANY STEPS AS THE BAND SAYS, or
        // as a night says (`poseEvery`), and one that is not of its band is
        // changed for one that is at once.
        const out = C.watch.poses[C.watch.poses.length - 2];
        expect(out.every).toBeUndefined();
        expect(C.watch.poseEvery).toBeGreaterThan(1);
        const there = out.within - 0.1;
        expect(W.poseAfter({ steps: 1, pose: out.of[1] }, there, C.watch)).toBe(out.of[1]);
        expect(W.poseAfter({ steps: C.watch.poseEvery, pose: out.of[0] }, there, C.watch)).toBe(out.of[1]);
        expect(W.poseAfter({ steps: 1, pose: 'tilt' }, there, C.watch)).toBe(out.of[0]);
        expect(W.poseAfter({ steps: 5, pose: 'tilt' }, C.watch.reachWithin + 0.1, C.watch)).toBe(C.watch.poses[0].of[5 % 2]);
        expect(W.poseAfter({ steps: 5, pose: C.watch.poses[0].of[0] }, C.watch.reachWithin + 0.1, C.watch)).toBe(C.watch.poses[0].of[1]);
    });

    describe('THE NEARER IT HAS COME, THE WORSE IT IS TO FIND (Steve, 2026-12-19: "The figures still don\'t look scary")', () => {
        const P = C.watch.poses;
        // A wood with nothing in it, so nothing but the distance decides.
        const open = { trunks: [], tent: null };
        const gapeOf = (name) => POSES[name].gape;
        const mean = (names) => names.reduce((sum, name) => sum + gapeOf(name), 0) / names.length;

        test('the poses are in bands by distance, nearest first, the last of them without end, and every one is a pose there is', () => {
            expect(P.length).toBeGreaterThanOrEqual(3);
            for (let i = 1; i < P.length; i++) expect(P[i].within).toBeGreaterThan(P[i - 1].within);
            expect(P[P.length - 1].within).toBe(Infinity);
            // (Three steps of it, at the least, before it is close enough to
            // come down to the visitor.)
            expect(P[0].within).toBeGreaterThan(C.watch.reachWithin + C.watch.step * 3);
            for (const band of P) {
                expect(band.of.length).toBeGreaterThan(0);
                for (const name of [...band.of, ...(band.else || [])]) expect(Object.keys(POSES)).toContain(name);
            }
            expect(W.posesAt(P[0].within - 0.1, C.watch)).toBe(P[0].of);
            expect(W.posesAt(P[0].within + 0.1, C.watch)).toBe(P[1].of);
            expect(W.posesAt(500, C.watch)).toBe(P[P.length - 1].of);
            expect(W.bandAt(500, C.watch)).toBe(P[P.length - 1]);
            // THE BANDS WHERE IT HAS NOT YET FACED THE SEAT (`far`) are the
            // farthest of them, and ONE THAT HAS FACED IT is never in one:
            // it has the farthest of the others, however far off it stands.
            const first = P.findIndex((band) => band.far);
            expect(first).toBeGreaterThan(0);
            expect(P.slice(first).every((band) => band.far)).toBe(true);
            expect(P.slice(0, first).some((band) => band.far)).toBe(false);
            for (const range of [P[first - 1].within + 0.1, 12, 500]) {
                expect(W.bandAt(range, C.watch, true)).toBe(P[first - 1]);
                expect(W.posesAt(range, C.watch, true)).toBe(P[first - 1].of);
                expect(W.bandAt(range, C.watch, false).far).toBe(true);
            }
            expect(W.bandAt(P[0].within - 0.1, C.watch, true)).toBe(P[0]);
            // (A night whose bands are all far ones has them for everybody.)
            const allFar = { ...C.watch, poses: P.map((band) => ({ ...band, far: true })) };
            expect(W.bandAt(500, allFar, true)).toBe(allFar.poses[P.length - 1]);
            for (const band of P) {
                for (const name of band.of) expect(W.farIn(name, C.watch)).toBe(Boolean(band.far));
            }
            for (const name of ['stand', 'reach', 'lean', 'point', 'crawl', 'cling', 'halt', 'nobody']) expect(W.farIn(name, C.watch)).toBe(false);
        });

        // ITS ATTENTION ARRIVES (2026-12-23, Steve: "the figures still aren't
        // scary enough"). Far off it stood as it always did, facing the
        // seat with its head a little over, and each band nearer it was
        // the same thing with its mouth wider. Now what changes as it comes
        // is WHAT IT IS DOING.
        test('FAR OFF ITS BACK IS TO THE SEAT, nearer its head has come round over its shoulder, nearer still it is caught in the middle of a step, and by the fire it is half way down', () => {
            expect(P.map((band) => band.of)).toEqual([['prowl', 'prowlRight'], ['stride', 'strideRight'], ['over', 'overRight'], ['back']]);
            expect(P.map((band) => Boolean(band.far))).toEqual([false, false, true, true]);
            // Farthest: all of it is turned away, and it has no eyes to be seen.
            expect(seesIn('back')).toBe(false);
            expect(Math.cos(yawIn('back'))).toBeLessThan(-0.9);
            // Then its body is still away and its face is this way.
            for (const name of P[2].of) {
                expect(seesIn(name)).toBe(true);
                expect(Math.cos(yawIn(name))).toBeLessThan(-0.5);
            }
            // And nearer than that all of it faces the seat.
            for (const name of [...P[0].of, ...P[1].of]) {
                expect(yawIn(name)).toBe(0);
                expect(seesIn(name)).toBe(true);
                // Never a plain stand: its hands are fully open.
                expect(POSES[name].splay).toBe(1);
            }
            // Each band nearer has its mouth at least as wide, and one that
            // has not faced the seat has it shut.
            for (let i = 1; i < P.length; i++) expect(mean(P[i - 1].of)).toBeGreaterThanOrEqual(mean(P[i].of));
            expect(mean(P[P.length - 1].of)).toBe(0);
            expect(mean(P[0].of)).toBeGreaterThan(mean(P[1].of) + 0.1);
            expect(mean(P[0].of)).toBeLessThan(gapeOf('reach'));
            // AND EACH BAND NEARER IT IS LOWER: on its feet in the middle of
            // a step, then half way to the ground, then (inside the reach)
            // down at the visitor's height.
            for (const name of P[1].of) expect(standOf(name)).toBeGreaterThan(0.85);
            for (const name of P[0].of) {
                expect(standOf(name)).toBeLessThan(0.7);
                expect(standOf(name)).toBeGreaterThan(standOf(C.watch.reachAs[0]) + 0.1);
            }
            // What each has instead, where bending would put its head into
            // light, stands all but straight.
            for (const band of P.filter((one) => !one.far)) {
                expect(band.else.length).toBeGreaterThan(0);
                for (const name of band.else) {
                    expect(standOf(name)).toBeGreaterThan(0.93);
                    expect(POSES[name].stoop).toBeLessThan(0.1);
                }
            }
            for (const band of P.filter((one) => one.far)) expect(band.else).toBeUndefined();
            // WHERE THE BANDS ARE. It has faced the seat by the time a
            // flashlight can burn it (`stare.reach`), so what burns has a face.
            expect(P[2].within).toBeGreaterThan(C.watch.stare.reach);
            expect(P[2].within).toBeLessThan(C.watch.stare.reach + C.watch.step);
            expect(P[1].within).toBeLessThan(C.watch.stare.reach);
            // And those that come arrive with their backs turned.
            expect(C.watch.from[0]).toBeGreaterThan(P[2].within);
        });

        test('WALKING IN FROM THE TREES IN THE DARK, one of them is never calmer than it was a band ago, and by the fire it is one of the near poses', () => {
            const one = { ...W.createWatcher(0, 0, 1), state: 'coming', x: 0, z: 30, timer: 0 };
            const now = { time: 0, lightOn: () => 0, dark: () => true, stepEvery: 0.001, stopAt: 1.2, rng: seeded(4) };
            const seen = [];
            while (W.rangeOf(one) > C.watch.reachWithin + C.watch.step) {
                one.timer = 0;
                W.stepWatchers([one], now, 1 / 60, C, open);
                seen.push({ range: W.rangeOf(one), pose: one.pose, steps: one.steps });
            }
            // EVERY STEP OF THE WAY it is in a pose of the band it is in:
            // one that has come into a band takes a pose of it at once.
            for (const at of seen) expect(`${at.range.toFixed(2)} ${at.pose} ${W.posesAt(at.range, C.watch).includes(at.pose)}`).toBe(`${at.range.toFixed(2)} ${at.pose} true`);
            // Never calmer than it was: it goes through the bands in order.
            const bandOf = (pose) => P.findIndex((band) => band.of.includes(pose));
            for (let i = 1; i < seen.length; i++) expect(bandOf(seen[i].pose)).toBeLessThanOrEqual(bandOf(seen[i - 1].pose));
            const within = (near, far) => seen.filter((at) => at.range < near && at.range >= far).map((at) => at.pose);
            const settled = within(P[0].within, C.watch.reachWithin);
            expect(settled.length).toBeGreaterThan(2);
            for (const pose of settled) expect(P[0].of).toContain(pose);
            // All four are seen on the way in, both ways round where it
            // faces the seat.
            expect(new Set(seen.map((at) => bandOf(at.pose))).size).toBe(4);
            expect(new Set(seen.map((at) => at.pose)).size).toBeGreaterThanOrEqual(6);
            // IT HAS FACED THE SEAT (`noticed`) from the first step it is
            // found doing so, and not before.
            const turned = seen.findIndex((at) => !W.farIn(at.pose, C.watch));
            expect(turned).toBeGreaterThan(10);
            expect(one.noticed).toBe(true);
            const again = { ...W.createWatcher(0, 0, 1), state: 'coming', x: 0, z: 30, timer: 0 };
            for (let i = 0; i < turned; i++) {
                expect(again.noticed).toBe(false);
                again.timer = 0;
                W.stepWatchers([again], now, 1 / 60, C, open);
            }
            expect(again.pose).toBe(seen[turned - 1].pose);
            expect(again.noticed).toBe(false);
            again.timer = 0;
            W.stepWatchers([again], now, 1 / 60, C, open);
            expect(again.noticed).toBe(true);
            // AND HAVING FACED IT, IT DOES NOT TURN ITS BACK AGAIN: sent back
            // out to where they stand turned away, it is still in the
            // middle of a step.
            again.x = 0;
            again.z = 20;
            again.timer = 0;
            W.stepWatchers([again], now, 1 / 60, C, open);
            expect(P[1].of).toContain(again.pose);
        });

        test('NEVER BENT FORWARD INTO LIGHT: where its pose would put its head in light its feet are not in, it has the same step stopped short, and where that would too, it stands', () => {
            // Light that begins so far nearer the seat than its footing.
            const edge = 6;
            const litFrom = (ahead) => (spot) => (Math.max(...L.figurePoints(spot, C).map((point) => -point.z)) > -edge + ahead ? 1 : 0) * HOLD;
            const fresh = () => ({ ...W.createWatcher(0, 0, 1), state: 'coming', x: 0, z: edge + C.watch.step, timer: 0, steps: 1, pose: 'stand' });
            const stepIn = (lit) => {
                const one = fresh();
                const now = { time: 0, lightOn: lit, dark: (level) => level < HOLD, stepEvery: 1, stopAt: 1.2, rng: seeded(4) };
                const events = W.stepWatchers([one], now, 1 / 60, C, open);
                expect(events.map((event) => event.type)).toEqual(['step']);
                expect(one.z).toBeCloseTo(edge, 9);
                // And so the light it is in is light it is free in.
                expect(now.dark(now.lightOn(one))).toBe(true);
                return one;
            };
            // (Its step count has it at the first pose of the nearest band.)
            const asked = W.poseAfter({ ...fresh(), steps: 2 }, edge, C.watch);
            expect(asked).toBe(P[0].of[0]);
            const upright = W.uprightAfter({ ...fresh(), steps: 2 }, edge, C.watch);
            expect(upright).toBe(P[0].else[0]);
            expect(W.uprightAfter({ ...fresh(), steps: 3 }, edge, C.watch)).toBe(P[0].else[1]);
            // A band that has no such pose says so.
            expect(W.uprightAfter({ ...fresh(), steps: 2, noticed: false }, 30, C.watch)).toBeNull();
            // A stride's length ahead: the head of one bent over is in it,
            // and one stopped short is not.
            const near = litFrom(0.8);
            expect(near({ x: 0, z: edge, size: 1, pose: 'stand' })).toBe(0);
            expect(near({ x: 0, z: edge, size: 1, pose: upright })).toBe(0);
            expect(near({ x: 0, z: edge, size: 1, pose: asked })).toBe(HOLD);
            expect(stepIn(near).pose).toBe(upright);
            // A forearm ahead: the knee of one stopped short is in it too,
            // and it stands.
            const nearer = litFrom(0.2);
            expect(nearer({ x: 0, z: edge, size: 1, pose: 'stand' })).toBe(0);
            expect(nearer({ x: 0, z: edge, size: 1, pose: upright })).toBe(HOLD);
            expect(stepIn(nearer).pose).toBe('stand');
            // In the dark, the same step is the pose of its band.
            expect(stepIn(() => 0).pose).toBe(asked);
            // Whichever it is, it has faced the seat.
            for (const lit of [near, nearer, () => 0]) expect(stepIn(lit).noticed).toBe(true);
        });
    });

    // Steve, 2026-12-23: "I'm basically looking at the figures' stomachs".
    describe('CLOSE, IT COMES DOWN TO THE VISITOR (2026-12-23)', () => {
        const open = { trunks: [], tent: null };
        const near = C.watch.reachWithin - 0.1;

        test('inside the reach it squats, one way round and then the other as it steps, and every way of it is a pose that folds', () => {
            const R = C.watch.reachAs;
            expect(R.length).toBeGreaterThanOrEqual(2);
            expect(new Set(R).size).toBe(R.length);
            for (const name of R) {
                expect(Object.keys(POSES)).toContain(name);
                expect(POSES[name].squat).toBeDefined();
                expect(POSES[name].gape).toBe(1);
            }
            const taken = [0, 1, 2, 3].map((steps) => W.poseAfter({ steps, pose: 'loom' }, near, C.watch));
            expect(taken).toEqual([R[0], R[1 % R.length], R[2 % R.length], R[3 % R.length]]);
            expect(taken[0]).not.toBe(taken[1]);
            // Even from behind a trunk it has just looked round.
            expect(R).toContain(W.poseAfter({ steps: 2, pose: 'lean' }, near, C.watch));
            // And a hair outside it, it is what it was.
            expect(R).not.toContain(W.poseAfter({ steps: 3, pose: 'loom' }, C.watch.reachWithin + 0.1, C.watch));
        });

        // A whole night found this (2026-12-23, the same day): a small one
        // squatting as the rest do, a meter and a half off, had its face
        // under a flashlight held level, and the light did not hold it.
        test('A SMALL ONE IS NOT SO FAR DOWN (`kinds.small.reachAs`): it is found its own two ways, turn about, and every other kind the way the rest are', () => {
            const own = C.watch.kinds.small.reachAs;
            expect(own).toEqual(['hunch', 'hunchRight']);
            for (const name of own) {
                expect(POSES[name].squat[0]).toBeLessThan(POSES.crouch.squat[0]);
                expect(POSES[name].gape).toBe(1);
            }
            expect([0, 1, 2, 3].map((steps) => W.poseAfter({ steps, pose: 'loom', kind: 'small' }, near, C.watch))).toEqual([own[0], own[1], own[0], own[1]]);
            for (const kind of Object.keys(C.watch.kinds)) {
                if (kind === 'small') continue;
                expect(C.watch.kinds[kind].reachAs).toBeUndefined();
                expect([0, 1].map((steps) => W.poseAfter({ steps, pose: 'loom', kind }, near, C.watch))).toEqual(C.watch.reachAs);
            }
            // Outside the reach a small one is as any of them is.
            expect(own).not.toContain(W.poseAfter({ steps: 3, pose: 'loom', kind: 'small' }, C.watch.reachWithin + 0.1, C.watch));
            // WALKED IN, it is hunched at every step, and never a deep squat.
            const one = { ...W.createWatcher(0, 0, 1, 'small'), size: C.watch.kinds.small.size, state: 'coming', x: 0, z: C.watch.reachWithin + C.watch.step * 0.5, timer: 0 };
            const now = { time: 0, lightOn: () => 0, dark: () => true, stepEvery: 0.001, stopAt: 1.2, rng: seeded(4) };
            const seen = [];
            for (let i = 0; i < 400 && W.rangeOf(one) > 2; i++) {
                const before = one.steps;
                W.stepWatchers([one], now, 1 / 60, C, open);
                if (one.steps !== before && W.rangeOf(one) < C.watch.reachWithin) seen.push(one.pose);
            }
            expect(seen.length).toBeGreaterThanOrEqual(2);
            for (const pose of seen) expect(own).toContain(pose);
            // AND A LEVEL FLASHLIGHT TURNED TO IT HOLDS IT, as near as it
            // comes, which is what that night asked.
            for (let range = C.figure.reach + 0.05; range < C.watch.reachWithin; range += 0.1) {
                for (const pose of own) {
                    const lit = L.figureLight({ x: 0, z: -range, size: one.size, pose }, { yaw: 0, pitch: 0, torch: true, fuel: 0 }, C, open);
                    expect(`${pose} ${range.toFixed(2)} ${lit >= HOLD}`).toBe(`${pose} ${range.toFixed(2)} true`);
                }
            }
        });

        test('WALKED IN THROUGH THE DARK, every step it lands inside the reach leaves it squatting, and never the same way twice running', () => {
            const one = { ...W.createWatcher(0, 0, 1), state: 'coming', x: 0, z: C.watch.reachWithin + C.watch.step * 0.5, timer: 0 };
            const now = { time: 0, lightOn: () => 0, dark: () => true, stepEvery: 0.001, stopAt: 1.2, rng: seeded(4) };
            const seen = [];
            for (let i = 0; i < 12 && W.rangeOf(one) > C.figure.reach + C.watch.step; i++) {
                one.timer = 0;
                W.stepWatchers([one], now, 1 / 60, C, open);
                if (W.rangeOf(one) < C.watch.reachWithin) seen.push(one.pose);
            }
            expect(seen.length).toBeGreaterThanOrEqual(2);
            for (const pose of seen) expect(C.watch.reachAs).toContain(pose);
            for (let i = 1; i < seen.length; i++) expect(seen[i]).not.toBe(seen[i - 1]);
        });

        test('NEVER DOWN INTO LIGHT: where squatting would put its face in light its feet are not in, it reaches, which stands, and it is still free', () => {
            // Light that begins a forearm nearer the seat than its footing.
            const edge = 3;
            const lit = (spot) => (Math.max(...L.figurePoints(spot, C).map((point) => -point.z)) > -edge + 0.2 ? 1 : 0) * HOLD;
            const fresh = () => ({ ...W.createWatcher(0, 0, 1), state: 'coming', x: 0, z: edge + C.watch.step, timer: 0, steps: 3, pose: 'loom' });
            const now = { time: 0, lightOn: lit, dark: (level) => level < HOLD, stepEvery: 1, stopAt: 1.2, rng: seeded(4) };
            expect(lit({ x: 0, z: edge, size: 1, pose: 'stand' })).toBe(0);
            expect(lit({ x: 0, z: edge, size: 1, pose: 'reach' })).toBe(0);
            for (const name of C.watch.reachAs) expect(lit({ x: 0, z: edge, size: 1, pose: name })).toBe(HOLD);
            const one = fresh();
            // (This close it is heard to breathe as well, which is no part of this.)
            expect(W.stepWatchers([one], now, 1 / 60, C, open).map((event) => event.type).filter((type) => type !== 'breath')).toEqual(['step']);
            expect(one.z).toBeCloseTo(edge, 9);
            expect(one.pose).toBe('reach');
            expect(now.dark(now.lightOn(one))).toBe(true);
            // In the dark, the same step is the squat.
            const other = fresh();
            W.stepWatchers([other], { ...now, lightOn: () => 0 }, 1 / 60, C, open);
            expect(C.watch.reachAs).toContain(other.pose);
        });
    });

    test('the insects thin as one comes near', () => {
        const H = C.watch.hush;
        expect(W.hushOf(Infinity, C.watch)).toBe(0);
        expect(W.hushOf(H.from + 1, C.watch)).toBe(0);
        expect(W.hushOf((H.from + H.full) / 2, C.watch)).toBeCloseTo(0.5, 9);
        expect(W.hushOf(H.full, C.watch)).toBe(1);
        expect(W.hushOf(1, C.watch)).toBe(1);
        expect(W.nearestOf([{ state: 'waiting', x: 0, z: 1 }, { state: 'coming', x: 3, z: 4 }])).toBe(5);
        expect(W.nearestOf([])).toBe(Infinity);
    });
});

describe('finding its footing', () => {
    test('straight at the seat where the way is clear', () => {
        const figure = { ...W.createWatcher(0, 0, 1), state: 'coming', x: 0, z: -9 };
        const open = { trunks: [], tent: null };
        const footing = W.footingFor(figure, [figure], C, open, 1.2);
        expect(footing.x).toBeCloseTo(0, 9);
        expect(footing.z).toBeCloseTo(-9 + C.watch.step, 9);
    });

    test('round a trunk that is in the way, by a full step and still nearer', () => {
        const figure = { ...W.createWatcher(0, 0, 1), state: 'coming', x: 0, z: 12 };
        const one = { trunks: [{ x: 0, z: 12 - C.watch.step, radius: 0.3 }], tent: null };
        const footing = W.footingFor(figure, [figure], C, one, 1.2);
        expect(Math.hypot(footing.x - figure.x, footing.z - figure.z)).toBeCloseTo(C.watch.step, 9);
        expect(Math.abs(footing.x)).toBeGreaterThan(0.2);
        expect(Math.hypot(footing.x, footing.z)).toBeLessThan(12);
    });

    test('never nearer than it is allowed, never onto another, and nowhere if boxed in', () => {
        const figure = { ...W.createWatcher(0, 0, 1), state: 'coming', x: 0, z: 2.5 };
        const open = { trunks: [], tent: null };
        // At the line it stands: it does not sidle along it.
        expect(W.footingFor(figure, [figure], C, open, 2)).toBe(null);
        expect(W.footingFor({ ...figure, z: 2.74 }, [], C, open, 2)).toBe(null);
        expect(W.footingFor({ ...figure, z: 2.76 }, [], C, open, 2)).not.toBe(null);
        expect(W.footingFor(figure, [figure], C, open, 1.2)).not.toBe(null);
        const other = { ...W.createWatcher(1, 0, 2), state: 'coming', x: 0.35, z: 2.5 - C.watch.step };
        const round = W.footingFor(figure, [figure, other], C, open, 1.2);
        expect(Math.hypot(round.x - other.x, round.z - other.z)).toBeGreaterThanOrEqual(C.watch.apart);
        expect(round.x).toBeLessThan(0);
        // With one standing square in its way it waits behind it.
        expect(W.footingFor(figure, [figure, { ...other, x: 0 }], C, open, 1.2)).toBe(null);
        // One still waiting in the trees is in nobody's way.
        const waiting = { ...other, state: 'waiting' };
        expect(W.footingFor(figure, [figure, waiting], C, open, 1.2).x).toBeCloseTo(0, 9);
        const wall = { trunks: [{ x: 0, z: 0, radius: 2.4 }], tent: null };
        expect(W.footingFor({ ...figure, z: 3 }, [figure], C, wall, 1.2)).toBe(null);
    });

    describe('ROUND THE CAMP, AND NOT STOPPED BY IT (Steve, 2026-12-19: they "usually get blocked by the tent")', () => {
        /** Walk one in from a spot with no light anywhere and nobody else
         *  out there, as the night steps it. Every step it takes. */
        const walkIn = (x, z, seed = 1009, most = 120) => {
            const figure = { ...W.createWatcher(0, 0, seed), state: 'coming', x, z };
            const steps = [];
            for (let i = 0; i < most; i++) {
                const footing = W.footingFor(figure, [figure], C, woods, C.watch.touch);
                if (!footing) break;
                // A step to the side is one that brings it no nearer, and
                // `lean` here is which side it was to: 1 or -1.
                const aside = Math.hypot(footing.x, footing.z) >= Math.hypot(figure.x, figure.z);
                steps.push({ from: { x: figure.x, z: figure.z }, to: footing, lean: aside ? Math.sign(footing.x * figure.z - footing.z * figure.x) : 0 });
                figure.x = footing.x;
                figure.z = footing.z;
            }
            return { figure, steps };
        };
        const at = (degrees, range) => [Math.sin(degrees * DEG) * range, -Math.cos(degrees * DEG) * range];

        test('FROM EVERY SIDE IT COMES ALL THE WAY: walked in from each degree of the circle, in the dark, not one is left standing behind a thing', () => {
            const stopped = [];
            for (let degrees = -180; degrees < 180; degrees++) {
                for (const range of [30, 20.3]) {
                    const { figure, steps } = walkIn(...at(degrees, range));
                    if (W.rangeOf(figure) >= C.figure.reach) stopped.push(`${degrees} from ${range}: ${W.rangeOf(figure).toFixed(2)} m off`);
                    let aside = 0;
                    for (const step of steps) {
                        // One step, no longer than a step, onto ground it can stand on.
                        expect(Math.hypot(step.to.x - step.from.x, step.to.z - step.from.z)).toBeLessThanOrEqual(C.watch.step + 1e-9);
                        expect(W.inThePlace(step.to.x, step.to.z, C, woods)).toBe(false);
                        if (step.lean) aside += 1;
                        // A step to the side is square to the line to the
                        // seat, so it costs a hand's breadth and no more.
                        const gain = Math.hypot(step.to.x, step.to.z) - Math.hypot(step.from.x, step.from.z);
                        expect(gain).toBeLessThan(0.2);
                        if (step.lean) expect((step.to.x - step.from.x) * step.from.x + (step.to.z - step.from.z) * step.from.z).toBeCloseTo(0, 9);
                    }
                    // It is a way round, not a walk round the camp.
                    expect(aside).toBeLessThanOrEqual(4);
                    expect(steps.length).toBeLessThan(range / C.watch.step + 10);
                }
            }
            expect(stopped).toEqual([]);
        });

        test('STRAIGHT BEHIND THE TENT IT GOES ROUND IT: to the side, once, and then in along the cloth, never under it', () => {
            const tent = woods.tent;
            const sides = new Set();
            for (const seed of [1009, 1010, 8928, 16847]) {
                const { figure, steps } = walkIn(0, 9, seed);
                expect(W.rangeOf(figure)).toBeLessThan(C.figure.reach);
                const aside = steps.filter((step) => step.lean);
                expect(aside.length).toBeGreaterThanOrEqual(1);
                expect(aside.length).toBeLessThanOrEqual(2);
                // It was at the tent's back when it turned aside.
                expect(aside[0].from.z).toBeGreaterThan(tent.z + tent.halfLength);
                expect(aside[0].from.z).toBeLessThan(tent.z + tent.halfLength + C.watch.step);
                // One side, all the way.
                expect(new Set(aside.map((step) => step.lean)).size).toBe(1);
                sides.add(aside[0].lean);
                for (const step of steps) expect(tentHeightAt(step.to.x, step.to.z, tent)).toBe(0);
                // Past the tent it is beside it, not through it.
                const beside = steps.filter((step) => Math.abs(step.to.z - tent.z) < tent.halfLength);
                expect(beside.length).toBeGreaterThanOrEqual(2);
                for (const step of beside) expect(Math.abs(step.to.x)).toBeGreaterThan(tent.halfWidth);
            }
            // Dead center is as near by either side, and each has its own.
            expect([...sides].sort()).toEqual([-1, 1]);
        });

        test('IT TAKES THE SHORTER WAY, AND NEVER STEPS TO AND FRO BEHIND A THING', () => {
            const tent = woods.tent;
            const back = tent.z + tent.halfLength + 0.2;
            const stand = (x, seed = 1009) => ({ ...W.createWatcher(0, 0, seed), state: 'coming', x, z: back });
            // Off the middle, it goes the way it is already off.
            const left = W.footingRound(stand(-0.3), [], C, woods);
            const right = W.footingRound(stand(0.3), [], C, woods);
            expect(Math.sign(left.x - -0.3)).toBe(-1);
            expect(Math.sign(right.x - 0.3)).toBe(1);
            // (Nearer the corner there is a step in past it, and so nothing
            // to go round.)
            expect(W.footingRound(stand(0.7), [], C, woods)).toBe(null);
            expect(W.footingFor(stand(0.7), [], C, woods, C.watch.touch)).not.toBe(null);
            // A step to the side: square to the line to the seat, a whole step.
            for (const [from, to] of [[stand(-0.3), left], [stand(0.3), right]]) {
                expect(Math.hypot(to.x - from.x, to.z - from.z)).toBeCloseTo(C.watch.step, 9);
                expect((to.x - from.x) * from.x + (to.z - from.z) * from.z).toBeCloseTo(0, 9);
            }
            // Where the two ways are as short, in whole steps, it is its
            // own seed that says which: they do not all file round one end.
            const odd = W.footingRound(stand(0.15, 1009), [], C, woods);
            const even = W.footingRound(stand(0.15, 1010), [], C, woods);
            expect(Math.sign(odd.x - 0.15)).toBe(-Math.sign(even.x - 0.15));
            // AND IT NEVER TURNS BACK. Walked all the way in from behind
            // the tent, from anywhere along its back wall and for either
            // seed: every step it takes to the side is to the same side,
            // they are few, and then it is past and comes on in. (It has no
            // memory of the side it took, and needs none: a step that way
            // leaves that way shorter.)
            for (const seed of [1009, 1010]) {
                for (let x = -0.6; x <= 0.601; x += 0.15) {
                    const figure = stand(x, seed);
                    const sides = [];
                    let steps = 0;
                    for (; steps < 60; steps++) {
                        const before = Math.hypot(figure.x, figure.z);
                        const next = W.footingFor(figure, [], C, woods, C.watch.touch);
                        if (!next) break;
                        if (Math.hypot(next.x, next.z) >= before) sides.push(Math.sign(next.x * figure.z - next.z * figure.x));
                        figure.x = next.x;
                        figure.z = next.z;
                    }
                    expect(new Set(sides).size).toBeLessThanOrEqual(1);
                    expect(sides.length).toBeLessThanOrEqual(3);
                    expect(Math.hypot(figure.x, figure.z)).toBeLessThan(C.watch.touch + C.watch.step);
                    expect(steps).toBeLessThan(20);
                }
            }
        });

        test('IT IS THE PLACE THAT IS GONE ROUND, NOT ONE OF THEM: with another in its way it waits, as it always did', () => {
            const open = { trunks: [], tent: null };
            const figure = { ...W.createWatcher(0, 0, 1), state: 'coming', x: 0, z: 6 };
            // Three of them shoulder to shoulder across its way.
            const row = [-1, 0, 1].map((k, i) => ({ ...W.createWatcher(i + 1, 0, 2), state: 'coming', x: k * 0.8, z: 6 - C.watch.step }));
            expect(W.footingFor(figure, [figure, ...row], C, open, 1.2)).toBe(null);
            expect(W.footingRound(figure, [figure, ...row], C, open)).toBe(null);
            // And with the way open there is nothing to go round.
            expect(W.footingRound(figure, [figure], C, open)).toBe(null);
            // One of them standing where the step to the side would land:
            // it waits for that too.
            const behind = { ...W.createWatcher(0, 0, 1009), state: 'coming', x: 0.3, z: woods.tent.z + woods.tent.halfLength + 0.2 };
            const free = W.footingRound(behind, [behind], C, woods);
            const inWay = { ...W.createWatcher(9, 0, 3), state: 'coming', x: free.x, z: free.z };
            expect(W.footingRound(behind, [behind, inWay], C, woods)).toBe(null);
        });

        test('OVER WHOLE NIGHTS WITH NO LIGHT AT ALL, the first of every night reaches the seat: none is lost behind the camp', () => {
            // (THE FLASHLIGHT OUT AS WELL. Looking at the sky was no light
            // at all while the first came from behind. It comes in beside
            // the view now, on the fire's side of the seat, and a beam
            // tilted up at the sky is on the head of one standing a stride
            // in front of it, three meters tall: five of these nights had
            // it stopped there, by the rule, and not by the camp.)
            const away = () => ({ yaw: 0, pitch: 1, act: false });
            for (let seed = 1; seed <= 24; seed++) {
                const night = runNight(seed, 90, (now) => { now.torch = false; }, { visitor: away, fuel: 0, shake: false });
                expect(`${seed}: ${night.phase}`).toBe(`${seed}: lost`);
            }
        });
    });
});

describe('BURNING ONE (config `watch.stare`): the flashlight on it and the action held, it goes up where it stands', () => {
    // Steve, after whole nights (2026-12-13): "There just isn't much for
    // the user to do." The light could only ever make them wait. So the
    // flashlight kept on one wore it down, until it turned and walked off.
    //
    // AND THEN IT TOOK A PRESS (2026-12-20, evening). Steve, of the game
    // with that in it: "It just doesn't feel interactive enough". Keeping
    // the light on one was a thing to wait for. Now light alone only holds
    // them, the action held with the flashlight on one BURNS it, and it is
    // gone where it stood (and back in seconds). What is worked out here
    // is the rule itself, a moment at a time. A night's side of it (the
    // ring, the hold, the beam drawing in, their fighting the light) is in
    // tests/nightmare-night and tests/nightmare-scares.
    const S = C.watch.stare;
    const open = { trunks: [], tent: null };
    /** One of them `range` meters ahead, coming, in open ground. */
    const one = (range, kind = 'tall', id = 0) => ({
        ...W.createWatcher(id, 0, 1 + id, kind), state: 'coming', x: 0, z: -range, timer: 1, size: C.watch.kinds[kind].size
    });
    /** A moment: the flashlight at `beam` times the hold on everyone, and
     *  `other` light (the fire, a burning stick) besides. The action is
     *  held on them unless `press` says not. */
    const moment = ({ beam = 0, other = 0, stare = true, press = true, gap = false, time = 0, lit = null } = {}) => ({
        time,
        lightOn: (spot) => (lit ? lit(spot) : (beam + other)) * HOLD,
        beamOn: () => beam * HOLD,
        dark: (level) => level < HOLD,
        stare, press, gap, stepEvery: 1, stopAt: C.figure.reach, rng: seeded(4)
    });
    /** Run `seconds` of a moment, the clock going on, and hand back every event. */
    const runFor = (figures, now, seconds) => {
        const events = [];
        const ticks = Math.round(seconds * 60);
        for (let i = 0; i < ticks; i++) events.push(...W.stepWatchers(figures, { ...now, time: now.time + i / 60 }, 1 / 60, C, open));
        now.time += ticks / 60;
        return events;
    };
    const types = (events) => events.map((event) => event.type);

    // WHERE THESE STAND (2026-12-20): inside what the flashlight can burn
    // (`stare.reach`). Farther off it holds one and does no more, which is
    // the test after the first.
    const NEAR = 8;

    test('AT THE EDGE OF THE LIGHT IT TAKES ITS WHOLE TIME, brighter is quicker, and never quicker than the most', () => {
        const timeFor = (beam) => {
            const figure = one(NEAR);
            const now = moment({ beam });
            for (let i = 1; i <= 60 * 20; i++) {
                W.stepWatchers([figure], { ...now, time: i / 60 }, 1 / 60, C, open);
                if (figure.state === 'waiting') return i / 60;
            }
            return Infinity;
        };
        expect(timeFor(1)).toBeCloseTo(S.seconds, 1);
        expect(timeFor(2)).toBeCloseTo(S.seconds / 2, 1);
        expect(timeFor(S.most)).toBeCloseTo(S.seconds / S.most, 1);
        expect(timeFor(S.most * 4)).toBeCloseTo(S.seconds / S.most, 1);
        // Long enough to be a thing done on purpose, at its very quickest.
        expect(S.seconds / S.most).toBeGreaterThan(1);
        // AND SHORT ENOUGH TO DO WHILE OTHERS ARE COMING, by the rule of
        // light itself, with the beam drawn in as a hold draws it
        // (`torch.focus`): where it can first be burned, about two and a
        // half seconds, and at the edge of a full fire's light, under one
        // and a half. A NEAR ONE TAKES A SHORT HOLD, which is the reason
        // to let it come.
        const secondsAt = (range, focus = 1) => {
            const beam = L.lightFrom({ yaw: 0, pitch: 0.02, torch: true, fuel: 0, focus }, C);
            const level = L.figureLightWith({ x: 0, z: -range, size: C.watch.kinds.tall.size }, beam, C) / HOLD;
            return S.seconds / Math.min(S.most, level);
        };
        expect(secondsAt(S.reach)).toBeLessThan(2.7);
        expect(secondsAt(S.reach)).toBeGreaterThan(2.2);
        expect(secondsAt(5.4)).toBeLessThan(1.5);
        expect(secondsAt(5.4)).toBeGreaterThan(S.seconds / S.most);
        expect(secondsAt(5.4)).toBeLessThan(secondsAt(S.reach) * 0.6);
        // THE BEAM DRAWN IN IS HALF AS BRIGHT AGAIN where it lands: the
        // same hold with a beam that did not tighten would be that much
        // longer.
        expect(secondsAt(S.reach, 0) / secondsAt(S.reach)).toBeCloseTo(C.torch.focus.gain, 1);
        expect(secondsAt(S.reach, 0)).toBeLessThan(4);
        // And its will says how far along it is, for the ring on it.
        const figure = one(NEAR);
        runFor([figure], moment({ beam: 1 }), S.seconds / 2);
        expect(figure.will).toBeCloseTo(0.5, 2);
        expect(figure.stared).toBe(true);
        expect(figure.state).toBe('coming');
    });

    test('IT TAKES A HOLD: the flashlight on one and nothing held, it is stopped, a hold would burn it, and nothing is worn down', () => {
        const figure = one(NEAR);
        const events = runFor([figure], moment({ beam: S.most, press: false }), S.seconds * 2);
        expect(types(events)).toEqual(['held']);
        expect(figure).toMatchObject({ state: 'coming', will: 1, held: true, stared: false, reached: true, far: false, steps: 0 });
        // Held and then let go part way, what was worn away comes back,
        // WITH THE LIGHT STILL ON IT.
        const half = one(NEAR);
        runFor([half], moment({ beam: 1 }), S.seconds * 0.5);
        expect(half.will).toBeCloseTo(0.5, 2);
        runFor([half], moment({ beam: 1, press: false }), S.recover * 0.2);
        expect(half.will).toBeCloseTo(0.7, 2);
        expect(half).toMatchObject({ stared: false, reached: true, held: true });
    });

    test('PAST ITS REACH THE FLASHLIGHT HOLDS ONE AND DOES NO MORE (`stare.reach`, 2026-12-20), however bright, and one that stands off and knocks is reached wherever it stands', () => {
        const far = one(S.reach + 0.5);
        const events = runFor([far], moment({ beam: S.most }), S.seconds * 2);
        expect(types(events)).toEqual(['held']);
        expect(far).toMatchObject({ state: 'coming', will: 1, held: true, stared: false, reached: false, far: true, steps: 0 });
        // A step inside it, the same hold wears it down, and it is no
        // longer one too far off.
        const near = one(S.reach - 0.5);
        runFor([near], moment({ beam: 1 }), 1);
        expect(near).toMatchObject({ stared: true, reached: true, far: false });
        expect(near.will).toBeLessThan(1);
        // "Too far" is said of one the flashlight is ON: not one in the
        // dark, not one the fire has, and not one that is going.
        const unlit = one(S.reach + 5);
        runFor([unlit], moment({ beam: 0 }), 0.5);
        expect(unlit.far).toBe(false);
        const grazed = one(S.reach + 5);
        runFor([grazed], moment({ beam: 0.6, other: 0.6 }), 0.5);
        expect(grazed.far).toBe(false);
        const going = { ...one(S.reach + 5), state: 'going' };
        runFor([going], moment({ beam: 1 }), 0.5);
        expect(going).toMatchObject({ far: false, reached: false });
        // THE ONE THAT KNOCKS never comes closer, so it is reached from
        // where it stands, or nothing could be done about it at all.
        const caller = { ...one(S.reach + 4, 'caller'), knockAt: 1e9 };
        const went = runFor([caller], moment({ beam: 1 }), S.seconds * C.watch.kinds.caller.will + 0.5);
        expect(types(went)).toEqual(['held', 'burst']);
        expect(caller.state).toBe('waiting');
        expect(caller.far).toBe(false);
        expect(C.watch.caller.from[0]).toBeGreaterThan(S.reach);
        // With no reach in the config, the hold wears one down wherever it is.
        const plain = { ...C, watch: { ...C.watch, stare: { ...S, reach: 0 } } };
        const any = one(30);
        for (let i = 0; i < 60; i++) W.stepWatchers([any], { ...moment({ beam: 1 }), time: i / 60 }, 1 / 60, plain, open);
        expect(any.will).toBeLessThan(1);
    });

    test('AND IT MUST BE WHERE THE BEAM WILL STILL HAVE IT ONCE A HOLD HAS DRAWN THE BEAM IN (`now.drawnOn`): at the edge of the wide beam it is held, and not offered', () => {
        // (The night gives the drawn-in beam's light on it: light.js
        // `focusOf`. Why is tests/nightmare-night, BURNING ONE.)
        const edge = one(NEAR);
        const out = { ...moment({ beam: 2 }), drawnOn: () => 0 };
        const events = runFor([edge], out, S.seconds * 2);
        expect(types(events)).toEqual(['held']);
        expect(edge).toMatchObject({ state: 'coming', will: 1, held: true, beamed: true, stared: false, reached: false, far: false, steps: 0 });
        // With the drawn-in beam on it too, the same hold burns it.
        const on = one(NEAR);
        const went = runFor([on], { ...moment({ beam: 2 }), drawnOn: () => 2 * HOLD }, S.seconds);
        expect(types(went)).toEqual(['held', 'burst']);
        // A night that says nothing of it burns as it did.
        const plain = one(NEAR);
        expect(types(runFor([plain], moment({ beam: 2 }), S.seconds))).toEqual(['held', 'burst']);
    });

    test('IT GOES UP ONCE, where it stands, and says so: what it was, where, how far off, and what did it', () => {
        const figure = one(NEAR);
        const seed = figure.seed;
        const now = moment({ beam: 1 });
        const events = runFor([figure], now, S.seconds + 0.2);
        expect(types(events)).toEqual(['held', 'burst']);
        expect(events[1]).toEqual({
            type: 'burst', id: 0, kind: 'tall', by: 'light', range: NEAR,
            at: [0, C.figure.points.shoulder * figure.size, -NEAR],
            size: figure.size, pose: 'stand', leg: null, seed, away: false,
            // Which carving it was, and how far up a tree (2026-12-23).
            make: 'whole', up: 0
        });
        // Gone, whole again for when it comes, and not a step of it.
        expect(figure).toMatchObject({ state: 'waiting', will: 1, stared: false, reached: false, held: false, turned: false, x: 0, z: -NEAR, steps: 0, returns: 1 });
        // It is back in seconds: `rest`.
        const since = figure.at - now.time;
        expect(since).toBeGreaterThanOrEqual(S.rest[0] - 0.3);
        expect(since).toBeLessThanOrEqual(S.rest[1]);
        // `burstOf` says the same of one a burning stick has set alight,
        // and of one seen from behind.
        const other = { ...one(6, 'small', 3), turned: true, pose: 'reach', leg: 'left' };
        expect(W.burstOf(other, C, 'stick')).toMatchObject({ id: 3, kind: 'small', by: 'stick', range: 6, size: C.watch.kinds.small.size, pose: 'reach', leg: 'left', away: true });
        expect(W.burstOf(other, C).by).toBe('light');
    });

    test('ONLY THE FLASHLIGHT BURNS ONE: not the fire, and not a burning stick lying near', () => {
        // Held by other light alone, for a minute, the action held or not.
        const lit = one(9);
        runFor([lit], moment({ beam: 0, other: 3 }), 60);
        expect(lit).toMatchObject({ will: 1, state: 'coming', held: true, stared: false, reached: false });
        // Held by other light, with the flashlight on it too but not
        // enough to hold it by itself: the flashlight is not what holds it.
        const grazed = one(9);
        runFor([grazed], moment({ beam: 0.6, other: 0.6 }), 60);
        expect(grazed).toMatchObject({ will: 1, state: 'coming', held: true, stared: false, reached: false });
        // But with the flashlight holding it, ALL the light on it counts:
        // one at the fire's edge goes quicker.
        const edge = one(9);
        const events = runFor([edge], moment({ beam: 1, other: 1 }), S.seconds / 2 + 0.1);
        expect(types(events)).toEqual(['held', 'burst']);
        expect(edge.state).toBe('waiting');
    });

    test('OUT OF THE LIGHT IT GETS ITS WILL BACK, so a hold that is not kept up is a hold wasted: but not in a dark it is coming on in', () => {
        const figure = one(NEAR);
        runFor([figure], moment({ beam: 1 }), S.seconds * 0.8);
        expect(figure.will).toBeCloseTo(0.2, 2);
        // THE MOMENT THE FLASHLIGHT IS TAKEN FROM IT (`gap`: its fighting
        // the light, night.js) is no rest. It has what it had.
        runFor([{ ...figure }], moment({ beam: 0, gap: true }), 1);
        const kept = { ...figure };
        runFor([kept], moment({ beam: 0, gap: true }), S.recover * 0.4);
        expect(kept.will).toBeCloseTo(0.2, 2);
        const dark = moment({ beam: 0 });
        runFor([figure], dark, S.recover * 0.4);
        expect(figure.will).toBeCloseTo(0.6, 2);
        expect(figure.stared).toBe(false);
        runFor([figure], dark, S.recover * 0.5);
        expect(figure.will).toBe(1);
        // Quicker to come back than to wear away: it has to be kept up.
        expect(S.recover).toBeLessThan(S.seconds);
    });

    test('with burning off, or with no flashlight to ask about, the light only makes them wait', () => {
        for (const now of [moment({ beam: 2, stare: false }), { ...moment({ beam: 2 }), beamOn: undefined }]) {
            const figure = one(NEAR);
            const events = runFor([figure], now, 30);
            expect(types(events)).toEqual(['held']);
            expect(figure).toMatchObject({ will: 1, state: 'coming', stared: false, reached: false });
        }
    });

    test('DRIVEN BACK AND STILL LIT, NOTHING ABOUT IT MOVES. Let go, it waits, turns, and walks back to the trees a step at a time', () => {
        // (A flare does this to every one of them, and so does the visitor
        // shaking one off: `driveBack`. Until 2026-12-20's evening one the
        // flashlight had worn down went the same way. Those are burned now.)
        const figure = one(NEAR);
        const now = moment({ beam: 1, press: false });
        runFor([figure], now, 0.5);
        expect(W.driveBack([figure, { ...one(20), state: 'waiting' }, { ...one(21), state: 'going' }])).toBe(1);
        expect(figure).toMatchObject({ state: 'going', driven: true, turned: false });
        // (One that is going is not one a hold would burn.)
        runFor([figure], now, 1 / 60);
        expect(figure.reached).toBe(false);
        // Ten more seconds of light: not a twitch. (All that changes is
        // the count of how long the flashlight has been on it.)
        const was = { ...figure };
        expect(runFor([figure], now, 10)).toEqual([]);
        expect(figure.beamedFor).toBeCloseTo(was.beamedFor + 10, 6);
        expect({ ...figure, beamedFor: 0 }).toEqual({ ...was, beamedFor: 0 });
        // The light goes elsewhere.
        const dark = moment({ beam: 0, time: now.time });
        const all = runFor([figure], dark, 40);
        // (Up to its going. What it does when it comes again is below.)
        const events = all.slice(0, types(all).indexOf('gone') + 1);
        expect(types(events).slice(0, 2)).toEqual(['released', 'turned']);
        expect(types(events).filter((type) => type === 'turned')).toHaveLength(1);
        expect(events[1].at).toEqual([0, 0.05, -NEAR]);
        expect(events[1].driven).toBe(true);
        // Then steps, each one away, each no longer than a step, each
        // farther off, each with its place, until it is gone.
        const steps = events.filter((event) => event.type === 'step');
        expect(steps.length).toBeGreaterThanOrEqual(Math.ceil((S.back - NEAR) / C.watch.step));
        let last = NEAR;
        for (const step of steps) {
            expect(step.away).toBe(true);
            const range = Math.hypot(step.at[0], step.at[2]);
            expect(range).toBeGreaterThan(last);
            expect(range - last).toBeLessThanOrEqual(C.watch.step + 1e-9);
            last = range;
        }
        expect(last).toBeGreaterThanOrEqual(S.back);
        expect(types(events)[events.length - 1]).toBe('gone');
        // No breath, no catch, nothing else at all.
        expect([...new Set(types(events))].sort()).toEqual(['gone', 'released', 'step', 'turned']);
        // IT STAYS AWAY LONGER THAN ONE THAT WAS BURNED (`stare.driven`):
        // a flare is spent to buy that.
        const second = one(NEAR);
        W.driveBack([second]);
        const later = moment({ beam: 0 });
        for (let i = 0; i < 60 * 30 && second.state !== 'waiting'; i++) runFor([second], later, 1 / 60);
        expect(second.state).toBe('waiting');
        expect(second.at - later.time).toBeGreaterThanOrEqual(S.driven[0] - 0.05);
        expect(second.at - later.time).toBeLessThanOrEqual(S.driven[1]);
        expect(S.driven[0]).toBeGreaterThan(S.rest[1]);
    });

    test('GONE IS NOT FOR LONG: it comes again in seconds, whole, and from the tree line while another of them is coming', () => {
        const figure = one(NEAR);
        const now = moment({ beam: 1 });
        const events = runFor([figure], now, S.seconds + 0.2);
        expect(types(events)).toContain('burst');
        expect(figure).toMatchObject({ state: 'waiting', returns: 1, will: 1, turned: false, pose: 'stand', leg: null });
        const dark = moment({ beam: 0, time: now.time });
        // Nothing of it until then.
        const until = figure.at;
        expect(until - dark.time).toBeGreaterThan(S.rest[0] - 0.3);
        expect(runFor([figure], dark, until - dark.time - 0.1)).toEqual([]);
        // Another of them is out there by now, and not about to step.
        const other = { ...one(14, 'tall', 1), timer: 5 };
        const back = runFor([figure, other], dark, 0.3);
        expect(types(back)).toEqual(['arrived']);
        // So it begins where any other does: just outside what the
        // flashlight can burn.
        const range = W.rangeOf(figure);
        expect(range).toBeGreaterThanOrEqual(C.watch.from[0]);
        expect(range).toBeLessThanOrEqual(C.watch.from[1]);
        expect(C.watch.from[0]).toBeGreaterThan(S.reach);
        expect(figure).toMatchObject({ state: 'coming', will: 1, returns: 1 });
        // A rest is a breath and no more: twice the quickest burn at the
        // least, and never ten seconds. (It was fourteen to twenty-four,
        // and with the walk in after it that was half of a night with
        // nothing to act on.)
        expect(S.rest[0]).toBeGreaterThan(2 * S.seconds / S.most);
        expect(S.rest[1]).toBeLessThan(10);
    });

    test('A STEP AWAY IS UNDER THE RULE TOO: never onto lit ground, and one that has given up ends no night', () => {
        // Light everywhere past where it stands: it cannot go, and waits.
        const figure = { ...one(12), state: 'going', will: 0 };
        const walled = moment({ lit: (spot) => (Math.hypot(spot.x, spot.z) > 12.05 ? 2 : 0) });
        const events = runFor([figure], walled, 20);
        expect(types(events)).toEqual(['turned']);
        expect([figure.x, figure.z, figure.steps]).toEqual([0, -12, 0]);
        // One that gave up beside the seat walks off, and nobody is caught.
        // (It is between the seat and the fire, so it goes round the fire.)
        const near = { ...one(0.9), state: 'going', will: 0 };
        const out = runFor([near], moment({ beam: 0 }), 5);
        expect(types(out)).not.toContain('caught');
        expect(W.rangeOf(near)).toBeGreaterThan(5);
    });

    test('WITH ITS BACK TO A WALL IT GOES ALONG IT, one way, until it is past: nobody is left standing by the tent all night', () => {
        // The real tent, in the real woods, and one of them stood against
        // each stretch of it, between the tent and the seat.
        const T = woods.tent;
        expect(T).toBeTruthy();
        let tried = 0;
        for (let k = -6; k <= 6; k++) {
            const bearing = Math.atan2(T.x, -T.z) + k * 4 * DEG;
            // As near the tent as a body can stand on this line.
            let range = 0;
            for (let r = 1.3; r < 12 && !range; r += 0.05) {
                if (!W.clearAt(Math.sin(bearing) * (r + 0.05), -Math.cos(bearing) * (r + 0.05), {}, [], C, woods)) range = r;
            }
            if (!range) continue;
            tried += 1;
            const figure = { ...one(range), x: Math.sin(bearing) * range, z: -Math.cos(bearing) * range, state: 'going', will: 0 };
            expect(W.clearAt(figure.x, figure.z, figure, [], C, woods)).toBe(true);
            const now = moment({ beam: 0 });
            const events = [];
            const sides = new Set();
            for (let i = 0; i < 60 * 40 && figure.state === 'going'; i++) {
                for (const event of W.stepWatchers([figure], { ...now, time: i / 60 }, 1 / 60, C, woods)) events.push(event);
                if (figure.lean) sides.add(figure.lean);
            }
            expect(`from ${k * 4} degrees off the tent: ${types(events).pop()}`).toBe(`from ${k * 4} degrees off the tent: gone`);
            // One way round, and never back the way it came.
            expect(sides.size).toBeLessThanOrEqual(1);
            // Never a step nearer, on the way.
            let last = range;
            for (const event of events) {
                if (event.type !== 'step') continue;
                const now = Math.hypot(event.at[0], event.at[2]);
                expect(now).toBeGreaterThan(last - 1e-9);
                expect(Math.hypot(event.at[0] - 0, event.at[2] - 0)).toBeGreaterThan(0);
                last = now;
            }
        }
        expect(tried).toBeGreaterThanOrEqual(5);
        // Every veer is still, just, away. Past them it goes along.
        expect(Math.max(...S.veer)).toBeLessThan(Math.PI / 2);
    });

    test('AND IT KEEPS TO THE SIDE IT TOOK, from step to step: sent the other way by one of them standing there, it does not come back to step to and fro', () => {
        // Against the middle of the tent's near wall, with another of them
        // standing a meter along the wall on the side it would try first,
        // held there by a light of its own.
        const T = woods.tent;
        const bearing = Math.atan2(T.x, -T.z);
        let range = 0;
        for (let r = 1.3; r < 12 && !range; r += 0.05) {
            if (!W.clearAt(Math.sin(bearing) * (r + 0.05), -Math.cos(bearing) * (r + 0.05), {}, [], C, woods)) range = r;
        }
        const out = { x: Math.sin(bearing), z: -Math.cos(bearing) };
        // The side a figure with no lean tries first: the outward line turned by a positive veer.
        const first = { x: -out.z, z: out.x };
        const figure = { ...one(range), x: out.x * range, z: out.z * range, state: 'going', will: 0 };
        const blocker = { ...one(range, 'tall', 1), x: figure.x + first.x, z: figure.z + first.z, held: true };
        const start = { x: figure.x, z: figure.z };
        // It is sent the other way, and where it began is ground it could
        // stand on again: only keeping its side stops it going back there.
        const sent = W.footingAway(figure, [figure, blocker], C, woods);
        expect(sent.lean).toBe(-1);
        expect(W.clearAt(start.x, start.z, {}, [blocker], C, woods)).toBe(true);
        expect(W.footingAway({ ...figure, x: sent.x, z: sent.z, lean: 0 }, [blocker], C, woods)).toMatchObject({ lean: 1 });
        expect(W.footingAway({ ...figure, x: sent.x, z: sent.z, lean: -1 }, [blocker], C, woods)).toMatchObject({ lean: -1 });
        const lit = (spot) => (Math.hypot(spot.x - blocker.x, spot.z - blocker.z) < 0.2 ? 2 : 0);
        const now = moment({ lit });
        const events = [];
        const sides = new Set();
        let back = 0;
        let left = false;
        for (let i = 0; i < 60 * 40 && figure.state === 'going'; i++) {
            for (const event of W.stepWatchers([figure, blocker], { ...now, time: i / 60 }, 1 / 60, C, woods)) events.push(event);
            if (figure.lean) sides.add(figure.lean);
            const from = Math.hypot(figure.x - start.x, figure.z - start.z);
            if (from > 0.5) left = true;
            else if (left) back += 1;
        }
        expect(types(events).pop()).toBe('gone');
        expect([...sides]).toEqual([-1]);
        expect(back).toBe(0);
        // The one standing there never moved: it was lit.
        expect([blocker.x, blocker.z]).toEqual([start.x + first.x, start.z + first.z]);
        // And its side is forgotten once it is gone: it comes again from anywhere.
        expect(figure.lean).toBe(0);
    });

    test('in open ground a step away is straight out, a whole step, and leans to neither side', () => {
        const figure = { ...one(10), state: 'going', will: 0 };
        const footing = W.footingAway(figure, [], C, open);
        expect(footing.x).toBeCloseTo(0, 9);
        expect(footing.z).toBeCloseTo(-10 - C.watch.step, 9);
        expect(footing.lean).toBe(0);
        // Blocked dead ahead by another of them: round it, to one side,
        // and the next step keeps that side first.
        const blocker = { ...one(10 + C.watch.step, 'tall', 1) };
        const round = W.footingAway(figure, [blocker], C, open);
        expect(round.lean).not.toBe(0);
        expect(Math.hypot(round.x, round.z)).toBeGreaterThan(10);
        const kept = W.footingAway({ ...figure, lean: -round.lean }, [blocker], C, open);
        expect(kept.lean).toBe(-round.lean);
        expect(kept.x).toBeCloseTo(-round.x, 9);
    });

    test('and it is in nobody\'s way: the one behind it comes on', () => {
        const going = { ...one(2.6), state: 'going', will: 0, held: false };
        const next = { ...one(2.9, 'tall', 1), x: 2.9, z: 0, timer: 0 };
        expect(W.mayLead(next, [going, next], C.watch)).toBe(true);
        // (Were it still coming, it would lead.)
        expect(W.mayLead(next, [{ ...going, state: 'coming' }, next], C.watch)).toBe(false);
    });
});

describe('THE WOODS ARE NEVER EMPTY FOR LONG (config `watch.lull`, Steve, 2026-12-20)', () => {
    // "On medium difficulty there's too much of a lull between the first
    // figure and the next group. By 11:00pm on the game clock I had only
    // seen one figure." The first was stared down in a few seconds, went
    // off to rest, and the next was most of a minute away.
    const U = C.watch.lull;
    const open = { trunks: [], tent: null };
    const waiting = (id, at, extra = {}) => ({ ...W.createWatcher(id, at, 1 + id), ...extra });
    const out = (id, state = 'coming') => ({ ...W.createWatcher(id, 0, 1 + id), state, x: 0, z: -15, timer: 5 });
    const bearing = (figure) => Math.atan2(figure.x, -figure.z);

    test('the numbers: a few seconds, and a flare\'s quiet is longer than that and shorter than the flare bought', () => {
        expect(U.seconds).toBeGreaterThanOrEqual(3);
        expect(U.seconds).toBeLessThanOrEqual(10);
        // Shorter than the shortest rest, or it would cut nothing short.
        expect(U.seconds).toBeLessThan(C.watch.stare.rest[0]);
        expect(U.flare).toBeGreaterThan(U.seconds * 2);
        expect(C.play.lull).toBe(true);
    });

    test('WITH NOBODY COMING, whoever is due soonest is due in a few seconds', () => {
        const figures = [out(0, 'going'), waiting(1, 50), waiting(2, 80)];
        expect(W.fillLull(figures, 12, C.watch)).toBe(figures[1]);
        expect(figures[1].at).toBeCloseTo(12 + U.seconds, 9);
        // And only that one: the one after keeps its hour.
        expect(figures[2].at).toBe(80);
        // Asked again, there is nothing more to cut.
        expect(W.fillLull(figures, 12.5, C.watch)).toBe(null);
        expect(figures[1].at).toBeCloseTo(12 + U.seconds, 9);
    });

    test('it is the soonest that comes, whichever it is: one resting, or the next of the night\'s', () => {
        // One sent back and resting is due before the next arrival.
        const rested = [waiting(0, 31, { returns: 1 }), waiting(1, 50)];
        expect(W.fillLull(rested, 20, C.watch)).toBe(rested[0]);
        expect(rested.map((figure) => figure.at)).toEqual([20 + U.seconds, 50]);
        // And the next arrival is, when the rest is the longer.
        const late = [waiting(0, 70, { returns: 1 }), waiting(1, 50)];
        expect(W.fillLull(late, 20, C.watch)).toBe(late[1]);
        expect(late.map((figure) => figure.at)).toEqual([70, 20 + U.seconds]);
    });

    test('NOTHING IS CUT SHORT WHILE ONE OF THEM IS COMING, or when the next is that near anyway, or with nobody left', () => {
        const busy = [out(0), waiting(1, 50)];
        expect(W.fillLull(busy, 12, C.watch)).toBe(null);
        expect(busy[1].at).toBe(50);
        const soon = [waiting(1, 12 + U.seconds - 0.5)];
        expect(W.fillLull(soon, 12, C.watch)).toBe(null);
        expect(soon[0].at).toBe(12 + U.seconds - 0.5);
        expect(W.fillLull([], 12, C.watch)).toBe(null);
        expect(W.fillLull([out(0, 'going')], 12, C.watch)).toBe(null);
        // And a config without the rule has none.
        const none = [waiting(1, 50)];
        expect(W.fillLull(none, 12, { ...C.watch, lull: null })).toBe(null);
        expect(none[0].at).toBe(50);
    });

    test('NOBODY IS EVER MADE LATER, over every wait there could be', () => {
        for (let at = 0; at <= 60; at += 0.5) {
            const figures = [waiting(0, at), waiting(1, at + 7)];
            W.fillLull(figures, 20, C.watch);
            expect(figures[0].at).toBeLessThanOrEqual(at);
            expect(figures[0].at).toBe(Math.min(at, 20 + U.seconds));
            expect(figures[1].at).toBe(at + 7);
        }
    });

    describe('in the woods, a moment at a time', () => {
        const moment = (extra = {}) => ({
            time: 0, lightOn: () => 0, beamOn: () => 0, dark: () => true, stepEvery: 1, stopAt: C.figure.reach, rng: seeded(4), ...extra
        });
        const arrivalOf = (figures, now, seconds) => {
            for (let i = 0; i < Math.round(seconds * 60); i++) {
                const time = now.time + i / 60;
                if (W.stepWatchers(figures, { ...now, time }, 1 / 60, C, open).some((event) => event.type === 'arrived')) return time;
            }
            return null;
        };

        test('THE NIGHT HAS TO ASK FOR IT (`now.lull`): asked, the next comes in a few seconds, and unasked at its hour', () => {
            const asked = [waiting(0, 40)];
            const came = arrivalOf(asked, moment({ lull: true, time: 10 }), 40);
            expect(came).toBeGreaterThanOrEqual(10 + U.seconds - 1e-6);
            expect(came).toBeLessThan(10 + U.seconds + 0.1);
            const unasked = [waiting(0, 40)];
            const late = arrivalOf(unasked, moment({ time: 10 }), 40);
            expect(late).toBeGreaterThanOrEqual(40 - 1e-6);
            expect(late).toBeLessThan(40.1);
        });

        test('with one of them coming the next keeps its hour, and has it cut the moment that one gives up', () => {
            const figures = [out(0), waiting(1, 40)];
            const now = moment({ lull: true, time: 10 });
            for (let i = 0; i < 120; i++) W.stepWatchers(figures, { ...now, time: 10 + i / 60 }, 1 / 60, C, open);
            expect(figures[1]).toMatchObject({ state: 'waiting', at: 40 });
            figures[0].state = 'going';
            W.stepWatchers(figures, { ...now, time: 12 }, 1 / 60, C, open);
            expect(figures[1].at).toBeCloseTo(12 + U.seconds, 9);
        });
    });

    describe('AND IT BEGINS WHERE IT CAN BE HEARD: one that comes with nobody else coming begins as near as the first of a night', () => {
        const band = (figure, others, seed) => {
            const spot = W.arrivalFor(figure, [figure, ...others], C, open, seeded(seed), () => 0, () => true);
            return spot && { range: Math.hypot(spot.x, spot.z), bearing: Math.atan2(spot.x, -spot.z) };
        };
        const inBand = (range, [near, far]) => range >= near - 1e-9 && range <= far + 1e-9;

        test('alone, a returning one begins near, and from any side: only the first of a night is put by the view (and with none to go by, behind)', () => {
            let ahead = 0;
            for (let seed = 1; seed <= 40; seed++) {
                const first = band(waiting(0, 0), [], seed);
                expect(inBand(first.range, C.watch.first)).toBe(true);
                expect(turnBetween(first.bearing, Math.PI)).toBeLessThanOrEqual(C.watch.rear + 1e-9);
                // Given the view, it is beside it, wherever that is turned.
                const yaw = seed * 0.7;
                const spot = W.arrivalFor(waiting(0, 0), [], C, open, seeded(seed), () => 0, () => true, null, yaw);
                const off = turnBetween(Math.atan2(spot.x, -spot.z), yaw);
                expect(off).toBeGreaterThanOrEqual(C.watch.beside[0] - 1e-9);
                expect(off).toBeLessThanOrEqual(C.watch.beside[1] + 1e-9);
                // A returning one is not put by the view: it takes any side.
                const back = W.arrivalFor(waiting(0, 0, { returns: 1 }), [], C, open, seeded(seed), () => 0, () => true, null, yaw);
                expect(back).toEqual(W.arrivalFor(waiting(0, 0, { returns: 1 }), [], C, open, seeded(seed), () => 0, () => true));
                const again = band(waiting(0, 0, { returns: 1 }), [], seed);
                expect(inBand(again.range, C.watch.first)).toBe(true);
                if (Math.abs(again.bearing) < Math.PI / 2) ahead += 1;
            }
            expect(ahead).toBeGreaterThan(5);
        });

        test('the next of a night\'s does too, when the one before it has given up and is walking off or resting', () => {
            for (let seed = 1; seed <= 20; seed++) {
                expect(inBand(band(waiting(1, 0), [out(0, 'going')], seed).range, C.watch.first)).toBe(true);
                expect(inBand(band(waiting(1, 0), [waiting(0, 90, { returns: 1 })], seed).range, C.watch.first)).toBe(true);
            }
        });

        test('WITH ANOTHER COMING it begins far out, as it always did: nobody is put down where it can already be seen', () => {
            for (let seed = 1; seed <= 20; seed++) {
                expect(inBand(band(waiting(1, 0), [out(0)], seed).range, C.watch.from)).toBe(true);
                expect(inBand(band(waiting(0, 0, { returns: 2 }), [out(1)], seed).range, C.watch.from)).toBe(true);
            }
            // (The two bands did not meet, and these checks told them
            // apart. From 2026-12-20's evening every one of them begins
            // just outside what the flashlight can burn, alone or not, so
            // the one band lies inside the other and what is held is that
            // each is in its own.)
            expect(C.watch.first[0]).toBeGreaterThanOrEqual(C.watch.from[0]);
            expect(C.watch.first[1]).toBeLessThanOrEqual(C.watch.from[1]);
            expect(C.watch.from[0]).toBeGreaterThan(C.watch.stare.reach);
        });

        test('and one that stands off and knocks stands where it always did, alone or not', () => {
            for (let seed = 1; seed <= 20; seed++) {
                for (const others of [[], [out(1)]]) {
                    const spot = band({ ...W.createWatcher(5, 0, 6, 'caller') }, others, seed);
                    if (spot) expect(inBand(spot.range, C.watch.caller.from)).toBe(true);
                }
            }
        });
    });

    test('OVER WHOLE NIGHTS: with the light answering each of them, the woods are not left empty, and without the rule they are', () => {
        /** A visitor who turns to whoever is coming and nearest, once it
         *  is near enough for the flashlight to burn (`stare.reach`), and
         *  holds the action on it until it has gone up. (A light kept on
         *  one from farther off holds it there all night and burns
         *  nobody, so the woods would never be empty at all.) */
        const answerer = () => {
            const view = { yaw: 0, pitch: 0.02 };
            let target = null;
            const visitor = () => {
                const want = target ? bearing(target) : 0;
                const turnTo = Math.atan2(Math.sin(want - view.yaw), Math.cos(want - view.yaw));
                view.yaw += Math.max(-0.06, Math.min(0.06, turnTo));
                return { yaw: view.yaw, pitch: view.pitch, act: Boolean(target) };
            };
            visitor.watch = (night) => {
                target = null;
                for (const figure of night.figures) {
                    if (figure.state !== 'coming' || W.rangeOf(figure) > C.watch.stare.reach) continue;
                    if (!target || W.rangeOf(figure) < W.rangeOf(target)) target = figure;
                }
            };
            return visitor;
        };
        /** The longest stretch, in the first two minutes of a night's dark,
         *  with none of them coming and inside twenty-four meters. */
        const emptiest = (config, seed) => {
            let longest = 0;
            let since = null;
            const visitor = answerer();
            runNight(seed, 125, (night) => {
                visitor.watch(night);
                if (night.phase !== 'dark' || night.darkTime < 3) return;
                const near = night.figures.some((figure) => figure.state === 'coming' && W.rangeOf(figure) < 24);
                if (near) since = null;
                else {
                    if (since === null) since = night.darkTime;
                    longest = Math.max(longest, night.darkTime - since);
                }
            }, { config, level: 'medium', fuel: 0.9, visitor });
            return longest;
        };
        const OFF = { ...CAST, play: { ...CAST.play, lull: false } };
        // (Nineteen to twenty-six seconds without the rule and six to
        // eight with it, while one that had gone was gone a quarter of a
        // minute. It is back in five to nine seconds now, so the rule
        // has less to do: it is what keeps the worst of those to four.)
        for (const seed of [5, 13]) {
            const without = emptiest(OFF, seed);
            const withIt = emptiest(CAST, seed);
            expect(without).toBeGreaterThan(withIt + 0.5);
            expect(without).toBeLessThanOrEqual(C.watch.stare.rest[1] + 0.1);
            expect(withIt).toBeLessThanOrEqual(U.seconds + 0.1);
            expect(withIt).toBeGreaterThanOrEqual(U.seconds - 0.5);
        }
    });
});

describe('THEY ARE NOT ALL ALIKE (config `watch.kinds`)', () => {
    const S = C.watch.stare;
    const K = C.watch.kinds;
    const open = { trunks: [], tent: null };
    const one = (range, kind, id = 0, extra = {}) => ({
        ...W.createWatcher(id, 0, 1 + id, kind), state: 'coming', x: 0, z: -range, timer: 0, size: K[kind].size, ...extra
    });
    // (The action is held on whatever the flashlight is on: a hold is
    // what burns one. tests above, BURNING ONE.)
    const moment = ({ beam = 0, time = 0, lit = null, seed = 4 } = {}) => ({
        time, lightOn: (spot) => (lit ? lit(spot) : beam) * HOLD, beamOn: () => beam * HOLD,
        dark: (level) => level < HOLD, stare: true, press: true, stepEvery: 1, stopAt: C.figure.reach, rng: seeded(seed)
    });
    const runFor = (figures, now, seconds) => {
        const events = [];
        const ticks = Math.round(seconds * 60);
        for (let i = 0; i < ticks; i++) events.push(...W.stepWatchers(figures, { ...now, time: now.time + i / 60 }, 1 / 60, C, open));
        now.time += ticks / 60;
        return events;
    };

    test('four kinds, and a thing it does not know is a tall one', () => {
        expect(Object.keys(K).sort()).toEqual(['caller', 'giant', 'small', 'tall']);
        // (A tall one is a seventh taller than it was, 2026-12-20: three
        // meters and a little, for "the figures look too small".)
        expect(K.tall).toEqual({ size: 1.15, pace: 1, will: 1, nerve: 1 });
        expect(C.figure.height * K.tall.size).toBeGreaterThan(3);
        expect(W.kindOf({ kind: 'small' }, C.watch)).toBe(K.small);
        expect(W.kindOf({ kind: 'giant' }, C.watch)).toBe(K.giant);
        expect(W.kindOf({ kind: 'ghost' }, C.watch)).toBe(K.tall);
        expect(W.kindOf({}, C.watch)).toBe(K.tall);
        expect(W.createWatcher(3, 9, 1).kind).toBe('tall');
        expect(W.createWatcher(3, 9, 1, 'small').kind).toBe('small');
        // Every level's cast is as long as its arrivals, of these kinds,
        // begins with a tall one (the lesson's), and is mostly the ones
        // that walk in at full height.
        for (const [name, level] of Object.entries(BASE.levels)) {
            expect(`${name}: ${level.cast.length}`).toBe(`${name}: ${level.arrivals.length}`);
            for (const kind of level.cast) expect(Object.keys(K)).toContain(kind);
            expect(level.cast[0]).toBe('tall');
            expect(level.cast.filter((kind) => kind === 'tall' || kind === 'giant').length).toBeGreaterThanOrEqual(level.cast.length / 2);
            expect(level.cast).toContain('caller');
            // (Easy has four of them and no small one, 2026-12-20: fewer,
            // and each one nearer.)
            expect(`${name}: ${level.cast.includes('small')}`).toBe(`${name}: ${name !== 'easy'}`);
        }
    });

    test('THE TALLEST IS ONE, AND LATE (2026-12-19): every night has exactly one, in its last act, in a tall one\'s place', () => {
        // The casts with a tall one where it is now. (They are shorter
        // than they were, 2026-12-20: four, five and seven.)
        const before = {
            easy: ['tall', 'tall', 'caller', 'tall'],
            medium: ['tall', 'tall', 'small', 'caller', 'tall', 'tall'],
            hard: ['tall', 'tall', 'small', 'caller', 'tall', 'tall', 'small']
        };
        for (const [name, level] of Object.entries(BASE.levels)) {
            const giants = level.cast.map((kind, i) => (kind === 'giant' ? i : -1)).filter((i) => i >= 0);
            expect(`${name}: ${giants.length}`).toBe(`${name}: 1`);
            // IT ADDS NOBODY: the same arrivals, at the same times, and a
            // tall one's place taken.
            expect(level.cast.map((kind) => (kind === 'giant' ? 'tall' : kind))).toEqual(before[name]);
            // The last tall one of the night, well into its last act, with
            // time left to walk in before the morning.
            expect(giants[0]).toBe(before[name].lastIndexOf('tall'));
            const last = (level.dark - BASE.arc.dawn) * BASE.arc.acts[1];
            expect(level.arrivals[giants[0]]).toBeGreaterThan(last);
            expect(level.dark - level.arrivals[giants[0]]).toBeGreaterThan(60);
        }
    });

    test('IT IS A THIRD TALLER AGAIN, AND MEASURED WHERE IT IS: its face is over three meters up, and looked up at from the seat', () => {
        // (Than a tall one, which is itself taller than it was: four meters.)
        expect(K.giant.size / K.tall.size).toBeGreaterThanOrEqual(1.25);
        expect(K.giant.size / K.tall.size).toBeLessThanOrEqual(1.4);
        expect(C.figure.height * K.giant.size).toBeGreaterThan(3.9);
        // IT DOES NOT RUN. Something that size coming slowly is the fright.
        expect(K.giant.runs).toBe(false);
        const at = { x: 3, z: -10 };
        const tall = L.figurePoints({ ...at, size: 1 }, C);
        const giant = L.figurePoints({ ...at, size: K.giant.size }, C);
        expect(giant).toHaveLength(tall.length);
        for (let i = 0; i < tall.length; i++) expect(giant[i].y).toBeCloseTo(tall[i].y * K.giant.size, 9);
        expect(giant[0].y).toBeGreaterThan(3);
        // A BEAM ON A TALL ONE'S FACE IS ON ITS CHEST: at six meters, the
        // light square on where a tall one's head would be holds it, by its
        // body, and a light over a tall one's head has still got it.
        const up = (y, range) => Math.atan2(y - C.seat.eyeHeight, range);
        const lit = (pitch) => L.lightFrom({ yaw: 0, pitch, torch: true, fuel: 0 }, C);
        const figure = { x: 0, z: -6, size: K.giant.size };
        expect(L.figureLightWith(figure, lit(up(C.figure.points.head, 6)), C)).toBeGreaterThan(HOLD);
        expect(L.figureLightWith(figure, lit(up(C.figure.points.head * K.giant.size, 6)), C)).toBeGreaterThan(HOLD);
        // Its face is found well above where a tall one's is.
        expect(up(C.figure.points.head * K.giant.size, 6) - up(C.figure.points.head, 6)).toBeGreaterThan(5 * Math.PI / 180);
    });

    test('IT IS SLOW, AND TAKES A LONGER HOLD THAN ANY OF THEM: fewer steps in the same dark, and half as long again to burn', () => {
        const stepsOf = (kind) => runFor([one(40, kind)], moment(), 12).filter((event) => event.type === 'step');
        const tall = stepsOf('tall');
        const giant = stepsOf('giant');
        expect(giant.length).toBeLessThan(tall.length);
        expect(giant.length).toBeGreaterThanOrEqual(Math.floor(tall.length / K.giant.pace) - 1);
        expect(giant.length).toBeLessThanOrEqual(Math.ceil(tall.length / K.giant.pace) + 1);
        // Each of its steps says whose it is, which is what it is heard by.
        for (const event of giant) expect(event.kind).toBe('giant');
        // Its step is the same length: it is slower, not longer of leg.
        const walked = one(40, 'giant');
        const taken = runFor([walked], moment(), 12).filter((event) => event.type === 'step').length;
        expect(40 - W.rangeOf(walked)).toBeCloseTo(taken * C.watch.step, 6);

        const timeFor = (kind) => {
            const figure = one(8, kind);
            const now = moment({ beam: 1 });
            for (let i = 1; i <= 60 * 30; i++) {
                W.stepWatchers([figure], { ...now, time: i / 60 }, 1 / 60, C, open);
                if (figure.state === 'waiting') return i / 60;
            }
            return Infinity;
        };
        expect(timeFor('giant')).toBeCloseTo(S.seconds * K.giant.will, 1);
        expect(timeFor('giant')).toBeGreaterThan(timeFor('tall') * 1.4);
        for (const kind of ['tall', 'small', 'caller']) expect(K.giant.will).toBeGreaterThan(K[kind].will);
        // It is not made bolder as well: caught by the light it waits as
        // long as a tall one does.
        expect(K.giant.nerve).toBe(K.tall.nerve);
        // And it is stopped by light like every one of them: held, it does
        // not take a step.
        const held = one(12, 'giant');
        expect(runFor([held], moment({ beam: 1 }), 4).filter((event) => event.type === 'step')).toHaveLength(0);
        expect(W.rangeOf(held)).toBe(12);
    });

    test('A SMALL ONE IS QUICK: twice the steps of a tall one in the same dark', () => {
        const tall = one(40, 'tall');
        const small = one(40, 'small');
        const stepsOf = (figure) => runFor([figure], moment(), 10).filter((event) => event.type === 'step').length;
        const a = stepsOf(tall);
        const b = stepsOf(small);
        expect(a).toBeGreaterThanOrEqual(9);
        expect(a).toBeLessThanOrEqual(11);
        expect(b).toBeGreaterThanOrEqual(a * 2 - 2);
        expect(b).toBeLessThanOrEqual(a * 2 + 2);
        // Its step is the same length: it is quicker, not longer of leg.
        expect(40 - W.rangeOf(small)).toBeCloseTo(b * C.watch.step, 6);
    });

    test('AND IT GOES UP AT A TOUCH: it has a third of a tall one\'s will, and half its nerve', () => {
        const timeFor = (kind) => {
            const figure = one(8, kind);
            const now = moment({ beam: 1 });
            for (let i = 1; i <= 60 * 20; i++) {
                W.stepWatchers([figure], { ...now, time: i / 60 }, 1 / 60, C, open);
                if (figure.state === 'waiting') return i / 60;
            }
            return Infinity;
        };
        expect(timeFor('small')).toBeCloseTo(S.seconds * K.small.will, 1);
        expect(timeFor('small')).toBeLessThan(timeFor('tall') * 0.4);
        expect(timeFor('caller')).toBeCloseTo(S.seconds * K.caller.will, 1);
        // The wait after the light lands, for the same draw.
        const waitOf = (kind) => {
            const figure = one(20, kind);
            W.stepWatchers([figure], moment({ beam: 1, seed: 9 }), 1 / 60, C, open);
            return figure.nerve;
        };
        expect(waitOf('small')).toBeCloseTo(waitOf('tall') * K.small.nerve, 9);
        expect(K.small.nerve).toBeLessThan(1);
    });

    test('it is small: its head and shoulders are measured where they are', () => {
        const at = { x: 3, z: -10 };
        const tall = L.figurePoints({ ...at, size: 1 }, C);
        const small = L.figurePoints({ ...at, size: K.small.size }, C);
        const plain = L.figurePoints(at, C);
        expect(plain).toEqual(tall);
        for (let i = 0; i < tall.length; i++) {
            expect(small[i].y).toBeCloseTo(tall[i].y * K.small.size, 9);
            // About the same spot on the ground, narrower.
            expect(Math.hypot(small[i].x - at.x, small[i].z - at.z)).toBeCloseTo(Math.hypot(tall[i].x - at.x, tall[i].z - at.z) * K.small.size, 9);
        }
        // (Two meters now, 2026-12-20. It was a child's height, and at
        // any distance a child's height was a mark on the screen.)
        expect(K.small.size).toBeLessThan(0.8);
        expect(K.small.size).toBeGreaterThanOrEqual(0.7);
        expect(K.small.size).toBeLessThan(K.tall.size * 0.7);
    });

    describe('THE ONE THAT STANDS OFF AND KNOCKS (config `watch.caller`)', () => {
        const A = C.watch.caller;
        /** A caller that has just arrived, 23 meters out to the right. */
        const caller = (extra = {}) => ({ ...one(23, 'caller', 9, { pose: A.pose, knockAt: A.first }), x: 23, z: 0, ...extra });

        test('IT NEVER COMES ANY CLOSER, in the dark, for as long as the night is', () => {
            const figure = caller();
            const events = runFor([figure], moment(), 120);
            expect([figure.x, figure.z, figure.steps, figure.pose]).toEqual([23, 0, 0, A.pose]);
            expect(new Set(events.map((event) => event.type))).toEqual(new Set(['call']));
        });

        test('it knocks a few seconds after it arrives and every ten seconds or so after, from where it stands, at head height', () => {
            const figure = caller();
            const now = moment();
            const at = [];
            for (let i = 0; i < 60 * 120; i++) {
                const time = i / 60;
                for (const event of W.stepWatchers([figure], { ...now, time }, 1 / 60, C, open)) {
                    expect(event).toMatchObject({ type: 'call', id: 9, kind: 'caller', at: [23, A.height, 0] });
                    at.push(time);
                }
            }
            expect(at[0]).toBeCloseTo(A.first, 1);
            expect(at.length).toBeGreaterThanOrEqual(Math.floor((120 - A.first) / A.every[1]));
            for (let i = 1; i < at.length; i++) {
                expect(at[i] - at[i - 1]).toBeGreaterThanOrEqual(A.every[0] - 0.02);
                expect(at[i] - at[i - 1]).toBeLessThanOrEqual(A.every[1] + 0.02);
            }
            // And an arrival sets its first knock by the night's clock.
            const fresh = W.createWatcher(2, 50, 3, 'caller');
            const events = W.stepWatchers([fresh], moment({ time: 50 }), 1 / 60, C, open);
            expect(events.map((event) => event.type)).toEqual(['arrived']);
            expect(fresh.knockAt).toBeCloseTo(50 + A.first, 9);
            expect(fresh.pose).toBe(A.pose);
        });

        test('THE LIGHT SILENCES IT: lit, it does not knock, and it waits out its nerve after', () => {
            const figure = caller();
            const lit = moment({ beam: 0, lit: () => 2 });
            expect(runFor([figure], lit, 40).map((event) => event.type)).toEqual(['held']);
            // Let go, it is quiet a while longer, and then at once.
            const dark = moment({ time: lit.time });
            const wait = figure.nerve;
            expect(wait).toBeGreaterThan(0);
            const events = runFor([figure], dark, wait + 0.2);
            expect(events.map((event) => event.type)).toEqual(['released', 'call']);
        });

        test('A KNOCK HURRIES THE OTHERS: each one coming and free loses its wait and steps within a moment', () => {
            const figure = caller({ knockAt: 0 });
            const waiting = one(30, 'tall', 1, { nerve: 5, timer: 0.9 });
            const slow = one(31, 'small', 2, { x: 5, timer: 0.9 });
            const lit = one(12, 'tall', 3, { held: true, nerve: 4, timer: 0.9 });
            const leaving = one(14, 'tall', 4, { state: 'going', nerve: 2, timer: 0.9 });
            const other = one(24, 'caller', 5, { x: -24, z: 0, nerve: 3, knockAt: 99 });
            const all = [figure, waiting, slow, lit, leaving, other];
            const was = all.map((one) => [one.x, one.z]);
            // The light is on `lit`, and on nobody else.
            const now = moment({ lit: (spot) => (spot.z === -12 ? 2 : 0) });
            const events = W.stepWatchers(all, now, 1 / 60, C, open);
            expect(events.map((event) => event.type)).toEqual(['call']);
            // A KNOCK MOVES NOBODY. Every step is still each one's own.
            expect(all.map((one) => [one.x, one.z])).toEqual(was);
            for (const hurried of [waiting, slow]) {
                expect(hurried.nerve).toBe(0);
                // (Less the one moment that has gone by since.)
                expect(hurried.timer).toBeGreaterThanOrEqual(A.hurry[0] - 1 / 60 - 1e-9);
                expect(hurried.timer).toBeLessThanOrEqual(A.hurry[1]);
                expect(hurried.timer).toBeLessThan(0.9);
            }
            // Not one in the light, one that has given up, or another caller.
            expect(lit.nerve).toBe(4);
            expect(lit.timer).toBe(0.9);
            // (Its own wait went on by this one moment, and no more.)
            expect(leaving.nerve).toBeCloseTo(2 - 1 / 60, 9);
            expect(leaving.timer).toBe(0.9);
            expect(other.nerve).toBeCloseTo(3 - 1 / 60, 9);
            // One about to step anyway is not made to wait longer.
            const soon = one(30, 'tall', 6, { timer: 0.05 });
            W.stepWatchers([caller({ knockAt: 0 }), soon], moment(), 1 / 60, C, open);
            expect(soon.timer).toBeCloseTo(0.05 - 1 / 60, 9);
            // A hurry is well under a step's own time, even late at night.
            expect(A.hurry[1]).toBeLessThan(1);
        });

        test('AND IT CAN BE BURNED LIKE ANY OF THEM: found and held on it goes up, and comes again to stand off somewhere else', () => {
            const figure = caller();
            const now = moment({ beam: 1 });
            const burned = runFor([figure], now, S.seconds * K.caller.will + 0.3);
            expect(burned.map((event) => event.type)).toEqual(['held', 'burst']);
            expect(burned[1]).toMatchObject({ kind: 'caller', by: 'light' });
            const dark = moment({ time: now.time });
            const all = runFor([figure], dark, 30);
            const kinds = all.map((event) => event.type);
            // From going up until it is back, there is nothing of it.
            expect(kinds[0]).toBe('arrived');
            // And then it is knocking again.
            expect(kinds.slice(1)).toContain('call');
            // Back in its own band, not out where the rest begin.
            expect(W.rangeOf(figure)).toBeGreaterThanOrEqual(A.from[0]);
            expect(W.rangeOf(figure)).toBeLessThanOrEqual(A.from[1]);
            expect(figure.returns).toBe(1);
            // It stands where the flashlight reaches it and the fire never does.
            expect(A.from[1]).toBeLessThan(L.holdRange(C));
            expect(A.from[0]).toBeGreaterThan(C.fire.circle.most + 5);
            expect(A.from[1]).toBeLessThan(S.back);
        });
    });
});

describe('THE MOST OF THEM THERE CAN BE AT ONCE (`mostOf`, 2026-12-20, evening)', () => {
    // An hour brings a pack now, or a pair, over and above a night's own.
    // Whatever is drawn once for each of them (the fire on one that burns,
    // pyreview.js) is given room for this many, and a count that came up
    // short would leave the last of them burning with nothing drawn.
    test('every one of a night\'s own, the largest pack and a pair, on whichever level has the most', () => {
        const levels = Object.values(BASE.levels);
        const want = Math.max(...levels.map((level) => level.arrivals.length + Math.max(BASE.scare.pack.count, level.pack) + 2));
        expect(W.mostOf(BASE)).toBe(want);
        // More than the nights' own alone, on every level.
        for (const level of levels) expect(W.mostOf(BASE)).toBeGreaterThanOrEqual(level.arrivals.length + level.pack + 2);
        // A level given a longer night or a larger pack is counted.
        const more = { ...BASE, levels: { ...BASE.levels, hard: { ...BASE.levels.hard, pack: 9 } } };
        expect(W.mostOf(more)).toBe(BASE.levels.hard.arrivals.length + 9 + 2);
        const longer = { ...BASE, levels: { ...BASE.levels, easy: { ...BASE.levels.easy, arrivals: Array.from({ length: 20 }, (_, i) => i) } } };
        expect(W.mostOf(longer)).toBe(20 + Math.max(BASE.scare.pack.count, BASE.levels.easy.pack) + 2);
        // With no pieces in the config at all, it is the night's own.
        const bare = { ...BASE, scare: undefined, levels: { one: { arrivals: [1, 2, 3] } } };
        expect(W.mostOf(bare)).toBe(3);
    });

    test('AND IT IS NEVER PASSED, over whole nights with every piece of the fright on, on every level', () => {
        const most = W.mostOf(BASE);
        for (const level of Object.keys(BASE.levels)) {
            let peak = 0;
            const night = N.createNight(BASE, level, { seed: 31, lesson: false });
            const visitor = sweeper(5);
            for (let i = 0; i < 60 * BASE.levels[level].dark && night.phase !== 'won' && night.phase !== 'lost'; i++) {
                const input = visitor(night.time);
                if (night.grab) input.act = i % 10 < 5;
                N.stepNight(night, input, BASE, woods);
                if (night.figures.length > peak) peak = night.figures.length;
            }
            expect(peak).toBeGreaterThan(BASE.levels[level].arrivals.length / 2);
            expect(peak).toBeLessThanOrEqual(most);
        }
    });
});

describe('LOOKING ROUND A TRUNK (TASKS N8, config `watch.lean`)', () => {
    /** Straight ahead of the seat, ten meters off, with a trunk by it. */
    const spot = { x: 0, z: -10 };
    const by = (x, z, radius = 0.25) => ({ trunks: [{ x, z, radius }], tent: null });

    test('only with a trunk between it and the seat, close, and nearly in its way: and it leans to the clearer side', () => {
        const { near, beside } = C.watch.lean;
        // It faces +z here, so its own left is +x. A trunk a little to its
        // left is looked round to the right, and the other way about.
        expect(W.leanFor(spot, C, by(0.1, -9))).toBe('leanRight');
        expect(W.leanFor(spot, C, by(-0.1, -9))).toBe('lean');
        // Behind it, too far ahead, too far aside, or not there at all.
        expect(W.leanFor(spot, C, by(0, -11))).toBe(null);
        expect(W.leanFor(spot, C, by(0, -10 + near + 0.05))).toBe(null);
        expect(W.leanFor(spot, C, by(0.25 + beside + 0.02, -9))).toBe(null);
        expect(W.leanFor(spot, C, by(0.25 + beside - 0.02, -9))).toBe('leanRight');
        expect(W.leanFor(spot, C, { trunks: [], tent: null })).toBe(null);
        // With two, it is the nearest it looks round.
        expect(W.leanFor(spot, C, { trunks: [{ x: 0.1, z: -8.6, radius: 0.25 }, { x: -0.1, z: -9.3, radius: 0.25 }], tent: null })).toBe('lean');
        // Where a trunk gives no cover there is nothing to hide behind.
        expect(W.leanFor(spot, { ...C, torch: { ...C.torch, cover: false } }, by(0.1, -9))).toBe(null);
    });

    test('the side it leans to is the side its head comes out on', () => {
        for (const [x, pose] of [[0.16, 'leanRight'], [-0.16, 'lean']]) {
            const trunk = by(x, -9).trunks[0];
            expect(W.leanFor(spot, C, by(x, -9))).toBe(pose);
            const off = (name) => Math.abs(L.figurePoints({ ...spot, pose: name }, C)[0].x - trunk.x);
            expect(off(pose)).toBeGreaterThan(off('stand') + 0.2);
        }
    });

    test('OVER WHOLE NIGHTS it happens, only behind a trunk, never into light, and it comes out from behind it as it comes on', () => {
        // THESE ARE NIGHTS WHOSE FIGURES BEGIN AS FAR OUT AS THEY USED TO
        // (2026-12-20, evening). They begin just outside what the
        // flashlight can burn now, which is the edge of the clearing, and
        // there are few trunks that near to be behind: a probe of whole
        // played nights counted none to five leaning steps in each. The
        // rule is the same rule, and it is asked here of nights that have
        // the trunks for it.
        const DEEP = { ...CAST, watch: { ...CAST.watch, first: [14, 20], from: [16, 24] } };
        let leans = 0;
        let after = 0;
        for (const seed of SEEDS) {
            runNight(seed, 150, (night, input, events, before) => {
                for (const event of events) {
                    if (event.type !== 'step') continue;
                    const was = before.find((figure) => figure.id === event.id);
                    const now = night.figures.find((figure) => figure.id === event.id);
                    if (!now) continue;
                    if (/^lean/.test(now.pose)) {
                        leans += 1;
                        expect(W.leanFor(now, CAST, woods)).toBe(now.pose);
                        // Asked of it where it leans, by the rule.
                        expect(lightOn(night, input, now)).toBeLessThan(HOLD);
                    } else if (/^lean/.test(was.pose)) {
                        after += 1;
                        // Out from behind it, as it is at that distance
                        // (or stopped short or standing, where that would
                        // bend it into light). IT HAS FACED THE SEAT, having
                        // looked round a trunk at it, so however far off
                        // this is, it is not found with its back turned
                        // (2026-12-23). It may be pointing, or on all fours.
                        expect(now.noticed).toBe(true);
                        const band = W.bandAt(W.rangeOf(now), CAST.watch, true);
                        expect(band.far).toBeUndefined();
                        expect([...band.of, ...band.else, 'stand', 'reach', ...CAST.watch.reachAs, 'point', 'pointRight', ...CAST.watch.crawl.as]).toContain(now.pose);
                    }
                }
            }, { config: DEEP, fuel: 0.6 });
        }
        expect(leans).toBeGreaterThan(5);
        expect(after).toBeGreaterThan(3);
    });

    test('IF LEANING OUT WOULD PUT IT IN THE LIGHT IT STANDS STRAIGHT INSTEAD, and still takes its step', () => {
const round = by(0.1, -8);
        const stepTo = (lit) => {
            const figure = { ...W.createWatcher(1, 0, 11), state: 'coming', x: 0, z: -9.4, timer: 0, nerve: 0 };
            const asked = [];
            const events = [];
            for (let i = 0; i < 30 && figure.steps === 0; i++) {
                events.push(...W.stepWatchers([figure], {
                    time: i / 60, stepEvery: 0.1, stopAt: C.figure.reach, rng: seeded(4), lean: true,
                    lightOn: (one) => { asked.push(one.pose); return lit && /^lean/.test(one.pose) ? HOLD * 2 : 0; },
                    dark: (level) => level < HOLD
                }, 1 / 60, C, round));
            }
            return { figure, asked, stepped: events.some((event) => event.type === 'step') };
        };
        const free = stepTo(false);
        expect(free.stepped).toBe(true);
        expect(free.figure.pose).toBe('leanRight');
        const caught = stepTo(true);
        expect(caught.asked).toContain('leanRight');
        expect(caught.stepped).toBe(true);
        expect(caught.figure.pose).not.toMatch(/^lean/);
    });

    test('?lean=off: nobody does', () => {
        const off = { ...CAST, play: { ...CAST.play, lean: false } };
        for (const seed of SEEDS.slice(0, 3)) {
            runNight(seed, 100, (night) => {
                for (const figure of night.figures) expect(figure.pose).not.toMatch(/^lean/);
            }, { config: off, fuel: 0.6 });
        }
    });
});

describe('EYES IN THE DARK, over whole nights (TASKS N8)', () => {
    test('THEY MEAN ONE THING: it can still step. None for one that is held, gone, or has turned its back', () => {
        let shone = 0;
        let wrong = 0;
        for (const seed of SEEDS) {
            const held = {};
            runNight(seed, 100, (night, input) => {
                // (With one of them in the visitor's face the night stands
                // still, eyes and all, and what is drawn is that face.)
                if (night.grab) return;
                for (const figure of night.figures) {
                    const bright = lightOn(night, input, figure) >= HOLD;
                    // They go out over a moment, so it is asked once the
                    // light has been on it a half second.
                    held[figure.id] = bright ? (held[figure.id] || 0) + 1 / 60 : 0;
                    if (figure.shine > 0.02) {
                        shone += 1;
                        if (held[figure.id] > 0.6 || figure.state === 'waiting') wrong += 1;
                    }
                }
            }, { config: CAST, fuel: 0.6 });
        }
        expect(shone).toBeGreaterThan(500);
        expect(wrong).toBe(0);
    });

    test('ONE THAT HAS TURNED TO GO HAS NONE TO SHOW, and they come back when it does', () => {
        const figure = { ...W.createWatcher(1, 0, 11), state: 'coming', x: 0, z: -9.4, timer: 1e9, nerve: 1e9 };
        const step = () => {
            for (let i = 0; i < 60; i++) {
                W.stepWatchers([figure], {
                    time: i / 60, stepEvery: 1e9, stopAt: C.figure.reach, rng: seeded(4), shineOn: () => 0.8,
                    lightOn: () => HOLD / 2, dark: (level) => level < HOLD
                }, 1 / 60, C, { trunks: [], tent: null });
            }
            return figure.shine;
        };
        expect(step()).toBeCloseTo(0.8, 2);
        figure.turned = true;
        expect(step()).toBeLessThan(0.01);
        figure.turned = false;
        expect(step()).toBeCloseTo(0.8, 2);
    });

    test('they come up and go out, and never blink: no more than a few hundredths in a frame', () => {
        let most = 0;
        runNight(29, 100, (night, input, events, before) => {
            for (const figure of night.figures) {
                const was = before.find((one) => one.id === figure.id);
                if (was && was.state === figure.state) most = Math.max(most, Math.abs(figure.shine - was.shine));
            }
        }, { config: CAST, fuel: 0.6 });
        expect(most).toBeGreaterThan(0.01);
        expect(most).toBeLessThan(0.15);
    });

    test('?shine=off: none, and the night is otherwise the same night', () => {
        const off = { ...CAST, play: { ...CAST.play, shine: false } };
        const places = (config) => {
            const list = [];
            const night = runNight(47, 60, (one, input, events) => { for (const event of events) if (event.type === 'step') list.push([event.id, event.x, event.z]); }, { config });
            return { list, shine: night.figures.map((figure) => figure.shine) };
        };
        const without = places(off);
        expect(without.shine.every((level) => level === 0)).toBe(true);
        expect(without.list.length).toBeGreaterThan(10);
        expect(without.list).toEqual(places(CAST).list);
    });
});

// Steve, 2026-12-23: "the figures still aren't scary enough". Six things
// were built on how they look and how they are found. What each LOOKS like
// is in tests/nightmare-carving. Here is when a night has one of them so:
// pointing, on all fours, and up a tree.
describe('HOW THEY ARE FOUND (2026-12-23): pointing past the visitor, on all fours, and up a tree', () => {
    const P = C.watch.point;
    const R = C.watch.crawl;
    const B = C.watch.climb;
    const open = { trunks: [], tent: null };
    const coming = (id, bearing, range, extra = {}) => ({
        ...W.createWatcher(id, 0, 1 + id), state: 'coming', ...pointAt(bearing * DEG, range), size: C.watch.kinds.tall.size, timer: 99, ...extra
    });
    const dark = { time: 0, lightOn: () => 0, dark: (level) => level < HOLD, stepEvery: 1, stopAt: 1.2, rng: seeded(4) };

    describe('IT POINTS, AND IT IS TRUE (`watch.point`)', () => {
        const at = pointAt(0, 8);
        const me = () => coming(0, 0, 8);

        test('one stepping to a place in its band points when another is coming, free, close, and BEHIND whoever is looking at this one', () => {
            // Round to the visitor's right of it: its own left arm, which
            // is out to the right of the picture (carving.js `point`).
            expect(W.pointFor(me(), at, [coming(1, 150, 6)], C.watch)).toBe('point');
            expect(W.pointFor(me(), at, [coming(1, -150, 6)], C.watch)).toBe('pointRight');
            // (Which way is right: a bearing grows as the view turns right.)
            expect(bearingOf(pointAt(150 * DEG, 6).x, pointAt(150 * DEG, 6).z)).toBeCloseTo(150 * DEG, 9);
            // Wherever round the seat this one is, it is the turn from it.
            const round = coming(0, 100, 8);
            expect(W.pointFor(round, round, [coming(1, -110, 6)], C.watch)).toBe('point');
            expect(W.pointFor(round, round, [coming(1, -40, 6)], C.watch)).toBe('pointRight');
            // NOT AT ONE THE VISITOR CAN ALREADY SEE: less than `turn` round.
            expect(P.turn).toBeGreaterThan(110 * DEG);
            expect(W.pointFor(me(), at, [coming(1, P.turn / DEG - 1, 6)], C.watch)).toBeNull();
            expect(W.pointFor(me(), at, [coming(1, P.turn / DEG + 1, 6)], C.watch)).toBe('point');
            // Not at one too far off to matter yet.
            expect(W.pointFor(me(), at, [coming(1, 150, P.within + 0.1)], C.watch)).toBeNull();
            expect(W.pointFor(me(), at, [coming(1, 150, P.within - 0.1)], C.watch)).toBe('point');
            // NOT AT ONE THAT CANNOT COME: held, gone, on its way out, or
            // knocking behind the tent.
            for (const extra of [{ held: true }, { state: 'waiting' }, { state: 'going' }, { kind: 'caller' }]) {
                expect(W.pointFor(me(), at, [coming(1, 150, 6, extra)], C.watch)).toBeNull();
            }
            // Not at itself, and not at nobody.
            const alone = me();
            expect(W.pointFor(alone, at, [alone], C.watch)).toBeNull();
            expect(W.pointFor(me(), at, [], C.watch)).toBeNull();
            // WITH TWO BEHIND, IT IS THE NEARER IT POINTS AT.
            expect(W.pointFor(me(), at, [coming(1, 150, 7), coming(2, -150, 5)], C.watch)).toBe('pointRight');
            expect(W.pointFor(me(), at, [coming(1, 150, 5), coming(2, -150, 7)], C.watch)).toBe('point');
        });

        test('only in its band of distances, only so many steps each time it comes, and not on a night without it', () => {
            const behind = [coming(1, 150, 6)];
            expect(P.band[0]).toBeGreaterThan(C.watch.reachWithin);
            for (const [range, points] of [[P.band[0] - 0.01, false], [P.band[0], true], [P.band[1] - 0.01, true], [P.band[1], false], [20, false]]) {
                const spot = pointAt(0, range);
                expect(`${range} ${W.pointFor(coming(0, 0, range), spot, behind, C.watch) !== null}`).toBe(`${range} ${points}`);
            }
            expect(P.steps).toBe(2);
            expect(W.pointFor({ ...me(), pointed: P.steps - 1 }, at, behind, C.watch)).toBe('point');
            expect(W.pointFor({ ...me(), pointed: P.steps }, at, behind, C.watch)).toBeNull();
            expect(W.pointFor(me(), at, behind, { ...C.watch, point: null })).toBeNull();
        });

        test('STEPPING, it is found pointing for those steps and then as it would be, and it is still never a step into light', () => {
            const walk = (now, steps = 4) => {
                const one = coming(0, 0, 9.6, { timer: 0 });
                const other = coming(1, 150, 6);
                const poses = [];
                for (let i = 0; i < steps; i++) {
                    one.timer = 0;
                    other.timer = 99;
                    W.stepWatchers([one, other], now, 1 / 60, C, open);
                    poses.push(one.pose);
                }
                return { one, poses };
            };
            const found = walk({ ...dark, point: true });
            expect(found.poses.slice(0, 2)).toEqual(['point', 'point']);
            expect(found.one.pointed).toBe(2);
            // After that it has said so: it is in the middle of a step, as
            // one that has faced the seat is at that distance.
            for (const pose of found.poses.slice(2)) expect(C.watch.poses[1].of).toContain(pose);
            // Pointing, it has faced the seat.
            expect(walk({ ...dark, point: true }, 1).one.noticed).toBe(true);
            // A night without it (`?point=off`) never has one point.
            expect(walk(dark).poses.some((pose) => /^point/.test(pose))).toBe(false);
            expect(walk({ ...dark, point: false }).one.pointed).toBe(0);
            // It comes again able to: what it has pointed is counted from nothing.
            const again = found.one;
            W.leave(again, 0);
            W.comeFrom(again, pointAt(0, 9.6), { ...dark, point: true }, C);
            expect(again.pointed).toBe(0);
        });
    });

    describe('ON ALL FOURS (`watch.crawl`)', () => {
        // (Off to one side of the seat: straight ahead of it is the fire,
        // and nothing goes on its hands across that.)
        const SIDE = 90;
        const crawler = (range, extra = {}) => coming(1, SIDE, range, { crawler: true, ...extra });

        test('only one that crawls this time out, only in its band, one way round and then the other as it steps', () => {
            const spot = pointAt(SIDE * DEG, 6);
            expect(W.crawlFor(crawler(6, { steps: 0 }), spot, C, open)).toBe(R.as[0]);
            expect(W.crawlFor(crawler(6, { steps: 1 }), spot, C, open)).toBe(R.as[1]);
            expect(W.crawlFor(crawler(6, { steps: 2 }), spot, C, open)).toBe(R.as[0]);
            expect(W.crawlFor(crawler(6, { crawler: false }), spot, C, open)).toBeNull();
            for (const [range, crawls] of [[R.band[0] - 0.01, false], [R.band[0], true], [R.band[1] - 0.01, true], [R.band[1], false]]) {
                expect(`${range} ${W.crawlFor(crawler(range), pointAt(SIDE * DEG, range), C, open) !== null}`).toBe(`${range} ${crawls}`);
            }
            expect(W.crawlFor(crawler(6), spot, { ...C, watch: { ...C.watch, crawl: null } }, open)).toBeNull();
            // IT COMES DOWN BEFORE IT IS CLOSE ENOUGH TO RISE INTO THE
            // CROUCH, and it is down wherever a flashlight can burn it.
            expect(R.band[0]).toBe(C.watch.reachWithin);
            expect(R.band[1]).toBeLessThan(C.watch.stare.reach);
        });

        test('ONLY WITH ROOM: on its hands it is half as long again as it is wide standing, and nothing of the place is under it', () => {
            // It is due right of the seat, so ahead of it (toward the seat)
            // is -x from where it stands, and beside it is along z.
            const spot = pointAt(SIDE * DEG, 6);
            expect(spot.x).toBeCloseTo(6, 9);
            const size = C.watch.kinds.tall.size;
            const trunkAt = (ahead, beside, k = size) => ({ trunks: [{ x: spot.x - ahead * k, z: spot.z + beside * k, radius: 0.2 }], tent: null });
            expect(R.room.length).toBeGreaterThanOrEqual(3);
            for (const [ahead, beside] of R.room) {
                for (const way of beside ? [1, -1] : [1]) {
                    expect(W.crawlFor(crawler(6), spot, C, trunkAt(ahead, beside * way))).toBeNull();
                }
            }
            // A trunk well off to one side, or behind it, is no matter.
            expect(W.crawlFor(crawler(6), spot, C, trunkAt(0.5, 2.5))).toBe(R.as[0]);
            expect(W.crawlFor(crawler(6), spot, C, trunkAt(-1.5, 0))).toBe(R.as[0]);
            // A small one is a small one on its hands: what is in the way
            // of a tall one at arm's length is clear of it.
            const far = trunkAt(Math.max(...R.room.map(([ahead]) => ahead)) + 0.3, 0);
            expect(W.crawlFor(crawler(6), spot, C, far)).toBeNull();
            expect(W.crawlFor(crawler(6, { size: C.watch.kinds.small.size }), spot, C, far)).toBe(R.as[0]);
            // NOT ACROSS THE FIRE: one coming from straight beyond it has
            // the pit under its hands, and is not on all fours there.
            const fire = C.fire.at;
            const beyond = { x: fire.x, z: fire.z - C.watch.firePit - 1.2 * size };
            const reach = Math.hypot(beyond.x, beyond.z);
            expect(reach).toBeGreaterThanOrEqual(R.band[0]);
            expect(reach).toBeLessThan(R.band[1]);
            expect(W.crawlFor({ ...crawler(6), ...beyond }, beyond, C, open)).toBeNull();
            // (The same distance off on a side the fire is not, it is.)
            expect(W.crawlFor(crawler(reach), pointAt(SIDE * DEG, reach), C, open)).not.toBeNull();
            // AND THE ROOM COVERS THE WHOLE OF IT AS IT IS DRAWN: its hands
            // are out to about a meter and a third ahead of its feet.
            expect(Math.max(...R.room.map(([ahead]) => ahead))).toBeGreaterThan(1.3);
        });

        test('STEPPING, a crawler is found on all fours all through its band, and rises into the crouch inside it; one that is not never is', () => {
            const walk = (extra, now = { ...dark, crawl: true }) => {
                const one = coming(1, SIDE, R.band[1] + 0.5, { timer: 0, ...extra });
                const seen = [];
                while (W.rangeOf(one) > C.watch.reachWithin - 1) {
                    one.timer = 0;
                    W.stepWatchers([one], now, 1 / 60, C, open);
                    seen.push({ range: W.rangeOf(one), pose: one.pose });
                }
                return seen;
            };
            const seen = walk({ crawler: true });
            const inBand = seen.filter((at) => at.range >= R.band[0] && at.range < R.band[1]);
            expect(inBand.length).toBeGreaterThan(4);
            for (const at of inBand) expect(R.as).toContain(at.pose);
            // One way round and then the other.
            for (let i = 1; i < inBand.length; i++) expect(inBand[i].pose).not.toBe(inBand[i - 1].pose);
            // Inside it, it is the crouch, as every one is.
            const close = seen.filter((at) => at.range < C.watch.reachWithin);
            expect(close.length).toBeGreaterThan(0);
            for (const at of close) expect(C.watch.reachAs).toContain(at.pose);
            // One that is not a crawler this time out, and any on a night
            // without it (`?crawl=off`).
            expect(walk({ crawler: false }).some((at) => R.as.includes(at.pose))).toBe(false);
            expect(walk({ crawler: true }, dark).some((at) => R.as.includes(at.pose))).toBe(false);
            expect(walk({ crawler: true }, { ...dark, crawl: false }).some((at) => R.as.includes(at.pose))).toBe(false);
            // WHERE GOING DOWN WOULD PUT ITS HEAD INTO LIGHT, it is as it
            // would have been: light that begins just ahead of its hands.
            const edge = 6;
            const lit = (spot) => (spot.pose && /^crawl/.test(spot.pose) ? HOLD : 0);
            const one = coming(1, SIDE, edge + C.watch.step, { timer: 0, crawler: true, noticed: true });
            W.stepWatchers([one], { ...dark, crawl: true, lightOn: lit }, 1 / 60, C, open);
            expect(W.rangeOf(one)).toBeCloseTo(edge, 9);
            expect(C.watch.poses[0].of).toContain(one.pose);
        });
    });

    describe('WHO CRAWLS AND WHO CLIMBS is who it is and how many times it has come: NOTHING IS DRAWN FOR IT', () => {
        const arrive = (figure, now) => {
            W.comeFrom(figure, pointAt(0, 12), now, C);
            return figure;
        };
        const fresh = (id, returns = 0, kind = 'tall', make = 'whole') => ({
            ...W.createWatcher(id, 0, 1 + id, kind), size: C.watch.kinds[kind].size, returns, make
        });

        test('one in three crawls and one in four climbs, by its number and its returns, and it is another one next time', () => {
            const now = { ...dark, crawl: true, climb: true };
            let crawlers = 0;
            let climbers = 0;
            for (let id = 0; id < 12; id++) {
                for (let returns = 0; returns < 4; returns++) {
                    const one = arrive(fresh(id, returns), now);
                    expect(one.crawler).toBe((id + returns) % R.every === R.at);
                    expect(one.climber).toBe((id + returns) % B.every === B.at);
                    crawlers += one.crawler ? 1 : 0;
                    climbers += one.climber ? 1 : 0;
                }
            }
            expect(crawlers).toBe(16);
            expect(climbers).toBe(12);
            // The first of a night (number 0, first time out) is neither:
            // the first one a visitor ever meets walks in.
            expect(R.at).toBeGreaterThan(0);
            expect(B.at).toBeGreaterThan(0);
            // The same one is not the crawler every time it comes.
            const one = fresh(1);
            expect(arrive(one, now).crawler).toBe(true);
            one.returns += 1;
            expect(arrive(one, now).crawler).toBe(false);
        });

        test('never the tallest, never the one that knocks, and the one with the long arm climbs and does not crawl', () => {
            const now = { ...dark, crawl: true, climb: true };
            for (let id = 0; id < 12; id++) {
                for (const kind of ['giant', 'caller']) {
                    const one = arrive(fresh(id, 0, kind), now);
                    expect(one.crawler).toBe(false);
                    expect(one.climber).toBe(false);
                }
                const long = arrive(fresh(id, 0, 'tall', 'longarm'), now);
                expect(long.crawler).toBe(false);
                expect(long.climber).toBe(id % B.every === B.at);
                const small = arrive(fresh(id, 0, 'small'), now);
                expect(small.crawler).toBe(id % R.every === R.at);
            }
            expect(R.kinds).toEqual(['tall', 'small']);
            expect(B.kinds).toEqual(['tall', 'small']);
            expect(R.never).toEqual(['longarm']);
            expect(B.never).toBeUndefined();
        });

        test('a night without them has none, and NOT ONE NUMBER IS DRAWN for either: a night is the same night with and without', () => {
            for (const now of [dark, { ...dark, crawl: false, climb: false }]) {
                for (let id = 0; id < 12; id++) {
                    const one = arrive(fresh(id), now);
                    expect(one.crawler).toBe(false);
                    expect(one.climber).toBe(false);
                }
            }
            const count = (now) => {
                let drawn = 0;
                const rng = seeded(9);
                for (let id = 0; id < 12; id++) arrive(fresh(id), { ...now, rng: () => { drawn += 1; return rng(); } });
                return drawn;
            };
            expect(count({ ...dark, crawl: true, climb: true })).toBe(0);
            // (With runners in the night, the one draw each that says who
            // runs, and no more.)
            expect(count({ ...dark, runners: 0.5 })).toBe(12);
            expect(count({ ...dark, runners: 0.5, crawl: true, climb: true, point: true })).toBe(12);
        });

        test('arriving, it is as one that far off is: its back turned, not yet having faced the seat, on the ground', () => {
            const one = arrive(fresh(0), dark);
            expect(one).toMatchObject({ state: 'coming', pose: 'back', noticed: false, up: 0, pointed: 0 });
            // (One that comes in closer than they turn their backs has faced it.)
            const near = fresh(0);
            W.comeFrom(near, pointAt(0, 7), dark, C);
            expect(C.watch.poses[1].of).toContain(near.pose);
            expect(near.noticed).toBe(true);
            // Arriving where its pose would be in light, it stands.
            const lit = fresh(0);
            W.comeFrom(lit, pointAt(0, 7), { ...dark, lightOn: (spot) => (spot.pose === 'stand' ? 0 : HOLD) }, C);
            expect(lit.pose).toBe('stand');
            // What is said of it has where it is, on the ground.
            const events = W.comeFrom(fresh(3), pointAt(0, 12), dark, C);
            expect(events).toEqual([{ type: 'arrived', id: 3, kind: 'tall', at: [pointAt(0, 12).x, 0, pointAt(0, 12).z] }]);
        });
    });

    describe('UP A TREE (`watch.climb`)', () => {
        // One trunk, a dozen meters straight ahead.
        const trunk = { x: 0, z: -12, radius: 0.3 };
        const one = { trunks: [trunk], tent: null };
        const size = C.watch.kinds.tall.size;
        const climber = (extra = {}) => ({ ...W.createWatcher(2, 0, 3), size, ...extra });
        const lightless = () => 0;
        const isDark = (level) => level < HOLD;
        const perch = (spot, woodsNow = one, extra = {}, others = [], light = lightless) => W.perchFor(spot, climber(extra), others, C, woodsNow, light, isDark);

        test('WHERE: on the seat\'s side of the nearest trunk, an arm\'s length out from the bark, its feet two meters up', () => {
            const found = perch({ x: 1, z: -11.5 });
            const range = 12 - trunk.radius - B.off * size;
            expect(found.x).toBeCloseTo(0, 9);
            expect(found.z).toBeCloseTo(-range, 9);
            expect(found.up).toBe(B.up);
            // The whole of it is in front of the trunk: nothing of it is
            // hidden from the seat by the bark it is on.
            const eye = { x: 0, y: C.seat.eyeHeight, z: 0 };
            for (const point of L.figurePoints({ ...found, size, pose: B.pose }, C)) {
                expect(blocked(eye, point, one)).toBe(false);
                expect(point.y).toBeGreaterThan(B.up);
            }
            // A small one is nearer the bark, by its size.
            const small = C.watch.kinds.small.size;
            expect(-perch({ x: 1, z: -11.5 }, one, { size: small }).z).toBeCloseTo(12 - trunk.radius - B.off * small, 9);
            // Off to one side of the seat, it is still on the line to the seat.
            const aside = { trunks: [{ ...pointAt(70 * DEG, 12), radius: 0.3 }], tent: null };
            const there = perch(pointAt(70 * DEG, 11), aside);
            expect(bearingOf(there.x, there.z)).toBeCloseTo(70 * DEG, 9);
            expect(Math.hypot(there.x, there.z)).toBeCloseTo(range, 9);
        });

        test('ONLY a trunk near where it has come in, in the band of distances, in sight of the seat, in the dark, and clear of the others', () => {
            // Too far from where it arrived.
            expect(perch({ x: 0, z: -12 + B.near + 0.1 })).toBeNull();
            expect(perch({ x: 0, z: -12 + B.near - 0.1 })).not.toBeNull();
            // With two near, the nearer.
            const two = { trunks: [trunk, { x: 2, z: -12, radius: 0.3 }], tent: null };
            expect(perch({ x: 1.6, z: -11.5 }, two).x).toBeGreaterThan(1);
            expect(perch({ x: 0.4, z: -11.5 }, two).x).toBeCloseTo(0, 9);
            // The band: no nearer than they arrive, no farther than the trees.
            const at = (far) => ({ trunks: [{ x: 0, z: -far, radius: 0.3 }], tent: null });
            const out = (range) => range + 0.3 + B.off * size;
            expect(perch({ x: 0, z: -B.band[0] }, at(out(B.band[0] - 0.01)))).toBeNull();
            expect(perch({ x: 0, z: -B.band[0] }, at(out(B.band[0] + 0.01)))).not.toBeNull();
            expect(perch({ x: 0, z: -B.band[1] }, at(out(B.band[1] - 0.01)))).not.toBeNull();
            expect(perch({ x: 0, z: -B.band[1] }, at(out(B.band[1] + 0.01)))).toBeNull();
            // Never where light has it, asked of it as it would be up there.
            const asked = [];
            const light = (spot) => { asked.push(spot); return HOLD; };
            expect(perch({ x: 1, z: -11.5 }, one, {}, [], light)).toBeNull();
            expect(asked[0]).toMatchObject({ up: B.up, pose: B.pose, size });
            // Never behind another trunk from the seat.
            const hidden = { trunks: [trunk, { x: 0, z: -6, radius: 0.5 }], tent: null };
            expect(perch({ x: 1, z: -11.5 }, hidden)).toBeNull();
            // Never on top of another of them, and one that is not in the
            // woods is in nobody's way.
            const other = coming(5, 0, 12 - trunk.radius - B.off * size + 0.3);
            expect(perch({ x: 1, z: -11.5 }, one, {}, [other])).toBeNull();
            expect(perch({ x: 1, z: -11.5 }, one, {}, [{ ...other, state: 'waiting' }])).not.toBeNull();
            // A night that cannot say what light is on it, or has no trees,
            // or no climbing, puts nobody up.
            expect(W.perchFor({ x: 1, z: -11.5 }, climber(), [], C, one, null, isDark)).toBeNull();
            expect(W.perchFor({ x: 1, z: -11.5 }, climber(), [], C, one, lightless, null)).toBeNull();
            expect(W.perchFor({ x: 1, z: -11.5 }, climber(), [], C, null, lightless, isDark)).toBeNull();
            expect(W.perchFor({ x: 1, z: -11.5 }, climber(), [], { ...C, watch: { ...C.watch, climb: null } }, one, lightless, isDark)).toBeNull();
        });

        test('IN THESE WOODS there are trunks for it all round the seat, none on a line the tent is in the way of, and it is plainly up: its feet over a seated visitor\'s head', () => {
            const found = [];
            for (const each of woods.trunks) {
                const far = Math.hypot(each.x, each.z);
                const spot = { x: each.x * (far - 1) / far, z: each.z * (far - 1) / far };
                const at = W.perchFor(spot, climber(), [], C, woods, lightless, isDark);
                if (at) found.push(at);
            }
            expect(found.length).toBeGreaterThan(8);
            for (const at of found) expect(behindTent(bearingOf(at.x, at.z), woods.tent, C.watch.tentClear || 0)).toBe(false);
            // On every side: no gap of a third of the way round without one.
            const bearings = found.map((at) => bearingOf(at.x, at.z)).sort((a, b) => a - b);
            const gaps = bearings.map((bearing, i) => (i ? bearing - bearings[i - 1] : bearing + 2 * Math.PI - bearings[bearings.length - 1]));
            expect(Math.max(...gaps)).toBeLessThan(170 * DEG);
            expect(B.up).toBeGreaterThan(C.seat.eyeHeight + 0.5);
            // They arrive in the band it climbs in, so a climber has a trunk to find.
            expect(B.band[0]).toBeLessThanOrEqual(C.watch.from[0]);
            expect(B.band[1]).toBeGreaterThanOrEqual(C.watch.from[1]);
        });

        // A ring of trunks out where they arrive, so wherever one comes in
        // there is one within reach of it.
        const ring = { trunks: Array.from({ length: 30 }, (_, i) => ({ ...pointAt(i * 12 * DEG, 12.4), radius: 0.3 })), tent: null };
        const arriveIn = (figure, now) => {
            const events = W.stepWatchers([figure], now, 1 / 60, C, ring);
            return events;
        };

        test('A CLIMBER ARRIVES UP ITS TREE, looking at the seat, and that is what is said of it; one that is not, and any on a night without it, arrives on the ground', () => {
            const now = { ...dark, climb: true, rng: seeded(21) };
            const figure = climber();
            const events = arriveIn(figure, now);
            expect(events.map((event) => event.type)).toEqual(['arrived']);
            expect(figure).toMatchObject({ state: 'coming', climber: true, up: B.up, pose: B.pose, noticed: true });
            expect(events[0]).toEqual({ type: 'arrived', id: 2, kind: 'tall', at: [figure.x, B.up, figure.z], up: B.up });
            // On a trunk of the ring, on the seat's side of it.
            const gaps = ring.trunks.map((each) => Math.hypot(each.x - figure.x, each.z - figure.z) - each.radius);
            expect(Math.min(...gaps)).toBeCloseTo(B.off * size, 6);
            expect(W.rangeOf(figure)).toBeCloseTo(12.4 - 0.3 - B.off * size, 6);
            // It is up there for a good while before it comes on.
            expect(figure.timer).toBeGreaterThanOrEqual(B.stay);
            expect(B.stay).toBeGreaterThan(now.stepEvery * 4);
            // The rule of light has it where it is drawn: up.
            for (const point of L.figurePoints(figure, C)) expect(point.y).toBeGreaterThan(B.up);

            // One whose turn it is not (number 0), the same night.
            const walker = { ...W.createWatcher(0, 0, 1), size };
            arriveIn(walker, { ...dark, climb: true, rng: seeded(21) });
            expect(walker).toMatchObject({ climber: false, up: 0, pose: 'back', noticed: false });
            // A night without it (`?climb=off`).
            for (const off of [dark, { ...dark, climb: false }]) {
                const grounded = climber();
                const said = arriveIn(grounded, { ...off, rng: seeded(21) });
                expect(grounded).toMatchObject({ climber: false, up: 0, pose: 'back' });
                expect(said[0].at[1]).toBe(0);
                expect(said[0].up).toBeUndefined();
            }
            // AND IT ARRIVES WHERE IT WOULD HAVE: the trunk it is on is the
            // one nearest where a walker with the same draw came in.
            const same = climber();
            arriveIn(same, { ...dark, climb: false, rng: seeded(21) });
            expect(Math.hypot(same.x - figure.x, same.z - figure.z)).toBeLessThan(B.near + 0.6);
            // A climber with no trunk near is on the ground, as any is.
            const bare = climber();
            W.stepWatchers([bare], { ...dark, climb: true, rng: seeded(21) }, 1 / 60, C, open);
            expect(bare).toMatchObject({ climber: true, up: 0, pose: 'back' });
        });

        test('IT COMES DOWN BY A STEP, in the dark and never in the light, and from then it is one that has faced the seat', () => {
            const now = { ...dark, climb: true, rng: seeded(21) };
            const figure = climber();
            arriveIn(figure, now);
            const perched = { x: figure.x, z: figure.z };
            const run = (seconds, moment) => {
                const all = [];
                for (let i = 0; i < Math.round(seconds * 60); i++) all.push(...W.stepWatchers([figure], moment, 1 / 60, C, ring));
                return all;
            };
            // Left in the dark, it is still up there until its stay is out.
            expect(run(B.stay - 0.5, now)).toEqual([]);
            expect(figure).toMatchObject({ up: B.up, pose: B.pose, ...perched });
            // WITH THE LIGHT ON IT, IT IS HELD UP THERE: said once, where
            // it is, and it does not come down however long that is.
            const lit = { ...now, lightOn: () => HOLD, beamOn: () => HOLD };
            const held = run(B.stay * 2, lit);
            expect(held.map((event) => event.type)).toEqual(['held']);
            expect(held[0].at[1]).toBeCloseTo(C.figure.points.shoulder * size + B.up, 9);
            expect(figure).toMatchObject({ up: B.up, pose: B.pose, held: true, ...perched });
            // In the dark again it comes down: one step, onto the ground,
            // toward the seat, and it is in the middle of a step.
            const down = run(3, now).filter((event) => event.type === 'step');
            expect(down.length).toBeGreaterThanOrEqual(1);
            expect(figure.up).toBe(0);
            expect(W.rangeOf(figure)).toBeLessThan(Math.hypot(perched.x, perched.z));
            expect(figure.noticed).toBe(true);
            expect(C.watch.poses[1].of).toContain(figure.pose);
            expect(W.clearAt(figure.x, figure.z, figure, [], C, ring)).toBe(true);
        });

        test('BURNED UP THERE, IT GOES UP WHERE IT IS: what is said of it has how high, and it comes again from the ground', () => {
            const figure = { ...climber(), state: 'coming', x: 0, z: -11.4, up: B.up, pose: B.pose, make: 'hang' };
            const burst = W.burstOf(figure, C);
            expect(burst).toMatchObject({ type: 'burst', up: B.up, pose: B.pose, make: 'hang', range: 11.4 });
            expect(burst.at).toEqual([0, C.figure.points.shoulder * size + B.up, -11.4]);
            // One on the ground says so.
            expect(W.burstOf({ ...figure, up: 0 }, C)).toMatchObject({ up: 0, at: [0, C.figure.points.shoulder * size, -11.4] });
            W.leave(figure, 5);
            expect(figure).toMatchObject({ state: 'waiting', up: 0, noticed: false, pose: 'stand' });
        });

        test('SENT OFF BY A FLARE while it is up there, it is down from it as it turns, and walks out on the ground', () => {
            const figure = { ...climber(), state: 'coming', x: 0, z: -11.4, up: B.up, pose: B.pose, noticed: true };
            expect(W.driveBack([figure])).toBe(1);
            const events = W.stepWatchers([figure], dark, 1 / 60, C, open);
            expect(events.map((event) => event.type)).toEqual(['turned']);
            expect(figure).toMatchObject({ state: 'going', turned: true, up: 0, pose: 'stand' });
        });

        test('RUNNING, nobody is up a tree: a run begins on the ground and has faced the seat', () => {
            const figure = { ...climber(), state: 'coming', x: 0, z: -11.4, up: B.up, pose: B.pose, timer: 0 };
            W.setRunning(figure, 1, 0.2, 2, 0);
            W.stepWatchers([figure], dark, 1 / 60, C, open);
            expect(figure.up).toBe(0);
            expect(figure.noticed).toBe(true);
            expect(W.rangeOf(figure)).toBeLessThan(11.4);
        });
    });

    describe('ITS EYES (2026-12-23): none for one with its back turned', () => {
        test('ONE THAT HAS NOT FACED THE SEAT HAS NO EYES TO SHOW, and they come as its head does', () => {
            const figure = { ...W.createWatcher(1, 0, 11), state: 'coming', x: 0, z: -12, timer: 1e9, nerve: 1e9, pose: 'back' };
            const eyes = { ...dark, stepEvery: 1e9, shineOn: () => 0.8, lightOn: () => HOLD / 2 };
            const settle = () => {
                for (let i = 0; i < 90; i++) W.stepWatchers([figure], eyes, 1 / 60, C, open);
                return figure.shine;
            };
            expect(settle()).toBe(0);
            // Its head over its shoulder, they are there.
            figure.pose = 'over';
            const seen = settle();
            expect(seen).toBeCloseTo(0.8, 2);
            // In every pose there is but that one.
            for (const pose of Object.keys(POSES)) {
                figure.pose = pose;
                figure.shine = 0;
                expect(`${pose} ${settle() > 0}`).toBe(`${pose} ${seesIn(pose)}`);
            }
            // (And held, none, as ever.)
            // AND THEY GO OUT AS IT TURNS ITS BACK, over a moment: not a blink.
            figure.pose = 'over';
            settle();
            figure.pose = 'back';
            W.stepWatchers([figure], eyes, 1 / 60, C, open);
            expect(figure.shine).toBeGreaterThan(0.5);
            expect(settle()).toBeLessThan(0.01);
        });
    });

    test('OVER WHOLE NIGHTS: one points only when it is true, crawls only where it has room, climbs only in the dark, and all three happen', () => {
        let points = 0;
        let crawls = 0;
        let climbs = 0;
        let descents = 0;
        for (const seed of SEEDS) {
            runNight(seed, 150, (night, input, events, before) => {
                for (const event of events) {
                    const now = night.figures.find((figure) => figure.id === event.id);
                    if (event.type === 'arrived' && event.up) {
                        climbs += 1;
                        expect(now).toMatchObject({ pose: B.pose, up: B.up, climber: true });
                        expect(lightOn(night, input, now)).toBeLessThan(HOLD);
                        const gaps = woods.trunks.map((trunk) => Math.hypot(trunk.x - now.x, trunk.z - now.z) - trunk.radius);
                        expect(Math.min(...gaps)).toBeCloseTo(B.off * now.size, 6);
                    }
                    if (event.type !== 'step' || !now) continue;
                    const was = before.find((figure) => figure.id === event.id);
                    if (was.up > 0) {
                        descents += 1;
                        expect(now.up).toBe(0);
                        // Down from it is a step like any other: not into light.
                        expect(lightOn(night, input, now)).toBeLessThan(HOLD);
                    }
                    if (/^point/.test(now.pose)) {
                        points += 1;
                        // There is one behind whoever looks at this one: as
                        // they stood before this moment or as they stand
                        // after it (another may have stepped in it too).
                        const mine = bearingOf(now.x, now.z);
                        const behind = (all) => all.some((other) => other.id !== now.id && other.state === 'coming' && other.kind !== 'caller'
                            && W.rangeOf(other) <= P.within
                            && Math.abs(Math.atan2(Math.sin(bearingOf(other.x, other.z) - mine), Math.cos(bearingOf(other.x, other.z) - mine))) >= P.turn);
                        expect(behind(before) || behind(night.figures)).toBe(true);
                        expect(W.rangeOf(now)).toBeGreaterThanOrEqual(P.band[0]);
                        expect(W.rangeOf(now)).toBeLessThan(P.band[1]);
                    }
                    if (R.as.includes(now.pose)) {
                        crawls += 1;
                        expect(now.crawler).toBe(true);
                        expect(R.kinds).toContain(now.kind);
                        expect(now.make).not.toBe('longarm');
                        expect(W.crawlFor(now, now, CAST, woods)).toBe(now.pose);
                    }
                    // Whatever it is doing, the step put it in the dark.
                    if (/^(point|crawl)/.test(now.pose)) expect(lightOn(night, input, now)).toBeLessThan(HOLD);
                }
                // NOBODY IS UP A TREE AND GOING, RUNNING OR GONE.
                for (const figure of night.figures) {
                    if (figure.up > 0) expect(`${figure.state} ${figure.pose} ${figure.run}`).toBe(`coming ${B.pose} 0`);
                }
            }, { config: CAST, fuel: 0.6 });
        }
        // (Fifteen points, thirty-seven steps on all fours and three up a
        // tree, when this was written. One up a tree is meant to be rare:
        // two or three in a whole night.)
        expect(points).toBeGreaterThan(5);
        expect(crawls).toBeGreaterThan(15);
        expect(climbs).toBeGreaterThan(1);
        expect(descents).toBeGreaterThan(1);
    });
});
