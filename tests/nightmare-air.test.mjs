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

describe('THE BATS (config `air.bats`, Steve 2026-12-20: "some bats flying around the sky at night")', () => {
    const B = AIR.bats;
    const bats = A.batList(AIR);
    const moments = Array.from({ length: 400 }, (_, i) => i * 0.11);

    test('as many as the config says, each on a ring of its own, the same every visit', () => {
        expect(bats).toHaveLength(B.count);
        expect(A.batList(AIR, B.mobile)).toHaveLength(B.mobile);
        expect(B.mobile).toBeLessThan(B.count);
        expect(A.batList(AIR)).toEqual(bats);
        for (const bat of bats) {
            expect(bat.range).toBeGreaterThanOrEqual(B.range[0]);
            expect(bat.range).toBeLessThanOrEqual(B.range[1]);
            expect(bat.height).toBeGreaterThanOrEqual(B.height[0]);
            expect(bat.height).toBeLessThanOrEqual(B.height[1]);
            expect(bat.speed).toBeGreaterThanOrEqual(B.speed[0]);
            expect(bat.speed).toBeLessThanOrEqual(B.speed[1]);
            expect([-1, 1]).toContain(bat.turn);
        }
        // No two alike, and not all one way round.
        expect(new Set(bats.map((bat) => bat.range.toFixed(3))).size).toBe(B.count);
        expect(new Set(bats.map((bat) => bat.turn)).size).toBe(2);
    });

    test('THEY KEEP TO THE TREETOPS (Steve\'s QA, 2026-12-20: "the bats would stay higher in the air and anything closer to the ground/fire should look more like a moth"): never under the floor, never in a level flashlight for twenty meters round, never in the fire\'s light, and never where a moth is', () => {
        // The most of a full fire's light any of them is ever in.
        let warmest = 0;
        for (const bat of bats) {
            for (const t of moments) {
                const at = A.batAt(bat, t, B);
                const out = Math.hypot(at.x, at.z);
                expect(out).toBeLessThanOrEqual(bat.range * (1 + B.wander) + 1e-9);
                expect(out).toBeGreaterThanOrEqual(bat.range * (1 - B.wander) - 1e-9);
                expect(at.y).toBeGreaterThanOrEqual(B.floor);
                expect(at.y).toBeLessThan(B.height[1] * (1 + B.swoop) + 0.3);
                // THE FLASHLIGHT HELD LEVEL AND TURNED STRAIGHT TO IT, with
                // the fire full: asked of the rule itself, which is what
                // colors one. (The first of them flew through this inside
                // four meters, pale, where a moth had been.)
                const glow = A.batGlow(at, { yaw: Math.atan2(at.x, -at.z), pitch: 0, torch: true, fuel: 1 }, C);
                if (out < 20) expect(glow.beam).toBe(0);
                warmest = Math.max(warmest, glow.fire);
            }
        }
        expect(warmest).toBeLessThan(0.05);
        // The floor is over the top of that beam twenty meters out, with
        // room to spare, and it is not so high that the rule above is idle.
        const beamTop = C.seat.eyeHeight + C.torch.hand.y + Math.tan(C.torch.angle) * 20;
        expect(B.floor).toBeGreaterThan(beamTop + 0.3);
        expect(B.height[0] * (1 - B.swoop) - 0.25).toBeGreaterThanOrEqual(B.floor);
        // The nearest any of them comes is out past the fire's circle with
        // the fire full, measured from the seat.
        expect(B.range[0] * (1 - B.wander)).toBeGreaterThan(Math.hypot(C.fire.at.x, C.fire.at.z) + C.fire.circle.most);
        // WHAT FLIES LOW AND CLOSE IS A MOTH. The highest a moth goes round
        // the fire is far under them, and the farthest one keeps down the
        // beam is far inside them.
        expect(B.floor).toBeGreaterThan(AIR.moths.lift[1] + AIR.moths.flutter + 3);
        expect(B.range[0] * (1 - B.wander)).toBeGreaterThan(AIR.moths.far + 3);
        // And under the tops of the trees: it is among them, not over them.
        expect(B.height[1] * (1 + B.swoop)).toBeLessThan(C.woods.trunk.height[0]);
    });

    test('IT FLIES THE WAY IT IS POINTED, at about its speed, in and out and up and down, and never twice the same way', () => {
        const turn = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
        for (const bat of bats) {
            let low = Infinity;
            let high = -Infinity;
            let near = Infinity;
            let far = -Infinity;
            for (const t of moments) {
                const at = A.batAt(bat, t, B);
                const next = A.batAt(bat, t + 0.001, B);
                // Its heading is the way it is going.
                const going = Math.atan2(next.x - at.x, -(next.z - at.z));
                expect(Math.abs(turn(going, at.heading))).toBeLessThan(0.02);
                const pace = Math.hypot(next.x - at.x, next.z - at.z) / 0.001;
                expect(pace).toBeGreaterThan(bat.speed * 0.5);
                expect(pace).toBeLessThan(bat.speed * 2.2);
                low = Math.min(low, at.y);
                high = Math.max(high, at.y);
                near = Math.min(near, Math.hypot(at.x, at.z));
                far = Math.max(far, Math.hypot(at.x, at.z));
            }
            expect(high - low).toBeGreaterThan(0.5);
            expect(far - near).toBeGreaterThan(bat.range * B.wander);
        }
        // Fast enough to cross a view in a couple of seconds, not a blur.
        expect(B.speed[0]).toBeGreaterThan(3);
        expect(B.speed[1]).toBeLessThan(12);
    });

    test('its wings beat, all the way up and all the way down, several times a second', () => {
        const beat = Array.from({ length: 200 }, (_, i) => A.batAt(bats[0], i / 200, B).flap);
        expect(Math.max(...beat)).toBeGreaterThan(0.98);
        expect(Math.min(...beat)).toBeLessThan(-0.98);
        const ups = beat.filter((flap, i) => i > 0 && flap > 0 && beat[i - 1] <= 0).length;
        expect(Math.abs(ups - B.flap)).toBeLessThanOrEqual(1);
        // And two of them are not in step.
        expect(A.batAt(bats[1], 0.3, B).flap).not.toBeCloseTo(A.batAt(bats[0], 0.3, B).flap, 3);
    });

    test('WHO IS OUT: all of them at night, none in the rain, none by day, and none for a visitor who asks for less motion', () => {
        expect(A.batsOut(7, 1, 0, B)).toBe(7);
        expect(A.batsOut(7, 0.5, 0, B)).toBe(4);
        expect(A.batsOut(7, 0, 0, B)).toBe(0);
        expect(A.batsOut(7, undefined, 0, B)).toBe(0);
        expect(A.batsOut(7, 1, B.rain, B)).toBe(7);
        expect(A.batsOut(7, 1, B.rain + 0.01, B)).toBe(0);
        expect(A.batsOut(7, 1, 0, B, true)).toBe(0);
        expect(A.batsOut(7, 4, 0, B)).toBe(7);
    });

    describe('drawn (airview.js createBats)', () => {
        let THREE;
        let scene;
        let air;
        const dark = { yaw: 0, pitch: 0, torch: false, fuel: 0 };

        beforeAll(async () => {
            THREE = await loadRealThree();
            globalThis.THREE = THREE;
            scene = new THREE.Scene();
            air = createAirView(scene, C);
        });
        afterAll(() => {
            delete globalThis.THREE;
        });

        const placeOf = (mesh, i) => {
            const m = new THREE.Matrix4();
            mesh.getMatrixAt(i, m);
            return new THREE.Vector3().setFromMatrixPosition(m);
        };
        const colorOf = (mesh, i) => {
            const c = new THREE.Color();
            mesh.getColorAt(i, c);
            return c;
        };

        test('ONE DRAW FOR ALL OF THEM, two wings each of four triangles and half a body, and nobody out until the hour says', () => {
            const { mesh } = air.bats;
            expect(mesh.isInstancedMesh).toBe(true);
            expect(mesh.geometry.attributes.position.count / 3).toBe(5);
            expect(air.bats.triangles).toBe(B.count * 10);
            // ITS BODY STANDS IN THE PLANE ITS WINGS MEET IN, so with its
            // wings level a bat seen from the side is not edge on.
            const corners = mesh.geometry.attributes.position;
            const keel = [12, 13, 14].map((i) => [corners.getX(i), corners.getY(i), corners.getZ(i)]);
            for (const corner of keel) expect(corner[0]).toBe(0);
            expect(Math.max(...keel.map((c) => c[1])) - Math.min(...keel.map((c) => c[1]))).toBeCloseTo(B.body, 6);
            // The wing itself is flat.
            for (let i = 0; i < 12; i++) expect(corners.getY(i)).toBe(0);
            expect(mesh.frustumCulled).toBe(false);
            // Seen from over or under.
            expect(mesh.material.side).toBe(THREE.DoubleSide);
            expect(mesh.visible).toBe(false);
            expect(mesh.count).toBe(0);
            expect(air.bats.out()).toBe(0);
            air.update(3, dark, { bats: 1 });
            expect(mesh.visible).toBe(true);
            expect(mesh.count).toBe(B.count * 2);
            // What the page reports is what is drawn.
            expect(air.bats.out()).toBe(B.count);
            air.update(3, dark, { bats: 0.5 });
            expect(mesh.count).toBe(Math.round(B.count * 0.5) * 2);
            expect(air.bats.out()).toBe(Math.round(B.count * 0.5));
            air.update(3, dark, { bats: 1, rain: 0.9 });
            expect(mesh.visible).toBe(false);
            air.update(3, dark, { bats: 1, still: true });
            expect(mesh.visible).toBe(false);
            expect(mesh.count).toBe(0);
            air.update(3, dark);
            expect(mesh.visible).toBe(false);
        });

        test('each is where its flight has it, its two wings together, turned the way it flies, one up as the other is', () => {
            const { mesh, bats: list } = air.bats;
            for (const t of [0.4, 2.2, 9.9]) {
                air.update(t, dark, { bats: 1 });
                list.forEach((bat, i) => {
                    const at = A.batAt(bat, t, B);
                    for (const side of [0, 1]) {
                        const p = placeOf(mesh, i * 2 + side);
                        expect(p.x).toBeCloseTo(at.x, 5);
                        expect(p.y).toBeCloseTo(at.y, 5);
                        expect(p.z).toBeCloseTo(at.z, 5);
                    }
                    // A wing's tip: out to its own side, across the way it
                    // flies, and both up or both down.
                    const tips = [0, 1].map((side) => {
                        const m = new THREE.Matrix4();
                        mesh.getMatrixAt(i * 2 + side, m);
                        return new THREE.Vector3(B.span, 0, 0).applyMatrix4(m).sub(new THREE.Vector3(at.x, at.y, at.z));
                    });
                    const along = new THREE.Vector3(Math.sin(at.heading), 0, -Math.cos(at.heading));
                    for (const tip of tips) {
                        expect(tip.length()).toBeCloseTo(B.span, 5);
                        expect(Math.abs(tip.dot(along))).toBeLessThan(1e-5);
                        expect(tip.y).toBeCloseTo(Math.sin(at.flap * B.beat) * B.span, 5);
                    }
                    // To either side of it.
                    expect(tips[0].x * tips[1].x + tips[0].z * tips[1].z).toBeLessThan(0);
                });
            }
        });

        test('EACH IS THE COLOR OF THE LIGHT WHERE IT FLIES, whichever way its wings are: `night` with none on it, a dark brown in the flashlight for as long as it is there, and every one of them lit by a stroke of lightning', () => {
            const { mesh, bats: list } = air.bats;
            // Unlit by the scene: a flat wing catches a level flashlight
            // at a grazing angle, and would be a sixth as bright as a trunk.
            expect(mesh.material.isMeshBasicMaterial).toBe(true);
            expect(mesh.material.side).toBe(THREE.DoubleSide);
            const t = 5.3;
            air.update(t, dark, { bats: 1 });
            const unlit = new THREE.Color(B.night);
            for (let i = 0; i < mesh.count; i++) expect(colorOf(mesh, i).getHex()).toBe(unlit.getHex());
            // The flashlight turned onto the first of them.
            const at = A.batAt(list[0], t, B);
            const aimed = {
                yaw: Math.atan2(at.x, -at.z), pitch: Math.atan2(at.y - C.seat.eyeHeight, Math.hypot(at.x, at.z)), torch: true, fuel: 0
            };
            air.update(t, aimed, { bats: 1 });
            const lit = colorOf(mesh, 0);
            const glow = A.batGlow(at, aimed, C);
            expect(glow.beam).toBeGreaterThan(0.3);
            // The lamp's own color, as much of it as a brown thing gives back.
            const made = new THREE.Color(B.color);
            const torch = new THREE.Color(C.torch.color);
            for (const part of ['r', 'g', 'b']) expect(lit[part]).toBeCloseTo(Math.min(1, unlit[part] + torch[part] * made[part] * glow.beam), 5);
            // Plainly lit: many times what it is with no light on it.
            expect(lit.r).toBeGreaterThan(unlit.r * 6);
            // A DARK BROWN, AND NOT A PALE THING, with all the light on it
            // that there is (Steve's QA, 2026-12-20: "now they look like
            // white/light-colored bats". They were a tan that gave back
            // 0.43 of the flashlight, and are a brown that gives back a
            // quarter of that.)
            expect(unlit.r + torch.r * made.r).toBeLessThan(0.15);
            expect(lit.r).toBeLessThan(0.15);
            expect(lit.r).toBeGreaterThan(lit.b);
            // Both of its wings, and nobody else unless it is in the beam too.
            expect(colorOf(mesh, 1).getHex()).toBe(lit.getHex());
            const others = [];
            for (let i = 1; i < list.length; i++) others.push(colorOf(mesh, i * 2).r);
            expect(Math.min(...others)).toBeCloseTo(unlit.r, 6);
            // BY THE LIGHT THAT IS ON IT, which is not dust's rule: the
            // dust shows only close in, in light far stronger than reaches
            // where a bat flies, and by that rule this one would be all
            // but dark.
            expect(A.dustGlow(at, aimed, C)).toBeLessThan(glow.beam / 4);
            // The switch off, it is dark again. Low over a full fire it is
            // the fire's color, and under a flare the flare's.
            expect(A.batGlow(at, { ...aimed, torch: false }, C)).toEqual({ beam: 0, fire: 0, flare: 0, sky: 0 });
            const over = A.batGlow({ x: C.fire.at.x, y: B.floor, z: C.fire.at.z }, { ...dark, fuel: 1 }, C);
            expect(over.fire).toBeGreaterThan(0.1);
            expect(over).toMatchObject({ beam: 0, flare: 0, sky: 0 });
            const flared = A.batGlow(at, { ...dark, flare: 1 }, C);
            // (A flare is a great deal of light: all of them are fully lit by it.)
            expect(flared.flare).toBeGreaterThan(0.5);
            expect(flared).toMatchObject({ beam: 0, fire: 0, sky: 0 });
            expect(A.batGlow(at, { ...dark, flare: 0 }, C).flare).toBe(0);
            expect(A.batGlow(at, { ...dark, flare: 0.001 }, C).flare).toBeLessThan(flared.flare);
            // A STROKE OF LIGHTNING SHOWS EVERY ONE OF THEM AT ONCE, in its
            // own cold color, wherever it is.
            air.update(t, { ...dark, sky: C.flash.level }, { bats: 1 });
            const flash = new THREE.Color(C.flash.color);
            for (let i = 0; i < mesh.count; i++) {
                const one = colorOf(mesh, i);
                expect(one.r).toBeGreaterThan(unlit.r * 6);
                expect(one.b / one.r).toBeCloseTo((unlit.b + flash.b * made.b) / (unlit.r + flash.r * made.r), 4);
            }
            // Never brighter than a lamp is, with every lamp on it at once.
            air.update(t, { ...aimed, fuel: 1, flare: 1, sky: 99 }, { bats: 1 });
            for (let i = 0; i < mesh.count; i++) {
                const one = colorOf(mesh, i);
                expect(Math.max(one.r, one.g, one.b)).toBeLessThanOrEqual(1);
            }
        });

        test('WITH NO LAMP ON IT IT CAN STILL BE MADE OUT: a little paler than the night\'s sky at its palest, and darker than dusk\'s, where it is a shape against the last of the light', () => {
            const luminance = (hex) => {
                const c = new THREE.Color(hex);
                return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
            };
            const night = Math.max(luminance(C.night.sky.zenith), luminance(C.night.sky.horizon));
            // (The first of them were black, on a sky that is very nearly
            // black: a still of the night found none of them.)
            expect(luminance(B.night)).toBeGreaterThan(night * 1.5);
            expect(luminance(B.night)).toBeLessThan(night * 4);
            // At dusk the sky overhead is the night's, times dusk's gain.
            expect(luminance(B.night)).toBeLessThan(luminance(C.night.sky.zenith) * C.night.dusk.sky * 0.5);
            // What it is made of gives back little of the light on it, a
            // dark thing, and yet enough to be found by a flashlight turned
            // up to it. And it is warm: more red in it than blue.
            const made = new THREE.Color(B.color);
            expect(luminance(B.color)).toBeLessThan(0.12);
            expect(luminance(B.color)).toBeGreaterThan(0.04);
            expect(made.r).toBeGreaterThan(made.b * 1.3);
        });

        test('HIGH AS THEY ARE, THERE ARE ENOUGH OF THEM IN THE PICTURE TO BE SEEN: two or more in an ordinary level view at most moments, under its top edge, and each big enough to be a shape', () => {
            // In a quarter of the whole circle, over a long while, and no
            // higher than the top of a view held level (a little inside
            // half of the lens's `wideFov`).
            const top = (C.lens.wideFov / 2 - 2) * DEG;
            let seen = 0;
            let frames = 0;
            for (let t = 0; t < 120; t += 0.25) {
                frames += 1;
                seen += air.bats.bats.filter((bat) => {
                    const at = A.batAt(bat, t, B);
                    const up = Math.atan2(at.y - C.seat.eyeHeight, Math.hypot(at.x, at.z));
                    return Math.abs(Math.atan2(at.x, -at.z)) < Math.PI / 4 && up < top;
                }).length;
            }
            expect(seen / frames).toBeGreaterThan(1.8);
            // And one is big enough to be a shape at the middle of where
            // they fly: more than two degrees across, both wings.
            expect(Math.atan2(B.span * 2, (B.range[0] + B.range[1]) / 2) / DEG).toBeGreaterThan(2);
        });
    });
});
