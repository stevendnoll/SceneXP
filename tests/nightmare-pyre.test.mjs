// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * What the sun does to them (www/nightmare/js/pyre.js, 2026-12-21).
 *
 * Steve, of a night that is won: "could we have a better closing
 * animation? Maybe the sun comes up and any visible figures burst into
 * flames and then evaporate?"
 *
 * What is held here: that every one of them burns, one after another from
 * the middle of the view outward. That each is alight, then black, then
 * thin, then gone, in that order and never back. That nothing of it is
 * over before it has been seen, and all of it is over before the card.
 * And that the fire on one stands on the figure, legs to head, and is as
 * big as the figure is.
 */
const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const P = await import('../www/nightmare/js/pyre.js');

const E = C.ending.won;
const B = E.burn;
const DEG = Math.PI / 180;
const MOST = Math.max(...Object.values(C.levels).map((level) => level.arrivals.length));
const at = (bearing, range) => ({ x: Math.sin(bearing * DEG) * range, z: -Math.cos(bearing * DEG) * range });

describe('WHO CATCHES FIRST (pyre.js burnOrder)', () => {
    test('the one nearest the middle of the view, then outward on both sides, and the one behind last', () => {
        const figures = [at(170, 6), at(-20, 7), at(5, 9), at(60, 5), at(-95, 6)];
        expect(P.burnOrder(figures, 0)).toEqual([4, 1, 0, 2, 3]);
        // Wherever the view points: the same camp, looked at the other way.
        expect(P.burnOrder(figures, 180 * DEG)).toEqual([0, 3, 4, 2, 1]);
        // Across the line behind, where bearings wrap.
        expect(P.burnOrder([at(175, 6), at(-178, 6), at(90, 6)], 180 * DEG)).toEqual([1, 0, 2]);
    });

    test('of two as far round as each other the nearer one, every one of them has a place, and nobody is nobody', () => {
        expect(P.burnOrder([at(30, 9), at(-30, 4)], 0)).toEqual([1, 0]);
        for (const count of [1, 4, MOST]) {
            const figures = Array.from({ length: count }, (_, i) => at(i * 47 - 100, 5 + i));
            const places = P.burnOrder(figures, 0.3);
            expect(places.slice().sort((a, b) => a - b)).toEqual(figures.map((_, i) => i));
        }
        expect(P.burnOrder([], 0)).toEqual([]);
    });
});

describe('ONE OF THEM BURNING (pyre.js burnAt)', () => {
    const times = (from, to, step = 0.02) => {
        const out = [];
        for (let t = from; t <= to + 1e-9; t += step) out.push(t);
        return out;
    };

    test('before it catches it is as it was, and it catches when its turn comes', () => {
        expect(P.burnAt(0, 0, B)).toMatchObject({ lit: false, flame: 0, char: 0, left: 1, over: false });
        expect(P.burnAt(B.from - 0.001, 0, B).lit).toBe(false);
        expect(P.burnAt(B.from, 0, B).lit).toBe(true);
        // Each one `gap` after the one before it, and the same fire.
        for (const place of [1, 3, MOST - 1]) {
            expect(P.burnAt(B.from + place * B.gap - 0.001, place, B).lit).toBe(false);
            const mine = P.burnAt(B.from + place * B.gap + 1.3, place, B);
            const first = P.burnAt(B.from + 1.3, 0, B);
            for (const key of ['flame', 'char', 'left']) expect(mine[key]).toBeCloseTo(first[key], 12);
        }
        // A moment that is no moment is before it.
        expect(P.burnAt(NaN, 0, B)).toMatchObject({ lit: false, flame: 0, left: 1 });
    });

    test('ALIGHT, THEN BLACK, THEN THIN, THEN GONE: in that order, and never back', () => {
        const end = B.flame + B.fade;
        const all = times(0, end + 1).map((since) => ({ since, ...P.burnAt(B.from + since, 0, B) }));
        // The fire comes up fast and is all there for most of it.
        const full = all.filter((one) => one.flame > 0.99);
        expect(full[0].since).toBeLessThanOrEqual(B.catch + 0.03);
        expect(full[full.length - 1].since - full[0].since).toBeGreaterThan(B.flame * 0.8);
        // It goes to black and it thins, each one way only.
        for (let i = 1; i < all.length; i++) {
            expect(all[i].char).toBeGreaterThanOrEqual(all[i - 1].char - 1e-12);
            expect(all[i].left).toBeLessThanOrEqual(all[i - 1].left + 1e-12);
        }
        // IT IS SEEN TO BURN BEFORE ANY OF IT GOES: whole while the fire
        // comes up, and still mostly there when it is black.
        const lit = all.find((one) => one.flame > 0.99);
        expect(lit.left).toBe(1);
        const black = all.find((one) => one.char > 0.99);
        expect(black.left).toBeGreaterThan(0.5);
        expect(black.flame).toBeGreaterThan(0.99);
        // THE FIRE AND WHAT IT STANDS ON GO TOGETHER: with half the fire
        // left a good part of the figure is, and when a tenth of the
        // figure is left there is little fire, and still some.
        const half = all.find((one) => one.since > B.flame && one.flame < 0.5);
        expect(half.left).toBeGreaterThan(0.25);
        const thin = all.find((one) => one.left < 0.1);
        expect(thin.flame).toBeLessThan(0.25);
        expect(thin.flame).toBeGreaterThan(0);
        const last = all[all.length - 1];
        expect(last).toMatchObject({ flame: 0, char: 1, left: 0, over: true });
        expect(P.burnAt(B.from + end - 0.01, 0, B).over).toBe(false);
        expect(P.burnAt(B.from + end, 0, B).over).toBe(true);
    });

    test('THE BIGGEST NIGHT IS ALL GONE BEFORE A PRESS IS HEARD, AND LONG BEFORE THE CARD, and more than one burns at a time', () => {
        expect(P.burnEnd(MOST, B)).toBeCloseTo(B.from + (MOST - 1) * B.gap + B.flame + B.fade, 12);
        expect(P.burnEnd(MOST, B)).toBeLessThanOrEqual(E.least);
        expect(E.least).toBeLessThan(E.card - 2);
        expect(P.burnEnd(0, B)).toBe(0);
        // A visitor looking round sees several alight together.
        expect(B.gap).toBeLessThan(B.flame / 3);
        // And the first of it is soon, and has not begun before a look.
        expect(B.from).toBeGreaterThan(0.5);
        expect(B.from).toBeLessThan(1.5);
        // The day is still coming up when the last one catches: it is the
        // sun that does it.
        expect(B.from + (MOST - 1) * B.gap).toBeLessThan(E.rise);
    });
});

describe('THE FIRE ON ONE (pyre.js tongueAt, sparksBy)', () => {
    const H = C.figure.height;
    const one = { x: 3, z: -5, size: 1, seed: 1009 };

    test('it stands on the figure, legs to head, close about its middle, and is as big as the figure is', () => {
        for (const size of [C.watch.kinds.small.size, 1, C.watch.kinds.giant.size]) {
            const figure = { ...one, size };
            const tongues = Array.from({ length: B.tongues }, (_, j) => P.tongueAt(figure, j, B.tongues, 1, 0.37, H, B));
            const heights = tongues.map((tongue) => tongue.y);
            // Up its whole length, each higher than the last.
            for (let j = 1; j < heights.length; j++) expect(heights[j]).toBeGreaterThan(heights[j - 1]);
            expect(heights[0]).toBeLessThan(H * size * 0.15);
            expect(heights[heights.length - 1]).toBeGreaterThan(H * size * 0.7);
            // None of it over its head by more than a flame, or off to one side.
            for (const tongue of tongues) {
                expect(tongue.y + tongue.tall).toBeLessThan(H * size + B.tall * size * 1.3);
                expect(Math.hypot(tongue.x - figure.x, tongue.z - figure.z)).toBeLessThan(0.16 * size);
                expect(tongue.tall).toBeGreaterThan(B.tall * size * 0.3);
                expect(tongue.wide).toBeCloseTo(B.wide * size, 9);
                expect(tongue.heat).toBeGreaterThan(0.5);
                expect(tongue.heat).toBeLessThanOrEqual(1);
            }
        }
        // One stood under the ground (the face) burns where it is.
        expect(P.tongueAt({ ...one, y: -2 }, 0, B.tongues, 1, 0, H, B).y).toBeCloseTo(P.tongueAt(one, 0, B.tongues, 1, 0, H, B).y - 2, 12);
        // A thing with no size is a tall one's.
        expect(P.tongueAt({ x: 3, z: -5, seed: 1009 }, 2, B.tongues, 1, 0.5, H, B)).toEqual(P.tongueAt(one, 2, B.tongues, 1, 0.5, H, B));
    });

    test('no fire is no flame, less fire is less of one, it gutters, and each tongue at its own pace', () => {
        expect(P.tongueAt(one, 3, B.tongues, 0, 0.4, H, B).tall).toBe(0);
        expect(P.tongueAt(one, 3, B.tongues, 0.4, 0.4, H, B).tall).toBeLessThan(P.tongueAt(one, 3, B.tongues, 1, 0.4, H, B).tall);
        const over = (j) => Array.from({ length: 60 }, (_, i) => P.tongueAt(one, j, B.tongues, 1, i / 30, H, B).tall);
        const a = over(1);
        const b = over(4);
        expect(Math.max(...a) - Math.min(...a)).toBeGreaterThan(B.tall * 0.2);
        // Never out while it burns.
        expect(Math.min(...a)).toBeGreaterThan(B.tall * 0.25);
        // Not all of them up and down together.
        const together = a.filter((tall, i) => i > 0 && (tall > a[i - 1]) === (b[i] > b[i - 1])).length;
        expect(together).toBeLessThan(50);
        // Two of them do not burn alike.
        expect(P.tongueAt({ ...one, seed: 1010 }, 1, B.tongues, 1, 0.4, H, B).x - 3).not.toBeCloseTo(P.tongueAt(one, 1, B.tongues, 1, 0.4, H, B).x - 3, 6);
    });

    test('FOR A VISITOR WHO ASKS FOR LESS MOTION IT STANDS AND DOES NOT GUTTER', () => {
        const stills = Array.from({ length: 30 }, (_, i) => P.tongueAt(one, 2, B.tongues, 1, i / 15, H, B, true));
        for (const tongue of stills) expect(tongue).toEqual(stills[0]);
        expect(stills[0].tall).toBeGreaterThan(B.tall * 0.5);
    });

    test('sparks as it catches, more while it burns, and none once it is out', () => {
        expect(P.sparksBy(-0.01, B)).toBe(0);
        expect(P.sparksBy(NaN, B)).toBe(0);
        expect(P.sparksBy(0, B)).toBe(B.sparks);
        expect(P.sparksBy(B.every * 3 + 0.001, B)).toBe(B.sparks + 3 * B.more);
        const most = P.sparksBy(B.flame, B);
        expect(most).toBeGreaterThan(B.sparks + B.more * 5);
        expect(P.sparksBy(B.flame + B.fade + 5, B)).toBe(most);
    });
});
