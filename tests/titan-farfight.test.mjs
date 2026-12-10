// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The other fight (www/titan/js/farfight.js and farfightview.js, Steve's
 * request of 2026-11-25: "another titan fighting another group of soldiers
 * in the background ... as long as it stays back in the city skyline area,
 * and never gets a health bar or turns fully toward the user").
 *
 * Where it fights is a matter of the eye and of the city: open ground
 * among the towers, to one side of the lanes, seen over the nearer towers.
 * What it does is a titan's own climb, stride, blows, knee and fall, and
 * IT NEVER FACES THE SEAT. It decides nothing, and every blow, shot and fall
 * is told to the sound as it is drawn.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const FF = await import('../www/titan/js/farfight.js');
const { ruined, towerBoxes, cityShore } = await import('../www/titan/js/skyline.js');
const { buildLanes } = await import('../www/titan/js/field.js');
const { risePlacement, stancePose } = await import('../www/titan/js/gait.js');
const { stanceOf } = await import('../www/titan/js/titans.js');
const { breachOf, climbDustOf } = await import('../www/titan/js/motes.js');
const { cityGround } = await import('../www/titan/js/skyline.js');
const { moundSpots } = await import('../www/titan/js/breach.js');

const F = CONFIG.farfight;
const DEG = Math.PI / 180;
const EYE_Y = CONFIG.seat.eyeHeight;
const bearingOf = (x, z) => Math.atan2(x, -z);
const bouts = FF.createBouts(CONFIG);
/** The first few bouts, in order. */
const first = (n) => {
    const out = [];
    let at = 0;
    for (let k = 0; k < n; k++) {
        const bout = bouts.at(at + 0.01);
        out.push(bout);
        at = bout.at + bout.ends;
    }
    return out;
};
const BOUTS = first(4);
/** Every `step` seconds of a bout while there is a titan, as `[t, titan]`. */
const through = (bout, step = 0.25) => {
    const out = [];
    for (let t = 0; t < bout.fallAt + bout.fallSeconds + bout.lie; t += step) out.push([t, FF.titanAt(bout, t, CONFIG)]);
    return out;
};

describe('WHERE IT FIGHTS', () => {
    const towers = ruined(CONFIG);
    const tall = towers.flatMap(towerBoxes).filter((box) => !box.plain && box.part !== 'rubble' && box.y - (box.pivot === undefined ? box.y : box.pivot) + box.h > 25);

    test('IN THE CITY, among its towers: beyond the waterfront, with dozens of towers round it', () => {
        for (const arena of F.arenas) {
            expect(arena.z).toBeLessThan(cityShore(arena.x, CONFIG) - 40);
            expect(towers.filter((t) => Math.hypot(t.x - arena.x, t.z - arena.z) < 350).length).toBeGreaterThan(25);
            // Back in the skyline, well beyond where a titan is released.
            expect(Math.hypot(arena.x, arena.z)).toBeGreaterThan(CONFIG.stages.release * 1.5);
        }
        // One to each side.
        expect(new Set(F.arenas.map((a) => Math.sign(a.x)))).toEqual(new Set([-1, 1]));
    });

    test('ON OPEN GROUND: every tower over 25 meters is more than 35 meters beyond the arena, further than a titan\'s arms reach', () => {
        for (const arena of F.arenas) {
            const near = tall.map((box) => {
                const dx = Math.max(0, Math.abs(arena.x - box.x) - box.w / 2);
                const dz = Math.max(0, Math.abs(arena.z - box.z) - box.d / 2);
                return Math.hypot(dx, dz);
            });
            expect(Math.min(...near)).toBeGreaterThan(arena.radius + 35);
        }
    });

    test('TO ONE SIDE OF THE LANES: its bearing is between two lanes\' where a titan is released, and three degrees clear of both', () => {
        const released = buildLanes(CONFIG).map((lane) => bearingOf(lane.from.x, lane.from.z)).sort((a, b) => a - b);
        for (const arena of F.arenas) {
            const b = bearingOf(arena.x, arena.z);
            const nearest = Math.min(...released.map((r) => Math.abs(r - b)));
            expect(nearest).toBeGreaterThan(3 * DEG);
            // And inside the widest frame at rest, so a wide screen sees it.
            expect(Math.abs(b)).toBeLessThan(40 * DEG);
        }
    });

    test('SEEN OVER THE NEARER TOWERS: most of a titan standing there shows above every tower in front of it', () => {
        const height = CONFIG.titans.kinds[F.kind].height;
        for (const [i, arena] of F.arenas.entries()) {
            const bout = BOUTS[i];
            const range = Math.hypot(arena.x, arena.z);
            const b = bearingOf(arena.x, arena.z);
            let hidden = bout.ground;
            for (const tower of towers) {
                const r = Math.hypot(tower.x, tower.z);
                if (r >= range - 30) continue;
                const half = Math.atan2(Math.max(tower.w, tower.d) / 2, r);
                if (Math.abs(bearingOf(tower.x, tower.z) - b) > half + 1 * DEG) continue;
                hidden = Math.max(hidden, EYE_Y + (tower.base + tower.stands - EYE_Y) / r * range);
            }
            expect((bout.ground + height - hidden) / height).toBeGreaterThan(0.6);
        }
    });
});

describe('ITS BOUTS', () => {
    test('THE SAME EVERY TIME: the first climbs at the config\'s moment, each next when the last has gone, in the next arena', () => {
        const again = FF.createBouts(CONFIG);
        expect(again.at(500)).toEqual(bouts.at(500));
        expect(BOUTS[0].at).toBe(F.first);
        for (let k = 1; k < BOUTS.length; k++) {
            expect(BOUTS[k].k).toBe(k);
            expect(BOUTS[k].at).toBeCloseTo(BOUTS[k - 1].at + BOUTS[k - 1].ends, 9);
            expect(BOUTS[k].arena).toBe(F.arenas[k % F.arenas.length]);
        }
        // Before the first, nothing; between two, nothing.
        expect(FF.titanAt(BOUTS[0], -1, CONFIG)).toBeNull();
        const gap = BOUTS[0].fallAt + BOUTS[0].fallSeconds + BOUTS[0].lie + 1;
        expect(FF.titanAt(BOUTS[0], gap, CONFIG)).toBeNull();
        expect(gap).toBeLessThan(BOUTS[0].ends);
    });

    test('A FIGHT, NOT A POSE: it climbs, strides, turns, strikes again and again, and goes down on a knee once, for minutes', () => {
        for (const bout of BOUTS) {
            const kinds = bout.moves.map((move) => move.kind);
            expect(kinds[0]).toBe('rise');
            expect(kinds.filter((k) => k === 'walk').length).toBeGreaterThanOrEqual(2);
            expect(kinds.filter((k) => k === 'strike').length).toBeGreaterThanOrEqual(5);
            expect(kinds.filter((k) => k === 'knee')).toHaveLength(1);
            expect(bout.fallAt - bout.rise).toBeGreaterThanOrEqual(F.fight[0]);
            // Every move begins where the last ended.
            for (let i = 1; i < bout.moves.length; i++) expect(bout.moves[i].t0).toBeCloseTo(bout.moves[i - 1].t1, 9);
        }
    });

    test('IT NEVER FACES THE SEAT: at every moment of every bout, its heading is at least `away` from the way to the seat, and a turn goes round behind it', () => {
        const near = [];
        for (const bout of BOUTS) {
            for (const [t, titan] of through(bout)) {
                if (!titan || titan.phase === 'fall' || titan.phase === 'lie') continue;
                const off = Math.abs(FF.wrap(titan.place.heading - FF.seatward(titan.place.x, titan.place.z)));
                if (off < F.away - 0.01) near.push([bout.k, t, off / DEG]);
            }
        }
        expect(near).toEqual([]);
        // Either side of the way to the seat, it turns the long way round.
        const s = FF.seatward(500, -1000);
        expect(Math.abs(FF.turnBetween(s + 80 * DEG, s - 80 * DEG, 500, -1000))).toBeCloseTo(200 * DEG, 9);
        expect(FF.turnBetween(s + 80 * DEG, s + 120 * DEG, 500, -1000)).toBeCloseTo(40 * DEG, 9);
        expect(FF.awayFrom(s + 10 * DEG, 500, -1000, F.away)).toBeCloseTo(FF.wrap(s + F.away), 9);
        expect(FF.awayFrom(s + 100 * DEG, 500, -1000, F.away)).toBeCloseTo(FF.wrap(s + 100 * DEG), 9);
    });

    test('IT KEEPS TO ITS ARENA, alive and fallen, and falls across its middle', () => {
        for (const bout of BOUTS) {
            let farthest = 0;
            let lying = 0;
            for (const [, titan] of through(bout, 0.5)) {
                if (!titan) continue;
                const off = Math.hypot(titan.place.x - bout.arena.x, titan.place.z - bout.arena.z);
                if (titan.phase === 'lie') lying = Math.max(lying, off);
                else farthest = Math.max(farthest, off);
            }
            expect(farthest).toBeLessThan(bout.arena.radius + 3);
            expect(lying).toBeLessThan(bout.arena.radius + 30);
            // It turned to the arena's middle before it fell, as far as it may.
            const last = FF.titanAt(bout, bout.fallAt - 0.01, CONFIG);
            const want = FF.awayFrom(Math.atan2(bout.arena.x - last.place.x, bout.arena.z - last.place.z), last.place.x, last.place.z, F.away);
            expect(Math.abs(FF.wrap(last.place.heading - want))).toBeLessThan(0.02);
        }
    });

    test('ITS FEET ARE ON THE CITY\'S GROUND, which is higher than the airfield there', () => {
        for (const bout of BOUTS.slice(0, 2)) {
            expect(bout.ground).toBeGreaterThan(5);
            const off = [];
            for (const [t, titan] of through(bout, 0.5)) {
                if (!titan || titan.phase !== 'fight') continue;
                const joints = FF.jointsAt(bout, titan);
                const lowest = Math.min(joints.soleL[1], joints.soleR[1]) + bout.ground;
                if (Math.abs(lowest - bout.ground) > 0.6) off.push([t, lowest - bout.ground]);
            }
            expect(off).toEqual([]);
        }
    });

    test('IT MOVES AS THE FIELD\'S TITANS DO: its climb is gait.js\'s and its blows are titans.js\'s own stances', () => {
        const bout = BOUTS[0];
        const rise = bout.moves[0];
        const titan = FF.titanAt(bout, rise.t1 * 0.5, CONFIG);
        const said = risePlacement(bout.build, rise.stride, 0.5, CONFIG.gait);
        expect(titan.pose).toEqual(said.pose);
        expect(titan.place.y).toBeCloseTo(said.place.y + bout.ground, 9);
        const strike = bout.moves.find((move) => move.kind === 'strike');
        const at = FF.titanAt(bout, strike.t0 + CONFIG.strike.windup + 0.3, CONFIG);
        const stance = stancePose(bout.build, stanceOf({ state: 'striking', t: 0.3 }, CONFIG));
        expect(Object.keys(at.pose).sort()).toEqual(Object.keys(stance).sort());
        for (const [bone, angles] of Object.entries(stance)) {
            for (const [axis, angle] of Object.entries(angles)) expect(at.pose[bone][axis]).toBeCloseTo(angle, 9);
        }
        expect(at.place.heading).toBeCloseTo(strike.heading, 9);
    });

    test('IT IS WORN DOWN AS IT FIGHTS: whole as it climbs, a sixth left as it falls, and then it crumbles away', () => {
        for (const bout of BOUTS.slice(0, 2)) {
            let share = 1;
            let rising = true;
            for (const [, titan] of through(bout, 1)) {
                if (!titan) continue;
                if (titan.phase === 'rise') expect(titan.share).toBe(1);
                if (titan.phase === 'fight') {
                    expect(titan.share).toBeLessThanOrEqual(share + 1e-12);
                    share = titan.share;
                    rising = false;
                }
            }
            expect(rising).toBe(false);
            expect(share).toBeCloseTo(F.last, 1);
            const lying = FF.titanAt(bout, bout.fallAt + bout.fallSeconds + bout.lie * 0.5, CONFIG);
            expect(lying.phase).toBe('lie');
            expect(lying.crumble).toBeCloseTo(0.5, 6);
            expect(lying.share).toBe(0);
            expect(FF.titanAt(bout, bout.fallAt + 0.1, CONFIG).phase).toBe('fall');
        }
    });
});

describe('BROUGHT DOWN WITH A WON RUN (farfight.js fellBout, TASKS T9b)', () => {
    const bout = bouts.at(F.first + 60);
    const titanOf = (one, t) => FF.titanAt(one, t, CONFIG);

    test('IT FALLS THERE AND THEN, from whatever it was doing: the same up to that moment, falling at it, lying after, and gone as a fall is', () => {
        for (const at of [bout.rise + 3, bout.rise + 41.7, bout.fallAt - 5]) {
            const felled = FF.fellBout(bout, at);
            expect(felled.fallAt).toBe(at);
            expect(felled.sinks).toBe(false);
            for (const t of [0, bout.rise / 2, at - 0.5]) expect(titanOf(felled, t)).toEqual(titanOf(bout, t));
            const was = titanOf(bout, at - 1e-6);
            const falling = titanOf(felled, at + 1e-6);
            expect(falling.phase).toBe('fall');
            expect(Math.hypot(falling.place.x - was.place.x, falling.place.z - was.place.z)).toBeLessThan(0.05);
            expect(falling.out).toBe(false);
            expect(titanOf(felled, at + felled.fallSeconds + 0.5).phase).toBe('lie');
            expect(titanOf(felled, at + felled.fallSeconds + felled.lie + 0.1)).toBeNull();
            // Down, not standing: its head lower than the lowest it holds it alive.
            const down = FF.jointsAt(felled, titanOf(felled, at + felled.fallSeconds + 0.5)).headTop[1] - bout.ground;
            expect(down).toBeLessThan(bout.build.height * 0.35);
            // Its soldiers fire on it no more.
            for (const post of bout.posts) expect(FF.firing(felled, post, at + 1, titanOf(felled, at + 1), F)).toBe(false);
        }
    });

    test('ONE STILL CLIMBING OUT SINKS BACK INTO THE GROUND, and one already falling or gone is left as it was', () => {
        const felled = FF.fellBout(bout, bout.rise * 0.6);
        expect(felled.sinks).toBe(true);
        const sunk = titanOf(felled, bout.rise * 0.6 + felled.fallSeconds);
        const top = FF.jointsAt(felled, sunk).headTop[1] - bout.ground;
        expect(top).toBeLessThan(0);
        expect(FF.fellBout(bout, bout.fallAt + 1)).toBe(bout);
        expect(FF.fellBout(bout, bout.ends - 1)).toBe(bout);
        // One not begun yet never climbs out.
        const never = FF.fellBout(bout, -4);
        expect(never.never).toBe(true);
        for (let t = -4; t < bout.ends; t += 7) expect(titanOf(never, t)).toBeNull();
    });
});

describe('ITS SOLDIERS', () => {
    const bout = BOUTS[0];

    test('ALL ON THE FAR SIDE OF IT, so turning on them never turns it to the seat', () => {
        for (const b of BOUTS) {
            expect(b.posts).toHaveLength(F.posts.count);
            for (const post of b.posts) {
                const toward = FF.seatward(b.arena.x, b.arena.z);
                const off = Math.abs(FF.wrap(Math.atan2(post.x - b.arena.x, post.z - b.arena.z) - toward));
                expect(off).toBeGreaterThanOrEqual(F.away + F.posts.margin - 1e-9);
                const reach = Math.hypot(post.x - b.arena.x, post.z - b.arena.z);
                expect(reach).toBeGreaterThanOrEqual(F.posts.ring[0] - 1e-9);
                expect(reach).toBeLessThanOrEqual(F.posts.ring[1] + 1e-9);
            }
        }
        expect(new Set(bout.posts.map((post) => post.kind))).toEqual(new Set(['rifles', 'gun', 'rockets']));
    });

    test('THEY FIRE ONLY WHILE IT IS OUT OF THE GROUND, in bursts, and a post a blow lands on is quiet a while', () => {
        const post = bout.posts[0];
        const early = FF.titanAt(bout, bout.rise * 0.2, CONFIG);
        expect(early.out).toBe(false);
        // Not one post, all the while it is still mostly in the ground.
        let shots = 0;
        for (let t = 0; t < bout.rise * F.outAt - 0.05; t += 0.1) {
            const titan = FF.titanAt(bout, t, CONFIG);
            for (const one of bout.posts) if (FF.firing(bout, one, t, titan, F)) shots += 1;
        }
        expect(shots).toBe(0);
        // And from then, some.
        let later = 0;
        for (let t = bout.rise * F.outAt + 0.05; t < bout.rise + 8; t += 0.1) {
            const titan = FF.titanAt(bout, t, CONFIG);
            for (const one of bout.posts) if (FF.firing(bout, one, t, titan, F)) later += 1;
        }
        expect(later).toBeGreaterThan(0);
        // In the fight, on and off.
        const seen = new Set();
        for (let t = bout.rise; t < bout.rise + 40; t += 0.1) seen.add(FF.firing(bout, post, t, FF.titanAt(bout, t, CONFIG), F));
        expect(seen).toEqual(new Set([true, false]));
        // Silenced by a blow.
        const blow = bout.moves.find((move) => move.kind === 'strike');
        const hit = bout.posts[blow.post];
        const during = [];
        for (let t = blow.lands + 0.01; t < blow.lands + F.silence; t += 0.5) during.push(FF.firing(bout, hit, t, FF.titanAt(bout, t, CONFIG), F));
        expect(during.every((on) => on === false)).toBe(true);
        expect(FF.silenced(bout, hit, blow.lands + F.silence + 0.01, F)).toBe(bout.moves.some((m) => m.kind === 'strike' && m.post === hit.i && m.lands > blow.lands && m.lands <= blow.lands + F.silence + 0.01));
        // And nobody fires at a titan that is falling.
        expect(FF.firing(bout, post, bout.fallAt + 0.5, FF.titanAt(bout, bout.fallAt + 0.5, CONFIG), F)).toBe(false);
    });

    test('A BURST\'S START is found once, in the frame it falls in', () => {
        const post = bout.posts[1];
        const starts = [];
        for (let t = 0; t < 60; t += 1 / 30) starts.push(...FF.burstsBetween(post, t, t + 1 / 30));
        for (let i = 1; i < starts.length; i++) expect(starts[i] - starts[i - 1]).toBeCloseTo(post.period, 6);
        expect(starts.length).toBeGreaterThanOrEqual(Math.floor(60 / post.period) - 1);
    });

    test('THE TRACERS climb from the post to where it aims, each a short streak, and move up the line as time goes', () => {
        const titan = FF.titanAt(bout, bout.rise + 20, CONFIG);
        const post = bout.posts[2];
        const aim = FF.aimOf(bout, FF.jointsAt(bout, titan), post);
        // At the titan's chest or head, high above the ground.
        expect(aim[1]).toBeGreaterThan(bout.ground + 40);
        expect(Math.hypot(aim[0] - titan.place.x, aim[2] - titan.place.z)).toBeLessThan(30);
        const T = F.tracers;
        const a = FF.tracersOf(post, bout.ground, aim, 10, T);
        const b = FF.tracersOf(post, bout.ground, aim, 10.03, T);
        expect(a).toHaveLength(T.dashes);
        const muzzle = [post.x, bout.ground + T.muzzle, post.z];
        const length = Math.hypot(aim[0] - muzzle[0], aim[1] - muzzle[1], aim[2] - muzzle[2]);
        for (const dash of a) {
            expect(Math.hypot(dash.to[0] - dash.from[0], dash.to[1] - dash.from[1], dash.to[2] - dash.from[2])).toBeLessThanOrEqual(T.length + 1e-6);
            const along = Math.hypot(dash.to[0] - muzzle[0], dash.to[1] - muzzle[1], dash.to[2] - muzzle[2]);
            expect(along).toBeLessThanOrEqual(length + 1e-6);
        }
        expect(b[0].to).not.toEqual(a[0].to);
    });
});

describe('as it is drawn, on real three.js', () => {
    let THREE;
    let module;
    beforeAll(async () => {
        THREE = await loadRealThree();
        globalThis.THREE = THREE;
        module = await import('../www/titan/js/farfightview.js');
    });
    afterAll(() => { delete globalThis.THREE; });

    const make = (config = CONFIG) => {
        const scene = new THREE.Scene();
        const emitted = [];
        const view = module.createFarFightView(scene, config, { motes: { emit: (list, time) => emitted.push({ list, time }) } });
        return { scene, view, emitted };
    };
    const play = (view, from, to, more = {}) => {
        const heard = [];
        for (let t = from; t <= to; t += 1 / 30) {
            view.sync({ clock: t, time: t, delta: 1 / 30, strength: 0.65, ...more });
            heard.push(...view.takeHeard());
        }
        return heard;
    };

    test('A TITAN\'S OWN VIEW, AND ITS SOLDIERS\' LIGHT: the stone takes the fog, the tracers and flashes look after their own', () => {
        const { scene, view } = make();
        expect(scene.getObjectByName('far-fight')).toBe(view.group);
        expect(view.titan.group.parent).toBe(view.group);
        expect(view.titan.stone.fog).toBe(true);
        expect(view.tracers.name).toBe('far-tracers');
        expect(view.tracers.material.fog).toBe(false);
        expect(view.tracers.material.userData.selfFog).toBe(true);
        expect(view.tracers.material.blending).toBe(THREE.AdditiveBlending);
        expect(view.bursts.mesh.name).toBe('far-flashes');
        expect(view.bursts.mesh.parent).toBe(view.group);
    });

    test('NOTHING BEFORE THE FIRST CLIMBS; then a titan climbing in its arena; then its soldiers firing, their blows heard, and its fall', () => {
        const { view, emitted } = make();
        play(view, 0, F.first - 0.5);
        expect(view.titan.group.visible).toBe(false);
        expect(view.state()).toMatchObject({ bout: 0, phase: null, tracers: 0 });
        const bout = BOUTS[0];
        play(view, F.first - 0.5, F.first + bout.rise * 0.6);
        expect(view.titan.group.visible).toBe(true);
        expect(view.state().phase).toBe('rise');
        const blow = bout.moves.find((move) => move.kind === 'strike');
        const heard = play(view, F.first + bout.rise * 0.6, F.first + blow.lands + 0.1);
        expect(view.state().phase).toBe('fight');
        // Its blows, each heard where it lands (its heave out of the ground,
        // heard at the pit, is the other crump: TASKS T9a).
        const pit = bout.moves[0].stride.from;
        const blows = heard.filter((one) => one.kind === 'farblow' && Math.hypot(one.point[0] - pit.x, one.point[2] - pit.z) > 1);
        expect(blows).toHaveLength(bout.moves.filter((m) => m.kind === 'strike' && m.lands <= blow.lands + 0.1).length);
        expect(heard.some((one) => one.kind === 'farshot')).toBe(true);
        expect(emitted.length).toBeGreaterThan(0);
        // Its fall, heard once, and then it crumbles away.
        const fallen = play(view, F.first + bout.fallAt - 0.2, F.first + bout.fallAt + bout.fallSeconds + 0.5);
        expect(fallen.filter((one) => one.kind === 'farfall')).toHaveLength(1);
        play(view, F.first + bout.fallAt + bout.fallSeconds + 0.5, F.first + bout.fallAt + bout.fallSeconds + bout.lie + 0.5);
        expect(view.titan.group.visible).toBe(false);
        expect(view.state().tracers).toBe(0);
    });

    describe('IT CLIMBS OUT OF BROKEN GROUND (TASKS T9a, Steve: the ground it came out of "looks like plain and flat")', () => {
        const bout = BOUTS[0];
        const B = CONFIG.motes.breach;
        const rising = bout.moves[0].stride;
        const spot = rising.from;
        const floor = cityGround(spot.x, spot.z, CONFIG);
        const dusty = bout.build.height * F.breach.dust;
        const lifted = (list) => list.map((one) => ({ ...one, at: [one.at[0], one.at[1] + floor, one.at[2]] }));
        const puffOf = (n, share = 1) => lifted(climbDustOf(spot, dusty, F.seed + bout.k * 6151 + n, B, share));
        const burstOf = (i, kind) => lifted(breachOf(spot, dusty, kind, F.seed + bout.k * 977 + i, B))
            .map((one) => ({ ...one, floor: one.floor === undefined ? undefined : one.floor + floor }));
        const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

        test('the field\'s breach, larger, to be read from a kilometer: nothing before the bout, then slabs coming up with the climb, set on the hill', () => {
            expect(F.breach.ground).toBeGreaterThan(1.5);
            expect(F.breach.dust).toBeLessThan(F.breach.ground);
            const { view } = make();
            play(view, 0, F.first - 0.1);
            expect(view.state().breaches).toMatchObject({ open: 0 });
            expect(view.breaches.group.parent).toBe(view.group);
            const shown = () => {
                const matrix = new THREE.Matrix4();
                let n = 0;
                for (let i = 0; i < view.breaches.slabs.count; i++) {
                    view.breaches.slabs.getMatrixAt(i, matrix);
                    if (Math.abs(matrix.elements[5]) > 1e-9) n += 1;
                }
                return n;
            };
            play(view, F.first - 0.1, F.first + bout.rise * 0.3);
            expect(view.state().breaches).toMatchObject({ open: 1 });
            const part = shown();
            expect(part).toBeGreaterThan(0);
            expect(part).toBeLessThan(CONFIG.breach.mound.count);
            play(view, F.first + bout.rise * 0.3, F.first + bout.rise + 1);
            expect(shown()).toBe(CONFIG.breach.mound.count);
            // On the hill, not under it: every slab's middle is near the
            // ground under it.
            const matrix = new THREE.Matrix4();
            const at = new THREE.Vector3();
            // And at the larger breach's own reach: out at its ring, round
            // the pit a titan this size times `ground` would leave, each
            // slab as high as it stands over the ground under it.
            const size = bout.build.height * F.breach.ground;
            const ring = CONFIG.breach.mound.ring.map((share) => share * size);
            const made = moundSpots(spot, size, rising.dir, CONFIG.breach.mound.seed + 131, CONFIG.breach.mound, CONFIG.world.runway.half);
            for (let i = 0; i < CONFIG.breach.mound.count; i++) {
                view.breaches.slabs.getMatrixAt(i, matrix);
                at.setFromMatrixPosition(matrix);
                expect(at.y).toBeCloseTo(cityGround(made[i].x, made[i].z, CONFIG) + made[i].y, 3);
                const out = Math.hypot(at.x - spot.x, at.z - spot.z);
                expect(out).toBeGreaterThanOrEqual(ring[0] - 1e-3);
                expect(out).toBeLessThanOrEqual(ring[1] + 1e-3);
            }
            // Each arena keeps its own: the next bout breaks the other.
            const two = BOUTS[1];
            play(view, two.at - 0.1, two.at + 1);
            expect(view.state().breaches).toMatchObject({ open: 2, used: 2 });
        });

        test('DUST ROLLS OUT OF THE PIT, a puff every `every` seconds of the climb and none after, on the hill and not under it', () => {
            const { view, emitted } = make();
            play(view, F.first - 0.2, F.first + bout.rise + 3);
            const puffs = Math.floor(bout.rise / B.every);
            for (let n = 1; n <= puffs; n++) {
                const want = puffOf(n);
                const found = emitted.filter((one) => same(one.list, want));
                expect([n, found.length]).toEqual([n, 1]);
                // Born at its own moment of the climb, to a frame.
                expect(Math.abs(found[0].time - (F.first + n * B.every))).toBeLessThan(1e-6);
            }
            expect(emitted.some((one) => same(one.list, puffOf(puffs + 1)))).toBe(false);
            for (const n of [1, puffs]) for (const billow of puffOf(n)) expect(billow.at[1]).toBeGreaterThanOrEqual(floor);
        });

        test('A JUMP INTO THE CLIMB PUTS BACK THE DUST STILL IN THE AIR, each as old as it would be; and a clock that has not moved throws nothing', () => {
            const { view, emitted } = make();
            view.sync({ clock: 0, time: 0, delta: 0, strength: 0.65 });
            const at = F.first + 5;
            view.sync({ clock: at, time: 100, delta: 1 / 30, strength: 0.65 });
            const back = Math.floor((5 - B.dust.life[1]) / B.every);
            for (let n = Math.max(1, back + 1); n * B.every <= 5; n++) {
                const found = emitted.filter((one) => same(one.list, puffOf(n)));
                expect([n, found.length]).toEqual([n, 1]);
                expect(found[0].time).toBeCloseTo(100 - (5 - n * B.every), 9);
            }
            // None so old it would already be gone.
            expect(emitted.every((one) => one.time >= 100 - B.dust.life[1] - 1e-9)).toBe(true);
            // And no moment of the climb jumped over is thrown at once.
            expect(emitted.some((one) => one.list.some((mote) => mote.solid))).toBe(false);
            const count = emitted.length;
            view.sync({ clock: at, time: 100, delta: 1 / 30, strength: 0.65 });
            view.sync({ clock: at, time: 100, delta: 1 / 30, strength: 0.65 });
            expect(emitted.length).toBe(count);
        });

        test('THE LIGHT UP OUT OF THE PIT is drawn at the pit, on the hill, not in the hill under it', () => {
            const { view } = make();
            const crack = CONFIG.rise.moments.find((moment) => moment.kind === 'crack');
            play(view, F.first - 0.2, F.first + crack.at * bout.rise + 0.3);
            const mesh = view.breaches.glow.mesh;
            const matrix = new THREE.Matrix4();
            const at = new THREE.Vector3();
            let drawn = 0;
            for (let i = 0; i < mesh.count; i++) {
                mesh.getMatrixAt(i, matrix);
                // A hidden one is all zeros (decompose calls that scale 1).
                if (Math.hypot(matrix.elements[0], matrix.elements[1], matrix.elements[2]) < 1e-6) continue;
                at.setFromMatrixPosition(matrix);
                drawn += 1;
                expect(at.y).toBeGreaterThan(floor);
                expect(Math.hypot(at.x - spot.x, at.z - spot.z)).toBeLessThan(1);
            }
            expect(drawn).toBe(1);
        });

        test('EACH MOMENT OF THE CLIMB throws the breach\'s burst once, on the hill; its cracking and its heave light the pit (never under calm); the heave is heard', () => {
            const { view, emitted } = make();
            let lit = 0;
            let was = 0;
            const heard = [];
            for (let t = F.first - 0.2; t <= F.first + bout.rise - 0.05; t += 1 / 30) {
                view.sync({ clock: t, time: t, delta: 1 / 30, strength: 0.65 });
                heard.push(...view.takeHeard());
                const now = view.state().breaches.lit;
                if (now > was) lit += now - was;
                was = now;
            }
            CONFIG.rise.moments.forEach((moment, i) => {
                if (moment.at * bout.rise > bout.rise - 0.05) return;
                const found = emitted.filter((one) => same(one.list, burstOf(i, moment.kind)));
                expect([moment.kind, found.length]).toEqual([moment.kind, 1]);
                expect(found[0].list.filter((one) => one.solid).every((one) => one.floor === floor)).toBe(true);
            });
            expect(lit).toBe(CONFIG.rise.moments.filter((m) => m.kind === 'crack' || m.kind === 'heave').length);
            const heave = heard.filter((one) => one.kind === 'farblow');
            expect(heave).toHaveLength(1);
            expect(heave[0].point).toEqual([spot.x, floor, spot.z]);
            const calm = make();
            let calmLit = 0;
            for (let t = F.first - 0.2; t <= F.first + bout.rise; t += 1 / 30) {
                calm.view.sync({ clock: t, time: t, delta: 1 / 30, strength: 0.65, calm: true });
                calmLit = Math.max(calmLit, calm.view.state().breaches.lit);
            }
            expect(calmLit).toBe(0);
            // Less dust under calm, never none.
            const n = 3;
            expect(calm.emitted.some((one) => same(one.list, puffOf(n, CONFIG.ambient.calm)))).toBe(true);
        });
    });

    test('TRACERS WHILE ITS SOLDIERS FIRE, a streak a dash, and none once they stop', () => {
        const { view } = make();
        const bout = BOUTS[0];
        let most = 0;
        for (let t = F.first + bout.rise + 5; t < F.first + bout.rise + 25; t += 1 / 30) {
            view.sync({ clock: t, time: t, delta: 1 / 30, strength: 0.65 });
            const s = view.state();
            most = Math.max(most, s.tracers);
        }
        expect(most).toBeGreaterThanOrEqual(F.tracers.dashes);
        // A streak is drawn where tracersOf says.
        const positions = view.tracers.geometry.getAttribute('position');
        expect(positions.count).toBe(F.posts.count * (F.tracers.dashes + 1) * 4);
    });

    test('A NEW BOUT IS A NEW TITAN, WHOLE: its seams shown and its plates back on, wherever the last one crumbled', () => {
        const { view } = make();
        const [one, two] = BOUTS;
        play(view, F.first + one.fallAt + one.fallSeconds + one.lie * 0.6, F.first + one.fallAt + one.fallSeconds + one.lie * 0.6 + 0.2);
        expect(view.titan.crests.length + view.titan.plates.length).toBeGreaterThan(0);
        play(view, two.at + two.rise * 0.9, two.at + two.rise * 0.9 + 0.2);
        expect(view.state().bout).toBe(1);
        const seams = [];
        view.titan.group.traverse((o) => { if (o.name && o.name.startsWith('seam-')) seams.push(o.visible); });
        expect(seams.length).toBeGreaterThan(0);
        expect(seams.every(Boolean)).toBe(true);
        expect(view.titan.plates.every(({ mesh }) => mesh.visible)).toBe(true);
    });

    test('PUT AWAY WITH THE BACKGROUND AND UNDER THE FOG: nothing drawn, nothing heard; and under calmer effects no flash, though it fights on', () => {
        const bout = BOUTS[0];
        const from = F.first + bout.rise + 2;
        const off = make();
        const silent = play(off.view, from, from + 30, { strength: 0 });
        expect(off.view.group.visible).toBe(false);
        expect(silent).toEqual([]);
        expect(off.view.state()).toMatchObject({ firing: 0, shown: false });
        const fog = make();
        fog.view.show(false);
        expect(play(fog.view, from, from + 30)).toEqual([]);
        expect(fog.view.group.visible).toBe(false);
        fog.view.show(true);
        expect(fog.view.group.visible).toBe(true);
        const calm = make();
        const heard = [];
        let flashes = 0;
        for (let t = from; t <= from + 30; t += 1 / 30) {
            calm.view.sync({ clock: t, time: t, delta: 1 / 30, strength: 0.65, calm: true });
            heard.push(...calm.view.takeHeard());
            flashes = Math.max(flashes, calm.view.bursts.active());
        }
        expect(flashes).toBe(0);
        // Blows did land in that half minute, and were heard.
        expect(heard.some((one) => one.kind === 'farblow')).toBe(true);
        // And without calmer effects the same half minute does flash: the
        // pool draws them (a seat given it as a bare array drew none).
        const lit = make();
        let most = 0;
        for (let t = from; t <= from + 30; t += 1 / 30) {
            lit.view.sync({ clock: t, time: t, delta: 1 / 30, strength: 0.65 });
            most = Math.max(most, lit.view.bursts.active());
        }
        expect(most).toBeGreaterThan(2);
        expect(heard.length).toBeGreaterThan(0);
        expect(calm.view.state().tracers + calm.view.state().firing).toBeGreaterThan(0);
    });

    test('A JUMP OF THE CLOCK SETS NOTHING OFF: a page opened a minute into a bout begins quietly', () => {
        const { view } = make();
        const bout = BOUTS[0];
        view.sync({ clock: 1, time: 1, delta: 1 / 30, strength: 0.65 });
        view.sync({ clock: F.first + bout.rise + 60, time: 60, delta: 1 / 30, strength: 0.65 });
        expect(view.takeHeard()).toEqual([]);
        expect(view.bursts.active()).toBe(0);
    });
});
