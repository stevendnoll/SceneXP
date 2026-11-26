// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The weight of things, felt at the seat (www/titan/js/shake.js).
 *
 * WHAT IS HELD HERE. One number that only ever fades. A near thing jolts
 * and a far thing hardly does, a larger thing more than a smaller. The view
 * never turns more than about a degree. It decides nothing, since only the
 * camera is moved. And there is none of it under calmer effects.
 */
import { readFile } from 'node:fs/promises';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const { createShake, kick, stepShake, joltAt, footJolt, breachJolt, offsetOf } = await import('../www/titan/js/shake.js');
const { buildOf } = await import('../www/titan/js/rig.js');
const { laneOf } = await import('../www/titan/js/titans.js');
const { rangeOf } = await import('../www/titan/js/field.js');

const S = CONFIG.shake;
const DEG = Math.PI / 180;

describe('the house rules', () => {
    test('shake.js is pure and imports nothing: it has no way to reach the rules or the gun', async () => {
        const source = await readFile(new URL('../www/titan/js/shake.js', import.meta.url), 'utf8');
        expect(source).not.toMatch(/\bTHREE\b\./);
        expect(source).not.toMatch(/Math\.random|Date\.now|performance\.|document\.|window\./);
        expect([...source.matchAll(/^import /gm)]).toHaveLength(0);
    });

    test('main.js moves the camera only: after it is aimed, and never the aim the rules read', async () => {
        const source = await readFile(new URL('../www/titan/js/main.js', import.meta.url), 'utf8');
        // (`base`: where a shot has put the eye, and its roll, which the
        // shake is about: a loss's mount giving way, TASKS T9c. The seat,
        // level, unless a shot says.)
        const from = source.indexOf('function jolt(delta, zoom = 1, base = { y: EYE.y, roll: 0 }) {');
        expect(from).toBeGreaterThan(0);
        const jolt = source.slice(from, source.indexOf(' * Look through the gun\'s sight at `zoom`.'));
        expect(jolt.length).toBeGreaterThan(200);
        expect(jolt.length).toBeLessThan(1200);
        // THROUGH THE SIGHT A TREMOR IS MAGNIFIED WITH EVERYTHING ELSE, so
        // the turn is less by the zoom, and the frame shakes as far as it
        // ever did. The zoom is handed in: it is not read from the gun.
        expect(jolt).toContain('stage.camera.rotation.x += off.pitch / zoom;');
        expect(jolt).toContain('stage.camera.rotation.y += off.yaw / zoom;');
        expect(jolt).toContain('stage.camera.position.y = base.y + off.lift;');
        expect(jolt).toContain('stage.camera.rotation.z = base.roll + off.roll;');
        expect(jolt).not.toMatch(/aim\.|pointed|sim\./);
        // Aimed first, then shaken, then the rules are handed the aim as it
        // was. (A frame steps everything, `step`, and then draws: TASKS T9a.
        // The rules are handed the world's seconds, which an ending slows.)
        const frame = source.slice(source.indexOf('export function frame(delta) {'));
        expect(frame.indexOf('step(delta);')).toBeGreaterThan(0);
        expect(frame.indexOf('step(delta);')).toBeLessThan(frame.indexOf('stage.draw(delta);'));
        const stepped = source.slice(source.indexOf('function step(delta) {'));
        const shaken = stepped.indexOf('jolt(delta, pointed.zoomNow);');
        expect(shaken).toBeGreaterThan(0);
        expect(stepped.indexOf('aimCamera(stage.camera, pointed.yaw, pointed.pitch);')).toBeGreaterThan(0);
        expect(stepped.indexOf('aimCamera(stage.camera, pointed.yaw, pointed.pitch);')).toBeLessThan(shaken);
        expect(shaken).toBeLessThan(stepped.indexOf('frameGame(world, pointed)'));
        expect(jolt).toContain('offsetOf(shake, CONFIG.shake, isCalm())');
        // A shot's camera (the opening's, an ending's) is rolled as the shot
        // says (a loss's mount, giving way: TASKS T9c), and shaken about the
        // shot's own eye and roll, never the seat's.
        const placing = source.slice(source.indexOf('function placeCamera(at, delta) {'), source.indexOf('// ---- The endings'));
        expect(placing.indexOf('aimCamera(camera, at.yaw, at.pitch);')).toBeGreaterThan(0);
        expect(placing.indexOf('aimCamera(camera, at.yaw, at.pitch);')).toBeLessThan(placing.indexOf('camera.rotation.z = at.roll || 0;'));
        expect(placing).toContain('jolt(delta, at.zoom, { y: at.eye[1], roll: at.roll || 0 });');
    });
});

describe('one number, and it only ever fades', () => {
    test('at rest nothing moves, and a jolt adds up to one and never over', () => {
        const shake = createShake();
        expect(offsetOf(shake, S)).toEqual({ pitch: 0, yaw: 0, roll: 0, lift: 0 });
        expect(kick(shake, 0.3)).toBeCloseTo(0.3, 12);
        expect(kick(shake, 0.4)).toBeCloseTo(0.7, 12);
        expect(kick(shake, 0.9)).toBe(1);
        expect(kick(shake, -5)).toBe(1);
        expect(kick(shake, NaN)).toBe(1);
    });

    test('it drains at a steady rate to nothing and stays there, and a pause (no time) drains none of it', () => {
        const shake = createShake();
        kick(shake, 0.9);
        stepShake(shake, 0, S);
        expect(shake.trauma).toBeCloseTo(0.9, 12);
        stepShake(shake, 0.2, S);
        expect(shake.trauma).toBeCloseTo(0.9 - S.decay * 0.2, 12);
        let last = shake.trauma;
        for (let i = 0; i < 120; i++) {
            stepShake(shake, 1 / 60, S);
            expect(shake.trauma).toBeLessThanOrEqual(last);
            last = shake.trauma;
        }
        expect(shake.trauma).toBe(0);
        expect(offsetOf(shake, S)).toEqual({ pitch: 0, yaw: 0, roll: 0, lift: 0 });
        // The hardest jolt there is has gone in under a second.
        expect(1 / S.decay).toBeLessThan(1);
    });

    test('the same run shakes the same way: it is sines of its own clock, not chance', () => {
        const run = () => {
            const shake = createShake();
            const out = [];
            for (let i = 0; i < 90; i++) {
                if (i === 3) kick(shake, 0.8);
                if (i === 40) kick(shake, 0.5);
                stepShake(shake, 1 / 60, S);
                out.push(offsetOf(shake, S));
            }
            return out;
        };
        expect(run()).toEqual(run());
        // And it does move, both ways.
        const pitches = run().map((o) => o.pitch);
        expect(Math.max(...pitches)).toBeGreaterThan(0);
        expect(Math.min(...pitches)).toBeLessThan(0);
    });
});

describe('how far the view is moved', () => {
    /** The most each part is moved over a second of a held jolt. */
    function mostAt(trauma) {
        const most = { pitch: 0, yaw: 0, roll: 0, lift: 0 };
        for (let i = 0; i < 4000; i++) {
            const off = offsetOf({ trauma, t: i / 997 }, S);
            for (const key of Object.keys(most)) most[key] = Math.max(most[key], Math.abs(off[key]));
        }
        return most;
    }

    test('ABOUT A DEGREE AT THE VERY WORST: never more than the config\'s own most, in any direction, at any moment', () => {
        const worst = mostAt(1);
        expect(worst.pitch).toBeLessThanOrEqual(S.pitch + 1e-12);
        expect(worst.yaw).toBeLessThanOrEqual(S.yaw + 1e-12);
        expect(worst.roll).toBeLessThanOrEqual(S.roll + 1e-12);
        expect(worst.lift).toBeLessThanOrEqual(S.lift + 1e-12);
        expect(worst.pitch).toBeGreaterThan(S.pitch * 0.6);
        for (const key of ['pitch', 'yaw', 'roll']) expect(S[key]).toBeLessThan(1.3 * DEG);
        // The eye is never lifted over the parapet's top or dropped to it.
        expect(S.lift).toBeLessThan(0.5);
    });

    test('a harder jolt moves it more, and a small one is next to nothing: half the jolt is about a third of the movement', () => {
        const full = mostAt(1).pitch;
        const half = mostAt(0.5).pitch;
        const faint = mostAt(0.1).pitch;
        expect(half / full).toBeCloseTo(0.5 ** S.curve, 2);
        expect(faint).toBeLessThan(full * 0.05);
        expect(S.curve).toBeGreaterThan(1);
    });

    test('NONE OF IT UNDER CALMER EFFECTS, whatever has landed', () => {
        const shake = createShake();
        kick(shake, 1);
        stepShake(shake, 0.05, S);
        expect(offsetOf(shake, S, true)).toEqual({ pitch: 0, yaw: 0, roll: 0, lift: 0 });
        expect(offsetOf(shake, S, false).pitch).not.toBe(0);
    });
});

describe('what a thing is worth, by how large and how near', () => {
    const footOf = (kind) => { const build = buildOf(kind, CONFIG.titans); return build.footFront + build.footBack; };
    const standOf = (kind, lane) => rangeOf(laneOf(kind, lane, CONFIG).to);

    test('all of it inside the near distance, and less beyond, falling away', () => {
        const spec = { amount: 0.5, near: 100, power: 1.25 };
        expect(joltAt(40, spec)).toBe(0.5);
        expect(joltAt(100, spec)).toBe(0.5);
        expect(joltAt(200, spec)).toBeCloseTo(0.5 * 0.5 ** 1.25, 12);
        expect(joltAt(400, spec)).toBeLessThan(joltAt(200, spec));
        // Twice the thing is twice the jolt, and never over one.
        expect(joltAt(200, spec, 2)).toBeCloseTo(joltAt(200, spec) * 2, 12);
        expect(joltAt(10, spec, 9)).toBe(1);
    });

    test('A WALKER\'S STEP AT THE LINE IS FELT, and the same step where it emerges is not: a few pixels against a fraction of one', () => {
        const foot = footOf('walker');
        expect(foot).toBe(S.footfall.foot);
        const near = footJolt(standOf('walker', 3), foot, S);
        const far = footJolt(CONFIG.stages.emerged, foot, S);
        const moved = (jolt) => S.pitch * jolt ** S.curve;
        // On a 1080 pixel frame sixty degrees tall, a degree is eighteen pixels.
        const pixels = (jolt) => moved(jolt) / DEG * 18;
        expect(pixels(near)).toBeGreaterThan(3);
        expect(pixels(near)).toBeLessThan(10);
        expect(pixels(far)).toBeLessThan(1);
        expect(footJolt(700, foot, S)).toBeLessThan(0.05);
    });

    test('AN APEX SHAKES THE SEAT HARDER THAN A WALKER, though it stands further off', () => {
        const walker = footJolt(standOf('walker', 3), footOf('walker'), S);
        const apex = footJolt(standOf('apex', 3), footOf('apex'), S);
        expect(apex).toBeGreaterThan(walker);
        expect(apex).toBeLessThan(1);
    });

    test('A BLOW ON THE EMPLACEMENT IS THE HARDEST THING THERE IS, a boulder landing next, and the ground breaking far off only a tremor', () => {
        expect(S.blow).toBeGreaterThan(0.9);
        expect(S.rubble).toBeLessThan(S.blow);
        expect(S.rubble).toBeGreaterThan(footJolt(standOf('walker', 3), footOf('walker'), S));
        for (const kind of ['walker', 'apex']) {
            const range = rangeOf(laneOf(kind, 3, CONFIG).from);
            const tremor = breachJolt(range, buildOf(kind, CONFIG.titans).height, S);
            expect(tremor).toBeGreaterThan(0.03);
            expect(tremor).toBeLessThan(0.25);
        }
        expect(breachJolt(715, 200, S)).toBeCloseTo(breachJolt(715, 100, S) * 2, 12);
        // An air strike is marked no nearer than the radio allows, and at
        // that nearest it is a hard jolt, and far out a faint one.
        expect(joltAt(CONFIG.radio.air.nearest, S.strike)).toBeGreaterThan(0.7);
        expect(joltAt(CONFIG.radio.air.farthest, S.strike)).toBeLessThan(0.15);
    });
});
