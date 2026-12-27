// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * HOW THEY MOVE (bones.js and stride.js, 2026-12-26). Steve: "the figures'
 * movements still don't look right." What is held here is what was wrong: feet
 * that slid, legs with no knees, arms that did nothing, eleven steps a second,
 * and two of them running backwards to the door. How it looks is for somebody
 * watching it. (And when the one with no eyes bends down, walkers.js.)
 */
const { BONES, skeletonOf, carriedBy, weightsOf, poseOf, moved, carried } = await import('../www/nightmare/js/bones.js');
const { SIZE, FACE, GAITS, restOf, facingOf, createStride } = await import('../www/nightmare/js/stride.js');
const { KINDS } = await import('../www/nightmare/js/stranger.js');
const { makePiece, HEADS, JOINTS } = await import('../www/nightmare/js/walkfigures.js');
const { NIGHTMARE_CONFIG } = await import('../www/nightmare/js/config.js');
const K = await import('../www/nightmare/js/walk.js');
const { buildWoods } = await import('../www/nightmare/js/woods.js');

const C = K.walkRules(NIGHTMARE_CONFIG);
const W = K.WALK;
const woods = buildWoods(C.woods, C.camp);
const WHO = ['her', 'smile', 'blind'];
const DEG = Math.PI / 180;
const DT = 1 / 60;
const B = (name) => BONES.indexOf(name);
const long = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const other = ([x, y, z], side) => [x * side, y, z];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const range = (list) => [Math.min(...list), Math.max(...list)];

describe('the bones', () => {
    test('STANDING AS IT WAS MADE, nothing of any of them is anywhere else', () => {
        for (const who of WHO) {
            const J = JOINTS[who];
            const pose = poseOf(J, restOf(J));
            expect(pose).toHaveLength(BONES.length);
            for (const [x, y, z] of [[0.2, 1.2, 0], [-0.1, 0.4, 0.05], [0, J.neck[1] + 0.15, 0.1], [0.08, 0.02, 0.1]]) {
                for (const part of [{ name: 'cloth' }, { name: 'skin', head: true }, { name: 'hair', head: true }, { name: 'cloth', legs: true }, { name: 'skin', arm: 1 }]) {
                    // (A leg is a hair off straight, for its knee to know which way to go.)
                    expect(long(carried(pose, carriedBy(J, part, x, y, z), [x, y, z]), [x, y, z])).toBeLessThan(0.012);
                }
            }
        }
    });

    test('every corner is carried by somebody, and all of it: four bones at the most, and their shares come to one', () => {
        for (const who of WHO) for (const look of [-1, 0]) {
            const piece = makePiece({ who, level: 'far', look, mobile: true });
            for (const part of piece.parts) {
                const count = part.position.length / 3;
                expect([part.bone.length, part.share.length]).toEqual([count * 4, count * 4]);
                let [most, least] = [0, 2];
                for (let i = 0; i < count; i++) {
                    const all = part.share[i * 4] + part.share[i * 4 + 1] + part.share[i * 4 + 2] + part.share[i * 4 + 3];
                    [most, least] = [Math.max(most, all), Math.min(least, all)];
                }
                expect(most).toBeLessThan(1.0001);
                expect(least).toBeGreaterThan(0.9999);
                expect(part.bone.every((one) => one < BONES.length)).toBe(true);
            }
        }
        const J = skeletonOf(KINDS.veiled);
        const { bone, share } = weightsOf(J, { name: 'skin', arm: 1, position: new Float32Array([0.2, 0.9, 0]) });
        expect([bone[0], share[0]]).toEqual([B('foreL'), 1]);
    }, 60000);

    test('A FOOT GOES WHERE IT IS PUT, and it is the knee that bends for it, forward', () => {
        for (const who of WHO) {
            const J = JOINTS[who];
            for (const [y, z] of [[J.ankle[1], 0.3], [J.ankle[1] + 0.2, -0.25], [J.ankle[1] + 0.35, 0.1]]) {
                const P = restOf(J);
                P.at[1] = -0.06;
                P.feet.L.at = [J.ankle[0], y, z];
                const pose = poseOf(J, P);
                expect(long(moved(pose[B('footL')], J.ankle), P.feet.L.at)).toBeLessThan(1e-6);
                // The shin begins where the thigh ends, and is as long as it was.
                const knee = moved(pose[B('thighL')], J.knee);
                expect(long(knee, moved(pose[B('shinL')], J.knee))).toBeLessThan(1e-6);
                expect(long(knee, P.feet.L.at)).toBeCloseTo(long(J.knee, J.ankle), 5);
                const hip = moved(pose[B('hips')], J.hip);
                const k = (hip[1] - knee[1]) / (hip[1] - y);
                expect(knee[2]).toBeGreaterThan(hip[2] + (z - hip[2]) * k);
            }
        }
    });

    test('NOTHING IS TORN: in the middle of a run, and bent right down, no edge of any of it is stretched by more than a hand', () => {
        for (const who of WHO) {
            const J = JOINTS[who];
            const walker = createStride(who, J);
            const she = { who, x: 0, z: 0, yaw: 0, walked: 0, mode: 'running', lit: false, stoop: 0 };
            const poses = [facingOf(J, who === 'blind' ? 1 : 0).pose];
            for (let i = 0; i < 100; i++) {
                she.z -= 4 * DT;
                she.walked += 4 * DT;
                const { pose } = walker.step(she, { t: i * DT, long: 1.05 });
                if (i > 70 && i % 9 === 0) poses.push(pose);
            }
            for (const look of [-1, HEADS[who].length - 1]) {
                const piece = makePiece({ who, level: 'far', look, mobile: true });
                let worst = 0;
                for (const pose of poses) for (const part of piece.parts) {
                    const at = Array.from({ length: part.position.length / 3 }, (_, i) => carried(pose,
                        [0, 1, 2, 3].map((k) => [part.bone[i * 4 + k], part.share[i * 4 + k]]).filter(([, k]) => k > 0), [...part.position.slice(i * 3, i * 3 + 3)]));
                    const was = (i) => [...part.position.slice(i * 3, i * 3 + 3)];
                    for (let t = 0; t < part.index.length; t += 6) {
                        const [a, b] = [part.index[t], part.index[t + 1]];
                        worst = Math.max(worst, long(at[a], at[b]) - long(was(a), was(b)));
                    }
                }
                // (Hers is one skirt, with both of her legs in it.)
                expect(worst).toBeLessThan(who === 'her' && look < 0 ? 0.27 : 0.2);
            }
        }
    }, 120000);
});

/** One of them going `speed` in a straight line, watched once it has got going:
 *  for every picture, where its feet are, its hips, its chest and its arms. */
function going(who, speed, { step = who === 'smile' ? W.last.stride : W[who].step, mode = who === 'smile' ? 'running' : 'coming', yaw = 0, way = yaw, still = false, seconds = 5 } = {}) {
    const J = JOINTS[who];
    const walker = createStride(who, J);
    const she = { who, x: 0, z: 0, yaw, walked: 0, mode, lit: false, stoop: 0 };
    const out = [];
    const size = SIZE[who];
    const world = (at, [x, y, z]) => [at.x + size * (-Math.cos(at.yaw) * x + Math.sin(at.yaw) * z), size * y, at.z + size * (-Math.sin(at.yaw) * x - Math.cos(at.yaw) * z)];
    for (let i = 0; i < seconds / DT; i++) {
        she.x += Math.sin(way) * speed * DT;
        she.z -= Math.cos(way) * speed * DT;
        she.walked += speed * DT;
        const at = walker.step(she, { t: i * DT, long: step, still });
        if (i < 90) continue;
        const { feet } = walker.state;
        out.push({
            at, walked: she.walked,
            feet: ['L', 'R'].map((side, k) => {
                const ankle = other(J.ankle, k ? -1 : 1);
                const bone = at.pose[B(`foot${side}`)];
                const knee = moved(at.pose[B(`thigh${side}`)], other(J.knee, k ? -1 : 1));
                const [hip, foot] = [moved(at.pose[B('hips')], other(J.hip, k ? -1 : 1)), moved(bone, ankle)];
                const cos = hip.reduce((sum, v, a) => sum + (v - knee[a]) * (foot[a] - knee[a]), 0) / long(hip, knee) / long(foot, knee);
                return {
                    down: feet[k].q === 0, landed: feet[k].down, ahead: foot[2], bend: 180 - Math.acos(Math.max(-1, Math.min(1, cos))) / DEG,
                    ball: world(at, moved(bone, [ankle[0], 0, ankle[2] + 0.125 * J.foot]))
                };
            }),
            neck: moved(at.pose[B('chest')], J.neck), hands: ['L', 'R'].map((side, k) => moved(at.pose[B(`fore${side}`)], other(J.wrist, k ? -1 : 1))),
            shoulders: ['L', 'R'].map((side, k) => moved(at.pose[B('chest')], other(J.shoulder, k ? -1 : 1)))
        });
    }
    return out;
}
/** How many times a second a foot comes down. */
const often = (all) => all.slice(1).filter((one, i) => one.feet.some((foot, k) => foot.landed !== all[i].feet[k].landed)).length / (all.length * DT);
const GOES = [['her', 1.8], ['her', 3], ['her', 6.4], ['blind', 1.6], ['blind', 4.4], ['smile', 2.4], ['smile', 4.4]];

describe('how they walk', () => {
    test.each(GOES)('A FOOT THAT IS DOWN STAYS WHERE IT IS: %s, at %s meters a second', (who, speed) => {
        const all = going(who, speed);
        const slid = [];
        all.slice(1).forEach((one, i) => one.feet.forEach((foot, k) => {
            const was = all[i].feet[k];
            if (foot.down && was.down && foot.landed === was.landed) slid.push(Math.hypot(foot.ball[0] - was.ball[0], foot.ball[2] - was.ball[2]) / DT);
        }));
        expect(slid.length).toBeGreaterThan(60);
        // (Of what it would be if it were only carried along.)
        expect(slid.reduce((sum, v) => sum + v, 0) / slid.length).toBeLessThan(speed * 0.16);
        // It is on the ground, and never under it.
        for (const { feet } of all) for (const { ball } of feet) expect(ball[1]).toBeGreaterThan(-0.01);
    });

    test.each(GOES)('and it bends at the knee, and is not thrown about: %s, at %s', (who, speed) => {
        const all = going(who, speed);
        for (const k of [0, 1]) {
            const [least, most] = range(all.map(({ feet }) => feet[k].bend));
            expect(most).toBeGreaterThan(45);
            expect(least).toBeLessThan(40);
        }
        // Down a little at each step, and that is all.
        const [low, high] = range(all.map(({ neck }) => neck[1]));
        expect(high - low).toBeGreaterThan(0.01);
        expect(high - low).toBeLessThan(0.2);
        for (let i = 1; i < all.length; i++) expect(long(all[i].neck, all[i - 1].neck)).toBeLessThan(0.06);
    });

    test('ON THE STEP THAT IS HEARD, and no more often than legs can go: every one of them at a walk, and every so many in a hurry', () => {
        for (const [who, speed] of GOES) {
            const all = going(who, speed);
            const step = who === 'smile' ? W.last.stride : W[who].step;
            expect(often(all)).toBeLessThan(4.7);
            expect(often(all)).toBeGreaterThan(1.4);
            if (speed / step < 4) expect(often(all)).toBeCloseTo(speed / step, 0);
            all.slice(1).forEach((one, i) => {
                if (!one.feet.some((foot, k) => foot.landed !== all[i].feet[k].landed)) return;
                // It has only just gone by a whole number of them.
                expect((one.walked / step + 1e-6) % 1).toBeLessThan(speed * DT / step + 1e-5);
            });
        }
        // (It was eleven a second, for her.)
        expect(6.4 / W.her.step).toBeGreaterThan(11);
    });

    test('THEIR ARMS AND SHOULDERS MOVE (Steve: "what if we added some motion to the figures\' arms/shoulders?"), each arm with the other leg', () => {
        for (const [who, speed] of [['her', 1.8], ['blind', 2.4], ['smile', 2.4]]) {
            const all = going(who, speed);
            const mean = (list) => list.reduce((sum, v) => sum + v, 0) / list.length;
            const swings = [0, 1].map((k) => { const [a, b] = range(all.map(({ hands }) => hands[k][2])); return b - a; });
            expect(Math.max(...swings)).toBeGreaterThan(0.12);
            // One shoulder goes down, and then the other.
            const [low, high] = range(all.map(({ shoulders: [l, r] }) => l[1] - r[1]));
            expect(high - low).toBeGreaterThan(0.02);
            for (const k of [0, 1]) {
                const [hand, foot] = [all.map(({ hands }) => hands[k][2]), all.map(({ feet }) => feet[k].ahead)];
                const [a, b] = [mean(hand), mean(foot)];
                expect(mean(hand.map((v, i) => (v - a) * (foot[i] - b)))).toBeLessThan(0);
            }
        }
    });

    test('TWO OF THEM LIMP, each on its own leg, and the one between does not', () => {
        const ahead = (who, speed) => {
            const all = going(who, speed);
            return [0, 1].map((k) => Math.max(...all.map(({ feet }) => feet[k].ahead)));
        };
        const [hers, his, its] = [ahead('her', 1.8), ahead('blind', 2.4), ahead('smile', 2.4)];
        // (Her right is the good one, and his left.)
        expect(hers[1] - hers[0]).toBeGreaterThan(0.1);
        expect(his[0] - his[1]).toBeGreaterThan(0.1);
        expect(Math.abs(its[0] - its[1])).toBeLessThan(0.05);
        expect([GAITS.her.good, GAITS.smile.good, GAITS.blind.good]).toEqual([-1, 0, 1]);
    });

    test('NOBODY GOES BACKWARDS: its body is the way it is going, whoever it is looking at, and its head is round as far as a neck goes', () => {
        for (const off of [70, 110, 180]) {
            const all = going('blind', 3.4, { step: W.last.stride, mode: 'running', yaw: off * DEG, way: 0 });
            const { at } = all.at(-1);
            expect(Math.abs(wrap(at.yaw))).toBeLessThan(3 * DEG);
            const { r } = at.pose[B('head')];
            // (Which way its nose is, from the way that its body is.)
            const nose = Math.abs(Math.atan2(r[2], r[8])) / DEG;
            expect(nose).toBeGreaterThan(Math.min(off, 74) - 8);
            expect(nose).toBeLessThan(76);
        }
    });

    test('STOPPED BY A LIGHT, SHE IS AS SHE WAS, with a foot in the air if it was. Anybody else puts it down', () => {
        for (const who of ['her', 'blind']) {
            const walker = createStride(who, JOINTS[who]);
            const she = { who, x: 0, z: 0, yaw: 0, walked: 0, mode: 'coming', lit: false, stoop: 0 };
            let t = 0;
            let at = null;
            do {
                she.z -= 1.8 * DT;
                she.walked += 1.8 * DT;
                at = walker.step(she, { t: t += DT, long: W[who].step });
            } while (t < 2 || Math.max(...walker.state.feet.map(({ y }) => y)) < 0.05);
            const found = JSON.stringify(at);
            she.lit = true;
            for (let i = 0; i < 90; i++) at = walker.step(she, { t: t += DT, long: W[who].step });
            if (who === 'her') expect(JSON.stringify(at)).toBe(found);
            else expect(Math.max(...walker.state.feet.map(({ y }) => y))).toBeLessThan(0.005);
        }
    });

    test('PUT SOMEWHERE ELSE it is there at once, and standing on both feet, and nothing of it is left on the way', () => {
        for (const who of WHO) {
            const J = JOINTS[who];
            const walker = createStride(who, J);
            const she = { who, x: 0, z: 0, yaw: 0, walked: 3.3, mode: 'coming', lit: false, stoop: 0 };
            for (let i = 0; i < 80; i++) {
                she.z -= 0.03;
                she.walked += 0.03;
                walker.step(she, { t: i * DT, long: 0.8 });
            }
            Object.assign(she, { x: 6, z: 2, yaw: 2 });
            const at = walker.step(she, { t: 81 * DT, long: 0.8 });
            expect(at).toMatchObject({ x: 6, z: 2, yaw: 2 });
            for (const [side, name] of [[1, 'footL'], [-1, 'footR']]) expect(long(moved(at.pose[B(name)], other(J.ankle, side)), other(J.ankle, side))).toBeLessThan(0.05);
        }
    });

    test('TURNED ROUND WHERE IT STANDS, it steps round, a foot at a time, and does not twist like a rag', () => {
        const J = JOINTS.blind;
        const walker = createStride('blind', J);
        const she = { who: 'blind', x: 0, z: 0, yaw: 0, walked: 0, mode: 'coming', lit: false, stoop: 0 };
        let both = 0;
        for (let i = 0; i < 240; i++) {
            if (i === 30) she.yaw = 150 * DEG;
            walker.step(she, { t: i * DT, long: 0.8 });
            both = Math.max(both, walker.state.feet.filter(({ moves }) => moves).length);
        }
        expect(both).toBe(1);
        const { yaw, feet } = walker.state;
        expect(yaw).toBeCloseTo(150 * DEG, 1);
        for (const foot of feet) expect(Math.abs(wrap(foot.yaw - yaw))).toBeLessThan(35 * DEG);
    });

    test('THE SMILE HAS MOVED BEFORE ANYBODY HAS SEEN IT DO IT, and has stopped in the middle of a step, another one each time', () => {
        const J = JOINTS.smile;
        const walker = createStride('smile', J);
        const she = { who: 'smile', x: 0, z: 0, yaw: 0, walked: 0, mode: 'coming', lit: true, stoop: 0 };
        const stops = [];
        let t = 0;
        for (let hop = 0; hop < 8; hop++) {
            she.z -= W.smile.stride;
            she.walked += W.smile.stride;
            const seen = [];
            for (let i = 0; i < 20; i++) seen.push(walker.step(she, { t: t += DT, long: W.smile.stride }));
            // There in an eighth of a second, and not one frame of it backwards.
            expect(Math.abs(seen[7].z - she.z)).toBeLessThan(1e-9);
            for (let i = 1; i < seen.length; i++) expect(seen[i].z).toBeLessThanOrEqual(seen[i - 1].z);
            const feet = ['L', 'R'].map((side, k) => moved(seen.at(-1).pose[B(`foot${side}`)], other(J.ankle, k ? -1 : 1))[2]);
            if (hop > 1) stops.push(feet[0] - feet[1]);
        }
        stops.forEach((apart, i) => {
            expect(Math.abs(apart)).toBeGreaterThan(0.25);
            if (i) expect(Math.sign(apart)).toBe(-Math.sign(stops[i - 1]));
        });
    });

    test('WHOEVER HAS ASKED FOR LESS TO MOVE has it walk, and nothing lurch or swing', () => {
        const [calm, not] = [true, false].map((still) => going('her', 1.8, { still }));
        const side = (all) => { const [a, b] = range(all.map(({ neck }) => neck[0])); return b - a; };
        const arm = (all) => { const [a, b] = range(all.map(({ hands, neck }) => hands[1][2] - neck[2])); return b - a; };
        expect(side(calm)).toBeLessThan(side(not) * 0.45);
        expect(arm(calm)).toBeLessThan(arm(not) * 0.45);
    });
});

describe('how the one with no eyes folds', () => {
    test('they are as big as they are said to be, and so are their faces', () => {
        expect(SIZE).toEqual({ her: 1, smile: 1.07, blind: 1.18 });
        for (const [who, kind] of [['her', 'veiled'], ['smile', 'smiling'], ['blind', 'sealed']]) {
            const { build = null } = KINDS[kind];
            expect(FACE[who]).toBeCloseTo((build ? build.head : 1) * SIZE[who], 1);
        }
    });

    test('ITS FEET ARE WHERE THEY WERE, its back goes down, its arms hang, and its face is still to the front', () => {
        const J = JOINTS.blind;
        const { pose, face } = facingOf(J, 1, [0, J.neck[1] + 0.17, 0.09]);
        for (const side of [1, -1]) expect(long(moved(pose[B(side > 0 ? 'footL' : 'footR')], other(J.ankle, side)), other(J.ankle, side))).toBeLessThan(1e-6);
        const chest = pose[B('chest')].r;
        // (Which way the front of its chest is: to the ground, nearly.)
        expect(chest[5]).toBeLessThan(-0.8);
        expect(pose[B('head')].r[8]).toBeGreaterThan(0.98);
        const [shoulder, wrist] = [moved(pose[B('armL')], J.shoulder), moved(pose[B('foreL')], J.wrist)];
        expect(shoulder[1] - wrist[1]).toBeGreaterThan(0.58);
        expect(Math.abs(shoulder[2] - wrist[2])).toBeLessThan(0.12);
        // As far forward as the rules take it to be.
        expect(face[2] * SIZE.blind).toBeGreaterThan(W.blind.leans - 0.1);
        expect(face[2] * SIZE.blind).toBeLessThan(W.blind.leans + 0.1);
        expect(Math.abs(face[1] * SIZE.blind - C.seat.eyeHeight)).toBeLessThan(0.12);
    });
});

describe('and when it does', () => {
    /** It, `gap` meters in front of somebody, having heard them. */
    function facing(gap, more = {}) {
        const walk = K.createWalk(woods, C, { from: 3 });
        const { me, figures: { blind } } = walk;
        walk.due = [];
        const way = me.yaw + 0.1;
        K.stand(walk, blind, { x: me.x + Math.sin(way) * gap, z: me.z - Math.cos(way) * gap }, 'coming');
        Object.assign(blind, { mind: 'listen', left: 3, known: true }, more);
        return walk;
    }
    const go = (walk, seconds, forward = 0) => {
        const out = [];
        for (let t = 0; t < seconds && walk.phase === 'walking'; t += 1 / 30) {
            K.stepWalk(walk, { yaw: walk.me.yaw, pitch: 0 }, { forward, half: 0.8 }, 1 / 30);
            out.push({ t, stoop: walk.figures.blind.stoop, mind: walk.figures.blind.mind });
        }
        return out;
    };

    test('WHOEVER STANDS STILL FOR IT HAS IT COME DOWN TO THEM, slowly, and it does not have them by it', () => {
        const walk = facing(1.45);
        const all = go(walk, 2.6);
        expect(walk.phase).toBe('walking');
        expect(all[8].stoop).toBeLessThan(0.55);
        expect(all.at(-1).stoop).toBeGreaterThan(0.95);
        for (let i = 1; i < all.length; i++) expect(all[i].stoop).toBeGreaterThanOrEqual(all[i - 1].stoop);
        // AND IT STANDS UP AGAIN TO GO.
        const after = go(walk, 4);
        expect(after.some(({ mind }) => mind === 'roam')).toBe(true);
        expect(after.at(-1).stoop).toBeLessThan(0.05);
    });

    test('the nearer it is the farther, and not at all from across the clearing, or before it has heard anybody', () => {
        const [near, middle, far] = [1.6, 3.2, 6].map((gap) => go(facing(gap), 2.6).at(-1).stoop);
        expect(near).toBeGreaterThan(0.9);
        expect(middle).toBeGreaterThan(0.3);
        expect(middle).toBeLessThan(0.75);
        expect(far).toBe(0);
        expect(go(facing(1.6, { known: false }), 2.6).at(-1).stoop).toBe(0);
    });

    test('THEIR FLASHLIGHT IS TURNED DOWN FOR A FACE THAT NEAR, as it is for anybody\'s', () => {
        const share = (stoop) => {
            const walk = facing(1.45);
            const yaw = walk.me.yaw + 0.1;
            for (let i = 0; i < 40; i++) {
                walk.figures.blind.stoop = stoop;
                K.stepWalk(walk, { yaw, pitch: 0 }, { half: 0.8 }, 1 / 30);
            }
            return walk.torch.share;
        };
        expect(share(1)).toBeLessThan(share(0) * 0.62);
        expect(share(1)).toBeGreaterThanOrEqual(W.dim.least);
    });
});
