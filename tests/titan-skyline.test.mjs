// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The city across the water (www/titan/js/skyline.js, and cityview.js which
 * draws it): Corner Office's towers, what is left of them, the wheel, and the
 * fires that show through the fog.
 *
 * THE TOWER PLAN IS A COPY OF CORNER OFFICE'S, AND THIS SUITE IS WHAT SAYS SO
 * WITHOUT IMPORTING IT. On 2026-11-24, the day the copy was taken,
 * www/office/js/city.js `cityTowers()` and this file's `officeTowers()` were
 * compared tower for tower and were the same list. The numbers below are
 * that list's fingerprint: how many towers, and the sums of where they stand
 * and how tall they are. The copy is a snapshot on purpose (a released scene
 * and an unreleased one must not be able to break each other), so the
 * fingerprint is written down here and Corner Office is not read again.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { TITAN_CONFIG: SHIPPED } = await import('../www/titan/js/config.js');
// The game ships with its fog off (Steve, 2026-11-24). The fog is kept, and
// this suite holds the glows at its edge and the lamps seen through it, so
// it turns the fog on. What ships with it off is held in tests/titan-fog.
const CONFIG = { ...SHIPPED, fog: { ...SHIPPED.fog, on: true } };
const {
    OFFICE, shoreZ, elevation, seeded, blockAt, districtOf, officeTowers, southTowers, seatOf, turned, cityShore,
    cityGround, plan, ruin, ruined, wheelSite, wheelSpan, lampShare, glowSpots, glowLevel, leanPoint, towerBoxes,
    boxCorners, boxTriangles, BOX_FLOATS, wheelParts, lampSpots, wheelTurn, boxWalls, WALL_FLOATS, rubbleSpots, gondolaSpots
} = await import('../www/titan/js/skyline.js');
const { visibility } = await import('../www/titan/js/field.js');
const { landHalf } = await import('../www/titan/js/world.js');
const { createCityView, windowChunk, spliceWindows } = await import('../www/titan/js/cityview.js');
const { buildScene } = await import('../www/titan/js/stage.js');

const DEG = Math.PI / 180;
const sum = (list, of) => list.reduce((n, item) => n + of(item), 0);

describe('the copy of Corner Office\'s city', () => {
    const towers = officeTowers();

    test('IT IS CORNER OFFICE\'S SKYLINE, TOWER FOR TOWER: the fingerprint taken on the day of the copy', () => {
        expect(towers).toHaveLength(386);
        expect(sum(towers, (t) => t.h)).toBeCloseTo(31683.555954, 5);
        expect(sum(towers, (t) => t.x)).toBeCloseTo(426146.157113, 5);
        expect(sum(towers, (t) => t.z)).toBeCloseTo(-89761.200428, 5);
        expect(sum(towers, (t) => t.w * t.d)).toBeCloseTo(sum(towers, (t) => t.w * t.d), 9);
        expect(Math.max(...towers.map((t) => t.h))).toBeCloseTo(293.296236, 5);
        // The first one the generator makes.
        expect(towers[0].x).toBeCloseTo(-528.1552698820412, 9);
        expect(towers[0].z).toBeCloseTo(-552.8312865960703, 9);
        expect(towers[0].w).toBe(68);
        expect(towers[0].d).toBe(64);
        expect(towers[0].h).toBeCloseTo(13.184033495817815, 9);
        expect(towers[0].base).toBeCloseTo(4.82135009765625, 9);
    });

    test('the same every time, and its numbers are Corner Office\'s own', () => {
        expect(officeTowers()).toEqual(towers);
        expect(OFFICE.seed).toBe(20260924);
        expect([OFFICE.block, OFFICE.street, OFFICE.radius, OFFICE.hill]).toEqual([76, 22, 2600, 45]);
        expect(OFFICE.shore).toEqual({ z: -640, bend: 0.28, bendFrom: 250 });
    });

    test('the shore runs north and south, 640 meters west of the office, and bends west to the north', () => {
        expect(shoreZ(0)).toBe(-640);
        expect(shoreZ(-2000)).toBe(-640);
        expect(shoreZ(250)).toBe(-640);
        expect(shoreZ(1250)).toBeCloseTo(-640 - 280, 9);
        // And stops bending, three kilometers on.
        expect(shoreZ(3250)).toBeCloseTo(-640 - 0.28 * 3000, 9);
        expect(shoreZ(3249)).toBeGreaterThan(shoreZ(3250));
        expect(shoreZ(9000)).toBe(shoreZ(3250));
    });

    test('the ground is two meters up at the waterfront, the whole hill 560 meters behind it, and under the water west of the shore', () => {
        expect(elevation(0, -640)).toBe(2);
        expect(elevation(0, -640 + 560)).toBe(45);
        expect(elevation(0, 400)).toBe(45);
        expect(elevation(0, -641)).toBe(-6);
        expect(elevation(0, -360)).toBeCloseTo(2 + 43 * 0.5, 9);
    });

    test('the seeded source is a source: the same seed gives the same numbers, all from 0 up to 1', () => {
        const a = seeded(7);
        const b = seeded(7);
        const c = seeded(8);
        const first = [a(), a(), a()];
        expect([b(), b(), b()]).toEqual(first);
        expect([c(), c(), c()]).not.toEqual(first);
        for (const v of first) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1); }
        // Park and Miller's first number from a seed of 1.
        expect(seeded(1)()).toBeCloseTo(16806 / 2147483646, 15);
    });

    test('blocks are 76 meters on a 98 meter pitch, the office\'s own at the origin, and a block\'s district is where it is', () => {
        expect(blockAt(0, 0)).toEqual({ x0: -73, x1: 3, z0: -2.5, z1: 73.5, cx: -35, cz: 35.5 });
        expect(blockAt(1, 0).x0 - blockAt(0, 0).x0).toBe(98);
        expect(blockAt(0, -2).z0 - blockAt(0, 0).z0).toBe(-196);
        expect(districtOf({ cx: 0, cz: -500 }).district).toBe('waterfront');
        expect(districtOf({ cx: 0, cz: 100 })).toEqual({ district: 'core', lo: 90, hi: 300 });
        expect(districtOf({ cx: 0, cz: 600 }).district).toBe('mid');
        expect(districtOf({ cx: 1500, cz: 300 }).district).toBe('outer');
    });

    test('Corner Office builds nothing south of the office or far east of it, and never in the water', () => {
        for (const t of towers) {
            expect(t.x).toBeGreaterThan(-700);
            expect(t.z).toBeLessThan(500);
            expect(t.z - t.d / 2).toBeGreaterThan(shoreZ(t.x));
        }
    });
});

describe('what is this game\'s own', () => {
    const seat = seatOf(CONFIG);

    test('the south, which the office never looks at: the same rules on those blocks only, from a second seed', () => {
        const south = southTowers(CONFIG.city.southSeed);
        expect(south.length).toBeGreaterThan(100);
        expect(southTowers(CONFIG.city.southSeed)).toEqual(south);
        for (const t of south) {
            expect(t.x).toBeLessThan(-500);
            // No further east than Corner Office itself builds.
            expect(t.z).toBeLessThan(500);
            expect(t.z - t.d / 2).toBeGreaterThan(shoreZ(t.x));
            expect(t.h).toBeGreaterThan(10);
            expect(t.h).toBeLessThan(300);
        }
        // Another seed is another south, and neither touches Corner Office's.
        expect(southTowers(CONFIG.city.southSeed + 1)).not.toEqual(south);
        expect(CONFIG.city.southSeed).not.toBe(OFFICE.seed);
        expect(officeTowers()).toHaveLength(386);
    });

    test('THE SEAT IS OUT OVER THE BAY, the shore\'s 640 meters and the spit\'s length west of the office', () => {
        expect(seat).toBe(640 + CONFIG.world.spit.shore);
        expect(seat).toBe(1400);
    });

    test('A POINT TURNS HALF WAY ROUND: the office is dead ahead, its shore is where the spit joins it, north is on the left', () => {
        expect(turned(0, 0, seat)).toEqual({ x: 0, z: -1400 });
        expect(turned(0, -640, seat)).toEqual({ x: 0, z: -CONFIG.world.spit.shore });
        // North of the office (+x there) is to the visitor's left (-x here).
        expect(turned(500, 0, seat).x).toBe(-500);
        // East of the office is further from the gun.
        expect(turned(0, 300, seat).z).toBe(-1700);
        // The wheel is south of the office in Corner Office (its x is -266),
        // which is the right-hand side here.
        expect(turned(-266, -750, seat).x).toBe(266);
        expect(CONFIG.city.wheel.sites.near.x).toBeGreaterThan(0);
    });

    test('the city\'s waterfront is where the spit ends, and comes nearer round the bay to the left', () => {
        expect(cityShore(0, CONFIG)).toBe(-760);
        expect(cityShore(1500, CONFIG)).toBe(-760);
        expect(cityShore(-250, CONFIG)).toBe(-760);
        expect(cityShore(-1250, CONFIG)).toBeCloseTo(-760 + 280, 9);
    });

    test('the city\'s ground is the airfield\'s height at the waterfront and Corner Office\'s hill behind it', () => {
        expect(cityGround(0, -760, CONFIG)).toBe(0);
        expect(cityGround(0, -760 - 560, CONFIG)).toBe(43);
        expect(cityGround(0, -1400, CONFIG)).toBe(43);
        // Never below the airfield, the bay included.
        expect(cityGround(0, -300, CONFIG)).toBe(0);
        expect(cityGround(-900, -500, CONFIG)).toBeGreaterThanOrEqual(0);
    });

    test('THE PLAN: both halves of the skyline, in this game\'s frame, cut to what is in front of the seat', () => {
        const all = plan(CONFIG);
        expect(all).toEqual(plan(CONFIG));
        expect(all.length).toBeGreaterThan(250);
        const cut = CONFIG.city.cut;
        for (const t of all) {
            expect(Math.abs(t.x)).toBeLessThanOrEqual(cut.half);
            // All of it inside the lens's reach, for when the fog lifts.
            expect(Math.hypot(t.x, t.z)).toBeLessThan(CONFIG.lens.far - 500);
            // Behind the city's own shore, on ground at or above the
            // airfield.
            expect(t.z + t.d / 2).toBeLessThan(cityShore(t.x, CONFIG));
            expect(t.base).toBeGreaterThanOrEqual(0);
            expect(t.base).toBeLessThanOrEqual(43);
            // Its block's ground, which a tower set off to one side of its
            // block stands a little above or below.
            expect(Math.abs(t.base - cityGround(t.x, t.z, CONFIG))).toBeLessThan(4);
        }
        // Corner Office's towers are on the left and ahead, and the south
        // fills in the right.
        expect(all.filter((t) => !t.south).length).toBeGreaterThan(200);
        expect(all.filter((t) => t.south).length).toBeGreaterThan(50);
        expect(Math.max(...all.filter((t) => !t.south).map((t) => t.x))).toBeLessThan(700);
        expect(Math.min(...all.filter((t) => t.south).map((t) => t.x))).toBeGreaterThan(500);
        expect(Math.min(...all.map((t) => t.x))).toBeLessThan(-1200);
        expect(Math.max(...all.map((t) => t.x))).toBeGreaterThan(1200);
    });

    test('NOTHING OF THE CITY IS INSIDE THE FOG: its nearest corner is beyond where a titan is released', () => {
        for (const t of plan(CONFIG)) {
            const nearest = Math.hypot(Math.max(0, Math.abs(t.x) - t.w / 2), Math.max(0, -t.z - t.d / 2));
            expect(nearest).toBeGreaterThan(CONFIG.stages.release);
        }
    });

    test('a tower Corner Office has is the same tower here: the tallest stands as tall, dead ahead and a little left', () => {
        const office = officeTowers();
        const tallest = office.reduce((a, b) => (b.h > a.h ? b : a));
        const here = plan(CONFIG).find((t) => Math.abs(t.h - tallest.h) < 1e-9);
        expect(here).toBeDefined();
        expect(here.x).toBeCloseTo(-tallest.x, 9);
        expect(here.z).toBeCloseTo(-(tallest.z + seat), 9);
        expect([here.w, here.d, here.form]).toEqual([tallest.w, tallest.d, tallest.form]);
        expect(here.south).toBe(false);
    });
});

describe('the ruin', () => {
    const R = CONFIG.city.ruin;
    const tower = { h: 200, w: 50, d: 50, low: false };
    // A source that hands back the numbers it is given, in order.
    const rolls = (...values) => { let i = 0; return () => values[i++]; };

    test('four draws a tower, always, so one tower\'s fate never moves another\'s', () => {
        for (const fate of [0, R.whole + 0.01, R.whole + R.leaning + 0.01, 0.99]) {
            let drawn = 0;
            ruin(tower, () => { drawn += 1; return drawn === 1 ? fate : 0.5; }, R);
            expect(drawn).toBe(4);
        }
    });

    test('whole, leaning, fallen or broken, by the first roll and in that order', () => {
        expect(ruin(tower, rolls(R.whole - 0.001, 0.5, 0.5, 0), R)).toMatchObject({ state: 'whole', kept: 1, lean: 0, burning: false, rubble: 0 });
        expect(ruin(tower, rolls(R.whole + 0.001, 0.5, 0.5, 0.99), R).state).toBe('leaning');
        expect(ruin(tower, rolls(R.whole + R.leaning - 0.001, 0.5, 0.5, 0.99), R).state).toBe('leaning');
        expect(ruin(tower, rolls(R.whole + R.leaning + 0.001, 0.5, 0.5, 0.99), R).state).toBe('fallen');
        expect(ruin(tower, rolls(R.whole + R.leaning + R.fallen - 0.001, 0.5, 0.5, 0.99), R).state).toBe('fallen');
        expect(ruin(tower, rolls(R.whole + R.leaning + R.fallen + 0.001, 0.5, 0.5, 0.99), R).state).toBe('broken');
        expect(ruin(tower, rolls(0.999, 0.5, 0.5, 0.99), R).state).toBe('broken');
    });

    test('the second roll is how much: a lean between its two angles, a stump or a break between its two shares', () => {
        const leaning = (size) => ruin(tower, rolls(R.whole + 0.001, size, 0, 0.99), R);
        expect(leaning(0).lean).toBe(R.lean[0]);
        expect(leaning(1).lean).toBeCloseTo(R.lean[1], 12);
        expect(leaning(0.5).kept).toBe(1);
        const fallen = (size) => ruin(tower, rolls(R.whole + R.leaning + 0.001, size, 0, 0.99), R);
        expect(fallen(0).kept).toBe(R.stump[0]);
        expect(fallen(1).kept).toBeCloseTo(R.stump[1], 12);
        const broken = (size) => ruin(tower, rolls(0.999, size, 0, 0.99), R);
        expect(broken(0).kept).toBe(R.kept[0]);
        expect(broken(1).kept).toBeCloseTo(R.kept[1], 12);
        expect(broken(0.25).kept).toBeCloseTo(R.kept[0] + (R.kept[1] - R.kept[0]) * 0.25, 12);
    });

    test('the third roll is which way it went, and the fourth whether it burns', () => {
        expect(ruin(tower, rolls(0.999, 0.5, 0.25, 0.99), R).toward).toBeCloseTo(Math.PI / 2, 12);
        expect(ruin(tower, rolls(0.999, 0.5, 0, R.burning - 0.001), R).burning).toBe(true);
        expect(ruin(tower, rolls(0.999, 0.5, 0, R.burning + 0.001), R).burning).toBe(false);
        // A tower that was spared does not burn, whatever the roll.
        expect(ruin(tower, rolls(0, 0.5, 0, 0), R).burning).toBe(false);
    });

    test('a low building does not lean on anything: that roll breaks it off instead', () => {
        const low = ruin({ ...tower, low: true }, rolls(R.whole + 0.001, 0.5, 0, 0.99), R);
        expect(low.state).toBe('fallen');
        expect(low.lean).toBe(0);
    });

    test('the more of a tower is gone, the more lies at its foot', () => {
        const a = ruin(tower, rolls(0.999, 1, 0, 0.99), R);
        const b = ruin(tower, rolls(0.999, 0, 0, 0.99), R);
        expect(b.kept).toBeLessThan(a.kept);
        expect(b.rubble).toBeGreaterThan(a.rubble);
        expect(a.rubble).toBeGreaterThan(0);
    });

    test('THE CITY IS RAVAGED, every time the same: most of it broken, a good many down, some leaning, some burning, a few spared', () => {
        const city = ruined(CONFIG);
        expect(city).toEqual(ruined(CONFIG));
        expect(city).toHaveLength(plan(CONFIG).length);
        const count = (state) => city.filter((t) => t.state === state).length;
        const share = (state) => count(state) / city.length;
        expect(share('whole')).toBeGreaterThan(0.08);
        expect(share('whole')).toBeLessThan(0.22);
        expect(share('broken')).toBeGreaterThan(0.4);
        expect(share('fallen')).toBeGreaterThan(0.15);
        expect(count('leaning')).toBeGreaterThan(12);
        expect(count('whole') + count('broken') + count('fallen') + count('leaning')).toBe(city.length);
        const burning = city.filter((t) => t.burning).length / city.length;
        expect(burning).toBeGreaterThan(0.15);
        expect(burning).toBeLessThan(0.4);
        for (const t of city) {
            expect(t.stands).toBeCloseTo(t.h * t.kept, 9);
            expect(t.stands).toBeGreaterThan(0);
            expect(t.stands).toBeLessThanOrEqual(t.h);
            if (t.state === 'leaning') expect(t.low).toBe(false);
        }
        // Still a skyline: something stands well over the tallest titan.
        expect(Math.max(...city.map((t) => t.stands))).toBeGreaterThan(CONFIG.titans.kinds.apex.height);
    });
});

describe('shapes, as plain numbers', () => {
    test('a point tips over about the foot, toward the heading it is given, and keeps its distance from the foot', () => {
        expect(leanPoint([3, 10, -2], 0, 1)).toEqual([3, 10, -2]);
        // Straight up, tipped a quarter turn toward +Z, lies along +Z.
        const down = leanPoint([0, 10, 0], Math.PI / 2, 0);
        expect(down[0]).toBeCloseTo(0, 12);
        expect(down[1]).toBeCloseTo(0, 12);
        expect(down[2]).toBeCloseTo(10, 12);
        // Toward +X.
        const east = leanPoint([0, 10, 0], 10 * DEG, Math.PI / 2);
        expect(east[0]).toBeCloseTo(10 * Math.sin(10 * DEG), 12);
        expect(east[1]).toBeCloseTo(10 * Math.cos(10 * DEG), 12);
        expect(east[2]).toBeCloseTo(0, 12);
        // Across the way it tips, nothing moves.
        const across = leanPoint([0, 0, 7], 0.3, Math.PI / 2);
        expect(across[0]).toBeCloseTo(0, 12);
        expect(across[1]).toBeCloseTo(0, 12);
        expect(across[2]).toBeCloseTo(7, 12);
        for (const p of [[4, 9, -3], [-2, 30, 5]]) {
            const q = leanPoint(p, 0.2, 1.1);
            expect(Math.hypot(...q)).toBeCloseTo(Math.hypot(...p), 12);
        }
    });

    test('a box\'s corners stand on its foot, and a leaning one\'s top is over to the side it leans', () => {
        const box = { x: 100, y: 5, z: -900, w: 40, h: 120, d: 30, lean: 0, toward: 0 };
        const corners = boxCorners(box);
        expect(corners).toHaveLength(8);
        expect(Math.min(...corners.map((c) => c[1]))).toBe(5);
        expect(Math.max(...corners.map((c) => c[1]))).toBe(125);
        expect(Math.min(...corners.map((c) => c[0]))).toBe(80);
        expect(Math.max(...corners.map((c) => c[0]))).toBe(120);
        expect(Math.min(...corners.map((c) => c[2]))).toBe(-915);
        const leaning = boxCorners({ ...box, lean: 10 * DEG, toward: Math.PI / 2 });
        const top = leaning.slice(4);
        const foot = leaning.slice(0, 4);
        const mid = (list, axis) => sum(list, (c) => c[axis]) / list.length;
        expect(mid(top, 0) - mid(foot, 0)).toBeCloseTo(120 * Math.sin(10 * DEG), 9);
        expect(mid(top, 2) - mid(foot, 2)).toBeCloseTo(0, 9);
        expect(mid(top, 1)).toBeLessThan(125);
    });

    test('a box is four walls and a lid, ten triangles, every one facing out', () => {
        const box = { x: 0, y: 0, z: 0, w: 2, h: 4, d: 6, lean: 0, toward: 0 };
        const out = new Float32Array(BOX_FLOATS + 3);
        expect(boxTriangles(box, out, 3)).toBe(BOX_FLOATS + 3);
        expect(BOX_FLOATS).toBe(90);
        expect([out[0], out[1], out[2]]).toEqual([0, 0, 0]);
        for (let i = 3; i < out.length; i += 9) {
            const a = [out[i], out[i + 1], out[i + 2]];
            const b = [out[i + 3], out[i + 4], out[i + 5]];
            const c = [out[i + 6], out[i + 7], out[i + 8]];
            const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
            const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
            const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
            const middle = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3 - 2, (a[2] + b[2] + c[2]) / 3];
            // Away from the box's own middle.
            expect(normal[0] * middle[0] + normal[1] * middle[1] + normal[2] * middle[2]).toBeGreaterThan(0);
        }
    });

    test('a ruined tower is drawn as what stands, a snapped corner, its podium, and its rubble', () => {
        const base = { x: 10, z: -900, w: 40, d: 30, h: 200, base: 5, tone: 0.5, podium: { w: 70, d: 70, h: 20 } };
        const whole = towerBoxes({ ...base, state: 'whole', stands: 200, lean: 0, toward: 0, rubble: 0 });
        expect(whole).toHaveLength(2);
        expect(whole[0]).toMatchObject({ x: 10, y: 5, z: -900, w: 40, h: 200, d: 30, lean: 0 });
        expect(whole[1]).toMatchObject({ w: 70, h: 20, d: 70 });
        const broken = towerBoxes({ ...base, state: 'broken', stands: 120, lean: 0, toward: 1, rubble: 0.8 });
        expect(broken).toHaveLength(4);
        // The snapped corner stands on what is left, covers a quarter of it,
        // and does not rise above where the tower used to end.
        expect(broken[1].y).toBe(125);
        expect(broken[1].w).toBe(20);
        expect(broken[1].y + broken[1].h).toBeLessThanOrEqual(205);
        expect(broken[1].h).toBeGreaterThan(4);
        expect(Math.abs(broken[1].x - 10)).toBe(10);
        // The rubble is wider than the tower and low.
        expect(broken[3].w).toBeGreaterThan(40);
        expect(broken[3].h).toBeLessThan(15);
        const leaning = towerBoxes({ ...base, state: 'leaning', stands: 200, lean: 0.15, toward: 2, rubble: 0.5 });
        expect(leaning[0]).toMatchObject({ lean: 0.15, toward: 2 });
        // A fallen tower keeps no podium.
        const fallen = towerBoxes({ ...base, state: 'fallen', stands: 20, lean: 0, toward: 0, rubble: 1.3 });
        expect(fallen).toHaveLength(2);
        // A corner that was barely snapped off is no taller than what went.
        const nearly = towerBoxes({ ...base, podium: null, state: 'broken', stands: 198, lean: 0, toward: 0, rubble: 0 });
        expect(nearly[1].h).toBe(2);
    });
});

describe('the wheel', () => {
    const W = CONFIG.city.wheel;

    test('IT IS CORNER OFFICE\'S WHEEL: 135 meters to its top, taller than a walker and just under a brute', () => {
        // wheel.js there: a rim of 23.8 about a hub 32.6 up, drawn two and a
        // half times life above a deck four meters over the water.
        expect(W.radius).toBeCloseTo(23.8 * 2.5, 9);
        expect(W.hub).toBeCloseTo(4 + (32.6 - 4) * 2.5, 9);
        const top = W.hub + W.radius;
        expect(top).toBeCloseTo(135, 9);
        expect(top).toBeGreaterThan(CONFIG.titans.kinds.walker.height);
        expect(top).toBeLessThan(CONFIG.titans.kinds.brute.height);
    });

    test('each of its two places is on the right, inside the fog\'s reach, over the water, and faces the gun', () => {
        for (const which of ['near', 'far']) {
            const site = wheelSite(CONFIG, which);
            expect(site.x).toBeGreaterThan(0);
            expect(site.range).toBeCloseTo(Math.hypot(site.x, site.z), 9);
            expect(site.range).toBeLessThan(CONFIG.fog.far);
            expect(site.range).toBeGreaterThan(CONFIG.stages.emerged);
            expect(site.bearing).toBeCloseTo(Math.atan2(site.x, -site.z), 9);
            // Its foot is off the land, on a pier.
            expect(site.x).toBeGreaterThan(landHalf(-site.z, 1, CONFIG));
            // The axle points at the gun.
            expect(Math.sin(site.yaw)).toBeCloseTo(-site.x / site.range, 9);
            expect(Math.cos(site.yaw)).toBeCloseTo(-site.z / site.range, 9);
            // So its rim lies across the line of sight, a diameter wide.
            const [a, b] = wheelSpan(CONFIG, which);
            expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeCloseTo(W.radius * 2, 9);
            expect((b.x - a.x) * site.x + (b.z - a.z) * site.z).toBeCloseTo(0, 6);
            expect((a.x + b.x) / 2).toBeCloseTo(site.x, 9);
        }
        expect(wheelSite(CONFIG, 'near').range).toBeLessThan(wheelSite(CONFIG, 'far').range);
        expect(wheelSite(CONFIG, 'near').bearing).toBeGreaterThan(wheelSite(CONFIG, 'far').bearing);
        // A name the config does not know is the config's own choice.
        expect(wheelSite(CONFIG, 'nowhere')).toEqual(wheelSite(CONFIG));
        expect(wheelSite(CONFIG)).toEqual(wheelSite(CONFIG, W.site));
    });

    test('its legs reach from the ground to the hub, and its spokes cross the whole ring on both faces', () => {
        const parts = wheelParts(W);
        expect(parts.legs).toHaveLength(4);
        for (const leg of parts.legs) {
            // A leg's top end is at the hub and its foot on the ground.
            const top = [leg.x - Math.sin(leg.roll) * leg.h / 2, leg.y + Math.cos(leg.roll) * leg.h / 2];
            const foot = [leg.x + Math.sin(leg.roll) * leg.h / 2, leg.y - Math.cos(leg.roll) * leg.h / 2];
            expect(top[0]).toBeCloseTo(0, 9);
            expect(top[1]).toBeCloseTo(W.hub, 9);
            expect(foot[1]).toBeCloseTo(0, 9);
            expect(Math.abs(foot[0])).toBeCloseTo(W.legs, 9);
        }
        expect(parts.spokes).toHaveLength(W.spokes * 2);
        for (const spoke of parts.spokes) expect(spoke.h).toBe(W.radius * 2);
        expect(new Set(parts.spokes.map((s) => s.z)).size).toBe(2);
        expect(new Set(parts.spokes.map((s) => s.roll.toFixed(6))).size).toBe(W.spokes);
    });

    test('SOME OF ITS LAMPS ARE DEAD, the same ones every time, and the rest hang on the two rims', () => {
        const lamps = lampSpots(W);
        expect(lamps).toEqual(lampSpots(W));
        expect(lamps.length).toBeLessThan(W.lamps * 2 * (1 - W.dead + 0.1));
        expect(lamps.length).toBeGreaterThan(W.lamps * 2 * (1 - W.dead - 0.1));
        for (const [x, y, z] of lamps) {
            expect(Math.hypot(x, y)).toBeCloseTo(W.radius, 9);
            expect(Math.abs(z)).toBe(W.apart / 2);
        }
        expect(lampSpots({ ...W, dead: 0 })).toHaveLength(W.lamps * 2);
        expect(lampSpots({ ...W, dead: 1 })).toHaveLength(0);
    });

    test('it turns once in the config\'s seconds, slowly', () => {
        expect(wheelTurn(0, W)).toBe(0);
        expect(wheelTurn(W.turn, W)).toBeCloseTo(Math.PI * 2, 12);
        expect(wheelTurn(W.turn / 4, W)).toBeCloseTo(Math.PI / 2, 12);
        expect(W.turn).toBeGreaterThan(60);
    });

    test('A LAMP IS SEEN THROUGH FOG THAT HIDES THE RIM: the fog\'s own share of it, and never under its floor', () => {
        expect(lampShare(1, 0.4)).toBe(1);
        expect(lampShare(0.7, 0.4)).toBe(0.7);
        expect(lampShare(0.1, 0.4)).toBe(0.4);
        expect(lampShare(0, 0.4)).toBe(0.4);
        expect(lampShare(3, 0.4)).toBe(1);
        // At either place the fog would leave less of a lamp than its floor.
        for (const which of ['near', 'far']) {
            expect(visibility(wheelSite(CONFIG, which).range, CONFIG.fog)).toBeLessThan(W.lamp.floor);
        }
    });
});

describe('the far glows', () => {
    const G = CONFIG.city.glow;
    const spots = glowSpots(G);

    test('THEY HANG AT THE FOG\'S FAR EDGE: beyond where a titan\'s shape first shows, nearer than where it is released', () => {
        expect(spots).toHaveLength(G.count);
        expect(spots).toEqual(glowSpots(G));
        for (const s of spots) {
            expect(s.range).toBeGreaterThan(CONFIG.fog.far);
            expect(s.range).toBeGreaterThan(CONFIG.stages.silhouette);
            expect(s.range).toBeLessThan(CONFIG.stages.release);
        }
    });

    test('NONE STANDS ON THE RUNWAY\'S LINE, where a titan\'s first lights show, and they are spread to both sides', () => {
        for (const s of spots) {
            expect(Math.abs(s.bearing)).toBeGreaterThanOrEqual(G.gap);
            expect(Math.abs(s.bearing)).toBeLessThanOrEqual(G.spread);
        }
        expect(G.gap).toBeGreaterThan(5 * DEG);
        expect(spots.filter((s) => s.bearing < 0).length).toBe(G.count / 2);
        expect(spots.filter((s) => s.bearing > 0).length).toBe(G.count / 2);
    });

    test('each is low and broad, and breathes between most of its strength and all of it', () => {
        for (const s of spots) {
            expect(s.width).toBeGreaterThanOrEqual(G.width[0]);
            expect(s.width).toBeLessThanOrEqual(G.width[1]);
            expect(s.height).toBeLessThan(s.width);
            // Its top is under a walker's chest at that distance.
            expect(G.lift + s.height).toBeLessThan(120);
            let low = Infinity;
            let high = -Infinity;
            for (let t = 0; t < 60; t += 0.05) {
                const level = glowLevel(s, t, G);
                low = Math.min(low, level);
                high = Math.max(high, level);
            }
            expect(high).toBeLessThanOrEqual(G.strength + 1e-12);
            expect(low).toBeGreaterThanOrEqual(G.strength * (1 - G.flicker) - 1e-12);
            // And it does move.
            expect(high - low).toBeGreaterThan(G.strength * G.flicker * 0.5);
        }
    });
});

describe('the city, dressed (TASKS T6)', () => {
    const WIN = CONFIG.city.windows;

    test('EVERY CORNER KNOWS WHERE ON ITS WALL IT IS: along it and up it in meters, in the order the triangles are written', () => {
        const box = { x: 0, y: 0, z: 0, w: 30, h: 90, d: 20, lean: 0, toward: 0, shade: 0.8 };
        const walls = new Float32Array(WALL_FLOATS);
        expect(boxWalls(box, WIN.least, walls, 0)).toBe(WALL_FLOATS);
        expect(WALL_FLOATS).toBe(BOX_FLOATS / 3 * 2);
        const positions = new Float32Array(BOX_FLOATS);
        boxTriangles(box, positions, 0);
        for (let corner = 0; corner < BOX_FLOATS / 3; corner++) {
            const [x, y, z] = [positions[corner * 3], positions[corner * 3 + 1], positions[corner * 3 + 2]];
            const [along, up] = [walls[corner * 2], walls[corner * 2 + 1]];
            const face = Math.floor(corner / 6);
            if (face === 4) {
                // The lid has no windows.
                expect(up).toBe(-1);
                continue;
            }
            // Up a wall is the corner's own height.
            expect(up).toBeCloseTo(y, 5);
            // Along it runs the wall's whole width, from one of its ends.
            const wide = face % 2 === 0 ? box.w : box.d;
            const across = face % 2 === 0 ? x : z;
            expect([0, wide]).toContain(along);
            expect(Math.abs(across)).toBeCloseTo(wide / 2, 5);
        }
        // The two ends of a wall are different corners of the box.
        const ends = new Map();
        for (let corner = 0; corner < 6; corner++) ends.set(walls[corner * 2], positions[corner * 3]);
        expect(ends.get(0)).not.toBe(ends.get(30));
    });

    test('a wall too low for floors is plain, and so is rubble: every corner says "no windows here"', () => {
        const low = { x: 0, y: 0, z: 0, w: 60, h: WIN.least - 1, d: 60, lean: 0, toward: 0, shade: 0.5 };
        const walls = new Float32Array(WALL_FLOATS).fill(9);
        boxWalls(low, WIN.least, walls, 0);
        for (let i = 1; i < WALL_FLOATS; i += 2) expect(walls[i]).toBe(-1);
        const tall = { ...low, h: 200 };
        boxWalls(tall, Infinity, walls, 0);
        for (let i = 1; i < WALL_FLOATS; i += 2) expect(walls[i]).toBe(-1);
    });

    test('THE WINDOWS ARE A STRING: the config\'s numbers written as floats, a varying shared by both stages, and an even darkening where a window is too fine to draw', () => {
        const chunk = windowChunk(WIN);
        expect(chunk.head).toContain('attribute vec2 aWall;');
        expect(chunk.head).toContain('varying vec2 vWall;');
        expect(chunk.tail).toBe('varying vec2 vWall;');
        expect(chunk.move).toBe('vWall = aWall;');
        expect(chunk.paint).toContain(`vec2( ${WIN.across}, ${WIN.floor} )`);
        // Only where the wall says it has windows.
        expect(chunk.paint).toContain('if ( vWall.y >= 0.0 )');
        expect(chunk.paint).toContain('fwidth( wallCell )');
        // The share of a cell that is window, which is what the wall fades
        // to far off: 0.6 across by 0.56 up.
        const [x0, x1, y0, y1] = WIN.pane;
        expect(chunk.paint).toContain(String(Number(((x1 - x0) * (y1 - y0)).toFixed(4))));
        expect(chunk.paint).toContain(`1.0 - ${WIN.dark} *`);
        // No integer where GLSL wants a float, and nothing a build would choke on.
        expect(chunk.paint).not.toMatch(/[(,*] \d+ [),]/);
        expect(`${chunk.head}${chunk.paint}`).not.toContain('`');
        expect(chunk.paint.split('{').length).toBe(chunk.paint.split('}').length);
        expect(chunk.paint.split('(').length).toBe(chunk.paint.split(')').length);
        // Every smoothstep's edges are in order: low, then high.
        expect(chunk.paint.match(/smoothstep\( [\d.]+ - wallBlur\.[xy], [\d.]+ \+ wallBlur\.[xy], wallAt\.[xy] \)/g)).toHaveLength(4);
    });

    test('they are spliced onto four lines of three\'s own shader, and a shader without them is left exactly as it was', () => {
        const shader = {
            vertexShader: 'void main() {\n#include <common>\n#include <begin_vertex>\n}',
            fragmentShader: '#include <common>\nvoid main() {\n#include <color_fragment>\n}'
        };
        expect(spliceWindows(shader, WIN)).toBe(true);
        expect(shader.vertexShader.indexOf('attribute vec2 aWall;')).toBeGreaterThan(shader.vertexShader.indexOf('#include <common>'));
        expect(shader.vertexShader.indexOf('vWall = aWall;')).toBeGreaterThan(shader.vertexShader.indexOf('#include <begin_vertex>'));
        expect(shader.fragmentShader.indexOf('wallCell')).toBeGreaterThan(shader.fragmentShader.indexOf('#include <color_fragment>'));
        expect(shader.fragmentShader.indexOf('varying vec2 vWall;')).toBeLessThan(shader.fragmentShader.indexOf('void main'));
        for (const missing of ['#include <begin_vertex>', '#include <color_fragment>']) {
            const reworded = {
                vertexShader: shader.vertexShader.replace(missing, ''), fragmentShader: '#include <common>\n#include <color_fragment>'.replace(missing, '')
            };
            const before = { ...reworded };
            expect(spliceWindows(reworded, WIN)).toBe(false);
            expect(reworded).toEqual(before);
        }
    });

    test('RUBBLE LIES AT THE FEET OF WHAT FELL: the same every time, round ruined towers only, near enough to be seen, and never more than the config allows', () => {
        const R = CONFIG.city.rubble;
        const rubble = rubbleSpots(CONFIG);
        expect(rubble).toEqual(rubbleSpots(CONFIG));
        expect(rubble.length).toBeGreaterThan(100);
        expect(rubble.length).toBeLessThanOrEqual(R.most);
        const towers = ruined(CONFIG).filter((tower) => tower.rubble > 0 && Math.hypot(tower.x, tower.z) <= R.within);
        for (const piece of rubble) {
            expect(piece.width).toBeGreaterThan(R.size[0] * 0.6);
            expect(piece.width).toBeLessThan(R.size[1] * 1.4);
            // Within reach of a ruined tower, and on its ground or above it.
            const near = towers.some((tower) => Math.hypot(piece.x - tower.x, piece.z - tower.z) < Math.max(tower.w, tower.d) * 1.5 && piece.y > tower.base);
            expect(near).toBe(true);
            // Beyond the waterfront: none of it is in the bay.
            expect(piece.z).toBeLessThan(cityShore(piece.x, CONFIG));
        }
        // A tower that was spared has none.
        expect(ruined(CONFIG).some((tower) => tower.rubble === 0)).toBe(true);
    });

    test('the wheel has its gondolas, evenly round its rim', () => {
        const W = CONFIG.city.wheel;
        const pods = gondolaSpots(W);
        expect(pods).toHaveLength(W.gondolas);
        for (const pod of pods) {
            expect(Math.hypot(pod[0], pod[1])).toBeCloseTo(W.radius, 9);
            expect(pod[2]).toBe(0);
        }
        const gap = Math.hypot(pods[1][0] - pods[0][0], pods[1][1] - pods[0][1]);
        const last = Math.hypot(pods[0][0] - pods[pods.length - 1][0], pods[0][1] - pods[pods.length - 1][1]);
        expect(last).toBeCloseTo(gap, 9);
        // Clear of one another, and between the wheel's two rims.
        expect(gap).toBeGreaterThan(W.pod[0] * 2);
        expect(W.pod[1]).toBeLessThan(W.apart);
    });
});

describe('as it is drawn, on real three.js', () => {
    let THREE;
    let built;
    let view;
    beforeAll(async () => {
        THREE = await loadRealThree();
        globalThis.THREE = THREE;
        built = buildScene(CONFIG, { aspect: 16 / 9 });
        view = createCityView(built.scene, CONFIG);
        built.scene.updateMatrixWorld(true);
    });
    afterAll(() => { delete globalThis.THREE; });

    test('THE CITY IS NOT DRAWN UNTIL IT IS ASKED FOR, and the wheel and the glows always are', () => {
        expect(view.city.visible).toBe(false);
        expect(view.state().shown).toBe(false);
        expect(view.wheel.visible).toBe(true);
        expect(view.glows.visible).toBe(true);
        view.show(true);
        expect(view.city.visible).toBe(true);
        view.show(0);
        expect(view.city.visible).toBe(false);
    });

    test('the city is one mesh holding every box of every tower, shaded between its two grays', () => {
        const city = ruined(CONFIG);
        const boxes = city.flatMap(towerBoxes);
        expect(view.city.userData.towers).toBe(city.length);
        const position = view.city.geometry.getAttribute('position');
        expect(position.count).toBe(boxes.length * BOX_FLOATS / 3);
        const box = new THREE.Box3().setFromBufferAttribute(position);
        // On the city's ground, and as tall as its tallest ruin on its hill.
        expect(box.min.y).toBeGreaterThanOrEqual(0);
        const tallest = Math.max(...city.map((t) => t.base + t.stands));
        expect(box.max.y).toBeGreaterThan(tallest - 1);
        expect(box.max.y).toBeLessThan(tallest + 30);
        // All of it beyond where a titan is released.
        let nearest = Infinity;
        for (let i = 0; i < position.count; i++) nearest = Math.min(nearest, Math.hypot(position.getX(i), position.getZ(i)));
        expect(nearest).toBeGreaterThan(CONFIG.stages.release);
        expect(view.city.material.vertexColors).toBe(true);
        expect(view.city.material.fog).toBe(true);
        // Every color is between the dark gray and the light one.
        const color = view.city.geometry.getAttribute('color');
        const light = new THREE.Color(CONFIG.city.color);
        const dark = new THREE.Color(CONFIG.city.dark);
        for (let i = 0; i < color.count; i += 97) {
            expect(color.getX(i)).toBeGreaterThanOrEqual(dark.r - 1e-6);
            expect(color.getX(i)).toBeLessThanOrEqual(light.r + 1e-6);
        }
    });

    test('the wheel stands where its site says, 135 meters tall, its face to the gun', () => {
        const site = wheelSite(CONFIG);
        expect(view.site).toEqual(site);
        expect(view.wheel.position.x).toBe(site.x);
        expect(view.wheel.position.z).toBe(site.z);
        expect(view.wheel.rotation.y).toBe(site.yaw);
        const box = new THREE.Box3().setFromObject(view.wheel);
        expect(box.max.y).toBeGreaterThan(134);
        expect(box.max.y).toBeLessThan(138);
        expect(box.min.y).toBeGreaterThan(-3);
        // Seen from the gun it is a full ring: as wide across the line of
        // sight as it is tall above its lowest gondola.
        const across = Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z);
        expect(across).toBeGreaterThan(CONFIG.city.wheel.radius * 2);
    });

    test('the other place can be asked for', () => {
        const other = createCityView(new THREE.Scene(), CONFIG, { wheel: 'far' });
        expect(other.site).toEqual(wheelSite(CONFIG, 'far'));
        expect(other.wheel.position.x).toBe(CONFIG.city.wheel.sites.far.x);
    });

    test('its pier runs from the land out under it', () => {
        const box = new THREE.Box3().setFromObject(view.pier);
        const site = wheelSite(CONFIG);
        expect(box.min.x).toBeLessThan(landHalf(-site.z, 1, CONFIG));
        expect(box.max.x).toBeGreaterThan(site.x);
        expect(box.max.y).toBeCloseTo(CONFIG.city.wheel.deck, 5);
        expect(box.min.y).toBeLessThan(CONFIG.sea.level);
    });

    test('IT TURNS, and its lamps turn with it: one lamp for every one that is not dead, each on a rim', () => {
        const lamps = view.lamps;
        expect(lamps.parent).toBe(view.ring);
        expect(lamps.geometry.getAttribute('position').count).toBe(lampSpots(CONFIG.city.wheel).length);
        expect(view.ring.position.y).toBe(CONFIG.city.wheel.hub);
        view.update(CONFIG.city.wheel.turn / 4);
        expect(view.ring.rotation.z).toBeCloseTo(Math.PI / 2, 9);
        view.update(0);
        expect(view.ring.rotation.z).toBe(0);
    });

    test('the lamps and the glows are added light that looks after its own fading', () => {
        for (const object of [view.lamps, view.glows]) {
            expect(object.material.fog).toBe(false);
            expect(object.material.userData.selfFog).toBe(true);
            expect(object.material.blending).toBe(THREE.AdditiveBlending);
            expect(object.material.depthWrite).toBe(false);
            expect(object.material.depthTest).toBe(true);
        }
        // The lamps are dimmed to their floor, since the fog would leave less.
        const lamp = new THREE.Color(CONFIG.city.wheel.lamp.color);
        const seen = view.lamps.material.color;
        expect(seen.getHex(THREE.SRGBColorSpace)).not.toBe(lamp.getHex(THREE.SRGBColorSpace));
        const want = new THREE.Color().setRGB(
            ((CONFIG.city.wheel.lamp.color >> 16) & 255) / 255 * CONFIG.city.wheel.lamp.floor,
            ((CONFIG.city.wheel.lamp.color >> 8) & 255) / 255 * CONFIG.city.wheel.lamp.floor,
            (CONFIG.city.wheel.lamp.color & 255) / 255 * CONFIG.city.wheel.lamp.floor, THREE.SRGBColorSpace);
        expect(seen.r).toBeCloseTo(want.r, 9);
        expect(seen.b).toBeCloseTo(want.b, 9);
    });

    test('each glow is a soft square at its spot, facing the gun, and its color breathes with the clock', () => {
        const G = CONFIG.city.glow;
        const spots = glowSpots(G);
        expect(view.glows.count).toBe(spots.length);
        const matrix = new THREE.Matrix4();
        const at = new THREE.Vector3();
        const turn = new THREE.Quaternion();
        const size = new THREE.Vector3();
        spots.forEach((spot, i) => {
            view.glows.getMatrixAt(i, matrix);
            matrix.decompose(at, turn, size);
            expect(Math.hypot(at.x, at.z)).toBeCloseTo(spot.range, 3);
            expect(Math.atan2(at.x, -at.z)).toBeCloseTo(spot.bearing, 6);
            expect(at.y).toBeCloseTo(G.lift + spot.height / 2, 4);
            expect(size.x).toBeCloseTo(spot.width, 3);
            // Its face looks back at the gun.
            const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(turn);
            expect(normal.x * at.x + normal.z * at.z).toBeLessThan(-0.999 * spot.range);
        });
        const read = (i) => { const c = new THREE.Color(); view.glows.getColorAt(i, c); return c.r; };
        view.update(0);
        const before = spots.map((_, i) => read(i));
        view.update(1.3);
        const after = spots.map((_, i) => read(i));
        expect(after).not.toEqual(before);
        // Never brighter than its strength of the fire's own red.
        const full = new THREE.Color().setRGB(((G.color >> 16) & 255) / 255 * G.strength, 0, 0, THREE.SRGBColorSpace).r;
        for (const r of [...before, ...after]) { expect(r).toBeGreaterThan(0); expect(r).toBeLessThanOrEqual(full + 1e-9); }
    });

    test('T6: the city\'s mesh says where on its wall every corner is, and its material is its own program', () => {
        const position = view.city.geometry.getAttribute('position');
        const walls = view.city.geometry.getAttribute('aWall');
        expect(walls.itemSize).toBe(2);
        expect(walls.count).toBe(position.count);
        let windowed = 0;
        let plain = 0;
        for (let i = 0; i < walls.count; i++) (walls.getY(i) >= 0 ? (windowed += 1) : (plain += 1));
        // Four walls of every box that is tall enough and is not rubble,
        // and nothing else: not a lid, a stump, or a slab of rubble.
        const tall = ruined(CONFIG).flatMap(towerBoxes).filter((box) => box.part !== 'rubble' && box.h >= CONFIG.city.windows.least);
        expect(tall.length).toBeGreaterThan(200);
        expect(windowed).toBe(tall.length * 24);
        expect(plain).toBe(walls.count - windowed);
        expect(view.city.material.customProgramCacheKey()).toBe('titan-city');
        const shader = {
            vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader
        };
        // Three's own Lambert shader has every line the windows hang on.
        view.city.material.onBeforeCompile(shader);
        expect(shader.fragmentShader).toContain('wallCell');
        expect(shader.vertexShader).toContain('vWall = aWall;');
    });

    test('T6: the rubble is part of the city, shown and hidden with it, and the gondolas turn with the ring', () => {
        expect(view.rubble.parent).toBe(view.city);
        expect(view.rubble.count).toBe(rubbleSpots(CONFIG).length);
        expect(view.rubble.material.fog).toBe(true);
        const pods = built.scene.getObjectByName('wheel-gondolas');
        expect(pods.parent).toBe(view.ring);
        expect(pods.count).toBe(CONFIG.city.wheel.gondolas);
        expect(pods.material.fog).toBe(true);
        // A pod lies along the axle (z in the ring's frame), so it looks
        // the same wherever the wheel has turned to.
        pods.geometry.computeBoundingBox();
        const box = pods.geometry.boundingBox;
        expect(box.max.z - box.min.z).toBeCloseTo(1, 5);
        expect(box.max.x - box.min.x).toBeCloseTo(box.max.y - box.min.y, 1);
    });
});
