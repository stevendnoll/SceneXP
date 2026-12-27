// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The things that were carried into the cabin, and the coals in its hearth
 * (www/nightmare/js/camp.js): that each is a solid thing seen from its outside,
 * made of flat faces. Where they stand is cabinshape.js's (tests/nightmare-cabin).
 */
const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const K = await import('../www/nightmare/js/camp.js');

const CUP = { width: 0.085, height: 0.09, color: 0xcfc7b4, trim: 0x2d4560, inside: 0x1c120c };
const SOLIDS = {
    coals: () => K.coalShape(C.fire),
    log: () => K.logShape(C.camp.woodpile),
    mug: () => K.mugShape(CUP),
    pack: () => K.packShape(C.camp.pack)
};
/** A shape's triangles: `{ corners, normal, color }` each. */
const facesOf = (made) => {
    const three = (list, i) => [list[i], list[i + 1], list[i + 2]];
    return Array.from({ length: made.position.length / 9 }, (_, t) => ({
        corners: [0, 3, 6].map((k) => three(made.position, t * 9 + k)),
        normals: [0, 3, 6].map((k) => three(made.normal, t * 9 + k)),
        colors: [0, 3, 6].map((k) => three(made.color, t * 9 + k))
    }));
};

describe('the shapes', () => {
    test.each(Object.keys(SOLIDS))('%s: flat faces, each with its own normal and one color, wound the way it faces', (name) => {
        const made = SOLIDS[name]();
        const faces = facesOf(made);
        expect(faces.length).toBeGreaterThan(10);
        const bad = [];
        for (const { corners: [a, b, c], normals, colors } of faces) {
            const u = b.map((v, k) => v - a[k]);
            const v = c.map((w, k) => w - a[k]);
            const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
            const area = Math.hypot(...n);
            const along = n.reduce((sum, value, k) => sum + value * normals[0][k], 0) / area;
            if (!(along > 0.999)) bad.push({ along, area });
            if (normals.some((one) => one.some((value, k) => value !== normals[0][k]))) bad.push('normals');
            if (colors.some((one) => one.some((value, k) => value !== colors[0][k]))) bad.push('colors');
            // (A coal glows, so it may be brighter than a color can be.)
            if (colors[0].some((value) => !(value >= 0 && value <= (name === 'coals' ? 1.25 : 1)))) bad.push(colors[0]);
        }
        expect(bad).toEqual([]);
        // And the same thing every time it is made.
        expect(SOLIDS[name]().position).toEqual(made.position);
    });

    test('A CLOSED SOLID, SEEN FROM OUTSIDE: every edge of a log is shared by two of its faces, and it holds a log\'s worth of wood', () => {
        const made = K.logShape(C.camp.woodpile);
        const at = (p) => p.map((v) => v.toFixed(6)).join();
        const edges = new Map();
        let volume = 0;
        for (const { corners: [a, b, c] } of facesOf(made)) {
            for (const [from, to] of [[a, b], [b, c], [c, a]]) {
                const there = `${at(from)}|${at(to)}`;
                edges.set(there, (edges.get(there) || 0) + 1);
            }
            volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
        }
        // Each edge is walked once each way: no hole, and nothing inside out.
        const open = [...edges.keys()].filter((edge) => edges.get(edge) !== edges.get(edge.split('|').reverse().join('|')));
        expect(open).toEqual([]);
        const { radius, length } = C.camp.woodpile;
        expect(volume).toBeGreaterThan(Math.PI * radius ** 2 * length * 0.75);
        expect(volume).toBeLessThan(Math.PI * radius ** 2 * length);
    });
});

describe('a leaf', () => {
    test('takes the light whichever way it lies: its faces look nearly straight up', () => {
        const leaf = K.leafArrays();
        expect(leaf.triangles).toBe(4);
        for (let i = 0; i < leaf.normal.length; i += 3) {
            expect(Math.hypot(leaf.normal[i], leaf.normal[i + 1], leaf.normal[i + 2])).toBeCloseTo(1, 5);
            expect(leaf.normal[i + 1]).toBeGreaterThan(0.95);
        }
    });
});

