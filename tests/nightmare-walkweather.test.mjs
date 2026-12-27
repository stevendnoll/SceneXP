// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The weather on the walk (walkweather.js, strikes.js, tracks.js and
 * walkair.js, 2026-12-25): the wind that stops when something is close, the
 * lightning and who is in it, the rain that stops for her breath, and the bare
 * feet on the way home. What is heard and written of it on the page is in
 * tests/nightmare-init, and what a phone is asked to draw is in
 * tests/nightmare-walkview.
 *
 * What is held here is that none of it ever lies: the wind does not drop for
 * nothing, the rain never covers her breath, and nobody moves in a flash.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const THREE = await loadRealThree();
globalThis.THREE = THREE;
const { NIGHTMARE_CONFIG } = await import('../www/nightmare/js/config.js');
const K = await import('../www/nightmare/js/walk.js');
const { closing, isInPicture, strike } = await import('../www/nightmare/js/walkweather.js');
const { createWalkAir, mistAt, partedAt, troddenAt, footShape, AIR } = await import('../www/nightmare/js/walkair.js');
const { buildWoods, standable, blocked } = await import('../www/nightmare/js/woods.js');

const C = K.walkRules(NIGHTMARE_CONFIG);
const W = K.WALK;
const woods = buildWoods(C.woods, C.camp);
const DT = 1 / 30;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const toward = (a, b) => Math.atan2(b.x - a.x, -(b.z - a.z));
const placeOf = ({ x, z }) => ({ x, z });
/** How bright a stroke is, so long after it (stormview.js, near enough). */
const flashAt = (age) => (age < 0.05 ? age / 0.05 : age < 0.7 ? Math.exp(-(age - 0.05) / 0.12) : 0);

/** Somebody who walks to the lantern and lights it, and stops for the one
 *  with no eyes. `see(event, walk)` is given everything that happens, and
 *  `each(walk, before)` every moment. */
function stroll({ seed = 1, from = 4, storm = true, only = null, most = 60, see = () => {}, each = () => {}, turn = () => 0 } = {}) {
    const walk = K.createWalk(woods, C, { seed, from, storm, hand: false });
    if (only) walk.due = walk.due.filter(({ who }) => only.includes(who));
    const { me, figures: { blind } } = walk;
    let [yaw, age] = [me.yaw, 9];
    for (let t = 0; t < most && walk.phase === 'walking' && walk.leg === from; t += DT) {
        age += DT;
        yaw += Math.max(-3.2 * DT, Math.min(3.2 * DT, wrap(toward(me, walk.goal) + turn(t) - yaw)));
        const ready = walk.lantern && walk.lantern.ready && flat(walk.goal, me) < 1.7;
        const wait = !walk.storm && blind.mode === 'coming' && blind.mind === 'hunt';
        const before = { her: placeOf(walk.her), flash: walk.sky.flash, mode: walk.her.mode };
        const events = K.stepWalk(walk, { yaw, pitch: 0 }, { ...(wait ? {} : ready ? { act: true } : { forward: 1 }), flash: flashAt(age), half: 0.8 }, DT);
        for (const event of events) {
            if (event.type === 'stroke') age = 0;
            see(event, walk, t);
        }
        each(walk, before, t);
    }
    return walk;
}
const seeds = [1, 2, 3, 4, 5, 6];

describe('IT RAINS THE WHOLE WAY OUT (Steve, 2026-12-25: "the rain falling and leaves blowing the whole time")', () => {
    test('AND IS WORSE WITH EVERY LANTERN, and no better on the way home', () => {
        const legs = W.sky.legs;
        expect(legs).toHaveLength(6);
        const out = legs.slice(0, 5);
        for (let i = 0; i < 5; i++) {
            expect(out[i].leaves).toBeGreaterThan(0.5);
            expect(out[i].mist).toBeGreaterThan(0.5);
            expect(out[i].cloud).toBe(1);
            if (i) expect(out[i].rain).toBeGreaterThan(out[i - 1].rain);
        }
        expect(legs.map(({ strokes }) => Boolean(strokes))).toEqual([false, false, false, true, true, true]);
        expect(legs.map(({ pours }) => Boolean(pours))).toEqual([false, false, false, false, true, true]);
        // (Steve, 2026-12-26: "Let's have the storm keep going until the very
        // end." It was over at the fifth lantern before that.)
        expect(legs[5]).toEqual({ ...legs[4], through: true });
    });

    test('from the first moment, for most of every stretch, and said the once', () => {
        for (const from of [0, 1, 2, 3, 4]) {
            let [wet, all, first] = [0, 0, 0];
            for (const seed of [1, 2, 3]) stroll({
                seed, from, most: 40,
                see: (event) => { if (event.type === 'rain' && !event.again && !event.heavy) first += 1; },
                each: (walk) => { all += 1; if (walk.sky.rain > 0.05) wet += 1; }
            });
            // (Nearly half of the first, whoever only walks having her at their
            // back for the rest of it, and it stops for her.)
            expect(`${from} ${wet / all > (from ? 0.5 : 0.45)}`).toBe(`${from} true`);
            expect(first).toBe(from === 4 ? 0 : 3);
        }
        expect(K.createWalk(woods, C, { seed: 1 }).sky.rain).toBeGreaterThan(0.2);
    }, 60000);

    test('A STEP CAN BE HEARD IN IT from as far as it goes on for, on every stretch but the downpour', async () => {
        const { HEAVY } = await import('../www/nightmare/js/weathervoices.js');
        for (const leg of W.sky.legs.slice(0, 4)) {
            const most = leg.rain * (W.sky.rain.swell[0] + W.sky.rain.swell[1]);
            // (A sound is as loud as it is near. In the whole of the rain a
            // step is under it from `hides` meters off.)
            expect(HEAVY.hides / most).toBeGreaterThan(5);
        }
    });

    test('IT GOES UP AND DOWN WITH THE WIND, so that nobody stops hearing it', () => {
        const levels = [];
        stroll({ seed: 2, from: 1, only: [], each: ({ sky }) => { if (sky.calm === 0 && sky.wet === 1) levels.push(sky.rain); } });
        expect(Math.max(...levels) / Math.min(...levels)).toBeGreaterThan(1.3);
    });
});

describe('IT ALL STOPS BECAUSE SOMETHING IS CLOSE', () => {
    test('never for nothing, and it is blowing first', () => {
        let calms = 0;
        for (const seed of seeds) for (const from of [1, 2, 3]) {
            let [most, last] = [0, null];
            stroll({
                seed, from, most: 40,
                see: (event, walk) => {
                    if (event.type !== 'calm') return;
                    calms += 1;
                    if (!event.breath) expect(closing(walk)).toBeLessThanOrEqual(W.sky.calm.near);
                    expect(walk.sky.rain).toBe(0);
                    last = walk.time;
                },
                each: (walk) => {
                    most = Math.max(most, walk.sky.gust);
                    // Gone in half a second, leaves and all.
                    if (last !== null && walk.sky.calm > 0 && walk.time - last > 0.5) {
                        expect(walk.sky.wind).toBeLessThan(0.02);
                        expect(walk.sky.gust).toBeLessThan(0.02);
                        expect(walk.sky.rain).toBe(0);
                    }
                }
            });
        }
        expect(calms).toBeGreaterThan(8);
    }, 60000);

    test('a gust gets up as something comes near, for there to be something to hear stop', () => {
        const walk = K.createWalk(woods, C, { seed: 3, from: 1 });
        walk.due = [];
        walk.sky.gusts.next = { at: 99, peak: 1, rise: 1, hold: 1, fall: 1, ends: 102 };
        const { me } = walk;
        // (Half way to the next lantern, looking back, so that nothing has a
        // light on her.)
        Object.assign(me, { x: me.x + Math.sin(me.yaw) * 10, z: me.z - Math.cos(me.yaw) * 10, yaw: me.yaw + Math.PI });
        const at = (gap) => K.stand(walk, walk.her, { x: me.x - Math.sin(me.yaw) * gap, z: me.z + Math.cos(me.yaw) * gap }, 'coming');
        const go = (seconds) => { const all = []; for (let t = 0; t < seconds; t += DT) { all.push(...K.stepWalk(walk, { yaw: me.yaw, pitch: 0 }, { held: 0 }, DT).map(({ type }) => type)); } return all; };
        // (She is held where she is put: it is the wind that is looked at.)
        const step = walk.W.sky.calm;
        at(step.rises - 0.5);
        walk.her.darkFor = -9;
        go(1.2);
        expect(walk.sky.gust).toBeGreaterThan(0.8);
        at(step.near - 0.3);
        walk.her.darkFor = -9;
        expect(go(0.1)).toContain('calm');
    });

    test('whoever has the light on them is not what it stops for', () => {
        const walk = K.createWalk(woods, C, { seed: 3, from: 1 });
        K.stand(walk, walk.her, { x: walk.me.x, z: walk.me.z - 4 }, 'coming');
        expect(closing(walk)).toBeCloseTo(4, 5);
        walk.her.lit = true;
        expect(closing(walk)).toBe(Infinity);
        // Nor is the one with no eyes, on its way off.
        K.stand(walk, walk.figures.blind, { x: walk.me.x, z: walk.me.z - 4 }, 'coming');
        walk.figures.blind.mind = 'roam';
        expect(closing(walk)).toBe(Infinity);
        walk.figures.blind.mind = 'hunt';
        expect(closing(walk)).toBeCloseTo(4, 5);
    });
});

describe('AND HER BREATH IS NEVER UNDER IT', () => {
    test('on any stretch: it is the one warning she gives', () => {
        let breaths = 0;
        for (const from of [0, 2, 4]) for (const seed of seeds) stroll({
            seed, from,
            see: (event, walk) => {
                if (event.type !== 'breath' || event.who !== 'her') return;
                breaths += 1;
                expect(walk.sky.rain).toBe(0);
                // And not until she has had time to finish it.
                expect(walk.sky.calm).toBeGreaterThan(W.her.breath);
            }
        });
        expect(breaths).toBeGreaterThan(10);
    }, 60000);

    test('IN THE DOWNPOUR IT STOPS FOR NOTHING ELSE', () => {
        let near = 0;
        for (const seed of seeds) stroll({
            seed,
            see: (event) => { if (event.type === 'calm') expect(event.breath).toBe(true); },
            each: (walk) => { if (closing(walk) < 5 && walk.sky.rain > 0.5) near += 1; }
        });
        expect(near).toBeGreaterThan(20);
    }, 60000);

    test('it comes back when they are let go of, a little at a time, and not at once', () => {
        const walk = K.createWalk(woods, C, { seed: 3, from: 1 });
        walk.due = [];
        const { me } = walk;
        const go = (seconds) => { const all = []; for (let t = 0; t < seconds; t += DT) all.push(...K.stepWalk(walk, { yaw: me.yaw, pitch: 0 }, {}, DT)); return all; };
        go(1);
        K.stand(walk, walk.figures.blind, { x: me.x, z: me.z + 4 }, 'coming');
        Object.assign(walk.figures.blind, { mind: 'listen', left: 99 });
        expect(go(0.1).map(({ type }) => type)).toContain('calm');
        expect(walk.sky).toMatchObject({ rain: 0, falls: 'held' });
        Object.assign(walk.figures.blind, { mode: 'away' });
        const events = go(2);
        expect(events.find(({ type }) => type === 'rain')).toMatchObject({ again: true });
        expect(walk.sky.rain).toBeGreaterThan(0);
        const some = walk.sky.wet;
        expect(some).toBeLessThan(0.8);
        go(3);
        expect(walk.sky.wet).toBe(1);
    });

    test('IT GOES ON TO THE VERY END: past the fifth lantern, through her breath and all of the run, and in the cabin until it is over', () => {
        for (const seed of [2, 5]) {
            const heard = [];
            const walk = stroll({ seed, from: 4, most: 90, storm: false, only: [] });
            expect(walk.leg).toBe(5);
            const { me } = walk;
            let [yaw, least, breath, stroke] = [me.yaw, 1, false, 0];
            for (let t = 0; t < 60 && !walk.over; t += DT) {
                const home = walk.phase === 'home';
                const back = home && walk.end.part === 'back';
                const want = home ? (back ? toward(me, walk.figures.blind) : 0) : toward(me, me.z > 0.3 ? { x: 0, z: 4 } : C.home);
                yaw += Math.max(-3.2 * DT, Math.min(3.2 * DT, wrap(want - yaw)));
                const events = K.stepWalk(walk, { yaw, pitch: 0 }, { forward: 1, half: 0.8 }, DT);
                heard.push(...events.map(({ type }) => type));
                if (events.some(({ type, who }) => type === 'breath' && who === 'her')) breath = true;
                // NO LIGHTNING IN THE QUIET: there is something to be heard.
                if (walk.door < 1 && events.some(({ type }) => type === 'stroke')) stroke += 1;
                // (A little of a second for it to come back, if she had it stopped.)
                if (t > 2.6) least = Math.min(least, walk.sky.rain);
            }
            expect(walk).toMatchObject({ phase: 'home', over: true });
            expect(breath).toBe(true);
            expect(heard).not.toContain('calm');
            expect(least).toBeGreaterThan(0.7);
            expect(stroke).toBe(0);
        }
    }, 60000);

    test('and leaves are not sent after somebody who is being run after', () => {
        const walk = K.createWalk(woods, C, { seed: 3, from: 5 });
        const gusts = [];
        for (let t = 0; t < 25; t += DT) gusts.push(...K.stepWalk(walk, { yaw: walk.me.yaw, pitch: 0 }, { forward: 1 }, DT).filter(({ type }) => type === 'gust'));
        expect(gusts.length).toBeGreaterThan(0);
        expect(gusts.every(({ alone }) => alone === false)).toBe(true);
    });
});

describe('SHE IS IN THE LIGHTNING', () => {
    test('far off, and then close, and then not there: every time, and once a walk', () => {
        for (const seed of [...seeds, 7, 8]) {
            const seen = [];
            const back = [];
            const walk = stroll({ seed, see: (event) => {
                if (event.type === 'seen') seen.push(event);
                if (event.type === 'relit' && event.storm) back.push(event.storm);
                if (event.type === 'caught') expect(seen.length === 0 || seen.length === 3).toBe(true);
            } });
            expect(seen.map(({ count, there }) => [count, there])).toEqual([[0, true], [1, true], [2, false]]);
            expect(seen[0].gap).toBeGreaterThan(7.5);
            expect(seen[1].gap).toBeLessThan(6.5);
            expect(seen[1].gap).toBeGreaterThan(3);
            // THE FLASHLIGHT ALWAYS COMES BACK.
            expect(back).toEqual([1, 3]);
            expect(walk.stormy).toBe(false);
        }
        const heard = [];
        stroll({ seed: 1, storm: false, see: ({ type }) => heard.push(type) });
        expect(heard).not.toContain('seen');
    }, 60000);

    test('she is in front of them with nothing in the way, and she does not move in it', () => {
        for (const seed of seeds) stroll({
            seed, most: 25,
            see: (event, walk) => {
                if (event.type !== 'seen' || !event.there) return;
                const { me } = walk;
                expect(Math.abs(wrap(toward(me, event) - me.yaw))).toBeLessThan(0.3);
                expect(blocked({ x: me.x, y: W.eye, z: me.z }, { x: event.x, y: 1.5, z: event.z }, woods)).toBe(false);
                expect(standable(event.x, event.z, woods, 0.3)).toBe(true);
                expect(walk.torch.on).toBe(false);
            },
            each: (walk, before) => {
                if (before.flash > W.sky.strokes.holds && walk.sky.flash > W.sky.strokes.holds && before.mode === walk.her.mode && walk.her.mode !== 'away') expect(placeOf(walk.her)).toEqual(before.her);
            }
        });
    }, 60000);

    test('NOTHING ELSE IS AFTER THEM WHILE THEIR FLASHLIGHT IS OUT FOR IT: nobody stops for what they cannot see', () => {
        let stormed = 0;
        for (const seed of [...seeds, 7, 8, 9, 10]) stroll({
            seed, most: 25,
            each: (walk) => {
                if (!walk.storm) return;
                stormed += 1;
                expect(walk.figures.blind.mode === 'coming' && walk.figures.blind.mind === 'hunt').toBe(false);
                expect(walk.phase).toBe('walking');
                expect(K.lookAway(walk)).toBeFalsy();
            }
        });
        expect(stormed).toBeGreaterThan(1000);
    }, 60000);

    test('NEVER MORE FLASHES THAN ANYBODY SHOULD BE SHOWN (comfort.js), whatever asks for them', () => {
        const walk = K.createWalk(woods, C, { seed: 1, from: 3 });
        const at = [];
        for (let t = 0; t < 6; t += DT) {
            if (strike(walk, {})) at.push(walk.sky.clock);
            K.stepWalk(walk, { yaw: 0, pitch: 0 }, {}, DT);
        }
        expect(at.length).toBeGreaterThan(2);
        for (const one of at) expect(at.filter((other) => other >= one && other < one + 1).length).toBeLessThanOrEqual(3);
        // And in a walk, they are seconds apart.
        for (const seed of seeds) {
            const strokes = [];
            stroll({ seed, see: (event, on) => { if (event.type === 'stroke') strokes.push(on.sky.clock); } });
            for (let i = 1; i < strokes.length; i++) expect(strokes[i] - strokes[i - 1]).toBeGreaterThan(1.2);
        }
    }, 60000);

    test('a stroke waits for somebody to be seen by it, and does not move them there', () => {
        const walk = K.createWalk(woods, C, { seed: 2, from: 3 });
        walk.due = [];
        const { me } = walk;
        expect(isInPicture(walk, 0.8)).toBe(false);
        const way = [0.6, -0.6, 0.7, -0.7, 0.5, -0.5].find((off) => { const at = { x: me.x + Math.sin(me.yaw + off) * 9, z: me.z - Math.cos(me.yaw + off) * 9 }; return !blocked({ x: me.x, y: W.eye, z: me.z }, { x: at.x, y: W.eye - 0.1, z: at.z }, woods); });
        K.stand(walk, walk.figures.blind, { x: me.x + Math.sin(me.yaw + way) * 9, z: me.z - Math.cos(me.yaw + way) * 9 }, 'coming');
        expect(isInPicture(walk, 0.8)).toBe(true);
        // (Not in a picture narrower than that, and not in the flashlight.)
        expect(isInPicture(walk, 0.3)).toBe(false);
    });
});

describe('THE BARE FEET ON THE WAY HOME', () => {
    const home = (seed) => K.createWalk(woods, C, { seed, from: 5 });

    test('they are laid at the fifth lantern, go to the cabin, and stop short of its door', () => {
        expect(K.createWalk(woods, C, { seed: 1, from: 4 }).prints).toBe(null);
        for (const seed of seeds) {
            const { list } = home(seed).prints;
            expect(list.length).toBeGreaterThan(20);
            expect(list.length).toBeLessThanOrEqual(W.prints.most);
            const last = list[list.length - 1];
            expect(flat(last, C.home)).toBeGreaterThanOrEqual(W.prints.stops - 0.01);
            expect(flat(last, C.home)).toBeLessThan(W.prints.stops + 1.5);
            // Left and right, a step at a time, and none of them in a tree.
            for (let i = 1; i < list.length; i++) {
                if (list[i].side !== list[i - 1].side) expect(flat(list[i], list[i - 1])).toBeLessThan(1);
                expect(standable(list[i].x, list[i].z, woods, 0)).toBe(true);
            }
        }
    });

    test('they are found the once, by the flashlight', () => {
        const walk = home(1);
        walk.show = null;
        walk.last = null;
        const found = (yaw, seconds = 0.5) => { let n = 0; for (let t = 0; t < seconds; t += DT) n += K.stepWalk(walk, { yaw, pitch: 0 }, {}, DT).filter(({ type }) => type === 'prints').length; return n; };
        const on = toward(walk.me, walk.prints.list[walk.prints.list.length - 1]);
        walk.torch.on = false;
        walk.falter.left = 0.4;
        expect(found(on, 0.2)).toBe(0);
        let total = 0;
        for (let i = 0; i < 12; i++) total += found(on);
        expect(total).toBe(1);
        expect(walk.prints.found).toBe(true);
    });
});

describe('drawn', () => {
    const build = (mobile = false) => { const scene = new THREE.Scene(); return createWalkAir(scene, C, W, { mobile }); };
    const eyeOf = ({ me }) => ({ x: me.x, y: W.eye, z: me.z });
    const worldAt = (from, sky = {}, torch = true) => {
        const walk = K.createWalk(woods, C, { seed: 1, from });
        Object.assign(walk.sky, sky);
        walk.torch.on = torch;
        return walk;
    };
    /** Each point of a mesh that is not black. */
    const lit = ({ geometry: { attributes: { position, color } } }, count = position.count) => Array.from({ length: count }, (_, i) => i)
        .filter((i) => color.getX(i) + color.getY(i) + color.getZ(i) > 0.002)
        .map((i) => ({ x: position.getX(i), y: position.getY(i), z: position.getZ(i), bright: color.getX(i) + color.getY(i) + color.getZ(i) }));

    test('NOTHING OF IT IS THERE ON A STILL NIGHT, if there were one', () => {
        const air = build();
        const walk = worldAt(0, { leaves: 0, rain: 0, mist: 0 });
        air.update(walk, { eye: eyeOf(walk) });
        for (const key of ['leaves', 'rain', 'splashes', 'mist', 'prints']) expect(`${key} ${air[key].visible}`).toBe(`${key} false`);
    });

    test('MIST WITH NO LIGHT ON IT IS NOT THERE: it is black, and added to the picture, so it is no gray veil', () => {
        const air = build();
        const dark = worldAt(3, { mist: 1, clock: 30 }, false);
        // (Away from every lantern.)
        for (const one of dark.lanterns) one.level = 0;
        air.update(dark, { eye: eyeOf(dark) });
        expect(air.mist.visible).toBe(true);
        expect(lit(air.mist)).toEqual([]);
        expect(air.mist.material.blending).toBe(THREE.AdditiveBlending);
        // With the flashlight on, all that is lit is in the beam.
        dark.torch.on = true;
        air.update(dark, { eye: eyeOf(dark) });
        const seen = lit(air.mist);
        expect(seen.length).toBeGreaterThan(20);
        for (const one of seen) expect(Math.abs(wrap(toward(dark.me, one) - dark.me.yaw))).toBeLessThan(C.torch.angle + 0.35);
        // IT IS AS HIGH AS A WAIST, or a shoulder where it is thick, and there
        // is always a face over it. Nor is there enough of it anywhere, one
        // bank behind another, to hide anybody: it was, at first, a white
        // wall with the smile in it.
        expect(Math.max(...seen.map(({ y }) => y))).toBeGreaterThan(0.8);
        expect(Math.max(...seen.map(({ y }) => y))).toBeLessThan(1.45);
        const { rows, across, heights } = AIR.mist;
        const { color } = air.mist.geometry.attributes;
        for (let c = 0; c < across; c++) for (let h = 0; h < heights.length; h++) {
            let through = 0;
            for (let r = 0; r < rows; r++) through += color.getY((r * across + c) * heights.length + h);
            expect(through).toBeLessThan(0.4);
        }
        // And in a flash it is everywhere.
        dark.sky.flash = 1;
        air.update(dark, { eye: eyeOf(dark) });
        expect(lit(air.mist).length).toBeGreaterThan(seen.length * 1.5);
    });

    test('it is parted where something has been, and closes again', () => {
        const wake = [{ who: 'blind', x: 0, z: 0, at: 10 }];
        expect(partedAt(0, 0, wake, 10, 7)).toBeLessThan(0.05);
        expect(partedAt(0, 0, wake, 14, 7)).toBeGreaterThan(0.15);
        expect(partedAt(0, 0, wake, 17, 7)).toBe(1);
        expect(partedAt(3, 0, wake, 10, 7)).toBe(1);
        // (There is some of it everywhere, for a way through it to be seen, and
        // a good deal more in some places than others.)
        const banks = Array.from({ length: 400 }, (_, i) => mistAt((i % 20) * 0.9, Math.floor(i / 20) * 0.9, 5));
        expect(banks.filter((thick) => thick > 0.75).length).toBeGreaterThan(40);
        expect(banks.filter((thick) => thick < 0.3).length).toBeGreaterThan(40);
        for (let i = 0; i < 300; i++) {
            const thick = mistAt(i * 0.37, i * -0.61, i);
            expect(thick).toBeGreaterThan(0.12);
            expect(thick).toBeLessThanOrEqual(1);
        }
    });

    test('something walking leaves its way in the mist, and the way is as old as the walking', () => {
        const walk = K.createWalk(woods, C, { seed: 1, from: 3 });
        walk.due = [];
        // (And nobody in the lightning.)
        walk.stir.stood = 1;
        walk.W = { ...walk.W, stir: { ...walk.W.stir, often: 0 } };
        const { blind } = walk.figures;
        K.stand(walk, blind, { x: walk.me.x + 5, z: walk.me.z }, 'coming');
        for (let t = 0; t < 3; t += DT) {
            blind.x += 0.03;
            K.stepWalk(walk, { yaw: 0, pitch: 0 }, {}, DT);
        }
        expect(walk.sky.wakes.length).toBeGreaterThan(3);
        const ages = walk.sky.wakes.map(({ at }) => at);
        expect(ages).toEqual([...ages].sort((a, b) => a - b));
        Object.assign(blind, { mode: 'away' });
        for (let t = 0; t < W.sky.wake.lasts + 0.2; t += DT) K.stepWalk(walk, { yaw: 0, pitch: 0 }, {}, DT);
        expect(walk.sky.wakes).toEqual([]);
    });

    test('THE RAIN AND THE LEAVES ARE IN THE WOODS, and are not carried along by whoever is walking', () => {
        const air = build();
        const walk = worldAt(4, { rain: 1, leaves: 1, gust: 0.5, blown: 3, clock: 5 });
        const at = () => Array.from(air.rain.geometry.attributes.position.array);
        const leaf = (i) => { const m = new THREE.Matrix4(); air.leaves.getMatrixAt(i, m); return new THREE.Vector3().setFromMatrixPosition(m); };
        air.update(walk, { eye: eyeOf(walk) });
        const [before, leaves] = [at(), Array.from({ length: AIR.leaves.count }, (_, i) => leaf(i))];
        walk.me.x += 1;
        air.update(walk, { eye: eyeOf(walk) });
        const after = at();
        const same = Array.from({ length: AIR.rain.count }, (_, i) => i).filter((i) => Math.abs(after[i * 6] - before[i * 6]) < 1e-3 && Math.abs(after[i * 6 + 2] - before[i * 6 + 2]) < 1e-3);
        expect(same.length).toBeGreaterThan(AIR.rain.count * 0.8);
        const still = leaves.filter((one, i) => one.distanceTo(leaf(i)) < 1e-3);
        expect(still.length).toBeGreaterThan(AIR.leaves.count * 0.8);
        // ALL OF IT ROUND THEM, and none in their eye.
        for (let i = 0; i < AIR.rain.count; i++) expect(Math.abs(after[i * 6] - walk.me.x)).toBeLessThanOrEqual(AIR.rain.box / 2 + 1e-3);
        for (let i = 0; i < AIR.leaves.count; i++) { const m = new THREE.Matrix4(); air.leaves.getMatrixAt(i, m); const size = new THREE.Vector3().setFromMatrixScale(m).x; if (leaf(i).distanceTo(new THREE.Vector3(walk.me.x, W.eye, walk.me.z)) < AIR.leaves.clear) expect(size).toBeLessThan(0.001); }
        // Rain in the dark is not there either.
        walk.torch.on = false;
        air.update(walk, { eye: eyeOf(walk) });
        expect(lit(air.rain)).toEqual([]);
        expect(lit(air.splashes)).toEqual([]);
    });

    test('the leaves are on the ground when the wind stops', () => {
        const air = build();
        const walk = worldAt(1, { leaves: 1, gust: 1, blown: 20 });
        const heights = () => Array.from({ length: air.leaves.count }, (_, i) => { const m = new THREE.Matrix4(); air.leaves.getMatrixAt(i, m); return new THREE.Vector3().setFromMatrixPosition(m).y; });
        air.update(walk, { eye: eyeOf(walk) });
        expect(Math.max(...heights())).toBeGreaterThan(1.2);
        walk.sky.gust = 0;
        air.update(walk, { eye: eyeOf(walk) });
        expect(Math.max(...heights())).toBeLessThan(0.05);
        // FOR WHOEVER ASKS FOR LESS MOTION they never leave it, and the rain
        // is not drawn.
        Object.assign(walk.sky, { gust: 1, rain: 1 });
        air.update(walk, { eye: eyeOf(walk), still: true });
        expect(Math.max(...heights())).toBeLessThan(0.05);
        expect(air.rain.visible).toBe(false);
        expect(air.splashes.visible).toBe(false);
    });

    test('the prints are where they were laid, both feet the right way up, and only bright in a light', () => {
        const air = build(true);
        const walk = K.createWalk(woods, C, { seed: 1, from: 5 });
        walk.torch.on = false;
        for (const one of walk.lanterns) one.level = 0;
        air.update(walk, { eye: eyeOf(walk) });
        // (Those near enough to be seen, and no others: the fog has the rest.)
        const list = walk.prints.list.filter((one) => flat(one, walk.me) < 11);
        expect(list.length).toBeGreaterThan(8);
        expect(list.length).toBeLessThan(walk.prints.list.length);
        expect(air.prints.count).toBe(list.length);
        const m = new THREE.Matrix4();
        for (const [i, one] of list.entries()) {
            air.prints.getMatrixAt(i, m);
            expect(new THREE.Vector3().setFromMatrixPosition(m).distanceTo(new THREE.Vector3(one.x, 0, one.z))).toBeLessThan(0.05);
            expect(Math.sign(m.determinant())).toBe(one.side);
        }
        const brightest = () => { const c = new THREE.Color(); let most = 0; for (let i = 0; i < air.prints.count; i++) { air.prints.getColorAt(i, c); most = Math.max(most, c.r); } return most; };
        expect(brightest()).toBeLessThan(0.1);
        walk.torch.on = true;
        Object.assign(walk.me, { yaw: toward(walk.me, list[Math.floor(list.length * 0.6)]) });
        air.update(walk, { eye: eyeOf(walk) });
        expect(brightest()).toBeGreaterThan(0.6);
    });

    test('AND THERE IS A WAY THROUGH THE MIST WHERE THEY WENT, with all of them in it', () => {
        const { list } = K.createWalk(woods, C, { seed: 1, from: 5 }).prints;
        for (const one of list) expect(troddenAt(one.x, one.z, list)).toBe(0);
        const { x, z, yaw } = list[Math.floor(list.length / 2)];
        const beside = (off) => troddenAt(x + Math.cos(yaw) * off, z + Math.sin(yaw) * off, list);
        expect(beside(2.2)).toBe(1);
        expect(beside(0.9)).toBeLessThan(0.6);
        // AND IT IS DRAWN SO: the same mist from the same place, and none of
        // it over a print.
        const air = build();
        const home = worldAt(5, { mist: 1, clock: 30 });
        const [first] = home.prints.list;
        Object.assign(home.me, { x: first.x, z: first.z, yaw: first.yaw });
        const over = () => {
            home.sky.flash = 1;
            air.update(home, { eye: eyeOf(home) });
            return lit(air.mist).filter((point) => list.some((print) => flat(print, point) < 0.4)).length;
        };
        expect(over()).toBe(0);
        home.prints = null;
        expect(over()).toBeGreaterThan(10);
    });

    test('a foot has a heel, an arch on the inside, and five toes, and can be seen from above on either foot', () => {
        const points = footShape();
        expect(points.length % 9).toBe(0);
        const up = [];
        for (let i = 0; i < points.length; i += 9) {
            const [a, b, c] = [0, 3, 6].map((o) => new THREE.Vector3(...points.slice(i + o, i + o + 3)));
            up.push(Math.sign(b.sub(a).cross(c.sub(a)).y));
        }
        // (A left foot is this one turned over: each side is there twice.)
        expect(up.filter((side) => side > 0).length).toBe(up.filter((side) => side < 0).length);
        const zs = Array.from(points).filter((_, i) => i % 3 === 2);
        expect(Math.max(...zs) - Math.min(...zs)).toBeCloseTo(1, 1);
    });
});
