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
const { isLand } = await import('../www/titan/js/world.js');
const { createTitan, stepTitan, poseOf } = await import('../www/titan/js/titans.js');
const { framesOf } = await import('../www/titan/js/rig.js');
const { shapesOf, cornersOf } = await import('../www/titan/js/zones.js');
const { iconPoint } = await import('../www/titan/js/pickups.js');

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
        expect(imports.sort()).toEqual(['../../shared/js/crowd-1.0.0.min.js', './effects.min.js', './landmarkview.min.js', './soldiers.min.js']);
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
        // Chest deep and no deeper: there is a soldier to see.
        expect(T.depth).toBeGreaterThan(0.6);
        expect(T.depth).toBeLessThan(1.2);
    });

    test('they face the field: every soldier looks away from the seat and toward the city', () => {
        for (const spot of spots) {
            // A figure faces +z until it is turned.
            const facing = [Math.sin(spot.ry), Math.cos(spot.ry)];
            expect(facing[1]).toBeLessThan(-0.85);
        }
    });

    test('THE TRENCH LEAVES ALONE WHAT IS ALREADY THERE: each neighboring gun inside its own sandbags', () => {
        const strips = S.trenchStrips(SOLDIERS);
        expect(strips).toHaveLength(T.runs.length);
        const G = CONFIG.ambient.guns;
        for (const [from, to] of T.runs) {
            expect(to).toBeGreaterThan(from);
            for (const gun of G.spots) expect(gun.x < from - G.ring - 1 || gun.x > to + G.ring + 1).toBe(true);
            // And it is on the berm, behind its lip.
            expect(Math.max(Math.abs(from), Math.abs(to))).toBeLessThan(ridge.width / 2 - 5);
        }
        for (const strip of strips) {
            expect(strip.z).toBe(T.z);
            expect(strip.length).toBe(T.width);
            expect(strip.z - strip.length / 2 - T.bag[2]).toBeGreaterThan(ridge.front);
        }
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
        const moment = S.momentOf({ time: 3, titans: [{ living: true, range: 300 }] }, SOLDIERS);
        for (const spot of ahead) expect(S.stanceOf(spot, moment, SOLDIERS).pose).toBe('aim');
    });

    test('a row of sandbags lies along the trench\'s forward edge, on the berm\'s top, in front of every stretch', () => {
        const bags = S.trenchBags(SOLDIERS, ridge.top);
        expect(bags.length).toBeGreaterThan(50);
        for (const bag of bags) {
            expect(T.runs.some(([from, to]) => bag.x > from - 0.2 && bag.x < to + 0.9)).toBe(true);
            // Between the soldiers and the field.
            expect(bag.z).toBeLessThan(T.z - T.width / 2);
            expect(bag.z).toBeGreaterThan(ridge.front + T.bag[2] / 2 - 0.05);
            expect(bag.y).toBeGreaterThanOrEqual(ridge.top + T.bag[1] / 2 - 1e-9);
            expect(bag.y).toBeLessThanOrEqual(ridge.top + T.bag[1] * 1.5 + 1e-9);
        }
        for (const [from, to] of T.runs) {
            const own = bags.filter((bag) => bag.x > from && bag.x < to && bag.y < ridge.top + T.bag[1]);
            expect(own.length).toBe(Math.floor((to - from) / T.bag[0]));
        }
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
    // A soldier at the top of a cheer, from the soles: the rifle held
    // overhead, its far end up, at the top of a jump.
    const up = SOLDIERS.rifle.up;
    const TALLEST = up.at[1] + Math.sin(up.pitch) * SOLDIERS.rifle.size[2] / 2 + SOLDIERS.brace.sink + 0.05;
    const column = (x, y, z, half, tall) => {
        const out = [];
        for (const dx of [-half, half]) for (const dz of [-half, half]) for (const dy of [0, tall]) out.push([x + dx, y + dy, z + dz]);
        return out;
    };
    const top = CONFIG.world.ridge.top;
    const T = SOLDIERS.trench;
    const cover = [
        ...spots.map((spot) => ({ name: `a soldier (${spot.group}) at x ${spot.x.toFixed(0)}`, seen: seenAs(column(spot.x, spot.y, spot.z, 0.75, TALLEST)) })),
        ...S.trenchBags(SOLDIERS, top).map((bag) => ({ name: 'a sandbag of the trench', seen: seenAs(column(bag.x, bag.y - T.bag[1] / 2, bag.z, 0.8, T.bag[1])) })),
        ...CONFIG.world.trucks.filter((truck) => truck.y).map((truck) => ({ name: 'a truck on the berm', seen: seenAs(column(truck.x, truck.y, truck.z, CONFIG.world.truck.length / 2, CONFIG.world.truck.height + 1)) }))
    ];

    /** A titan of a kind standing at the line in a lane. */
    function standing(entry) {
        const titan = createTitan(1, entry, CONFIG, CONFIG.difficulty.medium, { risen: true });
        for (let step = 0; step < 6000 && titan.state === 'walking'; step++) stepTitan(titan, 1 / 8, CONFIG, []);
        return titan;
    }

    test('the top of a cheer is what the config\'s rifle and jump make it: a little under three meters from the soles', () => {
        expect(TALLEST).toBeGreaterThan(2.6);
        expect(TALLEST).toBeLessThan(3.0);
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

    test('THE TRENCH IS WHY: the same soldiers standing on the berm, and not in it, would cover knees', () => {
        const titan = standing({ kind: 'walker', lane: 2 });
        const placed = poseOf(titan, CONFIG);
        const frames = framesOf(titan.build, placed.pose, placed.place);
        const knees = shapesOf(titan.build).filter((one) => one.zone === 'knee').map((shape) => seenAs(cornersOf(frames[shape.bone], shape)));
        const covers = (y) => spots.filter((spot) => spot.group === 'trench')
            .filter((spot) => knees.some((knee) => overlap(seenAs(column(spot.x, y, spot.z, 0.75, TALLEST)), knee))).length;
        expect(covers(top)).toBeGreaterThan(0);
        expect(covers(top - T.depth)).toBe(0);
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
        expect(moment([{ living: true, range: SOLDIERS.aimFrom + 1 }]).aiming).toBe(false);
        expect(moment([{ living: true, range: SOLDIERS.aimFrom }]).aiming).toBe(true);
        expect(moment([{ living: false, range: 100 }]).aiming).toBe(false);
        expect(moment([{ living: false, range: 100 }, { living: true, range: 300 }]).aiming).toBe(true);
        expect(S.stanceOf(one, still, SOLDIERS)).toEqual({ pose: 'down', hop: 0, lean: 0 });
        expect(S.stanceOf(one, { ...still, aiming: true }, SOLDIERS)).toEqual({ pose: 'aim', hop: 0, lean: 0 });
        // With nothing said of when, nobody has ducked or cheered.
        expect(S.momentOf({ time: 0 }, SOLDIERS)).toEqual({ time: 0, aiming: false, braceAt: -Infinity, cheerAt: -Infinity });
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
            // Ducked, they keep the stance they were in.
            expect(stance.pose).toBe('aim');
            lowest = Math.min(lowest, stance.hop);
        }
        expect(lowest).toBeGreaterThanOrEqual(-1);
        expect(lowest).toBeLessThan(-0.9);
        // Not everyone at the same instant.
        const late = spots.find((spot) => spot.phase > 0.8);
        expect(S.stanceOf(late, { ...still, braceAt: still.time - 0.01 }, SOLDIERS).hop).toBe(0);
    });

    test('A TITAN FALLING HAS THEM CHEER: arms up and off the ground, for as long as the config says, landing before it ends, and it outranks a duck', () => {
        const at = (seconds, more = {}) => S.stanceOf(one, { ...still, cheerAt: still.time - seconds - one.phase * 0.5, ...more }, SOLDIERS);
        const C = SOLDIERS.cheer.seconds;
        let highest = 0;
        for (let seconds = 0.01; seconds < C; seconds += C / 60) {
            const stance = at(seconds);
            expect(stance.pose).toBe('up');
            expect(stance.hop).toBeGreaterThanOrEqual(0);
            expect(stance.hop).toBeLessThanOrEqual(1);
            expect(Math.abs(stance.lean)).toBeLessThan(0.07);
            highest = Math.max(highest, stance.hop);
        }
        expect(highest).toBeGreaterThan(0.9);
        // Nobody stops in the air: on the ground as it ends.
        expect(at(C - 0.001).hop).toBeLessThan(0.01);
        expect(at(C + 0.01).pose).toBe('down');
        // A foot coming down in the middle of a cheer does not end it.
        expect(at(1, { braceAt: still.time - 0.1 }).pose).toBe('up');
        expect(at(1, { braceAt: still.time - 0.1 }).hop).toBeGreaterThanOrEqual(0);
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
        expect(S.firedAgo(one, { ...aiming, cheerAt: aiming.time - one.phase * 0.5 - 1 }, SOLDIERS)).toBeNull();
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

describe('the rifle', () => {
    test('it is held in front when aiming, at the side at ease and overhead in a cheer, and it goes down with a duck', () => {
        const one = { x: 10, y: 5, z: -20, ry: Math.PI };
        const hold = (pose, hop = 0) => S.rifleAt(one, { pose, hop, lean: 0 }, SOLDIERS);
        const aim = hold('aim');
        // Facing -z: half a meter and more in front is further down the field.
        expect(aim.at[2]).toBeCloseTo(-20 - SOLDIERS.rifle.aim.at[2], 9);
        expect(aim.at[1]).toBeCloseTo(5 + SOLDIERS.rifle.aim.at[1], 9);
        expect(aim.at[0]).toBeCloseTo(10 - SOLDIERS.rifle.aim.at[0], 9);
        expect(aim.pitch).toBeGreaterThan(0);
        expect(hold('down').at[1]).toBeLessThan(aim.at[1] - 0.3);
        expect(hold('up').at[1]).toBeGreaterThan(aim.at[1] + 0.4);
        expect(hold('aim', -1).at[1]).toBeCloseTo(aim.at[1] - SOLDIERS.brace.sink, 9);
        // A stance nobody named is the rifle at the side.
        expect(hold('wave')).toEqual(hold('down'));
    });

    test('its muzzle is its far end: down the field from the soldier and, aimed, a little raised', () => {
        const one = { x: 0, y: 0, z: -30, ry: Math.PI };
        const rifle = S.rifleAt(one, { pose: 'aim', hop: 0, lean: 0 }, SOLDIERS);
        const muzzle = S.muzzleOf(rifle, SOLDIERS);
        expect(Math.hypot(...muzzle.map((v, i) => v - rifle.at[i]))).toBeCloseTo(SOLDIERS.rifle.size[2] / 2, 9);
        expect(muzzle[2]).toBeLessThan(rifle.at[2]);
        expect(muzzle[1]).toBeGreaterThan(rifle.at[1]);
        // Turned a quarter, it points along x.
        const side = S.muzzleOf(S.rifleAt({ ...one, ry: Math.PI / 2 }, { pose: 'aim', hop: 0, lean: 0 }, SOLDIERS), SOLDIERS);
        expect(side[0]).toBeGreaterThan(0.5);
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
    const near = [{ living: true, range: 300 }];

    test('THE SHARED CROWD PART DRAWS THEM: every soldier a member, in a dozen or so instanced pieces, a rifle and a flash each', () => {
        expect(view.state().ready).toBe(true);
        expect(view.state().soldiers).toBe(spots.length);
        expect(view.rifles.count).toBe(spots.length);
        expect(view.flashes.count).toBe(spots.length);
        expect(view.bags.count).toBe(S.trenchBags(SOLDIERS, CONFIG.world.ridge.top).length);
        expect(view.trench.count).toBe(SOLDIERS.trench.runs.length);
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

    test('A RIFLE IS IN ITS SOLDIER\'S HANDS in every stance: its middle within a forearm of where the figure\'s own hands are', () => {
        const hands = view.crowd.parts.hands;
        for (const pose of ['down', 'aim', 'up']) {
            const hold = SOLDIERS.rifle[pose].at;
            const nearest = Math.min(...hands[pose].map((hand) => Math.hypot(hand[0] - hold[0], hand[1] - hold[1], hand[2] - hold[2])));
            expect([pose, nearest < 0.3]).toEqual([pose, true]);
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
        // The trench is dark ground laid on the berm's top, and a hair nearer.
        expect(view.trench.material.fog).toBe(true);
        expect(view.trench.material.polygonOffset).toBe(true);
        const laid = new THREE.Box3().setFromObject(view.trench);
        expect(laid.min.y).toBeGreaterThanOrEqual(CONFIG.world.ridge.top);
        expect(laid.max.y).toBeLessThan(CONFIG.world.ridge.top + 0.1);
    });

    test('a foot coming down near ducks them and one far off does not, a titan falling has them cheer, and a new run forgets both', () => {
        view.reset();
        view.sync({ time: 50, titans: near, steps: [{ x: 0, z: -SOLDIERS.brace.range - 50 }] });
        expect(view.state().braced).toBe(false);
        const stood = placeOf(view.rifles, 0).y;
        view.sync({ time: 51, titans: near, steps: [{ x: 20, z: -100 }] });
        expect(view.state().braced).toBe(true);
        // At the bottom of this soldier's own duck, which starts a moment
        // after the footfall.
        view.sync({ time: 51 + spots[0].phase * 0.12 + SOLDIERS.brace.seconds * 0.25, titans: near });
        expect(placeOf(view.rifles, 0).y).toBeCloseTo(stood - SOLDIERS.brace.sink, 3);
        view.sync({ time: 51 + SOLDIERS.brace.seconds + 0.3, titans: near });
        expect(view.state().braced).toBe(false);
        expect(placeOf(view.rifles, 0).y).toBeCloseTo(stood, 5);

        view.sync({ time: 60, titans: near, fell: true });
        expect(view.state().cheering).toBe(true);
        view.sync({ time: 61, titans: near });
        // Rifles overhead, and nobody firing.
        expect(placeOf(view.rifles, 0).y).toBeGreaterThan(stood + 0.4);
        expect(view.state().firing).toBe(0);
        view.sync({ time: 60 + SOLDIERS.cheer.seconds + 1, titans: near });
        expect(view.state().cheering).toBe(false);

        view.sync({ time: 70, titans: near, fell: true, steps: [{ x: 0, z: -50 }] });
        view.reset();
        expect(view.state()).toMatchObject({ aiming: false, firing: 0, braced: false, cheering: false });
    });
});
