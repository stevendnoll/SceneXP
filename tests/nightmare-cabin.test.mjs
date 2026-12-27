// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The cabin (cabin.js, cabinshape.js, cabinview.js and cabinvoices.js,
 * 2026-12-26). Steve: "the camp fire itself doesn't really feel like a safe
 * space at the end ... What if we replaced the camp fire and tent with a log
 * cabin?"
 *
 * What is held is that it can be gone out of and got back into, that its
 * walls are walls to the eye, the light and the fog alike, that what is drawn
 * stands where the rules say it does, and that its doorway can be found from
 * anywhere the way home begins.
 */
import { loadRealThree } from './helpers/real-three.mjs';
import { runGlsl } from './helpers/glsl.mjs';

const THREE = await loadRealThree();
globalThis.THREE = THREE;
const { NIGHTMARE_CONFIG } = await import('../www/nightmare/js/config.js');
const B = await import('../www/nightmare/js/cabin.js');
const { cabinArrays, doorArrays, paneArrays, leftOf, LOOK } = await import('../www/nightmare/js/cabinshape.js');
const { createCabinView, beaconAt, BEACON } = await import('../www/nightmare/js/cabinview.js');
const { boardstep, BOARDS, CABIN_VOICES } = await import('../www/nightmare/js/cabinvoices.js');
const { RATE, loudest } = await import('../www/nightmare/js/voicebox.js');
const { FEET, footfall } = await import('../www/nightmare/js/footfall.js');
const { walkRules, WALK: W, lightsOf } = await import('../www/nightmare/js/walkground.js');
const { buildWoods, blocked, standable, seeded } = await import('../www/nightmare/js/woods.js');
const K = await import('../www/nightmare/js/walk.js');

const C = walkRules(NIGHTMARE_CONFIG);
const woods = buildWoods(C.woods, C.camp);
const { cabin } = woods;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

describe('the rules of it', () => {
    test('THE SEATED GAME HAS NONE, and the walk has it in place of a tent', () => {
        expect(NIGHTMARE_CONFIG.camp.cabin).toBe(undefined);
        expect(buildWoods(NIGHTMARE_CONFIG.woods, NIGHTMARE_CONFIG.camp).cabin).toBe(null);
        expect(woods.tent).toBe(null);
        expect(cabin.solids.length).toBeGreaterThan(cabin.walls.length);
        // (Nothing asks what there is of a cabin that is not there.)
        expect([B.inCabin(0, 3, null), B.cabinBlocks({ x: 0, z: -9 }, { x: 0, z: 9 }, null), B.throughDoor({ x: 0, y: 1, z: -3 }, null), B.openSky({ x: 0, y: 1, z: 3 }, null), B.indoors({ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: 9 }, null)]).toEqual([false, false, 1, 1, 0]);
    });

    test('there is a way in and out: from where they wake to the woods and back, with room for a body, and only by the door', () => {
        for (let z = cabin.start.z; z > -3; z -= 0.05) {
            const at = B.outOfCabin({ x: 0, z }, W.me.body, cabin);
            expect(at).toEqual({ x: 0, z });
        }
        // Walked at anywhere else from outside, it is a wall.
        for (let x = -2.5; x <= 2.51; x += 0.25) {
            const at = { x, z: -1 };
            for (let i = 0; i < 200; i++) { at.z += 0.05; B.outOfCabin(at, W.me.body, cabin); }
            expect(`${x} ${B.isHome(at, cabin)}`).toBe(`${x} ${Math.abs(x) < cabin.door.half - W.me.body + 0.26}`);
        }
    });

    test('nobody walks into a wall, or anything in the room, whichever way they go at it, and there is nowhere to be stuck', () => {
        const random = seeded(11);
        const at = { x: 0, z: 2 };
        let inside = 0;
        const been = new Set();
        for (let i = 0; i < 700; i++) {
            const way = random() * Math.PI * 2;
            for (let n = 0; n < 30; n++) {
                Object.assign(at, { x: at.x + Math.sin(way) * 0.08, z: at.z - Math.cos(way) * 0.08 });
                B.outOfCabin(at, W.me.body, cabin);
                if (Math.hypot(at.x, at.z - 3) > 7) Object.assign(at, { x: 0, z: 2 });
                if (cabin.solids.some(([x0, x1, z0, z1]) => at.x > x0 && at.x < x1 && at.z > z0 && at.z < z1)) inside += 1;
            }
            been.add(B.isHome(at, cabin) ? 'in' : 'out');
        }
        expect(inside).toBe(0);
        expect([...been].sort()).toEqual(['in', 'out']);
    });

    test('ITS WALLS ARE WALLS TO WHOEVER IS LOOKING, and its doorway is not', () => {
        const eye = (x, z) => ({ x, y: 1.6, z });
        // Straight in at the door, from the way there, and out again.
        expect(blocked(eye(0, -6), eye(0, 4), woods)).toBe(false);
        expect(blocked(eye(0, 2), eye(0.6, -4), woods)).toBe(false);
        for (const [a, b] of [[eye(-5, 3), eye(0, 3)], [eye(0, 9), eye(0, 3)], [eye(1.8, -3), eye(1.8, 3)], [eye(-6, 3), eye(6, 3)]]) {
            expect(B.cabinBlocks(a, b, cabin)).toBe(true);
            expect(B.cabinBlocks(b, a, cabin)).toBe(true);
        }
        // And how far off one is, for whoever has their back to it.
        expect(B.wallAt({ x: 0, z: 2.4 }, Math.PI / 2, cabin, 6)).toBeCloseTo(cabin.half - cabin.wall, 1);
        expect(B.wallAt({ x: 0, z: 2.4 }, 0, cabin, 6)).toBe(6);
        expect(B.wallAt({ x: 20, z: -20 }, 0, cabin, 6)).toBe(6);
    });

    test('there is no tree in it or close about it, nor on the way out of the door', () => {
        for (const { x, z, radius } of woods.trunks) {
            expect(B.inCabin(x, z, cabin, radius + 0.3)).toBe(false);
            expect(Math.abs(x) < 1 && z < cabin.front && z > -7).toBe(false);
        }
        expect(standable(0, -1, woods, 0.3)).toBe(true);
        expect(standable(-1.9, 4, woods, 0.3)).toBe(false);
    });

    test('NONE OF THEM COMES INTO IT: what they keep out of is all of the house and the doorstep', () => {
        const [zone] = lightsOf(K.createWalk(woods, C, { seed: 1 }), 0);
        for (const [x, z] of [[-cabin.half, cabin.front], [cabin.half, cabin.front], [-cabin.half, cabin.back], [cabin.half, cabin.back], [0, cabin.front - 1]]) {
            expect(flat({ x, z }, zone)).toBeLessThan(zone.radius);
        }
    });
});

describe('THE SAME WALLS, FOR THE GRAPHICS CARD: each function again, in the text three.js is given', () => {
    const text = B.cabinShader(cabin);
    const run = Object.fromEntries(Object.entries(text).map(([name, one]) => [name, runGlsl(one)]));
    const random = seeded(5);
    const between = (a, b) => a + (b - a) * random();
    const near = () => ({ x: between(-5, 5), y: between(0, 4), z: between(-7, 8) });

    test('how much of the fire gets to a place, and whether there is sky over it', () => {
        const seen = new Set();
        for (let i = 0; i < 6000; i++) {
            const at = near();
            const through = B.throughDoor(at, cabin);
            expect(run.throughDoor(at)).toBeCloseTo(through, 3);
            expect(run.openSky(at)).toBe(B.openSky(at, cabin));
            seen.add(through === 0 ? 'none' : through === 1 ? 'all' : 'some').add(B.openSky(at, cabin));
        }
        // (And every answer there is was asked for.)
        expect(seen).toEqual(new Set(['none', 'all', 'some', 0, 1]));
    });

    test('how much of a line of sight is in the room', () => {
        let some = 0;
        for (let i = 0; i < 6000; i++) {
            const [from, to] = [near(), near()];
            const inside = B.indoors(from, to, cabin);
            expect(run.indoors(from, to)).toBeCloseTo(inside, 2);
            if (inside > 0.5) some += 1;
        }
        expect(some).toBeGreaterThan(500);
        // From one end of the room to the other is all of it, and looking out
        // of the door is as far as the wall.
        const eye = { x: 0, y: 1.6, z: 2 };
        expect(B.indoors(eye, { x: 0, y: 1.6, z: 5 }, cabin)).toBeCloseTo(3, 6);
        expect(B.indoors(eye, { x: 0, y: 1.6, z: -9 }, cabin)).toBeCloseTo(2 - cabin.front - cabin.wall / 2, 6);
        // Straight down an axis there is nothing to divide by.
        expect(run.indoors(eye, { x: 0, y: 1.6, z: -9 })).toBeCloseTo(2 - cabin.front - cabin.wall / 2, 3);
    });

    test('A PATH OF LIGHT GOES OUT OF THE DOOR, wider as it goes, with the dark to each side of it and none through the walls', () => {
        const lit = (x, z) => B.throughDoor({ x, y: 0, z }, cabin);
        expect(lit(0, 3)).toBe(1);
        expect(lit(0, -1)).toBeGreaterThan(0.9);
        expect(lit(1.6, 0)).toBe(0);
        expect(lit(1.6, -4)).toBeGreaterThan(0.5);
        for (const at of [[4, 3], [-4, 3], [0, 8], [2.2, 0.2]]) expect(lit(...at)).toBe(0);
        // (Over the top of the door there is nothing either.)
        expect(B.throughDoor({ x: 0, y: 3, z: 0 }, cabin)).toBe(0);
    });
});

describe('what is drawn of it', () => {
    const arrays = cabinArrays(cabin, C.camp);
    /** Every triangle, as its three corners and the way it faces. */
    const faces = ({ position, normal }) => Array.from({ length: position.length / 9 }, (_, i) => ({
        at: [0, 1, 2].map((k) => Array.from(position.slice(i * 9 + k * 3, i * 9 + k * 3 + 3))), out: Array.from(normal.slice(i * 9, i * 9 + 3))
    }));
    const all = faces(arrays);

    test('it is a real shape: no corner is nowhere, and each side is turned the way it says', () => {
        for (const array of [arrays.position, arrays.normal, arrays.color]) expect(array.every(Number.isFinite)).toBe(true);
        let turned = 0;
        for (const { at: [a, b, c], out } of all) {
            const [u, v] = [b.map((n, i) => n - a[i]), c.map((n, i) => n - a[i])];
            const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
            if (cross.reduce((sum, n, i) => sum + n * out[i], 0) < -1e-9) turned += 1;
        }
        expect(turned).toBe(0);
        expect(arrays.position.length / 9).toBeLessThan(14000);
    });

    test('IT STANDS WHERE THE RULES SAY: nothing is in the doorway or the middle of the room, and all that cannot be walked through is there', () => {
        const inside = (p, [x0, x1, z0, z1], low = 0.12, high = 1.9) => p[0] > x0 && p[0] < x1 && p[1] > low && p[1] < high && p[2] > z0 && p[2] < z1;
        const corners = all.flatMap(({ at }) => at);
        const body = W.me.body - 0.04;
        expect(corners.filter((p) => inside(p, [-cabin.door.half + 0.06, cabin.door.half - 0.06, cabin.front - 0.3, cabin.front + cabin.wall + 0.3]))).toEqual([]);
        expect(corners.filter((p) => inside(p, [-body, body, -0.5, cabin.things.chimney[2] - 0.3]))).toEqual([]);
        for (const [name, box] of Object.entries(cabin.things)) expect(`${name} ${corners.filter((p) => inside(p, box.map((v, i) => v + (i % 2 ? 0.05 : -0.05)))).length > 10}`).toBe(`${name} true`);
        // It has a roof on, and a floor a boot stands on and not in.
        const over = (x, z) => corners.some((p) => Math.abs(p[0] - x) < 3 && p[1] > cabin.high && Math.abs(p[2] - z) < 4);
        expect(over(0, 3)).toBe(true);
        const floor = corners.filter((p) => Math.abs(p[0]) < 0.7 && p[2] > 1.2 && p[2] < 4 && p[1] < 0.2);
        expect(Math.max(...floor.map((p) => p[1]))).toBeLessThan(0.1);
    });

    test('NO LOG SHOWS IN A DOORWAY OR A WINDOW (Steve, 2026-12-26: "some of the ends of the logs show through the door frame"): they end inside of the timber', () => {
        const middle = cabin.front + cabin.wall / 2;
        const side = cabin.half - cabin.wall / 2;
        const holes = [
            { along: 0, at: middle, from: -cabin.door.half, to: cabin.door.half, low: 0.06, high: cabin.door.high },
            ...cabin.panes.map((pane) => ({
                along: pane.side === 'front' ? 0 : 2, at: { front: middle, left: -side, right: side }[pane.side],
                from: pane.at - pane.wide / 2, to: pane.at + pane.wide / 2, low: pane.low, high: pane.low + pane.tall
            }))
        ];
        const cut = [16, 8, 0].map((s) => { const v = ((LOOK.colors.cut >> s) & 255) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
        for (const { along, at, from, to, low, high } of holes) {
            const across = 2 - along;
            let [ends, inside] = [0, 0];
            all.forEach(({ at: three }, i) => {
                if (!three.every((p) => Math.abs(p[across] - at) < 0.2)) return;
                // A sawn end: its color, lying across the wall (no log is quite
                // level), by here.
                // (Its heart is darker, and the frame's own timber darker than that.)
                const share = arrays.color[i * 9] / cut[0];
                const sawn = share > 0.5 && cut.every((c, k) => Math.abs(arrays.color[i * 9 + k] / c - share) < 0.02);
                const flat = [1, 2].every((k) => Math.abs(three[0][along] - three[k][along]) < 0.006);
                const by = Math.min(...[from, to].map((edge) => Math.abs(three[0][along] - edge)));
                if (sawn && flat && by < 0.1 && three.every((p) => p[1] > low - 0.15 && p[1] < high + 0.15)) {
                    ends += 1;
                    expect(by).toBeGreaterThan(0.02);
                    expect(three[0][along] < from || three[0][along] > to).toBe(true);
                }
                // And nothing hangs into it but its own bars and its glass.
                for (const [a, b] of [[1, 0], [0, 1], [0, 0], [0.5, 0.5], [0.3, 0.3]]) {
                    const p = [0, 1, 2].map((k) => three[0][k] * a + three[1][k] * b + three[2][k] * (1 - a - b));
                    if (p[along] > from + 0.003 && p[along] < to - 0.003 && p[1] > low + 0.003 && p[1] < high - 0.003 && Math.abs(p[across] - at) > 0.03) inside += 1;
                }
            });
            expect(ends).toBeGreaterThan(8);
            expect(inside).toBe(0);
        }
    });

    test('the door fills its frame shut, and is out of the way open', () => {
        const scene = new THREE.Scene();
        const view = createCabinView(scene, C);
        const box = (open) => {
            view.update({ x: 0, y: 1.6, z: -4 }, { open });
            scene.updateMatrixWorld(true);
            return new THREE.Box3().setFromObject(view.door);
        };
        const shut = box(0);
        expect(shut.min.x).toBeLessThan(-cabin.door.half + 0.01);
        expect(shut.max.x).toBeGreaterThan(cabin.door.half - 0.01);
        expect(shut.max.y).toBeGreaterThan(cabin.door.high - 0.01);
        const open = box(1);
        // (Nobody has to walk through it, and it is in the room.)
        expect(open.max.x).toBeLessThan(-W.me.body);
        expect(open.min.z).toBeGreaterThan(cabin.front);
        expect(open.min.x).toBeGreaterThan(-cabin.half);
        expect(doorArrays(cabin).position.every(Number.isFinite)).toBe(true);
    });

    test('a window is a hole in the wall with a light in it, one for each there is', () => {
        const panes = paneArrays(cabin);
        expect(panes.position.length / 9).toBe(cabin.panes.length * 2);
        expect(leftOf([0, 10], [[2, 4], [6, 12]])).toEqual([[0, 2], [4, 6]]);
        expect(leftOf([0, 10], [])).toEqual([[0, 10]]);
        expect(leftOf([0, 10], [[-1, 11]])).toEqual([]);
        expect(LOOK.colors.pane).toBeGreaterThan(0);
    });
});

describe('THE LIGHT IN ITS DOORWAY, which is how anybody gets home', () => {
    const from = (x, z) => beaconAt({ x, z }, cabin);

    test('IT IS THERE FROM THE FIFTH LANTERN OF EVERY ROUTE, and all the way to where the door itself can be seen', () => {
        for (const places of [...W.trip.right, ...W.trip.left]) {
            const trip = { ...K.firstTrip(W), places };
            const walk = K.createWalk(woods, C, { from: 5, trip });
            const { me } = walk;
            expect(from(me.x, me.z)).toBeGreaterThan(0.35);
            // Nearer it is never gone before the fog lets the door be seen.
            for (let k = 0; k < 1; k += 0.05) {
                const at = { x: me.x + (C.home.x - me.x) * k, z: me.z + (C.home.z - me.z) * k };
                const off = flat(at, C.home);
                if (off > C.night.fog.far - 2) expect(from(at.x, at.z)).toBeGreaterThan(0.2);
            }
        }
    });

    test('it goes as the door comes out of the fog, there is none from behind the house or in it, and none with the door shut', () => {
        expect(from(0, -20)).toBe(1);
        expect(from(0, cabin.front - BEACON.gone)).toBeCloseTo(0, 1);
        for (const [x, z] of [[0, 3], [0, 20], [15, 4], [-15, 1]]) expect(from(x, z)).toBe(0);
        expect(beaconAt({ x: 0, z: -20 }, cabin, 0)).toBe(0);
        const view = createCabinView(new THREE.Scene(), C);
        view.update({ x: 0, y: 1.6, z: -20 }, { open: 1 });
        expect([view.glow.visible, view.group.visible]).toEqual([true, false]);
        view.update({ x: 0, y: 1.6, z: -20 }, { open: 0 });
        expect(view.glow.visible).toBe(false);
    });

    test('the house is drawn when it is near enough to be seen and not otherwise, and asks a flashlight for shadows only from outside of it', () => {
        const view = createCabinView(new THREE.Scene(), C);
        expect(view.update({ x: 0, y: 1.6, z: -9 })).toBe(true);
        expect([view.house.castShadow, view.door.castShadow]).toEqual([true, true]);
        expect(view.update({ x: 0, y: 1.6, z: 2 })).toBe(true);
        expect(view.house.castShadow).toBe(false);
        // (Seen from a tree, with whoever has the light in the room, it does.)
        view.update({ x: 0, y: 3, z: -9 }, { from: { x: 0, z: 2 } });
        expect(view.house.castShadow).toBe(true);
        expect(view.update({ x: 20, y: 1.6, z: -30 })).toBe(false);
        expect(view.house.castShadow).toBe(false);
    });
});

describe('what it sounds like', () => {
    const under = (samples, hz) => {
        const k = 1 - Math.exp(-2 * Math.PI * hz / RATE);
        let [low, some, all] = [0, 0, 0];
        for (const v of samples) { low += (v - low) * k; some += low * low; all += v * v; }
        return some / all;
    };

    test('A BOOT ON BOARDS IS NOT ONE ON LEAVES: it is lower, it is over sooner, and no two are the same', () => {
        const takes = Array.from({ length: BOARDS.takes }, (_, take) => boardstep(5, take));
        for (const one of takes) {
            expect(one.every(Number.isFinite)).toBe(true);
            expect(loudest(one)).toBeCloseTo(1, 1);
            expect(Math.abs(one[one.length - 1])).toBeLessThan(0.02);
            expect(under(one, 400)).toBeGreaterThan(under(footfall(5, 0, FEET.mine), 400) + 0.1);
        }
        expect(new Set(takes.map((one) => one.slice(200, 260).join())).size).toBe(BOARDS.takes);
        expect(boardstep(5, 2)).toEqual(boardstep(5, 2));
    });

    test('the door is a loud thing, the latch is after it, and somebody going by the light is not a scare', () => {
        const { slam, loom, boards } = CABIN_VOICES;
        expect(slam.loud).toBe(true);
        expect(Math.max(...slam.layers.map(({ at = 0 }) => at))).toBeGreaterThan(0.2);
        expect(loom.loud).toBe(undefined);
        // (It comes up, and does not begin.)
        for (const layer of loom.layers) expect(layer.attack).toBeGreaterThan(0.5);
        expect(boards.layers).toHaveLength(1);
        for (const name of Object.keys(CABIN_VOICES)) expect(C.sound.voices[name]).toEqual(CABIN_VOICES[name]);
    });
});
