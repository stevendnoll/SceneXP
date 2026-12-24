// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * What a trunk is covered in (www/nightmare/js/bark.js; Steve, 2026-12-24:
 * "could we add some bark to the trees so they look a little more
 * realistic?").
 */
const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const B = await import('../www/nightmare/js/bark.js');
const W = await import('../www/nightmare/js/woods.js');
const WV = await import('../www/nightmare/js/woodsview.js');

const G = C.woods.grain;
const T = C.woods.tree;

describe('the picture', () => {
    const [wide, tall] = G.mobile;
    const pixels = B.barkPixels(G, G.mobile);
    const bright = (x, y) => pixels[(((y + tall) % tall) * wide + ((x + wide) % wide)) * 4];
    /** The mean step in brightness between neighbors, along or up. */
    const step = (dx, dy, from = null) => {
        let [sum, count] = [0, 0];
        for (let y = 0; y < tall; y++) for (let x = 0; x < wide; x++) {
            if (from && !from(x, y)) continue;
            sum += Math.abs(bright(x + dx, y + dy) - bright(x, y));
            count += 1;
        }
        return sum / count;
    };

    test('IT MEETS ITSELF on every side: no line where one picture of it ends and the next begins', () => {
        expect(pixels).toHaveLength(wide * tall * 4);
        expect(step(1, 0, (x) => x === wide - 1)).toBeLessThan(step(1, 0) * 1.6);
        expect(step(0, 1, (x, y) => y === tall - 1)).toBeLessThan(step(0, 1) * 1.6);
    });

    test('IT RUNS UP AND DOWN, as ridges do, and is dark in the furrows and pale on their backs', () => {
        expect(step(1, 0)).toBeGreaterThan(step(0, 1) * 1.5);
        const all = Array.from({ length: wide * tall }, (_, i) => pixels[i * 4]).sort((a, b) => a - b);
        expect(all[Math.floor(all.length * 0.05)]).toBeLessThan(130);
        expect(all[Math.floor(all.length * 0.95)]).toBeGreaterThan(200);
    });

    test('IT IS SHARP AND IT IS DEEP (Steve, 2026-12-24: "don\'t look quite right"): a furrow is a few dots across, and nearly black', () => {
        let [edges, deep, most] = [0, 0, 0];
        for (let y = 0; y < tall; y++) for (let x = 0; x < wide; x++) {
            if (Math.abs(bright(x + 2, y) - bright(x, y)) > 70) edges += 1;
            if (bright(x, y) < 90) deep += 1;
            most = Math.max(most, bright(x, y));
        }
        // (The one before it, soft lines that wandered, had next to none.)
        expect(edges / (wide * tall)).toBeGreaterThan(0.05);
        expect(deep / (wide * tall)).toBeGreaterThan(0.03);
        expect(deep / (wide * tall)).toBeLessThan(0.3);
        expect(most).toBeGreaterThan(230);
        // NO PIECE OF IT IS BARE, or it would be seen again every time the
        // picture comes round: every hand's breadth has a furrow in it.
        for (let y = 0; y < tall; y += tall / 8) {
            let dark = 0;
            for (let j = 0; j < tall / 8; j++) for (let x = 0; x < wide; x++) if (bright(x, y + j) < 110) dark += 1;
            expect(dark / (wide * tall / 8)).toBeGreaterThan(0.02);
        }
    });

    test('the same every time, a phone\'s a quarter of the size, and both a power of two for their mipmaps', () => {
        expect(Buffer.from(B.barkPixels(G, G.mobile)).equals(Buffer.from(pixels))).toBe(true);
        expect(G.mobile[0] * G.mobile[1] * 4).toBe(G.texels[0] * G.texels[1]);
        for (const side of [...G.mobile, ...G.texels]) expect(Math.log2(side) % 1).toBe(0);
    });

    test('and its mean is measured as light adds up, not as bytes do', () => {
        expect(B.meanOf(Uint8Array.from([255, 255, 255, 255]))).toBeCloseTo(1, 6);
        expect(B.meanOf(Uint8Array.from([188, 188, 188, 255, 0, 0, 0, 255]))).toBeCloseTo(0.25, 1);
        expect(B.meanOf(pixels)).toBeGreaterThan(0.2);
        expect(B.meanOf(pixels)).toBeLessThan(0.7);
    });
});

describe('how it lies on a tree', () => {
    const tree = W.treeOf(C.woods.seed + 101, T);
    const arrays = WV.treeArrays(tree, T, C.woods.sides, Infinity, 1, G.tile);

    test('every corner has a place in it, and it goes round a trunk a whole number of times', () => {
        expect(arrays.uv).toHaveLength(arrays.position.length / 3 * 2);
        expect(arrays.uv.every(Number.isFinite)).toBe(true);
        const n = C.woods.sides[0];
        const [first, last] = [0, n].map((j) => [arrays.uv[j * 4], ...arrays.position.slice(j * 6, j * 6 + 3)]);
        expect(first.slice(1)).toEqual(last.slice(1));
        expect((last[0] - first[0]) % 1).toBe(0);
        expect(last[0]).toBeGreaterThan(first[0]);
    });

    test('IT GOES ON UP THE TRUNK through the joints, at its own size', () => {
        const pieces = tree.segments.filter((s) => s.depth === 0 && !s.stub);
        const lays = pieces.map((s, i) => B.layOf(s, i, T.reference, G.tile));
        lays.slice(1).forEach((lay, i) => {
            expect(lay.foot).toBeCloseTo(lays[i].head, 9);
            expect(lay.round).toBe(lays[i].round);
        });
        const up = (pieces[pieces.length - 1].to[1] - pieces[0].from[1]) * T.reference.height;
        expect((lays[lays.length - 1].head - lays[0].foot) * G.tile[1]).toBeCloseTo(up, 6);
        // About as wide as it was painted: not stretched by half again.
        const round = 2 * Math.PI * T.reference.radius / lays[0].round;
        expect(round / G.tile[0]).toBeGreaterThan(0.67);
        expect(round / G.tile[0]).toBeLessThan(1.5);
    });

    test('a twig\'s is folded, there and back, so it needs no corner more', () => {
        for (const n of [3, 4]) {
            const lay = B.layOf(tree.segments.find((s) => s.depth === 3), 9, T.reference, G.tile);
            expect(lay.open).toBe(true);
            const round = Array.from({ length: n + 1 }, (_, j) => B.acrossOf(j, n, lay));
            expect(round[n]).toBe(round[0]);
            expect(Math.max(...round)).toBeLessThanOrEqual(0.5);
        }
    });

    test('A DEAD STUB ENDS IN A POINT, and nobody sees down it', () => {
        const stubs = tree.segments.filter((s) => s.stub);
        expect(stubs.length).toBeGreaterThan(0);
        for (const s of stubs) expect(s.r1 * T.reference.radius).toBeLessThan(0.012);
    });
});
