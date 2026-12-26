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
const { createWalkAir, mistAt, partedAt, footShape, AIR } = await import('../www/nightmare/js/walkair.js');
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

describe('each stretch has weather of its own', () => {
    test('IT BUILDS, A LANTERN AT A TIME, and the first of it is as it always was', () => {
        const legs = W.sky.legs;
        expect(legs).toHaveLength(6);
        expect(legs[0]).toEqual({ wind: 0.32, leaves: 0, mist: 0, cloud: 0 });
        expect(legs.map(({ leaves }) => leaves > 0)).toEqual([false, true, true, true, true, false]);
        expect(legs.map(({ mist }) => mist > 0)).toEqual([false, false, true, true, false, false]);
        expect(legs.map(({ strokes }) => Boolean(strokes))).toEqual([false, false, false, true, true, false]);
        expect(legs.map(({ rain }) => Boolean(rain))).toEqual([false, false, false, false, true, false]);
        // (AND THE WAY HOME IS THE QUIETEST OF THEM.)
        expect(Math.min(...legs.map(({ wind }) => wind))).toBe(legs[5].wind);
    });

    test('there is none before the first lantern, and one stretch turns into the next slowly', () => {
        const heard = [];
        const walk = stroll({ from: 0, only: [], see: ({ type }) => heard.push(type) });
        for (const type of ['gust', 'calm', 'rain', 'stroke']) expect(heard).not.toContain(type);
        expect(walk.leg).toBe(1);
        expect(walk.sky.leaves).toBeLessThan(0.1);
        for (let t = 0; t < 10; t += DT) K.stepWalk(walk, { yaw: 0, pitch: 0 }, {}, DT);
        expect(walk.sky.leaves).toBeGreaterThan(0.9);
    });
});

describe('THE WIND STOPS BECAUSE SOMETHING IS CLOSE', () => {
    test('never for nothing, and it is blowing first', () => {
        let calms = 0;
        for (const seed of seeds) for (const from of [1, 2, 3]) {
            let [most, last] = [0, null];
            stroll({
                seed, from, most: 40,
                see: (event, walk) => {
                    if (event.type !== 'calm') return;
                    calms += 1;
                    expect(closing(walk)).toBeLessThanOrEqual(W.sky.calm.near);
                    last = walk.time;
                },
                each: (walk) => {
                    most = Math.max(most, walk.sky.gust);
                    // Gone in half a second, leaves and all.
                    if (last !== null && walk.sky.calm > 0 && walk.time - last > 0.5) {
                        expect(walk.sky.wind).toBeLessThan(0.02);
                        expect(walk.sky.gust).toBeLessThan(0.02);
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
        const at = (gap) => K.stand(walk, walk.her, { x: me.x, z: me.z + gap }, 'coming');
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

describe('THE RAIN STOPS DEAD', () => {
    test('for her breath, the same moment, or for the lantern: it never covers what is to be listened to', () => {
        const ends = [];
        for (const seed of [...seeds, 7, 8]) stroll({
            seed,
            see: (event, walk) => {
                if (event.type === 'breath' && event.who === 'her') expect(walk.sky.rain).toBe(0);
                if (event.type === 'dry') ends.push(event.breath ? 'breath' : walk.leg === 5 ? 'lantern' : 'time');
            }
        });
        expect(ends.length).toBeGreaterThanOrEqual(6);
        expect(ends).toContain('breath');
        expect(ends).not.toContain('time');
    }, 60000);

    test('and never goes on for ever, with nobody there', () => {
        const walk = K.createWalk(woods, C, { seed: 1, from: 4, storm: false });
        walk.due = [];
        walk.legFrom = { x: walk.me.x + 5, z: walk.me.z };
        let dry = null;
        for (let t = 0; t < 60 && dry === null; t += DT) if (K.stepWalk(walk, { yaw: 0, pitch: 0 }, {}, DT).some(({ type }) => type === 'dry')) dry = t;
        expect(dry).toBeGreaterThan(W.sky.rain.most - 1);
        expect(dry).toBeLessThan(W.sky.rain.most + 1);
        // THERE IS NO WIND AFTER IT, and it does not start again.
        expect(walk.sky.air).toBe(0);
        for (let t = 0; t < 20; t += DT) expect(K.stepWalk(walk, { yaw: 0, pitch: 0 }, {}, DT).map(({ type }) => type)).not.toContain('rain');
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

    test('they are laid at the fifth lantern, go to the fire, and stop short of it', () => {
        expect(K.createWalk(woods, C, { seed: 1, from: 4 }).prints).toBe(null);
        for (const seed of seeds) {
            const { list } = home(seed).prints;
            expect(list.length).toBeGreaterThan(20);
            expect(list.length).toBeLessThanOrEqual(W.prints.most);
            const last = list[list.length - 1];
            expect(flat(last, C.fire.at)).toBeGreaterThan(W.prints.stops - 1);
            expect(flat(last, C.fire.at)).toBeLessThan(W.prints.stops + 1.5);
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

    test('NOTHING OF IT IS THERE ON A STILL NIGHT', () => {
        const air = build();
        const walk = worldAt(0);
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
        // IT IS KNEE HIGH, and never bright enough to hide anybody.
        expect(Math.max(...seen.map(({ y }) => y))).toBeLessThan(1.2);
        expect(Math.max(...seen.map(({ bright }) => bright))).toBeLessThan(0.35);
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
        // (There is some of it everywhere, for a way through it to be seen.)
        for (let i = 0; i < 300; i++) {
            const thick = mistAt(i * 0.37, i * -0.61, i);
            expect(thick).toBeGreaterThan(0.2);
            expect(thick).toBeLessThanOrEqual(1);
        }
    });

    test('something walking leaves its way in the mist, and the way is as old as the walking', () => {
        const walk = K.createWalk(woods, C, { seed: 1, from: 3 });
        walk.due = [];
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
        const { list } = walk.prints;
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
