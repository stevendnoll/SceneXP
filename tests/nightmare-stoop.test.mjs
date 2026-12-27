// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * THE ONE WITH NO EYES BENDS DOWN (stoop.js, 2026-12-26), and when it does
 * (walkers.js `stepBlind`). How it looks doing it is in
 * tests/nightmare-walkview.
 */
const { bentAt, bentOf, STOOP, SIZE, FACE, HIP } = await import('../www/nightmare/js/stoop.js');
const { KINDS } = await import('../www/nightmare/js/stranger.js');
const { makePiece, HEADS } = await import('../www/nightmare/js/walkfigures.js');
const { NIGHTMARE_CONFIG } = await import('../www/nightmare/js/config.js');
const K = await import('../www/nightmare/js/walk.js');
const { buildWoods } = await import('../www/nightmare/js/woods.js');

const C = K.walkRules(NIGHTMARE_CONFIG);
const W = K.WALK;
const woods = buildWoods(C.woods, C.camp);
const skin = { name: 'skin' };

describe('how it folds', () => {
    test('it is made bigger, and only that one is, and its face and its legs are where they are said to be', () => {
        expect(SIZE).toEqual({ her: 1, smile: 1, blind: 1.18 });
        for (const [who, kind] of [['her', 'veiled'], ['smile', 'smiling'], ['blind', 'sealed']]) {
            const { build = { head: 1, leg: { hip: [0, 0.7, 0] } } } = KINDS[kind];
            expect(FACE[who]).toBeCloseTo(build.head * SIZE[who], 1);
            expect(HIP[who]).toBeCloseTo(build.leg.hip[1], 5);
        }
        expect(STOOP.who).toBe('blind');
    });

    test('ITS FEET ARE WHERE THEY WERE, its back goes down, and its face is still to the front', () => {
        expect(bentAt({ name: 'cloth' }, [0.05, 0.4, 0.1]).position).toEqual([0.05, 0.4, 0.1]);
        const chest = bentAt(skin, [0, 1.42, 0.12], [0, 0, 1]);
        expect(chest.position[1]).toBeLessThan(1.2);
        expect(chest.position[2]).toBeGreaterThan(0.4);
        // The front of its chest is to the ground, nearly.
        expect(chest.normal[1]).toBeLessThan(-0.8);
        // AND ITS FACE IS NOT. (Tipped over in one piece it looked at the floor.)
        const face = bentAt({ name: 'skin', head: true }, [0, 1.75, 0.1], [0, 0, 1]);
        expect(face.normal[2]).toBeGreaterThan(0.98);
        expect(face.position[1]).toBeLessThan(1.5);
        expect(face.position[2]).toBeGreaterThan(0.55);
    });

    test('ITS ARMS HANG STRAIGHT DOWN, and so does the hair in front of its face, and what is behind lies on its back', () => {
        const hang = (part, x, from, to, z) => {
            const [a, b] = [from, to].map((y) => bentAt(part, [x, y, z]).position);
            return { down: a[1] - b[1], along: Math.abs(a[2] - b[2]) };
        };
        const arm = hang({ name: 'skin', arm: 1 }, 0.3, 1.35, 0.8, 0);
        expect(arm.down).toBeGreaterThan(0.53);
        expect(arm.along).toBeLessThan(0.08);
        const front = hang({ name: 'hair', head: true }, 0.04, 1.6, 1.25, 0.1);
        expect(front.down).toBeCloseTo(0.35, 2);
        expect(front.along).toBeLessThan(0.01);
        const back = hang({ name: 'hair', head: true }, 0.02, 1.55, 1.35, -0.1);
        expect(back.along).toBeGreaterThan(back.down);
    });

    test('NOTHING IS TORN: no edge of any of it is stretched by more than a hand, whichever head it has on', () => {
        for (const look of [-1, ...HEADS.blind.map((_, i) => i)]) {
            const piece = makePiece({ who: 'blind', level: 'far', look, mobile: true });
            let worst = 0;
            for (const part of piece.parts) {
                if (part.leg) {
                    expect(part.bent).toBeUndefined();
                    continue;
                }
                expect(part.bent.position).toHaveLength(part.position.length);
                expect(part.bent.normal.every(Number.isFinite)).toBe(true);
                const long = (list, a, b) => Math.hypot(list[a * 3] - list[b * 3], list[a * 3 + 1] - list[b * 3 + 1], list[a * 3 + 2] - list[b * 3 + 2]);
                for (let t = 0; t < part.index.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
                    const [i, j] = [part.index[t + a], part.index[t + b]];
                    worst = Math.max(worst, long(part.bent.position, i, j) - long(part.position, i, j));
                }
            }
            expect(worst).toBeLessThan(0.12);
            if (look >= 0) expect(piece.down[1]).toBeLessThan(piece.face[1] - 0.2);
        }
        // The others are made as they were.
        expect(makePiece({ who: 'smile', level: 'far', look: 0, mobile: true })).toMatchObject({ down: null });
        const part = { name: 'skin', position: new Float32Array([0, 1.3, 0]), normal: new Float32Array([0, 0, 1]) };
        expect(bentOf(part).position).toHaveLength(3);
        expect(part.position[1]).toBeCloseTo(1.3, 5);
    });
});

describe('when it does', () => {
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
