// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * What is thrown into the air (www/titan/js/motes.js, and moteview.js which
 * draws it): spray, dust, clods and pieces of stone.
 *
 * WHAT IS HELD HERE. A mote's place is closed form, so it is the same on
 * any screen and holds in a pause. Gravity is the real one, so a thing this
 * size takes seconds and reads as large. Each recipe is the same list for
 * the same seed, is the shape its words say (a core over a crown, a ring
 * along the ground), and thins for a phone without changing shape. And a
 * splash is no longer three white boxes (Steve's look at T6).
 */
import { readFile } from 'node:fs/promises';
import { loadRealThree } from './helpers/real-three.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const {
    GRAVITY, moteAt, riseOf, throwFor, shareOf, splashOf, foamRingAt, footfallOf, breachOf, shatterOf, impactOf,
    plateOf, fallOf, chunksOf, blastOf, climbDustOf
} = await import('../www/titan/js/motes.js');
const { fallPlan, openingTowers, doomed } = await import('../www/titan/js/skyline.js');
const { createMoteView } = await import('../www/titan/js/moteview.js');
const { buildScene } = await import('../www/titan/js/stage.js');

const M = CONFIG.motes;
const SEA = CONFIG.sea.level;

/** The highest a mote gets, and when, sampled finely. */
function peakOf(mote, wind = 0) {
    let best = { y: -Infinity, t: 0 };
    for (let t = 0; t < mote.life; t += 0.02) {
        const now = moteAt(mote, t, wind);
        if (now && now.point[1] > best.y) best = { y: now.point[1], t };
    }
    return best;
}

describe('the house rules', () => {
    test('motes.js is pure: no renderer, no page, no clock, and no unseeded chance', async () => {
        const source = await readFile(new URL('../www/titan/js/motes.js', import.meta.url), 'utf8');
        expect(source).not.toMatch(/\bTHREE\b\./);
        expect(source).not.toMatch(/Math\.random|Date\.now|performance\.|document\.|window\./);
        const imports = [...source.matchAll(/from '([^']+)'/g)].map((match) => match[1]);
        expect(imports).toEqual(['./stone.min.js']);
    });

    test('the view imports no rule: what is thrown into the air can decide nothing', async () => {
        const source = await readFile(new URL('../www/titan/js/moteview.js', import.meta.url), 'utf8');
        const imports = [...source.matchAll(/from '([^']+)'/g)].map((match) => match[1]);
        expect(imports.sort()).toEqual(['./effects.min.js', './landmarkview.min.js', './motes.min.js']);
    });
});

describe('one mote', () => {
    const drop = { at: [10, 2, -30], v: [3, 20, -4], size: 2, life: 6 };

    test('it is nowhere before it begins and nowhere once its life is over', () => {
        expect(moteAt(drop, -0.01)).toBeNull();
        expect(moteAt(drop, 6)).toBeNull();
        expect(moteAt(drop, 0)).not.toBeNull();
        expect(moteAt(drop, 5.99)).not.toBeNull();
    });

    test('WITH NO AIR IT IS A THROWN STONE: the closed form is what stepping it a thousandth of a second at a time gives', () => {
        let p = drop.at.slice();
        let v = drop.v.slice();
        const dt = 0.0005;
        for (let t = 0; t < 2.5 - 1e-9; t += dt) {
            // Midpoint, which is exact for a constant pull.
            p = [p[0] + v[0] * dt, p[1] + v[1] * dt - GRAVITY * dt * dt / 2, p[2] + v[2] * dt];
            v = [v[0], v[1] - GRAVITY * dt, v[2]];
        }
        const now = moteAt(drop, 2.5);
        now.point.forEach((value, i) => expect(value).toBeCloseTo(p[i], 6));
    });

    test('GRAVITY IS THE REAL ONE, so a thing thrown forty meters up takes nearly three seconds to get there', () => {
        expect(GRAVITY).toBeCloseTo(9.81, 2);
        const speed = throwFor(40);
        expect(riseOf(speed)).toBeCloseTo(40, 9);
        const top = peakOf({ at: [0, 0, 0], v: [0, speed, 0], size: 1, life: 10 });
        expect(top.y).toBeCloseTo(40, 1);
        expect(top.t).toBeGreaterThan(2.7);
        expect(top.t).toBeLessThan(3.0);
    });

    test('with drag it slows to a steady fall and a steady drift with the wind, and with none the wind does not touch it', () => {
        const puff = { at: [0, 50, 0], v: [12, 6, -5], size: 4, life: 60, drag: 0.8, gravity: 2, wind: 6 };
        const a = moteAt(puff, 30, 1).point;
        const b = moteAt(puff, 31, 1).point;
        // A second apart, late on: falling at gravity over drag, drifting at the wind's own speed.
        expect(b[1] - a[1]).toBeCloseTo(-2 / 0.8, 4);
        expect(b[0] - a[0]).toBeCloseTo(6, 4);
        expect(b[2] - a[2]).toBeCloseTo(0, 4);
        // What it began with carried it v / drag and no further.
        expect(moteAt(puff, 30, 0).point[0]).toBeCloseTo(12 / 0.8, 3);
        expect(moteAt(drop, 2, 1).point).toEqual(moteAt(drop, 2, 0).point);
    });

    test('it is gone when it comes down to its floor, and not before it has left it', () => {
        const clod = { at: [0, 0.5, 0], v: [4, 12, 0], size: 1, life: 30, floor: 0, solid: true, spin: 2 };
        expect(moteAt(clod, 0)).not.toBeNull();
        expect(moteAt(clod, 1.2)).not.toBeNull();
        // Up and down again in 2 v / g, and a little for the half meter.
        const lands = (12 + Math.sqrt(144 + 2 * GRAVITY * 0.5)) / GRAVITY;
        expect(moteAt(clod, lands - 0.02)).not.toBeNull();
        expect(moteAt(clod, lands + 0.02)).toBeNull();
    });

    test('A SOFT MOTE FADES BY SHRINKING: in at once, swelling as it goes, and away to nothing over the last third', () => {
        const puff = { at: [0, 0, 0], v: [0, 0, 0], size: 4, life: 10, grow: 3, gravity: 0 };
        expect(moteAt(puff, 0).size).toBe(0);
        expect(moteAt(puff, 1).size).toBeCloseTo(4 * 1.2, 9);
        expect(moteAt(puff, 5).size).toBeCloseTo(4 * 2, 9);
        expect(moteAt(puff, 8).size).toBeLessThan(moteAt(puff, 6).size);
        expect(moteAt(puff, 9.99).size).toBeLessThan(0.01);
        // Never a jump: no two samples a frame apart differ by much.
        let last = 0;
        for (let t = 0; t < 10; t += 1 / 60) {
            const size = moteAt(puff, t).size;
            expect(Math.abs(size - last)).toBeLessThan(0.8);
            last = size;
        }
    });

    test('a solid one keeps its size, tumbles at its own rate, and is gone quickly at the end', () => {
        const slab = { at: [0, 0, 0], v: [0, 0, 0], size: 5, life: 8, gravity: 0, solid: true, spin: 1.5 };
        expect(moteAt(slab, 0.01).size).toBe(5);
        expect(moteAt(slab, 6).size).toBe(5);
        expect(moteAt(slab, 7.9).size).toBeLessThan(1);
        expect(moteAt(slab, 4).turn).toBeCloseTo(6, 9);
    });

    test('a share of a count is at least one of anything there was any of', () => {
        expect(shareOf(20, 1)).toBe(20);
        expect(shareOf(20, 0.5)).toBe(10);
        expect(shareOf(3, 0.1)).toBe(1);
        expect(shareOf(0, 1)).toBe(0);
        expect(shareOf(20, 7)).toBe(20);
    });
});

describe('A SPLASH IS NOT THREE WHITE BOXES (Steve\'s look at T6)', () => {
    const S = M.splash;
    const at = [-300, SEA, -250];
    const splash = splashOf(at, 11, S);
    const core = splash.slice(0, S.core.count);
    const crown = splash.slice(S.core.count, S.core.count + S.crown.count);
    const mist = splash.slice(S.core.count + S.crown.count);

    test('it is dozens of things, each going its own way, and the same splash for the same seed', () => {
        expect(splash).toHaveLength(S.core.count + S.crown.count + S.mist.count);
        expect(splash.length).toBeGreaterThan(40);
        expect(splashOf(at, 11, S)).toEqual(splash);
        expect(splashOf(at, 12, S)).not.toEqual(splash);
        const ways = new Set(splash.map((mote) => mote.v.map((v) => v.toFixed(2)).join(',')));
        expect(ways.size).toBe(splash.length);
        // None of it solid: water, not rock.
        expect(splash.some((mote) => mote.solid)).toBe(false);
    });

    test('A CORE STANDS OVER A CROWN: the core jets to between its two heights, and the crown is lower and wider', () => {
        const coreTops = core.map((mote) => peakOf(mote).y - SEA);
        const crownTops = crown.map((mote) => peakOf(mote).y - SEA);
        expect(Math.max(...coreTops)).toBeGreaterThan(S.core.height[1] * 0.8);
        for (const top of coreTops) {
            expect(top).toBeGreaterThan(S.core.height[0] - 0.5);
            expect(top).toBeLessThan(S.core.height[1] + 0.5);
        }
        expect(Math.max(...crownTops)).toBeLessThan(Math.max(...coreTops));
        const reach = (list, t) => Math.max(...list.map((mote) => { const p = moteAt(mote, t).point; return Math.hypot(p[0] - at[0], p[2] - at[2]); }));
        expect(reach(crown, 2)).toBeGreaterThan(reach(core, 2) * 1.5);
        // The crown leaves from a ring round the middle, evenly.
        const angles = crown.map((mote) => Math.atan2(mote.at[2] - at[2], mote.at[0] - at[0])).sort((a, b) => a - b);
        for (let i = 1; i < angles.length; i++) expect(angles[i] - angles[i - 1]).toBeLessThan(Math.PI * 2 / S.crown.count * 2);
    });

    test('IT IS AS TALL AS A SPLASH A TITAN\'S WORLD WOULD MAKE, and takes as long: seconds up, and seconds down', () => {
        const tallest = core.map(peakOf).sort((a, b) => b.y - a.y)[0];
        expect(tallest.y - SEA).toBeGreaterThan(30);
        expect(tallest.y - SEA).toBeLessThan(50);
        expect(tallest.t).toBeGreaterThan(2.4);
        // And it has come down to the water again before its life is out.
        for (const mote of [...core, ...crown]) {
            let gone = null;
            for (let t = 0.1; t < mote.life && gone === null; t += 0.05) if (!moteAt(mote, t)) gone = t;
            expect(gone).not.toBeNull();
        }
    });

    test('no drop is ever under the water it came out of', () => {
        for (const mote of splash) {
            for (let t = 0; t < mote.life; t += 0.1) {
                const now = moteAt(mote, t, 1);
                if (now) expect(now.point[1]).toBeGreaterThan(SEA - 0.6);
            }
        }
    });

    test('the mist hangs after the water has come down, and leans with the wind', () => {
        expect(mist).toHaveLength(S.mist.count);
        for (const mote of mist) {
            expect(mote.life).toBeGreaterThanOrEqual(S.mist.life[0]);
            const still = moteAt(mote, 3.5, 0).point;
            const blown = moteAt(mote, 3.5, 1).point;
            expect(blown[0]).toBeGreaterThan(still[0] + 8);
            expect(blown[1]).toBeCloseTo(still[1], 9);
            // It stays low: it never climbs over the core.
            expect(peakOf(mote).y - SEA).toBeLessThan(S.core.height[1]);
        }
        expect(S.mistColor).not.toBe(S.color);
    });

    test('a phone gets half of it, in the same shape', () => {
        const half = splashOf(at, 11, S, 0.5);
        expect(half.length).toBe(Math.round(S.core.count / 2) + Math.round(S.crown.count / 2) + Math.round(S.mist.count / 2));
        expect(Math.max(...half.map((mote) => peakOf(mote).y)) - SEA).toBeGreaterThan(S.core.height[0]);
    });

    test('the ring of foam spreads fast and slows, thins as it goes, and is gone at the end', () => {
        const ring = CONFIG.ambient.pieces.wreckage.splash;
        expect(foamRingAt(-0.1, ring)).toBeNull();
        expect(foamRingAt(ring.life, ring)).toBeNull();
        const early = foamRingAt(ring.life * 0.25, ring);
        const late = foamRingAt(ring.life * 0.75, ring);
        expect(early.radius).toBeGreaterThan(ring.radius * 0.4);
        expect(late.radius).toBeGreaterThan(early.radius);
        expect(late.radius).toBeLessThan(ring.radius);
        // It covers less ground in its third quarter than in its first.
        expect(late.radius - foamRingAt(ring.life * 0.5, ring).radius).toBeLessThan(early.radius * 0.5);
        expect(late.share).toBeLessThan(early.share);
        expect(foamRingAt(0, ring)).toEqual({ radius: 0, share: 1 });
    });
});

describe('a foot comes down', () => {
    const F = M.footfall;
    const spot = { x: 20, z: -300 };
    const walker = footfallOf(spot, 14, 5, F);
    const apex = footfallOf(spot, 28, 5, F);
    const far = (mote, t) => { const p = moteAt(mote, t).point; return Math.hypot(p[0] - spot.x, p[2] - spot.z); };

    test('A RING OF DUST IS DRIVEN OUT ALONG THE GROUND: every puff ends further from the foot than it began, and stays low', () => {
        const ring = walker.filter((mote) => !mote.solid);
        expect(ring).toHaveLength(F.ring.count);
        for (const mote of ring) {
            expect(far(mote, 1.5)).toBeGreaterThan(far(mote, 0) + 8);
            expect(moteAt(mote, 1.5).point[1]).toBeLessThan(12);
            expect(moteAt(mote, 0).point[1]).toBeGreaterThan(0);
        }
        // All the way round, not off to one side.
        const cx = ring.reduce((sum, mote) => sum + moteAt(mote, 1.5).point[0], 0) / ring.length;
        const cz = ring.reduce((sum, mote) => sum + moteAt(mote, 1.5).point[2], 0) / ring.length;
        expect(Math.hypot(cx - spot.x, cz - spot.z)).toBeLessThan(6);
        // In more than one shade, since dust the color of the ground is not seen on it.
        expect(new Set(ring.map((mote) => mote.color)).size).toBeGreaterThan(1);
        expect(F.colors).not.toContain(CONFIG.world.ground.color);
    });

    test('clods are kicked up and land again: solid, tumbling, gone at the ground', () => {
        const clods = walker.filter((mote) => mote.solid);
        expect(clods).toHaveLength(F.clods.count);
        for (const mote of clods) {
            expect(mote.floor).toBe(0);
            expect(mote.spin).toBeGreaterThan(0);
            const top = peakOf(mote);
            expect(top.y).toBeGreaterThan(F.clods.height[0] * 0.9);
            expect(top.y).toBeLessThan(F.clods.height[1] * 1.1);
            expect(moteAt(mote, mote.life - 0.01)).toBeNull();
        }
        // An apex's are thrown twice as high and are still in the air when a walker's have landed.
        for (const mote of apex.filter((one) => one.solid)) expect(moteAt(mote, mote.life - 0.01)).toBeNull();
    });

    test('A LARGER FOOT MAKES MORE OF EVERYTHING: an apex\'s step is twice a walker\'s', () => {
        expect(apex).toHaveLength(walker.length);
        apex.forEach((mote, i) => expect(mote.size).toBeCloseTo(walker[i].size * 2, 9));
        const reach = (list) => Math.max(...list.filter((mote) => !mote.solid).map((mote) => far(mote, 2)));
        expect(reach(apex)).toBeGreaterThan(reach(walker) * 1.6);
    });
});

describe('the ground breaks, a boulder, a plate and a tower', () => {
    const B = M.breach;
    const spot = { x: 0, z: -720 };

    test('DUST ROLLS OUT OF THE PIT while a titan climbs (TASKS T9a): a puff of billows from round its edge, LOWER, SMALLER AND SLOWER than a burst\'s, and the same for the same seed', () => {
        const puff = climbDustOf(spot, 100, 5, B);
        expect(puff).toHaveLength(B.puff);
        expect(climbDustOf(spot, 100, 5, B)).toEqual(puff);
        expect(climbDustOf(spot, 100, 6, B)).not.toEqual(puff);
        const D = B.dust;
        for (const billow of puff) {
            expect(billow.solid).toBeUndefined();
            expect(billow.gravity).toBe(0);
            // From round the pit's edge, out to a heave's reach.
            const from = Math.hypot(billow.at[0] - spot.x, billow.at[2] - spot.z);
            expect(from).toBeGreaterThanOrEqual(B.heave.wide * 0.5 - 1e-9);
            expect(from).toBeLessThanOrEqual(B.heave.wide + 1e-9);
            // Rising, and drifting outward, away from the pit.
            expect(billow.v[1]).toBeGreaterThan(0);
            expect((billow.at[0] - spot.x) * billow.v[0] + (billow.at[2] - spot.z) * billow.v[2]).toBeGreaterThan(0);
            // Lower and slower than a burst's, and swelling less.
            expect(billow.at[1]).toBeLessThanOrEqual(D.lift[1] / 2 + 1e-9);
            expect(billow.v[1]).toBeLessThanOrEqual(D.rise[1] * B.roll.rise + 1e-9);
            expect(billow.size).toBeGreaterThanOrEqual(D.size[0] * B.roll.size - 1e-9);
            expect(billow.size).toBeLessThanOrEqual(D.size[1] * B.roll.size + 1e-9);
            expect(billow.grow).toBe(B.roll.grow);
            expect(D.colors).toContain(billow.color);
        }
        expect(B.roll.rise).toBeLessThan(1);
        expect(B.roll.grow).toBeLessThan(2.6);
        // A titan twice as tall rolls out dust twice the size, from twice as far.
        const big = climbDustOf(spot, 200, 5, B);
        big.forEach((billow, i) => {
            expect(billow.size).toBeCloseTo(puff[i].size * 2, 9);
            expect(Math.hypot(billow.at[0] - spot.x, billow.at[2] - spot.z)).toBeCloseTo(Math.hypot(puff[i].at[0] - spot.x, puff[i].at[2] - spot.z) * 2, 9);
        });
        // Less of it on a phone and under calmer effects, never none.
        expect(climbDustOf(spot, 100, 5, { ...B, puff: 4 }, 0.5)).toHaveLength(2);
        expect(climbDustOf(spot, 100, 5, B, 0.01)).toHaveLength(1);
        expect(B.every).toBeGreaterThan(0.1);
    });

    test('each moment of a climb is slabs thrown up and dust raised, from inside its own patch', () => {
        for (const kind of ['crack', 'slam', 'heave', 'step']) {
            const burst = breachOf(spot, 100, kind, 3, B);
            const slabs = burst.filter((mote) => mote.solid);
            const dust = burst.filter((mote) => !mote.solid);
            expect([kind, slabs.length, dust.length]).toEqual([kind, B[kind].slabs, B[kind].dust]);
            for (const mote of burst) expect(Math.hypot(mote.at[0] - spot.x, mote.at[2] - spot.z)).toBeLessThanOrEqual(B[kind].wide + 1e-9);
            for (const slab of slabs) {
                const top = peakOf(slab).y;
                expect(top).toBeGreaterThan(B[kind].height[0] * 0.9);
                expect(top).toBeLessThan(B[kind].height[1] + 2);
                expect(slab.floor).toBe(0);
            }
            for (const puff of dust) expect(puff.v[1]).toBeGreaterThan(0);
        }
        // A moment nobody named is the first.
        expect(breachOf(spot, 100, 'nothing', 3, B)).toEqual(breachOf(spot, 100, 'crack', 3, B));
    });

    test('THE HEAVE IS THE MOST OF IT, and an apex breaks more ground than a walker', () => {
        const count = (kind) => B[kind].slabs + B[kind].dust;
        for (const kind of ['crack', 'slam', 'step']) expect(count('heave')).toBeGreaterThan(count(kind));
        const walker = breachOf(spot, 100, 'heave', 3, B);
        const apex = breachOf(spot, 200, 'heave', 3, B);
        const top = (list) => Math.max(...list.filter((mote) => mote.solid).map((mote) => peakOf(mote).y));
        expect(top(apex)).toBeGreaterThan(top(walker) * 1.7);
        apex.forEach((mote, i) => expect(mote.size).toBeCloseTo(walker[i].size * 2, 9));
        // SLOW, BECAUSE IT IS LARGE: an apex's tallest slab is in the air four seconds going up.
        const slab = apex.filter((mote) => mote.solid).sort((a, b) => peakOf(b).y - peakOf(a).y)[0];
        expect(peakOf(slab).t).toBeGreaterThan(3.5);
        expect(slab.life).toBeGreaterThan(peakOf(slab).t * 2 - 0.5);
    });

    test('a boulder shot down comes apart: its pieces keep most of its way, fly apart from its middle, and fall', () => {
        const K = M.shatter;
        const point = [40, 90, -260];
        const velocity = [-6, -8, 55];
        const burst = shatterOf(point, velocity, 9, 7, K);
        const pieces = burst.filter((mote) => mote.solid);
        expect(pieces).toHaveLength(K.pieces);
        expect(burst.length - pieces.length).toBe(K.dust);
        // Their middle goes on the way the boulder was going.
        const middle = (t) => [0, 1, 2].map((axis) => pieces.reduce((sum, mote) => sum + moteAt(mote, t).point[axis], 0) / pieces.length);
        const a = middle(0);
        const b = middle(0.5);
        expect(b[2] - a[2]).toBeGreaterThan(velocity[2] * K.carry * 0.5 * 0.6);
        // And they spread.
        const spread = (t) => Math.max(...pieces.map((mote) => { const p = moteAt(mote, t).point; const m = middle(t); return Math.hypot(p[0] - m[0], p[1] - m[1], p[2] - m[2]); }));
        expect(spread(1)).toBeGreaterThan(spread(0) + 6);
        // Each smaller than what it came from, and all of them together not much more than it.
        for (const mote of pieces) expect(mote.size).toBeLessThan(9 * 0.5);
        expect(K.color).toBe(CONFIG.titans.look.stone);
    });

    test('a boulder that lands throws earth up from where it struck, and its dust clears in a few seconds', () => {
        const K = M.impact;
        const point = [8, 6, -18];
        const burst = impactOf(point, 9, K);
        expect(burst.filter((mote) => mote.solid)).toHaveLength(K.clods);
        const dust = burst.filter((mote) => !mote.solid);
        expect(dust).toHaveLength(K.dust);
        // TWENTY METERS FROM THE EYE: never a brown screen, and not for long.
        for (const mote of dust) {
            expect(mote.life).toBeLessThanOrEqual(3);
            expect(mote.size * mote.grow).toBeLessThan(12);
            expect(mote.v[1]).toBeGreaterThan(0);
        }
        const top = Math.max(...burst.filter((mote) => mote.solid).map((mote) => peakOf(mote).y));
        expect(top).toBeGreaterThan(CONFIG.world.ridge.top);
    });

    test('a plate breaks away from the body, outward, and falls the long way down', () => {
        const K = M.plate;
        const point = [10, 70, -200];
        const burst = plateOf(point, [0, 0, 1], 12, 4, K);
        const slabs = burst.filter((mote) => mote.solid);
        expect(slabs).toHaveLength(K.slabs);
        for (const mote of slabs) {
            expect(mote.v[2]).toBeGreaterThan(0);
            expect(mote.floor).toBe(0);
            // From seventy meters up it is still falling after three seconds.
            expect(moteAt(mote, 3)).not.toBeNull();
            expect(moteAt(mote, 3).point[1]).toBeLessThan(70);
            expect(mote.size).toBeLessThan(12 * 0.45);
        }
    });

    describe('A TOWER COMES DOWN (TASKS T9a, Steve: make the opening\'s first fall "look fantastic")', () => {
        const S = M.fall;
        const K = CONFIG.city.collapse;
        const [hero] = openingTowers(CONFIG);
        const plan = fallPlan(hero, K, K.opening.seconds);
        const groups = fallOf(plan, 7, S);
        const out = (mote) => {
            const r = [mote.at[0] - plan.x, mote.at[2] - plan.z];
            return r[0] * mote.v[0] + r[1] * mote.v[2];
        };

        test('laid out over its seconds, in order, from the break to one last heave as it ends; the same for the same seed', () => {
            expect(groups[0].after).toBe(0);
            for (let i = 1; i < groups.length; i++) expect(groups[i].after).toBeGreaterThan(groups[i - 1].after);
            expect(groups[groups.length - 1].after).toBe(plan.seconds);
            expect(fallOf(plan, 7, S)).toEqual(groups);
            expect(fallOf(plan, 8, S)).not.toEqual(groups);
        });

        test('THE BREAK: floors blowing out of every face at the height it breaks, pieces that fall to its foot, and embers', () => {
            const [broken] = groups;
            const dust = broken.list.filter((mote) => !mote.solid && !mote.hot);
            const pieces = broken.list.filter((mote) => mote.solid);
            const embers = broken.list.filter((mote) => mote.hot);
            expect([dust.length, pieces.length, embers.length]).toEqual([S.break.jets, S.break.chunks, S.break.embers]);
            const width = plan.widthAt(plan.breakAt);
            for (const mote of [...dust, ...pieces]) {
                expect(mote.at[1]).toBe(plan.breakAt);
                // Out of its faces, and driven away from it.
                expect(Math.hypot(mote.at[0] - plan.x, mote.at[2] - plan.z)).toBeCloseTo(width / 2, 6);
                expect(out(mote)).toBeGreaterThan(0);
            }
            for (const mote of dust) {
                expect(mote.size).toBeGreaterThanOrEqual(width * S.break.size[0] - 1e-9);
                expect(mote.size).toBeLessThanOrEqual(width * S.break.size[1] + 1e-9);
            }
            for (const piece of pieces) expect(piece.floor).toBe(plan.base);
            for (const ember of embers) expect(ember.at).toEqual([plan.x, plan.breakAt, plan.z]);
        });

        test('THE FRONT: dust bursting from the faces at the crushing front\'s height, and pieces raining, only while the front moves', () => {
            const hold = plan.seconds * K.hold;
            let fronts = 0;
            // (The first is the break, and the last the heave as it ends.)
            for (const group of groups.slice(1, -1)) {
                const y = plan.topAt(group.after);
                // Thrown from where the falling top really is: its own line,
                // carried round as it tips.
                const [cx, cy, cz] = plan.axisAt(group.after, y);
                const atFront = group.list.filter((mote) => Math.abs(mote.at[1] - cy) < 1e-9);
                if (group.after <= hold) {
                    // The front has not moved yet.
                    expect(atFront).toEqual([]);
                    continue;
                }
                if (plan.topAt(group.after - S.every) - y <= S.front.least) continue;
                fronts += 1;
                expect(atFront.filter((mote) => !mote.solid)).toHaveLength(S.front.jets);
                expect(atFront.filter((mote) => mote.solid)).toHaveLength(S.front.chunks);
                const width = plan.widthAt(y);
                for (const mote of atFront) {
                    expect(Math.hypot(mote.at[0] - cx, mote.at[2] - cz)).toBeCloseTo(width / 2, 6);
                    // Out from where it is thrown.
                    expect((mote.at[0] - cx) * mote.v[0] + (mote.at[2] - cz) * mote.v[2]).toBeGreaterThan(0);
                    if (!mote.solid) expect(mote.size).toBeGreaterThanOrEqual(width * S.front.size[0] - 1e-9);
                }
            }
            // Every step from the hold to the end.
            expect(fronts).toBeGreaterThanOrEqual(Math.floor((plan.seconds - hold) / S.every) - 2);
        });

        test('NOTHING HANGS OVER IT (Steve: the rubble "seems to defy gravity"): no piece goes up, every piece falls by the front\'s own pull or more, and none is ever above the falling front', () => {
            const h = 0.02;
            const pull = -(plan.topAt(plan.seconds * 0.8 + h) - 2 * plan.topAt(plan.seconds * 0.8) + plan.topAt(plan.seconds * 0.8 - h)) / (h * h);
            expect(pull).toBeGreaterThan(9.81);
            let pieces = 0;
            for (const group of groups) {
                for (const piece of group.list.filter((mote) => mote.solid)) {
                    pieces += 1;
                    expect(piece.v[1]).toBeLessThanOrEqual(0);
                    expect(piece.gravity).toBeGreaterThanOrEqual(pull - 1e-6);
                    for (let age = 0; age < piece.life; age += 0.05) {
                        const now = moteAt(piece, age);
                        if (!now) break;
                        const t = Math.min(group.after + age, plan.seconds);
                        expect(now.point[1]).toBeLessThanOrEqual(plan.topAt(t) + 1e-6);
                    }
                }
            }
            expect(pieces).toBeGreaterThan(20);
            // And the front's dust leaves going down with it, and settles.
            for (const group of groups.slice(1, -1)) {
                const speed = (plan.topAt(group.after - h) - plan.topAt(group.after + h)) / (2 * h);
                if (speed < 5) continue;
                const [, cy] = plan.axisAt(group.after, plan.topAt(group.after));
                for (const dust of group.list.filter((m) => !m.solid && Math.abs(m.at[1] - cy) < 1e-9)) {
                    expect(dust.v[1]).toBeLessThan(0);
                    expect(dust.gravity).toBeGreaterThan(0);
                }
            }
        });

        test('THE GROUND: a cloud rolling out low from its foot from `ground.from` of the fall, and a last heave as it ends', () => {
            const low = (mote) => mote.at[1] <= plan.base + S.ground.lift[1] + 1e-9 && !mote.solid;
            for (const group of groups) {
                const ground = group.list.filter(low);
                if (group.after < plan.seconds * S.ground.from) expect([group.after, ground.length]).toEqual([group.after, 0]);
            }
            const last = groups[groups.length - 1].list;
            expect(last.filter(low)).toHaveLength(S.ground.last);
            for (const mote of last) {
                expect(Math.hypot(mote.at[0] - plan.x, mote.at[2] - plan.z)).toBeCloseTo(plan.wide * S.ground.ring / 2, 6);
                expect(mote.size).toBeGreaterThanOrEqual(plan.wide * S.ground.ring * S.ground.size[0] - 1e-9);
                expect(out(mote)).toBeGreaterThan(0);
                expect(mote.life).toBeGreaterThanOrEqual(S.ground.life[0]);
            }
            // The cloud swells more slowly than it lives: it hangs.
            expect(S.ground.life[0]).toBeGreaterThan(S.break.life[1]);
        });

        test('less of all of it on a phone and under calmer effects, never none; and it is the size of the tower that falls', () => {
            const half = fallOf(plan, 7, S, 0.5);
            const count = (list) => list.reduce((sum, group) => sum + group.list.length, 0);
            expect(count(half)).toBeLessThan(count(groups) * 0.6);
            expect(half[0].list.length).toBeGreaterThan(0);
            const small = doomed(CONFIG).sort((a, b) => a.stands - b.stands)[0];
            const smallPlan = fallPlan(small, K, K.seconds);
            const [broken] = fallOf(smallPlan, 7, S);
            expect(Math.max(...broken.list.filter((m) => !m.solid && !m.hot).map((m) => m.size)))
                .toBeLessThanOrEqual(smallPlan.widthAt(smallPlan.breakAt) * S.break.size[1] + 1e-9);
        });
    });
});

describe('A ROCKET ON A TITAN, AND AN AIR STRIKE\'S BLAST (Steve\'s QA, 2026-11-25: "flashier damage", "a little bigger and more noticeable")', () => {
    const C = M.chunks;
    const point = [30, 70, -260];
    // Back toward the gun, along the ground.
    const far = Math.hypot(point[0], point[2]);
    const out = [-point[0] / far, 0, -point[2] / far];

    test('slabs of its stone, embers and dust, as many as the recipe says, and the same every time for a seed', () => {
        const chunks = chunksOf(point, out, 1, 7, C);
        expect(chunks.filter((mote) => mote.solid)).toHaveLength(C.pieces);
        expect(chunks.filter((mote) => mote.hot)).toHaveLength(C.embers);
        expect(chunks.filter((mote) => !mote.solid && !mote.hot)).toHaveLength(C.dust);
        expect(chunksOf(point, out, 1, 7, C)).toEqual(chunks);
        expect(chunksOf(point, out, 1, 8, C)).not.toEqual(chunks);
        // A phone throws half, and never none of any.
        const half = chunksOf(point, out, 1, 7, C, 0.5);
        expect(half.filter((mote) => mote.solid)).toHaveLength(shareOf(C.pieces, 0.5));
        expect(half.filter((mote) => mote.hot)).toHaveLength(shareOf(C.embers, 0.5));
    });

    test('THE SLABS COME OFF THE FACE IT STRUCK, back toward the gun, and fall the long way down to the ground', () => {
        const slabs = chunksOf(point, out, 1, 11, C).filter((mote) => mote.solid);
        for (const slab of slabs) {
            // Toward the gun: what it covers along `out` is forward.
            expect(slab.v[0] * out[0] + slab.v[2] * out[2]).toBeGreaterThanOrEqual(C.push[0] - 1e-9);
            expect(slab.floor).toBe(0);
            expect(slab.color).toBe(CONFIG.titans.look.stone);
            // A car, not a pebble: seen from hundreds of meters.
            expect(slab.size).toBeGreaterThanOrEqual(C.size[0]);
            // In the air for seconds, and gone at the ground.
            expect(moteAt(slab, 2)).not.toBeNull();
            let landed = null;
            for (let t = 0; t < slab.life && landed === null; t += 0.05) if (moteAt(slab, t) === null) landed = t;
            expect(landed).not.toBeNull();
        }
        // Scattered to both sides of it, not in one line.
        const across = slabs.map((slab) => slab.v[0] * -out[2] + slab.v[2] * out[0]);
        expect(Math.min(...across)).toBeLessThan(0);
        expect(Math.max(...across)).toBeGreaterThan(0);
    });

    test('a larger titan sheds larger slabs', () => {
        const walker = chunksOf(point, out, 1, 5, C).filter((mote) => mote.solid);
        const apex = chunksOf(point, out, 2, 5, C).filter((mote) => mote.solid);
        apex.forEach((slab, i) => expect(slab.size).toBeCloseTo(walker[i].size * 2, 9));
    });

    test('EMBERS ARE HOT, quick, and mostly upward and toward the gun; they shrink away and never swell', () => {
        const embers = chunksOf(point, out, 1, 13, C).filter((mote) => mote.hot);
        for (const ember of embers) {
            expect(ember.life).toBeLessThanOrEqual(C.emberLife[1]);
            expect(ember.grow).toBeLessThan(1);
            expect(C.emberColors).toContain(ember.color);
            const speed = Math.hypot(...ember.v);
            expect(speed).toBeGreaterThanOrEqual(C.burst[0] - 1e-9);
            expect(speed).toBeLessThanOrEqual(C.burst[1] + 1e-9);
            expect(ember.v[1]).toBeGreaterThan(0);
            // Never bigger than it began.
            for (let t = 0; t < ember.life; t += 0.1) {
                const now = moteAt(ember, t);
                if (now) expect(now.size).toBeLessThanOrEqual(ember.size + 1e-9);
            }
        }
        const toward = embers.filter((ember) => ember.v[0] * out[0] + ember.v[2] * out[2] > 0).length;
        expect(toward).toBeGreaterThan(embers.length / 2);
    });

    test('A STRIKE\'S BLAST: wreckage thrown high, a ring of dust driven out along the ground all the way round, and embers', () => {
        const S = M.strike;
        const at = [120, 0, -300];
        const blast = blastOf(at, 3, S);
        const clods = blast.filter((mote) => mote.solid);
        const embers = blast.filter((mote) => mote.hot);
        const ring = blast.filter((mote) => !mote.solid && !mote.hot);
        expect([clods.length, ring.length, embers.length]).toEqual([S.clods, S.ring.count, S.embers]);
        for (const clod of clods) {
            const top = peakOf(clod).y;
            expect(top).toBeGreaterThan(S.height[0] * 0.9);
            expect(top).toBeLessThan(S.height[1] + 3);
        }
        // Low and outward, every way round.
        const bearings = ring.map((puff) => Math.atan2(puff.v[2], puff.v[0]));
        for (const puff of ring) {
            expect(puff.at[1]).toBeLessThanOrEqual(S.ring.lift[1] + 1e-9);
            expect(Math.hypot(puff.v[0], puff.v[2])).toBeGreaterThanOrEqual(S.ring.out[0] - 1e-9);
        }
        const sorted = bearings.sort((a, b) => a - b);
        let gap = sorted[0] + 2 * Math.PI - sorted[sorted.length - 1];
        for (let i = 1; i < sorted.length; i++) gap = Math.max(gap, sorted[i] - sorted[i - 1]);
        expect(gap).toBeLessThan(Math.PI / 4);
        // Wider than a titan's footfall drives its dust.
        expect(S.ring.out[1]).toBeGreaterThan(M.footfall.ring.out[1]);
    });
});

describe('as they are drawn, on real three.js', () => {
    let THREE;
    let built;
    beforeAll(async () => {
        THREE = await loadRealThree();
        globalThis.THREE = THREE;
        built = buildScene(CONFIG, { aspect: 16 / 9 });
    });
    afterAll(() => { delete globalThis.THREE; });
    const EYE = { x: 0, y: CONFIG.seat.eyeHeight, z: 0 };
    const shownIn = (mesh) => {
        const matrix = new THREE.Matrix4();
        let n = 0;
        for (let i = 0; i < mesh.count; i++) {
            mesh.getMatrixAt(i, matrix);
            if (Math.abs(matrix.elements[0]) + Math.abs(matrix.elements[1]) + Math.abs(matrix.elements[2]) > 1e-9) n += 1;
        }
        return n;
    };

    test('three pools and three draw calls, sized by the config, and a phone has about half', () => {
        const view = createMoteView(built.scene, CONFIG);
        expect(view.sizes).toEqual({ soft: M.pool.soft, solid: M.pool.solid, hot: M.pool.hot });
        expect(view.soft.count).toBe(M.pool.soft);
        expect(view.solid.count).toBe(M.pool.solid);
        expect(view.hot.count).toBe(M.pool.hot);
        expect(view.share).toBe(1);
        const phone = createMoteView(built.scene, CONFIG, { mobile: true });
        expect(phone.sizes).toEqual({ soft: M.pool.mobile.soft, solid: M.pool.mobile.solid, hot: M.pool.mobile.hot });
        for (const pool of ['soft', 'solid', 'hot']) {
            expect(M.pool.mobile[pool]).toBeLessThan(M.pool[pool] * 0.6);
            expect(M.pool.mobile[pool]).toBeGreaterThan(M.pool[pool] * 0.3);
        }
        expect(phone.share).toBe(M.pool.mobile.share);
        expect(shownIn(view.soft)).toBe(0);
        expect(shownIn(view.solid)).toBe(0);
        expect(shownIn(view.hot)).toBe(0);
    });

    test('AN EMBER IS A GLOW: added light, unlit, looking after its own fog, and it goes to its own pool and no other', () => {
        const view = createMoteView(built.scene, CONFIG);
        const hot = view.hot.material;
        expect(hot.isMeshBasicMaterial).toBe(true);
        expect(hot.blending).toBe(THREE.AdditiveBlending);
        expect(hot.depthWrite).toBe(false);
        expect(hot.fog).toBe(false);
        expect(hot.userData.selfFog).toBe(true);
        expect(view.hot.name).toBe('mote-embers');
        const point = [0, 60, -250];
        view.emit(chunksOf(point, [0, 0, 1], 1, 3, M.chunks), 10);
        view.update(10.2, EYE);
        expect(shownIn(view.hot)).toBe(M.chunks.embers);
        expect(shownIn(view.solid)).toBe(M.chunks.pieces);
        expect(shownIn(view.soft)).toBe(M.chunks.dust);
        expect(view.state().hot).toBe(M.chunks.embers);
        // Each ember its own color.
        const color = new THREE.Color();
        view.hot.getColorAt(0, color);
        expect(M.chunks.emberColors).toContain(color.getHex());
        // And gone once its short life is.
        view.update(10 + M.chunks.emberLife[1] + 0.1, EYE);
        expect(shownIn(view.hot)).toBe(0);
        view.clear();
    });

    test('A WHOLE STRIKE AND A LOAD OF ROCKETS ON TITANS FIT THE POOLS AT ONCE, on a phone as well', () => {
        // Five blasts of a strike, and rockets bursting on titans at their
        // fastest for as long as a slab stays up.
        const rockets = Math.ceil(M.chunks.life * CONFIG.weapons.rockets.perSecond);
        for (const [pools, share] of [[M.pool, 1], [M.pool.mobile, M.pool.mobile.share]]) {
            const solid = 5 * shareOf(M.strike.clods, share) + rockets * shareOf(M.chunks.pieces, share);
            const hot = 5 * shareOf(M.strike.embers, share) + Math.ceil(M.chunks.emberLife[1] * CONFIG.weapons.rockets.perSecond) * shareOf(M.chunks.embers, share);
            expect([share, solid <= pools.solid]).toEqual([share, true]);
            expect([share, hot <= pools.hot]).toEqual([share, true]);
        }
    });

    test('SPRAY IS NOT A GLOW: it is lit, see-through by a soft round edge, takes the fog, and is not added light', () => {
        const view = createMoteView(built.scene, CONFIG);
        const soft = view.soft.material;
        expect(soft.isMeshLambertMaterial).toBe(true);
        expect(soft.blending).toBe(THREE.NormalBlending);
        expect(soft.transparent).toBe(true);
        expect(soft.depthWrite).toBe(false);
        expect(soft.alphaMap).toBeTruthy();
        expect(soft.fog).toBe(true);
        expect(soft.userData.selfFog).toBeUndefined();
        const solid = view.solid.material;
        expect(solid.isMeshLambertMaterial).toBe(true);
        expect(solid.fog).toBe(true);
        expect(solid.flatShading).toBe(true);
        expect(solid.transparent).toBe(false);
    });

    test('a splash is drawn where the arithmetic says, each drop its own color, and is out of the pool when it is over', () => {
        const view = createMoteView(built.scene, CONFIG);
        const at = [-300, SEA, -250];
        const splash = splashOf(at, 11, M.splash);
        view.emit(splash, 100);
        expect(view.state()).toMatchObject({ soft: splash.length, solid: 0, emitted: splash.length });
        view.update(102, EYE, 0);
        expect(shownIn(view.soft)).toBe(splash.length);
        // The first drop: where moteAt puts it, and as large.
        const matrix = new THREE.Matrix4();
        view.soft.getMatrixAt(0, matrix);
        const now = moteAt(splash[0], 2, 0);
        const place = new THREE.Vector3().setFromMatrixPosition(matrix);
        expect(place.x).toBeCloseTo(now.point[0], 4);
        expect(place.y).toBeCloseTo(now.point[1], 4);
        expect(place.z).toBeCloseTo(now.point[2], 4);
        expect(new THREE.Vector3().setFromMatrixColumn(matrix, 0).length()).toBeCloseTo(now.size, 4);
        const color = new THREE.Color();
        view.soft.getColorAt(0, color);
        expect(color.getHex()).toBe(M.splash.color);
        // Facing the eye: its own +z points back at the seat.
        const facing = new THREE.Vector3().setFromMatrixColumn(matrix, 2).normalize();
        const toEye = new THREE.Vector3(EYE.x - place.x, EYE.y - place.y, EYE.z - place.z).normalize();
        expect(facing.dot(toEye)).toBeCloseTo(1, 6);
        // Long after: nothing left, drawn or kept.
        view.update(100 + 20, EYE, 0);
        expect(shownIn(view.soft)).toBe(0);
        expect(view.state()).toMatchObject({ soft: 0, solid: 0 });
    });

    test('A PAUSE HOLDS EVERY DROP: the same clock twice is the same picture, and a mote thrown for later waits', () => {
        const view = createMoteView(built.scene, CONFIG);
        view.emit(footfallOf({ x: 0, z: -200 }, 14, 3, M.footfall), 50);
        view.update(51, EYE, 0.3);
        const first = Array.from(view.soft.instanceMatrix.array.slice(0, 16 * 14));
        view.update(51, EYE, 0.3);
        expect(Array.from(view.soft.instanceMatrix.array.slice(0, 16 * 14))).toEqual(first);
        expect(shownIn(view.solid)).toBe(M.footfall.clods.count);
        // Thrown for a moment the clock has not reached: kept, not drawn, not lost.
        const later = createMoteView(built.scene, CONFIG);
        later.emit(splashOf([0, SEA, -200], 1, M.splash), 10);
        later.update(9, EYE, 0);
        expect(shownIn(later.soft)).toBe(0);
        expect(later.state().soft).toBeGreaterThan(0);
        later.update(11, EYE, 0);
        expect(shownIn(later.soft)).toBeGreaterThan(40);
    });

    test('the pool is a ring: when it is full the oldest gives way, and a new run takes everything out of the air', () => {
        const view = createMoteView(built.scene, CONFIG);
        const one = (seed) => splashOf([0, SEA, -200], seed, M.splash);
        const each = one(1).length;
        const fills = Math.ceil(M.pool.soft / each) + 2;
        for (let i = 0; i < fills; i++) view.emit(one(i + 1), i * 0.01);
        expect(view.state().soft).toBe(M.pool.soft);
        expect(view.state().emitted).toBe(fills * each);
        view.update(1, EYE, 0);
        expect(shownIn(view.soft)).toBe(M.pool.soft);
        view.clear();
        expect(view.state()).toMatchObject({ soft: 0, solid: 0 });
        expect(shownIn(view.soft)).toBe(0);
        view.update(1.5, EYE, 0);
        expect(shownIn(view.soft)).toBe(0);
    });

    test('THE BUSIEST MOMENT FITS: an apex climbing out while four titans walk and a splash goes up is inside both pools', () => {
        // The four bursts of a climb, half a climb's puffs of dust, a
        // splash, and four titans' last two footfalls each.
        let soft = 0;
        let solid = 0;
        const count = (list) => { for (const mote of list) { if (mote.solid) solid += 1; else soft += 1; } };
        for (const kind of ['crack', 'slam', 'slam', 'heave', 'step']) count(breachOf({ x: 0, z: -720 }, 200, kind, 1, M.breach));
        count(splashOf([0, SEA, -200], 1, M.splash));
        for (let i = 0; i < 8; i++) count(footfallOf({ x: 0, z: -200 }, 28, i, M.footfall));
        count(shatterOf([0, 50, -100], [0, 0, 40], 9, 1, M.shatter));
        count(plateOf([0, 50, -100], [0, 0, 1], 12, 1, M.plate));
        expect(soft).toBeLessThan(M.pool.soft);
        expect(solid).toBeLessThan(M.pool.solid);
    });
});
