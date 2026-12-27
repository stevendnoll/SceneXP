// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The rule of light (www/nightmare/js/light.js, specs/nightmare PLANNING 4).
 *
 * What moves only in the dark, and what moves only in the light, is decided by
 * how much light is on it, and a visitor has to be able to see who has light on
 * them. So the rule is only right if it is the picture: the light at a point
 * worked out here must be the light three.js shades that point with. This suite
 * holds the rule's two formulas to three.js's own shader text, and then holds
 * what follows from them: the fire's light, where the beam reaches and from
 * where, and how the hand leans it.
 *
 * Whether the real lights in the scene agree with this rule is
 * tests/nightmare-stage, which builds them and reads them back. What stands in
 * the way of a light, and who is lit by it, is tests/nightmare-walk.
 */
import { readFile } from 'node:fs/promises';

const { NIGHTMARE_CONFIG } = await import('../www/nightmare/js/config.js');
const L = await import('../www/nightmare/js/light.js');
const { walkRules } = await import('../www/nightmare/js/walkground.js');

const C = walkRules(NIGHTMARE_CONFIG);
const DEG = Math.PI / 180;
const THREE_SOURCE = new URL('../www/lib/three/r186/three.module.js', import.meta.url);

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
    const { most } = C.fire.circle;

    test('at the edge of its circle it is the holding level, by as much more as a hearth in a room gives', () => {
        for (const fuel of [1, 0.7, 0.4, 0.15]) {
            const radius = most * fuel ** C.fire.circle.curve;
            for (const dir of [[1, 0, 0], [0, 0, 1], [-1, 0, -1], [0.3, 0.6, -0.4]]) {
                expect(L.fireAt(fromFire(radius, dir), fuel, C)).toBeCloseTo(C.light.hold * C.fire.gain, 9);
            }
        }
        expect(C.fire.gain).toBeGreaterThan(1);
    });

    test('a dead one is no light at all, and more fuel is more light everywhere', () => {
        expect(L.fireIntensity(0, C)).toBe(0);
        expect(L.fireAt({ x: 0, y: 0.4, z: -1.7 }, 0, C)).toBe(0);
        const spot = { x: C.fire.at.x + 1, y: 1.6, z: C.fire.at.z + 1 };
        let last = 0;
        for (let fuel = 0.05; fuel <= 1.0001; fuel += 0.05) {
            expect(L.fireAt(spot, fuel, C)).toBeGreaterThan(last);
            last = L.fireAt(spot, fuel, C);
        }
        // Past its cutoff there is none, however well it is fed.
        expect(L.fireAt(fromFire(C.fire.cutoff, [1, 0, 0]), 1, C)).toBe(0);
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
            }
        }
    });

    test('IT IS LEANED ONTO A THING THAT IS CLOSE: up and to the left, more the nearer it is, and exactly onto it', () => {
        const H = C.torch.hand;
        const near = L.beamOnto(0.9, C);
        const far = L.beamOnto(8, C);
        // The hand is to the right of the eye and below it.
        expect(H.x).toBeGreaterThan(0);
        expect(H.y).toBeLessThan(0);
        expect(near.x).toBeLessThan(0);
        expect(near.y).toBeGreaterThan(0);
        expect(Math.abs(near.x)).toBeGreaterThan(Math.abs(far.x) * 5);
        expect(near.y).toBeGreaterThan(far.y * 5);
        // Far off there is next to nothing to lean.
        expect(Math.hypot(far.x, far.y)).toBeLessThan(3 * DEG);
        // A ray from the hand, leaned so, passes through the point straight
        // ahead of the eye.
        for (const distance of [0.7, 0.96, 1.6, 2.6]) {
            const lean = L.beamOnto(distance, C);
            const out = distance + H.z;
            expect(H.x + Math.tan(lean.x) * out).toBeCloseTo(0, 9);
            expect(H.y + Math.tan(lean.y) * out).toBeCloseTo(0, 9);
        }
        // Nothing is asked of a thing at no distance at all.
        expect(Number.isFinite(L.beamOnto(0, C).x)).toBe(true);
    });
});

describe('a color on the screen, as the light has it', () => {
    test('one channel of it, linear: nothing at none, all of it at 255, and three.js\'s own curve between', () => {
        expect(L.toLinear(0)).toBe(0);
        expect(L.toLinear(255)).toBeCloseTo(1, 12);
        expect(L.toLinear(10)).toBeCloseTo(10 / 255 / 12.92, 12);
        expect(L.toLinear(187.5)).toBeCloseTo(0.5, 2);
        expect(L.toLinear(300)).toBe(L.toLinear(255));
    });
});
