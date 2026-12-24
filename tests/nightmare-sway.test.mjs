// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The wind in the branches (www/nightmare/js/woodsview.js `bendAt`,
 * `stepSway`, `swayTrees`, `swayDeep`, Steve, 2026-12-20: "Would it be
 * possible to have some of the tree branches and background forest canopy
 * sway in the wind?").
 *
 * THREE PROMISES, and then the shader. The trunk does not move, because a
 * trunk is what the rule of light hides a figure behind. The sway is the
 * night's own wind. And a visitor who asks for less motion has still woods.
 *
 * THE SWAY ITSELF IS A FEW LINES OF GLSL, AND NOTHING HERE CAN COMPILE
 * THEM. So they are held as text, for the mistakes that can be made in
 * them (tests/garden-shaders is why): a reserved word, a whole number where
 * a float is wanted, a name used and never declared, a uniform handed more
 * or fewer numbers than it is declared with. And three.js's own shaders are
 * held to still have the lines these are written after, so a new release
 * that rewords them fails here and not, silently, in the browser.
 */
import { readFileSync } from 'node:fs';
import { loadRealThree, THREE_BUNDLE } from './helpers/real-three.mjs';

const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const W = await import('../www/nightmare/js/woods.js');
const WV = await import('../www/nightmare/js/woodsview.js');
const S = await import('../www/nightmare/js/stage.js');

const Y = C.woods.sway;
const TURN = Math.PI * 2;
const DEG = Math.PI / 180;
const treeNo = (variant) => W.treeOf(C.woods.seed + 101 * (variant + 1), C.woods.tree);

let THREE;
let view;
beforeAll(async () => {
    THREE = await loadRealThree();
    globalThis.THREE = THREE;
    const built = S.buildScene(C, { aspect: 16 / 9 });
    view = WV.createWoodsView(built.scene, C, W.buildWoods(C.woods, C.camp));
});
afterAll(() => {
    delete globalThis.THREE;
});

describe('THE TRUNK DOES NOT MOVE: it is the rule\'s', () => {
    test('the bend is nothing at the first fork and under it, all of it at the top, and never goes back down', () => {
        expect(WV.bendAt(0, 0.4, Y.curve)).toBe(0);
        expect(WV.bendAt(0.39, 0.4, Y.curve)).toBe(0);
        expect(WV.bendAt(0.4, 0.4, Y.curve)).toBe(0);
        expect(WV.bendAt(1, 0.4, Y.curve)).toBe(1);
        // (A limb's end a hair over the tree's height is still all of it.)
        expect(WV.bendAt(1.02, 0.4, Y.curve)).toBe(1);
        let last = 0;
        for (let y = 0; y <= 1.0001; y += 0.01) {
            const bend = WV.bendAt(y, 0.4, Y.curve);
            expect(bend).toBeGreaterThanOrEqual(last);
            last = bend;
        }
        // A tree that is all trunk has nothing to bend.
        expect(WV.bendAt(0.9, 1, Y.curve)).toBe(0);
        expect(WV.bendAt(0.9, 1.2, Y.curve)).toBe(0);
    });

    test('the heavy limbs by the fork are stiffer than the twigs: half way up is well under half the bend', () => {
        expect(Y.curve).toBeGreaterThan(1);
        expect(WV.bendAt(0.7, 0.4, Y.curve)).toBeLessThan(0.4);
        expect(WV.bendAt(0.7, 0.4, Y.curve)).toBeGreaterThan(0.2);
        expect(WV.bendAt(0.7, 0.4, 1)).toBeCloseTo(0.5, 12);
    });

    test('IN EVERY TREE THERE IS, near and far: no corner at or under the fork takes any wind, and the tops take all of it', () => {
        const H = C.woods.tree.reference.height;
        for (let variant = 0; variant < C.woods.variants; variant++) {
            const tree = treeNo(variant);
            expect(tree.fork).toBeGreaterThan(0.2);
            expect(tree.fork).toBeLessThan(0.8);
            for (const limbs of [Infinity, 1]) {
                const arrays = WV.treeArrays(tree, C.woods.tree, C.woods.sides, limbs, Y.curve);
                expect(arrays.bend).toHaveLength(arrays.position.length / 3);
                let most = 0;
                let moving = 0;
                for (let v = 0; v < arrays.bend.length; v++) {
                    const bend = arrays.bend[v];
                    expect(bend).toBeGreaterThanOrEqual(0);
                    expect(bend).toBeLessThanOrEqual(1);
                    // Under the fork, less the trunk's own thickness: still.
                    if (arrays.position[v * 3 + 1] <= (tree.fork - 0.03) * H) expect(bend).toBe(0);
                    if (bend > 0) moving += 1;
                    most = Math.max(most, bend);
                }
                // The whole tree's top takes all of it. A far tree stops
                // at its first limbs, which swing by what they reach.
                if (limbs === Infinity) expect(most).toBeGreaterThan(0.97);
                expect(most).toBeGreaterThan(0.05);
                expect(moving).toBeGreaterThan(0);
            }
        }
    });

    test('A RING MOVES AS ONE, AND NO JOINT OPENS: each end of a limb has one bend, its own height\'s, so a limb begins where its parent ends', () => {
        const tree = treeNo(0);
        const arrays = WV.treeArrays(tree, C.woods.tree, C.woods.sides, Infinity, Y.curve);
        let v = 0;
        const ends = [];
        for (const limb of tree.segments) {
            // (A trunk's ring and a first limb's have a corner more, where
            // the bark's picture meets itself.)
            const sides = limb.stub ? 3 : C.woods.sides[Math.min(C.woods.sides.length - 1, limb.depth)] + (limb.depth < 2 ? 1 : 0);
            const from = arrays.bend[v];
            const to = arrays.bend[v + 1];
            for (let j = 0; j < sides; j++) {
                expect(arrays.bend[v + j * 2]).toBe(from);
                expect(arrays.bend[v + j * 2 + 1]).toBe(to);
            }
            ends.push({ limb, from, to });
            v += sides * 2;
        }
        expect(v).toBe(arrays.bend.length);
        // Wherever one limb begins at another's end, the two agree.
        const same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-9;
        let joints = 0;
        for (const child of ends) {
            for (const parent of ends) {
                if (parent === child || !same(parent.limb.to, child.limb.from)) continue;
                expect(child.from).toBe(parent.to);
                joints += 1;
            }
        }
        expect(joints).toBeGreaterThan(20);
    });

    test('the trees in the scene carry it: one number a corner, on every one of them', () => {
        expect(view.trees.length).toBe(C.woods.variants * 2);
        for (const mesh of view.trees) {
            const bend = mesh.geometry.getAttribute('nmBend');
            expect(bend.itemSize).toBe(1);
            expect(bend.count).toBe(mesh.geometry.getAttribute('position').count);
        }
    });

    test('and it costs no triangle: a phone is at its budget', () => {
        const tree = treeNo(1);
        const before = WV.treeArrays(tree, C.woods.tree, C.woods.sides);
        const after = WV.treeArrays(tree, C.woods.tree, C.woods.sides, Infinity, Y.curve);
        expect(after.triangles).toBe(before.triangles);
        expect(Array.from(after.position)).toEqual(Array.from(before.position));
        expect(Array.from(after.index)).toEqual(Array.from(before.index));
    });
});

describe('IT IS THE NIGHT\'S OWN WIND', () => {
    const run = (air, seconds, { still = false, dt = 1 / 60, sway = WV.createSway() } = {}) => {
        for (let i = 0; i < Math.round(seconds / dt); i++) WV.stepSway(sway, air, dt, Y, still);
        return sway;
    };

    test('the numbers: a little in still air and a good deal in the hardest, slow, and never a whole meter of swing', () => {
        expect(Y.swing[0]).toBeGreaterThan(0.02);
        expect(Y.swing[0]).toBeLessThan(0.1);
        expect(Y.swing[1]).toBeGreaterThan(Y.swing[0] * 4);
        expect(Y.swing[1]).toBeLessThan(0.6);
        expect(Y.lean).toBeLessThan(0.8);
        // The most a treetop is ever from where it stands: the lean, the
        // swing, the swing across and the twigs' own, all at once.
        const most = Y.lean + Y.swing[1] * (1 + 0.45 + 0.16 * Math.SQRT2);
        expect(most).toBeLessThan(1.3);
        // A swing takes between three seconds and eight.
        expect(1 / Y.rate[1]).toBeGreaterThan(3);
        expect(1 / Y.rate[0]).toBeLessThan(8);
        // The second turn is not a whole multiple of the first.
        expect(Math.abs(Y.second - Math.round(Y.second))).toBeGreaterThan(0.2);
    });

    test('about to blow, nothing is moving', () => {
        expect(WV.createSway()).toEqual({ a: 0, b: 0, swing: 0, lean: 0 });
    });

    test('in still air a treetop swings a little and leans not at all, and in the hardest wind it does both', () => {
        const calm = run({ wind: 0, gust: 0 }, 1);
        expect(calm.swing).toBe(Y.swing[0]);
        expect(calm.lean).toBe(0);
        const hard = run({ wind: 1, gust: 0 }, 1);
        expect(hard.swing).toBeCloseTo(Y.swing[1], 12);
        expect(hard.lean).toBeCloseTo(Y.lean, 12);
        // Harder than the hardest is the hardest.
        expect(run({ wind: 1, gust: 1 }, 1).swing).toBeCloseTo(Y.swing[1], 12);
        // And weather that says nothing is still air.
        expect(run({}, 1).swing).toBe(Y.swing[0]);
    });

    test('A GUST IS IN THE BRANCHES TOO, by its share on top of the wind', () => {
        const light = C.weather.wind.act[0];
        const lull = run({ wind: light, gust: 0 }, 1);
        const gust = run({ wind: light, gust: 1 }, 1);
        const blow = light + Y.gust;
        expect(blow).toBeLessThan(1);
        expect(gust.swing).toBeCloseTo(Y.swing[0] + (Y.swing[1] - Y.swing[0]) * blow, 12);
        expect(gust.swing).toBeGreaterThan(lull.swing * 1.8);
        expect(gust.lean).toBeCloseTo(Y.lean * blow * blow, 12);
        // The lean is next to nothing in light air.
        expect(lull.lean).toBeLessThan(Y.lean * 0.12);
    });

    test('every wind of the night\'s is one the trees answer, more for more of it', () => {
        const winds = [C.weather.wind.calm, C.weather.wind.dawn, ...C.weather.wind.act, C.weather.wind.storm].sort((a, b) => a - b);
        let last = -1;
        for (const wind of winds) {
            const swing = run({ wind, gust: 0 }, 1).swing;
            if (wind > winds[0]) expect(swing).toBeGreaterThanOrEqual(last);
            last = swing;
        }
        expect(run({ wind: winds[winds.length - 1], gust: 0 }, 1).swing).toBeGreaterThan(run({ wind: winds[0], gust: 0 }, 1).swing * 2);
    });

    test('THE TURNS ARE ADDED UP: they stay inside one whole turn, go faster in more wind, and are the same for long frames as for short ones', () => {
        const slow = run({ wind: 0, gust: 0 }, 2);
        expect(slow.a).toBeCloseTo(2 * Y.rate[0] * TURN, 9);
        expect(slow.b).toBeCloseTo((2 * Y.rate[0] * Y.second * TURN) % TURN, 9);
        const fast = run({ wind: 1, gust: 0 }, 2);
        expect(fast.a).toBeCloseTo((2 * Y.rate[1] * TURN) % TURN, 9);
        expect(fast.a).toBeGreaterThan(slow.a);
        // The same two seconds in four frames.
        expect(run({ wind: 0, gust: 0 }, 2, { dt: 0.5 }).a).toBeCloseTo(slow.a, 9);
        // Over a long night, never outside the turn.
        const sway = WV.createSway();
        for (let i = 0; i < 60 * 120; i++) {
            WV.stepSway(sway, { wind: 0.7, gust: (i % 400) / 400 }, 1 / 60, Y);
            expect(sway.a).toBeGreaterThanOrEqual(0);
            expect(sway.a).toBeLessThan(TURN);
            expect(sway.b).toBeGreaterThanOrEqual(0);
            expect(sway.b).toBeLessThan(TURN);
        }
    });

    test('A CHANGE OF WIND CHANGES HOW FAST THE TREES GO, NEVER WHERE THEY ARE: no turn jumps when the wind does', () => {
        const sway = run({ wind: 0.2, gust: 0 }, 5);
        const before = { a: sway.a, b: sway.b };
        WV.stepSway(sway, { wind: 1, gust: 1 }, 1 / 60, Y);
        const step = (to, from) => ((to - from) % TURN + TURN) % TURN;
        expect(step(sway.a, before.a)).toBeCloseTo(Y.rate[1] * TURN / 60, 9);
        expect(step(sway.a, before.a)).toBeLessThan(0.05);
        expect(step(sway.b, before.b)).toBeLessThan(0.05);
    });

    test('time does not run backward, and a frame that took no time moves nothing', () => {
        const sway = run({ wind: 0.5, gust: 0 }, 1);
        const at = { a: sway.a, b: sway.b };
        WV.stepSway(sway, { wind: 0.5, gust: 0 }, 0, Y);
        WV.stepSway(sway, { wind: 0.5, gust: 0 }, -3, Y);
        expect({ a: sway.a, b: sway.b }).toEqual(at);
    });

    test('A VISITOR WHO ASKS FOR LESS MOTION HAS STILL WOODS: nothing swings, nothing leans, and nothing turns', () => {
        const sway = run({ wind: 1, gust: 1 }, 3, { still: true });
        expect(sway).toEqual({ a: 0, b: 0, swing: 0, lean: 0 });
        // Asked for part way through a night, it stops where it is, upright.
        const moving = run({ wind: 1, gust: 1 }, 3);
        const at = { a: moving.a, b: moving.b };
        WV.stepSway(moving, { wind: 1, gust: 1 }, 1 / 60, Y, true);
        expect(moving).toEqual({ ...at, swing: 0, lean: 0 });
    });

    test('IN THE SCENE: a frame\'s wind is what every tree\'s shader, the shadow pass and the deep woods are told', () => {
        view.blow(0.5, { wind: 0.7, gust: 0.5 });
        expect(view.sway.swing).toBeGreaterThan(Y.swing[0]);
        expect(view.wind.turn.value).toEqual([view.sway.a, view.sway.b]);
        expect(view.wind.swing.value).toBe(view.sway.swing);
        expect(view.wind.lean.value).toBe(view.sway.lean);
        // The deep woods' are shares of their picture's width, and more.
        const round = TURN * C.woods.deep.radius / C.woods.deep.repeat;
        expect(view.wind.deepPush.value[0]).toBeCloseTo(view.sway.swing * Y.deep.gain / round, 12);
        expect(view.wind.deepPush.value[1]).toBeCloseTo(view.sway.lean * Y.deep.gain / round, 12);
        expect(Y.deep.gain).toBeGreaterThanOrEqual(1);
        // Never more than a few texels of the picture: it sways, it does
        // not slide.
        expect(view.wind.deepPush.value[0] * C.woods.deep.texels[0]).toBeLessThan(8);
        // Still, it is all nothing, and no weather at all is no error.
        view.blow(0.5, { wind: 0.7, gust: 0.5 }, { still: true });
        expect(view.wind.swing.value).toBe(0);
        expect(view.wind.lean.value).toBe(0);
        expect(view.wind.deepPush.value).toEqual([0, 0]);
        expect(() => view.blow(0.016, undefined)).not.toThrow();
        expect(view.wind.swing.value).toBe(Y.swing[0]);
    });

    test('it blows the way the flames lean and the rain slants: toward the config\'s one bearing', () => {
        const toward = C.weather.wind.toward;
        expect(view.wind.toward.value[0]).toBeCloseTo(Math.sin(toward), 12);
        expect(view.wind.toward.value[1]).toBeCloseTo(-Math.cos(toward), 12);
        expect(Math.hypot(...view.wind.toward.value)).toBeCloseTo(1, 12);
        // And the deep woods are told the same bearing, and how a place on
        // their picture is one.
        expect(view.wind.deep.value[0]).toBe(Y.deep.from);
        expect(view.wind.deep.value[1]).toBeCloseTo(TURN / C.woods.deep.repeat, 12);
        expect(view.wind.deep.value[2]).toBe(toward);
        expect(Y.deep.from).toBeGreaterThan(0.1);
        expect(Y.deep.from).toBeLessThan(0.6);
    });
});

describe('THE SHADER, as text: nothing here can compile it', () => {
    // GLSL ES 3.00's reserved words (tests/garden-shaders has why), and the
    // words these few lines may use.
    const RESERVED = new Set(`
common partition active asm class union enum typedef template this packed goto
inline noinline volatile public static extern external interface long short
half fixed unsigned superp input output hvec2 hvec3 hvec4 fvec2 fvec3 fvec4
filter sizeof cast namespace using sampler3DRect subroutine patch sample
resource precise coherent restrict readonly writeonly buffer shared layout
atomic_uint centroid invariant smooth flat noperspective
`.trim().split(/\s+/));
    const KNOWN = new Set([
        'attribute', 'uniform', 'float', 'vec2', 'vec3', 'vec4', 'sin', 'cos', 'dot', 'smoothstep', 'texture2D',
        'ifdef', 'endif', 'x', 'y', 'z', 'xz', 'xyz',
        // three.js's own, that these lines read or write.
        'USE_INSTANCING', 'USE_MAP', 'instanceMatrix', 'transformed', 'map', 'vMapUv', 'diffuseColor', 'sampledDiffuseColor'
    ]);
    const TEXTS = () => ({
        'tree pars': WV.TREE_SWAY_PARS, 'tree sway': WV.TREE_SWAY, 'deep pars': WV.DEEP_SWAY_PARS, 'deep sway': WV.DEEP_SWAY,
        // The bushes, and the leaves that have not come down (2026-12-22).
        'shrub pars': WV.SHRUB_SWAY_PARS, 'shrub sway': WV.SHRUB_SWAY, 'leaf pars': WV.LEAF_SWAY_PARS, 'leaf sway': WV.LEAF_SWAY
    });
    /** What each declares, with what uses it. */
    const PAIRS = () => [
        [WV.TREE_SWAY_PARS, WV.TREE_SWAY], [WV.DEEP_SWAY_PARS, WV.DEEP_SWAY],
        [WV.SHRUB_SWAY_PARS, WV.SHRUB_SWAY], [WV.LEAF_SWAY_PARS, WV.LEAF_SWAY]
    ];
    const wordsOf = (text) => text.match(/[A-Za-z_][A-Za-z0-9_]*/g) || [];
    /** The names a text declares, and what each is declared as. */
    const declared = (text) => {
        const out = new Map();
        const re = /(?:^|\n)\s*(?:attribute\s+|uniform\s+)?(float|vec2|vec3|vec4)\s+(nm[A-Za-z0-9_]*)\b/g;
        let m;
        while ((m = re.exec(text)) !== null) out.set(m[2], m[1]);
        return out;
    };

    test('there is something to check', () => {
        for (const text of Object.values(TEXTS())) {
            expect(typeof text).toBe('string');
            expect(text.split('\n').length).toBeGreaterThan(2);
        }
        expect(WV.TREE_SWAY).toContain('transformed.x +=');
        expect(WV.DEEP_SWAY).toContain('texture2D( map,');
    });

    test('no reserved word, no backtick, and every name is this scene\'s own or one it is known to borrow', () => {
        for (const [name, text] of Object.entries(TEXTS())) {
            expect(`${name}: ${text.includes('`')}`).toBe(`${name}: false`);
            for (const word of wordsOf(text)) {
                expect(`${name}: ${word} ${RESERVED.has(word)}`).toBe(`${name}: ${word} false`);
                if (!word.startsWith('nm')) expect(`${name}: ${KNOWN.has(word) ? 'known' : word}`).toBe(`${name}: known`);
            }
        }
    });

    test('EVERY NAME USED IS DECLARED, once, and before it is used', () => {
        for (const [pars, body] of PAIRS()) {
            const outer = declared(pars);
            const inner = declared(body);
            expect(outer.size).toBeGreaterThan(2);
            for (const name of inner.keys()) expect(outer.has(name)).toBe(false);
            const seen = new Set(outer.keys());
            for (const line of body.split('\n')) {
                const own = declared(line);
                const used = wordsOf(line).filter((word) => word.startsWith('nm'));
                for (const name of used) {
                    if (own.has(name)) {
                        // Declared here, and not a second time.
                        expect(`${name} declared twice: ${seen.has(name)}`).toBe(`${name} declared twice: false`);
                        seen.add(name);
                    }
                    expect(`${name} declared: ${seen.has(name)}`).toBe(`${name} declared: true`);
                }
            }
            // And nothing is declared for nothing.
            for (const name of outer.keys()) expect(`${name} used: ${body.includes(name)}`).toBe(`${name} used: true`);
        }
    });

    test('NO WHOLE NUMBER WHERE A FLOAT IS WANTED: outside an index, every number has its point', () => {
        for (const [name, text] of Object.entries(TEXTS())) {
            // Take out the indices, and the digits that are part of a name.
            const bare = text.replace(/\[\s*\d+\s*\]/g, '').replace(/[A-Za-z_][A-Za-z0-9_]*/g, ' ');
            const numbers = bare.match(/\d+\.?\d*/g) || [];
            for (const number of numbers) expect(`${name}: ${number} ${number.includes('.')}`).toBe(`${name}: ${number} true`);
        }
        // (The check can fail: a bare 3 is caught.)
        const planted = 'float nmA = 3 * nmB;'.replace(/[A-Za-z_][A-Za-z0-9_]*/g, ' ').match(/\d+\.?\d*/g);
        expect(planted).toEqual(['3']);
    });

    test('every statement ends, and every bracket closes on its own line', () => {
        for (const [name, text] of Object.entries(TEXTS())) {
            for (const line of text.split('\n')) {
                const trimmed = line.trim();
                if (trimmed.startsWith('#')) continue;
                expect(`${name}: ${trimmed.endsWith(';') ? 'ends' : trimmed}`).toBe(`${name}: ends`);
                expect(`${name}: ${trimmed.split('(').length - trimmed.split(')').length}`).toBe(`${name}: 0`);
                expect(`${name}: ${trimmed.split('[').length - trimmed.split(']').length}`).toBe(`${name}: 0`);
            }
            // Every #ifdef has its #endif.
            expect((text.match(/#ifdef/g) || []).length).toBe((text.match(/#endif/g) || []).length);
        }
    });

    test('EACH UNIFORM IS HANDED AS MANY NUMBERS AS IT IS DECLARED WITH, and reads no part it does not have', () => {
        const WIDTH = { float: 1, vec2: 2, vec3: 3, vec4: 4 };
        const handed = {
            nmSwayTurn: view.wind.turn, nmSwayWind: view.wind.toward, nmSwaySwing: view.wind.swing, nmSwayLean: view.wind.lean,
            nmDeep: view.wind.deep, nmDeepPush: view.wind.deepPush, nmFlutter: view.wind.flutter
        };
        // (A corner's own numbers are held to the mesh, below.)
        const corners = new Set(['nmBend', 'nmRoot', 'nmFlap', 'nmPhase']);
        for (const [pars, body] of PAIRS()) {
            for (const [name, type] of declared(pars)) {
                expect(pars.includes(`attribute ${type} ${name};`)).toBe(corners.has(name));
                if (corners.has(name)) continue;
                const value = handed[name].value;
                expect(`${name}: ${Array.isArray(value) ? value.length : 1}`).toBe(`${name}: ${WIDTH[type]}`);
                if (Array.isArray(value)) for (const part of value) expect(Number.isFinite(part)).toBe(true);
                // No swizzle past its width.
                const parts = body.match(new RegExp(`${name}\\.([xyzw]+)`, 'g')) || [];
                for (const part of parts) {
                    for (const letter of part.split('.')[1]) expect('xyzw'.indexOf(letter)).toBeLessThan(WIDTH[type]);
                }
                // And a float is never asked for a part.
                if (type === 'float') expect(parts).toEqual([]);
            }
        }
    });

    test('THE TRUNK, IN THE SHADER: the whole push is times the bend, after everything is added to it and before a corner is moved', () => {
        const lines = WV.TREE_SWAY.split('\n').map((line) => line.trim());
        const times = lines.indexOf('nmPush *= nmBend;');
        expect(times).toBeGreaterThan(0);
        const added = lines.map((line, i) => (/^(vec2 nmPush =|nmPush \+=)/.test(line) ? i : -1)).filter((i) => i >= 0);
        expect(added.length).toBe(2);
        for (const i of added) expect(i).toBeLessThan(times);
        const moved = lines.map((line, i) => (line.startsWith('transformed.') ? i : -1)).filter((i) => i >= 0);
        expect(moved.length).toBe(2);
        for (const i of moved) expect(i).toBeGreaterThan(times);
        // Sideways only: a corner is never lifted or sunk.
        expect(WV.TREE_SWAY).not.toContain('transformed.y');
        // And only a tree: all of it is inside the instancing guard.
        expect(lines[0]).toBe('#ifdef USE_INSTANCING');
        expect(lines[lines.length - 1]).toBe('#endif');
    });

    test('A TURN COMES ROUND WITHOUT A JUMP: each is only ever used whole, or a whole number of times', () => {
        // The turns are kept under one whole turn (`stepSway`), so three
        // and a half times one would jump as it came round.
        for (const text of [WV.TREE_SWAY, WV.DEEP_SWAY, WV.SHRUB_SWAY, WV.LEAF_SWAY]) {
            const scaled = text.match(/(\d+\.?\d*)\s*\*\s*(nm[AB]|nmFlutter\.x)\b/g) || [];
            for (const use of scaled) expect(Number.isInteger(Number(use.split('*')[0]))).toBe(true);
            // Nothing multiplies the uniform itself.
            expect(/\*\s*nmSwayTurn/.test(text)).toBe(false);
            expect(/nmSwayTurn\.[xy]\s*\*/.test(text)).toBe(false);
        }
        // The deep woods' waves go round their picture a whole number of
        // times, so the wall has no seam where the picture meets itself.
        const waves = (WV.DEEP_SWAY.match(/vMapUv\.x \* (\d+\.\d+)/g) || []).map((use) => Number(use.split('* ')[1]));
        expect(waves).toHaveLength(2);
        for (const wave of waves) {
            const times = wave / TURN;
            expect(Math.abs(times - Math.round(times))).toBeLessThan(1e-6);
            expect(Math.round(times)).toBeGreaterThan(3);
        }
        // And the lean goes round the wall once: a bearing.
        expect(WV.DEEP_SWAY).toContain('sin( nmDeep.z - vMapUv.x * nmDeep.y )');
        expect(Number.isInteger(C.woods.deep.repeat)).toBe(true);
    });

    test('THE PUSH IS IN THE WORLD AND THE CORNER IS IN THE TREE: turned back through each tree\'s own turn and size, it is the same push', () => {
        // The two lines that turn it back, as written.
        expect(WV.TREE_SWAY).toContain('transformed.x += ( nmPush.x * nmAxisX.x + nmPush.y * nmAxisX.z ) / dot( nmAxisX, nmAxisX );');
        expect(WV.TREE_SWAY).toContain('transformed.z += ( nmPush.x * nmAxisZ.x + nmPush.y * nmAxisZ.z ) / dot( nmAxisZ, nmAxisZ );');
        expect(WV.TREE_SWAY).toContain('vec3 nmAxisX = instanceMatrix[ 0 ].xyz;');
        expect(WV.TREE_SWAY).toContain('vec3 nmAxisZ = instanceMatrix[ 2 ].xyz;');
        // And that arithmetic, worked on the matrices the scene draws its
        // trees with: a push of so many meters east and south in the world
        // moves the corner exactly that, whichever way the tree is turned
        // and however tall and thick it is.
        const matrix = new THREE.Matrix4();
        let tried = 0;
        for (const mesh of view.trees) {
            for (let i = 0; i < mesh.count; i += 7) {
                mesh.getMatrixAt(i, matrix);
                const e = matrix.elements;
                const axisX = [e[0], e[1], e[2]];
                const axisZ = [e[8], e[9], e[10]];
                // Upright, and square: or the two lines above are wrong.
                expect(Math.abs(e[1])).toBeLessThan(1e-9);
                expect(Math.abs(e[9])).toBeLessThan(1e-9);
                expect(Math.abs(axisX[0] * axisZ[0] + axisX[2] * axisZ[2])).toBeLessThan(1e-6);
                for (const push of [[0.3, 0], [0, -0.2], [0.25, 0.4]]) {
                    const lx = (push[0] * axisX[0] + push[1] * axisX[2]) / (axisX[0] ** 2 + axisX[1] ** 2 + axisX[2] ** 2);
                    const lz = (push[0] * axisZ[0] + push[1] * axisZ[2]) / (axisZ[0] ** 2 + axisZ[1] ** 2 + axisZ[2] ** 2);
                    // As three moves a corner: the matrix's turn and size,
                    // without where the tree stands.
                    const world = [e[0] * lx + e[8] * lz, e[1] * lx + e[9] * lz, e[2] * lx + e[10] * lz];
                    expect(world[0]).toBeCloseTo(push[0], 6);
                    expect(world[1]).toBeCloseTo(0, 9);
                    expect(world[2]).toBeCloseTo(push[1], 6);
                }
                tried += 1;
            }
        }
        expect(tried).toBeGreaterThan(20);
    });
});

describe('WHAT IS NOT A TREE GOES WITH THE TREES (2026-12-22): the bushes, and the leaves that have not come down', () => {
    const F = C.woods.foliage;

    test('ONE PUSH FOR ALL THREE, the same lines: a leaf could not be parted from its twig without this failing', () => {
        for (const sway of [WV.TREE_SWAY, WV.SHRUB_SWAY, WV.LEAF_SWAY]) expect(sway.split(WV.SWAY_PUSH)).toHaveLength(2);
        // Out of step by where the tree stands, reckoned the same way
        // whether it is a tree's own matrix that says so or a corner.
        const placed = (sway) => sway.match(/float nmPlace = dot\( ([^,]+), (vec2\( [\d.]+, [\d.]+ \)) \);/);
        expect(placed(WV.TREE_SWAY)[1]).toBe('instanceMatrix[ 3 ].xz');
        expect(placed(WV.LEAF_SWAY)[1]).toBe('nmRoot');
        expect(placed(WV.LEAF_SWAY)[2]).toBe(placed(WV.TREE_SWAY)[2]);
        // The leaf moves with its limb, and then of itself.
        expect(WV.LEAF_SWAY.indexOf('transformed.xz += nmPush;')).toBeGreaterThan(0);
        expect(WV.LEAF_SWAY.indexOf('transformed += nmFlap')).toBeGreaterThan(WV.LEAF_SWAY.indexOf('transformed.xz += nmPush;'));
        // Neither is a tree's instance, so neither asks for one.
        expect(WV.LEAF_SWAY_PARS + WV.LEAF_SWAY).not.toContain('instanceMatrix');
    });

    test('every corner has as many numbers as its shader reads, and the shader is given them once', () => {
        const WIDTH = { float: 1, vec2: 2, vec3: 3 };
        for (const [mesh, pars, sway] of [[view.shrubs, WV.SHRUB_SWAY_PARS, WV.SHRUB_SWAY], [view.foliage, WV.LEAF_SWAY_PARS, WV.LEAF_SWAY]]) {
            const asked = [...pars.matchAll(/attribute (\w+) (nm\w+);/g)];
            expect(asked.length).toBeGreaterThan(1);
            const { attributes } = mesh.geometry;
            for (const [, type, name] of asked) {
                expect(`${name}: ${attributes[name] && attributes[name].itemSize}`).toBe(`${name}: ${WIDTH[type]}`);
                expect(attributes[name].count).toBe(attributes.position.count);
            }
            const shader = { vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: 'as it was', uniforms: {} };
            mesh.material.onBeforeCompile(shader);
            expect(shader.vertexShader.split(pars)).toHaveLength(2);
            expect(shader.vertexShader.split(sway)).toHaveLength(2);
            expect(shader.fragmentShader).toBe('as it was');
            // Every uniform it declares is there, and is the woods' one wind.
            for (const [, , name] of pars.matchAll(/uniform (\w+) (nm\w+);/g)) expect(shader.uniforms[name]).toBeDefined();
            expect(shader.uniforms.nmSwayTurn).toBe(view.wind.turn);
        }
        const names = [view.trees[0].material, view.deep.material, view.shrubs.material, view.foliage.material].map((material) => material.customProgramCacheKey());
        expect(new Set(names).size).toBe(4);
        // Left alone by a three.js that has reworded the lines.
        const other = { vertexShader: 'void main() {}', fragmentShader: '', uniforms: {} };
        expect(WV.swayLeaves(other, view.wind)).toBe(false);
        expect(WV.swayShrubs(other, view.wind)).toBe(false);
        expect(other.uniforms).toEqual({});
    });

    test('A DEAD LEAF TURNS FASTER AND FARTHER IN MORE WIND, never quite still in none, and still for a visitor who asks for less motion', () => {
        const after = (air, seconds, dt, still = false) => {
            const flutter = WV.createFlutter();
            for (let i = 0; i < Math.round(seconds / dt); i++) WV.stepFlutter(flutter, air, dt, F, Y.gust, still);
            return flutter;
        };
        expect(after({ wind: 0, gust: 0 }, 0.2, 0.05).most).toBeCloseTo(F.flutter[0], 9);
        expect(after({ wind: 1, gust: 1 }, 0.2, 0.05).most).toBeCloseTo(F.flutter[1], 9);
        expect(after({ wind: 0, gust: 0 }, 0.2, 0.05).turn).toBeCloseTo(F.rate[0] * 0.2 * TURN, 9);
        // By how long it has been and not by how many frames.
        expect(after({ wind: 0.4, gust: 0 }, 0.3, 0.1).turn).toBeCloseTo(after({ wind: 0.4, gust: 0 }, 0.3, 0.01).turn, 9);
        // Kept under one whole turn, however long the night.
        const long = after({ wind: 1, gust: 0 }, 60, 0.05);
        expect(long.turn).toBeGreaterThanOrEqual(0);
        expect(long.turn).toBeLessThan(TURN);
        expect(after({ wind: 1, gust: 1 }, 2, 0.05, true)).toEqual({ turn: 0, most: 0 });
        // And the scene's own, by the scene's own wind.
        view.blow(0.05, { wind: 1, gust: 1 });
        expect(view.wind.flutter.value[1]).toBeCloseTo(F.flutter[1], 9);
        view.blow(0.05, { wind: 1, gust: 1 }, { still: true });
        expect(view.wind.flutter.value[1]).toBe(0);
    });
});

describe('THREE.JS STILL HAS THE LINES THESE ARE WRITTEN AFTER (r186)', () => {
    const shaderOf = (name) => ({
        vertexShader: THREE.ShaderLib[name].vertexShader, fragmentShader: THREE.ShaderLib[name].fragmentShader, uniforms: {}
    });
    const count = (text, part) => text.split(part).length - 1;

    test('a tree is drawn with the Lambert shader, and its shadow with the depth shader: both take the swing, once', () => {
        for (const name of ['lambert', 'depth']) {
            const shader = shaderOf(name);
            const before = shader.vertexShader;
            expect(count(before, WV.SWAY_AFTER.pars)).toBe(1);
            expect(count(before, WV.SWAY_AFTER.corners)).toBe(1);
            expect(WV.swayTrees(shader, view.wind)).toBe(true);
            const after = shader.vertexShader;
            expect(count(after, WV.TREE_SWAY_PARS)).toBe(1);
            expect(count(after, WV.TREE_SWAY)).toBe(1);
            // Declared before `main`, and moved inside it, after three has
            // made `transformed` and before it turns the corner into the
            // world.
            expect(after.indexOf(WV.TREE_SWAY_PARS)).toBeLessThan(after.indexOf('void main()'));
            expect(after.indexOf(WV.TREE_SWAY)).toBeGreaterThan(after.indexOf(WV.SWAY_AFTER.corners));
            expect(after.indexOf(WV.TREE_SWAY)).toBeLessThan(after.indexOf('#include <project_vertex>'));
            // Nothing of three's is lost: take the new lines out and it is
            // what it was.
            expect(after.replace(`\n${WV.TREE_SWAY_PARS}`, '').replace(`\n${WV.TREE_SWAY}`, '')).toBe(before);
            expect(shader.fragmentShader).toBe(THREE.ShaderLib[name].fragmentShader);
            // And it is handed the scene's own wind: the same records, so
            // one frame's wind is one wind.
            expect(shader.uniforms.nmSwayTurn).toBe(view.wind.turn);
            expect(shader.uniforms.nmSwayWind).toBe(view.wind.toward);
            expect(shader.uniforms.nmSwaySwing).toBe(view.wind.swing);
            expect(shader.uniforms.nmSwayLean).toBe(view.wind.lean);
        }
    });

    test('three makes `transformed` where the swing expects it, turns it by `instanceMatrix` afterward, and declares that for a tree', () => {
        expect(THREE.ShaderChunk.begin_vertex).toContain('vec3 transformed = vec3( position );');
        expect(THREE.ShaderChunk.project_vertex).toContain('instanceMatrix * mvPosition');
        // The program's own preamble, which no shader chunk holds.
        expect(readFileSync(THREE_BUNDLE, 'utf8')).toContain('attribute mat4 instanceMatrix;');
    });

    test('the deep woods are drawn with the Lambert shader, and the lines that read their picture are the ones replaced', () => {
        const shader = shaderOf('lambert');
        const before = shader.fragmentShader;
        expect(count(before, WV.SWAY_AFTER.pars)).toBe(1);
        expect(count(before, WV.DEEP_MAP)).toBe(1);
        expect(WV.swayDeep(shader, view.wind)).toBe(true);
        const after = shader.fragmentShader;
        expect(count(after, WV.DEEP_MAP)).toBe(0);
        expect(count(after, WV.DEEP_SWAY)).toBe(1);
        expect(count(after, WV.DEEP_SWAY_PARS)).toBe(1);
        expect(after.replace(`\n${WV.DEEP_SWAY_PARS}`, '').replace(WV.DEEP_SWAY, WV.DEEP_MAP)).toBe(before);
        expect(shader.vertexShader).toBe(THREE.ShaderLib.lambert.vertexShader);
        expect(shader.uniforms.nmSwayTurn).toBe(view.wind.turn);
        expect(shader.uniforms.nmDeep).toBe(view.wind.deep);
        expect(shader.uniforms.nmDeepPush).toBe(view.wind.deepPush);
        // It is still read before the cutout is taken, so the lace at the
        // top sways and is not a still hole with a moving picture in it.
        expect(after.indexOf(WV.DEEP_SWAY)).toBeLessThan(after.indexOf('#include <alphatest_fragment>'));
    });

    test('WHAT THREE DID THERE IS WHAT IS DONE THERE NOW, but for where the picture is read', () => {
        // three's own lines, whole. If a release changes them, this fails,
        // and the lines in woodsview.js are to be read against the new ones.
        const lines = THREE.ShaderChunk.map_fragment.split('\n').map((line) => line.trim()).filter(Boolean);
        expect(lines).toEqual([
            '#ifdef USE_MAP',
            WV.DEEP_READS,
            '#ifdef DECODE_VIDEO_TEXTURE',
            'sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );',
            '#endif',
            'diffuseColor *= sampledDiffuseColor;',
            '#endif'
        ]);
        // (The picture is no video, so that middle part is not carried.)
        const mine = WV.DEEP_SWAY.split('\n').map((line) => line.trim());
        expect(mine[0]).toBe('#ifdef USE_MAP');
        expect(mine[mine.length - 2]).toBe('diffuseColor *= sampledDiffuseColor;');
        expect(mine[mine.length - 1]).toBe('#endif');
        expect(mine.filter((line) => line.startsWith('vec4 sampledDiffuseColor = texture2D( map, '))).toHaveLength(1);
        // And the names it reads are three's: the picture, and where on it.
        expect(THREE.ShaderChunk.map_pars_fragment).toContain('uniform sampler2D map;');
        expect(THREE.ShaderChunk.uv_pars_fragment).toContain('varying vec2 vMapUv;');
    });

    test('A SHADER WITHOUT THOSE LINES IS LEFT AS IT WAS, and says so: a still tree, not a broken one', () => {
        for (const text of ['void main() {}', `${WV.SWAY_AFTER.pars}\nvoid main() {}`, `void main() {\n${WV.SWAY_AFTER.corners}\n}`]) {
            const shader = { vertexShader: text, fragmentShader: text, uniforms: {} };
            expect(WV.swayTrees(shader, view.wind)).toBe(false);
            expect(WV.swayDeep(shader, view.wind)).toBe(false);
            expect(shader).toEqual({ vertexShader: text, fragmentShader: text, uniforms: {} });
        }
        expect(WV.swayTrees(null, view.wind)).toBe(false);
        expect(WV.swayDeep({}, view.wind)).toBe(false);
    });
});

describe('in the scene, as three will draw it', () => {
    test('every tree has the one bark and the one shadow material, each with its swing and its own name for the program', () => {
        const bark = view.trees[0].material;
        const shade = view.trees[0].customDepthMaterial;
        expect(bark.isMeshLambertMaterial).toBe(true);
        expect(shade.isMeshDepthMaterial).toBe(true);
        // As three's own shadow pass makes its material: no packing asked for.
        expect(shade.depthPacking).toBe(new THREE.MeshDepthMaterial().depthPacking);
        for (const mesh of view.trees) {
            expect(mesh.isInstancedMesh).toBe(true);
            expect(mesh.material).toBe(bark);
            expect(mesh.customDepthMaterial).toBe(shade);
            expect(mesh.castShadow).toBe(true);
        }
        for (const material of [bark, shade]) {
            const shader = { vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: '', uniforms: {} };
            material.onBeforeCompile(shader);
            expect(shader.vertexShader).toContain(WV.TREE_SWAY);
            expect(shader.uniforms.nmSwayTurn).toBe(view.wind.turn);
        }
        const wall = view.deep.material;
        const shader = { vertexShader: '', fragmentShader: THREE.ShaderLib.lambert.fragmentShader, uniforms: {} };
        wall.onBeforeCompile(shader);
        expect(shader.fragmentShader).toContain(WV.DEEP_SWAY);
        // THREE PROGRAMS, THREE NAMES, none of them the name three would
        // give a material nobody had touched.
        const names = [bark, shade, wall].map((material) => material.customProgramCacheKey());
        expect(new Set(names).size).toBe(3);
        for (const name of names) {
            expect(typeof name).toBe('string');
            expect(name).not.toBe(new THREE.MeshLambertMaterial().customProgramCacheKey());
        }
        // Nothing else in the place is given the swing: the tent, the pile
        // and the ground are drawn as they were.
        for (const still of [view.tent, view.woodpile, view.ground]) {
            expect(still.material).not.toBe(bark);
            expect(still.customDepthMaterial).toBeUndefined();
        }
    });

    test('the deep woods\' picture goes round its wall without a seam, so reading it a little to one side is safe', () => {
        expect(view.deep.material.map.wrapS).toBe(THREE.RepeatWrapping);
        expect(view.deep.material.map.magFilter).toBe(THREE.LinearFilter);
        expect(view.deep.material.alphaTest).toBe(C.woods.deep.cutout);
    });

    test('the wind is the one that lays the flames over: 115 degrees, and it is a bearing', () => {
        expect(C.weather.wind.toward).toBeCloseTo(115 * DEG, 12);
    });
});
