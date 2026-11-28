// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The bombers' raids on the far city (www/titan/js/raids.js and
 * raidview.js; Steve, 2026-11-27: "Some occasional large mushroom clouds in
 * the distant background behind the city").
 *
 * Taken as conventional and tied to the bombers: each flight lays a stick
 * of bombs across the far city, and one flight in so many sets off a fuel
 * depot, whose fireball swells (never flashes) into a mushroom of smoke.
 * Held here: where the bombs fall (under each plane, far beyond everything
 * the visitor fights, in the lens and in the frame), which flights set off
 * a depot and where, the cloud's shape through its life, the fireball's
 * swell, and the view: two draws, the outbox, calmer effects and the fog.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const RA = await import('../www/titan/js/raids.js');
const { flightOf, flightTime, planeAt } = await import('../www/titan/js/bombers.js');
const { cityGround } = await import('../www/titan/js/skyline.js');

const R = CONFIG.raids;
const B = CONFIG.bombers;
const C = R.cloud;
const EYE = [0, CONFIG.seat.eyeHeight, 0];
const DEG = Math.PI / 180;
const flight = (k) => flightOf(k, B, flightTime(k, B));
const bearingOf = (p) => Math.atan2(p[0], -p[2]);
const rangeOf = (p) => Math.hypot(p[0], p[2]);

describe('THE STICK: each flight\'s bombs across the far city', () => {
    test('UNDER EACH PLANE: its bombs `spacing` apart on the ground under its own way, the first where it crosses `start`, each landing `fall` after it is over it', () => {
        for (let k = 0; k < 24; k++) {
            const f = flight(k);
            const bombs = RA.bombsOf(f, CONFIG);
            expect(bombs).toHaveLength(B.count * R.bombs);
            for (let i = 0; i < B.count; i++) {
                const mine = bombs.filter((bomb) => bomb.plane === i).sort((a, b) => a.n - b.n);
                expect(mine).toHaveLength(R.bombs);
                mine.forEach((bomb, n) => {
                    // Where its plane was `fall` before it landed.
                    const over = planeAt(f, i, bomb.at - R.fall, B);
                    expect(Math.hypot(over.point[0] - bomb.point[0], over.point[2] - bomb.point[2])).toBeLessThan(1e-6);
                    expect(over.flying).toBe(true);
                    expect(bomb.point[1]).toBeCloseTo(cityGround(bomb.point[0], bomb.point[2], CONFIG) + R.lift, 9);
                    if (n) expect(Math.hypot(bomb.point[0] - mine[n - 1].point[0], bomb.point[2] - mine[n - 1].point[2])).toBeCloseTo(R.spacing, 6);
                });
            }
            // The leader's first is where its way crosses `start`.
            const lead = bombs.filter((bomb) => bomb.plane === 0 && bomb.n === 0)[0];
            expect(lead.point[2]).toBeCloseTo(R.start, 6);
            // In the order they land.
            for (let j = 1; j < bombs.length; j++) expect(bombs[j].at).toBeGreaterThanOrEqual(bombs[j - 1].at);
        }
    });

    test('FAR BEYOND EVERYTHING THE VISITOR FIGHTS, inside the lens, and in a wide frame at rest: past the lanes\' release and the other fight\'s arenas', () => {
        const arena = Math.max(...CONFIG.farfight.arenas.map((a) => Math.hypot(a.x, a.z) + a.radius));
        for (let k = 0; k < 24; k++) {
            for (const bomb of RA.bombsOf(flight(k), CONFIG)) {
                expect(rangeOf(bomb.point)).toBeGreaterThan(arena + 300);
                expect(rangeOf(bomb.point)).toBeGreaterThan(CONFIG.stages.release + 700);
                expect(Math.hypot(rangeOf(bomb.point), bomb.point[1] + R.smoke.rise + R.smoke.size[1])).toBeLessThan(CONFIG.lens.far);
                expect(Math.abs(bearingOf(bomb.point))).toBeLessThan(40 * DEG);
            }
        }
    });

    test('ITS SMOKE climbs from the ground and swells, the later puffs higher, leans downwind, thins away, and is nothing before it lands or after its life', () => {
        const bomb = RA.bombsOf(flight(3), CONFIG)[5];
        const S = R.smoke;
        expect(RA.smokeAt(bomb, 0, -0.1, 0, S)).toBeNull();
        expect(RA.smokeAt(bomb, 0, S.life, 0, S)).toBeNull();
        const early = RA.smokeAt(bomb, S.puffs - 1, 2, 0, S);
        const late = RA.smokeAt(bomb, S.puffs - 1, S.life * 0.4, 0, S);
        expect(late.point[1]).toBeGreaterThan(early.point[1]);
        expect(late.size).toBeGreaterThan(early.size);
        expect(RA.smokeAt(bomb, S.puffs - 1, 10, 0, S).point[1]).toBeGreaterThan(RA.smokeAt(bomb, 0, 10, 0, S).point[1]);
        for (let p = 0; p < S.puffs; p++) {
            for (let age = 0; age < S.life; age += 0.5) {
                const puff = RA.smokeAt(bomb, p, age, 1, S);
                expect(puff.point[1]).toBeGreaterThan(bomb.ground);
                expect(puff.strength).toBeLessThanOrEqual(S.strength + 1e-9);
            }
        }
        expect(RA.smokeAt(bomb, 0, 20, 1, S).point[0]).toBeGreaterThan(RA.smokeAt(bomb, 0, 20, 0, S).point[0]);
        expect(RA.smokeAt(bomb, 0, S.life - 0.01, 0, S).strength).toBeLessThan(0.01);
    });
});

describe('THE DEPOT: now and then, a fuel depot at the end of the leader\'s run', () => {
    test('ONE FLIGHT IN `every`, the `on`th: `after` its leader\'s last bomb, `beyond` it along the way, on the ground', () => {
        let depots = 0;
        for (let k = 0; k < 30; k++) {
            const f = flight(k);
            const depot = RA.depotOf(f, CONFIG);
            expect([k, Boolean(depot)]).toEqual([k, k % R.depot.every === R.depot.on]);
            if (!depot) continue;
            depots += 1;
            const lead = RA.bombsOf(f, CONFIG).filter((bomb) => bomb.plane === 0);
            const last = lead[lead.length - 1];
            expect(depot.at).toBeCloseTo(last.at + R.depot.after, 9);
            expect(Math.hypot(depot.point[0] - last.point[0], depot.point[2] - last.point[2])).toBeCloseTo(R.depot.beyond, 6);
            expect(depot.point[1]).toBeCloseTo(cityGround(depot.point[0], depot.point[2], CONFIG), 9);
        }
        expect(depots).toBe(10);
        // About once a run: one every few minutes, the first a few minutes in.
        const first = RA.depotOf(flight(R.depot.on), CONFIG);
        expect(first.at).toBeGreaterThan(120);
        expect(first.at).toBeLessThan(300);
    });

    test('ITS CLOUD IS SEEN WHOLE: inside the lens, in a wide frame at rest, standing well up over the city, and further than every bomb of its stick', () => {
        for (let k = R.depot.on; k < 40; k += R.depot.every) {
            const f = flight(k);
            const depot = RA.depotOf(f, CONFIG);
            const range = rangeOf(depot.point);
            const top = depot.point[1] + C.height + C.cap * 0.34 * 0.6;
            expect(Math.hypot(range + C.cap / 2, top - EYE[1])).toBeLessThan(CONFIG.lens.far);
            const up = Math.atan2(top - EYE[1], range);
            expect(up).toBeGreaterThan(12 * DEG);
            expect(up).toBeLessThan(CONFIG.lens.wideFov / 2 * DEG);
            expect(Math.abs(bearingOf(depot.point))).toBeLessThan(40 * DEG);
            for (const bomb of RA.bombsOf(f, CONFIG)) expect(range).toBeGreaterThan(rangeOf(bomb.point) - 1);
        }
    });

    test('THE CLOUD: the column shoots up to its height, the cap spreads wider than the stem, it holds, thins to nothing, and leans downwind more at its top; never under the ground', () => {
        const depot = RA.depotOf(flight(R.depot.on), CONFIG);
        const ground = depot.point[1];
        expect(RA.cloudAt(depot, -0.1, 0, C)).toBeNull();
        expect(RA.cloudAt(depot, C.hold + C.fade, 0, C)).toBeNull();
        const parts = RA.cloudParts(C);
        const total = parts.ring + parts.inner + parts.crown + parts.stem + parts.skirt;
        const topOf = (cloud) => Math.max(...cloud.puffs.map((p) => p.point[1]));
        // Climbing over `rise`, and up by then.
        const at = (age, wind = 0) => RA.cloudAt(depot, age, wind, C);
        expect(topOf(at(2))).toBeLessThan(topOf(at(6)));
        expect(topOf(at(6))).toBeLessThan(topOf(at(C.rise)));
        expect(topOf(at(C.rise)) - ground).toBeGreaterThan(C.height * 0.85);
        expect(topOf(at(C.rise)) - ground).toBeLessThan(C.height * 1.15);
        expect(at(C.rise).puffs).toHaveLength(total);
        // The cap wider than the stem: the rim's spread against the stem's.
        const full = at(C.rise * 2);
        const rim = full.puffs.slice(0, parts.ring);
        const stem = full.puffs.slice(parts.ring + parts.inner + parts.crown, parts.ring + parts.inner + parts.crown + parts.stem);
        const across = (list) => Math.max(...list.map((p) => p.point[0])) - Math.min(...list.map((p) => p.point[0]));
        expect(across(rim)).toBeGreaterThan(C.cap * 0.75);
        expect(across(rim)).toBeGreaterThan(across(stem) * 3);
        // Holding, then thinning to nothing.
        const strongest = (cloud) => Math.max(...cloud.puffs.map((p) => p.strength));
        expect(strongest(at(C.hold - 1))).toBeCloseTo(C.strength, 6);
        expect(strongest(at(C.hold + C.fade / 2))).toBeLessThan(C.strength * 0.6);
        expect(strongest(at(C.hold + C.fade - 0.05))).toBeLessThan(0.01);
        // Leaning: in a full wind its crown has gone further than its skirt.
        const windy = at(40, 1);
        const crown = windy.puffs.slice(parts.ring + parts.inner, parts.ring + parts.inner + parts.crown);
        const skirt = windy.puffs.slice(total - parts.skirt);
        const mean = (list) => list.reduce((sum, p) => sum + p.point[0], 0) / list.length;
        expect(mean(crown) - depot.point[0]).toBeGreaterThan(mean(skirt) - depot.point[0] + 50);
        // Never under the ground, at any moment, in any wind.
        for (let age = 0; age < C.hold + C.fade; age += 1.5) {
            for (const wind of [0, 1]) {
                for (const puff of at(age, wind).puffs) expect(puff.point[1]).toBeGreaterThanOrEqual(ground);
            }
        }
        // A phone's has fewer puffs.
        const phone = RA.cloudParts(C, C.thin);
        expect(phone.ring + phone.inner + phone.crown + phone.stem + phone.skirt).toBeLessThan(total * 0.75);
        expect(RA.cloudAt(depot, 20, 0, C, { thin: C.thin }).puffs.length).toBeLessThan(total);
    });

    test('ITS FIREBALL SWELLS IN, NEVER SWITCHED ON (the comfort rules\' line between an explosion and a flash), rides up inside the cap, cools away; its fire burns down; half under calmer effects', () => {
        const depot = RA.depotOf(flight(R.depot.on), CONFIG);
        const G = C.glow;
        const glowOf = (age, kind, calm = false) => RA.cloudAt(depot, age, 0, C, { calm }).glows.find((glow) => glow.kind === kind);
        const ball = (age, calm = false) => glowOf(age, 'ball', calm);
        expect(ball(1 / 60).strength).toBeLessThan(0.01);
        expect(ball(0.2).strength).toBeLessThan(0.15);
        // Never more than a fifth of its strength in any sixtieth of a second.
        let last = 0;
        for (let age = 0; age < G.cool; age += 1 / 60) {
            const now = ball(age).strength;
            expect(now - last).toBeLessThan(0.05);
            last = now;
        }
        expect(ball(G.swell).strength).toBeGreaterThan(0.9);
        expect(ball(G.cool + 0.1).strength).toBe(0);
        expect(ball(G.swell, true).strength).toBeCloseTo(ball(G.swell).strength / 2, 6);
        // Inside the cap as it rises.
        const now = RA.cloudAt(depot, 6, 0, C);
        const rim = now.puffs.slice(0, RA.cloudParts(C).ring);
        const capY = rim.reduce((sum, p) => sum + p.point[1], 0) / rim.length;
        expect(Math.abs(ball(6).point[1] - capY)).toBeLessThan(C.cap * 0.34);
        expect(ball(6).point[1]).toBeGreaterThan(glowOf(6, 'fire').point[1]);
        // The fire at its foot, at its strongest after the swell, and out after `burn`.
        expect(glowOf(G.swell, 'fire').strength).toBeGreaterThan(0.5);
        expect(glowOf(G.burn + 0.1, 'fire').strength).toBe(0);
    });

    test('NEVER MORE THAN TWO RAIDS AT ONCE, over an hour of the setting\'s clock (the view draws two)', () => {
        let most = 0;
        for (let time = 0; time < 3600; time += 2) most = Math.max(most, RA.raidsAt(time, CONFIG).length);
        expect(most).toBeLessThanOrEqual(2);
        expect(most).toBeGreaterThan(0);
        // A raid is listed from its flight's setting out to its last smoke.
        const f = flight(1);
        expect(RA.raidsAt(f.at - 0.01, CONFIG).some((raid) => raid.flight.k === 1)).toBe(false);
        expect(RA.raidsAt(f.at + 1, CONFIG).some((raid) => raid.flight.k === 1)).toBe(true);
        expect(RA.raidsAt(f.at + RA.raidLength(f, CONFIG) + 0.01, CONFIG).some((raid) => raid.flight.k === 1)).toBe(false);
    });
});

describe('as drawn, on real three.js', () => {
    let THREE;
    let createRaidView;
    beforeAll(async () => {
        THREE = await loadRealThree();
        globalThis.THREE = THREE;
        ({ createRaidView } = await import('../www/titan/js/raidview.js'));
    });
    afterAll(() => { delete globalThis.THREE; });

    // The first flight at once, and one that sets off a depot (`?depot`).
    const QA = { ...CONFIG, bombers: { ...B, first: 1 }, raids: { ...R, depot: { ...R.depot, on: 0 } } };
    const f0 = flightOf(0, QA.bombers, flightTime(0, QA.bombers));
    const bombs = RA.bombsOf(f0, QA);
    const depot = RA.depotOf(f0, QA);

    test('TWO DRAWS: smoke that takes light away, as the city\'s does, and blooms and a fireball that add it; each looking after its own fading', () => {
        const scene = new THREE.Scene();
        const view = createRaidView(scene, QA);
        expect(view.smoke.material.blending).toBe(THREE.SubtractiveBlending);
        expect(view.smoke.material.premultipliedAlpha).toBe(true);
        expect(view.glow.material.blending).toBe(THREE.AdditiveBlending);
        for (const mesh of [view.smoke, view.glow]) {
            expect(mesh.material.fog).toBe(false);
            expect(mesh.material.userData.selfFog).toBe(true);
            expect(mesh.material.depthWrite).toBe(false);
        }
        expect(scene.getObjectByName('raids')).toBe(view.group);
    });

    test('THE RAID AS IT COMES: nothing before the first bomb; blooms and smoke as they land, each heard once; the depot\'s cloud and fireball, heard once; no backlog for a page opened late', () => {
        const view = createRaidView(new THREE.Scene(), QA);
        const play = (from, to) => {
            const heard = [];
            for (let t = from; t <= to + 1e-9; t += 1 / 30) {
                view.sync({ time: t, wind: 0.3 });
                heard.push(...view.takeHeard());
            }
            return heard;
        };
        play(0, bombs[0].at - 0.2);
        expect(view.state()).toMatchObject({ blooms: 0, puffs: 0, glows: 0, raids: 1 });
        const heard = play(bombs[0].at - 0.2, depot.at + 4);
        expect(heard.filter((one) => one.kind === 'shellfall')).toHaveLength(bombs.length);
        expect(heard.filter((one) => one.kind === 'depot')).toHaveLength(1);
        expect(heard.find((one) => one.kind === 'depot').point).toEqual(depot.point);
        const s = view.state();
        expect(s.depots).toBe(1);
        expect(s.puffs).toBeGreaterThan(bombs.length);
        expect(s.glows).toBeGreaterThan(0);
        // Nothing heard twice.
        expect(play(depot.at + 4, depot.at + 6)).toEqual([]);
        // A page opened in the middle of it hears nothing of what is past.
        const late = createRaidView(new THREE.Scene(), QA);
        late.sync({ time: depot.at + 2, wind: 0 });
        expect(late.takeHeard()).toEqual([]);
        expect(late.state().depots).toBe(1);
        // Long after, all of this raid gone (the next flight's may be on).
        const gone = f0.at + RA.raidLength(f0, QA) + 1;
        view.sync({ time: gone, wind: 0 });
        expect(RA.raidsAt(gone, QA).some((raid) => raid.flight.k === 0)).toBe(false);
        expect(view.state().depots).toBe(0);
    });

    test('A BOMB\'S BLOOM IS WHERE IT LANDED, over the rooftops; UNDER CALMER EFFECTS there is none, though it smokes, and the fireball is half as strong', () => {
        const view = createRaidView(new THREE.Scene(), QA);
        const first = bombs[0];
        view.sync({ time: first.at + 0.3, wind: 0 });
        expect(view.state().blooms).toBeGreaterThan(0);
        const m = new THREE.Matrix4();
        view.glow.getMatrixAt(0, m);
        const at = new THREE.Vector3().setFromMatrixPosition(m);
        expect(Math.hypot(at.x - first.point[0], at.z - first.point[2])).toBeLessThan(1e-3);
        expect(at.y).toBeGreaterThan(first.ground + R.lift - 1e-3);
        view.sync({ time: first.at + 0.3, wind: 0, calm: true });
        expect(view.state().blooms).toBe(0);
        expect(view.state().puffs).toBeGreaterThan(0);
        // The fireball's color is its strength: half, calm.
        const color = () => {
            const c = new THREE.Color();
            view.glow.getColorAt(view.state().glows - 2, c);
            return c.r;
        };
        view.sync({ time: depot.at + C.glow.swell, wind: 0 });
        const bright = color();
        view.sync({ time: depot.at + C.glow.swell, wind: 0, calm: true });
        expect(color()).toBeCloseTo(bright / 2, 4);
    });

    test('A PHONE DRAWS FEWER OF THE CLOUD\'S PUFFS, and the fog puts the raids away with the sky\'s other things', () => {
        const desk = createRaidView(new THREE.Scene(), QA);
        const phone = createRaidView(new THREE.Scene(), QA, { mobile: true });
        desk.sync({ time: depot.at + 20, wind: 0 });
        phone.sync({ time: depot.at + 20, wind: 0 });
        expect(phone.state().puffs).toBeLessThan(desk.state().puffs);
        desk.show(false);
        expect(desk.group.visible).toBe(false);
        expect(desk.state().shown).toBe(false);
    });
});
