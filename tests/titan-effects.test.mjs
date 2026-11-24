// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The tracers (www/titan/js/effects.js). The arithmetic is pure and is
 * asserted on numbers. The pool is built on real three.js, since the test
 * stub's instanced mesh keeps no matrices and no colors to read back.
 *
 * What is held here is what makes a tracer visible at all (a ribbon that
 * faces the eye, and a dot for when it is seen end on), and what keeps it
 * from costing anything (a pool that never grows, colors set before the
 * first shot, a fade to black instead of to fog).
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const {
    tracerWidth, ribbonMatrix, billboardMatrix, tracerSpan, glowAt, PER_TRACER, createTracers,
    burstAt, createBursts, createStandIns, weldSpot, weldCount, createWelder
} = await import('../www/titan/js/effects.js');

const T = CONFIG.tracers;
const col = (m, c) => [m[c * 4], m[c * 4 + 1], m[c * 4 + 2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);

describe('the arithmetic', () => {
    test('a tracer has a real width up close and a floor of angle far away', () => {
        expect(tracerWidth(1, T)).toBe(T.width);
        expect(tracerWidth(400, T)).toBeCloseTo(T.minAngle * 400, 12);
        expect(tracerWidth(400, T)).toBeGreaterThan(T.width);
        // Past the changeover it holds its size on the screen: width over distance.
        expect(tracerWidth(600, T) / 600).toBeCloseTo(tracerWidth(300, T) / 300, 12);
    });

    test('a ribbon runs from tail to head, is as wide as asked, and faces the eye', () => {
        const head = [10, 14, -200];
        const tail = [10, 13, -170];
        const eye = [0, 13, 0];
        const m = ribbonMatrix(head, tail, eye, 0.5);
        const across = col(m, 0);
        const along = col(m, 1);
        const normal = col(m, 2);
        const center = col(m, 3);
        expect(along).toEqual([0, 1, -30]);
        expect(center).toEqual([10, 13.5, -185]);
        expect(len(across)).toBeCloseTo(0.5, 12);
        expect(len(normal)).toBeCloseTo(1, 12);
        // Square to each other.
        expect(dot(across, along)).toBeCloseTo(0, 9);
        expect(dot(across, normal)).toBeCloseTo(0, 9);
        expect(dot(along, normal)).toBeCloseTo(0, 9);
        // Its face is toward the eye, and its width is square to the line of sight.
        const toEye = [eye[0] - center[0], eye[1] - center[1], eye[2] - center[2]];
        expect(dot(normal, toEye)).toBeGreaterThan(0);
        expect(dot(across, toEye)).toBeCloseTo(0, 9);
        expect(m[15]).toBe(1);
    });

    test('a ribbon with no length, or seen exactly end on, has no facing and is not drawn', () => {
        expect(ribbonMatrix([1, 2, 3], [1, 2, 3], [0, 0, 0], 1)).toBeNull();
        expect(ribbonMatrix([0, 0, -20], [0, 0, -10], [0, 0, 0], 1)).toBeNull();
    });

    test('THE REASON FOR THE DOT: from behind the gun a tracer is seen nearly end on', () => {
        // A round a hundred meters out, fired from a muzzle under the eye at
        // a point straight ahead. Its thirty meters of ribbon are a sliver.
        const eye = [0, 13, 0];
        const at = (d) => [0, 13 + CONFIG.gun.muzzle.y * (1 - d / CONFIG.gun.convergeAt), -d];
        const head = at(130);
        const tail = at(100);
        const angle = (p) => Math.atan2(eye[1] - p[1], -p[2]);
        const streak = Math.abs(angle(tail) - angle(head));
        const dotAcross = tracerWidth(130, T) * T.dot / 130;
        // The streak covers less of the screen than the dot does.
        expect(streak).toBeLessThan(dotAcross);
        expect(streak).toBeLessThan(0.0015);
    });

    test('a billboard is square, upright, and square on to the eye', () => {
        const m = billboardMatrix([30, 40, -300], [0, 13, 0], 2);
        const right = col(m, 0);
        const up = col(m, 1);
        const facing = col(m, 2);
        expect(len(right)).toBeCloseTo(2, 12);
        expect(len(up)).toBeCloseTo(2, 12);
        expect(len(facing)).toBeCloseTo(1, 12);
        expect(dot(right, up)).toBeCloseTo(0, 9);
        expect(dot(right, facing)).toBeCloseTo(0, 9);
        expect(right[1]).toBe(0);
        expect(up[1]).toBeGreaterThan(0);
        expect(col(m, 3)).toEqual([30, 40, -300]);
        const toEye = [-30, -27, 300];
        expect(dot(facing, toEye) / len(toEye)).toBeCloseTo(1, 9);
        // No facing when the eye is at the point, or straight above it.
        expect(billboardMatrix([1, 1, 1], [1, 1, 1], 2)).toBeNull();
        expect(billboardMatrix([0, 0, 0], [0, 50, 0], 2)).toBeNull();
    });

    test('a tracer grows out of the muzzle, flies, and is spent when its tail reaches the end', () => {
        expect(tracerSpan(0, T)).toEqual({ head: 0, tail: 0, spent: false });
        const early = tracerSpan(0.01, T);
        expect(early.head).toBeCloseTo(7, 9);
        expect(early.tail).toBe(0);
        const mid = tracerSpan(0.5, T);
        expect(mid.head - mid.tail).toBeCloseTo(T.length, 9);
        expect(mid.spent).toBe(false);
        // The head stops at the reach and the tail runs up to it.
        const late = tracerSpan((T.reach + T.length / 2) / T.speed, T);
        expect(late.head).toBe(T.reach);
        expect(late.spent).toBe(false);
        expect(tracerSpan((T.reach + T.length) / T.speed, T).spent).toBe(true);
    });

    test('the soft square is full in the middle and nothing by its edge', () => {
        expect(glowAt(0.5, 0.5)).toBe(1);
        expect(glowAt(0, 0.5)).toBe(0);
        expect(glowAt(0.5, 1)).toBe(0);
        expect(glowAt(0, 0)).toBe(0);
        expect(glowAt(0.4, 0.5)).toBeGreaterThan(glowAt(0.2, 0.5));
    });
});

describe('the pool, on real three', () => {
    let THREE;
    let scene;
    let tracers;
    const eye = { x: 0, y: CONFIG.seat.eyeHeight, z: 0 };
    const muzzle = { x: 0, y: CONFIG.seat.eyeHeight + CONFIG.gun.muzzle.y, z: CONFIG.gun.muzzle.z };
    const ahead = { x: 0, y: 0, z: -1 };

    beforeAll(async () => {
        THREE = await loadRealThree();
    });
    beforeEach(() => {
        globalThis.THREE = THREE;
        scene = new THREE.Scene();
        tracers = createTracers(scene, CONFIG);
    });
    afterEach(() => { delete globalThis.THREE; });

    const matrixAt = (index) => {
        const m = new THREE.Matrix4();
        tracers.mesh.getMatrixAt(index, m);
        return m;
    };
    const colorAt = (index) => {
        const c = new THREE.Color();
        tracers.mesh.getColorAt(index, c);
        return c;
    };
    const drawn = (index) => Math.abs(matrixAt(index).determinant()) > 0;

    test('one mesh, three instances a tracer, added to the scene once', () => {
        expect(tracers.size).toBe(T.pool);
        expect(tracers.mesh.count).toBe(T.pool * PER_TRACER);
        expect(scene.children).toEqual([tracers.mesh]);
        expect(tracers.active()).toBe(0);
    });

    test('nothing is drawn until something is fired', () => {
        for (let i = 0; i < tracers.mesh.count; i++) expect(drawn(i)).toBe(false);
    });

    test('EVERY INSTANCE HAS A COLOR BEFORE THE FIRST SHOT, so the first shot compiles nothing', () => {
        expect(tracers.mesh.instanceColor).not.toBeNull();
        expect(colorAt(0).getHex()).toBe(0x000000);
    });

    test('IT FADES TO BLACK, NOT TO FOG: additive, scene fog off, and flagged as looking after itself', () => {
        expect(tracers.material.fog).toBe(false);
        expect(tracers.material.userData.selfFog).toBe(true);
        expect(tracers.material.blending).toBe(THREE.AdditiveBlending);
        expect(tracers.material.depthWrite).toBe(false);
        expect(tracers.material.map.isDataTexture).toBe(true);
    });

    test('a fired tracer flies down its direction, with its dot at its head', () => {
        tracers.fire(muzzle, ahead);
        tracers.update(0.1, eye);
        expect(tracers.active()).toBe(1);
        const head = new THREE.Vector3().setFromMatrixPosition(matrixAt(2));
        // Instance matrices are 32-bit floats, so to a tenth of a millimeter.
        expect(head.x).toBeCloseTo(muzzle.x, 4);
        expect(head.y).toBeCloseTo(muzzle.y, 4);
        expect(head.z).toBeCloseTo(muzzle.z - T.speed * 0.1, 4);
        expect(drawn(2)).toBe(true);
        // The dot is as wide as the config says, at that distance.
        const size = new THREE.Vector3().setFromMatrixScale(matrixAt(2)).x;
        expect(size).toBeCloseTo(tracerWidth(head.distanceTo(new THREE.Vector3(0, eye.y, 0)), T) * T.dot, 4);
        // And the next tracer in the pool is still nothing.
        expect(drawn(PER_TRACER)).toBe(false);
    });

    test('it dims with the fog as it goes, and is black by the time it is gone', () => {
        tracers.fire(muzzle, ahead);
        tracers.update(0.05, eye);
        const near = colorAt(1).r;
        tracers.update(0.45, eye);
        const far = colorAt(1).r;
        expect(near).toBeGreaterThan(0.5);
        expect(far).toBeLessThan(near);
        tracers.update(0.4, eye);
        // Past the fog's far edge and still in flight: nothing left to add
        // to the frame.
        expect(tracers.active()).toBe(1);
        expect(colorAt(1).r).toBe(0);
        expect(colorAt(2).r).toBe(0);
    });

    test('a spent tracer is put away', () => {
        tracers.fire(muzzle, ahead);
        tracers.update(0.1, eye);
        tracers.update((T.reach + T.length) / T.speed, eye);
        expect(tracers.active()).toBe(0);
        for (let k = 0; k < PER_TRACER; k++) expect(drawn(k)).toBe(false);
    });

    test('THE POOL NEVER GROWS: more shots than it holds reuse the oldest', () => {
        const count = tracers.mesh.count;
        const array = tracers.mesh.instanceMatrix.array;
        for (let i = 0; i < T.pool + 9; i++) {
            tracers.fire(muzzle, ahead);
            tracers.update(0.001, eye);
        }
        expect(tracers.active()).toBe(T.pool);
        expect(tracers.mesh.count).toBe(count);
        expect(tracers.mesh.instanceMatrix.array).toBe(array);
        expect(scene.children).toHaveLength(1);
    });

    test('the pool is big enough for the gun: a held trigger never wraps it', () => {
        const flight = (T.reach + T.length) / T.speed;
        expect(T.pool).toBeGreaterThan(Math.ceil(flight * CONFIG.gun.roundsPerSecond) + CONFIG.gun.maxPerFrame);
    });

    test('a tracer flying straight at the eye draws its dot and skips the ribbon', () => {
        tracers.fire({ x: 0, y: eye.y, z: -1 }, ahead);
        tracers.update(0.2, eye);
        expect(drawn(0)).toBe(false);
        expect(drawn(1)).toBe(false);
        expect(drawn(2)).toBe(true);
    });
});

describe('a tracer flies to where its round lands', () => {
    let THREE;
    let tracers;
    const eye = { x: 0, y: CONFIG.seat.eyeHeight, z: 0 };
    const muzzle = { x: 0, y: CONFIG.seat.eyeHeight + CONFIG.gun.muzzle.y, z: CONFIG.gun.muzzle.z };
    const ahead = { x: 0, y: 0, z: -1 };
    beforeAll(async () => { THREE = await loadRealThree(); });
    beforeEach(() => {
        globalThis.THREE = THREE;
        tracers = createTracers(new THREE.Scene(), CONFIG);
    });
    afterEach(() => { delete globalThis.THREE; });

    test('its head stops at the distance it was given, and it is spent when its tail gets there', () => {
        expect(tracerSpan(0.1, T, 50)).toEqual({ head: 50, tail: 40, spent: false });
        expect(tracerSpan((50 + T.length) / T.speed, T, 50).spent).toBe(true);
        expect(tracerSpan(0.02, T, 50)).toEqual({ head: 14, tail: 0, spent: false });
    });

    test('a round at a titan a hundred meters off is gone in a fifth of a second, and one into the sky flies on', () => {
        tracers.fire(muzzle, ahead, 100);
        tracers.fire(muzzle, ahead);
        tracers.update(0.1, eye);
        expect(tracers.active()).toBe(2);
        // The near one's head is at its hundred meters, not seventy on.
        const m = new THREE.Matrix4();
        tracers.mesh.getMatrixAt(2, m);
        expect(m.elements[14]).toBeCloseTo(muzzle.z - 70, 3);
        tracers.update(0.1, eye);
        expect(tracers.active()).toBe(1);
        tracers.update(1, eye);
        expect(tracers.active()).toBe(0);
    });

    test('never further than a tracer is followed, and never nowhere', () => {
        tracers.fire(muzzle, ahead, 1e6);
        tracers.update((T.reach + T.length) / T.speed - 0.01, eye);
        expect(tracers.active()).toBe(1);
        tracers.update(0.02, eye);
        expect(tracers.active()).toBe(0);
        tracers.fire(muzzle, ahead, 0);
        tracers.update(0.001, eye);
        expect(tracers.active()).toBe(1);
    });
});

describe('bursts: a spark where a round lands, dust where a foot comes down', () => {
    let THREE;
    let scene;
    let bursts;
    const B = CONFIG.bursts;
    const eye = { x: 0, y: CONFIG.seat.eyeHeight, z: 0 };
    beforeAll(async () => { THREE = await loadRealThree(); });
    beforeEach(() => {
        globalThis.THREE = THREE;
        scene = new THREE.Scene();
        bursts = createBursts(scene, CONFIG);
    });
    afterEach(() => { delete globalThis.THREE; });

    const matrixAt = (index) => {
        const m = new THREE.Matrix4();
        bursts.mesh.getMatrixAt(index, m);
        return m;
    };
    const colorAt = (index) => {
        const c = new THREE.Color();
        bursts.mesh.getColorAt(index, c);
        return c;
    };
    const sizeAt = (index) => new THREE.Vector3().setFromMatrixColumn(matrixAt(index), 0).length();

    test('a burst swells and thins over its life, and is gone at the end of it', () => {
        const spec = B.spark;
        const start = burstAt(0, spec);
        const middle = burstAt(spec.life / 2, spec);
        expect(start.strength).toBe(1);
        expect(start.size).toBeCloseTo(spec.size * 0.3, 9);
        expect(middle.size).toBeGreaterThan(start.size);
        expect(middle.size).toBeLessThan(spec.size);
        expect(middle.strength).toBeCloseTo(0.25, 9);
        expect(burstAt(spec.life, spec)).toBeNull();
        expect(burstAt(spec.life * 3, spec)).toBeNull();
        expect(burstAt(-1, spec)).toBeNull();
        expect(burstAt(NaN, spec)).toBeNull();
        // Never larger than it is meant to be, and never brighter than at first.
        for (let u = 0; u < 1; u += 0.05) {
            const now = burstAt(u * spec.life, spec);
            expect(now.size).toBeLessThanOrEqual(spec.size + 1e-9);
            expect(now.strength).toBeLessThanOrEqual(1);
        }
    });

    test('one mesh for all of them, added once, with nothing drawn until something bursts', () => {
        expect(scene.children).toEqual([bursts.mesh]);
        expect(bursts.mesh.name).toBe('bursts');
        expect(bursts.size).toBe(B.sparks + B.dust);
        expect(bursts.mesh.count).toBe(bursts.size);
        expect(bursts.active()).toBe(0);
        for (let i = 0; i < bursts.size; i++) expect(matrixAt(i).determinant()).toBe(0);
        // A color on every instance from the start, so the first burst compiles nothing.
        expect(bursts.mesh.instanceColor).not.toBeNull();
    });

    test('ADDITIVE, WITH ITS OWN FOG, like the tracers', () => {
        expect(bursts.material.blending).toBe(THREE.AdditiveBlending);
        expect(bursts.material.fog).toBe(false);
        expect(bursts.material.userData.selfFog).toBe(true);
        expect(bursts.material.depthWrite).toBe(false);
    });

    test('a spark is where the round landed, facing the eye, and a weak point\'s is larger and brighter', () => {
        const at = [30, 60, -200];
        bursts.burst(at, 'spark');
        bursts.burst(at, 'weak');
        bursts.update(0.05, eye);
        expect(bursts.active()).toBe(2);
        for (const index of [0, 1]) {
            const m = matrixAt(index).elements;
            expect([m[12], m[13], m[14]].map((v) => Math.round(v))).toEqual(at);
        }
        expect(sizeAt(1)).toBeGreaterThan(sizeAt(0) * 1.5);
        const plain = colorAt(0);
        const weak = colorAt(1);
        expect(weak.r + weak.g + weak.b).toBeGreaterThan(plain.r + plain.g + plain.b);
        expect(B.weak.life).toBeGreaterThan(B.spark.life);
    });

    test('it dims with the fog, as everything additive must', () => {
        bursts.burst([0, 20, -120], 'blast');
        bursts.burst([0, 20, -560], 'blast');
        bursts.update(0.05, eye);
        const near = colorAt(0);
        const far = colorAt(1);
        expect(far.r).toBeLessThan(near.r * 0.2);
        bursts.burst([0, 20, -900], 'blast');
        bursts.update(0.01, eye);
        expect(colorAt(2).r).toBe(0);
    });

    test('each burst is put away at the end of its own life', () => {
        bursts.burst([0, 10, -100], 'spark');
        bursts.burst([0, 10, -100], 'footfall');
        bursts.update(B.spark.life + 0.01, eye);
        expect(bursts.active()).toBe(1);
        expect(matrixAt(0).determinant()).toBe(0);
        bursts.update(B.footfall.life, eye);
        expect(bursts.active()).toBe(0);
    });

    test('THE POOL NEVER GROWS: more bursts than it holds reuse the oldest, and a held trigger never wraps it', () => {
        for (let i = 0; i < bursts.size * 3; i++) bursts.burst([i, 10, -100], 'footfall');
        bursts.update(0.01, eye);
        expect(bursts.active()).toBe(bursts.size);
        expect(bursts.mesh.count).toBe(bursts.size);
        // Ten rounds a second, each a spark, and a puff for each that missed.
        const most = CONFIG.gun.roundsPerSecond * (B.weak.life + B.puff.life);
        expect(bursts.size).toBeGreaterThan(most * 2);
    });

    test('a kind nobody defined is a plain spark, and a new run puts everything out', () => {
        bursts.burst([0, 10, -100], 'confetti');
        bursts.update(0.01, eye);
        expect(bursts.active()).toBe(1);
        expect(sizeAt(0)).toBeLessThan(B.spark.size);
        bursts.clear();
        expect(bursts.active()).toBe(0);
        expect(matrixAt(0).determinant()).toBe(0);
    });

    test('every kind the page asks for is in the config, with a size, a life and a color', () => {
        for (const kind of ['spark', 'weak', 'spent', 'puff', 'footfall', 'blast', 'weld']) {
            expect([kind, B[kind].size > 0, B[kind].life > 0, Number.isInteger(B[kind].color)]).toEqual([kind, true, true, true]);
        }
    });

    test('a kind may climb, and may swell in instead of switching on', () => {
        const still = { size: 10, life: 2, color: 0xffffff };
        const smoke = { ...still, rise: 14, swell: 0.25 };
        // Without either it is as it always was: full strength at once, and where it was put.
        expect(burstAt(0, still)).toEqual({ size: 3, strength: 1, lift: 0 });
        expect(burstAt(1, still).lift).toBe(0);
        // With a rise it is carried up by its age.
        expect(burstAt(0.5, smoke).lift).toBeCloseTo(7, 12);
        expect(burstAt(1.5, smoke).lift).toBeCloseTo(21, 12);
        // With a swell it is nothing on its first frame, at its strongest
        // as the swell ends, and fades from there as a plain one does.
        expect(burstAt(0, smoke).strength).toBe(0);
        expect(burstAt(0.25, smoke).strength).toBeCloseTo(0.5 * burstAt(0.25, still).strength, 12);
        expect(burstAt(0.5, smoke).strength).toBeCloseTo(burstAt(0.5, still).strength, 12);
        expect(burstAt(1.2, smoke).strength).toBeCloseTo(burstAt(1.2, still).strength, 12);
        let best = 0;
        for (let t = 0; t < 2; t += 0.01) best = Math.max(best, burstAt(t, smoke).strength);
        expect(best).toBeCloseTo(burstAt(0.5, smoke).strength, 3);
        // The size is the same either way.
        expect(burstAt(0.7, smoke).size).toBe(burstAt(0.7, still).size);
    });

    test('a climbing burst is drawn where it has climbed to, and dimmed by the fog at that place', () => {
        const kinds = { puff: { size: 10, life: 4, rise: 20, color: 0xffffff } };
        const pool = createBursts(scene, CONFIG, { kinds, size: 4, name: 'climbers' });
        pool.burst([0, 5, -300], 'puff');
        pool.update(1, eye);
        const m = new THREE.Matrix4();
        pool.mesh.getMatrixAt(0, m);
        expect(m.elements[13]).toBeCloseTo(25, 9);
        expect(m.elements[12]).toBe(0);
        expect(m.elements[14]).toBe(-300);
        // Square on to the eye from where it is now.
        const toEye = [eye.x - 0, eye.y - 25, eye.z + 300];
        const cos = (m.elements[8] * toEye[0] + m.elements[9] * toEye[1] + m.elements[10] * toEye[2]) / Math.hypot(...toEye);
        // An instance's matrix is kept in single precision.
        expect(cos).toBeCloseTo(1, 6);
    });
});

describe('another pool, with kinds of its own', () => {
    let THREE;
    let scene;
    const eye = { x: 0, y: CONFIG.seat.eyeHeight, z: 0 };
    const kinds = { smoke: { size: 12, life: 3, color: 0x808080 }, ash: { size: 4, life: 1, color: 0x404040 } };
    beforeAll(async () => { THREE = await loadRealThree(); });
    beforeEach(() => {
        globalThis.THREE = THREE;
        scene = new THREE.Scene();
    });
    afterEach(() => { delete globalThis.THREE; });

    test('its own mesh, its own size and its own name, and the gun\'s pool is as it was', () => {
        const gun = createBursts(scene, CONFIG);
        const own = createBursts(scene, CONFIG, { kinds, size: 9, name: 'strike-smoke' });
        expect(own.mesh).not.toBe(gun.mesh);
        expect(own.mesh.name).toBe('strike-smoke');
        expect(own.size).toBe(9);
        expect(own.mesh.count).toBe(9);
        expect(gun.mesh.name).toBe('bursts');
        expect(gun.size).toBe(CONFIG.bursts.sparks + CONFIG.bursts.dust);
        own.burst([0, 10, -100], 'smoke');
        expect([own.active(), gun.active()]).toEqual([1, 0]);
    });

    test('a kind it does not have is its first, since it has no plain spark to fall back on', () => {
        const own = createBursts(scene, CONFIG, { kinds, size: 4, name: 'own' });
        own.burst([0, 10, -100], 'spark');
        // Past the whole of the ash's life, and half way through the smoke's.
        own.update(kinds.smoke.life / 2, eye);
        expect(own.active()).toBe(1);
        const m = new THREE.Matrix4();
        own.mesh.getMatrixAt(0, m);
        const across = new THREE.Vector3().setFromMatrixColumn(m, 0).length();
        // Drawn as smoke: still there, and larger than the ash ever is.
        expect(across).toBeGreaterThan(kinds.ash.size);
    });

    test('A DARK POOL TAKES LIGHT AWAY: subtractive, told its colors are premultiplied, and drawn before what glows', () => {
        const glow = createBursts(scene, CONFIG, { kinds, size: 4, name: 'glow' });
        const dark = createBursts(scene, CONFIG, { kinds, size: 4, name: 'dark', dark: true });
        expect(glow.material.blending).toBe(THREE.AdditiveBlending);
        expect(glow.material.premultipliedAlpha).toBe(false);
        expect(dark.material.blending).toBe(THREE.SubtractiveBlending);
        expect(dark.material.premultipliedAlpha).toBe(true);
        expect(dark.material.transparent).toBe(true);
        expect(dark.material.depthWrite).toBe(false);
        expect(dark.material.fog).toBe(false);
        expect(dark.material.userData.selfFog).toBe(true);
        expect(dark.mesh.renderOrder).toBeLessThan(glow.mesh.renderOrder);
    });

    test('a dark burst fades as a bright one does, by its color going to black, and the fog takes it the same way', () => {
        const dark = createBursts(scene, CONFIG, { kinds, size: 4, name: 'dark', dark: true });
        const color = new THREE.Color();
        dark.burst([0, 10, -120], 'smoke');
        dark.update(0.3, eye);
        dark.mesh.getColorAt(0, color);
        const near = color.r;
        dark.update(2, eye);
        dark.mesh.getColorAt(0, color);
        expect(color.r).toBeLessThan(near * 0.2);
        // Deep in the fog it takes nothing away at all.
        dark.burst([0, 10, -(CONFIG.fog.far + 20)], 'smoke');
        dark.update(0.3, eye);
        dark.mesh.getColorAt(1, color);
        expect([color.r, color.g, color.b]).toEqual([0, 0, 0]);
    });
});

describe('the repair, shown on the parapet', () => {
    const W = CONFIG.world;
    const R = CONFIG.repairView;
    /** A pool that only counts what it is asked for. */
    const counting = () => {
        const lit = [];
        return { lit, burst: (point, kind) => lit.push({ point, kind }) };
    };

    test('each spark is on top of the parapet\'s front wall, within reach of the gun, and no two that follow are side by side', () => {
        const top = W.ridge.top + W.parapet.height;
        const spots = Array.from({ length: 40 }, (_, i) => weldSpot(i, CONFIG));
        for (const [x, y, z] of spots) {
            expect(Math.abs(x)).toBeLessThanOrEqual(R.half);
            expect(z).toBe(W.parapet.front);
            // Standing on the wall: the whole of its soft square is over the top.
            expect(y - CONFIG.bursts.weld.size / 2).toBeGreaterThanOrEqual(top - 1e-9);
            expect(y).toBeLessThan(top + 0.5);
        }
        // Inside the wall's own length.
        expect(R.half).toBeLessThan(W.parapet.half);
        for (let i = 1; i < spots.length; i++) expect(Math.abs(spots[i][0] - spots[i - 1][0])).toBeGreaterThan(R.half * 0.5);
        // Spread along it, not bunched: some in every quarter.
        for (let q = 0; q < 4; q++) {
            const from = -R.half + q * R.half / 2;
            expect(spots.filter(([x]) => x >= from && x < from + R.half / 2).length).toBeGreaterThan(4);
        }
        // The same repair looks the same every time.
        expect(weldSpot(7, CONFIG)).toEqual(weldSpot(7, CONFIG));
    });

    test('one at once, and then so many a second: FEWER THAN THREE, and small, so near the eye (PRD 16.1)', () => {
        expect(weldCount(0, R)).toBe(1);
        expect(weldCount(-0.1, R)).toBe(0);
        expect(weldCount(2, R)).toBe(1 + Math.floor(2 * R.perSecond));
        expect(weldCount(CONFIG.radio.repair.seconds, R)).toBe(1 + Math.floor(CONFIG.radio.repair.seconds * R.perSecond));
        expect(R.perSecond).toBeLessThan(3);
        // In any one second of a repair, no more than three are lit.
        for (let from = 0; from < 5; from += 0.05) expect(weldCount(from + 0.999, R) - weldCount(from, R)).toBeLessThanOrEqual(3);
        // Each is under five degrees across from the seat, and swells in.
        const nearest = Math.hypot(W.parapet.front, CONFIG.seat.eyeHeight - (W.ridge.top + W.parapet.height));
        expect(CONFIG.bursts.weld.size / nearest).toBeLessThan(5 * Math.PI / 180);
        expect(burstAt(0, CONFIG.bursts.weld).strength).toBe(0);
    });

    test('sparks are lit for as long as a repair runs, by the rules\' clock, and a clock that stands still lights none', () => {
        const pool = counting();
        const welder = createWelder(pool, CONFIG);
        expect(welder.sync(false, 10)).toBe(0);
        expect(pool.lit).toHaveLength(0);
        // The repair begins: one at once.
        expect(welder.sync(true, 10)).toBe(1);
        expect(pool.lit[0]).toEqual({ point: weldSpot(0, CONFIG), kind: 'weld' });
        // The same moment again and again is a pause.
        for (let i = 0; i < 30; i++) expect(welder.sync(true, 10)).toBe(0);
        // Five seconds of it, a frame at a time.
        for (let t = 10; t <= 15; t += 1 / 60) welder.sync(true, t);
        expect(pool.lit).toHaveLength(weldCount(5 - 1e-6, R));
        pool.lit.forEach((one, i) => expect(one.point).toEqual(weldSpot(i, CONFIG)));
    });

    test('it stops with the repair, and the next repair starts from the first spark again', () => {
        const pool = counting();
        const welder = createWelder(pool, CONFIG);
        welder.sync(true, 0);
        welder.sync(true, 1);
        const first = pool.lit.length;
        expect(welder.sync(false, 1.5)).toBe(0);
        expect(welder.sync(false, 30)).toBe(0);
        expect(pool.lit).toHaveLength(first);
        expect(welder.sync(true, 40)).toBe(1);
        expect(pool.lit[first].point).toEqual(weldSpot(0, CONFIG));
        // A new run forgets one that was under way.
        welder.sync(true, 41);
        welder.reset();
        const before = pool.lit.length;
        expect(welder.sync(true, 41.2)).toBe(1);
        expect(pool.lit[before].point).toEqual(weldSpot(0, CONFIG));
    });

    test('on the real pool a spark is a small bright mark at the wall, undimmed by fog that near', () => {
        return loadRealThree().then((THREE) => {
            globalThis.THREE = THREE;
            try {
                const scene = new THREE.Scene();
                const bursts = createBursts(scene, CONFIG);
                const welder = createWelder(bursts, CONFIG);
                const eye = { x: 0, y: CONFIG.seat.eyeHeight, z: 0 };
                welder.sync(true, 0);
                bursts.update(CONFIG.bursts.weld.life * CONFIG.bursts.weld.swell, eye);
                expect(bursts.active()).toBe(1);
                const m = new THREE.Matrix4();
                bursts.mesh.getMatrixAt(0, m);
                const spot = weldSpot(0, CONFIG);
                // An instance's matrix is kept in single precision.
                for (let k = 0; k < 3; k++) expect(m.elements[12 + k]).toBeCloseTo(spot[k], 5);
                const color = new THREE.Color();
                bursts.mesh.getColorAt(0, color);
                expect(color.b).toBeGreaterThan(0.2);
            } finally {
                delete globalThis.THREE;
            }
        });
    });
});

describe('the stand-ins for what T4 draws properly', () => {
    let THREE;
    let scene;
    let standIns;
    beforeAll(async () => { THREE = await loadRealThree(); });
    beforeEach(() => {
        globalThis.THREE = THREE;
        scene = new THREE.Scene();
        standIns = createStandIns(scene, CONFIG);
    });
    afterEach(() => { delete globalThis.THREE; });

    const nothing = { icons: [], rockets: [] };

    test('nothing shows until the rules have something to show', () => {
        standIns.sync(nothing);
        // The strike's marker was a stand-in until T3. It is airstrike.js now.
        expect(standIns.ring).toBeUndefined();
        expect(scene.getObjectByName('strike-marker')).toBeUndefined();
        expect(standIns.icons.map((m) => m.visible)).toEqual([false, false]);
        expect(standIns.rockets.every((m) => !m.visible)).toBe(true);
        expect(standIns.rockets).toHaveLength(CONFIG.weapons.rockets.shots);
    });

    test('an icon hangs where the rules say it is, as big as the rules score it, and turns', () => {
        const icon = { id: 1, weapon: 'rockets', point: [8, 28, -34] };
        standIns.sync({ ...nothing, icons: [icon] }, 0.5);
        expect(standIns.icons[0].visible).toBe(true);
        expect(standIns.icons[0].position.toArray()).toEqual(icon.point);
        expect(standIns.icons[0].geometry.parameters.radius).toBe(CONFIG.pickups.size / 2);
        const turned = standIns.icons[0].rotation.y;
        standIns.sync({ ...nothing, icons: [icon] }, 0.5);
        expect(standIns.icons[0].rotation.y).toBeGreaterThan(turned);
        expect(standIns.icons[1].visible).toBe(false);
    });

    test('a rocket is drawn where it is, pointing the way it is going', () => {
        const dir = [0.6, 0.0, -0.8];
        standIns.sync({ ...nothing, rockets: [{ pos: [10, 30, -50], dir, flown: 60 }] });
        const mesh = standIns.rockets[0];
        expect(mesh.visible).toBe(true);
        expect(mesh.position.toArray()).toEqual([10, 30, -50]);
        // Its long axis lies along its flight.
        const axis = new THREE.Vector3(0, 0, 1).applyQuaternion(mesh.quaternion);
        expect(Math.abs(axis.x * dir[0] + axis.y * dir[1] + axis.z * dir[2])).toBeCloseTo(1, 6);
        expect(standIns.rockets[1].visible).toBe(false);
    });

    test('EVERYTHING HERE TAKES SCENE FOG: none of it glows through the dust', () => {
        scene.traverse((object) => {
            if (object.material) expect([object.name, object.material.fog]).toEqual([object.name, true]);
        });
    });
});
