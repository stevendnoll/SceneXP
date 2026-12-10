// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The visitor's own avatar in the line (www/titan/js/cameo.js and
 * cameoview.js, TASKS T12).
 *
 * Steve, 2026-11-27: "just putting the avatar in the center of the line of
 * NPC soldiers would be good enough for now". So it stands in the trench in
 * one soldier's place, and is a soldier of the line: it aims, fires, ducks
 * and reacts when they do, and decides nothing.
 *
 * WHAT IS HELD HERE:
 *
 *   - where it stands: in the trench, in front of the gun and inside the
 *     narrowest screen, off the crosshair, drawn on a phone, never lost;
 *   - that it turns to the gun to wave at the start of a run and is round
 *     again BEFORE THE FIRST TITAN IS OUT on every difficulty (the line
 *     opens fire then, and a figure facing the seat would be aiming at it),
 *     and that it faces the gun to celebrate before the win's camera pulls
 *     out behind it;
 *   - on real three, for avatars of every kind of build, both hands and the
 *     tallest hat: the rifle is in ITS OWN FISTS as drawn, the aim's fists
 *     meet as the soldiers' do, it stands on the trench's floor, it faces
 *     the seat when it turns, and nothing of it rises over a titan's knee or
 *     a weapon's icon (the margin titan-soldiers holds for the trench);
 *   - and through the line's own view: one soldier fewer, the avatar in that
 *     place, and the line as it always was without one.
 */
import { readFile } from 'node:fs/promises';
import { loadRealThree } from './helpers/real-three.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const S = await import('../www/titan/js/soldiers.js');
const K = await import('../www/titan/js/cameo.js');
const { createSim } = await import('../www/titan/js/sim.js');
const { jointsOf, framesOf } = await import('../www/titan/js/rig.js');
const { paceAt } = await import('../www/titan/js/finale.js');
const { createTitan, stepTitan, poseOf } = await import('../www/titan/js/titans.js');
const { shapesOf, cornersOf } = await import('../www/titan/js/zones.js');
const { iconPoint } = await import('../www/titan/js/pickups.js');

const SOLDIERS = CONFIG.world.soldiers;
const C = SOLDIERS.cameo;
const EYE = [0, CONFIG.seat.eyeHeight, 0];
const spots = S.soldierSpots(CONFIG);
const own = K.cameoSpot(spots, SOLDIERS);
const DEG = Math.PI / 180;
const moment = (extra = {}) => ({ time: 50, aiming: false, braceAt: -Infinity, cheerAt: -Infinity, won: false, greet: false, calm: false, ...extra });

describe('it decides nothing', () => {
    test('cameo.js is pure: no THREE, no chance, no clock, and nothing but soldiers.js', async () => {
        const source = await readFile(new URL('../www/titan/js/cameo.js', import.meta.url), 'utf8');
        const imports = [...source.matchAll(/from '([^']+)'/g)].map((match) => match[1]);
        expect(imports).toEqual(['./soldiers.min.js']);
        expect(source).not.toMatch(/\bTHREE\b\./);
        expect(source).not.toMatch(/Math\.random|Date\.now|performance\./);
    });

    test('the view is loaded only when an avatar is saved: main.js imports it with import() and never statically, and nothing preloads it', async () => {
        const main = await readFile(new URL('../www/titan/js/main.js', import.meta.url), 'utf8');
        expect(main).toMatch(/await import\('\.\/cameoview\.min\.js'\)/);
        expect(main).not.toMatch(/^import .*cameoview/m);
        const html = await readFile(new URL('../www/titan/index.html', import.meta.url), 'utf8');
        expect(html).not.toMatch(/href="[^"]*(cameoview|hands-1\.0\.0|avatar-[a-z]+-1\.0\.0|avatar-1\.0\.0)/);
        // Nothing of the line's own imports it, or the avatar's modules.
        for (const file of ['soldierview.js', 'cameo.js']) {
            const source = await readFile(new URL(`../www/titan/js/${file}`, import.meta.url), 'utf8');
            expect(source).not.toMatch(/from '[^']*(cameoview|avatar-)/);
        }
    });
});

describe('where it stands', () => {
    test('IN THE TRENCH, IN ONE SOLDIER\'S PLACE: the soldier nearest `near`, the same place, phase and pace, square to the field', () => {
        expect(own.of.group).toBe('trench');
        const trench = spots.filter((spot) => spot.group === 'trench');
        for (const spot of trench) expect(Math.abs(spot.x - C.near)).toBeGreaterThanOrEqual(Math.abs(own.of.x - C.near));
        expect(own.spot).toMatchObject({ x: own.of.x, y: own.of.y, z: own.of.z, phase: own.of.phase, pace: own.of.pace, ry: Math.PI });
        // The same answer from a phone's thinned list.
        const phone = spots.filter((spot) => spot.group === 'trench' && Math.abs(spot.x) <= SOLDIERS.phoneWithin);
        expect(K.sameSpot(K.cameoSpot(phone, SOLDIERS).of, own.of)).toBe(true);
        expect(K.cameoSpot([], SOLDIERS)).toBeNull();
    });

    test('IN FRONT OF THE GUN, ON EVERY SCREEN, OFF THE CROSSHAIR: inside the narrowest frame\'s half width, and to one side of dead ahead', () => {
        const bearing = Math.atan2(own.spot.x, -own.spot.z);
        expect(Math.abs(bearing)).toBeLessThan((CONFIG.lens.minAcross / 2) * DEG * 0.7);
        expect(Math.abs(bearing)).toBeGreaterThan(4 * DEG);
        // Just left of the barrel, as the briefing says.
        expect(own.spot.x).toBeLessThan(0);
        expect(Math.hypot(own.spot.x, own.spot.z)).toBeLessThan(12);
    });

    test('NEVER LOST: the line\'s losses never take it, at the most they ever take', () => {
        const most = Math.max(...CONFIG.ambient.losses.soldiers);
        expect(S.standing(own.spot, most)).toBe(true);
        expect(S.standing(own.spot, 1)).toBe(true);
        // While the soldier it stands in for would have gone.
        expect(S.standing(own.of, 1)).toBe(false);
    });

    test('it turns the short way round, from square to the field to square to the gun', () => {
        expect(K.turnAt(own.spot, 0)).toBe(own.spot.ry);
        const facing = (ry) => [Math.sin(ry), Math.cos(ry)];
        const [fx, fz] = facing(K.turnAt(own.spot, 1));
        const toSeat = [-own.spot.x, -own.spot.z];
        const n = Math.hypot(...toSeat);
        expect(fx * toSeat[0] / n + fz * toSeat[1] / n).toBeCloseTo(1, 9);
        expect(Math.abs(K.turnAt(own.spot, 1) - own.spot.ry)).toBeLessThanOrEqual(Math.PI);
        // Halfway, it is side on.
        const [hx, hz] = facing(K.turnAt(own.spot, 0.5));
        expect(Math.abs(hx * toSeat[0] / n + hz * toSeat[1] / n)).toBeLessThan(0.1);
    });
});

describe('it is a soldier of the line', () => {
    test('OUTSIDE ITS TWO MOMENTS IT STANDS AS ITS SOLDIER WOULD: at ease, aiming, ducking, a fall\'s reaction, all the line\'s own', () => {
        const near = [{ living: true, out: true, range: 300 }];
        let compared = 0;
        for (let time = 20; time < 60; time += 0.05) {
            const line = S.momentOf({ time, titans: time > 30 ? near : [], braceAt: 40, cheerAt: 50 }, SOLDIERS);
            const ours = K.cameoStance(own.spot, { ...line, greet: true, calm: false }, SOLDIERS);
            const theirs = S.stanceOf(own.spot, line, SOLDIERS);
            expect([time, ours.pose, ours.hop, ours.face]).toEqual([time, theirs.pose, theirs.hop, 0]);
            compared += 1;
        }
        expect(compared).toBeGreaterThan(700);
    });

    test('it fires as its soldier would, and only square to the field and aiming', () => {
        const near = [{ living: true, out: true, range: 300 }];
        let lit = 0;
        for (let time = 30; time < 36; time += 1 / 60) {
            const line = S.momentOf({ time, titans: near }, SOLDIERS);
            const stance = K.cameoStance(own.spot, line, SOLDIERS);
            const flash = K.cameoFlashing(own.spot, stance, line, SOLDIERS);
            expect(flash).toBe(S.flashing(own.spot, line, SOLDIERS));
            if (flash) lit += 1;
        }
        expect(lit).toBeGreaterThan(3);
        // Turned, or ducking, or at ease, never.
        const line = S.momentOf({ time: 31, titans: near }, SOLDIERS);
        expect(K.cameoFlashing(own.spot, { pose: 'aim', hop: 0, face: 0.4 }, line, SOLDIERS)).toBe(false);
        expect(K.cameoFlashing(own.spot, { pose: 'aim', hop: -0.5, face: 0 }, line, SOLDIERS)).toBe(false);
        expect(K.cameoFlashing(own.spot, { pose: 'down', hop: 0, face: 0 }, line, SOLDIERS)).toBe(false);
    });
});

describe('THE GREETING, at the start of a run', () => {
    const at = (time, extra = {}) => K.cameoStance(own.spot, moment({ time, greet: true, ...extra }), SOLDIERS);

    test('it turns to the gun, waves with its leading hand, and turns back, smoothly, in that order', () => {
        const G = C.greet;
        expect(at(G.at - 0.01)).toMatchObject({ face: 0, wave: null });
        const faces = [];
        let waved = 0;
        for (let t = G.at; t <= K.greetingEnds(C) + 0.1; t += 1 / 60) {
            const stance = at(t);
            faces.push(stance.face);
            if (stance.wave !== null) {
                waved += 1;
                expect(stance.face).toBe(1);
                expect(stance.pose).toBe('wave');
            }
        }
        expect(waved).toBeGreaterThan(G.wave * 60 - 2);
        // Up to 1, held, and back to 0, never jumping more than a frame's share.
        expect(Math.max(...faces)).toBe(1);
        expect(faces[faces.length - 1]).toBe(0);
        for (let i = 1; i < faces.length; i++) expect(Math.abs(faces[i] - faces[i - 1])).toBeLessThan(0.08);
        expect(K.greetingEnds(C)).toBeCloseTo(G.at + G.turn * 2 + G.wave, 9);
    });

    test('only while a run is on, and not under calmer effects (the avatar\'s own wave is not played under reduced motion)', () => {
        const t = C.greet.at + C.greet.turn + 0.5;
        expect(at(t).pose).toBe('wave');
        expect(at(t, { greet: false })).toMatchObject({ pose: 'down', face: 0, wave: null });
        expect(at(t, { calm: true })).toMatchObject({ pose: 'down', face: 0, wave: null });
    });

    test('IT IS ROUND AGAIN BEFORE THE FIRST TITAN IS OUT, on every difficulty, with a margin: the line opens fire then', () => {
        for (const level of ['easy', 'medium', 'hard', 'chaos']) {
            const sim = createSim(CONFIG, level);
            let first = null;
            for (let i = 0; i < 30 * CONFIG.sim.hz && first === null; i++) {
                sim.step({});
                for (const titan of sim.state.titans) {
                    const placed = sim.placed(titan);
                    if (jointsOf(titan.build, placed.pose, placed.place).headTop[1] > CONFIG.line.outAbove) first = sim.state.time;
                }
            }
            expect([level, first !== null]).toEqual([level, true]);
            expect([level, first - K.greetingEnds(C) >= 0.2]).toEqual([level, true]);
        }
    });

    test('THE WAVE IS THE AVATAR\'S OWN: the same arm as avatar-figure\'s wave once it is up, from the same rest', async () => {
        const THREE = await loadRealThree();
        globalThis.THREE = THREE;
        try {
            const F = await import('../www/shared/js/avatar-figure-1.0.0.js');
            expect(C.rest).toEqual({ ...F.REST });
            expect(C.waveArm.twist).toBe(F.WAVE_TWIST);
            for (const t of [0.6, 0.8, 1.0, 1.1]) {
                for (const hand of ['right', 'left']) {
                    const theirs = F.poseFor('wave', t, hand)[hand];
                    const ours = K.waveArm(t, C.greet.wave, C);
                    for (const key of ['z', 'x', 'fore', 'twist']) expect([t, hand, key, ours[key]]).toEqual([t, hand, key, expect.closeTo(theirs[key], 9)]);
                }
            }
            // At its ends it is at rest.
            expect(K.waveArm(0, C.greet.wave, C)).toEqual({ ...C.rest });
            const end = K.waveArm(C.greet.wave, C.greet.wave, C);
            for (const key of ['z', 'x', 'fore', 'twist']) expect(end[key]).toBeCloseTo(C.rest[key], 9);
        } finally {
            delete globalThis.THREE;
        }
    });

    test('it waves with its leading hand and carries the rifle in the other', () => {
        expect(K.handsOf('right')).toEqual({ lead: 'right', carry: 'left' });
        expect(K.handsOf('left')).toEqual({ lead: 'left', carry: 'right' });
        expect(K.handsOf(undefined)).toEqual({ lead: 'right', carry: 'left' });
    });
});

describe('THE WIN: it turns round to the gun and celebrates', () => {
    const W = C.won;
    const at = (since) => K.cameoStance(own.spot, moment({ time: 100 + since, cheerAt: 100, won: true }), SOLDIERS);

    test('first with the line, then round to face the gun, pumping the rifle overhead, then easy, still facing it', () => {
        expect(at(W.at - 0.1).face).toBe(0);
        expect(at(W.at + W.turn).face).toBe(1);
        const pumped = new Set();
        for (let t = W.at + W.turn; t < W.at + W.turn + W.seconds; t += 0.05) {
            const stance = at(t);
            expect(stance.face).toBe(1);
            pumped.add(stance.pose);
        }
        expect([...pumped].sort()).toEqual(['hold', 'holdLow']);
        expect(at(W.at + W.turn + W.seconds + 1)).toMatchObject({ pose: 'down', face: 1 });
        expect(at(W.at + W.turn + W.seconds + 60)).toMatchObject({ pose: 'down', face: 1 });
        // A lost run is never celebrated.
        expect(K.cameoStance(own.spot, moment({ time: 105, cheerAt: 100, won: false }), SOLDIERS).face).toBe(0);
    });

    test('IT FACES THE GUN BEFORE THE WIN\'S CAMERA PULLS OUT behind it, the world\'s slow motion counted', () => {
        const F = CONFIG.finale.won;
        // The world's seconds at the ending's seconds: the ending's pace.
        let world = 0;
        let turned = null;
        for (let t = 0; t < F.card && turned === null; t += 1 / 120) {
            world += paceAt(t, F.pace) / 120;
            if (at(world).face === 1) turned = t;
        }
        expect(turned).not.toBeNull();
        expect(turned).toBeLessThan(F.keys[0].t - 1);
    });
});

describe('the rifle, laid from two hands', () => {
    const hands = { right: [-0.1, 1.3, 0.5], left: [0.1, 1.3, 0.5] };

    test('aiming it runs forward from between them, tipped up, and turns with the figure', () => {
        const rifle = K.rifleFrom(hands, 'aim', 0, SOLDIERS);
        expect(rifle.axis[2]).toBeGreaterThan(0.95);
        expect(rifle.axis[1]).toBeCloseTo(Math.sin(SOLDIERS.rifle.aim.pitch), 9);
        expect(rifle.at[0]).toBeCloseTo(0, 9);
        expect(K.rifleFrom(hands, 'aim', Math.PI / 2, SOLDIERS).axis[0]).toBeGreaterThan(0.95);
        expect(Math.hypot(...rifle.ends[0].map((v, i) => v - rifle.ends[1][i]))).toBeCloseTo(SOLDIERS.rifle.size[2], 9);
    });

    test('overhead or at the chest it runs from hand to hand; at ease it hangs forward and down from the carrying hand', () => {
        const held = K.rifleFrom(hands, 'hold', 0, SOLDIERS);
        expect(held.axis).toEqual([1, 0, 0]);
        expect(held.at).toEqual([0, 1.3, 0.5]);
        const easy = K.rifleFrom(hands, 'down', 0, SOLDIERS, 'left');
        expect(easy.axis[1]).toBeLessThan(0);
        const back = easy.at.map((v, i) => v - easy.axis[i] * SOLDIERS.rifle.down.along);
        expect(back).toEqual(hands.left.map((v) => expect.closeTo(v, 9)));
        // A wave carries it the same way.
        expect(K.rifleFrom(hands, 'wave', 0, SOLDIERS, 'right')).toEqual(K.rifleFrom(hands, 'down', 0, SOLDIERS, 'right'));
    });
});

describe('AS DRAWN, on real three.js, for avatars of every kind', () => {
    let THREE;
    let A;
    let createAvatar;
    let asCameo;
    let createCameoView;
    let createSoldierView;
    beforeAll(async () => {
        THREE = await loadRealThree();
        globalThis.THREE = THREE;
        A = await import('../www/shared/js/avatar-1.0.0.min.js');
        ({ createAvatar } = await import('../www/shared/js/avatar-figure-1.0.0.min.js'));
        ({ asCameo } = await import('../www/shared/js/cameo-1.0.0.min.js'));
        ({ createCameoView } = await import('../www/titan/js/cameoview.js'));
        ({ createSoldierView } = await import('../www/titan/js/soldierview.js'));
    });
    afterAll(() => { delete globalThis.THREE; });

    const LOOKS = {
        'the default': {},
        'broad and buff, the largest hands': { build: 'broad', muscles: 'buff', handSize: 'xl' },
        'slim, small hands, left-handed': { build: 'slim', handSize: 'small', handedness: 'left' },
        'round, on platforms, in a top hat': { build: 'round', shoes: 'platforms', hat: 'topHat' },
        'curvy in heels and a chef\'s hat, long hair': { build: 'curvy', shoes: 'heels', hat: 'chef', length: 'long' },
        'full, athletic, a cowboy hat, left-handed': { build: 'full', muscles: 'athletic', hat: 'cowboy', handedness: 'left' }
    };
    const figureOf = (look) => asCameo(createAvatar({ ...A.DEFAULT_AVATAR, ...look }, { role: 'customer' }));
    const build = (look) => {
        const parent = new THREE.Group();
        const view = createCameoView(parent, CONFIG, figureOf(look), own.spot);
        return { parent, view };
    };
    const POSES = {
        down: moment({ time: 50 }),
        aim: moment({ time: 50, aiming: true }),
        wave: moment({ time: C.greet.at + C.greet.turn + 0.6, greet: true }),
        hold: null,
        holdLow: null
    };
    // The win's pump: overhead, then at the chest.
    const pumpAt = (pose) => {
        const W = C.won;
        for (let t = W.at + W.turn; t < W.at + W.turn + W.seconds; t += 0.05) {
            const m = moment({ time: 100 + t, cheerAt: 100, won: true });
            if (K.cameoStance(own.spot, m, SOLDIERS).pose === pose) return m;
        }
        return null;
    };
    POSES.hold = pumpAt('hold');
    POSES.holdLow = pumpAt('holdLow');

    /** How far a point is from the rifle as laid. */
    const offRifle = (rifle, point) => {
        const line = new THREE.Line3(new THREE.Vector3(...rifle.ends[0]), new THREE.Vector3(...rifle.ends[1]));
        const p = new THREE.Vector3(...point);
        return line.closestPointToPoint(p, true, new THREE.Vector3()).distanceTo(p);
    };

    test.each(Object.keys(LOOKS))('THE RIFLE IS IN ITS OWN FISTS, in every stance: %s', (name) => {
        const { view } = build(LOOKS[name]);
        expect(view.state().hands).toBe(true);
        const { carry } = K.handsOf(LOOKS[name].handedness);
        for (const [pose, m] of Object.entries(POSES)) {
            expect([name, pose, m !== null]).toEqual([name, pose, true]);
            view.reset();
            view.sync(m);
            expect([name, pose, view.state().pose]).toEqual([name, pose, pose]);
            const rifle = view.rifleNow();
            const grips = view.grips();
            // The drawn rifle is the one laid.
            expect(view.rifle.position.distanceTo(new THREE.Vector3(...rifle.at))).toBeLessThan(1e-6);
            const holding = pose === 'down' || pose === 'wave' ? [carry] : ['right', 'left'];
            // Through the fist, or (aiming, both hands on a rifle along the
            // line of sight) a hand's breadth beside it, as the soldiers'.
            const most = pose === 'aim' ? 0.12 : 0.02;
            for (const side of holding) expect([name, pose, side, offRifle(rifle, grips[side]) < most]).toEqual([name, pose, side, true]);
        }
    });

    test.each(Object.keys(LOOKS))('THE AIM IS SOLVED FOR ITS BUILD: its fists meet as the soldiers\' do, and its arms stay out of its chest: %s', (name) => {
        const { view } = build(LOOKS[name]);
        view.sync(POSES.aim);
        const grips = view.grips();
        const apart = Math.hypot(...grips.right.map((v, i) => v - grips.left[i]));
        expect(Math.abs(apart - C.aimApart)).toBeLessThan(0.03);
        expect(view.aimZ).toBeGreaterThanOrEqual(C.aimSearch[0]);
        expect(view.aimZ).toBeLessThanOrEqual(C.aimSearch[1]);
        // NEVER CROSSED: each fist and each elbow on its own side (a slight
        // build's first solve met 20 centimeters apart the wrong way round).
        // And the upper arms run forward, out in front of the chest, not
        // across it (www/exesnohs's lesson: a hand near the midline can put
        // the elbow in the chest).
        const arms = view.figure.arms;
        const own_ = (point) => view.group.worldToLocal(new THREE.Vector3(...point));
        expect(own_(grips.right).x).toBeLessThan(own_(grips.left).x - C.aimApart * 0.8);
        const elbows = {};
        for (const side of ['right', 'left']) {
            const forearm = arms[side].userData.forearm;
            elbows[side] = view.group.worldToLocal(forearm.getWorldPosition(new THREE.Vector3()));
            expect([name, side, elbows[side].z > 0.2]).toEqual([name, side, true]);
        }
        expect(elbows.right.x).toBeLessThan(-0.05);
        expect(elbows.left.x).toBeGreaterThan(0.05);
    });

    test.each(Object.keys(LOOKS))('IT STANDS ON THE TRENCH\'S FLOOR, faces the seat when it turns, and closes its hands round the rifle: %s', (name) => {
        const { parent, view } = build(LOOKS[name]);
        view.sync(POSES.down);
        parent.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(view.figure.group);
        expect(box.min.y).toBeGreaterThan(own.spot.y - 0.06);
        expect(box.min.y).toBeLessThan(own.spot.y + 0.12);
        // Turned to the gun, its front is toward the seat.
        view.sync(moment({ time: C.greet.at + C.greet.turn + 0.3, greet: true }));
        const front = new THREE.Vector3(0, 0, 1).applyQuaternion(view.group.getWorldQuaternion(new THREE.Quaternion()));
        const toSeat = new THREE.Vector3(-own.spot.x, 0, -own.spot.z).normalize();
        expect(front.dot(toSeat)).toBeGreaterThan(0.999);
        // Fists, but the waving hand open.
        const { lead, carry } = K.handsOf(LOOKS[name].handedness);
        const handMesh = (side) => {
            let mesh = null;
            view.figure.arms[side].traverse((o) => { if (!mesh && o.userData.isHand) mesh = o; });
            return mesh;
        };
        expect(handMesh(lead).userData.shape).toBe('open');
        expect(handMesh(carry).userData.shape).toBe('fist');
        view.sync(POSES.aim);
        expect([handMesh(lead).userData.shape, handMesh(carry).userData.shape]).toEqual(['fist', 'fist']);
    });

    test.each(Object.keys(LOOKS))('NO RIFLE OF ITS GOES THROUGH ANYTHING either (Steve\'s QA, 2026-11-27): the bags, the berm, the lining, in every stance, ducking, and turned to the gun: %s', async (name) => {
        const { ridgeParts } = await import('../www/titan/js/world.js');
        const { view } = build(LOOKS[name]);
        const T = SOLDIERS.trench;
        const top = CONFIG.world.ridge.top;
        const R = 0.06;
        const solids = [
            ...S.trenchBags(SOLDIERS, top, spots).map((bag) => {
                const c = Math.abs(Math.cos(bag.turn));
                const n = Math.abs(Math.sin(bag.turn));
                return { name: 'a sandbag', x: bag.x, y: bag.y, z: bag.z, width: T.bag[0] * c + T.bag[2] * n, height: T.bag[1], depth: T.bag[0] * n + T.bag[2] * c };
            }),
            ...ridgeParts(CONFIG.world).map((p) => ({ name: 'the berm', ...p })),
            ...S.trenchParts(SOLDIERS, top).map((p) => ({ name: `the lining (${p.kind})`, ...p }))
        ];
        const inside = (q, b) => Math.abs(q[0] - b.x) < b.width / 2 + R && Math.abs(q[1] - b.y) < b.height / 2 + R && Math.abs(q[2] - b.z) < b.depth / 2 + R;
        const moments = {
            ...POSES,
            ducked: moment({ time: 50, aiming: true, braceAt: 50 - own.spot.phase * 0.12 - SOLDIERS.brace.seconds * 0.25 }),
            'turning to greet': moment({ time: C.greet.at + C.greet.turn / 2, greet: true }),
            'turned round, at ease': moment({ time: 100 + C.won.at + C.won.turn + C.won.seconds + 1, cheerAt: 100, won: true })
        };
        const through = [];
        for (const [label, m] of Object.entries(moments)) {
            view.reset();
            view.sync(m);
            const rifle = view.rifleNow();
            for (let k = 0; k <= 40; k++) {
                const q = rifle.ends[0].map((v, i) => v + (rifle.ends[1][i] - v) * (k / 40));
                const hit = solids.find((b) => inside(q, b));
                if (hit) {
                    through.push(`${label} into ${hit.name}`);
                    break;
                }
            }
        }
        expect(through).toEqual([]);
        expect(view.state().pose).toBe('down');
    });

    test('NOTHING OF IT COVERS A KNEE OR AN ICON: the tallest avatar with the rifle overhead, against every titan at the line and every icon', () => {
        // The tallest of the looks, with the rifle raised overhead in both hands.
        const { parent, view } = build(LOOKS['round, on platforms, in a top hat']);
        let tallest = 0;
        const boxes = [];
        for (const pose of Object.keys(POSES)) {
            view.reset();
            view.sync(POSES[pose]);
            parent.updateMatrixWorld(true);
            // The figure and its rifle (the flash is a moment's light).
            const box = new THREE.Box3().setFromObject(view.figure.group).union(new THREE.Box3().setFromObject(view.rifle));
            tallest = Math.max(tallest, box.max.y - own.spot.y);
            boxes.push(box);
        }
        // The trench's margin (titan-soldiers): anything up to 2.88 m from
        // its floor clears every knee.
        expect(tallest).toBeLessThan(2.5);
        const seenAs = (points) => {
            const az = points.map((p) => Math.atan2(p[0] - EYE[0], -(p[2] - EYE[2])));
            const el = points.map((p) => Math.atan2(p[1] - EYE[1], Math.hypot(p[0] - EYE[0], p[2] - EYE[2])));
            return { az: [Math.min(...az), Math.max(...az)], el: [Math.min(...el), Math.max(...el)] };
        };
        const overlap = (a, b) => a.az[0] <= b.az[1] && b.az[0] <= a.az[1] && a.el[0] <= b.el[1] && b.el[0] <= a.el[1];
        const cornersOfBox = (box) => {
            const out = [];
            for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) out.push([x, y, z]);
            return out;
        };
        const seen = boxes.map((box) => seenAs(cornersOfBox(box)));
        const pairs = new Map();
        for (const level of ['easy', 'medium', 'hard', 'chaos']) {
            for (const entry of CONFIG.waves[level]) pairs.set(`${entry.kind}:${entry.lane}`, { kind: entry.kind, lane: entry.lane });
        }
        const hidden = [];
        for (const entry of pairs.values()) {
            const titan = createTitan(1, entry, CONFIG, CONFIG.difficulty.medium, { risen: true });
            for (let step = 0; step < 6000 && titan.state === 'walking'; step++) stepTitan(titan, 1 / 8, CONFIG, []);
            const placed = poseOf(titan, CONFIG);
            const frames = framesOf(titan.build, placed.pose, placed.place);
            for (const shape of shapesOf(titan.build).filter((one) => one.zone === 'knee')) {
                const knee = seenAs(cornersOf(frames[shape.bone], shape));
                if (seen.some((one) => overlap(one, knee))) hidden.push(`a knee of the ${entry.kind} in lane ${entry.lane}`);
            }
        }
        const half = CONFIG.pickups.size;
        for (const level of ['easy', 'medium', 'hard']) {
            for (const entry of CONFIG.pickups[level]) {
                const [x, y, z] = iconPoint(entry, CONFIG.pickups);
                const corners = [];
                for (const dx of [-half, half]) for (const dz of [-half, half]) for (const dy of [-half, half]) corners.push([x + dx, y + dy, z + dz]);
                if (seen.some((one) => overlap(one, seenAs(corners)))) hidden.push(`the ${entry.weapon} icon on ${level}`);
            }
        }
        expect(hidden).toEqual([]);
    });

    test('A FLASH AT ITS OWN MUZZLE when its soldier fires, added light like theirs, and none under calmer effects', () => {
        const { view } = build({});
        const near = [{ living: true, out: true, range: 300 }];
        let lit = 0;
        let calm = 0;
        for (let time = 30; time < 34; time += 1 / 60) {
            const line = { ...S.momentOf({ time, titans: near }, SOLDIERS), greet: false, calm: false };
            view.sync(line);
            if (view.flash.visible) {
                lit += 1;
                expect(view.flash.position.distanceTo(new THREE.Vector3(...view.rifleNow().ends[1]))).toBeLessThan(1e-6);
            }
            view.sync(line, { calm: true });
            if (view.flash.visible) calm += 1;
        }
        expect(lit).toBeGreaterThan(2);
        expect(calm).toBe(0);
        expect(view.flash.material.blending).toBe(THREE.AdditiveBlending);
        expect(view.flash.material.fog).toBe(false);
        expect(view.flash.material.userData.selfFog).toBe(true);
        expect(view.rifle.material.fog).toBe(true);
    });

    test('THROUGH THE LINE\'S OWN VIEW: one soldier fewer, the avatar in that place, told the same moment, and greeting only while a run is on', () => {
        const scene = new THREE.Scene();
        const line = createSoldierView(scene, CONFIG, { cameo: { figure: figureOf({}), createCameoView } });
        const plain = createSoldierView(new THREE.Scene(), CONFIG);
        expect(plain.cameo).toBeNull();
        expect(plain.state().cameo).toBeNull();
        expect(line.state().soldiers).toBe(plain.state().soldiers - 1);
        expect(line.cameo.group.parent).toBe(line.group);
        expect(line.cameo.group.position.x).toBe(own.of.x);
        // Its soldier's rifle and flash are put away.
        const index = line.spots.findIndex((spot) => K.sameSpot(spot, own.of));
        const m = new THREE.Matrix4();
        line.rifles.getMatrixAt(index, m);
        expect(m.determinant()).toBe(0);
        // Every soldier lost that can be, and it stands.
        line.sync({ time: 5, lost: Math.max(...CONFIG.ambient.losses.soldiers) });
        expect(line.cameo.group.visible).toBe(true);
        expect(line.state().standing).toBeLessThan(line.state().soldiers);
        // The greeting: only with `greet`.
        const t = C.greet.at + C.greet.turn + 0.4;
        line.reset();
        line.sync({ time: t });
        expect(line.state().cameo).toMatchObject({ waving: false, face: 0 });
        line.sync({ time: t, greet: true });
        expect(line.state().cameo).toMatchObject({ waving: true, face: 1, pose: 'wave' });
        // A titan near: it aims with the line.
        line.sync({ time: 40, titans: [{ living: true, out: true, range: 300 }] });
        expect(line.state().cameo.pose).toBe('aim');
        // And a phone's line has it too.
        const phone = createSoldierView(new THREE.Scene(), CONFIG, { mobile: true, cameo: { figure: figureOf({}), createCameoView } });
        expect(phone.cameo).not.toBeNull();
    });

    test('IT TURNS WITH THE LINE (2026-11-27): toward a titan on a flank as its soldiers do, its rifle with it, and its greeting still turns all the way to the gun', () => {
        const line = createSoldierView(new THREE.Scene(), CONFIG, { cameo: { figure: figureOf({}), createCameoView } });
        const flank = [{ living: true, out: true, range: 160, chest: [Math.sin(-50 * DEG) * 160, 45, -Math.cos(50 * DEG) * 160] }];
        line.reset();
        for (let t = 40; t <= 46; t += 1 / 30) line.sync({ time: t, titans: flank });
        const by = line.state().cameoTurned;
        expect(by).toBeCloseTo(S.turnFor(own.spot, flank, SOLDIERS), 2);
        expect(by).toBeGreaterThan(30 * DEG);
        // The figure faces that way, aiming, its rifle laid from its fists
        // the way it faces (to within what is redrawn for).
        expect(line.state().cameo.pose).toBe('aim');
        expect(Math.abs(line.cameo.group.rotation.y - (own.spot.ry + by))).toBeLessThan(0.0021);
        const rifle = line.cameo.rifleNow();
        const bearing = Math.atan2(rifle.axis[0], -rifle.axis[2]);
        const facing = Math.atan2(Math.sin(own.spot.ry + by), -Math.cos(own.spot.ry + by));
        expect(Math.abs(bearing - facing)).toBeLessThan(0.05);
        // Its greeting from there still ends square to the gun.
        const view = createCameoView(new THREE.Group(), CONFIG, figureOf({}), own.spot);
        view.sync(moment({ time: C.greet.at + C.greet.turn + 0.4, greet: true }), { turn: by });
        expect(view.state().face).toBe(1);
        const gap = view.state().turn - K.facingGun(own.spot);
        expect(Math.abs(Math.atan2(Math.sin(gap), Math.cos(gap)))).toBeLessThan(1e-9);
        // And a new run is square to the field again.
        line.reset();
        expect(line.state().cameoTurned).toBe(0);
    });
});
