// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The weapon icons, and each weapon's own fire, as they are seen
 * (www/titan/js/weaponview.js, TASKS T4).
 *
 * The rules decide what an icon is, what takes it, where a rocket is and
 * what a shot hurt (tests/titan-pickups, tests/titan-sim). What is held
 * here is what a visitor is shown of it: an emblem inside a ring as wide as
 * the ball a round must meet, three emblems told apart by shape, a ring
 * that counts an icon's seconds down, a rocket that can be followed with
 * the eye, a trail laid by distance and so the same on every screen, and
 * the comfort rule kept by the numbers (a flak shell's light is small,
 * because four go off a second).
 *
 * The arithmetic is asserted on numbers. The view is built on real
 * three.js, since the test stub keeps no positions to read back.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { TITAN_CONFIG: SHIPPED } = await import('../www/titan/js/config.js');
// THE GAME SHIPS WITH ITS FOG OFF (Steve, 2026-11-24), and the fog is kept:
// `?fog=on` shows it, and the stages of a titan's arrival are still named by
// its distances. So this suite, which is about what the fog does, turns it
// on. What ships is held at the foot of the file.
const CONFIG = { ...SHIPPED, fog: { ...SHIPPED.fog, on: true } };
const {
    ticksLeft, tickAt, rocketShown, rocketGlow, trailOwed, beamSegments, beamAt, beamVisibility,
    PICKUPS, PER_SEGMENT, createWeaponView
} = await import('../www/titan/js/weaponview.js');
const { burstAt } = await import('../www/titan/js/effects.js');
const { visibility } = await import('../www/titan/js/field.js');

const DEG = Math.PI / 180;
const LOOK = CONFIG.weaponView;
const P = CONFIG.pickups;
const W = CONFIG.weapons;
const EYE = { x: 0, y: CONFIG.seat.eyeHeight, z: 0 };
const RADIUS = P.size / 2;

describe('the ring that counts an icon\'s seconds down', () => {
    const N = LOOK.icon.ring.ticks;

    test('every mark lit as it appears, none as it leaves, and never none while any time is left', () => {
        expect(ticksLeft(P.live, P.live, N)).toBe(N);
        expect(ticksLeft(P.live / 2, P.live, N)).toBe(N / 2);
        expect(ticksLeft(0.01, P.live, N)).toBe(1);
        expect(ticksLeft(0, P.live, N)).toBe(0);
        expect(ticksLeft(-3, P.live, N)).toBe(0);
        // More time than it has is still only every mark.
        expect(ticksLeft(P.live * 2, P.live, N)).toBe(N);
        expect(ticksLeft(5, 0, N)).toBe(0);
    });

    test('they go out one at a time, evenly, across its ten seconds', () => {
        let before = N;
        const changes = [];
        for (let left = P.live; left >= 0; left -= 1 / 60) {
            const lit = ticksLeft(left, P.live, N);
            expect(before - lit === 0 || before - lit === 1).toBe(true);
            if (lit !== before) changes.push(P.live - left);
            before = lit;
        }
        expect(changes).toHaveLength(N - 1);
        for (let i = 1; i < changes.length; i++) expect(changes[i] - changes[i - 1]).toBeCloseTo(P.live / N, 1);
        // Enough marks that one going out is seen, few enough to count.
        expect(N).toBeGreaterThanOrEqual(10);
        expect(N).toBeLessThanOrEqual(30);
    });

    test('the first mark is at the top, they run clockwise, and each stands on its radius', () => {
        const top = tickAt(0, N, RADIUS);
        expect(top.x).toBeCloseTo(0, 12);
        expect(top.y).toBeCloseTo(RADIUS, 12);
        expect(top.turn).toBeCloseTo(0, 12);
        // A quarter of the way round is to the right, as the visitor sees it.
        const right = tickAt(N / 4, N, RADIUS);
        expect(right.x).toBeCloseTo(RADIUS, 12);
        expect(right.y).toBeCloseTo(0, 12);
        for (let i = 0; i < N; i++) {
            const at = tickAt(i, N, RADIUS);
            expect(Math.hypot(at.x, at.y)).toBeCloseTo(RADIUS, 12);
            // Turned by `turn`, a mark's own up is its radius.
            expect(-Math.sin(at.turn)).toBeCloseTo(at.x / RADIUS, 12);
            expect(Math.cos(at.turn)).toBeCloseTo(at.y / RADIUS, 12);
        }
    });
});

describe('THE THREE EMBLEMS ARE TOLD APART BY SHAPE (PRD 11.2.6)', () => {
    const emblems = LOOK.icon.emblems;
    /** The box a part's corners reach once its emblem has leaned: `[x, y, z]` half extents from the middle. */
    function reachOf(weapon) {
        const lean = emblems[weapon].lean;
        const reach = [0, 0, 0];
        for (const part of emblems[weapon].parts) {
            for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
                const x = part.at[0] + sx * part.size[0] / 2;
                const y = part.at[1] + sy * part.size[1] / 2;
                const z = part.at[2] + sz * part.size[2] / 2;
                const leaned = [x * Math.cos(lean) - y * Math.sin(lean), x * Math.sin(lean) + y * Math.cos(lean), z];
                leaned.forEach((v, i) => { reach[i] = Math.max(reach[i], Math.abs(v)); });
            }
        }
        return reach;
    }

    test('one for each weapon an icon can give, and no other', () => {
        expect(Object.keys(emblems).sort()).toEqual([...PICKUPS].sort());
        expect(PICKUPS).toEqual(Object.keys(W));
    });

    test('every one fits inside the ring, whichever way it has turned', () => {
        const room = RADIUS - LOOK.icon.ring.tick[1] / 2;
        for (const weapon of PICKUPS) {
            const [x, y, z] = reachOf(weapon);
            // It turns about the upright, so its width is the larger of x and z.
            expect([weapon, Math.hypot(Math.max(x, z), y) < room * 1.25]).toEqual([weapon, true]);
            expect([weapon, Math.max(x, y, z) < room]).toEqual([weapon, true]);
        }
    });

    test('a rocket stands on its fins: taller than it is wide, widest at the foot, with a narrower nose', () => {
        const [body, nose, fin] = emblems.rockets.parts;
        expect(emblems.rockets.lean).toBe(0);
        expect(body.size[1]).toBeGreaterThan(body.size[0] * 1.8);
        expect(nose.at[1]).toBeGreaterThan(body.at[1]);
        expect(nose.size[0]).toBeLessThan(body.size[0]);
        expect(fin.at[1]).toBeLessThan(body.at[1]);
        expect(fin.size[0]).toBeGreaterThan(body.size[0] * 2);
        // Fins both ways, so it has them from every side as it turns.
        expect(emblems.rockets.parts[3].size[2]).toBe(fin.size[0]);
    });

    test('a burst is the same from every side: three crossed bars, as wide as it is tall as it is deep', () => {
        const [x, y, z] = reachOf('flak');
        expect(x).toBeCloseTo(y, 9);
        expect(y).toBeCloseTo(z, 9);
        const bars = emblems.flak.parts.slice(0, 3);
        expect(bars.map((bar) => bar.size.indexOf(Math.max(...bar.size)))).toEqual([0, 1, 2]);
    });

    test('a lance is long, thin, and leaning, which neither of the others is', () => {
        const shaft = emblems.lance.parts[0];
        expect(shaft.size[1]).toBeGreaterThan(shaft.size[0] * 8);
        expect(emblems.lance.lean).toBeGreaterThan(0.4);
        expect(emblems.lance.lean).toBeLessThan(0.9);
        expect(emblems.rockets.lean).toBe(0);
        expect(emblems.flak.lean).toBe(0);
    });

    test('no two have the same outline, even measured as a plain box', () => {
        const outlines = PICKUPS.map((weapon) => reachOf(weapon).map((v) => v.toFixed(1)).join(' '));
        expect(new Set(outlines).size).toBe(PICKUPS.length);
        // And nothing is thinner than a few pixels of a phone at the range
        // an icon hangs: a hand's width is a hairline out there.
        const far = Math.hypot(P.range, 30 - EYE.y);
        for (const weapon of PICKUPS) {
            for (const part of emblems[weapon].parts) {
                const thin = Math.min(...part.size);
                expect([weapon, thin / far > 0.0045]).toEqual([weapon, true]);
            }
        }
    });
});

describe('a rocket in the air', () => {
    const R = LOOK.rocket;
    const rocket = (flown, dir = [0, 0, -1]) => ({ pos: [dir[0] * flown, EYE.y + dir[1] * flown, dir[2] * flown], dir, flown });

    test('IT LEAVES THE MUZZLE, NOT THE EYE: not drawn for its first meters, then under the line of sight, joining it', () => {
        expect(rocketShown(rocket(0), R)).toBeNull();
        expect(rocketShown(rocket(R.from - 0.1), R)).toBeNull();
        const first = rocketShown(rocket(R.from), R);
        expect(first.pos[1]).toBeCloseTo(EYE.y - R.drop * (1 - R.from / R.join), 12);
        expect(first.pos[0]).toBe(0);
        expect(first.pos[2]).toBe(-R.from);
        // The drop is the muzzle's own, so it starts where the gun is.
        expect(R.drop).toBeCloseTo(-CONFIG.gun.muzzle.y, 9);
        // Half way to joining, half the drop. Joined, none, and none after.
        expect(rocketShown(rocket(R.join / 2), R).pos[1]).toBeCloseTo(EYE.y - R.drop / 2, 12);
        expect(rocketShown(rocket(R.join), R).pos[1]).toBeCloseTo(EYE.y, 12);
        expect(rocketShown(rocket(400), R).pos[1]).toBe(EYE.y);
        expect(rocketShown(rocket(400), R).dir).toEqual([0, 0, -1]);
    });

    test('nothing of it is drawn nearer than its own length and more from the camera', () => {
        expect(R.from).toBeGreaterThan(R.body[2] + R.flame[2]);
        expect(R.trailFrom).toBeGreaterThan(R.from);
    });

    test('ITS GLOW IS WHAT IS FOLLOWED: end on, the rocket itself is a pixel, and the glow never is', () => {
        // Half a meter of rocket, two hundred meters out, on a phone held
        // upright (about 13 pixels a degree).
        const body = R.body[0] / 200 / DEG * 13;
        expect(body).toBeLessThan(2.5);
        for (const far of [60, 200, 400, 700]) {
            const glow = rocketGlow(far, CONFIG);
            expect(glow.size / far / DEG * 13).toBeGreaterThan(6);
            expect(glow.strength).toBeGreaterThanOrEqual(R.glow.floor);
        }
        // Its own size up close, and the fog's own curve until the floor.
        expect(rocketGlow(40, CONFIG)).toEqual({ size: R.glow.size, strength: 1 });
        expect(rocketGlow(300, CONFIG).strength).toBeCloseTo(visibility(300, CONFIG.fog), 12);
        expect(rocketGlow(700, CONFIG)).toEqual({ size: R.glow.minAngle * 700, strength: R.glow.floor });
        // The floor of angle binds well inside the fog, not only past it.
        expect(R.glow.size / R.glow.minAngle).toBeLessThan(CONFIG.stages.emerged);
    });

    test('THE TRAIL IS LAID BY DISTANCE: a puff every so many meters, none before it is clear of the gun', () => {
        expect(trailOwed(0, R.trailFrom - 1, R)).toEqual([]);
        expect(trailOwed(0, R.trailFrom, R)).toEqual([0]);
        // A step of a sixtieth of a second, well inside one puff's gap.
        const step = W.rockets.speed / 60;
        expect(step).toBeLessThan(R.trailEvery);
        // Counted as the rules count it: a step added to what came before,
        // so the meters flown are a hair off a round number most of the
        // time. Not one puff is skipped for that, and not one is laid twice.
        let laid = 0;
        let before = 0;
        let flown = 0;
        while (flown < 400) {
            before = flown;
            flown += step;
            laid += trailOwed(before, flown, R).length;
        }
        expect(laid).toBe(Math.floor((flown - R.trailFrom) / R.trailEvery) + 1);
        expect(laid).toBeGreaterThan(20);
    });

    test('THE SAME TRAIL ON EVERY SCREEN: one long frame owes exactly the puffs many short ones would have laid, where they would have been', () => {
        const marks = (frames) => {
            const out = [];
            let before = 0;
            for (const flown of frames) {
                for (const back of trailOwed(before, flown, R)) out.push(Number((flown - back).toFixed(6)));
                before = flown;
            }
            return out;
        };
        const fine = [];
        for (let flown = 1; flown <= 300; flown += 1) fine.push(flown);
        const coarse = [47, 120, 121, 300];
        expect(marks(coarse)).toEqual(marks(fine));
        expect(marks([300])).toEqual(marks(fine));
        // A rocket that has not moved owes nothing: that is a pause.
        expect(trailOwed(120, 120, R)).toEqual([]);
        // And each puff is behind the rocket, by less than the frame covered.
        for (const back of trailOwed(47, 120, R)) expect(back >= 0 && back < 73).toBe(true);
    });
});

describe('the lance\'s line', () => {
    const B = LOOK.beam;

    test('cut into equal lengths, end to end, from the muzzle to the end of its reach', () => {
        const origin = [0, 12.6, -2];
        const end = [100, 60, -700];
        const segments = beamSegments(origin, end, B.segments);
        expect(segments).toHaveLength(B.segments);
        expect(segments[0].tail).toEqual(origin);
        segments[B.segments - 1].head.forEach((v, i) => expect(v).toBeCloseTo(end[i], 9));
        const whole = Math.hypot(100, 47.4, 698);
        for (let i = 0; i < segments.length; i++) {
            const { tail, head } = segments[i];
            expect(Math.hypot(head[0] - tail[0], head[1] - tail[1], head[2] - tail[2])).toBeCloseTo(whole / B.segments, 9);
            if (i) expect(tail).toEqual(segments[i - 1].head);
        }
    });

    test('brightest as it is fired, fading the whole of its life, and gone in under a second', () => {
        expect(beamAt(0, B)).toBe(1);
        expect(beamAt(B.life, B)).toBeNull();
        expect(beamAt(B.life * 2, B)).toBeNull();
        expect(beamAt(-0.1, B)).toBeNull();
        let before = 1;
        for (let age = 1 / 60; age < B.life; age += 1 / 60) {
            const now = beamAt(age, B);
            expect(now).toBeLessThan(before);
            before = now;
        }
        expect(B.life).toBeLessThan(1);
        // Long enough to be seen at all: a dozen frames and more.
        expect(B.life * 60).toBeGreaterThan(12);
        // One shot every 1.7 seconds: never two lines at once.
        expect(B.life).toBeLessThan(1 / W.lance.perSecond);
    });

    test('ONE LINE THROUGH THE FOG: each stretch is dimmed by the fog where it is, and never below the floor', () => {
        expect(beamVisibility(50, CONFIG)).toBe(1);
        expect(beamVisibility(300, CONFIG)).toBeCloseTo(visibility(300, CONFIG.fog), 12);
        expect(beamVisibility(700, CONFIG)).toBe(B.floor);
        expect(B.floor).toBeGreaterThan(0.2);
        expect(B.floor).toBeLessThan(0.6);
    });
});

describe('the comfort rule, kept by the numbers (PRD 16.1)', () => {
    test('FOUR FLAK SHELLS A SECOND IS MORE THAN THREE, so a burst\'s light is small and its puff is thin', () => {
        expect(W.flak.perSecond).toBeGreaterThan(3);
        // The nearest a shell ever bursts is on a titan at the line.
        const nearest = Math.min(...CONFIG.lanes.map((lane) => lane.stand));
        expect(LOOK.glow.flakCore.size / nearest).toBeLessThan(3 * DEG);
        expect(burstAt(0, LOOK.glow.flakCore).strength).toBe(0);
        // The puff takes under a quarter of any color, so puffs piling up
        // four a second darken a patch and do not flicker it.
        for (const shift of [16, 8, 0]) expect((LOOK.dark.flak.color >> shift) & 255).toBeLessThan(64);
        expect(burstAt(0, LOOK.dark.flak).strength).toBe(0);
        // From one puff to the next, a quarter of a second on, an old puff
        // has lost under a tenth of the frame's light: less than a flicker.
        const spec = LOOK.dark.flak;
        const gap = 1 / W.flak.perSecond;
        const peak = spec.swell * spec.life;
        const drop = burstAt(peak, spec).strength - burstAt(peak + gap, spec).strength;
        expect(drop * ((spec.color >> 16) & 255) / 255).toBeLessThan(0.1);
    });

    test('rockets and the lance are slower than three a second, and a rocket\'s blast swells in', () => {
        expect(W.rockets.perSecond).toBeLessThan(3);
        expect(W.lance.perSecond).toBeLessThan(3);
        expect(burstAt(0, LOOK.glow.rocketBlast).strength).toBe(0);
        expect(LOOK.glow.rocketBlast.swell * LOOK.glow.rocketBlast.life).toBeGreaterThan(4 / 60);
        // A blast is about as wide as what it hurts.
        expect(LOOK.glow.rocketBlast.size).toBeCloseTo(W.rockets.blast * 2, -1);
    });

    test('BOTH POOLS HOLD THE WORST THE WEAPONS CAN DO: every rocket of a load in the air at once, and a held flak trigger', () => {
        // The most rockets that can be flying: a missed one flies its whole reach.
        const flying = Math.min(W.rockets.shots, Math.ceil(W.rockets.reach / W.rockets.speed * W.rockets.perSecond));
        const perRocket = Math.ceil(LOOK.dark.trail.life * W.rockets.speed / LOOK.rocket.trailEvery);
        const smoke = Math.ceil(LOOK.dark.rocketSmoke.life * W.rockets.perSecond);
        expect(flying * perRocket + smoke).toBeLessThanOrEqual(LOOK.dark.pool);
        expect(Math.ceil(LOOK.dark.flak.life * W.flak.perSecond)).toBeLessThanOrEqual(LOOK.dark.pool);
        const blasts = Math.ceil(LOOK.glow.rocketBlast.life * W.rockets.perSecond);
        const cores = Math.ceil(LOOK.glow.flakCore.life * W.flak.perSecond);
        expect(blasts + cores).toBeLessThanOrEqual(LOOK.glow.pool);
        // A lance never has more lines up than the pool holds.
        expect(Math.ceil(LOOK.beam.life * W.lance.perSecond)).toBeLessThanOrEqual(LOOK.beam.pool);
    });
});

describe('the view, on real three', () => {
    let THREE;
    let scene;
    let view;
    const nothing = { icons: [], rockets: [], time: 0 };
    const icon = (weapon, left = P.live) => ({ id: 1, weapon, point: [-8, 28, -34], until: 100 + left });
    const at = (icons, rockets = []) => ({ icons, rockets, time: 100 });
    const flying = (flown, dir = [0, 0, -1]) => ({ pos: [dir[0] * flown, EYE.y + dir[1] * flown, dir[2] * flown], dir, flown });

    beforeAll(async () => { THREE = await loadRealThree(); });
    beforeEach(() => {
        globalThis.THREE = THREE;
        scene = new THREE.Scene();
        view = createWeaponView(scene, CONFIG);
    });
    afterEach(() => { delete globalThis.THREE; });

    const matrixAt = (mesh, index) => {
        const m = new THREE.Matrix4();
        mesh.getMatrixAt(index, m);
        return m;
    };
    const colorAt = (mesh, index) => {
        const c = new THREE.Color();
        mesh.getColorAt(index, c);
        return c;
    };
    const drawn = (mesh, index) => Math.abs(matrixAt(mesh, index).determinant()) > 0;

    test('nothing shows until the rules have something to show', () => {
        view.sync(nothing, 0.1, EYE);
        expect(view.icons.map((one) => one.group.visible)).toEqual([false, false]);
        expect(view.rockets.every((mesh) => !mesh.visible)).toBe(true);
        expect(view.rockets).toHaveLength(W.rockets.shots);
        expect(view.state()).toEqual({ icons: 0, ticks: 0, turn: 0, rockets: 0, beams: 0, bursts: 0 });
    });

    test('AN ICON HANGS WHERE THE RULES SCORE IT, with its own emblem and no other', () => {
        for (const weapon of PICKUPS) {
            const live = icon(weapon);
            view.sync(at([live]), 0.1, EYE);
            const one = view.icons[0];
            expect(one.group.visible).toBe(true);
            expect(one.group.position.toArray()).toEqual(live.point);
            expect(PICKUPS.filter((name) => one.emblems[name].visible)).toEqual([weapon]);
            expect(view.icons[1].group.visible).toBe(false);
            expect(view.state().icons).toBe(1);
        }
        view.sync(nothing, 0.1, EYE);
        expect(view.icons[0].group.visible).toBe(false);
    });

    test('THE RING IS AS WIDE AS THE BALL A ROUND MUST MEET, and faces the eye', () => {
        const live = icon('flak');
        view.sync(at([live]), 0, EYE);
        view.group.updateMatrixWorld(true);
        const one = view.icons[0];
        const center = new THREE.Vector3(...live.point);
        for (const tick of one.ticks) {
            const where = tick.getWorldPosition(new THREE.Vector3());
            expect(where.distanceTo(center)).toBeCloseTo(RADIUS, 9);
        }
        // Its face is toward the eye: every mark is the same distance from it.
        const eye = new THREE.Vector3(EYE.x, EYE.y, EYE.z);
        const far = one.ticks.map((tick) => tick.getWorldPosition(new THREE.Vector3()).distanceTo(eye));
        expect(Math.max(...far) - Math.min(...far)).toBeLessThan(1e-6);
        // The first mark is the top one.
        const top = one.ticks[0].getWorldPosition(new THREE.Vector3());
        expect(top.y).toBeGreaterThan(center.y + RADIUS * 0.8);
    });

    test('ITS MARKS GO OUT AS ITS SECONDS RUN, from every one to the last one', () => {
        const lit = () => view.icons[0].ticks.filter((tick) => tick.visible).length;
        const N = LOOK.icon.ring.ticks;
        view.sync(at([icon('rockets', P.live)]), 0, EYE);
        expect(lit()).toBe(N);
        view.sync(at([icon('rockets', P.live / 2)]), 0, EYE);
        expect(lit()).toBe(N / 2);
        expect(view.state().ticks).toBe(N / 2);
        // The ones left are the first ones: the arc shrinks back to the top.
        expect(view.icons[0].ticks.map((tick) => tick.visible).indexOf(false)).toBe(N / 2);
        view.sync(at([icon('rockets', 0.2)]), 0, EYE);
        expect(lit()).toBe(1);
    });

    test('the emblem turns with the seconds, and stands still while they do', () => {
        const live = icon('lance');
        view.sync(at([live]), 0.5, EYE);
        const turned = view.icons[0].spinner.rotation.y;
        expect(turned).toBeCloseTo(0.5 * LOOK.icon.turn, 12);
        expect(view.state().turn).toBe(turned);
        // A pause: the same moment, with no time gone by.
        for (let i = 0; i < 30; i++) view.sync(at([live]), 0, EYE);
        expect(view.icons[0].spinner.rotation.y).toBe(turned);
        view.sync(at([live]), 0.5, EYE);
        expect(view.icons[0].spinner.rotation.y).toBeGreaterThan(turned);
        // The ring does not turn with it.
        expect(view.icons[0].ring.parent).toBe(view.icons[0].group);
        expect(view.icons[0].spinner.children).not.toContain(view.icons[0].ring);
    });

    test('ONE COLOR FOR ALL THREE: every emblem and every mark shares a material, which takes the fog', () => {
        const materials = new Set();
        for (const one of view.icons) {
            one.group.traverse((object) => {
                if (object.material) materials.add(object.material);
            });
        }
        expect(materials.size).toBe(1);
        const [material] = materials;
        expect(material.fog).toBe(true);
        expect(material.color.getHex(THREE.SRGBColorSpace)).toBe(LOOK.icon.color);
    });

    test('built, the three are three shapes: a tall one, a square one, and a long leaning one', () => {
        const size = (weapon) => {
            const emblem = view.icons[0].emblems[weapon];
            emblem.visible = true;
            emblem.updateMatrixWorld(true);
            return new THREE.Box3().setFromObject(emblem).getSize(new THREE.Vector3());
        };
        const rocket = size('rockets');
        const flak = size('flak');
        const lance = size('lance');
        expect(rocket.y).toBeGreaterThan(rocket.x * 1.2);
        expect(flak.x).toBeCloseTo(flak.y, 6);
        expect(flak.y).toBeCloseTo(flak.z, 6);
        // The lance leans, so its box is wide as well as tall, and thin in depth.
        expect(lance.x).toBeGreaterThan(lance.z * 1.5);
        expect(view.icons[0].emblems.lance.rotation.z).toBe(LOOK.icon.emblems.lance.lean);
        for (const one of [rocket, flak, lance]) expect(Math.max(one.x, one.y, one.z)).toBeLessThan(P.size);
    });

    test('A ROCKET IS DRAWN WHERE IT IS, pointing the way it is going, and not at all while it is in the visitor\'s face', () => {
        const dir = [0.6, 0, -0.8];
        view.sync(at([], [flying(2, dir), flying(120, dir)]), 0, EYE);
        expect(view.rockets[0].visible).toBe(false);
        expect(view.rockets[1].visible).toBe(true);
        expect(view.rockets[2].visible).toBe(false);
        expect(view.state().rockets).toBe(1);
        const mesh = view.rockets[1];
        expect(mesh.position.toArray()).toEqual([72, EYE.y, -96]);
        const nose = new THREE.Vector3(0, 0, 1).applyQuaternion(mesh.quaternion);
        expect([nose.x, nose.y, nose.z].map((v) => Number(v.toFixed(9)))).toEqual([0.6, 0, -0.8]);
        // A body with a flame behind it.
        expect(mesh.children.map((part) => part.name)).toEqual(['rocket-body', 'rocket-flame']);
        expect(mesh.children[1].position.z).toBeLessThan(-LOOK.rocket.body[2] / 2);
        expect(mesh.children[0].scale.toArray()).toEqual(LOOK.rocket.body);
    });

    test('ITS GLOW IS AT ITS TAIL, faces the eye, and is sized and dimmed as the arithmetic says', () => {
        view.sync(at([], [flying(300)]), 0, EYE);
        expect(drawn(view.flares, 0)).toBe(true);
        expect(drawn(view.flares, 1)).toBe(false);
        const m = matrixAt(view.flares, 0).elements;
        const tail = LOOK.rocket.body[2] / 2 + LOOK.rocket.flame[2];
        expect(m[14]).toBeCloseTo(-300 + tail, 3);
        const far = 300 - tail;
        const lit = rocketGlow(far, CONFIG);
        expect(Math.hypot(m[0], m[1], m[2])).toBeCloseTo(lit.size, 4);
        // Facing the eye, which is straight behind it.
        expect(m[10]).toBeCloseTo(1, 5);
        const full = new THREE.Color(LOOK.rocket.glow.color);
        expect(colorAt(view.flares, 0).r / full.r).toBeCloseTo(lit.strength, 4);
        // Gone with the rocket.
        view.sync(at([], []), 0, EYE);
        expect(drawn(view.flares, 0)).toBe(false);
        expect(view.flares.material.blending).toBe(THREE.AdditiveBlending);
        expect(view.flares.material.userData.selfFog).toBe(true);
        expect(view.flares.material.fog).toBe(false);
    });

    test('ITS SMOKE IS LAID AS IT FLIES and not while it stands still: that is a pause', () => {
        const rocket = flying(10);
        view.sync(at([], [rocket]), 0, EYE);
        expect(view.dark.active()).toBe(0);
        // It flies on, a rule step at a time.
        const step = W.rockets.speed / 60;
        while (rocket.flown < 200) {
            rocket.flown += step;
            rocket.pos = [0, EYE.y, -rocket.flown];
            view.sync(at([], [rocket]), 1 / 60, EYE);
        }
        const laid = Math.floor((rocket.flown - LOOK.rocket.trailFrom) / LOOK.rocket.trailEvery) + 1;
        expect(view.dark.active()).toBe(laid);
        // The same moment, sixty times over.
        for (let i = 0; i < 60; i++) view.sync(at([], [rocket]), 0, EYE);
        expect(view.dark.active()).toBe(laid);
        // Each puff is on its path, behind it, and is a puff of trail: a
        // few meters across, not the cloud a flak shell or a blast leaves.
        view.update(0.2, EYE);
        for (let i = 0; i < laid; i++) {
            const e = matrixAt(view.dark.mesh, i).elements;
            expect(Math.hypot(e[0], e[1], e[2])).toBeLessThan(LOOK.dark.trail.size * 1.001);
            expect(Math.hypot(e[0], e[1], e[2])).toBeGreaterThan(LOOK.dark.trail.size * 0.3);
            expect(e[12]).toBeCloseTo(0, 4);
            expect(e[14]).toBeGreaterThan(-rocket.flown - 1e-3);
            expect(e[14]).toBeLessThan(-LOOK.rocket.trailFrom + 1e-3);
        }
    });

    test('a second rocket lays its own trail, and a new one in an old one\'s place starts from the gun', () => {
        const first = flying(100);
        view.sync(at([], [first]), 0, EYE);
        const one = view.dark.active();
        expect(one).toBeGreaterThan(0);
        // The first bursts and is gone. Another, just fired, is now first in the list.
        const second = flying(30);
        view.sync(at([], [second]), 0, EYE);
        expect(view.dark.active()).toBe(one + 1);
    });

    test('THE LANCE: one line from the muzzle to the end of its reach, drawn at once', () => {
        const origin = [0, EYE.y - 0.42, -2.1];
        const end = [60, 40, -700];
        expect(view.state().beams).toBe(0);
        view.beam(origin, end);
        view.update(1 / 60, EYE);
        expect(view.state().beams).toBe(1);
        const B = LOOK.beam;
        for (let i = 0; i < B.segments * PER_SEGMENT; i++) expect([i, drawn(view.beamMesh, i)]).toEqual([i, true]);
        expect(drawn(view.beamMesh, B.segments * PER_SEGMENT)).toBe(false);
        // The first stretch is at the muzzle and the last at the far end.
        const segments = beamSegments(origin, end, B.segments);
        const mid = (s) => [0, 1, 2].map((k) => (s.head[k] + s.tail[k]) / 2);
        const first = matrixAt(view.beamMesh, 1).elements;
        const last = matrixAt(view.beamMesh, (B.segments - 1) * PER_SEGMENT + 1).elements;
        mid(segments[0]).forEach((v, k) => expect(first[12 + k]).toBeCloseTo(v, 3));
        mid(segments[B.segments - 1]).forEach((v, k) => expect(last[12 + k]).toBeCloseTo(v, 3));
        // A halo round a brighter, narrower core.
        const width = (index) => Math.hypot(...matrixAt(view.beamMesh, index).elements.slice(0, 3));
        expect(width(0)).toBeGreaterThan(width(1) * 3);
        expect(colorAt(view.beamMesh, 1).g).toBeGreaterThan(colorAt(view.beamMesh, 0).g);
    });

    test('it goes INTO the fog: dimmer the further out, and still lit at its far end', () => {
        view.beam([0, EYE.y - 0.42, -2.1], [0, EYE.y, -740]);
        view.update(1 / 600, EYE);
        const B = LOOK.beam;
        const core = (segment) => colorAt(view.beamMesh, segment * PER_SEGMENT + 1).r;
        expect(core(0)).toBeGreaterThan(core(5));
        expect(core(5)).toBeGreaterThan(core(B.segments - 1));
        const full = new THREE.Color(B.coreColor).r * beamAt(1 / 600, B);
        expect(core(B.segments - 1) / full).toBeCloseTo(B.floor, 3);
        expect(core(0) / full).toBeCloseTo(1, 3);
    });

    test('it fades and is gone, and a clock that stands still keeps it as it is', () => {
        view.beam([0, EYE.y - 0.42, -2.1], [0, 40, -500]);
        view.update(0.05, EYE);
        const early = colorAt(view.beamMesh, 1).r;
        view.update(0, EYE);
        expect(colorAt(view.beamMesh, 1).r).toBe(early);
        view.update(0.2, EYE);
        expect(colorAt(view.beamMesh, 1).r).toBeLessThan(early);
        view.update(LOOK.beam.life, EYE);
        expect(view.state().beams).toBe(0);
        for (let i = 0; i < LOOK.beam.segments * PER_SEGMENT; i++) expect(drawn(view.beamMesh, i)).toBe(false);
    });

    test('the pool of lines never grows: a third reuses the first', () => {
        for (let i = 0; i < 3; i++) view.beam([0, 12, -2], [i * 10, 40, -500]);
        view.update(1 / 60, EYE);
        expect(view.state().beams).toBe(LOOK.beam.pool);
        expect(view.beamMesh.count).toBe(LOOK.beam.pool * LOOK.beam.segments * PER_SEGMENT);
    });

    test('a rocket\'s burst is fire and the smoke it leaves, and a flak shell\'s is a dark puff with a small light in it', () => {
        view.blast([20, 40, -200]);
        expect([view.glow.active(), view.dark.active()]).toEqual([1, 1]);
        view.airburst([0, 60, -150]);
        expect([view.glow.active(), view.dark.active()]).toEqual([2, 2]);
        // Each is the kind the config names, by its size once it has grown.
        view.update(0.2, EYE);
        const size = (pool, index) => Math.hypot(...matrixAt(pool.mesh, index).elements.slice(0, 3));
        expect(size(view.glow, 0)).toBeGreaterThan(LOOK.glow.rocketBlast.size * 0.4);
        expect(size(view.dark, 0)).toBeGreaterThan(LOOK.dark.rocketSmoke.size * 0.3);
        expect(size(view.glow, 1)).toBeLessThan(LOOK.glow.flakCore.size * 1.01);
        expect(size(view.dark, 1)).toBeLessThan(LOOK.dark.flak.size * 1.01);
        expect(size(view.dark, 1)).toBeGreaterThan(LOOK.glow.flakCore.size);
        // The flash is gone long before the puff.
        view.update(LOOK.glow.flakCore.life, EYE);
        expect(drawn(view.glow.mesh, 1)).toBe(false);
        expect(drawn(view.dark.mesh, 1)).toBe(true);
    });

    test('what glows is added to the frame and smoke is taken away from it, each with its own fog', () => {
        expect(view.glow.mesh.name).toBe('weapon-glow');
        expect(view.dark.mesh.name).toBe('weapon-smoke');
        expect(view.glow.material.blending).toBe(THREE.AdditiveBlending);
        expect(view.dark.material.blending).toBe(THREE.SubtractiveBlending);
        expect(view.dark.material.premultipliedAlpha).toBe(true);
        expect(view.beamMaterial.blending).toBe(THREE.AdditiveBlending);
        for (const material of [view.glow.material, view.dark.material, view.beamMaterial]) {
            expect(material.fog).toBe(false);
            expect(material.userData.selfFog).toBe(true);
            expect(material.depthWrite).toBe(false);
        }
        expect(view.glow.size).toBe(LOOK.glow.pool);
        expect(view.dark.size).toBe(LOOK.dark.pool);
    });

    test('a new run puts everything away, and a rocket in the new run starts its trail from the gun', () => {
        const rocket = flying(200);
        view.sync(at([icon('flak')], [rocket]), 0.1, EYE);
        view.beam([0, 12, -2], [0, 40, -500]);
        view.blast([0, 30, -200]);
        view.update(1 / 60, EYE);
        expect(view.state().bursts).toBeGreaterThan(0);
        view.clear();
        expect(view.state()).toEqual({ icons: 0, ticks: 0, turn: 0, rockets: 0, beams: 0, bursts: 0 });
        expect(view.icons[0].group.visible).toBe(false);
        expect(view.rockets[0].visible).toBe(false);
        expect(drawn(view.flares, 0)).toBe(false);
        expect(drawn(view.beamMesh, 1)).toBe(false);
        // The same rocket object, seen again, owes its whole trail again.
        view.sync(at([], [rocket]), 0, EYE);
        expect(view.dark.active()).toBe(Math.floor((200 - LOOK.rocket.trailFrom) / LOOK.rocket.trailEvery) + 1);
    });

    test('the frame the shaders are compiled on shows an icon and a rocket, and they are put away after', () => {
        view.warm(true);
        expect(view.icons[0].group.visible).toBe(true);
        expect(view.icons[0].emblems.rockets.visible).toBe(true);
        expect(view.rockets[0].visible).toBe(true);
        view.warm(false);
        expect(view.icons[0].group.visible).toBe(false);
        expect(view.rockets[0].visible).toBe(false);
    });
});

describe('AS IT SHIPS, WITH THE FOG OFF', () => {
    test('a rocket\'s glow and the lance\'s line are seen whole all the way out', () => {
        expect(SHIPPED.fog.on).toBe(false);
        for (const distance of [40, 300, 700]) {
            expect(rocketGlow(distance, SHIPPED).strength).toBe(1);
            expect(beamVisibility(distance, SHIPPED)).toBe(1);
        }
    });
});
