// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * Somebody out in the fog (shapes.js and shapeview.js, 2026-12-26). Steve: "What
 * if we added some non-interactive NPC figures in the background? Barely visible
 * through the fog, and they never get too close to the user?"
 *
 * What is held is those three things: that they are nothing to the walk, that
 * they are barely to be seen and still are, and that they are never near. And
 * that nobody has to wonder which of them is her.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const THREE = await loadRealThree();
globalThis.THREE = THREE;
const { NIGHTMARE_CONFIG } = await import('../www/nightmare/js/config.js');
const K = await import('../www/nightmare/js/walk.js');
const { stepShapes, shownFrom } = await import('../www/nightmare/js/shapes.js');
const { buildWoods, blocked } = await import('../www/nightmare/js/woods.js');
const { fogBetween, patchFog } = await import('../www/nightmare/js/fog.js');
const { snapOf, ghostAt } = await import('../www/nightmare/js/tape.js');
const { makePiece, outlineOf } = await import('../www/nightmare/js/walkfigures.js');
const { createShapesView, asShape } = await import('../www/nightmare/js/shapeview.js');
const { SIZE } = await import('../www/nightmare/js/stride.js');

const C = K.walkRules(NIGHTMARE_CONFIG);
const W = K.WALK;
const Q = W.shapes;
const woods = buildWoods(C.woods, C.camp);
const DT = 1 / 30;
const WHO = ['her', 'smile', 'blind'];
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const toward = (a, b) => Math.atan2(b.x - a.x, a.z - b.z);
const flashAt = (age) => (age < 0.05 ? age / 0.05 : age < 0.7 ? Math.exp(-(age - 0.05) / 0.12) : 0);

/** Somebody who walks from one lantern to the next, and puts the light on her when
 *  she is there. `each(walk, t)` has every moment of it. */
function stroll({ seed = 1, from = 1, half = 0.8, rules = W, most = 60, each = () => {} } = {}) {
    const walk = K.createWalk(woods, C, { seed, from, trip: K.tripOf(seed), W: rules });
    const { me, her, figures: { blind } } = walk;
    let [yaw, age] = [me.yaw, 9];
    const log = [];
    for (let t = 0; t < most && walk.phase === 'walking' && walk.leg === from; t += DT) {
        age += DT;
        const near = flat(walk.goal, me) < 1.6;
        const look = her.mode === 'coming' && her.darkFor >= 0 && K.gapOf(walk, her) < 6 ? her : walk.goal;
        yaw += Math.max(-0.1, Math.min(0.1, wrap(toward(me, look) - yaw)));
        const waits = blind.mode === 'coming' && blind.mind === 'hunt';
        const events = K.stepWalk(walk, { yaw, pitch: 0 }, { ...(near ? { act: true } : waits ? {} : { forward: 1 }), half, flash: flashAt(age) }, DT);
        for (const event of events) {
            if (event.type === 'stroke') age = 0;
            if (event.type !== 'shape') log.push([t.toFixed(2), event.type, event.who, event.x, event.z].join());
        }
        log.push([me.x, me.z, ...Object.values(walk.figures).flatMap(({ mode, x, z }) => [mode, x, z])].join());
        each(walk, t, events);
    }
    return { walk, log };
}

/** Somebody with nobody after them, and one shape of the kind that is wanted. */
function met(how, { seed = 1, half = 0.8, from = 2, pace = how === 'paces' } = {}) {
    for (let i = seed; i < seed + 60; i++) {
        const walk = K.createWalk(woods, C, { seed: i, from, storm: false, hand: false, stutter: false, feint: false });
        walk.due = [];
        walk.stir.hushed = Infinity;
        walk.shapes.last = null;
        const { yaw } = walk.me;
        for (let t = 0; t < 8 && !walk.shapes.list.length; t += DT) K.stepWalk(walk, { yaw, pitch: 0 }, { forward: pace && walk.legTime > 11 ? 1 : 0, half }, DT);
        const [one] = walk.shapes.list;
        if (!one || one.how !== how) continue;
        // (And no more of them, to be asked about one.)
        walk.shapes.wait = Infinity;
        return { walk, one, go: (seconds, input = {}, turn = 0) => { for (let t = 0; t < seconds - 1e-6; t += DT) K.stepWalk(walk, { yaw: yaw + turn, pitch: 0 }, { half, ...input }, DT); } };
    }
    throw new Error(`nobody ${how}`);
}

describe('NOTHING THEY DO IS ANYTHING TO THE WALK', () => {
    test.each([1, 2, 3, 4])('it is the same walk without them, to the last step of everybody in it: from lantern %i', (from) => {
        let some = 0;
        for (let seed = 1; seed <= 3; seed++) {
            const { walk, log } = stroll({ seed, from });
            const without = stroll({ seed, from, rules: { ...W, shapes: { ...Q, most: [0, 0, 0, 0, 0, 0] } } });
            expect(without.walk.shapes.count).toBe(0);
            some += walk.shapes.count;
            expect(log.join('\n') === without.log.join('\n')).toBe(true);
        }
        expect(some).toBeGreaterThan(0);
    }, 60000);

    test('nor are they in the way of anybody, or of the light', () => {
        const { walk, one } = met('stands');
        const { me } = walk;
        Object.assign(one, { x: me.x + Math.sin(me.yaw) * 1.5, z: me.z - Math.cos(me.yaw) * 1.5 });
        const from = { x: me.x, z: me.z };
        const [free, held] = [[], [one]].map((list) => {
            Object.assign(me, { ...from, vx: 0, vz: 0 });
            walk.torch.share = 1;
            for (let t = 0; t < 1; t += DT) { walk.shapes.list = list; K.stepWalk(walk, { yaw: me.yaw, pitch: 0 }, { forward: 1 }, DT); }
            return [me.x, me.z, walk.torch.share];
        });
        held.forEach((v, i) => expect(v).toBeCloseTo(free[i], 9));
    });
});

describe('BARELY TO BE SEEN', () => {
    test('there is somebody out there on every stretch but the first, more of them as it goes on, and NOBODY FROM THE FIFTH LANTERN ON', () => {
        expect(Q.most[0]).toBe(0);
        expect(Q.most.at(-1)).toBe(0);
        for (let i = 2; i < 5; i++) expect(Q.most[i]).toBeGreaterThanOrEqual(Q.most[i - 1]);
        const count = [0, 0, 0, 0, 0];
        for (let from = 0; from < 5; from++) for (let seed = 1; seed <= 6; seed++) {
            stroll({ seed, from, each: ({ leg, shapes: { list } }) => { if (leg === from) count[from] = Math.max(count[from], list.length); expect(list.length <= Q.most[leg]).toBe(true); } });
        }
        expect(count[0]).toBe(0);
        for (const most of count.slice(1)) expect(most).toBeGreaterThan(0);
        const { walk } = stroll({ from: 5, seed: 1, most: 20, each: ({ shapes }) => { if (shapes.list.length) throw new Error('somebody'); } });
        expect(walk.shapes.count).toBe(0);
    }, 60000);

    test.each([['a wide screen', 0.8], ['a phone held upright', 0.31]])('ON %s SOME OF IT IS IN THE PICTURE for whoever only walks on, and it is not most of it', (_, half) => {
        let [all, seen] = [0, 0];
        // (So little of it is in a narrow picture that six walks can say anything.)
        const walks = half < 0.5 ? 14 : 6;
        for (let from = 1; from < 5; from++) for (let seed = 1; seed <= walks; seed++) stroll({
            seed, from, half, each({ me, shapes: { list } }) {
                all += 1;
                const eye = { x: me.x, y: W.eye, z: me.z };
                if (list.some((one) => {
                    const at = { x: one.x, y: 1.3, z: one.z };
                    return one.part * shownFrom(one, me, Q) * (1 - fogBetween(eye, at)) > 0.12 && Math.abs(wrap(toward(me, one) - me.yaw)) < half && !blocked(eye, at, woods);
                })) seen += 1;
            }
        });
        expect(seen / all).toBeGreaterThan(0.08);
        expect(seen / all).toBeLessThan(0.45);
    }, 60000);

    test('AND THE FOG HAS MOST OF EACH, wherever it is seen: never more than two fifths of it is there', () => {
        const eye = { x: 0, y: W.eye, z: 0 };
        for (let off = 5; off < 15; off += 0.1) {
            const at = { x: 0, z: -off };
            const much = shownFrom(at, eye, Q) * (1 - fogBetween(eye, { ...at, y: 1.3 }));
            expect(much).toBeLessThan(0.4);
        }
        // (And at the distances they are put at there is something.)
        for (const [near] of Object.values(Q.off)) expect(1 - fogBetween(eye, { x: 0, y: 1.3, z: -near })).toBeGreaterThan(0.15);
    });

    test('IN A FLASH OF LIGHTNING they are all as they were, coming or going, and nobody else is there', () => {
        const { walk, one } = met('stands');
        for (const leaves of [false, true]) {
            Object.assign(one, { part: 0.5, leaves });
            walk.shapes.wait = 0;
            walk.sky.flash = 1;
            for (let i = 0; i < 6; i++) stepShapes(walk, DT);
            expect(one.part).toBe(0.5);
            expect(walk.shapes.list).toEqual([one]);
            walk.sky.flash = 0;
            walk.shapes.wait = Infinity;
            stepShapes(walk, DT);
            expect(Math.sign(one.part - 0.5)).toBe(leaves ? -1 : 1);
        }
    });

    test('NOBODY SEES ONE COME OR GO: it is there little by little, and nothing changes in a flash of lightning', () => {
        for (let seed = 1; seed <= 4; seed++) {
            const before = new Map();
            let lit = false;
            stroll({
                seed, from: 4, each({ shapes: { list }, sky, torch, me }) {
                    // (What there is of it to be seen: past the end of the fog that is
                    // nothing, and one may go out there.)
                    const now = new Map(list.map((one) => [one.id, one.part * shownFrom(one, me, Q) * (1 - fogBetween({ x: me.x, y: W.eye, z: me.z }, { x: one.x, y: 1.3, z: one.z }))]));
                    for (const [id, much] of now) {
                        const was = before.get(id) || { much: 0, part: 0 };
                        expect(Math.abs(much - was.much)).toBeLessThan(0.13);
                        if (sky.flash > 0.5 && lit) expect(list.find((one) => one.id === id).part).toBe(was.part);
                    }
                    for (const [id, { much }] of before) if (!now.has(id) && torch.on) expect(much).toBeLessThan(0.13);
                    before.clear();
                    for (const one of list) before.set(one.id, { much: now.get(one.id), part: one.part });
                    // (From one moment in the light to the next. What was there as
                    // it struck was in the dark.)
                    lit = sky.flash > 0.5;
                }
            });
        }
    }, 60000);
});

describe('AND NEVER NEAR', () => {
    test('whoever walks straight at one has nobody in front of them, well before they are there', () => {
        const { walk, one } = met('stands');
        const { me } = walk;
        let least = Infinity;
        for (let t = 0; t < 8 && walk.shapes.list.length; t += DT) {
            K.stepWalk(walk, { yaw: toward(me, one), pitch: 0 }, { forward: 1, half: 0.8 }, DT);
            if (walk.shapes.list.length) least = Math.min(least, flat(me, one));
        }
        expect(walk.shapes.list).toHaveLength(0);
        expect(least).toBeGreaterThan(Q.gone - 0.1);
        expect(shownFrom({ x: 0, z: 0 }, { x: Q.gone, z: 0 }, Q)).toBe(0);
        expect(Q.gone).toBeGreaterThanOrEqual(7);
    });

    test('A FLASHLIGHT HELD ON ONE FINDS NOBODY, in a second or two', () => {
        const { walk, one, go } = met('stands');
        go(1.5);
        expect(walk.shapes.list).toHaveLength(1);
        const { me } = walk;
        const turn = toward(me, one) - me.yaw;
        go(0.4, {}, turn);
        expect(walk.shapes.list).toHaveLength(1);
        go(Q.looks + Q.fades, {}, turn);
        expect(walk.shapes.list).toHaveLength(0);
    });

    test('and when the flashlight goes out they are gone with it, all at once', () => {
        const { walk, go } = met('stands');
        go(1);
        walk.torch.on = false;
        walk.falter.left = 0.5;
        go(DT);
        expect(walk.shapes.list).toHaveLength(0);
    });
});

describe('WHAT THEY ARE DOING', () => {
    test('one is standing there, and is turned to them wherever they go', () => {
        const { walk, one, go } = met('stands');
        const at = { x: one.x, z: one.z };
        for (let i = 0; i < 4; i++) {
            go(0.3, { side: 1 });
            expect(flat(one, at)).toBe(0);
            expect(wrap(one.yaw - toward(one, walk.me))).toBeCloseTo(0, 1);
        }
    });

    test('one goes where they go, no nearer and no farther, and stops when they do', () => {
        const { walk, one, go } = met('paces');
        const first = flat(one, walk.me);
        go(2, { forward: 1 });
        expect(one.walked).toBeGreaterThan(2);
        expect(Math.abs(flat(one, walk.me) - first)).toBeLessThan(1.6);
        go(1.2);
        const { walked } = one;
        go(0.5);
        expect(one.walked - walked).toBeLessThan(0.05);
    });

    test('and one has its back to them, and is farther off all the time, however they come after it', () => {
        for (const input of [{}, { forward: 1 }]) {
            const { walk, one, go } = met('goes');
            const { me } = walk;
            let last = flat(one, me);
            go(0.6, input);
            for (let i = 0; i < 4 && walk.shapes.list.length; i++) {
                go(0.4, input);
                expect(flat(one, me)).toBeGreaterThan(last - 0.12);
                last = flat(one, me);
                expect(Math.abs(wrap(one.yaw - toward(me, one)))).toBeLessThan(0.9);
            }
        }
    });
});

describe('NOBODY IS TAKEN FOR ONE OF THE THREE', () => {
    test('none has the outline of anybody who is really there, and one that has goes when they come', () => {
        const { walk, one, go } = met('stands');
        go(1);
        expect(one.leaves).toBe(false);
        K.stand(walk, walk.figures[one.who], { x: walk.me.x, z: walk.me.z + 11 }, 'shown');
        stepShapes(walk, DT);
        expect(one.leaves).toBe(true);
        let shared = 0;
        for (let from = 1; from < 5; from++) for (let seed = 1; seed <= 4; seed++) stroll({
            seed, from, each({ figures, shapes: { list } }) {
                expect(new Set(list.map(({ who }) => who)).size).toBe(list.length);
                for (const { who, leaves } of list) if (K.isThere(figures[who]) && !leaves) shared += 1;
            }
        });
        expect(shared).toBe(0);
    }, 60000);

    test('no more of them come while one of the three is near, or is being shown', () => {
        for (const spoil of [(walk) => K.stand(walk, walk.her, { x: walk.me.x, z: walk.me.z + 4 }, 'shown'), (walk) => { walk.show = { what: 'none' }; }]) {
            const walk = K.createWalk(woods, C, { seed: 2, from: 2 });
            walk.shapes.wait = 0;
            walk.half = 0.8;
            spoil(walk);
            for (let i = 0; i < 300; i++) stepShapes(walk, DT);
            expect(walk.shapes.count).toBe(0);
        }
    });

    test('each is put out of the flashlight and in the picture, and in nobody\'s light', () => {
        let count = 0;
        for (let from = 1; from < 5; from++) for (let seed = 1; seed <= 6; seed++) stroll({
            seed, from, each(walk, t, events) {
                for (const event of events.filter(({ type }) => type === 'shape')) {
                    count += 1;
                    const aside = Math.abs(K.asideOf(walk, event));
                    expect(aside).toBeGreaterThan(W.torch.angle);
                    expect(aside).toBeLessThan(0.8);
                    for (const light of K.lightsOf(walk, 0)) expect(flat(light, event)).toBeGreaterThan(light.radius);
                }
            }
        });
        expect(count).toBeGreaterThan(20);
    }, 60000);
});

describe('IN THE VIDEO', () => {
    test('they are on the tape as they were, and move between one look and the next', () => {
        const { walk, one } = met('stands');
        const place = { C: walk.C, W: walk.W, woods, lanterns: walk.lanterns };
        const a = snapOf(walk, 0);
        Object.assign(one, { x: one.x + 0.2, walked: 0.2, part: 1 });
        const b = snapOf(walk, 0.05);
        const strip = { snaps: [a, b], place };
        const [now] = ghostAt(strip, 0.025).shapes.list;
        expect(now).toMatchObject({ id: one.id, who: one.who });
        expect(now.x).toBeCloseTo(one.x - 0.1, 6);
        // (One that has gone by the next look is where it was, and is not lost.)
        b.shapes.list = [];
        expect(ghostAt(strip, 0.025).shapes.list).toHaveLength(1);
        expect(ghostAt(strip, 0.05).shapes.list).toHaveLength(0);
    });
});

describe('how they are drawn', () => {
    const pieces = WHO.flatMap((who) => [-1, 0, 1].map((look) => makePiece({ who, level: 'far', look, mobile: true })));
    const view = () => {
        const made = createShapesView(new THREE.Scene(), { W });
        for (const piece of pieces) made.add(piece);
        return made;
    };
    const walkOf = (list) => ({ me: { x: 0, z: 0 }, shapes: { list: list.map((one, id) => ({ id, mode: 'walking', x: 0, z: -9.5, yaw: Math.PI, walked: 0, part: 1, ...one })) } });

    test('EACH IS ONE DRAW, and less than half as much of it as the figure is, AND STILL HAS ALL ITS LIMBS', () => {
        const { slots, group } = view();
        expect(group.children).toHaveLength(3);
        for (const who of WHO) {
            const { mesh } = slots[who];
            const parts = pieces.filter((piece) => piece.who === who && piece.look < 1).flatMap((piece) => piece.parts.filter(({ name }) => ['skin', 'cloth', 'hair'].includes(name)));
            const triangles = parts.reduce((sum, { index }) => sum + index.length / 3, 0);
            expect(mesh.geometry.index.count / 3).toBeLessThan(triangles * 0.45);
            expect(mesh.castShadow).toBe(false);
            // WHEREVER THERE IS ANY OF THE FIGURE THERE IS SOME OF ITS OUTLINE,
            // from the ground up: all the way across, a hand's width at a time.
            const across = (arrays) => {
                const rows = new Map();
                for (const at of arrays) for (let i = 0; i < at.length; i += 3) {
                    const row = Math.floor(at[i + 1] / 0.14);
                    const now = rows.get(row) || [Infinity, -Infinity];
                    rows.set(row, [Math.min(now[0], at[i]), Math.max(now[1], at[i])]);
                }
                return rows;
            };
            const is = across([mesh.geometry.attributes.position.array]);
            for (const [row, [left, right]] of across(parts.map(({ position }) => position))) {
                expect(is.has(row)).toBe(true);
                expect(Math.abs(is.get(row)[0] - left)).toBeLessThan(0.06);
                expect(Math.abs(is.get(row)[1] - right)).toBeLessThan(0.06);
            }
        }
    });

    test('an outline is whole: every corner it names is there, once, and is carried by its bones', () => {
        const { position, index, bone, share } = outlineOf(pieces[0].parts);
        const count = position.length / 3;
        expect(Math.max(...index)).toBeLessThan(count);
        expect([bone.length, share.length]).toEqual([count * 4, count * 4]);
        for (let i = 0; i < count; i++) expect(share.slice(i * 4, i * 4 + 4).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 3);
        expect([...position].every(Number.isFinite)).toBe(true);
    });

    test('only whoever is out there, where they are, as tall as they are, and as much of them as there is', () => {
        const { slots, show } = view();
        show(walkOf([{ who: 'blind', x: 3, part: 0.5 }]), 1);
        expect(WHO.map((who) => slots[who].mesh.visible)).toEqual([false, false, true]);
        const { mesh, shown } = slots.blind;
        expect([mesh.position.x, mesh.position.y, mesh.position.z]).toEqual([3, 0, -9.5]);
        expect(mesh.scale.x).toBe(SIZE.blind);
        expect(shown.value).toBeCloseTo(0.5, 6);
        // FROM A CAMERA ON A TREE AS WELL: it is no nearer to that.
        show(walkOf([{ who: 'blind' }]), 2, { eye: { x: 0, z: -5 } });
        expect(mesh.visible).toBe(false);
        show(walkOf([]), 3);
        expect(mesh.visible).toBe(false);
    });

    test('IT WALKS, one foot and then the other, the one who smiles as well as the rest', () => {
        for (const who of WHO) {
            const { slots, show } = view();
            const apart = [];
            for (let i = 0; i < 150; i++) {
                show(walkOf([{ who, z: -9.5 - i * 0.03, yaw: 0, walked: i * 0.03 }]), 1 + i / 60);
                if (i > 60) apart.push(slots[who].stride.state.feet.reduce((d, foot, k) => d + (k ? -foot.z : foot.z), 0));
            }
            expect(Math.max(...apart)).toBeGreaterThan(0.2);
            expect(Math.min(...apart)).toBeLessThan(-0.2);
            // (And goes on evenly. In the light the smile is only ever somewhere
            // else, and out there it is somebody walking.)
            expect(slots[who].stride.state.hop).toBe(null);
        }
    });

    test('NO LIGHT IS ON IT, and what the fog has of it is the very color of the fog', () => {
        patchFog(THREE);
        const { slots } = view();
        const { paint, shown } = slots.her;
        expect(paint.isMeshBasicMaterial).toBe(true);
        expect(paint.fog).toBe(true);
        expect(paint.transparent).toBe(false);
        expect(Math.max(...paint.color.toArray())).toBeLessThan(0.01);
        const shader = { uniforms: {}, fragmentShader: THREE.ShaderLib.basic.fragmentShader };
        paint.onBeforeCompile(shader);
        expect(shader.uniforms.uShown).toBe(shown);
        // After the fog has been put on it, once, and in the fog's own words.
        const text = shader.fragmentShader;
        expect(text.split('uniform float uShown;')).toHaveLength(2);
        expect(text.split('mix( fogColor * fogShade, gl_FragColor.rgb, uShown )')).toHaveLength(2);
        expect(text.indexOf('uShown )')).toBeGreaterThan(text.indexOf('#include <fog_fragment>'));
        expect(THREE.ShaderChunk.fog_fragment).toContain('float fogShade');
        // (And under three's own fog there is no such word.)
        expect(asShape(THREE.ShaderLib.basic.fragmentShader, false)).toContain('mix( fogColor, gl_FragColor.rgb, uShown )');
        expect(new Set(WHO.map((who) => slots[who].paint.customProgramCacheKey())).size).toBe(1);
    });
});
