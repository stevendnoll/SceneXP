// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * What a round hit (www/titan/js/zones.js).
 *
 * Pure arithmetic: a ray against boxes hung on the skeleton. The claim that
 * those boxes are the ones on the screen is made in tests/titan-drawn, on
 * real three.js. This file holds the arithmetic itself, which zone wins, and
 * one measurement the PRD asks for before any multiplier is tuned (8.5.2):
 * how many pixels each weak point is on a phone when a titan has just
 * walked out of the fog.
 */

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const { BONES, buildOf, framesOf, pointIn, boxOf, kneeBoxOf } = await import('../www/titan/js/rig.js');
const {
    ZONES, WEAK, shapesOf, multiplierOf, isWeak, localOf, rayBox, firstHit, worldOf,
    distanceToBox, burstOn, onBox, cornersOf
} = await import('../www/titan/js/zones.js');
const { fovFor } = await import('../www/titan/js/stage.js');

const KINDS = Object.keys(CONFIG.titans.kinds);
const EYE = [0, CONFIG.seat.eyeHeight, 0];
const IDENTITY = { o: [0, 0, 0], m: [1, 0, 0, 0, 1, 0, 0, 0, 1] };
const unit = (v) => { const n = Math.hypot(...v); return v.map((c) => c / n); };
const toward = (from, to) => unit([to[0] - from[0], to[1] - from[1], to[2] - from[2]]);

/** A walker standing square, straight ahead, facing the gun. */
function standing(kind = 'walker', range = 380, pose = {}) {
    const build = buildOf(kind, CONFIG.titans);
    const frames = framesOf(build, pose, { x: 0, y: build.hipHeight, z: -range, heading: 0 });
    return { build, frames, shapes: shapesOf(build) };
}

describe('a ray against one box', () => {
    const box = { center: [0, 0, -10], half: [1, 2, 3] };

    test('it enters at the near face, and the distance is along the ray', () => {
        expect(rayBox([0, 0, 0], [0, 0, -1], IDENTITY, box)).toBeCloseTo(7, 12);
        // From the side, at an angle: the x = 1 face, reached at 45 degrees.
        const t = rayBox([5, 0, -6], unit([-1, 0, -1]), IDENTITY, box);
        expect(t).toBeCloseTo(4 * Math.SQRT2, 12);
    });

    test('a ray beside it, past it, or pointed away misses', () => {
        expect(rayBox([1.01, 0, 0], [0, 0, -1], IDENTITY, box)).toBeNull();
        expect(rayBox([0, 2.01, 0], [0, 0, -1], IDENTITY, box)).toBeNull();
        expect(rayBox([0, 0, 0], [0, 0, 1], IDENTITY, box)).toBeNull();
        // Parallel to a pair of faces and inside them is a hit. Outside is not.
        expect(rayBox([0.99, 1.99, 0], [0, 0, -1], IDENTITY, box)).toBeCloseTo(7, 12);
    });

    test('a ray that starts inside enters at zero, never behind itself', () => {
        expect(rayBox([0, 0, -10], [0, 0, -1], IDENTITY, box)).toBe(0);
        expect(rayBox([0, 0, -12.9], unit([1, 1, 0]), IDENTITY, box)).toBe(0);
    });

    test('the box turns and moves with its bone', () => {
        // The same box on a bone a quarter turn about +Y and forty meters off.
        const c = Math.cos(Math.PI / 2);
        const s = Math.sin(Math.PI / 2);
        const frame = { o: [40, 5, 0], m: [c, 0, s, 0, 1, 0, -s, 0, c] };
        // Its center (0, 0, -10) is now at (40 - 10, 5, 0) and its long
        // side lies along the world's X.
        pointIn(frame, box.center).forEach((v, i) => expect(v).toBeCloseTo([30, 5, 0][i], 9));
        expect(rayBox([30, 5, 20], [0, 0, -1], frame, box)).toBeCloseTo(19, 9);
        expect(rayBox([0, 5, 0], [1, 0, 0], frame, box)).toBeCloseTo(27, 9);
        expect(rayBox([30, 5, 20], [0, 0, 1], frame, box)).toBeNull();
        // A world point goes into the bone's frame and comes back.
        const p = [31.5, 6.25, -0.75];
        const back = pointIn(frame, localOf(frame, p));
        back.forEach((v, i) => expect(v).toBeCloseTo(p[i], 12));
    });
});

describe('the boxes a titan is scored against', () => {
    test('sixteen: one a bone, from the box it is drawn as, and a block on each knee', () => {
        for (const kind of KINDS) {
            const build = buildOf(kind, CONFIG.titans);
            const shapes = shapesOf(build);
            expect(shapes).toHaveLength(BONES.length + 2);
            for (const bone of BONES) {
                const shape = shapes.find((one) => one.name === bone.name);
                const box = boxOf(build, bone);
                expect(shape.bone).toBe(bone.name);
                expect(shape.center).toEqual(box.center);
                expect(shape.half).toEqual(box.size.map((v) => v / 2));
            }
            for (const which of ['L', 'R']) {
                const knee = shapes.find((one) => one.name === `knee${which}`);
                expect(knee).toMatchObject({ bone: `shin${which}`, zone: 'knee', side: which });
                expect(knee.half).toEqual(kneeBoxOf(build).size.map((v) => v / 2));
            }
        }
    });

    test('each bone is one zone, and a limb knows its side', () => {
        const zones = Object.fromEntries(shapesOf(buildOf('walker', CONFIG.titans)).map((s) => [s.name, [s.zone, s.side]]));
        expect(zones).toEqual({
            pelvis: ['body', null], chest: ['chest', null], neck: ['neck', null], head: ['head', null],
            upperArmL: ['body', 'L'], forearmL: ['body', 'L'], thighL: ['body', 'L'], shinL: ['body', 'L'], footL: ['body', 'L'],
            upperArmR: ['body', 'R'], forearmR: ['body', 'R'], thighR: ['body', 'R'], shinR: ['body', 'R'], footR: ['body', 'R'],
            kneeL: ['knee', 'L'], kneeR: ['knee', 'R']
        });
    });

    test('the knee\'s block is wider and deeper than the leg above and below it, so a round meets it first', () => {
        for (const kind of KINDS) {
            const build = buildOf(kind, CONFIG.titans);
            const [w, h, d] = kneeBoxOf(build).size;
            expect(w).toBeGreaterThan(Math.max(build.thick.thigh[0], build.thick.shin[0]));
            expect(d).toBeGreaterThan(Math.max(build.thick.thigh[1], build.thick.shin[1]));
            // And short enough that most of the leg is still leg.
            expect(h).toBeLessThan(build.leg * 0.3);
        }
    });

    test('the head is worth most and everywhere else is worth one (PRD 8.5)', () => {
        const worth = ZONES.map((zone) => multiplierOf(zone, CONFIG.zones));
        expect(ZONES).toEqual(['head', 'neck', 'knee', 'chest', 'body']);
        for (let i = 1; i < worth.length; i++) expect(worth[i]).toBeLessThan(worth[i - 1]);
        expect(worth[worth.length - 1]).toBe(1);
        expect(multiplierOf('elbow', CONFIG.zones)).toBe(1);
        // THE WEAK POINTS ARE THE THREE SMALL ONES. The chest takes more
        // damage too, and is not one: it is thirty meters wide and is
        // where anybody aims, so a mark for it is a mark on every round.
        expect(WEAK).toEqual(['head', 'neck', 'knee']);
        expect(ZONES.map(isWeak)).toEqual([true, true, true, false, false]);
        expect(multiplierOf('chest', CONFIG.zones)).toBeGreaterThan(1);
        // Every weak point is worth more than the chest is.
        for (const zone of WEAK) expect(multiplierOf(zone, CONFIG.zones)).toBeGreaterThan(multiplierOf('chest', CONFIG.zones));
    });
});

describe('the first thing a round meets', () => {
    test('aimed at each zone\'s middle from the gun, it hits that zone', () => {
        for (const kind of KINDS) {
            const { frames, shapes } = standing(kind);
            for (const shape of shapes) {
                // A foot's middle is behind the knee's block from here only
                // if something is wrong: every box's middle is in the open.
                const middle = pointIn(frames[shape.bone], shape.center);
                const front = [middle[0], middle[1], middle[2] + shape.half[2]];
                const hit = firstHit(EYE, toward(EYE, front), shapes, frames, CONFIG.zones);
                expect([kind, shape.name, hit && hit.shape.name]).toEqual([kind, shape.name, shape.name]);
                // The point is on the ray, and is the same place said two ways.
                const again = worldOf(frames, hit.shape.bone, hit.local);
                again.forEach((v, i) => expect(v).toBeCloseTo(hit.point[i], 9));
                expect(Math.hypot(hit.point[0] - EYE[0], hit.point[1] - EYE[1], hit.point[2] - EYE[2])).toBeCloseTo(hit.t, 9);
            }
        }
    });

    test('a round at the knee is a knee hit, though the thigh and the shin are there too', () => {
        const { build, frames, shapes } = standing('walker', 200);
        const knee = frames.shinL.o;
        // Across the block's height: its top quarter overlaps the thigh,
        // its bottom quarter the shin, and it is the knee the whole way.
        for (const dy of [-0.4, -0.2, 0, 0.2, 0.4]) {
            const at = [knee[0], knee[1] + dy * build.knee[1], knee[2]];
            expect(firstHit(EYE, toward(EYE, at), shapes, frames, CONFIG.zones).shape.name).toBe('kneeL');
        }
        // A little above the block it is the thigh, and below it the shin.
        const above = [knee[0], knee[1] + build.knee[1] * 0.9, knee[2]];
        const below = [knee[0], knee[1] - build.knee[1] * 0.9, knee[2]];
        expect(firstHit(EYE, toward(EYE, above), shapes, frames, CONFIG.zones).shape.name).toBe('thighL');
        expect(firstHit(EYE, toward(EYE, below), shapes, frames, CONFIG.zones).shape.name).toBe('shinL');
    });

    test('AN ARM IN FRONT OF THE CHEST TAKES THE ROUND', () => {
        const down = standing('walker', 380);
        const chest = pointIn(down.frames.chest, [0, down.build.chest / 2, 0]);
        const dir = toward(EYE, [chest[0] + 4, chest[1] + 8, chest[2]]);
        expect(firstHit(EYE, dir, down.shapes, down.frames, CONFIG.zones).shape.name).toBe('chest');
        // The same shot with the left arm brought across the body.
        const across = standing('walker', 380, { upperArmL: { x: -1.2, z: -0.75 }, forearmL: { x: -0.2 } });
        const hit = firstHit(EYE, dir, across.shapes, across.frames, CONFIG.zones);
        expect(hit.shape.name).toBe('forearmL');
        expect(hit.shape.zone).toBe('body');
        // And it is nearer than the chest behind it.
        const behind = rayBox(EYE, dir, across.frames.chest, across.shapes.find((s) => s.name === 'chest'));
        expect(hit.t).toBeLessThan(behind);
    });

    test('where two boxes are entered at the same distance, the dearer zone has it', () => {
        const frames = { a: IDENTITY, b: IDENTITY };
        const body = { name: 'a', bone: 'a', zone: 'body', side: null, center: [0, 0, -10], half: [2, 2, 2] };
        const head = { name: 'b', bone: 'b', zone: 'head', side: null, center: [0, 0, -9], half: [1, 1, 1] };
        for (const shapes of [[body, head], [head, body]]) {
            expect(firstHit([0, 0, 0], [0, 0, -1], shapes, frames, CONFIG.zones).shape.zone).toBe('head');
        }
        // But nearer is nearer, whatever it is worth.
        const shield = { ...body, center: [0, 0, -5] };
        expect(firstHit([0, 0, 0], [0, 0, -1], [head, shield], frames, CONFIG.zones).shape.zone).toBe('body');
    });

    test('a round past the titan hits nothing', () => {
        const { build, frames, shapes } = standing('walker', 380);
        expect(firstHit(EYE, toward(EYE, [build.shoulderHalf + 30, 60, -380]), shapes, frames, CONFIG.zones)).toBeNull();
        expect(firstHit(EYE, toward(EYE, [0, build.height + 5, -380]), shapes, frames, CONFIG.zones)).toBeNull();
        // Between the legs.
        expect(firstHit(EYE, toward(EYE, [0, 10, -380]), shapes, frames, CONFIG.zones)).toBeNull();
    });
});

describe('a burst beside a titan', () => {
    const { build, frames, shapes } = standing('walker', 200);

    test('distance to a box is zero inside it and straight-line outside', () => {
        const chest = shapes.find((s) => s.name === 'chest');
        const middle = pointIn(frames.chest, chest.center);
        expect(distanceToBox(middle, frames.chest, chest)).toBe(0);
        const out = [middle[0] + chest.half[0] + 3, middle[1], middle[2]];
        expect(distanceToBox(out, frames.chest, chest)).toBeCloseTo(3, 9);
        const corner = [middle[0] + chest.half[0] + 3, middle[1] + chest.half[1] + 4, middle[2]];
        expect(distanceToBox(corner, frames.chest, chest)).toBeCloseTo(5, 9);
    });

    test('it reaches the nearest box, and says how far it is', () => {
        // Just above the knee's block, in front of the thigh: nearest is the
        // thigh, though the knee is inside seven meters too.
        const knee = frames.shinL.o;
        const at = [knee[0], knee[1] + build.knee[1] / 2 + 2, knee[2] + build.thick.thigh[1] / 2 + 1];
        const reached = burstOn(at, 7, shapes, frames);
        expect(reached.shape.name).toBe('thighL');
        expect(reached.distance).toBeCloseTo(1, 6);
        expect(Object.keys(reached).sort()).toEqual(['distance', 'shape']);
        // Just short of it, nothing; and well clear of the titan, nothing.
        expect(burstOn(at, 0.99, shapes, frames)).toBeNull();
        expect(burstOn(at, 1.01, shapes, frames).shape.name).toBe('thighL');
        expect(burstOn([knee[0] + 60, knee[1], knee[2]], 7, shapes, frames)).toBeNull();
    });

    test('ON A BOX: the nearest point of a box to a point outside it is on its face, and a point inside is itself', () => {
        const chest = shapes.find((shape) => shape.name === 'chest');
        const [cx, cy, cz] = chest.center;
        const [hx, hy, hz] = chest.half;
        // Straight out from the front face: onto the face, the other two kept.
        expect(onBox([cx + 2, cy + 3, cz + hz + 9], chest)).toEqual([cx + 2, cy + 3, cz + hz]);
        // Out past a corner: the corner.
        expect(onBox([cx - hx - 4, cy + hy + 5, cz - hz - 1], chest)).toEqual([cx - hx, cy + hy, cz - hz]);
        // Inside, and on a face, untouched.
        expect(onBox([cx + 1, cy - 2, cz + 3], chest)).toEqual([cx + 1, cy - 2, cz + 3]);
        expect(onBox([cx + hx, cy, cz], chest)).toEqual([cx + hx, cy, cz]);
    });
});

describe('HOW BIG EACH WEAK POINT IS ON A PHONE, when a titan has just emerged (PRD 8.5.2)', () => {
    // A phone held upright, 390 by 844 CSS pixels, through the game's lens.
    const W = 390;
    const H = 844;
    const focal = (H / 2) / Math.tan(fovFor(W / H, CONFIG.lens) * Math.PI / 360);

    /** A box's width and height on the screen, in pixels, the gun level. */
    function pixels(frames, shape) {
        const pts = cornersOf(frames[shape.bone], shape).map((c) => [focal * c[0] / -c[2], focal * (c[1] - EYE[1]) / -c[2]]);
        const span = (i) => Math.max(...pts.map((p) => p[i])) - Math.min(...pts.map((p) => p[i]));
        return [span(0), span(1)];
    }

    test('measured on the smallest titan: the chest is a thumb wide, the head and knees about half that, the neck a skill shot', () => {
        const { frames, shapes } = standing('walker', CONFIG.stages.emerged);
        const size = Object.fromEntries(shapes.filter((s) => s.zone !== 'body').map((s) => [s.name, pixels(frames, s)]));
        // Measured 2026-11-23: chest 53 by 49, head 23 by 29, knee 22 by 16,
        // neck 14 by 13. Each floor is the measurement less about a tenth.
        expect(size.chest[0]).toBeGreaterThan(47);
        expect(size.chest[1]).toBeGreaterThan(44);
        expect(size.head[0]).toBeGreaterThan(20);
        expect(size.head[1]).toBeGreaterThan(26);
        expect(size.kneeL[0]).toBeGreaterThan(19);
        expect(size.kneeL[1]).toBeGreaterThan(14);
        expect(size.neck[0]).toBeGreaterThan(12);
        expect(size.neck[1]).toBeGreaterThan(11);
        // The order the multipliers assume: the dearer, the smaller. (The
        // knee is dearer than the chest and far smaller. It is about as wide
        // as the head and half as tall, and nearer the eye line.)
        const area = (name) => size[name][0] * size[name][1];
        expect(area('neck')).toBeLessThan(area('head'));
        expect(area('head')).toBeLessThan(area('chest'));
        expect(area('kneeL')).toBeLessThan(area('chest'));
    });

    test('and every other kind is larger, so every zone on it is too', () => {
        const walker = standing('walker', CONFIG.stages.emerged);
        for (const kind of KINDS.filter((k) => k !== 'walker')) {
            const other = standing(kind, CONFIG.stages.emerged);
            for (const name of ['head', 'neck', 'kneeL']) {
                const a = pixels(walker.frames, walker.shapes.find((s) => s.name === name));
                const b = pixels(other.frames, other.shapes.find((s) => s.name === name));
                expect([kind, name, b[1] > a[1]]).toEqual([kind, name, true]);
            }
        }
    });
});
