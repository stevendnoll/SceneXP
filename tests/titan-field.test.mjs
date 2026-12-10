// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The battlefield as numbers (www/titan/js/field.js): the fog's curve, the
 * stages of a titan's arrival, and the lanes.
 *
 * The rules will decide what a visitor has been shown from `visibility` and
 * `stageAt`, so the first job here is to hold those to what three.js really
 * draws. Two things about three's fog were not what the plan assumed, and
 * both are pinned below so they cannot drift back:
 *
 *   - "linear" fog is a smoothstep, not a straight line;
 *   - it is measured along the camera's axis, not from the eye, so a titan
 *     would fade in and out as the gun turned. stage.js `patchFog` swaps
 *     that line, and fails loudly if a three.js upgrade rewords it.
 */
import { loadRealThree } from './helpers/real-three.mjs';
import { installThree, uninstallAll } from './helpers/three-stub.mjs';

const { TITAN_CONFIG: SHIPPED } = await import('../www/titan/js/config.js');
// THE GAME SHIPS WITH ITS FOG OFF (Steve, 2026-11-24), and the fog is kept:
// `?fog=on` shows it, and the stages of a titan's arrival are still named by
// its distances. So this suite, which is about what the fog does, turns it
// on. What ships is held at the foot of the file.
const CONFIG = { ...SHIPPED, fog: { ...SHIPPED.fog, on: true } };
const {
    smoothstep, visibility, fogAt, seamVisibility, STAGES, stageAt, pointAt, bearingOf, rangeOf,
    buildLanes, laneById, lanePoint, walkedAtRange, laneFor, aimRay, groundAt
} = await import('../www/titan/js/field.js');
const { patchFog, bankFactor } = await import('../www/titan/js/stage.js');
const { buildOf } = await import('../www/titan/js/rig.js');
const { ruined } = await import('../www/titan/js/skyline.js');

const DEG = Math.PI / 180;

describe('the fog curve', () => {
    test('smoothstep is GLSL\'s: 0 below, 1 above, a half in the middle, and eased', () => {
        expect(smoothstep(100, 600, 50)).toBe(0);
        expect(smoothstep(100, 600, 700)).toBe(1);
        expect(smoothstep(100, 600, 350)).toBeCloseTo(0.5, 12);
        // A quarter of the way is well under a quarter done: it is not a line.
        expect(smoothstep(100, 600, 225)).toBeCloseTo(0.15625, 12);
        expect(smoothstep(5, 5, 4)).toBe(0);
        expect(smoothstep(5, 5, 6)).toBe(1);
    });

    test('visibility is what is left: clear inside near, gone at far, never rising', () => {
        const fog = { near: 100, far: 600 };
        expect(visibility(0, fog)).toBe(1);
        expect(visibility(100, fog)).toBe(1);
        expect(visibility(225, fog)).toBeCloseTo(0.84375, 12);
        expect(visibility(600, fog)).toBe(0);
        expect(visibility(5000, fog)).toBe(0);
        let last = 1;
        for (let d = 0; d <= 700; d += 5) {
            const v = visibility(d, CONFIG.fog);
            expect(v).toBeLessThanOrEqual(last + 1e-12);
            last = v;
        }
    });

    test('IT IS THE FORMULA THREE DRAWS WITH, and three still words it this way', async () => {
        const THREE = await loadRealThree();
        // The fragment half: a smoothstep between the fog's two distances,
        // mixed toward the fog's color. field.js mirrors exactly this.
        expect(THREE.ShaderChunk.fog_fragment).toContain('float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );');
        expect(THREE.ShaderChunk.fog_fragment).toContain('mix( gl_FragColor.rgb, fogColor, fogFactor )');
        // And the fog is still the last thing in a lit material's shader,
        // after tone mapping and the output encode, which is why this scene
        // uses no tone mapping.
        const lambert = THREE.ShaderLib.lambert.fragmentShader;
        expect(lambert.indexOf('#include <tonemapping_fragment>')).toBeGreaterThan(-1);
        expect(lambert.indexOf('#include <fog_fragment>')).toBeGreaterThan(lambert.indexOf('#include <colorspace_fragment>'));
        expect(lambert.indexOf('#include <colorspace_fragment>')).toBeGreaterThan(lambert.indexOf('#include <tonemapping_fragment>'));
    });
});

describe('THE FOG IS A BANK, NOT A WALL (Steve\'s QA of E1: the fog hid the whole city)', () => {
    const FOG = CONFIG.fog;
    const B = FOG.bank;

    test('INSIDE THE BANK IT IS THE FOG AS IT ALWAYS WAS: at any distance, up to the bank\'s top', () => {
        for (const distance of [0, 90, 150, 380, 520, 600, 700, 1500]) {
            for (const height of [0, 13, 60, 100, B.top[0]]) {
                expect(fogAt(distance, height, FOG)).toBeCloseTo(1 - visibility(distance, FOG), 12);
            }
        }
    });

    test('EVERY WALKER IS IN IT, HEAD AND ALL: the titan every number in the game is tuned on is fogged exactly as before', () => {
        const walker = buildOf('walker', CONFIG.titans);
        expect(walker.height).toBeLessThanOrEqual(B.top[0]);
        expect(B.top[0] - walker.height).toBeLessThan(15);
        // So at the moment it is released it is all fog, and at the moment
        // it has emerged it is as visible as the plan's table says.
        expect(fogAt(CONFIG.stages.release, walker.height, FOG)).toBe(1);
        expect(fogAt(CONFIG.stages.silhouette, walker.height, FOG)).toBe(1);
        expect(1 - fogAt(CONFIG.stages.emerged, walker.height, FOG)).toBeCloseTo(0.41, 2);
    });

    test('ABOVE THE BANK THERE IS ONLY HAZE: thin, reaching far, and never thicker than the bank at the same distance', () => {
        const above = B.top[1] + 50;
        for (const distance of [100, 250, 400, 600, 1000, 1500, 2300, 4000]) {
            const haze = fogAt(distance, above, FOG);
            expect(haze).toBeLessThanOrEqual(1 - visibility(distance, FOG) + 1e-12);
            expect(haze).toBeLessThanOrEqual(B.haze.most + 1e-12);
            expect(haze).toBeGreaterThanOrEqual(0);
        }
        // The same from the bank's top up, however high.
        expect(fogAt(1400, B.top[1], FOG)).toBe(fogAt(1400, 900, FOG));
        // A tower's top at the city's middle is mostly seen, and one at its
        // back is hazier, and neither is ever all of the way gone.
        expect(fogAt(1400, above, FOG)).toBeLessThan(0.35);
        expect(fogAt(2300, above, FOG)).toBeGreaterThan(fogAt(1400, above, FOG));
        expect(fogAt(9000, above, FOG)).toBeCloseTo(B.haze.most, 12);
        expect(B.haze.most).toBeLessThan(1);
        // Near the gun there is none at all, as before.
        expect(fogAt(FOG.near, above, FOG)).toBe(0);
        expect(fogAt(FOG.near * B.haze.near, above, FOG)).toBe(0);
    });

    test('through the bank\'s top it thins from the one to the other, and only ever thins with height', () => {
        for (const distance of [500, 700, 1200]) {
            let last = fogAt(distance, 0, FOG);
            for (let height = 0; height <= 300; height += 5) {
                const now = fogAt(distance, height, FOG);
                expect(now).toBeLessThanOrEqual(last + 1e-12);
                last = now;
            }
            const mid = fogAt(distance, (B.top[0] + B.top[1]) / 2, FOG);
            expect(mid).toBeCloseTo((fogAt(distance, 0, FOG) + fogAt(distance, B.top[1], FOG)) / 2, 12);
        }
        // And with distance it only ever thickens, at any height.
        for (const height of [0, 120, 160, 400]) {
            let last = 0;
            for (let distance = 0; distance <= 4000; distance += 25) {
                const now = fogAt(distance, height, FOG);
                expect(now).toBeGreaterThanOrEqual(last - 1e-12);
                last = now;
            }
        }
    });

    test('THE CITY STANDS UP OUT OF IT: dozens of its towers have tops that are mostly seen, and nothing a walker\'s height is', () => {
        const city = ruined(CONFIG);
        const seen = (t) => 1 - fogAt(Math.hypot(t.x, t.z), t.base + t.stands, FOG);
        expect(city.filter((t) => seen(t) > 0.5).length).toBeGreaterThan(40);
        expect(city.filter((t) => seen(t) > 0.3).length).toBeGreaterThan(55);
        for (const t of city) if (t.base + t.stands <= B.top[0]) expect(seen(t)).toBe(0);
        // Before this, not one of them was.
        expect(city.filter((t) => visibility(Math.hypot(t.x, t.z), FOG) > 0).length).toBe(0);
    });

    test('the taller kinds show their heads over it: the apex plainly from the moment it sets out, a brute as a hint', () => {
        const head = (kind) => 1 - fogAt(CONFIG.stages.release, buildOf(kind, CONFIG.titans).height - 7, FOG);
        expect(head('walker')).toBe(0);
        expect(head('strider')).toBeGreaterThan(0);
        expect(head('brute')).toBeGreaterThan(0.15);
        expect(head('brute')).toBeLessThan(0.5);
        expect(head('apex')).toBeGreaterThan(0.85);
        // Its knees and its chest are still in the bank.
        expect(fogAt(CONFIG.stages.release, 60, FOG)).toBe(1);
    });

    test('THE SHADER IS WRITTEN FROM THE SAME NUMBERS, and read back out of its text they give the same fog', () => {
        const text = bankFactor(B);
        expect(text).toContain('float fogBank = smoothstep( fogNear, fogFar, vFogDepth );');
        expect(text).toContain('float fogFactor = mix( fogHaze, fogBank, fogLow );');
        const haze = /float fogHaze = min\( fogBank, ([\d.]+) \* smoothstep\( fogNear \* ([\d.]+), fogFar \* ([\d.]+), vFogDepth \) \);/.exec(text);
        const low = /float fogLow = 1\.0 - smoothstep\( ([\d.]+), ([\d.]+), vFogHeight \);/.exec(text);
        expect(haze).not.toBeNull();
        expect(low).not.toBeNull();
        expect(haze.slice(1).map(Number)).toEqual([B.haze.most, B.haze.near, B.haze.far]);
        expect(low.slice(1).map(Number)).toEqual(B.top);
        // The same sum, done with the numbers in the text.
        const [most, near, far] = haze.slice(1).map(Number);
        const [top0, top1] = low.slice(1).map(Number);
        for (const [distance, height] of [[380, 50], [700, 133], [700, 193], [1000, 150], [1400, 250], [446, 120], [2000, 90]]) {
            const bank = smoothstep(FOG.near, FOG.far, distance);
            const thin = Math.min(bank, most * smoothstep(FOG.near * near, FOG.far * far, distance));
            const under = 1 - smoothstep(top0, top1, height);
            expect(thin + (bank - thin) * under).toBeCloseTo(fogAt(distance, height, FOG), 12);
        }
    });
});

describe('fog measured from the eye, not along the camera\'s axis', () => {
    test('three measures depth along the axis until it is patched, and from the eye after, with a height for the bank', async () => {
        const THREE = await loadRealThree();
        expect(THREE.ShaderChunk.fog_vertex).toContain('vFogDepth = - mvPosition.z;');
        expect(patchFog(THREE, CONFIG.fog.bank)).toBe(true);
        expect(THREE.ShaderChunk.fog_vertex).toContain('vFogDepth = length( mvPosition.xyz );');
        expect(THREE.ShaderChunk.fog_vertex).not.toContain('- mvPosition.z');
        // How high the vertex is above the airfield: the camera's own up
        // column of the view matrix, back in the world's frame.
        expect(THREE.ShaderChunk.fog_vertex).toContain('vFogHeight = dot( viewMatrix[ 1 ].xyz, mvPosition.xyz ) + cameraPosition.y;');
        expect(THREE.ShaderChunk.fog_pars_vertex).toContain('varying float vFogHeight;');
        expect(THREE.ShaderChunk.fog_pars_fragment).toContain('varying float vFogHeight;');
        expect(THREE.ShaderChunk.fog_fragment).toContain(bankFactor(CONFIG.fog.bank));
        expect(THREE.ShaderChunk.fog_fragment).not.toContain('float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );');
        // Still mixed toward the fog's color by that factor.
        expect(THREE.ShaderChunk.fog_fragment).toContain('gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );');
        // Asked again, it has nothing to do and says so.
        const once = { ...THREE.ShaderChunk };
        expect(patchFog(THREE, CONFIG.fog.bank)).toBe(true);
        for (const chunk of ['fog_vertex', 'fog_pars_vertex', 'fog_pars_fragment', 'fog_fragment']) {
            expect(THREE.ShaderChunk[chunk]).toBe(once[chunk]);
        }
    });

    test('the height is the world\'s, whichever way the gun is turned: three\'s own matrices give it back', async () => {
        const THREE = await loadRealThree();
        // What the shader's line computes, done with three's own camera.
        for (const [yaw, pitch] of [[0, 0], [1.1, 0.4], [-0.9, 1.2], [0.3, -0.1]]) {
            const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.4, 3000);
            camera.position.set(0, CONFIG.seat.eyeHeight, 0);
            camera.rotation.order = 'YXZ';
            camera.rotation.set(pitch, -yaw, 0);
            camera.updateMatrixWorld(true);
            const view = camera.matrixWorldInverse;
            for (const point of [[40, 0, -300], [-200, 150, -900], [10, 260, -1400]]) {
                const mv = new THREE.Vector3(...point).applyMatrix4(view);
                const e = view.elements;
                const height = e[4] * mv.x + e[5] * mv.y + e[6] * mv.z + camera.position.y;
                expect(height).toBeCloseTo(point[1], 9);
            }
        }
    });

    test('a three.js that rewords ANY of the lines is reported, and nothing is half changed', async () => {
        expect(patchFog({ ShaderChunk: { fog_vertex: '#ifdef USE_FOG\n\tvFogDepth = somethingNew;\n#endif' } }, CONFIG.fog.bank)).toBe(false);
        expect(patchFog({ ShaderChunk: {} }, CONFIG.fog.bank)).toBe(false);
        expect(patchFog({}, CONFIG.fog.bank)).toBe(false);
        expect(patchFog(null, CONFIG.fog.bank)).toBe(false);
        const THREE = await loadRealThree();
        for (const chunk of ['fog_pars_vertex', 'fog_pars_fragment', 'fog_fragment']) {
            const chunks = { ...THREE.ShaderChunk, [chunk]: '// reworded' };
            const before = { ...chunks };
            expect([chunk, patchFog({ ShaderChunk: chunks }, CONFIG.fog.bank)]).toEqual([chunk, false]);
            expect(chunks).toEqual(before);
        }
    });

    test('under the test stub there is no shader to patch, and nothing throws', () => {
        installThree();
        try {
            expect(patchFog()).toBe(false);
        } finally {
            uninstallAll();
        }
    });
});

describe('the stages of an arrival', () => {
    const S = CONFIG.stages;

    test('the distances are in the order the stages happen', () => {
        expect(S.release).toBeGreaterThan(S.seamGone);
        expect(S.seamGone).toBeGreaterThan(S.lights);
        expect(S.lights).toBeGreaterThan(S.silhouette);
        expect(S.silhouette).toBeGreaterThan(S.emerged);
        expect(S.emerged).toBeGreaterThan(S.seamFull);
    });

    test('a titan walking in passes through every stage once, in order', () => {
        const seen = [];
        for (let d = S.release; d >= 0; d -= 1) {
            const stage = stageAt(d, S);
            if (seen[seen.length - 1] !== stage) seen.push(stage);
        }
        expect(seen).toEqual([...STAGES]);
        expect(stageAt(S.lights, S)).toBe('lights');
        expect(stageAt(S.lights + 0.01, S)).toBe('hidden');
        expect(stageAt(S.emerged, S)).toBe('emerged');
        expect(stageAt(S.emerged + 0.01, S)).toBe('silhouette');
    });

    test('the body\'s first trace is where the fog ends, and it has plainly emerged by `emerged`', () => {
        expect(S.silhouette).toBe(CONFIG.fog.far);
        expect(visibility(S.silhouette, CONFIG.fog)).toBe(0);
        expect(visibility(S.emerged, CONFIG.fog)).toBeGreaterThan(0.35);
    });

    test('THE LIGHTS STAGE IS REAL: the seams show where the body does not', () => {
        // Through the whole of the lights stage the fog hides the body
        // entirely, and the seams are already alight.
        for (let d = S.lights; d > S.silhouette; d -= 5) {
            expect(visibility(d, CONFIG.fog)).toBe(0);
            expect(seamVisibility(d, S)).toBeGreaterThan(0);
        }
        expect(seamVisibility(S.seamGone, S)).toBe(0);
        expect(seamVisibility(S.release, S)).toBe(0);
        expect(seamVisibility(S.seamFull, S)).toBe(1);
        expect(seamVisibility(0, S)).toBe(1);
        // And they are still dim there, a hint and not a beacon.
        expect(seamVisibility(S.lights, S)).toBeLessThan(0.15);
    });
});

describe('the lanes', () => {
    const lanes = buildLanes(CONFIG);

    test('a bearing and a distance name a point, and back again', () => {
        const p = pointAt(30 * DEG, 200);
        expect(p.x).toBeCloseTo(100, 9);
        expect(p.z).toBeCloseTo(-173.2050808, 6);
        expect(bearingOf(p)).toBeCloseTo(30 * DEG, 12);
        expect(rangeOf(p)).toBeCloseTo(200, 9);
        // Straight ahead is down -Z, and a positive bearing is to the right.
        expect(pointAt(0, 10)).toEqual({ x: 0, z: -10 });
        expect(pointAt(10 * DEG, 10).x).toBeGreaterThan(0);
    });

    test('five, each from the release distance to its own standing spot', () => {
        expect(lanes.map((l) => l.id)).toEqual([1, 2, 3, 4, 5]);
        for (const lane of lanes) {
            const spec = CONFIG.lanes.find((s) => s.id === lane.id);
            expect(rangeOf(lane.from)).toBeCloseTo(CONFIG.stages.release, 9);
            expect(rangeOf(lane.to)).toBeCloseTo(spec.stand, 9);
            expect(bearingOf(lane.to)).toBeCloseTo(spec.to, 9);
            expect(Math.hypot(lane.dir.x, lane.dir.z)).toBeCloseTo(1, 12);
            const end = lanePoint(lane, lane.length);
            expect(end.x).toBeCloseTo(lane.to.x, 9);
            expect(end.z).toBeCloseTo(lane.to.z, 9);
        }
        expect(laneById(lanes, 3).id).toBe(3);
        expect(laneById(lanes, 99).id).toBe(1);
    });

    test('every lane closes on the gun the whole way, and stays inside the gun\'s reach', () => {
        for (const lane of lanes) {
            let last = Infinity;
            for (let s = 0; s <= lane.length; s += 2) {
                const p = lanePoint(lane, s);
                expect(rangeOf(p)).toBeLessThan(last);
                last = rangeOf(p);
                expect(Math.abs(bearingOf(p))).toBeLessThan(CONFIG.seat.yawLimit);
            }
        }
    });

    test('they start close together and stand well apart', () => {
        const starts = lanes.map((l) => bearingOf(l.from));
        expect(Math.max(...starts) - Math.min(...starts)).toBeLessThanOrEqual(60 * DEG + 1e-9);
        for (let i = 1; i < lanes.length; i++) {
            const a = lanes[i - 1].to;
            const b = lanes[i].to;
            // Further apart than a broad titan is wide.
            expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(45);
        }
    });

    test('a titan faces down its lane, and `aside` is to ITS left', () => {
        const middle = laneById(lanes, 3);
        // Walking straight at the gun: facing +Z, so its left is +X.
        expect(middle.heading).toBeCloseTo(0, 12);
        expect(lanePoint(middle, 100, 5).x).toBeCloseTo(5, 9);
        expect(lanePoint(middle, 100, 5).z).toBeCloseTo(lanePoint(middle, 100).z, 9);
        // On any lane, stepping aside does not move a titan along it.
        for (const lane of lanes) {
            const on = lanePoint(lane, 200);
            const off = lanePoint(lane, 200, 8);
            const along = (off.x - on.x) * lane.dir.x + (off.z - on.z) * lane.dir.z;
            expect(along).toBeCloseTo(0, 9);
            expect(Math.hypot(off.x - on.x, off.z - on.z)).toBeCloseTo(8, 9);
            // The heading turns +Z onto the lane's direction.
            expect(Math.sin(lane.heading)).toBeCloseTo(lane.dir.x, 12);
            expect(Math.cos(lane.heading)).toBeCloseTo(lane.dir.z, 12);
        }
    });

    test('a distance from the gun names one place on a lane', () => {
        for (const lane of lanes) {
            for (const d of [650, 480, 380, 200, 130]) {
                expect(rangeOf(lanePoint(lane, walkedAtRange(lane, d)))).toBeCloseTo(d, 6);
            }
            expect(walkedAtRange(lane, 5000)).toBe(0);
            expect(walkedAtRange(lane, 1)).toBe(lane.length);
        }
    });
});

describe('what the rules added: a lane for one kind, the aim, and the plain', () => {
    test('a lane for a kind closes on the gun the whole way, like the lane it came from', () => {
        for (const spec of CONFIG.lanes) {
            for (const kind of Object.values(CONFIG.titans.kinds)) {
                const lane = laneFor(spec, CONFIG.stages.release, kind.step, kind.back);
                let last = Infinity;
                for (let walked = 0; walked <= lane.length; walked += lane.length / 200) {
                    const range = rangeOf(lanePoint(lane, walked));
                    expect(range).toBeLessThan(last);
                    last = range;
                }
                // So a distance asked for has one answer, and it is found.
                for (const d of [650, 380, 200]) {
                    expect(rangeOf(lanePoint(lane, walkedAtRange(lane, d)))).toBeCloseTo(d, 6);
                }
                // Asked for nearer than it stands, it is where it stands.
                expect(walkedAtRange(lane, 10)).toBe(lane.length);
            }
        }
    });

    test('the aim is a unit direction: ahead is -Z, right is +X, up is +Y', () => {
        expect(aimRay(0, 0)).toEqual([0, 0, -1]);
        const right = aimRay(Math.PI / 2, 0);
        expect(right[0]).toBeCloseTo(1, 12);
        expect(right[2]).toBeCloseTo(0, 12);
        const up = aimRay(0, Math.PI / 2);
        expect(up[1]).toBeCloseTo(1, 12);
        for (const [yaw, pitch] of [[0.3, 0.2], [-1, 1.1], [0.9, -0.1]]) {
            expect(Math.hypot(...aimRay(yaw, pitch))).toBeCloseTo(1, 12);
            // The bearing of where it points is the yaw it was given.
            const d = aimRay(yaw, pitch);
            expect(bearingOf({ x: d[0], z: d[2] })).toBeCloseTo(yaw, 12);
        }
    });

    test('a ray meets the plain only if it points down at it', () => {
        const eye = [0, 13, 0];
        const hit = groundAt(eye, aimRay(0.2, -0.1));
        expect(hit.point[1]).toBeCloseTo(0, 12);
        expect(hit.t).toBeCloseTo(13 / Math.sin(0.1), 9);
        expect(bearingOf({ x: hit.point[0], z: hit.point[2] })).toBeCloseTo(0.2, 9);
        expect(groundAt(eye, aimRay(0, 0))).toBeNull();
        expect(groundAt(eye, aimRay(0, 0.3))).toBeNull();
    });
});

describe('THE FOG IS OFF, AS THE GAME SHIPS (Steve, 2026-11-24: "Let\'s just go with the ?fog=off look as the default")', () => {
    test('one switch in the config, and with it all of everything shows at any distance and any height', () => {
        expect(SHIPPED.fog.on).toBe(false);
        for (const distance of [0, 100, 380, 600, 700, 2500]) {
            expect(visibility(distance, SHIPPED.fog)).toBe(1);
            for (const height of [0, 60, 150, 400]) expect(fogAt(distance, height, SHIPPED.fog)).toBe(0);
        }
    });

    test('the fog is kept, not deleted: turned on, it is the bank it was, and its distances still name the stages', () => {
        expect(visibility(600, CONFIG.fog)).toBe(0);
        expect(fogAt(700, 50, CONFIG.fog)).toBe(1);
        expect(SHIPPED.fog.near).toBe(100);
        expect(SHIPPED.fog.far).toBe(SHIPPED.stages.silhouette);
        expect(stageAt(650, SHIPPED.stages)).toBe('lights');
        expect(stageAt(300, SHIPPED.stages)).toBe('emerged');
        // Only an explicit "off" is off: a fog that says nothing is on.
        const { on, ...unsaid } = CONFIG.fog;
        expect(on).toBe(true);
        expect(visibility(600, unsaid)).toBe(0);
        expect(fogAt(700, 50, unsaid)).toBe(1);
    });
});
