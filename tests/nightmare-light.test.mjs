// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The rule of light (www/nightmare/js/light.js, specs/nightmare PLANNING 4).
 *
 * A figure cannot move while there is light on it, and a visitor has to be
 * able to see which figures those are. So the rule is only right if it is
 * the picture: the light at a point worked out here must be the light
 * three.js shades that point with. This suite holds the rule's two formulas
 * to three.js's own shader text, and then holds what follows from them:
 * where the fire's circle is, where the beam reaches and from where, what
 * gives cover, and what a number draws on the screen.
 *
 * Whether the real lights in the scene agree with this rule is
 * tests/nightmare-stage, which builds them and reads them back.
 */
import { readFile } from 'node:fs/promises';

const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const L = await import('../www/nightmare/js/light.js');
const { buildWoods, tentOf, pointAt } = await import('../www/nightmare/js/woods.js');
const K = await import('../www/nightmare/js/carving.js');

const DEG = Math.PI / 180;
const THREE_SOURCE = new URL('../www/lib/three/r186/three.module.js', import.meta.url);

/** No trees, no tent: nothing in the way. */
const OPEN = { trunks: [], tent: null };
const view = (yaw = 0, pitch = 0) => ({ yaw: yaw * DEG, pitch: pitch * DEG });
/** A point `d` meters from the fire, in a direction given as [x, y, z]. */
const fromFire = (d, dir) => {
    const n = Math.hypot(...dir);
    return { x: C.fire.at.x + dir[0] / n * d, y: C.fire.at.y + dir[1] / n * d, z: C.fire.at.z + dir[2] / n * d };
};
/** A point `d` meters down the beam's axis, and `off` degrees to its side. */
const downBeam = (d, v, off = 0) => {
    const from = L.torchPlace(v.yaw, v.pitch, C);
    const axis = L.aimDirection(v.yaw + off * DEG, v.pitch);
    return { x: from.x + axis.x * d, y: from.y + axis.y * d, z: from.z + axis.z * d };
};

describe('the two formulas are three.js\'s own', () => {
    let source;
    beforeAll(async () => {
        source = await readFile(THREE_SOURCE, 'utf8');
    });

    test('three.js still falls off with distance the way the rule does', () => {
        // If an upgrade rewords either line, the rule and the picture may
        // have parted, and this is where to find out.
        expect(source).toContain('float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );');
        expect(source).toContain('distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );');
    });

    test('three.js still shapes a cone the way the rule does', () => {
        expect(source).toContain('return smoothstep( coneCosine, penumbraCosine, angleCosine );');
    });

    test('distance: one over the distance to the decay, windowed to nothing at the cutoff', () => {
        // Written out from the shader text above, not from light.js.
        const glsl = (d, cutoff, decay) => {
            let f = 1.0 / Math.max(Math.pow(d, decay), 0.01);
            if (cutoff > 0.0) {
                const s = Math.min(1, Math.max(0, 1.0 - Math.pow(d / cutoff, 4)));
                f *= s * s;
            }
            return f;
        };
        for (const decay of [1, 2, 1.6]) {
            for (const cutoff of [0, 14, 60]) {
                for (const d of [0.05, 0.5, 1.8, 7, 13.9, 30, 59, 80]) {
                    expect(L.distanceAttenuation(d, cutoff, decay)).toBeCloseTo(glsl(d, cutoff, decay), 12);
                }
            }
        }
        expect(L.distanceAttenuation(14, 14, 2)).toBe(0);
        expect(L.distanceAttenuation(20, 14, 2)).toBe(0);
        // Very near, the floor under the distance stops it running away.
        expect(L.distanceAttenuation(0.001, 0, 2)).toBe(100);
    });

    test('cone: full inside the soft edge, nothing outside, a smoothstep between', () => {
        const cone = Math.cos(13 * DEG);
        const soft = Math.cos(13 * 0.65 * DEG);
        expect(L.spotAttenuation(cone, soft, 1)).toBe(1);
        expect(L.spotAttenuation(cone, soft, soft)).toBe(1);
        expect(L.spotAttenuation(cone, soft, cone)).toBe(0);
        expect(L.spotAttenuation(cone, soft, Math.cos(20 * DEG))).toBe(0);
        const half = (cone + soft) / 2;
        expect(L.spotAttenuation(cone, soft, half)).toBeCloseTo(0.5, 12);
    });
});

describe('the fire', () => {
    test('the light at the edge of the circle is exactly the holding level, whatever the fuel', () => {
        for (const fuel of [1, 0.7, 0.4, 0.15, 0.03]) {
            const radius = L.circleOf(fuel, C);
            for (const dir of [[1, 0, 0], [0, 0, 1], [-1, 0, -1], [0.3, 0.6, -0.4]]) {
                expect(L.fireAt(fromFire(radius, dir), fuel, C)).toBeCloseTo(C.light.hold, 9);
                expect(L.held(L.fireAt(fromFire(radius * 0.97, dir), fuel, C), C)).toBe(true);
                expect(L.held(L.fireAt(fromFire(radius * 1.03, dir), fuel, C), C)).toBe(false);
            }
        }
    });

    test('a full fire holds the config\'s circle, and a dead one holds nothing', () => {
        expect(L.circleOf(1, C)).toBeCloseTo(C.fire.circle.most, 12);
        expect(L.circleOf(0, C)).toBe(0);
        expect(L.fireIntensity(0, C)).toBe(0);
        expect(L.fireAt({ x: 0, y: 0.4, z: -1.7 }, 0, C)).toBe(0);
    });

    test('more fuel is a wider circle and more light everywhere', () => {
        const spot = { x: 3, y: 1.6, z: 2 };
        let lastRadius = 0;
        let lastLight = 0;
        for (let fuel = 0.05; fuel <= 1.0001; fuel += 0.05) {
            const radius = L.circleOf(fuel, C);
            const light = L.fireAt(spot, fuel, C);
            expect(radius).toBeGreaterThan(lastRadius);
            expect(light).toBeGreaterThan(lastLight);
            lastRadius = radius;
            lastLight = light;
        }
    });

    test('a half-fed fire still holds most of its ground', () => {
        // The curve is under one, so the circle is slow to shrink at first
        // and quick at the end.
        expect(L.circleOf(0.5, C)).toBeGreaterThan(C.fire.circle.most * 0.6);
        expect(L.circleOf(0.1, C)).toBeLessThan(C.fire.circle.most * 0.45);
        expect(L.circleOf(0.02, C)).toBeLessThan(C.fire.circle.most * 0.25);
    });

    test('a gust\'s dip draws the circle in, and the light with it', () => {
        expect(L.circleOf(0.8, C, 0.15)).toBeCloseTo(L.circleOf(0.8, C) * 0.85, 12);
        // A figure standing just inside the circle is let go by the gust.
        const edge = fromFire(L.circleOf(0.8, C) * 0.97, [1, 0, 0]);
        expect(L.held(L.fireAt(edge, 0.8, C, 0), C)).toBe(true);
        expect(L.held(L.fireAt(edge, 0.8, C, 0.15), C)).toBe(false);
    });

    test('the circle is centered on the fire, so behind the seat is the darker side', () => {
        // How far from the seat a figure is still held by the fire alone,
        // straight ahead and straight behind.
        const farthest = (bearing, fuel) => {
            let held = 0;
            for (let range = 0.5; range < 20; range += 0.01) {
                const spot = pointAt(bearing, range);
                if (L.held(L.figureLight(spot, { yaw: 0, pitch: 0, torch: false, fuel }, C), C)) held = range;
            }
            return held;
        };
        const ahead = farthest(0, 1);
        const behind = farthest(Math.PI, 1);
        const offset = Math.abs(C.fire.at.z);
        expect(ahead - behind).toBeCloseTo(offset * 2, 1);
        // With the fire low, what is behind the seat goes dark first.
        expect(farthest(Math.PI, 0.12)).toBeLessThan(farthest(0, 0.12) - offset);
    });
});

describe('the flashlight', () => {
    test('it is held in the hand, off the eye, and its beam runs beside the line of sight', () => {
        const from = L.torchPlace(0, 0, C);
        expect(from).toEqual({ x: C.torch.hand.x, y: C.seat.eyeHeight + C.torch.hand.y, z: C.torch.hand.z });
        expect(Math.hypot(from.x, from.y - C.seat.eyeHeight, from.z)).toBeGreaterThan(0.25);
        // Turned to the right by a quarter turn, the hand goes round with it.
        const turned = L.torchPlace(90 * DEG, 0, C);
        expect(turned.x).toBeCloseTo(-C.torch.hand.z, 9);
        expect(turned.z).toBeCloseTo(C.torch.hand.x, 9);
    });

    test('ahead is down the negative Z axis, a yaw turns right and a pitch looks up', () => {
        expect(L.aimDirection(0, 0)).toEqual({ x: 0, y: 0, z: -1 });
        expect(L.aimDirection(90 * DEG, 0).x).toBeCloseTo(1, 12);
        expect(L.aimDirection(0, 30 * DEG).y).toBeCloseTo(0.5, 12);
    });

    test('down its axis it only ever falls off, and is gone at its reach', () => {
        const v = view(25, 3);
        let last = Infinity;
        for (let d = 1; d < C.torch.reach; d += 1) {
            const light = L.beamAt(downBeam(d, v), v, C);
            expect(light).toBeLessThan(last);
            expect(light).toBeGreaterThan(0);
            last = light;
        }
        expect(L.beamAt(downBeam(C.torch.reach, v), v, C)).toBe(0);
        expect(L.beamAt(downBeam(C.torch.reach + 5, v), v, C)).toBe(0);
    });

    test('it is full across the middle of the cone, fades through the soft edge, and is nothing outside', () => {
        const v = view(-40, 0);
        const middle = L.beamAt(downBeam(12, v), v, C);
        const soft = C.torch.angle / DEG * (1 - C.torch.penumbra);
        expect(L.beamAt(downBeam(12, v, soft * 0.9), v, C)).toBeCloseTo(middle, 9);
        const edge = L.beamAt(downBeam(12, v, (soft + C.torch.angle / DEG) / 2), v, C);
        expect(edge).toBeGreaterThan(0);
        expect(edge).toBeLessThan(middle);
        expect(L.beamAt(downBeam(12, v, C.torch.angle / DEG + 0.5), v, C)).toBe(0);
        expect(L.beamAt(downBeam(12, v, 90), v, C)).toBe(0);
        // And nothing behind the hand.
        expect(L.beamAt(downBeam(-6, v), v, C)).toBe(0);
    });

    test('it holds a figure out to its holding range, and no farther', () => {
        const range = L.holdRange(C);
        const v = view(0, 0);
        expect(L.held(L.beamAt(downBeam(range - 0.2, v), v, C), C)).toBe(true);
        expect(L.held(L.beamAt(downBeam(range + 0.2, v), v, C), C)).toBe(false);
        // Figures begin 28 to 36 meters out (PRD 5.2): the beam has to be
        // able to hold one there, and it must not hold to its whole reach.
        expect(range).toBeGreaterThan(36);
        expect(range).toBeLessThan(C.torch.reach - 5);
    });

    test('a figure three meters off is lit, not burned out to white: A PALE FACE AND PALE HANDS ON A DARK BODY', () => {
        // The first stills had the beam four times this strong up close,
        // and a near figure drew as a flat white shape.
        // (SHOW LESS, 2026-12-23: the body was the one weathered tone, and
        // drew between 110 and 200 here. Now it is the dark of wet bark,
        // there and not looked over, and what is lit is its face and its
        // hands, neither of them white.)
        const green = (color) => L.toLinear((color >> 8) & 255);
        const v = view(0, 0);
        const at = (color) => L.drawnLevel(green(color), L.beamAt(downBeam(3, v), v, C));
        expect(at(C.figure.wood)).toBeGreaterThan(40);
        expect(at(C.figure.wood)).toBeLessThan(75);
        for (const pale of [C.figure.mask, C.figure.claw]) {
            expect(at(pale)).toBeGreaterThan(170);
            expect(at(pale)).toBeLessThan(225);
            // More than three times the body it is on.
            expect(at(pale)).toBeGreaterThan(at(C.figure.wood) * 3);
        }
    });
});

describe('cover', () => {
    const v = view(0, 0);
    const target = { x: 0, y: 1.5, z: -10 };
    const hand = L.torchPlace(0, 0, C);
    /** Where the line from the hand to the target is, at a depth. */
    const onHandLine = (z) => hand.x + (target.x - hand.x) * ((z - hand.z) / (target.z - hand.z));

    test('a trunk between the hand and a point shelters it', () => {
        const woods = { trunks: [{ x: onHandLine(-5), z: -5, radius: 0.05 }], tent: null };
        expect(L.beamAt(target, v, C, OPEN)).toBeGreaterThan(0);
        expect(L.beamAt(target, v, C, woods)).toBe(0);
    });

    test('a trunk between the EYE and the point, but not the hand and the point, does not', () => {
        // On the line of sight (x = 0), which the hand's line passes a
        // hand's width beside.
        expect(Math.abs(onHandLine(-5))).toBeGreaterThan(0.08);
        const woods = { trunks: [{ x: 0, z: -5, radius: 0.05 }], tent: null };
        expect(L.beamAt(target, v, C, woods)).toBe(L.beamAt(target, v, C, OPEN));
    });

    test('with the beam\'s cover off, nothing shelters anything', () => {
        const woods = { trunks: [{ x: onHandLine(-5), z: -5, radius: 0.3 }], tent: null };
        const bare = { ...C, torch: { ...C.torch, cover: false } };
        expect(L.beamAt(target, v, C, woods)).toBe(0);
        expect(L.beamAt(target, v, bare, woods)).toBe(L.beamAt(target, v, C, OPEN));
    });

    test('nothing shelters a figure from the fire: the page draws the fire no shadows', () => {
        const woods = buildWoods(C.woods, C.camp);
        // Straight behind the tent, where the beam cannot reach.
        const spot = { x: woods.tent.x, y: 1.0, z: woods.tent.z + woods.tent.halfLength + 0.5 };
        const state = { yaw: Math.PI, pitch: 0, fuel: 1 };
        expect(L.beamAt(spot, state, C, woods)).toBe(0);
        expect(L.fireAt(spot, 1, C)).toBeGreaterThan(0);
        expect(L.lightAt(spot, state, C, woods)).toBe(L.fireAt(spot, 1, C));
    });

    test('the tent hides what is low behind it and not what stands over its ridge', () => {
        const woods = { trunks: [], tent: tentOf(C.camp.tent) };
        const back = woods.tent.z + woods.tent.halfLength + 0.6;
        const behind = view(180, 4);
        const low = { x: 0.02, y: 0.9, z: back };
        const high = { x: 0.02, y: 3.4, z: back };
        expect(L.beamAt(low, behind, C, OPEN)).toBeGreaterThan(0);
        expect(L.beamAt(low, behind, C, woods)).toBe(0);
        const up = view(180, 30);
        expect(L.beamAt(high, up, C, woods)).toBe(L.beamAt(high, up, C, OPEN));
        expect(L.beamAt(high, up, C, woods)).toBeGreaterThan(0);
    });

    test('a figure with only one shoulder showing round a trunk is still caught by it', () => {
        const figure = pointAt(0, 14);
        const [head, left, right] = L.figurePoints(figure, C);
        const v0 = view(0, 3);
        const from = L.torchPlace(v0.yaw, v0.pitch, C);
        // Thin trunks on the lines to its head and to one shoulder, so the
        // other shoulder is the only thing the beam reaches.
        const on = (point, t) => ({ x: from.x + (point.x - from.x) * t, z: from.z + (point.z - from.z) * t, radius: 0.05 });
        const woods = { trunks: [on(head, 0.6), on(right, 0.75)], tent: null };
        expect(L.beamAt(head, v0, C, woods)).toBe(0);
        expect(L.beamAt(right, v0, C, woods)).toBe(0);
        expect(L.beamAt(left, v0, C, woods)).toBeGreaterThan(C.light.hold);
        expect(L.held(L.figureLight(figure, { ...v0, fuel: 0 }, C, woods), C)).toBe(true);
        // With the other shoulder hidden as well, what is left showing is
        // the body under it, and that is caught too.
        const top = { trunks: [...woods.trunks, on(left, 0.9)], tent: null };
        expect(L.beamAt(left, v0, C, top)).toBe(0);
        expect(L.held(L.figureLight(figure, { ...v0, fuel: 0 }, C, top), C)).toBe(true);
        // And with every place on it hidden, it is free.
        const all = { trunks: L.figurePoints(figure, C).map((point, i) => on(point, 0.5 + i * 0.02)), tent: null };
        expect(L.held(L.figureLight(figure, { ...v0, fuel: 0 }, C, all), C)).toBe(false);
    });
});

describe('all of it together', () => {
    test('a figure\'s light is measured at its head and at each shoulder, across the line from the seat', () => {
        const figure = pointAt(40 * DEG, 9);
        const [head, left, right] = L.figurePoints(figure, C);
        expect(head).toEqual({ x: figure.x, y: C.figure.points.head, z: figure.z });
        expect(left.y).toBe(C.figure.points.shoulder);
        // The shoulders are a shoulder's width apart, the figure between them.
        expect(Math.hypot(left.x - right.x, left.z - right.z)).toBeCloseTo(C.figure.points.half * 2, 12);
        expect((left.x + right.x) / 2).toBeCloseTo(figure.x, 12);
        // And square to the line from the seat.
        expect((left.x - right.x) * figure.x + (left.z - right.z) * figure.z).toBeCloseTo(0, 12);
    });

    test('and then in rows down the body: the middle and both sides of each, all of them on the figure', () => {
        const figure = pointAt(40 * DEG, 9);
        const P = C.figure.points;
        const rows = L.figurePoints(figure, C).slice(3);
        expect(rows).toHaveLength(P.body.length * 3);
        P.body.forEach(([height, half], i) => {
            const [middle, left, right] = rows.slice(i * 3, i * 3 + 3);
            expect(middle).toEqual({ x: figure.x, y: height, z: figure.z });
            expect([left.y, right.y]).toEqual([height, height]);
            expect(Math.hypot(left.x - right.x, left.z - right.z)).toBeCloseTo(half * 2, 12);
            expect((left.x - right.x) * figure.x + (left.z - right.z) * figure.z).toBeCloseTo(0, 12);
            // No wider than its arms, and no place off the top or the bottom of it.
            expect(half).toBeLessThanOrEqual(P.half);
            expect(height).toBeLessThan(P.shoulder);
            expect(height).toBeGreaterThan(0.3);
        });
        // From the shoulders down, the rows are no farther apart than the
        // beam's spot is wide on the nearest figure there can be.
        const heights = [P.shoulder, ...P.body.map(([height]) => height)];
        const spot = 2 * (C.figure.reach - 0.1) * Math.tan(C.torch.angle);
        for (let i = 1; i < heights.length; i++) expect(heights[i - 1] - heights[i]).toBeLessThan(spot);
    });

    test('WHAT LOOKS LIT IS HELD, AT ANY DISTANCE: wherever on a figure the view is put, from its shins to its head', () => {
        // Head and shoulders were all the rule looked at until a figure
        // could come close (N4). A level view of one two meters off put the
        // beam square on its middle, lit on the screen, and the rule called
        // it free. Every test before this one stood its figure far off,
        // where the beam is wider than the figure is tall.
        const eye = C.seat.eyeHeight;
        const far = Math.floor(L.holdRange(C)) - 1;
        expect(far).toBeGreaterThan(30);
        for (const bearing of [0, 0.7, Math.PI, -2.2]) {
            for (const range of [C.figure.reach + 0.05, 1.5, 2, 2.5, 3, 4, 6, 10, 20, far]) {
                const figure = pointAt(bearing, range);
                // (To 2.5 m, its head, now that it stands 2.7 m.)
                for (let height = 0.6; height <= C.figure.points.head + 0.01; height += 0.15) {
                    const at = { yaw: bearing, pitch: Math.atan2(height - eye, range), fuel: 0 };
                    const lit = L.held(L.figureLight(figure, at, C), C);
                    expect(`${range} m, ${height.toFixed(2)} m up: ${lit}`).toBe(`${range} m, ${height.toFixed(2)} m up: true`);
                }
            }
        }
        // THE CASE THAT WAS MISSED: sitting level, a figure close behind.
        for (const range of [1.3, 1.9, 2.6, 3.3]) {
            const level = { yaw: Math.PI, pitch: 0, fuel: 0 };
            expect(L.held(L.figureLight(pointAt(Math.PI, range), level, C), C)).toBe(true);
            // By its body, and not by its head or shoulders: those are in the dark.
            const top = L.figurePoints(pointAt(Math.PI, range), C).slice(0, 3);
            if (range < 3) for (const point of top) expect(L.beamAt(point, level, C)).toBe(0);
        }
    });

    test('and what does not look lit is not: the light beside it, over it, or on the ground before it', () => {
        const eye = C.seat.eyeHeight;
        for (const range of [2, 4, 10, 20]) {
            const figure = pointAt(Math.PI, range);
            const free = (view) => !L.held(L.figureLight(figure, { ...view, fuel: 0 }, C), C);
            // A whole beam's width to either side.
            const beside = Math.atan2(0.2, range) + C.torch.angle * 2.2;
            expect(free({ yaw: Math.PI + beside, pitch: 0 })).toBe(true);
            expect(free({ yaw: Math.PI - beside, pitch: 0 })).toBe(true);
            // Up over its head, and down at the visitor's own feet.
            expect(free({ yaw: Math.PI, pitch: Math.atan2(C.figure.height - eye, range) + C.torch.angle * 1.6 })).toBe(true);
            expect(free({ yaw: Math.PI, pitch: -1.2 })).toBe(true);
        }
    });

    test('the fire, the beam and the sky add into one number', () => {
        const spot = { x: 1, y: 1.6, z: -6 };
        const state = { yaw: 0.16, pitch: 0.05, fuel: 0.6, dip: 0.05, sky: 0.02 };
        const fire = L.fireAt(spot, 0.6, C, 0.05);
        const beam = L.beamAt(spot, state, C);
        expect(fire).toBeGreaterThan(0);
        expect(beam).toBeGreaterThan(0);
        expect(L.lightAt(spot, state, C)).toBeCloseTo(fire + beam + 0.02, 12);
        expect(L.lightAt(spot, { ...state, torch: false }, C)).toBeCloseTo(fire + 0.02, 12);
    });

    test('held is at or above the threshold, and nothing is held by being looked at', () => {
        expect(L.held(C.light.hold, C)).toBe(true);
        expect(L.held(C.light.hold * 0.999, C)).toBe(false);
        // Dead ahead and in plain view, 20 m out, with the fire dead and
        // the flashlight off: free.
        const figure = pointAt(0, 20);
        expect(L.held(L.figureLight(figure, { yaw: 0, pitch: 0, torch: false, fuel: 0 }, C), C)).toBe(false);
        expect(L.held(L.figureLight(figure, { yaw: 0, pitch: 0, fuel: 0 }, C), C)).toBe(true);
    });

    test('light from the sky holds everything, wherever it stands', () => {
        const state = { yaw: 0, pitch: 0, torch: false, fuel: 0, sky: C.flash.level };
        for (const [bearing, range] of [[0, 3], [2, 30], [-3, 55]]) {
            expect(L.held(L.figureLight(pointAt(bearing, range), state, C), C)).toBe(true);
        }
    });

    test('a flare holds a figure exactly out to its reach', () => {
        const state = { yaw: 0, pitch: 0, torch: false, fuel: 0, flare: true };
        const shoulder = C.figure.points.shoulder;
        expect(L.flareAt({ x: C.flare.reach, y: shoulder, z: 0 }, C)).toBeCloseTo(C.light.hold, 9);
        for (const bearing of [0, 1.3, 2.9, -2]) {
            expect(L.held(L.figureLight(pointAt(bearing, C.flare.reach - 1), state, C), C)).toBe(true);
            expect(L.held(L.figureLight(pointAt(bearing, C.flare.reach + 2), state, C), C)).toBe(false);
        }
        expect(L.flareAt({ x: 4, y: 1, z: 4 }, C)).toBeGreaterThan(L.flareAt({ x: 30, y: 1, z: 4 }, C));
    });
});

describe('what a number draws', () => {
    const channel = (hex, shift) => L.toLinear((hex >> shift) & 255);
    const woodGreen = channel(C.figure.wood, 8);

    test('the screen\'s curve, both ways', () => {
        expect(L.toSrgb(0)).toBe(0);
        expect(L.toSrgb(1)).toBeCloseTo(1, 12);
        expect(L.toSrgb(2)).toBeCloseTo(1, 12);
        expect(L.toSrgb(0.5) * 255).toBeCloseTo(187.5, 0);
        for (const level of [0, 3, 10, 40, 128, 200, 255]) expect(L.toSrgb(L.toLinear(level)) * 255).toBeCloseTo(level, 9);
    });

    test('a white wall under a light of PI is full white, and no light is black', () => {
        expect(L.drawnLevel(1, Math.PI)).toBeCloseTo(255, 9);
        expect(L.drawnLevel(0.5, 0)).toBe(0);
    });

    test('a held figure is plainly lit, even at the very edge of being held: ITS FACE AND ITS HANDS, on a body that is nearly not there', () => {
        // PLANNING 4.6. At 24 of 255, where the first stills had it, the
        // beam lit nothing a visitor would notice. The wood was one pale
        // tone then. Steve asked for the figure darker (2026-12-13), so
        // the promise is now the mask's: the face is as plain as the whole
        // figure was, and the body is darker than it without going back
        // to where nothing showed.
        const face = L.drawnLevel(channel(C.figure.mask, 8), C.light.hold);
        expect(face).toBeGreaterThan(36);
        expect(face).toBeLessThan(60);
        // SHOW LESS (Steve, 2026-12-23: "the figures still aren't scary
        // enough"). The body was "not far behind" the face, over 27, and
        // the whole of one was there to be looked over. Now it is under a
        // fifth of the face at the edge of being held, AND ITS HANDS ARE AS
        // PLAIN AS ITS FACE, which is what one with its back turned is
        // found by. Where one of them is first met, a dozen meters off in
        // the middle of the beam (four times this light), the body is a
        // shape against the trees and no more.
        const body = L.drawnLevel(woodGreen, C.light.hold);
        expect(body).toBeGreaterThan(4);
        expect(body).toBeLessThan(face / 5);
        const hands = L.drawnLevel(channel(C.figure.claw, 8), C.light.hold);
        expect(hands).toBeGreaterThan(36);
        expect(hands).toBeLessThan(face);
        const met = L.drawnLevel(woodGreen, C.torch.intensity / 12);
        expect(C.torch.intensity / 12 / C.light.hold).toBeGreaterThan(4);
        expect(met).toBeGreaterThan(18);
        expect(met).toBeLessThan(34);
        // AND THE HOLLOWS ARE HOLES (2026-12-19). They were the darkest wood
        // of it, 0x453f36, and a flashlight made a pair of brown patches of
        // them. Now there is next to nothing in them at the edge of being
        // held, and with ten times that light on them (a flashlight at three
        // meters) they are still darker than the body is at the edge.
        const hollow = L.drawnLevel(channel(C.figure.dark, 8), C.light.hold);
        expect(hollow).toBeLessThan(3);
        expect(L.drawnLevel(channel(C.figure.dark, 8), C.light.hold * 10)).toBeLessThan(L.drawnLevel(woodGreen, C.light.hold * 10) * 0.3);
        expect(L.drawnLevel(channel(C.figure.dark, 8), C.light.hold * 10)).toBeLessThan(L.drawnLevel(channel(C.figure.mask, 8), C.light.hold * 10) * 0.2);
    });

    test('the same figure by the night\'s fill alone is not there, and its face barely', () => {
        // A hemisphere lights an upright face with the mean of its two colors.
        const fill = C.night.fill;
        const blue = (channel(fill.sky, 0) + channel(fill.ground, 0)) / 2 * fill.intensity;
        const red = (channel(fill.sky, 16) + channel(fill.ground, 16)) / 2 * fill.intensity;
        const unlitBlue = L.drawnLevel(channel(C.figure.wood, 0), blue);
        const unlitRed = L.drawnLevel(channel(C.figure.wood, 16), red);
        // (Its body was between 2 and 10 here until 2026-12-23. Dark as it
        // is now, the night's own light shows none of it.)
        expect(unlitBlue).toBeLessThan(1);
        expect(unlitRed).toBeLessThan(unlitBlue);
        // Its face and its hands are the most there is of it, and that is
        // a fifth of what they are held.
        for (const pale of [C.figure.mask, C.figure.claw]) {
            const unlit = L.drawnLevel(channel(pale, 0), blue);
            expect(unlit).toBeGreaterThan(4);
            expect(unlit).toBeLessThan(12);
            expect(L.drawnLevel(channel(pale, 8), C.light.hold)).toBeGreaterThan(unlit * 4);
        }
        // And far under a figure that is held.
        expect(L.drawnLevel(woodGreen, C.light.hold)).toBeGreaterThan(unlitBlue * 4);
    });

    test('the night leaves everything near alone and takes everything far', () => {
        const fade = C.night.fade;
        expect(L.fadeAt(0, fade)).toBe(1);
        expect(L.fadeAt(fade.near, fade)).toBe(1);
        expect(L.fadeAt(fade.far, fade)).toBe(0);
        expect(L.fadeAt(fade.far + 30, fade)).toBe(0);
        expect(L.fadeAt((fade.near + fade.far) / 2, fade)).toBeCloseTo(0.5, 12);
        // A figure held at the far end of the beam is still most of itself.
        expect(L.fadeAt(L.holdRange(C), fade)).toBeGreaterThan(0.75);
    });
});

describe('A FIGURE\'S OWN SIZE (2026-12-13): a small one is measured where a small one is drawn', () => {
    const small = C.watch.kinds.small.size;

    test('every place its light is measured is scaled with it, height and width, and a figure that says no size is full size', () => {
        const spot = pointAt(0.6, 11);
        const tall = L.figurePoints(spot, C);
        expect(L.figurePoints({ ...spot, size: 1 }, C)).toEqual(tall);
        expect(L.figurePoints({ ...spot, size: 0 }, C)).toEqual(tall);
        const little = L.figurePoints({ ...spot, size: small }, C);
        expect(little).toHaveLength(tall.length);
        little.forEach((point, i) => {
            expect(point.y).toBeCloseTo(tall[i].y * small, 12);
            // As much nearer the middle of it as it is shorter.
            expect(point.x - spot.x).toBeCloseTo((tall[i].x - spot.x) * small, 12);
            expect(point.z - spot.z).toBeCloseTo((tall[i].z - spot.z) * small, 12);
        });
        // The top of a small one is under a tall one's shoulder.
        expect(Math.max(...little.map((point) => point.y))).toBeLessThan(C.figure.points.shoulder);
        expect(Math.max(...little.map((point) => point.y))).toBeCloseTo(C.figure.points.head * small, 12);
    });

    test('A BEAM PASSING OVER ITS HEAD HAS NOT CAUGHT IT, and one on its chest has', () => {
        // Close in, where the beam is narrow enough to go over anything.
        const range = 3;
        const spot = pointAt(0, range);
        const at = (height) => ({ yaw: 0, pitch: Math.atan2(height - C.seat.eyeHeight, range), fuel: 0 });
        const holds = (size, height) => L.held(L.figureLight({ ...spot, size }, at(height), C), C);
        // Every height the view can be raised to: there is a stretch of
        // them where a tall one standing there is held and a small one is
        // in the dark under the beam.
        const over = [];
        for (let height = 1.2; height < 4.2; height += 0.05) {
            if (holds(1, height) && !holds(small, height)) over.push(height);
        }
        expect(over.length).toBeGreaterThan(6);
        expect(Math.min(...over)).toBeGreaterThan(C.figure.points.head * small);
        const high = at(over[Math.floor(over.length / 2)]);
        expect(L.figureBeamWith({ ...spot, size: small }, L.lightFrom(high, C), C)).toBeLessThan(C.light.hold);
        expect(L.figureBeamWith({ ...spot, size: 1 }, L.lightFrom(high, C), C)).toBeGreaterThan(C.light.hold);
        // Aimed at the small one itself, it is held like any of them.
        const low = at(C.figure.points.shoulder * small);
        expect(holds(small, C.figure.points.shoulder * small)).toBe(true);
        expect(L.figureBeamWith({ ...spot, size: small }, L.lightFrom(low, C), C)).toBeGreaterThan(C.light.hold);
    });
});

describe('AN UNSTEADY HAND (2026-12-13): the beam leans, and the rule leans with it', () => {
    const angleTo = (a, b) => Math.acos(Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z));

    test('a sway is a direction in the view\'s own frame, one unit long: to the right and up, and straight ahead with none', () => {
        for (const none of [null, undefined, {}, { x: 0, y: 0 }]) {
            const still = L.swayLocal(none);
            expect(still.x).toBeCloseTo(0, 15);
            expect(still.y).toBeCloseTo(0, 15);
            expect(still.z).toBe(-1);
        }
        const right = L.swayLocal({ x: 2 * DEG, y: 0 });
        expect(right.x).toBeCloseTo(Math.sin(2 * DEG), 12);
        expect(right.y).toBeCloseTo(0, 15);
        const up = L.swayLocal({ x: 0, y: 1.5 * DEG });
        expect(up.y).toBeCloseTo(Math.sin(1.5 * DEG), 12);
        expect(L.swayLocal({ x: -2 * DEG, y: -1 * DEG }).x).toBeLessThan(0);
        expect(L.swayLocal({ x: -2 * DEG, y: -1 * DEG }).y).toBeLessThan(0);
        for (const sway of [{ x: 0.01, y: -0.02 }, { x: -0.3, y: 0.2 }, { x: 0.8 * DEG, y: 0.8 * DEG }]) {
            const lean = L.swayLocal(sway);
            expect(Math.hypot(lean.x, lean.y, lean.z)).toBeCloseTo(1, 12);
            expect(lean.z).toBeLessThan(0);
        }
    });

    test('with no sway the beam is down the line of sight, exactly, and a sway leans it by that much whichever way the view points', () => {
        for (const [yaw, pitch] of [[0, 0], [50, 10], [-140, -25], [179, 40]]) {
            const v = view(yaw, pitch);
            expect(L.beamAxis(v)).toEqual(L.aimDirection(v.yaw, v.pitch));
            expect(L.beamAxis({ ...v, sway: { x: 0, y: 0 } })).toEqual(L.aimDirection(v.yaw, v.pitch));
            expect(L.beamAxis({ ...v, sway: null })).toEqual(L.aimDirection(v.yaw, v.pitch));
            for (const sway of [{ x: 0.8 * DEG, y: 0 }, { x: 0, y: -0.5 * DEG }, { x: 0.6 * DEG, y: 0.6 * DEG }]) {
                const axis = L.beamAxis({ ...v, sway });
                expect(Math.hypot(axis.x, axis.y, axis.z)).toBeCloseTo(1, 12);
                expect(angleTo(axis, L.aimDirection(v.yaw, v.pitch))).toBeCloseTo(Math.hypot(sway.x, sway.y), 5);
            }
        }
        // To the right is to the visitor's right, and up is up.
        expect(L.beamAxis({ ...view(0, 0), sway: { x: 1 * DEG, y: 0 } }).x).toBeGreaterThan(0);
        expect(L.beamAxis({ ...view(0, 0), sway: { x: 0, y: 1 * DEG } }).y).toBeGreaterThan(0);
        expect(L.beamAxis({ ...view(90, 0), sway: { x: 1 * DEG, y: 0 } }).z).toBeGreaterThan(0);
        // Level, a lean to the right is the beam a view turned that far would have.
        const leaned = L.beamAxis({ ...view(20, 0), sway: { x: 3 * DEG, y: 0 } });
        const turned = L.aimDirection(23 * DEG, 0);
        expect(leaned.x).toBeCloseTo(turned.x, 12);
        expect(leaned.z).toBeCloseTo(turned.z, 12);
    });

    test('THE HAND DOES NOT MOVE, ONLY THE AIM: the beam still comes from where it is held, and is full down its leaned axis', () => {
        const sway = { x: 0.7 * DEG, y: -0.4 * DEG };
        for (const [yaw, pitch] of [[0, 0], [-70, 12]]) {
            const v = { ...view(yaw, pitch), sway };
            const from = L.torchPlace(v.yaw, v.pitch, C);
            const axis = L.beamAxis(v);
            for (const d of [3, 12, 30]) {
                const p = { x: from.x + axis.x * d, y: from.y + axis.y * d, z: from.z + axis.z * d };
                expect(L.beamAt(p, v, C)).toBeCloseTo(C.torch.intensity * L.distanceAttenuation(d, C.torch.reach, C.torch.decay), 12);
                expect(L.lightAt(p, { ...v, fuel: 0 }, C)).toBeCloseTo(L.beamAt(p, v, C), 12);
            }
        }
    });

    test('WHAT IS LIT IS STILL WHAT IS HELD: at the edge of the cone a lean toward one holds it and a lean away lets it go', () => {
        // A figure standing just outside the steady beam, to its right.
        const edge = C.torch.angle / DEG;
        let outside = null;
        for (let off = edge - 3; off < edge + 6; off += 0.05) {
            const figure = pointAt(off * DEG, 14);
            if (!L.held(L.figureLight(figure, { ...view(0, 4), fuel: 0 }, C), C)) { outside = off; break; }
        }
        expect(outside).not.toBe(null);
        const figure = pointAt((outside - 0.3) * DEG, 14);
        const steady = { ...view(0, 4), fuel: 0 };
        expect(L.held(L.figureLight(figure, steady, C), C)).toBe(true);
        expect(L.held(L.figureLight(figure, { ...steady, sway: { x: -0.8 * DEG, y: 0 } }, C), C)).toBe(false);
        expect(L.held(L.figureLight(figure, { ...steady, sway: { x: 0.8 * DEG, y: 0 } }, C), C)).toBe(true);
        // The flashlight's own share, which is what wears one down, leans too.
        const lit = (sway) => L.figureBeamWith(figure, L.lightFrom({ ...steady, sway }, C), C);
        expect(lit({ x: 0.8 * DEG, y: 0 })).toBeGreaterThan(lit(null));
        expect(lit(null)).toBeGreaterThan(lit({ x: -0.8 * DEG, y: 0 }));
    });

    test('AT ITS WORST IT NEVER LETS GO OF WHAT IT IS POINTED AT: the tremor is far inside the cone', () => {
        const most = C.tremor.most;
        expect(most).toBeLessThan(C.torch.angle * (1 - C.torch.penumbra) / 4);
        expect(most).toBeGreaterThanOrEqual(0.4 * DEG);
        // One the view is aimed at, anywhere the tremor is felt, is held
        // whichever way the hand leans.
        for (const range of [C.tremor.full - 0.5, C.tremor.full, 5, C.tremor.from]) {
            const figure = pointAt(0, range);
            const aim = { yaw: 0, pitch: Math.atan2(C.figure.points.shoulder - C.seat.eyeHeight, range), fuel: 0 };
            for (let turn = 0; turn < 360; turn += 30) {
                const sway = { x: Math.cos(turn * DEG) * most, y: Math.sin(turn * DEG) * most };
                expect(L.held(L.figureLight(figure, { ...aim, sway }, C), C)).toBe(true);
            }
        }
    });
});

describe('THEIR EYES (TASKS N8): light too weak to hold one is enough for its eyes to catch', () => {
    const S = C.figure.shine;
    const HOLD = C.light.hold;

    test('nothing in the dark, more as the light nears the holding level, AND NOTHING AT ALL ONCE IT IS HELD', () => {
        expect(L.shineOf(0, C)).toBe(0);
        expect(L.shineOf(HOLD * S.from * 0.99, C)).toBe(0);
        let last = 0;
        for (let share = S.from + 0.02; share < S.full; share += 0.02) {
            const shine = L.shineOf(HOLD * share, C);
            expect(shine).toBeGreaterThan(last);
            last = shine;
        }
        expect(L.shineOf(HOLD * 0.999, C)).toBeCloseTo(S.most, 12);
        // So eyes shining in the dark always mean one that can still step.
        expect(L.shineOf(HOLD, C)).toBe(0);
        expect(L.shineOf(HOLD * 3, C)).toBe(0);
        expect(L.shineOf(HOLD, C, 1)).toBe(0);
    });

    test('A FLASHLIGHT SPILLS A LITTLE OUTSIDE ITS CIRCLE: enough for eyes, out to the spill\'s own angle and reach', () => {
        const v = view(20, 2);
        const lit = L.lightFrom({ ...v, torch: true, fuel: 0 }, C);
        const at = (off, d = 8) => L.spillAt(downBeam(d, v, off), lit, C, OPEN);
        const edge = C.torch.angle / DEG;
        const last = S.spill.angle / DEG;
        expect(last).toBeGreaterThan(edge + 4);
        for (const side of [1, -1]) {
            expect(at(side * edge)).toBeCloseTo(1, 1);
            expect(at(side * (edge + last) / 2)).toBeGreaterThan(0.1);
            expect(at(side * (edge + last) / 2)).toBeLessThan(0.9);
            expect(at(side * (last + 0.5))).toBe(0);
        }
        expect(at(edge + 1, S.spill.reach * 0.5)).toBeGreaterThan(0.5);
        expect(at(edge + 1, S.spill.reach)).toBe(0);
        // Behind the visitor, and with the flashlight off, there is none.
        expect(at(180)).toBe(0);
        expect(L.spillAt(downBeam(8, v, edge), L.lightFrom({ ...v, torch: false, fuel: 0.6 }, C), C, OPEN)).toBe(0);
        // A trunk keeps it off one as it keeps the beam off.
        const p = downBeam(8, v, edge + 1);
        const from = L.torchPlace(v.yaw, v.pitch, C);
        const trunk = { x: (p.x + from.x) / 2, z: (p.z + from.z) / 2, radius: 0.3 };
        expect(L.spillAt(p, lit, C, { trunks: [trunk], tent: null })).toBe(0);
        expect(L.spillAt(p, lit, { ...C, torch: { ...C.torch, cover: false } }, { trunks: [trunk], tent: null })).toBeGreaterThan(0.5);
    });

    test('THE SPILL HOLDS NOBODY: it is in no light the rule adds up, and is only ever seen in eyes', () => {
        const v = view(20, 2);
        const lit = L.lightFrom({ ...v, torch: true, fuel: 0 }, C);
        const spot = downBeam(9, v, C.torch.angle / DEG + 2.5);
        const figure = { x: spot.x, z: spot.z, pose: 'stand' };
        const level = L.figureLightWith(figure, lit, C, OPEN);
        expect(level).toBe(0);
        expect(L.held(level, C)).toBe(false);
        const shine = L.figureShineWith(figure, level, lit, C, OPEN);
        expect(shine).toBeGreaterThan(0.2);
        expect(shine).toBeLessThanOrEqual(S.most * S.spill.most);
        // Held by anything else, it is seen whole and its eyes are out.
        expect(L.figureShineWith(figure, HOLD, lit, C, OPEN)).toBe(0);
    });
});

describe('ONE THAT LEANS IS LIT WHERE IT LEANS (TASKS N8)', () => {
    test('its head is measured out to the side it leans to, its feet where it stands, and either way alike', () => {
        for (const bearing of [0, 70, 200, 310]) {
            const spot = pointAt(bearing * DEG, 12);
            // Toward its own left, as it faces the seat.
            const left = { x: -spot.z / 12, z: spot.x / 12 };
            const side = (p) => (p.x - spot.x) * left.x + (p.z - spot.z) * left.z;
            const stood = L.figurePoints({ ...spot, pose: 'stand' }, C);
            const one = L.figurePoints({ ...spot, pose: 'lean' }, C);
            const other = L.figurePoints({ ...spot, pose: 'leanRight' }, C);
            expect(one).toHaveLength(stood.length);
            expect(Math.abs(side(one[0]))).toBeGreaterThan(0.25);
            expect(side(one[0])).toBeCloseTo(-side(other[0]), 9);
            expect(one[0].y).toBeLessThan(stood[0].y);
            // The lowest row is the legs, and they have not moved.
            const low = (points) => points.filter((p) => p.y < 0.6);
            expect(low(stood).length).toBeGreaterThan(0);
            expect(low(one)).toEqual(low(stood));
            // And it has not come any nearer or gone any farther.
            one.forEach((p) => expect(Math.abs((p.x - spot.x) * spot.x + (p.z - spot.z) * spot.z)).toBeLessThan(1e-9));
        }
    });

    test('AND ONE BENT OVER THE CAMP (2026-12-19) is measured where its head is: nearer the seat than its feet, from whichever side it has come', () => {
        for (const bearing of [0, 70, 200, 310]) {
            for (const size of [1, C.watch.kinds.small.size]) {
                const spot = { ...pointAt(bearing * DEG, 7), size };
                // How far toward the seat a place is from where it stands,
                // and how far to the side.
                const fore = (p) => -((p.x - spot.x) * spot.x + (p.z - spot.z) * spot.z) / 7;
                const side = (p) => (p.x - spot.x) * (-spot.z / 7) + (p.z - spot.z) * (spot.x / 7);
                const stood = L.figurePoints({ ...spot, pose: 'stand' }, C);
                const bent = L.figurePoints({ ...spot, pose: 'loom' }, C);
                expect(bent).toHaveLength(stood.length);
                // Its head is a forearm nearer and a little lower, and no
                // more to one side than it was.
                expect(fore(bent[0])).toBeGreaterThan(0.25 * size);
                expect(fore(bent[0])).toBeLessThan(0.45 * size);
                expect(bent[0].y).toBeLessThan(stood[0].y);
                expect(bent[0].y).toBeGreaterThan(stood[0].y - 0.12 * size);
                expect(side(bent[0])).toBeCloseTo(side(stood[0]), 9);
                // Less of it the lower down, and its legs not at all.
                expect(fore(bent[1])).toBeLessThan(fore(bent[0]));
                expect(fore(bent[1])).toBeGreaterThan(0.1 * size);
                const low = (points) => points.filter((p) => p.y < 0.6 * size);
                expect(low(stood).length).toBeGreaterThan(0);
                expect(low(bent)).toEqual(low(stood));
                // One that stands is not measured forward of itself at all.
                stood.forEach((p) => expect(Math.abs(fore(p))).toBeLessThan(1e-9));
            }
        }
    });

    // Steve, 2026-12-23: "the user's flashlight usually ends up at waist
    // level - so I'm basically looking at the figures' stomachs".
    test('AND ONE THAT SQUATS (2026-12-23) is measured where it squats: A FLASHLIGHT HELD LEVEL is on its head, which it never was on the head of one standing that close, and a beam where that head used to be has nothing in it', () => {
        const HOLD = C.light.hold;
        for (const bearing of [0, 140, 250]) {
            for (const kind of ['tall', 'small']) {
                const size = C.watch.kinds[kind].size;
                for (const range of [2.4, 3.4]) {
                    const spot = { ...pointAt(bearing * DEG, range), size };
                    const level = { ...view(bearing, 0), torch: true, fuel: 0 };
                    const head = (pose) => L.figurePoints({ ...spot, pose }, C)[0];
                    // Standing, its head is in the dark over the beam.
                    expect(L.beamAt(head('reach'), level, C, OPEN)).toBe(0);
                    // (Each kind the way IT is found close: a small one is
                    // not so far down, config `kinds.small.reachAs`.)
                    for (const pose of C.watch.kinds[kind].reachAs || C.watch.reachAs) {
                        expect(`${kind} ${pose} ${range} ${L.beamAt(head(pose), level, C, OPEN) > HOLD}`).toBe(`${kind} ${pose} ${range} true`);
                        // Far under where it was (a tall one under half as
                        // high), and nearer the seat.
                        expect(head(pose).y).toBeLessThan(head('reach').y * (kind === 'tall' ? 0.5 : 0.55));
                        expect(Math.hypot(head(pose).x, head(pose).z)).toBeLessThan(range - 0.3 * size);
                        // Looking up to where the head of one standing is,
                        // the beam has gone over all of it.
                        const up = { ...view(bearing, Math.atan2(head('reach').y - C.seat.eyeHeight - C.torch.hand.y, range) / DEG), torch: true, fuel: 0 };
                        expect(L.beamAt(head('reach'), up, C, OPEN)).toBeGreaterThan(HOLD);
                        if (kind === 'tall') for (const point of L.figurePoints({ ...spot, pose }, C)) expect(L.beamAt(point, up, C, OPEN)).toBe(0);
                    }
                }
            }
        }
    });

    // THE RULE OF LIGHT, AT THE DISTANCE IT MATTERS MOST. The test above
    // asked at 2.4 and 3.4 m, and at both a small one squatting as deep as
    // a tall one had its head in a level beam. At a meter and a half the
    // beam is a hand across and went over it: a visitor who turned to one
    // that close found nothing, and it came on. (A whole night in
    // tests/nightmare-watchers found that, 2026-12-23.) So this asks at
    // every distance one of them is found squatting, from any side.
    test('AS NEAR AS IT COMES, A FLASHLIGHT HELD LEVEL AND TURNED TO IT HOLDS IT: every kind, each way it is found close, from just outside the reach to where it stops squatting', () => {
        const HOLD = C.light.hold;
        let asked = 0;
        for (const [kind, spec] of Object.entries(C.watch.kinds)) {
            for (const pose of spec.reachAs || C.watch.reachAs) {
                for (const bearing of [0, 77, 140, 250]) {
                    for (let range = C.figure.reach + 0.05; range < C.watch.reachWithin; range += 0.1) {
                        const spot = { ...pointAt(bearing * DEG, range), size: spec.size, pose };
                        const lit = L.figureLight(spot, { ...view(bearing, 0), torch: true, fuel: 0 }, C, OPEN);
                        asked += 1;
                        if (lit < HOLD * 4) throw new Error(`a ${kind} one, ${pose}, ${range.toFixed(2)} m off at ${bearing} degrees has ${lit.toFixed(3)} of a level flashlight on it`);
                    }
                }
            }
        }
        expect(asked).toBeGreaterThan(800);
        // AND IT IS THE SMALL ONE'S OWN WAY THAT DOES IT: as deep as a tall
        // one squats, there is no light on it at all.
        const small = C.watch.kinds.small;
        expect(small.reachAs).toBeDefined();
        const deep = { ...pointAt(0, 1.5), size: small.size, pose: 'crouch' };
        expect(L.figureLight(deep, { ...view(0, 0), torch: true, fuel: 0 }, C, OPEN)).toBeLessThan(HOLD);
        expect(L.figureLight({ ...deep, pose: small.reachAs[0] }, { ...view(0, 0), torch: true, fuel: 0 }, C, OPEN)).toBeGreaterThan(HOLD * 4);
    });

    // AND ON ITS WAY IN (2026-12-23, evening). One is now found in the
    // middle of a step, half way down, on all fours, pointing, and far off
    // with its back turned. Each of those puts it somewhere a standing one
    // is not, and the rule has to find it there: a visitor who turns a level
    // flashlight to one of them and is not holding it has been lied to.
    test('ON ITS WAY IN, A FLASHLIGHT HELD LEVEL AND TURNED TO IT HOLDS IT: every kind, in every pose a night finds it in, at every distance of that pose', () => {
        const HOLD = C.light.hold;
        const W = C.watch;
        const bands = [];
        let from = W.reachWithin;
        for (const band of W.poses) {
            bands.push({ from, to: Math.min(band.within, W.from[1] + 1), of: band.of });
            from = band.within;
        }
        bands.push({ from: W.crawl.band[0], to: W.crawl.band[1], of: W.crawl.as });
        bands.push({ from: W.point.band[0], to: W.point.band[1], of: ['point', 'pointRight'] });
        // (One that has faced the seat keeps the stride however far off.)
        bands.push({ from: W.poses[1].within, to: W.from[1] + 1, of: W.poses[1].of });
        expect(bands.flatMap((band) => band.of)).toEqual(expect.arrayContaining(['back', 'over', 'overRight', 'stride', 'strideRight', 'prowl', 'prowlRight', 'crawl', 'crawlRight', 'point', 'pointRight']));
        let asked = 0;
        for (const [kind, spec] of Object.entries(W.kinds)) {
            for (const band of bands) {
                for (const pose of band.of) {
                    for (const bearing of [0, 77, 140, 250]) {
                        for (let range = band.from; range < band.to; range += 0.1) {
                            const spot = { ...pointAt(bearing * DEG, range), size: spec.size, pose };
                            const lit = L.figureLight(spot, { ...view(bearing, 0), torch: true, fuel: 0 }, C, OPEN);
                            asked += 1;
                            if (lit < HOLD * 3) throw new Error(`a ${kind} one, ${pose}, ${range.toFixed(2)} m off at ${bearing} degrees has ${lit.toFixed(3)} of a level flashlight on it`);
                        }
                    }
                }
            }
        }
        expect(asked).toBeGreaterThan(5000);
    });

    test('ONE WITH ITS BACK TO THE SEAT IS MEASURED THE WAY ROUND IT IS DRAWN, and one up a tree as high as it is', () => {
        const P = C.figure.points;
        // Bent over the camp, facing the seat, its head is nearer the seat
        // than its feet. `stride` leans its head a long way forward.
        const facing = L.figurePlace({ x: 0, z: -8, size: 1, pose: 'stride' }, 0, P.head, C);
        expect(facing.z).toBeGreaterThan(-8 + 0.5);
        // The same body turned right round would have it farther off than
        // its feet: that is what `yaw` is. `cling` is turned half a turn.
        expect(K.yawIn('cling')).toBeCloseTo(Math.PI, 9);
        expect(K.yawIn('stride')).toBe(0);
        const flat = { x: 0, z: -8, size: 1, pose: 'cling' };
        for (const [side, y] of [[0, P.head], [P.half, P.shoulder], [-P.half, P.shoulder], [0.17, 1.2]]) {
            const own = K.leaned(side, y, 'cling', C.figure.height);
            const at = L.figurePlace(flat, side, y, C);
            // Its own left is the seat's right of it now, and its front is
            // away from the seat.
            expect(at.x).toBeCloseTo(-own.side, 9);
            expect(at.z).toBeCloseTo(-8 - own.fore, 9);
            expect(at.y).toBeCloseTo(own.y, 9);
        }
        // A quarter and more round, by the same turn the view gives it.
        for (const pose of ['back', 'over', 'overRight']) {
            const yaw = K.yawIn(pose);
            expect(Math.abs(yaw)).toBeGreaterThan(2);
            const own = K.leaned(P.half, P.shoulder, pose, C.figure.height);
            const at = L.figurePlace({ x: 0, z: -8, size: 1, pose }, P.half, P.shoulder, C);
            expect(at.x).toBeCloseTo(own.side * Math.cos(yaw) + own.fore * Math.sin(yaw), 9);
            expect(at.z).toBeCloseTo(-8 + own.fore * Math.cos(yaw) - own.side * Math.sin(yaw), 9);
        }
        expect(K.yawIn('overRight')).toBeCloseTo(-K.yawIn('over'), 9);
        // From any side of the seat: turned with the line to the seat.
        const round = { ...pointAt(130 * DEG, 8), size: 1, pose: 'cling' };
        const there = L.figurePlace(round, 0.17, 1.2, C);
        const here = L.figurePlace(flat, 0.17, 1.2, C);
        expect(Math.hypot(there.x - round.x, there.z - round.z)).toBeCloseTo(Math.hypot(here.x - flat.x, here.z - flat.z), 9);
        // UP A TREE, every place on it is that much higher and nowhere else.
        const up = L.figurePoints({ ...flat, up: 2 }, C);
        L.figurePoints(flat, C).forEach((point, i) => {
            expect(up[i]).toEqual({ x: point.x, y: point.y + 2, z: point.z });
        });
        // (And nothing under the ground counts as up one.)
        expect(L.figurePoints({ ...flat, up: -1 }, C)).toEqual(L.figurePoints(flat, C));
        // A size scales the pose and not the tree.
        const small = L.figurePlace({ ...flat, size: 0.5, up: 2 }, 0, P.head, C);
        expect(small.y).toBeCloseTo(L.figurePlace(flat, 0, P.head, C).y * 0.5 + 2, 9);
    });

    test('every place on one of them is where `figurePlace` says, which is what anything drawn on a figure asks', () => {
        const P = C.figure.points;
        for (const pose of ['stand', 'loom', 'lean', 'crouch', 'crouchRight']) {
            const one = { ...pointAt(200 * DEG, 5), size: 1.15, pose };
            const points = L.figurePoints(one, C);
            expect(L.figurePlace(one, 0, P.head, C)).toEqual(points[0]);
            expect(L.figurePlace(one, P.half, P.shoulder, C)).toEqual(points[1]);
            expect(L.figurePlace(one, -P.half, P.shoulder, C)).toEqual(points[2]);
            expect(points).toHaveLength(3 + P.body.length * 3);
        }
        // Its chest, standing, is over where it stands at four fifths of its
        // shoulders' height. Squatting it is under a meter up.
        const stood = L.figurePlace({ x: 0, z: -3, size: 1, pose: 'stand' }, 0, P.shoulder * 0.8, C);
        expect(stood).toEqual({ x: 0, y: P.shoulder * 0.8, z: -3 });
        const down = L.figurePlace({ x: 0, z: -3, size: 1, pose: 'crouch' }, 0, P.shoulder * 0.8, C);
        expect(down.y).toBeLessThan(1);
        expect(down.y).toBeGreaterThan(0.3);
        // A figure that says no size is full size.
        expect(L.figurePlace({ x: 0, z: -3, pose: 'crouch' }, 0, P.head, C)).toEqual(L.figurePlace({ x: 0, z: -3, size: 1, pose: 'crouch' }, 0, P.head, C));
    });
});

describe('THE BEAM DRAWN IN (2026-12-20, evening, config `torch.focus`): a hold on one of them tightens the flashlight onto it', () => {
    // Burning one takes a hold now, and the hold is SEEN: the beam draws
    // in, narrower and stronger. What is drawn is what the rule measures
    // (the stage's lamp is set from the same `focusOf`, tests/nightmare-
    // stage), so whoever the narrower beam has left is free to move.
    const T = C.torch;
    const F = T.focus;
    const HOLD = C.light.hold;
    const lit = (focus) => L.lightFrom({ yaw: 0, pitch: 0, torch: true, fuel: 0, focus }, C);
    /** The beam's own light at a point `range` out and `off` radians to the side. */
    const beamAt = (range, off, focus) => {
        const from = L.torchPlace(0, 0, C);
        const point = { x: from.x + Math.sin(off) * range, y: from.y, z: from.z - Math.cos(off) * range };
        return L.lightWith(point, lit(focus), C, OPEN);
    };

    test('not held it is the beam it always was, and all the way in it is `angle` of its width and `gain` times as strong', () => {
        expect(L.focusOf(0, T)).toEqual({ angle: T.angle, gain: 1 });
        expect(L.focusOf(undefined, T)).toEqual({ angle: T.angle, gain: 1 });
        expect(L.focusOf(1, T).angle).toBeCloseTo(T.angle * F.angle, 12);
        expect(L.focusOf(1, T).gain).toBeCloseTo(F.gain, 12);
        // Half way is half way, and it is held to its range.
        expect(L.focusOf(0.5, T).angle).toBeCloseTo(T.angle * (1 + F.angle) / 2, 12);
        expect(L.focusOf(0.5, T).gain).toBeCloseTo((1 + F.gain) / 2, 12);
        expect(L.focusOf(5, T)).toEqual(L.focusOf(1, T));
        expect(L.focusOf(-2, T)).toEqual(L.focusOf(0, T));
        // NARROWER AND STRONGER, both, and neither by a hair: a change a
        // visitor sees on the ground.
        expect(F.angle).toBeLessThan(0.75);
        expect(F.angle).toBeGreaterThan(0.4);
        expect(F.gain).toBeGreaterThan(1.25);
        // A config with none of it is the beam as it was, whatever is asked.
        const { focus, ...plain } = T;
        expect(focus).toBe(F);
        expect(L.focusOf(1, plain)).toEqual({ angle: T.angle, gain: 1 });
    });

    test('BY THE RULE OF LIGHT ITSELF: down its middle it is brighter by the gain, at every distance', () => {
        for (const range of [3, 6, 9, 14]) {
            const wide = beamAt(range, 0, 0);
            expect(wide).toBeGreaterThan(0);
            expect(beamAt(range, 0, 1) / wide).toBeCloseTo(F.gain, 9);
            expect(beamAt(range, 0, 0.5) / wide).toBeCloseTo((1 + F.gain) / 2, 9);
        }
    });

    test('AND WHAT IT HAS LEFT IS DARK: a spot the wide beam held, off to its side, has none of the drawn-in one', () => {
        // Just inside the wide beam's cone, at a range where it holds one.
        const off = T.angle * 0.8;
        expect(off).toBeGreaterThan(T.angle * F.angle);
        expect(beamAt(6, off, 0)).toBeGreaterThan(HOLD);
        expect(beamAt(6, off, 1)).toBe(0);
        // Inside the narrow one, it is still lit.
        expect(beamAt(6, T.angle * F.angle * 0.5, 1)).toBeGreaterThan(HOLD);
        // So of two of them side by side at the edge of the clearing, a
        // hold on one lets the other go: the first is brighter for it and
        // the second is in the dark.
        const a = { x: 0, z: -9, size: C.watch.kinds.tall.size };
        const beside = { x: Math.tan(T.angle * 0.8) * 9, z: -9, size: C.watch.kinds.tall.size };
        const view = { yaw: 0, pitch: 0.12, torch: true, fuel: 0 };
        const wideLit = L.lightFrom({ ...view, focus: 0 }, C);
        const drawnLit = L.lightFrom({ ...view, focus: 1 }, C);
        expect(L.figureLightWith(a, wideLit, C, OPEN)).toBeGreaterThan(HOLD);
        expect(L.figureLightWith(beside, wideLit, C, OPEN)).toBeGreaterThan(HOLD);
        expect(L.figureLightWith(a, drawnLit, C, OPEN)).toBeGreaterThan(L.figureLightWith(a, wideLit, C, OPEN) * 1.3);
        expect(L.figureLightWith(beside, drawnLit, C, OPEN)).toBeLessThan(HOLD);
    });
});
