// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * What the trail camera saw (www/nightmare/js: tape.js, trailcam.js, reel.js,
 * 2026-12-24): the end of a walk kept, where it is seen from, and what is in
 * a video of it. The card it is made on is in tests/nightmare-walkshare.
 *
 * WHAT IS HELD IS THAT IT IS TRUE AND THAT IT CAN BE SEEN: the tape says where
 * everybody was, the camera has both of them in its picture with nothing in
 * the way, and the words fit and say what happened.
 */
const { NIGHTMARE_CONFIG } = await import('../www/nightmare/js/config.js');
const K = await import('../www/nightmare/js/walk.js');
const { buildWoods, blocked, standable } = await import('../www/nightmare/js/woods.js');
const { TAPE, createTape, ghostAt, snapOf } = await import('../www/nightmare/js/tape.js');
const { CAM, placeCam, chaseCam, subjectOf, lensFor } = await import('../www/nightmare/js/trailcam.js');
const R = await import('../www/nightmare/js/reel.js');

const C = K.walkRules(NIGHTMARE_CONFIG);
const woods = buildWoods(C.woods, C.camp);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const way = (a, b) => Math.atan2(b.x - a.x, a.z - b.z);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Somebody who goes straight for the lantern, and stares at the smile, and
 *  so is caught. Their walk, its tape, and where they were all along. */
function played(who, from, seed) {
    const walk = K.createWalk(woods, C, { seed, from });
    const tape = createTape();
    const truth = [];
    let t = 0;
    for (; t < 70 && walk.phase === 'walking' && walk.leg === from; t += 1 / 30) {
        const at = who === 'smile' && K.isThere(walk.figures.smile) ? walk.figures.smile : walk.goal;
        const yaw = way(walk.me, at);
        const goal = way(walk.me, walk.goal) - yaw;
        const near = flat(walk.goal, walk.me) < 1.6;
        K.stepWalk(walk, { yaw, pitch: 0 }, near ? { act: from > 0 } : { forward: Math.cos(goal), side: Math.sin(goal) }, 1 / 30);
        tape.roll(walk, t, { zoom: 1.5, dread: 0.4 });
        truth.push({ t, x: walk.me.x, z: walk.me.z, yaw: walk.me.yaw });
    }
    return { walk, tape, truth, end: truth[truth.length - 1].t };
}
/** The first few walks that end with being caught by `who`. */
function caughtBy(who, count) {
    const all = [];
    for (let seed = 1; seed < 60 && all.length < count; seed++) for (const from of { her: [0, 2], smile: [1, 4], blind: [3, 4] }[who]) {
        const one = played(who, from, seed);
        if (one.walk.phase === 'caught' && one.walk.by === who && all.length < count) all.push(one);
    }
    return all;
}
const CAUGHT = { her: caughtBy('her', 5), smile: caughtBy('smile', 5), blind: caughtBy('blind', 5) };
const everyone = Object.entries(CAUGHT).flatMap(([who, all]) => all.map((one) => ({ who, ...one })));
const stripOf = ({ tape, end }) => tape.cut(end - 12, end + 2);

describe('the tape', () => {
    test('there are walks to look at, caught by each of the three', () => {
        for (const all of Object.values(CAUGHT)) expect(all).toHaveLength(5);
    });

    test('IT SAYS WHERE THEY WERE, between one look and the next as well, and what the light and the lens were doing', () => {
        for (const one of everyone) {
            const strip = stripOf(one);
            expect(strip.to).toBeCloseTo(one.end, 6);
            for (const { t, x, z, yaw } of one.truth.filter((_, i) => i % 7 === 0)) {
                if (t < strip.from || t > strip.to) continue;
                const ghost = ghostAt(strip, t);
                expect(Math.hypot(ghost.me.x - x, ghost.me.z - z)).toBeLessThan(0.05);
                expect(Math.abs(wrap(ghost.me.yaw - yaw))).toBeLessThan(0.12);
                expect(ghost).toMatchObject({ zoom: 1.5, dread: 0.4 });
            }
            // The end of it is the end, whoever asks for later.
            expect(ghostAt(strip, strip.to + 5)).toMatchObject({ phase: 'caught', by: one.who });
        }
    });

    test('it is only the last of it, and a walk begun again begins with none', () => {
        const [{ walk }] = CAUGHT.her;
        const tape = createTape();
        for (let t = 0; t < 40; t += 1 / 30) tape.roll(walk, t);
        expect(tape.length()).toBeLessThanOrEqual(Math.ceil(TAPE.long / TAPE.every) + 2);
        expect(tape.cut(0, 50).from).toBeGreaterThan(40 - TAPE.long - 0.2);
        expect(tape.cut(0, 5)).toBe(null);
        expect(tape.cut(60, 70)).toBe(null);
        tape.clear();
        expect([tape.length(), tape.cut(0, 50), tape.best()]).toEqual([0, null, null]);
    });

    test('ONE THAT IS SUDDENLY SOMEWHERE ELSE WAS NEVER IN BETWEEN: she is put behind them, and the smile goes a step at a time', () => {
        const [{ walk }] = CAUGHT.her;
        const strip = (who, gap, mode = 'coming') => {
            const [a, b] = [snapOf(walk, 0), snapOf(walk, 0.05)];
            Object.assign(a.figures[who], { mode, x: 0, z: 0 });
            Object.assign(b.figures[who], { mode, x: gap, z: 0 });
            return { snaps: [a, b], place: { C: walk.C, W: walk.W, woods, lanterns: walk.lanterns } };
        };
        expect(ghostAt(strip('her', 0.1), 0.025).figures.her.x).toBeCloseTo(0.05, 6);
        expect(ghostAt(strip('her', 9), 0.025).figures.her.x).toBe(0);
        expect(ghostAt(strip('smile', 0.6), 0.025).figures.smile.x).toBe(0);
        expect(ghostAt(strip('smile', 0.6), 0.05).figures.smile.x).toBeCloseTo(0.6, 6);
        // (But for the run home, where it runs as the others do.)
        expect(ghostAt(strip('smile', 0.3, 'running'), 0.025).figures.smile.x).toBeCloseTo(0.15, 6);
    });

    test('what was heard is kept with it, in its order, and where it all stopped', () => {
        const [{ walk }] = CAUGHT.her;
        const tape = createTape();
        for (let t = 0; t < 10; t += 0.05) {
            tape.roll(walk, t);
            if (Math.abs(t - 4) < 0.02) tape.hear([{ voice: 'breath' }, { voice: 'step' }], t);
        }
        tape.hush(8);
        const all = tape.cut(3, 9).sounds;
        expect(all.map((one) => (one.hush ? 'hush' : one.cue.voice))).toEqual(['breath', 'step', 'hush']);
        expect(tape.cut(5, 7).sounds).toEqual([]);
    });

    test('STOPPED, IT HEARS AND SEES NOTHING MORE, until it is begun again', () => {
        const [{ walk }] = CAUGHT.her;
        const tape = createTape();
        for (let t = 0; t < 4; t += 0.05) tape.roll(walk, t);
        tape.stop();
        for (let t = 4; t < 9; t += 0.05) tape.roll(walk, t);
        tape.hear([{ voice: 'bellow' }], 5);
        tape.hush(6);
        tape.note('breath', 'her', 0.5, 5);
        tape.settle();
        const all = tape.cut(0, 20);
        expect(all.to).toBeLessThan(4);
        expect(all.sounds).toEqual([]);
        expect(tape.best()).toBe(null);
        tape.clear();
        for (let t = 20; t < 24; t += 0.05) tape.roll(walk, t);
        expect(tape.cut(20, 24).to).toBeGreaterThan(23.8);
    });

    test('THE CLOSEST CALL is the best of them, has what led to it and what came after, and is kept by somebody going on', () => {
        const [{ walk }] = CAUGHT.her;
        const tape = createTape();
        const notes = { 12: ['heard', 'blind', 6.8], 20: ['breath', 'her', 3], 30: ['relit', 'her', 1.5], 38: ['found', 'smile', 2] };
        const best = {};
        for (let i = 0; i <= 900; i++) {
            const t = i / 20;
            tape.roll(walk, t);
            if (notes[t]) tape.note(...notes[t], t);
            if (tape.best()) best[tape.best().mark] = tape.best().type;
        }
        // (A long way off is not close, and a worse one does not replace it.)
        expect(best).toEqual({ 20: 'breath', 30: 'relit' });
        const call = tape.best();
        expect(call.from).toBeCloseTo(30 - TAPE.before, 1);
        expect(call.to).toBeCloseTo(30 + TAPE.after, 1);
        tape.clear({ keep: true });
        expect(tape.best()).toBe(call);
        tape.clear();
        expect(tape.best()).toBe(null);
        // And somebody who stops just after one has what there is of it.
        for (let t = 0; t < 10; t += 0.05) tape.roll(walk, t);
        tape.note('breath', 'her', 2, 9.9);
        expect(tape.best()).toBe(null);
        tape.settle();
        expect(tape.best()).toMatchObject({ who: 'her', mark: 9.9 });
    });
});

describe('where it is seen from', () => {
    const places = everyone.map((one) => {
        const strip = stripOf(one);
        return { ...one, strip, cam: placeCam(strip, { from: one.end - R.REEL.cam - R.REEL.cut, to: one.end - R.REEL.cut }) };
    });

    test('BOTH OF THEM ARE IN IT as it ends, with nothing in the way, and neither is in its lens', () => {
        for (const { who, strip, cam, end } of places) {
            expect(cam).toMatchObject({ who, y: CAM.high });
            expect(standable(cam.x, cam.z, woods, 0.4)).toBe(true);
            const ghost = ghostAt(strip, end - R.REEL.cut);
            // Half of an upright picture, from its lens.
            const half = Math.atan(Math.tan(cam.fov * Math.PI / 360) * 9 / 16);
            for (const one of [ghost.me, ghost.figures[who]]) {
                expect(Math.abs(wrap(way(cam, one) - cam.yaw))).toBeLessThan(half);
                expect(blocked({ x: cam.x, y: cam.y, z: cam.z }, { x: one.x, y: 1.25, z: one.z }, woods)).toBe(false);
                // From their feet to over their heads.
                const far = flat(cam, one);
                const up = (y) => Math.atan2(y - cam.y, far) - cam.pitch;
                expect(up(1.75)).toBeLessThan(cam.fov * Math.PI / 360);
                expect(far).toBeGreaterThan(1.4);
            }
            expect(cam.reach).toBeGreaterThanOrEqual(11);
        }
    });

    test('A TREE IN THE WAY and it is put on another: whatever stands between it and either of them', () => {
        let found = 0;
        for (const { who, strip, cam, end } of places.filter((_, i) => i % 2 === 0)) {
            const span = { from: end - R.REEL.cam - R.REEL.cut, to: end - R.REEL.cut };
            const ghost = ghostAt(strip, span.to);
            for (const one of [ghost.me, ghost.figures[who]]) {
                // (Half way, and as thick as they come.)
                const trunk = { ...woods.trunks[0], x: (cam.x + one.x) / 2, z: (cam.z + one.z) / 2, r: 0.3, radius: 0.3 };
                const thick = { ...woods, trunks: [...woods.trunks, trunk] };
                const was = { x: cam.x, y: cam.y, z: cam.z };
                expect(blocked(was, { x: one.x, y: 1.25, z: one.z }, thick)).toBe(true);
                const moved = placeCam({ ...strip, place: { ...strip.place, woods: thick } }, span);
                found += moved ? 1 : 0;
                if (!moved) continue;
                for (const seen of [ghost.me, ghost.figures[who]]) expect(blocked({ x: moved.x, y: moved.y, z: moved.z }, { x: seen.x, y: 1.25, z: seen.z }, thick)).toBe(false);
            }
        }
        // (And there nearly always is another.)
        expect(found).toBeGreaterThanOrEqual(14);
    });

    test('it is about whoever is nearest, or nobody', () => {
        for (const { who, strip } of places) expect(subjectOf(strip)).toBe(who);
        const [{ strip }] = places;
        const alone = { ...strip, snaps: strip.snaps.map((one) => ({ ...one, figures: Object.fromEntries(Object.entries(one.figures).map(([who, f]) => [who, { ...f, mode: 'away' }])) })) };
        expect(subjectOf(alone)).toBe(null);
        expect(placeCam(alone)).toMatchObject({ who: null });
    });

    test('WHERE THERE IS NOWHERE FOR ONE it is over their shoulder: behind them, looking where they look, and nearer for a tree', () => {
        const [{ strip }] = places;
        const thick = { ...strip, place: { ...strip.place, woods: { ...woods, trunks: [] } } };
        const ghost = ghostAt(thick, strip.from);
        const cam = chaseCam(ghost);
        const ahead = (cam.x - ghost.me.x) * Math.sin(ghost.me.yaw) - (cam.z - ghost.me.z) * Math.cos(ghost.me.yaw);
        expect(ahead).toBeCloseTo(-CAM.chase.back, 1);
        expect(Math.abs(wrap(cam.yaw - ghost.me.yaw))).toBeLessThan(0.1);
        expect(cam.reach).toBeGreaterThan(0);
    });

    test('its lens takes in as much to each side as is asked of it', () => {
        expect(Math.atan(Math.tan(lensFor(0.33, 9 / 16) * Math.PI / 360) * 9 / 16)).toBeCloseTo(0.33, 6);
        expect(lensFor(0.05, 1)).toBe(38);
        expect(lensFor(1.2, 0.5)).toBe(78);
    });
});

describe('what is in it', () => {
    const [one] = CAUGHT.her;
    const last = stripOf(one);
    const best = { ...last, mark: last.to - 1.6, who: 'her', type: 'relit' };
    const kinds = (plan) => plan.shots.map((shot) => shot.kind);
    const sound = (plan) => {
        let begin = 0;
        for (const shot of plan.shots) {
            expect(shot.begin).toBeCloseTo(begin, 9);
            begin += shot.long;
            if (shot.strip && shot.kind !== 'face') {
                expect(shot.from).toBeGreaterThanOrEqual(shot.strip.from - 1e-9);
                expect(shot.to).toBeLessThanOrEqual(shot.strip.to + 1e-9);
            }
        }
        expect(plan.total).toBeCloseTo(begin, 9);
        return plan;
    };

    test('CAUGHT: what they saw, then the camera, then the face, black, and the dare, and it is short', () => {
        const plan = sound(R.planOf({ kind: 'caught', last, best, end: one.end }));
        expect(kinds(plan)).toEqual(['saw', 'cam', 'face', 'black', 'slate']);
        // One run of time, up to the face.
        expect(plan.shots[1].from).toBeCloseTo(plan.shots[0].to, 9);
        expect(plan.shots[1].to).toBeCloseTo(one.end - R.REEL.cut, 9);
        expect(plan.total).toBeGreaterThan(8);
        expect(plan.total).toBeLessThan(13);
        // With hardly any of it, the camera has what there is.
        const short = { ...last, from: one.end - 3 };
        expect(kinds(sound(R.planOf({ kind: 'caught', last: short, end: one.end })))).toEqual(['cam', 'face', 'black', 'slate']);
    });

    test('HOME: the closest call, and then the door shutting. AND A CLOSE CALL is that and the dare', () => {
        const shut = one.end - 1;
        const home = sound(R.planOf({ kind: 'home', last, best, end: one.end - 3, shut }));
        expect(kinds(home)).toEqual(['cam', 'saw', 'slate']);
        expect(home.shots[1].strip).toBe(last);
        // The two of them at it, and it shut on them, and hardly any more.
        expect(home.shots[1].from).toBeLessThan(shut - K.WALK.end.shut - 1);
        expect(home.shots[1].to).toBeGreaterThan(shut + 0.3);
        expect(home.shots[1].to).toBeLessThan(shut + K.WALK.end.quiet - 0.4);
        // (Whichever way they were looking, it is of the door.)
        expect(home.shots[1].onto).toEqual({ x: 0, z: woods.cabin.front });
        // (Somebody nothing ever came near.)
        expect(kinds(sound(R.planOf({ kind: 'home', last, end: one.end - 3, shut })))).toEqual(['saw', 'slate']);
        expect(kinds(sound(R.planOf({ kind: 'close', best })))).toEqual(['saw', 'cam', 'slate']);
    });

    test('it is somewhere at every moment, and over when it is over', () => {
        const plan = R.planOf({ kind: 'caught', last, end: one.end });
        const seen = [];
        for (let t = 0; t < plan.total; t += 1 / 30) {
            const { shot, at, done } = R.reelAt(plan, t);
            if (seen[seen.length - 1] !== shot.kind) seen.push(shot.kind);
            expect(done).toBe(false);
            if (shot.strip) expect(at).toBeGreaterThanOrEqual(shot.from);
        }
        expect(seen).toEqual(kinds(plan));
        expect(R.reelAt(plan, plan.total)).toMatchObject({ done: true, shot: { kind: 'slate' } });
    });

    test('a picture is of the worst of it', () => {
        expect(R.pictureAt({ kind: 'caught', last, best, end: one.end })).toMatchObject({ strip: last, at: one.end - 0.3 });
        expect(R.pictureAt({ kind: 'close', last: null, best, end: 0 })).toMatchObject({ strip: best, at: best.mark + 0.7 });
        expect(R.pictureAt({ kind: 'home', last, best, end: one.end, shut: one.end })).toMatchObject({ strip: best, at: best.mark + 0.7 });
        // Home, and nothing ever came near: still nothing of what came after.
        expect(R.pictureAt({ kind: 'home', last, best: null, end: one.end - 4, shut: one.end - 2 }).at).toBeCloseTo(one.end - 2.4, 9);
        expect(R.pictureAt({ kind: 'home', last, best: null, end: one.end - 4 }).at).toBeCloseTo(one.end - 4, 9);
        expect(R.pictureAt({ kind: 'home', last: null, best: null, end: 0 })).toBe(null);
    });
});

describe('what it says', () => {
    const results = [
        ...['her', 'smile', 'blind'].flatMap((who) => [0, 1, 2, 3, 4, 5].map((leg) => ({ kind: 'caught', who, leg, time: 200 }))),
        ...['her', 'smile', 'blind'].map((who) => ({ kind: 'close', who, leg: 2, time: 90 })),
        { kind: 'home', who: 'her', leg: 5, time: 402 }, { kind: 'home', who: null, leg: 5, time: 3605 }
    ];

    test('WHAT HAPPENED, and a dare, for every way a walk can go, in the site\'s own manner', () => {
        const all = results.map(R.wordsOf);
        for (const words of all) {
            expect(words.share).toBe(`${words.line} ${words.ask}`);
            for (const said of [words.line, words.ask, words.picture]) {
                expect(said).toMatch(/^[A-Z].*[.?]$/);
                expect(said).not.toMatch(/[—–;]|undefined|null/);
            }
        }
        expect(all[0].line).toBe('She got me before the first lantern.');
        expect(all[1].line).toBe('She got me with 1 lantern lit.');
        expect(all[17].line).toBe('It heard me on the way home.');
        expect(all[0].rule).toBe('She moves only in the dark.');
        expect(R.wordsOf(results[21]).ask).toBe('It took me 6:42. Can you beat it?');
        // (Nobody came near, so there is no rule to tell.)
        expect(R.wordsOf(results[22]).rule).toBe('');
    });

    test('the camera\'s clock goes through midnight', () => {
        expect(R.stampOf(0)).toBe('11:47:12 PM');
        expect(R.stampOf(13 * 60)).toBe('12:00:12 AM');
        expect(R.stampOf(75 * 60)).toBe('1:02:12 AM');
        expect([R.clockOf(65), R.clockOf(3605), R.clockOf(-2)]).toEqual(['1:05', '60:05', '0:00']);
    });

    /** A 2D context that keeps what is written on it, and how it was left. */
    function paper() {
        const kept = [];
        const g = {
            globalAlpha: 1, globalCompositeOperation: 'source-over', fillStyle: '', font: '', textAlign: 'start', textBaseline: 'alphabetic', written: [], ways: [],
            save() { kept.push({ globalAlpha: g.globalAlpha, globalCompositeOperation: g.globalCompositeOperation }); },
            restore() { Object.assign(g, kept.pop()); },
            sizeNow: () => Number(/([\d.]+)px/.exec(g.font)[1]),
            // (Georgia's letters are about half as wide as they are tall.)
            measureText: (text) => ({ width: text.length * g.sizeNow() * 0.52 }),
            fillText(text, x, y) { g.written.push({ text, x, y, wide: g.measureText(text).width, size: g.sizeNow(), align: g.textAlign }); },
            fillRect() { g.ways.push(g.globalCompositeOperation); },
            drawImage() { g.ways.push(`grain ${g.globalAlpha}`); },
            createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} })
        };
        g.depth = () => kept.length;
        return g;
    }

    test('ALL OF IT IS ON THE PICTURE, big enough for a phone, and none of it is where an app puts its buttons', () => {
        const { width, height } = R.REEL.size;
        for (const result of results) {
            const words = R.wordsOf(result);
            const g = paper();
            R.drawOver(g, width, height, words.rule);
            R.drawSlate(g, width, height, words, { black: true });
            for (const { x, y, wide, size } of g.written) {
                expect(x - wide / 2).toBeGreaterThan(width * 0.05);
                expect(x + wide / 2).toBeLessThan(width * 0.95);
                expect(y).toBeGreaterThan(height * 0.14);
                expect(y).toBeLessThan(height * 0.78);
                expect(size).toBeGreaterThanOrEqual(width * 0.034);
            }
            expect(g.written.map((line) => line.text).join(' ')).toContain(words.line);
            expect(g.written.map((line) => line.text)).toContain('scenexp.com/nightmare');
            const still = paper();
            R.drawPicture(still, R.REEL.still.width, R.REEL.still.height, words);
            const lines = still.written.map(({ y }) => y).sort((a, b) => a - b);
            expect(lines[lines.length - 1]).toBeLessThan(R.REEL.still.height * 0.98);
            // No line of it is written over another.
            for (let i = 1; i < lines.length; i++) expect(lines[i] - lines[i - 1]).toBeGreaterThan(30);
        }
    });

    test('A NIGHT CAMERA\'S PICTURE has no color, and is made without a filter, which Safari has not got', () => {
        const g = paper();
        R.drawCam(g, 720, 1280, { grain: { width: 160 }, stamp: R.stampOf(60), number: 3 });
        expect(g.ways.slice(0, 2)).toEqual(['saturation', 'multiply']);
        expect(g.ways.some((one) => one === 'grain 0.16')).toBe(true);
        expect(g.filter).toBe(undefined);
        // And whatever is drawn next is drawn as it was before.
        expect([g.globalAlpha, g.globalCompositeOperation, g.depth()]).toEqual([1, 'source-over', 0]);
        expect(g.written.map(({ text }) => text)).toEqual(['TRAIL CAM 3', '11:48:12 PM']);
        const [a, b] = g.written;
        expect(a.x + a.wide).toBeLessThan(b.x - b.wide);
        const pixels = R.grainPixels(8, () => 0.5);
        expect([...pixels.slice(0, 4)]).toEqual([128, 128, 128, 255]);
    });
});
