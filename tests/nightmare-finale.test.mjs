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
        // A small one is at arm's length like a tall one, its face nearly
        // level with the eye. The tallest stands back by its own size, as
        // its arms are that much longer, and is looked a long way up at.
        const small = F.glimpseAim(K.small.size, C);
        const giant = F.glimpseAim(K.giant.size, C);
        expect(small.range).toBe(E.range);
        expect(small.pitch).toBeLessThan(25 * DEG);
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
        // A hold left over from feeding the fire is not a press.
        expect(F.morningAt(0, M, { pressed: true }).card).toBe(false);
        expect(F.morningAt(0.6, M, { pressed: true }).card).toBe(false);
        expect(F.morningAt(0.61, M, { pressed: true }).card).toBe(true);
        expect(F.morningAt(3, M, { pressed: false }).card).toBe(false);
        // The day is still wherever it had got to.
        expect(F.morningAt(0.61, M, { pressed: true }).rise).toBe(F.morningAt(0.61, M).rise);
    });
});
