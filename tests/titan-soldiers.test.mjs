// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The soldiers of the line (www/titan/js/soldiers.js, and soldierview.js
 * which draws them through the shared crowd part).
 *
 * TWO CLAIMS MATTER. The first is that THEY DECIDE NOTHING: a soldier's shot
 * is a flash and no titan is hurt by it, which is held by what the file
 * imports (nothing) and by what imports it (no rule). The second is that
 * THEY NEVER COVER WHAT THE VISITOR IS SHOOTING AT. The seat only turns, it
 * does not move, so what a soldier hides is the same wherever the gun
 * points: every soldier, arms up and off the ground at the top of a cheer,
 * is laid against the knees of every titan standing at the line and against
 * every place a weapon's icon hangs, as angles from the eye.
 *
 * THE FIRST PLAN FAILED BOTH WAYS, and the preview and this suite are how
 * it was found. Posts out on the field were hidden by the berm's own lip,
 * which hides the ground out to 81 meters. Soldiers standing on the berm
 * came up in front of knees when they cheered. So they stand in a trench.
 */
import { readFile } from 'node:fs/promises';
import { loadRealThree } from './helpers/real-three.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const S = await import('../www/titan/js/soldiers.js');
const { isLand, ridgeParts } = await import('../www/titan/js/world.js');
const { createTitan, stepTitan, poseOf } = await import('../www/titan/js/titans.js');
const { framesOf } = await import('../www/titan/js/rig.js');
const { shapesOf, cornersOf } = await import('../www/titan/js/zones.js');
const { iconPoint } = await import('../www/titan/js/pickups.js');
const { sandbagSpots, gunPoint, gunTarget } = await import('../www/titan/js/ambient.js');

const SOLDIERS = CONFIG.world.soldiers;
const EYE = [0, CONFIG.seat.eyeHeight, 0];
const spots = S.soldierSpots(CONFIG);
const still = { time: 100, aiming: false, braceAt: -Infinity, cheerAt: -Infinity };

describe('they decide nothing', () => {
    test('soldiers.js imports nothing, and has no chance or clock of its own', async () => {
        const source = await readFile(new URL('../www/titan/js/soldiers.js', import.meta.url), 'utf8');
        expect(source).not.toMatch(/^\s*import\s/m);
        expect(source).not.toMatch(/\bTHREE\b\./);
        expect(source).not.toMatch(/Math\.random|Date\.now|performance\./);
    });

    test('the view imports no rule, so a soldier\'s shot can be nothing but a flash', async () => {
        const source = await readFile(new URL('../www/titan/js/soldierview.js', import.meta.url), 'utf8');
        const imports = [...source.matchAll(/from '([^']+)'/g)].map((match) => match[1]);
        // (cameo.js is the visitor's avatar's place and stance, TASKS T12:
        // as pure as soldiers.js, and no rule either.)
        expect(imports.sort()).toEqual(['../../shared/js/crowd-1.0.0.min.js', './cameo.min.js', './effects.min.js', './landmarkview.min.js', './soldiers.min.js']);
    });
});

describe('where they stand', () => {
    const T = SOLDIERS.trench;
    const ridge = CONFIG.world.ridge;

    test('the same people in the same places every time: the trench, and two beside each neighboring gun', () => {
        expect(S.soldierSpots(CONFIG)).toEqual(spots);
        const count = (group) => spots.filter((spot) => spot.group === group).length;
        expect(count('trench')).toBe(T.runs.reduce((n, run) => n + run[2], 0));
        expect(count('crew')).toBe(CONFIG.ambient.guns.spots.length * SOLDIERS.crew.length);
        expect(spots.length).toBe(count('trench') + count('crew'));
        expect(spots.length).toBeGreaterThan(30);
        // No two share a phase or a pace, so no two move or fire together.
        expect(new Set(spots.map((spot) => spot.phase)).size).toBe(spots.length);
        expect(new Set(spots.map((spot) => spot.pace)).size).toBe(spots.length);
        for (const spot of spots) {
            expect(spot.pace).toBeGreaterThanOrEqual(SOLDIERS.fire.every[0]);
            expect(spot.pace).toBeLessThanOrEqual(SOLDIERS.fire.every[1]);
            expect(SOLDIERS.look.skins).toContain(spot.skin);
        }
    });

    test('IN THE TRENCH THEY STAND CHEST DEEP, each inside a stretch of it, and the crews stand on the berm: all on the land, ahead of the seat, nobody inside anybody', () => {
        for (const spot of spots) {
            expect(isLand(spot.x, spot.z, CONFIG)).toBe(true);
            expect(spot.z).toBeLessThan(0);
            expect(spot.z).toBeGreaterThan(ridge.front);
            expect(Math.abs(spot.x)).toBeLessThan(ridge.width / 2);
            if (spot.group === 'trench') {
                expect(spot.y).toBe(ridge.top - T.depth);
                expect(T.runs.some(([from, to]) => spot.x > from && spot.x < to)).toBe(true);
                expect(Math.abs(spot.z - T.z)).toBeLessThan(T.width / 2);
            } else {
                expect(spot.y).toBe(ridge.top);
            }
        }
        for (let i = 0; i < spots.length; i++) {
            for (let j = i + 1; j < spots.length; j++) {
                expect(Math.hypot(spots[i].x - spots[j].x, spots[i].z - spots[j].z)).toBeGreaterThan(0.9);
            }
        }
        // Hip deep (Steve's QA, 2026-11-27): deep enough to stand in, and
        // shallow enough that an aimed rifle rests over the bags.
        expect(T.depth).toBeGreaterThan(0.6);
        expect(T.depth).toBeLessThan(0.8);
    });

    test('they face the field: every soldier looks away from the seat and toward the city', () => {
        for (const spot of spots) {
            // A figure faces +z until it is turned.
            const facing = [Math.sin(spot.ry), Math.cos(spot.ry)];
            expect(facing[1]).toBeLessThan(-0.85);
        }
    });

    test('THE TRENCH LEAVES ALONE WHAT IS ALREADY THERE: each neighboring gun inside its own sandbags', () => {
        const G = CONFIG.ambient.guns;
        for (const [from, to] of T.runs) {
            expect(to).toBeGreaterThan(from);
            for (const gun of G.spots) expect(gun.x < from - G.ring - 1 || gun.x > to + G.ring + 1).toBe(true);
            // And it is on the berm, behind its lip.
            expect(Math.max(Math.abs(from), Math.abs(to))).toBeLessThan(ridge.width / 2 - 5);
        }
        // The trench and the bags beyond it are inside the berm, behind its lip.
        expect(T.z - T.width / 2 - T.gap - T.bag[2]).toBeGreaterThan(ridge.front);
        // No two stretches overlap.
        const sorted = [...T.runs].sort((a, b) => a[0] - b[0]);
        for (let i = 1; i < sorted.length; i++) expect(sorted[i][0]).toBeGreaterThan(sorted[i - 1][1]);
    });

    test('THE TRENCH RUNS STRAIGHT ACROSS THE FRONT OF THE GUN, and nobody stands idle there: the two figures are gone', () => {
        // Steve's look at T6: two soldiers stood in front of the gun and did
        // nothing. They were the first gray-box's scale figures.
        expect(CONFIG.world.people).toBeUndefined();
        expect(T.runs.some(([from, to]) => from < 0 && to > 0)).toBe(true);
        // A phone held upright sees `minAcross` degrees from side to side.
        // Somebody of the trench is inside that, at rest.
        const half = (CONFIG.lens.minAcross / 2) * Math.PI / 180;
        const ahead = spots.filter((spot) => spot.group === 'trench' && Math.abs(Math.atan2(spot.x, -spot.z)) < half);
        expect(ahead.length).toBeGreaterThanOrEqual(1);
        // And every one of them is a soldier of the line, who aims and fires
        // when there is something to fire at.
        const moment = S.momentOf({ time: 3, titans: [{ living: true, out: true, range: 300 }] }, SOLDIERS);
        for (const spot of ahead) expect(S.stanceOf(spot, moment, SOLDIERS).pose).toBe('aim');
    });

    test('a row of sandbags lies along the trench\'s forward edge, `gap` beyond it on solid ground, in front of every stretch, and a second only where no rifle reaches', () => {
        const row = S.trenchBags(SOLDIERS, ridge.top);
        const bags = S.trenchBags(SOLDIERS, ridge.top, spots);
        expect(row.length).toBeGreaterThan(50);
        const far = T.z - T.width / 2;
        for (const bag of bags) {
            expect(T.runs.some(([from, to]) => bag.x > from - 0.2 && bag.x < to + 0.9)).toBe(true);
            // Between the trench and the field, and all of it on the berm.
            expect(bag.z + T.bag[2] / 2).toBeLessThanOrEqual(far - T.gap + 0.05 + 1e-9);
            expect(bag.z - T.bag[2] / 2).toBeGreaterThan(ridge.front);
            expect(bag.y).toBeGreaterThanOrEqual(ridge.top + T.bag[1] / 2 - 1e-9);
            expect(bag.y).toBeLessThanOrEqual(ridge.top + T.bag[1] * 1.5 + 1e-9);
        }
        for (const [from, to] of T.runs) {
            const own = row.filter((bag) => bag.x > from && bag.x < to);
            expect(own.length).toBe(Math.floor((to - from) / T.bag[0]));
        }
        // Without the soldiers it is one row. With them, a few second bags,
        // each clear of every soldier of the trench.
        expect(row.every((bag) => bag.y < ridge.top + T.bag[1])).toBe(true);
        const upper = bags.filter((bag) => bag.y > ridge.top + T.bag[1]);
        expect(upper.length).toBeGreaterThan(0);
        for (const bag of upper) {
            for (const spot of spots.filter((one) => one.group === 'trench')) expect(Math.abs(bag.x - spot.x)).toBeGreaterThan(T.bag[0] / 2 + T.clear);
        }
    });

    test('THE BERM IS CUT FOR IT (world.js ridgeParts): solid ahead of it to the lip and behind it to the seat, down to its floor along every stretch, whole between them', () => {
        const parts = ridgeParts(CONFIG.world);
        const far = T.z - T.width / 2;
        const near = T.z + T.width / 2;
        const volume = parts.reduce((sum, p) => sum + p.width * p.height * p.depth, 0);
        const cut = T.runs.reduce((sum, [from, to]) => sum + (to - from) * T.depth * T.width, 0);
        expect(volume).toBeCloseTo(ridge.width * ridge.top * ridge.depth - cut, 3);
        // The lip is where it was, at full height, so it still hides the
        // ground out to 81 meters.
        const ahead = parts.filter((p) => p.z - p.depth / 2 === ridge.front);
        expect(ahead).toHaveLength(1);
        expect(ahead[0]).toMatchObject({ width: ridge.width, height: ridge.top });
        // Along each stretch, the floor; between, the whole height.
        const at = (x, z) => parts.filter((p) => Math.abs(x - p.x) < p.width / 2 && Math.abs(z - p.z) < p.depth / 2);
        const highest = (x, z) => Math.max(...at(x, z).map((p) => p.y + p.height / 2));
        for (const [from, to] of T.runs) {
            expect(highest((from + to) / 2, T.z)).toBeCloseTo(ridge.top - T.depth, 9);
            expect(highest(from - 0.5, T.z)).toBeCloseTo(ridge.top, 9);
            expect(highest((from + to) / 2, far - 0.1)).toBeCloseTo(ridge.top, 9);
            expect(highest((from + to) / 2, near + 0.1)).toBeCloseTo(ridge.top, 9);
        }
        // Every soldier of the trench on its floor, inside its walls with room
        // for a body.
        for (const spot of spots.filter((one) => one.group === 'trench')) {
            expect(spot.y).toBeCloseTo(ridge.top - T.depth, 9);
            expect(spot.z - 0.25).toBeGreaterThan(far);
            expect(spot.z + 0.25).toBeLessThan(near);
            expect(highest(spot.x, spot.z)).toBeCloseTo(spot.y, 9);
        }
    });

    test('THE LINING: boards on the floor and the far wall, a board across each end, posts in the far wall, planks along the near edge, all inside the cut or on its edges', () => {
        const parts = S.trenchParts(SOLDIERS, ridge.top);
        const far = T.z - T.width / 2;
        const near = T.z + T.width / 2;
        for (const [from, to] of T.runs) {
            const own = parts.filter((p) => p.x > from - 0.01 && p.x < to + 0.01);
            const kinds = (kind) => own.filter((p) => p.kind === kind);
            expect(kinds('floor')).toHaveLength(1);
            expect(kinds('board')).toHaveLength(T.boards);
            expect(kinds('end')).toHaveLength(2);
            expect(kinds('edge')).toHaveLength(1);
            expect(kinds('post').length).toBeGreaterThanOrEqual(Math.floor((to - from) / T.post.every));
            for (const p of own) {
                expect(p.x - p.width / 2).toBeGreaterThanOrEqual(from - 1e-9);
                expect(p.x + p.width / 2).toBeLessThanOrEqual(to + 1e-9);
                expect(p.y - p.height / 2).toBeGreaterThanOrEqual(ridge.top - T.depth - 1e-9);
                expect(p.z - p.depth / 2).toBeGreaterThanOrEqual(far - p.depth - 1e-9);
                expect(p.z + p.depth / 2).toBeLessThanOrEqual(near + T.edge.width);
            }
            // The posts stand in the far wall, proud of the boards by a few
            // centimeters and no more, so none stands out into the trench
            // where the soldiers are.
            for (const post of kinds('post')) {
                const inner = post.z + post.depth / 2;
                expect(inner).toBeGreaterThan(far + T.board);
                expect(inner).toBeLessThan(far + T.board + 0.04);
                expect(post.y + post.height / 2).toBeCloseTo(ridge.top + T.post.over, 9);
            }
            // The boards cover the far wall from the floor to the top.
            const boards = kinds('board');
            expect(Math.min(...boards.map((b) => b.y - b.height / 2))).toBeLessThan(ridge.top - T.depth + 0.03);
            expect(Math.max(...boards.map((b) => b.y + b.height / 2))).toBeGreaterThan(ridge.top - 0.03);
        }
    });

    test('THE SEAT SEES THEM FROM THE THIGH UP: the near edge, planks and all, hides no more of any soldier of the trench than the first 0.65 meters', () => {
        const edge = S.trenchParts(SOLDIERS, ridge.top).filter((p) => p.kind === 'edge');
        const lip = { y: Math.max(...edge.map((p) => p.y + p.height / 2)), z: Math.max(...edge.map((p) => p.z - p.depth / 2)) };
        for (const spot of spots.filter((one) => one.group === 'trench')) {
            // Over the lip and on to the soldier, from the eye.
            const along = Math.hypot(spot.x, spot.z);
            const lipAlong = along * (lip.z / spot.z);
            const seenFrom = EYE[1] - (EYE[1] - lip.y) * (along / lipAlong);
            expect(seenFrom - spot.y).toBeLessThan(0.65);
            expect(seenFrom - spot.y).toBeGreaterThan(0.3);
        }
    });

    test('NO RIFLE GOES THROUGH ANYTHING (Steve\'s QA, 2026-11-27): every soldier\'s, at ease, aiming, ducking and through a fall\'s reactions, clear of every sandbag, the berm and the lining', () => {
        const top = ridge.top;
        const R = 0.06;
        const solids = [
            ...S.trenchBags(SOLDIERS, top, spots).map((bag) => {
                // A turned bag, by the box round it.
                const c = Math.abs(Math.cos(bag.turn));
                const n = Math.abs(Math.sin(bag.turn));
                const w = T.bag[0] * c + T.bag[2] * n;
                const d = T.bag[0] * n + T.bag[2] * c;
                return { name: 'a sandbag', x: bag.x, y: bag.y, z: bag.z, width: w, height: T.bag[1], depth: d };
            }),
            ...ridgeParts(CONFIG.world).map((p) => ({ name: 'the berm', ...p })),
            ...S.trenchParts(SOLDIERS, top).map((p) => ({ name: `the lining (${p.kind})`, ...p }))
        ];
        const inside = (q, b) => Math.abs(q[0] - b.x) < b.width / 2 + R && Math.abs(q[1] - b.y) < b.height / 2 + R && Math.abs(q[2] - b.z) < b.depth / 2 + R;
        const through = new Map();
        let checked = 0;
        const check = (spot, stance, label) => {
            const rifle = S.rifleAt(spot, stance, SOLDIERS);
            checked += 1;
            for (let k = 0; k <= 40; k++) {
                const q = rifle.ends[0].map((v, i) => v + (rifle.ends[1][i] - v) * (k / 40));
                const hit = solids.find((b) => inside(q, b));
                if (hit) {
                    const key = `${label} ${stance.pose}${stance.hop < 0 ? ' ducked' : ''} into ${hit.name}`;
                    through.set(key, (through.get(key) || 0) + 1);
                    return;
                }
            }
        };
        const near = [{ living: true, out: true, range: 300 }];
        for (const spot of spots) {
            for (const pose of ['down', 'aim', 'hold', 'holdLow']) check(spot, { pose, hop: 0, lean: 0 }, spot.group);
            // Through a duck, aiming and at ease, as stanceOf has it.
            for (let t = 0; t < SOLDIERS.brace.seconds; t += 0.05) {
                for (const aiming of [true, false]) {
                    check(spot, S.stanceOf(spot, { time: 50 + t, aiming, braceAt: 50 - spot.phase * 0.12, cheerAt: -Infinity }, SOLDIERS), spot.group);
                }
            }
            // Through a fall's reactions, and the win's.
            for (const won of [false, true]) {
                for (let t = 0; t < 9; t += 0.1) check(spot, S.stanceOf(spot, S.momentOf({ time: 80 + t, titans: won ? [] : near, cheerAt: 80, won }, SOLDIERS), SOLDIERS), spot.group);
            }
        }
        expect([...through.entries()]).toEqual([]);
        expect(checked).toBeGreaterThan(spots.length * 200);
    });

    test('AND NONE WHEN THEY TURN (Steve, 2026-11-27): every soldier\'s rifle, in every pose, standing or ducked, at every turn they can take to `turn.most` either way, clear of every sandbag, the berm, the lining, and a crew\'s gun', () => {
        const top = ridge.top;
        const R = 0.06;
        const G = CONFIG.ambient.guns;
        const box = (name, b) => ({ name, ...b });
        const turnedBag = (name, bag, size) => {
            const c = Math.abs(Math.cos(bag.turn));
            const n = Math.abs(Math.sin(bag.turn));
            return box(name, { x: bag.x, y: bag.y, z: bag.z, width: size[0] * c + size[2] * n, height: size[1], depth: size[0] * n + size[2] * c });
        };
        const solids = [
            ...S.trenchBags(SOLDIERS, top, spots).map((bag) => turnedBag('a sandbag', bag, T.bag)),
            ...ridgeParts(CONFIG.world).map((p) => box('the berm', p)),
            ...S.trenchParts(SOLDIERS, top).map((p) => box(`the lining (${p.kind})`, p)),
            // A neighboring gun's own sandbags, and its mount (as wide as
            // its shield, turned whichever way).
            ...G.spots.flatMap((_, index) => sandbagSpots(index, CONFIG)).map((bag) => turnedBag('a gun\'s sandbag', { ...bag, y: top + G.bag[1] / 2 }, G.bag)),
            ...G.spots.map((spot, index) => {
                const at = gunPoint(index, CONFIG);
                const wide = Math.max(G.base[0], G.shield[0]);
                return box('a neighboring gun', { x: at[0], y: (top + at[1] + G.shield[1]) / 2, z: at[2], width: wide, height: at[1] + G.shield[1] - top, depth: wide });
            })
        ];
        const inside = (q, b) => Math.abs(q[0] - b.x) < b.width / 2 + R && Math.abs(q[1] - b.y) < b.height / 2 + R && Math.abs(q[2] - b.z) < b.depth / 2 + R;
        const most = SOLDIERS.turn.most;
        const turns = [];
        for (let k = -22; k <= 22; k++) turns.push((most * k) / 22);
        const through = new Map();
        let checked = 0;
        for (const spot of spots) {
            // Only what is within a rifle's reach and more of this soldier.
            const near = solids.filter((b) => Math.abs(b.x - spot.x) < b.width / 2 + 2.5 && Math.abs(b.z - spot.z) < b.depth / 2 + 2.5);
            for (const by of turns) {
                const turned = { ...spot, ry: spot.ry + by };
                // Every pose a stance can be in, and a duck in the two it
                // ducks in (stanceOf: an aimed rifle comes to the chest).
                for (const pose of ['down', 'aim', 'hold', 'holdLow']) {
                    for (const hop of pose === 'down' || pose === 'holdLow' ? [0, -0.5, -1] : [0]) {
                        const rifle = S.rifleAt(turned, { pose, hop, lean: 0 }, SOLDIERS);
                        checked += 1;
                        for (let k = 0; k <= 40; k++) {
                            const q = rifle.ends[0].map((v, i) => v + (rifle.ends[1][i] - v) * (k / 40));
                            const hit = near.find((b) => inside(q, b));
                            if (hit) {
                                const key = `${spot.group} ${pose}${hop < 0 ? ' ducked' : ''} turned ${(by * 180 / Math.PI).toFixed(0)} into ${hit.name}`;
                                through.set(key, (through.get(key) || 0) + 1);
                                break;
                            }
                        }
                    }
                }
            }
        }
        expect([...through.entries()]).toEqual([]);
        expect(checked).toBe(spots.length * turns.length * 8);
        // And the turn is a real one: as far round as an outer lane's
        // titan at the line is from a soldier at the far end.
        expect(most).toBeGreaterThan(50 * Math.PI / 180);
    });
});

describe('THEY NEVER COVER WHAT THE VISITOR SHOOTS AT', () => {
    // How much of the sky something takes up from the eye: its bearing and
    // its height, each as a least and a most.
    const seenAs = (points) => {
        const az = points.map((p) => Math.atan2(p[0] - EYE[0], -(p[2] - EYE[2])));
        const el = points.map((p) => Math.atan2(p[1] - EYE[1], Math.hypot(p[0] - EYE[0], p[2] - EYE[2])));
        return { az: [Math.min(...az), Math.max(...az)], el: [Math.min(...el), Math.max(...el)] };
    };
    const overlap = (a, b) => a.az[0] <= b.az[1] && b.az[0] <= a.az[1] && a.el[0] <= b.el[1] && b.el[0] <= a.el[1];
    // The highest a soldier ever reaches, from the soles: the top of a
    // rifle in any stance (raised overhead in both hands is the highest),
    // or the top of the head, and a hand's breadth more. Nobody leaves the
    // ground any more (`how they stand`).
    const rifleTop = Math.max(...['down', 'aim', 'hold', 'holdLow'].map((pose) => {
        const rifle = S.rifleAt({ x: 0, y: 0, z: 0, ry: 0 }, { pose, hop: 0, lean: 0 }, SOLDIERS);
        return Math.max(rifle.ends[0][1], rifle.ends[1][1]) + SOLDIERS.rifle.size[1] / 2;
    }));
    const TALLEST = Math.max(rifleTop, 1.75) + 0.05;
    // And the furthest a rifle reaches from a soldier's feet across the
    // ground, in any stance: a soldier turns (2026-11-27), so a rifle may
    // be out to that distance on any side.
    const REACH = Math.max(0.75, ...['down', 'aim', 'hold', 'holdLow'].flatMap((pose) => {
        const rifle = S.rifleAt({ x: 0, y: 0, z: 0, ry: 0 }, { pose, hop: 0, lean: 0 }, SOLDIERS);
        return rifle.ends.map((end) => Math.hypot(end[0], end[2]) + SOLDIERS.rifle.size[0]);
    }));
    const column = (x, y, z, half, tall) => {
        const out = [];
        for (const dx of [-half, half]) for (const dz of [-half, half]) for (const dy of [0, tall]) out.push([x + dx, y + dy, z + dz]);
        return out;
    };
    const top = CONFIG.world.ridge.top;
    const T = SOLDIERS.trench;
    const cover = [
        ...spots.map((spot) => ({ name: `a soldier (${spot.group}) at x ${spot.x.toFixed(0)}`, seen: seenAs(column(spot.x, spot.y, spot.z, REACH, TALLEST)) })),
        ...S.trenchBags(SOLDIERS, top).map((bag) => ({ name: 'a sandbag of the trench', seen: seenAs(column(bag.x, bag.y - T.bag[1] / 2, bag.z, 0.8, T.bag[1])) })),
        ...CONFIG.world.trucks.filter((truck) => truck.y).map((truck) => ({ name: 'a truck on the berm', seen: seenAs(column(truck.x, truck.y, truck.z, CONFIG.world.truck.length / 2, CONFIG.world.truck.height + 1)) }))
    ];

    /** A titan of a kind standing at the line in a lane. */
    function standing(entry) {
        const titan = createTitan(1, entry, CONFIG, CONFIG.difficulty.medium, { risen: true });
        for (let step = 0; step < 6000 && titan.state === 'walking'; step++) stepTitan(titan, 1 / 8, CONFIG, []);
        return titan;
    }

    test('the furthest a rifle reaches across the ground is an aimed one, a little over a meter from the feet, and that is the width each soldier is held to here, on any side', () => {
        expect(REACH).toBeGreaterThan(1.0);
        expect(REACH).toBeLessThan(1.4);
    });

    test('the highest a soldier reaches is a rifle raised overhead in both hands: under two meters from the soles (the old jumping cheer was nearly three)', () => {
        expect(rifleTop).toBeGreaterThan(SOLDIERS.grips.hold[0][1]);
        expect(TALLEST).toBeGreaterThan(1.8);
        expect(TALLEST).toBeLessThan(2.0);
    });

    test('NOT A KNEE: no soldier, sandbag or truck on the line is in front of a knee of any titan standing at the line', () => {
        const pairs = new Map();
        for (const level of ['easy', 'medium', 'hard']) {
            for (const entry of CONFIG.waves[level]) pairs.set(`${entry.kind}:${entry.lane}`, { kind: entry.kind, lane: entry.lane });
        }
        const hidden = [];
        let knees = 0;
        for (const entry of pairs.values()) {
            const titan = standing(entry);
            expect(titan.state).not.toBe('walking');
            const placed = poseOf(titan, CONFIG);
            const frames = framesOf(titan.build, placed.pose, placed.place);
            for (const shape of shapesOf(titan.build).filter((one) => one.zone === 'knee')) {
                knees += 1;
                const knee = seenAs(cornersOf(frames[shape.bone], shape));
                for (const thing of cover) if (overlap(thing.seen, knee)) hidden.push(`${thing.name} covers a knee of the ${entry.kind} in lane ${entry.lane}`);
            }
        }
        expect(hidden).toEqual([]);
        expect(knees).toBeGreaterThanOrEqual(pairs.size * 2);
        expect(cover.length).toBeGreaterThan(spots.length + 50);
    });

    test('NOT AN ICON: nor in front of any place a weapon\'s icon hangs, on any difficulty', () => {
        const hidden = [];
        let icons = 0;
        const half = CONFIG.pickups.size;
        for (const level of ['easy', 'medium', 'hard']) {
            for (const entry of CONFIG.pickups[level]) {
                icons += 1;
                const [x, y, z] = iconPoint(entry, CONFIG.pickups);
                const icon = seenAs(column(x, y - half, z, half, half * 2));
                for (const thing of cover) if (overlap(thing.seen, icon)) hidden.push(`${thing.name} covers the ${entry.weapon} icon on ${level}`);
            }
        }
        expect(hidden).toEqual([]);
        expect(icons).toBeGreaterThan(5);
    });

    test('THE TRENCH IS THE MARGIN: the old jumping cheer would cover knees standing on the berm, and in it there is headroom for the tallest avatar', () => {
        // Since the jumping cheer went (Steve's QA, 2026-11-25) nobody gets
        // higher than a rifle held level overhead, and the line would clear
        // the knees even standing on the berm. The trench was chest deep and
        // cleared up to the old cheer's own top, 2.88 meters from the soles.
        // Hip deep since Steve's QA of 2026-11-27 (so an aimed rifle rests
        // over the bags), it clears `HEADROOM`: more than any soldier, and
        // more than the visitor's tallest avatar, in a top hat on platforms
        // with its rifle overhead (tests/titan-cameo measures it under 2.5).
        const UPRIGHT = 2.88;
        const HEADROOM = 2.5;
        expect(HEADROOM).toBeGreaterThan(TALLEST + 0.5);
        const titan = standing({ kind: 'walker', lane: 2 });
        const placed = poseOf(titan, CONFIG);
        const frames = framesOf(titan.build, placed.pose, placed.place);
        const knees = shapesOf(titan.build).filter((one) => one.zone === 'knee').map((shape) => seenAs(cornersOf(frames[shape.bone], shape)));
        const covers = (y, tall) => spots.filter((spot) => spot.group === 'trench')
            .filter((spot) => knees.some((knee) => overlap(seenAs(column(spot.x, y, spot.z, 0.75, tall)), knee))).length;
        expect(covers(top, UPRIGHT)).toBeGreaterThan(0);
        expect(covers(top - T.depth, HEADROOM)).toBe(0);
        expect(covers(top - T.depth, TALLEST)).toBe(0);
    });

    test('THEY CAN BE SEEN: every soldier\'s head and shoulders are over the berm\'s top, and below the eye', () => {
        for (const spot of spots) {
            const shoulders = spot.y + 1.3;
            const head = spot.y + 1.7;
            // Nothing stands between the seat and them but the open top of
            // the berm, so over its top is in plain sight.
            expect(shoulders).toBeGreaterThan(top + 0.2);
            if (spot.group === 'trench') expect(head).toBeLessThan(CONFIG.seat.eyeHeight);
        }
        // And some of them are in the frame at rest on a wide screen.
        const across = Math.atan(Math.tan(CONFIG.lens.wideFov / 2 * Math.PI / 180) * 16 / 9);
        const inFrame = spots.filter((spot) => Math.abs(Math.atan2(spot.x, -spot.z)) < across);
        expect(inFrame.length).toBeGreaterThanOrEqual(2);
    });
});

describe('how they stand', () => {
    const one = spots[0];

    test('they aim only at a living titan that is near enough, and stand easy otherwise', () => {
        const moment = (titans) => S.momentOf({ time: 5, titans }, SOLDIERS);
        expect(moment([]).aiming).toBe(false);
        expect(moment([{ living: true, out: true, range: SOLDIERS.aimFrom + 1 }]).aiming).toBe(false);
        expect(moment([{ living: true, out: true, range: SOLDIERS.aimFrom }]).aiming).toBe(true);
        expect(moment([{ living: false, out: true, range: 100 }]).aiming).toBe(false);
        expect(moment([{ living: false, out: true, range: 100 }, { living: true, out: true, range: 300 }]).aiming).toBe(true);
        // Released and near, but nothing of it out of the ground yet.
        expect(moment([{ living: true, out: false, range: 300 }]).aiming).toBe(false);
        expect(S.stanceOf(one, still, SOLDIERS)).toEqual({ pose: 'down', hop: 0, lean: 0 });
        expect(S.stanceOf(one, { ...still, aiming: true }, SOLDIERS)).toEqual({ pose: 'aim', hop: 0, lean: 0 });
        // With nothing said of when, nobody has ducked or cheered.
        expect(S.momentOf({ time: 0 }, SOLDIERS)).toEqual({ time: 0, aiming: false, braceAt: -Infinity, cheerAt: -Infinity, won: false });
    });

    test('A FOOT COMING DOWN NEAR MAKES THEM DUCK: down fast, up slower, never below the config\'s depth, and over when the config says', () => {
        expect(S.felt({ x: 0, z: -SOLDIERS.brace.range }, SOLDIERS)).toBe(true);
        expect(S.felt({ x: 0, z: -SOLDIERS.brace.range - 1 }, SOLDIERS)).toBe(false);
        expect(S.felt({ x: SOLDIERS.brace.range * 0.8, z: -SOLDIERS.brace.range * 0.8 }, SOLDIERS)).toBe(false);
        const at = (seconds) => S.stanceOf(one, { ...still, aiming: true, braceAt: still.time - seconds - one.phase * 0.12 }, SOLDIERS);
        const B = SOLDIERS.brace.seconds;
        expect(at(0).hop).toBeCloseTo(0, 9);
        expect(at(B * 0.25).hop).toBeCloseTo(-1, 9);
        expect(at(B * 0.125).hop).toBeCloseTo(-0.5, 9);
        expect(at(B * 0.625).hop).toBeCloseTo(-0.5, 9);
        expect(at(B + 0.01)).toEqual({ pose: 'aim', hop: 0, lean: 0 });
        let lowest = 0;
        for (let seconds = 0; seconds < B; seconds += B / 40) {
            const stance = at(seconds);
            // Ducked, an aimed rifle comes off the bags to the chest (Steve's
            // QA, 2026-11-27: down through them, it went through them), and
            // one at ease stays at ease.
            expect(stance.pose).toBe(stance.hop < 0 ? 'holdLow' : 'aim');
            lowest = Math.min(lowest, stance.hop);
        }
        expect(S.stanceOf(one, { ...still, braceAt: still.time - B * 0.25 - one.phase * 0.12 }, SOLDIERS).pose).toBe('down');
        expect(lowest).toBeGreaterThanOrEqual(-1);
        expect(lowest).toBeLessThan(-0.9);
        // Not everyone at the same instant.
        const late = spots.find((spot) => spot.phase > 0.8);
        expect(S.stanceOf(late, { ...still, braceAt: still.time - 0.01 }, SOLDIERS).hop).toBe(0);
    });

    /** Every soldier's stance through one titan's fall at `cheerAt`, a frame
     *  at a time: `[{ time, stances }]`. */
    const through = (cheerAt, more = {}) => {
        const frames = [];
        for (let t = cheerAt - 0.2; t < cheerAt + SOLDIERS.cheer.seconds + 0.5; t += 1 / 30) {
            frames.push({ time: t, stances: spots.map((spot) => S.stanceOf(spot, { ...still, time: t, cheerAt, ...more }, SOLDIERS)) });
        }
        return frames;
    };
    const REACTING = ['hold', 'holdLow'];

    test('A TITAN FALLING IS MET ONE BY ONE (Steve\'s QA, "too uniform"): each starts and stops at a moment of their own, and never more than a third of the line in one pose of it at once', () => {
        const frames = through(200);
        const starts = [];
        const ends = [];
        spots.forEach((spot, i) => {
            const on = frames.filter((f) => REACTING.includes(f.stances[i].pose)).map((f) => f.time);
            if (on.length) {
                starts.push(on[0] - 200);
                ends.push(on[on.length - 1] - 200);
            }
        });
        expect(starts.length).toBeGreaterThan(spots.length * 0.3);
        expect(Math.max(...starts) - Math.min(...starts)).toBeGreaterThan(0.6);
        expect(Math.max(...ends) - Math.min(...ends)).toBeGreaterThan(0.8);
        // And each for a while of their own, not one length for all.
        const lengths = ends.map((end, i) => end - starts[i]);
        expect(Math.max(...lengths) - Math.min(...lengths)).toBeGreaterThan(0.5);
        for (const frame of frames) {
            for (const pose of REACTING) {
                const together = frame.stances.filter((st) => st.pose === pose).length;
                expect([frame.time.toFixed(2), pose, together <= spots.length / 3]).toEqual([frame.time.toFixed(2), pose, true]);
            }
        }
        // And all of it is over inside the config's longest.
        for (const end of ends) expect(end).toBeLessThan(SOLDIERS.cheer.seconds);
    });

    test('SERIOUS: nobody leaves the ground, nobody sways, and every reaction is the rifle held in both hands', () => {
        for (const frame of through(300)) {
            for (const stance of frame.stances) {
                expect(['aim', 'down', 'hold', 'holdLow']).toContain(stance.pose);
                expect(stance.hop).toBeLessThanOrEqual(0);
                expect(stance.lean).toBe(0);
            }
        }
        for (const pose of REACTING) expect([pose, SOLDIERS.rifle[pose].by]).toEqual([pose, 'across']);
    });

    test('MOST KEEP WATCHING THE FIELD, the rest in more than one way, and with another titan near nearly all stay on their rifles', () => {
        const kinds = (aiming) => spots.map((spot) => S.reactionOf(spot, { ...still, aiming, cheerAt: 400 }, SOLDIERS).kind);
        const calm = kinds(false);
        const watching = calm.filter((k) => k === 'watch').length / spots.length;
        expect(watching).toBeGreaterThan(0.3);
        expect(watching).toBeLessThan(0.65);
        expect(new Set(calm)).toEqual(new Set(['watch', 'ease', 'raise', 'pump']));
        const busy = kinds(true);
        expect(busy.filter((k) => k === 'watch').length / spots.length).toBeGreaterThan(0.6);
        // And those who do react with a titan near are brief about it.
        for (const spot of spots) {
            const r = S.reactionOf(spot, { ...still, aiming: true, cheerAt: 400 }, SOLDIERS);
            expect(r.length).toBeLessThanOrEqual(SOLDIERS.cheer.length[1] * SOLDIERS.cheer.busy.length + 1e-9);
        }
        // Over many soldiers the shares are the config's.
        const many = Array.from({ length: 4000 }, (_, i) => ({ phase: (i * 0.618034) % 1, rank: (i * 0.414214) % 1 }));
        const share = (kind) => many.filter((m) => S.reactionOf(m, { ...still, cheerAt: 77 }, SOLDIERS).kind === kind).length / many.length;
        for (const [kind, weight] of SOLDIERS.cheer.kinds) expect([kind, Math.abs(share(kind) - weight) < 0.05]).toEqual([kind, true]);
    });

    test('NOT THE SAME EVERY TIME: from one titan\'s fall to the next, many soldiers do something else, at another moment', () => {
        const a = spots.map((spot) => S.reactionOf(spot, { ...still, cheerAt: 500 }, SOLDIERS));
        const b = spots.map((spot) => S.reactionOf(spot, { ...still, cheerAt: 563.4 }, SOLDIERS));
        const changed = a.filter((r, i) => r.kind !== b[i].kind).length;
        expect(changed).toBeGreaterThan(spots.length * 0.3);
        expect(a.filter((r, i) => Math.abs(r.delay - b[i].delay) > 0.05).length).toBeGreaterThan(spots.length * 0.7);
    });

    test('a pump goes up first and ends down, a raise stays up, an ease stays at the chest, and a foot coming down does not break any of them', () => {
        const C = SOLDIERS.cheer;
        const find = (kind) => spots.find((spot) => S.reactionOf(spot, { ...still, cheerAt: 600 }, SOLDIERS).kind === kind);
        const at = (spot, into, more = {}) => {
            const r = S.reactionOf(spot, { ...still, cheerAt: 600 }, SOLDIERS);
            return S.stanceOf(spot, { ...still, time: 600 + r.delay + into, cheerAt: 600, ...more }, SOLDIERS);
        };
        const pump = find('pump');
        expect(at(pump, 0.01).pose).toBe('hold');
        expect(at(pump, 1 / (C.pump * 2) + 0.01).pose).toBe('holdLow');
        // Every pump of every soldier, over several falls, starts up and
        // ends down: nobody is left with the rifle in the air.
        let pumps = 0;
        for (const cheerAt of [600, 655.5, 712.25, 800]) {
            for (const spot of spots) {
                const r = S.reactionOf(spot, { ...still, cheerAt }, SOLDIERS);
                if (r.kind !== 'pump') continue;
                pumps += 1;
                const stance = (into) => S.stanceOf(spot, { ...still, time: cheerAt + r.delay + into, cheerAt }, SOLDIERS).pose;
                expect([cheerAt, stance(0.01), stance(r.length - 0.01)]).toEqual([cheerAt, 'hold', 'holdLow']);
            }
        }
        expect(pumps).toBeGreaterThan(8);
        const raise = find('raise');
        for (const into of [0.01, 0.5, 0.9]) expect(at(raise, into).pose).toBe('hold');
        expect(at(find('ease'), 0.5).pose).toBe('holdLow');
        // Mid-reaction, a foot comes down: the rifle stays up, feet on the ground.
        expect(at(raise, 0.5, { braceAt: 600 + 0.4 })).toEqual({ pose: 'hold', hop: 0, lean: 0 });
        // And afterward each is back to what they were doing.
        expect(at(raise, 5).pose).toBe('down');
        expect(at(raise, 5, { aiming: true }).pose).toBe('aim');
    });
});

describe('THEY TURN TO WHAT THEY FIGHT (Steve, 2026-11-27: titans only on the flanks, and the line still faced straight ahead)', () => {
    const DEG = Math.PI / 180;
    const TURN = SOLDIERS.turn;
    /** A titan out of the ground on a bearing, `far` meters from the gun. */
    const titanAt = (bearing, far, more = {}) => ({
        living: true, out: true, range: far, chest: [Math.sin(bearing) * far, 45, -Math.cos(bearing) * far], ...more
    });
    /** The bearing a soldier faces, turned `by` from where they stand easy. */
    const facing = (spot, by = 0) => Math.atan2(Math.sin(spot.ry + by), -Math.cos(spot.ry + by));
    const bearingFrom = (spot, titan) => Math.atan2(titan.chest[0] - spot.x, -(titan.chest[2] - spot.z));
    const trench = spots.filter((spot) => spot.group === 'trench');
    const left = trench.filter((spot) => spot.x < -30);
    const right = trench.filter((spot) => spot.x > 30);

    test('EACH TO THE TITAN NEAREST THEM: with one on each flank the line splits, each end to its own; and one the line is told to watch comes first', () => {
        const west = titanAt(-48 * DEG, 160);
        const east = titanAt(46 * DEG, 170);
        for (const spot of left) expect(S.targetOf(spot, [east, west], SOLDIERS)).toBe(west);
        for (const spot of right) expect(S.targetOf(spot, [west, east], SOLDIERS)).toBe(east);
        // The Apex as it breaks ground (ambient.js gunTarget's `focus`).
        const apex = { ...titanAt(0, 600), focus: true };
        for (const spot of spots) expect(S.targetOf(spot, [west, apex, east], SOLDIERS)).toBe(apex);
        expect(gunTarget([west, apex, east])).toBe(apex);
    });

    test('NOTHING TO TURN TO is nothing: a titan still in the ground, fallen, out of reach, or not placed; and none at all', () => {
        const spot = trench[0];
        for (const titan of [
            titanAt(-40 * DEG, 200, { out: false }), titanAt(-40 * DEG, 200, { living: false }),
            titanAt(-40 * DEG, SOLDIERS.aimFrom + 1), { living: true, out: true, range: 300 }
        ]) {
            expect(S.targetOf(spot, [titan], SOLDIERS)).toBeNull();
            expect(S.turnFor(spot, [titan], SOLDIERS)).toBe(0);
        }
        expect(S.turnFor(spot, [], SOLDIERS)).toBe(0);
    });

    test('SQUARELY AT IT, but for a little of their own stance, and never further round than `turn.most`', () => {
        let squared = 0;
        let held = 0;
        for (const bearing of [-55, -40, -25, -10, 0, 10, 25, 40, 55]) {
            const titan = titanAt(bearing * DEG, 140);
            for (const spot of spots) {
                const by = S.turnFor(spot, [titan], SOLDIERS);
                expect(Math.abs(by)).toBeLessThanOrEqual(TURN.most + 1e-12);
                const off = Math.atan2(Math.sin(facing(spot, by) - bearingFrom(spot, titan)), Math.cos(facing(spot, by) - bearingFrom(spot, titan)));
                if (Math.abs(by) < TURN.most - 1e-9) {
                    // Facing it, give or take their own share of `spread`.
                    expect(Math.abs(off + spot.spread * TURN.keep)).toBeLessThan(1e-9);
                    squared += 1;
                } else {
                    // Held at the most, and short of where they would face
                    // on that side (a turn that is positive brings the
                    // facing round to the left, and they would go further).
                    expect(Math.sign(off + spot.spread * TURN.keep)).toBe(Math.sign(by));
                    held += 1;
                }
            }
        }
        expect(squared).toBeGreaterThan(held * 2);
        expect(held).toBeGreaterThan(0);
        // Their own stances are kept in part, so the rifles do not all meet.
        expect(new Set(spots.map((spot) => spot.spread.toFixed(3))).size).toBeGreaterThan(spots.length * 0.8);
        expect(TURN.keep).toBeGreaterThan(0);
        expect(TURN.keep).toBeLessThan(1);
    });

    test('ONE BY ONE, NOT AS ONE: each eases round at a pace of their own, never faster than it, and every one arrives', () => {
        const titan = titanAt(-50 * DEG, 150);
        const dt = 1 / 60;
        const turned = left.map(() => 0);
        const wants = left.map((spot) => S.turnFor(spot, [titan], SOLDIERS));
        const shares = [];
        for (let step = 1; step <= 8 * 60; step++) {
            left.forEach((spot, i) => {
                const was = turned[i];
                turned[i] = S.turnStep(was, wants[i], dt, spot, SOLDIERS);
                expect(Math.abs(turned[i] - was)).toBeLessThanOrEqual(S.turnRate(spot, SOLDIERS) * dt + 1e-12);
                // Toward it, and never past it.
                expect(Math.abs(wants[i] - turned[i])).toBeLessThanOrEqual(Math.abs(wants[i] - was) + 1e-12);
            });
            if (step === 45) left.forEach((spot, i) => shares.push(turned[i] / wants[i]));
        }
        // Three quarters of a second in, some are much further round than
        // others.
        expect(Math.max(...shares) - Math.min(...shares)).toBeGreaterThan(0.2);
        // Eight seconds in, everyone is there.
        left.forEach((spot, i) => expect(turned[i]).toBeCloseTo(wants[i], 3));
        // Paces of their own, within the config's.
        const rates = spots.map((spot) => S.turnRate(spot, SOLDIERS));
        for (const rate of rates) {
            expect(rate).toBeGreaterThanOrEqual(TURN.rate[0]);
            expect(rate).toBeLessThanOrEqual(TURN.rate[1]);
        }
        expect(Math.max(...rates) - Math.min(...rates)).toBeGreaterThan((TURN.rate[1] - TURN.rate[0]) * 0.7);
        // No time, no turn.
        expect(S.turnStep(0.2, 0.6, 0, left[0], SOLDIERS)).toBe(0.2);
    });

    test('A SMALL TURN RIPPLES TOO: seven degrees, too little for anyone to reach their top pace, still has some there long before others', () => {
        const want = 7 * DEG;
        const dt = 1 / 60;
        const shares = trench.map((spot) => {
            let now = 0;
            for (let step = 0; step < 24; step++) now = S.turnStep(now, want, dt, spot, SOLDIERS);
            // Nobody was held to their top pace on the way.
            expect(want * Math.max(...TURN.ease)).toBeLessThan(S.turnRate(spot, SOLDIERS));
            return now / want;
        });
        expect(Math.max(...shares) - Math.min(...shares)).toBeGreaterThan(0.2);
    });

    test('A FAR TITAN STRAIGHT DOWN THE FIELD barely turns the middle of the line, and brings its ends in a little toward it (standing easy, the line fans out)', () => {
        const titan = titanAt(0, 600);
        for (const spot of trench) {
            const by = S.turnFor(spot, [titan], SOLDIERS);
            if (Math.abs(spot.x) < 21) expect(Math.abs(by)).toBeLessThan(15 * DEG);
            // Well short of the most they can turn, and nearer it (but for
            // the little of their own stance they keep).
            expect(Math.abs(by)).toBeLessThan(TURN.most * 0.7);
            const before = Math.abs(facing(spot) - bearingFrom(spot, titan));
            const after = Math.abs(facing(spot, by) - bearingFrom(spot, titan));
            expect(after).toBeLessThanOrEqual(Math.max(before, Math.abs(spot.spread) * TURN.keep) + 1e-9);
        }
    });

    test('A TITAN ON A FLANK TURNS THE LINE ROUND: everybody comes nearer to facing it, and the middle comes round furthest, since the end of the line already faces it', () => {
        const titan = titanAt(-50 * DEG, 160);
        const middle = [];
        for (const spot of trench) {
            const by = S.turnFor(spot, [titan], SOLDIERS);
            const before = Math.abs(facing(spot) - bearingFrom(spot, titan));
            const after = Math.abs(facing(spot, by) - bearingFrom(spot, titan));
            expect(after).toBeLessThanOrEqual(Math.max(before, Math.abs(spot.spread) * TURN.keep) + 1e-9);
            if (Math.abs(spot.x) < 21) middle.push(by);
        }
        expect(middle.length).toBeGreaterThan(10);
        for (const by of middle) expect(by).toBeGreaterThan(35 * DEG);
    });
});

describe('when they fire', () => {
    const aiming = { ...still, aiming: true };

    test('ONLY WHILE AIMING, ON THEIR FEET: never at ease, never ducked, never cheering', () => {
        const one = spots[3];
        expect(S.firedAgo(one, still, SOLDIERS)).toBeNull();
        expect(S.flashing(one, still, SOLDIERS)).toBe(false);
        expect(S.firedAgo(one, aiming, SOLDIERS)).not.toBeNull();
        expect(S.firedAgo(one, { ...aiming, braceAt: aiming.time - one.phase * 0.12 - SOLDIERS.brace.seconds / 2 }, SOLDIERS)).toBeNull();
        // A soldier raising their rifle after a fall does not fire; one
        // still watching the field does.
        const cheerAt = aiming.time - 1.2;
        const moment = { ...aiming, cheerAt };
        const reacting = spots.find((spot) => ['hold', 'holdLow'].includes(S.stanceOf(spot, moment, SOLDIERS).pose));
        const watching = spots.find((spot) => S.reactionOf(spot, moment, SOLDIERS).kind === 'watch');
        expect(S.firedAgo(reacting, moment, SOLDIERS)).toBeNull();
        expect(S.firedAgo(watching, moment, SOLDIERS)).not.toBeNull();
    });

    test('each at a pace of their own: over a minute a soldier fires once every `pace` seconds, and the flash is as short as the config says', () => {
        const HZ = 240;
        for (const one of [spots[0], spots[7], spots[30]]) {
            let shots = 0;
            let lit = 0;
            let was = false;
            for (let i = 0; i < 60 * HZ; i++) {
                const on = S.flashing(one, { ...aiming, time: i / HZ }, SOLDIERS);
                if (on) lit += 1;
                if (on && !was) shots += 1;
                was = on;
            }
            expect(Math.abs(shots - 60 / one.pace)).toBeLessThanOrEqual(1);
            expect(lit / HZ / shots).toBeCloseTo(SOLDIERS.fire.flash, 2);
        }
    });

    test('THE LINE IS NEVER SILENT AND NEVER ALL AT ONCE: over ten seconds somebody fires in most frames, and never more than a few together', () => {
        let most = 0;
        let quiet = 0;
        const frames = 600;
        for (let i = 0; i < frames; i++) {
            const firing = spots.filter((spot) => S.flashing(spot, { ...aiming, time: 20 + i / 60 }, SOLDIERS)).length;
            most = Math.max(most, firing);
            if (firing === 0) quiet += 1;
        }
        expect(most).toBeLessThanOrEqual(10);
        expect(most).toBeGreaterThanOrEqual(3);
        expect(quiet).toBeLessThan(frames * 0.4);
    });
});

describe('the rifle, placed from the hands', () => {
    /** A point the figure holds at `p` (from its soles, facing +z), where
     *  the crowd part draws it: leaned about its forward axis, turned, and
     *  lifted by its hop. Written here from the crowd part's own words, not
     *  from soldiers.js. */
    const worldOf = (member, stance, p) => {
        const l = stance.lean || 0;
        const q = [p[0] * Math.cos(l) - p[1] * Math.sin(l), p[0] * Math.sin(l) + p[1] * Math.cos(l), p[2]];
        const c = Math.cos(member.ry);
        const s = Math.sin(member.ry);
        return [member.x + q[0] * c + q[2] * s, member.y + q[1] + (stance.hop || 0) * SOLDIERS.brace.sink, member.z - q[0] * s + q[2] * c];
    };
    /** How far a point is from the rifle's length (a segment between its ends). */
    const offRifle = (p, rifle) => {
        const [a, b] = rifle.ends;
        const d = b.map((v, i) => v - a[i]);
        const t = Math.max(0, Math.min(1, d.reduce((sum, v, i) => sum + v * (p[i] - a[i]), 0) / d.reduce((sum, v) => sum + v * v, 0)));
        return Math.hypot(...p.map((v, i) => v - (a[i] + d[i] * t)));
    };
    const one = { x: 10, y: 5, z: -20, ry: 2.6 };

    test('IN THE HANDS IN EVERY STANCE, however the figure turns, leans or ducks: across both hands overhead and at the chest, between them aiming, from the right hand at ease', () => {
        for (const lean of [0, 0.15, -0.1]) {
            for (const hop of [0, -0.7]) {
                for (const pose of ['hold', 'holdLow', 'aim', 'down']) {
                    const stance = { pose, hop, lean };
                    const rifle = S.rifleAt(one, stance, SOLDIERS);
                    const [right, left] = SOLDIERS.grips[pose].map((hand) => worldOf(one, stance, hand));
                    // On it: within the rifle's own half-width and a hand's.
                    const touch = 0.11;
                    expect([pose, lean, hop, offRifle(right, rifle) < touch]).toEqual([pose, lean, hop, true]);
                    if (pose !== 'down') expect([pose, lean, hop, offRifle(left, rifle) < touch]).toEqual([pose, lean, hop, true]);
                }
            }
        }
        // Across both hands the hands are on its very line, inside its ends.
        const across = S.rifleAt(one, { pose: 'hold', hop: 0, lean: 0 }, SOLDIERS);
        for (const hand of SOLDIERS.grips.hold) expect(offRifle(worldOf(one, { pose: 'hold' }, hand), across)).toBeLessThan(1e-9);
        expect(SOLDIERS.rifle.size[2]).toBeGreaterThan(Math.hypot(...SOLDIERS.grips.hold[0].map((v, i) => v - SOLDIERS.grips.hold[1][i])) + 0.2);
    });

    test('aimed, it points down the field and a little up; at ease, muzzle low; raised, it lies level overhead; a duck takes it down', () => {
        const face = { x: 0, y: 0, z: -30, ry: Math.PI };
        const aim = S.rifleAt(face, { pose: 'aim', hop: 0, lean: 0 }, SOLDIERS);
        const muzzle = S.muzzleOf(aim);
        expect(Math.hypot(...muzzle.map((v, i) => v - aim.at[i]))).toBeCloseTo(SOLDIERS.rifle.size[2] / 2, 9);
        expect(muzzle[2]).toBeLessThan(aim.at[2]);
        expect(muzzle[1]).toBeGreaterThan(aim.at[1]);
        expect(S.muzzleOf(S.rifleAt(face, { pose: 'down', hop: 0, lean: 0 }, SOLDIERS))[1]).toBeLessThan(S.rifleAt(face, { pose: 'down', hop: 0, lean: 0 }, SOLDIERS).at[1]);
        const raised = S.rifleAt(face, { pose: 'hold', hop: 0, lean: 0 }, SOLDIERS);
        expect(Math.abs(raised.axis[1])).toBeLessThan(0.05);
        expect(raised.at[1]).toBeGreaterThan(aim.at[1] + 0.4);
        // Turned a quarter, an aimed rifle points along x.
        expect(S.rifleAt({ ...face, ry: Math.PI / 2 }, { pose: 'aim', hop: 0, lean: 0 }, SOLDIERS).axis[0]).toBeGreaterThan(0.9);
        expect(S.rifleAt(face, { pose: 'aim', hop: -1, lean: 0 }, SOLDIERS).at[1]).toBeCloseTo(aim.at[1] - SOLDIERS.brace.sink, 9);
        // A stance nobody named is the rifle at ease.
        expect(S.rifleAt(face, { pose: 'wave', hop: 0, lean: 0 }, SOLDIERS)).toEqual(S.rifleAt(face, { pose: 'down', hop: 0, lean: 0 }, SOLDIERS));
    });
});

describe('as they are drawn, on real three.js', () => {
    let THREE;
    let view;
    let scene;
    beforeAll(async () => {
        THREE = await loadRealThree();
        globalThis.THREE = THREE;
        const { createSoldierView } = await import('../www/titan/js/soldierview.js');
        scene = new THREE.Scene();
        view = createSoldierView(scene, CONFIG);
    });
    afterAll(() => { delete globalThis.THREE; });

    const matrix = () => new THREE.Matrix4();
    const drawn = (mesh, i) => { const m = matrix(); mesh.getMatrixAt(i, m); return Math.abs(m.determinant()) > 0; };
    const placeOf = (mesh, i) => { const m = matrix(); mesh.getMatrixAt(i, m); return new THREE.Vector3().setFromMatrixPosition(m); };
    const near = [{ living: true, out: true, range: 300 }];

    test('THE SHARED CROWD PART DRAWS THEM: every soldier a member, in a dozen or so instanced pieces, a rifle and a flash each', () => {
        expect(view.state().ready).toBe(true);
        expect(view.state().soldiers).toBe(spots.length);
        expect(view.rifles.count).toBe(spots.length);
        expect(view.flashes.count).toBe(spots.length);
        expect(view.bags.count).toBe(S.trenchBags(SOLDIERS, CONFIG.world.ridge.top, spots).length);
        expect(view.trench.count).toBe(S.trenchParts(SOLDIERS, CONFIG.world.ridge.top).length);
        const pieces = [];
        view.crowd.group.traverse((node) => { if (node.isInstancedMesh) pieces.push(node); });
        expect(pieces.length).toBeGreaterThan(5);
        expect(pieces.length).toBeLessThan(20);
        for (const piece of pieces) expect(piece.count).toBe(spots.length);
        expect(scene.getObjectByName('the-line')).toBe(view.group);
    });

    test('A PHONE DRAWS THE NEARER HALF: the stretches of trench by the gun, and every one of them still clear of every knee', async () => {
        const { createSoldierView } = await import('../www/titan/js/soldierview.js');
        const phone = createSoldierView(new THREE.Scene(), CONFIG, { mobile: true });
        expect(phone.spots.length).toBeLessThan(spots.length * 0.65);
        expect(phone.spots.length).toBeGreaterThan(15);
        for (const spot of phone.spots) {
            expect(spot.group).toBe('trench');
            expect(Math.abs(spot.x)).toBeLessThanOrEqual(SOLDIERS.phoneWithin);
            // The same people as everywhere else, only fewer of them.
            expect(spots).toContainEqual(spot);
        }
        expect(phone.rifles.count).toBe(phone.spots.length);
        expect(phone.state().soldiers).toBe(phone.spots.length);
    });

    test('THE CONFIG\'S GRIPS ARE THE REAL FIGURE\'S HANDS, to a centimeter, right hand first, in every stance it is drawn in', () => {
        const hands = view.crowd.parts.hands;
        expect(Object.keys(SOLDIERS.grips).sort()).toEqual(['aim', 'down', 'hold', 'holdLow']);
        for (const [pose, grip] of Object.entries(SOLDIERS.grips)) {
            // The crowd part's right hand is the one further to -x.
            const real = hands[pose].slice().sort((a, b) => a[0] - b[0]);
            grip.forEach((hand, i) => {
                const off = Math.hypot(...hand.map((v, k) => v - real[i][k]));
                expect([pose, i, off < 0.01]).toEqual([pose, i, true]);
            });
        }
        // Aiming, the two hands are together on it.
        const [a, b] = hands.aim;
        expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])).toBeLessThan(0.3);
        // A soldier is a person's height.
        expect(view.crowd.parts.top).toBeGreaterThan(1.5);
        expect(view.crowd.parts.top).toBeLessThan(1.9);
    });

    test('at ease nobody fires. With a titan near they aim and somebody does, and under calmer effects there is no flash at all', () => {
        view.reset();
        view.sync({ time: 3, titans: [] });
        expect(view.state()).toMatchObject({ aiming: false, firing: 0 });
        expect(spots.some((_, i) => drawn(view.flashes, i))).toBe(false);
        const before = placeOf(view.rifles, 0).y;
        let most = 0;
        for (let i = 0; i < 120; i++) {
            view.sync({ time: 3 + i / 60, titans: near });
            const lit = spots.filter((_, n) => drawn(view.flashes, n)).length;
            expect(lit).toBe(view.state().firing);
            most = Math.max(most, lit);
        }
        expect(view.state().aiming).toBe(true);
        expect(most).toBeGreaterThan(1);
        // The rifle came up to the shoulder.
        expect(placeOf(view.rifles, 0).y).toBeGreaterThan(before + 0.3);
        let calm = 0;
        for (let i = 0; i < 120; i++) {
            view.sync({ time: 9 + i / 60, titans: near, calm: true });
            calm += spots.filter((_, n) => drawn(view.flashes, n)).length;
        }
        expect(calm).toBe(0);
        expect(view.state().firing).toBe(0);
    });

    test('a flash is at its own soldier\'s muzzle, and is added light that looks after its own fading', () => {
        view.reset();
        let seen = 0;
        for (let i = 0; i < 240 && seen < 5; i++) {
            const time = 30 + i / 60;
            view.sync({ time, titans: near });
            spots.forEach((spot, n) => {
                if (!drawn(view.flashes, n)) return;
                seen += 1;
                const stance = S.stanceOf(spot, S.momentOf({ time, titans: near }, SOLDIERS), SOLDIERS);
                const muzzle = S.muzzleOf(S.rifleAt(spot, stance, SOLDIERS), SOLDIERS);
                expect(placeOf(view.flashes, n).distanceTo(new THREE.Vector3(...muzzle))).toBeLessThan(1e-4);
            });
        }
        expect(seen).toBeGreaterThanOrEqual(5);
        expect(view.flashes.material.blending).toBe(THREE.AdditiveBlending);
        expect(view.flashes.material.fog).toBe(false);
        expect(view.flashes.material.userData.selfFog).toBe(true);
        expect(view.rifles.material.fog).toBe(true);
        expect(view.bags.material.fog).toBe(true);
        // The trench's lining, each part in its own color, from its floor to
        // a hair over the berm's top.
        expect(view.trench.material.fog).toBe(true);
        expect(view.trench.instanceColor).not.toBeNull();
        const color = new THREE.Color();
        S.trenchParts(SOLDIERS, CONFIG.world.ridge.top).forEach((part, i) => {
            view.trench.getColorAt(i, color);
            expect(color.getHex()).toBe(new THREE.Color(part.color).getHex());
        });
        view.trench.computeBoundingBox();
        const laid = view.trench.boundingBox;
        expect(laid.min.y).toBeGreaterThanOrEqual(CONFIG.world.ridge.top - SOLDIERS.trench.depth - 1e-6);
        expect(laid.max.y).toBeLessThan(CONFIG.world.ridge.top + 0.1);
    });

    test('A RIFLE IS IN ITS SOLDIER\'S HANDS AS DRAWN, every soldier, every frame of a titan\'s fall: the drawn figure\'s own hands on the drawn rifle', () => {
        view.reset();
        const body = view.crowd.group.children.find((child) => child.isInstancedMesh);
        const hands = view.crowd.parts.hands;
        const figure = new THREE.Matrix4();
        const held = new THREE.Matrix4();
        const reacted = new Set();
        let checked = 0;
        view.sync({ time: 80, titans: [], fell: true });
        for (let t = 80; t < 80 + SOLDIERS.cheer.seconds; t += 0.1) {
            view.sync({ time: t, titans: [] });
            const moment = S.momentOf({ time: t, titans: [], cheerAt: 80 }, SOLDIERS);
            spots.forEach((spot, i) => {
                const stance = S.stanceOf(spot, moment, SOLDIERS);
                if (stance.pose === 'hold' || stance.pose === 'holdLow') reacted.add(i);
                body.getMatrixAt(i, figure);
                view.rifles.getMatrixAt(i, held);
                const middle = new THREE.Vector3().setFromMatrixPosition(held);
                const axis = new THREE.Vector3(0, 0, 1).applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(held));
                const half = SOLDIERS.rifle.size[2] / 2;
                const a = middle.clone().addScaledVector(axis, -half);
                const b = middle.clone().addScaledVector(axis, half);
                const line = new THREE.Line3(a, b);
                const grip = hands[stance.pose].slice().sort((p, q) => p[0] - q[0]);
                const on = (stance.pose === 'down' ? grip.slice(0, 1) : grip).map((hand) => {
                    const world = new THREE.Vector3(...hand).applyMatrix4(figure);
                    return line.closestPointToPoint(world, true, new THREE.Vector3()).distanceTo(world);
                });
                for (const off of on) expect([i, stance.pose, off < 0.11]).toEqual([i, stance.pose, true]);
                checked += 1;
            });
        }
        expect(checked).toBeGreaterThan(spots.length * 30);
        expect(reacted.size).toBeGreaterThan(spots.length * 0.3);
    });

    test('a foot coming down near ducks them and one far off does not, a titan falling has them cheer, and a new run forgets both', () => {
        view.reset();
        view.sync({ time: 50, titans: near, steps: [{ x: 0, z: -SOLDIERS.brace.range - 50 }] });
        expect(view.state().braced).toBe(false);
        const stood = placeOf(view.rifles, 0).y;
        view.sync({ time: 51, titans: near, steps: [{ x: 20, z: -100 }] });
        expect(view.state().braced).toBe(true);
        // At the bottom of this soldier's own duck, which starts a moment
        // after the footfall: the rifle off the bags, across the chest, and
        // down with them.
        view.sync({ time: 51 + spots[0].phase * 0.12 + SOLDIERS.brace.seconds * 0.25, titans: near });
        const ducked = S.rifleAt(spots[0], { pose: 'holdLow', hop: -1, lean: 0 }, SOLDIERS);
        expect(placeOf(view.rifles, 0).y).toBeCloseTo(ducked.at[1], 3);
        expect(placeOf(view.rifles, 0).y).toBeLessThan(stood - SOLDIERS.brace.sink);
        view.sync({ time: 51 + SOLDIERS.brace.seconds + 0.3, titans: near });
        expect(view.state().braced).toBe(false);
        expect(placeOf(view.rifles, 0).y).toBeCloseTo(stood, 5);

        view.sync({ time: 60, titans: near, fell: true });
        expect(view.state().cheering).toBe(true);
        view.sync({ time: 61, titans: near });
        // Each rifle where its soldier's own reaction puts it, and those
        // raising one are not firing it.
        const moment = S.momentOf({ time: 61, titans: near, cheerAt: 60 }, SOLDIERS);
        spots.forEach((spot, i) => {
            const at = S.rifleAt(spot, S.stanceOf(spot, moment, SOLDIERS), SOLDIERS).at;
            expect(placeOf(view.rifles, i).distanceTo(new THREE.Vector3(...at))).toBeLessThan(1e-4);
        });
        const aimingNow = spots.filter((spot) => S.stanceOf(spot, moment, SOLDIERS).pose === 'aim').length;
        expect(view.state().firing).toBeLessThanOrEqual(aimingNow);
        view.sync({ time: 60 + SOLDIERS.cheer.seconds + 1, titans: near });
        expect(view.state().cheering).toBe(false);

        view.sync({ time: 70, titans: near, fell: true, steps: [{ x: 0, z: -50 }] });
        view.reset();
        expect(view.state()).toMatchObject({ aiming: false, firing: 0, braced: false, cheering: false });
    });

    test('THEY TURN AS DRAWN (2026-11-27): a titan on the left flank brings the line round over a few seconds, each figure, rifle and flash with it; the field clear brings them back; a new run starts square', () => {
        const DEG = Math.PI / 180;
        const flank = [{ living: true, out: true, range: 160, chest: [Math.sin(-50 * DEG) * 160, 45, -Math.cos(50 * DEG) * 160] }];
        view.reset();
        view.sync({ time: 200, titans: flank });
        // The first frame of a run moves nobody: there was no time before it.
        expect(view.state().turned.every((by) => by === 0)).toBe(true);
        for (let t = 200; t <= 206; t += 1 / 30) view.sync({ time: t, titans: flank });
        const turned = view.state().turned;
        spots.forEach((spot, i) => expect(turned[i]).toBeCloseTo(S.turnFor(spot, flank, SOLDIERS), 2));
        // The middle of the line has come round to its left (a turn that
        // is negative in bearing is a positive turn of the figure).
        const lefts = spots.map((spot, i) => [spot, i]).filter(([spot]) => spot.group === 'trench' && Math.abs(spot.x) < 21);
        expect(lefts.length).toBeGreaterThan(10);
        for (const [, i] of lefts) expect(turned[i]).toBeGreaterThan(35 * DEG);
        // The figure turned as far: its shirt's yaw is its own plus the turn
        // (to within what the crowd part redraws for, 0.002 radians).
        const shirt = view.crowd.group.children.find((o) => o.isInstancedMesh && o.geometry === view.crowd.parts.body.shirt);
        const yawOf = (i) => {
            const m = matrix();
            shirt.getMatrixAt(i, m);
            const q = new THREE.Quaternion().setFromRotationMatrix(m.extractRotation(m));
            return new THREE.Euler().setFromQuaternion(q, 'YXZ').y;
        };
        const [spot0, i0] = lefts[0];
        const wrapped = (a) => Math.atan2(Math.sin(a), Math.cos(a));
        expect(Math.abs(wrapped(yawOf(i0) - (spot0.ry + turned[i0])))).toBeLessThan(0.0021);
        expect(Math.abs(wrapped(yawOf(i0) - spot0.ry))).toBeGreaterThan(35 * DEG);
        // And the rifle in its hands, the way it now faces.
        const stance = S.stanceOf(spot0, S.momentOf({ time: 206, titans: flank }, SOLDIERS), SOLDIERS);
        const rifle = S.rifleAt({ ...spot0, ry: spot0.ry + turned[i0] }, stance, SOLDIERS);
        expect(placeOf(view.rifles, i0).distanceTo(new THREE.Vector3(...rifle.at))).toBeLessThan(0.004);
        // A flash, when one is lit, is at the turned muzzle.
        let seen = 0;
        for (let t = 206; t <= 210 && seen < 3; t += 1 / 60) {
            view.sync({ time: t, titans: flank });
            spots.forEach((spot, i) => {
                if (!drawn(view.flashes, i)) return;
                const now = S.stanceOf(spot, S.momentOf({ time: t, titans: flank }, SOLDIERS), SOLDIERS);
                const muzzle = S.muzzleOf(S.rifleAt({ ...spot, ry: spot.ry + view.state().turned[i] }, now, SOLDIERS));
                expect(placeOf(view.flashes, i).distanceTo(new THREE.Vector3(...muzzle))).toBeLessThan(0.005);
                seen += 1;
            });
        }
        expect(seen).toBeGreaterThan(0);
        // The field clear: back to where they stand easy.
        for (let t = 211; t <= 219; t += 1 / 30) view.sync({ time: t, titans: [] });
        expect(Math.max(...view.state().turned.map(Math.abs))).toBeLessThan(1e-3);
        // A new run starts square, turned or not.
        for (let t = 220; t <= 222; t += 1 / 30) view.sync({ time: t, titans: flank });
        expect(Math.max(...view.state().turned.map(Math.abs))).toBeGreaterThan(0.1);
        view.reset();
        expect(view.state().turned.every((by) => by === 0)).toBe(true);
        // A clock that stands still (a pause) turns nobody.
        view.sync({ time: 300, titans: flank });
        view.sync({ time: 300, titans: flank });
        expect(view.state().turned.every((by) => by === 0)).toBe(true);
    });
});
