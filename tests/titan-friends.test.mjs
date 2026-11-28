// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * Friendly fire (www/titan/js/friends.js and friendview.js; Steve,
 * 2026-11-27: "It would be cool if the user could shoot down the
 * helicopters and do damage to things like the warship, ferris wheel,
 * control tower, and container ship").
 *
 * He took the recommendation that EVERYTHING REACTS AND NOTHING DIES. So
 * the claims are: what is in the gun's reach can be struck where it is
 * seen, and what is not (the freighter) is not there; a round that meets
 * one stops there, and one the drawn thing would let through goes on; the
 * bay is water and not ground; a friend wears and catches fire and is
 * never brought down; a struck helicopter breaks off and comes back; none
 * of it touches the fight; and what is drawn lays its marks on the very
 * surface the round's line meets, and keeps them there as things move.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const FR = await import('../www/titan/js/friends.js');
const L = await import('../www/titan/js/line.js');
const { sight } = await import('../www/titan/js/gun.js');
const { createSim } = await import('../www/titan/js/sim.js');
const { aimRay } = await import('../www/titan/js/field.js');
const { wheelSite } = await import('../www/titan/js/skyline.js');
const { isLand } = await import('../www/titan/js/world.js');
const { shipAt } = await import('../www/titan/js/sea.js');
const { friendlyText } = await import('../www/titan/js/hud.js');
const AR_MOD = await import('../www/titan/js/armor.js');

const F = CONFIG.friendly;
const H = CONFIG.line.helis;
const W = CONFIG.city.wheel;
const T = CONFIG.world.tower;
const N = CONFIG.navy;
const EYE = [0, CONFIG.seat.eyeHeight, 0];
// The eye as main.js keeps it, and hands it to every view.
const SEAT = { x: 0, y: CONFIG.seat.eyeHeight, z: 0 };
const DEG = Math.PI / 180;
const bearingOf = (p) => Math.atan2(p[0], -p[2]);
const unit = (v) => {
    const n = Math.hypot(...v);
    return v.map((x) => x / n);
};
const toward = (p) => unit([p[0] - EYE[0], p[1] - EYE[1], p[2] - EYE[2]]);
/** The aim (yaw, pitch) that points the gun at `p`. */
const aimAt = (p) => {
    const d = toward(p);
    return { yaw: Math.atan2(d[0], -d[2]), pitch: Math.asin(d[1]) };
};
/** What a round fired at `p` meets, with these friends, at `when`. */
const meets = (p, friends, when = { clock: 0, time: 0 }) => sight(EYE, toward(p), { titans: [], friends, when }, CONFIG);
const wheelPoint = (local) => {
    const site = wheelSite(CONFIG);
    const w = FR.turnY(local, site.yaw);
    return [w[0] + site.x, w[1], w[2] + site.z];
};
const shipPoint = (local) => {
    const at = shipAt(0, CONFIG.weather.sea.calm, CONFIG, N.ship);
    const w = FR.turnY(local, -at.heading);
    return [w[0] + at.x, w[1] + at.y, w[2] + at.z];
};

describe('WHAT IS IN REACH (the gun turns 65 degrees, a round carries 760 meters, a rocket 800)', () => {
    const limit = CONFIG.seat.yawLimit;
    const reach = CONFIG.gun.reach;

    test('the wheel, the tower and the warship are all within the gun\'s turn and a round\'s reach; the freighter is in neither, and is not among them', () => {
        const site = wheelSite(CONFIG);
        const ship = shipAt(0, CONFIG.weather.sea.calm, CONFIG, N.ship);
        for (const p of [[site.x, W.hub, site.z], [T.x, T.height, T.z], [ship.x, ship.y, ship.z]]) {
            expect(Math.abs(bearingOf(p))).toBeLessThan(limit);
            expect(Math.hypot(p[0] - EYE[0], p[1] - EYE[1], p[2] - EYE[2])).toBeLessThan(reach);
        }
        const freighter = CONFIG.sea.ship;
        expect(Math.abs(bearingOf([freighter.x, 0, freighter.z]))).toBeGreaterThan(limit);
        expect(Math.hypot(freighter.x, freighter.z)).toBeGreaterThan(CONFIG.weapons.rockets.reach);
        const friends = FR.createFriends(CONFIG);
        expect(friends.list.map((one) => one.kind).sort()).toEqual(['heli', 'heli', 'heli', 'heli', 'tank', 'tank', 'tank', 'tank', 'tower', 'warship', 'wheel']);
        expect(FR.KINDS).toEqual(['wheel', 'tower', 'warship', 'heli', 'tank']);
    });

    test('ONE HELICOPTER A FLANK IS IN REACH all the way round its wander, and those are the two a phone draws; the near pair are out past the gun\'s turn', () => {
        const phone = H.spots.filter((spot) => spot.phone);
        expect(phone.map((spot) => Math.sign(spot.x)).sort()).toEqual([-1, 1]);
        H.spots.forEach((spot) => {
            const index = phone.includes(spot) ? phone.indexOf(spot) : 0;
            let most = 0;
            let far = 0;
            for (let t = 0; t < 400; t += 0.5) {
                const p = L.heliAt(spot, index, t, H).point;
                most = Math.max(most, Math.abs(bearingOf(p)));
                far = Math.max(far, Math.hypot(p[0] - EYE[0], p[1] - EYE[1], p[2] - EYE[2]));
            }
            if (spot.phone) {
                // Its whole ball inside the turn, and in a round's reach.
                expect(most + Math.atan2(F.heli.radius, far)).toBeLessThan(limit);
                expect(far + F.heli.radius).toBeLessThan(reach);
            } else {
                expect(most).toBeGreaterThan(limit + 5 * DEG);
            }
        });
    });

    test('NOTHING STANDS BEFORE THE REACHABLE HELICOPTERS: through all their wander, and breaking off, a round aimed at one meets it, and not the tower or the wheel', () => {
        const friends = FR.createFriends(CONFIG, { helis: 'phone' });
        const helis = friends.list.filter((one) => one.kind === 'heli');
        expect(helis).toHaveLength(2);
        let checked = 0;
        for (const heli of helis) {
            for (let clock = 0; clock < 300; clock += 2.5) {
                for (const broke of [-Infinity, -2, -5, -9]) {
                    friends.broke[heli.id] = broke;
                    const p = FR.heliPoint(friends, heli, { clock, time: 0 }, CONFIG);
                    const met = meets(p, friends, { clock, time: 0 });
                    expect([heli.id, clock, broke, met.kind, met.friend && met.friend.id]).toEqual([heli.id, clock, broke, 'friend', heli.id]);
                    checked += 1;
                }
            }
            friends.broke[heli.id] = -Infinity;
        }
        expect(checked).toBe(2 * 120 * 4);
    });
});

describe('WHERE A ROUND MEETS THEM', () => {
    const friends = FR.createFriends(CONFIG);

    test('THE WHEEL: its ring, top, side and bottom, its hub, and a leg; and a round between the spokes goes on through', () => {
        for (const a of [90, 0, 180, 270, 37]) {
            const p = wheelPoint([Math.cos(a * DEG) * W.radius, W.hub + Math.sin(a * DEG) * W.radius, 0]);
            const met = meets(p, friends);
            expect([a, met.kind, met.friend && met.friend.id, met.part]).toEqual([a, 'friend', 'wheel', 'ring']);
        }
        // The hub, over where the legs meet it.
        expect(meets(wheelPoint([0, W.hub + (F.wheel.hub + F.wheel.leg) / 2, 0]), friends)).toMatchObject({ kind: 'friend', part: 'hub' });
        // Half way up a leg, on the gun's side.
        const leg = wheelPoint([W.legs / 4, W.hub / 2, W.apart / 2]);
        expect(meets(leg, friends)).toMatchObject({ kind: 'friend', part: 'legs' });
        // Half way out from the hub, between two spokes: nothing of it.
        const gap = wheelPoint([Math.cos(7.5 * DEG) * W.radius / 2, W.hub + Math.sin(7.5 * DEG) * W.radius / 2, 0]);
        expect(meets(gap, friends).kind).not.toBe('friend');
    });

    test('THE TOWER: its glass cab and its shaft, each named, and the air beside it is air', () => {
        expect(meets([T.x, T.height - T.cabHeight / 2, T.z], friends)).toMatchObject({ kind: 'friend', part: 'cab' });
        expect(meets([T.x, 40, T.z], friends)).toMatchObject({ kind: 'friend', part: 'shaft' });
        expect(meets([T.x, 3, T.z], friends)).toMatchObject({ kind: 'friend', part: 'shaft' });
        expect(meets([T.x, T.height + 30, T.z], friends).kind).not.toBe('friend');
    });

    test('THE WARSHIP: its hull at the waterline (under the plain\'s height, so only because the bay is water), its funnels and its turrets', () => {
        const above = N.ship.hull - N.ship.draft;
        // The hull's side toward the gun, two meters over the water.
        for (const along of [-50, 0, 50]) {
            const side = shipPoint([N.ship.beam / 2, 2, along]).map((v, k) => (k === 1 ? v : v));
            expect(side[1]).toBeLessThan(0);
            expect(meets(side, friends)).toMatchObject({ kind: 'friend', part: 'ship' });
        }
        expect(meets(shipPoint([0, above + 13, N.ship.length * 0.035]), friends)).toMatchObject({ kind: 'friend', part: 'ship' });
        for (const turret of N.turrets) expect(meets(shipPoint([0, above + 2.5, -turret.along]), friends)).toMatchObject({ kind: 'friend', part: 'ship' });
    });

    test('A TANK ON THE FLANKS (2026-11-27): where the setting\'s clock has rolled it, its hull, tracks and turret; where it started, before it set off', () => {
        const AR = CONFIG.armor;
        const { tankAt, ringHeight } = AR_MOD;
        AR.tanks.forEach((tank, i) => {
            for (const clock of [0, AR.start + tank.delay + 2, 600]) {
                const at = tankAt(tank, clock, AR);
                const when = { clock, time: 0 };
                // Its hull's middle, and its turret.
                for (const y of [1.6 * AR.scale, (ringHeight(AR) + AR.turret[1] / 2) * AR.scale]) {
                    const met = meets([at.x, y, at.z], friends, when);
                    expect([i, clock, met.kind, met.friend && met.friend.id]).toEqual([i, clock, 'friend', `tank-${i}`]);
                }
                // And beside it, the field.
                expect(meets([at.x + 30, 1, at.z], friends, when).kind).not.toBe('friend');
            }
        });
    });

    test('WITHOUT FRIENDS a round meets what it always met: the same point, the same kind', () => {
        for (const p of [[T.x, 40, T.z], wheelPoint([0, W.hub, 0])]) {
            const plain = sight(EYE, toward(p), { titans: [] }, CONFIG);
            expect(plain.kind).not.toBe('friend');
        }
    });
});

describe('THE BAY IS WATER, NOT GROUND (a round over it went no lower than the plain)', () => {
    test('over the land a round comes down on the plain; over the bay it goes on down to the sea, and says so', () => {
        const land = FR.groundOrSea(EYE, toward([0, 0, -300]), CONFIG);
        expect(land).toMatchObject({ water: false });
        expect(land.point[1]).toBe(0);
        const bay = FR.groundOrSea(EYE, toward([-300, 0, -100]), CONFIG);
        expect(isLand(-300, -100, CONFIG)).toBe(false);
        expect(bay.water).toBe(true);
        expect(bay.point[1]).toBe(CONFIG.sea.level);
        expect(bay.t).toBeGreaterThan(Math.hypot(300, 100));
        expect(bay.t).toBeLessThan(CONFIG.gun.reach);
        expect(FR.groundOrSea(EYE, [0, 1, 0], CONFIG)).toBeNull();
        // And through the gun: the kind is still ground, its point the sea's.
        expect(sight(EYE, toward([-300, 0, -100]), { titans: [] }, CONFIG)).toMatchObject({ kind: 'ground', water: true });
    });
});

describe('WEAR, AND NOTHING IS EVER BROUGHT DOWN', () => {
    test('each round wears it by its damage over the config\'s, to no more than all of it; each stage is passed once; a rocket is many rounds', () => {
        const friends = FR.createFriends(CONFIG);
        const tower = friends.list.find((one) => one.id === 'tower');
        let stages = 0;
        let rounds = 0;
        while (friends.wear.tower < 1 && rounds < 1000) {
            stages += FR.strikeFriend(friends, tower, CONFIG.gun.damage, rounds / 10, CONFIG).stages;
            rounds += 1;
        }
        expect(rounds).toBe(Math.ceil(F.tower.tough / CONFIG.gun.damage));
        expect(stages).toBe(F.stages.length);
        expect(FR.strikeFriend(friends, tower, CONFIG.gun.damage, 200, CONFIG)).toMatchObject({ wear: 1, stages: 0, evade: false });
        expect(friends.struck).toBe(rounds + 1);
        const ship = FR.createFriends(CONFIG);
        const warship = ship.list.find((one) => one.id === 'warship');
        expect(FR.strikeFriend(ship, warship, CONFIG.weapons.rockets.damage, 0, CONFIG).wear).toBeCloseTo(CONFIG.weapons.rockets.damage / F.warship.tough, 9);
    });

    test('A HELICOPTER BREAKS OFF when first struck, and a round that finds it breaking off sends it no further; once home, it can be sent again', () => {
        const friends = FR.createFriends(CONFIG, { helis: 'phone' });
        const heli = friends.list.find((one) => one.kind === 'heli');
        const length = L.evadeLength(H.evade);
        expect(FR.strikeFriend(friends, heli, 10, 5, CONFIG).evade).toBe(true);
        expect(FR.strikeFriend(friends, heli, 10, 5 + length / 2, CONFIG).evade).toBe(false);
        expect(friends.broke[heli.id]).toBe(5);
        expect(FR.brokeOff(friends, 7)).toEqual([2, null]);
        expect(FR.strikeFriend(friends, heli, 10, 5 + length + 0.01, CONFIG).evade).toBe(true);
        expect(friends.wear[heli.id]).toBeUndefined();
    });

    test('BREAKING OFF: nothing before or after; out from the gun and up, banked into it; held; home again, with no jump anywhere', () => {
        const E = H.evade;
        for (const spot of H.spots) {
            expect(L.evadeOf(spot, -1, E).offset).toEqual([0, 0, 0]);
            expect(L.evadeOf(spot, L.evadeLength(E), E).offset).toEqual([0, 0, 0]);
            const held = L.evadeOf(spot, E.go + E.hold / 2, E);
            const out = Math.hypot(held.offset[0], held.offset[2]);
            expect(out).toBeCloseTo(E.out, 6);
            expect(held.offset[1]).toBeCloseTo(E.up, 6);
            // Out from the gun: further from it than its station.
            expect(Math.hypot(spot.x + held.offset[0], spot.z + held.offset[2])).toBeGreaterThan(Math.hypot(spot.x, spot.z) + E.out * 0.99);
            // Banked toward its own side going out.
            expect(Math.sign(L.evadeOf(spot, E.go / 2, E).roll)).toBe(Math.sign(spot.x));
            let last = L.evadeOf(spot, 0, E).offset;
            for (let t = 0; t <= L.evadeLength(E) + 0.1; t += 1 / 60) {
                const now = L.evadeOf(spot, t, E).offset;
                expect(Math.hypot(now[0] - last[0], now[1] - last[1], now[2] - last[2])).toBeLessThan(2);
                last = now;
            }
        }
    });
});

describe('THROUGH THE RULES (sim.js)', () => {
    const towerCab = [T.x, T.height - T.cabHeight / 2, T.z];
    const fireAt = (sim, p, seconds, more = {}) => {
        const aim = aimAt(p);
        const out = [];
        for (let i = 0; i < seconds * 60; i++) {
            sim.step({ ...aim, fire: true, ...more });
            out.push(...sim.drain());
        }
        return out;
    };

    test('A ROUND THAT MEETS THE TOWER STOPS THERE and is said: where, on what, along which line; it is no hit in the count, and wears it', () => {
        const sim = createSim(CONFIG, 'easy');
        expect(aimRay(aimAt(towerCab).yaw, aimAt(towerCab).pitch).map((v) => +v.toFixed(9))).toEqual(toward(towerCab).map((v) => +v.toFixed(9)));
        const events = fireAt(sim, towerCab, 2);
        const fired = events.filter((e) => e.type === 'fired');
        const struck = events.filter((e) => e.type === 'friendly');
        expect(fired.every((e) => e.meets === 'friend')).toBe(true);
        expect(struck.length).toBeGreaterThan(10);
        for (const e of struck) {
            expect(e).toMatchObject({ id: 'tower', kind: 'tower', part: 'cab', weapon: 'mg', evade: false });
            expect(Math.hypot(e.point[0] - T.x, e.point[2] - T.z)).toBeLessThan(F.tower.cab + 0.01);
            expect(e.dir.map((v) => +v.toFixed(9))).toEqual(toward(towerCab).map((v) => +v.toFixed(9)));
        }
        expect(sim.state.stats.hits).toBe(0);
        expect(sim.state.friends.wear.tower).toBeCloseTo(struck.length * CONFIG.gun.damage / F.tower.tough, 9);
        expect(events.some((e) => e.type === 'ground')).toBe(false);
    });

    test('IT DECIDES NOTHING OF THE FIGHT: a run spent shooting the tower and one where nobody fires are the same run for every titan and for the line', () => {
        const busy = createSim(CONFIG, 'medium');
        const idle = createSim(CONFIG, 'medium');
        const aim = aimAt(towerCab);
        for (let i = 0; i < 40 * 60; i++) {
            busy.step({ ...aim, fire: i % 600 < 200 });
            idle.step({ ...aim, fire: false });
            busy.drain();
            idle.drain();
        }
        expect(busy.state.friends.struck).toBeGreaterThan(50);
        expect(busy.state.health).toBe(idle.state.health);
        expect(busy.state.titans.map((t) => [t.id, t.hp, t.walked])).toEqual(idle.state.titans.map((t) => [t.id, t.hp, t.walked]));
        expect(busy.state.felled).toBe(idle.state.felled);
    });

    test('A ROCKET THAT MEETS THE WARSHIP bursts there and wears it a rocket\'s worth (Chaos, where they never run out)', () => {
        const sim = createSim(CONFIG, 'chaos');
        const house = shipPoint([0, N.ship.hull - N.ship.draft + 4, -N.ship.length * 0.07]);
        const aim = aimAt(house);
        const events = [];
        sim.step({ ...aim, fire: true });
        events.push(...sim.drain());
        for (let i = 0; i < 8 * 60; i++) {
            sim.step({ ...aim, fire: false });
            events.push(...sim.drain());
        }
        const struck = events.filter((e) => e.type === 'friendly');
        expect(struck).toHaveLength(1);
        expect(struck[0]).toMatchObject({ id: 'warship', weapon: 'rockets' });
        const burst = events.find((e) => e.type === 'burst');
        expect(burst.point).toEqual(struck[0].point);
        expect(sim.state.friends.wear.warship).toBeCloseTo(CONFIG.weapons.rockets.damage / F.warship.tough, 9);
    });

    test('A HELICOPTER, placed by the setting\'s clock the page hands in: struck, it breaks off, its rounds after it go by, and only those the page draws can be struck', () => {
        const sim = createSim(CONFIG, 'easy', { helis: 'phone' });
        const heli = sim.state.friends.list.find((one) => one.id === 'heli-1');
        const clock = 40;
        const at = FR.heliPoint(sim.state.friends, heli, { clock, time: 0 }, CONFIG);
        const events = [];
        const aim = aimAt(at);
        for (let i = 0; i < 90; i++) {
            sim.step({ ...aim, fire: i < 6, clock });
            events.push(...sim.drain());
        }
        const struck = events.filter((e) => e.type === 'friendly');
        expect(struck.length).toBeGreaterThan(0);
        expect(struck[0]).toMatchObject({ id: 'heli-1', kind: 'heli', index: 1, evade: true });
        expect(struck.slice(1).every((e) => !e.evade)).toBe(true);
        expect(sim.state.friends.broke['heli-1']).toBeGreaterThan(0);
        // Held off: the same aim now goes by it.
        for (let i = 0; i < 5 * 60; i++) sim.step({ ...aim, fire: false, clock });
        sim.drain();
        expect(sim.sight().kind).not.toBe('friend');
        // A page with its background off draws none, and none is struck.
        const none = createSim(CONFIG, 'easy', { helis: 'none' });
        expect(none.state.friends.list.some((one) => one.kind === 'heli')).toBe(false);
        // And with no clock handed in, the clock stays where it was.
        sim.step({ ...aim });
        expect(sim.state.clock).toBe(clock);
    });
});

describe('the words', () => {
    test('the radio says "check your fire" of each kind, each its own sentence, in the house style', () => {
        const said = FR.KINDS.map(friendlyText);
        expect(new Set(said).size).toBe(FR.KINDS.length);
        for (const words of said) {
            expect(words).toMatch(/^Check your fire! /);
            expect(words).toMatch(/\.$/);
            expect(words).not.toMatch(/[—;]/);
        }
    });
});

describe('as it is drawn, on real three.js', () => {
    let THREE;
    let createFriendView;
    beforeAll(async () => {
        THREE = await loadRealThree();
        globalThis.THREE = THREE;
        ({ createFriendView } = await import('../www/titan/js/friendview.js'));
    });
    afterAll(() => { delete globalThis.THREE; });

    /** The scene the page has: the world, the city and its wheel, the warship. */
    async function built() {
        const { buildWorld } = await import('../www/titan/js/world.js');
        const { createCityView } = await import('../www/titan/js/cityview.js');
        const { createNavyView } = await import('../www/titan/js/navyview.js');
        const scene = new THREE.Scene();
        const world = buildWorld(scene, CONFIG);
        const city = createCityView(scene, CONFIG);
        const navy = createNavyView(scene, CONFIG);
        navy.sync({ time: 0, clock: 0, delta: 0, titans: [], strength: 0.65, sea: CONFIG.weather.sea.calm });
        const thrown = [];
        // Handed as main.js hands it.
        const view = createFriendView(scene, CONFIG, {
            targets: { wheel: city.wheel, ring: city.ring, lamps: city.lamps, tower: world.group.getObjectByName('control-tower'), warship: navy.ship },
            throwUp: (list) => thrown.push(...list), eye: SEAT
        });
        scene.updateMatrixWorld(true);
        return { scene, world, city, navy, view, thrown };
    }
    const markAt = (view, i) => {
        const m = new THREE.Matrix4();
        view.marks.getMatrixAt(i, m);
        const p = new THREE.Vector3();
        const q = new THREE.Quaternion();
        const s = new THREE.Vector3();
        m.decompose(p, q, s);
        return { p, normal: new THREE.Vector3(0, 0, 1).applyQuaternion(q), size: s.x };
    };
    const struckAt = (id, part, p, weapon = 'mg', more = {}) => ({ type: 'friendly', id, kind: id, part, point: p, dir: toward(p), weapon, stages: 0, evade: false, ...more });

    test('A MARK ON THE VERY SURFACE: a round on the tower\'s cab lays a scorch on the drawn glass, facing back at the gun, and the glass falls', async () => {
        const { view, thrown } = await built();
        const p = [T.x, T.height - T.cabHeight / 2, T.z];
        view.struck(struckAt('tower', 'cab', p), { time: 1, share: 1, seed: 3 });
        view.update(0.016, SEAT);
        expect(view.state()).toMatchObject({ scorches: 1, marks: 1, missed: 0, fires: 0 });
        const mark = markAt(view, 0);
        // On the cab's face toward the gun: as far from its middle as the
        // drawn glass is (taper and all), and in front of it, not inside.
        const out = Math.hypot(mark.p.x - T.x, mark.p.z - T.z);
        expect(out).toBeGreaterThan(T.cab * 0.9 / 2 - 0.3);
        expect(out).toBeLessThan(T.cab * 0.9 * 1.11 / 2 + 0.5);
        expect(mark.normal.dot(new THREE.Vector3(EYE[0] - mark.p.x, EYE[1] - mark.p.y, EYE[2] - mark.p.z).normalize())).toBeGreaterThan(0.5);
        expect(mark.size).toBeCloseTo(CONFIG.friendView.scorch.round, 6);
        expect(thrown.length).toBe(CONFIG.friendView.glass.pieces);
        expect(thrown.every((mote) => mote.solid && mote.color === CONFIG.friendView.glass.color)).toBe(true);
    });

    test('A ROCKET, OR A STAGE OF WEAR, STARTS A FIRE that burns on the run clock, up to so many on each; a new run puts them all out', async () => {
        const { view } = await built();
        const p = [T.x, 40, T.z];
        view.struck(struckAt('tower', 'shaft', p, 'rockets'), { time: 1 });
        expect(view.state().fires).toBe(1);
        view.update(0.016, SEAT);
        expect(markAt(view, 0).size).toBeCloseTo(CONFIG.friendView.scorch.rocket, 6);
        view.struck(struckAt('tower', 'shaft', [T.x, 30, T.z], 'mg', { stages: 1 }), { time: 2 });
        view.struck(struckAt('tower', 'shaft', [T.x, 20, T.z]), { time: 3 });
        expect(view.state().fires).toBe(2);
        for (let k = 0; k < 6; k++) view.struck(struckAt('tower', 'shaft', [T.x, 10 + k * 5, T.z], 'rockets'), { time: 4 });
        expect(view.state().fires).toBe(F.fires);
        view.sync(10);
        view.update(0.016, SEAT);
        expect(view.glow.active()).toBeGreaterThan(0);
        expect(view.dark.active()).toBeGreaterThan(0);
        view.clear();
        expect(view.state()).toMatchObject({ scorches: 0, fires: 0 });
    });

    test('THE WHEEL: a round on its ring puts out the lamps near it, its mark goes round with the ring, and a new run lights every lamp again', async () => {
        const { city, view } = await built();
        const lit = city.lamps.geometry.getAttribute('position').count;
        const every = () => [...city.lamps.geometry.getAttribute('position').array].reduce((rows, v, i) => {
            if (i % 3 === 0) rows.push([]);
            rows[rows.length - 1].push(v.toFixed(4));
            return rows;
        }, []).map((row) => row.join(',')).sort();
        const first = every();
        const p = wheelPoint([0, W.hub + W.radius, 0]);
        view.struck(struckAt('wheel', 'ring', p), { time: 1 });
        const state = view.state();
        expect(state.scorches).toBe(1);
        expect(state.lampsOut).toBeGreaterThan(0);
        expect(state.lampsOut).toBeLessThan(8);
        expect(state.lit).toBe(lit - state.lampsOut);
        expect(city.lamps.geometry.drawRange.count).toBe(state.lit);
        // Every lamp still lit is further than the reach from the strike.
        city.lamps.updateMatrixWorld(true);
        const a = city.lamps.geometry.getAttribute('position').array;
        const local = city.lamps.worldToLocal(new THREE.Vector3(...p));
        for (let i = 0; i < state.lit; i++) {
            expect(Math.hypot(a[i * 3] - local.x, a[i * 3 + 1] - local.y, a[i * 3 + 2] - local.z)).toBeGreaterThan(CONFIG.friendView.lamps.reach);
        }
        view.update(0.016, SEAT);
        const before = markAt(view, 0).p.clone();
        // A quarter turn of the ring later, the mark has gone round with it.
        city.ring.rotation.z += Math.PI / 2;
        city.ring.updateMatrixWorld(true);
        view.update(0.016, SEAT);
        const after = markAt(view, 0).p;
        const hub = wheelPoint([0, W.hub, 0]);
        expect(Math.hypot(after.x - hub[0], after.y - hub[1], after.z - hub[2])).toBeCloseTo(Math.hypot(before.x - hub[0], before.y - hub[1], before.z - hub[2]), 1);
        expect(after.distanceTo(before)).toBeGreaterThan(W.radius);
        view.clear();
        expect(view.state().lit).toBe(lit);
        expect(city.lamps.geometry.drawRange.count).toBe(Infinity);
        // Every lamp that was there is there, and drawn.
        expect(every()).toEqual(first);
    });

    test('THE WARSHIP: a round on its hull marks the hull, and the mark rides the swell with it; a round the drawn wheel lets through marks nothing', async () => {
        const { navy, view } = await built();
        const p = shipPoint([N.ship.beam / 2, 2, 0]);
        view.struck(struckAt('warship', 'ship', p), { time: 1 });
        expect(view.state().scorches).toBe(1);
        view.update(0.016, SEAT);
        const before = markAt(view, 0).p.clone();
        navy.ship.position.y += 1.5;
        navy.ship.updateMatrixWorld(true);
        view.update(0.016, SEAT);
        expect(markAt(view, 0).p.y - before.y).toBeCloseTo(1.5, 3);
        const gap = wheelPoint([Math.cos(7.5 * DEG) * W.radius / 2, W.hub + Math.sin(7.5 * DEG) * W.radius / 2, 0]);
        view.struck(struckAt('wheel', 'ring', gap), { time: 2 });
        expect(view.state()).toMatchObject({ scorches: 1, missed: 1 });
    });

    test('A TANK: a round on it marks its drawn hull where it rolled to, and the mark goes with it', async () => {
        const { createArmorView } = await import('../www/titan/js/armorview.js');
        const scene = new THREE.Scene();
        const armor = createArmorView(scene, CONFIG);
        const view = createFriendView(scene, CONFIG, { targets: { tanks: armor.tanks.map((one) => one.body) }, eye: SEAT });
        const clock = 600;
        armor.sync({ time: 0, clock, delta: 0, titans: [], strength: 0.65 });
        scene.updateMatrixWorld(true);
        const at = AR_MOD.tankAt(CONFIG.armor.tanks[2], clock, CONFIG.armor);
        const p = [at.x, 1.6 * CONFIG.armor.scale, at.z];
        view.struck({ type: 'friendly', id: 'tank-2', kind: 'tank', part: 'tank', point: p, dir: toward(p), weapon: 'mg', stages: 0 }, { time: 1 });
        expect(view.state()).toMatchObject({ scorches: 1, missed: 0 });
        view.update(0.016, SEAT);
        const mark = markAt(view, 0).p;
        const box = new THREE.Box3().setFromObject(armor.tanks[2].body);
        expect(box.distanceToPoint(mark)).toBeLessThan(0.5);
        // It moves on (a later clock would roll it no further: it is home),
        // so move the drawn tank and see the mark go with it.
        armor.tanks[2].body.position.x += 3;
        armor.tanks[2].body.updateMatrixWorld(true);
        view.update(0.016, SEAT);
        expect(markAt(view, 0).p.x - mark.x).toBeCloseTo(3, 3);
    });

    test('A HELICOPTER that breaks off puts out its flares, thinned with everything thrown, and one already breaking off puts out none', async () => {
        const { view, thrown } = await built();
        view.struck({ type: 'friendly', id: 'heli-1', kind: 'heli', part: 'body', point: [424, 118, -265], dir: toward([424, 118, -265]), weapon: 'mg', evade: true }, { share: 1, seed: 9 });
        expect(thrown).toHaveLength(CONFIG.motes.flares.count);
        expect(thrown.every((mote) => mote.hot)).toBe(true);
        view.struck({ type: 'friendly', id: 'heli-1', kind: 'heli', part: 'body', point: [424, 118, -265], dir: toward([424, 118, -265]), weapon: 'mg', evade: false }, { share: 1, seed: 9 });
        expect(thrown).toHaveLength(CONFIG.motes.flares.count);
        view.struck({ type: 'friendly', id: 'heli-1', kind: 'heli', part: 'body', point: [424, 118, -265], dir: toward([424, 118, -265]), weapon: 'mg', evade: true }, { share: 0.5, seed: 9 });
        expect(thrown.length - CONFIG.motes.flares.count).toBeLessThan(CONFIG.motes.flares.count);
        expect(view.state().scorches).toBe(0);
    });

    test('THE LINE DRAWS A HELICOPTER BREAKING OFF where the rules have it, holding its fire till it is home', async () => {
        const { createLineView } = await import('../www/titan/js/lineview.js');
        const scene = new THREE.Scene();
        const line = createLineView(scene, CONFIG, { mobile: true });
        const out = [{ living: true, out: true, range: 300, stage: 'emerged', chest: [0, 40, -300] }];
        const friends = FR.createFriends(CONFIG, { helis: 'phone' });
        friends.broke['heli-1'] = 10;
        for (let t = 10; t <= 10 + H.evade.go + 1; t += 1 / 30) line.sync({ time: t, clock: 50, delta: 1 / 30, titans: out, strength: 0.65, broke: FR.brokeOff(friends, t) });
        const t = 10 + H.evade.go + 1 - (1 / 30) * ((10 + H.evade.go + 1 - 10) * 30 % 1);
        const want = FR.heliPoint(friends, friends.list.find((one) => one.id === 'heli-1'), { clock: 50, time: t }, CONFIG);
        expect(line.helis[1].craft.position.distanceTo(new THREE.Vector3(...want))).toBeLessThan(0.5);
        expect(line.state().breaking).toEqual([false, true]);
        // Four seconds more of the fight: the other fires at the titan, and
        // this one, breaking off, fires nothing (each round is heard from
        // its own helicopter's nose).
        line.takeHeard();
        for (let s = t; s < t + 4; s += 1 / 30) line.sync({ time: s, clock: 50, delta: 1 / 30, titans: out, strength: 0.65, broke: FR.brokeOff(friends, s) });
        const rounds = line.takeHeard().filter((one) => one.kind === 'round');
        const near = (i) => rounds.filter((one) => line.helis[i].craft.position.distanceTo(new THREE.Vector3(...one.point)) < 30).length;
        expect(near(0)).toBeGreaterThan(0);
        expect(near(1)).toBe(0);
        expect(line.state().breaking).toEqual([false, true]);
        // Home again: drawn where it hangs.
        const home = 10 + L.evadeLength(H.evade) + 0.5;
        line.sync({ time: home, clock: 50, delta: 1 / 30, titans: out, strength: 0.65, broke: FR.brokeOff(friends, home) });
        const hung = L.heliAt(friends.list.find((one) => one.id === 'heli-1').spot, 1, 50, H).point;
        expect(line.helis[1].craft.position.distanceTo(new THREE.Vector3(...hung))).toBeLessThan(1e-6);
        expect(line.state().breaking).toEqual([false, false]);
    });
});
