// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The place, as records (www/nightmare/js/woods.js).
 *
 * The views draw these records, the rule of light tests its sightlines
 * against them, and the preview renders them, so what is held here is held
 * for all three: where the trunks stand, that the clearing is clear, what
 * stands between two points, and what a bare tree is.
 */
const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const W = await import('../www/nightmare/js/woods.js');

const DEG = Math.PI / 180;
const woods = W.buildWoods(C.woods, C.camp);
const rangeOf = (t) => Math.hypot(t.x, t.z);

describe('a repeatable source', () => {
    test('the same seed gives the same numbers, between 0 and 1', () => {
        const a = W.seeded(42);
        const b = W.seeded(42);
        const c = W.seeded(43);
        const first = Array.from({ length: 200 }, () => a());
        expect(Array.from({ length: 200 }, () => b())).toEqual(first);
        expect(Array.from({ length: 200 }, () => c())).not.toEqual(first);
        for (const v of first) {
            expect(v).toBeGreaterThanOrEqual(0);
            expect(v).toBeLessThan(1);
        }
        // Spread about, not bunched.
        expect(first.reduce((sum, v) => sum + v, 0) / first.length).toBeCloseTo(0.5, 1);
    });
});

describe('bearings', () => {
    test('ahead is the fire\'s side, and a bearing grows to the right', () => {
        expect(W.pointAt(0, 5)).toEqual({ x: 0, z: -5 });
        expect(W.pointAt(90 * DEG, 5).x).toBeCloseTo(5, 12);
        expect(W.pointAt(180 * DEG, 5).z).toBeCloseTo(5, 12);
        for (const bearing of [-170, -90, -20, 0, 35, 120, 179]) {
            const p = W.pointAt(bearing * DEG, 7);
            expect(W.bearingOf(p.x, p.z) / DEG).toBeCloseTo(bearing, 9);
        }
    });
});

describe('the woods', () => {
    test('the same seed is the same woods, trunk for trunk', () => {
        expect(W.buildWoods(C.woods, C.camp)).toEqual(woods);
        const other = W.buildWoods(C.woods, C.camp, C.woods.seed + 1);
        expect(other.trunks).not.toEqual(woods.trunks);
    });

    test('every trunk the config asks for found a place', () => {
        const near = woods.trunks.filter((t) => t.near);
        const far = woods.trunks.filter((t) => !t.near);
        expect(near).toHaveLength(C.woods.near.count);
        expect(far).toHaveLength(C.woods.far.count);
    });

    test('no trunk stands in the clearing', () => {
        for (const t of woods.trunks) expect(rangeOf(t)).toBeGreaterThanOrEqual(C.woods.clearing);
        expect(woods.clearing).toBe(C.woods.clearing);
    });

    test('near trunks are near and far trunks are far', () => {
        for (const t of woods.trunks) {
            if (t.near) expect(rangeOf(t)).toBeLessThanOrEqual(C.woods.near.to);
            else {
                expect(rangeOf(t)).toBeGreaterThanOrEqual(C.woods.near.to);
                expect(rangeOf(t)).toBeLessThanOrEqual(C.woods.far.to);
            }
        }
    });

    test('the near ring gathers toward the clearing, so there is a tree line', () => {
        // Trunks to the square meter, in the inner half of the ring and in
        // the outer: the inner half is the smaller ground and the thicker.
        const near = woods.trunks.filter((t) => t.near);
        const middle = (C.woods.clearing + C.woods.near.to) / 2;
        const inner = near.filter((t) => rangeOf(t) < middle).length;
        const innerGround = middle ** 2 - C.woods.clearing ** 2;
        const outerGround = C.woods.near.to ** 2 - middle ** 2;
        expect(inner / innerGround).toBeGreaterThan((near.length - inner) / outerGround * 1.3);
    });

    test('no two trunks crowd each other', () => {
        let nearest = Infinity;
        for (let i = 0; i < woods.trunks.length; i++) {
            for (let j = i + 1; j < woods.trunks.length; j++) {
                const a = woods.trunks[i];
                const b = woods.trunks[j];
                const least = a.near && b.near ? C.woods.near.spacing : (!a.near && !b.near ? C.woods.far.spacing : C.woods.near.spacing);
                const apart = Math.hypot(a.x - b.x, a.z - b.z);
                expect(apart).toBeGreaterThanOrEqual(least);
                nearest = Math.min(nearest, apart);
            }
        }
        expect(nearest).toBeLessThan(C.woods.near.spacing * 1.5);
    });

    test('every trunk is one of the config\'s sizes and one of its trees', () => {
        const [rMin, rMax] = C.woods.trunk.radius;
        const [hMin, hMax] = C.woods.trunk.height;
        const seen = new Set();
        for (const t of woods.trunks) {
            expect(t.radius).toBeGreaterThanOrEqual(rMin);
            expect(t.radius).toBeLessThanOrEqual(rMax);
            expect(t.height).toBeGreaterThanOrEqual(hMin);
            expect(t.height).toBeLessThanOrEqual(hMax);
            expect(Number.isInteger(t.variant)).toBe(true);
            expect(t.variant).toBeGreaterThanOrEqual(0);
            expect(t.variant).toBeLessThan(C.woods.variants);
            seen.add(t.variant);
        }
        expect(seen.size).toBe(C.woods.variants);
    });

    test('they stand all the way round, and the seat can see into them on every side', () => {
        // Each tenth of the circle has trunks in its tree line, and a line
        // of sight past them, so a figure can be found there and can hide.
        for (let sector = 0; sector < 36; sector++) {
            const from = (sector * 10 - 180) * DEG;
            let longest = 0;
            for (let i = 0; i < 40; i++) longest = Math.max(longest, W.sightAt(from + (i / 40) * 10 * DEG, woods, 60));
            expect(longest).toBeGreaterThan(C.woods.clearing + 5);
        }
        for (let quarter = 0; quarter < 8; quarter++) {
            const from = (quarter * 45 - 180) * DEG;
            const inIt = woods.trunks.filter((t) => t.near && W.bearingOf(t.x, t.z) >= from && W.bearingOf(t.x, t.z) < from + 45 * DEG);
            expect(inIt.length).toBeGreaterThan(1);
        }
    });
});

describe('the tent', () => {
    const tent = woods.tent;

    test('it stands behind the seat, its ridge running away from the fire', () => {
        expect(tent.x).toBeCloseTo(0, 9);
        expect(tent.z).toBeCloseTo(C.camp.tent.front + C.camp.tent.length / 2, 9);
        expect(tent.along.z).toBeCloseTo(1, 9);
        expect(tent.along.x * tent.across.x + tent.along.z * tent.across.z).toBeCloseTo(0, 12);
        // Its near end is where the config says, well inside the clearing.
        expect(tent.z - tent.halfLength).toBeCloseTo(C.camp.tent.front, 9);
        expect(tent.z + tent.halfLength).toBeLessThan(C.woods.clearing);
    });

    test('its cloth is highest along the ridge and comes down to the ground at each side', () => {
        expect(W.tentHeightAt(tent.x, tent.z, tent)).toBeCloseTo(tent.ridge, 12);
        expect(W.tentHeightAt(tent.x + tent.halfWidth / 2, tent.z, tent)).toBeCloseTo(tent.ridge / 2, 12);
        expect(W.tentHeightAt(tent.x + tent.halfWidth, tent.z, tent)).toBeCloseTo(0, 12);
        expect(W.tentHeightAt(tent.x + tent.halfWidth + 0.01, tent.z, tent)).toBe(0);
        expect(W.tentHeightAt(tent.x, tent.z + tent.halfLength + 0.01, tent)).toBe(0);
        expect(W.tentHeightAt(0, 0, tent)).toBe(0);
        // Woods with no tent have no cloth anywhere, and anybody may stand
        // where it would have been.
        expect(W.tentHeightAt(tent.x, tent.z, null)).toBe(0);
        expect(W.standable(tent.x, tent.z, { trunks: [], tent: null })).toBe(true);
    });

    test('a line through it is blocked, and a line over it or beside it is not', () => {
        const eye = { x: 0, y: 1.15, z: 0 };
        const far = tent.z + tent.halfLength + 1;
        expect(W.tentBlocks(eye, { x: 0, y: 0.6, z: far }, tent)).toBe(true);
        expect(W.tentBlocks(eye, { x: 0, y: 4, z: far }, tent)).toBe(false);
        expect(W.tentBlocks(eye, { x: tent.halfWidth + 1.5, y: 0.6, z: far }, tent)).toBe(false);
        expect(W.tentBlocks(eye, { x: 0, y: 0.6, z: -8 }, tent)).toBe(false);
        expect(W.tentBlocks(eye, { x: 0, y: 0.6, z: far }, null)).toBe(false);
    });
});

describe('THE PART OF THE CIRCLE THE TENT STANDS IN (2026-12-19)', () => {
    const tent = W.tentOf(C.camp.tent);
    const T = C.camp.tent;

    test('it is where the tent is, and as wide as its nearer end looks from the seat', () => {
        const span = W.tentSpan(tent);
        expect(W.turnBetween(span.bearing, T.bearing)).toBeCloseTo(0, 9);
        // The corners nearest the seat are the ones farthest round.
        expect(span.half).toBeCloseTo(Math.atan2(T.width / 2, T.front), 9);
        expect(span.half).toBeGreaterThan(Math.atan2(T.width / 2, T.front + T.length));
        expect(W.tentSpan(null)).toBe(null);
        // A tent pitched somewhere else has its span there.
        const moved = W.tentSpan(W.tentOf({ ...T, bearing: 90 * DEG, front: 7 }));
        expect(W.turnBetween(moved.bearing, 90 * DEG)).toBeCloseTo(0, 9);
        expect(moved.half).toBeCloseTo(Math.atan2(T.width / 2, 7), 9);
    });

    test('a bearing is behind it exactly when the line from the seat crosses its floor, and `clear` widens that', () => {
        const span = W.tentSpan(tent);
        const crosses = (bearing) => {
            for (let range = 0.1; range < 12; range += 0.02) {
                const at = W.pointAt(bearing, range);
                if (W.tentHeightAt(at.x, at.z, tent) > 0) return true;
            }
            return false;
        };
        for (let degrees = -180; degrees < 180; degrees += 0.5) {
            const bearing = degrees * DEG;
            // (Not within a hair of its edge, where a walked line may miss.)
            if (Math.abs(W.turnBetween(bearing, span.bearing) - span.half) < 0.5 * DEG) continue;
            expect(`${degrees}: ${W.behindTent(bearing, tent)}`).toBe(`${degrees}: ${crosses(bearing)}`);
        }
        const edge = span.bearing + span.half;
        expect(W.behindTent(edge + 3 * DEG, tent)).toBe(false);
        expect(W.behindTent(edge + 3 * DEG, tent, 5 * DEG)).toBe(true);
        expect(W.behindTent(edge + 6 * DEG, tent, 5 * DEG)).toBe(false);
        expect(W.behindTent(span.bearing - span.half - 3 * DEG, tent, 5 * DEG)).toBe(true);
        // Nothing is behind a tent that is not there.
        expect(W.behindTent(span.bearing, null, 1)).toBe(false);
    });

    test('the least turn between two bearings, the short way round', () => {
        expect(W.turnBetween(0, 0)).toBe(0);
        expect(W.turnBetween(170 * DEG, -170 * DEG)).toBeCloseTo(20 * DEG, 9);
        expect(W.turnBetween(-170 * DEG, 170 * DEG)).toBeCloseTo(20 * DEG, 9);
        expect(W.turnBetween(0, Math.PI)).toBeCloseTo(Math.PI, 9);
        expect(W.turnBetween(7 * Math.PI, 0)).toBeCloseTo(Math.PI, 9);
    });
});

describe('what stands between two points', () => {
    const trunk = { x: 0, z: -10, radius: 0.3 };
    const at = (x, z, y = 1.2) => ({ x, y, z });

    test('a trunk on the line blocks it, and one beside the line does not', () => {
        expect(W.trunkBlocks(at(0, 0), at(0, -20), trunk)).toBe(true);
        expect(W.trunkBlocks(at(0.29, 0), at(0.29, -20), trunk)).toBe(true);
        expect(W.trunkBlocks(at(0.31, 0), at(0.31, -20), trunk)).toBe(false);
        expect(W.trunkBlocks(at(-3, 0), at(4, -20), trunk)).toBe(false);
    });

    test('a trunk beyond the far end, or behind the near one, does not', () => {
        expect(W.trunkBlocks(at(0, 0), at(0, -9.5), trunk)).toBe(false);
        expect(W.trunkBlocks(at(0, -11), at(0, -20), trunk)).toBe(false);
        // But a point inside the trunk is hidden by it.
        expect(W.trunkBlocks(at(0, 0), at(0.1, -10.1), trunk)).toBe(true);
    });

    test('blocked asks every trunk and the tent, and nothing blocks with no woods', () => {
        const some = { trunks: [{ x: 5, z: 5, radius: 0.2 }, trunk], tent: woods.tent };
        expect(W.blocked(at(0, 0), at(0, -20), some)).toBe(true);
        expect(W.blocked(at(0, 0), at(6, -20), some)).toBe(false);
        expect(W.blocked(at(0, 0, 1.15), at(0, woods.tent.z + 3, 0.5), some)).toBe(true);
        expect(W.blocked(at(0, 0), at(0, -20), null)).toBe(false);
    });

    test('the seat sees as far as the first trunk on a bearing, and to its reach past none', () => {
        const one = { trunks: [trunk, { x: 0, z: -30, radius: 0.5 }], tent: null };
        expect(W.sightAt(0, one, 60)).toBeCloseTo(9.7, 9);
        expect(W.sightAt(90 * DEG, one, 60)).toBe(60);
        expect(W.sightAt(180 * DEG, one, 60)).toBe(60);
        // Grazing the trunk's edge is still a hit, and just past it is not.
        expect(W.sightAt(Math.asin(0.29 / 10), one, 60)).toBeLessThan(11);
        expect(W.sightAt(Math.asin(0.31 / 10), one, 60)).toBeGreaterThan(11);
    });

    test('nobody can stand in a trunk or under the tent', () => {
        const t = woods.trunks[0];
        expect(W.standable(t.x, t.z, woods)).toBe(false);
        expect(W.standable(t.x + t.radius + 0.2, t.z, woods)).toBe(false);
        expect(W.standable(woods.tent.x, woods.tent.z, woods)).toBe(false);
        expect(W.standable(0, -6, woods)).toBe(true);
        expect(W.standable(4, 0, woods)).toBe(true);
    });
});

describe('a bare tree', () => {
    const T = C.woods.tree;
    const trees = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => W.treeOf(seed * 101, T));

    test('the same seed is the same tree', () => {
        expect(W.treeOf(303, T)).toEqual(trees[2]);
        expect(W.treeOf(404, T)).not.toEqual(trees[2]);
    });

    test('it stands on the origin and is one unit tall', () => {
        for (const tree of trees) {
            let top = 0;
            let low = Infinity;
            for (const s of tree.segments) {
                top = Math.max(top, s.to[1], s.from[1]);
                low = Math.min(low, s.to[1], s.from[1]);
            }
            expect(top).toBeCloseTo(1, 12);
            expect(low).toBe(0);
            expect(tree.segments[0].from).toEqual([0, 0, 0]);
        }
    });

    test('its trunk is one unit of radius at the ground and dead straight through its first piece', () => {
        // The rule tests a trunk as an upright post where it is planted,
        // so the trunk that is drawn must be one at a figure's height.
        for (const tree of trees) {
            const first = tree.segments[0];
            expect(first.r0).toBe(1);
            expect(first.to[0]).toBe(0);
            expect(first.to[2]).toBe(0);
            // At the reference height that first piece is most of a
            // figure. IT CLEARED ONE until the figures grew to 2.7 m
            // (2026-12-13). The trees are an approved look and were not
            // re-cut for it, so above that piece the promise is the next
            // test's: a trunk strays so little that the post is still it.
            expect(first.to[1] * T.reference.height).toBeGreaterThan(C.figure.height * 0.7);
        }
    });

    test('and from there to the top of a figure it strays less than a third of its own radius', () => {
        const top = C.figure.height / T.reference.height;
        for (const tree of trees) {
            // The trunk's pieces come first, foot to fork. Where it is at
            // `top`, in its first piece or its second.
            const trunk = tree.segments.slice(0, T.trunk.pieces);
            expect(trunk[0].from).toEqual([0, 0, 0]);
            const piece = trunk.find((s) => s.from[1] <= top && s.to[1] > top);
            expect(Boolean(piece)).toBe(true);
            const t = (top - piece.from[1]) / (piece.to[1] - piece.from[1]);
            const x = piece.from[0] + (piece.to[0] - piece.from[0]) * t;
            const z = piece.from[2] + (piece.to[2] - piece.from[2]) * t;
            const off = Math.hypot(x, z) * T.reference.height;
            expect(off).toBeLessThan(T.reference.radius / 3);
        }
    });

    test('its first fork is well over a figure\'s head', () => {
        for (const tree of trees) {
            expect(tree.fork * C.woods.trunk.height[0]).toBeGreaterThan(C.figure.height * 1.5);
            expect(tree.fork).toBeLessThan(0.6);
        }
    });

    test('every limb is thinner than what it grows from, and tapers', () => {
        for (const tree of trees) {
            const limbs = tree.segments.filter((s) => s.depth > 0);
            expect(limbs.length).toBeGreaterThan(10);
            for (const s of tree.segments) {
                expect(s.r0).toBeGreaterThan(0);
                expect(s.r1).toBeGreaterThan(0);
                expect(s.r1).toBeLessThanOrEqual(s.r0);
                if (s.depth > 0) expect(s.r0).toBeLessThan(1);
            }
            const deepest = Math.max(...limbs.map((s) => s.depth));
            expect(deepest).toBe(T.depth);
            const thinnest = Math.min(...limbs.filter((s) => s.depth === deepest).map((s) => s.r0));
            const thickest = Math.max(...limbs.filter((s) => s.depth === 1).map((s) => s.r0));
            expect(thinnest).toBeLessThan(thickest / 3);
        }
    });

    test('its dead stubs are short, low on the bare trunk, and reach outward', () => {
        for (const tree of trees) {
            const stubs = tree.segments.filter((s) => s.stub);
            expect(stubs.length).toBeGreaterThanOrEqual(T.stubs.count[0]);
            expect(stubs.length).toBeLessThanOrEqual(T.stubs.count[1]);
            for (const s of stubs) {
                expect(s.from[1]).toBeLessThan(tree.fork);
                // Out of the middle of the trunk, which is not quite over its
                // own foot (tests/nightmare-stage has how near the middle).
                expect(Math.hypot(s.from[0], s.from[2])).toBeLessThan(0.02);
                expect(Math.hypot(s.to[0] - s.from[0], s.to[2] - s.from[2])).toBeGreaterThan(0.02);
                expect(Math.hypot(s.to[0] - s.from[0], s.to[1] - s.from[1], s.to[2] - s.from[2])).toBeLessThan(0.12);
            }
        }
    });

    test('its limbs spread, and bend back toward the sky', () => {
        for (const tree of trees) {
            let widest = 0;
            for (const s of tree.segments) widest = Math.max(widest, Math.hypot(s.to[0], s.to[2]));
            expect(widest).toBeGreaterThan(0.12);
            expect(widest).toBeLessThan(0.75);
            const up = tree.segments.filter((s) => s.depth > 0 && s.to[1] > s.from[1]).length;
            expect(up).toBeGreaterThan(tree.segments.filter((s) => s.depth > 0).length * 0.75);
        }
    });
});
