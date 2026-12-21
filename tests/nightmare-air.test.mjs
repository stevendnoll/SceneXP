// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * What hangs in the air (www/nightmare/js/air.js) and how it is drawn
 * (www/nightmare/js/airview.js).
 *
 * The dust is what makes the flashlight a beam, and its one promise is that
 * it is honest: a mote glows by the rule's own light from the beam where it
 * is, so the air shows the visitor where the beam is, and a mote behind a
 * trunk the beam cannot pass is dark. The rest is that the dust stays in
 * the world while the beam sweeps through it, that it shows in the beam and
 * nowhere else, that the moths come to the light and take its color, and
 * that a visitor who asks for less motion gets still air and no moths.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const A = await import('../www/nightmare/js/air.js');
const L = await import('../www/nightmare/js/light.js');
const { createAirView } = await import('../www/nightmare/js/airview.js');

const DEG = Math.PI / 180;
const AIR = C.air;
const view = (yaw = 0, pitch = 0, extra = {}) => ({ yaw: yaw * DEG, pitch: pitch * DEG, fuel: 0, ...extra });
/** A point `d` meters down the beam's axis. */
const downBeam = (d, v) => {
    const from = L.torchPlace(v.yaw, v.pitch, C);
    const axis = L.aimDirection(v.yaw, v.pitch);
    return { x: from.x + axis.x * d, y: from.y + axis.y * d, z: from.z + axis.z * d };
};

describe('the dust', () => {
    const spots = A.dustSpots(AIR, AIR.dust.count);

    test('the same seed hangs the same dust', () => {
        expect(A.dustSpots(AIR, AIR.dust.count)).toEqual(spots);
        expect(A.dustSpots(AIR, AIR.dust.count, AIR.seed + 1)).not.toEqual(spots);
        expect(A.dustSpots(AIR, 12)).toHaveLength(12);
    });

    test('it hangs in a shell round the seat, off the ground and under the branches', () => {
        for (const spot of spots) {
            const range = Math.hypot(spot.x, spot.z);
            expect(range).toBeGreaterThanOrEqual(AIR.dust.from - 1e-9);
            expect(range).toBeLessThanOrEqual(AIR.dust.to + 1e-9);
            expect(spot.y).toBeGreaterThan(0.1);
            expect(spot.y).toBeLessThanOrEqual(AIR.dust.height);
        }
        // Nothing in the visitor's face.
        expect(AIR.dust.from).toBeGreaterThan(1);
    });

    test('it is all round the seat and at every distance, not in a clump', () => {
        const quarters = [0, 0, 0, 0];
        let near = 0;
        for (const spot of spots) {
            quarters[(spot.x >= 0 ? 0 : 1) + (spot.z >= 0 ? 0 : 2)] += 1;
            if (Math.hypot(spot.x, spot.z) < (AIR.dust.from + AIR.dust.to) / 2) near += 1;
        }
        for (const count of quarters) expect(count).toBeGreaterThan(spots.length * 0.15);
        // Even over the ground: the inner half by distance is the smaller
        // ground, so it holds fewer than half.
        expect(near).toBeLessThan(spots.length * 0.45);
        expect(near).toBeGreaterThan(spots.length * 0.1);
    });

    test('a mote drifts about its own spot and never leaves it', () => {
        const spot = spots[3];
        let moved = 0;
        for (let t = 0; t < 120; t += 0.37) {
            const at = A.dustAt(spot, t, AIR);
            const off = Math.hypot(at.x - spot.x, at.y - spot.y, at.z - spot.z);
            expect(off).toBeLessThanOrEqual(AIR.dust.drift * 1.6);
            moved = Math.max(moved, off);
        }
        expect(moved).toBeGreaterThan(AIR.dust.drift * 0.8);
        // Slowly: over one frame it has hardly moved.
        const a = A.dustAt(spot, 10, AIR);
        const b = A.dustAt(spot, 10 + 1 / 60, AIR);
        expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThan(0.005);
    });

    test('for a visitor who asks for less motion it hangs still', () => {
        const spot = spots[9];
        expect(A.dustAt(spot, 3, AIR, true)).toEqual({ x: spot.x, y: spot.y, z: spot.z });
        expect(A.dustAt(spot, 77, AIR, true)).toEqual(A.dustAt(spot, 3, AIR, true));
    });

    test('THE DUST IS IN THE WORLD: where the view points does not move it', () => {
        // dustAt takes no view at all, and the same mote is in the same
        // place whichever way the flashlight is turned.
        expect(A.dustAt.length).toBeLessThanOrEqual(4);
        const here = A.dustAt(spots[0], 5, AIR);
        expect(A.dustAt(spots[0], 5, AIR)).toEqual(here);
    });
});

describe('the moths', () => {
    const moths = A.mothList(AIR);

    test('a few keep to the beam and a few to the fire', () => {
        expect(moths.filter((moth) => moth.kind === 'beam')).toHaveLength(AIR.moths.beam);
        expect(moths.filter((moth) => moth.kind === 'fire')).toHaveLength(AIR.moths.fire);
        expect(A.mothList(AIR)).toEqual(moths);
        expect(moths.length).toBeLessThan(15);
    });

    test('a beam moth goes where the flashlight goes, and stays in its light', () => {
        const moth = moths.find((one) => one.kind === 'beam');
        for (const [yaw, pitch] of [[0, 0], [90, 5], [-150, -10], [30, 35]]) {
            const v = view(yaw, pitch);
            for (let t = 0; t < 8; t += 0.21) {
                const at = A.mothAt(moth, t, v, C);
                const from = L.torchPlace(v.yaw, v.pitch, C);
                const out = Math.hypot(at.x - from.x, at.y - from.y, at.z - from.z);
                expect(out).toBeGreaterThan(AIR.moths.near - AIR.moths.flutter * 2);
                expect(out).toBeLessThan(AIR.moths.far + AIR.moths.flutter * 2);
                expect(at.y).toBeGreaterThanOrEqual(0.1);
            }
        }
        // Turn the view and the moth has gone with it.
        const ahead = A.mothAt(moth, 1, view(0, 0), C);
        const right = A.mothAt(moth, 1, view(90, 0), C);
        expect(ahead.z).toBeLessThan(-0.5);
        expect(right.x).toBeGreaterThan(0.5);
    });

    test('most of the time a beam moth is lit, since the light is where it wants to be', () => {
        const v = view(20, 2);
        let lit = 0;
        let all = 0;
        for (const moth of moths.filter((one) => one.kind === 'beam')) {
            for (let t = 0; t < 20; t += 0.13) {
                all += 1;
                if (A.mothGlow(A.mothAt(moth, t, v, C), v, C).beam > 0) lit += 1;
            }
        }
        expect(lit / all).toBeGreaterThan(0.6);
    });

    test('a fire moth circles the fire, whatever the view', () => {
        const moth = moths.find((one) => one.kind === 'fire');
        for (let t = 0; t < 30; t += 0.4) {
            const at = A.mothAt(moth, t, view(123, -20), C);
            const out = Math.hypot(at.x - C.fire.at.x, at.z - C.fire.at.z);
            expect(out).toBeGreaterThan(AIR.moths.orbit[0] - AIR.moths.flutter);
            expect(out).toBeLessThan(AIR.moths.orbit[1] + AIR.moths.flutter);
            expect(at.y).toBeGreaterThan(0.2);
            expect(A.mothAt(moth, t, view(0, 0), C)).toEqual(at);
        }
    });

    test('a moth darts: it is never where it was a moment ago', () => {
        const moth = moths[0];
        const v = view(0, 0);
        const a = A.mothAt(moth, 2, v, C);
        const b = A.mothAt(moth, 2.1, v, C);
        expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeGreaterThan(0.02);
    });
});

describe('lit by the rule', () => {
    test('dust shows only in strong light, and is as bright as it gets in the strongest', () => {
        const { from, full } = AIR.glow;
        expect(A.glowOf(0, AIR)).toBe(0);
        expect(A.glowOf(from, AIR)).toBe(0);
        expect(A.glowOf((from + full) / 2, AIR)).toBeCloseTo(0.5, 12);
        expect(A.glowOf(full, AIR)).toBe(1);
        expect(A.glowOf(full * 9, AIR)).toBe(1);
        expect(A.glowOf(-1, AIR)).toBe(0);
        // WHERE THE DUST GLOWS A FIGURE WOULD BE HELD: it first shows in
        // light well over the holding level, never under it.
        expect(from).toBeGreaterThan(C.light.hold * 2);
    });

    test('the far end of the beam holds a figure without a mote showing in it', () => {
        const v = view(0, 0);
        const far = downBeam(L.holdRange(C) - 2, v);
        expect(L.held(L.lightAt(far, v, C), C)).toBe(true);
        expect(A.dustGlow(far, v, C)).toBe(0);
        // And the dust reaches no farther than it could ever show.
        expect(C.torch.intensity / AIR.dust.to).toBeGreaterThan(AIR.glow.from * 0.9);
    });

    test('a mote in the beam glows by exactly the beam\'s light the rule says is there', () => {
        const v = view(40, 3);
        for (const d of [1.5, 3, 6, 8]) {
            const at = downBeam(d, v);
            expect(A.dustGlow(at, v, C)).toBeCloseTo(A.glowOf(L.beamAt(at, v, C), AIR), 12);
            expect(A.dustGlow(at, v, C)).toBeGreaterThan(0);
        }
        // Brighter near the hand than far down the beam.
        expect(A.dustGlow(downBeam(2, v), v, C)).toBeGreaterThan(A.dustGlow(downBeam(12, v), v, C));
    });

    test('a mote out of the beam is dark, and so is all of it with the flashlight off', () => {
        const v = view(0, 0);
        expect(A.dustGlow({ x: 6, y: 1.5, z: 0 }, v, C)).toBe(0);
        expect(A.dustGlow({ x: 0, y: 1.5, z: 6 }, v, C)).toBe(0);
        expect(A.dustGlow(downBeam(3, v), v, C)).toBeGreaterThan(0);
        expect(A.dustGlow(downBeam(3, v), { ...v, torch: false }, C)).toBe(0);
    });

    test('a mote behind a trunk the beam cannot pass is dark, and lit again with the cover off', () => {
        const v = view(0, 0);
        const at = downBeam(7, v);
        const from = L.torchPlace(v.yaw, v.pitch, C);
        const trunk = { x: (from.x + at.x) / 2, z: (from.z + at.z) / 2, radius: 0.3 };
        const woods = { trunks: [trunk], tent: null };
        expect(A.dustGlow(at, v, C)).toBeGreaterThan(0);
        expect(A.dustGlow(at, v, C, woods)).toBe(0);
        const bare = { ...C, torch: { ...C.torch, cover: false } };
        expect(A.dustGlow(at, v, bare, woods)).toBe(A.dustGlow(at, v, C));
    });

    test('DUST SHOWS IN THE BEAM AND NOWHERE ELSE: not by the fire, a flare or lightning', () => {
        // Right beside a full fire, with the beam pointing away.
        const beside = { x: 0.5, y: 1, z: -2.4 };
        const away = view(180, 0, { fuel: 1, flare: true, sky: C.flash.level });
        expect(L.lightAt(beside, away, C)).toBeGreaterThan(AIR.glow.full);
        expect(A.dustGlow(beside, away, C)).toBe(0);
    });

    test('a moth is lit by the beam and by the fire, each told apart', () => {
        const beside = { x: 0.5, y: 1, z: -2.4 };
        const away = view(180, 0, { fuel: 1 });
        expect(A.mothGlow(beside, away, C)).toEqual({ beam: 0, fire: 1 });
        expect(A.mothGlow(beside, { ...away, fuel: 0 }, C)).toEqual({ beam: 0, fire: 0 });
        const v = view(0, 0);
        const inBeam = downBeam(3, v);
        expect(A.mothGlow(inBeam, v, C).beam).toBeCloseTo(A.dustGlow(inBeam, v, C), 12);
        expect(A.mothGlow(inBeam, v, C).fire).toBe(0);
        // A gust that dips the fire dims the moths at it.
        // (Where the fire's glow is part way up: two meters off, now that
        // its circle is six and a half meters and not ten.)
        const edge = { x: 0, y: 0.5, z: C.fire.at.z - 2.2 };
        expect(A.mothGlow(edge, away, C).fire).toBeGreaterThan(0.1);
        expect(A.mothGlow(edge, away, C).fire).toBeLessThan(0.9);
        expect(A.mothGlow(edge, { ...away, dip: 0.3 }, C).fire).toBeLessThan(A.mothGlow(edge, away, C).fire);
    });
});

describe('drawn', () => {
    let THREE;
    let scene;
    let air;

    beforeAll(async () => {
        THREE = await loadRealThree();
        globalThis.THREE = THREE;
        scene = new THREE.Scene();
        air = createAirView(scene, C);
    });
    afterAll(() => {
        delete globalThis.THREE;
    });

    test('two draws: the dust, and the moths a little larger', () => {
        expect(air.group.parent).toBe(scene);
        expect(air.group.children).toHaveLength(2);
        expect(air.dust.points.isPoints).toBe(true);
        expect(air.moths.points.isPoints).toBe(true);
        expect(air.dust.points.geometry.attributes.position.count).toBe(AIR.dust.count);
        expect(air.moths.points.geometry.attributes.position.count).toBe(AIR.moths.beam + AIR.moths.fire);
        expect(air.count).toBe(AIR.dust.count + AIR.moths.beam + AIR.moths.fire);
        expect(air.moths.points.material.size).toBeGreaterThan(air.dust.points.material.size);
        // A phone gets fewer.
        const phone = createAirView(new THREE.Scene(), C, { mobile: true });
        expect(phone.dust.points.geometry.attributes.position.count).toBe(AIR.dust.mobile);
        expect(AIR.dust.mobile).toBeLessThan(AIR.dust.count);
    });

    test('a point adds its glow to the frame and nothing else: unlit, never written to depth, never culled', () => {
        for (const set of [air.dust, air.moths]) {
            const material = set.points.material;
            expect(material.isPointsMaterial).toBe(true);
            expect(material.vertexColors).toBe(true);
            expect(material.blending).toBe(THREE.AdditiveBlending);
            expect(material.depthWrite).toBe(false);
            expect(material.sizeAttenuation).toBe(true);
            // It takes the night's fade, like everything else.
            expect(material.fog).toBe(true);
            expect(set.points.frustumCulled).toBe(false);
        }
    });

    test('each frame every mote is put where it is and colored by the light there', () => {
        const state = view(25, 0, { fuel: 0.8 });
        const lit = air.update(4.2, state);
        const spots = A.dustSpots(AIR, AIR.dust.count);
        // A mote in the beam is the beam's color.
        const tint = new THREE.Color(C.torch.color);
        let seen = 0;
        spots.forEach((spot, i) => {
            const at = A.dustAt(spot, 4.2, AIR);
            const glow = A.dustGlow(at, state, C);
            expect(air.dust.position[i * 3]).toBeCloseTo(at.x, 5);
            expect(air.dust.position[i * 3 + 1]).toBeCloseTo(at.y, 5);
            expect(air.dust.position[i * 3 + 2]).toBeCloseTo(at.z, 5);
            expect(air.dust.color[i * 3]).toBeCloseTo(tint.r * glow, 5);
            expect(air.dust.color[i * 3 + 2]).toBeCloseTo(tint.b * glow, 5);
            if (glow > 0) seen += 1;
        });
        // A little of it is lit and nearly all of it is not: it shows
        // where the beam is, with the fire burning beside it.
        expect(seen).toBeGreaterThan(3);
        expect(seen).toBeLessThan(spots.length * 0.1);
        expect(lit).toBeGreaterThanOrEqual(seen);
        expect(air.moths.points.visible).toBe(true);
    });

    test('with the beam swung away the same dust goes dark and other dust lights', () => {
        const litAt = (yaw) => {
            air.update(1, view(yaw, 0));
            const lit = new Set();
            for (let i = 0; i < AIR.dust.count; i++) if (air.dust.color[i * 3] > 0) lit.add(i);
            return lit;
        };
        const ahead = litAt(0);
        const behind = litAt(180);
        expect(ahead.size).toBeGreaterThan(0);
        expect(behind.size).toBeGreaterThan(0);
        for (const i of ahead) expect(behind.has(i)).toBe(false);
    });

    test('with the flashlight off and the fire dead the air is dark', () => {
        expect(air.update(1, view(0, 0, { torch: false }))).toBe(0);
        for (let i = 0; i < air.dust.color.length; i++) expect(air.dust.color[i]).toBe(0);
        for (let i = 0; i < air.moths.color.length; i++) expect(air.moths.color[i]).toBe(0);
    });

    test('with the flashlight off and a low fire, the dust is dark and the fire\'s moths are its color', () => {
        // Looking away from the fire, so the beam's own moths are behind
        // the seat and out of a low fire's reach.
        const lit = air.update(1, view(180, 0, { torch: false, fuel: 0.3 }));
        for (let i = 0; i < air.dust.color.length; i++) expect(air.dust.color[i]).toBe(0);
        expect(lit).toBe(AIR.moths.fire);
        const warm = new THREE.Color(C.fire.color);
        // The fire's moths come after the beam's.
        for (let i = AIR.moths.beam; i < AIR.moths.beam + AIR.moths.fire; i++) {
            const [r, g, b] = [air.moths.color[i * 3], air.moths.color[i * 3 + 1], air.moths.color[i * 3 + 2]];
            expect(r).toBeGreaterThan(0);
            // Orange: far more red than blue, in the fire's own proportion.
            expect(b / r).toBeCloseTo(warm.b / warm.r, 4);
            // And paler than the dust would be: never at full strength.
            expect(r).toBeLessThanOrEqual(warm.r * AIR.moths.glow + 1e-6);
        }
        for (let i = 0; i < AIR.moths.beam * 3; i++) expect(air.moths.color[i]).toBe(0);
    });

    test('what the woods hide from the beam is dark in the air too', () => {
        const state = view(0, 0);
        const open = createAirView(new THREE.Scene(), C);
        const from = L.torchPlace(0, 0, C);
        // A wall of trunks just in front of the hand.
        const trunks = [];
        for (let x = -3; x <= 3; x += 0.3) trunks.push({ x: from.x + x, z: from.z - 0.8, radius: 0.25 });
        const walled = createAirView(new THREE.Scene(), C, { woods: { trunks, tent: null } });
        expect(open.update(1, state, { still: true })).toBeGreaterThan(0);
        expect(walled.update(1, state, { still: true })).toBe(0);
    });

    test('for a visitor who asks for less motion the dust is still and the moths are away', () => {
        air.update(3, view(0, 0), { still: true });
        const first = Array.from(air.dust.position);
        air.update(40, view(0, 0), { still: true });
        expect(Array.from(air.dust.position)).toEqual(first);
        expect(air.moths.points.visible).toBe(false);
        air.update(41, view(0, 0));
        expect(air.moths.points.visible).toBe(true);
    });
});
