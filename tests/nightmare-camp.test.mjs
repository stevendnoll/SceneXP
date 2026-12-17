// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The things in the camp (www/nightmare/js/camp.js and campview.js, TASKS
 * N8): that each is a solid thing seen from its outside, stands on the
 * ground, is where it can be seen and in nobody's way, and is LOWER THAN
 * THE FLASHLIGHT, which is what lets the rule of light leave it out.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const K = await import('../www/nightmare/js/camp.js');
const L = await import('../www/nightmare/js/light.js');
const W = await import('../www/nightmare/js/woods.js');
const { createCampView } = await import('../www/nightmare/js/campview.js');

const DEG = Math.PI / 180;
const woods = W.buildWoods(C.woods, C.camp);
const SOLIDS = {
    hearth: () => K.hearthShape(C.fire),
    coals: () => K.coalShape(C.fire),
    log: () => K.logShape(C.camp.woodpile),
    seat: () => K.seatShape(C.camp.seat),
    kettle: () => K.kettleShape(C.camp.kettle),
    mug: () => K.mugShape(C.camp.mug),
    pack: () => K.packShape(C.camp.pack),
    tent: () => K.tentShape(woods.tent, C.camp.tent)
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
const boxOf = (made) => {
    const box = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
    for (let i = 0; i < made.position.length; i++) {
        box.min[i % 3] = Math.min(box.min[i % 3], made.position[i]);
        box.max[i % 3] = Math.max(box.max[i % 3], made.position[i]);
    }
    return box;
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

    test('every one of them stands on the ground and not in it', () => {
        for (const name of ['hearth', 'seat', 'kettle', 'mug', 'pack', 'tent']) {
            const box = boxOf(SOLIDS[name]());
            // (The logs in the fire meet under its ash, as they always have.)
            const under = name === 'hearth' ? -0.07 : -0.02;
            expect(`${name} ${box.min[1] > under && box.min[1] < 0.03}`).toBe(`${name} true`);
        }
    });

    test('THE SOOT IS ON THE SIDE OF THE STONES THAT FACES THE FIRE', () => {
        const ring = C.fire.stones.ring;
        const light = ([r, g, b]) => r + g + b;
        const sides = { inner: [], outer: [] };
        for (const { corners, normals, colors } of facesOf(K.hearthShape(C.fire))) {
            const x = (corners[0][0] + corners[1][0] + corners[2][0]) / 3;
            const z = (corners[0][2] + corners[1][2] + corners[2][2]) / 3;
            const out = Math.hypot(x, z);
            if (Math.abs(out - ring) > C.fire.stones.size || Math.abs(normals[0][1]) > 0.5) continue;
            const facing = (normals[0][0] * x + normals[0][2] * z) / out;
            if (facing < -0.7) sides.inner.push(light(colors[0]));
            if (facing > 0.7) sides.outer.push(light(colors[0]));
        }
        const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
        expect(sides.inner.length).toBeGreaterThan(5);
        expect(sides.outer.length).toBeGreaterThan(5);
        expect(mean(sides.inner)).toBeLessThan(mean(sides.outer) * 0.6);
    });
});

describe('where they are', () => {
    test('NOTHING BUT THE TENT IS AS HIGH AS THE FLASHLIGHT IS HELD, so nothing in the camp can shelter one of them', () => {
        let lowest = Infinity;
        for (let yaw = 0; yaw < 360; yaw += 15) {
            for (const pitch of [-60, -30, 0, 30]) lowest = Math.min(lowest, L.torchPlace(yaw * DEG, pitch * DEG, C).y);
        }
        for (const name of ['hearth', 'seat', 'kettle', 'mug', 'pack']) {
            expect(`${name} ${boxOf(SOLIDS[name]()).max[1] < lowest}`).toBe(`${name} true`);
        }
        const pile = C.camp.woodpile;
        expect(pile.radius * 2 * Math.ceil(pile.logs / 4)).toBeLessThan(lowest);
    });

    test('the kettle, the mug, the pack, the woodpile and the fire are five things, and none is in another or under the visitor', () => {
        const at = K.placesOf(C.camp);
        const pile = W.pointAt(C.camp.woodpile.bearing, C.camp.woodpile.range);
        const things = [
            ['fire', C.fire.at.x, C.fire.at.z, C.fire.stones.ring],
            ['kettle', at.kettle.x, at.kettle.z, C.camp.kettle.hearth.width / 2],
            ['mug', at.mug.x, at.mug.z, C.camp.mug.width / 2],
            ['pack', at.pack.x, at.pack.z, Math.hypot(C.camp.pack.width, C.camp.pack.depth) / 2],
            ['woodpile', pile.x, pile.z, C.camp.woodpile.length / 2]
        ];
        const close = [];
        things.forEach(([name, x, z, r], i) => {
            if (Math.hypot(x, z) < r + 0.5) close.push(`${name} and the visitor`);
            for (const [other, ox, oz, or] of things.slice(i + 1)) if (Math.hypot(x - ox, z - oz) < r + or) close.push(`${name} and ${other}`);
        });
        expect(close).toEqual([]);
    });

    test('the mouth of the pack and its straps are turned to the seat', () => {
        const at = K.placesOf(C.camp).pack;
        const toward = [-at.x, -at.z].map((v) => v / Math.hypot(at.x, at.z));
        expect(Math.sin(at.turn) * toward[0] + Math.cos(at.turn) * toward[1]).toBeGreaterThan(0.8);
    });

    test('NOBODY STANDS IN THE WOODPILE OR THE PACK, and each is as much room as the thing takes', () => {
        expect(woods.props.map((prop) => prop.name)).toEqual(['woodpile', 'pack']);
        for (const prop of woods.props) {
            expect(W.standable(prop.x, prop.z, woods)).toBe(false);
            expect(W.standable(prop.x + prop.radius * 0.95, prop.z, woods)).toBe(false);
            expect(W.standable(prop.x + prop.radius * 1.02, prop.z, woods)).toBe(true);
        }
        const pack = boxOf(SOLIDS.pack());
        expect(woods.props[1].radius).toBeGreaterThan(pack.max[0]);
        // Woods made without a camp to speak of have none.
        expect(W.propsOf({})).toEqual([]);
    });

    test('AND THEY ARE NO SHELTER FOR THE VISITOR EITHER: from every side there is a way in to the seat', () => {
        // Over open ground, a figure comes straight in, or a step aside of
        // it. So somewhere within a step of every straight line, at every
        // distance from the fire's edge of the camp to the reach of a hand,
        // there is ground to stand on.
        const shut = [];
        for (let bearing = 0; bearing < 360; bearing += 5) {
            for (let range = 1.1; range < 4; range += 0.1) {
                let open = false;
                for (let off = -40; off <= 40 && !open; off += 5) {
                    const spot = W.pointAt((bearing + off) * DEG, range);
                    const pit = Math.hypot(spot.x - C.fire.at.x, spot.z - C.fire.at.z) < C.watch.firePit;
                    open = !pit && W.standable(spot.x, spot.z, woods);
                }
                if (!open) shut.push([bearing, Math.round(range * 10) / 10]);
            }
        }
        expect(shut).toEqual([]);
    });
});

describe('the leaves underfoot', () => {
    const count = C.camp.litter.count;
    const spots = K.litterSpots(C, woods, count);

    test('as many as were asked for, thickest by the seat, the same ones every night', () => {
        expect(spots).toHaveLength(count);
        expect(K.litterSpots(C, woods, count)).toEqual(spots);
        expect(K.litterSpots(C, woods, C.camp.litter.mobile)).toEqual(spots.slice(0, C.camp.litter.mobile));
        const within = (from, to) => spots.filter((spot) => Math.hypot(spot.x, spot.z) >= from && Math.hypot(spot.x, spot.z) < to).length / (to * to - from * from);
        expect(within(1, 3)).toBeGreaterThan(within(5, 8) * 2);
    });

    test('NONE IN THE FIRE, under the tent, or lying through anything', () => {
        const fire = spots.map((spot) => Math.hypot(spot.x - C.fire.at.x, spot.z - C.fire.at.z));
        expect(Math.min(...fire)).toBeGreaterThan(C.fire.stones.ring + C.fire.stones.size * 0.9);
        for (const prop of woods.props) for (const spot of spots) expect(Math.hypot(spot.x - prop.x, spot.z - prop.z)).toBeGreaterThanOrEqual(prop.radius);
        const inside = (x, z) => K.litterClear({ x, z }, C, woods);
        expect(inside(C.fire.at.x, C.fire.at.z)).toBe(false);
        expect(inside(woods.tent.x, woods.tent.z)).toBe(false);
        expect(inside(C.camp.kettle.at.x, C.camp.kettle.at.z)).toBe(false);
        expect(inside(0, C.camp.seat.back)).toBe(false);
        expect(inside(1.6, -0.2)).toBe(true);
        expect(spots.every((spot) => K.litterClear(spot, C, woods))).toBe(true);
    });

    test('a leaf takes the firelight whichever way it lies: its faces look nearly straight up', () => {
        const leaf = K.leafArrays();
        expect(leaf.triangles).toBe(4);
        for (let i = 0; i < leaf.normal.length; i += 3) {
            expect(Math.hypot(leaf.normal[i], leaf.normal[i + 1], leaf.normal[i + 2])).toBeCloseTo(1, 5);
            expect(leaf.normal[i + 1]).toBeGreaterThan(0.95);
        }
    });
});

describe('built on three.js', () => {
    test('ONE MESH FOR THE CAMP AND ONE FOR ITS LEAVES, colored by their corners, casting into the beam', async () => {
        const saved = globalThis.THREE;
        globalThis.THREE = await loadRealThree();
        try {
            const scene = new globalThis.THREE.Scene();
            const view = createCampView(scene, C, woods);
            expect(scene.children).toEqual([view.group]);
            expect(view.group.children).toEqual([view.camp, view.litter]);
            expect(view.camp.material.vertexColors).toBe(true);
            expect(view.camp.castShadow).toBe(true);
            expect(view.camp.receiveShadow).toBe(true);
            expect(view.camp.geometry.attributes.position.count).toBe(view.triangles * 3);
            // Cheap: the whole of it is about what two of them cost.
            expect(view.triangles).toBeLessThan(3500);
            expect(view.litter.count).toBe(C.camp.litter.count);
            expect(view.litter.castShadow).toBe(false);
            expect(view.litter.instanceColor.count).toBe(C.camp.litter.count);
            // It is all where the pure shapes put it: the kettle's lid is
            // over the kettle's place.
            const { position } = view.camp.geometry.attributes;
            const at = K.placesOf(C.camp).kettle;
            let top = 0;
            for (let i = 0; i < position.count; i++) {
                if (Math.hypot(position.getX(i) - at.x, position.getZ(i) - at.z) < 0.12) top = Math.max(top, position.getY(i));
            }
            expect(top).toBeGreaterThan(C.camp.kettle.height);
            expect(createCampView(scene, C, woods, { mobile: true }).litter.count).toBe(C.camp.litter.mobile);
        } finally {
            globalThis.THREE = saved;
        }
    });
});
