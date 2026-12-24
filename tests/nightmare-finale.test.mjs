// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * How a night ends, staged (www/nightmare/js/finale.js, PRD 4.6 and 4.7).
 *
 * THE LOSS IS THE ONE EARNED SHOCK IN THE PIECE, AND NOTHING IN IT IS
 * LOUD. What is held here is its order, to the moment: silence first, with
 * the picture still lit, then the dark, then a third of a second of the
 * flashlight on the one that reached the seat, then one knock, then black,
 * then the card. And that a visitor who asks for less motion gets none of
 * the flash: the lights go out, the picture fades, and the knock comes in
 * the dark.
 *
 * The morning is the other one: the day comes up over them, and the card
 * follows a look round, or a press.
 */
const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const F = await import('../www/nightmare/js/finale.js');
const L = await import('../www/nightmare/js/light.js');
const CV = await import('../www/nightmare/js/carving.js');
const { fovFor, zoomedFov } = await import('../www/nightmare/js/stage.js');

const E = C.ending.lost;
const M = C.ending.won;
const DEG = Math.PI / 180;

describe('THE LOSS (PRD 4.7)', () => {
    test('its moments are in the PRD\'s order, and the whole of it is under three seconds', () => {
        expect(E.quiet).toBeLessThan(E.glimpse[0]);
        expect(E.glimpse[0]).toBeLessThan(E.glimpse[1]);
        expect(E.glimpse[1]).toBeLessThan(E.knock);
        expect(E.knock).toBeLessThan(E.black);
        expect(E.black).toBeLessThan(E.card);
        // Just under a second of silence with the picture still lit.
        expect(E.quiet).toBeGreaterThanOrEqual(0.8);
        expect(E.quiet).toBeLessThan(1);
        // THE GLIMPSE IS A THIRD OF A SECOND (2026-12-19, it was a fifth):
        // long enough for the eye to get from its eyes to its mouth and its
        // hands, and still far too short to study.
        expect(E.glimpse[1] - E.glimpse[0]).toBeCloseTo(0.35, 9);
        // The knock and the black follow it as closely as they did.
        expect(E.knock - E.glimpse[1]).toBeCloseTo(0.05, 9);
        expect(E.black - E.knock).toBeCloseTo(0.05, 9);
        // The dark before it is long enough to be dark.
        expect(E.glimpse[0] - E.quiet).toBeGreaterThanOrEqual(0.15);
        // The black is looked at before the card comes.
        expect(E.card - E.black).toBeGreaterThanOrEqual(1.2);
        expect(E.card).toBeLessThanOrEqual(3);
    });

    test('EVERY SOUND IS STOPPED FROM THE FIRST MOMENT, and the picture runs on, lit as it was', () => {
        for (const t of [0, 0.01, 0.4, E.quiet - 0.001]) {
            expect(F.lossAt(t, E)).toEqual({ quiet: true, lights: true, torch: 1, staged: false, knock: false, veil: false, card: false });
        }
        // It is quiet all the way through.
        for (let t = 0; t < E.card + 1; t += 0.05) expect(F.lossAt(t, E).quiet).toBe(true);
    });

    test('THEN THE LIGHTS GO OUT, and in that dark the one that reached the seat is put in front of the view', () => {
        for (const t of [E.quiet, E.quiet + 0.1, E.glimpse[0] - 0.001]) {
            expect(F.lossAt(t, E)).toEqual({ quiet: true, lights: false, torch: 0, staged: true, knock: false, veil: false, card: false });
        }
    });

    test('THE GLIMPSE: the flashlight back at half its strength, for a third of a second, and it does not fade', () => {
        for (const t of [E.glimpse[0], (E.glimpse[0] + E.glimpse[1]) / 2, E.glimpse[1] - 0.001]) {
            expect(F.lossAt(t, E)).toEqual({ quiet: true, lights: false, torch: E.dim, staged: true, knock: false, veil: false, card: false });
        }
        // Gone at its end, at once.
        expect(F.lossAt(E.glimpse[1], E).torch).toBe(0);
        // Half its strength: seen, and not the blaze it was a second ago.
        expect(E.dim).toBeGreaterThanOrEqual(0.4);
        expect(E.dim).toBeLessThanOrEqual(0.6);
        // The fire stays out through it: only the flashlight comes back.
        expect(F.lossAt(E.glimpse[0] + 0.05, E).lights).toBe(false);
    });

    test('one knock, then black, then the card, and nothing after that changes', () => {
        expect(F.lossAt(E.knock - 0.001, E).knock).toBe(false);
        expect(F.lossAt(E.knock, E)).toMatchObject({ knock: true, veil: false, torch: 0 });
        expect(F.lossAt(E.black - 0.001, E).veil).toBe(false);
        expect(F.lossAt(E.black, E)).toMatchObject({ knock: true, veil: true, torch: 0, card: false });
        expect(F.lossAt(E.card - 0.001, E).card).toBe(false);
        const end = { quiet: true, lights: false, torch: 0, staged: true, knock: true, veil: true, card: true };
        expect(F.lossAt(E.card, E)).toEqual(end);
        expect(F.lossAt(E.card + 60, E)).toEqual(end);
    });

    test('NOTHING IN IT IS UNDONE: once a thing has happened it stays happened, at any frame rate', () => {
        for (const glimpse of [true, false]) {
            for (const dt of [1 / 120, 1 / 60, 1 / 30]) {
                let was = F.lossAt(0, E, { glimpse });
                let shown = 0;
                for (let t = dt; t < E.card + 0.5; t += dt) {
                    const now = F.lossAt(t, E, { glimpse });
                    // The lights never come back on, the knock is not
                    // taken back, and the black does not lift.
                    if (!was.lights) expect(now.lights).toBe(false);
                    for (const key of ['staged', 'knock', 'veil', 'card']) if (was[key]) expect(now[key]).toBe(true);
                    if (now.torch === E.dim) shown += 1;
                    was = now;
                }
                // At thirty frames a second the glimpse is ten frames, and
                // it is one stretch of light: it never comes back.
                if (glimpse) expect(shown).toBeGreaterThanOrEqual(Math.floor(0.35 / dt) - 1);
                if (glimpse) expect(shown).toBeLessThanOrEqual(Math.ceil(0.35 / dt) + 1);
                else expect(shown).toBe(0);
            }
        }
    });

    test('A VISITOR WHO ASKS FOR LESS MOTION GETS NO FLASH: the picture fades from the moment the lights go, and the knock is in the dark', () => {
        const plain = (t) => F.lossAt(t, E, { glimpse: false });
        expect(plain(E.quiet - 0.001)).toEqual({ quiet: true, lights: true, torch: 1, staged: false, knock: false, veil: false, card: false });
        // The lights go, and the black comes down with them.
        expect(plain(E.quiet)).toEqual({ quiet: true, lights: false, torch: 0, staged: false, knock: false, veil: true, card: false });
        // The flashlight never comes back, and nobody is put in front of
        // the view.
        for (let t = E.quiet; t < E.card + 1; t += 0.01) {
            const now = plain(t);
            expect(now.torch).toBe(0);
            expect(now.staged).toBe(false);
            expect(now.veil).toBe(true);
        }
        // The knock and the card are when they are for everyone.
        expect(plain(E.knock).knock).toBe(true);
        expect(plain(E.knock - 0.001).knock).toBe(false);
        expect(plain(E.card).card).toBe(true);
        // And the fade is a real one: slower than the cut the glimpse ends on.
        expect(E.fade).toBeGreaterThanOrEqual(0.8);
        expect(E.quiet + E.fade).toBeLessThan(E.card - 0.5);
    });
});

describe('THE GLIMPSE\'S FRAME: where it is stood, and where the view is put', () => {
    const at = (frame) => ({ bearing: Math.atan2(frame.figure.x, -frame.figure.z), range: Math.hypot(frame.figure.x, frame.figure.z) });
    const turn = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

    test('at arm\'s length, reaching, a little to the right of the middle of the view, which is tipped up to its face', () => {
        // Looking away from the fire and the woodpile: nothing is in the way.
        const view = { yaw: -110 * DEG, pitch: -0.2 };
        const frame = F.glimpseFrame(view, C);
        expect(frame.yaw).toBe(view.yaw);
        expect(frame.pitch).toBe(E.pitch);
        expect(frame.figure.pose).toBe('reach');
        expect(at(frame).range).toBeCloseTo(E.range, 9);
        expect(turn(at(frame).bearing, frame.yaw)).toBeCloseTo(E.aside, 9);
        // TO THE RIGHT, where the beam is: the flashlight is in the right hand.
        expect(E.aside).toBeGreaterThan(0);
        expect(C.torch.hand.x).toBeGreaterThan(0);
        // Just out of its own reach, so it is whole in the frame.
        expect(E.range).toBeGreaterThan(C.figure.reach);
        expect(E.range).toBeLessThan(C.figure.reach + 0.4);
        // The view is tipped up at its face, inside what the seat allows.
        expect(E.pitch).toBeLessThanOrEqual(C.seat.pitchUp);
        const face = Math.atan2(C.figure.points.head - 0.25 - C.seat.eyeHeight, E.range);
        expect(Math.abs(E.pitch - face)).toBeLessThan(12 * DEG);
    });

    test('THE FLASHLIGHT IS ON ITS FACE IN THAT FRAME, at half strength, by the rule of light itself', () => {
        for (const degrees of [-110, 150, 80]) {
            const frame = F.glimpseFrame({ yaw: degrees * DEG, pitch: 0 }, C);
            const lit = L.lightFrom({ yaw: frame.yaw, pitch: frame.pitch, torch: true, fuel: 0 }, C);
            const head = { x: frame.figure.x, y: C.figure.points.head - 0.25, z: frame.figure.z };
            const shoulder = { x: frame.figure.x, y: C.figure.points.shoulder, z: frame.figure.z };
            // Well over the holding level even at half: it is SEEN.
            expect(L.lightWith(head, lit, C) * E.dim).toBeGreaterThan(C.light.hold * 4);
            expect(L.lightWith(shoulder, lit, C) * E.dim).toBeGreaterThan(C.light.hold * 4);
        }
    });

    test('IT IS AIMED AT THE ONE THAT CAME, WHATEVER ITS SIZE (2026-12-19): the beam is on a small one\'s face and on the tallest one\'s, as it is on a tall one\'s', () => {
        const K = C.watch.kinds;
        const face = C.figure.points.head - 0.25;
        const lightOn = (frame, size) => {
            const lit = L.lightFrom({ yaw: frame.yaw, pitch: frame.pitch, torch: true, fuel: 0 }, C);
            return L.lightWith({ x: frame.figure.x, y: face * size, z: frame.figure.z }, lit, C) * E.dim;
        };
        // A TALL ONE IS AS IT WAS: the config's own range and pitch, exactly.
        expect(F.glimpseAim(1, C)).toEqual({ range: E.range, pitch: E.pitch });
        expect(F.glimpseFrame({ yaw: 1, pitch: 0 }, C)).toEqual(F.glimpseFrame({ yaw: 1, pitch: 0 }, C, 1));
        expect(F.glimpseAim(0, C)).toEqual(F.glimpseAim(1, C));
        expect(F.glimpseAim(undefined, C)).toEqual(F.glimpseAim(1, C));

        for (const degrees of [-110, 150, 80]) {
            const view = { yaw: degrees * DEG, pitch: 0 };
            // WHAT WAS WRONG: at a tall one's angle a small one's face had
            // no light on it at all. The view looked over its head.
            const old = { ...F.glimpseFrame(view, C), pitch: E.pitch };
            expect(lightOn(old, K.small.size)).toBe(0);
            for (const kind of ['tall', 'small', 'giant']) {
                const size = K[kind].size;
                const frame = F.glimpseFrame(view, C, size);
                // Well over the holding level even at half: it is SEEN.
                expect(`${kind}: ${lightOn(frame, size) > C.light.hold * 4}`).toBe(`${kind}: true`);
                // Reaching, and in the frame: its face is within a quarter
                // of the view's height of the middle of it.
                expect(frame.figure.pose).toBe('reach');
                const range = Math.hypot(frame.figure.x, frame.figure.z);
                const up = Math.atan2(face * size - C.seat.eyeHeight, range);
                expect(Math.abs(frame.pitch - up)).toBeLessThan(C.lens.wideFov * DEG / 4);
                // Inside what the seat allows, and never looking down at one.
                expect(frame.pitch).toBeLessThanOrEqual(C.seat.pitchUp);
                expect(frame.pitch).toBeGreaterThan(0);
            }
        }
        // A small one is at arm's length like a tall one, and looked less
        // far up at. (It was level with the eye, when it was a child's
        // height: it is two meters now, 2026-12-20.) The tallest stands
        // back by its own size, as its arms are that much longer, and is
        // looked a long way up at.
        const small = F.glimpseAim(K.small.size, C);
        const giant = F.glimpseAim(K.giant.size, C);
        expect(small.range).toBe(E.range);
        expect(small.pitch).toBeLessThan(E.pitch - 8 * DEG);
        expect(small.pitch).toBeGreaterThan(20 * DEG);
        expect(giant.range).toBeCloseTo(E.range * K.giant.size, 12);
        expect(giant.pitch).toBeGreaterThan(E.pitch);
        // THE SAME PLACE ON EVERY FACE: where the middle of the beam falls
        // is as high up one of them as it is up a tall one.
        const tallAt = F.beamHeightAt(E.range, E.pitch, C);
        expect(tallAt).toBeGreaterThan(C.figure.points.shoulder);
        expect(tallAt).toBeLessThan(C.figure.points.head);
        expect(F.beamHeightAt(small.range, small.pitch, C)).toBeCloseTo(tallAt * K.small.size, 6);
        expect(F.beamHeightAt(giant.range, giant.pitch, C)).toBeCloseTo(tallAt * K.giant.size, 6);
        // And the beam is the hand's: it is under the middle of the view.
        expect(tallAt).toBeLessThan(C.seat.eyeHeight + E.range * Math.tan(E.pitch));
    });

    test('THE VIEW IS TURNED THE LEAST IT TAKES: a visitor who lost looking at the fire is not shown one standing in it', () => {
        const fire = Math.atan2(C.fire.at.x, -C.fire.at.z);
        const P = C.camp.woodpile;
        const pile = { x: Math.sin(P.bearing) * P.range, z: -Math.cos(P.bearing) * P.range };
        let turned = 0;
        for (let degrees = -180; degrees < 180; degrees += 2) {
            const view = { yaw: degrees * DEG, pitch: 0 };
            const frame = F.glimpseFrame(view, C);
            const { x, z } = frame.figure;
            // Never in the fire, never on the woodpile.
            expect(Math.hypot(x - C.fire.at.x, z - C.fire.at.z)).toBeGreaterThanOrEqual(C.watch.firePit + 0.25);
            expect(Math.hypot(x - pile.x, z - pile.z)).toBeGreaterThanOrEqual(0.7);
            // Always in front of the view it is given, where the beam is.
            expect(turn(at(frame).bearing, frame.yaw)).toBeCloseTo(E.aside, 9);
            expect(at(frame).range).toBeCloseTo(E.range, 9);
            // And the turn is small, in whole steps of five degrees.
            const by = Math.abs(turn(frame.yaw, view.yaw));
            expect(by).toBeLessThan(70 * DEG);
            expect(Math.abs(by / DEG - Math.round(by / DEG / 5) * 5)).toBeLessThan(1e-6);
            if (by > 0) turned += 1;
        }
        // Most views need no turn at all, and the ones at the fire and the
        // woodpile do.
        expect(turned).toBeGreaterThan(5);
        expect(turned).toBeLessThan(90);
        expect(Math.abs(turn(F.glimpseFrame({ yaw: fire - E.aside, pitch: 0 }, C).yaw, fire - E.aside))).toBeGreaterThan(0);
    });
});

describe('THE FACE (2026-12-20): one of them at the seat, shown three times, nearer each time', () => {
    const A = C.ending.face;
    const K = C.watch.kinds;
    const SIZES = [K.small.size, 1, K.tall.size, K.giant.size];
    const turn = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

    test('its moments: dark and silence, three frames with dark between them, black, and then the card or the lights', () => {
        expect(A.frames).toHaveLength(3);
        expect(A.hush).toBeGreaterThanOrEqual(0.3);
        expect(A.frames[0].at).toBeGreaterThanOrEqual(A.hush);
        A.frames.forEach((frame, i) => {
            // Long enough to be seen, and far too short to study.
            expect(frame.till - frame.at).toBeGreaterThanOrEqual(0.2);
            expect(frame.till - frame.at).toBeLessThanOrEqual(0.6);
            // And real dark before the next, for it to have moved in.
            if (i) expect(frame.at - A.frames[i - 1].till).toBeGreaterThanOrEqual(0.15);
        });
        // The last is the longest, and the black comes straight off it.
        const lengths = A.frames.map((frame) => frame.till - frame.at);
        expect(lengths[2]).toBeGreaterThan(Math.max(lengths[0], lengths[1]) * 1.5);
        expect(A.black).toBe(A.frames[2].till);
        // The black is looked at before anything else happens.
        expect(A.back - A.black).toBeGreaterThanOrEqual(0.6);
        expect(A.card - A.black).toBeGreaterThanOrEqual(1.2);
        expect(A.back).toBeLessThan(A.card);
        expect(A.card).toBeLessThanOrEqual(3.5);
    });

    test('NEVER MORE THAN THREE FLASHES IN A SECOND (PRD 12): three frames are three, and no second holds a fourth', () => {
        const starts = A.frames.map((frame) => frame.at);
        expect(starts.length).toBeLessThanOrEqual(C.comfort.most);
        for (const at of starts) expect(starts.filter((other) => other >= at && other < at + C.comfort.window).length).toBeLessThanOrEqual(C.comfort.most);
        // Nor does one frame flicker: the light in it is one level.
        A.frames.forEach((frame, i) => {
            const levels = new Set();
            for (let t = frame.at; t < frame.till; t += 1 / 240) levels.add(F.faceAt(t, A).torch);
            expect([...levels]).toEqual([A.frames[i].dim]);
        });
    });

    test('NEARER EACH TIME, and at the last its face is in the visitor\'s own', () => {
        const [first, second, last] = A.frames;
        expect(second.range).toBeLessThan(first.range - 0.4);
        expect(last.range).toBeLessThan(second.range - 0.3);
        expect(last.range).toBeLessThan(1.1);
        expect(last.range).toBeGreaterThan(0.7);
        // Lower each time, until it is level with the eye.
        expect(second.above).toBeLessThan(first.above);
        expect(last.above).toBeLessThan(second.above);
        expect(last.above).toBeLessThan(0.15);
        // Closer in the lens too, and lit less as it comes (near, a
        // flashlight at full strength is a white shape and no face).
        expect(second.zoom).toBeGreaterThan(first.zoom);
        expect(last.zoom).toBeGreaterThan(second.zoom);
        expect(last.zoom).toBeLessThanOrEqual(C.lens.zoom.max);
        expect(second.dim).toBeLessThan(first.dim);
        expect(last.dim).toBeLessThan(second.dim);
        // Coming, and then there.
        expect(A.frames.map((frame) => frame.pose)).toEqual(['lunge', 'lunge', 'maw']);
    });

    test('WHAT IS TRUE OF EACH MOMENT: silence from the first, a frame or the dark, the shriek from the first frame to the black', () => {
        const [first, second, last] = A.frames;
        expect(F.faceAt(0, A)).toEqual({ quiet: true, frame: -1, stage: 0, torch: 0, shriek: false, veil: false, card: false, back: false });
        expect(F.faceAt(first.at + 0.01, A)).toEqual({ quiet: true, frame: 0, stage: 0, torch: first.dim, shriek: true, veil: false, card: false, back: false });
        expect(F.faceAt(first.till + 0.01, A)).toEqual({ quiet: true, frame: -1, stage: 1, torch: 0, shriek: true, veil: false, card: false, back: false });
        expect(F.faceAt(second.at + 0.01, A)).toMatchObject({ frame: 1, stage: 1, torch: second.dim, shriek: true });
        expect(F.faceAt(second.till + 0.01, A)).toMatchObject({ frame: -1, stage: 2, torch: 0, shriek: true, veil: false });
        expect(F.faceAt(last.at + 0.01, A)).toMatchObject({ frame: 2, stage: 2, torch: last.dim, shriek: true, veil: false });
        // CUT DEAD: the sound and the picture go together.
        expect(F.faceAt(A.black, A)).toEqual({ quiet: true, frame: -1, stage: 2, torch: 0, shriek: false, veil: true, card: false, back: false });
        // It is quiet all the way through.
        for (let t = 0; t < A.card + 1; t += 0.05) expect(F.faceAt(t, A).quiet).toBe(true);
    });

    test('IT IS NEVER SEEN TO MOVE: where it stands changes only in the dark, and nothing in it is undone, at any frame rate', () => {
        for (const rate of [144, 60, 30, 17]) {
            let was = F.faceAt(0, A);
            let shrieked = false;
            let veiled = false;
            const lit = [];
            for (let t = 0; t <= A.card + 0.5; t += 1 / rate) {
                const now = F.faceAt(t, A);
                // Put somewhere new: only with the light off, before and after.
                if (now.stage !== was.stage) {
                    expect(now.frame).toBe(-1);
                    expect(now.stage).toBe(was.stage + 1);
                }
                // And lit where it was put.
                if (now.frame >= 0) {
                    expect(now.frame).toBe(now.stage);
                    if (lit[lit.length - 1] !== now.frame) lit.push(now.frame);
                }
                if (now.shriek) shrieked = true;
                if (shrieked && !now.shriek) expect(now.veil).toBe(true);
                if (veiled) expect(now.veil).toBe(true);
                veiled = now.veil;
                was = now;
            }
            // Every frame was seen, in order, even at seventeen a second.
            expect(lit).toEqual([0, 1, 2]);
        }
    });

    test('THE END OF A NIGHT AND A GRAB ARE THE SAME FACE: one goes to its card, and the other gives the lights back', () => {
        for (let t = 0; t < A.black; t += 0.03) expect(F.faceAt(t, A, { over: false })).toEqual(F.faceAt(t, A, { over: true }));
        // The loss.
        expect(F.faceAt(A.card - 0.01, A)).toMatchObject({ veil: true, card: false, back: false });
        expect(F.faceAt(A.card, A)).toMatchObject({ veil: true, card: true, back: false });
        expect(F.faceAt(A.card + 9, A)).toMatchObject({ veil: true, card: true, back: false });
        // A grab that is thrown off, in the dark.
        expect(F.faceAt(A.back - 0.01, A, { over: false })).toMatchObject({ veil: true, card: false, back: false });
        expect(F.faceAt(A.back, A, { over: false })).toMatchObject({ veil: false, card: false, back: true, torch: 0, frame: -1 });
        expect(F.faceAt(A.card + 9, A, { over: false })).toMatchObject({ veil: false, card: false, back: true });
    });

    test('A VISITOR WHO ASKS FOR LESS MOTION IS SHOWN NONE OF IT: black from the first moment, no frame, and the rest as it is', () => {
        for (let t = 0; t <= A.card + 0.5; t += 0.02) {
            const now = F.faceAt(t, A, { glimpse: false, over: false });
            expect(now.frame).toBe(-1);
            expect(now.stage).toBe(-1);
            expect(now.torch).toBe(0);
            expect(now.veil).toBe(t < A.back);
            expect(now.back).toBe(t >= A.back);
        }
        expect(F.faceAt(A.card, A, { glimpse: false })).toMatchObject({ veil: true, card: true });
    });

    test('THE BEAM IS THE HAND\'S, so it is leaned onto a thing that close: up and to the left, more the nearer it is', () => {
        const H = C.torch.hand;
        const near = F.beamOnto(0.9, C);
        const far = F.beamOnto(8, C);
        // The hand is to the right of the eye and below it.
        expect(H.x).toBeGreaterThan(0);
        expect(H.y).toBeLessThan(0);
        expect(near.x).toBeLessThan(0);
        expect(near.y).toBeGreaterThan(0);
        expect(Math.abs(near.x)).toBeGreaterThan(Math.abs(far.x) * 5);
        expect(near.y).toBeGreaterThan(far.y * 5);
        // Far off there is next to nothing to lean.
        expect(Math.hypot(far.x, far.y)).toBeLessThan(3 * DEG);
        // And the lean is exactly what puts it there: a ray from the hand,
        // leaned so, passes through the point straight ahead of the eye.
        for (const distance of [0.7, 0.96, 1.6, 2.6]) {
            const lean = F.beamOnto(distance, C);
            const out = distance + H.z;
            expect(H.x + Math.tan(lean.x) * out).toBeCloseTo(0, 9);
            expect(H.y + Math.tan(lean.y) * out).toBeCloseTo(0, 9);
        }
        // Nothing is asked of a thing at no distance at all.
        expect(Number.isFinite(F.beamOnto(0, C).x)).toBe(true);
    });

    /** A point of one of them as it is stood in a frame, facing the seat:
     *  `side` to its own left, `y` up and `fore` to its front of its feet
     *  (the axes light.js `figurePoints` places a figure's points by). */
    const placed = (G, side, y, fore) => {
        const range = Math.hypot(G.figure.x, G.figure.z);
        const ax = -G.figure.z / range;
        const az = G.figure.x / range;
        const fx = -G.figure.x / range;
        const fz = -G.figure.z / range;
        return { x: G.figure.x + ax * side + fx * fore, y: y + G.figure.y, z: G.figure.z + az * side + fz * fore };
    };
    /** Where the middle of its face is in a frame: brow to open mouth, and
     *  the front of the mask (carving.js `faceIn`). */
    const faceOf = (G, size) => {
        const face = CV.faceIn(G.figure.pose, C.figure.height * size);
        return placed(G, face.side, face.y, face.fore);
    };
    /** Where a point is in the picture a frame is drawn as, on a screen of
     *  a shape: `{ h, v }`, each 0 in the middle and 1 at the edge (right,
     *  and top), and whether it is in front of the lens at all. */
    const inPicture = (G, point, aspect) => {
        const half = Math.tan(zoomedFov(fovFor(aspect, C.lens), G.zoom) * DEG / 2);
        const forward = point.x * Math.sin(G.yaw) - point.z * Math.cos(G.yaw);
        const right = point.x * Math.cos(G.yaw) + point.z * Math.sin(G.yaw);
        const up = point.y - C.seat.eyeHeight;
        const ahead = forward * Math.cos(G.pitch) + up * Math.sin(G.pitch);
        const over = -forward * Math.sin(G.pitch) + up * Math.cos(G.pitch);
        return { h: right / ahead / (half * aspect), v: over / ahead / half, ahead };
    };
    /** Every corner of what is cut into its mask (brow, nose, hollows,
     *  eyes, mouth), as the carving cuts it for a pose, in the picture. */
    const features = (G, size, aspect) => {
        const pieces = CV.piecesOf(1009, CV.poseOf(G.figure.pose, null), { height: C.figure.height * size });
        const names = new Set(CV.BLOCKS.filter((block) => block.face).map((block) => block.name));
        const out = [];
        for (const piece of pieces) {
            if (!names.has(piece.block)) continue;
            for (const [x, y, z] of piece.corners) out.push({ block: piece.block, ...inPicture(G, placed(G, x, y, z), aspect) });
        }
        return out;
    };
    const WIDE = 16 / 9;
    const UPRIGHT = 9 / 19.5;

    test('EACH FRAME, FOR EVERY SIZE OF THEM: its face is where the frame says, the view is on it, and it has come down to somebody sitting', () => {
        const view = { yaw: -100 * DEG, pitch: 0.1 };
        for (const size of SIZES) {
            A.frames.forEach((frame) => {
                const G = F.faceFrame(view, C, size, frame);
                const face = faceOf(G, size);
                // As far out as the frame says, for its size, and as high:
                // or, for one not that tall, as high as it is.
                expect(Math.hypot(face.x, face.z)).toBeCloseTo(frame.range * size, 6);
                const standing = CV.faceIn(frame.pose, C.figure.height * size).y;
                const wanted = C.seat.eyeHeight + frame.above;
                expect(face.y).toBeCloseTo(Math.min(wanted, standing), 6);
                // THE VIEW IS AIMED AT ITS FACE, wherever that is.
                expect(turn(Math.atan2(face.x, -face.z), G.yaw)).toBeCloseTo(0, 6);
                expect(G.pitch).toBeCloseTo(Math.atan2(face.y - C.seat.eyeHeight, frame.range * size), 9);
                expect(G.pitch).toBeLessThanOrEqual(C.seat.pitchUp);
                // IT IS STOOD LOWER, never higher: three meters of it
                // standing has its face in the branches.
                expect(G.figure.y).toBeLessThanOrEqual(0);
                if (standing > wanted) expect(G.figure.y).toBeCloseTo(wanted - standing, 9);
                expect(G.figure.pose).toBe(frame.pose);
                expect(G.zoom).toBe(frame.zoom);
                // Bigger, it is farther back and lit as much more.
                expect(G.dim).toBeCloseTo(frame.dim * size, 12);
            });
        }
        // The big ones are brought a long way down, and at the last every
        // one of them is level with the eye.
        expect(F.faceFrame(view, C, K.giant.size, A.frames[2]).figure.y).toBeLessThan(-2);
        for (const size of SIZES) expect(faceOf(F.faceFrame(view, C, size, A.frames[2]), size).y).toBeCloseTo(C.seat.eyeHeight + A.frames[2].above, 6);
        // A thing with no size is a tall one's.
        expect(F.faceFrame(view, C, 0, A.frames[0])).toEqual(F.faceFrame(view, C, 1, A.frames[0]));
        expect(F.faceFrame(view, C, undefined, A.frames[0])).toEqual(F.faceFrame(view, C, 1, A.frames[0]));
    });

    /** The shape of a picture, as the page says it (main.js `pictureOf`):
     *  the tangents of half its width and half its height, with no zoom. */
    const pictureOf = (aspect) => {
        const up = Math.tan(fovFor(aspect, C.lens) * DEG / 2);
        return { across: up * aspect, up };
    };

    test('WHICHEVER OF THE CARVINGS HAS THE VISITOR (2026-12-23), THE VIEW IS AIMED AT THE FACE IT HAS: one whose head hangs, one with half a head, and all of what is left of each is in the picture', () => {
        const view = { yaw: -100 * DEG, pitch: 0.1 };
        const faceAs = (G, size, make) => {
            const face = CV.faceIn(G.figure.pose, C.figure.height * size, make);
            return placed(G, face.side, face.y, face.fore);
        };
        // (Every shape of screen there is, from the tallest phone to a
        // desk's widest, and what a grab shows on the way in as well.)
        const SHAPES = [WIDE, UPRIGHT, 3 / 4, 4 / 3, 21 / 9];
        const shown = [...A.frames, ...[0, 0.25, 0.5, 0.75, 1].map((near) => F.struggleFrame(near, A))];
        let asked = 0;
        for (const make of C.figure.makes) {
            for (const size of SIZES) {
                for (const frame of shown) {
                    for (const aspect of SHAPES) {
                        const G = F.faceFrame(view, C, size, frame, make, pictureOf(aspect));
                        const face = faceAs(G, size, make);
                        asked += 1;
                        // Where it stands and where the view is aimed are
                        // the frame's, whatever the picture's shape.
                        if (Math.abs(Math.hypot(face.x, face.z) - frame.range * size) > 1e-6) throw new Error(`${make} ${size}: its face is ${Math.hypot(face.x, face.z)} out`);
                        if (Math.abs(turn(Math.atan2(face.x, -face.z), G.yaw)) > 1e-6) throw new Error(`${make} ${size}: the view is not on its face`);
                        if (Math.abs(G.pitch - Math.atan2(face.y - C.seat.eyeHeight, frame.range * size)) > 1e-9) throw new Error(`${make} ${size}: the view is not at the height of its face`);
                        if (G.figure.y > 0) throw new Error(`${make} ${size}: it is raised`);
                        // ALL THAT IS CUT INTO ITS FACE IS IN THE PICTURE,
                        // as it is cut for it.
                        const pieces = CV.piecesOf(1009, CV.poseOf(G.figure.pose, null), { height: C.figure.height * size, make });
                        const cut = pieces.filter((piece) => ['brow', 'nose', 'hollow-left', 'hollow-right', 'eye-left', 'eye-right', 'mouth', 'cut'].includes(piece.block));
                        for (const piece of cut) {
                            for (const [x, y, z] of piece.corners) {
                                const at = inPicture(G, placed(G, x, y, z), aspect);
                                if (!(at.ahead > 0 && Math.abs(at.h) < 0.95 && Math.abs(at.v) < 0.95)) {
                                    throw new Error(`${make} ${size} ${frame.pose} ${aspect.toFixed(2)}: ${piece.block} is at ${at.h.toFixed(2)}, ${at.v.toFixed(2)}`);
                                }
                            }
                        }
                        // NEVER ZOOMED ON MORE THAN THE FRAME SAYS, and never
                        // let out past no zoom at all.
                        if (G.zoom > frame.zoom + 1e-12 || G.zoom < 1) throw new Error(`${make} ${size} ${frame.pose}: zoomed ${G.zoom}`);
                        // AN UPRIGHT FACE IS AS IT WAS: the frame's own zoom,
                        // on every shape of screen.
                        if (['whole', 'blank', 'longarm'].includes(make) && G.zoom !== frame.zoom) {
                            throw new Error(`${make} ${size} ${frame.pose} ${aspect.toFixed(2)}: zoomed ${G.zoom} for ${frame.zoom}`);
                        }
                        // (The one with half a head has a dark cut the whole
                        // height of its head, which is in its face's box:
                        // it is let out a little at the nearest, on every
                        // screen, and never by much.)
                        if (make === 'split' && G.zoom < frame.zoom * 0.85) {
                            throw new Error(`split ${size} ${frame.pose} ${aspect.toFixed(2)}: let out to ${G.zoom} of ${frame.zoom}`);
                        }
                    }
                }
            }
        }
        expect(asked).toBe(C.figure.makes.length * SIZES.length * shown.length * SHAPES.length);
        // THE PICTURE IS FITTED TO THE FACE IT HAS (2026-12-24). The one
        // whose head hangs has its face lying on its side: at the last
        // frame's zoom on an upright phone its brow was off one side and
        // the bottom of its mouth off the other (1.13 and 1.08 of the way
        // to the edge). It is let out to where its face is `most` of the
        // way, and on a wide screen, where there was room, it is not.
        const last = A.frames[A.frames.length - 1];
        const unfitted = F.faceFrame(view, C, 1, last, 'hang');
        expect(unfitted.zoom).toBe(last.zoom);
        const brow = CV.piecesOf(1009, CV.poseOf(last.pose, null), { height: C.figure.height, make: 'hang' }).filter((piece) => piece.block === 'brow');
        const reach = (G) => Math.max(...brow.flatMap((piece) => piece.corners.map(([x, y, z]) => Math.abs(inPicture(G, placed(G, x, y, z), UPRIGHT).h))));
        expect(reach(unfitted)).toBeGreaterThan(1);
        const fitted = F.faceFrame(view, C, 1, last, 'hang', pictureOf(UPRIGHT));
        expect(fitted.zoom).toBeLessThan(last.zoom * 0.8);
        expect(fitted.zoom).toBeGreaterThan(1.3);
        expect(reach(fitted)).toBeLessThan(A.most + 0.03);
        expect(reach(fitted)).toBeGreaterThan(A.most - 0.12);
        expect(F.faceFrame(view, C, 1, last, 'hang', pictureOf(WIDE)).zoom).toBe(last.zoom);
        // Nothing else of the frame is changed by it.
        const { zoom: a, ...rest } = fitted;
        const { zoom: b, ...same } = unfitted;
        expect(rest).toEqual(same);
        expect(a).toBeLessThan(b);
        // The face may go most of the way to the edge and not to it.
        expect(A.most).toBeGreaterThan(0.75);
        expect(A.most).toBeLessThan(0.92);
        // A config that says no such share, and a picture with no shape, fit nothing.
        expect(F.faceFrame(view, { ...C, ending: { ...C.ending, face: { ...A, most: 0 } } }, 1, last, 'hang', pictureOf(UPRIGHT)).zoom).toBe(last.zoom);
        expect(F.faceFrame(view, C, 1, last, 'hang', null).zoom).toBe(last.zoom);
        // The whole one, and one that says nothing, are the picture there was.
        expect(F.faceFrame(view, C, 1, A.frames[0], 'whole')).toEqual(F.faceFrame(view, C, 1, A.frames[0]));
        expect(F.faceFrame(view, C, 1, A.frames[0], 'longarm')).toEqual(F.faceFrame(view, C, 1, A.frames[0]));
        // AND IT IS A DIFFERENT PICTURE FOR ONE WHOSE FACE IS SOMEWHERE ELSE:
        // aimed where the whole one's face is, the hanging one's would be
        // off to the side and low.
        const hung = F.faceFrame(view, C, 1, A.frames[0], 'hang');
        const whole = F.faceFrame(view, C, 1, A.frames[0]);
        expect(Math.hypot(hung.figure.x - whole.figure.x, hung.figure.z - whole.figure.z)).toBeGreaterThan(0.025);
        expect(hung.figure.y).toBeGreaterThan(whole.figure.y + 0.05);
        const half = F.faceFrame(view, C, 1, A.frames[0], 'split');
        expect(Math.hypot(half.figure.x - whole.figure.x, half.figure.z - whole.figure.z)).toBeGreaterThan(0.03);
    });

    test('THE PICTURE IS OF ITS EYES AND ITS MOUTH, not its forehead: all that is cut into its face is in the picture, in every frame, for every size of them, on a wide screen and on an upright phone', () => {
        // (The first stills of this had the brow in the middle of the
        // nearest frame and the open mouth off the bottom of it, and on an
        // upright phone a third of the face was off the side: the view was
        // aimed at the point the rule of light measures a head by.)
        const view = { yaw: 35 * DEG, pitch: -0.2 };
        for (const size of SIZES) {
            A.frames.forEach((frame, i) => {
                const G = F.faceFrame(view, C, size, frame);
                for (const aspect of [WIDE, UPRIGHT]) {
                    const seen = features(G, size, aspect);
                    expect(seen.length).toBeGreaterThan(40);
                    const where = `size ${size} frame ${i} shape ${aspect.toFixed(2)}`;
                    const most = (key) => Math.max(...seen.map((one) => Math.abs(one[key])));
                    expect(`${where}: in front ${seen.every((one) => one.ahead > 0)}`).toBe(`${where}: in front true`);
                    // Inside the picture, with a margin, whichever way.
                    expect(`${where}: across ${most('h') < 0.9}`).toBe(`${where}: across true`);
                    expect(`${where}: up and down ${most('v') < 0.9}`).toBe(`${where}: up and down true`);
                    // AND THE MIDDLE OF IT IS THE MIDDLE OF THE PICTURE.
                    const span = (key) => [Math.min(...seen.map((one) => one[key])), Math.max(...seen.map((one) => one[key]))];
                    const [left, right] = span('h');
                    const [low, high] = span('v');
                    expect(Math.abs(left + right) / 2).toBeLessThan(0.12);
                    expect(Math.abs(low + high) / 2).toBeLessThan(0.12);
                    // Its mouth is under the middle and its brow over it.
                    const mouth = seen.filter((one) => one.block === 'mouth');
                    const brow = seen.filter((one) => one.block === 'brow');
                    expect(Math.max(...mouth.map((one) => one.v))).toBeLessThan(0);
                    expect(Math.min(...brow.map((one) => one.v))).toBeGreaterThan(0);
                }
            });
        }
        // AND AT THE LAST IT FILLS THE PICTURE: brow to mouth is over half
        // the height of a wide screen, and hollow to hollow over half the
        // width of a phone, the same for the tallest as for a small one.
        for (const size of SIZES) {
            const G = F.faceFrame(view, C, size, A.frames[2]);
            const tall = features(G, size, WIDE).map((one) => one.v);
            const across = features(G, size, UPRIGHT).map((one) => one.h);
            expect(Math.max(...tall) - Math.min(...tall)).toBeGreaterThan(1.1);
            expect(Math.max(...across) - Math.min(...across)).toBeGreaterThan(1.1);
        }
        // Each frame is a bigger face than the one before.
        const heights = A.frames.map((frame) => {
            const all = features(F.faceFrame(view, C, 1, frame), 1, WIDE).map((one) => one.v);
            return Math.max(...all) - Math.min(...all);
        });
        expect(heights[1]).toBeGreaterThan(heights[0] * 1.3);
        expect(heights[2]).toBeGreaterThan(heights[1] * 1.3);
    });

    test('THE FLASHLIGHT IS ON ITS FACE IN EVERY FRAME, by the rule of light itself, and would not be without the lean', () => {
        const view = { yaw: 150 * DEG, pitch: 0 };
        for (const size of SIZES) {
            A.frames.forEach((frame, i) => {
                const G = F.faceFrame(view, C, size, frame);
                const face = faceOf(G, size);
                const lit = L.lightFrom({ yaw: G.yaw, pitch: G.pitch, torch: true, fuel: 0, sway: G.sway }, C);
                const seen = L.lightWith(face, lit, C) * G.dim;
                // Well over the holding level: it is SEEN.
                expect(`size ${size} frame ${i}: ${seen > C.light.hold * 4}`).toBe(`size ${size} frame ${i}: true`);
            });
        }
        // WHAT THE LEAN IS FOR. A beam straight down the line of sight
        // passes under a face a meter off: the last frame would be dark.
        const last = F.faceFrame(view, C, 1, A.frames[2]);
        const face = faceOf(last, 1);
        const straight = L.lightFrom({ yaw: last.yaw, pitch: last.pitch, torch: true, fuel: 0 }, C);
        const leaned = L.lightFrom({ yaw: last.yaw, pitch: last.pitch, torch: true, fuel: 0, sway: last.sway }, C);
        expect(L.lightWith(face, straight, C)).toBeLessThan(L.lightWith(face, leaned, C) * 0.25);
    });

    test('THE VIEW IS TURNED THE LEAST IT TAKES, AND ONCE: it is never stood in the fire, and it does not walk round the visitor between flashes', () => {
        const P = C.camp.woodpile;
        const pile = { x: Math.sin(P.bearing) * P.range, z: -Math.cos(P.bearing) * P.range };
        let turned = 0;
        for (let degrees = -180; degrees < 180; degrees += 3) {
            const view = { yaw: degrees * DEG, pitch: 0 };
            for (const size of [1, K.giant.size]) {
                const frames = A.frames.map((frame) => F.faceFrame(view, C, size, frame));
                // One way for all three.
                expect(turn(frames[1].yaw, frames[0].yaw)).toBeCloseTo(0, 9);
                expect(turn(frames[2].yaw, frames[0].yaw)).toBeCloseTo(0, 9);
                // IN NONE OF THEM IS IT IN THE FIRE OR ON THE WOODPILE.
                for (const { figure } of frames) {
                    expect(Math.hypot(figure.x - C.fire.at.x, figure.z - C.fire.at.z)).toBeGreaterThanOrEqual(C.watch.firePit + 0.25);
                    expect(Math.hypot(figure.x - pile.x, figure.z - pile.z)).toBeGreaterThanOrEqual(0.7);
                }
                // And the turn is small, in whole steps of five degrees.
                const by = Math.abs(turn(frames[0].yaw, view.yaw + A.aside));
                expect(by).toBeLessThan(90 * DEG);
                expect(Math.abs(by / DEG - Math.round(by / DEG / 5) * 5)).toBeLessThan(1e-6);
                if (by > 0 && size === 1) turned += 1;
            }
        }
        // Most views need no turn at all, and the ones at the fire do.
        expect(turned).toBeGreaterThan(2);
        expect(turned).toBeLessThan(60);
    });
});

describe('A STRUGGLE (2026-12-20, evening): one of them has hold of the visitor, and it is shown in flashes until it is shaken off or is not', () => {
    // The first to reach the seat used to be thrown off for the visitor,
    // in three frames, with nothing to do but watch. Steve, of that game:
    // "It just doesn't feel interactive enough". Now it has to be shaken
    // off (night.js `stepGrab`), and for as long as that takes it is shown
    // by these: when it is lit, and how near it is.
    const A = C.ending.face;
    const S = A.struggle;
    const G = C.scare.grab;
    const N_TICKS = 60 * 6;

    test('NEVER THREE FLASHES IN A SECOND (PRD 12), each a moment of light with more dark than light after it', () => {
        expect(S.every).toBeGreaterThan(1 / 3);
        expect(S.lit).toBeLessThan(S.every / 2);
        // Counted, over the longest a struggle can run and well past it.
        const starts = [];
        let was = false;
        for (let i = 0; i <= N_TICKS; i++) {
            const now = F.struggleAt(i / 60, G, A).lit;
            if (now && !was) starts.push(i / 60);
            was = now;
        }
        expect(starts.length).toBeGreaterThan(5);
        for (let i = 0; i + 2 < starts.length; i++) expect(starts[i + 2] - starts[i]).toBeGreaterThan(1);
        // The first is as it takes hold, after the dark that leads it in.
        expect(starts[0]).toBeCloseTo(G.lead, 1);
        expect(F.struggleAt(G.lead - 0.02, G, A)).toEqual({ flash: -1, lit: false, stage: 0, shriek: false, veil: false });
    });

    test('IT IS NEVER SEEN TO MOVE: it is stood for the next flash in the dark, and where it is stood does not change while it is lit', () => {
        const faults = [];
        let last = F.struggleAt(0, G, A);
        for (let i = 1; i <= N_TICKS; i++) {
            const now = F.struggleAt(i / 60, G, A);
            // Lit, it is the flash it was stood for. Dark, it is the next.
            if (now.lit && now.stage !== now.flash) faults.push(`lit ${i}`);
            if (!now.lit && now.stage !== now.flash + 1) faults.push(`dark ${i}`);
            // And the stage only ever changes on a moment that is dark.
            if (now.stage !== last.stage && now.lit) faults.push(`moved in light ${i}`);
            if (now.stage < last.stage) faults.push(`back ${i}`);
            last = now;
        }
        expect(faults).toEqual([]);
        // It is heard from the moment it has hold, and not before.
        expect(F.struggleAt(G.lead + 0.01, G, A).shriek).toBe(true);
        expect(F.struggleAt(0, G, A).shriek).toBe(false);
    });

    test('A VISITOR WHO ASKS FOR LESS MOTION IS SHOWN NO FLASH AT ALL: black until it is over, with what to do written on it', () => {
        for (let i = 0; i <= N_TICKS; i += 3) {
            const now = F.struggleAt(i / 60, G, A, { glimpse: false });
            expect(now.lit).toBe(false);
            expect(now.veil).toBe(true);
            expect(now.stage).toBe(-1);
        }
        // It is still heard, and it can still be shaken off: only the
        // picture is kept from them.
        expect(F.struggleAt(G.lead + 0.5, G, A, { glimpse: false }).shriek).toBe(true);
        expect(F.struggleAt(1, G, A).veil).toBe(false);
    });

    test('IT COMES ON AS THE TIME RUNS OUT, AND IS HELD BACK BY THE SHAKING: at the end of one nearly won it is not half way in', () => {
        const grab = (age, shake) => ({ age, shake, window: G.window });
        // As it takes hold, where it took hold. Left alone, at the end, in
        // the visitor's face.
        expect(F.struggleNear(grab(0, 0), G, A)).toBe(0);
        expect(F.struggleNear(grab(G.lead, 0), G, A)).toBe(0);
        expect(F.struggleNear(grab(G.lead + G.window, 0), G, A)).toBe(1);
        expect(F.struggleNear(grab(G.lead + G.window * 3, 0), G, A)).toBe(1);
        // Nearer with every moment that nothing is done.
        let last = -1;
        for (let k = 0; k <= 20; k++) {
            const near = F.struggleNear(grab(G.lead + G.window * k / 20, 0), G, A);
            expect(near).toBeGreaterThan(last);
            last = near;
        }
        // SHAKEN, IT IS FARTHER OFF at the same moment, by as much as it
        // has been shaken.
        const at = G.lead + G.window * 0.8;
        expect(F.struggleNear(grab(at, 0.5), G, A)).toBeLessThan(F.struggleNear(grab(at, 0), G, A));
        expect(F.struggleNear(grab(at, 1), G, A)).toBeLessThan(F.struggleNear(grab(at, 0.5), G, A));
        expect(F.struggleNear(grab(G.lead + G.window, 1), G, A)).toBeCloseTo(1 - S.push, 9);
        expect(1 - S.push).toBeLessThan(0.5);
        // So a visitor who is winning sees it stop coming: it is past
        // `maw`, its mouth open in their face, only if they are losing.
        expect(1 - S.push).toBeLessThan(S.maw);
        // (More than all the way shaken is all the way, and no more.)
        expect(F.struggleNear(grab(at, 7), G, A)).toBe(F.struggleNear(grab(at, 1), G, A));
    });

    test('WHERE IT IS SHOWN: from the first of the face\'s frames to its last, nearer and larger all the way, and its mouth only at the end', () => {
        const first = A.frames[0];
        const end = A.frames[A.frames.length - 1];
        expect(F.struggleFrame(0, A)).toEqual({ range: first.range, pose: first.pose, dim: first.dim, above: first.above, zoom: first.zoom });
        const last1 = F.struggleFrame(1, A);
        expect(last1.pose).toBe(end.pose);
        for (const key of ['range', 'dim', 'above', 'zoom']) expect(last1[key]).toBeCloseTo(end[key], 12);
        expect(F.struggleFrame(-3, A)).toEqual(F.struggleFrame(0, A));
        expect(F.struggleFrame(9, A)).toEqual(F.struggleFrame(1, A));
        let last = F.struggleFrame(0, A);
        for (let k = 1; k <= 20; k++) {
            const now = F.struggleFrame(k / 20, A);
            expect(now.range).toBeLessThan(last.range);
            expect(now.zoom).toBeGreaterThan(last.zoom);
            expect(now.pose).toBe(k / 20 >= S.maw ? end.pose : first.pose);
            last = now;
        }
        expect(end.pose).not.toBe(first.pose);
        // The frame it is in when it is as near as a winning visitor ever
        // sees it has not got its mouth open.
        expect(F.struggleFrame(1 - S.push, A).pose).toBe(first.pose);
    });

    test('ONE THAT IS NOT SHAKEN OFF: the last of the face\'s frames, alone, from a moment before it', () => {
        // (main.js begins the face `last` seconds before its last frame,
        // for a visitor who has just watched it come all the way.)
        const end = A.frames[A.frames.length - 1];
        expect(S.last).toBeGreaterThan(0);
        expect(S.last).toBeLessThan(0.3);
        const from = end.at - S.last;
        expect(from).toBeGreaterThan(A.frames[A.frames.length - 2].till);
        const now = F.faceAt(from + S.last + 0.01, A, { glimpse: true, over: true });
        expect(now.frame).toBe(A.frames.length - 1);
    });
});

describe('MORNING (PRD 4.6): the day comes up over them', () => {
    test('it rises from the gray the night ended in to plain day, eased at both ends, and stays', () => {
        expect(F.morningAt(0, M).rise).toBe(0);
        expect(F.morningAt(M.rise / 2, M).rise).toBeCloseTo(0.5, 9);
        expect(F.morningAt(M.rise, M).rise).toBe(1);
        expect(F.morningAt(M.rise + 30, M).rise).toBe(1);
        let last = 0;
        let biggest = 0;
        for (let t = 0; t <= M.rise; t += 1 / 60) {
            const now = F.morningAt(t, M).rise;
            expect(now).toBeGreaterThanOrEqual(last);
            biggest = Math.max(biggest, now - last);
            last = now;
        }
        // Never a jump: it is a sunrise.
        expect(biggest).toBeLessThan(0.01);
        // Slow at both ends.
        expect(F.morningAt(M.rise * 0.1, M).rise).toBeLessThan(0.05);
        expect(F.morningAt(M.rise * 0.9, M).rise).toBeGreaterThan(0.95);
        expect(M.rise).toBeGreaterThanOrEqual(4);
    });

    test('the card comes after a look round, when the day is fully up, or sooner on a press that is not the night\'s last', () => {
        expect(F.morningAt(M.card - 0.01, M).card).toBe(false);
        expect(F.morningAt(M.card, M).card).toBe(true);
        expect(M.card).toBeGreaterThan(M.rise + 2);
        // A hold left over from feeding the fire is not a press, AND NOR IS
        // ANY PRESS UNTIL THE LAST OF THEM HAS BURNED (`least`, 2026-12-21:
        // it was six tenths of a second when a morning had nothing in it).
        expect(F.morningAt(0, M, { pressed: true }).card).toBe(false);
        expect(F.morningAt(0.61, M, { pressed: true }).card).toBe(false);
        expect(F.morningAt(M.least, M, { pressed: true }).card).toBe(false);
        expect(F.morningAt(M.least + 0.01, M, { pressed: true }).card).toBe(true);
        expect(F.morningAt(M.least + 0.01, M, { pressed: false }).card).toBe(false);
        expect(M.least).toBeLessThan(M.card);
        // A config with no such number keeps the old six tenths.
        expect(F.morningAt(0.61, { rise: 6, card: 10 }, { pressed: true }).card).toBe(true);
        // The day is still wherever it had got to.
        expect(F.morningAt(M.least + 0.01, M, { pressed: true }).rise).toBe(F.morningAt(M.least + 0.01, M).rise);
    });
});
