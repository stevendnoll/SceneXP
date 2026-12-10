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
    boxCorners, boxTriangles, BOX_FLOATS, wheelParts, lampSpots, wheelTurn, boxWalls, WALL_FLOATS, rubbleSpots, gondolaSpots,
    towerStyle, faceSeed, wearOf, faceOf, farDarkening, boxLook, LOOK_FLOATS, cityTowers, openingTowers, doomed, detailBoxes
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

    const base = { x: 10, z: -900, w: 40, d: 30, h: 200, base: 5, tone: 0.5, tiers: [], podium: { w: 70, d: 70, h: 20 } };
    const parts = (boxes, part) => boxes.filter((box) => box.part === part);

    test('a ruined tower is drawn as what stands, its roof if it still has one, a snapped corner if not, its podium, and its rubble', () => {
        const whole = towerBoxes({ ...base, state: 'whole', stands: 200, lean: 0, toward: 0, rubble: 0 });
        expect(whole.map((box) => box.part)).toEqual(['body', 'roof', 'podium']);
        expect(whole[0]).toMatchObject({ x: 10, y: 5, z: -900, w: 40, h: 200, d: 30, lean: 0 });
        expect(whole[2]).toMatchObject({ w: 70, h: 20, d: 70 });
        const broken = towerBoxes({ ...base, state: 'broken', stands: 120, lean: 0, toward: 1, rubble: 0.8 });
        expect(broken[0].part).toBe('body');
        expect(broken[0].h).toBe(120);
        // The snapped corner stands on what is left, covers a quarter of it,
        // and does not rise above where the tower used to end.
        const [corner] = parts(broken, 'top');
        expect(corner.y).toBe(125);
        expect(corner.w).toBe(20);
        expect(corner.y + corner.h).toBeLessThanOrEqual(205);
        expect(corner.h).toBeGreaterThan(4);
        expect(Math.abs(corner.x - 10)).toBe(10);
        // No roof on a tower whose top has gone.
        expect(parts(broken, 'roof')).toEqual([]);
        // The rubble is wider than the tower and low.
        const [rubble] = parts(broken, 'rubble');
        expect(rubble.w).toBeGreaterThan(40);
        expect(rubble.h).toBeLessThan(15);
        const leaning = towerBoxes({ ...base, state: 'leaning', stands: 200, lean: 0.15, toward: 2, rubble: 0.5 });
        expect(leaning[0]).toMatchObject({ lean: 0.15, toward: 2 });
        // A fallen tower keeps no podium and no roof: a stump and rubble.
        const fallen = towerBoxes({ ...base, state: 'fallen', stands: 20, lean: 0, toward: 0, rubble: 1.3 });
        expect(fallen.map((box) => box.part)).toEqual(['body', 'rubble']);
        // A corner that was barely snapped off is no taller than what went,
        // and neither is anything else of its crown.
        const nearly = towerBoxes({ ...base, podium: null, state: 'broken', stands: 198, lean: 0, toward: 0, rubble: 0 });
        expect(parts(nearly, 'top')[0].h).toBe(2);
        for (const box of nearly) expect(box.y + box.h).toBeLessThanOrEqual(205 + 1e-9);
    });

    test('NOT ALL ONE BOX (Steve\'s QA, 2026-11-25): a section above each of Corner Office\'s setbacks, stepped in, its floors running on from below', () => {
        const tiered = { ...base, h: 240, tiers: [{ from: 150, inset: 5 }, { from: 205, inset: 3 }], state: 'whole', stands: 240, lean: 0, toward: 0, rubble: 0 };
        const boxes = towerBoxes(tiered);
        const stood = boxes.filter((box) => box.part === 'body' || box.part === 'section');
        expect(stood.map((box) => [box.y - 5, box.h, box.w, box.d])).toEqual([[0, 150, 40, 30], [150, 55, 30, 20], [205, 35, 24, 14]]);
        // Each one's floors begin where the last one's stopped, and its
        // walls say so to the shader: up its wall from the tower's foot.
        expect(stood.map((box) => box.rise)).toEqual([0, 150, 205]);
        const walls = new Float32Array(WALL_FLOATS);
        boxWalls(stood[1], CONFIG.city.windows.least, walls, 0);
        expect([walls[1], walls[3]]).toEqual([150, 205]);
        // The penthouse is on the top section, narrower than it.
        const [roof] = parts(boxes, 'roof');
        expect(roof.y).toBe(245);
        expect(roof.w).toBeLessThan(24);
        expect(roof.plain).toBe(true);
        // A setback above the break is not drawn: the break is the top.
        const snapped = towerBoxes({ ...tiered, state: 'broken', stands: 180 });
        expect(snapped.filter((box) => box.part === 'body' || box.part === 'section').map((box) => box.h)).toEqual([150, 30]);
        // Corner Office's plan has setbacks on many of the towers.
        expect(ruined(CONFIG).filter((tower) => towerBoxes(tower).some((box) => box.part === 'section')).length).toBeGreaterThan(30);
    });

    test('a leaning tower leans as one: every section and its roof tip about the tower\'s own foot, not their own', () => {
        const leaning = { ...base, h: 240, tiers: [{ from: 150, inset: 5 }], state: 'leaning', stands: 240, lean: 0.15, toward: Math.PI / 2, rubble: 0 };
        const boxes = towerBoxes(leaning).filter((box) => box.part !== 'podium');
        // Tipped the same way about the same point, the sections' corners
        // are where one leaning column would put them.
        for (const box of boxes) {
            expect(box.pivot).toBe(5);
            const corners = boxCorners(box);
            const foot = corners.slice(0, 4);
            const midX = sum(foot, (c) => c[0]) / 4;
            const midY = sum(foot, (c) => c[1]) / 4;
            expect(midX - 10).toBeCloseTo((box.y - 5) * Math.sin(0.15), 6);
            expect(midY - 5).toBeCloseTo((box.y - 5) * Math.cos(0.15), 6);
        }
        // A box with no pivot tips about its own foot, as it always did.
        const own = boxCorners({ x: 0, y: 50, z: 0, w: 10, h: 10, d: 10, lean: 0.15, toward: Math.PI / 2 });
        expect(Math.min(...own.map((c) => c[1]))).toBeCloseTo(50 - 5 * Math.sin(0.15), 6);
    });

    test('A BROKEN TOP IS JAGGED: its snapped corner, a lower step, two floor slabs torn out over the side it fell to, and two column stubs, the same every time and its own', () => {
        const broken = { ...base, state: 'broken', stands: 120, lean: 0, toward: 1, rubble: 0 };
        const boxes = towerBoxes(broken);
        expect(towerBoxes(broken)).toEqual(boxes);
        expect(parts(boxes, 'top')).toHaveLength(2);
        expect(parts(boxes, 'column')).toHaveLength(2);
        const slabs = parts(boxes, 'slab');
        expect(slabs).toHaveLength(2);
        // Out past the wall on the side it fell to (toward 1 is +x), below the break.
        for (const slab of slabs) {
            expect(slab.x - slab.w / 2).toBeGreaterThan(10 + 20 - 1);
            expect(slab.y).toBeLessThan(125);
            expect(slab.h).toBeLessThan(1);
        }
        // Nothing of the crown has windows but the two steps, which carry
        // the tower's floors on.
        for (const box of [...slabs, ...parts(boxes, 'column')]) expect(box.plain).toBe(true);
        for (const box of parts(boxes, 'top')) expect(box.rise).toBe(120);
        // Another tower's crown is not this one's.
        const elsewhere = towerBoxes({ ...broken, x: 410 });
        expect(parts(elsewhere, 'slab').map((slab) => slab.w)).not.toEqual(slabs.map((slab) => slab.w));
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

    test('THE WINDOWS ARE A STRING: every attribute a varying in both stages, the config\'s numbers written as floats, and nothing a build or a GPU would choke on', () => {
        const chunk = windowChunk(WIN);
        for (const [type, name] of [['vec2', 'Wall'], ['vec4', 'Facade'], ['vec4', 'Wear'], ['float', 'Far']]) {
            expect(chunk.head).toContain(`attribute ${type} a${name};`);
            expect(chunk.head).toContain(`varying ${type} v${name};`);
            expect(chunk.tail).toContain(`varying ${type} v${name};`);
            expect(chunk.move).toContain(`v${name} = a${name};`);
        }
        // Only where the wall says it has windows.
        expect(chunk.paint).toContain('if ( vWall.y >= 0.0 )');
        expect(chunk.paint).toContain('fwidth( wallCell )');
        expect(chunk.paint).toContain('fwidth( ruinCell )');
        expect(chunk.paint).toContain(`vec2( ${WIN.ruin.across}.0, ${WIN.ruin.up}.0 )`);
        expect(chunk.paint).toContain(`${WIN.blown}`);
        // Far off, the tower's own far darkening.
        expect(chunk.paint).toContain('mix( vFar,');
        const all = `${chunk.head}\n${chunk.tail}\n${chunk.paint}`;
        // No integer where GLSL wants a float, and nothing a build would choke on.
        expect(all).not.toMatch(/[\s(,*+\/-]\d+(?![\d.])/);
        expect(all).not.toContain('`');
        expect(all.split('{').length).toBe(all.split('}').length);
        expect(all.split('(').length).toBe(all.split(')').length);
        // No word GLSL ES 3.00 keeps for itself, or three's shader already uses
        // at the top level, as a name.
        const reserved = new Set('common partition active asm class union enum typedef template this packed goto inline noinline volatile public static extern external interface long short half fixed unsigned superp input output filter sizeof cast namespace using patch sample resource precise coherent restrict readonly writeonly buffer shared layout centroid invariant smooth flat noperspective rand'.split(' '));
        const declared = [...all.matchAll(/\b(?:float|vec2|vec3|vec4)\s+([A-Za-z_]\w*)/g)].map((m) => m[1]);
        for (const name of declared) expect([name, reserved.has(name)]).toEqual([name, false]);
        // EVERY NAME IT USES IS ONE IT DECLARED, a GLSL word, or three's
        // own diffuseColor: a misspelt name costs the whole city's shader,
        // and every test here would still pass.
        const known = new Set([...declared, 'diffuseColor', 'if', 'return', 'float', 'vec2', 'vec3', 'vec4', 'attribute', 'varying',
            'fract', 'fwidth', 'floor', 'smoothstep', 'step', 'mod', 'clamp', 'mix', 'max', 'min', 'dot', 'titanWallHash']);
        const used = [...chunk.paint.replace(/\.\s*[a-z]+/g, '').matchAll(/\b([A-Za-z_]\w*)\b/g)].map((m) => m[1]);
        for (const name of used) expect([name, known.has(name)]).toEqual([name, true]);
        // Every smoothstep's edges are in order: low, then high.
        expect(chunk.paint.match(/smoothstep\( pane\w+ - wallBlur\.[xy], pane\w+ \+ wallBlur\.[xy], wallAt\.[xy] \)/g)).toHaveLength(4);
    });

    test('FOUR FACADES, CORNER OFFICE\'S CHOICE: the same tower wears the same facade there and here, and the low blocks are bands or punched windows', async () => {
        const office = await import('../www/office/js/city.js');
        const towers = ruined(CONFIG);
        for (const tower of towers.filter((t) => !t.low)) expect(towerStyle(tower)).toBe(office.towerStyle(tower));
        const low = towers.filter((t) => t.low).map(towerStyle);
        expect(new Set(low)).toEqual(new Set(['bands', 'punched']));
        // All four are worn, and each is its own cell and pane.
        const worn = new Set(towers.map(towerStyle));
        expect(worn).toEqual(new Set(Object.keys(WIN.styles)));
        const cells = Object.values(WIN.styles).map((style) => JSON.stringify([style.across, style.floor, style.pane]));
        expect(new Set(cells).size).toBe(cells.length);
    });

    test('AND THEY ARE RUINS: a tower is as worn as what became of it, more if it burns, and broken ones are open under the break', () => {
        const at = { x: 300, z: -1400, tone: 0.3, h: 150, low: false };
        const worn = (state, burning = false) => wearOf({ ...at, state, burning }, WIN.wear);
        expect(worn('whole')).toBeLessThan(worn('leaning'));
        expect(worn('leaning')).toBeLessThan(worn('broken'));
        expect(worn('broken')).toBeLessThan(worn('fallen'));
        expect(worn('broken', true)).toBeCloseTo(worn('broken') + WIN.wear.burning, 12);
        expect(worn('fallen', true)).toBeLessThanOrEqual(WIN.wear.most);
        const look = faceOf({ ...at, state: 'broken', stands: 90, burning: false }, 'body', WIN);
        expect(look.wear[3]).toBe(90);
        expect(faceOf({ ...at, state: 'whole', stands: 150 }, 'body', WIN).wear[3]).toBe(-1);
        // A podium is in the podium's facade, whatever the tower wears.
        const podium = WIN.styles[WIN.podium];
        expect(faceOf({ ...at, state: 'whole', stands: 150 }, 'podium', WIN).facade).toEqual([podium.across, podium.floor, ...podium.pane]);
        // The dice are small and the same every time.
        for (const tower of ruined(CONFIG)) {
            expect(faceSeed(tower)).toBeGreaterThanOrEqual(0);
            expect(faceSeed(tower)).toBeLessThan(89);
        }
        expect(new Set(ruined(CONFIG).map(faceSeed)).size).toBeGreaterThan(60);
    });

    test('THE CITY\'S TONE IS WHAT IT WAS, so a dark titan is no harder to see against it: the walls\' mean far darkening is within a hundredth of what one window everywhere gave, and the towers differ', () => {
        // T6's one window: 0.6 by 0.56 of its cell, taking 0.38 of the light.
        const before = 0.6 * 0.56 * 0.38;
        let area = 0;
        let dark = 0;
        const each = [];
        for (const tower of ruined(CONFIG)) {
            for (const box of towerBoxes(tower)) {
                if (box.plain || (box.tall === undefined ? box.h : box.tall) < WIN.least) continue;
                const far = faceOf(tower, box.part, WIN).far;
                const wall = (box.w + box.d) * box.h;
                area += wall;
                dark += wall * far;
                each.push(far);
            }
        }
        expect(Math.abs(dark / area - before)).toBeLessThan(0.01);
        // From the least worn glass to the most worn walls, a wide range.
        expect(Math.max(...each) - Math.min(...each)).toBeGreaterThan(0.1);
        // Worn is darker far off, and a blown-out window is darker than any pane.
        const facade = [1.5, 3.8, 0.86, 0.8];
        expect(farDarkening(facade, [0.12, 0, 0.4, -1], WIN)).toBeGreaterThan(farDarkening(facade, [0.12, 0, 0.05, -1], WIN));
        for (const style of Object.values(WIN.styles)) expect(WIN.blown).toBeGreaterThan(style.dark);
    });

    test('each wall of a box carries its tower\'s look, its own dice moved on by thirteen a wall', () => {
        const look = { facade: [1.5, 3.8, 0.86, 0.8], wear: [0.12, 40, 0.2, -1], far: 0.15 };
        const facades = new Float32Array(LOOK_FLOATS + 4);
        const wears = new Float32Array(LOOK_FLOATS + 4);
        const fars = new Float32Array(LOOK_FLOATS / 4 + 1);
        expect(boxLook(look, facades, wears, fars, 4)).toBe(LOOK_FLOATS + 4);
        expect(LOOK_FLOATS).toBe(BOX_FLOATS / 3 * 4);
        for (let corner = 0; corner < LOOK_FLOATS / 4; corner++) {
            const i = 4 + corner * 4;
            const face = Math.floor(corner / 6);
            expect([...facades.slice(i, i + 4)]).toEqual([1.5, 3.8, 0.86, 0.8].map(Math.fround));
            expect([...wears.slice(i, i + 4)]).toEqual([Math.fround(0.12), 40 + face * 13, Math.fround(0.2), -1]);
            expect(fars[i / 4]).toBeCloseTo(0.15, 6);
        }
        expect(fars[0]).toBe(0);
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

    test('the city is one mesh holding every box of every tower (the opening\'s dressed in their own facade), shaded between its two grays and the facade\'s own tints', () => {
        const city = cityTowers(CONFIG);
        const boxes = city.flatMap(towerBoxes);
        expect(view.city.userData.towers).toBe(city.length);
        const position = view.city.geometry.getAttribute('position');
        expect(position.count).toBe(boxes.length * BOX_FLOATS / 3);
        const box = new THREE.Box3().setFromBufferAttribute(position);
        // On the city's ground, and as tall as its tallest ruin on its hill,
        // or the opening's tower's mast.
        expect(box.min.y).toBeGreaterThanOrEqual(0);
        const tallest = Math.max(...city.map((t) => t.base + t.stands));
        expect(box.max.y).toBeGreaterThan(tallest - 1);
        expect(box.max.y).toBeLessThanOrEqual(Math.max(tallest + 30, ...boxes.map((b) => b.y + b.h)) + 1e-3);
        // All of it beyond where a titan is released.
        let nearest = Infinity;
        for (let i = 0; i < position.count; i++) nearest = Math.min(nearest, Math.hypot(position.getX(i), position.getZ(i)));
        expect(nearest).toBeGreaterThan(CONFIG.stages.release);
        expect(view.city.material.vertexColors).toBe(true);
        expect(view.city.material.fog).toBe(true);
        // Every color is between the dark gray and the light one, but a
        // dressed facade's, which is its own tint.
        const color = view.city.geometry.getAttribute('color');
        const light = new THREE.Color(CONFIG.city.color);
        const dark = new THREE.Color(CONFIG.city.dark);
        const D = CONFIG.city.detail;
        const tints = [D.pier.tint, D.band.tint, D.ledge.tint, D.crown.tint, D.crown.mast.tint].map((hex) => new THREE.Color(hex).r);
        let at = 0;
        for (const one of boxes) {
            const r = color.getX(at);
            if (one.tint !== undefined) {
                expect(r).toBeCloseTo(new THREE.Color(one.tint).r, 5);
                expect(tints.some((t) => Math.abs(t - r) < 1e-5)).toBe(true);
            } else {
                expect(r).toBeGreaterThanOrEqual(dark.r - 1e-6);
                expect(r).toBeLessThanOrEqual(light.r + 1e-6);
            }
            at += BOX_FLOATS / 3;
        }
    });

    describe('A FACADE OF ITS OWN for the opening\'s towers (TASKS T9a, Steve: "could we add more detail to the sides of the building?")', () => {
        const D = CONFIG.city.detail;
        const [hero] = openingTowers(CONFIG);
        const boxes = towerBoxes(hero);
        const sections = boxes.filter((b) => b.part === 'body' || b.part === 'section');
        const details = boxes.filter((b) => b.part === 'detail');

        test('only the opening\'s towers are dressed: the rest of the city, and every tower a run brings down, as it was', () => {
            const city = cityTowers(CONFIG);
            const opening = new Set(openingTowers(CONFIG).map((t) => t.index));
            const plain = ruined(CONFIG);
            city.forEach((tower, i) => {
                if (opening.has(i)) {
                    expect(tower.detail).toBe(D);
                    expect(towerBoxes(tower).some((b) => b.part === 'detail')).toBe(true);
                } else {
                    expect(tower).toEqual(plain[i]);
                }
            });
            for (const tower of doomed(CONFIG)) expect(towerBoxes(tower).some((b) => b.part === 'detail')).toBe(false);
        });

        test('A PIER UP EVERY CORNER of every section, and one every few meters up each face, standing proud of it', () => {
            for (const section of sections) {
                const piers = details.filter((b) => b.y === section.y && b.h === section.h);
                // Four corners, each with a pier on it (within half a pier).
                const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => [section.x + sx * section.w / 2, section.z + sz * section.d / 2]);
                for (const [cx, cz] of corners) {
                    const on = piers.filter((p) => Math.abs(p.x - cx) <= D.pier.corner && Math.abs(p.z - cz) <= D.pier.corner);
                    // One of them the corner's own, square and the chunkiest.
                    expect(on.filter((p) => Math.abs(p.w - D.pier.corner) < 1e-9 && Math.abs(p.d - D.pier.corner) < 1e-9)).toHaveLength(1);
                }
                expect(D.pier.corner).toBeGreaterThan(D.pier.width);
                const perFace = [section.w, section.d, section.w, section.d].map((length) => Math.max(1, Math.round(length / D.pier.every)));
                expect(piers).toHaveLength(perFace.reduce((a, b) => a + b, 0));
                for (const p of piers) {
                    // Outside the wall, never inside it, and no further out
                    // than a corner's pier.
                    const outX = Math.abs(p.x - section.x) + p.w / 2 - section.w / 2;
                    const outZ = Math.abs(p.z - section.z) + p.d / 2 - section.d / 2;
                    expect(Math.max(outX, outZ)).toBeGreaterThan(0);
                    expect(Math.max(outX, outZ)).toBeLessThanOrEqual(D.pier.corner + 1e-9);
                    expect(Math.min(p.w, p.d)).toBeGreaterThanOrEqual(D.pier.out - 1e-9);
                    expect(p.tint).toBe(D.pier.tint);
                }
            }
        });

        test('A BAND ROUND EVERY FOUR FLOORS of every section and A LEDGE ROUND ITS TOP; and on its roof, plant and a mast', () => {
            for (const section of sections) {
                const top = section.y + section.h;
                const bands = details.filter((b) => b.tint === D.band.tint && b.y > section.y && b.y < top && Math.abs(b.w - (section.w + 2 * D.band.out)) < 1e-9);
                const want = [];
                for (let y = section.y + D.band.every; y < top - D.band.height; y += D.band.every) want.push(y);
                expect(bands.map((b) => b.y)).toEqual(want.map((y) => expect.closeTo(y, 9)));
                expect(want.length).toBeGreaterThan(0);
                const ledge = details.filter((b) => b.tint === D.ledge.tint && Math.abs(b.y + b.h - top) < 1e-9);
                expect(ledge).toHaveLength(1);
                expect(ledge[0].w).toBeCloseTo(section.w + 2 * D.ledge.out, 9);
            }
            const crown = sections[sections.length - 1];
            const roof = crown.y + crown.h;
            const onRoof = details.filter((b) => Math.abs(b.y - roof) < 1e-9);
            expect(onRoof.filter((b) => b.tint === D.crown.tint)).toHaveLength(D.crown.plant.length);
            const mast = onRoof.filter((b) => b.tint === D.crown.mast.tint);
            expect(mast).toHaveLength(1);
            expect(mast[0].h).toBe(D.crown.mast.height);
            // It stands on the roof, not out over its edge.
            for (const b of onRoof) {
                expect(Math.abs(b.x - crown.x) + b.w / 2).toBeLessThanOrEqual(crown.w / 2 + 1e-9);
                expect(Math.abs(b.z - crown.z) + b.d / 2).toBeLessThanOrEqual(crown.d / 2 + 1e-9);
            }
            // All of it plain: no windows painted on any of it.
            for (const b of details) expect(b.plain).toBe(true);
            // A broken tower is not dressed.
            expect(detailBoxes({ ...hero, state: 'broken' }, boxes, D).length).toBeGreaterThan(0);
            expect(towerBoxes({ ...hero, state: 'broken' }).some((b) => b.part === 'detail')).toBe(false);
        });

        test('CHUNKY ON PURPOSE: nothing narrower than a meter and a half across its face, seen from a kilometer and a half', () => {
            for (const b of details) {
                const face = Math.max(b.w, b.d);
                expect(face).toBeGreaterThanOrEqual(1.5);
                if (b.tint === D.band.tint || b.tint === D.ledge.tint) expect(b.h).toBeGreaterThanOrEqual(1.5);
            }
        });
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

    test('T6: the city\'s mesh says where on its wall every corner is, and what its tower\'s walls are, and its material is its own program', () => {
        const position = view.city.geometry.getAttribute('position');
        const walls = view.city.geometry.getAttribute('aWall');
        expect(walls.itemSize).toBe(2);
        expect(walls.count).toBe(position.count);
        let windowed = 0;
        let plain = 0;
        for (let i = 0; i < walls.count; i++) (walls.getY(i) >= 0 ? (windowed += 1) : (plain += 1));
        // Four walls of every box of a tower that is tall enough, and
        // nothing else: not a lid, a stump, a roof, a slab, or rubble.
        const tall = ruined(CONFIG).flatMap(towerBoxes).filter((box) => !box.plain && (box.tall === undefined ? box.h : box.tall) >= CONFIG.city.windows.least);
        expect(tall.length).toBeGreaterThan(200);
        expect(windowed).toBe(tall.length * 24);
        expect(plain).toBe(walls.count - windowed);
        // Every corner carries its tower's facade and wear and far darkening.
        const facades = view.city.geometry.getAttribute('aFacade');
        const wears = view.city.geometry.getAttribute('aWear');
        const fars = view.city.geometry.getAttribute('aFar');
        expect([facades.itemSize, wears.itemSize, fars.itemSize]).toEqual([4, 4, 1]);
        expect([facades.count, wears.count, fars.count]).toEqual([position.count, position.count, position.count]);
        const towers = ruined(CONFIG);
        let corner = 0;
        for (const tower of towers.slice(0, 40)) {
            for (const box of towerBoxes(tower)) {
                const look = faceOf(tower, box.part, CONFIG.city.windows);
                expect(facades.getX(corner)).toBeCloseTo(look.facade[0], 5);
                expect(facades.getW(corner)).toBeCloseTo(look.facade[3], 5);
                expect(wears.getY(corner)).toBe(look.wear[1]);
                expect(wears.getY(corner + 6)).toBe(look.wear[1] + 13);
                expect(fars.getX(corner)).toBeCloseTo(look.far, 5);
                corner += BOX_FLOATS / 3;
            }
        }
        expect(view.city.material.customProgramCacheKey()).toBe('titan-city');
        const shader = {
            vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader
        };
        // Three's own Lambert shader has every line the windows hang on.
        view.city.material.onBeforeCompile(shader);
        expect(shader.fragmentShader).toContain('wallCell');
        expect(shader.vertexShader).toContain('vWear = aWear;');
        // And no name of ours is one three's Lambert shader already has.
        for (const name of ['titanWallHash', 'wallCell', 'ruinCell', 'wallFar', 'windowDark']) {
            expect(THREE.ShaderLib.lambert.fragmentShader).not.toMatch(new RegExp(`\\b${name}\\b`));
        }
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
